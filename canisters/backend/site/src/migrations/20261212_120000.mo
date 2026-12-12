// Adds the about-us page with a short default text, published from the start.
// Self-contained: types are copied, not imported.
module {
  type AboutLang = { title : Text; intro : Text; body : Text };
  type AboutContent = { sv : AboutLang; en : AboutLang };
  type AboutState = { var draft : AboutContent; var published : AboutContent };

  let initial : AboutContent = {
    sv = {
      title = "Om oss";
      intro = "Axelkod AB är ett teknikföretag i Mölndal som bygger mjukvara, skyddar system och får leveranser att fungera.";
      body = "Vi startade Axelkod för att samla tre saker som hör ihop: bra mjukvara, stark säkerhet och pålitliga leveranser. Vi arbetar nära våra kunder, från fordonsreservdelar till små företag som behöver säkra digitala verktyg.\n\n## Vad vi gör\n\n- **Mjukvara**: vi utvecklar system och egna produkter som är enkla att använda och lätta att underhålla.\n- **Säkerhet**: vi ger råd inom cybersäkerhet och bygger säkerheten in från början.\n- **Leverans**: vi hjälper till att bygga säkra och spårbara leveranskedjor.\n\n## Hur vi arbetar\n\nVi håller det enkelt, är tydliga med vad vi lovar och levererar det vi säger. Hör av dig så berättar vi mer.";
    };
    en = {
      title = "About us";
      intro = "Axelkod AB is a technology company in Mölndal, Sweden, that builds software, protects systems and keeps deliveries running.";
      body = "We started Axelkod to bring together three things that belong together: good software, strong security and reliable delivery. We work closely with our customers, from automotive spare parts to small companies that need secure digital tools.\n\n## What we do\n\n- **Software**: we build systems and our own products that are easy to use and easy to maintain.\n- **Security**: we advise on cybersecurity and build security in from the start.\n- **Delivery**: we help build secure, traceable supply chains.\n\n## How we work\n\nWe keep things simple, are clear about what we promise and deliver what we say. Get in touch and we will tell you more.";
    };
  };

  public func migration(_ : {}) : { about : AboutState } {
    { about = { var draft = initial; var published = initial } };
  };
};
