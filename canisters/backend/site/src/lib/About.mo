// Cleaning and validation of the about-us page.
import Result "mo:core/Result";
import Types "../types";
import V "Validate";

module {
  type R<T> = Result.Result<T, Types.Error>;

  /// Both languages go in one call; this keeps it under the 16 KiB inspect limit.
  public let maxBody = 5_000;

  func check(ok : Bool, field : Text) : R<()> = if (ok) #ok(()) else #err(#invalid(field));

  func lang(l : Types.AboutLang, field : Text) : R<Types.AboutLang> {
    let clean = { title = V.singleLine(l.title); intro = V.singleLine(l.intro); body = V.multiLine(l.body) };
    check(V.lengthIn(clean.title, 1, 80), field # ".title")
      .chain(func _ = check(clean.intro.size() <= 300, field # ".intro"))
      .chain(func _ = check(V.lengthIn(clean.body, 1, maxBody), field # ".body"))
      .mapOk(func _ = clean);
  };

  /// Errors name the field as "about.<sv|en>.<title|intro|body>".
  public func content(c : Types.AboutContent) : R<Types.AboutContent> {
    switch (lang(c.sv, "about.sv"), lang(c.en, "about.en")) {
      case (#ok(sv), #ok(en)) { #ok({ sv; en }) };
      case (#err(e), _) { #err(e) };
      case (_, #err(e)) { #err(e) };
    };
  };
};
