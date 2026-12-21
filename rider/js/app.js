/* 맥시멈 라이더 (MAXIMUM RIDER) v4.0 — 라이더 슈퍼앱 메인 (MAXIMUM MOBILITY 블랙+골드 공식 테마)
 * 실시간 위치(주행/도보/대기 상태+속도) · 채팅·무전 · 음성방 · 핀 · 화장실 2인 인증 · 주행 분석
 * + v3 14대 풀옵션: 알림 자동 가계부 · 플로팅 상태창 · 영업일(06:00) · 롱프레스 종료 · 건물 팁 투표 ·
 *   입금 예정일 · 친구 비교 · 내기·미니게임 · 밥 약속 · SOS · 정비 주기 · 증거 타임라인·워터마크 ·
 *   기상 알림·피크·쉼터 · 센서 모션 구분 (전 기능 무료)
 * + v3.1: GPS 반경(1km/3km/전체 · 자동 스마트 확장) 화장실·건물 팁 실시간 재정렬 · 1:1 실시간 양방향 음성 통화(WebRTC)
 */
import {
  $, $$, esc, uid, clamp, fmtInt, fmtWon, fmtKm, fmtClock, fmtAgo, fmtTime, fmtDistM,
  haversineKm, colorFor, initialOf, toast, openSheet, closeSheet, openConfirm, copyText, vibrate, speak, todayKey,
} from "./util.js";
import {
  createTripTracker, createSimDriver, nearestCamera, scoreOf, gradeOf, emptyCounts, emptyStats, RULES, PENALTY,
} from "./geo.js";
import {
  DEFAULT_CENTER, REST_CATEGORIES, CATEGORY_LABEL, SOURCE_TYPES, SOURCE_LABEL, RESIDENCE_BLOCKLIST,
  REPORT_REASONS, REPORT_LABEL, STATUS_LABEL, SAMPLE_CAMERAS, SIM_RIDERS, SIM_ROUTE, SIM_SPEEDS, DEMO_ROOM,
} from "./sample.js";
import { DemoBackend, detectBackend, validateRestroom } from "./backend.js";
import { CallManager } from "./call.js";
import { createMapView, createMiniMap, kakaoMapLink, naverMapLink } from "./map.js";
import {
  BIZ_CUTOFFS, bizKeyFor, shiftDateKey, bizDayShort, bizRangeLabel, weekKeyOf, weekRangeLabel, weekStatsFor,
  paydayFor, buildDepositSchedule, PAYDAY_RULES, BIKE_CYCLES, maintItems, maintBadge,
  MOTION_META, classifyMotion, motionOfMember, RPS_LABEL, rpsJudge, makeLadder, roulettePickIndex,
  MENU_POOL, SAMPLE_RESTAURANTS, PEAK_TIMES, currentPeak, nextPeak, fmtMin, SHELTERS,
  TIP_CATEGORIES, TIP_CAT, SOS_REASONS, SOS_REASON, parseDeliveryNotification,
  fetchPrecip, fmtStamp, fmtStampShort, coordText, evidenceText, drawWatermark,
} from "./v3.js";

const LS = {
  profile: "rider_profile_v1",
  room: "rider_room_v1",
  ledger: "rider_ledger_v1",
  api: "rider_api_base_v1",
  actor: "rider_demo_actor_v1",
  today: "rider_today_v1",
  settings: "rider_settings_v2",
  driving: "rider_driving_v2",
  geofences: "rider_geofences_v2",
  geoInside: "rider_geo_inside_v2",
  days: "rider_days_v3",
  bike: "rider_bike_v1",
  evidence: "rider_evidence_v1",
  autoSeen: "rider_auto_seen_v1",
  tipVotes: "rider_tip_votes_v1",
  weather: "rider_weather_v1",
  restRadius: "rider_rest_radius_v1",
};
const APP_VERSION = "4.0.0";
const GEO_RADII = [10, 50, 100, 300, 500, 1000];
const GEO_MIN = 10;
const GEO_MAX = 1000;
const GEO_STEP = 10;

const TIPS = [
  { icon: "🛡️", title: "안전점수 90점 이상이면 ‘안전왕’", body: "급출발 −4 · 급가속 −3 · 급정거 −5 · 주행 중 폰조작 −8점. 1초에 시속 13km/h 이상 급변하면 감지돼요." },
  { icon: "📷", title: "단속카메라 350m 전방 알림", body: "주행 탭에서 주행을 시작하면 전방·후방·구간 단속카메라를 350m 전에 소리와 진동으로 알려줘요." },
  { icon: "🍔", title: "음식점·픽업지 핀 공유", body: "채팅방 왼쪽 📍 버튼으로 지도에서 음식점이나 건물 입구를 찍어 보내면, 친구가 탭해서 카카오맵·네이버지도 길찾기를 바로 열 수 있어요." },
  { icon: "🎙", title: "주행 중엔 무전 음성으로", body: "채팅 화면 아래 주황 버튼을 꾹 눌러 말하고 손을 떼면 음성 메시지가 전송돼요. 실시간 음성방에 참여하면 친구 목소리를 바로 들을 수 있어요." },
  { icon: "🚻", title: "화장실은 2인 교차 인증", body: "상가·공용 화장실만 등록할 수 있어요. 다른 라이더 1명이 번호를 확인하면 ‘2인 인증’이 붙고, 번호가 바뀌면 재인증해요." },
  { icon: "🛵", title: "방 코드는 친구에게만", body: "같은 방 코드를 아는 라이더만 내 위치·채팅·음성을 볼 수 있어요. 메시지는 방 코드로 암호화되어 전송돼요." },
];

const S = {
  profile: null,
  backend: null,
  mode: "relay",
  room: null,
  state: null,
  screen: "map",
  restFilter: "all",
  restTab: "rooms",
  restRadius: "1km",
  mapRestNear: false,
  gpsLast: null,
  call: null,
  driveTab: "drive",
  revealed: new Set(),
  restHighlight: null,
  demoActorId: null,
  driving: false,
  geofences: [],
  geoInside: new Map(),
  alerts: [],
  alertTimer: null,
  geoWatchId: null,
  myPos: null,
  lastGeoAt: 0,
  today: { date: todayKey(), distanceKm: 0, maxSpeed: 0, counts: emptyCounts(), tripTimeSec: 0 },
  trip: { active: false, mode: "sim", tracker: null, sim: null, base: null, startedAt: 0, events: [] },
  ledger: { deliveries: [], expenses: [], missions: [] },
  settings: { driveMode: "sim", autoPlay: true, showCameras: true, theme: "dark" },
  camAlert: null,
  pollTimer: null,
  tickTimer: null,
  tickCount: 0,
  pushing: false,
  chatUnread: 0,
  ptt: { rec: false, startedAt: 0, recObj: null, chunks: [], stream: null, ownStream: false, timer: null },
  lastVoicePlay: null,
  ready: false,
  /* ── v3 추가 상태 ── */
  bizOffset: 0,
  days: {},
  bike: { totalKm: 0, lastService: {}, history: [], notified: {} },
  sensor: { stepsPerMin: 0, accelVar: 0, at: 0, stepsTotal: 0 },
  motion: { mode: "offline", label: "오프라인", emoji: "⚫", speed: 0 },
  evidence: [],
  sos: { active: false, id: null, reason: null, at: 0, lastSend: 0, incoming: [] },
  tipVotes: {},
  mealVotes: {},
  rsvp: {},
  rpsPicks: {},
  autoSeen: new Set(),
  weather: null,
  weatherErr: null,
  weatherAlertAt: 0,
  overlayText: "",
  native: null,
  lastAddress: "",
  _accruedDist: 0,
  _stopSince: null,
  _stopLogged: false,
  _lastEvAt: 0,
  _lastEvPos: null,
  _accel: { prevMag: 0, varEma: 0, steps: [], lastStepAt: 0 },
};

const mapView = createMapView({
  onRestroomClick(id) {
    const r = (S.state?.restrooms || []).find((x) => x.id === id);
    if (!r) return;
    S.restHighlight = id;
    S.restFilter = "all";
    S.restTab = "rooms";
    switchScreen("restroom");
    setTimeout(() => {
      const card = document.querySelector(`[data-rest-id="${id}"]`);
      if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  },
  onPinClick(id) {
    const m = (S.backend?.messages || []).find((x) => x.id === id && x.kind === "pin");
    if (m) openPinDetail(m);
  },
  onGeofenceClick(id) {
    const f = S.geofences.find((x) => x.id === id);
    if (f) openGeofenceForm(f);
  },
  onTipClick(id) {
    const m = (S.backend?.messages || []).find((x) => x.kind === "tip" && x.id === id);
    if (m) openTipDetail(m);
  },
  onSosClick(id) {
    const s = S.sos.incoming.find((x) => x.id === id);
    if (s && s.lat != null) { mapView.focusAt(s.lat, s.lng, 17); showSosBanner(s); }
  },
});

/* ════════════════════════ 저장/불러오기 ════════════════════════ */
function loadJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function saveJSON(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
}
function loadProfile() {
  const p = loadJSON(LS.profile, null);
  if (!p || !p.name) return null;
  if (!p.id) p.id = uid("rider");
  return p;
}
function loadToday() {
  const cut = bizCutoff();
  const key = bizKeyFor(Date.now(), cut);
  const t = loadJSON(LS.today, null);
  if (t && t.date === key) {
    return { date: t.date, distanceKm: +t.distanceKm || 0, maxSpeed: +t.maxSpeed || 0, counts: { ...emptyCounts(), ...(t.counts || {}) }, tripTimeSec: +t.tripTimeSec || 0 };
  }
  return { date: key, distanceKm: 0, maxSpeed: 0, counts: emptyCounts(), tripTimeSec: 0 };
}
function saveToday() {
  saveJSON(LS.today, S.today);
  archiveToday();
}
function bizCutoff() { return BIZ_CUTOFFS.includes(+(S.settings?.bizCutoff ?? 6)) ? +(S.settings?.bizCutoff ?? 6) : 6; }
function archiveToday() {
  if (!S.today || !S.today.date) return;
  S.days[S.today.date] = { distanceKm: +(S.today.distanceKm || 0), maxSpeed: +(S.today.maxSpeed || 0), counts: { ...(S.today.counts || {}) }, tripTimeSec: Math.round(S.today.tripTimeSec || 0) };
  const keys = Object.keys(S.days).sort();
  while (keys.length > 90) { const k = keys.shift(); delete S.days[k]; }
  saveJSON(LS.days, S.days);
}
function currentWeekStats() {
  return weekStatsFor(weekKeyOf(S.today.date), S.days);
}
function rolloverToday(newKey) {
  archiveToday();
  S.today = { date: newKey, distanceKm: 0, maxSpeed: 0, counts: emptyCounts(), tripTimeSec: 0 };
  S._accruedDist = 0;
  saveToday();
  toast(`🗓️ 영업일이 바뀌었어요 — 새 영업일 ${bizDayShort(newKey)} 시작`, "ok");
  renderLedger(); renderHub(); renderHeaderBadges();
}
function loadLedger() {
  const l = loadJSON(LS.ledger, null);
  return {
    deliveries: Array.isArray(l?.deliveries) ? l.deliveries : [],
    expenses: Array.isArray(l?.expenses) ? l.expenses : [],
    missions: Array.isArray(l?.missions) ? l.missions : [],
  };
}
function saveLedger() { saveJSON(LS.ledger, S.ledger); updateOverlayStats(); }
function loadBike() {
  const b = loadJSON(LS.bike, null) || {};
  return {
    totalKm: Math.max(0, +b.totalKm || 0),
    lastService: { ...(b.lastService || {}) },
    history: Array.isArray(b.history) ? b.history : [],
    notified: { ...(b.notified || {}) },
  };
}
function saveBike() { saveJSON(LS.bike, S.bike); }
function initNative() {
  S.native = (typeof window.AndroidRider !== "undefined" && window.AndroidRider) ? window.AndroidRider : null;
  if (!S.native) return;
  pollNativeNotifications();
  pollNativeSensor();
  if (S.driving && typeof S.native.startSensor === "function") { try { S.native.startSensor(); } catch (e) { /* ignore */ } }
}
function pollNativeNotifications() {
  if (!S.native || typeof S.native.pollNotifications !== "function") return;
  try {
    const raw = S.native.pollNotifications();
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && arr.length) onNativeNotifications(arr);
  } catch (e) { /* ignore */ }
}
function onNativeNotifications(list) {
  if (!Array.isArray(list)) list = [list];
  let added = 0;
  for (const n of list) {
    const p = parseDeliveryNotification(n);
    if (!p) continue;
    if (S.autoSeen.has(p.key)) continue;
    S.autoSeen.add(p.key);
    saveJSON(LS.autoSeen, Array.from(S.autoSeen).slice(-500));
    const at = +p.at || Date.now();
    S.ledger.deliveries.unshift({
      id: uid("d"), at, app: p.app, price: p.price, travelMin: 0, waitMin: 0,
      memo: p.price ? "자동 기록 · 알림 읽기" : "금액 확인 필요 (알림에 금액 없음)",
      auto: true, notiText: p.text,
    });
    added += 1;
  }
  if (added) {
    saveLedger();
    toast(`📲 알림 자동 가계부: 배달 ${added}건을 기록했어요`, "ok");
    renderLedger(); renderHub(); updateOverlayStats();
  }
  return added;
}
function pollNativeSensor() {
  if (!S.native || typeof S.native.pollSensor !== "function") return;
  try {
    const raw = S.native.pollSensor();
    if (!raw) return;
    const j = JSON.parse(raw);
    if (j && j.at) S.sensor = { stepsPerMin: +j.stepsPerMin || 0, accelVar: +j.accelVar || 0, at: +j.at || Date.now(), stepsTotal: +j.stepsTotal || 0 };
  } catch (e) { /* ignore */ }
}
function injectSensor(s = {}) {
  S.sensor = { stepsPerMin: +s.stepsPerMin || 0, accelVar: +s.accelVar || 0, at: Date.now(), stepsTotal: +(s.stepsTotal || S.sensor.stepsTotal || 0) };
  updateMyMotion();
  scheduleRender();
  return S.motion;
}
function onDeviceMotion(e) {
  const a = e.accelerationIncludingGravity || e.acceleration;
  if (!a) return;
  const mag = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
  const acc = S._accel;
  const d = mag - acc.prevMag;
  acc.varEma = acc.varEma * 0.9 + (d * d) * 0.1;
  acc.prevMag = mag;
  const now = Date.now();
  if (mag > 12.2 && now - acc.lastStepAt > 260) {
    acc.lastStepAt = now;
    acc.steps.push(now);
  }
  while (acc.steps.length && now - acc.steps[0] > 10000) acc.steps.shift();
  S.sensor = { stepsPerMin: acc.steps.length * 6, accelVar: +acc.varEma.toFixed(2), at: now, stepsTotal: S.sensor.stepsTotal || 0 };
}
function updateMyMotion() {
  const hasPos = !!S.myPos;
  const speed = S.myPos ? Math.round(S.myPos.speed || 0) : 0;
  const mode = classifyMotion({ speedKmh: speed, stepsPerMin: S.sensor.stepsPerMin || 0, accelVar: S.sensor.accelVar || 0, driving: !!S.driving, hasPos });
  const meta = MOTION_META[mode] || MOTION_META.idle;
  S.motion = { mode, label: meta.label, emoji: meta.emoji, speed };
  return S.motion;
}
function overlayText() {
  const cut = bizCutoff();
  const key = bizKeyFor(Date.now(), cut);
  const t = ledgerTotalsFor(key);
  return `🏍️ 오늘 ${t.deliveries.length}건 · ${fmtInt(t.income)}원`;
}
function updateOverlayStats() {
  const txt = overlayText();
  S.overlayText = txt;
  if (S.native && typeof S.native.updateOverlay === "function") { try { S.native.updateOverlay(txt); } catch (e) { /* ignore */ } }
  return txt;
}
function currentActor() {
  if (S.mode === "demo" && S.demoActorId && S.demoActorId !== S.profile.id) {
    const sim = SIM_RIDERS.find((r) => r.id === S.demoActorId);
    if (sim) return { id: sim.id, name: sim.name };
  }
  return { id: S.profile.id, name: S.profile.name };
}

/* ════════════════════════ 시작 ════════════════════════ */
function init() {
  applyTheme(loadJSON(LS.settings, {})?.theme || "dark");
  S.profile = loadProfile();
  if (!S.profile) { showOnboarding(); return; }
  startApp();
}

function applyTheme(theme) {
  const t = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t === "dark" ? "#0F1114" : "#F5F3EC");
}

function showOnboarding() {
  $("#onboarding").classList.remove("hidden");
  const btn = $("#btn-onb-start");
  if (btn.dataset.bound) return;
  btn.dataset.bound = "1";
  btn.addEventListener("click", () => {
    const name = $("#onb-name").value.trim();
    const bike = $("#onb-bike").value.trim();
    const err = $("#onb-error");
    if (name.length < 1) {
      err.textContent = "라이더 이름(닉네임)을 입력해주세요.";
      err.classList.remove("hidden");
      $("#onb-name").focus();
      return;
    }
    S.profile = { id: uid("rider"), name: name.slice(0, 12), bike: bike.slice(0, 20) };
    saveJSON(LS.profile, S.profile);
    err.classList.add("hidden");
    startApp();
  });
  $("#onb-name").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#btn-onb-start").click(); });
}

async function startApp() {
  if (S.appStarted) return;
  S.appStarted = true;
  if (!S.profile) S.profile = loadProfile();
  S.settings = { driveMode: "sim", autoPlay: true, showCameras: true, theme: "dark", bizCutoff: 6, ...loadJSON(LS.settings, {}) };
  try { S.restRadius = localStorage.getItem(LS.restRadius) || "1km"; } catch (e) { S.restRadius = "1km"; }
  applyTheme(S.settings.theme);
  S.days = loadJSON(LS.days, {}) || {};
  S.bike = loadBike();
  S.evidence = loadJSON(LS.evidence, []) || [];
  S.tipVotes = loadJSON(LS.tipVotes, {}) || {};
  S.autoSeen = new Set(loadJSON(LS.autoSeen, []) || []);
  S.weather = loadJSON(LS.weather, null);
  S.today = loadToday();
  S.ledger = loadLedger();
  S.demoActorId = localStorage.getItem(LS.actor) || null;
  S.driving = localStorage.getItem(LS.driving) === "1";
  S.geofences = loadGeofences();
  S.geoInside = loadGeoInside();
  S.alerts = loadJSON("rider_alerts_v2", []) || [];
  S.state = { restrooms: S.backend?.restrooms || [], cameras: SAMPLE_CAMERAS, members: [] };
  $("#onboarding").classList.add("hidden");

  S.backend = await detectBackend(S.profile);
  S.mode = S.backend.mode;
  S.hasChat = typeof S.backend.sendChat === "function";

  const savedRoom = loadJSON(LS.room, null);
  if (S.mode === "demo") {
    S.room = savedRoom && savedRoom.code ? savedRoom : { ...DEMO_ROOM };
    saveJSON(LS.room, S.room);
  } else {
    S.room = savedRoom && savedRoom.code ? savedRoom : null;
  }

  mapView.init("map");
  initCallEngine();
  bindStatic();
  bindBackendEvents();
  registerServiceWorker();
  renderAll();
  renderTips();
  startTimers();

  if (S.mode === "demo") {
    await refreshState();
  } else if (S.room) {
    try { await S.backend.joinRoom(S.room.code, { name: S.room.name, type: S.room.type }); }
    catch (e) { S.room = null; localStorage.removeItem(LS.room); }
  }
  if (S.driving) ensureGeoWatch(true);
  if (S.room) pushPresenceNow();
  initNative();
  updateOverlayStats();
  bindDeviceMotion();
  setTimeout(() => { if (!S.weather || Date.now() - (S.weather.fetchedAt || 0) > 10 * 60000) checkWeather(false).catch(() => {}); }, 3500);

  // 초대 링크(?join=CODE) 처리
  try {
    const joinCode = new URLSearchParams(location.search).get("join");
    if (joinCode) await doJoinRoom(joinCode, { silent: false });
  } catch (e) { /* ignore */ }

  S.ready = true;
  document.documentElement.dataset.ready = "1";
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

function bindBackendEvents() {
  const b = S.backend;
  if (!b || typeof b.on !== "function") return;
  b.on("state", (snap) => {
    S.state = snap;
    if (snap?.room) updateRoomLocal(snap.room);
    evaluateGeofences();
    scheduleRender();
  });
  b.on("room", ({ room }) => {
    if (room) updateRoomLocal(room);
    else { S.room = null; }
    renderAll();
  });
  b.on("message", (m) => onIncomingMessage(m));
  b.on("message-update", (m) => {
    if (S.screen === "chat") renderChat();
    if (m.kind === "voice" && !m.mine && m.url && S.settings.autoPlay && !m._played) {
      m._played = true;
      playVoice(m);
    }
  });
  b.on("status", () => renderHeader());
  b.on("voice", () => { renderVoiceBar(); renderMapFabs(); });
  b.on("voice-play", (v) => { S.lastVoicePlay = v; });
  b.on("v3", (p) => handleV3Event(p));
  b.on("call", (p) => { if (S.call) S.call.handleSignal(p); });
}

function updateRoomLocal(room) {
  const changed = !S.room || S.room.code !== room.code || S.room.name !== room.name || S.room.type !== room.type;
  S.room = { code: room.code, name: room.name, type: room.type || "group" };
  saveJSON(LS.room, S.room);
  if (changed) renderHeader();
}

let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    renderLive();
  });
}

function startTimers() {
  clearInterval(S.pollTimer);
  clearInterval(S.tickTimer);
  if (S.mode === "demo") S.pollTimer = setInterval(refreshState, 1500);
  S.tickTimer = setInterval(onTick, 1000);
}

async function refreshState() {
  if (!S.backend || typeof S.backend.getState !== "function") return;
  try {
    const st = await S.backend.getState(S.room ? S.room.code : "");
    S.state = st;
    if (S.room && st.room) updateRoomLocal(st.room);
    evaluateGeofences();
    renderLive();
  } catch (e) {
    const m = String(e.message || "");
    if (m.includes("없") && (m.includes("그룹") || m.includes("방"))) {
      S.room = null;
      localStorage.removeItem(LS.room);
      S.state = null;
      renderLive();
    }
  }
}

async function pushPresenceNow() {
  if (!S.room || !S.backend || typeof S.backend.pushPresence !== "function" || S.pushing) return;
  S.pushing = true;
  const mo = updateMyMotion();
  const week = currentWeekStats();
  const payload = {
    name: S.profile.name,
    bike: S.profile.bike || "",
    lat: S.myPos ? S.myPos.lat : null,
    lng: S.myPos ? S.myPos.lng : null,
    speed: S.trip.active && S.myPos ? Math.round(S.myPos.speed || 0) : (S.driving && S.myPos ? Math.round(S.myPos.speed || 0) : 0),
    heading: S.myPos ? S.myPos.heading || 0 : 0,
    tripActive: !!S.trip.active,
    driving: !!S.driving,
    sharing: !!S.driving,
    motion: { mode: mo.mode, label: mo.label, emoji: mo.emoji },
    stats: {
      distanceKm: +(S.today.distanceKm || 0).toFixed(3),
      maxSpeed: Math.round(S.today.maxSpeed || 0),
      score: scoreOf(S.today.counts),
      counts: S.today.counts,
      tripTimeSec: Math.round(S.today.tripTimeSec || 0),
      week: { distanceKm: +week.distanceKm.toFixed(3), maxSpeed: Math.round(week.maxSpeed), score: week.score, counts: week.counts, tripTimeSec: Math.round(week.tripTimeSec) },
    },
  };
  try { await S.backend.pushPresence(S.room.code, payload); } catch (e) { /* 잠깐 끊김은 무시 */ }
  S.pushing = false;
}

function onTick() {
  const now = Date.now();
  S.tickCount += 1;
  if (S.mode === "demo" && S.backend && S.backend.tick) S.backend.tick(now);
  if (S.tickCount % 5 === 0) {
    pollNativeNotifications();
    pollNativeSensor();
  }
  updateMyMotion();
  if (S.tickCount % 5 === 0) {
    const bk = bizKeyFor(now, bizCutoff());
    if (bk !== S.today.date) rolloverToday(bk);
    updateOverlayStats();
  }
  if (S.tickCount % 30 === 0) checkMaintAlerts();
  if (S.call && S.call.state.phase === "active") { const el = $("#call-timer"); if (el) el.textContent = fmtCallClock(S.call.elapsedSec()); }
  if (S.sos.active && now - S.sos.lastSend > 15000) resendSos();
  if (S.tickCount % 600 === 0 && S.driving) checkWeather(false).catch(() => {});

  if (S.trip.active && S.trip.mode === "sim") {
    const p = S.trip.sim.next();
    S.myPos = { lat: p.lat, lng: p.lng, speed: p.speedKmh, heading: p.heading, accuracy: 5, at: now };
    S.gpsLast = { lat: p.lat, lng: p.lng, accuracy: 5, at: now };
    updateMyMotion();
    onMyPosChanged();
    S.trip.tracker.addFix({ lat: p.lat, lng: p.lng, speedKmh: p.speedKmh, accuracy: 5, t: now, motion: S.motion.mode });
    updateTodayFromTracker();
    checkCameraAlert(p.lat, p.lng, p.speedKmh);
    autoEvidenceFromPos(S.myPos, now);
    if (p.done) stopTrip(true);
    else pushPresenceNow();
    if (S.screen === "drive") renderDrive();
    if (S.screen === "map") renderMapOverlays();
    renderHeaderBadges();
  } else if (S.trip.active && S.trip.mode === "gps") {
    if (S.myPos) checkCameraAlert(S.myPos.lat, S.myPos.lng, S.myPos.speed);
    if (S.screen === "drive") renderDrive();
    renderHeaderBadges();
  } else if (S.tickCount % 4 === 0) {
    pushPresenceNow();
    if (S.screen === "chat") renderVoiceBar();
  }
  // 화끈한 응답 없음 방지: 15초 이상 지난 음성 수신 표시 정리
  if (S.tickCount % 3 === 0 && S.screen === "chat") renderVoiceBar();
  if (S.tickCount % 3 === 0 && S.screen === "map") renderMapOverlays();
  if (S.tickCount % 4 === 0 && S.screen === "hub") renderHub();
}

/* ════════════════════════ 위치(GPS) ════════════════════════ */
function ensureGeoWatch(silent = false) {
  if (!("geolocation" in navigator)) {
    if (!silent) toast("이 브라우저는 위치 기능을 지원하지 않아요.", "err");
    return;
  }
  if (S.geoWatchId != null) return;
  try {
    S.geoWatchId = navigator.geolocation.watchPosition(onGeoPos, onGeoErr, {
      enableHighAccuracy: true, maximumAge: 1000, timeout: 15000,
    });
  } catch (e) {
    if (!silent) toast("위치 권한을 허용해주세요.", "err");
  }
}
function stopGeoWatch() {
  if (S.geoWatchId != null && navigator.geolocation) navigator.geolocation.clearWatch(S.geoWatchId);
  S.geoWatchId = null;
}
function onGeoPos(pos) {
  const c = pos.coords;
  const now = Date.now();
  let speedKmh = c.speed != null && !isNaN(c.speed) ? Math.max(0, c.speed * 3.6) : null;
  if (speedKmh == null) {
    if (S.myPos && S.myPos.at && now > S.myPos.at) {
      const d = haversineKm(S.myPos.lat, S.myPos.lng, c.latitude, c.longitude);
      const dt = Math.max(0.5, (now - S.myPos.at) / 1000);
      speedKmh = clamp((d / dt) * 3600, 0, 200);
    } else speedKmh = 0;
  }
  const first = !S.myPos;
  S.myPos = {
    lat: c.latitude, lng: c.longitude, speed: speedKmh,
    heading: c.heading != null && !isNaN(c.heading) ? c.heading : (S.myPos?.heading || 0),
    accuracy: c.accuracy || 20, at: now,
  };
  S.lastGeoAt = now;
  S.gpsLast = { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy || 20, at: now };
  if (first && S.screen === "map") mapView.focusMe(c.latitude, c.longitude);
  if (S.trip.active && S.trip.mode === "gps") {
    updateMyMotion();
    S.trip.tracker.addFix({ lat: c.latitude, lng: c.longitude, speedKmh, accuracy: c.accuracy || 20, t: now, motion: S.motion.mode });
    updateTodayFromTracker();
    checkCameraAlert(c.latitude, c.longitude, speedKmh);
    if (S.screen === "drive") renderDrive();
  }
  if (S.driving) autoEvidenceFromPos(S.myPos, now);
  pushPresenceNow();
  if (S.screen === "map") renderMapOverlays();
  onMyPosChanged();
  renderHeaderBadges();
}
function onGeoErr(err) {
  if (err && err.code === 1) toast("위치 권한이 꺼져 있어요. 브라우저 설정에서 허용해주세요.", "err");
  else toast("위치를 찾는 중이에요…", "");
}

/* ════════════════════════ 운행 시작 / 종료 (위치 공유 자동 연동) ════════════════════════ */
function setDriving(on) {
  on = !!on;
  if (S.driving === on) return;
  S.driving = on;
  try { localStorage.setItem(LS.driving, on ? "1" : "0"); } catch (e) { /* ignore */ }
  if (on) {
    ensureGeoWatch(false);
    requestNotifyPermission();
    if (S.native && typeof S.native.startSensor === "function") { try { S.native.startSensor(); } catch (e) { /* ignore */ } }
    toast("🟢 운행 시작 — 같은 방 친구들에게 내 위치가 자동으로 공유돼요", "ok");
    vibrate([40, 40, 40]);
  } else {
    if (!(S.trip.active && S.trip.mode === "gps")) stopGeoWatch();
    S.myPos = null;
    S._stopSince = null; S._stopLogged = false;
    onMyPosChanged(true);
    if (S.native && typeof S.native.stopSensor === "function") { try { S.native.stopSensor(); } catch (e) { /* ignore */ } }
    updateMyMotion();
    toast("운행 종료 — 위치 전송을 멈추고 친구 지도에서 내 마커를 숨겼어요");
  }
  renderHeader();
  renderMapOverlays();
  renderMapFabs();
  renderHeaderBadges();
  pushPresenceNow();
}
function toggleDriving() { setDriving(!S.driving); }

/* ════════════════════════ 주행 ════════════════════════ */
function snapshotToday() {
  return { distanceKm: S.today.distanceKm || 0, maxSpeed: S.today.maxSpeed || 0, counts: { ...S.today.counts }, tripTimeSec: S.today.tripTimeSec || 0 };
}
function updateTodayFromTracker() {
  if (!S.trip.active || !S.trip.tracker || !S.trip.base) return;
  const ts = S.trip.tracker.stats();
  const b = S.trip.base;
  S.today.distanceKm = b.distanceKm + ts.distanceKm;
  S.today.maxSpeed = Math.max(b.maxSpeed, ts.maxSpeed);
  S.today.counts = {
    harshStart: b.counts.harshStart + ts.counts.harshStart,
    harshAccel: b.counts.harshAccel + ts.counts.harshAccel,
    harshBrake: b.counts.harshBrake + ts.counts.harshBrake,
    phoneUse: b.counts.phoneUse + ts.counts.phoneUse,
  };
  S.today.tripTimeSec = b.tripTimeSec + ts.tripTimeSec;
  // v3: 바이크 누적 주행거리(km) 반영 → 소모품 정비 주기 알림
  const delta = (S.today.distanceKm || 0) - (S._accruedDist || 0);
  if (delta > 0.0003 && delta < 5) {
    S.bike.totalKm = +((S.bike.totalKm || 0) + delta).toFixed(3);
    S._accruedDist = S.today.distanceKm;
    saveBike();
    checkMaintAlerts();
  }
  saveToday();
}
function startTrip() {
  if (S.trip.active) return;
  const mode = S.settings.driveMode === "gps" ? "gps" : "sim";
  const base = snapshotToday();
  const tracker = createTripTracker({
    onEvent(ev) {
      S.trip.events.unshift({ ...ev });
      if (S.trip.events.length > 20) S.trip.events.pop();
      vibrate(ev.type === "phoneUse" || ev.type === "harshBrake" ? [70, 50, 70] : 45);
      toast(`${ev.label} 감지${ev.detail ? " · " + ev.detail : ""}`, ev.type === "phoneUse" || ev.type === "harshBrake" ? "err" : "");
      updateTodayFromTracker();
      pushPresenceNow();
      renderDrive();
    },
  });
  tracker.start(Date.now());
  S._accruedDist = base.distanceKm;
  S.trip = {
    active: true, mode, tracker, base, startedAt: Date.now(),
    sim: mode === "sim" ? createSimDriver(SIM_ROUTE, SIM_SPEEDS) : null,
    events: S.trip.events || [],
  };
  if (mode === "sim") {
    if (!S.driving) setDriving(true);
    toast("가상 테스트 주행 시작 — 화면을 누르면 ‘주행 중 폰 조작’ 감지가 돼요.");
  } else {
    ensureGeoWatch();
    if (!S.driving) setDriving(true);
    if (!S.myPos) toast("GPS 위치를 찾는 중이에요. 위치 권한을 허용해주세요.");
  }
  requestWakeLock();
  renderDrive(); renderMapOverlays(); renderHeaderBadges();
  pushPresenceNow();
}
function stopTrip(auto = false) {
  if (!S.trip.active) return;
  S.trip.tracker.stop(Date.now());
  updateTodayFromTracker();
  S.trip.active = false;
  S.trip.tracker = null;
  S.trip.sim = null;
  releaseWakeLock();
  toast(auto ? "가상 주행 완료 — 오늘 기록에 저장했어요." : "주행을 종료했어요. 오늘 기록에 저장했어요.", "ok");
  pushPresenceNow();
  renderDrive(); renderMapOverlays(); renderHeaderBadges();
}

let wakeLock = null;
async function requestWakeLock() {
  try { if ("wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen"); } catch (e) { /* ignore */ }
}
function releaseWakeLock() {
  try { if (wakeLock) wakeLock.release(); } catch (e) { /* ignore */ }
  wakeLock = null;
}
function checkCameraAlert(lat, lng, speedKmh) {
  const cams = S.state?.cameras || SAMPLE_CAMERAS;
  const hit = nearestCamera(lat, lng, cams);
  const prev = S.camAlert;
  S.camAlert = hit ? { ...hit, speed: speedKmh || 0 } : null;
  if (hit && (!prev || prev.cam.id !== hit.cam.id)) {
    const typeTxt = hit.cam.type === "rear" ? "후방" : hit.cam.type === "section" ? "구간" : "전방";
    const dist = Math.round(hit.distKm * 1000);
    toast(`📷 ${typeTxt} 단속카메라 ${dist}m 앞 — 제한 ${hit.cam.limit}km/h`);
    vibrate([80, 50, 80]);
    speak(`${typeTxt} 단속카메라 ${Math.max(50, Math.round(dist / 10) * 10)}미터 앞, 제한속도 ${hit.cam.limit}킬로`);
  }
}

