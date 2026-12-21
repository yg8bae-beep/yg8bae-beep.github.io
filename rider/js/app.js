/* 맥시멈 라이더 (MAXIMUM RIDER) v4.0.1 — 라이더 슈퍼앱 메인 (MAXIMUM MOBILITY 블랙+골드 공식 테마)
 * 실시간 위치(주행/도보/대기 상태+속도) · 채팅·무전 · 음성방 · 핀 · 화장실 2인 인증 · 주행 분석
 * + v3 14대 풀옵션: 알림 자동 가계부 · 플로팅 상태창 · 영업일(06:00) · 롱프레스 종료 · 건물 팁 투표 ·
 *   친구 비교 · 내기·미니게임 · 밥 약속 · SOS · 정비 주기 · 증거 타임라인·워터마크 ·
 *   기상 알림·피크·쉼터 · 센서 모션 구분 (전 기능 무료)
 * + v3.1: GPS 반경(1km/3km/전체 · 자동 스마트 확장) 화장실·건물 팁 실시간 재정렬 · 1:1 실시간 양방향 음성 통화(WebRTC)
 * + v4.0.1: 지도 자동 비율 맞춤(fitBounds) · 드림라이더식 배달 금액 인지 자동 가계부(정산 예정일 제거) ·
 *   운행 자동 종료 없음(정지·무동작에도 GPS/위치공유/카메라 안내 유지, 종료는 사용자 롱프레스만)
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
import { KOOROO_STATIONS, KOOROO_META } from "./bss-data.js";
import { BIKE_CENTERS, BIKE_CENTERS_META, BIKE_PRICE_ITEMS, BIKE_ITEM_MAP, HAZARD_TTL_MS, HAZARD_KINDS, HAZARD_KIND, HAZARD_REPORT_MILEAGE, BIKE_REVIEW_MILEAGE } from "./bike-data.js";
import { LoungeClient, LOUNGE_TOPICS, LOUNGE_TOPIC_MAP, loungeNickname, setLoungeNickname, loungeBlocked, loungeBlock, loungeReport, loadLoungeMessages, saveLoungeMessages } from "./lounge.js";
import { CallManager } from "./call.js";
import { createMapView, createMiniMap, kakaoMapLink, naverMapLink } from "./map.js";
import {
  BIZ_CUTOFFS, bizKeyFor, shiftDateKey, bizDayShort, bizRangeLabel, weekKeyOf, weekRangeLabel, weekStatsFor,
  BIKE_CYCLES, maintItems, maintBadge,
  MOTION_META, classifyMotion, motionOfMember, RPS_LABEL, rpsJudge, makeLadder, roulettePickIndex,
  MENU_POOL, SAMPLE_RESTAURANTS, PEAK_TIMES, currentPeak, nextPeak, fmtMin, SHELTERS,
  TIP_CATEGORIES, TIP_CAT, SOS_REASONS, SOS_REASON, parseDeliveryNotification,
  TRAP_TTL_MS, TRAP_ALERT_KM, TRAP_MERGE_M, TRAP_CONFIRM_COOLDOWN_MS, TRAP_REPORT_DEBOUNCE_MS, TRAP_POINTS,
  TRAP_KINDS, TRAP_KIND, trapLabel, trapAgoLabel, trapRemainMin,
  VEHICLES, BSS_SPECS, BSS_SPEC, EXPENSE_CATS, FUEL_REPORT_MILEAGE, BSS_REPORT_MILEAGE, BSS_STATUS_MILEAGE, BSS_STATUS, BSS_STATUS_MAP,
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
  traps: "rider_traps_v1",
  mileage: "rider_mileage_v1",
  trapCooldown: "rider_trap_cooldown_v1",
  places: "rider_places_v1",
  hazards: "rider_hazards_v1",
  bikeReviews: "rider_bike_reviews_v1",
  bikeReports: "rider_bike_reports_v1",
  receipts: "rider_receipts_v1",
  partnerInquiries: "rider_partner_inquiries_v1",
  bikeVotes: "rider_bike_votes_v1",
};
const APP_VERSION = "4.0.1";
/* 오피넷 무료 일반 API 키 (대표님 발급 · 일 300콜) — 설정에서 변경 가능. 30분 캐시·호출 한도·전국 평균가 폴백으로 고갈 방지 */
const DEFAULT_OPINET_KEY = "F261221049";
const OPINET_DAILY_LIMIT = 280;
const OPINET_CACHE_TTL = 30 * 60 * 1000;
const OPINET_AVG_TTL = 60 * 60 * 1000;
const OPINET_REFRESH_COOLDOWN = 60 * 1000;
const GEO_RADII = [10, 50, 100, 300, 500, 1000];
const GEO_MIN = 10;
const GEO_MAX = 1000;
const GEO_STEP = 10;

const TIPS = [
  { icon: "🛡️", title: "안전점수 90점 이상이면 ‘안전왕’", body: "급출발 −4 · 급가속 −3 · 급정거 −5 · 주행 중 폰조작 −8점. 1초에 시속 13km/h 이상 급변하면 감지돼요." },
  { icon: "📷", title: "후면 단속카메라·경찰 단속 300m 차분한 음성 안내", body: "오토바이는 전면보다 후면(후방·양방향·구간) 단속이 중요해요. 후면 단속카메라와 라이더 경찰 단속 제보 300m 전에 경광 반짝임과 차분한 서울 표준어 안내음(‘전방에 후면 단속 카메라가 있습니다.’)으로 알려줘요. 전면 전용 카메라는 설정에서 켤 수 있어요." },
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
  settings: { driveMode: "sim", autoPlay: true, showCameras: true, theme: "dark", cameraSound: true, cameraFrontAlert: false, uiSound: true, overlayOn: false, vehicleType: "ice", bssSpec: "gstation", goalAmount: 150000, opinetKey: DEFAULT_OPINET_KEY },
  camAlert: null,
  /* ── v4.0.1: 실시간 경찰 단속 제보 · 마일리지 ── */
  traps: new Map(),            // id -> { id, lat, lng, kind, createdAt, updatedAt, expiresAt, byId, byName, confirmCount }
  trapCooldown: {},            // `${trapId}|${userId}` -> last confirm at
  trapAlert: null,             // 300m 안에 들어온 단속 제보 알림 상태
  trapLastReportAt: 0,
  mileage: { points: 0, history: [] },
  alertFlashUntil: 0,
  /* ── v4.0.1: 주유소 · 공유 배터리(BSS) 스테이션 ── */
  placeFilter: "off",         // off | fuel | bss
  osmStations: [],            // OSM 공개 지도에서 받아온 주유소 위치 (실패 시 빈 배열)
  placeLoadedAt: 0,
  placeLoading: false,
  placeError: "",
  fuelReports: {},            // 라이더 제보 주유소 가격 (stationKey -> { name, lat, lng, price, at, byName })
  bssReports: [],             // 라이더 제보 BSS 스테이션 [{ id, spec, name, lat, lng, at, byName, note }]
  bssStatus: {},              // 스테이션 실시간 상태 제보 (stationId -> { status, at, byName, byId })
  opinet: { calls: 0, day: "", avg: null, cache: {} }, // 오피넷 일일 호출 수·권역 캐시·전국 평균가
  /* ── v4.0.1 킬러 기능: 당일 돌발 제보 · 정비 센터/후기 · 영수증 경비함 ── */
  hazards: new Map(),         // id -> { id, kind, lat, lng, note, at, expiresAt, from, name }  (4시간 자동 소멸)
  bikeReviews: [],            // 라이더 실후기·공임비 제보 [{ id, centerId, centerName, rating, text, item, price, at, byName, byId }]
  bikeReports: [],            // 라이더가 추가한 정비·출장펑크 센터 [{ id, name, addr, lat, lng, phone, kinds }]
  receipts: [],               // 영수증 경비함 [{ id, at, category, amount, memo, thumb, byName }]
  partnerInquiries: [],       // 정비 센터 입점·광고 문의 접수
  bikeVotes: {},              // 공임비 더블체크 투표 (reviewId -> { agree:[byId], disagree:[byId] })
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
  /* v4.0.1: 지도 자동 비율 맞춤 상태 변경(사용자 직접 드래그/줌 → 수동 모드, 🎯/전체 맞춤 → 자동 복귀) */
  onAutoFitChange(auto, info = {}) {
    updateMapFitUi();
    if (!auto) toast("✋ 지도를 직접 움직였어요 — 자동 맞춤 해제 (🎯 버튼으로 전체 맞춤 복귀)");
    else if (info.resumed && info.fitted) toast("🎯 자동 맞춤으로 복귀 — 방 전체가 화면에 들어와요", "ok");
  },
  onTrapClick(id) {
    const t = S.traps.get(id);
    if (!t) return;
    openTrapSheet(t.kind || "police");
  },
  onPlaceClick() { openPlaceSheet(); },
  onHazardClick() { openHazardSheet(S.hazardKind || "elevator"); },
});

/* 지도 상단 자동 맞춤 칩 + 🎯 버튼 상태를 맞춤 */
function updateMapFitUi() {
  const auto = mapView.autoFit;
  const chip = $("#map-fit-chip");
  if (chip) {
    chip.classList.toggle("on", auto);
    chip.classList.toggle("manual", !auto);
    chip.innerHTML = auto ? "🎯 자동 맞춤 ON" : "🎯 전체 맞춤으로 복귀";
  }
  const fab = $("#fab-me");
  if (fab) {
    fab.classList.toggle("fab-me-manual", !auto);
    fab.setAttribute("aria-label", auto ? "내 위치 · 전체 맞춤" : "전체 맞춤으로 복귀");
  }
}
function fitAllOnMap() {
  const fitted = mapView.fitAll();
  if (!fitted) {
    if (!S.myPos && !S.driving) toast("상단 ‘운행 종료’ 버튼을 눌러 운행을 시작하면 내 위치가 표시돼요");
    else toast("위치를 찾는 중이에요…");
  }
  return fitted;
}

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
  if (meta) meta.setAttribute("content", t === "dark" ? "#0D0F12" : "#F5F3EC");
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
  setTimeout(() => sfx("ignition"), 120);
  if (S.appStarted) return;
  S.appStarted = true;
  if (!S.profile) S.profile = loadProfile();
  S.settings = { driveMode: "sim", autoPlay: true, showCameras: true, theme: "dark", bizCutoff: 6, cameraSound: true, cameraFrontAlert: false, uiSound: true, overlayOn: false, vehicleType: "ice", bssSpec: "gstation", goalAmount: 150000, opinetKey: DEFAULT_OPINET_KEY, ...loadJSON(LS.settings, {}) };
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
  S.traps = loadTraps();
  S.mileage = loadMileage();
  S.trapCooldown = loadJSON(LS.trapCooldown, {}) || {};
  loadPlaces();
  loadExtras();
  pruneTraps(Date.now(), false);
  pruneHazards(Date.now(), false);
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
  if (S.driving) safeNative("startRideService"); // v4.0.1: 운행 중에는 포그라운드 유지 서비스(부분 웨이크락)를 다시 켠다
  if (S.settings.overlayOn && S.native) { try { if (safeNative("hasOverlayPermission")) safeNative("startOverlay"); } catch (e) { /* ignore */ } }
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
  // v4.0.1: 운행 중에는 정지(0km/h)·장시간 무동작이어도 GPS 감시·위치 공유·단속카메라(후방 포함) 안내를 스스로 끄지 않는다.
  //  운행 종료는 오직 사용자가 ‘운행 종료’를 1.5초 꼭 눌러 확인했을 때(setDriving(false))만 일어난다.
  if (S.driving) {
    if (S.geoWatchId == null) ensureGeoWatch(true);
    if (S.myPos) checkCameraAlert(S.myPos.lat, S.myPos.lng, S.myPos.speed || 0);
  }
  if (S.tickCount % 10 === 0) { pruneTraps(now); pruneHazards(now); }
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
    safeNative("startRideService"); // v4.0.1: 화면 꺼짐·배치움에도 GPS·위치공유·카메라 안내 유지 (자동 종료 없음)
    if (S.native && typeof S.native.startSensor === "function") { try { S.native.startSensor(); } catch (e) { /* ignore */ } }
    toast("🟢 운행 시작 — 같은 방 친구들에게 내 위치가 자동으로 공유돼요", "ok");
    vibrate([40, 40, 40]);
  } else {
    if (!(S.trip.active && S.trip.mode === "gps")) stopGeoWatch();
    S.myPos = null;
    S._stopSince = null; S._stopLogged = false;
    onMyPosChanged(true);
    safeNative("stopRideService"); // 사용자가 ‘운행 종료’를 직접 확인했을 때만 서비스 해제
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
/* ════════════════════════ v4.0.1: 단속 안내(후면 카메라·경찰 단속) · 반짝임 · 차분한 서울 표준어 음성 ════════════════════════ */
function isRearLikeCamera(cam) { return !!cam && (cam.type === "rear" || cam.type === "both" || cam.type === "section"); }
function cameraTypeLabel(cam) {
  return cam.type === "rear" ? "후면" : cam.type === "both" ? "양방향" : cam.type === "section" ? "구간" : "전면";
}
function cameraAlertPhrase(cam) { return `전방에 ${cameraTypeLabel(cam)} 단속 카메라가 있습니다.`; }

/* 차분한 두음 안내음 (과장된 효과음 대신 낮은 음량의 부드러운 사인파 두 음) */
let calmAudioCtx = null;
/* v4.0.1 프리미엄 사운드 — 앱 구동(이그니션) · 핵심 버튼 틱 · 경고 2톤 차임 (Web Audio 즉시 재생, 설정 ON/OFF) */
let sfxAudioCtx = null;
function sfxEnabled() { return S.settings.uiSound !== false; }
function sfx(kind = "tick") {
  if (!sfxEnabled()) return false;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!sfxAudioCtx) sfxAudioCtx = new AC();
    if (sfxAudioCtx.state === "suspended") sfxAudioCtx.resume().catch(() => {});
    const ctx = sfxAudioCtx;
    const t0 = ctx.currentTime + 0.01;
    const tone = (fr, st, dur, vol = 0.08, type = "sine", slideTo = null) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(fr, st);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, st + dur);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(vol, st + Math.min(0.03, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
      o.connect(g); g.connect(ctx.destination); o.start(st); o.stop(st + dur + 0.02);
    };
    if (kind === "ignition") {
      // 묵직한 바이크 이그니션: 저역 럼블 + 두 번의 시동 크랭크 + 부드러운 레브 상승
      tone(48, t0, 0.42, 0.16, "sawtooth", 72);
      tone(60, t0 + 0.36, 0.30, 0.14, "square", 110);
      tone(92, t0 + 0.60, 0.55, 0.12, "sawtooth", 165);
      tone(184, t0 + 0.62, 0.50, 0.05, "triangle", 280);
      try {
        const len = Math.floor(ctx.sampleRate * 0.5);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.5;
        const src = ctx.createBufferSource(); src.buffer = buf;
        const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 420;
        const g = ctx.createGain(); g.gain.value = 0.12;
        src.connect(f); f.connect(g); g.connect(ctx.destination); src.start(t0 + 0.02);
      } catch (e) { /* ignore */ }
    } else if (kind === "double") {
      tone(1320, t0, 0.07, 0.07, "triangle"); tone(1760, t0 + 0.09, 0.10, 0.07, "triangle");
    } else if (kind === "report") {
      tone(980, t0, 0.06, 0.07, "triangle"); tone(1470, t0 + 0.07, 0.09, 0.06, "triangle");
    } else if (kind === "sos") {
      tone(880, t0, 0.12, 0.09, "square"); tone(660, t0 + 0.14, 0.18, 0.08, "square");
    } else if (kind === "chime2") {
      tone(880, t0, 0.18, 0.08, "sine"); tone(1174.66, t0 + 0.20, 0.22, 0.08, "sine");
    } else if (kind === "tab") {
      tone(740, t0, 0.045, 0.045, "triangle");
    } else {
      tone(1500, t0, 0.035, 0.05, "triangle");
    }
    return true;
  } catch (e) { return false; }
}
window.__riderSfx = sfx;
function playCalmChime(kind = "camera") {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!calmAudioCtx) calmAudioCtx = new AC();
    if (calmAudioCtx.state === "suspended") calmAudioCtx.resume().catch(() => {});
    const ctx = calmAudioCtx;
    const t0 = ctx.currentTime + 0.02;
    const freqs = kind === "trap" ? [587.33, 587.33] : [659.25, 523.25];
    freqs.forEach((fr, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "sine"; o.frequency.value = fr;
      const st = t0 + i * 0.24;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.09, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.22);
      o.connect(g); g.connect(ctx.destination);
      o.start(st); o.stop(st + 0.23);
    });
  } catch (e) { /* ignore */ }
}
/* 음성 안내 — 안드로이드 네이티브 TTS(ko-KR · 0.95 · 1.0) 우선, 웹은 speechSynthesis */
function announce(text) {
  if (!text || S.settings.cameraSound === false) return;
  const n = safeNative("speak", text);
  if (!n) speak(text);
}
/* 화면·플로팅 창 경광 반짝임 (4초) */
function flashAlert(kind = "camera") {
  S.alertFlashUntil = Date.now() + 4000;
  S.alertFlashKind = kind;
  const el = $("#alert-flash");
  if (el) {
    el.classList.remove("camera", "trap", "on"); void el.offsetWidth;
    el.classList.add(kind, "on");
    clearTimeout(S.alertFlashTimer);
    S.alertFlashTimer = setTimeout(() => { el.classList.remove("on", "camera", "trap"); S.alertFlashUntil = 0; }, 4000);
  }
  safeNative("flashOverlay", kind);
}

function checkCameraAlert(lat, lng, speedKmh) {
  const allCams = S.state?.cameras || SAMPLE_CAMERAS;
  // 오토바이는 후면(후방·양방향·구간) 단속이 핵심 — 전면 전용 카메라는 설정(cameraFrontAlert)을 켜야 알림
  const cams = allCams.filter((c) => S.settings.cameraFrontAlert || isRearLikeCamera(c));
  const hit = nearestCamera(lat, lng, cams);
  const prev = S.camAlert;
  S.camAlert = hit ? { ...hit, speed: speedKmh || 0 } : null;
  if (hit && (!prev || prev.cam.id !== hit.cam.id)) {
    const typeTxt = cameraTypeLabel(hit.cam);
    const dist = Math.round(hit.distKm * 1000);
    toast(`📷 ${typeTxt} 단속카메라 ${dist}m 앞 — 제한 ${hit.cam.limit}km/h`);
    vibrate([70, 45, 70]);
    flashAlert("camera");
    if (S.settings.cameraSound !== false) {
      playCalmChime("camera");
      announce(cameraAlertPhrase(hit.cam));
    }
  }
  // ── 실시간 경찰 단속 제보 300m 접근 안내 ──
  const now = Date.now();
  let trapHit = null;
  for (const t of activeTraps(now)) {
    const d = haversineKm(lat, lng, t.lat, t.lng);
    if (d <= TRAP_ALERT_KM && (!trapHit || d < trapHit.distKm)) trapHit = { trap: t, distKm: d };
  }
  const prevT = S.trapAlert;
  S.trapAlert = trapHit ? { id: trapHit.trap.id, distKm: trapHit.distKm, at: now, kind: trapHit.trap.kind } : null;
  if (trapHit && (!prevT || prevT.id !== trapHit.trap.id)) {
    const dist = Math.round(trapHit.distKm * 1000);
    toast(`🚨 전방 ${dist}m ${trapLabel(trapHit.trap)} — ${trapAgoLabel(trapHit.trap, now)}`, "err");
    vibrate([70, 45, 70]);
    flashAlert("trap");
    if (S.settings.cameraSound !== false) {
      playCalmChime("trap");
      announce("전방에 경찰 단속 구간이 있습니다.");
    }
  }
}

/* ════════════════════════ v4.0.1: 실시간 경찰 단속 제보 (25분 유지·자연 만료) & 라이더 마일리지 ════════════════════════ */
function loadTraps() {
  const arr = loadJSON(LS.traps, []);
  const m = new Map();
  if (Array.isArray(arr)) arr.forEach((t) => { if (t && t.id && t.lat != null && t.lng != null && (t.expiresAt || 0) > Date.now()) m.set(t.id, { ...t }); });
  return m;
}
function saveTraps() { try { saveJSON(LS.traps, Array.from(S.traps.values())); } catch (e) { /* ignore */ } }
function loadMileage() {
  const m = loadJSON(LS.mileage, null);
  return { points: Math.max(0, +(m?.points || 0)), history: Array.isArray(m?.history) ? m.history.slice(0, 200) : [] };
}
function saveMileage() { try { saveJSON(LS.mileage, S.mileage); } catch (e) { /* ignore */ } }
function activeTraps(now = Date.now()) {
  return Array.from(S.traps.values()).filter((t) => (t.expiresAt || 0) > now).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}
