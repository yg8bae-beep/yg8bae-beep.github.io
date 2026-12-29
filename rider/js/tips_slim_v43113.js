/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 #57 — 기능 팁 롤링 띠 슬림화 · 매일 교체 데이터 · 모드 필터
 *
 *   index.html 맨 끝 모듈 1줄:
 *     <script type="module" src="js/tips_slim_v43113.js"></script>
 *   데이터(매일 교체): js/tips_data_v43113.js  → window.MAP_FEATURE_TIPS_V43113
 *   짝 CSS: css/tips_slim_v43113.css
 *
 *   · 기존 map_feature_tips.js 의 롤링 타이머·페이드·관찰자는 그대로 두고
 *     window.MAP_FEATURE_TIPS 배열 내용만 우리 목록으로 교체(재활용).
 *   · 모드 필터: html[data-rider-mode="general"] → all + general / 그 외(배달) → all + delivery
 *     → 배달 모드에는 공개 커뮤니티(general) 팁이 절대 나오지 않는다.
 *   · 지금 화면에 없는 버튼을 가리키는 act 팁은 잠시 건너뛴다(흔들림 방지: 2회 연속 확인).
 *   · 팁을 누르면 해당 기능을 바로 연다(캡처 클릭으로 원본 fireAction 대체).
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__tipsSlimV43113) return;
  window.__tipsSlimV43113 = true;

  var VERSION = "4.3.113";
  var ACT_SEL = {
    safety: "#fab-safety", fit: "#map-fit-chip", navi: "#tour-navi-hub", weather: "#map-weather",
    theme: "#btn-theme", profile: "#hdr-me-btn", menu: "#fab-menu-toggle", cam: "#fab-cam",
    rest: "#fab-rest", settings: "#btn-settings", drive: "#tab-drive",
    ledger: '#tabbar [data-screen="drive"]', neighborhood: '#tabbar [data-screen="neighborhood"]',
    community: '#tabbar [data-screen="chat"]', chatFold: "#mch-fold", chatMore: "#mch-more",
    fuel: "#fab-energy", ioFold: "#map-io-fold", heat: "#fab-heat"
  };

  var appliedSig = "";
  var pendingAvail = "", pendingCount = 0;

  function modeNow() {
    try { return document.documentElement.dataset.riderMode === "general" ? "general" : "delivery"; } catch (e) { return "delivery"; }
  }
  function data() {
    var d = window.MAP_FEATURE_TIPS_V43113;
    if (!d || !Array.isArray(d.tips) || !d.tips.length) return null;
    return d;
  }
  function isShown(el) {
    if (!el) return false;
    try {
      var cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      var r = el.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    } catch (e) { return false; }
  }
  function actAvailable(act) {
    if (!act) return true;
    if (act === "music") return !!document.getElementById("rqu-eq-btn");
    if (act === "quest") return !!document.getElementById("qr-chip-btn");
    if (act === "pinSave") {
      try { var a = window.__rider && window.__rider.actions; return !!(a && typeof a.openPinSaveSheet === "function"); } catch (e) { return false; }
    }
    var sel = ACT_SEL[act];
    if (!sel) return true;
    return isShown(document.querySelector(sel));
  }

  function filtered(useAvail) {
    var d = data(); if (!d) return [];
    var mode = modeNow();
    var list = d.tips.filter(function (t) {
      if (!t || !t.t) return false;
      var m = t.mode || "all";
      if (m === "all") return true;
      return m === mode;
    });
    if (useAvail) {
      var av = list.filter(function (t) { return actAvailable(t.act || ""); });
      if (av.length >= 4) list = av;
    }
    return list;
  }

  function apply(useAvail) {
    var target = window.MAP_FEATURE_TIPS;
    if (!Array.isArray(target)) return false;
    var list = filtered(useAvail !== false);
    if (!list.length) return false;
    var mode = modeNow();
    var sig = mode + "|" + list.map(function (t) { return t.id || t.t; }).join(",");
    if (sig === appliedSig) return false;
    appliedSig = sig;
    target.length = 0;
    list.forEach(function (t) {
      target.push({ t: t.t, act: t.act || "", id: t.id || "", mode: t.mode || "all", cat: t.cat || "" });
    });
    try { if (window.MapFeatureTips && typeof window.MapFeatureTips.show === "function") window.MapFeatureTips.show(0, false); } catch (e) {}
    try {
      var r = document.getElementById("map-feature-tips");
      if (r) {
        r.dataset.tipMode = mode;
        r.dataset.tipCount = String(target.length);
        r.dataset.tipDataVer = String((data() || {}).version || "");
      }
    } catch (e) {}
    return true;
  }

  function fire(act) {
    if (!act) return false;
    try {
      if (act === "music") {
        if (window.__rmbMusic && typeof window.__rmbMusic.openHubRadio === "function") return window.__rmbMusic.openHubRadio();
        var mb = document.getElementById("rqu-eq-btn");
        if (mb) { mb.click(); return true; }
        return false;
      }
      if (act === "quest") {
        if (window.__QRPG && typeof window.__QRPG.open === "function") return window.__QRPG.open();
        var qb = document.getElementById("qr-chip-btn");
        if (qb) { qb.click(); return true; }
        return false;
      }
      if (act === "pinSave") {
        var a = window.__rider && window.__rider.actions;
        if (a && typeof a.openPinSaveSheet === "function") { a.openPinSaveSheet(); return true; }
        return false;
      }
      var sel = ACT_SEL[act];
      if (!sel) return false;
      var el = document.querySelector(sel);
      if (el && isShown(el)) { el.click(); return true; }
    } catch (e) {}
    return false;
  }

  /* ── 팁을 누르면 해당 기능 열기 (원본 리스너보다 먼저 가로채기) ───────── */
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var pill = t.closest("#mft-pill");
    if (!pill) return;
    e.preventDefault(); e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    try { if (window.__rider && window.__rider.actions && window.__rider.actions.sfx) window.__rider.actions.sfx("tick"); } catch (err) {}
    fire(pill.getAttribute("data-act") || "");
  }, true);

  /* ── 부트 & 모드/가용성 감시 ─────────────────────────────────────────── */
  var booted = false;
  function check() {
    try {
      if (!booted) {
        if (!data() || !Array.isArray(window.MAP_FEATURE_TIPS)) return;
        booted = true;
        apply(true);
        try {
          if (typeof MutationObserver !== "undefined") {
            var mo = new MutationObserver(function () { apply(true); });
            mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-rider-mode"] });
          }
        } catch (e) {}
      }
      var mode = modeNow();
      if (appliedSig.indexOf(mode + "|") !== 0) { apply(true); return; }
      /* act 버튼이 화면에 없는 팁은 잠시 건너뛴다 — 2회 연속 확인되면 목록 갱신 */
      var cur = filtered(false);
      var av = filtered(true);
      var avSig = av.map(function (t) { return t.id || t.t; }).join(",");
      if (avSig !== appliedSig.slice(mode.length + 1)) {
        if (avSig === pendingAvail) {
          pendingCount += 1;
          if (pendingCount >= 2) { pendingCount = 0; apply(true); }
        } else { pendingAvail = avSig; pendingCount = 1; }
      } else { pendingAvail = avSig; pendingCount = 0; }
    } catch (e) {}
  }
  function loop() { check(); setInterval(check, 1500); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loop);
  else loop();

  try {
    window.__MFTSlim = {
      version: VERSION,
      apply: function () { appliedSig = ""; return apply(true); },
      mode: modeNow,
      list: function () { return (window.MAP_FEATURE_TIPS || []).map(function (t) { return { id: t.id, t: t.t, act: t.act, mode: t.mode, cat: t.cat }; }); },
      dataVersion: function () { return (data() || {}).version || ""; },
      fire: fire,
      actAvailable: actAvailable
    };
  } catch (e) {}
})();
