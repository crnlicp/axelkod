import { suite; test; expect } "mo:test";
import Mail "../src/lib/Mail";
import Types "../src/types";

func invalid(r : { #ok : Types.MailSettings; #err : Types.Error }) : Text {
  switch (r) { case (#err(#invalid(f))) { f }; case (_) { "" } };
};

let ok : Types.MailSettings = { relayUrl = "https://relay.example.workers.dev/send"; notifyTo = "info@axelkod.se"; signature = "Hälsningar\nAxelkod"; signatureImageUrl = "" };

suite("Mail", func() {
  test("settings are validated", func() {
    expect.text(invalid(Mail.settings(ok))).equal("");
    expect.text(invalid(Mail.settings({ ok with relayUrl = "" ; notifyTo = "" }))).equal("");
    expect.text(invalid(Mail.settings({ ok with relayUrl = "http://relay.example/send" }))).equal("relayUrl");
    expect.text(invalid(Mail.settings({ ok with notifyTo = "nope" }))).equal("notifyTo");
    expect.text(invalid(Mail.settings({ ok with signatureImageUrl = "javascript:x" }))).equal("signatureImageUrl");
    expect.text(invalid(Mail.settings({ ok with signatureImageUrl = "/email-signature.png" }))).equal("");
  });
  test("relay keys are long printable ASCII", func() {
    expect.bool(Mail.isRelayKey("0123456789abcdef0123456789abcdef")).isTrue();
    expect.bool(Mail.isRelayKey("short")).isFalse();
    expect.bool(Mail.isRelayKey("0123456789abcdef 0123456789abcdef")).isFalse();
  });
  test("json escapes quotes, backslashes and control characters", func() {
    let j = Mail.json({ to = "a@b.se"; replyTo = ""; subject = "\"Hi\"\\"; text = "a\nb\u{1}"; image = ""; quote = "" });
    expect.text(j).equal("{\"to\":\"a@b.se\",\"replyTo\":\"\",\"subject\":\"\\\"Hi\\\"\\\\\",\"text\":\"a\\nb\\u0001\",\"image\":\"\",\"quote\":\"\"}");
  });
});
