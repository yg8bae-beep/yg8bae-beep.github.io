/* 맥시멈라이더 (MAXIMUM RIDER) v4.0.6 — 라이더 슈퍼앱 메인 (딥 블랙+골드 · 개발·운영 MXM Systems)
 * 실시간 위치(주행/도보/대기 상태+속도) · 채팅·무전 · 음성방 · 핀 · 화장실 10인 교차인증 · 주행 분석
 * + v3 14대 풀옵션: 알림 운행 장부 · 플로팅 상태창 · 영업일(06:00) · 롱프레스 종료 · 건물 팁 투표 ·
 *   친구 비교 · 내기·미니게임 · 밥 약속 · SOS · 정비 주기 · 증거 타임라인·워터마크 ·
 *   기상 알림·피크·쉼터 · 센서 모션 구분 (전 기능 무료)
 * + v3.1: GPS 반경(1km/3km/전체 · 자동 스마트 확장) 화장실·건물 팁 실시간 재정렬 · 1:1 실시간 양방향 음성 통화(WebRTC)
 * + v4.0.1: 지도 자동 비율 맞춤(fitBounds) · 드림라이더식 배달 금액 인지 운행 장부(정산 예정일 제거) ·
 *   운행 자동 종료 없음(정지·무동작에도 GPS/위치공유/안전운행 구간 안내 유지, 종료는 사용자 롱프레스만)
 * + v4.0.3: 단속 회피·과속 방조 기능 전면 제거 → 합법적 '안전운행 구간 안내'로 통일 · 주유소/BSS 기본 표시
 * + v4.0.4: AI 노이즈 캔슬링(RNNoise+풍절음 필터) · 말하는 라이더 🔊 말풍선 · 유튜브 같이 듣기(공식 IFrame Embed) ·
 *   무료 TURN 중계(LTE/5G) · 음성채팅 컨트롤 패널 · 프로필 사진 · 4탭 IA 순수 마감
 * + v4.0.5: 실기기 핫픽스 — OSM 무키 다크 지도(롤스로이스 톤) · 백그라운드 위치 3단계 안내 · 하단 4등분 균등 정렬 ·
 *   채팅창 펼침 세로 확장 · 일반 전화 통화 자동 일시정지/방 알림/자동 복귀 · 전국 공용 화장실 DB ·
 *   롤스로이스급 시그니처 사운드(sound.js) · 운행 시작/종료 연동 플로팅 위젯 자동 ON/OFF
 * + v4.0.6: 구버전 캐시 영구 초기화 핫픽스 — SW Network-First(최신 JS·CSS·HTML 우선, 오프라인 폴백) ·
 *   SW 등록 updateViaCache:"none" + 즉시 update() · Android 앱 업데이트 첫 실행 시 WebView 캐시·SW 저장소 자동 삭제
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
import { CallManager, prefetchMeteredTurn, loadTurnSettings, saveTurnSettings, iceConfigSummary } from "./call.js";
import { createMapView, createMiniMap, kakaoMapLink, naverMapLink } from "./map.js";
/* v4.0.4: AI 노이즈 캔슬링(풍절음 억제) + 음성 활성 감지 · 라이더 뮤직 스테이션(유튜브 같이 듣기) */
import { setAiNoiseCancel, isAiNoiseCancelOn, getVoiceFxStats, onVoiceActivity, simulateSpeaking, openMicStream, stopMicStream, setMicMuted } from "./voicefx.js";
import { MusicStation, parseYouTubeUrl } from "./music.js";
/* v4.0.4 보안: 화장실 정보 암호화 데이터 레이어 (평문 시드·평문 저장 금지) */
import { ensureRestroomStore, restroomVaultStatus, flushRestroomStore } from "./restroom-store.js";
/* v4.0.4: 음성통화 스피커 모드 (Android AudioManager 브리지 + 브라우저 폴백) */
import { initSpeaker, applyVoiceAudio, stopVoiceAudio, toggleSpeaker, getSpeakerState, setSpeakerPref, simBluetooth, hasNativeSpeaker } from "./speaker.js";
/* v4.0.4: 초대 링크·내 QR — 순수 JS QR 생성기 (외부 전송 0) */
import { qrSvg, qrMatrix } from "./qr.js";
/* v4.0.5: 롤스로이스급 시그니처 사운드 엔진 (웰컴 차임 · 기계식 스위치 클릭 · 따뜻한 안전 알림) */
import { soundPlay, soundState } from "./sound.js";

/* ════════════════════════ v4.0.4: 초대 링크 · 내 QR · 1초 공유 · 활성 현황 배지 · 마일리지 안내 ════════════════════════ */
export function inviteLink() {
  try {
    const base = `${location.origin}${location.pathname}`;
    const id = encodeURIComponent(S.profile?.id || "");
    const rm = S.room && S.room.code ? `&room=${encodeURIComponent(S.room.code)}` : "";
    return id ? `${base}?invite=${id}${rm}` : base;
  } catch (e) { return ""; }
}
function openMyQrSheet() {
  const link = inviteLink();
  const svg = qrSvg(link, { size: 216, margin: 2, dark: "#0A0C10", light: "#FFFFFF" });
  openSheet({
    title: "▦ 내 초대 QR · 링크",
    desc: "라이더가 QR을 찍거나 링크를 열면 온보딩 직후 내 무전방에 자동 입장해요.",
    body: `
      <div class="myqr-wrap">
        <div class="myqr-code" id="myqr-code">${svg}</div>
        <div class="myqr-name">${esc(S.profile.name || "라이더")}${S.room ? ` · <b>${esc(S.room.name || "우리 모임")}</b> <span class="myqr-room">${esc(S.room.code || "")}</span>` : ""}</div>
        <div class="myqr-link" id="myqr-link">${esc(link)}</div>
      </div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn btn-primary btn-block" type="button" id="myqr-copy">🔗 초대 링크 복사</button>
        <button class="btn btn-ghost btn-block" type="button" id="myqr-share">📤 공유하기</button>
      </div>`,
    onMount(el, close) {
      el.querySelector("#myqr-copy").addEventListener("click", async () => {
        const ok = await copyText(link); toast(ok ? "🔗 초대 링크를 복사했어요 — 카톡에 붙여넣기만 하면 끝!" : "복사하지 못했어요", ok ? "ok" : "err");
      });
      el.querySelector("#myqr-share").addEventListener("click", () => shareText(`맥시멈라이더에서 같이 배달해요! 내 무전방 자동 입장 링크 ${link}`));
    },
  });
}
async function shareText(text, okMsg) {
  try {
    if (navigator.share) { await navigator.share({ title: "맥시멈라이더", text }); return true; }
  } catch (e) { if (e && e.name === "AbortError") return false; }
  const ok = await copyText(text);
  toast(ok ? (okMsg || "📋 공유 문구를 복사했어요 — 붙여넣기만 하면 끝!") : "복사하지 못했어요", ok ? "ok" : "err");
  return ok;
}
function restShareText(r) {
  if (!r) return "";
  const bits = [r.floor, r.accessNote].filter(Boolean).join(" · ");
  return `🚻 ${r.name} 화장실 정보${bits ? ` (${bits})` : ""} · 더 많은 근처 화장실 맥시멈라이더에서 보기 ${inviteLink()}`;
}
function tipShareText(t) {
  if (!t) return "";
  return `🏢 ${t.place || "건물"} 현장 팁${t.note ? ` · ${t.note}` : ""} · 더 많은 근처 현장 정보 맥시멈라이더에서 보기 ${inviteLink()}`;
}
function shareRestroomCard(id) {
  const r = findRestroom(id);
  if (!r) return null;
  const text = restShareText(r);
  shareText(text, "🚻 화장실 정보를 복사했어요 — 카톡에 붙여넣기만 하면 끝!");
  return text;
}
function shareTipCard(id) {
  const t = tipsFromMessages().find((x) => x.id === id);
  if (!t) return null;
  const text = tipShareText(t);
  shareText(text, "🏢 현장 팁을 복사했어요 — 카톡에 붙여넣기만 하면 끝!");
  return text;
}
/* ?invite=<id>&room=<room> → 온보딩 직후 친구(무전방) 자동 입장 */
function readInviteParams() {
  try {
    const q = new URLSearchParams(location.search);
    const id = q.get("invite"), room = q.get("room");
    if (id || room) S.pendingInvite = { id: id || "", room: (room || "").toUpperCase() };
  } catch (e) { /* ignore */ }
}
async function maybeAutoJoinInvite() {
  const inv = S.pendingInvite;
  if (!inv) return null;
  S.pendingInvite = null;
  try { history.replaceState(null, "", location.pathname); } catch (e) { /* ignore */ }
  if (!inv.room) { toast("🎉 초대 링크로 연결됐어요 — 초대한 라이더와 같은 방에서 대화해요"); return null; }
  if (S.room && S.room.code === inv.room) { toast("🎉 이미 초대받은 무전방에 있어요"); return S.room.code; }
  try {
    const ok = await doJoinRoom(inv.room, { silent: false });
    if (ok) { S.invitedBy = inv.id || ""; toast("🎉 초대 링크로 무전방 자동 입장! 친구와 바로 연결됐어요", "ok"); return inv.room; }
    toast(`초대 코드 ${inv.room} 자동 입장에 실패했어요 — 방 목록에서 다시 시도해 주세요`, "err");
  } catch (e) { toast("초대 링크 처리 중 문제가 있었어요", "err"); }
  return null;
}
/* 네트워크 효과: 내 동네 활성 현황 한 줄 배지 (라이더 N명 · 공유 화장실 N곳 · 주유소 N곳) */
function liveNetworkStats() {
  const members = (S.state?.members || []).filter((m) => m.online !== false && m.lat != null);
  const a = restAnchor();
  let riders = 0;
  for (const m of members) {
    if (a && !m.me) { const d = haversineKm(a.lat, a.lng, m.lat, m.lng); if (d * 1000 <= 3000) riders += 1; }
    else riders += 1;
  }
  const rests = (S.state?.restrooms || []).filter((r) => r.status !== "hidden").length;
  let fuel = 0;
  try { fuel = nearbyFuelStations().length; } catch (e) { fuel = 0; }
  if (!fuel) { try { fuel = (S.osmStations || []).length || Object.keys(S.fuelReports || {}).length; } catch (e) { fuel = 0; } }
  const text = `👥 라이더 ${riders}명 · 🚻 화장실 ${rests}곳 · ⛽ 주유소 ${fuel}곳`;
  return { riders, rests, fuel, text, full: `내 주변 라이더 ${riders}명 · 공유 화장실 ${rests}곳 · 주유소 ${fuel}곳` };
}
function renderLiveBadge() {
  const st = liveNetworkStats();
  const el = $("#map-live-badge");
  if (el) {
    if (el.dataset.sig !== st.text) { el.textContent = st.text; el.title = st.full; el.dataset.sig = st.text; }
    el.classList.toggle("hidden", !(S.screen === "map"));
  }
  const loungeEl = document.querySelector(".sheet #lounge-live-badge");
  if (loungeEl && loungeEl.dataset.sig !== st.text) { loungeEl.textContent = st.text; loungeEl.dataset.sig = st.text; }
  return st;
}

import {
  BIZ_CUTOFFS, bizKeyFor, shiftDateKey, bizDayShort, bizRangeLabel, weekKeyOf, weekRangeLabel, weekStatsFor,
  MAINT_CATEGORIES, MAINT_GRACE, detectBikeCategory, maintItems, maintBadge,
  MOTION_META, classifyMotion, motionOfMember, RPS_LABEL, rpsJudge, makeLadder, roulettePickIndex,
  MENU_POOL, SAMPLE_RESTAURANTS, PEAK_TIMES, currentPeak, nextPeak, fmtMin, SHELTERS,
  TIP_CATEGORIES, TIP_CAT, SOS_REASONS, SOS_REASON, parseDeliveryNotification,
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
  mileage: "rider_mileage_v1",
  places: "rider_places_v1",
  hazards: "rider_hazards_v1",
  bikeReviews: "rider_bike_reviews_v1",
  bikeReports: "rider_bike_reports_v1",
  receipts: "rider_receipts_v1",
  expenseCandidates: "rider_expense_noti_v1",
  partnerInquiries: "rider_partner_inquiries_v1",
  bikeVotes: "rider_bike_votes_v1",
};
const APP_VERSION = "4.0.6";
/* v4.0.5 어뷰징 방지: 화장실·현장 팁·안전 제보 교차인증 정식 인정 기준 = 다른 라이더 10명 이상
 *  · 지인 담합·허위 제보는 적발/다수 '아님' 신고 시 적립 혜택·인정 전액 환수 */
const CROSS_VERIFY_NEED = 10;
const FALSE_REPORT_NOTICE = "지인 담합·허위 제보 적발 또는 다수 '아님' 신고 시 적립 혜택·인정이 전액 환수됩니다";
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
  { icon: "🛡", title: "안전점수 90점 이상이면 ‘안전왕’", body: "급출발·급가속·급정거·폰조작만 감점" },
  { icon: "🛡", title: "안전운행 구간 안내", body: "제한속도·어린이보호구역·무인단속 주의 구간 안내" },
  { icon: "◈", title: "음식점·픽업지 핀 공유", body: "핀 버튼으로 찍어 보내면 친구가 길찾기를 열어요" },
  { icon: "◉", title: "주행 중엔 무전 음성으로", body: "버튼을 꾹 눌러 말하고 떼면 음성이 전송돼요" },
  { icon: "◍", title: "화장실은 10인 교차 인증", body: "10명이 확인하면 정식 인정 · 허위 제보는 환수" },
  { icon: "◇", title: "방 코드는 친구에게만", body: "같은 방 코드를 아는 라이더만 위치·채팅을 봐요" },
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
  showRestPins: false, // v4.0.4: 평상시 숨김 · 지도 [화장실] 버튼을 누르면 전체 화장실 핀 노출(다시 누르면 숨김)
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
  settings: { driveMode: "sim", autoPlay: true, showCameras: true, theme: "dark", cameraSound: true, uiSound: true, overlayOn: false, overlayAuto: true, vehicleType: "ice", bssSpec: "gstation", goalAmount: 150000, opinetKey: DEFAULT_OPINET_KEY, aiNoiseCancel: true },
  camAlert: null,
  /* ── 라이더 제보 포인트 (주유·BSS·돌발·정비 후기 제보 보상) ── */
  mileage: { points: 0, history: [] },
  alertFlashUntil: 0,
  /* ── v4.0.1: 주유소 · 공유 배터리(BSS) 스테이션 ── */
  placeFilter: "fuel",        // fuel | bss | off — 기본은 차종에 맞는 주유소/배터리 스테이션 표시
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
  expenseCandidates: [],      // 카드·페이 결제 알림 후보 [{ id, key, amount, merchant, category, text, at }] — 라이더가 선택 등록/제외
  partnerInquiries: [],       // 정비 센터 입점·광고 문의 접수
  bikeVotes: {},              // 공임비 더블체크 투표 (reviewId -> { agree:[byId], disagree:[byId] })
  pollTimer: null,
  tickTimer: null,
  tickCount: 0,
  pushing: false,
  chatUnread: 0,
  ptt: { rec: false, startedAt: 0, recObj: null, chunks: [], stream: null, ownStream: false, timer: null },
  lastVoicePlay: null,
  /* v4.0.4: 라이더 뮤직 스테이션(유튜브 같이 듣기) */
  musicStation: null,
  voiceVols: {}, // v4.0.5: 디스코드식 참여자별 개별 음량 { id: 0..1 }
  pttSpeaking: false,
  _onbPhoto: "",
  ready: false,
  /* ── v3 추가 상태 ── */
  bizOffset: 0,
  days: {},
  bike: { totalKm: 0, lastService: {}, history: [], notified: {}, category: "", style: "normal", graceKm: 300, customKm: {} },
  sensor: { stepsPerMin: 0, accelVar: 0, at: 0, stepsTotal: 0 },
  steps: { date: "", count: 0, at: 0 }, // 오늘 걸음 수(가속도·GPS 도보 판별)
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
  onFriendClick(id, name) { openPokeSheet(id, name); },
  onSosClick(id) {
    const s = S.sos.incoming.find((x) => x.id === id);
    if (s && s.lat != null) { mapView.focusAt(s.lat, s.lng, 17); showSosBanner(s); }
  },
  /* v4.0.1: 지도 자동 비율 맞춤 상태 변경(사용자 직접 드래그/줌 → 수동 모드, 🎯/전체 맞춤 → 자동 복귀) */
  onAutoFitChange(auto, info = {}) {
    updateMapFitUi();
    if (!auto) toast("지도를 직접 움직였어요 — 자동 맞춤 해제 (전체 맞춤 버튼으로 복귀)");
    else if (info.resumed && info.fitted) toast("자동 맞춤으로 복귀 — 방 전체가 화면에 들어와요", "ok");
  },
  onPlaceClick(id) { openPlaceDetail(id); },
  onHazardClick() { openHazardSheet(S.hazardKind || "elevator"); },
});

