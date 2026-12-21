/* 맥시멈 라이더 v3.1 — 1:1 실시간 양방향 음성 통화 (WebRTC + Nostr 시그널링)
 *  - 같은 방 릴레이(방 코드 AES-GCM 암호화)로 초대/수락/거절/종료/SDP/ICE 신호를 주고받는다.
 *  - 실제 음성은 WebRTC(DTLS-SRTP) P2P 로 흐른다. 무료 공개 STUN 사용(회원가입·요금 없음).
 *  - 무전(PTT)·그룹 음성방과는 별개로, 전화처럼 벨이 울리고 받으면 바로 대화하는 통화.
 */
import { uid } from "./util.js";
/* v4.0.4: AI 노이즈 캔슬링(풍절음 억제) 마이크 스트림 */
import { openMicStream, stopMicStream, setMicMuted } from "./voicefx.js";
import { applyVoiceAudio, stopVoiceAudio, setSpeakerPref, getSpeakerState, initSpeaker } from "./speaker.js"; // v4.0.4: 스피커폰(AudioManager)

const LS_TURN = "rider_turn_v1";
const DEFAULT_ICE = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
  /* v4.0.4: LTE/5G 모바일 데이터(통신사 대칭형 NAT)에서도 음성 통화가 되도록 무료 공용 TURN 중계 추가.
   * 공용 OpenRelay(Metered) — 회원가입 없이 쓰는 오픈 릴레이. 사용량이 몰리면 설정에서 Metered 무료 티어 API 키나
   * 개인 TURN(coturn) 주소를 넣으면 그 서버를 우선 사용한다. */
  { urls: "turn:openrelay.metered.ca:80", username: "openrelayproject", credential: "openrelayproject" },
  { urls: "turn:openrelay.metered.ca:443", username: "openrelayproject", credential: "openrelayproject" },
  { urls: "turn:openrelay.metered.ca:443?transport=tcp", username: "openrelayproject", credential: "openrelayproject" },
];
const RING_TIMEOUT_MS = 45000;
const CALL_SIGNAL = "call";
let meteredIce = null;

