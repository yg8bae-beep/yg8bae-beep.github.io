/* 맥시멈 라이더 2차 — 실시간 릴레이 백엔드
 * 0원 · 회원가입 없는 공용 Nostr 릴레이(WSS 443)로 방(room) 단위 실시간 메시지를 중계한다.
 *  - 방 코드로 만든 AES-GCM 키로 내용을 암호화해 전송(릴레이·제3자는 내용을 읽을 수 없음)
 *  - 위치/주행상태(presence), 단체·1:1 채팅, 음식점/픽업지 핀, 무전기 음성 메시지, 실시간 음성방(세그먼트 오디오)
 *  - 화장실 정보는 v4.0.5부터 방 코드(room)와 무관한 **전국 공용 채널**(mxr2-global-restroom-v1)로
 *    모든 라이더가 동일한 공용 DB를 보고 공유한다 (mxm_sec_v1 암호문 봉투 · 전용 파생 키).
 */
import { uid, haversineKm, colorFor } from "./util.js";
import { SAMPLE_CAMERAS, CATEGORY_LABEL, SOURCE_LABEL, RESIDENCE_BLOCKLIST } from "./sample.js";
/* v4.0.4 보안: 화장실 정보는 암호화 데이터 레이어(RestroomStore)로만 읽고 쓴다 (평문 시드·평문 localStorage 금지) */
import { getRestrooms, setRestrooms, sampleRestrooms } from "./restroom-store.js";
/* v4.0.4: AI 노이즈 캔슬링(풍절음 억제) + 음성 활성 감지 */
import { openMicStream, stopMicStream, setMicMuted, onVoiceActivity } from "./voicefx.js";
import { applyVoiceAudio, stopVoiceAudio } from "./speaker.js"; // v4.0.4: 스피커폰(AudioManager) — 다자간 음성통화 스피커 모드

const RELAYS = [
  "wss://nos.lol",
  "wss://relay.primal.net",
  "wss://relay.snort.social",
  "wss://nostr.mom",
];
const KIND = 20001;
const LS_PRIV = "rider_relay_key_v2";
const LS_REST = "rider_restrooms_v2";
const LS_ROOMS = "rider_rooms_v2";
const MSG_KEY = (code) => `rider_msgs_v2_${code}`;
const PRESENCE_MS = 3000;
const STALE_MS = 16000;
/* v4.0.1: 운행 중인 라이더는 정지(0km/h)·화면 꺼짐·배치움으로 통신이 잠시 늦어져도 오프라인으로 보지 않는다.
 * 자동 종료가 없으므로 위치 공유는 사용자가 운행 종료를 누를 때까지 유지된다. */
const STALE_DRIVING_MS = 120000;
const isOnlineAt = (m, now) => now - (m.at || 0) < (m.driving ? STALE_DRIVING_MS : STALE_MS);
const CHUNK_CHARS = 6000;
const VOICE_SEG_MS = 700;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/* ───────── 인코딩 도우미 ───────── */
export function bytesToHex(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i++) s += u8[i].toString(16).padStart(2, "0");
  return s;
}
export function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}
export function b64FromBytes(u8) {
  let s = "";
  const step = 0x8000;
  for (let i = 0; i < u8.length; i += step) s += String.fromCharCode.apply(null, u8.subarray(i, i + step));
  return btoa(s);
}
export function bytesFromB64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function newRoomCode() {
  const rnd = crypto.getRandomValues(new Uint8Array(8));
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[rnd[i] % CODE_ALPHABET.length];
  return s;
}
export function isValidRoomCode(code) {
  return /^[A-Z2-9]{4,8}$/.test(String(code || "").toUpperCase());
}

/* ───────── 암호화(방 코드 기반 AES-GCM + mxm_sec_v1 앱 시그니처 헤더) ─────────
 *  v4.0.4 보안 지시: 공용 Nostr 릴레이에 화장실 위치·비번·라이더 팁을 평문 JSON 으로 절대 올리지 않는다.
 *  · 모든 메시지는 방 코드로 파생한 AES-256-GCM 키로 암호화하고, 봉투 형식은 `mxm_sec_v1:<앱 시그니처>:<iv>:<ct>`.
 *  · AES-GCM 추가 인증 데이터(AAD)에 앱 고유 시그니처 헤더("mxm_sec_v1|<sig>|maximum-rider")를 결속해
 *    다른 앱·제3자가 릴레이를 들여다봐도 복호화·위조가 불가능하다. (구버전 m2.* 봉투는 읽기 호환만 유지) */
const SEC_PREFIX = "mxm_sec_v1";
const keyCache = new Map();
const secSigCache = new Map();
async function secSigOf(code) {
  const c = String(code || "").toUpperCase();
  if (secSigCache.has(c)) return secSigCache.get(c);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`MXM-RIDER-SEC-V1|maximum-rider|${c}`));
  const sig = bytesToHex(new Uint8Array(buf)).slice(0, 16);
  secSigCache.set(c, sig);
  return sig;
}
async function roomKey(code) {
  const c = String(code).toUpperCase();
  if (keyCache.has(c)) return keyCache.get(c);
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(`mxr2|${c}`), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: enc.encode("maximum-rider-v2-room-salt"), iterations: 80000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
  keyCache.set(c, key);
  return key;
}
async function encryptJSON(key, obj, code) {
  const enc = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sig = await secSigOf(code);
  const aad = enc.encode(`${SEC_PREFIX}|${sig}|maximum-rider`);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad }, key, enc.encode(JSON.stringify(obj)));
  return `${SEC_PREFIX}:${sig}:${b64FromBytes(iv)}:${b64FromBytes(new Uint8Array(ct))}`;
}
async function decryptJSON(key, text, code) {
  if (typeof text !== "string") return null;
  try {
    if (text.startsWith(SEC_PREFIX + ":")) {
      const parts = text.split(":");
      if (parts.length !== 4) return null;
      const sig = parts[1];
      const expect = await secSigOf(code);
      if (sig !== expect) return null; // 앱 시그니처 불일치 → 위조/타 앱 메시지 차단
      const iv = bytesFromB64(parts[2]);
      const ct = bytesFromB64(parts[3]);
      const aad = new TextEncoder().encode(`${SEC_PREFIX}|${sig}|maximum-rider`);
      const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: aad }, key, ct);
      return JSON.parse(new TextDecoder().decode(pt));
    }
    // 구버전(m2.*) — 읽기 호환만 유지
    if (!text.startsWith("m2.")) return null;
    const parts = text.split(".");
    if (parts.length !== 3) return null;
    const iv = bytesFromB64(parts[1]);
    const ct = bytesFromB64(parts[2]);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    return JSON.parse(new TextDecoder().decode(pt));
  } catch (e) { return null; }
}
async function roomTagOf(code) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`mxr2-room|${String(code).toUpperCase()}`));
  return "mxr2-" + bytesToHex(new Uint8Array(buf)).slice(0, 24);
}

/* ───────── v4.0.5: 전국 공용 화장실 DB 채널 (방 코드와 무관 — 전국 모든 라이더 동일 DB) ─────────
 *  · Nostr 태그: mxr2-global-restroom-v1 (고정)
 *  · 암호화: 앱 전용 파생 키로 AES-256-GCM(mxm_sec_v1) 봉투 — 평문 JSON 전송 없음
 *  · 새 화장실 등록·인증·번호변경·숨김은 모두 이 공용 채널로 publish → 방이 달라도 즉시 동기화 */
