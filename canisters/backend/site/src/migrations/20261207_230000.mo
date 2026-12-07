// Defaults for this release: the hero shows the globe, Prova is marked coming soon
// and Bokonomi joins it as a second coming-soon product. Product cards get an
// optional uploaded background image, messages keep the replies sent from the
// inbox, and outgoing mail settings start out off (no relay), with notices to
// info@axelkod.se and the email-signature banner of the site.
// The canonical domain moves from the placeholder axelkod.eu to axelkod.se, and the OG
// image and logo on the site's own domain become paths ("/og-image.png"), which the
// site and the mail resolve against the canonical base URL, so they follow it.
// Self-contained: types are copied, not imported.
import Array "mo:core/Array";
import Map "mo:core/Map";
import Text "mo:core/Text";
import Time "mo:core/Time";

module {
  type ContactInfo = {
    email : Text; phone : ?Text; street : ?Text; postalCode : ?Text; city : Text;
    orgNumber : ?Text; showAddress : Bool; showPhone : Bool;
    mapLat : ?Float; mapLon : ?Float; mapUrl : ?Text;
  };
  type SeoLang = {
    title : Text; metaDescription : Text; keywords : ?Text; ogTitle : ?Text; ogDescription : ?Text;
    ogImageUrl : Text; canonicalBaseUrl : Text; indexable : Bool;
  };
  type SeoSettings = {
    sv : SeoLang; en : SeoLang; organisationName : Text; logoUrl : Text; sameAs : [Text];
    googleVerification : ?Text; bingVerification : ?Text;
  };
  type SiteSettings = { retentionMonths : Nat; responseTime : { sv : Text; en : Text } };
  type HomeText = { title : Text; text : Text };
  type HomeItem = { icon : Text; visual : Text; sv : HomeText; en : HomeText };
  type HomeHead = { eyebrow : Text; title : Text; intro : Text };
  type HomeSection = { sv : HomeHead; en : HomeHead; items : [HomeItem] };
  type HeroLang = { eyebrow : Text; words : [Text]; subtitle : Text; cta : Text; cta2 : Text };
  type HomeHero = {
    sv : HeroLang; en : HeroLang; highlights : [Nat]; ciphers : [Nat];
    visuals : { network : Bool; globe : Bool; logo : Bool; logoInGlobe : Bool; globeSize : Nat; logoDepth : Nat; beacon : { lat : Float; lon : Float } };
    trust : [HomeItem];
  };
  type ProductStatus = { #live; #beta; #soon };
  type ProductText = { title : Text; text : Text; cta : Text };
  type OldProduct = { icon : Text; status : ProductStatus; url : Text; background : Text; sv : ProductText; en : ProductText };
  type NewProduct = { icon : Text; status : ProductStatus; url : Text; background : Text; image : Text; sv : ProductText; en : ProductText };

  type OldHome = {
    hero : HomeHero; services : HomeSection; security : HomeSection; industries : HomeSection;
    products : { sv : HomeHead; en : HomeHead; items : [OldProduct] };
  };
  type NewHome = {
    hero : HomeHero; services : HomeSection; security : HomeSection; industries : HomeSection;
    products : { sv : HomeHead; en : HomeHead; items : [NewProduct] };
  };

  type OldConfig = {
    var contact : ContactInfo; var seo : SeoSettings; var seoUpdatedAt : Int; var seoPublishedAt : ?Int;
    var site : SiteSettings; var homeDraft : OldHome; var homePublished : OldHome;
  };
  type NewConfig = {
    var contact : ContactInfo; var seo : SeoSettings; var seoUpdatedAt : Int; var seoPublishedAt : ?Int;
    var site : SiteSettings; var homeDraft : NewHome; var homePublished : NewHome;
  };

  type Area = { #parts; #software; #security; #other };
  type Lang = { #sv; #en };
  type Status = { #new; #read; #handled };
  type OldMessage = {
    id : Nat; createdAt : Int; name : Text; email : Text; phone : ?Text; company : ?Text;
    area : Area; message : Text; lang : Lang; status : Status; adminNote : ?Text;
  };
  type Reply = { at : Int; subject : Text; body : Text };
  type NewMessage = {
    id : Nat; createdAt : Int; name : Text; email : Text; phone : ?Text; company : ?Text;
    area : Area; message : Text; lang : Lang; status : Status; adminNote : ?Text; replies : [Reply];
  };

  type MailState = {
    var relayUrl : Text; var relayKey : Text; var notifyTo : Text; var signature : Text;
    var signatureImageUrl : Text; var lastError : ?{ at : Int; text : Text };
  };

  let bokonomi : NewProduct = {
    icon = "chart";
    status = #soon;
    url = "";
    background = "";
    image = "";
    sv = { title = "Bokonomi"; text = "Säker bokföring och lönehantering för små svenska företag. Varje företag får en egen, avskild miljö för sina siffror."; cta = "Håll mig uppdaterad" };
    en = { title = "Bokonomi"; text = "Secure bookkeeping and payroll for small Swedish companies. Every company gets its own, separate environment for its figures."; cta = "Keep me posted" };
  };

  func domain(base : Text) : Text = if (base == "https://axelkod.eu") "https://axelkod.se" else base;

  /// An address on the site's own base becomes a path; anything else is kept.
  func toPath(u : Text, base : Text) : Text {
    switch (u.stripStart(#text base)) {
      case (?p) { if (p.startsWith(#char '/') and not p.startsWith(#text "//")) p else u };
      case null { u };
    };
  };

  func seoLang(l : SeoLang) : SeoLang = {
    l with ogImageUrl = toPath(l.ogImageUrl, l.canonicalBaseUrl); canonicalBaseUrl = domain(l.canonicalBaseUrl);
  };

  func home(old : OldHome) : NewHome {
    let items = old.products.items.map(func(p : OldProduct) : NewProduct = {
      p with
      image = "";
      status = if (p.en.title.startsWith(#text "Prova")) #soon else p.status;
    });
    let hasBokonomi = items.find(func(p : NewProduct) : Bool = p.en.title == "Bokonomi") != null;
    {
      old with
      hero = { old.hero with visuals = { old.hero.visuals with globe = true } };
      products = { old.products with items = if (hasBokonomi) items else items.concat([bokonomi]) };
    };
  };

  public func migration(old : { config : OldConfig; messages : Map.Map<Nat, OldMessage> }) : {
    config : NewConfig;
    messages : Map.Map<Nat, NewMessage>;
    mail : MailState;
  } {
    let c = old.config;
    let phone = switch (c.contact.phone) { case (?p) "\n" # p; case null "" };
    {
      config = {
        var contact = c.contact;
        var seo = { c.seo with sv = seoLang(c.seo.sv); en = seoLang(c.seo.en); logoUrl = toPath(c.seo.logoUrl, c.seo.sv.canonicalBaseUrl) };
        // Home and SEO changed: the admin sees that a Publish is due.
        var seoUpdatedAt = Time.now();
        var seoPublishedAt = c.seoPublishedAt;
        var site = c.site;
        var homeDraft = home(c.homeDraft);
        var homePublished = home(c.homePublished);
      };
      messages = old.messages.map(func(_ : Nat, m : OldMessage) : NewMessage = { m with replies = [] });
      mail = {
        var relayUrl = "";
        var relayKey = "";
        var notifyTo = "info@axelkod.se";
        var signature = "Med vänliga hälsningar\nAxelkod AB\n" # c.contact.email # phone;
        var signatureImageUrl = "/email-signature.png";
        var lastError = null;
      };
    };
  };
};
