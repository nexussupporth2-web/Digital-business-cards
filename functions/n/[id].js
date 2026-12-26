// /n/<nfc-id> : link written on the NFC card. Opens the card only while the NFC plan is active.
import { planOf } from "../../shared/lib.js";

const page = (title, msg) => new Response('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title +
  '</title><style>body{font:16px/1.5 system-ui,sans-serif;background:#f4f6f9;color:#1d2733;margin:0;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px}h1{font-size:22px}</style></head><body><div><h1>' +
  title + "</h1><p>" + msg + "</p></div></body></html>", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

export async function onRequestGet({ params, env, request }) {
  const id = String(params.id || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const row = id ? await env.DB.prepare("SELECT * FROM cards WHERE nfc_id = ?").bind(id).first() : null;
  if (!row) return page("NFC card not linked", "This NFC card is not linked to any digital card yet.");
  if (!planOf(row).nfcActive) return page("NFC card inactive", "This NFC card needs renewal. Please contact the card owner.");
  return Response.redirect(new URL("/c/" + row.slug, request.url).href, 302);
}
