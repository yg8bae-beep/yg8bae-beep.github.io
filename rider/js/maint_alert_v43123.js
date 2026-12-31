/* v4.3.123 — 🔧 정비 km 누적 소모품 자동 알림 (독립 모듈)
 *  - data/bike_manuals_kr.json (A안: 공식 취급설명서 출처 명시 + 내 차 선택용 사실적 인용 + 면책) 연동
 *  - 내 차 선택 + 현재 총 주행 km 입력 + 항목별 마지막 교체 km 기록(로컬 저장, 기본값은 입력 시점 기준)
 *  - 운행 종료 km 자동 합산 (수동 입력한 계기판 마감 km 우선, 없으면 GPS 누적)
 *  - 2단계 안전 알림: D-200km 예고 '곧 교체'(노랑) / 도래·초과 '교체 필요'(오렌지·빨강)
 *      · 운행 중 팝업 0회 (안전운행 원칙) — 운행 종료 직후 1회 요약 카드 + 상단/정비 탭 배지
 *      · 항목별 [교체 완료 · 1탭 리셋] → 현재 총 km로 즉시 갱신 + 다음 교체 예정 km 자동 계산
 *  - 기존 app.js 는 건드리지 않는다(독립 모듈, index.html 에 css/js 각 1줄만 추가).
 *  - 로드 위치: index.html </body> 직전. app.js(module) 실행 후 window.__rider.state 를 읽는다.
 */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__maintAlert && window.__maintAlert.v === "43123") return;

  var VERSION = "4.3.123";
  var LS_KEY = "rider_maint_alert_v43123_v1";
  var SOON_KM = 200;   // D-200km 예고 → 노란 배지 '곧 교체'
  var OVER_KM = 200;   // 도래 후 200km 넘게 초과 → 빨간 배지 '교체 필요'
  var DISCLAIMER = "공식 취급설명서 참고용이며 실제 상태·주행 환경에 따라 달라질 수 있습니다.";
  var POLL_MS = 1000;
  var DB_URL = "./data/bike_manuals_kr.json";

  var ACT_LABEL = { replace: "교체", inspect: "점검", clean: "정비" };
  var LEVEL_RANK = { over: 0, due: 1, soon: 2, ok: 3, time: 4, na: 5 };
  var LEVEL_TEXT = { over: "교체 필요", due: "교체 필요", soon: "곧 교체", ok: "여유", time: "시간 기준", na: "확인 필요" };
  var LEVEL_CHIP = { over: "over", due: "due", soon: "soon", ok: "ok", time: "time", na: "na" };

  var stats = {
    version: VERSION, poppedWhileDriving: 0, summaryShows: 0, shownWhileDriving: 0,
    rideEnds: 0, idleHarvests: 0, harvestedKm: 0, resets: 0, polls: 0, renders: 0, opens: 0
  };

  /* ───────────────────────── util ───────────────────────── */
  function q(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function byId(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]); }); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : null; }
  function r1(v) { return Math.round((Number(v) || 0) * 10) / 10; }
  function fmtInt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function fmtKm(n) {
    var v = r1(n);
    if (Math.abs(v - Math.round(v)) < 0.05) return String(Math.round(v));
    return v.toFixed(1);
  }
  function kstDayKey(ms) {
    var d = new Date((Number(ms) || Date.now()) + 9 * 3600 * 1000);
    return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
  }
  function appS() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
  function isDriving() { var S = appS(); return !!(S && S.driving); }
  function dayKey(S) {
    try { if (S && S.today && S.today.date) return String(S.today.date); } catch (e) {}
    return kstDayKey(Date.now());
  }

  /* ───────────────────────── state ───────────────────────── */
  function defaultState() {
    return {
      v: 1, modelId: "", baseKm: null, baseAt: 0, autoKm: 0,
      entryByModel: {}, defaultByModel: {}, seen: { date: "", odoBiz: 0, gpsKm: 0 },
      pendingSummary: null, summarySeq: 0, lastSummaryAt: 0,
      lastRideKm: 0, lastRideSrc: "", lastRideAt: 0,
      history: [], seeded: false, flash: ""
    };
  }
  function normalize(raw) {
    var d = defaultState();
    if (!raw || typeof raw !== "object") return d;
    d.modelId = typeof raw.modelId === "string" ? raw.modelId : "";
    d.baseKm = (raw.baseKm == null || !isFinite(+raw.baseKm) || +raw.baseKm < 0) ? null : +raw.baseKm;
    d.baseAt = +raw.baseAt || 0;
    d.autoKm = (isFinite(+raw.autoKm) && +raw.autoKm > 0) ? r1(+raw.autoKm) : 0;
    d.entryByModel = (raw.entryByModel && typeof raw.entryByModel === "object" && !Array.isArray(raw.entryByModel)) ? raw.entryByModel : {};
    d.defaultByModel = (raw.defaultByModel && typeof raw.defaultByModel === "object" && !Array.isArray(raw.defaultByModel)) ? raw.defaultByModel : {};
    var s = raw.seen && typeof raw.seen === "object" ? raw.seen : {};
    d.seen = { date: typeof s.date === "string" ? s.date : "", odoBiz: isFinite(+s.odoBiz) ? +s.odoBiz : 0, gpsKm: isFinite(+s.gpsKm) ? +s.gpsKm : 0 };
    d.pendingSummary = (raw.pendingSummary && typeof raw.pendingSummary === "object") ? raw.pendingSummary : null;
    d.summarySeq = +raw.summarySeq || 0;
    d.lastSummaryAt = +raw.lastSummaryAt || 0;
    d.lastRideKm = isFinite(+raw.lastRideKm) ? +raw.lastRideKm : 0;
    d.lastRideSrc = typeof raw.lastRideSrc === "string" ? raw.lastRideSrc : "";
    d.lastRideAt = +raw.lastRideAt || 0;
    d.history = Array.isArray(raw.history) ? raw.history.slice(0, 40) : [];
    d.seeded = !!raw.seeded;
    d.flash = "";
    return d;
  }
  function loadState() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch (e) { raw = null; }
    return normalize(raw);
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(st)); } catch (e) {}
  }
  var st = loadState();

  /* ───────────────────────── manual db ───────────────────────── */
  var db = null, dbState = "idle", dbErr = "";
  function loadDb() {
    if (db) return Promise.resolve(db);
    if (dbState === "loading") return dbPromise || Promise.resolve(null);
    dbState = "loading";
    dbPromise = fetch(DB_URL, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) {
      if (!j || !Array.isArray(j.models)) throw new Error("invalid manual db");
      db = j; dbState = "ready"; dbErr = "";
      try { initFromDb(); } catch (e) {}
      refreshUI();
      if (screenOpen) renderScreen();
      return db;
    }).catch(function (e) {
      dbState = "error"; dbErr = String(e && e.message ? e.message : e);
      if (screenOpen) renderScreen();
      return null;
    });
    return dbPromise;
  }
  var dbPromise = null;
  function models() { return (db && Array.isArray(db.models)) ? db.models : []; }
  function modelById(id) { var a = models(); for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === id) return a[i]; return null; }
  function modelName(m) { return String(((m && m.brand) || "") + " " + ((m && m.model) || "")).replace(/\s+/g, " ").trim(); }
  function modelShort(m) { return modelName(m).replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim(); }
  function modelLabel(m) { return modelShort(m) + (m && m.verified ? "" : " · 매뉴얼 미확인"); }
  function detectModelFromText(txt) {
    var s = String(txt || "").toLowerCase().replace(/\s+/g, "");
    if (!s) return null;
    var a = models();
    for (var i = 0; i < a.length; i++) {
      var m = a[i]; if (!m) continue;
      var keys = [m.model || ""].concat(m.aliases || []);
      for (var k = 0; k < keys.length; k++) {
        var t = String(keys[k] || "").toLowerCase().replace(/\s+/g, "");
        if (t.length >= 3 && (s.indexOf(t) >= 0 || t.indexOf(s) >= 0)) return m;
      }
    }
    return null;
  }
  function resolveModel() {
    var m = modelById(st.modelId); if (m) return m;
    var S = appS();
    var cand = [];
    try { if (S && S.bike && S.bike.manualId) cand.push(S.bike.manualId); } catch (e) {}
    try { if (S && S.manualId) cand.push(S.manualId); } catch (e) {}
    for (var i = 0; i < cand.length; i++) { var mm = modelById(cand[i]); if (mm) return mm; }
    try { if (S && S.profile && S.profile.bike) { var d = detectModelFromText(S.profile.bike); if (d) return d; } } catch (e2) {}
    return null;
  }
  function initFromDb() {
    if (st.seeded) return;
    st.seeded = true;
    // 기존 앱 정비 기록(S.bike.lastService, 같은 키 규칙 miN)이 같은 차종이면 이어받기
    try {
      var S = appS();
      var m = resolveModel();
      if (S && m && S.bike && S.bike.manualId === m.id && S.bike.lastService && typeof S.bike.lastService === "object") {
        var em = entryMap(m.id);
        Object.keys(S.bike.lastService).forEach(function (k) {
          var v = num(S.bike.lastService[k]);
          if (v != null && v > 0 && em[k] == null) em[k] = v;
        });
      }
    } catch (e) {}
    save();
  }

  /* ───────────────────────── mileage ───────────────────────── */
  function totalKm() { return st.baseKm == null ? null : r1(st.baseKm + (st.autoKm || 0)); }
  function entryMap(modelId) {
    if (!st.entryByModel[modelId] || typeof st.entryByModel[modelId] !== "object") st.entryByModel[modelId] = {};
    return st.entryByModel[modelId];
  }
  function defaultKm(modelId) {
    var v = st.defaultByModel[modelId];
    return (v == null || !isFinite(+v)) ? null : +v;
  }
  function currentOdoBiz(S, day) {
    try {
      var d = S && S.odo && S.odo.days && S.odo.days[day];
      if (!d) return null;
      if (d.startKm == null || d.endKm == null) return null;
      var a = +d.startKm, b = +d.endKm;
      if (!isFinite(a) || !isFinite(b) || b < a) return null;
      return r1(b - a);
    } catch (e) { return null; }
  }
  function currentGpsKm(S, day) {
    try {
      if (S && S.today && S.today.date === day && isFinite(+S.today.distanceKm)) return r1(Math.max(0, +S.today.distanceKm));
    } catch (e) {}
    return null;
  }
  function snapshotSeen() {
    var S = appS(); var day = dayKey(S);
    var biz = S ? currentOdoBiz(S, day) : null;
    var gps = S ? currentGpsKm(S, day) : null;
    return { date: day, odoBiz: biz != null ? biz : 0, gpsKm: gps != null ? gps : 0 };
  }
  /* 운행 종료 km 자동 합산 — 계기판 마감 km(수동 입력) 우선, 없으면 GPS 누적 */
  function harvest(reason) {
    var S = appS(); if (!S) return 0;
    var day = dayKey(S);
    var biz = currentOdoBiz(S, day);
    var gps = currentGpsKm(S, day);
    var seen = st.seen || {};
    var same = seen.date === day;
    var seenOdo = (same && isFinite(+seen.odoBiz)) ? +seen.odoBiz : 0;
    var seenGps = (same && isFinite(+seen.gpsKm)) ? +seen.gpsKm : 0;
    var dOdo = biz != null ? (biz - seenOdo) : 0;
    var dGps = gps != null ? (gps - seenGps) : 0;
    var delta = 0, src = "";
    if (dOdo > 0.05) { delta = dOdo; src = "odo"; }
    else if (dGps > 0.05) { delta = dGps; src = "gps"; }
    st.seen = {
      date: day,
      odoBiz: r1(Math.max(biz != null ? biz : 0, seenOdo)),
      gpsKm: r1(Math.max(gps != null ? gps : 0, seenGps))
    };
    if (delta > 0) {
      delta = r1(delta);
      if (st.baseKm != null) {
        st.autoKm = r1((st.autoKm || 0) + delta);
        st.lastRideKm = delta; st.lastRideSrc = src; st.lastRideAt = Date.now();
        stats.harvestedKm = r1(stats.harvestedKm + delta);
        syncAppTotal();
      }
    }
    return delta;
  }
  function syncAppTotal() {
    try {
      var S = appS(); var t = totalKm();
      if (S && S.bike && t != null) S.bike.totalKm = Math.max(0, Math.round(t));
    } catch (e) {}
  }

  /* ───────────────────────── computation ───────────────────────── */
  function computeItems(model, total) {
    var list = [];
    if (!model) return list;
    var its = Array.isArray(model.items) ? model.items : [];
    var em = entryMap(model.id);
    var defKm = defaultKm(model.id);
    for (var i = 0; i < its.length; i++) {
      var it = its[i] || {};
      var key = "mi" + i;
      var km = (it.km != null && +it.km > 0) ? +it.km : null;
      var months = (it.months != null && +it.months > 0) ? +it.months : null;
      var firstKm = (it.firstKm != null && +it.firstKm > 0) ? +it.firstKm : null;
      var expRaw = num(em[key]);
      var explicit = expRaw != null ? expRaw : null;
      var last = explicit != null ? explicit : defKm;
      var dueKm = null, remain = null, level = "na", pct = 0;
      if (km != null) {
        if (total == null) {
          level = "na";
        } else {
          if (explicit != null) dueKm = explicit + km;
          else if (firstKm != null && (defKm == null || defKm < firstKm) && total < firstKm) dueKm = firstKm;
          else if (last != null) dueKm = last + km;
          else dueKm = km;
          remain = r1(dueKm - total);
          if (remain > SOON_KM) level = "ok";
          else if (remain > 0) level = "soon";
          else if (remain >= -OVER_KM) level = "due";
          else level = "over";
          var used = (last != null) ? Math.max(0, total - last) : 0;
          pct = Math.max(0, Math.min(1, km > 0 ? used / km : 0));
        }
      } else if (months != null) {
        level = "time";
      } else {
        level = "na";
      }
      list.push({
        key: key, idx: i, name: String(it.name || "항목"), manualItem: String(it.manualItem || ""),
        action: String(it.action || "inspect"), actLabel: ACT_LABEL[it.action] || "점검",
        km: km, months: months, firstKm: firstKm, note: String(it.note || ""),
        explicitLast: explicit, lastKm: last, dueKm: dueKm, remainKm: remain,
        level: level, pct: pct, needsSetup: total == null
      });
    }
    return list;
  }
  function evaluate() {
    var model = resolveModel();
    var total = totalKm();
    var out = {
      model: model, modelId: model ? model.id : "", total: total, needsSetup: total == null || !model,
      items: [], sorted: [], due: [], soon: [], over: [], ok: [], time: [], na: [],
      countDue: 0, countSoon: 0, badgeN: 0, badgeLevel: "", primary: null
    };
    if (!model) return out;
    var items = computeItems(model, total);
    out.items = items;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.level === "over") out.over.push(it);
      else if (it.level === "due") out.due.push(it);
      else if (it.level === "soon") out.soon.push(it);
      else if (it.level === "ok") out.ok.push(it);
      else if (it.level === "time") out.time.push(it);
      else out.na.push(it);
    }
    out.countDue = out.over.length + out.due.length;
    out.countSoon = out.soon.length;
    out.badgeN = out.countDue + out.countSoon;
    out.badgeLevel = out.over.length ? "red" : (out.due.length ? "orange" : (out.soon.length ? "yellow" : ""));
    out.sorted = items.slice().sort(function (a, b) {
      var ra = LEVEL_RANK[a.level], rb = LEVEL_RANK[b.level];
      if (ra !== rb) return ra - rb;
      var ma = a.remainKm == null ? 1e9 : a.remainKm, mb = b.remainKm == null ? 1e9 : b.remainKm;
      if (ma !== mb) return ma - mb;
      return a.idx - b.idx;
    });
    out.primary = out.sorted.length ? out.sorted[0] : null;
    return out;
  }

  /* ───────────────────────── state mutations ───────────────────────── */
  function setModel(id) {
    var m = modelById(id); if (!m) return false;
    st.modelId = m.id;
    if (st.defaultByModel[m.id] == null) st.defaultByModel[m.id] = st.baseKm != null ? r1(st.baseKm + (st.autoKm || 0)) : null;
    st.pendingSummary = null;
    save(); hideSummary(); refreshUI(); if (screenOpen) renderScreen();
    return true;
  }
  function setTotalKm(v) {
    var n = num(v);
    if (n == null || n < 0) return false;
    n = Math.round(n * 10) / 10;
    st.baseKm = n; st.baseAt = Date.now(); st.autoKm = 0;
    st.seen = snapshotSeen();
    var m = resolveModel();
    if (m) {
      if (st.defaultByModel[m.id] == null) st.defaultByModel[m.id] = n;
    }
    st.pendingSummary = null;
    syncAppTotal();
    save(); hideSummary(); refreshUI(); if (screenOpen) renderScreen();
    return true;
  }
  function markReplaced(key) {
    var ev = evaluate();
    var it = null; for (var i = 0; i < ev.items.length; i++) if (ev.items[i].key === key) { it = ev.items[i]; break; }
    if (!it) return false;
    if (ev.total == null) return false;
    var km = r1(ev.total);
    var em = entryMap(ev.modelId);
    em[key] = km;
    st.history.unshift({ key: key, name: it.name, km: km, at: Date.now(), modelId: ev.modelId, action: "replace" });
    st.history = st.history.slice(0, 40);
    // 이 항목이 원인이던 요약은 해제
    st.pendingSummary = null;
    stats.resets++;
    try { var S = appS(); if (S && S.bike) { S.bike.lastService = S.bike.lastService || {}; S.bike.lastService[key] = km; S.bike.totalKm = Math.round(km); } } catch (e) {}
    st.flash = it.name + " " + it.actLabel + " 완료 · 마지막 " + fmtInt(km) + "km 기준으로 다시 계산했어요";
    save(); hideSummary(); refreshUI(); if (screenOpen) renderScreen();
    return true;
  }
  function setLastKm(key, km) {
    var ev = evaluate(); if (!ev.model) return false;
    var n = num(String(km == null ? "" : km).replace(/,/g, "").trim());
    if (n == null || n < 0) return false;
    n = r1(n);
    if (ev.total != null && n > ev.total + 1) return false;
    var it = null; for (var i = 0; i < ev.items.length; i++) if (ev.items[i].key === key) { it = ev.items[i]; break; }
    if (!it) return false;
    var em = entryMap(ev.modelId);
    em[key] = n;
    st.history.unshift({ key: key, name: it.name, km: n, at: Date.now(), modelId: ev.modelId, action: "manual" });
    st.history = st.history.slice(0, 40);
    st.pendingSummary = null;
    st.flash = it.name + " 마지막 " + it.actLabel + " km를 " + fmtInt(n) + "km로 기록했어요";
    save(); hideSummary(); refreshUI(); if (screenOpen) renderScreen();
    return true;
  }
  function dismissSummary() {
    st.pendingSummary = null; save(); hideSummary();
  }

  /* ───────────────────────── ride detection (poll) ───────────────────────── */
  var drivingPrev = null;
  function onRideStart() {
    // 같은 날이면 직전 기준선(seen)을 그대로 둔다 — 운행 시작 직후의 주행분도 빠짐없이 합산되게.
    var day = dayKey(appS());
    if (!st.seen || st.seen.date !== day) st.seen = snapshotSeen();
    save();
  }
  function onRideEnd() {
    stats.rideEnds++;
    var delta = harvest("ride_end");
    var ev = evaluate();
    if (st.baseKm != null && ev.badgeN > 0) {
      st.pendingSummary = {
        at: Date.now(), seq: (st.summarySeq = (st.summarySeq || 0) + 1),
        rideKm: delta, src: st.lastRideSrc || ""
      };
      st.lastSummaryAt = Date.now();
    }
    save(); refreshUI();
    maybeShowSummary();
  }
  function poll(force) {
    stats.polls++;
    var S = appS(); if (!S) return;
    var d = !!S.driving;
    if (drivingPrev === null) {
      drivingPrev = d;
      if (!d) {
        // 앱이 닫힌 사이 수동 입력된 마감 km·GPS 누적도 합산
        var delta = (st.baseKm != null) ? harvest("boot") : 0;
        if (delta > 0) {
          var ev = evaluate();
          if (ev.badgeN > 0) { st.pendingSummary = { at: Date.now(), seq: (st.summarySeq = (st.summarySeq || 0) + 1), rideKm: delta, src: st.lastRideSrc || "" }; st.lastSummaryAt = Date.now(); }
          save(); refreshUI();
        }
        // 이전 세션에서 못 본 요약이 남아 있으면 1회 표시 (운행 중이면 내부에서 차단)
        if (st.pendingSummary) maybeShowSummary();
      }
      return;
    }
    if (d !== drivingPrev) {
      drivingPrev = d;
      if (d) onRideStart(); else onRideEnd();
      return;
    }
    if (d) {
      // 운행 중: 팝업·요약 절대 표시 안 함 (안전운행 원칙)
      if (summaryVisible()) { hideSummary(); }
      return;
    }
    if (st.baseKm != null) {
      var S2 = appS(); var day = dayKey(S2);
      var biz = currentOdoBiz(S2, day), gps = currentGpsKm(S2, day);
      var seen = st.seen || {}; var same = seen.date === day;
      var chOdo = biz != null && (!same || biz > (+seen.odoBiz || 0) + 0.05);
      var chGps = gps != null && (!same || gps > (+seen.gpsKm || 0) + 0.05);
      if (chOdo || chGps) {
        var dl = harvest("idle");
        if (dl > 0) {
          stats.idleHarvests++;
          var ev2 = evaluate();
          if (ev2.badgeN > 0) { st.pendingSummary = { at: Date.now(), seq: (st.summarySeq = (st.summarySeq || 0) + 1), rideKm: dl, src: st.lastRideSrc || "" }; st.lastSummaryAt = Date.now(); }
          save(); refreshUI(); maybeShowSummary();
        }
      }
    }
  }

  /* ───────────────────────── UI: screen ───────────────────────── */
  var screenOpen = false;
  var openHist = {};
  var flashTimer = null;
  var lastKmInputStr = null;
  var boundScreen = false, boundSummary = false;

  function ensureScreen() {
    if (byId("ma-screen")) return byId("ma-screen");
    var wrap = document.createElement("div");
    wrap.className = "ma-screen ma-root";
    wrap.id = "ma-screen";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "정비 알림 — 주행 km 누적 소모품 교체 안내");
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="ma-sheet" id="ma-sheet">' +
        '<header class="ma-hd">' +
          '<div class="ma-hd-l">' +
            '<div class="ma-hd-row"><h1 class="ma-hd-title">정비 알림</h1><span class="ma-hd-badge" id="ma-hd-badge" hidden>0</span></div>' +
            '<p class="ma-hd-sub">주행 km 누적 · 소모품 자동 교체 안내</p>' +
          '</div>' +
          '<button class="ma-x" id="ma-close" type="button" aria-label="정비 알림 닫기">' +
            '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
          '</button>' +
        '</header>' +
        '<div class="ma-body" id="ma-body"></div>' +
      '</div>';
    document.body.appendChild(wrap);
    return wrap;
  }
  function bindScreenOnce() {
    if (boundScreen) return; boundScreen = true;
    var w = ensureScreen();
    w.addEventListener("click", function (e) {
      var t = e.target;
      if (!t) return;
      if (t === w) { closeScreen(); return; }
      if (t.closest && t.closest("#ma-close")) { closeScreen(); return; }
      var rep = t.closest ? t.closest("[data-ma-replace]") : null;
      if (rep) { applyKmFromInput(true); markReplaced(rep.getAttribute("data-ma-replace")); return; }
      var hb = t.closest ? t.closest("[data-ma-hist]") : null;
      if (hb) { toggleHist(hb.getAttribute("data-ma-hist")); return; }
      var hs = t.closest ? t.closest("[data-ma-histsave]") : null;
      if (hs) {
        var k = hs.getAttribute("data-ma-histsave");
        var inp = byId("ma-hist-in-" + k);
        var ok = inp ? setLastKm(k, inp.value) : false;
        if (!ok) { st.flash = "0 이상, 현재 누적 km 이하의 숫자로 입력해 주세요."; renderScreen(); }
        return;
      }
      if (t.closest && t.closest("#ma-km-save")) { applyKmFromInput(false); return; }
      if (t.closest && t.closest("#ma-retry-db")) { dbState = "idle"; loadDb(); if (screenOpen) renderScreen(); return; }
    });
    w.addEventListener("change", function (e) {
      var t = e.target;
      if (t && t.id === "ma-model") { setModel(t.value); }
    });
    w.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target && e.target.id === "ma-km") { e.preventDefault(); applyKmFromInput(false); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && screenOpen) closeScreen();
    });
  }
  function applyKmFromInput(silent) {
    var inp = byId("ma-km"); if (!inp) return false;
    var raw = String(inp.value == null ? "" : inp.value).replace(/,/g, "").trim();
    if (!raw) {
      if (!silent) { st.flash = "현재 총 주행거리(km)를 숫자로 입력해 주세요."; renderScreen(); }
      return false;
    }
    var v = Number(raw);
    if (!isFinite(v) || v < 0) { st.flash = "숫자로 입력해 주세요. 예) 12000"; renderScreen(); return false; }
    if (v > 1000000) { st.flash = "1,000,000km 이하로 입력해 주세요 — 숫자를 다시 확인해 주세요."; renderScreen(); return false; }
    // 입력칸을 건드리지 않았으면 재적용하지 않음 (자동 합산된 소수 km 보존)
    if (lastKmInputStr != null && raw === lastKmInputStr && totalKm() != null) return true;
    var ok = setTotalKm(v);
    if (ok) st.flash = "현재 총 주행거리를 " + fmtInt(v) + "km로 적용했어요";
    renderScreen();
    return ok;
  }
  function toggleHist(key) {
    openHist[key] = !openHist[key];
    renderScreen();
  }
  function openScreen() {
    bindScreenOnce();
    var w = ensureScreen();
    screenOpen = true;
    stats.opens++;
    w.hidden = false;
    document.documentElement.classList.add("ma-open");
    hideSummary();
    if (!db && dbState !== "loading") loadDb();
    renderScreen();
    if (dbState === "ready") maybeInitialFlash();
  }
  function maybeInitialFlash() {}
  function closeScreen() {
    var w = byId("ma-screen"); if (w) w.hidden = true;
    screenOpen = false;
    document.documentElement.classList.remove("ma-open");
    openHist = {};
    refreshUI();
  }
  function setFlash(msg) {
    st.flash = msg || "";
    try { clearTimeout(flashTimer); } catch (e) {}
    if (msg) flashTimer = setTimeout(function () { st.flash = ""; var f = byId("ma-flash"); if (f) f.textContent = ""; }, 4000);
  }

  function itemMetaHTML(it) {
    if (it.needsSetup) {
      return '총 주행거리를 입력하면 다음 ' + esc(it.actLabel) + ' 시점을 계산해요';
    }
    if (it.level === "time") {
      return "거리 기준 없음 · 시간 기준 " + fmtInt(it.months) + "개월마다 " + esc(it.actLabel);
    }
    if (it.level === "na") {
      return "공식 매뉴얼에 " + esc(it.actLabel) + " 주기 수치 없음";
    }
    var remTxt = it.remainKm > 0
      ? "남은 <b>" + fmtInt(it.remainKm) + "km</b>"
      : "<b>" + fmtInt(-it.remainKm) + "km 초과</b>";
    var lastTxt = it.explicitLast != null ? ("마지막 " + esc(it.actLabel) + " " + fmtInt(it.explicitLast) + "km") : "입력 시점(" + fmtInt(it.lastKm) + "km) 기준";
    return "다음 " + esc(it.actLabel) + " <b>" + fmtInt(it.dueKm) + "km</b> · " + remTxt + " · " + lastTxt;
  }

  function itemHTML(it, total) {
    var lvl = it.level;
    var chip = LEVEL_CHIP[lvl] || "na";
    var badge = LEVEL_TEXT[lvl] || "확인 필요";
    var pct = Math.round((it.pct || 0) * 100);
    var disabled = total == null ? " disabled" : "";
    var histNote = "";
    if (it.manualItem || it.note) {
      histNote = '<p class="ma-note">' + (it.manualItem ? "취급설명서 항목: " + esc(it.manualItem) : "") + (it.manualItem && it.note ? " · " : "") + (it.note ? esc(it.note) : "") + "</p>";
    }
    var histOpen = !!openHist[it.key];
    return '' +
      '<article class="ma-item lv-' + lvl + '" data-ma-item="' + esc(it.key) + '" data-level="' + lvl + '">' +
        '<div class="ma-it-top">' +
          '<div class="ma-it-name-wrap"><b class="ma-it-name">' + esc(it.name) + '</b><span class="ma-it-act">' + esc(it.actLabel) + '</span></div>' +
          '<span class="ma-chip ma-chip-' + chip + '" data-ma-chip="' + lvl + '">' + esc(badge) + '</span>' +
        '</div>' +
        '<div class="ma-it-meta">' + itemMetaHTML(it) + '</div>' +
        '<div class="ma-it-bar" aria-hidden="true"><i class="ma-it-fill" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></div>' +
        '<div class="ma-it-actions">' +
          '<button class="ma-btn ma-btn-primary ma-rep" type="button" data-ma-replace="' + esc(it.key) + '"' + disabled + ' aria-label="' + esc(it.name) + ' ' + esc(it.actLabel) + ' 완료 — 1탭 리셋">' +
            '<span>교체 완료</span><small>1탭 리셋</small></button>' +
          '<button class="ma-btn ma-btn-ghost ma-hist-btn" type="button" data-ma-hist="' + esc(it.key) + '" aria-expanded="' + (histOpen ? "true" : "false") + '">이력</button>' +
        '</div>' +
        '<div class="ma-hist' + (histOpen ? "" : " hidden") + '" id="ma-hist-' + esc(it.key) + '">' +
          '<label class="ma-lbl" for="ma-hist-in-' + esc(it.key) + '">마지막 ' + esc(it.actLabel) + ' km (직접 입력)</label>' +
          '<div class="ma-km-row">' +
            '<input class="ma-inp" id="ma-hist-in-' + esc(it.key) + '" type="number" inputmode="numeric" min="0" step="1" placeholder="예: 12000" value="' + (it.explicitLast != null ? esc(String(it.explicitLast)) : "") + '">' +
            '<button class="ma-btn ma-btn-ghost ma-hist-save" type="button" data-ma-histsave="' + esc(it.key) + '">저장</button>' +
          '</div>' +
          histNote +
        '</div>' +
      '</article>';
  }

  function renderScreen() {
    if (!screenOpen) return;
    var w = ensureScreen(); var body = byId("ma-body"); if (!body) return;
    stats.renders++;
    var ev = evaluate();
    var hdBadge = byId("ma-hd-badge");
    if (hdBadge) {
      if (ev.badgeN > 0) { hdBadge.hidden = false; hdBadge.className = "ma-hd-badge " + ev.badgeLevel; hdBadge.textContent = String(ev.badgeN); }
      else { hdBadge.hidden = true; hdBadge.textContent = "0"; }
    }
    if (dbState === "loading" || !db) {
      if (dbState === "error") {
        body.innerHTML = '<div class="ma-card ma-load-err"><b>공식 매뉴얼 데이터를 불러오지 못했어요</b><p class="ma-hint">' + esc(dbErr) + '</p><button class="ma-btn ma-btn-primary" id="ma-retry-db" type="button">다시 불러오기</button></div>';
      } else {
        body.innerHTML = '<div class="ma-card ma-loading">공식 취급설명서 정비 주기 데이터를 불러오는 중이에요…</div>';
      }
      return;
    }
    var m = ev.model;
    var total = ev.total;
    var S = appS();
    var appTotal = 0; try { appTotal = Math.round(+((S && S.bike && S.bike.totalKm) || 0)); } catch (e) {}
    var kmVal = total != null ? String(Math.round(total)) : (appTotal > 0 ? String(appTotal) : "");
    lastKmInputStr = kmVal;
    var mopts = models().map(function (mm) {
      return '<option value="' + esc(mm.id) + '"' + (m && mm.id === m.id ? " selected" : "") + '>' + esc(modelLabel(mm)) + '</option>';
    }).join("");

    var html = "";
    if (st.flash) html += '<div class="ma-flash" id="ma-flash" role="status" aria-live="polite">' + esc(st.flash) + '</div>';
    else html += '<div class="ma-flash" id="ma-flash" role="status" aria-live="polite"></div>';

    // ── 내 바이크 (차종 + 총 주행 km)
    html += '<section class="ma-card ma-setup" id="ma-setup">' +
      '<div class="ma-sec-h"><h2>내 바이크</h2><span class="ma-sec-tag">공식 매뉴얼 ' + models().length + '종</span></div>' +
      '<label class="ma-lbl" for="ma-model">차종 (취급설명서 기준)</label>' +
      '<select id="ma-model" class="ma-sel" aria-label="내 바이크 차종 선택">' + mopts + '</select>' +
      (m ? '<div class="ma-manual-line"><span class="ma-vtag ' + (m.verified ? "ok" : "no") + '">' + (m.verified ? "공식 매뉴얼 확인" : "매뉴얼 미확인") + '</span><span class="ma-manual-name">' + esc(modelName(m)) + '</span></div>' : '<div class="ma-manual-line"><span class="ma-vtag no">차종 미선택</span></div>') +
      '<label class="ma-lbl" for="ma-km">현재 총 주행거리 (km)</label>' +
      '<div class="ma-km-row">' +
        '<input class="ma-inp" id="ma-km" type="number" inputmode="numeric" min="0" step="1" placeholder="예: 12000" value="' + esc(kmVal) + '" aria-label="현재 총 주행거리 km">' +
        '<button class="ma-btn ma-btn-primary ma-km-save" id="ma-km-save" type="button">적용</button>' +
      '</div>' +
      (total != null
        ? '<div class="ma-auto-line" id="ma-auto-line"><span>누적 <b>' + fmtInt(total) + 'km</b></span><span>운행 종료 km 자동 합산 <b>+' + fmtKm(st.autoKm) + 'km</b></span></div>'
        : '<div class="ma-auto-line ma-auto-empty" id="ma-auto-line"><span>계기판 총 주행거리를 입력하면 지금부터 교체 주기를 계산해요' + (appTotal > 0 ? ' (기존 누적 ' + fmtInt(appTotal) + 'km)' : '') + '</span></div>') +
      '<p class="ma-hint">운행을 종료할 때마다 계기판 마감 km(또는 GPS 주행거리)가 자동으로 더해져요. 운행 중에는 팝업이 뜨지 않아요.</p>' +
    '</section>';

    // ── 상태 요약
    if (total != null && m) {
      var pills = "";
      if (ev.countDue > 0) pills += '<span class="ma-pill ma-pill-over">교체 필요 ' + ev.countDue + '건</span>';
      if (ev.countSoon > 0) pills += '<span class="ma-pill ma-pill-soon">곧 교체 ' + ev.countSoon + '건</span>';
      if (!pills) pills = '<span class="ma-pill ma-pill-ok">지금 교체할 항목 없음</span>';
      html += '<div class="ma-status" id="ma-status">' + pills + '<span class="ma-status-km">누적 ' + fmtInt(total) + 'km</span></div>';
    }

    // ── 소모품 목록
    html += '<div class="ma-sec-h ma-list-h"><h2>소모품 · 교체 주기</h2><span class="ma-sec-sub">' + (total != null ? "교체 필요 · 임박 순" : "총 주행거리 입력 후 표시") + '</span></div>';
    if (m) {
      if (!m.verified) html += '<div class="ma-card ma-warn">이 차종은 아직 공식 취급설명서 정비 주기가 확인되지 않았어요. 임의 수치를 만들지 않아요.</div>';
      if (!ev.sorted.length) html += '<div class="ma-card ma-empty">이 차종의 매뉴얼에 정비 주기 항목이 없어요.</div>';
      else html += '<div class="ma-list" id="ma-list">' + ev.sorted.map(function (it) { return itemHTML(it, total); }).join("") + '</div>';
    } else {
      html += '<div class="ma-card ma-empty">위에서 내 바이크 차종을 골라 주세요.</div>';
    }

    // ── 최근 교체 기록
    html += '<div class="ma-sec-h ma-list-h"><h2>최근 교체 기록</h2></div>';
    if (st.history.length) {
      var rows = st.history.slice(0, 5).map(function (h) {
        var d = new Date(h.at || Date.now());
        var ds = (d.getMonth() + 1) + "." + d.getDate();
        return '<div class="ma-hist-row"><span class="ma-hist-d">' + ds + '</span><b class="ma-hist-n">' + esc(h.name || "") + '</b><span class="ma-hist-k">' + fmtInt(h.km) + 'km</span></div>';
      }).join("");
      html += '<div class="ma-card ma-history" id="ma-history">' + rows + '</div>';
    } else {
      html += '<div class="ma-card ma-empty ma-history-empty">[교체 완료]를 누르면 여기에 기록돼요.</div>';
    }

    // ── 공식 매뉴얼 출처 + 면책
    if (m) {
      var srcNote = m.sourceNote ? '<p class="ma-src-note">' + esc(m.sourceNote) + '</p>' : "";
      var sev = m.severeFactorNote ? '<p class="ma-src-note"><b>가혹 조건 안내</b> ' + esc(m.severeFactorNote) + '</p>' : "";
      html += '<section class="ma-card ma-src" id="ma-src">' +
        '<div class="ma-sec-h"><h2>공식 취급설명서 출처</h2><span class="ma-vtag ' + (m.verified ? "ok" : "no") + '">' + (m.verified ? "공식 매뉴얼 확인" : "매뉴얼 미확인") + '</span></div>' +
        '<div class="ma-src-ed">' + esc(m.manualEdition || "") + '</div>' +
        (m.manualUrl ? '<a class="ma-src-link" href="' + esc(m.manualUrl) + '" target="_blank" rel="noopener noreferrer">취급설명서 원문 보기 ↗</a>' : "") +
        srcNote + sev +
        '<div class="ma-disclaimer" id="ma-disclaimer">' + esc(DISCLAIMER) + '</div>' +
      '</section>';
    }
    html += '<div class="ma-foot-note">운행 중 팝업 0회 · 알림은 운행 종료 직후 요약 카드와 상단·정비 배지로만 표시돼요.</div>';

    body.innerHTML = html;
    // keep scroll position roughly (body innerHTML replace resets scroll? no)
  }

  /* ───────────────────────── UI: end-of-ride summary ───────────────────────── */
  function summaryVisible() {
    var s = byId("ma-end-summary"); return !!(s && !s.hidden);
  }
  function ensureSummary() {
    if (byId("ma-end-summary")) return byId("ma-end-summary");
    var d = document.createElement("div");
    d.className = "ma-end-summary ma-root";
    d.id = "ma-end-summary";
    d.setAttribute("role", "status");
    d.setAttribute("aria-live", "polite");
    d.hidden = true;
    d.innerHTML =
      '<div class="ma-es-top"><span class="ma-es-eyebrow">운행 종료 · 정비 알림</span>' +
        '<button class="ma-es-x" id="ma-es-close" type="button" aria-label="정비 요약 닫기">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
        '</button></div>' +
      '<div class="ma-es-title" id="ma-es-title"></div>' +
      '<div class="ma-es-sub" id="ma-es-sub"></div>' +
      '<ul class="ma-es-list" id="ma-es-list"></ul>' +
      '<button class="ma-btn ma-btn-primary ma-es-open" id="ma-es-open" type="button">정비 알림 보기</button>';
    document.body.appendChild(d);
    return d;
  }
  function bindSummaryOnce() {
    if (boundSummary) return; boundSummary = true;
    var d = ensureSummary();
    d.addEventListener("click", function (e) {
      var t = e.target; if (!t) return;
      if (t.closest && t.closest("#ma-es-close")) { dismissSummary(); return; }
      if (t.closest && t.closest("#ma-es-open")) { dismissSummary(); openScreen(); return; }
    });
  }
  function paintSummary() {
    var ev = evaluate();
    var d = ensureSummary();
    var ps = st.pendingSummary || {};
    var title = byId("ma-es-title"), sub = byId("ma-es-sub"), list = byId("ma-es-list");
    if (title) {
      var parts = [];
      if (ev.countDue > 0) parts.push('교체 필요 <em class="ma-em ' + (ev.over.length ? "red" : "orange") + '">' + ev.countDue + '</em>');
      if (ev.countSoon > 0) parts.push('곧 교체 <em class="ma-em yellow">' + ev.countSoon + '</em>');
      title.innerHTML = parts.join(' · ') || '정비 알림';
    }
    if (sub) {
      var ride = ps.rideKm ? ('이번 운행 +' + fmtKm(ps.rideKm) + 'km' + (ps.src === "gps" ? " (GPS)" : " (계기판)") + ' 자동 반영') : '이번 운행 주행거리 반영';
      sub.textContent = ride + ' · 누적 ' + fmtInt(ev.total) + 'km';
    }
    if (list) {
      var show = ev.sorted.filter(function (it) { return it.level === "over" || it.level === "due" || it.level === "soon"; });
      var top = show.slice(0, 3);
      var rows = top.map(function (it) {
        var chip = LEVEL_CHIP[it.level] || "na";
        var badge = LEVEL_TEXT[it.level] || "";
        var rem = it.remainKm > 0 ? fmtInt(it.remainKm) + "km 남음" : fmtInt(-it.remainKm) + "km 초과";
        return '<li class="ma-es-item"><span class="ma-chip ma-chip-' + chip + '">' + esc(badge) + '</span><b class="ma-es-name">' + esc(it.name) + '</b><span class="ma-es-rem">' + esc(rem) + '</span></li>';
      }).join("");
      if (show.length > top.length) rows += '<li class="ma-es-more">외 ' + (show.length - top.length) + '건</li>';
      list.innerHTML = rows;
    }
  }
  function maybeShowSummary() {
    if (isDriving()) { hideSummary(); return; }
    if (!st.pendingSummary || screenOpen) { if (!st.pendingSummary) hideSummary(); return; }
    var ev = evaluate();
    if (!ev.badgeN) { st.pendingSummary = null; save(); hideSummary(); return; }
    bindSummaryOnce();
    var d = ensureSummary();
    paintSummary();
    var wasHidden = d.hidden;
    d.hidden = false;
    if (wasHidden) {
      stats.summaryShows++;
      if (isDriving()) { stats.shownWhileDriving++; stats.poppedWhileDriving++; hideSummary(); }
    }
  }
  function hideSummary() {
    var d = byId("ma-end-summary"); if (d) d.hidden = true;
  }

  /* ───────────────────────── UI: in-app badges & care panel card ───────────────────────── */
  var ICON_WRENCH = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6.5a4 4 0 0 0-5.2 5.2L4 17v3h3l5.3-5.3a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.2-2.2z"/></svg>';

  function ensureDriveTabBadge() {
    var tab = q('#tabbar [data-screen="drive"]');
    if (!tab) return null;
    var b = tab.querySelector(".ma-tab-badge");
    if (!b) { b = document.createElement("i"); b.className = "ma-tab-badge"; b.hidden = true; b.setAttribute("aria-hidden", "true"); tab.appendChild(b); }
    return b;
  }
  function paintDriveTabBadge(ev) {
    var b = ensureDriveTabBadge(); if (!b) return;
    if (ev.badgeN > 0) { b.hidden = false; b.className = "ma-tab-badge " + ev.badgeLevel; b.textContent = ev.badgeN > 99 ? "99+" : String(ev.badgeN); }
    else { b.hidden = true; b.textContent = ""; }
  }
  function ensureCareCard() {
    var host = byId("care-panel"); if (!host) return null;
    var card = host.querySelector("#ma-care-card");
    if (!card) {
      card = document.createElement("button");
      card.type = "button";
      card.id = "ma-care-card";
      card.className = "ma-care-card ma-root";
      card.setAttribute("data-ma-open", "1");
      host.insertBefore(card, host.firstChild);
    }
    return card;
  }
  function paintCareCard(ev) {
    var card = ensureCareCard(); if (!card) return;
    var pills = "", sub = "", cls = "ma-care-card ma-root";
    var nx = null;
    for (var i = 0; i < ev.sorted.length; i++) {
      var itx = ev.sorted[i];
      if ((itx.level === "ok" || itx.level === "soon") && itx.remainKm != null) { nx = itx; break; }
    }
    var tileSubTxt = "";
    if (ev.needsSetup) {
      sub = "내 바이크 차종과 총 주행거리를 입력하면 소모품 교체 시기를 알려드려요";
      tileSubTxt = "내 바이크 설정하고 알림 받기";
    } else if (ev.badgeN > 0) {
      cls += " has-alert " + ev.badgeLevel;
      if (ev.countDue > 0) pills += '<span class="ma-pill ma-pill-over">교체 필요 ' + ev.countDue + '</span>';
      if (ev.countSoon > 0) pills += '<span class="ma-pill ma-pill-soon">곧 교체 ' + ev.countSoon + '</span>';
      var p = ev.primary;
      sub = p ? (p.name + " · " + (p.remainKm > 0 ? fmtInt(p.remainKm) + "km 남음" : fmtInt(-p.remainKm) + "km 초과") + " · 누적 " + fmtInt(ev.total) + "km") : "";
      tileSubTxt = (ev.countDue > 0 ? "교체 필요 " + ev.countDue : "") + (ev.countDue > 0 && ev.countSoon > 0 ? " · " : "") + (ev.countSoon > 0 ? "곧 교체 " + ev.countSoon : "");
    } else {
      sub = nx ? ("다음 " + nx.name + " " + fmtInt(nx.remainKm) + "km 남음 · 누적 " + fmtInt(ev.total) + "km") : ("누적 " + fmtInt(ev.total) + "km");
      tileSubTxt = nx ? ("다음 " + nx.name + " · " + fmtInt(nx.remainKm) + "km 남음") : "지금 교체할 항목 없음";
    }
    card.className = cls;
    card.innerHTML = '<span class="ma-cc-ico">' + ICON_WRENCH + '</span>' +
      '<span class="ma-cc-txt"><span class="ma-cc-hd"><b class="ma-cc-title">정비 알림</b>' + pills + '</span>' +
      '<span class="ma-cc-sub">' + esc(sub) + '</span></span>' +
      '<span class="ma-cc-go" aria-hidden="true">›</span>';
    // 정비 주기 허브 타일 배지
    var host = byId("care-panel");
    var tile = host ? host.querySelector('[data-action="open-maint"]') : null;
    if (tile) {
      // 앱 자체 계산(구 방식) 대신 우리 모듈 상태로 타일 설명을 맞춘다
      var tsub = tile.querySelector(".ht-sub");
      if (tsub && tileSubTxt && tsub.textContent !== tileSubTxt) tsub.textContent = tileSubTxt;
      var tb = tile.querySelector(".ma-tile-badge");
      if (ev.badgeN > 0) {
        if (!tb) { tb = document.createElement("i"); tb.className = "ma-tile-badge"; tb.setAttribute("aria-hidden", "true"); tile.appendChild(tb); tile.classList.add("ma-has-badge"); }
        tb.className = "ma-tile-badge " + ev.badgeLevel;
        tb.textContent = String(ev.badgeN);
      } else if (tb) { tb.remove(); tile.classList.remove("ma-has-badge"); }
    }
  }
  function observeCarePanel() {
    var host = byId("care-panel"); if (!host || host.dataset.maObs === "1") return;
    host.dataset.maObs = "1";
    try {
      var mo = new MutationObserver(function () {
        if (byId("care-panel")) { try { paintCareCard(evaluate()); } catch (e) {} }
      });
      mo.observe(host, { childList: true });
    } catch (e) {}
    try { paintCareCard(evaluate()); } catch (e2) {}
  }
  function refreshUI() {
    var ev = evaluate();
    try { paintDriveTabBadge(ev); } catch (e) {}
    try { observeCarePanel(); paintCareCard(ev); } catch (e2) {}
    if (screenOpen) { var b = byId("ma-hd-badge"); if (b) { if (ev.badgeN > 0) { b.hidden = false; b.className = "ma-hd-badge " + ev.badgeLevel; b.textContent = String(ev.badgeN); } else { b.hidden = true; } } }
  }

  /* ───────────────────────── capture-phase entry interception ───────────────────────── */
  function onDocClickCapture(e) {
    var t = e.target; if (!t || !t.closest) return;
    var entry = t.closest('[data-ma-open], [data-action="open-maint"]');
    if (!entry) return;
    e.preventDefault(); e.stopPropagation();
    openScreen();
  }

  /* ───────────────────────── legacy alert off ─────────────────────────
   * 기존 app.js 의 자체 정비 토스트(checkMaintAlerts — 30틱마다, 운행 중에도 호출)는
   * 우리 모듈과 중복되고 "운행 중 팝업 0회" 원칙을 깨므로, 앱 상태에서만 무력화한다.
   *  - S.manuals.db = null (loaded=true 로 다시 fetch도 막음) → checkMaintAlerts 즉시 반환
   *  - S.bike.odoSynced = true → updateTodayFromTracker 가 운행 중 앱 자체 정비 토스트를 부르지 않게
   *  - 앱의 openMaintSheet 진입점은 우리 화면으로 연결 (app.js 코드는 무수정) */
  function neutralizeLegacyAlerts() {
    try {
      var S = appS(); if (!S) return;
      if (!S.manuals) S.manuals = {};
      if (!S.manuals.__maLegacyOff) {
        S.manuals.__maLegacyOff = true;
        S.manuals.loaded = true;
        S.manuals.db = null;
      }
      try { if (S.bike) S.bike.odoSynced = true; } catch (e1) {}
      try {
        if (window.__rider && window.__rider.actions && window.__rider.actions.openMaintSheet && !window.__rider.actions.__maHooked) {
          window.__rider.actions.openMaintSheet = function () { openScreen(); };
          window.__rider.actions.__maHooked = true;
        }
      } catch (e2) {}
    } catch (e) {}
  }

  /* ───────────────────────── boot ───────────────────────── */
  var booted = false;
  function boot() {
    if (booted) return; booted = true;
    bindScreenOnce();
    bindSummaryOnce();
    document.addEventListener("click", onDocClickCapture, true);
    document.addEventListener("visibilitychange", function () { try { poll(); } catch (e) {} });
    window.addEventListener("focus", function () { try { poll(); } catch (e) {} });
    loadDb();
    neutralizeLegacyAlerts();
    // app.js(module) 실행 후 ____rider.state 준비를 기다렸다가 첫 폴링
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (appS()) { clearInterval(iv); try { neutralizeLegacyAlerts(); } catch (e0) {} try { if (totalKm() != null) syncAppTotal(); } catch (e1) {} try { poll(); } catch (e) {} refreshUI(); }
      else if (tries > 60) clearInterval(iv);
    }, 600);   /* v4.3.124: 250ms → 600ms */
    setInterval(function () { try { poll(); } catch (e) {} try { neutralizeLegacyAlerts(); } catch (e2) {} }, POLL_MS);
    // 앱 화면 전환/재렌더 후 배지·카드 재부착 (가벼운 감시)
    setInterval(function () { try { if (!byId("care-panel")) return; observeCarePanel(); ensureDriveTabBadge(); } catch (e) {} }, 1500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
  // __rider.state 가 아직 없으면 한 번 더 확인
  setTimeout(function () { try { if (!booted) boot(); } catch (e) {} }, 800);

  /* ───────────────────────── public API ───────────────────────── */
  window.__maintAlert = {
    v: "43123", version: VERSION, LS_KEY: LS_KEY, SOON_KM: SOON_KM, OVER_KM: OVER_KM, DISCLAIMER: DISCLAIMER,
    state: function () { return st; },
    resetState: function () { st = defaultState(); save(); hideSummary(); refreshUI(); if (screenOpen) renderScreen(); },
    evaluate: evaluate,
    items: function () { return evaluate().sorted; },
    counts: function () { var e = evaluate(); return { due: e.countDue, soon: e.countSoon, n: e.badgeN, level: e.badgeLevel, total: e.total, modelId: e.modelId }; },
    totalKm: totalKm,
    setModel: setModel,
    setTotalKm: setTotalKm,
    markReplaced: markReplaced,
    setLastKm: setLastKm,
    dismissSummary: dismissSummary,
    open: openScreen, close: closeScreen,
    isOpen: function () { return screenOpen; },
    summaryVisible: summaryVisible,
    maybeShowSummary: maybeShowSummary,
    poll: poll,
    refresh: function () { refreshUI(); if (screenOpen) renderScreen(); },
    stats: function () { return JSON.parse(JSON.stringify(stats)); },
    db: function () { return db; },
    dbState: function () { return dbState; }
  };
})();
