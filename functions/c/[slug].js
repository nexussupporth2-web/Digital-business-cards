// /c/<card-link> : the card page people see
import { cleanSlug, publicCard, asset, escAttr } from "../../shared/lib.js";

export async function onRequestGet({ params, env, request, waitUntil }) {
  const slug = cleanSlug(params.slug);
  const tpl = await asset(env, request, "/card.html");
  if (!tpl) return new Response("Template missing", { status: 500 });
  let html = await tpl.text();
  let d = null, inactive = false;
  const row = slug ? await env.DB.prepare("SELECT * FROM cards WHERE slug = ?").bind(slug).first() : null;
  if (row) {
    d = publicCard(row); inactive = !d;
    if (d) {                              // visit counter (does not slow the page)
      const p = env.DB.prepare("UPDATE cards SET views = views + 1 WHERE slug = ?").bind(slug).run().catch(() => {});
      if (waitUntil) waitUntil(p); else await p;
    }
  }
  else if (slug) {                       // sample cards kept as files in /cards
    const f = await asset(env, request, "/cards/" + slug + ".json");
    if (f) { try { d = await f.json(); d.plan = "premium"; } catch (e) { d = null; } }
  }
  const headers = { "Content-Type": "text/html; charset=utf-8" };
  if (!d) {
    headers["Cache-Control"] = "no-store";
    return new Response(html.replace("<!--CARD_DATA-->", "<script>" + (inactive ? "window.__CARD_INACTIVE__=true" : "window.__CARD_MISSING__=true") + "</script>"),
      { status: inactive ? 200 : 404, headers });
  }
  const base = new URL(request.url).origin;
  const title = d.name + (d.company ? " – " + d.company : "");
  const desc = [d.title, d.company].filter(Boolean).join(" · ") || "Digital visiting card";
  const img = d.photo ? new URL(d.photo, base + "/").href : "";
  const set = (attr, key, val) => { html = html.replace(new RegExp('(<meta ' + attr + '="' + key + '" content=")[^"]*(")'), "$1" + escAttr(val) + "$2"); };
  html = html.replace(/<title>[^<]*<\/title>/, "<title>" + escAttr(title) + "</title>");
  set("name", "description", desc); set("property", "og:title", title); set("property", "og:description", desc);
  set("property", "og:image", img); set("property", "og:url", base + "/c/" + slug);
  html = html.replace("<!--CARD_DATA-->", "<script>window.__CARD__=" + JSON.stringify(d).replace(/</g, "\\u003c") + "</script>");
  headers["Cache-Control"] = "no-cache";
  return new Response(html, { headers });
}
