

(function () {
  "use strict";
  if (window.__QL110) return;

  var VERSION = "4.3.110";
  var LS_KEY = "rider_quest_loop_v43110";

   
  var RPM_DAILY_CAP = 250;    
  var XP_DAILY_CAP = 300;     
  var REWARD = {
    q_safe10: { rpm: 20, xp: 14 },
    q_cam5: { rpm: 20, xp: 10 },
    q_pin1: { rpm: 10, xp: 6 },
    allclear: { rpm: 55, xp: 12 },
    chosen: { rpm: 45, xp: 18 }
  };
  var XP = {
    camPerfect: 1,
    fuelSave: 12,
    radio30: 15,
    stampNew: 6,
    stampAgain: 1
  };
  var COMBO_TIERS = [
    { min: 0, mult: 1.0, label: "×1.0" },
    { min: 1, mult: 1.2, label: "×1.2" },
    { min: 3, mult: 1.5, label: "×1.5" },
    { min: 5, mult: 2.0, label: "×2.0" }
  ];
  var COMBO_MILESTONES = { 3: 20, 5: 40, 10: 80, 30: 150 };  
  var CAM_BADGES = [
    { id: "cam_perfect_5", need: 5, name: "단속 퍼펙트 5연속" },
    { id: "cam_perfect_10", need: 10, name: "단속 퍼펙트 10연속" },
    { id: "cam_perfect_20", need: 20, name: "단속 퍼펙트 20연속" },
    { id: "cam_perfect_50", need: 50, name: "단속 퍼펙트 50연속" }
  ];
  var WX = [
    { key: "rain", label: "비", icon: "🌧️", title: "우중의 질주자", need: 3 },
    { key: "snow", label: "눈", icon: "🌨️", title: "설원의 배달부", need: 1 },
    { key: "wind", label: "강풍", icon: "🌪️", title: "강풍의 지배자", need: 3 },
    { key: "cold", label: "한파", icon: "🥶", title: "한파의 정복자", need: 3 },
    { key: "heat", label: "폭염", icon: "🥵", title: "폭염의 전설", need: 3 }
  ];
  var WX_MAP = {};
  WX.forEach(function (w) { WX_MAP[w.key] = w; });

  var DAILY = [
    { id: "q_safe10", icon: "🛡️", title: "안전 95점+ 10km", sub: "안전점수 95점 이상 유지하며 10km", need: 10, unit: "km" },
    { id: "q_cam5", icon: "📸", title: "단속 5곳 무위반", sub: "단속카메라 5곳 PERFECT 통과", need: 5, unit: "곳" },
    { id: "q_pin1", icon: "📌", title: "핀·팁 1회 확인", sub: "저장 핀 · 현장 팁 · 장소 상세 1번 열기", need: 1, unit: "회" }
  ];
  var CHALLENGES = [
    { id: "c_nospeed10", icon: "🛵", title: "무과속 10km", short: "무과속", sub: "과속 없이 10km · 안전 95점+" },
    { id: "c_cam5", icon: "📸", title: "단속 PERFECT 5곳", short: "PERFECT", sub: "단속카메라 5곳 규정 속도로 통과" },
    { id: "c_nightwx30", icon: "🌙", title: "야간·악천후 30분", short: "야간·악천후", sub: "밤(22~06시) 또는 악천후 중 30분" },
    { id: "c_fuel1", icon: "⛽", title: "최저가 주유 1회", short: "최저가 주유", sub: "동네 평균보다 싼 주유소에서 주유 기록" }
  ];
  var CH_MAP = {};
  CHALLENGES.forEach(function (c) { CH_MAP[c.id] = c; });

  var STAMP_MASTER_N = 5;    
  var STAMP_TOTAL = 274;     
  var SEOUL_TOTAL = 25;

   
  function pad2(n) { return String(n).padStart(2, "0"); }
  function kstDate(ms) { var d = new Date((ms || Date.now()) + 9 * 3600 * 1000); return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate()); }
  function kstHour(ms) { return new Date((ms || Date.now()) + 9 * 3600 * 1000).getUTCHours(); }
  function kstMinute(ms) { var d = new Date((ms || Date.now()) + 9 * 3600 * 1000); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
  function nfmt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function clampNum(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function toast(msg, type) { try { if (window.__rider && window.__rider.toast) window.__rider.toast(msg, type || ""); } catch (e) {} }
  function sfx(name) { try { if (window.__rider && window.__rider.actions && window.__rider.actions.sfx) window.__rider.actions.sfx(name); } catch (e) {} }
  function appS() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
  function havKm(lat1, lng1, lat2, lng2) {
    var R = 6371, toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad, dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

   
  function dayKey() {
    try {
      var f = window.__rider && window.__rider.v43109 && window.__rider.v43109.todayKeyBiz;
      if (typeof f === "function") { var k = f(); if (k) return String(k); }
    } catch (e) {}
    return kstDate();
  }

   
  function lsGet() {
    try { if (window.DualMode77 && typeof window.DualMode77.lsGet === "function") { var r = window.DualMode77.lsGet(LS_KEY); if (r != null) return r; } } catch (e) {}
    try { return localStorage.getItem(LS_KEY); } catch (e) { return null; }
  }
  function lsSet(v) {
    var s = JSON.stringify(v);
    try { if (window.DualMode77 && typeof window.DualMode77.lsSet === "function") { window.DualMode77.lsSet(LS_KEY, s); return; } } catch (e) {}
    try { localStorage.setItem(LS_KEY, s); } catch (e) {}
  }

  function freshToday(day) {
    return {
      day: day || "",
      safeKm95: 0, camPerfect: 0, pinTip: 0, pinTipKind: "", nightWxSec: 0, fuelSaveCount: 0,
      noSpeedKm: 0, noSpeedBest: 0, noSpeedNotified: 0, noSpeedEverNotified: false,
      radioSec: 0, radioDone: false,
      wxSec: 0, wxBuffed: false, wxKind: "",
      chosen: "", chosenDone: false, chosenAt: 0, gateSkipped: false,
      claimed: {}, notified: {},
      rpmIssued: 0, xpEarned: 0,
      driveSec: 0, driveKm: 0,
      camOver: 0
    };
  }
  function blank() {
    return {
      v: 1, day: "",
      today: freshToday(""),
      combo: { streak: 0, best: 0, lastEndAt: 0, brokenAt: 0, lastReason: "", milestones: {} },
      camPerfect: { streak: 0, best: 0 },
      noSpeed: { bestEver: 0, bestDay: "", bestEverAt: 0 },
      fuel: { totalSaved: 0, count: 0, lastAt: 0, lastSave: 0, lastStation: "" },
      radio: { totalSec: 0, doneDays: 0 },
      stamps: {},
      weatherDays: {},
      weatherDaysSeen: {},
      titles: {},
      badges: {},
      xp: 0,
      log: [],
      pending: {}
    };
  }
  function loadState() {
    var raw = null; try { raw = lsGet(); } catch (e) {}
    var o = null; try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    var b = blank();
    if (!o || typeof o !== "object" || o.v !== 1) return b;
    Object.keys(b).forEach(function (k) { if (o[k] === undefined) o[k] = b[k]; });
    ["combo", "camPerfect", "noSpeed", "fuel", "radio"].forEach(function (k) {
      if (!o[k] || typeof o[k] !== "object") { o[k] = b[k]; return; }
      Object.keys(b[k]).forEach(function (kk) { if (o[k][kk] === undefined) o[k][kk] = b[k][kk]; });
    });
    if (!o.stamps || typeof o.stamps !== "object") o.stamps = {};
    if (!o.weatherDays || typeof o.weatherDays !== "object") o.weatherDays = {};
    if (!o.weatherDaysSeen || typeof o.weatherDaysSeen !== "object") o.weatherDaysSeen = {};
    if (!o.titles || typeof o.titles !== "object") o.titles = {};
    if (!o.badges || typeof o.badges !== "object") o.badges = {};
    if (!Array.isArray(o.log)) o.log = [];
    if (!o.pending || typeof o.pending !== "object" || Array.isArray(o.pending)) o.pending = {};
    Object.keys(o.pending).forEach(function (pk) { if (o.pending[pk] && typeof o.pending[pk] === "object") o.pending[pk].busy = false; });
    if (!o.today || typeof o.today !== "object" || typeof o.today !== "object") o.today = freshToday(o.day || "");
    var ft = freshToday(o.today.day || "");
    Object.keys(ft).forEach(function (k) { if (o.today[k] === undefined || o.today[k] === null) o.today[k] = ft[k]; });
    if (typeof o.today.claimed !== "object" || !o.today.claimed) o.today.claimed = {};
    if (typeof o.today.notified !== "object" || !o.today.notified) o.today.notified = {};
    return o;
  }

  var st = null;
  var inited = false;

  function save() { try { lsSet(st); } catch (e) {} }

  function pushLog(kind, amount, reason, extra) {
    try {
      var row = { at: Date.now(), kind: kind, amount: amount, reason: String(reason || "").slice(0, 60) };
      if (extra) { for (var k in extra) if (extra.hasOwnProperty(k)) row[k] = extra[k]; }
      st.log.unshift(row);
      if (st.log.length > 40) st.log.length = 40;
    } catch (e) {}
  }

  function ensureInit() {
    if (inited && st) return true;
    st = loadState();
    inited = true;
    ensureDay();
    return true;
  }

  function ensureDay() {
    if (!st) return true;
    var dk = dayKey();
    if (st.day !== dk) {
      st.day = dk;
      st.today = freshToday(dk);
      st.pending = {};
      save();
      return true;
    }
    return false;
  }

   
  function penOf(counts) {
    if (!counts) return 0;
    return (Number(counts.harshStart) || 0) * 4 + (Number(counts.harshAccel) || 0) * 3 + (Number(counts.harshBrake) || 0) * 5 + (Number(counts.phoneUse) || 0) * 8;
  }
  function scoreFromCounts(counts) { return clampNum(100 - penOf(counts), 0, 100); }
  function todayScore(S) {
    S = S || appS();
    try { return scoreFromCounts(S && S.today && S.today.counts); } catch (e) { return 100; }
  }

   
  function comboMultFor(streak) {
    var s = Math.max(0, Math.floor(Number(streak) || 0));
    var out = COMBO_TIERS[0];
    for (var i = 0; i < COMBO_TIERS.length; i += 1) { if (s >= COMBO_TIERS[i].min) out = COMBO_TIERS[i]; }
    return out;
  }
  function comboNow() {
    var s = Math.max(0, Math.floor(Number(st.combo.streak) || 0));
    var t = comboMultFor(s);
    var nextAt = 0;
    for (var i = 0; i < COMBO_TIERS.length; i += 1) { if (COMBO_TIERS[i].min > s) { nextAt = COMBO_TIERS[i].min; break; } }
    return { streak: s, best: Math.max(0, Math.floor(Number(st.combo.best) || 0)), mult: t.mult, label: t.label, nextAt: nextAt, nextIn: nextAt ? Math.max(0, nextAt - s) : 0 };
  }
  function resetCombo(reason, now) {
    var before = Math.max(0, Math.floor(Number(st.combo.streak) || 0));
    st.combo.streak = 0;
    st.combo.brokenAt = now || Date.now();
    st.combo.lastReason = String(reason || "").slice(0, 40);
    save();
    if (before > 0) toast("💥 무사고 콤보 리셋 — " + (reason || "감점 발생"), "err");
    renderHud(true);
  }

   
  var SNOW_CODES = [71, 73, 75, 77, 85, 86];
  function weatherKind(w) {
    try {
      if (w === undefined) { var S = appS(); w = S && S.weather; }
      if (!w) return "";
      var code = Number(w.code) || 0;
      var h0 = (Array.isArray(w.hourly) && w.hourly[0]) || null;
      var hCode = h0 ? (Number(h0.code) || 0) : 0;
      var snow = !!(w.first && w.first.snow) || SNOW_CODES.indexOf(code) >= 0 || (h0 && ((Number(h0.snow) || 0) >= 0.1 || SNOW_CODES.indexOf(hCode) >= 0));
      if (snow) return "snow";
      var rain = (Number(w.nowPrecip) || 0) >= 0.05 || !!(w.first && w.first.rain) || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ||
        (h0 && ((Number(h0.precip) || 0) >= 0.1 || (hCode >= 51 && hCode <= 67) || (hCode >= 80 && hCode <= 82)));
      if (rain) return "rain";
      var wind = Number(w.wind);
      if (isFinite(wind) && wind >= 10) return "wind";
      var t = w.temp != null ? Number(w.temp) : (h0 && h0.temp != null ? Number(h0.temp) : null);
      if (t != null && isFinite(t)) {
        if (t <= -3) return "cold";
        if (t >= 33) return "heat";
      }
      return "";
    } catch (e) { return ""; }
  }
  function wxActiveNow() { return st.today.wxBuffed ? (st.today.wxKind || weatherKind()) : ""; }
  function xpWeatherMult() { return st.today.wxBuffed ? 2 : 1; }

  function registerWeatherDay(kind) {
    if (!kind) return;
    var seen = st.weatherDaysSeen[st.day] || {};
    if (seen[kind]) return;
    seen[kind] = Date.now();
    st.weatherDaysSeen[st.day] = seen;
     
    var ks = Object.keys(st.weatherDaysSeen).sort();
    if (ks.length > 400) { for (var i = 0; i < ks.length - 400; i += 1) delete st.weatherDaysSeen[ks[i]]; }
    st.weatherDays[kind] = (Number(st.weatherDays[kind]) || 0) + 1;
    var def = WX_MAP[kind];
    if (def && st.weatherDays[kind] >= def.need && !st.titles["wx_" + kind]) {
      st.titles["wx_" + kind] = Date.now();
      toast("🏅 한정 날씨 칭호 획득 — [" + def.title + "]", "ok");
      sfx("double");
    }
  }

   
  function comboMultNow() { return comboNow().mult; }

  function addXp(base, reason, opts) {
    opts = opts || {};
    var b = Number(base) || 0;
    if (b <= 0) return 0;
    var mult = opts.noCombo ? 1 : comboMultNow();
    var amt = Math.round(b * mult * xpWeatherMult());
    if (amt <= 0) return 0;
    var remain = XP_DAILY_CAP - (Number(st.today.xpEarned) || 0);
    amt = Math.max(0, Math.min(amt, remain));
    if (amt <= 0) return 0;
    st.xp = Math.max(0, Math.round(Number(st.xp) || 0)) + amt;
    st.today.xpEarned = (Number(st.today.xpEarned) || 0) + amt;
    pushLog("xp", amt, reason);
    save();
    return amt;
  }

  /* v4.3.123 (Worker v1.0.34): 퀘스트 보드 RPM 로그인 실지급 — POST /api/econ/quest-claim 연동
   *  · 로그인 계정: econAwardRpm 이 Promise<결과> 를 반환 → 서버 응답(applyServerState 포함)을 settleClaim 이 반영
   *  · 네트워크·5xx·429·403 not_earned: 같은 날 안에서 자동 재시도(서버 멱등키가 중복 지급 0 보장) · 소진 시 claimed 롤백
   *  · 중복 방지: st.pending 키(day|refKey) 로 같은 보상 1회만 요청 + economy _questInflight + 서버 idempotency (3중) */
  var CLAIM_RETRY_MS = 15000;
  var CLAIM_NOT_EARNED_MS = 30000;
  var CLAIM_MAX_TRIES = 8;
  var claimRetryBusy = false;
  function pendingMap() { if (!st.pending || typeof st.pending !== "object") st.pending = {}; return st.pending; }
  function pendingKeyOf(day, refKey) { return String(day) + "|" + String(refKey || ""); }
  function pendingSum() {
    var pm = pendingMap(), s = 0;
    for (var k in pm) if (Object.prototype.hasOwnProperty.call(pm, k)) s += Math.max(0, Number(pm[k] && pm[k].amt) || 0);
    return s;
  }
  function reconcileIssued(serverUsed, day) {
    if (typeof serverUsed !== "number" || !isFinite(serverUsed)) return false;
    if (day && day !== st.day) return false;
    st.today.rpmIssued = Math.max(0, Math.round(serverUsed) + pendingSum());
    return true;
  }
  function findLogByRef(refKey) {
    var ref = String(refKey || "");
    for (var i = 0; i < st.log.length; i += 1) {
      var r = st.log[i];
      if (r && r.kind === "rpm" && r.ref === ref) return r;
    }
    return null;
  }
  function rollbackClaim(refKey) {
    var rk = String(refKey || "");
    try {
      if (rk.indexOf("daily:") === 0) delete st.today.claimed[rk.slice(6)];
      else if (rk === "allclear") delete st.today.claimed.allclear;
      else if (rk.indexOf("chosen:") === 0) delete st.today.claimed.chosen;
      else if (rk.indexOf("combo_ms:") === 0) delete st.combo.milestones[Number(rk.slice(8))];
    } catch (e) {}
  }
  function claimErrText(out) {
    var c = (out && out.code) || "";
    if (c === "not_earned") {
      var pr = (out && typeof out.progress === "number") ? out.progress : null;
      var nd = (out && typeof out.need === "number" && out.need > 0) ? out.need : 10;
      return "서버 무과속 주행 기록이 아직 " + nd + "km 미만이에요" + (pr != null ? " (" + pr + "/" + nd + "km)" : "") + " — 조금 뒤 자동으로 다시 확인할게요";
    }
    if (c === "day_mismatch") return "영업일이 바뀌었어요 — 다시 받아 주세요";
    if (c === "invalid_mult") return "보상 배수를 확인하지 못했어요 — 다시 시도해 주세요";
    if (c === "quest_not_found") return "이 보상은 서버에 등록되지 않았어요";
    if (c === "auth_required" || c === "session_replaced" || c === "REFRESH_FAILED" || c === "not_signed_in") return "로그인이 풀렸어요 — 다시 로그인하면 받을 수 있어요";
    if (c === "rate_limited") return "요청이 잠시 많았어요 — 자동으로 다시 시도할게요";
    if (c === "network" || c === "timeout" || c === "server_error" || /^http_5/.test(c)) return "연결이 불안정해요 — 자동으로 다시 시도할게요";
    return "보상 지급을 확인하지 못했어요 (" + (c || "error") + ")";
  }
  function settleClaim(pk, out) {
    var pm = pendingMap();
    var entry = pm[pk];
    if (!entry) return { ok: false, granted: 0, status: "expired", code: "" };
    entry.busy = false;
    var granted = 0;
    if (out && out.ok) {
      granted = Math.max(0, Math.round(Number(out.rpm) || 0));
      var status = out.already ? "already" : (granted > 0 ? "granted" : (out.capped ? "capped" : "zero"));
      delete pm[pk];
      if (!reconcileIssued(typeof out.dailyUsed === "number" ? out.dailyUsed : null, entry.day)) {
        st.today.rpmIssued = Math.max(0, (Number(st.today.rpmIssued) || 0) - (Number(entry.amt) || 0) + granted);
      }
      var lg = findLogByRef(entry.refKey);
      if (lg) {
        delete lg.pending;
        if (granted > 0) { lg.amount = granted; lg.ok = 1; }
        else if (out.already) { lg.already = 1; }
        else { lg.amount = 0; lg.capped = 1; }
      }
      save();
      try { renderHud(true); } catch (e) {}
      try { refreshBoard(); } catch (e) {}
      return { ok: true, granted: granted, status: status, already: !!out.already, capped: !!out.capped, code: "" };
    }
    var code = (out && out.code) || "error";
    var retryable = !!(out && out.retryable);
    var tries = Number(entry.tries) || 0;
    if (retryable && tries < CLAIM_MAX_TRIES) {
      entry.tries = tries + 1;
      var wait = (code === "not_earned") ? CLAIM_NOT_EARNED_MS : CLAIM_RETRY_MS;
      if (code === "rate_limited" && out.retryAfterSec) wait = Math.max(1000, Math.min(60000, Number(out.retryAfterSec) * 1000));
      if (entry.tries >= 3) wait = Math.max(wait, CLAIM_NOT_EARNED_MS * 2);
      entry.nextAt = Date.now() + wait;
      entry.busy = false;
      save();
      return { ok: false, granted: 0, status: "pending", retryable: true, code: code, progress: out && out.progress, need: out && out.need };
    }
    delete pm[pk];
    rollbackClaim(entry.refKey);
    st.today.rpmIssued = Math.max(0, (Number(st.today.rpmIssued) || 0) - (Number(entry.amt) || 0));
    var lg2 = findLogByRef(entry.refKey);
    if (lg2) { delete lg2.pending; lg2.amount = 0; lg2.failed = code; }
    save();
    try { renderHud(true); } catch (e) {}
    try { refreshBoard(); } catch (e) {}
    return { ok: false, granted: 0, status: "failed", retryable: false, code: code, progress: out && out.progress, need: out && out.need };
  }
  function claimOutcomeToast(mode, title, out, rx) {
    try {
      if (!out || out.status === "expired") return;
      if (out.status === "already") {
        if (mode === "daily" || mode === "milestone") toast("✅ " + title + " — 이미 받은 보상이에요", "");
        else if (mode === "allclear") toast("🎁 3줄 올클 보너스 — 이미 받은 보상이에요", "");
        else if (mode === "chosen") toast("🎉 오늘의 도전 — 이미 받은 보상이에요", "");
        return;
      }
      if (mode === "daily") {
        if (out.granted > 0) toast("✅ " + title + " 보상 수령 — +" + out.granted + " RPM · +" + rx + " XP", "ok");
        else if (out.status === "pending") toast("⏳ " + title + " — " + claimErrText(out), "");
        else if (out.status === "failed") toast("⚠️ " + title + " 보상 보류 — " + claimErrText(out), "err");
        else toast("✅ " + title + " 완료 — 오늘 RPM 상한 도달, +" + rx + " XP 지급", "ok");
      } else if (mode === "allclear") {
        if (out.granted > 0) toast("🎁 3줄 올클! +" + out.granted + " RPM · +" + rx + " XP", "ok");
        else if (out.status === "pending") toast("⏳ 3줄 올클 보너스 — " + claimErrText(out), "");
        else if (out.status === "failed") toast("⚠️ 3줄 올클 보너스 보류 — " + claimErrText(out), "err");
        else toast("🎁 3줄 올클! 오늘 RPM 상한 도달 — +" + rx + " XP 지급", "ok");
      } else if (mode === "chosen") {
        if (out.granted > 0) toast("🎉 오늘의 도전 완료 — " + title + "! +" + out.granted + " RPM · +" + rx + " XP", "ok");
        else if (out.status === "pending") toast("⏳ 오늘의 도전 — " + claimErrText(out), "");
        else if (out.status === "failed") toast("⚠️ 오늘의 도전 보상 보류 — " + claimErrText(out), "err");
        else toast("🎉 오늘의 도전 완료 — " + title + "! 오늘 RPM 상한 도달 · +" + rx + " XP", "ok");
      } else if (mode === "milestone") {
        if (out.granted > 0) toast("🏆 " + title + "! +" + out.granted + " RPM", "ok");
        else if (out.status === "pending") toast("⏳ " + title + " — " + claimErrText(out), "");
        else if (out.status === "failed") toast("⚠️ " + title + " 보류 — " + claimErrText(out), "err");
      }
    } catch (e) {}
  }
  function retryPendingClaims(now) {
    if (claimRetryBusy) return;
    try {
      var pm = pendingMap();
      var keys = Object.keys(pm);
      if (!keys.length) return;
      var alive = [];
      for (var i = 0; i < keys.length; i += 1) {
        var k = keys[i], it = pm[k];
        if (!it || typeof it !== "object") { delete pm[k]; continue; }
        if (it.day !== st.day) { delete pm[k]; continue; }
        alive.push(k);
      }
      if (!alive.length) return;
      var EC = window.ECON;
      if (!EC || !EC.actions || typeof EC.actions.econQuestClaim !== "function") return;
      for (var j = 0; j < alive.length; j += 1) {
        var pk = alive[j], e = pm[pk];
        if (e.busy) continue;
        if ((Number(e.nextAt) || 0) > now) continue;
        e.busy = true;
        claimRetryBusy = true;
        (function (key, entry) {
          Promise.resolve().then(function () { return EC.actions.econQuestClaim(entry.refKey, entry.day, entry.mult); }).then(function (out) {
            var res = null;
            try { res = settleClaim(key, out); } catch (e0) {}
            if (res) {
              if (res.status === "granted") toast("✅ " + (entry.reason || "퀘스트 보상") + " — +" + res.granted + " RPM 지급됐어요", "ok");
              else if (res.status === "failed") toast("⚠️ " + (entry.reason || "퀘스트 보상") + " — " + claimErrText(res), "err");
            }
            entry.busy = false; save(); claimRetryBusy = false;
          }, function () {
            try { settleClaim(key, { ok: false, code: "network", retryable: true }); } catch (e1) {}
            entry.busy = false; save(); claimRetryBusy = false;
          });
        })(pk, e);
        break;
      }
    } catch (e) {}
  }
  function awardRpm(base, reason, refKey, opts) {
    opts = opts || {};
    var b = Number(base) || 0;
    if (b <= 0) return 0;
    var mult = opts.noCombo ? 1 : comboMultNow();
    var want = Math.round(b * mult);
    var remain = RPM_DAILY_CAP - (Number(st.today.rpmIssued) || 0);
    var amt = Math.max(0, Math.min(want, remain));
    if (amt <= 0) { toast("오늘 퀘스트 RPM 상한(" + RPM_DAILY_CAP + ")을 다 채웠어요 — 내일 다시!", ""); return 0; }
    var ref = "ql110:" + st.day + ":" + String(refKey || "");
    var pm = pendingMap();
    var pk = pendingKeyOf(st.day, refKey || "");
    if (pm[pk]) return 0;
    var res = null;
    try {
      if (window.ECON && window.ECON.actions && typeof window.ECON.actions.econAwardRpm === "function") {
        res = window.ECON.actions.econAwardRpm(amt, reason || "퀘스트 보상", ref, { mult: mult, questId: String(refKey || "") });
      }
    } catch (e) { res = null; }
    if (res && typeof res.then === "function") {
      pm[pk] = { day: st.day, refKey: String(refKey || ""), reason: String(reason || "퀘스트 보상").slice(0, 60), mult: mult, amt: amt, tries: 0, nextAt: 0, busy: true, at: Date.now() };
      st.today.rpmIssued = (Number(st.today.rpmIssued) || 0) + amt;
      pushLog("rpm", amt, reason, { pending: 1, ref: String(refKey || "") });
      save();
      return res.then(function (out) {
        try { return settleClaim(pk, out); } catch (e) { return { ok: false, granted: 0, status: "failed", code: "client_error" }; }
      }, function () {
        try { return settleClaim(pk, { ok: false, code: "network", retryable: true }); } catch (e) { return { ok: false, granted: 0, status: "failed", code: "client_error" }; }
      });
    }
    var granted = Number(res) || 0;
    st.today.rpmIssued = (Number(st.today.rpmIssued) || 0) + amt;
    pushLog("rpm", amt, reason, granted > 0 ? null : { pending: 1 });
    save();
    return amt;
  }

   
  function dailyProgress(q) {
    var v = 0;
    if (q.id === "q_safe10") v = Number(st.today.safeKm95) || 0;
    else if (q.id === "q_cam5") v = Number(st.today.camPerfect) || 0;
    else if (q.id === "q_pin1") v = Number(st.today.pinTip) || 0;
    return Math.max(0, v);
  }
  function dailyView() {
    var list = DAILY.map(function (q) {
      var v = dailyProgress(q);
      var done = v >= q.need;
      var claimed = !!st.today.claimed[q.id];
      return { id: q.id, icon: q.icon, title: q.title, sub: q.sub, need: q.need, unit: q.unit, val: v, pct: Math.min(100, Math.round((v / q.need) * 100)), done: done, claimed: claimed, rpm: REWARD[q.id].rpm, xp: REWARD[q.id].xp };
    });
    var doneCount = list.filter(function (x) { return x.done; }).length;
    var allDone = doneCount === list.length;
    var allClaimed = !!st.today.claimed.allclear;
    var claimable = list.filter(function (x) { return x.done && !x.claimed; }).length + (allDone && !allClaimed ? 1 : 0);
    return { list: list, doneCount: doneCount, allDone: allDone, allClaimed: allClaimed, claimable: claimable };
  }

  function challengeView() {
    var id = st.today.chosen || "";
    var def = CH_MAP[id] || null;
    if (!def) return null;
    var val = 0, need = 1, pct = 0, done = false, valText = "", hudText = "";
    if (id === "c_nospeed10") {
      val = Number(st.today.noSpeedKm) || 0; need = 10; done = val >= need && todayScore() >= 95;
      valText = (Math.round(val * 10) / 10) + " / 10 km"; hudText = (Math.round(val * 10) / 10) + "/10km";
    } else if (id === "c_cam5") {
      val = Number(st.today.camPerfect) || 0; need = 5; done = val >= need; valText = val + " / 5곳"; hudText = val + "/5곳";
    } else if (id === "c_nightwx30") {
      val = Math.floor((Number(st.today.nightWxSec) || 0) / 60); need = 30; done = (Number(st.today.nightWxSec) || 0) >= 1800; valText = val + " / 30분"; hudText = val + "/30분";
    } else if (id === "c_fuel1") {
      val = Number(st.today.fuelSaveCount) || 0; need = 1; done = val >= need; valText = val + " / 1회"; hudText = val + "/1회";
    }
    pct = Math.min(100, Math.round((id === "c_nightwx30" ? (Number(st.today.nightWxSec) || 0) / 1800 : (val / need)) * 100));
    if (st.today.chosenDone) done = true;
    return { id: id, def: def, val: val, need: need, pct: pct, done: done, doneFlag: !!st.today.chosenDone, valText: valText, hudText: hudText, rpm: REWARD.chosen.rpm, xp: REWARD.chosen.xp };
  }

  function setChosen(id) {
    ensureInit();
    if (!CH_MAP[id]) return false;
    if (st.today.chosen !== id) {
      st.today.chosen = id;
      st.today.chosenDone = false;
      st.today.chosenAt = Date.now();
      delete st.today.claimed.chosen;
      save();
    }
    renderHud(true);
    return true;
  }

  function claimDaily(id) {
    ensureInit();
    var q = DAILY.filter(function (x) { return x.id === id; })[0];
    if (!q) return false;
    if (st.today.claimed[id]) return false;
    var v = dailyProgress(q);
    if (v < q.need) { toast("아직 완료하지 않았어요 — " + q.title, "err"); return false; }
    var r = REWARD[id];
    var rx = addXp(r.xp, "일일 퀘스트 · " + q.title);
    var rr = awardRpm(r.rpm, "일일 퀘스트 · " + q.title, "daily:" + id);
    st.today.claimed[id] = Date.now();
    save();
    if (rr && typeof rr.then === "function") {
      rr.then(function (out) { claimOutcomeToast("daily", q.title, out, rx); });
      sfx("double");
      return true;
    }
    if (rr > 0) toast("✅ " + q.title + " 보상 수령 — +" + rr + " RPM · +" + rx + " XP", "ok");
    else toast("✅ " + q.title + " 완료 — 오늘 RPM 상한 도달, +" + rx + " XP 지급", "ok");
    sfx("double");
    return true;
  }

  function claimAllClear() {
    ensureInit();
    if (st.today.claimed.allclear) return false;
    var dv = dailyView();
    if (!dv.allDone) { toast("3줄 퀘스트를 모두 완료하면 열려요 (" + dv.doneCount + "/3)", "err"); return false; }
    var rx = addXp(REWARD.allclear.xp, "3줄 올클 보너스");
    var rr = awardRpm(REWARD.allclear.rpm, "3줄 올클 보너스", "allclear");
    st.today.claimed.allclear = Date.now();
    save();
    if (rr && typeof rr.then === "function") {
      rr.then(function (out) { claimOutcomeToast("allclear", "3줄 올클 보너스", out, rx); });
      sfx("double");
      return true;
    }
    if (rr > 0) toast("🎁 3줄 올클! +" + rr + " RPM · +" + rx + " XP", "ok");
    else toast("🎁 3줄 올클! 오늘 RPM 상한 도달 — +" + rx + " XP 지급", "ok");
    sfx("double");
    return true;
  }

  function completeChosen(now) {
    var cv = challengeView();
    if (!cv || st.today.chosenDone || !cv.done) return false;
    st.today.chosenDone = true;
    var rx = addXp(REWARD.chosen.xp, "오늘의 도전 · " + cv.def.title);
    var rr = awardRpm(REWARD.chosen.rpm, "오늘의 도전 · " + cv.def.title, "chosen:" + cv.id);
    st.today.claimed.chosen = Date.now();
    save();
    if (rr && typeof rr.then === "function") {
      rr.then(function (out) { claimOutcomeToast("chosen", cv.def.title, out, rx); });
      sfx("double");
      return true;
    }
    if (rr > 0) toast("🎉 오늘의 도전 완료 — " + cv.def.title + "! +" + rr + " RPM · +" + rx + " XP", "ok");
    else toast("🎉 오늘의 도전 완료 — " + cv.def.title + "! 오늘 RPM 상한 도달 · +" + rx + " XP", "ok");
    sfx("double");
    return true;
  }

   
  function notifyQuestDone() {
    var dv = dailyView();
    dv.list.forEach(function (q) {
      if (q.done && !q.claimed && !st.today.notified[q.id]) {
        st.today.notified[q.id] = Date.now();
        save();
        toast("✅ 일일 퀘스트 달성 — " + q.title + " · 보드에서 보상 받기", "ok");
      }
    });
    if (dv.allDone && !dv.allClaimed && !st.today.notified.allclear) {
      st.today.notified.allclear = Date.now();
      save();
      toast("🎁 3줄 올클! 퀘스트 보드에서 보너스 받기", "ok");
    }
  }

  function autoCompleteCheck(now) {
    notifyQuestDone();
    completeChosen(now || Date.now());
  }

   
  function notePinTip(kind) {
    try {
      ensureInit(); ensureDay();
      if ((Number(st.today.pinTip) || 0) < 1) {
        st.today.pinTip = 1; st.today.pinTipKind = String(kind || "pin");
        save();
        autoCompleteCheck(Date.now());
        renderHud(true);
      }
    } catch (e) {}
  }

  function onExpense(e) {
    try {
      ensureInit(); ensureDay();
      if (!e || e.category !== "주유") return null;
      var amount = Number(e.amount) || 0;
      if (amount <= 0) return null;
      var S = appS(); if (!S) return null;
      var list = [];
      try { var A = window.__rider.actions; if (A && typeof A.nearbyFuelStations === "function") list = A.nearbyFuelStations() || []; } catch (er) {}
      if (!list.length) return null;
      var kind = (S.settings && S.settings.fuelKind) || "gasoline";
      if (kind === "all") kind = "gasoline";
      function priceOf(x) { var p = Number(kind === "diesel" ? x.diesel : kind === "premium" ? x.premium : x.price); return isFinite(p) && p > 0 ? p : null; }
      var prices = [];
      for (var i = 0; i < list.length; i += 1) { var pv = priceOf(list[i]); if (pv != null) prices.push(pv); }
      if (prices.length < 2) return null;
      var sum = 0; for (var j = 0; j < prices.length; j += 1) sum += prices[j];
      var avg = sum / prices.length;
      var memo = String(e.memo || "").replace(/\s+/g, "");
      if (!memo) return null;
      var stt = null;
      for (var k = 0; k < list.length; k += 1) {
        var nm = String(list[k].name || "").replace(/\s+/g, "");
        if (nm && (memo.indexOf(nm) >= 0 || nm.indexOf(memo) >= 0 || nm.slice(0, 4) === memo.slice(0, 4))) { stt = list[k]; break; }
      }
      if (!stt) return null;
      var p = priceOf(stt); if (p == null) return null;
      var diff = avg - p;
      if (diff < 5) return null;
      var liters = amount / p;
      var saved = Math.round(diff * liters);
      var lowest = p <= Math.min.apply(null, prices);
      st.fuel.totalSaved = Math.round((Number(st.fuel.totalSaved) || 0) + saved);
      st.fuel.count = (Number(st.fuel.count) || 0) + 1;
      st.fuel.lastAt = Date.now(); st.fuel.lastSave = saved; st.fuel.lastStation = String(stt.name || "");
      st.today.fuelSaveCount = (Number(st.today.fuelSaveCount) || 0) + 1;
      var xpGot = addXp(XP.fuelSave, "알뜰 스나이퍼 · " + String(stt.name || ""));
      save();
      toast("⛽ 알뜰 스나이퍼" + (lowest ? " (동네 최저가!)" : "") + " — " + String(stt.name || "") + " · L당 " + Math.round(diff) + "원 싸게 · 약 " + nfmt(saved) + "원 절약" + (xpGot ? " · +" + xpGot + " XP" : ""), "ok");
      autoCompleteCheck(Date.now());
      renderHud(true);
      return { saved: saved, diff: diff, xp: xpGot, lowest: lowest };
    } catch (e2) { return null; }
  }

   
  var camTrack = null;
  function onCam(r) {
    try {
      if (!r) return;
      ensureInit(); ensureDay();
      if (r.cam && r.level) {
        var cid = String((r.cam && r.cam.id) || r.cam || "");
        if (!camTrack || camTrack.id !== cid) camTrack = { id: cid, over: false, limit: Number(r.limit) || Number(r.cam.limit) || 50 };
        if (r.over) { camTrack.over = true; st.today.camOver = (Number(st.today.camOver) || 0) + 0; }
        return;
      }
      if (r.event === "pass") {
        var overSeen = !!(camTrack && camTrack.over);
        camTrack = null;
        if (!overSeen) {
          st.camPerfect.streak = Math.max(0, Math.floor(Number(st.camPerfect.streak) || 0)) + 1;
          if (st.camPerfect.streak > (Number(st.camPerfect.best) || 0)) st.camPerfect.best = st.camPerfect.streak;
          st.today.camPerfect = (Number(st.today.camPerfect) || 0) + 1;
          var xpGot = addXp(XP.camPerfect, "단속 PERFECT 통과 (" + st.camPerfect.streak + "연속)");
          save();
          checkCamBadges();
          if (st.camPerfect.streak === 1 || CAM_BADGES.some(function (b) { return b.need === st.camPerfect.streak; })) {
            toast("📸 단속 PERFECT " + st.camPerfect.streak + "연속!" + (xpGot ? " +" + xpGot + " XP" : ""), "ok");
          }
          autoCompleteCheck(Date.now());
        } else {
          if ((Number(st.camPerfect.streak) || 0) > 0) {
            st.camPerfect.streak = 0;
            save();
            toast("📸 단속카메라 과속 — PERFECT 연속 리셋", "err");
          }
        }
        renderHud(true);
      }
    } catch (e) {}
  }
  function checkCamBadges() {
    var best = Math.max(Number(st.camPerfect.best) || 0, Number(st.camPerfect.streak) || 0);
    CAM_BADGES.forEach(function (b) {
      if (best >= b.need && !st.badges[b.id]) {
        st.badges[b.id] = Date.now();
        save();
        toast("🏅 배지 획득 — " + b.name, "ok");
        sfx("double");
      }
    });
  }

   
  function districtIndexOf() {
    try { var S = appS(); if (S && S.districtIndex && typeof S.districtIndex.nearest === "function") return S.districtIndex; } catch (e) {}
    try { if (window.__ccDistrictIndex && typeof window.__ccDistrictIndex.nearest === "function") return window.__ccDistrictIndex; } catch (e) {}
    return null;
  }
  function stampList() {
    return Object.keys(st.stamps || {}).map(function (k) { return Object.assign({ key: k }, st.stamps[k]); });
  }
  function stampStats() {
    var list = stampList();
    var seoul = 0;
    list.forEach(function (x) { if (x.sidoShort === "서울" || String(x.key || "").indexOf("d_11") === 0) seoul += 1; });
    return { count: list.length, total: STAMP_TOTAL, seoul: seoul, seoulTotal: SEOUL_TOTAL, list: list };
  }
  function grantStamp(it, now) {
    if (!it || !it.key) return false;
    now = now || Date.now();
    var rec = st.stamps[it.key];
    var isNew = !rec;
    if (!rec) { rec = { gu: it.gu || "", sidoShort: it.sidoShort || "", n: 0, firstAt: now, lastAt: now, lastDay: "" }; st.stamps[it.key] = rec; }
    if (rec.lastDay === st.day) return false;
    rec.n = (Number(rec.n) || 0) + 1; rec.lastDay = st.day; rec.lastAt = now; rec.gu = it.gu || rec.gu; rec.sidoShort = it.sidoShort || rec.sidoShort;
    var xpGot = addXp(isNew ? XP.stampNew : XP.stampAgain, (isNew ? "새 도장 · " : "도장 재방문 · ") + (it.gu || ""));
    save();
    var ss = stampStats();
    if (isNew) toast("📍 " + (it.gu || "동네") + " 도장 획득! (" + ss.count + "/" + STAMP_TOTAL + ")" + (xpGot ? " · +" + xpGot + " XP" : ""), "ok");
    if (rec.n >= STAMP_MASTER_N && !st.titles["gu_" + it.key]) {
      st.titles["gu_" + it.key] = now;
      save();
      toast("🏅 칭호 획득 — [" + (it.gu || "동네") + " 마스터]", "ok");
      sfx("double");
    }
    if (ss.seoul >= SEOUL_TOTAL && !st.titles["seoul25"]) {
      st.titles["seoul25"] = now;
      save();
      toast("👑 서울 25구 정복! 칭호 [서울 25구 정복] 획득", "ok");
      sfx("double");
    }
    return true;
  }

   
  function isPeakOrNight(ms) {
    var m = kstMinute(ms);
    if (m <= 360) return true;              
    if (m >= 690 && m <= 810) return true;   
    if (m >= 1050 && m <= 1200) return true; 
    if (m >= 1320) return true;              
    return false;
  }
  function radioPlaying(S) {
    try {
      var rs = S && S.radioStation && S.radioStation.state;
      if (rs && (rs.playing || rs.status === "playing")) return true;
    } catch (e) {}
    return false;
  }

  

  var IDLE_PAUSE_MS = 2 * 60 * 1000;   
  var MOVE_MIN_KM = 0.01;              
  var moveTrack = { lat: null, lng: null, at: 0 };
  function trackMove(S, now, distDelta) {
    try {
      if (Number(distDelta) >= MOVE_MIN_KM) moveTrack.at = now;  
      var pos = S && S.myPos;
      if (!pos || !isFinite(pos.lat) || !isFinite(pos.lng)) return;
      if (moveTrack.lat == null) { moveTrack.lat = pos.lat; moveTrack.lng = pos.lng; return; }
      if (havKm(moveTrack.lat, moveTrack.lng, pos.lat, pos.lng) >= MOVE_MIN_KM) {
        moveTrack.at = now; moveTrack.lat = pos.lat; moveTrack.lng = pos.lng;
      }
    } catch (e) {}
  }
  function movedRecently(now) {
    if (!moveTrack.at) return false;
    return Math.abs(now - moveTrack.at) <= IDLE_PAUSE_MS;
  }

   
  var session = null;       
  var distTrack = null;     
  var wasDriving = null;    
  var lastDistKm = null;

  function onDriveStart(S, now) {
    var pen = penOf(S.today && S.today.counts);
    var sc = scoreFromCounts(pen);
    session = { pen0: pen, startKm: Number(S.today && S.today.distanceKm) || 0, startAt: now, dirty: sc < 95 };
    distTrack = null;
    lastDistKm = Number(S.today && S.today.distanceKm) || 0;
    st.today.noSpeedEverNotified = false;
    save();
  }

  function onDriveEnd(S, now) {
    var endKm = Number(S.today && S.today.distanceKm) || 0;
    var sessKm = session ? Math.max(0, endKm - session.startKm) : 0;
    var score = todayScore(S);
    var clean = session ? (!session.dirty && score >= 95) : score >= 95;
    if (session && sessKm >= 1 && clean) {
      st.combo.streak = Math.max(0, Math.floor(Number(st.combo.streak) || 0)) + 1;
      if (st.combo.streak > (Number(st.combo.best) || 0)) st.combo.best = st.combo.streak;
      var cm = comboNow();
      toast("🔥 무사고 운행 완료! 연속 " + st.combo.streak + "회 · 콤보 " + cm.label + (cm.nextIn ? " (다음 단계까지 " + cm.nextIn + "회)" : ""), "ok");
      var ms = COMBO_MILESTONES[st.combo.streak];
      if (ms && !st.combo.milestones[st.combo.streak]) {
        st.combo.milestones[st.combo.streak] = Date.now();
        var rr = awardRpm(ms, "무사고 콤보 " + st.combo.streak + "연속 마일스톤", "combo_ms:" + st.combo.streak, { noCombo: true });
        if (rr && typeof rr.then === "function") {
          (function (msN) { rr.then(function (out) { claimOutcomeToast("milestone", "무사고 콤보 " + msN + "연속 마일스톤", out, 0); }); })(st.combo.streak);
        } else {
          toast("🏆 무사고 콤보 " + st.combo.streak + "연속 마일스톤! +" + rr + " RPM", "ok");
        }
      }
    } else if (score < 95 && (Number(st.combo.streak) || 0) > 0) {
      resetCombo("안전점수 " + score + "점", now);
    }
    st.combo.lastEndAt = now;
    session = null;
    distTrack = null;
    save();
  }

   
  var lastTickNow = 0;
  function tick(nowArg) {
    var now = Number.isFinite(+nowArg) ? +nowArg : Date.now();
    try {
      ensureInit();
      retryPendingClaims(now);
      var S = appS(); if (!S) return;
      if (ensureDay()) renderHud(true);
      var driving = !!S.driving;
      var prevDriving = wasDriving;
      if (prevDriving === null) { lastDistKm = Number(S.today && S.today.distanceKm) || 0; }
      if (driving && prevDriving !== true) onDriveStart(S, now);
      if (!driving && prevDriving === true) onDriveEnd(S, now);
      wasDriving = driving;
      trackMove(S, now, 0);

      if (driving) {
        var dist = Number(S.today && S.today.distanceKm) || 0;
        var d = lastDistKm == null ? 0 : dist - lastDistKm;
        if (!(d > 0)) d = 0;
        if (d > 0.3) d = 0.3;  
        lastDistKm = dist;
        if (d > 0) trackMove(S, now, d);
        var counts = (S.today && S.today.counts) || {};
        var pen = penOf(counts);
        var score = scoreFromCounts(pen);
        if (session && pen > session.pen0) {
          session.dirty = true; session.pen0 = pen;
          if ((Number(st.combo.streak) || 0) > 0) resetCombo("감점 발생 — 안전점수 " + score + "점", now);
        }
        if (score >= 95) st.today.safeKm95 = (Number(st.today.safeKm95) || 0) + d;
        var hour = kstHour(now);
        var wk = weatherKind();
        var nightOrWx = (hour >= 22 || hour < 6) || !!wk;
        if (score >= 95 && nightOrWx && movedRecently(now)) st.today.nightWxSec = (Number(st.today.nightWxSec) || 0) + 1;

         
        var overNow = !!(S._camOver || (S.camAlert && S.camAlert.over));
        if (overNow) {
          if ((Number(st.today.noSpeedKm) || 0) > 0) st.today.noSpeedKm = 0;
        } else if (d > 0) {
          st.today.noSpeedKm = (Number(st.today.noSpeedKm) || 0) + d;
          var prevEver = Number(st.noSpeed.bestEver) || 0;
          var isEver = st.today.noSpeedKm > prevEver;
          if (st.today.noSpeedKm > (Number(st.today.noSpeedBest) || 0)) st.today.noSpeedBest = st.today.noSpeedKm;
          if (isEver) { st.noSpeed.bestEver = st.today.noSpeedKm; st.noSpeed.bestDay = st.day; st.noSpeed.bestEverAt = now; }
          var floorKm = Math.floor(st.today.noSpeedKm);
          if (floorKm > (Number(st.today.noSpeedNotified) || 0) && floorKm >= 2) {
            st.today.noSpeedNotified = floorKm;
            if (isEver && !st.today.noSpeedEverNotified) { st.today.noSpeedEverNotified = true; toast("🏆 역대 최장 무과속 신기록! " + floorKm + " km — 안전운전 최고!", "ok"); }
            else toast("🚀 연속 무과속 신기록! " + floorKm + " km — 오늘 최장", "ok");
          }
        }
         
        if (wk && movedRecently(now)) {
          if (!st.today.wxKind) st.today.wxKind = wk;
          st.today.wxSec = (Number(st.today.wxSec) || 0) + 1;
          if (!st.today.wxBuffed && st.today.wxSec >= 60) {
            st.today.wxBuffed = true;
            st.today.wxKind = wk;
            registerWeatherDay(wk);
            var wdef = WX_MAP[wk] || { label: "악천후", icon: "🌧️" };
            toast(wdef.icon + " " + wdef.label + " 속 운행 — 악천후 버프 ON! 오늘 XP 2배", "ok");
            welcomeWxTitle(wk);
          }
        }
         
        try {
          var pos = S.myPos;
          if (pos && isFinite(pos.lat) && isFinite(pos.lng)) {
            var ix = districtIndexOf();
            var it = ix ? ix.nearest(pos.lat, pos.lng) : null;
            if (it) {
              if (!distTrack || distTrack.key !== it.key) {
                distTrack = { key: it.key, it: it, dist: 0, dwell: 0, lastLat: pos.lat, lastLng: pos.lng };
              } else {
                var dd = havKm(distTrack.lastLat, distTrack.lastLng, pos.lat, pos.lng);
                if (dd < 0.5) distTrack.dist += dd;
                distTrack.dwell += 1;
                distTrack.lastLat = pos.lat; distTrack.lastLng = pos.lng;
              }
              if (distTrack.dist >= 0.3 || distTrack.dwell >= 120) {
                var got = grantStamp(distTrack.it, now);
                if (got) { distTrack.dist = 0; distTrack.dwell = 0; }
              }
            }
          }
        } catch (e2) {}
        st.today.driveSec = (Number(st.today.driveSec) || 0) + 1;
        st.today.driveKm = (Number(st.today.driveKm) || 0) + d;
        save();
        autoCompleteCheck(now);
      } else {
        lastDistKm = Number(S.today && S.today.distanceKm) || 0;
      }

       
      if (radioPlaying(S) && isPeakOrNight(now) && movedRecently(now)) {
        st.today.radioSec = (Number(st.today.radioSec) || 0) + 1;
        st.radio.totalSec = (Number(st.radio.totalSec) || 0) + 1;
        if (!st.today.radioDone && st.today.radioSec >= 1800) {
          st.today.radioDone = true;
          st.radio.doneDays = (Number(st.radio.doneDays) || 0) + 1;
          var rxp = addXp(XP.radio30, "피크·심야 라디오 30분 동행");
          save();
          toast("📻 피크·심야 라디오 30분 동행 완료! +" + rxp + " XP", "ok");
        }
        if (st.today.radioSec % 15 === 0) save();
      }

      lastTickNow = now;
      renderHud(false);
    } catch (e) {}
  }
  function welcomeWxTitle(kind) {
    var def = WX_MAP[kind];
    if (!def) return;
    if (!st.titles["wx_" + kind] && (Number(st.weatherDays[kind]) || 0) >= def.need) {
      st.titles["wx_" + kind] = Date.now(); save();
      toast("🏅 한정 날씨 칭호 획득 — [" + def.title + "]", "ok");
    }
  }

   
  function titlesView() {
    var out = [];
    WX.forEach(function (w) {
      var n = Number(st.weatherDays[w.key]) || 0;
      out.push({ id: "wx_" + w.key, name: w.title, kind: "날씨", icon: w.icon, need: w.need, unit: "일", val: n, pct: Math.min(100, Math.round((n / w.need) * 100)), earned: !!st.titles["wx_" + w.key] });
    });
    var guTitles = Object.keys(st.titles || {}).filter(function (k) { return k.indexOf("gu_") === 0; }).map(function (k) {
      var rec = st.stamps[k.slice(3)] || {};
      return { id: k, name: (rec.gu || "동네") + " 마스터", kind: "도장", icon: "📍", earned: true };
    });
    out = out.concat(guTitles);
    out.push({ id: "seoul25", name: "서울 25구 정복", kind: "도장", icon: "👑", need: SEOUL_TOTAL, unit: "구", val: stampStats().seoul, pct: Math.min(100, Math.round((stampStats().seoul / SEOUL_TOTAL) * 100)), earned: !!st.titles.seoul25 });
    return out;
  }
  function badgeView() {
    return CAM_BADGES.map(function (b) { return { id: b.id, name: b.name, need: b.need, earned: !!st.badges[b.id], at: st.badges[b.id] || 0 }; });
  }
  function weatherView() {
    var nowKind = weatherKind();
    var cur = nowKind ? WX_MAP[nowKind] : null;
    return {
      kind: st.today.wxBuffed ? (st.today.wxKind || nowKind) : nowKind,
      buffOn: !!st.today.wxBuffed,
      nowKind: nowKind,
      label: cur ? cur.label : "평범한 날씨",
      icon: cur ? cur.icon : "☀️",
      days: WX.map(function (w) { return { key: w.key, label: w.label, icon: w.icon, title: w.title, need: w.need, days: Number(st.weatherDays[w.key]) || 0, earned: !!st.titles["wx_" + w.key] }; })
    };
  }
  function viewModel() {
    ensureInit();
    var dv = dailyView();
    var cm = comboNow();
    var cv = challengeView();
    var ss = stampStats();
    var wx = weatherView();
    return {
      day: st.day, xp: Number(st.xp) || 0, xpToday: Number(st.today.xpEarned) || 0, xpCap: XP_DAILY_CAP,
      rpmToday: Number(st.today.rpmIssued) || 0, rpmCap: RPM_DAILY_CAP,
      quests: dv, combo: cm, challenge: cv,
      cam: { streak: Number(st.camPerfect.streak) || 0, best: Number(st.camPerfect.best) || 0, today: Number(st.today.camPerfect) || 0, badges: badgeView() },
      noSpeed: { today: Number(st.today.noSpeedKm) || 0, todayBest: Number(st.today.noSpeedBest) || 0, bestEver: Number(st.noSpeed.bestEver) || 0, bestDay: st.noSpeed.bestDay || "" },
      fuel: { totalSaved: Number(st.fuel.totalSaved) || 0, count: Number(st.fuel.count) || 0, lastSave: Number(st.fuel.lastSave) || 0, lastStation: st.fuel.lastStation || "", today: Number(st.today.fuelSaveCount) || 0 },
      radio: { sec: Number(st.today.radioSec) || 0, done: !!st.today.radioDone, totalSec: Number(st.radio.totalSec) || 0, doneDays: Number(st.radio.doneDays) || 0 },
      stamps: ss, titles: titlesView(), wx: wx, score: todayScore(), log: st.log.slice(0, 6)
    };
  }

   
  var lastHudSig = "";

  function hudVisible() {
    try {
      var sm = document.getElementById("screen-map");
      if (!sm || !sm.classList.contains("active")) return false;
      if (sm.offsetParent === null && sm.getClientRects().length === 0) return false;
      

      var pop = document.getElementById("mch-pop");
      if (pop && !pop.classList.contains("hidden")) return false;
      return true;
    } catch (e) { return false; }
  }
  var popGuardBound = false;
  function ensureHud() {
    try {
      var ui = document.getElementById("map-ui");
      if (!ui) return null;
      if (!popGuardBound) {
        popGuardBound = true;
         
        try { document.addEventListener("click", function () { setTimeout(function () { renderHud(true); }, 0); }, true); } catch (e0) {}
      }
      var h = document.getElementById("ql-hud");
      if (!h) {
        h = document.createElement("div");
        h.id = "ql-hud";
        h.className = "ql-hud";
        h.setAttribute("role", "group");
        h.setAttribute("aria-label", "오늘의 퀘스트 · 무사고 콤보 · 날씨 버프");
        ui.appendChild(h);
        h.addEventListener("click", function (ev) {
          var t = ev.target && ev.target.closest ? ev.target.closest("[data-ql-open]") : null;
          if (!t) return;
          ev.preventDefault();
          try { sfx("tick"); } catch (e) {}
          openBoard();
        });
      }
      return h;
    } catch (e) { return null; }
  }
  function layoutHud(h) {
    try {
      var ui = document.getElementById("map-ui");
      if (!ui || !h) return;
      var ur = ui.getBoundingClientRect();
      var tips = document.getElementById("map-feature-tips");
      var tb = tips ? tips.getBoundingClientRect().bottom : (ur.top + 60);
      var top = Math.max(0, Math.round(tb - ur.top + 6));
      h.style.top = top + "px";
      var hs = document.documentElement.getAttribute("data-hand-side") || "left";
      if (hs === "right") { h.style.left = "12px"; h.style.right = "auto"; }
      else { h.style.right = "12px"; h.style.left = "auto"; }
    } catch (e) {}
  }
  function renderHud(force) {
    try {
      var h = ensureHud();
      if (!h) return;
      var vis = hudVisible();
      h.classList.toggle("hidden", !vis);
      if (!vis) return;
      layoutHud(h);
      var dv = dailyView();
      var cm = comboNow();
      var cv = challengeView();
      var wxOn = !!st.today.wxBuffed;
      var wk = wxOn ? (WX_MAP[st.today.wxKind || weatherKind()] || null) : null;
      var sig = [st.day, dv.doneCount, dv.claimable, dv.allDone, dv.allClaimed, cm.streak, cm.mult, wxOn, st.today.wxKind, cv ? cv.id + ":" + Math.round(cv.pct) + ":" + (cv.doneFlag ? 1 : 0) : "none", st.today.chosenDone ? 1 : 0].join("|");
      if (!force && sig === lastHudSig) return;
      lastHudSig = sig;
      var html = "";
      html += '<button type="button" class="ql-chip ql-chip-quest' + (dv.claimable > 0 ? " is-alert" : "") + '" data-ql-open="1" aria-label="오늘의 퀘스트 보드 열기 — 3줄 퀘스트 ' + dv.doneCount + '/3">' +
        '<span class="ql-ico" aria-hidden="true">🎯</span><span class="ql-txt">퀘스트 <b>' + dv.doneCount + "/3</b></span>" +
        (dv.claimable > 0 ? '<i class="ql-dot" aria-hidden="true"></i>' : "") + "</button>";
      html += '<button type="button" class="ql-chip ql-chip-combo' + (cm.mult > 1 ? " is-on" : "") + '" data-ql-open="1" aria-label="무사고 콤보 ' + esc(cm.label) + ' — 오늘의 퀘스트 보드 열기">' +
        '<span class="ql-ico" aria-hidden="true">🔥</span><span class="ql-txt">무사고 <b>' + esc(cm.label) + "</b></span></button>";
      if (wxOn && wk) {
        html += '<button type="button" class="ql-chip ql-chip-wx" data-ql-open="1" aria-label="' + esc(wk.label) + ' 악천후 버프 — XP 2배">' +
          '<span class="ql-ico" aria-hidden="true">' + wk.icon + '</span><span class="ql-txt">' + esc(wk.label) + ' 버프 <b>XP×2</b></span></button>';
      }
      if (cv) {
        html += '<button type="button" class="ql-chip ql-chip-goal' + (st.today.chosenDone ? " is-done" : "") + '" data-ql-open="1" aria-label="오늘의 도전 ' + esc(cv.def.title) + ' — ' + esc(cv.valText) + '">' +
          '<span class="ql-ico" aria-hidden="true">' + cv.def.icon + '</span><span class="ql-txt">' + esc(cv.def.short || cv.def.title) + ' <b>' + esc(cv.hudText) + "</b></span>" +
          '<i class="ql-bar" aria-hidden="true"><i style="width:' + cv.pct + '%"></i></i></button>';
      }
      h.innerHTML = html;
    } catch (e) {}
  }

   
  function barHTML(pct, cls) { return '<span class="qlb-bar' + (cls ? " " + cls : "") + '"><i style="width:' + clampNum(Math.round(pct), 0, 100) + '%"></i></span>'; }

  function boardHostHTML() {
    var vm = viewModel();
    var dv = vm.quests, cm = vm.combo, cv = vm.challenge, wx = vm.wx, ss = vm.stamps;
    var rpmPct = Math.round((vm.rpmToday / vm.rpmCap) * 100);
    var h = "";
     
    h += '<div class="qlb-hero">' +
      '<div class="qlb-hero-main">' +
      '<div class="qlb-hero-k">오늘 퀘스트 RPM</div>' +
      '<div class="qlb-hero-n"><b>' + nfmt(vm.rpmToday) + '</b><span>/ ' + vm.rpmCap + ' RPM</span></div>' +
      barHTML(rpmPct, "qlb-hero-bar") +
      '<div class="qlb-hero-sub">오늘 XP <b>+' + nfmt(vm.xpToday) + '</b> / ' + vm.xpCap + ' · 누적 퀘스트 XP <b>' + nfmt(vm.xp) + '</b></div>' +
      '</div>' +
      '<div class="qlb-hero-side"><small>무사고 콤보</small><b>' + esc(cm.label) + '</b><span>연속 ' + cm.streak + '회</span></div>' +
      '</div>';

     
    h += '<section class="qlb-sec"><div class="qlb-h"><b>오늘의 3줄 일일 퀘스트</b><span>' + dv.doneCount + '/3 완료</span></div><div class="qlb-qlist">';
    dv.list.forEach(function (q) {
      var stt = q.claimed ? "받음" : (q.done ? "받을 보상 있음" : "진행 중");
      var prog = q.id === "q_safe10" ? (Math.round(q.val * 10) / 10) + " / " + q.need + " km" : q.val + " / " + q.need + " " + q.unit;
      h += '<div class="qlb-q' + (q.done ? " done" : "") + (q.claimed ? " claimed" : "") + '" data-q="' + q.id + '">' +
        '<span class="qlb-q-ico" aria-hidden="true">' + q.icon + '</span>' +
        '<div class="qlb-q-mid">' +
        '<div class="qlb-q-t"><b>' + esc(q.title) + '</b><span>' + esc(stt) + '</span></div>' +
        barHTML(q.pct, "qlb-q-bar") +
        '<div class="qlb-q-meta">' + esc(prog) + ' · <em>+' + q.rpm + ' RPM</em> · +' + q.xp + ' XP</div>' +
        '</div>' +
        '<button class="qlb-btn' + (q.done && !q.claimed ? " on" : "") + '" type="button" data-ql-act="claim" data-q="' + q.id + '"' + (q.done && !q.claimed ? "" : " disabled") + '>' + (q.claimed ? "받음" : "받기") + '</button>' +
        '</div>';
    });
    h += '</div>';
    h += '<div class="qlb-all' + (dv.allDone ? " on" : "") + (dv.allClaimed ? " claimed" : "") + '">' +
      '<div class="qlb-all-t"><b>🎁 3줄 올클 보너스</b><small>세 줄을 모두 완료하면 열려요 · 콤보 배수 적용</small></div>' +
      '<div class="qlb-all-r"><b>+' + REWARD.allclear.rpm + ' RPM</b><small>+' + REWARD.allclear.xp + ' XP</small></div>' +
      '<button class="qlb-btn' + (dv.allDone && !dv.allClaimed ? " on" : "") + '" type="button" data-ql-act="claim-all"' + (dv.allDone && !dv.allClaimed ? "" : " disabled") + '>' + (dv.allClaimed ? "받음" : "받기") + '</button>' +
      '</div></section>';

     
    h += '<section class="qlb-sec"><div class="qlb-h"><b>오늘의 도전</b><span>운행 시작 때 고른 도전 1개</span></div>';
    if (cv) {
      h += '<div class="qlb-goal' + (cv.done ? " done" : "") + '">' +
        '<span class="qlb-goal-ico" aria-hidden="true">' + cv.def.icon + '</span>' +
        '<div class="qlb-goal-mid"><div class="qlb-goal-t"><b>' + esc(cv.def.title) + '</b><span>' + (cv.doneFlag || cv.done ? "완료" : "진행 중") + '</span></div>' +
        '<div class="qlb-goal-sub">' + esc(cv.def.sub) + '</div>' +
        barHTML(cv.pct, "qlb-q-bar") +
        '<div class="qlb-q-meta">' + esc(cv.valText) + ' · <em>+' + cv.rpm + ' RPM</em> · +' + cv.xp + ' XP</div></div>' +
        '</div>' +
        '<button class="qlb-link" type="button" data-ql-act="pick">도전 바꾸기</button>';
    } else {
      h += '<div class="qlb-empty"><b>아직 고른 도전이 없어요</b><small>운행 시작 전 장갑용 큰 카드로 1개를 고르면 운행 중 작게 표시돼요</small></div>' +
        '<button class="qlb-link" type="button" data-ql-act="pick">지금 도전 고르기</button>';
    }
    h += '</section>';

     
    h += '<section class="qlb-sec"><div class="qlb-h"><b>무사고 콤보</b><span>안전점수 95점+ 연속 운행</span></div>';
    h += '<div class="qlb-ladder">';
    COMBO_TIERS.slice(1).forEach(function (t, i) {
      var on = cm.streak >= t.min;
      var cur = comboMultFor(cm.streak).min === t.min;
      h += (i > 0 ? '<i class="qlb-arrow" aria-hidden="true">→</i>' : "") +
        '<div class="qlb-step' + (on ? " on" : "") + (cur ? " cur" : "") + '"><b>' + t.label + '</b><small>연속 ' + t.min + '회</small></div>';
    });
    h += '</div>';
    h += '<div class="qlb-note">지금 <b>연속 ' + cm.streak + '회</b> (최고 ' + cm.best + '회)' + (cm.nextIn ? ' · 다음 단계까지 <b>' + cm.nextIn + '회</b>' : ' · 최고 단계!') + '<br>안전점수 95점 미만·감점(급정거 등)이 생기면 바로 리셋 · 배수는 퀘스트 RPM·XP에 붙어요</div>';
    h += '</section>';

     
    h += '<section class="qlb-sec"><div class="qlb-h"><b>단속 PERFECT 통과</b><span>연속 ' + vm.cam.streak + '곳 · 최고 ' + vm.cam.best + '곳</span></div>' +
      '<div class="qlb-stats">' +
      '<div class="qlb-stat"><small>오늘 무위반</small><b>' + vm.cam.today + '곳</b></div>' +
      '<div class="qlb-stat"><small>연속</small><b>' + vm.cam.streak + '곳</b></div>' +
      '<div class="qlb-stat"><small>최고 연속</small><b>' + vm.cam.best + '곳</b></div>' +
      '</div>' +
      '<div class="qlb-badges">' + vm.cam.badges.map(function (b) {
        return '<span class="qlb-badge' + (b.earned ? " on" : "") + '">' + (b.earned ? "🏅 " : "🔒 ") + esc(b.name) + '</span>';
      }).join("") + '</div></section>';

     
    h += '<section class="qlb-sec"><div class="qlb-h"><b>연속 무과속 신기록</b><span>GPS 기준 최장 무과속 km</span></div>' +
      '<div class="qlb-stats">' +
      '<div class="qlb-stat"><small>지금 연속</small><b>' + (Math.round(vm.noSpeed.today * 10) / 10) + ' km</b></div>' +
      '<div class="qlb-stat"><small>오늘 최장</small><b>' + (Math.round(vm.noSpeed.todayBest * 10) / 10) + ' km</b></div>' +
      '<div class="qlb-stat"><small>역대 최장</small><b>' + (Math.round(vm.noSpeed.bestEver * 10) / 10) + ' km</b></div>' +
      '</div><div class="qlb-note">단속구간 과속이 잡히면 연속 기록이 0부터 다시 시작돼요</div></section>';

     
    h += '<section class="qlb-sec"><div class="qlb-h"><b>알뜰 스나이퍼</b><span>오피넷 최저가 주유</span></div>' +
      '<div class="qlb-stats">' +
      '<div class="qlb-stat"><small>누적 절약</small><b>' + nfmt(vm.fuel.totalSaved) + '원</b></div>' +
      '<div class="qlb-stat"><small>주유 횟수</small><b>' + vm.fuel.count + '회</b></div>' +
      '<div class="qlb-stat"><small>오늘</small><b>' + vm.fuel.today + '회</b></div>' +
      '</div><div class="qlb-note">' + (vm.fuel.lastStation ? '최근 · ' + esc(vm.fuel.lastStation) + ' 에서 약 <b>' + nfmt(vm.fuel.lastSave) + '원</b> 절약' : '주유소 상세 → [주유비 기록]에서 동네 평균보다 싸게 넣으면 절약액이 쌓여요 (+' + XP.fuelSave + ' XP)') + '</div></section>';

     
    var rPct = Math.min(100, Math.round((vm.radio.sec / 1800) * 100));
    h += '<section class="qlb-sec"><div class="qlb-h"><b>피크·심야 라디오 30분 동행</b><span>' + (vm.radio.done ? '오늘 완료!' : Math.floor(vm.radio.sec / 60) + ' / 30분') + '</span></div>' +
      barHTML(rPct, "qlb-bigbar") +
      '<div class="qlb-note">점심·저녁 피크(11:30~13:30 · 17:30~20:00)와 심야(22:00~06:00)에 라디오를 듣고 운행하면 시간이 쌓여요 · 30분마다 +' + XP.radio30 + ' XP (오늘 ' + (vm.radio.done ? '완료' : '진행 중') + ' · 누적 ' + vm.radio.doneDays + '일)</div></section>';

     
    var stampPct = Math.round((ss.count / ss.total) * 100);
    var recent = ss.list.slice().sort(function (a, b) { return (b.lastAt || 0) - (a.lastAt || 0); }).slice(0, 12);
    h += '<section class="qlb-sec"><div class="qlb-h"><b>동네 도장 깨기</b><span>' + ss.count + ' / ' + ss.total + ' 도장</span></div>' +
      barHTML(stampPct, "qlb-bigbar") +
      '<div class="qlb-note">서울 <b>' + ss.seoul + ' / ' + ss.seoulTotal + '구</b> · 같은 동네 ' + STAMP_MASTER_N + '일 → <b>[동네 마스터]</b> · 서울 25구 완성 → <b>[서울 25구 정복]</b></div>' +
      (recent.length ? '<div class="qlb-stamps">' + recent.map(function (x) {
        return '<span class="qlb-stamp' + ((x.n || 0) >= STAMP_MASTER_N ? " master" : "") + '">📍 ' + esc(x.gu || x.key) + (x.n > 1 ? ' <b>×' + x.n + '</b>' : '') + '</span>';
      }).join("") + '</div>' : '<div class="qlb-empty"><b>아직 모은 도장이 없어요</b><small>운행하며 지나간 시·군·구가 자동으로 도장이 돼요 (주행 300m 또는 체류 2분)</small></div>') +
      '</section>';

     
    h += '<section class="qlb-sec"><div class="qlb-h"><b>악천후 버프</b><span>' + (wx.buffOn ? '오늘 버프 ON · XP×2' : '오늘 악천후 운행 없음') + '</span></div>' +
      '<div class="qlb-note">지금 날씨 <b>' + esc(wx.icon + " " + wx.label) + '</b> · 비·눈·강풍·한파·폭염일 1분 이상 실제 운행하면 그날 XP가 <b>2배</b>가 돼요</div>' +
      '<div class="qlb-wxlist">' + wx.days.map(function (d) {
        return '<div class="qlb-wx' + (d.earned ? " on" : "") + '"><span class="qlb-wx-ico" aria-hidden="true">' + d.icon + '</span><div class="qlb-wx-mid"><b>' + esc(d.label) + ' · ' + esc(d.title) + '</b><small>' + d.days + ' / ' + d.need + '일' + (d.earned ? ' · 획득' : '') + '</small></div></div>';
      }).join("") + '</div></section>';

    h += '<div class="qlb-foot">XP는 배지·칭호·레벨로, RPM은 일일 퀘스트·올클·무사고 콤보 위주로 지급돼요.<br>일반 플레이 퀘스트 RPM은 하루 최대 ' + RPM_DAILY_CAP + ' (월 ' + nfmt(RPM_DAILY_CAP * 30) + ') RPM · 현금 출혈 0원 · 서버 동기화 전 로컬 기록</div>';
    return '<div class="qlb-host" id="qlb-host">' + h + '</div>';
  }

  var lastBoardEl = null;
  function refreshBoard() {
    try {
      if (!lastBoardEl || !document.body.contains(lastBoardEl)) return;
      var host = lastBoardEl.querySelector("#qlb-host");
      if (!host) return;
      host.outerHTML = boardHostHTML();
    } catch (e) {}
  }

  function bindBoard(el) {
    if (!el || el.__qlBound) return;
    el.__qlBound = true;
    el.addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("[data-ql-act]") : null;
      if (!b || b.disabled) return;
      var act = b.getAttribute("data-ql-act");
      if (act === "claim") { claimDaily(b.getAttribute("data-q")); refreshBoard(); }
      else if (act === "claim-all") { claimAllClear(); refreshBoard(); }
      else if (act === "pick") { openGate({ after: false }); }
    });
  }

  function openBoard() {
    try {
      ensureInit();
      var os = window.__rider && window.__rider.openSheet;
      if (typeof os !== "function") { toast("퀘스트 보드를 열 수 없어요", "err"); return false; }
      os({
        title: "오늘의 퀘스트 보드",
        desc: "일일 3줄 퀘스트 · 무사고 콤보 · 동네 도장 · 악천후 버프",
        sheetClass: "sheet-questboard",
        body: boardHostHTML(),
        onMount: function (el) { lastBoardEl = el; bindBoard(el); }
      });
      return true;
    } catch (e) { return false; }
  }

   
  var gateEl = null, gateSel = "", gateAfter = true;

  function gateHTML(sel) {
    var h = "";
    h += '<div class="ql-gate-card" role="dialog" aria-modal="true" aria-label="오늘의 안전 도전 선택">' +
      '<div class="ql-gate-head"><small>운행 시작 전 · 오늘의 안전 도전 1개</small><h3>어떤 도전으로 달릴까요?</h3><p>고른 도전은 운행 중 작게 표시돼요 · 완료하면 보너스 RPM·XP</p></div>' +
      '<div class="ql-gate-grid" role="radiogroup" aria-label="오늘의 안전 도전 4가지">';
    CHALLENGES.forEach(function (c) {
      var on = sel === c.id;
      h += '<button type="button" class="ql-gcard' + (on ? " on" : "") + '" role="radio" aria-checked="' + (on ? "true" : "false") + '" data-ql-pick="' + c.id + '">' +
        '<span class="ql-gcard-ico" aria-hidden="true">' + c.icon + '</span>' +
        '<span class="ql-gcard-t"><b>' + esc(c.title) + '</b><small>' + esc(c.sub) + '</small></span>' +
        '<span class="ql-gcard-r"><b>+' + REWARD.chosen.rpm + ' RPM</b><small>+' + REWARD.chosen.xp + ' XP</small></span>' +
        '</button>';
    });
    h += '</div>' +
      '<button type="button" class="ql-gate-go" id="ql-gate-go"' + (sel ? "" : " disabled") + '>' + (sel ? "이 도전으로 출발" : "도전을 고르면 출발할 수 있어요") + '</button>' +
      '<button type="button" class="ql-gate-skip" id="ql-gate-skip">도전 없이 그냥 출발</button>' +
      '</div>';
    return h;
  }

  function closeGate() {
    try { if (gateEl && gateEl.parentNode) gateEl.parentNode.removeChild(gateEl); } catch (e) {}
    gateEl = null;
  }

  function openGate(opts) {
    opts = opts || {};
    ensureInit();
    try { closeGate(); } catch (e) {}
    gateAfter = opts.after !== false;
    gateSel = st.today.chosen && CH_MAP[st.today.chosen] ? st.today.chosen : "";
    gateEl = document.createElement("div");
    gateEl.id = "ql-gate";
    gateEl.className = "ql-gate";
    gateEl.innerHTML = gateHTML(gateSel);
    document.body.appendChild(gateEl);
    gateEl.addEventListener("click", function (ev) {
      var pick = ev.target && ev.target.closest ? ev.target.closest("[data-ql-pick]") : null;
      if (pick) {
        gateSel = pick.getAttribute("data-ql-pick");
        try { sfx("tick"); } catch (e) {}
        var cards = gateEl.querySelectorAll(".ql-gcard");
        for (var i = 0; i < cards.length; i += 1) {
          var on = cards[i].getAttribute("data-ql-pick") === gateSel;
          cards[i].classList.toggle("on", on);
          cards[i].setAttribute("aria-checked", on ? "true" : "false");
        }
        var go = gateEl.querySelector("#ql-gate-go");
        if (go) { go.disabled = false; go.textContent = "이 도전으로 출발"; }
        return;
      }
      if (ev.target && ev.target.id === "ql-gate-go") {
        if (!gateSel) return;
        setChosen(gateSel);
        var after = gateAfter;
        closeGate();
        if (after) { try { window.__rider.actions.openDriveStartSheet(); } catch (e) {} }
        else { refreshBoard(); }
        return;
      }
      if (ev.target && ev.target.id === "ql-gate-skip") {
        st.today.gateSkipped = true; save();
        var after2 = gateAfter;
        closeGate();
        if (after2) { try { window.__rider.actions.openDriveStartSheet(); } catch (e) {} }
      }
    });
    return true;
  }

   
  function gateDriveStart() {
    try {
      ensureInit();
      if (appS() && appS().driving) return false;
      if (st.today.chosen || st.today.gateSkipped) return false;
      openGate({ after: true });
      return true;
    } catch (e) { return false; }
  }

   
  function xpTotal() { try { ensureInit(); return Math.max(0, Math.round(Number(st.xp) || 0)); } catch (e) { return 0; } }

  function safeTick() { try { tick(); } catch (e) {} }

  var bootTimer = null;
  function boot() {
    try {
      if (document.documentElement.dataset.ready !== "1" || !window.__rider) return false;
      ensureInit();
      ensureHud();
      renderHud(true);
      if (bootTimer) clearInterval(bootTimer);
      bootTimer = setInterval(safeTick, 1000);
      try { window.addEventListener("resize", function () { renderHud(true); }); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  (function waitBoot() {
    if (boot()) return;
    var n = 0;
    var t = setInterval(function () {
      n += 1;
      if (boot() || n > 600) clearInterval(t);
    }, 250);
  })();

  window.__QL110 = {
    version: VERSION,
     
    gateDriveStart: gateDriveStart,
    onCam: onCam,
    notePinTip: notePinTip,
    onExpense: onExpense,
    xpTotal: xpTotal,
     
    openBoard: openBoard,
    openGate: openGate,
    closeGate: closeGate,
     
    tick: tick,
    state: function () { ensureInit(); return st; },
    summary: viewModel,
    constants: { RPM_DAILY_CAP: RPM_DAILY_CAP, XP_DAILY_CAP: XP_DAILY_CAP, REWARD: REWARD, XP: XP, COMBO_TIERS: COMBO_TIERS, CAM_BADGES: CAM_BADGES, WX: WX, DAILY: DAILY, CHALLENGES: CHALLENGES, STAMP_MASTER_N: STAMP_MASTER_N, STAMP_TOTAL: STAMP_TOTAL, SEOUL_TOTAL: SEOUL_TOTAL },
     
    __test: {
      reset: function () { try { st = blank(); st.day = ""; inited = true; ensureDay(); session = null; distTrack = null; camTrack = null; wasDriving = null; lastDistKm = null; moveTrack.lat = null; moveTrack.lng = null; moveTrack.at = 0; save(); lastHudSig = ""; renderHud(true); } catch (e) {} },
      setState: function (o) { try { st = o; inited = true; save(); lastHudSig = ""; renderHud(true); } catch (e) {} },
      setChosen: setChosen,
      claimDaily: claimDaily,
      claimAllClear: claimAllClear,
      weatherKind: weatherKind,
      grantStamp: grantStamp,
      districtIndexOf: districtIndexOf
    }
  };
})();
