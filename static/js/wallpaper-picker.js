(function () {
  "use strict";

  var app = document.querySelector("[data-we-app]");
  if (!app) return;

  var refs = {
    stage: app.querySelector("[data-we-stage]"),
    media: app.querySelector("[data-we-media]"),
    dim: app.querySelector("[data-we-dim]"),
    empty: app.querySelector("[data-we-empty]"),
    status: app.querySelector("[data-we-status]"),
    current: app.querySelector("[data-we-current]"),
    count: app.querySelector("[data-we-count]"),
    grid: app.querySelector("[data-we-grid]"),
    hint: app.querySelector("[data-we-library-hint]"),
    files: app.querySelector("[data-we-files]"),
    directory: app.querySelector("[data-we-directory]"),
    panelBody: app.querySelector("[data-we-panel-body]"),
    togglePanel: app.querySelector("[data-we-toggle-panel]"),
    visible: app.querySelector("[data-we-visible]"),
    random: app.querySelector("[data-we-random]"),
    fit: app.querySelector("[data-we-fit]"),
    play: app.querySelector("[data-we-play]"),
    playTop: app.querySelector("[data-we-play-top]"),
    topTitle: app.querySelector("[data-we-top-title]"),
    topMeta: app.querySelector("[data-we-top-meta]"),
    topThumb: app.querySelector("[data-we-top-thumb]"),
    search: app.querySelector("[data-we-search]"),
    filterRating: app.querySelector("[data-we-filter-rating]"),
    filterKind: app.querySelector("[data-we-filter-kind]"),
    filterSource: app.querySelector("[data-we-filter-source]"),
    layout: app.querySelector("[data-we-layout]"),
    settingsPanel: app.querySelector("[data-we-settings-panel]"),
    librarySection: app.querySelector("[data-we-library-section]")
  };

  var mediaExtensions = /\.(jpe?g|png|gif|webp|avif|mp4|webm|mov|m4v|ogv)$/i;
  var imageExtensions = /\.(jpe?g|png|gif|webp|avif)$/i;
  var state = {
    items: [],
    current: -1,
    paused: false,
    view: "grid",
    tab: "library",
    libraryTab: "library",
    settings: {
      visible: true,
      random: false,
      speed: 1,
      opacity: .7,
      brightness: .8,
      blur: 0,
      dim: .22,
      fit: "cover",
      paused: false
    }
  };

  try {
    var saved = JSON.parse(localStorage.getItem("hugo-wallpaper-picker-settings") || "{}");
    state.settings = Object.assign(state.settings, saved);
  } catch (_) {}
  state.paused = Boolean(state.settings.paused);

  function saveSettings() {
    try { localStorage.setItem("hugo-wallpaper-picker-settings", JSON.stringify(state.settings)); } catch (_) {}
  }

  function saveActive(item) {
    if (!window.HugoWallpaperStore || !item) return;
    window.HugoWallpaperStore.saveActive(item).catch(function () {
      setStatus("当前浏览器无法持久保存本地文件，刷新后需要重新选择。");
    });
  }

  function setStatus(message) {
    refs.status.textContent = message || "";
    refs.status.classList.toggle("is-visible", Boolean(message));
    if (message) window.setTimeout(function () { refs.status.classList.remove("is-visible"); }, 4200);
  }

  function fileKind(file, path) {
    var type = (file && file.type) || "";
    if (type.indexOf("image/") === 0 || imageExtensions.test(path)) return "image";
    if (type.indexOf("video/") === 0 || /\.(mp4|webm|mov|m4v|ogv)$/i.test(path)) return "video";
    return null;
  }

  function relativePath(record) { return record.path || (record.file && (record.file.webkitRelativePath || record.file.name)) || record.name || "wallpaper"; }

  function basename(path) {
    return path.split("/").filter(Boolean).pop() || path;
  }

  function projectFolder(path) {
    var parts = path.split("/");
    parts.pop();
    return parts.join("/");
  }

  function projectName(path) {
    return basename(projectFolder(path)) || "本地壁纸";
  }

  function makeItem(record, label, meta) {
    var path = relativePath(record);
    var kind = fileKind(record.file, path);
    if (!kind) return null;
    return {
      file: record.file,
      path: path,
      name: label || basename(path),
      kind: kind,
      source: (meta && meta.source) || "本地",
      rating: (meta && meta.rating) || "未分级",
      project: Boolean(meta && meta.project),
      url: record.url || (record.file ? URL.createObjectURL(record.file) : ""),
      ownedUrl: !record.url && Boolean(record.file)
    };
  }

  async function parseProjects(records) {
    var byPath = new Map();
    records.forEach(function (record) { byPath.set(relativePath(record), record); });
    var used = new Set();
    var projectItems = [];

    for (var i = 0; i < records.length; i += 1) {
      var record = records[i];
      if (basename(relativePath(record)).toLowerCase() !== "project.json") continue;
      try {
        var data = JSON.parse(await record.file.text());
        var root = projectFolder(relativePath(record));
        var candidates = [data.file, data.preview, data.image, data.thumbnail].filter(function (value) { return typeof value === "string"; });
        var selected = null;
        for (var c = 0; c < candidates.length && !selected; c += 1) {
          var candidatePath = root ? root + "/" + candidates[c].replace(/^[/\\]+/, "") : candidates[c];
          var candidate = byPath.get(candidatePath) || byPath.get(candidates[c]);
          if (candidate && fileKind(candidate.file, relativePath(candidate))) selected = candidate;
        }
        if (!selected) {
          selected = records.find(function (candidate) {
            return projectFolder(relativePath(candidate)) === root && fileKind(candidate.file, relativePath(candidate));
          });
        }
        if (selected) {
          var rating = data.contentrating || data.contentRating || "未分级";
          var item = makeItem(selected, projectName(relativePath(record)), { source: "项目", rating: rating, project: true });
          if (item) {
            projectItems.push(item);
            used.add(relativePath(selected));
          }
        }
      } catch (_) {}
    }
    return { projectItems: projectItems, used: used };
  }

  function clearItems() {
    state.items.forEach(function (item) { if (item.ownedUrl) URL.revokeObjectURL(item.url); });
    state.items = [];
    state.current = -1;
    refs.media.replaceChildren();
    refs.grid.replaceChildren();
    refs.empty.hidden = false;
    refs.current.textContent = "尚未选择壁纸";
    refs.count.textContent = "";
    refs.hint.textContent = "选择文件后，壁纸会出现在这里。";
    refs.topTitle.textContent = "壁纸";
    refs.topMeta.textContent = "本地壁纸库 · 等待选择";
    refs.topThumb.replaceChildren();
    refs.play.textContent = "播放";
    refs.play.setAttribute("aria-pressed", "false");
    refs.playTop.textContent = "暂停";
    state.paused = false;
    state.settings.paused = false;
    saveSettings();
    if (window.HugoWallpaperStore) window.HugoWallpaperStore.clearActive().catch(function () {});
  }

  function clearBackground() {
    state.current = -1;
    refs.media.replaceChildren();
    refs.empty.hidden = false;
    refs.current.textContent = "尚未选择壁纸";
    refs.topTitle.textContent = "壁纸";
    refs.topMeta.textContent = "固定壁纸库 · 等待选择";
    refs.topThumb.replaceChildren();
    refs.play.textContent = "播放";
    refs.playTop.textContent = "暂停";
    refs.play.setAttribute("aria-pressed", "false");
    state.paused = false;
    state.settings.paused = false;
    saveSettings();
    if (window.HugoWallpaperStore) window.HugoWallpaperStore.clearActive().catch(function () {});
    renderLibrary();
  }

  async function loadRecords(records, fromDirectory) {
    var playable = records.filter(function (record) { return fileKind(record.file, relativePath(record)); });
    if (!playable.length) {
      setStatus("没有发现可预览的图片或视频文件。");
      return;
    }
    clearItems();
    var projectResult = fromDirectory ? await parseProjects(records) : { projectItems: [], used: new Set() };
    state.items = projectResult.projectItems;
    playable.forEach(function (record) {
      if (projectResult.used.has(relativePath(record))) return;
      var item = makeItem(record);
      if (item) state.items.push(item);
    });
    renderLibrary();
    activate(0);
    setStatus("已加载 " + state.items.length + " 张本地壁纸。");
  }

  function renderLibrary() {
    refs.grid.replaceChildren();
    var query = (refs.search.value || "").trim().toLowerCase();
    var rating = refs.filterRating.value;
    var kind = refs.filterKind.value;
    var source = refs.filterSource.value;
    var visibleItems = state.items.filter(function (item) {
      return (!query || item.name.toLowerCase().indexOf(query) !== -1) &&
        (rating === "all" || item.rating === rating) &&
        (kind === "all" || item.kind === kind) &&
        (source === "all" || item.source === source);
    });
    refs.count.textContent = state.items.length ? visibleItems.length + " / " + state.items.length + " 张" : "";
    refs.hint.textContent = state.items.length ? "点击缩略图切换壁纸。" : "选择文件后，壁纸会出现在这里。";
    refs.grid.classList.toggle("is-list", state.view === "list");
    visibleItems.forEach(function (item) {
      var index = state.items.indexOf(item);
      var button = document.createElement("button");
      button.type = "button";
      button.className = "we-card";
      button.dataset.index = String(index);
      button.setAttribute("aria-label", "选择 " + item.name);
      button.addEventListener("click", function () { activate(index); });
      var preview = item.kind === "video" ? document.createElement("video") : document.createElement("img");
      preview.className = "we-card-media";
      preview.src = item.url;
      if (item.kind === "video") {
        preview.muted = true;
        preview.playsInline = true;
        preview.preload = "metadata";
      } else {
        preview.alt = "";
        preview.loading = index < 24 ? "eager" : "lazy";
        preview.decoding = "async";
      }
      var label = document.createElement("span");
      label.className = "we-card-label";
      label.textContent = item.name;
      var type = document.createElement("span");
      type.className = "we-card-type";
      type.textContent = item.kind === "video" ? "视频" : "图片";
      var sourceBadge = document.createElement("span");
      sourceBadge.className = "we-card-source";
      sourceBadge.textContent = item.source;
      button.append(preview, label, type, sourceBadge);
      refs.grid.append(button);
    });
    updateCardState();
  }

  function currentMedia() { return refs.media.firstElementChild; }

  function updateCardState() {
    Array.from(refs.grid.children).forEach(function (card) {
      card.classList.toggle("is-active", Number(card.dataset.index) === state.current);
    });
  }

  function activate(index) {
    if (!state.items.length) return;
    if (index < 0) index = state.items.length - 1;
    if (index >= state.items.length) index = 0;
    state.current = index;
    var item = state.items[index];
    refs.media.replaceChildren();
    var element = item.kind === "video" ? document.createElement("video") : document.createElement("img");
    element.src = item.url;
    element.className = "we-active-media";
    if (item.kind === "video") {
      element.autoplay = !state.paused;
      element.loop = true;
      element.muted = true;
      element.playsInline = true;
      element.addEventListener("loadedmetadata", function () { element.playbackRate = Number(state.settings.speed); });
      if (!state.paused) element.play().catch(function () {});
    } else {
      element.alt = item.name;
    }
    refs.media.append(element);
    refs.empty.hidden = true;
    refs.current.textContent = item.name;
    refs.topTitle.textContent = item.name;
    refs.topMeta.textContent = (item.kind === "video" ? "视频" : "图片") + " · " + item.source + " · 播放中";
    refs.topThumb.replaceChildren();
    var thumb = item.kind === "video" ? document.createElement("video") : document.createElement("img");
    thumb.src = item.url;
    if (item.kind === "video") {
      thumb.muted = true;
      thumb.playsInline = true;
      thumb.autoplay = true;
      thumb.loop = true;
    } else {
      thumb.alt = "";
    }
    refs.topThumb.append(thumb);
    refs.play.textContent = state.paused ? "播放" : "暂停";
    refs.play.setAttribute("aria-pressed", String(!state.paused));
    refs.playTop.textContent = state.paused ? "播放" : "暂停";
    saveActive(item);
    updateCardState();
    applySettings();
  }

  function applySettings() {
    refs.media.style.opacity = state.settings.visible ? String(state.settings.opacity) : "0";
    refs.media.style.filter = "brightness(" + state.settings.brightness + ") blur(" + state.settings.blur + "px)";
    refs.dim.style.opacity = String(state.settings.dim);
    var media = currentMedia();
    if (media) {
      media.style.objectFit = state.settings.fit;
      if (media.tagName === "VIDEO") media.playbackRate = Number(state.settings.speed);
    }
    refs.visible.checked = state.settings.visible;
    refs.random.checked = state.settings.random;
    refs.fit.value = state.settings.fit;
    app.querySelectorAll("[data-we-setting]").forEach(function (input) {
      var key = input.getAttribute("data-we-setting");
      input.value = state.settings[key];
      var output = app.querySelector('[data-we-output="' + key + '"]');
      if (!output) return;
      var value = Number(state.settings[key]);
      output.textContent = key === "speed" ? value.toFixed(2).replace(/\.00$/, "") + "×" : key === "blur" ? value + "px" : Math.round(value * 100) + "%";
    });
  }

  function togglePlayback() {
    state.paused = !state.paused;
    var media = currentMedia();
    if (media && media.tagName === "VIDEO") {
      if (state.paused) media.pause();
      else media.play().catch(function () {});
    }
    var topVideo = refs.topThumb.querySelector("video");
    if (topVideo) {
      if (state.paused) topVideo.pause();
      else topVideo.play().catch(function () {});
    }
    refs.play.textContent = state.paused ? "播放" : "暂停";
    refs.play.setAttribute("aria-pressed", String(!state.paused));
    refs.playTop.textContent = state.paused ? "播放" : "暂停";
    state.settings.paused = state.paused;
    saveSettings();
    if (state.current >= 0) refs.topMeta.textContent = (state.items[state.current].kind === "video" ? "视频" : "图片") + " · " + state.items[state.current].source + (state.paused ? " · 已暂停" : " · 播放中");
  }

  function next() {
    if (!state.items.length) return;
    var index = state.current + 1;
    if (state.settings.random && state.items.length > 1) {
      do { index = Math.floor(Math.random() * state.items.length); } while (index === state.current);
    }
    activate(index);
  }

  async function walkDirectory(handle, prefix, output) {
    for await (var entry of handle.values()) {
      var path = prefix ? prefix + "/" + entry.name : entry.name;
      if (entry.kind === "directory") await walkDirectory(entry, path, output);
      else if (entry.kind === "file") output.push({ file: await entry.getFile(), path: path });
    }
  }

  if (refs.files) refs.files.addEventListener("change", function () {
    loadRecords(Array.from(refs.files.files).map(function (file) { return { file: file, path: file.webkitRelativePath || file.name }; }), false);
    refs.files.value = "";
  });

  if (refs.directory) refs.directory.addEventListener("change", function () {
    loadRecords(Array.from(refs.directory.files).map(function (file) { return { file: file, path: file.webkitRelativePath || file.name }; }), true);
    refs.directory.value = "";
  });

  app.querySelectorAll("[data-we-pick-files], [data-we-add]").forEach(function (button) {
    button.addEventListener("click", function () { refs.files.click(); });
  });

  var directoryPicker = app.querySelector("[data-we-pick-directory]");
  if (directoryPicker) directoryPicker.addEventListener("click", async function () {
    if (typeof window.showDirectoryPicker !== "function") {
      refs.directory.click();
      return;
    }
    try {
      var directory = await window.showDirectoryPicker({ mode: "read" });
      var records = [];
      await walkDirectory(directory, directory.name, records);
      await loadRecords(records, true);
    } catch (error) {
      if (error && error.name !== "AbortError") setStatus("读取目录失败，请改用选择壁纸文件。");
    }
  });

  refs.play.addEventListener("click", togglePlayback);
  refs.playTop.addEventListener("click", togglePlayback);
  app.querySelector("[data-we-prev]").addEventListener("click", function () { activate(state.current - 1); });
  app.querySelector("[data-we-next]").addEventListener("click", next);
  app.querySelector("[data-we-clear]").addEventListener("click", clearBackground);
  app.querySelector("[data-we-clear-top]").addEventListener("click", clearBackground);
  app.querySelector("[data-we-refresh]").addEventListener("click", function () {
    loadCatalog();
  });
  app.querySelectorAll("[data-we-reload-catalog]").forEach(function (button) {
    button.addEventListener("click", loadCatalog);
  });
  [refs.search, refs.filterRating, refs.filterKind, refs.filterSource].forEach(function (control) {
    control.addEventListener("input", renderLibrary);
    control.addEventListener("change", renderLibrary);
  });
  app.querySelectorAll("[data-we-view]").forEach(function (button) {
    button.addEventListener("click", function () {
      state.view = button.getAttribute("data-we-view");
      app.querySelectorAll("[data-we-view]").forEach(function (viewButton) {
        var active = viewButton.getAttribute("data-we-view") === state.view;
        viewButton.classList.toggle("is-active", active);
        viewButton.setAttribute("aria-pressed", String(active));
      });
      renderLibrary();
    });
  });
  app.querySelectorAll("[data-we-tab]").forEach(function (button) {
    button.addEventListener("click", function () {
      state.tab = button.getAttribute("data-we-tab");
      app.querySelectorAll("[data-we-tab]").forEach(function (tabButton) {
        tabButton.classList.toggle("is-active", tabButton === button);
      });
      var libraryOnly = state.tab === "library";
      refs.layout.classList.toggle("library-only", libraryOnly);
      refs.settingsPanel.hidden = libraryOnly;
      if (state.tab === "playback") {
        refs.panelBody.hidden = false;
        refs.togglePanel.textContent = "收起";
        refs.togglePanel.setAttribute("aria-expanded", "true");
      }
      if (state.tab === "appearance") {
        refs.panelBody.hidden = false;
        refs.togglePanel.textContent = "收起";
        refs.togglePanel.setAttribute("aria-expanded", "true");
      }
    });
  });
  app.querySelectorAll("[data-we-library-tab]").forEach(function (button) {
    button.addEventListener("click", function () {
      state.libraryTab = button.getAttribute("data-we-library-tab");
      app.querySelectorAll("[data-we-library-tab]").forEach(function (tabButton) {
        tabButton.classList.toggle("is-active", tabButton === button);
      });
      if (state.libraryTab === "workshop") setStatus("创意工坊需要本地 Wallpaper Engine 或后端服务，当前页面只处理本地文件。");
      if (state.libraryTab === "properties") setStatus("点击一张壁纸后，这里会显示它的本地文件类型和来源。");
    });
  });
  refs.visible.addEventListener("change", function () { state.settings.visible = refs.visible.checked; saveSettings(); applySettings(); });
  refs.random.addEventListener("change", function () { state.settings.random = refs.random.checked; saveSettings(); });
  refs.fit.addEventListener("change", function () { state.settings.fit = refs.fit.value; saveSettings(); applySettings(); });
  app.querySelectorAll("[data-we-setting]").forEach(function (input) {
    input.addEventListener("input", function () {
      state.settings[input.getAttribute("data-we-setting")] = Number(input.value);
      saveSettings();
      applySettings();
    });
  });
  refs.togglePanel.addEventListener("click", function () {
    var collapsed = refs.panelBody.hidden;
    refs.panelBody.hidden = !collapsed;
    refs.togglePanel.textContent = collapsed ? "收起" : "展开";
    refs.togglePanel.setAttribute("aria-expanded", String(collapsed));
  });

  async function restoreActive() {
    if (!window.HugoWallpaperStore) return;
    try {
      var record = await window.HugoWallpaperStore.getActive();
      if (!record || (!record.file && !record.src)) return;
      var item = makeItem({ file: record.file, url: record.src, path: record.path || record.name }, record.name, record);
      if (!item) return;
      var index = state.items.findIndex(function (candidate) { return candidate.url === item.url || candidate.name === item.name; });
      if (index >= 0) activate(index);
    } catch (_) {}
  }

  async function loadCatalog() {
    try {
      var response = await fetch("/wallpapers/library.json", { cache: "no-store" });
      if (!response.ok) throw new Error("catalog unavailable");
      var entries = await response.json();
      state.items.forEach(function (item) { if (item.ownedUrl) URL.revokeObjectURL(item.url); });
      state.items = entries.map(function (entry) {
        var type = /\.(mp4|webm|mov|m4v|ogv)$/i.test(String(entry.url || "")) ? "video" : "image";
        return {
          file: null,
          path: entry.url,
          name: entry.title || entry.id,
          kind: type,
          source: "项目",
          rating: entry.rating || "未分级",
          project: true,
          tags: entry.tags || [],
          description: entry.description || "",
          url: entry.url,
          ownedUrl: false
        };
      });
      renderLibrary();
      await restoreActive();
      if (state.current < 0 && state.items.length) activate(0);
      setStatus("已加载 " + state.items.length + " 张固定壁纸。");
    } catch (_) {
      setStatus("壁纸库暂时无法加载，请检查 static/wallpapers/library.json。");
    }
  }

  refs.layout.classList.add("library-only");
  refs.settingsPanel.hidden = true;
  applySettings();
  loadCatalog();
})();
