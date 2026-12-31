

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

   
  var TK_LS = "rider_ticket_state_404_v1";
  var TK_BACKOFF_MS = 7 * 24 * 3600 * 1000;
  function ticketBlockedUntil() {
    try { var r = lsGet(TK_LS, null); if (r && +r.until > Date.now()) return +r.until; } catch (e) {}
    return 0;
  }
  function ticketMark404() {
    try { if (ticketBlockedUntil() <= Date.now()) lsSet(TK_LS, { at: Date.now(), until: Date.now() + TK_BACKOFF_MS, reason: "http_404" }); } catch (e) {}
  }
  function err404() { var e = new Error("http_404 (cached backoff — Worker 미배포)"); e.status = 404; e.code = "http_404"; return e; }
  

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
   
  function watchTicketStopped() {
    try {
      var TG = window.TicketGift;
      if (TG && TG.pollStopped && TG.pollStopped()) ticketMark404();
    } catch (e) {}
  }

   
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
       
      if (s.driving && s.trip && s.trip.active) kmState.manualStopWhileDriving = true;
      else kmState.manualStopWhileDriving = false;
    }, true);
  }

   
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

   
  var patchN = 0;
  function boot() {
    S = st(); A = act();
    if (!S || !A) return false;
    STATS.started = 1;
    ensureDriveModeGps();
    bindKmManualStop();
    attachNative();
     
    patchTicketApi(); watchTicketStopped();
    try { window.__LIVE114 = { version: VERSION, stats: STATS, ticketBlockedUntil: ticketBlockedUntil, ticketMark404: ticketMark404, sanitizeA11yPayload: sanitizeA11yPayload, attachNative: attachNative, pruneStaleInflight: pruneStaleInflight, kmState: kmState, _resetA11yMem: function () { a11yMem = { seenIds: {}, lastAcceptAt: 0, pendingHeadingAt: 0 }; } }; } catch (e) {}
    setInterval(function () {
      try { watchTicketStopped(); } catch (e) {}
      try { if (!patchN) { if (attachNative()) patchN = 1; } } catch (e) {}
      try { kmTick(); } catch (e) {}
      try { guardNewsTicker(); } catch (e) {}
      try { pruneStaleInflight(); } catch (e) {}
    }, 1000);   /* v4.3.124: 400ms → 1000ms */
    try { setTimeout(function () { watchTicketStopped(); kmTick(); }, 50); } catch (e) {}
    

    var nudgeTips = function () {
      try { if (window.__MFTSlim && typeof window.__MFTSlim.apply === "function") window.__MFTSlim.apply(true); } catch (e) {}
      try { var _s = st(); if (_s && _s.screen === "drive" && A && typeof A.renderLedger === "function") A.renderLedger(); } catch (e) {}
      try { var FA = window.__fontInsInfoV43112Api; if (FA) { if (FA.pass) FA.pass(); if (FA.sweep) FA.sweep(); } } catch (e) {}
    };
    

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
    var t = setInterval(function () { n += 1; if (boot() || n > 600) clearInterval(t); }, 300);
  })();
})();