export const GLOBAL_REST_TAG = "mxr2-global-restroom-v1";
export const GLOBAL_REST_SIG_TEXT = "MXM-RIDER-SEC-V1|global-restroom-v1";
const GLOBAL_REST_PASS = "mxr2|global-restroom-v1|maximum-rider";
const GLOBAL_REST_SALT = "maximum-rider-v2-global-restroom-salt";
let globalKeyPromise = null;
let globalSigCache = null;
async function globalRestKey() {
  if (!globalKeyPromise) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(GLOBAL_REST_PASS), "PBKDF2", false, ["deriveKey"]);
    globalKeyPromise = crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: enc.encode(GLOBAL_REST_SALT), iterations: 80000, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
    );
  }
  return globalKeyPromise;
}
async function globalSig() {
  if (globalSigCache) return globalSigCache;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(GLOBAL_REST_SIG_TEXT));
  globalSigCache = bytesToHex(new Uint8Array(buf)).slice(0, 16);
  return globalSigCache;
}
async function encryptGlobalJSON(obj) {
  const enc = new TextEncoder();
  const key = await globalRestKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sig = await globalSig();
  const aad = enc.encode(`${SEC_PREFIX}|${sig}|maximum-rider`);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad }, key, enc.encode(JSON.stringify(obj)));
  return `${SEC_PREFIX}:${sig}:${b64FromBytes(iv)}:${b64FromBytes(new Uint8Array(ct))}`;
}
async function decryptGlobalJSON(text) {
  if (typeof text !== "string" || !text.startsWith(SEC_PREFIX + ":")) return null;
  try {
    const parts = text.split(":");
    if (parts.length !== 4) return null;
    const sig = parts[1];
    if (sig !== await globalSig()) return null;
    const key = await globalRestKey();
    const iv = bytesFromB64(parts[2]);
    const ct = bytesFromB64(parts[3]);
    const aad = new TextEncoder().encode(`${SEC_PREFIX}|${sig}|maximum-rider`);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: aad }, key, ct);
    return JSON.parse(new TextDecoder().decode(pt));
  } catch (e) { return null; }
}

/* ───────── 기기 서명키 (Nostr 이벤트 서명용) ───────── */
function loadPrivKey() {
  let hex = null;
  try { hex = localStorage.getItem(LS_PRIV); } catch (e) { /* ignore */ }
  if (!hex || !/^[0-9a-f]{64}$/.test(hex)) {
    const priv = window.nobleSecp256k1.utils.randomPrivateKey();
    hex = bytesToHex(priv);
    try { localStorage.setItem(LS_PRIV, hex); } catch (e) { /* ignore */ }
  }
  return hex;
}

/* ───────── Nostr 릴레이 연결 풀 ───────── */
class RelayPool {
  constructor({ onEvent, onStatus }) {
    this.onEvent = onEvent;
    this.onStatus = onStatus || (() => {});
    this.privHex = loadPrivKey();
    this.pubHex = window.nobleSecp256k1.schnorr.getPublicKey(this.privHex);
    this.sockets = new Map(); // url -> {ws, state, retry, timer}
    this.tag = null;
    this.subId = null;
    this.seen = new Set();
    this.seenOrder = [];
    this.started = false;
    this.pending = []; // 발행 대기(연결 전)
    /* v4.0.5: 전국 공용 화장실 채널 구독(방 코드와 무관 · 앱 시작 즉시) */
    this.globalSubId = "g" + Math.random().toString(36).slice(2, 10);
    this.globalSince = 0;
    this.globalStarted = false;
    this.pendingGlobal = []; // 전국 공용 화장실 발행 대기(연결 전)
    this.globalCount = 0;    // 수신한 전국 공용 화장실 이벤트 수(진단용)
  }

  start() {
    if (this.started) return;
    this.started = true;
    RELAYS.forEach((url) => this._connect(url));
  }

  _connect(url) {
    let rec = this.sockets.get(url);
    if (!rec) { rec = { ws: null, state: "connecting", retry: 0, url }; this.sockets.set(url, rec); }
    if (rec.ws && (rec.ws.readyState === 0 || rec.ws.readyState === 1)) return;
    let ws;
    try { ws = new WebSocket(url); } catch (e) { this._scheduleRetry(rec); return; }
    rec.ws = ws;
    rec.state = "connecting";
    ws.onopen = () => {
      rec.state = "open"; rec.retry = 0;
      if (this.tag) this._sendSub(url);
      if (this.globalStarted) this._sendGlobalSub(url);
      this._flushGlobalPending();
      this._emitStatus();
    };
    ws.onmessage = (m) => {
      let arr;
      try { arr = JSON.parse(m.data); } catch (e) { return; }
      if (!Array.isArray(arr)) return;
      if (arr[0] === "EVENT" && arr[2] && arr[2].id) {
        const ev = arr[2];
        if (this.seen.has(ev.id)) return;
        this._markSeen(ev.id);
        this.onEvent(ev, url);
      } else if (arr[0] === "OK" && arr[2] === false) {
        // 레이트리밋 등 거절 → 다른 릴레이가 전달하므로 별도 처리 없음(로그만)
      }
    };
    ws.onclose = () => { rec.state = "closed"; this._emitStatus(); this._scheduleRetry(rec); };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* ignore */ } };
  }

  _scheduleRetry(rec) {
    if (rec.timer) return;
    rec.retry += 1;
    const wait = Math.min(15000, 800 * rec.retry);
    rec.timer = setTimeout(() => { rec.timer = null; this._connect(rec.url); }, wait);
  }

  _emitStatus() {
    let open = 0;
    for (const r of this.sockets.values()) if (r.state === "open") open += 1;
    this.onStatus({ open, total: RELAYS.length });
  }

  _sendSub(url) {
    const rec = this.sockets.get(url);
    if (!rec || !rec.ws || rec.ws.readyState !== 1 || !this.tag) return;
    const since = Math.floor(Date.now() / 1000) - 5;
    try {
      rec.ws.send(JSON.stringify(["REQ", this.subId, { kinds: [KIND], "#t": [this.tag], since }]));
    } catch (e) { /* ignore */ }
  }
  /* v4.0.5: 전국 공용 화장실 채널 구독 — 최근 2일치(새 등록·인증 변경)를 받아 로컬 공용 DB에 병합 */
  subscribeGlobal() {
    if (!this.globalSince) this.globalSince = Math.floor(Date.now() / 1000) - 2 * 24 * 3600;
    if (!this.globalStarted) { this.globalStarted = true; this.start(); }
    for (const url of this.sockets.keys()) this._sendGlobalSub(url);
  }
  _sendGlobalSub(url) {
    const rec = this.sockets.get(url);
    if (!rec || !rec.ws || rec.ws.readyState !== 1) return;
    try {
      rec.ws.send(JSON.stringify(["REQ", this.globalSubId, { kinds: [KIND], "#t": [GLOBAL_REST_TAG], since: this.globalSince }]));
    } catch (e) { /* ignore */ }
  }
  _flushGlobalPending() {
    if (!this.pendingGlobal.length) return;
    for (const raw of this.pendingGlobal.splice(0, this.pendingGlobal.length)) {
      for (const rec of this.sockets.values()) {
        if (rec.ws && rec.ws.readyState === 1) { try { rec.ws.send(raw); } catch (e) { /* ignore */ } }
      }
    }
  }
  async publishGlobalJson(obj) {
    try {
      const content = await encryptGlobalJSON(obj);
      const ev = await this._sign(content, GLOBAL_REST_TAG);
      const raw = JSON.stringify(["EVENT", ev]);
      let sent = 0;
      for (const rec of this.sockets.values()) {
        if (rec.ws && rec.ws.readyState === 1) { try { rec.ws.send(raw); sent += 1; } catch (e) { /* ignore */ } }
      }
      if (!sent) { this.pendingGlobal.push(raw); if (this.pendingGlobal.length > 30) this.pendingGlobal.shift(); }
      return sent > 0;
    } catch (e) { return false; }
  }

  _markSeen(id) {
    this.seen.add(id);
    this.seenOrder.push(id);
    if (this.seenOrder.length > 3000) {
      const old = this.seenOrder.splice(0, 1000);
      old.forEach((x) => this.seen.delete(x));
    }
  }

  subscribe(tag) {
    this.start();
    if (this.tag === tag) return;
    if (this.tag && this.subId) {
      for (const rec of this.sockets.values()) {
        if (rec.ws && rec.ws.readyState === 1) { try { rec.ws.send(JSON.stringify(["CLOSE", this.subId])); } catch (e) { /* ignore */ } }
      }
    }
    this.tag = tag;
    this.subId = "s" + Math.random().toString(36).slice(2, 10);
    for (const url of this.sockets.keys()) this._sendSub(url);
  }

  unsubscribe() {
    if (this.tag && this.subId) {
      for (const rec of this.sockets.values()) {
        if (rec.ws && rec.ws.readyState === 1) { try { rec.ws.send(JSON.stringify(["CLOSE", this.subId])); } catch (e) { /* ignore */ } }
      }
    }
    this.tag = null;
  }

  async publishJson(obj) {
    if (!this.tag) return;
    const key = await roomKey(this.currentCode);
    const content = await encryptJSON(key, obj, this.currentCode); // mxm_sec_v1 암호문 봉투
    const ev = await this._sign(content);
    const raw = JSON.stringify(["EVENT", ev]);
    for (const rec of this.sockets.values()) {
      if (rec.ws && rec.ws.readyState === 1) {
        try { rec.ws.send(raw); } catch (e) { /* ignore */ }
      }
    }
  }

  async _sign(content, tag) {
    const pub = this.pubHex;
    const created = Math.floor(Date.now() / 1000);
    const tags = [["t", tag || this.tag]];
    const ser = JSON.stringify([0, pub, created, KIND, tags, content]);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ser));
    const eid = bytesToHex(new Uint8Array(digest));
    const sig = await window.nobleSecp256k1.schnorr.sign(eid, this.privHex);
    return { id: eid, pubkey: pub, created_at: created, kind: KIND, tags, content, sig: typeof sig === "string" ? sig : bytesToHex(sig) };
  }
}