/* ════════════════════════ 관심 장소(지오펜스) 도착·출발 알림 ════════════════════════ */
function loadGeofences() {
  const g = loadJSON(LS.geofences, []);
  return Array.isArray(g) ? g.filter((x) => x && x.id).map((x) => ({ ...x, radius: clamp(+x.radius || GEO_MIN, GEO_MIN, GEO_MAX), alert: x.alert !== false })) : [];
}
function saveGeofences() { saveJSON(LS.geofences, S.geofences); }
function loadGeoInside() {
  const arr = loadJSON(LS.geoInside, []);
  const m = new Map();
  if (Array.isArray(arr)) arr.forEach((kv) => { if (Array.isArray(kv) && typeof kv[1] === "boolean") m.set(kv[0], kv[1]); });
  return m;
}
function saveGeoInside() { saveJSON(LS.geoInside, Array.from(S.geoInside.entries())); }
const geoKey = (fid, mid) => `${fid}|${mid}`;

function requestNotifyPermission() {
  try {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  } catch (e) { /* ignore */ }
}

let alertAudioCtx = null;
function playAlertSound(arrived) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!alertAudioCtx) alertAudioCtx = new AC();
    if (alertAudioCtx.state === "suspended") alertAudioCtx.resume().catch(() => {});
    const ctx = alertAudioCtx;
    const t0 = ctx.currentTime + 0.01;
    const freqs = arrived ? [880, 1175, 1568] : [784, 587, 440];
    freqs.forEach((fr, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "sine"; o.frequency.value = fr;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.2, t0 + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.16 + 0.14);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0 + i * 0.16); o.stop(t0 + i * 0.16 + 0.15);
    });
  } catch (e) { /* ignore */ }
}

function showAlertBanner(title, sub, arrived) {
  const el = $("#alert-banner");
  if (!el) return;
  el.dataset.type = arrived ? "arrived" : "departed";
  el.classList.toggle("arrived", !!arrived);
  el.classList.toggle("departed", !arrived);
  $("#alert-banner-ico").textContent = arrived ? "🟢" : "🚪";
  $("#alert-banner-title").textContent = title;
  $("#alert-banner-sub").textContent = sub || "";
  el.classList.remove("hidden");
  el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
  clearTimeout(S.alertTimer);
  S.alertTimer = setTimeout(hideAlertBanner, 9000);
}
function hideAlertBanner() {
  const el = $("#alert-banner");
  if (el) el.classList.add("hidden");
  clearTimeout(S.alertTimer);
}

function fireGeofenceAlert(f, m, arrived, distM) {
  const title = arrived ? `${m.name}님이 ${f.name}에 도착했어요` : `${m.name}님이 ${f.name}에서 출발했어요`;
  const sub = arrived
    ? `반경 ${f.radius}m 안으로 들어왔어요 · 지금 ${Math.round(distM)}m`
    : `반경 ${f.radius}m 밖으로 나갔어요 · 지금 ${Math.round(distM)}m`;
  const alert = { id: uid("al"), at: Date.now(), arrived: !!arrived, title, sub, fenceId: f.id, fenceName: f.name, memberId: m.id, memberName: m.name };
  S.alerts.unshift(alert);
  S.alerts = S.alerts.slice(0, 30);
  saveJSON("rider_alerts_v2", S.alerts);
  showAlertBanner(title, sub, arrived);
  playAlertSound(arrived);
  vibrate(arrived ? [70, 50, 70] : [40]);
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("맥시멈 라이더 · 관심 장소 알림", { body: title, tag: `${f.id}|${m.id}` });
    }
  } catch (e) { /* ignore */ }
  if (S.screen === "map") renderMapOverlays();
}

/* 친구(운행 중·위치공유)가 관심 장소 반경에 들어오면 도착, 나가면 출발 알림 */
function evaluateGeofences() {
  if (!S.geofences.length) return;
  const members = (S.state?.members || []).filter((m) => !m.me && m.driving !== false && m.lat != null && m.lng != null && (m.online === undefined || m.online));
  let changed = false;
  for (const f of S.geofences) {
    if (f.alert === false) continue;
    for (const m of members) {
      const key = geoKey(f.id, m.id);
      const distM = haversineKm(f.lat, f.lng, m.lat, m.lng) * 1000;
      const inside = distM <= (f.radius || GEO_MIN);
      const prev = S.geoInside.get(key);
      if (prev === undefined) { S.geoInside.set(key, inside); changed = true; continue; }
      if (prev !== inside) {
        S.geoInside.set(key, inside); changed = true;
        fireGeofenceAlert(f, m, inside, distM);
      }
    }
  }
  for (const k of Array.from(S.geoInside.keys())) {
    const fid = k.split("|")[0];
    if (!S.geofences.some((f) => f.id === fid)) { S.geoInside.delete(k); changed = true; }
  }
  if (changed) saveGeoInside();
}

/* 테스트·빠른추가용: UI 없이 관심 장소 저장 */
function addGeofenceQuick({ name, lat, lng, radius = GEO_MIN, alert = true }) {
  const f = {
    id: uid("geo"), name: String(name || "관심 장소").slice(0, 30), lat: Number(lat), lng: Number(lng),
    radius: clamp(+radius || GEO_MIN, GEO_MIN, GEO_MAX), alert: alert !== false, createdAt: Date.now(),
  };
  S.geofences.push(f);
  saveGeofences();
  evaluateGeofences();
  renderMapOverlays();
  return f;
}
function removeGeofence(id) {
  S.geofences = S.geofences.filter((f) => f.id !== id);
  saveGeofences();
  for (const k of Array.from(S.geoInside.keys())) if (k.split("|")[0] === id) S.geoInside.delete(k);
  saveGeoInside();
  renderMapOverlays();
}

function openGeofenceList() {
  const list = S.geofences;
  const recent = S.alerts.slice(0, 6);
  openSheet({
    title: "관심 장소 도착·출발 알림",
    desc: "핀을 잡고 반경을 정하면, 같은 방 친구가 운행 중 그 반경에 <b style='color:var(--text)'>들어오거나 나갈 때</b> 알림을 받아요.",
    body: `
      <div class="geo-list">
        ${list.length ? list.map((f) => `
          <div class="geo-item" data-geo-id="${esc(f.id)}">
            <div class="geo-item-ico">📌</div>
            <div class="geo-item-main" data-geo-edit="${esc(f.id)}">
              <div class="geo-item-name">${esc(f.name)}</div>
              <div class="geo-item-sub">반경 ${f.radius}m · ${f.alert ? "🔔 알림 켜짐" : "🔕 알림 꺼짐"}</div>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-geo-toggle="${esc(f.id)}">${f.alert ? "알림 끄기" : "알림 켜기"}</button>
            <button class="btn btn-ghost btn-sm" type="button" data-geo-focus="${esc(f.id)}">보기</button>
          </div>`).join("") : `<div class="rest-empty">관심 장소가 없어요.<br>자주 가는 음식점·픽업지·친구 집을 핀으로 잡아보세요.</div>`}
      </div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="geo-add" style="margin-top:10px">📌 관심 장소 추가 (반경 10m~1km)</button>
      ${recent.length ? `<div class="section-title"><h2>최근 알림</h2></div>
        <div class="log-list">${recent.map((a) => `<div class="log-item"><span class="online-dot" style="background:${a.arrived ? "var(--mint)" : "var(--orange)"}"></span><span class="lname">${esc(a.title)}</span><span class="lt">${fmtTime(a.at)}</span></div>`).join("")}</div>` : ""}`,
    onMount(el, close) {
      el.querySelector("#geo-add").addEventListener("click", () => { close(); openGeofenceForm(); });
      el.querySelectorAll("[data-geo-edit]").forEach((x) => x.addEventListener("click", () => { close(); openGeofenceForm(S.geofences.find((f) => f.id === x.dataset.geoEdit)); }));
      el.querySelectorAll("[data-geo-toggle]").forEach((x) => x.addEventListener("click", () => {
        const f = S.geofences.find((y) => y.id === x.dataset.geoToggle);
        if (!f) return;
        f.alert = !f.alert; saveGeofences();
        if (f.alert) requestNotifyPermission();
        close(); openGeofenceList();
        toast(f.alert ? `🔔 ‘${f.name}’ 알림을 켰어요` : `🔕 ‘${f.name}’ 알림을 껐어요`);
      }));
      el.querySelectorAll("[data-geo-focus]").forEach((x) => x.addEventListener("click", () => {
        close(); switchScreen("map");
        setTimeout(() => { mapView.invalidate(); renderMapOverlays(); mapView.focusGeofence(x.dataset.geoFocus); }, 120);
      }));
    },
  });
}

function openGeofenceForm(existing = null) {
  const base = existing || (S.myPos ? { lat: S.myPos.lat, lng: S.myPos.lng } : (mapView.center() || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] }));
  let radius = existing ? clamp(+existing.radius || GEO_MIN, GEO_MIN, GEO_MAX) : GEO_MIN;
  let miniMap = null;
  const quick = [10, 50, 100, 300, 500, 1000];
  openSheet({
    title: existing ? "관심 장소 수정" : "관심 장소 추가",
    desc: "지도를 눌러 위치를 정하고, 반경을 고르세요. 친구가 운행 중 이 반경에 들어오면 도착, 나가면 출발 알림이 와요.",
    body: `
      <div class="field">
        <label for="gf-name">장소 이름 <span class="req">*</span></label>
        <input type="text" id="gf-name" maxlength="30" placeholder="예: 맥도날드 오금점 픽업대" value="${esc(existing?.name || "")}">
      </div>
      <div class="field">
        <label>감지 반경 <span class="req">*</span></label>
        <div class="geo-chips" id="gf-quick">${quick.map((r) => `<button type="button" class="chip ${r === radius ? "on" : ""}" data-radius="${r}">${r >= 1000 ? "1km" : r + "m"}</button>`).join("")}</div>
        <div class="geo-slider-row">
          <input type="range" id="gf-radius" min="${GEO_MIN}" max="${GEO_MAX}" step="${GEO_STEP}" value="${radius}">
          <span class="geo-radius-val" id="gf-radius-val">${radius}m</span>
        </div>
        <div class="geo-acc-note" id="gf-acc-note"></div>
        <div class="hint">10m 단위로 조절할 수 있고, 기본값은 <b>10m</b>예요.</div>
      </div>
      <label class="check-row">
        <input type="checkbox" id="gf-alert" ${existing?.alert === false ? "" : "checked"}>
        <span class="cr-txt">도착·출발 <b>알림 받기</b><small>운행 중인 같은 방 친구가 반경에 들어오거나 나갈 때 알림 배너·소리·진동</small></span>
      </label>
      <div class="field">
        <label>위치 (지도를 눌러 이동) <span class="req">*</span></label>
        <div class="mini-map" id="gf-map"></div>
        <div class="mini-map-note">기본값은 내 위치(운행 중)예요. 핀을 끌거나 지도를 눌러 옮기세요.</div>
      </div>
      <div class="form-error hidden" id="gf-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="gf-submit">${existing ? "저장하기" : "관심 장소 저장"}</button>
      ${existing ? `<button class="btn btn-danger btn-block" type="button" id="gf-del" style="margin-top:8px">관심 장소 삭제</button>` : ""}`,
    onMount(el, close) {
      miniMap = createMiniMap("gf-map", { lat: base.lat, lng: base.lng, color: "#E5B935" });
      const slider = el.querySelector("#gf-radius");
      const val = el.querySelector("#gf-radius-val");
      const note = el.querySelector("#gf-acc-note");
      const sync = () => {
        val.textContent = radius >= 1000 ? "1km (1000m)" : `${radius}m`;
        slider.value = String(radius);
        el.querySelectorAll("#gf-quick .chip").forEach((c) => c.classList.toggle("on", +c.dataset.radius === radius));
        note.textContent = radius <= 50
          ? "⚠️ GPS 오차는 보통 5~20m예요. 10m 반경은 실외에서는 민감하게 잡히지만, 실내·빌딩숲에서는 놓치거나 잘못 잡힐 수 있어요."
          : "";
      };
      el.querySelectorAll("#gf-quick .chip").forEach((c) => c.addEventListener("click", () => { radius = +c.dataset.radius; sync(); }));
      slider.addEventListener("input", () => { radius = clamp(+slider.value || GEO_MIN, GEO_MIN, GEO_MAX); sync(); });
      sync();
      el.querySelector("#gf-submit").addEventListener("click", () => {
        const name = el.querySelector("#gf-name").value.trim();
        const err = el.querySelector("#gf-err");
        if (name.length < 1) { err.textContent = "장소 이름을 입력해주세요."; err.classList.remove("hidden"); return; }
        const pos = miniMap.getPos();
        const alert = el.querySelector("#gf-alert").checked;
        let target = existing;
        if (existing) {
          existing.name = name; existing.lat = pos.lat; existing.lng = pos.lng; existing.radius = radius; existing.alert = alert;
        } else {
          target = { id: uid("geo"), name, lat: pos.lat, lng: pos.lng, radius, alert, createdAt: Date.now() };
          S.geofences.push(target);
        }
        saveGeofences();
        if (alert) requestNotifyPermission();
        evaluateGeofences();
        close();
        if (miniMap) miniMap.destroy();
        toast(`📌 ‘${name}’ 저장 · 반경 ${radius >= 1000 ? "1km" : radius + "m"}${alert ? " · 알림 켜짐" : " · 알림 꺼짐"}`, "ok");
        switchScreen("map");
        setTimeout(() => { mapView.invalidate(); renderMapOverlays(); mapView.focusGeofence(target.id); }, 150);
      });
      const del = el.querySelector("#gf-del");
      if (del) del.addEventListener("click", () => {
        close();
        openConfirm({
          title: "관심 장소 삭제",
          message: `<b>${esc(existing.name)}</b>을(를) 삭제할까요?`, confirmText: "삭제", danger: true,
          onConfirm() { removeGeofence(existing.id); toast("관심 장소를 삭제했어요"); },
        });
      });
    },
  });
}

/* ════════════════════════ 화면 전환 / 헤더 ════════════════════════ */
function switchScreen(name) {
  if (!["map", "chat", "restroom", "drive", "hub"].includes(name)) name = "map";
  S.screen = name;
  $$(".screen").forEach((el) => el.classList.toggle("active", el.id === `screen-${name}`));
  $$(".tab-btn").forEach((el) => el.classList.toggle("on", el.dataset.screen === name));
  $("#app").dataset.screen = name;
  if (name === "map") { mapView.invalidate(); renderMapOverlays(); }
  if (name === "chat") { S.chatUnread = 0; updateUnreadBadge(); renderChat(); renderVoiceBar(); }
  if (name === "restroom") { renderRestrooms(); renderTips(); }
  if (name === "drive") { renderDrive(); renderLedger(); }
  if (name === "hub") { renderHub(); }
  const scr = $(`#screen-${name}`);
  if (scr && name !== "map" && name !== "chat") scr.scrollTop = 0;
}

function renderAll() {
  renderHeader();
  renderHeaderBadges();
  switchScreen(S.screen);
  renderMapFabs();
}

function renderLive() {
  renderHeader();
  renderHeaderBadges();
  if (S.screen === "map") renderMapOverlays();
  if (S.screen === "chat") { renderChat(); renderVoiceBar(); }
  if (S.screen === "restroom") renderRestrooms();
  if (S.screen === "drive") { renderDrive(); renderLedger(); }
  if (S.screen === "hub") renderHub();
  renderMapFabs();
}

function renderHeader() {
  const on = !!S.driving;
  const tog = $("#drive-toggle");
  if (tog) {
    tog.classList.toggle("on", on);
    tog.setAttribute("aria-pressed", on ? "true" : "false");
    $("#drive-label").textContent = on ? "운행 중 · 위치 공유 중" : "오프라인 · 운행 종료";
    $("#drive-sub").textContent = on
      ? (S.room ? `${S.room.name} 공유 중 · 종료는 1.5초 꾹 누르기` : "종료는 1.5초 꾹 누르기 (오터치 방지)")
      : "‘운행 시작’을 누르면 친구에게 위치가 자동 공유돼요";
  }
  const chip = $("#relay-chip");
  const txt = $("#relay-text");
  if (chip && txt) {
    if (S.mode === "relay") {
      const open = S.backend?.status?.open || 0;
      chip.classList.toggle("on", open > 0);
      txt.textContent = open > 0 ? `실시간 연결 · ${open}` : "연결 중";
    } else {
      chip.classList.toggle("on", true);
      txt.textContent = "데모 모드";
    }
  }
  const themeBtn = $("#btn-theme");
  if (themeBtn) themeBtn.title = S.settings.theme === "dark" ? "라이트 모드로" : "야간 모드로";
}

function renderHeaderBadges() {
  const d = $("#badge-dist"); if (d) d.textContent = fmtKm(S.today.distanceKm || 0);
  const sc = $("#badge-score"); if (sc) sc.textContent = String(scoreOf(S.today.counts));
}

function renderMapFabs() {
  const cam = $("#fab-cam");
  if (cam) cam.classList.toggle("off", !S.settings.showCameras);
  const v = $("#fab-voice");
  if (v) v.classList.toggle("live", !!(S.backend?.voice && S.backend.voice.in));
  const r = $("#fab-rest");
  if (r) r.classList.toggle("live", !!S.mapRestNear);
}
function updateUnreadBadge() {
  const el = $("#chat-unread");
  if (!el) return;
  el.textContent = S.chatUnread > 99 ? "99+" : String(S.chatUnread);
  el.classList.toggle("hidden", S.chatUnread <= 0);
}

/* ════════════════════════ 방(room) ════════════════════════ */
function roomLink(code) { return `${location.origin}${location.pathname}?join=${code}`; }

function openCreateRoom() {
  let rtype = "group";
  openSheet({
    title: "방 만들기",
    desc: "같은 방 라이더끼리 실시간 위치·채팅·무전·핀을 함께 써요. 만들면 6자리 초대 코드가 생겨요.",
    body: `
      <div class="seg" id="cr-type">
        <button type="button" class="on" data-rtype="group">👥 단체방</button>
        <button type="button" data-rtype="direct">💬 1:1 방</button>
      </div>
      <div class="field">
        <label for="cr-name">방 이름 <span class="req">*</span></label>
        <input type="text" id="cr-name" maxlength="20" placeholder="예: 송파 저녁조" value="송파 저녁조">
      </div>
      <div class="form-error hidden" id="cr-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="cr-submit">방 만들기</button>`,
    onMount(el, close) {
      el.querySelectorAll("#cr-type button").forEach((b) => b.addEventListener("click", () => {
        rtype = b.dataset.rtype;
        el.querySelectorAll("#cr-type button").forEach((x) => x.classList.toggle("on", x === b));
        el.querySelector("#cr-name").placeholder = rtype === "direct" ? "예: 김송파와 1:1" : "예: 송파 저녁조";
      }));
      el.querySelector("#cr-submit").addEventListener("click", async () => {
        const name = el.querySelector("#cr-name").value.trim() || (rtype === "direct" ? "1:1 방" : "친구 그룹");
        const err = el.querySelector("#cr-err");
        try {
          const res = await S.backend.createRoom(name, rtype);
          S.room = { code: res.room.code, name: res.room.name, type: res.room.type || rtype };
          saveJSON(LS.room, S.room);
          await refreshState();
          pushPresenceNow();
          close();
          toast(`방이 만들어졌어요 · 초대코드 ${S.room.code}`, "ok");
          renderAll();
          openInviteSheet();
        } catch (e) { err.textContent = e.message; err.classList.remove("hidden"); }
      });
    },
  });
}

function openJoinRoom(prefill = "") {
  openSheet({
    title: "초대 코드로 참가",
    desc: "친구에게 받은 6자리 방 코드를 입력하세요.",
    body: `
      <div class="field">
        <label for="jr-code">방 코드 <span class="req">*</span></label>
        <input type="text" id="jr-code" maxlength="8" placeholder="예: AB12CD" value="${esc(prefill)}" autocapitalize="characters" style="letter-spacing:.16em;font-size:22px;font-weight:900;text-align:center;text-transform:uppercase">
      </div>
      <div class="form-error hidden" id="jr-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="jr-submit">참가하기</button>`,
    onMount(el, close) {
      el.querySelector("#jr-submit").addEventListener("click", async () => {
        const code = el.querySelector("#jr-code").value.trim().toUpperCase();
        const err = el.querySelector("#jr-err");
        if (code.length < 4) { err.textContent = "방 코드를 입력해주세요."; err.classList.remove("hidden"); return; }
        try {
          const res = await S.backend.joinRoom(code);
          S.room = { code: res.room.code, name: res.room.name, type: res.room.type || "group" };
          saveJSON(LS.room, S.room);
          await refreshState();
          pushPresenceNow();
          close();
          toast(`${S.room.name} 방에 참가했어요`, "ok");
          switchScreen("map");
          renderAll();
        } catch (e) { err.textContent = e.message; err.classList.remove("hidden"); }
      });
    },
  });
}

async function doJoinRoom(code, { silent = false } = {}) {
  try {
    const res = await S.backend.joinRoom(String(code).toUpperCase());
    S.room = { code: res.room.code, name: res.room.name, type: res.room.type || "group" };
    saveJSON(LS.room, S.room);
    await refreshState();
    pushPresenceNow();
    if (!silent) { switchScreen("map"); renderAll(); }
    return true;
  } catch (e) {
    if (!silent) toast(e.message, "err");
    return false;
  }
}

function openInviteSheet() {
  if (!S.room) { openCreateRoom(); return; }
  const link = roomLink(S.room.code);
  const isDirect = S.room.type === "direct";
  openSheet({
    title: isDirect ? "1:1 방 초대" : "친구 초대하기",
    desc: isDirect ? "1:1 방은 친구 1명에게만 코드를 보내세요." : "방 코드나 링크를 같은 방 라이더에게 보내세요. 링크를 누르면 바로 이 방으로 들어와요.",
    body: `
      <div class="code-box"><span class="code" id="inv-code">${esc(S.room.code)}</span></div>
      <div class="invite-link-box" id="inv-link">${esc(link)}</div>
      <div class="btn-row">
        <button class="btn btn-primary" type="button" id="inv-copy-code">코드 복사</button>
        <button class="btn btn-ghost" type="button" id="inv-copy-link">링크 복사</button>
        ${navigator.share ? `<button class="btn btn-ghost" type="button" id="inv-share">공유</button>` : ""}
      </div>
      <p class="form-note">이 코드를 아는 사람은 누구나 이 방의 위치·채팅을 볼 수 있어요. 모르는 사람에게는 보내지 마세요. 메시지는 방 코드로 암호화돼 전송됩니다.</p>`,
    onMount(el) {
      el.querySelector("#inv-copy-code").addEventListener("click", async () => {
        const ok = await copyText(S.room.code);
        toast(ok ? "초대 코드를 복사했어요" : "복사에 실패했어요 — 코드를 길게 눌러 복사해주세요", ok ? "ok" : "err");
      });
      el.querySelector("#inv-copy-link").addEventListener("click", async () => {
        const ok = await copyText(link);
        toast(ok ? "초대 링크를 복사했어요" : "복사에 실패했어요", ok ? "ok" : "err");
      });
      const shareBtn = el.querySelector("#inv-share");
      if (shareBtn) shareBtn.addEventListener("click", () => {
        navigator.share({ title: "맥시멈 라이더 초대", text: `맥시멈 라이더 ‘${S.room.name}’ 방에 참가하세요. 코드 ${S.room.code}`, url: link }).catch(() => {});
      });
    },
  });
}

function openRoomList() {
  const rooms = S.mode === "relay" && S.backend.constructor.loadRooms ? S.backend.constructor.loadRooms() : [];
  openSheet({
    title: "내 방 목록",
    desc: "최근에 만들거나 참가한 방이에요. 눌러서 바로 전환할 수 있어요.",
    body: `
      <div class="room-list">
        ${rooms.length ? rooms.map((r) => `
          <div class="room-item card tight flat" style="display:flex;align-items:center;gap:10px;padding:11px 12px">
            <div style="flex:1;min-width:0">
              <div style="font-size:14px;font-weight:800">${r.type === "direct" ? "💬" : "👥"} ${esc(r.name)} ${S.room && S.room.code === r.code ? '<span class="badge blue">현재</span>' : ""}</div>
              <div style="font-size:11.5px;font-weight:700;color:var(--muted)">코드 <b style="letter-spacing:.06em">${esc(r.code)}</b> · ${r.type === "direct" ? "1:1 방" : "단체방"}</div>
            </div>
            ${S.room && S.room.code === r.code ? "" : `<button class="btn btn-primary btn-sm" type="button" data-switch-room="${esc(r.code)}">전환</button>`}
            <button class="btn btn-ghost btn-sm" type="button" data-del-room="${esc(r.code)}">✕</button>
          </div>`).join("") : `<div class="rest-empty">저장된 방이 없어요. 새 방을 만들거나 코드로 참가해 보세요.</div>`}
      </div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn btn-primary" type="button" id="rl-create">방 만들기</button>
        <button class="btn btn-ghost" type="button" id="rl-join">코드로 참가</button>
      </div>`,
    onMount(el, close) {
      el.querySelector("#rl-create").addEventListener("click", () => { close(); openCreateRoom(); });
      el.querySelector("#rl-join").addEventListener("click", () => { close(); openJoinRoom(); });
      el.querySelectorAll("[data-switch-room]").forEach((b) => b.addEventListener("click", async () => {
        close();
        const ok = await S.backend.joinRoom(b.dataset.switchRoom);
        if (ok && ok.room) {
          S.room = { code: ok.room.code, name: ok.room.name, type: ok.room.type || "group" };
          saveJSON(LS.room, S.room);
          S.chatUnread = 0; updateUnreadBadge();
          pushPresenceNow();
          renderAll();
          toast(`${S.room.name} 방으로 전환했어요`, "ok");
        }
      }));
      el.querySelectorAll("[data-del-room]").forEach((b) => b.addEventListener("click", () => {
        const code = b.dataset.delRoom;
        if (S.room && S.room.code === code) { toast("현재 방은 먼저 나가야 삭제할 수 있어요."); return; }
        try { S.backend.constructor.removeRoomMeta(code); } catch (e) { /* ignore */ }
        close(); openRoomList();
      }));
    },
  });
}

function openRoomMenu() {
  if (!S.room) return;
  openSheet({
    title: "방 메뉴",
    desc: `${S.room.type === "direct" ? "💬 1:1 방" : "👥 단체방"} · ${esc(S.room.name)} · 코드 ${esc(S.room.code)}`,
    body: `
      <div class="btn-row" style="flex-direction:column">
        <button class="btn btn-primary btn-block" type="button" id="rm-invite">초대 코드·링크 보기</button>
        <button class="btn btn-ghost btn-block" type="button" id="rm-list">내 방 목록</button>
        <button class="btn btn-ghost btn-block" type="button" id="rm-join">다른 코드로 참가</button>
        <button class="btn btn-ghost btn-block" type="button" id="rm-create">새 방 만들기</button>
        <button class="btn btn-danger btn-block" type="button" id="rm-leave">방 나가기 (이 기기에서만)</button>
      </div>`,
    onMount(el, close) {
      el.querySelector("#rm-invite").addEventListener("click", () => { close(); openInviteSheet(); });
      el.querySelector("#rm-list").addEventListener("click", () => { close(); openRoomList(); });
      el.querySelector("#rm-join").addEventListener("click", () => { close(); openJoinRoom(); });
      el.querySelector("#rm-create").addEventListener("click", () => { close(); openCreateRoom(); });
      el.querySelector("#rm-leave").addEventListener("click", () => {
        close();
        try { S.backend.leaveRoom(); } catch (e) { /* ignore */ }
        S.room = null;
        localStorage.removeItem(LS.room);
        S.state = S.backend.snapshot ? S.backend.snapshot() : null;
        renderAll();
        toast("방에서 나왔어요");
      });
    },
  });
}

/* ════════════════════════ 메시지 수신 처리 ════════════════════════ */
function onIncomingMessage(m) {
  if (m.kind === "pin" && m.pinKind) {
    // 같은 방 핀 목록 갱신은 지도 렌더에서 messages 를 직접 읽음
  }
  if (S.screen === "chat") {
    renderChat();
    scrollChatBottom();
  } else if (!m.mine) {
    S.chatUnread += 1;
    updateUnreadBadge();
    let prev = "";
    if (m.kind === "chat") prev = m.text.slice(0, 40);
    else if (m.kind === "pin") prev = `📍 ${m.label}`;
    else if (m.kind === "voice") prev = "🎙 무전 음성 도착";
    toast(`${m.name}: ${prev}`);
    vibrate(30);
  }
  if (m.kind === "pin" && S.screen === "map") renderMapOverlays();
  if (S.screen === "map") renderMapOverlays();
}

/* ════════════════════════ 지도 화면 ════════════════════════ */
function renderMapOverlays() {
  const top = $("#map-top");
  const bottom = $("#map-bottom");
  const empty = $("#map-empty");
  const st = S.state;
  const members = st?.members || [];
  const now = Date.now();

  if (!S.room) {
    empty.classList.remove("hidden");
    top.innerHTML = "";
    bottom.innerHTML = "";
  } else {
    empty.classList.add("hidden");
    const online = members.filter((m) => m.online !== undefined ? m.online : now - (m.updatedAt || 0) < 16000).length;
    const tt = ledgerTotalsFor(S.today.date);
    const mo = S.motion || { emoji: "⚫", label: "오프라인", speed: 0 };
    top.innerHTML = `
      <div class="map-room-bar">
        <div class="rr-main">
          <div class="rr-name">${S.room.type === "direct" ? "💬" : "👥"} ${esc(S.room.name)}</div>
          <div class="rr-sub">코드 <b>${esc(S.room.code)}</b> · 온라인 ${online}명${S.room.type === "direct" ? " · 1:1 방" : ""}</div>
        </div>
        <button class="btn btn-primary" type="button" data-action="open-invite">초대</button>
        <button class="btn btn-ghost" type="button" data-action="open-room-menu" aria-label="방 메뉴">⋯</button>
      </div>
      <div class="map-chips">
        <span class="map-share-chip ${S.driving ? "on" : ""}">${S.driving ? (S.myPos ? `● ${mo.emoji} ${esc(mo.label)} · ${mo.speed}km/h` : "● 운행 중 · 위치 찾는 중…") : "○ 운행 종료 · 위치 공유 꺼짐"}</span>
        <span class="mchip">📅 영업일 ${bizDayShort(S.today.date)}</span>
        <span class="mchip">💰 ${tt.deliveries.length}건 · ${fmtInt(tt.income)}원</span>
        <button class="mchip near-rest-chip ${S.mapRestNear ? "on" : ""}" type="button" data-action="toggle-map-near" id="map-near-rest-chip">🚻 ${S.mapRestNear ? `내 주변 ${radiusLabel(restRadiusKey())} · ${restRadiusSummary().count}곳 표시 중` : "내 주변 화장실 보기"}</button>
      </div>`;
    bottom.innerHTML = `<div class="map-members">${members.map(memberCardHTML).join("")}</div>`;
  }

  const msgs = S.backend?.messages || [];
  const pins = msgs.filter((m) => m.kind === "pin").slice(-15).concat(
    msgs.filter((m) => m.kind === "meal" && m.g === "place" && m.data && m.data.lat != null).map((m) => ({
      id: m.id, kind: "pin", pinKind: "restaurant", label: m.data.place, lat: m.data.lat, lng: m.data.lng, name: m.name, note: m.data.menu || "", _meal: true,
    }))
  );
  const tips = tipsFromMessages();
  const sosList = sosListForMap();
  const allRests = st?.restrooms || [];
  const mapRests = S.mapRestNear ? applyRestRadius(withDist(allRests, restAnchor())).near : allRests;
  mapView.render({
    members,
    restrooms: mapRests,
    cameras: st?.cameras || SAMPLE_CAMERAS,
    pins,
    geofences: S.geofences,
    tips,
    sosList,
    showCameras: !!S.settings.showCameras,
    myPos: S.driving ? S.myPos : null,
  });
}

function memberCardHTML(m) {
  const online = m.online !== undefined ? m.online : Date.now() - (m.updatedAt || 0) < 16000;
  const st = m.stats || {};
  const color = m.me ? "#E5B935" : (m.color || colorFor(m.name || m.id));
  const mo = motionOfMember({ ...m, online });
  let meta;
  if (m.voice && m.voice.in) meta = m.voice.muted ? "🎙 음성방 (음소거)" : "🔊 음성방에서 말하는 중";
  else if (m.me && S.driving) meta = `${mo.text} · 안전 ${st.score ?? 100}점`;
  else if (m.driving || m.tripActive) meta = `${mo.text} · 안전 ${st.score ?? 100}점`;
  else if (!m.driving || m.lat == null) meta = m.me ? (online ? "운행 종료 · 위치 공유 꺼짐" : "오프라인") : (online ? "운행 종료" : "오프라인");
  else if (online && m.lat != null) meta = `${mo.text}${(st.distanceKm || 0) > 0 ? " · " + fmtKm(st.distanceKm) + "km" : ""}`;
  else if (online) meta = "대기 중";
  else meta = "오프라인";
  return `
    <div class="map-member-card ${online ? "" : "offline"}" data-member-id="${esc(m.id)}" data-action="focus-member" data-lat="${m.lat ?? ""}" data-lng="${m.lng ?? ""}">
      <span class="avatar" style="width:34px;height:34px;font-size:13px;background:${color}">${esc(initialOf(m.name))}</span>
      <div style="min-width:0">
        <div class="mc-name">${esc(m.name)}${m.me ? ' <span style="color:var(--orange-2)">(나)</span>' : ""}</div>
        <div class="mc-meta">${esc(meta)}</div>
      </div>
      ${m.me ? "" : `<button class="mc-call" type="button" data-action="call-member" data-id="${esc(m.id)}" aria-label="${esc(m.name)}에게 음성 통화" title="${esc(m.name)}에게 음성 통화">📞</button>`}
    </div>`;
}