function pruneTraps(now = Date.now(), notify = true) {
  let removed = 0;
  for (const [id, t] of Array.from(S.traps.entries())) {
    if ((t.expiresAt || 0) <= now) { S.traps.delete(id); removed += 1; }
  }
  if (removed) {
    saveTraps();
    if (notify) toast(`🚨 단속 제보 ${removed}곳이 25분 경과로 자연 종료됐어요`);
    if (S.screen === "map") renderMapOverlays();
  }
  return removed;
}
function awardMileage(delta, reason, extra = {}) {
  const d = Math.round(+delta || 0);
  if (!d) return 0;
  S.mileage.points = Math.max(0, (S.mileage.points || 0) + d);
  S.mileage.history.unshift({ id: uid("mp"), at: Date.now(), delta: d, reason, ...extra });
  S.mileage.history = S.mileage.history.slice(0, 100);
  saveMileage();
  return S.mileage.points;
}
function trapKindLabel(kind) { return (TRAP_KIND[kind] || TRAP_KIND.police).label; }
function nearestActiveTrap(lat, lng, now = Date.now()) {
  let best = null;
  for (const t of activeTraps(now)) {
    const dM = haversineKm(lat, lng, t.lat, t.lng) * 1000;
    if (dM <= TRAP_MERGE_M && (!best || dM < best.dM)) best = { trap: t, dM };
  }
  return best;
}
/* 내 위치에서 단속 제보 — 100m 안에 진행 중인 제보가 있으면 유지 확인(+5P, 25분 연장), 없으면 새 제보(+10P) */
function reportTrap(lat = null, lng = null, kind = "police", opts = {}) {
  const now = Date.now();
  const my = S.profile || {};
  const la = lat != null ? +lat : (S.myPos ? S.myPos.lat : null);
  const ln = lng != null ? +lng : (S.myPos ? S.myPos.lng : null);
  if (la == null || ln == null || !isFinite(la) || !isFinite(ln)) { toast("현재 위치가 필요해요 — 운행을 시작하면 GPS와 함께 제보돼요", "err"); return { ok: false, reason: "no-pos" }; }
  if (!opts.force && now - (S.trapLastReportAt || 0) < TRAP_REPORT_DEBOUNCE_MS) { toast("단속 제보는 잠시 후 다시 눌러주세요"); return { ok: false, reason: "debounce" }; }
  pruneTraps(now, false);
  const near = nearestActiveTrap(la, ln, now);
  if (near) {
    const t = near.trap;
    const ckey = `${t.id}|${my.id || "me"}`;
    const last = +(S.trapCooldown[ckey] || 0);
    if (!opts.force && last && now - last < TRAP_CONFIRM_COOLDOWN_MS) {
      const waitMin = Math.max(1, Math.ceil((TRAP_CONFIRM_COOLDOWN_MS - (now - last)) / 60000));
      toast(`이 단속 지점은 이미 확인했어요 — ${waitMin}분 후 다시 가능`);
      return { ok: false, reason: "cooldown", remainingMin: waitMin, trap: t };
    }
    t.expiresAt = now + TRAP_TTL_MS;
    t.updatedAt = now;
    t.confirmCount = (t.confirmCount || 0) + 1;
    t.updatedByName = my.name || "라이더";
    S.trapCooldown[ckey] = now;
    saveJSON(LS.trapCooldown, S.trapCooldown);
    S.trapLastReportAt = now;
    saveTraps();
    awardMileage(TRAP_POINTS.confirm, "단속 유지 확인", { trapId: t.id, lat: t.lat, lng: t.lng });
    const ev = { t: "trap", action: "confirm", tid: t.id, id: uid("tc"), lat: t.lat, lng: t.lng, kind: t.kind, at: now, from: my.id, name: my.name };
    handleV3Event(ev);
    try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
    toast(`🚨 단속 유지 확인 공유 (+${TRAP_POINTS.confirm}P) · 25분 연장`, "ok");
    refreshTrapUi();
    return { ok: true, action: "confirm", trap: t, points: S.mileage.points };
  }
  const t = {
    id: uid("trap"), lat: la, lng: ln, kind: TRAP_KIND[kind] ? kind : "police",
    createdAt: now, updatedAt: now, expiresAt: now + TRAP_TTL_MS,
    byId: my.id, byName: my.name || "라이더", confirmCount: 0,
  };
  S.traps.set(t.id, t);
  S.trapCooldown[`${t.id}|${my.id || "me"}`] = now;
  saveJSON(LS.trapCooldown, S.trapCooldown);
  S.trapLastReportAt = now;
  saveTraps();
  awardMileage(TRAP_POINTS.new, "단속 제보", { trapId: t.id, lat: la, lng: ln });
  const ev = { t: "trap", action: "new", id: t.id, lat: la, lng: ln, kind: t.kind, at: now, from: my.id, name: my.name };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`🚨 단속 제보 공유 완료 (+${TRAP_POINTS.new}P) · 25분 뒤 자동 종료`, "ok");
  refreshTrapUi();
  return { ok: true, action: "new", trap: t, points: S.mileage.points };
}
function confirmTrapById(id, opts = {}) {
  const t = S.traps.get(id);
  if (!t || (t.expiresAt || 0) <= Date.now()) { toast("이미 종료된 단속 제보예요"); return { ok: false, reason: "expired" }; }
  return reportTrap(t.lat, t.lng, t.kind, opts);
}
function reportTrapHere() {
  return reportTrap(S.myPos ? S.myPos.lat : null, S.myPos ? S.myPos.lng : null, S.trapReportKind || "police");
}
function handleTrapEvent(p) {
  const now = Date.now();
  const mine = p.from && S.profile && p.from === S.profile.id;
  if (p.action === "new") {
    if (!p.id || p.lat == null || p.lng == null) return;
    if (S.traps.has(p.id)) return;
    const t = { id: p.id, lat: +p.lat, lng: +p.lng, kind: p.kind || "police", createdAt: p.at || now, updatedAt: p.at || now, expiresAt: Math.max(p.at || now, now) + TRAP_TTL_MS, byId: p.from, byName: p.name || "라이더", confirmCount: 0 };
    if ((t.expiresAt || 0) <= now) return;
    S.traps.set(t.id, t);
    saveTraps();
    if (!mine) { toast(`🚨 ${p.name || "라이더"}님이 ${trapKindLabel(t.kind)} 제보를 공유했어요 · 25분 유효`); vibrate(30); }
  } else if (p.action === "confirm") {
    let t = S.traps.get(p.tid);
    if (!t) {
      if (p.lat == null || p.lng == null) return;
      t = { id: p.tid, lat: +p.lat, lng: +p.lng, kind: p.kind || "police", createdAt: p.at || now, updatedAt: p.at || now, expiresAt: now + TRAP_TTL_MS, byId: p.from, byName: p.name || "라이더", confirmCount: 0 };
      S.traps.set(t.id, t);
    }
    t.expiresAt = Math.max(now, p.at || now) + TRAP_TTL_MS;
    t.updatedAt = Math.max(t.updatedAt || 0, p.at || now);
    t.confirmCount = (t.confirmCount || 0) + 1;
    t.updatedByName = p.name || t.updatedByName || "라이더";
    saveTraps();
    if (!mine) { toast(`🚨 ${p.name || "라이더"}님이 단속 유지를 확인했어요 · 25분 연장`); }
  }
  refreshTrapUi();
}
function refreshTrapUi() {
  if (S.screen === "map") renderMapOverlays();
  if (S.screen === "hub") renderHub();
  renderTrapMileageCard();
  if (S.room) updateOverlayStats();
}
function trapMileageHTML() {
  const now = Date.now();
  const traps = activeTraps(now);
  const rows = S.mileage.history.slice(0, 8).map((h) => `<div class="ml-row"><span class="ml-plus">+${h.delta}P</span><span class="ml-reason">${esc(h.reason)}</span><span class="ml-time">${fmtAgo(h.at)}</span></div>`).join("");
  return `<div class="ml-head"><div><div class="ml-lbl">단속 제보 마일리지</div><div class="ml-points"><b id="trap-mileage-points">${fmtInt(S.mileage.points)}</b><small>P</small></div></div><div class="ml-right"><span class="badge yellow">진행 중 ${traps.length}곳</span><div class="ml-sub">제보 +${TRAP_POINTS.new}P · 유지 확인 +${TRAP_POINTS.confirm}P</div></div></div>
    <div class="ml-history">${rows || `<div class="log-empty">단속 제보를 공유하면 마일리지가 쌓여요.</div>`}</div>
    <div class="ml-note">💡 모은 마일리지는 앱 수익이 나기 시작하면 <b>라이더 리워드·수익 쉐어</b>로 돌려드릴 예정이에요. (추후 전환 예정)</div>`;
}
function renderTrapMileageCard() {
  const el = $("#drive-trap-mileage");
  if (el) el.innerHTML = trapMileageHTML();
  const mini = $("#ledger-trap-mini");
  if (mini) {
    const n = activeTraps().length;
    mini.innerHTML = `<span class="ltm-lbl">🚨 단속 제보 마일리지</span><b class="ltm-pts">${fmtInt(S.mileage.points)}P</b><span class="ltm-sub">${n ? `진행 중 ${n}곳` : "주변 단속 제보하기"} · 추후 수익 쉐어 예정</span>`;
  }
}
function openTrapSheet(initialKind = "police") {
  S.trapReportKind = TRAP_KIND[initialKind] ? initialKind : "police";
  const now = Date.now();
  const traps = activeTraps(now);
  const listHTML = traps.length ? traps.map((t) => `<div class="trap-row" data-trap-id="${esc(t.id)}">
      <div class="tr-main"><b>${esc(trapLabel(t))}</b><small>${esc(trapAgoLabel(t, now))} · ${trapRemainMin(t, now)}분 남음 · 유지 ${t.confirmCount || 0}회</small></div>
      <button class="btn btn-ghost btn-sm" type="button" data-action="trap-confirm" data-id="${esc(t.id)}">유지 확인 (+${TRAP_POINTS.confirm}P)</button>
    </div>`).join("")
    : `<div class="log-empty">지금 진행 중인 단속 제보가 없어요. 도로에서 단속을 봤다면 바로 제보해 주세요.</div>`;
  openSheet({
    title: "🚨 실시간 경찰 단속 제보 · 마일리지",
    desc: "라이더가 발견한 경찰 단속을 같은 방 라이더와 <b>실시간</b>으로 공유해요. 제보는 <b>25분</b> 유지되고, 다른 라이더가 ‘유지 확인’을 누를 때마다 25분 연장되며, 아무도 누르지 않으면 자동으로 종료돼요.",
    body: `
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🚨 지금 위치에서 단속 제보</h3><span class="sub">내 GPS 위치 기준</span></div>
        <div class="chip-wrap" id="trap-kind-chips">${TRAP_KINDS.map((k) => `<button class="chip sm ${S.trapReportKind === k.value ? "on" : ""}" type="button" data-trap-kind="${k.value}">${k.emoji} ${esc(k.label)}</button>`).join("")}</div>
        <button class="btn btn-danger btn-lg btn-block" type="button" id="trap-report-now" style="margin-top:10px">🚨 단속 제보하기 (+${TRAP_POINTS.new}P)</button>
        <div class="hint" style="margin-top:6px">같은 지점에 이미 제보가 있으면 새 제보 대신 <b>유지 확인(+${TRAP_POINTS.confirm}P, 25분 연장)</b>으로 자동 기록돼요. 같은 지점 도배 방지 쿨타임 3분.</div>
      </div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>진행 중인 단속</h3><span class="sub">${traps.length}곳 · 25분 후 자동 종료</span></div>
        <div id="trap-active-list">${listHTML}</div>
      </div>
      <div class="card tight flat" id="trap-mileage-card">${trapMileageHTML()}</div>`,
    onMount(el, close) {
      el.querySelectorAll("[data-trap-kind]").forEach((b) => b.addEventListener("click", () => {
        S.trapReportKind = b.dataset.trapKind;
        el.querySelectorAll("[data-trap-kind]").forEach((x) => x.classList.toggle("on", x === b));
      }));
      el.querySelector("#trap-report-now").addEventListener("click", () => {
        const res = reportTrapHere();
        if (res && res.ok) { close(); setTimeout(() => openTrapSheet(res.trap?.kind || S.trapReportKind), 80); }
      });
    },
  });
}
function openTrapReportAtCurrent() {
  // 플로팅 위젯 ‘🚨 단속’ 원터치 제보 — 현재 GPS 위치로 바로 제보
  const res = reportTrapHere();
  if (res && res.ok) return res;
  return res;
}

/* ════════════════════════ v4.0.1: 차종(내연기관/전기스쿠터) · 주유소 휘발유 가격 · 공유 배터리(BSS) 스테이션 ════════════════════════
 * 정직 원칙: 가짜 실시간 가격/위치를 만들지 않는다.
 *  · 주유소 위치: OSM 공개 지도(Overpass) 실제 조회 → 실패하면 오류를 그대로 표시하고 지도 앱 링크로 안내
 *  · 휘발유 가격: 라이더 제보 가격(제보 시각·제보자 표시, +5P)만 표시 — 오피넷 등 공식 최신가는 바로가기 링크로 확인
 *  · 전기스쿠터 BSS: 공식 API가 없어 라이더 제보 스테이션(+10P) + 공식 앱/지도 바로가기만 제공 */
function vehicleType() { return S.settings.vehicleType === "ev" ? "ev" : "ice"; }
function vehicleLabel() { return vehicleType() === "ev" ? "⚡ 전기" : "⛽ 휘발유"; }
function currentBssSpec() { return BSS_SPEC[S.settings.bssSpec] || BSS_SPECS[0]; }
function currentBssLabel() { const b = currentBssSpec(); return `${b.name} (${b.spec})`; }
function loadPlaces() {
  const p = loadJSON(LS.places, null) || {};
  S.fuelReports = p.fuelReports && typeof p.fuelReports === "object" ? p.fuelReports : {};
  S.bssReports = Array.isArray(p.bssReports) ? p.bssReports : [];
  S.bssStatus = p.bssStatus && typeof p.bssStatus === "object" ? p.bssStatus : {};
  S.osmStations = Array.isArray(p.osmStations) ? p.osmStations : [];
  S.placeLoadedAt = +p.placeLoadedAt || 0;
  const op = p.opinet && typeof p.opinet === "object" ? p.opinet : {};
  S.opinet = { calls: +op.calls || 0, day: op.day || todayKey(), avg: op.avg || null, cache: op.cache && typeof op.cache === "object" ? op.cache : {} };
  if (S.opinet.day !== todayKey()) { S.opinet.day = todayKey(); S.opinet.calls = 0; }
}
function savePlaces() {
  try { saveJSON(LS.places, { fuelReports: S.fuelReports, bssReports: S.bssReports, bssStatus: S.bssStatus, osmStations: S.osmStations, placeLoadedAt: S.placeLoadedAt, opinet: S.opinet }); } catch (e) { /* ignore */ }
}
/* 오피넷 API 키 (설정값 우선, 비어 있으면 기본 발급 키) */
function opinetKey() { const k = String(S.settings.opinetKey == null ? DEFAULT_OPINET_KEY : S.settings.opinetKey).trim(); return k; }
/* ══ WGS84 ↔ KATEC(한국 TM · Bessel 1841 · 원점 38°N/128°E · k=0.9996 · FE 400000 · FN 600000) ══
 * 오피넷 aroundAll.do 의 x/y 는 KATEC 좌표계 → WGS84 로 정확히 변환해 지도에 표시한다. */
