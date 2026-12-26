// /api/admin : master admin (Admin ID + password kept as encrypted settings, never in the code)
import { json, readBody, cleanSlug, readToken, signToken, checkAdmin, planOf, parseData, getSettings,
  newCode, cleanCode, newPin, newNfcId, nowIso, photoDb, DAY } from "../../shared/lib.js";

export async function onRequestPost({ env, request }) {
  const b = await readBody(request);
  try {
    if (b.action === "login") {
      if (!env.ADMIN_ID || !env.ADMIN_PASSWORD) return json({ error: "Admin ID / password are not set up yet." }, 500);
      if (!(await checkAdmin(env, b.id, b.password))) return json({ error: "Wrong Admin ID or password" }, 401);
      return json({ token: await signToken(env, { r: "admin" }, 7) });
    }
    const t = await readToken(env, request);
    if (!t || t.r !== "admin") return json({ error: "Please log in again" }, 401);
    const slug = cleanSlug(b.slug);
    const card = () => env.DB.prepare("SELECT * FROM cards WHERE slug = ?").bind(slug).first();

    switch (b.action) {
      case "listCards": {
        const q = String(b.q || "").trim().toLowerCase();
        const like = "%" + q.replace(/[%_]/g, "") + "%";
        const r = await env.DB.prepare("SELECT slug, pin, owner_name, mobile, email, data, free_until, premium, nfc_id, nfc_until, views, created_at FROM cards " +
          (q ? "WHERE lower(owner_name) LIKE ? OR mobile LIKE ? OR lower(email) LIKE ? OR slug LIKE ? " : "") + "ORDER BY created_at DESC LIMIT 200")
          .bind(...(q ? [like, like, like, like] : [])).all();
        const total = await env.DB.prepare("SELECT count(*) AS n, sum(premium) AS p FROM cards").first();
        return json({
          total: total.n || 0, premium: total.p || 0,
          cards: r.results.map((x) => Object.assign({ slug: x.slug, pin: x.pin, name: x.owner_name, mobile: x.mobile, email: x.email,
            company: parseData(x).company || "", views: x.views || 0, created_at: x.created_at }, planOf(x)))
        });
      }
      case "setPremium": {
        await env.DB.prepare("UPDATE cards SET premium = ?, premium_at = ? WHERE slug = ?").bind(b.on ? 1 : 0, b.on ? nowIso() : null, slug).run();
        return json({ ok: true });
      }
      case "extendFree": {
        const c = await card(); if (!c) return json({ error: "Card not found" }, 404);
        const from = Math.max(Date.now(), new Date(c.free_until).getTime());
        await env.DB.prepare("UPDATE cards SET free_until = ? WHERE slug = ?").bind(new Date(from + 365 * DAY).toISOString(), slug).run();
        return json({ ok: true });
      }
      case "nfcAssign": {
        const c = await card(); if (!c) return json({ error: "Card not found" }, 404);
        if (!c.premium) return json({ error: "NFC is only for Premium cards" }, 400);
        let id = newNfcId();
        while (await env.DB.prepare("SELECT 1 FROM cards WHERE nfc_id = ?").bind(id).first()) id = newNfcId();
        const until = c.nfc_until && new Date(c.nfc_until) > new Date() ? c.nfc_until : new Date(Date.now() + 365 * DAY).toISOString();
        await env.DB.prepare("UPDATE cards SET nfc_id = ?, nfc_until = ? WHERE slug = ?").bind(id, until, slug).run();
        return json({ nfcId: id });
      }
      case "nfcRenew": {
        const c = await card(); if (!c || !c.nfc_id) return json({ error: "No NFC card linked" }, 400);
        const from = Math.max(Date.now(), c.nfc_until ? new Date(c.nfc_until).getTime() : 0);
        await env.DB.prepare("UPDATE cards SET nfc_until = ? WHERE slug = ?").bind(new Date(from + 365 * DAY).toISOString(), slug).run();
        return json({ ok: true });
      }
      case "nfcRemove": {
        await env.DB.prepare("UPDATE cards SET nfc_id = NULL WHERE slug = ?").bind(slug).run();
        return json({ ok: true });
      }
      case "resetPin": {
        const pin = newPin();
        await env.DB.prepare("UPDATE cards SET pin = ?, fail_count = 0, locked_until = NULL WHERE slug = ?").bind(pin, slug).run();
        return json({ pin });
      }
      case "deleteCard": {
        await env.DB.prepare("DELETE FROM cards WHERE slug = ?").bind(slug).run();
        await env.DB.prepare("DELETE FROM enquiries WHERE slug = ?").bind(slug).run();
        await photoDb(env).prepare("DELETE FROM photos WHERE slug = ?").bind(slug).run();
        if (env.PHOTOS) await env.DB.prepare("DELETE FROM photos WHERE slug = ?").bind(slug).run();
        return json({ ok: true });
      }
      case "genCodes": {
        const type = b.type === "nfc" ? "nfc" : "premium";
        const n = Math.max(1, Math.min(50, parseInt(b.count, 10) || 1));
        const out = [];
        for (let i = 0; i < n; i++) {
          const code = newCode();
          await env.DB.prepare("INSERT OR IGNORE INTO codes (code, type, created_at) VALUES (?, ?, ?)").bind(code, type, nowIso()).run();
          out.push({ code, type });
        }
        return json({ codes: out });
      }
      case "listCodes": {
        const r = await env.DB.prepare("SELECT * FROM codes ORDER BY created_at DESC LIMIT 500").all();
        return json({ codes: r.results });
      }
      case "deleteCode": {
        await env.DB.prepare("DELETE FROM codes WHERE code = ? AND used_by IS NULL").bind(cleanCode(b.code)).run();
        return json({ ok: true });
      }
      case "getSettings": return json({ settings: await getSettings(env) });
      case "saveSettings": {
        const n = (v, d) => Math.max(0, parseInt(v, 10) || d);
        await env.DB.prepare("UPDATE settings SET upi = ?, mobile = ?, price_premium = ?, price_nfc = ?, free_days = ? WHERE id = 1")
          .bind(String(b.upi || "").trim().slice(0, 80), String(b.mobile || "").trim().slice(0, 20), n(b.price_premium, 1199), n(b.price_nfc, 199), Math.max(1, n(b.free_days, 365))).run();
        return json({ settings: await getSettings(env) });
      }
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    return json({ error: "Server error: " + (e.message || e) }, 500);
  }
}
