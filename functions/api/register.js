// /api/register : anyone creates a free card with full name, mobile number and email
import { json, readBody, cleanSlug, cleanMobile, cleanEmail, validEmail, newPin, nowIso, getSettings, signToken, DAY } from "../../shared/lib.js";

export async function onRequestPost({ env, request }) {
  const b = await readBody(request);
  const name = String(b.name || "").trim().replace(/\s+/g, " ").slice(0, 80);
  const mobile = cleanMobile(b.mobile);
  const email = cleanEmail(b.email);
  if (name.length < 2) return json({ error: "Please enter your full name" }, 400);
  if (!/^[6-9]\d{9}$/.test(mobile)) return json({ error: "Please enter a valid 10-digit mobile number" }, 400);
  if (!validEmail(email)) return json({ error: "Please enter a valid email id" }, 400);
  const dup = await env.DB.prepare("SELECT mobile, email FROM cards WHERE mobile = ? OR email = ?").bind(mobile, email).first();
  if (dup) return json({ error: dup.mobile === mobile ? "A card already exists with this mobile number. Please log in on Edit my card." : "A card already exists with this email id." }, 409);

  let base = cleanSlug(name.replace(/\s+/g, "-")).replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 36);
  if (base.length < 3) base = "card-" + mobile.slice(-4);
  let slug = base;
  for (let i = 2; await env.DB.prepare("SELECT 1 FROM cards WHERE slug = ?").bind(slug).first(); i++) slug = base + "-" + i;

  const s = await getSettings(env);
  const pin = newPin();
  const data = { theme: "retail", name, phone: "+91 " + mobile, whatsapp: "91" + mobile, email };
  await env.DB.prepare("INSERT INTO cards (slug, pin, owner_name, mobile, email, data, free_until, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(slug, pin, name, mobile, email, JSON.stringify(data), new Date(Date.now() + (s.free_days || 365) * DAY).toISOString(), nowIso()).run();
  return json({ slug, pin, token: await signToken(env, { r: "card", s: slug }, 30) });
}
