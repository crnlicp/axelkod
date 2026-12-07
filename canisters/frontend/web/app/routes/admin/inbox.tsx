import { useCallback, useEffect, useState } from "react";
import { Area, Lang, Status, type Message, type MessagePage } from "../../bindings/site";
import { useAdminLang, type AdminDict } from "../../admin/i18n";
import { errMessage, type BackendErr } from "../../admin/result";
import { useAdmin } from "../../admin/session";
import { Toast, type Feedback } from "../../admin/toast";

const PAGE = 25;
/** Replies go out in the sender's language, whatever the admin's. */
const SUBJECT: Record<Lang, string> = { [Lang.sv]: "Sv: Ditt meddelande till Axelkod", [Lang.en]: "Re: Your message to Axelkod" };
const statusLabel = (t: AdminDict, s: Status) => t.inbox.status[s as "new" | "read" | "handled"];
const areaLabel = (t: AdminDict, a: Area) => t.areas[a as keyof AdminDict["areas"]];
const filters = (t: AdminDict): Array<{ key: Status | "all"; label: string }> => [
  { key: "all", label: t.inbox.all }, { key: Status.new, label: t.inbox.newPl }, { key: Status.read, label: t.inbox.readPl }, { key: Status.handled, label: t.inbox.handledPl },
];

const date = (ns: bigint, t: AdminDict) =>
  new Date(Number(ns / 1_000_000n)).toLocaleString(t.locale, { dateStyle: "short", timeStyle: "short" });

function errText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

