import { envConfig, githubRequest, hasValidSession, json, readRepositoryFile, writeRepositoryFile } from "../../../lib/admin.js";
import { POSTS_DIRECTORY, buildPostMarkdown, normalizePostInput, parsePostMarkdown, postSummary } from "../../../lib/posts.js";

async function requireAdmin(context) {
  const config = envConfig(context.env);
  if (!await hasValidSession(context.request, config.sessionSecret)) return { config, response: json({ ok: false, error: "未登录" }, 401) };
  return { config };
}

export async function onRequestGet(context) {
  const auth = await requireAdmin(context);
  if (auth.response) return auth.response;
  try {
    const response = await githubRequest(auth.config, POSTS_DIRECTORY);
    const files = await response.json();
    const posts = await Promise.all((Array.isArray(files) ? files : []).filter((file) => file.type === "file" && file.name.toLowerCase().endsWith(".md")).map(async (file) => {
      const current = await readRepositoryFile(auth.config, `${POSTS_DIRECTORY}/${file.name}`);
      return postSummary(parsePostMarkdown(current.text, file.name), current.sha);
    }));
    posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return json({ ok: true, posts }, 200, { "cache-control": "no-store" });
  } catch (error) {
    return json({ ok: false, error: error.message || "无法读取文章列表" }, 400);
  }
}

export async function onRequestPost(context) {
  const auth = await requireAdmin(context);
  if (auth.response) return auth.response;
  try {
    const post = normalizePostInput(await context.request.json());
    const path = `${POSTS_DIRECTORY}/${post.slug}.md`;
    let existing;
    try { existing = await readRepositoryFile(auth.config, path); } catch (_) {}
    if (existing) return json({ ok: false, error: "这个 slug 已经存在，请换一个" }, 409);
    const saved = await writeRepositoryFile(auth.config, path, new TextEncoder().encode(buildPostMarkdown(post)), `docs: ${post.draft ? "save draft" : "publish"} ${post.title}`);
    return json({ ok: true, post, sha: saved.content?.sha || "", message: post.draft ? "草稿已保存，Cloudflare Pages 正在重新部署" : "文章已发布，Cloudflare Pages 正在重新部署" }, 201, { "cache-control": "no-store" });
  } catch (error) {
    return json({ ok: false, error: error.message || "文章保存失败" }, 400);
  }
}
