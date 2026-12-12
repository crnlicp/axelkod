// About-us page HTML, shared by the deploy-time bake, Publish and the client
// fallback, like home-render.ts. Pure and import-light so Node can load it.
import { parse, toHtml } from "./md.ts";

export type Lang = "sv" | "en";
export type AboutLang = { title: string; intro: string; body: string };
export type AboutContent = { sv: AboutLang; en: AboutLang };

export const aboutRegion = (lang: Lang) => `about-${lang}`;

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function aboutHtml(c: AboutContent, lang: Lang): string {
  const l = c[lang];
  return `<header class="relative overflow-hidden border-b border-border px-5 pb-14 pt-20"><div class="bg-aurora absolute inset-0 -z-10 opacity-60" aria-hidden="true"></div><div class="bg-grid absolute inset-0 -z-10 opacity-40" aria-hidden="true"></div><div class="mx-auto max-w-3xl"><p class="eyebrow">Axelkod AB</p><h1 class="mt-3 text-5xl uppercase sm:text-6xl">${esc(l.title)}</h1>${
    l.intro ? `<p class="mt-5 text-xl text-muted">${esc(l.intro)}</p>` : ""
  }</div></header><div class="mx-auto max-w-3xl px-5 py-14"><div class="prose-ax">${toHtml(parse(l.body))}</div></div>`;
}
