/* v4.3.122 — 런타임 다이어트
 * 1) setInterval 자동 일시정지: 화면 숨김(앱 백그라운드/화면 꺼짐) 동안 인터벌 타이머를 멈추고 복귀 시 재가동
 *    (v4.3.121: 76개 setInterval 중 22개가 500ms 이하, 숨김 중에도 계속 돌아 배터리·CPU 소모)
 * 2) html[data-diet-hidden="1"] → CSS 무한 애니메이션 일시정지(diet_v43122.css)
 * 3) 화면 켜짐 유지: AndroidRider.setKeepScreenOn(true) 브리지 호출(네이티브 FLAG_KEEP_SCREEN_ON 기본 ON)
 * 4) 동적 <img> 에 decoding="async" / loading="lazy" 자동 부여
 * 로드 위치: index.html <head> 최상단(diet_mo_bus_v43122.js 다음, 다른 스크립트보다 먼저).
 */
(function () {
  "use strict";
  if (typeof window === "undefined" || window.__dietRuntime) return;
  var doc = document;
  var rawSet = window.setInterval, rawClear = window.clearInterval;
  var timers = {};
  var nextId = 900000001;
  /* v4.3.124 — 고빈도 타이머 대청소:
     · 일반 폴링 setInterval 은 하한 500ms (90~450ms 잔여 타이머는 자동으로 500ms 로 승격)
     · 통화/음성 실시간 루프만 window.__hotSetInterval(cb, ms) 로 원래 주기 유지
     · stats.byMs / stats.clamped / window.__dietStats() 로 전후 비교표 계측 */
  var MIN_POLL_MS = 500;
  var stats = window.__dietRuntime = { version: "43124", minPollMs: MIN_POLL_MS, intervals: 0, paused: 0, resumed: 0, hiddenEvents: 0, imgs: 0, clamped: 0, hot: 0, byMs: {}, rawByMs: {} };

  function register(cb, ms, hot) {
    var id = nextId++;
    var raw = Math.max(16, Number(ms) || 0);
    var eff = raw;
    if (!hot && raw < MIN_POLL_MS) { eff = MIN_POLL_MS; stats.clamped++; }
    if (hot) stats.hot++;
    stats.rawByMs[String(raw)] = (stats.rawByMs[String(raw)] || 0) + 1;
    stats.byMs[String(eff)] = (stats.byMs[String(eff)] || 0) + 1;
    var entry = { cb: cb, ms: eff, rawMs: raw, hot: !!hot, nativeId: 0, active: false };
    timers[id] = entry;
    stats.intervals++;
    if (!doc.hidden || hot) {
      try { entry.nativeId = rawSet.call(window, cb, eff); entry.active = true; } catch (e) {}
    } else { stats.paused++; }
    return id;
  }
  window.setInterval = function (cb, ms) { return register(cb, ms, false); };
  window.__hotSetInterval = function (cb, ms) { return register(cb, ms, true); };
  window.__dietStats = function () {
    var act = {}, total = 0, hot = 0, lt500 = 0;
    for (var k in timers) {
      var t = timers[k];
      if (t.active && t.nativeId) {
        total++; act[t.ms] = (act[t.ms] || 0) + 1;
        if (t.hot) hot++;
        if (t.ms < MIN_POLL_MS) lt500++;
      }
    }
    return { version: stats.version, minPollMs: MIN_POLL_MS, intervalsTotal: stats.intervals, active: total, activeByMs: act,
      hotActive: hot, activeLt500: lt500, clamped: stats.clamped, hotRegistrations: stats.hot, requestedByMs: stats.rawByMs };
  };
  window.clearInterval = function (id) {
    if (typeof id === "number" && timers[id]) {
      var e = timers[id];
      if (e.active && e.nativeId) { try { rawClear.call(window, e.nativeId); } catch (er) {} }
      delete timers[id];
      return;
    }
    try { return rawClear.call(window, id); } catch (e2) {}
  };

  function keepScreenOn() {
    try {
      var pref = null;
      try { pref = localStorage.getItem("rider_keep_screen_v1"); } catch (e0) {}
      var always = pref !== "0";   // v4.3.122 기본 ON (설정: 지도·운행 옵션 → 화면 항상 켜짐)
      var bridges = [window.AndroidRider, window.MXMNative];
      for (var i = 0; i < bridges.length; i++) {
        var n = bridges[i];
        if (!n) continue;
        try { if (typeof n.setKeepScreenDefault === "function") n.setKeepScreenDefault(always); } catch (e1) {}
        try { if (typeof n.setKeepScreenOn === "function") n.setKeepScreenOn(true); } catch (e2) {}
      }
    } catch (e) {}
  }

  function onVis() {
    stats.hiddenEvents++;
    var hid = !!doc.hidden;
    try {
      if (hid) doc.documentElement.setAttribute("data-diet-hidden", "1");
      else doc.documentElement.removeAttribute("data-diet-hidden");
    } catch (e) {}
    var k;
    if (hid) {
      for (k in timers) {
        var t = timers[k];
        if (t.active && t.nativeId) {
          try { rawClear.call(window, t.nativeId); } catch (e2) {}
          t.active = false; t.nativeId = 0; stats.paused++;
        }
      }
    } else {
      for (k in timers) {
        var u = timers[k];
        if (!u.active) {
          try { u.nativeId = rawSet.call(window, u.cb, u.ms); u.active = true; stats.resumed++; } catch (e3) {}
        }
      }
      keepScreenOn();
    }
  }
  try { doc.addEventListener("visibilitychange", onVis, false); } catch (e) {}
  try { window.addEventListener("focus", keepScreenOn, false); } catch (e) {}
  try { window.addEventListener("pageshow", keepScreenOn, false); } catch (e) {}
  try { if (doc.hidden) doc.documentElement.setAttribute("data-diet-hidden", "1"); } catch (e) {}
  keepScreenOn();

  // 동적 이미지: decoding=async, loading=lazy (명시적 fetchpriority/eager 는 존중)
  function markImgs(root) {
    if (!root || root.nodeType !== 1 && root.nodeType !== 9) return;
    var list = null;
    try {
      if (root.tagName === "IMG") list = [root];
      else if (root.querySelectorAll) list = root.querySelectorAll('img:not([data-diet-img])');
    } catch (e) { return; }
    if (!list || !list.length) return;
    for (var i = 0; i < list.length; i++) {
      var im = list[i];
      try {
        if (im.getAttribute("data-diet-img")) continue;
        im.setAttribute("data-diet-img", "1");
        if (!im.hasAttribute("decoding")) im.decoding = "async";
        if (!im.hasAttribute("loading") && !im.hasAttribute("fetchpriority")) im.loading = "lazy";
        stats.imgs++;
      } catch (e2) {}
    }
  }
  function startImgScan() {
    try {
      markImgs(doc);
      if (typeof window.MutationObserver === "function") {
        var mo = new window.MutationObserver(function (recs) {
          for (var i = 0; i < recs.length; i++) {
            var r = recs[i];
            if (r.type !== "childList") continue;
            for (var j = 0; j < r.addedNodes.length; j++) {
              var n = r.addedNodes[j];
              if (n && n.nodeType === 1) markImgs(n);
            }
          }
        });
        mo.observe(doc.body || doc.documentElement, { childList: true, subtree: true });
      }
    } catch (e) {}
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", startImgScan, { once: true });
  else startImgScan();
})();