/* ───────── 화장실 등록 검증(1차와 동일 규칙) ───────── */
export function validateRestroom(data) {
  const errors = [];
  if (!data.name || data.name.trim().length < 2) errors.push("화장실이 있는 업장·건물 이름을 입력해주세요.");
  if (!CATEGORY_LABEL[data.category]) errors.push("화장실 종류를 선택해주세요.");
  if (!SOURCE_LABEL[data.sourceType]) errors.push("출처 유형을 선택해주세요.");
  if (!data.sourcePlace || data.sourcePlace.trim().length < 2) errors.push("안내받은 업장(가게) 이름을 입력해주세요.");
  if (data.sourceConfirmed !== true) errors.push("‘어느 업장에서 안내받았는지’ 출처 확인에 체크해주세요.");
  if (data.publicConfirmed !== true) errors.push("상가·공용 화장실이며 주거·출입금지 구역이 아님을 확인해주세요.");
  if (!data.password || String(data.password).trim().length < 2) errors.push("비밀번호(또는 ‘열림’)를 입력해주세요.");
  if (!(typeof data.lat === "number" && typeof data.lng === "number")) errors.push("지도에서 위치를 선택해주세요.");
  const text = `${data.name || ""} ${data.building || ""} ${data.floor || ""} ${data.sourcePlace || ""}`.toLowerCase();
  const hit = RESIDENCE_BLOCKLIST.find((w) => text.includes(w));
  if (hit) errors.push(`‘${hit}’ — 주거 공간·출입금지 구역으로 보이는 장소는 등록할 수 없어요.`);
  return errors;
}
function cleanRestroomPayload(data) {
  return {
    name: String(data.name || "").trim().slice(0, 60),
    building: String(data.building || "").trim().slice(0, 60),
    floor: String(data.floor || "").trim().slice(0, 60),
    category: data.category,
    sourceType: data.sourceType,
    sourcePlace: String(data.sourcePlace || "").trim().slice(0, 40),
    sourceNote: String(data.sourceNote || "").trim().slice(0, 80),
    lat: Number(data.lat), lng: Number(data.lng),
    password: String(data.password || "").trim().slice(0, 12),
    accessNote: String(data.accessNote || "").trim().slice(0, 80),
  };
}

/* ───────── 실시간 백엔드 ───────── */
export class RealtimeBackend {
  constructor(profile) {
    this.profile = profile;
    this.mode = "relay";
    this.room = null;
    this.roomMetaSet = false;
    this.members = new Map();      // from -> presence
    this.messages = [];            // 채팅·핀·음성 메시지 (오래된 순)
    this.voiceMsgs = new Map();    // id -> {meta, parts, blobs}
    this.restrooms = [];
    this.voice = { in: false, muted: false, seq: 0, stream: null, mutedAt: 0 };
    this.voiceStats = { sent: 0, recv: 0 };
    /* v4.0.5: 디스코드식 참여자별 개별 음량(0~1) — 발신자별 GainNode 로 독립 제어 */
    this.voiceVolumes = new Map(); // from -> 0..1 (기본 1)
    this.voiceGains = new Map();   // from -> GainNode
    this.lastHeard = new Map();    // from -> ts (음성방 수신 시각)
    this.listeners = new Map();
    this.status = { open: 0, total: RELAYS.length };
    this.key = null;
    this.tag = null;
    this.presenceTimer = null;
    this.lastPresence = null;
    this.lastPresenceSentAt = 0;
    this.histSent = new Set();
    this.pendingVoice = new Map();
    this.audioCtx = null;
    this.playQueue = new Map();    // from -> nextTime
    /* v4.0.4: 말하는 라이더 🔊 말풍선 — 음성 활성(Nostr sp 시그널) 수신 시각 맵 */
    this.speakingUntil = new Map(); // from -> until ts
    this.selfSpeaking = false;
    this._speakTimer = null;
    this._activityOff = null;
    this._spTimer = null;
    this._lastSpSent = 0;
    this.music = null;              // v4.0.4 라이더 뮤직 스테이션 — 마지막 유튜브 같이 듣기 상태
    this._liveRec = null;
    this._liveTimer = null;
    this._liveStopped = false;
    this.frameURLs = [];
    this._loadRestrooms();
    this.pool = new RelayPool({
      onEvent: (ev, url) => this._onRelayEvent(ev, url),
      onStatus: (st) => { this.status = st; this._emit("status", st); },
    });
    /* v4.0.5: 방 입장 여부와 무관하게 전국 공용 화장실 채널 구독 시작 */
    try { this.syncGlobalRestrooms(); } catch (e) { /* ignore */ }
  }

  /* v4.0.5: 전국 공용 화장실 DB 채널 구독 (방 코드와 무관) */
  syncGlobalRestrooms() {
    if (!this.pool) return this.restrooms.length;
    this.pool.subscribeGlobal();
    return this.restrooms.length;
  }

