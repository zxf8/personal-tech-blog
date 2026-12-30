import { envConfig, hasValidSession, json, readRepositoryFile, writeRepositoryFile } from "../../../lib/admin.js";
import { POSTS_DIRECTORY, buildPostMarkdown, normalizePostInput, parsePostMarkdown } from "../../../lib/posts.js";

function postPath(slug) { return `${POSTS_DIRECTORY}/${String(slug || "").replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, "")}.md`; }

export async function onRequestGet(context) {
  const config = envConfig(context.env);
  if (!await hasValidSession(context.request, config.sessionSecret)) return json({ ok: false, error: "未登录" }, 401);
  try {
    const current = await readRepositoryFile(config, postPath(context.params.slug));
    return json({ ok: true, post: parsePostMarkdown(current.text, `${context.params.slug}.md`), sha: current.sha }, 200, { "cache-control": "no-store" });
  } catch (error) {
    return json({ ok: false, error: error.message || "文章不存在" }, 404);
  }
}

export async function onRequestPut(context) {
  const config = envConfig(context.env);
  if (!await hasValidSession(context.request, config.sessionSecret)) return json({ ok: false, error: "未登录" }, 401);
  try {
    const slug = String(context.params.slug || "");
    const path = postPath(slug);
    const current = await readRepositoryFile(config, path);
    const post = normalizePostInput(await context.request.json(), slug);
    const saved = await writeRepositoryFile(config, path, new TextEncoder().encode(buildPostMarkdown(post)), `docs: ${post.draft ? "save draft" : "publish"} ${post.title}`, current.sha);
    return json({ ok: true, post, sha: saved.content?.sha || "", message: post.draft ? "草稿已保存，Cloudflare Pages 正在重新部署" : "文章已发布，Cloudflare Pages 正在重新部署" }, 200, { "cache-control": "no-store" });
  } catch (error) {
    const status = String(error.message || "").includes("GitHub API 409") ? 409 : 400;
    return json({ ok: false, error: error.message || "文章保存失败" }, status);
  }
}
