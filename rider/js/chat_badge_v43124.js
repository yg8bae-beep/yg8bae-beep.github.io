/*!
 * MAXIMUM RIDER — v4.3.124 카톡식 채팅 알림 · 빨간 원 안 읽은 배지 · 방별 무음(🔕) 독립 모듈
 * ---------------------------------------------------------------------------
 * · 독립 네임스페이스(.mxcb-* / window.MXChatBadge) — 기존 DOM·클래스·전역을 덮어쓰지 않는다.
 * · 외부 요청 0 · 새 서버 API 0 · 결제/광고 0 (비용 0원).
 * · localStorage 2키: mxm_chat_last_read_v43124(방별 lastReadId) · mxm_chat_muted_v43124(방별 무음·멘션 옵션)
 *
 * 사용법(요약):
 *   var badge = MXChatBadge.create({
 *     tabSelector: '#tab-chat', listSelector: '#cc-list', roomHeadSelector: '#chat-head',
 *     backSelector: '#chat-back-list', mount: document.body,
 *     sound: function(evt){ ... },   // 소리 훅(선택)
 *     push: function(payload){ ... }, // 푸시 훅(선택) — Android 알림바 / FCM 확장 지점
 *     isDriving: function(){ ... }    // 선택 · 없으면 badge.setDriving(bool)
 *   });
 *   badge.setRooms([{id:'r_all', name:'전국 잡담방', kind:'region'}]);
 *   badge.hydrate(initialMessages);            // 과거 메시지(무알림) — id 는 방 안에서 단조 증가하는 숫자
 *   badge.ingest({roomId:'r_all', id:104, sender:'김현우', text:'안녕', mention:false});
 *   badge.setActiveRoom('r_all');               // 방 열림 → 즉시 0 · lastReadId 저장
 *   badge.setActiveRoom(null);                  // 방 닫힘
 */
