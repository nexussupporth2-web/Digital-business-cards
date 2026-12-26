// /api/enquiry : visitors send a message to a Premium card owner
const L = require("./_lib");
module.exports = async (req, res) => {
  if (req.method !== "POST") return L.send(res, 405, { error: "POST only" });
  try {
    const b = L.body(req);
    if (b.website) return L.send(res, 200, { ok: true });   // hidden field filled = robot
    const slug = L.cleanSlug(b.slug);
    const row = slug ? await L.db.card(slug) : null;
    if (!row || L.planOf(row).plan !== "premium" || !L.dataOf(row).enquiry) return L.send(res, 404, { error: "Enquiries are not open for this card" });
    const name = String(b.name || "").trim().slice(0, 60), mobile = L.cleanMobile(b.mobile), message = String(b.message || "").trim().slice(0, 600);
    if (name.length < 2) return L.send(res, 400, { error: "Please enter your name" });
    if (!/^\d{10}$/.test(mobile)) return L.send(res, 400, { error: "Please enter a valid 10-digit mobile number" });
    if (message.length < 2) return L.send(res, 400, { error: "Please write a message" });
    if ((await L.db.enquiriesSince(slug, new Date(Date.now() - L.DAY).toISOString())) >= 50) return L.send(res, 429, { error: "Too many messages today. Please call or WhatsApp instead." });
    await L.db.addEnquiry({ id: L.newId(), slug, name, mobile, message, created_at: L.nowIso() });
    return L.send(res, 200, { ok: true });
  } catch (e) { console.error(e); return L.send(res, 500, { error: "Server error: " + e.message }); }
};
