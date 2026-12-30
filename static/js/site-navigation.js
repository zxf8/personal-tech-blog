(function () {
  "use strict";

  var prefetched = new Set();
  var loader = document.createElement("div");
  loader.className = "site-transition-loader";
  loader.setAttribute("role", "status");
  loader.setAttribute("aria-label", "页面加载中");
  loader.innerHTML = '<div class="site-transition-loader-card"><span class="site-transition-loader-ring" aria-hidden="true"></span><span>正在打开</span></div>';
  document.body.appendChild(loader);

  function eligible(anchor) {
    if (!anchor || !anchor.href || anchor.target === "_blank" || anchor.hasAttribute("download")) return false;
    if (anchor.origin !== window.location.origin) return false;
    if (anchor.pathname === window.location.pathname && !anchor.hash) return false;
    if (anchor.pathname.indexOf("/wallpapers/admin") === 0) return false;
    return anchor.protocol === "http:" || anchor.protocol === "https:";
  }

  function prefetch(anchor) {
    if (!eligible(anchor) || prefetched.has(anchor.href)) return;
    prefetched.add(anchor.href);
    var link = document.createElement("link");
    link.rel = "prefetch";
    link.as = "document";
    link.href = anchor.href;
    link.setAttribute("data-site-prefetch", "true");
    document.head.appendChild(link);
  }

  document.addEventListener("pointerover", function (event) {
    prefetch(event.target.closest("a"));
  }, { passive: true });

  document.addEventListener("focusin", function (event) {
    prefetch(event.target.closest("a"));
  });

  document.addEventListener("click", function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var anchor = event.target.closest("a");
    if (!eligible(anchor)) return;
    loader.classList.add("is-visible");
  }, { passive: true });

  window.addEventListener("pageshow", function () { loader.classList.remove("is-visible"); });
})();