const KATEC = (() => {
  const a = 6377397.155, invf = 299.1528128, f = 1 / invf, e2 = 2 * f - f * f, e4 = e2 * e2, e6 = e4 * e2;
  const k0 = 0.9996, lon0 = 128 * Math.PI / 180, lat0 = 38 * Math.PI / 180, FE = 400000, FN = 600000;
  const mOf = (lat) => a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * lat - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * lat) + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * lat) - (35 * e6 / 3072) * Math.sin(6 * lat));
  const M0 = mOf(lat0);
  function fromWgs84(latDeg, lngDeg) {
    const lat = latDeg * Math.PI / 180, lon = lngDeg * Math.PI / 180;
    const N = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2), T = Math.tan(lat) ** 2, C = (e2 / (1 - e2)) * Math.cos(lat) ** 2;
    const A = Math.cos(lat) * (lon - lon0), M = mOf(lat);
    const x = FE + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * (e2 / (1 - e2))) * A ** 5 / 120);
    const y = FN + k0 * (M - M0 + N * Math.tan(lat) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * (e2 / (1 - e2))) * A ** 6 / 720));
    return { x, y };
  }
  function toWgs84(x, y) {
    const M = M0 + (y - FN) / k0;
    const mu = M / (a * (1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256));
    const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const phi1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
    const C1 = (e2 / (1 - e2)) * Math.cos(phi1) ** 2, T1 = Math.tan(phi1) ** 2;
    const N1 = a / Math.sqrt(1 - e2 * Math.sin(phi1) ** 2), R1 = a * (1 - e2) / (1 - e2 * Math.sin(phi1) ** 2) ** 1.5;
    const D = (x - FE) / (N1 * k0);
    const lat = phi1 - (N1 * Math.tan(phi1) / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * e2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * e2 - 3 * C1 * C1) * D ** 6 / 720);
    const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * e2 + 24 * T1 * T1) * D ** 5 / 120) / Math.cos(phi1);
    return { lat: lat * 180 / Math.PI, lng: lon * 180 / Math.PI };
  }
  return { fromWgs84, toWgs84 };
})();
function placeAnchor() {
  if (S.driving && S.myPos) return { lat: S.myPos.lat, lng: S.myPos.lng };
  const a = restAnchor();
  return a ? { lat: a.lat, lng: a.lng } : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
}
function fuelStationKey(lat, lng, name = "") {
  return `${Number(lat).toFixed(4)}|${Number(lng).toFixed(4)}|${String(name).slice(0, 12)}`;
}
/* 주변 주유소 목록 (OSM 실제 위치 + 라이더 제보 가격) */
function nearbyFuelStations() {
  const a = placeAnchor();
  const list = [];
  const seen = new Set();
  for (const st of S.osmStations) {
    if (st.lat == null || st.lng == null) continue;
    const key = fuelStationKey(st.lat, st.lng, st.name || "");
    const rep = S.fuelReports[key] || null;
    seen.add(key);
    // 가격 우선순위: 라이더 최신 제보(더 최근) vs 오피넷 실시간(키 설정 시) — 최신 시각 기준
    const opinet = st.source === "opinet" && st.price ? { price: st.price, at: st.priceAt, byName: "오피넷 실시간" } : null;
    const repP = rep ? { price: rep.price, at: rep.at, byName: rep.byName || "라이더 제보" } : null;
    const bestPrice = (opinet && repP) ? ((repP.at || 0) >= (opinet.at || 0) ? repP : opinet) : (opinet || repP);
    list.push({ id: (st.source === "opinet" ? "opi_" : "osm_") + key, key, kind: "fuel", name: st.name || "주유소", brand: st.brand || "", lat: st.lat, lng: st.lng, source: st.source || "osm", price: bestPrice?.price || null, priceAt: bestPrice?.at || null, priceBy: bestPrice?.byName || "", distKm: haversineKm(a.lat, a.lng, st.lat, st.lng) });
  }
  for (const [key, r] of Object.entries(S.fuelReports)) {
    if (seen.has(key)) continue;
    list.push({ id: "rep_" + key, key, kind: "fuel", name: r.name || "라이더 제보 주유소", brand: "", lat: r.lat, lng: r.lng, source: "rider", price: r.price, priceAt: r.at, priceBy: r.byName || "", distKm: haversineKm(a.lat, a.lng, r.lat, r.lng) });
  }
  return list.sort((x, y) => x.distKm - y.distKm);
}
function bssStatusOf(st) {
  if (!st) return null;
  return S.bssStatus[st.id] || (st.status ? { status: st.status, at: st.statusAt || st.at, byName: st.statusByName || st.byName, byId: st.statusBy || st.byId } : null);
}
function nearbyBssStations() {
  const a = placeAnchor();
  const spec = currentBssSpec().id;
  const list = [];
  // ① 쿠루 공식 공개 목록(G.Station 415 · O.Station 436) — 선택 규격에 맞는 스테이션만
  if (spec === "gstation" || spec === "ostation") {
    const gen = spec === "gstation" ? "G" : "O";
    for (let i = 0; i < KOOROO_STATIONS.length; i += 1) {
      const r = KOOROO_STATIONS[i];
      if (r[4] !== gen) continue;
      const distKm = haversineKm(a.lat, a.lng, r[2], r[3]);
      if (distKm > 12) continue;
      list.push({ id: `koo_${i}`, name: r[0], addr: r[1], lat: r[2], lng: r[3], spec, source: "kooroo", distKm, status: null });
    }
  }
  // ② 라이더 제보 스테이션 (공식 목록에 없는 곳 · 다른 규격)
  for (const x of S.bssReports) {
    if (x.spec !== spec || x.lat == null || x.lng == null) continue;
    if (list.some((y) => y.id === x.id)) continue;
    list.push({ ...x, kind: "bss", source: "rider", distKm: haversineKm(a.lat, a.lng, x.lat, x.lng) });
  }
  for (const x of list) { const stt = bssStatusOf(x); if (stt) { x.status = stt.status; x.statusAt = stt.at; x.statusByName = stt.byName; x.statusBy = stt.byId; } }
  return list.sort((x, y) => x.distKm - y.distKm);
}
function placeMarkersForMap() {
  if (vehicleType() === "ev") return nearbyBssStations().filter((x) => x.distKm <= 4).slice(0, 25).map((x) => ({ id: x.id, kind: "bss", name: x.name, lat: x.lat, lng: x.lng, badge: bssStatusBadge(x), at: x.statusAt || x.at, source: x.source }));
  return nearbyFuelStations().map((x) => ({ id: x.id, kind: "fuel", name: x.name, lat: x.lat, lng: x.lng, badge: x.price ? `${fmtInt(x.price)}원/L` : "가격 제보 없음", price: x.price, at: x.priceAt, source: x.source }));
}
function bssStatusBadge(st) {
  const meta = st && st.status ? BSS_STATUS_MAP[st.status] : null;
  if (!meta) return `${currentBssSpec().name} · 상태 제보 없음`;
  return `${meta.emoji} ${meta.label} · ${fmtAgo(st.statusAt || st.at)}`;
}
/* 오피넷 호출 — 네이티브 httpGet(httpURLConnection, CORS 없음) 우선 → 직접 fetch → 공개 CORS 프록시 순서로 시도 */
async function opinetHttpGet(url) {
  if (S.native && typeof S.native.httpGet === "function") {
    try { const body = safeNative("httpGet", url); if (body && String(body).trim().startsWith("{")) return JSON.parse(body); } catch (e) { /* 다음 경로 */ }
  }
  try { const r = await fetch(url); if (r.ok) return await r.json(); } catch (e) { /* 다음 경로 */ }
  const proxies = [`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`, `https://corsproxy.io/?${encodeURIComponent(url)}`];
  for (const pu of proxies) {
    try { const r = await fetch(pu); if (r.ok) return await r.json(); } catch (e) { /* 다음 프록시 */ }
  }
  throw new Error("오피넷 응답을 받지 못했어요 (CORS·네트워크)");
}
function opinetQuotaLeft() { return Math.max(0, OPINET_DAILY_LIMIT - (+(S.opinet?.calls || 0))); }
async function fetchOpinetAvg(force = false) {
  const key = opinetKey();
  if (!key) return null;
  const now = Date.now();
  const avg = S.opinet?.avg;
  if (!force && avg && now - (avg.at || 0) < OPINET_AVG_TTL) return avg;
  if (opinetQuotaLeft() <= 0) return avg || null;
  S.opinet.calls = (+S.opinet.calls || 0) + 1; S.opinet.day = todayKey(); savePlaces();
  const j = await opinetHttpGet(`https://www.opinet.co.kr/api/avgAllPrice.do?code=${encodeURIComponent(key)}&out=json`);
  const oil = Array.isArray(j?.RESULT?.OIL) ? j.RESULT.OIL : [];
  const gas = oil.find((o) => o.PRODCD === "B027") || null;
  if (gas) {
    S.opinet.avg = { price: Math.round(+gas.PRICE || 0), diff: +gas.DIFF || 0, date: gas.TRADE_DT || "", at: now };
    savePlaces();
  }
  return S.opinet.avg;
}
/* 오피넷 aroundAll.do — 권역/좌표(1km 격자) 캐시 30분 TTL + 수동 새로고침 60초 쿨다운 + 일 280콜 한도 */
async function fetchOpinetAround(force = false) {
  const key = opinetKey();
  if (!key) return null;
  const a = placeAnchor();
  const kt = KATEC.fromWgs84(a.lat, a.lng);
  const kx = Math.round(kt.x / 1000) * 1000, ky = Math.round(kt.y / 1000) * 1000;
  const gridKey = `${kx}_${ky}`;
  const now = Date.now();
  const cache = S.opinet.cache || (S.opinet.cache = {});
  let entry = cache[gridKey];
  if (!entry || !Array.isArray(entry.stations) || !entry.stations.length) {
    // 같은 격자에 없으면 주변 3x3 격자 캐시라도 재사용 (API 절약)
    for (const d of [[-1000, 0], [1000, 0], [0, -1000], [0, 1000]]) {
      const e2c = cache[`${kx + d[0]}_${ky + d[1]}`];
      if (e2c && Array.isArray(e2c.stations) && e2c.stations.length && now - (e2c.at || 0) < OPINET_CACHE_TTL) { entry = e2c; break; }
    }
  }
  const fresh = entry && now - (entry.at || 0) < OPINET_CACHE_TTL;
  if (fresh && !force) { S.opinetCacheHit = true; return entry.stations; }
  if (force && entry && now - (entry.at || 0) < OPINET_REFRESH_COOLDOWN) {
    S.opinetCacheHit = true;
    S.placeError = `오피넷 새로고침은 1분에 한 번만 가능해요 — ${Math.ceil((OPINET_REFRESH_COOLDOWN - (now - entry.at)) / 1000)}초 뒤 다시 시도 (캐시 표시 중)`;
    return entry.stations;
  }
  if (opinetQuotaLeft() <= 0) {
    S.opinetCacheHit = true;
    S.placeError = `오늘 오피넷 호출 한도(${OPINET_DAILY_LIMIT}콜)를 다 썼어요 — 캐시·라이더 제보가·전국 평균가로 안내해요`;
    return entry ? entry.stations : [];
  }
  S.opinetCacheHit = false;
  S.opinet.calls = (+S.opinet.calls || 0) + 1; S.opinet.day = todayKey(); savePlaces();
  const url = `https://www.opinet.co.kr/api/aroundAll.do?code=${encodeURIComponent(key)}&x=${kx}&y=${ky}&radius=1500&sort=1&prodcd=B027&out=json`;
  const j = await opinetHttpGet(url);
  const oil = Array.isArray(j?.RESULT?.OIL) ? j.RESULT.OIL : [];
  const stations = oil.map((o) => {
    const w = KATEC.toWgs84(+(o.GIS_X_COOR || o.GIS_X_COORDINATE), +(o.GIS_Y_COOR || o.GIS_Y_COORDINATE));
    return { id: String(o.UNI_ID || uid("opi")), name: o.OS_NM || "주유소", brand: o.POLL_DIV_CD || "", lat: +w.lat.toFixed(6), lng: +w.lng.toFixed(6), price: +o.PRICE || null, distM: +o.DISTANCE || null, priceAt: now, source: "opinet", osm: false };
  }).filter((x) => isFinite(x.lat) && isFinite(x.lng));
  if (stations.length) {
    cache[gridKey] = { at: now, stations };
    // 오래된 격자 캐시 정리(최대 40개)
    const keys = Object.keys(cache);
    if (keys.length > 40) keys.sort((x, y) => (cache[x].at || 0) - (cache[y].at || 0)).slice(0, keys.length - 40).forEach((k) => delete cache[k]);
    savePlaces();
  }
  return stations.length ? stations : (entry ? entry.stations : []);
}
/* OSM Overpass 공개 지도에서 주유소 실제 위치 조회 (무키·무료). 실패 시 거짓 데이터를 만들지 않고 오류를 보여준다. */
async function loadNearbyFuelStations(force = false) {
  if (S.placeLoading) return S.osmStations;
  const a = placeAnchor();
  if (!force && S.osmStations.length && Date.now() - S.placeLoadedAt < 10 * 60000) return S.osmStations;
  S.placeLoading = true; S.placeError = "";
  // ① 오피넷 실시간 가격(기본 키 연결) — 권역 캐시·한도·폴백 적용
  if (opinetKey()) {
    try {
      const opi = await fetchOpinetAround(force);
      if (opi && opi.length) {
        S.osmStations = opi; S.placeLoadedAt = Date.now(); savePlaces();
        fetchOpinetAvg(false).catch(() => {}); // 전국 평균가(시간당 1회 캐시) 함께 갱신
        S.placeLoading = false;
        return S.osmStations;
      }
    } catch (e) {
      S.placeError = `오피넷 실시간 가격을 불러오지 못했어요 — ${e.message || "오류"} · 공개 지도(OSM)로 대체합니다`;
      fetchOpinetAvg(false).catch(() => {});
    }
  }
  const q = `[out:json][timeout:8];(node["amenity"="fuel"](around:1500,${a.lat.toFixed(5)},${a.lng.toFixed(5)});way["amenity"="fuel"](around:1500,${a.lat.toFixed(5)},${a.lng.toFixed(5)}););out center tags 30;`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q), signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    const els = Array.isArray(j?.elements) ? j.elements : [];
    const out = [];
    const seen = new Set();
    for (const el of els) {
      const lat = el.lat ?? el.center?.lat; const lng = el.lon ?? el.center?.lon;
      if (lat == null || lng == null) continue;
      const tags = el.tags || {};
      const name = tags.name || tags.brand || tags.operator || "주유소";
      const key = fuelStationKey(lat, lng, name);
      if (seen.has(key)) continue; seen.add(key);
      out.push({ id: String(el.id), name, brand: tags.brand || tags.operator || "", lat, lng, osm: true });
    }
    S.osmStations = out;
    S.placeLoadedAt = Date.now();
    savePlaces();
  } catch (e) {
    S.placeError = (S.placeError ? S.placeError + " / " : "") + `공개 지도(OSM)에서 주유소 위치를 불러오지 못했어요 — ${e.name === "AbortError" ? "응답 시간 초과" : (e.message || "네트워크 오류")}`;
  } finally {
    clearTimeout(timer);
    S.placeLoading = false;
  }
  return S.osmStations;
}
async function toggleMapPlaces() {
  const want = vehicleType() === "ev" ? "bss" : "fuel";
  S.placeFilter = S.placeFilter === want ? "off" : want;
  if (S.placeFilter === want && vehicleType() === "ice") await loadNearbyFuelStations(false);
  renderMapOverlays();
  if (S.placeFilter === want) openPlaceSheet();
}
function reportFuelPrice(key, price, meta = {}) {
  const p = Math.round(+price || 0);
  if (!(p >= 500 && p <= 5000)) { toast("휘발유 가격(원/L)을 500~5,000 사이로 입력해주세요", "err"); return { ok: false }; }
  const base = S.fuelReports[key] || {};
  const lat = meta.lat ?? base.lat; const lng = meta.lng ?? base.lng;
  if (lat == null || lng == null) { toast("주유소 위치가 필요해요", "err"); return { ok: false }; }
  const now = Date.now();
  const rep = { name: meta.name || base.name || "라이더 제보 주유소", lat, lng, price: p, at: now, byName: S.profile?.name || "라이더", byId: S.profile?.id };
  S.fuelReports[key] = rep;
  savePlaces();
  awardMileage(FUEL_REPORT_MILEAGE, "주유소 가격 제보", { lat, lng });
  const ev = { t: "fuel", key, name: rep.name, lat, lng, price: p, at: now, from: S.profile?.id, byName: rep.byName };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`⛽ ${rep.name} 휘발유 ${fmtInt(p)}원/L 제보 (+${FUEL_REPORT_MILEAGE}P)`, "ok");
  refreshTrapUi();
  return { ok: true, report: rep };
}
function reportBssStation({ name, spec, note = "" } = {}) {
  const a = placeAnchor();
  const sp = BSS_SPEC[spec] || currentBssSpec();
  const nm = String(name || "").trim();
  if (!nm) { toast("스테이션 이름을 입력해주세요", "err"); return { ok: false }; }
  const now = Date.now();
  const st = { id: uid("bss"), name: nm.slice(0, 40), spec: sp.id, lat: a.lat, lng: a.lng, note: String(note || "").slice(0, 60), at: now, byName: S.profile?.name || "라이더", byId: S.profile?.id };
  S.bssReports.unshift(st);
  S.bssReports = S.bssReports.slice(0, 200);
  savePlaces();
  awardMileage(BSS_REPORT_MILEAGE, "배터리 스테이션 제보", { lat: a.lat, lng: a.lng });
  const ev = { t: "bss", id: st.id, name: st.name, spec: st.spec, lat: st.lat, lng: st.lng, note: st.note, at: now, from: S.profile?.id, byName: st.byName };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`🔋 ${sp.name} 스테이션 제보 (+${BSS_REPORT_MILEAGE}P)`, "ok");
  refreshTrapUi();
  return { ok: true, station: st };
}
function reportBssStatus(stationId, status, metaIn = {}) {
  const meta = BSS_STATUS_MAP[status];
  if (!stationId || !meta) return { ok: false };
  const fromList = nearbyBssStations().find((x) => x.id === stationId) || S.bssReports.find((x) => x.id === stationId) || {};
  const st = { id: stationId, name: metaIn.name || fromList.name || "배터리 스테이션", spec: metaIn.spec || fromList.spec || currentBssSpec().id, lat: metaIn.lat != null ? +metaIn.lat : fromList.lat, lng: metaIn.lng != null ? +metaIn.lng : fromList.lng };
  const prev = S.bssStatus[stationId];
  const now = Date.now();
  if (prev && prev.byId === S.profile?.id && now - (prev.at || 0) < 60000) { toast("방금 상태를 제보했어요 — 잠시 후 다시 가능"); return { ok: false, reason: "cooldown" }; }
  S.bssStatus[stationId] = { status, at: now, byId: S.profile?.id, byName: S.profile?.name || "라이더" };
  savePlaces();
  awardMileage(BSS_STATUS_MILEAGE, `배터리 상태 제보 (${meta.label})`, { stationId, lat: st.lat, lng: st.lng });
  const ev = { t: "bss", action: "status", id: stationId, spec: st.spec, name: st.name, lat: st.lat, lng: st.lng, status, at: now, from: S.profile?.id, byName: S.profile?.name };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`${meta.emoji} ${st.name} — ${meta.label} 제보 (+${BSS_STATUS_MILEAGE}P)`, "ok");
  refreshTrapUi();
  return { ok: true, station: { ...st, status, statusAt: now, statusBy: S.profile?.id, statusByName: S.profile?.name } };
}
function handlePlaceEvent(p) {
  if (p.t === "fuel") {
    const key = p.key || fuelStationKey(p.lat, p.lng, p.name || "");
    const prev = S.fuelReports[key];
    if (!prev || (prev.at || 0) < (p.at || 0)) {
      S.fuelReports[key] = { name: p.name || "주유소", lat: +p.lat, lng: +p.lng, price: +p.price || 0, at: p.at || Date.now(), byName: p.byName || p.name || "라이더", byId: p.from };
      savePlaces();
      if (p.from !== S.profile?.id) toast(`⛽ ${p.byName || "라이더"}님이 ${p.name || "주유소"} 휘발유 가격 ${fmtInt(p.price || 0)}원/L 제보`);
      if (S.screen === "map") renderMapOverlays();
    }
  } else if (p.t === "bss") {
    let st = S.bssReports.find((x) => x.id === p.id);
    if (p.action === "status") {
      const prev = S.bssStatus[p.id];
      if (!prev || (prev.at || 0) <= (p.at || 0)) {
        S.bssStatus[p.id] = { status: p.status || "full", at: p.at || Date.now(), byId: p.from, byName: p.byName || "라이더" };
        savePlaces();
        const meta = BSS_STATUS_MAP[p.status || "full"];
        if (p.from !== S.profile?.id) toast(`${meta?.emoji || "🔋"} ${p.byName || "라이더"}님이 ${p.name || "배터리 스테이션"} — ${meta?.label || "상태"} 제보`);
        if (S.screen === "map") renderMapOverlays();
      }
    } else if (p.id && !st) {
      S.bssReports.unshift({ id: p.id, name: p.name || "배터리 스테이션", spec: p.spec || "gstation", lat: +p.lat, lng: +p.lng, note: p.note || "", at: p.at || Date.now(), byName: p.byName || "라이더", byId: p.from });
      S.bssReports = S.bssReports.slice(0, 200);
      savePlaces();
      if (p.from !== S.profile?.id) toast(`🔋 ${p.byName || "라이더"}님이 ${BSS_SPEC[p.spec]?.name || "배터리"} 스테이션 제보`);
      if (S.screen === "map") renderMapOverlays();
    }
  }
  refreshTrapUi();
}
function mapSearchLink(query, lat, lng) {
  return `https://map.kakao.com/link/search/${encodeURIComponent(query)}`;
}
function naverSearchLink(query, lat, lng) {
  const c = lat != null && lng != null ? `?c=${lng.toFixed(5)},${lat.toFixed(5)},15,0,0,0,dh` : "";
  return `https://map.naver.com/v5/search/${encodeURIComponent(query)}${c}`;
}
function openVehicleSheet() {
  openSheet({
    title: "🏍️ 내 차종 · 공유 배터리 규격",
    desc: "차종을 바꾸면 지도·주변 찾기·가계부가 <b>주유소(휘발유)</b> 또는 <b>공유 배터리 스테이션(BSS)</b>에 맞게 전환돼요.",
    body: `
      <div class="seg" id="veh-seg">
        <button type="button" class="${vehicleType() === "ice" ? "on" : ""}" data-veh="ice">🏍️ 내연기관 (휘발유)</button>
        <button type="button" class="${vehicleType() === "ev" ? "on" : ""}" data-veh="ev">⚡ 전기스쿠터 (공유 배터리)</button>
      </div>
      <div id="veh-ev-box" class="${vehicleType() === "ev" ? "" : "hidden"}" style="margin-top:10px">
        <div class="hint" style="margin-bottom:8px">공유 배터리 규격(BSS)은 서로 <b>호환되지 않아요</b>. 타는 기종에 맞는 규격을 고르세요.</div>
        ${BSS_SPECS.map((b) => `<button class="veh-spec ${S.settings.bssSpec === b.id ? "on" : ""}" type="button" data-bss="${b.id}">
          <b>${esc(b.name)} <small>${esc(b.spec)}</small></b>
          <small>${esc(b.brands)}</small>
          <small class="muted">${esc(b.note)}</small>
        </button>`).join("")}
      </div>
      <button class="btn btn-primary btn-block" type="button" id="veh-save" style="margin-top:12px">차종 저장</button>`,
    onMount(el, close) {
      let veh = vehicleType(); let bss = currentBssSpec().id;
      el.querySelectorAll("[data-veh]").forEach((b) => b.addEventListener("click", () => {
        veh = b.dataset.veh;
        el.querySelectorAll("[data-veh]").forEach((x) => x.classList.toggle("on", x === b));
        el.querySelector("#veh-ev-box").classList.toggle("hidden", veh !== "ev");
      }));
      el.querySelectorAll("[data-bss]").forEach((b) => b.addEventListener("click", () => {
        bss = b.dataset.bss;
        el.querySelectorAll("[data-bss]").forEach((x) => x.classList.toggle("on", x === b));
      }));
      el.querySelector("#veh-save").addEventListener("click", () => {
        S.settings.vehicleType = veh; S.settings.bssSpec = bss;
        S.placeFilter = "off";
        saveJSON(LS.settings, S.settings);
        close(); renderAll();
        if (veh === "ev") openPlaceSheet();
        toast(veh === "ev" ? `⚡ 전기스쿠터 · ${BSS_SPEC[bss].name} 규격으로 전환했어요` : "🏍️ 내연기관 · 주유소 모드로 전환했어요", "ok");
      });
    },
  });
}
async function openPlaceSheet() {
  const ev = vehicleType() === "ev";
  const sp = currentBssSpec();
  openSheet({
    title: ev ? `⚡ ${sp.name} 스테이션` : "⛽ 주변 주유소 · 휘발유 가격",
    desc: ev ? "선택한 공유 배터리 규격에 맞는 스테이션만 보여줘요. 라이더 실시간 상태 제보(완충 여유·배터리 부족)로 최신 상황을 확인하세요." : "내 위치 주변 주유소 실제 위치와 휘발유 가격을 보여줘요. 가격은 라이더 제보 또는 오피넷 실시간(키 설정 시)이에요.",
    body: `<div id="place-sheet-host"></div>`,
    onMount() { /* 아래에서 채움 */ },
  });
  renderPlaceSheet();
  if (!ev && !S.osmStations.length) {
    await loadNearbyFuelStations(true);
    renderPlaceSheet();
  }
}
function placeSheetBody() {
  const a = placeAnchor();
  const ev = vehicleType() === "ev";
  if (!ev) {
    const list = nearbyFuelStations();
    const avg = S.opinet?.avg;
    const rows = list.map((s) => {
      const priceTxt = s.price ? `<span class="pl-price">${fmtInt(s.price)}원/L <small>${esc(s.priceBy || "라이더")} · ${fmtAgo(s.priceAt)}</small></span>` : `<span class="pl-price none">가격 정보 없음 — 라이더 제보 가능</span>`;
      return `<div class="place-row" data-place-id="${esc(s.id)}" data-place-key="${esc(s.key)}" data-source="${esc(s.source)}">
        <div class="pl-ico">⛽</div>
        <div class="pl-main"><b>${esc(s.name)}</b><small>${fmtDistM(s.distKm)} · ${s.source === "opinet" ? "오피넷 실시간(휘발유 B027, 30분 캐시)" : s.source === "osm" ? "위치: OpenStreetMap" : "위치: 라이더 제보"}</small>${priceTxt}</div>
        <div class="pl-btns">
          <button class="btn btn-primary btn-sm" type="button" data-action="fuel-to-expense" data-key="${esc(s.key)}" data-name="${esc(s.name)}">⛽ 주유비 기록</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="fuel-report-open" data-key="${esc(s.key)}" data-name="${esc(s.name)}" data-lat="${s.lat}" data-lng="${s.lng}">가격 제보 (+${FUEL_REPORT_MILEAGE}P)</button>
        </div>
      </div>`;
    }).join("");
    const opKey = opinetKey();
    const quotaLine = opKey
      ? `오피넷 실시간 연동 중 · 오늘 호출 ${S.opinet?.calls || 0}/${OPINET_DAILY_LIMIT}콜 · 권역 30분 캐시${S.opinetCacheHit ? " 사용 중" : ""}${avg ? ` · 전국 평균 휘발유 ${fmtInt(avg.price)}원/L (${avg.date || "오피넷"})` : ""}`
      : "오피넷 API 키 미설정 — 라이더 제보 가격과 OSM 위치로 안내해요. 설정에서 키를 넣으면 즉시 실시간 가격이 연동돼요.";
    return `<div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>⛽ 내 주변 주유소 (휘발유)</h3><span class="sub">${S.placeLoading ? "불러오는 중…" : `${list.length}곳`}</span></div>
      ${S.placeError ? `<div class="notice-strip warn"><span>⚠️</span><div>${esc(S.placeError)}<br>아래 지도 앱에서 실제 주유소와 최신 가격을 확인할 수 있어요.</div></div>` : ""}
      <div class="place-list">${rows || `<div class="log-empty">${S.placeLoading ? "주유소 위치를 불러오는 중이에요…" : "주변 주유소 정보가 없어요. 아래 지도 앱에서 확인하거나, 직접 본 주유소 가격을 제보해 주세요."}</div>`}</div>
      <button class="btn btn-ghost btn-block btn-sm" type="button" id="place-refresh" style="margin-top:8px">🔄 실시간 가격 새로고침 (1분 쿨다운)</button>
      <div class="hint" id="opinet-status" style="margin-top:8px">${esc(quotaLine)}<br>라이더 제보 가격은 제보 시각·제보자 표시 · 제보 +${FUEL_REPORT_MILEAGE}P. 최신 공식 가격은 아래 버튼으로도 확인하세요.</div>
      <div class="btn-row" style="margin-top:8px">
        <a class="btn btn-ghost btn-sm" href="https://www.opinet.co.kr/" target="_blank" rel="noopener">오피넷 최신가</a>
        <a class="btn btn-ghost btn-sm" href="${mapSearchLink("주유소", a.lat, a.lng)}" target="_blank" rel="noopener">카카오맵 주유소</a>
        <a class="btn btn-ghost btn-sm" href="${naverSearchLink("주유소", a.lat, a.lng)}" target="_blank" rel="noopener">네이버지도 주유소</a>
      </div>
      <div class="row-actions" style="margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" data-action="fuel-report-open" data-key="fuel_new_${Date.now()}" data-name="" data-lat="${a.lat}" data-lng="${a.lng}">📍 현재 위치 주유소 가격 직접 제보</button></div>
    </div>`;
  }
  const sp = currentBssSpec();
  const list = nearbyBssStations();
  const official = (sp.id === "gstation" || sp.id === "ostation");
  const shown = list.slice(0, 12);
  const rows = shown.map((s) => {
    const meta = s.status ? BSS_STATUS_MAP[s.status] : null;
    const stTxt = meta ? `${meta.emoji} ${meta.label} · ${fmtAgo(s.statusAt || s.at)} ${esc(s.statusByName || "")}` : "실시간 상태 제보 없음";
    const srcTxt = s.source === "kooroo" ? `쿠루 공식 목록 · ${esc(s.addr || "")}` : `라이더 제보 ${fmtAgo(s.at)}${s.note ? " · " + esc(s.note) : ""}`;
    return `<div class="place-row" data-place-id="${esc(s.id)}" data-source="${esc(s.source || "rider")}">
      <div class="pl-ico">🔋</div>
      <div class="pl-main"><b>${esc(s.name)}</b><small>${fmtDistM(s.distKm)} · ${srcTxt}</small><span class="pl-price ${meta ? meta.cls : "none"}">${stTxt}</span></div>
      <div class="pl-btns">
        <button class="btn btn-primary btn-sm" type="button" data-action="bss-status" data-id="${esc(s.id)}" data-status="full" data-name="${esc(s.name)}" data-spec="${esc(sp.id)}" data-lat="${s.lat}" data-lng="${s.lng}">🔋 완충 여유 (+${BSS_STATUS_MILEAGE}P)</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="bss-status" data-id="${esc(s.id)}" data-status="low" data-name="${esc(s.name)}" data-spec="${esc(sp.id)}" data-lat="${s.lat}" data-lng="${s.lng}">⚠️ 배터리 부족 (+${BSS_STATUS_MILEAGE}P)</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="bss-to-expense" data-name="${esc(s.name)}">🔋 충전비 기록</button>
      </div>
    </div>`;
  }).join("");
  const intro = official
    ? `쿠루 공식 공개 목록 <b>${KOOROO_META.total}곳</b>(G.Station ${KOOROO_META.g} · O.Station ${KOOROO_META.o}) 중 <b>${sp.id === "gstation" ? "G.Station" : "O.Station"}</b> 내 주변 ${list.filter((x) => x.source === "kooroo").length}곳을 표시해요. G.Station과 O.Station은 <b>호환되지 않아요</b>. (${esc(KOOROO_META.source)} · ${KOOROO_META.fetchedAt} 수집)`
    : `${esc(sp.name)} 공개 위치 목록이 없어 <b>라이더 제보 스테이션</b>(${list.length}곳)만 표시해요. 공식 앱/지도로 위치를 확인하고, 현장에서 본 스테이션을 제보해 주세요.`;
  return `<div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>⚡ ${esc(sp.name)} <small style="color:var(--muted)">${esc(sp.spec)}</small></h3><span class="sub">${esc(sp.note)}</span></div>
      <div class="hint" style="margin-bottom:8px"><b>${esc(sp.brands)}</b><br>${intro}</div>
      <div class="place-list">${rows || `<div class="log-empty">${esc(sp.name)} 스테이션이 주변에 없어요. 이용 중인 스테이션을 제보해 주세요 (+${BSS_REPORT_MILEAGE}P).</div>`}</div>
      ${list.length > shown.length ? `<div class="hint" style="margin-top:6px">가까운 ${shown.length}곳 표시 중 · 주변 ${list.length}곳 (지도 핀은 4km 이내 최대 25곳)</div>` : ""}
      <button class="btn btn-primary btn-block" type="button" id="bss-report-open" style="margin-top:8px">🔋 현재 위치 스테이션 제보 (+${BSS_REPORT_MILEAGE}P)</button>
      <div class="btn-row" style="margin-top:8px">
        ${sp.appUrl ? `<a class="btn btn-ghost btn-sm" href="${sp.appUrl}" target="_blank" rel="noopener">${esc(sp.name.split(" ")[0])} 공식 앱/사이트</a>` : ""}
        <a class="btn btn-ghost btn-sm" href="${mapSearchLink(sp.mapQuery, a.lat, a.lng)}" target="_blank" rel="noopener">카카오맵 ${esc(sp.mapQuery)}</a>
        <a class="btn btn-ghost btn-sm" href="${naverSearchLink(sp.mapQuery, a.lat, a.lng)}" target="_blank" rel="noopener">네이버지도로 찾기</a>
      </div>
      <div class="hint" style="margin-top:8px">실시간 잔여 배터리 수량은 공식 앱에서 확인하고, 현장 상태(🔋 완충 여유 / ⚠️ 배터리 부족)를 제보하면 같은 방 라이더에게 즉시 공유돼요. 앱은 <b>가짜 위치·가짜 잔량을 만들지 않아요</b>.</div>
    </div>`;
}
function renderPlaceSheet() {
  const host = document.querySelector(".sheet #place-sheet-host");
  if (!host) return;
  host.innerHTML = placeSheetBody();
  bindPlaceSheet(host);
}
function placeSheetOpenNow() { return !!document.querySelector(".sheet #place-sheet-host"); }
function bindPlaceSheet(host) {
  const refresh = host.querySelector("#place-refresh");
  if (refresh) refresh.addEventListener("click", async () => { refresh.textContent = "🔄 불러오는 중…"; await loadNearbyFuelStations(true); renderPlaceSheet(); });
  const bssBtn = host.querySelector("#bss-report-open");
  if (bssBtn) bssBtn.addEventListener("click", () => openBssReportSheet());
}
function openFuelReportSheet(key, name, lat, lng) {
  openSheet({
    title: "⛽ 휘발유 가격 제보",
    desc: `${esc(name || "현재 위치 주유소")}의 <b>보통휘발유(원/L)</b> 가격을 알려주세요. 제보 시각과 제보자가 함께 표시되고 <b>+${FUEL_REPORT_MILEAGE}P</b>가 적립돼요.`,
    body: `<div class="field"><label for="fuel-name">주유소 이름</label><input type="text" id="fuel-name" maxlength="40" value="${esc(name || "")}" placeholder="예: 오금 SK주유소"></div>
      <div class="field"><label for="fuel-price">휘발유 가격 (원/L) <span class="req">*</span></label><input type="number" id="fuel-price" inputmode="numeric" placeholder="1680" min="500" max="5000"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="fuel-save">가격 제보 (+${FUEL_REPORT_MILEAGE}P)</button>`,
    onMount(el, close) {
      el.querySelector("#fuel-save").addEventListener("click", () => {
        const nm = el.querySelector("#fuel-name").value.trim() || "라이더 제보 주유소";
        const price = Number(el.querySelector("#fuel-price").value);
        const k = key && !String(key).startsWith("fuel_new_") ? key : fuelStationKey(lat, lng, nm);
        const r = reportFuelPrice(k, price, { lat, lng, name: nm });
        if (r.ok) { close(); if (placeSheetOpenNow()) setTimeout(openPlaceSheet, 60); }
      });
    },
  });
}
function openBssReportSheet() {
  const sp = currentBssSpec();
  openSheet({
    title: `🔋 ${sp.name} 스테이션 제보`,
    desc: `현재 GPS 위치에 있는 <b>${esc(sp.name)} (${esc(sp.spec)})</b> 스테이션을 같은 방 라이더와 공유해요. 제보 <b>+${BSS_REPORT_MILEAGE}P</b>.`,
    body: `<div class="field"><label for="bss-name">스테이션 이름 <span class="req">*</span></label><input type="text" id="bss-name" maxlength="40" placeholder="예: 오금역 2번 출구 교환소"></div>
      <div class="field"><label for="bss-note">메모 (선택)</label><input type="text" id="bss-note" maxlength="60" placeholder="예: 24시 · 배터리 100% 충전 많음"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="bss-save">스테이션 제보 (+${BSS_REPORT_MILEAGE}P)</button>`,
    onMount(el, close) {
      el.querySelector("#bss-save").addEventListener("click", () => {
        const r = reportBssStation({ name: el.querySelector("#bss-name").value, spec: sp.id, note: el.querySelector("#bss-note").value });
        if (r.ok) { close(); if (placeSheetOpenNow()) setTimeout(openPlaceSheet, 60); }
      });
    },
  });
}

