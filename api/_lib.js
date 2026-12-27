// Shared server code (files starting with "_" are not public endpoints)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DAY = 864e5;
const SB_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SB_KEY = process.env.SUPABASE_SECRET_KEY || "";
const BUCKET = "card-files";
const useSupabase = !!(SB_URL && SB_KEY);
const ON_LIVE_SITE = !!process.env.VERCEL;   // on the live site the database must be connected
function needDb() { if (!useSupabase && ON_LIVE_SITE) throw new Error("Database not connected. Add SUPABASE_URL and SUPABASE_SECRET_KEY in the hosting settings, then redeploy."); }

/* ---------------- HTTP helpers ---------------- */
function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}
function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch (e) { return {}; }
}
function baseUrl(req) { return "https://" + (req.headers["x-forwarded-host"] || req.headers.host); }

/* ---------------- Small helpers ---------------- */
const nowIso = () => new Date().toISOString();
const cleanSlug = (s) => String(s || "").toLowerCase().trim().replace(/[^a-z0-9-]/g, "");
const digits = (s) => String(s || "").replace(/\D/g, "");
function cleanMobile(s) { let d = digits(s); if (d.length === 12 && d.startsWith("91")) d = d.slice(2); return d; }
const cleanEmail = (s) => String(s || "").trim().toLowerCase();
const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
function randFrom(chars, n) { const b = crypto.randomBytes(n); let s = ""; for (let i = 0; i < n; i++) s += chars[b[i] % chars.length]; return s; }
const newCode = () => randFrom("ABCDEFGHJKMNPQRSTUVWXYZ23456789", 12);
const cleanCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const newPin = () => String(crypto.randomInt(0, 10000)).padStart(4, "0");
const newNfcId = () => randFrom("abcdefghjkmnpqrstuvwxyz23456789", 6);
const newId = () => randFrom("abcdefghijklmnopqrstuvwxyz0123456789", 16);

