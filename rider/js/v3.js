/* 맥시멈 라이더 v3.0 — 14대 풀옵션 핵심 로직 (순수 계산 + 정적 데이터)
 *  · 영업일(05:59 마감 · 06:00 시작) · 배달 완료 알림에서 금액·플랫폼 인지
 *  · 주행/도보/대기 모션 분류 · 바이크 정비 주기 · 게임/밥 로직
 *  · 배달앱 알림 파싱 · 날씨(강수) · 사진 워터마크
 */
import { clamp, haversineKm } from "./util.js";
import { scoreOf, emptyCounts } from "./geo.js";

/* ════════════════════════ 1. 영업일 (05:59 마감 · 06:00 새 영업일) ════════════════════════ */
export const BIZ_CUTOFFS = [0, 3, 4, 6];
export const pad2 = (n) => String(n).padStart(2, "0");
const WD_KR = ["일", "월", "화", "수", "목", "금", "토"];

export function dateKeyOf(d) {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`;
}
export function parseDateKey(k) {
  const [y, m, d] = String(k).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
/* ts 시각이 속한 영업일 키. cut=6 이면 06:00 부터 다음 날 영업일, 05:59 까지는 전날 영업일. */
export function bizKeyFor(ts, cut = 6) {
  const d = new Date(ts);
  d.setHours(d.getHours() - (BIZ_CUTOFFS.includes(+cut) ? +cut : 6));
  return dateKeyOf(d);
}
export function shiftDateKey(key, n) {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + n);
  return dateKeyOf(d);
}
export function bizDayShort(key) {
  const d = parseDateKey(key);
  return `${d.getMonth() + 1}/${d.getDate()} (${WD_KR[d.getDay()]})`;
}
export function bizRangeLabel(key, cut = 6) {
  const c = BIZ_CUTOFFS.includes(+cut) ? +cut : 6;
  const start = parseDateKey(key); start.setHours(c, 0, 0, 0);
  const end = new Date(start.getTime() + 24 * 3600 * 1000 - 60000);
  const startLbl = `${start.getMonth() + 1}/${start.getDate()} (${WD_KR[start.getDay()]}) ${pad2(start.getHours())}:00`;
  const endLbl = `${end.getMonth() + 1}/${end.getDate()} (${WD_KR[end.getDay()]}) ${pad2(end.getHours())}:${pad2(end.getMinutes())}`;
  return `${startLbl} ~ ${endLbl}`;
}

/* 주간(월~일) 키: 그 주 월요일 날짜 */
export function weekKeyOf(dayKey) {
  const d = parseDateKey(dayKey);
  const dow = d.getDay(); // 0=일
  const shift = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + shift);
  return dateKeyOf(d);
}
export function weekRangeLabel(weekKey) {
  const mon = parseDateKey(weekKey);
  const sun = new Date(mon.getTime()); sun.setDate(sun.getDate() + 6);
  return `${mon.getMonth() + 1}/${mon.getDate()} ~ ${sun.getMonth() + 1}/${sun.getDate()}`;
}
/* days: { 'YYYY-MM-DD': {distanceKm,maxSpeed,counts,tripTimeSec} } → 이번 주 합산 */
export function weekStatsFor(weekKey, days = {}) {
  const out = { distanceKm: 0, maxSpeed: 0, counts: emptyCounts(), tripTimeSec: 0, days: 0 };
  for (const [k, v] of Object.entries(days || {})) {
    if (weekKeyOf(k) !== weekKey || !v) continue;
    out.days += 1;
    out.distanceKm += +v.distanceKm || 0;
    out.maxSpeed = Math.max(out.maxSpeed, +v.maxSpeed || 0);
    out.tripTimeSec += +v.tripTimeSec || 0;
    for (const key of Object.keys(out.counts)) out.counts[key] += +((v.counts || {})[key]) || 0;
  }
  out.score = scoreOf(out.counts);
  return out;
}

/* ════════════════════════ 2. (v4.0.1 제거) 정산일 자동 계산 블록 ════════════════════════
 * 대표님 지시: 정산일 계산·입금 확인 등은 타사 정산 사이트를 이용하므로 앱에서 전부 뺐다.
 * 앱은 드림라이더처럼 배달 알림에서 ‘금액·플랫폼·건수’만 인지해 오늘 수익을 바로 누적·표시하는 데 집중한다. */

/* ════════════════════════ 3. 바이크 정비 주기 (v4.0.3 차종별 권장 범위 · 주행 스타일 · 최대 유예 상한선) ════════════════════════ */
export const MAINT_CATEGORIES = {
  scooter125: { label: "스쿠터 125", parts: {
    oil: { name: "엔진오일", range: [1500, 2500] },
    mission: { name: "미션오일", range: [5000, 10000] },
    belt: { name: "구동계·벨트", range: [15000, 20000] },
    brake: { name: "브레이크 패드", range: [8000, 12000] },
    tire: { name: "타이어", range: [10000, 15000] },
  } },
  big: { label: "빅스쿠터 300+", parts: {
    oil: { name: "엔진오일", range: [3000, 5000] },
    mission: { name: "미션오일", range: [6000, 12000] },
    belt: { name: "구동계·벨트", range: [20000, 25000] },
    brake: { name: "브레이크 패드", range: [10000, 15000] },
    tire: { name: "타이어", range: [12000, 18000] },
  } },
  underbone: { label: "커브·언더본", parts: {
    oil: { name: "엔진오일", range: [2000, 3000] },
    mission: { name: "미션오일", range: [4000, 8000] },
    belt: { name: "체인·구동계", range: [15000, 20000] },
    brake: { name: "브레이크 패드", range: [8000, 12000] },
    tire: { name: "타이어", range: [10000, 15000] },
  } },
  ev: { label: "전기스쿠터", parts: {
    belt: { name: "구동계·벨트", range: [15000, 20000] },
    brake: { name: "브레이크 패드", range: [8000, 12000] },
    tire: { name: "타이어", range: [10000, 15000] },
  } },
};
export const MAINT_GRACE = [300, 500];
export function detectBikeCategory(bikeName = "", vehicleType = "ice") {
  if (vehicleType === "ev") return "ev";
  const s = String(bikeName || "");
  if (/전기|전동|\bEV\b|GS100|EM-?1S|Q2|재피/i.test(s)) return "ev";
  if (/커브|언더본|CT125|C125|슈퍼커브|비즈|위바이크/i.test(s)) return "underbone";
  if (/[3-9]\d\d|1\d{3}|XMAX|TMAX|포르자|버그만|NSS|다운타운|아크|맥시|빅스쿠터/i.test(s)) return "big";
  return "scooter125";
}
export function maintItems(totalKm = 0, lastService = {}, opts = {}) {
  const cat = MAINT_CATEGORIES[opts.category] ? opts.category : "scooter125";
  const style = opts.style === "harsh" ? "harsh" : "normal";
  const grace = +opts.graceKm > 0 ? +opts.graceKm : 300;
  const custom = opts.customKm || {};
  const tot = Math.max(0, +totalKm || 0);
  const defs = MAINT_CATEGORIES[cat].parts;
  return Object.entries(defs).map(([key, def]) => {
    const [lo, hi] = def.range;
    let recKm = style === "harsh" ? Math.round(lo) : Math.round((lo + hi) / 2);
    const cst = +custom[key];
    if (cst > 0) recKm = Math.round(cst);
    const limitKm = recKm + grace;
    const base = Number(lastService[key] ?? 0) || 0;
    const used = Math.max(0, tot - base);
    const pct = clamp(used / limitKm, 0, 1);
    const over = Math.max(0, used - recKm);
    const remain = Math.max(0, recKm - used);
    const remainToLimit = Math.max(0, limitKm - used);
    const level = used >= limitKm ? "danger" : used >= recKm ? "warn" : "ok";
    return { key, name: def.name, rangeLow: lo, rangeHigh: hi, recKm, limitKm, graceKm: grace, custom: cst > 0, base, used, pct, over, remain, remainToLimit, level, category: cat, style };
  });
}
export function maintBadge(item) {
  if (item.level === "danger") return `${item.name} 위험 — 최대 유예 초과`;
  if (item.level === "warn") return `${item.name} 주의 — 권장 도달`;
  return "";
}

/* ════════════════════════ 4. 주행 vs 도보 vs 대기 모션 분류 ════════════════════════ */
export const MOTION_META = {
  riding: { emoji: "🏍️", label: "주행 중", cls: "riding" },
  walking: { emoji: "🚶", label: "도보 중", cls: "walking" },
  idle: { emoji: "☕", label: "대기 중", cls: "idle" },
  offline: { emoji: "⚫", label: "오프라인", cls: "offline" },
};
/* 걸음수(분당)·가속도 분산·GPS 속도 결합 (Life360 방식) */
export function classifyMotion({ speedKmh = 0, stepsPerMin = 0, accelVar = 0, driving = true, hasPos = true } = {}) {
  // v4.0.2: 운행 스위치 ON → 정지(0km/h)·GPS 대기 중이어도 즉시 '주행 중(riding)'.
  // 걷는 신호(걸음수)가 뚜렷할 때만 '도보 중', 운행 종료 시 '오프라인'.
  if (!driving) return "offline";
  const spd = Math.max(0, Number(speedKmh) || 0);
  const steps = Math.max(0, Number(stepsPerMin) || 0);
  if (spd >= 12) return "riding";
  if (steps >= 18) return "walking";
  if (spd >= 8) return steps >= 8 ? "walking" : "riding";
  if (spd >= 1.5) return steps >= 8 ? "walking" : "riding";
  if (steps >= 8) return "walking";
  if (accelVar >= 3.2 && steps >= 3) return "walking";
  return "riding";
}
export function motionOfMember(m = {}) {
  const online = m.online !== undefined ? m.online : true;
  const hasPos = m.lat != null && m.lng != null;
  let mode = m.motion && m.motion.mode;
  if (!mode) {
    mode = classifyMotion({
      speedKmh: m.speed || 0, stepsPerMin: m.stepsPerMin || 0,
      driving: online && m.driving !== false, hasPos,
    });
  }
  if (!online) mode = "offline";
  const meta = MOTION_META[mode] || MOTION_META.idle;
  const speed = Math.max(0, Math.round(Number(m.speed) || 0));
  return { mode, emoji: meta.emoji, label: meta.label, cls: meta.cls, speed, text: mode === "offline" ? "⚫ 오프라인" : `${meta.emoji} ${meta.label} · ${speed}km/h` };
}

/* ════════════════════════ 5. 친구 내기·미니게임 ════════════════════════ */
export const RPS_LABEL = { rock: "✊ 바위", paper: "✋ 보", scissors: "✌ 가위" };
export const RPS_BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
export function rpsJudge(picks = []) {
  const valid = picks.filter((p) => RPS_LABEL[p.pick]);
  if (valid.length < 2) return null;
  const kinds = new Set(valid.map((p) => p.pick));
  if (kinds.size === 1) return { draw: true, detail: "무승부 — 다 같은 걸 냈어요" };
  const wins = new Map();
  for (const p of valid) {
    let w = 0;
    for (const q of valid) if (RPS_BEATS[p.pick] === q.pick) w += 1;
    wins.set(p.id || p.name, w);
  }
  const max = Math.max(...wins.values());
  const winners = valid.filter((p) => wins.get(p.id || p.name) === max);
  if (winners.length === 1) return { draw: false, winnerId: winners[0].id, winnerName: winners[0].name, detail: `${winners[0].name} 승리!` };
  return { draw: true, detail: "무승부" };
}
export function roulettePickIndex(n, rnd = Math.random) {
  return Math.min(n - 1, Math.floor(rnd() * n));
}
/* 사다리타기: 참가자 n명, 상품 n개, 가로줄 rows개 */
export function makeLadder(players = [], prizes = [], rnd = Math.random) {
  const n = players.length;
  const rows = Math.max(4, Math.min(8, n + 3));
  const rungs = [];
  for (let r = 0; r < rows; r++) {
    const row = new Array(Math.max(0, n - 1)).fill(false);
    let last = false;
    for (let c = 0; c < n - 1; c++) {
      const on = !last && rnd() < 0.42;
      row[c] = on; last = on;
    }
    rungs.push(row);
  }
  const mapping = players.map((pl, i) => {
    let col = i;
    for (let r = 0; r < rows; r++) {
      const row = rungs[r];
      if (col < n - 1 && row[col]) col += 1;
      else if (col > 0 && row[col - 1]) col -= 1;
    }
    return { name: typeof pl === "string" ? pl : pl.name, id: pl.id || "", prize: prizes[col] || prizes[col % prizes.length] || "?" };
  });
  return { players: players.map((p) => (typeof p === "string" ? p : p.name)), prizes: prizes.slice(0, n), rungs, mapping };
}

/* ════════════════════════ 6. 밥 메뉴 · 식당 · 약속 정적 데이터 ════════════════════════ */
export const MENU_POOL = [
  "김치찌개", "된장찌개", "제육볶음", "짜장면", "짬뽕", "돈까스", "라면", "국밥",
  "분식(떡볶이)", "초밥", "치킨", "버거", "카레", "냉면", "샐러드", "탕수육",
];
/* 시범 데이터 (오금·가락·문정 일대 기준 · 실제 영업정보 아님) */
export const SAMPLE_RESTAURANTS = [
  { id: "sr1", name: "오금골 김치찌개", menu: "김치찌개", lat: 37.5029, lng: 127.1271, parking: true, parkingNote: "상가 뒤편 주차장 3대 · 바이크는 매장 앞", note: "점심 11:30~13:30 웨이팅 있음 · 1인 9,000원" },
  { id: "sr2", name: "오금 순대국밥", menu: "국밥", lat: 37.5018, lng: 127.1288, parking: false, parkingNote: "골목길 바이크 정차 어려움", note: "24시 영업 · 1인 10,000원" },
  { id: "sr3", name: "오금역 분식천국", menu: "분식(떡볶이)", lat: 37.5024, lng: 127.1283, parking: false, parkingNote: "역 출구 앞 보도 정차 · 사장님 양해 필요", note: "김밥·라면·떡볶이 세트 8,000원" },
  { id: "sr4", name: "가락 짬뽕·짜장", menu: "짬뽕", lat: 37.4931, lng: 127.119, parking: true, parkingNote: "가락시장 주차장 이용 (30분 무료)", note: "점심·저녁 모두 중식" },
  { id: "sr5", name: "문정 수제 돈까스", menu: "돈까스", lat: 37.486, lng: 127.1223, parking: true, parkingNote: "건물 지하주차장 · 바이크 가능", note: "1인 12,000원 · 문정법조단지" },
  { id: "sr6", name: "경찰병원역 제육볶음", menu: "제육볶음", lat: 37.4955, lng: 127.1252, parking: false, parkingNote: "편의점 옆 잠깐 정차", note: "1인 10,000원" },
];

export const PEAK_TIMES = [
  { key: "lunch", label: "점심 피크", emoji: "🍱", start: 11 * 60 + 30, end: 13 * 60 + 30, note: "오피스·상가 점심 주문 폭주" },
  { key: "dinner", label: "저녁 피크", emoji: "🔥", start: 17 * 60 + 30, end: 20 * 60, note: "가정 배달·퇴근 시간 수요 최대" },
  { key: "night", label: "야간 피크", emoji: "🌙", start: 22 * 60, end: 24 * 60 + 30, note: "야식·치킨·포차 주문 증가" },
];
export function currentPeak(now = new Date()) {
  const m = now.getHours() * 60 + now.getMinutes();
  for (const p of PEAK_TIMES) {
    if (p.end <= 24 * 60) { if (m >= p.start && m <= p.end) return p; }
    else if (m >= p.start || m <= p.end - 24 * 60) return p;
  }
  return null;
}
export function nextPeak(now = new Date()) {
  const m = now.getHours() * 60 + now.getMinutes();
  let best = null;
  for (const p of PEAK_TIMES) {
    let diff = p.start - m;
    if (diff < 0) diff += 24 * 60;
    if (diff === 0) continue;
    if (!best || diff < best.diff) best = { ...p, diff };
  }
  return best;
}
export const fmtMin = (mins) => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
};
/* 이동노동자 쉼터 후보 (시범 데이터 — 현장 사정에 따라 다를 수 있음) */
export const SHELTERS = [
  { id: "sh1", name: "오금공원 정자·그늘막", lat: 37.5037, lng: 127.1318, hours: "24시간 개방", note: "바이크 주차 여유 · 벤치·화장실 가까움" },
  { id: "sh2", name: "오금역 대합실", lat: 37.5022, lng: 127.128, hours: "첫차~막차", note: "에어컨·난방 · 의자 · 비 피하기 좋음" },
  { id: "sh3", name: "경찰병원역 대합실", lat: 37.4958, lng: 127.1249, hours: "첫차~막차", note: "역사 내 의자·화장실" },
  { id: "sh4", name: "가락시장역 대합실", lat: 37.4929, lng: 127.1184, hours: "첫차~막차", note: "농수산시장 인근 · 새벽 시간대 혼잡" },
  { id: "sh5", name: "올림픽공원역 대합실", lat: 37.516, lng: 127.1309, hours: "첫차~막차", note: "의자·화장실 · 공원 산책로 인접" },
];

/* ════════════════════════ 7. 건물·뒷문 팁 · SOS ════════════════════════ */
export const TIP_CATEGORIES = [
  { value: "elevator", label: "화물 엘리베이터 없음", emoji: "🛗" },
  { value: "no_entry", label: "출입 제한·정문 막힘", emoji: "🚧" },
  { value: "backdoor", label: "음식점 뒷문·직원 출입구", emoji: "🚪" },
  { value: "common_door", label: "공동현관 출입 팁 (통화·호수 필요)", emoji: "🔐" },
  { value: "parking", label: "주차·정차 어려움", emoji: "🅿️" },
  { value: "other", label: "기타 꿀팁", emoji: "📝" },
];
export const TIP_CAT = Object.fromEntries(TIP_CATEGORIES.map((c) => [c.value, c]));
export const SOS_REASONS = [
  { value: "accident", label: "사고·접촉사고", emoji: "💥" },
  { value: "flat", label: "펑크·바퀴 문제", emoji: "🛞" },
  { value: "battery", label: "배터리 방전", emoji: "🔋" },
  { value: "fuel", label: "기름·전기 부족", emoji: "⛽" },
  { value: "other", label: "기타 긴급 상황", emoji: "🆘" },
];
export const SOS_REASON = Object.fromEntries(SOS_REASONS.map((r) => [r.value, r.label]));

/* ════════════════════════ 8. 배달앱 알림 파싱 (NotificationListenerService) ════════════════════════ */
export const DELIVERY_APPS = {
  baemin: { label: "배민커넥트", short: "배민" },
  coupang: { label: "쿠팡이츠 배달파트너", short: "쿠팡이츠" },
  yogiyo: { label: "요기요", short: "요기요" },
};
export function detectDeliveryApp(pkg = "", text = "") {
  const p = String(pkg || "").toLowerCase();
  const t = String(text || "");
  if (p.includes("baemin") || p.includes("woowahan") || /배민커넥트|배민오더|배민\s*배달/.test(t)) return "baemin";
  if (p.includes("coupang") || /쿠팡이츠/.test(t)) return "coupang";
  if (p.includes("yogiyo") || /요기요/.test(t)) return "yogiyo";
  if (/배민/.test(t)) return "baemin";
  return null;
}
/* 순수 알림 읽기 — 완료 알림에서 앱·금액만 추출한다(대리 클릭·화면 제어 없음) */
export function parseDeliveryNotification(n = {}) {
  const text = `${n.title || ""} ${n.text || ""} ${n.bigText || ""}`.trim();
  if (!text) return null;
  if (/광고|프로모션|이벤트\s*안내|쿠폰\s*받기/.test(text) && !/완료/.test(text)) return null;
  const app = detectDeliveryApp(n.pkg || n.packageName || "", text);
  if (!app) return null;
  const done = /(배달\s*완료|배송\s*완료|운행\s*완료|배달완료|완료\s*되었|완료\s*됐|정산\s*완료|적립\s*완료)/.test(text)
    || (/완료/.test(text) && /\d[\d,]*\s*원/.test(text));
  if (!done) return null;
  const am = text.match(/(\d[\d,]{2,})\s*원/);
  const price = am ? parseInt(am[1].replace(/,/g, ""), 10) : 0;
  const at = Number(n.at || n.postTime || Date.now());
  return {
    app: DELIVERY_APPS[app].short,
    appLabel: DELIVERY_APPS[app].label,
    price: Number.isFinite(price) ? price : 0,
    text: text.slice(0, 160),
    at,
    key: String(n.id || `${n.pkg || ""}|${n.title || ""}|${n.text || ""}|${Math.round(at / 1000)}`).slice(0, 120),
  };
}

/* ════════════════════════ 12. 차종(내연기관 / 전기스쿠터) · 공유 배터리(BSS) 규격 · 주유소 (v4.0.1) ════════════════════════ */
export const VEHICLES = {
  ice: { value: "ice", label: "내연기관 (휘발유)", emoji: "🏍️" },
  ev: { value: "ev", label: "전기스쿠터 (공유 배터리)", emoji: "⚡" },
};
/* 국내 공유 배터리 교환(BSS) 규격 — 서로 호환되지 않음. 공식 BSS 위치 API가 없어 앱은 라이더 제보 + 공식 앱/지도 링크로만 안내한다. */
export const BSS_SPECS = [
  { id: "gstation", name: "쿠루 G.Station", spec: "KS 표준형", brands: "대동모빌리티 GS100 / GS100 Lite KS · 이누리 OK1 KS 등", note: "LG에너지솔루션 기반 · 전국 최대망", appUrl: "https://www.koo-roo.com/", mapQuery: "쿠루 G.Station 배터리 교환소" },
  { id: "ostation", name: "쿠루 O.Station", spec: "구형", brands: "X10 · 구형 OK1 KooRoo 등", note: "구형 쿠루 전용 (G.Station과 비호환)", appUrl: "https://www.koo-roo.com/", mapQuery: "쿠루 O.Station 배터리 교환소" },
  { id: "dstation", name: "DNA D-Station", spec: "디스테이션", brands: "DNA모터스 EM-1S · ED-1 등", note: "DNA모터스 전용 배터리 교환", appUrl: "https://www.dnamotors.com/", mapQuery: "DNA D-Station 배터리 교환소" },
  { id: "nanu", name: "에임스 나누(NANU)", spec: "나누", brands: "에임스 레오 등", note: "에임스 전용 배터리 교환", appUrl: "", mapQuery: "에임스 나누 배터리 교환소" },
  { id: "gogoro", name: "닷스테이션 (고고로 Gogoro)", spec: "고고로", brands: "고고로 2 · S2 · 비바믹스 등", note: "고고로·비바믹스 호환", appUrl: "https://www.gogoro.com/kr/", mapQuery: "고고로 닷스테이션 배터리 교환소" },
];
export const BSS_SPEC = Object.fromEntries(BSS_SPECS.map((b) => [b.id, b]));
export const EXPENSE_CATS = [
  { value: "주유", emoji: "⛽" },
  { value: "정비", emoji: "🔧" },
  { value: "식대", emoji: "🍚" },
  { value: "배터리", emoji: "🔋" },
  { value: "기타", emoji: "📝" },
];
export const FUEL_REPORT_MILEAGE = 5;
export const BSS_REPORT_MILEAGE = 10;
export const BSS_STATUS_MILEAGE = 3;
export const BSS_STATUS = [
  { value: "full", label: "완충 여유", emoji: "🔋", cls: "ok" },
  { value: "low", label: "배터리 부족", emoji: "⚠️", cls: "low" },
];
export const BSS_STATUS_MAP = Object.fromEntries(BSS_STATUS.map((x) => [x.value, x]));

/* ════════════════════════ 9. 강수(비·눈) 30분 전 예보 ════════════════════════ */
export async function fetchPrecip(lat, lng) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${Number(lat).toFixed(3)}&longitude=${Number(lng).toFixed(3)}&current=temperature_2m,precipitation,weather_code&minutely_15=precipitation,snowfall&hourly=temperature_2m,precipitation_probability,precipitation,snowfall,weather_code&timezone=Asia%2FSeoul&forecast_days=2`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`날씨 요청 실패 (${res.status})`);
  const j = await res.json();
  const now = Date.now();
  const times = j?.minutely_15?.time || [];
  const prec = j?.minutely_15?.precipitation || [];
  const snow = j?.minutely_15?.snowfall || [];
  let first = null;
  for (let i = 0; i < times.length; i++) {
    const t = new Date(times[i]).getTime();
    if (t + 15 * 60000 < now) continue;
    const p = +prec[i] || 0; const s = +snow[i] || 0;
    if (p >= 0.05 || s >= 0.05) {
      first = { at: t, minutes: Math.max(0, Math.round((t - now) / 60000)), rain: p >= 0.05, snow: s >= 0.05, mm: p };
      break;
    }
  }
  const probs = (j?.hourly?.precipitation_probability || []).slice(0, 24);
  const hTimes = j?.hourly?.time || [];
  const hTemp = j?.hourly?.temperature_2m || [];
  const hPrec = j?.hourly?.precipitation || [];
  const hSnow = j?.hourly?.snowfall || [];
  const hCode = j?.hourly?.weather_code || [];
  const hourly = [];
  for (let i = 0; i < hTimes.length && hourly.length < 12; i++) {
    const t = new Date(hTimes[i]).getTime();
    if (!(t > 0)) continue;
    if (t + 3600000 < now) continue;
    hourly.push({ at: t, temp: hTemp[i] != null ? +hTemp[i] : null, prob: +(probs[i] ?? 0) || 0, precip: +(hPrec[i] || 0), snow: +(hSnow[i] || 0), code: +(hCode[i] ?? 0) || 0 });
  }
  return {
    temp: j?.current?.temperature_2m ?? null,
    nowPrecip: j?.current?.precipitation ?? 0,
    code: j?.current?.weather_code ?? 0,
    todayMaxProb: probs.length ? Math.max(...probs.map((x) => +x || 0)) : null,
    first,
    soon: !!(first && first.minutes <= 30),
    hourly,
    fetchedAt: now,
  };
}

