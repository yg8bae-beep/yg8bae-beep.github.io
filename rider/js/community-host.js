


 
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
   
  const m = s.match(/^(?:cafe\.naver\.com\/|cafe\.daum\.net\/)([a-z0-9_]+)/);
  if (m) return m[0].replace(/\/+$/, "");
  return s;
}
export function isValidCafeUrl(u) {
  const n = normalizeCafeUrl(u);
  return /^(cafe\.naver\.com|cafe\.daum\.net)\/[a-z0-9_]{3,30}$/.test(n) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/.test(n);
}
export function cleanNick(v) { return String(v || "").trim().replace(/^@+/, "").replace(/\s+/g, "").slice(0, 24).toLowerCase(); }

 
export function validateRequestForm({ cafeUrl, adminNick, cafeName, consent }) {
  const errs = [];
  if (!isValidCafeUrl(cafeUrl)) errs.push({ field: "cafeUrl", msg: "카페 주소(cafe.naver.com/… 또는 cafe.daum.net/…)를 정확히 적어 주세요" });
  if (cleanNick(adminNick).length < 2) errs.push({ field: "adminNick", msg: "카페 관리자 닉네임을 적어 주세요" });
  if (String(cafeName || "").trim().length < 2) errs.push({ field: "cafeName", msg: "카페 이름을 적어 주세요" });
  if (!consent) errs.push({ field: "consent", msg: "카페 이름·뱃지 표시와 초대 코드 발급에 동의해 주세요" });
  return { ok: errs.length === 0, errs };
}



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
    return out;  
  }
  if (out.matched < 2) {
    out.reasons.push("signals_lt_2");
    return out;
  }
   
  if (s.cafeMemberCount != null && +s.cafeMemberCount < 10) out.warnings.push("small_cafe");
  if (s.cafeAgeDays != null && +s.cafeAgeDays < 7) out.warnings.push("new_cafe");
  if (!nickOk) out.warnings.push("nick_mismatch");
  if (s.noticeHasCode && !s.noticeHasNick) out.warnings.push("notice_code_without_nick");
  if (s.noticeHasCode && s.noticeHasNick) out.signals.notice = true;

  if (out.warnings.length) { out.result = "hold"; out.reasons.push("manual_review"); return out; }
  out.result = "approved";
  return out;
}

 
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

 
export const LS_HOST_VERIFY = "rider_host_verify_v1";
export function loadVerifyState(store) { try { return JSON.parse(store.getItem(LS_HOST_VERIFY) || "null"); } catch (e) { return null; } }
export function saveVerifyState(store, st) { try { store.setItem(LS_HOST_VERIFY, JSON.stringify(st)); } catch (e) {} return st; }
