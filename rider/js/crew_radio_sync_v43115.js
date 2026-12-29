/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.115 — 크루방 라디오 같이 듣기 (다수 우선 + 상호 확인) 드롭인
 *   짝 CSS: css/crew_radio_sync_v43115.css
 *
 *   사용자 지시 (#76277 · dg_my8g3f4u, 2026-12-29):
 *     "내가 듣는거 라디오 끌고 들어가서 아무도 안듣고 있으면 같이 듣고
 *      원래 듣던고 있으면 같이 듣기 그리고 있던 사람들 들을지 말지 서로 각자 상호확인"
 *     확정 규칙: "방에서 듣던 게 다수니까 거기 꺼를 듣던가 본인이 듣던 거 그냥 듣건가"
 *
 *   핵심 원칙
 *     ① 강제 전환 0 — 누가 어떤 채널을 틀어도 내 라디오를 절대 자동으로 끊지 않는다.
 *        (앱 기존 자동 동기화 스위치 S.radioSoloHold = 방코드 로 항상 잠금 · 동의 시에만 직접 재생)
 *     ② 다수 우선 — 방에서 가장 많은 인원이 듣는 채널이 '방 방송'. 새로 들어온 라이더에게
 *        "현재 N명이 [채널명] 청취 중" + [같이 듣기] / [내 방송 유지] 1탭 선택.
 *     ③ 혼자 입장 — 아무도 안 들으면 내 라디오를 [📻 방에 공유하기] 1탭으로 제안(자동 재생 금지).
 *     ④ 상호 확인 — 공유 요청을 받은 사람 각자에게 [같이 듣기] / [그대로 듣기] 1탭 배너.
 *        수락(radio_ack)을 받으면 "함께 듣는 중 ● N명" 실시간 인원 배지.
 *     ⑤ 유령 0명 — 방 나가기(leaveRoom 가로채기)·앱 종료(pagehide)·하트비트 TTL 15초
 *        → 3중으로 자동 공유 해제.
 *     ⑥ 법무 가드 — 주고받는 것은 공개 스트림 '채널 ID·이름·청취 여부' 뿐.
 *        음성·오디오 데이터·스트림 URL·녹음·중계 0건 (payload ≤ 200B, 키 화이트리스트).
 *
 *   시그널 (모두 앱의 기존 "radio" 이벤트 버스 재사용 · realtime.js 가 radio|radio_req|radio_ack 만 전달)
 *     {t:"radio",     v:115, k:"hello"|"sync"|"req"|"bye", ch, chName, listening, seq, reqId}
 *     {t:"radio_ack", v:115, k:"ack", reqId, ch, chName, ok}
 *     · 기존 app.js handleRadioSignal 과 충돌하지 않도록 channelId/stopped 키는 절대 넣지 않는다.
 *       (channelId 가 없는 radio 신호는 앱 레거시 핸들러가 아무 일도 하지 않고 통과)
 *     · 기존 RadioStation 이 보내는 {t:"radio", channelId, playing} 레거시 신호도 청취 상태로 흡수.
 *
 *   앱 원본(app.js 등) 수정 0 — window.__rider.state / window.__rider.radio 공개 API 와
 *   backend.on("radio") · backend.leaveRoom 래핑 · radioStation.onChange 래핑만 사용.
 * ═══════════════════════════════════════════════════════════════════════════════ */
import { RADIO_CHANNELS } from "./radio-data.js";

(function () {
  "use strict";
  if (window.__CREW_RADIO_SYNC__ && window.__CREW_RADIO_SYNC__.version === "4.3.115") return;

  const VERSION = "4.3.115";
  const PROTO_V = 115;
  const HOST_ID = "crs-host";

  const cfg = {
    heartbeatMs: 4000,    // 청취 상태 하트비트 주기
    ttlMs: 15000,         // 3회 연속 누락 → 유령 청취자 자동 만료 (앱 강제 종료 대비)
    ackWindowMs: 5000,    // "5초 내 radio-ack" 기준 창
    consentTtlMs: 12000,  // 받은 제안 배너가 스스로 사라지는 시간(무응답 = 그대로 듣기)
    waitTtlMs: 8000,      // 보낸 공유 요청 '기다리는 중' 표시 시간
    helloGraceMs: 350,    // 입장 직후 동료 응답(sync)을 기다리는 여유
    tickMs: 400,
  };

  const byId = new Map(RADIO_CHANNELS.map((c) => [c.id, c]));

  function esc(x) {
    return String(x == null ? "" : x).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }
  function now() { return Date.now(); }
  function rid(prefix) { return prefix + "_" + Math.random().toString(36).slice(2, 9) + now().toString(36).slice(-4); }
  function chNameOf(id, fallback) {
    const c = byId.get(id);
    if (c && c.name) return c.name;
    const f = String(fallback || "").trim();
    return f || String(id || "라디오");
  }
  function radioState() {
    try {
      const S = window.__rider && window.__rider.state;
      const st = S && S.radioStation && S.radioStation.state;
      return st || null;
    } catch (e) { return null; }
  }
  /* 내 라디오 현재 청취 상태 — 재생(|loading) 중일 때만 '듣는 중' */
  function myRadio() {
    const st = radioState();
    if (!st || !st.channelId) return { ch: null, name: "", listening: false, status: "idle" };
    const listening = !!(st.playing || st.status === "playing" || st.status === "loading");
    const ch = st.channelId;
    return { ch, name: chNameOf(ch, st.name), listening, status: st.status || "" };
  }
  function readRoom() {
    try {
      const S = window.__rider && window.__rider.state;
      if (!S) return { inRoom: false, code: null, name: "" };
      const r = S.room;
      const ok = !!(S.chatMode === "group" && r && r.code && !r.regionId && S.backend && typeof S.backend.sendRaw === "function");
      return { inRoom: ok, code: ok ? String(r.code) : null, name: ok ? String(r.name || "크루방") : "" };
    } catch (e) { return { inRoom: false, code: null, name: "" }; }
  }
  function myId() { try { return String(window.__rider.state.profile.id || ""); } catch (e) { return ""; } }
  function myName() { try { return String(window.__rider.state.profile.name || "라이더"); } catch (e) { return "라이더"; } }

  /* ── 상태 ─────────────────────────────────────────────────────────────── */
  const M = {
    booted: false,
    inRoom: false,
    roomCode: null,
    roomName: "",
    joinedAt: 0,
    helloGraceUntil: 0,
    peers: new Map(),      // id -> {id,name,ch,chName,listening,seenAt,src}
    consent: null,         // {reqId,from,fromName,ch,chName,at}
    sentReq: null,         // {reqId,ch,chName,at,acks:Map(id -> {id,name,ok,at,within5s})}
    entry: null,           // {ch,choice:"keep"|"join",at}
    dismissed: null,       // {ch,at}
    seq: 0,
    lastBeatAt: 0,
    lastRadioSig: "",
    lastRoomCh: null,
    hooks: { backend: null, station: null },
    boundBackends: new WeakSet(),
    stats: { sent: 0, recv: 0, acksOk: 0, acksNo: 0, acksWithin5s: 0, acksLate: 0, acks: 0, roomEntries: 0, releases: 0, ttlExpired: 0, playCalls: 0 },
    msgLog: [],
    lastView: { kind: "hidden" },
    lastRecv: null,
    _renderSig: "",
    _hostBound: false,
  };

  function logMsg(dir, p) {
    try {
      M.msgLog.push({ dir, at: now(), t: p.t, k: p.k || (p.t === "radio" && p.channelId ? "legacy" : ""), from: p.from || "", ch: p.ch || p.channelId || null, ok: p.ok });
      if (M.msgLog.length > 80) M.msgLog.splice(0, M.msgLog.length - 80);
    } catch (e) {}
  }

  /* ── 송신 — 화이트리스트 키만 (채널 ID·이름·상태 · 그 외 오디오 데이터 0) ── */
  const SIGNAL_KEYS = ["t", "v", "k", "from", "name", "at", "ch", "chName", "listening", "seq", "reqId", "ok", "roundMs", "src"];
  function cleanPayload(obj) {
    const out = {};
    for (const k of SIGNAL_KEYS) if (obj[k] !== undefined) out[k] = obj[k];
    out.t = obj.t === "radio_ack" ? "radio_ack" : "radio";
    out.v = PROTO_V;
    return out;
  }
  async function send(obj) {
    const S = window.__rider && window.__rider.state;
    if (!S || !S.backend || typeof S.backend.sendRaw !== "function" || !S.room) return false;
    const payload = cleanPayload({ ...obj, from: myId(), name: myName(), at: now() });
    M.stats.sent += 1;
    logMsg("out", payload);
    try { await S.backend.sendRaw(payload); return true; } catch (e) { return false; }
  }
  function presenceFields() {
    const r = myRadio();
    return { ch: r.listening ? r.ch : null, chName: r.listening ? r.name : "", listening: !!r.listening, seq: ++M.seq };
  }
  function sendPresence(kind) {
    if (!M.inRoom) return;
    M.lastBeatAt = now();
    send({ t: "radio", k: kind || "sync", ...presenceFields() });
  }
  function sendAck(ok, req) {
    if (!req) return;
    send({ t: "radio_ack", k: "ack", reqId: req.reqId, ch: req.ch, chName: req.chName || chNameOf(req.ch), ok: !!ok });
  }

  /* ── 입장/퇴장 ─────────────────────────────────────────────────────────── */
  function enterRoom(code, name) {
    M.inRoom = true;
    M.roomCode = code;
    M.roomName = name || "크루방";
    M.joinedAt = now();
    M.helloGraceUntil = now() + cfg.helloGraceMs;
    M.peers.clear();
    M.consent = null;
    M.sentReq = null;
    M.entry = null;
    M.dismissed = null;
    M.lastRoomCh = null;
    M.lastBeatAt = 0;
    M.stats.roomEntries += 1;
    try { window.__rider.state.radioSoloHold = code; } catch (e) {}
    send({ t: "radio", k: "hello", ...presenceFields() });
    M.lastBeatAt = now();
  }
  function clearRoomState() {
    M.inRoom = false;
    M.roomCode = null;
    M.roomName = "";
    M.peers.clear();
    M.consent = null;
    M.sentReq = null;
    M.entry = null;
    M.dismissed = null;
    M.lastRoomCh = null;
    M.helloGraceUntil = 0;
  }
  /* 방 나가기 · 방 전환 · 앱 종료 시 자동 공유 해제 (유령 인원 0명) */
  function releaseRoom(reason) {
    if (!M.inRoom) { clearRoomState(); return false; }
    const code = M.roomCode;
    M.stats.releases += 1;
    try { send({ t: "radio", k: "bye", reason: reason || "leave", ch: myRadio().ch }); } catch (e) {}
    try {
      const S = window.__rider && window.__rider.state;
      if (S && S.radioSoloHold === code) S.radioSoloHold = null;
    } catch (e) {}
    clearRoomState();
    render(true);
    return true;
  }

  /* ── 수신 ─────────────────────────────────────────────────────────────── */
  function upsertPeer(p, patch) {
    const id = String(p.from || "");
    if (!id || id === myId()) return null;
    const cur = M.peers.get(id) || { id, name: p.name || "라이더", ch: null, chName: "", listening: false, seenAt: 0, src: "" };
    const next = { ...cur, ...patch, id, name: p.name || cur.name, seenAt: now() };
    if (!next.listening) { next.ch = null; next.chName = ""; }
    M.peers.set(id, next);
    return next;
  }
  function onRadioEvent(p) {
    try {
      if (!p || typeof p !== "object") return;
      const from = String(p.from || "");
      if (!from || from === myId()) return;
      if (from === undefined) return;
      M.lastRecv = { at: now(), t: p.t, k: p.k || "", from, ch: p.ch || p.channelId || null, ok: p.ok };
      logMsg("in", { ...p, from });
      M.stats.recv += 1;

      /* 1) 레거시 RadioStation 신호 — {t:"radio", channelId, playing} (동료가 실제 재생/일시정지/정지)
       *    · playing:true  → 듣는 중으로 반영 (구버전 클라이언트도 흡수)
       *    · stopped/채널없음 → 중지로 반영
       *    · playing:false + channelId 있음 → 웹 재생 'loading' 중에도 그렇게 보내므로 단정하지 않고
       *      동료 드롭인의 sync(권위 상태)를 기다린다. */
      if (p.t === "radio" && p.k === undefined) {
        if (!M.inRoom) return;
        const sentAt = Number(p.at) || 0;
        if (sentAt && now() - sentAt > cfg.ttlMs) return;
        if (p.stopped || !p.channelId) {
          const cur = M.peers.get(from);
          if (cur) { cur.listening = false; cur.ch = null; cur.chName = ""; cur.seenAt = now(); }
        } else if (p.playing === true) {
          upsertPeer(p, { listening: true, ch: String(p.channelId), chName: chNameOf(String(p.channelId), p.chName), src: "legacy" });
        }
        render();
        return;
      }

      /* 2) v4.3.115 프로토콜 */
      if (p.t === "radio_ack") {
        if (p.k !== "ack") return;
        handleAck(p);
        return;
      }
      if (p.t !== "radio" || p.k === undefined) return;

      const k = String(p.k);
      if (k === "bye") {
        const had = M.peers.delete(from);
        if (M.consent && M.consent.from === from) M.consent = null;
        if (M.sentReq) M.sentReq.acks.delete(from);
        if (had) render();
        return;
      }
      if (!M.inRoom) return;

      if (k === "hello" || k === "sync") {
        /* 릴레이 히스토리 재생 등 오래된 상태 메아리는 무시 (TTL 보다 늙은 것) */
        const sentAt = Number(p.at) || 0;
        if (sentAt && now() - sentAt > cfg.ttlMs) return;
        const listening = !!p.listening && !!p.ch;
        upsertPeer(p, { listening, ch: listening ? String(p.ch) : null, chName: listening ? chNameOf(String(p.ch), p.chName) : "", src: k });
        if (k === "hello") setTimeout(() => { try { sendPresence("sync"); } catch (e) {} }, 30);
        render();
        return;
      }
      if (k === "req") {
        handleRequest(p);
        return;
      }
    } catch (e) {}
  }

  function handleRequest(p) {
    const from = String(p.from || "");
    if (!from || from === myId()) return;
    const ch = String(p.ch || "");
    if (!ch) return;
    /* 내가 방에 들어오기 전(또는 오래 전)의 제안을 히스토리에서 다시 받으면 무시 — 지금 들어온 제안만 묻는다 */
    const sentAt = Number(p.at) || 0;
    if (sentAt && sentAt < (M.joinedAt || 0) - 2000) return;
    if (sentAt && now() - sentAt > cfg.consentTtlMs) return;
    const reqId = String(p.reqId || (from + ":" + ch));
    const me = myRadio();
    /* 이미 같은 채널을 듣고 있으면 묻지 않고 수락(ack)만 보낸다 */
    if (me.listening && me.ch === ch) {
      send({ t: "radio_ack", k: "ack", reqId, ch, chName: chNameOf(ch, p.chName), ok: true });
      return;
    }
    if (M.consent && M.consent.reqId === reqId) return;
    M.consent = { reqId, from, fromName: String(p.name || "라이더"), ch, chName: chNameOf(ch, p.chName), at: now() };
    render();
  }

  function handleAck(p) {
    const from = String(p.from || "");
    const ch = String(p.ch || "");
    if (!M.sentReq) return;
    const matchReq = p.reqId && M.sentReq.reqId === p.reqId;
    const matchCh = !p.reqId && ch && M.sentReq.ch === ch;
    if (!matchReq && !matchCh) return;
    const at = now();
    const roundMs = at - M.sentReq.at;
    const within5s = roundMs <= cfg.ackWindowMs;
    const ok = !!p.ok;
    M.sentReq.acks.set(from, { id: from, name: String(p.name || "라이더"), ok, at, roundMs, within5s });
    M.stats.acks += 1;
    if (ok) { M.stats.acksOk += 1; } else { M.stats.acksNo += 1; }
    if (within5s) M.stats.acksWithin5s += 1; else M.stats.acksLate += 1;
    if (ok) {
      /* ack ok = 지금 같은 채널을 들으러 왔다는 뜻 — 즉시 인원에 반영 (sync 도 곧 도착) */
      upsertPeer(p, { listening: true, ch, chName: chNameOf(ch, p.chName), src: "ack" });
    }
    render();
  }

  /* ── 계산 ─────────────────────────────────────────────────────────────── */
  function alivePeers() {
    const t = now();
    const out = [];
    let changed = false;
    for (const [id, p] of M.peers) {
      if (t - (p.seenAt || 0) > cfg.ttlMs) {
        M.peers.delete(id);
        M.stats.ttlExpired += 1;
        if (M.consent && M.consent.from === id) M.consent = null;
        if (M.sentReq) M.sentReq.acks.delete(id);
        changed = true;
        continue;
      }
      out.push(p);
    }
    if (changed) render();
    return out;
  }
  function listenMap() {
    const map = new Map();
    const push = (ch, who) => {
      if (!ch) return;
      if (!map.has(ch)) map.set(ch, []);
      map.get(ch).push(who);
    };
    const me = myRadio();
    if (M.inRoom && me.listening && me.ch) push(me.ch, { id: myId(), name: myName(), me: true, at: M.joinedAt || 0, chName: me.name });
    for (const p of alivePeers()) if (p.listening && p.ch) push(p.ch, { id: p.id, name: p.name, me: false, at: p.seenAt || 0, chName: p.chName });
    return map;
  }
  /* 다수 우선 — 가장 많은 인원이 듣는 채널이 방 방송 (동률: 먼저 듣던 채널 → 이름순) */
  function roomChannelInfo(map) {
    const lm = map || listenMap();
    const cands = [];
    for (const [ch, arr] of lm) {
      const earliest = Math.min(...arr.map((x) => x.at || 0));
      const nm = arr.find((x) => x.chName) ? arr.find((x) => x.chName).chName : chNameOf(ch);
      cands.push({ ch, name: chNameOf(ch, nm), count: arr.length, earliest, listeners: arr });
    }
    if (!cands.length) return null;
    cands.sort((a, b) => b.count - a.count || a.earliest - b.earliest || String(a.ch).localeCompare(String(b.ch)));
    return cands[0];
  }
  function togetherCount(ch, map) {
    const lm = map || listenMap();
    return (lm.get(ch) || []).length;
  }

  function computeView() {
    if (!M.inRoom) return { kind: "hidden" };
    const me = myRadio();
    const t = now();
    if (M.consent && t - M.consent.at > cfg.consentTtlMs) M.consent = null;
    const lm = listenMap();
    const rc = roomChannelInfo(lm);

    /* 1) 받은 공유 제안 — 가장 먼저 (각자 상호 확인) */
    if (M.consent) {
      const c = M.consent;
      return { kind: "consent", ch: c.ch, name: chNameOf(c.ch, c.chName), fromName: c.fromName, from: c.from, reqId: c.reqId, ttlMs: cfg.consentTtlMs };
    }
    /* 2) 방 다수 방송이 있고 내가 그 채널을 안 듣는 경우 → 입장 선택 배너 */
    if (rc && !(me.listening && me.ch === rc.ch)) {
      if (M.entry && M.entry.ch === rc.ch) {
        return { kind: "kept", ch: rc.ch, name: rc.name, count: rc.count, canAsk: !!(me.listening && me.ch), myCh: me.ch, myChName: me.name };
      }
      return { kind: "entry", ch: rc.ch, name: rc.name, count: rc.count, myListening: me.listening, myCh: me.ch,
        keepLabel: me.listening ? "내 방송 유지" : "그냥 안 듣기" };
    }
    /* 3) 내가 보낸 공유 요청 진행 중 */
    if (M.sentReq && me.listening && M.sentReq.ch === me.ch) {
      const cnt = togetherCount(me.ch, lm);
      const age = t - M.sentReq.at;
      if (cnt >= 2) return { kind: "together", ch: me.ch, name: chNameOf(me.ch), count: cnt, shared: true };
      if (age < cfg.waitTtlMs) return { kind: "waiting", ch: me.ch, name: chNameOf(me.ch), count: cnt };
      return { kind: "shared_alone", ch: me.ch, name: chNameOf(me.ch), count: cnt };
    }
    /* 4) 아무도(또는 나 포함 같은 채널만) 안 듣는 상태에서 내 라디오를 켜고 있음 → 1탭 공유 제안 */
    if (me.listening && me.ch && (!rc || rc.ch === me.ch)) {
      const cnt = togetherCount(me.ch, lm);
      if (cnt >= 2) return { kind: "together", ch: me.ch, name: chNameOf(me.ch), count: cnt };
      if (!(M.dismissed && M.dismissed.ch === me.ch)) return { kind: "share", ch: me.ch, name: chNameOf(me.ch) };
      return { kind: "hidden" };
    }
    /* 5) 내가 방 다수 채널을 같이 듣는 중 */
    if (me.listening && me.ch && rc && rc.ch === me.ch) {
      const cnt = togetherCount(me.ch, lm);
      if (cnt >= 2) return { kind: "together", ch: me.ch, name: chNameOf(me.ch), count: cnt };
    }
    return { kind: "hidden" };
  }

  /* ── 렌더 ─────────────────────────────────────────────────────────────── */
  function ensureHost() {
    let host = document.getElementById(HOST_ID);
    if (host) return host;
    host = document.createElement("div");
    host.id = HOST_ID;
    host.className = "crs-host";
    host.hidden = true;
    host.setAttribute("aria-live", "polite");
    const head = document.getElementById("chat-head");
    const chatScreen = document.getElementById("screen-chat");
    try {
      if (chatScreen && head && head.parentElement === chatScreen) head.insertAdjacentElement("afterend", host);
      else if (chatScreen) chatScreen.insertBefore(host, chatScreen.firstChild);
      else document.body.appendChild(host);
    } catch (e) { try { document.body.appendChild(host); } catch (e2) {} }
    return host;
  }
  function eqHtml() { return '<span class="crs-eq" aria-hidden="true"><i></i><i></i><i></i></span>'; }
  function bannerHtml(v) {
    switch (v.kind) {
      case "entry":
        return `<div class="crs-banner" data-kind="entry">
  <div class="crs-row">${eqHtml()}<span class="crs-msg">현재 <b class="crs-num">${v.count}명</b>이 <b class="crs-ch">${esc(v.name)}</b> 청취 중</span></div>
  <div class="crs-acts">
    <button type="button" class="crs-btn crs-primary" data-crs-act="join" data-crs-ch="${esc(v.ch)}">같이 듣기</button>
    <button type="button" class="crs-btn" data-crs-act="keep" data-crs-ch="${esc(v.ch)}">${esc(v.keepLabel || "내 방송 유지")}</button>
  </div>
</div>`;
      case "kept":
        if (v.canAsk) {
          return `<div class="crs-banner" data-kind="kept">
  <div class="crs-row">${eqHtml()}<span class="crs-msg">방에서 <b class="crs-num">${v.count}명</b>이 <b class="crs-ch">${esc(v.name)}</b> 청취 중</span></div>
  <div class="crs-acts">
    <button type="button" class="crs-btn crs-primary" data-crs-act="join" data-crs-ch="${esc(v.ch)}">같이 듣기</button>
    <button type="button" class="crs-btn" data-crs-act="ask" data-crs-ch="${esc(v.myCh || "")}">내 방송 같이 듣기</button>
  </div>
</div>`;
        }
        return `<div class="crs-banner crs-slim" data-kind="kept">
  <div class="crs-row">${eqHtml()}<span class="crs-msg">방에서 <b class="crs-num">${v.count}명</b>이 <b class="crs-ch">${esc(v.name)}</b> 청취 중</span>
    <button type="button" class="crs-btn crs-btn-inline crs-primary" data-crs-act="join" data-crs-ch="${esc(v.ch)}">같이 듣기</button></div>
</div>`;
      case "share":
        return `<div class="crs-banner" data-kind="share">
  <div class="crs-row">${eqHtml()}<span class="crs-msg"><span class="crs-emoji" aria-hidden="true">📻</span> 내 라디오 <b class="crs-ch">${esc(v.name)}</b> 같이 들을까요?</span></div>
  <div class="crs-acts">
    <button type="button" class="crs-btn crs-primary" data-crs-act="share" data-crs-ch="${esc(v.ch)}">📻 방에 공유하기</button>
    <button type="button" class="crs-btn" data-crs-act="solo" data-crs-ch="${esc(v.ch)}">혼자 듣기</button>
  </div>
</div>`;
      case "waiting":
        return `<div class="crs-banner crs-slim" data-kind="waiting">
  <div class="crs-row"><span class="crs-spin" aria-hidden="true"></span><span class="crs-msg"><span class="crs-emoji" aria-hidden="true">📻</span> <b class="crs-ch">${esc(v.name)}</b> 공유 요청을 보냈어요 · 수락을 기다리는 중</span></div>
</div>`;
      case "shared_alone":
        return `<div class="crs-banner crs-slim" data-kind="shared_alone">
  <div class="crs-row">${eqHtml()}<span class="crs-msg"><span class="crs-emoji" aria-hidden="true">📻</span> 방에 공유 중 · <b class="crs-ch">${esc(v.name)}</b> · 아직 함께 듣는 사람이 없어요</span></div>
</div>`;
      case "together":
        return `<div class="crs-banner crs-slim crs-together" data-kind="together">
  <div class="crs-row">${eqHtml()}<span class="crs-msg crs-live">함께 듣는 중 <i class="crs-dot" aria-hidden="true">●</i> <b class="crs-num">${v.count}명</b></span><span class="crs-ch crs-ch-end">${esc(v.name)}</span></div>
</div>`;
      case "consent":
        return `<div class="crs-banner crs-consent" data-kind="consent" style="--crs-ttl:${Math.max(2000, v.ttlMs || cfg.consentTtlMs)}ms">
  <div class="crs-row">${eqHtml()}<span class="crs-msg"><b class="crs-who">${esc(v.fromName)}</b>님이 <b class="crs-ch">${esc(v.name)}</b> 같이 듣자고 해요</span></div>
  <div class="crs-acts">
    <button type="button" class="crs-btn crs-primary" data-crs-act="join" data-crs-ch="${esc(v.ch)}">같이 듣기</button>
    <button type="button" class="crs-btn" data-crs-act="keep" data-crs-ch="${esc(v.ch)}">그대로 듣기</button>
  </div>
  <i class="crs-ttl" aria-hidden="true"></i>
</div>`;
      default:
        return "";
    }
  }
  function viewSig(v) {
    return [v.kind, v.ch || "", v.name || "", v.count || "", v.fromName || "", v.keepLabel || "", v.ttlMs || "", v.canAsk ? 1 : 0, v.myCh || ""].join("|");
  }
  let renderQueued = false;
  function render(force) {
    if (renderQueued && !force) return;
    renderQueued = true;
    const run = () => {
      renderQueued = false;
      try { renderNow(force); } catch (e) {}
    };
    try { requestAnimationFrame(run); } catch (e) { run(); }
  }
  function renderNow(force) {
    const host = ensureHost();
    const v = computeView();
    M.lastView = v;
    const sig = viewSig(v);
    if (!force && sig === M._renderSig) { host.hidden = v.kind === "hidden"; return; }
    M._renderSig = sig;
    if (v.kind === "hidden") {
      host.hidden = true;
      host.dataset.kind = "hidden";
      if (host.innerHTML !== "") host.innerHTML = "";
      return;
    }
    host.hidden = false;
    host.dataset.kind = v.kind;
    host.innerHTML = bannerHtml(v);
  }

  /* ── 버튼 액션 (위임 1곳) ─────────────────────────────────────────────── */
  function playChannel(ch, byName) {
    try {
      const api = window.__rider && window.__rider.radio;
      if (api && typeof api.play === "function") { M.stats.playCalls += 1; api.play(ch); return true; }
      const S = window.__rider && window.__rider.state;
      if (S && S.radioStation && typeof S.radioStation.play === "function") { M.stats.playCalls += 1; S.radioStation.play(ch, { byName: byName || "방 방송" }); return true; }
    } catch (e) {}
    return false;
  }
  function requestShare() {
    const me = myRadio();
    if (!me.listening || !me.ch) return false;
    const reqId = rid("rq");
    M.sentReq = { reqId, ch: me.ch, chName: me.name, at: now(), acks: new Map() };
    M.dismissed = null;
    send({ t: "radio", k: "req", reqId, ch: me.ch, chName: me.name });
    sendPresence("sync");
    render();
    return true;
  }
  function onAction(act, ch) {
    const v = M.lastView || {};
    if (act === "join") {
      const target = ch || v.ch;
      if (!target) return;
      /* 받은 제안 수락 → ack(ok) 먼저, 그다음 내 라디오 전환(동의한 경우에만!) */
      if (v.kind === "consent" && M.consent) {
        const c = M.consent;
        M.consent = null;
        M.entry = { ch: c.ch, choice: "join", at: now() };
        sendAck(true, c);
        playChannel(c.ch, c.fromName + "님 제안");
        sendPresence("sync");
        render();
        return;
      }
      M.entry = { ch: target, choice: "join", at: now() };
      playChannel(target, "방 방송");
      sendPresence("sync");
      render();
      return;
    }
    if (act === "keep") {
      if (v.kind === "consent" && M.consent) {
        const c = M.consent;
        M.consent = null;
        M.entry = { ch: c.ch, choice: "keep", at: now() };
        sendAck(false, c);
        render();
        return;
      }
      M.entry = { ch: ch || v.ch, choice: "keep", at: now() };
      render();
      return;
    }
    if (act === "share" || act === "ask") {
      requestShare();
      return;
    }
    if (act === "solo") {
      M.dismissed = { ch: ch || v.ch, at: now() };
      render();
      return;
    }
  }
  function bindHost() {
    const host = ensureHost();
    if (host.__crsBound115) return;
    host.__crsBound115 = true;
    host.addEventListener("click", (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest("[data-crs-act]") : null;
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      try { onAction(btn.dataset.crsAct, btn.dataset.crsCh); } catch (e) {}
    });
  }

  /* ── 라디오 상태 변화 감지 (play/pause/stop 즉시 반영) ───────────────── */
  function onRadioChanged() {
    const r = myRadio();
    const sig = (r.listening ? "1" : "0") + "|" + (r.ch || "");
    if (sig === M.lastRadioSig) { render(); return; }
    M.lastRadioSig = sig;
    if (M.inRoom) {
      if (!r.listening && M.sentReq) M.sentReq = null;
      if (r.listening && M.dismissed && M.dismissed.ch !== r.ch) M.dismissed = null;
      sendPresence("sync");
    }
    render();
  }
  function hookStation() {
    try {
      const S = window.__rider && window.__rider.state;
      const st = S && S.radioStation;
      if (!st || st.__crsHooked115) return;
      st.__crsHooked115 = true;
      const orig = st.onChange;
      st.onChange = function (s) {
        try { if (typeof orig === "function") orig.call(st, s); } catch (e) {}
        try { onRadioChanged(s); } catch (e) {}
      };
      M.hooks.station = st;
    } catch (e) {}
  }

  /* ── 백엔드 이벤트/방 나가기 훅 ───────────────────────────────────────── */
  function hookBackend() {
    const S = window.__rider && window.__rider.state;
    const b = S && S.backend;
    if (!b || typeof b.on !== "function") return false;
    if (M.boundBackends.has(b)) return true;
    M.boundBackends.add(b);
    M.hooks.backend = b;
    try { b.on("radio", onRadioEvent); } catch (e) {}
    try { b.on("kicked", () => { try { releaseRoom("kicked"); } catch (e) {} }); } catch (e) {}
    /* 방 나가기 직전에 자동 공유 해제(bye)를 보내도록 leaveRoom 가로채기 — 유령 0명 */
    try {
      if (!b.__crsLeaveWrapped115 && typeof b.leaveRoom === "function") {
        b.__crsLeaveWrapped115 = true;
        const origLeave = b.leaveRoom.bind(b);
        b.leaveRoom = function (opts) {
          try { if (M.inRoom) releaseRoom((opts && opts.silent) ? "leave_silent" : "leave"); } catch (e) {}
          return origLeave(opts);
        };
      }
    } catch (e) {}
    return true;
  }

  /* ── 틱 루프 ──────────────────────────────────────────────────────────── */
  function tick() {
    try {
      if (!window.__rider || !window.__rider.state || !window.__rider.state.profile) return;
      hookBackend();
      hookStation();
      bindHost();
      const room = readRoom();
      if (room.inRoom) {
        if (!M.inRoom || M.roomCode !== room.code) {
          if (M.inRoom) releaseRoom("room_switch");
          enterRoom(room.code, room.name);
        }
        try { onRadioChanged(); } catch (e) {}
        /* 강제 전환 veto 유지 — 방에 있는 동안 항상 잠금 (앱이 리셋해도 재설정) */
        try { if (window.__rider.state.radioSoloHold !== room.code) window.__rider.state.radioSoloHold = room.code; } catch (e) {}
        if (now() - M.lastBeatAt >= cfg.heartbeatMs) sendPresence("sync");
        render();
      } else if (M.inRoom) {
        releaseRoom("left");
      } else {
        render();
      }
      alivePeers();
    } catch (e) {}
  }

  /* ── 부트 ─────────────────────────────────────────────────────────────── */
  function boot() {
    if (M.booted) return;
    if (!window.__rider || !window.__rider.state) { setTimeout(boot, 250); return; }
    M.booted = true;
    try { bindHost(); } catch (e) {}
    try { hookBackend(); hookStation(); } catch (e) {}
    /* 앱 종료 시 자동 공유 해제 (가능한 경로가 즉시, 실패 시 TTL 만료가 보증) */
    try {
      window.addEventListener("pagehide", () => { try { if (M.inRoom) releaseRoom("pagehide"); } catch (e) {} });
      window.addEventListener("beforeunload", () => { try { if (M.inRoom) releaseRoom("beforeunload"); } catch (e) {} });
    } catch (e) {}
    try { setInterval(tick, cfg.tickMs); } catch (e) {}
    try { tick(); } catch (e) {}
  }

  /* ── 공개 API ─────────────────────────────────────────────────────────── */
  window.__CREW_RADIO_SYNC__ = {
    version: VERSION,
    config(patch) {
      if (patch && typeof patch === "object") for (const k of Object.keys(cfg)) if (typeof patch[k] === "number" && patch[k] >= 100) cfg[k] = patch[k];
      return { ...cfg };
    },
    cfg: () => ({ ...cfg }),
    state() {
      const me = myRadio();
      const lm = listenMap();
      const counts = {};
      for (const [ch, arr] of lm) counts[ch] = arr.length;
      return {
        version: VERSION,
        inRoom: M.inRoom, roomCode: M.roomCode, roomName: M.roomName,
        me: { id: myId(), name: myName(), ch: me.ch, chName: me.name, listening: me.listening, status: me.status },
        soloHold: (() => { try { return window.__rider.state.radioSoloHold || null; } catch (e) { return null; } })(),
        peers: Array.from(M.peers.values()).map((p) => ({ ...p, ageMs: now() - (p.seenAt || 0) })),
        counts,
        roomChannel: (() => { const rc = roomChannelInfo(lm); return rc ? { ch: rc.ch, name: rc.name, count: rc.count } : null; })(),
        view: M.lastView,
        entry: M.entry, consent: M.consent,
        sentReq: M.sentReq ? { reqId: M.sentReq.reqId, ch: M.sentReq.ch, chName: M.sentReq.chName, at: M.sentReq.at, acks: Array.from(M.sentReq.acks.values()) } : null,
        stats: { ...M.stats },
        msgLog: M.msgLog.slice(-30),
        lastRecv: M.lastRecv,
        host: (() => { const h = document.getElementById(HOST_ID); if (!h) return null; const r = h.getBoundingClientRect(); return { hidden: !!h.hidden, kind: h.dataset.kind || "", h: Math.round(r.height), y: Math.round(r.y), w: Math.round(r.width), text: (h.innerText || "").replace(/\s+/g, " ").trim().slice(0, 200) }; })(),
      };
    },
    render: (force) => render(force !== false),
    _test: { onRadioEvent, tick, cfg, M },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  boot();
})();