/* ════════════════════════ 10. 증거 타임라인 · 사진 워터마크 ════════════════════════ */
export function fmtStamp(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} (${WD_KR[d.getDay()]}) ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}
export function fmtStampShort(ts) {
  const d = new Date(ts);
  return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
export function coordText(lat, lng) {
  return `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`;
}
export function evidenceText(entry) {
  const kind = entry.kind === "stop" ? "정차" : "이동";
  return `${fmtStamp(entry.at)} · ${kind} · ${entry.address || coordText(entry.lat, entry.lng)} · ${coordText(entry.lat, entry.lng)}${entry.note ? " · " + entry.note : ""}`;
}
/* 사진 위에 시각·GPS·주소·브랜드 워터마크를 합성한다 */
export function drawWatermark(canvas, img, meta = {}) {
  const maxW = 1600;
  const iw = img.naturalWidth || img.width || 1000;
  const ih = img.naturalHeight || img.height || 800;
  const scale = Math.min(1, maxW / Math.max(iw, ih));
  const w = Math.round(iw * scale), h = Math.round(ih * scale);
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  const f1 = Math.max(18, Math.round(w * 0.026));
  const f2 = Math.max(13, Math.round(w * 0.019));
  const lines = (meta.lines || []).filter(Boolean);
  const pad = Math.max(12, Math.round(w * 0.028));
  const boxH = Math.round(pad * 1.5 + f1 * 1.4 + lines.length * f2 * 1.42);
  const gradTop = h - Math.min(h, boxH * 1.7);
  const g = ctx.createLinearGradient(0, gradTop, 0, h);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.4, "rgba(0,0,0,.62)"); g.addColorStop(1, "rgba(0,0,0,.86)");
  ctx.fillStyle = g; ctx.fillRect(0, gradTop, w, h - gradTop);
  const y0 = h - boxH + Math.round(pad * 0.35);
  ctx.fillStyle = "#E5B935";
  ctx.fillRect(pad, y0, Math.max(4, Math.round(w * 0.007)), boxH - pad);
  const tx = pad + Math.max(10, Math.round(w * 0.02));
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `900 ${f1}px "Pretendard", "Noto Sans KR", sans-serif`;
  ctx.fillText(meta.title || "📍 맥시멈 라이더 · 위치·시간 증거 기록", tx, y0);
  ctx.font = `700 ${f2}px "Pretendard", "Noto Sans KR", sans-serif`;
  lines.forEach((ln, i) => { ctx.fillText(String(ln), tx, y0 + f1 * 1.42 + i * f2 * 1.42); });
  // 좌상단 브랜드 태그
  const tag = "MAXIMUM RIDER · EVIDENCE";
  ctx.font = `800 ${Math.max(11, Math.round(w * 0.015))}px "Pretendard", sans-serif`;
  const tw = ctx.measureText(tag).width + 18;
  ctx.fillStyle = "rgba(13,15,18,.72)";
  ctx.fillRect(pad, pad, tw, Math.round(w * 0.015) + 14);
  ctx.fillStyle = "#F2CE5E";
  ctx.fillText(tag, pad + 9, pad + 7);
  return { width: w, height: h };
}

/* 거리(m) 계산 도우미 (쉼터·식당 정렬) */
export function distM(pos, lat, lng) {
  if (!pos || pos.lat == null) return null;
  return haversineKm(pos.lat, pos.lng, lat, lng) * 1000;
}