export default function Inbox() {
  const { actor, setUnread } = useAdmin();
  const { t } = useAdminLang();
  const x = t.inbox;
  const [filter, setFilter] = useState<Status | "all">("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<MessagePage | null>(null);
  const [selected, setSelected] = useState<Message | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setOffset(0); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    try {
      const res = await actor.listMessages(
        { status: filter === "all" ? undefined : filter, search: query || undefined },
        { offset: BigInt(offset), limit: BigInt(PAGE) },
      );
      if (res.__kind__ === "err") throw new Error(res.err.__kind__);
      setPage(res.ok);
      setUnread(Number(res.ok.unread));
      return res.ok;
    } catch (e) {
      setFeedback({ ok: false, text: x.loadFailed(errText(e)) });
      return null;
    }
  }, [actor, filter, query, offset, setUnread, x]);

  useEffect(() => { void load(); }, [load]);

  async function run(label: string, call: () => Promise<{ __kind__: "ok" } | { __kind__: "err"; err: { __kind__: string } }>) {
    try {
      const res = await call();
      if (res.__kind__ === "err") throw new Error(res.err.__kind__);
      setFeedback({ ok: true, text: label });
      const fresh = await load();
      if (selected && fresh) setSelected(fresh.items.find((m) => m.id === selected.id) ?? null);
    } catch (e) {
      setFeedback({ ok: false, text: t.actionFailed(errText(e)) });
    }
  }

  async function open(m: Message) {
    setSelected(m);
    if (m.status === Status.new) {
      await run(x.markedAs(statusLabel(t, Status.read)), () => actor.setStatus(m.id, Status.read));
    }
  }

  async function exportCsv() {
    try {
      const res = await actor.exportMessagesCsv();
      if (res.__kind__ === "err") throw new Error(res.err.__kind__);
      const url = URL.createObjectURL(new Blob(["﻿" + res.ok], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${x.csvName}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setFeedback({ ok: false, text: x.exportFailed(errText(e)) });
    }
  }

  const total = page ? Number(page.total) : 0;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl uppercase">{x.title}</h1>
        <button type="button" className="btn btn-secondary" onClick={() => void exportCsv()}>{x.export}</button>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div role="group" aria-label={x.filterLabel} className="flex flex-wrap gap-1">
          {filters(t).map((f) => (
            <button key={f.key} type="button" aria-pressed={filter === f.key}
              className="rounded-md border border-[var(--input-border)] px-3 py-1.5 text-sm font-medium aria-pressed:bg-[var(--color-navy-900)] aria-pressed:text-white"
              onClick={() => { setFilter(f.key); setOffset(0); }}>
              {f.label}{f.key === Status.new && page ? ` (${page.unread})` : ""}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2">
          <span className="text-sm font-medium">{x.search}</span>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={x.searchPlaceholder}
            className="w-64 rounded-md border border-[var(--input-border)] bg-bg px-3 py-1.5" />
        </label>
      </div>

      <Toast status={feedback} />

      <div className="mt-2 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section aria-label={x.messages}>
          {page && page.items.length === 0 && <p className="card text-muted">{x.none}</p>}
          <ul className="space-y-2">
            {page?.items.map((m) => {
              const unread = m.status === Status.new;
              return (
              <li key={m.id.toString()}>
                <button type="button" onClick={() => void open(m)} aria-current={selected?.id === m.id ? "true" : undefined}
                  className={`relative w-full rounded-lg border p-4 pl-9 text-left aria-[current=true]:border-accent ${unread ? "border-brand/40 bg-[var(--bg-elev)]" : "border-border bg-bg"}`}>
                  {unread && <span aria-hidden="true" className="absolute left-3.5 top-[1.4rem] h-2.5 w-2.5 rounded-full bg-brand shadow-[0_0_8px_var(--color-brand)]" />}
                  <span className="flex items-center justify-between gap-3">
                    <span className={`truncate ${unread ? "font-extrabold text-fg" : "font-normal text-muted"}`}>{m.name}</span>
                    <span className={`shrink-0 text-xs ${unread ? "font-semibold text-brand" : "text-muted"}`}>{date(m.createdAt, t)}</span>
                  </span>
                  <span className={`mt-1 flex items-center justify-between gap-3 text-sm ${unread ? "font-medium text-fg/80" : "text-muted"}`}>
                    <span className="truncate">{areaLabel(t, m.area)} · {m.email}</span>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${unread ? "border-brand/50 bg-brand/15 font-semibold text-fg" : "border-border"}`}>{statusLabel(t, m.status)}</span>
                  </span>
                </button>
              </li>
              );
            })}
          </ul>
          {total > PAGE && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <button type="button" className="btn btn-secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{x.prev}</button>
              <span>{x.range(offset + 1, Math.min(offset + PAGE, total), total)}</span>
              <button type="button" className="btn btn-secondary" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>{x.next}</button>
            </div>
          )}
        </section>

        {selected ? (
          <MessageDetail key={selected.id.toString()} m={selected} run={run} onDeleted={() => setSelected(null)} />
        ) : (
          <p className="card hidden text-muted lg:block">{x.choose}</p>
        )}
      </div>
    </div>
  );
}

function MessageDetail({ m, run, onDeleted }: {
  m: Message;
  run: (label: string, call: () => Promise<{ __kind__: "ok" } | { __kind__: "err"; err: { __kind__: string } }>) => Promise<void>;
  onDeleted: () => void;
}) {
  const { actor } = useAdmin();
  const { t } = useAdminLang();
  const x = t.inbox;
  const [note, setNote] = useState(m.adminNote ?? "");
  const [subject, setSubject] = useState(SUBJECT[m.lang]);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      await run(x.sent, async () => {
        const r = await actor.replyToMessage(m.id, subject, reply);
        if (r.__kind__ === "err") throw new Error(errMessage(r.err as BackendErr, t));
        setReply("");
        return { __kind__: "ok" as const };
      });
    } finally {
      setSending(false);
    }
  }
  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[7rem_1fr] gap-2 py-1"><dt className="text-muted">{label}</dt><dd className="break-words">{value}</dd></div>
  );
  return (
    <article className="card" aria-labelledby="msg-title">
      <h2 id="msg-title" className="text-2xl">{m.name}</h2>
      <dl className="mt-3 text-sm">
        {row(x.received, date(m.createdAt, t))}
        {row(x.email, <a href={`mailto:${m.email}`}>{m.email}</a>)}
        {m.phone && row(x.phone, <a href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}>{m.phone}</a>)}
        {m.company && row(x.company, m.company)}
        {row(x.area, areaLabel(t, m.area))}
        {row(x.language, m.lang)}
        {row(x.statusLabel, statusLabel(t, m.status))}
      </dl>
      <h3 className="mt-5 text-lg">{x.message}</h3>
      <p className="mt-1 whitespace-pre-wrap rounded-md bg-bg p-3">{m.message}</p>

      {m.replies.length > 0 && (
        <section aria-labelledby="replies-title" className="mt-5">
          <h3 id="replies-title" className="text-lg">{x.replies}</h3>
          <ol className="mt-1 space-y-2">
            {m.replies.map((r) => (
              <li key={r.at.toString()} className="rounded-md border border-border p-3">
                <p className="text-sm text-muted">{date(r.at, t)} · {r.subject}</p>
                <p className="mt-1 whitespace-pre-wrap">{r.body}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <form onSubmit={sendReply} className="mt-5 space-y-2" aria-labelledby="reply-title">
        <h3 id="reply-title" className="text-lg">{x.replyTo(m.email)}</h3>
        <label htmlFor="reply-subject" className="block text-sm font-medium">{x.subject}</label>
        <input id="reply-subject" maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded-md border border-[var(--input-border)] bg-bg px-3 py-2" />
        <label htmlFor="reply-body" className="block text-sm font-medium">{x.replyBody}</label>
        <textarea id="reply-body" rows={6} maxLength={10000} value={reply} onChange={(e) => setReply(e.target.value)}
          aria-describedby="reply-hint" className="w-full rounded-md border border-[var(--input-border)] bg-bg px-3 py-2" />
        <p id="reply-hint" className="text-sm text-muted">{x.replyHint}</p>
        <button type="submit" className="btn btn-primary" disabled={sending || !reply.trim() || !subject.trim()}>{sending ? x.sending : x.send}</button>
      </form>

      <div className="mt-5 flex flex-wrap gap-2">
        {[Status.new, Status.read, Status.handled].filter((s) => s !== m.status).map((s) => (
          <button key={s} type="button" className="btn btn-secondary" onClick={() => void run(x.markedAs(statusLabel(t, s)), () => actor.setStatus(m.id, s))}>
            {x.markAs(statusLabel(t, s))}
          </button>
        ))}
      </div>

      <label htmlFor="note" className="mt-5 block font-medium">{x.note}</label>
      <textarea id="note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)}
        className="mt-1 w-full rounded-md border border-[var(--input-border)] bg-bg px-3 py-2" />
      <div className="mt-3 flex flex-wrap justify-between gap-2">
        <button type="button" className="btn btn-primary" onClick={() => void run(x.noteSaved, () => actor.setNote(m.id, note))}>{x.saveNote}</button>
        <button type="button" className="btn btn-secondary text-[var(--error)]"
          onClick={() => {
            if (confirm(x.confirmDelete(m.name))) {
              void run(x.deleted, () => actor.deleteMessage(m.id)).then(onDeleted);
            }
          }}>
          {t.remove}
        </button>
      </div>
    </article>
  );
}
