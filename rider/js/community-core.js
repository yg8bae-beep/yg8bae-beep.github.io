/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.108 (초안) — 커뮤니티 확장 공통 규칙
 *  위치: work/pages-repo/rider/js/community-core.js (신규 · sw.js SHELL 등록 · app.js/community-ui.js 가 import)
 *
 *  담는 것
 *   ① 방 종류 kind 시각 규칙 (national · district · crew · dm · open)
 *   ② 역할 게이트 isRoleAllowed(surface, role)  — 일반(casual) 전용 표면을 delivery 에서 0으로
 *   ③ 상단 고정(최대 5) · 친구 ★ 즐겨찾기 로컬 저장 규칙
 *   ④ 전국방 강한 필터 detectNationalChatBlock(text)
 *   ⑤ 신뢰·매너 점수 trustScoreOf · 레벨 levelOfXp · 게이트 TRUST_GATE
 *   ⑥ 호스트 등급 hostGradeOf · hostScoreOf
 *  · 순수 함수만 둔다(네트워크 0 · DOM 0). 테스트: draft/tools/test_core.mjs
 * ═══════════════════════════════════════════════════════════════════════════════ */

/* ── ① 방 종류 ─────────────────────────────────────────────────────────────── */
export const ROOM_KINDS = Object.freeze({
  national: { key: "national", label: "전국", icon: "globe", colorVar: "var(--k-national)", softVar: "var(--k-national-soft)", inkVar: "var(--k-national-ink)" },
  district: { key: "district", label: "지역", icon: "pin", colorVar: "var(--k-district)", softVar: "var(--k-district-soft)", inkVar: "var(--k-district-ink)" },
  crew: { key: "crew", label: "크루", icon: "lock", colorVar: "var(--k-crew)", softVar: "var(--k-crew-soft)", inkVar: "var(--k-crew-ink)" },
  dm: { key: "dm", label: "1:1", icon: "chat", colorVar: "var(--k-dm)", softVar: "var(--k-dm-soft)", inkVar: "var(--k-dm-ink)" },
  open: { key: "open", label: "공개방", icon: "users", colorVar: "var(--k-open)", softVar: "var(--k-open-soft)", inkVar: "var(--k-open-ink)" },
});

/* ccRows() 가 만드는 행(r)을 받아 kind 를 확정한다.
 *  r.kind: "region"(ccRegionRows) | "group"(크루방) | "community"(개설 방) | "trade"(장터 1:1)
 *  규칙: all→national · region(구)→district · group→crew · community.category personal→crew / region→district / community→open · trade/direct→dm */
export function ccRoomKind(r) {
  if (!r || typeof r !== "object") return "open";
  if (r.kind === "national") return "national";
  if (r.kind === "region") return r.id === "all" || r.code === "ALLKRX" ? "national" : "district";
  if (r.kind === "trade" || r.kind === "dm" || r.type === "direct") return "dm";
  if (r.kind === "group" || r.kind === "crew") return "crew";
  const cat = r.category || (r.topic === "region" ? "region" : r.topic === "region_open" ? "registry" : "");
  if (cat === "region") return "district";
  if (cat === "personal") return "crew";
  return "open";
}

/* 행에 붙일 라벨 텍스트: 전국 / 송파구 / 크루 · 12 / 1:1 / 공개방 */
export function ccKindLabel(r, kind) {
  const k = kind || ccRoomKind(r);
  if (k === "national") return "전국";
  if (k === "district") return String(r.districtLabel || r.name || "지역").replace(/\s*라이더방$/, "") + (r.kind === "community" ? "" : "");
  if (k === "crew") return r.memberCount ? `크루 · ${r.memberCount}` : "크루";
  if (k === "dm") return "1:1";
  return "공개방";
}

