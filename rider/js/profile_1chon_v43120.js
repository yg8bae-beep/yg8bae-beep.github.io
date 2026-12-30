/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.120 — 🏠 맥시메이트 프로필 팩 (드롭인 · 원본 무수정)
 *
 *  이 파일이 하는 일 (index.html 에 CSS 1줄 + module 1줄만 추가)
 *    ①  TODAY / TOTAL 방문자 배지   — 프로필 최상단 골드 배지 (일반 라이더 모드 전용)
 *    ②  사진첩                       — 내 사진으로 꾸미기 · 대표 사진 · 한 줄 캡션 · 삭제
 *                                       맥시메이트(수락 완료)에게만 공개, 비맥시메이트는 🔒 잠금 카드
 *    ③  메이트 한마디 / 한 줄 방명록 — 계정당 딱 1줄(UNIQUE) · isMe 입력창 완전 숨김
 *                                       일반 모드 = "메이트 한마디" · 배달 모드 = "한 줄 방명록"
 *    ④  ♥ 좋아요                     — 사진 · 프로필 · 한마디 1탭 토글 (계정당 1개, 재탭 취소)
 *    ⑤  모드 게이트                  — 일반 라이더: 전부 ON / 배달 라이더: 한 줄 방명록만 ON
 *
 *  ★ 저장소: 이 드롭인은 로컬 시안이라 localStorage(데모)만 쓴다.
 *    실제 서비스는 WORKER_SPEC.md 의 API(GET/POST /api/profile/*) 로 그대로 치환된다.
 *    → window.__MXM120__.useApi(adapter) 로 API 어댑터를 끼우면 저장 경로만 서버로 바뀐다.
 *
 *  ★ 원본 DOM 규칙
 *    #p115(미니멀 프로필) · #p115.p118(멤버십 카드)를 건드리지 않고 **덧붙이기만** 한다.
 *    원본 #cy-panel-gb(한줄 방명록)는 CSS 로 숨기고 이 파일의 #p120-gb 로 대체한다.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var VERSION = "4.3.120";
  if (window.__MXM120__) return;

  /* ─────────────────────────── 0) 유틸 ─────────────────────────── */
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

  /* ─────────────────────────── 1) 모드 (일반 / 배달) ───────────────────────────
   * 앱의 applyModeVisibility 가 세우는 documentElement.dataset.riderMode 가 원본 값.
   * DualMode77 이 있으면 보조로 본다(부팅 초기 dataset 이 늦게 붙는 경우). */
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

  /* ─────────────────────────── 2) 신원 ─────────────────────────── */
  var ACT_AS = "";                  /* 데모·검증 전용: 다른 계정으로 행동 흉내 */
  var LAST = { key: "", uid: "", name: "", isMe: false, readOnly: false, at: 0 };
  function myUid() {
    try { var S = window.__rider && window.__rider.state; return String((S && S.profile && S.profile.id) || "") || ""; } catch (e) { return ""; }
  }
  function myName() {
    try { var S = window.__rider && window.__rider.state; return String((S && S.profile && S.profile.name) || "") || ""; } catch (e) { return ""; }
  }
  function actorId() { return ACT_AS || myUid() || "me"; }
  function keyOfProfile(p) { return p.uid || (p.isMe ? "me" : "n:" + p.name); }

  /* ─────────────────────────── 3) 저장소 (데모 = localStorage · 실제 = API) ─────────────────────────── */
  var LSKEY = {
    album: "rider_120_album_v1",     /* { <profileKey>: { main, items:[{id,src,cap,at,likes{}}] } } */
    log: "rider_120_matelog_v1",     /* { <profileKey>: { <authorId>: {text, at, name, likes{}} } } */
    visits: "rider_120_visits_v1",   /* { <profileKey>: { day, today, total, seen:{<visitorId>: day} } } */
    plikes: "rider_120_plikes_v1"    /* { <profileKey>: { <actorId>: 1 } } */
  };
  var MEM = {};                      /* 저장 실패(쿼터) 시 메모리 폴백 */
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
    if (v.day !== day) { v.day = day; v.today = 0; }          /* KST 자정 리셋 */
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

  function likeCount(map) { try { return map ? Object.keys(map).length : 0; } catch (e) { return 0; } }
  function likedBy(map, id) { try { return !!(map && map[id]); } catch (e) { return false; } }
  function toggleIn(map, id) {
    var m = {};
    try { for (var k in (map || {})) m[k] = map[k]; } catch (e) { }
    var on = !!m[id];
    if (on) delete m[id]; else m[id] = 1;
    return { map: m, on: !on, n: likeCount(m) };
  }

  /* 방문 1회 집계 — 같은 계정은 KST 하루 1회만 · 본인 방문 제외 */
  function bumpVisit(key, isMe) {
    if (!key || isMe) return visitsOf(key);
    var v = visitsOf(key);
    var me = actorId();
    if (v.seen[me] === v.day) return v;
    v.seen[me] = v.day;
    v.today = (+v.today || 0) + 1;
    v.total = (+v.total || 0) + 1;
    var keys = Object.keys(v.seen);
    if (keys.length > 400) { /* 오래된 방문자 기록 정리 */ v.seen = {}; v.seen[me] = v.day; }
    writeVisits(key, v);
    apiCall("visit", [key]);            /* 서버 모드: POST /api/profile/:uid/visit (같은 날 멱등) */
    return v;
  }

  /* ─────────────────────────── 4) API 어댑터(실서비스 치환 지점) ───────────────────────────
   *  WORKER_SPEC.md 의 엔드포인트와 1:1. 어댑터를 넣지 않으면 위 localStorage 데모로 동작한다. */
  var API = null;
  function useApi(adapter) { API = adapter || null; }
  function apiCall(name, args) {
    if (!API || typeof API[name] !== "function") return null;
    try { return API[name].apply(API, args || []); } catch (e) { return null; }
  }

  /* ─────────────────────────── 5) 사진 (리사이즈 · WebP · 100KB 상한) ─────────────────────────── */
  var PHOTO_MAX = 9;          /* 계정당 사진 수 상한 (STORAGE_PLAN.md 계산 근거) */
  var PHOTO_BYTES = 100 * 1024;
  var PHOTO_DIM = 720;
  var GRID_SHOW = 6;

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
    if (!/^data:image\/webp/.test(out)) out = c.toDataURL("image/jpeg", q);   /* WebP 없는 WebView 폴백 */
    return { src: out, bytes: bytesOfDataUrl(out), w: cw, h: ch };
  }

  /* 파일 → 720px · 100KB 이하 WebP (품질 0.72 → 0.4, 그래도 크면 560 → 440px) */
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

  /* 데모 사진 — 실제 사용자 데이터 없이 그리는 풍경(테스트·시안 전용) */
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

  /* ─────────────────────────── 6) 상태 계산 ─────────────────────────── */
  var S = { ver: 0, mode: "", force: 0 };
  function bump() { S.ver += 1; }

  function mateState(p115) {
    /* #p115 액션(원본 #cy-actions/#cy-friend-box 를 그대로 반영) → 신뢰 가능한 단일 신호 */
    if (!p115) return "none";
    if (p115.getAttribute("data-p115-isme") === "1") return "me";
    var callBtn = p115.querySelector('[data-p115-act="call"], [data-p115-act="invite"]');
    if (callBtn) return "mate";
    var fr = p115.querySelector('[data-p115-act="friend"]');
    if (fr) return fr.disabled ? "pending" : "none";
    /* 폴백 — 친구 목록(수락 완료) */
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
    var key = uid ? "u:" + uid : (isMe ? (myUid() ? "u:" + myUid() : "me") : "n:" + name);
    var mode = modeNow();
    var readOnly = !!p115.querySelector("#cy-readonly-note") || !!(LAST && LAST.readOnly);
    var mate = mateState(p115);
    var visits = visitsOf(key);
    if (!isMe) visits = bumpVisit(key, false);
    var pl = plikesOf(key);
    var actor = actorId();
    return {
      key: key, uid: uid, name: name, isMe: isMe, mode: mode, mate: mate, readOnly: readOnly,
      actor: actor, selfActor: (isMe && (actor === (uid || "me") || actor === myUid() || actor === "me")),
      visits: { today: +visits.today || 0, total: +visits.total || 0 },
      album: albumOf(key),
      log: logOf(key),
      plikes: pl, plikeOn: likedBy(pl, actor), plikeN: likeCount(pl),
      ver: S.ver
    };
  }

  /* ─────────────────────────── 7) 렌더 — ① TODAY/TOTAL + ♥ 프로필 ─────────────────────────── */
  function renderTop(p115, st) {
    var el = $("#p120-top", p115);
    if (st.mode === "delivery") { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement("div"); el.id = "p120-top"; el.className = "p120-top";
      p115.insertBefore(el, p115.firstChild);
    }
    var self = st.selfActor || st.isMe;
    var sig = [st.visits.today, st.visits.total, st.plikeN, st.plikeOn, self, st.name].join("|");
    if (el.getAttribute("data-sig") === sig) return;
    el.setAttribute("data-sig", sig);
    var likeHtml = self
      ? '<span class="p120-plike is-self" aria-label="프로필 좋아요 ' + fmtInt(st.plikeN) + '개"><i aria-hidden="true">♥</i><b>' + fmtInt(st.plikeN) + "</b></span>"
      : '<button class="p120-plike" type="button" data-p120-plike aria-pressed="' + (st.plikeOn ? "true" : "false") + '" aria-label="프로필 좋아요 ' + fmtInt(st.plikeN) + '개' + (st.plikeOn ? " — 다시 누르면 취소" : "") + '"><i aria-hidden="true">♥</i><b>' + fmtInt(st.plikeN) + "</b></button>";
    el.innerHTML =
      '<span class="p120-visits" role="group" aria-label="프로필 방문자 — 오늘 ' + fmtInt(st.visits.today) + '명, 전체 ' + fmtInt(st.visits.total) + '명">' +
      '<span class="p120-v"><small>TODAY</small><b>' + fmtInt(st.visits.today) + "</b></span>" +
      '<i class="p120-dot" aria-hidden="true">·</i>' +
      '<span class="p120-v"><small>TOTAL</small><b>' + fmtInt(st.visits.total) + "</b></span>" +
      "</span>" + likeHtml;
  }

  /* ─────────────────────────── 8) 렌더 — ② 사진첩 ─────────────────────────── */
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

  /* ─────────────────────────── 9) 렌더 — ③ 메이트 한마디 / 한 줄 방명록 ─────────────────────────── */
  function renderLog(p115, st) {
    var el = $("#p120-gb", p115);
    var delivery = (st.mode === "delivery");
    var locked = (!st.isMe && st.mate !== "mate");
    /* 비맥시메이트 = 사진첩 자리의 잠금 카드 한 장으로 안내(중복 카드 금지) · 배달 모드는 잠금 카드 비노출 */
    if (locked) { if (el) el.remove(); return; }
    var album = $("#p120-album", p115);
    var show = $(".p115-show", p115);
    if (!el) {
      el = document.createElement("section"); el.id = "p120-gb"; el.className = "p120-gb";
      el.setAttribute("aria-label", delivery ? "한 줄 방명록" : "메이트 한마디");
      if (album && album.parentNode === p115) p115.insertBefore(el, album.nextSibling);
      else if (show && show.parentNode === p115) p115.insertBefore(el, show.nextSibling);
      else p115.appendChild(el);
    }
    var title = delivery ? "한 줄 방명록" : "메이트 한마디";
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
      return '<div class="p120-row' + (self ? " is-mine" : "") + (del ? " has-del" : "") + '">' +
        '<b class="p120-nm">' + esc(e.name || "라이더") + (self ? ' <em>나</em>' : "") + "</b>" +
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
          '<button class="p120-save" type="button" data-p120-save aria-label="한마디 수정 — 덮어쓰기">수정</button>' +
          '<button class="p120-cancel" type="button" data-p120-del-mine aria-label="내 한마디 삭제">삭제</button>' +
          "</div></div>";
      } else {
        form = '<div class="p120-form" role="group" aria-label="한마디 등록">' +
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
      (rows ? '<div class="p120-rows">' + rows + "</div>" : '<div class="p120-empty">' + (st.isMe ? "아직 남긴 한마디가 없어요 — 맥시메이트가 한 줄씩 남길 수 있어요" : "첫 한마디를 남겨 보세요") + "</div>") +
      form;
  }

  /* ─────────────────────────── 10) 조립 ─────────────────────────── */
  function invalidate() {
    $$("#p120-top, #p120-album, #p120-gb").forEach(function (n) { n.removeAttribute("data-sig"); });
  }

  function render() {
    hookOpen();
    var host = document.getElementById("econ-profile-host");
    if (!host) return;
    var p115 = host.querySelector("#p115");
    if (!p115) return;
    var st;
    try { st = readProfile(p115); } catch (e) { return; }
    p115.setAttribute("data-p120-mode", st.mode);
    p115.setAttribute("data-p120-mate-state", st.isMe ? "me" : st.mate);
    try { renderTop(p115, st); } catch (e) { }
    try { renderAlbum(p115, st); } catch (e) { }
    try { renderLog(p115, st); } catch (e) { }
  }

  /* ─────────────────────────── 11) 프로필 열기 후킹 (uid 확보) ─────────────────────────── */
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

  /* ─────────────────────────── 12) 동작 — 사진 ─────────────────────────── */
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
      apiCall("photoAdd", [{ src: r.src, bytes: r.bytes, w: r.w, h: r.h, key: st.key }]);  /* POST /api/profile/photos */
      sfx("tick");
      toast("사진을 올렸어요 — 사진첩은 맥시메이트에게만 보여요", "ok");
      render();
    }).catch(function (err) {
      var m = String(err && err.message || err);
      toast(m === "photo_too_large" ? "사진이 너무 커요 — 720px·100KB 이하로 줄여 주세요" : "사진을 읽지 못했어요", "err");
    });
  }

  function photoViewer(pid) {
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
            '<div class="p120-fine">사진은 내 프로필 · 맥시메이트에게만 보여요 · 지역방·공개 랭킹에는 표시되지 않아요</div>';
        }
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

  /* ─────────────────────────── 13) 동작 — 한마디 ─────────────────────────── */
  function saveMine() {
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var p115 = host.querySelector("#p115"); if (!p115) return;
    var st = readProfile(p115);
    if (st.isMe) return;                       /* 내 프로필 = 입력창 자체가 없음 */
    if (st.mate !== "mate") { toast("맥시메이트가 되면 한마디를 남길 수 있어요", "err"); return; }
    var inp = $("#p120-input", host);
    var v = clampStr(inp && inp.value, 40);
    if (!v) { toast("한 줄을 입력해 주세요", "err"); try { inp && inp.focus(); } catch (e) { } return; }
    var obj = logOf(st.key);
    var had = !!obj[st.actor];
    obj[st.actor] = { text: v, at: Date.now(), name: myName() || "나", likes: (obj[st.actor] && obj[st.actor].likes) || {} };
    writeLog(st.key, obj);                     /* 계정당 1줄 — 덮어쓰기 */
    apiCall("logUpsert", [st.key, v]);         /* POST /api/profile/:uid/guestbook (UNIQUE upsert) */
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

  var DEL_ARM = {};   /* 소유자 삭제 2단계 확인(3초) */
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

  /* ─────────────────────────── 14) 동작 — 좋아요 ─────────────────────────── */
  function handleLike(spec) {
    var host = document.getElementById("econ-profile-host"); if (!host) return { ok: false };
    var p115 = host.querySelector("#p115"); if (!p115) return { ok: false };
    var st = readProfile(p115);
    var parts = String(spec || "").split(":");
    var kind = parts[0], id = parts.slice(1).join(":");
    if (st.mode === "delivery" && kind !== "log") return { ok: false };  /* 배달 모드 ♥ 비노출 */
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

  /* ─────────────────────────── 15) 동작 — 맥시메이트 맺기 ─────────────────────────── */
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

  /* ─────────────────────────── 16) 클릭 위임 ─────────────────────────── */
  document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-p120-plike],[data-p120-like],[data-p120-open],[data-p120-add],[data-p120-all],[data-p120-mate-cta],[data-p120-save],[data-p120-del-mine],[data-p120-del-row]") : null;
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

  /* Enter 로 한마디 등록 */
  document.addEventListener("keydown", function (ev) {
    try {
      if (ev.key !== "Enter") return;
      var t = ev.target;
      if (t && t.id === "p120-input") { ev.preventDefault(); saveMine(); }
      if (t && t.id === "p120-capinput") { ev.preventDefault(); var b = t.parentNode && t.parentNode.querySelector("[data-p120-capsave]"); if (b) b.click(); }
    } catch (e) { }
  }, true);

  /* ─────────────────────────── 17) 틱 · 관찰 · 모드 전환 ─────────────────────────── */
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
  }, 420);
  watchMode();

  /* ─────────────────────────── 18) 데모 시드(검증·시안 전용) ─────────────────────────── */
  function resetDemo() {
    try {
      [LSKEY.album, LSKEY.log, LSKEY.visits, LSKEY.plikes].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { } delete MEM[k]; });
    } catch (e) { }
    S.force += 1; bump(); invalidate(); render();
  }

  function seedDemo(opts) {
    opts = opts || {};
    /* key 생략/'me' = 지금 내 계정 키로 해석 */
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
    S.force += 1; bump(); invalidate(); render();
  }

  /* ─────────────────────────── 19) 공개 API ─────────────────────────── */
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
    as: function (id) { ACT_AS = String(id || ""); S.force += 1; invalidate(); render(); return actorId(); },
    seedDemo: seedDemo,
    resetDemo: resetDemo,
    useApi: useApi,
    addPhotoFile: addPhotoFile,
    demoPhoto: demoPhoto,
    like: handleLike,
    profileLike: profileLike,
    saveMine: saveMine,
    delMine: delMine,
    bumpVisit: function (key) { return bumpVisit(key, false); }
  };

  /* 부팅 */
  function boot() {
    hookOpen();
    try { render(); } catch (e) { }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
