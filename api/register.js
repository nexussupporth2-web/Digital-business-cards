// /api/register : anyone creates a free card with full name, mobile number and email
const L = require("./_lib");
module.exports = async (req, res) => {
  if (req.method !== "POST") return L.send(res, 405, { error: "POST only" });
  try {
    const b = L.body(req);
    const name = String(b.name || "").trim().replace(/\s+/g, " ").slice(0, 80);
    const mobile = L.cleanMobile(b.mobile), email = L.cleanEmail(b.email);
    if (name.length < 2) return L.send(res, 400, { error: "Please enter your full name" });
    if (!/^[6-9]\d{9}$/.test(mobile)) return L.send(res, 400, { error: "Please enter a valid 10-digit mobile number" });
    if (!L.validEmail(email)) return L.send(res, 400, { error: "Please enter a valid email id" });
    if (await L.db.cardBy("mobile", mobile)) return L.send(res, 409, { error: "A card already exists with this mobile number. Please log in on Edit my card." });
    if (await L.db.cardBy("email", email)) return L.send(res, 409, { error: "A card already exists with this email id." });
    let base = L.cleanSlug(name.replace(/\s+/g, "-")).replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 36);
    if (base.length < 3) base = "card-" + mobile.slice(-4);
    let slug = base;
    for (let i = 2; await L.db.card(slug); i++) slug = base + "-" + i;
    const s = await L.db.settings();
    const pin = L.newPin();
    await L.db.insertCard({ slug, pin, owner_name: name, mobile, email, data: { theme: "p1", design: "d1", name, phone: "+91 " + mobile, whatsapp: "91" + mobile, email },
      free_until: new Date(Date.now() + (s.free_days || 365) * L.DAY).toISOString(), created_at: L.nowIso() });
    return L.send(res, 200, { slug, pin, token: L.signToken({ r: "card", s: slug }, 30) });
  } catch (e) { console.error(e); return L.send(res, 500, { error: "Server error: " + e.message }); }
};
