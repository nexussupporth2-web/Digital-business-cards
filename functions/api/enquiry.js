// /api/enquiry : visitors send a message to a Premium card owner
import { json, readBody, cleanSlug, cleanMobile, planOf, parseData, newId, nowIso } from "../../shared/lib.js";

export async function onRequestPost({ env, request }) {
  const b = await readBody(request);
  if (b.website) return json({ ok: true });                       // hidden field filled = robot, ignore quietly
  const slug = cleanSlug(b.slug);
  const row = slug ? await env.DB.prepare("SELECT * FROM cards WHERE slug = ?").bind(slug).first() : null;
  if (!row || planOf(row).plan !== "premium" || !parseData(row).enquiry) return json({ error: "Enquiries are not open for this card" }, 404);
  const name = String(b.name || "").trim().slice(0, 60);
  const mobile = cleanMobile(b.mobile);
  const message = String(b.message || "").trim().slice(0, 600);
  if (name.length < 2) return json({ error: "Please enter your name" }, 400);
  if (!/^\d{10}$/.test(mobile)) return json({ error: "Please enter a valid 10-digit mobile number" }, 400);
  if (message.length < 2) return json({ error: "Please write a message" }, 400);
  const since = new Date(Date.now() - 864e5).toISOString();
  const c = await env.DB.prepare("SELECT count(*) AS n FROM enquiries WHERE slug = ? AND created_at > ?").bind(slug, since).first();
  if ((c && c.n) >= 50) return json({ error: "Too many messages today. Please call or WhatsApp instead." }, 429);
  await env.DB.prepare("INSERT INTO enquiries (id, slug, name, mobile, message, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(newId(), slug, name, mobile, message, nowIso()).run();
  return json({ ok: true });
}