/* ════════════════════════ v4.0.1 킬러 기능 ①: 당일 현장 돌발 제보 (4시간 자동 소멸) ════════════════════════ */
function loadExtras() {
  const hz = loadJSON(LS.hazards, []);
  S.hazards = new Map();
  if (Array.isArray(hz)) hz.forEach((h) => { if (h && h.id && h.lat != null && (h.expiresAt || 0) > Date.now()) S.hazards.set(h.id, { ...h }); });
  S.bikeReviews = (loadJSON(LS.bikeReviews, []) || []).filter((r) => r && r.id);
  S.bikeReports = (loadJSON(LS.bikeReports, []) || []).filter((r) => r && r.id);
  S.receipts = (loadJSON(LS.receipts, []) || []).filter((r) => r && r.id);
  S.partnerInquiries = (loadJSON(LS.partnerInquiries, []) || []).filter((r) => r && r.id);
  const bv = loadJSON(LS.bikeVotes, {});
  S.bikeVotes = bv && typeof bv === "object" ? bv : {};
}
function saveHazards() { try { saveJSON(LS.hazards, Array.from(S.hazards.values())); } catch (e) { /* ignore */ } }
function saveExtras() {
  try {
    saveJSON(LS.bikeReviews, S.bikeReviews.slice(0, 500));
    saveJSON(LS.bikeReports, S.bikeReports.slice(0, 200));
    saveJSON(LS.receipts, S.receipts.slice(0, 120));
    saveJSON(LS.partnerInquiries, S.partnerInquiries.slice(0, 100));
    saveJSON(LS.bikeVotes, S.bikeVotes);
  } catch (e) { /* ignore */ }
}
function hazardMeta(kind) { return HAZARD_KIND[kind] || HAZARD_KIND.etc; }
function activeHazards(now = Date.now()) { return Array.from(S.hazards.values()).filter((h) => (h.expiresAt || 0) > now).sort((a, b) => (b.at || 0) - (a.at || 0)); }
function pruneHazards(now = Date.now(), notify = true) {
  let removed = 0;
  for (const [id, h] of Array.from(S.hazards.entries())) if ((h.expiresAt || 0) <= now) { S.hazards.delete(id); removed += 1; }
  if (removed) { saveHazards(); if (notify) toast(`🚧 돌발 제보 ${removed}건이 4시간 경과로 자동 소멸됐어요`); if (S.screen === "map") renderMapOverlays(); }
  return removed;
}
function reportHazard(kind = "elevator", note = "", lat = null, lng = null) {
  const la = lat != null ? +lat : (S.myPos ? S.myPos.lat : null);
  const ln = lng != null ? +lng : (S.myPos ? S.myPos.lng : null);
  if (la == null || ln == null) { toast("현재 위치가 필요해요 — 운행을 시작하면 GPS와 함께 제보돼요", "err"); return { ok: false, reason: "no-pos" }; }
  const now = Date.now();
  const m = hazardMeta(kind);
  const h = { id: uid("hz"), kind: m.value, lat: la, lng: ln, note: String(note || "").slice(0, 60), at: now, expiresAt: now + HAZARD_TTL_MS, from: S.profile?.id, name: S.profile?.name || "라이더" };
  S.hazards.set(h.id, h);
  saveHazards();
  awardMileage(HAZARD_REPORT_MILEAGE, `현장 돌발 제보 (${m.label})`, { lat: la, lng: ln });
  const ev = { t: "hazard", id: h.id, kind: h.kind, lat: h.lat, lng: h.lng, note: h.note, at: now, expiresAt: h.expiresAt, from: h.from, name: h.name };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`${m.emoji} ${m.label} 제보 (+${HAZARD_REPORT_MILEAGE}P) · 4시간 뒤 자동 소멸`, "ok");
  refreshTrapUi();
  return { ok: true, hazard: h };
}
function handleHazardEvent(p) {
  if (!p || !p.id) return;
  if (p.t === "help") { handleHelpEvent(p); return; }
  const now = Date.now();
  const exp = Math.min(p.expiresAt || (p.at || now) + HAZARD_TTL_MS, now + HAZARD_TTL_MS);
  if (exp <= now) return;
  if (S.hazards.has(p.id)) return;
  const h = { id: p.id, kind: p.kind || "etc", lat: +p.lat, lng: +p.lng, note: p.note || "", at: p.at || now, expiresAt: exp, from: p.from, name: p.name || "라이더", help: p.kind === "help" ? { reason: p.reason || "", phone: "" } : null };
  if (h.lat == null || h.lng == null) return;
  S.hazards.set(h.id, h);
  saveHazards();
  const m = hazardMeta(h.kind);
  if (p.from !== S.profile?.id) { toast(`${m.emoji} ${p.name || "라이더"}님: ${m.label}${h.note ? " — " + h.note : ""}${p.distText ? " · " + p.distText : ""}`); vibrate([50, 40, 50]); }
  refreshTrapUi();
}
function openHazardSheet(initialKind = "elevator") {
  S.hazardKind = HAZARD_KIND[initialKind] ? initialKind : "elevator";
  const now = Date.now();
  const list = activeHazards(now);
  const rows = list.map((h) => { const m = hazardMeta(h.kind); return `<div class="trap-row" data-hazard-id="${esc(h.id)}"><div class="tr-main"><b>${m.emoji} ${esc(m.label)}${h.note ? " · " + esc(h.note) : ""}</b><small>${esc(h.name || "라이더")} · ${fmtAgo(h.at)} · ${Math.max(1, Math.ceil(((h.expiresAt || now) - now) / 60000))}분 남음 · 4시간 자동 소멸</small></div></div>`; }).join("");
  openSheet({
    title: "🚧 당일 현장 돌발 제보",
    desc: "엘베 점검·도로 통제·주정차 단속처럼 <b>오늘 바로 쓸모 있는 현장 정보</b>를 1초 만에 제보해요. 4시간이 지나면 자동으로 사라지고, 같은 방 라이더에게 실시간 공유돼요.",
    body: `<div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🚧 지금 위치에 돌발 제보</h3><span class="sub">+${HAZARD_REPORT_MILEAGE}P</span></div>
      <div class="chip-wrap" id="hazard-kind-chips">${HAZARD_KINDS.map((k) => `<button class="chip sm ${S.hazardKind === k.value ? "on" : ""}" type="button" data-hazard-kind="${k.value}">${k.emoji} ${esc(k.label)}</button>`).join("")}</div>
      <div class="field" style="margin-top:8px"><label for="hazard-note">한 줄 설명 (선택)</label><input type="text" id="hazard-note" maxlength="60" placeholder="예: 3단지 2호기 엘베 점검 중 · 지하주차장 입구 통제"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="hazard-report-now">🚧 돌발 제보하기 (+${HAZARD_REPORT_MILEAGE}P)</button>
      <div class="hint" style="margin-top:6px">제보는 4시간(TTL) 뒤 자동 소멸돼요. 같은 방 라이더에게 즉시 공유됩니다.</div></div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>진행 중인 현장 정보</h3><span class="sub">${list.length}건 · 4시간 자동 소멸</span></div>
        <div id="hazard-active-list">${rows || '<div class="log-empty">오늘 올라온 돌발 정보가 없어요. 첫 제보를 남겨주세요.</div>'}</div></div>`,
    onMount(el, close) {
      el.querySelectorAll("[data-hazard-kind]").forEach((b) => b.addEventListener("click", () => { S.hazardKind = b.dataset.hazardKind; el.querySelectorAll("[data-hazard-kind]").forEach((x) => x.classList.toggle("on", x === b)); }));
      el.querySelector("#hazard-report-now").addEventListener("click", () => { const r = reportHazard(S.hazardKind, el.querySelector("#hazard-note").value); if (r.ok) { close(); setTimeout(() => openHazardSheet(S.hazardKind), 60); } });
    },
  });
}

