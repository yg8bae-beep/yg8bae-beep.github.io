/* ════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.120 — map_layout_v43120.js
 *   #81924 (실기기 확인): 롤링팁(×)을 닫아도 빈 공간이 남아 [제보]·[메뉴]·[! 오류] 레일과
 *     우측 [퀘스트 0/3] 이 현황판 아래로 당겨지지 않고 떠 있던 문제.
 *     → 하드코딩 오프셋(33/42px) 대신 "지금 보이는 상단 요소(현황판 + 롤링팁)의 하단 실측값 + 10px" 으로
 *       좌측 레일(#map-mid padding-top / --rail-shift)과 우측 퀘스트 배지(--qr-top)를 계산한다.
 *     → 현황판 펼침/1줄 접힘(#map-io-fold), 롤링팁 열림/닫힘(#mft-close), 날씨/배너 등 열림 상태를
 *       ResizeObserver + MutationObserver + 클릭 + 400ms 안전 점검으로 따라간다.
 *   #81938 (사용자 요청): 1열 [메뉴](#map-fabs) 버튼을 한글 가나다순(localeCompare 'ko')으로 정렬하고
 *     설정(#fab-mapopts)만 맨 밑( sticky [닫기] 바 바로 위 )에 고정. 숨김 버튼은 표시 상태를 그대로 유지.
 * ════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__MXM_MAP_LAYOUT_120) return;
  window.__MXM_MAP_LAYOUT_120 = true;

  var SNAP_GAP = 10; /* 상단 요소 하단 → 레일 첫 버튼 상단 간격(px) */
  var TOP_IDS = ["map-top", "map-feature-tips", "cam-big-alert", "map-cam-sign", "map-track-chip", "center-rec", "call-verdict"];
  var PIN_LAST_ID = "fab-mapopts"; /* 설정(기어) — 맨 밑 고정 */

  function $(id) { return document.getElementById(id); }

  function isVisible(el) {
    if (!el) return false;
    var cs;
    try { cs = getComputedStyle(el); } catch (e) { return false; }
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    if (parseFloat(cs.opacity || "1") < 0.05) return false;
    var r = el.getBoundingClientRect();
    return r.height > 0.5 && r.width > 0.5;
  }

  /* ── #81924: 레일·퀘스트 배지 스냅 ─────────────────────────────────────── */
  function snap() {
    var sm = $("screen-map"), ui = $("map-ui"), mid = $("map-mid");
    if (!sm || !ui || !mid || !sm.classList.contains("active")) return;
    var mr = mid.getBoundingClientRect(), ur = ui.getBoundingClientRect();
    if (mr.height < 1 || ur.height < 1) return;

    /* 지금 보이는 상단 요소의 가장 아래 실측값 (없으면 #map-mid 시작 기준) */
    var bottom = null;
    for (var i = 0; i < TOP_IDS.length; i++) {
      var el = $(TOP_IDS[i]);
      if (!isVisible(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.height > 0.5 && r.bottom <= mr.bottom + 1 && r.top < mr.bottom) {
        if (bottom === null || r.bottom > bottom) bottom = r.bottom;
      }
    }
    if (bottom === null) bottom = mr.top;
    var target = bottom + SNAP_GAP; /* 원하는 레일 첫 버튼 top (viewport y) */
    var d = target - mr.top;
    var pad = d > 0 ? d : 0;
    var shift = d < 0 ? d : 0; /* #map-mid 시작(간격 12px)보다 2px 위일 때만 음수 */
    var padS = pad.toFixed(2) + "px", shiftS = shift.toFixed(2) + "px";
    if (sm.style.getPropertyValue("--rail-pad") !== padS) sm.style.setProperty("--rail-pad", padS);
    if (sm.style.getPropertyValue("--rail-shift") !== shiftS) sm.style.setProperty("--rail-shift", shiftS);

    /* 우측 [퀘스트] 배지 (#qr-hud 는 #map-ui 기준 absolute) */
    if (ui.classList.contains("ml120")) {
      var qt = (target - ur.top).toFixed(2) + "px";
      if (ui.style.getPropertyValue("--qr-top") !== qt) ui.style.setProperty("--qr-top", qt);
    }
    /* [! 오류] 는 [메뉴] 실측값을 복사해 다시 배치 */
    try {
      if (window.__MR_BETA_REPORT && typeof window.__MR_BETA_REPORT.reposition === "function") {
        window.__MR_BETA_REPORT.reposition();
      }
    } catch (e) {}
  }

  /* ── #81938: 1열 메뉴 가나다순 + 설정 맨 밑 고정 ──────────────────────── */
  function menuLabel(btn) {
    var l = btn.querySelector(".mc-lbl");
    var t = l ? (l.textContent || "") : "";
    if (!t) t = btn.getAttribute("aria-label") || btn.id || "";
    return t.trim();
  }

  function sortMenu() {
    var host = $("map-fabs");
    if (!host) return;
    var toggle = $("fab-menu-toggle");
    if (!toggle || toggle.parentNode !== host) return;
    var btns = [];
    for (var i = 0; i < host.children.length; i++) {
      var el = host.children[i];
      if (el.tagName === "BUTTON" && el.classList.contains("map-ctl") && el !== toggle) btns.push(el);
    }
    if (btns.length < 2) return;
    var pinned = [], rest = [];
    for (var j = 0; j < btns.length; j++) {
      if (btns[j].id === PIN_LAST_ID) pinned.push(btns[j]); else rest.push(btns[j]);
    }
    rest.sort(function (a, b) {
      var c = menuLabel(a).localeCompare(menuLabel(b), "ko");
      if (c !== 0) return c;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    var want = rest.concat(pinned);
    var same = want.length === btns.length;
    if (same) {
      for (var k = 0; k < want.length; k++) {
        if (want[k] !== btns[k]) { same = false; break; }
      }
    }
    if (!same) {
      for (var m = 0; m < want.length; m++) host.insertBefore(want[m], toggle);
    }
    /* 보이는 행 수(설정 + 닫기 포함) → 펨침 목록 max-height (겹침 0) — 펨침 상태에서만 실측 */
    if (host.classList.contains("open")) {
      var rows = 1; /* toggle */
      for (var n = 0; n < want.length; n++) {
        var cs = getComputedStyle(want[n]);
        if (cs.display !== "none" && cs.visibility !== "hidden" && want[n].getBoundingClientRect().height > 1) rows++;
      }
      var hr = host.getBoundingClientRect(), mr2 = ($("map-mid") || host).getBoundingClientRect();
      var room = Math.floor(mr2.bottom - hr.top);
      var wantH = rows * 40 + 2;
      var maxH = room > 40 ? Math.min(wantH, room) : wantH;
      var maxS = maxH + "px";
      if (host.getAttribute("data-ml120-rows") !== String(rows) || host.style.getPropertyValue("--ml120-max") !== maxS) {
        host.setAttribute("data-ml120-rows", String(rows));
        host.style.setProperty("--ml120-rows", String(rows));
        host.style.setProperty("--ml120-max", maxS);
      }
    }
  }

  function runAll() { sortMenu(); snap(); }

  function init() {
    var ui = $("map-ui");
    if (ui) ui.classList.add("ml120");
    var host = $("map-fabs");
    if (host) host.setAttribute("data-ml120-order", "1");
    runAll();

    /* 크기 변화 — 현황판 펼침/접힘, 롤링팁 표시/숨김, 회전 */
    try {
      if (typeof ResizeObserver !== "undefined") {
        var ro = new ResizeObserver(function () { snap(); });
        ["map-top", "map-iocard", "map-feature-tips", "map-mid", "map-quick-left"].forEach(function (id) {
          var el = $(id);
          if (el) ro.observe(el);
        });
      }
    } catch (e) {}

    /* 상태 변화 — class/style/텍스트(DOM) */
    try {
      if (typeof MutationObserver !== "undefined") {
        var mo = new MutationObserver(function () { runAll(); });
        var sm = $("screen-map");
        if (sm) mo.observe(sm, { attributes: true, attributeFilter: ["class"] });
        var top = $("map-top");
        if (top) mo.observe(top, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
        var tips = $("map-feature-tips");
        if (tips) mo.observe(tips, { attributes: true, attributeFilter: ["class", "style"] });
        var fabs = $("map-fabs");
        if (fabs) mo.observe(fabs, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true, characterData: true });
      }
    } catch (e) {}

    /* 클릭 직후 레이아웃 반영을 기다려 다시 스냅 */
    document.addEventListener("click", function (e) {
      try {
        var t = e.target && e.target.closest ? e.target.closest("#mft-close,#map-io-fold,#fab-menu-toggle,#fab-mapopts,#fab-energy,header button") : null;
        if (t) { setTimeout(runAll, 0); setTimeout(runAll, 80); setTimeout(runAll, 260); }
      } catch (e2) {}
    }, true);
    window.addEventListener("resize", runAll);
    window.addEventListener("orientationchange", function () { setTimeout(runAll, 80); });
    setTimeout(runAll, 300);
    setTimeout(runAll, 1200);
    setInterval(runAll, 400); /* 안전 점검 — 다른 모듈이 인라인 top 을 다시 써도 따라간다 */
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(init, 0); });
  } else {
    setTimeout(init, 0);
  }
})();
