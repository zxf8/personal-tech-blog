import { envConfig, githubRequest, hasValidSession, json, parseTags, readRepositoryFile, safeFilename, validateUpload, writeRepositoryFile } from "../../lib/admin.js";

const manifestPath = "static/wallpapers/library.json";

export async function onRequestPost(context) {
  const config = envConfig(context.env);
  if (!await hasValidSession(context.request, config.sessionSecret)) return json({ ok: false, error: "未登录" }, 401);
  if (!config.token) return json({ ok: false, error: "尚未配置 GITHUB_TOKEN" }, 503);
  try {
    const form = await context.request.formData();
    const file = form.get("file");
    const extension = validateUpload(file);
    const title = String(form.get("title") || file.name.replace(/\.[^.]+$/, "")).trim().slice(0, 120) || "未命名壁纸";
    const id = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const filename = `${safeFilename(title, "wallpaper")}-${id}.${extension}`;
    const assetPath = `static/wallpapers/library/${filename}`;
    const now = new Date().toISOString();
    const entry = {
      id,
      title,
      type: String(form.get("type") || "scene").slice(0, 40),
      tags: parseTags(form.get("tags")),
      rating: String(form.get("rating") || "未分级").slice(0, 30),
      description: String(form.get("description") || "").slice(0, 500),
      workshopId: "manual",
      uploadedAt: now,
      url: `/wallpapers/library/${filename}`
    };
    await writeRepositoryFile(config, assetPath, new Uint8Array(await file.arrayBuffer()), `wallpaper: upload ${title}`);
    let manifest = [];
    let manifestSha;
    try {
      const current = await readRepositoryFile(config, manifestPath);
      manifest = JSON.parse(current.text);
      manifestSha = current.sha;
      if (!Array.isArray(manifest)) manifest = [];
    } catch (_) {}
    manifest.push(entry);
    await writeRepositoryFile(config, manifestPath, new TextEncoder().encode(`${JSON.stringify(manifest, null, 2)}\n`), `wallpaper: update catalog for ${title}`, manifestSha);
    return json({ ok: true, entry, message: "上传完成，Cloudflare Pages 正在重新部署" }, 201, { "cache-control": "no-store" });
  } catch (error) {
    return json({ ok: false, error: error.message || "上传失败" }, 400);
  }
}