/* ── ② 역할 게이트 ─────────────────────────────────────────────────────────────
 *  일반 라이더(casual) 전용 표면 — 배달(delivery) 역할에서는 목록·검색·직접 링크 전부 0.
 *  "조용히" 숨긴다: 안내 문구·잠금 표시 없이 렌더 자체를 하지 않는다.
 *  예외 — DELIVERY_HOST_SURFACES(호스트 센터·회장 인증·초대 코드)는 배달(전업) 역할에서도 연다.
 *  배달 카페·오픈방 회장/방장은 전업 모드로 앱을 쓰기 때문 (게시판·모임·동호회는 계속 비노출).
 *  서버도 같은 표를 갖는다(draft/worker/community-expand.js ROLE_SURFACES). */
export const GENERAL_ONLY_SURFACES = Object.freeze([
  "board.meet", "board.review", "board.qa", "board.write", "board.search", "board.detail",
  "board.stamp", "stamp.challenge",
  "meetup.list", "meetup.detail", "meetup.create", "meetup.join",
  "club.find", "club.join", "club.create",
]);
/* 배달 역할에서도 허용하는 호스트 전용 표면 — 회장·방장 인증과 내 크루방 초대만 */
export const DELIVERY_HOST_SURFACES = Object.freeze([
  "host.center", "host.verify", "host.invite",
]);
const GENERAL_ONLY = new Set(GENERAL_ONLY_SURFACES);
const DELIVERY_HOST = new Set(DELIVERY_HOST_SURFACES);

export function isDeliveryHostSurface(surface) {
  return !!surface && DELIVERY_HOST.has(surface);
}

export function isRoleAllowed(surface, role) {
  if (!surface) return true;
  if (DELIVERY_HOST.has(surface)) return true; /* 배달 역할 포함 — 호스트 센터·회장 인증·초대 */
  if (!GENERAL_ONLY.has(surface)) return true;
  return role !== "delivery";
}
/* 앱의 현재 역할: DualMode77.mode() === "casual" | "delivery" (없으면 보수적으로 delivery) */
export function roleNow(win) {
  try {
    const m = win && win.DualMode77 && win.DualMode77.mode ? win.DualMode77.mode() : "";
    return m === "casual" ? "casual" : "delivery";
  } catch (e) { return "delivery"; }
}

/* ── ③ 상단 고정 · 친구 즐겨찾기 ───────────────────────────────────────────── */
export const PIN_MAX = 5;
export const LS_PINNED = "rider_cc_pinned_v1";
export const LS_FRIEND_FAV = "rider_friends_fav_v1";

export function roomPinKeyOf(r) {
  if (!r) return "";
  if (r.pinKey) return String(r.pinKey);
  if (r.code && r.kind !== "region") return "c:" + String(r.code).toUpperCase();
  if (r.kind === "trade" || r.id) return "t:" + String(r.id || "");
  return "r:" + String(r.id || r.code || "");
}
export function loadPinned(store) {
  try { const a = JSON.parse(store.getItem(LS_PINNED) || "[]"); return Array.isArray(a) ? a.filter((x) => typeof x === "string").slice(0, PIN_MAX) : []; } catch (e) { return []; }
}
export function isPinned(store, key) { return !!key && loadPinned(store).indexOf(key) >= 0; }
export function togglePinned(store, key) {
  const cur = loadPinned(store);
  const i = cur.indexOf(key);
  if (i >= 0) { cur.splice(i, 1); store.setItem(LS_PINNED, JSON.stringify(cur)); return { pinned: false, list: cur, reason: "" }; }
  if (cur.length >= PIN_MAX) return { pinned: false, list: cur, reason: "pin_max" };
  cur.push(key); store.setItem(LS_PINNED, JSON.stringify(cur.slice(0, PIN_MAX))); return { pinned: true, list: cur, reason: "" };
}
/* 고정 방을 항상 위로: rows 안정 정렬(고정끼리는 pinned 순서 유지) */
export function sortWithPinned(rows, pinnedKeys) {
  const order = new Map((pinnedKeys || []).map((k, i) => [k, i]));
  const pin = [], rest = [];
  for (const r of rows) (order.has(r.pinKey) ? pin : rest).push(r);
  pin.sort((a, b) => order.get(a.pinKey) - order.get(b.pinKey));
  return pin.concat(rest);
}
export function loadFriendFav(store) {
  try { const a = JSON.parse(store.getItem(LS_FRIEND_FAV) || "[]"); return Array.isArray(a) ? a.filter((x) => typeof x === "string") : []; } catch (e) { return []; }
}
export function toggleFriendFav(store, ref) {
  const cur = loadFriendFav(store); const i = cur.indexOf(ref);
  if (i >= 0) cur.splice(i, 1); else cur.unshift(ref);
  store.setItem(LS_FRIEND_FAV, JSON.stringify(cur.slice(0, 200)));
  return cur.indexOf(ref) >= 0;
}

