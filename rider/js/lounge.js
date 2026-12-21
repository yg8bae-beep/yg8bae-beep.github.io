/* 맥시멈 라이더 v4.0.1 — 전국·지역별 익명 라이더 라운지 (공용 Nostr 릴레이 · 서버비 0원)
 *  · 채널 토픽: mxm-lounge-all(전국), mxm-lounge-seoul-gangnam / seoul-songpa / seoul-gangbuk / seoul-gangseo,
 *    gyeonggi, incheon, busan, daegu, daejeon, gwangju
 *  · 방 코드 암호화 없이 공개 채널(익명 닉네임·현재 지역 배지)로 가볍게 소통 — 차단/신고는 로컬에서 즉시 숨김
 *  · 릴레이 연결·서명은 기존 realtime.js 의 Nostr(secp256k1) 기기 키를 그대로 재사용한다 */
const RELAYS = ["wss://nos.lol", "wss://relay.primal.net", "wss://relay.snort.social", "wss://nostr.mom"];
const KIND = 20001;
const LS_PRIV = "rider_relay_key_v2";
const LS_NICK = "rider_lounge_nick_v1";
const LS_MSGS = (t) => `rider_lounge_msgs_v1_${t}`;
const LS_BLOCK = "rider_lounge_block_v1";
const LS_REPORT = "rider_lounge_report_v1";

export const LOUNGE_TOPICS = [
  { id: "all", tag: "mxm-lounge-all", label: "전국 라운지", region: "대한민국" },
  { id: "seoul-gangnam", tag: "mxm-lounge-seoul-gangnam", label: "서울 강남", region: "서울 강남" },
  { id: "seoul-songpa", tag: "mxm-lounge-seoul-songpa", label: "서울 송파", region: "서울 송파" },
  { id: "seoul-gangbuk", tag: "mxm-lounge-seoul-gangbuk", label: "서울 강북", region: "서울 강북" },
  { id: "seoul-gangseo", tag: "mxm-lounge-seoul-gangseo", label: "서울 강서", region: "서울 강서" },
  { id: "gyeonggi", tag: "mxm-lounge-gyeonggi", label: "경기", region: "경기" },
  { id: "incheon", tag: "mxm-lounge-incheon", label: "인천", region: "인천" },
  { id: "busan", tag: "mxm-lounge-busan", label: "부산", region: "부산" },
  { id: "daegu", tag: "mxm-lounge-daegu", label: "대구", region: "대구" },
  { id: "daejeon", tag: "mxm-lounge-daejeon", label: "대전", region: "대전" },
  { id: "gwangju", tag: "mxm-lounge-gwangju", label: "광주", region: "광주" },
  { id: "jeju", tag: "mxm-lounge-jeju", label: "제주", region: "제주" }, // v4.0.5: 제주도 지역 채널 추가
];
export const LOUNGE_TOPIC_MAP = Object.fromEntries(LOUNGE_TOPICS.map((t) => [t.id, t]));

function loadPrivKey() {
  let hex = null;
  try { hex = localStorage.getItem(LS_PRIV); } catch (e) { /* ignore */ }
  if (!hex || !/^[0-9a-f]{64}$/.test(hex)) {
    const priv = window.nobleSecp256k1.utils.randomPrivateKey();
    hex = Array.from(priv).map((b) => b.toString(16).padStart(2, "0")).join("");
    try { localStorage.setItem(LS_PRIV, hex); } catch (e) { /* ignore */ }
  }
  return hex;
}
function bytesToHex(u8) { let s = ""; for (let i = 0; i < u8.length; i += 1) s += u8[i].toString(16).padStart(2, "0"); return s; }
const randNick = () => `라이더${Math.floor(1000 + Math.random() * 9000)}`;
export function loungeNickname() {
  try { const n = localStorage.getItem(LS_NICK); if (n) return n; } catch (e) { /* ignore */ }
  const n = randNick();
  try { localStorage.setItem(LS_NICK, n); } catch (e) { /* ignore */ }
  return n;
}
export function setLoungeNickname(n) { try { localStorage.setItem(LS_NICK, String(n || "").slice(0, 16)); } catch (e) { /* ignore */ } }
export function loungeBlocked() { try { return new Set(JSON.parse(localStorage.getItem(LS_BLOCK) || "[]")); } catch (e) { return new Set(); } }
export function loungeBlock(pubkey) { const b = loungeBlocked(); b.add(pubkey); try { localStorage.setItem(LS_BLOCK, JSON.stringify(Array.from(b).slice(-200))); } catch (e) { /* ignore */ } }
export function loungeReports() { try { return JSON.parse(localStorage.getItem(LS_REPORT) || "[]"); } catch (e) { return []; } }
export function loungeReport(ev, reason = "불편한 메시지") {
  const list = loungeReports();
  list.unshift({ at: Date.now(), id: ev.id, pubkey: ev.pubkey, text: (ev.content || "").slice(0, 80), reason });
  try { localStorage.setItem(LS_REPORT, JSON.stringify(list.slice(0, 100))); } catch (e) { /* ignore */ }
}

