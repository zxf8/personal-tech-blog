import { envConfig, hasValidSession, json } from "../../lib/admin.js";

export async function onRequestGet(context) {
  const config = envConfig(context.env);
  return json({ authenticated: await hasValidSession(context.request, config.sessionSecret) }, 200, { "cache-control": "no-store" });
}
