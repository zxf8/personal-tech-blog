import { cookieHeader, createSession, envConfig, json } from "../../lib/admin.js";

export async function onRequestPost(context) {
  const config = envConfig(context.env);
  if (!config.password || !config.sessionSecret) return json({ ok: false, error: "内容管理台尚未配置登录密钥" }, 503);
  let body;
  try { body = await context.request.json(); } catch (_) { return json({ ok: false, error: "请求格式错误" }, 400); }
  if (!body || typeof body.password !== "string" || body.password.length < 1 || body.password !== config.password) {
    return json({ ok: false, error: "密码错误" }, 401);
  }
  const token = await createSession(config.sessionSecret);
  return json({ ok: true }, 200, { "set-cookie": cookieHeader(token), "cache-control": "no-store" });
}
