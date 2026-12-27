// /api/admin : master admin (Admin ID + password are kept in the hosting settings, never in the code)
const L = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return L.send(res, 405, { error: "POST only" });
  const b = L.body(req);
  try {
    if (b.action === "login") {
      if (!process.env.ADMIN_ID || !process.env.ADMIN_PASSWORD) return L.send(res, 500, { error: "Admin ID / password are not set up yet." });
      if (!L.checkAdmin(b.id, b.password)) return L.send(res, 401, { error: "Wrong Admin ID or password" });
      return L.send(res, 200, { token: L.signToken({ r: "admin" }, 7) });
    }
    const t = L.readToken(req);
    if (!t || t.r !== "admin") return L.send(res, 401, { error: "Please log in again" });
    const slug = L.cleanSlug(b.slug);
    const card = () => L.db.card(slug);

    switch (b.action) {
      case "listCards": {
        const rows = await L.db.listCards(String(b.q || "").trim()), n = await L.db.counts();
        return L.send(res, 200, { total: n.total, premium: n.premium, cards: rows.map((x) => Object.assign({ slug: x.slug, pin: x.pin, name: x.owner_name, mobile: x.mobile,
          email: x.email, company: L.dataOf(x).company || "", views: x.views || 0, created_at: x.created_at }, L.planOf(x))) });
      }
      case "setPremium": await L.db.updateCard(slug, { premium: !!b.on, premium_at: b.on ? L.nowIso() : null }); return L.send(res, 200, { ok: true });
      case "extendFree": {
        const c = await card(); if (!c) return L.send(res, 404, { error: "Card not found" });
        const from = Math.max(Date.now(), new Date(c.free_until).getTime());
        await L.db.updateCard(slug, { free_until: new Date(from + 365 * L.DAY).toISOString() }); return L.send(res, 200, { ok: true });
      }
      case "nfcAssign": {
        const c = await card(); if (!c) return L.send(res, 404, { error: "Card not found" });
        if (!c.premium) return L.send(res, 400, { error: "NFC is only for Premium cards" });
        let id = L.newNfcId(); while (await L.db.cardBy("nfc_id", id)) id = L.newNfcId();
        const until = c.nfc_until && new Date(c.nfc_until) > new Date() ? c.nfc_until : new Date(Date.now() + 365 * L.DAY).toISOString();
        await L.db.updateCard(slug, { nfc_id: id, nfc_until: until }); return L.send(res, 200, { nfcId: id });
      }
      case "nfcRenew": {
        const c = await card(); if (!c || !c.nfc_id) return L.send(res, 400, { error: "No NFC card linked" });
        const from = Math.max(Date.now(), c.nfc_until ? new Date(c.nfc_until).getTime() : 0);
        await L.db.updateCard(slug, { nfc_until: new Date(from + 365 * L.DAY).toISOString() }); return L.send(res, 200, { ok: true });
      }
      case "nfcRemove": await L.db.updateCard(slug, { nfc_id: null }); return L.send(res, 200, { ok: true });
      case "resetPin": { const pin = L.newPin(); await L.db.updateCard(slug, { pin, fail_count: 0, locked_until: null }); return L.send(res, 200, { pin }); }
      case "deleteCard": await L.db.deleteCard(slug); return L.send(res, 200, { ok: true });
      case "genCodes": {
        const type = b.type === "nfc" ? "nfc" : "premium", n = Math.max(1, Math.min(50, parseInt(b.count, 10) || 1));
        const rows = [], seen = new Set();
        while (rows.length < n) { const code = L.newCode(); if (!seen.has(code)) { seen.add(code); rows.push({ code, type, created_at: L.nowIso() }); } }
        await L.db.insertCodes(rows); return L.send(res, 200, { codes: rows });
      }
      case "renumber": {   // one batch of up to 200 cards that still have a name link; numeric links are left alone
        const rows = await L.db.listCards("");
        const old = rows.filter((c) => !/^\d+$/.test(c.slug));
        let done = 0;
        for (const c of old) {
          let n; do { n = String(100000 + Math.floor(Math.random() * 900000)); } while (await L.db.card(n));
          await L.db.renumberCard(c.slug, n); done++;
        }
        return L.send(res, 200, { done });
      }
      case "listCodes": return L.send(res, 200, { codes: await L.db.listCodes() });
      case "deleteCode": await L.db.deleteUnusedCode(L.cleanCode(b.code)); return L.send(res, 200, { ok: true });
      case "getSettings": return L.send(res, 200, { settings: await L.db.settings() });
      case "saveSettings": {
        const n = (v, d) => Math.max(0, parseInt(v, 10) || d);
        const s = { upi: String(b.upi || "").trim().slice(0, 80), mobile: String(b.mobile || "").trim().slice(0, 20),
          price_premium: n(b.price_premium, 1199), price_nfc: n(b.price_nfc, 199), free_days: Math.max(1, n(b.free_days, 365)) };
        await L.db.saveSettings(s); return L.send(res, 200, { settings: s });
      }
      default: return L.send(res, 400, { error: "Unknown action" });
    }
  } catch (e) { console.error(e); return L.send(res, 500, { error: "Server error: " + e.message }); }
};