/* ---------------- Files from the deployment ---------------- */
async function readText(req, rel) {
  try { return fs.readFileSync(path.join(process.cwd(), rel), "utf8"); } catch (e) {}
  try { const r = await fetch(baseUrl(req) + "/" + rel); return r.ok ? await r.text() : null; } catch (e) { return null; }
}
async function readBuffer(req, url) {
  if (!/^https?:/.test(url)) { try { return fs.readFileSync(path.join(process.cwd(), url.replace(/^\//, ""))); } catch (e) {} }
  try { const r = await fetch(new URL(url, baseUrl(req) + "/").href); return r.ok ? Buffer.from(await r.arrayBuffer()) : null; } catch (e) { return null; }
}

/* ---------------- Database (Supabase; a JSON file when testing on a computer) ---------------- */
function sbHeaders(extra) {
  const h = Object.assign({ apikey: SB_KEY, "Content-Type": "application/json" }, extra || {});
  if (SB_KEY.startsWith("eyJ")) h.Authorization = "Bearer " + SB_KEY;
  return h;
}
async function sb(method, pathq, data, prefer) {
  const r = await fetch(SB_URL + "/rest/v1/" + pathq, { method, headers: sbHeaders(prefer ? { Prefer: prefer } : null), body: data === undefined ? undefined : JSON.stringify(data) });
  const t = await r.text();
  if (!r.ok) throw new Error("Database error " + r.status + ": " + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}
const E = encodeURIComponent;
const LOCAL = process.env.LOCAL_DB_FILE || "/tmp/dcv-db.json";
function ldb() {
  try { return JSON.parse(fs.readFileSync(LOCAL, "utf8")); }
  catch (e) { return { cards: {}, codes: {}, enquiries: {}, settings: { upi: "", mobile: "", price_premium: 1199, price_nfc: 199, free_days: 365 } }; }
}
function lsave(d) { fs.writeFileSync(LOCAL, JSON.stringify(d)); }

const db = {
  async card(slug) {
    needDb();
    if (useSupabase) return (await sb("GET", "cards?slug=eq." + E(slug) + "&select=*"))[0] || null;
    return ldb().cards[slug] || null;
  },
  async cardBy(field, value) {   // field: mobile | email | nfc_id
    needDb();
    if (useSupabase) return (await sb("GET", "cards?" + field + "=eq." + E(value) + "&select=*"))[0] || null;
    return Object.values(ldb().cards).find((c) => c[field] === value) || null;
  },
  async listCards(q) {
    needDb();
    if (useSupabase) {
      const f = q ? "&or=(" + ["owner_name", "mobile", "email", "slug"].map((k) => k + ".ilike.*" + E(q.replace(/[*,()]/g, "")) + "*").join(",") + ")" : "";
      return sb("GET", "cards?select=slug,pin,owner_name,mobile,email,data,free_until,premium,nfc_id,nfc_until,views,created_at&order=created_at.desc&limit=200" + f);
    }
    const all = Object.values(ldb().cards).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return q ? all.filter((c) => [c.owner_name, c.mobile, c.email, c.slug].some((v) => String(v).toLowerCase().includes(q.toLowerCase()))) : all.slice(0, 200);
  },
  async counts() {
    if (useSupabase) { const r = await sb("GET", "cards?select=premium"); return { total: r.length, premium: r.filter((x) => x.premium).length }; }
    const all = Object.values(ldb().cards); return { total: all.length, premium: all.filter((x) => x.premium).length };
  },
  async insertCard(row) {
    if (useSupabase) return (await sb("POST", "cards", row, "return=representation"))[0];
    const d = ldb(); d.cards[row.slug] = Object.assign({ premium: false, nfc_id: null, nfc_until: null, fail_count: 0, locked_until: null, views: 0 }, row); lsave(d); return d.cards[row.slug];
  },
  async updateCard(slug, patch) {
    if (useSupabase) return (await sb("PATCH", "cards?slug=eq." + E(slug), patch, "return=representation"))[0] || null;
    const d = ldb(); if (!d.cards[slug]) return null; Object.assign(d.cards[slug], patch); lsave(d); return d.cards[slug];
  },
  async renumberCard(oldSlug, newSlug) {   // copies the card under the new number, then removes the old row
    if (useSupabase) {
      const row = (await sb("GET", "cards?slug=eq." + E(oldSlug) + "&select=*"))[0];
      if (!row) return;
      await sb("POST", "cards", Object.assign({}, row, { slug: newSlug }), "return=minimal");
      await sb("PATCH", "enquiries?slug=eq." + E(oldSlug), { slug: newSlug }, "return=minimal");
      await sb("PATCH", "codes?used_by=eq." + E(oldSlug), { used_by: newSlug }, "return=minimal");
      await sb("DELETE", "cards?slug=eq." + E(oldSlug));
      return;
    }
    const d = ldb(); const c = d.cards[oldSlug]; if (!c) return;
    d.cards[newSlug] = Object.assign({}, c, { slug: newSlug }); delete d.cards[oldSlug];
    Object.values(d.enquiries).forEach((q) => { if (q.slug === oldSlug) q.slug = newSlug; });
    Object.values(d.codes).forEach((k) => { if (k.used_by === oldSlug) k.used_by = newSlug; });
    lsave(d);
  },
  async deleteCard(slug) {
    if (useSupabase) { await sb("DELETE", "cards?slug=eq." + E(slug)); await sb("DELETE", "enquiries?slug=eq." + E(slug)); return; }
    const d = ldb(); delete d.cards[slug]; Object.keys(d.enquiries).forEach((k) => { if (d.enquiries[k].slug === slug) delete d.enquiries[k]; }); lsave(d);
  },
  async addView(slug) {
    if (useSupabase) return sb("POST", "rpc/add_view", { card_slug: slug });
    const d = ldb(); if (d.cards[slug]) { d.cards[slug].views = (d.cards[slug].views || 0) + 1; lsave(d); }
  },
  async settings() {
    needDb();
    if (useSupabase) return (await sb("GET", "settings?id=eq.1&select=upi,mobile,price_premium,price_nfc,free_days"))[0] || {};
    return ldb().settings;
  },
  async saveSettings(s) {
    if (useSupabase) return sb("PATCH", "settings?id=eq.1", s);
    const d = ldb(); Object.assign(d.settings, s); lsave(d);
  },
  async insertCodes(rows) {
    if (useSupabase) return sb("POST", "codes", rows, "return=minimal");
    const d = ldb(); rows.forEach((r) => { d.codes[r.code] = Object.assign({ created_at: nowIso(), used_by: null, used_at: null }, r); }); lsave(d);
  },
  async listCodes() {
    if (useSupabase) return sb("GET", "codes?select=*&order=created_at.desc&limit=500");
    return Object.values(ldb().codes).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },
  async code(code) {
    if (useSupabase) return (await sb("GET", "codes?code=eq." + E(code) + "&select=*"))[0] || null;
    return ldb().codes[code] || null;
  },
  async claimCode(code, slug) {   // only if still unused
    const patch = { used_by: slug, used_at: nowIso() };
    if (useSupabase) return (await sb("PATCH", "codes?code=eq." + E(code) + "&used_by=is.null", patch, "return=representation"))[0] || null;
    const d = ldb(); const c = d.codes[code]; if (!c || c.used_by) return null; Object.assign(c, patch); lsave(d); return c;
  },
  async deleteUnusedCode(code) {
    if (useSupabase) return sb("DELETE", "codes?code=eq." + E(code) + "&used_by=is.null");
    const d = ldb(); if (d.codes[code] && !d.codes[code].used_by) delete d.codes[code]; lsave(d);
  },
  async addEnquiry(row) {
    if (useSupabase) return sb("POST", "enquiries", row, "return=minimal");
    const d = ldb(); d.enquiries[row.id] = row; lsave(d);
  },
  async enquiries(slug) {
    if (useSupabase) return sb("GET", "enquiries?slug=eq." + E(slug) + "&select=id,name,mobile,message,created_at&order=created_at.desc&limit=200");
    return Object.values(ldb().enquiries).filter((q) => q.slug === slug).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },
  async enquiriesSince(slug, iso) {
    if (useSupabase) return (await sb("GET", "enquiries?slug=eq." + E(slug) + "&created_at=gt." + E(iso) + "&select=id")).length;
    return Object.values(ldb().enquiries).filter((q) => q.slug === slug && q.created_at > iso).length;
  },
  async deleteEnquiry(id, slug) {
    if (useSupabase) return sb("DELETE", "enquiries?id=eq." + E(id) + "&slug=eq." + E(slug));
    const d = ldb(); if (d.enquiries[id] && d.enquiries[id].slug === slug) delete d.enquiries[id]; lsave(d);
  },
  async upload(objPath, buf, mime) {
    if (useSupabase) {
      const r = await fetch(SB_URL + "/storage/v1/object/" + BUCKET + "/" + objPath, { method: "POST", headers: sbHeaders({ "Content-Type": mime, "x-upsert": "true" }), body: buf });
      if (!r.ok) throw new Error("Upload failed: " + (await r.text()).slice(0, 200));
      return SB_URL + "/storage/v1/object/public/" + BUCKET + "/" + objPath;
    }
    const f = path.join(process.cwd(), "cards", "uploads", objPath);
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf);
    return "/cards/uploads/" + objPath;
  }
};

/* ---------------- Login tokens ---------------- */
function secret() { return "dcv|" + (process.env.ADMIN_PASSWORD || "") + "|" + (process.env.ADMIN_ID || "") + "|" + SB_KEY; }
function signToken(payload, days) {
  const b = Buffer.from(JSON.stringify(Object.assign({}, payload, { e: Date.now() + days * DAY }))).toString("base64url");
  return b + "." + crypto.createHmac("sha256", secret()).update(b).digest("base64url");
}
function readToken(req) {
  const t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const [b, sig] = t.split(".");
  if (!b || !sig) return null;
  const good = crypto.createHmac("sha256", secret()).update(b).digest("base64url");
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try { const p = JSON.parse(Buffer.from(b, "base64url").toString()); return p.e > Date.now() ? p : null; } catch (e) { return null; }
}
function same(a, b) { const x = crypto.createHash("sha256").update(String(a || "")).digest(), y = crypto.createHash("sha256").update(String(b || "")).digest(); return crypto.timingSafeEqual(x, y); }
function checkAdmin(id, pw) {
  if (!process.env.ADMIN_ID || !process.env.ADMIN_PASSWORD) return false;
  return same(id, process.env.ADMIN_ID) && same(pw, process.env.ADMIN_PASSWORD);
}

/* ---------------- Plans ---------------- */
function planOf(row) {
  const now = Date.now();
  const nfcActive = !!(row.premium && row.nfc_id && row.nfc_until && new Date(row.nfc_until).getTime() >= now);
  if (row.premium) return { plan: "premium", nfcActive, nfcId: row.nfc_id || "", nfcUntil: row.nfc_until || "" };
  const fu = new Date(row.free_until).getTime();
  if (now <= fu) return { plan: "free", freeUntil: row.free_until, daysLeft: Math.ceil((fu - now) / DAY), nfcActive: false };
  return { plan: "inactive", freeUntil: row.free_until, daysLeft: 0, nfcActive: false };
}
const PREMIUM_ONLY = ["cover", "background", "gallery", "theme", "booking", "bookingLabel", "cta", "sms", "services", "testimonials", "certificates", "showcase", "video", "brochure", "enquiry", "order", "titles", "colors", "notes", "galleries", "notesList", "noBoxes", "sepGaps", "bgVeil"];
function dataOf(row) { const d = row.data; if (!d) return {}; if (typeof d === "string") { try { return JSON.parse(d); } catch (e) { return {}; } } return JSON.parse(JSON.stringify(d)); }
function publicCard(row) {
  const p = planOf(row);
  if (p.plan === "inactive") return null;
  const d = dataOf(row); d.plan = p.plan;
  if (p.plan === "free") PREMIUM_ONLY.forEach((k) => { delete d[k]; });
  return d;
}
// Card from the database, or a sample card file in /cards
async function loadCard(req, slug) {
  if (!slug) return { row: null, d: null };
  let row = null; try { row = await db.card(slug); } catch (e) { console.error(e.message); }   // sample cards below still work
  if (row) return { row, d: publicCard(row) };
  const t = await readText(req, "cards/" + slug + ".json");
  if (!t) return { row: null, d: null };
  try { const d = JSON.parse(t); d.plan = "premium"; return { row: null, d, sample: true }; } catch (e) { return { row: null, d: null }; }
}

/* ---------------- Card details sent from the Edit page ---------------- */
const THEMES = ["retail", "corporate", "creative"];
const str = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 200);
const pic = (v) => { const s = str(v, 400); return /^https:\/\/[^\s"<>]+$/i.test(s) || /^\/cards\/uploads\/[\w\/.-]+$/.test(s) ? s : ""; };
const link = (v) => { let s = str(v, 500).replace(/[<>"]/g, ""); if (s && !/^https?:\/\//i.test(s)) s = "https://" + s; return s; };
function cleanData(d) {
  d = d || {};
  const o = {
    theme: THEMES.includes(d.theme) || /^p([1-9]|1\d|2[0-5])$/.test(String(d.theme || "")) ? d.theme : "p1",
    design: /^d([1-9]|1\d|20)$/.test(String(d.design || "")) ? d.design : "d1",
    name: str(d.name, 80), title: str(d.title, 80), company: str(d.company, 100),
    photo: pic(d.photo), cover: pic(d.cover), background: pic(d.background), about: str(d.about, 1000),
    phone: str(d.phone, 20), whatsapp: digits(str(d.whatsapp, 20)), whatsappMessage: str(d.whatsappMessage, 200), email: str(d.email, 100),
    website: link(d.website), address: str(d.address, 300), mapsUrl: link(d.mapsUrl),
    upi: { id: str(d.upi && d.upi.id, 80), name: str(d.upi && d.upi.name, 80) },
    hours: (Array.isArray(d.hours) ? d.hours : []).slice(0, 10).map((h) => ({ day: str(h && h.day, 40), time: str(h && h.time, 60) })).filter((h) => h.day || h.time),
    links: {}, social: {},
    booking: link(d.booking), bookingLabel: str(d.bookingLabel, 40),
    cta: { text: str(d.cta && d.cta.text, 40), url: link(d.cta && d.cta.url) },
    sms: !!d.sms, noBoxes: !!d.noBoxes,
    bgVeil: (d.bgVeil === "" || d.bgVeil == null || !Number.isFinite(+d.bgVeil)) ? undefined : Math.min(100, Math.max(0, Math.round(+d.bgVeil))),
    services: (Array.isArray(d.services) ? d.services : []).map((x) => str(x, 40)).filter(Boolean).slice(0, 20),
    testimonials: (Array.isArray(d.testimonials) ? d.testimonials : []).slice(0, 5).map((t) => ({ name: str(t && t.name, 60), text: str(t && t.text, 300) })).filter((t) => t.text),
    certificates: (Array.isArray(d.certificates) ? d.certificates : []).slice(0, 10).map((c) => ({ title: str(c && c.title, 100), by: str(c && c.by, 80) })).filter((c) => c.title),
    showcase: (Array.isArray(d.showcase) ? d.showcase : []).slice(0, 9).map((x) => ({ photo: pic(x && x.photo), title: str(x && x.title, 60), price: str(x && x.price, 30) })).filter((x) => x.photo || x.title),
    video: /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(str(d.video, 200)) ? link(d.video) : "",
    brochure: { url: pic(d.brochure && d.brochure.url), name: str(d.brochure && d.brochure.name, 60) },
    enquiry: !!d.enquiry,
    order: [], titles: {}, colors: {}
  };
  // Older cards: one gallery + one notes text -> lists
  const map = { gallery: "g_main", notes: "n_main" };
  const okId = (v) => /^[a-z0-9]{3,10}$/.test(String(v || ""));
  const rawG = Array.isArray(d.galleries) ? d.galleries : (Array.isArray(d.gallery) && d.gallery.length ? [{ id: "main", photos: d.gallery.map((u) => ({ url: u })) }] : []);
  const rawN = Array.isArray(d.notesList) ? d.notesList : (d.notes ? [{ id: "main", text: d.notes }] : []);
  const seen = new Set();
  o.galleries = rawG.slice(0, 20).map((g) => ({
    id: okId(g && g.id) && !seen.has("g" + g.id) ? (seen.add("g" + g.id), g.id) : (() => { let x; do x = newId().slice(0, 8).toLowerCase(); while (seen.has("g" + x)); seen.add("g" + x); return x; })(),
    desc: str(g && g.desc, 300),
    photos: (Array.isArray(g && g.photos) ? g.photos : []).slice(0, 30).map((p) => ({ url: pic(p && p.url), text: "" })).filter((p) => p.url)
  }));
  o.notesList = rawN.slice(0, 20).map((n) => ({
    id: okId(n && n.id) && !seen.has("n" + n.id) ? (seen.add("n" + n.id), n.id) : (() => { let x; do x = newId().slice(0, 8).toLowerCase(); while (seen.has("n" + x)); seen.add("n" + x); return x; })(),
    text: str(n && n.text, 2000)
  }));
  o.sepGaps = {};
  if (d.sepGaps && typeof d.sepGaps === "object") Object.keys(d.sepGaps).slice(0, 100).forEach((k) => {
    const n = parseInt(d.sepGaps[k], 10);
    if (/^[a-z_][a-z0-9_]{0,20}$/i.test(k) && n >= 1 && n <= 10) o.sepGaps[k] = n;
  });
  const SEC = ["about", "services", "address", "hours", "links", "video", "showcase", "testi", "cert", "brochure", "enquiry", "social", "galleries"]
    .concat(o.galleries.map((g) => "g_" + g.id), o.notesList.map((n) => "n_" + n.id));
  (Array.isArray(d.order) ? d.order : []).map((k) => { k = map[k] || k; return /^g_/.test(k) ? "galleries" : k; }).forEach((k) => { if (SEC.includes(k) && !o.order.includes(k)) o.order.push(k); });
  const TT = Object.assign({}, d.titles && typeof d.titles === "object" ? d.titles : {});
  Object.keys(map).forEach((k) => { if (TT[k] && !TT[map[k]]) TT[map[k]] = TT[k]; });
  SEC.forEach((k) => { const v = str(TT[k], 80); if (v) o.titles[k] = v; });
  const CC = d.colors && typeof d.colors === "object" ? d.colors : {};
  ["name", "heading", "text"].forEach((k) => { if (/^#[0-9a-f]{6}$/i.test(String(CC[k] || ""))) o.colors[k] = String(CC[k]).toLowerCase(); });
  o.links.googleReview = link(d.links && d.links.googleReview);
  const rawC = Array.isArray(d.catalogues) ? d.catalogues : (d.links && d.links.catalogue ? [{ name: "", url: d.links.catalogue }] : []);
  o.catalogues = rawC.slice(0, 20).map((c) => ({ name: str(c && c.name, 40), url: link(c && c.url) })).filter((c) => c.url);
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
function buildVcard(d, cardUrl, photoB64) {
  const plain = (s) => String(s || "").replace(/\[\/?[biu]\]/g, "");
  d = Object.assign({}, d, { name: plain(d.name), title: plain(d.title), company: plain(d.company) });
  const parts = String(d.name || "").trim().split(/\s+/); const last = parts.length > 1 ? parts.pop() : "";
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
const escAttr = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

module.exports = {
  DAY, send, body, baseUrl, nowIso, cleanSlug, digits, cleanMobile, cleanEmail, validEmail, newCode, cleanCode, newPin, newNfcId, newId,
  readText, readBuffer, db, useSupabase, signToken, readToken, checkAdmin, planOf, PREMIUM_ONLY, dataOf, publicCard, loadCard, cleanData, buildVcard, escAttr
};
