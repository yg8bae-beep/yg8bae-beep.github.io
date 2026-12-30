/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.114 — 📷 인증 크루방 사진(24시간 자동 삭제) 드롭인
 *
 *  위치(통합 시): work/pages-repo/rider/js/crew_photo_v43114.js (index.html module 1줄)
 *  · 원본 rider/ 파일은 읽기만 — 이 파일은 독립 드롭인이다(app.js 내부 클로저 미수정).
 *  · 원칙 (#73678 · #41):
 *      - 지역 공용 채팅방 = 계속 100% 글 전용. 사진 버튼 0개 (3중 차단).
 *      - 인증 크루방(초대 코드·인증번호로 들어온 group 방)에서만:
 *          입력창 옆 44×44 사진 첨부 버튼
 *          → 캔버스 리사이즈 + WebP 압축 (≤100KB · 긴 변 ≤1080px · EXIF/GPS 자동 제거)
 *          → 전송 확인 미리보기 시트
 *          → 메시지 안 `24h 자동 삭제 · 잔여 시간` 배지 + 1탭 [저장]
 *      - 서버 저장은 Cloudflare Worker + R2(24h TTL) — worker_patch/crew_photo.js 참조.
 *  · Node 테스트용 순수 함수는 named export 로도 제공한다(DOM 없으면 부트하지 않음).
 * ═══════════════════════════════════════════════════════════════════════════════ */

export const CP24_VERSION = "4.3.114";

export const CP24_LIMITS = Object.freeze({
  maxBytes: 100 * 1024,        /* 100KB 이하 WebP */
  maxDim: 1080,                /* 긴 변 ≤ 1080px */
  minDim: 160,
  ttlMs: 24 * 60 * 60 * 1000,  /* 24시간 후 자동 삭제 */
  ttlHours: 24,
  qualityStart: 0.82,
  qualityMin: 0.36,
  qualityStep: 0.08,
  shrinkStep: 0.82,
  maxAttempts: 16,
  sourceMaxBytes: 30 * 1024 * 1024,
  syncEveryMs: 8000,           /* 크루방 사진함 폴링 간격 */
  expireCheckMs: 5000,
  remainTickMs: 1000,
});

/* ─────────────────────────── 순수 함수(테스트 가능) ─────────────────────────── */

export function hasWebpMagic(u8) {
  if (!u8 || u8.length < 16) return false;
  return u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 /* RIFF */
    && u8[8] === 0x57 && u8[9] === 0x45 && u8[10] === 0x42 && u8[11] === 0x50;    /* WEBP */
}

/* WebP 컨테이너 헤더에서 실제 픽셀 크기(VP8X / VP8L / VP8 )를 읽는다. 서버·클라 동일 규칙. */
export function readWebpSize(u8) {
  if (!hasWebpMagic(u8) || u8.length < 30) return null;
  const fourcc = String.fromCharCode(u8[12], u8[13], u8[14], u8[15]);
  try {
    if (fourcc === "VP8X") {
      const w = 1 + (u8[24] | (u8[25] << 8) | (u8[26] << 16));
      const h = 1 + (u8[27] | (u8[28] << 8) | (u8[29] << 16));
      return { w, h, chunk: "VP8X" };
    }
    if (fourcc === "VP8L") {
      if (u8[20] !== 0x2f) return null;
      const b0 = u8[21], b1 = u8[22], b2 = u8[23], b3 = u8[24];
      const w = 1 + (((b1 & 0x3f) << 8) | b0);
      const h = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      return { w, h, chunk: "VP8L" };
    }
    if (fourcc === "VP8 ") {
      if (!(u8[23] === 0x9d && u8[24] === 0x01 && u8[25] === 0x2a)) return null;
      const w = (u8[26] | (u8[27] << 8)) & 0x3fff;
      const h = (u8[28] | (u8[29] << 8)) & 0x3fff;
      return { w, h, chunk: "VP8" };
    }
  } catch (e) { /* ignore */ }
  return null;
}

export function fitSize(w, h, maxDim = CP24_LIMITS.maxDim) {
  const W = Math.max(1, Math.round(Number(w) || 0));
  const H = Math.max(1, Math.round(Number(h) || 0));
  const m = Math.max(W, H);
  if (m <= maxDim) return { w: W, h: H };
  const k = maxDim / m;
  return { w: Math.max(1, Math.round(W * k)), h: Math.max(1, Math.round(H * k)) };
}

export function fmtRemain(ms) {
  const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  if (sec <= 0) return "0초";
  if (sec < 60) return `${sec}초`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}분`;
  const hr = Math.floor(min / 60);
  const mm = min % 60;
  return mm ? `${hr}시간 ${mm}분` : `${hr}시간`;
}

export function isSafePhotoId(id) {
  return /^[a-z0-9_]{6,64}$/i.test(String(id || ""));
}
export function isSafeRoomCode(code) {
  return /^[A-Z2-9]{4,8}$/.test(String(code || "").toUpperCase());
}

export function escHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function bytesToB64(u8) {
  const bytes = u8 instanceof Uint8Array ? u8 : new Uint8Array(u8 || []);
  let s = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) s += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  return btoa(s);
}

/* 방 판정(이중 차단의 '자체' 판정) — 창 밖(순수 함수)에서도 호출 가능 */
export function crewRoomOf(S) {
  if (!S || !S.room) return null;
  if (S.room.regionId) return null;                       /* ① 지역 공용방 = 항상 차단 */
  if (S.room.community) {
    const cat = String(S.room.category || (S.room.topic === "region" ? "region" : "personal"));
    if (cat === "region") return null;                    /* ② 커뮤니티 지역방 = 글 전용(차단) */
    /* v4.3.117 (#78266): 커뮤니티 '크루'방·개인(category !== 'region')은 사진 허용 —
       chatMode 저장값과 무관하게 isRegionTextOnlyRoom() 과 같은 카테고리 판정만 사용 */
    return S.room;
  }
  if (S.chatMode !== "group") return null;                /* ③ 인증 크루방(초대코드)은 chatMode=group */
  return S.room;
}

export function badgeTextFor(remainMs) {
  const r = Math.max(0, Number(remainMs) || 0);
  if (r <= 0) return "삭제됨 · 24시간 경과";
  return `24h 자동 삭제 · ${fmtRemain(r)} 남음`;
}

/* 메시지 객체(앱의 img 렌더러 mediaMessageHTML 과 호환) — 사용자 입력은 전부 길이 제한 */
export function buildPhotoMessage(photo, extra = {}) {
  const at = Math.max(0, Number(photo && photo.createdAt) || Date.now());
  const exp = Math.max(at, Number(photo && photo.expiresAt) || (at + CP24_LIMITS.ttlMs));
  const id = "cp24_" + String(photo && photo.id || "");
  const mine = !!(photo && photo.mine);
  const name = String((photo && photo.uploaderName) || "라이더").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 20) || "라이더";
  const w = Math.max(0, Math.min(1080, Math.round(Number(photo && (photo.width || photo.w)) || 0)));
  const h = Math.max(0, Math.min(1080, Math.round(Number(photo && (photo.height || photo.h)) || 0)));
  const size = Math.max(0, Math.min(CP24_LIMITS.maxBytes, Math.round(Number(photo && photo.size) || 0)));
  return {
    kind: "img",
    id,
    mediaId: id,
    photoId: String(photo && photo.id || ""),
    cp24: true,
    cp24Room: String(photo && photo.room || "").toUpperCase().slice(0, 8),
    from: mine ? String(extra.meId || "") : ("cp24peer_" + String(photo && photo.id || "")),
    name,
    at,
    mine,
    url: String(extra.url || ""),
    thumb: "",
    loading: false,
    received: true,
    w, h,
    mime: "image/webp",
    size,
    fileName: "crew-photo.webp",
    expiresAt: exp,
    cp24UploaderName: name,
  };
}

/* ─────────────────────────── 브라우저 런타임 ─────────────────────────── */
const IS_BROWSER = typeof window !== "undefined" && typeof document !== "undefined";

let _booted = false;
let _lastRoomCode = "";
let _syncTimer = null;
let _expireTimer = null;
let _tickTimer = null;
let _syncBusy = false;
let _rafQueued = false;
let _lastResult = null;            /* 마지막 압축 결과(테스트·디버그) */
const _blobs = new Map();          /* photoId -> { blob, url } */
const _joinedRooms = new Set();    /* /crew/photo/room 멤버 등록 캐시 (방 코드) */
const _peerNameCache = new Map();
/* v4.3.114 (v1.0.32): R2 저장소 미연결(503 photo_storage_unavailable) — 5분 백오프 + 친절 안내(요청 폭주 0) */
let _storageUnavailUntil = 0;
const STORAGE_UNAVAIL_MSG = "크루방 사진은 아직 준비 중이에요 — 저장소가 연결되면 열려요 (사진은 전송되지 않았어요)";
function isStorageUnavailable(e) { return !!(e && e.code === "photo_storage_unavailable"); }

function appState() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
function appActions() { try { return (window.__rider && window.__rider.actions) || null; } catch (e) { return null; } }
function authObj() { try { return (appState() || {}).riderAuth || null; } catch (e) { return null; } }

function signedIn() {
  try { const a = authObj(); return !!(a && typeof a.isSignedIn === "function" && a.isSignedIn()); } catch (e) { return false; }
}
function authUid() {
  try { const a = authObj(); return (a && a.uid) ? String(a.uid) : ""; } catch (e) { return ""; }
}
function apiBase() {
  try {
    if (window.RIDER_AUTH_CONFIG && window.RIDER_AUTH_CONFIG.apiBase) return String(window.RIDER_AUTH_CONFIG.apiBase).replace(/\/+$/, "");
    const a = authObj();
    const c = a && a.constructor && a.constructor.config;
    if (c && c.apiBase) return String(c.apiBase).replace(/\/+$/, "");
  } catch (e) {}
  return "";
}

/* 3중 차단 — ① 앱 원본 isRegionTextOnlyRoom() ② 자체 방 판정 ③ DOM .chat-textonly */
export function regionTextOnlyNow() {
  const A = appActions();
  try { if (A && typeof A.isRegionTextOnlyRoom === "function" && A.isRegionTextOnlyRoom() === true) return true; } catch (e) {}
  const S = appState();
  if (!S) return true;
  if (S.room && S.room.regionId) return true;
  let communityCrew = false;
  if (S.room && S.room.community) {
    const cat = String(S.room.category || (S.room.topic === "region" ? "region" : "personal"));
    if (cat === "region") return true;
    /* v4.3.117 (#78266): 커뮤니티 비region 방은 글 전용 아님 — chatMode 검사로 떨어지지 않게 즉시 허용 */
    communityCrew = true;
  }
  if (!communityCrew && S.chatMode !== "group") return true;
  if (typeof document !== "undefined") {
    const sc = document.getElementById("screen-chat");
    if (sc && sc.classList.contains("chat-textonly")) return true;
  }
  return false;
}

export function canPhotoNow() {
  if (!IS_BROWSER) return false;
  if (regionTextOnlyNow()) return false;
  return !!crewRoomOf(appState());
}

function toastUi(msg, kind) {
  try { if (window.__rider && typeof window.__rider.toast === "function") { window.__rider.toast(msg, kind || "ok"); return; } } catch (e) {}
  try { const A = appActions(); if (A && typeof A.toast === "function") A.toast(msg, kind || "ok"); } catch (e) {}
}
function sfxUi(kind) { try { const A = appActions(); if (A && typeof A.sfx === "function") A.sfx(kind || "tick"); } catch (e) {} }
function renderChatSafe() { try { const A = appActions(); if (A && typeof A.renderChat === "function") { A.renderChat(); return true; } } catch (e) {} try { if (window.renderChat) { window.renderChat(); return true; } } catch (e) {} return false; }
function refreshPointsSafe() { try { if (window.__rider && typeof window.__rider.refreshPointsUi === "function") window.__rider.refreshPointsUi(); } catch (e) {} }
function escName(s) { return String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 20) || "라이더"; }

/* ─────────────────────────── 파일 → WebP 압축 ─────────────────────────── */
async function decodeImageSource(file) {
  if (typeof createImageBitmap === "function") {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) {}
    try { return await createImageBitmap(file); } catch (e) {}
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error("decode_failed"));
      img.src = url;
    });
  } catch (e) { throw e; } finally { setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_e) {} }, 1500); }
}

/* 캔버스에 다시 그려 WebP 로 재인코딩 = 픽셀만 남기고 EXIF/GPS/기기정보 전부 제거.
 * 긴 변 ≤1080px · ≤100KB 가 될 때까지 품질 → 크기 순으로 줄인다. */
export async function compressToWebp(file, opts = {}) {
  const L = Object.assign({}, CP24_LIMITS, opts || {});
  if (!file) return { ok: false, code: "no_file", msg: "사진 파일이 없어요" };
  const type = String(file.type || "");
  const name = String(file.name || "");
  const isImage = /^image\//i.test(type) || /\.(jpe?g|png|gif|webp|bmp|heic|heif|avif)$/i.test(name);
  if (!isImage) return { ok: false, code: "not_image", msg: "사진 파일만 보낼 수 있어요" };
  if (Number(file.size) > L.sourceMaxBytes) return { ok: false, code: "too_big_source", msg: "원본 사진은 30MB 이하만 보낼 수 있어요" };
  let src;
  try { src = await decodeImageSource(file); } catch (e) { return { ok: false, code: "decode_failed", msg: "사진을 읽지 못했어요 — 다른 사진으로 다시 시도해 주세요" }; }
  const w0 = Number(src.width || src.naturalWidth || 0);
  const h0 = Number(src.height || src.naturalHeight || 0);
  if (!(w0 > 0 && h0 > 0)) return { ok: false, code: "decode_failed", msg: "사진 크기를 확인할 수 없어요" };
  let { w, h } = fitSize(w0, h0, L.maxDim);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return { ok: false, code: "canvas_failed", msg: "이 기기에서는 사진을 압축할 수 없어요" };
  let quality = L.qualityStart;
  let blob = null;
  for (let attempt = 0; attempt < L.maxAttempts; attempt += 1) {
    canvas.width = w;
    canvas.height = h;
    ctx.imageSmoothingEnabled = true;
    try { ctx.imageSmoothingQuality = "high"; } catch (e) {}
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(src, 0, 0, w, h);
    blob = await new Promise((res) => {
      try { canvas.toBlob((b) => res(b), "image/webp", quality); } catch (e) { res(null); }
    });
    if (!blob) return { ok: false, code: "encode_failed", msg: "WebP 로 압축하지 못했어요 — 이 기기는 WebP 인코딩을 지원하지 않아요" };
    if (blob.size <= L.maxBytes) break;
    if (quality > L.qualityMin + 0.001) { quality = Math.max(L.qualityMin, quality - L.qualityStep); continue; }
    if (Math.max(w, h) <= 280) break;
    w = Math.max(L.minDim, Math.round(w * L.shrinkStep));
    h = Math.max(L.minDim, Math.round(h * L.shrinkStep));
  }
  try { if (src && typeof src.close === "function") src.close(); } catch (e) {}
  if (!blob) return { ok: false, code: "encode_failed", msg: "WebP 로 압축하지 못했어요" };
  if (blob.size > L.maxBytes) return { ok: false, code: "too_big_after", msg: "100KB 이하로 압축하지 못했어요 — 다른 사진을 골라 주세요" };
  const buf = await blob.arrayBuffer();
  const u8 = new Uint8Array(buf);
  if (!hasWebpMagic(u8)) return { ok: false, code: "not_webp", msg: "WebP 형식으로 저장되지 않았어요 — 다른 사진으로 다시 시도해 주세요" };
  const sz = readWebpSize(u8) || { w, h };
  if (Math.max(sz.w, sz.h) > L.maxDim) return { ok: false, code: "too_wide", msg: "긴 변이 1080px 을 넘어요 — 다른 사진을 골라 주세요" };
  return {
    ok: true,
    blob,
    bytes: u8,
    w: sz.w,
    h: sz.h,
    size: blob.size,
    quality: Math.round(quality * 100) / 100,
    source: { w: w0, h: h0, size: Number(file.size) || 0, type: type.slice(0, 40), name: name.slice(0, 60), exifStripped: true },
  };
}

/* ─────────────────────────── Worker 통신 ─────────────────────────── */
async function ensureMember(roomCode) {
  const code = String(roomCode || "").toUpperCase();
  if (_joinedRooms.has(code)) return { ok: true, cached: true };
  const a = authObj();
  if (!a || !signedIn()) throw Object.assign(new Error("크루방 사진은 로그인 후 사용할 수 있어요"), { code: "auth_required" });
  let r;
  try { r = await a.api("/crew/photo/room", { method: "POST", body: { room: code } }); }
  catch (e) { if (isStorageUnavailable(e)) _storageUnavailUntil = Date.now() + 5 * 60 * 1000; throw e; }
  _joinedRooms.add(code);
  return r || { ok: true };
}

async function uploadCrewPhoto(res, room) {
  const a = authObj();
  const code = String(room && room.code || "").toUpperCase();
  if (!isSafeRoomCode(code)) throw Object.assign(new Error("크루방 코드가 올바르지 않아요"), { code: "invalid_room" });
  if (!a || !signedIn()) throw Object.assign(new Error("크루방 사진은 로그인 후 전송할 수 있어요"), { code: "auth_required" });
  await ensureMember(code);
  const b64 = bytesToB64(res.bytes);
  const up = await a.api("/crew/photo", { method: "POST", body: { room: code, b64, w: res.w, h: res.h } });
  const photo = up && up.photo;
  if (!photo || !isSafePhotoId(photo.id)) throw Object.assign(new Error("사진 업로드 응답이 올바르지 않아요"), { code: "bad_response" });
  return photo;
}

async function fetchPhotoBlob(photoId) {
  try {
    const a = authObj();
    if (!a || !a.session || !a.session.token) return { expired: false, error: "auth_required" };
    const base = apiBase();
    if (!base) return { expired: false, error: "no_api_base" };
    let token = a.session.token;
    try { if (typeof a.ensureFreshToken === "function") { const t = await a.ensureFreshToken(false); if (t) token = t; } } catch (e) {}
    const headers = { Authorization: `Bearer ${token}` };
    try { if (typeof a.deviceId === "function") headers["X-Device-Id"] = a.deviceId(); } catch (e) {}
    try { if (typeof a.getSessionId === "function") headers["X-Session-Id"] = a.getSessionId(); } catch (e) {}
    const res = await fetch(`${base}/api/crew/photo/${encodeURIComponent(String(photoId))}`, { method: "GET", headers });
    if (res.status === 410 || res.status === 404) return { expired: true };
    if (!res.ok) return { expired: false, error: `http_${res.status}` };
    const blob = await res.blob();
    return { expired: false, blob };
  } catch (e) { return { expired: false, error: String((e && e.code) || (e && e.message) || e) }; }
}

/* ─────────────────────────── 미리보기 시트 ─────────────────────────── */
function openPreviewSheet(res, room) {
  const url = URL.createObjectURL(res.blob);
  const kb = Math.max(1, Math.round(res.size / 1024));
  const roomName = escHtml(escName(room && room.name || "크루방"));
  const body = `<div class="cp24-sheet" id="cp24-preview-sheet">
    <div class="cp24-prev-wrap"><img class="cp24-prev-img" id="cp24-prev-img" src="${url}" alt="전송할 사진 미리보기"></div>
    <div class="cp24-meta">
      <span class="cp24-chip" id="cp24-size-chip">WebP · ${res.w}×${res.h} · ${kb}KB</span>
      <span class="cp24-chip gold" id="cp24-ttl-chip">24시간 후 자동 삭제</span>
    </div>
    <div class="cp24-note" id="cp24-exif-note">촬영 위치·기기 정보(EXIF/GPS)는 자동 제거됐어요 · 100KB 이하로 압축됨 · 받은 사람은 24시간 안에 각자 [저장]해야 남아요</div>
    <div class="cp24-room">보내는 방 · <b>${roomName}</b></div>
    <div class="cp24-actions">
      <button class="btn btn-ghost cp24-act" type="button" id="cp24-cancel">취소</button>
      <button class="btn btn-primary cp24-act" type="button" id="cp24-send" data-cp24-send="1">전송</button>
    </div>
  </div>`;
  const open = window.__rider && typeof window.__rider.openSheet === "function" ? window.__rider.openSheet : null;
  if (!open) { try { URL.revokeObjectURL(url); } catch (e) {} return; }
  open({
    title: "사진 전송 확인",
    desc: "인증 크루방 · 24시간 후 자동 삭제",
    sheetClass: "sheet-cp24",
    body,
    onClose() { try { URL.revokeObjectURL(url); } catch (e) {} },
    onMount(el, close) {
      const cancel = el.querySelector("#cp24-cancel");
      const send = el.querySelector("#cp24-send");
      if (cancel) cancel.addEventListener("click", () => { try { close(); } catch (e) {} });
      if (send) send.addEventListener("click", async () => {
        if (send.dataset.busy === "1") return;
        send.dataset.busy = "1";
        send.disabled = true;
        send.textContent = "전송 중…";
        try {
          const r2 = crewRoomOf(appState());
          if (!r2) { toastUi("인증 크루방에서만 사진을 보낼 수 있어요", "err"); send.disabled = false; send.textContent = "전송"; send.dataset.busy = "0"; return; }
          const photo = await uploadCrewPhoto(res, r2);
          deliverOwnPhoto(photo, res);
          try { close(); } catch (e) {}
          sfxUi("double");
          toastUi(`사진 전송 완료 — ${Math.max(1, Math.round(res.size / 1024))}KB WebP · 24시간 후 자동 삭제`, "ok");
        } catch (e) {
          const code = (e && e.code) || "";
          const msg = code === "auth_required" ? "크루방 사진은 로그인 후 전송할 수 있어요"
            : code === "photo_storage_unavailable" ? STORAGE_UNAVAIL_MSG
            : code === "rate_limited" ? "사진은 1분에 3장까지 보낼 수 있어요 — 잠시 뒤 다시 시도해 주세요"
            : (e && e.message) || "사진을 전송하지 못했어요";
          toastUi(msg, "err");
          if (code === "photo_storage_unavailable") { _storageUnavailUntil = Date.now() + 5 * 60 * 1000; try { close(); } catch (_e) {} }
          send.disabled = false;
          send.textContent = "전송";
          send.dataset.busy = "0";
        }
      });
    },
  });
}

function deliverOwnPhoto(photo, res) {
  try {
    const S = appState();
    /* 미리보기 시트가 닫힐 때 미리보기용 URL 은 revoke 되므로, 메시지용 blob URL 을 따로 만든다 */
    const url = URL.createObjectURL(res.blob);
    const msg = buildPhotoMessage({ ...photo, mine: true, uploaderName: (S && S.profile && S.profile.name) || photo.uploaderName || "라이더" }, { url, meId: (S && S.profile && S.profile.id) || "" });
    _blobs.set(photo.id, { blob: res.blob, url });
    if (S && S.backend && typeof S.backend.pushLocalMessage === "function") S.backend.pushLocalMessage(msg);
    renderChatSafe();
    decorate();
  } catch (e) {}
}

/* ─────────────────────────── 사진함 동기화(다른 크루원 사진) ─────────────────────────── */
export async function syncNow(force = false) {
  if (!IS_BROWSER) return { ok: false, reason: "no_dom" };
  const S = appState();
  if (!S) return { ok: false, reason: "no_app" };
  const room = crewRoomOf(S);
  if (!room || regionTextOnlyNow()) return { ok: false, reason: "not_crew" };
  if (!force && S.screen !== "chat") return { ok: false, reason: "not_in_chat" };
  if (!signedIn()) return { ok: false, reason: "auth_required" };
  if (Date.now() < _storageUnavailUntil) return { ok: false, reason: "storage_unavailable" };
  if (_syncBusy) return { ok: false, reason: "busy" };
  const code = String(room.code || "").toUpperCase();
  if (!isSafeRoomCode(code)) return { ok: false, reason: "invalid_room" };
  _syncBusy = true;
  let added = 0;
  try {
    await ensureMember(code);
    const a = authObj();
    const r = await a.api(`/crew/photo/list?room=${encodeURIComponent(code)}&after=0`);
    const photos = Array.isArray(r && r.photos) ? r.photos : [];
    const now = Date.now();
    for (const p of photos) {
      if (!p || !isSafePhotoId(p.id)) continue;
      const exp = Number(p.expiresAt) || 0;
      if (exp && exp <= now) continue;                    /* 만료분은 목록에서도 무시 */
      const id = "cp24_" + p.id;
      const list = (appState().backend && appState().backend.messages) || [];
      const existing = list.find((m) => m && (m.id === id || m.photoId === p.id));
      if (existing) {
        /* TTL 은 업로드 시점 + 24h 로 고정 — 이미 있는 만료 시각을 서버 값으로 되돌리지 않는다 */
        if (exp && !existing.expiresAt) existing.expiresAt = exp;
        existing.cp24 = true;
        if (!(Number(existing.expiresAt || 0) <= now) && (!existing.url || !_blobs.has(p.id))) {
          const got = await fetchPhotoBlob(p.id);
          if (got && got.blob) {
            let url = existing.url;
            if (!url) { url = URL.createObjectURL(got.blob); }
            _blobs.set(p.id, { blob: got.blob, url });
            existing.url = url;
            existing.loading = false;
            existing.received = true;
          }
        }
        continue;
      }
      const got = await fetchPhotoBlob(p.id);
      if (!got || !got.blob) continue;
      const url = URL.createObjectURL(got.blob);
      _blobs.set(p.id, { blob: got.blob, url });
      const msg = buildPhotoMessage({ ...p, mine: p.mine === true }, { url, meId: (S.profile && S.profile.id) || "" });
      delete msg.cp24UploaderName;
      if (appState().backend && typeof appState().backend.pushLocalMessage === "function") appState().backend.pushLocalMessage(msg);
      added += 1;
    }
    if (added) renderChatSafe();
    decorate();
    return { ok: true, added, count: photos.length };
  } catch (e) {
    return { ok: false, error: String((e && e.code) || (e && e.message) || e) };
  } finally { _syncBusy = false; }
}

/* ─────────────────────────── 만료 정리 · 배지 ─────────────────────────── */
export function pruneExpired(now = Date.now()) {
  const S = appState();
  const list = (S && S.backend && S.backend.messages) || [];
  let removed = 0;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const m = list[i];
    if (m && m.cp24 && Number(m.expiresAt || 0) <= now) {
      list.splice(i, 1);
      removed += 1;
      try { if (m.photoId) _blobs.delete(m.photoId); } catch (e) {}
      try { if (m.url && String(m.url).startsWith("blob:")) URL.revokeObjectURL(m.url); } catch (e) {}
    }
  }
  if (removed) {
    try { if (S.backend && typeof S.backend._saveMessages === "function") S.backend._saveMessages(); } catch (e) {}
    renderChatSafe();
  }
  return removed;
}

function updateRemainTick(now = Date.now()) {
  if (!IS_BROWSER) return;
  const badges = document.querySelectorAll("[data-cp24-badge]");
  badges.forEach((b) => {
    const exp = Number(b.getAttribute("data-cp24-exp") || 0);
    const remain = exp - now;
    const txt = badgeTextFor(remain);
    if (b.textContent !== txt) b.textContent = txt;
    b.classList.toggle("expired", remain <= 0);
    b.classList.toggle("soon", remain > 0 && remain < 3600000);
  });
}

/* 메시지 행 꾸밈: 배지 + [저장] 1탭 — innerHTML 로 사용자 문자열을 넣지 않는다(textContent 만) */
let _decBusy = false;
export function decorate() {
  if (!IS_BROWSER) return;
  if (_decBusy) return;
  _decBusy = true;
  try { _decorateNow(); } catch (e) {} finally { _decBusy = false; }
}

function _decorateNow() {
  const list = document.getElementById("chat-list");
  if (!list) return;
  const S = appState();
  const msgs = (S && S.backend && S.backend.messages) || [];
  const now = Date.now();
  const rows = list.querySelectorAll(".msg-row[data-msg-id]");
  rows.forEach((row) => {
    const mid = row.getAttribute("data-msg-id") || "";
    if (mid.indexOf("cp24_") !== 0) return;
    const m = msgs.find((x) => x && x.id === mid);
    if (!m || !m.cp24) { row.classList.add("cp24-expired"); row.style.display = "none"; return; }
    row.classList.add("cp24-row");
    if (m.mine) row.classList.add("cp24-mine");
    const remain = Number(m.expiresAt || 0) - now;
    row.classList.toggle("cp24-expired", remain <= 0);
    const media = row.querySelector(".msg-media");
    if (media) {
      media.classList.add("cp24-media");
      let badge = media.querySelector(".cp24-badge");
      if (!badge) {
        badge = document.createElement("div");
        badge.className = "cp24-badge";
        badge.setAttribute("data-cp24-badge", mid);
        badge.setAttribute("role", "note");
        media.appendChild(badge);
      }
      badge.setAttribute("data-cp24-exp", String(Number(m.expiresAt) || 0));
      const txt = badgeTextFor(remain);
      if (badge.textContent !== txt) badge.textContent = txt;
      badge.classList.toggle("expired", remain <= 0);
      badge.classList.toggle("soon", remain > 0 && remain < 3600000);
    }
    const timeEl = row.querySelector(".msg-time");
    if (timeEl) {
      timeEl.classList.add("cp24-time");
      if (!timeEl.querySelector("[data-cp24-ttl]")) {
        const mini = document.createElement("span");
        mini.className = "cp24-ttl-mini";
        mini.setAttribute("data-cp24-ttl", mid);
        mini.textContent = "· 24h 후 삭제";
        timeEl.appendChild(mini);
      }
      let save = row.querySelector(".cp24-save");
      if (!save) {
        save = document.createElement("button");
        save.type = "button";
        save.className = "cp24-save";
        save.setAttribute("data-cp24-save", mid);
        save.setAttribute("aria-label", "사진 저장 — 24시간 안에 1탭으로 내 폰에 저장");
        save.textContent = "저장";
        save.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); savePhoto(mid); });
        timeEl.appendChild(save);
      }
      save.disabled = remain <= 0;
    }
  });
}

/* ─────────────────────────── 1탭 [저장] ─────────────────────────── */
export async function savePhoto(mid) {
  const S = appState();
  const msgs = (S && S.backend && S.backend.messages) || [];
  const m = msgs.find((x) => x && x.id === String(mid));
  if (!m || !m.cp24) { toastUi("사진을 찾을 수 없어요", "err"); return { ok: false, code: "not_found" }; }
  if (Number(m.expiresAt || 0) - Date.now() <= 0) { toastUi("이미 24시간이 지나 자동 삭제된 사진이에요", "err"); return { ok: false, code: "expired" }; }
  let blob = null;
  const hit = _blobs.get(m.photoId);
  if (hit && hit.blob) blob = hit.blob;
  if (!blob && m.url && String(m.url).startsWith("blob:")) {
    try { const r = await fetch(m.url); if (r.ok) blob = await r.blob(); } catch (e) {}
  }
  if (!blob) { const got = await fetchPhotoBlob(m.photoId); if (got && got.blob) blob = got.blob; }
  if (!blob) { toastUi("사진을 불러올 수 없어요 — 만료됐거나 연결 문제예요", "err"); return { ok: false, code: "no_blob" }; }
  const out = await blob.arrayBuffer();
  const u8 = new Uint8Array(out);
  if (!hasWebpMagic(u8)) { toastUi("사진 형식이 올바르지 않아 저장할 수 없어요", "err"); return { ok: false, code: "not_webp" }; }
  const d = new Date(Number(m.at) || Date.now());
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const safeName = `maximum-rider-crew-${stamp}.webp`;
  const url = URL.createObjectURL(blob);
  try {
    const aEl = document.createElement("a");
    aEl.href = url;
    aEl.download = safeName;
    aEl.style.display = "none";
    aEl.setAttribute("data-cp24-download", "1");
    document.body.appendChild(aEl);
    aEl.click();
    setTimeout(() => { try { aEl.remove(); } catch (e) {} try { URL.revokeObjectURL(url); } catch (e) {} }, 4000);
    toastUi("사진 저장 시작 — 24시간 안에 저장해야 남아요 (WebP)", "ok");
    return { ok: true, name: safeName, size: blob.size };
  } catch (e) {
    try { URL.revokeObjectURL(url); } catch (_e) {}
    toastUi("저장을 시작하지 못했어요 — 사진을 길게 눌러 저장해 보세요", "err");
    return { ok: false, code: "download_failed" };
  }
}

/* ─────────────────────────── 버튼 · 파일 선택 ─────────────────────────── */
function isRegionToast() { toastUi("지역 채팅방은 글만 — 사진은 인증 크루방에서만 보낼 수 있어요", "err"); }

function ensureButton() {
  if (!IS_BROWSER) return null;
  const compose = document.getElementById("chat-compose");
  if (!compose) return null;
  const ok = canPhotoNow();
  let btn = document.getElementById("cp24-btn");
  let inp = document.getElementById("cp24-input");
  if (!ok) {
    /* 지역 공용방·비크루 방: 사진 버튼 0개 — 버튼·입력 모두 제거 */
    if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
    if (inp && inp.parentNode) inp.parentNode.removeChild(inp);
    return null;
  }
  if (!btn || btn.parentNode !== compose) {
    if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = "cp24-btn";
    btn.className = "cp24-btn";
    btn.setAttribute("data-cp24-btn", "1");
    btn.setAttribute("aria-label", "사진 첨부 — 100KB 이하 WebP 압축 · 24시간 후 자동 삭제");
    btn.title = "사진 첨부 · 24시간 후 자동 삭제";
    btn.innerHTML = '<svg class="cp24-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="3.2"/><circle cx="8.7" cy="9.6" r="1.5"/><path d="M4 16.5l4.6-4.2 3.4 3 2.6-2.4L20 17.4"/></svg>';
    btn.addEventListener("click", onPickClick);
    const input = compose.querySelector("#chat-input");
    if (input && input.parentNode === compose) compose.insertBefore(btn, input.nextSibling);
    else compose.appendChild(btn);
  }
  if (!inp || inp.parentNode !== compose) {
    if (inp && inp.parentNode) inp.parentNode.removeChild(inp);
    inp = document.createElement("input");
    inp.type = "file";
    inp.id = "cp24-input";
    inp.accept = "image/*";
    inp.hidden = true;
    inp.setAttribute("data-cp24-input", "1");
    inp.addEventListener("change", async () => {
      const files = Array.from(inp.files || []);
      try { inp.value = ""; } catch (e) {}
      for (const f of files) await handlePickedFile(f);
    });
    compose.appendChild(inp);
  }
  return btn;
}

function onPickClick() {
  if (regionTextOnlyNow()) { isRegionToast(); return { ok: false, code: "region_text_only" }; }
  if (!canPhotoNow()) { toastUi("인증 크루방에서만 사진을 보낼 수 있어요", "err"); return { ok: false, code: "not_crew_room" }; }
  if (!signedIn()) { toastUi("크루방 사진은 로그인(구글) 후 전송돼요 — 로그인하고 다시 시도해 주세요", "err"); return { ok: false, code: "auth_required" }; }
  if (Date.now() < _storageUnavailUntil) { toastUi(STORAGE_UNAVAIL_MSG, "err"); return { ok: false, code: "photo_storage_unavailable" }; }
  ensureButton();
  const inp = document.getElementById("cp24-input");
  if (inp) { try { inp.click(); } catch (e) {} return { ok: true, picking: true }; }
  return { ok: false, code: "no_input" };
}

/* v4.3.119 #79589 — 지도 미니 채팅 [카메라] 버튼용: capture="environment" 로 후면 카메라를 바로 연다.
 *   사진 선택([#cp24-btn] · __CP24.pick) 과 같은 검증·압축·미리보기 시트(handlePickedFile)를 공유한다.
 *   지역 공용방·비크루 방에서는 절대 동작하지 않는다(3중 차단 동일). */
export function pickCamera() {
  if (regionTextOnlyNow()) { isRegionToast(); return { ok: false, code: "region_text_only" }; }
  if (!canPhotoNow()) { toastUi("인증 크루방에서만 사진을 보낼 수 있어요", "err"); return { ok: false, code: "not_crew_room" }; }
  if (!signedIn()) { toastUi("크루방 사진은 로그인(구글) 후 전송돼요 — 로그인하고 다시 시도해 주세요", "err"); return { ok: false, code: "auth_required" }; }
  if (Date.now() < _storageUnavailUntil) { toastUi(STORAGE_UNAVAIL_MSG, "err"); return { ok: false, code: "photo_storage_unavailable" }; }
  let inp = document.getElementById("cp24-cam-input");
  if (!inp) {
    inp = document.createElement("input");
    inp.type = "file";
    inp.id = "cp24-cam-input";
    inp.accept = "image/*";
    inp.setAttribute("capture", "environment");
    inp.hidden = true;
    inp.setAttribute("data-cp24-cam-input", "1");
    inp.addEventListener("change", async () => {
      const files = Array.from(inp.files || []);
      try { inp.value = ""; } catch (e) {}
      for (const f of files) await handlePickedFile(f);
    });
    document.body.appendChild(inp);
  }
  try { inp.click(); } catch (e) {}
  return { ok: true, picking: true, camera: true };
}

export async function handlePickedFile(file) {
  if (regionTextOnlyNow()) { isRegionToast(); return { ok: false, code: "region_text_only" }; }
  const room = crewRoomOf(appState());
  if (!room) { toastUi("인증 크루방에서만 사진을 보낼 수 있어요", "err"); return { ok: false, code: "not_crew_room" }; }
  if (!signedIn()) { toastUi("크루방 사진은 로그인(구글) 후 전송돼요", "err"); return { ok: false, code: "auth_required" }; }
  toastUi("사진을 100KB 이하 WebP 로 압축하는 중…", "ok");
  const res = await compressToWebp(file);
  if (!res.ok) { toastUi(res.msg || "사진을 압축하지 못했어요", "err"); return { ok: false, code: res.code || "compress_failed" }; }
  _lastResult = { ok: true, w: res.w, h: res.h, size: res.size, quality: res.quality, source: res.source };
  openPreviewSheet(res, room);
  return { ok: true, preview: true, w: res.w, h: res.h, size: res.size, quality: res.quality };
}

/* ─────────────────────────── 부트 · 관찰자 ─────────────────────────── */
function tickUi() {
  ensureButton();
  const sc = document.getElementById("screen-chat");
  if (sc && sc.classList.contains("active")) decorate();
  const S = appState();
  const room = crewRoomOf(S);
  const code = room ? String(room.code || "").toUpperCase() : "";
  if (code !== _lastRoomCode) {
    _lastRoomCode = code;
    if (code) { setTimeout(() => { try { syncNow(true); } catch (e) {} }, 300); }
  }
}

let _tickBusy = false;
function scheduleSyncUi() {
  /* 앱은 1초마다 채팅을 다시 그린다 — MutationObserver 콜백(마이크로태스크) 안에서 즉시 꾸며서
     재렌더와 꾸밈 사이에 배지·[저장] 이 빠진 틈(뷸㱘)을 0에 가깝게 만든다. */
  if (_tickBusy) { _rafQueued = true; return; }
  _tickBusy = true;
  try { tickUi(); } catch (e) {} finally { _tickBusy = false; }
  if (_rafQueued) {
    _rafQueued = false;
    requestAnimationFrame(() => { try { scheduleSyncUi(); } catch (e) {} });
  }
}

function startObservers() {
  try {
    const mo = new MutationObserver(() => scheduleSyncUi());
    const chatList = document.getElementById("chat-list");
    if (chatList) mo.observe(chatList, { childList: true, subtree: true });
    const compose = document.getElementById("chat-compose");
    if (compose) mo.observe(compose, { childList: true });
    const sc = document.getElementById("screen-chat");
    if (sc) mo.observe(sc, { attributes: true, attributeFilter: ["class"] });
    const modal = document.getElementById("modal-root");
    if (modal) mo.observe(modal, { childList: true });
  } catch (e) {}
  document.addEventListener("click", (e) => {
    try { const t = e.target && e.target.closest ? e.target : null; if (t && t.closest(".tab-btn[data-screen='chat'], #tab-chat")) setTimeout(scheduleSyncUi, 60); } catch (_e) {}
  }, true);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { try { syncNow(true); } catch (e) {} } });
}

function startTimers() {
  if (_syncTimer) clearInterval(_syncTimer);
  _syncTimer = setInterval(() => {
    try {
      const S = appState();
      if (!S || S.screen !== "chat" || document.visibilityState === "hidden") return;
      if (!canPhotoNow() || !signedIn()) return;
      syncNow(false);
    } catch (e) {}
  }, CP24_LIMITS.syncEveryMs);
  if (_expireTimer) clearInterval(_expireTimer);
  _expireTimer = setInterval(() => { try { if (Date.now() < (window.__cp24PauseExpire || 0)) return; pruneExpired(Date.now()); } catch (e) {} }, CP24_LIMITS.expireCheckMs);
  if (_tickTimer) clearInterval(_tickTimer);
  _tickTimer = setInterval(() => { try { updateRemainTick(Date.now()); } catch (e) {} }, CP24_LIMITS.remainTickMs);
}

function exposeDebug() {
  try {
    window.__CP24 = {
      version: CP24_VERSION,
      limits: CP24_LIMITS,
      crewRoom: () => crewRoomOf(appState()),
      isRegionTextOnly: () => regionTextOnlyNow(),
      canPhoto: () => canPhotoNow(),
      signedIn: () => signedIn(),
      injectButton: () => { ensureButton(); return !!document.getElementById("cp24-btn"); },
      pick: () => onPickClick(),
      pickCamera: () => pickCamera(),
      handleFile: (file) => handlePickedFile(file),
      compress: (file) => compressToWebp(file),
      syncNow: (force) => syncNow(force !== false),
      pruneExpired: () => pruneExpired(Date.now()),
      decorate: () => { _decorateNow(); return true; },
      savePhoto: (mid) => savePhoto(mid),
      lastResult: () => _lastResult,
      storageUnavailUntil: () => _storageUnavailUntil,
      storageUnavailMsg: () => STORAGE_UNAVAIL_MSG,
      state: () => {
        const S = appState() || {};
        const msgs = ((S.backend && S.backend.messages) || []).filter((m) => m && m.cp24);
        return {
          version: CP24_VERSION,
          screen: S.screen,
          chatMode: S.chatMode,
          room: S.room ? { code: S.room.code, name: S.room.name, regionId: S.room.regionId || null } : null,
          regionTextOnly: regionTextOnlyNow(),
          canPhoto: canPhotoNow(),
          signedIn: signedIn(),
          btn: !!document.getElementById("cp24-btn"),
          textOnlyClass: !!(document.getElementById("screen-chat") || { classList: { contains: () => false } }).classList.contains("chat-textonly"),
          photos: msgs.map((m) => ({ id: m.id, photoId: m.photoId, mine: !!m.mine, size: m.size, w: m.w, h: m.h, at: m.at, expiresAt: m.expiresAt, hasUrl: !!m.url, name: m.name })),
          joined: Array.from(_joinedRooms),
          blobs: Array.from(_blobs.keys()),
        };
      },
      /* 테스트 전용: 사진 만료 시각을 과거로 당겨 만료 UI·정리 검증 */
      _debugExpire: (mid, agoMs = 1000) => {
        const S = appState(); const list = (S && S.backend && S.backend.messages) || [];
        const m = list.find((x) => x && x.id === String(mid));
        if (!m) return false;
        /* 테스트 중 5초 만료 정리 타이머가 먼저 지워버리지 않도록 잠시 정지 */
        try { window.__cp24PauseExpire = Date.now() + 2500; } catch (e) {}
        m.expiresAt = Date.now() - Math.max(0, Number(agoMs) || 0);
        try { _decorateNow(); } catch (e) {}
        return true;
      },
    };
  } catch (e) {}
}

function boot() {
  if (!IS_BROWSER || _booted) return;
  if (!window.__rider || !window.__rider.state) { setTimeout(boot, 120); return; }
  _booted = true;
  exposeDebug();
  try { ensureButton(); } catch (e) {}
  startObservers();
  startTimers();
  scheduleSyncUi();
  /* SPA 렌더가 끝난 뒤 늦게 붙는 DOM(모달·시트) 대비 안전망 */
  setTimeout(() => { try { tickUi(); } catch (e) {} }, 900);
}

if (IS_BROWSER) boot();