/* 지도 상단 자동 맞춤 칩 + 🎯 버튼 상태를 맞춤 */
function updateMapFitUi() {
  const auto = mapView.autoFit;
  const chip = $("#map-fit-chip");
  if (chip) {
    chip.classList.toggle("on", auto);
    chip.classList.toggle("manual", !auto);
    const html = auto ? "자동 맞춤 ON" : "전체 맞춤으로 복귀";
    if (chip.innerHTML !== html) chip.innerHTML = html;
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
    category: MAINT_CATEGORIES[b.category] ? b.category : "",
    style: b.style === "harsh" ? "harsh" : "normal",
    graceKm: +b.graceKm > 0 ? +b.graceKm : 300,
    customKm: { ...(b.customKm || {}) },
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
/* 카드·페이 결제 알림/문자에서 금액·가맹점·카테고리(주유/정비/식대) 추출 — READ_SMS 권한 없이 알림 읽기·붙여넣기만 사용 */
function classifyExpenseCategory(text) {
  const t = String(text || "");
  if (/주유|주유소|칼텍스|S-?OIL|에스오일|오일뱅크|엔크린|알뜰|충전소|전기차|배터리\s*교환|G\.?Station|O\.?Station/i.test(t)) return "주유";
  if (/정비|수리|모터스|모터샵|오토바이|바이크|타이어|엔진오일|오일\s*교환|브레이크|정비소|펑크/i.test(t)) return "정비";
  if (/식당|김치찌개|제육|식사|점심|저녁|아침|분식|치킨|피자|국밥|카페|커피|스타벅스|메가커피|이디야|투썸|빽다방|편의점|GS25|CU|세븐일레븐|빵|베이커리|던킨|김밥|우동|라면|버거|패스트푸드|분식/i.test(t)) return "식대";
  return "기타";
}
function parseCardExpenseText(text, at = Date.now()) {
  const raw = String(text || "").replace(/\s+/g, " ").trim();
  if (!raw) return null;
  if (/(취소|환불)/.test(raw)) return null;
  if (/(배달\s*완료|배달완료|정산\s*완료|적립\s*완료|광고|이벤트)/.test(raw)) return null;
  if (!/(결제|승인|카드|체크|신용|페이|간편결제|출금|사용)/.test(raw)) return null;
  const am = raw.match(/([\d,]{3,})\s*원/);
  const amount = am ? parseInt(am[1].replace(/,/g, ""), 10) : 0;
  if (!(amount > 0)) return null;
  let rest = raw
    .replace(/\[?Web발신\]?|\[?국외발신\]?/gi, " ")
    .replace(/\d{2,4}\*{2,4}\d{2,4}/g, " ")
    .replace(/\(\d{4}\)/g, " ")
    .replace(/\b\d{1,2}\/\d{1,2}\b/g, " ")
    .replace(/\d{1,2}:\d{2}(:\d{2})?/g, " ")
    .replace(/([\d,]{3,})\s*원/g, " ")
    .replace(/(일시불|할부\s*\d*개?월?|결제|승인|신용|체크|카드|간편결제|페이|출금|사용|누적|포인트|잔액)/g, " ")
    .replace(/[0-9*#()~:,-]+/g, " ")
    .replace(/\s+/g, " ").trim();
  const tokens = rest.split(" ").filter((t) => t.length >= 2 && !/^(신한|삼성|국민|현대|롯데|하나|농협|BC|우리|카카오|토스|네이버)$/i.test(t));
  let merchant = tokens.slice(0, 3).join(" ").trim().slice(0, 30) || "카드 결제";
  const category = classifyExpenseCategory(raw);
  return { id: uid("nx"), key: `${amount}|${merchant}|${String(at).slice(0, 13)}`, amount, merchant, category, text: raw.slice(0, 160), at };
}
function addReceiptFromText(parsed) {
  if (!parsed || !(parsed.amount > 0)) return null;
  const r = { id: uid("rc"), at: parsed.at || Date.now(), category: RECEIPT_CATS.includes(parsed.category) ? parsed.category : "기타", amount: parsed.amount, memo: String(parsed.merchant || "").slice(0, 40), thumb: "", byName: S.profile?.name || "나" };
  S.receipts.unshift(r);
  S.receipts = S.receipts.slice(0, 120);
  saveExtras();
  return r;
}
function onNativeNotifications(list) {
  if (!Array.isArray(list)) list = [list];
  let added = 0, cand = 0;
  for (const n of list) {
    const p = parseDeliveryNotification(n);
    if (p) {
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
      continue;
    }
    // 배달 알림이 아니면 카드·페이 결제 알림 후보로 추출 (자동 등록하지 않고 라이더가 [경비 등록]/[제외] 선택)
    const ex = parseCardExpenseText(`${n.title || ""} ${n.text || ""}`, +n.at || Date.now());
    if (ex && !S.expenseCandidates.some((x) => x.key === ex.key)) {
      S.expenseCandidates.unshift(ex);
      S.expenseCandidates = S.expenseCandidates.slice(0, 30);
      cand += 1;
    }
  }
  if (added) {
    saveLedger();
    toast(`📲 알림 운행 장부: 배달 ${added}건을 기록했어요`, "ok");
    renderLedger(); renderHub(); updateOverlayStats();
  }
  if (cand) {
    saveExtras();
    toast(`카드 결제 알림 ${cand}건 — 영수증 경비함에서 경비만 골라 등록하세요`, "ok");
    renderReceiptSheetIfOpen();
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
function hideIntroSplash() { const sp = $("#intro-splash"); if (sp && !sp.classList.contains("out")) { sp.classList.add("out"); setTimeout(() => sp.classList.add("hidden"), 420); } }
function init() {
  applyTheme(loadJSON(LS.settings, {})?.theme || "dark");
  setTimeout(hideIntroSplash, 1150);
  ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, hideIntroSplash, { once: true, passive: true }));
  S.profile = loadProfile();
  if (!S.profile) { showOnboarding(); return; }
  startApp();
}

function applyTheme(theme) {
  const t = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t === "dark" ? "#0A0C10" : "#F5F3EC");
  try { if (mapView && mapView.syncTileTheme) mapView.syncTileTheme(); } catch (e) { /* ignore */ }
}

/* v4.0.2: 온보딩 바이크 — 제조사 칩 → 모델 칩 선택 (+ 직접 입력) */
const BIKE_CATALOG = [
  { key: "honda", name: "혼다", models: [
    { name: "PCX 125" }, { name: "PCX 160" }, { name: "ADV 160" }, { name: "SCR110α" }, { name: "슈퍼커브 110" }, { name: "벤리 110" }, { name: "포르자 350" }, { name: "디오 110" },
  ] },
  { key: "yamaha", name: "야마하", models: [
    { name: "NMAX 125" }, { name: "NMAX 155" }, { name: "XMAX 300" }, { name: "트리시티 125" }, { name: "트리시티 155" }, { name: "기어 125" },
  ] },
  { key: "suzuki", name: "스즈키", models: [
    { name: "어드레스 125" }, { name: "버그만 125" }, { name: "버그만 스트리트 125EX" }, { name: "스위시 125" }, { name: "아베니스 125" },
  ] },
  { key: "dna", name: "디앤에이(대림)", models: [
    { name: "UHR 125" }, { name: "VF100P" }, { name: "씨티베스트 115" }, { name: "재피/Q2" },
    { name: "EM-1S", tag: "전기·D-Station", ev: "dstation" }, { name: "ED-1", tag: "전기·D-Station", ev: "dstation" }, { name: "eCITI", tag: "전기", ev: true },
  ] },
  { key: "sym", name: "SYM·킴코·KR", models: [
    { name: "SYM 조이맥스Z" }, { name: "SYM 제트14" }, { name: "킴코 다운타운" }, { name: "KR 티니" }, { name: "KR DD110" },
  ] },
  { key: "ev", name: "전기스쿠터", models: [
    { name: "대동 GS100", tag: "쿠루 G.Station", ev: "gstation" },
    { name: "젠트로피 Z1", tag: "쿠루 O.Station", ev: "ostation" },
    { name: "에임스 나누 레오", tag: "나누", ev: "nanu" },
    { name: "에임스 나누 S2", tag: "나누", ev: "nanu" },
    { name: "고고로2 유틸리티", tag: "닷스테이션 고고로", ev: "gogoro" },
    { name: "비바믹스", tag: "닷스테이션 고고로", ev: "gogoro" },
    { name: "일반 충전식 전기스쿠터", tag: "충전식", ev: true },
  ] },
];
function initOnboardingBikePicker() {
  const makersEl = $("#onb-makers"), modelsEl = $("#onb-models"), input = $("#onb-bike"), hint = $("#onb-bike-hint");
  if (!makersEl || !modelsEl || !input || makersEl.dataset.bound) return;
  makersEl.dataset.bound = "1";
  let cur = null;
  const clearEv = () => { S._onbEv = null; if (hint) { hint.classList.add("hidden"); hint.textContent = ""; } };
  makersEl.innerHTML = BIKE_CATALOG.map((mk) => `<button class="bp-chip" type="button" data-maker="${mk.key}">${esc(mk.name)}</button>`).join("");
  makersEl.querySelectorAll(".bp-chip").forEach((b) => b.addEventListener("click", () => {
    cur = BIKE_CATALOG.find((x) => x.key === b.dataset.maker);
    makersEl.querySelectorAll(".bp-chip").forEach((x) => x.classList.toggle("on", x === b));
    modelsEl.innerHTML = cur.models.map((m) => `<button class="bp-chip" type="button" data-model="${esc(m.name)}">${esc(m.name)}${m.tag ? `<small>${esc(m.tag)}</small>` : ""}</button>`).join("");
    modelsEl.classList.remove("hidden");
    modelsEl.querySelectorAll(".bp-chip").forEach((mb) => mb.addEventListener("click", () => {
      const m = cur.models.find((x) => x.name === mb.dataset.model);
      if (!m) return;
      input.value = m.name;
      modelsEl.querySelectorAll(".bp-chip").forEach((x) => x.classList.toggle("on", x === mb));
      if (m.ev) {
        S._onbEv = { vehicleType: "ev", bssSpec: m.ev === true ? null : m.ev };
        if (hint) {
          const sp = m.ev === true ? null : BSS_SPEC[m.ev];
          hint.textContent = sp ? `⚡ 전기스쿠터 · ${sp.name} 자동 설정` : "⚡ 전기스쿠터로 자동 설정";
          hint.classList.remove("hidden");
        }
      } else clearEv();
    }));
  }));
  input.addEventListener("input", () => {
    modelsEl.querySelectorAll(".bp-chip.on").forEach((x) => x.classList.remove("on"));
    clearEv();
  });
}

function showOnboarding() {
  $("#onboarding").classList.remove("hidden");
  const btn = $("#btn-onb-start");
  if (btn.dataset.bound) return;
  btn.dataset.bound = "1";
  initOnboardingBikePicker();
  // v4.0.4: 온보딩 프로필 사진(선택) — 128×128 JPEG 경량 압축
  // v4.0.4 원터치 UX: 1초 추천 닉네임 (타이핑 없이 바로 시작)
  const onbNickBtn = $("#onb-nick-random");
  if (onbNickBtn) onbNickBtn.addEventListener("click", () => {
    const areas = ["송파", "강남", "오금", "문정", "가락", "잠실", "위례", "성남"];
    const kinds = ["번개", "라이더", "바람", "질주", "바이크", "골드", "스피드", "미소"];
    const a = areas[Math.floor(Math.random() * areas.length)];
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    const n = 10 + Math.floor(Math.random() * 89);
    const inp = $("#onb-name");
    if (inp) { inp.value = `${a}${k}${n}`; inp.dispatchEvent(new Event("input", { bubbles: true })); }
    toast(`닉네임 추천: ${a}${k}${n} — 그대로 시작해도 돼요`, "ok");
  });

  const onbPhotoIn = $("#onb-photo-input");
  const onbAvatar = $("#onb-avatar");
  const renderOnbAvatar = () => {
    if (!onbAvatar) return;
    const name = ($("#onb-name")?.value || "").trim();
    const photo = S._onbPhoto || "";
    onbAvatar.style.background = photo ? `#0F1114 url('${photo}') center/cover no-repeat` : "linear-gradient(135deg, #C99A1E, #F5B82E)";
    onbAvatar.innerHTML = photo ? "" : esc(name ? initialOf(name) : "?");
    const clr = $("#onb-photo-clear"); if (clr) clr.classList.toggle("hidden", !photo);
  };
  if (onbPhotoIn) onbPhotoIn.addEventListener("change", async () => {
    const f = onbPhotoIn.files && onbPhotoIn.files[0];
    if (!f) return;
    try { S._onbPhoto = await compressAvatarFile(f); renderOnbAvatar(); toast("📷 프로필 사진 준비 완료 (128×128 경량)", "ok"); }
    catch (e) { toast(e.message || "사진을 열지 못했어요", "err"); }
  });
  const onbClear = $("#onb-photo-clear");
  if (onbClear) onbClear.addEventListener("click", () => { S._onbPhoto = ""; if (onbPhotoIn) onbPhotoIn.value = ""; renderOnbAvatar(); });
  const onbNameIn = $("#onb-name");
  if (onbNameIn) onbNameIn.addEventListener("input", renderOnbAvatar);
  renderOnbAvatar();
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
    S.profile = { id: uid("rider"), name: name.slice(0, 12), bike: bike.slice(0, 20), photo: S._onbPhoto || "" };
    saveJSON(LS.profile, S.profile);
    // v4.0.2: 전기스쿠터 모델 선택 시 차종·공유 배터리 규격 자동 설정
    if (S._onbEv && S._onbEv.vehicleType === "ev") {
      const cur = loadJSON(LS.settings, {}) || {};
      cur.vehicleType = "ev";
      if (S._onbEv.bssSpec) cur.bssSpec = S._onbEv.bssSpec;
      saveJSON(LS.settings, cur);
    }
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
  S.settings = { driveMode: "sim", autoPlay: true, showCameras: true, theme: "dark", bizCutoff: 6, cameraSound: true, uiSound: true, overlayOn: false, overlayAuto: true, vehicleType: "ice", bssSpec: "gstation", goalAmount: 150000, opinetKey: DEFAULT_OPINET_KEY, aiNoiseCancel: true, ...loadJSON(LS.settings, {}) };
  if (S.settings.overlayAuto === undefined) S.settings.overlayAuto = true; // v4.0.5: 운행 시작/종료 연동 플로팅 자동 표시 기본 ON
  delete S.settings.cameraFrontAlert; // v4.0.3: 전면/후면 구분 설정 제거 — 모든 고정식 안내를 안전운행 구간 안내로 통일
  if (S.settings.aiNoiseCancel === undefined) S.settings.aiNoiseCancel = true;
  setAiNoiseCancel(S.settings.aiNoiseCancel !== false); // v4.0.4: AI 노이즈 캔슬링 토글 반영
  S.placeFilter = vehicleType() === "ev" ? "bss" : "fuel";
  try { S.restRadius = localStorage.getItem(LS.restRadius) || "1km"; } catch (e) { S.restRadius = "1km"; }
  applyTheme(S.settings.theme);
  S.voiceVols = loadJSON("rider_voice_vols_v1", {}) || {};
  S.days = loadJSON(LS.days, {}) || {};
  S.bike = loadBike();
  S.evidence = loadJSON(LS.evidence, []) || [];
  S.tipVotes = loadJSON(LS.tipVotes, {}) || {};
  readInviteParams(); // v4.0.4: ?invite=&room= 초대 링크 파라미터 보관
  S.autoSeen = new Set(loadJSON(LS.autoSeen, []) || []);
  S.weather = loadJSON(LS.weather, null);
  S.today = loadToday();
  S.ledger = loadLedger();
  S.demoActorId = localStorage.getItem(LS.actor) || null;
  S.driving = localStorage.getItem(LS.driving) === "1";
  S.geofences = loadGeofences();
  S.mileage = loadMileage();
  loadPlaces();
  loadExtras();
  pruneHazards(Date.now(), false);
  S.geoInside = loadGeoInside();
  S.alerts = loadJSON("rider_alerts_v2", []) || [];
  S.state = { restrooms: S.backend?.restrooms || [], cameras: SAMPLE_CAMERAS, members: [] };
  $("#onboarding").classList.add("hidden");

  // v4.0.4 보안: 화장실 DB(암호화 시드·로컬 암호 저장소) 초기화 — 백엔드 생성 전에 복호화 준비
  try { await ensureRestroomStore(); } catch (e) { /* ignore */ }
  try { initSpeaker(); } catch (e) { /* ignore */ }
  S.backend = await detectBackend(S.profile);
  S.mode = S.backend.mode;
  S.hasChat = typeof S.backend.sendChat === "function";
  // v4.0.5: 전국 공용 화장실 DB(암호화 시드 + 전국 공용 채널) — 방 입장 여부와 무관하게 즉시 반영
  if (Array.isArray(S.backend.restrooms)) { S.state = { ...(S.state || {}), restrooms: S.backend.restrooms.slice() }; }
  try { S.backend.syncGlobalRestrooms?.(); } catch (e) { /* ignore */ }

  const savedRoom = loadJSON(LS.room, null);
  if (S.mode === "demo") {
    S.room = savedRoom && savedRoom.code ? savedRoom : { ...DEMO_ROOM };
    saveJSON(LS.room, S.room);
  } else {
    S.room = savedRoom && savedRoom.code ? savedRoom : null;
  }

  mapView.init("map");
  initCallEngine();
  initMusicStation(); // v4.0.4: 라이더 뮤직 스테이션 (유튜브 같이 듣기)
  try { prefetchMeteredTurn(); } catch (e) { /* ignore */ } // v4.0.4: Metered TURN 키가 있으면 미리 자격증명 확보
  bindStatic();
  bindBackendEvents();
  registerServiceWorker();
  renderAll();
  renderTips();
  startTimers();
  autoShowDefaultPlaces(); // v4.0.3: 지도 열면 차종에 맞는 주유소 가격/BSS 스테이션 핀을 기본 표시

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
  if (S.driving) { try { safeNative("setDrivingState", true); } catch (e) { /* ignore */ } } // v4.0.5: 앱 재시작 후에도 운행 중이면 플로팅 상시 유지
  // v4.0.5: 운행 중이면 플로팅 위젯 자동 ON (운행 시작/종료와 연동 · 설정 overlayAuto 기본 ON)
  if (S.driving && overlayAutoOn() && S.native) { try { if (safeNative("hasOverlayPermission")) { safeNative("startOverlay"); S.settings.overlayOn = true; } } catch (e) { /* ignore */ } }
  updateOverlayStats();
  bindDeviceMotion();
  setTimeout(() => { if (!S.weather || Date.now() - (S.weather.fetchedAt || 0) > 10 * 60000) checkWeather(false).catch(() => {}); }, 3500);

  // 초대 링크(?join=CODE) 처리
  try {
    const joinCode = new URLSearchParams(location.search).get("join");
    if (joinCode) await doJoinRoom(joinCode, { silent: false });
  } catch (e) { /* ignore */ }
  // v4.0.4: 초대 링크(?invite=<id>&room=<code>) → 온보딩 직후 자동으로 그 무전방(친구)에 입장
  try { await maybeAutoJoinInvite(); } catch (e) { /* ignore */ }
  try { renderLiveBadge(); } catch (e) { /* ignore */ }

  S.permDisclosed = !!(loadJSON("rider_perm_disclosed_v1", null)?.at);
  maybeShowPermGate(); // v4.0.3: Android 필수 시스템 권한 게이트 (미허용 시 제한 모드 · 기본 지도/설정은 열람 가능)
  S.ready = true;
  document.documentElement.dataset.ready = "1";
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    // v4.0.6: SW 스크립트의 HTTP 캐시를 무력화(updateViaCache:"none") + 즉시 update() → 구버전 캐시 잔존 차단
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
      .then((reg) => { try { reg.update(); } catch (e) { /* ignore */ } })
      .catch(() => {});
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
  b.on("music", (p) => handleMusicSignal(p)); // v4.0.4: 유튜브 같이 듣기 동기화 신호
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
    photo: S.profile.photo || "", // v4.0.4: 프로필 사진(128×128 JPEG dataURL)
    photoRev: photoRevOf(S.profile.photo || ""),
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
  tickSteps(now);
  if (S.screen === "drive" && S.driveTab === "drive" && S.tickCount % 2 === 0) { const se = $("#d-steps"); if (se) se.textContent = fmtInt(todayStepCount()); }
  // v4.0.3: 운행 중에는 정지(0km/h)·장시간 무동작이어도 GPS 감시·위치 공유·안전운행 구간 안내를 스스로 끄지 않는다.
  //  운행 종료는 오직 사용자가 ‘운행 종료’를 1.5초 꼭 눌러 확인했을 때(setDriving(false))만 일어난다.
  if (S.driving) {
    if (S.geoWatchId == null) ensureGeoWatch(true);
    if (S.myPos) checkCameraAlert(S.myPos.lat, S.myPos.lng, S.myPos.speed || 0);
  }
  if (S.tickCount % 10 === 0) { pruneHazards(now); }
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
  if (on && permLocked()) { toast("운행·위치 공유는 필수 권한을 허용해야 시작할 수 있어요", "err"); openPermGate(); if (S.native) S.permGateActive = true; return; }
  on = !!on;
  if (S.driving === on) return;
  S.driving = on;
  try { localStorage.setItem(LS.driving, on ? "1" : "0"); } catch (e) { /* ignore */ }
  try { safeNative("setDrivingState", on); } catch (e) { /* ignore */ } // v4.0.5: 네이티브 운행 상태(플로팅 상시 유지 기준)
  updateMyMotion(); // v4.0.2: 운행 스위치 ON → 즉시 '주행 중(riding)', OFF → '오프라인'
  if (on) {
    ensureGeoWatch(false);
    requestNotifyPermission();
    safeNative("startRideService"); // v4.0.1: 화면 꺼짐·배치움에도 GPS·위치공유·카메라 안내 유지 (자동 종료 없음)
    if (S.native && typeof S.native.startSensor === "function") { try { S.native.startSensor(); } catch (e) { /* ignore */ } }
    toast("🟢 운행 시작 — 같은 방 친구들에게 내 위치가 자동으로 공유돼요", "ok");
    vibrate([40, 40, 40]);
    sfx("online"); // v4.0.5: 롤스로이스급 움직이는 시동 웰컴 차임 (C4–G4–B4–D5 + 0.8s 리버브)
    autoOverlayForDriving(true); // v4.0.5: 운행 시작 → 플로팅 위젯 자동 ON
    autoNotiLedgerForDriving();  // v4.0.5: 알림 접근 권한이 있으면 배달앱 금액 자동 인식(운행 장부 자동 기록) 자동 ON
    checkShiftWeatherGear(); // v4.0.3: 운행 시작 순간 오늘 영업일 비·눈 예보 있으면 우비·방수 장비 알림 + 음성 안내
  } else {
    if (!(S.trip.active && S.trip.mode === "gps")) stopGeoWatch();
    S.myPos = null;
    S._stopSince = null; S._stopLogged = false;
    onMyPosChanged(true);
    safeNative("stopRideService"); // 사용자가 ‘운행 종료’를 직접 확인했을 때만 서비스 해제
    if (S.native && typeof S.native.stopSensor === "function") { try { S.native.stopSensor(); } catch (e) { /* ignore */ } }
    updateMyMotion();
    sfx("offline"); // v4.0.5: 안정감 있게 내려앉는 하강 2음 차임
    autoOverlayForDriving(false); // v4.0.5: 운행 종료 → 플로팅 위젯 자동 OFF
    toast("운행 종료 — 위치 전송을 멈추고 친구 지도에서 내 마커를 숨겼어요");
  }
  renderHeader();
  renderMapOverlays();
  renderMapFabs();
  renderHeaderBadges();
  pushPresenceNow();
  // v4.0.4: 운행 시작/종료 직후 핀 배지·멤버 상태를 즉시 반영 (다음 폴링 지연 제거)
  setTimeout(() => { refreshState(); }, 120);
  setTimeout(() => { refreshState(); }, 420);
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
  if (permLocked()) { toast("필수 권한을 허용해야 운행 기록을 시작할 수 있어요", "err"); openPermGate(); if (S.native) S.permGateActive = true; return; }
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
/* ════════════════════════ v4.0.3: 안전운행 구간 안내 — 제한속도·어린이보호구역·무인단속 주의 구간을 미리 알려주는 안전 안내 ════════════════════════ */
const SAFETY_ZONE_PHRASE = "전방에 안전운행 주의 구간입니다. 속도를 줄이세요.";
function cameraAlertPhrase() { return SAFETY_ZONE_PHRASE; }

/* v4.0.5: 롤스로이스급 시그니처 사운드(sound.js) — 전자 비프음 제거
 *  · ignition/online: Fmaj9 계열 웰컴 차임 · offline: 하강 2음 · tab/tick: 기계식 스위치 클릭
 *  · double/chime2/report/poke: 따뜻한 2음 · sos/safety: 귀를 찌르지 않는 품격 있는 알림 */
function sfxEnabled() { return S.settings.uiSound !== false; }
function sfx(kind = "tick") {
  if (!sfxEnabled()) return false;
  return soundPlay(kind);
}
window.__riderSfx = sfx;
window.__riderSound = { play: (k) => soundPlay(k), state: () => soundState() };
function playCalmChime(kind = "camera") {
  // 안전운행 구간 안내 — 차분한 3음(A4 → G4 → E4), 넉넉한 리버브 테일
  try { soundPlay("safety"); } catch (e) { /* ignore */ }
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
    el.classList.remove("camera", "on"); void el.offsetWidth;
    el.classList.add(kind, "on");
    clearTimeout(S.alertFlashTimer);
    S.alertFlashTimer = setTimeout(() => { el.classList.remove("on", "camera"); S.alertFlashUntil = 0; }, 4000);
  }
  safeNative("flashOverlay", kind);
}

function checkCameraAlert(lat, lng, speedKmh) {
  const allCams = S.state?.cameras || SAMPLE_CAMERAS;
  const hit = nearestCamera(lat, lng, allCams);
  const prev = S.camAlert;
  S.camAlert = hit ? { ...hit, speed: speedKmh || 0 } : null;
  if (hit && (!prev || prev.cam.id !== hit.cam.id)) {
    const dist = Math.round(hit.distKm * 1000);
    toast(`🛡️ 전방 ${dist}m 안전운행 주의 구간 — 제한 ${hit.cam.limit}km/h`);
    vibrate([70, 45, 70]);
    flashAlert("camera");
    if (S.settings.cameraSound !== false) {
      playCalmChime("camera");
      announce(SAFETY_ZONE_PHRASE);
    }
  }
}

/* ════════════════════════ 라이더 제보 포인트 — 주유·BSS·돌발·정비 후기 제보 보상 ════════════════════════ */
function loadMileage() {
  const m = loadJSON(LS.mileage, null);
  return { points: Math.max(0, +(m?.points || 0)), history: Array.isArray(m?.history) ? m.history.slice(0, 200) : [] };
}
function saveMileage() { try { saveJSON(LS.mileage, S.mileage); } catch (e) { /* ignore */ } }
function awardMileage(delta, reason, extra = {}) {
  const d = Math.round(+delta || 0);
  if (!d) return 0;
  S.mileage.points = Math.max(0, (S.mileage.points || 0) + d);
  S.mileage.history.unshift({ id: uid("mp"), at: Date.now(), delta: d, reason, ...extra });
  S.mileage.history = S.mileage.history.slice(0, 100);
  saveMileage();
  return S.mileage.points;
}
/* 제보(주유·BSS·돌발·정비 후기) 공통 갱신 */
function refreshReportUi() {
  if (S.screen === "map") renderMapOverlays();
  if (S.screen === "hub") renderHub();
  if (S.room) updateOverlayStats();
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
    list.push({ id: (st.source === "opinet" ? "opi_" : "osm_") + key, key, kind: "fuel", name: st.name || "주유소", brand: st.brand || "", addr: st.addr || "", lat: st.lat, lng: st.lng, source: st.source || "osm", price: bestPrice?.price || null, priceAt: bestPrice?.at || null, priceBy: bestPrice?.byName || "", distKm: haversineKm(a.lat, a.lng, st.lat, st.lng) });
  }
  for (const [key, r] of Object.entries(S.fuelReports)) {
    if (seen.has(key)) continue;
    list.push({ id: "rep_" + key, key, kind: "fuel", name: r.name || "라이더 제보 주유소", brand: "", addr: r.addr || "", lat: r.lat, lng: r.lng, source: "rider", price: r.price, priceAt: r.at, priceBy: r.byName || "", distKm: haversineKm(a.lat, a.lng, r.lat, r.lng) });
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
    list.push({ ...x, addr: x.addr || "", kind: "bss", source: "rider", distKm: haversineKm(a.lat, a.lng, x.lat, x.lng) });
  }
  for (const x of list) { const stt = bssStatusOf(x); if (stt) { x.status = stt.status; x.statusAt = stt.at; x.statusByName = stt.byName; x.statusBy = stt.byId; } }
  return list.sort((x, y) => x.distKm - y.distKm);
}
function placeMarkersForMap() {
  if (vehicleType() === "ev") {
    return nearbyBssStations().filter((x) => x.distKm <= 4).slice(0, 15).map((x) => ({
      id: x.id, kind: "bss", name: x.name, lat: x.lat, lng: x.lng, badge: bssStatusBadge(x), status: x.status || "", at: x.statusAt || x.at, source: x.source,
    }));
  }
  // 주변 핵심 주유소 — 가까운 순 15곳. 휘발유 가격이 있으면 지도 뱃지에 바로 가격(⛽ 1,789원) 표시
  return nearbyFuelStations().slice(0, 15).map((x) => ({
    id: x.id, kind: "fuel", name: x.name, lat: x.lat, lng: x.lng, price: x.price || null, badge: x.price ? `${fmtInt(x.price)}원` : "", at: x.priceAt, source: x.source,
  }));
}
function bssStatusBadge(st) {
  const meta = st && st.status ? BSS_STATUS_MAP[st.status] : null;
  return meta ? `${meta.emoji} ${meta.label}` : currentBssSpec().name;
}
/* 클릭한 주유소·배터리 스테이션 상세 — 주소·거리·길찾기 */
function openPlaceDetail(placeId) {
  const p = nearbyFuelStations().find((x) => x.id === placeId) || nearbyBssStations().find((x) => x.id === placeId);
  if (!p) { openPlaceSheet(); return; }
  const isBss = p.source === "kooroo" || "spec" in p;
  const addr = String(p.addr || "").trim();
  const distTxt = fmtDistM(p.distKm || 0);
  const priceHtml = isBss
    ? `<div class="pd-line"><span>상태</span><b>${esc(bssStatusBadge(p))}</b></div>`
    : `<div class="pd-line"><span>휘발유</span><b>${p.price ? `${fmtInt(p.price)}원/L` : "가격 정보 없음"}</b></div>${p.price ? `<div class="hint" style="margin-top:2px">${esc(p.priceBy || (p.source === "opinet" ? "오피넷 실시간" : p.source === "rider" ? "라이더 제보" : "지도 위치"))} · ${fmtAgo(p.priceAt)}</div>` : ""}`;
  openSheet({
    title: `${isBss ? "🔋" : "⛽"} ${p.name}`,
    desc: `${distTxt} · ${isBss ? currentBssSpec().name : "주유소"}`,
    body: `<div class="card tight flat">
        <div class="pd-line"><span>주소</span><b>${addr ? esc(addr) : "주소 정보 없음"}</b></div>
        <div class="pd-line"><span>거리</span><b>${distTxt}</b></div>
        ${priceHtml}
        <div class="btn-row" style="margin-top:10px">
          <a class="btn btn-primary btn-sm" href="${esc(kakaoMapLink(p.lat, p.lng, p.name))}" target="_blank" rel="noopener">카카오 길찾기</a>
          <a class="btn btn-ghost btn-sm" href="${esc(naverMapLink(p.lat, p.lng, p.name))}" target="_blank" rel="noopener">네이버지도</a>
          ${isBss ? "" : `<button class="btn btn-ghost btn-sm" type="button" data-action="fuel-to-expense" data-key="${esc(p.key || "")}" data-name="${esc(p.name)}">⛽ 주유비 기록</button>`}
        </div>
        <button class="btn btn-ghost btn-sm btn-block" type="button" id="pd-list" style="margin-top:8px">${isBss ? "주변 배터리 스테이션 목록" : "주변 주유소 가격 목록"} 보기</button>
      </div>`,
    onMount(el, close) {
      const b = el.querySelector("#pd-list"); if (b) b.addEventListener("click", () => { close(); setTimeout(openPlaceSheet, 60); });
    },
  });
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
  throw new Error("실시간 가격을 불러오지 못했어요");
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
    S.placeError = `새로고침은 1분에 한 번 가능해요 — ${Math.ceil((OPINET_REFRESH_COOLDOWN - (now - entry.at)) / 1000)}초 뒤 다시 시도`;
    return entry.stations;
  }
  if (opinetQuotaLeft() <= 0) {
    S.opinetCacheHit = true;
    S.placeError = "오늘 실시간 조회 한도를 다 썼어요 — 라이더 제보가로 안내해요";
    return entry ? entry.stations : [];
  }
  S.opinetCacheHit = false;
  S.opinet.calls = (+S.opinet.calls || 0) + 1; S.opinet.day = todayKey(); savePlaces();
  const url = `https://www.opinet.co.kr/api/aroundAll.do?code=${encodeURIComponent(key)}&x=${kx}&y=${ky}&radius=1500&sort=1&prodcd=B027&out=json`;
  const j = await opinetHttpGet(url);
  const oil = Array.isArray(j?.RESULT?.OIL) ? j.RESULT.OIL : [];
  const stations = oil.map((o) => {
    const w = KATEC.toWgs84(+(o.GIS_X_COOR || o.GIS_X_COORDINATE), +(o.GIS_Y_COOR || o.GIS_Y_COORDINATE));
    return { id: String(o.UNI_ID || uid("opi")), name: o.OS_NM || "주유소", brand: o.POLL_DIV_CD || "", addr: o.NEW_ADR || o.VAN_ADR || o.ADDR || "", lat: +w.lat.toFixed(6), lng: +w.lng.toFixed(6), price: +o.PRICE || null, distM: +o.DISTANCE || null, priceAt: now, source: "opinet", osm: false };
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
      S.placeError = `실시간 가격을 불러오지 못했어요 — ${e.message || "오류"}`;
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
      const addr = tags["addr:full"] || [tags["addr:province"], tags["addr:city"], tags["addr:district"], tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
      out.push({ id: String(el.id), name, brand: tags.brand || tags.operator || "", addr, lat, lng, osm: true });
    }
    S.osmStations = out;
    S.placeLoadedAt = Date.now();
    savePlaces();
  } catch (e) {
    S.placeError = (S.placeError ? S.placeError + " / " : "") + `주유소 위치를 불러오지 못했어요 — ${e.name === "AbortError" ? "응답 시간 초과" : (e.message || "네트워크 오류")}`;
  } finally {
    clearTimeout(timer);
    S.placeLoading = false;
  }
  return S.osmStations;
}
/* v4.0.3: 주유소 가격/BSS 스테이션 핀은 지도 열 때부터 기본 표시. 이 버튼은 '가격 목록' 시트를 연다 */
async function toggleMapPlaces() {
  const want = vehicleType() === "ev" ? "bss" : "fuel";
  S.placeFilter = want;
  if (vehicleType() === "ice") await loadNearbyFuelStations(false);
  renderMapOverlays();
  openPlaceSheet();
}
/* 지도 첫 화면부터 차종에 맞는 주유소(휘발유 가격)/BSS 스테이션 핀을 기본 표시 */
function autoShowDefaultPlaces() {
  S.placeFilter = vehicleType() === "ev" ? "bss" : "fuel";
  renderMapOverlays();
  if (vehicleType() === "ice") {
    loadNearbyFuelStations(false).then(() => {
      if (S.screen === "map") renderMapOverlays();
      if (placeSheetOpenNow()) renderPlaceSheet();
    }).catch(() => {});
  }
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
  refreshReportUi();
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
  refreshReportUi();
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
  refreshReportUi();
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
  refreshReportUi();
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
    desc: "",
    body: `
      <div class="seg" id="veh-seg">
        <button type="button" class="${vehicleType() === "ice" ? "on" : ""}" data-veh="ice">🏍️ 내연기관 (휘발유)</button>
        <button type="button" class="${vehicleType() === "ev" ? "on" : ""}" data-veh="ev">⚡ 전기스쿠터 (공유 배터리)</button>
      </div>
      <div id="veh-ev-box" class="${vehicleType() === "ev" ? "" : "hidden"}" style="margin-top:10px">
        <div class="hint" style="margin-bottom:8px">공유 배터리 규격은 서로 호환되지 않아요.</div>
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
        S.placeFilter = veh === "ev" ? "bss" : "fuel";
        saveJSON(LS.settings, S.settings);
        close(); renderAll();
        if (veh === "ice") loadNearbyFuelStations(false).then(() => { if (S.screen === "map") renderMapOverlays(); if (placeSheetOpenNow()) renderPlaceSheet(); }).catch(() => {});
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
    desc: ev ? "내 주변 공유 배터리 스테이션" : "내 주변 주유소와 휘발유 가격",
    body: `<div id="place-sheet-host"></div>`,
    onMount() { /* 아래에서 채움 */ },
  });
  renderPlaceSheet();
  if (!ev && !S.osmStations.length) {
    await loadNearbyFuelStations(true);
    renderPlaceSheet();
    if (S.screen === "map") renderMapOverlays();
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
        <div class="pl-main"><b>${esc(s.name)}</b><small>${fmtDistM(s.distKm)} · ${s.source === "opinet" ? "오피넷 실시간" : s.source === "osm" ? "지도 위치" : "라이더 제보"}</small>${priceTxt}</div>
        <div class="pl-btns">
          <button class="btn btn-primary btn-sm" type="button" data-action="fuel-to-expense" data-key="${esc(s.key)}" data-name="${esc(s.name)}">⛽ 주유비 기록</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="fuel-report-open" data-key="${esc(s.key)}" data-name="${esc(s.name)}" data-lat="${s.lat}" data-lng="${s.lng}">가격 제보 (+${FUEL_REPORT_MILEAGE}P)</button>
        </div>
      </div>`;
    }).join("");
    const opKey = opinetKey();
    const quotaLine = opKey
      ? `오피넷 실시간${avg ? ` · 전국 평균 ${fmtInt(avg.price)}원/L` : ""}`
      : "오피넷 API 키 미설정 — 라이더 제보가로 안내해요";
    return `<div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>⛽ 내 주변 주유소 (휘발유)</h3><span class="sub">${S.placeLoading ? "불러오는 중…" : `${list.length}곳`}</span></div>
      ${S.placeError ? `<div class="notice-strip warn"><span>⚠️</span><div>${esc(S.placeError)}</div></div>` : ""}
      <div class="place-list">${rows || `<div class="log-empty">${S.placeLoading ? "주유소 위치를 불러오는 중이에요…" : "주변 주유소 정보가 없어요."}</div>`}</div>
      <button class="btn btn-ghost btn-block btn-sm" type="button" id="place-refresh" style="margin-top:8px">🔄 새로고침</button>
      <div class="hint" id="opinet-status" style="margin-top:8px">${esc(quotaLine)} · 가격 제보 +${FUEL_REPORT_MILEAGE}P</div>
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
    ? `쿠루 공식 목록 <b>${KOOROO_META.total}곳</b> 중 내 주변 ${list.filter((x) => x.source === "kooroo").length}곳 · G.Station과 O.Station은 호환되지 않아요`
    : `${esc(sp.name)} · 라이더 제보 ${list.length}곳`;
  return `<div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>⚡ ${esc(sp.name)} <small style="color:var(--muted)">${esc(sp.spec)}</small></h3><span class="sub">${esc(sp.note)}</span></div>
      <div class="hint" style="margin-bottom:8px"><b>${esc(sp.brands)}</b><br>${intro}</div>
      <div class="place-list">${rows || `<div class="log-empty">주변에 ${esc(sp.name)} 스테이션이 없어요.</div>`}</div>
      ${list.length > shown.length ? `<div class="hint" style="margin-top:6px">가까운 ${shown.length}곳 · 주변 ${list.length}곳</div>` : ""}
      <button class="btn btn-primary btn-block" type="button" id="bss-report-open" style="margin-top:8px">🔋 현재 위치 스테이션 제보 (+${BSS_REPORT_MILEAGE}P)</button>
      <div class="btn-row" style="margin-top:8px">
        ${sp.appUrl ? `<a class="btn btn-ghost btn-sm" href="${sp.appUrl}" target="_blank" rel="noopener">공식 앱·사이트</a>` : ""}
        <a class="btn btn-ghost btn-sm" href="${mapSearchLink(sp.mapQuery, a.lat, a.lng)}" target="_blank" rel="noopener">카카오맵</a>
        <a class="btn btn-ghost btn-sm" href="${naverSearchLink(sp.mapQuery, a.lat, a.lng)}" target="_blank" rel="noopener">네이버지도로 찾기</a>
      </div>
      <div class="hint" style="margin-top:8px">현장 상태(🔋 완충 여유 / ⚠️ 배터리 부족)를 제보해 공유해요. <b>가짜 위치·가짜 잔량을 만들지 않아요</b></div>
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
    desc: "",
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
    desc: "",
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
  S.expenseCandidates = (loadJSON(LS.expenseCandidates, []) || []).filter((r) => r && r.id && r.amount > 0);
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
    saveJSON(LS.expenseCandidates, (S.expenseCandidates || []).slice(0, 30));
    saveJSON(LS.partnerInquiries, S.partnerInquiries.slice(0, 100));
    saveJSON(LS.bikeVotes, S.bikeVotes);
  } catch (e) { /* ignore */ }
}
function hazardMeta(kind) { return HAZARD_KIND[kind] || HAZARD_KIND.safety; }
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
  const h = { id: uid("hz"), kind: m.value, lat: la, lng: ln, note: String(note || "").slice(0, 60), at: now, expiresAt: now + HAZARD_TTL_MS, from: S.profile?.id, name: S.profile?.name || "라이더", status: "pending", verifiedBy: [], verifiedAt: null, quashed: false, events: [{ type: "create", by: S.profile?.id, name: S.profile?.name || "라이더", at: now }] };
  S.hazards.set(h.id, h);
  saveHazards();
  awardMileage(HAZARD_REPORT_MILEAGE, `현장 안전 제보 (${m.label})`, { lat: la, lng: ln });
  const ev = { t: "hazard", id: h.id, kind: h.kind, lat: h.lat, lng: h.lng, note: h.note, at: now, expiresAt: h.expiresAt, from: h.from, name: h.name, status: "pending", verifiedBy: [] };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`${m.emoji} ${m.label} 안전 제보 (+${HAZARD_REPORT_MILEAGE}P) · 다른 라이더 ${CROSS_VERIFY_NEED}명 교차인증 시 정식 인정 · 4시간 뒤 자동 소멸`, "ok");
  refreshReportUi();
  return { ok: true, hazard: h };
}
function handleHazardEvent(p) {
  if (!p || !p.id) return;
  if (p.t === "help") { handleHelpEvent(p); return; }
  const now = Date.now();
  const exp = Math.min(p.expiresAt || (p.at || now) + HAZARD_TTL_MS, now + HAZARD_TTL_MS);
  if (exp <= now) return;
  if (S.hazards.has(p.id)) return;
  const h = { id: p.id, kind: p.kind || "etc", lat: +p.lat, lng: +p.lng, note: p.note || "", at: p.at || now, expiresAt: exp, from: p.from, name: p.name || "라이더", status: p.status === "verified" ? "verified" : "pending", verifiedBy: Array.isArray(p.verifiedBy) ? p.verifiedBy.slice() : [], verifiedAt: p.verifiedAt || null, quashed: !!p.quashed, help: p.kind === "help" ? { reason: p.reason || "", phone: "" } : null };
  if (h.lat == null || h.lng == null) return;
  S.hazards.set(h.id, h);
  saveHazards();
  const m = hazardMeta(h.kind);
  if (p.from !== S.profile?.id) { toast(`${m.emoji} ${p.name || "라이더"}님: ${m.label}${h.note ? " — " + h.note : ""}${p.distText ? " · " + p.distText : ""}`); vibrate([50, 40, 50]); }
  refreshReportUi();
}
/* v4.0.3: 원터치 안전제보 — 내 위치에 25분 자동 만료되는 안전운행 주의구간 공유 (티맵·Waze식 합법 안전 정보, 단속 회피 표현 없음) */
const SAFETY_QUICK_TTL_MS = 25 * 60 * 1000;
const SAFETY_QUICK_MILEAGE = 3;
const SAFETY_QUICK_KINDS = [
  { id: "traffic", label: "교통안전 주의" },
  { id: "ice", label: "노면결빙·침수" },
  { id: "roadwork", label: "도로공사·장애물" },
  { id: "accident", label: "사고·정체" },
];
function reportSafetyQuick(subId = "traffic") {
  const k = SAFETY_QUICK_KINDS.find((x) => x.id === subId) || SAFETY_QUICK_KINDS[0];
  const la = S.myPos?.lat ?? S.gpsLast?.lat ?? null;
  const ln = S.myPos?.lng ?? S.gpsLast?.lng ?? null;
  if (la == null || ln == null) { toast("현재 위치가 필요해요 — 운행을 시작하면 GPS와 함께 공유돼요", "err"); return { ok: false, reason: "no-pos" }; }
  const now = Date.now();
  const h = { id: uid("hz"), kind: "safety", quick: true, subkind: k.id, lat: +la, lng: +ln, note: k.label, at: now, expiresAt: now + SAFETY_QUICK_TTL_MS, from: S.profile?.id, name: S.profile?.name || "라이더", status: "pending", verifiedBy: [], verifiedAt: null, quashed: false, events: [{ type: "create", by: S.profile?.id, name: S.profile?.name || "라이더", at: now }] };
  S.hazards.set(h.id, h);
  saveHazards();
  awardMileage(SAFETY_QUICK_MILEAGE, `안전제보 (${k.label})`, { lat: h.lat, lng: h.lng });
  const ev = { t: "hazard", id: h.id, kind: h.kind, lat: h.lat, lng: h.lng, note: h.note, at: now, expiresAt: h.expiresAt, from: h.from, name: h.name, quick: true, subkind: k.id, status: "pending", verifiedBy: [] };
  handleV3Event(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast(`안전제보: ${k.label} (+${SAFETY_QUICK_MILEAGE}P) · 25분 뒤 자동 소멸`, "ok");
  vibrate([30, 30, 60]);
  refreshReportUi();
  return { ok: true, hazard: h };
}
function openSafetyQuickSheet() {
  const pos = S.myPos || S.gpsLast;
  const posTxt = pos && pos.lat != null ? `내 위치 ${(+pos.lat).toFixed(4)}, ${(+pos.lng).toFixed(4)}` : "내 위치 확인 중 — 운행을 시작하면 GPS 기준";
  openSheet({
    title: "안전제보",
    desc: "내 위치에 25분간 안전운행 주의구간을 공유해요 · 한 번 누르면 바로 등록",
    body: `<div class="sq-pos">${esc(posTxt)} · 25분 자동 만료</div>
      <div class="sq-grid">${SAFETY_QUICK_KINDS.map((k) => `<button class="sq-btn" type="button" data-safety-quick="${k.id}" data-allow-touch="1"><span class="sq-dot" aria-hidden="true"></span><b>${esc(k.label)}</b></button>`).join("")}</div>
      <div class="hint" style="margin-top:10px">교통안전을 위한 안전운행 주의구간 공유입니다. +${SAFETY_QUICK_MILEAGE}P 적립 · 25분 뒤 자동 소멸 · 다른 라이더 ${CROSS_VERIFY_NEED}명 교차인증 시 정식 인정.<br>⚠️ ${FALSE_REPORT_NOTICE}</div>`,
    onMount(el, close) {
      el.querySelectorAll("[data-safety-quick]").forEach((b) => b.addEventListener("click", () => {
        const r = reportSafetyQuick(b.dataset.safetyQuick);
        if (r && r.ok) close();
      }));
    },
  });
}

/* ════════════════════════ v4.0.5: 안전 제보 교차인증 — 다른 라이더 10명 이상 확인 시 정식 인정 + 최초 제보자 박제 ════════════════════════
 *  · 지인 담합·허위 제보 적발 또는 다수 '아님' 신고 시 적립 혜택·인정 전액 환수 */
const HAZARD_VERIFY_MILEAGE = 3;   // 교차인증 참여 라이더
const HAZARD_VERIFIED_REWARD = 5;  // 내 안전 제보가 10인 교차인증으로 정식 인정됐을 때
const HAZARD_QUASH_NEED = CROSS_VERIFY_NEED; // 다수 '아님' 신고 기준
function hazardVerifyList(h) { return Array.isArray(h && h.verifiedBy) ? h.verifiedBy : []; }
function hazardVerifyCount(h) { return hazardVerifyList(h).filter((v) => v && v.id && v.id !== ((h && h.from) || "")).length; }
function isHazardVerified(h) { return !!(h && !h.quashed && (h.status === "verified" || hazardVerifyCount(h) >= CROSS_VERIFY_NEED)); }
function hazardVerifyBadge(h) {
  if (h.quashed) return `<span class="badge red">🚨 아니요 신고로 환수</span>`;
  if (isHazardVerified(h)) return `<span class="badge green">✓ 교차인증 (${CROSS_VERIFY_NEED}/${CROSS_VERIFY_NEED})</span>`;
  return `<span class="badge yellow">확인 대기 (${Math.min(hazardVerifyCount(h), CROSS_VERIFY_NEED)}/${CROSS_VERIFY_NEED})</span>`;
}
function applyHazardVerify(p) {
  if (!p || !p.id) return null;
  const h = S.hazards.get(p.id);
  if (!h) return null;
  if (p.from === h.from) return { ok: false, reason: "self" };
  h.verifiedBy = Array.isArray(h.verifiedBy) ? h.verifiedBy : [];
  if (h.verifiedBy.some((v) => v.id === p.from)) return { ok: false, reason: "already" };
  h.verifiedBy.push({ id: p.from, name: p.name || "라이더", at: p.at || Date.now() });
  h.events = Array.isArray(h.events) ? h.events : [];
  h.events.push({ type: "verify", by: p.from, name: p.name || "라이더", at: p.at || Date.now() });
  const cnt = hazardVerifyCount(h);
  const first = cnt >= CROSS_VERIFY_NEED && !h.status?.includes("verified");
  if (cnt >= CROSS_VERIFY_NEED) { h.status = "verified"; h.verifiedAt = p.at || Date.now(); }
  S.hazards.set(h.id, h); saveHazards();
  if (first && h.from === S.profile?.id) {
    awardMileage(HAZARD_VERIFIED_REWARD, `안전 제보 10인 교차인증 정식 인정 (${hazardMeta(h.kind).label})`);
    toast(`✓ ${p.name || "라이더"}님이 내 안전 제보를 인증했어요 — 10인 교차인증 완료, 정식 인정 (+${HAZARD_VERIFIED_REWARD}P)`, "ok");
  } else if (p.from !== S.profile?.id && h.from !== S.profile?.id) {
    toast(`✓ ${p.name || "라이더"}님이 안전 제보 교차인증 (${Math.min(cnt, CROSS_VERIFY_NEED)}/${CROSS_VERIFY_NEED})`);
  }
  refreshReportUi();
  return { ok: true, hazard: h, count: cnt, need: CROSS_VERIFY_NEED, verified: isHazardVerified(h) };
}
function verifyHazard(id) {
  const h = S.hazards.get(id);
  if (!h) { toast("제보를 찾을 수 없어요", "err"); return { ok: false }; }
  if (isHazardVerified(h)) { toast("이미 ✓ 10인 교차인증으로 정식 인정된 안전 제보예요"); return { ok: false, reason: "already" }; }
  if (h.quashed) { toast("'아니요' 신고로 환수된 제보예요", "err"); return { ok: false, reason: "quashed" }; }
  if (h.from === S.profile?.id) { toast(`내가 제보한 안전 정보는 다른 라이더 ${CROSS_VERIFY_NEED}명이 확인해야 인정돼요`, "err"); return { ok: false, reason: "self" }; }
  if (hazardVerifyList(h).some((v) => v.id === S.profile.id)) { toast("이미 교차인증에 참여한 제보예요"); return { ok: false, reason: "already-me" }; }
  const now = Date.now();
  const ev = { t: "hazardv", id: h.id, from: S.profile.id, name: S.profile.name || "라이더", at: now, verify: true, kind: h.kind, lat: h.lat, lng: h.lng, note: h.note || "", expiresAt: h.expiresAt };
  const res = applyHazardVerify(ev);
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  if (res && res.ok) {
    awardMileage(HAZARD_VERIFY_MILEAGE, `안전 제보 교차인증 참여 (${hazardMeta(h.kind).label})`);
    if (res.verified) toast(`✓ 10인 교차인증 완료 — 안전 제보가 정식 인정됐어요 (+${HAZARD_VERIFY_MILEAGE}P)`, "ok");
    else toast(`✓ 안전 제보 교차인증 참여 (${res.count}/${CROSS_VERIFY_NEED}) — ${CROSS_VERIFY_NEED}명 이상 확인 시 정식 인정 (+${HAZARD_VERIFY_MILEAGE}P)`, "ok");
  }
  if (S.screen === "map") renderMapOverlays();
  return res || { ok: true };
}
function reportHazardFalse(id) {
  const h = S.hazards.get(id);
  if (!h) return { ok: false };
  if (h.from === S.profile?.id) { toast("내가 제보한 정보는 스스로 신고할 수 없어요", "err"); return { ok: false }; }
  const now = Date.now();
  if (!Array.isArray(h.disputes)) h.disputes = [];
  if (!h.disputes.some((d) => d.id === S.profile.id)) h.disputes.push({ id: S.profile.id, name: S.profile.name || "라이더", at: now });
  const ev = { t: "hazardr", id: h.id, from: S.profile?.id, name: S.profile?.name || "라이더", at: now, report: true };
  if (h.disputes.length >= HAZARD_QUASH_NEED) { h.quashed = true; h.status = "quashed"; }
  S.hazards.set(h.id, h); saveHazards();
  try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast("🚨 허위·아님 신고 접수 — 다수 '아님' 신고 또는 지인 담합 적발 시 인정·적립 혜택이 전액 환수됩니다", "ok");
  refreshReportUi(); if (S.screen === "map") renderMapOverlays();
  return { ok: true };
}
function applyHazardReport(p) {
  if (!p || !p.id) return;
  const h = S.hazards.get(p.id);
  if (!h) return;
  if (p.from === h.from) return;
  if (!Array.isArray(h.disputes)) h.disputes = [];
  if (!h.disputes.some((d) => d.id === p.from)) h.disputes.push({ id: p.from, name: p.name || "라이더", at: p.at || Date.now() });
  if (h.disputes.length >= HAZARD_QUASH_NEED) { h.quashed = true; h.status = "quashed"; S.hazards.set(h.id, h); saveHazards(); toast(`🚨 다수 '아님' 신고로 ${p.name || "라이더"}님의 안전 제보가 환수됐어요`, "err"); }
  else { S.hazards.set(h.id, h); saveHazards(); }
  refreshReportUi();
}
function openHazardSheet(initialKind = "elevator") {
  S.hazardKind = HAZARD_KIND[initialKind] ? initialKind : "elevator";
  const now = Date.now();
  const list = activeHazards(now);
  const rows = list.map((h) => {
    const m = hazardMeta(h.kind);
    const mine = h.from === S.profile?.id;
    const verified = isHazardVerified(h);
    const iV = hazardVerifyList(h).some((v) => v.id === S.profile?.id);
    const verifyBtn = (!verified && !h.quashed && !mine && !iV) ? `<button class="btn btn-green btn-sm" type="button" data-hazard-verify="${esc(h.id)}">✓ 맞아요 · 교차인증 (${Math.min(hazardVerifyCount(h), CROSS_VERIFY_NEED)}/${CROSS_VERIFY_NEED})</button>` : "";
    const reportBtn = mine ? "" : `<button class="btn btn-danger btn-sm" type="button" data-hazard-report="${esc(h.id)}">🚨 허위·아님 신고</button>`;
    return `<div class="hazard-row ${verified ? "verified" : ""} ${h.quashed ? "quashed" : ""}" data-hazard-id="${esc(h.id)}" data-hazard-status="${h.quashed ? "quashed" : (verified ? "verified" : "pending")}"><div class="tr-main"><b>${m.emoji} ${esc(m.label)}${h.note ? " · " + esc(h.note) : ""}</b> ${hazardVerifyBadge(h)}<small>${esc(h.name || "라이더")} · ${fmtAgo(h.at)} · ${Math.max(1, Math.ceil(((h.expiresAt || now) - now) / 60000))}분 남음 · 4시간 자동 소멸</small>
      ${verified ? `<div class="pioneer-line" title="10인 교차인증을 통과한 최초 제보자"><span class="pioneer-trophy" aria-hidden="true">🏆</span> 최초 제보자: <b class="pioneer-name">${esc(h.name || "라이더")}</b> <span class="pioneer-id">@${esc(pioneerShortId(h.from))}</span></div>` : ""}
      <div class="hazard-actions">${verifyBtn}${reportBtn}</div>
      <div class="false-report-note" data-false-report-note="hazard">⚠️ ${FALSE_REPORT_NOTICE}</div>
    </div></div>`;
  }).join("");
  openSheet({
    title: "🚧 당일 현장 돌발 제보",
    desc: "오늘 현장 상황을 바로 공유해요.",
    body: `<div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🚧 지금 위치에 돌발 제보</h3><span class="sub">+${HAZARD_REPORT_MILEAGE}P</span></div>
      <div class="chip-wrap" id="hazard-kind-chips">${HAZARD_KINDS.map((k) => `<button class="chip sm ${S.hazardKind === k.value ? "on" : ""}" type="button" data-hazard-kind="${k.value}">${k.emoji} ${esc(k.label)}</button>`).join("")}</div>
      <div class="field" style="margin-top:8px"><label for="hazard-note">한 줄 설명 (선택)</label><input type="text" id="hazard-note" maxlength="60" placeholder="예: 3단지 2호기 엘베 점검 중 · 지하주차장 입구 통제"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="hazard-report-now">🚧 돌발 제보하기 (+${HAZARD_REPORT_MILEAGE}P)</button>
      <div class="hint" style="margin-top:6px">4시간 뒤 자동 삭제돼요.</div></div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>진행 중인 현장 정보</h3><span class="sub">${list.length}건 · 4시간 자동 소멸</span></div>
        <div id="hazard-active-list">${rows || '<div class="log-empty">오늘 올라온 돌발 정보가 없어요. 첫 제보를 남겨주세요.</div>'}</div></div>`,
    onMount(el, close) {
      el.querySelectorAll("[data-hazard-kind]").forEach((b) => b.addEventListener("click", () => { S.hazardKind = b.dataset.hazardKind; el.querySelectorAll("[data-hazard-kind]").forEach((x) => x.classList.toggle("on", x === b)); }));
      el.querySelector("#hazard-report-now").addEventListener("click", () => { const r = reportHazard(S.hazardKind, el.querySelector("#hazard-note").value); if (r.ok) { close(); setTimeout(() => openHazardSheet(S.hazardKind), 60); } });
      el.querySelectorAll("[data-hazard-verify]").forEach((b) => b.addEventListener("click", () => { const r = verifyHazard(b.dataset.hazardVerify); if (r && r.ok) { close(); setTimeout(() => openHazardSheet(S.hazardKind), 60); } }));
      el.querySelectorAll("[data-hazard-report]").forEach((b) => b.addEventListener("click", () => { reportHazardFalse(b.dataset.hazardReport); close(); setTimeout(() => openHazardSheet(S.hazardKind), 60); }));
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
  refreshReportUi();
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
  refreshReportUi();
  return { ok: true, review: rv };
}
function handleBikeReviewEvent(p) {
  if (!p || !p.id) return;
  if (S.bikeReviews.some((x) => x.id === p.id)) return;
  S.bikeReviews.unshift({ id: p.id, centerId: p.centerId, centerName: p.centerName || "", rating: clamp(Math.round(+p.rating || 5), 1, 5), text: String(p.text || "").slice(0, 120), item: p.item || "", price: +p.price || 0, listPrice: +p.listPrice || 0, oil: p.oil || "", at: p.at || Date.now(), byId: p.from, byName: p.byName || "라이더" });
  S.bikeReviews = S.bikeReviews.slice(0, 500);
  saveExtras();
  if (p.from !== S.profile?.id) toast(`🔧 ${p.byName || "라이더"}님이 ${p.centerName || "정비 센터"} 후기·공임을 공유했어요`);
  refreshReportUi();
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
  refreshReportUi();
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
  refreshReportUi();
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
    desc: "내 주변 정비 센터를 거리순으로 보여드려요.",
    body: `<div id="bike-host">${certHTML}</div><div class="card tight flat" id="bike-partner-slot">${partnerHTML}</div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🆘 지금 펑크·방전·견인 지원 요청</h3><span class="sub">내 GPS 전송</span></div>
        <div class="chip-wrap" id="bike-help-chips">${["펑크", "방전", "시동 불가", "견인 요청"].map((x) => `<button class="chip sm" type="button" data-bike-help="${x}">🆘 ${x}</button>`).join("")}</div>
        <div class="hint" style="margin-top:6px">내 위치와 함께 지원 요청을 보내요.</div></div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>💰 정비 공임 시세 비교 (엔진오일·타이어·브레이크·구동계)</h3><span class="sub">라이더 공임비 제보 집계</span></div>
        ${bikePriceTableHTML(null)}
        <div class="hint" style="margin-top:6px">라이더 공임비 제보로 집계해요.</div></div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🔧 내 주변 이륜차 전문 수리점</h3><span class="sub">${list.length}곳 · ${esc(BIKE_CENTERS_META.source)}</span></div>
        <div class="place-list">${rows}</div>
        ${list.length > shown.length ? `<div class="hint" style="margin-top:6px">가까운 ${shown.length}곳 · 주변 ${list.length}곳</div>` : ""}</div>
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
    desc: "",
    body: `<div class="field"><label>별점</label><div class="chip-wrap" id="br-stars">${[5, 4, 3, 2, 1].map((n) => `<button class="chip sm ${n === 5 ? "on" : ""}" type="button" data-br-star="${n}">${"★".repeat(n)} ${n}</button>`).join("")}</div></div>
      <div class="field-row"><div class="field"><label for="br-item">정비 항목</label><select id="br-item"><option value="">선택 안 함</option>${BIKE_PRICE_ITEMS.map((it) => `<option value="${it.key}" ${it.key === item ? "selected" : ""}>${it.emoji} ${esc(it.label)}</option>`).join("")}</select></div>
      <div class="field"><label for="br-oil">엔진오일 종류 (오일 교환 시)</label><input type="text" id="br-oil" list="oil-brands" maxlength="30" placeholder="예: 모툴 스쿠터 LE 5W40"><datalist id="oil-brands"><option value="모툴 스쿠터 LE 5W40"></option><option value="쉘 어드밴스 4T"></option><option value="야마루브 4T"></option><option value="지크 M9"></option><option value="카스트롤 파워1"></option></datalist></div></div>
      <div class="field-row"><div class="field"><label for="br-listprice">기준 정가(원)</label><input type="number" id="br-listprice" inputmode="numeric" min="0" placeholder="예: 40000"></div>
      <div class="field"><label for="br-price">라이더 제보 체감가(원)</label><input type="number" id="br-price" inputmode="numeric" min="0" placeholder="예: 35000"></div></div>
      <div class="hint" style="margin-bottom:6px">기준 정가와 실제 낸 가격을 함께 적어주세요. 라이더가 👍 더블체크한 가격이 그 센터의 <b>대표 정찰가</b>로 올라가요.</div>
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
    desc: "제휴 입점·광고 문의를 접수해요.",
    body: `<div class="card tight flat" style="margin-bottom:10px"><div class="hint">제휴 추천 센터 노출 · 라이더 쿠폰 · 이벤트</div></div>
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
const RECEIPT_CATS = ["주유", "정비", "식대", "오일", "타이어", "수리", "기타"];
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
function receiptCandidatesHTML() {
  const cands = (S.expenseCandidates || []).filter((c) => c && c.amount > 0).slice(0, 8);
  if (!cands.length) return `<div class="hint">카드·페이 결제 알림이 오면 여기에 후보로 떠요. 아래에 결제 문자를 붙여넣어도 바로 등록돼요.</div>`;
  return `<div class="xrc-list">${cands.map((c) => `<div class="xrc-row" data-xrc-id="${esc(c.id)}">
      <div class="xrc-main"><b>${esc(c.merchant)}</b><small>${esc(c.category)} · ${fmtWon(c.amount)} · ${fmtAgo(c.at)}</small></div>
      <div class="xrc-btns"><button class="btn btn-primary btn-sm" type="button" data-xrc-add="${esc(c.id)}">경비 등록</button><button class="btn btn-ghost btn-sm" type="button" data-xrc-skip="${esc(c.id)}">제외</button></div>
    </div>`).join("")}</div>`;
}
function receiptSheetInnerHTML(cur) {
  const sum = receiptMonthlySummary(cur);
  const rows = sum.list.map((r) => `<div class="receipt-row" data-receipt-id="${esc(r.id)}">
      ${r.thumb ? `<img class="receipt-thumb" src="${r.thumb}" alt="영수증">` : `<div class="receipt-thumb none">🧾</div>`}
      <div class="rc-main"><b>${esc(r.category)} · ${fmtWon(r.amount)}</b><small>${new Date(r.at).getMonth() + 1}/${new Date(r.at).getDate()} ${fmtTime(r.at)}${r.memo ? " · " + esc(r.memo) : ""} · ${esc(r.byName || "나")}</small></div>
      <button class="entry-del" type="button" data-action="receipt-del" data-id="${esc(r.id)}" aria-label="삭제">✕</button>
    </div>`).join("");
  const catChips = RECEIPT_CATS.map((c) => `<span class="ps-chip">${c} <b>${fmtInt(sum.byCat[c] || 0)}원</b></span>`).join("");
  return `<div class="card tight flat" id="rc-quick-card">
        <div class="card-head" style="margin-bottom:6px"><h3>카드·페이 결제 — 경비만 골라 등록</h3><span class="sub">알림 읽기 · 선택 등록</span></div>
        <div id="rc-cands">${receiptCandidatesHTML()}</div>
        <div class="field" style="margin:8px 0 0"><label for="rc-sms">카드 결제 문자 붙여넣기</label>
          <textarea id="rc-sms" rows="2" placeholder="예: [Web발신] 신한카드 12,000원 일시불 오금 SK주유소 승인"></textarea></div>
        <button class="btn btn-ghost btn-block btn-sm" type="button" id="rc-sms-parse" style="margin-top:6px">문자에서 금액·가맹점·카테고리 자동 추출해 등록</button>
      </div>
      <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>${cur.replace("-", "년 ")}월 경비 요약</h3><span class="sub">${sum.count}건 · 총 ${fmtWon(sum.total)}</span></div>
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
        <div class="receipt-list">${rows || '<div class="log-empty">이 달에 등록된 영수증이 없어요. 첫 영수증을 찍어 올려보세요.</div>'}</div></div>`;
}
function bindReceiptCandidates(el, close, cur) {
  el.querySelectorAll("[data-xrc-add]").forEach((b) => b.addEventListener("click", () => {
    const c = (S.expenseCandidates || []).find((x) => x.id === b.dataset.xrcAdd);
    if (!c) return;
    const r = addReceiptFromText(c);
    S.expenseCandidates = S.expenseCandidates.filter((x) => x.id !== c.id);
    saveExtras();
    toast(`${c.category} ${fmtWon(c.amount)} · ${c.merchant} 경비 등록`, "ok");
    close(); renderLedger(); setTimeout(() => openReceiptBoxSheet(receiptMonthKey((r && r.at) || Date.now())), 80);
  }));
  el.querySelectorAll("[data-xrc-skip]").forEach((b) => b.addEventListener("click", () => {
    S.expenseCandidates = (S.expenseCandidates || []).filter((x) => x.id !== b.dataset.xrcSkip);
    saveExtras();
    const box = el.querySelector("#rc-cands");
    if (box) { box.innerHTML = receiptCandidatesHTML(); bindReceiptCandidates(el, close, cur); }
  }));
}
function renderReceiptSheetIfOpen() {
  const el = document.querySelector(".sheet #rc-sheet-root");
  if (!el || !S._receiptClose) return;
  const box = el.querySelector("#rc-cands");
  if (box) { box.innerHTML = receiptCandidatesHTML(); bindReceiptCandidates(el, S._receiptClose, S.receiptMonth || todayKey().slice(0, 7)); }
}
function openReceiptBoxSheet(ym = null) {
  const cur = ym || todayKey().slice(0, 7);
  S.receiptMonth = cur;
  openSheet({
    title: "🧾 주유·정비 영수증 경비함 (종소세 증빙)",
    desc: "",
    body: `<div id="rc-sheet-root">${receiptSheetInnerHTML(cur)}</div>`,
    onMount(el, close) {
      S._receiptClose = close;
      const root = el.querySelector("#rc-sheet-root") || el;
      let cat = vehicleType() === "ev" ? "기타" : "주유";
      let thumb = "";
      bindReceiptCandidates(root, close, cur);
      const smsBtn = root.querySelector("#rc-sms-parse");
      if (smsBtn) smsBtn.addEventListener("click", () => {
        const parsed = parseCardExpenseText(root.querySelector("#rc-sms").value, Date.now());
        if (!parsed) { toast("결제 문자에서 금액을 찾지 못했어요 — 금액이 든 결제 문자를 붙여넣어주세요", "err"); return; }
        const r = addReceiptFromText(parsed);
        toast(`${parsed.category} ${fmtWon(parsed.amount)} · ${parsed.merchant} 경비 등록`, "ok");
        close(); renderLedger(); setTimeout(() => openReceiptBoxSheet(receiptMonthKey((r && r.at) || Date.now())), 80);
      });
      root.querySelectorAll("[data-rc-cat]").forEach((b) => b.addEventListener("click", () => { cat = b.dataset.rcCat; root.querySelectorAll("[data-rc-cat]").forEach((x) => x.classList.toggle("on", x === b)); }));
      root.querySelector("#rc-file").addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        thumb = await compressReceiptImage(f).catch(() => "");
        root.querySelector("#rc-preview").innerHTML = thumb ? `<img src="${thumb}" alt="미리보기">` : `<span class="hint">사진을 읽지 못했어요</span>`;
      });
      root.querySelector("#rc-save").addEventListener("click", () => {
        const amount = Math.round(Number(root.querySelector("#rc-amount").value));
        if (!(amount > 0)) { toast("금액을 입력해주세요", "err"); return; }
        const now = Date.now();
        S.receipts.unshift({ id: uid("rc"), at: now, category: cat, amount, memo: root.querySelector("#rc-memo").value.trim().slice(0, 40), thumb: thumb || "", byName: S.profile?.name || "나" });
        saveExtras();
        toast(`🧾 ${cat} ${fmtWon(amount)} 영수증을 경비함에 저장했어요`, "ok");
        close(); renderLedger(); setTimeout(() => openReceiptBoxSheet(receiptMonthKey(now)), 80);
      });
      root.querySelector("#rc-export-csv").addEventListener("click", () => exportReceiptsCSV(cur));
      root.querySelector("#rc-export-summary").addEventListener("click", () => exportReceiptsSummary(cur));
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
      try { renderMapChat(); } catch (e) { /* ignore */ }
    },
    onStatus(st) { loungeState = st; renderLoungePanel(); try { renderMapChat(); } catch (e) { /* ignore */ } },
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
    desc: "",
    body: `<div class="chip-wrap" id="lounge-topics">${LOUNGE_TOPICS.map((x) => `<button class="chip sm ${x.id === t ? "on" : ""}" type="button" data-lounge-topic="${x.id}">${esc(x.label)}</button>`).join("")}</div>
      <div class="field" style="margin-top:8px"><label for="lounge-nick">익명 닉네임</label><div class="field-row" style="align-items:center"><input type="text" id="lounge-nick" maxlength="16" value="${esc(loungeNickname())}"><button class="btn btn-ghost btn-sm" type="button" id="lounge-nick-save" style="flex:0 0 auto">저장</button></div></div>
      <div id="lounge-live-badge" class="lounge-live-badge"></div>
      <div class="lounge-status" id="lounge-status"></div>
      <div class="lounge-list" id="lounge-list"></div>
      <div class="lounge-compose"><input type="text" id="lounge-input" maxlength="300" placeholder="익명으로 한마디 남겨보세요"><button class="btn btn-primary btn-sm" type="button" id="lounge-send">전송</button></div>
      <div class="hint" style="margin-top:6px">차단·신고는 이 기기에서 바로 숨겨요. 개인정보는 올리지 마세요.</div>
      <div class="mileage-note" id="lounge-mileage-note">💰 보유 마일리지 <b>${fmtInt(S.mileage?.points || 0)}P</b> · 적립된 마일리지는 추후 오픈되는 유료 기능 이용 시 사용할 수 있습니다.</div>`,
    onMount(el, close) {
      S.loungeTopic = t;
      el.querySelectorAll("[data-lounge-topic]").forEach((b) => b.addEventListener("click", () => { selectLoungeTopic(b.dataset.loungeTopic); el.querySelectorAll("[data-lounge-topic]").forEach((x) => x.classList.toggle("on", x === b)); renderLoungePanel(); }));
      el.querySelector("#lounge-nick-save").addEventListener("click", () => { const n = el.querySelector("#lounge-nick").value.trim() || "라이더"; setLoungeNickname(n); if (c) c.me = n; toast(`🌐 익명 닉네임을 '${n}'(으)로 저장했어요`, "ok"); });
      const send = async () => {
        const inp = el.querySelector("#lounge-input"); const text = inp.value.trim(); if (!text) return;
        inp.value = "";
        const tk = LOUNGE_TOPIC_MAP[S.loungeTopic] || LOUNGE_TOPICS[0];
        const sent = await c.send(text, { nick: el.querySelector("#lounge-nick").value.trim() || loungeNickname(), region: tk.region, topic: tk.tag });
        if (!sent) toast("연결 중이에요 — 잠시 후 다시 시도해 주세요", "err");
      };
      el.querySelector("#lounge-send").addEventListener("click", send);
      el.querySelector("#lounge-input").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); send(); } });
      renderLoungePanel();
      try { renderLiveBadge(); } catch (e) { /* ignore */ }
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
    desc: "",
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
    desc: "",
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
        <div class="hint">10m 단위로 조절할 수 있어요.</div>
      </div>
      <label class="check-row">
        <input type="checkbox" id="gf-alert" ${existing?.alert === false ? "" : "checked"}>
        <span class="cr-txt">도착·출발 알림</span>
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

/* ════════════════════════ v4.0.4 프로필 사진 (128×128 JPEG 경량 압축 저장) ════════════════════════ */
function photoRevOf(dataUrl) {
  const str = String(dataUrl || "");
  if (!str) return "";
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } // v4.0.4: 전수 FNV-1a 해시(사진 내용 변경 즉시 반영)
  return `${str.length.toString(36)}_${h.toString(36)}`;
}
function compressAvatarFile(file, opts = {}) {
  const isNum = typeof opts === "number";
  const SIZE = isNum ? opts : Math.max(32, Math.min(1024, Number(opts && opts.size) || 128));
  const QUALITY = Number(((!isNum && opts && opts.quality) || 0.72));
  return new Promise((resolve, reject) => {
    if (!file) { reject(new Error("파일이 없어요")); return; }
    if (file.type && !/^image\//.test(file.type)) { reject(new Error("이미지 파일만 선택할 수 있어요")); return; }
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("사진을 읽지 못했어요"));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("사진을 열지 못했어요"));
      img.onload = () => {
        try {
          const cv = document.createElement("canvas");
          const w = img.naturalWidth || img.width || SIZE, h = img.naturalHeight || img.height || SIZE;
          const side = Math.min(w, h);
          cv.width = SIZE; cv.height = SIZE;
          const ctx = cv.getContext("2d");
          ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE);
          resolve(cv.toDataURL("image/jpeg", QUALITY)); // 기본 128×128 JPEG ≈ 4~7KB — 속도·트래픽 부담 최소
        } catch (e) { reject(e); }
      };
      img.src = String(fr.result || "");
    };
    fr.readAsDataURL(file);
  });
}
function setProfilePhoto(dataUrl) {
  S.profile.photo = dataUrl ? String(dataUrl) : "";
  saveJSON(LS.profile, S.profile);
  try { pushPresenceNow(); } catch (e) { /* ignore */ }
  renderAll();
  if (S.screen === "map") renderMapOverlays();
  return S.profile.photo;
}
/* 프로필 사진이 있으면 원형 사진, 없으면 기존 이니셜 아바타 */
function avatarHTML(m, { cls = "avatar", size = 30, style = "" } = {}) {
  const name = (m && (m.name || (m.profile && m.profile.name))) || "?";
  const photo = (m && (m.photo || (m.me ? (S.profile && S.profile.photo) || "" : ""))) || "";
  const color = (m && (m.me ? "#E5B935" : (m.color || colorFor(name)))) || colorFor(name);
  const bg = photo ? `background:#0F1114 url('${esc(photo)}') center/cover no-repeat;` : `background:${esc(color)};`;
  const px = `width:${size}px;height:${size}px;font-size:${Math.max(9, Math.round(size * 0.42))}px;${style}`;
  return `<span class="${cls} ${photo ? "has-photo" : ""}" style="${bg}${px}">${photo ? "" : esc(initialOf(name))}</span>`;
}

/* 채팅 메시지 등 id/이름만 있는 곳에서도 같은 방 라이더의 프로필 사진을 찾아 쓴다 */
function photoOfMember(idOrName) {
  if (!idOrName) return "";
  const m = (S.state?.members || []).find((x) => (x.id || x.from) === idOrName || x.name === idOrName);
  if (!m) return "";
  return m.me ? (S.profile.photo || "") : (m.photo || "");
}

/* ════════════════════════ v4.0.4 음성채팅 — 슬림 [🎙️ 음성 참여] + 활성화 시 컨트롤 패널 ════════════════════════ */
function voiceParticipants() {
  const members = S.state?.members || [];
  const list = [];
  members.forEach((m) => {
    if (!(m.voice && m.voice.in)) return;
    const pid = m.id || m.from;
    list.push({
      id: pid, name: m.name || "라이더", me: !!m.me,
      photo: m.photo || (m.me ? (S.profile.photo || "") : ""), color: m.me ? "#E5B935" : (m.color || colorFor(m.name || m.id || "")),
      muted: !!m.voice.muted, speaking: !!m.voice.speaking && !m.voice.muted,
      vol: (S.voiceVols && typeof S.voiceVols[pid] === "number") ? S.voiceVols[pid] : 1,
    });
  });
  if (S.backend?.voice?.in && !list.some((x) => x.me)) {
    const fx = getVoiceFxStats();
    list.unshift({
      id: S.profile.id, name: S.profile.name, me: true, photo: S.profile.photo || "", color: "#E5B935",
      muted: !!S.backend.voice.muted, speaking: !!(fx.speaking && !S.backend.voice.muted),
      vol: (S.voiceVols && typeof S.voiceVols[S.profile.id] === "number") ? S.voiceVols[S.profile.id] : 1,
    });
  }
  if (S.backend?.voice?.in) {
    list.forEach((p) => { if (p.me) { p.muted = !!S.backend.voice.muted; p.speaking = !!(getVoiceFxStats().speaking && !S.backend.voice.muted); p.photo = S.profile.photo || ""; } });
  }
  return list;
}
function voiceParticipantHTML(p) {
  const pct = Math.round((p.vol != null ? p.vol : 1) * 100);
  return `<div class="vp-person ${p.me ? "me" : ""} ${p.speaking ? "speaking" : ""} ${p.muted ? "muted" : ""}" data-vp-id="${esc(p.id)}" title="${esc(p.name)}${p.speaking ? " · 말하는 중" : p.muted ? " · 음소거" : ""}">
    <span class="vp-ring">${avatarHTML(p, { cls: "avatar vp-av", size: 34 })}</span>
    <span class="vp-name">${esc(p.me ? "나" : p.name)}</span>
    <span class="vp-state">${p.speaking ? '<span class="vp-eq" aria-hidden="true"><i></i><i></i><i></i></span>' : p.muted ? "🔇" : ""}</span>
    ${p.me ? "" : `<div class="vp-vol-box"><input type="range" class="vp-vol" data-vp-vol="${esc(p.id)}" min="0" max="100" step="5" value="${pct}" aria-label="${esc(p.name)} 개별 음량"><span class="vp-vol-val" data-vp-vol-val="${esc(p.id)}">${pct}%</span><button type="button" class="vp-vol-mute ${pct === 0 ? "on" : ""}" data-vp-vol-mute="${esc(p.id)}" aria-label="${esc(p.name)} 개별 음소거">${pct === 0 ? "🔇" : "🔊"}</button></div>`}
  </div>`;
}
/* v4.0.5: 디스코드식 참여자별 개별 음량(0~100%) · 개별 음소거 */
function applyParticipantVolume(id, pct) {
  if (!id) return 100;
  const v = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  S.voiceVols = S.voiceVols || {};
  S.voiceVols[id] = v / 100;
  saveJSON("rider_voice_vols_v1", S.voiceVols);
  try { S.backend?.setParticipantVolume?.(id, v / 100); } catch (e) { /* ignore */ }
  const wrap = document.querySelector(`.vp-person[data-vp-id="${String(id).replace(/"/g, "")}"]`);
  if (wrap) {
    const lbl = wrap.querySelector("[data-vp-vol-val]"); if (lbl) lbl.textContent = `${v}%`;
    const mb = wrap.querySelector("[data-vp-vol-mute]"); if (mb) { mb.classList.toggle("on", v === 0); mb.textContent = v === 0 ? "🔇" : "🔊"; }
    const sl = wrap.querySelector("[data-vp-vol]"); if (sl && document.activeElement !== sl) sl.value = String(v);
  }
  return v;
}
function toggleParticipantMute(id) {
  if (!id) return;
  S.voiceVols = S.voiceVols || {};
  const cur = typeof S.voiceVols[id] === "number" ? S.voiceVols[id] : 1;
  const next = cur > 0 ? 0 : 1;
  S.voiceVols[id] = next;
  saveJSON("rider_voice_vols_v1", S.voiceVols);
  try { S.backend?.setParticipantVolume?.(id, next); } catch (e) { /* ignore */ }
  toast(next ? "🔊 개별 음소거 해제" : "🔇 해당 라이더 음소거");
  renderVoiceBar(); renderMapVoicePanel();
}
function voiceMusicMiniHTML() {
  const st = S.backend;
  const inVoice = !!(st && st.voice && st.voice.in);
  if (!inVoice) return "";
  const ms = S.musicStation ? S.musicStation.state : null;
  if (ms && ms.vid) {
    const title = ms.title ? esc(ms.title) : "유튜브 같이 듣기";
    return `<div class="vp-music on" id="vp-music" data-music-mini="1"><span class="vp-music-ico">🎵</span>
      <div class="vp-music-txt"><b>${title}</b><small>${esc(ms.byName || "같은 방")} 공유 · ${ms.playing ? "재생 중" : "일시정지"}${ms.ducked ? " · 🔉 음성 감지 덕킹" : ""}</small></div>
      <button class="vp-music-btn" type="button" data-action="music-toggle" aria-label="재생 또는 일시정지">${ms.playing ? "❚❚" : "▶"}</button>
      <button class="vp-music-btn" type="button" data-action="open-music-sheet" aria-label="다른 곡 공유">＋</button>
    </div>`;
  }
  return `<button class="vp-music-start" type="button" data-action="open-music-sheet" id="vp-music-start"><span>🎵</span> 유튜브 같이 듣기 — 링크로 같은 곡 듣기</button>`;
}
function renderVoiceBar() {
  const bar = $("#voice-bar");
  const panel = $("#voice-panel");
  if (!bar) return;
  const b = S.backend;
  const inVoice = !!(b && b.voice && b.voice.in);
  const parts = voiceParticipants();
  if (!S.room) {
    bar.innerHTML = ""; bar.classList.add("hidden");
    if (panel) { panel.classList.add("hidden"); panel.innerHTML = ""; }
    renderMapVoicePanel();
    return;
  }
  if (!inVoice) {
    // 평소: 채팅창 상단에 슬림한 [🎙️ 음성 참여] 버튼 하나만 (채팅 화면을 넓게)
    bar.classList.remove("hidden", "on");
    const otherN = parts.filter((p) => !p.me).length;
    const html = `<button class="vb-slim" type="button" data-action="voice-join" id="vb-join" aria-label="음성채팅 참여">
        <span class="vb-slim-ico">🎙️</span><span class="vb-slim-txt">음성 참여</span>
        <span class="vb-slim-sub">${otherN ? `${otherN}명 참여 중` : "같은 방 라이더와 바로 대화 · AI 풍절음 제거"}</span>
        <span class="vb-slim-go">입장</span>
      </button>`;
    if (bar.dataset.sig !== html) { bar.innerHTML = html; bar.dataset.sig = html; }
    if (panel) { panel.classList.add("hidden"); panel.innerHTML = ""; }
    renderMapVoicePanel();
    return;
  }
  // 음성채팅 활성화(참여) → 채팅창 상단 한 영역에 컨트롤 패널 자동 펼침 (위쪽 음성 + 아래쪽 문자 동시에)
  bar.classList.add("hidden"); bar.innerHTML = ""; bar.dataset.sig = "";
  if (!panel) return;
  const muted = !!(b && b.voice && b.voice.muted);
  const aiOn = isAiNoiseCancelOn();
  const speakingNames = parts.filter((p) => p.speaking).map((p) => (p.me ? "나" : p.name));
  const fx = getVoiceFxStats();
  const spk = getSpeakerState();
  const html = `
    <div class="vp-head">
      <div class="vp-title"><span class="live-dot"></span>🎙 음성채팅 <span class="vp-count">${parts.length}명 참여 중</span></div>
      <button class="vp-leave" type="button" data-action="voice-leave" id="vp-leave">나가기</button>
    </div>
    <div class="vp-people" id="vp-people">${parts.map(voiceParticipantHTML).join("") || `<span class="vp-empty">같은 방 라이더가 참여하면 여기에 표시돼요</span>`}</div>
    <div class="vp-now" id="vp-now">${speakingNames.length ? `<span class="vp-now-eq"><i></i><i></i><i></i></span> ${esc(speakingNames.join(", "))} 말하는 중` : (muted ? "🔇 마이크가 꺼져 있어요" : "🎙 말하면 같은 방 라이더에게 전달돼요")}</div>
    <div class="vp-controls">
      <button class="vp-btn ${muted ? "on" : ""}" type="button" data-action="voice-mute" id="vp-mute" aria-pressed="${muted ? "true" : "false"}">${muted ? "🔇 마이크 켜기" : "🎙 마이크 끄기"}</button>
      <button class="vp-btn ${aiOn ? "gold" : ""}" type="button" data-action="toggle-ai-noise" id="vp-ai" aria-pressed="${aiOn ? "true" : "false"}">✨ AI 소음제거 ${aiOn ? "ON" : "OFF"}</button>
      <button class="vp-btn ${spk.speaker && !spk.bluetooth ? "gold" : ""}" type="button" data-action="toggle-speaker" id="vp-speaker" aria-pressed="${(spk.speaker && !spk.bluetooth) ? "true" : "false"}" title="스피커폰 켜기/끄기 (블루투스 연결 시 자동 우선)">${spk.short}</button>
    </div>
    <div class="vp-ai-line">${aiOn ? `풍절음 필터 200Hz~3.5kHz · RNNoise ${fx.rnnoise ? "WASM" : "필터"} 적용 중` : "AI 소음제거 꺼짐 — 원음으로 전송돼요"} · ${spk.bluetooth ? "🎧 블루투스 우선" : spk.speaker ? "🔊 스피커폰" : "🔈 수화기"}</div>
    ${voiceMusicMiniHTML()}`;
  if (panel.dataset.sig !== html) { panel.innerHTML = html; panel.dataset.sig = html; }
  panel.classList.remove("hidden");
  renderMapVoicePanel();
}
function renderMapVoicePanel() {
  const host = $("#mc-voice-panel");
  if (!host) return;
  const inVoice = !!(S.backend && S.backend.voice && S.backend.voice.in);
  if (!inVoice || !S.room || S.screen !== "map") { host.classList.add("hidden"); host.innerHTML = ""; host.dataset.sig = ""; return; }
  const b = S.backend;
  const parts = voiceParticipants();
  const muted = !!b.voice.muted;
  const aiOn = isAiNoiseCancelOn();
  const ms = S.musicStation ? S.musicStation.state : null;
  const musicTxt = ms && ms.vid ? `🎵 ${ms.playing ? "재생 중" : "일시정지"}` : "🎵 유튜브 같이 듣기";
  const spkM = getSpeakerState();
  const html = `
    <div class="mvp-top">
      <span class="mvp-live"><span class="live-dot"></span>🎙 음성채팅 ${parts.length}명</span>
      <div class="mvp-people">${parts.map((p) => `<span class="mvp-person ${p.speaking ? "speaking" : ""} ${p.muted ? "muted" : ""}" data-vp-id="${esc(p.id)}" title="${esc(p.name)}${p.speaking ? " · 말하는 중" : ""}">${avatarHTML(p, { cls: "avatar mvp-av", size: 24 })}</span>`).join("")}</div>
      <button class="mvp-leave" type="button" data-action="voice-leave" aria-label="음성채팅 나가기">나가기</button>
    </div>
    <div class="mvp-btns">
      <button class="mvp-btn ${muted ? "on" : ""}" type="button" data-action="voice-mute">${muted ? "🔇 켜기" : "🎙 끄기"}</button>
      <button class="mvp-btn ${aiOn ? "gold" : ""}" type="button" data-action="toggle-ai-noise">✨ AI</button>
      <button class="mvp-btn ${spkM.speaker && !spkM.bluetooth ? "gold" : ""}" type="button" data-action="toggle-speaker" id="mvp-speaker">${spkM.bluetooth ? "🎧 BT" : spkM.speaker ? "🔊 스피커" : "🔈 수화기"}</button>
      <button class="mvp-btn ${ms && ms.vid ? "gold" : ""}" type="button" data-action="open-music-sheet">${ms && ms.vid ? "🎵" : "🎵 듣기"}</button>
    </div>`;
  if (host.dataset.sig !== html) { host.innerHTML = html; host.dataset.sig = html; }
  host.classList.remove("hidden");
}

/* ════════════════════════ v4.0.4 라이더 뮤직 스테이션 — 유튜브 같이 듣기 (공식 IFrame Embed · 합법) ════════════════════════ */
function isAnyoneSpeaking() {
  if (S.pttSpeaking) return true;
  const fx = getVoiceFxStats();
  const inVoice = !!(S.backend && S.backend.voice && S.backend.voice.in);
  if (fx.speaking && (inVoice ? !S.backend.voice.muted : !!(fx.lastActivity && fx.lastActivity.simulated))) return true;
  return (S.state?.members || []).some((m) => m.voice && m.voice.speaking && !m.voice.muted && m.online !== false);
}
function initMusicStation() {
  if (S.musicStation) return S.musicStation;
  if (!S.profile) return null;
  let savedMusicVol = 70;
  try { const sv = Number(localStorage.getItem("rider_music_vol_v1")); if (Number.isFinite(sv) && sv >= 0 && sv <= 100) savedMusicVol = sv; } catch (e) { /* ignore */ }
  S.musicStation = new MusicStation({
    meId: S.profile.id, meName: S.profile.name,
    sendSync: async (msg) => {
      if (!S.hasChat || typeof S.backend?.sendRaw !== "function") return;
      try { await S.backend.sendRaw({ ...msg, name: S.profile.name }); } catch (e) { /* ignore */ }
    },
    getSpeaking: () => isAnyoneSpeaking(),
    initialVolume: savedMusicVol,
    onChange: () => { try { if (S.musicStation) localStorage.setItem("rider_music_vol_v1", String(S.musicStation.state.vol)); } catch (e) { /* ignore */ } updateMusicUI(); },
  });
  S.musicStation.mount(document.getElementById("music-mini"));
  return S.musicStation;
}
function updateMusicUI() {
  // 음성 패널 안의 유튜브 같이 듣기 미니바 갱신 (시그니처가 바뀔 때만 innerHTML 교체)
  const b = S.backend;
  if (b && b.voice && b.voice.in) {
    if (S.screen === "chat") renderVoiceBar();
    if (S.screen === "map") renderMapVoicePanel();
  }
  const chip = document.querySelector("#map-music-chip .qt-lbl");
  if (chip) {
    const ms = S.musicStation ? S.musicStation.state : null;
    chip.textContent = ms && ms.vid ? (ms.playing ? "라이더 뮤직 재생 중" : "라이더 뮤직 일시정지") : "라이더 뮤직";
  }
}
function handleMusicSignal(p) {
  const st = initMusicStation();
  if (!st) return;
  const before = st.state.vid;
  st.onRemote({ ...p, by: p.from, byName: p.name });
  if (p.vid && p.vid !== before && p.from !== S.profile.id) toast(`🎵 ${p.name || "라이더"}님이 유튜브 같이 듣기를 시작했어요`, "ok");
  else if (!p.vid && before) toast("🎵 같이 듣기를 종료했어요");
  updateMusicUI();
}
function openMusicSheet() {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  const st = initMusicStation();
  const ms = st ? st.state : null;
  const cur = ms && ms.vid ? `<div class="card tight flat" style="margin-bottom:10px" id="ms-now-card">
      <div class="card-head" style="margin-bottom:4px"><h3>🎵 지금 같이 듣는 곡</h3><span class="badge ${ms.playing ? "mint" : "orange"}">${ms.playing ? "재생 중" : "일시정지"}</span></div>
      <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.5">youtu.be/${esc(ms.vid)} · ${esc(ms.byName || "라이더")} 공유${ms.ducked ? " · 음성 감지로 음악 볼륨 자동 줄임" : ""}</div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn btn-primary btn-sm" type="button" id="ms-toggle">${ms.playing ? "❚❚ 일시정지" : "▶ 재생"}</button>
        <button class="btn btn-danger btn-sm" type="button" id="ms-stop">같이 듣기 종료</button>
      </div>
    </div>` : "";
  openSheet({
    title: "🎵 라이더 뮤직 — 유튜브 같이 듣기",
    desc: "공식 YouTube 플레이어로 같은 방 라이더가 같은 곡을 같은 시점에서 함께 들어요 · 음성으로 말하면 음악이 자동으로 작아져요",
    body: `${cur}
      <div class="field"><label for="ms-url">유튜브 링크 붙여넣기</label><input type="text" id="ms-url" inputmode="url" placeholder="https://youtu.be/..." autocomplete="off"></div>
      <div class="form-error hidden" id="ms-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="ms-go">🎵 이 링크 같이 듣기 시작</button>
      <p class="form-note">배경 재생·음원 추출은 하지 않아요 — 화면에 보이는 공식 YouTube 플레이어에서만 재생됩니다.</p>`,
    onMount(el, close) {
      el.querySelector("#ms-go").addEventListener("click", () => {
        const url = el.querySelector("#ms-url").value.trim();
        const err = el.querySelector("#ms-err");
        const vid = parseYouTubeUrl(url);
        if (!vid) { err.textContent = "유튜브 링크를 확인해주세요 (예: https://youtu.be/영상ID)"; err.classList.remove("hidden"); return; }
        const res = st.share(url);
        if (!res.ok) { err.textContent = res.error || "링크를 공유하지 못했어요"; err.classList.remove("hidden"); return; }
        close();
        updateMusicUI();
        toast("🎵 유튜브 같이 듣기 시작 — 같은 방 라이더도 함께 들어요", "ok");
      });
      const t = el.querySelector("#ms-toggle"); if (t) t.addEventListener("click", () => { st?.togglePlay(); close(); setTimeout(openMusicSheet, 120); });
      const sEl = el.querySelector("#ms-stop"); if (sEl) sEl.addEventListener("click", () => { st?.stop(); close(); toast("🎵 같이 듣기를 종료했어요"); });
    },
  });
}
function openChatMoreSheet() {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  const inVoice = !!(S.backend && S.backend.voice && S.backend.voice.in);
  openSheet({
    title: "부가기능",
    desc: "",
    body: `<div class="more-grid">
      <button class="more-tile" type="button" id="more-music"><span class="mt-ico">🎵</span><b>유튜브 같이 듣기</b><small>링크로 같은 곡 함께 듣기</small></button>
      <button class="more-tile" type="button" id="more-voice"><span class="mt-ico">🎙️</span><b>${inVoice ? "음성채팅 나가기" : "음성채팅 참여"}</b><small>${inVoice ? "음성채팅방에서 나가요" : "AI 풍절음 제거 음성으로 대화"}</small></button>
      <button class="more-tile" type="button" id="more-pin"><span class="mt-ico">📍</span><b>핀 공유</b><small>음식점·픽업지 위치</small></button>
      <button class="more-tile" type="button" id="more-meal"><span class="mt-ico">🍽️</span><b>밥 메뉴·약속</b><small>메뉴 투표·식당·밥 약속</small></button>
    </div>`,
    onMount(el, close) {
      el.querySelector("#more-music").addEventListener("click", () => { close(); openMusicSheet(); });
      el.querySelector("#more-voice").addEventListener("click", async () => { close(); if (inVoice) leaveVoiceRoom(); else await joinVoiceRoom(); });
      el.querySelector("#more-pin").addEventListener("click", () => { close(); openPinShareSheet(); });
      el.querySelector("#more-meal").addEventListener("click", () => { close(); openFoodFunSheet(); });
    },
  });
}
function toggleAiNoiseFromUi() {
  S.settings.aiNoiseCancel = !(S.settings.aiNoiseCancel !== false);
  saveJSON(LS.settings, S.settings);
  setAiNoiseCancel(S.settings.aiNoiseCancel);
  toast(S.settings.aiNoiseCancel ? "✨ AI 소음제거 ON — 바이크 풍절음을 줄이고 목소리만 선명하게 (다음 음성 연결부터 적용)" : "AI 소음제거 OFF — 원음으로 전송해요");
  renderVoiceBar();
  if (S.screen === "map") renderMapOverlays();
  return S.settings.aiNoiseCancel;
}

/* v4.0.4: [🔊 스피커] 음성통화 스피커 모드 1탭 토글 (다자간 음성채팅 · 지도 미니 패널 공통) */
function toggleVoiceSpeakerUi() {
  let st;
  try { st = toggleSpeaker(); } catch (e) { st = getSpeakerState(); }
  try { if (S.screen === "chat") renderVoiceBar(); else if (S.screen === "map") renderMapVoicePanel(); } catch (e) { /* ignore */ }
  toast(st.bluetooth ? "🎧 블루투스 헤드셋으로 듣는 중" : st.speaker ? "🔊 스피커 모드 — 폰 스피커로 크게 들려요" : "🔈 수화기 모드로 들려요", "ok");
  return st;
}
/* 테스트·데모: 특정 라이더의 '말하는 중' 상태를 즉시 반영 */
function simulateSpeakingFor(id, on) {
  const target = id || S.profile.id;
  if (S.backend && typeof S.backend._onSelfSpeaking === "function") {
    if (target === S.profile.id) { S.backend._onSelfSpeaking(!!on, on ? 0.95 : 0); }
    else { S.backend.speakingUntil = S.backend.speakingUntil || new Map(); if (on) S.backend.speakingUntil.set(target, Date.now() + 4000); else S.backend.speakingUntil.delete(target); S.backend._emit && S.backend._emit("state", S.backend.snapshot()); if (S.backend._scheduleSpeakExpiry) S.backend._scheduleSpeakExpiry(); }
  } else {
    if (S.backend) { S.backend.demoSpeaking = S.backend.demoSpeaking || {}; S.backend.demoSpeaking[target] = !!on; }
    const members = (S.state && S.state.members) || [];
    const m = members.find((x) => (x.id || x.from) === target);
    if (m) {
      m.voice = { in: true, muted: false, ...(m.voice || {}), speaking: !!on };
      if (!m.lat) { m.lat = 37.5022 + Math.random() * 0.002; m.lng = 127.128 + Math.random() * 0.002; }
      m.online = true;
    }
    if (S.state) S.state.members = [...members];
  }
  try { simulateSpeaking(!!on); } catch (e) { /* ignore */ }
  if (S.screen === "map") renderMapOverlays();
  if (S.screen === "chat") renderVoiceBar();
  return true;
}

/* ════════════════════════ 화면 전환 / 헤더 ════════════════════════ */
function switchScreen(name) {
  if (!["map", "chat", "restroom", "drive", "hub"].includes(name)) name = "map";
  if (S.permGateActive) { toast("필수 권한을 허용한 뒤 시작할 수 있어요", "err"); return; }
  if (S.limitedMode && (name === "chat" || name === "drive")) { toast("운행·공유는 필수 권한을 허용해야 사용할 수 있어요", "err"); openPermGate(); return; }
  if (name !== "map" && S.mapToolsOpen) setMapTools(false);
  S.screen = name;
  $$(".screen").forEach((el) => el.classList.toggle("active", el.id === `screen-${name}`));
  $$(".tab-btn").forEach((el) => el.classList.toggle("on", el.dataset.screen === name));
  $("#app").dataset.screen = name;
  if (name === "map") { mapView.invalidate(); renderMapOverlays(); }
  if (name === "chat") { S.chatUnread = 0; updateUnreadBadge(); renderChat(); renderVoiceBar(); }
  if (name !== "map") { const mvp = $("#mc-voice-panel"); if (mvp) { mvp.classList.add("hidden"); mvp.innerHTML = ""; mvp.dataset.sig = ""; } }
  else { try { renderMapVoicePanel(); renderLiveBadge(); } catch (e) { /* ignore */ } }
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
  try { renderLiveBadge(); } catch (e) { /* ignore */ }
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
    $("#drive-label").textContent = on ? "운행 중" : "오프라인";
    $("#drive-sub").textContent = on
      ? (S.room ? `${S.room.name} 공유 중 · 종료는 1.5초 꾹 누르기` : "종료는 1.5초 꾹 누르기")
      : "‘운행 시작’을 누르면 친구에게 위치가 자동 공유돼요";
  }
  const chip = $("#relay-chip");
  const txt = $("#relay-text");
  if (chip && txt) {
    if (S.mode === "relay") {
      const open = S.backend?.status?.open || 0;
      chip.classList.remove("hidden");
      chip.classList.toggle("on", open > 0);
      txt.textContent = open > 0 ? `연결 ${open}` : "연결 중";
      chip.title = open > 0 ? `실시간 연결 중 · ${open}` : "실시간 연결 중";
    } else {
      // 데모/오프라인 모드 표기는 메인 UI에 노출하지 않는다
      chip.classList.add("hidden");
      txt.textContent = "";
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
  if (r) r.classList.toggle("live", !!(S.showRestPins || S.mapRestNear));
  const more = $("#fab-more");
  if (more) {
    more.classList.toggle("open", !!S.mapToolsOpen);
    more.setAttribute("aria-expanded", S.mapToolsOpen ? "true" : "false");
  }
  updateMapFitUi();
  updateMapToolLabels();
}

/* v4.0.2: 지도 ＋ 버튼 → 제보·도구 패널 (평상시 숨김) */
function setMapTools(open) {
  S.mapToolsOpen = !!open;
  const t = $("#map-tools");
  if (t) t.classList.toggle("hidden", !S.mapToolsOpen);
  const more = $("#fab-more");
  if (more) {
    more.classList.toggle("open", S.mapToolsOpen);
    more.setAttribute("aria-expanded", S.mapToolsOpen ? "true" : "false");
  }
  if (S.mapToolsOpen) updateMapToolLabels();
}
function toggleMapTools() { setMapTools(!S.mapToolsOpen); }
/* 도구 패널 버튼 라벨·상태를 지도 상태와 동기화 */
function updateMapToolLabels() {
  const setLbl = (id, txt) => { const el = $(id); if (!el) return; const l = el.querySelector(".qt-lbl"); if (l) l.textContent = txt; else el.textContent = txt; };
  const now = Date.now();
  const hzN = activeHazards(now).length;
  setLbl("#map-hazard-chip", hzN ? `돌발 ${hzN}건` : "돌발 제보");
  setLbl("#map-near-rest-chip", S.mapRestNear ? `${radiusLabel(restRadiusKey())} · ${restRadiusSummary().count}곳 표시 중` : "내 주변 화장실 보기");
  const ev = vehicleType() === "ev";
  setLbl("#map-place-chip", `${vehicleLabel()} ${ev ? "배터리 스테이션" : "주유소"} 가격 보기`);
  setLbl("#map-overlay-chip", `플로팅 위젯 ${S.settings.overlayOn ? "ON" : "OFF"}`);
  const ms = S.musicStation ? S.musicStation.state : null;
  setLbl("#map-music-chip", ms && ms.vid ? (ms.playing ? "라이더 뮤직 재생 중" : "라이더 뮤직 일시정지") : "라이더 뮤직");
  setLbl("#fab-cam", `안전운행 구간 ${S.settings.showCameras ? "ON" : "OFF"}`);
  const qd = $("#q-drive"), qdl = $("#q-drive-lbl");
  if (qd) {
    qd.classList.toggle("on", !!S.driving);
    const svg = S.driving ? '<svg class="ql-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>' : '<svg class="ql-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
    if (qd.dataset.on !== String(!!S.driving)) { qd.dataset.on = String(!!S.driving); qd.innerHTML = svg + `<span class="ql-lbl" id="q-drive-lbl">${S.driving ? "운행 중" : "운행 시작"}</span>`; }
    else if (qdl) qdl.textContent = S.driving ? "운행 중" : "운행 시작";
  }
  const voiceOn = !!(S.backend?.voice && S.backend.voice.in);
  setLbl("#fab-voice", voiceOn ? "음성 무전 ON" : "음성 무전");
  const v = $("#fab-voice"); if (v) v.classList.toggle("live", voiceOn);
  const c = $("#fab-cam"); if (c) c.classList.toggle("on", !!S.settings.showCameras);
  const fr = $("#fab-rest .fab-lbl"); if (fr) fr.textContent = (S.showRestPins || S.mapRestNear) ? "화장실 ON" : "화장실";
  const r = $("#map-near-rest-chip"); if (r) r.classList.toggle("on", !!S.mapRestNear);
  const o = $("#map-overlay-chip"); if (o) o.classList.toggle("on", !!S.settings.overlayOn);
  const p = $("#map-place-chip"); if (p) p.classList.toggle("on", !!(S.placeFilter && S.placeFilter !== "off"));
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
    desc: "",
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
    desc: "",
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
    desc: "",
    body: `
      <div class="code-box"><span class="code" id="inv-code">${esc(S.room.code)}</span></div>
      <div class="invite-link-box" id="inv-link">${esc(link)}</div>
      <div class="btn-row">
        <button class="btn btn-primary" type="button" id="inv-copy-code">코드 복사</button>
        <button class="btn btn-ghost" type="button" id="inv-copy-link">링크 복사</button>
        ${navigator.share ? `<button class="btn btn-ghost" type="button" id="inv-share">공유</button>` : ""}
      </div>
      <p class="form-note">이 코드를 아는 라이더만 위치·채팅을 볼 수 있어요.</p>`,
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
    desc: "",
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
    const mem0 = $("#map-members"); if (mem0) mem0.innerHTML = "";
    try { renderMapChat(); } catch (e) { /* ignore */ }
  } else {
    empty.classList.add("hidden");
    const online = members.filter((m) => m.online !== undefined ? m.online : now - (m.updatedAt || 0) < 16000).length;
    const tt = ledgerTotalsFor(S.today.date);
    const mo = S.motion || { emoji: "⚫", label: "오프라인", speed: 0 };
    const topHtml = `
      <div class="map-slim">
        <button class="ms-room" type="button" data-action="open-room-menu" aria-label="방 메뉴 · 초대">
          <span class="ms-room-name">${esc(S.room.name)}</span>
          <span class="ms-room-code">${esc(S.room.code)}</span>
        </button>
        <span class="ms-biz">영업일 ${bizDayShort(S.today.date).split(" ")[0]} · ${tt.deliveries.length}건 ${fmtInt(tt.income)}원</span>
        <button class="mchip fit-chip ${mapView.autoFit ? "on" : "manual"}" type="button" data-action="fit-all" id="map-fit-chip" title="노출 중인 라이더 전체가 화면에 들어오도록 자동 비율 맞춤">${mapView.autoFit ? "자동 맞춤 ON" : "전체 맞춤으로 복귀"}</button>
      </div>`;
    if (top.dataset.sig !== topHtml) { top.innerHTML = topHtml; top.dataset.sig = topHtml; }
    const memHost = $("#map-members");
    if (memHost) memHost.innerHTML = members.map(memberCardHTML).join("");
    updateMapToolLabels();
    try { renderMapChat(); } catch (e) { /* ignore */ }
    try { updateWeatherWidget(); } catch (e) { /* ignore */ }
    try { renderMapVoicePanel(); } catch (e) { /* ignore */ }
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
  const restPinsOn = !!(S.showRestPins || S.mapRestNear);
  const mapRests = !restPinsOn ? [] : (S.mapRestNear ? applyRestRadius(withDist(allRests, restAnchor())).near : allRests);
  mapView.render({
    members,
    restrooms: mapRests,
    cameras: st?.cameras || SAMPLE_CAMERAS,
    pins,
    geofences: S.geofences,
    tips,
    sosList,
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
  // v4.0.2: 내 카드는 방금 바뀐 내 상태(S.motion)를 즉시 반영
  const mo = m.me && S.motion
    ? motionOfMember({ ...m, online, motion: { mode: S.motion.mode, label: S.motion.label, emoji: S.motion.emoji }, speed: S.motion.speed })
    : motionOfMember({ ...m, online });
  let meta;
  if (m.voice && m.voice.in) meta = m.voice.muted ? "🎙 음성채팅 (음소거)" : (m.voice.speaking ? "🔊 지금 말하는 중" : "🎙 음성채팅 참여 중");
  else if (m.me) meta = S.driving ? mo.text : "오프라인 · 위치 공유 꺼짐";
  else if (m.driving || m.tripActive) meta = mo.text;
  else if (!m.driving || m.lat == null) meta = online ? "운행 종료" : "오프라인";
  else if (online && m.lat != null) meta = `${mo.text}${(st.distanceKm || 0) > 0 ? " · " + fmtKm(st.distanceKm) + "km" : ""}`;
  else if (online) meta = "대기 중";
  else meta = "오프라인";
  const spk = !!(m.voice && m.voice.speaking && !m.voice.muted);
  return `
    <div class="map-member-card ${online ? "" : "offline"} ${spk ? "speaking" : ""}" data-member-id="${esc(m.id)}" data-action="focus-member" data-lat="${m.lat ?? ""}" data-lng="${m.lng ?? ""}">
      <span class="mc-av-wrap ${spk ? "speaking" : ""}">${avatarHTML(m, { cls: "avatar", size: 30 })}</span>
      <div class="mc-col">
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
  info.innerHTML = `<div class="cr-name">${esc(S.room.name)}</div>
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
    // v4.0.5: 데모에서도 전화 대기 등 시스템 알림 메시지는 표시
    const demoMsgs = S.backend.messages || [];
    if (demoMsgs.length) { list.innerHTML = renderMessageList(demoMsgs); scrollChatBottom(true); return; }
    list.innerHTML = `<div class="msg-sys">실시간 연결을 준비 중이에요</div>`;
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
  // v4.0.4: 프로필 사진이 있으면 사진 아바타, 없으면 이니셜 아바타
  const msgPhoto = m.photo || (mine ? (S.profile.photo || "") : "") || photoOfMember(m.from || m.name);
  const av = avatarHTML({ name: m.name, color, photo: msgPhoto, me: mine }, { cls: "msg-avatar", size: 30 });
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
  if (m.kind === "system") return `<div class="msg-sys msg-phone ${mine ? "mine" : ""}" data-msg-id="${esc(m.id)}"><span class="mp-ico" aria-hidden="true">📞</span> ${esc(m.text)}</div>`;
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
  if (!S.hasChat) { toast("실시간 연결이 필요해요.", "err"); return; }
  const me = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  let kind = "restaurant";
  let miniMap = null;
  openSheet({
    title: "음식점 · 픽업지 핀 공유",
    desc: "",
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
  if (permLocked()) { toast("음성 무전은 필수 권한을 허용해야 사용할 수 있어요", "err"); openPermGate(); if (S.native) S.permGateActive = true; return; }
  if (S.ptt.rec) return;
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  if (!S.hasChat) { toast("실시간 연결이 필요해요.", "err"); return; }
  if (!pttSupported()) { toast("이 브라우저는 음성 녹음을 지원하지 않아요.", "err"); return; }
  try {
    let stream = S.backend.voice.stream;
    let own = false;
    if (!stream || !stream.active) {
      // v4.0.4: AI 노이즈 캔슬링(풍절음 억제) 체인을 거친 마이크 스트림
      const fx = await openMicStream();
      stream = fx.stream;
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
      S.pttSpeaking = true;
      try { S.backend._onSelfSpeaking?.(true, 0.9); } catch (e) { /* demo 모드 */ }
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
  S.pttSpeaking = false;
  try { S.backend._onSelfSpeaking?.(false, 0); } catch (e) { /* demo 모드 */ }
  if (ownStream && stream) stopMicStream(stream);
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

/* ════════════════════════ 실시간 음성방 (v4.0.4 패널은 상단 renderVoiceBar 참고) ════════════════════════ */
async function joinVoiceRoom() {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  if (!S.hasChat) { toast("실시간 연결이 필요해요.", "err"); return; }
  if (!S.backend || typeof S.backend.startVoiceRoom !== "function") { toast("음성방은 연결되면 사용할 수 있어요."); return; }
  if (S.call && S.call.state.phase !== "idle") { toast("통화 중에는 음성방에 참여할 수 없어요. 먼저 통화를 끊어주세요.", "err"); return; }
  try {
    await S.backend.startVoiceRoom();
    // v4.0.5: 저장해 둔 참여자별 개별 음량 복원
    try { Object.entries(S.voiceVols || {}).forEach(([id, v]) => S.backend.setParticipantVolume?.(id, v)); } catch (e) { /* ignore */ }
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

/* ════════════════════════ v4.0.5: 일반 전화 통화 감지 — 자동 일시정지 · 같은 방 알림 · 자동 복귀 ════════════════════════
 *  · Android MainActivity 가 AudioManager(OnAudioFocusChangeListener + getMode) 로 일반 전화 통화 진입/종료를 감지해
 *    window.__onPhoneCallState(true/false) 로 전달한다 (READ_PHONE_STATE 등 민감 권한 없음).
 *  · 통화 진입: 음성방 마이크 자동 음소거(대기) + 같은 방 라이더에게 시스템 알림 전송 → 스피커 섞임 방지
 *  · 통화 종료: 자동으로 마이크/오디오 복귀 + 복귀 알림 전송 */
function phoneCallActive() { return !!(S.phoneCall && S.phoneCall.active); }
function phoneCallNoticeText(name, state) {
  const nm = name || "라이더";
  return state === "on" ? `${nm}님이 전화 통화로 잠시 대기 중입니다` : `${nm}님이 전화 통화를 마치고 복귀했습니다`;
}
function handlePhoneCallState(inCall) {
  const on = !!inCall;
  if (on === phoneCallActive()) return;
  const now = Date.now();
  const myName = S.profile?.name || "라이더";
  if (on) {
    S.phoneCall = { active: true, since: now, prevMuted: !!(S.backend?.voice?.muted), inVoice: !!(S.backend?.voice?.in) };
    if (S.backend?.voice?.in && !S.backend.voice.muted) {
      try { S.backend.setVoiceMute(true); } catch (e) { /* ignore */ }
    }
    const ev = { t: "phone", id: uid("ph"), state: "on", from: S.profile?.id, name: myName, text: phoneCallNoticeText(myName, "on"), at: now };
    try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
    handleV3Event(ev);
    toast("📞 전화 통화 감지 — 음성방 마이크를 잠시 음소거하고 대기 알림을 보냈어요", "ok");
    try { vibrate([50, 40, 50]); } catch (e) { /* ignore */ }
    renderVoiceBar(); renderMapVoicePanel(); renderMapOverlays();
  } else {
    const prev = S.phoneCall || {};
    if (prev.inVoice && S.backend?.voice?.in && !prev.prevMuted) {
      try { S.backend.setVoiceMute(false); } catch (e) { /* ignore */ }
    }
    const ev = { t: "phone", id: uid("ph"), state: "off", from: S.profile?.id, name: myName, text: phoneCallNoticeText(myName, "off"), at: now };
    try { S.backend?.sendRaw?.(ev); } catch (e) { /* ignore */ }
    handleV3Event(ev);
    S.phoneCall = { active: false, until: now, since: 0, prevMuted: false, inVoice: false };
    toast("📞 전화 통화 종료 — 음성방 마이크 자동 복귀", "ok");
    renderVoiceBar(); renderMapVoicePanel(); renderMapOverlays();
  }
}
window.__onPhoneCallState = handlePhoneCallState;

function openVoiceSheet() {
  if (!S.room) { switchScreen("chat"); return; }
  const b = S.backend;
  const inVoice = !!(b && b.voice && b.voice.in);
  const muted = !!(b && b.voice && b.voice.muted);
  const aiOn = isAiNoiseCancelOn();
  openSheet({
    title: "음성 무전",
    desc: "AI 풍절음 제거(200Hz~3.5kHz 필터 + RNNoise)로 바이크 바람·엔진 소리를 줄이고 목소리만 선명하게",
    body: `
      <div class="btn-row" style="flex-direction:column;gap:8px">
        ${inVoice
          ? `<button class="btn btn-green btn-lg btn-block" type="button" id="vs-mute">${muted ? "🎙 마이크 켜기" : "🔇 마이크 끄기"}</button>
             <button class="btn btn-ghost btn-block" type="button" id="vs-ai">✨ AI 소음제거 ${aiOn ? "ON" : "OFF"}</button>
             <button class="btn btn-danger btn-block" type="button" id="vs-leave">음성방 나가기</button>`
          : `<button class="btn btn-green btn-lg btn-block" type="button" id="vs-join">🎧 실시간 음성방 참여</button>`}
        <button class="btn btn-ghost btn-block" type="button" id="vs-chat">💬 채팅·무전 화면으로 가기</button>
      </div>`,
    onMount(el, close) {
      const j = el.querySelector("#vs-join"); if (j) j.addEventListener("click", async () => { close(); await joinVoiceRoom(); });
      const m = el.querySelector("#vs-mute"); if (m) m.addEventListener("click", () => { toggleVoiceMute(); close(); openVoiceSheet(); });
      const l = el.querySelector("#vs-leave"); if (l) l.addEventListener("click", () => { leaveVoiceRoom(); close(); });
      const c = el.querySelector("#vs-chat"); if (c) c.addEventListener("click", () => { close(); switchScreen("chat"); });
      const ai = el.querySelector("#vs-ai"); if (ai) ai.addEventListener("click", () => { toggleAiNoiseFromUi(); close(); openVoiceSheet(); });
    },
  });
}

/* v4.0.4: LTE/5G 모바일 데이터 음성 연결 — 무료 TURN 중계 설정 시트 */
function openTurnSheet() {
  const cfg = loadTurnSettings();
  const sum = iceConfigSummary();
  const curTxt = cfg.customUrl ? "사용자 TURN 우선" : sum.metered ? "Metered TURN 사용 중" : `무료 공용 TURN(OpenRelay) ${sum.turn}개`;
  openSheet({
    title: "📡 음성 통화 TURN 중계 (LTE/5G)",
    desc: "모바일 데이터에서는 통신사 NAT 때문에 STUN만으로 연결이 안 될 수 있어 무료 TURN 중계를 함께 사용해요. 기본 무료 공용 TURN으로 연결이 잘 안 되면 Metered 무료 티어 키나 내 TURN 서버를 넣어 주세요.",
    body: `
      <div class="card tight flat" style="margin-bottom:10px">
        <div class="card-head" style="margin-bottom:4px"><h3>현재 ICE 구성</h3><span class="badge mint">STUN ${sum.stun} · TURN ${sum.turn}</span></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.6">${curTxt} · 통화 연결 중에는 연결 경로(${`P2P 직접`} ↔ TURN 중계)가 표시돼요.</div>
      </div>
      <div class="card tight flat" style="margin-bottom:10px">
        <div class="card-head" style="margin-bottom:6px"><h3>Metered 무료 티어 (월 20GB)</h3></div>
        <div class="field" style="margin-bottom:6px"><label for="turn-app">앱 이름 (예: myrider)</label><input type="text" id="turn-app" value="${esc(cfg.meteredApp || "")}" placeholder="metered.live 앱 이름" autocomplete="off"></div>
        <div class="field" style="margin-bottom:0"><label for="turn-key">API 키</label><input type="text" id="turn-key" value="${esc(cfg.meteredKey || "")}" placeholder="Metered 대시보드 API 키" autocomplete="off"></div>
      </div>
      <div class="card tight flat" style="margin-bottom:10px">
        <div class="card-head" style="margin-bottom:6px"><h3>내 TURN 서버 (coturn 등 · 선택)</h3></div>
        <div class="field" style="margin-bottom:6px"><label for="turn-url">주소</label><input type="text" id="turn-url" value="${esc(cfg.customUrl || "")}" placeholder="turn:내서버:3478" autocomplete="off"></div>
        <div class="field-row" style="align-items:flex-end">
          <div class="field" style="margin-bottom:0"><label for="turn-user">사용자</label><input type="text" id="turn-user" value="${esc(cfg.customUser || "")}" autocomplete="off"></div>
          <div class="field" style="margin-bottom:0"><label for="turn-cred">비밀번호</label><input type="text" id="turn-cred" value="${esc(cfg.customCred || "")}" autocomplete="off"></div>
        </div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary btn-block" type="button" id="turn-save">저장</button>
        <button class="btn btn-ghost btn-block" type="button" id="turn-reset">기본 무료 TURN으로 되돌리기</button>
      </div>`,
    onMount(el, close) {
      el.querySelector("#turn-save").addEventListener("click", async () => {
        saveTurnSettings({
          meteredApp: el.querySelector("#turn-app").value.trim(),
          meteredKey: el.querySelector("#turn-key").value.trim(),
          customUrl: el.querySelector("#turn-url").value.trim(),
          customUser: el.querySelector("#turn-user").value.trim(),
          customCred: el.querySelector("#turn-cred").value.trim(),
        });
        await prefetchMeteredTurn();
        const sm = iceConfigSummary();
        toast(`📡 TURN 설정 저장 — STUN ${sm.stun} · TURN ${sm.turn}`, "ok");
        close();
      });
      el.querySelector("#turn-reset").addEventListener("click", async () => {
        saveTurnSettings({});
        await prefetchMeteredTurn();
        toast("📡 기본 무료 공용 TURN으로 되돌렸어요", "ok");
        close();
      });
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
    const ic = c.iceServers || { stun: 0, turn: 0 };
    bar.innerHTML = `
      <span class="cb-ico" aria-hidden="true">📞</span>
      <div class="cb-txt">
        <div class="cb-main" id="call-status">${esc(c.peerName || "상대방")}님과 연결 중…</div>
        <div class="cb-sub" id="call-ice-hint">연결 중 · LTE/5G 모바일 데이터에선 무료 TURN 중계로 연결돼요 (TURN ${ic.turn}개) · 최대 10초</div>
      </div>
      <button class="btn btn-danger cb-btn" type="button" data-action="call-hangup" id="call-hangup">📵 취소</button>`;
  } else if (c.phase === "active") {
    bar.classList.add("active");
    const routeTxt = c.route === "relay" ? "TURN 중계" : c.route === "p2p" ? "P2P 직접" : "연결 확인 중";
    bar.innerHTML = `
      <span class="cb-live" aria-hidden="true"></span>
      <div class="cb-txt">
        <div class="cb-main" id="call-status">${esc(c.peerName || "통화")} · <span id="call-timer">${fmtCallClock(c.elapsedSec || 0)}</span></div>
        <div class="cb-sub" id="call-route-sub">${c.muted ? "🔇 음소거 중" : "🎙 마이크 켜짐"} · ${c.speaker ? "🔊 스피커 모드" : "🔈 기본 소리"} · 📡 ${routeTxt}</div>
      </div>
      <div class="cb-btns">
        <button class="cb-act ${c.muted ? "on" : ""}" type="button" data-action="call-mute" id="call-mute" aria-pressed="${c.muted ? "true" : "false"}">${c.muted ? "🔇 음소거" : "🔈 음소거"}</button>
        <button class="cb-act ${c.speaker ? "on" : ""}" type="button" data-action="call-speaker" id="call-speaker" aria-pressed="${c.speaker ? "true" : "false"}">${getSpeakerState().bluetooth ? "🎧 블루투스" : c.speaker ? "🔊 스피커 ON" : "🔊 스피커"}</button>
        <button class="cb-act danger" type="button" data-action="call-hangup" id="call-hangup">📵 통화 끊기</button>
      </div>`;
  }
}
function startCallTo(member) {
  if (!S.room) { toast("먼저 방에 참가해주세요.", "err"); return; }
  if (!S.hasChat) { toast("실시간 연결이 필요해요.", "err"); return; }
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
  if (!S.hasChat) { toast("실시간 연결이 필요해요.", "err"); return; }
  if (S.call && S.call.state.phase !== "idle") { toast("이미 통화 중이에요 — 아래 통화 바에서 끊을 수 있어요"); return; }
  const now = Date.now();
  const others = (S.state?.members || []).filter((m) => !m.me).map((m) => ({ ...m, id: m.id || m.from, online: m.online !== undefined ? m.online : now - (m.updatedAt || 0) < 16000 }));
  const online = others.filter((m) => m.online);
  if (!online.length) { toast("지금 온라인인 같은 방 라이더가 없어요.", "err"); return; }
  if (online.length === 1) { startCallTo(online[0]); return; }
  openSheet({
    title: "📞 음성 통화 걸기",
    desc: "",
    body: `<div class="call-pick-list">
      ${online.map((m) => `<button class="call-pick-row" type="button" data-action="call-member" data-id="${esc(m.id)}">
        ${avatarHTML(m, { cls: "avatar", size: 34 })}
        <span class="cp-main"><b>${esc(m.name)}</b><small>${esc(m.me ? "나" : (m.motion ? `${m.motion.emoji || ""} ${m.motion.label || ""}` : "온라인"))}</small></span>
        <span class="cp-go">📞 통화</span>
      </button>`).join("")}
    </div>
    `,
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
  setT("#d-steps", fmtInt(todayStepCount()));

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
      const dist = Math.round(a.distKm * 1000);
      $("#cam-alert-ico").textContent = "안내";
      $("#cam-alert-title").textContent = `전방 ${dist}m 안전운행 구간 · ${a.cam.name}`;
      const over = speed > a.cam.limit;
      camBox.classList.toggle("hot", over);
      $("#cam-alert-sub").textContent = `제한 ${a.cam.limit}km/h · ${over ? "속도를 줄이세요" : "안전 속도로 통과하세요"}`;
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
              ${avatarHTML(m, { cls: "avatar", size: 22 })}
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
/* v4.0.5: 교차인증 참여 라이더 목록/수 — 작성자 본인 제외 10명 이상이면 정식 인정(verified) */
function restVerifyList(r) {
  if (Array.isArray(r && r.verifications)) return r.verifications.filter((v) => v && v.id && v.id !== ((r && r.authorId) || ""));
  if (r && r.verifiedById && r.verifiedById !== r.authorId) return [{ id: r.verifiedById, name: r.verifiedByName || "라이더", at: r.verifiedAt || 0 }];
  return [];
}
function restVerifyCount(r) { return restVerifyList(r).length; }
function statusBadgeHTML(status, r) {
  if (status === "verified") {
    if (r && r.sample) return `<span class="badge green">✓ 공인 화장실</span>`;
    return `<span class="badge green">✓ 교차인증 (${CROSS_VERIFY_NEED}/${CROSS_VERIFY_NEED})</span>`;
  }
  if (status === "pending") return `<span class="badge yellow">확인 대기 (${Math.min(restVerifyCount(r || {}), CROSS_VERIFY_NEED)}/${CROSS_VERIFY_NEED})</span>`;
  if (status === "change_pending") return `<span class="badge blue">수정 확인 중</span>`;
  return `<span class="badge">${esc(STATUS_LABEL[status] || status)}</span>`;
}
/* v4.0.4 명예 보상: 교차인증을 통과한 화장실·현장 팁·안전 제보 카드에 최초 등록자를 영구 박제 */
function pioneerShortId(id) {
  const raw = String(id || "").replace(/^rider_/, "").replace(/[^A-Za-z0-9]/g, "");
  return (raw.slice(-4) || "—").toUpperCase();
}
function pioneerCreditHTML(id, name) {
  return `<div class="pioneer-line" title="10인 교차인증을 통과한 최초 등록자"><span class="pioneer-trophy" aria-hidden="true">🏆</span> 최초 개척자: <b class="pioneer-name">${esc(name || "라이더")}</b> <span class="pioneer-id">@${esc(pioneerShortId(id))}</span></div>`;
}
/* 👑 화장실 정보 공유왕 — 정확한 화장실 정보·비번을 등록하고 교차인증한 라이더 순위
 *  · 최초 등록자는 교차인증(✓ 인증완료) 1건당 큰 점수(+22)를 받아 상위권에서 추앙받는다.
 *  · 교차인증해 준 라이더도 점수(+6)를 받는다. */
function restroomKingBoard() {
  const rests = (S.state?.restrooms || []).filter((r) => r.status !== "hidden");
  const board = new Map();
  const get = (id, name) => {
    const key = id || name;
    if (!key) return null;
    if (!board.has(key)) board.set(key, { id: key, name: name || "라이더", created: 0, verifiedCards: 0, verifiedByMe: 0, changed: 0, score: 0, isMe: id === S.profile.id || name === S.profile.name });
    const e = board.get(key);
    if (name && (e.name === "라이더" || !e.name)) e.name = name;
    return e;
  };
  rests.forEach((r) => {
    const author = get(r.authorId, r.authorName);
    const verified = r.status === "verified" || r.status === "change_pending";
    if (author) {
      author.created += 1;
      if (r.status === "verified") { author.verifiedCards += 1; author.score += 22; } // 최초 개척자 · 교차인증 통과 보너스
      else if (r.status === "change_pending") author.score += 6;
      else author.score += 4;
    }
    const verifiers = new Map();
    if (r.verifiedById && r.verifiedById !== r.authorId) verifiers.set(r.verifiedById, r.verifiedByName || "라이더");
    (r.events || []).forEach((ev) => {
      if (ev && ev.by && ev.by !== r.authorId && ["verify", "change_verified", "confirm_change"].includes(ev.type)) verifiers.set(ev.by, ev.name || "라이더");
    });
    verifiers.forEach((vname, vid) => { const e = get(vid, vname); if (e) { e.verifiedByMe += 1; e.score += 6; } });
  });
  return [...board.values()].filter((e) => e.score > 0).sort((a, b) => b.score - a.score || b.verifiedCards - a.verifiedCards || b.created - a.created || a.name.localeCompare(b.name));
}
function restKingHTML() {
  const board = restroomKingBoard();
  const top = board.slice(0, 3);
  if (!top.length) return `<div class="rk-head"><span class="rk-title">👑 화장실 정보 공유왕</span><span class="rk-sub">첫 화장실 정보를 등록해 공유왕에 오르세요</span></div>`;
  return `<div class="rk-head"><span class="rk-title">👑 화장실 정보 공유왕</span><span class="rk-sub">등록·교차인증 순위</span></div>
    <div class="rk-list">${top.map((e, i) => `<div class="rk-row ${i === 0 ? "top1" : ""} ${e.isMe ? "me" : ""}" data-king-id="${esc(e.id)}">
      <span class="rk-medal" aria-hidden="true">${i === 0 ? "👑" : i === 1 ? "🥈" : "🥉"}</span>
      ${avatarHTML({ name: e.name, me: e.isMe, photo: photoOfMember(e.id) }, { cls: "avatar rk-av", size: 26 })}
      <span class="rk-main"><b>${esc(e.name)}${e.isMe ? " (나)" : ""}</b><small>등록 ${e.created} · 교차인증 ${e.verifiedByMe} · ${e.score}점</small></span>
      ${i === 0 ? '<span class="rk-crown">정보 공유왕</span>' : `<span class="rk-rank">${i + 1}위</span>`}
    </div>`).join("")}</div>`;
}
function renderRestKingCard() {
  const host = $("#rest-king-card");
  if (!host) return;
  const html = restKingHTML();
  if (host.dataset.sig !== html) { host.innerHTML = html; host.dataset.sig = html; }
}
function restCardHTML(r, near = true) {
  const revealed = S.revealed.has(r.id);
  const actor = currentActor();
  const isAuthor = r.authorId === actor.id;
  const isRequester = r.status === "change_pending" && r.changeById === actor.id;
  const sampleTag = r.sample ? ` <span class="badge" style="vertical-align:middle">샘플</span>` : "";
  let verifyLine = "";
  const vlist = restVerifyList(r);
  const vcnt = Math.min(vlist.length, CROSS_VERIFY_NEED);
  const iVerifiedRest = !isAuthor && vlist.some((v) => v.id === actor.id);
  if (r.status === "verified") verifyLine = `작성 <span class="who">${esc(r.authorName)}</span> · 교차인증 <span class="who">${r.sample ? "공인" : `${vcnt}/${CROSS_VERIFY_NEED}명`}</span> · ${fmtAgo(r.verifiedAt)}`;
  else if (r.status === "pending") verifyLine = `작성 <span class="who">${esc(r.authorName)}</span> · ${isAuthor ? `다른 라이더 ${CROSS_VERIFY_NEED}명이 확인하면 정식 인정돼요 (${vcnt}/${CROSS_VERIFY_NEED})` : `교차인증 ${vcnt}/${CROSS_VERIFY_NEED}명 — 번호가 맞는지 확인해 주세요`}`;
  else if (r.status === "change_pending") verifyLine = `번호 변경 요청 <span class="who">${esc(r.changeByName)}</span> · ${fmtAgo(r.changeAt)}${r.changeNote ? ` · “${esc(r.changeNote)}”` : ""}`;
  let changeBox = "";
  if (r.status === "change_pending") {
    changeBox = isRequester
      ? `<div class="rest-change-box">요청한 새 번호 <b>${esc(r.changePw)}</b> — 다른 라이더 1명이 확인하면 업데이트(재인증)돼요.</div>`
      : `<div class="rest-change-box">바뀐 번호로 요청됨: <b>${esc(r.changePw)}</b> · 확인을 누르면 번호가 업데이트되고 재인증돼요.</div>`;
  }
  const actions = [];
  if (r.status === "pending" && !isAuthor && !iVerifiedRest) actions.push(`<button class="btn btn-green btn-sm" type="button" data-action="verify" data-id="${r.id}">✓ 이 번호 맞아요 · 교차인증 (${vcnt}/${CROSS_VERIFY_NEED})</button>`);
  if (r.status === "verified") actions.push(`<button class="btn btn-ghost btn-sm" type="button" data-action="change-request" data-id="${r.id}">번호 바뀜 요청</button>`);
  if (r.status === "change_pending" && !isRequester) actions.push(`<button class="btn btn-green btn-sm" type="button" data-action="confirm-change" data-id="${r.id}">바뀐 번호 확인 (재인증)</button>`);
  actions.push(`<button class="btn btn-ghost btn-sm" type="button" data-action="share-rest" data-id="${r.id}">📤 공유하기</button>`);
  actions.push(`<button class="btn btn-danger btn-sm" type="button" data-action="report" data-id="${r.id}">🚨 허위·아님 신고</button>`);
  const distTxt = r._distKm != null ? ` <span class="sep">·</span> <b class="rest-dist">${fmtDistM(r._distKm)}</b>` : "";
  return `
    <article class="rest-card ${S.restHighlight === r.id ? "highlight" : ""}" data-rest-id="${r.id}" data-status="${r.status}" data-near="${near ? 1 : 0}">
      <div class="rest-top">
        <div style="flex:1;min-width:0">
          <div class="rest-name">${esc(r.name)}${sampleTag}</div>
          <div class="rest-meta">${r.floor ? esc(r.floor) + ` <span class="sep">·</span> ` : ""}${esc(CATEGORY_LABEL[r.category] || r.category)}${distTxt} <span class="sep">·</span> 출처: ${esc(r.sourcePlace)}</div>
        </div>
        ${statusBadgeHTML(r.status, r)}
      </div>
      <div class="rest-pw-row">
        <span class="rest-pw-label">비밀번호</span>
        <span class="rest-pw-value ${revealed ? "" : "masked"}">${revealed ? esc(r.password) : "••••"}</span>
        <button class="btn btn-ghost btn-sm" type="button" data-action="toggle-pw" data-id="${r.id}">${revealed ? "숨기기" : "번호 보기"}</button>
      </div>
      ${r.accessNote ? `<div class="rest-meta" style="margin-top:6px">이용 팁: ${esc(r.accessNote)}</div>` : ""}
      ${changeBox}
      ${r.status === "verified" ? pioneerCreditHTML(r.authorId, r.authorName) : ""}
      <div class="rest-verify-line">${verifyLine}</div>
      <div class="rest-actions">${actions.join("")}</div>
      <div class="false-report-note" data-false-report-note="rest">⚠️ ${FALSE_REPORT_NOTICE}</div>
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
  try { renderRestKingCard(); } catch (e) { /* ignore */ }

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
  if (S.mapRestNear) S.showRestPins = true;
  renderMapFabs();
  renderMapOverlays();
  toast(S.mapRestNear ? "🚻 지도에 내 주변 화장실만 표시해요" : "🚻 지도에 전체 화장실을 표시해요");
}
/* v4.0.4: 평상시 숨김 → 지도 [화장실] 버튼을 누르면 등록된 화장실 핀을 전부 노출 (다시 누르면 숨김)
 *  · 주유소(실시간 휘발유 가격)·배터리 스테이션 핀은 평상시에도 항상 기본 표시(ON) 유지 */
function toggleRestPins() {
  S.showRestPins = !S.showRestPins;
  if (!S.showRestPins) S.mapRestNear = false;
  renderMapFabs();
  renderMapOverlays();
  const n = (S.state?.restrooms || []).filter((r) => r.status !== "hidden").length;
  toast(S.showRestPins ? `🚻 화장실 핀 ${n}곳 표시 — 다시 누르면 숨겨요` : "🚻 화장실 핀을 숨겼어요");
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
    desc: "",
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
          <span class="cr-txt">지도에 내 주변 화장실만 표시</span>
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
    desc: "",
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

/* v4.0.3: 오늘 걸음 수 — 가속도/GPS 도보 판별(센서) 기반, 주행·수익 요약 카드에 1줄로 표시 */
function todayStepCount() {
  const tk = todayKey();
  if (!S.steps || S.steps.date !== tk) S.steps = { date: tk, count: 0, at: Date.now() };
  const nativeTotal = +(S.sensor?.stepsTotal || 0);
  if (nativeTotal > 0) S.steps.count = Math.max(S.steps.count, nativeTotal);
  return Math.max(0, Math.floor(S.steps.count || 0));
}
function tickSteps(now) {
  const tk = todayKey();
  if (!S.steps || S.steps.date !== tk) S.steps = { date: tk, count: 0, at: now };
  const dt = Math.min(3, Math.max(0, (now - (S.steps.at || now)) / 1000));
  S.steps.at = now;
  const rate = +S.sensor?.stepsPerMin || 0;
  // 도보 판별(stepsPerMin>0)일 때만 — 차량 속도가 높으면 걸음으로 세지 않음
  const speed = +(S.myPos?.speed || 0);
  if (rate > 0 && speed < 8) S.steps.count += (rate / 60) * dt;
  const nativeTotal = +(S.sensor?.stepsTotal || 0);
  if (nativeTotal > 0) S.steps.count = Math.max(S.steps.count, nativeTotal);
  return Math.floor(S.steps.count);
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
  const vBtn = $("#lg-vehicle-btn"); if (vBtn) vBtn.textContent = `차종: ${vehicleType() === "ev" ? "전기스쿠터 · " + currentBssLabel() : "내연기관 (휘발유) · 주유소 모드"} (변경)`;
  setT("#lg-points-val", `${fmtInt(S.mileage?.points || 0)}P`);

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
    desc: "상가·공용 화장실만 등록할 수 있어요.",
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
      <div class="chip-wrap quick-chips" id="rf-floor-quick" style="margin:-6px 0 10px">
        ${["1층 안쪽", "2층 계단 옆", "3층 엘리베이터 앞", "지하 1층 식당가", "야외 공원"].map((t) => `<button type="button" class="chip sm" data-rf-floor="${esc(t)}">${esc(t)}</button>`).join("")}
      </div>
      <div class="field">
        <label for="rf-source-place">안내받은 업장(가게) 이름 <span class="req">*</span></label>
        <input type="text" id="rf-source-place" maxlength="40" placeholder="예: 가락시장역 약국">
        <div class="hint">영수증·안내문·직원 안내 등 출처가 확인돼야 해요.</div>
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
      <div class="chip-wrap quick-chips" id="rf-pw-quick" style="margin:-6px 0 10px">
        ${["열림", "자유 이용", "0000*"].map((t) => `<button type="button" class="chip sm" data-rf-pw="${esc(t)}">${esc(t)}</button>`).join("")}
        <label class="chip sm gold-soft" for="rf-photo-input" id="rf-photo-btn">📷 안내문 사진 1장</label>
        <input type="file" id="rf-photo-input" accept="image/*" capture="environment" hidden>
      </div>
      <div class="photo-attach-note hidden" id="rf-photo-note">📷 사진 첨부됨 — 출처 확인 자동 체크 ✓</div>
      <div class="field">
        <label for="rf-note">이용 팁 (선택)</label>
        <input type="text" id="rf-note" maxlength="80" placeholder="예: 영수증 보여주고 이용">
      </div>
      <div class="chip-wrap quick-chips" id="rf-note-quick" style="margin:-6px 0 10px">
        ${["영수증 보여주고 이용", "음료 한 잔 구매 후 이용", "직원에게 말하면 열어줌", "키패드 옆에 번호"].map((t) => `<button type="button" class="chip sm" data-rf-note="${esc(t)}">+ ${esc(t)}</button>`).join("")}
      </div>
      <div class="field">
        <label>지도에서 위치 선택 <span class="req">*</span></label>
        <div class="mini-map" id="rf-map"></div>
        <div class="mini-map-note">지도를 눌러 위치를 옮길 수 있어요. 기본값은 지금 내 위치(또는 지도 중심)예요.</div>
      </div>
      <label class="check-row">
        <input type="checkbox" id="rf-source-check">
        <span class="cr-txt">영수증·안내문·직원 안내 등 출처 확인</span>
      </label>
      <label class="check-row">
        <input type="checkbox" id="rf-public-check">
        <span class="cr-txt">누구나 출입 가능한 상가·공용 화장실</span>
      </label>
      <div class="form-error hidden" id="rf-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="rf-submit">등록하기 (다른 라이더 확인 대기)</button>
      <p class="form-note">점주·관리자 요청 시 즉시 숨김 처리돼요.</p>`,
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
      // v4.0.4 원터치 UX: 위치·비번·이용팁 칩 한 번에 채우기 + 안내문 사진 1장으로 출처 자동 체크
      el.querySelectorAll("[data-rf-floor]").forEach((b) => b.addEventListener("click", () => { el.querySelector("#rf-floor").value = b.dataset.rfFloor; b.parentElement.querySelectorAll(".chip").forEach((x) => x.classList.toggle("on", x === b)); }));
      el.querySelectorAll("[data-rf-pw]").forEach((b) => b.addEventListener("click", () => { el.querySelector("#rf-password").value = b.dataset.rfPw; b.parentElement.querySelectorAll("[data-rf-pw]").forEach((x) => x.classList.toggle("on", x === b)); }));
      el.querySelectorAll("[data-rf-note]").forEach((b) => b.addEventListener("click", () => {
        const inp = el.querySelector("#rf-note");
        const cur = inp.value.trim();
        if (!cur.includes(b.dataset.rfNote)) inp.value = cur ? `${cur} · ${b.dataset.rfNote}` : b.dataset.rfNote;
        b.classList.add("on");
      }));
      const rfPhoto = el.querySelector("#rf-photo-input");
      if (rfPhoto) rfPhoto.addEventListener("change", () => {
        if (!rfPhoto.files || !rfPhoto.files[0]) return;
        el.querySelector("#rf-source-check").checked = true;
        el.querySelector("#rf-source-type").value = "sign";
        const note = el.querySelector("#rf-photo-note"); if (note) note.classList.remove("hidden");
        const btn = el.querySelector("#rf-photo-btn"); if (btn) btn.classList.add("on");
        const sp = el.querySelector("#rf-source-place");
        if (sp && !sp.value.trim()) sp.value = el.querySelector("#rf-name").value.trim() || "안내문 사진";
        toast("📷 안내문 사진 1장 첨부 — 출처 확인 자동 체크", "ok");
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
          toast(`등록 완료! 다른 라이더 ${CROSS_VERIFY_NEED}명이 교차인증하면 정식 인정돼요.`, "ok");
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
    message: `<b>${esc(r.name)}</b>의 비밀번호가 <b style="color:var(--blue);font-size:18px;letter-spacing:.08em">${esc(r.password)}</b>가 맞는지 확인해 주세요.<br><br>다른 라이더 <b>${CROSS_VERIFY_NEED}명 이상</b>이 교차인증하면 정식 인정(✓)돼요. (현재 ${restVerifyCount(r)}/${CROSS_VERIFY_NEED})<br><br>지인 담합·허위 제보 적발 또는 다수 '아님' 신고 시 적립 혜택·인정이 전액 환수됩니다.`,
    confirmText: "네, 맞아요 — 교차인증 참여",
    onConfirm: async () => {
      try {
        const res = await S.backend.verifyRestroom(id, currentActor());
        await refreshState();
        const cnt = res && res.verifyCount != null ? res.verifyCount : restVerifyCount(findRestroom(id) || {});
        if (res && res.verified) toast(`✓ 교차인증 완료 (${CROSS_VERIFY_NEED}/${CROSS_VERIFY_NEED}) — 정식 인정됐어요`, "ok");
        else toast(`✓ 교차인증 참여 (${cnt}/${CROSS_VERIFY_NEED}) — ${CROSS_VERIFY_NEED}명 이상 확인 시 정식 인정돼요`, "ok");
      }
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
      <p class="sheet-desc"><b>${esc(r.name)}</b>의 새 비밀번호를 알려주세요.</p>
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
    desc: "신고하면 모든 라이더에게 즉시 숨김 처리돼요.",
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
      <div class="chip-wrap quick-chips" id="ex-quick" style="margin:-6px 0 10px">
        ${(initialCat === "배터리" ? [3500, 5000, 10000] : initialCat === "주유" ? [10000, 15000, 18000, 20000] : [1000, 3000, 5000, 10000]).map((v) => `<button type="button" class="chip sm" data-ex-quick="${v}">+${fmtInt(v)}원</button>`).join("")}
      </div>
      <div class="field"><label for="ex-memo">메모 (선택)</label><input type="text" id="ex-memo" maxlength="40" placeholder="예: ${initialCat === "주유" ? "오금 SK주유소" : initialCat === "배터리" ? "쿠루 G.Station 정기권" : "내용"}" value="${esc(prefill.memo || "")}"></div>
      <div class="form-error hidden" id="ex-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="ex-submit">기록하기</button>`,
    onMount(el, close) {
      el.querySelectorAll("[data-ex-cat]").forEach((b) => b.addEventListener("click", () => {
        el.querySelectorAll("[data-ex-cat]").forEach((x) => x.classList.toggle("on", x === b));
        el.querySelector("#ex-cat").value = b.dataset.exCat;
      }));
      // v4.0.4 원터치 UX: 금액 칩 한 번에 더하기 (+1,000원 등)
      el.querySelectorAll("[data-ex-quick]").forEach((b) => b.addEventListener("click", () => {
        const inp = el.querySelector("#ex-amount");
        inp.value = String((Number(inp.value) || 0) + Number(b.dataset.exQuick || 0));
        b.classList.add("on");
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
    desc: "",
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
  a.href = url; a.download = `맥시멈라이더_운행장부_${todayKey()}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast("운행 장부 CSV를 내려받았어요", "ok");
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
  const demoActorOpts = S.mode === "demo"
    ? `<div class="field">
        <label for="st-actor">라이더 전환</label>
        <select id="st-actor">
          <option value="">나 (${esc(S.profile.name)})</option>
          ${SIM_RIDERS.map((r) => `<option value="${r.id}" ${S.demoActorId === r.id ? "selected" : ""}>${esc(r.name)} (${esc(r.bike)})</option>`).join("")}
        </select>
      </div>` : "";

  openSheet({
    title: "설정",
    body: `
      <div class="st-photo-row">
        <div class="st-avatar" id="st-avatar">${avatarHTML({ name: S.profile.name, photo: S.profile.photo || "", me: true }, { cls: "avatar", size: 58 })}</div>
        <div class="st-photo-btns">
          <div class="st-photo-title">프로필 사진 <span>지도 핀·채팅·음성채팅에 표시</span></div>
          <div class="st-photo-actions">
            <label class="btn btn-ghost btn-sm" for="st-photo-input" id="st-photo-btn">📷 사진 변경</label>
            <input type="file" id="st-photo-input" accept="image/*" hidden>
            <button class="btn btn-ghost btn-sm ${S.profile.photo ? "" : "hidden"}" type="button" id="st-photo-clear">기본 아바타</button>
          </div>
          <div class="st-photo-hint">카메라·갤러리 선택 → 128×128 JPEG 경량 압축 저장</div>
        </div>
      </div>
      <div class="field"><label for="st-name">라이더 이름</label><input type="text" id="st-name" maxlength="12" value="${esc(S.profile.name)}"></div>
      <div class="field"><label for="st-bike">바이크</label><input type="text" id="st-bike" maxlength="20" value="${esc(S.profile.bike || "")}" placeholder="예: PCX 125"></div>
      <button class="btn btn-ghost btn-sm" type="button" id="st-save-profile" style="margin-bottom:14px">프로필 저장</button>
      <div class="card tight flat st-invite-card" style="margin-top:12px">
        <div class="card-head" style="margin-bottom:6px"><h3>🔗 초대 · 내 QR</h3><span class="sub">1초 초대</span></div>
        <div class="btn-row">
          <button class="btn btn-primary btn-sm btn-block" type="button" data-action="copy-invite-link" id="st-invite-copy">🔗 초대 링크 복사</button>
          <button class="btn btn-ghost btn-sm btn-block" type="button" data-action="show-my-qr" id="st-show-qr">▦ 내 QR 보기</button>
        </div>
        <div class="hint" style="margin-top:6px">상대가 링크·QR을 열면 온보딩 후 내 무전방에 자동 입장해요.</div>
      </div>

      <div class="card tight flat" style="margin-bottom:12px">
        <div class="card-head" style="margin-bottom:6px"><h3>화면·소리</h3></div>
        <label class="check-row" style="margin-bottom:6px">
          <input type="checkbox" id="st-theme" ${S.settings.theme === "dark" ? "checked" : ""}>
          <span class="cr-txt">야간 모드</span>
        </label>
        <label class="check-row" style="margin-bottom:6px">
          <input type="checkbox" id="st-autoplay" ${S.settings.autoPlay ? "checked" : ""}>
          <span class="cr-txt">무전 자동 재생</span>
        </label>
        <label class="check-row" style="margin-bottom:2px">
          <input type="checkbox" id="st-ainoise" ${S.settings.aiNoiseCancel !== false ? "checked" : ""}>
          <span class="cr-txt">AI 노이즈 캔슬링</span>
        </label>
        <div class="hint" style="margin-top:0">바이크 풍절음·엔진 소리를 줄여요 — 200Hz~3.5kHz 풍절음 필터 + RNNoise(WASM) · 마이크 원음은 기기 밖으로 나가지 않아요</div>
      </div>

      <div class="card tight flat" style="margin-bottom:12px">
        <div class="card-head" style="margin-bottom:6px"><h3>안전·차종</h3></div>
        <label class="check-row" style="margin-bottom:6px">
          <input type="checkbox" id="st-uisound" ${S.settings.uiSound !== false ? "checked" : ""}>
          <span class="cr-txt">효과음</span>
        </label>
        <label class="check-row" style="margin-bottom:8px">
          <input type="checkbox" id="st-camsound" ${S.settings.cameraSound !== false ? "checked" : ""}>
          <span class="cr-txt">안전운행 음성 안내</span>
        </label>
        <label class="check-row" style="margin-bottom:6px">
          <input type="checkbox" id="st-overlay-auto" ${S.settings.overlayAuto !== false ? "checked" : ""}>
          <span class="cr-txt">운행 시작 시 플로팅 자동 표시</span>
        </label>
        <div class="hint" style="margin-top:0;margin-bottom:8px">운행 시작 → 플로팅 위젯 자동 ON · 운행 종료 → 자동 OFF (배민·쿠팡 위 표시)</div>
        <div class="btn-row" style="margin-bottom:8px">
          <button class="btn btn-ghost btn-sm" type="button" id="st-vehicle">차종: ${vehicleLabel()} · ${vehicleType() === "ev" ? esc(currentBssLabel()) : "주유소"}</button>
          <button class="btn btn-ghost btn-sm" type="button" id="st-overlay">🪟 플로팅: ${S.settings.overlayOn ? "ON" : "OFF"}</button>
        </div>
        <div class="btn-row" style="margin-bottom:4px">
          <button class="btn btn-ghost btn-sm btn-block" type="button" id="st-turn">📡 통화 TURN 중계 (LTE/5G) · ${iceConfigSummary().custom ? "사용자 TURN" : iceConfigSummary().metered ? "Metered TURN" : "무료 공용 TURN " + iceConfigSummary().turn + "개"}</button>
        </div>
      </div>

      <div class="card tight flat" style="margin-bottom:12px">
        <div class="card-head" style="margin-bottom:6px"><h3>영업일·운행 장부</h3></div>
        <div class="field" style="margin-bottom:0">
          <label for="st-cutoff">영업일 시작</label>
          <select id="st-cutoff">
            ${BIZ_CUTOFFS.map((c) => `<option value="${c}" ${bizCutoff() === c ? "selected" : ""}>${c === 0 ? "00:00 (자정 마감)" : `${String(c).padStart(2, "0")}:00 시작 (${String(c - 1).padStart(2, "0")}:59 마감)`}</option>`).join("")}
          </select>
          <div class="hint">06:00~05:59는 전날 영업일로 묶여요.</div>
        </div>
      </div>

      ${demoActorOpts}

      <div class="card tight flat" id="app-info-card">
        <div class="card-head" style="margin-bottom:6px"><h3>앱 정보</h3><span class="sub">맥시멈라이더 · MXM Systems</span></div>
        <div class="sub legal-lines">
          <div>· 개인정보를 별도 수집·외부 이용하지 않으며 모든 주행·수익 기록은 기기 내부에만 저장됩니다.</div>
          <div>· 위치·마이크·알림 접근·사진 저장 권한은 앱 기능 제공 목적에만 사용되며, 위치는 운행 중 같은 그룹 라이더에게만 공유됩니다. (알림 접근은 금액·플랫폼 확인 전용이며 화면 제어·대리 클릭은 사용하지 않습니다.)</div>
          <div>· 상가·공용 화장실만 등록 가능하며 주거지·출입금지 구역은 차단되고, 점주·관리자 요청 시 즉시 숨김 처리됩니다.</div>
        </div>
        <a class="btn btn-ghost btn-sm btn-block" href="./privacy.html" style="margin-top:8px">📄 개인정보처리방침 보기</a>
        <div class="st-ver">v${APP_VERSION}</div>
        <div class="st-credit">Engineered by MXM Systems · 배부장</div>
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
      const aiChk = el.querySelector("#st-ainoise");
      if (aiChk) aiChk.addEventListener("change", (e) => {
        S.settings.aiNoiseCancel = e.target.checked;
        saveJSON(LS.settings, S.settings);
        setAiNoiseCancel(S.settings.aiNoiseCancel);
        toast(S.settings.aiNoiseCancel ? "✨ AI 노이즈 캔슬링 ON — 풍절음을 줄이고 목소리만 선명하게" : "AI 노이즈 캔슬링 OFF — 원음으로 전송해요");
      });
      const phIn = el.querySelector("#st-photo-input");
      if (phIn) phIn.addEventListener("change", async () => {
        const f = phIn.files && phIn.files[0];
        if (!f) return;
        try {
          const url = await compressAvatarFile(f);
          setProfilePhoto(url);
          toast("📷 프로필 사진을 등록했어요 (128×128 JPEG 경량)", "ok");
          close(); openSettings();
        } catch (e) { toast(e.message || "사진을 등록하지 못했어요", "err"); }
      });
      const phClr = el.querySelector("#st-photo-clear");
      if (phClr) phClr.addEventListener("click", () => {
        setProfilePhoto("");
        toast("기본 이니셜 아바타로 돌아왔어요");
        close(); openSettings();
      });
      const turnBtn = el.querySelector("#st-turn");
      if (turnBtn) turnBtn.addEventListener("click", () => { close(); openTurnSheet(); });
      el.querySelector("#st-uisound").addEventListener("change", (e) => {
        S.settings.uiSound = e.target.checked; saveJSON(LS.settings, S.settings);
        if (e.target.checked) sfx("double");
        toast(S.settings.uiSound ? "🔊 효과음 ON — 웰컴 차임·버튼 틱·알림 톤" : "🔇 효과음 OFF");
      });
      el.querySelector("#st-camsound").addEventListener("change", (e) => {
        S.settings.cameraSound = e.target.checked; saveJSON(LS.settings, S.settings);
        toast(S.settings.cameraSound ? "🔊 안전운행 음성 안내 ON — 안전운행 주의 구간을 음성으로 알려드려요" : "🔇 안전운행 음성 안내 OFF");
      });
      el.querySelector("#st-vehicle").addEventListener("click", () => { close(); openVehicleSheet(); });
      el.querySelector("#st-overlay").addEventListener("click", () => { close(); toggleMapOverlay(); });
      const oa = el.querySelector("#st-overlay-auto");
      if (oa) oa.addEventListener("change", (e) => {
        S.settings.overlayAuto = e.target.checked; saveJSON(LS.settings, S.settings);
        toast(S.settings.overlayAuto ? "🪟 운행 시작 시 플로팅 위젯 자동 표시 ON" : "🪟 플로팅 자동 표시 OFF — 필요할 때 직접 켜요");
      });
      const actorSel = el.querySelector("#st-actor");
      if (actorSel) actorSel.addEventListener("change", () => {
        S.demoActorId = actorSel.value || null;
        if (S.demoActorId) localStorage.setItem(LS.actor, S.demoActorId); else localStorage.removeItem(LS.actor);
        toast(S.demoActorId ? `${currentActor().name}(으)로 행동해요` : "내 이름으로 돌아왔어요");
        close();
        renderLive();
      });
    },
  });
}

/* ════════════════════════ 이벤트 바인딩 ════════════════════════ */
function bindStatic() {
  // 탭바
  $$(".tab-btn").forEach((b) => b.addEventListener("click", () => { if (b.id === "tab-settings") { openSettings(); return; } if (b.dataset.screen) switchScreen(b.dataset.screen); }));
  $("#btn-settings").addEventListener("click", openSettings);
  $("#btn-theme").addEventListener("click", toggleTheme);
  bindDriveToggle();
  $("#alert-banner-close").addEventListener("click", hideAlertBanner);
  const sosFab = $("#fab-sos");
  if (sosFab) {
    // v4.0.3: SOS 5초 홀드 — 누르는 동안 5→4→3→2→1 카운트다운 + 원형 게이지, 5초 전에 떼면 즉시 안전 취소
    let sosHoldT = null, sosHoldStart = 0, sosFired = false;
    const sosReset = () => { if (sosHoldT) { clearInterval(sosHoldT); sosHoldT = null; } sosFab.classList.remove("holding"); sosFab.style.removeProperty("--hold-p"); sosFab.innerHTML = '<span class="fab-sos-txt">SOS</span>'; };
    const sosTick = () => {
      const el = Date.now() - sosHoldStart; const p = Math.min(1, el / 5000);
      sosFab.style.setProperty("--hold-p", `${Math.round(p * 360)}deg`);
      sosFab.innerHTML = `<span class="fab-sos-txt">${Math.max(1, Math.ceil((5000 - el) / 1000))}</span>`;
      if (el >= 5000) { sosFired = true; sosReset(); if (S.sos.active) openSosSheet(); else sendSosNow("other"); }
    };
    sosFab.addEventListener("pointerdown", (e) => { e.preventDefault(); sosFired = false; sosHoldStart = Date.now(); sosFab.classList.add("holding"); sosTick(); sosHoldT = setInterval(sosTick, 80); });
    sosFab.addEventListener("pointerup", () => {
      if (!sosHoldT) return;
      const el = Date.now() - sosHoldStart; const wasFired = sosFired;
      sosReset();
      if (wasFired) return;
      if (el < 600) openSosSheet(); // 짧은 탭 = SOS 이유 선택 시트 (홀드 전에는 발송되지 않음)
      else toast("SOS 취소됨 — 5초 이상 꾹 눌러야 발동돼요");
    });
    sosFab.addEventListener("pointercancel", sosReset);
    sosFab.addEventListener("pointerleave", () => { if (sosHoldT && !sosFired) { sosReset(); toast("SOS 취소됨"); } });
    sosFab.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !S.sos.active) { e.preventDefault(); openSosSheet(); } });
  }
  const sosBannerBtn = $("#sos-banner-map"); if (sosBannerBtn) sosBannerBtn.addEventListener("click", onSosBannerAction);
  const sosBannerClose = $("#sos-banner-close"); if (sosBannerClose) sosBannerClose.addEventListener("click", hideSosBanner);
  const tipAdd = $("#btn-tip-add"); if (tipAdd) tipAdd.addEventListener("click", () => openTipForm());
  const hubNoti = $("#hub-noti-btn"); if (hubNoti) hubNoti.addEventListener("click", () => openNativePermSheet("noti"));
  const hubOverlay = $("#hub-overlay-btn"); if (hubOverlay) hubOverlay.addEventListener("click", openOverlaySheet);
  const hubSensor = $("#hub-sensor-btn"); if (hubSensor) hubSensor.addEventListener("click", openSensorSheet);
  const hubSettings = $("#hub-settings-btn"); if (hubSettings) hubSettings.addEventListener("click", openSettings);

  // 지도 빈 상태 / FAB
  $("#btn-room-create").addEventListener("click", openCreateRoom);
  $("#btn-room-join").addEventListener("click", () => openJoinRoom());
  const fabMore = $("#fab-more"); if (fabMore) fabMore.addEventListener("click", toggleMapTools);
  const mtClose = $("#map-tools-close"); if (mtClose) mtClose.addEventListener("click", () => setMapTools(false));
  if (mapView.map) mapView.map.on("click", () => { if (S.mapToolsOpen) setMapTools(false); });
  $("#fab-me").addEventListener("click", () => {
    // v4.0.1: 🎯 한 번 누르면 수동 조작에서 자동 맞춤으로 복귀하고 방 전체를 한 화면에 맞춘다
    if (S.myPos || mapView.fitInfo().count > 0) { switchScreen("map"); fitAllOnMap(); renderMapFabs(); }
    else if (!S.driving) toast("상단 ‘운행 종료’ 버튼을 눌러 운행을 시작하면 내 위치가 표시돼요");
    else toast("위치를 찾는 중이에요…");
  });
  $("#fab-geo").addEventListener("click", openGeofenceList);
  $("#fab-rest").addEventListener("click", toggleRestPins); // v4.0.4: 화장실 핀 토글(평상시 숨김)
  $("#fab-cam").addEventListener("click", () => {
    S.settings.showCameras = !S.settings.showCameras;
    saveJSON(LS.settings, S.settings);
    renderMapFabs();
    renderMapOverlays();
    toast(S.settings.showCameras ? "🛡️ 안전운행 구간 표시를 켰어요" : "안전운행 구간 표시를 껐어요");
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
    if (act === "sos-open" || b.id === "fab-sos" || b.id === "btn-sos") { sfx("sos"); return; }
    if (act === "bike-vote") { sfx("double"); return; }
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
  const chatMealBtn = $("#btn-chat-meal"); if (chatMealBtn) chatMealBtn.addEventListener("click", () => openFoodFunSheet());
  const chatMoreBtn = $("#btn-chat-more"); if (chatMoreBtn) chatMoreBtn.addEventListener("click", openChatMoreSheet);
  // v4.0.4: 음성 활성(말하는 중) 변화 → 음성 패널 골드 링 실시간 갱신
  try { onVoiceActivity(() => { if (S.backend && S.backend.voice && S.backend.voice.in) { if (S.screen === "chat") renderVoiceBar(); else if (S.screen === "map") renderMapVoicePanel(); } }); } catch (e) { /* ignore */ }
  const chatRec = $("#btn-chat-record"); if (chatRec) chatRec.addEventListener("click", () => openFriendCompare());
  try { bindPermGate(); } catch (e) { /* ignore */ }
  // v4.0.5: 디스코드식 참여자별 음량 슬라이더(드래그 중 재렌더 없이 실시간 적용) · 개별 음소거
  document.addEventListener("input", (e) => { const el = e.target && e.target.closest ? e.target.closest("[data-vp-vol]") : null; if (el) applyParticipantVolume(el.dataset.vpVol, Number(el.value)); });
  document.addEventListener("click", (e) => { const mb = e.target && e.target.closest ? e.target.closest("[data-vp-vol-mute]") : null; if (mb) { e.preventDefault(); e.stopPropagation(); toggleParticipantMute(mb.dataset.vpVolMute); } }, true);
  try { bindMapChat(); } catch (e) { /* ignore */ }
  const fabSafety = $("#fab-safety"); if (fabSafety) fabSafety.addEventListener("click", () => openSafetyQuickSheet());
  const qDrive = $("#q-drive"); if (qDrive) qDrive.addEventListener("click", () => { if (S.driving) stopDrivingConfirm(); else toggleDriving(); });
  const qFilter = $("#q-filter"); if (qFilter) qFilter.addEventListener("click", () => {
    openSheet({
      title: "지도 핀 필터",
      desc: "주행 중 필요한 핀만 한 번에 켜고 꺼요",
      body: `<div class="sq-grid">
        <button class="sq-btn" type="button" data-qf="places"><span class="sq-dot" aria-hidden="true"></span><b>${vehicleType() === "ev" ? "배터리 스테이션" : "주유소 가격"}</b></button>
        <button class="sq-btn" type="button" data-qf="rest"><span class="sq-dot" aria-hidden="true"></span><b>화장실</b></button>
        <button class="sq-btn" type="button" data-qf="maint"><span class="sq-dot" aria-hidden="true"></span><b>정비소·시세</b></button>
        <button class="sq-btn" type="button" data-qf="hazard"><span class="sq-dot" aria-hidden="true"></span><b>안전제보</b></button>
      </div>`,
      onMount(el, close) {
        el.querySelectorAll("[data-qf]").forEach((b) => b.addEventListener("click", () => {
          const w = b.dataset.qf;
          if (w === "places") { close(); toggleMapPlaces(); }
          else if (w === "rest") { close(); toggleMapNearRest(); openNearRestSheet(); }
          else if (w === "maint") { close(); openBikeSheet(); }
          else if (w === "hazard") { close(); openSafetyQuickSheet(); }
        }));
      },
    });
  });
  const sendChat = async () => {
    const input = $("#chat-input");
    const text = input.value.trim();
    if (!text) return;
    if (!S.hasChat) { toast("실시간 연결이 필요해요.", "err"); return; }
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
    else if (act === "toggle-ai-noise") toggleAiNoiseFromUi();
    else if (act === "toggle-speaker") toggleVoiceSpeakerUi();
    else if (act === "music-toggle") S.musicStation?.togglePlay();
    else if (act === "open-music-sheet") openMusicSheet();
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
    else if (act === "open-foodfun" || act === "open-meal") openFoodFunSheet();
    else if (act === "sos-open") openSosSheet();
    else if (act === "open-maint") openMaintSheet();
    else if (act === "open-weather") openWeatherSheet();
    else if (act === "open-tips") { S.restTab = "building"; switchScreen("restroom"); }
    else if (act === "open-ledger") { S.driveTab = "ledger"; switchScreen("drive"); setTimeout(() => { const c = $("#biz-day-card") || $("#ledger-panel"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120); }
    else if (act === "fit-all") fitAllOnMap();
    else if (act === "toggle-exclude") {
      const d = S.ledger.deliveries.find((x) => x.id === id);
      if (d) { d.excluded = !d.excluded; saveLedger(); renderLedger(); renderHub(); updateOverlayStats(); toast(d.excluded ? "오배달·취소로 합산에서 제외했어요" : "다시 합산에 포함했어요"); }
    }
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
    else if (act === "tip-verify") castTipVerify(id);
    else if (act === "tip-report") castTipReport(id);
    else if (act === "share-rest") shareRestroomCard(id);
    else if (act === "share-tip") shareTipCard(id);
    else if (act === "show-my-qr") openMyQrSheet();
    else if (act === "copy-invite-link") { const link = inviteLink(); copyText(link).then((ok) => toast(ok ? "🔗 초대 링크를 복사했어요 — 카톡에 붙여넣기만 하면 끝!" : "복사하지 못했어요", ok ? "ok" : "err")); }
    else if (act === "tip-map") focusTipOnMap(id);
    else if (act === "maint-done") openMaintDoneForm(el.dataset.key);
    else if (act === "maint-record") openMaintDoneForm(el.dataset.key);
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
/* v4.0.5 어뷰징 방지: 라이더 현장 팁 교차인증 — 다른 라이더 10명 이상 [✓ 맞아요 · 인증하기] = 정식 인정
 *  · 지인 담합·허위 제보 적발 또는 다수 '아님' 신고(10표 이상) 시 적립 혜택·인정 전액 환수 */
const TIP_VERIFY_MILEAGE = 3;   // 인증해 준 라이더 1인당
const TIP_VERIFIED_MILEAGE = 5; // 내 팁이 10인 교차인증으로 정식 인정됐을 때 작성자
const TIP_VERIFY_NEED = CROSS_VERIFY_NEED;
function tipVerifyCount(t) { return (t && Array.isArray(t.verifiedBy)) ? t.verifiedBy.length : 0; }
function isTipVerified(t) { return !!(t && !t.quashed && tipVerifyCount(t) >= TIP_VERIFY_NEED); }
function tipsFromMessages() {
  const seen = new Set(); const out = [];
  for (const m of (S.backend?.messages || [])) {
    if (m.kind !== "tip" || seen.has(m.id)) continue;
    seen.add(m.id);
    const verifiedBy = Array.isArray(m.verifiedBy) ? m.verifiedBy : [];
    out.push({
      id: m.id, from: m.from, place: m.place, category: m.category, lat: m.lat, lng: m.lng, note: m.note, photo: m.photo || "", name: m.name, at: m.at,
      verifiedBy, verified: !!(m.verified || verifiedBy.length >= TIP_VERIFY_NEED), verifiedAt: m.verifiedAt || null, verifyCount: verifiedBy.length, needCount: TIP_VERIFY_NEED, quashed: !!m.quashed,
    });
  }
  return out;
}
function applyTipVerify(p) {
  if (!p || !p.tipId) return null;
  const m = (S.backend?.messages || []).find((x) => x.kind === "tip" && x.id === p.tipId);
  if (!m) return null;
  if (p.from === m.from) return { ok: false, reason: "self" };
  if (!Array.isArray(m.verifiedBy)) m.verifiedBy = [];
  if (m.verifiedBy.some((x) => x.id === p.from)) return { already: true, msg: m };
  m.verifiedBy.push({ id: p.from, name: p.name || "라이더", at: p.at || Date.now() });
  const cnt = m.verifiedBy.length;
  const first = cnt >= TIP_VERIFY_NEED && !m.verified;
  if (cnt >= TIP_VERIFY_NEED) { m.verified = true; m.verifiedAt = p.at || Date.now(); }
  try { S.backend._saveMessages?.(); } catch (e) { /* ignore */ }
  return { ok: true, first, msg: m, count: cnt, need: TIP_VERIFY_NEED };
}
async function castTipVerify(tipId) {
  if (!S.room) { toast("먼저 방에 참가해주세요", "err"); return { ok: false }; }
  const m = (S.backend?.messages || []).find((x) => x.kind === "tip" && x.id === tipId);
  if (!m) return { ok: false };
  if (m.from === S.profile.id) { toast(`내가 올린 팁은 다른 라이더 ${TIP_VERIFY_NEED}명이 인증해야 정식 인정돼요 — 10인 교차인증`, "err"); return { ok: false, reason: "self" }; }
  if (isTipVerified(m)) { toast("이미 ✓ 교차인증 완료된 팁이에요"); return { ok: false, reason: "already" }; }
  if (Array.isArray(m.verifiedBy) && m.verifiedBy.some((x) => x.id === S.profile.id)) { toast("이미 교차인증에 참여했어요"); return { ok: false, reason: "already-me" }; }
  const ev = { t: "tipv", tipId, v: 1, verify: true, from: S.profile.id, name: S.profile.name, at: Date.now() };
  applyTipVote(ev);
  const res = applyTipVerify(ev);
  try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
  if (res && res.ok) {
    awardMileage(TIP_VERIFY_MILEAGE, `건물 팁 교차인증 참여 (${m.place || "현장 팁"})`);
    if (res.first) toast(`✓ 10인 교차인증 완료 — '${m.place || "현장 팁"}' 정식 팁으로 승격 (+${TIP_VERIFY_MILEAGE}P)`, "ok");
    else toast(`✓ 교차인증 참여 (${res.count}/${TIP_VERIFY_NEED}) — ${TIP_VERIFY_NEED}명 이상 인증 시 정식 인정 (+${TIP_VERIFY_MILEAGE}P)`, "ok");
  }
  renderBuildingTips();
  if (S.screen === "chat") renderChat();
  if (S.screen === "map") renderMapOverlays();
  return res || { ok: true };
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
async function castTipReport(tipId) {
  const m = (S.backend?.messages || []).find((x) => x.kind === "tip" && x.id === tipId);
  if (!m) return;
  if (m.from === S.profile.id) { toast("내가 올린 팁은 스스로 신고할 수 없어요", "err"); return; }
  await castTipVote(tipId, -1);
  const ev = { t: "tipv", tipId, v: -1, report: true, from: S.profile.id, name: S.profile.name, at: Date.now() };
  try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
  toast("🚨 허위·아님 신고 접수 — 다수 '아님' 신고 또는 지인 담합 적발 시 인정·적립 혜택이 전액 환수됩니다", "ok");
}
async function castTipVote(tipId, v) {
  if (!S.room) { toast("먼저 방에 참가해주세요", "err"); return; }
  const cur = (S.tipVotes[tipId] || {})[S.profile.id] || 0;
  const next = cur === v ? 0 : v;
  const ev = { t: "tipv", tipId, v: next, from: S.profile.id, name: S.profile.name, at: Date.now() };
  applyTipVote(ev);
  try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
  const vv = tipVotesFor(tipId);
  // v4.0.5: 다수 '아님' 신고(10표 이상) → 인정·혜택 환수 처리
  const tm = (S.backend?.messages || []).find((x) => x.kind === "tip" && x.id === tipId);
  if (tm && vv.down >= CROSS_VERIFY_NEED && !tm.quashed) {
    tm.quashed = true; tm.verified = false;
    try { S.backend._saveMessages?.(); } catch (e) { /* ignore */ }
    toast("🚨 다수 '아님' 신고로 인정·적립 혜택이 환수됐어요", "err");
  }
  renderBuildingTips();
  if (S.screen === "chat") renderChat();
  if (S.screen === "map") renderMapOverlays();
  toast(next === 1 ? `👍 추천 — 이 팁 ${vv.up}표` : next === -1 ? `👎 비추천 — 이 팁 ${vv.down}표` : "투표를 취소했어요");
}
function tipCardHTML(t) {
  const cat = TIP_CAT[t.category] || TIP_CAT.other;
  const v = tipVotesFor(t.id);
  let d = t._distKm != null ? t._distKm : null;
  if (d == null && t.lat != null) { const a = restAnchor(); if (a) d = haversineKm(a.lat, a.lng, t.lat, t.lng); }
  const verified = isTipVerified(t);
  const vcnt = Math.min(tipVerifyCount(t), TIP_VERIFY_NEED);
  const iVerifiedTip = Array.isArray(t.verifiedBy) && t.verifiedBy.some((x) => x.id === S.profile.id);
  const badge = verified
    ? `<span class="tip-badge verified" data-tip-status="verified">✓ 교차인증 (${TIP_VERIFY_NEED}/${TIP_VERIFY_NEED})</span>`
    : `<span class="tip-badge pending" data-tip-status="pending">확인 대기 (${vcnt}/${TIP_VERIFY_NEED})</span>`;
  const canVerify = !verified && !t._fromMe && !iVerifiedTip;
  return `<article class="tip-card2 ${verified ? "verified" : "pending"}" data-tip-id="${esc(t.id)}" data-tip-verified="${verified ? "1" : "0"}">
    <div class="tip2-head">
      <div class="tip2-ico">${cat.emoji}</div>
      <div style="flex:1;min-width:0">
        <div class="tip2-title-row"><div class="tip2-place">${esc(t.place || "건물")}</div>${badge}</div>
        <div class="tip2-cat">${esc(cat.label)}${d != null ? ` · <b class="tip-dist">${fmtDistM(d)}</b>` : ""} · ${esc(t.name || "라이더")}${t._fromMe ? " (나)" : ""}${verified && Array.isArray(t.verifiedBy) && t.verifiedBy.length ? ` · 인증 ${esc(t.verifiedBy.map((x) => x.name || "라이더").join(", "))}` : ""}</div>
      </div>
    </div>
    ${t.note ? `<div class="tip2-note">${esc(t.note)}</div>` : ""}
    ${t.photo ? `<div class="tip2-photo"><img src="${esc(t.photo)}" alt="현장 사진"></div>` : ""}
    ${verified ? pioneerCreditHTML(t.from, t.name) : ""}
    ${!verified ? `<div class="tip-wait-line">${t._fromMe ? `다른 라이더 ${TIP_VERIFY_NEED}명이 [맞아요 · 인증하기]를 누르면 정식 인정돼요 (${vcnt}/${TIP_VERIFY_NEED})` : `현장에서 확인한 라이더가 [맞아요 · 인증하기]를 눌러 10인 교차인증에 참여해 주세요 (${vcnt}/${TIP_VERIFY_NEED})`}</div>` : ""}
    <div class="tip2-votes">
      ${canVerify ? `<button class="vote-btn verify" type="button" data-action="tip-verify" data-id="${esc(t.id)}" data-allow-touch="1" id="tip-verify-${esc(t.id)}">✓ 맞아요 · 인증하기</button>` : ""}
      <button class="vote-btn up ${v.mine === 1 ? "on" : ""}" type="button" data-action="tip-vote" data-id="${esc(t.id)}" data-v="1" data-allow-touch="1">👍 추천 <b>${v.up}</b></button>
      <button class="vote-btn down ${v.mine === -1 ? "on" : ""}" type="button" data-action="tip-vote" data-id="${esc(t.id)}" data-v="-1" data-allow-touch="1">👎 비추천 <b>${v.down}</b></button>
      <button class="vote-btn" type="button" data-action="tip-report" data-id="${esc(t.id)}" data-allow-touch="1">🚨 허위·아님 신고</button>
      <button class="vote-btn" type="button" data-action="tip-map" data-id="${esc(t.id)}" data-allow-touch="1">🗺️ 지도</button>
      <button class="vote-btn" type="button" data-action="share-tip" data-id="${esc(t.id)}" data-allow-touch="1">📤 공유하기</button>
    </div>
    <div class="false-report-note" data-false-report-note="tip">⚠️ ${FALSE_REPORT_NOTICE}</div>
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
  const badge = (t) => isTipVerified(t) ? 0 : 1; // 인증된 정식 팁이 위로
  const nearSorted = [...res.near].sort((a, b) => badge(a) - badge(b));
  const farSorted = [...res.far].sort((a, b) => badge(a) - badge(b));
  const nearOk = nearSorted.filter((t) => isTipVerified(t));
  const nearWait = nearSorted.filter((t) => !isTipVerified(t));
  const nearHtml = (nearOk.length ? `<div class="tip-section-title ok">✓ 인증된 정식 팁 <span>${nearOk.length}</span></div><div class="tip-near-list">${nearOk.map(tipCardHTML).join("")}</div>` : "")
    + (nearWait.length ? `<div class="tip-section-title wait">⏳ 확인 대기 (0/${TIP_VERIFY_NEED}) — 다른 라이더 ${TIP_VERIFY_NEED}명의 교차인증이 필요해요 <span>${nearWait.length}</span></div><div class="tip-near-list">${nearWait.map(tipCardHTML).join("")}</div>` : "")
    + (nearSorted.length ? "" : `<div class="rest-empty">근처에 표시할 팁이 없어요.</div>`);
  const farHtml = farSorted.length ? `<details class="rest-far" id="tip-far"><summary id="tip-far-summary">📍 ${res.effective === "all" ? "더 먼 곳" : radiusLabel(res.effective) + " 밖"} ${farSorted.length}곳 더 보기</summary><div class="rest-far-list">${farSorted.map(tipCardHTML).join("")}</div></details>` : "";
  listEl.innerHTML = `<div id="tip-near-list">${nearHtml}</div>${farHtml}`;
  const sum2 = $("#tip-summary");
  if (sum2) { const okN = tips.filter((t) => isTipVerified(t)).length; sum2.innerHTML = `<b>${tips.length}곳</b> 공유됨 · <b class="tip-ok-n">✓ 인증 ${okN}</b> · ⏳ 대기 ${tips.length - okN}${tips.length ? ` · 가까운 순` : ""}`; }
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
    desc: `비밀번호 같은 보안 정보는 적지 마세요. · 등록 후 다른 라이더 ${TIP_VERIFY_NEED}명이 [맞아요 · 인증하기]를 누르면 10인 교차인증 완료(✓ 정식 인정)로 승격돼요. 지인 담합·허위 제보는 적발·다수 '아님' 신고 시 혜택이 전액 환수됩니다.`,
    body: `
      <div class="field">
        <label>팁 종류 <span class="req">*</span></label>
        <div class="chip-wrap" id="tf-cats">${TIP_CATEGORIES.map((c) => `<button type="button" class="chip sm ${c.value === cat ? "on" : ""}" data-cat="${c.value}">${c.emoji} ${esc(c.label)}</button>`).join("")}</div>
      </div>
      <div class="field"><label for="tf-place">건물·상가 이름 <span class="req">*</span></label><input type="text" id="tf-place" maxlength="40" placeholder="예: 오금동 OO아파트 101동 / OO식당 뒷문"></div>
      <div class="field"><label for="tf-note">팁 내용 (선택)</label><input type="text" id="tf-note" maxlength="100" placeholder="예: 화물 엘리베이터 없음 · 계단은 정문 오른쪽 / 뒷문은 골목 쪽"></div>
      <div class="chip-wrap quick-chips" id="tf-quick" style="margin:-6px 0 10px">
        ${["엘리베이터 없음", "뒷문은 골목 쪽", "공동현관 비번 필요", "계단 이용", "주차 불가", "진입 골목 좁음", "밤에 조명 없음"].map((t) => `<button type="button" class="chip sm" data-tf-note="${esc(t)}">+ ${esc(t)}</button>`).join("")}
        <label class="chip sm gold-soft" for="tf-photo-input" id="tf-photo-btn">📷 현장 사진 1장</label>
        <input type="file" id="tf-photo-input" accept="image/*" capture="environment" hidden>
      </div>
      <div class="photo-attach-note hidden" id="tf-photo-note">📷 사진 첨부됨</div>
      <div class="field"><label>위치 (지도를 눌러 이동) <span class="req">*</span></label><div class="mini-map" id="tf-map"></div><div class="mini-map-note">기본값은 내 현재 위치예요. 핀을 끌거나 지도를 눌러 옮기세요.</div></div>
      <div class="form-error hidden" id="tf-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="tf-go">채팅방에 팁 공유하기</button>`,
    onMount(el, close) {
      mm = createMiniMap("tf-map", { lat: base.lat, lng: base.lng, color: "#E5B935" });
      el.querySelectorAll("#tf-cats .chip").forEach((b) => b.addEventListener("click", () => {
        cat = b.dataset.cat;
        el.querySelectorAll("#tf-cats .chip").forEach((x) => x.classList.toggle("on", x === b));
      }));
      // v4.0.4 원터치 UX: 내용 칩 한 번에 추가 + 현장 사진 1장 첨부
      let tipPhoto = "";
      el.querySelectorAll("[data-tf-note]").forEach((b) => b.addEventListener("click", () => {
        const inp = el.querySelector("#tf-note"); const cur = inp.value.trim();
        if (!cur.includes(b.dataset.tfNote)) inp.value = cur ? `${cur} · ${b.dataset.tfNote}` : b.dataset.tfNote;
        b.classList.add("on");
      }));
      const tfPhoto = el.querySelector("#tf-photo-input");
      if (tfPhoto) tfPhoto.addEventListener("change", async () => {
        const f = tfPhoto.files && tfPhoto.files[0]; if (!f) return;
        try {
          tipPhoto = await compressAvatarFile(f, { size: 320, quality: 0.62 });
          el.querySelector("#tf-photo-note").classList.remove("hidden");
          el.querySelector("#tf-photo-btn").classList.add("on");
          toast("📷 현장 사진 1장 첨부 완료", "ok");
        } catch (e) { toast("사진을 첨부하지 못했어요", "err"); }
      });
      el.querySelector("#tf-go").addEventListener("click", async () => {
        const place = el.querySelector("#tf-place").value.trim();
        const err = el.querySelector("#tf-err");
        if (place.length < 2) { err.textContent = "건물·상가 이름을 입력해주세요."; err.classList.remove("hidden"); return; }
        const pos = mm ? mm.getPos() : base;
        const ev = { t: "tip", id: uid("tip"), from: S.profile.id, name: S.profile.name, at: Date.now(), place, category: cat, lat: pos.lat, lng: pos.lng, note: el.querySelector("#tf-note").value.trim(), photo: tipPhoto || "", verifiedBy: [], verified: false };
        handleV3Event(ev);
        try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ }
        close(); if (mm) mm.destroy();
        S.restTab = "building"; switchScreen("restroom"); renderBuildingTips();
        toast(`🏢 현장 팁 등록 — 확인 대기 (0/${TIP_VERIFY_NEED}) · 다른 라이더 ${TIP_VERIFY_NEED}명이 [맞아요 · 인증하기]를 누르면 ✓ 정식 인정!`, "ok");
      });
    },
  });
}
function openTipDetail(m) {
  const t = { ...m, place: m.place, category: m.category, lat: m.lat, lng: m.lng, note: m.note, name: m.name, at: m.at, _fromMe: m.mine };
  openSheet({
    title: `🏢 ${m.place || "건물 팁"}`,
    desc: "",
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
    o.type = "triangle"; // 찢어지는 sawtooth 대신 맑은 triangle 경고음
    const t0 = ctx.currentTime + 0.02;
    const dur = Math.min(20, Math.max(1, seconds));
    const n = Math.floor(dur / 0.8);
    for (let i = 0; i < n; i++) {
      o.frequency.setValueAtTime(620, t0 + i * 0.8);
      o.frequency.linearRampToValueAtTime(1180, t0 + i * 0.8 + 0.4);
      o.frequency.linearRampToValueAtTime(620, t0 + i * 0.8 + 0.8);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.15, t0 + 0.06);
    g.gain.setValueAtTime(0.15, t0 + dur - 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
    sirenStop = () => { try { o.stop(); } catch (e) { /* ignore */ } };
  } catch (e) { /* ignore */ }
}
function stopSiren() { if (sirenStop) { try { sirenStop(); } catch (e) { /* ignore */ } sirenStop = null; } }

/* v4.0.3: 지도 친구 핀 → 콕 찌르기 (10초 쿨다운 · 토스트·로컬 푸시·가벼운 콕 사운드) */
function openPokeSheet(memberId, name) {
  const nm = name || (S.state?.members || []).find((x) => (x.id || x.from) === memberId)?.name || "라이더";
  openSheet({
    title: `${nm}님`,
    desc: "지도 위 운행 중인 친구",
    body: `<div class="poke-card">
        <div class="poke-av">${esc(String(nm).slice(0, 1))}</div>
        <b class="poke-name">${esc(nm)}</b>
        <button class="btn btn-primary btn-lg btn-block" id="poke-go" type="button" data-allow-touch="1">콕 찌르기</button>
        <div class="hint" style="text-align:center;margin-top:6px">10초에 한 번 · 상대에게 “${esc(S.profile?.name || "라이더")}님이 나를 찔렀습니다!” 알림과 소리가 울려요</div>
      </div>`,
    onMount(el, close) {
      const b = el.querySelector("#poke-go"); if (b) b.addEventListener("click", () => { if (pokeMember(memberId, nm)) close(); });
    },
  });
}
function pokeMember(memberId, name) {
  const now = Date.now();
  const last = (S.pokeCooldown || {})[memberId] || 0;
  if (now - last < 10000) { toast("10초에 한 번만 찌를 수 있어요", "err"); return false; }
  if (!S.room || !S.backend?.sendRaw) { toast("실시간 연결이 필요해요", "err"); return false; }
  if (memberId === S.profile.id) { toast("내 자신은 찌를 수 없어요"); return false; }
  S.pokeCooldown = S.pokeCooldown || {};
  S.pokeCooldown[memberId] = now;
  const ev = { t: "poke", to: memberId, from: S.profile.id, name: S.profile.name, at: now };
  try { S.backend.sendRaw(ev); } catch (e) { /* ignore */ }
  sfx("poke"); vibrate([30, 40, 30]);
  toast(`${name}님을 콕 찔렀어요`, "ok");
  return true;
}
function handlePokeEvent(p) {
  if (!p || p.to !== S.profile.id) return;
  const nm = p.name || "라이더";
  toast(`${nm}님이 나를 찔렀습니다!`, "ok");
  try { if ("Notification" in window && Notification.permission === "granted") new Notification("맥시멈라이더 · 콕!", { body: `${nm}님이 나를 찔렀습니다!`, tag: "poke-" + (p.from || "") }); } catch (e) { /* ignore */ }
  sfx("poke"); vibrate([60, 50, 60]);
}
function openSosSheet() {
  if (S.sos.active) {
    openSheet({
      title: "🆘 SOS 전송 중",
      desc: "",
      body: `<div class="sos-active-card"><div class="sac-ico">🆘</div><div class="sac-txt"><b>${esc(SOS_REASON[S.sos.reason] || "긴급 상황")}</b><small>${fmtStamp(S.sos.at)} 전송 · 15초마다 위치 갱신</small></div></div>
        <button class="btn btn-danger btn-lg btn-block" type="button" data-action="sos-end" data-close="1" data-allow-touch="1">상황 종료 (도움 도착)</button>`,
    });
    return;
  }
  openSheet({
    title: "🆘 1초 SOS 긴급 도움 요청",
    desc: "1초 뒤 내 위치와 함께 긴급 알림이 전송돼요.",
    body: `<div class="sos-reasons">${SOS_REASONS.map((r) => `<button class="sos-reason" type="button" data-action="sos-reason" data-reason="${r.value}" data-allow-touch="1"><span>${r.emoji}</span><b>${esc(r.label)}</b></button>`).join("")}</div>
      <p class="form-note">1초 안에 취소할 수 있어요.</p>`,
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
    const m = { kind: "tip", id: p.id, from: p.from, name: p.name, at: p.at || Date.now(), place: p.place, category: p.category, lat: p.lat, lng: p.lng, note: p.note || "", photo: p.photo || "", mine: p.from === S.profile.id, verifiedBy: Array.isArray(p.verifiedBy) ? p.verifiedBy : [], verified: !!p.verified };
    addV3Message(m);
    return;
  }
  if (p.t === "tipv") {
    applyTipVote(p);
    if (p.verify) {
      const res = applyTipVerify(p);
      if (res && res.ok && res.first && res.msg && res.msg.from === S.profile.id) {
        // 내가 올린 팁이 다른 라이더 10명의 [맞아요 · 인증하기]로 10인 교차인증 완료 → 작성자 +포인트
        awardMileage(TIP_VERIFIED_MILEAGE, `건물 팁 10인 교차인증 (${res.msg.place || "현장 팁"})`);
        toast(`✓ ${p.name || "라이더"}님이 내 팁을 인증했어요 — '${res.msg.place || "현장 팁"}' 10인 교차인증 완료 (+${TIP_VERIFIED_MILEAGE}P)`, "ok");
      }
    }
    renderBuildingTips();
    if (S.screen === "chat") renderChat();
    if (S.screen === "map") renderMapOverlays();
    return;
  }
  if (p.t === "sos") { handleSosEvent(p); return; }
  if (p.t === "fuel" || p.t === "bss") { handlePlaceEvent(p); return; }
  if (p.t === "hazard") { handleHazardEvent(p); return; }
  if (p.t === "hazardv") { applyHazardVerify(p); if (S.screen === "map") renderMapOverlays(); return; }
  if (p.t === "hazardr") { applyHazardReport(p); if (S.screen === "map") renderMapOverlays(); return; }
  if (p.t === "poke") { handlePokeEvent(p); return; }
  if (p.t === "help") { handleHelpEvent(p); return; }
  if (p.t === "bikerev") { handleBikeReviewEvent(p); return; }
  if (p.t === "bikevote") { handleBikeVoteEvent(p); return; }
  if (p.t === "phone") {
    // v4.0.5: 같은 방 라이더의 일반 전화 통화 대기/복귀 시스템 알림
    const state = p.state === "off" ? "off" : "on";
    const id = p.id || `${p.from}|${state}|${p.at || Date.now()}`;
    const text = p.text || phoneCallNoticeText(p.name, state);
    addV3Message({ kind: "system", id, from: p.from, name: p.name, text, at: p.at || Date.now(), mine: p.from === S.profile.id, data: p });
    return;
  }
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
  if (m.kind === "system" && !mine) { toast(`📞 ${m.text}`); vibrate(30); }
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
/* v4.0.3: 채팅방 안에서 오늘의 기록·실시간 기록 비교 카드를 누구나 방에 공유 */
function shareRecordCard(mode = "today") {
  if (!S.room) { toast("방에 참가하면 기록을 공유할 수 있어요", "err"); return null; }
  const rows = compareRows().map((r) => ({ name: r.name, me: r.me, km: +r.todayKm.toFixed(1), score: r.score, hs: r.hs, maxSpeed: Math.round(r.maxSpeed) })).sort((a, b) => b.km - a.km);
  const gid = uid("rec");
  sendMealEvent("record", gid, { mode: mode === "live" ? "live" : "today", rows, dateLabel: todayKey() });
  switchScreen("chat");
  toast("오늘의 기록 비교 카드를 방 채팅에 공유했어요", "ok");
  return { gid, rows };
}
function openFriendCompare() {
  const rows = compareRows();
  const meRow = rows.find((r) => r.me);
  const link = S.room ? `${roomLink(S.room.code)}&friend=1` : "";
  openSheet({
    title: "👥 친구 비교 · 안전운행 점수",
    desc: "",
    body: `
      <div class="cmp-share btn-row" style="margin-bottom:10px">
        <button class="btn btn-primary btn-sm" type="button" id="cmp-share-today" data-allow-touch="1">오늘의 기록 공유</button>
        <button class="btn btn-ghost btn-sm" type="button" id="cmp-share-live" data-allow-touch="1">실시간 기록 비교</button>
      </div>
      <div class="hint" style="margin-bottom:8px">누르면 방 채팅에 오늘 기록 비교 카드가 바로 공유돼요.</div>
      ${!S.room ? `<div class="notice-strip"><span>👥</span><div>초대 코드로 친구를 추가해 보세요.</div></div>` : ""}
      <div class="cmp-wrap">
        <table class="cmp-table">
          <thead><tr><th>라이더</th><th>오늘</th><th>이번 주</th><th>최고</th><th>급감지</th><th>안전</th></tr></thead>
          <tbody>${rows.map((r, i) => `<tr class="${r.me ? "me" : ""}" data-cmp-name="${esc(r.name)}">
            <td class="cmp-name"><span class="cmp-rank">${i + 1}</span>${avatarHTML({ name: r.name, me: r.me, photo: r.photo || (r.me ? (S.profile.photo || "") : "") }, { cls: "avatar", size: 20 })} ${esc(r.name)}${r.me ? " <i>나</i>" : ""}</td>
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
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-ghost btn-sm btn-block" type="button" id="cmp-copy">🔗 초대 링크 복사</button>
          <button class="btn btn-ghost btn-sm btn-block" type="button" id="cmp-qr">▦ 내 QR 보기</button>
        </div>
        <p class="form-note">같은 방 라이더에게만 보여요.</p>
      </div>`,
    onMount(el) {
      const stBtn = el.querySelector("#cmp-share-today"); if (stBtn) stBtn.addEventListener("click", () => { shareRecordCard("today"); closeSheet(); });
      const lvBtn = el.querySelector("#cmp-share-live"); if (lvBtn) lvBtn.addEventListener("click", () => { shareRecordCard("live"); closeSheet(); });
      const code = el.querySelector("#cmp-code");
      el.querySelector("#cmp-add").addEventListener("click", async () => {
        const c = code.value.trim().toUpperCase();
        if (c.length < 4) { toast("초대 코드를 입력해주세요", "err"); return; }
        const ok = await doJoinRoom(c, { silent: false });
        if (ok) { closeSheet(); openFriendCompare(); }
      });
      const copy = el.querySelector("#cmp-copy");
      if (copy) copy.addEventListener("click", async () => { const ok = await copyText(inviteLink()); toast(ok ? "🔗 초대 링크를 복사했어요 — 카톡에 붙여넣기만 하면 끝!" : "복사 실패", ok ? "ok" : "err"); });
      const qrb = el.querySelector("#cmp-qr"); if (qrb) qrb.addEventListener("click", () => { closeSheet(); openMyQrSheet(); });
    },
  });
}

/* ── 8. 친구끼리 실시간 밥·커피 내기 & 미니게임 ── */
function onlinePlayers() {
  const members = (S.state?.members || []).filter((m) => m.online !== false);
  const list = members.map((m) => ({ id: m.id, name: m.name || "라이더" }));
  if (!list.length) list.push({ id: S.profile.id, name: S.profile.name });
  return list;
}
/* v4.0.3: 레거시 진입점 — 통합 '식사·커피 내기' 시트의 게임 탭으로 연결 */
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
function mealPanelHTML() {
  return `<div class="fun-grid">
      <button class="fun-tile" type="button" id="meal-roulette"><span class="ft-sym">▦</span><b>메뉴 룰렛</b><small>랜덤으로 오늘 메뉴 정하기</small></button>
      <button class="fun-tile" type="button" id="meal-vote"><span class="ft-sym">✓</span><b>메뉴 투표</b><small>후보를 올려 친구들이 투표</small></button>
      <button class="fun-tile" type="button" id="meal-places"><span class="ft-sym">◎</span><b>주변 식당·맛집</b><small>바이크 주차 가능 여부까지</small></button>
      <button class="fun-tile" type="button" id="meal-meet"><span class="ft-sym">◷</span><b>밥 약속 잡기</b><small>몇 시에 어디서 · 참석/패스</small></button>
    </div>`;
}
function bindMealPanel(el, close) {
  const r = el.querySelector("#meal-roulette"); if (r) r.addEventListener("click", () => { close(); openMenuRoulette(); });
  const v = el.querySelector("#meal-vote"); if (v) v.addEventListener("click", () => { close(); openMenuVoteForm(); });
  const p = el.querySelector("#meal-places"); if (p) p.addEventListener("click", () => { close(); openMealPlacesSheet(""); });
  const m = el.querySelector("#meal-meet"); if (m) m.addEventListener("click", () => { close(); openMealMeetupForm(""); });
}
/* v4.0.3: '식사·식당 약속' 통합 시트 — 메뉴 고르기·주변 식당·밥 약속 (미니게임 없음) */
function openFoodFunSheet() {
  openSheet({
    title: "식사·식당 약속",
    desc: "메뉴 고르기 · 주변 식당 · 밥 약속 공유",
    body: mealPanelHTML(),
    onMount(el, close) { bindMealPanel(el, close); },
  });
}
function openMealSheet() { openFoodFunSheet(); }
function openMenuRoulette() {
  let picked = null;
  const colors = MENU_POOL.map((_, i) => `hsl(${Math.round(i * 360 / MENU_POOL.length)} 70% 60%)`);
  const wheelBg = `conic-gradient(${colors.map((c, i) => `${c} ${(i * 100 / MENU_POOL.length).toFixed(1)}% ${((i + 1) * 100 / MENU_POOL.length).toFixed(1)}%`).join(",")})`;
  openSheet({
    title: "🎰 메뉴 룰렛",
    desc: "",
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
    desc: "",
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
    desc: "",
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
    desc: "",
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
    desc: "",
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
  if (g === "record") {
    title = d.mode === "live" ? "실시간 기록 비교" : "오늘의 기록 비교";
    const rows = d.rows || [];
    body = `<div class="rec-card">${rows.map((r, i) => `<div class="rec-row ${r.me ? "me" : ""}"><span class="rec-rank">${i + 1}</span><b class="rec-name">${esc(r.name || "라이더")}</b><span class="rec-km">${r.km}km</span><span class="rec-score">안전 ${r.score}점</span></div>`).join("")}</div>
      <div class="gm-hint">${esc(d.dateLabel || "")} · 거리·안전점수 순위 · 채팅방 누구나 공유 가능</div>`;
  } else if (g === "vote") {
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

/* ── 11. 바이크 소모품 · 정비 주기 알림 (v4.0.3 차종별 권장 범위 · 스타일 · 최대 유예 상한선 · 관리 이력) ── */
function bikeMaintOpts() {
  const cat = MAINT_CATEGORIES[S.bike.category] ? S.bike.category : detectBikeCategory(S.profile?.bike || "", vehicleType());
  return { category: cat, style: S.bike.style === "harsh" ? "harsh" : "normal", graceKm: +S.bike.graceKm > 0 ? +S.bike.graceKm : 300, customKm: S.bike.customKm || {} };
}
function currentMaintItems() { return maintItems(S.bike.totalKm, S.bike.lastService, bikeMaintOpts()); }
function checkMaintAlerts() {
  const items = currentMaintItems();
  let changed = false;
  for (const it of items) {
    const kWarn = `${it.key}warn`, kDanger = `${it.key}danger`;
    if (it.level === "danger" && !S.bike.notified[kDanger]) {
      S.bike.notified[kDanger] = Date.now(); changed = true;
      toast(`${it.name} 위험 — 최대 유예 상한선 초과 (${fmtKm(it.used)} / ${fmtInt(it.limitKm)}km)`, "err");
      vibrate([80, 60, 80]);
    } else if (it.level === "warn" && !S.bike.notified[kWarn]) {
      S.bike.notified[kWarn] = Date.now(); changed = true;
      toast(`${it.name} 주의 — 권장 교체 시기 도달 (상한까지 ${fmtKm(it.remainToLimit)}km)`);
      vibrate(40);
    }
  }
  if (changed) { saveBike(); if (S.screen === "hub") renderHub(); }
  return items;
}
function nextMaintSub() {
  const items = currentMaintItems();
  const sorted = [...items].sort((a, b) => b.pct - a.pct);
  const top = sorted[0];
  if (!top) return "누적 주행거리 기준";
  if (top.level === "danger") return `${top.name} 위험! 최대 유예 초과`;
  if (top.level === "warn") return `${top.name} 주의 · 상한까지 ${fmtKm(top.remainToLimit)}km`;
  return `다음 정비 ${top.name} ${Math.round(top.pct * 100)}%`;
}
function openMaintSheet() {
  const opts = bikeMaintOpts();
  const items = currentMaintItems();
  const catLabel = MAINT_CATEGORIES[opts.category].label;
  const autoCat = MAINT_CATEGORIES[S.bike.category] ? S.bike.category : detectBikeCategory(S.profile?.bike || "", vehicleType());
  const hist = [...(S.bike.history || [])].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 30);
  const inquiry = [
    "[MXM Systems 제휴·정비 문의]",
    `- 바이크: ${S.profile.bike || "미입력"} (${catLabel})`,
    `- 누적 주행거리: ${fmtKm(S.bike.totalKm)}km`,
    `- 정비 항목: ${items.filter((i) => i.level !== "ok").map((i) => `${i.name} ${i.level === "danger" ? "위험" : "주의"}(${fmtKm(i.used)}km)`).join(", ") || "정기 점검"}`,
    `- 라이더: ${S.profile.name}`,
  ].join("\n");
  openSheet({
    title: "바이크 정비 주기",
    desc: "차종별 권장 교체 범위 · 주행 스타일 · 최대 유예 상한선 기준",
    body: `
      <div class="mt-total"><span>누적 주행거리 · ${esc(catLabel)}</span><b>${fmtKm(S.bike.totalKm)}<small>km</small></b></div>
      <div class="card tight flat mt-opts">
        <div class="mt-opt-row"><span class="mt-opt-lbl">주행 스타일</span>
          <div class="seg mt-seg" id="mt-style-seg">
            <button type="button" data-maint-style="normal" class="${opts.style === "normal" ? "on" : ""}">일반</button>
            <button type="button" data-maint-style="harsh" class="${opts.style === "harsh" ? "on" : ""}">배달 가혹</button>
          </div>
        </div>
        <div class="mt-opt-row"><span class="mt-opt-lbl">최대 유예 상한선</span>
          <div class="seg mt-seg" id="mt-grace-seg">
            ${MAINT_GRACE.map((g) => `<button type="button" data-maint-grace="${g}" class="${+opts.graceKm === g ? "on" : ""}">+${g}km</button>`).join("")}
          </div>
        </div>
        <div class="hint" style="margin-top:6px">권장 km 도달 = <b>주의</b>, 최대 유예 상한선(+${opts.graceKm}km) 초과 = <b>위험</b>. 교체 km를 직접 입력하면 그 값이 권장 km가 돼요.</div>
      </div>
      <div class="mt-list">${items.map((it) => {
        const p = Math.round(it.pct * 100);
        const mark = Math.max(0, Math.min(100, Math.round((it.recKm / it.limitKm) * 100)));
        const badge = it.level === "danger" ? "위험 · 상한 초과" : it.level === "warn" ? "주의 · 권장 도달" : "여유";
        const subTail = it.level === "ok" ? `권장까지 ${fmtKm(it.remain)}km` : it.level === "warn" ? `상한까지 ${fmtKm(it.remainToLimit)}km` : `상한 초과 ${fmtKm(Math.max(0, it.used - it.limitKm))}km`;
        return `<div class="mt-item ${it.level}" data-maint-key="${it.key}">
          <div class="mt-head"><b>${esc(it.name)}</b><span class="badge ${it.level === "danger" ? "red" : it.level === "warn" ? "orange" : "mint"}">${badge}</span></div>
          <div class="mt-bar mt-bar2"><i style="width:${p}%"></i><span class="mt-mark" style="left:${mark}%" aria-hidden="true"></span></div>
          <div class="mt-scale"><span>0</span><span>권장 ${fmtInt(it.recKm)}km</span><span>상한 ${fmtInt(it.limitKm)}km</span></div>
          <div class="mt-sub">권장 범위 ${fmtInt(it.rangeLow)}~${fmtInt(it.rangeHigh)}km · 적용 ${fmtInt(it.recKm)}km(+${it.graceKm}) · ${fmtKm(it.used)}km 사용 · ${subTail}</div>
          <div class="mt-row">
            <div class="mt-custom"><label for="maint-c-${it.key}">다음 교체 km</label><div class="mt-custom-row"><input id="maint-c-${it.key}" type="number" inputmode="numeric" data-maint-custom="${it.key}" value="${it.custom ? it.recKm : ""}" placeholder="${it.recKm}"><button type="button" class="btn btn-ghost btn-sm" data-maint-set="${it.key}">적용</button></div></div>
            <button class="btn btn-primary btn-sm" type="button" data-action="maint-record" data-key="${it.key}" data-allow-touch="1">교체 기록</button>
          </div>
        </div>`; }).join("")}</div>
      <div class="field-row" style="align-items:flex-end;margin-top:8px">
        <div class="field" style="margin-bottom:0"><label for="mt-km">계기판 주행거리 직접 입력(km)</label><input type="number" id="mt-km" inputmode="decimal" placeholder="${Math.round(S.bike.totalKm)}"></div>
        <button class="btn btn-ghost btn-sm" type="button" id="mt-km-save" style="flex:0 0 auto">저장</button>
      </div>
      <div class="card tight flat" style="margin-top:10px">
        <div class="card-head" style="margin-bottom:6px"><h3>내 바이크 관리 이력</h3><span class="sub">${hist.length}건</span></div>
        ${hist.length ? `<div class="mt-hist">${hist.map((h) => `<div class="mt-hist-row"><span class="mh-date">${new Date(h.at).getMonth() + 1}/${new Date(h.at).getDate()}</span><b>${esc(h.name || h.key)}</b><span class="mh-km">${fmtKm(h.km || 0)}km</span>${h.cost ? `<span class="mh-cost">${fmtWon(h.cost)}</span>` : ""}${h.shop ? `<small>${esc(h.shop)}</small>` : ""}</div>`).join("")}</div>` : `<div class="log-empty">아직 기록이 없어요. [교체 완료 기록]을 눌러 첫 정비를 남겨보세요.</div>`}
      </div>
      <div class="card tight flat" style="margin-top:10px">
        <div class="card-head" style="margin-bottom:6px"><h3>MXM Systems 제휴·정비 문의</h3></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.6">가락동 센터: 서울 송파구 송이로21길 41 1층 101호 (경찰병원역 도보 8분)</div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-primary btn-sm" type="button" id="mt-copy">문의 문구 복사</button>
          <a class="btn btn-ghost btn-sm" href="https://yg8bae-beep.github.io/mobility/" target="_blank" rel="noopener">MXM Systems 안내</a>
          <a class="btn btn-ghost btn-sm" href="https://map.kakao.com/link/search/${encodeURIComponent("송파구 송이로21길 41")}" target="_blank" rel="noopener">카카오 길찾기</a>
        </div>
      </div>`,
    onMount(el) {
      el.querySelectorAll("[data-maint-style]").forEach((b) => b.addEventListener("click", () => {
        S.bike.style = b.dataset.maintStyle === "harsh" ? "harsh" : "normal"; S.bike.notified = {}; saveBike(); checkMaintAlerts(); closeSheet(); openMaintSheet(); renderHub();
      }));
      el.querySelectorAll("[data-maint-grace]").forEach((b) => b.addEventListener("click", () => {
        S.bike.graceKm = +b.dataset.maintGrace || 300; S.bike.notified = {}; saveBike(); checkMaintAlerts(); closeSheet(); openMaintSheet(); renderHub();
      }));
      el.querySelectorAll("[data-maint-set]").forEach((b) => b.addEventListener("click", () => {
        const key = b.dataset.maintSet; const inp = el.querySelector(`[data-maint-custom="${key}"]`);
        const v = Math.round(Number(inp && inp.value));
        S.bike.customKm = S.bike.customKm || {};
        if (v > 0) S.bike.customKm[key] = v; else delete S.bike.customKm[key];
        S.bike.notified = {}; saveBike(); checkMaintAlerts(); closeSheet(); openMaintSheet(); renderHub();
        toast(v > 0 ? `${key} 다음 교체 km를 ${fmtInt(v)}km로 적용했어요` : "직접 입력을 해제했어요", "ok");
      }));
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
function openMaintDoneForm(key) {
  const it = currentMaintItems().find((x) => x.key === key);
  if (!it) return;
  openSheet({
    title: `${it.name} 교체 완료 기록`,
    desc: "날짜 · 적산거리 · 정비소 · 비용을 남기면 주기가 초기화돼요.",
    body: `<div class="field-row">
        <div class="field"><label for="md-date">날짜</label><input type="date" id="md-date" value="${todayKey()}"></div>
        <div class="field"><label for="md-km">적산거리(km)</label><input type="number" id="md-km" inputmode="decimal" value="${Math.round(S.bike.totalKm)}"></div>
      </div>
      <div class="field"><label for="md-shop">정비소</label><input type="text" id="md-shop" maxlength="30" placeholder="예: 가락동 정비센터"></div>
      <div class="field"><label for="md-cost">비용(원)</label><input type="number" id="md-cost" inputmode="numeric" min="0" placeholder="예: 35000"></div>
      <div class="form-error hidden" id="md-err"></div>
      <button class="btn btn-primary btn-lg btn-block" type="button" id="md-save">교체 완료 기록 저장</button>`,
    onMount(el, close) {
      el.querySelector("#md-save").addEventListener("click", () => {
        const km = Number(el.querySelector("#md-km").value);
        const err = el.querySelector("#md-err");
        if (!(km >= 0)) { err.textContent = "적산거리를 입력해주세요."; err.classList.remove("hidden"); return; }
        const dateStr = el.querySelector("#md-date").value || todayKey();
        const at = new Date(`${dateStr}T12:00:00`).getTime() || Date.now();
        const shop = el.querySelector("#md-shop").value.trim().slice(0, 30);
        const cost = Math.round(Number(el.querySelector("#md-cost").value) || 0);
        S.bike.lastService[key] = km;
        delete S.bike.notified[`${key}warn`]; delete S.bike.notified[`${key}danger`];
        S.bike.history = [{ key, name: it.name, at, km, shop, cost }, ...(S.bike.history || [])].slice(0, 60);
        saveBike(); checkMaintAlerts(); close(); openMaintSheet(); renderHub();
        toast(`${it.name} 교체 기록을 남겼어요 (${fmtKm(km)}km)`, "ok");
      });
    },
  });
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
/* ── 13. 비·눈 30분 전 기상 알림 & 피크 타임·쉼터 ── */
async function checkWeather(force = false) {
  const pos = S.myPos || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
  const _wbtn = $("#map-weather"); if (_wbtn) _wbtn.classList.add("is-loading");
  try {
    const w = await fetchPrecip(pos.lat, pos.lng);
    if (_wbtn) _wbtn.classList.remove("is-loading");
    S.weather = w; S.weatherErr = null;
    saveJSON(LS.weather, w);
    // v4.0.3: 비·눈 사전 알림 — 2시간(120분) 안에 강수 시작 예보면 미리 배너·로컬 알림·(주행 중) 음성 안내
    if (w.first && w.first.minutes <= 120 && (force || Date.now() - S.weatherAlertAt > 60 * 60000)) {
      S.weatherAlertAt = Date.now();
      const what = (w.first.snow && !w.first.rain) ? "눈" : "비";
      showPrefAlert(what, w.first.minutes);
      if (S.driving) announce(`${w.first.minutes <= 1 ? "곧" : w.first.minutes + "분 뒤에"} ${what}가 와요. 우비와 방수 가방을 챙기고 감속 운행하세요.`);
    }
    updateWeatherWidget();
    if (S._rerenderWeather) S._rerenderWeather();
    return w;
  } catch (e) {
    if (_wbtn) _wbtn.classList.remove("is-loading");
    S.weatherErr = String(e.message || e);
    updateWeatherWidget();
    if (S._rerenderWeather) S._rerenderWeather();
    return null;
  }
}
/* v4.0.3: 운행 시작 시 오늘 영업일(06:00~익일 05:59) 비·눈 예보 확인 → 우비·방수 장비 알림 + 차분한 음성 안내 */
function shiftPrecipForecast(w) {
  if (!w) return null;
  const now = Date.now();
  const tk = bizKeyFor(now, bizCutoff());
  const hrs = Array.isArray(w.hourly) ? w.hourly : [];
  for (const h of hrs) {
    if (!h || !h.at) continue;
    if (bizKeyFor(h.at, bizCutoff()) !== tk) continue;
    const snow = (+h.snow || 0) >= 0.05 || (h.code >= 71 && h.code <= 77) || (h.code >= 85 && h.code <= 86);
    const rain = (+h.precip || 0) >= 0.05 || (+h.prob || 0) >= 60 || (h.code >= 51 && h.code <= 67) || (h.code >= 80 && h.code <= 82);
    if (snow || rain) return { what: snow ? "눈" : "비", at: h.at, prob: +h.prob || 0 };
  }
  if (w.first && bizKeyFor(w.first.at || now, bizCutoff()) === tk) return { what: (w.first.snow && !w.first.rain) ? "눈" : "비", at: w.first.at || now, prob: 0 };
  return null;
}
function showShiftGearAlert(what) {
  const title = `오늘 ${what} 예보가 있습니다`;
  const sub = "우비와 방수 장비를 꼭 챙기세요!";
  const el = $("#alert-banner");
  if (el) {
    el.dataset.type = "arrived"; el.classList.remove("hidden", "departed"); el.classList.add("arrived");
    const ic = $("#alert-banner-ico"); if (ic) ic.textContent = what === "눈" ? "❄️" : "🌧️";
    const tt = $("#alert-banner-title"); if (tt) tt.textContent = title;
    const ss = $("#alert-banner-sub"); if (ss) ss.textContent = sub;
    el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
    clearTimeout(S.alertTimer);
    S.alertTimer = setTimeout(hideAlertBanner, 12000);
  }
  toast(`${title} — ${sub}`, "ok");
  vibrate([80, 60, 80, 60, 80]);
  try { if ("Notification" in window && Notification.permission === "granted") new Notification("맥시멈라이더 · 출발 전 날씨", { body: title + " · " + sub, tag: "shift-gear-alert" }); } catch (e) { /* ignore */ }
  S.lastPrecipAlert = { title, sub, at: Date.now(), shiftGear: true };
  announce(`오늘 ${what} 예보가 있습니다. 우비와 방수 장비를 꼭 챙기세요.`);
}
function checkShiftWeatherGear() {
  const w = S.weather;
  if (w && Date.now() - (w.fetchedAt || 0) < 20 * 60000) {
    const f = shiftPrecipForecast(w);
    if (f) { showShiftGearAlert(f.what); return f; }
    return null;
  }
  // 날씨 정보가 없거나 오래됐으면 불러온 뒤 확인
  checkWeather(false).then((nw) => { const f = shiftPrecipForecast(nw); if (f) showShiftGearAlert(f.what); }).catch(() => {});
  return null;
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
    <div class="card tight flat"><div class="card-head" style="margin-bottom:6px"><h3>🛋️ 이동노동자 쉼터</h3><span class="sub">방문 전 확인</span></div>${shelters}</div>`;
}
function bindWeatherSheet(el) {
  const btn = el.querySelector("#wt-refresh");
  if (btn) btn.onclick = () => { btn.textContent = "불러오는 중…"; checkWeather(true); };
}
/* ════════════════════════ v4.0.3: 메인 지도 날씨 위젯 + 시간대별 미니 카드 ════════════════════════ */
function weatherIconSvg(code, isNight = false) {
  const c = +code || 0;
  if (c === 0 || c === 1) return isNight
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.6 6.6 0 0 0 10.5 10.5Z"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5"/></svg>';
  if (c === 71 || c === 73 || c === 75 || c === 77 || c === 85 || c === 86) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16.5a4 4 0 0 1-.6-7.9A6 6 0 0 1 18 8.3a4.2 4.2 0 0 1 .6 8.2z"/><path d="M8.5 19v1.5M12 19v1.5M15.5 19v1.5"/></svg>';
  if (c >= 51) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 15.5a4 4 0 0 1-.6-7.9A6 6 0 0 1 18 7.3a4.2 4.2 0 0 1 .6 8.2z"/><path d="M8.5 18l-1 2.5M12 18l-1 2.5M15.5 18l-1 2.5"/></svg>';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17a4 4 0 0 1-.6-7.9A6 6 0 0 1 18 8.8a4.2 4.2 0 0 1 .6 8.2z"/></svg>';
}
function weatherLabel(code) {
  const c = +code || 0;
  if (c === 0) return "맑음"; if (c <= 2) return "구름 조금"; if (c === 3) return "흐림";
  if (c === 45 || c === 48) return "안개"; if (c >= 51 && c <= 57) return "이슬비";
  if (c >= 61 && c <= 67) return "비"; if (c >= 71 && c <= 77) return "눈";
  if (c >= 80 && c <= 82) return "소나기"; if (c >= 85 && c <= 86) return "눈"; if (c >= 95) return "뇌우";
  return "흐림";
}
function updateWeatherWidget() {
  const btn = $("#map-weather"); if (!btn) return;
  const w = S.weather;
  const ico = $("#mw-ico"), tp = $("#mw-temp"), tx = $("#mw-txt");
  btn.classList.remove("hidden");
  if (!w) { if (ico) ico.innerHTML = weatherIconSvg(3); if (tp) tp.textContent = "--°"; if (tx) tx.textContent = S.weatherErr ? "날씨 오류" : "날씨 확인 중"; return; }
  const c = w.code != null ? w.code : (w.first ? (w.first.snow ? 71 : 61) : 3);
  if (ico) ico.innerHTML = weatherIconSvg(c);
  if (tp) tp.textContent = w.temp != null ? `${Math.round(w.temp)}°` : "--°";
  let txt = weatherLabel(c);
  if (w.first && w.first.minutes <= 180) txt += ` · ${w.first.minutes <= 1 ? "곧" : w.first.minutes + "분 뒤"} ${w.first.snow && !w.first.rain ? "눈" : "비"}`;
  else if (w.todayMaxProb != null && w.todayMaxProb >= 40) txt += ` · 강수 ${w.todayMaxProb}%`;
  else if (w.hourly && w.hourly.length) txt += ` · ${Math.round(w.hourly[0].temp ?? w.temp ?? 0)}°`;
  if (tx) tx.textContent = txt;
  btn.classList.toggle("rainy", !!(w.first && w.first.minutes <= 180));
  renderWeatherPop();
}
function renderWeatherPop() {
  const host = $("#mw-hours"); if (!host) return;
  const w = S.weather; if (!w) { host.innerHTML = `<div class="mc-empty">날씨 정보를 불러오는 중이에요</div>`; return; }
  const hrs = (w.hourly || []).slice(0, 8);
  if (!hrs.length) { host.innerHTML = `<div class="mc-empty">시간대별 예보가 없어요 · ${esc(weatherLabel(w.code || 0))} ${w.temp != null ? Math.round(w.temp) + "°" : ""}</div>`; return; }
  host.innerHTML = hrs.map((h) => {
    const d = new Date(h.at); const wet = h.snow >= 0.05 || h.precip >= 0.05 || h.prob >= 60;
    return `<div class="mw-hour ${wet ? "wet" : ""}"><span class="mwh-t">${String(d.getHours()).padStart(2, "0")}시</span><span class="mwh-ico">${weatherIconSvg(h.snow >= 0.05 ? 71 : (h.precip >= 0.05 ? 61 : h.code))}</span><b class="mwh-temp">${h.temp != null ? Math.round(h.temp) + "°" : "-"}</b><small class="mwh-prob">${Math.round(h.prob || 0)}%</small></div>`;
  }).join("");
}
function toggleWeatherPop(show) {
  const pop = $("#mw-pop"); if (!pop) return;
  const on = show === undefined ? pop.classList.contains("hidden") : !!show;
  pop.classList.toggle("hidden", !on);
  if (on) renderWeatherPop();
}

/* ════════════════════════ v4.0.3: 메인 지도 하단 미니 채팅 (방 선택 · 접기/펼치기 · 밥 약속·무전 연결) ════════════════════════ */
const MAP_CHAT_CHIPS = [{ id: "room", label: "내 모임" }, ...LOUNGE_TOPICS.map((t) => ({ id: t.id, label: t.id === "all" ? "전체" : t.label }))];
let mapChatTopic = "room";
let mapChatOpen = false;
function mapChatChipsHTML() {
  return MAP_CHAT_CHIPS.map((c) => `<button class="mc-chip ${c.id === mapChatTopic ? "on" : ""}" type="button" role="tab" aria-selected="${c.id === mapChatTopic ? "true" : "false"}" data-mc-topic="${esc(c.id)}">${esc(c.label)}</button>`).join("");
}
function mapChatMessages() {
  if (mapChatTopic === "room") {
    const msgs = (S.backend?.messages || []).filter((m) => !m.kind || m.kind === "chat" || m.kind === "text");
    return msgs.slice(-40).map((m) => ({ nick: m.mine ? (S.profile?.name || "나") : (m.name || "라이더"), text: m.text || "", at: m.at || 0, mine: !!m.mine }));
  }
  return loungeMessages.slice(-40).map((m) => ({ nick: m.nick || "라이더", text: m.text || "", at: m.at || 0, mine: !!m.mine }));
}
function renderMapChat() {
  const wrap = $("#map-chat"); if (!wrap) return;
  wrap.classList.toggle("open", !!mapChatOpen);
  wrap.classList.toggle("collapsed", !mapChatOpen);
  const mapScreen = $("#screen-map"); if (mapScreen) mapScreen.classList.toggle("map-chat-open", !!mapChatOpen);
  const chips = $("#mc-chips");
  if (chips) { const h = mapChatChipsHTML(); if (chips.dataset.sig !== h) { chips.innerHTML = h; chips.dataset.sig = h; const on = chips.querySelector(".mc-chip.on"); if (on && chips.scrollWidth > chips.clientWidth) chips.scrollLeft = Math.max(0, on.offsetLeft - 12); } }
  const msgs = mapChatMessages();
  const log = $("#mc-log");
  if (log) {
    const h = msgs.length ? msgs.map((m) => `<div class="mc-msg ${m.mine ? "mine" : ""}"><b>${esc(m.nick)}</b> <span>${esc(m.text)}</span></div>`).join("") : `<div class="mc-empty">${mapChatTopic === "room" ? "우리 모임 대화가 여기에 표시돼요" : "지역 라이더 채팅 — 첫 인사를 남겨보세요"}</div>`;
    if (log.dataset.sig !== h) { log.innerHTML = h; log.dataset.sig = h; log.scrollTop = log.scrollHeight; }
  }
  const last = msgs[msgs.length - 1];
  const prev = $("#mc-prev");
  if (prev) prev.textContent = last ? `${last.nick}: ${last.text}` : "";
  const inp = $("#mc-input");
  if (inp) {
    const basePh = mapChatTopic === "room" ? "우리 모임에 한 줄 채팅" : `${(LOUNGE_TOPIC_MAP[mapChatTopic]?.label || "전체")} 라이더에게 한 줄 채팅`;
    inp.placeholder = (last && !inp.value) ? `${last.nick}: ${String(last.text).slice(0, 40)}` : basePh;
  }
  const tgl = $("#mc-toggle"); if (tgl) { tgl.setAttribute("aria-expanded", mapChatOpen ? "true" : "false"); tgl.setAttribute("aria-label", mapChatOpen ? "채팅 접기" : "채팅 펼치기"); }
}
function selectMapChatTopic(id) {
  mapChatTopic = (id === "room" || LOUNGE_TOPIC_MAP[id]) ? id : "room";
  S.mapChatTopic = mapChatTopic;
  if (mapChatTopic !== "room") { try { loungeEnsureClient(); selectLoungeTopic(mapChatTopic); } catch (e) { /* ignore */ } }
  renderMapChat();
}
async function sendMapChat() {
  const inp = $("#mc-input"); const text = (inp?.value || "").trim(); if (!text) return;
  if (mapChatTopic === "room") {
    if (!S.hasChat || !S.room) { toast("방에 참가하면 모임 채팅을 보낼 수 있어요", "err"); return; }
    inp.value = ""; renderMapChat(); await S.backend.sendChat(text); renderChat(); renderMapChat(); return;
  }
  const c = loungeEnsureClient();
  const tk = LOUNGE_TOPIC_MAP[mapChatTopic] || LOUNGE_TOPICS[0];
  inp.value = "";
  const sent = await c.send(text, { nick: loungeNickname(), region: tk.region, topic: tk.tag });
  if (!sent) toast("연결 중이에요 — 잠시 후 다시 시도해 주세요", "err");
  renderMapChat();
}
function bindMapChat() {
  const tgl = $("#mc-toggle"); if (tgl) tgl.addEventListener("click", () => { mapChatOpen = !mapChatOpen; renderMapChat(); });
  const chips = $("#mc-chips"); if (chips) chips.addEventListener("click", (e) => { const b = e.target.closest("[data-mc-topic]"); if (b) selectMapChatTopic(b.dataset.mcTopic); });
  const send = $("#mc-send"); if (send) send.addEventListener("click", sendMapChat);
  const inp = $("#mc-input"); if (inp) inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sendMapChat(); } });
  const meal = $("#mc-meal"); if (meal) meal.addEventListener("click", () => openFoodFunSheet());
  const voice = $("#mc-voice"); if (voice) voice.addEventListener("click", () => { switchScreen("chat"); toast("음성방·무전은 채팅 화면에서 이어서 사용할 수 있어요", "ok"); });
  // 지도 날씨 위젯
  const wb = $("#map-weather"); if (wb) wb.addEventListener("click", () => toggleWeatherPop());
  const wc = $("#mw-pop-close"); if (wc) wc.addEventListener("click", () => toggleWeatherPop(false));
  const wm = $("#mw-more"); if (wm) wm.addEventListener("click", () => { toggleWeatherPop(false); openWeatherSheet(); });
}
function openWeatherSheet() {
  openSheet({
    title: "🌧️ 날씨 · 피크 타임 · 쉼터",
    desc: "",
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
  // v4.0.4: 차량·정비 탭 — 수익 대신 내 바이크 누적 주행거리 요약
  const el = $("#hub-today");
  if (el) el.innerHTML = `<b>누적</b> ${fmtKm(S.bike.totalKm)}km`;
}
function peakSub() {
  const p = currentPeak(new Date()); const n = nextPeak(new Date());
  if (p) return `지금 ${p.label}! · 다음 ${n ? fmtMin(n.start) : ""}`;
  return n ? `다음 피크 ${fmtMin(n.start)} · 쉼터 ${SHELTERS.length}곳` : `쉼터 ${SHELTERS.length}곳`;
}
/* v4.0.3: 허브 타일 — 원색 이모지 대신 단색 골드 라인 SVG 아이콘 + 은은한 워터마크 */
const HUB_ICONS = {
  "sos-open": '<circle cx="12" cy="12" r="9"/><path d="M12 8v4"/><circle cx="12" cy="16" r=".9" fill="currentColor" stroke="none"/>',
  "open-weather": '<path d="M7 17.5a4 4 0 0 1-.6-7.9A6 6 0 0 1 18 9.2a4.2 4.2 0 0 1 .6 8.3z"/><path d="M8.5 15.5l3.5 3 3.5-3"/>',
  "open-hazard": '<path d="M12 3.5 21.5 20h-19z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="17" r=".8" fill="currentColor" stroke="none"/>',
  "open-ledger": '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  "open-vehicle": '<path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h14"/><path d="M15 9h2l2 2v6a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  "open-receipts": '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  "open-maint": '<path d="M14.5 6.5a4 4 0 0 0-5.2 5.2L4 17v3h3l5.3-5.3a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.2-2.2z"/>',
  "open-bike": '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-9h5l3 9M9 8h4M14 8l4 9"/>',
  "open-tips": '<path d="M4 21V6l8-3 8 3v15"/><path d="M9 21v-5h6v5"/><path d="M8 9h2M14 9h2M8 13h2M14 13h2"/>',
  "open-lounge": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  "open-foodfun": '<path d="M7 3v7a3 3 0 0 0 6 0V3"/><path d="M10 10v11"/><path d="M17 3c1.8 2.2 1.8 5.8 0 8v10"/>',
};
function hubSvg(action, cls = "ht-svg") {
  const d = HUB_ICONS[action] || HUB_ICONS["open-ledger"];
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}
function renderHub() {
  const t = ledgerTotalsFor(S.today.date);
  const cut = bizCutoff();
  const todayEl = $("#hub-today");
  if (todayEl) todayEl.innerHTML = `<b>누적</b> ${fmtKm(S.bike.totalKm)}km`;
  const biz = $("#hub-biz-line");
  if (biz) biz.textContent = `${vehicleLabel()} · ${S.profile?.bike ? esc(S.profile.bike) : "내 바이크"} · 정비·주유·배터리`;
  const grid = $("#hub-grid");
  if (!grid) return;
  const tips = tipsFromMessages().length;
  const receiptSum = receiptMonthlySummary(todayKey().slice(0, 7)).total || 0;
  const fuelSum = (t.expenses || []).filter((e) => e.category === "주유" || e.category === "배터리").reduce((a, b) => a + (+b.amount || 0), 0);
  // v4.0.4 IA 마감: 차량·정비 탭은 차량 관련 타일만 — 주행·안전은 '지도'(SOS·날씨·돌발), 수익·경비는 '운행 장부'(영수증 경비함)로 분리
  const groups = [
    { id: "care", title: "정비·주유·배터리", tiles: [
      { ico: "", title: "정비 주기", sub: nextMaintSub(), action: "open-maint" },
      { ico: "", title: "정비 센터·펑크 지원", sub: "수리점 68곳 · 공임 시세", action: "open-bike" },
      { ico: "", title: vehicleType() === "ev" ? "배터리 스테이션·차종" : "주유소 가격·차종", sub: vehicleType() === "ev" ? esc(currentBssLabel()) : `${vehicleLabel()} · 오늘 주유비 ${fmtWon(fuelSum)}`, action: "open-vehicle" },
    ] },
    { id: "crew", title: "크루·커뮤니티", tiles: [
      { ico: "", title: "건물·뒷문 팁", sub: tips ? `공유 ${tips}곳` : "공동현관·뒷문 팁", action: "open-tips" },
      { ico: "", title: "전국·지역 라운지", sub: "익명 라이더 채팅", action: "open-lounge" },
    ] },
  ];
  const gridHtml = groups.map((g) => `
    <section class="hub-group" data-group="${g.id}">
      <div class="hub-group-title"><i></i>${esc(g.title)}</div>
      <div class="hub-grid">${g.tiles.map((tl) => `<button class="hub-tile" type="button" data-action="${tl.action}" data-allow-touch="1">
        <div class="ht-ico">${hubSvg(tl.action)}</div><div class="ht-txt"><div class="ht-title">${esc(tl.title)}</div><div class="ht-sub">${esc(tl.sub)}</div></div><div class="ht-wm" aria-hidden="true">${hubSvg(tl.action, "ht-wm-svg")}</div>
      </button>`).join("")}</div>
    </section>`).join("");
  if (grid.dataset.sig !== gridHtml) { grid.innerHTML = gridHtml; grid.dataset.sig = gridHtml; }
  const nb = $("#hub-native-badge"), nd = $("#hub-native-desc");
  if (nb && nd) {
    nb.classList.add("hidden");
    if (S.native) {
      const notiOk = !!safeNative("hasNotificationAccess");
      const ovOk = !!safeNative("hasOverlayPermission");
      nd.innerHTML = `알림 읽기 ${notiOk ? "✓" : "꺼짐"} · 다른 앱 위 표시 ${ovOk ? "✓" : "꺼짐"} · 센서 ${S.sensor.at ? "작동 중" : "대기"}`;
    } else {
      nd.innerHTML = `안드로이드 앱에서 사용할 수 있어요.`;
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
      title: "📱 알림 읽기 · 운행 장부",
      desc: "안드로이드 앱에서 사용할 수 있어요.",
      body: `<div class="log-empty">알림 내용만 읽으며 화면 제어는 하지 않아요.</div>`,
    });
    return;
  }
  openSheet({
    title: "📲 알림 읽기 운행 장부",
    desc: "배달 완료 알림을 읽어 자동 기록해요.",
    body: `<div class="card tight flat"><div class="card-head" style="margin-bottom:4px"><h3>현재 상태</h3><span class="badge ${safeNative("hasNotificationAccess") ? "mint" : "orange"}">${safeNative("hasNotificationAccess") ? "켜짐" : "꺼짐"}</span></div>
        <div class="pg-steps" style="margin:6px 0"><em>길잡이</em> <b>① 목록에서 맥시멈라이더 → ② 스위치 켜기</b></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted)">알림 접근 권한을 켜면 앱이 꺼져 있어도 완료 알림이 큐에 쌓이고, 앱을 켜거나 운행을 시작하면 별도 스위치 없이 자동으로 가계부에 기록돼요.</div>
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
/* v4.0.5: 알림 접근(배달앱 금액 자동 읽기) — 운행 시작 시 별도 스위치 없이 자동 ON */
function notiAccessGranted() { return !!(S.native && typeof S.native.hasNotificationAccess === "function" && safeNative("hasNotificationAccess")); }
function autoNotiLedgerForDriving() {
  if (!S.native) return false; // 웹(PWA)에서는 알림 읽기 없음 — 배너/안내 표시 안 함
  if (S.settings.notiAuto === false) return false;
  if (!notiAccessGranted()) {
    S.notiAutoOn = false;
    if (S.driving) {
      toast("📲 배달앱 알림 읽기를 허용하면 운행 장부에 금액이 자동 기록돼요 — [필수 권한]에서 켜주세요");
      updatePermBanner();
    }
    return false;
  }
  S.notiAutoOn = true; S.settings.notiAuto = true; saveJSON(LS.settings, S.settings);
  try { pollNativeNotifications(); } catch (e) { /* ignore */ }
  toast("📲 운행 시작 — 배달앱 알림 읽기 자동 ON (금액·카드 자동 기록)", "ok");
  return true;
}
/* v4.0.5: 플로팅 자동 표시(기본 ON) — 대표님 지시 "플로팅 켜는 거 자동으로 하자"
 *  · 운행 시작 → [다른 앱 위에 표시] 권한이 있으면 자동으로 플로팅 위젯 ON
 *  · 운행 종료 → 자동으로 플로팅 위젯 OFF */
function overlayAutoOn() { return S.settings.overlayAuto !== false; }
function autoOverlayForDriving(on) {
  if (!overlayAutoOn()) { S.settings.overlayOn = false; saveJSON(LS.settings, S.settings); renderMapOverlays(); return false; }
  if (!S.native) { S.settings.overlayOn = !!on; saveJSON(LS.settings, S.settings); renderMapOverlays(); return false; }
  if (on) {
    if (!overlayNativeOn()) {
      S.settings.overlayOn = false; saveJSON(LS.settings, S.settings);
      toast("🪟 플로팅 위젯은 ‘다른 앱 위에 표시’ 권한을 허용하면 운행 시작 시 자동으로 떠요");
      renderMapOverlays();
      return false;
    }
    let ok = false;
    try { ok = !!safeNative("startOverlay"); } catch (e) { ok = false; }
    S.settings.overlayOn = ok; saveJSON(LS.settings, S.settings);
    if (ok) { try { updateOverlayStats(); } catch (e) { /* ignore */ } toast("🪟 운행 시작 — 플로팅 위젯 자동 ON (배민·쿠팡 위에 표시)", "ok"); }
    renderMapOverlays(); renderHub();
    return ok;
  }
  try { safeNative("stopOverlay"); } catch (e) { /* ignore */ }
  if (S.settings.overlayOn) toast("🪟 운행 종료 — 플로팅 위젯 자동 OFF");
  S.settings.overlayOn = false; saveJSON(LS.settings, S.settings);
  renderMapOverlays(); renderHub();
  return true;
}
function toggleMapOverlay() {
  S.settings.overlayOn = !S.settings.overlayOn;
  saveJSON(LS.settings, S.settings);
  if (!S.native) {
    renderMapOverlays();
    toast(S.settings.overlayOn ? "🪟 플로팅 위젯은 안드로이드 앱에서 동작해요" : "🪟 플로팅 위젯을 껐어요");
    return;
  }
  if (S.settings.overlayOn) {
    if (!overlayNativeOn()) { toast("‘다른 앱 위에 표시’ 권한이 필요해요 — 설정 화면으로 이동합니다", "err"); safeNative("openOverlaySettings"); renderMapOverlays(); return; }
    const ok = safeNative("startOverlay");
    updateOverlayStats();
    toast(ok ? "🪟 플로팅 위젯 ON — 배민·쿠팡 위에 오늘 건수·금액·무전 버튼이 떠요" : "플로팅 위젯을 켜지 못했어요", ok ? "ok" : "err");
  } else {
    safeNative("stopOverlay");
    toast("🪟 플로팅 위젯을 껐어요");
  }
  renderMapOverlays(); renderHub();
}
function openOverlaySheet() {
  const desc = "배민·쿠팡 앱 위에 <b>초소형 플로팅 위젯</b>을 띄워요. ① 오늘 건수·총금액, ② 안전운행 주의 구간 접근 시 <b>경광 반짝임</b>, ③ 🎙 원터치 무전. 창은 드래그로 옮길 수 있어요.";
  if (!S.native) {
    openSheet({
      title: "🪟 플로팅 위젯 (배민·쿠팡 위에)",
      desc,
      body: `<div class="log-empty">안드로이드 앱에서 사용할 수 있어요.<br>현재 표시 내용: <b>${esc(overlayText())}</b></div>
        <div class="card tight flat" style="margin-top:10px"><div class="hint">지도 ＋ 버튼 → 플로팅 위젯에서 켜고 끌 수 있어요.</div></div>`,
    });
    return;
  }
  const running = !!safeNative("isOverlayRunning");
  const perm = !!safeNative("hasOverlayPermission");
  openSheet({
    title: "🪟 플로팅 위젯 (배민·쿠팡 위에)",
    desc,
    body: `<div class="card tight flat"><div class="card-head" style="margin-bottom:4px"><h3>상태</h3><span class="badge ${running ? "mint" : "orange"}">${running ? "표시 중" : "꺼짐"}</span></div>
        <div class="sub" style="font-size:11.5px;color:var(--muted);line-height:1.6">다른 앱 위에 표시 권한: <b>${perm ? "허용됨" : "필요"}</b><br>현재 표시 내용: <b>${esc(overlayText())}</b><br>표시 구성: 오늘 건수·총금액 · 안전운행 반짝임 · 🎙 무전</div>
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
            toast(ok ? "🪟 배민·쿠팡 위에 오늘 건수·금액·무전 위젯을 띄웠어요" : "플로팅 위젯을 켜지 못했어요", ok ? "ok" : "err");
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
    desc: "",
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
/* ════════════════════════ v4.0.3: 필수 시스템 권한 게이트 (Android · Google Play 권한 고지 기준) ════════════════════════
 * · 핵심 동작(위치 공유·안전운행 안내·플로팅 위젯·알림·걸음 수)에 필요한 시스템 권한을 모두 허용해야 운행/공유를 시작한다.
 * · 민감 권한(백그라운드 위치·다른 앱 위에 표시·알림) 요청 직전 [눈에 띄는 공개(Prominent Disclosure) 1문장 + 동의 및 설정하기] 를 먼저 띄운다.
 * · 권한을 거부해도 앱이 먹통이 되지 않는다 — 기본 지도·설정·개인정보처리방침은 열람 가능, 운행/공유만 잠금(제한 모드) + [권한 허용 후 시작] 배너.
 * · 웹(PWA)에서는 브라우저 권한 팝업으로 처리하므로 게이트를 건너뛴다. */
const PERM_GATE_ITEMS = [
  /* v4.0.5 원스톱: 일반 런타임 권한(위치·알림·신체 활동·마이크)은 [⚡ 기본 권한 한 번에 허용] 1탭으로 시스템 팝업이 연달아 뜬다 */
  { key: "location", title: "정확한 위치", why: "운행 중 친구와 실시간 위치 공유 · 안전운행 구간 안내", chk: "checkLocationPermission", ask: "requestLocationPermission", sensitive: false, runtime: true },
  { key: "notifications", title: "알림 허용", why: "안전운행 음성·주문·긴급 SOS 알림 수신", chk: "checkNotificationPermission", ask: "requestNotificationPermission", sensitive: true, runtime: true },
  { key: "activity", title: "신체 활동(만보기)", why: "걸음 센서로 도보·주행을 구분하고 오늘 걸음 수 계산", chk: "checkActivityPermission", ask: "requestActivityPermission", sensitive: false, runtime: true },
  { key: "microphone", title: "마이크", why: "실시간 음성방·무전·1:1 통화 (AI 풍절음 제거)", chk: "checkMicPermission", ask: "requestMicPermission", sensitive: false, runtime: true },
  /* 설정 화면 이동이 필요한 특수 권한 — 각각 1줄 굵은 길잡이 + 패키지 직행 Intent */
  { key: "backgroundLocation", title: "백그라운드 위치", why: "배달앱을 쓰는 동안에도 위치 공유가 끊기지 않도록 유지", chk: "checkBackgroundLocationPermission", ask: "requestBackgroundLocationPermission", sensitive: true, steps: "① 권한 → ② 위치 → ③ 항상 허용" },
  { key: "overlay", title: "다른 앱 위에 표시", why: "배달앱 위에 오늘 건수·금액·안전운행 반짝임 플로팅 위젯 표시", chk: "checkOverlayPermission", ask: "openOverlaySettings", sensitive: true, steps: "① 다른 앱 위에 표시 → ② 맥시멈라이더 스위치 켜기" },
  { key: "notiAccess", title: "배달앱 알림 읽기", why: "운행 장부 자동 기록 — 배달 완료 금액·카드 결제를 자동으로 읽어요", chk: "hasNotificationAccess", ask: "openNotificationAccessSettings", sensitive: false, steps: "① 목록에서 맥시멈라이더 → ② 스위치 켜기" },
  { key: "battery", title: "배터리 최적화 예외", why: "운행 중 앱이 잠들지 않고 GPS·알림을 계속 유지", chk: "checkBatteryExemption", ask: "requestBatteryExemption", sensitive: false, steps: "① 허용 → ② 배터리 최적화 예외 선택" },
];
let permGateTimer = null;
let permDiscPendingKey = null;
function permGateStatus() {
  if (!S.native) return null;
  let st = null;
  try { const raw = safeNative("getPermissionStatus"); st = raw ? JSON.parse(raw) : null; } catch (e) { st = null; }
  if (!st) {
    st = {};
    for (const it of PERM_GATE_ITEMS) { try { st[it.key] = !!safeNative(it.chk); } catch (e) { st[it.key] = false; } }
  } else {
    // v4.0.5: 누락 키는 브리지 check 함수로 보정
    for (const it of PERM_GATE_ITEMS) {
      if (typeof st[it.key] === "undefined") { try { st[it.key] = !!safeNative(it.chk); } catch (e) { st[it.key] = false; } }
      else st[it.key] = !!st[it.key];
    }
  }
  return st;
}
function permGateMissing(st) {
  if (!st) return [];
  return PERM_GATE_ITEMS.filter((it) => !st[it.key]).map((it) => it.key);
}
function permLocked() {
  if (S.permGateActive) return true;
  const st = permGateStatus();
  return !!st && PERM_GATE_ITEMS.some((it) => !st[it.key]);
}
function updatePermBanner() {
  const b = $("#perm-banner"); if (!b) return;
  const locked = !!S.native && permLocked();
  b.classList.toggle("hidden", !locked);
}
function renderPermGate() {
  const st = permGateStatus() || {};
  const list = $("#perm-gate-list");
  if (!list) return st;
  list.innerHTML = PERM_GATE_ITEMS.map((it) => {
    const ok = !!st[it.key];
    const ico = ok
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4.5"/><circle cx="12" cy="16.2" r=".8" fill="currentColor" stroke="none"/></svg>';
    const steps = (!ok && it.steps) ? `<div class="pg-steps" data-perm-steps="${it.key}"><em>길잡이</em> <b>${esc(it.steps)}</b></div>` : "";
    return `<div class="pg-row ${ok ? "ok" : ""} ${it.steps ? "has-steps" : ""}" data-perm-row="${it.key}">
      <div class="pg-ico" aria-hidden="true">${ico}</div>
      <div class="pg-main"><b>${esc(it.title)}</b><small>${esc(it.why)}</small>${steps}</div>
      ${ok ? '<span class="pg-state ok">허용됨</span>' : `<button class="btn btn-primary btn-sm pg-ask" type="button" data-perm-ask="${it.key}">허용하기</button>`}
    </div>`;
  }).join("");
  const done = PERM_GATE_ITEMS.filter((it) => st[it.key]).length;
  const prog = $("#perm-gate-prog"); if (prog) prog.textContent = `${done} / ${PERM_GATE_ITEMS.length} 허용됨`;
  const fill = $("#perm-gate-fill"); if (fill) fill.style.width = `${Math.round((done / PERM_GATE_ITEMS.length) * 100)}%`;
  list.querySelectorAll("[data-perm-ask]").forEach((b) => b.addEventListener("click", () => askPermissionItem(b.dataset.permAsk)));
  const startBtn = $("#perm-gate-start");
  if (startBtn) startBtn.disabled = done < PERM_GATE_ITEMS.length;
  updatePermBanner();
  return st;
}
function permAskToast(it) {
  if (!it) return;
  if (it.steps) toast(`‘${it.title}’ — ${it.steps} 순서로 눌러주세요`, "ok");
  else toast(`‘${it.title}’ 권한을 허용해 주세요`, "ok");
}
/* v4.0.5 원스톱: 일반 런타임 권한(위치·알림·신체 활동·마이크)을 시스템 팝업으로 한 번에 연달아 요청 */
function requestRuntimePermissionsBulk() {
  if (!S.native) { toast("안드로이드 앱에서 사용할 수 있어요"); return false; }
  // 아직 ‘눈에 띄는 공개’ 전이면 먼저 공개 후 동의 시 일괄 요청
  const pending = PERM_GATE_ITEMS.filter((it) => it.runtime);
  const missing = pending.filter((it) => { try { return !safeNative(it.chk); } catch (e) { return true; } });
  if (!missing.length) { toast("기본 권한이 이미 모두 허용돼 있어요", "ok"); refreshPermGate(); return true; }
  if (!S.permDisclosed) {
    permDiscPendingKey = "__bulk__";
    const d = $("#pg-disclosure"); if (d) d.classList.remove("hidden");
    return true;
  }
  let ok = false;
  try { ok = safeNative("requestRuntimePermissions"); } catch (e) { ok = false; }
  toast(ok === false ? "권한 요청을 시작하지 못했어요 — 항목별 [허용하기]를 눌러 주세요" : "⚡ 위치·알림·신체 활동·마이크 권한을 한 번에 요청하고 있어요", ok === false ? "err" : "ok");
  setTimeout(refreshPermGate, 800);
  setTimeout(refreshPermGate, 2200);
  return true;
}
function askPermissionItem(key) {
  const it = PERM_GATE_ITEMS.find((x) => x.key === key);
  if (!it) return;
  // 민감 권한은 요청 직전 눈에 띄는 공개(Prominent Disclosure)부터
  if (it.sensitive && !S.permDisclosed) {
    permDiscPendingKey = key;
    const d = $("#pg-disclosure"); if (d) d.classList.remove("hidden");
    return;
  }
  try { safeNative(it.ask); } catch (e) { /* ignore */ }
  permAskToast(it);
  setTimeout(refreshPermGate, 700);
}
function hidePermDisclosure() {
  const d = $("#pg-disclosure"); if (d) d.classList.add("hidden");
  permDiscPendingKey = null;
}
function openPermGate() {
  const g = $("#perm-gate"); if (!g) return;
  g.classList.remove("hidden");
  renderPermGate();
  if (!permGateTimer) permGateTimer = setInterval(refreshPermGate, 900);
}
function refreshPermGate() {
  const g = $("#perm-gate");
  const gateShown = g && !g.classList.contains("hidden");
  if (!gateShown) { updatePermBanner(); return; }
  const st = renderPermGate();
  if (st && PERM_GATE_ITEMS.every((it) => st[it.key])) completePermGate();
}
function completePermGate() {
  S.permGateActive = false; S.limitedMode = false;
  hidePermDisclosure();
  if (permGateTimer) { clearInterval(permGateTimer); permGateTimer = null; }
  const g = $("#perm-gate"); if (g) g.classList.add("hidden");
  updatePermBanner();
  toast("필수 권한 허용 완료 — 맥시멈라이더를 시작합니다", "ok");
  renderHub(); renderMapOverlays();
}
function dismissPermGateToLimited() {
  S.permGateActive = false; S.limitedMode = true;
  if (permGateTimer) { clearInterval(permGateTimer); permGateTimer = null; }
  const g = $("#perm-gate"); if (g) g.classList.add("hidden");
  hidePermDisclosure();
  updatePermBanner();
  toast("기본 지도만 볼 수 있어요 — 운행·위치 공유는 권한 허용 후 시작됩니다", "ok");
}
function maybeShowPermGate() {
  const st = permGateStatus();
  if (!st) { S.permGateActive = false; updatePermBanner(); return false; } // 웹/PWA — 브라우저 위치 팝업으로 처리
  if (!PERM_GATE_ITEMS.some((it) => !st[it.key])) { S.permGateActive = false; S.limitedMode = false; updatePermBanner(); return false; }
  S.permGateActive = true;
  openPermGate();
  return true;
}
function bindPermGate() {
  const bulkBtn = $("#perm-gate-bulk");
  if (bulkBtn) bulkBtn.addEventListener("click", () => requestRuntimePermissionsBulk());
  const startBtn = $("#perm-gate-start");
  if (startBtn) startBtn.addEventListener("click", () => { const st = permGateStatus(); if (st && PERM_GATE_ITEMS.every((it) => st[it.key])) completePermGate(); else { toast("아직 허용하지 않은 권한이 있어요 — [허용하기]를 눌러 주세요", "err"); refreshPermGate(); } });
  const later = $("#perm-gate-later");
  if (later) later.addEventListener("click", dismissPermGateToLimited);
  const banner = $("#perm-banner");
  if (banner) banner.addEventListener("click", () => { if (S.native) { S.permGateActive = true; S.limitedMode = false; openPermGate(); } });
  const ok = $("#pg-disc-ok");
  if (ok) ok.addEventListener("click", () => {
    const key = permDiscPendingKey;
    S.permDisclosed = true; saveJSON("rider_perm_disclosed_v1", { at: Date.now() });
    hidePermDisclosure();
    if (key === "__bulk__") {
      try { safeNative("requestRuntimePermissions"); } catch (e) { /* ignore */ }
      toast("⚡ 위치·알림·신체 활동·마이크 권한을 한 번에 요청하고 있어요", "ok");
      setTimeout(refreshPermGate, 800); setTimeout(refreshPermGate, 2200);
      return;
    }
    const it = PERM_GATE_ITEMS.find((x) => x.key === key);
    if (it) {
      try { safeNative(it.ask); } catch (e) { /* ignore */ }
      if (it.steps) toast(`‘${it.title}’ — ${it.steps} 순서로 눌러주세요`, "ok");
      else toast(`‘${it.title}’ 권한을 설정 화면에서 허용해 주세요`, "ok");
    }
    setTimeout(refreshPermGate, 700);
  });
  const cancel = $("#pg-disc-cancel");
  if (cancel) cancel.addEventListener("click", hidePermDisclosure);
}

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
  onResume() { pollNativeNotifications(); pollNativeSensor(); try { refreshPermGate(); } catch (e) { /* ignore */ } if (S.driving) { try { ensureGeoWatch(true); pushPresenceNow(); } catch (e) { /* ignore */ } } },
  /* v4.0.5: Android AudioManager 전화 통화 감지 → 자동 음소거·방 알림·자동 복귀 */
  onPhoneCallState(inCall) { try { handlePhoneCallState(!!inCall); } catch (e) { /* ignore */ } },
};

/* v4.0.4: 음성 DSP 테스트·진단 훅 */
window.__riderVoiceFx = {
  simulateSpeaking: (on) => simulateSpeaking(!!on),
  getStats: () => getVoiceFxStats(),
  isEnabled: () => isAiNoiseCancelOn(),
  setEnabled: (on) => { setAiNoiseCancel(!!on); return isAiNoiseCancelOn(); },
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
    restrooms: (S.state?.restrooms || []).map((r) => ({ id: r.id, name: r.name, status: r.status, password: r.password, changePw: r.changePw || null, authoredBy: r.authorName, verifiedBy: r.verifiedByName || null, sample: !!r.sample, verifyCount: restVerifyCount(r), needCount: CROSS_VERIFY_NEED })),
    members: (S.state?.members || []).map((m) => ({ id: m.id, name: m.name, me: !!m.me, lat: m.lat, lng: m.lng, speed: m.speed, tripActive: m.tripActive, online: m.online, driving: !!m.driving, stats: m.stats, voice: m.voice, motion: m.motion || null, hasPhoto: !!m.photo })),
    messages: (S.backend?.messages || []).map((m) => ({ id: m.id, kind: m.kind, from: m.from, name: m.name, text: m.text, label: m.label, lat: m.lat, lng: m.lng, pinKind: m.pinKind, dur: m.dur, mine: !!m.mine, url: !!m.url, loading: !!m.loading, g: m.g, gid: m.gid, data: m.data || null, place: m.place, category: m.category, note: m.note })),
    voice: S.backend?.voice ? { in: !!S.backend.voice.in, muted: !!S.backend.voice.muted, sent: S.backend.voiceStats?.sent || 0, recv: S.backend.voiceStats?.recv || 0, speaking: !!(S.backend.voice.in && getVoiceFxStats().speaking), aiNoise: S.settings.aiNoiseCancel !== false, fx: getVoiceFxStats() } : null,
    voicefx: getVoiceFxStats(),
    voiceVols: { ...(S.voiceVols || {}) },
    speaker: getSpeakerState(),
    phoneCall: { active: phoneCallActive(), since: S.phoneCall?.since || 0, until: S.phoneCall?.until || 0 },
    sound: soundState(),
    overlay: { on: !!S.settings.overlayOn, auto: overlayAutoOn(), native: !!S.native, running: !!(S.native && S.native.isOverlayRunning ? (() => { try { return safeNative("isOverlayRunning"); } catch (e) { return false; } })() : false) },
    notiAuto: { granted: notiAccessGranted(), auto: !!S.notiAutoOn, setting: S.settings.notiAuto !== false },
    permItems: PERM_GATE_ITEMS.map((it) => ({ key: it.key, title: it.title, steps: it.steps || "", runtime: !!it.runtime, sensitive: !!it.sensitive })),
    invite: { link: inviteLink(), pending: S.pendingInvite, room: S.room ? S.room.code : "" },
    liveBadge: liveNetworkStats(),
    mileageNote: "적립된 마일리지는 추후 오픈되는 유료 기능 이용 시 사용할 수 있습니다",
    music: S.musicStation ? S.musicStation.state : null,
    profilePhoto: S.profile?.photo ? { has: true, len: S.profile.photo.length, rev: photoRevOf(S.profile.photo), jpeg: /^data:image\/jpeg/.test(S.profile.photo) } : { has: false, len: 0, rev: "", jpeg: false },
    voicePanel: {
      inVoice: !!(S.backend && S.backend.voice && S.backend.voice.in),
      visible: !!($("#voice-panel") && !$("#voice-panel").classList.contains("hidden")),
      slimVisible: !!($("#voice-bar") && !$("#voice-bar").classList.contains("hidden")),
      mapPanelVisible: !!($("#mc-voice-panel") && !$("#mc-voice-panel").classList.contains("hidden")),
      participants: voiceParticipants().map((p) => ({ id: p.id, name: p.name, me: p.me, speaking: p.speaking, muted: p.muted, hasPhoto: !!p.photo })),
    },
    hubTiles: Array.from(document.querySelectorAll(".hub-tile")).map((b) => b.dataset.action),
    relay: S.backend?.status ? { ...S.backend.status } : null,
    ptt: { rec: !!S.ptt.rec },
    chatUnread: S.chatUnread,
    camAlert: S.camAlert ? { name: S.camAlert.cam.name, type: S.camAlert.cam.type, limit: S.camAlert.cam.limit, speed: S.camAlert.speed || 0, distM: Math.round(S.camAlert.distKm * 1000) } : null,
    ledger: S.ledger,
    settings: S.settings,
    /* v3 */
    bizCutoff: bizCutoff(), bizOffset: S.bizOffset, bizViewKey: bizViewKey(), bizLabel: bizRangeLabel(bizViewKey(), bizCutoff()),
    days: S.days, week: currentWeekStats(),
    bike: S.bike, bikeCategory: bikeMaintOpts().category, bikeItems: currentMaintItems().map((x) => ({ key: x.key, name: x.name, pct: +x.pct.toFixed(3), level: x.level, remain: +x.remain.toFixed(2), remainToLimit: +x.remainToLimit.toFixed(2), used: +x.used.toFixed(2), recKm: x.recKm, limitKm: x.limitKm, rangeLow: x.rangeLow, rangeHigh: x.rangeHigh, graceKm: x.graceKm })),
    motion: S.motion, sensor: S.sensor, stepsToday: todayStepCount(),
    permGateActive: !!S.permGateActive, limitedMode: !!S.limitedMode, permGateMissing: S.native ? permGateMissing(permGateStatus()) : [],
    evidence: S.evidence.slice(0, 12), evidenceCount: S.evidence.length,
    sos: { active: S.sos.active, id: S.sos.id, reason: S.sos.reason, incoming: (S.sos.incoming || []).map((s) => ({ ...s })) },
    tipVotes: S.tipVotes, tips: tipsFromMessages(),
    weather: S.weather, weatherErr: S.weatherErr, lastPrecipAlert: S.lastPrecipAlert || null,
    overlayText: S.overlayText, native: !!S.native,
    /* v3.1 */
    restRadius: restRadiusSummary(),
    mapRestNear: !!S.mapRestNear,
    showRestPins: !!S.showRestPins,
    restKing: restroomKingBoard().slice(0, 5),
    restroomVault: restroomVaultStatus(),
    globalRestroom: S.backend && typeof S.backend.globalRestroomStatus === "function" ? S.backend.globalRestroomStatus() : null,
    tipVerifyMileage: { verify: TIP_VERIFY_MILEAGE, verified: TIP_VERIFIED_MILEAGE },
    gps: restAnchor(),
    call: S.call ? { ...S.call.state, supported: CallManager.supported(), signalKinds: S.call.sentKinds.slice(-12) } : null,
    /* v4.0.1 */
    mapFit: mapView.fitInfo(),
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
    hazards: activeHazards().map((h) => ({ id: h.id, kind: h.kind, lat: h.lat, lng: h.lng, note: h.note || "", at: h.at, expiresAt: h.expiresAt, name: h.name || "", from: h.from || "", status: h.quashed ? "quashed" : (isHazardVerified(h) ? "verified" : "pending"), verifyCount: hazardVerifyCount(h), needCount: CROSS_VERIFY_NEED, quashed: !!h.quashed, remainMin: Math.max(1, Math.ceil(((h.expiresAt || 0) - Date.now()) / 60000)) })),
    bikeReviews: S.bikeReviews.slice(0, 50),
    bikeReports: S.bikeReports.slice(0, 30),
    bikeCenterCount: bikeCentersList().length,
    bikePriceStats: bikePriceStats(),
    bikeCertified: bikeCertifiedPrices(null).slice(0, 30),
    bikeVotes: S.bikeVotes,
    receipts: S.receipts.slice(0, 40).map((r) => ({ id: r.id, at: r.at, category: r.category, amount: r.amount, memo: r.memo, hasThumb: !!r.thumb, month: receiptMonthKey(r.at), byName: r.byName })),
    expenseCandidates: (S.expenseCandidates || []).slice(0, 20).map((c) => ({ id: c.id, amount: c.amount, merchant: c.merchant, category: c.category, at: c.at })),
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
    reportFuelPrice, reportBssStation, reportBssStatus,
    openPlaceSheet, openVehicleSheet, loadNearbyFuelStations, toggleMapPlaces, toggleMapOverlay, setLedgerView, openGoalSheet,
    refreshReportUi, getPlaceMarkers: placeMarkersForMap, openPlaceDetail,
    handleV3Event, checkCameraAlert, overlayText, updateOverlayStats, speak: announce,
    KATEC, fetchOpinetAround, fetchOpinetAvg, opinetHttpGet, bssStatusOf,
    sfx, playCalmChime, reportHazard, handleHazardEvent, activeHazards, pruneHazards, openHazardSheet,
    bikeCentersList, bikePriceStats, addBikeReview, openBikeSheet, openBikeReviewSheet, requestBikeHelp, handleHelpEvent, openPartnerInquirySheet, bikeVote, bikeVoteCounts, bikeCertifiedPrices, bikeCertifiedFor,
    openReceiptBoxSheet, receiptMonthlySummary, exportReceiptsCSV, exportReceiptsSummary, receiptsForMonth, parseCardExpenseText, classifyExpenseCategory,
    openLoungeSheet, selectLoungeTopic, loungeClient: () => loungeEnsureClient(), loungeMessages: () => loungeMessages, renderLoungePanel,
    rpsJudge, makeLadder, parseDeliveryNotification, drawWatermark, createTripTracker,
    onNativeNotifications, injectSensor, updateMyMotion, updateOverlayStats, overlayText,
    addEvidencePoint, recordEvidenceNow, autoEvidenceFromPos,
    checkWeather, checkMaintAlerts, rolloverToday,
    openFriendCompare, openMealSheet, openMaintSheet, openMaintDoneForm, currentMaintItems, bikeMaintOpts, openFoodFunSheet, detectBikeCategory, MAINT_CATEGORIES,
    openWeatherSheet, updateWeatherWidget, toggleWeatherPop, openSafetyQuickSheet, reportSafetyQuick, SAFETY_QUICK_KINDS, shareRecordCard, openPokeSheet, pokeMember, checkShiftWeatherGear, shiftPrecipForecast, renderMapChat, selectMapChatTopic, sendMapChat, openTipForm, openTipDetail, openSosSheet, startSosCountdown, sendSosNow, endSos,
    castTipVote, castTipVerify, applyTipVerify, isTipVerified, TIP_VERIFY_MILEAGE, TIP_VERIFIED_MILEAGE, sendTipEvent: async (data) => { const ev = { t: "tip", id: uid("tip"), from: S.profile.id, name: S.profile.name, at: Date.now(), ...data }; handleV3Event(ev); try { await S.backend.sendRaw?.(ev); } catch (e) { /* ignore */ } return ev; },
    sendGameEvent, sendMealEvent, castMealVote, castMealRsvp, pickRpsForGid, joinBet,
    openSensorSheet, openNativePermSheet, openOverlaySheet, PERM_GATE_ITEMS, maybeShowPermGate, renderPermGate, refreshPermGate, permGateStatus, permGateMissing, openPermGate, completePermGate, dismissPermGateToLimited, permLocked,
    /* v4.0.4 */
    openMusicSheet, openChatMoreSheet, openTurnSheet, toggleAiNoiseFromUi, simulateSpeaking: simulateSpeakingFor, simulateSpeakingFor,
    toggleVoiceSpeakerUi, getSpeakerState, applyVoiceAudio, stopVoiceAudio, setSpeakerPref, simSpeakerBluetooth: simBluetooth, hasNativeSpeaker,
    inviteLink, openMyQrSheet, shareText, shareRestroomCard, shareTipCard, restShareText, tipShareText, liveNetworkStats, renderLiveBadge, maybeAutoJoinInvite, readInviteParams, qrSvg, qrMatrix,
    musicShare(url) { const st = initMusicStation(); return st ? st.share(url) : { ok: false, error: "음악을 시작할 수 없어요" }; },
    musicToggle() { return S.musicStation?.togglePlay(); },
    musicStop() { S.musicStation?.stop(); },
    musicVolume(v) { const st = initMusicStation(); return st ? st.setVolume(v) : null; },
    applyParticipantVolume, toggleParticipantMute, voiceVolumes: () => ({ ...(S.voiceVols || {}) }),
    musicOnRemote(p) { return handleMusicSignal(p); },
    compressAvatarFile, setProfilePhoto, avatarHTML, renderVoiceBar, renderVoicePanel: renderVoiceBar, voiceParticipants,
    parseYouTubeUrl, getVoiceFxStats, onVoiceActivity,
    iceConfig: () => { const sm = iceConfigSummary(); return { ...sm, servers: iceConfigSummary() }; },
    setAiNoiseCancel(v) { S.settings.aiNoiseCancel = !!v; saveJSON(LS.settings, S.settings); setAiNoiseCancel(!!v); renderVoiceBar(); return S.settings.aiNoiseCancel; },
    /* v4.0.5 */
    handlePhoneCallState, phoneCallActive, phoneCallNoticeText, autoOverlayForDriving, overlayAutoOn, autoNotiLedgerForDriving, notiAccessGranted, requestRuntimePermissionsBulk, soundState,
    verifyHazard, applyHazardVerify, reportHazardFalse, applyHazardReport, isHazardVerified, hazardVerifyCount, hazardVerifyBadge, CROSS_VERIFY_NEED, FALSE_REPORT_NOTICE, castTipReport, restVerifyCount, restVerifyList,
    setBizOffset(n) { S.bizOffset = Math.max(-14, Math.min(0, Number(n) || 0)); renderLedger(); },
    resetTipVotes() { S.tipVotes = {}; saveJSON(LS.tipVotes, {}); renderBuildingTips(); },
    /* v3.1: 내 주변 화장실 반경·재정렬 + 1:1 음성 통화 */
    setRestRadius, refreshGpsNow, toggleMapNearRest, toggleRestPins, restroomKingBoard, renderRestKingCard, pioneerCreditHTML, openNearRestSheet, onMyPosChanged, restRadiusSummary, sortedRestrooms, applyRestRadius, renderRestGeoBar,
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
