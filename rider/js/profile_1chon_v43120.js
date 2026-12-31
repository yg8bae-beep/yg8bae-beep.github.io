

(function () {
  "use strict";
  var VERSION = "4.3.123";
  if (window.__MXM120__) return;

   
  function $(s, r) { try { return (r || document).querySelector(s); } catch (e) { return null; } }
  function $$(s, r) { try { return Array.prototype.slice.call((r || document).querySelectorAll(s)); } catch (e) { return []; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function txt(el) { return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function fmtInt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function clampStr(s, n) { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) : s; }
  function toast(msg, kind) { try { if (window.__rider && typeof window.__rider.toast === "function") { window.__rider.toast(msg, kind || "ok"); return; } } catch (e) { } }
  function sfx(k) { try { if (window.__rider && typeof window.__rider.sfx === "function") window.__rider.sfx(k || "tick"); } catch (e) { } }
  function kstDay(ts) {
    var t = (ts == null ? Date.now() : ts) + 9 * 3600 * 1000;
    var d = new Date(t);
    return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2);
  }
  function ago(ts) {
    var s = Math.max(0, Math.floor((Date.now() - (+ts || 0)) / 1000));
    if (s < 60) return "방금";
    if (s < 3600) return Math.floor(s / 60) + "분 전";
    if (s < 86400) return Math.floor(s / 3600) + "시간 전";
    if (s < 86400 * 30) return Math.floor(s / 86400) + "일 전";
    var d = new Date(+ts || 0);
    return (d.getMonth() + 1) + "월 " + d.getDate() + "일";
  }

  

  function modeNow() {
    try {
      var de = document.documentElement.dataset || {};
      if (de.riderMode === "delivery") return "delivery";
      if (de.riderMode === "general") return "general";
      if (window.DualMode77 && typeof window.DualMode77.mode === "function") {
        return window.DualMode77.mode() === "delivery" ? "delivery" : "general";
      }
    } catch (e) { }
    return "general";
  }
  function isDelivery() { return modeNow() === "delivery"; }

   
  var ACT_AS = "";                   
  var LAST = { key: "", uid: "", name: "", isMe: false, readOnly: false, at: 0 };
  function myUid() {
    try { var S = window.__rider && window.__rider.state; return String((S && S.profile && S.profile.id) || "") || ""; } catch (e) { return ""; }
  }
  function myName() {
    try { var S = window.__rider && window.__rider.state; return String((S && S.profile && S.profile.name) || "") || ""; } catch (e) { return ""; }
  }
  function actorId() { return ACT_AS || myUid() || "me"; }
  function keyOfProfile(p) { return p.uid || (p.isMe ? "me" : "n:" + p.name); }
  function initialOf(v) { var t = String(v == null ? "" : v).trim(); return t ? t.slice(0, 1) : "?"; }
  function nameFor(uid) {
    var u = String(uid == null ? "" : uid);
    if (!u) return "라이더";
    if (u === "me" || u === myUid()) return myName() || ACT_NAME || "라이더";
    if (NAMES[u]) return NAMES[u];
    try {
      var all = load(LSKEY.log, {});
      for (var k in all) { var o = all[k]; for (var a in (o || {})) { if (a === u && o[a] && o[a].name) return o[a].name; } }
    } catch (e) { }
    try {
      var mt = load(LSKEY.mates, {});
      for (var kk in mt) { var arr = mt[kk]; if (Array.isArray(arr)) for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].uid === u && arr[i].name) return arr[i].name; }
    } catch (e) { }
    return "라이더";
  }

   
  var LSKEY = {
    album: "rider_120_album_v1",      
    log: "rider_120_matelog_v1",      
    visits: "rider_120_visits_v1",    
    plikes: "rider_120_plikes_v1",    
    cmts: "rider_120_photo_comments_v1",   /* 사진첩 댓글(데모) */
    cmtRep: "rider_120_cmt_reports_v1",    /* 댓글 신고(데모 · 3회 가림) */
    mates: "rider_120_mates_v1",           /* 파도타기: 프로필별 1촌 목록(데모) */
    swim: "rider_120_swim_v1"              /* 파도타기 공개 설정(내 1촌 목록 보여주기) */
  };
  var MEM = {};                       
  function load(k, fb) {
    try { var v = localStorage.getItem(k); if (v) { var j = JSON.parse(v); if (j && typeof j === "object") return j; } } catch (e) { }
    if (MEM[k] && typeof MEM[k] === "object") return MEM[k];
    return fb;
  }
  function save(k, v) {
    MEM[k] = v;
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { toast("기기 저장 공간이 부족해요 — 사진 수를 줄여 주세요", "err"); return false; }
  }

  function albumOf(key) {
    var all = load(LSKEY.album, {});
    var a = all[key];
    if (!a || typeof a !== "object") a = { main: "", items: [] };
    if (!Array.isArray(a.items)) a.items = [];
    return a;
  }
  function writeAlbum(key, a) {
    var all = load(LSKEY.album, {});
    all[key] = { main: a.main || (a.items[0] ? a.items[0].id : ""), items: (a.items || []).slice(0, PHOTO_MAX) };
    save(LSKEY.album, all);
    bump();
  }
  function logOf(key) {
    var all = load(LSKEY.log, {});
    var o = all[key];
    return (o && typeof o === "object") ? o : {};
  }
  function writeLog(key, obj) {
    var all = load(LSKEY.log, {});
    all[key] = obj || {};
    if (!Object.keys(all[key]).length) delete all[key];
    save(LSKEY.log, all);
    bump();
  }
  function visitsOf(key) {
    var all = load(LSKEY.visits, {});
    var v = all[key];
    var day = kstDay();
    if (!v || typeof v !== "object") v = { day: day, today: 0, total: 0, seen: {} };
    if (v.day !== day) { v.day = day; v.today = 0; }           
    if (!v.seen || typeof v.seen !== "object") v.seen = {};
    return v;
  }
  function writeVisits(key, v) {
    var all = load(LSKEY.visits, {});
    all[key] = v;
    save(LSKEY.visits, all);
  }
  function plikesOf(key) { var all = load(LSKEY.plikes, {}); var o = all[key]; return (o && typeof o === "object") ? o : {}; }
  function writePlikes(key, o) { var all = load(LSKEY.plikes, {}); all[key] = o || {}; if (!Object.keys(all[key]).length) delete all[key]; save(LSKEY.plikes, all); bump(); }

  /* ── 사진첩 댓글 (데모 저장 · 서버 모드에서는 useApi 어댑터가 같은 동작을 함께 보낸다) ── */
  function cmtsOf(photoId) { var all = load(LSKEY.cmts, {}); var a = all[photoId]; return Array.isArray(a) ? a.slice() : []; }
  function writeCmts(photoId, arr) {
    var all = load(LSKEY.cmts, {});
    if (arr && arr.length) all[photoId] = arr.slice(-200); else delete all[photoId];
    save(LSKEY.cmts, all); bump();
  }
  function cmtReports() { var r = load(LSKEY.cmtRep, {}); return (r && typeof r === "object") ? r : {}; }
  function cmtReportedBy(actor, cid) { var r = cmtReports(); var a = r[cid]; return Array.isArray(a) && a.indexOf(actor) >= 0; }

  /* ── 파도타기 (1촌의 1촌) ── */
  function matesOf(st) {
    var all = load(LSKEY.mates, {});
    var list = all[st.key];
    if (!Array.isArray(list) && st.isMe) {
      try {
        var fr = (window.__rider && window.__rider.getFriends && window.__rider.getFriends()) || [];
        list = fr.map(function (f) { return { uid: "", name: f && f.nickname }; });
      } catch (e) { list = []; }
    }
    return (Array.isArray(list) ? list : []).filter(function (x) { return x && (x.name || x.nickname); })
      .map(function (x) { return { uid: String(x.uid || ""), name: String(x.name || x.nickname), allow: x.allow !== false }; });
  }
  function swimAllow() { var sw = load(LSKEY.swim, {}); return sw.allow !== false; }
  function setSwimAllow(v) { save(LSKEY.swim, { allow: !!v }); apiCall("swimSetting", [!!v]); }

  function likeCount(map) { try { return map ? Object.keys(map).length : 0; } catch (e) { return 0; } }
  function likedBy(map, id) { try { return !!(map && map[id]); } catch (e) { return false; } }
  function toggleIn(map, id) {
    var m = {};
    try { for (var k in (map || {})) m[k] = map[k]; } catch (e) { }
    var on = !!m[id];
    if (on) delete m[id]; else m[id] = 1;
    return { map: m, on: !on, n: likeCount(m) };
  }

   
  function bumpVisit(key, isMe) {
    if (!key || isMe) return visitsOf(key);
    /* v4.3.123 #90284: 본인 키(내 uid·me)는 어떤 경로로 불려도 카운트 0 */
    try { var _au = (window.__rider && window.__rider.state && window.__rider.state.riderAuth && window.__rider.state.riderAuth.session) || {}; var _aids = [(_au.uid || ""), ((_au.user && _au.user.uid) || "")]; if (key === "me" || (myUid() && key === "u:" + myUid()) || (_aids[0] && key === "u:" + _aids[0]) || (_aids[1] && key === "u:" + _aids[1])) return visitsOf(key); } catch (eSelf) { }
    var v = visitsOf(key);
    var me = actorId();
    if (v.seen[me] === v.day) return v;
    v.seen[me] = v.day;
    v.today = (+v.today || 0) + 1;
    v.total = (+v.total || 0) + 1;
    var keys = Object.keys(v.seen);
    if (keys.length > 400) {   v.seen = {}; v.seen[me] = v.day; }
    writeVisits(key, v);
    apiCall("visit", [key]);             
    return v;
  }

  

  var API = null;
  function useApi(adapter) { API = adapter || null; }
  function apiCall(name, args) {
    if (!API || typeof API[name] !== "function") return null;
    try { return API[name].apply(API, args || []); } catch (e) { return null; }
  }

   
  var PHOTO_MAX = 9;           
  var PHOTO_BYTES = 100 * 1024;
  var PHOTO_DIM = 720;
  var GRID_SHOW = 6;
  var CMT_MAX = 60;                 /* 사진첩 댓글 한 줄 최대 60자 (서버 · DB 트리거와 동일) */
  var CMT_PER_MIN = 10;             /* 계정당 1분 10개 */
  var CMT_PER_DAY = 100;            /* 계정당 하루 100개 */
  var CMT_HIDE_NEED = 3;            /* 서로 다른 3명이 신고하면 자동 가림 */
  var MOOD_EMOJI = { "최고": "😆", "좋아요": "😊", "평온": "😌", "집중": "🧐", "신남": "🤩", "여유": "😎", "피곤": "😪", "배고파": "😋" };
  var NAMES = {};                   /* 데모: 알려진 계정 이름(uid → name) */
  var ACT_NAME = "";                /* as(uid, name) 로 빌려 쓰는 배우의 표시 이름 */
  var VIEW_DRAW = null;             /* 사진 상세 시트 다시 그리기 핸들 */
  function moodEmoji(label) { return MOOD_EMOJI[String(label || "")] || "🙂"; }

  function bytesOfDataUrl(url) {
    try {
      var i = String(url || "").indexOf(",");
      if (i < 0) return 0;
      var b64 = String(url).slice(i + 1);
      return Math.floor(b64.length * 3 / 4) - (b64.slice(-2) === "==" ? 2 : b64.slice(-1) === "=" ? 1 : 0);
    } catch (e) { return 0; }
  }

  function encodeFromBitmap(bmp, dim, q) {
    var w = bmp.width, h = bmp.height;
    var scale = Math.min(1, dim / Math.max(w, h));
    var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
    var c = document.createElement("canvas"); c.width = cw; c.height = ch;
    var g = c.getContext("2d");
    g.fillStyle = "#101216"; g.fillRect(0, 0, cw, ch);
    g.drawImage(bmp, 0, 0, cw, ch);
    var out = c.toDataURL("image/webp", q);
    if (!/^data:image\/webp/.test(out)) out = c.toDataURL("image/jpeg", q);    
    return { src: out, bytes: bytesOfDataUrl(out), w: cw, h: ch };
  }

   
  function fileToPhoto(file) {
    return new Promise(function (resolve, reject) {
      var tryBitmap = null;
      try { tryBitmap = createImageBitmap(file); } catch (e) { tryBitmap = null; }
      function done(bmp) {
        try {
          var dims = [PHOTO_DIM, 560, 440];
          var qs = [0.72, 0.62, 0.52, 0.44];
          var best = null;
          for (var i = 0; i < dims.length; i++) {
            for (var j = 0; j < qs.length; j++) {
              var r = encodeFromBitmap(bmp, dims[i], qs[j]);
              if (!best || r.bytes < best.bytes) best = r;
              if (r.bytes <= PHOTO_BYTES) { best = r; i = dims.length; break; }
            }
          }
          if (best && best.bytes <= PHOTO_BYTES) resolve(best);
          else reject(new Error("photo_too_large"));
        } catch (e) { reject(e); }
      }
      if (tryBitmap && typeof tryBitmap.then === "function") {
        tryBitmap.then(done).catch(function () { viaImg(file, done, reject); });
      } else viaImg(file, done, reject);
    });
  }
  function viaImg(file, done, reject) {
    try {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { try { done(img); } finally { try { URL.revokeObjectURL(url); } catch (e) { } } };
      img.onerror = function () { try { URL.revokeObjectURL(url); } catch (e) { } reject(new Error("image_load_failed")); };
      img.src = url;
    } catch (e) { reject(e); }
  }

   
  function demoPhoto(seed) {
    var c = document.createElement("canvas"); c.width = 480; c.height = 480;
    var g = c.getContext("2d");
    var S = Math.abs(seed || 1);
    var hue = [212, 24, 198, 168, 288, 42, 320, 96][S % 8];
    var sky = g.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, "hsl(" + hue + ",42%,32%)");
    sky.addColorStop(1, "hsl(" + ((hue + 28) % 360) + ",58%,66%)");
    g.fillStyle = sky; g.fillRect(0, 0, 480, 480);
    g.fillStyle = "rgba(255,235,180,.92)";
    g.beginPath(); g.arc(120 + (S * 37) % 240, 118 + (S * 13) % 60, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(24,28,36,.55)";
    for (var i = 0; i < 6; i++) {
      var bw = 26 + ((S * 17 + i * 23) % 44), bh = 40 + ((S * 11 + i * 37) % 120);
      g.fillRect(20 + i * 74, 300 - bh, bw, bh);
    }
    g.fillStyle = "#2B2F36"; g.beginPath(); g.moveTo(0, 480); g.lineTo(180, 300); g.lineTo(300, 300); g.lineTo(480, 480); g.closePath(); g.fill();
    g.strokeStyle = "rgba(245,238,220,.85)"; g.lineWidth = 6; g.setLineDash([26, 24]);
    g.beginPath(); g.moveTo(240, 312); g.lineTo(240, 470); g.stroke(); g.setLineDash([]);
    g.fillStyle = "rgba(10,12,16,.35)"; g.fillRect(0, 430, 480, 50);
    return c.toDataURL("image/webp", 0.62);
  }

   
  var S = { ver: 0, mode: "", force: 0 };
  function bump() { S.ver += 1; }

  function mateState(p115) {
     
    if (!p115) return "none";
    if (p115.getAttribute("data-p115-isme") === "1") return "me";
    var callBtn = p115.querySelector('[data-p115-act="call"], [data-p115-act="invite"]');
    if (callBtn) return "mate";
    var fr = p115.querySelector('[data-p115-act="friend"]');
    if (fr) return fr.disabled ? "pending" : "none";
     
    try {
      var list = (window.__rider && window.__rider.getFriends && window.__rider.getFriends()) || [];
      var nm = txt(p115.querySelector(".p115-name"));
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].nickname === nm && list[i].status !== "pending") return "mate";
    } catch (e) { }
    return "none";
  }

  function readProfile(p115) {
    var isMe = p115.getAttribute("data-p115-isme") === "1";
    var name = txt(p115.querySelector(".p115-name")) || "라이더";
    var uid = "";
    if (LAST && LAST.name && LAST.name === name) uid = LAST.uid || "";
    /* v4.3.123 #90284: 표시가 isMe 로 안 잡혀도 내 uid/내 이름이면 본인으로 판정 */
    try { if (!isMe && myUid() && uid && String(uid) === String(myUid())) isMe = true; } catch (eM) { }
    try { if (!isMe && uid) { var _ar = (window.__rider && window.__rider.state && window.__rider.state.riderAuth && window.__rider.state.riderAuth.session) || {}; var _auid = String(_ar.uid || (_ar.user && _ar.user.uid) || ""); if (_auid && String(uid) === _auid) isMe = true; } } catch (eM3) { }
    try { if (!isMe && !uid && myName() && name === myName() && p115.getAttribute("data-p115-act") === null && !!$("#cy-edit-profile", p115)) isMe = true; } catch (eM2) { }
    var key = uid ? "u:" + uid : (isMe ? (myUid() ? "u:" + myUid() : "me") : "n:" + name);
    var mode = modeNow();
    var readOnly = !!p115.querySelector("#cy-readonly-note") || !!(LAST && LAST.readOnly);
    var mate = mateState(p115);
    var visits = visitsOf(key);
    if (!isMe) visits = bumpVisit(key, false);
    var pl = plikesOf(key);
    var actor = actorId();
    var hostEl = document.getElementById("econ-profile-host");
    var moodTxt = hostEl ? txt(hostEl.querySelector("#cy-mood-show b")) : "";
    var bubbleEl = hostEl ? hostEl.querySelector("#cy-bubble") : null;
    var statusTxt = bubbleEl ? txt(bubbleEl) : "";
    return {
      key: key, uid: uid, name: name, isMe: isMe, mode: mode, mate: mate, readOnly: readOnly,
      mood: moodTxt, statusText: statusTxt,
      actor: actor, selfActor: (isMe && (actor === (uid || "me") || actor === myUid() || actor === "me")),
      visits: { today: +visits.today || 0, total: +visits.total || 0 },
      album: albumOf(key),
      log: logOf(key),
      plikes: pl, plikeOn: likedBy(pl, actor), plikeN: likeCount(pl),
      ver: S.ver
    };
  }

   
  function renderTop(p115, st) {
    var el = $("#p120-top", p115);
    if (st.mode === "delivery") { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement("div"); el.id = "p120-top"; el.className = "p120-top";
      p115.insertBefore(el, p115.firstChild);
    }
    var self = st.selfActor || st.isMe;
    var sig = [st.visits.today, st.visits.total, st.plikeN, st.plikeOn, self, st.name, st.mood, st.statusText].join("|");
    if (el.getAttribute("data-sig") === sig) return;
    el.setAttribute("data-sig", sig);
    var likeHtml = self
      ? '<span class="p120-plike is-self" aria-label="프로필 좋아요 ' + fmtInt(st.plikeN) + '개"><i aria-hidden="true">♥</i><b>' + fmtInt(st.plikeN) + "</b></span>"
      : '<button class="p120-plike" type="button" data-p120-plike aria-pressed="' + (st.plikeOn ? "true" : "false") + '" aria-label="프로필 좋아요 ' + fmtInt(st.plikeN) + '개' + (st.plikeOn ? " — 다시 누르면 취소" : "") + '"><i aria-hidden="true">♥</i><b>' + fmtInt(st.plikeN) + "</b></button>";
    var moodHtml = st.mood
      ? '<b class="p120-mood-v">' + moodEmoji(st.mood) + " " + esc(st.mood) + "</b>"
      : '<b class="p120-mood-v is-empty">🙂 아직 없음</b>';
    el.innerHTML =
      '<div class="p120-top-row">' +
      '<span class="p120-visits" role="group" aria-label="프로필 방문자 — 오늘 ' + fmtInt(st.visits.today) + '명, 전체 ' + fmtInt(st.visits.total) + '명">' +
      '<span class="p120-v"><small>TODAY</small><b>' + fmtInt(st.visits.today) + "</b></span>" +
      '<i class="p120-dot" aria-hidden="true">·</i>' +
      '<span class="p120-v"><small>TOTAL</small><b>' + fmtInt(st.visits.total) + "</b></span>" +
      "</span>" + likeHtml + "</div>" +
      '<div class="p120-mood" role="status" aria-label="오늘의 기분 — ' + (st.mood ? esc(st.mood) : "아직 없음") + '">' +
      '<span class="p120-mood-k">오늘의 기분</span>' + moodHtml +
      (st.statusText ? '<span class="p120-mood-t">“' + esc(st.statusText) + '”</span>' : "") +
      "</div>";
  }

  /* ── 미니룸 (맥시미 방) — 방 배경 + 맥시미 + 말풍선 + [🌊 파도타기] ── */
  function renderRoom(p115, st) {
    var el = $("#p120-room", p115);
    if (st.mode === "delivery") { if (el) el.remove(); return; }
    var host = document.getElementById("econ-profile-host");
    var show = $(".p115-show", p115);
    if (!el) {
      el = document.createElement("section"); el.id = "p120-room"; el.className = "p120-room";
      el.setAttribute("aria-label", "미니룸 — 맥시미 방");
      if (show && show.parentNode === p115) p115.insertBefore(el, show.nextSibling);
      else p115.appendChild(el);
    }
    var figImg = host ? host.querySelector("#cy-fighero img.cy-hero-fig, .p115-thumb img") : null;
    var src = figImg ? (figImg.getAttribute("src") || "") : "";
    var figName = host ? txt(host.querySelector("#cy-fighero-name")) : "";
    if (figName === "내 프로필 사진") figName = "";
    var figShort = String(figName || "맥시미").split(" · ")[0].trim() || "맥시미";
    var say = st.statusText || "오늘도 안전운전!";
    var sig = [src, figName, say, st.name, st.isMe].join("|");
    if (el.getAttribute("data-sig") === sig) return;
    el.setAttribute("data-sig", sig);
    el.innerHTML =
      '<div class="p120-room-hd">' +
      '<b class="p120-room-t">미니룸 <em>맥시미 방</em></b>' +
      '<span class="p120-room-nm">🏠 ' + esc(st.name) + "의 방</span>" +
      '<button class="p120-swim" type="button" data-p120-swim aria-label="파도타기 — 1촌의 1촌 미니홈피 구경">🌊 파도타기</button>' +
      "</div>" +
      '<div class="p120-room-scene" role="img" aria-label="' + esc(st.name) + "의 미니룸 — 맥시미 " + esc(figShort) + '">' +
      '<span class="p120-room-win" aria-hidden="true"></span>' +
      '<span class="p120-room-pic" aria-hidden="true"></span>' +
      '<span class="p120-room-plant" aria-hidden="true">🪴</span>' +
      '<span class="p120-room-rug" aria-hidden="true"></span>' +
      (src ? '<img class="p120-room-fig" src="' + esc(src) + '" alt="" draggable="false" onerror="this.style.display=\'none\'">' : "") +
      '<span class="p120-room-say">' + esc(say) + "</span>" +
      '<span class="p120-room-plate">✦ ' + esc(figShort) + "</span>" +
      "</div>";
  }
  
  function lockCardHTML(st, kind) {
    var pending = st.mate === "pending";
    var note = kind === "album"
      ? "맥시메이트가 되면 사진첩과 한마디를 함께 나눌 수 있어요"
      : "맥시메이트가 되면 한마디를 함께 나눌 수 있어요";
    return '<div class="p120-lock" role="group" aria-label="맥시메이트 공개 — 잠김">' +
      '<span class="p120-lock-ic" aria-hidden="true">🔒</span>' +
      '<div class="p120-lock-tx"><b>맥시메이트 공개</b><small>' + esc(note) + "</small></div>" +
      (st.readOnly
        ? ""
        : (pending
          ? '<button class="p120-cta" type="button" disabled>신청 완료</button>'
          : '<button class="p120-cta" type="button" data-p120-mate-cta aria-label="맥시메이트 맺기 — 맥시메이트 신청">맥시메이트 맺기</button>')) +
      "</div>";
  }

  function photoTileHTML(it, st, ownerKey, isMe) {
    var cnt = likeCount(it.likes);
    var self = (ownerKey === st.actor) || isMe;
    var on = likedBy(it.likes, st.actor);
    var main = (st.album.main && it.id === st.album.main) || (!st.album.main && st.album.items[0] && it.id === st.album.items[0].id);
    var lk = self
      ? '<span class="p120-lk is-tile is-static" aria-label="사진 좋아요 ' + cnt + '개"><i aria-hidden="true">♥</i><b>' + cnt + "</b></span>"
      : '<button class="p120-lk is-tile" type="button" data-p120-like="ph:' + esc(it.id) + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="사진 좋아요 ' + cnt + '개' + (on ? " — 다시 누르면 취소" : "") + '"><i aria-hidden="true">♥</i><b>' + cnt + "</b></button>";
    return '<div class="p120-ph' + (main ? " is-main" : "") + '" data-p120-photo="' + esc(it.id) + '">' +
      '<button class="p120-ph-open" type="button" data-p120-open="' + esc(it.id) + '" aria-label="사진 열기' + (it.cap ? " — " + esc(it.cap) : "") + '">' +
      '<span class="p120-ph-img" style="background-image:url(&quot;' + esc(it.src) + '&quot;)" role="img" aria-label="' + esc(it.cap || "사진첩 사진") + '"></span>' +
      "</button>" +
      (main ? '<span class="p120-main" aria-hidden="true">대표</span>' : "") +
      (it.cap ? '<span class="p120-cap">' + esc(it.cap) + "</span>" : "") +
      lk + "</div>";
  }

  function renderAlbum(p115, st) {
    var el = $("#p120-album", p115);
    if (st.mode === "delivery") { if (el) el.remove(); return; }
    var show = $(".p115-show", p115);
    if (!el) {
      el = document.createElement("section"); el.id = "p120-album"; el.className = "p120-album";
      el.setAttribute("aria-label", "사진첩");
      if (show && show.parentNode === p115) p115.insertBefore(el, show.nextSibling);
      else p115.appendChild(el);
    }
    var items = st.album.items || [];
    var locked = (!st.isMe && st.mate !== "mate");
    var sig = [locked, st.mate, st.isMe, items.length, st.album.main, st.ver,
      items.map(function (i) { return i.id + ":" + likeCount(i.likes) + ":" + (likedBy(i.likes, st.actor) ? 1 : 0) + ":" + i.cap; }).join(",")].join("|");
    if (el.getAttribute("data-sig") === sig) return;
    el.setAttribute("data-sig", sig);

    if (locked) { el.innerHTML = lockCardHTML(st, "album"); p115.setAttribute("data-p120-lock", "1"); return; }
    p115.removeAttribute("data-p120-lock");

    var shown = items.slice(0, GRID_SHOW);
    var grid = shown.map(function (it) { return photoTileHTML(it, st, st.key, st.isMe); }).join("");
    if (!items.length) {
      grid = '<div class="p120-empty">' + (st.isMe ? "첫 사진을 올려 보세요 — 내 사진으로 사진첩을 꾸밀 수 있어요" : "아직 올린 사진이 없어요") + "</div>";
    }

    el.innerHTML =
      '<div class="p120-hd">' +
      '<b class="p120-hd-t">사진첩</b>' +
      '<span class="p120-range" aria-label="공개 범위 — 맥시메이트 공개">🔒 맥시메이트 공개</span>' +
      '<em class="p120-cnt">' + (items.length ? items.length + "장" : "") + "</em>" +
      (st.isMe && items.length < PHOTO_MAX ? '<button class="p120-addbtn" type="button" data-p120-add aria-label="사진 추가 — 내 사진으로 사진첩 꾸미기"><i aria-hidden="true">＋</i></button>' : "") +
      (items.length > GRID_SHOW ? '<button class="p120-all" type="button" data-p120-all aria-label="사진 모두 보기 ' + items.length + '장">모두 보기</button>' : "") +
      "</div>" +
      '<div class="p120-grid">' + grid + "</div>";
  }

   
  function renderLog(p115, st) {
    var el = $("#p120-gb", p115);
    var delivery = (st.mode === "delivery");
    var locked = (!st.isMe && st.mate !== "mate");
     
    if (locked) { if (el) el.remove(); return; }
    var album = $("#p120-album", p115);
    var show = $(".p115-show", p115);
    if (!el) {
      el = document.createElement("section"); el.id = "p120-gb"; el.className = "p120-gb";
      el.setAttribute("aria-label", delivery ? "한 줄 방명록" : "방명록 · 한마디");
      if (album && album.parentNode === p115) p115.insertBefore(el, album.nextSibling);
      else if (show && show.parentNode === p115) p115.insertBefore(el, show.nextSibling);
      else p115.appendChild(el);
    }
    var title = delivery ? "한 줄 방명록" : "방명록 · 한마디";
    var entries = [];
    try { for (var k in st.log) if (st.log[k]) entries.push(Object.assign({ author: k }, st.log[k])); } catch (e) { }
    entries.sort(function (a, b) { return (+b.at || 0) - (+a.at || 0); });
    var mine = st.log[st.actor] || null;
    var others = entries.filter(function (e) { return e.author !== st.actor; });
    var sig = [delivery, locked, st.mate, st.isMe, title, entries.length, mine ? mine.text + "@" + mine.at : "", st.ver, S.force,
      entries.map(function (e) { return e.author + ":" + likeCount(e.likes) + ":" + (likedBy(e.likes, st.actor) ? 1 : 0); }).join(",")].join("|");
    if (el.getAttribute("data-sig") === sig) return;
    el.setAttribute("data-sig", sig);

    function rowHTML(e, isOwner) {
      var cnt = likeCount(e.likes);
      var on = likedBy(e.likes, st.actor);
      var self = (e.author === st.actor);
      var like = delivery ? "" : (self
        ? '<span class="p120-rlk is-static" aria-label="좋아요 ' + cnt + '개"><i aria-hidden="true">♥</i><b>' + cnt + "</b></span>"
        : '<button class="p120-rlk" type="button" data-p120-like="log:' + esc(e.author) + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="한마디 좋아요 ' + cnt + '개' + (on ? " — 다시 누르면 취소" : "") + '"><i aria-hidden="true">♥</i><b>' + cnt + "</b></button>");
      var del = (isOwner && !self)
        ? '<button class="p120-del" type="button" data-p120-del-row="' + esc(e.author) + '" aria-label="' + esc(e.name || "라이더") + '님 한마디 삭제">삭제</button>'
        : "";
      var nmHtml = self
        ? '<b class="p120-nm">' + esc(e.name || "라이더") + ' <em>나</em></b>'
        : '<button class="p120-nm p120-visit" type="button" data-p120-visit="' + esc(e.author) + '" data-p120-vname="' + esc(e.name || "라이더") + '" aria-label="' + esc(e.name || "라이더") + ' 미니홈피로 놀러가기"><i class="p120-av" aria-hidden="true">' + esc(initialOf(e.name)) + '</i><span class="p120-nm-t">' + esc(e.name || "라이더") + '</span><i class="p120-go" aria-hidden="true">›</i></button>';
      return '<div class="p120-row' + (self ? " is-mine" : "") + (del ? " has-del" : "") + '">' +
        nmHtml +
        '<span class="p120-tx">' + esc(e.text) + "</span>" +
        '<small class="p120-at">' + esc(ago(e.at)) + "</small>" +
        like + del + "</div>";
    }

    var rows = others.map(function (e) { return rowHTML(e, st.isMe); }).join("");
    var form = "";
    if (!st.isMe) {
      if (mine) {
        form = '<div class="p120-form" role="group" aria-label="내 한마디 수정">' +
          '<label class="p120-flbl" for="p120-input">내 한마디</label>' +
          '<input id="p120-input" class="p120-input" type="text" maxlength="40" autocomplete="off" value="' + esc(mine.text) + '" placeholder="한 줄로 남겨 보세요 (40자)">' +
          '<div class="p120-fbtns">' +
          '<button class="p120-save" type="button" data-p120-save aria-label="방명록 한 줄 수정 — 덮어쓰기">수정</button>' +
          '<button class="p120-cancel" type="button" data-p120-del-mine aria-label="내 한마디 삭제">삭제</button>' +
          "</div></div>";
      } else {
        form = '<div class="p120-form" role="group" aria-label="방명록 한 줄 등록">' +
          '<label class="p120-flbl" for="p120-input">한 줄 남기기</label>' +
          '<input id="p120-input" class="p120-input" type="text" maxlength="40" autocomplete="off" placeholder="한 줄로 남겨 보세요 (40자)">' +
          '<div class="p120-fbtns"><button class="p120-save" type="button" data-p120-save aria-label="한마디 등록">등록</button></div>' +
          "</div>";
      }
    }

    el.innerHTML =
      '<div class="p120-hd">' +
      '<b class="p120-hd-t">' + title + "</b>" +
      '<em class="p120-cnt">' + (entries.length ? entries.length + "줄" : "") + "</em>" +
      '<span class="p120-rule" aria-label="한 계정당 한 줄">계정당 1줄</span>' +
      "</div>" +
      (rows ? '<div class="p120-rows">' + rows + "</div>" : '<div class="p120-empty">' + (st.isMe ? "아직 남긴 방명록이 없어요 — 맥시메이트가 한 줄씩 남길 수 있어요" : "첫 방명록 한 줄을 남겨 보세요") + "</div>") +
      form;
  }

   
  function invalidate() {
    $$("#p120-top, #p120-room, #p120-album, #p120-gb").forEach(function (n) { n.removeAttribute("data-sig"); });
  }

  function render() {
    hookOpen();
    var host = document.getElementById("econ-profile-host");
    if (!host) return;
    var p115 = host.querySelector("#p115");
    if (!p115) return;
    var st;
    try { st = readProfile(p115); } catch (e) { return; }
    LAST_ST = st;
    p115.setAttribute("data-p120-mode", st.mode);
    p115.setAttribute("data-p120-mate-state", st.isMe ? "me" : st.mate);
    try { renderTop(p115, st); } catch (e) { }
    try { renderAlbum(p115, st); } catch (e) { }
    try { renderRoom(p115, st); } catch (e) { }
    try { renderLog(p115, st); } catch (e) { }
  }

   
  function hookOpen() {
    try {
      var E = window.ECON;
      if (!E || typeof E.openMiniProfile !== "function" || E.openMiniProfile.__p120) return;
      var orig = E.openMiniProfile;
      var wrapped = function (a, b, c) {
        var r = orig.call(this, a, b, c);
        try {
          Promise.resolve(r).then(function (p) {
            if (!p) return;
            LAST = { key: keyOfProfile(p), uid: String(p.uid || ""), name: String(p.name || ""), isMe: !!p.isMe, readOnly: !!p.readOnly, at: Date.now() };
            S.force += 1; invalidate(); setTimeout(render, 60); setTimeout(render, 300);
          });
        } catch (e) { }
        return r;
      };
      wrapped.__p120 = true;
      E.openMiniProfile = wrapped;
    } catch (e) { }
  }

   
  function addPhotoFile(file) {
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var p115 = host.querySelector("#p115"); if (!p115) return;
    var st = readProfile(p115);
    if (st.isMe !== true) { toast("내 프로필에서만 사진을 올릴 수 있어요", "err"); return; }
    if ((st.album.items || []).length >= PHOTO_MAX) { toast("사진첩은 최대 " + PHOTO_MAX + "장까지예요", "err"); return; }
    fileToPhoto(file).then(function (r) {
      var a = albumOf(st.key);
      var id = "p" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
      a.items = (a.items || []).concat([{ id: id, src: r.src, cap: "", at: Date.now(), likes: {} }]);
      if (!a.main) a.main = id;
      writeAlbum(st.key, a);
      apiCall("photoAdd", [{ src: r.src, bytes: r.bytes, w: r.w, h: r.h, key: st.key }]);   
      sfx("tick");
      toast("사진을 올렸어요 — 사진첩은 맥시메이트에게만 보여요", "ok");
      render();
    }).catch(function (err) {
      var m = String(err && err.message || err);
      toast(m === "photo_too_large" ? "사진이 너무 커요 — 720px·100KB 이하로 줄여 주세요" : "사진을 읽지 못했어요", "err");
    });
  }

  /* ── 사진첩 댓글 UI (사진 상세 시트 안) ── */
  function photoCommentsHTML(pid, st) {
    var all = cmtsOf(pid);
    var vis = all.filter(function (c) { return c && !c.hidden; });
    var isOwner = !!st.isMe;
    var actor = st.actor;
    var rows = vis.map(function (c) {
      var mine = c.author === actor;
      var canDel = mine || isOwner;
      var av = '<i class="p120-av" aria-hidden="true">' + esc(initialOf(c.name)) + "</i>";
      var who = mine
        ? '<span class="p120-cmt-who is-static">' + av + '<b class="p120-cmt-nm">' + esc(c.name || "라이더") + " <em>나</em></b></span>"
        : '<button class="p120-cmt-who" type="button" data-p120-visit="' + esc(c.author) + '" data-p120-vname="' + esc(c.name || "라이더") + '" aria-label="' + esc(c.name || "라이더") + ' 미니홈피로 놀러가기">' + av + '<b class="p120-cmt-nm">' + esc(c.name || "라이더") + '</b><i class="p120-go" aria-hidden="true">›</i></button>';
      var acts = "";
      if (canDel) acts += '<button class="p120-cmt-act is-del" type="button" data-p120-cmt-del="' + esc(c.id) + '" data-p120-cmt-photo="' + esc(pid) + '" aria-label="댓글 삭제">삭제</button>';
      if (!mine) {
        acts += cmtReportedBy(actor, c.id)
          ? '<span class="p120-cmt-rep is-done" aria-label="신고함">신고함</span>'
          : '<button class="p120-cmt-act is-rep" type="button" data-p120-cmt-rep="' + esc(c.id) + '" data-p120-cmt-photo="' + esc(pid) + '" aria-label="댓글 신고">신고</button>';
      }
      return '<div class="p120-cmt' + (mine ? " is-mine" : "") + '" data-p120-cmt="' + esc(c.id) + '">' +
        '<div class="p120-cmt-top">' + who + '<small class="p120-cmt-at">' + esc(ago(c.at)) + "</small>" +
        (acts ? '<span class="p120-cmt-acts">' + acts + "</span>" : "") + "</div>" +
        '<p class="p120-cmt-tx">' + esc(c.text) + "</p></div>";
    }).join("");
    return '<section class="p120-cmts" id="p120-cmts" aria-label="사진 댓글">' +
      '<div class="p120-cmts-hd"><b>댓글</b><em class="p120-cmts-n">' + (vis.length ? vis.length + "개" : "") + "</em>" +
      '<span class="p120-cmts-rule">맥시메이트 공개</span></div>' +
      (rows ? '<div class="p120-cmt-list">' + rows + "</div>" : '<div class="p120-cmt-empty">' + (isOwner ? "아직 댓글이 없어요 — 맥시메이트가 사진을 보고 한마디 남길 수 있어요" : "첫 댓글을 남겨 보세요") + "</div>") +
      '<div class="p120-cmt-form">' +
      '<label class="p120-flbl" for="p120-cmt-input">댓글 남기기</label>' +
      '<div class="p120-cmt-inrow"><input id="p120-cmt-input" class="p120-input" type="text" maxlength="' + CMT_MAX + '" autocomplete="off" placeholder="댓글 남기기 (' + CMT_MAX + '자)">' +
      '<button class="p120-save p120-cmt-send" type="button" data-p120-cmt-send data-p120-cmt-photo="' + esc(pid) + '" aria-label="댓글 등록">등록</button></div>' +
      "</div></section>";
  }

  var LAST_ST = null;   /* 사진 상세 시트가 열리면 프로필 시트 DOM 이 잠시 내려간다 → 마지막 프로필 상태를 기억 */
  function curProfileState() {
    var host = document.getElementById("econ-profile-host");
    if (host) {
      var p115 = host.querySelector("#p115");
      if (p115) { try { return readProfile(p115); } catch (e) { } }
    }
    if (LAST_ST) { var c = {}; for (var k in LAST_ST) c[k] = LAST_ST[k]; c.actor = actorId(); c.mode = modeNow(); return c; }
    return null;
  }
  function redrawViewer() { if (VIEW_DRAW && document.querySelector("#modal-root #p120-view")) { try { VIEW_DRAW(); } catch (e) { } } }

  function photoCommentAdd(pid) {
    var st = curProfileState(); if (!st || !pid) return false;
    if (st.mode === "delivery") return false;
    var inp = document.getElementById("p120-cmt-input");
    var v = clampStr(inp && inp.value, CMT_MAX);
    if (!v) { toast("댓글을 입력해 주세요", "err"); try { inp && inp.focus(); } catch (e) { } return false; }
    var actor = st.actor, now = Date.now();
    var list = cmtsOf(pid);
    var lastMin = list.filter(function (c) { return c && c.author === actor && now - (+c.at || 0) < 60000; }).length;
    if (lastMin >= CMT_PER_MIN) { toast("댓글은 1분에 " + CMT_PER_MIN + "개까지 달 수 있어요", "err"); return false; }
    var lastDay = list.filter(function (c) { return c && c.author === actor && now - (+c.at || 0) < 86400000; }).length;
    if (lastDay >= CMT_PER_DAY) { toast("오늘 달 수 있는 댓글은 " + CMT_PER_DAY + "개까지예요", "err"); return false; }
    if (list.length >= 200) { toast("이 사진의 댓글이 가득 찼어요", "err"); return false; }
    var id = "pc" + now.toString(36) + Math.floor(Math.random() * 900 + 100);
    list.push({ id: id, author: actor, name: nameFor(actor), text: v, at: now, hidden: 0 });
    writeCmts(pid, list);
    apiCall("commentAdd", [pid, v]);
    sfx("tick");
    toast("댓글을 달았어요", "ok");
    redrawViewer();
    try { var ni = document.getElementById("p120-cmt-input"); if (ni) ni.focus(); } catch (e) { }
    return true;
  }

  function photoCommentDelete(cid, pid) {
    var st = curProfileState(); if (!st || !cid) return false;
    var list = cmtsOf(pid || currentViewPhoto());
    var c = list.filter(function (x) { return x.id === cid; })[0];
    if (!c) return false;
    if (c.author !== st.actor && !st.isMe) { toast("내 댓글만 삭제할 수 있어요", "err"); return false; }
    var realPid = pid || currentViewPhoto();
    writeCmts(realPid, list.filter(function (x) { return x.id !== cid; }));
    var rep = cmtReports(); if (rep[cid]) { delete rep[cid]; save(LSKEY.cmtRep, rep); }
    apiCall("commentDelete", [cid]);
    toast("댓글을 삭제했어요");
    redrawViewer();
    return true;
  }

  function photoCommentReport(cid, pid) {
    var st = curProfileState(); if (!st || !cid) return false;
    var realPid = pid || currentViewPhoto();
    var list = cmtsOf(realPid);
    var c = list.filter(function (x) { return x.id === cid; })[0];
    if (!c) return false;
    if (c.author === st.actor) { toast("내 댓글은 삭제할 수 있어요", "err"); return false; }
    var rep = cmtReports();
    var arr = Array.isArray(rep[cid]) ? rep[cid].slice() : [];
    if (arr.indexOf(st.actor) >= 0) { toast("이미 신고한 댓글이에요", ""); return false; }
    arr.push(st.actor); rep[cid] = arr; save(LSKEY.cmtRep, rep);
    if (arr.length >= CMT_HIDE_NEED) {
      writeCmts(realPid, list.map(function (x) { return x.id === cid ? Object.assign({}, x, { hidden: 1 }) : x; }));
      toast("신고가 모여 댓글이 가려졌어요", "ok");
    } else {
      toast("신고했어요 — 신고 " + CMT_HIDE_NEED + "회가 모이면 가려져요 (" + arr.length + "/" + CMT_HIDE_NEED + ")", "ok");
    }
    apiCall("commentReport", [cid]);
    redrawViewer();
    return true;
  }
  var VIEW_PID = "";
  function currentViewPhoto() { return VIEW_PID || ""; }

  /* ── 파도타기 · 놀러가기 ── */
  function closeProfileSheets() {
    for (var i = 0; i < 4; i++) {
      var open = document.querySelector("#modal-root .sheet.sheet-profile, #modal-root .sheet.sheet-p120-photo, #modal-root .sheet.sheet-p120-all, #modal-root .sheet.sheet-p120-swim");
      if (!open) break;
      try { window.__rider.closeSheet(); } catch (e) { break; }
    }
  }
  function goVisit(uid, name) {
    var id = String(uid == null ? "" : uid);
    var nm = String(name == null ? "" : name);
    var self = (id === "me") || (!!myUid() && id === myUid());
    closeProfileSheets();
    sfx("tick");
    setTimeout(function () {
      try {
        if (self) window.ECON.openMiniProfile("me", nm || undefined);
        else if (!id) window.ECON.openMiniProfile({ id: "", name: nm || "라이더", me: false }, nm);
        else window.ECON.openMiniProfile(id, nm);
      } catch (e) { }
    }, 90);
  }

  function openSwimSheet() {
    var st = curProfileState(); if (!st) return false;
    if (st.mode === "delivery") { toast("파도타기는 일반 라이더 모드에서 쓸 수 있어요", ""); return false; }
    if (!window.__rider || typeof window.__rider.openSheet !== "function") return false;
    var allMates = matesOf(st);
    var list = allMates.filter(function (m) { return m.allow !== false; });
    var hiddenN = allMates.length - list.length;
    var allowMe = swimAllow();
    window.__rider.openSheet({
      title: "파도타기",
      desc: "1촌의 1촌 미니홈피 구경 — " + (st.isMe ? "내 1촌" : st.name + "님의 1촌"),
      sheetClass: "sheet-p120-swim",
      body: '<div class="p120-swim-wrap" id="p120-swim-wrap"></div>',
      onMount: function (el, close) {
        var box = el.querySelector("#p120-swim-wrap");
        function rowHTML(m) {
          return '<button class="p120-swim-row" type="button" data-p120-visit="' + esc(m.uid || "") + '" data-p120-vname="' + esc(m.name) + '" aria-label="' + esc(m.name) + ' 미니홈피로 놀러가기">' +
            '<i class="p120-av p120-av-lg" aria-hidden="true">' + esc(initialOf(m.name)) + '</i>' +
            '<b class="p120-swim-nm">' + esc(m.name) + '</b><span class="p120-swim-go" aria-hidden="true">놀러가기 ›</span></button>';
        }
        function draw() {
          box.innerHTML =
            '<button class="p120-swim-rand" type="button" data-p120-swim-rand aria-label="랜덤 메이트 놀러가기"' + (list.length ? "" : " disabled") + '>🎲 랜덤 메이트 놀러가기</button>' +
            '<div class="p120-swim-sub"><b>' + (st.isMe ? "내 1촌" : esc(st.name) + "님의 1촌") + "</b> <em>" + list.length + "명</em>" + (hiddenN ? ' <span class="p120-swim-hid">비공개 ' + hiddenN + "명</span>" : "") + "</div>" +
            (list.length
              ? '<div class="p120-swim-list" role="list">' + list.map(rowHTML).join("") + "</div>"
              : '<div class="p120-cmt-empty">' + (st.isMe ? "아직 1촌이 없어요 — 맥시메이트를 맺으면 여기에 모여요" : "아직 공개한 1촌이 없어요") + "</div>") +
            (st.isMe
              ? '<label class="p120-swim-set" for="p120-swim-allow"><input type="checkbox" id="p120-swim-allow" ' + (allowMe ? "checked" : "") + '><span>파도타기에서 내 1촌 목록 보여주기</span></label>'
              : "") +
            '<div class="p120-fine">1촌에게만 보여요 · 공개를 끈 라이더는 목록에서 빠져요 · 이름을 누르면 그 미니홈피로 바로 이동해요</div>';
        }
        draw();
        box.addEventListener("click", function (ev) {
          var t = ev.target && ev.target.closest ? ev.target.closest("button") : null;
          if (!t || t.disabled) return;
          if (t.hasAttribute("data-p120-swim-rand")) {
            if (!list.length) return;
            var curKey = st.isMe ? "me" : (st.uid ? "u:" + st.uid : "n:" + st.name);
            var pool = list.filter(function (m) { return (m.uid ? "u:" + m.uid : "n:" + m.name) !== curKey; });
            if (!pool.length) pool = list;
            var pick = pool[Math.floor(Math.random() * pool.length)];
            ev.preventDefault(); ev.stopPropagation();
            goVisit(pick.uid || "", pick.name);
          }
        });
        box.addEventListener("change", function (ev) {
          var c = ev.target;
          if (c && c.id === "p120-swim-allow") {
            setSwimAllow(!!c.checked);
            toast(c.checked ? "파도타기에 내 1촌 목록을 보여줄게요" : "파도타기에서 내 1촌 목록을 숨겼어요", "ok");
          }
        });
      }
    });
    return true;
  }

  function photoViewer(pid) {
    VIEW_PID = String(pid || "");
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var p115 = host.querySelector("#p115"); if (!p115) return;
    var st = readProfile(p115);
    var it = (st.album.items || []).filter(function (x) { return x.id === pid; })[0];
    if (!it) return;
    if (!window.__rider || typeof window.__rider.openSheet !== "function") return;
    var self = st.isMe || st.key === st.actor;
    window.__rider.openSheet({
      title: st.isMe ? "내 사진" : (st.name + "님 사진"),
      desc: "사진첩 · 맥시메이트 공개",
      sheetClass: "sheet-p120-photo",
      body: '<div class="p120-view" id="p120-view"></div>',
      onMount: function (el, close) {
        var box = el.querySelector("#p120-view");
        function draw() {
          var cur = (albumOf(st.key).items || []).filter(function (x) { return x.id === pid; })[0];
          if (!cur) { try { close(); } catch (e) { } return; }
          var cnt = likeCount(cur.likes), on = likedBy(cur.likes, st.actor);
          var main = albumOf(st.key).main === cur.id;
          box.innerHTML =
            '<div class="p120-view-img" style="background-image:url(&quot;' + esc(cur.src) + '&quot;)" role="img" aria-label="' + esc(cur.cap || "사진") + '"></div>' +
            '<div class="p120-view-row">' +
            (main ? '<span class="p120-badge">대표 사진</span>' : "") +
            (self
              ? '<span class="p120-rlk is-static" aria-label="좋아요 ' + cnt + '개"><i aria-hidden="true">♥</i><b>' + cnt + "</b></span>"
              : '<button class="p120-rlk" type="button" data-p120-like="ph:' + esc(cur.id) + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="사진 좋아요 ' + cnt + '개' + (on ? " — 다시 누르면 취소" : "") + '"><i aria-hidden="true">♥</i><b>' + cnt + "</b></button>") +
            "</div>" +
            (cur.cap ? '<p class="p120-view-cap">' + esc(cur.cap) + "</p>" : '<p class="p120-view-cap is-empty">한 줄 캡션이 없어요</p>') +
            (self
              ? '<div class="p120-view-acts">' +
              (main ? "" : '<button class="p120-act" type="button" data-p120-vmain="' + esc(cur.id) + '">대표 사진으로</button>') +
              '<button class="p120-act" type="button" data-p120-vcap="' + esc(cur.id) + '">캡션 수정</button>' +
              '<button class="p120-act is-danger" type="button" data-p120-vdel="' + esc(cur.id) + '">삭제</button>' +
              "</div>" +
              '<div class="p120-capform" id="p120-capform" hidden><input class="p120-input" id="p120-capinput" type="text" maxlength="24" placeholder="한 줄 캡션 (24자)" value="' + esc(cur.cap || "") + '"><button class="p120-save" type="button" data-p120-capsave="' + esc(cur.id) + '">저장</button></div>'
              : "") +
            photoCommentsHTML(cur.id, st) +
            '<div class="p120-fine">사진은 내 프로필 · 맥시메이트에게만 보여요 · 지역방·공개 랭킹에는 표시되지 않아요</div>';
        }
        VIEW_DRAW = draw;
        draw();
        box.addEventListener("click", function (ev) {
          var t = ev.target && ev.target.closest ? ev.target.closest("button") : null;
          if (!t) return;
          var d = t.dataset || {};
          if (d.p120Like) { handleLike(d.p120Like); draw(); return; }
          if (d.p120Vmain) {
            var a = albumOf(st.key); a.main = d.p120Vmain; writeAlbum(st.key, a);
            apiCall("photoMain", [d.p120Vmain]);
            toast("대표 사진을 바꿨어요", "ok"); draw(); render(); return;
          }
          if (d.p120Vcap) { var f = box.querySelector("#p120-capform"); if (f) { f.hidden = !f.hidden; var i = box.querySelector("#p120-capinput"); if (i && !f.hidden) { try { i.focus(); } catch (e) { } } } return; }
          if (d.p120Capsave) {
            var inp = box.querySelector("#p120-capinput");
            var a2 = albumOf(st.key);
            a2.items = a2.items.map(function (x) { return x.id === d.p120Capsave ? Object.assign({}, x, { cap: clampStr(inp && inp.value, 24) }) : x; });
            writeAlbum(st.key, a2);
            apiCall("photoCaption", [d.p120Capsave, clampStr(inp && inp.value, 24)]);
            toast("캡션을 저장했어요", "ok"); draw(); render(); return;
          }
          if (d.p120Vdel) {
            var a3 = albumOf(st.key);
            a3.items = a3.items.filter(function (x) { return x.id !== d.p120Vdel; });
            if (a3.main === d.p120Vdel) a3.main = a3.items[0] ? a3.items[0].id : "";
            writeAlbum(st.key, a3);
            apiCall("photoDelete", [d.p120Vdel]);
            toast("사진을 삭제했어요"); S.force += 1; invalidate(); render();
            try { close(); } catch (e) { }
            return;
          }
        });
      }
    });
  }

  function allPhotosSheet() {
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var p115 = host.querySelector("#p115"); if (!p115) return;
    var st = readProfile(p115);
    if (!window.__rider || typeof window.__rider.openSheet !== "function") return;
    window.__rider.openSheet({
      title: "사진첩 전체",
      desc: "총 " + (st.album.items || []).length + "장 · 맥시메이트 공개",
      sheetClass: "sheet-p120-all",
      body: '<div class="p120-allg" id="p120-allg"></div>',
      onMount: function (el) {
        var box = el.querySelector("#p120-allg");
        function draw() {
          var a = albumOf(st.key);
          box.innerHTML = (a.items || []).map(function (it) { return photoTileHTML(it, { album: a, actor: st.actor, isMe: st.isMe }, st.key, st.isMe); }).join("");
        }
        draw();
        box.addEventListener("click", function (ev) {
          var t = ev.target && ev.target.closest ? ev.target.closest("button") : null;
          if (!t) return;
          if (t.dataset.p120Like) { handleLike(t.dataset.p120Like); draw(); render(); return; }
          if (t.dataset.p120Open) { photoViewer(t.dataset.p120Open); return; }
        });
      }
    });
  }

   
  function saveMine() {
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var p115 = host.querySelector("#p115"); if (!p115) return;
    var st = readProfile(p115);
    if (st.isMe) return;                        
    if (st.mate !== "mate") { toast("맥시메이트가 되면 한마디를 남길 수 있어요", "err"); return; }
    var inp = $("#p120-input", host);
    var v = clampStr(inp && inp.value, 40);
    if (!v) { toast("한 줄을 입력해 주세요", "err"); try { inp && inp.focus(); } catch (e) { } return; }
    var obj = logOf(st.key);
    var had = !!obj[st.actor];
    obj[st.actor] = { text: v, at: Date.now(), name: myName() || "나", likes: (obj[st.actor] && obj[st.actor].likes) || {} };
    writeLog(st.key, obj);                      
    apiCall("logUpsert", [st.key, v]);          
    sfx("tick");
    toast(had ? "한마디를 수정했어요 — 계정당 한 줄, 덮어쓰기" : "한마디를 남겼어요", "ok");
    S.force += 1; invalidate(); render();
  }

  function delMine() {
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var p115 = host.querySelector("#p115"); if (!p115) return;
    var st = readProfile(p115);
    var obj = logOf(st.key);
    if (!obj[st.actor]) return;
    delete obj[st.actor];
    writeLog(st.key, obj);
    apiCall("logDelete", [st.key]);
    toast("내 한마디를 삭제했어요");
    S.force += 1; invalidate(); render();
  }

  var DEL_ARM = {};    
  function delRow(author) {
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var p115 = host.querySelector("#p115"); if (!p115) return;
    var st = readProfile(p115);
    if (!st.isMe) return;
    var now = Date.now();
    if (!DEL_ARM[author] || now - DEL_ARM[author] > 3000) {
      DEL_ARM[author] = now;
      $$('#p120-gb [data-p120-del-row]').forEach(function (b) {
        if (b.getAttribute("data-p120-del-row") === author) { b.textContent = "한 번 더"; b.classList.add("is-armed"); }
      });
      toast("한 번 더 누르면 삭제돼요", "");
      setTimeout(function () { S.force += 1; invalidate(); render(); }, 3200);
      return;
    }
    delete DEL_ARM[author];
    var obj = logOf(st.key);
    delete obj[author];
    writeLog(st.key, obj);
    apiCall("logOwnerDelete", [st.key, author]);
    toast("한마디를 삭제했어요");
    S.force += 1; invalidate(); render();
  }

   
  function handleLike(spec) {
    var host = document.getElementById("econ-profile-host"); if (!host) return { ok: false };
    var p115 = host.querySelector("#p115"); if (!p115) return { ok: false };
    var st = readProfile(p115);
    var parts = String(spec || "").split(":");
    var kind = parts[0], id = parts.slice(1).join(":");
    if (st.mode === "delivery" && kind !== "log") return { ok: false };   
    var res = null;
    if (kind === "ph") {
      if (st.isMe || st.key === st.actor) { toast("내 사진에는 좋아요를 누를 수 없어요", ""); return { ok: false }; }
      var a = albumOf(st.key);
      var hit = (a.items || []).filter(function (x) { return x.id === id; })[0];
      if (!hit) return { ok: false };
      var r = toggleIn(hit.likes, st.actor);
      a.items = a.items.map(function (x) { return x.id === id ? Object.assign({}, x, { likes: r.map }) : x; });
      writeAlbum(st.key, a);
      res = r.on; if (r.on) sfx("tick");
      apiCall("photoLike", [id, r.on]);
    } else if (kind === "log") {
      var obj = logOf(st.key);
      var e = obj[id];
      if (!e) return { ok: false };
      if (id === st.actor) { toast("내 한마디에는 좋아요를 누를 수 없어요", ""); return { ok: false }; }
      var r2 = toggleIn(e.likes, st.actor);
      obj[id] = Object.assign({}, e, { likes: r2.map });
      writeLog(st.key, obj);
      res = r2.on; if (r2.on) sfx("tick");
      apiCall("logLike", [st.key, id, r2.on]);
    }
    S.force += 1; invalidate(); render();
    return { ok: true, on: res };
  }

  function profileLike() {
    var host = document.getElementById("econ-profile-host"); if (!host) return { ok: false };
    var p115 = host.querySelector("#p115"); if (!p115) return { ok: false };
    var st = readProfile(p115);
    if (st.mode === "delivery") return { ok: false };
    if (st.isMe || st.selfActor) { toast("내 프로필에는 좋아요를 누를 수 없어요", ""); return { ok: false }; }
    var pl = plikesOf(st.key);
    var r = toggleIn(pl, st.actor);
    writePlikes(st.key, r.map);
    if (r.on) sfx("tick");
    S.force += 1; invalidate(); render();
    apiCall("profileLike", [st.key, r.on]);
    return { ok: true, on: r.on, n: r.n };
  }

   
  function requestMate() {
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var req = $("#cy-friend-req", host);
    try { if (req) { req.click(); toast("맥시메이트 신청을 보냈어요 — 수락되면 사진첩과 한마디가 열려요", "ok"); return; } } catch (e) { }
    try {
      var p115 = host.querySelector("#p115"); var nm = p115 ? txt(p115.querySelector(".p115-name")) : "";
      if (nm && window.__rider && typeof window.__rider.requestFriend === "function") window.__rider.requestFriend(nm);
    } catch (e) { }
    toast("맥시메이트 신청을 보냈어요", "ok");
  }

   
  document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-p120-plike],[data-p120-like],[data-p120-open],[data-p120-add],[data-p120-all],[data-p120-mate-cta],[data-p120-save],[data-p120-del-mine],[data-p120-del-row],[data-p120-visit],[data-p120-swim],[data-p120-cmt-send],[data-p120-cmt-del],[data-p120-cmt-rep]") : null;
    if (!t) return;
    if (t.disabled) return;
    var d = t.dataset || {};
    try {
      if (d.p120Plike !== undefined) { ev.preventDefault(); ev.stopPropagation(); profileLike(); return; }
      if (d.p120Like) { ev.preventDefault(); ev.stopPropagation(); handleLike(d.p120Like); return; }
      if (d.p120Open) { ev.preventDefault(); ev.stopPropagation(); photoViewer(d.p120Open); return; }
      if (d.p120All !== undefined) { ev.preventDefault(); ev.stopPropagation(); allPhotosSheet(); return; }
      if (d.p120Add !== undefined) { ev.preventDefault(); ev.stopPropagation(); addPhotoFlow(); return; }
      if (t.hasAttribute("data-p120-mate-cta")) { ev.preventDefault(); ev.stopPropagation(); requestMate(); return; }
      if (d.p120Save !== undefined) { ev.preventDefault(); ev.stopPropagation(); saveMine(); return; }
      if (d.p120DelMine !== undefined) { ev.preventDefault(); ev.stopPropagation(); delMine(); return; }
      if (d.p120DelRow) { ev.preventDefault(); ev.stopPropagation(); delRow(d.p120DelRow); return; }
      if (d.p120Visit !== undefined) { ev.preventDefault(); ev.stopPropagation(); goVisit(d.p120Visit, t.getAttribute("data-p120-vname") || ""); return; }
      if (t.hasAttribute("data-p120-swim")) { ev.preventDefault(); ev.stopPropagation(); openSwimSheet(); return; }
      if (t.hasAttribute("data-p120-cmt-send")) { ev.preventDefault(); ev.stopPropagation(); photoCommentAdd(t.getAttribute("data-p120-cmt-photo") || currentViewPhoto()); return; }
      if (d.p120CmtDel) { ev.preventDefault(); ev.stopPropagation(); photoCommentDelete(d.p120CmtDel, t.getAttribute("data-p120-cmt-photo") || ""); return; }
      if (d.p120CmtRep) { ev.preventDefault(); ev.stopPropagation(); photoCommentReport(d.p120CmtRep, t.getAttribute("data-p120-cmt-photo") || ""); return; }
    } catch (e) { }
  }, true);

  function addPhotoFlow() {
    var old = document.getElementById("p120-file");
    if (old) { try { old.remove(); } catch (e) { } }
    var inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*"; inp.id = "p120-file";
    inp.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;";
    document.body.appendChild(inp);
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0];
      try { inp.remove(); } catch (e) { }
      if (f) addPhotoFile(f);
    });
    inp.click();
  }

   
  document.addEventListener("keydown", function (ev) {
    try {
      if (ev.key !== "Enter") return;
      var t = ev.target;
      if (t && t.id === "p120-input") { ev.preventDefault(); saveMine(); }
      if (t && t.id === "p120-capinput") { ev.preventDefault(); var b = t.parentNode && t.parentNode.querySelector("[data-p120-capsave]"); if (b) b.click(); }
      if (t && t.id === "p120-cmt-input") { ev.preventDefault(); var sb = t.parentNode && t.parentNode.querySelector("[data-p120-cmt-send]"); if (sb) sb.click(); }
    } catch (e) { }
  }, true);

   
  var _t = 0;
  function schedule() {
    if (_t) return;
    _t = setTimeout(function () { _t = 0; try { render(); } catch (e) { } }, 80);
  }
  function watchMode() {
    try {
      var de = document.documentElement;
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (muts[i].attributeName === "data-rider-mode" || muts[i].attributeName === "data-dual-mode") {
            S.force += 1; invalidate(); schedule(); return;
          }
        }
      });
      mo.observe(de, { attributes: true, attributeFilter: ["data-rider-mode", "data-dual-mode"] });
    } catch (e) { }
  }
  try {
    var mo2 = new MutationObserver(function () { schedule(); });
    mo2.observe(document.body, { childList: true, subtree: true });
  } catch (e) { }
  setInterval(function () {
    try {
      if (document.getElementById("econ-profile-host")) render();
    } catch (e) { }
    try { if (S.mode !== modeNow()) { S.mode = modeNow(); S.force += 1; invalidate(); } } catch (e) { }
  }, 1000);   /* v4.3.124: 420ms → 1000ms */
  watchMode();

   
  function resetDemo() {
    try {
      [LSKEY.album, LSKEY.log, LSKEY.visits, LSKEY.plikes, LSKEY.cmts, LSKEY.cmtRep, LSKEY.mates, LSKEY.swim].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { } delete MEM[k]; });
      NAMES = {};
    } catch (e) { }
    S.force += 1; bump(); invalidate(); render();
  }

  function seedDemo(opts) {
    opts = opts || {};
     
    var key = (opts.key && opts.key !== "me") ? String(opts.key) : (myUid() ? "u:" + myUid() : "me");
    if (opts.photos != null) {
      var n = Math.max(0, Math.min(PHOTO_MAX, Number(opts.photos) || 0));
      var caps = opts.captions || ["아침 한강", "점심 골목", "저녁 라이딩", "주말 투어", "단골 카페", "야간 순찰", "비 오는 날", "새벽 출발", "동네 한 바퀴"];
      var items = [];
      for (var i = 0; i < n; i++) {
        items.push({ id: "seed" + i, src: demoPhoto(i + 3), cap: caps[i] || "", at: Date.now() - (i + 1) * 3600 * 1000, likes: {} });
      }
      var likesMap = {};
      var likers = opts.likers || ["u_min", "u_ji", "u_hyun", "u_other2"];
      items.forEach(function (it, ix) { likers.slice(0, (ix * 2 + 1) % (likers.length + 1)).forEach(function (u) { it.likes[u] = 1; }); });
      writeAlbum(key, { main: items[0] ? items[0].id : "", items: items });
    }
    if (opts.visits) {
      var v = visitsOf(key);
      v.today = +opts.visits.today || 0;
      v.total = +opts.visits.total || 0;
      v.day = kstDay();
      v.seen = opts.visits.seen || {};
      writeVisits(key, v);
    }
    if (opts.profileLikes != null) {
      var pl = {};
      var pls = opts.profileLikers || ["u_min", "u_ji", "u_hyun", "u_seo", "u_tae", "u_other2", "u_other3"];
      for (var i2 = 0; i2 < Math.min(pls.length, Number(opts.profileLikes) || 0); i2++) pl[pls[i2]] = 1;
      writePlikes(key, pl);
    }
    if (opts.log) {
      var obj = {};
      opts.log.forEach(function (e) { obj[e.author] = { text: e.text, at: Date.now() - (e.agoMin || 60) * 60000, name: e.name || "라이더", likes: e.likes || {} }; });
      writeLog(key, obj);
    }
    if (opts.comments) {
      var cAll = load(LSKEY.cmts, {});
      for (var pidc in opts.comments) {
        cAll[pidc] = (opts.comments[pidc] || []).map(function (c, ix) {
          return { id: c.id || ("pcseed_" + ix), author: c.author || ("u_c" + ix), name: c.name || "라이더", text: c.text || "", at: Date.now() - (c.agoMin == null ? 10 : c.agoMin) * 60000, hidden: c.hidden ? 1 : 0 };
        });
      }
      save(LSKEY.cmts, cAll);
    }
    if (opts.mates) {
      var mkeys = {}, mk = (myUid() ? "u:" + myUid() : "me");
      for (var kk in opts.mates) mkeys[kk === "me" ? mk : kk] = opts.mates[kk];
      save(LSKEY.mates, mkeys);
    }
    if (opts.swim) { save(LSKEY.swim, opts.swim); }
    S.force += 1; bump(); invalidate(); render();
  }

   
  /* 선택형 서버 어댑터 — 미니홈피 모듈의 useApi(makeApi({base, token})) 한 줄로 켠다.
   *  기본값은 꺼짐(로컬 데모 저장). 켜면 아래 쓰기 동작이 Worker v1.0.35 라우트로도 전송된다. */
  function makeApi(opts) {
    opts = opts || {};
    var base = String(opts.base || "").replace(/\/+$/, "");
    function enc(v) { return encodeURIComponent(String(v == null ? "" : v)); }
    function hdr() { var h = { "Content-Type": "application/json" }; try { var tk = typeof opts.token === "function" ? opts.token() : opts.token; if (tk) h.Authorization = "Bearer " + tk; } catch (e) { } return h; }
    function req(method, path, body) { try { fetch(base + path, { method: method, headers: hdr(), body: body === undefined ? undefined : JSON.stringify(body) }).catch(function () { }); } catch (e) { } }
    function uidOf(key) { var k = String(key || ""); return k.indexOf("u:") === 0 ? k.slice(2) : ""; }
    return {
      visit: function (key) { var u = uidOf(key); if (u) req("POST", "/api/profile/" + enc(u) + "/visit"); },
      photoAdd: function (o) { if (o && o.src) req("POST", "/api/profile/photos", { b64: o.src, cap: o.cap || "" }); },
      photoMain: function (id) { req("POST", "/api/profile/photos/" + enc(id) + "/main"); },
      photoCaption: function (id, cap) { req("PATCH", "/api/profile/photos/" + enc(id), { cap: cap }); },
      photoDelete: function (id) { req("DELETE", "/api/profile/photos/" + enc(id)); },
      photoLike: function (id) { req("POST", "/api/profile/photo/" + enc(id) + "/like"); },
      logUpsert: function (key, text) { var u = uidOf(key); if (u) req("POST", "/api/profile/" + enc(u) + "/guestbook", { text: text }); },
      logDelete: function (key) { var u = uidOf(key); if (u) req("DELETE", "/api/profile/" + enc(u) + "/guestbook/mine"); },
      logOwnerDelete: function (key, author) { var u = uidOf(key); if (u) req("DELETE", "/api/profile/" + enc(u) + "/guestbook/" + enc(author)); },
      logLike: function (key, author) { var u = uidOf(key); if (u) req("POST", "/api/profile/" + enc(u) + "/guestbook/" + enc(author) + "/like"); },
      profileLike: function (key) { var u = uidOf(key); if (u) req("POST", "/api/profile/" + enc(u) + "/like"); },
      commentAdd: function (pid, text) { if (pid) req("POST", "/api/profile/photo/" + enc(pid) + "/comments", { text: text }); },
      commentDelete: function (cid) { if (cid) req("DELETE", "/api/profile/photo/comments/" + enc(cid)); },
      commentReport: function (cid) { if (cid) req("POST", "/api/profile/photo/comments/" + enc(cid) + "/report", {}); },
      swimSetting: function (allow) { req("POST", "/api/profile/swim/setting", { allow: !!allow }); }
    };
  }

   
  window.__MXM120__ = {
    version: VERSION,
    mode: modeNow,
    isDelivery: isDelivery,
    keys: LSKEY,
    limits: { photoMax: PHOTO_MAX, photoBytes: PHOTO_BYTES, photoDim: PHOTO_DIM, gridShow: GRID_SHOW },
    render: function () { S.force += 1; invalidate(); render(); return true; },
    data: function () {
      return {
        album: load(LSKEY.album, {}), log: load(LSKEY.log, {}),
        visits: load(LSKEY.visits, {}), plikes: load(LSKEY.plikes, {})
      };
    },
    profile: function () {
      var host = document.getElementById("econ-profile-host"); if (!host) return null;
      var p115 = host.querySelector("#p115"); if (!p115) return null;
      var st = readProfile(p115);
      return { key: st.key, name: st.name, isMe: st.isMe, mode: st.mode, mate: st.mate, actor: st.actor, visits: st.visits };
    },
    comments: function (pid) { return cmtsOf(pid); },
    redrawViewer: redrawViewer,
    addComment: photoCommentAdd,
    deleteComment: photoCommentDelete,
    reportComment: photoCommentReport,
    photoViewer: photoViewer,
    matesOf: function () { var st = curProfileState(); return st ? matesOf(st) : []; },
    openSwim: openSwimSheet,
    goVisit: goVisit,
    swimAllow: swimAllow,
    setSwimAllow: setSwimAllow,
    makeApi: makeApi,
    as: function (id, name) { ACT_AS = String(id || ""); ACT_NAME = String(name || ""); if (ACT_AS && ACT_NAME) NAMES[ACT_AS] = ACT_NAME; S.force += 1; invalidate(); render(); return actorId(); },
    seedDemo: seedDemo,
    resetDemo: resetDemo,
    useApi: useApi,
    addPhotoFile: addPhotoFile,
    demoPhoto: demoPhoto,
    like: handleLike,
    profileLike: profileLike,
    saveMine: saveMine,
    delMine: delMine,
    bumpVisit: function (key) { return bumpVisit(key, false); } /* self guard inside bumpVisit */
  };

   
  function boot() {
    hookOpen();
    try { render(); } catch (e) { }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
