/* ═══════════════════════════════════════════════════════════════════════════
   v4.3.129 (v43129) — 오프라인·네트워크 끊김 전면 방어 (MXMNet · classic script)
     지하주차장·엘리베이터·터널·지하 상가에서 끊겨도 앱은 멈추지 않는다.
       1) 네트워크 상태 감지  online / slow / offline  (navigator.onLine + 가벼운 API 도달성 프로브)
       2) 비차단 알약 배너 — 진짜 오프라인일 때만 "오프라인 · 저장된 데이터로 표시 중"
          · 재연결 순간 "다시 연결됐어요" 2.5초 자동 숨김 · 모달/검은 로딩 오버레이 0 (MXMLoader 무수정)
       3) fetchWithRetry — AbortController 타임아웃(기본 7초) + 멱등 GET 한정 지수 백오프 재시도(최대 2회)
       4) Offline Outbox (localStorage) — 채팅(전송 대기 중) · 오류/진단 제보 · 개러지 배치 ·
          프로필 · 정산(shift-end) 실패분을 보관 → online / 화면 복귀 시 자동 1회 전송(중복 0)
       5) 재연결 시 ECON 서버 상태 조용히 갱신 · 레거시 진단 큐(rider_diag_queue_v1) 편입 전송
     ※ 전부 try/catch 로 감싸 앱 부팅을 절대 막지 않는다. window.fetch 를 전역 교체하지 않는다(opt-in).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.MXMNet && W.MXMNet.version) return;

  var VERSION = "4.3.137";
  var DEFAULT_API_BASE = "https://mxm-rider-api.mxm-rider.workers.dev";
  var LS_OUTBOX = "mxm_net_outbox_v1";
  var LS_LEGACY_DIAG = "rider_diag_queue_v1";
  var T_TIMEOUT = 7000;          /* 6~8초: 타임아웃 기본값 */
  var T_PROBE_TIMEOUT = 3500;    /* 도달성 프로브 */
  var PROBE_INTERVAL = 20000;    /* 온라인일 때 프로브 간격 */
  var SLOW_MS = 1400;            /* 프로브가 이보다 느리면 slow */
  var FLASH_MS = 2500;           /* "다시 연결됐어요" 자동 숨김 */
  var OUTBOX_MAX = 30;
  var MAX_TRIES = 5;
  var RETRY_WINDOW_MS = 10 * 60 * 1000;   /* v4.3.130 TB-304: MAX_TRIES 초과 후에도 이 창 안이면 폐기하지 않는다 */
  var BACKOFF_MAX_MS = 5 * 60 * 1000;     /* v4.3.130 TB-304: 429/5xx 폭풍에서 30초 고정 재시도 대신 최대 5분 지수 백오프 */
  var TTL = { chat: 24 * 3600 * 1000, diag: 72 * 3600 * 1000, garage: 24 * 3600 * 1000, profile: 72 * 3600 * 1000, settlement: 48 * 3600 * 1000 };
  var TXT_OFF = "오프라인 · 저장된 데이터로 표시 중";
  var TXT_OK = "다시 연결됐어요";

  /* ── 상태 ─────────────────────────────────────────────────────────── */
  var navOnline = true;
  try { navOnline = (typeof navigator === "undefined") ? true : navigator.onLine !== false; } catch (e) { navOnline = true; }
  var state = navOnline ? "online" : "offline";
  var reach = null;          /* null=미확인 · true · false */
  var probeLatency = 0;
  var failStreak = 0;
  var probeFailStreak = 0;   /* v4.3.130 P1: 연속 프로브 실패(2회 이상에서만 slow/offline — 단일 타임아웃 깜빡임 0) */
  var PROBE_OFFLINE_STREAK = 3;   /* v4.3.133 (#96809 "계속 알림 뜸"): 실기기 net.state online↔offline 30초 왕복 실측 → 프로브 실패 3회 연속에서만 offline */
  var BANNER_QUIET_MS = 180000;   /* v4.3.133: 회복 배너 직후 3분 안의 같은 왕복은 상태만 바꾸고 알약을 다시 띄우지 않는다 */
  var lastRecoverShownAt = 0;
  var slowStreak = 0;        /* v4.3.130 P1: 연속 느린 프로브(2회 이상에서만 slow) */
  var lastProbeAt = 0;
  var probeTimer = 0;
  var flashTimer = 0;
  var hideTimer = 0;
  var flushTimer = 0;
  var flushing = null;
  var pill = null, pillTxt = null;
  var booted = false;
  var stats = { probes: 0, probeOk: 0, probeFail: 0, fetchFail: 0, sent: 0, flushFailed: 0, dropped: 0, lastFlushAt: 0, lastSentAt: 0 };

  function now() { try { return Date.now(); } catch (e) { return +new Date(); } }
  function riders() { try { return (W.__rider && W.__rider.state) || null; } catch (e) { return null; } }
  function authObj() { try { var S = riders(); return (S && S.riderAuth) || null; } catch (e) { return null; } }
  function isSignedIn() { try { var a = authObj(); return !!(a && ((typeof a.isSignedIn === "function" && a.isSignedIn()) || (!("isSignedIn" in a) && (a.uid || a.session)))); } catch (e) { return false; } }
  function apiBase() {
    try {
      if (W.RIDER_AUTH_CONFIG && W.RIDER_AUTH_CONFIG.apiBase) return String(W.RIDER_AUTH_CONFIG.apiBase).replace(/\/+$/, "");
      var a = authObj();
      if (a && typeof a._base === "function") { var b = a._base(); if (b) return String(b).replace(/\/+$/, ""); }
      if (a && a.config && a.config.apiBase) return String(a.config.apiBase).replace(/\/+$/, "");
    } catch (e) { }
    return DEFAULT_API_BASE;
  }
  function emit(name, detail) {
    try { W.dispatchEvent(new CustomEvent(name, { detail: detail || null })); } catch (e) { }
  }
  function mkErr(msg, code, cause) {
    var e = new Error(msg || "network"); e.code = code || "NETWORK"; if (cause) e.cause = cause; return e;
  }
  function isTransient(err) {
    if (!err) return true;
    if (err.mxmTransient === true) return true;
    var c = String(err.code || "");
    if (c === "NETWORK" || c === "TIMEOUT" || c === "EWOFFLINE") return true;
    var st = +err.status || 0;
    /* v4.3.135 TB-602: 토큰 갱신 실패(REFRESH_FAILED)가 5xx·429·상태 미상이면 transient 로 보아 outbox 를 지우지 않는다 */
    if (c === "REFRESH_FAILED" && (st === 0 || st >= 500 || st === 429)) return true;
    if (st >= 500 || st === 408 || st === 425 || st === 429) return true;
    if (/^http_5\d\d$/.test(c) || c === "rate_limited") return true;
    return false;
  }
  function withTimeout(promise, ms, code) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (done) return; done = true; reject(mkErr("요청 시간이 초과됐어요", code || "TIMEOUT")); }, Math.max(200, +(ms || 8000)));
      Promise.resolve(promise).then(function (v) { if (done) return; done = true; clearTimeout(t); resolve(v); },
        function (e) { if (done) return; done = true; clearTimeout(t); reject(e); });
    });
  }
  function hash32(str) {
    var h = 5381, s = String(str == null ? "" : str);
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(16);
  }

  /* ── 네트워크 상태 ────────────────────────────────────────────────── */
  function computeState() {
    /* v4.3.130 P1 (#mxm-net-pill 깜빡임): 단일 비핵심 GET 타임아웃 1회로 상태를 바꾸지 않는다.
       · navigator.onLine === false → 즉시 offline
       · 연속 2회 이상 실패(failStreak/probeFailStreak >= 2) → offline(알약)
       · 연속 2회 이상 느린 프로브(slowStreak >= 2) → slow(알약 없음, 상태만) */
    if (!navOnline) return "offline";
    if (failStreak >= 2) return "offline";
    if (probeFailStreak >= PROBE_OFFLINE_STREAK) return "offline";
    if (probeLatency > SLOW_MS && slowStreak >= 2) return "slow";
    return "online";
  }
  function updateState(why) {
    var next = computeState();
    if (next === state) { try { D.documentElement.dataset.netState = state; } catch (e) { } return state; }
    var prev = state; state = next;
    try { D.documentElement.dataset.netState = state; } catch (e) { }
    emit("mxmnet:state", { prev: prev, next: next, why: why || "" });
    try { if (W.__mrDiag) W.__mrDiag("net.state", { p: prev, n: next, w: why || "" }); } catch (e) { }
    applyBanner(prev, next);
    /* v4.3.132: 터널 복구(offline → online/slow) — 복구 시점에 끊겨 있던 flush 예약을 다시 세운다.
       (예전에는 프로브 성공으로 online 이 돼도 outbox 가 "전송 대기 중" 그대로 남았다) */
    if (prev === "offline" && next !== "offline") { try { if (outboxCount() > 0) scheduleFlush(400); } catch (e) { } }
    return state;
  }

  /* ── 알약 배너 (비차단 · pointer-events:none) ─────────────────────── */
  function ensurePill() {
    try {
      if (pill && pill.isConnected) return pill;
      if (!D.body) return null;
      pill = D.getElementById("mxm-net-pill");
      if (!pill) {
        pill = D.createElement("div");
        pill.id = "mxm-net-pill";
        pill.className = "mxm-net-pill";
        pill.setAttribute("role", "status");
        pill.setAttribute("aria-live", "polite");
        pill.setAttribute("aria-atomic", "true");
        pill.dataset.mode = "idle";
        var dot = D.createElement("span"); dot.className = "mxm-net-dot"; dot.setAttribute("aria-hidden", "true");
        var tx = D.createElement("span"); tx.className = "mxm-net-tx";
        pill.appendChild(dot); pill.appendChild(tx);
        D.body.appendChild(pill);
      }
      pillTxt = pill.querySelector(".mxm-net-tx");
      return pill;
    } catch (e) { return null; }
  }
  /* v4.3.129 P0: 알약을 상단 헤더바(#topbar) 아래에 둔다 — 헤더 제목·버튼을 절대 가리지 않는다
     v4.3.130: 홈 지도 화면에서는 HUD 첫 줄(#map-top, 0원·20만원 남음·0km) 아래(bottom+6px)로 내려 HUD 통계도 0px 가린다 */
  function placePillBelowHeader() {
    try {
      var top = 0;
      var tb = D.getElementById("topbar");
      if (tb) {
        var r = tb.getBoundingClientRect();
        if (r && r.height > 0 && r.bottom > 0) top = Math.round(r.bottom) + 8;
      }
      try {
        var sm = D.getElementById("screen-map");
        var mapActive = !!(sm && sm.classList.contains("active") && sm.offsetParent !== null && sm.getBoundingClientRect().height > 0);
        if (mapActive) {
          var hud = D.getElementById("map-top") || D.getElementById("map-iocard");
          if (hud) {
            var hr = hud.getBoundingClientRect();
            if (hr && hr.height > 0 && hr.bottom > 0) {
              var below = Math.round(hr.bottom) + 6;
              if (below > top) top = below;
            }
          }
          /* v4.3.130: 기능 팁 첫 칩(#map-feature-tips)이 보이면 그 아래로 내려 칩을 가리지 않는다 */
          var tip = D.getElementById("map-feature-tips");
          if (tip && tip.offsetParent !== null && !tip.classList.contains("mft-off")) { var tr = tip.getBoundingClientRect(); if (tr && tr.height > 0 && tr.bottom > 0 && Math.round(tr.bottom) + 6 > top) top = Math.round(tr.bottom) + 6; }
        }
      } catch (e2) { }
      if (top > 0) D.documentElement.style.setProperty("--mxm-net-pill-top", top + "px");
      else D.documentElement.style.removeProperty("--mxm-net-pill-top");
    } catch (e) { }
  }
  function showPill(mode, text) {
    var p = ensurePill(); if (!p) return;
    try {
      placePillBelowHeader();
      clearTimeout(hideTimer); clearTimeout(flashTimer);
      if (pillTxt) pillTxt.textContent = text;
      p.dataset.mode = mode;
      p.classList.toggle("is-ok", mode === "reconnected");
      p.classList.add("is-show");
      p.setAttribute("aria-hidden", "false");
    } catch (e) { }
  }
  function hidePill() {
    var p = ensurePill(); if (!p) return;
    try { p.classList.remove("is-show", "is-ok"); p.dataset.mode = "idle"; p.setAttribute("aria-hidden", "true"); } catch (e) { }
  }
  function applyBanner(prev, next) {
    try {
      var tNow = now();
      if (next === "offline") {
        /* v4.3.133: 방금(3분 안) 회복 배너를 띄운 불안정 회선이면 같은 알약을 반복 표시하지 않는다(상태·아웃박스는 그대로 동작) */
        if (lastRecoverShownAt && tNow - lastRecoverShownAt < BANNER_QUIET_MS) { hidePill(); return; }
        showPill("offline", TXT_OFF); return;
      }
      if (prev === "offline" && (next === "online" || next === "slow")) {
        /* v4.3.133: 3분 안의 연속 회복은 "다시 연결됐어요" 플래시를 반복하지 않는다 */
        if (lastRecoverShownAt && tNow - lastRecoverShownAt < BANNER_QUIET_MS) { hidePill(); return; }
        lastRecoverShownAt = tNow;
        showPill("reconnected", TXT_OK);
        flashTimer = setTimeout(function () {
          try { if (state !== "offline") hidePill(); } catch (e) { }
        }, FLASH_MS);
        return;
      }
      if (next === "online" && prev !== "offline") { clearTimeout(hideTimer); hidePill(); }
      /* slow(불안정)은 약속된 오프라인 배너를 띄우지 않는다 — 상태만 노출 */
      if (next === "slow" && prev !== "offline") hidePill();
    } catch (e) { }
  }

  /* ── 도달성 프로브 ────────────────────────────────────────────────── */
  function probeNow() {
    return new Promise(function (resolve) {
      if (!navOnline) { resolve(false); return; }
      var base = apiBase();
      if (!base) { resolve(true); return; }
      stats.probes += 1;
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var t0 = now(), finished = false;
      var timer = setTimeout(function () { try { if (ctrl) ctrl.abort(); } catch (e) { } }, T_PROBE_TIMEOUT);
      var done = function (ok) {
        if (finished) return; finished = true;
        clearTimeout(timer); lastProbeAt = now();
        if (ok) { stats.probeOk += 1; } else { stats.probeFail += 1; }
        resolve(ok);
      };
      try {
        fetch(base + "/api/notice", { method: "GET", cache: "no-store", signal: ctrl ? ctrl.signal : undefined }).then(function () {
          probeLatency = now() - t0; reach = true; failStreak = 0; probeFailStreak = 0; slowStreak = probeLatency > SLOW_MS ? slowStreak + 1 : 0; updateState("probe_ok"); done(true);
        }, function () {
          probeLatency = 0; reach = false; probeFailStreak = Math.min(5, probeFailStreak + 1); slowStreak = 0; updateState("probe_fail"); done(false);
        });
      } catch (e) { probeLatency = 0; reach = false; probeFailStreak = Math.min(5, probeFailStreak + 1); slowStreak = 0; updateState("probe_err"); done(false); }
    });
  }
  function scheduleProbe(delay) {
    try { clearTimeout(probeTimer); } catch (e) { }
    probeTimer = setTimeout(function () {
      if (!navOnline) return;
      try { if (D.visibilityState === "hidden") { scheduleProbe(8000); return; } } catch (e) { }
      probeNow().then(function (ok) {
        if (!navOnline) return;
        /* v4.3.132: 실패 직후 다음 프로브 간격만 단축(8s→3s) — 1회 실패 무시·연속 2회 오프라인 히스테리시스는 유지 */
        var next = (state === "online" && ok) ? PROBE_INTERVAL : (state === "offline" ? 4000 : (ok ? 8000 : 3000));
        scheduleProbe(next);
      });
    }, Math.max(200, delay || 0));
  }
  function noteNetworkFailure() {
    stats.fetchFail += 1;
    if (!navOnline) { updateState("fetch_fail_offline"); return; }
    failStreak = Math.min(5, failStreak + 1); reach = false;
    updateState("fetch_fail");
    scheduleProbe(1500);
  }
  function noteNetworkSuccess() {
    if (!navOnline) return;
    if (failStreak === 0 && reach === true && state === "online") return;
    failStreak = 0; probeFailStreak = 0; slowStreak = 0; reach = true; probeLatency = 0; updateState("fetch_ok");
  }

  /* ── fetch 래퍼(opt-in · 전역 fetch 교체 안 함) ────────────────────── */
  function doFetch(input, opts) {
    opts = opts || {};
    var timeoutMs = (opts.timeoutMs != null) ? +opts.timeoutMs : T_TIMEOUT;
    var external = opts.signal || null;
    var fetchOpts = {};
    for (var k in opts) {
      if (!Object.prototype.hasOwnProperty.call(opts, k)) continue;
      if (k === "timeoutMs" || k === "retries" || k === "retryDelayMs" || k === "signal" || k === "onRetry") continue;
      fetchOpts[k] = opts[k];
    }
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timedOut = false;
    var onExt = function () { try { if (ctrl) ctrl.abort(); } catch (e) { } };
    if (external && ctrl && external.addEventListener) { try { external.addEventListener("abort", onExt, { once: true }); } catch (e) { } }
    if (external && external.aborted) onExt();
    if (ctrl) fetchOpts.signal = ctrl.signal;
    var timer = ctrl ? setTimeout(function () { timedOut = true; try { ctrl.abort(); } catch (e) { } }, Math.max(150, timeoutMs)) : null;
    var cleanup = function () {
      if (timer) clearTimeout(timer);
      if (external && ctrl && external.removeEventListener) { try { external.removeEventListener("abort", onExt); } catch (e) { } }
    };
    return Promise.resolve().then(function () { return fetch(input, fetchOpts); }).then(function (res) {
      cleanup(); return res;
    }, function (err) {
      cleanup();
      if (external && external.aborted) throw mkErr("요청이 취소됐어요", "ABORTED", err);
      noteNetworkFailure();
      if (timedOut) throw mkErr("요청 시간이 초과됐어요", "TIMEOUT", err);
      throw mkErr("네트워크 연결을 확인해주세요.", "NETWORK", err);
    });
  }
  function retryableStatus(st) { return st === 408 || st === 425 || st === 429 || st === 500 || st === 502 || st === 503 || st === 504; }
  function fetchWithRetry(input, opts) {
    opts = opts || {};
    var method = String(opts.method || (input && typeof input === "object" && input.method) || "GET").toUpperCase();
    var idempotent = (method === "GET" || method === "HEAD" || method === "OPTIONS");
    var maxRetries = idempotent ? (opts.retries != null ? Math.max(0, Math.min(3, +opts.retries || 0)) : 2) : 0;
    var baseDelay = opts.retryDelayMs != null ? +opts.retryDelayMs : 400;
    var attempt = 0;
    function run() {
      return doFetch(input, opts).then(function (res) {
        noteNetworkSuccess();
        if (attempt < maxRetries && retryableStatus(res.status) && navOnline !== false && state !== "offline") {
          attempt += 1;
          try { if (typeof opts.onRetry === "function") opts.onRetry(attempt, res.status); } catch (e) { }
          return wait(backoff(attempt, baseDelay)).then(run);
        }
        return res;
      }, function (err) {
        var code = err && err.code;
        var canRetry = attempt < maxRetries && navOnline !== false && (code === "TIMEOUT" || code === "NETWORK") && !(opts.signal && opts.signal.aborted);
        /* 타임아웃이 이미 이어져 오프라인으로 판정된 상태면 더 기다리지 않는다 — 터널에서 매달리지 않게 */
        if (canRetry && code === "TIMEOUT" && state === "offline") canRetry = false;
        if (canRetry) {
          attempt += 1;
          try { if (typeof opts.onRetry === "function") opts.onRetry(attempt, code); } catch (e) { }
          return wait(backoff(attempt, baseDelay)).then(run);
        }
        throw err;
      });
    }
    function backoff(n, base) { return Math.min(4000, base * Math.pow(2, n - 1)) + Math.floor(Math.random() * 120); }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
    return run();
  }

  /* ── Offline Outbox ───────────────────────────────────────────────── */
  function readOutbox() {
    try { var a = JSON.parse(W.localStorage.getItem(LS_OUTBOX) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function writeOutbox(arr) {
    try { W.localStorage.setItem(LS_OUTBOX, JSON.stringify(arr)); return true; } catch (e) { return false; }
  }
  function pruneOutbox(arr) {
    var t = now(), out = [];
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i]; if (!e || !e.type || !e.id) continue;
      var ttl = e.ttlMs != null ? e.ttlMs : (TTL[e.type] || 86400000);
      if (t && t - (e.at || 0) > ttl) { stats.dropped += 1; continue; }
      /* v4.3.130 TB-304: 5회 초과해도 마지막 시도 후 RETRY_WINDOW_MS(10분) 안이면 보존 — 76초 만에 삭제되던 문제 방지 */
      if ((e.tries || 0) > MAX_TRIES && t - (e.lastTryAt || e.at || 0) > RETRY_WINDOW_MS) {
        stats.dropped += 1;
        emit("mxmnet:drop", { id: e.id, type: e.type, code: "max_tries" });
        continue;
      }
      out.push(e);
    }
    if (out.length > OUTBOX_MAX) out = out.slice(out.length - OUTBOX_MAX);
    return out;
  }
  function enqueue(entry) {
    if (!entry || !entry.type || !entry.id) return null;
    try {
      var list = pruneOutbox(readOutbox());
      var idx = -1;
      for (var i = 0; i < list.length; i++) if (list[i].id === entry.id) { idx = i; break; }
      if (idx >= 0) {
        if (entry.type === "garage" || entry.type === "profile" || entry.type === "settlement") {
          var prev = list[idx];
          list[idx] = { id: entry.id, type: entry.type, at: prev.at || now(), tries: 0, lastTryAt: 0, nextAt: 0, payload: entry.payload, ttlMs: entry.ttlMs != null ? entry.ttlMs : (TTL[entry.type] || 86400000) };   /* v4.3.130 TB-304: 새 payload 로 갱신하면 재시도 횟수 초기화 */
        } else { return list[idx]; } /* 채팅·진단은 같은 id = 같은 사건 → 중복 저장 안 함 */
      } else {
        list.push({ id: entry.id, type: entry.type, at: entry.at || now(), tries: 0, nextAt: 0, payload: entry.payload, ttlMs: entry.ttlMs != null ? entry.ttlMs : (TTL[entry.type] || 86400000) });
      }
      writeOutbox(list);
      emit("mxmnet:queue", { id: entry.id, type: entry.type, count: list.length });
      if (state !== "offline") scheduleFlush(500);
      return entry;
    } catch (e) { return null; }
  }
  function removeById(id) {
    try {
      var list = pruneOutbox(readOutbox()).filter(function (e) { return e.id !== id; });
      writeOutbox(list);
    } catch (e) { }
  }
  function outboxCount() { return pruneOutbox(readOutbox()).length; }
  function nextDueAt() {
    var list = pruneOutbox(readOutbox()), min = 0;
    for (var i = 0; i < list.length; i++) { var t = list[i].nextAt || 0; if (!min || t < min) min = t; }
    return min;
  }
  function scheduleFlush(ms) {
    try { clearTimeout(flushTimer); } catch (e) { }
    if (state === "offline") return;
    flushTimer = setTimeout(function () {
      try { flushNow().catch(function () { }); } catch (e) { }
    }, Math.max(200, ms || 300));
  }

  /* ── 타입별 전송 ──────────────────────────────────────────────────── */
  function sendChatEntry(e) {
    var a = authObj();
    if (!a || typeof a.chatSend !== "function" || !isSignedIn()) throw mkErr("로그인이 필요해요", "auth_required");
    var p = e.payload || {};
    var pr = p.community ? a.communitySend(p.region, p.text, e.id, p.district || undefined) : a.chatSend(p.region, p.text, e.id, p.district || undefined);
    return withTimeout(pr, 8000, "TIMEOUT").then(function (r) { return (r && r.message) || r || { ok: true }; });
  }
  function trimDiag(p) {
    var o = {}; for (var k in p) { if (Object.prototype.hasOwnProperty.call(p, k)) o[k] = p[k]; }
    if (typeof o.logText === "string" && o.logText.length > 16000) o.logText = o.logText.slice(-16000);
    return o;
  }
  function diagEntryId(p) {
    p = p || {};
    var at = p.at || (p.analysis && p.analysis.generatedAt) || 0;
    var tag = String(p.reason || p.category || "");
    var msg = String(p.message || "").slice(0, 60);
    return "diag_" + String(at) + "_" + hash32(tag) + "_" + hash32(msg);
  }
  function directDiagSubmit(payload) {
    var base = apiBase();
    return doFetch(base + "/api/diag/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), timeoutMs: 8000 }).then(function (r) {
      if (!r.ok) { var er = mkErr("HTTP " + r.status, "http_" + r.status); er.status = r.status; throw er; }
      return r.json().catch(function () { return { ok: true }; });
    });
  }
  function submitDiagPayload(payload) {
    var d = W.__MR_DIAG;
    if (d && typeof d.submitPayload === "function") { try { return Promise.resolve(d.submitPayload(payload)); } catch (e) { return Promise.reject(e); } }
    return directDiagSubmit(payload);
  }
  function sendDiagEntry(e) {
    return withTimeout(submitDiagPayload(e.payload || {}), 8000, "TIMEOUT").then(function (r) {
      try { removeLegacyDiag(e.id); } catch (x) { }
      return r || { ok: true };
    });
  }
  function removeLegacyDiag(id) {
    try {
      var arr = JSON.parse(W.localStorage.getItem(LS_LEGACY_DIAG) || "null");
      if (!Array.isArray(arr) || !arr.length) return;
      var left = arr.filter(function (p) { return diagEntryId(p) !== id; });
      if (left.length) W.localStorage.setItem(LS_LEGACY_DIAG, JSON.stringify(left.slice(-5)));
      else W.localStorage.removeItem(LS_LEGACY_DIAG);
    } catch (e) { }
  }
  function adoptLegacyDiag() {
    try {
      var arr = JSON.parse(W.localStorage.getItem(LS_LEGACY_DIAG) || "null");
      if (!Array.isArray(arr) || !arr.length) return;
      var list = pruneOutbox(readOutbox()), ids = {};
      for (var j = 0; j < list.length; j++) ids[list[j].id] = 1;
      var changed = false;
      for (var i = 0; i < arr.length; i++) {
        var p = arr[i]; if (!p || typeof p !== "object") continue;
        var id = diagEntryId(p); if (ids[id]) continue;
        list.push({ id: id, type: "diag", at: now(), tries: 0, nextAt: 0, payload: trimDiag(p), ttlMs: TTL.diag });
        ids[id] = 1; changed = true;
      }
      if (changed) writeOutbox(pruneOutbox(list));
    } catch (e) { }
  }
  function sendGarageEntry(e) {
    var a = authObj(); if (!a || typeof a.api !== "function") throw mkErr("로그인이 필요해요", "auth_required");
    var p = e.payload || {};
    var body = { theme: p.theme, placed: p.placed || {} };
    if (p.rev !== undefined && p.rev !== null) body.rev = p.rev;
    return withTimeout(a.api("/garage/state", { method: "PUT", body: body }), 8000, "TIMEOUT");
  }
  function sendProfileEntry(e) {
    var a = authObj(); if (!a || typeof a.patchMe !== "function") throw mkErr("로그인이 필요해요", "auth_required");
    var p = e.payload || {};
    return withTimeout(a.patchMe({ nickname: p.nickname, bike: p.bike }), 8000, "TIMEOUT");
  }
  function sendSettlementEntry(e) {
    var a = authObj(); if (!a || typeof a.api !== "function") throw mkErr("로그인이 필요해요", "auth_required");
    var p = e.payload || {};
    return withTimeout(a.api("/econ/shift-end", { method: "POST", body: { completedCount: p.completedCount, day: p.day } }), 8000, "TIMEOUT").then(function (r) {
      try { W.ECON && W.ECON.actions && W.ECON.actions.econRefreshFromServer && W.ECON.actions.econRefreshFromServer(); } catch (x) { }
      return r;
    });
  }
  function sendEntry(e) {
    switch (e.type) {
      case "chat": return sendChatEntry(e);
      case "diag": return sendDiagEntry(e);
      case "garage": return sendGarageEntry(e);
      case "profile": return sendProfileEntry(e);
      case "settlement": return sendSettlementEntry(e);
    }
    return Promise.reject(mkErr("알 수 없는 대기 항목", "unknown_type"));
  }

  /* ── 전송 후 UI 반영 ──────────────────────────────────────────────── */
  function afterSent(e, out) {
    stats.sent += 1; stats.lastSentAt = now();
    try {
      if (e.type === "chat") {
        var S = riders();
        if (S && S.backend && Array.isArray(S.backend.messages)) {
          var msgs = S.backend.messages, sid = out && out.id ? String(out.id) : "";
          var found = false;
          for (var i = msgs.length - 1; i >= 0; i--) {
            var m = msgs[i];
            if (m && (m.clientMsgId === e.id || m.id === "pend_" + e.id)) {
              if (found) { msgs.splice(i, 1); continue; }
              found = true;
              m.pending = false; m.clientMsgId = e.id; m.queued = false;
              if (sid) { m.serverId = sid; m.id = "srv_" + sid; }
              var atN = out && (out.createdAt || out.at); if (atN) m.at = +atN;
            }
          }
          try { if (typeof S.backend._saveMessages === "function") S.backend._saveMessages(); } catch (x) { }
        }
        try { if (S && S.screen === "chat" && W.__rider && W.__rider.actions && typeof W.__rider.actions.renderChat === "function") W.__rider.actions.renderChat(); } catch (x) { }
        try { if (W.__mapChatHudBridge && typeof W.__mapChatHudBridge.notify === "function") W.__mapChatHudBridge.notify("sent"); } catch (x) { }
      }
    } catch (x) { }
  }

  /* ── flush (단일 실행 · 중복 전송 0) ──────────────────────────────── */
  function flushNow() {
    if (flushing) return flushing;
    if (state === "offline") return Promise.resolve({ sent: 0, failed: 0, remaining: outboxCount(), offline: true });
    var p = (function () {
      return new Promise(function (resolve) {
        try { adoptLegacyDiag(); } catch (e) { }
        var res = { sent: 0, failed: 0, remaining: 0 };
        var guard = 0;
        function step() {
          if (state === "offline") { res.remaining = outboxCount(); resolve(res); return; }
          if (guard++ > OUTBOX_MAX + 6) { res.remaining = outboxCount(); resolve(res); return; }
          var list = pruneOutbox(readOutbox());
          var e = null, t = now();
          for (var i = 0; i < list.length; i++) { if ((list[i].nextAt || 0) <= t) { e = list[i]; break; } }
          if (!e) { res.remaining = list.length; resolve(res); return; }
          Promise.resolve().then(function () { return sendEntry(e); }).then(function (out) {
            removeById(e.id);
            res.sent += 1;
            afterSent(e, out);
            emit("mxmnet:sent", { id: e.id, type: e.type });
            step();
          }, function (err) {
            if (isTransient(err)) {
              stats.flushFailed += 1;
              try {
                var cur = pruneOutbox(readOutbox());
                for (var j = 0; j < cur.length; j++) {
                  if (cur[j].id === e.id) {
                    cur[j].tries = (cur[j].tries || 0) + 1;
                    cur[j].lastTryAt = now();
                    cur[j].nextAt = now() + Math.min(BACKOFF_MAX_MS, 1500 * Math.pow(2, Math.min(8, cur[j].tries - 1))) + Math.floor(Math.random() * 250);   /* v4.3.130 TB-304: 지수 백오프 1.5s→3→6→12→24→48→96→192→300s 상한 */
                    break;
                  }
                }
                writeOutbox(cur);
              } catch (x) { }
              res.failed += 1; res.remaining = outboxCount();
              resolve(res); /* 네트워크가 안 되면 남은 것은 다음 기회에 */
              return;
            }
            stats.dropped += 1;
            removeById(e.id);
            res.failed += 1;
            emit("mxmnet:drop", { id: e.id, type: e.type, code: String((err && err.code) || "") });
            step();
          });
        }
        step();
      });
    })();
    flushing = p.then(function (r) {
      flushing = null; stats.lastFlushAt = now(); r.remaining = outboxCount();
      if (r.remaining > 0 && state !== "offline") {
        var due = nextDueAt(); var wait = due > now() ? due - now() : 400;
        scheduleFlush(Math.max(400, wait + 50));
      }
      return r;
    }, function (e) { flushing = null; return { sent: 0, failed: 0, remaining: outboxCount(), error: String((e && e.message) || e) }; });
    return flushing;
  }

  /* ── 큐에 넣기 (앱 훅에서 호출) ──────────────────────────────────── */
  function shouldQueueChat() {
    try { return state === "offline" || (!navOnline); } catch (e) { return false; }
  }
  function queueChat(opts) {
    opts = opts || {};
    var text = String(opts.text || "").trim().slice(0, 500); if (!text) return null;
    var S = riders(); if (!S) return null;
    var id = "c_" + now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
    var msg = {
      kind: "chat", id: "pend_" + id, clientMsgId: id,
      from: (S.profile && S.profile.id) || "me",
      name: (S.profile && S.profile.name) || "라이더",
      text: text, at: now(), mine: true, pending: true
    };
    try {
      S.backend = S.backend || {};
      if (!Array.isArray(S.backend.messages)) S.backend.messages = [];
      S.backend.messages = S.backend.messages.filter(function (m) { return !(m && m.clientMsgId === id); });
      S.backend.messages.push(msg);
      if (typeof S.backend._saveMessages === "function") { try { S.backend._saveMessages(); } catch (e) { } }
    } catch (e) { }
    enqueue({ id: id, type: "chat", payload: { text: text, region: String(opts.region || ""), community: !!opts.community, district: opts.district || "" }, ttlMs: TTL.chat });
    try { if (S.screen === "chat" && W.__rider && W.__rider.actions && typeof W.__rider.actions.renderChat === "function") W.__rider.actions.renderChat(); } catch (e) { }
    try { if (W.__mapChatHudBridge && typeof W.__mapChatHudBridge.notify === "function") W.__mapChatHudBridge.notify("pending"); } catch (e) { }
    return msg;
  }
  function queueDiag(payload) {
    var p = trimDiag(payload || {}); var id = diagEntryId(p);
    enqueue({ id: id, type: "diag", payload: p, ttlMs: TTL.diag });
    return id;
  }
  function submitDiag(payload, source) {
    if (!payload || typeof payload !== "object") return Promise.reject(mkErr("잘못된 요청", "bad_request"));
    if (state === "offline") { queueDiag(payload); return Promise.resolve({ ok: true, queued: true, source: source || "" }); }
    return submitDiagPayload(payload).then(function (r) { return { ok: true, payload: r, source: source || "" }; }, function (err) {
      if (isTransient(err)) { queueDiag(payload); return { ok: true, queued: true, source: source || "" }; }
      throw err;
    });
  }
  function queueGarage(obj) {
    obj = obj || {};
    return enqueue({ id: "garage_state", type: "garage", payload: { theme: obj.theme || "", placed: obj.placed || {}, rev: obj.rev === undefined ? null : obj.rev }, ttlMs: TTL.garage });
  }
  function queueProfile(obj) {
    obj = obj || {};
    return enqueue({ id: "profile_me", type: "profile", payload: { nickname: String(obj.nickname || "").slice(0, 20), bike: String(obj.bike || "").slice(0, 20) }, ttlMs: TTL.profile });
  }
  function queueSettlement(obj) {
    obj = obj || {};
    var day = String(obj.day || "");
    return enqueue({ id: "shift_" + day, type: "settlement", payload: { completedCount: Math.max(0, Math.floor(+obj.completedCount || 0)), day: day }, ttlMs: TTL.settlement });
  }

  /* ── 부팅 시 대기 중 채팅 복원 ──────────────────────────────────── */
  function rehydratePending() {
    try {
      var S = riders(); if (!S || !S.backend) return;
      var list = pruneOutbox(readOutbox()), active = {};
      for (var i = 0; i < list.length; i++) if (list[i].type === "chat") active[list[i].id] = list[i];
      if (Array.isArray(S.backend.messages)) {
        var msgs = S.backend.messages, changed = false;
        for (var j = msgs.length - 1; j >= 0; j--) {
          var m = msgs[j];
          if (m && m.pending && m.clientMsgId && !active[m.clientMsgId]) { msgs.splice(j, 1); changed = true; }
        }
        for (var id in active) {
          if (!Object.prototype.hasOwnProperty.call(active, id)) continue;
          var e = active[id];
          var has = false;
          for (var k = 0; k < msgs.length; k++) if (msgs[k] && (msgs[k].clientMsgId === id || msgs[k].id === "pend_" + id)) { has = true; break; }
          if (!has) {
            msgs.push({
              kind: "chat", id: "pend_" + id, clientMsgId: id,
              from: (S.profile && S.profile.id) || "me", name: (S.profile && S.profile.name) || "라이더",
              text: String((e.payload && e.payload.text) || ""), at: e.at || now(), mine: true, pending: true
            });
            changed = true;
          }
        }
        if (changed) { try { if (typeof S.backend._saveMessages === "function") S.backend._saveMessages(); } catch (x) { } try { if (S.screen === "chat" && W.__rider && W.__rider.actions && W.__rider.actions.renderChat) W.__rider.actions.renderChat(); } catch (x) { } }
      }
    } catch (e) { }
  }

  /* ── 이벤트 연결 ──────────────────────────────────────────────────── */
  function onOnline() {
    navOnline = true; failStreak = 0; probeFailStreak = 0; slowStreak = 0; reach = null; probeLatency = 0;
    updateState("online_event");
    scheduleProbe(300);
    scheduleFlush(400);
  }
  function onOffline() {
    navOnline = false;
    try { clearTimeout(probeTimer); clearTimeout(flushTimer); } catch (e) { }
    updateState("offline_event");
  }
  function onVisible() {
    try {
      if (D.visibilityState !== "visible") return;
      placePillBelowHeader();
      if (!navOnline) return;
      if (now() - lastProbeAt > 6000) probeNow().then(function () { scheduleProbe(600); });
      rehydratePending();
      if (outboxCount() > 0) scheduleFlush(500);
    } catch (e) { }
  }
  try {
    W.addEventListener("online", onOnline);
    W.addEventListener("offline", onOffline);
    D.addEventListener("visibilitychange", onVisible);
    W.addEventListener("resize", placePillBelowHeader);
    W.addEventListener("orientationchange", function () { setTimeout(placePillBelowHeader, 250); });
  } catch (e) { }

  /* ── 시작 ─────────────────────────────────────────────────────────── */
  function onReady() {
    if (booted) return; booted = true;
    try {
      ensurePill();
      try { D.documentElement.dataset.netState = state; } catch (e) { }
      if (state === "offline") { showPill("offline", TXT_OFF); }
      rehydratePending();
      adoptLegacyDiag();
      if (navOnline && state !== "offline") {
        probeNow().then(function () { if (outboxCount() > 0) scheduleFlush(600); });
        if (outboxCount() > 0) scheduleFlush(900);
      }
      scheduleProbe(PROBE_INTERVAL);
    } catch (e) { }
  }
  function waitReady() {
    var tries = 0;
    (function loop() {
      tries += 1;
      try {
        var r = D.documentElement && D.documentElement.dataset ? D.documentElement.dataset.ready : "";
        if (r === "1" && riders()) { onReady(); return; }
      } catch (e) { }
      if (tries < 1200) setTimeout(loop, 150);
    })();
  }
  (function init() {
    try {
      if (D.body) ensurePill();
      else D.addEventListener("DOMContentLoaded", function () { try { ensurePill(); if (state === "offline") showPill("offline", TXT_OFF); } catch (e) { } }, { once: true });
      if (state === "offline") showPill("offline", TXT_OFF);
    } catch (e) { }
    waitReady();
  })();

  /* ── 공개 API ─────────────────────────────────────────────────────── */
  var API = {
    version: VERSION,
    config: { timeoutMs: T_TIMEOUT, probeTimeoutMs: T_PROBE_TIMEOUT, probeIntervalMs: PROBE_INTERVAL, slowMs: SLOW_MS, flashMs: FLASH_MS, outboxMax: OUTBOX_MAX, maxTries: MAX_TRIES },
    apiBase: apiBase,
    isOnline: function () { return state === "online"; },
    isSlow: function () { return state === "slow"; },
    isOffline: function () { return state === "offline"; },
    probeNow: probeNow,
    placePillBelowHeader: placePillBelowHeader,
    fetchOnce: doFetch,
    fetchWithRetry: fetchWithRetry,
    fetchJSON: function (input, opts) {
      return fetchWithRetry(input, opts).then(function (r) {
        if (!r.ok) { var er = mkErr("HTTP " + r.status, "http_" + r.status); er.status = r.status; throw er; }
        return r.json();
      });
    },
    noteNetworkFailure: noteNetworkFailure,
    flushNow: flushNow,
    shouldQueueChat: shouldQueueChat,
    queueChat: queueChat,
    queueDiag: queueDiag,
    submitDiag: submitDiag,
    queueGarage: queueGarage,
    queueProfile: queueProfile,
    queueSettlement: queueSettlement,
    outbox: {
      list: function () { return pruneOutbox(readOutbox()); },
      count: outboxCount,
      enqueue: enqueue,
      remove: removeById,
      clear: function () { try { W.localStorage.removeItem(LS_OUTBOX); } catch (e) { } },
      flush: flushNow
    },
    stats: function () {
      return {
        state: state, navOnline: navOnline, reach: reach, probeLatency: probeLatency, failStreak: failStreak,
        lastProbeAt: lastProbeAt, outbox: outboxCount(), probes: stats.probes, probeOk: stats.probeOk, probeFail: stats.probeFail, failStreak: failStreak, probeFailStreak: probeFailStreak, slowStreak: slowStreak,
        fetchFail: stats.fetchFail, sent: stats.sent, flushFailed: stats.flushFailed, dropped: stats.dropped,
        lastFlushAt: stats.lastFlushAt, lastSentAt: stats.lastSentAt, flushing: !!flushing
      };
    }
  };
  try {
    Object.defineProperty(API, "state", { get: function () { return state; }, enumerable: true });
  } catch (e) { }
  W.MXMNet = API;
})();
