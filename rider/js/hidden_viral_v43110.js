/* ═══════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.110 — ??? 비밀(히든) 칭호 · 초대 한정판 테마 · 자랑 인증샷 카드
 *  · 독립 모듈: titlebook.js 는 HTML 헬퍼 4개만 import (최소 훅)
 *  · 히든 칭호: 달성 전 이름·조건·정확한 수치 완전 비공개(??? + 실루엣 + 자물쇠 + 티저)
 *               달성 순간에만 깜짝 해금 모달 + 도감 정식 노출 (localStorage 영구 기록)
 *  · 초대 한정판: 3/10/30/100/1,000명 — RPM 구매 불가 · 서버 연동 전 로컬 실적 + 안전 가드
 *  · 자랑 카드: 브라우저 Canvas 2D → 720×960 PNG (저장/공유) · Google Play 공식 링크만
 * ═══════════════════════════════════════════════════════════════════════════ */
import { esc, fmtInt, toast } from "./util.js";

export const HV_PLAY_URL = "https://play.google.com/store/apps/details?id=com.maximummobility.rider";
export const HV_REF_BADGE = "초대 실적 해금 전용 · RPM 구매 불가";

const HV_LS = {
  unlocked: "hv_secret_unlocked_v1",
  seen: "hv_secret_seen_v1",
  refCount: "hv_referral_count_v1",
  equipTier: "hv_tier_equipped_v1",
};