/* ════════════════════════ 채팅 화면 ════════════════════════ */
function renderChatHead() {
  const info = $("#chat-room-info");
  const inviteBtn = $("#btn-chat-invite");
  if (!info) return;
  if (!S.room) {
    info.innerHTML = `<div class="cr-name">채팅방 없음</div><div class="cr-sub">방을 만들거나 코드로 참가하세요</div>`;
    if (inviteBtn) inviteBtn.classList.add("hidden");
    return;
  }
  if (inviteBtn) inviteBtn.classList.remove("hidden");
  const members = S.state?.members || [];
  const online = members.filter((m) => m.online !== undefined ? m.online : Date.now() - (m.updatedAt || 0) < 16000).length;
  info.innerHTML = `<div class="cr-name">${S.room.type === "direct" ? "💬" : "👥"} ${esc(S.room.name)}</div>
    <div class="cr-sub">코드 <b>${esc(S.room.code)}</b> · 온라인 ${online}명 · ${S.room.type === "direct" ? "1:1 방" : "단체방"}</div>`;
}

function renderChat() {
  const list = $("#chat-list");
  const empty = $("#chat-empty");
  const compose = $("#chat-compose");
  const ptt = $("#ptt-btn");
  if (!list) return;
  renderChatHead();

  if (!S.room) {
    list.innerHTML = "";
    empty.classList.remove("hidden");
    compose.classList.add("hidden");
    ptt.classList.add("hidden");
    return;
  }
  empty.classList.add("hidden");
  compose.classList.remove("hidden");
  ptt.classList.remove("hidden");
  if (!S.hasChat) {
    list.innerHTML = `<div class="msg-sys">오프라인 데모 모드에서는 채팅이 로컬로만 표시돼요</div>`;
    return;
  }
  const msgs = S.backend.messages || [];
  if (!msgs.length) {
    list.innerHTML = `<div class="msg-sys">아직 대화가 없어요. 첫 메시지를 보내보세요 👋</div>
      <div class="msg-sys">📍 버튼으로 음식점·픽업지 핀을 공유하고, 아래 버튼을 꾹 눌러 무전 음성을 보낼 수 있어요</div>`;
    return;
  }
  list.innerHTML = renderMessageList(msgs);
  scrollChatBottom(true);
}

/* v3: 게임·밥·팁·SOS 카드를 묶어서 렌더 */
function renderMessageList(msgs) {
  const seenV3 = new Set();
  const out = [];
  for (const m of msgs) {
    if (m.kind === "game") { if (seenV3.has("g:" + m.gid)) continue; seenV3.add("g:" + m.gid); out.push(gameMessageHTML(m.gid, msgs)); continue; }
    if (m.kind === "meal") { if (seenV3.has("m:" + m.gid)) continue; seenV3.add("m:" + m.gid); out.push(mealMessageHTML(m.gid, msgs)); continue; }
    if (m.kind === "sos") { if (m.data && m.data.cancel) continue; out.push(sosMessageHTML(m)); continue; }
    if (m.kind === "tip") { out.push(tipMessageHTML(m)); continue; }
    out.push(messageHTML(m));
  }
  return out.join("");
}

function scrollChatBottom(force = false) {
  const list = $("#chat-list");
  if (!list) return;
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 220;
  if (force || nearBottom) setTimeout(() => { list.scrollTop = list.scrollHeight; }, 30);
}

function messageHTML(m) {
  const mine = !!m.mine;
  const color = mine ? "#E5B935" : colorFor(m.name || m.from);
  const av = `<span class="msg-avatar" style="background:${color}">${esc(initialOf(m.name))}</span>`;
  if (m.kind === "chat") {
    return `<div class="msg-row ${mine ? "mine" : ""}" data-msg-id="${esc(m.id)}">
      ${mine ? "" : av}
      <div class="msg-col">
        ${mine ? "" : `<div class="msg-name">${esc(m.name)}</div>`}
        <div class="msg-bubble">${esc(m.text)}</div>
        <div class="msg-time">${fmtTime(m.at)}</div>
      </div>
      ${mine ? av : ""}
    </div>`;
  }
  if (m.kind === "pin") return pinMessageHTML(m, mine, av);
  if (m.kind === "voice") return voiceMessageHTML(m, mine, av);
  return "";
}

function pinMessageHTML(m, mine, av) {
  const k = m.pinKind || "restaurant";
  const ico = k === "pickup" ? "🛍️" : k === "place" ? "📍" : "🍔";
  const kindTxt = k === "pickup" ? "픽업지" : k === "place" ? "공유 위치" : "음식점";
  const distTxt = S.myPos ? ` · ${fmtDistM(haversineKm(S.myPos.lat, S.myPos.lng, m.lat, m.lng))}` : "";
  return `<div class="msg-row ${mine ? "mine" : ""}" data-msg-id="${esc(m.id)}">
    ${mine ? "" : av}
    <div class="msg-col" style="max-width:84%">
      ${mine ? "" : `<div class="msg-name">${esc(m.name)}</div>`}
      <div class="msg-pin ${k}" data-pin-id="${esc(m.id)}">
        <div class="msg-pin-head">
          <div class="msg-pin-ico">${ico}</div>
          <div style="min-width:0">
            <div class="msg-pin-label">${esc(m.label)}</div>
            <div class="msg-pin-meta">${kindTxt} · ${esc(m.name)}${distTxt}</div>
          </div>
        </div>
        ${m.note ? `<div class="msg-pin-note">${esc(m.note)}</div>` : ""}
        <div class="msg-pin-actions">
          <button type="button" class="pa-map" data-action="pin-map" data-id="${esc(m.id)}">지도에서 보기</button>
          <a class="pa-kakao" href="${esc(kakaoMapLink(m.lat, m.lng, m.label))}" target="_blank" rel="noopener">카카오 길찾기</a>
          <a class="pa-naver" href="${esc(naverMapLink(m.lat, m.lng, m.label))}" target="_blank" rel="noopener">네이버</a>
        </div>
      </div>
      <div class="msg-time">${fmtTime(m.at)}</div>
    </div>
    ${mine ? av : ""}
  </div>`;
}

function voiceMessageHTML(m, mine, av) {
  const dur = Math.max(0.1, m.dur || 1);
  const durTxt = `${Math.floor(dur / 60)}:${String(Math.round(dur % 60)).padStart(2, "0")}`;
  const bars = Array.from({ length: 18 }, () => "<i></i>").join("");
  const loading = m.loading || !m.url;
  return `<div class="msg-row ${mine ? "mine" : ""}" data-msg-id="${esc(m.id)}">
    ${mine ? "" : av}
    <div class="msg-col">
      ${mine ? "" : `<div class="msg-name">${esc(m.name)}</div>`}
      <div class="msg-voice ${loading ? "loading" : ""}" data-voice-id="${esc(m.id)}">
        <button type="button" class="vv-play" data-action="play-voice" data-id="${esc(m.id)}" aria-label="무전 음성 재생">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>
        </button>
        <span class="vv-bars">${bars}</span>
        <span class="vv-dur">${loading ? "받는 중…" : durTxt}</span>
      </div>
      <div class="msg-time">${fmtTime(m.at)}</div>
    </div>
    ${mine ? av : ""}
  </div>`;
}

async function playVoice(m) {
  if (!m || !m.url) { toast("음성 메시지를 받는 중이에요…"); return; }
  const ok = await S.backend.playVoiceMessage(m);
  if (!ok) toast("음성을 재생할 수 없어요.", "err");
  const el = document.querySelector(`[data-voice-id="${m.id}"]`);
  if (el) { el.style.outline = "2px solid var(--mint)"; setTimeout(() => { el.style.outline = ""; }, 600); }
}

function openPinDetail(m) {
  if (!m) return;
  const k = m.pinKind || "restaurant";
  const kindTxt = k === "pickup" ? "픽업지" : k === "place" ? "공유 위치" : "음식점";
  openSheet({
    title: m.label || "공유 위치",
    desc: `${kindTxt} · ${esc(m.name)}${m.note ? " · " + esc(m.note) : ""}`,
    body: `
      <div class="btn-row" style="flex-direction:column;gap:8px">
        <button class="btn btn-primary btn-block" type="button" id="pd-map">🗺️ 지도에서 보기</button>
        <a class="btn btn-block" style="background:#FFE812;color:#191600" href="${esc(kakaoMapLink(m.lat, m.lng, m.label))}" target="_blank" rel="noopener">카카오맵 길찾기 열기</a>
        <a class="btn btn-green btn-block" href="${esc(naverMapLink(m.lat, m.lng, m.label))}" target="_blank" rel="noopener">네이버지도에서 열기</a>
      </div>`,
    onMount(el, close) {
      el.querySelector("#pd-map").addEventListener("click", () => { close(); focusPinOnMap(m.id); });
    },
  });
}

function focusPinOnMap(id) {
  switchScreen("map");
  setTimeout(() => { mapView.invalidate(); renderMapOverlays(); mapView.focusPin(id); }, 120);
}

function openPinShareSheet() {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  if (!S.hasChat) { toast("오프라인 데모 모드에서는 핀 공유를 쓸 수 없어요.", "err"); return; }
  const me = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  let kind = "restaurant";
  let miniMap = null;
  openSheet({
    title: "음식점 · 픽업지 핀 공유",
    desc: "지도를 눌러 위치를 고르고 가게·건물 이름을 적어 채팅방에 보내세요. 친구가 탭하면 지도와 길찾기가 바로 열려요.",
    body: `
      <div class="seg" id="pin-kind">
        <button type="button" class="on" data-pkind="restaurant">🍔 음식점</button>
        <button type="button" data-pkind="pickup">🛍️ 픽업지</button>
        <button type="button" data-pkind="place">📍 현재 위치</button>
      </div>
      <div class="field">
        <label for="pin-label">가게·건물 이름 <span class="req">*</span></label>
        <input type="text" id="pin-label" maxlength="40" placeholder="예: 맥도날드 오금점">
      </div>
      <div class="field">
        <label for="pin-note">메모 (선택)</label>
        <input type="text" id="pin-note" maxlength="80" placeholder="예: 2번 출구 앞, 픽업대 왼쪽">
      </div>
      <div class="field">
        <label>위치 (지도를 눌러 이동) <span class="req">*</span></label>
        <div class="mini-map" id="pin-map"></div>
        <div class="mini-map-note">기본값은 내 현재 위치예요. 핀을 끌거나 지도를 눌러 옮기세요.</div>
      </div>
      <div class="form-error hidden" id="pin-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="pin-submit">채팅방에 핀 보내기</button>`,
    onMount(el, close) {
      miniMap = createMiniMap("pin-map", { lat: me.lat, lng: me.lng, color: "#E5B935" });
      el.querySelectorAll("#pin-kind button").forEach((b) => b.addEventListener("click", () => {
        kind = b.dataset.pkind;
        el.querySelectorAll("#pin-kind button").forEach((x) => x.classList.toggle("on", x === b));
        const labelEl = el.querySelector("#pin-label");
        if (kind === "place" && !labelEl.value) labelEl.placeholder = "예: 지금 여기 (오금역 3번 출구)";
      }));
      el.querySelector("#pin-submit").addEventListener("click", async () => {
        let label = el.querySelector("#pin-label").value.trim();
        const err = el.querySelector("#pin-err");
        if (!label && kind === "place") label = "내 현재 위치";
        if (label.length < 2) { err.textContent = "가게·건물 이름을 입력해주세요."; err.classList.remove("hidden"); return; }
        const pos = miniMap.getPos();
        try {
          await S.backend.sendPin({ label, lat: pos.lat, lng: pos.lng, kind, note: el.querySelector("#pin-note").value.trim() });
          close();
          if (miniMap) miniMap.destroy();
          toast("📍 핀을 채팅방에 공유했어요", "ok");
          renderChat();
          scrollChatBottom(true);
          renderMapOverlays();
        } catch (e) { err.textContent = e.message; err.classList.remove("hidden"); }
      });
    },
  });
}

/* ════════════════════════ 무전기 (꾹 눌러 말하기) ════════════════════════ */
function pttSupported() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
}
function pickAudioMime() {
  const cands = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  for (const c of cands) { try { if (MediaRecorder.isTypeSupported(c)) return c; } catch (e) { /* ignore */ } }
  return "";
}

async function startPtt() {
  if (S.ptt.rec) return;
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  if (!S.hasChat) { toast("오프라인 데모 모드에서는 무전을 쓸 수 없어요.", "err"); return; }
  if (!pttSupported()) { toast("이 브라우저는 음성 녹음을 지원하지 않아요.", "err"); return; }
  try {
    let stream = S.backend.voice.stream;
    let own = false;
    if (!stream || !stream.active) {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      own = true;
    }
    if (!S.ptt.rec) { // 권한 대기 중 취소됐으면 정리
      const mime = pickAudioMime();
      let rec;
      try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined); }
      catch (e) { rec = new MediaRecorder(stream); }
      S.ptt = { rec: true, startedAt: Date.now(), recObj: rec, chunks: [], stream, ownStream: own, timer: null, mime: rec.mimeType || mime || "audio/webm" };
      rec.ondataavailable = (e) => { if (e.data && e.data.size) S.ptt.chunks.push(e.data); };
      rec.onstop = onPttStop;
      rec.start();
      const btn = $("#ptt-btn");
      btn.classList.add("rec");
      $("#ptt-label").textContent = "🔴 녹음 중… 손을 떼면 전송";
      vibrate(35);
      S.ptt.timer = setTimeout(() => { if (S.ptt.rec) stopPtt(); }, 60000); // 최대 60초
      return;
    }
    if (own) stream.getTracks().forEach((t) => t.stop());
  } catch (e) {
    toast("마이크 권한이 필요해요. 브라우저 설정에서 허용해주세요.", "err");
  }
}

function stopPtt() {
  if (!S.ptt.rec) return;
  clearTimeout(S.ptt.timer);
  try { if (S.ptt.recObj && S.ptt.recObj.state !== "inactive") S.ptt.recObj.stop(); else onPttStop(); } catch (e) { onPttStop(); }
}

async function onPttStop() {
  if (!S.ptt.rec) return;
  const { chunks, startedAt, mime, stream, ownStream } = S.ptt;
  S.ptt.rec = false;
  S.ptt.recObj = null;
  if (ownStream && stream) { try { stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ } }
  const btn = $("#ptt-btn");
  if (btn) btn.classList.remove("rec");
  const lbl = $("#ptt-label");
  if (lbl) lbl.textContent = "꾹 눌러서 말하기 · 무전 음성 보내기";
  const dur = (Date.now() - startedAt) / 1000;
  if (dur < 0.35 || !chunks.length) { toast("너무 짧아요 — 버튼을 누른 채로 말해보세요"); return; }
  const blob = new Blob(chunks, { type: mime });
  try {
    await S.backend.sendVoice(blob, dur, mime);
    toast(`🎙 무전 음성 전송 (${dur.toFixed(1)}초)`, "ok");
    if (S.screen === "chat") { renderChat(); scrollChatBottom(true); }
  } catch (e) { toast("음성 전송에 실패했어요: " + e.message, "err"); }
}