/* ── ④ 전국방 강한 필터 ────────────────────────────────────────────────────────
 *  기존 지역 필터(외부 링크·도메인·지사 홍보·전화·카톡ID)는 app.js regionChatBlockReason 이 그대로 담당.
 *  여기서는 전국방에만 더하는 층: 욕설(profanity) · 음담패설(sexual) · 만남 유도(solicit) · 도박(gambling).
 *  정규화: NFKC → zero-width 제거 → lower → 공백/기호 제거(compact) 후 검사(띄어쓰기·기호 우회 차단).
 *  ⚠ 목록은 초안이다 — 운영 중 신고 사례를 보고 worker/src/moderation.js 와 함께만 고친다(클라·서버 동일 목록 유지). */
const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD\u180E]/g;
function normalizeNat(text) {
  let t = String(text || "").replace(ZERO_WIDTH_RE, "").toLowerCase();
  return t;
}
function normalizeNatNFKC(text) {
  let t = String(text || "");
  try { t = t.normalize("NFKC"); } catch (e) {}
  return t.replace(ZERO_WIDTH_RE, "").toLowerCase();
}
function compactNat(t) { return String(t || "").replace(/[\s\u00A0\u3000.,!?~^'"`·_\-=+*\/\\|:;()\[\]{}<>]/g, ""); }

const PROFANITY = ["씨발", "씨빨", "시발", "시팔", "ㅅㅂ", "ㅆㅂ", "개새끼", "개쉐이", "개색기", "병신", "ㅂㅅ", "지랄", "ㅈㄹ", "미친놈", "미친년", "엿먹", "닥쳐", "꺼져라", "뒤져", "죽어라", "찌질이", "좆", "좇", "ㅈ같", "개같", "멍청"];
const SEXUAL = ["섹스", "야동", "자위", "성관계", "원나잇", "떡치", "섹파", "음담", "야한얘기", "19금", "야사이트", "몸매보", "가슴보", "벗은", "노출사진", "성인물", "포르노", "오르가즘", "애무", "키스해", "자지", "보지", "좆물", "사정해", "임신시켜", "애낳아"];
const SOLICIT = ["만나자", "만날래", "술한잔", "방잡", "호텔", "모텔", "모텔갈", "야자고", "집에올래", "너혼자", "여자혼자", "남자혼자", "데이트하", "사귀자", "사귈래", "연락처줘", "번호줄게", "카톡줄게", "디엠줄게", "야한사진", "몸사진"];
const GAMBLING = ["토토", "사설토토", "프로토", "바카라", "카지노", "배팅", "베팅", "도박", "복권추천", "바카라사이트", "먹튀"];

function hitList(compact, list) { for (const w of list) if (compact.indexOf(w) >= 0) return w; return ""; }

/* 반환: "" | "profanity" | "sexual" | "solicit" | "gambling" */
export function detectNationalChatBlock(text) {
  const raw = String(text || "");
  if (!raw.trim()) return "";
  /* NFKC 는 자모(ㅅㅂ)를 결합 자모(ᄉᄇ)로 바꾸므로 원문·NFKC 두 모양 모두 검사한다 */
  const compacts = [compactNat(normalizeNat(raw)), compactNat(normalizeNatNFKC(raw))];
  const hit = (list) => compacts.some((c) => hitList(c, list));
  if (hit(SEXUAL)) return "sexual";
  if (hit(PROFANITY)) return "profanity";
  if (hit(GAMBLING)) return "gambling";
  if (hit(SOLICIT)) return "solicit";
  return "";
}
export const NATIONAL_BLOCK_MSG = {
  profanity: "욕설은 전국방에서 보낼 수 없어요 — 다시 보내지 않아도 돼요",
  sexual: "음담패설·성적 표현은 전국방에서 보낼 수 없어요",
  solicit: "만남 유도·연락처 교환은 전국방에서 보낼 수 없어요",
  gambling: "도박·사행성 글은 보낼 수 없어요",
};
/* 방 종류별 필터 조합: regionBlock = app.js regionChatBlockReason(텍스트) 결과(문자열) */
export function chatBlockReasonForRoom(text, roomKind, regionBlock) {
  if (regionBlock) return regionBlock;
  if (roomKind === "national") return detectNationalChatBlock(text);
  return "";
}
/* 전송 간격: 전국방은 같은 문장 반복·연속 3초 차단(클라 + 서버 동일) */
export function nationalSendCooldown(lastSentAt, now, lastText, text) {
  const t = String(text || "").trim();
  if (lastText && t === String(lastText).trim() && now - (lastSentAt || 0) < 60000) return { ok: false, msg: "같은 문장은 1분 뒤에 다시 보낼 수 있어요" };
  if (now - (lastSentAt || 0) < 3000) return { ok: false, msg: "전국방은 3초 간격으로 보낼 수 있어요" };
  return { ok: true, msg: "" };
}

/* ── ⑤ 신뢰·매너 점수 · 레벨 ─────────────────────────────────────────────────
 *  레벨: 기존 economy.js XP 모델 그대로 (levelFromXp = 1 + floor(xp/50), 1~99). 새 레벨 체계 0.
 *  p = { attendanceDays, totalKm, stampCount, verifyPostCount, mannerAvg, mannerCount,
 *        crossVerified, validReports, suspendedCount }
 *  가입 직후 가드: accountAgeDays · activityCount 는 게이트에서 따로 본다. */
export const TRUST_PHASE = 1; /* 1: 초기 유연 · 유저가 늘면 2로 올려 수치만 조인다 */
export const TRUST_GATE = Object.freeze({
  meetCreate: { minScore: 40, minAgeDays: 3, minActivity: 1 },
  meetJoin: { minScore: 30 },
  crewPublic: { minScore: 60 },
  hostCandidate: { minScore: 70, minMeetsDone: 3 },
  mannerReviewMin: 1,
});
export function levelOfXp(xp) { return Math.max(1, Math.min(99, 1 + Math.floor(Math.max(0, +xp || 0) / 50))); }

export function trustScoreOf(p) {
  const s = p || {};
  let v = 50;
  v += Math.min(20, Math.max(0, +s.attendanceDays || 0) * 0.5);
  v += Math.min(15, Math.max(0, +s.totalKm || 0) / 100);
  v += Math.min(10, (Math.max(0, +s.stampCount || 0) + Math.max(0, +s.verifyPostCount || 0)) * 2);
  const n = Math.max(0, +s.mannerCount || 0);
  if (n > 0) {
    const w = n < 3 ? 0.5 : 1;
    v += Math.max(-20, Math.min(20, ((+s.mannerAvg || 3) - 3) * 10)) * w;
  }
  if (s.crossVerified) v += 10;
  v -= 15 * Math.min(3, Math.max(0, +s.validReports || 0));
  if (+s.suspendedCount > 0) v -= 30;
  return Math.max(0, Math.min(100, Math.round(v)));
}

/* 모임 개설 가드 — 가입 직후 개설 불가 + 신뢰 점수 + 레벨 구간 */
export function canCreateMeetup({ trust, accountAgeDays, activityCount, role }) {
  if (role === "delivery") return { ok: false, reason: "role", msg: "" }; /* 조용히 */
  const g = TRUST_GATE.meetCreate;
  if ((+accountAgeDays || 0) < g.minAgeDays) return { ok: false, reason: "new_account", msg: `가입 ${g.minAgeDays}일 후 모임을 열 수 있어요` };
  if ((+activityCount || 0) < g.minActivity) return { ok: false, reason: "no_activity", msg: "출석·주행 기록이 한 번 있어야 모임을 열 수 있어요" };
  if (trustScoreOf(trust) < g.minScore) return { ok: false, reason: "low_trust", msg: "신뢰 점수가 조금 더 쌓이면 모임을 열 수 있어요" };
  return { ok: true, reason: "", msg: "" };
}
export function canJoinMeetup({ trust, myLevel, meetup, role }) {
  if (role === "delivery") return { ok: false, reason: "role", msg: "" };
  if (trustScoreOf(trust) < TRUST_GATE.meetJoin.minScore) return { ok: false, reason: "low_trust", msg: "매너·활동 점수가 쌓이면 참가할 수 있어요" };
  const lo = +meetup.levelMin || 1, hi = +meetup.levelMax || 99;
  const lv = +myLevel || levelOfXp(0);
  if (lv < lo || lv > hi) return { ok: false, reason: "level", msg: `이 모임은 Lv.${lo}~${hi} 라이더용이에요 (내 레벨 Lv.${lv})` };
  if (+meetup.cap > 0 && (+meetup.goingCount || 0) >= +meetup.cap) return { ok: false, reason: "full", msg: "정원이 찼어요" };
  return { ok: true, reason: "", msg: "" };
}

/* ── ⑥ 호스트 등급 ───────────────────────────────────────────────────────────── */
export const HOST_GRADES = Object.freeze([
  { key: "rookie", label: "루키 호스트", min: 0, benefits: ["전용 뱃지", "모임 카드"] },
  { key: "local", label: "로컬 호스트", min: 10, benefits: ["지역방 모임 슬롯 노출", "모임 통계"] },
  { key: "partner", label: "파트너 호스트", min: 30, benefits: ["추천 동호회 노출", "홍보 이미지", "초대 코드"] },
  { key: "master", label: "마스터 호스트", min: 60, benefits: ["전용 칭호·파츠", "공지 방송 1회", "제휴 카페 매칭"] },
  { key: "official", label: "공식 호스트", min: 100, benefits: ["공식 동호회 개설권", "시즌 스탬프 공동 주최", "크루방 쿼터 확대"] },
]);
export const HOST_SCORE_W = Object.freeze({ meetDone: 3, attendee: 1, inviteeActive: 2, mannerAvg: 2, verifyPost: 1, tenureMonth: 1 });
/* h = { meetsDone(참석 5명+), attendees, inviteeActive, mannerAvg, verifyPosts, tenureMonths } */
export function hostScoreOf(h) {
  const x = h || {};
  const w = HOST_SCORE_W;
  return Math.round(
    Math.max(0, +x.meetsDone || 0) * w.meetDone +
    Math.max(0, +x.attendees || 0) * w.attendee +
    Math.max(0, +x.inviteeActive || 0) * w.inviteeActive +
    Math.max(0, Math.min(5, +x.mannerAvg || 0)) * w.mannerAvg +
    Math.max(0, +x.verifyPosts || 0) * w.verifyPost +
    Math.min(24, Math.max(0, +x.tenureMonths || 0)) * w.tenureMonth
  );
}
export function hostGradeOf(score) {
  const s = Math.max(0, Math.round(+score || 0));
  let g = HOST_GRADES[0], next = null;
  for (let i = 0; i < HOST_GRADES.length; i += 1) {
    if (s >= HOST_GRADES[i].min) { g = HOST_GRADES[i]; next = HOST_GRADES[i + 1] || null; }
  }
  const floor = g.min, top = next ? next.min : Math.max(g.min, s);
  return { ...g, score: s, next: next ? next.key : "", nextAt: next ? next.min : 0, pct: next ? Math.round(((s - floor) / Math.max(1, top - floor)) * 100) : 100 };
}
