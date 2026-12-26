// /api/photo?id=… : serves an uploaded photo
import { getPhoto } from "../../shared/lib.js";

export async function onRequestGet({ env, request }) {
  const id = (new URL(request.url).searchParams.get("id") || "").replace(/[^a-z0-9]/g, "");
  const r = id ? await getPhoto(env, id) : null;
  if (!r) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(r.data), {
    headers: { "Content-Type": r.mime, "Cache-Control": "public, max-age=31536000, immutable" }
  });
}