/* ════════════════════════ 실시간 음성방 ════════════════════════ */
function renderVoiceBar() {
  const bar = $("#voice-bar");
  if (!bar) return;
  const b = S.backend;
  const inVoice = !!(b && b.voice && b.voice.in);
  const muted = !!(b && b.voice && b.voice.muted);
  const members = S.state?.members || [];
  const now = Date.now();
  const speaking = members.filter((m) => m.voice && m.voice.in && !m.voice.muted && m.online !== false).map((m) => m.name);
  if (!S.room) { bar.innerHTML = ""; bar.classList.remove("on"); return; }
  bar.classList.toggle("on", inVoice);
  const micSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>`;
  if (inVoice) {
    const others = speaking.filter((n) => n !== S.profile.name);
    bar.innerHTML = `
      <span class="vb-ico" style="color:var(--mint)">${micSvg}</span>
      <div class="vb-txt">
        <div class="vb-main"><span class="live-dot"></span>${muted ? "음성방 연결됨 · 마이크 꺼짐" : "음성방 연결됨 · 말하는 중"}</div>
        <div class="vb-sub">${others.length ? "듣는 중: " + esc(others.join(", ")) : "같은 방 라이더가 참여하면 목소리가 들려요"}</div>
      </div>
      <button class="btn ${muted ? "btn-green" : "btn-ghost"}" type="button" data-action="voice-mute">${muted ? "마이크 켜기" : "마이크 끄기"}</button>
      <button class="btn btn-danger" type="button" data-action="voice-leave">나가기</button>`;
  } else {
    bar.innerHTML = `
      <span class="vb-ico">${micSvg}</span>
      <div class="vb-txt">
        <div class="vb-main">🎧 실시간 음성방</div>
        <div class="vb-sub">${speaking.length ? "참여 중: " + esc(speaking.join(", ")) : "참여하면 같은 방 친구 목소리를 바로 들을 수 있어요"}</div>
      </div>
      <button class="btn btn-green" type="button" data-action="voice-join">참여</button>`;
  }
}

async function joinVoiceRoom() {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  if (!S.hasChat) { toast("오프라인 데모 모드에서는 음성방을 쓸 수 없어요.", "err"); return; }
  if (S.call && S.call.state.phase !== "idle") { toast("통화 중에는 음성방에 참여할 수 없어요. 먼저 통화를 끊어주세요.", "err"); return; }
  try {
    await S.backend.startVoiceRoom();
    toast("🎧 음성방에 참여했어요 — 마이크 권한을 허용하면 목소리가 전송돼요", "ok");
  } catch (e) {
    toast("마이크 권한이 필요해요: " + (e.message || e.name || ""), "err");
  }
  renderVoiceBar(); renderMapFabs(); renderMapOverlays();
}
function toggleVoiceMute() {
  if (!S.backend?.voice?.in) return;
  S.backend.setVoiceMute(!S.backend.voice.muted);
  renderVoiceBar(); renderMapOverlays();
}
function leaveVoiceRoom() {
  if (!S.backend?.voice?.in) return;
  S.backend.stopVoiceRoom();
  toast("음성방에서 나왔어요");
  renderVoiceBar(); renderMapFabs(); renderMapOverlays();
}

function openVoiceSheet() {
  if (!S.room) { switchScreen("chat"); return; }
  const b = S.backend;
  const inVoice = !!(b && b.voice && b.voice.in);
  const muted = !!(b && b.voice && b.voice.muted);
  openSheet({
    title: "음성 무전",
    desc: "실시간 음성방에 참여하면 같은 방 라이더와 바로 대화할 수 있고, 채팅 화면에서는 꾹 눌러 말하는 무전 음성을 보낼 수 있어요.",
    body: `
      <div class="btn-row" style="flex-direction:column;gap:8px">
        ${inVoice
          ? `<button class="btn btn-green btn-lg btn-block" type="button" id="vs-mute">${muted ? "🎙 마이크 켜기" : "🔇 마이크 끄기"}</button>
             <button class="btn btn-danger btn-block" type="button" id="vs-leave">음성방 나가기</button>`
          : `<button class="btn btn-green btn-lg btn-block" type="button" id="vs-join">🎧 실시간 음성방 참여</button>`}
        <button class="btn btn-ghost btn-block" type="button" id="vs-chat">💬 채팅·무전 화면으로 가기</button>
      </div>`,
    onMount(el, close) {
      const j = el.querySelector("#vs-join"); if (j) j.addEventListener("click", async () => { close(); await joinVoiceRoom(); });
      const m = el.querySelector("#vs-mute"); if (m) m.addEventListener("click", () => { toggleVoiceMute(); close(); openVoiceSheet(); });
      const l = el.querySelector("#vs-leave"); if (l) l.addEventListener("click", () => { leaveVoiceRoom(); close(); });
      const c = el.querySelector("#vs-chat"); if (c) c.addEventListener("click", () => { close(); switchScreen("chat"); });
    },
  });
}

/* ════════════════════════ v3.1 1:1 실시간 양방향 음성 통화 (WebRTC + Nostr 시그널링) ════════════════════════ */
function fmtCallClock(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60); const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
function initCallEngine() {
  if (S.call || !S.profile) return S.call;
  S.call = new CallManager({
    meId: S.profile.id,
    getMe: () => ({ id: S.profile.id, name: S.profile.name }),
    sendSignal: async (obj) => {
      if (!S.hasChat || typeof S.backend?.sendRaw !== "function") throw new Error("offline");
      await S.backend.sendRaw(obj);
    },
    onChange: () => renderCallUI(),
    notify: (msg, type) => toast(msg, type || ""),
    buzz: (p) => vibrate(p),
  });
  renderCallUI();
  return S.call;
}
function renderCallUI() {
  const inc = $("#call-incoming");
  const bar = $("#call-bar");
  if (!inc || !bar) return;
  const c = S.call ? S.call.state : null;
  document.documentElement.classList.toggle("call-open", !!(c && c.phase !== "idle"));
  if (!c || c.phase === "idle") {
    inc.classList.add("hidden"); inc.innerHTML = "";
    bar.classList.add("hidden"); bar.innerHTML = "";
    return;
  }
  if (c.phase === "incoming") {
    bar.classList.add("hidden"); bar.innerHTML = "";
    inc.classList.remove("hidden");
    inc.classList.remove("pop"); void inc.offsetWidth; inc.classList.add("pop");
    inc.innerHTML = `
      <div class="ci-ring" aria-hidden="true">📞</div>
      <div class="ci-txt">
        <div class="ci-name" id="call-incoming-name">${esc(c.peerName || "라이더")} 님의 음성 통화</div>
        <div class="ci-sub" id="call-incoming-sub">🔔 벨 울리는 중… · 받으면 바로 대화돼요</div>
      </div>
      <div class="ci-btns">
        <button class="btn btn-green ci-btn" type="button" data-action="call-accept" id="call-accept">📞 받기</button>
        <button class="btn btn-danger ci-btn" type="button" data-action="call-reject" id="call-reject">📵 거절</button>
      </div>`;
    return;
  }
  inc.classList.add("hidden"); inc.innerHTML = "";
  bar.classList.remove("hidden");
  if (c.phase === "outgoing") {
    bar.classList.remove("active");
    bar.innerHTML = `
      <span class="cb-ico" aria-hidden="true">📞</span>
      <div class="cb-txt">
        <div class="cb-main" id="call-status">${esc(c.peerName)}님에게 연결 중…</div>
        <div class="cb-sub">벨 울리는 중... · 받으면 바로 연결돼요</div>
      </div>
      <button class="btn btn-danger cb-btn" type="button" data-action="call-hangup" id="call-hangup">📵 취소</button>`;
  } else if (c.phase === "connecting") {
    bar.classList.remove("active");
    bar.innerHTML = `
      <span class="cb-ico" aria-hidden="true">📞</span>
      <div class="cb-txt">
        <div class="cb-main" id="call-status">${esc(c.peerName || "상대방")}님과 연결 중…</div>
        <div class="cb-sub">연결 중 · 잠시만 기다려주세요</div>
      </div>
      <button class="btn btn-danger cb-btn" type="button" data-action="call-hangup" id="call-hangup">📵 취소</button>`;
  } else if (c.phase === "active") {
    bar.classList.add("active");
    bar.innerHTML = `
      <span class="cb-live" aria-hidden="true"></span>
      <div class="cb-txt">
        <div class="cb-main" id="call-status">${esc(c.peerName || "통화")} · <span id="call-timer">${fmtCallClock(c.elapsedSec || 0)}</span></div>
        <div class="cb-sub">${c.muted ? "🔇 음소거 중" : "🎙 마이크 켜짐"} · ${c.speaker ? "🔊 스피커 모드" : "🔈 기본 소리"}</div>
      </div>
      <div class="cb-btns">
        <button class="cb-act ${c.muted ? "on" : ""}" type="button" data-action="call-mute" id="call-mute" aria-pressed="${c.muted ? "true" : "false"}">${c.muted ? "🔇 음소거" : "🔈 음소거"}</button>
        <button class="cb-act ${c.speaker ? "on" : ""}" type="button" data-action="call-speaker" id="call-speaker" aria-pressed="${c.speaker ? "true" : "false"}">🔊 스피커</button>
        <button class="cb-act danger" type="button" data-action="call-hangup" id="call-hangup">📵 통화 끊기</button>
      </div>`;
  }
}
function startCallTo(member) {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  if (!S.hasChat) { toast("오프라인 데모 모드에서는 통화를 쓸 수 없어요.", "err"); return; }
  if (!S.call) initCallEngine();
  if (!S.call) return;
  if (member && member.me) { toast("내게는 통화를 걸 수 없어요", "err"); return; }
  if (S.call.state.phase !== "idle") {
    if (S.call.state.peerId === (member.id || member.from) && ["outgoing", "connecting"].includes(S.call.state.phase)) { toast("이미 통화 연결 중이에요"); return; }
    toast("이미 통화 중이에요", "err"); return;
  }
  if (S.backend?.voice?.in) { S.backend.stopVoiceRoom(); renderVoiceBar(); toast("음성방에서 나가고 통화를 연결해요"); }
  S.call.start({ id: member.id || member.from, name: member.name || "라이더" });
}
function openChatCallPicker() {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); switchScreen("chat"); return; }
  if (!S.hasChat) { toast("오프라인 데모 모드에서는 통화를 쓸 수 없어요.", "err"); return; }
  if (S.call && S.call.state.phase !== "idle") { toast("이미 통화 중이에요 — 아래 통화 바에서 끊을 수 있어요"); return; }
  const now = Date.now();
  const others = (S.state?.members || []).filter((m) => !m.me).map((m) => ({ ...m, id: m.id || m.from, online: m.online !== undefined ? m.online : now - (m.updatedAt || 0) < 16000 }));
  const online = others.filter((m) => m.online);
  if (!online.length) { toast("지금 온라인인 같은 방 라이더가 없어요.", "err"); return; }
  if (online.length === 1) { startCallTo(online[0]); return; }
  openSheet({
    title: "📞 음성 통화 걸기",
    desc: "같은 방에서 지금 온라인인 라이더에게 <b>1:1 양방향 통화</b>를 걸어요. 상대 화면에 벨이 울리고, 받으면 바로 대화할 수 있어요.",
    body: `<div class="call-pick-list">
      ${online.map((m) => `<button class="call-pick-row" type="button" data-action="call-member" data-id="${esc(m.id)}">
        <span class="avatar" style="width:34px;height:34px;font-size:13px;background:${m.color || colorFor(m.name || m.id)}">${esc(initialOf(m.name))}</span>
        <span class="cp-main"><b>${esc(m.name)}</b><small>${esc(m.me ? "나" : (m.motion ? `${m.motion.emoji || ""} ${m.motion.label || ""}` : "온라인"))}</small></span>
        <span class="cp-go">📞 통화</span>
      </button>`).join("")}
    </div>
    <p class="form-note">통화 중 음성은 WebRTC로 기기 간 직접 연결됩니다. 통화는 같은 방 라이더(암호화된 방 릴레이)에게만 울려요.</p>`,
  });
}

/* ════════════════════════ 주행 화면 렌더 ════════════════════════ */
function renderDrive() {
  const active = S.trip.active;
  const speed = active && S.myPos ? Math.round(S.myPos.speed || 0) : 0;
  const score = scoreOf(S.today.counts);
  const grade = gradeOf(score);
  const c = S.today.counts;
  const setT = (id, v) => { const el = $(id); if (el) el.textContent = v; };

  setT("#d-speed", String(speed));
  const stateEl = $("#d-state");
  if (stateEl) {
    if (active) {
      stateEl.textContent = `주행 중 · ${S.trip.mode === "sim" ? "가상 테스트 주행" : "실제 GPS"} · ${fmtClock(S.today.tripTimeSec)}`;
      stateEl.classList.add("live");
    } else {
      stateEl.textContent = "멈춰 있음 · 주행 시작을 눌러주세요";
      stateEl.classList.remove("live");
    }
  }
  const pill = $("#d-score-pill");
  if (pill) { pill.classList.toggle("warn", score < 75 && score >= 60); pill.classList.toggle("bad", score < 60); }
  setT("#d-score", score);
  setT("#d-grade", grade.label);
  setT("#ev-start", c.harshStart);
  setT("#ev-accel", c.harshAccel);
  setT("#ev-brake", c.harshBrake);
  setT("#ev-phone", c.phoneUse);
  setT("#d-dist", fmtKm(S.today.distanceKm));
  setT("#d-max", Math.round(S.today.maxSpeed));
  setT("#d-time", fmtClock(S.today.tripTimeSec));

  const btn = $("#btn-trip-toggle");
  if (btn) {
    btn.textContent = active ? "주행 종료" : "주행 시작";
    btn.classList.toggle("btn-primary", !active);
    btn.classList.toggle("btn-danger", active);
  }
  $$("#drive-mode-seg button").forEach((b) => {
    b.classList.toggle("on", b.dataset.driveMode === S.settings.driveMode);
    b.disabled = active;
  });

  const camBox = $("#cam-alert");
  if (camBox) {
    const a = S.camAlert;
    if (a && active) {
      camBox.classList.remove("hidden");
      const typeTxt = a.cam.type === "rear" ? "후방" : a.cam.type === "section" ? "구간" : "전방";
      $("#cam-alert-ico").textContent = typeTxt;
      $("#cam-alert-title").textContent = `${typeTxt} ${Math.round(a.distKm * 1000)}m · ${a.cam.name}`;
      const over = speed > a.cam.limit;
      camBox.classList.toggle("hot", over);
      $("#cam-alert-sub").textContent = `제한 ${a.cam.limit}km/h · ${over ? "과속! 속도를 줄이세요" : "안전 속도로 통과하세요"}`;
    } else camBox.classList.add("hidden");
  }

  const grid = $("#rank-grid");
  if (grid) {
    const members = (S.state?.members || []).filter((m) => m.stats);
    if (!members.length) {
      grid.innerHTML = `<div class="card tight flat"><div class="log-empty">방에 참여하면 같은 방 라이더들과 실시간 순위가 표시돼요.</div></div>`;
    } else {
      const boards = [
        { key: "maxSpeed", title: "🏁 최고속도 1위", val: (m) => `${Math.round(m.stats.maxSpeed || 0)}<span style="font-size:11px;color:var(--muted);font-weight:700"> km/h</span>`, raw: (m) => m.stats.maxSpeed || 0 },
        { key: "score", title: "🛡️ 안전운전 1위", val: (m) => `${m.stats.score ?? 100}<span style="font-size:11px;color:var(--muted);font-weight:700"> 점</span>`, raw: (m) => m.stats.score ?? 100 },
        { key: "distanceKm", title: "🛣️ 최다 주행 1위", val: (m) => `${fmtKm(m.stats.distanceKm || 0)}<span style="font-size:11px;color:var(--muted);font-weight:700"> km</span>`, raw: (m) => m.stats.distanceKm || 0 },
      ];
      grid.innerHTML = boards.map((b) => {
        const sorted = [...members].sort((a, z) => b.raw(z) - b.raw(a)).slice(0, 5);
        return `<div class="rank-card">
          <div class="rc-head"><span class="rc-title">${b.title}</span></div>
          ${sorted.map((m, i) => `
            <div class="rank-row ${i === 0 ? "top1" : ""} ${m.me ? "me" : ""}">
              <span class="rank-no">${i + 1}</span>
              <span class="avatar" style="width:22px;height:22px;font-size:10px;background:${m.me ? "#E5B935" : colorFor(m.name || m.id)}">${esc(initialOf(m.name))}</span>
              <span class="rank-name">${esc(m.name)}${m.me ? ' <span class="me-tag">나</span>' : ""}</span>
              <span class="rank-val">${b.val(m)}</span>
            </div>`).join("")}
        </div>`;
      }).join("");
    }
    setT("#rank-updated", S.state ? "실시간 갱신" : "");
  }

  const log = $("#drive-log");
  if (log) {
    const evs = S.trip.events || [];
    if (!evs.length) log.innerHTML = `<div class="log-empty">아직 감지된 이벤트가 없어요. 급출발·급가속·급정거·폰 조작이 감지되면 여기에 쌓여요.</div>`;
    else log.innerHTML = evs.slice(0, 6).map((ev) => `
      <div class="log-item">
        <span class="online-dot" style="background:${ev.type === "phoneUse" || ev.type === "harshBrake" ? "var(--red)" : "var(--yellow)"}"></span>
        <span class="lname">${esc(ev.label)}</span>
        <span>${esc(ev.detail || "")}</span>
        <span class="lt">${fmtTime(ev.t)}</span>
      </div>`).join("");
  }
}

/* ════════════════════════ 화장실 (v3.1: 내 GPS 반경 필터 + 실시간 자동 재정렬) ════════════════════════ */
const REST_RADIUS_OPTS = [
  { key: "1km", m: 1000, label: "내 주변 1km" },
  { key: "3km", m: 3000, label: "내 주변 3km" },
  { key: "all", m: Infinity, label: "전체" },
];
function restRadiusKey() { return REST_RADIUS_OPTS.some((o) => o.key === S.restRadius) ? S.restRadius : "1km"; }
function radiusLabel(k) { return (REST_RADIUS_OPTS.find((o) => o.key === k) || REST_RADIUS_OPTS[0]).label; }
/* 기준 위치: 실행 중 GPS(S.myPos) → 최근 GPS(S.gpsLast) → 없음 */
function restAnchor() {
  if (S.myPos && S.myPos.lat != null && S.myPos.lng != null) {
    return { lat: S.myPos.lat, lng: S.myPos.lng, accuracy: S.myPos.accuracy || 20, at: S.myPos.at || Date.now(), live: true, source: "live" };
  }
  if (S.gpsLast && S.gpsLast.lat != null && S.gpsLast.lng != null) {
    return { lat: S.gpsLast.lat, lng: S.gpsLast.lng, accuracy: S.gpsLast.accuracy || 20, at: S.gpsLast.at || Date.now(), live: false, source: "last" };
  }
  return null;
}
function withDist(list, anchor = restAnchor()) {
  if (!anchor) return list.map((r) => ({ ...r, _distKm: null }));
  return list.map((r) => ({ ...r, _distKm: (r.lat != null && r.lng != null) ? haversineKm(anchor.lat, anchor.lng, r.lat, r.lng) : null }))
    .sort((a, b) => (a._distKm ?? Infinity) - (b._distKm ?? Infinity));
}
/* 반경 필터 + 스마트 자동 확장: 1km에 없으면 3km → 3km에도 없으면 전체 */
function applyRestRadius(items, prefKey = restRadiusKey(), anchor = restAnchor()) {
  const pref = REST_RADIUS_OPTS.some((o) => o.key === prefKey) ? prefKey : "1km";
  const total = items.length;
  if (!anchor) return { anchor: null, near: items, far: [], effective: "all", requested: pref, expanded: pref !== "all", reason: "nogps", count: total, total };
  if (pref === "all") return { anchor, near: items, far: [], effective: "all", requested: pref, expanded: false, reason: "all", count: total, total };
  const limit = pref === "3km" ? 3000 : 1000;
  const near = items.filter((r) => r._distKm != null && r._distKm * 1000 <= limit);
  if (near.length) {
    const ids = new Set(near.map((r) => r.id));
    return { anchor, near, far: items.filter((r) => !ids.has(r.id)), effective: pref, requested: pref, expanded: false, reason: "ok", count: near.length, total };
  }
  if (pref === "1km") {
    const n3 = items.filter((r) => r._distKm != null && r._distKm * 1000 <= 3000);
    if (n3.length) {
      const ids = new Set(n3.map((r) => r.id));
      return { anchor, near: n3, far: items.filter((r) => !ids.has(r.id)), effective: "3km", requested: "1km", expanded: true, reason: "expanded3", count: n3.length, total };
    }
  }
  return { anchor, near: items, far: [], effective: "all", requested: pref, expanded: true, reason: "expandedAll", count: total, total };
}
function sortedRestrooms() {
  const list = (S.state?.restrooms || []).filter((r) => r.status !== "hidden");
  return withDist(list, restAnchor());
}
function restRadiusSummary() {
  const list = (S.state?.restrooms || []).filter((r) => r.status !== "hidden");
  const res = applyRestRadius(withDist(list, restAnchor()));
  return {
    requested: res.requested, effective: res.effective, expanded: res.expanded, reason: res.reason,
    count: res.count, total: res.total, radiusM: REST_RADIUS_OPTS.find((o) => o.key === res.effective)?.m ?? null,
    anchor: res.anchor ? { lat: res.anchor.lat, lng: res.anchor.lng, accuracy: res.anchor.accuracy, at: res.anchor.at, live: res.anchor.live, source: res.anchor.source } : null,
  };
}
function radiusNoteHTML(info) {
  const eff = radiusLabel(info.effective);
  const prefLbl = radiusLabel(info.requested);
  if (info.reason === "nogps") return `📍 GPS 위치가 없어 <b>전체</b> ${info.total}곳을 표시 중이에요`;
  if (info.reason === "expanded3") return `🪄 ${prefLbl} 안에 없어서 <b>3km로 자동 확장</b>했어요 · ${info.count}곳`;
  if (info.reason === "expandedAll") return `🪄 ${prefLbl} 안에 없어서 <b>전체로 자동 확장</b>했어요 · ${info.count}곳`;
  if (info.reason === "all") return `📍 전체 <b>${info.count}곳</b> · 가까운 순`;
  return `📍 ${eff} 안 <b>${info.count}곳</b> · 가까운 순 (전체 ${info.total}곳)`;
}
/* 상단: 현재 내 GPS 상태 + 내 위치로 새로고침 + 반경 필터(1km/3km/전체) + 스마트 확장 배지 */
function renderRestGeoBar(info) {
  const el = $("#rest-geo-bar");
  if (!el) return;
  el.classList.toggle("hidden", S.restTab === "tips");
  if (S.restTab === "tips") return;
  const a = info?.anchor ?? restAnchor();
  const pref = info?.requested || restRadiusKey();
  const agg = info || restRadiusSummary();
  const liveTxt = a ? `${a.live ? "내 GPS" : "최근 GPS"} ${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}` : "GPS 위치 없음";
  const subTxt = a
    ? `정확도 ±${Math.round(a.accuracy || 0)}m · ${fmtAgo(a.at)} 갱신${a.live ? " · 실시간 추적 중" : " · 운행 종료 후 최근 위치"}`
    : "‘내 위치로 새로고침’을 누르면 내 주변 화장실을 찾아요";
  el.innerHTML = `
    <div class="geo-status">
      <div class="geo-ico">📍</div>
      <div class="geo-txt">
        <div class="geo-main" id="rest-gps-main">${esc(liveTxt)}</div>
        <div class="geo-sub" id="rest-gps-sub">${esc(subTxt)}</div>
      </div>
    </div>
    <div class="filter-row geo-radius" id="rest-radius">
      ${REST_RADIUS_OPTS.map((o) => `<button class="chip ${pref === o.key ? "on" : ""}" type="button" data-action="rest-radius" data-r="${o.key}" id="radius-${o.key}">${o.label}</button>`).join("")}
    </div>
    <button class="btn btn-ghost btn-sm geo-refresh geo-refresh-wide" type="button" data-action="gps-refresh" id="btn-gps-refresh">🔄 내 위치로 새로고침</button>
    <div class="geo-note ${agg.expanded ? "expanded" : ""}" id="rest-radius-note">${agg.expanded ? '<span class="badge yellow auto-expand-badge" id="radius-auto-badge">자동 확장</span> ' : ""}${radiusNoteHTML(agg)}</div>`;
}
function statusBadgeHTML(status) {
  if (status === "verified") return `<span class="badge green">✓ 2인 인증</span>`;
  if (status === "pending") return `<span class="badge yellow">확인 대기</span>`;
  if (status === "change_pending") return `<span class="badge blue">수정 확인 중</span>`;
  return `<span class="badge">${esc(STATUS_LABEL[status] || status)}</span>`;
}
function restCardHTML(r, near = true) {
  const revealed = S.revealed.has(r.id);
  const actor = currentActor();
  const isAuthor = r.authorId === actor.id;
  const isRequester = r.status === "change_pending" && r.changeById === actor.id;
  const sampleTag = r.sample ? ` <span class="badge" style="vertical-align:middle">샘플</span>` : "";
  let verifyLine = "";
  if (r.status === "verified") verifyLine = `작성 <span class="who">${esc(r.authorName)}</span> · 확인 <span class="who">${esc(r.verifiedByName || "-")}</span> · ${fmtAgo(r.verifiedAt)}`;
  else if (r.status === "pending") verifyLine = `작성 <span class="who">${esc(r.authorName)}</span> · ${isAuthor ? "다른 라이더 1명이 확인하면 인증 완료돼요" : "아직 인증 전 — 번호가 맞는지 확인해 주세요"}`;
  else if (r.status === "change_pending") verifyLine = `번호 변경 요청 <span class="who">${esc(r.changeByName)}</span> · ${fmtAgo(r.changeAt)}${r.changeNote ? ` · “${esc(r.changeNote)}”` : ""}`;
  let changeBox = "";
  if (r.status === "change_pending") {
    changeBox = isRequester
      ? `<div class="rest-change-box">요청한 새 번호 <b>${esc(r.changePw)}</b> — 다른 라이더 1명이 확인하면 업데이트되고 재인증돼요.</div>`
      : `<div class="rest-change-box">바뀐 번호로 요청됨: <b>${esc(r.changePw)}</b> · 확인을 누르면 번호가 업데이트되고 재인증돼요.</div>`;
  }
  const actions = [];
  if (r.status === "pending" && !isAuthor) actions.push(`<button class="btn btn-green btn-sm" type="button" data-action="verify" data-id="${r.id}">✓ 이 번호 맞아요 (인증)</button>`);
  if (r.status === "verified") actions.push(`<button class="btn btn-ghost btn-sm" type="button" data-action="change-request" data-id="${r.id}">번호 바뀜 요청</button>`);
  if (r.status === "change_pending" && !isRequester) actions.push(`<button class="btn btn-green btn-sm" type="button" data-action="confirm-change" data-id="${r.id}">바뀐 번호 확인 (재인증)</button>`);
  actions.push(`<button class="btn btn-danger btn-sm" type="button" data-action="report" data-id="${r.id}">신고·숨김</button>`);
  const distTxt = r._distKm != null ? ` <span class="sep">·</span> <b class="rest-dist">${fmtDistM(r._distKm)}</b>` : "";
  return `
    <article class="rest-card ${S.restHighlight === r.id ? "highlight" : ""}" data-rest-id="${r.id}" data-status="${r.status}" data-near="${near ? 1 : 0}">
      <div class="rest-top">
        <div style="flex:1;min-width:0">
          <div class="rest-name">${esc(r.name)}${sampleTag}</div>
          <div class="rest-meta">${r.floor ? esc(r.floor) + ` <span class="sep">·</span> ` : ""}${esc(CATEGORY_LABEL[r.category] || r.category)}${distTxt} <span class="sep">·</span> 출처: ${esc(r.sourcePlace)}</div>
        </div>
        ${statusBadgeHTML(r.status)}
      </div>
      <div class="rest-pw-row">
        <span class="rest-pw-label">비밀번호</span>
        <span class="rest-pw-value ${revealed ? "" : "masked"}">${revealed ? esc(r.password) : "••••"}</span>
        <button class="btn btn-ghost btn-sm" type="button" data-action="toggle-pw" data-id="${r.id}">${revealed ? "숨기기" : "번호 보기"}</button>
      </div>
      ${r.accessNote ? `<div class="rest-meta" style="margin-top:6px">이용 팁: ${esc(r.accessNote)}</div>` : ""}
      ${changeBox}
      <div class="rest-verify-line">${verifyLine}</div>
      <div class="rest-actions">${actions.join("")}</div>
    </article>`;
}
function farBlockHTML(far, effective) {
  if (!far.length) return "";
  const lbl = radiusLabel(effective);
  const title = effective === "all" ? `📍 더 먼 곳 ${far.length}곳 더 보기` : `📍 ${lbl} 밖 ${far.length}곳 더 보기`;
  return `<details class="rest-far" id="rest-far"><summary id="rest-far-summary">${title}</summary><div class="rest-far-list">${far.map((r) => restCardHTML(r, false)).join("")}</div></details>`;
}
function renderRestrooms() {
  const panelRooms = $("#rest-panel-rooms");
  const panelTips = $("#rest-panel-tips");
  const panelBuilding = $("#rest-panel-building");
  if (panelRooms) panelRooms.classList.toggle("hidden", S.restTab !== "rooms");
  if (panelTips) panelTips.classList.toggle("hidden", S.restTab !== "tips");
  if (panelBuilding) panelBuilding.classList.toggle("hidden", S.restTab !== "building");
  $$("#rest-seg button").forEach((b) => b.classList.toggle("on", b.dataset.resttab === S.restTab));
  if (S.restTab === "building") { renderBuildingTips(); return; }
  if (S.restTab === "tips") { renderRestGeoBar(null); renderTips(); return; }

  const listEl = $("#rest-list");
  if (!listEl) return;
  const rests = S.state?.restrooms || (S.mode === "demo" && S.backend?.restrooms) || [];
  if (!rests.length && !S.state) {
    listEl.innerHTML = `<div class="rest-empty">화장실 정보를 불러오는 중…</div>`;
    return;
  }
  const all = sortedRestrooms();
  let list = all;
  if (S.restFilter === "verified") list = list.filter((r) => r.status === "verified");
  else if (S.restFilter === "pending") list = list.filter((r) => r.status === "pending");
  else if (S.restFilter === "change_pending") list = list.filter((r) => r.status === "change_pending");
  const res = applyRestRadius(list);
  renderRestGeoBar({ ...res, total: all.length });
  if (!res.near.length && !res.far.length) {
    listEl.innerHTML = `<div class="rest-empty">조건에 맞는 화장실이 없어요.<br>오른쪽 위 <b style="color:var(--blue)">+ 등록</b>으로 첫 화장실을 알려주세요.</div>`;
    return;
  }
  const nearHtml = res.near.map((r) => restCardHTML(r, true)).join("");
  listEl.innerHTML = `<div class="rest-near-list" id="rest-near-list">${nearHtml}</div>` + farBlockHTML(res.far, res.effective);
}
function refreshGpsNow() {
  if (!("geolocation" in navigator)) { toast("이 브라우저는 위치 기능을 지원하지 않아요.", "err"); return; }
  toast("📍 내 위치를 확인하는 중…");
  try {
    navigator.geolocation.getCurrentPosition(
      (pos) => { onGeoPos(pos); onMyPosChanged(true); toast("📍 내 위치로 새로고침했어요", "ok"); },
      (err) => onGeoErr(err),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 }
    );
  } catch (e) { onGeoErr(e); }
  ensureGeoWatch(true);
}
function setRestRadius(key) {
  if (!REST_RADIUS_OPTS.some((o) => o.key === key)) key = "1km";
  S.restRadius = key;
  try { localStorage.setItem(LS.restRadius, key); } catch (e) { /* ignore */ }
  if (S.screen === "restroom") renderRestrooms();
  if (S.screen === "map") renderMapOverlays();
  toast(`📍 반경 필터: ${radiusLabel(key)}`);
}
function toggleMapNearRest() {
  S.mapRestNear = !S.mapRestNear;
  renderMapFabs();
  renderMapOverlays();
  toast(S.mapRestNear ? "🚻 지도에 내 주변 화장실만 표시해요" : "🚻 지도에 전체 화장실을 표시해요");
}
let _restGeoRenderAt = 0;
/* GPS가 갱신될 때마다(운행 중 1초~수초 간격) 화장실·건물 팁 거리와 순서를 즉시 재정렬 */
function onMyPosChanged(force = false) {
  const now = Date.now();
  if (!force && now - _restGeoRenderAt < 350) return;
  _restGeoRenderAt = now;
  if (S.screen === "restroom") renderRestrooms();
  if (S.screen === "map" && S.mapRestNear) renderMapOverlays();
}
/* 지도 화면 빠른 보기: '내 주변 화장실' 토글 시트 */
function openNearRestSheet() {
  const res = applyRestRadius(sortedRestrooms());
  const a = res.anchor;
  const eff = radiusLabel(res.effective);
  const rows = res.near.slice(0, 8).map((r) => `
    <button class="near-rest-row" type="button" data-action="near-rest-focus" data-id="${esc(r.id)}" data-lat="${r.lat}" data-lng="${r.lng}">
      <span class="nr-ico">🚻</span>
      <span class="nr-main"><b>${esc(r.name)}</b><small>${esc(CATEGORY_LABEL[r.category] || r.category)} · ${r._distKm != null ? fmtDistM(r._distKm) : "거리 정보 없음"} · ${esc(STATUS_LABEL[r.status] || r.status)}</small></span>
      <span class="nr-go">지도 →</span>
    </button>`).join("");
  openSheet({
    title: "🚻 내 주변 화장실",
    desc: "내 GPS 위치 기준으로 가까운 화장실을 먼저 보여줘요. 1km 안에 없으면 3km → 전체로 자동 확장해요.",
    body: `
      <div class="near-rest-sheet" id="near-rest-sheet">
        <div class="geo-status">
          <div class="geo-ico">📍</div>
          <div class="geo-txt"><div class="geo-main" id="near-rest-gps">${a ? `${a.live ? "내 GPS" : "최근 GPS"} ${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}` : "GPS 위치 없음"}</div>
            <div class="geo-sub">${a ? `±${Math.round(a.accuracy || 0)}m · ${fmtAgo(a.at)} 갱신` : "아래 새로고침을 눌러 내 위치를 확인하세요"}</div></div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="gps-refresh" id="near-rest-gps-refresh">🔄 새로고침</button>
        </div>
        <div class="filter-row geo-radius" id="near-rest-radius">
          ${REST_RADIUS_OPTS.map((o) => `<button class="chip ${res.requested === o.key ? "on" : ""}" type="button" data-action="rest-radius-sheet" data-r="${o.key}">${o.label}</button>`).join("")}
        </div>
        <div class="geo-note ${res.expanded ? "expanded" : ""}" id="near-rest-note">${res.expanded ? '<span class="badge yellow">자동 확장</span> ' : ""}${radiusNoteHTML({ ...res, total: res.total })}</div>
        <label class="check-row">
          <input type="checkbox" id="near-rest-map-toggle" ${S.mapRestNear ? "checked" : ""}>
          <span class="cr-txt">지도에 내 주변 화장실만 표시<small>${eff} 안 ${res.count}곳만 지도에 보여요</small></span>
        </label>
        <div class="near-rest-list">${rows || `<div class="rest-empty">표시할 화장실이 없어요.</div>`}</div>
        <button class="btn btn-primary btn-block" type="button" id="near-rest-all">전체 화장실 목록 보기</button>
      </div>`,
    onMount(el, close) {
      const tg = el.querySelector("#near-rest-map-toggle");
      if (tg) tg.addEventListener("change", () => { toggleMapNearRest(); });
      const allBtn = el.querySelector("#near-rest-all");
      if (allBtn) allBtn.addEventListener("click", () => { close(); S.restTab = "rooms"; switchScreen("restroom"); });
      el.querySelectorAll("[data-action='rest-radius-sheet']").forEach((b) => b.addEventListener("click", () => {
        setRestRadius(b.dataset.r);
        close();
        setTimeout(openNearRestSheet, 30);
      }));
      el.querySelectorAll("[data-action='near-rest-focus']").forEach((b) => b.addEventListener("click", () => {
        const lat = parseFloat(b.dataset.lat); const lng = parseFloat(b.dataset.lng);
        close();
        switchScreen("map");
        setTimeout(() => { mapView.invalidate(); renderMapOverlays(); if (!isNaN(lat) && !isNaN(lng)) mapView.focusAt(lat, lng, 17); }, 150);
      }));
      const rf = el.querySelector("#near-rest-gps-refresh");
      if (rf) rf.addEventListener("click", () => { refreshGpsNow(); setTimeout(() => { close(); openNearRestSheet(); }, 900); });
    },
  });
}

function renderTips() {
  const el = $("#tips-list");
  if (!el) return;
  el.innerHTML = TIPS.map((t) => `
    <div class="tip-card">
      <div class="tip-ico">${t.icon}</div>
      <div><div class="tip-title">${esc(t.title)}</div><div class="tip-body">${esc(t.body)}</div></div>
    </div>`).join("");
}

/* ════════════════════════ 가계부(수익기록) ════════════════════════ */
function bizViewKey() {
  const todayK = S.today?.date || bizKeyFor(Date.now(), bizCutoff());
  const off = S.bizOffset || 0;
  return off === 0 ? todayK : shiftDateKey(todayK, off);
}
function ledgerTotalsFor(key) {
  const cut = bizCutoff();
  const isDay = (e) => bizKeyFor(e.at, cut) === key;
  const deliveries = S.ledger.deliveries.filter(isDay);
  const expenses = S.ledger.expenses.filter(isDay);
  const missions = S.ledger.missions.filter(isDay);
  const deliverySum = deliveries.reduce((a, b) => a + (+b.price || 0), 0);
  const missionSum = missions.reduce((a, b) => a + (+b.amount || 0), 0);
  const expenseSum = expenses.reduce((a, b) => a + (+b.amount || 0), 0);
  return { deliveries, expenses, missions, deliverySum, missionSum, expenseSum, income: deliverySum + missionSum, net: deliverySum + missionSum - expenseSum };
}
function ledgerTodayTotals() { return ledgerTotalsFor(bizViewKey()); }

function paydayCardHTML(cut) {
  const sch = buildDepositSchedule(S.ledger.deliveries, cut, Date.now());
  if (!sch.groups.length) return `<div class="log-empty">배달을 기록하면 입금 예정일을 자동으로 계산해 보여줘요.<br>배민 +3영업일 · 쿠팡이츠·BRP·협력사는 수~화 정산 후 금요일 입금.</div>`;
  return sch.groups.map((g) => {
    const done = g.pendingCount === 0;
    return `<div class="pay-row ${g.overdue ? "overdue" : done ? "done" : ""}" data-pay-key="${g.dateKey}|${esc(g.app)}">
      <div class="pay-date">${esc(g.label)}<small>${esc((PAYDAY_RULES[g.rule] || {}).short || "")}</small></div>
      <div class="pay-main"><b>${esc(g.app)}</b> ${g.count}건 · ${fmtWon(g.total)}${g.overdue ? ' <span class="badge red">예정일 지남</span>' : done ? ' <span class="badge green">✓ 입금 완료</span>' : ' <span class="badge blue">예정</span>'}</div>
      <div class="pay-sub">입금 확인 ${g.doneCount}/${g.count}${g.pendingCount ? ` · 미확인 ${fmtWon(g.pendingTotal)}` : ""}</div>
      <button class="btn ${done ? "btn-ghost" : "btn-green"} btn-sm" type="button" data-action="deposit-group" data-key="${g.dateKey}" data-app="${esc(g.app)}" data-done="${done ? "1" : "0"}">${done ? "확인 취소" : "✓ 입금 확인"}</button>
    </div>`;
  }).join("") + (sch.overdueTotal ? `<div class="pay-warn">⚠️ 입금 예정일이 지났는데 아직 확인되지 않은 금액이 ${fmtWon(sch.overdueTotal)} 있어요.</div>` : `<div class="pay-foot">미확인 예정 ${fmtWon(sch.pendingTotal)} · 주말 제외(공휴일 미반영)</div>`);
}

function renderLedger() {
  const panelDrive = $("#drive-panel");
  const panelLedger = $("#ledger-panel");
  if (panelDrive) panelDrive.classList.toggle("hidden", S.driveTab !== "drive");
  if (panelLedger) panelLedger.classList.toggle("hidden", S.driveTab !== "ledger");
  $$("#drive-seg button").forEach((b) => b.classList.toggle("on", b.dataset.drivetab === S.driveTab));

  const key = bizViewKey();
  const off = S.bizOffset || 0;
  const cut = bizCutoff();
  const t = ledgerTotalsFor(key);
  const setT = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  setT("#lg-net", fmtInt(t.net));
  setT("#lg-income", fmtWon(t.income));
  setT("#lg-expense", fmtWon(t.expenseSum));
  setT("#lg-count", `${t.deliveries.length}건`);
  const avgPrice = t.deliveries.length ? Math.round(t.deliverySum / t.deliveries.length) : 0;
  const avgTravel = t.deliveries.length ? Math.round(t.deliveries.reduce((a, b) => a + (+b.travelMin || 0), 0) / t.deliveries.length) : 0;
  const avgWait = t.deliveries.length ? Math.round(t.deliveries.reduce((a, b) => a + (+b.waitMin || 0), 0) / t.deliveries.length) : 0;
  setT("#lg-avg-price", fmtWon(avgPrice));
  setT("#lg-avg-travel", `${avgTravel}분`);
  setT("#lg-avg-wait", `${avgWait}분`);
  setT("#lg-mission-count", `${t.missions.length}건 · ${fmtWon(t.missionSum)}`);

  // 영업일 날짜 이동 (오늘↔전날)
  const dayLabel = $("#biz-day-label");
  if (dayLabel) dayLabel.textContent = off === 0 ? `오늘 영업일 · ${bizDayShort(key)}` : `${off === -1 ? "전날" : `${Math.abs(off)}일 전`} 영업일 · ${bizDayShort(key)}`;
  const rangeEl = $("#biz-day-range");
  if (rangeEl) rangeEl.textContent = `${bizRangeLabel(key, cut)} · ${cut === 0 ? "자정" : `${String(cut).padStart(2, "0")}:00`} 기준`;
  const prevBtn = $("#biz-prev"); if (prevBtn) prevBtn.disabled = off <= -14;
  const nextBtn = $("#biz-next"); if (nextBtn) nextBtn.disabled = off >= 0;
  const dayTitle = $("#ledger-day-title"); if (dayTitle) dayTitle.textContent = off === 0 ? "오늘 내역" : `${bizDayShort(key)} 내역`;
  const payEl = $("#lg-payday"); if (payEl) payEl.innerHTML = paydayCardHTML(cut);

  const items = [
    ...t.deliveries.map((d) => {
      const p = paydayFor(d.app, d.at, cut);
      return {
        kind: "delivery", at: d.at, title: `${d.app || "배달"}${d.auto ? " · 자동" : ""} ${fmtWon(d.price)}`,
        sub: `이동 ${d.travelMin || 0}분 · 조리대기 ${d.waitMin || 0}분${d.memo ? " · " + d.memo : ""}`,
        amount: +d.price || 0, sign: "+", id: d.id, deposited: !!d.deposited, payLabel: p.label, payRule: p.rule,
      };
    }),
    ...t.missions.map((m) => ({ kind: "mission", at: m.at, title: `미션 · ${m.name}`, sub: "미션 캐치 보너스", amount: +m.amount || 0, sign: "+", id: m.id })),
    ...t.expenses.map((x) => ({ kind: "expense", at: x.at, title: `${x.category} · ${x.memo || "지출"}`, sub: "지출", amount: +x.amount || 0, sign: "-", id: x.id })),
  ].sort((a, b) => b.at - a.at);

  const listEl = $("#ledger-list");
  if (listEl) {
    if (!items.length) listEl.innerHTML = `<div class="rest-empty">${off === 0 ? "오늘" : bizDayShort(key)} 기록이 없어요. <b style="color:var(--blue)">+ 배달 기록</b>으로 첫 건을 남겨보세요.</div>`;
    else listEl.innerHTML = items.map((it) => {
      const ico = it.kind === "delivery" ? "배달" : it.kind === "mission" ? "미션" : "지출";
      const cls = it.kind === "delivery" ? "income" : it.kind === "mission" ? "mission" : "expense";
      const depLine = it.kind === "delivery" ? `
        <div class="entry-paid ${it.deposited ? "done" : ""}">${it.payRule === "manual" ? "💰 입금일 직접 확인" : `${it.deposited ? "✓ 입금 확인됨" : `💰 입금 예정 ${esc(it.payLabel)}`}`}
          ${it.payRule === "manual" ? "" : `<button class="mini-act" type="button" data-action="toggle-deposit" data-id="${it.id}">${it.deposited ? "취소" : "입금 확인"}</button>`}
        </div>` : "";
      return `<div class="entry-item" data-entry-kind="${it.kind}" data-entry-id="${it.id}">
        <div class="entry-ico ${cls}">${ico}</div>
        <div class="entry-main">
          <div class="entry-title">${esc(it.title)}</div>
          <div class="entry-sub">${esc(it.sub)} · ${fmtTime(it.at)}</div>
          ${depLine}
        </div>
        <div class="entry-amount ${it.sign === "+" ? "plus" : "minus"}">${it.sign}${fmtInt(it.amount)}원</div>
        <button class="entry-del" type="button" data-action="del-entry" data-kind="${it.kind}" data-id="${it.id}" aria-label="삭제">✕</button>
      </div>`;
    }).join("");
  }
  const mEl = $("#mission-list");
  if (mEl) {
    if (!t.missions.length) mEl.innerHTML = `<div class="log-empty">미션을 잡으면 여기에 기록돼요.</div>`;
    else mEl.innerHTML = t.missions.map((m) => `
      <div class="log-item">
        <span class="online-dot" style="background:var(--yellow)"></span>
        <span class="lname">${esc(m.name)}</span>
        <span>+${fmtInt(m.amount)}원</span>
        <span class="lt">${fmtTime(m.at)}</span>
      </div>`).join("");
  }
  const hub = $("#hub-today");
  if (hub) renderHubToday();
}

/* ════════════════════════ 화장실 시트들 ════════════════════════ */
function openRestroomForm() {
  const startPos = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  let miniMap = null;
  const catOpts = REST_CATEGORIES.map((c) => `<option value="${c.value}">${esc(c.label)}</option>`).join("");
  const srcOpts = SOURCE_TYPES.map((c) => `<option value="${c.value}">${esc(c.label)}</option>`).join("");
  openSheet({
    title: "화장실 등록",
    desc: "누구나 출입할 수 있는 <b style='color:var(--text)'>상가·공용 화장실</b>만 등록하세요. 등록 후 다른 라이더 1명이 ‘이 번호가 맞다’고 확인하면 인증 완료가 돼요.",
    body: `
      <div class="field">
        <label for="rf-name">업장·건물 이름 <span class="req">*</span></label>
        <input type="text" id="rf-name" maxlength="60" placeholder="예: 가락시장역 3번 출구 상가 2층">
      </div>
      <div class="field-row">
        <div class="field">
          <label for="rf-category">화장실 종류 <span class="req">*</span></label>
          <select id="rf-category">${catOpts}</select>
        </div>
        <div class="field">
          <label for="rf-floor">위치 설명</label>
          <input type="text" id="rf-floor" maxlength="60" placeholder="예: 2층 계단 옆">
        </div>
      </div>
      <div class="field">
        <label for="rf-source-place">안내받은 업장(가게) 이름 <span class="req">*</span></label>
        <input type="text" id="rf-source-place" maxlength="40" placeholder="예: 가락시장역 약국">
        <div class="hint">‘어느 업장에서 안내한 화장실인지’를 남겨요. 영수증·안내문·직원 안내 등 출처가 확인돼야 해요.</div>
      </div>
      <div class="field-row">
        <div class="field">
          <label for="rf-source-type">출처 유형 <span class="req">*</span></label>
          <select id="rf-source-type">${srcOpts}</select>
        </div>
        <div class="field">
          <label for="rf-password">비밀번호 <span class="req">*</span></label>
          <input type="text" id="rf-password" maxlength="12" placeholder="예: 1234* 또는 열림" autocapitalize="off">
        </div>
      </div>
      <div class="field">
        <label for="rf-note">이용 팁 (선택)</label>
        <input type="text" id="rf-note" maxlength="80" placeholder="예: 영수증 보여주고 이용">
      </div>
      <div class="field">
        <label>지도에서 위치 선택 <span class="req">*</span></label>
        <div class="mini-map" id="rf-map"></div>
        <div class="mini-map-note">지도를 눌러 위치를 옮길 수 있어요. 기본값은 지금 내 위치(또는 지도 중심)예요.</div>
      </div>
      <label class="check-row">
        <input type="checkbox" id="rf-source-check">
        <span class="cr-txt">위 업장에서 안내받은 화장실이고, <b>영수증·안내문·직원 안내 등 출처를 확인</b>했어요.<small>허위·추측 정보는 등록하지 않아요.</small></span>
      </label>
      <label class="check-row">
        <input type="checkbox" id="rf-public-check">
        <span class="cr-txt"><b>누구나 출입 가능한 상가·공용 화장실</b>이며, 주거 공간(아파트·주택 등)이나 출입금지 구역이 아니에요.</span>
      </label>
      <div class="form-error hidden" id="rf-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="rf-submit">등록하기 (다른 라이더 확인 대기)</button>
      <p class="form-note">점주·관리자 요청이 있으면 즉시 숨김 처리돼요. 비밀번호는 다른 라이더 1명이 확인해야 ‘인증 완료’ 배지가 붙어요.</p>`,
    onMount(el, close) {
      miniMap = createMiniMap("rf-map", { lat: startPos.lat, lng: startPos.lng });
      const nameInput = el.querySelector("#rf-name");
      const errBox = el.querySelector("#rf-err");
      el.addEventListener("input", () => errBox.classList.add("hidden"));
      el.addEventListener("change", () => errBox.classList.add("hidden"));
      nameInput.addEventListener("input", () => {
        const text = `${nameInput.value} ${el.querySelector("#rf-source-place").value}`.toLowerCase();
        const hit = RESIDENCE_BLOCKLIST.find((w) => text.includes(w));
        if (hit) { errBox.textContent = `‘${hit}’ — 주거 공간·출입금지 구역으로 보이는 장소는 등록할 수 없어요.`; errBox.classList.remove("hidden"); }
        else errBox.classList.add("hidden");
      });
      el.querySelector("#rf-submit").addEventListener("click", async () => {
        const pos = miniMap.getPos();
        const data = {
          name: el.querySelector("#rf-name").value.trim(),
          category: el.querySelector("#rf-category").value,
          floor: el.querySelector("#rf-floor").value.trim(),
          sourcePlace: el.querySelector("#rf-source-place").value.trim(),
          sourceType: el.querySelector("#rf-source-type").value,
          password: el.querySelector("#rf-password").value.trim(),
          accessNote: el.querySelector("#rf-note").value.trim(),
          lat: pos.lat, lng: pos.lng,
          sourceConfirmed: el.querySelector("#rf-source-check").checked,
          publicConfirmed: el.querySelector("#rf-public-check").checked,
        };
        const errors = validateRestroom(data);
        if (errors.length) {
          errBox.innerHTML = errors.map((x) => `• ${esc(x)}`).join("<br>");
          errBox.classList.remove("hidden");
          errBox.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        try {
          const res = await S.backend.addRestroom(data, currentActor());
          close();
          if (miniMap) miniMap.destroy();
          toast("등록 완료! 다른 라이더 1명이 확인하면 ‘인증 완료’가 돼요.", "ok");
          if (res && res.restroom) { S.restHighlight = res.restroom.id; S.restFilter = "all"; }
          await refreshState();
          S.restTab = "rooms";
          switchScreen("restroom");
          $$("#rest-filter .chip").forEach((c) => c.classList.toggle("on", c.dataset.filter === S.restFilter));
        } catch (e) { errBox.textContent = e.message; errBox.classList.remove("hidden"); }
      });
    },
  });
}

function findRestroom(id) { return (S.state?.restrooms || []).find((x) => x.id === id) || null; }

function openVerifyConfirm(id) {
  const r = findRestroom(id);
  if (!r) return;
  openConfirm({
    title: "이 번호가 맞나요?",
    message: `<b>${esc(r.name)}</b>의 비밀번호가 <b style="color:var(--blue);font-size:18px;letter-spacing:.08em">${esc(r.password)}</b>가 맞는지 확인해 주세요.<br><br>맞다고 확인하면 <b>2인 교차 인증 완료</b> 배지가 붙어요.`,
    confirmText: "네, 맞아요 — 인증 완료",
    onConfirm: async () => {
      try { await S.backend.verifyRestroom(id, currentActor()); toast("✓ 인증 완료 — 2인 교차 인증이 끝났어요", "ok"); await refreshState(); }
      catch (e) { toast(e.message, "err"); }
    },
  });
}

function openChangeRequestForm(id) {
  const r = findRestroom(id);
  if (!r) return;
  openSheet({
    title: "비밀번호가 바뀌었나요?",
    body: `
      <p class="sheet-desc"><b>${esc(r.name)}</b>의 새 비밀번호를 알려주세요. 다른 라이더 1명이 ‘바뀐 번호가 맞다’고 확인하면 업데이트되고 재인증돼요.</p>
      <div class="field"><label for="ch-pw">바뀐 비밀번호 <span class="req">*</span></label><input type="text" id="ch-pw" maxlength="12" placeholder="예: 5678*"></div>
      <div class="field"><label for="ch-note">메모 (선택)</label><input type="text" id="ch-note" maxlength="80" placeholder="예: 오늘 새 번호로 바뀜"></div>
      <div class="form-error hidden" id="ch-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="ch-submit">변경 요청 보내기</button>`,
    onMount(el, close) {
      el.querySelector("#ch-submit").addEventListener("click", async () => {
        const newPw = el.querySelector("#ch-pw").value.trim();
        const note = el.querySelector("#ch-note").value.trim();
        const err = el.querySelector("#ch-err");
        if (newPw.length < 2) { err.textContent = "바뀐 비밀번호를 입력해주세요."; err.classList.remove("hidden"); return; }
        try {
          await S.backend.requestChange(id, newPw, note, currentActor());
          close();
          toast("변경 요청을 올렸어요 — 다른 라이더 1명이 확인하면 바뀐 번호로 업데이트돼요.", "ok");
          await refreshState();
        } catch (e) { err.textContent = e.message; err.classList.remove("hidden"); }
      });
    },
  });
}

