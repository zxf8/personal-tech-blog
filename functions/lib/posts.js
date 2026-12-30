import { parseTags, safeFilename } from "./admin.js";

export const POSTS_DIRECTORY = "content/posts";
export const MAX_POST_BYTES = 300 * 1024;

function parseValue(value) {
  const text = value.trim();
  if (!text) return "";
  if (text === "true") return true;
  if (text === "false") return false;
  if (text.startsWith("[") && text.endsWith("]")) {
    try { return JSON.parse(text); } catch (_) { return text.slice(1, -1).split(",").map((item) => item.trim()).filter(Boolean); }
  }
  if ((text.startsWith("\"") && text.endsWith("\"")) || (text.startsWith("'") && text.endsWith("'"))) return text.slice(1, -1);
  return text;
}

export function parsePostMarkdown(markdown, filename = "") {
  const match = String(markdown || "").match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?([\s\S]*)$/);
  const frontMatter = {};
  const body = match ? match[2].trim() : String(markdown || "").trim();
  if (match) {
    match[1].split(/\r?\n/).forEach((line) => {
      const separator = line.indexOf(":");
      if (separator < 1) return;
      frontMatter[line.slice(0, separator).trim()] = parseValue(line.slice(separator + 1));
    });
  }
  return {
    slug: String(filename).replace(/^.*\//, "").replace(/\.md$/i, ""),
    title: String(frontMatter.title || filename || "未命名文章"),
    date: String(frontMatter.date || ""),
    tags: Array.isArray(frontMatter.tags) ? frontMatter.tags.map(String) : parseTags(frontMatter.tags),
    categories: Array.isArray(frontMatter.categories) ? frontMatter.categories.map(String) : parseTags(frontMatter.categories),
    summary: String(frontMatter.summary || ""),
    draft: frontMatter.draft === true || String(frontMatter.draft).toLowerCase() === "true",
    body,
    frontMatter
  };
}

export function normalizeSlug(value) {
  const slug = String(value || "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || safeFilename(`post-${Date.now()}`, "post");
}

function yamlString(value) { return JSON.stringify(String(value || "")); }
function yamlArray(values) { return `[${values.map((value) => yamlString(value)).join(", ")}]`; }

export function normalizePostInput(input, fallbackSlug = "") {
  const title = String(input?.title || "").trim().slice(0, 160);
  const slug = normalizeSlug(input?.slug || fallbackSlug || title);
  const body = String(input?.body || "").trim();
  if (!title) throw new Error("文章标题不能为空");
  if (!body) throw new Error("文章正文不能为空");
  if (new TextEncoder().encode(body).byteLength > MAX_POST_BYTES) throw new Error("文章正文不能超过 300 KB");
  const dateInput = String(input?.date || "").trim();
  const date = /^\d{4}-\d{2}-\d{2}/.test(dateInput) ? dateInput : new Date().toISOString().slice(0, 10);
  return {
    title,
    slug,
    date: date.length === 10 ? `${date}T09:00:00+08:00` : date,
    tags: parseTags(input?.tags).slice(0, 12),
    categories: parseTags(input?.categories).slice(0, 6),
    summary: String(input?.summary || "").trim().slice(0, 300),
    draft: input?.draft === true || String(input?.draft).toLowerCase() === "true",
    body
  };
}

export function buildPostMarkdown(post) {
  const lines = [
    "---",
    `title: ${yamlString(post.title)}`,
    `date: ${yamlString(post.date)}`,
    `tags: ${yamlArray(post.tags)}`,
    `categories: ${yamlArray(post.categories)}`
  ];
  if (post.summary) lines.push(`summary: ${yamlString(post.summary)}`);
  lines.push(`draft: ${post.draft ? "true" : "false"}`, "comments: true", "---", "", post.body.trim(), "");
  return lines.join("\n");
}

export function postSummary(post, sha) {
  return { slug: post.slug, title: post.title, date: post.date, tags: post.tags, categories: post.categories, summary: post.summary, draft: post.draft, sha };
}
