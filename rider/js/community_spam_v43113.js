/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 — 팀 4 드롭인: #41 커뮤니티 모드 완전 분리 + #42 채팅 도배·스팸 방어
 *
 *  위치(통합 시): work/pages-repo/rider/js/community_spam_v43113.js (index.html 에 module 1줄)
 *  · 원본 rider/ 파일은 읽기만 — 이 파일은 독립 드롭인이다(app.js 내부 클로저 미수정).
 *  · #41
 *      일반 라이더(data-rider-mode="general") — 공개 커뮤니티 4탭(피드 | 크루·동호회 | 지역방 | 랭킹) 정상 노출
 *        · 기존 [친구|채팅|게시판] 화면 위에 4탭 바로가기 #mxcs-gtabs 를 얹는다(기존 UI 보존, 기능 0 삭제).
 *      배달 라이더(data-rider-mode="delivery") — 공개 커뮤니티(게시판·동호회·공개 랭킹·지역 채팅·공개방·검색) 전면 제외.
 *        · 남는 것: 친구 신청/친구 목록 + 초대 코드·초대 링크로만 가입하는 지인 비공개 크루방(savedGroupRooms).
 *        · 지도 채팅 HUD 도 배달 모드에서는 비공개 크루방만(없으면 HUD 숨김).
 *  · #42 (클라 1차 필터 · 서버는 별도 참고 패치 worker/moderation-spam-v43113.js)
 *      ① 신규 가입 계정 초반 쿨다운 강화(가입 1분 그레이스 · 8초 간격 · 1분 5건 · 시간당 20건)
 *      ② 연속 전송 / 동일·유사 문장 도배 차단(정규화 비교 + bigram Dice 0.8)
 *      ③ 3단계 자동 잠금 15초 → 1분 → 5분 → 임시 정지(30분)
 *      ④ 외부 링크·오픈채팅·카톡 ID·전화번호·지사 홍보 키워드 차단(정규화 우회 대응)
 *      ⑤ 신고 3회 즉시 자동 블라인드(메시지·작성자 로컬 원장 + 메시지 UI 가림 + 신고 버튼)
 *      · 관리자 계정(S.isAdmin · window.__rider.actions.isMasterEmailUser())은 전부 예외(한도·잠금·신고 원장 0).
 *        (P1-01 보안 보완 — 공개 번들에 개인 이메일 하드코딩 0 · MASTER_EMAIL 1곳(app.js)만 유지)
 *
 *  · Node 테스트용 순수 함수는 named export 로도 제공한다(DOM 없으면 부트하지 않음).
 * ═══════════════════════════════════════════════════════════════════════════════ */

export const MXSP_VERSION = "4.3.113";

/* ─────────────────────────── 정책 상수 ─────────────────────────── */
export const SPAM_POLICY = Object.freeze({
  /* v4.3.117 #78435 "같은말 아니면 도배방지 걸지마" — 기존 계정은 연속 간격(cooldownMs 0)·창 도배(windowMax 0) 해제. 완전히 같은 문장(duplicate)만 차단한다. 신규 가입 계정(newAccount) 초반 가드는 유지. */
  base: Object.freeze({ cooldownMs: 0, windowMs: 10000, windowMax: 0, perMinuteMax: 20, hourlyMax: 120 }),
  newAccount: Object.freeze({ youngHours: 24, graceMs: 60000, cooldownMs: 8000, windowMs: 60000, windowMax: 5, perMinuteMax: 5, hourlyMax: 20 }),
  lockStepsSec: Object.freeze([15, 60, 300]),   /* 15초 → 1분 → 5분 → (다음은 임시 정지) */
  suspendSec: 30 * 60,                           /* 임시 정지 30분 (만료 시 자동 해제) */
  violationDecayMs: 10 * 60 * 1000,             /* 10분 조용하면 잠금 단계 초기화 */
  dupWindowMs: 5 * 60 * 1000,
  dupHistoryMax: 6,
  similarThreshold: 0.8,
  reportNeed: 3,                                 /* 신고 3회 즉시 자동 블라인드 */
  reportDecayMs: 24 * 60 * 60 * 1000,
});
export const LOCK_STEPS_SEC = SPAM_POLICY.lockStepsSec;

/* ─────────────────────────── ① 정규화 · 유사도 ─────────────────────────── */
const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD\u180E]/g;

