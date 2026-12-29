import { clearCookieHeader, json } from "../../lib/admin.js";

export async function onRequestPost() {
  return json({ ok: true }, 200, { "set-cookie": clearCookieHeader(), "cache-control": "no-store" });
}
