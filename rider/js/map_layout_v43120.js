

(function () {
  "use strict";
  if (window.__MXM_MAP_LAYOUT_120) return;
  window.__MXM_MAP_LAYOUT_120 = true;

  var SNAP_GAP = 6;  /* v4.3.124: 10 → 6 (롤링팁을 현황판에 밀착) */
  var TOP_IDS = ["map-top", "map-feature-tips", "cam-big-alert", "map-cam-sign", "map-track-chip", "center-rec", "call-verdict"];
  var PIN_LAST_ID = "fab-mapopts";  
  var PIN_FIRST_IDS = ["mch-menu-admin"];  /* v4.3.124: 관리자 도구는 서랍 맨 위 고정 · v4.3.139: 로그 분석기 행 제거(! 오류 단일화) */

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

   
  function snap() {
    var sm = $("screen-map"), ui = $("map-ui"), mid = $("map-mid");
    if (!sm || !ui || !mid || !sm.classList.contains("active")) return;
    var mr = mid.getBoundingClientRect(), ur = ui.getBoundingClientRect();
    if (mr.height < 1 || ur.height < 1) return;

     
    var bottom = null;
    for (var i = 0; i < TOP_IDS.length; i++) {
      var el = $(TOP_IDS[i]);
      /* v4.3.124: level 0 "근처 후방 카메라 N대" 알약(.near)은 레일 기준(top)에서 제외 — quest 칩 아래 배치로 인한 피드백 루프 0 */
      if (el && el.id === "map-cam-sign" && el.classList.contains("near")) continue;
      if (!isVisible(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.height > 0.5 && r.bottom <= mr.bottom + 1 && r.top < mr.bottom) {
        if (bottom === null || r.bottom > bottom) bottom = r.bottom;
      }
    }
    if (bottom === null) bottom = mr.top;
    var target = bottom + SNAP_GAP;  
    var d = target - mr.top;
    var pad = d > 0 ? d : 0;
    var shift = d < 0 ? d : 0;  
    var padS = pad.toFixed(2) + "px", shiftS = shift.toFixed(2) + "px";
    if (sm.style.getPropertyValue("--rail-pad") !== padS) sm.style.setProperty("--rail-pad", padS);
    if (sm.style.getPropertyValue("--rail-shift") !== shiftS) sm.style.setProperty("--rail-shift", shiftS);

     
    if (ui.classList.contains("ml120")) {
      var qt = (target - ur.top).toFixed(2) + "px";
      if (ui.style.getPropertyValue("--qr-top") !== qt) ui.style.setProperty("--qr-top", qt);
    }
    /* v4.3.124: 레일이 움직이면 level 0 과속카메라 알약도 quest 칩 아래로 재정렬 */
    try { if (typeof window.__MXM_CAM_NEAR_POS === "function") window.__MXM_CAM_NEAR_POS(); } catch (e_np) {}
     
    try {
      if (window.__MR_BETA_REPORT && typeof window.__MR_BETA_REPORT.reposition === "function") {
        window.__MR_BETA_REPORT.reposition();
      }
    } catch (e) {}
  }

   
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
    var pinned = [], first = [], rest = [];
    for (var j = 0; j < btns.length; j++) {
      if (btns[j].id === PIN_LAST_ID) pinned.push(btns[j]);
      else if (PIN_FIRST_IDS.indexOf(btns[j].id) >= 0) first.push(btns[j]);
      else rest.push(btns[j]);
    }
    first.sort(function (a, b) { return PIN_FIRST_IDS.indexOf(a.id) - PIN_FIRST_IDS.indexOf(b.id); });
    rest.sort(function (a, b) {
      var c = menuLabel(a).localeCompare(menuLabel(b), "ko");
      if (c !== 0) return c;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    var want = first.concat(rest).concat(pinned);
    var same = want.length === btns.length;
    if (same) {
      for (var k = 0; k < want.length; k++) {
        if (want[k] !== btns[k]) { same = false; break; }
      }
    }
    if (!same) {
      for (var m = 0; m < want.length; m++) host.insertBefore(want[m], toggle);
    }
     
    if (host.classList.contains("open")) {
      var rows = 1;  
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

     
    try {
      if (typeof ResizeObserver !== "undefined") {
        var ro = new ResizeObserver(function () { snap(); });
        ["map-top", "map-iocard", "map-feature-tips", "map-mid", "map-quick-left"].forEach(function (id) {
          var el = $(id);
          if (el) ro.observe(el);
        });
      }
    } catch (e) {}

     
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
    setInterval(runAll, 1000);  /* v4.3.124: 400ms → 1000ms (ResizeObserver·MutationObserver·클릭이 즉시 runAll) */
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(init, 0); });
  } else {
    setTimeout(init, 0);
  }
})();
