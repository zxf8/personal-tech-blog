import { deleteRepositoryFile, envConfig, githubRequest, hasValidSession, json, readRepositoryFile, writeRepositoryFile } from "../../../lib/admin.js";

const manifestPath = "static/wallpapers/library.json";

export async function onRequestDelete(context) {
  const config = envConfig(context.env);
  if (!await hasValidSession(context.request, config.sessionSecret)) return json({ ok: false, error: "未登录" }, 401);
  try {
    const current = await readRepositoryFile(config, manifestPath);
    const manifest = JSON.parse(current.text);
    const target = Array.isArray(manifest) ? manifest.find((entry) => String(entry.id) === String(context.params.id)) : null;
    if (!target) return json({ ok: false, error: "找不到壁纸" }, 404);
    const assetPath = String(target.url || "").replace(/^\//, "");
    const asset = await githubRequest(config, assetPath);
    const assetInfo = await asset.json();
    await deleteRepositoryFile(config, assetPath, assetInfo.sha, `wallpaper: delete ${target.title || target.id}`);
    const nextManifest = manifest.filter((entry) => String(entry.id) !== String(context.params.id));
    const latest = await readRepositoryFile(config, manifestPath);
    await writeRepositoryFile(config, manifestPath, new TextEncoder().encode(`${JSON.stringify(nextManifest, null, 2)}\n`), `wallpaper: remove ${target.title || target.id}`, latest.sha);
    return json({ ok: true, message: "删除完成，Cloudflare Pages 正在重新部署" }, 200, { "cache-control": "no-store" });
  } catch (error) {
    return json({ ok: false, error: error.message || "删除失败" }, 400);
  }
}
