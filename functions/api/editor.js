// /api/editor : card owner (Card ID or mobile + PIN) and master admin edit a card
import { json, readBody, cleanSlug, cleanMobile, readToken, signToken, planOf, parseData, cleanData, getSettings,
  cleanCode, newId, nowIso, photoDb, DAY, PREMIUM_ONLY } from "../../shared/lib.js";

function info(row, s) {
  const p = planOf(row);
  return {
    slug: row.slug, data: parseData(row), plan: p, mobile: row.mobile, email: row.email, views: row.views || 0,
    buy: { upi: s.upi || "", mobile: s.mobile || "", premium: s.price_premium, nfc: s.price_nfc }
  };
}

export async function onRequestPost({ env, request }) {
  const b = await readBody(request);
  try {
    if (b.action === "login") {
      const who = String(b.id || "").trim();
      const mob = cleanMobile(who);
      const row = /^\d{10}$/.test(mob)
        ? await env.DB.prepare("SELECT * FROM cards WHERE mobile = ?").bind(mob).first()
        : await env.DB.prepare("SELECT * FROM cards WHERE slug = ?").bind(cleanSlug(who)).first();
      if (!row) return json({ error: "Card ID / mobile or PIN is wrong" }, 401);
      if (row.locked_until && new Date(row.locked_until) > new Date()) return json({ error: "Too many wrong tries. Please try again after 15 minutes." }, 429);
      if (String(b.pin || "") !== row.pin) {
        const f = (row.fail_count || 0) + 1;
        if (f >= 5) await env.DB.prepare("UPDATE cards SET fail_count = 0, locked_until = ? WHERE slug = ?").bind(new Date(Date.now() + 15 * 60000).toISOString(), row.slug).run();
        else await env.DB.prepare("UPDATE cards SET fail_count = ? WHERE slug = ?").bind(f, row.slug).run();
        return json({ error: "Card ID / mobile or PIN is wrong" }, 401);
      }
      await env.DB.prepare("UPDATE cards SET fail_count = 0, locked_until = NULL WHERE slug = ?").bind(row.slug).run();
      return json({ token: await signToken(env, { r: "card", s: row.slug }, 30), slug: row.slug });
    }

    const slug = cleanSlug(b.slug);
    const t = await readToken(env, request);
    if (!t || !(t.r === "admin" || (t.r === "card" && t.s === slug))) return json({ error: "Please log in again" }, 401);
    let row = await env.DB.prepare("SELECT * FROM cards WHERE slug = ?").bind(slug).first();
    if (!row) return json({ error: "Card not found" }, 404);
    const s = await getSettings(env);
    const reload = async () => (row = await env.DB.prepare("SELECT * FROM cards WHERE slug = ?").bind(slug).first());

    switch (b.action) {
      case "get": return json(Object.assign({ isAdmin: t.r === "admin" }, info(row, s)));

      case "save": {
        const old = parseData(row), d = cleanData(b.data);
        if (!d.name) return json({ error: "Name cannot be empty" }, 400);
        if (!row.premium) PREMIUM_ONLY.forEach((k) => { if (old[k] !== undefined) d[k] = old[k]; else delete d[k]; });   // Free cards keep Premium items untouched
        await env.DB.prepare("UPDATE cards SET data = ? WHERE slug = ?").bind(JSON.stringify(d), slug).run();
        await reload();
        return json(info(row, s));
      }

      case "upload": {
        const m = /^data:(image\/(jpeg|png|webp)|application\/(pdf));base64,(.+)$/.exec(String(b.dataUrl || ""));
        if (!m) return json({ error: "Not a photo or PDF" }, 400);
        const kind = ["photo", "cover", "background", "gallery", "showcase", "brochure"].includes(b.kind) ? b.kind : "gallery";
        if ((kind === "brochure") !== (m[1] === "application/pdf")) return json({ error: kind === "brochure" ? "Please choose a PDF file" : "Please choose a photo" }, 400);
        if (kind !== "photo" && !row.premium) return json({ error: "This is a Premium feature" }, 403);
        const bin = atob(m[4]); const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        if (bytes.length > (kind === "brochure" ? 1500000 : 900000)) return json({ error: kind === "brochure" ? "PDF is too large (max 1.5 MB)" : "Photo is too large" }, 400);
        const id = newId();
        await photoDb(env).prepare("INSERT INTO photos (id, slug, kind, mime, data, created_at) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(id, slug, kind, m[1], bytes.buffer, nowIso()).run();
        return json({ url: "/api/photo?id=" + id });
      }

      case "activate": {
        const code = cleanCode(b.code);
        if (code.length !== 12) return json({ error: "The code must have 12 letters/numbers." }, 400);
        const c = await env.DB.prepare("SELECT type, used_by FROM codes WHERE code = ?").bind(code).first();
        if (!c || c.used_by) return json({ error: "This code is wrong or already used." }, 400);
        if (c.type === "premium" && row.premium) return json({ error: "This card is already Premium." }, 400);
        if (c.type === "nfc" && !row.premium) return json({ error: "NFC is for Premium cards. Please activate Premium first." }, 400);
        const claimed = await env.DB.prepare("UPDATE codes SET used_by = ?, used_at = ? WHERE code = ? AND used_by IS NULL RETURNING type").bind(slug, nowIso(), code).first();
        if (!claimed) return json({ error: "This code is wrong or already used." }, 400);
        if (c.type === "premium") await env.DB.prepare("UPDATE cards SET premium = 1, premium_at = ? WHERE slug = ?").bind(nowIso(), slug).run();
        else {
          const from = Math.max(Date.now(), row.nfc_until ? new Date(row.nfc_until).getTime() : 0); // unused days carry forward
          await env.DB.prepare("UPDATE cards SET nfc_until = ? WHERE slug = ?").bind(new Date(from + 365 * DAY).toISOString(), slug).run();
        }
        await reload();
        return json(Object.assign({ activated: c.type }, info(row, s)));
      }
      case "enquiries": {
        const r = await env.DB.prepare("SELECT id, name, mobile, message, created_at FROM enquiries WHERE slug = ? ORDER BY created_at DESC LIMIT 200").bind(slug).all();
        return json({ enquiries: r.results });
      }
      case "deleteEnquiry": {
        await env.DB.prepare("DELETE FROM enquiries WHERE id = ? AND slug = ?").bind(String(b.id || ""), slug).run();
        return json({ ok: true });
      }
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    return json({ error: "Server error: " + (e.message || e) }, 500);
  }
}
