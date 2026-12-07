// Outgoing mail through the relay in services/mail-relay: a canister can only make
// HTTPS calls, and the relay turns them into SMTP. The call is non-replicated, so one
// node sends it once instead of every node sending the same mail.
import Char "mo:core/Char";
import Error "mo:core/Error";
import Iter "mo:core/Iter";
import Nat "mo:core/Nat";
import Nat32 "mo:core/Nat32";
import Nat64 "mo:core/Nat64";
import Result "mo:core/Result";
import Text "mo:core/Text";
import Prim "mo:⛔";
import Types "../types";
import V "Validate";

module {
  type R<T> = Result.Result<T, Types.Error>;

  func check(ok : Bool, field : Text) : R<()> = if (ok) #ok(()) else #err(#invalid(field));

  public let maxSubject = 200;
  public let maxBody = 10_000;
  public let maxSignature = 1_000;

  /// `quote` is shown under the signature banner (the message being answered).
  public type Mail = { to : Text; replyTo : Text; subject : Text; text : Text; image : Text; quote : Text };

  public func settings(s : Types.MailSettings) : R<Types.MailSettings> {
    let clean = {
      relayUrl = V.singleLine(s.relayUrl);
      notifyTo = V.singleLine(s.notifyTo);
      signature = V.multiLine(s.signature);
      signatureImageUrl = V.singleLine(s.signatureImageUrl);
    };
    check(clean.relayUrl == "" or V.isHttpsUrl(clean.relayUrl), "relayUrl")
      .chain(func _ = check(clean.notifyTo == "" or V.isEmail(clean.notifyTo), "notifyTo"))
      .chain(func _ = check(clean.signature.size() <= maxSignature, "signature"))
      .chain(func _ = check(clean.signatureImageUrl == "" or V.isImageUrl(clean.signatureImageUrl), "signatureImageUrl"))
      .mapOk(func _ = clean);
  };

  /// The relay key is a long random secret (the relay compares it in constant time).
  public func isRelayKey(k : Text) : Bool {
    V.lengthIn(k, 32, 200) and not k.contains(#predicate(func c = c.isWhitespace() or c.toNat32() < 0x21 or c.toNat32() > 0x7E));
  };

  public func view(m : Types.MailState) : Types.MailView {
    {
      relayUrl = m.relayUrl;
      notifyTo = m.notifyTo;
      signature = m.signature;
      signatureImageUrl = m.signatureImageUrl;
      hasRelayKey = m.relayKey != "";
      lastError = m.lastError;
    };
  };

  func areaSv(a : Types.Area) : Text = switch (a) {
    case (#parts) "Delar";
    case (#software) "Mjukvara";
    case (#security) "Säkerhet";
    case (#other) "Övrigt";
  };

  func opt(t : ?Text) : Text = switch (t) { case (?v) v; case null "–" };

  /// Notice of a new contact-form message. Reply-To is the sender, so answering the
  /// notice in the mail client goes straight to them.
  public func notice(m : Types.Message, to : Text) : Mail {
    {
      to;
      replyTo = m.email;
      subject = "Nytt meddelande från " # m.name # " via axelkod.se";
      text = "Namn: " # m.name # "\nE-post: " # m.email # "\nTelefon: " # opt(m.phone) # "\nFöretag: " # opt(m.company)
      # "\nOmråde: " # areaSv(m.area) # "\nSpråk: " # (switch (m.lang) { case (#sv) "svenska"; case (#en) "engelska" })
      # "\n\n" # m.message # "\n\n– Svara på det här mejlet för att svara " # m.name # " direkt.";
      image = "";
      quote = "";
    };
  };

  /// The signature image as a full address: a site path is resolved against `base`
  /// (the canonical base URL), because mail clients need an absolute URL.
  public func signatureImage(state : Types.MailState, base : Text) : Text {
    if (state.signatureImageUrl == "") "" else V.absolute(state.signatureImageUrl, base);
  };

  public func reply(m : Types.Message, subject : Text, body : Text, state : Types.MailState, base : Text) : Mail {
    let quoted = m.message.split(#char '\n').map(func(l : Text) : Text = "> " # l).toArray();
    {
      to = m.email;
      replyTo = "";
      subject;
      text = if (state.signature == "") body else body # "\n\n-- \n" # state.signature;
      image = signatureImage(state, base);
      quote = m.name # " skrev:\n" # quoted.values().join("\n");
    };
  };

  func jsonString(t : Text) : Text {
    "\"" # t.flatMap(func c {
      let n = c.toNat32();
      if (c == '\"') "\\\"" else if (c == '\\') "\\\\" else if (c == '\n') "\\n" else if (n < 0x20) {
        let hex = "0123456789abcdef".chars().toArray();
        "\\u00" # hex[(n / 16).toNat()].toText() # hex[(n % 16).toNat()].toText();
      } else c.toText();
    }) # "\"";
  };

  public func json(m : Mail) : Text {
    "{\"to\":" # jsonString(m.to) # ",\"replyTo\":" # jsonString(m.replyTo) # ",\"subject\":" # jsonString(m.subject)
    # ",\"text\":" # jsonString(m.text) # ",\"image\":" # jsonString(m.image) # ",\"quote\":" # jsonString(m.quote) # "}";
  };

  type Header = { name : Text; value : Text };
  type HttpResult = { status : Nat; headers : [Header]; body : Blob };
  type HttpArgs = {
    url : Text;
    max_response_bytes : ?Nat64;
    method : { #get; #head; #post };
    headers : [Header];
    body : ?Blob;
    transform : ?{ function : shared query ({ response : HttpResult; context : Blob }) -> async HttpResult; context : Blob };
    is_replicated : ?Bool;
  };
  type Management = actor { http_request : HttpArgs -> async HttpResult };

  let maxResponse : Nat64 = 4_000;

  /// Never traps: every failure comes back as a short text for the admin.
  public func send(state : Types.MailState, mail : Mail) : async* Result.Result<(), Text> {
    if (state.relayUrl == "" or state.relayKey == "") return #err("the mail relay is not set up");
    let body = json(mail).encodeUtf8();
    let headers = [
      { name = "Content-Type"; value = "application/json" },
      { name = "Authorization"; value = "Bearer " # state.relayKey },
      { name = "User-Agent"; value = "axelkod-site" },
    ];
    var size = state.relayUrl.size() + body.size();
    for (h in headers.values()) size += h.name.size() + h.value.size();
    let cycles = Prim.costHttpRequest(size.toNat64(), maxResponse);
    let ic : Management = actor "aaaaa-aa";
    try {
      let r = await (with cycles) ic.http_request({
        url = state.relayUrl;
        max_response_bytes = ?maxResponse;
        method = #post;
        headers;
        body = ?body;
        transform = null;
        // One node sends it: a replicated POST would send the mail once per node.
        is_replicated = ?false;
      });
      if (r.status == 200) #ok(()) else {
        let detail = switch (r.body.decodeUtf8()) { case (?t) V.singleLine(t); case null "" };
        #err("relay answered " # r.status.toText() # (if (detail == "") "" else ": " # detail));
      };
    } catch (e) {
      #err(e.message());
    };
  };
};
