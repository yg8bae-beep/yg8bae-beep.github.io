/*!
 * MAXIMUM RIDER v4.3.124 — 채팅 배지 브리지 (chat_badge_v43124.js ↔ 앱)
 * ---------------------------------------------------------------------------
 * · window.MXChatBadge(독립 모듈)를 앱의 실제 상태(window.__rider.state/actions)에 연결한다.
 * · app.js 수정 0줄 — index.html 에 css/js 3줄, app.js 버전 2값만 바꾼다.
 * · 안 읽음의 단일 진실 원천 = 앱 카운터 (S.communityUnread[code] · S.chatUnread)
 *     → 모듈의 방별 안 읽음(msgs − lastReadId)으로 미러링한다.
 * · 방 열림/닫힘 = S.screen · S.chatListOpen · S.room 에서 판정 (행 클릭 자동 읽음 autoOpen:false).
 * · 저장은 모듈 자체 localStorage 2키(mxm_chat_last_read_v43124 · mxm_chat_muted_v43124) 그대로.
 * · 비용 0원 · 새 서버 API 0 · 외부 요청 0.
 */
(function () {
  "use strict";
  if (window.__mxChatBridge) return;
  var VERSION = "4.3.124";
  var POLL_MS = 1000;   // v4.3.124: 250ms → 1000ms (렌더/동기화 액션 래핑으로 같은 틱 반영)
  var DEFAULT_REGION = "seoul-songpa";
  var REGION_IDS = {
    all: 1, "seoul-songpa": 1, "seoul-gangnam": 1, "seoul-gangbuk": 1, "seoul-gangseo": 1,
    gyeonggi: 1, incheon: 1, busan: 1, daegu: 1, daejeon: 1, gwangju: 1, jeju: 1
  };

  var B = null;      // MXChatBadge 인스턴스
  var seq = 0;       // 합성 메시지 id 꼬리(0~999)
  var regionKeyCache = {};   // regionId → 이 빌드의 행 pinKey (roomPinKeyOf 규칙: region+id → "t:"+id)
  var activeCache = { sig: "", id: null };

  function S_() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
  function A_() { try { return (window.__rider && window.__rider.actions) || null; } catch (e) { return null; } }
  function up(s) { return String(s === undefined || s === null ? "" : s).toUpperCase(); }

  // 시간 기반 단조 증가 id — 재시작(새로고침) 뒤에도 저장된 lastReadId 보다 항상 크다.
  function nextId() {
    seq = (seq + 1) % 1000;
    return Date.now() * 1000 + seq;
  }

  function currentRegionId(S) {
    var c = String((S && S.settings && S.settings.chatRegion) || "");
    if (/^d_\d{5}$/.test(c) || REGION_IDS[c]) return c;
    return DEFAULT_REGION;
  }

  // 지역방 행의 pinKey — 이 빌드 roomPinKeyOf() 는 region 이면서 id 가 있으면 "t:"+id 를 돌려준다.
  // (앱 규칙이 바뀌어도 DOM 행·ccRows() 의 실제 pinKey 를 우선 사용해 자동으로 따라간다.)
  function regionRowKey(S, rid) {
    rid = String(rid);
    if (regionKeyCache[rid]) return regionKeyCache[rid];
    var key = "";
    try {
      var rows = document.querySelectorAll('#cc-list .cc-row[data-pin-key]');
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].getAttribute("data-cc-kind") === "region" && String(rows[i].getAttribute("data-cc-region")) === rid) {
          key = rows[i].getAttribute("data-pin-key") || "";
          break;
        }
      }
    } catch (e) {}
    if (!key) {
      try {
        var a = A_();
        if (a && typeof a.ccRows === "function") {
          var list = a.ccRows() || [];
          for (var j = 0; j < list.length; j++) {
            if (list[j] && list[j].kind === "region" && String(list[j].id) === rid) { key = String(list[j].pinKey || ""); break; }
          }
        }
      } catch (e2) {}
    }
    if (!key) key = "t:" + rid;
    regionKeyCache[rid] = key;
    return key;
  }

  function activeRoomIdOf(S) {
    if (!S) return null;
    var sig = [S.screen, S.chatListOpen ? 1 : 0, S.tradeRoom || "", (S.room && S.room.code) || "", (S.room && S.room.regionId) || "", (S.room && S.room.community) ? 1 : 0].join("|");
    if (activeCache.sig === sig) return activeCache.id;
    var id = null;
    if (S.screen === "chat" && !S.chatListOpen) {
      if (S.tradeRoom) id = "t:" + S.tradeRoom;
      else if (S.room) {
        if (S.room.community) id = "c:" + up(S.room.code);
        else if (S.room.regionId) id = regionRowKey(S, S.room.regionId);
        else if (S.room.code) id = "c:" + up(S.room.code);
      }
    }
    activeCache.sig = sig; activeCache.id = id;
    return id;
  }

  function appUnreadMap() {
    var S = S_(), out = {};
    if (!S) return out;
    var cu = S.communityUnread || {};
    for (var k in cu) {
      if (!Object.prototype.hasOwnProperty.call(cu, k)) continue;
      var n = Math.max(0, Math.floor(Number(cu[k]) || 0));
      if (n > 0) out["c:" + up(k)] = n;
    }
    var cr = Math.max(0, Math.floor(Number(S.chatUnread) || 0));
    if (cr > 0) out[regionRowKey(S, currentRegionId(S))] = cr;
    return out;
  }

  function rowRoomId(row) {
    if (!row || !row.getAttribute) return "";
    var pk = row.getAttribute("data-pin-key");
    if (pk) return pk;
    var tr = row.getAttribute("data-trade-open");
    if (tr) return "t:" + tr;
    var c = row.getAttribute("data-cc-code"); if (c) return "c:" + up(c);
    var g = row.getAttribute("data-cc-group"); if (g) return "c:" + up(g);
    var r = row.getAttribute("data-cc-region"); if (r) return "r:" + r;
    return "";
  }

  function attrEsc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/["\\]/g, "\\$&");
  }

  function textMentionsMe(text, S) {
    var t = String(text || "");
    if (t.indexOf("@") < 0) return false;
    var nm = String((S && S.profile && S.profile.name) || "").trim();
    if (!nm) return false;
    var escNm = nm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try { return new RegExp("@" + escNm + "(?=$|[\\s,.!?~)\\]]|$)", "i").test(t); } catch (e) { return false; }
  }

  function roomInfo(roomId) {
    var S = S_();
    var out = { name: "", text: "", mention: false };
    if (!S) return out;
    if (roomId.indexOf("c:") === 0) {
      var code = roomId.slice(2);
      var list = (S.community && S.community.rooms) || [];
      for (var i = 0; i < list.length; i++) {
        if (up(list[i] && list[i].code) === code) {
          out.name = String(list[i].name || "");
          out.text = String(list[i].lastMsg || "");
          break;
        }
      }
      // 마지막 실제 메시지 텍스트 — 앱이 기록한 S.chatLast(c:CODE) 우선
      var cl = S.chatLast && (S.chatLast["c:" + code] || S.chatLast["c:" + code.toLowerCase()]);
      if (cl && cl.text) out.text = String(cl.text);
    }
    if (!out.name) {
      try {
        var nm = document.querySelector('.cc-row[data-pin-key="' + attrEsc(roomId) + '"] .cc-name');
        if (nm) out.name = String(nm.textContent || "").trim();
      } catch (e) {}
    }
    var mm = /^[rt]:(.+)$/.exec(roomId);
    if (mm) {
      var rid = mm[1];
      if (REGION_IDS[rid] || /^d_\d{5}$/.test(rid)) {
        if (!out.name) out.name = rid === "all" ? "전국 잡담방" : "내 지역방";
        var cr = S.chatLast && S.chatLast["r:" + rid];
        if (cr && cr.text) out.text = String(cr.text);
      }
    }
    if (!out.text) out.text = "새 메시지";
    out.mention = textMentionsMe(out.text, S);
    return out;
  }

  // ─────────────────────────────────────────────────────── 모듈 ↔ 앱 동기화
  function pushUnread(roomId, need, silent) {
    var info = roomInfo(roomId);
    if (silent) {
      var arr = [];
      for (var j = 0; j < need; j++) {
        arr.push({ roomId: roomId, id: nextId(), sender: "", text: info.text, mention: info.mention, roomName: info.name || undefined, ts: Date.now() });
      }
      try { B.hydrate(arr); } catch (e) {}
      return;
    }
    for (var i = 0; i < need; i++) {
      B.ingest({
        roomId: roomId, id: nextId(), sender: "", text: info.text,
        mention: info.mention, roomName: info.name || undefined, ts: Date.now()
      });
    }
  }

  var _inReconcile = false, _lastSig = "", _mTimer = 0;
  function _sig() {
    try {
      var S = S_(); if (!S) return "";
      var rows = document.querySelectorAll("#cc-list .cc-row").length;
      return [S.screen || "", S.chatListOpen ? 1 : 0, (S.room && S.room.code) || "", JSON.stringify(S.communityUnread || {}), S.chatUnread || 0, rows, S.ccView || ""].join("|");
    } catch (e) { return ""; }
  }
  function scheduleReconcile() {
    if (_mTimer) return;
    _mTimer = setTimeout(function () { _mTimer = 0; try { reconcile(); } catch (e) {} }, 40);
  }
  function reconcile(silent) {   /* v4.3.124: 재진입 가드. 폴링·액션 래핑은 항상 실행, DOM 변이 반응만 변경 서명으로 거른다 */
    if (!B || _inReconcile) return;
    _inReconcile = true;
    try { reconcileCore(silent); } catch (e) {} finally { _inReconcile = false; _lastSig = _sig(); }
  }
  function reconcileCore(silent) {
    if (!B) return;
    var S = S_();
    if (!S) return;

    // 1) 지금 보고 있는 방 → 즉시 읽음(모듈 내부 markRead + lastReadId 저장)
    var active = activeRoomIdOf(S);
    if (B.getActiveRoom() !== active) B.setActiveRoom(active);

    // 2) 앱 안 읽음 카운터를 모듈 방별 안 읽음으로 미러링
    var want = appUnreadMap();
    var seen = {}, k;
    for (k in want) if (Object.prototype.hasOwnProperty.call(want, k)) seen[k] = 1;
    try {
      var st = B.getState();
      (st.rooms || []).forEach(function (r) { if (r && r.id) seen[r.id] = 1; });
    } catch (e) {}
    try {
      var rows = document.querySelectorAll("#cc-list .cc-row");
      for (var i = 0; i < rows.length; i++) { var id = rowRoomId(rows[i]); if (id) seen[id] = 1; }
    } catch (e) {}

    for (k in seen) {
      if (!Object.prototype.hasOwnProperty.call(seen, k)) continue;
      var n = Math.max(0, want[k] || 0);
      var cur = B.getUnread(k);
      if (cur === n) continue;
      if (cur > n) { B.markRead(k); cur = 0; }   // 앱이 읽음 처리 → 모듈도 즉시 0
      var need = n - cur;
      if (need > 0) pushUnread(k, need, !!silent);
    }
    B.render();
    ensureBellPlacement();
  }

  // 벨 토글은 항상 보이도록 #chat-head 바로 아래로 옮긴다(지역방은 .chat-head-btns 가 숨음).
  function ensureBellPlacement() {
    try {
      var head = document.getElementById("chat-head");
      var wrap = document.getElementById("mxcb-mute-wrap");
      if (head && wrap && wrap.parentNode !== head) head.appendChild(wrap);
    } catch (e) {}
  }

  // ───────────────────────────────────────────────────── 소리 · 알림바(0원)
  function onSound() {
    try { var a = A_(); if (a && typeof a.sfx === "function") a.sfx("chime2"); } catch (e) {}
  }
  function onPush(p) {
    try {
      var S = S_();
      var title = (p.roomName || "채팅") + (p.mentionAlert ? " · @멘션" : "");
      var body = (p.sender ? p.sender + ": " : "") + (p.text || "");
      if (S && S.native && typeof S.native.showNotification === "function") {
        S.native.showNotification(title, body);
        return;
      }
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try { new Notification(title, { body: body, tag: "mxm-chat-" + p.roomId }); } catch (e) {}
      }
    } catch (e) {}
  }

  // ───────────────────────────────────── 배너 탭 → 앱의 실제 방 입장 흐름 호출
  function openRoomById(roomId) {
    var S = S_(), a = A_();
    if (!S || !a) return;
    roomId = String(roomId || "");
    var rm = /^[rt]:(.+)$/.exec(roomId);
    if (rm && (REGION_IDS[rm[1]] || /^d_\d{5}$/.test(rm[1]))) {
      try { if (typeof a.switchScreen === "function") a.switchScreen("chat"); } catch (e) {}
      try { if (typeof a.enterRegionChat === "function") a.enterRegionChat(rm[1]); } catch (e) {}
      return;
    }
    if (roomId.indexOf("c:") === 0) {
      var code = roomId.slice(2);
      var list = (S.community && S.community.rooms) || [];
      var room = null;
      for (var i = 0; i < list.length; i++) {
        if (up(list[i] && list[i].code) === code) { room = list[i]; break; }
      }
      if (room) {
        try { if (typeof a.switchScreen === "function" && S.screen !== "chat") a.switchScreen("chat"); } catch (e) {}
        try {
          if (typeof a.openCommunityRoomByCode === "function") {
            var pr = a.openCommunityRoomByCode(room.code);
            if (pr && typeof pr.catch === "function") pr.catch(function () {});
          }
        } catch (e) {}
        return;
      }
      // 크루방(저장된 그룹방) — 목록에 있으면 그 행을 눌러 앱 흐름을 그대로 탄다.
      try {
        if (S.ccView !== "chat") S.ccView = "chat";
        if (typeof a.openChatListView === "function") a.openChatListView();
        var row = document.querySelector('.cc-row[data-pin-key="' + attrEsc(roomId) + '"]');
        if (row) row.click();
      } catch (e) {}
    }
  }

  // ─────────────────────────────────────────────────────────────────── 부트
  function boot() {
    if (B) return true;
    if (!window.MXChatBadge) return false;
    if (!S_()) return false;
    B = window.MXChatBadge.create({
      tabSelector: "#tab-chat",
      listSelector: "#cc-list",
      roomHeadSelector: "#chat-head",
      backSelector: "#chat-back-list",
      rowSelector: ".cc-row",
      mount: document.body,
      roomIdOf: rowRoomId,
      isDriving: function () { var s = S_(); return !!(s && s.driving); },
      sound: onSound,
      push: onPush,
      autoOpen: false
    });
    try { window.__mxChatBadge = B; } catch (e) {}
    try { B.on("open-room", function (d) { try { openRoomById(d && d.roomId); } catch (e) {} }); } catch (e) {}
    // 앱의 채팅 재렌더(renderChat) 직후 배지·무음 표시를 같은 틱에 다시 입힌다(깜빡임 0).
    try {
      var _a = A_();
      if (_a && typeof _a.renderChat === "function" && !_a.__mxcbWrapped) {
        var _origRenderChat = _a.renderChat;
        _a.renderChat = function () {
          var r = _origRenderChat.apply(this, arguments);
          try { reconcile(); } catch (e) {}
          return r;
        };
        _a.__mxcbWrapped = true;
      }
    } catch (e) {}
    // v4.3.124: 폴링(1000ms) 외에 앱 동기화 액션 직후 즉시 reconcile (탭 전환·동기화 반응성 유지)
    try {
      ["syncRegionChatFromServer", "openChatListView", "renderChatCommunityList", "renderChat", "openCommunityRoomByCode", "enterRegionChat"].forEach(function (name) {
        var fn = _a && _a[name];
        if (typeof fn !== "function" || fn.__mxcbWrapped) return;
        var wrapped = function () {
          var r = fn.apply(this, arguments);
          try { reconcile(); } catch (e) {}
          try { if (r && typeof r.then === "function") r.then(function () { try { reconcile(); } catch (e) {} }, function () {}); } catch (e2) {}
          return r;
        };
        wrapped.__mxcbWrapped = true;
        try { _a[name] = wrapped; } catch (e) {}
      });
    } catch (e) {}
    // v4.3.124: 폴링(1000ms) 외에 앱 동기화 액션 직후 즉시 reconcile (탭 전환·동기화 반응성 유지)
    try {
      ["syncRegionChatFromServer", "openChatListView", "renderChatCommunityList", "renderChat", "openCommunityRoomByCode", "enterRegionChat"].forEach(function (name) {
        var fn = _a && _a[name];
        if (typeof fn !== "function" || fn.__mxcbWrapped) return;
        var wrapped = function () {
          var r = fn.apply(this, arguments);
          try { reconcile(); } catch (e) {}
          try { if (r && typeof r.then === "function") r.then(function () { try { reconcile(); } catch (e) {} }, function () {}); } catch (e2) {}
          return r;
        };
        wrapped.__mxcbWrapped = true;
        try { _a[name] = wrapped; } catch (e) {}
      });
    } catch (e) {}
    // v4.3.124: 폴링(1000ms) 외에 앱 동기화 액션 직후 즉시 reconcile (탭 전환·동기화 반응성 유지)
    try {
      ["syncRegionChatFromServer", "openChatListView", "renderChatCommunityList", "renderChat", "openCommunityRoomByCode", "enterRegionChat"].forEach(function (name) {
        var fn = _a && _a[name];
        if (typeof fn !== "function" || fn.__mxcbWrapped) return;
        var wrapped = function () {
          var r = fn.apply(this, arguments);
          try { reconcile(); } catch (e) {}
          try { if (r && typeof r.then === "function") r.then(function () { try { reconcile(); } catch (e) {} }, function () {}); } catch (e2) {}
          return r;
        };
        wrapped.__mxcbWrapped = true;
        try { _a[name] = wrapped; } catch (e) {}
      });
    } catch (e) {}
    ensureBellPlacement();
    /* v4.3.124: 폴링 1000ms + DOM 변이(목록·헤더·화면 전환) 반응 — 방 입장/읽음 처리 즉시 반영 */
    try {
      if (typeof MutationObserver !== "undefined") {
        var _mo = new MutationObserver(function () { try { if (_sig() !== _lastSig) scheduleReconcile(); } catch (e) {} });
        var _cl = document.getElementById("cc-list"); if (_cl) _mo.observe(_cl, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "data-pin-key"] });
        var _ch = document.getElementById("chat-head"); if (_ch) _mo.observe(_ch, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
        var _sc = document.getElementById("screen-chat"); if (_sc) _mo.observe(_sc, { attributes: true, attributeFilter: ["class"] });
      }
    } catch (e) {}
    // 부팅 1회 — 앱이 아직 ccLoadState() 를 안 불렀어도 저장된 안 읽음(rider_comm_unread_v1)을
    // 조용히(무알림) 미리 채워 둔다 → 채팅 목록을 처음 열 때 옛 안 읽음으로 배너·소리가 울리지 않는다.
    try {
      var raw = window.localStorage.getItem("rider_comm_unread_v1");
      var saved = raw ? JSON.parse(raw) : null;
      if (saved && typeof saved === "object") {
        var S0 = S_();
        var curCu = (S0 && S0.communityUnread) || null;
        var empty = !curCu || Object.keys(curCu).length === 0;
        if (S0 && empty) S0.communityUnread = saved;   // 앱이 ccLoadState() 로 읽을 값과 동일하게 미리 맞춤
        for (var ck in saved) {
          if (!Object.prototype.hasOwnProperty.call(saved, ck)) continue;
          var cn = Math.max(0, Math.floor(Number(saved[ck]) || 0));
          if (cn > 0) pushUnread("c:" + up(ck), cn, true);
        }
      }
    } catch (e) {}
    try { reconcile(true); } catch (e) {}
    setInterval(function () { try { reconcile(); } catch (e) {} }, POLL_MS);
    return true;
  }

  function wait() {
    if (boot()) return;
    var n = 0;
    var iv = setInterval(function () {
      n++;
      if (boot() || n > 600) clearInterval(iv);
    }, 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wait);
  else wait();

  window.__mxChatBridge = {
    version: VERSION,
    get badge() { return B; },
    sync: function () { try { reconcile(); } catch (e) {} },
    activeRoomId: function () { return activeRoomIdOf(S_()); },
    appUnread: appUnreadMap,
    rowRoomId: rowRoomId,
    openRoomById: openRoomById,
    // 향후 전역 메시지 폴링 확장 훅: 앱 파이프라인에서 직접 알림 1건 투입
    ingest: function (msg) { try { return B ? B.ingest(msg) : null; } catch (e) { return null; } },
    getState: function () {
      return {
        version: VERSION,
        badge: B ? B.getState() : null,
        activeRoomId: activeRoomIdOf(S_()),
        appUnread: appUnreadMap(),
        driving: !!(S_() && S_().driving),
        screen: S_() ? S_().screen : null
      };
    }
  };
})();