(function (global) {
  "use strict";

  var VERSION = "4.3.124";
  var LS_READ = "mxm_chat_last_read_v43124";
  var LS_MUTE = "mxm_chat_muted_v43124";
  var CAP = 99;
  var BANNER_DRIVE_MS = 2500;
  var BANNER_NORMAL_MS = 4000;
  var LONGPRESS_MS = 480;
  var ROOM_SELECTOR = ".cc-row";
  var MODULE_NODE_SELECTOR = ".mxcb-badge, .mxcb-mute-ico, .mxcb-tab-badge";

  var ICON_BELL_ON = '<svg class="mxcb-bell-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8.5a6 6 0 0 0-12 0c0 6-2.2 7.5-2.2 7.5h16.4S18 14.5 18 8.5Z"/><path d="M10.2 19.5a2 2 0 0 0 3.6 0"/></svg>';
  var ICON_BELL_OFF = '<svg class="mxcb-bell-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8.5a6 6 0 0 0-9.5-4.9"/><path d="M6.1 6.5C6 7.1 6 7.8 6 8.5c0 6-2.2 7.5-2.2 7.5h13.4"/><path d="M10.2 19.5a2 2 0 0 0 3.6 0"/><path d="M3 3l18 18"/></svg>';
  var ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8 8 0 0 1-8 8 8.8 8.8 0 0 1-3.6-.8L4 20l1.3-4.4A8 8 0 1 1 21 11.5Z"/></svg>';

  function now() { return Date.now(); }

  function toInt(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return d === undefined ? 0 : d;
    return Math.floor(n);
  }

  function clone(o) {
    try { return JSON.parse(JSON.stringify(o)); } catch (e) { return {}; }
  }

  function readStore(key) {
    try {
      var raw = global.localStorage.getItem(key);
      if (!raw) return {};
      var o = JSON.parse(raw);
      return (o && typeof o === "object" && !Array.isArray(o)) ? o : {};
    } catch (e) { return {}; }
  }

  function writeStore(key, obj) {
    try { global.localStorage.setItem(key, JSON.stringify(obj)); return true; } catch (e) { return false; }
  }

  function badgeText(n) {
    n = toInt(n, 0);
    if (n <= 0) return "";
    if (n > CAP) return CAP + "+";   // 99+ (100 이상은 상한 표시)
    return String(n);
  }

  function create(opts) {
    opts = opts || {};
    var doc = opts.document || global.document;
    var mount = opts.mount ? (typeof opts.mount === "string" ? doc.querySelector(opts.mount) : opts.mount) : doc.body;

    var rooms = {};          // id -> { id, name, kind }
    var msgs = {};           // id -> [ {id, roomId, sender, text, ts, mention} ] sorted by id
    var read = readStore(LS_READ);     // { roomId: lastReadId }
    var muteCfg = readStore(LS_MUTE);  // { roomId: { muted: bool, mention: bool } }
    var activeRoom = null;
    var drivingState = false;
    var pushHook = null;
    var destroyed = false;

    var stats = {
      notified: 0, suppressed: 0, mentionAlerts: 0, sound: 0, push: 0,
      bannersShown: 0, bannersMerged: 0, bannersAutoHidden: 0, bannerTaps: 0
    };

    var handlers = {};
    var banner = null;      // { el, roomId, burst, msg, mention, drive, visible, timer, hideAt, startedAt }
    var bellWrap = null, bellBtn = null, popEl = null, popCb = null;
    var bannerEl = null;
    var observer = null, renderScheduled = false, observerRebindTimer = null;

    // ---------------------------------------------------------------- events
    function on(name, fn) {
      if (typeof fn !== "function") return function () {};
      (handlers[name] = handlers[name] || []).push(fn);
      return function () { off(name, fn); };
    }
    function off(name, fn) {
      var a = handlers[name];
      if (!a) return;
      var i = a.indexOf(fn);
      if (i >= 0) a.splice(i, 1);
    }
    function emit(name, detail) {
      var a = handlers[name];
      if (a) {
        for (var i = 0; i < a.length; i++) {
          try { a[i](detail); } catch (e) { try { console.error(e); } catch (_) {} }
        }
      }
      try {
        var ev;
        if (typeof global.CustomEvent === "function") ev = new global.CustomEvent("mxcb:" + name, { detail: detail });
        else { ev = doc.createEvent("CustomEvent"); ev.initCustomEvent("mxcb:" + name, false, false, detail); }
        doc.dispatchEvent(ev);
      } catch (e) {}
    }

    // ----------------------------------------------------------------- rooms
    function ensureRoom(id, room) {
      id = String(id);
      var r = rooms[id];
      if (!r) { r = rooms[id] = { id: id, name: id, kind: "" }; }
      if (room) {
        if (room.name !== undefined && room.name !== null && String(room.name) !== "") r.name = String(room.name);
        if (room.kind !== undefined && room.kind !== null && String(room.kind) !== "") r.kind = String(room.kind);
      }
      return r;
    }
    function setRooms(list) {
      if (!list || !list.length) return;
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (r && r.id !== undefined && r.id !== null) ensureRoom(r.id, r);
      }
      render();
    }
    function roomName(id) {
      var r = rooms[String(id)];
      return r ? r.name : String(id);
    }

    // -------------------------------------------------------------- unread math
    function lastReadOf(id) {
      var v = read[String(id)];
      if (v === undefined || v === null || v === "") return null;
      var n = Number(v);
      return isFinite(n) ? Math.floor(n) : null;
    }
    function maxMsgId(id) {
      var a = msgs[String(id)];
      return (a && a.length) ? a[a.length - 1].id : 0;
    }
    function unreadCount(id) {
      var a = msgs[String(id)];
      if (!a || !a.length) return 0;
      var lr = lastReadOf(id);
      if (lr === null) lr = 0;
      var n = 0;
      for (var i = 0; i < a.length; i++) { if (a[i].id > lr) n++; }
      return n;
    }
    function totalUnread() {
      var total = 0, k;
      for (k in msgs) { if (Object.prototype.hasOwnProperty.call(msgs, k)) total += unreadCount(k); }
      return total;
    }
    function markRead(id, lastId) {
      id = String(id);
      var cur = lastReadOf(id);
      var target = (lastId === undefined || lastId === null) ? maxMsgId(id) : toInt(lastId, 0);
      var mx = maxMsgId(id);
      if (mx > target) target = mx;
      if (cur === null || target > cur) {
        read[id] = target;
        writeStore(LS_READ, read);
      }
      return target;
    }

    // ------------------------------------------------------------------ ingest
    function normalize(msg) {
      if (!msg || msg.roomId === undefined || msg.roomId === null) return null;
      var roomId = String(msg.roomId);
      var m = {
        id: toInt(msg.id, 0),
        roomId: roomId,
        sender: msg.sender === undefined || msg.sender === null ? "" : String(msg.sender),
        text: msg.text === undefined || msg.text === null ? "" : String(msg.text),
        ts: toInt(msg.ts, now()),
        mention: msg.mention === true
      };
      if (!ensureRoom(roomId).name) ensureRoom(roomId);
      if (msg.roomName) ensureRoom(roomId, { name: msg.roomName });
      var arr = msgs[roomId] || (msgs[roomId] = []);
      if (!m.id) m.id = (arr.length ? arr[arr.length - 1].id : 0) + 1;
      return m;
    }

    function ingest(msg, o) {
      if (destroyed) return null;
      o = o || {};
      var m = normalize(msg);
      if (!m) return null;
      var arr = msgs[m.roomId];
      // 중복 id 무시
      var lo = 0, hi = arr.length;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (arr[mid].id < m.id) lo = mid + 1; else hi = mid;
      }
      if (arr[lo] && arr[lo].id === m.id) return null;
      arr.splice(lo, 0, m);

      if (!o.silent) {
        if (m.roomId === activeRoom) {
          markRead(m.roomId, m.id);          // 보고 있는 방은 소리·배지 없이 즉시 읽음
        } else {
          notify(m);
        }
      }
      render();
      return m;
    }

    function hydrate(list) {
      if (!list || !list.length) return 0;
      var n = 0;
      for (var i = 0; i < list.length; i++) {
        if (ingest(list[i], { silent: true })) n++;
      }
      render();
      return n;
    }

    // ------------------------------------------------------------- mute config
    function isMuted(id) {
      var c = muteCfg[String(id)];
      return !!(c && c.muted);
    }
    function mentionBreakOf(id) {
      var c = muteCfg[String(id)];
      return !!(c && c.mention);
    }
    function setMuted(id, v) {
      id = String(id);
      var c = muteCfg[id] || { muted: false, mention: false };
      c.muted = !!v;
      if (typeof c.mention !== "boolean") c.mention = false;
      muteCfg[id] = c;
      writeStore(LS_MUTE, muteCfg);
      render();
      renderBell();
      emit("mute-change", { roomId: id, muted: c.muted, mention: c.mention });
      return c.muted;
    }
    function toggleMute(id) {
      if (id === undefined || id === null) id = activeRoom;
      if (id === null || id === undefined) return false;
      return setMuted(id, !isMuted(id));
    }
    function setMentionBreak(id, v) {
      id = String(id);
      var c = muteCfg[id] || { muted: false, mention: false };
      c.mention = !!v;
      muteCfg[id] = c;
      writeStore(LS_MUTE, muteCfg);
      emit("mute-change", { roomId: id, muted: !!c.muted, mention: c.mention });
      return c.mention;
    }

    // ---------------------------------------------------------------- notify
    function isDriving() {
      if (typeof opts.isDriving === "function") {
        try { return !!opts.isDriving(); } catch (e) {}
      }
      return !!drivingState;
    }
    function setDriving(v) {
      drivingState = !!v;
      emit("driving-change", { driving: isDriving() });
    }

    function setPushHook(fn) {
      pushHook = (typeof fn === "function") ? fn : null;
    }

    function notify(m) {
      var id = m.roomId;
      var muted = isMuted(id);
      var mentionAlert = muted && mentionBreakOf(id) && m.mention === true;
      if (muted && !mentionAlert) {
        // 알림 꺼 둔 방: 소리·배너·푸시 0 (숫자 배지만 조용한 회색으로 쌓임)
        stats.suppressed++;
        emit("notify-suppressed", { roomId: id, id: m.id, mention: m.mention });
        return;
      }
      stats.notified++;
      if (mentionAlert) stats.mentionAlerts++;

      // 도배 방지: 같은 방 배너가 떠 있는 동안 새 메시지는 묶어서 "외 N건"으로 합친다.
      var willMerge = !!(banner && banner.visible && banner.roomId === id);

      if (!willMerge) {
        stats.sound++;
        if (typeof opts.sound === "function") {
          try { opts.sound({ roomId: id, id: m.id, mention: m.mention, mentionAlert: mentionAlert }); } catch (e) {}
        }
      }

      stats.push++;
      var payload = {
        version: VERSION, roomId: id, roomName: roomName(id), id: m.id,
        sender: m.sender, text: m.text, mention: !!m.mention, mentionAlert: mentionAlert,
        ts: m.ts, driving: isDriving(), merged: willMerge
      };
      if (pushHook) { try { pushHook(payload); } catch (e) {} }
      if (typeof opts.push === "function") { try { opts.push(payload); } catch (e) {} }
      if (!pushHook && typeof global.__mxcbPushHook === "function") {
        try { global.__mxcbPushHook(payload); } catch (e) {}
      }
      emit("notify", payload);

      showBanner(m, mentionAlert);
    }

    // ---------------------------------------------------------------- banner
    function ensureBannerEl() {
      if (bannerEl && bannerEl.parentNode) return bannerEl;
      var b = doc.createElement("button");
      b.type = "button";
      b.id = "mxcb-banner";
      b.className = "mxcb-banner";
      b.setAttribute("aria-live", "polite");
      b.setAttribute("aria-atomic", "true");
      b.setAttribute("aria-hidden", "true");
      b.setAttribute("data-mxcb-banner", "1");
      b.innerHTML =
        '<span class="mxcb-bn-ico" aria-hidden="true">' + ICON_CHAT + '</span>' +
        '<span class="mxcb-bn-main">' +
          '<span class="mxcb-bn-top">' +
            '<span class="mxcb-bn-room"></span>' +
            '<span class="mxcb-bn-at" hidden>@멘션</span>' +
            '<span class="mxcb-bn-extra" hidden></span>' +
          '</span>' +
          '<span class="mxcb-bn-msg"></span>' +
        '</span>' +
        '<span class="mxcb-bn-go" aria-hidden="true">보기 ›</span>';
      b.addEventListener("click", function () {
        if (!banner || !banner.visible) return;
        var rid = banner.roomId;
        stats.bannerTaps++;
        hideBanner(false);
        openRoom(rid);
      });
      (mount || doc.body).appendChild(b);
      bannerEl = b;
      return b;
    }

    function renderBanner() {
      if (!banner || !banner.el) return;
      var el = banner.el, m = banner.msg;
      var roomEl = el.querySelector(".mxcb-bn-room");
      var msgEl = el.querySelector(".mxcb-bn-msg");
      var atEl = el.querySelector(".mxcb-bn-at");
      var exEl = el.querySelector(".mxcb-bn-extra");
      var name = roomName(banner.roomId);
      var line = (m.sender ? m.sender + ": " : "") + m.text;
      if (roomEl) roomEl.textContent = name;
      if (msgEl) msgEl.textContent = line;
      if (atEl) atEl.hidden = !banner.mention;
      if (exEl) {
        if (banner.burst > 1) { exEl.hidden = false; exEl.textContent = "외 " + (banner.burst - 1) + "건"; }
        else { exEl.hidden = true; exEl.textContent = ""; }
      }
      var label = name + " · " + line + (banner.burst > 1 ? " · 외 " + (banner.burst - 1) + "건" : "") +
        (banner.mention ? " · 나를 멘션" : "") + " — 눌러서 방 열기";
      el.setAttribute("aria-label", label);
      el.setAttribute("data-room", banner.roomId);
      el.setAttribute("data-burst", String(banner.burst));
      el.setAttribute("data-mention", banner.mention ? "1" : "0");
    }

    function bannerTimer(dur) {
      if (!banner) return;
      if (banner.timer) { clearTimeout(banner.timer); banner.timer = null; }
      banner.hideAt = now() + dur;
      banner.timer = setTimeout(function () {
        if (!banner) return;
        banner.timer = null;
        hideBanner(true);
      }, dur);
    }

    function showBanner(m, mentionAlert) {
      var drive = isDriving();
      var dur = drive ? BANNER_DRIVE_MS : BANNER_NORMAL_MS;
      var el = ensureBannerEl();
      if (banner && banner.visible && banner.roomId === m.roomId) {
        // 묶음 처리: 같은 방 알림이 떠 있는 동안 오면 새 배너 ❌, 최신 내용 + "외 N건"
        banner.burst += 1;
        banner.mention = banner.mention || !!mentionAlert;
        banner.msg = m;
        stats.bannersMerged++;
        renderBanner();
        bannerTimer(dur);
        emit("banner-merge", { roomId: m.roomId, burst: banner.burst });
        return;
      }
      if (banner && banner.timer) { clearTimeout(banner.timer); banner.timer = null; }
      banner = {
        el: el, roomId: m.roomId, burst: 1, msg: m, mention: !!mentionAlert,
        drive: drive, visible: true, timer: null, hideAt: now() + dur, startedAt: now()
      };
      el.classList.toggle("mxcb-banner--drive", drive);
      el.classList.toggle("mxcb-banner--normal", !drive);
      el.setAttribute("data-drive", drive ? "1" : "0");
      renderBanner();
      el.classList.add("is-show");
      el.removeAttribute("aria-hidden");
      stats.bannersShown++;
      bannerTimer(dur);
      emit("banner-show", { roomId: m.roomId, drive: drive });
    }

    function hideBanner(auto) {
      if (!banner) return;
      if (banner.timer) { clearTimeout(banner.timer); banner.timer = null; }
      if (!banner.visible) return;
      banner.visible = false;
      if (banner.el) {
        banner.el.classList.remove("is-show");
        banner.el.setAttribute("aria-hidden", "true");
      }
      if (auto) stats.bannersAutoHidden++;
      emit("banner-hide", { roomId: banner.roomId, auto: !!auto });
    }

    // ----------------------------------------------------------- active room
    function setActiveRoom(id) {
      if (id === undefined || id === null || id === "") {
        var was = activeRoom;
        activeRoom = null;
        closePop();
        renderBell();
        render();
        if (was !== null) emit("close-room", { roomId: was });
        return;
      }
      id = String(id);
      var changed = activeRoom !== id;
      activeRoom = id;
      closePop();
      markRead(id);            // 방 열자마자 즉시 0 + lastReadId 저장
      if (banner && banner.visible && banner.roomId === id) hideBanner(false);
      renderBell();
      render();
      if (changed) emit("room-change", { roomId: id });
    }

    function openRoom(id) {
      if (id === undefined || id === null || id === "") return;
      id = String(id);
      if (banner && banner.visible) hideBanner(false);
      setActiveRoom(id);
      emit("open-room", { roomId: id });
    }

    function closeRoom() { setActiveRoom(null); }

    // -------------------------------------------------------------- bell UI
    function ensureBell() {
      if (bellBtn && bellBtn.parentNode) return true;
      var head = doc.querySelector(opts.roomHeadSelector || "#chat-head");
      if (!head) return false;
      var host = head.querySelector(".chat-head-btns") || head;
      bellWrap = doc.createElement("span");
      bellWrap.className = "mxcb-mute-wrap";
      bellWrap.id = "mxcb-mute-wrap";
      bellWrap.hidden = true;
      bellBtn = doc.createElement("button");
      bellBtn.type = "button";
      bellBtn.className = "mxcb-mute-btn";
      bellBtn.id = "mxcb-mute-btn";
      bellBtn.innerHTML = ICON_BELL_ON + ICON_BELL_OFF;
      bellWrap.appendChild(bellBtn);
      if (host.classList && host.classList.contains("chat-head-btns")) host.insertBefore(bellWrap, host.firstChild);
      else host.appendChild(bellWrap);

      popEl = doc.createElement("div");
      popEl.className = "mxcb-mute-pop";
      popEl.id = "mxcb-mute-pop";
      popEl.setAttribute("role", "dialog");
      popEl.setAttribute("aria-label", "이 방 알림 설정");
      popEl.hidden = true;
      popEl.innerHTML =
        '<div class="mxcb-pop-title">이 방 알림</div>' +
        '<label class="mxcb-opt"><input type="checkbox" id="mxcb-opt-mention"><span>나를 @멘션하면 울리기</span></label>' +
        '<div class="mxcb-pop-sub">꺼 두면 소리·배너·푸시가 0이에요. 켜면 @멘션만 알려요.</div>';
      bellWrap.appendChild(popEl);
      popCb = popEl.querySelector("#mxcb-opt-mention");
      if (popCb) popCb.addEventListener("change", function () {
        if (activeRoom !== null) setMentionBreak(activeRoom, !!popCb.checked);
      });

      var pressTimer = null, longFired = false, sx = 0, sy = 0;
      function cancelPress() { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } }
      bellBtn.addEventListener("pointerdown", function (e) {
        longFired = false; sx = e.clientX; sy = e.clientY;
        cancelPress();
        pressTimer = setTimeout(function () {
          pressTimer = null; longFired = true;
          openPop();
          try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) {}
        }, LONGPRESS_MS);
      });
      bellBtn.addEventListener("pointerup", cancelPress);
      bellBtn.addEventListener("pointercancel", cancelPress);
      bellBtn.addEventListener("pointerleave", cancelPress);
      bellBtn.addEventListener("pointermove", function (e) {
        if (pressTimer && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) cancelPress();
      });
      bellBtn.addEventListener("click", function (e) {
        if (longFired) { longFired = false; return; }
        if (activeRoom === null) return;
        toggleMute(activeRoom);
      });
      bellBtn.addEventListener("contextmenu", function (e) { e.preventDefault(); openPop(); });
      bellBtn.addEventListener("keydown", function (e) {
        if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) { e.preventDefault(); openPop(); }
        else if (e.key === "Escape") closePop();
      });
      doc.addEventListener("pointerdown", onDocPointerDown, true);
      doc.addEventListener("keydown", onDocKeyDown, true);
      return true;
    }

    function onDocPointerDown(e) {
      if (!popEl || popEl.hidden) return;
      if (bellWrap && e.target && bellWrap.contains(e.target)) return;
      closePop();
    }
    function onDocKeyDown(e) {
      if (e.key === "Escape" && popEl && !popEl.hidden) closePop();
    }
    function openPop() {
      if (!popEl || activeRoom === null) return;
      popEl.hidden = false;
      if (popCb) popCb.checked = mentionBreakOf(activeRoom);
      bellBtn.classList.add("is-pop");
      bellBtn.setAttribute("aria-expanded", "true");
      emit("mute-menu", { roomId: activeRoom });
    }
    function closePop() {
      if (popEl) popEl.hidden = true;
      if (bellBtn) { bellBtn.classList.remove("is-pop"); bellBtn.setAttribute("aria-expanded", "false"); }
    }
    function popOpen() { return !!(popEl && !popEl.hidden); }

    function renderBell() {
      if (!ensureBell()) return;
      var has = activeRoom !== null;
      bellWrap.hidden = !has;
      if (!has) return;
      var muted = isMuted(activeRoom);
      bellBtn.setAttribute("aria-pressed", muted ? "true" : "false");
      bellBtn.setAttribute("aria-expanded", popOpen() ? "true" : "false");
      bellBtn.setAttribute("aria-label", muted
        ? "이 방 알림 켜기 — 지금 알림 꺼짐"
        : "이 방 알림 끄기 — 지금 알림 켜짐");
      bellBtn.setAttribute("title", "한 번 눌러 알림 끄기/켜기 · 길게 눌러 @멘션 옵션");
      bellBtn.setAttribute("data-room", activeRoom);
      bellBtn.setAttribute("data-muted", muted ? "1" : "0");
      if (popCb) popCb.checked = mentionBreakOf(activeRoom);
    }

    // ------------------------------------------------------------- DOM render
    function rowIdOf(row) {
      if (!row) return "";
      if (typeof opts.roomIdOf === "function") {
        try { var v = opts.roomIdOf(row); if (v !== undefined && v !== null && v !== "") return String(v); } catch (e) {}
      }
      return row.getAttribute("data-mxcb-room") ||
        row.getAttribute("data-pin-key") ||
        row.getAttribute("data-cc-code") ||
        row.getAttribute("data-cc-group") ||
        row.getAttribute("data-cc-region") ||
        row.getAttribute("data-trade-open") ||
        row.getAttribute("data-room-id") || "";
    }

    function renderTab(total) {
      var tab = doc.querySelector(opts.tabSelector || "#tab-chat");
      if (!tab) return;
      var tb = tab.querySelector(".mxcb-tab-badge");
      if (!tb) {
        tb = tab.querySelector("#chat-unread, .tab-badge");
        if (tb) tb.classList.add("mxcb-tab-badge");
        else {
          tb = doc.createElement("i");
          tb.className = "mxcb-tab-badge";
          tab.appendChild(tb);
        }
      }
      if (!tb.id) tb.id = "mxcb-tab-badge";
      if (!tab.getAttribute("data-mxcb-base-label")) tab.setAttribute("data-mxcb-base-label", tab.getAttribute("aria-label") || "");
      if (total > 0) {
        tb.textContent = badgeText(total);
        tb.classList.remove("hidden");
        tb.removeAttribute("hidden");
        tb.removeAttribute("aria-hidden");
        tb.classList.toggle("mxcb-tab-badge--wide", total > CAP);
        tb.setAttribute("data-count", String(total));
        tb.setAttribute("aria-label", "안 읽은 메시지 " + total + "개");
        tab.setAttribute("data-mxcb-unread", String(total));
        var base = (tab.getAttribute("data-mxcb-base-label") || "").replace(/\s*·\s*안 읽은 메시지\s*\d+개\s*$/, "");
        tab.setAttribute("aria-label", base + " · 안 읽은 메시지 " + total + "개");
      } else {
        tb.textContent = "";
        tb.classList.add("hidden");
        tb.hidden = true;
        tb.setAttribute("aria-hidden", "true");
        tb.classList.remove("mxcb-tab-badge--wide");
        tb.setAttribute("data-count", "0");
        tb.removeAttribute("aria-label");
        tab.setAttribute("data-mxcb-unread", "0");
        tab.setAttribute("aria-label", tab.getAttribute("data-mxcb-base-label") || "");
      }
    }

    function decorateRow(row) {
      var id = rowIdOf(row);
      if (!id) return;
      if (!rooms[id]) {
        var nm = row.querySelector(".cc-name");
        ensureRoom(id, { name: nm ? String(nm.textContent || "").trim() || id : id });
      }
      row.setAttribute("data-mxcb-row", id);
      var un = unreadCount(id);
      var muted = isMuted(id);
      var right = row.querySelector(".cc-right");

      var b = row.querySelector(".mxcb-badge");
      if (!b && right) {
        b = right.querySelector(".cc-badge");
        if (b) b.classList.add("mxcb-badge");
      }
      if (!b && right) {
        b = doc.createElement("span");
        b.className = "cc-badge mxcb-badge";
        right.appendChild(b);
      }
      if (b) {
        b.setAttribute("data-room", id);
        if (un > 0) {
          b.textContent = badgeText(un);
          b.removeAttribute("data-empty");
          b.removeAttribute("hidden");
          b.classList.remove("hidden");
          b.classList.toggle("mxcb-badge--muted", muted);
          b.classList.toggle("mxcb-badge--wide", un > CAP);
          b.setAttribute("data-count", String(un));
          b.setAttribute("aria-label", "안 읽은 메시지 " + un + "개" + (muted ? " · 알림 꺼짐" : ""));
          b.removeAttribute("aria-hidden");
        } else {
          b.textContent = "";
          b.setAttribute("data-empty", "1");
          b.setAttribute("data-count", "0");
          b.setAttribute("aria-hidden", "true");
          b.removeAttribute("aria-label");
          b.classList.remove("mxcb-badge--muted");
          b.classList.remove("mxcb-badge--wide");
        }
      }

      var ico = row.querySelector(".mxcb-mute-ico");
      if (muted) {
        if (!ico) {
          ico = doc.createElement("span");
          ico.className = "mxcb-mute-ico";
          ico.setAttribute("aria-label", "알림 꺼진 방");
          ico.setAttribute("title", "알림 꺼진 방");
          ico.innerHTML = ICON_BELL_OFF;
          var tags = row.querySelector(".cc-tags");
          if (tags) tags.appendChild(ico);
          else if (right && right.parentNode) right.parentNode.insertBefore(ico, right);
          else row.appendChild(ico);
        }
      } else if (ico) {
        ico.parentNode.removeChild(ico);
      }
      row.classList.toggle("mxcb-row--muted", muted);
      row.setAttribute("data-mxcb-muted", muted ? "1" : "0");
      row.setAttribute("data-mxcb-unread", String(un));
    }

    function render() {
      if (destroyed) return;
      renderTab(totalUnread());
      var rows = doc.querySelectorAll(opts.rowSelector || ROOM_SELECTOR);
      for (var i = 0; i < rows.length; i++) decorateRow(rows[i]);
    }

    function isModuleMutation(mu) {
      try {
        var t = mu.target;
        if (t && t.nodeType === 1 && t.closest && t.closest(MODULE_NODE_SELECTOR)) return true;
        var nodes = [];
        var i;
        for (i = 0; i < (mu.addedNodes ? mu.addedNodes.length : 0); i++) nodes.push(mu.addedNodes[i]);
        for (i = 0; i < (mu.removedNodes ? mu.removedNodes.length : 0); i++) nodes.push(mu.removedNodes[i]);
        if (!nodes.length) return true;
        for (i = 0; i < nodes.length; i++) {
          var n = nodes[i];
          if (n.nodeType === 3) continue;
          if (n.nodeType === 1 && n.classList && (n.classList.contains("mxcb-badge") || n.classList.contains("mxcb-mute-ico") || n.classList.contains("mxcb-tab-badge"))) continue;
          return false;
        }
        return true;
      } catch (e) { return false; }
    }

    function scheduleRender() {
      if (destroyed || renderScheduled) return;
      renderScheduled = true;
      setTimeout(function () {
        renderScheduled = false;
        if (!destroyed) render();
      }, 0);
    }

    function observe() {
      if (typeof global.MutationObserver !== "function") return;
      var target = doc.querySelector(opts.listSelector || "#cc-list") || doc.body;
      if (observer) { try { observer.disconnect(); } catch (e) {} }
      observer = new global.MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (!isModuleMutation(muts[i])) { scheduleRender(); return; }
        }
      });
      observer.observe(target, { childList: true, subtree: true });
    }

    // --------------------------------------------------------- doc listeners
    function onDocClick(e) {
      if (destroyed) return;
      var t = e.target;
      if (!t || !t.closest) return;
      // 1) 방 목록 탭 → 즉시 그 방 읽음 처리
      if (opts.autoOpen !== false) {
        var row = t.closest(opts.rowSelector || ROOM_SELECTOR);
        if (row && row.closest(opts.listSelector || "#cc-list")) {
          var id = rowIdOf(row);
          if (id) openRoom(id);
        }
      }
      // 2) 뒤로가기 → 방 닫힘
      if (t.closest(opts.backSelector || "#chat-back-list")) {
        if (activeRoom !== null) closeRoom();
      }
    }

    doc.addEventListener("click", onDocClick, true);

    // ------------------------------------------------------------------ init
    observe();
    ensureBell();
    renderBell();

    // ---------------------------------------------------------------- public
    var api = {
      version: VERSION,
      on: on, off: off,
      setRooms: setRooms,
      hydrate: hydrate,
      ingest: function (m) { return ingest(m, {}); },
      ingestMany: function (list) { var n = 0; if (list) for (var i = 0; i < list.length; i++) if (ingest(list[i], {})) n++; return n; },
      setActiveRoom: setActiveRoom,
      openRoom: openRoom,
      closeRoom: closeRoom,
      getActiveRoom: function () { return activeRoom; },
      markRead: function (id, lastId) { var t = markRead(id, lastId); render(); return t; },
      getLastReadId: lastReadOf,
      getUnread: unreadCount,
      getTotalUnread: totalUnread,
      badgeText: badgeText,
      isMuted: isMuted,
      toggleMute: toggleMute,
      setMuted: setMuted,
      mentionBreakOf: mentionBreakOf,
      setMentionBreak: setMentionBreak,
      setDriving: setDriving,
      isDriving: isDriving,
      setPushHook: setPushHook,
      hideBanner: function () { hideBanner(false); },
      closePop: closePop,
      render: render,
      refreshObserver: observe,
      getState: function () {
        var list = [], k;
        var seen = {};
        for (k in rooms) if (Object.prototype.hasOwnProperty.call(rooms, k)) { seen[k] = 1; }
        for (k in msgs) if (Object.prototype.hasOwnProperty.call(msgs, k)) { seen[k] = 1; }
        for (k in seen) {
          var un = unreadCount(k);
          list.push({
            id: k, name: roomName(k), kind: (rooms[k] && rooms[k].kind) || "",
            unread: un, badgeText: badgeText(un),
            muted: isMuted(k), mentionBreak: mentionBreakOf(k),
            lastReadId: lastReadOf(k), maxId: maxMsgId(k),
            mutedBadge: un > 0 && isMuted(k)
          });
        }
        var total = totalUnread();
        return {
          version: VERSION,
          activeRoom: activeRoom,
          driving: isDriving(),
          total: total,
          tabText: badgeText(total),
          rooms: list,
          read: clone(read),
          mute: clone(muteCfg),
          storage: { read: LS_READ, mute: LS_MUTE },
          stats: clone(stats),
          popOpen: popOpen(),
          banner: banner ? {
            visible: !!banner.visible, roomId: banner.roomId, burst: banner.burst,
            drive: !!banner.drive, mention: !!banner.mention,
            text: banner.el ? String(banner.el.textContent || "").replace(/\s+/g, " ").trim() : "",
            remainingMs: banner.visible && banner.hideAt ? Math.max(0, banner.hideAt - now()) : 0
          } : null,
          constants: { CAP: CAP, BANNER_DRIVE_MS: BANNER_DRIVE_MS, BANNER_NORMAL_MS: BANNER_NORMAL_MS }
        };
      },
      destroy: function () {
        destroyed = true;
        if (observer) { try { observer.disconnect(); } catch (e) {} observer = null; }
        doc.removeEventListener("click", onDocClick, true);
        doc.removeEventListener("pointerdown", onDocPointerDown, true);
        doc.removeEventListener("keydown", onDocKeyDown, true);
        if (banner && banner.timer) clearTimeout(banner.timer);
        if (bannerEl && bannerEl.parentNode) bannerEl.parentNode.removeChild(bannerEl);
        if (bellWrap && bellWrap.parentNode) bellWrap.parentNode.removeChild(bellWrap);
        banner = null; bannerEl = null; bellWrap = null; bellBtn = null; popEl = null; popCb = null;
      }
    };
    return api;
  }

  global.MXChatBadge = {
    version: VERSION,
    CAP: CAP,
    BANNER_DRIVE_MS: BANNER_DRIVE_MS,
    BANNER_NORMAL_MS: BANNER_NORMAL_MS,
    LS_READ: LS_READ,
    LS_MUTE: LS_MUTE,
    badgeText: badgeText,
    create: create
  };
})(typeof window !== "undefined" ? window : this);
