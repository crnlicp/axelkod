// Mail relay for the site canister: a canister can only make HTTPS calls, so it POSTs
// each mail here and this Worker sends it through Proton Mail's SMTP submission
// server (STARTTLS on 587). The SMTP token lives only here, as an encrypted Worker
// secret; the canister holds just RELAY_KEY, which can't read or reuse the token.
//
// POST /send   Authorization: Bearer <RELAY_KEY>
// { to, replyTo, subject, text, image, quote }  ->  200 "ok" | 4xx/5xx "<short reason>"
import { connect } from "cloudflare:sockets";

const MAX_REQUEST = 64_000;
const EMAIL = /^[^\s@<>()",;:\\[\]]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,63}$/;

const reply = (status, body) => new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method !== "POST" || url.pathname !== "/send") return reply(404, "not found");
    for (const k of ["RELAY_KEY", "SMTP_TOKEN", "SMTP_USER", "SMTP_HOST", "SMTP_PORT"]) {
      if (!env[k]) return reply(500, `relay not configured: ${k}`);
    }
    if (!(await authorized(req.headers.get("authorization") ?? "", env.RELAY_KEY))) return reply(401, "unauthorized");

    const raw = await req.text();
    if (raw.length > MAX_REQUEST) return reply(413, "too large");
    let m;
    try { m = JSON.parse(raw); } catch { return reply(400, "invalid json"); }
    const bad = invalid(m);
    if (bad) return reply(400, `invalid ${bad}`);

    try {
      await sendSmtp(env, m.to, message(env, m));
      return reply(200, "ok");
    } catch (e) {
      // Short, single line: the canister shows it to the admin.
      return reply(502, `smtp: ${String(e?.message ?? e).replace(/\s+/g, " ").slice(0, 200)}`);
    }
  },
};

/** Constant-time comparison of the bearer key (hashing first makes the lengths equal). */
async function authorized(header, key) {
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([given, key].map((v) => crypto.subtle.digest("SHA-256", enc.encode(v))));
  return given.length > 0 && crypto.subtle.timingSafeEqual(a, b);
}

function invalid(m) {
  const str = (v, max) => typeof v === "string" && v.length <= max;
  if (!m || typeof m !== "object") return "body";
  if (!str(m.to, 254) || !EMAIL.test(m.to)) return "to";
  if (!str(m.replyTo, 254) || (m.replyTo && !EMAIL.test(m.replyTo))) return "replyTo";
  if (!str(m.subject, 200) || !m.subject.trim()) return "subject";
  if (!str(m.text, 12_000) || !m.text.trim()) return "text";
  if (!str(m.quote, 12_000)) return "quote";
  if (!str(m.image, 500) || (m.image && !/^https:\/\/[^\s"'<>]+$/.test(m.image))) return "image";
  return null;
}

// ── Message ──────────────────────────────────────────────────────────────────

/** Header values never carry CR/LF (no header injection); non-ASCII is RFC 2047 encoded. */
const headerText = (v) => {
  const clean = v.replace(/[\r\n]+/g, " ").trim();
  return /^[\x20-\x7e]*$/.test(clean) ? clean : `=?UTF-8?B?${b64(clean)}?=`;
};

function b64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Base64 body wrapped at 76 characters: no line-length limits or dot-stuffing surprises. */
const b64Body = (text) => b64(text).replace(/.{1,76}/g, "$&\r\n");

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const htmlLines = (s) => escapeHtml(s).replace(/\n/g, "<br>\n");

function message(env, m) {
  const domain = env.SMTP_USER.split("@")[1];
  const boundary = `b_${crypto.randomUUID()}`;
  const text = m.quote ? `${m.text}\n\n${m.quote}` : m.text;
  const html = [
    `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#0b1f33">`,
    `<div>${htmlLines(m.text)}</div>`,
    m.image ? `<p><img src="${escapeHtml(m.image)}" alt="Axelkod" width="300" style="display:block;width:300px;max-width:100%;height:auto;border:0"></p>` : "",
    m.quote ? `<blockquote style="margin:16px 0 0;padding-left:12px;border-left:3px solid #c3cdd6;color:#4a5a6a">${htmlLines(m.quote)}</blockquote>` : "",
    `</body></html>`,
  ].join("\n");
  const headers = [
    `From: ${headerText(env.FROM_NAME || "Axelkod")} <${env.SMTP_USER}>`,
    `To: <${m.to}>`,
    ...(m.replyTo ? [`Reply-To: <${m.replyTo}>`] : []),
    `Subject: ${headerText(m.subject)}`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];
  const part = (type, body) => [`--${boundary}`, `Content-Type: ${type}; charset=utf-8`, "Content-Transfer-Encoding: base64", "", b64Body(body)].join("\r\n");
  return [...headers, "", part("text/plain", text), part("text/html", html), `--${boundary}--`, ""].join("\r\n");
}

// ── SMTP ─────────────────────────────────────────────────────────────────────

/** Reads one (possibly multi-line) SMTP reply and returns its code and text. */
function replyReader(readable) {
  const reader = readable.getReader();
  const dec = new TextDecoder();
  let buf = "";
  return {
    async read() {
      const lines = [];
      for (;;) {
        const nl = buf.indexOf("\r\n");
        if (nl < 0) {
          const { value, done } = await reader.read();
          if (done) throw new Error("connection closed");
          buf += dec.decode(value, { stream: true });
          continue;
        }
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 2);
        lines.push(line);
        if (line.length < 4 || line[3] !== "-") return { code: Number(line.slice(0, 3)), text: lines.join(" ") };
      }
    },
    release: () => reader.releaseLock(),
  };
}

async function sendSmtp(env, to, data) {
  const socket = connect({ hostname: env.SMTP_HOST, port: Number(env.SMTP_PORT) }, { secureTransport: "starttls" });
  const enc = new TextEncoder();
  let reader = replyReader(socket.readable);
  let writer = socket.writable.getWriter();
  let tls = null;
  const expect = async (code, cmd) => {
    if (cmd !== undefined) await writer.write(enc.encode(`${cmd}\r\n`));
    const r = await reader.read();
    if (r.code !== code) throw new Error(`${cmd?.split(" ")[0] ?? "greeting"}: ${r.text}`);
    return r;
  };
  try {
    await expect(220);
    await expect(250, "EHLO axelkod-mail-relay");
    await expect(220, "STARTTLS");
    reader.release();
    writer.releaseLock();
    tls = socket.startTls();
    reader = replyReader(tls.readable);
    writer = tls.writable.getWriter();
    await expect(250, "EHLO axelkod-mail-relay");
    await expect(235, `AUTH PLAIN ${b64(`\0${env.SMTP_USER}\0${env.SMTP_TOKEN}`)}`);
    await expect(250, `MAIL FROM:<${env.SMTP_USER}>`);
    await expect(250, `RCPT TO:<${to}>`);
    await expect(354, "DATA");
    // Dot-stuffing; the message already ends with CRLF.
    await expect(250, `${data.replace(/^\./gm, "..")}.`);
    await writer.write(enc.encode("QUIT\r\n")).catch(() => {});
  } finally {
    await (tls ?? socket).close().catch(() => {});
  }
}
