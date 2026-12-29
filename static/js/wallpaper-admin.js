(function () {
  "use strict";
  const loginCard = document.querySelector("[data-login-card]");
  const loginForm = document.querySelector("[data-login-form]");
  const loginMessage = document.querySelector("[data-login-message]");
  const panel = document.querySelector("[data-panel]");
  const listCard = document.querySelector("[data-list-card]");
  const settingsCard = document.querySelector("[data-settings-card]");
  const uploadForm = document.querySelector("[data-upload-form]");
  const settingsForm = document.querySelector("[data-settings-form]");
  const uploadMessage = document.querySelector("[data-upload-message]");
  const settingsMessage = document.querySelector("[data-settings-message]");
  const list = document.querySelector("[data-admin-list]");
  const passwordInput = document.querySelector("#admin-password");
  const passwordToggle = document.querySelector("[data-toggle-password]");
  const loginSubmit = document.querySelector(".login-submit");
  const loginLabel = document.querySelector("[data-login-label]");
  const loginLoading = document.querySelector("[data-login-loading]");
  const showMessage = (target, message, error) => { target.textContent = message || ""; target.style.color = error ? "#ff9ca5" : ""; };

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

  function applySettingsForm(settings) {
    Object.keys(settings).forEach((key) => {
      const input = settingsForm.elements.namedItem(key);
      if (!input) return;
      if (input.type === "checkbox") input.checked = settings[key] === true;
      else input.value = settings[key];
      const output = settingsForm.querySelector(`[data-admin-output="${key}"]`);
      if (output) output.textContent = key === "blur" ? `${settings[key]}px` : key === "speed" ? `${settings[key]}×` : `${Math.round(Number(settings[key]) * 100)}%`;
    });
  }

  async function loadSettings() {
    const response = await fetch("/wallpapers/settings.json", { cache: "no-store" });
    if (!response.ok) throw new Error("无法读取全站设置");
    applySettingsForm(await response.json());
  }

  function showPanel() {
    loginCard.hidden = true;
    panel.hidden = false;
    listCard.hidden = false;
    settingsCard.hidden = false;
    loadList().catch((error) => showMessage(uploadMessage, error.message, true));
    loadSettings().catch((error) => showMessage(settingsMessage, error.message, true));
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginSubmit.disabled = true;
    loginLabel.hidden = true;
    loginLoading.hidden = false;
    showMessage(loginMessage, "正在验证…", false);
    try { await request("/api/admin/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: new FormData(loginForm).get("password") }) }); showPanel(); }
    catch (error) { showMessage(loginMessage, error.message, true); }
    finally { loginSubmit.disabled = false; loginLabel.hidden = false; loginLoading.hidden = true; }
  });

  uploadForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = uploadForm.querySelector("button[type=submit]"); submit.disabled = true; showMessage(uploadMessage, "正在上传并提交 GitHub…", false);
    try { const data = await request("/api/admin/upload", { method: "POST", body: new FormData(uploadForm) }); showMessage(uploadMessage, data.message, false); uploadForm.reset(); await loadList(); }
    catch (error) { showMessage(uploadMessage, error.message, true); }
    finally { submit.disabled = false; }
  });
  settingsForm.addEventListener("input", (event) => {
    const input = event.target;
    const output = settingsForm.querySelector(`[data-admin-output="${input.name}"]`);
    if (!output) return;
    output.textContent = input.name === "blur" ? `${input.value}px` : input.name === "speed" ? `${input.value}×` : `${Math.round(Number(input.value) * 100)}%`;
  });
  settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(settingsForm).entries());
    data.visible = settingsForm.elements.visible.checked;
    data.paused = settingsForm.elements.paused.checked;
    showMessage(settingsMessage, "正在保存全站设置…", false);
    try { const result = await request("/api/admin/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); showMessage(settingsMessage, result.message, false); }
    catch (error) { showMessage(settingsMessage, error.message, true); }
  });
  document.querySelector("[data-logout]").addEventListener("click", async () => { await request("/api/admin/logout", { method: "POST" }).catch(() => {}); location.reload(); });
  document.querySelector("[data-refresh]").addEventListener("click", () => loadList().catch((error) => showMessage(uploadMessage, error.message, true)));
  passwordToggle.addEventListener("click", () => {
    const visible = passwordInput.type === "text";
    passwordInput.type = visible ? "password" : "text";
    passwordToggle.textContent = visible ? "显示" : "隐藏";
    passwordToggle.setAttribute("aria-label", visible ? "显示密码" : "隐藏密码");
  });
  request("/api/admin/status", { cache: "no-store" }).then((data) => { if (data.authenticated) showPanel(); }).catch(() => {});
})();
