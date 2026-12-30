(function () {
  "use strict";

  var store = window.HugoWallpaperStore;
  if (!store || document.querySelector("[data-we-app]")) return;

  var settings = { visible: true, opacity: 1, brightness: 1, blur: 0, dim: .05, fit: "cover", paused: false, speed: 1 };

  var layer = document.createElement("div");
  layer.className = "site-wallpaper-bg";
  layer.setAttribute("aria-hidden", "true");
  document.body.prepend(layer);

  var control = document.createElement("div");
  control.className = "site-wallpaper-control";
  control.hidden = true;
  control.innerHTML = '<a href="/wallpapers/" aria-label="打开壁纸库"><span aria-hidden="true">✦</span><span>壁纸库</span></a>';
  document.body.append(control);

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
      media.preload = "metadata";
    } else {
      media.alt = "本地壁纸";
      media.decoding = "async";
      media.fetchPriority = "high";
    }
    layer.replaceChildren(media);
    applySettings(media);
    layer.classList.add("is-active");
    control.hidden = false;
  }

  var activePromise = store.getActive().then(show).catch(function () {});
  var settingsPromise = fetch("/wallpapers/settings.json", { cache: "default" }).then(function (response) {
    if (!response.ok) throw new Error("settings unavailable");
    return response.json();
  }).then(function (remoteSettings) {
    settings = Object.assign(settings, remoteSettings || {});
    applySettings(layer.firstElementChild);
  }).catch(function () {}).then(function () {
    return activePromise;
  });
})();