export function loadTurnSettings() {
  try { return JSON.parse(localStorage.getItem(LS_TURN) || "null") || {}; } catch (e) { return {}; }
}
export function saveTurnSettings(cfg) {
  try { localStorage.setItem(LS_TURN, JSON.stringify(cfg || {})); } catch (e) { /* ignore */ }
  meteredIce = null;
}
/* Metered 무료 티어(월 20GB) — 앱 이름 + API 키를 넣으면 가까운 TURN 자격증명을 받아온다 */
export async function prefetchMeteredTurn() {
  const cfg = loadTurnSettings();
  if (!cfg.meteredApp || !cfg.meteredKey) { meteredIce = null; return null; }
  try {
    const url = `https://${encodeURIComponent(cfg.meteredApp)}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(cfg.meteredKey)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const arr = await res.json();
    if (Array.isArray(arr)) {
      meteredIce = arr.filter((x) => x && x.urls);
      return meteredIce;
    }
  } catch (e) { /* 실패 시 기본 무료 TURN 사용 */ }
  return null;
}
export function resolvedIceServers() {
  const out = [];
  const seen = new Set();
  const add = (s) => {
    if (!s || !s.urls) return;
    const k = JSON.stringify(s.urls) + "|" + (s.username || "");
    if (seen.has(k)) return;
    seen.add(k); out.push(s);
  };
  try { if (Array.isArray(window.__riderIceServers)) window.__riderIceServers.forEach(add); } catch (e) { /* ignore */ }
  const cfg = loadTurnSettings();
  if (cfg.customUrl) add({ urls: cfg.customUrl, username: cfg.customUser || undefined, credential: cfg.customCred || undefined });
  if (Array.isArray(meteredIce)) meteredIce.forEach(add);
  DEFAULT_ICE.forEach(add);
  return out;
}
export function iceConfigSummary() {
  const list = resolvedIceServers();
  let stun = 0, turn = 0;
  list.forEach((s) => {
    const urls = Array.isArray(s.urls) ? s.urls : [s.urls];
    urls.forEach((u) => {
      const x = String(u || "");
      if (x.startsWith("turn:") || x.startsWith("turns:")) turn += 1;
      else if (x.startsWith("stun:")) stun += 1;
    });
  });
  const cfg = loadTurnSettings();
  return { stun, turn, total: list.length, metered: !!(meteredIce && meteredIce.length), custom: !!cfg.customUrl };
}
function iceServers() { return resolvedIceServers(); }

export class CallManager {
  /**
   * @param {object} o
   * @param {string} o.meId              내 프로필 id
   * @param {() => {id:string,name:string}} o.getMe
   * @param {(obj:object) => Promise<any>} o.sendSignal  방 릴레이로 시그널링 전송(백엔드 sendRaw)
   * @param {(state:object) => void} o.onChange          상태 변경 알림(UI 렌더)
   * @param {(msg:string, type?:string) => void} o.notify
   * @param {(pattern:number[]|number) => void} [o.buzz]
   */
  constructor({ meId, getMe, sendSignal, onChange, notify, buzz }) {
    this.meId = meId;
    this.getMe = getMe || (() => ({ id: meId, name: "" }));
    this.sendSignal = sendSignal;
    this.onChange = onChange || (() => {});
    this.notify = notify || (() => {});
    this.buzz = buzz || (() => {});
    this.pc = null;
    this.localStream = null;
    this.remoteStream = null;
    this.audioEl = null;
    this.actx = null;
    this.srcNode = null;
    this.gain = null;
    this.speakerMode = "none";
    this.pendingIce = [];
    this.pendingOffers = new Map();   // cid -> sdp (초대보다 offer가 먼저 도착한 경우)
    this.ringTimer = null;
    this.toneTimer = null;
    this.vibTimer = null;
    this.toneCtx = null;
    this.sentKinds = [];              // 시그널링 이력(테스트·디버그용)
    this.st = {
      phase: "idle",        // idle | outgoing | incoming | connecting | active
      cid: null,
      direction: null,      // out | in
      peerId: null,
      peerName: null,
      since: 0,             // 현재 단계 시작 시각
      connectedAt: 0,       // 통화 연결(active) 시각
      muted: false,
      speaker: false,
      ice: "new",
      route: "",            // v4.0.4: p2p | relay (TURN 중계 경로)
      iceServers: iceConfigSummary(),
      lastResult: null,     // ended | rejected | rejected-by-me | busy | timeout | failed | canceled | disconnected
      lastResultAt: 0,
      ringing: false,
      signalCount: 0,
    };
  }

  static supported() {
    return !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  get state() { return { ...this.st, elapsedSec: this.elapsedSec() }; }

  elapsedSec() {
    if (this.st.phase !== "active" || !this.st.connectedAt) return 0;
    return Math.max(0, Math.floor((Date.now() - this.st.connectedAt) / 1000));
  }

  _set(patch) {
    Object.assign(this.st, patch);
    try { this.onChange(this.state); } catch (e) { /* ignore */ }
  }

  async _send(kind, extra = {}) {
    if (!this.st.cid || !this.st.peerId) return;
    this.sentKinds.push(kind);
    if (this.sentKinds.length > 60) this.sentKinds.shift();
    this.st.signalCount += 1;
    try {
      await this.sendSignal({ t: CALL_SIGNAL, cid: this.st.cid, kind, to: this.st.peerId, media: "audio", ...extra });
    } catch (e) { /* 잠깐 끊김은 다음 신호로 복구 */ }
  }

  /* ───────── 발신 ───────── */
  async start(peer) {
    if (this.st.phase !== "idle") { this.notify("이미 통화 중이에요", "err"); return false; }
    if (!peer || !peer.id) { this.notify("통화할 친구를 찾을 수 없어요", "err"); return false; }
    if (peer.id === this.meId) { this.notify("내게는 통화를 걸 수 없어요", "err"); return false; }
    if (!CallManager.supported()) { this.notify("이 브라우저는 음성 통화를 지원하지 않아요.", "err"); return false; }
    const cid = uid("call");
    this.pendingIce = [];
    this.pendingOffers.delete(cid);
    this._set({
      phase: "outgoing", cid, direction: "out", peerId: peer.id, peerName: peer.name || "라이더",
      since: Date.now(), connectedAt: 0, muted: false, speaker: false, ice: "new",
      lastResult: null, ringing: true, elapsedSec: 0,
    });
    this._startTone("ringback");
    try {
      // v4.0.4: AI 노이즈 캔슬링(바이크 풍절음 억제) 체인을 거친 마이크 스트림
      const fx = await openMicStream();
      try { applyVoiceAudio(); } catch (e) { /* v4.0.4: 스피커폰 라우팅 */ }
      this.localFx = fx;
      this.localStream = fx.stream;
    } catch (e) {
      this._cleanup();
      this._set({ phase: "idle", cid: null, direction: null, peerId: null, peerName: null, ringing: false, lastResult: "mic-denied", lastResultAt: Date.now() });
      this.notify("마이크 권한이 필요해요. 통화하려면 마이크를 허용해주세요.", "err");
      return false;
    }
    if (this.st.cid !== cid || this.st.phase !== "outgoing") { // 대기 중 취소됨
      this._stopLocal();
      return false;
    }
    this._createPc();
    const track = this.localStream.getAudioTracks()[0];
    if (track) this.pc.addTrack(track, this.localStream);
    // 1) 착신 신호 → 2) SDP offer
    await this._send("invite");
    try {
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      await this._send("offer", { sdp: { type: this.pc.localDescription.type, sdp: this.pc.localDescription.sdp } });
    } catch (e) {
      this._finish("failed", true);
      this.notify("통화 연결을 만들지 못했어요: " + (e.message || e.name || ""), "err");
      return false;
    }
    this._ringTimer = setTimeout(() => {
      if (this.st.phase === "outgoing") { this._finish("timeout", true); this.notify("📵 상대방이 받지 않아 통화를 종료했어요"); }
    }, RING_TIMEOUT_MS);
    return true;
  }

  /* ───────── 수신 ───────── */
  handleSignal(p) {
    if (!p || p.t !== CALL_SIGNAL) return;
    const me = this.getMe();
    if (p.to && p.to !== me.id) return;
    if (p.from && p.from === me.id) return;
    const kind = p.kind;
    if (kind === "invite") return this._onInvite(p);
    if (kind === "offer") return this._onOffer(p);
    if (kind === "answer") return this._onAnswer(p);
    if (kind === "ice") return this._onIce(p);
    if (kind === "accept") return this._onAccept(p);
    if (kind === "reject") return this._onReject(p);
    if (kind === "busy") return this._onBusy(p);
    if (kind === "end") return this._onRemoteEnd(p);
  }

  _onInvite(p) {
    if (this.st.cid === p.cid && (this.st.phase === "incoming" || this.st.phase === "connecting")) return; // 중복
    if (this.st.phase !== "idle") {
      // 통화 중 → 상대에게 통화 중 신호
      const prevCid = this.st.cid, prevPeer = this.st.peerId;
      this.st.cid = p.cid; this.st.peerId = p.from;
      this._send("busy").finally(() => { this.st.cid = prevCid; this.st.peerId = prevPeer; });
      return;
    }
    this.pendingIce = [];
    this._set({
      phase: "incoming", cid: p.cid, direction: "in", peerId: p.from, peerName: p.name || "라이더",
      since: Date.now(), connectedAt: 0, muted: false, speaker: false, ice: "new",
      lastResult: null, ringing: true, elapsedSec: 0,
    });
    this._startTone("ring");
    this._startVibration();
    this.buzz([400, 200, 400, 700]);
    this._ringTimer = setTimeout(() => {
      if (this.st.phase === "incoming") { this._send("reject", { reason: "timeout" }); this._finish("timeout", false); }
    }, RING_TIMEOUT_MS);
  }

  async accept() {
    if (this.st.phase !== "incoming") return false;
    const cid = this.st.cid;
    this._stopTone(); this._stopVibration();
    clearTimeout(this._ringTimer);
    this._set({ phase: "connecting", ringing: false, since: Date.now() });
    try {
      const fx = await openMicStream();
      try { applyVoiceAudio(); } catch (e) { /* v4.0.4: 스피커폰 라우팅 */ }
      this.localFx = fx;
      this.localStream = fx.stream;
    } catch (e) {
      this._send("reject", { reason: "mic" });
      this._finish("mic-denied", false);
      this.notify("마이크 권한이 필요해요. 통화를 받으려면 마이크를 허용해주세요.", "err");
      return false;
    }
    if (this.st.cid !== cid || (this.st.phase !== "connecting" && this.st.phase !== "incoming")) { this._stopLocal(); return false; }
    this._createPc();
    const track = this.localStream.getAudioTracks()[0];
    if (track) this.pc.addTrack(track, this.localStream);
    await this._send("accept");
    const pending = this.pendingOffers.get(cid);
    if (pending) { this.pendingOffers.delete(cid); await this._applyRemoteOffer(pending); }
    else {
      const staged = this.pendingIce.find((x) => x && x.sdp);
      if (staged) { this.pendingIce = this.pendingIce.filter((x) => x !== staged); await this._applyRemoteOffer(staged.sdp); }
    }
    return true;
  }

  _onOffer(p) {
    if (!p.sdp || !p.sdp.sdp) return;
    if (this.st.cid === p.cid && (this.st.phase === "connecting" || this.st.phase === "incoming")) {
      if (this.st.phase === "incoming") { this.pendingOffers.set(p.cid, p.sdp); return; } // 받기 전 도착 → 저장
      this._applyRemoteOffer(p.sdp);
    } else if (this.st.phase === "idle") {
      this.pendingOffers.set(p.cid, p.sdp); // 초대보다 먼저 도착한 경우
    }
  }

  async _applyRemoteOffer(sdp) {
    if (!this.pc) { this.pendingIce.push({ sdp }); return; }
    if (this.st.phase !== "connecting" && this.st.phase !== "incoming") return;
    try {
      await this.pc.setRemoteDescription({ type: "offer", sdp: sdp.sdp });
      await this._flushIce();
      const ans = await this.pc.createAnswer();
      await this.pc.setLocalDescription(ans);
      await this._send("answer", { sdp: { type: this.pc.localDescription.type, sdp: this.pc.localDescription.sdp } });
    } catch (e) {
      this._finish("failed", true);
      this.notify("통화 연결에 실패했어요: " + (e.message || e.name || ""), "err");
    }
  }

  _onAccept(p) {
    if (p.cid !== this.st.cid || this.st.direction !== "out") return;
    if (this.st.phase !== "outgoing") return;
    clearTimeout(this._ringTimer);
    this._stopTone();
    this._onPeerAccepted = true;
    this._set({ phase: "connecting", ringing: false, since: Date.now() });
    this.notify(`📞 ${this.st.peerName}님이 받았어요 — 연결 중…`, "ok");
  }

  async _onAnswer(p) {
    if (p.cid !== this.st.cid || this.st.direction !== "out" || !this.pc || !p.sdp || !p.sdp.sdp) return;
    try {
      if (this.pc.signalingState !== "have-local-offer") return;
      await this.pc.setRemoteDescription({ type: "answer", sdp: p.sdp.sdp });
      await this._flushIce();
      if (this.st.phase === "outgoing") this._set({ phase: "connecting", ringing: false, since: Date.now() });
    } catch (e) { /* 중복 answer 무시 */ }
  }

  async _onIce(p) {
    if (p.cid !== this.st.cid) return;
    const cand = p.candidate;
    if (!cand) return;
    if (!this.pc || !this.pc.remoteDescription || !this.pc.remoteDescription.type) { this.pendingIce.push(cand); return; }
    try { await this.pc.addIceCandidate(cand); } catch (e) { /* ignore */ }
  }

  async _flushIce() {
    if (!this.pc) return;
    const list = this.pendingIce.splice(0);
    for (const c of list) {
      if (c && c.sdp) { await this._applyRemoteOffer(c.sdp); continue; }
      try { await this.pc.addIceCandidate(c); } catch (e) { /* ignore */ }
    }
  }

  _onReject(p) {
    if (p.cid !== this.st.cid) return;
    this._finish("rejected", false);
    this.notify(`📵 ${this.st.peerName || "상대방"}님이 통화를 거절했어요`);
  }

  _onBusy(p) {
    if (p.cid !== this.st.cid) return;
    this._finish("busy", false);
    this.notify(`📵 ${this.st.peerName || "상대방"}님이 다른 통화 중이에요`);
  }

  _onRemoteEnd(p) {
    if (p.cid !== this.st.cid) return;
    const wasActive = this.st.phase === "active";
    const name = this.st.peerName || "상대방";
    this._finish("ended", false);
    if (wasActive) this.notify(`📵 ${name}님이 통화를 끊었어요`);
  }

  /* ───────── 통화 중 조작 ───────── */
  reject() {
    if (this.st.phase !== "incoming") return;
    const name = this.st.peerName || "상대방";
    this._send("reject");
    this._finish("rejected-by-me", false);
    this.notify(`${name}님의 통화를 거절했어요`);
  }

  hangup() {
    if (this.st.phase === "idle") return;
    const wasOutgoing = this.st.phase === "outgoing";
    this._send("end");
    this._finish(wasOutgoing ? "canceled" : "ended", false);
  }

  toggleMute() {
    if (this.st.phase === "idle") return false;
    const next = !this.st.muted;
    if (this.localStream) setMicMuted(this.localStream, next);
    this._set({ muted: next });
    this.notify(next ? "🔇 음소거 — 상대방에게 내 목소리가 들리지 않아요" : "🎙 마이크를 켰어요");
    return next;
  }

  toggleSpeaker() {
    if (this.st.phase === "idle") return false;
    const next = !this.st.speaker;
    this._set({ speaker: next });
    // v4.0.4: 네이티브 AudioManager 스피커폰 ON/OFF (블루투스 연결 시 자동 우선)
    try {
      const st = getSpeakerState();
      if (st.bluetooth) { setSpeakerPref("speaker"); this.notify("🔊 스피커폰으로 전환했어요 (블루투스 연결됨)"); }
      else { setSpeakerPref(next ? "speaker" : "earpiece"); this.notify(next ? "🔊 스피커 모드 — 소리를 크게 들려요" : "🔈 수화기 모드로 돌아왔어요"); }
      applyVoiceAudio();
    } catch (e) { /* ignore */ }
    this._applySpeaker();
    return next;
  }

  /* ───────── WebRTC 내부 ───────── */
  _createPc() {
    const pc = new RTCPeerConnection({ iceServers: iceServers(), iceCandidatePoolSize: 2 });
    this.pc = pc;
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        const c = e.candidate;
        const t = c.type || (/ typ (\w+)/.exec(c.candidate || "") || [])[1] || "";
        if (t) { this._candTypes = this._candTypes || new Set(); this._candTypes.add(t); }
        this._send("ice", { candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate });
      }
    };
    pc.ontrack = (e) => {
      const stream = (e.streams && e.streams[0]) || new MediaStream([e.track]);
      this._attachRemote(stream);
    };
    pc.onconnectionstatechange = () => {
      const cs = pc.connectionState;
      this._set({ ice: cs });
      if (cs === "connected") {
        clearTimeout(this._ringTimer);
        this._stopTone();
        if (this.st.phase !== "active") {
          this._set({ phase: "active", connectedAt: Date.now(), ringing: false, ice: cs });
          this.buzz([60, 40, 60]);
          this.notify(`📞 ${this.st.peerName}님과 통화가 연결됐어요`, "ok");
          this._detectRoute(pc);
        }
      } else if (cs === "failed") {
        this._finish("failed", true);
        this.notify("📵 통화 연결이 끊겼어요 — 모바일 데이터(LTE/5G)라면 Wi-Fi로 바꾸거나 설정의 TURN 중계를 확인해 주세요", "err");
      } else if (cs === "disconnected") {
        // 잠시 끊김은 재연결 대기, 5초 뒤에도 disconnected 면 종료
        setTimeout(() => { if (this.pc === pc && pc.connectionState === "disconnected") { this._finish("disconnected", true); this.notify("📵 통화가 끊겼어요"); } }, 5000);
      }
    };
    pc.oniceconnectionstatechange = () => { this._set({ ice: pc.iceConnectionState }); };
    return pc;
  }

  _attachRemote(stream) {
    this.remoteStream = stream;
    this._applySpeaker();
  }

  /* v4.0.4: 실제 선택된 ICE 후보 쌍으로 연결 경로(P2P 직접 ↔ TURN 중계)를 판별 */
  async _detectRoute(pc) {
    try {
      if (!pc || typeof pc.getStats !== "function") return;
      const stats = await pc.getStats();
      let pairId = null;
      const locals = {};
      stats.forEach((r) => {
        if (r.type === "transport" && r.selectedCandidatePairId) pairId = r.selectedCandidatePairId;
        if (r.type === "local-candidate") locals[r.id] = r;
      });
      let route = "";
      stats.forEach((r) => {
        if (r.type === "candidate-pair" && (r.selected || r.id === pairId || r.nominated)) {
          const l = locals[r.localCandidateId];
          if (l && l.candidateType) route = l.candidateType === "relay" ? "relay" : "p2p";
        }
      });
      if (!route && this._candTypes) route = this._candTypes.has("relay") ? "relay" : "p2p";
      if (route && this.pc === pc) this._set({ route });
    } catch (e) { /* ignore */ }
  }

  _applySpeaker() {
    const stream = this.remoteStream;
    if (!stream) return;
    const want = this.st.speaker ? 2.4 : 1.0;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        if (!this.actx) this.actx = new AC();
        if (this.actx.state === "suspended") this.actx.resume().catch(() => {});
        if (!this.srcNode) {
          this.srcNode = this.actx.createMediaStreamSource(stream);
          this.gain = this.actx.createGain();
          this.srcNode.connect(this.gain);
          this.gain.connect(this.actx.destination);
        }
        this.gain.gain.value = want;
        this.speakerMode = "webaudio";
        return;
      }
    } catch (e) { /* WebAudio 실패 시 <audio> 폴백 */ }
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.autoplay = true;
      this.audioEl.setAttribute("playsinline", "");
      this.audioEl.srcObject = stream;
      this.audioEl.play().catch(() => {});
    }
    this.audioEl.volume = this.st.speaker ? 1 : 0.75;
    this.speakerMode = "element";
  }

  _stopLocal() {
    if (this.localStream) stopMicStream(this.localStream);
    this.localStream = null;
    this.localFx = null;
    try { stopVoiceAudio(); } catch (e) { /* ignore */ }
  }

  _cleanup() {
    clearTimeout(this._ringTimer); this._ringTimer = null;
    this._stopTone(); this._stopVibration();
    this._stopLocal();
    try { if (this.pc) this.pc.close(); } catch (e) { /* ignore */ }
    this.pc = null;
    if (this.srcNode) { try { this.srcNode.disconnect(); } catch (e) { /* ignore */ } }
    if (this.gain) { try { this.gain.disconnect(); } catch (e) { /* ignore */ } }
    this.srcNode = null; this.gain = null;
    if (this.audioEl) { try { this.audioEl.pause(); this.audioEl.srcObject = null; } catch (e) { /* ignore */ } this.audioEl = null; }
    this.remoteStream = null;
    if (this.actx) { try { this.actx.close(); } catch (e) { /* ignore */ } this.actx = null; }
    this.pendingIce = [];
    this.speakerMode = "none";
  }

  _finish(result, notifyPeer) {
    if (this.st.phase === "idle" && !this.st.cid) return;
    if (notifyPeer && this.st.cid && this.st.peerId) {
      const kind = this.st.phase === "incoming" ? "reject" : "end";
      this._send(kind);
    }
    const cid = this.st.cid;
    this._cleanup();
    this.pendingOffers.clear();
    this._set({
      phase: "idle", cid: null, direction: null, peerId: null, peerName: null, since: 0, connectedAt: 0,
      muted: false, speaker: false, ice: "new", route: "", iceServers: iceConfigSummary(), ringing: false, lastResult: result, lastResultAt: Date.now(), elapsedSec: 0,
    });
    return cid;
  }

  /* ───────── 벨소리 · 진동 (WebAudio, 외부 파일 없음) ───────── */
  _toneCtxGet() {
    if (this.toneCtx) return this.toneCtx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.toneCtx = new AC();
      if (this.toneCtx.state === "suspended") this.toneCtx.resume().catch(() => {});
      return this.toneCtx;
    } catch (e) { return null; }
  }

  _beep(freq, at, dur, vol = 0.16, type = "sine") {
    const ctx = this._toneCtxGet();
    if (!ctx) return;
    try {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(at); o.stop(at + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  _startTone(kind) {
    this._stopTone();
    const play = () => {
      const ctx = this._toneCtxGet();
      if (!ctx) return;
      const t = ctx.currentTime + 0.02;
      if (kind === "ring") { // 수신 벨: 딩-동 두 번
        [880, 660].forEach((f, i) => { this._beep(f, t + i * 0.22, 0.2, 0.2, "sine"); this._beep(f, t + 0.5 + i * 0.22, 0.2, 0.2, "sine"); });
      } else { // 발신 링백: 낮은 삐- 소리
        this._beep(440, t, 0.35, 0.08, "sine");
      }
    };
    play();
    this.toneTimer = setInterval(play, kind === "ring" ? 1800 : 2200);
  }

  _stopTone() {
    if (this.toneTimer) { clearInterval(this.toneTimer); this.toneTimer = null; }
  }

  _startVibration() {
    this._stopVibration();
    const go = () => { try { this.buzz([400, 200, 400, 700]); } catch (e) { /* ignore */ } };
    this.vibTimer = setInterval(go, 2600);
  }

  _stopVibration() {
    if (this.vibTimer) { clearInterval(this.vibTimer); this.vibTimer = null; }
    try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { /* ignore */ }
  }
}
