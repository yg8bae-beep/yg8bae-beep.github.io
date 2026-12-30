

import { RADIO_CHANNELS } from "./radio-data.js";

(function () {
  "use strict";
  if (window.__CREW_RADIO_SYNC__ && window.__CREW_RADIO_SYNC__.version === "4.3.115") return;

  const VERSION = "4.3.115";
  const PROTO_V = 115;
  const HOST_ID = "crs-host";

  const cfg = {
    heartbeatMs: 4000,    
    ttlMs: 15000,         
    ackWindowMs: 5000,    
    consentTtlMs: 12000,  
    waitTtlMs: 8000,      
    helloGraceMs: 350,    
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

   
  const M = {
    booted: false,
    inRoom: false,
    roomCode: null,
    roomName: "",
    joinedAt: 0,
    helloGraceUntil: 0,
    peers: new Map(),      
    consent: null,         
    sentReq: null,         
    entry: null,           
    dismissed: null,       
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
     
    const sentAt = Number(p.at) || 0;
    if (sentAt && sentAt < (M.joinedAt || 0) - 2000) return;
    if (sentAt && now() - sentAt > cfg.consentTtlMs) return;
    const reqId = String(p.reqId || (from + ":" + ch));
    const me = myRadio();
     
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
       
      upsertPeer(p, { listening: true, ch, chName: chNameOf(ch, p.chName), src: "ack" });
    }
    render();
  }

   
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

     
    if (M.consent) {
      const c = M.consent;
      return { kind: "consent", ch: c.ch, name: chNameOf(c.ch, c.chName), fromName: c.fromName, from: c.from, reqId: c.reqId, ttlMs: cfg.consentTtlMs };
    }
     
    if (rc && !(me.listening && me.ch === rc.ch)) {
      if (M.entry && M.entry.ch === rc.ch) {
        return { kind: "kept", ch: rc.ch, name: rc.name, count: rc.count, canAsk: !!(me.listening && me.ch), myCh: me.ch, myChName: me.name };
      }
      return { kind: "entry", ch: rc.ch, name: rc.name, count: rc.count, myListening: me.listening, myCh: me.ch,
        keepLabel: me.listening ? "내 방송 유지" : "그냥 안 듣기" };
    }
     
    if (M.sentReq && me.listening && M.sentReq.ch === me.ch) {
      const cnt = togetherCount(me.ch, lm);
      const age = t - M.sentReq.at;
      if (cnt >= 2) return { kind: "together", ch: me.ch, name: chNameOf(me.ch), count: cnt, shared: true };
      if (age < cfg.waitTtlMs) return { kind: "waiting", ch: me.ch, name: chNameOf(me.ch), count: cnt };
      return { kind: "shared_alone", ch: me.ch, name: chNameOf(me.ch), count: cnt };
    }
     
    if (me.listening && me.ch && (!rc || rc.ch === me.ch)) {
      const cnt = togetherCount(me.ch, lm);
      if (cnt >= 2) return { kind: "together", ch: me.ch, name: chNameOf(me.ch), count: cnt };
      if (!(M.dismissed && M.dismissed.ch === me.ch)) return { kind: "share", ch: me.ch, name: chNameOf(me.ch) };
      return { kind: "hidden" };
    }
     
    if (me.listening && me.ch && rc && rc.ch === me.ch) {
      const cnt = togetherCount(me.ch, lm);
      if (cnt >= 2) return { kind: "together", ch: me.ch, name: chNameOf(me.ch), count: cnt };
    }
    return { kind: "hidden" };
  }

   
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

   
  function hookBackend() {
    const S = window.__rider && window.__rider.state;
    const b = S && S.backend;
    if (!b || typeof b.on !== "function") return false;
    if (M.boundBackends.has(b)) return true;
    M.boundBackends.add(b);
    M.hooks.backend = b;
    try { b.on("radio", onRadioEvent); } catch (e) {}
    try { b.on("kicked", () => { try { releaseRoom("kicked"); } catch (e) {} }); } catch (e) {}
     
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

   
  function boot() {
    if (M.booted) return;
    if (!window.__rider || !window.__rider.state) { setTimeout(boot, 250); return; }
    M.booted = true;
    try { bindHost(); } catch (e) {}
    try { hookBackend(); hookStation(); } catch (e) {}
     
    try {
      window.addEventListener("pagehide", () => { try { if (M.inRoom) releaseRoom("pagehide"); } catch (e) {} });
      window.addEventListener("beforeunload", () => { try { if (M.inRoom) releaseRoom("beforeunload"); } catch (e) {} });
    } catch (e) {}
    try { setInterval(tick, cfg.tickMs); } catch (e) {}
    try { tick(); } catch (e) {}
  }

   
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
