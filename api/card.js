// /c/<card-link> : the card page people see
const L = require("./_lib");

module.exports = async (req, res) => {
  const slug = L.cleanSlug(req.query.slug);
  let html = await L.readText(req, "card.html");
  if (!html) { res.statusCode = 500; return res.end("Template missing"); }
  const { row, d } = await L.loadCard(req, slug);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  if (!d) {
    res.statusCode = row ? 200 : 404;
    return res.end(html.replace("<!--CARD_DATA-->", "<script>" + (row ? "window.__CARD_INACTIVE__=true" : "window.__CARD_MISSING__=true") + "</script>"));
  }
  if (row) { try { await L.db.addView(slug); } catch (e) {} }
  const base = L.baseUrl(req);
  const plain = (s) => String(s || "").replace(/\[\/?[biu]\]/g, "");
  const title = plain(d.name) + (d.company ? " – " + plain(d.company) : "");
  const desc = [plain(d.title), plain(d.company)].filter(Boolean).join(" · ") || "Digital visiting card";
  const img = d.photo ? new URL(d.photo, base + "/").href : "";
  const set = (attr, key, val) => { html = html.replace(new RegExp('(<meta ' + attr + '="' + key + '" content=")[^"]*(")'), "$1" + L.escAttr(val) + "$2"); };
  html = html.replace(/<title>[^<]*<\/title>/, "<title>" + L.escAttr(title) + "</title>");
  set("name", "description", desc); set("property", "og:title", title); set("property", "og:description", desc);
  set("property", "og:image", img); set("property", "og:url", base + "/c/" + slug);
  res.end(html.replace("<!--CARD_DATA-->", "<script>window.__CARD__=" + JSON.stringify(d).replace(/</g, "\\u003c") + "</script>"));
};