/* ════════════════════════ v4.0.1 킬러 기능 ②: 오토바이 전문 수리점·출장 펑크·센터 시세 비교·라이더 후기·제휴 입점 ════════════════════════ */
function bikeCentersList() {
  const a = placeAnchor();
  const list = [];
  for (let i = 0; i < BIKE_CENTERS.length; i += 1) {
    const r = BIKE_CENTERS[i];
    list.push({ id: `bike_${i}`, name: r[0], addr: r[1], dong: r[2], lat: r[3], lng: r[4], phone: r[5] || "", source: "public", distKm: haversineKm(a.lat, a.lng, r[3], r[4]) });
  }
  for (const r of S.bikeReports) list.push({ ...r, source: "rider", distKm: haversineKm(a.lat, a.lng, r.lat, r.lng) });
  return list.sort((x, y) => x.distKm - y.distKm);
}
function bikeReviewsFor(centerId) { return S.bikeReviews.filter((r) => r.centerId === centerId); }
function bikeRatingFor(centerId) { const rs = bikeReviewsFor(centerId); if (!rs.length) return null; return { avg: +(rs.reduce((s, r) => s + (+r.rating || 0), 0) / rs.length).toFixed(1), count: rs.length }; }
function bikePriceStats() {
  const stats = {};
  for (const it of BIKE_PRICE_ITEMS) {
    const prices = S.bikeReviews.filter((r) => r.item === it.key && +r.price > 0).map((r) => +r.price);
    stats[it.key] = prices.length ? { avg: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length), min: Math.min(...prices), max: Math.max(...prices), count: prices.length } : null;
  }
  return stats;
}
function bikeCenterPriceFor(centerId, itemKey) {
  const prices = bikeReviewsFor(centerId).filter((r) => r.item === itemKey && +r.price > 0).map((r) => +r.price);
  return prices.length ? { avg: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length), count: prices.length } : null;
}
function bikePriceTableHTML(centerId = null) {
  const stats = bikePriceStats();
  return `<div class="bike-price-table"><div class="bpt-row head"><span>소모품</span><span>전국 라이더 제보 평균</span><span>${centerId ? "이 센터" : "최저~최고"}</span></div>${BIKE_PRICE_ITEMS.map((it) => {
    const s = stats[it.key]; const c = centerId ? bikeCenterPriceFor(centerId, it.key) : null;
    return `<div class="bpt-row" data-item="${it.key}"><span>${it.emoji} ${esc(it.label)}</span><span>${s ? `<b>${fmtWon(s.avg)}</b> <small>(${s.count}건)</small>` : `<small class="muted">제보 없음</small>`}</span><span>${centerId ? (c ? `<b>${fmtWon(c.avg)}</b> <small>(${c.count}건)</small>` : `<small class="muted">—</small>`) : (s ? `${fmtInt(s.min)}~${fmtInt(s.max)}원` : "—")}</span></div>`;
  }).join("")}</div>`;
}
function bikeVoteCounts(reviewId) {
  const v = S.bikeVotes[reviewId] || { agree: [], disagree: [] };
  return { agree: (v.agree || []).length, disagree: (v.disagree || []).length, mine: (v.agree || []).includes(S.profile?.id) ? "agree" : (v.disagree || []).includes(S.profile?.id) ? "disagree" : "" };
}
function bikeVote(reviewId, agree) {
  const rv = S.bikeReviews.find((r) => r.id === reviewId);
  if (!rv) return { ok: false };
  const me = S.profile?.id || "me";
  const v = S.bikeVotes[reviewId] || { agree: [], disagree: [] };
  const key = agree ? "agree" : "disagree";
  const other = agree ? "disagree" : "agree";
  v[other] = (v[other] || []).filter((x) => x !== me);
  if ((v[key] || []).includes(me)) v[key] = v[key].filter((x) => x !== me);
  else v[key] = [...(v[key] || []), me];
  S.bikeVotes[reviewId] = v;
  saveExtras();
  const ev = { t: "bikevote", id: reviewId, by: me, agree, on: (v[key] || []).includes(me), at: Date.now(), from: me };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  const c = bikeVoteCounts(reviewId);
  toast(agree ? `👍 ${rv.centerName || "센터"} ${fmtWon(rv.price)} 더블체크 (인증 ${c.agree}명)` : `가격 다름 의견 등록 (다름 ${c.disagree}명)`, "ok");
  refreshTrapUi();
  if (document.querySelector(".sheet #bike-host")) setTimeout(() => { if (document.querySelector(".sheet #bike-host")) openBikeSheet(); }, 40);
  return { ok: true, counts: c };
}
function handleBikeVoteEvent(p) {
  if (!p || !p.id || !p.by) return;
  const v = S.bikeVotes[p.id] || { agree: [], disagree: [] };
  const key = p.agree ? "agree" : "disagree";
  const other = p.agree ? "disagree" : "agree";
  v[other] = (v[other] || []).filter((x) => x !== p.by);
  if (p.on === false) v[key] = (v[key] || []).filter((x) => x !== p.by);
  else if (!(v[key] || []).includes(p.by)) v[key] = [...(v[key] || []), p.by];
  S.bikeVotes[p.id] = v;
  saveExtras();
}
/* 센터별 대표 정찰가 — 같은 항목의 제보 가격 중 ‘가장 많은 라이더가 더블체크(동의)한 가격’ */
function bikeCertifiedPrices(centerId = null) {
  const groups = {};
  for (const r of S.bikeReviews) {
    if (!r.item || !(+r.price > 0)) continue;
    if (centerId && r.centerId !== centerId) continue;
    const gk = `${r.centerId}|${r.item}|${r.price}`;
    const c = bikeVoteCounts(r.id);
    if (!groups[gk]) groups[gk] = { centerId: r.centerId, centerName: r.centerName || "", item: r.item, price: +r.price, listPrice: +r.listPrice || 0, oil: r.oil || "", agree: 0, disagree: 0, reviewIds: [], at: 0 };
    groups[gk].agree += c.agree; groups[gk].disagree += c.disagree; groups[gk].reviewIds.push(r.id); groups[gk].at = Math.max(groups[gk].at, r.at || 0);
    if (r.listPrice) groups[gk].listPrice = +r.listPrice;
    if (r.oil) groups[gk].oil = r.oil;
  }
  return Object.values(groups).sort((a, b) => (b.agree - a.agree) || (b.at - a.at));
}
function bikeCertifiedFor(centerId, itemKey) { return bikeCertifiedPrices(centerId).find((x) => x.item === itemKey) || null; }
function addBikeReview({ centerId, centerName, rating = 5, text = "", item = "", price = 0, listPrice = 0, oil = "" }) {
  const nm = String(text || "").trim();
  if (!centerId || !nm) { toast("한줄 후기를 입력해주세요", "err"); return { ok: false }; }
  const now = Date.now();
  const rv = { id: uid("br"), centerId, centerName: centerName || "", rating: clamp(Math.round(+rating || 5), 1, 5), text: nm.slice(0, 120), item: BIKE_ITEM_MAP[item] ? item : "", price: Math.max(0, Math.round(+price || 0)), listPrice: Math.max(0, Math.round(+listPrice || 0)), oil: String(oil || "").slice(0, 30), at: now, byId: S.profile?.id, byName: S.profile?.name || "라이더" };
  if (S.bikeReviews.some((x) => x.id === rv.id)) return { ok: false };
  S.bikeReviews.unshift(rv);
  S.bikeReviews = S.bikeReviews.slice(0, 500);
  saveExtras();
  awardMileage(BIKE_REVIEW_MILEAGE, "정비 센터 후기·공임 제보", { centerId });
  const ev = { t: "bikerev", ...rv, from: rv.byId, at: now };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`🔧 후기·공임 제보 등록 (+${BIKE_REVIEW_MILEAGE}P)`, "ok");
  refreshTrapUi();
  return { ok: true, review: rv };
}
function handleBikeReviewEvent(p) {
  if (!p || !p.id) return;
  if (S.bikeReviews.some((x) => x.id === p.id)) return;
  S.bikeReviews.unshift({ id: p.id, centerId: p.centerId, centerName: p.centerName || "", rating: clamp(Math.round(+p.rating || 5), 1, 5), text: String(p.text || "").slice(0, 120), item: p.item || "", price: +p.price || 0, listPrice: +p.listPrice || 0, oil: p.oil || "", at: p.at || Date.now(), byId: p.from, byName: p.byName || "라이더" });
  S.bikeReviews = S.bikeReviews.slice(0, 500);
  saveExtras();
  if (p.from !== S.profile?.id) toast(`🔧 ${p.byName || "라이더"}님이 ${p.centerName || "정비 센터"} 후기·공임을 공유했어요`);
  refreshTrapUi();
}
function requestBikeHelp(reason = "펑크") {
  if (!S.myPos) { toast("현재 위치가 필요해요 — 운행을 시작하면 GPS와 함께 지원 요청이 전송돼요", "err"); return { ok: false }; }
  const now = Date.now();
  const h = { id: uid("help"), kind: "help", lat: S.myPos.lat, lng: S.myPos.lng, note: `🆘 ${reason} 지원 요청`, at: now, expiresAt: now + 60 * 60 * 1000, from: S.profile?.id, name: S.profile?.name || "라이더" };
  S.hazards.set(h.id, h);
  saveHazards();
  const ev = { t: "help", id: h.id, kind: "help", reason, lat: h.lat, lng: h.lng, at: now, expiresAt: h.expiresAt, from: h.from, name: h.name };
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`🆘 ${reason} 지원 요청을 같은 방 라이더에게 보냈어요 — 내 GPS 위치와 함께 공유`, "ok");
  vibrate([90, 60, 90]);
  refreshTrapUi();
  return { ok: true, help: h };
}
function handleHelpEvent(p) {
  if (!p || !p.id || S.hazards.has(p.id)) return;
  const now = Date.now();
  const h = { id: p.id, kind: "help", lat: +p.lat, lng: +p.lng, note: `🆘 ${p.reason || "지원"} 도움 요청`, at: p.at || now, expiresAt: (p.at || now) + 60 * 60 * 1000, from: p.from, name: p.name || "라이더" };
  S.hazards.set(h.id, h);
  saveHazards();
  if (p.from !== S.profile?.id) {
    toast(`🆘 ${h.name}님 ${p.reason || "지원"} 도움 요청 — ${Math.round(haversineKm(placeAnchor().lat, placeAnchor().lng, h.lat, h.lng) * 1000)}m. 지도에서 위치를 확인하세요`, "err");
    vibrate([90, 60, 90]);
    showAlertBanner(`🆘 ${h.name}님 ${p.reason || "지원"} 도움 요청`, "같은 방 라이더입니다. 지도에서 위치를 확인해 주세요", false);
  }
  refreshTrapUi();
}
function openBikeSheet() {
  const list = bikeCentersList();
  const shown = list.slice(0, 10);
  const partners = []; // 제휴 입점 센터가 생기면 여기에 표시 (수익화 슬롯)
  const partnerHTML = partners.length
    ? partners.map((c) => `<div class="partner-card">${esc(c.name)}</div>`).join("")
    : `<div class="partner-slot"><span class="badge yellow">제휴 추천 센터</span><div>이 자리는 <b>정비 센터 제휴 입점·광고 슬롯</b>이에요. 라이더가 가장 먼저 보는 추천 자리입니다.</div><button class="btn btn-primary btn-sm" type="button" id="bike-partner-btn">정비 센터 입점·광고 문의</button></div>`;
  const rows = shown.map((c) => {
    const rt = bikeRatingFor(c.id);
    const tel = c.phone ? `<a class="btn btn-primary btn-sm" href="tel:${esc(String(c.phone).replace(/[^0-9+]/g, ""))}">📞 전화</a>` : `<a class="btn btn-ghost btn-sm" href="${mapSearchLink(c.name + " " + (c.dong || ""), c.lat, c.lng)}" target="_blank" rel="noopener">전화번호 검색</a>`;
    return `<div class="place-row bike-row" data-center-id="${esc(c.id)}">
      <div class="pl-ico">🔧</div>
      <div class="pl-main"><b>${esc(c.name)} ${rt ? `<span class="bike-stars">★${rt.avg}</span>` : ""}${(() => { const cr = bikeCertifiedPrices(c.id).filter((x) => x.agree > 0)[0]; return cr ? `<span class="cert-badge">${BIKE_ITEM_MAP[cr.item].emoji} ${fmtInt(cr.price)}원 · 정찰가 인증 ${cr.agree}명</span>` : ""; })()}</b><small>${fmtDistM(c.distKm)} · ${esc(c.addr)}${rt ? ` · 후기 ${rt.count}` : ""}</small></div>
      <div class="pl-btns">
        ${tel}
        <a class="btn btn-ghost btn-sm" href="${mapSearchLink(c.name, c.lat, c.lng)}" target="_blank" rel="noopener">길찾기</a>
        <button class="btn btn-ghost btn-sm" type="button" data-action="bike-review-open" data-id="${esc(c.id)}" data-name="${esc(c.name)}">후기·공임 제보 (+${BIKE_REVIEW_MILEAGE}P)</button>
      </div>
    </div>`;
  }).join("");
  const recent = S.bikeReviews.slice(0, 10);
  const feed = recent.length ? recent.map((r) => {
    const it = BIKE_ITEM_MAP[r.item]; const c = bikeVoteCounts(r.id);
    return `<div class="bike-review-row" data-review-id="${esc(r.id)}"><span class="br-stars">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</span><div class="br-main"><b>${esc(r.centerName || "")}</b> ${it ? `· ${it.emoji} ${esc(it.label)}` : ""}${r.oil ? ` · 🛢️ ${esc(r.oil)}` : ""}${r.price ? ` · 기준 정가 ${r.listPrice ? fmtWon(r.listPrice) : "—"} → <b class="br-price">라이더 체감가 ${fmtWon(r.price)}</b>` : ""}
      <small>${esc(r.text)} — ${esc(r.byName)} · ${fmtAgo(r.at)}</small>
      ${r.price ? `<div class="br-votes"><button class="chip sm ${c.mine === "agree" ? "on" : ""}" type="button" data-action="bike-vote" data-id="${esc(r.id)}" data-agree="1">👍 이 가격 맞아요 (${c.agree})</button><button class="chip sm ${c.mine === "disagree" ? "on" : ""}" type="button" data-action="bike-vote" data-id="${esc(r.id)}" data-agree="0">가격 다름 (${c.disagree})</button></div>` : ""}</div></div>`;
  }).join("") : `<div class="log-empty">아직 라이더 후기가 없어요. 실제로 받은 공임비와 한줄 후기를 남겨 ‘눈탱이 없는 찐 센터’를 알려주세요.</div>`;
  const certified = bikeCertifiedPrices(null).filter((x) => x.agree > 0).slice(0, 5);
  const certHTML = certified.length ? `<div class="card tight flat" id="bike-certified-card"><div class="card-head" style="margin-bottom:6px"><h3>🏅 대표 정찰가 (더블체크 인증)</h3><span class="sub">가장 많은 라이더가 동의한 가격</span></div>${certified.map((x) => { const it = BIKE_ITEM_MAP[x.item]; return `<div class="cert-row"><b>${esc(x.centerName)}</b> · ${it.emoji} ${esc(it.label)}${x.oil ? `(${esc(x.oil)})` : ""} <span class="cert-price">${fmtWon(x.price)}</span> <span class="cert-badge">정찰가 인증 ${x.agree}명</span>${x.listPrice ? ` <small>기준 정가 ${fmtWon(x.listPrice)}</small>` : ""}${x.disagree ? ` <small class="cert-warn">가격 다름 ${x.disagree}</small>` : ""}</div>`; }).join("")}</div>` : "";
  openSheet({
    title: "🔧 오토바이 전문 수리점 · 출장 펑크",
    desc: "이륜차 전문 정비소 <b>서울 5개구 68곳</b>(공공데이터 상가정보) + 라이더 제보 센터를 거리순으로 보여줘요. 출장 펑크·견인·방전이면 <b>친구 라이더에게 내 GPS로 지원 요청</b>을 한 번에 보내세요.",
    body: `<div id="bike-host">${certHTML}</div><div class="card tight flat" id="bike-partner-slot">${partnerHTML}</div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🆘 지금 펑크·방전·견인 지원 요청</h3><span class="sub">내 GPS 전송</span></div>
        <div class="chip-wrap" id="bike-help-chips">${["펑크", "방전", "시동 불가", "견인 요청"].map((x) => `<button class="chip sm" type="button" data-bike-help="${x}">🆘 ${x}</button>`).join("")}</div>
        <div class="hint" style="margin-top:6px">누르면 같은 방 라이더에게 내 위치(GPS)와 함께 즉시 지원 요청이 전송돼요.</div></div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>💰 정비 공임 시세 비교 (엔진오일·타이어·브레이크·구동계)</h3><span class="sub">라이더 공임비 제보 집계</span></div>
        ${bikePriceTableHTML(null)}
        <div class="hint" style="margin-top:6px">평균 시세는 라이더가 실제 지출한 <b>공임비 제보</b>에서 자동 집계해요. 지어낸 시세는 표시하지 않아요.</div></div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🔧 내 주변 이륜차 전문 수리점</h3><span class="sub">${list.length}곳 · ${esc(BIKE_CENTERS_META.source)}</span></div>
        <div class="place-list">${rows}</div>
        ${list.length > shown.length ? `<div class="hint" style="margin-top:6px">가까운 ${shown.length}곳 표시 중 · 주변 ${list.length}곳 (지도 핀: 🔧 은 지도에서도 표시돼요)</div>` : ""}</div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>⭐ 라이더 실후기 · 공임비 인증 피드</h3><span class="sub">실시간 공유</span></div>
        <div class="bike-review-feed">${feed}</div></div>`,
    onMount(el, close) {
      el.querySelector("#bike-partner-btn").addEventListener("click", () => { close(); openPartnerInquirySheet(); });
      el.querySelectorAll("[data-bike-help]").forEach((b) => b.addEventListener("click", () => { requestBikeHelp(b.dataset.bikeHelp); close(); }));
    },
  });
}
function openBikeReviewSheet(centerId, centerName, item = "") {
  openSheet({
    title: `⭐ ${centerName} 후기·공임비 제보`,
    desc: "실제로 받은 <b>공임비 금액</b>과 한줄 후기를 남겨주세요. 같은 방 라이더와 실시간 공유되고 <b>+5P</b>가 적립돼요.",
    body: `<div class="field"><label>별점</label><div class="chip-wrap" id="br-stars">${[5, 4, 3, 2, 1].map((n) => `<button class="chip sm ${n === 5 ? "on" : ""}" type="button" data-br-star="${n}">${"★".repeat(n)} ${n}</button>`).join("")}</div></div>
      <div class="field-row"><div class="field"><label for="br-item">정비 항목</label><select id="br-item"><option value="">선택 안 함</option>${BIKE_PRICE_ITEMS.map((it) => `<option value="${it.key}" ${it.key === item ? "selected" : ""}>${it.emoji} ${esc(it.label)}</option>`).join("")}</select></div>
      <div class="field"><label for="br-oil">엔진오일 종류 (오일 교환 시)</label><input type="text" id="br-oil" list="oil-brands" maxlength="30" placeholder="예: 모툴 스쿠터 LE 5W40"><datalist id="oil-brands"><option value="모툴 스쿠터 LE 5W40"></option><option value="쉘 어드밴스 4T"></option><option value="야마루브 4T"></option><option value="지크 M9"></option><option value="카스트롤 파워1"></option></datalist></div></div>
      <div class="field-row"><div class="field"><label for="br-listprice">기준 정가(원)</label><input type="number" id="br-listprice" inputmode="numeric" min="0" placeholder="예: 40000"></div>
      <div class="field"><label for="br-price">라이더 제보 체감가(원)</label><input type="number" id="br-price" inputmode="numeric" min="0" placeholder="예: 35000"></div></div>
      <div class="hint" style="margin-bottom:6px">구두 할인·서비스가 있으면 <b>기준 정가</b>와 <b>실제 낸 체감가</b>를 나눠 적어주세요. 가장 많은 라이더가 👍 더블체크한 가격이 그 센터의 <b>대표 정찰가</b>로 올라가요.</div>
      <div class="field"><label for="br-text">한줄 후기 <span class="req">*</span></label><input type="text" id="br-text" maxlength="120" placeholder="예: 엔진오일 3.5만 · 친절하고 추가비 없음"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="br-save">후기·공임비 제보 (+${BIKE_REVIEW_MILEAGE}P)</button>`,
    onMount(el, close) {
      let stars = 5;
      el.querySelectorAll("[data-br-star]").forEach((b) => b.addEventListener("click", () => { stars = Number(b.dataset.brStar); el.querySelectorAll("[data-br-star]").forEach((x) => x.classList.toggle("on", x === b)); }));
      el.querySelector("#br-save").addEventListener("click", () => {
        const r = addBikeReview({ centerId, centerName, rating: stars, text: el.querySelector("#br-text").value, item: el.querySelector("#br-item").value, price: Number(el.querySelector("#br-price").value) || 0, listPrice: Number(el.querySelector("#br-listprice").value) || 0, oil: el.querySelector("#br-oil").value });
        if (r.ok) { close(); setTimeout(openBikeSheet, 80); }
      });
    },
  });
}
function openPartnerInquirySheet() {
  openSheet({
    title: "📣 정비 센터 입점·광고 문의 (맥시멈 라이더 제휴)",
    desc: "맥시멈 라이더 지도·목록 상단의 <b>[제휴 추천 센터]</b> 슬롯과 라이더 쿠폰·이벤트 입점을 문의하는 자리예요. 접수 내용은 기기에 저장되고, 제휴 담당(맥시멈 모빌리티)이 확인합니다.",
    body: `<div class="card tight flat" style="margin-bottom:10px"><div class="hint">· 제휴 추천 센터 상단 노출 · 라이더 쿠폰/정비 이벤트 · 공임비 시세 비교표 상단 배지</div></div>
      <div class="field"><label for="pi-name">정비 센터 이름 <span class="req">*</span></label><input type="text" id="pi-name" maxlength="40" placeholder="예: OO모터스 송파점"></div>
      <div class="field-row"><div class="field"><label for="pi-phone">연락처</label><input type="text" id="pi-phone" maxlength="20" placeholder="02-000-0000"></div>
      <div class="field"><label for="pi-area">지역</label><input type="text" id="pi-area" maxlength="20" placeholder="예: 서울 송파구" value="${esc(S.room?.name || "")}"></div></div>
      <div class="field"><label for="pi-msg">문의 내용</label><input type="text" id="pi-msg" maxlength="120" placeholder="예: 제휴 추천 센터 입점 및 쿠폰 문의"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="pi-save">입점·광고 문의 접수</button>`,
    onMount(el, close) {
      el.querySelector("#pi-save").addEventListener("click", () => {
        const name = el.querySelector("#pi-name").value.trim();
        if (!name) { toast("정비 센터 이름을 입력해주세요", "err"); return; }
        S.partnerInquiries.unshift({ id: uid("pi"), at: Date.now(), name: name.slice(0, 40), phone: el.querySelector("#pi-phone").value.trim().slice(0, 20), area: el.querySelector("#pi-area").value.trim().slice(0, 20), msg: el.querySelector("#pi-msg").value.trim().slice(0, 120) });
        saveExtras();
        close();
        toast("📣 입점·광고 문의가 접수됐어요 — 담당이 확인합니다", "ok");
      });
    },
  });
}