function openConfirmChange(id) {
  const r = findRestroom(id);
  if (!r) return;
  openConfirm({
    title: "바뀐 번호 확인",
    message: `<b>${esc(r.name)}</b>의 바뀐 번호로 <b style="color:var(--blue);font-size:18px;letter-spacing:.08em">${esc(r.changePw)}</b>가 요청됐어요.<br><br>현장에서 확인한 번호가 이것과 같다면 확인을 눌러주세요. 번호가 업데이트되고 <b>재인증</b>돼요.`,
    confirmText: "맞아요 — 바뀐 번호로 업데이트",
    onConfirm: async () => {
      try { await S.backend.confirmChange(id, currentActor()); toast("✓ 바뀐 번호로 업데이트하고 재인증했어요", "ok"); await refreshState(); }
      catch (e) { toast(e.message, "err"); }
    },
  });
}

function openReportForm(id) {
  const r = findRestroom(id);
  if (!r) return;
  const opts = REPORT_REASONS.map((x, i) => `
    <label class="check-row" style="margin-bottom:8px">
      <input type="radio" name="rp-reason" value="${x.value}" ${i === 0 ? "checked" : ""}>
      <span class="cr-txt">${esc(x.label)}</span>
    </label>`).join("");
  openSheet({
    title: "신고 · 즉시 숨김",
    desc: `<b>${esc(r.name)}</b>을(를) 신고하면 <b style='color:var(--red)'>모든 라이더에게 즉시 숨김</b> 처리돼요. 점주·관리자 요청, 주거지·출입금지 구역, 틀린 번호일 때 사용하세요.`,
    body: `
      ${opts}
      <div class="field"><label for="rp-note">상세 내용 (선택)</label><input type="text" id="rp-note" maxlength="100" placeholder="예: 점주가 사용을 원하지 않는다고 함"></div>
      <div class="btn-row">
        <button class="btn btn-ghost" type="button" data-close>취소</button>
        <button class="btn btn-danger" type="button" id="rp-submit">신고하고 즉시 숨김</button>
      </div>`,
    onMount(el, close) {
      el.querySelector("#rp-submit").addEventListener("click", async () => {
        const reason = el.querySelector('input[name="rp-reason"]:checked')?.value || "other";
        const note = el.querySelector("#rp-note").value.trim();
        try {
          await S.backend.reportRestroom(id, reason, note, currentActor());
          close();
          toast(`신고 접수 — 즉시 숨김 처리됐어요 (${REPORT_LABEL[reason] || "기타"})`, "ok");
          await refreshState();
        } catch (e) { toast(e.message, "err"); }
      });
    },
  });
}

/* ════════════════════════ 가계부 입력 시트 ════════════════════════ */
function openDeliveryForm() {
  openSheet({
    title: "배달 기록",
    body: `
      <div class="field-row">
        <div class="field"><label for="dl-app">배달앱</label><select id="dl-app"><option>배민</option><option>쿠팡이츠</option><option>BRP</option><option>협력사</option><option>요기요</option><option>기타</option></select></div>
        <div class="field"><label for="dl-price">단가(원) <span class="req">*</span></label><input type="number" id="dl-price" inputmode="numeric" placeholder="4500" min="0"></div>
      </div>
      <div class="field-row">
        <div class="field"><label for="dl-travel">이동시간(분)</label><input type="number" id="dl-travel" inputmode="numeric" placeholder="18" min="0"></div>
        <div class="field"><label for="dl-wait">조리대기(분)</label><input type="number" id="dl-wait" inputmode="numeric" placeholder="6" min="0"></div>
      </div>
      <div class="field"><label for="dl-memo">메모 (선택)</label><input type="text" id="dl-memo" maxlength="40" placeholder="예: 오금동 원룸"></div>
      <div class="form-error hidden" id="dl-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="dl-submit">기록하기</button>`,
    onMount(el, close) {
      el.querySelector("#dl-submit").addEventListener("click", () => {
        const price = Number(el.querySelector("#dl-price").value);
        const err = el.querySelector("#dl-err");
        if (!(price > 0)) { err.textContent = "단가를 입력해주세요."; err.classList.remove("hidden"); return; }
        S.ledger.deliveries.unshift({
          id: uid("d"), at: Date.now(), app: el.querySelector("#dl-app").value, price,
          travelMin: Number(el.querySelector("#dl-travel").value) || 0,
          waitMin: Number(el.querySelector("#dl-wait").value) || 0,
          memo: el.querySelector("#dl-memo").value.trim(),
        });
        saveLedger(); close(); renderLedger(); toast("배달 기록을 저장했어요", "ok");
      });
    },
  });
}
function openExpenseForm() {
  openSheet({
    title: "지출 기록",
    body: `
      <div class="field-row">
        <div class="field"><label for="ex-cat">항목</label><select id="ex-cat"><option>유류</option><option>정비</option><option>식대</option><option>주차</option><option>통신</option><option>기타</option></select></div>
        <div class="field"><label for="ex-amount">금액(원) <span class="req">*</span></label><input type="number" id="ex-amount" inputmode="numeric" placeholder="12000" min="0"></div>
      </div>
      <div class="field"><label for="ex-memo">메모 (선택)</label><input type="text" id="ex-memo" maxlength="40" placeholder="예: 주유"></div>
      <div class="form-error hidden" id="ex-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="ex-submit">기록하기</button>`,
    onMount(el, close) {
      el.querySelector("#ex-submit").addEventListener("click", () => {
        const amount = Number(el.querySelector("#ex-amount").value);
        const err = el.querySelector("#ex-err");
        if (!(amount > 0)) { err.textContent = "금액을 입력해주세요."; err.classList.remove("hidden"); return; }
        S.ledger.expenses.unshift({ id: uid("x"), at: Date.now(), category: el.querySelector("#ex-cat").value, amount, memo: el.querySelector("#ex-memo").value.trim() });
        saveLedger(); close(); renderLedger(); toast("지출을 저장했어요", "ok");
      });
    },
  });
}
function openMissionForm() {
  openSheet({
    title: "미션 캐치 기록",
    desc: "배달앱에서 성공한 미션(예: 저녁 피크 3건 완료)과 보너스를 기록해요.",
    body: `
      <div class="field"><label for="ms-name">미션 이름 <span class="req">*</span></label><input type="text" id="ms-name" maxlength="40" placeholder="예: 저녁 피크 3건 완료"></div>
      <div class="field"><label for="ms-amount">보너스(원)</label><input type="number" id="ms-amount" inputmode="numeric" placeholder="3000" min="0"></div>
      <div class="form-error hidden" id="ms-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="ms-submit">기록하기</button>`,
    onMount(el, close) {
      el.querySelector("#ms-submit").addEventListener("click", () => {
        const name = el.querySelector("#ms-name").value.trim();
        const amount = Number(el.querySelector("#ms-amount").value) || 0;
        const err = el.querySelector("#ms-err");
        if (!name) { err.textContent = "미션 이름을 입력해주세요."; err.classList.remove("hidden"); return; }
        S.ledger.missions.unshift({ id: uid("m"), at: Date.now(), name, amount });
        saveLedger(); close(); renderLedger(); toast("미션 캐치를 기록했어요", "ok");
      });
    },
  });
}
function exportLedgerCSV() {
  const rows = [["날짜", "종류", "내용", "금액(원)", "이동(분)", "조리대기(분)"]];
  const fmtDate = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${fmtTime(t)}`; };
  [...S.ledger.deliveries].sort((a, b) => a.at - b.at).forEach((d) => rows.push([fmtDate(d.at), "배달", `${d.app} ${d.memo || ""}`.trim(), d.price, d.travelMin || 0, d.waitMin || 0]));
  [...S.ledger.missions].sort((a, b) => a.at - b.at).forEach((m) => rows.push([fmtDate(m.at), "미션", m.name, m.amount, "", ""]));
  [...S.ledger.expenses].sort((a, b) => a.at - b.at).forEach((x) => rows.push([fmtDate(x.at), "지출", `${x.category} ${x.memo || ""}`.trim(), -x.amount, "", ""]));
  const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `맥시멈라이더_가계부_${todayKey()}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast("가계부 CSV를 내려받았어요", "ok");
}

/* ════════════════════════ 설정 ════════════════════════ */
function toggleTheme() {
  S.settings.theme = S.settings.theme === "dark" ? "light" : "dark";
  saveJSON(LS.settings, S.settings);
  applyTheme(S.settings.theme);
  renderHeader();
  toast(S.settings.theme === "dark" ? "야간 모드로 바꿨어요 🌙" : "라이트 모드로 바꿨어요 ☀️");
}

function openSettings() {
  const forceDemo = localStorage.getItem("rider_force_demo_v2") === "1";
  const demoActorOpts = S.mode === "demo"
    ? `<div class="field">
        <label for="st-actor">데모: 다른 라이더로 행동해 보기</label>
        <select id="st-actor">
          <option value="">나 (${esc(S.profile.name)})</option>
          ${SIM_RIDERS.map((r) => `<option value="${r.id}" ${S.demoActorId === r.id ? "selected" : ""}>${esc(r.name)} (${esc(r.bike)})</option>`).join("")}
        </select>
        <div class="hint">한 대의 휴대폰에서 ‘2인 교차 인증’을 연습해 볼 수 있어요.</div>
      </div>` : "";

  openSheet({
    title: "설정",
    body: `
      <div class="field"><label for="st-name">라이더 이름</label><input type="text" id="st-name" maxlength="12" value="${esc(S.profile.name)}"></div>
      <div class="field"><label for="st-bike">바이크</label><input type="text" id="st-bike" maxlength="20" value="${esc(S.profile.bike || "")}" placeholder="예: PCX 125"></div>
      <button class="btn btn-ghost btn-sm" type="button" id="st-save-profile" style="margin-bottom:14px">프로필 저장</button>

      <div class="card tight flat" style="margin-bottom:12px">
        <div class="card-head" style="margin-bottom:6px"><h3>화면 · 소리</h3></div>
        <label class="check-row" style="margin-bottom:6px">
          <input type="checkbox" id="st-theme" ${S.settings.theme === "dark" ? "checked" : ""}>
          <span class="cr-txt">야간 모드 (다크 테마)<small>밤 운행 때 눈부심을 줄여요</small></span>
        </label>
        <label class="check-row" style="margin-bottom:0">
          <input type="checkbox" id="st-autoplay" ${S.settings.autoPlay ? "checked" : ""}>
          <span class="cr-txt">무전 음성 자동 재생<small>친구가 보낸 무전 음성을 받자마자 재생해요</small></span>
        </label>
      </div>

      <div class="card tight flat" style="margin-bottom:12px">
        <div class="card-head" style="margin-bottom:6px"><h3>영업일 기준 · 가계부</h3></div>
        <div class="field" style="margin-bottom:0">
          <label for="st-cutoff">하루 영업일 시작 시각</label>
          <select id="st-cutoff">
            ${BIZ_CUTOFFS.map((c) => `<option value="${c}" ${bizCutoff() === c ? "selected" : ""}>${c === 0 ? "00:00 (자정 마감)" : `${String(c).padStart(2, "0")}:00 시작 (${String(c - 1).padStart(2, "0")}:59 마감)`}</option>`).join("")}
          </select>
          <div class="hint">기본 06:00 — 05:59까지의 배달·수익은 전날 영업일로 묶여요. 수익기록 탭의 ◀ 전날 / 오늘 ▶ 버튼으로 정산 대조를 해요.</div>
        </div>
      </div>

      ${demoActorOpts}

      <div class="card tight flat" style="margin-bottom:12px">
        <div class="card-head" style="margin-bottom:4px"><h3>실시간 연결</h3><span class="badge ${S.mode === "relay" ? "mint" : "orange"}">${S.mode === "relay" ? `연결 ${S.backend?.status?.open || 0}/${S.backend?.status?.total || 4}` : "데모 모드"}</span></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.6">${S.mode === "relay"
          ? "공용 Nostr 릴레이(WSS 443)로 방 단위 실시간 중계를 해요. 메시지는 방 코드로 암호화되고, 회원가입·유료 서버·광고가 없어요."
          : "오프라인 데모 모드예요. 가상 라이더 3명이 움직이며 기능을 시연합니다."}</div>
      </div>

      <label class="check-row" style="margin-bottom:10px">
        <input type="checkbox" id="st-demo" ${forceDemo ? "checked" : ""}>
        <span class="cr-txt">오프라인 데모 모드로 보기<small>체크하면 저장 후 앱이 새로고침돼요</small></span>
      </label>
      <div class="btn-row" style="margin-bottom:14px">
        ${S.mode === "demo" ? `<button class="btn btn-danger btn-sm" type="button" id="st-reset-demo">데모 데이터 초기화</button>` : ""}
      </div>

      <div class="card tight flat">
        <div class="card-head" style="margin-bottom:4px"><h3>앱 정보</h3><span class="sub">v${APP_VERSION}</span></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.6">
          · <b style="color:var(--text)">MAXIMUM MOBILITY · 맥시멈 모빌리티 공식 라이더 앱</b><br>
          · v3.0 풀옵션: 자동 가계부(알림 읽기) · 플로팅 상태창 · 영업일 06:00 · 입금 예정일 · 친구 비교 · 내기·미니게임 · 밥 약속 · 1초 SOS · 정비 주기 · 증거 타임라인·사진 워터마크 · 기상 알림·쉼터 · 주행/도보/대기 센서 구분<br>
          · <b style="color:var(--text)">v3.1 추가</b>: GPS 반경(1km/3km/전체·자동 확장) 내 주변 화장실·건물 팁 실시간 재정렬 · 1:1 실시간 양방향 음성 통화(WebRTC·벨/받기/거절/음소거/스피커/플로팅 바) · 그룹 음성방 1탭 입장/퇴장<br>
          · <b style="color:var(--text)">v4.0 최종판</b>: MAXIMUM MOBILITY 공식 블랙(#0F1114)+골드(#E5B935) 톤앤매너 · 공식 육각형 크레스트 · 공식 배포(github.io, Netlify 배지 없음) · 구글 플레이스토어 출시 준비(개인정보처리방침·데이터 보안)<br>
          · <a href="./privacy.html" style="color:var(--blue);font-weight:800">📄 개인정보처리방침</a> — 위치·마이크·알림 접근·사진 저장 권한 고지 및 데이터 보안 안내<br>
          · 알림 읽기는 <b>순수 알림 읽기만</b> 하며 대리 클릭·화면 제어(접근성) 권한은 쓰지 않아요.<br>
          · 전 기능 100% 무료 — 광고·결제·구독 잠금 없음<br>
          · 주행 분석·센서 구분은 휴대폰 안에서만 계산되고, 위치는 같은 방 라이더에게만 표시돼요.<br>
          · 화장실 번호는 상가·공용만 등록되며 주거·출입금지 구역은 차단돼요. 단속카메라·쉼터·식당은 시범 데이터예요.
        </div>
      </div>`,
    onMount(el, close) {
      el.querySelector("#st-cutoff").addEventListener("change", (e) => {
        S.settings.bizCutoff = BIZ_CUTOFFS.includes(+e.target.value) ? +e.target.value : 6;
        saveJSON(LS.settings, S.settings);
        const key = bizKeyFor(Date.now(), S.settings.bizCutoff);
        if (key !== S.today.date) rolloverToday(key);
        S.bizOffset = 0;
        toast(`🗓️ 영업일 시작 시각을 ${S.settings.bizCutoff === 0 ? "00:00" : String(S.settings.bizCutoff).padStart(2, "0") + ":00"}로 바꿨어요`, "ok");
        renderLedger(); renderHub(); renderMapOverlays();
      });
      el.querySelector("#st-save-profile").addEventListener("click", () => {
        const name = el.querySelector("#st-name").value.trim();
        if (!name) { toast("이름을 입력해주세요.", "err"); return; }
        S.profile.name = name.slice(0, 12);
        S.profile.bike = el.querySelector("#st-bike").value.trim().slice(0, 20);
        saveJSON(LS.profile, S.profile);
        pushPresenceNow();
        renderAll();
        toast("프로필을 저장했어요", "ok");
      });
      el.querySelector("#st-theme").addEventListener("change", (e) => {
        S.settings.theme = e.target.checked ? "dark" : "light";
        saveJSON(LS.settings, S.settings);
        applyTheme(S.settings.theme);
        renderHeader();
      });
      el.querySelector("#st-autoplay").addEventListener("change", (e) => {
        S.settings.autoPlay = e.target.checked;
        saveJSON(LS.settings, S.settings);
        toast(S.settings.autoPlay ? "무전 음성 자동 재생을 켰어요" : "무전 음성 자동 재생을 껐어요");
      });
      el.querySelector("#st-demo").addEventListener("change", (e) => {
        if (e.target.checked) localStorage.setItem("rider_force_demo_v2", "1");
        else localStorage.removeItem("rider_force_demo_v2");
        toast("저장했어요 — 다시 시작합니다", "ok");
        setTimeout(() => location.reload(), 400);
      });
      const actorSel = el.querySelector("#st-actor");
      if (actorSel) actorSel.addEventListener("change", () => {
        S.demoActorId = actorSel.value || null;
        if (S.demoActorId) localStorage.setItem(LS.actor, S.demoActorId); else localStorage.removeItem(LS.actor);
        toast(S.demoActorId ? `${currentActor().name}(으)로 행동해요` : "내 이름으로 돌아왔어요");
        close();
        renderLive();
      });
      const resetBtn = el.querySelector("#st-reset-demo");
      if (resetBtn) resetBtn.addEventListener("click", () => {
        openConfirm({
          title: "데모 데이터 초기화",
          message: "데모 모드에서 등록·확인한 화장실 기록이 처음 샘플 상태로 돌아가요.",
          confirmText: "초기화", danger: true,
          onConfirm() { localStorage.removeItem("rider_demo_db_v1"); localStorage.removeItem("rider_restrooms_v2"); location.reload(); },
        });
      });
    },
  });
}

/* ════════════════════════ 이벤트 바인딩 ════════════════════════ */
function bindStatic() {
  // 탭바
  $$(".tab-btn").forEach((b) => b.addEventListener("click", () => switchScreen(b.dataset.screen)));
  $("#btn-settings").addEventListener("click", openSettings);
  $("#btn-theme").addEventListener("click", toggleTheme);
  bindDriveToggle();
  $("#alert-banner-close").addEventListener("click", hideAlertBanner);
  const sosFab = $("#fab-sos"); if (sosFab) sosFab.addEventListener("click", openSosSheet);
  const sosBannerBtn = $("#sos-banner-map"); if (sosBannerBtn) sosBannerBtn.addEventListener("click", onSosBannerAction);
  const sosBannerClose = $("#sos-banner-close"); if (sosBannerClose) sosBannerClose.addEventListener("click", hideSosBanner);
  const tipAdd = $("#btn-tip-add"); if (tipAdd) tipAdd.addEventListener("click", () => openTipForm());
  const chatFun = $("#btn-chat-fun"); if (chatFun) chatFun.addEventListener("click", openFunMenu);
  const hubNoti = $("#hub-noti-btn"); if (hubNoti) hubNoti.addEventListener("click", () => openNativePermSheet("noti"));
  const hubOverlay = $("#hub-overlay-btn"); if (hubOverlay) hubOverlay.addEventListener("click", openOverlaySheet);
  const hubSensor = $("#hub-sensor-btn"); if (hubSensor) hubSensor.addEventListener("click", openSensorSheet);
  const hubSettings = $("#hub-settings-btn"); if (hubSettings) hubSettings.addEventListener("click", openSettings);

  // 지도 빈 상태 / FAB
  $("#btn-room-create").addEventListener("click", openCreateRoom);
  $("#btn-room-join").addEventListener("click", () => openJoinRoom());
  $("#fab-me").addEventListener("click", () => {
    if (S.myPos) { switchScreen("map"); mapView.focusMe(S.myPos.lat, S.myPos.lng); }
    else if (!S.driving) toast("상단 ‘운행 종료’ 버튼을 눌러 운행을 시작하면 내 위치가 표시돼요");
    else toast("위치를 찾는 중이에요…");
  });
  $("#fab-geo").addEventListener("click", openGeofenceList);
  $("#fab-rest").addEventListener("click", openNearRestSheet);
  $("#fab-cam").addEventListener("click", () => {
    S.settings.showCameras = !S.settings.showCameras;
    saveJSON(LS.settings, S.settings);
    renderMapFabs();
    renderMapOverlays();
    toast(S.settings.showCameras ? "📷 단속카메라 표시를 켰어요" : "단속카메라 표시를 껐어요");
  });
  // v3.1: 그룹 음성방 1탭 입장/퇴장 토글 (참여 중이면 바로 나가기)
  $("#fab-voice").addEventListener("click", () => {
    if (S.backend?.voice?.in) leaveVoiceRoom();
    else joinVoiceRoom();
  });

  // 채팅 화면
  const chatCall = $("#btn-chat-call"); if (chatCall) chatCall.addEventListener("click", openChatCallPicker);
  $("#btn-room-list").addEventListener("click", openRoomList);
  $("#btn-chat-invite").addEventListener("click", openInviteSheet);
  $("#btn-chat-create").addEventListener("click", openCreateRoom);
  $("#btn-chat-join").addEventListener("click", () => openJoinRoom());
  $("#btn-pin-share").addEventListener("click", openPinShareSheet);
  const sendChat = async () => {
    const input = $("#chat-input");
    const text = input.value.trim();
    if (!text) return;
    if (!S.hasChat) { toast("오프라인 데모 모드에서는 채팅을 보낼 수 없어요.", "err"); return; }
    input.value = "";
    await S.backend.sendChat(text);
    renderChat();
    scrollChatBottom(true);
  };
  $("#btn-chat-send").addEventListener("click", sendChat);
  $("#chat-input").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sendChat(); } });

  // 무전기 버튼 (꾹 눌러 말하기)
  const ptt = $("#ptt-btn");
  ptt.addEventListener("pointerdown", (e) => { e.preventDefault(); startPtt(); });
  ptt.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("pointerup", () => { if (S.ptt.rec) stopPtt(); });
  window.addEventListener("pointercancel", () => { if (S.ptt.rec) stopPtt(); });
  // 키보드 접근성(스페이스/엔터)
  ptt.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); startPtt(); } });
  ptt.addEventListener("keyup", (e) => { if ((e.key === " " || e.key === "Enter") && S.ptt.rec) { e.preventDefault(); stopPtt(); } });

  // 화장실 화면
  $("#btn-rest-add").addEventListener("click", openRestroomForm);
  $$("#rest-filter .chip").forEach((c) => c.addEventListener("click", () => {
    S.restFilter = c.dataset.filter;
    $$("#rest-filter .chip").forEach((x) => x.classList.toggle("on", x === c));
    renderRestrooms();
  }));
  $$("#rest-seg button").forEach((b) => b.addEventListener("click", () => {
    S.restTab = b.dataset.resttab;
    renderRestrooms();
  }));

  // 주행 화면 seg
  $$("#drive-mode-seg button").forEach((b) => b.addEventListener("click", () => {
    if (S.trip.active) return;
    S.settings.driveMode = b.dataset.driveMode;
    saveJSON(LS.settings, S.settings);
    renderDrive();
  }));
  $("#btn-trip-toggle").addEventListener("click", () => { if (S.trip.active) stopTrip(false); else startTrip(); });
  $$("#drive-seg button").forEach((b) => b.addEventListener("click", () => {
    S.driveTab = b.dataset.drivetab;
    renderDrive(); renderLedger();
  }));

  // 가계부 화면
  $("#btn-add-delivery").addEventListener("click", openDeliveryForm);
  $("#btn-add-expense").addEventListener("click", openExpenseForm);
  $("#btn-add-mission").addEventListener("click", openMissionForm);
  $("#btn-ledger-export").addEventListener("click", exportLedgerCSV);

  // 동적 버튼 위임
  document.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const act = el.dataset.action;
    const id = el.dataset.id;
    if (act === "toggle-share") toggleDriving();
    else if (act === "open-invite") openInviteSheet();
    else if (act === "open-room-menu") openRoomMenu();
    else if (act === "open-create-room") openCreateRoom();
    else if (act === "focus-member") {
      const lat = parseFloat(el.dataset.lat); const lng = parseFloat(el.dataset.lng);
      if (!isNaN(lat) && !isNaN(lng)) mapView.focusMe(lat, lng, 16);
      else toast("아직 위치를 공유하지 않은 라이더예요");
    }
    else if (act === "toggle-pw") {
      if (S.revealed.has(id)) S.revealed.delete(id); else S.revealed.add(id);
      renderRestrooms();
    }
    else if (act === "verify") openVerifyConfirm(id);
    else if (act === "change-request") openChangeRequestForm(id);
    else if (act === "confirm-change") openConfirmChange(id);
    else if (act === "report") openReportForm(id);
    else if (act === "pin-map") {
      const m = (S.backend?.messages || []).find((x) => x.id === id);
      if (m) focusPinOnMap(m.id);
    }
    else if (act === "play-voice") {
      const m = (S.backend?.messages || []).find((x) => x.id === id);
      if (m) playVoice(m);
    }
    else if (act === "voice-join") joinVoiceRoom();
    else if (act === "voice-mute") toggleVoiceMute();
    else if (act === "voice-leave") leaveVoiceRoom();
    else if (act === "del-entry") {
      const kind = el.dataset.kind;
      const key = kind === "delivery" ? "deliveries" : kind === "mission" ? "missions" : "expenses";
      S.ledger[key] = S.ledger[key].filter((x) => x.id !== id);
      saveLedger(); renderLedger(); renderHub();
      toast("삭제했어요");
    }
    else if (act === "biz-shift") {
      const dir = Number(el.dataset.dir) || 0;
      S.bizOffset = Math.max(-14, Math.min(0, (S.bizOffset || 0) + dir));
      renderLedger();
    }
    else if (act === "toggle-deposit") {
      const d = S.ledger.deliveries.find((x) => x.id === id);
      if (d) { d.deposited = !d.deposited; d.depositedAt = d.deposited ? Date.now() : null; saveLedger(); renderLedger(); toast(d.deposited ? "✓ 입금 확인으로 표시했어요" : "입금 확인을 취소했어요"); }
    }
    else if (act === "deposit-group") {
      const cut = bizCutoff();
      const doneNow = el.dataset.done === "1";
      let n = 0;
      for (const d of S.ledger.deliveries) {
        const p = paydayFor(d.app, d.at, cut);
        if (p.dateKey === el.dataset.key && d.app === el.dataset.app && !!d.deposited === doneNow) { d.deposited = !doneNow; d.depositedAt = d.deposited ? Date.now() : null; n += 1; }
      }
      saveLedger(); renderLedger(); renderHub();
      toast(doneNow ? `확인 취소 ${n}건` : `✓ 입금 확인 ${n}건을 표시했어요`, "ok");
    }
    else if (act === "open-compare") openFriendCompare();
    else if (act === "open-games") openGamesSheet();
    else if (act === "open-meal") openMealSheet();
    else if (act === "sos-open") openSosSheet();
    else if (act === "open-maint") openMaintSheet();
    else if (act === "open-evidence") openEvidenceSheet();
    else if (act === "open-weather") openWeatherSheet();
    else if (act === "open-tips") { S.restTab = "building"; switchScreen("restroom"); }
    else if (act === "open-payday") { S.driveTab = "ledger"; switchScreen("drive"); setTimeout(() => { const c = $("#payday-card"); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); }, 120); }
    else if (act === "tip-vote") castTipVote(id, Number(el.dataset.v) || 1);
    else if (act === "tip-map") focusTipOnMap(id);
    else if (act === "maint-done") markMaintDone(el.dataset.key);
    else if (act === "game-join-rps") pickRpsForGid(el.dataset.gid, el.dataset.pick);
    else if (act === "bet-join") joinBet(el.dataset.gid);
    else if (act === "meal-vote") castMealVote(el.dataset.gid, el.dataset.opt);
    else if (act === "meal-rsvp") castMealRsvp(el.dataset.gid, el.dataset.v);
    else if (act === "meal-map") { const m = (S.backend?.messages || []).find((x) => x.gid === id && x.g === "place" && x.data); if (m && m.data.lat != null) { switchScreen("map"); setTimeout(() => { mapView.invalidate(); renderMapOverlays(); mapView.focusAt(m.data.lat, m.data.lng, 16); }, 150); } }
    else if (act === "sos-end") endSos();
    else if (act === "sos-reason") startSosCountdown(el.dataset.reason);
    /* v3.1: 내 주변 화장실 반경·GPS 새로고침·지도 토글 */
    else if (act === "rest-radius") setRestRadius(el.dataset.r);
    else if (act === "gps-refresh") refreshGpsNow();
    else if (act === "toggle-map-near") toggleMapNearRest();
    /* v3.1: 1:1 음성 통화 */
    else if (act === "call-member") {
      const m = (S.state?.members || []).find((x) => (x.id || x.from) === id || x.from === id);
      if (m) startCallTo(m);
      else toast("통화할 라이더를 찾을 수 없어요", "err");
    }
    else if (act === "call-accept") { S.call?.accept(); }
    else if (act === "call-reject") { S.call?.reject(); }
    else if (act === "call-hangup") { S.call?.hangup(); }
    else if (act === "call-mute") { S.call?.toggleMute(); }
    else if (act === "call-speaker") { S.call?.toggleSpeaker(); }
  });

  // 주행 중 화면 터치 → 폰 조작 감지 (종료 버튼 등 [data-allow-touch] 제외)
  document.addEventListener("pointerdown", (e) => {
    if (!S.trip.active || !S.trip.tracker) return;
    if (e.target.closest("[data-allow-touch]")) return;
    if (S.screen !== "drive") return;
    const ok = S.trip.tracker.registerTouch(Date.now(), S.motion.mode);
    if (ok) { updateTodayFromTracker(); pushPresenceNow(); renderDrive(); }
  }, true);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && S.screen === "map") mapView.invalidate();
  });
}

/* ════════════════════════════════════════════════════════════════
   v3.0 14대 풀옵션 — 추가 로직
   ════════════════════════════════════════════════════════════════ */

/* ── 4. 운행 종료 실수 방지: 1.5초 꾹 누르기 + 확인 ── */
function stopDrivingConfirm() {
  openConfirm({
    title: "운행 종료할까요?",
    message: "운행을 종료하면 친구 지도에서 <b>내 위치 마커가 사라지고</b> 위치 공유가 꺼져요.<br>다른 앱으로 바꾸다 잘못 눌렀다면 ‘계속 운행’을 누르세요.",
    confirmText: "운행 종료", cancelText: "계속 운행", danger: true,
    onConfirm() { setDriving(false); },
  });
}
function bindDriveToggle() {
  const btn = $("#drive-toggle");
  if (!btn) return;
  let holdT = null;
  let longFired = false;
  const clearHold = () => { if (holdT) { clearTimeout(holdT); holdT = null; } btn.classList.remove("holding"); };
  btn.addEventListener("pointerdown", (e) => {
    if (!S.driving) return; // 시작은 한 번 탭
    e.preventDefault();
    longFired = false;
    btn.classList.add("holding");
    holdT = setTimeout(() => {
      holdT = null; longFired = true;
      btn.classList.remove("holding");
      stopDrivingConfirm();
    }, 1500);
  });
  btn.addEventListener("pointerup", () => {
    if (holdT) { clearHold(); toast("운행 종료는 1.5초 꾹 눌러야 꺼져요 (오터치 방지)"); }
  });
  btn.addEventListener("pointercancel", clearHold);
  btn.addEventListener("pointerleave", () => { if (holdT) clearHold(); });
  btn.addEventListener("click", (e) => {
    if (longFired) { longFired = false; if (S.driving) { e.preventDefault(); return; } }
    if (!S.driving) toggleDriving();
  });
  btn.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && S.driving && !holdT) { e.preventDefault(); stopDrivingConfirm(); }
  });
}

/* ── 14. 브라우저 가속도 센서 폴백 (앱에서는 네이티브 센서 서비스 사용) ── */
function bindDeviceMotion() {
  if (S.native || !window.DeviceMotionEvent) return;
  window.addEventListener("devicemotion", onDeviceMotion, { passive: true });
}

