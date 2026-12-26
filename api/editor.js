// /api/editor : card owner (Card ID or mobile + PIN) and master admin edit a card
const L = require("./_lib");

async function info(row) {
  const s = await L.db.settings();
  return { slug: row.slug, data: L.dataOf(row), plan: L.planOf(row), mobile: row.mobile, email: row.email, views: row.views || 0,
    buy: { upi: s.upi || "", mobile: s.mobile || "", premium: s.price_premium, nfc: s.price_nfc } };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return L.send(res, 405, { error: "POST only" });
  const b = L.body(req);
  try {
    if (b.action === "login") {
      const who = String(b.id || "").trim(), mob = L.cleanMobile(who);
      const row = /^\d{10}$/.test(mob) ? await L.db.cardBy("mobile", mob) : await L.db.card(L.cleanSlug(who));
      if (!row) return L.send(res, 401, { error: "Card ID / mobile or PIN is wrong" });
      if (row.locked_until && new Date(row.locked_until) > new Date()) return L.send(res, 429, { error: "Too many wrong tries. Please try again after 15 minutes." });
      if (String(b.pin || "") !== row.pin) {
        const f = (row.fail_count || 0) + 1;
        await L.db.updateCard(row.slug, f >= 5 ? { fail_count: 0, locked_until: new Date(Date.now() + 15 * 60000).toISOString() } : { fail_count: f });
        return L.send(res, 401, { error: "Card ID / mobile or PIN is wrong" });
      }
      await L.db.updateCard(row.slug, { fail_count: 0, locked_until: null });
      return L.send(res, 200, { token: L.signToken({ r: "card", s: row.slug }, 30), slug: row.slug });
    }

    const slug = L.cleanSlug(b.slug), t = L.readToken(req);
    if (!t || !(t.r === "admin" || (t.r === "card" && t.s === slug))) return L.send(res, 401, { error: "Please log in again" });
    let row = await L.db.card(slug);
    if (!row) return L.send(res, 404, { error: "Card not found" });

    switch (b.action) {
      case "get": return L.send(res, 200, Object.assign({ isAdmin: t.r === "admin" }, await info(row)));

      case "save": {
        const old = L.dataOf(row), d = L.cleanData(b.data);
        if (!d.name) return L.send(res, 400, { error: "Name cannot be empty" });
        if (!row.premium) L.PREMIUM_ONLY.forEach((k) => { if (old[k] !== undefined) d[k] = old[k]; else delete d[k]; });  // Free cards keep Premium items untouched
        row = await L.db.updateCard(slug, { data: d });
        return L.send(res, 200, await info(row));
      }

      case "upload": {
        const m = /^data:(image\/(jpeg|png|webp)|application\/(pdf));base64,(.+)$/.exec(String(b.dataUrl || ""));
        if (!m) return L.send(res, 400, { error: "Not a photo or PDF" });
        const kind = ["photo", "cover", "background", "gallery", "showcase", "brochure"].includes(b.kind) ? b.kind : "gallery";
        if ((kind === "brochure") !== (m[1] === "application/pdf")) return L.send(res, 400, { error: kind === "brochure" ? "Please choose a PDF file" : "Please choose a photo" });
        if (kind !== "photo" && !row.premium) return L.send(res, 403, { error: "This is a Premium feature" });
        const buf = Buffer.from(m[4], "base64");
        if (buf.length > (kind === "brochure" ? 1500000 : 900000)) return L.send(res, 400, { error: kind === "brochure" ? "PDF is too large (max 1.5 MB)" : "Photo is too large" });
        const ext = m[3] ? "pdf" : m[2] === "jpeg" ? "jpg" : m[2];
        const url = await L.db.upload(slug + "/" + kind + "-" + Date.now() + "-" + L.newId().slice(0, 6) + "." + ext, buf, m[1]);
        return L.send(res, 200, { url });
      }

      case "activate": {
        const code = L.cleanCode(b.code);
        if (code.length !== 12) return L.send(res, 400, { error: "The code must have 12 letters/numbers." });
        const c = await L.db.code(code);
        if (!c || c.used_by) return L.send(res, 400, { error: "This code is wrong or already used." });
        if (c.type === "premium" && row.premium) return L.send(res, 400, { error: "This card is already Premium." });
        if (c.type === "nfc" && !row.premium) return L.send(res, 400, { error: "NFC is for Premium cards. Please activate Premium first." });
        if (!(await L.db.claimCode(code, slug))) return L.send(res, 400, { error: "This code is wrong or already used." });
        if (c.type === "premium") row = await L.db.updateCard(slug, { premium: true, premium_at: L.nowIso() });
        else {
          const from = Math.max(Date.now(), row.nfc_until ? new Date(row.nfc_until).getTime() : 0);   // unused days carry forward
          row = await L.db.updateCard(slug, { nfc_until: new Date(from + 365 * L.DAY).toISOString() });
        }
        return L.send(res, 200, Object.assign({ activated: c.type }, await info(row)));
      }

      case "enquiries": return L.send(res, 200, { enquiries: await L.db.enquiries(slug) });
      case "deleteEnquiry": await L.db.deleteEnquiry(String(b.id || ""), slug); return L.send(res, 200, { ok: true });
      default: return L.send(res, 400, { error: "Unknown action" });
    }
  } catch (e) { console.error(e); return L.send(res, 500, { error: "Server error: " + e.message }); }
};
