/* ═══════════════════════════════════════════════════════════════════════════
   v4.3.127 (v43127) · 2팀 — 전 화면 UI/UX P0·P1 디버깅 패치 (단일 추가 JS)
   1) 토스트 안전 위치: 지도 화면에서 내비/맞춤·채팅바·서랍·현황판과 겹치지 않는
      중앙 안전 영역(위/아래 후보 중 충돌 0인 첫 자리)으로 이동. 360 140% 포함.
   2) 글씨 하한 12px 스윕(360×640 큰글씨 140%): 12px 미만 글자를 12px 로 올린다.
      ※ 현황판(#map-top/#map-iocard)은 1팀 담당이라 건드리지 않는다.
   3) 동네 카테고리 칩 가로 스크롤: 페이드 클래스 + [›] 스크롤 힌트 버튼(44px).
   4) 설정 화면에 '과속카메라 · 단속 알림' 카드 주입 → 기존 과속 설정 시트
      (openSafetyAlertSheet) 그대로 열기 + 지도 카메라 핀 4단 선택.
   5) 커뮤니티 일반 모드: 3단 헤더 오른쪽에 [검색] 토글 버튼 주입(43px→44px).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__v43127UiFixes) return;
  var API = { version: "4.3.127", team: 2, placed: 0, fontFixed: 0, chips: 0 };
  window.__v43127UiFixes = API;

  function $(s, r) { try { return (r || document).querySelector(s); } catch (e) { return null; } }
  function $$(s, r) { try { return Array.prototype.slice.call((r || document).querySelectorAll(s)); } catch (e) { return []; } }
  function actions() { try { return (window.__rider && window.__rider.actions) || null; } catch (e) { return null; } }
  function toastFn(msg, type) {
    try {
      if (window.__rider && typeof window.__rider.toast === "function") { window.__rider.toast(msg, type || "ok"); return; }
      var a = actions();
      if (a && typeof a.toast === "function") a.toast(msg, type || "ok");
    } catch (e) {}
  }
  function visible(el) {
    if (!el || !el.isConnected) return false;
    try {
      var c = getComputedStyle(el);
      if (c.display === "none" || c.visibility === "hidden" || parseFloat(c.opacity) === 0) return false;
    } catch (e) {}
    var r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
  }
  function rect(el) {
    if (!el || !visible(el)) return null;
    var r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
  }
  function overlapArea(a, b) {
    var w = Math.min(a.r, b.r) - Math.max(a.x, b.x);
    var h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
    return (w > 0 && h > 0) ? w * h : 0;
  }
  function inflate(r, d) { return r ? { x: r.x - d, y: r.y - d, r: r.r + d, b: r.b + d, w: r.w + 2 * d, h: r.h + 2 * d } : null; }
  function isMapScreen() {
    var app = document.getElementById("app");
    return !!(app && app.dataset && app.dataset.screen === "map");
  }

  /* ═════════════════ 1) 토스트 안전 위치 (지도 화면) ═════════════════ */
  var TOAST_AVOID_IDS = ["#tour-navi-hub", "#map-fit-chip", "#map-rank-btn", "#map-chat-hud", "#tabbar", "#topbar",
    "#fab-menu-toggle", "#fab-safety", "#map-shop-hub", "#map-media-fab", "#map-iocard", "#map-top", "#map-quick-left",
    "#qr-chip-btn", "#map-cam-sign", "#call-verdict", "#map-log-btn"];

  function avatarAvoidBox() {
    var me = $("#screen-map .leaflet-marker-icon.mk-rider-me");
    if (!me) return null;
    /* v4.3.132: .mk-rider-me 는 0×0 divIcon 앵커라 rect(me) 가 늘 null → 아바타 회피가 빠져 토스트가 아바타 위에 겹쳤다.
       camera_alert_map 의 avatarRect(실제 아바타 레이어 합)를 우선 사용하고, 없으면 자식 합집합으로 잰다. */
    var mr = null;
    try { var ar = (window.__CAMMAP115 && typeof window.__CAMMAP115.avatarRect === "function") ? window.__CAMMAP115.avatarRect() : null;
          if (ar && ar.right > ar.left && ar.bottom > ar.top) mr = { x: ar.left, y: ar.top, r: ar.right, b: ar.bottom, w: ar.right - ar.left, h: ar.bottom - ar.top }; } catch (e0) {}
    if (!mr) { try { var kids = me.querySelectorAll(".mk-ava, .mk.mk-me, .mk-me-pulse, .avatar-nameplate-layer, .mk-talk, .mk-me-help");
        var ux1 = 1e9, uy1 = 1e9, ux2 = -1e9, uy2 = -1e9;
        for (var ki = 0; ki < kids.length; ki++) { var kr = kids[ki].getBoundingClientRect(); if (kr.width >= 4 && kr.height >= 4) { ux1 = Math.min(ux1, kr.left); uy1 = Math.min(uy1, kr.top); ux2 = Math.max(ux2, kr.right); uy2 = Math.max(uy2, kr.bottom); } }
        if (ux2 > ux1 && uy2 > uy1) mr = { x: ux1, y: uy1, r: ux2, b: uy2, w: ux2 - ux1, h: uy2 - uy1 };
      } catch (e1) {} }
    if (!mr) mr = rect(me);
    return mr ? inflate(mr, 8) : null;
  }
  function collectAvoid(drawer) {
    var out = [];
    for (var i = 0; i < TOAST_AVOID_IDS.length; i++) {
      var el = $(TOAST_AVOID_IDS[i]);
      var r = rect(el);
      if (r) out.push({ sel: TOAST_AVOID_IDS[i], x: r.x, y: r.y, r: r.r, b: r.b });
    }
    if (drawer && drawer.classList.contains("open")) {
      var dr = rect(drawer);
      if (dr) out.push({ sel: "#map-fabs.open", x: dr.x, y: dr.y, r: dr.r, b: dr.b });
    }
    var avb = avatarAvoidBox();
    if (avb) out.push({ sel: "mk-rider-me", x: avb.x, y: avb.y, r: avb.r, b: avb.b });
    return out;
  }
  function setImp(el, prop, val) { try { el.style.setProperty(prop, val, "important"); } catch (e) {} }

  function placeToast() {
    var root = document.getElementById("toast-root");
    if (!root) return null;
    var toast = root.querySelector(".toast");
    if (!toast) { if (root.dataset.t2pos) { try { root.removeAttribute("data-t2pos"); } catch (e) {} } return null; }
    if (!isMapScreen()) {
      /* 지도 밖: 기존 CSS(하단 중앙·탭바 위) 그대로 — 이전에 넣은 인라인만 되돌린다 */
      if (root.dataset.t2pos) {
        ["left", "top", "bottom", "right", "transform", "width", "max-width", "height"].forEach(function (p) { try { root.style.removeProperty(p); } catch (e) {} });
        try { toast.style.removeProperty("max-width"); toast.style.removeProperty("width"); } catch (e) {}
        try { delete root.dataset.t2pos; } catch (e) {}
      }
      return null;
    }
    var vw = window.innerWidth, vh = window.innerHeight;
    var drawer = document.getElementById("map-fabs");
    var openDrawer = !!(drawer && drawer.classList.contains("open"));
    var M = 10;
    var areaLeft = M, areaRight = vw - M;
    /* 왼쪽 레일(제보·샵·메뉴·오류)은 지도 세로 중앙에 고정 — 토스트 가로 영역에서 비켜 둔다 */
    var leftRail = 0;
    ["#map-quick-left", "#fab-safety", "#map-shop-hub", "#fab-menu-toggle", "#map-media-fab", "#map-log-btn"].forEach(function (s) {
      var r = rect($(s)); if (r) leftRail = Math.max(leftRail, r.r);
    });
    if (leftRail > 0) areaLeft = Math.max(areaLeft, Math.min(leftRail + 8, vw * 0.42));
    if (openDrawer) { var dr = drawer.getBoundingClientRect(); if (dr.width > 1) areaLeft = Math.max(areaLeft, Math.min(dr.right + 8, vw * 0.45)); }
    var areaW = Math.max(120, areaRight - areaLeft);
    var maxW = Math.min(340, areaW);

    /* v4.3.133 (교차검수): 부팅 모달(포춘·개발자 공지·공지) 열림 중에는 토스트를 모달 아래 z-index·화면 맨 아래로 —
     *  #fc-crack-btn 같은 모달 버튼을 토스트가 정면으로 가리던 문제 차단. */
    var _modalOpen = false; try { _modalOpen = !!document.querySelector("#fortune-modal, #dev-note-modal, #notice-modal"); } catch (e) { }
    /* 기본 골격(스타일시트 !important 를 인라인 !important 로 덮는다) */
    setImp(root, "position", "fixed");
    setImp(root, "display", "flex");
    setImp(root, "flex-direction", "column");
    setImp(root, "align-items", "center");
    setImp(root, "gap", "4px");
    setImp(root, "pointer-events", "none");
    setImp(root, "z-index", _modalOpen ? "4400" : "7100");
    setImp(root, "padding", "0");
    setImp(root, "margin", "0");
    setImp(root, "right", "auto");
    setImp(root, "bottom", "auto");
    setImp(root, "transform", "none");
    setImp(root, "height", "auto");
    setImp(root, "width", "auto");
    setImp(root, "max-width", maxW + "px");
    setImp(toast, "max-width", maxW + "px");
    setImp(toast, "width", "auto");

    /* 자연 크기 측정(레이아웃 크기 — transform 애니메이션 영향 없음) */
    setImp(root, "left", "0px");
    setImp(root, "top", "0px");
    var w = Math.min(Math.max(40, toast.offsetWidth || 120), maxW);
    var h = Math.max(24, toast.offsetHeight || 36);

    var left = Math.round((areaLeft + areaRight) / 2 - w / 2);
    left = Math.max(areaLeft, Math.min(left, areaRight - w));

    /* 아래쪽 고정 스택(내비·맞춤·채팅바·탭바)의 가장 위 */
    var stackTop = vh;
    ["#tour-navi-hub", "#map-fit-chip", "#map-rank-btn", "#map-chat-hud", "#tabbar"].forEach(function (s) {
      var r = rect($(s)); if (r) stackTop = Math.min(stackTop, r.y);
    });
    var dashBottom = 0;
    ["#map-iocard", "#map-top"].forEach(function (s) { var r = rect($(s)); if (r) dashBottom = Math.max(dashBottom, r.b); });
    var tb = rect($("#topbar")); if (tb) dashBottom = Math.max(dashBottom, tb.b);

    var cands = [];
    if (_modalOpen) {
      cands.push({ mode: "modal-bottom", top: vh - h - 26 });
    } else {
      if (stackTop < vh) cands.push({ mode: "above-stack", top: stackTop - 10 - h });
      if (stackTop < vh && dashBottom > 0) cands.push({ mode: "mid-free", top: (dashBottom + stackTop) / 2 - h / 2 });
      cands.push({ mode: "under-dash", top: dashBottom + 10 });
      var avb2 = avatarAvoidBox();
      if (avb2) { cands.push({ mode: "above-avatar", top: avb2.y - 10 - h }); cands.push({ mode: "below-avatar", top: avb2.b + 10 }); }
      cands.push({ mode: "center", top: (vh - h) / 2 });
      cands.push({ mode: "bottom", top: vh - h - 12 });
    }

    var avoid = collectAvoid(drawer);
    var best = null, bestScore = Infinity;
    for (var i = 0; i < cands.length; i++) {
      if (!isFinite(cands[i].top)) continue;
      var top = Math.round(Math.max(M, Math.min(cands[i].top, vh - h - M)));
      var box = { x: left, y: top, r: left + w, b: top + h };
      var score = 0, hit = [];
      for (var j = 0; j < avoid.length; j++) {
        var a = avoid[j];
        var oa = overlapArea(box, { x: a.x - 2, y: a.y - 2, r: a.r + 2, b: a.b + 2 });
        if (oa > 0) { score += oa; hit.push(a.sel); }
      }
      if (score < bestScore) { bestScore = score; best = { mode: cands[i].mode, top: top, hit: hit }; }
      if (score === 0) break;
    }
    setImp(root, "left", left + "px");
    if (!best) { best = { mode: "fallback", top: Math.round(vh - h - 86), hit: [] }; bestScore = -1; }
    setImp(root, "top", best.top + "px");
    try { root.dataset.t2pos = best.mode; root.dataset.t2hit = best.hit.join(","); } catch (e) {}
    API.placed += 1;
    API.last = { left: left, top: best.top, w: w, h: h, mode: best.mode, hit: best.hit, score: bestScore };
    return API.last;
  }
  API.placeToast = placeToast;

  /* ═════════════════ 2) 글씨 하한 12px (360×640 큰글씨 140%) ═════════════════ */
  var SKIP_SEL = "#map-iocard, #map-top, .leaflet-container, .sr-only, script, style, svg, noscript";
  function fontFloor() {
    try {
      var rootFs = parseFloat(getComputedStyle(document.documentElement).fontSize) || 17;
      if (rootFs / 17 < 1.35) return; /* 140% 조건에서만 */
      var roots = [document.getElementById("app"), document.getElementById("modal-root"), document.getElementById("toast-root")];
      for (var k = 0; k < roots.length; k++) {
        var rt = roots[k]; if (!rt) continue;
        var all = rt.querySelectorAll("*");
        for (var i = 0; i < all.length; i++) {
          var el = all[i];
          if (el.children && el.children.length > 0) continue; /* 글자를 가진 말단만 */
          if (el.dataset && el.dataset.t2ff === "1") continue;
          if (el.closest && el.closest(SKIP_SEL)) continue;
          var t = el.textContent;
          if (!t || !t.trim()) continue;
          var cs; try { cs = getComputedStyle(el); } catch (e) { continue; }
          if (cs.display === "none" || cs.visibility === "hidden") continue;
          var px = parseFloat(cs.fontSize);
          if (px > 0 && px < 11.95) {
            el.style.setProperty("font-size", "12px", "important");
            el.dataset.t2ff = "1";
            API.fontFixed += 1;
          }
        }
      }
    } catch (e) {}
  }
  API.fontFloor = fontFloor;

  /* ═════════════════ 3) 동네 칩 가로 스크롤 — 페이드 + 힌트 ═════════════════ */
  function updateChipScroll(w) {
    var max = w.scrollWidth - w.clientWidth;
    var x = w.scrollLeft;
    var atStart = x <= 2, atEnd = x >= max - 2;
    w.classList.toggle("t2-sc-start", atStart);
    w.classList.toggle("t2-sc-mid", !atStart && !atEnd);
    w.classList.toggle("t2-sc-end", atEnd);
    var host = w.parentElement;
    var btn = host ? host.querySelector(".t2-chip-scroll") : null;
    if (btn) btn.classList.toggle("is-end", atEnd);
    if (host) host.classList.toggle("t2-sc-host-on", !atEnd);
  }
  function enhanceChipScroll() {
    var screen = document.getElementById("screen-neighborhood");
    if (!screen) return;
    var wraps = $$(".hl-fcats-scroll, .hl-mkt-cats, .chip-wrap, .chip-scroll", screen);
    for (var i = 0; i < wraps.length; i++) {
      var w = wraps[i];
      if (w.closest && w.closest(".leaflet-container")) continue;
      var cs = getComputedStyle(w);
      var scrollable = /(auto|scroll)/.test(cs.overflowX) && w.scrollWidth > w.clientWidth + 2;
      if (!scrollable) {
        if (w.dataset.t2Scroll) { delete w.dataset.t2Scroll; w.classList.remove("t2-sc-start", "t2-sc-mid", "t2-sc-end"); }
        var oh = w.parentElement;
        if (oh) { oh.classList.remove("t2-sc-host-on"); var ob = oh.querySelector(".t2-chip-scroll"); if (ob) ob.classList.add("is-end"); }
        continue;
      }
      var host = w.parentElement;
      if (!host) continue;
      host.classList.add("t2-sc-host");
      if (!w.dataset.t2Scroll) {
        w.dataset.t2Scroll = "1";
        w.classList.add("t2-sc");
        API.chips += 1;
        (function (wrap) {
          wrap.addEventListener("scroll", function () { updateChipScroll(wrap); }, { passive: true });
        })(w);
      }
      if (!host.querySelector(".t2-chip-scroll")) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "t2-chip-scroll";
        b.setAttribute("aria-label", "카테고리 더 보기 — 옆으로 넘기기");
        b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
        (function (wrap) {
          b.addEventListener("click", function (ev) {
            try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
            wrap.scrollBy({ left: Math.round(wrap.clientWidth * 0.7), behavior: "smooth" });
            setTimeout(function () { updateChipScroll(wrap); }, 360);
          });
        })(w);
        host.appendChild(b);
      }
      updateChipScroll(w);
    }
  }
  API.enhanceChipScroll = enhanceChipScroll;

  /* ═════════════════ 4) 설정 — 과속카메라 진입 카드 ═════════════════ */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function camState() {
    var a = actions(), mode = "rear", pin = "all";
    try { if (a && typeof a.camAlertMode === "function") mode = a.camAlertMode(); } catch (e) {}
    try { if (a && typeof a.camPinMode === "function") pin = a.camPinMode(); } catch (e) {}
    var label = mode === "off" ? "꺼짐" : (a && typeof a.camAlertModeFullLabel === "function" ? a.camAlertModeFullLabel(mode) : "켜짐");
    var pinLabel = a && typeof a.camPinLabel === "function" ? a.camPinLabel(pin) : pin;
    return { mode: mode, label: label, pin: pin, pinLabel: pinLabel, on: mode !== "off" };
  }
  function camEntryHTML() {
    var st = camState();
    var pins = [["all", "전체"], ["rear", "후면만"], ["front", "전방만"], ["hidden", "숨김"]];
    var seg = pins.map(function (p) {
      var on = st.pin === p[0];
      return '<button type="button" data-cam-pin="' + p[0] + '" class="' + (on ? "on" : "") + '" aria-pressed="' + (on ? "true" : "false") + '">' + p[1] + '</button>';
    }).join("");
    return '<div class="card tight flat" id="st-cam-card" data-v43127-cam-entry style="margin-bottom:12px">' +
      '<div class="card-head" style="margin-bottom:6px"><h3>과속카메라 · 단속 알림</h3>' +
      '<span class="badge ' + (st.on ? "green" : "") + '" id="st-cam-badge">' + (st.on ? "알림 ON · " + esc(st.label) : "알림 꺼짐") + '</span></div>' +
      '<div class="hint">오토바이·전기는 기본이 <b>후면·공통 단속</b>이에요. 알림음·경고 시점·음량은 아래 설정에서 바꿔요.</div>' +
      '<div class="seg mini-seg" id="st-cam-pin-seg" role="group" aria-label="지도 과속카메라 핀 표시 (전체 · 후면만 · 전방만 · 숨김)" style="margin:8px 0 0">' + seg + '</div>' +
      '<div class="hint" id="st-cam-pin-hint" style="margin-top:4px">지도 카메라 핀: <b>' + esc(st.pinLabel) + '</b> (소리 알림과 따로)</div>' +
      '<button class="btn btn-primary btn-sm btn-block" type="button" id="st-cam-open" aria-label="과속카메라 · 안전운행 알림 설정 열기" style="margin-top:8px">과속카메라 설정 열기</button>' +
      '</div>';
  }
  function syncCamCard() {
    var card = document.getElementById("st-cam-card");
    if (!card) return;
    var st = camState();
    var badge = document.getElementById("st-cam-badge");
    if (badge) {
      badge.textContent = st.on ? "알림 ON · " + st.label : "알림 꺼짐";
      badge.classList.toggle("green", st.on);
    }
    $$("#st-cam-pin-seg [data-cam-pin]").forEach(function (b) {
      var on = b.dataset.camPin === st.pin;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var hint = document.getElementById("st-cam-pin-hint");
    if (hint) hint.innerHTML = "지도 카메라 핀: <b>" + esc(st.pinLabel) + "</b> (소리 알림과 따로)";
  }
  function injectCamCard() {
    var body = document.getElementById("settings-body");
    if (!body) return;
    var existing = document.getElementById("st-cam-card");
    if (existing) { if (existing.parentElement !== body) { /* 재렌더로 떨어진 경우 */ } syncCamCard(); return; }
    if (!body.querySelector("#st-fuel-card")) return; /* 설정 화면이 아직 안 그려짐 */
    var fuel = body.querySelector("#st-fuel-card");
    if (fuel && fuel.insertAdjacentHTML) fuel.insertAdjacentHTML("afterend", camEntryHTML());
    else body.insertAdjacentHTML("afterbegin", camEntryHTML());
    syncCamCard();
  }
  API.injectCamCard = injectCamCard;

  function onDocClick(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var open = t.closest("#st-cam-open");
    if (open) {
      try { ev.preventDefault(); } catch (e) {}
      var a = actions();
      try { if (a && typeof a.openSafetyAlertSheet === "function") { a.openSafetyAlertSheet(); return; } } catch (e) {}
      return;
    }
    var pin = t.closest("#st-cam-pin-seg [data-cam-pin]");
    if (pin) {
      try { ev.preventDefault(); } catch (e) {}
      var v = pin.dataset.camPin, A = actions();
      try { if (A && typeof A.setCamPinMode === "function") A.setCamPinMode(v); } catch (e) {}
      syncCamCard();
      var st = camState();
      toastFn("지도 카메라 핀: " + st.pinLabel, "ok");
      return;
    }
    var sb = t.closest("#t2-cc-search-btn");
    if (sb) {
      try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
      var host = document.getElementById("chat-community");
      if (!host) return;
      var on = !host.classList.contains("t2-search-open");
      host.classList.toggle("t2-search-open", on);
      sb.setAttribute("aria-expanded", on ? "true" : "false");
      sb.setAttribute("aria-label", on ? "채팅방 검색 닫기" : "채팅방 검색 열기");
      if (on) setTimeout(function () { var inp = document.getElementById("cc-search"); if (inp) { try { inp.focus(); } catch (e) {} } }, 60);
      return;
    }
    /* 다른 곳을 누르면 검색 열림 닫기? → 유지(입력 중 닫힘 방지). */
  }
  document.addEventListener("click", onDocClick, true);

  /* ═════════════════ 5) 커뮤니티 일반 모드 — 검색 토글 버튼 주입 ═════════════════ */
  function injectCommunitySearchBtn() {
    var row = $("#screen-chat .cc-sort-row.cc-tab-row");
    if (!row) return;
    if ($("#t2-cc-search-btn", row)) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "t2-cc-search-btn";
    b.className = "t2-cc-search-btn";
    b.setAttribute("aria-label", "채팅방 검색 열기");
    b.setAttribute("aria-expanded", "false");
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>';
    row.appendChild(b);
  }
  API.injectCommunitySearchBtn = injectCommunitySearchBtn;

  /* ═════════════════ 6) 스케줄러 ═════════════════ */
  var pending = false;
  var lastFont = 0, fontTimer = null;
  function runAll() {
    pending = false;
    try { injectCamCard(); } catch (e) {}
    try { injectCommunitySearchBtn(); } catch (e) {}
    try { placeToast(); } catch (e) {}
    try { if (document.getElementById("screen-neighborhood") && document.getElementById("screen-neighborhood").classList.contains("active")) enhanceChipScroll(); } catch (e) {}
    var now = Date.now();
    if (now - lastFont > 450) { lastFont = now; try { fontFloor(); } catch (e) {} }
    else if (!fontTimer) { fontTimer = setTimeout(function () { fontTimer = null; lastFont = Date.now(); try { fontFloor(); } catch (e) {} }, 480 - (now - lastFont)); }
  }
  function schedule() { if (pending) return; pending = true; setTimeout(runAll, 60); }
  API.schedule = schedule;

  function observe() {
    try {
      if (window.MutationObserver) {
        var app = document.getElementById("app");
        if (app) new MutationObserver(function () { schedule(); }).observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-screen"] });
        var mr = document.getElementById("modal-root");
        if (mr) new MutationObserver(function () { schedule(); }).observe(mr, { childList: true, subtree: true });
        var tr = document.getElementById("toast-root");
        if (tr) new MutationObserver(function () { schedule(); }).observe(tr, { childList: true, subtree: true });
        var sb = document.getElementById("settings-body");
        if (sb) new MutationObserver(function () { schedule(); }).observe(sb, { childList: true, subtree: true });
      }
    } catch (e) {}
    try { window.addEventListener("resize", schedule); window.addEventListener("orientationchange", schedule); } catch (e) {}
    try { document.addEventListener("click", function () { setTimeout(schedule, 70); setTimeout(schedule, 260); }, true); } catch (e) {}
    /* 토스트가 떠 있는 동안만 120ms 마다 재배치 (camera_alert_map 등 다른 스크립트의 인라인 이동 방어) */
    setInterval(function () {
      try {
        var root = document.getElementById("toast-root");
        if (root && root.querySelector(".toast") && isMapScreen()) placeToast();
      } catch (e) {}
    }, 120);
    /* 서랍/화면 전환/글씨 크기 변경 대비 저빈도 안전망 */
    setInterval(function () {
      try { if (document.getElementById("map-fabs") && document.getElementById("map-fabs").classList.contains("open")) schedule(); } catch (e) {}
    }, 900);
  }

  function boot() {
    observe();
    runAll();
    setTimeout(runAll, 400);
    setTimeout(runAll, 1500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
  setTimeout(boot, 800);
})();