/* ── 5. 기피 건물 · 상가 뒷문 · 공동현관 팁 공유 + 추천/비추천 투표 ── */
function tipsFromMessages() {
  const seen = new Set(); const out = [];
  for (const m of (S.backend?.messages || [])) {
    if (m.kind !== "tip" || seen.has(m.id)) continue;
    seen.add(m.id);
    out.push({ id: m.id, place: m.place, category: m.category, lat: m.lat, lng: m.lng, note: m.note, name: m.name, at: m.at });
  }
  return out;
}
function tipVotesFor(tipId) {
  const v = S.tipVotes[tipId] || {};
  let up = 0, down = 0, mine = 0;
  for (const [fid, val] of Object.entries(v)) {
    if (val === 1) up += 1; else if (val === -1) down += 1;
    if (fid === S.profile.id) mine = val;
  }
  return { up, down, mine, score: up - down };
}
function applyTipVote(p) {
  if (!p || !p.tipId || !p.from) return;
  const map = S.tipVotes[p.tipId] || (S.tipVotes[p.tipId] = {});
  if (!p.v) delete map[p.from]; else map[p.from] = p.v;
  saveJSON(LS.tipVotes, S.tipVotes);
}
async function castTipVote(tipId, v) {
  if (!S.room) { toast("먼저 방에 참가해주세요", "err"); return; }
  const cur = (S.tipVotes[tipId] || {})[S.profile.id] || 0;
  const next = cur === v ? 0 : v;
  const ev = { t: "tipv", tipId, v: next, from: S.profile.id, name: S.profile.name, at: Date.now() };
  applyTipVote(ev);
  try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
  renderBuildingTips();
  if (S.screen === "chat") renderChat();
  if (S.screen === "map") renderMapOverlays();
  const vv = tipVotesFor(tipId);
  toast(next === 1 ? `👍 추천 — 이 팁 ${vv.up}표` : next === -1 ? `👎 비추천 — 이 팁 ${vv.down}표` : "투표를 취소했어요");
}
function tipCardHTML(t) {
  const cat = TIP_CAT[t.category] || TIP_CAT.other;
  const v = tipVotesFor(t.id);
  let d = t._distKm != null ? t._distKm : null;
  if (d == null && t.lat != null) { const a = restAnchor(); if (a) d = haversineKm(a.lat, a.lng, t.lat, t.lng); }
  return `<article class="tip-card2" data-tip-id="${esc(t.id)}">
    <div class="tip2-head">
      <div class="tip2-ico">${cat.emoji}</div>
      <div style="flex:1;min-width:0">
        <div class="tip2-place">${esc(t.place || "건물")}</div>
        <div class="tip2-cat">${esc(cat.label)}${d != null ? ` · <b class="tip-dist">${fmtDistM(d)}</b>` : ""} · ${esc(t.name || "라이더")}${t._fromMe ? " (나)" : ""}</div>
      </div>
    </div>
    ${t.note ? `<div class="tip2-note">${esc(t.note)}</div>` : ""}
    <div class="tip2-votes">
      <button class="vote-btn up ${v.mine === 1 ? "on" : ""}" type="button" data-action="tip-vote" data-id="${esc(t.id)}" data-v="1" data-allow-touch="1">👍 추천 <b>${v.up}</b></button>
      <button class="vote-btn down ${v.mine === -1 ? "on" : ""}" type="button" data-action="tip-vote" data-id="${esc(t.id)}" data-v="-1" data-allow-touch="1">👎 비추천 <b>${v.down}</b></button>
      <button class="vote-btn" type="button" data-action="tip-map" data-id="${esc(t.id)}" data-allow-touch="1">🗺️ 지도</button>
    </div>
  </article>`;
}
function renderBuildingTips() {
  const listEl = $("#tip-list");
  if (!listEl) return;
  const anchor = restAnchor();
  const tips = withDist(tipsFromMessages().map((t) => ({ ...t, _fromMe: t.name === S.profile.name })), anchor);
  const res = applyRestRadius(tips);
  renderRestGeoBar({ ...res, total: tips.length });
  const sum = $("#tip-summary");
  if (sum) sum.innerHTML = `<b>${tips.length}곳</b> 공유됨${tips.length ? ` · 가까운 순 · ${radiusLabel(res.effective)} ${res.count}곳` : ""}`;
  if (!tips.length) {
    listEl.innerHTML = `<div class="rest-empty">아직 공유된 건물 팁이 없어요.<br>오른쪽 위 <b style="color:var(--blue)">+ 팁 등록</b>으로 화물 엘리베이터 없음·뒷문 위치를 알려주세요.</div>`;
    return;
  }
  const nearHtml = res.near.map(tipCardHTML).join("");
  const farHtml = res.far.length ? `<details class="rest-far" id="tip-far"><summary id="tip-far-summary">📍 ${res.effective === "all" ? "더 먼 곳" : radiusLabel(res.effective) + " 밖"} ${res.far.length}곳 더 보기</summary><div class="rest-far-list">${res.far.map(tipCardHTML).join("")}</div></details>` : "";
  listEl.innerHTML = `<div class="tip-near-list" id="tip-near-list">${nearHtml}</div>${farHtml}`;
}
function tipMessageHTML(m) {
  return `<div class="msg-row ${m.mine ? "mine" : ""}" data-tip-id="${esc(m.id)}">
    <div class="msg-col" style="max-width:88%">
      <div class="msg-tip-card">
        <div class="mg-head"><span>🏢 건물 팁</span><span class="mg-by">${m.mine ? "내가" : esc(m.name)} · ${fmtTime(m.at)}</span></div>
        ${tipCardHTML({ ...m, _fromMe: m.mine })}
      </div>
      <div class="msg-time">${fmtTime(m.at)}</div>
    </div>
  </div>`;
}
function openTipForm() {
  const base = S.myPos ? { lat: S.myPos.lat, lng: S.myPos.lng } : (mapView.center() || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] });
  let cat = "elevator"; let mm = null;
  openSheet({
    title: "🏢 건물·뒷문·공동현관 팁 등록",
    desc: "기피 건물, 화물 엘리베이터 없음, 출입 제한, 음식점 뒷문 위치, 공동현관 출입 팁을 핀으로 공유해요. <b>비밀번호 같은 보안 정보는 적지 마세요.</b>",
    body: `
      <div class="field">
        <label>팁 종류 <span class="req">*</span></label>
        <div class="chip-wrap" id="tf-cats">${TIP_CATEGORIES.map((c) => `<button type="button" class="chip sm ${c.value === cat ? "on" : ""}" data-cat="${c.value}">${c.emoji} ${esc(c.label)}</button>`).join("")}</div>
      </div>
      <div class="field"><label for="tf-place">건물·상가 이름 <span class="req">*</span></label><input type="text" id="tf-place" maxlength="40" placeholder="예: 오금동 OO아파트 101동 / OO식당 뒷문"></div>
      <div class="field"><label for="tf-note">팁 내용 (선택)</label><input type="text" id="tf-note" maxlength="100" placeholder="예: 화물 엘리베이터 없음 · 계단은 정문 오른쪽 / 뒷문은 골목 쪽"></div>
      <div class="field"><label>위치 (지도를 눌러 이동) <span class="req">*</span></label><div class="mini-map" id="tf-map"></div><div class="mini-map-note">기본값은 내 현재 위치예요. 핀을 끌거나 지도를 눌러 옮기세요.</div></div>
      <div class="form-error hidden" id="tf-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="tf-go">채팅방에 팁 공유하기</button>`,
    onMount(el, close) {
      mm = createMiniMap("tf-map", { lat: base.lat, lng: base.lng, color: "#E5B935" });
      el.querySelectorAll("#tf-cats .chip").forEach((b) => b.addEventListener("click", () => {
        cat = b.dataset.cat;
        el.querySelectorAll("#tf-cats .chip").forEach((x) => x.classList.toggle("on", x === b));
      }));
      el.querySelector("#tf-go").addEventListener("click", async () => {
        const place = el.querySelector("#tf-place").value.trim();
        const err = el.querySelector("#tf-err");
        if (place.length < 2) { err.textContent = "건물·상가 이름을 입력해주세요."; err.classList.remove("hidden"); return; }
        const pos = mm ? mm.getPos() : base;
        const ev = { t: "tip", id: uid("tip"), from: S.profile.id, name: S.profile.name, at: Date.now(), place, category: cat, lat: pos.lat, lng: pos.lng, note: el.querySelector("#tf-note").value.trim() };
        handleV3Event(ev);
        try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
        close(); if (mm) mm.destroy();
        S.restTab = "building"; switchScreen("restroom"); renderBuildingTips();
        toast("🏢 건물 팁을 공유했어요 — 친구가 추천/비추천으로 검증해요", "ok");
      });
    },
  });
}
function openTipDetail(m) {
  const t = { ...m, place: m.place, category: m.category, lat: m.lat, lng: m.lng, note: m.note, name: m.name, at: m.at, _fromMe: m.mine };
  openSheet({
    title: `🏢 ${m.place || "건물 팁"}`,
    desc: "라이더 추천/비추천 투표로 검증된 현장 팁이에요.",
    body: `<div class="tip-detail">${tipCardHTML(t)}</div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn btn-primary btn-sm" type="button" id="td-map">🗺️ 지도에서 보기</button>
        <a class="btn btn-ghost btn-sm" href="${esc(kakaoMapLink(m.lat, m.lng, m.place))}" target="_blank" rel="noopener">카카오 길찾기</a>
      </div>`,
    onMount(el, close) {
      el.querySelector("#td-map").addEventListener("click", () => { close(); focusTipOnMap(m.id); });
    },
  });
}
function focusTipOnMap(id) {
  const t = tipsFromMessages().find((x) => x.id === id);
  if (!t || t.lat == null) return;
  closeSheet();
  switchScreen("map");
  setTimeout(() => { mapView.invalidate(); renderMapOverlays(); mapView.focusAt(t.lat, t.lng, 17); }, 140);
}

/* ── 10. 1초 SOS 긴급 도움 요청 ── */
let sirenStop = null;
function playSiren(seconds = 8) {
  try {
    stopSiren();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!alertAudioCtx) alertAudioCtx = new AC();
    if (alertAudioCtx.state === "suspended") alertAudioCtx.resume().catch(() => {});
    const ctx = alertAudioCtx;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = "sawtooth";
    const t0 = ctx.currentTime + 0.02;
    const dur = Math.min(20, Math.max(1, seconds));
    const n = Math.floor(dur / 0.8);
    for (let i = 0; i < n; i++) {
      o.frequency.setValueAtTime(620, t0 + i * 0.8);
      o.frequency.linearRampToValueAtTime(1180, t0 + i * 0.8 + 0.4);
      o.frequency.linearRampToValueAtTime(620, t0 + i * 0.8 + 0.8);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.2, t0 + 0.06);
    g.gain.setValueAtTime(0.2, t0 + dur - 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
    sirenStop = () => { try { o.stop(); } catch (e) { /* ignore */ } };
  } catch (e) { /* ignore */ }
}
function stopSiren() { if (sirenStop) { try { sirenStop(); } catch (e) { /* ignore */ } sirenStop = null; } }

function openSosSheet() {
  if (S.sos.active) {
    openSheet({
      title: "🆘 SOS 전송 중",
      desc: "같은 방 친구 라이더들에게 내 실시간 위치와 상황을 계속 보내고 있어요. 도움이 도착했거나 상황이 끝났으면 종료하세요.",
      body: `<div class="sos-active-card"><div class="sac-ico">🆘</div><div class="sac-txt"><b>${esc(SOS_REASON[S.sos.reason] || "긴급 상황")}</b><small>${fmtStamp(S.sos.at)} 전송 · 15초마다 위치 갱신</small></div></div>
        <button class="btn btn-danger btn-lg btn-block" type="button" data-action="sos-end" data-close="1" data-allow-touch="1">상황 종료 (도움 도착)</button>`,
    });
    return;
  }
  openSheet({
    title: "🆘 1초 SOS 긴급 도움 요청",
    desc: "상황을 고르면 <b>1초 뒤</b> 내 실시간 위치와 함께 같은 방 친구 라이더들에게 <b>사이렌 알림</b>이 전송돼요. 사고·펑크·배터리 방전 때 사용하세요.",
    body: `<div class="sos-reasons">${SOS_REASONS.map((r) => `<button class="sos-reason" type="button" data-action="sos-reason" data-reason="${r.value}" data-allow-touch="1"><span>${r.emoji}</span><b>${esc(r.label)}</b></button>`).join("")}</div>
      <p class="form-note">현금·결제 없음 · 위치 권한이 켜져 있으면 현재 GPS가 함께 전송돼요. 잘못 눌렀으면 1초 안에 취소할 수 있어요.</p>`,
  });
}
function startSosCountdown(reason = "other") {
  closeSheet();
  let done = false;
  const label = SOS_REASON[reason] || "긴급 상황";
  openSheet({
    title: "🆘 SOS 전송", dismissable: false,
    body: `<div class="sos-count"><div class="sos-count-num" id="sos-count-num">1</div><div class="sos-count-txt"><b>${esc(label)}</b><br>1초 뒤 같은 방 친구 라이더에게<br>내 위치와 함께 사이렌 알림이 전송돼요</div>
      <button class="btn btn-ghost btn-lg btn-block" type="button" id="sos-cancel-btn">취소</button></div>`,
    onMount(el, close) {
      el.querySelector("#sos-cancel-btn").addEventListener("click", () => { done = true; close(); toast("SOS를 취소했어요"); });
      setTimeout(() => { if (done) return; done = true; closeSheet(); sendSosNow(reason); }, 1000);
    },
  });
}
async function sendSosNow(reason = "other") {
  if (S.sos.active) return null;
  if (!S.room) { toast("먼저 방에 참가해야 친구에게 SOS를 보낼 수 있어요", "err"); return null; }
  const pos = S.myPos || {};
  const id = uid("sos");
  S.sos = { active: true, id, reason, at: Date.now(), lastSend: Date.now(), incoming: S.sos.incoming || [] };
  const ev = { t: "sos", id, from: S.profile.id, name: S.profile.name, reason, label: SOS_REASON[reason] || "긴급 상황", lat: pos.lat ?? null, lng: pos.lng ?? null, at: Date.now() };
  handleSosEvent(ev);
  try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
  vibrate([200, 100, 200, 100, 400]);
  playSiren(6);
  renderMapOverlays();
  toast("🆘 SOS를 친구 라이더들에게 전송했어요", "ok");
  return ev;
}
async function resendSos() {
  if (!S.sos.active) return;
  const pos = S.myPos || {};
  S.sos.lastSend = Date.now();
  const ev = { t: "sos", id: S.sos.id, from: S.profile.id, name: S.profile.name, reason: S.sos.reason, label: SOS_REASON[S.sos.reason] || "긴급 상황", lat: pos.lat ?? null, lng: pos.lng ?? null, at: Date.now(), repeat: true };
  try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
}
async function endSos() {
  if (!S.sos.active) return;
  const ev = { t: "sos", id: S.sos.id, cancel: true, from: S.profile.id, name: S.profile.name, reason: S.sos.reason, at: Date.now() };
  S.sos.active = false; S.sos.id = null; S.sos.reason = null;
  stopSiren();
  handleSosEvent(ev);
  hideSosBanner();
  try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
  renderMapOverlays();
  toast("🆘 SOS 상황 종료 — 도움 요청을 해제했어요", "ok");
}
function handleSosEvent(p) {
  if (!p) return;
  const mine = p.from === S.profile.id;
  if (p.cancel) {
    S.sos.incoming = (S.sos.incoming || []).filter((s) => s.id !== p.id);
    if (mine && S.sos.active && S.sos.id === p.id) { S.sos.active = false; S.sos.id = null; S.sos.reason = null; }
    hideSosBanner();
    if (S.screen === "map") renderMapOverlays();
    if (S.screen === "chat") renderChat();
    return;
  }
  const existing = (S.sos.incoming || []).find((s) => s.id === p.id && s.from === p.from);
  if (existing) {
    existing.lat = p.lat ?? existing.lat; existing.lng = p.lng ?? existing.lng; existing.at = p.at || existing.at;
  } else {
    S.sos.incoming.push({ id: p.id, from: p.from, name: p.name, reason: p.reason, label: p.label || SOS_REASON[p.reason] || "긴급 상황", lat: p.lat ?? null, lng: p.lng ?? null, at: p.at || Date.now(), mine });
    addV3Message({ kind: "sos", id: p.id, from: p.from, name: p.name, at: p.at || Date.now(), mine, data: p });
  }
  S.sos.incoming = S.sos.incoming.filter((s) => Date.now() - s.at < 10 * 60000 || (mine && S.sos.active && s.id === S.sos.id));
  if (mine) {
    showSosBanner({ name: "나", reason: p.reason, label: p.label, lat: p.lat, lng: p.lng, mine: true });
  } else {
    showSosBanner({ name: p.name, reason: p.reason, label: p.label, lat: p.lat, lng: p.lng });
    playSiren(8);
    vibrate([250, 120, 250, 120, 500, 120, 250]);
    toast(`🆘 ${p.name}님 긴급 도움 요청 — ${p.label || "긴급 상황"}`, "err");
    try {
      if ("Notification" in window && Notification.permission === "granted") new Notification("🆘 맥시멈 라이더 · 긴급 SOS", { body: `${p.name}님: ${p.label || "긴급 상황"}`, tag: "sos-" + p.id });
    } catch (e) { /* ignore */ }
  }
  if (S.screen === "map") renderMapOverlays();
  if (S.screen === "chat") renderChat();
}
function showSosBanner(s) {
  const el = $("#sos-banner");
  if (!el) return;
  S._sosBanner = s;
  el.classList.toggle("mine", !!s.mine);
  $("#sos-banner-title").textContent = s.mine ? "🆘 SOS 전송 중 — 친구 라이더들이 내 위치를 보고 있어요" : `🆘 ${s.name}님 긴급 도움 요청 · ${s.label || "긴급 상황"}`;
  $("#sos-banner-sub").textContent = s.mine
    ? `${s.label || "긴급 상황"} · ${s.lat != null ? coordText(s.lat, s.lng) : "위치 확인 중"}`
    : `${s.lat != null ? coordText(s.lat, s.lng) : "위치 확인 중"} · 탭하여 지도에서 보기`;
  const btn = $("#sos-banner-map");
  if (btn) btn.textContent = s.mine ? "상황 종료" : "지도 보기";
  el.classList.remove("hidden");
  el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
}
function hideSosBanner() { const el = $("#sos-banner"); if (el) el.classList.add("hidden"); }
function onSosBannerAction() {
  const s = S._sosBanner;
  if (!s) { hideSosBanner(); return; }
  if (s.mine) { endSos(); hideSosBanner(); return; }
  if (s.lat != null) {
    switchScreen("map");
    setTimeout(() => { mapView.invalidate(); renderMapOverlays(); mapView.focusAt(s.lat, s.lng, 17); }, 140);
  }
  hideSosBanner();
}
function sosListForMap() {
  const list = (S.sos.incoming || []).filter((s) => s.lat != null && s.lng != null).map((s) => ({ id: s.id, name: s.mine ? "나 (SOS)" : s.name, lat: s.lat, lng: s.lng }));
  if (S.sos.active && S.myPos && !list.some((s) => s.id === S.sos.id)) list.push({ id: S.sos.id, name: "나 (SOS)", lat: S.myPos.lat, lng: S.myPos.lng });
  return list;
}
function sosMessageHTML(m) {
  const d = m.data || {};
  return `<div class="msg-row ${m.mine ? "mine" : ""}" data-sos-id="${esc(m.id)}">
    <div class="msg-col" style="max-width:88%">
      <div class="msg-sos-card">
        <div class="msc-head">🆘 ${m.mine ? "내 SOS" : esc(m.name) + "님 긴급 도움 요청"}</div>
        <div class="msc-reason">${esc(d.label || SOS_REASON[d.reason] || "긴급 상황")}</div>
        <div class="msc-meta">${d.lat != null ? `📍 ${coordText(d.lat, d.lng)}` : "위치 확인 중"} · ${fmtTime(m.at)}</div>
        ${m.mine ? `<button class="btn btn-danger btn-sm btn-block" type="button" data-action="sos-end" data-allow-touch="1">상황 종료</button>` : ""}
      </div>
      <div class="msg-time">${fmtTime(m.at)}</div>
    </div>
  </div>`;
}

/* ── v3 이벤트 공통 처리 (팁·투표·SOS·게임·밥) ── */
function handleV3Event(p) {
  if (!p || !p.t) return;
  if (p.t === "tip") {
    const m = { kind: "tip", id: p.id, from: p.from, name: p.name, at: p.at || Date.now(), place: p.place, category: p.category, lat: p.lat, lng: p.lng, note: p.note || "", mine: p.from === S.profile.id };
    addV3Message(m);
    return;
  }
  if (p.t === "tipv") { applyTipVote(p); renderBuildingTips(); if (S.screen === "chat") renderChat(); return; }
  if (p.t === "sos") { handleSosEvent(p); return; }
  if (p.t === "game") {
    const id = `${p.gid}|${p.g || ""}|${p.from || ""}|${p.at || ""}|${p.pick || p.v || ""}|${p.join ? "j" : ""}`;
    addV3Message({ kind: "game", id, g: p.g, gid: p.gid, from: p.from, name: p.name, at: p.at || Date.now(), mine: p.from === S.profile.id, data: p });
    return;
  }
  if (p.t === "meal") {
    const id = `${p.gid}|${p.g || ""}|${p.from || ""}|${p.at || ""}|${p.pick || p.rsvp || ""}`;
    addV3Message({ kind: "meal", id, g: p.g, gid: p.gid, from: p.from, name: p.name, at: p.at || Date.now(), mine: p.from === S.profile.id, data: p });
  }
}
function addV3Message(m) {
  const msgs = S.backend?.messages;
  if (!msgs) return;
  if (msgs.some((x) => x.kind === m.kind && x.id === m.id)) return;
  msgs.push(m);
  msgs.sort((a, b) => (a.at || 0) - (b.at || 0));
  try { S.backend._saveMessages?.(); } catch (e) { /* ignore */ }
  const mine = m.from === S.profile.id;
  if (S.screen === "chat") { renderChat(); scrollChatBottom(); }
  else if (!mine) { S.chatUnread += 1; updateUnreadBadge(); }
  if (m.kind === "game" && !mine) { toast(`🎲 ${m.name}: ${gameToastText(m)}`); vibrate(30); }
  if (m.kind === "meal" && !mine) { toast(`🍚 ${m.name}: ${mealToastText(m)}`); vibrate(30); }
  if (m.kind === "tip" && !mine) { toast(`🏢 ${m.name}: 건물 팁 — ${m.place || ""}`); vibrate(30); }
  if (S.screen === "map") renderMapOverlays();
  if (S.screen === "hub") renderHub();
}

/* ── 7. 친구 추가 즉시 비교 & 안전운행 점수 ── */
function compareRows() {
  const members = (S.state?.members || []).map((m) => ({ ...m }));
  if (!members.some((m) => m.me)) {
    members.unshift({
      id: S.profile.id, name: S.profile.name, me: true, online: true, driving: S.driving,
      lat: S.myPos?.lat ?? null, lng: S.myPos?.lng ?? null, speed: S.myPos?.speed || 0, motion: S.motion,
      stats: { distanceKm: S.today.distanceKm, maxSpeed: S.today.maxSpeed, score: scoreOf(S.today.counts), counts: S.today.counts, week: currentWeekStats() },
    });
  }
  return members.map((m) => {
    const st = m.stats || {};
    const wk = st.week || { distanceKm: 0, maxSpeed: 0, score: 100, counts: emptyCounts() };
    const c = { ...emptyCounts(), ...(st.counts || {}) };
    return {
      m, name: m.name || "라이더", me: !!m.me, online: m.online !== false,
      todayKm: +(st.distanceKm || 0), weekKm: +(wk.distanceKm || 0),
      maxSpeed: Math.max(+(st.maxSpeed || 0), +(wk.maxSpeed || 0)),
      score: +(st.score ?? 100), weekScore: +(wk.score ?? 100),
      hs: (c.harshStart || 0) + (c.harshAccel || 0) + (c.harshBrake || 0), counts: c,
      motion: motionOfMember({ ...m, online: m.online !== false }),
    };
  }).sort((a, b) => b.weekKm - a.weekKm);
}
function openFriendCompare() {
  const rows = compareRows();
  const meRow = rows.find((r) => r.me);
  const link = S.room ? `${roomLink(S.room.code)}&friend=1` : "";
  openSheet({
    title: "👥 친구 비교 · 안전운행 점수",
    desc: "같은 방 라이더끼리 <b>오늘·이번 주 운행 거리, 최고속도, 급출발·급가속·급정거 횟수, 안전운행 점수(100점 만점)</b>를 한눈에 비교해요.",
    body: `
      ${!S.room ? `<div class="notice-strip"><span>👥</span><div>아직 방이 없어요. <b>초대 코드·링크로 친구를 추가</b>하면 바로 비교표가 만들어져요.</div></div>` : ""}
      <div class="cmp-wrap">
        <table class="cmp-table">
          <thead><tr><th>라이더</th><th>오늘</th><th>이번 주</th><th>최고</th><th>급감지</th><th>안전</th></tr></thead>
          <tbody>${rows.map((r, i) => `<tr class="${r.me ? "me" : ""}" data-cmp-name="${esc(r.name)}">
            <td class="cmp-name"><span class="cmp-rank">${i + 1}</span><span class="avatar" style="width:20px;height:20px;font-size:9px;background:${r.me ? "#E5B935" : colorFor(r.name)}">${esc(initialOf(r.name))}</span> ${esc(r.name)}${r.me ? " <i>나</i>" : ""}</td>
            <td><b>${fmtKm(r.todayKm)}</b>km</td>
            <td><b>${fmtKm(r.weekKm)}</b>km</td>
            <td><b>${Math.round(r.maxSpeed)}</b></td>
            <td><b>${r.hs}</b>회</td>
            <td><span class="score-dot ${r.score >= 90 ? "good" : r.score >= 75 ? "ok" : r.score >= 60 ? "warn" : "bad"}">${r.score}</span></td>
          </tr>`).join("")}</tbody>
        </table>
      </div>
      ${meRow ? `<div class="cmp-detail">내 상세 — 오늘 ${fmtKm(meRow.todayKm)}km · 이번 주 ${fmtKm(meRow.weekKm)}km (${weekRangeLabel(weekKeyOf(S.today.date))}) · 급출발 ${meRow.counts.harshStart || 0}·급가속 ${meRow.counts.harshAccel || 0}·급정거 ${meRow.counts.harshBrake || 0} · <b>${gradeOf(meRow.score).label}</b></div>` : ""}
      <div class="card tight flat" style="margin-top:10px">
        <div class="card-head" style="margin-bottom:6px"><h3>➕ 초대 코드로 친구 추가</h3><span class="sub">즉시 비교표에 반영</span></div>
        <div class="field-row" style="align-items:flex-end">
          <div class="field" style="margin-bottom:0"><label for="cmp-code">친구 초대 코드</label><input type="text" id="cmp-code" maxlength="8" placeholder="예: AB12CD" style="text-transform:uppercase;letter-spacing:.1em"></div>
          <button class="btn btn-primary" type="button" id="cmp-add" style="flex:0 0 auto">추가</button>
        </div>
        ${S.room ? `<button class="btn btn-ghost btn-block btn-sm" type="button" id="cmp-copy" style="margin-top:8px">🔗 내 초대 링크 복사 (친구 추가용)</button>` : ""}
        <p class="form-note">같은 방에 들어온 라이더는 자동으로 친구로 비교돼요. 위치·통계는 같은 방 코드를 아는 라이더에게만 보여요.</p>
      </div>`,
    onMount(el) {
      const code = el.querySelector("#cmp-code");
      el.querySelector("#cmp-add").addEventListener("click", async () => {
        const c = code.value.trim().toUpperCase();
        if (c.length < 4) { toast("초대 코드를 입력해주세요", "err"); return; }
        const ok = await doJoinRoom(c, { silent: false });
        if (ok) { closeSheet(); openFriendCompare(); }
      });
      const copy = el.querySelector("#cmp-copy");
      if (copy) copy.addEventListener("click", async () => { const ok = await copyText(link); toast(ok ? "친구 추가 링크를 복사했어요" : "복사 실패", ok ? "ok" : "err"); });
    },
  });
}

/* ── 8. 친구끼리 실시간 밥·커피 내기 & 미니게임 ── */
function openFunMenu() {
  openSheet({
    title: "🎲 놀이 · 밥",
    desc: "친구방에서 바로 노는 내기·미니게임과 밥 메뉴·약속이에요. <b>현금 베팅 없는 순수 친목 내기</b>예요.",
    body: `<div class="fun-grid">
      <button class="fun-tile" type="button" id="fun-games"><span>🎲</span><b>내기·미니게임</b><small>룰렛·사다리·주사위·가위바위보</small></button>
      <button class="fun-tile" type="button" id="fun-meal"><span>🍚</span><b>밥 메뉴·약속</b><small>메뉴 룰렛·식당·밥 약속</small></button>
    </div>`,
    onMount(el, close) {
      el.querySelector("#fun-games").addEventListener("click", () => { close(); openGamesSheet(); });
      el.querySelector("#fun-meal").addEventListener("click", () => { close(); openMealSheet(); });
    },
  });
}
function onlinePlayers() {
  const members = (S.state?.members || []).filter((m) => m.online !== false);
  const list = members.map((m) => ({ id: m.id, name: m.name || "라이더" }));
  if (!list.length) list.push({ id: S.profile.id, name: S.profile.name });
  return list;
}
function openGamesSheet() {
  const players = onlinePlayers();
  openSheet({
    title: "🎲 친구끼리 내기 · 미니게임",
    desc: "같은 방 라이더와 실시간으로 즐겨요. <b>현금 베팅 없는 순수 친목 내기</b> — 밥·커피만 겁니다.",
    body: `
      <div class="card tight flat">
        <div class="card-head" style="margin-bottom:6px"><h3>🏁 내기 걸기</h3><span class="sub">오늘·이번 주 운행거리 / 안전점수</span></div>
        <div class="btn-row">
          <button class="btn btn-primary btn-sm" type="button" data-bet="distance:today">오늘 운행거리 내기</button>
          <button class="btn btn-ghost btn-sm" type="button" data-bet="score:today">오늘 안전점수 내기</button>
          <button class="btn btn-ghost btn-sm" type="button" data-bet="distance:week">이번 주 거리 내기</button>
        </div>
      </div>
      <div class="card tight flat">
        <div class="card-head" style="margin-bottom:6px"><h3>🎯 룰렛</h3><span class="sub">밥 쏠 사람 뽑기 · ${players.length}명</span></div>
        <div class="roulette-mini"><div class="rl-wheel" id="gs-wheel"></div><div class="rl-result" id="gs-result">돌려보세요!</div></div>
        <button class="btn btn-green btn-block btn-sm" type="button" id="gs-roulette-go">🎯 룰렛 돌리기</button>
      </div>
      <div class="card tight flat">
        <div class="card-head" style="margin-bottom:6px"><h3>🪜 사다리타기</h3><span class="sub">밥·커피·음료</span></div>
        <button class="btn btn-primary btn-block btn-sm" type="button" id="gs-ladder-go">🪜 사다리 타기 시작</button>
      </div>
      <div class="card tight flat">
        <div class="card-head" style="margin-bottom:6px"><h3>🎲 주사위</h3><span class="sub">높은 눈이 승리</span></div>
        <button class="btn btn-primary btn-block btn-sm" type="button" id="gs-dice-go">🎲 주사위 굴리기</button>
      </div>
      <div class="card tight flat">
        <div class="card-head" style="margin-bottom:6px"><h3>✊ 가위바위보</h3><span class="sub">친구 카드에서도 참여 가능</span></div>
        <div class="btn-row">
          <button class="btn btn-ghost" type="button" data-rps="rock">✊ 바위</button>
          <button class="btn btn-ghost" type="button" data-rps="paper">✋ 보</button>
          <button class="btn btn-ghost" type="button" data-rps="scissors">✌ 가위</button>
        </div>
      </div>`,
    onMount(el, close) {
      const wheel = el.querySelector("#gs-wheel");
      const result = el.querySelector("#gs-result");
      const colors = players.map((_, i) => `hsl(${Math.round(i * 360 / Math.max(1, players.length))} 70% 60%)`);
      wheel.style.background = players.length > 1
        ? `conic-gradient(${colors.map((c, i) => `${c} ${(i * 100 / players.length).toFixed(1)}% ${((i + 1) * 100 / players.length).toFixed(1)}%`).join(",")})`
        : "conic-gradient(#E5B935 0% 100%)";
      el.querySelectorAll("[data-bet]").forEach((b) => b.addEventListener("click", () => {
        const [metric, period] = b.dataset.bet.split(":");
        const title = metric === "distance" ? (period === "week" ? "이번 주 운행거리 내기" : "오늘 운행거리 내기") : "오늘 안전점수 내기";
        sendGameEvent({ g: "bet", gid: uid("bet"), metric, period, title, join: true });
        close(); switchScreen("chat");
        toast(`🏁 ${title}를 걸었어요 — 친구 카드에서 참여할 수 있어요`, "ok");
      }));
      el.querySelector("#gs-roulette-go").addEventListener("click", () => {
        const ps = onlinePlayers();
        const idx = roulettePickIndex(ps.length);
        wheel.classList.remove("spin"); void wheel.offsetWidth; wheel.classList.add("spin");
        let ticks = 0;
        const iv = setInterval(() => { ticks += 1; result.textContent = ps[(idx + ticks) % ps.length].name; if (ticks > 12) { clearInterval(iv); result.textContent = `🎉 당첨: ${ps[idx].name}`; } }, 70);
        setTimeout(() => { sendGameEvent({ g: "roulette", gid: uid("rou"), label: "밥 쏠 사람 뽑기", options: ps, winner: ps[idx] }); }, 400);
      });
      el.querySelector("#gs-ladder-go").addEventListener("click", () => {
        const ps = onlinePlayers();
        const prizeBank = ["밥 사기", "커피 사기", "음료 사기", "눈치", "커피 사기", "밥 사기"];
        const prizes = prizeBank.slice(0, Math.max(2, ps.length));
        while (prizes.length < ps.length) prizes.push(prizeBank[prizes.length % prizeBank.length]);
        const ladder = makeLadder(ps, prizes);
        sendGameEvent({ g: "ladder", gid: uid("lad"), ladder });
        close(); switchScreen("chat");
      });
      el.querySelector("#gs-dice-go").addEventListener("click", () => {
        const v = 1 + Math.floor(Math.random() * 6);
        sendGameEvent({ g: "dice", gid: uid("dice"), v });
        close(); switchScreen("chat");
        toast(`🎲 주사위 ${v} 나왔어요`, "ok");
      });
      el.querySelectorAll("[data-rps]").forEach((b) => b.addEventListener("click", () => {
        sendGameEvent({ g: "rps", gid: uid("rps"), pick: b.dataset.rps });
        close(); switchScreen("chat");
        toast("✊ 가위바위보를 냈어요 — 친구가 내면 결과가 나와요", "ok");
      }));
    },
  });
}
async function sendGameEvent(obj) {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return null; }
  const ev = { t: "game", from: S.profile.id, name: S.profile.name, at: Date.now(), ...obj };
  handleV3Event(ev);
  try { await S.backend.sendRaw?.(ev); } catch (e) { toast("전송 실패: " + e.message, "err"); }
  return ev;
}
function gameEvents(gid, msgs) { return msgs.filter((m) => m.kind === "game" && m.gid === gid).map((m) => ({ ...m, ev: m.data || {} })); }
function gameToastText(m) {
  const d = m.data || {};
  if (m.g === "roulette") return `🎯 룰렛 당첨 ${d.winner?.name || ""}`;
  if (m.g === "ladder") return "🪜 사다리타기 결과 도착";
  if (m.g === "dice") return `🎲 주사위 ${d.v} 나옴`;
  if (m.g === "rps") return `✊ 가위바위보 ${RPS_LABEL[d.pick] || ""} 냄`;
  if (m.g === "bet") return `${d.title || "내기"} 도전장!`;
  return "미니게임";
}
function betStandings(metric = "distance", period = "today") {
  const members = (S.state?.members || []).map((m) => ({ ...m }));
  if (!members.some((m) => m.me)) members.unshift({ id: S.profile.id, name: S.profile.name, me: true, stats: { distanceKm: S.today.distanceKm, score: scoreOf(S.today.counts), maxSpeed: S.today.maxSpeed, counts: S.today.counts, week: currentWeekStats() } });
  const rows = members.map((m) => {
    const st = m.stats || {};
    const wk = st.week || {};
    const v = metric === "score" ? +(st.score ?? 100) : (period === "week" ? +(wk.distanceKm || 0) : +(st.distanceKm || 0));
    return { id: m.id, name: m.name || "라이더", me: !!m.me, v, valueText: metric === "score" ? `${v}점` : `${fmtKm(v)}km` };
  }).sort((a, b) => b.v - a.v);
  return { rows };
}
function gameMessageHTML(gid, msgs) {
  const evs = gameEvents(gid, msgs);
  const first = evs[0];
  if (!first) return "";
  const d = first.ev; const g = first.g; const mine = !!first.mine;
  const time = fmtTime(first.at);
  const label = g === "roulette" ? `🎯 룰렛 · ${d.label || "뽑기"}` : g === "ladder" ? "🪜 사다리타기" : g === "dice" ? "🎲 주사위" : g === "rps" ? "✊ 가위바위보" : g === "bet" ? `🏁 ${d.title || "내기"}` : "🎮 미니게임";
  let body = "";
  if (g === "roulette") {
    const opts = d.options || [];
    const winnerId = d.winner?.id; const winnerName = d.winner?.name;
    body = `<div class="gm-opts">${opts.map((o) => `<span class="gm-chip ${o.id === winnerId ? "win" : ""}">${esc(o.name || o)}</span>`).join("")}</div>
      <div class="gm-result">🎉 당첨: <b>${esc(winnerName || "")}</b></div>`;
  } else if (g === "ladder") {
    const L = d.ladder || { players: [], prizes: [], rungs: [], mapping: [] };
    const n = Math.max(2, (L.players || []).length);
    let rows = `<div class="lad-row lad-top">${(L.players || []).map((p) => `<span>${esc(p)}</span>`).join("")}</div>`;
    (L.rungs || []).forEach((row) => {
      rows += `<div class="lad-row lad-rung">${Array.from({ length: n }, (_, i) => `<span class="${row[i] ? "on" : ""}">${row[i] ? "──" : "│"}</span>`).join("")}</div>`;
    });
    rows += `<div class="lad-row lad-bot">${(L.prizes || []).map((p) => `<span>${esc(p)}</span>`).join("")}</div>`;
    body = `<div class="lad">${rows}</div><div class="gm-map">${(L.mapping || []).map((x) => `<div><b>${esc(x.name)}</b> → ${esc(x.prize)}</div>`).join("")}</div>`;
  } else if (g === "dice") {
    const rolls = evs.filter((e) => e.g === "dice").map((e) => ({ name: e.name, v: +e.ev.v || 0, mine: e.mine })).sort((a, b) => b.v - a.v);
    const best = rolls[0]?.v || 0;
    const tops = rolls.filter((r) => r.v === best);
    body = `<div class="gm-rolls">${rolls.map((r) => `<span class="gm-chip ${r.v === best && rolls.length > 1 ? "win" : ""} ${r.mine ? "mine" : ""}">${esc(r.name)} 🎲 <b>${r.v}</b></span>`).join("")}</div>
      ${rolls.length > 1 ? `<div class="gm-result">✨ ${tops.map((t) => esc(t.name)).join(", ")} 승리!</div>` : `<div class="gm-hint">친구가 주사위를 굴리면 승자가 정해져요</div>`}`;
  } else if (g === "rps") {
    const picks = []; const seen = new Set();
    for (const e of evs) { if (seen.has(e.from)) continue; seen.add(e.from); picks.push({ id: e.from, name: e.name, pick: e.ev.pick, mine: e.mine }); }
    const judge = rpsJudge(picks);
    const myPick = picks.find((p) => p.id === S.profile.id);
    body = `<div class="gm-rolls">${picks.map((p) => `<span class="gm-chip ${p.mine ? "mine" : ""}">${esc(p.name)} ${RPS_LABEL[p.pick] || ""}</span>`).join("")}</div>
      ${judge ? `<div class="gm-result">${judge.draw ? "🤝 " + esc(judge.detail) : `🏆 ${esc(judge.winnerName)} 승리!`}</div>` : `<div class="gm-hint">아직 ${picks.length}명 — 친구가 내면 결과가 나와요</div>`}
      ${!myPick ? `<div class="gm-actions">${Object.keys(RPS_LABEL).map((k) => `<button class="btn btn-ghost btn-sm" type="button" data-action="game-join-rps" data-gid="${esc(gid)}" data-pick="${k}" data-allow-touch="1">${RPS_LABEL[k]}</button>`).join("")}</div>` : ""}`;
  } else if (g === "bet") {
    const joins = new Set(evs.filter((e) => e.ev.join).map((e) => e.from));
    joins.add(first.from);
    const info = betStandings(d.metric || "distance", d.period || "today");
    body = `<div class="gm-rolls">${[...joins].map((fid) => {
      const nm = evs.find((e) => e.from === fid)?.name || "라이더";
      return `<span class="gm-chip ${fid === S.profile.id ? "mine" : ""}">${esc(nm)}</span>`;
    }).join("")}</div>
      <div class="gm-board">${info.rows.slice(0, 5).map((r, i) => `<div class="gm-board-row ${r.me ? "me" : ""}"><span>${i + 1}</span><b>${esc(r.name)}</b><span>${esc(r.valueText)}</span></div>`).join("")}</div>
      ${!joins.has(S.profile.id) ? `<button class="btn btn-primary btn-sm btn-block" type="button" data-action="bet-join" data-gid="${esc(gid)}" data-allow-touch="1">🏁 내기도 참여하기</button>` : `<div class="gm-hint">참여 완료 · 실시간 순위가 갱신돼요 · 현금 베팅 없음</div>`}`;
  }
  return `<div class="msg-row ${mine ? "mine" : ""}" data-gid="${esc(gid)}">
    <div class="msg-col" style="max-width:88%">
      <div class="msg-game">
        <div class="mg-head"><span>${esc(label)}</span><span class="mg-by">${mine ? "내가" : esc(first.name)} · ${time}</span></div>
        ${body}
      </div>
      <div class="msg-time">${time}</div>
    </div>
  </div>`;
}
function pickRpsForGid(gid, pick) {
  if (!RPS_LABEL[pick]) return;
  sendGameEvent({ g: "rps", gid, pick });
  toast(`✊ ${RPS_LABEL[pick]} 냄!`, "ok");
}
function joinBet(gid) {
  const m = (S.backend?.messages || []).find((x) => x.kind === "game" && x.gid === gid && x.g === "bet");
  if (!m) return;
  sendGameEvent({ g: "bet", gid, metric: m.data.metric, period: m.data.period, title: m.data.title, join: true });
  toast("🏁 내기에 참여했어요", "ok");
}

