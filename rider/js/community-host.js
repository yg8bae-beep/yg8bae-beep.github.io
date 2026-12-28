/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.108 (초안) — 기존 카페 호스트 "이사·이식" 인증 (호스트 센터)
 *  위치: work/pages-repo/rider/js/community-host.js (신규 · sw.js SHELL 등록)
 *
 *  흐름 (사용자 지시 2026-12-28 17:3x~17:4x 음성 반영)
 *   ① 앱: 구글 로그인 후 요청서식 작성 → 1회용 코드 발급 (HOST-XXXX-XXXX · 24h · 1회 제출)
 *   ② 회장 본인이 **카페 관리자 계정으로** 우리 지정 메일(maximumsystemscs@gmail.com)로
 *      [코드 + 카페 URL + 관리자 닉네임] 3종 발송 (또는 카페 관리자 쪽지 회신 → 운영자가 대조 입력)
 *      ※ 카페 공지·소개글에 코드를 "혼자" 올리는 방식은 2차 확인용일 뿐, 단독 통과 불가
 *   ③ 자동 대조: 코드 일치 필수 + (관리자 닉네임 일치 · 카페 URL/이름 일치 · 지정 채널(관리자 메일/쪽지) 일치) 중 2개 이상
 *        - 코드만 일치(공지에 코드만) → rejected
 *        - 2개 이상이지만 신생 카페·회원 0 등 의심 신호 → hold (사람이 확인)
 *   ④ approved → host_profiles: cafe_verified=1 · 공식 뱃지 "카페 공식 · {카페명}" · 호스트 등급(로컬부터) · 호스트 초대 코드 발급
 *
 *  ⚠ 네이버 자동 수집·스크래핑 0 — 운영자가 공개 화면(카페 소개·관리자 표시)을 눈으로 확인한 결과만 입력한다.
 *  ⚠ 기존 카페 복제 0 — 회원 명단·글 이관 없음. 초대 코드 배포 + 우리 앱 방 생성만.
 *  ⚠ 카페명·로고 표시는 회장 본인 동의(체크) 범위 안에서만.
 * ═══════════════════════════════════════════════════════════════════════════════ */

