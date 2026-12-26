// Shared server code for all functions (not a public page)
export const DAY = 864e5;

/* ---------------- Responses ---------------- */
export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
export async function readBody(request) { try { return await request.json(); } catch (e) { return {}; } }

/* ---------------- Small helpers ---------------- */
export const nowIso = () => new Date().toISOString();
export const cleanSlug = (s) => String(s || "").toLowerCase().trim().replace(/[^a-z0-9-]/g, "");
export const digits = (s) => String(s || "").replace(/\D/g, "");
export function cleanMobile(s) { let d = digits(s); if (d.length === 12 && d.startsWith("91")) d = d.slice(2); return d; }
export const cleanEmail = (s) => String(s || "").trim().toLowerCase();
export const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

function randFrom(chars, n) {
  const b = new Uint8Array(n); crypto.getRandomValues(b);
  let s = ""; for (let i = 0; i < n; i++) s += chars[b[i] % chars.length]; return s;
}
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const newCode = () => randFrom(CODE_CHARS, 12);
export const cleanCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const newPin = () => randFrom("0123456789", 4);
export const newNfcId = () => randFrom("abcdefghjkmnpqrstuvwxyz23456789", 6);
export const newId = () => randFrom("abcdefghijklmnopqrstuvwxyz0123456789", 16);

/* ---------------- Login tokens (signed, no database needed) ---------------- */
const enc = new TextEncoder();
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlStr = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64urlStr = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
async function hmac(env, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode("dcpro|" + (env.ADMIN_PASSWORD || "") + "|" + (env.ADMIN_ID || "")),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}
export async function signToken(env, payload, days) {
  const body = b64urlStr(JSON.stringify(Object.assign({}, payload, { e: Date.now() + days * DAY })));
  return body + "." + await hmac(env, body);
}
export async function readToken(env, request) {
  const t = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const [body, sig] = t.split(".");
  if (!body || !sig || sig !== await hmac(env, body)) return null;
  try { const p = JSON.parse(unb64urlStr(body)); return p.e > Date.now() ? p : null; } catch (e) { return null; }
}
async function sha(s) { return b64url(await crypto.subtle.digest("SHA-256", enc.encode(String(s || "")))); }
export async function checkAdmin(env, id, pw) {
  if (!env.ADMIN_ID || !env.ADMIN_PASSWORD) return false;
  return (await sha(id)) === (await sha(env.ADMIN_ID)) && (await sha(pw)) === (await sha(env.ADMIN_PASSWORD));
}

/* ---------------- Settings ---------------- */
export async function getSettings(env) {
  const s = await env.DB.prepare("SELECT upi, mobile, price_premium, price_nfc, free_days FROM settings WHERE id = 1").first();
  return s || { upi: "", mobile: "", price_premium: 1199, price_nfc: 199, free_days: 365 };
}

/* ---------------- Plans ---------------- */
// premium = everything (one-time). free = plain card until free_until. inactive = free period over.
export function planOf(row) {
  const now = Date.now();
  const nfcActive = !!(row.premium && row.nfc_id && row.nfc_until && new Date(row.nfc_until).getTime() >= now);
  if (row.premium) return { plan: "premium", nfcActive, nfcId: row.nfc_id || "", nfcUntil: row.nfc_until || "" };
  const fu = new Date(row.free_until).getTime();
  if (now <= fu) return { plan: "free", freeUntil: row.free_until, daysLeft: Math.ceil((fu - now) / DAY), nfcActive: false };
  return { plan: "inactive", freeUntil: row.free_until, daysLeft: 0, nfcActive: false };
}
export const PREMIUM_ONLY = ["cover", "background", "gallery", "theme", "booking", "bookingLabel", "cta", "sms", "services", "testimonials", "certificates", "showcase", "video", "brochure", "enquiry"];
export function parseData(row) { try { return JSON.parse(row.data || "{}"); } catch (e) { return {}; } }
// What visitors are allowed to see
export function publicCard(row) {
  const p = planOf(row);
  if (p.plan === "inactive") return null;
  const d = parseData(row);
  d.plan = p.plan;
  if (p.plan === "free") PREMIUM_ONLY.forEach((k) => { delete d[k]; });
  return d;
}