/* ── 9. 밥 메뉴 고르기 · 식당 정보 공유 · 밥 약속 잡기 ── */
function openMealSheet() {
  const pos = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  openSheet({
    title: "🍚 밥 메뉴 · 식당 · 약속",
    desc: "메뉴 룰렛/투표로 메뉴를 정하고 → 주변 식당·라이더 맛집(바이크 주차 여부)을 공유하고 → <b>“몇 시에 어디서 밥 먹자” 약속 카드</b>로 참석/패스를 체크해요.",
    body: `<div class="fun-grid">
      <button class="fun-tile" type="button" id="meal-roulette"><span>🎰</span><b>메뉴 룰렛</b><small>랜덤으로 오늘 메뉴 정하기</small></button>
      <button class="fun-tile" type="button" id="meal-vote"><span>🗳️</span><b>메뉴 투표</b><small>후보를 올려 친구들이 투표</small></button>
      <button class="fun-tile" type="button" id="meal-places"><span>🍽️</span><b>주변 식당·맛집</b><small>바이크 주차 가능 여부까지</small></button>
      <button class="fun-tile" type="button" id="meal-meet"><span>📅</span><b>밥 약속 잡기</b><small>몇 시에 어디서 · 참석/패스</small></button>
    </div>`,
    onMount(el, close) {
      el.querySelector("#meal-roulette").addEventListener("click", () => { close(); openMenuRoulette(); });
      el.querySelector("#meal-vote").addEventListener("click", () => { close(); openMenuVoteForm(); });
      el.querySelector("#meal-places").addEventListener("click", () => { close(); openMealPlacesSheet(""); });
      el.querySelector("#meal-meet").addEventListener("click", () => { close(); openMealMeetupForm(""); });
    },
  });
}
function openMenuRoulette() {
  let picked = null;
  const colors = MENU_POOL.map((_, i) => `hsl(${Math.round(i * 360 / MENU_POOL.length)} 70% 60%)`);
  const wheelBg = `conic-gradient(${colors.map((c, i) => `${c} ${(i * 100 / MENU_POOL.length).toFixed(1)}% ${((i + 1) * 100 / MENU_POOL.length).toFixed(1)}%`).join(",")})`;
  openSheet({
    title: "🎰 메뉴 룰렛",
    desc: "돌려서 오늘 먹을 메뉴를 정해요. 마음에 안 들면 다시 돌리세요.",
    body: `<div class="rl-wrap"><div class="rl-wheel big" id="mr-wheel"></div><div class="rl-result" id="mr-result">🎰 버튼을 눌러 돌리세요</div></div>
      <button class="btn btn-green btn-lg btn-block" type="button" id="mr-go">🎰 메뉴 룰렛 돌리기</button>
      <div class="btn-row hidden" id="mr-actions" style="margin-top:8px">
        <button class="btn btn-primary btn-sm" type="button" id="mr-vote">이 메뉴로 투표</button>
        <button class="btn btn-ghost btn-sm" type="button" id="mr-places">주변 식당</button>
        <button class="btn btn-ghost btn-sm" type="button" id="mr-meet">약속 잡기</button>
      </div>`,
    onMount(el, close) {
      const wheel = el.querySelector("#mr-wheel"); const result = el.querySelector("#mr-result"); const actions = el.querySelector("#mr-actions");
      wheel.style.background = wheelBg;
      el.querySelector("#mr-go").addEventListener("click", () => {
        const idx = roulettePickIndex(MENU_POOL.length);
        picked = MENU_POOL[idx];
        wheel.classList.remove("spin"); void wheel.offsetWidth; wheel.classList.add("spin");
        let ticks = 0;
        const iv = setInterval(() => {
          ticks += 1; result.textContent = MENU_POOL[(idx + ticks) % MENU_POOL.length];
          if (ticks > 14) { clearInterval(iv); result.innerHTML = `🍽️ 오늘의 메뉴: <b>${esc(picked)}</b>`; actions.classList.remove("hidden"); }
        }, 65);
      });
      el.querySelector("#mr-vote").addEventListener("click", () => { close(); if (picked) openMenuVoteForm([picked, ...MENU_POOL.filter((m) => m !== picked).slice(0, 3)]); });
      el.querySelector("#mr-places").addEventListener("click", () => { close(); openMealPlacesSheet(picked || ""); });
      el.querySelector("#mr-meet").addEventListener("click", () => { close(); openMealMeetupForm(picked || ""); });
    },
  });
}
function openMenuVoteForm(preselect = null) {
  const sel = new Set(preselect && preselect.length ? preselect : ["김치찌개", "제육볶음", "돈까스", "짬뽕"]);
  openSheet({
    title: "🗳️ 메뉴 투표 올리기",
    desc: "후보 메뉴를 2개 이상 고르고 채팅방에 올리면, 친구들이 실시간으로 투표해요.",
    body: `<div class="field"><label for="mv-title">투표 제목</label><input type="text" id="mv-title" maxlength="30" value="오늘 점심 메뉴"></div>
      <div class="field"><label>후보 메뉴 <span class="req">*</span></label><div class="chip-wrap" id="mv-opts">${MENU_POOL.map((m) => `<button class="chip sm ${sel.has(m) ? "on" : ""}" type="button" data-menu="${esc(m)}">${esc(m)}</button>`).join("")}</div></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="mv-go">투표 올리기</button>`,
    onMount(el, close) {
      el.querySelectorAll("[data-menu]").forEach((b) => b.addEventListener("click", () => {
        const m = b.dataset.menu;
        if (sel.has(m)) sel.delete(m); else sel.add(m);
        b.classList.toggle("on", sel.has(m));
      }));
      el.querySelector("#mv-go").addEventListener("click", () => {
        if (sel.size < 2) { toast("후보 메뉴를 2개 이상 골라주세요", "err"); return; }
        const gid = uid("vote");
        sendMealEvent("vote", gid, { title: el.querySelector("#mv-title").value.trim() || "메뉴 투표", options: [...sel] });
        close(); switchScreen("chat");
        toast("🗳️ 메뉴 투표를 올렸어요", "ok");
      });
    },
  });
}
function openMealPlacesSheet(menu = "") {
  const pos = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  const list = SAMPLE_RESTAURANTS.map((r) => ({ ...r, _d: haversineKm(pos.lat, pos.lng, r.lat, r.lng) }))
    .sort((a, b) => ((menu ? (Number(b.menu === menu) - Number(a.menu === menu)) : 0) || (a._d - b._d)));
  openSheet({
    title: `🍽️ 주변 식당 · 라이더 맛집${menu ? " — " + menu : ""}`,
    desc: "시범 데이터예요. <b>바이크 주차 가능 여부</b>와 위치·메뉴를 확인하고 채팅방에 공유하세요.",
    body: `<div class="place-list">${list.map((r, i) => `<div class="place-card" data-place-idx="${i}">
        <div class="pc-head"><b>${esc(r.name)}</b><span class="badge ${r.parking ? "mint" : "red"}">${r.parking ? "🅿️ 주차 가능" : "🚫 주차 불가"}</span></div>
        <div class="pc-meta">${esc(r.menu)} · ${fmtDistM(r._d)} · ${esc(r.parkingNote)}</div>
        <div class="pc-note">${esc(r.note)}</div>
        <div class="btn-row" style="margin-top:6px">
          <button class="btn btn-primary btn-sm" type="button" data-share-place="${i}">💬 이 식당 공유</button>
          <a class="btn btn-ghost btn-sm" href="${esc(kakaoMapLink(r.lat, r.lng, r.name))}" target="_blank" rel="noopener">카카오 길찾기</a>
        </div>
      </div>`).join("")}</div>
      <button class="btn btn-ghost btn-block" type="button" id="pl-custom" style="margin-top:10px">➕ 다른 식당 직접 공유</button>`,
    onMount(el, close) {
      el.querySelectorAll("[data-share-place]").forEach((b) => b.addEventListener("click", () => {
        const r = list[+b.dataset.sharePlace];
        const gid = uid("place");
        sendMealEvent("place", gid, { place: r.name, menu: r.menu, parking: r.parking, parkingNote: r.parkingNote, note: r.note, lat: r.lat, lng: r.lng });
        close(); switchScreen("chat");
        toast(`🍽️ ${r.name}을 채팅방에 공유했어요`, "ok");
      }));
      el.querySelector("#pl-custom").addEventListener("click", () => { close(); openMealPlaceForm(menu); });
    },
  });
}
function openMealPlaceForm(menu = "") {
  const pos = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  let mm = null;
  openSheet({
    title: "➕ 식당 정보 공유",
    desc: "식당 이름·메뉴·바이크 주차 가능 여부를 적어 채팅방에 공유해요.",
    body: `<div class="field"><label for="pf-name">식당 이름 <span class="req">*</span></label><input type="text" id="pf-name" maxlength="40" placeholder="예: 오금골 김치찌개"></div>
      <div class="field-row">
        <div class="field"><label for="pf-menu">대표 메뉴</label><input type="text" id="pf-menu" maxlength="30" value="${esc(menu)}" placeholder="예: 김치찌개"></div>
        <div class="field"><label for="pf-parking">바이크 주차</label><select id="pf-parking"><option value="1">🅿️ 주차 가능</option><option value="0">🚫 주차 불가</option></select></div>
      </div>
      <div class="field"><label for="pf-note">메모 (선택)</label><input type="text" id="pf-note" maxlength="80" placeholder="예: 매장 앞 2대 가능 · 점심 웨이팅"></div>
      <div class="field"><label>위치 (지도를 눌러 이동)</label><div class="mini-map" id="pf-map"></div></div>
      <div class="form-error hidden" id="pf-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="pf-go">채팅방에 공유하기</button>`,
    onMount(el, close) {
      mm = createMiniMap("pf-map", { lat: pos.lat, lng: pos.lng, color: "#E5B935" });
      el.querySelector("#pf-go").addEventListener("click", () => {
        const place = el.querySelector("#pf-name").value.trim();
        const err = el.querySelector("#pf-err");
        if (place.length < 2) { err.textContent = "식당 이름을 입력해주세요."; err.classList.remove("hidden"); return; }
        const p = mm ? mm.getPos() : pos;
        const gid = uid("place");
        sendMealEvent("place", gid, { place, menu: el.querySelector("#pf-menu").value.trim(), parking: el.querySelector("#pf-parking").value === "1", note: el.querySelector("#pf-note").value.trim(), lat: p.lat, lng: p.lng });
        close(); if (mm) mm.destroy(); switchScreen("chat");
        toast("🍽️ 식당 정보를 공유했어요", "ok");
      });
    },
  });
}
function openMealMeetupForm(menu = "") {
  const n = new Date(Date.now() + 60 * 60000);
  openSheet({
    title: "📅 밥 약속 잡기",
    desc: "“몇 시에 어디서 밥 먹자” 약속 카드를 채팅방에 띄우면 친구들이 <b>참석/패스</b>를 바로 체크해요.",
    body: `<div class="field-row">
        <div class="field"><label for="mt-time">시간 <span class="req">*</span></label><input type="time" id="mt-time" value="${fmtMin(n.getHours() * 60 + n.getMinutes())}"></div>
        <div class="field"><label for="mt-menu">메뉴</label><input type="text" id="mt-menu" maxlength="30" value="${esc(menu)}" placeholder="예: 김치찌개"></div>
      </div>
      <div class="field"><label for="mt-place">장소 <span class="req">*</span></label><input type="text" id="mt-place" maxlength="40" placeholder="예: 오금역 3번 출구 오금골 김치찌개"></div>
      <div class="field"><label for="mt-note">한마디 (선택)</label><input type="text" id="mt-note" maxlength="60" placeholder="예: 피크 끝나고 7시 반에 봐요"></div>
      <div class="form-error hidden" id="mt-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="mt-go">약속 카드 띄우기</button>`,
    onMount(el, close) {
      el.querySelector("#mt-go").addEventListener("click", () => {
        const place = el.querySelector("#mt-place").value.trim();
        const time = el.querySelector("#mt-time").value || "18:30";
        const err = el.querySelector("#mt-err");
        if (place.length < 2) { err.textContent = "장소를 입력해주세요."; err.classList.remove("hidden"); return; }
        const gid = uid("meet");
        sendMealEvent("meetup", gid, { time, place, menu: el.querySelector("#mt-menu").value.trim(), note: el.querySelector("#mt-note").value.trim(), dateLabel: "오늘" });
        close(); switchScreen("chat");
        toast("📅 밥 약속 카드를 띄웠어요", "ok");
      });
    },
  });
}
async function sendMealEvent(g, gid, extra = {}) {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return null; }
  const ev = { t: "meal", g, gid: gid || uid("meal"), from: S.profile.id, name: S.profile.name, at: Date.now(), ...extra };
  handleV3Event(ev);
  try { await S.backend.sendRaw?.(ev); } catch (e) { toast("전송 실패: " + e.message, "err"); }
  return ev;
}
function castMealVote(gid, opt) {
  S.mealVotes[gid] = opt;
  sendMealEvent("vote-cast", gid, { pick: opt });
  toast(`🗳️ ${opt}에 투표했어요`, "ok");
}
function castMealRsvp(gid, v) {
  S.rsvp[gid] = v;
  sendMealEvent("rsvp", gid, { rsvp: v === "yes" ? "yes" : "no" });
  toast(v === "yes" ? "🙋 참석으로 체크했어요" : "🙅 패스로 체크했어요", "ok");
}
function mealEvents(gid, msgs) { return msgs.filter((m) => m.kind === "meal" && m.gid === gid).map((m) => ({ ...m, ev: m.data || {} })); }
function mealToastText(m) {
  const d = m.data || {};
  if (m.g === "vote") return `메뉴 투표 — ${d.title || ""}`;
  if (m.g === "place") return `식당 공유 — ${d.place || ""}`;
  if (m.g === "meetup") return `밥 약속 ${d.time || ""} · ${d.place || ""}`;
  if (m.g === "rsvp") return d.rsvp === "yes" ? "밥 약속 참석!" : "밥 약속 패스";
  return "밥 메뉴·약속";
}
function mealMessageHTML(gid, msgs) {
  const evs = mealEvents(gid, msgs);
  const first = evs[0];
  if (!first) return "";
  const d = first.ev; const g = first.g; const mine = !!first.mine;
  const time = fmtTime(first.at);
  let body = ""; let title = "";
  if (g === "vote") {
    title = `🗳️ ${d.title || "메뉴 투표"}`;
    const tally = {};
    for (const opt of (d.options || [])) tally[opt] = { votes: [], pickers: [] };
    let myPick = null;
    for (const e of evs) {
      if (e.g === "vote-cast" && e.ev.pick && tally[e.ev.pick]) {
        tally[e.ev.pick].votes.push(e.from); tally[e.ev.pick].pickers.push(e.name);
        if (e.from === S.profile.id) myPick = e.ev.pick;
      }
    }
    const total = Object.values(tally).reduce((a, x) => a + x.votes.length, 0);
    body = `<div class="mv-list">${Object.entries(tally).map(([opt, x]) => {
      const pct = total ? Math.round((x.votes.length / total) * 100) : 0;
      return `<button class="mv-opt ${myPick === opt ? "mine" : ""}" type="button" data-action="meal-vote" data-gid="${esc(gid)}" data-opt="${esc(opt)}" data-allow-touch="1">
        <span class="mv-name">${esc(opt)}${myPick === opt ? " ✓" : ""}</span><span class="mv-bar"><i style="width:${pct}%"></i></span><span class="mv-cnt">${x.votes.length}표</span>
      </button>`;
    }).join("")}</div><div class="gm-hint">${total ? `총 ${total}표 · 탭해서 투표` : "탭해서 첫 투표를 해주세요"}</div>`;
  } else if (g === "place") {
    title = "🍽️ 식당 공유";
    body = `<div class="mp-place"><b>${esc(d.place || "")}</b><span class="badge ${d.parking ? "mint" : "red"}">${d.parking ? "🅿️ 주차 가능" : "🚫 주차 불가"}</span></div>
      <div class="mp-meta">${d.menu ? esc(d.menu) + " · " : ""}${esc(d.parkingNote || d.note || "")}</div>
      <div class="btn-row" style="margin-top:6px">
        <button class="btn btn-primary btn-sm" type="button" data-action="meal-map" data-id="${esc(gid)}" data-allow-touch="1">🗺️ 지도에서 보기</button>
        <a class="btn btn-ghost btn-sm" href="${esc(kakaoMapLink(d.lat, d.lng, d.place))}" target="_blank" rel="noopener">카카오 길찾기</a>
      </div>`;
  } else if (g === "meetup") {
    title = "📅 밥 약속";
    const rsvps = {};
    for (const e of evs) if (e.g === "rsvp") rsvps[e.from] = { name: e.name, v: e.ev.rsvp };
    const yes = Object.values(rsvps).filter((x) => x.v === "yes");
    const no = Object.values(rsvps).filter((x) => x.v === "no");
    const my = rsvps[S.profile.id]?.v;
    body = `<div class="mm-time">🕒 ${esc(d.time || "")} ${d.dateLabel ? "· " + esc(d.dateLabel) : ""}</div>
      <div class="mm-place">📍 ${esc(d.place || "")}${d.menu ? " · " + esc(d.menu) : ""}</div>
      ${d.note ? `<div class="mp-meta">💬 ${esc(d.note)}</div>` : ""}
      <div class="mm-rsvp"><span class="badge green">참석 ${yes.length}${yes.length ? " · " + yes.map((x) => esc(x.name)).join(", ") : ""}</span>${no.length ? `<span class="badge">패스 ${no.length}</span>` : ""}</div>
      <div class="btn-row" style="margin-top:6px">
        <button class="btn ${my === "yes" ? "btn-green" : "btn-ghost"} btn-sm" type="button" data-action="meal-rsvp" data-gid="${esc(gid)}" data-v="yes" data-allow-touch="1">🙋 참석</button>
        <button class="btn ${my === "no" ? "btn-danger" : "btn-ghost"} btn-sm" type="button" data-action="meal-rsvp" data-gid="${esc(gid)}" data-v="no" data-allow-touch="1">🙅 패스</button>
      </div>`;
  }
  return `<div class="msg-row ${mine ? "mine" : ""}" data-meal-gid="${esc(gid)}">
    <div class="msg-col" style="max-width:88%">
      <div class="msg-game msg-meal">
        <div class="mg-head"><span>${esc(title)}</span><span class="mg-by">${mine ? "내가" : esc(first.name)} · ${time}</span></div>
        ${body}
      </div>
      <div class="msg-time">${time}</div>
    </div>
  </div>`;
}

/* ── 11. 바이크 소모품 · 정비 주기 알림 ── */
function checkMaintAlerts() {
  const items = maintItems(S.bike.totalKm, S.bike.lastService);
  let changed = false;
  for (const it of items) {
    const k80 = `${it.key}80`, k100 = `${it.key}100`;
    if (it.level === "due" && !S.bike.notified[k100]) {
      S.bike.notified[k100] = Date.now(); changed = true;
      toast(`🔧 ${it.name} 교체 시기예요 (${Math.round(it.pct * 100)}% · 누적 ${fmtKm(S.bike.totalKm)}km)`, "err");
      vibrate([80, 60, 80]);
    } else if (it.level === "soon" && !S.bike.notified[k80]) {
      S.bike.notified[k80] = Date.now(); changed = true;
      toast(`🟠 ${it.name} 교체 임박 (${Math.round(it.pct * 100)}%) — ${fmtKm(it.remain)}km 남았어요`);
      vibrate(40);
    }
  }
  if (changed) { saveBike(); if (S.screen === "hub") renderHub(); }
  return items;
}
function nextMaintSub() {
  const items = maintItems(S.bike.totalKm, S.bike.lastService);
  const sorted = [...items].sort((a, b) => b.pct - a.pct);
  const top = sorted[0];
  if (!top) return "누적 주행거리 기준";
  if (top.level === "due") return `${top.name} 교체 시기! (${Math.round(top.pct * 100)}%)`;
  if (top.level === "soon") return `${top.name} ${Math.round(top.pct * 100)}% · ${fmtKm(top.remain)}km 남음`;
  return `다음 정비 ${top.name} ${Math.round(top.pct * 100)}%`;
}
function openMaintSheet() {
  const items = maintItems(S.bike.totalKm, S.bike.lastService);
  const inquiry = [
    "[맥시멈 모빌리티 정비·렌탈 문의]",
    `- 바이크: ${S.profile.bike || "미입력"}`,
    `- 누적 주행거리: ${fmtKm(S.bike.totalKm)}km`,
    `- 정비 항목: ${items.filter((i) => i.level !== "ok").map((i) => `${i.name} ${Math.round(i.pct * 100)}%`).join(", ") || "정기 점검"}`,
    `- 라이더: ${S.profile.name}`,
  ].join("\n");
  openSheet({
    title: "🔧 바이크 정비 주기",
    desc: "GPS 누적 주행거리 기준으로 소모품 교체 시기를 <b>80%·100%</b>에 알려드려요. 맥시멈 모빌리티 정비·렌탈 문의로 바로 연결할 수 있어요.",
    body: `
      <div class="mt-total"><span>누적 주행거리</span><b>${fmtKm(S.bike.totalKm)}<small>km</small></b></div>
      <div class="mt-list">${items.map((it) => `
        <div class="mt-item ${it.level}" data-maint-key="${it.key}">
          <div class="mt-head"><span class="mt-emoji">${it.emoji}</span><b>${it.name}</b><span class="badge ${it.level === "due" ? "red" : it.level === "soon" ? "orange" : "mint"}">${Math.round(it.pct * 100)}%${it.level === "due" ? " · 교체" : it.level === "soon" ? " · 임박" : ""}</span></div>
          <div class="mt-bar"><i style="width:${Math.round(it.pct * 100)}%"></i></div>
          <div class="mt-sub">${Math.round(it.used)}km / ${fmtInt(it.km)}km 주기 · ${it.remain > 0 ? `${fmtKm(it.remain)}km 남음` : "교체 시기 도달"} · ${it.note}</div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="maint-done" data-key="${it.key}" data-allow-touch="1">✓ 정비 완료 처리</button>
        </div>`).join("")}</div>
      <div class="field-row" style="align-items:flex-end">
        <div class="field" style="margin-bottom:0"><label for="mt-km">계기판 주행거리 직접 입력(km)</label><input type="number" id="mt-km" inputmode="decimal" placeholder="${Math.round(S.bike.totalKm)}"></div>
        <button class="btn btn-ghost btn-sm" type="button" id="mt-km-save" style="flex:0 0 auto">저장</button>
      </div>
      <div class="card tight flat" style="margin-top:10px">
        <div class="card-head" style="margin-bottom:6px"><h3>🛠️ 맥시멈 모빌리티 정비·렌탈 문의</h3></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.6">가락동 센터: 서울 송파구 송이로21길 41 1층 101호 (경찰병원역 도보 8분)</div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-primary btn-sm" type="button" id="mt-copy">📋 문의 문구 복사</button>
          <a class="btn btn-ghost btn-sm" href="https://yg8bae-beep.github.io/mobility/" target="_blank" rel="noopener">모빌리티 안내</a>
          <a class="btn btn-ghost btn-sm" href="https://map.kakao.com/link/search/${encodeURIComponent("맥시멈 모빌리티 가락동")}" target="_blank" rel="noopener">카카오 길찾기</a>
        </div>
      </div>`,
    onMount(el) {
      el.querySelector("#mt-km-save").addEventListener("click", () => {
        const v = Number(el.querySelector("#mt-km").value);
        if (!(v >= 0)) { toast("주행거리를 입력해주세요", "err"); return; }
        S.bike.totalKm = v; S.bike.notified = {}; saveBike(); checkMaintAlerts();
        closeSheet(); openMaintSheet(); renderHub();
        toast(`누적 주행거리를 ${fmtKm(v)}km로 설정했어요`, "ok");
      });
      el.querySelector("#mt-copy").addEventListener("click", async () => {
        const ok = await copyText(inquiry);
        toast(ok ? "정비 문의 문구를 복사했어요 — 문자·카톡에 붙여넣으세요" : "복사 실패", ok ? "ok" : "err");
      });
    },
  });
}
function markMaintDone(key) {
  const it = BIKE_CYCLES.find((c) => c.key === key);
  if (!it) return;
  S.bike.lastService[key] = S.bike.totalKm;
  delete S.bike.notified[`${key}80`]; delete S.bike.notified[`${key}100`];
  S.bike.history = [{ key, name: it.name, at: Date.now(), km: S.bike.totalKm }, ...(S.bike.history || [])].slice(0, 30);
  saveBike(); checkMaintAlerts(); closeSheet(); openMaintSheet(); renderHub();
  toast(`✓ ${it.name} 정비 완료 (${fmtKm(S.bike.totalKm)}km)`, "ok");
}

