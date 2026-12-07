// Cleaning and validation of the editable home-page sections.
import Char "mo:core/Char";
import Array "mo:core/Array";
import Result "mo:core/Result";
import Text "mo:core/Text";
import Types "../types";
import V "Validate";

module {
  type R<T> = Result.Result<T, Types.Error>;

  /// Icon keys the site can draw (app/lib/home-icons.ts has the same list).
  public let icons : [Text] = [
    "parts", "code", "shield", "lock", "key", "bug", "eye", "cloud", "server", "chip", "network", "globe",
    "truck", "wrench", "store", "factory", "company", "person", "users", "chart", "clock", "mail", "phone", "pin",
  ];
  /// Decorative visuals for the featured service cards ("" = none).
  public let visuals : [Text] = ["", "gear", "code", "shield", "infra"];

  public let maxItems = 12;

  func check(ok : Bool, field : Text) : R<()> = if (ok) #ok(()) else #err(#invalid(field));

  func keyName(k : Types.HomeKey) : Text = switch (k) { case (#services) "services"; case (#security) "security"; case (#industries) "industries" };

  func head(h : Types.HomeHead, field : Text) : R<Types.HomeHead> {
    let clean = { eyebrow = V.singleLine(h.eyebrow); title = V.singleLine(h.title); intro = V.singleLine(h.intro) };
    check(V.lengthIn(clean.eyebrow, 1, 40), field # ".eyebrow")
      .chain(func _ = check(V.lengthIn(clean.title, 1, 80), field # ".title"))
      .chain(func _ = check(clean.intro.size() <= 300, field # ".intro"))
      .mapOk(func _ = clean);
  };

  func text(t : Types.HomeText, field : Text) : R<Types.HomeText> {
    let clean = { title = V.singleLine(t.title); text = V.singleLine(t.text) };
    check(V.lengthIn(clean.title, 1, 80), field # ".title")
      .chain(func _ = check(V.lengthIn(clean.text, 1, 300), field # ".text"))
      .mapOk(func _ = clean);
  };

  func item(it : Types.HomeItem, field : Text) : R<Types.HomeItem> {
    switch (text(it.sv, field # ".sv"), text(it.en, field # ".en")) {
      case (#ok(sv), #ok(en)) {
        check(icons.find(func i = i == it.icon) != null, field # ".icon")
          .chain(func _ = check(visuals.find(func v = v == it.visual) != null, field # ".visual"))
          .mapOk(func _ = { icon = it.icon; visual = it.visual; sv; en });
      };
      case (#err(e), _) { #err(e) };
      case (_, #err(e)) { #err(e) };
    };
  };

  /// Errors name the field as "<section>.<sv|en>.title" or "<section>.items.<n>.<sv|en>.text".
  public func section(k : Types.HomeKey, s : Types.HomeSection) : R<Types.HomeSection> {
    let name = keyName(k);
    if (s.items.size() < 1 or s.items.size() > maxItems) return #err(#invalid(name # ".items"));
    let items = Array.tabulate(s.items.size(), func i = item(s.items[i], name # ".items." # debug_show i));
    for (r in items.values()) { switch (r) { case (#err(e)) return #err(e); case (#ok(_)) {} } };
    switch (head(s.sv, name # ".sv"), head(s.en, name # ".en")) {
      case (#ok(sv), #ok(en)) {
        #ok({ sv; en; items = items.map(func r = switch (r) { case (#ok(v)) v; case (#err(_)) s.items[0] }) });
      };
      case (#err(e), _) { #err(e) };
      case (_, #err(e)) { #err(e) };
    };
  };

  func productText(t : Types.ProductText, field : Text) : R<Types.ProductText> {
    let clean = { title = V.singleLine(t.title); text = V.singleLine(t.text); cta = V.singleLine(t.cta) };
    check(V.lengthIn(clean.title, 1, 80), field # ".title")
      .chain(func _ = check(V.lengthIn(clean.text, 1, 300), field # ".text"))
      .chain(func _ = check(V.lengthIn(clean.cta, 1, 40), field # ".cta"))
      .mapOk(func _ = clean);
  };

  /// Card background simulations the site can draw (app/lib/product-sims has the same ids).
  public let productBackgrounds : [Text] = ["", "prova-cra", "network"];

  /// Product card images are uploaded to this site's /uploads/.
  func isUpload(u : Text) : Bool {
    u.startsWith(#text "/uploads/") and V.lengthIn(u, 10, 300) and not u.contains(#predicate(func c = c.isWhitespace() or c == '\"' or c == '<' or c == '>'));
  };

  func product(it : Types.ProductItem, field : Text) : R<Types.ProductItem> {
    let url = V.singleLine(it.url);
    let image = V.singleLine(it.image);
    switch (productText(it.sv, field # ".sv"), productText(it.en, field # ".en")) {
      case (#ok(sv), #ok(en)) {
        check(icons.find(func i = i == it.icon) != null, field # ".icon")
          .chain(func _ = check(url == "" or V.isHttpsUrl(url), field # ".url"))
          .chain(func _ = check(productBackgrounds.find(func b = b == it.background) != null, field # ".background"))
          .chain(func _ = check(image == "" or isUpload(image), field # ".image"))
          .mapOk(func _ = { icon = it.icon; status = it.status; url; background = it.background; image; sv; en });
      };
      case (#err(e), _) { #err(e) };
      case (_, #err(e)) { #err(e) };
    };
  };

  /// Errors name the field as "products.<sv|en>.title" or "products.items.<n>.<sv|en|url|icon>…".
  public func products(s : Types.ProductSection) : R<Types.ProductSection> {
    if (s.items.size() < 1 or s.items.size() > maxItems) return #err(#invalid("products.items"));
    let items = Array.tabulate(s.items.size(), func i = product(s.items[i], "products.items." # debug_show i));
    for (r in items.values()) { switch (r) { case (#err(e)) return #err(e); case (#ok(_)) {} } };
    switch (head(s.sv, "products.sv"), head(s.en, "products.en")) {
      case (#ok(sv), #ok(en)) {
        #ok({ sv; en; items = items.map(func r = switch (r) { case (#ok(v)) v; case (#err(_)) s.items[0] }) });
      };
      case (#err(e), _) { #err(e) };
      case (_, #err(e)) { #err(e) };
    };
  };

  public let maxWords = 4;
  public let minGlobeSize = 20;
  public let maxGlobeSize = 100;
  public let maxLogoDepth = 50;
  public let maxTrust = 8;

  func heroLang(h : Types.HeroLang, field : Text) : R<Types.HeroLang> {
    let words = h.words.map(V.singleLine);
    let clean = { eyebrow = V.singleLine(h.eyebrow); words; subtitle = V.singleLine(h.subtitle); cta = V.singleLine(h.cta); cta2 = V.singleLine(h.cta2) };
    check(V.lengthIn(clean.eyebrow, 1, 60), field # ".eyebrow")
      .chain(func _ = check(words.size() >= 1 and words.size() <= maxWords, field # ".words"))
      .chain(func _ = check(words.all(func w = V.lengthIn(w, 1, 30)), field # ".words"))
      .chain(func _ = check(V.lengthIn(clean.subtitle, 1, 200), field # ".subtitle"))
      .chain(func _ = check(V.lengthIn(clean.cta, 1, 40), field # ".cta"))
      .chain(func _ = check(V.lengthIn(clean.cta2, 1, 40), field # ".cta2"))
      .mapOk(func _ = clean);
  };

  func trustItem(it : Types.HomeItem, field : Text) : R<Types.HomeItem> {
    let sv = { title = V.singleLine(it.sv.title); text = V.singleLine(it.sv.text) };
    let en = { title = V.singleLine(it.en.title); text = V.singleLine(it.en.text) };
    check(icons.find(func i = i == it.icon) != null, field # ".icon")
      .chain(func _ = check(V.lengthIn(sv.title, 1, 40) and V.lengthIn(sv.text, 1, 120), field # ".sv"))
      .chain(func _ = check(V.lengthIn(en.title, 1, 40) and V.lengthIn(en.text, 1, 120), field # ".en"))
      .mapOk(func _ = { icon = it.icon; visual = ""; sv; en });
  };

  /// Errors name the field as "hero.<sv|en>.<field>" or "hero.trust.<n>.<sv|en|icon>".
  public func hero(h : Types.HomeHero) : R<Types.HomeHero> {
    if (h.trust.size() < 1 or h.trust.size() > maxTrust) return #err(#invalid("hero.trust"));
    if (h.highlights.size() > maxWords or h.highlights.any(func i = i >= maxWords)) return #err(#invalid("hero.highlights"));
    if (h.ciphers.size() > maxWords or h.ciphers.any(func i = i >= maxWords)) return #err(#invalid("hero.ciphers"));
    if (h.visuals.globeSize < minGlobeSize or h.visuals.globeSize > maxGlobeSize) return #err(#invalid("hero.globeSize"));
    if (h.visuals.logoDepth > maxLogoDepth) return #err(#invalid("hero.logoDepth"));
    let b = h.visuals.beacon;
    if (not (b.lat >= -90.0 and b.lat <= 90.0 and b.lon >= -180.0 and b.lon <= 180.0)) return #err(#invalid("hero.beacon"));
    let trust = Array.tabulate(h.trust.size(), func i = trustItem(h.trust[i], "hero.trust." # debug_show i));
    for (r in trust.values()) { switch (r) { case (#err(e)) return #err(e); case (#ok(_)) {} } };
    switch (heroLang(h.sv, "hero.sv"), heroLang(h.en, "hero.en")) {
      case (#ok(sv), #ok(en)) {
        #ok({ sv; en; highlights = h.highlights; ciphers = h.ciphers; visuals = h.visuals; trust = trust.map(func r = switch (r) { case (#ok(v)) v; case (#err(_)) h.trust[0] }) });
      };
      case (#err(e), _) { #err(e) };
      case (_, #err(e)) { #err(e) };
    };
  };

  public func set(c : Types.HomeContent, k : Types.HomeKey, s : Types.HomeSection) : Types.HomeContent {
    switch (k) {
      case (#services) { { c with services = s } };
      case (#security) { { c with security = s } };
      case (#industries) { { c with industries = s } };
    };
  };
};