export function normalizeText(raw) {
  let t = String(raw == null ? "" : raw);
  try { t = t.normalize("NFKC"); } catch (e) { /* 구형 런타임 */ }
  t = t.replace(ZERO_WIDTH_RE, "").toLowerCase();
  /* 한글 치환 우회 — 닷컴/점kr */
  t = t.replace(/닷컴/g, ".com").replace(/닷넷/g, ".net").replace(/닷오알지/g, ".org");
  t = t.replace(/점\s*(kr|com|net|me|io|ly|gg|xyz|org|co|app|site|shop|link|club|top|tv|cc)\b/g, ".$1");
  /* 전각/특수 공백 통일 */
  t = t.replace(/[\u00A0\u3000\u2000-\u200A\u202F\u205F]/g, " ");
  return t;
}
/* 비교용: 공백·문장부호·기호 제거 + 반복 문자 축약(ㅋㅋㅋㅋ → ㅋㅋ) */
export function compactText(t) {
  let x = String(t == null ? "" : t).replace(/\s+/g, "")
    .replace(/[.,!?~^'"`·_\-=+*\/\\|:;()\[\]{}<>]/g, "");
  try { x = x.replace(/(.)\1{2,}/gu, "$1$1"); } catch (e) { x = x.replace(/(.)\1{2,}/g, "$1$1"); }
  return x;
}
export function bareOf(raw) { return compactText(normalizeText(raw)); }
/* v4.3.117 #78435: "완전히 같은 문장" 판정 — 공백·대소문자 정규화 일치만 (문장부호 제거·반복 축약·유사도 없음) */
export function sameTextKey(raw) {
  return String(raw == null ? "" : raw).toLowerCase().replace(/\s+/g, "").trim();
}

/* bigram Dice 계수 (0~1) — 짧은 문장도 안정적 */
export function similarity(a, b) {
  const x = bareOf(a), y = bareOf(b);
  if (!x && !y) return 1;
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return 0;
  const grams = (s) => {
    const map = new Map();
    for (let i = 0; i < s.length - 1; i += 1) {
      const g = s.slice(i, i + 2);
      map.set(g, (map.get(g) || 0) + 1);
    }
    return map;
  };
  const ga = grams(x), gb = grams(y);
  let inter = 0;
  for (const [g, c] of ga) { if (gb.has(g)) inter += Math.min(c, gb.get(g)); }
  const total = (x.length - 1) + (y.length - 1);
  return total > 0 ? (2 * inter) / total : 0;
}

/* 같은 글자 반복 도배: "ㅋㅋㅋㅋㅋㅋㅋㅋ" · "!!!!!!!!" · "aaaaaaa" */
export function isFloodPattern(raw) {
  /* 반복 축약 전(공백·문장부호만 제거) 원문으로 판정한다 — bareOf 는 "ㅋㅋㅋㅋ" → "ㅋㅋ" 로 접히므로 따로 만든다 */
  const b = String(normalizeText(raw)).replace(/\s+/g, "").replace(/[.,!?~^'"`·_\-=+*\/\\|:;()\[\]{}<>]/g, "");
  if (b.length < 8) return false;
  const uniq = new Set(Array.from(b));
  if (uniq.size <= 2) return true;
  /* 2~4글자 패턴 반복(예: "ㅋㅎㅋㅎㅋㅎㅋㅎ" · "와와와와와와와와") */
  const short = b.slice(0, 4);
  if (b.length >= 12 && b === short.repeat(Math.ceil(b.length / short.length)).slice(0, b.length) && new Set(Array.from(short)).size <= 3) return true;
  return false;
}

/* ─────────────────────────── ④ 내용 필터 (링크·오픈채팅·카톡ID·전화·지사홍보) ─────────────────────────── */
const LINK_RE = /(https?:\/\/|www\.|open\.?kakao|kakaoopen|kakaotalk|t\.me\/|telegram\.me|band\.us|naver\.me|youtu\.be|youtube\.com|bit\.ly|tinyurl|goo\.gl|is\.gd|linktr\.ee|t\.co\/|cutt\.ly|han\.gl|vo\.la|ow\.ly|buly\.kr|linkbio|link\.kr|discord\.gg|discord\.com|\.me\/)/i;
const DOMAIN_RE = /(?:[a-z0-9가-힣-]{2,})\.(com|kr|net|io|co|me|ly|gg|xyz|app|site|shop|link|club|top|org|tv|cc|info|biz|live|pro|store|online|pm)(?![a-z0-9])/i;
const OPENCHAT_RE = /(오픈\s*채팅|오픈\s*카톡|오픈카톡|오픈\s*카카오|카카오\s*오픈|오픈\s*톡|오픈톡|단톡방|카톡\s*방|오픈\s*방\s*(?:들어|오|링크|초대)|텔레그램\s*방|텔레\s*방)/;
/* "카톡 ID: xxx" · "텔레 @rider2026" · "인스타 아이디 abc_123" — 아이디 형태가 붙을 때만 */
const KAKAOID_RE = /(?:카톡|카카오톡|카카오|톡|오픈채팅|오픈톡|텔레그램|텔레|텔그|라인|밴드|인스타(?:그램)?|디엠|dm)\s*(?:아이디|id|아뒤)?\s*(?:은|는|이|가|좀|을|를)?\s*[:：=→>]*\s*@?[a-z0-9_.]{4,}/i;
const KAKAOID_AT_RE = /(?:^|\s)@[a-z][a-z0-9_.]{3,}/i;   /* 텔레그램 @handle */
/* "카톡으로 연락/문의/추가/주세요" 같은 연락 유도 */
const KAKAO_CONTACT_RE = /(카톡|카카오톡|카카오|텔레그램|텔레|인스타|인스타그램|디엠|dm|라인|밴드)\s*(?:으로|로|에|쪽|한테)?\s*(?:연락|문의|주세요|추가|채팅|톡|친구\s*추가|팔로우|검색|보내)/;
const PHONE_RE = /(^|[^0-9])(?:01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|01[016789]\d{7,8}|0[2-6]\d?[-.\s]?\d{3,4}[-.\s]?\d{4})([^0-9]|$)/;
const AGENCY_RE = /(지사\s*(모집|홍보|소개|문의|오픈|지원|설명|대모집|개설)|기사\s*모집|라이더\s*모집|팀장\s*모집|센터\s*(모집|오픈|대모집)|수수료\s*(0\s*보장|지원|면제|0원)|고수익\s*보장|초기\s*정착금|정착금|지원금\s*(지급|안내|드립|받|줍)|프로모션\s*지급|가입\s*코드|추천인\s*(코드|등록|입력)|영업\s*(활동|모집)|대모집|스카우트|지사\s*설명회)/;

const CONTENT_MSG = Object.freeze({
  link: "외부 링크는 보낼 수 없어요 (외부 링크·단축 URL 차단)",
  domain: "외부 주소(도메인)는 보낼 수 없어요",
  openchat: "오픈채팅·단톡방 유도는 보낼 수 없어요",
  kakaoid: "카톡 ID·메신저 아이디 교환은 보낼 수 없어요",
  phone: "전화번호는 보낼 수 없어요 (번호 교환 차단)",
  agency: "광고·모집 글은 보낼 수 없어요",
});
const CONTENT_LABEL = Object.freeze({
  link: "외부 링크", domain: "외부 도메인", openchat: "오픈채팅 유도",
  kakaoid: "카톡·메신저 ID", phone: "전화번호", agency: "지사 홍보·모집",
});

/* 반환: { code, label, msg } | null */
export function detectContent(raw) {
  const text = String(raw == null ? "" : raw);
  if (!text.trim()) return null;
  const norm = normalizeText(text);
  const tight = norm.replace(/\s+/g, "");
  const variants = [norm, tight];
  /* NFKC 로 자모가 결합 자모로 바뀌는 경우(ㅅㅂ → ᄉᄇ) 대비 — 원문도 그대로 한 번 더 본다 */
  const rawLow = text.replace(ZERO_WIDTH_RE, "").toLowerCase();
  const rawTight = rawLow.replace(/\s+/g, "");
  variants.push(rawLow, rawTight);

  const test = (re) => variants.some((v) => re.test(v));
  const hit = (code) => ({ code, label: CONTENT_LABEL[code], msg: CONTENT_MSG[code] });

  if (test(LINK_RE)) return hit("link");
  if (test(DOMAIN_RE)) return hit("domain");
  if (test(OPENCHAT_RE)) return hit("openchat");
  if (test(KAKAOID_RE) || test(KAKAOID_AT_RE)) return hit("kakaoid");
  if (test(KAKAO_CONTACT_RE)) return hit("kakaoid");
  if (test(PHONE_RE)) return hit("phone");
  if (test(AGENCY_RE)) return hit("agency");
  return null;
}
export function checkContent(raw) { const c = detectContent(raw); return c ? c.code : ""; }
/* 수신 표시용 판정 — 이미 도착한 남의 메시지도 같은 규칙으로 가린다(실기기 캡처 #74745: HUD '지사 홍보 합니다' 통과) */
export function isSpamForDisplay(raw) {
  const t = String(raw == null ? "" : raw);
  if (!t.trim()) return "";
  if (/\[라이더 뉴스\]/.test(t)) return "";     /* 공식 라이더 뉴스 카드 공유는 예외 */
  const c = detectContent(t);
  if (c) return c.code;
  if (isFloodPattern(t)) return "flood";
  return "";
}

/* ─────────────────────────── ②③ 송신 상태 머신 ─────────────────────────── */
export function emptyGuardState() {
  return { v: 1, step: 0, lockUntil: 0, suspendUntil: 0, lastAt: 0, lastText: "", recent: [], hourly: [], dupHistory: [], violations: [], lastViolationAt: 0, updatedAt: 0 };
}
function cloneState(s) { try { return JSON.parse(JSON.stringify(s || emptyGuardState())); } catch (e) { return emptyGuardState(); } }
function normGuardState(s) {
  const o = Object.assign(emptyGuardState(), s && typeof s === "object" ? s : {});
  o.recent = Array.isArray(o.recent) ? o.recent.filter((x) => typeof x === "number") : [];
  o.hourly = Array.isArray(o.hourly) ? o.hourly.filter((x) => typeof x === "number") : [];
  o.dupHistory = Array.isArray(o.dupHistory) ? o.dupHistory.filter((x) => x && typeof x.t === "number" && typeof x.norm === "string") : [];
  o.violations = Array.isArray(o.violations) ? o.violations.filter((x) => typeof x === "number") : [];
  o.step = Math.max(0, Math.min(3, Math.floor(+o.step || 0)));
  return o;
}
export function fmtWait(sec) {
  const s = Math.max(0, Math.ceil(+sec || 0));
  if (s < 60) return `${s}초`;
  if (s < 3600) { const m = Math.floor(s / 60), r = s % 60; return r ? `${m}분 ${r}초` : `${m}분`; }
  const h = Math.floor(s / 3600), m = Math.ceil((s % 3600) / 60);
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}
function policyFor(ctx) { return ctx && ctx.isNewAccount ? SPAM_POLICY.newAccount : SPAM_POLICY.base; }

/* 반환: { ok, code, violation, waitSec?, lockSec?, suspendSec?, retryAfterSec?, msg }
 *  · violation=true 인 차단만 escalate(3단계 잠금) 대상.
 *  · soft 차단(locked/suspended/new_account_grace)은 상태만 확인한다. */
export function evaluateSend(stateIn, text, ctx) {
  const st = normGuardState(stateIn);
  const now = ctx && typeof ctx.now === "number" ? ctx.now : Date.now();
  if (ctx && ctx.isAdmin) return { ok: true, code: "admin", violation: false, msg: "" };

  if (st.suspendUntil > now) {
    const waitSec = Math.ceil((st.suspendUntil - now) / 1000);
    return { ok: false, code: "suspended", violation: false, waitSec, retryAfterSec: waitSec, msg: `도배·스팸 반복으로 채팅이 임시 정지됐어요 — ${fmtWait(waitSec)} 후에 다시 보낼 수 있어요` };
  }
  if (st.lockUntil > now) {
    const waitSec = Math.ceil((st.lockUntil - now) / 1000);
    return { ok: false, code: "locked", violation: false, waitSec, retryAfterSec: waitSec, msg: `도배 방지 — ${fmtWait(waitSec)} 후에 다시 보낼 수 있어요` };
  }
  /* ① 신규 가입 직후 1분 그레이스 (위반 단계 아님) */
  if (ctx && ctx.isNewAccount && typeof ctx.accountAgeMs === "number" && ctx.accountAgeMs < SPAM_POLICY.newAccount.graceMs) {
    const waitSec = Math.max(1, Math.ceil((SPAM_POLICY.newAccount.graceMs - ctx.accountAgeMs) / 1000));
    return { ok: false, code: "new_account_grace", violation: false, waitSec, retryAfterSec: waitSec, msg: `가입 직후 ${fmtWait(waitSec)} 동안은 채팅을 잠시 쉬어요` };
  }
  const raw = String(text == null ? "" : text);
  if (!raw.trim()) return { ok: false, code: "empty", violation: false, msg: "" };

  /* ④ 내용 필터 */
  const content = detectContent(raw);
  if (content) return { ok: false, code: content.code, violation: true, msg: content.msg };

  /* v4.3.117 #78435: 반복 문자(ㅋㅋㅋㅋ)·연속 간격·창 도배 차단 해제 — 같은 말이 아니면 막지 않는다. (반복 문자 도배 isFloodPattern 은 수신 표시 필터 전용으로만 유지)
     신규 가입 계정(newAccount)의 초반 cooldown·window 가드만 policyFor(ctx) 값이 0이 아닐 때 작동한다. */
  const pol = policyFor(ctx);
  /* ② 연속 전송 쿨다운 (신규 계정만 · 기존 계정 cooldownMs 0 = 해제) */
  if (pol.cooldownMs > 0 && st.lastAt && now - st.lastAt < pol.cooldownMs) {
    const remainMs = pol.cooldownMs - (now - st.lastAt);
    const waitSec = Math.max(1, Math.ceil(remainMs / 1000));
    return { ok: false, code: "cooldown", violation: true, waitSec, retryAfterSec: waitSec, msg: `연속 전송은 ${fmtWait(Math.ceil(pol.cooldownMs / 1000))} 간격으로 — ${waitSec}초 후에 다시 보낼 수 있어요` };
  }
  /* ② 창(window) 도배 (신규 계정만 · 기존 계정 windowMax 0 = 해제) */
  const recent = st.recent.filter((t) => now - t < pol.windowMs);
  if (pol.windowMax > 0 && recent.length >= pol.windowMax) {
    return { ok: false, code: "window", violation: true, retryAfterSec: Math.ceil(pol.windowMs / 1000), msg: `${Math.round(pol.windowMs / 1000)}초 안에 ${pol.windowMax}건을 넘었어요 — 도배 방지` };
  }
  const minute = st.recent.filter((t) => now - t < 60000);
  if (minute.length >= pol.perMinuteMax) {
    return { ok: false, code: "minute", violation: true, retryAfterSec: 60, msg: `1분에 ${pol.perMinuteMax}건까지 보낼 수 있어요 — 잠시 후 다시 시도해 주세요` };
  }
  const hour = st.hourly.filter((t) => now - t < 3600000);
  if (hour.length >= pol.hourlyMax) {
    return { ok: false, code: "hourly", violation: true, retryAfterSec: 60, msg: `한 시간에 ${pol.hourlyMax}건까지 보낼 수 있어요 — 잠시 후 다시 시도해 주세요` };
  }
  /* ② 동일 문장만 차단 (공백·대소문자 정규화 일치 · 5분 내 동일 문장) — v4.3.117 #78435 유사 문장(similar) 차단 해제 */
  const sameKey = sameTextKey(raw);
  for (const h of st.dupHistory) {
    if (now - h.t > SPAM_POLICY.dupWindowMs) continue;
    if (h.norm === sameKey) {
      return { ok: false, code: "duplicate", violation: false, retryAfterSec: 0, msg: "같은 문장은 연속으로 보낼 수 없어요" };
    }
  }
  return { ok: true, code: "ok", violation: false, msg: "" };
}

/* ③ 위반 1회 → 15초 → 1분 → 5분 → 임시 정지(30분) */
export function escalateState(stateIn, now) {
  const st = normGuardState(stateIn);
  const t = typeof now === "number" ? now : Date.now();
  if (st.suspendUntil > t) return { state: st, kind: "suspended", lockSec: 0, suspendSec: 0, step: st.step };
  if (st.lastViolationAt && t - st.lastViolationAt > SPAM_POLICY.violationDecayMs) st.step = 0;
  let out;
  if (st.step < SPAM_POLICY.lockStepsSec.length) {
    const sec = SPAM_POLICY.lockStepsSec[st.step];
    st.lockUntil = Math.max(st.lockUntil || 0, t + sec * 1000);
    st.step = st.step + 1;
    out = { state: st, kind: "lock", lockSec: sec, suspendSec: 0, step: st.step };
  } else {
    st.suspendUntil = t + SPAM_POLICY.suspendSec * 1000;
    st.lockUntil = 0;
    st.step = 3;
    out = { state: st, kind: "suspend", lockSec: 0, suspendSec: SPAM_POLICY.suspendSec, step: st.step };
  }
  st.lastViolationAt = t;
  st.violations = st.violations.filter((x) => t - x < SPAM_POLICY.violationDecayMs).concat(t);
  st.updatedAt = t;
  return out;
}

export function recordSendState(stateIn, text, now) {
  const st = normGuardState(stateIn);
  const t = typeof now === "number" ? now : Date.now();
  const raw = String(text == null ? "" : text);
  st.lastAt = t;
  st.lastText = raw;
  st.recent = st.recent.filter((x) => t - x < Math.max(60000, SPAM_POLICY.newAccount.windowMs)).concat(t);
  st.hourly = st.hourly.filter((x) => t - x < 3600000).concat(t);
  st.dupHistory = st.dupHistory.filter((h) => t - h.t < SPAM_POLICY.dupWindowMs).concat({ t, norm: sameTextKey(raw) }).slice(-SPAM_POLICY.dupHistoryMax);
  st.updatedAt = t;
  return st;
}

/* 반환: { state, result } — result 에 lockSec/suspendSec/lockUntil/suspendUntil 를 채워 준다 */
export function applySendResult(stateIn, text, ctx) {
  const now = ctx && typeof ctx.now === "number" ? ctx.now : Date.now();
  const res = evaluateSend(stateIn, text, ctx);
  let st = normGuardState(stateIn);
  if (res.ok) {
    if (res.code !== "admin") st = recordSendState(st, text, now);
    return { state: st, result: res };
  }
  if (res.violation) {
    const esc = escalateState(st, now);
    st = esc.state;
    res.lockSec = esc.lockSec;
    res.suspendSec = esc.suspendSec;
    res.step = esc.step;
    res.lockUntil = st.lockUntil;
    res.suspendUntil = st.suspendUntil;
    if (esc.kind === "suspend") {
      res.msg = `도배·스팸 반복으로 채팅이 임시 정지됐어요 — ${fmtWait(esc.suspendSec)} 후에 다시 보낼 수 있어요`;
    } else if (esc.lockSec) {
      res.msg = `${res.msg} · ${fmtWait(esc.lockSec)} 동안 전송 잠금`;
    }
  }
  return { state: st, result: res };
}

/* ─────────────────────────── ⑤ 신고 3회 즉시 자동 블라인드 (로컬 원장) ─────────────────────────── */
export function emptyReportState() { return { v: 1, messages: {}, authors: {} }; }
export function authorKeyOf(authorId, authorName) {
  const id = String(authorId == null ? "" : authorId).trim();
  if (id) return id;
  return "name:" + String(authorName == null ? "라이더" : authorName).trim();
}
const IMMEDIATE_REASONS = ["promo", "link", "agency"];
/* 반환: { ok, reason?, count, need, blinded, authorBlinded, immediate } */
export function addReport(stateIn, opts) {
  const o = opts || {};
  const st = stateIn && typeof stateIn === "object" ? cloneState(stateIn) : emptyReportState();
  st.messages = st.messages || {};
  st.authors = st.authors || {};
  const now = typeof o.now === "number" ? o.now : Date.now();
  const msgId = String(o.msgId == null ? "" : o.msgId);
  if (!msgId) return { ok: false, reason: "no_msg", count: 0, need: SPAM_POLICY.reportNeed, blinded: false, authorBlinded: false, immediate: false };
  const aid = authorKeyOf(o.authorId, o.authorName);
  const by = String(o.by == null || o.by === "" ? "local" : o.by);
  const reason = String(o.reason || "other");
  const immediate = IMMEDIATE_REASONS.includes(reason);
  const m = st.messages[msgId] || (st.messages[msgId] = { count: 0, reporters: [], reasons: [], author: aid, at: 0, blinded: false });
  if (!Array.isArray(m.reporters)) m.reporters = [];
  if (m.reporters.includes(by)) {
    return { ok: false, reason: "already", count: m.reporters.length, need: SPAM_POLICY.reportNeed, blinded: !!m.blinded, authorBlinded: !!(st.authors[aid] && st.authors[aid].blinded), immediate };
  }
  m.reporters.push(by);
  m.count = m.reporters.length;
  m.reasons.push(reason);
  m.at = now;
  if (immediate || m.count >= SPAM_POLICY.reportNeed) m.blinded = true;
  const a = st.authors[aid] || (st.authors[aid] = { count: 0, reporters: [], at: 0, blinded: false });
  if (!Array.isArray(a.reporters)) a.reporters = [];
  if (!a.reporters.includes(by)) a.reporters.push(by);
  a.count = a.reporters.length;
  a.at = now;
  let authorBlinded = false;
  if (a.count >= SPAM_POLICY.reportNeed) { a.blinded = true; authorBlinded = true; }
  return { ok: true, state: st, count: m.count, need: SPAM_POLICY.reportNeed, blinded: !!m.blinded || authorBlinded, authorBlinded, immediate };
}

/* ═══════════════════════════════════════════════════════════════════════════════
 *  아래부터는 브라우저 런타임(DOM·localStorage·window.__rider) — Node 테스트에서는 실행 안 된다
 * ═══════════════════════════════════════════════════════════════════════════════ */
const IS_BROWSER = typeof window !== "undefined" && typeof document !== "undefined";
const LS_GUARD = "mxm_chat_guard_v43113";
const LS_REPORT = "mxm_chat_report_guard_v43113";
const LS_PREF = "mxm_community_mode_v43113";

let _booted = false;
let _savedTab = null;        /* 배달 모드로 들어가기 전 일반 모드 탭 */
let _savedTabValid = false;
let _applyingDom = false;
let _rafPending = false;
let _lastModeSeen = null;
let _testOverride = null;    /* { isAdmin?, createdAt?, now? } 테스트용 */

function lsGet(key, def) { try { const raw = localStorage.getItem(key); return raw == null ? def : JSON.parse(raw); } catch (e) { return def; } }
function lsSet(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

function appState() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
function appActions() { try { return (window.__rider && window.__rider.actions) || null; } catch (e) { return null; } }
function isMasterUser() {
  /* P1-01 — 이메일 하드코딩 0. 앱(app.js)의 단일 판정 두 곳만 신뢰한다:
    ① S.isAdmin (서버 /api/auth/me 가 내려준 관리자 여부)
    ② window.__rider.isMasterEmailUser() (app.js MASTER_EMAIL 단일 보관소 · 로그인 세션 확인 포함) */
  if (_testOverride && typeof _testOverride.isAdmin === "boolean") return _testOverride.isAdmin;
  try {
    const S = appState() || {};
    if (S.isAdmin === true) return true;
    const R = (typeof window !== "undefined" && window.__rider) || null;
    const A = (R && R.actions) || null;
    if (R && typeof R.isMasterEmailUser === "function" && R.isMasterEmailUser() === true) return true;
    if (A && typeof A.isMasterEmailUser === "function" && A.isMasterEmailUser() === true) return true;
  } catch (e) {}
  return false;
}
function accountCreatedAt() {
  if (_testOverride && typeof _testOverride.createdAt === "number") return _testOverride.createdAt;
  try {
    const S = appState() || {};
    const cands = [];
    if (S.authUser) cands.push(S.authUser.createdAt);
    if (S.riderAuth) {
      if (S.riderAuth.session && S.riderAuth.session.user) cands.push(S.riderAuth.session.user.createdAt);
    }
    try {
      const raw = localStorage.getItem("rider_auth_session_v1");
      if (raw) { const sess = JSON.parse(raw); if (sess && sess.user) cands.push(sess.user.createdAt); }
    } catch (e) {}
    for (const c of cands) { const n = Number(c); if (n > 100000000000) return n; if (n > 1000000000) return n * 1000; }
  } catch (e) {}
  return 0;
}
function liveContext(now) {
  const t = typeof now === "number" ? now : Date.now();
  const createdAt = accountCreatedAt();
  const age = createdAt ? Math.max(0, t - createdAt) : null;
  const isNew = age != null && age < SPAM_POLICY.newAccount.youngHours * 3600 * 1000;
  return { now: t, isAdmin: isMasterUser(), isNewAccount: !!isNew, accountAgeMs: age == null ? Infinity : age };
}

function loadGuard() { return normGuardState(lsGet(LS_GUARD, null)); }
function saveGuard(st) { lsSet(LS_GUARD, normGuardState(st)); }
function loadReports() {
  const r = lsGet(LS_REPORT, null);
  const st = r && typeof r === "object" ? r : emptyReportState();
  st.messages = st.messages && typeof st.messages === "object" ? st.messages : {};
  st.authors = st.authors && typeof st.authors === "object" ? st.authors : {};
  return st;
}
function saveReports(st) { lsSet(LS_REPORT, st); }

function toastUi(msg, kind) {
  try { if (window.__rider && typeof window.__rider.toast === "function") { window.__rider.toast(msg, kind || "ok"); return; } } catch (e) {}
  try { if (window.__rider && window.__rider.actions && typeof window.__rider.actions.toast === "function") { window.__rider.actions.toast(msg, kind || "ok"); } } catch (e) {}
}
function sfxSafe(kind) { try { const A = appActions(); if (A && typeof A.sfx === "function") A.sfx(kind || "tick"); } catch (e) {} }
function hapticSafe(ms) { try { if (navigator.vibrate && window.__rider && window.__rider.state && window.__rider.state.settings && window.__rider.state.settings.haptics !== false) navigator.vibrate(ms || 12); } catch (e) {} }

/* ─────────────────────────── 모드 판정 ─────────────────────────── */
export function isDeliveryMode() {
  try {
    const de = document.documentElement.dataset;
    /* data-rider-mode 는 앱 applyModeVisibility 가 세우는 원본 값 — mxcsMode 캐시보다 항상 우선한다 */
    if (de.riderMode === "delivery" || de.riderMode === "general") return de.riderMode === "delivery";
    if (window.DualMode77 && typeof window.DualMode77.mode === "function") return window.DualMode77.mode() === "delivery";
    if (de.mxcsMode === "delivery" || de.mxcsMode === "general") return de.mxcsMode === "delivery";
    return false;
  } catch (e) { return false; }
}

/* ─────────────────────────── UI: 잠금 배너 ─────────────────────────── */
function ensureBanner() {
  let b = document.getElementById("mxsp-guard-banner");
  if (b) return b;
  const sc = document.getElementById("screen-chat");
  if (!sc) return null;
  b = document.createElement("div");
  b.id = "mxsp-guard-banner";
  b.className = "mxsp-guard-banner hidden";
  b.setAttribute("role", "status");
  b.setAttribute("aria-live", "polite");
  const compose = document.getElementById("chat-compose");
  if (compose && compose.parentNode === sc) sc.insertBefore(b, compose);
  else sc.appendChild(b);
  return b;
}
function syncBanner() {
  const b = ensureBanner();
  if (!b) return;
  const now = Date.now();
  const st = loadGuard();
  let text = "", remain = 0;
  if (st.suspendUntil > now) {
    remain = Math.ceil((st.suspendUntil - now) / 1000);
    text = `채팅 임시 정지 — ${fmtWait(remain)} 후 자동 해제 · 반복 도배·스팸 누적`;
  } else if (st.lockUntil > now) {
    remain = Math.ceil((st.lockUntil - now) / 1000);
    text = `도배·스팸 방지 잠금 — ${fmtWait(remain)} 후 다시 보낼 수 있어요 (${st.step}/3단계)`;
  }
  if (!text) {
    b.classList.add("hidden");
    b.setAttribute("data-mxsp-remaining", "0");
    b.setAttribute("data-mxsp-state", "off");
    b.textContent = "";
    return;
  }
  b.classList.remove("hidden");
  b.setAttribute("data-mxsp-remaining", String(remain));
  b.setAttribute("data-mxsp-state", st.suspendUntil > now ? "suspended" : "locked");
  if (b.textContent !== text) b.textContent = text;
}

/* ─────────────────────────── #42 UI 게이트 (송신 직전 클라이언트 필터) ─────────────────────────── */
let _lastUiGate = { text: "", at: 0, ok: false };
export function uiGate(text, source) {
  const raw = String(text == null ? "" : text).trim();
  if (!raw) return { ok: true, code: "empty" };
  const ctx = liveContext(Date.now());
  const st = loadGuard();
  const out = applySendResult(st, raw, ctx);
  saveGuard(out.state);
  const res = out.result;
  syncBanner();
  if (!res.ok) {
    _lastUiGate = { text: raw, at: Date.now(), ok: false };
    toastUi(res.msg || "메시지를 보낼 수 없어요", "err");
    try { hapticSafe(18); } catch (e) {}
    return { ok: false, code: res.code, msg: res.msg, waitSec: res.waitSec || 0 };
  }
  _lastUiGate = { text: raw, at: Date.now(), ok: true };
  return { ok: true, code: res.code };
}

/* ─────────────────────────── ⑤ 신고 UI ─────────────────────────── */
function reportsBlindState() { return loadReports(); }
export function isMessageBlinded(msgId) {
  const st = loadReports();
  return !!(st.messages[String(msgId)] && st.messages[String(msgId)].blinded);
}
export function isAuthorBlinded(authorKey) {
  const st = loadReports();
  return !!(st.authors[String(authorKey)] && st.authors[String(authorKey)].blinded);
}
function myReporterKey() {
  try {
    const S = appState() || {};
    if (S.profile && S.profile.id) return String(S.profile.id);
    if (S.riderAuth && S.riderAuth.uid) return String(S.riderAuth.uid);
    if (S.authUser && S.authUser.uid) return String(S.authUser.uid);
  } catch (e) {}
  return "local-reporter";
}
function messageById(id) {
  try {
    const S = appState() || {};
    const list = (S.backend && S.backend.messages) || [];
    return list.find((m) => String(m.id) === String(id)) || null;
  } catch (e) { return null; }
}

export function reportMessage(opts) {
  const o = Object.assign({}, opts || {});
  const S = appState() || {};
  if (!o.by) o.by = myReporterKey();
  /* 관리자 계정은 신고 원장에서 예외 — 다만 신고 자체를 막지는 않는다(관리자가 신고 버튼을 눌러도 1회 기록은 남지 않음) */
  if (isMasterUser()) return { ok: false, reason: "admin", count: 0, need: SPAM_POLICY.reportNeed, blinded: false, authorBlinded: false, immediate: false };
  const st = loadReports();
  const out = addReport(st, o);
  if (out.ok) {
    saveReports(out.state);
    try { syncBanner(); } catch (e) {}
    applyBlindUI();
    if (!o.silent) {
      if (out.blinded) toastUi(out.authorBlinded ? "신고 3회 누적 — 자동으로 가려졌어요 · 작성자 메시지 전체 숨김" : "신고 3회 누적 — 이 메시지를 자동으로 가렸어요", "err");
      else toastUi(`신고 접수 (${out.count}/${out.need}) — ${out.need}회 누적 시 자동으로 가려져요`, "ok");
    }
  } else if (out.reason === "already" && !o.silent) {
    toastUi("이미 이 메시지를 신고했어요", "err");
  }
  return out;
}

let _blindRaf = 0;
export function applyBlindUI() {
  if (!IS_BROWSER) return;
  if (_blindRaf) return;
  _blindRaf = setTimeout(() => {
    _blindRaf = 0;
    try { _applyBlindUiNow(); } catch (e) {}
  }, 20);
}
function _applyBlindUiNow() {
  const list = document.getElementById("chat-list");
  if (!list) return;
  const st = loadReports();
  const rows = list.querySelectorAll(".msg-row[data-msg-id]");
  rows.forEach((row) => {
    const id = row.getAttribute("data-msg-id") || "";
    if (row.classList.contains("mine")) return;
    const m = messageById(id);
    const aid = m ? authorKeyOf(m.from, m.name) : "";
    const blindMsg = !!(st.messages[id] && st.messages[id].blinded);
    const blindAuthor = !!(aid && st.authors[aid] && st.authors[aid].blinded);
    if (blindMsg || blindAuthor) {
      row.classList.add("mxcs-blinded");
      row.setAttribute("data-mxcs-blinded", blindAuthor ? "author" : "message");
      if (!row.querySelector(".mxcs-blind-note")) {
        const note = document.createElement("div");
        note.className = "msg-bubble blinded mxcs-blind-note";
        note.setAttribute("role", "note");
        note.textContent = blindAuthor ? "신고 3회 누적 — 자동으로 가려진 메시지 (작성자 숨김)" : "신고 3회 누적 — 자동으로 가려진 메시지";
        const col = row.querySelector(".msg-col") || row;
        col.appendChild(note);
      }
      const rep = row.querySelector(".msg-report");
      if (rep) rep.remove();
      return;
    }
    if (row.hasAttribute("data-auto-filtered") || row.hasAttribute("data-blinded")) return;
    if (row.querySelector(".msg-report")) return;   /* 지역방은 앱 기본 신고 버튼이 이미 있다 */
    if (row.querySelector("[data-mxcs-rep]")) return;
    if (!m) return;
    const timeEl = row.querySelector(".msg-time") || row.querySelector(".msg-col");
    if (!timeEl) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "msg-report mxcs-rep";
    b.setAttribute("data-mxcs-rep", id);
    b.setAttribute("aria-label", "메시지 신고 — 신고 3회 누적 시 자동으로 가려져요");
    b.textContent = "신고";
    timeEl.appendChild(b);
  });
  try { _applyIncomingChatFilterNow(); } catch (e) {}
}

/* ─────────────────────────── #42 수신 필터 (지도 HUD · 채팅 목록) ─────────────────────────── */
const FILTERED_LABEL = "자동 필터로 가려진 메시지 (스팸·광고·외부 링크)";
let _incomingRaf = 0;
function scheduleIncomingFilter() {
  if (!IS_BROWSER || _incomingRaf) return;
  _incomingRaf = setTimeout(() => { _incomingRaf = 0; try { applyIncomingFiltersNow(); } catch (e) {} }, 20);
}
export function applyIncomingFiltersNow() {
  if (!IS_BROWSER) return;
  try { _applyHudFilterNow(); } catch (e) {}
  try { _applyIncomingChatFilterNow(); } catch (e) {}
}
function _applyHudFilterNow() {
  const log = document.getElementById("mch-log");
  if (log) {
    log.querySelectorAll(".mch-msg:not(.mine)").forEach((row) => {
      if (row.classList.contains("mxcs-filtered")) return;
      const tx = row.querySelector(".mch-txt");
      if (!tx) return;
      const code = isSpamForDisplay(tx.textContent || "");
      if (!code) return;
      row.classList.add("mxcs-filtered");
      row.setAttribute("data-mxcs-filter", code);
      tx.textContent = FILTERED_LABEL;
    });
  }
  const tk = document.getElementById("mch-tk-text");
  if (tk) {
    const raw = tk.textContent || "";
    const idx = raw.indexOf(": ");
    const msgPart = idx >= 0 ? raw.slice(idx + 2) : raw;
    const code = raw && raw !== "스팸 메시지는 자동으로 가려졌어요" ? (isSpamForDisplay(msgPart) || isSpamForDisplay(raw)) : "";
    if (code) {
      if (!tk.classList.contains("mxcs-filtered")) { tk.classList.add("mxcs-filtered"); tk.setAttribute("data-mxcs-filter", code); }
      tk.textContent = "스팸 메시지는 자동으로 가려졌어요";
    } else if (tk.classList.contains("mxcs-filtered") && raw !== "스팸 메시지는 자동으로 가려졌어요") {
      tk.classList.remove("mxcs-filtered"); tk.removeAttribute("data-mxcs-filter");
    }
  }
}
function _applyIncomingChatFilterNow() {
  const list = document.getElementById("chat-list");
  if (!list) return;
  list.querySelectorAll(".msg-row:not(.mine)").forEach((row) => {
    if (row.classList.contains("mxcs-filtered")) return;
    if (row.classList.contains("mxcs-blinded") || row.hasAttribute("data-auto-filtered") || row.hasAttribute("data-blinded")) return;
    const id = row.getAttribute("data-msg-id") || "";
    const m = messageById(id);
    const bubble = row.querySelector(".msg-bubble:not(.mxcs-blind-note):not(.mxcs-filtered-note)");
    const raw = (bubble && bubble.textContent) || (m && m.text) || "";
    const code = isSpamForDisplay(raw);
    if (!code) return;
    row.classList.add("mxcs-filtered");
    row.setAttribute("data-mxcs-filter", code);
    if (bubble) bubble.classList.add("mxcs-hidden-bubble");
    if (!row.querySelector(".mxcs-filtered-note")) {
      const note = document.createElement("div");
      note.className = "msg-bubble blinded mxcs-filtered-note";
      note.setAttribute("role", "note");
      note.textContent = FILTERED_LABEL;
      const col = row.querySelector(".msg-col") || row;
      const timeEl = row.querySelector(".msg-time");
      if (timeEl && timeEl.parentNode === col) col.insertBefore(note, timeEl); else col.appendChild(note);
    }
    const rep = row.querySelector(".msg-report");
    if (rep) rep.style.display = "none";
  });
}

function openOurReportSheet(msgId) {
  const m = messageById(msgId);
  if (!m) { toastUi("메시지를 찾을 수 없어요", "err"); return; }
  if (isMessageBlinded(msgId) || isAuthorBlinded(authorKeyOf(m.from, m.name))) { toastUi("이미 가려진 메시지예요", "ok"); return; }
  const name = String(m.name || "라이더");
  const reasons = [
    { v: "spam", label: "스팸·도배" },
    { v: "abuse", label: "욕설·괴롭힘" },
    { v: "link", label: "외부 링크·광고 (1건 즉시 가림)" },
    { v: "agency", label: "광고·구인 (1건 즉시 가림)" },
  ];
  const body = `<div class="mxcs-report-sheet"><div class="mxcs-report-sub">${name}님의 메시지 — 신고 <b>${SPAM_POLICY.reportNeed}회</b> 누적 시 자동으로 가려져요</div>` +
    reasons.map((r) => `<button class="cat-item mxcs-reason" type="button" data-mxcs-reason="${r.v}"><span class="ci-ico"></span><span class="ci-main"><b>${r.label}</b></span><span class="ci-go">→</span></button>`).join("") +
    `<div class="hint" style="margin-top:8px">신고 기록은 이 기기에만 남아요 · 허위·장난 신고는 제재 대상이에요</div></div>`;
  try {
    window.__rider.openSheet({
      title: "채팅 메시지 신고",
      desc: "신고 3회 누적 시 자동으로 가려져요",
      sheetClass: "sheet-mxcs-report",
      body,
      onMount(el, close) {
        el.querySelectorAll("[data-mxcs-reason]").forEach((b) => b.addEventListener("click", () => {
          const res = reportMessage({ msgId, authorId: m.from, authorName: m.name, reason: b.getAttribute("data-mxcs-reason"), by: myReporterKey() });
          close();
          applyBlindUI();
        }));
      },
    });
  } catch (e) {}
}

/* 앱 기본 신고 시트(지역방)에서 사유를 누를 때도 로컬 원장에 반영 — 3명 누적 시 작성자 숨김 */
let _lastAppReportMsgId = "";
let _reportDelegationInstalled = false;
function installReportDelegation() {
  if (_reportDelegationInstalled) return;
  _reportDelegationInstalled = true;
  document.addEventListener("click", (e) => {
  if (!IS_BROWSER) return;
  const t = e.target && e.target.closest ? e.target : null;
  if (!t) return;
  // spa 안전: 아직 부트 전이면 무시
  if (!_booted) return;
  const repBtn = t.closest('[data-action="report-chat-msg"]');
  if (repBtn) { _lastAppReportMsgId = repBtn.getAttribute("data-id") || ""; return; }
  const reasonBtn = t.closest("[data-chat-report-reason]");
  if (reasonBtn && _lastAppReportMsgId) {
    const mid = _lastAppReportMsgId; _lastAppReportMsgId = "";
    const m = messageById(mid) || {};
    setTimeout(() => {
      try { reportMessage({ msgId: mid, authorId: m.from, authorName: m.name, reason: reasonBtn.getAttribute("data-chat-report-reason"), by: myReporterKey(), silent: true }); } catch (err) {}
    }, 0);
    return;
  }
  const ours = t.closest("[data-mxcs-rep]");
  if (ours) { e.preventDefault(); e.stopImmediatePropagation(); openOurReportSheet(ours.getAttribute("data-mxcs-rep")); }
}, true);
}

/* ─────────────────────────── #41 커뮤니티 모드 분리 ─────────────────────────── */
const GENERAL_TABS = [
  { key: "feed", label: "피드" },
  { key: "crew", label: "크루·동호회" },
  { key: "region", label: "지역방" },
  { key: "rank", label: "랭킹" },
];
function stateTabOf(S) { return (S && S.community && S.community.tab) || "recent"; }
function stateViewOf(S) { return (S && S.ccView) || "friends"; }
function ccTabActive() { try { return (appState() && appState().community && appState().community.tab) || "recent"; } catch (e) { return "recent"; } }

function hideCommunityHomeIfNotBoard() {
  try {
    const S = appState() || {};
    const home = document.getElementById("community-home");
    if (!home) return;
    if (isDeliveryMode() || stateViewOf(S) !== "board") {
      if (!home.classList.contains("hidden")) home.classList.add("hidden");
    }
  } catch (e) {}
}

function ensureGeneralTabs() {
  if (isDeliveryMode()) return null;
  let el = document.getElementById("mxcs-gtabs");
  if (el) return el;
  const wrap = document.getElementById("chat-community");
  if (!wrap) return null;
  el = document.createElement("div");
  el.id = "mxcs-gtabs";
  el.className = "mxcs-gtabs";
  el.setAttribute("role", "tablist");
  el.setAttribute("aria-label", "커뮤니티 4탭 — 피드 · 크루·동호회 · 지역방 · 랭킹");
  el.innerHTML = GENERAL_TABS.map((t) => `<button class="mxcs-gtab" type="button" role="tab" aria-selected="false" data-mxcs-gtab="${t.key}">${t.label}</button>`).join("");
  const search = wrap.querySelector(".cc-search-row");
  if (search && search.parentNode === wrap) wrap.insertBefore(el, search);
  else {
    const head = wrap.querySelector(".cc-head");
    if (head) head.insertAdjacentElement("afterend", el);
    else wrap.insertBefore(el, wrap.firstChild);
  }
  el.addEventListener("click", (e) => {
    const b = e.target && e.target.closest && e.target.closest("[data-mxcs-gtab]");
    if (!b) return;
    if (isDeliveryMode()) return;
    const A = appActions(); const S = appState(); if (!A || !S) return;
    const k = b.getAttribute("data-mxcs-gtab");
    try { sfxSafe("tick"); } catch (err) {}
    if (k === "feed") { try { A.setChatView("board"); } catch (err) {} }
    else if (k === "crew") { try { A.setChatView("chat"); } catch (err) {} if (S.community) S.community.tab = "crew"; try { A.renderChatCommunityList(); } catch (err) {} hideCommunityHomeIfNotBoard(); }
    else if (k === "region") { try { A.setChatView("chat"); } catch (err) {} if (S.community) S.community.tab = "region"; try { A.renderChatCommunityList(); } catch (err) {} hideCommunityHomeIfNotBoard(); }
    else if (k === "rank") { try { if (typeof A.openRankSheet === "function") A.openRankSheet("solo"); } catch (err) {} }
    syncGeneralTabs();
    scheduleCommunityDom();
  });
  return el;
}
function syncGeneralTabs() {
  if (isDeliveryMode()) return;
  const S = appState(); if (!S) return;
  const el = document.getElementById("mxcs-gtabs");
  if (!el) return;
  const view = stateViewOf(S);
  const tab = stateTabOf(S);
  let active = "";
  if (view === "board") active = "feed";
  else if (view === "chat") active = tab === "region" ? "region" : (tab === "crew" ? "crew" : "");
  let rankOpen = false;
  try { rankOpen = !!document.querySelector(".sheet #rank-board, #rank-board"); } catch (e) {}
  if (!active && rankOpen) active = "rank";
  el.querySelectorAll("[data-mxcs-gtab]").forEach((b) => {
    const on = b.getAttribute("data-mxcs-gtab") === active;
    if (b.getAttribute("aria-selected") !== (on ? "true" : "false")) b.setAttribute("aria-selected", on ? "true" : "false");
    b.classList.toggle("on", on);
  });
}
function ensureClubEntry() {
  if (isDeliveryMode()) return;
  const S = appState(); if (!S) return;
  if (stateViewOf(S) !== "chat" || stateTabOf(S) !== "crew") {
    const old = document.getElementById("mxcs-club-entry"); if (old) old.remove();
    return;
  }
  const sec = document.getElementById("cc-sec-crew");
  if (!sec) return;
  if (document.getElementById("mxcs-club-entry")) return;
  const btn = document.createElement("button");
  btn.id = "mxcs-club-entry";
  btn.type = "button";
  btn.className = "mxcs-club-entry";
  btn.setAttribute("aria-label", "라이더 동호회 찾기 — 가입·개설");
  btn.innerHTML = '<span class="mxcs-ce-main"><b>라이더 동호회</b><small>동호회 찾기 · 가입 · 새 동호회 개설</small></span><span class="mxcs-ce-go" aria-hidden="true">›</span>';
  btn.addEventListener("click", () => {
    if (isDeliveryMode()) return;
    try { sfxSafe("tick"); } catch (e) {}
    try {
      if (window.__mxmCommunity && typeof window.__mxmCommunity.clubsSheet === "function") window.__mxmCommunity.clubsSheet();
      else if (window.__mxmCommunity && typeof window.__mxmCommunity.policySheet === "function") window.__mxmCommunity.policySheet();
    } catch (e) {}
  });
  const cta = sec.querySelector(".cc-group-cta");
  const hostBar = sec.querySelector("#cc-host-bar");
  const anchor = hostBar || cta;
  if (anchor && anchor.parentNode === sec) anchor.insertAdjacentElement("afterend", btn);
  else sec.appendChild(btn);
}

function scheduleCommunityDom() {
  if (_applyingDom) return;
  if (_rafPending) return;
  _rafPending = true;
  setTimeout(() => {
    _rafPending = false;
    try { afterCommunityDom(); } catch (e) {}
  }, 30);
}

function afterCommunityDom() {
  const S = appState(); if (!S) return;
  _applyingDom = true;
  try {
    const del = isDeliveryMode();
    if (del) {
      const g = document.getElementById("mxcs-gtabs"); if (g) g.remove();
      const c = document.getElementById("mxcs-club-entry"); if (c) c.remove();
      const sec = document.getElementById("cc-sec-crew");
      const host = document.getElementById("cc-list");
      if (sec && host && !host.classList.contains("hidden")) {
        let visible = 0;
        host.querySelectorAll(".cc-row").forEach((r) => { if (r.getAttribute("data-cc-kind") === "group") visible += 1; });
        const cnt = document.getElementById("cc-count");
        const txt = visible ? `방 ${visible}개` : "";
        if (cnt && cnt.textContent !== txt) cnt.textContent = txt;
        const hasNote = !!sec.querySelector(".mxcs-empty-note");
        if (visible === 0 && !hasNote) {
          const n = document.createElement("div");
          n.className = "cc-empty sm mxcs-empty-note";
          n.innerHTML = '<b>아직 비공개 크루방이 없어요</b><span>초대 링크·초대코드로 지인만 초대하는 비공개 방이에요. 배달 모드에서는 공개 커뮤니티를 보여주지 않아요.</span>';
          sec.appendChild(n);
        } else if (visible > 0 && hasNote) {
          sec.querySelectorAll(".mxcs-empty-note").forEach((x) => x.remove());
        }
      }
    } else {
      ensureGeneralTabs(); syncGeneralTabs(); ensureClubEntry(); hideCommunityHomeIfNotBoard();
    }
  } finally {
    _applyingDom = false;
  }
}

function enforceModeState() {
  const S = appState(); if (!S) return;
  if (isDeliveryMode()) {
    if (!_savedTabValid) { _savedTab = stateTabOf(S); _savedTabValid = true; }
    let dirty = false;
    if (S.ccView === "board") { S.ccView = "chat"; dirty = true; }
    if (S.community && S.community.tab !== "crew") { S.community.tab = "crew"; dirty = true; }
    if (dirty) { try { const A = appActions(); if (A && A.renderChatCommunityList) A.renderChatCommunityList(); } catch (e) {} }
  } else if (_savedTabValid) {
    const want = _savedTab || "recent";
    if (S.community && S.community.tab !== want) { S.community.tab = want; try { const A = appActions(); if (A && A.renderChatCommunityList) A.renderChatCommunityList(); } catch (e) {} }
    _savedTab = null; _savedTabValid = false;
  }
}

/* 지도 채팅 HUD — 배달 모드에서는 비공개 크루방(초대 group)만 남긴다 */
function hudRoomsAll() {
  try {
    const br = window.__mapChatHudBridge;
    if (!br || typeof br.__mxcsOrigRooms !== "function") return [];
    return br.__mxcsOrigRooms() || [];
  } catch (e) { return []; }
}
function refreshHudMode() {
  const del = isDeliveryMode();
  let crew = [];
  if (del) {
    crew = hudRoomsAll().filter((r) => r && r.kind === "crew" && r.source === "group");
  }
  try { document.documentElement.dataset.mxcsHud = (del && crew.length === 0) ? "off" : "on"; } catch (e) {}
}
function installHudBridgeWrap() {
  const br = window.__mapChatHudBridge;
  if (!br || br.__mxcsWrapped) return;
  br.__mxcsWrapped = true;
  br.__mxcsOrigRooms = br.rooms;
  br.rooms = function () {
    const all = (br.__mxcsOrigRooms && br.__mxcsOrigRooms()) || [];
    if (!isDeliveryMode()) return all;
    return all.filter((r) => r && r.kind === "crew" && r.source === "group");
  };
  const origSelect = br.select;
  br.select = function (kind, code) {
    if (isDeliveryMode() && (kind === "national" || kind === "district")) {
      toastUi("배달 라이더 모드에서는 지인 비공개 크루방만 이용할 수 있어요", "err");
      return Promise.resolve({ ok: false, reason: "delivery_private_only" });
    }
    return origSelect.apply(this, arguments);
  };
  const origSend = br.send;
  br.send = function (kind, code, text) {
    const t = String(text == null ? "" : text).trim();
    if (t && !(_lastUiGate.ok && _lastUiGate.text === t && Date.now() - _lastUiGate.at < 3000)) {
      const g = uiGate(t, "hud-bridge");
      if (!g.ok) return Promise.resolve({ ok: false, reason: "spam", code: g.code });
    }
    return origSend.apply(this, arguments);
  };
  refreshHudMode();
}

/* ─────────────────────────── 배달 모드 차단 래퍼(action.js exports) ─────────────────────────── */
function wrapAction(name, build) {
  const A = appActions(); if (!A) return;
  if (typeof A[name] !== "function") return;
  if (A[name].__mxcsWrapped) return;
  const orig = A[name];
  const wrapped = build(orig);
  try { wrapped.__mxcsWrapped = true; } catch (e) {}
  A[name] = wrapped;
}
function installActionGuards() {
  const A = appActions(); if (!A) return;
  wrapAction("setChatView", (orig) => function (v) {
    if (isDeliveryMode() && v === "board") { toastUi("배달 라이더 모드에서는 게시판(피드)을 볼 수 없어요", "err"); return; }
    return orig.apply(this, arguments);
  });
  wrapAction("openRankSheet", (orig) => function () {
    if (isDeliveryMode()) { toastUi("배달 라이더 모드에서는 랭킹을 볼 수 없어요 — 일반 라이더 모드에서 열려요", "err"); return null; }
    return orig.apply(this, arguments);
  });
  wrapAction("openCreateCommunityRoomSheet", (orig) => function () {
    if (isDeliveryMode()) { toastUi("배달 라이더 모드에서는 공개 커뮤니티 방을 만들 수 없어요 — 비공개 크루방을 이용해 주세요", "err"); return; }
    return orig.apply(this, arguments);
  });
  wrapAction("openCommunityRoomByCode", (orig) => function () {
    if (isDeliveryMode()) { toastUi("배달 라이더 모드에서는 공개 커뮤니티 방에 들어갈 수 없어요 — 초대 링크로 받은 비공개 크루방만 이용해요", "err"); return; }
    return orig.apply(this, arguments);
  });
  wrapAction("openCommunityPasswordSheet", (orig) => function () {
    if (isDeliveryMode()) { toastUi("배달 라이더 모드에서는 공개 커뮤니티 방에 들어갈 수 없어요", "err"); return; }
    return orig.apply(this, arguments);
  });
  wrapAction("enterCommunityRoom", (orig) => function (room) {
    if (isDeliveryMode()) { toastUi("배달 라이더 모드에서는 비공개 크루방만 이용할 수 있어요 — 초대 링크로 들어온 크루방을 사용해 주세요", "err"); return null; }
    return orig.apply(this, arguments);
  });
  wrapAction("loadCommunityRooms", (orig) => function () {
    if (isDeliveryMode()) {
      try { const S = appState(); if (S && S.community) { S.community.loading = false; S.community.loaded = true; } } catch (e) {}
      return Promise.resolve((appState() && appState().community && appState().community.rooms) || []);
    }
    return orig.apply(this, arguments);
  });
  wrapAction("sendChatNow", (orig) => function (text) {
    const g = uiGate(text, "now");
    if (!g.ok) return Promise.resolve({ ok: false, reason: "spam", code: g.code });
    return orig.apply(this, arguments);
  });
  wrapAction("applyModeVisibility", (orig) => function () {
    const r = orig.apply(this, arguments);
    try { setTimeout(() => { onModeMaybeChanged(); }, 0); } catch (e) {}
    return r;
  });
}

/* ─────────────────────────── 모드 변경 반영 ─────────────────────────── */
function onModeMaybeChanged() {
  const del = isDeliveryMode();
  if (_lastModeSeen !== (del ? "delivery" : "general")) {
    _lastModeSeen = del ? "delivery" : "general";
    try { document.documentElement.dataset.mxcsMode = _lastModeSeen; } catch (e) {}
    try { enforceModeState(); } catch (e) {}
    try { refreshHudMode(); } catch (e) {}
    try { syncBanner(); } catch (e) {}
    if (!del) { try { syncGeneralTabs(); } catch (e) {} } else { try { afterDeliveryCleanup(); } catch (e) {} }
  }
  try { enforceModeState(); } catch (e) {}
  scheduleCommunityDom();
}
function afterDeliveryCleanup() {
  try {
    const b = document.getElementById("mxsp-guard-banner");
    if (b) b.remove();
  } catch (e) {}
  /* 열려 있는 공개 커뮤니티 시트(정책·호스트·랭킹·방만들기)가 있으면 닫는다 */
  try {
    const sheet = document.querySelector(".sheet.sheet-cm-policy, .sheet.sheet-cm-clubs, .sheet.sheet-cm-write, .sheet.sheet-cm-report, .sheet.sheet-rank, .sheet.sheet-cc-create, .sheet.sheet-host-center");
    if (sheet) { try { window.__rider.closeSheet(); } catch (e) {} }
  } catch (e) {}
}

/* ─────────────────────────── 배달 모드 안내 시트(ⓘ) ─────────────────────────── */
function openDeliveryInfoSheet() {
  const body = '<div class="mxcs-info-sheet">' +
    '<p><b>배달 커뮤니티 이용규칙 — 배달 지사·협력사 모집·홍보는 즉시 삭제 + 계정 영구 정지</b></p>' +
    '<p>· 공개 커뮤니티(게시판·동호회·지역방·랭킹)는 일반 라이더 모드에서만 열려요.</p>' +
    '<p>· 여기서는 <b>친구 신청</b>과 <b>초대 링크·초대코드</b>로만 가입하는 지인 비공개 크루방만 이용해요.</p>' +
    '<p>· 외부 링크·오픈채팅·카톡 ID·전화번호·지사 홍보는 자동 차단돼요.</p>' +
    '<p>· 도배·스팸은 15초 → 1분 → 5분 → 임시 정지 순서로 잠겨요.</p>' +
    '<p>· 신고 3회 누적된 메시지는 자동으로 가려져요.</p>' +
    '<p class="mxcs-info-fine">운영정책: 성희롱·욕설·홍보·도배 금지 · 수사기관 요청 시 기록 제공 가능</p>' +
    '</div>';
  try {
    window.__rider.openSheet({ title: "배달 커뮤니티 이용규칙", desc: "배달 라이더 모드 · 지인 비공개 방 전용", sheetClass: "sheet-mxcs-info", body });
  } catch (e) {}
}

/* ─────────────────────────── 문서 캡처 리스너 (#42 송신 게이트 + #41 차단) ─────────────────────────── */
function deliveryBlockClick(t, e) {
  if (!isDeliveryMode()) return false;
  if (t.closest('[data-action="open-rank"]') || t.closest("#drc-rank-entry") || t.closest("#map-rank-btn")) {
    e.preventDefault(); e.stopImmediatePropagation();
    toastUi("배달 라이더 모드에서는 랭킹을 볼 수 없어요 — 일반 라이더 모드에서 열려요", "err");
    return true;
  }
  if (t.closest("#cc-view-seg [data-cc-view='board']")) {
    e.preventDefault(); e.stopImmediatePropagation();
    toastUi("배달 라이더 모드에서는 게시판(피드)을 볼 수 없어요", "err");
    return true;
  }
  if (t.closest("#cc-tab-chips [data-cc-tab]")) {
    e.preventDefault(); e.stopImmediatePropagation();
    try { const S = appState(); if (S && S.community) S.community.tab = "crew"; const A = appActions(); if (A && A.renderChatCommunityList) A.renderChatCommunityList(); } catch (err) {}
    return true;
  }
  if (t.closest('[data-action="open-host-center"]')) {
    e.preventDefault(); e.stopImmediatePropagation();
    toastUi("방장·회장 인증은 공개 커뮤니티 기능이에요 — 배달 모드에서는 숨겨요", "err");
    return true;
  }
  if (t.closest("#cc-info-btn")) {
    e.preventDefault(); e.stopImmediatePropagation();
    openDeliveryInfoSheet();
    return true;
  }
  if (t.closest("#cc-list .cc-row[data-cc-kind='community'], #cc-list .cc-row[data-cc-kind='region']")) {
    e.preventDefault(); e.stopImmediatePropagation();
    toastUi("배달 라이더 모드에서는 공개 커뮤니티 방에 들어갈 수 없어요", "err");
    return true;
  }
  return false;
}

function onDocClickCapture(e) {
  if (!IS_BROWSER || !_booted) return;
  const t = e.target && e.target.closest ? e.target : null;
  if (!t) return;
  if (deliveryBlockClick(t, e)) return;
  /* #42 송신 */
  let inp = null;
  if (t.closest("#btn-chat-send")) inp = document.getElementById("chat-input");
  else if (t.closest("#mch-send")) inp = document.getElementById("mch-input");
  else if (t.closest("#mc-send")) inp = document.getElementById("mc-input");
  if (!inp) return;
  const text = String(inp.value || "").trim();
  if (!text) return;
  const res = uiGate(text, "click");
  if (!res.ok) { e.preventDefault(); e.stopImmediatePropagation(); }
}
function onDocKeydownCapture(e) {
  if (!IS_BROWSER || !_booted) return;
  if (e.key !== "Enter" && e.keyCode !== 13) return;
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id !== "chat-input" && t.id !== "mch-input" && t.id !== "mc-input") return;
  const text = String(t.value || "").trim();
  if (!text) return;
  const res = uiGate(text, "key");
  if (!res.ok) { e.preventDefault(); e.stopImmediatePropagation(); }
}

/* ─────────────────────────── 부트 ─────────────────────────── */
function installObservers() {
  try {
    const mo = new MutationObserver(() => { onModeMaybeChanged(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-rider-mode", "data-dual-mode"] });
  } catch (e) {}
  try {
    const cc = document.getElementById("chat-community");
    if (cc) {
      /* 재렌더 직후(마이크로태스크) 바로 후처리 — 4탭·동호회 입구·빈 안내가 잠깐 사라지는 틈을 없앤다 */
      const mo2 = new MutationObserver(() => { if (_applyingDom) return; try { afterCommunityDom(); } catch (e) {} });
      mo2.observe(cc, { childList: true, subtree: true });
    }
  } catch (e) {}
  try {
    const list = document.getElementById("chat-list");
    if (list) {
      const mo3 = new MutationObserver(() => { try { applyBlindUI(); } catch (e) {} try { scheduleIncomingFilter(); } catch (e) {} });
      mo3.observe(list, { childList: true, subtree: true });
    }
  } catch (e) {}
  try {
    const mlog = document.getElementById("mch-log");
    if (mlog) {
      const mo5 = new MutationObserver(() => { scheduleIncomingFilter(); });
      mo5.observe(mlog, { childList: true, subtree: true });
    }
    const mtk = document.getElementById("mch-tk-text");
    if (mtk) {
      const mo6 = new MutationObserver(() => { scheduleIncomingFilter(); });
      mo6.observe(mtk, { childList: true, subtree: true, characterData: true });
    }
  } catch (e) {}
  try {
    const modal = document.getElementById("modal-root");
    if (modal) {
      const mo4 = new MutationObserver(() => { if (!isDeliveryMode()) { try { syncGeneralTabs(); } catch (e) {} } });
      mo4.observe(modal, { childList: true, subtree: true });
    }
  } catch (e) {}
  setInterval(() => {
    try { onModeMaybeChanged(); } catch (e) {}
    try { syncBanner(); } catch (e) {}
    try { if (isDeliveryMode()) refreshHudMode(); } catch (e) {}
    try { if (!isDeliveryMode()) syncGeneralTabs(); } catch (e) {}
    try { applyIncomingFiltersNow(); } catch (e) {}
  }, 700);
}

function boot() {
  if (_booted) return;
  if (!IS_BROWSER) return;
  if (!window.__rider || !window.__rider.state) { setTimeout(boot, 150); return; }
  if (!document.getElementById("chat-community")) { setTimeout(boot, 150); return; }
  _booted = true;
  try {
    document.documentElement.dataset.mxcsMode = isDeliveryMode() ? "delivery" : "general";
  } catch (e) {}
  installActionGuards();
  installHudBridgeWrap();
  document.addEventListener("click", onDocClickCapture, true);
  document.addEventListener("keydown", onDocKeydownCapture, true);
  installReportDelegation();
  installObservers();
  _lastModeSeen = null;
  onModeMaybeChanged();
  try { ensureBanner(); syncBanner(); } catch (e) {}
  try { applyBlindUI(); } catch (e) {}
  try { applyIncomingFiltersNow(); } catch (e) {}
}

/* ─────────────────────────── window API (E2E·진단용) ─────────────────────────── */
if (IS_BROWSER) {
  window.__mxmSpamFilter = {
    version: MXSP_VERSION,
    adminSource: "S.isAdmin | isMasterEmailUser",
    policy: SPAM_POLICY,
    normalizeText, compactText, bareOf, sameTextKey, similarity, isFloodPattern,
    detectContent, checkContent, isSpamForDisplay,
    evaluateSend, applySendResult, escalateState, recordSendState, emptyGuardState, fmtWait,
    addReport, emptyReportState, authorKeyOf,
    /* live */
    isAdmin: isMasterUser,
    isDelivery: isDeliveryMode,
    liveContext: () => liveContext(Date.now()),
    getGuardState: loadGuard,
    setGuardState: (st) => { saveGuard(st); syncBanner(); return loadGuard(); },
    resetGuard: () => { saveGuard(emptyGuardState()); syncBanner(); return loadGuard(); },
    simulateSend: (text, opts) => {
      const o = opts || {};
      const now = typeof o.now === "number" ? o.now : Date.now();
      const ctx = liveContext(now);
      if (typeof o.isAdmin === "boolean") ctx.isAdmin = o.isAdmin;
      if (typeof o.createdAt === "number") { ctx.accountAgeMs = now - o.createdAt; ctx.isNewAccount = ctx.accountAgeMs < SPAM_POLICY.newAccount.youngHours * 3600 * 1000; }
      const st = o.state ? normGuardState(o.state) : loadGuard();
      const out = applySendResult(st, text, ctx);
      if (o.persist !== false) saveGuard(out.state);
      return out;
    },
    uiGate,
    getBanner: () => { try { const b = document.getElementById("mxsp-guard-banner"); return b ? { hidden: b.classList.contains("hidden"), text: b.textContent, remaining: +b.getAttribute("data-mxsp-remaining"), state: b.getAttribute("data-mxsp-state") } : null; } catch (e) { return null; } },
    reportMessage, getReportState: loadReports, resetReports: () => { saveReports(emptyReportState()); return loadReports(); },
    applyBlindUI, isMessageBlinded, isAuthorBlinded, applyIncomingFiltersNow,
    setTestContext: (o) => { _testOverride = o || null; return _testOverride; },
    /* #41 진단 */
    community: {
      mode: () => (isDeliveryMode() ? "delivery" : "general"),
      tabs: () => GENERAL_TABS.map((t) => t.label),
      forceApply: () => { onModeMaybeChanged(); return afterCommunityDom && true; },
      savedTab: () => _savedTab,
    },
    domHooks: { boot, onModeMaybeChanged, afterCommunityDom, syncBanner },
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { try { boot(); } catch (e) {} });
  boot();
}

export default {
  VERSION: MXSP_VERSION,
  POLICY: SPAM_POLICY,
  detectContent, checkContent, normalizeText, compactText, sameTextKey, similarity, isFloodPattern,
  evaluateSend, applySendResult, escalateState, recordSendState, emptyGuardState,
  addReport, emptyReportState, authorKeyOf,
};
