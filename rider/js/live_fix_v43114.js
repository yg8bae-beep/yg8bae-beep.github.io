/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.114 — 실기기 제보 완치 드롭인 (module · </body> 직전 마지막 로드)
 *
 *  K. 주행 키로수 안 올라감 (dg_my8fksjm · 17:15:03 "주행 키러수 안올라감")
 *     원인: S.today.distanceKm 를 올리는 유일한 경로 updateTodayFromTracker() 는 S.trip.active 일 때만 동작.
 *           그런데 [운행 시작](setDriving) 은 trip 을 시작하지 않고, 운행 화면의 [주행 시작] 기본값은
 *           driveMode:"sim"(가상 테스트 주행) — 실제 주행에서는 GPS 거리가 1m 도 안 쌓였다.
 *     해법: ① driveMode 기본값을 gps 로 (가상 테스트는 사용자가 세그먼트로 고를 때만)
 *           ② S.driving 이 true 가 되면 GPS 주행 트래커(S.trip · mode gps)를 자동 시작,
 *              false 가 되면 자동 종료 → onGeoPos → tracker → updateTodayFromTracker → distanceKm 누적
 *           (거리 누적 로직 자체의 정지 지터·저정밀 고착은 geo.js 드롭인에서 수정)
 *
 *  T. GET /api/ticket/state 404 스팸 제거 (미배포 Worker 초안 라우트)
 *     원인: ticket-gift.js 는 부팅마다 첫 refresh() 로 /api/ticket/state 를 호출 → 404 → http.fail 로그
 *           세션 중 중단은 하지만(session pollStopped) 앱을 다시 켜면 또 호출 (16:01:12 · 16:56:51).
 *     해법: 404 를 본 날짜를 localStorage 에 12시간 백오프로 저장 → 그동안은 api 호출 자체를 하지 않고
 *           로컬 모드로 조용히 동작 (요청 0 · http.fail 0).
 *
 *  C. 카운팅 배달 건수 엉망 (dg_my8g5m6c · 17:31:14)
 *     실기기 로그: 17:10:35 a:4 p:4 d:0 → 17:10:47 done_close done:2 delta:2 p:2 → a:4 p:2 d:2 가 20분 넘게 고정.
 *     (배민 화면 완료 2건 · 10,710원과 불일치 — 수락 4 · 진행 2 가 실제와 다르다)
 *     원인: 접근성 accept 이벤트를 검증 없이 전부 수락으로 적립. 같은 주문의 '수락 버튼 화면' 뒤에 뜨는
 *           '픽업지로 이동해주세요' 헤딩도 accept 로 발화(네이티브 토큰 서명이 화면마다 달라 1주문 2수락)되고,
 *           JS 는 이를 거르는 장치가 없어 opens(진행)에 그대로 쌓였다 → 진행이 done 보다 오래 남음.
 *     해법: S.native.pollAccessibilityState() 결과를 앱에 넘기기 전에 자동 검증·자동 배제
 *           ① 같은 ev.id 재전달 차단
 *           ② accept 헤딩('픽업지로 이동' 화면)이 같은 앱의 직전 수락 이벤트 120초 안이면 같은 수락으로 보고 배제
 *           ③ 20분 넘은 미완료(opens) 항목은 자동 정리 (진행 카운트 자동 치유)
 *
 *  ※ 크루방 라디오 같이 듣기 상호확인(#dg_my8g3f4u 요청)은 별도 기능 설계(후속 큐) — 이 파일은 건드리지 않음.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__liveFixV43114) return;
  window.__liveFixV43114 = true;

  var VERSION = "4.3.114";
  var STATS = { started: 0, ticketBlocked: 0, kmAutoStart: 0, kmAutoStop: 0, a11yDroppedHeading: 0, a11yDroppedDupId: 0, inflightPruned: 0 };
  var S = null;
  var A = null;

  function st() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
  function act() { try { return (window.__rider && window.__rider.actions) || null; } catch (e) { return null; } }
  function lsGet(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ───────────────────────── T. /api/ticket/state 404 영속 백오프 ───────────────────────── */
  var TK_LS = "rider_ticket_state_404_v1";
  var TK_BACKOFF_MS = 12 * 3600 * 1000;
  function ticketBlockedUntil() {
    try { var r = lsGet(TK_LS, null); if (r && +r.until > Date.now()) return +r.until; } catch (e) {}
    return 0;
  }
  function ticketMark404() {
    try { if (ticketBlockedUntil() <= Date.now()) lsSet(TK_LS, { at: Date.now(), until: Date.now() + TK_BACKOFF_MS, reason: "http_404" }); } catch (e) {}
  }
  function err404() { var e = new Error("http_404 (cached backoff — Worker 미배포)"); e.status = 404; e.code = "http_404"; return e; }
  /* ticket-gift.js 는 init() 클로저 안에서 refresh() 를 직접 부르므로 window.TicketGift.refresh 패치로는
   * 부팅 첫 호출을 못 막는다. 실제 네트워크 출구인 S.riderAuth.api(path) 를 감싼다. */
  function patchTicketApi() {
    var s = st(); if (!s) return false;
    var ra = s.riderAuth;
    if (!ra || typeof ra.api !== "function" || ra.__v43114TicketApi) return !!ra;
    var orig = ra.api.bind(ra);
    ra.api = function (path, opts) {
      try {
        if (String(path || "").indexOf("/ticket/state") === 0 && ticketBlockedUntil() > Date.now()) {
          STATS.ticketBlocked += 1;
          var e = err404();
          try { if (window.TicketGift && window.TicketGift.stopStatePolling) window.TicketGift.stopStatePolling(e); } catch (x) {}
          return Promise.reject(e);
        }
      } catch (e) {}
      return orig(path, opts);
    };
    ra.__v43114TicketApi = true;
    return true;
  }
  /* 세션 중 404 로 폴링이 멈춘 걸 보면 다음 부팅용 영속 백오프를 남긴다 (v4.3.109 stopStatePolling 은 세션 메모리뿐) */
  function watchTicketStopped() {
    try {
      var TG = window.TicketGift;
      if (TG && TG.pollStopped && TG.pollStopped()) ticketMark404();
    } catch (e) {}
  }

  /* ───────────────────────── K. 주행 키로수(GPS km) 자동 누적 브리지 ───────────────────────── */
  var kmState = { wasDriving: null, autoStarted: false, manualStopWhileDriving: false };
  function ensureDriveModeGps() {
    var s = st(); if (!s || !s.settings) return;
    if (s.settings.driveMode !== "gps") {
      s.settings.driveMode = "gps";
      try { localStorage.setItem("rider_settings_v2", JSON.stringify(s.settings)); } catch (e) {}
      try { if (A && A.renderDrive && s.screen === "drive") A.renderDrive(); } catch (e) {}
    }
  }
  function kmTick() {
    var s = st(), a = act();
    if (!s || !a || typeof a.startTrip !== "function") return;
    var driving = !!s.driving;
    var tripActive = !!(s.trip && s.trip.active);
    if (driving && !tripActive && !kmState.manualStopWhileDriving) {
      if (kmState.lastAutoAttempt && Date.now() - kmState.lastAutoAttempt < 1500) return;
      kmState.lastAutoAttempt = Date.now();
      ensureDriveModeGps();
      try {
        a.startTrip();
        if (s.trip && s.trip.active) { kmState.autoStarted = true; STATS.kmAutoStart += 1; }
      } catch (e) {}
      return;
    }
    if (!driving && tripActive) {
      try { a.stopTrip(true); STATS.kmAutoStop += 1; } catch (e) {}
      kmState.autoStarted = false;
      return;
    }
    if (!driving && !tripActive) { kmState.manualStopWhileDriving = false; kmState.autoStarted = false; }
  }
  function bindKmManualStop() {
    if (document.__v43114KmBound) return;
    document.__v43114KmBound = true;
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("#btn-trip-toggle") : null;
      if (!t) return;
      var s = st(); if (!s) return;
      /* 주행 중 [주행 종료] 를 사용자가 직접 누른 경우 → 운행이 끝날 때까지 자동 재시작 금지 */
      if (s.driving && s.trip && s.trip.active) kmState.manualStopWhileDriving = true;
      else kmState.manualStopWhileDriving = false;
    }, true);
  }

  /* ───────────────────────── C. 접근성(a11y) 카운팅 자동 검증·자동 배제 ───────────────────────── */
  var a11yMem = { seenIds: {}, lastAcceptAt: 0, pendingHeadingAt: 0 };
  var ACCEPT_DUP_WINDOW_MS = 120000;
  function isAcceptHeading(src) { return /픽업지로\s*이동|픽업지로이동/.test(String(src || "")); }
  function sanitizeA11yPayload(j) {
    if (!j || typeof j !== "object" || !Array.isArray(j.events)) return j;
    var evs = j.events, out = [];
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i];
      if (!ev || typeof ev !== "object") continue;
      var id = String(ev.id || "");
      if (id) {
        if (a11yMem.seenIds[id]) { STATS.a11yDroppedDupId += 1; continue; }
        a11yMem.seenIds[id] = Date.now();
      }
      var stage = String(ev.stage || "");
      if (stage === "accept") {
        var src = String(ev.src || ev.summary || "").replace(/\s+/g, " ");
        var at = +ev.at || Date.now();
        var heading = isAcceptHeading(src);
        /* ② '픽업지로 이동해주세요' 헤딩은 직전 수락(버튼 화면)의 후속 화면 = 같은 수락 → 배제 */
        if (heading && a11yMem.lastAcceptAt > 0 && at - a11yMem.lastAcceptAt >= -2000 && at - a11yMem.lastAcceptAt <= ACCEPT_DUP_WINDOW_MS) {
          STATS.a11yDroppedHeading += 1; continue;
        }
        if (!heading && a11yMem.pendingHeadingAt > 0 && at - a11yMem.pendingHeadingAt >= -2000 && at - a11yMem.pendingHeadingAt <= ACCEPT_DUP_WINDOW_MS) {
          a11yMem.pendingHeadingAt = 0; STATS.a11yDroppedHeading += 1; continue;
        }
        if (heading) a11yMem.pendingHeadingAt = at; else a11yMem.lastAcceptAt = at;
      }
      out.push(ev);
    }
    j.events = out;
    var keys = Object.keys(a11yMem.seenIds);
    if (keys.length > 400) {
      var keep = {};
      for (var k = keys.length - 200; k < keys.length; k++) keep[keys[k]] = 1;
      a11yMem.seenIds = keep;
    }
    return j;
  }
  function attachNative() {
    var s = st();
    if (!s || !s.native || typeof s.native.pollAccessibilityState !== "function" || s.native.__v43114A11y) return false;
    var orig = s.native.pollAccessibilityState.bind(s.native);
    s.native.pollAccessibilityState = function () {
      var raw = orig();
      if (!raw) return raw;
      try {
        var j = typeof raw === "string" ? JSON.parse(raw) : raw;
        sanitizeA11yPayload(j);
        return typeof raw === "string" ? JSON.stringify(j) : j;
      } catch (e) { return raw; }
    };
    s.native.__v43114A11y = true;
    return true;
  }
  /* ③ 20분 넘은 미완료(opens) 항목 자동 정리 — 진행 카운트 자동 치유 */
  var INFLIGHT_MAX_AGE_MS = 20 * 60 * 1000;
  function pruneStaleInflight() {
    try {
      var s = st(); if (!s || !s.ledger || !s.ledger.inflight) return 0;
      var inf = s.ledger.inflight;
      if (!Array.isArray(inf.opens)) return 0;
      var now = Date.now(), before = inf.opens.length;
      inf.opens = inf.opens.filter(function (at) { return isFinite(+at) && +at > 0 && now - +at <= INFLIGHT_MAX_AGE_MS; });
      if (inf.opens.length !== before) {
        inf.n = inf.opens.length;
        STATS.inflightPruned += (before - inf.opens.length);
        try { if (A && A.saveLedger) A.saveLedger(); } catch (e) {}
        return before - inf.opens.length;
      }
    } catch (e) {}
    return 0;
  }

  /* ───────────────────────── 부트 ───────────────────────── */
  var patchN = 0;
  function boot() {
    S = st(); A = act();
    if (!S || !A) return false;
    STATS.started = 1;
    ensureDriveModeGps();
    bindKmManualStop();
    attachNative();
    /* ticket-gift 는 __rider.state 가 생기면 200ms 폴링으로 init() 을 부른다 — 그보다 먼저 패치 */
    patchTicketApi(); watchTicketStopped();
    try { window.__LIVE114 = { version: VERSION, stats: STATS, ticketBlockedUntil: ticketBlockedUntil, ticketMark404: ticketMark404, sanitizeA11yPayload: sanitizeA11yPayload, attachNative: attachNative, pruneStaleInflight: pruneStaleInflight, kmState: kmState, _resetA11yMem: function () { a11yMem = { seenIds: {}, lastAcceptAt: 0, pendingHeadingAt: 0 }; } }; } catch (e) {}
    setInterval(function () {
      try { watchTicketStopped(); } catch (e) {}
      try { if (!patchN) { if (attachNative()) patchN = 1; } } catch (e) {}
      try { kmTick(); } catch (e) {}
      try { guardNewsTicker(); } catch (e) {}
      try { pruneStaleInflight(); } catch (e) {}
    }, 400);
    try { setTimeout(function () { watchTicketStopped(); kmTick(); }, 50); } catch (e) {}
    /* J. 화면 전환 직후 팁 띠 가용성 목록을 즉시 재확인 — tips_slim 이 1.5초×2회 뒤늦게 apply(true) 하며
     *    이미 넘어간 화면에서 숨은 팁 DOM(#map-feature-tips)을 다시 그리던 지연 변형 제거 (동네 전환 3초 창 변형 0) */
    var nudgeTips = function () {
      try { if (window.__MFTSlim && typeof window.__MFTSlim.apply === "function") window.__MFTSlim.apply(true); } catch (e) {}
      try { var _s = st(); if (_s && _s.screen === "drive" && A && typeof A.renderLedger === "function") A.renderLedger(); } catch (e) {}
      try { var FA = window.__fontInsInfoV43112Api; if (FA) { if (FA.pass) FA.pass(); if (FA.sweep) FA.sweep(); } } catch (e) {}
    };
    /* J2. 채팅방(방 안)에서는 상단 뉴스 티커가 숨겨져 있는데도 4.5초마다 숨은 DOM(#chat-news-track)을 다시 그렸다
     *     → 보이지 않을 때는 롤링 정지, 다시 보이면 재개 (숨은 변형 0) */
    var guardNewsTicker = function () {
      try {
        var N = window.__riderNews; if (!N || typeof N.running !== "function") return;
        var tk = document.getElementById("chat-news-ticker"); if (!tk) return;
        var s0 = st(); if (!s0 || s0.screen !== "chat") return;
        var vis = tk.getClientRects().length > 0;
        if (!vis && N.running()) { if (typeof N.stop === "function") N.stop(); }
        else if (vis && !N.running() && typeof N.start === "function") N.start();
      } catch (e) {}
    };
    try {
      var appEl = document.getElementById("app");
      if (appEl && typeof MutationObserver !== "undefined" && !appEl.__v43114TipObs) {
        appEl.__v43114TipObs = true;
        new MutationObserver(function () { setTimeout(nudgeTips, 80); setTimeout(nudgeTips, 500); setTimeout(nudgeTips, 850); }).observe(appEl, { attributes: true, attributeFilter: ["data-screen"] });
      }
      setTimeout(nudgeTips, 300); setTimeout(nudgeTips, 1200);
    } catch (e) {}
    return true;
  }

  (function wait() {
    if (boot()) return;
    var n = 0;
    var t = setInterval(function () { n += 1; if (boot() || n > 600) clearInterval(t); }, 100);
  })();
})();
