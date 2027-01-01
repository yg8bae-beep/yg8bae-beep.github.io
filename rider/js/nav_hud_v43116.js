

(function () {
  "use strict";
  if (window.__NAVHUD116 && window.__NAVHUD116.version) return;

  var VERSION = "4.3.116";
  var LS_KEY = "rider_navhud_v1";
  var HOLD_KMH = 2.5;          
  var HEAD_TAU_MS = 220;       
  var HEAD_DEADBAND_DEG = 0.8; 
  var NEAR_M = 100;            
  var FAR_M = 300;             
  var RECENTER_MS = 380;       
  var DRAG_GRACE_MS = 6000;    

   
  var BEEP = {
    "pre": { iv: 1300, f: 520, dur: 60 },
    "1":   { iv: 1000, f: 660, dur: 65 },
    "2":   { iv: 620,  f: 820, dur: 70 },
    "3":   { iv: 360,  f: 1040, dur: 75, double: true }
  };

  var H = {
    headingUp: false,
    beep: true,
    heading: 0,          
    target: null,        
    hasHeading: false,
    lastFrame: 0,
    baseZoom: 0,
    scale: 1,
    zoomDelta: 0,
    lastCenterAt: 0,
    recenters: 0,
    userDragUntil: 0,
    tier: "",            
    over: 0, speed: 0, limit: 0,
    stage: "",           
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
  

  function speedAlertOn() {
    try { var A = getA(); if (A && typeof A.camAlertSoundOn === "function") return !!A.camAlertSoundOn(); } catch (e) {}
    try {
      var S = getS(); var k = S && S.settings && S.settings.cameraAlertKinds;
      if (k && typeof k === "object") return !!(k.rear || k.front || k.section);
    } catch (e2) {}
    return true;
  }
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

   
  function overspeedInfo() {
    var S = getS(); if (!S) return { on: false };
    var a = S.camAlert;
    if (!a || !a.cam) return { on: false };
    /* v4.3.125 C-11: 제한속도 미상(limit 0)이면 과속 게이지·비프 없음 — 50으로 지어내지 않는다 */
    var limit = (+a.cam.limit > 0) ? Math.round(+a.cam.limit) : 0;
    if (!limit) return { on: false, tier: "", speed: Math.round(Number(a.speed) || 0), limit: 0, over: 0 };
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
    /* v4.3.133 최종 마감 (SFX P0) — 사인톤 비프 엔진 제거: 경고음은 app.js camWarnBeep 한 곳만 소유한다.
     *  여기 있던 tone() 은 safetyAlert.beep=false · 알람 볼륨 0% · preset off · offset(+3) · isSpeaking() 을 모두 무시하고
     *  카메라 경보가 떠 있는 동안 360~1300ms 간격으로 무한 반복됐다(tier3 는 95ms 더블).
     *  이제는 과속 단계 통계·이벤트만 남긴다(소리 0). */
    var sndOn = speedAlertOn();
    H.beep = sndOn;
    if (!info.on) { H.nextBeepAt = 0; H.lastTier = ""; return; }
    if (info.tier !== H.lastTier) {
      H.nextBeepAt = now + 40;
      H.lastTier = info.tier;
    }
    if (!sndOn) { H.nextBeepAt = 0; return; }
    if (now < H.nextBeepAt) return;
    var cfg = BEEP[info.tier] || BEEP["1"];
    H.nextBeepAt = now + cfg.iv;
    H.stats.beeps += 1;
    H.stats.tiers[info.tier] = (H.stats.tiers[info.tier] || 0) + 1;
    H.stats.beepTimes.push({ t: now, tier: info.tier, f: cfg.f, iv: cfg.iv });
    if (H.stats.beepTimes.length > 60) H.stats.beepTimes.shift();
    try { window.dispatchEvent(new CustomEvent("navhud:beep", { detail: { tier: info.tier, freq: cfg.f, interval: cfg.iv, at: now, silent: true } })); } catch (e) {}
  }

   
  function camStageOf(dist) { return dist <= NEAR_M ? "near" : "far"; }

  function doVoice(text, stage, key) {
    H.voiceLog.push({ stage: stage, text: text, at: Date.now(), key: key });
    if (H.voiceLog.length > 40) H.voiceLog.shift();
    try { window.dispatchEvent(new CustomEvent("navhud:voice", { detail: { stage: stage, text: text, key: key } })); } catch (e) {}
    try { var A = getA(); if (A && typeof A.speak === "function") A.speak(text); } catch (e) {}
  }

  function processCamVoice(a) {
    /* v4.3.125 C-02: 카메라 음성 소유권을 app.js 한 곳으로 단일화.
       nav_hud 는 카메라 TTS 를 하지 않는다 (중복 발화 0 · "방향 미상" 멘트 제거). 화면 표지판/비프만 담당. */
    return;
     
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
     
    var dirPhrase = camDirPhrase(cam);
    if (!H.voiceCam.v300 && d <= FAR_M && d > NEAR_M) {
      H.voiceCam.v300 = true;
      doVoice("300미터 앞, 시속 " + limit + "킬로미터 " + dirPhrase + "입니다.", "300", key);
    }
    if (!H.voiceCam.v100 && d <= NEAR_M) {
      H.voiceCam.v100 = true; H.voiceCam.v300 = true;
      doVoice("100미터 앞, 시속 " + limit + "킬로미터 " + dirPhrase + "입니다.", "100", key);
    }
  }

  var FACE_SHORT = { rear: "후면", front: "전방", section: "구간" };
  function camDirPhrase(cam) {
    /* v4.3.125 C-02/C-08: "방향 미상" 문구 완전 제거 · 오버레이(app.js cameraFacingWord)와 같은 단어(유형 기준) */
    if (cam && cam.type === "rear") return "후면 단속 구간";
    if (cam && cam.type === "section") return "구간 단속 구간";
    return "전방 단속 구간";
  }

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
    var limit = (+a.cam.limit > 0) ? Math.round(+a.cam.limit) : 0;   /* v4.3.125 C-11: 미상=0 ("?") */
    var stage = camStageOf(dist);
    H.stage = stage; H.dist = dist; H.limit = limit; H.speed = info.speed || 0;
    if (sign.hidden) sign.hidden = false;
    if (sc.getAttribute("data-navhud-cam") !== "1") sc.setAttribute("data-navhud-cam", "1");
    if (sign.getAttribute("data-stage") !== stage) sign.setAttribute("data-stage", stage);
    var over = info.speed > limit;
    var overAttr = over ? "1" : "0";
    if (sign.getAttribute("data-over") !== overAttr) sign.setAttribute("data-over", overAttr);
    var set = function (id, txt) { var n = document.getElementById(id); if (n && n.textContent !== String(txt)) n.textContent = String(txt); };
    set("navhud-sign-num", limit > 0 ? limit : "");
    set("navhud-sign-dist", dist + "m");
    set("navhud-sign-tag", stage === "near" ? "근접" : "예고");
    set("navhud-sign-cur", (FACE_SHORT[a.cam.type] || "단속") + " · " + (info.speed || 0) + "km/h");
  }

   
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
      

      var dir = q("#navhud-dir");
      var dirTop = (dir && !dir.hidden) ? dir.getBoundingClientRect().top : (wr.bottom - 120);
      var budget = Math.max(90, Math.floor(dirTop - 8 - topAbs));
      var ring = Math.max(48, Math.min(84, budget - 41));  
      if (Math.abs((H._lastRing || 0) - ring) >= 1) {
        H._lastRing = ring;
        sign.style.setProperty("--nh-sg", ring + "px");
      }
      sign.style.top = Math.round(topAbs - wr.top) + "px";
    } catch (e) {}
  }

   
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
       
      if (mv.autoFit) {
        H.progAt = Date.now();
        if (typeof mv.focusMeManual === "function") mv.focusMeManual(pos.lat, pos.lng, z);
        H.lastCenterAt = now; H.recenters += 1; H.relocks = (H.relocks || 0) + 1;
        return;
      }
       
      var a = anchorOf(mapEl);
      if (Math.abs(a.ox - (H.ox || 0)) > 0.5 || Math.abs(a.oy - (H.oy || 0)) > 0.5) applyHupGeometry();
      var ox = H.ox || W / 2, oy = H.oy || Hh / 2;
      if (Math.abs(map.getZoom() - z) >= 0.01) {
        H.progAt = Date.now();
        mv.setView(pos.lat, pos.lng, z);  
        H.lastCenterAt = now; H.recenters += 1;
        return;
      }
      var p = map.latLngToContainerPoint([pos.lat, pos.lng]);
      if (Math.hypot(p.x - ox, p.y - oy) > 4) {
        H.progAt = Date.now();
        var c = map.containerPointToLatLng([W / 2 + (p.x - ox), Hh / 2 + (p.y - oy)]);
        mv.setView(c.lat, c.lng, z);  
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
    try { var scv = getComputedStyle(sc); if (scv.display === "none" || scv.visibility === "hidden") return; } catch (e) {}  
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
          if (typeof mv.focusMeManual === "function") mv.focusMeManual(pos.lat, pos.lng, H.hupZoom);  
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
       
      try {
        if (mv && typeof mv.fitAll === "function") mv.fitAll({ animate: true, reason: "navhud-north" });
        else if (map && H.baseZoom && pos && pos.lat != null) centerAt(mv, pos.lat, pos.lng, H.baseZoom);
      } catch (e) {}
      H.baseZoom = 0; H.hupZoom = 0;
    }
    savePrefs(); updateDirBtn();
    return H.headingUp;
  }

   
  function updateDirBtn() {
    var b = q("#navhud-dir"); if (!b) return;
    b.classList.toggle("on", H.headingUp);
    b.setAttribute("aria-pressed", H.headingUp ? "true" : "false");
    var lbl = q("#navhud-dir-lbl"), sub = q("#navhud-dir-sub");
    if (lbl && lbl.textContent !== (H.headingUp ? "주행" : "정북")) lbl.textContent = H.headingUp ? "주행" : "정북";
    if (sub && sub.textContent !== (H.headingUp ? "ON" : "OFF")) sub.textContent = H.headingUp ? "ON" : "OFF";
  }
  function updateSndBtn() {
     
    H.beep = speedAlertOn();
    var b = q("#navhud-snd"); if (b && b.parentNode) b.parentNode.removeChild(b);
  }

  function buildDom() {
    if (q("#navhud-sign")) return;
    var wrap = q("#screen-map .map-wrap") || q("#screen-map");
    if (!wrap) return;

     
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
      '<div class="nh-sign-cur" id="navhud-sign-cur">후면 · 0km/h</div>';
    wrap.appendChild(sign);

     
    var oldDir = q("#navhud-dir"); if (oldDir && oldDir.parentNode) oldDir.parentNode.removeChild(oldDir);
     
    var oldSnd = q("#navhud-snd"); if (oldSnd && oldSnd.parentNode) oldSnd.parentNode.removeChild(oldSnd);

     
    document.addEventListener("click", function (ev) {
      var t = ev.target;
      var fit = t && t.closest ? t.closest("#map-fit-chip") : null;
      if (fit && H.headingUp) { setHeadingUp(false); }
    }, true);

    updateDirBtn(); updateSndBtn();
  }

  function layoutButtons() {
     
  }

   
  function syncVoiceOwnership() {
    /* v4.3.125 C-02: 더 이상 safetyAlert.voice/beep 를 가로채지 않는다.
       음성·비프는 app.js(safetyAlertCfg) 한 곳이 소유하고, nav_hud 는 상태 표시용으로만 동기화한다. */
    var S = getS(); if (!S || !S.settings || !S.settings.safetyAlert) return;
    var sa = S.settings.safetyAlert;
    H.userVoicePref = !(sa.voice === false || (S.settings && S.settings.cameraSound === false));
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
          } catch (e) {}
          var r = orig(patch);
          try { syncVoiceOwnership(); } catch (e) {}
          return r;
        };
      }
    } catch (e) {}
  }

   
  function tick() {
    var S = getS(); if (!S) return;
    var sc = q("#screen-map");
    if (!sc) return;
    var scs = getComputedStyle(sc);
    var mapVisible = !(scs.display === "none" || scs.visibility === "hidden");
    try { syncVoiceOwnership(); } catch (e) {}
    var a = S.camAlert;
    var info = overspeedInfo();
    H.over = info.on ? info.over : 0;
    H.beep = speedAlertOn();
     
    processBeeps(info, Date.now());
    processCamVoice(a);
    if (mapVisible) {
      applyVignette(info);
      updateSign(a, info);
      layoutSign();
      layoutButtons();
    }
  }

   
  function bindMapEvents() {
    try {
      var mv = getMapView(); var map = mv && mv.map;
      if (!map || map.__navhudBound) return;
      map.__navhudBound = true;
      map.on("dragstart", function () { H.userDragUntil = Date.now() + DRAG_GRACE_MS; });
      map.on("zoomstart", function () {
         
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
    H.headingUp = false;  
    buildDom();
    bindMapEvents();
    wrapActions();
    syncVoiceOwnership();
    H.ready = true;
    window.__NAVHUD116.ready = true;
    tick();
    /* v4.3.124 타이머 다이어트: 90ms 고정 → 상태 적응형 (유휴·정지 500ms / 주행·카메라경고·과속 150ms) */
    var _nhTimer = 0;
    (function _nhLoop() {
      var _ms = 500;
      try {
        var S0 = getS();
        var _sp = Number((S0 && S0.myPos && S0.myPos.speed) || 0) || 0;
        if ((S0 && S0.camAlert) || H.over || _sp >= 1) _ms = 150;
      } catch (e) {}
      _nhTimer = setTimeout(function () {
        if (!document.hidden) { try { tick(); } catch (e) {} }
        _nhLoop();
      }, _ms);
    })();
    try { window.addEventListener("resize", function () { try { if (H.headingUp) applyHupGeometry(); layoutButtons(); layoutSign(); } catch (e) {} }); } catch (e) {}
    return true;
  }

  window.addEventListener("deviceorientation", onOrient, true);
  window.addEventListener("deviceorientationabsolute", onOrient, true);

   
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
    toggleBeep: function () { try { var A = getA(); if (A && typeof A.toggleCameraAlertSound === "function") A.toggleCameraAlertSound(); } catch (e) {} H.beep = speedAlertOn(); return H.beep; },
    setBeep: function (v) { try { var A = getA(); if (A && typeof A.setCameraAlertMode === "function") { if (v) { if (!speedAlertOn()) A.toggleCameraAlertSound(); } else A.setCameraAlertMode("off"); } } catch (e) {} H.beep = speedAlertOn(); return H.beep; },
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
  }, 300);
  setTimeout(function () { try { if (!H.ready) init(); } catch (e) {} }, 4000);
})();