/* 회장 인증 수신 메일 — 실제 수신 가능한 주소 (구 도메인은 DNS 미등록으로 폐기) */
export const HOST_CERT_EMAIL = "maximumsystemscs@gmail.com";
export const HOST_CODE_TTL_MS = 24 * 3600 * 1000;
export const HOST_VERIFY_STATUS = Object.freeze({
  draft: "요청서 작성",
  code_issued: "코드 발급됨 · 24시간 내 발송",
  submitted: "메일/쪽지 발송 완료 · 대조 대기",
  auto_checked: "자동 대조 중",
  hold: "보류 · 운영자 사람 확인 중",
  approved: "승인 · 카페 공식 뱃지",
  rejected: "반려 · 다시 요청 가능",
  expired: "코드 만료 · 새 코드 발급",
});

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function genHostCode(rand) {
  const r = rand || (() => Math.floor(Math.random() * 256));
  const blk = () => { let s = ""; for (let i = 0; i < 4; i += 1) s += CODE_CHARS[r() % CODE_CHARS.length]; return s; };
  return `HOST-${blk()}-${blk()}`;
}
export function normalizeCafeUrl(u) {
  let s = String(u || "").trim().toLowerCase();
  if (!s) return "";
  s = s.replace(/^https?:\/\//, "").replace(/^m\./, "").replace(/^www\./, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
  /* 네이버 카페 주소 정규화: cafe.naver.com/<id> · cafe.daum.net/<id> */
  const m = s.match(/^(?:cafe\.naver\.com\/|cafe\.daum\.net\/)([a-z0-9_]+)/);
  if (m) return m[0].replace(/\/+$/, "");
  return s;
}
export function isValidCafeUrl(u) {
  const n = normalizeCafeUrl(u);
  return /^(cafe\.naver\.com|cafe\.daum\.net)\/[a-z0-9_]{3,30}$/.test(n) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/.test(n);
}
export function cleanNick(v) { return String(v || "").trim().replace(/^@+/, "").replace(/\s+/g, "").slice(0, 24).toLowerCase(); }

/* 요청서식 검증 (앱 화면 STEP 1) */
export function validateRequestForm({ cafeUrl, adminNick, cafeName, consent }) {
  const errs = [];
  if (!isValidCafeUrl(cafeUrl)) errs.push({ field: "cafeUrl", msg: "카페 주소(cafe.naver.com/… 또는 cafe.daum.net/…)를 정확히 적어 주세요" });
  if (cleanNick(adminNick).length < 2) errs.push({ field: "adminNick", msg: "카페 관리자 닉네임을 적어 주세요" });
  if (String(cafeName || "").trim().length < 2) errs.push({ field: "cafeName", msg: "카페 이름을 적어 주세요" });
  if (!consent) errs.push({ field: "consent", msg: "카페 이름·뱃지 표시와 초대 코드 발급에 동의해 주세요" });
  return { ok: errs.length === 0, errs };
}

/* ── ③ 자동 대조 (서버·운영자 콘솔이 같은 함수를 쓴다) ───────────────────────
 *  sub = {
 *    code: 사용자가 보낸 코드,             issuedCode: 발급 기록 코드,
 *    issuedAt, now,
 *    usedBefore: bool (이미 승인에 쓴 코드인지),
 *    channel: "admin_email" | "admin_note" | "notice_only" | "",
 *    submittedNick: 메일/쪽지에 적힌 관리자 닉네임 | null,
 *    profileNick: 카페 공개 프로필의 운영자 닉네임 (운영자가 눈으로 확인해 입력) | null,
 *    submittedUrl, profileUrl: 카페 공개 화면의 주소 | null,
 *    noticeHasCode: 카페 공지·소개글에 같은 코드가 있는지 (선택 · 2차 확인),
 *    noticeHasNick: 그 글이 같은 닉네임을 함께 적었는지 (선택),
 *    cafeMemberCount, cafeAgeDays: 공개 화면 표시값(운영자 입력) | null
 *  }
 *  판정: 코드 일치 필수.
 *    - channel==="notice_only" (공지에 코드만) → rejected
 *    - 신호 3종: S1 = 지정 채널(관리자 메일/관리자 쪽지) 일치, S2 = 닉네임 일치, S3 = 카페 URL 일치
 *      · 일치 수 ≥ 2  → approved (단, 의심 신호 있으면 hold)
 *      · 일치 수 < 2 → rejected
 *    - 의심 신호(hold): 회원 < 10명 · 개설 7일 미만 · 닉네임 불일치인데 다른 2신호가 맞음
 */
export function autoCheckHostSubmission(sub) {
  const s = sub || {};
  const out = { result: "rejected", signals: { channel: false, nick: false, url: false }, matched: 0, reasons: [], warnings: [] };
  if (!s.issuedCode || !s.code) { out.reasons.push("no_code"); return out; }
  if (String(s.code).toUpperCase() !== String(s.issuedCode).toUpperCase()) { out.reasons.push("code_mismatch"); return out; }
  if (s.usedBefore) { out.reasons.push("code_used"); return out; }
  if (!s.issuedAt || (s.now && +s.now - +s.issuedAt > HOST_CODE_TTL_MS)) { out.reasons.push("code_expired"); return out; }

  const channelOk = s.channel === "admin_email" || s.channel === "admin_note";
  const nickOk = !!(s.submittedNick && s.profileNick && cleanNick(s.submittedNick) === cleanNick(s.profileNick));
  const urlOk = !!(s.submittedUrl && s.profileUrl && normalizeCafeUrl(s.submittedUrl) === normalizeCafeUrl(s.profileUrl));
  out.signals = { channel: channelOk, nick: nickOk, url: urlOk };
  out.matched = (channelOk ? 1 : 0) + (nickOk ? 1 : 0) + (urlOk ? 1 : 0);

  if (s.channel === "notice_only") {
    out.reasons.push("notice_only_code");
    return out; /* 코드만 공지에 올림 → 반려 */
  }
  if (out.matched < 2) {
    out.reasons.push("signals_lt_2");
    return out;
  }
  /* 의심 신호 → 사람 확인 (보류) */
  if (s.cafeMemberCount != null && +s.cafeMemberCount < 10) out.warnings.push("small_cafe");
  if (s.cafeAgeDays != null && +s.cafeAgeDays < 7) out.warnings.push("new_cafe");
  if (!nickOk) out.warnings.push("nick_mismatch");
  if (s.noticeHasCode && !s.noticeHasNick) out.warnings.push("notice_code_without_nick");
  if (s.noticeHasCode && s.noticeHasNick) out.signals.notice = true;

  if (out.warnings.length) { out.result = "hold"; out.reasons.push("manual_review"); return out; }
  out.result = "approved";
  return out;
}

/* 앱 화면 STEP 문구 (m5 목업과 동일) */
export const HOST_CERT_STEPS = Object.freeze([
  { n: 1, title: "코드 발급", desc: "요청서식 작성 → 24시간 1회용 코드" },
  { n: 2, title: "관리자 계정 발송", desc: "카페 관리자 계정으로 지정 메일·쪽지에 코드+URL+닉네임" },
  { n: 3, title: "대조 · 승인", desc: "코드 + 2개 이상 일치 → 승인 · 의심은 보류·사람 확인" },
]);
export const HOST_CERT_RULES_UI = Object.freeze([
  { key: "ok", text: "승인 · 코드 + 관리자 닉네임 + 카페 URL 2개 이상 일치" },
  { key: "no", text: "반려 · 코드만 공지에 올림 (닉네임·채널 불일치)" },
  { key: "hold", text: "보류 · 의심스러우면 사람이 직접 확인" },
]);

/* 메일 초안 (회장이 본인 메일 앱에서 보낸다 — 우리가 대신 보내지 않음) */
export function hostCertMailDraft({ code, cafeUrl, adminNick }) {
  const subject = `[MAXIMUM RIDER] 카페 호스트 인증 ${code}`;
  const body = [
    "MAXIMUM RIDER 카페 호스트 인증 요청입니다.",
    `인증 코드: ${code}`,
    `카페 URL: ${cafeUrl}`,
    `카페 관리자 닉네임: ${adminNick}`,
    "",
    "※ 이 메일은 카페 관리자 계정에서 보내 주세요. 공개 화면 확인 후 24시간 내 회신드립니다.",
  ].join("\n");
  return { to: HOST_CERT_EMAIL, subject, body, mailto: `mailto:${HOST_CERT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}

/* 로컬 상태 (서버 /api/host/verify/* 연결 전 임시 저장 · 운영 콘솔 확인용) */
export const LS_HOST_VERIFY = "rider_host_verify_v1";
export function loadVerifyState(store) { try { return JSON.parse(store.getItem(LS_HOST_VERIFY) || "null"); } catch (e) { return null; } }
export function saveVerifyState(store, st) { try { store.setItem(LS_HOST_VERIFY, JSON.stringify(st)); } catch (e) {} return st; }
