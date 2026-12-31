/* v4.3.122 — 토글 스위치 UX 보강 + 안전망
 * app.js 의 크루방 설정 시트·방 메뉴·크루방 목록·플로팅·BSS 시트는 dsToggleHTML 로 직접 렌더하지만,
 * 다른 경로에서 생성되는 구형 .room-opt-btn / .rsw-loc (색으로만 ON/OFF) 이 남아 있으면
 * 같은 표준 스위치(role=switch + 켜짐 ON / 꺼짐 OFF)로 자동 변환한다.
 */
(function () {
  "use strict";
  if (typeof window === "undefined" || window.__dsToggle) return;
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;";
    });
  }
  function html(name, on, id, attrs, cls) {
    var nm = esc(name);
    var st = on ? "켜짐 ON" : "꺼짐 OFF";
    return '<button class="ds-toggle' + (cls ? " " + cls : "") + '" type="button"' +
      (id ? ' id="' + esc(id) + '"' : "") +
      ' role="switch" aria-checked="' + (on ? "true" : "false") + '" aria-label="' + nm + " " + (on ? "켜짐" : "꺼짐") +
      '" data-ds-name="' + nm + '"' + (attrs ? " " + attrs : "") +
      '><span class="ds-sw" aria-hidden="true"><i></i></span><span class="ds-sw-lbl">' + nm +
      '</span><b class="ds-sw-state" aria-hidden="true">' + st + "</b></button>";
  }
  function apply(el, on, name) {
    if (!el) return;
    name = name || el.getAttribute("data-ds-name") || "";
    on = !!on;
    el.setAttribute("role", "switch");
    el.setAttribute("aria-checked", on ? "true" : "false");
    el.setAttribute("aria-label", name + " " + (on ? "켜짐" : "꺼짐"));
    el.classList.toggle("on", on);
    el.setAttribute("data-ds-name", name);
    var tx = on ? "켜짐 ON" : "꺼짐 OFF";
    var st = el.querySelector(".ds-sw-state");
    if (st) { if (st.textContent !== tx) st.textContent = tx; return; }
    el.innerHTML = '<span class="ds-sw" aria-hidden="true"><i></i></span><span class="ds-sw-lbl">' + esc(name) +
      '</span><b class="ds-sw-state" aria-hidden="true">' + tx + "</b>";
  }
  function upgrade(el) {
    try {
      if (!el || el.classList.contains("ds-toggle")) return;
      var raw = (el.textContent || "").trim();
      var on = el.classList.contains("on") || el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-checked") === "true";
      var name = raw;
      var m = raw.match(/^(.*?)\s*[:：]?\s*(ON|OFF)$/);
      if (m && m[1].trim()) { name = m[1].replace(/[\s:：]+$/, "").trim(); on = m[2] === "ON"; }
      if (!name) return;
      el.classList.add("ds-toggle");
      apply(el, on, name);
    } catch (e) {}
  }
  function scan(root) {
    try {
      var scope = root && root.querySelectorAll ? root : document;
      var list = scope.querySelectorAll(".room-opt-btn:not(.ds-toggle), .rsw-loc:not(.ds-toggle)");
      for (var i = 0; i < list.length; i++) upgrade(list[i]);
    } catch (e) {}
  }
  window.__dsToggle = { html: html, apply: apply, scan: scan };
  function boot() {
    scan(document);
    try {
      if (typeof window.MutationObserver === "function") {
        new window.MutationObserver(function () { scan(document); })
          .observe(document.body || document.documentElement, { childList: true, subtree: true });
      }
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
