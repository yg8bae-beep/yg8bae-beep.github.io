/* ═══════════════════════════════════════════════════════════════════════════
   v4.3.128 — 유휴 프리워밍(instant switch) · classic script · 마지막 로드
     · 실기기 요청(2027-01-01 09:20 KST): "너무 느린 부분에서 저게 자주 돌아가니까 짜증나
       그냥 온라인으로 기능들 미리미리 준비해뒀다가 넘어가듯이 해야지"
     · 홈(지도)이 다 그려진 뒤 유휴 시간(requestIdleCallback)에, 사용자가 누르기 전에
       미리 준비해 두는 것만 가볍게 한다. 막는 동작·전체 화면 로더·폴링 없음.
       1) econ  — ECON.econRefreshFromServer(): MAX·RPM·프로필 값 1회 조용히 갱신
       2) hud   — __v43127UnifiedHud.warmDetail(): 현황판 상세 시트 HTML 미리 빌드
       3) sheet — openSheet 컨테이너 스타일 워밍업(레이아웃 1회 강제 계산 → 첫 시트 열기 지연 제거)
     · 한 번만 실행 · 화면이 백그라운드(document.hidden)면 건너뜀 · 실패는 전부 조용히 무시
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__v43128Prewarm) return;
  var W = window, D = document;
  var API = (W.__v43128Prewarm = { version: "4.3.128", ran: false, steps: [] });
  var now = function () { try { return (W.performance && W.performance.now) ? W.performance.now() : Date.now(); } catch (e) { return Date.now(); } };

  function step(name, fn) {
    var t0 = now();
    try {
      var r = fn();
      if (r && typeof r.then === "function") {
        r.then(function () { API.steps.push({ name: name, ok: true, ms: Math.round(now() - t0) }); },
               function () { API.steps.push({ name: name, ok: false, ms: Math.round(now() - t0) }); });
        return;
      }
      API.steps.push({ name: name, ok: true, ms: Math.round(now() - t0) });
    } catch (e) { API.steps.push({ name: name, ok: false, ms: Math.round(now() - t0) }); }
  }

  function idle(fn, timeout) {
    try {
      if (typeof W.requestIdleCallback === "function") return W.requestIdleCallback(fn, { timeout: timeout || 2600 });
    } catch (e) {}
    return setTimeout(fn, 900);
  }

  /* ── v4.3.134 P1-4: 개방화장실 JSON 유휴 선반입(현 권역 + 인접 권역만) ──────────────────────────────
     · SHELL 에 22파일(5.5MB)을 넣지 않는다 → SW dataNetFirst 가 응답을 캐논 키로 CACHE 에 적재한다.
     · 위치: 내 위치(S.myPos) → 없으면 지도 중심. 현 권역(포함·경계 0.5km) + 가까운 인접 최대 2개(45km 이내).
     · 예산: 1회 최대 4파일·1.0MB. 같은 데이터 버전·24시간 TTL 이면 재요청 0.
     · 데이터 절약 존중: OS saveData → 항상 건너뜀 · 앱 데이터 절약 모드(기본 ON)면 Wi‑Fi/이더넷에서만.
     · 오프라인 · SW 미제어 · 위치 없음 → 건너뜀(기록 안 함 → 다음 실행에 재시도). 실패는 전부 조용히. */
  var TOI_LS = "mxm_toilet_prefetch_v1";
  var TOI_MAX_FILES = 4, TOI_MAX_BYTES = 1048576, TOI_MAX_ADJ = 2, TOI_RADIUS_KM = 45, TOI_TTL_MS = 24 * 3600 * 1000, TOI_KEEP_KEYS = 12, TOI_NEAR_KM = 0.5;
  function toiReadRec() { try { var r = JSON.parse(W.localStorage.getItem(TOI_LS) || "null"); return (r && typeof r === "object") ? r : null; } catch (e) { return null; } }
  function toiWriteRec(rec) { try { W.localStorage.setItem(TOI_LS, JSON.stringify(rec)); } catch (e) { } }
  function toiBBoxKm(lat, lng, p) {
    var dLat = lat < p.minLat ? p.minLat - lat : (lat > p.maxLat ? lat - p.maxLat : 0);
    var dLng = lng < p.minLng ? p.minLng - lng : (lng > p.maxLng ? lng - p.maxLng : 0);
    var ky = 111.32, kx = 111.32 * Math.cos(lat * Math.PI / 180);
    return Math.sqrt((dLat * ky) * (dLat * ky) + (dLng * kx) * (dLng * kx));
  }
  /* 순수 함수: {ver, keys:[받을 키], bytes, cached:[이미 받아둔 키]} */
  function toiletPlan(lat, lng, man, rec, opts) {
    var o = opts || {};
    var maxFiles = o.maxFiles || TOI_MAX_FILES, maxBytes = o.maxBytes || TOI_MAX_BYTES;
    var maxAdj = o.maxAdj == null ? TOI_MAX_ADJ : o.maxAdj, radiusKm = o.radiusKm == null ? TOI_RADIUS_KM : o.radiusKm;
    var ttl = o.ttlMs == null ? TOI_TTL_MS : o.ttlMs, nowMs = o.now || Date.now();
    var provs = (man && Array.isArray(man.provinces)) ? man.provinces : [];
    if (!provs.length || lat == null || lng == null || isNaN(+lat) || isNaN(+lng)) return { ver: "", keys: [], bytes: 0, cached: [] };
    var ver = String(man.updated || "") + "|" + String(man.total || 0);
    var prev = (rec && rec.ver === ver && rec.keys && typeof rec.keys === "object") ? rec.keys : {};
    var items = provs.map(function (p) { return { p: p, d: toiBBoxKm(+lat, +lng, p) }; });
    items.sort(function (a, b) { return (a.d - b.d) || String(a.p.key).localeCompare(String(b.p.key)); });
    var picked = [], keys = [], cached = [], bytes = 0, adj = 0;
    var pushIf = function (it, isAdj) {
      var k = it.p.key, size = +it.p.bytes || 0;
      if (!k || picked.indexOf(k) >= 0) return;
      if (prev[k] && (nowMs - (+prev[k] || 0)) < ttl) { picked.push(k); cached.push(k); return; }
      if (picked.length >= maxFiles) return;
      if (isAdj && adj >= maxAdj) return;
      if (bytes + size > maxBytes) return;
      picked.push(k); keys.push(k); bytes += size; if (isAdj) adj += 1;
    };
    for (var i = 0; i < items.length; i++) if (items[i].d <= TOI_NEAR_KM) pushIf(items[i], false);
    for (var j = 0; j < items.length; j++) { var it = items[j]; if (it.d <= TOI_NEAR_KM) continue; if (it.d > radiusKm) break; pushIf(it, true); }
    return { ver: ver, keys: keys, bytes: bytes, cached: cached };
  }
  function toiGate() {
    var N = W.navigator || {};
    if (N.onLine === false) return "offline";
    try { var ns = W.MXMNet && W.MXMNet.state; if (ns === "offline") return "offline"; } catch (e) { }
    if (!(N.serviceWorker && N.serviceWorker.controller)) return "no_sw_controller";
    var c = N.connection || N.mozConnection || N.webkitConnection || null;
    if (c && (c.saveData === true || c.saveData === "true")) return "os_save_data";
    var ST = null; try { ST = W.__rider && W.__rider.state; } catch (e) { ST = null; }
    var ds = !(ST && ST.settings && ST.settings.dataSaver === false);
    if (ds && !(c && (c.type === "wifi" || c.type === "ethernet"))) return "datasaver_non_wifi";
    return "";
  }
  function toiPosition() {
    var ST = null; try { ST = W.__rider && W.__rider.state; } catch (e) { ST = null; }
    try { if (ST && ST.myPos && ST.myPos.lat != null && ST.myPos.lng != null) return { lat: +ST.myPos.lat, lng: +ST.myPos.lng, src: "myPos" }; } catch (e) { }
    try { var A = W.__rider && W.__rider.actions; var mc = (A && typeof A.mapCenter === "function") ? A.mapCenter() : null; if (mc && mc.lat != null && mc.lng != null) return { lat: +mc.lat, lng: +mc.lng, src: "mapCenter" }; } catch (e) { }
    return null;
  }
  function toiletsWarm() {
    try {
      var gate = toiGate();
      if (gate) return Promise.resolve({ ran: false, gate: gate });
      var pos = toiPosition();
      if (!pos) return Promise.resolve({ ran: false, gate: "no_pos" });
      var rec = toiReadRec();
      return fetch("./data/toilets/toilets_index.json", { cache: "no-cache" }).then(function (r) {
        if (!r || !r.ok) throw new Error("manifest");
        return r.json();
      }).then(function (man) {
        return new Promise(function (resolve) {
          var plan = toiletPlan(pos.lat, pos.lng, man, rec, {});
          API.toiletLastPlan = { ver: plan.ver, keys: plan.keys.slice(), cached: plan.cached.slice(), bytes: plan.bytes, lat: pos.lat, lng: pos.lng, src: pos.src };
          if (!plan.keys.length) { resolve({ ran: false, gate: plan.cached.length ? "up_to_date" : "no_keys" }); return; }
          var done = 0, failed = 0, idx = 0, okKeys = [], CONC = 2;
          var finish = function () {
            if (okKeys.length) {
              var nowTs = Date.now();
              var prev = (rec && rec.ver === plan.ver && rec.keys) ? rec.keys : {};
              var nextKeys = {};
              for (var kk in prev) if (Object.prototype.hasOwnProperty.call(prev, kk) && (nowTs - (+prev[kk] || 0)) < TOI_TTL_MS) nextKeys[kk] = prev[kk];
              for (var i = 0; i < plan.cached.length; i++) nextKeys[plan.cached[i]] = prev[plan.cached[i]] || nowTs;
              for (var j = 0; j < okKeys.length; j++) nextKeys[okKeys[j]] = nowTs;
              var ksList = Object.keys(nextKeys).sort(function (a, b) { return (+nextKeys[a] || 0) - (+nextKeys[b] || 0); });
              while (ksList.length > TOI_KEEP_KEYS) { delete nextKeys[ksList.shift()]; }
              toiWriteRec({ ver: plan.ver, at: nowTs, keys: nextKeys, lat: +pos.lat.toFixed(3), lng: +pos.lng.toFixed(3) });
            }
            resolve({ ran: true, keys: okKeys, failed: failed, bytes: plan.bytes });
          };
          var next = function () {
            if (idx >= plan.keys.length) return;
            var k = plan.keys[idx++];
            fetch("./data/toilets/" + encodeURIComponent(k) + ".json", { cache: "no-cache" }).then(function (res) {
              if (res && res.ok) okKeys.push(k); else failed += 1;
            }, function () { failed += 1; }).then(function () {
              done += 1;
              if (done === plan.keys.length) finish(); else next();
            });
          };
          while (idx < plan.keys.length && idx < CONC) next();
        });
      }).catch(function (e) { return { ran: false, gate: "error" }; });
    } catch (e) { return Promise.resolve({ ran: false, gate: "error" }); }
  }
  API.toiletPlanPure = toiletPlan;

  function warmed() {
    /* 막는 일이 없는 유휴 작업만 */
    step("hudDetail", function () { var H = W.__v43127UnifiedHud; return (H && typeof H.warmDetail === "function") ? H.warmDetail() : false; });
    step("sheetCss", function () { var d = D.createElement("div"); d.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none"; d.className = "sheet-backdrop"; D.body.appendChild(d); var h = d.offsetHeight; d.remove(); return h >= 0; });
    step("econ", function () { var E = W.ECON; if (!E || typeof E.econRefreshFromServer !== "function") return false; return E.econRefreshFromServer(); });
    step("toilets", function () { return toiletsWarm(); });
  }

  function schedule() {
    if (API.ran) return;
    if (!(D.documentElement.dataset.ready === "1" && D.documentElement.dataset.splashDone === "1")) return;
    API.ran = true;
    var fire = function () {
      try { if (D.hidden) return; } catch (e) {}
      idle(warmed, 2600);
    };
    setTimeout(fire, 1600);
  }

  var tries = 0;
  (function wait() {
    tries += 1;
    try { schedule(); } catch (e) {}
    if (!API.ran && tries < 900) setTimeout(wait, 120);
  })();
})();