/* ════════════════════════ v4.0.1 킬러 기능 ③: 주유·정비 영수증 자동 월별 경비 보관함 ════════════════════════ */
const RECEIPT_CATS = ["주유", "오일", "타이어", "수리", "기타"];
function receiptMonthKey(at) { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
function receiptsForMonth(ym) { return S.receipts.filter((r) => receiptMonthKey(r.at) === ym).sort((a, b) => b.at - a.at); }
function receiptMonthlySummary(ym) {
  const list = receiptsForMonth(ym);
  const total = list.reduce((s, r) => s + (+r.amount || 0), 0);
  const byCat = {};
  for (const r of list) byCat[r.category] = (byCat[r.category] || 0) + (+r.amount || 0);
  return { list, total, byCat, count: list.length };
}
function compressReceiptImage(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const max = 520; const sc = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas"); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/jpeg", 0.68));
        } catch (e) { resolve(""); }
      };
      img.onerror = () => resolve("");
      img.src = fr.result;
    };
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}
function openReceiptBoxSheet(ym = null) {
  const cur = ym || todayKey().slice(0, 7);
  S.receiptMonth = cur;
  const sum = receiptMonthlySummary(cur);
  const rows = sum.list.map((r) => `<div class="receipt-row" data-receipt-id="${esc(r.id)}">
      ${r.thumb ? `<img class="receipt-thumb" src="${r.thumb}" alt="영수증">` : `<div class="receipt-thumb none">🧾</div>`}
      <div class="rc-main"><b>${esc(r.category)} · ${fmtWon(r.amount)}</b><small>${new Date(r.at).getMonth() + 1}/${new Date(r.at).getDate()} ${fmtTime(r.at)}${r.memo ? " · " + esc(r.memo) : ""} · ${esc(r.byName || "나")}</small></div>
      <button class="entry-del" type="button" data-action="receipt-del" data-id="${esc(r.id)}" aria-label="삭제">✕</button>
    </div>`).join("");
  const catChips = RECEIPT_CATS.map((c) => `<span class="ps-chip">${c} <b>${fmtInt(sum.byCat[c] || 0)}원</b></span>`).join("");
  openSheet({
    title: "🧾 주유·정비 영수증 경비함 (종소세 증빙)",
    desc: "주유·오일·타이어·수리 영수증 <b>사진 + 금액</b>을 찍어 올리면 월별 경비 합계로 자동 누적·분류돼요. 5월 종합소득세 신고 때 그대로 꺼내 CSV·증빙 요약으로 내보내세요.",
    body: `<div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>${cur.replace("-", "년 ")}월 경비 요약</h3><span class="sub">${sum.count}건 · 총 ${fmtWon(sum.total)}</span></div>
        <div class="ps-chips">${catChips}</div>
        <div class="btn-row" style="margin-top:8px"><button class="btn btn-ghost btn-sm" type="button" id="rc-export-csv">📤 이번 달 CSV</button><button class="btn btn-ghost btn-sm" type="button" id="rc-export-summary">📄 증빙 요약 내보내기</button></div></div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>📸 영수증 찍어서 경비 등록</h3><span class="sub">사진은 기기 안에만 저장</span></div>
        <input type="file" id="rc-file" accept="image/*" capture="environment" class="hidden">
        <label class="btn btn-ghost btn-block btn-sm" for="rc-file" id="rc-file-label">📷 영수증 사진 선택/촬영</label>
        <div id="rc-preview" class="rc-preview"></div>
        <div class="field" style="margin-top:8px"><label>항목</label><div class="chip-wrap" id="rc-cats">${RECEIPT_CATS.map((c) => `<button class="chip sm ${c === (vehicleType() === "ev" ? "기타" : "주유") ? "on" : ""}" type="button" data-rc-cat="${c}">${c}</button>`).join("")}</div></div>
        <div class="field-row"><div class="field"><label for="rc-amount">금액(원) <span class="req">*</span></label><input type="number" id="rc-amount" inputmode="numeric" min="0" placeholder="예: 18000"></div>
        <div class="field"><label for="rc-memo">메모</label><input type="text" id="rc-memo" maxlength="40" placeholder="예: 오금 SK주유소"></div></div>
        <button class="btn btn-primary btn-block" type="button" id="rc-save">영수증 경비 등록</button></div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>이번 달 영수증</h3><span class="sub">${sum.count}건</span></div>
        <div class="receipt-list">${rows || '<div class="log-empty">이 달에 등록된 영수증이 없어요. 첫 영수증을 찍어 올려보세요.</div>'}</div></div>`,
    onMount(el, close) {
      let cat = vehicleType() === "ev" ? "기타" : "주유";
      let thumb = "";
      el.querySelectorAll("[data-rc-cat]").forEach((b) => b.addEventListener("click", () => { cat = b.dataset.rcCat; el.querySelectorAll("[data-rc-cat]").forEach((x) => x.classList.toggle("on", x === b)); }));
      el.querySelector("#rc-file").addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        thumb = await compressReceiptImage(f).catch(() => "");
        el.querySelector("#rc-preview").innerHTML = thumb ? `<img src="${thumb}" alt="미리보기">` : `<span class="hint">사진을 읽지 못했어요</span>`;
      });
      el.querySelector("#rc-save").addEventListener("click", () => {
        const amount = Math.round(Number(el.querySelector("#rc-amount").value));
        if (!(amount > 0)) { toast("금액을 입력해주세요", "err"); return; }
        const now = Date.now();
        S.receipts.unshift({ id: uid("rc"), at: now, category: cat, amount, memo: el.querySelector("#rc-memo").value.trim().slice(0, 40), thumb: thumb || "", byName: S.profile?.name || "나" });
        saveExtras();
        toast(`🧾 ${cat} ${fmtWon(amount)} 영수증을 경비함에 저장했어요`, "ok");
        close(); renderLedger(); setTimeout(() => openReceiptBoxSheet(receiptMonthKey(now)), 80);
      });
      el.querySelector("#rc-export-csv").addEventListener("click", () => exportReceiptsCSV(cur));
      el.querySelector("#rc-export-summary").addEventListener("click", () => exportReceiptsSummary(cur));
    },
  });
}
function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function exportReceiptsCSV(ym = todayKey().slice(0, 7)) {
  const list = receiptsForMonth(ym);
  const rows = [["날짜", "항목", "금액(원)", "메모", "기록자"]];
  list.slice().sort((a, b) => a.at - b.at).forEach((r) => { const d = new Date(r.at); rows.push([`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${fmtTime(r.at)}`, r.category, r.amount, r.memo || "", r.byName || ""]); });
  const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  downloadFile(`맥시멈라이더_영수증경비_${ym}.csv`, csv, "text/csv;charset=utf-8");
  toast(`🧾 ${ym} 영수증 경비 CSV를 내려받았어요`, "ok");
}
function exportReceiptsSummary(ym = todayKey().slice(0, 7)) {
  const sum = receiptMonthlySummary(ym);
  const lines = [`맥시멈 라이더 · ${ym} 월별 경비 증빙 요약`, `총 ${sum.count}건 · ${fmtInt(sum.total)}원`, ""];
  for (const c of RECEIPT_CATS) if (sum.byCat[c] || sum.list.some((r) => r.category === c)) lines.push(`· ${c}: ${fmtInt(sum.byCat[c] || 0)}원 (${sum.list.filter((r) => r.category === c).length}건)`);
  lines.push("", "[건별 내역]");
  sum.list.slice().sort((a, b) => a.at - b.at).forEach((r) => { const d = new Date(r.at); lines.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}  ${r.category}  ${fmtInt(r.amount)}원  ${r.memo || ""}`); });
  lines.push("", "* 영수증 사진 원본은 휴대폰 앱 ‘영수증 경비함’에 보관돼 있습니다.");
  downloadFile(`맥시멈라이더_경비증빙요약_${ym}.txt`, lines.join("\r\n"), "text/plain;charset=utf-8");
  toast(`📄 ${ym} 경비 증빙 요약을 내려받았어요`, "ok");
}

/* ════════════════════════ v4.0.1: 전국·지역별 익명 라이더 라운지 (Nostr 공개 채널) ════════════════════════ */
let loungeClient = null;
let loungeTopic = "all";
let loungeMessages = [];
let loungeState = { open: 0, total: 4 };
function loungeEnsureClient() {
  if (loungeClient) return loungeClient;
  loungeClient = new LoungeClient({
    onMessage(m) {
      if (!m || !m.tag) return;
      const tag = LOUNGE_TOPIC_MAP[loungeTopic]?.tag || LOUNGE_TOPICS[0].tag;
      if (m.tag !== tag) return;
      const blocked = loungeBlocked();
      if (blocked.has(m.pubkey) && !m.mine) return;
      const key = m.id || `${m.pubkey}|${m.at}|${m.text}`;
      if (loungeMessages.some((x) => x.id === key)) return;
      loungeMessages.push({ id: key, pubkey: m.pubkey, nick: m.nick || "라이더", region: m.region || "", text: String(m.text || "").slice(0, 300), at: m.at || Date.now(), mine: !!m.mine || m.pubkey === loungeClient?.pubkey });
      loungeMessages.sort((a, b) => a.at - b.at);
      loungeMessages = loungeMessages.slice(-120);
      saveLoungeMessages(tag, loungeMessages);
      renderLoungePanel();
    },
    onStatus(st) { loungeState = st; renderLoungePanel(); },
  });
  return loungeClient;
}
function openLoungeSheet(topicId = null) {
  const t = topicId && LOUNGE_TOPIC_MAP[topicId] ? topicId : (S.loungeTopic || "all");
  S.loungeTopic = topicId || t;
  const c = loungeEnsureClient();
  selectLoungeTopic(t);
  openSheet({
    title: "🌐 전국·지역 라이더 라운지 (익명)",
    desc: "콜 대기·휴식 중에 전국과 지역 라이더들이 가볍게 소통하는 <b>익명 오픈 채팅</b>이에요. 공용 Nostr 릴레이로 서버비 0원, 방 코드 암호화 없는 공개 채널입니다.",
    body: `<div class="chip-wrap" id="lounge-topics">${LOUNGE_TOPICS.map((x) => `<button class="chip sm ${x.id === t ? "on" : ""}" type="button" data-lounge-topic="${x.id}">${esc(x.label)}</button>`).join("")}</div>
      <div class="field" style="margin-top:8px"><label for="lounge-nick">익명 닉네임 (랜덤 · 수정 가능)</label><div class="field-row" style="align-items:center"><input type="text" id="lounge-nick" maxlength="16" value="${esc(loungeNickname())}"><button class="btn btn-ghost btn-sm" type="button" id="lounge-nick-save" style="flex:0 0 auto">저장</button></div></div>
      <div class="lounge-status" id="lounge-status"></div>
      <div class="lounge-list" id="lounge-list"></div>
      <div class="lounge-compose"><input type="text" id="lounge-input" maxlength="300" placeholder="익명으로 한마디 남겨보세요"><button class="btn btn-primary btn-sm" type="button" id="lounge-send">전송</button></div>
      <div class="hint" style="margin-top:6px">불편한 메시지는 <b>차단/신고</b>로 이 기기에서 바로 숨길 수 있어요. 개인정보·연락처는 올리지 마세요.</div>`,
    onMount(el, close) {
      S.loungeTopic = t;
      el.querySelectorAll("[data-lounge-topic]").forEach((b) => b.addEventListener("click", () => { selectLoungeTopic(b.dataset.loungeTopic); el.querySelectorAll("[data-lounge-topic]").forEach((x) => x.classList.toggle("on", x === b)); renderLoungePanel(); }));
      el.querySelector("#lounge-nick-save").addEventListener("click", () => { const n = el.querySelector("#lounge-nick").value.trim() || "라이더"; setLoungeNickname(n); if (c) c.me = n; toast(`🌐 익명 닉네임을 '${n}'(으)로 저장했어요`, "ok"); });
      const send = async () => {
        const inp = el.querySelector("#lounge-input"); const text = inp.value.trim(); if (!text) return;
        inp.value = "";
        const tk = LOUNGE_TOPIC_MAP[S.loungeTopic] || LOUNGE_TOPICS[0];
        const sent = await c.send(text, { nick: el.querySelector("#lounge-nick").value.trim() || loungeNickname(), region: tk.region, topic: tk.tag });
        if (!sent) toast("릴레이 연결 중이에요 — 잠시 후 다시 보내보세요", "err");
      };
      el.querySelector("#lounge-send").addEventListener("click", send);
      el.querySelector("#lounge-input").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); send(); } });
      renderLoungePanel();
    },
  });
}
function selectLoungeTopic(topicId) {
  const tk = LOUNGE_TOPIC_MAP[topicId] || LOUNGE_TOPICS[0];
  S.loungeTopic = tk.id;
  loungeTopic = tk.id;
  loungeMessages = loadLoungeMessages(tk.tag).filter((m) => {
    const blocked = loungeBlocked();
    return m.mine || !blocked.has(m.pubkey);
  });
  loungeEnsureClient().subscribe(tk.tag);
}
function renderLoungePanel() {
  const host = document.querySelector(".sheet #lounge-list");
  const stEl = document.querySelector(".sheet #lounge-status");
  if (!host) return;
  const tk = LOUNGE_TOPIC_MAP[S.loungeTopic] || LOUNGE_TOPICS[0];
  if (stEl) stEl.textContent = `${tk.label} · 실시간 연결 ${loungeState.open || 0}/${loungeState.total || 4} · 메시지 ${loungeMessages.length}개`;
  host.innerHTML = loungeMessages.length ? loungeMessages.map((m) => `<div class="lounge-msg ${m.mine ? "mine" : ""}" data-lounge-id="${esc(m.id)}">
      <div class="lm-head"><b>${esc(m.nick || "라이더")}</b>${m.region ? `<span class="lm-region">${esc(m.region)}</span>` : ""}<span class="lm-time">${fmtTime(m.at)}</span>
      ${m.mine ? "" : `<button class="lm-act" type="button" data-action="lounge-block" data-pub="${esc(m.pubkey || "")}" data-id="${esc(m.id)}">차단</button><button class="lm-act" type="button" data-action="lounge-report" data-pub="${esc(m.pubkey || "")}" data-id="${esc(m.id)}">신고</button>`}</div>
      <div class="lm-text">${esc(m.text)}</div></div>`).join("") : `<div class="log-empty">아직 메시지가 없어요. 첫 인사말을 남겨보세요!</div>`;
  host.scrollTop = host.scrollHeight;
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
  updateMapFitUi();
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
        <button class="mchip fit-chip ${mapView.autoFit ? "on" : "manual"}" type="button" data-action="fit-all" id="map-fit-chip" title="노출 중인 라이더 전체가 화면에 들어오도록 자동 비율 맞춤">${mapView.autoFit ? "🎯 자동 맞춤 ON" : "🎯 전체 맞춤으로 복귀"}</button>
        <span class="mchip">📅 영업일 ${bizDayShort(S.today.date)}</span>
        <span class="mchip">💰 ${tt.deliveries.length}건 · ${fmtInt(tt.income)}원</span>
        <button class="mchip trap-chip ${activeTraps(now).length ? "on" : ""}" type="button" data-action="open-trap" id="map-trap-chip">🚨 단속 제보 ${activeTraps(now).length ? `${activeTraps(now).length}곳` : "하기"} · ${fmtInt(S.mileage.points)}P</button>
        <button class="mchip hazard-chip ${activeHazards(now).length ? "on" : ""}" type="button" data-action="open-hazard" id="map-hazard-chip">🚧 돌발 ${activeHazards(now).length ? `${activeHazards(now).length}건` : "제보"}</button>
        <button class="mchip overlay-chip ${S.settings.overlayOn ? "on" : ""}" type="button" data-action="toggle-overlay" id="map-overlay-chip">🪟 플로팅 ${S.settings.overlayOn ? "ON" : "OFF"}</button>
        <button class="mchip near-rest-chip ${S.mapRestNear ? "on" : ""}" type="button" data-action="toggle-map-near" id="map-near-rest-chip">🚻 ${S.mapRestNear ? `내 주변 ${radiusLabel(restRadiusKey())} · ${restRadiusSummary().count}곳 표시 중` : "내 주변 화장실 보기"}</button>
        <button class="mchip place-chip ${S.placeFilter === "fuel" ? "on" : ""}" type="button" data-action="toggle-map-places" id="map-place-chip">${vehicleLabel()} ${S.settings.vehicleType === "ev" ? "배터리 스테이션" : "주유소"} ${S.placeFilter === (S.settings.vehicleType === "ev" ? "bss" : "fuel") ? "표시 중" : "보기"}</button>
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
    traps: activeTraps(now),
    hazards: activeHazards(now),
    places: (S.placeFilter && S.placeFilter !== "off") ? placeMarkersForMap() : [],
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
    const tr = S.trapAlert;
    const trapT = tr ? S.traps.get(tr.id) : null;
    if (trapT && active) {
      camBox.classList.remove("hidden");
      camBox.classList.add("hot", "trap");
      $("#cam-alert-ico").textContent = "경찰";
      $("#cam-alert-title").textContent = `🚨 ${Math.round(tr.distKm * 1000)}m · ${trapLabel(trapT)}`;
      $("#cam-alert-sub").textContent = `${trapAgoLabel(trapT)} · ${trapRemainMin(trapT)}분 남음 · 차분히 속도를 줄이세요`;
    } else if (a && active) {
      camBox.classList.remove("hidden", "trap");
      const typeTxt = cameraTypeLabel(a.cam);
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
function platformKeyOf(app = "") {
  const a = String(app);
  if (a.includes("배민")) return "배민";
  if (a.includes("쿠팡")) return "쿠팡";
  return "기타";
}
function ledgerTotalsFor(key) {
  const cut = bizCutoff();
  const isDay = (e) => bizKeyFor(e.at, cut) === key;
  const allDeliveries = S.ledger.deliveries.filter(isDay);
  const deliveries = allDeliveries.filter((d) => !d.excluded); // 오배달·취소 제외 토글된 건은 합산에서 뺀다
  const expenses = S.ledger.expenses.filter(isDay);
  const missions = S.ledger.missions.filter(isDay);
  const deliverySum = deliveries.reduce((a, b) => a + (+b.price || 0), 0);
  const missionSum = missions.reduce((a, b) => a + (+b.amount || 0), 0);
  const expenseSum = expenses.reduce((a, b) => a + (+b.amount || 0), 0);
  return {
    deliveries, allDeliveries, excludedCount: allDeliveries.length - deliveries.length,
    expenses, missions, deliverySum, missionSum, expenseSum,
    income: deliverySum + missionSum, net: deliverySum + missionSum - expenseSum,
  };
}
function ledgerTodayTotals() { return ledgerTotalsFor(bizViewKey()); }
function todayKeyBiz() { return S.today?.date || bizKeyFor(Date.now(), bizCutoff()); }
function goalAmount() { const g = Math.round(+S.settings.goalAmount || 0); return g > 0 ? g : 150000; }
function workSecFor(key) {
  const base = key === S.today.date
    ? (+S.today.tripTimeSec || 0) + (S.trip.active && S.trip.startedAt ? Math.max(0, (Date.now() - S.trip.startedAt) / 1000) : 0)
    : +(S.days?.[key]?.tripTimeSec || 0);
  return Math.max(0, Math.round(base));
}
function hourlyIncome(t, key) {
  const sec = workSecFor(key);
  if (sec < 60) return { hourly: 0, sec };
  return { hourly: Math.round((t.income || 0) / (sec / 3600)), sec };
}
function renderGoalCard() {
  const box = $("#lg-goal-card");
  if (!box) return;
  const key = todayKeyBiz();
  const tToday = ledgerTotalsFor(key);
  const goal = goalAmount();
  const rate = goal > 0 ? Math.min(100, Math.round((tToday.deliverySum / goal) * 100)) : 0;
  const hi = hourlyIncome(tToday, key);
  const el = (id) => document.getElementById(id);
  if (el("lg-goal-amount")) el("lg-goal-amount").textContent = fmtWon(goal);
  if (el("lg-goal-rate")) el("lg-goal-rate").textContent = `${rate}%`;
  if (el("lg-goal-fill")) { el("lg-goal-fill").style.width = `${rate}%`; el("lg-goal-fill").classList.toggle("done", rate >= 100); }
  if (el("lg-goal-line")) el("lg-goal-line").textContent = `달성 ${fmtWon(tToday.deliverySum)} / ${fmtWon(goal)} · 시간당 수익 ${hi.hourly ? fmtWon(hi.hourly) : "0원"}${hi.sec >= 60 ? ` (${Math.floor(hi.sec / 3600)}시간 ${Math.floor((hi.sec % 3600) / 60)}분 운행)` : " · 운행 기록 없음"}`;
}

/* v4.0.1 드림라이더식 — 배달 금액·플랫폼·건수만 간단히: 오늘 영업일의 총 배달 수익 / 평균 단가 / 플랫폼별 합계 */
function platformSummaryHTML(t) {
  if (!t.allDeliveries.length) return `<div class="log-empty">배달 완료 알림을 읽거나 <b style="color:var(--blue)">+ 배달 기록</b>을 누르면 오늘 배달 수익이 여기에 바로 누적돼요.<br>배민커넥트 · 쿠팡이츠 배달파트너 알림에서 금액·플랫폼·건수를 자동으로 인지해요.</div>`;
  const byPlat = new Map();
  for (const d of t.deliveries) {
    const k = platformKeyOf(d.app);
    if (!byPlat.has(k)) byPlat.set(k, { key: k, count: 0, total: 0 });
    const g = byPlat.get(k); g.count += 1; g.total += +d.price || 0;
  }
  const order = ["배민", "쿠팡", "기타"];
  const rows = Array.from(byPlat.values()).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key) || b.total - a.total);
  const avg = t.deliveries.length ? Math.round(t.deliverySum / t.deliveries.length) : 0;
  return `<div class="ps-head"><span class="ps-lbl">오늘 배달 수익</span><b class="ps-total" id="lg-delivery-sum">${fmtWon(t.deliverySum)}</b><span class="ps-sub">${t.deliveries.length}건 완료 · 평균 ${fmtWon(avg)}</span></div>
    <div class="ps-chips">${rows.map((g) => `<span class="ps-chip" data-platform="${esc(g.key)}">${esc(g.key)} <b>${g.count}건</b> · ${fmtWon(g.total)}</span>`).join("")}${t.excludedCount ? `<span class="ps-chip excluded" data-platform="excluded">제외 <b>${t.excludedCount}건</b> · 합산 제외</span>` : ""}</div>`;
}

function shiftMonthKey(ym, dir) {
  const [y, m] = String(ym).split("-").map(Number);
  const d = new Date(y, m - 1 + dir, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function calendarHTML() {
  const ym = S.calMonth || String(todayKeyBiz()).slice(0, 7);
  const [y, m] = ym.split("-").map(Number);
  const firstDow = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const todayK = todayKeyBiz();
  const cells = [];
  for (let i = 0; i < firstDow; i += 1) cells.push(`<div class="cal-cell empty"></div>`);
  let monthNet = 0, monthCount = 0;
  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const t = ledgerTotalsFor(key);
    const has = t.deliveries.length + t.missions.length + t.expenses.length > 0;
    if (has) { monthNet += t.net; monthCount += t.deliveries.length; }
    const dow = new Date(y, m - 1, d).getDay();
    const cls = `cal-cell${key === todayK ? " today" : ""}${has ? " has" : ""}${dow === 0 ? " sun" : dow === 6 ? " sat" : ""}${key > todayK ? " future" : ""}`;
    cells.push(`<button class="${cls}" type="button" data-action="cal-day" data-key="${key}" ${key > todayK ? "disabled" : ""} aria-label="${m}월 ${d}일">
      <span class="cal-d">${d}</span>${has ? `<span class="cal-net">${t.net >= 0 ? "" : "-"}${fmtInt(Math.abs(t.net))}</span><span class="cal-cnt">${t.deliveries.length}건</span>` : ""}
    </button>`);
  }
  return `<div class="card tight cal-card">
    <div class="cal-head">
      <button class="btn btn-ghost btn-sm" type="button" data-action="cal-shift" data-dir="-1">◀</button>
      <div class="cal-title">${y}년 ${m}월 <small>영업일(06:00~05:59) 기준 · 이번 달 순수익 ${fmtWon(monthNet)} · ${monthCount}건</small></div>
      <button class="btn btn-ghost btn-sm" type="button" data-action="cal-shift" data-dir="1">▶</button>
    </div>
    <div class="cal-dows"><span>일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div>
    <div class="cal-grid" id="cal-grid">${cells.join("")}</div>
    <div class="cal-note">날짜를 누르면 그 영업일의 내역을 바로 볼 수 있어요.</div>
  </div>`;
}
function setLedgerView(v) {
  S.ledgerView = v === "calendar" ? "calendar" : "today";
  renderLedger();
}
function openGoalSheet() {
  openSheet({
    title: "🎯 오늘 목표 매출",
    desc: "하루 목표 금액을 정하면 달성률과 시간당 수익을 한 줄로 보여줘요.",
    body: `<div class="field"><label for="goal-input">목표 금액(원)</label><input type="number" id="goal-input" inputmode="numeric" min="0" step="10000" value="${goalAmount()}"></div>
      <div class="chip-wrap" id="goal-quick">${[100000, 150000, 200000, 250000].map((v) => `<button class="chip sm" type="button" data-goal="${v}">${fmtInt(v)}원</button>`).join("")}</div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="goal-save" style="margin-top:10px">목표 저장</button>`,
    onMount(el, close) {
      el.querySelectorAll("[data-goal]").forEach((b) => b.addEventListener("click", () => { el.querySelector("#goal-input").value = b.dataset.goal; }));
      el.querySelector("#goal-save").addEventListener("click", () => {
        const v = Math.max(0, Math.round(Number(el.querySelector("#goal-input").value) || 0));
        S.settings.goalAmount = v || 150000;
        saveJSON(LS.settings, S.settings);
        close(); renderLedger(); renderHub();
        toast(`🎯 오늘 목표를 ${fmtWon(S.settings.goalAmount)}(으)로 설정했어요`, "ok");
      });
    },
  });
}
function jumpToBizDay(key) {
  const todayK = todayKeyBiz();
  const days = Math.round((new Date(key + "T00:00:00").getTime() - new Date(todayK + "T00:00:00").getTime()) / 86400000);
  if (days > 0) return;
  S.bizOffset = Math.max(-62, days);
  S.ledgerView = "today";
  renderLedger();
  setTimeout(() => { const c = $("#biz-day-card"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 80);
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
  renderGoalCard();
  const vBtn = $("#lg-vehicle-btn"); if (vBtn) vBtn.textContent = `차종: ${vehicleType() === "ev" ? "⚡ 전기스쿠터 · " + currentBssLabel() + " 🔋" : "🏍️ 내연기관 (휘발유) · ⛽ 주유소 모드"} (변경)`;

  // 영업일 날짜 이동 (오늘↔전날·달력 날짜)
  const dayLabel = $("#biz-day-label");
  if (dayLabel) dayLabel.textContent = off === 0 ? `오늘 영업일 · ${bizDayShort(key)}` : `${off === -1 ? "전날" : `${Math.abs(off)}일 전`} 영업일 · ${bizDayShort(key)}`;
  const rangeEl = $("#biz-day-range");
  if (rangeEl) rangeEl.textContent = `${bizRangeLabel(key, cut)} · ${cut === 0 ? "자정" : `${String(cut).padStart(2, "0")}:00`} 기준`;
  const prevBtn = $("#biz-prev"); if (prevBtn) prevBtn.disabled = off <= -62;
  const nextBtn = $("#biz-next"); if (nextBtn) nextBtn.disabled = off >= 0;
  const dayTitle = $("#ledger-day-title"); if (dayTitle) dayTitle.textContent = off === 0 ? "오늘 내역" : `${bizDayShort(key)} 내역`;
  const platEl = $("#lg-platforms"); if (platEl) platEl.innerHTML = platformSummaryHTML(t);

  // 오늘 내역 / 달력 전환
  const calView = S.ledgerView === "calendar";
  $$("#ledger-view-seg button").forEach((b) => b.classList.toggle("on", (b.dataset.lv === "calendar") === calView));
  const calEl = $("#ledger-calendar");
  if (calEl) { calEl.classList.toggle("hidden", !calView); if (calView) calEl.innerHTML = calendarHTML(); }
  ["#biz-day-card", "#ledger-day-title-row", "#ledger-list", "#mission-summary"].forEach((sel) => { const el = $(sel); if (el) el.classList.toggle("hidden", calView); });

  const items = [
    ...t.allDeliveries.map((d) => ({
      kind: "delivery", at: d.at, title: `${d.app || "배달"}${d.auto ? " · 알림 자동 인지" : ""}`,
      sub: `이동 ${d.travelMin || 0}분 · 조리대기 ${d.waitMin || 0}분${d.memo ? " · " + d.memo : ""}`,
      amount: +d.price || 0, sign: "+", id: d.id, excluded: !!d.excluded,
    })),
    ...t.missions.map((m) => ({ kind: "mission", at: m.at, title: `미션 · ${m.name}`, sub: "미션 캐치 보너스", amount: +m.amount || 0, sign: "+", id: m.id })),
    ...t.expenses.map((x) => ({ kind: "expense", at: x.at, title: `${x.category} · ${x.memo || "지출"}`, sub: "지출", amount: +x.amount || 0, sign: "-", id: x.id })),
  ].sort((a, b) => b.at - a.at);

  const listEl = $("#ledger-list");
  if (listEl) {
    if (!items.length) listEl.innerHTML = `<div class="rest-empty">${off === 0 ? "오늘" : bizDayShort(key)} 기록이 없어요. <b style="color:var(--blue)">+ 배달 기록</b>으로 첫 건을 남겨보세요.</div>`;
    else listEl.innerHTML = items.map((it) => {
      const ico = it.kind === "delivery" ? "배달" : it.kind === "mission" ? "미션" : "지출";
      const cls = it.kind === "delivery" ? "income" : it.kind === "mission" ? "mission" : "expense";
      const exBtn = it.kind === "delivery" ? `<button class="entry-exclude ${it.excluded ? "on" : ""}" type="button" data-action="toggle-exclude" data-id="${it.id}" aria-pressed="${it.excluded ? "true" : "false"}" title="오배달·취소는 합산에서 제외">${it.excluded ? "제외됨" : "제외"}</button>` : "";
      return `<div class="entry-item${it.excluded ? " excluded" : ""}" data-entry-kind="${it.kind}" data-entry-id="${it.id}" data-excluded="${it.excluded ? "1" : "0"}">
        <div class="entry-ico ${cls}">${ico}</div>
        <div class="entry-main">
          <div class="entry-title">${esc(it.title)}${it.excluded ? ' <span class="badge red">합산 제외</span>' : ""}</div>
          <div class="entry-sub">${esc(it.sub)} · ${fmtTime(it.at)}</div>
        </div>
        ${exBtn}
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
  renderTrapMileageCard();
  const rcLine = $("#lg-receipt-line");
  if (rcLine) { const ym = todayKey().slice(0, 7); const rs = receiptMonthlySummary(ym); rcLine.textContent = `이번 달(${ym.replace("-", ".")}) 영수증 ${rs.count}건 · ${fmtWon(rs.total)} · 5월 종합소득세 증빙용 CSV·요약 내보내기`; }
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
        <div class="field"><label for="dl-app">배달앱</label><select id="dl-app"><option>배민</option><option>쿠팡이츠</option><option>요기요</option><option>기타</option></select></div>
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
function openExpenseForm(prefill = {}) {
  const cats = EXPENSE_CATS;
  const initialCat = cats.some((c) => c.value === prefill.category) ? prefill.category : (vehicleType() === "ev" ? "배터리" : "주유");
  openSheet({
    title: "지출 기록",
    body: `
      <div class="field"><label>항목</label><div class="chip-wrap" id="ex-cats">${cats.map((c) => `<button class="chip sm ${c.value === initialCat ? "on" : ""}" type="button" data-ex-cat="${esc(c.value)}">${c.emoji} ${esc(c.value)}</button>`).join("")}</div><input type="hidden" id="ex-cat" value="${esc(initialCat)}"></div>
      <div class="field"><label for="ex-amount">금액(원) <span class="req">*</span></label><input type="number" id="ex-amount" inputmode="numeric" placeholder="${initialCat === "주유" ? "18000" : initialCat === "배터리" ? "3500" : "12000"}" min="0"></div>
      <div class="field"><label for="ex-memo">메모 (선택)</label><input type="text" id="ex-memo" maxlength="40" placeholder="예: ${initialCat === "주유" ? "오금 SK주유소" : initialCat === "배터리" ? "쿠루 G.Station 정기권" : "내용"}" value="${esc(prefill.memo || "")}"></div>
      <div class="form-error hidden" id="ex-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="ex-submit">기록하기</button>`,
    onMount(el, close) {
      el.querySelectorAll("[data-ex-cat]").forEach((b) => b.addEventListener("click", () => {
        el.querySelectorAll("[data-ex-cat]").forEach((x) => x.classList.toggle("on", x === b));
        el.querySelector("#ex-cat").value = b.dataset.exCat;
      }));
      el.querySelector("#ex-submit").addEventListener("click", () => {
        const amount = Number(el.querySelector("#ex-amount").value);
        const err = el.querySelector("#ex-err");
        if (!(amount > 0)) { err.textContent = "금액을 입력해주세요."; err.classList.remove("hidden"); return; }
        S.ledger.expenses.unshift({ id: uid("x"), at: Date.now(), category: el.querySelector("#ex-cat").value, amount, memo: el.querySelector("#ex-memo").value.trim() });
        saveLedger(); close(); renderLedger(); renderHub(); toast("지출을 저장했어요", "ok");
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
        <div class="card-head" style="margin-bottom:6px"><h3>단속 안내음 · 차종 · 주유/BSS</h3></div>
        <label class="check-row" style="margin-bottom:6px">
          <input type="checkbox" id="st-uisound" ${S.settings.uiSound !== false ? "checked" : ""}>
          <span class="cr-txt">효과음 ON (이그니션·버튼 틱·경고 2톤 차임)<small>앱 구동/운행 시작 시 묵직한 이그니션, 핵심 버튼 손맛 틱, 단속 안내 음성 직전 2톤 차임</small></span>
        </label>
        <label class="check-row" style="margin-bottom:6px">
          <input type="checkbox" id="st-camsound" ${S.settings.cameraSound !== false ? "checked" : ""}>
          <span class="cr-txt">단속 안내음 ON (차분한 서울 표준어 음성)<small>후면 단속카메라·경찰 단속 300m 전 “전방에 후면 단속 카메라가 있습니다.” · 차분한 경고음 + 음성 안내</small></span>
        </label>
        <label class="check-row" style="margin-bottom:8px">
          <input type="checkbox" id="st-camfront" ${S.settings.cameraFrontAlert ? "checked" : ""}>
          <span class="cr-txt">전면 전용 단속카메라도 알림<small>기본 꺼짐 — 오토바이는 후면(후방·양방향·구간) 단속이 핵심이에요</small></span>
        </label>
        <div class="btn-row" style="margin-bottom:8px">
          <button class="btn btn-ghost btn-sm" type="button" id="st-vehicle">🏍️ 차종: ${vehicleLabel()} · ${vehicleType() === "ev" ? esc(currentBssLabel()) : "주유소"}</button>
          <button class="btn btn-ghost btn-sm" type="button" id="st-overlay">🪟 플로팅: ${S.settings.overlayOn ? "ON" : "OFF"}</button>
        </div>
        <div class="field" style="margin-bottom:0">
          <label for="st-opinet">오피넷 API 키 (선택 · 실시간 유가)</label>
          <input type="text" id="st-opinet" value="${esc(S.settings.opinetKey || "")}" placeholder="비워두면 라이더 제보가·OSM·오피넷 링크로 안내" autocomplete="off">
          <div class="hint">키를 넣으면 오피넷 주변 주유소 실시간 휘발유 가격이 즉시 연동돼요(실패·미설정 시 자동으로 제보가·OSM으로 폴백).</div>
        </div>
      </div>

      <div class="card tight flat" style="margin-bottom:12px">
        <div class="card-head" style="margin-bottom:6px"><h3>영업일 기준 · 가계부</h3></div>
        <div class="field" style="margin-bottom:0">
          <label for="st-cutoff">하루 영업일 시작 시각</label>
          <select id="st-cutoff">
            ${BIZ_CUTOFFS.map((c) => `<option value="${c}" ${bizCutoff() === c ? "selected" : ""}>${c === 0 ? "00:00 (자정 마감)" : `${String(c).padStart(2, "0")}:00 시작 (${String(c - 1).padStart(2, "0")}:59 마감)`}</option>`).join("")}
          </select>
          <div class="hint">기본 06:00 — 05:59까지의 배달·수익은 전날 영업일로 묶여요. 수익기록 탭의 ◀ 전날 / 오늘 ▶ 버튼으로 전날 내역을 확인해요.</div>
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
          · v3.0 풀옵션: 자동 가계부(알림 읽기) · 플로팅 상태창 · 영업일 06:00 · 친구 비교 · 내기·미니게임 · 밥 약속 · 1초 SOS · 정비 주기 · 증거 타임라인·사진 워터마크 · 기상 알림·쉼터 · 주행/도보/대기 센서 구분<br>
          · <b style="color:var(--text)">v3.1 추가</b>: GPS 반경(1km/3km/전체·자동 확장) 내 주변 화장실·건물 팁 실시간 재정렬 · 1:1 실시간 양방향 음성 통화(WebRTC·벨/받기/거절/음소거/스피커/플로팅 바) · 그룹 음성방 1탭 입장/퇴장<br>
          · <b style="color:var(--text)">v4.0.1</b>: MAXIMUM MOBILITY 공식 블랙(#0F1114)+골드(#E5B935) 톤앤매너 · 공식 육각형 크레스트 · 지도 자동 비율 맞춤(fitBounds) · 드림라이더식 배달 금액 인지 자동 가계부 · 운행 자동 종료 없음(정지·화면 꺼짐에도 GPS·위치공유·단속카메라 안내 유지)<br>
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
      el.querySelector("#st-uisound").addEventListener("change", (e) => {
        S.settings.uiSound = e.target.checked; saveJSON(LS.settings, S.settings);
        if (e.target.checked) sfx("double");
        toast(S.settings.uiSound ? "🔊 효과음 ON — 이그니션·버튼 틱·경고 차임" : "🔇 효과음 OFF");
      });
      el.querySelector("#st-camsound").addEventListener("change", (e) => {
        S.settings.cameraSound = e.target.checked; saveJSON(LS.settings, S.settings);
        toast(S.settings.cameraSound ? "🔊 단속 안내음 ON — 차분한 서울 표준어 음성으로 알려드려요" : "🔇 단속 안내음 OFF");
      });
      el.querySelector("#st-camfront").addEventListener("change", (e) => {
        S.settings.cameraFrontAlert = e.target.checked; saveJSON(LS.settings, S.settings);
        toast(S.settings.cameraFrontAlert ? "📷 전면 전용 단속카메라도 알려드려요" : "📷 후면(후방·양방향·구간) 단속카메라 중심으로 알려드려요");
      });
      el.querySelector("#st-vehicle").addEventListener("click", () => { close(); openVehicleSheet(); });
      el.querySelector("#st-overlay").addEventListener("click", () => { close(); toggleMapOverlay(); });
      el.querySelector("#st-opinet").addEventListener("change", (e) => {
        S.settings.opinetKey = e.target.value.trim(); saveJSON(LS.settings, S.settings);
        toast(S.settings.opinetKey ? "⛽ 오피넷 API 키 저장 — 주유소 실시간 가격을 연동해 볼게요" : "오피넷 키를 지웠어요 — 라이더 제보가로 안내해요");
        if (S.settings.opinetKey) loadNearbyFuelStations(true).then(() => { if (placeSheetOpenNow()) renderPlaceSheet(); });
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
    // v4.0.1: 🎯 한 번 누르면 수동 조작에서 자동 맞춤으로 복귀하고 방 전체를 한 화면에 맞춘다
    if (S.myPos || mapView.fitInfo().count > 0) { switchScreen("map"); fitAllOnMap(); renderMapFabs(); }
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
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".btn, .chip, .tab-btn, .mnav-btn, .tab, .icon-btn, .fab, .mchip, .hub-tile, .seg-btn, .entry-item");
    if (!b || b.disabled) return;
    const act = b.dataset.action || "";
    if (act === "open-trap" || act === "report-trap" || b.id === "btn-trap-report-quick") { sfx("report"); return; }
    if (act === "sos-open" || b.id === "fab-sos" || b.id === "btn-sos") { sfx("sos"); return; }
    if (act === "bike-vote" || act === "trap-confirm") { sfx("double"); return; }
    if (b.classList.contains("tab-btn") || b.classList.contains("mnav-btn") || b.classList.contains("tab") || b.classList.contains("seg-btn")) { sfx("tab"); return; }
    if (b.id === "btn-settings" || b.id === "onb-start-btn" || b.id === "btn-onb-start") return;
    sfx("tick");
  }, true);
  $("#btn-room-list").addEventListener("click", openRoomList);
  const chatLounge = $("#btn-chat-lounge"); if (chatLounge) chatLounge.addEventListener("click", () => openLoungeSheet(S.loungeTopic || "all"));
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
  $("#btn-add-expense").addEventListener("click", () => openExpenseForm());
  $$("#ledger-view-seg button").forEach((b) => b.addEventListener("click", () => setLedgerView(b.dataset.lv)));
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
      S.bizOffset = Math.max(-62, Math.min(0, (S.bizOffset || 0) + dir));
      renderLedger();
    }
    else if (act === "open-compare") openFriendCompare();
    else if (act === "open-games") openGamesSheet();
    else if (act === "open-meal") openMealSheet();
    else if (act === "sos-open") openSosSheet();
    else if (act === "open-maint") openMaintSheet();
    else if (act === "open-evidence") openEvidenceSheet();
    else if (act === "open-weather") openWeatherSheet();
    else if (act === "open-tips") { S.restTab = "building"; switchScreen("restroom"); }
    else if (act === "open-ledger") { S.driveTab = "ledger"; switchScreen("drive"); setTimeout(() => { const c = $("#biz-day-card") || $("#ledger-panel"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120); }
    else if (act === "fit-all") fitAllOnMap();
    else if (act === "toggle-exclude") {
      const d = S.ledger.deliveries.find((x) => x.id === id);
      if (d) { d.excluded = !d.excluded; saveLedger(); renderLedger(); renderHub(); updateOverlayStats(); toast(d.excluded ? "오배달·취소로 합산에서 제외했어요" : "다시 합산에 포함했어요"); }
    }
    else if (act === "open-trap") openTrapSheet(S.trapReportKind || "police");
    else if (act === "report-trap") reportTrapHere();
    else if (act === "trap-confirm") confirmTrapById(id);
    else if (act === "edit-goal") openGoalSheet();
    else if (act === "cal-shift") { S.calMonth = shiftMonthKey(S.calMonth || String(todayKeyBiz()).slice(0, 7), Number(el.dataset.dir) || 0); renderLedger(); }
    else if (act === "cal-day") jumpToBizDay(el.dataset.key);
    else if (act === "toggle-map-places") toggleMapPlaces();
    else if (act === "open-vehicle" || act === "open-places") openVehicleSheet();
    else if (act === "toggle-overlay") toggleMapOverlay();
    else if (act === "fuel-to-expense") openExpenseForm({ category: "주유", memo: el.dataset.name || "주유소" });
    else if (act === "bss-to-expense") openExpenseForm({ category: "배터리", memo: el.dataset.name || "배터리 스테이션" });
    else if (act === "fuel-report-open") { const lat = parseFloat(el.dataset.lat); const lng = parseFloat(el.dataset.lng); openFuelReportSheet(el.dataset.key || "", el.dataset.name || "", isNaN(lat) ? null : lat, isNaN(lng) ? null : lng); }
    else if (act === "open-hazard") openHazardSheet(S.hazardKind || "elevator");
    else if (act === "open-bike") openBikeSheet();
    else if (act === "bike-review-open") openBikeReviewSheet(el.dataset.id, el.dataset.name || "정비 센터");
    else if (act === "bike-vote") bikeVote(id, el.dataset.agree === "1");
    else if (act === "open-partner") openPartnerInquirySheet();
    else if (act === "open-receipts") openReceiptBoxSheet(S.receiptMonth || null);
    else if (act === "receipt-del") { S.receipts = S.receipts.filter((x) => x.id !== id); saveExtras(); renderLedger(); closeSheet(); setTimeout(() => openReceiptBoxSheet(S.receiptMonth || null), 60); toast("영수증을 삭제했어요"); }
    else if (act === "open-lounge") openLoungeSheet(S.loungeTopic || "all");
    else if (act === "lounge-block") { loungeBlock(el.dataset.pub || ""); loungeMessages = loungeMessages.filter((m) => m.id === el.dataset.id ? false : !(m.pubkey === el.dataset.pub && !m.mine)); renderLoungePanel(); toast("이 메시지를 보낸 라이더를 차단했어요"); }
    else if (act === "lounge-report") { const msg = loungeMessages.find((m) => m.id === el.dataset.id); if (msg) loungeReport({ id: msg.id, pubkey: msg.pubkey, content: msg.text }, "라운지 신고"); loungeBlock(el.dataset.pub || ""); loungeMessages = loungeMessages.filter((m) => m.id !== el.dataset.id); renderLoungePanel(); toast("신고 접수 — 해당 라이더를 차단했어요"); }
    else if (act === "bss-status") {
      const lat = parseFloat(el.dataset.lat); const lng = parseFloat(el.dataset.lng);
      reportBssStatus(id, el.dataset.status, { name: el.dataset.name || "", spec: el.dataset.spec || "", lat: isNaN(lat) ? null : lat, lng: isNaN(lng) ? null : lng });
    }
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
    if (document.visibilityState === "visible") {
      if (S.driving) { ensureGeoWatch(true); pushPresenceNow(); }
      if (S.screen === "map") mapView.invalidate();
    }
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
  if (p.t === "trap") { handleTrapEvent(p); return; }
  if (p.t === "fuel" || p.t === "bss") { handlePlaceEvent(p); return; }
  if (p.t === "hazard") { handleHazardEvent(p); return; }
  if (p.t === "help") { handleHelpEvent(p); return; }
  if (p.t === "bikerev") { handleBikeReviewEvent(p); return; }
  if (p.t === "bikevote") { handleBikeVoteEvent(p); return; }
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
    { ico: "💵", title: "자동 가계부", sub: `오늘 ${t.deliveries.length}건 · ${fmtInt(t.income)}원`, action: "open-ledger" },
    { ico: "👥", title: "친구 비교", sub: "오늘·이번 주 안전운행 점수", action: "open-compare" },
    { ico: "🎲", title: "내기·미니게임", sub: "룰렛·사다리·주사위·가위바위보", action: "open-games" },
    { ico: "🍚", title: "밥 메뉴·약속", sub: "메뉴 룰렛·식당·밥 약속", action: "open-meal" },
    { ico: "🆘", title: "1초 SOS", sub: "사고·펑크·방전 긴급 요청", action: "sos-open" },
    { ico: "🔧", title: "정비 주기", sub: nextMaintSub(), action: "open-maint" },
    { ico: "📸", title: "증거 타임라인", sub: `자동 기록 ${S.evidence.length}건 · 사진 워터마크`, action: "open-evidence" },
    { ico: "🌧️", title: "날씨·피크·쉼터", sub: peakSub(), action: "open-weather" },
    { ico: "🏢", title: "건물·뒷문 팁", sub: tips ? `공유 ${tips}곳 · 추천/비추천 투표` : "기피 건물·공동현관 팁 공유", action: "open-tips" },
    { ico: "🚨", title: "단속 제보·마일리지", sub: `${fmtInt(S.mileage.points)}P · 단속 ${activeTraps().length}곳 · 추후 수익 쉐어 예정`, action: "open-trap" },
    { ico: "🚧", title: "당일 돌발 제보", sub: `엘베 점검·도로 통제·주정차 · 진행 ${activeHazards().length}건 · 4시간 자동 소멸`, action: "open-hazard" },
    { ico: "🔧", title: "정비 센터·펑크 지원", sub: "이륜차 수리점 68곳 · 공임 시세 비교 · 후기", action: "open-bike" },
    { ico: "🧾", title: "영수증 경비함", sub: `이번 달 ${fmtInt(receiptMonthlySummary(todayKey().slice(0, 7)).byCat ? Object.values(receiptMonthlySummary(todayKey().slice(0, 7)).byCat).reduce((a, b) => a + b, 0) : 0)}원 · 종소세 증빙`, action: "open-receipts" },
    { ico: "🌐", title: "전국·지역 라운지", sub: "익명 오픈 채팅 · 전국/서울·경기·부산 등", action: "open-lounge" },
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
    desc: "배민커넥트·쿠팡이츠 배달파트너의 <b>배달 완료 알림</b>을 읽어 배달 금액·플랫폼·건수를 오늘 자동 가계부에 바로 누적해요. 접근성·대리 클릭은 쓰지 않고 <b>알림 내용 읽기만</b> 하는 선택 권한이에요.",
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
function overlayNativeOn() { return !!(S.native && safeNative("hasOverlayPermission")); }
function toggleMapOverlay() {
  S.settings.overlayOn = !S.settings.overlayOn;
  saveJSON(LS.settings, S.settings);
  if (!S.native) {
    renderMapOverlays();
    toast(S.settings.overlayOn ? "🪟 플로팅 위젯은 안드로이드 APK에서 동작해요 — APK에서 ‘다른 앱 위에 표시’ 권한을 허용하면 배민·쿠팡 위에 떠요" : "🪟 플로팅 위젯을 껐어요");
    return;
  }
  if (S.settings.overlayOn) {
    if (!overlayNativeOn()) { toast("‘다른 앱 위에 표시’ 권한이 필요해요 — 설정 화면으로 이동합니다", "err"); safeNative("openOverlaySettings"); renderMapOverlays(); return; }
    const ok = safeNative("startOverlay");
    updateOverlayStats();
    toast(ok ? "🪟 플로팅 위젯 ON — 배민·쿠팡 위에 오늘 건수·금액·🚨 단속 버튼이 떠요" : "플로팅 위젯을 켜지 못했어요", ok ? "ok" : "err");
  } else {
    safeNative("stopOverlay");
    toast("🪟 플로팅 위젯을 껐어요");
  }
  renderMapOverlays(); renderHub();
}
function openOverlaySheet() {
  const desc = "배민·쿠팡 앱 위에 <b>초소형 플로팅 위젯</b>을 띄워요. ① 오늘 건수·총금액, ② 후면 단속카메라·경찰 단속 접근 시 <b>경광 반짝임</b>, ③ <b>🚨 단속</b> 원터치 제보 버튼(현재 GPS로 즉시 공유). 창은 드래그로 옮길 수 있어요.";
  if (!S.native) {
    openSheet({
      title: "🪟 플로팅 위젯 (배민·쿠팡 위에)",
      desc,
      body: `<div class="log-empty">이 기능은 맥시멈 라이더 <b>안드로이드 APK</b>에서 동작해요. ‘다른 앱 위에 표시’ 권한을 허용하면 켜져요.<br>현재 표시 내용: <b>${esc(overlayText())}</b></div>
        <div class="card tight flat" style="margin-top:10px"><div class="hint">지도 화면의 <b>🪟 플로팅</b> 칩으로도 켜고 끌 수 있어요. (현재 설정: ${S.settings.overlayOn ? "ON" : "OFF"})</div></div>`,
    });
    return;
  }
  const running = !!safeNative("isOverlayRunning");
  const perm = !!safeNative("hasOverlayPermission");
  openSheet({
    title: "🪟 플로팅 위젯 (배민·쿠팡 위에)",
    desc,
    body: `<div class="card tight flat"><div class="card-head" style="margin-bottom:4px"><h3>상태</h3><span class="badge ${running ? "mint" : "orange"}">${running ? "표시 중" : "꺼짐"}</span></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.6">다른 앱 위에 표시 권한: <b>${perm ? "허용됨" : "필요"}</b><br>현재 표시 내용: <b>${esc(overlayText())}</b><br>표시 구성: 오늘 건수·총금액 · 경광 반짝임 · 🚨 단속 제보 버튼 · 🎙 무전</div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-primary btn-sm" type="button" id="ov-start">${running ? "플로팅 끄기" : "플로팅 켜기"}</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ov-perm">권한 설정 열기</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ov-flash-test">반짝임 테스트</button>
        </div></div>`,
    onMount(el, close) {
      el.querySelector("#ov-start").addEventListener("click", () => {
        updateOverlayStats();
        if (running) { S.settings.overlayOn = false; saveJSON(LS.settings, S.settings); safeNative("stopOverlay"); toast("플로팅 위젯을 껐어요"); }
        else {
          if (!perm) { toast("‘다른 앱 위에 표시’ 권한을 먼저 허용해주세요", "err"); safeNative("openOverlaySettings"); }
          else {
            const ok = safeNative("startOverlay");
            S.settings.overlayOn = !!ok; saveJSON(LS.settings, S.settings);
            toast(ok ? "🪟 배민·쿠팡 위에 오늘 건수·금액·🚨 단속 위젯을 띄웠어요" : "플로팅 위젯을 켜지 못했어요", ok ? "ok" : "err");
          }
        }
        close(); setTimeout(openOverlaySheet, 300); renderMapOverlays();
      });
      el.querySelector("#ov-perm").addEventListener("click", () => { safeNative("openOverlaySettings"); close(); });
      el.querySelector("#ov-flash-test").addEventListener("click", () => { safeNative("flashOverlay", "camera"); toast("🪟 플로팅 위젯 반짝임 테스트"); });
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
  onResume() { pollNativeNotifications(); pollNativeSensor(); if (S.driving) { try { ensureGeoWatch(true); pushPresenceNow(); } catch (e) { /* ignore */ } } },
  /* v4.0.1: 플로팅 위젯의 🚨 단속 버튼 → 현재 GPS 위치로 즉시 단속 제보 */
  onTrapReport() {
    try {
      const r = reportTrapHere();
      if (S.native && typeof S.native.updateOverlay === "function") updateOverlayStats();
      return r && r.ok ? (r.action === "confirm" ? "confirm" : "new") : (r?.reason || "fail");
    } catch (e) { return "fail"; }
  },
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
    camAlert: S.camAlert ? { name: S.camAlert.cam.name, type: S.camAlert.cam.type, limit: S.camAlert.cam.limit, speed: S.camAlert.speed || 0, distM: Math.round(S.camAlert.distKm * 1000) } : null,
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
    /* v4.0.1 */
    mapFit: mapView.fitInfo(),
    traps: activeTraps().map((t) => ({ id: t.id, kind: t.kind, lat: t.lat, lng: t.lng, createdAt: t.createdAt, updatedAt: t.updatedAt, expiresAt: t.expiresAt, byName: t.byName, confirmCount: t.confirmCount || 0, remainMin: trapRemainMin(t), ago: trapAgoLabel(t) })),
    trapAlert: S.trapAlert ? { ...S.trapAlert } : null,
    mileage: { points: S.mileage.points, history: S.mileage.history.slice(0, 30) },
    vehicle: { type: vehicleType(), bss: currentBssSpec().id, label: vehicleLabel() },
    places: {
      filter: S.placeFilter, loading: !!S.placeLoading, error: S.placeError || "", osmCount: S.osmStations.length,
      fuelReports: S.fuelReports, bssReports: S.bssReports.slice(0, 50), bssStatus: { ...S.bssStatus },
      fuelStations: nearbyFuelStations().slice(0, 30), bssStations: nearbyBssStations().slice(0, 30),
      opinetKeySet: !!opinetKey(), opinet: { calls: S.opinet?.calls || 0, limit: OPINET_DAILY_LIMIT, avg: S.opinet?.avg || null, cacheHit: !!S.opinetCacheHit, grids: Object.keys(S.opinet?.cache || {}).length },
      kooroo: { total: KOOROO_META.total, g: KOOROO_META.g, o: KOOROO_META.o, source: KOOROO_META.source, fetchedAt: KOOROO_META.fetchedAt },
    },
    goal: { amount: goalAmount(), rate: Math.min(100, Math.round((ledgerTotalsFor(todayKeyBiz()).deliverySum / goalAmount()) * 100)), hourly: hourlyIncome(ledgerTotalsFor(todayKeyBiz()), todayKeyBiz()).hourly, workSec: workSecFor(todayKeyBiz()) },
    ledgerView: S.ledgerView || "today",
    flashUntil: S.alertFlashUntil || 0,
    hazards: activeHazards().map((h) => ({ id: h.id, kind: h.kind, lat: h.lat, lng: h.lng, note: h.note || "", at: h.at, expiresAt: h.expiresAt, name: h.name || "", remainMin: Math.max(1, Math.ceil(((h.expiresAt || 0) - Date.now()) / 60000)) })),
    bikeReviews: S.bikeReviews.slice(0, 50),
    bikeReports: S.bikeReports.slice(0, 30),
    bikeCenterCount: bikeCentersList().length,
    bikePriceStats: bikePriceStats(),
    bikeCertified: bikeCertifiedPrices(null).slice(0, 30),
    bikeVotes: S.bikeVotes,
    receipts: S.receipts.slice(0, 40).map((r) => ({ id: r.id, at: r.at, category: r.category, amount: r.amount, memo: r.memo, hasThumb: !!r.thumb, month: receiptMonthKey(r.at), byName: r.byName })),
    receiptsMonth: receiptMonthlySummary(S.receiptMonth || todayKey().slice(0, 7)),
    partnerInquiries: S.partnerInquiries.slice(0, 10),
    lounge: { topic: S.loungeTopic || "all", topics: LOUNGE_TOPICS.map((x) => x.id), nick: loungeNickname(), open: loungeState.open || 0 },
    uiSound: S.settings.uiSound !== false,
  }),
  mapView,
  actions: {
    startTrip, stopTrip, switchScreen, refreshState, pushPresenceNow, openRestroomForm, renderAll,
    toggleDriving, setDriving, joinVoiceRoom, leaveVoiceRoom, toggleVoiceMute, openPinShareSheet, openCreateRoom,
    openJoinRoom, openRoomList, openVoiceSheet, openSettings, toggleTheme, openInviteSheet, focusPinOnMap,
    openGeofenceList, openGeofenceForm, evaluateGeofences, addGeofenceQuick, removeGeofence, hideAlertBanner,
    async sendChatNow(t) { await S.backend.sendChat(t); renderChat(); },
    async sendPinNow(p) { await S.backend.sendPin(p); renderChat(); renderMapOverlays(); },
    /* v3 */
    renderLedger, renderHub, renderMapOverlays, saveLedger, saveBike, saveEvidence, saveToday, archiveToday,
    bizKeyFor, bizRangeLabel, weekKeyOf, weekStatsFor, classifyMotion, motionOfMember,
    fitAll: fitAllOnMap, mapFitInfo: () => mapView.fitInfo(),
    reportTrapHere, reportTrap, confirmTrapById, openTrapSheet, reportFuelPrice, reportBssStation, reportBssStatus,
    openPlaceSheet, openVehicleSheet, loadNearbyFuelStations, toggleMapPlaces, toggleMapOverlay, setLedgerView, openGoalSheet,
    activeTraps: () => activeTraps(), pruneTraps, refreshTrapUi, getPlaceMarkers: placeMarkersForMap,
    handleV3Event, checkCameraAlert, overlayText, updateOverlayStats, speak: announce,
    KATEC, fetchOpinetAround, fetchOpinetAvg, opinetHttpGet, bssStatusOf,
    sfx, playCalmChime, reportHazard, handleHazardEvent, activeHazards, pruneHazards, openHazardSheet,
    bikeCentersList, bikePriceStats, addBikeReview, openBikeSheet, openBikeReviewSheet, requestBikeHelp, handleHelpEvent, openPartnerInquirySheet, bikeVote, bikeVoteCounts, bikeCertifiedPrices, bikeCertifiedFor,
    openReceiptBoxSheet, receiptMonthlySummary, exportReceiptsCSV, exportReceiptsSummary, receiptsForMonth,
    openLoungeSheet, selectLoungeTopic, loungeClient: () => loungeEnsureClient(), loungeMessages: () => loungeMessages, renderLoungePanel,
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
