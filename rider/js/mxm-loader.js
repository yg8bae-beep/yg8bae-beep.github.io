/* MAXIMUM SYSTEMS. loader — MXMLoader.show(text)|hide()|track(p,text)|run(fn,text) */
(function () {
  "use strict";
  if (window.MXMLoader) return;
  var DELAY = 250, TIMEOUT = 15000, root, txEl, count = 0, timer, hideTimer, guardT, lastText = "처리 중…";
  function ensure() {
    if (root || !document.body) return root;
    root = document.createElement("div");
    root.id = "mxml-root"; root.className = "mxml-root";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = '<div class="mxml-card"><div class="mxml-ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="30" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="6"/><circle class="mxml-arc2" cx="40" cy="40" r="30"/><circle class="mxml-arc" cx="40" cy="40" r="30"/></svg><span class="mxml-m">M</span></div><span class="mxml-tx"></span><span class="mxml-brand">MAXIMUM SYSTEMS.</span></div>';
    document.body.appendChild(root); txEl = root.querySelector(".mxml-tx");
    return root;
  }
  function clearTimers() { if (timer) clearTimeout(timer); if (hideTimer) clearTimeout(hideTimer); if (guardT) clearTimeout(guardT); timer = hideTimer = guardT = 0; }
  function hideNow() { if (!root) return; root.classList.remove("on"); root.setAttribute("aria-hidden", "true"); }
  function paint() {
    var r = ensure(); if (!r) return;
    if (txEl) txEl.textContent = lastText;
    r.classList.add("on"); r.setAttribute("aria-hidden", "false");
  }
  function show(text) {
    if (text) lastText = String(text).slice(0, 40);
    count = Math.max(1, count + 1); clearTimers(); paint();
    guardT = setTimeout(function () { count = 0; hideNow(); }, TIMEOUT);
  }
  function hide() { count = Math.max(0, count - 1); if (count > 0) return; clearTimers(); hideTimer = setTimeout(hideNow, 60); }
  function track(p, text) {
    if (!p || typeof p.then !== "function") return p;
    var done = 0; count += 1;
    timer = setTimeout(function () { if (!done) { if (text) lastText = String(text).slice(0, 40); paint(); } }, DELAY);
    var fin = function () { if (done) return; done = 1; if (timer) clearTimeout(timer); timer = 0; hide(); };
    try { p.then(fin, fin); } catch (e) { fin(); }
    return p;
  }
  function run(fn, text) { var p; try { p = Promise.resolve(fn()); } catch (e) { return Promise.reject(e); } return track(p, text); }
  var API_RE = /\/api\/|workers\.dev|identitytoolkit|securetoken\.googleapis|accounts\.google\.com/;
  try {
    var _f = window.fetch;
    if (typeof _f === "function" && !_f.__mxmlWrapped) {
      var wf = function (input) {
        var url = ""; try { url = typeof input === "string" ? input : (input && input.url) || ""; } catch (e) { }
        var p = _f.apply(this, arguments);
        if (API_RE.test(url)) track(p, "연결 중…");
        return p;
      };
      wf.__mxmlWrapped = 1; window.fetch = wf;
    }
  } catch (e) { }
  window.MXMLoader = { show: show, hide: hide, track: track, run: run, isShown: function () { return !!(root && root.classList.contains("on")); }, DELAY: DELAY, TIMEOUT: TIMEOUT };
})();
