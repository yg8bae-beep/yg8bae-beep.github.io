

(function () {
  "use strict";
  if (window.__CAMMAP115) return;
  window.__CAMMAP115 = true;

  var VERSION = "4.3.115";
  var GAP = 8;           
  var EDGE = 4;          
  var MIN_TICK_MS = 140;  /* v4.3.132: tick 최소 간격(스로틀) — 값 변경 시에만 DOM write + 상호작용 중 스킵 */
  var INTERACT_RETRY_MS = 60;   /* v4.3.132 G-13: 180→60ms — 지도 상호작용 종료 후 위젯 재배치 지연 축소 */
  var WIDGETS = ["#call-verdict", "#map-cam-sign"];
  var STACK = ["#map-iocard", "#cam-big-alert", "#heat-legend", "#map-feature-tips", "#qr-hud", "#ql-hud", "#map-track-chip", "#map-cam-sign", "#center-rec"];
  var movedState = {};
  var STATS = { ticks: 0, skipped: 0, toastAbove: 0, toastBelow: 0, toastNatural: 0, moved: {}, avatarSeen: 0 };

  function q(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function isMap() {
    try {
      var app = document.getElementById("app");
      if (!app || app.dataset.screen !== "map") return false;
      var sm = document.getElementById("screen-map");
      if (!sm) return false;
      var cs = getComputedStyle(sm);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      return true;
    } catch (e) { return false; }
  }
  function isInteracting() {
    try {
      var mv = window.__rider && window.__rider.mapView;
      return !!(mv && typeof mv.isInteracting === "function" && mv.isInteracting());
    } catch (e) { return false; }
  }
  function rectOf(el) {
    if (!el) return null;
    try {
      var cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return null;
      if (cs.pointerEvents === "none" && el.id !== "map-feature-tips") {   }
      var r = el.getBoundingClientRect();
      if (!(r.width > 1) || !(r.height > 1)) return null;
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    } catch (e) { return null; }
  }
  function intersects(a, b) {
    return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  }

  /* v4.3.132: 자손 14개 전수(gCS+gBCR) 순회 → 아바타를 실제로 그리는 레이어만 측정(최대 5개, gBCR만).
     Leaflet 마커 앵커가 곧 아바타 중심이므로 마커 아이콘 rect로 위치를 잡고, 레이어가 없으면 예전 방식으로 폴백한다. */
  var AV_LAYERS = [".mk-ava", ".mk.mk-me", ".mk-me-pulse", ".avatar-nameplate-layer", ".mk-talk", ".mk-me-help", ".mk-anchor-dot"];   /* v4.3.132 G-14: 모듈 아바타가 꺼진 폴백(.mk.mk-me·.mk-me-pulse)도 포함 */
  function avatarRect() {
    if (!isMap()) return null;
    var icon = q("#screen-map .leaflet-marker-icon.mk-rider-me");
    if (!icon) return null;
    var t = Infinity, b = -Infinity, l = Infinity, r = -Infinity, n = 0;
    try {
      for (var i = 0; i < AV_LAYERS.length; i++) {
        var k = icon.querySelector(AV_LAYERS[i]);
        if (!k) continue;
        try { var kcs = getComputedStyle(k); if (kcs.display === "none" || kcs.visibility === "hidden") continue; } catch (e0) {}   /* v4.3.132 G-14: 숨김 레이어 제외 */
        var rr = k.getBoundingClientRect();
        if (!(rr.width >= 4) || !(rr.height >= 4)) continue;
        if (rr.top < -200 || rr.top > (window.innerHeight + 200)) continue;
        if (rr.top < t) t = rr.top;
        if (rr.bottom > b) b = rr.bottom;
        if (rr.left < l) l = rr.left;
        if (rr.right > r) r = rr.right;
        n += 1;
      }
      if (!n) {
        var kids = [icon];
        try { kids = kids.concat(Array.prototype.slice.call(icon.querySelectorAll("*"))); } catch (e) {}
        for (var j = 0; j < kids.length; j++) {
          var kk = kids[j];
          try {
            var cs = getComputedStyle(kk);
            if (cs.display === "none" || cs.visibility === "hidden") continue;
            var r2 = kk.getBoundingClientRect();
            if (!(r2.width >= 4) || !(r2.height >= 4)) continue;
            if (r2.top < -200 || r2.top > (window.innerHeight + 200)) continue;
            if (r2.top < t) t = r2.top;
            if (r2.bottom > b) b = r2.bottom;
            if (r2.left < l) l = r2.left;
            if (r2.right > r) r = r2.right;
            n += 1;
          } catch (e2) {}
        }
      }
    } catch (e) {}
    if (!n || !isFinite(t)) return null;
    return { top: t, bottom: b, left: l, right: r, width: r - l, height: b - t };
  }

  var saved = new WeakMap();
  function saverestore(el) {
    if (!saved.has(el)) {
      saved.set(el, {
        top: el.style.getPropertyValue("top"), topP: el.style.getPropertyPriority("top"),
        bottom: el.style.getPropertyValue("bottom"), bottomP: el.style.getPropertyPriority("bottom"),
        pos: el.dataset.mkpos || ""
      });
    }
    return saved.get(el);
  }
  /* v4.3.132: 값이 다를 때만 DOM write (같은 값을 다시 쓰면 스타일 재계산·MutationObserver 자기호출이 난다) */
  function setImp(el, prop, val) {
    try {
      if (el.style.getPropertyValue(prop) === val && el.style.getPropertyPriority(prop) === "important") return;
      el.style.setProperty(prop, val, "important");
    } catch (e) {}
  }
  function setCssVar(de, name, val) {
    try {
      if (de.style.getPropertyValue(name) === val) return;
      de.style.setProperty(name, val);
    } catch (e) {}
  }
  function applyPos(el, mode, bottomPx) {
    saverestore(el);
    setImp(el, "top", "auto");
    setImp(el, "bottom", Math.round(bottomPx) + "px");
    if (el.dataset.mkpos !== mode) el.dataset.mkpos = mode;
  }
  function clearPos(el) {
    if (!el.dataset || !el.dataset.mkpos) return;
    var sv = saved.get(el);
    try {
      if (sv) {
        if (sv.top) el.style.setProperty("top", sv.top, sv.topP); else el.style.removeProperty("top");
        if (sv.bottom) el.style.setProperty("bottom", sv.bottom, sv.bottomP); else el.style.removeProperty("bottom");
        saved.delete(el);
      } else {
        el.style.removeProperty("top");
        el.style.removeProperty("bottom");
      }
    } catch (e) {}
    try { delete el.dataset.mkpos; } catch (e) { el.removeAttribute("data-mkpos"); }
  }
  function containerBottom(el) {
    try {
      var cs = getComputedStyle(el);
      if (cs.position === "fixed") return window.innerHeight;
      var op = el.offsetParent;
      if (op && op.getBoundingClientRect) {
        var r = op.getBoundingClientRect();
        if (r.height > 1) return r.bottom;
      }
    } catch (e) {}
    return window.innerHeight;
  }
  function bottomEdgeLimit() {
     
    try {
      var tb = document.getElementById("tabbar");
      if (tb) { var r = tb.getBoundingClientRect(); if (r.height > 1) return r.top; }
    } catch (e) {}
    return window.innerHeight;
  }

   
  function stackBottomAbove(av, skipEl, skipSel) {
    var bot = 0;
    for (var i = 0; i < STACK.length; i++) {
      if (skipSel && skipSel.indexOf(STACK[i]) >= 0) continue;
      var el = q(STACK[i]);
      if (!el || el === skipEl) continue;
      var r = rectOf(el);
      if (!r) continue;
      if (r.bottom <= av.top + 1 && r.bottom > bot) bot = r.bottom;
    }
    return bot;
  }
  function setToastFlag(on) {
    try {
      var sm = document.getElementById("screen-map");
      if (!sm) return;
      var cur = sm.dataset.mktoast || "";
      if (on) { if (cur !== "above") sm.dataset.mktoast = "above"; }
      else if (cur) { delete sm.dataset.mktoast; }
    } catch (e) {}
  }

   
  function positionToast(av) {
    var root = document.getElementById("toast-root");
    if (!root) return;
    /* v4.3.132 토스트 세로 찌그러짐 수리: v4.3.127 v43127_ui_fixes.placeToast(data-t2pos)가 지도 토스트 배치를 소유하면
       여기서는 손대지 않는다. 예전엔 이 함수가 bottom 만 덮어써서 t2 의 top 인라인과 top+bottom 이 동시에 걸려
       높이 0(찌그러짐)으로 무너졌다. */
    if (root.dataset && root.dataset.t2pos) {
      if (root.dataset.mkpos) { try { delete root.dataset.mkpos; } catch (e1) { root.removeAttribute("data-mkpos"); } try { saved.delete(root); } catch (e2) {} setToastFlag(false); }
      return;
    }
    var hasToast = false;
    try {
      var ts = root.querySelectorAll(".toast");
      for (var i = 0; i < ts.length; i++) {
        var tc = getComputedStyle(ts[i]);
        if (tc.display !== "none" && tc.visibility !== "hidden") { hasToast = true; break; }
      }
    } catch (e) {}
    if (!hasToast) { clearPos(root); setToastFlag(false); return; }
    var r = rectOf(root);
    if (!r) { clearPos(root); setToastFlag(false); return; }
    var vh = window.innerHeight;
    var h = r.height;
     
    var sb = stackBottomAbove(av, root, ["#map-feature-tips", "#qr-hud", "#ql-hud"]);

     
    var aboveBottomCss = vh - (av.top - GAP);
    var aboveTop = av.top - GAP - h;
    if (aboveTop >= sb + EDGE && aboveTop >= 4) {
      /* v4.3.132: top:auto 를 함께 써야 한다(예전엔 bottom 만 써서 다른 인라인 top 과 충돌 → 높이 0 찌그러짐) */
      applyPos(root, "above", aboveBottomCss);
      setToastFlag(true);
      STATS.toastAbove += 1;
      return;
    }
     
    clearPos(root);
    setToastFlag(false);
    var rn = rectOf(root);
    if (rn && !intersects(rn, av)) { STATS.toastNatural += 1; return; }
     
    var wantTop = av.bottom + GAP;
    var belowCss = vh - (wantTop + h);
    if (wantTop + h <= bottomEdgeLimit() - EDGE) {
      applyPos(root, "below", belowCss);
      STATS.toastBelow += 1;
    } else if (rn) {
       
      applyPos(root, "above", aboveBottomCss);
      setToastFlag(true);
      STATS.toastAbove += 1;
    }
  }

   
  function placeWidget(el, sel, av, h, mode) {
    var opB = containerBottom(el);
    if (mode === "above") {
      var targetBottom = av.top - GAP;
      applyPos(el, "above", opB - targetBottom);
    } else {
      var wantTop = av.bottom + GAP;
      applyPos(el, "below", opB - (wantTop + h));
    }
    movedState[sel] = { avTop: av.top, avBottom: av.bottom, h: h, mode: mode };
    STATS.moved[sel] = mode;
  }
  function clampWidget(sel, av) {
    var el = q(sel);
    if (!el) return;
    var st = movedState[sel];
    if (st && el.dataset.mkpos) {
       
      if (Math.abs(st.avTop - av.top) < 24 && Math.abs(st.avBottom - av.bottom) < 24 && st.h === rectOf(el)?.height) {
        placeWidget(el, sel, av, st.h, st.mode);
        return;
      }
       
      clearPos(el); delete movedState[sel]; delete STATS.moved[sel];
      return;
    }
    var r = rectOf(el);
    if (!r) return;
    if (!intersects(r, av)) return;
    var sb = stackBottomAbove(av, el);
    var h = r.height;
    var aboveTop = (av.top - GAP) - h;
    if (aboveTop >= sb + EDGE && aboveTop >= 4) { placeWidget(el, sel, av, h, "above"); return; }
    var wantTop = av.bottom + GAP;
    if (wantTop + h <= bottomEdgeLimit() - EDGE) { placeWidget(el, sel, av, h, "below"); return; }
    STATS.moved[sel] = "blocked";
  }

   
  function fixCamPop() {
    try {
      var pop = document.getElementById("fab-cam-pop");
      if (!pop) return;
      if (pop.classList.contains("hidden")) { if (pop.dataset.mkfit) { pop.style.removeProperty("left"); delete pop.dataset.mkfit; } return; }
      var r = pop.getBoundingClientRect();
      if (r.right > window.innerWidth - 6) {
        var nl = Math.max(6, Math.round(window.innerWidth - r.width - 6));
        setImp(pop, "left", nl + "px");
        if (pop.dataset.mkfit !== "1") pop.dataset.mkfit = "1";
      } else if (pop.dataset.mkfit) {
        pop.style.removeProperty("left"); delete pop.dataset.mkfit;
      }
    } catch (e) {}
  }

  var _pending = false, _rafId = 0, _timerId = 0, _lastTickAt = 0;
  function arm(ms) {
    clearTimeout(_timerId);
    _timerId = setTimeout(function () { _timerId = 0; if (_pending) tick(); }, Math.max(0, ms));
  }
  function tick() {
    _pending = false;
    clearTimeout(_timerId); _timerId = 0;
    if (_rafId) { try { cancelAnimationFrame(_rafId); } catch (e) {} _rafId = 0; }
    try {
      if (isInteracting()) {           /* 지도 드래그·자동 팔로우 이동 중에는 아바타·토스트·위젯 재배치를 건너뛴다 */
        STATS.skipped += 1;
        _pending = true;
        arm(INTERACT_RETRY_MS);
        return;
      }
      _lastTickAt = Date.now();
      STATS.ticks += 1;
      fixCamPop();
      if (!isMap()) { cleanupAll(); return; }
      var av = avatarRect();
      if (!av) { cleanupAll(); return; }
      STATS.avatarSeen += 1;
      var de = document.documentElement;
      setCssVar(de, "--mkavt", Math.round(av.top) + "px");
      setCssVar(de, "--mkavb", Math.round(av.bottom) + "px");
      setCssVar(de, "--mkavl", Math.round(av.left) + "px");
      setCssVar(de, "--mkavr", Math.round(av.right) + "px");
      positionToast(av);
      for (var i = 0; i < WIDGETS.length; i++) clampWidget(WIDGETS[i], av);
    } catch (e) {}
  }
  function schedule() {
    if (_pending) return;
    _pending = true;
    var wait = MIN_TICK_MS - (Date.now() - _lastTickAt);
    if (wait <= 0) {
      try {
        _rafId = requestAnimationFrame(function () { _rafId = 0; if (_pending) tick(); });
        arm(80);
      } catch (e) { arm(0); }
      return;
    }
    arm(wait);
  }
  function cleanupAll() {
    try { var tr = document.getElementById("toast-root"); if (tr) { clearPos(tr); setToastFlag(false); } } catch (e) {}
    for (var i = 0; i < WIDGETS.length; i++) { var el = q(WIDGETS[i]); if (el) clearPos(el); }
    movedState = {};
  }

   /* v4.3.132: #toast-root 는 childList + class 만 관찰한다.
      (예전에는 style 속성까지 관찰해, positionToast 가 쓴 bottom/style 이 곧바로 schedule() 을 다시 불러
       rAF 마다 tick 이 재진입하는 무한 자가루프가 됐다. 우리가 쓰는 것은 style·data-mkpos 뿐이다.) */
  try {
    var appEl = document.getElementById("app");
    if (appEl && typeof MutationObserver !== "undefined") {
      new MutationObserver(schedule).observe(appEl, { attributes: true, attributeFilter: ["data-screen"] });
    }
  } catch (e) {}
  try {
    var trEl = document.getElementById("toast-root");
    if (trEl && typeof MutationObserver !== "undefined") {
      new MutationObserver(function () { schedule(); }).observe(trEl, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }
  } catch (e) {}
  try { window.addEventListener("resize", schedule); } catch (e) {}
  try {
    var smEl = document.getElementById("screen-map");
    if (smEl && typeof MutationObserver !== "undefined") {
      new MutationObserver(function () { schedule(); }).observe(smEl, { attributes: true, attributeFilter: ["class"] });
    }
  } catch (e) {}
  /* v4.3.132 G-13: 지도 dragend/moveend(map.js 가 mxm:mapidle 발행) → 상호작용 종료 시각에 맞춰 즉시 재배치 */
  try {
    window.addEventListener("mxm:mapidle", function (ev) {
      var wait = 0;
      try { var u = ev && ev.detail && +ev.detail.until; if (u) wait = Math.max(0, u - Date.now()) + 20; } catch (e) {}
      _pending = true;
      clearTimeout(_timerId); _timerId = 0;
      if (_rafId) { try { cancelAnimationFrame(_rafId); } catch (e) {} _rafId = 0; }
      arm(wait);
    });
  } catch (e) {}
  setInterval(schedule, 1000);   /* v4.3.124: 180ms → 1000ms (화면 전환·토스트·리사이즈 이벤트가 schedule() 를 즉시 호출) */
  setTimeout(schedule, 60);
  setTimeout(schedule, 600);

  window.__CAMMAP115 = {
    version: VERSION,
    tick: tick,
    schedule: schedule,
    avatarRect: avatarRect,
    isInteracting: isInteracting,
    stats: STATS
  };
})();
