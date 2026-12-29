import { envConfig, hasValidSession, json, readRepositoryFile, writeRepositoryFile } from "../../lib/admin.js";

const settingsPath = "static/wallpapers/settings.json";
const defaults = { visible: true, opacity: 1, brightness: 1, blur: 0, dim: 0.05, fit: "cover", paused: false, speed: 1 };

function normalize(input) {
  return {
    visible: input.visible !== false,
    opacity: Math.min(1, Math.max(0, Number(input.opacity ?? defaults.opacity))),
    brightness: Math.min(1.5, Math.max(0.2, Number(input.brightness ?? defaults.brightness))),
    blur: Math.min(24, Math.max(0, Number(input.blur ?? defaults.blur))),
    dim: Math.min(0.75, Math.max(0, Number(input.dim ?? defaults.dim))),
    fit: input.fit === "contain" ? "contain" : "cover",
    paused: input.paused === true,
    speed: Math.min(2, Math.max(0.25, Number(input.speed ?? defaults.speed)))
  };
}

export async function onRequestGet(context) {
  const config = envConfig(context.env);
  if (!await hasValidSession(context.request, config.sessionSecret)) return json({ ok: false, error: "未登录" }, 401);
  try {
    const current = await readRepositoryFile(config, settingsPath);
    return json({ ok: true, settings: normalize(JSON.parse(current.text)) }, 200, { "cache-control": "no-store" });
  } catch (_) {
    return json({ ok: true, settings: defaults }, 200, { "cache-control": "no-store" });
  }
}

export async function onRequestPost(context) {
  const config = envConfig(context.env);
  if (!await hasValidSession(context.request, config.sessionSecret)) return json({ ok: false, error: "未登录" }, 401);
  try {
    const settings = normalize(await context.request.json());
    let sha;
    try { sha = (await readRepositoryFile(config, settingsPath)).sha; } catch (_) {}
    await writeRepositoryFile(config, settingsPath, new TextEncoder().encode(`${JSON.stringify(settings, null, 2)}\n`), "wallpaper: update admin display settings", sha);
    return json({ ok: true, settings, message: "设置已保存，Cloudflare Pages 正在重新部署" }, 200, { "cache-control": "no-store" });
  } catch (error) {
    return json({ ok: false, error: error.message || "设置保存失败" }, 400);
  }
}
