(function () {
  "use strict";

  const loginCard = document.querySelector("[data-login-card]");
  const loginForm = document.querySelector("[data-login-form]");
  const loginMessage = document.querySelector("[data-login-message]");
  const panel = document.querySelector("[data-panel]");
  const listCard = document.querySelector("[data-list-card]");
  const settingsCard = document.querySelector("[data-settings-card]");
  const postsCard = document.querySelector("[data-posts-card]");
  const uploadForm = document.querySelector("[data-upload-form]");
  const settingsForm = document.querySelector("[data-settings-form]");
  const postForm = document.querySelector("[data-post-form]");
  const uploadMessage = document.querySelector("[data-upload-message]");
  const settingsMessage = document.querySelector("[data-settings-message]");
  const postMessage = document.querySelector("[data-post-message]");
  const list = document.querySelector("[data-admin-list]");
  const postList = document.querySelector("[data-post-list]");
  const editorTitle = document.querySelector("[data-editor-title]");
  const editorState = document.querySelector("[data-editor-state]");
  const passwordInput = document.querySelector("#admin-password");
  const passwordToggle = document.querySelector("[data-toggle-password]");
  const loginSubmit = document.querySelector(".login-submit");
  const loginLabel = document.querySelector("[data-login-label]");
  const loginLoading = document.querySelector("[data-login-loading]");
  const localDraftKey = "personal-tech-blog-article-draft";
  let currentPost = null;
  let localDraftTimer;

  const showMessage = (target, message, error) => {
    target.textContent = message || "";
    target.style.color = error ? "#ff9ca5" : "";
  };

  async function request(path, options) {
    const response = await fetch(path, { ...options, headers: { ...(options && options.headers), Accept: "application/json" } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `请求失败（${response.status}）`);
    return data;
  }

  function renderList(entries) {
    list.replaceChildren();
    if (!entries.length) { list.textContent = "暂时没有壁纸。"; return; }
    entries.slice().reverse().forEach((entry) => {
      const card = document.createElement("article");
      card.className = "admin-item";
      const image = document.createElement("img"); image.src = entry.url; image.alt = "";
      const body = document.createElement("div"); body.className = "admin-item-body";
      const title = document.createElement("strong"); title.className = "admin-item-title"; title.textContent = entry.title || entry.id;
      const meta = document.createElement("span"); meta.className = "admin-item-meta"; meta.textContent = `${entry.rating || "未分级"} · ${(entry.tags || []).join(" / ") || "无标签"}`;
      const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "删除";
      remove.addEventListener("click", async () => {
        if (!window.confirm(`确定删除“${entry.title || entry.id}”？`)) return;
        remove.disabled = true;
        try { await request(`/api/admin/wallpapers/${encodeURIComponent(entry.id)}`, { method: "DELETE" }); showMessage(uploadMessage, "删除已提交，部署完成后前台会更新。", false); await loadList(); }
        catch (error) { showMessage(uploadMessage, error.message, true); remove.disabled = false; }
      });
      body.append(title, meta, remove); card.append(image, body); list.append(card);
    });
  }

  async function loadList() {
    const response = await fetch("/wallpapers/library.json", { cache: "no-store" });
    if (!response.ok) throw new Error("无法读取当前壁纸清单");
    renderList(await response.json());
  }

  function updateRangeOutput(input) {
    const output = settingsForm.querySelector(`[data-admin-output="${input.name}"]`);
    if (!output) return;
    output.textContent = input.name === "blur" ? `${input.value}px` : input.name === "speed" ? `${input.value}×` : `${Math.round(Number(input.value) * 100)}%`;
  }

  function applySettingsForm(settings) {
    Object.keys(settings).forEach((key) => {
      const input = settingsForm.elements.namedItem(key);
      if (!input) return;
      if (input.type === "checkbox") input.checked = settings[key] === true;
      else input.value = settings[key];
      updateRangeOutput(input);
    });
  }

  async function loadSettings() {
    const response = await fetch("/wallpapers/settings.json", { cache: "no-store" });
    if (!response.ok) throw new Error("无法读取全站设置");
    applySettingsForm(await response.json());
  }

  function formatPostDate(value) { return String(value || "").slice(0, 10) || "未设置日期"; }

  function renderPosts(posts) {
    postList.replaceChildren();
    if (!posts.length) {
      const empty = document.createElement("p"); empty.className = "empty-state"; empty.textContent = "还没有文章，先创建一篇吧。"; postList.append(empty); return;
    }
    posts.forEach((post) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "post-list-item";
      button.dataset.slug = post.slug;
      const title = document.createElement("strong"); title.textContent = post.title || post.slug;
      const meta = document.createElement("span"); meta.textContent = `${formatPostDate(post.date)} · ${post.slug}`;
      const state = document.createElement("span"); state.className = `post-status${post.draft ? "" : " is-published"}`; state.textContent = post.draft ? "草稿" : "已发布";
      button.append(title, meta, state);
      button.addEventListener("click", () => loadPost(post.slug));
      postList.append(button);
    });
    if (currentPost) {
      const active = Array.from(postList.querySelectorAll("[data-slug]")).find((item) => item.dataset.slug === currentPost.slug);
      if (active) active.classList.add("is-active");
    }
  }

  async function loadPosts() {
    const data = await request("/api/admin/posts", { cache: "no-store" });
    renderPosts(data.posts || []);
  }

  function setPostField(name, value) {
    const input = postForm.elements.namedItem(name);
    if (input) input.value = value || "";
  }

  function resetPostEditor() {
    currentPost = null;
    postForm.reset();
    setPostField("date", new Date().toISOString().slice(0, 10));
    postForm.elements.draft.checked = true;
    postForm.elements.slug.disabled = false;
    editorTitle.textContent = "新建文章";
    editorState.textContent = "未保存";
    showMessage(postMessage, "", false);
    postList.querySelectorAll("[data-slug]").forEach((item) => item.classList.remove("is-active"));
  }

  async function loadPost(slug) {
    try {
      const data = await request(`/api/admin/posts/${encodeURIComponent(slug)}`, { cache: "no-store" });
      const post = data.post;
      currentPost = { slug: post.slug, sha: data.sha };
      setPostField("title", post.title); setPostField("slug", post.slug); setPostField("date", formatPostDate(post.date));
      setPostField("summary", post.summary); setPostField("tags", (post.tags || []).join(", ")); setPostField("categories", (post.categories || []).join(", ")); setPostField("body", post.body);
      postForm.elements.draft.checked = post.draft === true;
      postForm.elements.slug.disabled = true;
      editorTitle.textContent = "编辑文章";
      editorState.textContent = post.draft ? "草稿" : "已发布";
      showMessage(postMessage, "", false);
      postList.querySelectorAll("[data-slug]").forEach((item) => item.classList.toggle("is-active", item.dataset.slug === post.slug));
    } catch (error) { showMessage(postMessage, error.message, true); }
  }

  function articlePayload(draft) {
    const data = Object.fromEntries(new FormData(postForm).entries());
    data.draft = draft;
    return data;
  }

  function saveLocalDraft() {
    const data = articlePayload(postForm.elements.draft.checked);
    if (!data.title && !data.body) return;
    try { localStorage.setItem(localDraftKey, JSON.stringify(data)); } catch (_) {}
  }

  function clearLocalDraft() { try { localStorage.removeItem(localDraftKey); } catch (_) {} }

  function restoreLocalDraft() {
    try {
      const saved = JSON.parse(localStorage.getItem(localDraftKey) || "null");
      if (!saved) return;
      resetPostEditor();
      Object.keys(saved).forEach((key) => setPostField(key, saved[key]));
      postForm.elements.draft.checked = true;
      editorState.textContent = "本地草稿";
      showMessage(postMessage, "已恢复上次未提交的本地草稿。", false);
    } catch (_) {}
  }

  async function savePost(draft) {
    const payload = articlePayload(draft);
    const submit = draft ? document.querySelector("[data-save-draft]") : document.querySelector("[data-publish-post]");
    submit.disabled = true;
    showMessage(postMessage, draft ? "正在保存草稿并提交 GitHub…" : "正在发布文章并提交 GitHub…", false);
    try {
      const editing = Boolean(currentPost);
      const path = editing ? `/api/admin/posts/${encodeURIComponent(currentPost.slug)}` : "/api/admin/posts";
      const data = await request(path, { method: editing ? "PUT" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      currentPost = { slug: data.post.slug, sha: data.sha };
      postForm.elements.slug.disabled = true;
      editorTitle.textContent = "编辑文章";
      editorState.textContent = draft ? "草稿已保存" : "已发布";
      showMessage(postMessage, data.message, false);
      clearLocalDraft();
      await loadPosts();
    } catch (error) { showMessage(postMessage, error.message, true); }
    finally { submit.disabled = false; }
  }

  function activateAdminSection(sectionName) {
    document.querySelectorAll("[data-admin-nav]").forEach((button) => {
      const active = button.dataset.adminNav === sectionName;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
    });
    document.querySelectorAll("[data-admin-section]").forEach((section) => {
      section.hidden = section.dataset.adminSection !== sectionName;
    });
  }

  function applyMarkdownAction(action) {
    const textarea = postForm.elements.body;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = textarea.value.slice(start, end) || "文本";
    let replacement = selected;
    if (action === "heading") replacement = `## ${selected}`;
    if (action === "bold") replacement = `**${selected}**`;
    if (action === "code") replacement = `\`${selected}\``;
    if (action === "link") replacement = `[${selected}](https://)`;
    if (action === "list") replacement = `- ${selected}`;
    textarea.setRangeText(replacement, start, end, "select");
    textarea.focus();
  }

  function showPanel() {
    loginCard.hidden = true;
    panel.hidden = false;
    activateAdminSection("posts");
    resetPostEditor();
    loadList().catch((error) => showMessage(uploadMessage, error.message, true));
    loadSettings().catch((error) => showMessage(settingsMessage, error.message, true));
    loadPosts().catch((error) => showMessage(postMessage, error.message, true));
    restoreLocalDraft();
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault(); loginSubmit.disabled = true; loginLabel.hidden = true; loginLoading.hidden = false; showMessage(loginMessage, "正在验证…", false);
    try { await request("/api/admin/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: new FormData(loginForm).get("password") }) }); showPanel(); }
    catch (error) { showMessage(loginMessage, error.message, true); }
    finally { loginSubmit.disabled = false; loginLabel.hidden = false; loginLoading.hidden = true; }
  });

  uploadForm.addEventListener("submit", async (event) => {
    event.preventDefault(); const submit = uploadForm.querySelector("button[type=submit]"); submit.disabled = true; showMessage(uploadMessage, "正在上传并提交 GitHub…", false);
    try { const data = await request("/api/admin/upload", { method: "POST", body: new FormData(uploadForm) }); showMessage(uploadMessage, data.message, false); uploadForm.reset(); await loadList(); }
    catch (error) { showMessage(uploadMessage, error.message, true); }
    finally { submit.disabled = false; }
  });

  settingsForm.addEventListener("input", (event) => updateRangeOutput(event.target));
  settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault(); const data = Object.fromEntries(new FormData(settingsForm).entries()); data.visible = settingsForm.elements.visible.checked; data.paused = settingsForm.elements.paused.checked; showMessage(settingsMessage, "正在保存全站设置…", false);
    try { const result = await request("/api/admin/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); showMessage(settingsMessage, result.message, false); }
    catch (error) { showMessage(settingsMessage, error.message, true); }
  });

  postForm.addEventListener("input", () => { editorState.textContent = "编辑中"; clearTimeout(localDraftTimer); localDraftTimer = setTimeout(saveLocalDraft, 350); });
  postForm.addEventListener("keydown", (event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); savePost(postForm.elements.draft.checked); } });
  document.querySelectorAll("[data-md-action]").forEach((button) => button.addEventListener("click", () => applyMarkdownAction(button.dataset.mdAction)));
  document.querySelector("[data-save-draft]").addEventListener("click", () => { postForm.elements.draft.checked = true; savePost(true); });
  document.querySelector("[data-publish-post]").addEventListener("click", () => { postForm.elements.draft.checked = false; savePost(false); });
  document.querySelector("[data-new-post]").addEventListener("click", () => { clearLocalDraft(); resetPostEditor(); });
  document.querySelector("[data-refresh-posts]").addEventListener("click", () => loadPosts().catch((error) => showMessage(postMessage, error.message, true)));
  document.querySelectorAll("[data-admin-nav]").forEach((button) => button.addEventListener("click", () => activateAdminSection(button.dataset.adminNav)));
  document.querySelector("[data-logout]").addEventListener("click", async () => { await request("/api/admin/logout", { method: "POST" }).catch(() => {}); location.reload(); });
  document.querySelector("[data-refresh]").addEventListener("click", () => loadList().catch((error) => showMessage(uploadMessage, error.message, true)));
  passwordToggle.addEventListener("click", () => { const visible = passwordInput.type === "text"; passwordInput.type = visible ? "password" : "text"; passwordToggle.textContent = visible ? "显示" : "隐藏"; passwordToggle.setAttribute("aria-label", visible ? "显示密码" : "隐藏密码"); });
  request("/api/admin/status", { cache: "no-store" }).then((data) => { if (data.authenticated) showPanel(); }).catch(() => {});
})();
