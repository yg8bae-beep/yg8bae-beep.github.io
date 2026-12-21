/* 맥시멈라이더 v4.0.4 — 화장실 정보 보안 데이터 레이어 (RestroomStore)
 *  · 대표님 보안 지시: "전국 화장실 정보 DB 는 절대 외부 앱·공개 저장소에 평문으로 노출되지 않는다."
 *  · 시드 데이터: 앱 번들에 AES-256-GCM 암호문(restroom-seed.js, mxm_sec_v1)만 포함 — 평문 파일·평문 배열 없음
 *  · 기기 저장: localStorage 에 평문 저장 금지 — 기기 전용 랜덤 키로 AES-256-GCM 암호문(mxm_sec_v1)만 저장
 *  · 암호문 형식: mxm_sec_v1:<앱 시그니처 16hex>:<base64 iv>:<base64 ciphertext>
 *      - AAD(추가 인증 데이터) = "mxm_sec_v1|<sig>|maximum-rider" 로 앱 고유 시그니처 헤더를 암호문에 결속
 *  · 향후 전용 백엔드 연동 대비: Authorization: Bearer 토큰 + X-MXM-Client / X-MXM-Sec 헤더 구조를 캡슐화(API 인증 바로 연결)
 */
import { SEED_CIPHER_V1, SEED_KEY_DERIVATION } from "./restroom-seed.js";

const SEC_PREFIX = "mxm_sec_v1";
const LS_STORE = "mxm_restroom_sec_v1";     // 기기 저장(암호문)
const LS_DEVKEY = "mxm_device_key_v1";      // 기기 전용 랜덤 AES 키(원문 키는 저장하지 않고 raw 바이트만)
const LS_LEGACY_PLAIN = "rider_restrooms_v2";
const LS_LEGACY_DEMO = "rider_demo_db_v1";
const APP_CLIENT = "maximum-rider/4.0.4";
const DEV_AAD = "mxm_sec_v1|device|maximum-rider";

let mem = null;            // 복호화된 화장실 목록(메모리에서만 유지)
let readyPromise = null;
let devKey = null;
let saveTimer = null;
let pendingSave = false;
let authToken = "";
let lastPersistAt = 0;
let persistError = "";

/* ───────── 인코딩 도우미 ───────── */
function b64FromBytes(u8) {
  let s = "";
  const step = 0x8000;
  for (let i = 0; i < u8.length; i += step) s += String.fromCharCode.apply(null, u8.subarray(i, i + step));
  return btoa(s);
}
function bytesFromB64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToHex(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i++) s += u8[i].toString(16).padStart(2, "0");
  return s;
}
async function sha16(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return bytesToHex(new Uint8Array(buf)).slice(0, 16);
}

/* ───────── 키 파생 ───────── */
async function seedKey() {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(SEED_KEY_DERIVATION.pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: enc.encode(SEED_KEY_DERIVATION.salt), iterations: SEED_KEY_DERIVATION.iterations, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}
async function deviceKey() {
  if (devKey) return devKey;
  let raw = null;
  try { raw = localStorage.getItem(LS_DEVKEY); } catch (e) { raw = null; }
  if (!raw || raw.length < 20) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    raw = b64FromBytes(bytes);
    try { localStorage.setItem(LS_DEVKEY, raw); } catch (e) { /* ignore */ }
  }
  devKey = await crypto.subtle.importKey("raw", bytesFromB64(raw), "AES-GCM", false, ["encrypt", "decrypt"]);
  return devKey;
}

/* ───────── mxm_sec_v1 봉투 (AES-GCM + 앱 시그니처 헤더) ───────── */
export async function sealEnvelope(obj, key, sigText, aadText) {
  const enc = new TextEncoder();
  const sig = await sha16(sigText);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = enc.encode(`${SEC_PREFIX}|${sig}|${aadText}`);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad }, key, enc.encode(JSON.stringify(obj)));
  return `${SEC_PREFIX}:${sig}:${b64FromBytes(iv)}:${b64FromBytes(new Uint8Array(ct))}`;
}
export async function openEnvelope(env, key, sigText, aadText) {
  if (typeof env !== "string" || !env.startsWith(SEC_PREFIX + ":")) return null;
  const parts = env.split(":");
  if (parts.length !== 4) return null;
  const sig = parts[1];
  if (sig !== await sha16(sigText)) return null;
  try {
    const iv = bytesFromB64(parts[2]);
    const ct = bytesFromB64(parts[3]);
    const aad = new TextEncoder().encode(`${SEC_PREFIX}|${sig}|${aadText}`);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: aad }, key, ct);
    return JSON.parse(new TextDecoder().decode(pt));
  } catch (e) { return null; }
}

/* ───────── 시드 복호화 (앱 번들 암호문 → 메모리) ───────── */
async function decryptSeed() {
  const key = await seedKey();
  const data = await openEnvelope(SEED_CIPHER_V1.env, key, "MXM-RIDER-SEC-V1|restroom-seed-v1", "restroom-seed");
  if (!Array.isArray(data)) throw new Error("restroom seed decrypt failed");
  const now = Date.now();
  return data.map((r) => ({ ...r, updatedAt: r.updatedAt || r.verifiedAt || r.createdAt || now, sample: true }));
}