export class LoungeClient {
  constructor({ onMessage, onStatus } = {}) {
    this.onMessage = onMessage || (() => {});
    this.onStatus = onStatus || (() => {});
    this.sockets = new Map();
    this.tag = null;
    this.subId = null;
    this.seen = new Set();
    this.started = false;
    this.me = loungeNickname();
  }

  start() {
    if (this.started) return;
    this.started = true;
    RELAYS.forEach((url) => this._connect(url));
  }
  _connect(url) {
    let rec = this.sockets.get(url);
    if (!rec) { rec = { ws: null, state: "connecting", retry: 0, url, timer: null }; this.sockets.set(url, rec); }
    if (rec.ws && (rec.ws.readyState === 0 || rec.ws.readyState === 1)) return;
    let ws;
    try { ws = new WebSocket(url); } catch (e) { this._retry(rec); return; }
    rec.ws = ws; rec.state = "connecting";
    ws.onopen = () => { rec.state = "open"; rec.retry = 0; if (this.tag) this._sendSub(url); this._status(); };
    ws.onmessage = (m) => {
      let arr; try { arr = JSON.parse(m.data); } catch (e) { return; }
      if (!Array.isArray(arr) || arr[0] !== "EVENT" || !arr[2] || !arr[2].id) return;
      const ev = arr[2];
      if (this.seen.has(ev.id)) return;
      this.seen.add(ev.id);
      if (this.seen.size > 3000) this.seen = new Set(Array.from(this.seen).slice(-1500));
      let p = null;
      try { p = JSON.parse(ev.content); } catch (e) { p = null; }
      if (p && p.t === "lounge") this.onMessage({ ...p, id: ev.id, pubkey: ev.pubkey, created_at: ev.created_at });
    };
    ws.onclose = () => { rec.state = "closed"; this._status(); this._retry(rec); };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* ignore */ } };
  }
  _retry(rec) {
    if (rec.timer) return;
    rec.retry += 1;
    rec.timer = setTimeout(() => { rec.timer = null; this._connect(rec.url); }, Math.min(15000, 800 * rec.retry));
  }
  _status() {
    let open = 0;
    for (const r of this.sockets.values()) if (r.state === "open") open += 1;
    this.onStatus({ open, total: RELAYS.length });
  }
  _sendSub(url) {
    const rec = this.sockets.get(url);
    if (!rec || !rec.ws || rec.ws.readyState !== 1 || !this.tag) return;
    const since = Math.floor(Date.now() / 1000) - 120;
    try { rec.ws.send(JSON.stringify(["REQ", this.subId, { kinds: [KIND], "#t": [this.tag], since, limit: 60 }])); } catch (e) { /* ignore */ }
  }
  subscribe(tag) {
    this.start();
    if (this.tag === tag) return;
    if (this.tag && this.subId) {
      for (const rec of this.sockets.values()) if (rec.ws && rec.ws.readyState === 1) { try { rec.ws.send(JSON.stringify(["CLOSE", this.subId])); } catch (e) { /* ignore */ } }
    }
    this.tag = tag;
    this.subId = "l" + Math.random().toString(36).slice(2, 10);
    for (const url of this.sockets.keys()) this._sendSub(url);
  }
  unsubscribe() { this.subscribe(""); this.tag = null; }
  async _sign(content) {
    const priv = loadPrivKey();
    const pub = window.nobleSecp256k1.schnorr.getPublicKey(priv);
    const created = Math.floor(Date.now() / 1000);
    const tags = [["t", this.tag]];
    const ser = JSON.stringify([0, pub, created, KIND, tags, content]);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ser));
    const eid = bytesToHex(new Uint8Array(digest));
    const sig = await window.nobleSecp256k1.schnorr.sign(eid, priv);
    return { id: eid, pubkey: pub, created_at: created, kind: KIND, tags, content, sig: typeof sig === "string" ? sig : bytesToHex(sig) };
  }
  async send(text, { nick, region, topic } = {}) {
    if (!this.tag) return false;
    const payload = { t: "lounge", tag: this.tag, topic: topic || this.tag, nick: (nick || this.me || "라이더").slice(0, 16), region: (region || "").slice(0, 20), text: String(text || "").trim().slice(0, 300), at: Date.now() };
    if (!payload.text) return false;
    const ev = await this._sign(JSON.stringify(payload));
    const raw = JSON.stringify(["EVENT", ev]);
    let sent = 0;
    for (const rec of this.sockets.values()) if (rec.ws && rec.ws.readyState === 1) { try { rec.ws.send(raw); sent += 1; } catch (e) { /* ignore */ } }
    // 내가 보낸 메시지도 즉시 표시
    this.onMessage({ ...payload, id: ev.id, pubkey: ev.pubkey, created_at: ev.created_at, mine: true });
    return sent > 0;
  }
}

export function loadLoungeMessages(tag) {
  try { const arr = JSON.parse(localStorage.getItem(LS_MSGS(tag)) || "[]"); return Array.isArray(arr) ? arr : []; } catch (e) { return []; }
}
export function saveLoungeMessages(tag, list) {
  try { localStorage.setItem(LS_MSGS(tag), JSON.stringify(list.slice(-120))); } catch (e) { /* ignore */ }
}
