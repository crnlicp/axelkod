import { useEffect, useState } from "react";
import type { AboutContent, AboutLang } from "../../bindings/site";
import { useAdminLang } from "../../admin/i18n";
import { errMessage, type BackendErr } from "../../admin/result";
import { useAdmin } from "../../admin/session";
import { Toast } from "../../admin/toast";
import { Markdown } from "../../components/Markdown";
import { PublishBar } from "./home";

type Lang = "sv" | "en";
const input = "mt-1 w-full rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2";

export default function AboutAdmin() {
  const { actor } = useAdmin();
  const { t } = useAdminLang();
  const x = t.about;
  const [form, setForm] = useState<AboutContent | null>(null);
  const [saved, setSaved] = useState<AboutContent | null>(null);
  const [saves, setSaves] = useState(0);
  const [tab, setTab] = useState<Lang>("sv");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void actor.adminGetAbout().then((r) => {
      if (r.__kind__ === "err") return setStatus({ ok: false, text: errMessage(r.err as BackendErr, t) });
      setForm(r.ok);
      setSaved(r.ok);
    });
  }, [actor]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!form) return <p role="status">{status?.text ?? t.loading}</p>;
  const lang: AboutLang = form[tab];
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const setLang = (patch: Partial<AboutLang>) => {
    setForm({ ...form, [tab]: { ...lang, ...patch } });
    setStatus(null);
  };

  async function save(): Promise<boolean> {
    setBusy(true);
    try {
      const r = await actor.setAbout(form!);
      if (r.__kind__ === "err") {
        // "about.sv.title" -> "sv.title", which the shared field labels know.
        const err = r.err as BackendErr;
        setStatus({ ok: false, text: errMessage({ ...err, invalid: err.invalid?.replace(/^about\./, "") }, t) });
        return false;
      }
      setForm(r.ok);
      setSaved(r.ok);
      setSaves((n) => n + 1);
      setStatus({ ok: true, text: t.savedPublish });
      return true;
    } catch (err) {
      setStatus({ ok: false, text: t.saveFailed(err instanceof Error ? err.message : String(err)) });
      return false;
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl uppercase">{x.title}</h1>
        <PublishBar t={t} dirty={dirty} saves={saves} onSave={save} />
      </div>
      <p className="mt-2 text-muted">{x.intro}</p>
      <Toast status={status} />

      <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="card space-y-4" aria-label={x.title}>
            <div role="tablist" aria-label={t.nav.language} className="flex gap-1">
              {(["sv", "en"] as const).map((l) => (
                <button key={l} type="button" role="tab" aria-selected={tab === l}
                  className="rounded-md px-4 py-2 font-medium aria-selected:bg-[var(--color-navy-900)] aria-selected:text-white"
                  onClick={() => setTab(l)}>{l === "sv" ? t.langSv : t.langEn}</button>
              ))}
            </div>
            <div>
              <label htmlFor="ab-title" className="font-medium">{x.heading}</label>
              <input id="ab-title" className={input} maxLength={80} value={lang.title} onChange={(e) => setLang({ title: e.target.value })} />
            </div>
            <div>
              <label htmlFor="ab-intro" className="font-medium">{x.lead}</label>
              <textarea id="ab-intro" rows={2} className={input} maxLength={300} value={lang.intro} onChange={(e) => setLang({ intro: e.target.value })} />
            </div>
            <div>
              <label htmlFor="ab-body" className="font-medium">{t.news.body}</label>
              <textarea id="ab-body" rows={16} className={`${input} font-mono text-sm`} maxLength={5000} value={lang.body}
                onChange={(e) => setLang({ body: e.target.value })} aria-describedby="ab-body-hint" />
              <p id="ab-body-hint" className="mt-1 text-sm text-muted">{t.news.bodyHint}</p>
            </div>
          </section>
          <button type="submit" className="btn btn-primary" disabled={busy || !dirty}>{busy ? t.saving : t.save}</button>
        </div>

        <section aria-labelledby="ab-preview" className="card h-fit xl:sticky xl:top-24">
          <h2 id="ab-preview" className="text-lg font-semibold">{t.news.previewOf(t.langName(tab))}</h2>
          <p className="mt-4 text-3xl font-display font-bold uppercase">{lang.title || x.heading}</p>
          <p className="mt-2 text-muted">{lang.intro}</p>
          <Markdown body={lang.body} className="mt-6" />
        </section>
      </form>
    </div>
  );
}
