/* 백엔드 어댑터 — ① 같은 주소의 Flask 서버(실시간 그룹 공유) ② 서버가 없으면 데모 모드(휴대폰 안에서 가상 라이더) */
import { uid, haversineKm, bearingDeg } from "./util.js";
import {
  SAMPLE_CAMERAS, SIM_RIDERS, DEMO_ROOM,
  CATEGORY_LABEL, SOURCE_LABEL, RESIDENCE_BLOCKLIST,
} from "./sample.js";
import { getRestrooms, setRestrooms, sampleRestrooms } from "./restroom-store.js";
import { scoreOf, emptyCounts, emptyStats } from "./geo.js";

/* ───────── 화장실 등록 검증 (법적 안전장치: 상가·공용만, 출처 확인 필수) ───────── */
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
    lat: Number(data.lat),
    lng: Number(data.lng),
    password: String(data.password || "").trim().slice(0, 12),
    accessNote: String(data.accessNote || "").trim().slice(0, 80),
  };
}

/* ───────── ① 실시간 서버 백엔드 (Flask + SQLite) ───────── */
export class ServerBackend {
  constructor(base, profile) {
    this.base = base.replace(/\/$/, "");
    this.profile = profile;
    this.mode = "server";
  }

  async request(path, { method = "GET", body = null } = {}) {
    let res;
    try {
      res = await fetch(`${this.base}${path}`, {
        method,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw new Error("네트워크 연결을 확인해주세요.");
    }
    let json = null;
    try { json = await res.json(); } catch (e) { /* ignore */ }
    if (!res.ok || (json && json.ok === false)) {
      throw new Error((json && (json.error || json.message)) || `요청 실패 (${res.status})`);
    }
    return json;
  }

  rider() {
    return { id: this.profile.id, name: this.profile.name, bike: this.profile.bike || "" };
  }

  createRoom(name) {
    return this.request("/api/rooms", { method: "POST", body: { name, rider: this.rider() } });
  }
  joinRoom(code) {
    return this.request("/api/rooms/join", { method: "POST", body: { code: String(code).toUpperCase().trim(), rider: this.rider() } });
  }
  pushPresence(code, payload) {
    return this.request(`/api/rooms/${encodeURIComponent(code)}/presence`, {
      method: "POST", body: { riderId: this.profile.id, ...payload },
    });
  }
  getState(code) {
    return this.request(`/api/state?code=${encodeURIComponent(code)}&riderId=${encodeURIComponent(this.profile.id)}`);
  }
  addRestroom(data, actor) {
    return this.request("/api/restrooms", {
      method: "POST", body: { ...cleanRestroomPayload(data), sourceConfirmed: true, publicConfirmed: true, riderId: actor.id, riderName: actor.name },
    });
  }
  verifyRestroom(id, actor) {
    return this.request(`/api/restrooms/${id}/verify`, { method: "POST", body: { riderId: actor.id, riderName: actor.name } });
  }
  requestChange(id, newPw, note, actor) {
    return this.request(`/api/restrooms/${id}/change-request`, { method: "POST", body: { newPw, note, riderId: actor.id, riderName: actor.name } });
  }
  confirmChange(id, actor) {
    return this.request(`/api/restrooms/${id}/confirm-change`, { method: "POST", body: { riderId: actor.id, riderName: actor.name } });
  }
  reportRestroom(id, reason, note, actor) {
    return this.request(`/api/restrooms/${id}/report`, { method: "POST", body: { reason, note, riderId: actor.id, riderName: actor.name } });
  }
}

/* ───────── ② 데모 백엔드 — 서버 없이 휴대폰 안에서 모든 기능 시연 ───────── */
const DEMO_KEY = "rider_demo_db_v1";

export class DemoBackend {
  constructor(profile) {
    this.profile = profile;
    this.mode = "demo";
    this.room = { ...DEMO_ROOM };
    this.cameras = SAMPLE_CAMERAS;
    this.me = null;
    this.demoSpeaking = {}; // v4.0.4: 데모 — 말하는 라이더 🔊 말풍선 테스트용 상태
    this.messages = [];     // v4.0.4: 데모에서도 현장 팁·건물 팁·게임 카드가 채팅·목록에 표시되도록 메시지 배열 보장
    this._simRuntime = null;
    this._load();
  }

  _load() {
    // v4.0.4 보안: 데모도 평문 localStorage 대신 암호화 RestroomStore 를 사용한다
    const stored = getRestrooms();
    this.restrooms = stored && stored.length ? stored.slice() : sampleRestrooms();
  }

  _save() {
    try { setRestrooms(this.restrooms); } catch (e) { /* ignore */ }
  }

  _ensureSim() {
    if (this._simRuntime) return this._simRuntime;
    this._simRuntime = SIM_RIDERS.map((cfg) => ({
      cfg,
      pos: [...cfg.loop[cfg.startAt % cfg.loop.length]],
      targetIdx: (cfg.startAt + 1) % cfg.loop.length,
      dist: cfg.startDist,
      counts: { ...cfg.startEvents },
      ticks: cfg.startAt * 5,
    }));
    return this._simRuntime;
  }

  /* 1초마다 가상 라이더를 실제로 움직인다 */
  tick(now = Date.now()) {
    for (const s of this._ensureSim()) {
      const { cfg } = s;
      s.ticks += 1;
      // v3: 주행 중 · 도보(픽업·전달) · 대기 를 오가며 상태 배지·속도를 시연
      const phase = (s.ticks + cfg.startAt * 7) % 36;
      let mode = "riding";
      if (phase >= 26 && phase < 31) mode = "walking";
      else if (phase >= 32) mode = "idle";
      let speed = 0;
      if (mode === "riding") {
        const wave = Math.sin(s.ticks / 6 + cfg.startAt) * 9 + Math.sin(s.ticks / 2.3) * 3;
        speed = Math.max(12, Math.min(cfg.maxSpeed, Math.round(cfg.baseSpeed + wave)));
      } else if (mode === "walking") {
        speed = 4 + (s.ticks % 3);
      }
      if (speed > 0) {
        let remaining = speed / 3600;
        const target = cfg.loop[s.targetIdx];
        let d = haversineKm(s.pos[0], s.pos[1], target[0], target[1]);
        if (d < remaining) {
          s.pos = [...target];
          s.targetIdx = (s.targetIdx + 1) % cfg.loop.length;
        } else {
          const f = remaining / d;
          s.pos = [s.pos[0] + (target[0] - s.pos[0]) * f, s.pos[1] + (target[1] - s.pos[1]) * f];
        }
        s.dist += speed / 3600;
      }
      // 가끔 이벤트 발생 (점수가 조금씩 변하는 모습) — 도보 중에는 급가속·급정거를 넣지 않음
      if (mode === "riding") {
        if (s.ticks % 23 === 0) s.counts.harshAccel += 1;
        if (s.ticks % 41 === 0) s.counts.harshBrake += 1;
        if (s.ticks % 67 === 0) s.counts.phoneUse += 1;
      }
      s.speed = speed;
      s.motion = { mode, stepsPerMin: mode === "walking" ? 88 + (s.ticks % 12) : 0, accelVar: mode === "walking" ? 1.8 : 0 };
      s.heading = bearingDeg(s.pos[0], s.pos[1], cfg.loop[s.targetIdx][0], cfg.loop[s.targetIdx][1]);
      s.updatedAt = now;
    }
  }

  _members(now = Date.now()) {
    const sims = this._ensureSim().map((s) => {
      const wc = { harshStart: s.counts.harshStart + 1, harshAccel: s.counts.harshAccel + 4, harshBrake: s.counts.harshBrake + 2, phoneUse: s.counts.phoneUse + 1 };
      const sp = !!this.demoSpeaking[s.cfg.id];
      return {
        id: s.cfg.id, name: s.cfg.name, bike: s.cfg.bike, color: s.cfg.color, sim: true,
        lat: s.pos[0], lng: s.pos[1], speed: s.speed || 0, heading: s.heading || 0,
        tripActive: true, driving: true, updatedAt: now, motion: s.motion || { mode: "riding", stepsPerMin: 0 },
        ...(sp ? { voice: { in: true, muted: false, speaking: true } } : {}),
        stats: {
          distanceKm: s.dist, maxSpeed: s.cfg.maxSpeed,
          score: scoreOf(s.counts), counts: { ...s.counts }, tripTimeSec: s.ticks,
          week: { distanceKm: s.dist + 38.6 + s.cfg.startAt, maxSpeed: s.cfg.maxSpeed, score: scoreOf(wc), counts: wc, tripTimeSec: s.ticks * 3 },
        },
      };
    });
    const me = this.me || {
      id: this.profile.id, name: this.profile.name, bike: this.profile.bike || "", color: "#E5B935", me: true,
      lat: null, lng: null, speed: 0, heading: 0, tripActive: false, updatedAt: 0, stats: emptyStats(),
      photo: this.profile.photo || "",
    };
    const meOut = { ...me, me: true, photo: me.photo || this.profile.photo || "" };
    if (this.demoSpeaking[this.profile.id]) meOut.voice = { in: true, muted: false, speaking: true };
    return [meOut, ...sims];
  }

  async createRoom(name) {
    this.room = { code: DEMO_ROOM.code, name: name || DEMO_ROOM.name, demo: true };
    return { ok: true, room: this.room };
  }
  async joinRoom(code) {
    this.room = { code: code || DEMO_ROOM.code, name: DEMO_ROOM.name, demo: true };
    return { ok: true, room: this.room };
  }
  async pushPresence(code, payload) {
    this.me = { ...(this.me || {}), id: this.profile.id, name: this.profile.name, bike: this.profile.bike || "", color: "#E5B935", me: true, ...payload, updatedAt: Date.now() };
    return { ok: true };
  }
  async sendRaw() { return null; }
  async getState(code) {
    const now = Date.now();
    return {
      ok: true, serverTime: now, demo: true,
      room: this.room,
      members: this._members(now),
      restrooms: this.restrooms.filter((r) => r.status !== "hidden"),
      cameras: this.cameras,
    };
  }

  async addRestroom(data, actor) {
    const errors = validateRestroom(data);
    if (errors.length) throw new Error(errors[0]);
    const now = Date.now();
    const item = {
      id: uid("rest"), ...cleanRestroomPayload(data),
      authorId: actor.id, authorName: actor.name, status: "pending",
      createdAt: now, sample: false,
      events: [{ type: "create", by: actor.id, name: actor.name, at: now }],
    };
    this.restrooms.unshift(item);
    this._save();
    return { ok: true, restroom: item };
  }

  _find(id) {
    const r = this.restrooms.find((x) => x.id === id);
    if (!r) throw new Error("화장실 정보를 찾을 수 없어요.");
    return r;
  }

  async verifyRestroom(id, actor) {
    // v4.0.5: 다른 라이더 10명 이상 교차인증 시 정식 인정 (지인 담합·허위 제보는 환수)
    const r = this._find(id);
    if (r.status !== "pending") throw new Error("지금은 확인 대기 상태가 아니에요.");
    if (r.authorId === actor.id) throw new Error("내가 올린 화장실은 다른 라이더 10명이 확인해야 정식 인정돼요.");
    r.verifications = Array.isArray(r.verifications) ? r.verifications : [];
    if (r.verifications.some((v) => v.id === actor.id)) throw new Error("이미 교차인증에 참여했어요.");
    const now = Date.now();
    r.verifications.push({ id: actor.id, name: actor.name, at: now });
    r.events = r.events || [];
    r.events.push({ type: "verify", by: actor.id, name: actor.name, at: now });
    if (r.verifications.length >= 10) { r.status = "verified"; r.verifiedById = actor.id; r.verifiedByName = actor.name; r.verifiedAt = now; }
    r.updatedAt = Math.max(now, (r.updatedAt || 0) + 1);
    this._save();
    return { ok: true, restroom: r, verifyCount: r.verifications.length, needCount: 10, verified: r.status === "verified" };
  }

  async requestChange(id, newPw, note, actor) {
    const r = this._find(id);
    if (r.status !== "verified") throw new Error("인증 완료된 화장실만 번호 변경을 요청할 수 있어요.");
    if (!newPw || String(newPw).trim().length < 2) throw new Error("바뀐 비밀번호를 입력해주세요.");
    const now = Date.now();
    r.status = "change_pending";
    r.changePw = String(newPw).trim().slice(0, 12);
    r.changeById = actor.id; r.changeByName = actor.name; r.changeAt = now; r.changeNote = String(note || "").slice(0, 80);
    r.events = r.events || [];
    r.events.push({ type: "change_request", by: actor.id, name: actor.name, note: r.changeNote, at: now });
    this._save();
    return { ok: true, restroom: r };
  }

  async confirmChange(id, actor) {
    const r = this._find(id);
    if (r.status !== "change_pending") throw new Error("지금은 수정 확인 중 상태가 아니에요.");
    if (r.changeById === actor.id) throw new Error("바뀐 번호를 요청한 라이더 본인은 확인할 수 없어요. 다른 라이더가 확인해야 해요.");
    const now = Date.now();
    r.password = r.changePw;
    r.status = "verified";
    r.verifiedById = actor.id; r.verifiedByName = actor.name; r.verifiedAt = now;
    r.events = r.events || [];
    r.events.push({ type: "change_verified", by: actor.id, name: actor.name, note: "바뀐 번호 확인", at: now });
    r.changePw = null; r.changeById = null; r.changeByName = null; r.changeAt = null; r.changeNote = "";
    this._save();
    return { ok: true, restroom: r };
  }

  async reportRestroom(id, reason, note, actor) {
    const r = this._find(id);
    const now = Date.now();
    r.status = "hidden";
    r.hiddenReason = reason; r.hiddenNote = String(note || "").slice(0, 100);
    r.hiddenAt = now; r.hiddenById = actor.id; r.hiddenByName = actor.name;
    r.events = r.events || [];
    r.events.push({ type: "report", by: actor.id, name: actor.name, reason, note: r.hiddenNote, at: now });
    this._save();
    return { ok: true, restroom: r };
  }
}

/* 2차: 실시간 릴레이 백엔드(공용 Nostr 릴레이 + 방 코드 암호화)를 기본으로 쓴다.
 *  - 인터넷 연결이 없거나 '데모 모드'를 켠 경우에만 휴대폰 로컬 데모 백엔드로 떨어짐 */
export async function detectBackend(profile, apiOverride = "") {
  let forceDemo = false;
  try { forceDemo = localStorage.getItem("rider_force_demo_v2") === "1"; } catch (e) { /* ignore */ }
  const canRelay = typeof WebSocket !== "undefined" && window.crypto && window.crypto.subtle && window.nobleSecp256k1;
  if (canRelay && !forceDemo) {
    try {
      const { RealtimeBackend } = await import("./realtime.js");
      return new RealtimeBackend(profile);
    } catch (e) { /* 아래 데모로 */ }
  }
  return new DemoBackend(profile);
}
