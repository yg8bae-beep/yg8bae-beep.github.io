/* ═══════════════════════════════════════════════════════════════════════════
 * 지도 기능 팁 롤링 띠 — 지도 화면(안전제보 오른쪽 · 현황판 아래)에서만 보인다.
 *   · 문장은 모두 이 앱에 실제로 있는 조작/기능만 근거로 쓴다.
 *   · 5초마다 다음 문장으로 잔잔하게 넘어가고, 지도 화면이 아니거나 앱이
 *     뒤로 가 있거나(prefers-reduced-motion 포함)이면 타이머를 멈춘다.
 *   · act 가 있는 팁은 누르면 기존 기능(버튼 클릭·기존 시트 함수)을 그대로 연다.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  /* v4.3.119 #79632 — "롤링 좀 천천히 다 못읽는 사람들 있음": 5,000ms → 8,000ms · 페이드 240 → 320ms · 누르는 동안 일시정지 */
  var TIP_INTERVAL_MS = 8000;
  var FADE_MS = 320;
  var MFT_DISMISS_KEY = "mft_dismissed_v1"; /* 세션(앱 실행) 동안만 닫힘 — 다음 실행에서 다시 보임 */

  /* 새 문장은 { t: "문장", act: "동작키(선택)" } 형태로 여기에 추가 */
  var MAP_FEATURE_TIPS = [
    { t: "지도를 꾹 누르면 그 자리에 핀 저장 창이 열려요", act: "pinSave" },
    { t: "지도 위 작은 핀을 누르면 이름과 메모를 보고 삭제해요" },
    { t: "제보를 누르면 사고·도로 위험을 지금 위치에 알려요", act: "safety" },
    { t: "지도 아래 오류 버튼으로 불편한 점을 한 번에 보내요", act: "error" },
    { t: "메뉴의 핀업을 끄면 저장한 핀이 지도에서 숨겨져요", act: "menu" },
    { t: "현황판 오른쪽 화살표를 누르면 한 줄로 접거나 펼쳐요", act: "ioFold" },
    { t: "과속 버튼을 길게 누르면 과속 카메라 세부 옵션이 열려요" },
    { t: "핀업을 길게 누르면 지도에 놓을 곳을 고르는 핀 놓기 모드가 열려요" },
    { t: "과속 버튼을 한 번 누르면 과속 카메라 핀을 끄거나 켜요" },
    { t: "콜맵 옆 작은 글씨를 누르면 배민·쿠팡 주문량만 골라요" },
    { t: "WC 버튼을 누르면 화장실 핀과 + 화장실 제보가 나타나요" },
    { t: "주유·WC·과속 버튼을 길게 누르면 세부 옵션이 열려요" },
    { t: "지도를 두 손가락으로 벌리면 확대, 오므리면 축소돼요" },
    { t: "지도 오른쪽 [맞춤]을 누르면 전체 라이더 위치에 다시 맞춰요" },
    { t: "지도 [메뉴]는 10초 동안 조작하지 않으면 스스로 접혀요" },
    { t: "지도 오른쪽 랭킹을 누르면 이번 주 라이더 순위를 봐요", act: "rank" },
    { t: "내비를 누르면 카카오내비·티맵·네이버지도를 골라요" },
    { t: "날씨 칩을 누르면 시간대별 날씨와 강수 예보가 펼쳐져요", act: "weather" },
    { t: "현황판의 날짜·운행 줄을 누르면 오늘 운행 장부가 열려요" },
    { t: "운행 시작을 누르면 주행 거리와 정산이 자동으로 기록돼요" },
    { t: "배달앱 알림 읽기를 켜면 배민·쿠팡을 자동으로 알아채요" },
    { t: "설정에서 글씨 크기를 소·중·대로 바꿀 수 있어요" },
    { t: "메뉴 버튼의 숫자는 지금 켜져 있는 지도 레이어 개수예요" },
    { t: "지도 빈 곳을 톡 누르면 열려 있던 창이 닫혀요" }
  ];

  var idx = 0;
  var timer = null;
  var switching = false;
  var observer = null;
  var userPaused = false;
  var dismissed = false;
  try { dismissed = sessionStorage.getItem(MFT_DISMISS_KEY) === "1"; } catch (e) {}

  function rootEl() { return document.getElementById("map-feature-tips"); }
  function isDismissed() { return dismissed; }
  function dismiss() {
    dismissed = true;
    try { sessionStorage.setItem(MFT_DISMISS_KEY, "1"); } catch (e) {}
    pauseByUser();
    var r = rootEl(); if (r) { r.classList.add("mft-off"); r.dataset.dismissed = "1"; }
    return true;
  }
  function restoreDismiss() { dismissed = false; try { sessionStorage.removeItem(MFT_DISMISS_KEY); } catch (e) {} var r = rootEl(); if (r) { r.classList.remove("mft-off"); r.dataset.dismissed = ""; } sync(); return true; }
  function textEl() { return document.getElementById("mft-text"); }
  function pillEl() { return document.getElementById("mft-pill"); }

  function isMapVisible() {
    try {
      var sm = document.getElementById("screen-map");
      if (!sm) return false;
      if (!sm.classList.contains("active")) return false;
      if (sm.offsetParent === null && sm.getClientRects().length === 0) return false;
      return true;
    } catch (e) { return false; }
  }

  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch (e) { return false; }
  }

  function applyTip(i, animate) {
    if (dismissed) return;
    var el = textEl();
    var root = rootEl();
    var pill = pillEl();
    var tip = MAP_FEATURE_TIPS[i];
    if (!el || !root || !pill || !tip) return;
    pill.dataset.act = tip.act || "";
    root.dataset.tipIdx = String(i);
    if (!animate) {
      el.classList.remove("mft-out", "mft-pre");
      el.textContent = tip.t;
      return;
    }
    if (switching) return;
    switching = true;
    el.classList.add("mft-out");
    setTimeout(function () {
      el.classList.add("mft-pre");
      el.classList.remove("mft-out");
      el.textContent = tip.t;
      void el.offsetWidth;
      el.classList.remove("mft-pre");
      setTimeout(function () { switching = false; }, FADE_MS + 20);
    }, FADE_MS);
  }

  function next() {
    idx = (idx + 1) % MAP_FEATURE_TIPS.length;
    applyTip(idx, true);
    return idx;
  }

  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
    try { var r = rootEl(); if (r) r.dataset.rotating = "0"; } catch (e) {}
  }

  function startTimer() {
    if (timer) return;
    if (dismissed || userPaused) return;
    timer = setInterval(function () {
      if (dismissed || userPaused) { stopTimer(); return; }
      if (!isMapVisible() || document.visibilityState === "hidden" || reducedMotion()) { stopTimer(); return; }
      next();
    }, TIP_INTERVAL_MS);
    try { var r = rootEl(); if (r) r.dataset.rotating = "1"; } catch (e) {}
  }
  /* v4.3.119 #79632 — 손가락/포인터로 누르고 있는 동안 롤링 일시정지 · 떼면 8초 처음부터 */
  function pauseByUser() {
    userPaused = true;
    if (timer) { clearInterval(timer); timer = null; }
    try { var r = rootEl(); if (r) r.dataset.rotating = "0"; } catch (e) {}
  }
  function resumeByUser() {
    if (!userPaused) return;
    userPaused = false;
    sync();
  }

  function sync() {
    var root = rootEl();
    if (!root) return;
    var visible = isMapVisible();
    root.classList.toggle("mft-off", !visible || dismissed);
    root.dataset.screenActive = visible ? "1" : "0";
    root.dataset.dismissed = dismissed ? "1" : "";
    if (dismissed || userPaused) { stopTimer(); return; }
    if (visible && document.visibilityState !== "hidden" && !reducedMotion()) startTimer();
    else stopTimer();
  }

  function fireAction(act) {
    if (!act) return;
    try {
      if (act === "pinSave") {
        var a = window.__rider && window.__rider.actions;
        if (a && typeof a.openPinSaveSheet === "function") a.openPinSaveSheet();
        return;
      }
      var map = {
        safety: "#fab-safety",
        error: "#map-log-btn",
        menu: "#fab-menu-toggle",
        ioFold: "#map-io-fold",
        rank: "#map-rank-btn",
        weather: "#map-weather"
      };
      var sel = map[act];
      if (!sel) return;
      var btn = document.querySelector(sel);
      if (btn && !btn.classList.contains("hidden")) btn.click();
    } catch (e) {}
  }

  function bind() {
    var root = rootEl();
    if (root && !root.dataset.mftCloseBound) {
      root.dataset.mftCloseBound = "1";
      root.addEventListener("click", function (e) {
        var c = e.target && e.target.closest ? e.target.closest("#mft-close") : null;
        if (!c) return;
        e.preventDefault(); e.stopPropagation();
        try { if (window.__rider && window.__rider.actions && window.__rider.actions.sfx) window.__rider.actions.sfx("cancel"); } catch (err) {}
        dismiss();
      }, true);
      root.addEventListener("pointerdown", function (e) {
        if (e.target && e.target.closest && e.target.closest("#mft-close")) return;
        pauseByUser();
      }, true);
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
        root.addEventListener(ev, function () { resumeByUser(); }, true);
      });
    }
    var pill = pillEl();
    if (pill && !pill.dataset.mftBound) {
      pill.dataset.mftBound = "1";
      pill.addEventListener("click", function (e) {
        e.preventDefault();
        try { if (window.sfx) window.sfx("tick"); } catch (err) {}
        fireAction(pill.dataset.act || "");
      });
    }
    var el = textEl();
    if (el && !el.dataset.mftInit) {
      el.dataset.mftInit = "1";
      applyTip(idx, false);
    }
    if (!observer && typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(function () { sync(); });
      var app = document.getElementById("app");
      var sm = document.getElementById("screen-map");
      if (app) observer.observe(app, { attributes: true, attributeFilter: ["data-screen", "class"] });
      if (sm) observer.observe(sm, { attributes: true, attributeFilter: ["class"] });
      var screens = document.getElementById("screens");
      if (screens) observer.observe(screens, { attributes: true, subtree: true, attributeFilter: ["class"] });
    }
    if (!window.__mftVisBound) {
      window.__mftVisBound = true;
      document.addEventListener("visibilitychange", sync);
      try {
        var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        if (mq && mq.addEventListener) mq.addEventListener("change", sync);
      } catch (e) {}
    }
    sync();
  }

  window.MAP_FEATURE_TIPS = MAP_FEATURE_TIPS;
  window.MapFeatureTips = {
    tips: MAP_FEATURE_TIPS,
    intervalMs: TIP_INTERVAL_MS,
    fadeMs: FADE_MS,
    dismiss: dismiss,
    restoreDismiss: restoreDismiss,
    isDismissed: isDismissed,
    isUserPaused: function () { return userPaused; },
    _pauseByUser: pauseByUser,
    _resumeByUser: resumeByUser,
    next: next,
    show: function (i, animate) {
      var n = MAP_FEATURE_TIPS.length;
      idx = ((Number(i) || 0) % n + n) % n;
      applyTip(idx, !!animate);
      return idx;
    },
    sync: sync,
    getIndex: function () { return idx; },
    isRotating: function () { return !!timer; },
    fireAction: fireAction
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
  /* app.js 모듈이 화면을 그린 뒤 한 번 더 맞춘다 */
  window.addEventListener("load", function () { try { bind(); } catch (e) {} });
  document.addEventListener("rider:equipped-changed", function () {});
})();
