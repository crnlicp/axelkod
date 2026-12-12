import { useLocation } from "react-router";
import { PageShell } from "../components/PageShell";
import { Region } from "../components/Region";
import { aboutHtml, aboutRegion, type AboutContent } from "../lib/about-render";
import { langFromPath } from "../lib/i18n";

export default function About() {
  const lang = langFromPath(useLocation().pathname);
  return (
    <PageShell lang={lang} page="about">
      <article>
        <Region name={aboutRegion(lang)} load={async () => {
          const { backend } = await import("../lib/backend");
          return aboutHtml((await backend().getAbout()) as AboutContent, lang);
        }} />
      </article>
    </PageShell>
  );
}
