/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.115 — 지도 알림창 '맥시미 위로' 드롭인 (module · </body> 직전)
 *
 *  dg_my8mxhyy "알림창 맵상 맥시미 위로!"
 *   · 지도 화면에서 맥시미(내 아바타 .mk-rider-me)가 차지하는 실제 픽셀 영역(자손 박스 합집합)을
 *     실측해 CSS 변수(--mkavt 등)로 노출하고,
 *     ① 토스트(#toast-root)는 아바타 머리 위(GAP 8px)로 올려 띄운다.
 *        (위 공간이 다른 상단 위젯으로 꽉 차 있으면 자연 위치가 아바타와 겹치지 않을 때만 그대로 두고,
 *         겹치면 아바타 아래로 내린다)
 *     ② 단속 배너 · 콜 판정 · 퀘스트 칩 · 콜맵 범례 · 속도 표지판 · 기능 팁 띠 같은 지도 알림 위젯이
 *        아바타와 겹치면 위(아바타 위)로, 위가 막혀 있으면 아래로 비켜 놓는다.
 *   · 아바타가 없으면(정지·비주행) 아무것도 바꾸지 않는다.
 *   · 단속 배너가 떠 있는 동안의 보조 칩 숨김은 CSS(:has)가 담당.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__CAMMAP115) return;
  window.__CAMMAP115 = true;

  var VERSION = "4.3.115";
  var GAP = 8;          /* 알림창 ↔ 아바타 간 최소 여백(px) */
  var EDGE = 4;         /* 상단 스택과의 최소 간격(px) */
  /* 아바타와 겹치면 비켜 놓을 '알림 팝업·단속 표지판' (기능 팁·퀘스트 칩 등은 CSS 숨김으로 처리) */
  var WIDGETS = ["#call-verdict", "#map-cam-sign"];
  /* 아바타 위쪽을 차지할 수 있는 상단 스택(세로 점유 계산용) */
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
      if (cs.pointerEvents === "none" && el.id !== "map-feature-tips") { /* pointer-events:none 컨테이너도 시각적 위젯이면 포함 */ }
      var r = el.getBoundingClientRect();
      if (!(r.width > 1) || !(r.height > 1)) return null;
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    } catch (e) { return null; }
  }
  function intersects(a, b) {
    return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  }

  /* ── 맥시미 아바타 실측 박스 ─────────────────────────────────────────────── */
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
    /* 화면 밖으로 크게 벗어난 박스는 버린다(대화 말풍선 등이 비정상일 때 대비) */
    return { top: t, bottom: b, left: l, right: r, width: r - l, height: b - t };
  }

  /* ── 인라인 !important 덮어쓰기/복원 ─────────────────────────────────────── */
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
    /* 지도 화면의 하단 경계 = 탭바 상단 */
    try {
      var tb = document.getElementById("tabbar");
      if (tb) { var r = tb.getBoundingClientRect(); if (r.height > 1) return r.top; }
    } catch (e) {}
    return window.innerHeight;
  }

  /* 아바타 위쪽 상단 스택의 가장 아래 끝(아바타보다 위에 있는 것만) */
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

  /* ── 토스트: 아바타 머리 위로 ────────────────────────────────────────────── */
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
    /* 아바타 위로 올릴 때는 기능 팁 띠·퀘스트 칩을 잠시 내려 공간을 만든다(CSS) */
    var sb = stackBottomAbove(av, root, ["#map-feature-tips", "#qr-hud", "#ql-hud"]);

    /* 1) 아바타 위에 넣어본다: 토스트 밑변 = 아바타 윗변 - GAP */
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
    /* 2) 자연 위치(CSS 기본)로 되돌려 아바타와 안 겹치면 그대로 */
    clearPos(root);
    setToastFlag(false);
    var rn = rectOf(root);
    if (rn && !intersects(rn, av)) { STATS.toastNatural += 1; return; }
    /* 3) 아바타 아래로 내린다 */
    var wantTop = av.bottom + GAP;
    var belowCss = vh - (wantTop + h);
    if (wantTop + h <= bottomEdgeLimit() - EDGE) {
      applyPos(root, "below", belowCss);
      STATS.toastBelow += 1;
    } else if (rn) {
      /* 하단도 막혀 있으면 아바타를 피하는 가장 가까운 위/아래로 강제 */
      applyPos(root, "above", aboveBottomCss);
      setToastFlag(true);
      STATS.toastAbove += 1;
    }
  }

  /* ── 알림 팝업·단속 표지판: 아바타와 겹치면 비켜 놓기 ─────────────────────── */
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
      /* 이미 비켜 놓은 상태: 아바타가 크게 움직이지 않았으면 같은 자리만 갱신 */
      if (Math.abs(st.avTop - av.top) < 24 && Math.abs(st.avBottom - av.bottom) < 24 && st.h === rectOf(el)?.height) {
        placeWidget(el, sel, av, st.h, st.mode);
        return;
      }
      /* 아바타가 크게 움직임 → 원래 자리로 되돌리고 다음 틱에 다시 판단 */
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

  /* 카메라 빠른 설정 팝(#fab-cam-pop)이 화면 오른쪽으로 넘치면 안쪽으로 밀어 넣는다 */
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
    /* rAF 가 백그라운드/헤드리스에서 멈춰도 반드시 한 번은 돌도록 타임아웃 폴백 */
    try { requestAnimationFrame(tick); } catch (e) {}
    setTimeout(function () { if (_pending) tick(); }, 120);
  }
  function cleanupAll() {
    try { var tr = document.getElementById("toast-root"); if (tr) { clearPos(tr); setToastFlag(false); } } catch (e) {}
    for (var i = 0; i < WIDGETS.length; i++) { var el = q(WIDGETS[i]); if (el) clearPos(el); }
    movedState = {};
  }

  /* ── 옵저버 (토스트 등장 즉시 · 화면 전환 · 리사이즈) ────────────────────── */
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
  setInterval(schedule, 180);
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
