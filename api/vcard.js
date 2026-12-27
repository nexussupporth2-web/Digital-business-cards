// /api/vcard?slug=… : Save Contact file (Premium cards)
const L = require("./_lib");
module.exports = async (req, res) => {
  const slug = L.cleanSlug(req.query.slug);
  const { d } = await L.loadCard(req, slug);
  if (!d || d.plan !== "premium") { res.statusCode = 404; return res.end("Not available"); }
  let b64 = "";
  if (d.photo) { const buf = await L.readBuffer(req, d.photo); if (buf && buf.length < 400000) b64 = buf.toString("base64"); }
  const file = (String(d.name || "").replace(/\[\/?[biu]\]/g, "") || "contact").replace(/[^\w ]/g, "").trim() || "contact";
  res.setHeader("Content-Type", "text/vcard; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="' + file + '.vcf"');
  res.setHeader("Cache-Control", "no-store");
  res.end(L.buildVcard(d, L.baseUrl(req) + "/c/" + slug, b64));
};