/* ── 12. 위치·시간 자동 증거 타임라인 + 사진 워터마크 ── */
function saveEvidence() { saveJSON(LS.evidence, S.evidence.slice(0, 400)); }
async function fillAddressAsync(e) {
  if (!e || e._addrBusy) return "";
  e._addrBusy = true;
  try {
    const cache = loadJSON("rider_geocache_v1", {}) || {};
    const ck = `${(+e.lat).toFixed(4)},${(+e.lng).toFixed(4)}`;
    if (cache[ck]) { e.address = cache[ck]; S.lastAddress = cache[ck]; saveEvidence(); return cache[ck]; }
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${e.lat}&lon=${e.lng}&accept-language=ko&zoom=18`, { headers: { Accept: "application/json" } });
    if (!res.ok) return "";
    const j = await res.json();
    const a = j.display_name ? String(j.display_name).split(",").slice(0, 3).join(" ").trim() : (j.name || "");
    if (a) {
      e.address = a; S.lastAddress = a; cache[ck] = a;
      saveJSON("rider_geocache_v1", cache); saveEvidence();
      if (S._rerenderEvidence) S._rerenderEvidence();
    }
    return a;
  } catch (err) { return ""; } finally { e._addrBusy = false; }
}
function addEvidencePoint(fields = {}) {
  if (fields.lat == null || fields.lng == null) return null;
  const e = { id: uid("ev"), at: fields.at || Date.now(), kind: fields.kind || "move", lat: fields.lat, lng: fields.lng, speed: Math.round(fields.speed || 0), address: fields.address || "", note: fields.note || "" };
  S.evidence.unshift(e);
  if (S.evidence.length > 400) S.evidence.length = 400;
  saveEvidence();
  if (!e.address) fillAddressAsync(e);
  if (S.screen === "hub") renderHub();
  if (S._rerenderEvidence) S._rerenderEvidence();
  return e;
}
function autoEvidenceFromPos(pos, now) {
  if (!S.driving || !pos || pos.lat == null) return;
  const speed = +pos.speed || 0;
  if (speed < 4) {
    if (!S._stopSince) { S._stopSince = now; S._stopLogged = false; }
    if (now - S._stopSince >= 30000 && !S._stopLogged) {
      S._stopLogged = true;
      addEvidencePoint({ at: S._stopSince, kind: "stop", lat: pos.lat, lng: pos.lng, speed: 0, note: "정차 감지" });
      S._lastEvAt = now; S._lastEvPos = [pos.lat, pos.lng];
    }
  } else {
    if (S._stopSince) {
      if (now - S._stopSince >= 10000 && !S._stopLogged) {
        addEvidencePoint({ at: S._stopSince, kind: "stop", lat: pos.lat, lng: pos.lng, speed: 0, note: `약 ${Math.max(1, Math.round((now - S._stopSince) / 1000))}초 정차` });
      }
      S._stopSince = null; S._stopLogged = false;
    }
    const last = S._lastEvPos;
    const moved = last ? haversineKm(last[0], last[1], pos.lat, pos.lng) * 1000 : 9999;
    if (!S._lastEvAt || now - S._lastEvAt >= 60000 || moved >= 150) {
      addEvidencePoint({ at: now, kind: "move", lat: pos.lat, lng: pos.lng, speed });
      S._lastEvAt = now; S._lastEvPos = [pos.lat, pos.lng];
    }
  }
}
function recordEvidenceNow(note = "수동 기록") {
  const pos = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  const e = addEvidencePoint({ at: Date.now(), kind: "move", lat: pos.lat, lng: pos.lng, speed: Math.round(pos.speed || 0), note, address: S.lastAddress || "" });
  if (e) toast("📍 현재 위치와 시각을 타임라인에 기록했어요", "ok");
  return e;
}
function evidenceListHTML() {
  const todayK = S.today.date; const cut = bizCutoff();
  const items = S.evidence.filter((e) => bizKeyFor(e.at, cut) === todayK).slice(0, 40);
  if (!items.length) return `<div class="log-empty">오늘 기록된 위치·시각 증거가 없어요. 운행을 시작하면 정차·이동 지점이 자동으로 쌓여요.</div>`;
  return items.map((e) => `<div class="ev-item ${e.kind}" data-ev-id="${esc(e.id)}">
      <div class="ev-time">${fmtStampShort(e.at)}</div>
      <div class="ev-body"><div class="ev-kind">${e.kind === "stop" ? "🛑 정차" : "🏍️ 이동"}${e.speed ? ` · ${e.speed}km/h` : ""}${e.note ? ` · ${esc(e.note)}` : ""}</div>
      <div class="ev-addr">${esc(e.address || "주소 확인 중…")} <span>${coordText(e.lat, e.lng)}</span></div></div>
    </div>`).join("");
}
function openEvidenceSheet() {
  const todayK = S.today.date; const cut = bizCutoff();
  const count = S.evidence.filter((e) => bizKeyFor(e.at, cut) === todayK).length;
  openSheet({
    title: "📸 위치·시간 자동 증거 타임라인",
    desc: "운행 중에는 <b>GPS 위치·정차 시각·주소</b>를 백그라운드로 자동 기록해 미수령 방어용 동선·시각 증거를 남겨요. 필요할 때 직접 촬영하거나 갤러리 사진을 불러오면 <b>시각·GPS 주소 워터마크 증거 이미지</b>로 저장돼요.",
    body: `
      <div class="ev-actions btn-row">
        <button class="btn btn-primary btn-sm" type="button" id="ev-now">📍 현재 위치 기록</button>
        <button class="btn btn-green btn-sm" type="button" id="ev-wm">📸 사진 워터마크</button>
        <button class="btn btn-ghost btn-sm" type="button" id="ev-copy">📋 타임라인 복사</button>
      </div>
      <div class="section-title" style="margin-top:6px"><h2>오늘 타임라인</h2><span class="sub" id="ev-count" style="font-size:11px;color:var(--muted)">${count}건</span></div>
      <div class="ev-list" id="ev-list">${evidenceListHTML()}</div>`,
    onMount(el) {
      S._rerenderEvidence = () => {
        const box = $("#ev-list"); if (box) box.innerHTML = evidenceListHTML();
        const cnt = $("#ev-count"); if (cnt) cnt.textContent = `${S.evidence.filter((e) => bizKeyFor(e.at, cut) === todayK).length}건`;
      };
      el.querySelector("#ev-now").addEventListener("click", () => recordEvidenceNow());
      el.querySelector("#ev-wm").addEventListener("click", () => { S._rerenderEvidence = null; closeSheet(); openWatermarkSheet(); });
      el.querySelector("#ev-copy").addEventListener("click", async () => {
        const lines = S.evidence.filter((e) => bizKeyFor(e.at, cut) === todayK).slice(0, 60).map(evidenceText);
        const ok = await copyText(lines.join("\n") || "기록 없음");
        toast(ok ? `타임라인 ${lines.length}건을 복사했어요` : "복사 실패", ok ? "ok" : "err");
      });
    },
  });
}
function toLocalInput(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function wmMetaFromForm(el) {
  const pos = (S.myPos && S.myPos.lat != null) ? S.myPos : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  const tVal = el.querySelector("#wm-time").value;
  const ts = tVal ? new Date(tVal).getTime() : Date.now();
  const addr = el.querySelector("#wm-addr").value.trim();
  const note = el.querySelector("#wm-note").value.trim();
  const lines = [
    `🕒 ${fmtStamp(ts)}`,
    `📍 ${coordText(pos.lat, pos.lng)}`,
    addr ? `🏠 ${addr}` : "🏠 주소 확인 중… (자동 저장됨)",
    note ? `📝 ${note}` : null,
    "🏍️ 맥시멈 라이더 v3.0 · 위치·시간 자동 증거",
  ].filter(Boolean);
  return { ts, pos, addr, note, lines };
}
function drawWatermarkForTest() {
  const c = document.createElement("canvas");
  const src = document.createElement("canvas"); src.width = 800; src.height = 600;
  const sx = src.getContext("2d"); sx.fillStyle = "#7a8a99"; sx.fillRect(0, 0, 800, 600); sx.fillStyle = "#fff"; sx.fillRect(100, 100, 260, 180);
  const pos = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  const lines = [`🕒 ${fmtStamp(Date.now())}`, `📍 ${coordText(pos.lat, pos.lng)}`, "🏠 서울특별시 송파구 오금동", "📝 테스트 워터마크", "🏍️ 맥시멈 라이더 v3.0 · 위치·시간 자동 증거"];
  const size = drawWatermark(c, src, { title: "📍 배달 증거 기록 · 맥시멈 라이더", lines });
  const url = c.toDataURL("image/jpeg", 0.9);
  return { ...size, dataUrlLen: url.length, prefix: url.slice(0, 30), lines, dataUrl: url };
}
function openWatermarkSheet() {
  const pos = (S.myPos && S.myPos.lat != null) ? S.myPos : (S.evidence[0] ? { lat: S.evidence[0].lat, lng: S.evidence[0].lng } : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] });
  const now = Date.now();
  let srcImg = null, outDataUrl = "", outName = "";
  openSheet({
    title: "📸 사진 워터마크 증거",
    desc: "직접 촬영하거나 갤러리의 배달 완료 사진을 불러오면 <b>촬영 시각 · GPS 좌표 · 주소</b>를 사진에 합쳐 증거 이미지로 저장해요. 사진은 휴대폰 밖으로 나가지 않아요.",
    body: `
      <div class="wm-pick">
        <label class="btn btn-primary btn-block wm-file"><input type="file" accept="image/*" capture="environment" id="wm-cam" style="display:none">📷 직접 촬영</label>
        <label class="btn btn-ghost btn-block wm-file"><input type="file" accept="image/*" id="wm-gal" style="display:none">🖼️ 갤러리에서 불러오기</label>
      </div>
      <div class="field-row">
        <div class="field"><label for="wm-time">촬영 시각</label><input type="datetime-local" id="wm-time" value="${toLocalInput(now)}"></div>
        <div class="field"><label for="wm-addr">주소</label><input type="text" id="wm-addr" maxlength="60" value="${esc(S.lastAddress || "")}" placeholder="현재 위치 주소 자동 확인"></div>
      </div>
      <div class="field"><label for="wm-note">메모 (선택)</label><input type="text" id="wm-note" maxlength="60" placeholder="예: OO아파트 101동 현관 앞 배달 완료"></div>
      <div class="wm-preview hidden" id="wm-preview-wrap"><img id="wm-preview" alt="워터마크 미리보기"></div>
      <div class="form-error hidden" id="wm-err"></div>
      <button class="btn btn-green btn-lg btn-block hidden" type="button" id="wm-save">💾 증거 이미지 저장</button>
      <p class="form-note">워터마크에는 촬영 시각·GPS 위경도·주소·메모가 들어가요. 주소는 OpenStreetMap 기준이며 현장과 다를 수 있어요.</p>`,
    onMount(el) {
      const err = el.querySelector("#wm-err");
      const previewWrap = el.querySelector("#wm-preview-wrap"); const preview = el.querySelector("#wm-preview"); const saveBtn = el.querySelector("#wm-save");
      const showErr = (m) => { err.textContent = m; err.classList.remove("hidden"); };
      const loadFile = (file) => {
        if (!file) return;
        err.classList.add("hidden");
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          srcImg = img;
          if (!el.querySelector("#wm-addr").value && S.lastAddress) el.querySelector("#wm-addr").value = S.lastAddress;
          const canvas = document.createElement("canvas");
          const meta = wmMetaFromForm(el);
          drawWatermark(canvas, img, { lines: meta.lines });
          outDataUrl = canvas.toDataURL("image/jpeg", 0.9);
          preview.src = outDataUrl; previewWrap.classList.remove("hidden"); saveBtn.classList.remove("hidden");
          const d = new Date(meta.ts);
          outName = `맥시멈라이더_증거_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}.jpg`;
          URL.revokeObjectURL(url);
        };
        img.onerror = () => showErr("이미지를 불러올 수 없어요. 다른 사진을 선택해주세요.");
        img.src = url;
      };
      el.querySelector("#wm-cam").addEventListener("change", (e) => loadFile(e.target.files && e.target.files[0]));
      el.querySelector("#wm-gal").addEventListener("change", (e) => loadFile(e.target.files && e.target.files[0]));
      saveBtn.addEventListener("click", () => {
        if (!outDataUrl) return;
        const b64 = outDataUrl.split(",")[1];
        if (S.native && typeof S.native.saveImage === "function") {
          try {
            const res = S.native.saveImage(b64, outName);
            if (res) { toast("💾 사진 앱 > Pictures/맥시멈라이더에 저장했어요", "ok"); return; }
          } catch (e) { /* fall through */ }
        }
        try {
          const a = document.createElement("a"); a.href = outDataUrl; a.download = outName;
          document.body.appendChild(a); a.click(); a.remove();
          toast("💾 증거 이미지를 내려받았어요", "ok");
        } catch (e) { showErr("저장에 실패했어요: " + e.message); }
      });
    },
  });
}

/* ── 13. 비·눈 30분 전 기상 알림 & 피크 타임·쉼터 ── */
async function checkWeather(force = false) {
  const pos = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  try {
    const w = await fetchPrecip(pos.lat, pos.lng);
    S.weather = w; S.weatherErr = null;
    saveJSON(LS.weather, w);
    if (w.soon && w.first && (force || Date.now() - S.weatherAlertAt > 90 * 60000)) {
      S.weatherAlertAt = Date.now();
      showPrefAlert(w.first.snow && !w.first.rain ? "눈" : "비", w.first.minutes);
    }
    if (S._rerenderWeather) S._rerenderWeather();
    return w;
  } catch (e) {
    S.weatherErr = String(e.message || e);
    if (S._rerenderWeather) S._rerenderWeather();
    return null;
  }
}
function showPrefAlert(what, minutes) {
  const title = `${what === "눈" ? "❄️" : "🌧️"} ${minutes <= 1 ? "곧" : minutes + "분 뒤"} ${what}가 와요!`;
  const sub = what === "눈" ? "미끄럼 주의 · 장갑·우비 챙기고 감속 운행하세요 (30분 전 알림)" : "우비·방수 가방 챙기고 감속 운행하세요 (30분 전 알림)";
  const el = $("#alert-banner");
  if (el) {
    el.dataset.type = "arrived"; el.classList.remove("hidden", "departed"); el.classList.add("arrived");
    $("#alert-banner-ico").textContent = what === "눈" ? "❄️" : "🌧️";
    $("#alert-banner-title").textContent = title;
    $("#alert-banner-sub").textContent = sub;
    el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
    clearTimeout(S.alertTimer);
    S.alertTimer = setTimeout(hideAlertBanner, 12000);
  }
  toast(`${title} ${sub}`, "ok");
  vibrate([80, 60, 80, 60, 80]);
  try { if ("Notification" in window && Notification.permission === "granted") new Notification("맥시멈 라이더 · 기상 알림", { body: title + " · " + sub, tag: "precip-alert" }); } catch (e) { /* ignore */ }
  S.lastPrecipAlert = { title, sub, at: Date.now() };
}
function weatherSheetHTML() {
  const w = S.weather; const now = new Date();
  const peak = currentPeak(now); const next = nextPeak(now);
  const pos = S.myPos || null;
  let wCard = `<div class="log-empty">날씨를 불러오는 중…</div>`;
  if (S.weatherErr && !w) wCard = `<div class="log-empty">날씨를 불러올 수 없어요 (${esc(S.weatherErr)}) — 인터넷 연결을 확인해주세요.</div>`;
  else if (w) {
    const f = w.first;
    const rainTxt = f ? `${f.snow && !f.rain ? "❄️ 눈" : "🌧️ 비"} 예정 · ${f.minutes <= 1 ? "곧 시작" : f.minutes + "분 뒤"} (${fmtTime(f.at)})` : "오늘 남은 시간 강수 예보 없음";
    wCard = `<div class="wt-now"><span class="wt-temp">${w.temp != null ? Math.round(w.temp) + "°" : "--°"}</span><div><div class="wt-line"><b>${rainTxt}</b></div><div class="wt-sub">오늘 최대 강수확률 ${w.todayMaxProb != null ? w.todayMaxProb + "%" : "-"} · ${w.soon ? "☔ 30분 안에 강수 — 우비·방수 챙기세요!" : "비·눈 30분 전 알림 켜짐"}${w.fetchedAt ? " · " + fmtTime(w.fetchedAt) + " 갱신" : ""}</div></div></div>`;
  }
  const peakRows = PEAK_TIMES.map((p) => `<div class="pk-row ${peak && peak.key === p.key ? "on" : ""}"><span>${p.emoji}</span><div style="flex:1"><b>${p.label} ${fmtMin(p.start)}~${fmtMin(p.end)}</b><div class="wt-sub">${p.note}</div></div>${peak && peak.key === p.key ? '<span class="badge orange">지금 피크!</span>' : ""}</div>`).join("");
  const shelters = SHELTERS.map((s) => {
    const d = pos ? haversineKm(pos.lat, pos.lng, s.lat, s.lng) * 1000 : null;
    return `<div class="sh-row"><span>🏠</span><div style="flex:1;min-width:0"><b>${esc(s.name)}</b><div class="wt-sub">${esc(s.note)} · ${esc(s.hours)}${d != null ? ` · ${fmtDistM(d / 1000)}` : ""}</div></div><a class="btn btn-ghost btn-sm" href="${esc(kakaoMapLink(s.lat, s.lng, s.name))}" target="_blank" rel="noopener">길찾기</a></div>`;
  }).join("");
  return `
    <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🌦️ 날씨 · 비·눈 30분 전 알림</h3><button class="btn btn-ghost btn-sm" type="button" id="wt-refresh">🔄 새로고침</button></div>${wCard}</div>
    <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🔥 피크 타임</h3><span class="sub">${peak ? "지금 피크 타임!" : next ? `다음 피크 ${next.emoji} ${fmtMin(next.start)} (${Math.floor(next.diff / 60)}시간 ${next.diff % 60}분 뒤)` : ""}</span></div>${peakRows}<div class="wt-sub" style="margin-top:6px">피크 구간: 오금역·경찰병원역·가락시장역 상권 · ${peak ? "지금이 가장 바쁜 시간이에요 🏃" : "쉬면서 다음 피크를 준비해요"}</div></div>
    <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🛋️ 이동노동자 쉼터</h3><span class="sub">시범 데이터 · 방문 전 확인</span></div>${shelters}</div>`;
}
function bindWeatherSheet(el) {
  const btn = el.querySelector("#wt-refresh");
  if (btn) btn.onclick = () => { btn.textContent = "불러오는 중…"; checkWeather(true); };
}
function openWeatherSheet() {
  openSheet({
    title: "🌧️ 날씨 · 피크 타임 · 쉼터",
    desc: "비·눈이 예보되면 <b>30분 전에</b> 미리 알려드려요. 지금 피크 타임과 근처 이동노동자 쉼터도 한눈에 봐요.",
    body: `<div id="wt-body">${weatherSheetHTML()}</div>`,
    onMount(el) {
      S._rerenderWeather = () => { const b = $("#wt-body"); if (b) { b.innerHTML = weatherSheetHTML(); bindWeatherSheet(el); } };
      bindWeatherSheet(el);
      checkWeather(false);
    },
  });
}

/* ── 더보기 허브 ── */
function renderHubToday() {
  const t = ledgerTotalsFor(S.today.date);
  const el = $("#hub-today");
  if (el) el.innerHTML = `<b>${t.deliveries.length}</b>건 · <b>${fmtInt(t.income)}</b>원`;
}
function peakSub() {
  const p = currentPeak(new Date()); const n = nextPeak(new Date());
  if (p) return `지금 ${p.label}! · 다음 ${n ? fmtMin(n.start) : ""}`;
  return n ? `다음 피크 ${fmtMin(n.start)} · 쉼터 ${SHELTERS.length}곳` : `쉼터 ${SHELTERS.length}곳`;
}
function renderHub() {
  const t = ledgerTotalsFor(S.today.date);
  const cut = bizCutoff();
  const todayEl = $("#hub-today");
  if (todayEl) todayEl.innerHTML = `<b>${t.deliveries.length}</b>건 · <b>${fmtInt(t.income)}</b>원`;
  const biz = $("#hub-biz-line");
  if (biz) biz.textContent = `영업일 ${bizDayShort(S.today.date)} · ${cut === 0 ? "00:00" : String(cut).padStart(2, "0") + ":00"} 기준 (${cut === 0 ? "23:59" : String(cut - 1).padStart(2, "0") + ":59"} 마감)`;
  const grid = $("#hub-grid");
  if (!grid) return;
  const tips = tipsFromMessages().length;
  const tiles = [
    { ico: "💵", title: "자동 가계부", sub: `오늘 ${t.deliveries.length}건 · ${fmtInt(t.income)}원`, action: "open-payday" },
    { ico: "👥", title: "친구 비교", sub: "오늘·이번 주 안전운행 점수", action: "open-compare" },
    { ico: "🎲", title: "내기·미니게임", sub: "룰렛·사다리·주사위·가위바위보", action: "open-games" },
    { ico: "🍚", title: "밥 메뉴·약속", sub: "메뉴 룰렛·식당·밥 약속", action: "open-meal" },
    { ico: "🆘", title: "1초 SOS", sub: "사고·펑크·방전 긴급 요청", action: "sos-open" },
    { ico: "🔧", title: "정비 주기", sub: nextMaintSub(), action: "open-maint" },
    { ico: "📸", title: "증거 타임라인", sub: `자동 기록 ${S.evidence.length}건 · 사진 워터마크`, action: "open-evidence" },
    { ico: "🌧️", title: "날씨·피크·쉼터", sub: peakSub(), action: "open-weather" },
    { ico: "🏢", title: "건물·뒷문 팁", sub: tips ? `공유 ${tips}곳 · 추천/비추천 투표` : "기피 건물·공동현관 팁 공유", action: "open-tips" },
    { ico: "💰", title: "입금 예정·대조", sub: "배민 +3영업일 · 주간→금요일", action: "open-payday" },
  ];
  grid.innerHTML = tiles.map((tl) => `<button class="hub-tile" type="button" data-action="${tl.action}" data-allow-touch="1">
      <div class="ht-ico">${tl.ico}</div><div class="ht-title">${esc(tl.title)}</div><div class="ht-sub">${esc(tl.sub)}</div>
    </button>`).join("");
  const nb = $("#hub-native-badge"), nd = $("#hub-native-desc");
  if (nb && nd) {
    if (S.native) {
      const notiOk = !!safeNative("hasNotificationAccess");
      const ovOk = !!safeNative("hasOverlayPermission");
      nb.textContent = "네이티브 연결"; nb.className = "badge mint";
      nd.innerHTML = `알림 읽기 권한 ${notiOk ? "✓ 켜짐" : "꺼짐(선택)"} · 다른 앱 위 표시 ${ovOk ? "✓ 켜짐" : "꺼짐"} · 걸음수/가속도 센서 ${S.sensor.at ? "작동 중" : "대기"}<br>알림 읽기는 <b>순수 알림 읽기만</b> 하며 대리 클릭·화면 제어(접근성)는 하지 않아요.`;
    } else {
      nb.textContent = "웹 미리보기"; nb.className = "badge";
      nd.innerHTML = `웹앱에서는 알림 읽기·플로팅 상태창·백그라운드 센서가 브라우저 제한으로 동작하지 않아요. <b>안드로이드 APK</b>에서 그대로 켜져요.`;
    }
  }
}

/* ── 네이티브 전용 기능 안내 시트 ── */
function safeNative(fn, ...args) {
  try { return S.native && typeof S.native[fn] === "function" ? S.native[fn](...args) : null; } catch (e) { return null; }
}
function openNativePermSheet() {
  if (!S.native) {
    openSheet({
      title: "📱 알림 읽기 · 자동 가계부",
      desc: "이 기능은 맥시멈 라이더 <b>안드로이드 APK</b>에서 동작해요. 알림 접근 권한(선택)을 켜면 배달 완료 알림을 읽어 오늘 건수·수익을 자동 기록해요.",
      body: `<div class="log-empty">접근성(대리 클릭) 권한은 쓰지 않고, <b>알림 내용 읽기만</b> 합니다.<br>APK 설치 후 ‘더보기 → 알림 읽기 권한’에서 켤 수 있어요.</div>`,
    });
    return;
  }
  openSheet({
    title: "📲 알림 읽기 자동 가계부",
    desc: "배민커넥트·쿠팡이츠·BRP의 <b>배달 완료 알림</b>을 읽어 오늘 건수·수익을 자동으로 기록해요. 접근성·대리 클릭은 쓰지 않고 <b>알림 내용 읽기만</b> 하는 선택 권한이에요.",
    body: `<div class="card tight flat"><div class="card-head" style="margin-bottom:4px"><h3>현재 상태</h3><span class="badge ${safeNative("hasNotificationAccess") ? "mint" : "orange"}">${safeNative("hasNotificationAccess") ? "켜짐" : "꺼짐"}</span></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted)">알림 접근 권한을 켜면 앱이 꺼져 있어도 완료 알림이 큐에 쌓이고, 앱을 열면 자동으로 가계부에 기록돼요.</div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-primary btn-sm" type="button" id="np-open">알림 접근 권한 설정 열기</button>
          <button class="btn btn-ghost btn-sm" type="button" id="np-test">테스트 알림 1건 기록</button>
        </div></div>`,
    onMount(el, close) {
      el.querySelector("#np-open").addEventListener("click", () => { try { S.native.openNotificationAccessSettings(); } catch (e) { toast("설정 화면을 열 수 없어요: " + e.message, "err"); } close(); });
      el.querySelector("#np-test").addEventListener("click", () => { onNativeNotifications([{ pkg: "com.baemin.connect", title: "배민커넥트", text: "배달 완료! 4,500원 적립되었습니다", at: Date.now() }]); });
    },
  });
}
function openOverlaySheet() {
  if (!S.native) {
    openSheet({
      title: "🪟 미니 플로팅 상태창",
      desc: "배민·티맵을 켜 둔 채로 화면 구석의 <b>반투명 알약 창</b>에서 오늘 건수·수익을 보고, 원터치로 무전 말하기를 해요. <b>안드로이드 APK</b>에서 동작해요.",
      body: `<div class="log-empty">APK에서 ‘다른 앱 위에 표시’ 권한을 허용하면 켜져요.<br>현재 표시 내용: <b>${esc(overlayText())}</b></div>`,
    });
    return;
  }
  const running = !!safeNative("isOverlayRunning");
  const perm = !!safeNative("hasOverlayPermission");
  openSheet({
    title: "🪟 미니 플로팅 상태창",
    desc: "배민·티맵 화면 위에 <b>반투명 알약 창</b>을 띄워 오늘 건수·수익을 보여주고, 🎙 버튼을 누르는 동안 바로 무전 음성을 보내요. 창은 드래그해서 옮길 수 있어요.",
    body: `<div class="card tight flat"><div class="card-head" style="margin-bottom:4px"><h3>상태</h3><span class="badge ${running ? "mint" : "orange"}">${running ? "표시 중" : "꺼짐"}</span></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.6">다른 앱 위에 표시 권한: <b>${perm ? "허용됨" : "필요"}</b><br>현재 표시 내용: <b>${esc(overlayText())}</b></div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-primary btn-sm" type="button" id="ov-start">${running ? "상태창 끄기" : "상태창 켜기"}</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ov-perm">권한 설정 열기</button>
        </div></div>`,
    onMount(el, close) {
      el.querySelector("#ov-start").addEventListener("click", () => {
        updateOverlayStats();
        if (running) { safeNative("stopOverlay"); toast("플로팅 상태창을 껐어요"); }
        else {
          const ok = safeNative("startOverlay");
          toast(ok ? "🪟 화면 구석에 오늘 건수·수익 알약 창을 띄웠어요" : "‘다른 앱 위에 표시’ 권한을 먼저 허용해주세요", ok ? "ok" : "err");
        }
        close(); setTimeout(openOverlaySheet, 300);
      });
      el.querySelector("#ov-perm").addEventListener("click", () => { safeNative("openOverlaySettings"); close(); });
    },
  });
}
function openSensorSheet() {
  const mo = S.motion;
  openSheet({
    title: "📱 주행 · 도보 · 대기 자동 구분",
    desc: "스마트폰 <b>걸음수 센서·가속도 센서·GPS 속도</b>를 결합해 바이크 주행과 하차 후 도보(픽업·전달), 대기 상태를 자동 구분해요. 도보 중 흔들림은 <b>안전점수 감점으로 오인식하지 않아요</b>.",
    body: `<div class="card tight flat">
        <div class="card-head" style="margin-bottom:6px"><h3>현재 내 상태</h3><span class="badge ${mo.mode === "riding" ? "mint" : mo.mode === "walking" ? "blue" : "orange"}">${mo.emoji} ${esc(mo.label)} · ${mo.speed}km/h</span></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.7">
          · GPS 속도: <b>${mo.speed}km/h</b><br>
          · 걸음수(분당 환산): <b>${Math.round(S.sensor.stepsPerMin || 0)}걸음</b> · 가속도 변화량: <b>${Number(S.sensor.accelVar || 0).toFixed(2)}</b><br>
          · 센서 연결: <b>${S.native ? "안드로이드 센서 서비스" : (window.DeviceMotionEvent ? "브라우저 가속도 센서" : "센서 없음")}</b><br>
          · 지도 표시: 친구 핀 위 <b>🏍️ 주행 중 · 42km/h / 🚶 도보 중 · 4km/h / ☕ 대기 중 · 0km/h</b>
        </div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-ghost btn-sm" type="button" id="sn-test-ride">주행 샘플</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sn-test-walk">도보 샘플</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sn-test-idle">대기 샘플</button>
        </div>
      </div>`,
    onMount(el, close) {
      const set = (stepsPerMin, accelVar, speed) => { injectSensor({ stepsPerMin, accelVar }); if (S.myPos) S.myPos.speed = speed; updateMyMotion(); pushPresenceNow(); close(); openSensorSheet(); };
      el.querySelector("#sn-test-ride").addEventListener("click", () => set(0, 0.2, 42));
      el.querySelector("#sn-test-walk").addEventListener("click", () => set(92, 1.8, 4));
      el.querySelector("#sn-test-idle").addEventListener("click", () => set(0, 0.1, 0));
    },
  });
}

/* ── 네이티브 브리지 콜백 (AndroidRider → WebView) ── */
window.__riderNative = {
  onNotifications(arr) {
    try { onNativeNotifications(typeof arr === "string" ? JSON.parse(arr) : arr); } catch (e) { /* ignore */ }
  },
  onPtt(down) {
    try { if (down) startPtt(); else if (S.ptt.rec) stopPtt(); } catch (e) { /* ignore */ }
  },
  onSensor(json) {
    try {
      const j = typeof json === "string" ? JSON.parse(json) : json;
      if (j) S.sensor = { stepsPerMin: +j.stepsPerMin || 0, accelVar: +j.accelVar || 0, at: +j.at || Date.now(), stepsTotal: +j.stepsTotal || 0 };
    } catch (e) { /* ignore */ }
  },
  onResume() { pollNativeNotifications(); pollNativeSensor(); },
};

/* 테스트·디버그용 훅 */
window.__rider = {
  state: S,
  getState: () => ({
    version: APP_VERSION,
    mode: S.mode, screen: S.screen, room: S.room, profile: S.profile, driving: S.driving, online: S.driving,
    geofences: S.geofences.map((f) => ({ ...f })),
    geoInside: Array.from(S.geoInside.entries()).map(([k, v]) => [k, v]),
    alerts: S.alerts.slice(0, 10),
    today: S.today, tripActive: S.trip.active, tripMode: S.trip.mode, myPos: S.myPos,
    restFilter: S.restFilter, restTab: S.restTab, driveTab: S.driveTab,
    restrooms: (S.state?.restrooms || []).map((r) => ({ id: r.id, name: r.name, status: r.status, password: r.password, changePw: r.changePw || null, authoredBy: r.authorName, verifiedBy: r.verifiedByName || null, sample: !!r.sample })),
    members: (S.state?.members || []).map((m) => ({ id: m.id, name: m.name, me: !!m.me, lat: m.lat, lng: m.lng, speed: m.speed, tripActive: m.tripActive, online: m.online, driving: !!m.driving, stats: m.stats, voice: m.voice, motion: m.motion || null })),
    messages: (S.backend?.messages || []).map((m) => ({ id: m.id, kind: m.kind, from: m.from, name: m.name, text: m.text, label: m.label, lat: m.lat, lng: m.lng, pinKind: m.pinKind, dur: m.dur, mine: !!m.mine, url: !!m.url, loading: !!m.loading, g: m.g, gid: m.gid, data: m.data || null, place: m.place, category: m.category, note: m.note })),
    voice: S.backend?.voice ? { in: !!S.backend.voice.in, muted: !!S.backend.voice.muted, sent: S.backend.voiceStats?.sent || 0, recv: S.backend.voiceStats?.recv || 0 } : null,
    relay: S.backend?.status ? { ...S.backend.status } : null,
    ptt: { rec: !!S.ptt.rec },
    chatUnread: S.chatUnread,
    camAlert: S.camAlert ? { name: S.camAlert.cam.name, distM: Math.round(S.camAlert.distKm * 1000) } : null,
    ledger: S.ledger,
    settings: S.settings,
    /* v3 */
    bizCutoff: bizCutoff(), bizOffset: S.bizOffset, bizViewKey: bizViewKey(), bizLabel: bizRangeLabel(bizViewKey(), bizCutoff()),
    days: S.days, week: currentWeekStats(),
    bike: S.bike, bikeItems: maintItems(S.bike.totalKm, S.bike.lastService).map((x) => ({ key: x.key, pct: +x.pct.toFixed(3), level: x.level, remain: +x.remain.toFixed(2) })),
    motion: S.motion, sensor: S.sensor,
    evidence: S.evidence.slice(0, 12), evidenceCount: S.evidence.length,
    sos: { active: S.sos.active, id: S.sos.id, reason: S.sos.reason, incoming: (S.sos.incoming || []).map((s) => ({ ...s })) },
    tipVotes: S.tipVotes, tips: tipsFromMessages(),
    weather: S.weather, weatherErr: S.weatherErr, lastPrecipAlert: S.lastPrecipAlert || null,
    overlayText: S.overlayText, native: !!S.native,
    /* v3.1 */
    restRadius: restRadiusSummary(),
    mapRestNear: !!S.mapRestNear,
    gps: restAnchor(),
    call: S.call ? { ...S.call.state, supported: CallManager.supported(), signalKinds: S.call.sentKinds.slice(-12) } : null,
  }),
  actions: {
    startTrip, stopTrip, switchScreen, refreshState, pushPresenceNow, openRestroomForm, renderAll,
    toggleDriving, setDriving, joinVoiceRoom, leaveVoiceRoom, toggleVoiceMute, openPinShareSheet, openCreateRoom,
    openJoinRoom, openRoomList, openVoiceSheet, openSettings, toggleTheme, openInviteSheet, focusPinOnMap,
    openGeofenceList, openGeofenceForm, evaluateGeofences, addGeofenceQuick, removeGeofence, hideAlertBanner,
    async sendChatNow(t) { await S.backend.sendChat(t); renderChat(); },
    async sendPinNow(p) { await S.backend.sendPin(p); renderChat(); renderMapOverlays(); },
    /* v3 */
    renderLedger, renderHub, renderMapOverlays, saveLedger, saveBike, saveEvidence, saveToday, archiveToday,
    bizKeyFor, bizRangeLabel, paydayFor, buildDepositSchedule, weekKeyOf, weekStatsFor, classifyMotion, motionOfMember,
    rpsJudge, makeLadder, parseDeliveryNotification, drawWatermark, createTripTracker,
    onNativeNotifications, injectSensor, updateMyMotion, updateOverlayStats, overlayText,
    addEvidencePoint, recordEvidenceNow, autoEvidenceFromPos, drawWatermarkForTest,
    checkWeather, checkMaintAlerts, rolloverToday,
    openFriendCompare, openGamesSheet, openMealSheet, openMaintSheet, openEvidenceSheet, openWatermarkSheet,
    openWeatherSheet, openTipForm, openTipDetail, openSosSheet, startSosCountdown, sendSosNow, endSos,
    castTipVote, sendTipEvent: async (data) => { const ev = { t: "tip", id: uid("tip"), from: S.profile.id, name: S.profile.name, at: Date.now(), ...data }; handleV3Event(ev); try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ } return ev; },
    sendGameEvent, sendMealEvent, castMealVote, castMealRsvp, pickRpsForGid, joinBet,
    openSensorSheet, openNativePermSheet, openOverlaySheet, openFunMenu, markMaintDone,
    setBizOffset(n) { S.bizOffset = Math.max(-14, Math.min(0, Number(n) || 0)); renderLedger(); },
    resetTipVotes() { S.tipVotes = {}; saveJSON(LS.tipVotes, {}); renderBuildingTips(); },
    /* v3.1: 내 주변 화장실 반경·재정렬 + 1:1 음성 통화 */
    setRestRadius, refreshGpsNow, toggleMapNearRest, openNearRestSheet, onMyPosChanged, restRadiusSummary, sortedRestrooms, applyRestRadius, renderRestGeoBar,
    startCallTo, openChatCallPicker, renderCallUI, renderBuildingTips,
    callMember(id) { const m = (S.state?.members || []).find((x) => (x.id || x.from) === id || x.from === id); if (m) startCallTo(m); else if (id && id !== S.profile.id) startCallTo({ id, name: "라이더" }); },
    acceptCall() { return S.call?.accept(); },
    rejectCall() { S.call?.reject(); },
    endCall() { S.call?.hangup(); },
    toggleCallMute() { return S.call?.toggleMute(); },
    toggleCallSpeaker() { return S.call?.toggleSpeaker(); },
  },
};

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