/* ---------------- Card details sent from the Edit page ---------------- */
const THEMES = ["retail", "corporate", "creative"];
const str = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 200);
const pic = (v) => { const s = str(v, 300); return /^\/api\/photo\?id=[a-z0-9]+$/.test(s) || /^https:\/\/[^\s"<>]+$/i.test(s) ? s : ""; };
const link = (v) => { let s = str(v, 500).replace(/[<>"]/g, ""); if (s && !/^https?:\/\//i.test(s)) s = "https://" + s; return s; };
export function cleanData(d) {
  d = d || {};
  const o = {
    theme: THEMES.includes(d.theme) || /^p([1-9]|1\d|2[0-5])$/.test(String(d.theme || "")) ? d.theme : "p1",
    design: /^d([1-9]|1\d|20)$/.test(String(d.design || "")) ? d.design : "d1",
    name: str(d.name, 80), title: str(d.title, 80), company: str(d.company, 100),
    photo: pic(d.photo), cover: pic(d.cover), background: pic(d.background), about: str(d.about, 1000),
    phone: str(d.phone, 20), whatsapp: digits(str(d.whatsapp, 20)),
    whatsappMessage: str(d.whatsappMessage, 200), email: str(d.email, 100),
    website: link(d.website), address: str(d.address, 300), mapsUrl: link(d.mapsUrl),
    upi: { id: str(d.upi && d.upi.id, 80), name: str(d.upi && d.upi.name, 80) },
    hours: (Array.isArray(d.hours) ? d.hours : []).slice(0, 10)
      .map((h) => ({ day: str(h && h.day, 40), time: str(h && h.time, 60) })).filter((h) => h.day || h.time),
    links: {}, social: {},
    gallery: (Array.isArray(d.gallery) ? d.gallery : []).map(pic).filter(Boolean).slice(0, 6),
    // ---- Premium sections ----
    booking: link(d.booking), bookingLabel: str(d.bookingLabel, 40),
    cta: { text: str(d.cta && d.cta.text, 40), url: link(d.cta && d.cta.url) },
    sms: !!d.sms,
    services: (Array.isArray(d.services) ? d.services : []).map((x) => str(x, 40)).filter(Boolean).slice(0, 20),
    testimonials: (Array.isArray(d.testimonials) ? d.testimonials : []).slice(0, 5)
      .map((t) => ({ name: str(t && t.name, 60), text: str(t && t.text, 300) })).filter((t) => t.text),
    certificates: (Array.isArray(d.certificates) ? d.certificates : []).slice(0, 10)
      .map((c) => ({ title: str(c && c.title, 100), by: str(c && c.by, 80) })).filter((c) => c.title),
    showcase: (Array.isArray(d.showcase) ? d.showcase : []).slice(0, 9)
      .map((x) => ({ photo: pic(x && x.photo), title: str(x && x.title, 60), price: str(x && x.price, 30) })).filter((x) => x.photo || x.title),
    video: /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(str(d.video, 200)) ? link(d.video) : "",
    brochure: { url: pic(d.brochure && d.brochure.url), name: str(d.brochure && d.brochure.name, 60) },
    enquiry: !!d.enquiry
  };
  ["googleReview", "menu", "loyalty", "catalogue"].forEach((k) => { o.links[k] = link(d.links && d.links[k]); });
  const S = d.social && typeof d.social === "object" ? d.social : {};
  Object.keys(S).slice(0, 80).forEach((k) => {
    if (!/^[a-zA-Z]{1,30}$/.test(k)) return;
    const v = str(S[k], 300).replace(/[<>"]/g, "");
    if (v && !/^(javascript|data):/i.test(v)) o.social[k] = v;
  });
  if (o.whatsapp.length === 10) o.whatsapp = "91" + o.whatsapp;
  return o;
}

/* ---------------- vCard ---------------- */
const vEsc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
function fold(line) { const out = []; let i = 0; while (i < line.length) { const n = i ? 74 : 75; out.push((i ? " " : "") + line.slice(i, i + n)); i += n; } return out.join("\r\n"); }
export function buildVcard(d, cardUrl, photoB64) {
  const parts = String(d.name || "").trim().split(/\s+/);
  const last = parts.length > 1 ? parts.pop() : "";
  const L = ["BEGIN:VCARD", "VERSION:3.0", "N:" + vEsc(last) + ";" + vEsc(parts.join(" ")) + ";;;", "FN:" + vEsc(d.name)];
  if (d.company) L.push("ORG:" + vEsc(d.company));
  if (d.title) L.push("TITLE:" + vEsc(d.title));
  if (d.phone) L.push("TEL;TYPE=CELL,VOICE:" + d.phone);
  if (d.whatsapp && digits(d.whatsapp).slice(-10) !== digits(d.phone).slice(-10)) L.push("TEL;TYPE=CELL:+" + digits(d.whatsapp));
  if (d.email) L.push("EMAIL;TYPE=INTERNET:" + d.email);
  if (d.website) L.push("URL:" + d.website);
  L.push("URL:" + cardUrl);
  if (d.address) L.push("ADR;TYPE=WORK:;;" + vEsc(d.address) + ";;;;");
  if (d.about) L.push("NOTE:" + vEsc(d.about));
  if (photoB64) L.push(fold("PHOTO;ENCODING=b;TYPE=JPEG:" + photoB64));
  L.push("END:VCARD");
  return L.join("\r\n") + "\r\n";
}
export function escAttr(s) { return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

/* ---------------- Photos (kept in the database) ---------------- */
export const photoDb = (env) => env.PHOTOS || env.DB;
export async function getPhoto(env, id) {
  let r = null;
  if (env.PHOTOS) r = await env.PHOTOS.prepare("SELECT mime, data FROM photos WHERE id = ?").bind(id).first();
  if (!r) r = await env.DB.prepare("SELECT mime, data FROM photos WHERE id = ?").bind(id).first();
  return r;
}

/* ---------------- Static files (templates, sample cards) ---------------- */
export async function asset(env, request, path) {
  let r = await env.ASSETS.fetch(new URL(path, request.url));
  for (let i = 0; i < 3 && r.status >= 300 && r.status < 400 && r.headers.get("Location"); i++)
    r = await env.ASSETS.fetch(new URL(r.headers.get("Location"), request.url));
  return r.ok ? r : null;
}