function hvLsGet(k, fb = "") { try { const v = localStorage.getItem(k); return v == null ? fb : v; } catch (e) { return fb; } }
function hvLsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function hvLsArr(k) { try { const v = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch (e) { return []; } }
function hvClampCount(n) { const v = Number(n); if (!Number.isFinite(v)) return 0; return Math.max(0, Math.min(1000000, Math.floor(v))); }

/* ── 경제 카운터 어댑터 (economy.js 공개 API만 사용) ── */
function hvHonorValue(kind) {
  try {
    const E = window.ECON;
    if (E && E.v43108 && typeof E.v43108.honorValue === "function") {
      const v = Number(E.v43108.honorValue(kind));
      if (Number.isFinite(v)) return Math.max(0, Math.floor(v));
    }
  } catch (e) {}
  return 0;
}
function hvState() { try { return (window.ECON && window.ECON.getState && window.ECON.getState()) || {}; } catch (e) { return {}; } }
function hvTimeHist() { const st = hvState(); return Array.isArray(st.timeHist) ? st.timeHist : []; }
function hvHelperTotal() {
  const kinds = ["hazardReports", "restroomAdds", "restVerifies", "fuelReports", "centerReviews", "bikeReviews", "invites"];
  let n = 0;
  for (const k of kinds) n += hvHonorValue(k);
  return n;
}

/* ── ??? 비밀(히든)·신급 칭호 7종 ─────────────────────────────────────────
 *  name·cond 은 달성 전 UI/속성 어디에도 렌더하지 않는다. (teaser 만 노출)
 *  id 는 불투명(s1~s7) — 잠금 카드의 data 속성에도 실제 이름·수치를 넣지 않는다. */
export const HV_SECRETS = [
  {
    id: "s1", name: "365 · 1년 개근", rarity: "신급",
    cond: "누적 출석 365일 달성",
    teaser: "폭우와 심야의 길을 끝까지 버틴 자",
    test: () => hvHonorValue("attendance") >= 365,
  },
  {
    id: "s2", name: "777 · 럭키 세븐", rarity: "신급",
    cond: "누적 배달 완료 777건 달성",
    teaser: "행운의 숫자가 세 번 겹치는 날, 잭팟이 터진다",
    test: () => hvHonorValue("deliveries") >= 777,
  },
  {
    id: "s3", name: "1,004 · 도움 천사", rarity: "신급",
    cond: "안전 제보·화장실·주유·정비 후기·초대 등 도움 기록 합계 1,004회",
    teaser: "수많은 손길과 제보가 모일 때 천사가 강림한다",
    test: () => hvHelperTotal() >= 1004,
  },
  {
    id: "s4", name: "8,282 · 빨리빨리", rarity: "신급",
    cond: "누적 운행 완료 8,282건 달성",
    teaser: "이 땅의 라이딩을 상징하는 속도의 기록",
    test: () => hvHonorValue("deliveries") >= 8282,
  },
  {
    id: "s5", name: "40,075km · 지구 한 바퀴", rarity: "최종 신급",
    cond: "총 운행 거리 40,075 km 달성",
    teaser: "전설의 기록이 새겨질 때 나타난다",
    test: () => hvHonorValue("totalAllKm") >= 40075,
  },
  {
    id: "s6", name: "04:00 · 새벽 불침번", rarity: "신급",
    cond: "새벽 04시대(04:00~04:59) 운행 기록",
    teaser: "모두가 잠든 어둠 속, 길을 지켜본 자",
    test: () => Number((hvTimeHist() || [])[4] || 0) >= 1,
  },
  {
    id: "s7", name: "23:59 · 마지막 콜", rarity: "신급",
    cond: "밤 23시대(23:00~23:59) 운행 기록",
    teaser: "하루의 마지막 신호음이 울리는 순간",
    test: () => Number((hvTimeHist() || [])[23] || 0) >= 1,
  },
];
const HV_SECRET_MAP = Object.fromEntries(HV_SECRETS.map((d) => [d.id, d]));

/* ── 초대 전용 한정판 테마 시리즈 5단계 (RPM 구매 불가) ── */
export const HV_REF_TIERS = [
  { id: "hvref3", need: 3, needLabel: "3명", title: "길의 동반자", theme: "실버 리퍼럴 네임카드", cls: "hv-tier-silver", preview: "silver" },
  { id: "hvref10", need: 10, needLabel: "10명", title: "동네 추천왕", theme: "네온 시안 말풍선 · 지도 핀", cls: "hv-tier-cyan", preview: "cyan" },
  { id: "hvref30", need: 30, needLabel: "30명", title: "전국 추천왕", theme: "골드 크라운 프레임", cls: "hv-tier-gold", preview: "gold" },
  { id: "hvref100", need: 100, needLabel: "100명+", title: "레전드 앰배서더", theme: "로열 골드 바닥 불꽃 + 풀세트", cls: "hv-tier-royal", preview: "royal" },
  { id: "hvref1000", need: 1000, needLabel: "1,000명+", title: "맥시멈 전설", theme: "신화 엠블럼", cls: "hv-tier-myth", preview: "myth" },
];

const HV_TIER_PALETTE = {
  default: { a: "#FFC53D", b: "#FFD166", c: "#8B5CF6", label: "MAXIMUM 골드" },
  hvref3: { a: "#C9D1DC", b: "#F1F5F9", c: "#8B95A7", label: "실버 리퍼럴" },
  hvref10: { a: "#22E0FF", b: "#7DF9FF", c: "#0EA5E9", label: "네온 시안" },
  hvref30: { a: "#FFD166", b: "#FFF3B0", c: "#F5B82E", label: "골드 크라운" },
  hvref100: { a: "#FFB020", b: "#FFD166", c: "#FF7A18", label: "로열 골드" },
  hvref1000: { a: "#D8B4FE", b: "#FFD166", c: "#8B5CF6", label: "신화 엠블럼" },
};

/* ── 초대 실적: 서버 연동 전 로컬 표시 + 안전 가드 ── */
export function hvReferralCount() {
  let n = 0;
  try {
    const local = hvClampCount(hvLsGet(HV_LS.refCount, "0"));
    if (local > n) n = local;
    const legacy = hvClampCount(hvLsGet("rider_invite_reward_count_v1", "0"));
    if (legacy > n) n = legacy;
    const st = hvState();
    const led = Array.isArray(st.ledger) ? st.ledger : [];
    let c = 0;
    for (const r of led) {
      if (!r) continue;
      if (r.kind === "referral_reward") c += 1;
      else if (r.kind === "referral_bonus" && String(r.memo || "").includes("추천인")) c += 1;
    }
    if (c > n) n = c;
    const S = window.__rider && window.__rider.state;
    if (S) {
      const srv = S.referralCount != null ? S.referralCount : (S.referral && S.referral.count);
      if (srv != null) { const v = hvClampCount(srv); if (v > n) n = v; }
    }
  } catch (e) {}
  return hvClampCount(n);
}

function hvUnlockedSet() { return new Set(hvLsArr(HV_LS.unlocked)); }
function hvEquippedTierId() { const id = hvLsGet(HV_LS.equipTier, ""); const t = HV_REF_TIERS.find((x) => x.id === id); return t && hvReferralCount() >= t.need ? id : ""; }

/* ── HTML 헬퍼 (titlebook.js 가 import 하는 최소 훅) ───────────────────── */
function hvLockSvg() {
  return '<svg class="hv-lock-svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none"/></svg>';
}

export function hvHeroTeaserHTML() {
  return `<div class="hv-hero-teaser" data-hv-teaser="1"><span class="hv-ht-ic" aria-hidden="true">${hvLockSvg()}</span><span>비밀 칭호 <b>?종 존재</b></span></div>`;
}

export function hvShareRowHTML(isMe) {
  if (!isMe) return "";
  return `<div class="hv-share-row"><button class="hv-share-btn" type="button" data-hv-share="1" aria-label="자랑 인증샷 카드 만들기 — 1탭 PNG 생성"><span class="hv-share-ic" aria-hidden="true">✦</span><span>자랑 인증샷 카드 만들기</span><em>1탭 PNG</em></button></div>`;
}

function hvSecretCardHTML(d, unlocked, isMe) {
  if (unlocked && isMe) {
    return `<button class="hv-scard on" type="button" role="listitem" data-hv-secret="${esc(d.id)}" data-hv-unlocked="1" aria-label="${esc(d.name)} — 해금 · ${esc(d.cond)}">
      <span class="hv-sil on" aria-hidden="true"><i>✦</i></span>
      <span class="hv-sbody">
        <span class="hv-sname">${esc(d.name)}</span>
        <span class="hv-scond">${esc(d.cond)}</span>
        <span class="hv-steaser">${esc(d.teaser)}</span>
        <span class="hv-smeta"><em class="hv-rar-secret on">${esc(d.rarity)}</em><span class="hv-slock on">해금 완료</span></span>
      </span>
    </button>`;
  }
  /* 달성 전 — 이름·조건·정확한 수치·id 외 어떤 실제 정보도 DOM 에 넣지 않는다 */
  return `<button class="hv-scard locked" type="button" role="listitem" data-hv-secret="${esc(d.id)}" data-hv-locked="1" aria-label="비밀 칭호 — 잠김">
    <span class="hv-sil" aria-hidden="true">${hvLockSvg()}</span>
    <span class="hv-sbody">
      <span class="hv-sname">???</span>
      <span class="hv-steaser">${esc(d.teaser)}</span>
      <span class="hv-smeta"><em class="hv-rar-secret">비밀 · 신급</em><span class="hv-slock">잠김</span></span>
    </span>
  </button>`;
}

export function hvSecretSectionHTML(opts) {
  const O = opts || {};
  const isMe = !!O.isMe;
  const got = isMe ? hvUnlockedSet() : new Set();
  const cards = HV_SECRETS.map((d) => hvSecretCardHTML(d, got.has(d.id), isMe)).join("");
  return `<section class="hv-secret-sec" data-hv-secret-sec="1" data-hv-isme="${isMe ? "1" : "0"}" aria-label="??? 비밀 칭호">
    <div class="hv-sec-head"><b><span class="hv-q">???</span> 비밀 칭호</b><span>달성하는 순간 정체가 공개된다</span></div>
    <div class="hv-secret-list" role="list">${cards}</div>
  </section>`;
}

function hvTierPreviewHTML(t) {
  if (t.preview === "silver") return `<span class="hv-pv hv-pv-namecard"><i></i><b>길의 동반자</b></span>`;
  if (t.preview === "cyan") return `<span class="hv-pv hv-pv-cyan"><i class="hv-pv-bubble">동네</i><i class="hv-pv-pin"></i></span>`;
  if (t.preview === "gold") return `<span class="hv-pv hv-pv-gold"><i class="hv-pv-frame"></i><b>♛</b></span>`;
  if (t.preview === "royal") return `<span class="hv-pv hv-pv-royal"><i class="hv-pv-flame"></i><i class="hv-pv-rider">🏍</i></span>`;
  return `<span class="hv-pv hv-pv-myth"><i class="hv-pv-shield"></i><b>✦</b></span>`;
}

export function hvInviteSectionHTML(opts) {
  const O = opts || {};
  if (!O.isMe) return "";
  const compact = !!O.compact;
  const count = hvReferralCount();
  const equipped = hvEquippedTierId();
  const cards = HV_REF_TIERS.map((t) => {
    const on = count >= t.need;
    const pct = Math.max(0, Math.min(100, Math.round((Math.min(count, t.need) / t.need) * 100)));
    const eq = equipped === t.id;
    return `<div class="hv-rcard ${t.cls}${on ? " on" : " locked"}" data-hv-tier="${esc(t.id)}" data-hv-need="${t.need}" role="listitem">
      <div class="hv-rprev" aria-hidden="true">${hvTierPreviewHTML(t)}</div>
      <div class="hv-rbody">
        <div class="hv-rtop"><b class="hv-rname">[${esc(t.title)}]</b><span class="hv-rneed">${esc(t.needLabel)}</span></div>
        <div class="hv-rtheme">${esc(t.theme)}</div>
        <div class="hv-rprog"><span class="hv-rbar" aria-hidden="true"><i style="width:${pct}%"></i></span><em>${fmtInt(Math.min(count, t.need))} / ${fmtInt(t.need)}명</em></div>
        <div class="hv-rmeta"><span class="hv-rbadge">${HV_REF_BADGE}</span><span class="hv-rstate">${on ? "해금 완료" : `${fmtInt(t.need - count)}명 더 초대하면 해금`}</span></div>
        ${on ? `<button class="hv-equip-btn${eq ? " on" : ""}" type="button" data-hv-equip-tier="${esc(t.id)}" aria-pressed="${eq ? "true" : "false"}">${eq ? "✓ 적용 중 · 해제" : "자랑 카드에 적용"}</button>` : `<span class="hv-rlockline">${hvLockSvg()} ${esc(t.needLabel)} 달성 시 자물쇠 해제 · RPM 구매 불가</span>`}
      </div>
    </div>`;
  }).join("");
  return `<section class="hv-invite-sec${compact ? " compact" : ""}" data-hv-invite-sec="1" data-hv-isme="1" aria-label="초대 한정판 테마 시리즈">
    <div class="hv-inv-head"><b>초대 한정판 테마</b><span>친구를 초대할수록 열리는 전용 시리즈</span></div>
    <div class="hv-inv-badge">${HV_REF_BADGE}</div>
    <div class="hv-inv-count"><span>내 초대 실적 <b>${fmtInt(count)}명</b></span><small>로컬 기준 · 서버 연동 전 안전 가드</small><button class="hv-share-btn hv-share-btn-sm" type="button" data-hv-share="1">자랑 카드</button></div>
    <div class="hv-inv-list" role="list">${cards}</div>
  </section>`;
}

/* ── 상태 저장/새로고침 ── */
function hvRefreshDom() {
  try {
    const secs = Array.from(document.querySelectorAll("[data-hv-secret-sec]"));
    for (const el of secs) {
      const isMe = el.getAttribute("data-hv-isme") === "1";
      el.outerHTML = hvSecretSectionHTML({ isMe });
    }
    const invs = Array.from(document.querySelectorAll("[data-hv-invite-sec]"));
    for (const el of invs) {
      const isMe = el.getAttribute("data-hv-isme") === "1";
      el.outerHTML = hvInviteSectionHTML({ isMe, compact: el.classList.contains("compact") });
    }
  } catch (e) {}
}

/* ── 달성 순간 해금 모달 ── */
let hvUnlockQueue = [];
let hvUnlockOpen = false;
let hvUnlockCurrent = "";

function hvShowNextUnlock() {
  if (hvUnlockOpen) return;
  const id = hvUnlockQueue.shift();
  if (!id) return;
  const d = HV_SECRET_MAP[id];
  if (!d) { hvShowNextUnlock(); return; }
  hvUnlockOpen = true;
  hvUnlockCurrent = id;
  const bd = document.createElement("div");
  bd.className = "hv-unlock-bd";
  bd.id = "hv-unlock-bd";
  bd.setAttribute("role", "dialog");
  bd.setAttribute("aria-modal", "true");
  bd.setAttribute("aria-label", "비밀 칭호 해금");
  bd.innerHTML = `<div class="hv-unlock-card" id="hv-unlock-card">
    <div class="hv-unlock-rays" aria-hidden="true"></div>
    <div class="hv-unlock-k">SECRET TITLE UNLOCKED</div>
    <div class="hv-unlock-emblem" aria-hidden="true"><span>✦</span></div>
    <div class="hv-unlock-t">비밀 칭호 해금!</div>
    <div class="hv-unlock-name">${esc(d.name)}</div>
    <div class="hv-unlock-cond">${esc(d.cond)}</div>
    <div class="hv-unlock-teaser">“${esc(d.teaser)}”</div>
    <div class="hv-unlock-note">칭호 북 도감에 정식 등록됐어요</div>
    <div class="hv-unlock-btns">
      <button class="hv-mbtn primary" type="button" data-hv-unlock-book="1">칭호 북에서 보기</button>
      <button class="hv-mbtn ghost" type="button" data-hv-unlock-close="1">확인</button>
    </div>
  </div>`;
  document.body.appendChild(bd);
  requestAnimationFrame(() => { try { bd.classList.add("show"); } catch (e) {} });
}

function hvMarkSeen(id) {
  if (!id) return;
  try {
    const seen = new Set(hvLsArr(HV_LS.seen));
    seen.add(id);
    hvLsSet(HV_LS.seen, JSON.stringify(Array.from(seen)));
  } catch (e) {}
}

function hvCloseUnlock(goBook) {
  const bd = document.getElementById("hv-unlock-bd");
  if (bd) bd.remove();
  hvMarkSeen(hvUnlockCurrent);
  hvUnlockOpen = false;
  hvUnlockCurrent = "";
  if (goBook) {
    setTimeout(() => {
      try {
        const openBook = document.getElementById("tb-host");
        if (openBook) { hvRefreshDom(); return; }
        if (window.ECON && window.ECON.openTitleBook) window.ECON.openTitleBook("title");
      } catch (e) {}
    }, 80);
    return;
  }
  if (hvUnlockQueue.length) setTimeout(hvShowNextUnlock, 130);
}

/* 히든 해금 판정 */
function hvCheck(opts) {
  const O = opts || {};
  const celebrate = O.celebrate !== false;
  const unlocked = hvUnlockedSet();
  const seen = new Set(hvLsArr(HV_LS.seen));
  const newly = [];
  for (const d of HV_SECRETS) {
    let pass = false;
    try { pass = !!d.test(); } catch (e) { pass = false; }
    if (pass && !unlocked.has(d.id)) { unlocked.add(d.id); newly.push(d.id); }
  }
  if (newly.length) {
    hvLsSet(HV_LS.unlocked, JSON.stringify(Array.from(unlocked)));
    hvRefreshDom();
  }
  if (celebrate) {
    const pending = Array.from(unlocked).filter((id) => !seen.has(id) && id !== hvUnlockCurrent && !hvUnlockQueue.includes(id));
    for (const id of pending) hvUnlockQueue.push(id);
    if (hvUnlockQueue.length && !hvUnlockOpen) hvShowNextUnlock();
  }
  return { newly: newly.map((id) => ({ id, name: HV_SECRET_MAP[id].name, cond: HV_SECRET_MAP[id].cond })), unlocked: Array.from(unlocked) };
}

/* ── 1탭 자랑 인증샷 카드 (Canvas 2D PNG) ─────────────────────────────── */
let hvCardBlob = null;
let hvCardMeta = null;
let hvShareOpen = false;

function hvProfileInfo() {
  const st = hvState();
  let S = null; try { S = window.__rider && window.__rider.state; } catch (e) {}
  const profile = (S && S.profile) || {};
  const name = String(profile.name || "라이더").trim() || "라이더";
  let code = "rider";
  try {
    const uid = (S && S.riderAuth && S.riderAuth.uid) || "";
    const raw = uid || profile.id || "rider";
    code = String(raw).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24) || "rider";
  } catch (e) {}
  const eq = st.equippedNames || {};
  return {
    st, profile, name, code, eq,
    title: String(eq.title || "신입 라이더"),
    level: Math.max(1, Math.floor(Number(st.level) || 1)),
    levelTitle: String(st.levelTitle || ""),
    timeTitle: String(st.timeTitle || ""),
    figId: String((st.equipped && st.equipped.figurine) || "fig_01_m_pulse_white"),
    referralRpm: Number((st.rewards && st.rewards.referralRpm) || 600),
  };
}

function hvRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hvEllipsis(ctx, text, maxW) {
  let s = String(text == null ? "" : text);
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1);
  return s + "…";
}

function hvHexA(hex, a) {
  const h = String(hex || "#FFC53D").replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const r = parseInt(n.slice(0, 2), 16) || 255, g = parseInt(n.slice(2, 4), 16) || 197, b = parseInt(n.slice(4, 6), 16) || 61;
  return `rgba(${r},${g},${b},${a})`;
}

function hvLoadImage(urls) {
  return new Promise((resolve) => {
    let i = 0;
    const next = () => {
      if (i >= urls.length) { resolve(null); return; }
      const im = new Image();
      im.decoding = "async";
      im.onload = () => { if (im.naturalWidth > 0) resolve(im); else { i += 1; next(); } };
      im.onerror = () => { i += 1; next(); };
      im.src = urls[i];
    };
    next();
  });
}

async function hvBuildCard() {
  const meta = hvProfileInfo();
  const eqTier = hvEquippedTierId();
  const pal = HV_TIER_PALETTE[eqTier] || HV_TIER_PALETTE.default;
  const W = 720, H = 960;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H; canvas.id = "hv-card-canvas"; canvas.dataset.ready = "0";
  const ctx = canvas.getContext("2d");
  const FONT = "'Noto Sans CJK KR','Noto Sans KR','Apple SD Gothic Neo',sans-serif";
  const texts = [];

  // 배경
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0A0C12"); bg.addColorStop(0.48, "#17122B"); bg.addColorStop(1, "#06070B");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.5, 310, 20, W * 0.5, 310, 430);
  glow.addColorStop(0, hvHexA(pal.a, 0.30)); glow.addColorStop(0.55, hvHexA(pal.c, 0.12)); glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  const glow2 = ctx.createRadialGradient(90, 880, 10, 90, 880, 300);
  glow2.addColorStop(0, "rgba(139,92,246,.20)"); glow2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow2; ctx.fillRect(0, 0, W, H);
  // 장식 점 그리드
  ctx.fillStyle = "rgba(255,255,255,.05)";
  for (let y = 40; y < H; y += 34) for (let x = 40; x < W; x += 34) { ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill(); }

  // 외곽 프레임
  const fg = ctx.createLinearGradient(0, 0, W, H);
  fg.addColorStop(0, pal.a); fg.addColorStop(0.5, pal.b); fg.addColorStop(1, pal.c);
  ctx.lineWidth = 4; ctx.strokeStyle = fg;
  hvRoundRect(ctx, 20, 20, W - 40, H - 40, 38); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.15)";
  hvRoundRect(ctx, 29, 29, W - 58, H - 58, 31); ctx.stroke();

  // 상단 워터마크
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.font = `900 38px ${FONT}`;
  const wg = ctx.createLinearGradient(180, 0, 540, 0);
  wg.addColorStop(0, "#FFC53D"); wg.addColorStop(0.5, "#FFF3B0"); wg.addColorStop(1, "#FFC53D");
  ctx.fillStyle = wg; ctx.fillText("MAXIMUM RIDER", W / 2, 88); texts.push("MAXIMUM RIDER");
  ctx.font = `700 17px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.62)";
  ctx.fillText("전국 배달 · 취미 라이더 슈퍼앱", W / 2, 116); texts.push("전국 배달 · 취미 라이더 슈퍼앱");

  // 피규어 패널 + 내부 포트레이트 창 (피규어 배경색과 창 배경을 맞춰 이음매 없이)
  const px = 52, py = 140, pw = W - 104, ph = 400;
  const pg = ctx.createLinearGradient(0, py, 0, py + ph);
  pg.addColorStop(0, hvHexA(pal.a, 0.16)); pg.addColorStop(0.55, "rgba(18,16,36,.72)"); pg.addColorStop(1, "rgba(8,9,14,.92)");
  ctx.fillStyle = pg; hvRoundRect(ctx, px, py, pw, ph, 28); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = hvHexA(pal.a, 0.55); hvRoundRect(ctx, px, py, pw, ph, 28); ctx.stroke();

  const ix = px + 16, iy = py + 22, iw = pw - 32, ih = ph - 44;
  ctx.save(); hvRoundRect(ctx, ix, iy, iw, ih, 22); ctx.clip();
  ctx.fillStyle = "#0B0F12"; ctx.fillRect(ix, iy, iw, ih);
  // 바닥 불꽃 글로우 (창 안)
  const floor = ctx.createRadialGradient(W / 2, iy + ih - 28, 8, W / 2, iy + ih - 28, 180);
  floor.addColorStop(0, hvHexA(pal.a, 0.42)); floor.addColorStop(0.55, hvHexA(pal.c, 0.16)); floor.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save(); ctx.translate(W / 2, iy + ih - 28); ctx.scale(1, 0.30); ctx.translate(-W / 2, -(iy + ih - 28));
  ctx.fillStyle = floor; ctx.beginPath(); ctx.arc(W / 2, iy + ih - 28, 180, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  // 장착 맥시미 이미지 (같은 어두운 배경 안에 contain 배치 → 사각 이음매 없음)
  const imgs = [
    `assets/figurines/items/${meta.figId}.webp`,
    `assets/figurines/thumbs/${meta.figId}.webp`,
  ];
  const fig = await hvLoadImage(imgs);
  let figDrawn = false;
  if (fig) {
    const sc = Math.min(iw / fig.naturalWidth, ih / fig.naturalHeight);
    const dw = fig.naturalWidth * sc, dh = fig.naturalHeight * sc;
    ctx.drawImage(fig, W / 2 - dw / 2, iy + (ih - dh) / 2, dw, dh);
    figDrawn = true;
  }
  if (!figDrawn) {
    ctx.fillStyle = hvHexA(pal.a, 0.22); ctx.beginPath(); ctx.arc(W / 2, py + 185, 88, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.a; ctx.lineWidth = 6; ctx.stroke();
    ctx.font = `900 80px ${FONT}`; ctx.fillStyle = pal.b; ctx.textAlign = "center"; ctx.fillText("R", W / 2, py + 212);
  }
  ctx.restore();
  ctx.lineWidth = 1.5; ctx.strokeStyle = hvHexA(pal.a, 0.34); hvRoundRect(ctx, ix, iy, iw, ih, 22); ctx.stroke();

  // 레벨 필 + 대표 칭호 필 (패널 위)
  const lvTxt = `Lv.${meta.level}${meta.levelTitle ? " · " + meta.levelTitle : ""}`;
  ctx.font = `900 18px ${FONT}`;
  const lvW = Math.min(300, ctx.measureText(lvTxt).width + 30);
  ctx.fillStyle = "rgba(10,12,18,.86)"; hvRoundRect(ctx, px + 14, py + 14, lvW, 36, 18); ctx.fill();
  ctx.strokeStyle = hvHexA(pal.a, 0.65); ctx.lineWidth = 1.5; hvRoundRect(ctx, px + 14, py + 14, lvW, 36, 18); ctx.stroke();
  ctx.fillStyle = "#FFE08A"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText(lvTxt, px + 29, py + 33); texts.push(lvTxt);

  ctx.font = `900 18px ${FONT}`;
  const tTxt = `♛ ${meta.title}`;
  const tW = Math.min(pw - 28, ctx.measureText(tTxt).width + 30);
  ctx.fillStyle = "rgba(10,12,18,.88)"; hvRoundRect(ctx, px + 14, py + ph - 50, tW, 36, 18); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,.75)"; ctx.lineWidth = 1.5; hvRoundRect(ctx, px + 14, py + ph - 50, tW, 36, 18); ctx.stroke();
  ctx.fillStyle = "#FFD166"; ctx.fillText(hvEllipsis(ctx, tTxt, tW - 24), px + 29, py + ph - 31); texts.push(tTxt);

  // 닉네임 · 레벨
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.font = `900 40px ${FONT}`; ctx.fillStyle = "#FFFFFF";
  ctx.fillText(hvEllipsis(ctx, meta.name, W - 140), W / 2, 596); texts.push(meta.name);
  ctx.font = `800 19px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.72)";
  const sub = `Lv.${meta.level} 라이더${meta.timeTitle ? " · " + meta.timeTitle : ""}${eqTier ? " · " + pal.label + " 한정판" : ""}`;
  ctx.fillText(hvEllipsis(ctx, sub, W - 120), W / 2, 628); texts.push(sub);

  // 장착 아이템 칩 (2열)
  const eqs = meta.eq || {};
  const items = [
    ["프레임", eqs.border || "클래식 블랙"],
    ["말풍선", eqs.bubble || "스탠다드 다크"],
    ["배경", eqs.skin || "딥 블랙"],
    ["이펙트", eqs.effectName || "없음"],
  ];
  if (eqs.bikePaintLabel && eqs.bikePaintLabel !== "순정") items.push(["바이크 도색", eqs.bikePaintLabel]);
  if (eqs.badge) items.push(["배지", eqs.badge]);
  const chipGap = 12, chipW = (W - 104 - chipGap) / 2, chipH = 32;
  const startY = 646;
  items.slice(0, 6).forEach((it, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const cx = 52 + col * (chipW + chipGap), cy = startY + row * (chipH + 7);
    ctx.fillStyle = "rgba(255,255,255,.075)"; hvRoundRect(ctx, cx, cy, chipW, chipH, 10); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 1; hvRoundRect(ctx, cx, cy, chipW, chipH, 10); ctx.stroke();
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = `800 13px ${FONT}`; ctx.fillStyle = hvHexA(pal.a, 0.95);
    ctx.fillText(it[0], cx + 12, cy + chipH / 2 + 1);
    ctx.font = `800 14px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.fillText(hvEllipsis(ctx, String(it[1]), chipW - 92), cx + 78, cy + chipH / 2 + 1);
    texts.push(`${it[0]} · ${it[1]}`);
  });

  // 초대 코드 박스 (직링크 금지 — Google Play 공식 링크/안내만)
  const bx = 52, by = 766, bw = W - 104, bh = 88;
  ctx.fillStyle = "rgba(245,184,46,.10)"; hvRoundRect(ctx, bx, by, bw, bh, 18); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,.55)"; ctx.lineWidth = 2; hvRoundRect(ctx, bx, by, bw, bh, 18); ctx.stroke();
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.font = `800 15px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.66)";
  ctx.fillText("내 초대 코드", bx + 20, by + 26); texts.push("내 초대 코드");
  ctx.font = `900 32px ${FONT}`; ctx.fillStyle = "#FFD166";
  ctx.fillText(hvEllipsis(ctx, meta.code, 280), bx + 20, by + 65); texts.push(meta.code);
  ctx.textAlign = "right";
  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.82)";
  ctx.fillText("추천 코드 등록 → 서로", bx + bw - 20, by + 42);
  ctx.fillStyle = "#FFD166"; ctx.font = `900 18px ${FONT}`;
  ctx.fillText(`+${fmtInt(meta.referralRpm)} RPM`, bx + bw - 20, by + 67);
  texts.push(`+${fmtInt(meta.referralRpm)} RPM`);

  // Google Play 공식 안내 (직링크 금지)
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.font = `900 18px ${FONT}`; ctx.fillStyle = "#FFFFFF";
  ctx.fillText("Google Play에서 'MAXIMUM RIDER' 검색", W / 2, 884); texts.push("Google Play에서 'MAXIMUM RIDER' 검색");
  ctx.font = `700 12.5px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.58)";
  ctx.fillText(HV_PLAY_URL, W / 2, 905); texts.push(HV_PLAY_URL);

  // 하단 워터마크 (내부 프레임 안)
  ctx.font = `900 12px ${FONT}`; ctx.fillStyle = "rgba(255,209,102,.66)";
  ctx.fillText("MAXIMUM RIDER · CERTIFIED RIDER CARD", W / 2, 925);

  canvas.dataset.ready = "1";
  const metaOut = {
    width: W, height: H, name: meta.name, code: meta.code, level: meta.level, levelTitle: meta.levelTitle,
    title: meta.title, eqTier: eqTier || "", palette: eqTier || "default", texts,
    hasFigure: figDrawn, playUrl: HV_PLAY_URL,
  };
  return { canvas, meta: metaOut };
}

function hvMetaString(m) { return JSON.stringify(m || {}); }

function hvOpenShare() {
  if (hvShareOpen) { try { const old = document.getElementById("hv-share-bd"); if (old) old.remove(); } catch (e) {} hvShareOpen = false; }
  hvShareOpen = true;
  const bd = document.createElement("div");
  bd.className = "hv-share-bd"; bd.id = "hv-share-bd";
  bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-label", "자랑 인증샷 카드");
  bd.innerHTML = `<div class="hv-share-card" id="hv-share-card">
    <div class="hv-share-head"><b>자랑 인증샷 카드</b><button class="hv-xbtn" type="button" data-hv-share-close="1" aria-label="닫기">✕</button></div>
    <div class="hv-share-prev"><img id="hv-card-img" alt="자랑 인증샷 카드 미리보기"></div>
    <div class="hv-share-meta" id="hv-share-meta">PNG 720×960 생성 중…</div>
    <div class="hv-share-btns">
      <button class="hv-mbtn primary" type="button" data-hv-card-save="1" id="hv-card-save">PNG 저장</button>
      <button class="hv-mbtn ghost" type="button" data-hv-card-share="1" id="hv-card-share">공유</button>
    </div>
    <div class="hv-share-note">초대 코드는 카드 안에만 표시 · Google Play 공식 안내만 포함(직링크 없음)</div>
  </div>`;
  document.body.appendChild(bd);
  requestAnimationFrame(() => { try { bd.classList.add("show"); } catch (e) {} });

  hvCardBlob = null; hvCardMeta = null;
  (async () => {
    try {
      const built = await hvBuildCard();
      const canvas = built.canvas;
      const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
      if (!blob) throw new Error("toBlob failed");
      hvCardBlob = blob;
      hvCardMeta = { ...built.meta, bytes: blob.size };
      try { window.HiddenViral.lastCardMeta = hvCardMeta; } catch (e) {}
      const box = document.getElementById("hv-share-bd");
      if (!box) return;
      canvas.style.display = "none";
      const prevBox = box.querySelector(".hv-share-prev");
      if (prevBox) prevBox.appendChild(canvas);
      const img = document.getElementById("hv-card-img");
      if (img) img.src = URL.createObjectURL(blob);
      const m = document.getElementById("hv-share-meta");
      if (m) m.textContent = `PNG 720×960 · ${Math.max(1, Math.round(blob.size / 1024))}KB · 1탭 저장/공유 가능`;
    } catch (err) {
      const m = document.getElementById("hv-share-meta");
      if (m) m.textContent = "카드 생성에 실패했어요 — 다시 시도해 주세요";
    }
  })();
}

function hvCloseShare() {
  const bd = document.getElementById("hv-share-bd");
  if (bd) bd.remove();
  hvShareOpen = false;
}

function hvSaveCard() {
  if (!hvCardBlob) { try { toast("카드 생성 중이에요 잠시만요", "ok"); } catch (e) {} return; }
  const url = URL.createObjectURL(hvCardBlob);
  const a = document.createElement("a");
  a.href = url; a.download = "maximum-rider-sajang-card.png"; a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (e) {} }, 1500);
  try { toast("자랑 카드 PNG를 저장했어요", "ok"); } catch (e) {}
}

async function hvShareCard() {
  if (!hvCardBlob) { try { toast("카드 생성 중이에요 잠시만요", "ok"); } catch (e) {} return; }
  const meta = hvCardMeta || {};
  const text = `[MAXIMUM RIDER] ${meta.name || "라이더"}님의 자랑 카드\n내 초대 코드: ${meta.code || ""}\nGoogle Play에서 'MAXIMUM RIDER' 검색\n${HV_PLAY_URL}`;
  try {
    const file = new File([hvCardBlob], "maximum-rider-sajang-card.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "MAXIMUM RIDER 자랑 카드", text });
      return;
    }
    if (navigator.share) { await navigator.share({ title: "MAXIMUM RIDER 자랑 카드", text }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); } catch (e) {}
  try { toast("초대 코드와 안내 문구를 복사했어요", "ok"); } catch (e) {}
}

/* ── 샵 내 초대 한정판 섹션 주입 (economy.js 무수정 · MutationObserver) ── */
let hvShopTimer = null;
function hvEnsureShopInjection() {
  try {
    const host = document.getElementById("econ-shop-host");
    if (!host) return;
    const deco = host.querySelector("#fs-deco");
    if (!deco) return;
    if (deco.querySelector("#hv-shop-root")) return;
    const wrap = document.createElement("div");
    wrap.id = "hv-shop-root";
    wrap.className = "hv-shop-root";
    wrap.dataset.hvShop = "1";
    wrap.innerHTML = hvInviteSectionHTML({ isMe: true, compact: true });
    const anchor = deco.querySelector("#es-type-chips") || deco.querySelector(".fx-attend-row") || deco.querySelector(".fs-maintabs");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
    else deco.appendChild(wrap);
  } catch (e) {}
}

let hvObserved = false;
function hvObserve() {
  if (hvObserved) return;
  hvObserved = true;
  try {
    const obs = new MutationObserver(() => {
      if (hvShopTimer) return;
      hvShopTimer = setTimeout(() => { hvShopTimer = null; hvEnsureShopInjection(); }, 55);
    });
    obs.observe(document.body || document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
}

/* ── 전역 클릭 위임 (titlebook.js·economy.js 핸들러와 충돌 없음) ── */
function hvBindClicks() {
  if (window.__hvBound) return;
  window.__hvBound = true;
  document.addEventListener("click", (ev) => {
    const t = ev.target && ev.target.closest
      ? ev.target.closest("[data-hv-secret],[data-hv-share],[data-hv-equip-tier],[data-hv-unlock-close],[data-hv-unlock-book],[data-hv-share-close],[data-hv-card-save],[data-hv-card-share]")
      : null;
    if (!t) return;
    try {
      if (t.hasAttribute("data-hv-unlock-close")) { hvCloseUnlock(false); return; }
      if (t.hasAttribute("data-hv-unlock-book")) { hvCloseUnlock(true); return; }
      if (t.hasAttribute("data-hv-share-close")) { hvCloseShare(); return; }
      if (t.hasAttribute("data-hv-card-save")) { hvSaveCard(); return; }
      if (t.hasAttribute("data-hv-card-share")) { hvShareCard(); return; }
      if (t.hasAttribute("data-hv-share")) { hvOpenShare(); return; }
      if (t.hasAttribute("data-hv-secret")) {
        const id = t.getAttribute("data-hv-secret");
        const d = HV_SECRET_MAP[id];
        if (!d) return;
        if (t.getAttribute("data-hv-unlocked") === "1") toast(`${d.name} — ${d.cond}`, "ok");
        else toast("??? 아직 잠긴 비밀 칭호예요 — 조건은 달성하는 순간 공개돼요", "ok");
        return;
      }
      if (t.hasAttribute("data-hv-equip-tier")) {
        const id = t.getAttribute("data-hv-equip-tier");
        const tier = HV_REF_TIERS.find((x) => x.id === id);
        if (!tier) return;
        const cnt = hvReferralCount();
        if (cnt < tier.need) { toast(`아직 잠긴 초대 테마예요 — ${tier.needLabel} 초대 시 해금 · ${HV_REF_BADGE}`, "ok"); return; }
        const cur = hvEquippedTierId();
        const next = cur === id ? "" : id;
        hvLsSet(HV_LS.equipTier, next);
        hvRefreshDom();
        toast(next ? `자랑 카드 테마 적용 — [${tier.title}]` : "자랑 카드 테마를 해제했어요", "ok");
        return;
      }
    } catch (e) {}
  });
}

function hvInit() {
  hvBindClicks();
  hvObserve();
  hvEnsureShopInjection();
  setTimeout(() => { try { hvCheck({ celebrate: true }); } catch (e) {} }, 1300);
  setInterval(() => { try { hvCheck({ celebrate: true }); } catch (e) {} }, 5000);
  try {
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { try { hvCheck({ celebrate: true }); } catch (e) {} } });
  } catch (e) {}
}

try {
  window.HiddenViral = {
    ready: true,
    version: "v4.3.110",
    checkNow: (opts) => hvCheck(opts || {}),
    refresh: () => { hvCheck({ celebrate: false }); hvRefreshDom(); hvEnsureShopInjection(); },
    referralCount: () => hvReferralCount(),
    setReferralCount: (n) => { const v = hvClampCount(n); hvLsSet(HV_LS.refCount, String(v)); hvRefreshDom(); return v; },
    unlockIds: () => Array.from(hvUnlockedSet()),
    secretState: () => { const s = hvUnlockedSet(); return HV_SECRETS.map((d) => ({ id: d.id, unlocked: s.has(d.id) })); },
    lastCardMeta: null,
    openShare: () => hvOpenShare(),
    closeShare: () => hvCloseShare(),
    PLAY_URL: HV_PLAY_URL,
    REF_BADGE: HV_REF_BADGE,
  };
} catch (e) {}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hvInit);
  else hvInit();
}
