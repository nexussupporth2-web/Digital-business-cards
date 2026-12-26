// /n/<nfc-id> : link written on the NFC card. Opens the card only while the NFC plan is active.
const L = require("./_lib");
const page = (res, t, m) => {
  res.statusCode = 200; res.setHeader("Content-Type", "text/html; charset=utf-8"); res.setHeader("Cache-Control", "no-store");
  res.end('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + t +
    '</title><style>body{font:16px/1.5 system-ui,sans-serif;background:#f4f6f9;color:#1d2733;margin:0;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px}h1{font-size:22px}</style></head><body><div><h1>' +
    t + "</h1><p>" + m + "</p></div></body></html>");
};
module.exports = async (req, res) => {
  const id = String(req.query.id || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  let row = null; try { row = id ? await L.db.cardBy("nfc_id", id) : null; } catch (e) { return page(res, "Please try again", e.message); }
  if (!row) return page(res, "NFC card not linked", "This NFC card is not linked to any digital card yet.");
  if (!L.planOf(row).nfcActive) return page(res, "NFC card inactive", "This NFC card needs renewal. Please contact the card owner.");
  res.statusCode = 302; res.setHeader("Location", "/c/" + row.slug); res.setHeader("Cache-Control", "no-store"); res.end();
};
