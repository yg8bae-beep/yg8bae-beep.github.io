/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.108 — 행운 복권 선물(친구) · 레벨별 차등 (scratch/v43108_ticket_gift/DESIGN.md)
 *  · 내 RPM을 보내는 게 아니다 — 매일 무료 발급되는 행운 복권을 친구에게 보내고 받은 사람이 열면 랜덤 RPM.
 *  · 현금 출혈 0원 · 1인 1일 명목 상한 R×M(200~5,000원) · 전역 1일 1,000,000 RPM 휴즈(서버).
 *  · 비모듈 IIFE → window.TicketGift. 서버 로그인 시 /api/ticket/* · 오프라인/데모는 로컬 미리보기(같은 규칙).
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var VERSION = "4.3.108";
  var LS_LOCAL = "rider_ticket_local_v1";
  var LS_SEEN = "rider_ticket_seen_v1";
  var TICKET_GLOBAL_DAILY_RPM_CAP = 1000000;
  var TICKET_GLOBAL_DAILY_GRANT_CAP = 50000;
  var TIER = [
    { key: "T1", name: "입문 라이더", grade: "bronze", gradeLabel: "브론즈", lvMin: 1, lvMax: 9, xpMin: 0, xpMax: 449, grant: 1, grantSlots: ["attend"], recv: 2, maxPrize: 100, slots: 10, minSend: 3, table: [[10, 50], [30, 30], [50, 15], [100, 5]], ev: 26.5 },
    { key: "T2", name: "골목 에이스", grade: "silver", gradeLabel: "실버", lvMin: 10, lvMax: 24, xpMin: 450, xpMax: 1199, grant: 2, grantSlots: ["attend", "ride"], recv: 3, maxPrize: 300, slots: 20, minSend: 10, table: [[10, 46], [30, 30], [50, 15], [100, 7], [300, 2]], ev: 34.1 },
    { key: "T3", name: "베테랑 라이더", grade: "gold", gradeLabel: "골드", lvMin: 25, lvMax: 44, xpMin: 1200, xpMax: 2199, grant: 2, grantSlots: ["attend", "ride"], recv: 3, maxPrize: 500, slots: 35, minSend: 25, table: [[10, 42], [30, 28], [50, 16], [100, 9], [300, 4], [500, 1]], ev: 46.6 },
    { key: "T4", name: "도로의 마스터", grade: "platinum", gradeLabel: "플래티넘", lvMin: 45, lvMax: 69, xpMin: 2200, xpMax: 3449, grant: 3, grantSlots: ["attend", "ride", "open"], recv: 4, maxPrize: 500, slots: 50, minSend: 45, table: [[10, 36], [30, 27], [50, 17], [100, 12], [300, 6], [500, 2]], ev: 60.2 },
    { key: "T5", name: "지역 레전드", grade: "diamond", gradeLabel: "다이아", lvMin: 70, lvMax: 89, xpMin: 3450, xpMax: 4449, grant: 3, grantSlots: ["attend", "ride", "open"], recv: 4, maxPrize: 1000, slots: 65, minSend: 70, table: [[10, 30], [30, 26], [50, 18], [100, 14], [300, 8], [500, 3.5], [1000, 0.5]], ev: 80.3 },
    { key: "T6", name: "맥시멈 엠퍼러", grade: "maximum", gradeLabel: "맥시멈", lvMin: 90, lvMax: 99, xpMin: 4450, xpMax: null, grant: 4, grantSlots: ["attend", "ride", "open", "streak7"], recv: 5, maxPrize: 1000, slots: 80, minSend: 90, table: [[10, 25], [30, 25], [50, 18], [100, 15], [300, 10], [500, 5.5], [1000, 1.5]], ev: 106.5 }
  ];
  var GRADE_ORDER = { bronze: 1, silver: 2, gold: 3, platinum: 4, diamond: 5, maximum: 6 };
  var GRADE_LABEL = { bronze: "브론즈", silver: "실버", gold: "골드", platinum: "플래티넘", diamond: "다이아", maximum: "맥시멈" };
  var FRIEND_UNLOCK_LEVEL = 2, SEND_UNLOCK_LEVEL = 3;
  var RECEIVED_TTL_MS = 7 * 24 * 3600 * 1000;
  var state = null, timer = null, bound = false;
  /* v4.3.109: /api/ticket/state 404(Worker 미배포) 반복 폴링 차단 — 이 세션에서 즉시 중단하고 로컬 모드로 폴백 */
  var pollStopped = false, pollStoppedReason = "", pollCount = 0;

  function S() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
  function ECON() { try { return window.ECON || null; } catch (e) { return null; } }
  function sab(n) { return Math.max(0, Math.floor(Number(n) || 0)); }
  function levelOfXp(xp) { return Math.max(1, Math.min(99, 1 + Math.floor(sab(xp) / 50))); }
  function tierOfXp(xp) { var lv = levelOfXp(xp); for (var i = 0; i < TIER.length; i += 1) if (lv >= TIER[i].lvMin && lv <= TIER[i].lvMax) return TIER[i]; return TIER[0]; }
  function tierOfLevel(lv) { for (var i = 0; i < TIER.length; i += 1) if (lv >= TIER[i].lvMin && lv <= TIER[i].lvMax) return TIER[i]; return TIER[0]; }
  function lowerGrade(a, b) { return (GRADE_ORDER[a] || 1) <= (GRADE_ORDER[b] || 1) ? a : b; }
  function tableOfGrade(g) { for (var i = 0; i < TIER.length; i += 1) if (TIER[i].grade === g) return TIER[i].table; return TIER[0].table; }
  function evOfGrade(g) { for (var i = 0; i < TIER.length; i += 1) if (TIER[i].grade === g) return TIER[i].ev; return TIER[0].ev; }
  function maxPrizeOfGrade(g) { for (var i = 0; i < TIER.length; i += 1) if (TIER[i].grade === g) return TIER[i].maxPrize; return 100; }
  function slotCapOf(level) { if ((+level || 1) < FRIEND_UNLOCK_LEVEL) return 0; return tierOfLevel(+level || 1).slots; }
  /* 확률표 추첨 — 1~10000 정수 → 누적 가중치(서버는 crypto.getRandomValues, 로컬 미리보기는 Math.random) */
  function rollTable(table, u) { var x = (typeof u === "number" ? u : Math.random()) * 10000; var acc = 0; for (var i = 0; i < table.length; i += 1) { acc += table[i][1] * 100; if (x < acc) return table[i][0]; } return table[table.length - 1][0]; }
  function kstDay(ts) { var d = new Date((+ts || Date.now()) + 9 * 3600 * 1000); return d.toISOString().slice(0, 10); }
  function kstEndOfDay(ts) { var d = new Date((+ts || Date.now()) + 9 * 3600 * 1000); d.setUTCHours(23, 59, 59, 999); return d.getTime() - 9 * 3600 * 1000; }
  function myXp() { try { var st = ECON() && ECON().getState ? ECON().getState() : null; return sab(st && st.xp); } catch (e) { return 0; } }
  function myLevel() { return levelOfXp(myXp()); }
  function unlockText(level, xp) {
    if (level < 2) return "친구는 Lv.2 · 출석·운행 3일에서 열려요";
    if (level < 3) return "Lv.3 · 출석·운행 5일에서 복권 선물이 열려요";
    var next = null; for (var i = 0; i < TIER.length; i += 1) if (TIER[i].lvMin > level) { next = TIER[i]; break; }
    if (!next) return "최고 등급 — 맥시멈 복권까지 열렸어요";
    var xpLeft = Math.max(0, next.xpMin - sab(xp));
    var days = Math.ceil(xpLeft / 20);
    return "Lv." + next.lvMin + " · 운행 " + days + "일(XP " + next.xpMin.toLocaleString() + ")에서 " + next.gradeLabel + " 복권 · 친구 " + next.slots + "명 해금";
  }
  function nextUnlock(level, xp) {
    if (level < 2) return { level: 2, xpNeed: 50, xpLeft: Math.max(0, 50 - sab(xp)), copy: unlockText(level, xp) };
    if (level < 3) return { level: 3, xpNeed: 100, xpLeft: Math.max(0, 100 - sab(xp)), copy: unlockText(level, xp) };
    for (var i = 0; i < TIER.length; i += 1) if (TIER[i].lvMin > level) return { level: TIER[i].lvMin, xpNeed: TIER[i].xpMin, xpLeft: Math.max(0, TIER[i].xpMin - sab(xp)), copy: unlockText(level, xp) };
    return null;
  }
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function toast(m, t) { try { if (window.__rider && window.__rider.toast) window.__rider.toast(m, t || ""); } catch (e) {} }
  function api(path, opts) { try { var s = S(); if (s && s.riderAuth && s.riderAuth.api) return s.riderAuth.api(path, opts || {}); } catch (e) {} return Promise.reject(new Error("no_auth")); }
  function signedIn() { try { var s = S(); return !!(s && s.riderAuth && (s.riderAuth.uid || (s.riderAuth.isSignedIn && s.riderAuth.isSignedIn()))); } catch (e) { return false; } }

  /* ── 로컬 상태(오프라인·데모 미리보기) ── */
  function localLoad() { try { var v = JSON.parse(localStorage.getItem(LS_LOCAL) || "null"); if (v && v.day === kstDay()) return v; } catch (e) {} return { day: kstDay(), seq: 0, owned: [], received: [], sent: [], today: { granted: 0, sent: 0, received: 0, opened: 0, rpmWon: 0 } }; }
  function localSave(v) { try { localStorage.setItem(LS_LOCAL, JSON.stringify(v)); } catch (e) {} }
  function localState() {
    var v = localLoad(); var xp = myXp(); var lv = levelOfXp(xp); var t = tierOfLevel(lv);
    var now = Date.now();
    v.owned = v.owned.filter(function (k) { return k.expiresAt > now && k.state === "owned"; });
    v.received.forEach(function (k) { if (k.state === "received" && k.expiresAt <= now) k.state = "expired"; });
    localSave(v);
    return { server: false, day: v.day, xp: xp, level: lv, levelTitle: t.name, tier: t.key, grade: t.grade, gradeLabel: t.gradeLabel, unlocked: lv >= 2, canSend: lv >= SEND_UNLOCK_LEVEL, next: nextUnlock(lv, xp), cap: { grant: t.grant, send: t.grant, receive: t.recv, open: t.recv, friendSlots: t.slots, minSendLevel: t.minSend, maxPrize: t.maxPrize }, today: v.today, toSend: v.owned, received: v.received.filter(function (k) { return k.state === "received"; }), sent: v.sent, table: t.table, ev: t.ev, global: { rpmPaidToday: 0, rpmCap: TICKET_GLOBAL_DAILY_RPM_CAP, fuse: false } };
  }
  function localGrant() {
    var st = localState(); if (!st.unlocked) return { ok: false, code: "locked_level" };
    var v = localLoad(); var t = tierOfLevel(st.level); var granted = [];
    var attendDone = false; try { var es = ECON() && ECON().getState ? ECON().getState() : null; attendDone = !!(es && es.checkedInToday); } catch (e) {}
    var rideKm = 0; try { var es2 = ECON() && ECON().getState ? ECON().getState() : null; rideKm = 0; } catch (e) {}
    var slots = t.grantSlots;
    for (var i = 0; i < slots.length; i += 1) {
      var sl = slots[i]; if (v.today.granted >= t.grant) break;
      if (sl === "attend") { if (!attendDone) continue; }
      else if (sl === "ride") { if (v.today.granted < 1) continue; }
      else if (sl === "open") { if (v.today.opened < 1) continue; }
      else if (sl === "streak7") { if (v.today.granted < 3) continue; }
      if (v.owned.some(function (k) { return k.slot === sl; })) continue;
      v.seq += 1; var tk = { id: "tk_l" + Date.now().toString(36) + v.seq, grade: t.grade, source: "grant", slot: sl, state: "owned", expiresAt: kstEndOfDay() };
      v.owned.push(tk); v.today.granted += 1; granted.push(tk);
    }
    localSave(v); return { ok: true, granted: granted, state: localState() };
  }
  function localSend(ref, nick) {
    var st = localState(); if (!st.canSend) return { ok: false, code: "locked_level", msg: unlockText(st.level, st.xp) };
    var v = localLoad(); var t = tierOfLevel(st.level);
    if (v.today.sent >= t.grant) return { ok: false, code: "send_cap", msg: "오늘 보낼 수 있는 복권을 다 보냈어요" };
    if (v.sent.some(function (k) { return k.toRef === ref; })) return { ok: false, code: "pair_cap", msg: "같은 친구에게는 하루 1장만 보낼 수 있어요" };
    var i = -1; for (var j = 0; j < v.owned.length; j += 1) if (v.owned[j].state === "owned" && v.owned[j].expiresAt > Date.now()) { i = j; break; }
    if (i < 0) return { ok: false, code: "no_ticket", msg: "보낼 복권이 없어요 — 출석·운행 후 다시 받아보세요" };
    var tk = v.owned.splice(i, 1)[0]; v.today.sent += 1; tk.toRef = ref; tk.toName = nick || "라이더"; tk.sentAt = Date.now();
    v.sent.unshift({ id: tk.id, toName: tk.toName, grade: tk.grade, state: "sent", sentAt: tk.sentAt });
    localSave(v);
    return { ok: true, grade: tk.grade, state: localState() };
  }
  function localOpen(id) {
    var st = localState(); var t = tierOfLevel(st.level); var v = localLoad();
    if (v.today.opened >= t.recv) return { ok: false, code: "open_cap", msg: "오늘은 " + t.recv + "장 다 열었어요 — 내일 00:00에 다시 열려요" };
    var i = -1; for (var j = 0; j < v.received.length; j += 1) if (v.received[j].id === id) { i = j; break; }
    if (i < 0) return { ok: false, code: "no_ticket", msg: "받은 복권을 찾을 수 없어요" };
    var tk = v.received[i]; if (tk.state !== "received" || tk.expiresAt <= Date.now()) return { ok: false, code: "expired", msg: "만료된 복권이에요" };
    var grade = lowerGrade(tk.grade, t.grade); var fuse = (v.today.rpmWon >= TICKET_GLOBAL_DAILY_RPM_CAP);
    var award = fuse ? 10 : rollTable(tableOfGrade(grade));
    tk.state = "opened"; tk.award = award; tk.openedAt = Date.now(); v.today.opened += 1; v.today.rpmWon += award;
    v.sent.forEach(function (s2) { if (s2.id === id) { s2.state = "opened"; s2.award = award; } });
    localSave(v);
    /* 로컬 미리보기 RPM 적립 — 로그인 상태에서는 서버 econ_ledger 가 적립(클라 적립 0) */
    if (!signedIn()) { try { var E = ECON(); if (E && E.actions && E.actions.econAwardRpm) { var r = E.actions.econAwardRpm(award, "행운 복권", "ticket:" + id); } } catch (e) {} }
    return { ok: true, award: award, grade: grade, gradeLabel: GRADE_LABEL[grade], fromName: tk.fromName || "", fuse: fuse, state: localState() };
  }
  /* 받은 복권 시뮬레이션(로컬 데모: 친구가 보내왔다고 가정) */
  function localReceiveDemo() {
    var st = localState(); if (!st.unlocked) return null;
    var v = localLoad(); var t = tierOfLevel(st.level); var g = lowerGrade(t.grade, "silver");
    var tk = { id: "tk_r" + Date.now().toString(36), grade: g, source: "gift", state: "received", fromName: "바람의라이더", fromRef: "fr_demo", receivedAt: Date.now(), expiresAt: Date.now() + RECEIVED_TTL_MS };
    v.received.unshift(tk); v.today.received += 1; localSave(v); return tk;
  }

  /* ── 동기화 ── */
  function isNotFoundError(e) {
    try {
      if (!e) return false;
      if (+e.status === 404) return true;
      var c = String(e.code || "").toLowerCase();
      if (c === "http_404" || c === "not_found" || c === "route_not_found") return true;
      return /\b404\b|not found/i.test(String(e.message || ""));
    } catch (_) { return false; }
  }
  function stopStatePolling(err) {
    try {
      if (pollStopped) return;
      pollStopped = true;
      pollStoppedReason = String((err && (err.code || err.message)) || "http_404");
      if (timer) { clearInterval(timer); timer = null; }
      try { console.info("[TicketGift] /api/ticket/state 404 — 이 세션 폴링 중단(로컬 모드)"); } catch (_) {}
    } catch (_) {}
  }
  function refresh(force) {
    if (pollStopped && force !== true) { state = localState(); state.pollStopped = true; return Promise.resolve(state); }
    if (signedIn()) {
      pollCount += 1;
      return api("/ticket/state", { method: "GET" }).then(function (r) { if (r && r.state) { state = r.state; state.server = true; notifyNew(); } return state; }).catch(function (e) {
        if (isNotFoundError(e)) stopStatePolling(e);
        state = localState(); if (pollStopped) state.pollStopped = true; return state;
      });
    }
    state = localState(); return Promise.resolve(state);
  }
  function notifyNew() {
    try {
      var seen = JSON.parse(localStorage.getItem(LS_SEEN) || "[]"); if (!Array.isArray(seen)) seen = [];
      var fresh = (state.received || []).filter(function (k) { return seen.indexOf(k.id) < 0 && k.isNew !== false; });
      fresh.forEach(function (k) { seen.unshift(k.id); toast((k.fromName || "친구") + "님이 행운 복권을 보냈어요 — 열어보세요!", "ok"); });
      localStorage.setItem(LS_SEEN, JSON.stringify(seen.slice(0, 100)));
    } catch (e) {}
  }
  function grant() {
    if (signedIn()) return api("/ticket/grant", { method: "POST", body: {} }).then(function (r) { if (r && r.state) state = r.state; return r; }).catch(function (e) { if (isNotFoundError(e)) stopStatePolling(e); return { ok: false, msg: "복권 발급을 확인하지 못했어요" }; });
    return Promise.resolve(localGrant());
  }
  function send(toRef, toNick) {
    if (signedIn()) return api("/ticket/send", { method: "POST", body: { toRef: toRef } }).then(function (r) { if (r && r.state) state = r.state; return r; }).catch(function (e) { if (isNotFoundError(e)) stopStatePolling(e); return { ok: false, msg: (e && e.message) || "보내지 못했어요" }; });
    return Promise.resolve(localSend(toRef, toNick));
  }
  function open(id) {
    if (signedIn()) return api("/ticket/open", { method: "POST", body: { ticketId: id } }).then(function (r) { if (r && r.state) state = r.state; return r; }).catch(function (e) { if (isNotFoundError(e)) stopStatePolling(e); return { ok: false, msg: (e && e.message) || "열지 못했어요" }; });
    return Promise.resolve(localOpen(id));
  }

  /* ── UI HTML ── */
  function cardHTML() {
    var st = state || localState(); var lv = st.level || 1; var t = tierOfLevel(lv); var xp = st.xp || 0;
    if (lv < 2) {
      var pct = Math.min(100, Math.round(xp / 50 * 100));
      return '<div class="tk-card tk-locked" id="tk-card" data-tk-level="' + lv + '"><div class="tk-head"><b>행운 복권</b><span class="tk-grade">Lv.' + lv + '</span></div><div class="tk-lock-txt">친구는 Lv.2 · 출석·운행 3일에서 열려요</div><div class="tk-bar"><i style="width:' + pct + '%"></i></div><div class="tk-sub">지금까지 ' + xp + ' XP · 조금만 더!</div></div>';
    }
    var toSend = (st.toSend || []).length, received = (st.received || []).length, newCnt = (st.received || []).filter(function (k) { return k.isNew; }).length;
    var today = st.today || { granted: 0, sent: 0, received: 0, opened: 0, rpmWon: 0 };
    var next = st.next;
    var sendBtn = st.canSend ? '<button class="tk-btn tk-btn-primary" type="button" data-tk-act="send">친구에게 보내기</button>' : '<button class="tk-btn tk-btn-ghost" type="button" data-tk-act="locksend">' + esc(unlockText(lv, xp)) + '</button>';
    return '<div class="tk-card" id="tk-card" data-tk-level="' + lv + '" data-tk-grade="' + t.grade + '">' +
      '<div class="tk-head"><b>행운 복권</b><span class="tk-grade tk-g-' + t.grade + '">' + t.gradeLabel + ' · Lv.' + lv + '</span><button class="tk-link" type="button" data-tk-act="history">내역 · 확률</button></div>' +
      '<div class="tk-stats"><div class="tk-stat"><small>보낼 복권</small><b>' + toSend + '장</b></div><div class="tk-stat"><small>받은 복권</small><b>' + received + '장' + (newCnt ? ' <em>' + newCnt + ' 새것</em>' : '') + '</b></div><div class="tk-stat"><small>오늘 열기</small><b>' + today.opened + ' / ' + t.recv + '장</b></div></div>' +
      '<div class="tk-sub">오늘 출석 ' + (today.granted > 0 ? '✓' : '· 출석하면 1장') + ' · 받은 복권은 7일 안에 · 하루 ' + t.recv + '장까지</div>' +
      '<div class="tk-actions">' + (received ? '<button class="tk-btn tk-btn-primary" type="button" data-tk-act="openlist">받은 복권 열기</button>' : '') + sendBtn + '</div>' +
      (next ? '<div class="tk-next">' + esc(next.copy) + '</div>' : '') + '</div>';
  }
  function cardHTMLNoXp() { return cardHTML(); }
  function ticketListSheet() {
    var st = state || localState(); var list = st.received || [];
    var rows = list.length ? list.map(function (k) {
      var g = lowerGrade(k.grade, tierOfLevel(st.level).grade);
      return '<button class="tk-tkrow" type="button" data-tk-open="' + esc(k.id) + '"><span class="tk-tkico">🎟</span><span class="tk-tkmain"><b>' + GRADE_LABEL[g] + ' 복권</b><small>' + esc(k.fromName || "친구") + '님이 보냄 · 최대 ' + maxPrizeOfGrade(g) + ' RPM</small></span><span class="tk-tkgo">열기 ›</span></button>';
    }).join("") : '<div class="tk-empty">아직 받은 복권이 없어요 — 친구에게 먼저 보내보세요</div>';
    openSheetSafe({ title: "받은 행운 복권", desc: "탭해서 열기 · 여는 순간 결과가 정해져요", body: '<div class="tk-sheet">' + rows + '<div class="tk-note">RPM은 앱 내 아이템 전용 · 현금 환급·양도 불가</div></div>' });
  }
  function sendSheet(toRef, toNick) {
    var st = state || localState(); if (!st.canSend) { toast(unlockText(st.level, st.xp), "err"); return; }
    var t = tierOfLevel(st.level); var xp = st.xp || 0;
    var friends = []; try { var fr = window.__rider && window.__rider.getFriends ? window.__rider.getFriends() : null; if (Array.isArray(fr)) friends = fr; } catch (e) {}
    if (toRef) friends = [{ ref: toRef, nickname: toNick || "라이더" }];
    var rows = friends.length ? friends.slice(0, 60).map(function (f) {
      var g = lowerGrade(t.grade, "silver");
      var sentToday = (st.sent || []).some(function (k) { return k.toRef === f.ref; });
      var noTicket = (st.toSend || []).length <= 0;
      var dis = sentToday || noTicket;
      return '<div class="tk-frow"><span class="tk-tkmain"><b>' + esc(f.nickname || "라이더") + '</b><small>' + GRADE_LABEL[g] + ' 복권 도착 · 최대 ' + maxPrizeOfGrade(g) + ' RPM</small></span><button class="tk-btn ' + (dis ? 'tk-btn-ghost' : 'tk-btn-primary') + '" type="button" data-tk-send="' + esc(f.ref) + '" data-tk-nick="' + esc(f.nickname || "라이더") + '" ' + (dis ? 'disabled' : '') + '>' + (sentToday ? '오늘 보냄' : (noTicket ? '복권 없음' : '보내기')) + '</button></div>';
    }).join("") : '<div class="tk-empty">친구가 없어요 — 친구 탭에서 별명으로 친구를 추가해 보세요</div>';
    openSheetSafe({ title: "행운 복권 보내기", desc: "보낼 수 있는 복권 " + (st.toSend || []).length + "장 · 받는 친구 등급으로 열려요 — " + t.gradeLabel + " 최대 " + t.maxPrize + " RPM", body: '<div class="tk-sheet">' + rows + '<div class="tk-note">같은 친구에게 하루 1장 · 하루 ' + t.grant + '장까지 · 보내는 사람 RPM 차감 0</div></div>' });
  }
  function openResultSheet(res) {
    var v = res && res.award || 0;
    openSheetSafe({ title: "+" + v + " RPM", desc: (res && res.gradeLabel ? res.gradeLabel : "") + " 복권 · " + (res && res.fromName ? res.fromName + "님 덕분이에요" : "행운 복권"), body: '<div class="tk-result"><div class="tk-rew">+' + v + ' RPM</div><div class="tk-note">RPM은 앱 내 아이템 전용 · 현금 환급·양도 불가</div><div class="tk-actions"><button class="tk-btn tk-btn-primary" type="button" data-tk-act="close">내 복권함으로</button></div></div>' });
    try { if (window.__rider && window.__rider.refreshPointsUi) window.__rider.refreshPointsUi(); } catch (e) {}
  }
  function historySheet() {
    var st = state || localState(); var t = tierOfLevel(st.level);
    var rowsTable = (st.table || t.table).map(function (r) { return '<tr><td>' + r[0].toLocaleString() + ' RPM</td><td>' + r[1] + '%</td></tr>'; }).join("");
    var sent = (st.sent || []).map(function (k) { return '<div class="tk-hrow"><span>보냄 → ' + esc(k.toName || "친구") + (k.state === "opened" ? ' · 열었어요 +' + (k.award || 0) + ' RPM' : ' · 기다리는 중') + '</span><small>' + esc(k.grade ? GRADE_LABEL[k.grade] : "") + '</small></div>'; }).join("");
    openSheetSafe({ title: "행운 복권 내역", desc: "내 등급 확률 · " + t.gradeLabel + " (기대 " + t.ev + " RPM)", body: '<div class="tk-sheet"><div class="tk-htable"><b>확률표</b><table><thead><tr><th>당첨 RPM</th><th>확률</th></tr></thead><tbody>' + rowsTable + '</tbody></table></div>' + (sent ? '<div class="tk-htable"><b>보낸 내역</b>' + sent + '</div>' : "") + '<div class="tk-note">복권은 무료로 지급되고 구매·교환할 수 없어요 · RPM은 현금 환급·양도 불가, 앱 내 아이템 전용</div></div>' });
  }
  function openSheetSafe(o) {
    try { if (window.__rider && window.__rider.openSheetHtml) { window.__rider.openSheetHtml(o); return; } } catch (e) {}
    try { var A = window.__rider && window.__rider.actions; if (A && A.openSheet) { A.openSheet(o); return; } } catch (e) {}
    toast(o && o.title ? o.title + " — " + (o.desc || "") : "열 수 없어요");
  }

  /* ── 클릭 위임 ── */
  function onClick(e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t) return false;
    var b;
    if ((b = t.closest("[data-tk-act]"))) {
      var act = b.dataset.tkAct;
      if (act === "send") { sendSheet(); return true; }
      if (act === "locksend") { toast(unlockText(myLevel(), myXp()), "err"); return true; }
      if (act === "openlist") { ticketListSheet(); return true; }
      if (act === "history") { historySheet(); return true; }
      if (act === "close") { try { window.__rider.actions.closeSheet(); } catch (err) {} return true; }
    }
    if ((b = t.closest("[data-tk-open]"))) {
      var id = b.dataset.tkOpen;
      open(id).then(function (res) { if (!res || res.ok === false) { toast((res && res.msg) || "열지 못했어요", "err"); return; } openResultSheet(res); }).catch(function () {});
      return true;
    }
    if ((b = t.closest("[data-tk-send]"))) {
      var ref = b.dataset.tkSend, nick = b.dataset.tkNick || "라이더";
      b.disabled = true;
      send(ref, nick).then(function (res) {
        if (!res || res.ok === false) { toast((res && res.msg) || "보내지 못했어요", "err"); b.disabled = false; return; }
        toast(nick + "님에게 행운 복권을 보냈어요", "ok");
        try { window.__rider.actions.closeSheet(); } catch (err) {}
        try { window.__rider.refreshFriendsPanel && window.__rider.refreshFriendsPanel(); } catch (err) {}
        render();
      });
      return true;
    }
    return false;
  }
  function friendTicketBtn(fr) {
    var st = state || localState(); if ((st.level || 1) < 2) return "";
    return '<button class="fr-tk-btn" type="button" data-fr-ticket="' + esc(fr.ref) + '" data-fr-nick="' + esc(fr.nickname || "") + '" aria-label="' + esc((fr.nickname || "") + "님에게 행운 복권 보내기") + '">🎟</button>';
  }
  function render() { try { var el = document.getElementById("tk-card"); if (el) { var tmp = document.createElement("div"); tmp.innerHTML = cardHTML(); el.parentNode.replaceChild(tmp.firstChild, el); } } catch (e) {} }
  function init() {
    if (bound) return; bound = true;
    document.addEventListener("click", function (e) { try { if (onClick(e)) { e.preventDefault(); e.stopPropagation(); } } catch (err) {} }, true);
    refresh().then(render);
    timer = setInterval(function () { try { if (pollStopped) { if (timer) { clearInterval(timer); timer = null; } return; } if (document.visibilityState === "visible") { refresh().then(render); } } catch (e) {} }, 30000);
  }
  window.TicketGift = {
    VERSION: VERSION, TIER: TIER, levelOfXp: levelOfXp, tierOfXp: tierOfXp, tierOfLevel: tierOfLevel, lowerGrade: lowerGrade, slotCapOf: slotCapOf, unlockText: unlockText, nextUnlock: nextUnlock,
    rollTable: rollTable, evOfGrade: evOfGrade, maxPrizeOfGrade: maxPrizeOfGrade, cardHTML: cardHTML, friendTicketBtn: friendTicketBtn,
    refresh: refresh, grant: grant, send: send, open: open, localState: localState, localGrant: localGrant, localSend: localSend, localOpen: localOpen, localReceiveDemo: localReceiveDemo,
    ticketListSheet: ticketListSheet, sendSheet: sendSheet, historySheet: historySheet, state: function () { return state || localState(); }, init: init,
    formatDay: kstDay, _setState: function (s) { state = s; }, TICKET_GLOBAL_DAILY_RPM_CAP: TICKET_GLOBAL_DAILY_RPM_CAP, TICKET_GLOBAL_DAILY_GRANT_CAP: TICKET_GLOBAL_DAILY_GRANT_CAP,
    pollStopped: function () { return pollStopped; }, pollStoppedReason: function () { return pollStoppedReason; }, pollCount: function () { return pollCount; }, stopStatePolling: stopStatePolling, isNotFoundError: isNotFoundError, _resetPollForTest: function () { pollStopped = false; pollStoppedReason = ""; pollCount = 0; }
  };
  (function wait() { if (window.__rider && window.__rider.state) { init(); return; } setTimeout(wait, 200); })();
})();
