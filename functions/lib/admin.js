const encoder = new TextEncoder();

const GITHUB_API = "https://api.github.com";
const DEFAULT_REPO = "zxf8/personal-tech-blog";
const DEFAULT_BRANCH = "main";
const MAX_UPLOAD_BYTES = 24 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "gif", "webp", "avif", "mp4", "webm"]);

function base64Url(bytes) {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

export async function createSession(secret) {
  const payload = `${Date.now() + 24 * 60 * 60 * 1000}.admin`;
  return `${base64Url(encoder.encode(payload))}.${await sign(payload, secret)}`;
}

export async function hasValidSession(request, secret) {
  if (!secret) return false;
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/(?:^|;\s*)__Host-wallpaper_admin=([^;]+)/);
  if (!match) return false;
  const parts = match[1].split(".");
  if (parts.length !== 2) return false;
  try {
    const payload = new TextDecoder().decode(fromBase64(parts[0]));
    const [expires, subject] = payload.split(".");
    if (subject !== "admin" || Number(expires) < Date.now()) return false;
    const expected = await sign(payload, secret);
    if (expected.length !== parts[1].length) return false;
    let difference = 0;
    for (let index = 0; index < expected.length; index += 1) difference |= expected.charCodeAt(index) ^ parts[1].charCodeAt(index);
    return difference === 0;
  } catch (_) {
    return false;
  }
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extraHeaders }
  });
}

export function envConfig(env) {
  const repository = String(env.GITHUB_REPOSITORY || DEFAULT_REPO).replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "");
  return {
    repository,
    branch: String(env.GITHUB_BRANCH || DEFAULT_BRANCH),
    token: String(env.GITHUB_TOKEN || ""),
    password: String(env.WALLPAPER_ADMIN_PASSWORD || ""),
    sessionSecret: String(env.WALLPAPER_SESSION_SECRET || env.WALLPAPER_ADMIN_PASSWORD || "")
  };
}

export function cookieHeader(token, maxAge = 86400) {
  return `__Host-wallpaper_admin=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearCookieHeader() {
  return "__Host-wallpaper_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict";
}

function githubHeaders(config) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${config.token}`,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "personal-tech-blog-wallpaper-admin"
  };
}

function githubUrl(config, path) {
  const encodedPath = String(path).split("/").map((part) => encodeURIComponent(part)).join("/");
  return `${GITHUB_API}/repos/${config.repository}/contents/${encodedPath}?ref=${encodeURIComponent(config.branch)}`;
}

export async function githubRequest(config, path, init = {}) {
  if (!config.token) throw new Error("GITHUB_TOKEN is missing");
  const headers = { ...githubHeaders(config), ...(init.headers || {}) };
  const response = await fetch(githubUrl(config, path), { ...init, headers });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(`GitHub API ${response.status}: ${message.slice(0, 300)}`);
  }
  return response;
}

export async function readRepositoryFile(config, path) {
  const response = await githubRequest(config, path);
  const data = await response.json();
  const bytes = fromBase64(String(data.content || "").replace(/\s/g, ""));
  return { sha: data.sha, text: new TextDecoder().decode(bytes), data };
}

function base64Bytes(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

export async function writeRepositoryFile(config, path, bytes, message, sha) {
  const body = { message, content: base64Bytes(bytes), branch: config.branch };
  if (sha) body.sha = sha;
  const response = await fetch(githubUrl(config, path), {
    method: "PUT",
    headers: { ...githubHeaders(config), "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const messageText = await response.text();
    throw new Error(`GitHub API ${response.status}: ${messageText.slice(0, 300)}`);
  }
  return response.json();
}

export async function deleteRepositoryFile(config, path, sha, message) {
  const response = await fetch(githubUrl(config, path), {
    method: "DELETE",
    headers: { ...githubHeaders(config), "content-type": "application/json" },
    body: JSON.stringify({ message, sha, branch: config.branch })
  });
  if (!response.ok) {
    const messageText = await response.text();
    throw new Error(`GitHub API ${response.status}: ${messageText.slice(0, 300)}`);
  }
  return response.json();
}

export function safeFilename(value, fallback = "wallpaper") {
  const cleaned = String(value || "").normalize("NFKC").replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);
  return cleaned || fallback;
}

export function getExtension(filename) {
  const match = String(filename || "").toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : "";
}

export function validateUpload(file) {
  const extension = getExtension(file?.name);
  if (!ALLOWED_EXTENSIONS.has(extension)) throw new Error("仅支持 jpg、png、gif、webp、avif、mp4 或 webm 文件");
  if (!file || file.size <= 0) throw new Error("上传文件为空");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("单个文件不能超过 24 MiB");
  return extension;
}

export function parseTags(value) {
  return String(value || "").split(/[,，\n]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 12);
}

export { MAX_UPLOAD_BYTES };
