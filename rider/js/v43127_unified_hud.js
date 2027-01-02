/* ═══════════════════════════════════════════════════════════════════════════
   v4.3.127 — UNIFIED HUD (classic script · 마지막 로드 · 로컬 전용)
     · #map-io-fold(∨ 44×44) 탭 → 현황판 상세 시트 (openSheet · #modal-root .sheet.hud27-sheet)
         상세 시트: 오늘 요약 · 배달 수치 7칸 · [운송수단][날씨][MAX][RPM] 44px 타일 · [한 줄로 접기]
     · 접힘(.io-folded · 48px) 상태에서 ∨ 탭 → 앱 기본 핸들러가 2줄로 복원 (토스트 "현황판을 펼쳤어요")
     · #fab-cam-pop: 현황판 하단 + 8px · FAB 옆 · 뷰포트 클램프 — 결정적 배치
     · 구 패치(dash_rank_call v43112)의 #map-io-stage 펼침 토글(.drc-stage-open) 흔적 정리
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__v43127UnifiedHud) return;
  var W = window, D = document;
  var API = (W.__v43127UnifiedHud = { version: "4.3.127", ready: false, passFold: false, detailOpens: 0, camPopPlaced: 0 });

  function byId(id) { return D.getElementById(id); }
  function card() { return byId("map-iocard"); }
  function isFolded() { var c = card(); return !!(c && c.classList.contains("io-folded")); }
  function txt(el) { return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ── 1) ∨ 버튼 표시(아이콘·aria) 정규화 — 앱 템플릿/구 핸들러가 덮어써도 되돌린다 ── */
  var CHEV_DOWN = '<path d="M6 9l6 6 6-6"/>';
  var CHEV_UP = '<path d="M6 15l6-6 6 6"/>';
  function normFoldUi() {
    try {
      var b = byId("map-io-fold");
      if (!b) return;
      var f = isFolded();
      var label = f ? "현황판 펼치기" : "현황판 상세 펼치기";
      if (b.getAttribute("aria-label") !== label) b.setAttribute("aria-label", label);
      if (b.getAttribute("title") !== label) b.setAttribute("title", label);
      if (b.getAttribute("aria-haspopup") !== "dialog") b.setAttribute("aria-haspopup", "dialog");
      var exp = f ? "false" : "true";
      if (b.getAttribute("aria-expanded") !== exp) b.setAttribute("aria-expanded", exp);
      var svg = b.querySelector("svg");
      if (svg) {
        var want = f ? "up" : "down";
        if (svg.dataset.h27chev !== want) {
          svg.dataset.h27chev = want;
          svg.innerHTML = f ? CHEV_UP : CHEV_DOWN;
        }
      }
      var c = card();
      if (c && c.classList.contains("drc-stage-open")) c.classList.remove("drc-stage-open");
      fitHudText();
    } catch (e) {}
  }

  /* 목표 문구가 잘릴 만큼 좁아지면(금액 7자리·건수+금액 목표 등) 억지 말줄임 대신 바만 남긴다 */
  function fitHudText() {
    try {
      var c = card();
      if (!c || isFolded()) { if (c) c.classList.remove("h27-nogtxt"); return; }
      var gt = c.querySelector(".h27-gtxt");
      if (!gt) return;
      var goal = c.querySelector(".h27-goal");
      if (goal && goal.classList.contains("done")) { c.classList.remove("h27-nogtxt"); return; }
      c.classList.remove("h27-nogtxt");
      var st = W.getComputedStyle(gt);
      if (st.display === "none") return; /* 360 좁은 폭 미디어쿼리에서 이미 숨김 */
      if (gt.scrollWidth > gt.clientWidth + 1) c.classList.add("h27-nogtxt");
    } catch (e) {}
  }

  /* ── 2) 상세 시트에 넣을 실시간 값 읽기 ── */
  function readLive() {
    var g = byId;
    var statDefs = [
      ["총 배차", "map-stage-total"], ["수락", "map-stage-accept"], ["진행", "map-stage-progress"],
      ["완료", "map-stage-done"], ["취소", "map-stage-cancel"], ["거절", "map-stage-reject"], ["취소율", "drc-stage-rate"]
    ];
    var cells = statDefs.map(function (p) {
      var el = g(p[1]);
      var b = el ? el.querySelector("b") : null;
      return { label: p[0], val: b ? txt(b) : "—" };
    });
    var chip = g("map-veh-chip");
    var vsvg = chip ? chip.querySelector("svg") : null;
    var dustEl = g("mw-dust");
    var dust = dustEl && !dustEl.classList.contains("hidden") ? txt(dustEl) : "";
    var wico = g("mw-ico");
    var promo = g("map-promo-chip");
    var promoOn = !!(promo && !promo.classList.contains("hidden"));
    var promoN = txt(g("map-promo-count")) || "0";
    var gross = g("map-gross-gap");
    var generalMode = false; try { generalMode = D.documentElement.dataset.riderMode === "general"; } catch (eG) {}
    var gTimeEl = g("map-g-time"), gMaxEl = g("map-g-max"), gStampEl = g("map-g-stamp");
    var gTotalTxt = "0km"; try { var sbk = W.__rider && W.__rider.state && W.__rider.state.bike; if (sbk && sbk.totalKm != null) gTotalTxt = Math.round(+sbk.totalKm || 0).toLocaleString("ko-KR") + "km"; } catch (eT) {}
    var barFill = D.querySelector("#map-goal-row .h27-bar > b");
    var rate = barFill ? parseFloat(barFill.style.width || "0") || 0 : 0;
    return {
      amt: txt(g("map-hero-amt")) || "0원",
      goalTxt: txt(D.querySelector("#map-goal-row .h27-gtxt")),
      rate: rate,
      work: txt(g("map-work-time")),
      km: txt(g("map-sum-km")),
      general: generalMode,
      gwork: txt(g("map-gen-time")) || txt(g("map-work-time")),
      gkm: txt(g("map-hero-km")) || "0km",
      gtime: gTimeEl ? (txt(gTimeEl.querySelector("b")) || "0분") : "0분",
      gmax: gMaxEl ? (txt(gMaxEl.querySelector("b")) || "0km/h") : "0km/h",
      gstamp: gStampEl ? (txt(gStampEl.querySelector("b")) || "0/74") : "0/74",
      gtotal: gTotalTxt,
      cells: cells,
      veh: txt(g("map-veh-txt")) || "오토바이",
      vehSvg: vsvg ? vsvg.outerHTML : "",
      wtemp: txt(g("mw-temp")) || "--°",
      wico: wico ? wico.innerHTML : "",
      dust: dust,
      max: txt(D.querySelector("#map-econ-max b")) || "0",
      rpm: txt(D.querySelector("#map-econ-rpm b")) || "0",
      today: txt(g("map-rpm-today")) || "+0",
      promoOn: promoOn,
      promoN: promoN,
      gross: gross ? txt(gross) : ""
    };
  }

  /* ── 3) 상세 시트 열기 ── */
  function detailOpen() { return !!D.querySelector("#modal-root .sheet.hud27-sheet"); }

  /* v4.3.128 — 상세 시트 본문 빌더(유휴 프리워밍 warmDetail 에서도 재사용) */
  function buildDetailBody() {
      var d = readLive();
      var tiles = "";
      tiles += '<button class="h27s-tile" type="button" data-action="open-vehicle-pick" aria-label="운송수단 변경 — ' + esc(d.veh) + '">' +
        '<span class="h27s-tile-k">운송수단</span><span class="h27s-tile-v"><span class="h27s-ico">' + d.vehSvg + '</span>' + esc(d.veh) + '</span><span class="h27s-tile-go" aria-hidden="true">›</span></button>';
      tiles += '<button class="h27s-tile" type="button" id="h27s-weather" aria-label="날씨·미세먼지 예보 펼치기 — ' + esc(d.wtemp) + (d.dust ? " · " + esc(d.dust) : "") + '">' +
        '<span class="h27s-tile-k">날씨</span><span class="h27s-tile-v"><span class="h27s-ico">' + d.wico + '</span>' + esc(d.wtemp) +
        (d.dust ? ' <em class="h27s-dust">' + esc(d.dust) + '</em>' : "") + '</span><span class="h27s-tile-go" aria-hidden="true">›</span></button>';
      tiles += '<button class="h27s-tile" type="button" data-action="open-econ-max" aria-label="MAX 내역·1:1 교환소 열기 — ' + esc(d.max) + '">' +
        '<span class="h27s-tile-k">MAX</span><span class="h27s-tile-v">' + esc(d.max) + '</span><span class="h27s-tile-go" aria-hidden="true">›</span></button>';
      tiles += '<button class="h27s-tile" type="button" data-action="open-econ-shop" aria-label="RPM 아이템샵 열기 — ' + esc(d.rpm) + ' · 오늘 ' + esc(d.today) + '">' +
        '<span class="h27s-tile-k">RPM</span><span class="h27s-tile-v">' + esc(d.rpm) + ' <em class="h27s-ok">' + esc(d.today) + '</em></span><span class="h27s-tile-go" aria-hidden="true">›</span></button>';
      if (d.promoOn) {
        tiles += '<button class="h27s-tile h27s-tile-wide" type="button" data-action="open-promo-list" aria-label="오늘 예정 프로모션 보기 — ' + esc(d.promoN) + '건">' +
          '<span class="h27s-tile-k">프로모션</span><span class="h27s-tile-v">오늘 예정 ' + esc(d.promoN) + '건</span><span class="h27s-tile-go" aria-hidden="true">›</span></button>';
      }
      var grid = d.cells.map(function (c) {
        return '<div class="h27s-cell"><small>' + esc(c.label) + '</small><b>' + esc(c.val) + '</b></div>';
      }).join("");
      /* v4.3.137 — 일반 라이더 모드: 배달 수치 대신 오늘 주행 기록(주행 시간·최고 속도·스탬프·누적) */
      var genGrid = [
        { label: "주행 시간", val: d.gtime }, { label: "최고 속도", val: d.gmax },
        { label: "카페 스탬프", val: d.gstamp }, { label: "누적 주행", val: d.gtotal }
      ].map(function (c) {
        return '<div class="h27s-cell"><small>' + esc(c.label) + '</small><b>' + esc(c.val) + '</b></div>';
      }).join("");
      var heroHTML;
      if (d.general) {
        heroHTML = '<div class="h27s-hero">' +
            '<div class="h27s-amt">' + esc(d.gkm) + '</div>' +
            '<div class="h27s-kv"><span>오늘 주행</span><i>·</i><span>주행 시간 <b>' + esc(d.gwork) + '</b></span></div>' +
          '</div>' +
          '<div class="h27s-cap">오늘 주행 기록</div>' +
          '<div class="h27s-grid">' + genGrid + '</div>';
      } else {
        heroHTML = '<div class="h27s-hero">' +
            '<div class="h27s-amt">' + esc(d.amt) + '</div>' +
            '<div class="h27s-goalline"><span class="h27s-goalbar" aria-hidden="true"><i style="width:' + (d.rate || 0) + '%"></i></span><span>' + esc(d.goalTxt || "오늘 목표") + '</span></div>' +
            '<div class="h27s-kv"><span>운행 <b>' + esc(d.work) + '</b></span><i>·</i><span>주행 <b>' + esc(d.km) + '</b></span></div>' +
          '</div>' +
          (d.gross ? '<div class="h27s-note">' + esc(d.gross) + '</div>' : "") +
          '<div class="h27s-cap">배달 수치</div>' +
          '<div class="h27s-grid">' + grid + '</div>';
      }
      var body = '<div class="h27s" id="hud27-sheet">' + heroHTML +
        '<div class="h27s-cap">차량 · 날씨 · 포인트</div>' +
        '<div class="h27s-tiles">' + tiles + '</div>' +
        '<div class="h27s-actions">' +
          '<button class="h27s-btn" type="button" id="h27s-ledger">' + (d.general ? "운행 기록 열기" : "운행 장부 열기") + '</button>' +
          '<button class="h27s-btn h27s-btn-ghost" type="button" id="h27s-fold">한 줄로 접기</button>' +
        '</div>' +
      '</div>';
    return body;
  }

  function openDetail() {
    try {
      var R = W.__rider;
      if (!R || typeof R.openSheet !== "function") return false;
      if (detailOpen()) return true;
      var body = buildDetailBody();
      R.openSheet({
        title: "현황판 상세", desc: (D.documentElement.dataset.riderMode === "general" ? "오늘 주행 요약 — 눌러서 바로 바꿔요" : "오늘 운행·배달 요약 — 눌러서 바로 바꿔요"),
        sheetClass: "hud27-sheet", body: body,
        onMount: function (el, close) {
          try {
            /* v4.3.137 P1 — [운행 장부 열기 · 한 줄로 접기] 줄을 스크롤 본문(.sheet-body) 밖 시트 하단 푸터로 옮긴다
               (스크롤 아래로 잘리지 않고, 본문 콘텐츠를 가리지도 않는다) */
            var _act0 = el.querySelector(".h27s-actions");
            if (_act0 && _act0.parentElement && _act0.parentElement !== el) el.appendChild(_act0);
          } catch (eAct) {}
          try {
            var wb = el.querySelector("#h27s-weather");
            if (wb) wb.addEventListener("click", function (ev) {
              ev.preventDefault(); ev.stopPropagation();
              try { close(); } catch (e0) {}
              setTimeout(function () { var b = byId("map-weather"); if (b) b.click(); }, 90);
            });
            var lb = el.querySelector("#h27s-ledger");
            if (lb) lb.addEventListener("click", function (ev) {
              ev.preventDefault(); ev.stopPropagation();
              try { close(); } catch (e0) {}
              setTimeout(function () {
                var b = byId("map-sum-bar");
                if (b && b.offsetParent === null) b = byId("map-stage-km") || byId("map-sum-bar-gen") || b;
                if (b) b.click();
              }, 90);
            });
            var fb = el.querySelector("#h27s-fold");
            if (fb) fb.addEventListener("click", function (ev) {
              ev.preventDefault(); ev.stopPropagation();
              try { close(); } catch (e0) {}
              setTimeout(foldViaApp, 90);
            });
          } catch (e1) {}
        }
      });
      API.detailOpens += 1;
      return true;
    } catch (e) { return false; }
  }

  /* 앱 기본 접기 핸들러(app.js bindIoFoldOnce)를 그대로 사용 → S.ioFolded·localStorage·토스트 일치 */
  function foldViaApp() {
    try {
      if (isFolded()) return;
      API.passFold = true;
      var b = byId("map-io-foldline") || byId("map-io-fold");
      if (b) b.click();
      setTimeout(function () { API.passFold = false; normFoldUi(); }, 120);
    } catch (e) { API.passFold = false; }
  }
  API.openDetail = openDetail;
  API.warmDetail = function () { try { return buildDetailBody().length > 0; } catch (e) { return false; } };
  API.fold = foldViaApp;

  /* ── 4) 클릭 — capture 단계에서 가로챈다 (app.js 핸들러보다 먼저) ── */
  D.addEventListener("click", function (ev) {
    try {
      var t = ev.target;
      if (!t || !t.closest) return;
      var fb = t.closest("#map-io-fold");
      if (fb) {
        if (API.passFold) return;                 // 시트의 [한 줄로 접기] → 앱 핸들러에 양보
        if (isFolded()) return;                   // 접힘 → 앱 핸들러가 2줄 복원(토스트)
        ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
        if (!detailOpen()) openDetail();
        return;
      }
      var row2 = t.closest("#map-iocard.hud27 .h27-r2, #map-iocard.hud27 .h27-r2g, #map-iocard.hud27 .h27-r3");
      if (row2 && !t.closest("button,a")) {
        ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
        if (!detailOpen()) openDetail();
        return;
      }
    } catch (e) {}
  }, true);

  /* ── 5) #fab-cam-pop 결정적 배치 — 현황판 아래 · FAB 옆 ── */
  function rectOf(el) { try { if (!el) return null; var r = el.getBoundingClientRect(); return (r.width > 1 && r.height > 1) ? r : null; } catch (e) { return null; } }
  function placeCamPop() {
    try {
      var pop = byId("fab-cam-pop");
      if (!pop || pop.classList.contains("hidden")) return;
      var c = card() || byId("map-top");
      var cr = rectOf(c);
      var pr = rectOf(pop);
      var ph = pr ? pr.height : (pop.offsetHeight || 100);
      var pw = pr ? pr.width : (pop.offsetWidth || 200);
      var vw = W.innerWidth || 393, vh = W.innerHeight || 790;
      var top = cr ? Math.round(cr.bottom + 8) : 150;
      if (top + ph > vh - 12) {
        var above = cr ? Math.round(cr.top - ph - 8) : 12;
        top = Math.max(12, above);
      }
      var handRight = false;
      try { handRight = W.__rider && W.__rider.state && W.__rider.state.settings && W.__rider.state.settings.handSide === "right"; } catch (e0) {}
      var anchor = rectOf(byId("fab-cam")) || rectOf(byId("fab-menu-toggle")) || rectOf(byId("fab-safety"));
      var left = 76;
      if (anchor && !handRight) left = Math.round(anchor.right + 8);
      else if (anchor && handRight) left = Math.round(anchor.left - pw - 8);
      else if (handRight) left = vw - 68 - 8 - pw;
      if (left + pw > vw - 12) left = vw - pw - 12;
      if (left < 12) left = 12;
      // 현황판 바로 아래 오른쪽에 붙은 퀘스트 칩(#qr-hud)과 가로로 겹치면 그 아래로 내린다
      try {
        var qr = rectOf(byId("qr-hud")) || rectOf(byId("qr-chip-btn"));
        if (qr && top < qr.bottom + 8 && top + ph > qr.top - 6 && left + pw > qr.left - 6 && left < qr.right + 6) {
          top = Math.round(qr.bottom + 8);
        }
      } catch (eq) {}
      // 남은 장애물(좌측 FAB 기둥·내비/맞춤·채팅바·탭바)과 겹치면 아래로 밀어낸다
      try {
        var guards = ["#fab-safety", "#fab-menu-toggle", "#beta-report-btn", "#map-fabs", "#tour-navi-hub", "#map-fit-chip", "#map-chat-hud", "#tabbar"];
        for (var gi = 0; gi < guards.length; gi++) {
          var gr = rectOf(D.querySelector(guards[gi]));
          if (!gr) continue;
          if (left + pw > gr.left - 6 && left < gr.right + 6 && top + ph > gr.top - 6 && top < gr.bottom + 6) {
            top = Math.round(gr.bottom + 8);
          }
        }
      } catch (eg) {}
      if (top + ph > vh - 12) top = Math.max(12, vh - ph - 12);
      pop.style.setProperty("top", top + "px", "important");
      pop.style.setProperty("left", left + "px", "important");
      pop.style.setProperty("right", "auto", "important");
      pop.style.setProperty("bottom", "auto", "important");
      API.camPopPlaced += 1;
      API.camPopBox = { top: top, left: left, w: pw, h: ph };
    } catch (e) {}
  }
  API.placeCamPop = placeCamPop;
  function scheduleCamPop() {
    placeCamPop();
    try { W.requestAnimationFrame(placeCamPop); } catch (e) {}
    setTimeout(placeCamPop, 60);
    setTimeout(placeCamPop, 220);
    setTimeout(placeCamPop, 520);
  }
  D.addEventListener("click", function (ev) {
    try {
      var t = ev.target;
      if (t && t.closest && t.closest("#fab-cam")) scheduleCamPop();
    } catch (e) {}
  }, true);

  /* ── 6) 옵저버·타이머 ── */
  function bindObservers() {
    try {
      if (W.MutationObserver) {
        var pop = byId("fab-cam-pop");
        if (pop) new MutationObserver(function () { if (!pop.classList.contains("hidden")) scheduleCamPop(); }).observe(pop, { attributes: true, attributeFilter: ["class"] });
        var top = byId("map-top");
        if (top) new MutationObserver(function () { normFoldUi(); if (!byId("fab-cam-pop") || !byId("fab-cam-pop").classList.contains("hidden")) scheduleCamPop(); }).observe(top, { childList: true, subtree: true });
        var ic = card();
        if (ic) new MutationObserver(normFoldUi).observe(ic, { attributes: true, attributeFilter: ["class"] });
      }
      W.addEventListener("resize", function () { normFoldUi(); scheduleCamPop(); });
      W.addEventListener("orientationchange", function () { normFoldUi(); scheduleCamPop(); });
    } catch (e) {}
    setInterval(normFoldUi, 450);
  }

  function boot() {
    if (API.ready) return;
    var tries = 0;
    (function wait() {
      tries += 1;
      if (!byId("map-top") || !byId("map-iocard")) {
        if (tries < 600) setTimeout(wait, 100);
        return;
      }
      API.ready = true;
      normFoldUi();
      bindObservers();
      try { if (D.getElementById("fab-cam-pop") && !D.getElementById("fab-cam-pop").classList.contains("hidden")) scheduleCamPop(); } catch (e) {}
    })();
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
