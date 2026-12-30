(function () {
  "use strict";
  if (window.__MXVoiceFix121) return;
  window.__MXVoiceFix121 = true;

  function hudRect() {
    try {
      var h = document.getElementById("map-chat-hud");
      if (!h) return null;
      if (h.classList.contains("hidden") || h.classList.contains("mch-squeezed")) return null;
      var cs = getComputedStyle(h);
      if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return null;
      var r = h.getBoundingClientRect();
      if (r.height < 4 || r.width < 4) return null;
      return r;
    } catch (e) { return null; }
  }

  function baseBottom() {
    var base = 84;
    try {
      var live = document.querySelector("#tab-drive .td-pill") || document.getElementById("tab-drive");
      if (live) {
        var lr = live.getBoundingClientRect();
        if (lr.top > 0) base = Math.max(70, Math.round(window.innerHeight - lr.top + 12));
      }
    } catch (e) { }
    return base;
  }

  function place() {
    try {
      var el = document.getElementById("voicetalk-pill");
      if (!el) return;
      if (el.classList.contains("hidden")) { el.style.removeProperty("bottom"); el.removeAttribute("data-v121-above-hud"); return; }
      var bottom = baseBottom();
      var hud = hudRect();
      if (hud) {
        var above = Math.round(window.innerHeight - hud.top + 10);
        if (above > bottom) bottom = above;
        el.setAttribute("data-v121-above-hud", "1");
      } else {
        el.removeAttribute("data-v121-above-hud");
      }
      el.style.setProperty("bottom", bottom + "px", "important");
    } catch (e) { }
  }

  window.__voicePillAvoidChatHud = place;
  window.__voicePillPlace = place;

  function watch() {
    try {
      var h = document.getElementById("map-chat-hud");
      if (h && h.dataset.v121Watch !== "1") {
        h.dataset.v121Watch = "1";
        var mo = new MutationObserver(function () { place(); });
        mo.observe(h, { attributes: true, attributeFilter: ["class", "style"] });
      }
    } catch (e) { }
  }
  window.addEventListener("resize", place);
  try { setInterval(function () { watch(); place(); }, 700); } catch (e) { }
  try { if (document.readyState !== "loading") { watch(); place(); } else document.addEventListener("DOMContentLoaded", function () { watch(); place(); }); } catch (e) { }
})();
