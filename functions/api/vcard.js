// /api/vcard?slug=… : Save Contact file (Premium cards)
import { cleanSlug, publicCard, buildVcard, getPhoto, asset } from "../../shared/lib.js";

export async function onRequestGet({ env, request }) {
  const u = new URL(request.url);
  const slug = cleanSlug(u.searchParams.get("slug"));
  let d = null;
  const row = slug ? await env.DB.prepare("SELECT * FROM cards WHERE slug = ?").bind(slug).first() : null;
  if (row) d = publicCard(row);
  else if (slug) { const f = await asset(env, request, "/cards/" + slug + ".json"); if (f) { try { d = await f.json(); d.plan = "premium"; } catch (e) {} } }
  if (!d || d.plan !== "premium") return new Response("Not available", { status: 404 });
  let b64 = "";
  const m = /^\/api\/photo\?id=([a-z0-9]+)$/.exec(d.photo || "");
  if (m) {
    const p = await getPhoto(env, m[1]);
    if (p && p.data) { const bytes = new Uint8Array(p.data); if (bytes.length < 400000) { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); b64 = btoa(s); } }
  }
  const file = (d.name || "contact").replace(/[^\w ]/g, "").trim() || "contact";
  return new Response(buildVcard(d, u.origin + "/c/" + slug, b64), {
    headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": 'attachment; filename="' + file + '.vcf"', "Cache-Control": "no-store" }
  });
}
