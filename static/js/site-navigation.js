(function () {
  "use strict";

  var prefetched = new Set();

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
})();
