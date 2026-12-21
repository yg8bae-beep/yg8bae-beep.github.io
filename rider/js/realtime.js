/* 맥시멈 라이더 2차 — 실시간 릴레이 백엔드
 * 0원 · 회원가입 없는 공용 Nostr 릴레이(WSS 443)로 방(room) 단위 실시간 메시지를 중계한다.
 *  - 방 코드로 만든 AES-GCM 키로 내용을 암호화해 전송(릴레이·제3자는 내용을 읽을 수 없음)
 *  - 위치/주행상태(presence), 단체·1:1 채팅, 음식점/픽업지 핀, 무전기 음성 메시지, 실시간 음성방(세그먼트 오디오)
 *  - 화장실 정보도 같은 방 라이더끼리 동기화
 */
import { uid, haversineKm, colorFor } from "./util.js";
import { SAMPLE_CAMERAS, buildSampleRestrooms, CATEGORY_LABEL, SOURCE_LABEL, RESIDENCE_BLOCKLIST } from "./sample.js";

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

/* ───────── 암호화(방 코드 기반 AES-GCM) ───────── */
const keyCache = new Map();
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
async function encryptJSON(key, obj) {
  const enc = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)));
  return `m2.${b64FromBytes(iv)}.${b64FromBytes(new Uint8Array(ct))}`;
}
async function decryptJSON(key, text) {
  if (typeof text !== "string" || !text.startsWith("m2.")) return null;
  const parts = text.split(".");
  if (parts.length !== 3) return null;
  try {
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
    const content = await encryptJSON(key, obj);
    const ev = await this._sign(content);
    const raw = JSON.stringify(["EVENT", ev]);
    for (const rec of this.sockets.values()) {
      if (rec.ws && rec.ws.readyState === 1) {
        try { rec.ws.send(raw); } catch (e) { /* ignore */ }
      }
    }
  }

  async _sign(content) {
    const pub = this.pubHex;
    const created = Math.floor(Date.now() / 1000);
    const tags = [["t", this.tag]];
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
    this._liveRec = null;
    this._liveTimer = null;
    this._liveStopped = false;
    this.frameURLs = [];
    this._loadRestrooms();
    this.pool = new RelayPool({
      onEvent: (ev, url) => this._onRelayEvent(ev, url),
      onStatus: (st) => { this.status = st; this._emit("status", st); },
    });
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
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(LS_REST) || "null"); } catch (e) { saved = null; }
    if (saved && Array.isArray(saved.restrooms) && saved.restrooms.length) this.restrooms = saved.restrooms;
    else this.restrooms = buildSampleRestrooms().map((r) => ({ ...r, updatedAt: r.verifiedAt || r.createdAt || Date.now() }));
  }
  _saveRestrooms() {
    try { localStorage.setItem(LS_REST, JSON.stringify({ restrooms: this.restrooms })); } catch (e) { /* ignore */ }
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
      .filter((m) => ["chat", "pin", "tip", "game", "meal"].includes(m.kind))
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
    if (this.voice.stream) {
      try { this.voice.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
    }
    this.voice = { in: false, muted: false, seq: 0, stream: null, mutedAt: 0 };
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
    this.members.set(p.from, { ...p, me: isMe || p.from === this.profile.id });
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
    if (items.length || rests.length) {
      await this.pool.publishJson({ t: "h", to, items, rests });
    }
  }

  /* ── 릴레이 수신 처리 ── */
  async _onRelayEvent(ev) {
    if (!this.key || !this.room) return;
    let p = await decryptJSON(this.key, ev.content);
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
        voice: { in: !!this.voice.in, muted: !!this.voice.muted }, color: "#E5B935",
      });
    }
    return list.map((m) => ({
      ...m,
      id: m.from || m.id,
      me: m.from === this.profile.id,
      color: m.from === this.profile.id ? "#E5B935" : colorFor(m.name || m.from),
      updatedAt: m.at || 0,
      online: isOnlineAt(m, Date.now()),
    }));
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
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.voice.stream = stream;
    this.voice.in = true;
    this.voice.muted = false;
    this.voice.seq = 0;
    this.voice.mime = this._pickMime() || "audio/webm";
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AC();
      if (this.audioCtx.state === "suspended") await this.audioCtx.resume();
    } catch (e) { /* ignore */ }
    this._emit("voice", { in: true, muted: false });
    await this._broadcastVoiceState();
    this._sendPresence(true);
    this._liveStopped = false;
    this._liveLoop();
  }

  setVoiceMute(muted) {
    if (!this.voice.in) return;
    this.voice.muted = !!muted;
    if (this.voice.stream) this.voice.stream.getAudioTracks().forEach((t) => { t.enabled = !muted; });
    this._emit("voice", { in: true, muted: this.voice.muted });
    this._broadcastVoiceState();
    if (!muted) { this._liveStopped = false; this._liveLoop(); }
  }

  stopVoiceRoom() {
    if (!this.voice.in) return;
    this.voice.in = false;
    this.voice.muted = false;
    this._stopLiveRec();
    if (this.voice.stream) {
      try { this.voice.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
    }
    this.voice.stream = null;
    this._emit("voice", { in: false, muted: false });
    this._broadcastVoiceState();
    this._sendPresence(true);
  }

  async _broadcastVoiceState() {
    if (!this.room) return;
    await this.pool.publishJson({ t: "vs", from: this.profile.id, name: this.profile.name, in: !!this.voice.in, muted: !!this.voice.muted, at: Date.now() });
  }

  _onVoiceState(p) {
    const m = this.members.get(p.from);
    if (m) {
      m.voice = { in: !!p.in, muted: !!p.muted };
      this._emit("state", this.snapshot());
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
        src.connect(ctx.destination);
        src.start(when);
        this.playQueue.set(p.from, when + audioBuf.duration);
      }).catch(() => { /* 디코드 실패 무시 */ });
    } catch (e) { /* ignore */ }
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
      changePw: r.changePw || null, changeById: r.changeById || null, changeByName: r.changeByName || null,
      changeAt: r.changeAt || null, changeNote: r.changeNote || "",
      hiddenReason: r.hiddenReason || null, hiddenNote: r.hiddenNote || "", hiddenAt: r.hiddenAt || null, hiddenByName: r.hiddenByName || null,
      createdAt: r.createdAt, sample: !!r.sample, events: r.events || [],
      updatedAt: r.updatedAt || r.verifiedAt || r.createdAt || Date.now(),
    };
  }

  async _publishRestroom(r) {
    if (!this.room) return;
    await this.pool.publishJson({ t: "r", rest: this._cleanRest(r) });
  }

  _onRestroomSync(p) {
    const r = p.rest;
    if (!r || !r.id) return;
    const cur = this.restrooms.find((x) => x.id === r.id);
    if (cur && (cur.updatedAt || 0) >= (r.updatedAt || 0)) return;
    if (cur) Object.assign(cur, r);
    else this.restrooms.push(r);
    this._saveRestrooms();
    this._emit("state", this.snapshot());
  }

  _onHistory(p) {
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
    const r = this._findRest(id);
    if (r.status !== "pending") throw new Error("지금은 확인 대기 상태가 아니에요.");
    if (r.authorId === actor.id) throw new Error("내가 올린 화장실은 다른 라이더 1명이 확인해야 인증 완료돼요.");
    const now = Date.now();
    r.status = "verified"; r.verifiedById = actor.id; r.verifiedByName = actor.name; r.verifiedAt = now; r.updatedAt = now;
    (r.events = r.events || []).push({ type: "verify", by: actor.id, name: actor.name, at: now });
    this._saveRestrooms(); this._emit("state", this.snapshot());
    await this._publishRestroom(r);
    return { ok: true, restroom: r };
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
