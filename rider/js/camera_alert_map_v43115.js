

(function () {
  "use strict";
  if (window.__CAMMAP115) return;
  window.__CAMMAP115 = true;

  var VERSION = "4.3.115";
  var GAP = 8;           
  var EDGE = 4;          
   
  var WIDGETS = ["#call-verdict", "#map-cam-sign"];
   
  var STACK = ["#map-iocard", "#cam-big-alert", "#heat-legend", "#map-feature-tips", "#qr-hud", "#ql-hud", "#map-track-chip", "#map-cam-sign", "#center-rec"];
  var movedState = {};
  var STATS = { ticks: 0, toastAbove: 0, toastBelow: 0, toastNatural: 0, moved: {}, avatarSeen: 0 };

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

   
  function avatarRect() {
    if (!isMap()) return null;
    var icon = q("#screen-map .leaflet-marker-icon.mk-rider-me");
    if (!icon) return null;
    var t = Infinity, b = -Infinity, l = Infinity, r = -Infinity, n = 0;
    var kids = [icon];
    try { kids = kids.concat(Array.prototype.slice.call(icon.querySelectorAll("*"))); } catch (e) {}
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      try {
        var cs = getComputedStyle(k);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        var rr = k.getBoundingClientRect();
        if (!(rr.width >= 4) || !(rr.height >= 4)) continue;
        if (rr.top < -200 || rr.top > (window.innerHeight + 200)) continue;
        if (rr.top < t) t = rr.top;
        if (rr.bottom > b) b = rr.bottom;
        if (rr.left < l) l = rr.left;
        if (rr.right > r) r = rr.right;
        n += 1;
      } catch (e) {}
    }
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
  function applyPos(el, mode, bottomPx) {
    saverestore(el);
    el.style.setProperty("top", "auto", "important");
    el.style.setProperty("bottom", Math.round(bottomPx) + "px", "important");
    el.dataset.mkpos = mode;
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
      if (on) sm.dataset.mktoast = "above"; else delete sm.dataset.mktoast;
    } catch (e) {}
  }

   
  function positionToast(av) {
    var root = document.getElementById("toast-root");
    if (!root) return;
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
      if (root.dataset.mkpos !== "above") { saverestore(root); }
      root.style.setProperty("bottom", Math.round(aboveBottomCss) + "px", "important");
      root.dataset.mkpos = "above";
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
        pop.style.setProperty("left", nl + "px", "important");
        pop.dataset.mkfit = "1";
      } else if (pop.dataset.mkfit) {
        pop.style.removeProperty("left"); delete pop.dataset.mkfit;
      }
    } catch (e) {}
  }

  var _pending = false;
  function tick() {
    _pending = false;
    STATS.ticks += 1;
    try {
      fixCamPop();
      if (!isMap()) { cleanupAll(); return; }
      var av = avatarRect();
      if (!av) { cleanupAll(); return; }
      STATS.avatarSeen += 1;
      var de = document.documentElement;
      de.style.setProperty("--mkavt", Math.round(av.top) + "px");
      de.style.setProperty("--mkavb", Math.round(av.bottom) + "px");
      de.style.setProperty("--mkavl", Math.round(av.left) + "px");
      de.style.setProperty("--mkavr", Math.round(av.right) + "px");
      positionToast(av);
      for (var i = 0; i < WIDGETS.length; i++) clampWidget(WIDGETS[i], av);
    } catch (e) {}
  }
  function schedule() {
    if (_pending) return;
    _pending = true;
     
    try { requestAnimationFrame(tick); } catch (e) {}
    setTimeout(function () { if (_pending) tick(); }, 120);
  }
  function cleanupAll() {
    try { var tr = document.getElementById("toast-root"); if (tr) { clearPos(tr); setToastFlag(false); } } catch (e) {}
    for (var i = 0; i < WIDGETS.length; i++) { var el = q(WIDGETS[i]); if (el) clearPos(el); }
    movedState = {};
  }

   
  try {
    var appEl = document.getElementById("app");
    if (appEl && typeof MutationObserver !== "undefined") {
      new MutationObserver(schedule).observe(appEl, { attributes: true, attributeFilter: ["data-screen"] });
    }
  } catch (e) {}
  try {
    var trEl = document.getElementById("toast-root");
    if (trEl && typeof MutationObserver !== "undefined") {
      new MutationObserver(function () { schedule(); setTimeout(schedule, 60); }).observe(trEl, { childList: true, attributes: true, subtree: true, attributeFilter: ["class", "style"] });
    }
  } catch (e) {}
  try { window.addEventListener("resize", schedule); } catch (e) {}
  try {
    var smEl = document.getElementById("screen-map");
    if (smEl && typeof MutationObserver !== "undefined") {
      new MutationObserver(function () { schedule(); }).observe(smEl, { attributes: true, attributeFilter: ["class"] });
    }
  } catch (e) {}
  setInterval(schedule, 1000);   /* v4.3.124: 180ms → 1000ms (화면 전환·토스트·리사이즈 이벤트가 schedule() 를 즉시 호출) */
  setTimeout(schedule, 60);
  setTimeout(schedule, 600);

  window.__CAMMAP115 = {
    version: VERSION,
    tick: tick,
    schedule: schedule,
    avatarRect: avatarRect,
    stats: STATS
  };
})();
