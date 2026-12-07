// Outgoing mail settings and replies from the admin inbox (see lib/Mail).
import Array "mo:core/Array";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Result "mo:core/Result";
import Time "mo:core/Time";
import Auth "../lib/Auth";
import MailLib "../lib/Mail";
import V "../lib/Validate";
import Types "../types";

mixin (admins : Types.Admins, messages : Types.Messages, mail : Types.MailState, config : Types.Config) {
  public shared query ({ caller }) func getMailSettings() : async Result.Result<Types.MailView, Types.Error> {
    if (not Auth.isAdmin(admins, caller)) return #err(#notAuthorized);
    #ok(MailLib.view(mail));
  };

  public shared ({ caller }) func setMailSettings(s : Types.MailSettings) : async Result.Result<Types.MailView, Types.Error> {
    if (not Auth.isAdmin(admins, caller)) return #err(#notAuthorized);
    MailLib.settings(s).mapOk(func clean {
      mail.relayUrl := clean.relayUrl;
      mail.notifyTo := clean.notifyTo;
      mail.signature := clean.signature;
      mail.signatureImageUrl := clean.signatureImageUrl;
      MailLib.view(mail);
    });
  };

  /// Write-only: the key is never returned. "" removes it, which turns mail off.
  public shared ({ caller }) func setMailRelayKey(key : Text) : async Result.Result<(), Types.Error> {
    if (not Auth.isAdmin(admins, caller)) return #err(#notAuthorized);
    if (key != "" and not MailLib.isRelayKey(key)) return #err(#invalid("relayKey"));
    mail.relayKey := key;
    #ok(());
  };

  /// Sends a short test mail to the notice address.
  public shared ({ caller }) func sendTestMail() : async Result.Result<(), Types.Error> {
    if (not Auth.isAdmin(admins, caller)) return #err(#notAuthorized);
    if (mail.notifyTo == "") return #err(#invalid("notifyTo"));
    let m : MailLib.Mail = {
      to = mail.notifyTo;
      replyTo = "";
      subject = "Testmejl från axelkod.se";
      text = "Det här är ett test av utgående mejl från webbplatsen.\n\n-- \n" # mail.signature;
      image = MailLib.signatureImage(mail, config.seo.sv.canonicalBaseUrl);
      quote = "";
    };
    switch (await* MailLib.send(mail, m)) {
      case (#ok(())) { mail.lastError := null; #ok(()) };
      case (#err(e)) { mail.lastError := ?{ at = Time.now(); text = e }; #err(#mail(e)) };
    };
  };

  /// Mails `body` (plus the signature) to the sender of message `id` and records it.
  public shared ({ caller }) func replyToMessage(id : Nat, subject : Text, body : Text) : async Result.Result<Types.Reply, Types.Error> {
    if (not Auth.isAdmin(admins, caller)) return #err(#notAuthorized);
    let m = messages.get(id) ?? (return #err(#notFound));
    let s = V.singleLine(subject);
    let b = V.multiLine(body);
    if (not V.lengthIn(s, 1, MailLib.maxSubject)) return #err(#invalid("subject"));
    if (not V.lengthIn(b, 1, MailLib.maxBody)) return #err(#invalid("body"));
    switch (await* MailLib.send(mail, MailLib.reply(m, s, b, mail, config.seo.sv.canonicalBaseUrl))) {
      case (#err(e)) { #err(#mail(e)) };
      case (#ok(())) {
        let reply = { at = Time.now(); subject = s; body = b };
        // Read again: the message may have changed (or been deleted) during the call.
        switch (messages.get(id)) {
          case (?now) { messages.add(id, { now with replies = now.replies.concat([reply]); status = #handled }) };
          case null {};
        };
        #ok(reply);
      };
    };
  };
};
