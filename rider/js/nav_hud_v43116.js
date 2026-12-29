/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.116 — 내비게이션 HUD 드롭인 시제품 (module · </body> 직전)
 *
 *  앱 코어(js/app.js · js/map.js) 무패치 · 순수 드롭인. window.__rider / mapView 만 읽는다.
 *
 *  ① 과속 빨간 테두리 깜빡임 + 점진 비프음
 *     · 단속 카메라 알림 중 현재 속도가 제한속도 초과 → 지도 외곽(#map-overspeed-glow)에
 *       과하지 않은 대기업 스타일 빨간 비네팅(3단계 강도: +5 / +10 / +20 km/h, +1~+4는 'pre' 약)
 *     · WebAudio 점진 비프음 — 단계가 오를수록 간격↓(1300→1000→620→360ms) · 음↑(520→660→820→1040Hz)
 *     · [비프] 버튼(왼쪽 메뉴 아래 56px)으로 켜고 끄기 · localStorage 저장
 *
 *  ② 주행 방향 자동 회전(헤딩업)
 *     · [주행] 버튼(오른쪽 [내비] 바로 위 56px) 1탭 = 정북 고정 ↔ 헤딩업(주행 방향)
 *     · GPS heading → deviceorientation(나침반) → GPS bearing(직전 좌표 대비) 순으로 사용
 *     · 220ms 지수 보간 + 0.8° 데드밴드 · 정지(<2.5km/h) 시 목표 고정 → 회전 떨림 0
 *     · CSS rotate/scale(개별 변환 속성)로 #map 회전(중심 기준 확대 2.39× → 회전 모서리 노출 0)
 *       → Leaflet zoom 1단계↓ 로 시각 배율 보정 · 내 아바타(.mk-rider-me)는 역회전해 항상 수직
 *     · 헤딩업 중 [맞춤] 1탭 = 정북 복귀 + 전체 맞춤(기존 동작 유지)
 *
 *  ③ 카메라 300m·100m 2단계 음성 + 제한속도 큰 표지판
 *     · 새 카메라: 300m 이내 '300미터 앞 단속 카메라, 제한속도 N킬로' 1회
 *                 100m 이내 '100미터 앞 단속 카메라, 제한속도 N킬로' 1회
 *       (앱 엔진의 단발 음성·단발 비프는 HUD가 대체 — 중복 발사 0 · 진동·플래시는 유지)
 *     · 도로 표지판 느낌의 큰 원형 제한속도 배지(64~84px) + 거리/예고·근접/현재속도
 *       100m 이내 = '근접' 강조(붉은 링 펄스) · 아바타와 겹침 0(가용 높이에 맞춰 크기 자동)
 *       기존 #cam-big-alert · #map-cam-sign · 팁/퀘스트 칩은 표지판 표시 중 숨김
 *
 *  ④ 핵심 원칙 (#77708) 그대로: 오토바이 모드 기본 = 후방만 / 자동차 모드 기본 = 전방+후방+구간
 *     — 이 모듈은 설정·기본값을 바꾸지 않는다(읽기만).
 *
 *  테스트 훅: window.__NAVHUD116 = { state(), toggleHeadingUp(), toggleBeep(), ... }
 *  커스텀 이벤트: 'navhud:beep' {tier,freq,interval} · 'navhud:voice' {stage,text,key}
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__NAVHUD116 && window.__NAVHUD116.version) return;

  var VERSION = "4.3.116";
  var LS_KEY = "rider_navhud_v1";
  var HOLD_KMH = 2.5;          // 이 속도 미만 = 정지 → 회전 목표 고정(떨림 0)
  var HEAD_TAU_MS = 220;       // 헤딩 보간 시정수(부드러운 회전)
  var HEAD_DEADBAND_DEG = 0.8; // 목표 갱신 데드밴드(나침반 미세 떨림 차단)
  var NEAR_M = 100;            // '근접' 강조 기준
  var FAR_M = 300;             // 1단계 예고 기준
  var RECENTER_MS = 380;       // 헤딩업 중 아바타 중앙 정렬 주기
  var DRAG_GRACE_MS = 6000;    // 사용자가 지도를 끌면 그 뒤 6초는 정렬하지 않음

  /* 과속 단계 — 3단계 강도(+5/+10/+20) + 'pre'(+1~+4 약) */
  var BEEP = {
    "pre": { iv: 1300, f: 520, dur: 60 },
    "1":   { iv: 1000, f: 660, dur: 65 },
    "2":   { iv: 620,  f: 820, dur: 70 },
    "3":   { iv: 360,  f: 1040, dur: 75, double: true }
  };

  var H = {
    headingUp: false,
    beep: true,
    heading: 0,          // 보간된 현재 헤딩(도)
    target: null,        // 목표 헤딩(도)
    hasHeading: false,
    lastFrame: 0,
    baseZoom: 0,
    scale: 1,
    zoomDelta: 0,
    lastCenterAt: 0,
    recenters: 0,
    userDragUntil: 0,
    tier: "",            // "", "pre", "1", "2", "3"
    over: 0, speed: 0, limit: 0,
    stage: "",           // "", "far", "near"
    dist: 0,
    nextBeepAt: 0,
    lastTier: "",
    voiceCam: null,
    voiceCamNullAt: 0,
    userVoicePref: true,
    audio: null,
    stats: { beeps: 0, audioBeeps: 0, tiers: { pre: 0, "1": 0, "2": 0, "3": 0 }, beepTimes: [] },
    voiceLog: [],
    ready: false,
    _lastRotTxt: "",
    _lastAvatar: null
  };

  function q(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function getS() { try { return window.__rider && window.__rider.state; } catch (e) { return null; } }
  function getA() { try { return window.__rider && window.__rider.actions; } catch (e) { return null; } }
  function getMapView() { try { return window.__rider && window.__rider.mapView; } catch (e) { return null; } }
  function normDeg(d) { d = Number(d) || 0; return ((d % 360) + 360) % 360; }
  function angDiff(from, to) { return ((((to - from) % 360) + 540) % 360) - 180; }
  function rad(d) { return d * Math.PI / 180; }
  function distM(a, b) {
    try {
      var R = 6371000, p = Math.PI / 180;
      var x = (b.lng - a.lng) * p * Math.cos(((a.lat + b.lat) / 2) * p), y = (b.lat - a.lat) * p;
      return Math.hypot(x, y) * R;
    } catch (e) { return 0; }
  }
  function bearingDeg(a, b) {
    var y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
    var x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
    return normDeg(Math.atan2(y, x) * 180 / Math.PI);
  }
  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {};
      if (typeof p.beep === "boolean") H.beep = p.beep;
      if (typeof p.headingUp === "boolean") H.headingUp = p.headingUp;
    } catch (e) {}
  }
  function savePrefs() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ beep: H.beep, headingUp: H.headingUp, v: VERSION })); } catch (e) {}
  }

  /* ─────────────────────────────────────────────────────────────── ① 과속 비네팅 */
  function overspeedInfo() {
    var S = getS(); if (!S) return { on: false };
    var a = S.camAlert;
    if (!a || !a.cam) return { on: false };
    var limit = Math.round(+a.cam.limit || 50);
    var speed = Number(a.speed);
    if (!isFinite(speed) || speed <= 0) { try { speed = Number(S.myPos && S.myPos.speed) || 0; } catch (e) { speed = 0; } }
    speed = Math.round(speed);
    var over = speed - limit;
    var tier = "";
    if (over >= 20) tier = "3";
    else if (over >= 10) tier = "2";
    else if (over >= 5) tier = "1";
    else if (over >= 1) tier = "pre";
    return { on: !!tier, tier: tier, speed: speed, limit: limit, over: over };
  }

  function applyVignette(info) {
    var sc = q("#screen-map"), glow = q("#map-overspeed-glow");
    if (!sc || !glow) return;
    H.tier = info.on ? info.tier : "";
    if (info.on) {
      if (glow.getAttribute("data-navtier") !== info.tier) glow.setAttribute("data-navtier", info.tier);
      if (!glow.classList.contains("navhud-vig")) glow.classList.add("navhud-vig");
      if (sc.getAttribute("data-navhud-over") !== info.tier) sc.setAttribute("data-navhud-over", info.tier);
    } else {
      if (glow.classList.contains("navhud-vig")) glow.classList.remove("navhud-vig");
      if (glow.hasAttribute("data-navtier")) glow.removeAttribute("data-navtier");
      if (sc.hasAttribute("data-navhud-over")) sc.removeAttribute("data-navhud-over");
    }
  }

  /* ─────────────────────────────────────────────────────────────── WebAudio 비프 */
  function audioCtx() {
    if (H.audio) { try { if (H.audio.state === "suspended") H.audio.resume(); } catch (e) {} return H.audio; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      H.audio = new AC();
      if (H.audio.state === "suspended") { try { H.audio.resume(); } catch (e) {} }
    } catch (e) { H.audio = null; }
    return H.audio;
  }
  function tone(freq, durMs) {
    var ctx = audioCtx();
    if (!ctx) return false;
    try {
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = "sine"; osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.17, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + durMs / 1000 + 0.02);
      return true;
    } catch (e) { return false; }
  }

  function processBeeps(info, now) {
    if (!info.on) { H.nextBeepAt = 0; H.lastTier = ""; return; }
    if (info.tier !== H.lastTier) {
      /* 단계 상승/변경 → 즉시 첫 비프 */
      H.nextBeepAt = now + 40;
      H.lastTier = info.tier;
    }
    if (!H.beep) { H.nextBeepAt = 0; return; }
    if (now < H.nextBeepAt) return;
    var cfg = BEEP[info.tier] || BEEP["1"];
    H.nextBeepAt = now + cfg.iv;
    var ok = tone(cfg.f, cfg.dur);
    if (ok) {
      H.stats.audioBeeps += 1;
      if (cfg.double) setTimeout(function () { tone(cfg.f, cfg.dur); }, 95);
    }
    H.stats.beeps += 1;
    H.stats.tiers[info.tier] = (H.stats.tiers[info.tier] || 0) + 1;
    H.stats.beepTimes.push({ t: now, tier: info.tier, f: cfg.f, iv: cfg.iv });
    if (H.stats.beepTimes.length > 60) H.stats.beepTimes.shift();
    try { window.dispatchEvent(new CustomEvent("navhud:beep", { detail: { tier: info.tier, freq: cfg.f, interval: cfg.iv, at: now } })); } catch (e) {}
  }

  /* ───────────────────────────────────────────────── ③ 카메라 표지판 + 2단계 음성 */
  function camStageOf(dist) { return dist <= NEAR_M ? "near" : "far"; }

  function doVoice(text, stage, key) {
    H.voiceLog.push({ stage: stage, text: text, at: Date.now(), key: key });
    if (H.voiceLog.length > 40) H.voiceLog.shift();
    try { window.dispatchEvent(new CustomEvent("navhud:voice", { detail: { stage: stage, text: text, key: key } })); } catch (e) {}
    try { var A = getA(); if (A && typeof A.speak === "function") A.speak(text); } catch (e) {}
  }

  function processCamVoice(a) {
    var S = getS(); if (!S) return;
    /* v4.3.116 통합: camAlert 가 경계(300m)에서 한 프레임 널로 깜빡여도 1.5초 유예 — 300m 음성 중복 발사 0 */
    if (!a || !a.cam) {
      if (H.voiceCam) {
        if (!H.voiceCamNullAt) H.voiceCamNullAt = Date.now();
        if (Date.now() - H.voiceCamNullAt > 1500) { H.voiceCam = null; H.voiceCamNullAt = 0; }
      }
      return;
    }
    H.voiceCamNullAt = 0;
    var cam = a.cam;
    var key = String(cam.id != null ? cam.id : (cam.lat + "," + cam.lng + "," + (cam.limit || 50)));
    /* 같은 자리(≤80m)의 다른 카메라 행(병합·클러스터 전환)은 같은 카메라로 본다 — 300m 음성 중복 발사 방지 */
    var sameSpot = false;
    try {
      if (H.voiceCam && cam.lat != null && H.voiceCam.lat != null) {
        sameSpot = distM({ lat: H.voiceCam.lat, lng: H.voiceCam.lng }, { lat: cam.lat, lng: cam.lng }) <= 80;
      }
    } catch (e) {}
    if (!H.voiceCam || (!sameSpot && H.voiceCam.key !== key)) {
      H.voiceCam = { key: key, lat: cam.lat, lng: cam.lng, v300: false, v100: false };
    } else {
      H.voiceCam.key = key; H.voiceCam.lat = cam.lat; H.voiceCam.lng = cam.lng;
    }
    var d = Math.max(0, Math.round((a.distKm || 0) * 1000));
    var limit = Math.round(+cam.limit || 50);
    var preset = (S.settings && S.settings.camAlertPreset) || "normal";
    if (preset === "off") return;
    var canSpeak = H.userVoicePref && !(S.settings && S.settings.cameraSound === false);
    if (!canSpeak) return;
    if (!H.voiceCam.v300 && d <= FAR_M && d > NEAR_M) {
      H.voiceCam.v300 = true;
      doVoice("300미터 앞 단속 카메라, 제한속도 " + limit + "킬로", "300", key);
    }
    if (!H.voiceCam.v100 && d <= NEAR_M) {
      H.voiceCam.v100 = true; H.voiceCam.v300 = true;
      doVoice("100미터 앞 단속 카메라, 제한속도 " + limit + "킬로", "100", key);
    }
  }

  var FACE_SHORT = { rear: "후방", front: "전방", section: "구간" };

  function updateSign(a, info) {
    var sc = q("#screen-map"), sign = q("#navhud-sign");
    if (!sc || !sign) return;
    var show = !!(a && a.cam);
    if (!show) {
      if (!sign.hidden) sign.hidden = true;
      if (sc.hasAttribute("data-navhud-cam")) sc.removeAttribute("data-navhud-cam");
      H.stage = ""; H.dist = 0;
      return;
    }
    var dist = Math.max(0, Math.round((a.distKm || 0) * 1000));
    var limit = Math.round(+a.cam.limit || 50);
    var stage = camStageOf(dist);
    H.stage = stage; H.dist = dist; H.limit = limit; H.speed = info.speed || 0;
    if (sign.hidden) sign.hidden = false;
    if (sc.getAttribute("data-navhud-cam") !== "1") sc.setAttribute("data-navhud-cam", "1");
    if (sign.getAttribute("data-stage") !== stage) sign.setAttribute("data-stage", stage);
    var over = info.speed > limit;
    var overAttr = over ? "1" : "0";
    if (sign.getAttribute("data-over") !== overAttr) sign.setAttribute("data-over", overAttr);
    var set = function (id, txt) { var n = document.getElementById(id); if (n && n.textContent !== String(txt)) n.textContent = String(txt); };
    set("navhud-sign-num", limit);
    set("navhud-sign-dist", dist + "m");
    set("navhud-sign-tag", stage === "near" ? "근접" : "예고");
    set("navhud-sign-cur", (FACE_SHORT[a.cam.type] || "단속") + " · " + (info.speed || 0) + "km/h");
  }

  /* ───────────────────────────────────────────────────── 큰 제한속도 표지판 위치 */
  function avatarRect() {
    try {
      var sm = q("#screen-map");
      if (!sm) return null;
      var cs0 = getComputedStyle(sm);
      if (cs0.display === "none" || cs0.visibility === "hidden") return null;
      var icon = q("#screen-map .leaflet-marker-icon.mk-rider-me");
      if (!icon) return null;
      var t = Infinity, b = -Infinity, l = Infinity, r = -Infinity, n = 0;
      var kids = [icon].concat(Array.prototype.slice.call(icon.querySelectorAll("*")));
      for (var i = 0; i < kids.length; i++) {
        var k = kids[i], cs = getComputedStyle(k);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        var rr = k.getBoundingClientRect();
        if (!(rr.width >= 4) || !(rr.height >= 4)) continue;
        if (rr.top < -200 || rr.top > (window.innerHeight + 200)) continue;
        if (rr.top < t) t = rr.top;
        if (rr.bottom > b) b = rr.bottom;
        if (rr.left < l) l = rr.left;
        if (rr.right > r) r = rr.right;
        n += 1;
      }
      if (!n || !isFinite(t)) return null;
      return { top: t, bottom: b, left: l, right: r, width: r - l, height: b - t };
    } catch (e) { return null; }
  }

  function layoutSign() {
    var sign = q("#navhud-sign"); if (!sign || sign.hidden) return;
    try {
      var wrap = q("#screen-map .map-wrap"); if (!wrap) return;
      var wr = wrap.getBoundingClientRect();
      var mt = q("#map-top");
      var topAbs = (mt ? mt.getBoundingClientRect().bottom : wr.top + 100) + 8;
      /* 우측 열(내비·맞춤·주행 버튼 위)에 세로로 — 아바타(x 134~226)와 가로로 분리돼 겹침 0.
         위쪽은 지도 현황판 아래, 아래쪽은 [주행] 버튼 위. 남는 높이에 맞춰 원형 지름 자동(48~84). */
      var dir = q("#navhud-dir");
      var dirTop = (dir && !dir.hidden) ? dir.getBoundingClientRect().top : (wr.bottom - 120);
      var budget = Math.max(90, Math.floor(dirTop - 8 - topAbs));
      var ring = Math.max(48, Math.min(84, budget - 41)); /* 41 = 메타 2줄 + 간격 + 여백 */
      if (Math.abs((H._lastRing || 0) - ring) >= 1) {
        H._lastRing = ring;
        sign.style.setProperty("--nh-sg", ring + "px");
      }
      sign.style.top = Math.round(topAbs - wr.top) + "px";
    } catch (e) {}
  }

  /* ───────────────────────────────────────────────────────── ② 헤딩업(주행 방향) */
  var compass = null, compassAt = 0;
  function onOrient(e) {
    try {
      var h = null;
      if (e) {
        if (typeof e.webkitCompassHeading === "number" && isFinite(e.webkitCompassHeading)) h = e.webkitCompassHeading;
        else if (e.absolute && typeof e.alpha === "number" && isFinite(e.alpha)) h = (360 - e.alpha) % 360;
      }
      if (h != null) { compass = normDeg(h); compassAt = Date.now(); }
    } catch (err) {}
  }
  function requestCompassPermission() {
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        DeviceOrientationEvent.requestPermission().catch(function () {});
      }
    } catch (e) {}
  }

  var lastFix = null, lastFixAt = 0;
  function computeTarget(nowMs) {
    var S = getS(); if (!S) return null;
    var pos = S.myPos; if (!pos || pos.lat == null) return null;
    var speed = Number(pos.speed) || 0;
    /* 정지: 목표를 갱신하지 않는다 → 회전 떨림 0 */
    if (speed < HOLD_KMH) { lastFix = null; return null; }
    if (pos.heading != null && isFinite(Number(pos.heading))) return normDeg(Number(pos.heading));
    if (compass != null && (nowMs - compassAt) < 5000) return compass;
    if (lastFix && distM(lastFix, pos) >= 3) return bearingDeg(lastFix, pos);
    if (!lastFix || distM(lastFix, pos) >= 3) lastFix = { lat: pos.lat, lng: pos.lng };
    return null;
  }

  function neededScale(W, Hh, ox, oy) {
    var corners = [[0, 0], [W, 0], [0, Hh], [W, Hh]];
    var s = 1;
    for (var i = 0; i < corners.length; i++) {
      var dx = corners[i][0] - ox, dy = corners[i][1] - oy, d = Math.hypot(dx, dy);
      s = Math.max(s, d / Math.max(1, Math.min(ox, W - ox)), d / Math.max(1, Math.min(oy, Hh - oy)));
    }
    return s;
  }

  /* 회전 원점 = 지도 가시 안전영역의 중심 — 헤딩업 중 아바타가 서는 자리.
     ⚠ mapView.safeInsets() 는 #map(회전·확대된) 컨테이너 rect 기준이라 회전 후에는 값이 망가진다
        → 변형되지 않는 .map-wrap rect + 상단 현황판(#map-iocard)/하단 탭바(#tabbar) 로 직접 계산. */
  function anchorOf(mapEl) {
    var W = mapEl.clientWidth || 360, Hh = mapEl.clientHeight || 600;
    var ox = W / 2, oy = Hh / 2;
    try {
      var wrap = q("#screen-map .map-wrap") || q("#screen-map");
      var wr = wrap.getBoundingClientRect();
      var GAP = 16, top = GAP, bottom = GAP;
      var io = q("#map-iocard");
      if (io) { var r1 = io.getBoundingClientRect(); if (r1.width > 1 && r1.height > 1) top = Math.max(top, Math.round(r1.bottom - wr.top + GAP)); }
      var tb = q("#tabbar");
      if (tb) { var r2 = tb.getBoundingClientRect(); if (r2.width > 1 && r2.height > 1) bottom = Math.max(bottom, Math.round(wr.bottom - r2.top + GAP)); }
      ox = W / 2;
      oy = (top + (Hh - bottom)) / 2;
    } catch (e) {}
    ox = Math.max(80, Math.min(W - 80, ox));
    oy = Math.max(80, Math.min(Hh - 80, oy));
    return { ox: ox, oy: oy, W: W, H: Hh };
  }

  function applyHupGeometry() {
    var sc = q("#screen-map"), mapEl = q("#map");
    if (!sc || !mapEl) return null;
    var a = anchorOf(mapEl);
    var s = neededScale(a.W, a.H, a.ox, a.oy);
    H.scale = s; H.ox = a.ox; H.oy = a.oy;
    H.zoomDelta = Math.max(0, Math.round(Math.log2(s)));
    sc.style.setProperty("--navhud-scale", s.toFixed(3));
    sc.style.setProperty("--navhud-invs", (1 / s).toFixed(4));
    sc.style.setProperty("--navhud-ox", Math.round(a.ox) + "px");
    sc.style.setProperty("--navhud-oy", Math.round(a.oy) + "px");
    return a;
  }

  function centerAt(mv, lat, lng, zoom) {
    try {
      if (mv && typeof mv.focusMeManual === "function") return mv.focusMeManual(lat, lng, zoom);
      if (mv && typeof mv.focusMe === "function") return mv.focusMe(lat, lng, zoom);
    } catch (e) {}
    return false;
  }

  /* Leaflet 마커는 translate3d(x,y)·margin(-anchor) 로 놓인다 → CSS scale/rotate 를 '앵커점' 중심으로
     되돌리기 위해 transform-origin = (translate + iconAnchor) 로 맞춰 준다.
     (Leaflet 마커는 줌과 무관한 픽셀 스프라이트라 헤딩업 확대(scale)의 영향을 그대로 받으므로,
      역회전 + 역확대를 같은 앵커점에서 적용해 크기·방향을 정북 상태와 동일하게 유지한다.) */
  function parsePx(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function syncMarkerOrigins() {
    try {
      var els = document.querySelectorAll("#map .leaflet-marker-icon");
      for (var i = 0; i < els.length; i++) {
        var el = els[i], t = el.style.transform || "";
        if (el.__nhOrgT === t) continue;
        el.__nhOrgT = t;
        var m = /translate3d\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px/.exec(t);
        if (!m) continue;
        var ax = -parsePx(el.style.marginLeft), ay = -parsePx(el.style.marginTop);
        var o = (parseFloat(m[1]) + ax) + "px " + (parseFloat(m[2]) + ay) + "px";
        if (el.style.transformOrigin !== o) el.style.transformOrigin = o;
      }
    } catch (e) {}
  }
  function clearMarkerOrigins() {
    try {
      var els = document.querySelectorAll("#map .leaflet-marker-icon");
      for (var i = 0; i < els.length; i++) {
        if (els[i].style.transformOrigin) els[i].style.transformOrigin = "";
        els[i].__nhOrgT = null;
      }
    } catch (e) {}
  }

  function applyRotation() {
    var sc = q("#screen-map"); if (!sc) return;
    var rot = -H.heading;
    var txt = rot.toFixed(2);
    if (H._lastRotTxt !== txt) {
      H._lastRotTxt = txt;
      sc.style.setProperty("--navhud-rot", txt + "deg");
      sc.style.setProperty("--navhud-inv", (-rot).toFixed(2) + "deg");
    }
    var now = (typeof performance !== "undefined" ? performance.now() : Date.now());
    if (now - (H._lastOrgAt || 0) > 180) { H._lastOrgAt = now; syncMarkerOrigins(); }
  }

  function recenterIfNeeded(now) {
    try {
      if (Date.now() < H.userDragUntil) return;
      if (now - H.lastCenterAt < RECENTER_MS) return;
      var mv = getMapView(); var S = getS();
      var map = mv && mv.map; var pos = S && S.myPos;
      if (!map || !pos || pos.lat == null) return;
      var mapEl = q("#map"); if (!mapEl) return;
      var W = mapEl.clientWidth || 360, Hh = mapEl.clientHeight || 600;
      var z = H.hupZoom || map.getZoom();
      /* 앱 자동 맞춤(autoFit)이 다시 켜지면(30초 유휴 등) 다시 잠그고 안전영역 중심으로 맞춘다 */
      if (mv.autoFit) {
        H.progAt = Date.now();
        if (typeof mv.focusMeManual === "function") mv.focusMeManual(pos.lat, pos.lng, z);
        H.lastCenterAt = now; H.recenters += 1; H.relocks = (H.relocks || 0) + 1;
        return;
      }
      /* 안전영역 중심(회전 원점)이 바뀌었으면 변수 갱신 */
      var a = anchorOf(mapEl);
      if (Math.abs(a.ox - (H.ox || 0)) > 0.5 || Math.abs(a.oy - (H.oy || 0)) > 0.5) applyHupGeometry();
      var ox = H.ox || W / 2, oy = H.oy || Hh / 2;
      if (Math.abs(map.getZoom() - z) >= 0.01) {
        H.progAt = Date.now();
        mv.setView(pos.lat, pos.lng, z); /* 1) 줌 먼저(아바타 중앙) */
        H.lastCenterAt = now; H.recenters += 1;
        return;
      }
      var p = map.latLngToContainerPoint([pos.lat, pos.lng]);
      if (Math.hypot(p.x - ox, p.y - oy) > 4) {
        H.progAt = Date.now();
        var c = map.containerPointToLatLng([W / 2 + (p.x - ox), Hh / 2 + (p.y - oy)]);
        mv.setView(c.lat, c.lng, z); /* 2) 아바타를 안전영역 중심(회전 원점)에 정확히 */
        H.lastCenterAt = now; H.recenters += 1;
      }
    } catch (e) {}
  }

  var rafId = 0;
  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    if (!H.headingUp) return;
    var sc = q("#screen-map");
    if (!sc) return;
    try { var scv = getComputedStyle(sc); if (scv.display === "none" || scv.visibility === "hidden") return; } catch (e) {} /* 지도 화면 아님 */
    var now = typeof ts === "number" ? ts : performance.now();
    var dt = H.lastFrame ? Math.min(120, now - H.lastFrame) : 16;
    H.lastFrame = now;
    var tgt = computeTarget(Date.now());
    if (tgt != null) {
      if (H.target == null) H.target = tgt;
      else if (Math.abs(angDiff(H.target, tgt)) >= HEAD_DEADBAND_DEG) H.target = tgt;
      if (!H.hasHeading) { H.heading = tgt; H.hasHeading = true; }
      else {
        var k = 1 - Math.exp(-dt / HEAD_TAU_MS);
        var raw = H.heading + angDiff(H.heading, H.target) * k;
        H.heading = normDeg(raw);
      }
    }
    applyRotation();
    recenterIfNeeded(now);
  }

  function setHeadingUp(on) {
    on = !!on;
    if (H.headingUp === on) return H.headingUp;
    var sc = q("#screen-map"), mv = getMapView(), S = getS();
    var map = mv && mv.map, pos = S && S.myPos;
    H.headingUp = on;
    if (on) {
      applyHupGeometry();
      H.progAt = Date.now();
      if (sc) sc.setAttribute("data-navhup", "1");
      if (pos && pos.lat != null && (Number(pos.speed) || 0) >= HOLD_KMH && pos.heading != null && isFinite(Number(pos.heading))) {
        H.heading = normDeg(Number(pos.heading)); H.target = H.heading; H.hasHeading = true;
      } else if (!H.hasHeading && compass != null) {
        H.heading = compass; H.target = compass; H.hasHeading = true;
      }
      H.lastFrame = 0; H.lastCenterAt = 0; H.userDragUntil = 0;
      if (map) {
        H.baseZoom = map.getZoom();
        H.hupZoom = Math.max(13, H.baseZoom - H.zoomDelta);
        if (pos && pos.lat != null) {
          H.progAt = Date.now();
          if (typeof mv.focusMeManual === "function") mv.focusMeManual(pos.lat, pos.lng, H.hupZoom); /* autoFit 잠금 + 중앙 */
          else centerAt(mv, pos.lat, pos.lng, H.hupZoom);
          H.lastCenterAt = performance.now();
        }
      }
      requestCompassPermission();
      if (!rafId) rafId = requestAnimationFrame(frame);
      H._lastOrgAt = 0;
      applyRotation();
    } else {
      if (sc) sc.removeAttribute("data-navhup");
      clearMarkerOrigins();
      /* 정북 복귀: 자동 맞춤(기본 동작)으로 되돌린다 — [맞춤] 클릭 경로에서는 앱 핸들러도 같은 fitAll 을 부른다 */
      try {
        if (mv && typeof mv.fitAll === "function") mv.fitAll({ animate: true, reason: "navhud-north" });
        else if (map && H.baseZoom && pos && pos.lat != null) centerAt(mv, pos.lat, pos.lng, H.baseZoom);
      } catch (e) {}
      H.baseZoom = 0; H.hupZoom = 0;
    }
    savePrefs(); updateDirBtn();
    return H.headingUp;
  }

  /* ───────────────────────────────────────────────────────────────── 버튼 UI */
  function updateDirBtn() {
    var b = q("#navhud-dir"); if (!b) return;
    b.classList.toggle("on", H.headingUp);
    b.setAttribute("aria-pressed", H.headingUp ? "true" : "false");
    var lbl = q("#navhud-dir-lbl"), sub = q("#navhud-dir-sub");
    if (lbl && lbl.textContent !== (H.headingUp ? "주행" : "정북")) lbl.textContent = H.headingUp ? "주행" : "정북";
    if (sub && sub.textContent !== (H.headingUp ? "ON" : "OFF")) sub.textContent = H.headingUp ? "ON" : "OFF";
  }
  function updateSndBtn() {
    var b = q("#navhud-snd"); if (!b) return;
    b.classList.toggle("on", H.beep);
    b.setAttribute("aria-pressed", H.beep ? "true" : "false");
    var sub = q("#navhud-snd-sub");
    if (sub && sub.textContent !== (H.beep ? "ON" : "OFF")) sub.textContent = H.beep ? "ON" : "OFF";
  }

  function buildDom() {
    if (q("#navhud-dir")) return;
    var wrap = q("#screen-map .map-wrap") || q("#screen-map");
    if (!wrap) return;

    /* 큰 제한속도 표지판 */
    var sign = document.createElement("div");
    sign.id = "navhud-sign";
    sign.className = "navhud-sign";
    sign.hidden = true;
    sign.setAttribute("role", "status");
    sign.setAttribute("aria-live", "polite");
    sign.setAttribute("aria-label", "단속 카메라 제한속도 표지판");
    sign.innerHTML =
      '<div class="nh-sign-ring"><span class="nh-sign-num" id="navhud-sign-num">50</span></div>' +
      '<div class="nh-sign-meta"><b class="nh-sign-dist" id="navhud-sign-dist">300m</b><span class="nh-sign-tag" id="navhud-sign-tag">예고</span></div>' +
      '<div class="nh-sign-cur" id="navhud-sign-cur">후방 · 0km/h</div>';
    wrap.appendChild(sign);

    /* 방향 토글 — [내비] 바로 위 */
    var dir = document.createElement("button");
    dir.id = "navhud-dir";
    dir.type = "button";
    dir.className = "navhud-fab";
    dir.setAttribute("aria-pressed", "false");
    dir.setAttribute("aria-label", "지도 방향 모드 — 정북 고정과 주행 방향(헤딩업) 1탭 전환");
    dir.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="9"/><path d="M12 3.2l3.1 8.8L12 10.9 8.9 12z" fill="currentColor" stroke="none"/>' +
        '<path d="M12 13.6v7.2"/><path d="M9.4 18.6h5.2"/>' +
      '</svg>' +
      '<span class="navhud-fab-lbl" id="navhud-dir-lbl">정북</span>' +
      '<span class="navhud-fab-sub" id="navhud-dir-sub">OFF</span>';
    wrap.appendChild(dir);

    /* 비프 토글 — [메뉴] 아래 */
    var snd = document.createElement("button");
    snd.id = "navhud-snd";
    snd.type = "button";
    snd.className = "navhud-fab";
    snd.setAttribute("aria-pressed", "true");
    snd.setAttribute("aria-label", "과속 비프음 켜기/끄기");
    snd.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18.2 6.5a8.2 8.2 0 0 1 0 11"/>' +
      '</svg>' +
      '<span class="navhud-fab-lbl">비프</span>' +
      '<span class="navhud-fab-sub" id="navhud-snd-sub">ON</span>';
    wrap.appendChild(snd);

    dir.addEventListener("click", function (ev) {
      try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
      var now = setHeadingUp(!H.headingUp);
      try {
        if (window.__rider && window.__rider.toast) window.__rider.toast(now ? "주행 방향(헤딩업) — 지도가 진행 방향으로 회전해요" : "정북 고정 — 지도가 항상 북쪽이 위예요", "ok");
      } catch (e) {}
    });
    snd.addEventListener("click", function (ev) {
      try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
      H.beep = !H.beep;
      if (H.beep) { try { audioCtx(); } catch (e) {} }
      savePrefs(); updateSndBtn();
      try {
        if (window.__rider && window.__rider.toast) window.__rider.toast(H.beep ? "과속 비프음 켬" : "과속 비프음 끔", "ok");
      } catch (e) {}
    });

    /* 헤딩업 중 [맞춤] 1탭 → 정북 복귀 + 전체 맞춤(앱 기본 동작 유지) */
    document.addEventListener("click", function (ev) {
      var t = ev.target;
      var fit = t && t.closest ? t.closest("#map-fit-chip") : null;
      if (fit && H.headingUp) { setHeadingUp(false); }
    }, true);

    updateDirBtn(); updateSndBtn();
  }

  function layoutButtons() {
    try {
      var dir = q("#navhud-dir"), snd = q("#navhud-snd");
      if (dir) {
        var navi = q("#tour-navi-hub");
        var r = navi ? navi.getBoundingClientRect() : null;
        if (r && r.width > 1 && r.top > 0) {
          dir.style.left = Math.round(r.left) + "px";
          dir.style.top = Math.round(r.top - 56 - 10) + "px";
          if (dir.hidden) dir.hidden = false;
        } else if (dir.hidden !== true) { dir.hidden = true; }
      }
      if (snd) {
        var menu = q("#fab-menu-toggle");
        var m = menu ? menu.getBoundingClientRect() : null;
        if (m && m.width > 1 && m.top > 0) {
          snd.style.left = Math.round(m.left) + "px";
          snd.style.top = Math.round(m.bottom + 10) + "px";
          if (snd.hidden) snd.hidden = false;
        } else if (snd.hidden !== true) { snd.hidden = true; }
      }
    } catch (e) {}
  }

  /* ─────────────────────────────────────────────────── 앱 음성/비프 소유권 (중복 방지) */
  function syncVoiceOwnership() {
    var S = getS(); if (!S || !S.settings || !S.settings.safetyAlert) return;
    var sa = S.settings.safetyAlert;
    if (sa.voice !== false) { H.userVoicePref = true; sa.voice = false; }
    if (sa.beep !== false) sa.beep = false; /* HUD WebAudio 비프가 대체 */
  }
  function wrapActions() {
    try {
      var A = getA(); if (!A || A.__navhudWrapped) return;
      A.__navhudWrapped = true;
      var orig = A.setSafetyAlertCfg;
      if (typeof orig === "function") {
        A.setSafetyAlertCfg = function (patch) {
          try {
            if (patch && Object.prototype.hasOwnProperty.call(patch, "voice")) H.userVoicePref = !!patch.voice;
            if (patch && typeof patch === "object") { patch = Object.assign({}, patch, { voice: false, beep: false }); }
          } catch (e) {}
          var r = orig(patch);
          try { syncVoiceOwnership(); } catch (e) {}
          return r;
        };
      }
    } catch (e) {}
  }

  /* ─────────────────────────────────────────────────────────────────── 메인 tick */
  function tick() {
    var S = getS(); if (!S) return;
    var sc = q("#screen-map");
    if (!sc) return;
    var scs = getComputedStyle(sc);
    if (scs.display === "none" || scs.visibility === "hidden") return; /* 지도 화면 아님(비활성 탭) */
    try { syncVoiceOwnership(); } catch (e) {}
    var a = S.camAlert;
    var info = overspeedInfo();
    H.over = info.on ? info.over : 0;
    applyVignette(info);
    processBeeps(info, Date.now());
    processCamVoice(a);
    updateSign(a, info);
    layoutSign();
    layoutButtons();
  }

  /* ─────────────────────────────────────────────────────────────────── 부트 */
  function bindMapEvents() {
    try {
      var mv = getMapView(); var map = mv && mv.map;
      if (!map || map.__navhudBound) return;
      map.__navhudBound = true;
      map.on("dragstart", function () { H.userDragUntil = Date.now() + DRAG_GRACE_MS; });
      map.on("zoomstart", function () {
        /* 우리가 부른 centerAt(줌 변경 포함)의 zoomstart 는 사용자 조작이 아니다 */
        if (Date.now() - (H.progAt || 0) < 1200) return;
        H.userDragUntil = Date.now() + DRAG_GRACE_MS;
      });
    } catch (e) {}
  }

  function init() {
    if (H.ready) return true;
    var S = getS();
    if (!S || !S.settings) return false;
    loadPrefs();
    buildDom();
    bindMapEvents();
    wrapActions();
    syncVoiceOwnership();
    H.ready = true;
    window.__NAVHUD116.ready = true;
    tick();
    setInterval(tick, 90);
    if (H.headingUp) { /* 새로고침 후 복원 */ H.headingUp = false; setHeadingUp(true); }
    try { window.addEventListener("resize", function () { try { if (H.headingUp) applyHupGeometry(); layoutButtons(); layoutSign(); } catch (e) {} }); } catch (e) {}
    return true;
  }

  window.addEventListener("deviceorientation", onOrient, true);
  window.addEventListener("deviceorientationabsolute", onOrient, true);

  /* 테스트 훅 */
  window.__NAVHUD116 = {
    version: VERSION,
    ready: false,
    state: function () {
      var sc = q("#screen-map"), glow = q("#map-overspeed-glow"), sign = q("#navhud-sign");
      var cs = null, gcs = null;
      try { cs = sc ? getComputedStyle(sc) : null; gcs = glow ? getComputedStyle(glow) : null; } catch (e) {}
      return {
        headingUp: H.headingUp, heading: Math.round(H.heading * 100) / 100, target: H.target, hasHeading: H.hasHeading,
        compass: compass, scale: Math.round(H.scale * 1000) / 1000, zoomDelta: H.zoomDelta, recenters: H.recenters, relocks: H.relocks || 0,
        ox: H.ox ? Math.round(H.ox) : 0, oy: H.oy ? Math.round(H.oy) : 0, hupZoom: H.hupZoom || 0, baseZoom: H.baseZoom || 0,
        rotVar: cs ? cs.getPropertyValue("--navhud-rot").trim() : "", invVar: cs ? cs.getPropertyValue("--navhud-inv").trim() : "",
        scaleVar: cs ? cs.getPropertyValue("--navhud-scale").trim() : "", navhupAttr: sc ? sc.getAttribute("data-navhup") : null,
        beep: H.beep, tier: H.tier, over: H.over, speed: H.speed, limit: H.limit, stage: H.stage, dist: H.dist,
        signVisible: !!(sign && !sign.hidden), signTop: sign ? Math.round(sign.getBoundingClientRect().top) : 0,
        signSize: sign ? Math.round(sign.getBoundingClientRect().height) : 0,
        vigClass: glow ? glow.className : "", vigTier: glow ? glow.getAttribute("data-navtier") : null,
        vigAnim: gcs ? gcs.animationName + " " + gcs.animationDuration : "", vigShadow: gcs ? gcs.boxShadow : "",
        vigOpacity: gcs ? gcs.opacity : "",
        beeps: H.stats.beeps, audioBeeps: H.stats.audioBeeps, tiers: Object.assign({}, H.stats.tiers),
        beepTimes: H.stats.beepTimes.slice(-24).map(function (x) { return { t: Math.round(x.t), tier: x.tier, f: x.f, iv: x.iv }; }),
        audioState: H.audio ? H.audio.state : null,
        voiceLog: H.voiceLog.map(function (x) { return { stage: x.stage, text: x.text, at: x.at }; }),
        userVoicePref: H.userVoicePref
      };
    },
    toggleHeadingUp: function () { return setHeadingUp(!H.headingUp); },
    setHeadingUp: function (v) { return setHeadingUp(v); },
    toggleBeep: function () { H.beep = !H.beep; savePrefs(); updateSndBtn(); return H.beep; },
    setBeep: function (v) { H.beep = !!v; savePrefs(); updateSndBtn(); return H.beep; },
    tick: tick,
    _overspeedInfo: overspeedInfo,
    _avatarRect: avatarRect,
    _layout: function () { layoutSign(); layoutButtons(); },
    _resetVoice: function () { H.voiceCam = null; H.voiceCamNullAt = 0; H.voiceLog.length = 0; },
    _resetBeeps: function () { H.stats.beeps = 0; H.stats.audioBeeps = 0; H.stats.beepTimes.length = 0; H.stats.tiers = { pre: 0, "1": 0, "2": 0, "3": 0 }; H.nextBeepAt = 0; H.lastTier = ""; },
    _setHeadingForTest: function (deg) { H.heading = normDeg(deg); H.target = H.heading; H.hasHeading = true; applyRotation(); }
  };

  var bootTimer = setInterval(function () {
    try {
      if (window.__rider && window.__rider.state && window.__rider.state.settings && document.documentElement.dataset.ready === "1") {
        if (init()) clearInterval(bootTimer);
      }
    } catch (e) {}
  }, 120);
  setTimeout(function () { try { if (!H.ready) init(); } catch (e) {} }, 4000);
})();