  /* ── 이벤트 구독 ── */
  on(event, cb) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(cb);
    return () => this.listeners.get(event).delete(cb);
  }
  _emit(event, detail) {
    const set = this.listeners.get(event);
    if (set) set.forEach((cb) => { try { cb(detail); } catch (e) { console.error(e); } });
  }

  /* ── 화장실 로컬 저장 ── */
  _loadRestrooms() {
    // v4.0.4: 평문 localStorage(rider_restrooms_v2) 폐지 — RestroomStore(AES-GCM 암호문)에서만 읽는다
    const stored = getRestrooms();
    this.restrooms = (stored && stored.length ? stored : sampleRestrooms()).map((r) => ({ ...r, updatedAt: r.updatedAt || r.verifiedAt || r.createdAt || Date.now() }));
  }
  _saveRestrooms() {
    try { setRestrooms(this.restrooms); } catch (e) { /* ignore */ }
  }

  /* ── 방 목록 저장 ── */
  static loadRooms() {
    try { return JSON.parse(localStorage.getItem(LS_ROOMS) || "[]"); } catch (e) { return []; }
  }
  static saveRoomMeta(room) {
    const list = RealtimeBackend.loadRooms().filter((r) => r.code !== room.code);
    list.unshift({ code: room.code, name: room.name, type: room.type || "group", joinedAt: Date.now() });
    try { localStorage.setItem(LS_ROOMS, JSON.stringify(list.slice(0, 12))); } catch (e) { /* ignore */ }
  }
  static removeRoomMeta(code) {
    try { localStorage.setItem(LS_ROOMS, JSON.stringify(RealtimeBackend.loadRooms().filter((r) => r.code !== code))); } catch (e) { /* ignore */ }
  }

  /* ── 메시지 저장(음성 오디오는 제외) ── */
  _loadMessages(code) {
    try {
      const arr = JSON.parse(localStorage.getItem(MSG_KEY(code)) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  _saveMessages() {
    if (!this.room) return;
    const keep = this.messages
      .filter((m) => ["chat", "pin", "tip", "game", "meal", "system"].includes(m.kind))
      .slice(-200);
    try { localStorage.setItem(MSG_KEY(this.room.code), JSON.stringify(keep)); } catch (e) { /* ignore */ }
  }

  /* ── 방 만들기 / 참가 ── */
  async createRoom(name, type = "group") {
    const code = newRoomCode();
    const room = { code, name: (name || "친구 그룹").slice(0, 20), type: type === "direct" ? "direct" : "group" };
    await this._enterRoom(room, { owner: true });
    RealtimeBackend.saveRoomMeta(room);
    return { ok: true, room };
  }

  async joinRoom(code, { name, type } = {}) {
    const c = String(code || "").toUpperCase().trim();
    if (!isValidRoomCode(c)) throw new Error("방 코드를 확인해주세요. (영문 대문자·숫자 6자리)");
    const saved = RealtimeBackend.loadRooms().find((r) => r.code === c);
    const room = {
      code: c,
      name: name || saved?.name || "친구 그룹",
      type: type || saved?.type || "group",
    };
    await this._enterRoom(room, { owner: false });
    RealtimeBackend.saveRoomMeta(room);
    return { ok: true, room };
  }

  async _enterRoom(room, { owner }) {
    this.leaveRoom({ silent: true });
    this.room = room;
    this.roomMetaSet = !!owner;
    this.members.clear();
    this.voiceMsgs.clear();
    this.pendingVoice.clear();
    this.histSent.clear();
    this.lastHeard.clear();
    this.playQueue.clear();
    this.messages = this._loadMessages(room.code);
    this.key = await roomKey(room.code);
    this.tag = await roomTagOf(room.code);
    this.pool.currentCode = room.code;
    this.pool.subscribe(this.tag);
    clearInterval(this.presenceTimer);
    this.presenceTimer = setInterval(() => this._heartbeat(), PRESENCE_MS);
    this.lastPresenceSentAt = 0;
    this._emit("room", { room: { ...room } });
    this._emit("state", this.snapshot());
    setTimeout(() => this._sendPresence(true), 60);
  }

  leaveRoom({ silent = false } = {}) {
    if (this.room && !silent) {
      this._sendPresence(true, { leave: true });
    }
    clearInterval(this.presenceTimer);
    this.presenceTimer = null;
    this._stopLiveRec();
    this._unbindVoiceActivity();
    if (this.voice.stream) stopMicStream(this.voice.stream);
    this.voice = { in: false, muted: false, seq: 0, stream: null, fx: null, mutedAt: 0 };
    this.music = null;
    if (!silent) {
      this.pool.unsubscribe();
      this.room = null;
      this.members.clear();
      this.messages = [];
      this._emit("room", { room: null });
      this._emit("state", this.snapshot());
    }
  }

  _heartbeat() {
    if (!this.room) return;
    this._sendPresence(false);
  }

  /* ── 내 위치/상태 브로드캐스트 ── */
  pushPresence(code, payload) {
    this.lastPresence = { ...payload };
    return this._sendPresence(true);
  }

  async _sendPresence(force = false, extra = {}) {
    if (!this.room || !this.pool.tag) return;
    const now = Date.now();
    if (!force && now - this.lastPresenceSentAt < 700) return;
    this.lastPresenceSentAt = now;
    const p = this.lastPresence || {};
    // 운행 시작(운행 중) 상태이고 GPS 좌표가 있을 때만 위치를 전송한다. 운행 종료 시 좌표는 null → 친구 지도에서 마커가 사라진다.
    const driving = !!p.driving && p.sharing !== false;
    const sharing = driving && p.lat != null && p.lng != null;
    const msg = {
      t: "p", v: 2,
      from: this.profile.id, name: this.profile.name, bike: this.profile.bike || "",
      lat: sharing ? p.lat : null, lng: sharing ? p.lng : null,
      speed: sharing ? Math.round(p.speed || 0) : 0, heading: sharing ? (p.heading || 0) : 0,
      tripActive: !!p.tripActive, sharing: sharing, driving,
      stats: p.stats || null,
      motion: p.motion || null,
      at: now,
      room: { name: this.room.name, type: this.room.type || "group" },
      voice: { in: !!this.voice.in, muted: !!this.voice.muted },
      ...extra,
    };
    // v4.0.4: 프로필 사진 — 강제 전송(입장·새 친구 합류) 또는 사진이 바뀐 순간에만 실어 보낸다(3초 하트비트 트래픽 절약)
    const photoSig = p.photo ? `${String(p.photoRev || p.photo.length)}` : "";
    if (p.photo && (force || photoSig !== this._lastPhotoSig)) { msg.photo = p.photo; this._lastPhotoSig = photoSig; }
    if (!p.photo) this._lastPhotoSig = "";
    this._upsertMember(msg, true);
    await this.pool.publishJson(msg);
  }

  _upsertMember(p, isMe = false) {
    const prev = this.members.get(p.from);
    if (p.leave) {
      if (prev) { this.members.delete(p.from); this._emit("state", this.snapshot()); }
      return;
    }
    if (prev && (p.at || 0) < (prev.at || 0)) return;
    // 방 이름·유형은 방장(개설자) 것을 우선, 참가자는 첫 수신 시 채택
    if (!isMe && p.room && !this.roomMetaSet) {
      if (p.room.name) { this.room.name = p.room.name; this.room.type = p.room.type || "group"; this.roomMetaSet = true; RealtimeBackend.saveRoomMeta(this.room); this._emit("room", { room: { ...this.room } }); }
    }
    const isNew = !prev;
    // v4.0.4: 프로필 사진은 메시지에 실려오지 않은 하트비트에서도 이전 값을 유지
    const photo = p.photo || (prev && prev.photo) || "";
    this.members.set(p.from, { ...p, photo, me: isMe || p.from === this.profile.id });
    this._emit("state", this.snapshot());
    if (!isMe && isNew) {
      // 새로 들어온 라이더에게: 내 상태 즉시 보내고, 최근 대화·화장실 기록 전달
      setTimeout(() => this._sendPresence(true), 200 + Math.random() * 400);
      this._sendHistoryTo(p.from);
    }
  }

  async _sendHistoryTo(to) {
    if (this.histSent.has(to)) return;
    this.histSent.add(to);
    const items = this.messages.filter((m) => m.kind === "chat" || m.kind === "pin").slice(-25).map((m) => {
      if (m.kind === "chat") return { t: "c", id: m.id, from: m.from, name: m.name, text: m.text, at: m.at };
      return { t: "pin", id: m.id, from: m.from, name: m.name, at: m.at, label: m.label, lat: m.lat, lng: m.lng, kind: m.pinKind, note: m.note || "" };
    });
    const rests = this.restrooms.filter((r) => !r.sample || r.status !== "hidden").map((r) => this._cleanRest(r));
    const payload = { t: "h", to, items, rests };
    if (this.music) payload.music = this.music; // v4.0.4: 늦게 들어온 라이더도 지금 같이 듣는 곡에 바로 합류
    if (items.length || rests.length || this.music) {
      await this.pool.publishJson(payload);
    }
  }

  /* ── 릴레이 수신 처리 ── */
  async _onRelayEvent(ev) {
    // v4.0.5: 전국 공용 화장실 채널(방 코드 무관) — 전용 키로 복호화해 공용 DB에 병합
    const tags = Array.isArray(ev?.tags) ? ev.tags : [];
    if (tags.some((t) => Array.isArray(t) && t[0] === "t" && t[1] === GLOBAL_REST_TAG)) {
      const gp = await decryptGlobalJSON(ev.content);
      if (!gp || typeof gp !== "object") return;
      this.pool.globalCount = (this.pool.globalCount || 0) + 1;
      if (gp.t === "r" && gp.rest && gp.rest.id) this._applyRestroom(gp.rest);
      return;
    }
    if (!this.key || !this.room) return;
    let p = await decryptJSON(this.key, ev.content, this.room.code);
    if (!p || typeof p !== "object") return;
    if (p.from === this.profile.id && p.t !== "h") return; // 내가 보낸 에코 무시
    switch (p.t) {
      case "p": this._upsertMember(p, false); break;
      case "c": this._onChat(p); break;
      case "pin": this._onPin(p); break;
      case "v": this._onVoiceMeta(p); break;
      case "vc": this._onVoiceChunk(p); break;
      case "h": if (p.to === this.profile.id) this._onHistory(p); break;
      case "r": this._onRestroomSync(p); break;
      case "vs": this._onVoiceState(p); break;
      case "vl": this._onVoiceLive(p); break;
      case "sp": this._onSpeakSignal(p); break; // v4.0.4: 말하는 라이더 🔊 말풍선 시그널
      case "yt": this.music = p; this._emit("music", p); break; // v4.0.4: 라이더 뮤직 스테이션(유튜브 같이 듣기) 동기화
      case "phone": // v4.0.5: 일반 전화 통화 대기/복귀 알림
        this._emit("v3", p); break;
      case "hazard": case "hazardv": case "hazardr": case "poke": case "help": case "bikerev": case "bikevote":
        this._emit("v3", p); break; // v4.0.5: 안전 제보 교차인증(hazardv)·아니요 신고(hazardr) 릴레이 라우팅
      case "tip": case "tipv": case "sos": case "game": case "meal":
        this._emit("v3", p); break;
      case "call": this._emit("call", p); break; // v3.1: 1:1 음성 통화 시그널링(invite/offer/answer/ice/accept/reject/end)
      default: break;
    }
  }

  /* v3.1: 통화 시그널링 전용 발행(방 릴레이·방 코드 암호화 그대로 사용) */
  async sendCallSignal(obj) {
    return this.sendRaw(obj);
  }

  /* v3 범용 이벤트 발행 (팁·투표·SOS·미니게임·밥약속 등) */
  async sendRaw(obj) {
    if (!this.room) return null;
    const p = { from: this.profile.id, name: this.profile.name, at: Date.now(), ...obj };
    if (p.t === "yt") this.music = p;
    await this.pool.publishJson(p);
    return p;
  }

  /* ── 회원 목록 ── */
  memberList() {
    const list = Array.from(this.members.values());
    if (!list.some((m) => m.from === this.profile.id)) {
      const p = this.lastPresence || {};
      list.unshift({
        from: this.profile.id, id: this.profile.id, name: this.profile.name, bike: this.profile.bike || "",
        lat: p.driving && p.sharing !== false ? (p.lat ?? null) : null, lng: p.driving && p.sharing !== false ? (p.lng ?? null) : null,
        speed: p.driving ? Math.round(p.speed || 0) : 0, heading: p.heading || 0, tripActive: !!p.tripActive,
        sharing: !!p.driving, driving: !!p.driving, stats: p.stats || null, motion: p.motion || null, at: Date.now(), me: true,
        voice: { in: !!this.voice.in, muted: !!this.voice.muted, speaking: this.isSpeaking(this.profile.id) }, color: "#E5B935",
      });
    }
    return list.map((m) => {
      const id = m.from || m.id;
      const out = {
        ...m,
        id,
        me: m.from === this.profile.id,
        color: m.from === this.profile.id ? "#E5B935" : colorFor(m.name || m.from),
        updatedAt: m.at || 0,
        online: isOnlineAt(m, Date.now()),
      };
      // v4.0.4: 음성방 참여 중이고 말하는 중이면 voice.speaking=true → 지도 핀 머리 위 골드 🔊 말풍선
      if (out.voice) out.voice = { ...out.voice, speaking: out.voice.in && !out.voice.muted && this.isSpeaking(id) };
      return out;
    });
  }
  isSpeaking(id) { return (this.speakingUntil.get(id) || 0) > Date.now(); }
  _onSelfSpeaking(speaking, vad = 0) {
    if (!this.room) return;
    const now = Date.now();
    this.selfSpeaking = !!speaking;
    if (speaking) this.speakingUntil.set(this.profile.id, now + 1500);
    else this.speakingUntil.delete(this.profile.id);
    const changed = speaking !== this._lastSelfSp;
    this._lastSelfSp = speaking;
    if (changed || (speaking && now - this._lastSpSent > 450)) {
      this._lastSpSent = now;
      this.pool.publishJson({ t: "sp", from: this.profile.id, name: this.profile.name, speaking: !!speaking, vad: Math.round((vad || 0) * 100) / 100, at: now }).catch(() => {});
      this._emit("state", this.snapshot());
    }
    this._scheduleSpeakExpiry();
  }
  _onSpeakSignal(p) {
    if (!p || p.from === this.profile.id) return;
    if (p.speaking) this.speakingUntil.set(p.from, Date.now() + 1800);
    else this.speakingUntil.delete(p.from);
    this._emit("state", this.snapshot());
    this._scheduleSpeakExpiry();
  }
  _scheduleSpeakExpiry() {
    clearTimeout(this._speakTimer); this._speakTimer = null;
    const now = Date.now();
    let next = 0;
    for (const [, until] of this.speakingUntil) if (until > now && (!next || until < next)) next = until;
    if (!next) return;
    this._speakTimer = setTimeout(() => {
      const t = Date.now(); let changed = false;
      for (const [id, until] of Array.from(this.speakingUntil.entries())) { if (until <= t) { this.speakingUntil.delete(id); changed = true; } }
      if (changed) this._emit("state", this.snapshot());
      this._scheduleSpeakExpiry();
    }, Math.max(150, next - now + 80));
  }
  _bindVoiceActivity() {
    if (this._activityOff) return;
    this._activityOff = onVoiceActivity((a) => {
      if (!this.voice.in || !this.room) return;
      this._onSelfSpeaking(!!a.speaking && !this.voice.muted, a.vad || 0);
    });
  }
  _unbindVoiceActivity() {
    if (this._activityOff) { try { this._activityOff(); } catch (e) { /* ignore */ } this._activityOff = null; }
    clearTimeout(this._speakTimer); this._speakTimer = null;
    this.speakingUntil.clear();
    this.selfSpeaking = false; this._lastSelfSp = null; this._lastSpSent = 0;
  }

  snapshot() {
    const now = Date.now();
    const members = this.room ? this.memberList() : [];
    return {
      ok: true, serverTime: now, mode: "relay",
      room: this.room ? { ...this.room } : null,
      members,
      onlineCount: members.filter((m) => now - (m.updatedAt || 0) < STALE_MS).length,
      restrooms: this.restrooms.filter((r) => r.status !== "hidden"),
      cameras: SAMPLE_CAMERAS,
      relay: { ...this.status },
      voiceInRoom: members.filter((m) => now - (m.updatedAt || 0) < STALE_MS && m.voice && m.voice.in).map((m) => m.name || m.from),
    };
  }

  // 1차 app.js 호환용
  async getState() { return this.snapshot(); }

  /* ── 채팅 ── */
  async sendChat(text) {
    const txt = String(text || "").trim().slice(0, 500);
    if (!txt || !this.room) return null;
    const msg = { t: "c", id: uid("m"), from: this.profile.id, name: this.profile.name, text: txt, at: Date.now() };
    this._onChat(msg, true);
    await this.pool.publishJson(msg);
    return msg;
  }

  _onChat(p, mine = false) {
    if (!this.room) return;
    if (this.messages.some((m) => m.id === p.id)) return;
    const m = { kind: "chat", id: p.id, from: p.from, name: p.name || "라이더", text: String(p.text || "").slice(0, 500), at: p.at || Date.now(), mine: p.from === this.profile.id };
    this.messages.push(m);
    this.messages.sort((a, b) => a.at - b.at);
    this._saveMessages();
    this._emit("message", m);
  }

  /* ── 음식점/픽업지 핀 ── */
  async sendPin({ label, lat, lng, kind = "restaurant", note = "" }) {
    if (!this.room) return null;
    const p = {
      t: "pin", id: uid("pin"), from: this.profile.id, name: this.profile.name, at: Date.now(),
      label: String(label || "공유 위치").trim().slice(0, 40), lat: Number(lat), lng: Number(lng),
      kind: kind === "pickup" ? "pickup" : kind === "place" ? "place" : "restaurant",
      note: String(note || "").trim().slice(0, 80),
    };
    this._onPin(p, true);
    await this.pool.publishJson(p);
    return p;
  }

  _onPin(p, mine = false) {
    if (!this.room) return;
    if (this.messages.some((m) => m.id === p.id)) return;
    if (!(typeof p.lat === "number" && typeof p.lng === "number")) return;
    const m = {
      kind: "pin", id: p.id, from: p.from, name: p.name || "라이더", at: p.at || Date.now(),
      label: String(p.label || "공유 위치").slice(0, 40), lat: p.lat, lng: p.lng,
      pinKind: ["restaurant", "pickup", "place"].includes(p.kind) ? p.kind : "restaurant",
      note: String(p.note || "").slice(0, 80), mine: p.from === this.profile.id,
    };
    this.messages.push(m);
    this.messages.sort((a, b) => a.at - b.at);
    this._saveMessages();
    this._emit("message", m);
  }

  /* ── 무전기 음성 메시지 (녹음 후 전송) ── */
  async sendVoice(blob, durSec, mime) {
    if (!this.room || !blob || !blob.size) return null;
    const buf = new Uint8Array(await blob.arrayBuffer());
    const b64 = b64FromBytes(buf);
    const id = uid("v");
    const n = Math.ceil(b64.length / CHUNK_CHARS);
    const meta = { t: "v", id, from: this.profile.id, name: this.profile.name, at: Date.now(), dur: Math.max(0.2, Math.round((durSec || 1) * 10) / 10), mime: mime || blob.type || "audio/webm", n, size: blob.size };
    // 로컬에 먼저 표시 (내가 보낸 음성은 바로 재생 가능)
    this.voiceMsgs.set(id, { meta, parts: new Array(n), got: n });
    this._onVoiceMeta(meta, true, blob);
    await this.pool.publishJson(meta);
    for (let i = 0; i < n; i++) {
      const data = b64.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS);
      await this.pool.publishJson({ t: "vc", id, i, data });
      await new Promise((r) => setTimeout(r, 25));
    }
    return id;
  }

  _onVoiceMeta(p, mine = false, localBlob = null) {
    if (!this.room) return;
    if (!mine && p.from && p.from !== this.profile.id) {
      // v4.0.4: 무전 음성이 도착하면 보낸 라이더 핀 위 🔊 말풍선을 잠깐(음성 길이만큼) 띄운다
      const durMs = Math.min(12000, Math.max(2000, (Number(p.dur) || 3) * 1000));
      this.speakingUntil.set(p.from, Date.now() + durMs);
      this._emit("state", this.snapshot());
      this._scheduleSpeakExpiry();
    }
    if (this.messages.some((m) => m.id === p.id && m.kind === "voice")) return;
    const rec = { meta: p, parts: new Array(p.n || 0), got: 0 };
    this.voiceMsgs.set(p.id, rec);
    const m = {
      kind: "voice", id: p.id, from: p.from, name: p.name || "라이더", at: p.at || Date.now(),
      dur: p.dur || 1, mime: p.mime || "audio/webm", n: p.n || 0, url: null, loading: !localBlob,
      mine: p.from === this.profile.id,
    };
    this.messages.push(m);
    this.messages.sort((a, b) => a.at - b.at);
    this._emit("message", m);
    if (localBlob) this._finishVoice(m.id, localBlob);
  }

  _onVoiceChunk(p) {
    const rec = this.voiceMsgs.get(p.id);
    if (!rec) return;
    if (rec.parts[p.i] != null) return;
    rec.parts[p.i] = p.data;
    rec.got += 1;
    if (rec.got >= rec.meta.n) {
      try {
        const all = rec.parts.join("");
        const blob = new Blob([bytesFromB64(all)], { type: rec.meta.mime || "audio/webm" });
        this._finishVoice(p.id, blob);
      } catch (e) { /* ignore */ }
    }
  }

  _finishVoice(id, blob) {
    const m = this.messages.find((x) => x.id === id && x.kind === "voice");
    if (!m) return;
    try {
      m.url = URL.createObjectURL(blob);
      m.loading = false;
      this._emit("message-update", m);
    } catch (e) { /* ignore */ }
  }

  /* ── 실시간 음성방 (세그먼트 스트리밍) ── */
  static voiceSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }

  _pickMime() {
    const cands = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    for (const c of cands) {
      try { if (window.MediaRecorder.isTypeSupported(c)) return c; } catch (e) { /* ignore */ }
    }
    return "";
  }

  async startVoiceRoom() {
    if (this.voice.in) return;
    if (!RealtimeBackend.voiceSupported()) throw new Error("이 브라우저는 음성 채팅을 지원하지 않아요.");
    // v4.0.4: AI 노이즈 캔슬링(200Hz~3.5kHz 풍절음 필터 + RNNoise) 마이크 스트림
    const fx = await openMicStream();
    const stream = fx.stream;
    this.voice.fx = fx;
    this.voice.stream = stream;
    this.voice.in = true;
    this.voice.muted = false;
    this.voice.seq = 0;
    this.voice.mime = this._pickMime() || "audio/webm";
    this._bindVoiceActivity();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AC();
      if (this.audioCtx.state === "suspended") await this.audioCtx.resume();
    } catch (e) { /* ignore */ }
    this._emit("voice", { in: true, muted: false });
    // v4.0.4: 다자간 음성통화 시작 → 스피커폰/블루투스 오디오 라우팅 적용 (MODE_IN_COMMUNICATION)
    try { applyVoiceAudio(); } catch (e) { /* ignore */ }
    await this._broadcastVoiceState();
    this._sendPresence(true);
    this._liveStopped = false;
    this._liveLoop();
  }

  setVoiceMute(muted) {
    if (!this.voice.in) return;
    this.voice.muted = !!muted;
    if (this.voice.stream) setMicMuted(this.voice.stream, this.voice.muted);
    if (this.voice.muted) this._onSelfSpeaking(false, 0);
    this._emit("voice", { in: true, muted: this.voice.muted });
    this._broadcastVoiceState();
    if (!muted) { this._liveStopped = false; this._liveLoop(); }
  }

  stopVoiceRoom() {
    if (!this.voice.in) return;
    this.voice.in = false;
    this.voice.muted = false;
    this._stopLiveRec();
    this._unbindVoiceActivity();
    if (this.voice.stream) stopMicStream(this.voice.stream);
    this.voice.stream = null;
    this.voice.fx = null;
    try { stopVoiceAudio(); } catch (e) { /* ignore */ }
    this._emit("voice", { in: false, muted: false });
    this._broadcastVoiceState();
    this._sendPresence(true);
    this._emit("state", this.snapshot());
  }

  async _broadcastVoiceState() {
    if (!this.room) return;
    await this.pool.publishJson({ t: "vs", from: this.profile.id, name: this.profile.name, in: !!this.voice.in, muted: !!this.voice.muted, at: Date.now() });
  }

  _onVoiceState(p) {
    const m = this.members.get(p.from);
    if (m) {
      m.voice = { in: !!p.in, muted: !!p.muted };
      if (!p.in) this.speakingUntil.delete(p.from);
      this._emit("state", this.snapshot());
      this._scheduleSpeakExpiry();
    }
  }

  _stopLiveRec() {
    this._liveStopped = true;
    clearTimeout(this._liveTimer);
    if (this._liveRec) {
      try { if (this._liveRec.state !== "inactive") this._liveRec.stop(); } catch (e) { /* ignore */ }
      this._liveRec = null;
    }
  }

  _liveLoop() {
    if (!this.voice.in || this.voice.muted || this._liveStopped) return;
    const stream = this.voice.stream;
    if (!stream) return;
    let rec;
    try { rec = new MediaRecorder(stream, { mimeType: this.voice.mime, audioBitsPerSecond: 24000 }); }
    catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { return; } }
    this._liveRec = rec;
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      this._liveRec = null;
      if (!chunks.length) { if (!this._liveStopped && this.voice.in && !this.voice.muted) this._liveTimer = setTimeout(() => this._liveLoop(), 60); return; }
      const blob = new Blob(chunks, { type: rec.mimeType || this.voice.mime });
      if (this.voice.in && !this.voice.muted && !this._liveStopped) {
        try {
          const buf = new Uint8Array(await blob.arrayBuffer());
          const data = b64FromBytes(buf);
          await this.pool.publishJson({ t: "vl", from: this.profile.id, name: this.profile.name, seq: this.voice.seq++, dur: VOICE_SEG_MS, mime: rec.mimeType || this.voice.mime, data });
          this.voiceStats.sent += 1;
        } catch (e) { /* ignore */ }
      }
      if (!this._liveStopped && this.voice.in && !this.voice.muted) this._liveTimer = setTimeout(() => this._liveLoop(), 20);
    };
    try {
      rec.start();
      this._liveTimer = setTimeout(() => { try { if (rec.state !== "inactive") rec.stop(); } catch (e) { /* ignore */ } }, VOICE_SEG_MS);
    } catch (e) { /* ignore */ }
  }

  _onVoiceLive(p) {
    if (!this.voice.in) return; // 음성방에 참여 중일 때만 재생
    this.lastHeard.set(p.from, Date.now());
    this.voiceStats.recv += 1;
    if (!this.audioCtx) return;
    try {
      const bytes = bytesFromB64(p.data);
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      this.audioCtx.decodeAudioData(buf).then((audioBuf) => {
        const ctx = this.audioCtx;
        if (!ctx || ctx.state !== "running") return;
        let when = this.playQueue.get(p.from) || 0;
        const now = ctx.currentTime;
        if (when < now + 0.03) when = now + 0.05;
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        // v4.0.5: 발신자별 GainNode — 개별 음량/음소거 독립 제어
        let gainNode = this.voiceGains.get(p.from);
        if (!gainNode) {
          gainNode = ctx.createGain();
          gainNode.gain.value = this.voiceVolumes.has(p.from) ? this.voiceVolumes.get(p.from) : 1;
          gainNode.connect(ctx.destination);
          this.voiceGains.set(p.from, gainNode);
        }
        src.connect(gainNode);
        src.start(when);
        this.playQueue.set(p.from, when + audioBuf.duration);
      }).catch(() => { /* 디코드 실패 무시 */ });
    } catch (e) { /* ignore */ }
  }

  /* v4.0.5: 디스코드식 참여자별 개별 음량 (0~1 · 0이면 개별 음소거) */
  setParticipantVolume(id, vol) {
    if (!id) return 1;
    const v = Math.max(0, Math.min(1, Number(vol)));
    this.voiceVolumes.set(id, v);
    const g = this.voiceGains.get(id);
    if (g) { try { g.gain.value = v; } catch (e) { /* ignore */ } }
    return v;
  }
  getParticipantVolume(id) { return this.voiceVolumes.has(id) ? this.voiceVolumes.get(id) : 1; }
  voiceVolumeState() {
    const out = {};
    for (const [id, v] of this.voiceVolumes) out[id] = v;
    return out;
  }

  /* ── 음성 메시지 재생 (디코딩 후 스피커) ── */
  async playVoiceMessage(msg) {
    if (!msg || !msg.url) return false;
    try {
      if (!this.audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; this.audioCtx = new AC(); }
      if (this.audioCtx.state === "suspended") await this.audioCtx.resume();
      const res = await fetch(msg.url);
      const buf = await res.arrayBuffer();
      const audioBuf = await this.audioCtx.decodeAudioData(buf);
      const src = this.audioCtx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(this.audioCtx.destination);
      src.start();
      this._emit("voice-play", { id: msg.id, dur: audioBuf.duration });
      return true;
    } catch (e) {
      // 폴백: <audio> 태그 재생
      try { const a = new Audio(msg.url); await a.play(); return true; } catch (e2) { return false; }
    }
  }

  /* ── 화장실 (같은 방 라이더와 동기화) ── */
  _cleanRest(r) {
    return {
      id: r.id, name: r.name, building: r.building || "", floor: r.floor || "", category: r.category,
      sourceType: r.sourceType, sourcePlace: r.sourcePlace || "", sourceNote: r.sourceNote || "",
      lat: r.lat, lng: r.lng, password: r.password, accessNote: r.accessNote || "",
      authorId: r.authorId, authorName: r.authorName, status: r.status,
      verifiedById: r.verifiedById || null, verifiedByName: r.verifiedByName || null, verifiedAt: r.verifiedAt || null,
      verifications: Array.isArray(r.verifications) ? r.verifications.slice() : [],
      changePw: r.changePw || null, changeById: r.changeById || null, changeByName: r.changeByName || null,
      changeAt: r.changeAt || null, changeNote: r.changeNote || "",
      hiddenReason: r.hiddenReason || null, hiddenNote: r.hiddenNote || "", hiddenAt: r.hiddenAt || null, hiddenByName: r.hiddenByName || null,
      createdAt: r.createdAt, sample: !!r.sample, events: r.events || [],
      updatedAt: r.updatedAt || r.verifiedAt || r.createdAt || Date.now(),
    };
  }

  /* v4.0.5: 화장실 변경은 방 코드와 무관한 전국 공용 채널로 발행 (전국 모든 라이더가 동일 DB 공유) */
  async _publishRestroom(r) {
    if (!this.pool) return;
    await this.pool.publishGlobalJson({ t: "r", rest: this._cleanRest(r), at: Date.now() });
  }

  _applyRestroom(r) {
    if (!r || !r.id) return false;
    const cur = this.restrooms.find((x) => x.id === r.id);
    if (cur && (cur.updatedAt || 0) >= (r.updatedAt || 0)) return false;
    if (cur) Object.assign(cur, r);
    else this.restrooms.push(r);
    this._saveRestrooms();
    this._emit("state", this.snapshot());
    return true;
  }

  _onRestroomSync(p) {
    const r = p.rest;
    if (!r || !r.id) return;
    this._applyRestroom(r);
  }

  /* v4.0.5 진단: 전국 공용 화장실 채널 상태 */
  globalRestroomStatus() {
    return { channel: GLOBAL_REST_TAG, subscribed: !!(this.pool && this.pool.globalStarted), received: (this.pool && this.pool.globalCount) || 0, count: this.restrooms.length };
  }

  _onHistory(p) {
    if (p.music && p.music.vid) { this.music = p.music; this._emit("music", p.music); }
    if (Array.isArray(p.items)) {
      for (const it of p.items) {
        if (it.t === "c") this._onChat(it);
        else if (it.t === "pin") this._onPin(it);
      }
    }
    if (Array.isArray(p.rests)) {
      for (const r of p.rests) {
        if (!r || !r.id) continue;
        const cur = this.restrooms.find((x) => x.id === r.id);
        if (!cur || (cur.updatedAt || 0) < (r.updatedAt || 0)) {
          if (cur) Object.assign(cur, r); else this.restrooms.push(r);
        }
      }
      this._saveRestrooms();
      this._emit("state", this.snapshot());
    }
  }

  async addRestroom(data, actor) {
    const errors = validateRestroom(data);
    if (errors.length) throw new Error(errors[0]);
    const now = Date.now();
    const item = {
      id: uid("rest"), ...cleanRestroomPayload(data),
      authorId: actor.id, authorName: actor.name, status: "pending",
      createdAt: now, updatedAt: now, sample: false,
      events: [{ type: "create", by: actor.id, name: actor.name, at: now }],
    };
    this.restrooms.unshift(item);
    this._saveRestrooms();
    this._emit("state", this.snapshot());
    await this._publishRestroom(item);
    return { ok: true, restroom: item };
  }
  _findRest(id) {
    const r = this.restrooms.find((x) => x.id === id);
    if (!r) throw new Error("화장실 정보를 찾을 수 없어요.");
    return r;
  }
  async verifyRestroom(id, actor) {
    // v4.0.5: 다른 라이더 10명 이상 교차인증 시 정식 인정 (지인 담합·허위 제보는 환수)
    const r = this._findRest(id);
    if (r.status !== "pending") throw new Error("지금은 확인 대기 상태가 아니에요.");
    if (r.authorId === actor.id) throw new Error("내가 올린 화장실은 다른 라이더 10명이 확인해야 정식 인정돼요.");
    r.verifications = Array.isArray(r.verifications) ? r.verifications : [];
    if (r.verifications.some((v) => v.id === actor.id)) throw new Error("이미 교차인증에 참여했어요.");
    const now = Date.now();
    r.verifications.push({ id: actor.id, name: actor.name, at: now });
    (r.events = r.events || []).push({ type: "verify", by: actor.id, name: actor.name, at: now });
    r.updatedAt = Math.max(now, (r.updatedAt || 0) + 1); // 같은 ms 연속 인증도 병합되도록 단조 증가
    if (r.verifications.length >= 10) { r.status = "verified"; r.verifiedById = actor.id; r.verifiedByName = actor.name; r.verifiedAt = now; }
    this._saveRestrooms(); this._emit("state", this.snapshot());
    await this._publishRestroom(r);
    return { ok: true, restroom: r, verifyCount: r.verifications.length, needCount: 10, verified: r.status === "verified" };
  }
  async requestChange(id, newPw, note, actor) {
    const r = this._findRest(id);
    if (r.status !== "verified") throw new Error("인증 완료된 화장실만 번호 변경을 요청할 수 있어요.");
    if (!newPw || String(newPw).trim().length < 2) throw new Error("바뀐 비밀번호를 입력해주세요.");
    const now = Date.now();
    r.status = "change_pending"; r.changePw = String(newPw).trim().slice(0, 12);
    r.changeById = actor.id; r.changeByName = actor.name; r.changeAt = now; r.changeNote = String(note || "").slice(0, 80); r.updatedAt = now;
    (r.events = r.events || []).push({ type: "change_request", by: actor.id, name: actor.name, note: r.changeNote, at: now });
    this._saveRestrooms(); this._emit("state", this.snapshot());
    await this._publishRestroom(r);
    return { ok: true, restroom: r };
  }
  async confirmChange(id, actor) {
    const r = this._findRest(id);
    if (r.status !== "change_pending") throw new Error("지금은 수정 확인 중 상태가 아니에요.");
    if (r.changeById === actor.id) throw new Error("바뀐 번호를 요청한 라이더 본인은 확인할 수 없어요. 다른 라이더가 확인해야 해요.");
    const now = Date.now();
    r.password = r.changePw; r.status = "verified";
    r.verifiedById = actor.id; r.verifiedByName = actor.name; r.verifiedAt = now; r.updatedAt = now;
    (r.events = r.events || []).push({ type: "change_verified", by: actor.id, name: actor.name, note: "바뀐 번호 확인", at: now });
    r.changePw = null; r.changeById = null; r.changeByName = null; r.changeAt = null; r.changeNote = "";
    this._saveRestrooms(); this._emit("state", this.snapshot());
    await this._publishRestroom(r);
    return { ok: true, restroom: r };
  }
  async reportRestroom(id, reason, note, actor) {
    const r = this._findRest(id);
    const now = Date.now();
    r.status = "hidden"; r.hiddenReason = reason; r.hiddenNote = String(note || "").slice(0, 100);
    r.hiddenAt = now; r.hiddenById = actor.id; r.hiddenByName = actor.name; r.updatedAt = now;
    (r.events = r.events || []).push({ type: "report", by: actor.id, name: actor.name, reason, note: r.hiddenNote, at: now });
    this._saveRestrooms(); this._emit("state", this.snapshot());
    await this._publishRestroom(r);
    return { ok: true, restroom: r };
  }
}

export const RELAY_URLS = RELAYS;