/* ───────── 기기 저장(암호문) ───────── */
async function loadStored() {
  let env = null;
  try { env = localStorage.getItem(LS_STORE); } catch (e) { env = null; }
  if (!env) return null;
  const data = await openEnvelope(env, await deviceKey(), "MXM-RIDER-SEC-V1|restroom-store", DEV_AAD);
  return data && Array.isArray(data.restrooms) ? data.restrooms : null;
}
async function persistNow() {
  if (!mem) return false;
  try {
    const key = await deviceKey();
    const env = await sealEnvelope({ v: 1, savedAt: Date.now(), restrooms: mem }, key, "MXM-RIDER-SEC-V1|restroom-store", DEV_AAD);
    localStorage.setItem(LS_STORE, env);
    try { localStorage.removeItem(LS_LEGACY_PLAIN); localStorage.removeItem(LS_LEGACY_DEMO); } catch (e) { /* ignore */ }
    lastPersistAt = Date.now();
    persistError = "";
    return true;
  } catch (e) {
    persistError = String((e && e.message) || e);
    return false;
  }
}
function schedulePersist(immediate = false) {
  pendingSave = true;
  if (saveTimer) clearTimeout(saveTimer);
  if (immediate) { saveTimer = null; return persistNow(); }
  saveTimer = setTimeout(() => { saveTimer = null; if (pendingSave) { pendingSave = false; persistNow(); } }, 450);
  return Promise.resolve(true);
}

/* ───────── 공개 API (데이터 레이어 캡슐화) ───────── */
export async function ensureRestroomStore() {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    let list = null;
    try { list = await loadStored(); } catch (e) { list = null; }
    if (!list || !list.length) {
      try { list = await decryptSeed(); } catch (e) { list = []; }
    }
    mem = list;
    // 평문 레거시 저장소는 즉시 제거 (외부 노출·평문 잔존 차단)
    try { localStorage.removeItem(LS_LEGACY_PLAIN); localStorage.removeItem(LS_LEGACY_DEMO); } catch (e) { /* ignore */ }
    if (!(await loadStored().catch(() => null))) await persistNow();
    return mem;
  })();
  return readyPromise;
}
export function getRestrooms() { return mem || []; }
export function setRestrooms(list, opts = {}) {
  mem = Array.isArray(list) ? list : [];
  return schedulePersist(!!opts.immediate);
}
export async function flushRestroomStore() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } pendingSave = false; return persistNow(); }
/* 시드(전국 화장실 DB 기초 데이터) — 복호화된 메모리 목록의 사본만 반환 */
export function sampleRestrooms() { return (mem || []).filter((r) => r.sample).map((r) => ({ ...r })); }
/* 테스트·진단용: 시드 암호문/저장소 상태 요약 (원문·키는 노출하지 않음) */
export function restroomVaultStatus() {
  let stored = null;
  try { stored = localStorage.getItem(LS_STORE) || ""; } catch (e) { stored = ""; }
  let legacy = null;
  try { legacy = localStorage.getItem(LS_LEGACY_PLAIN) || localStorage.getItem(LS_LEGACY_DEMO) || ""; } catch (e) { legacy = ""; }
  return {
    envelope: SEC_PREFIX,
    seedCipherOnly: typeof SEED_CIPHER_V1?.env === "string" && SEED_CIPHER_V1.env.startsWith(SEC_PREFIX + ":"),
    seedSig: SEED_CIPHER_V1?.sig || "",
    storeCipher: typeof stored === "string" && stored.startsWith(SEC_PREFIX + ":"),
    storeBytes: typeof stored === "string" ? stored.length : 0,
    legacyPlain: !!legacy,
    deviceKeySet: (() => { try { return !!localStorage.getItem(LS_DEVKEY); } catch (e) { return false; } })(),
    count: (mem || []).length,
    lastPersistAt,
    persistError,
    authHeaderStructure: "Authorization: Bearer <token> · X-MXM-Client · X-MXM-Sec",
  };
}

/* ───────── 전용 백엔드 연동 대비 인증 구조 ───────── */
export function setAuthToken(token) { authToken = String(token || ""); }
export function getAuthToken() { return authToken; }
export function authHeaders() {
  const h = { "X-MXM-Client": APP_CLIENT, "X-MXM-Sec": SEC_PREFIX };
  if (authToken) h["Authorization"] = `Bearer ${authToken}`;
  return h;
}
/* 전용 백엔드에 보낼 때도 평문 대신 mxm_sec_v1 암호문 봉투로만 payload 를 만든다 */
export async function sealForBackend(obj) {
  return sealEnvelope({ v: 1, at: Date.now(), ...obj }, await deviceKey(), "MXM-RIDER-SEC-V1|backend-api", "backend-api");
}
