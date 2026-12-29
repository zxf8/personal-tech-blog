(function () {
  "use strict";

  var store = window.HugoWallpaperStore;
  if (!store || document.querySelector("[data-we-app]")) return;

  var settings = { visible: true, opacity: .7, brightness: .8, blur: 0, dim: .22, fit: "cover", paused: false };
  try { settings = Object.assign(settings, JSON.parse(localStorage.getItem("hugo-wallpaper-picker-settings") || "{}")); } catch (_) {}

  var layer = document.createElement("div");
  layer.className = "site-wallpaper-bg";
  layer.setAttribute("aria-hidden", "true");
  document.body.prepend(layer);

  var control = document.createElement("div");
  control.className = "site-wallpaper-control";
  control.hidden = true;
  control.innerHTML = '<a href="/wallpapers/">壁纸</a><button type="button" data-site-wallpaper-play>暂停</button><button type="button" data-site-wallpaper-hide>隐藏</button>';
  document.body.append(control);

  function saveSettings() {
    try { localStorage.setItem("hugo-wallpaper-picker-settings", JSON.stringify(settings)); } catch (_) {}
  }

  function applySettings(media) {
    layer.style.setProperty("--site-wallpaper-opacity", settings.visible ? String(settings.opacity) : "0");
    layer.style.setProperty("--site-wallpaper-brightness", String(settings.brightness));
    layer.style.setProperty("--site-wallpaper-blur", String(settings.blur) + "px");
    layer.style.setProperty("--site-wallpaper-dim", String(settings.dim));
    if (media) {
      media.style.objectFit = settings.fit || "cover";
      if (media.tagName === "VIDEO") {
        media.playbackRate = Number(settings.speed || 1);
        if (settings.paused) media.pause();
        else media.play().catch(function () {});
      }
    }
  }

  function show(record) {
    if (!record || (!record.file && !record.src)) return;
    var kind = record.kind || (record.file && record.file.type && record.file.type.indexOf("video/") === 0 ? "video" : "image");
    var media = kind === "video" ? document.createElement("video") : document.createElement("img");
    media.src = record.src || URL.createObjectURL(record.file);
    if (kind === "video") {
      media.autoplay = !settings.paused;
      media.loop = true;
      media.muted = true;
      media.playsInline = true;
    } else {
      media.alt = "本地壁纸";
    }
    layer.replaceChildren(media);
    applySettings(media);
    layer.classList.add("is-active");
    control.hidden = false;
    control.querySelector("[data-site-wallpaper-play]").textContent = settings.paused ? "播放" : "暂停";
    control.querySelector("[data-site-wallpaper-hide]").textContent = settings.visible ? "隐藏" : "显示";
  }

  store.getActive().then(show).catch(function () {});

  control.querySelector("[data-site-wallpaper-play]").addEventListener("click", function () {
    var media = layer.firstElementChild;
    settings.paused = !settings.paused;
    if (media && media.tagName === "VIDEO") {
      if (settings.paused) media.pause();
      else media.play().catch(function () {});
    }
    saveSettings();
    this.textContent = settings.paused ? "播放" : "暂停";
  });
  control.querySelector("[data-site-wallpaper-hide]").addEventListener("click", function () {
    settings.visible = !settings.visible;
    saveSettings();
    applySettings(layer.firstElementChild);
    this.textContent = settings.visible ? "隐藏" : "显示";
  });
})();
