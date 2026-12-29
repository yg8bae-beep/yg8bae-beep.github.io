/* ═══════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 — 팀2 드롭인
 *   #52 프로필 칭호·배지 진열대 통합 + 매너 온도 고정 노출 + 장터 연동
 *   #54 익명 0% — 전 활동 작성자(채팅·커뮤니티·장터·가게 등록·영수증 후기·현장 확인·안전 제보)에
 *       `맥시미 미니 아바타 + 닉네임 + 대표 칭호 + 매너 온도` 공통 칩(renderAuthorChip) + 1탭 프로필 열람
 *
 *  · 원본 코드 무수정(0줄 훅) — DOM 관찰(MutationObserver) + 캡처 클릭 위임 + localStorage 읽기/자체 키.
 *  · 프로필 진열대: #econ-profile-host 최상단에 #ps-shelf 주입(내 프로필·타인 열람 프로필 공통).
 *  · 작성자 칩: [data-ps-ac] 클릭 → window.ECON.openMiniProfile(uid, name) → 진열대 프로필 열람.
 *  · 레거시(작성자 ID 없음) → '프로필 미연동' 안전 폴백(깨짐 0).
 *  · 자체 저장 키: rider_author_dir_v43113_v1 (작성자 uid↔닉네임·맥시미·대표칭호 캐시).
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var VERSION = "4.3.113";
  if (window.__profileShelfV43113 && window.__profileShelfV43113.__v === VERSION) return;

  /* ── 저장 키(읽기 전용: 앱 기존 키 그대로) ── */
  var LS_DIR = "rider_author_dir_v43113_v1";
  var LS_GOODS = "rider_hl_goods_v1";
  var LS_STORES = "rider_hl_stores_v1";
  var LS_REVIEWS = "rider_hl_reviews_v1";
  var LS_VOTES = "rider_hl_votes_v1";
  var LS_REVIEWS_MANNER = "rider_hl_trade_reviews_v1";
  var LS_CHATS = "rider_trade_chats_v1";
  var LS_HAZARDS = "rider_hazards_v1";
  var LS_POSTS = "mxm_community_posts_v1";
  var LS_FRIENDS = "rider_friends_v1";

  var LV_COLORS = { 1: "#8aa0b8", 2: "#3fbf8f", 3: "#2fb8c9", 4: "#4c8dff", 5: "#e0a83a", 6: "#f07f2e", 7: "#ef4b3f" };
  var LV_LABELS = { 1: "새싹", 2: "따뜻", 3: "신뢰", 4: "우수", 5: "골드", 6: "핫", 7: "전설" };
  var STAR_DELTA = { 5: 0.5, 4: 0.2, 3: 0, 2: -0.5, 1: -1.0 };
  var LV_MIN = [40, 50, 60, 70, 80, 90];
  var TIME_BUCKET = ["새벽(05~08시)", "아침(08~11시)", "점심(11~14시)", "오후(14~17시)", "황혼(17~20시)", "저녁(20~22시)", "심야(22~05시)"];

  /* ───────────────────────────── 공통 유틸 ───────────────────────────── */
  function $(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function $$(sel, root) { try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function fmtInt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function read(k, fb) { try { var v = localStorage.getItem(k); if (v) return JSON.parse(v); } catch (e) { } return fb; }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function toast(msg, type) { try { if (window.__rider && typeof window.__rider.toast === "function") window.__rider.toast(msg, type || ""); } catch (e) { } }
  function cleanName(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, 24); }
  function myS() { try { return window.__rider && window.__rider.state ? window.__rider.state : null; } catch (e) { return null; } }
  function myId() { try { var S = myS(); return String((S && S.profile && S.profile.id) || "").trim(); } catch (e) { return ""; } }
  function myName() { try { var S = myS(); return String((S && S.profile && S.profile.name) || "").trim(); } catch (e) { return ""; } }
  function myFig() {
    try { var ec = window.ECON; var st = ec && ec.getState ? ec.getState() : null; var eq = (st && st.equipped) || {}; var f = eq.figurine || ""; if (f) return String(f); } catch (e) { }
    try { var d = document.documentElement && document.documentElement.dataset; if (d && d.econFigurine) return String(d.econFigurine); } catch (e) { }
    return "";
  }
  function myTitleId() {
    try { var ec = window.ECON; var st = ec && ec.getState ? ec.getState() : null; var t = st && st.equipped ? st.equipped.title : ""; if (t) return String(t); } catch (e) { }
    try { var d = document.documentElement && document.documentElement.dataset; if (d && d.econTitle) return String(d.econTitle); } catch (e) { }
    return "";
  }
  function titleNameOfId(id) {
    if (!id) return "";
    try { var ec = window.ECON; var st = ec && ec.getState ? ec.getState() : null; var arr = (st && st.items) || []; for (var i = 0; i < arr.length; i++) { if (arr[i] && arr[i].id === id) return String(arr[i].name || ""); } } catch (e) { }
    return "";
  }
  function figThumbUrl(figId) {
    var id = String(figId || "").trim();
    if (!/^fig_[0-9a-z_]+$/i.test(id)) return "";
    return "assets/figurines/thumbs/" + encodeURIComponent(id) + ".webp";
  }
  function initialOf(name) { var n = cleanName(name); return n ? n.slice(0, 1) : "?"; }

  /* ───────────────────────────── 매너 통계 ───────────────────────────── */
  function mannerOf(name) {
    var nm = cleanName(name) || "라이더";
    try {
      var om = window.__odoMannerV43110;
      if (om && om.manner && typeof om.manner.stats === "function") {
        var st = om.manner.stats(nm);
        if (st && typeof st.temp === "number") return st;
      }
    } catch (e) { }
    /* 폴백 — odo_manner 미로드 시 같은 공식(기본 36.5°C · 별점 델타 · Lv.1~7) */
    var all = read(LS_REVIEWS_MANNER, {});
    var arr = Array.isArray(all && all[nm]) ? all[nm] : [];
    var delta = 0, starSum = 0;
    for (var i = 0; i < arr.length; i++) {
      var s = Math.max(1, Math.min(5, Math.round(+(arr[i] && arr[i].stars) || 5)));
      delta += (STAR_DELTA[s] || 0); starSum += s;
    }
    var temp = Math.round(Math.max(-20, Math.min(99, 36.5 + delta)) * 10) / 10;
    var lv = 1; for (var j = 0; j < LV_MIN.length; j++) { if (temp >= LV_MIN[j]) lv++; }
    var goods = read(LS_GOODS, []); if (!Array.isArray(goods)) goods = [];
    var sold = 0;
    for (var k = 0; k < goods.length; k++) { var g = goods[k]; if (g && cleanName(g.ownerName) === nm && g.tradeStatus === "sold") sold++; }
    return { name: nm, temp: temp, level: lv, levelLabel: LV_LABELS[lv] || "", color: LV_COLORS[lv] || LV_COLORS[1], pct: Math.max(4, Math.min(100, Math.round((temp / 99) * 100))), reviews: arr.length, avg: arr.length ? Math.round((starSum / arr.length) * 10) / 10 : 0, sold: sold, listed: 0 };
  }

  /* ───────────────────────────── 작성자 디렉터리 ─────────────────────────────
   * 다른 사람의 닉네임·맥시미·대표 칭호를 presence(같은 방 멤버) · 친구 스냅샷 · 캐시에서 찾는다. */
  function rememberAuthor(a) {
    if (!a || (!a.uid && !a.name)) return;
    try {
      var dir = read(LS_DIR, {}); if (!dir || typeof dir !== "object") dir = {};
      var key = a.uid ? String(a.uid) : ("n:" + cleanName(a.name));
      var prev = dir[key] || {};
      var next = {
        uid: String(a.uid || prev.uid || ""), name: cleanName(a.name || prev.name || ""),
        fig: String(a.fig || prev.fig || ""), titleId: String(a.titleId || prev.titleId || ""),
        titleName: String(a.titleName || prev.titleName || ""), level: Number(a.level || prev.level || 0) || 0,
        at: Date.now()
      };
      if (!next.uid && !next.name) return;
      dir[key] = next;
      if (next.name) dir["n:" + next.name] = next;
      var keys = Object.keys(dir);
      if (keys.length > 400) { keys.slice(0, keys.length - 300).forEach(function (k) { delete dir[k]; }); }
      write(LS_DIR, dir);
    } catch (e) { }
  }
  function memberList() {
    try { var S = myS(); var arr = S && S.state && S.state.members; return Array.isArray(arr) ? arr : []; } catch (e) { return []; }
  }
  function friendList() {
    try { var arr = read(LS_FRIENDS, []); return Array.isArray(arr) ? arr : []; } catch (e) { return []; }
  }
  function findMember(uid, name) {
    var list = memberList();
    for (var i = 0; i < list.length; i++) {
      var m = list[i]; if (!m) continue;
      if ((uid && (String(m.id || "") === String(uid) || String(m.from || "") === String(uid))) || (name && cleanName(m.name) === name)) return m;
    }
    return null;
  }
  function memberInfo(m, uid, name) {
    var h = (m && m.home && typeof m.home === "object") ? m.home : {};
    var lk = (m && m.look && typeof m.look === "object") ? m.look : {};
    var fig = String(h.figurine || m.figurine || m.fig || "").trim();
    var titleId = String(h.title || lk.title || "").trim();
    var titleName = String(h.titleName || titleNameOfId(titleId) || "").trim();
    return {
      known: true, uid: String((m && (m.id || m.from)) || uid || ""), name: cleanName(name || (m && m.name) || ""),
      fig: fig, titleId: titleId, titleName: titleName, level: Number(h.level || m.level || 0) || 0,
      titles: Array.isArray(h.titles) ? h.titles.slice() : null, badges: Array.isArray(h.badges) ? h.badges.slice() : null
    };
  }
  function resolveAuthor(uid, name) {
    var nm = cleanName(name), id = String(uid == null ? "" : uid).trim();
    var meId = myId(), meNm = myName();
    if ((id && meId && id === meId) || (nm && meNm && nm === meNm && (!id || id === meId || id === meNm))) {
      return { known: true, isMe: true, uid: meId || id || "me", name: meNm || nm || "라이더", fig: myFig(), titleId: myTitleId(), titleName: titleNameOfId(myTitleId()), level: 0 };
    }
    var dir = read(LS_DIR, {}); if (!dir || typeof dir !== "object") dir = {};
    var hit = (id && (dir[id] || null)) || (nm && (dir["n:" + nm] || dir[nm] || null)) || null;
    var m = findMember(id, nm);
    if (m) {
      var mi = memberInfo(m, id, nm);
      rememberAuthor(mi);
      return mi;
    }
    /* 친구 스냅샷 */
    if (!hit || (!hit.fig && !hit.titleName)) {
      var frs = friendList();
      for (var i = 0; i < frs.length; i++) {
        var fr = frs[i] || {}; var sn = fr.profileSnap || {};
        if ((id && String(fr.uid || fr.id || "") === id) || (nm && (cleanName(fr.nickname) === nm || cleanName(fr.name) === nm))) {
          var fi = { known: true, uid: String(fr.uid || fr.id || id || ""), name: cleanName(fr.nickname || fr.name || nm), fig: String(sn.fig || ""), titleId: String(sn.title || ""), titleName: titleNameOfId(sn.title), level: 0 };
          rememberAuthor(fi); hit = fi; break;
        }
      }
    }
    if (hit && (hit.uid || hit.name)) {
      hit.known = true;
      /* 캐시에 uid 로만 있고 이름이 없을 때 이름 보강 */
      if (!hit.name && nm) hit.name = nm;
    }
    return hit || null;
  }
  function resolveUidByName(name) {
    var info = resolveAuthor("", name);
    return info && info.uid ? info.uid : "";
  }

  /* ───────────────────────────── 공통 작성자 칩 ───────────────────────────── */
  function avatarHTML(info, name, size) {
    var fig = info ? String(info.fig || "") : "";
    var url = figThumbUrl(fig);
    if (url) {
      return '<span class="ps-ac-av" aria-hidden="true"><img src="' + esc(url) + '" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\'"></span>';
    }
    return '<span class="ps-ac-av" aria-hidden="true">' + esc(initialOf(name)) + "</span>";
  }
  /**
   * 모든 작성자 영역 공통 렌더 — 맥시미 미니 아바타 + 닉네임 + 대표 칭호 + 매너 온도
   * @param {{name?:string, uid?:string, size?:string, cls?:string}} o
   * @returns {string} HTML
   */
  function renderAuthorChip(o) {
    o = o || {};
    var rawName = cleanName(o.name) || "라이더";
    var uidIn = String(o.uid == null ? "" : o.uid).trim();
    var info = resolveAuthor(uidIn, rawName);
    var sizeCls = o.size === "xs" ? " ps-ac-xs" : " ps-ac-sm";
    var extra = o.cls ? " " + o.cls : "";
    var nm = cleanName((info && info.name) || rawName) || "라이더";
    var uid = String((info && info.uid) || uidIn || "").trim();

    if (!uid) {
      /* 레거시: 작성자 ID·프로필 없음 → '프로필 미연동' 안전 폴백 */
      return '<span class="ps-ac ps-ac-unlinked' + sizeCls + extra + '" data-ps-unlinked="1" data-name="' + esc(nm) + '" data-ps-name="' + esc(nm) + '" aria-label="' + esc(nm) + ' — 프로필 미연동">' +
        '<span class="ps-ac-av" aria-hidden="true">?</span>' +
        '<span class="ps-ac-tx"><b class="ps-ac-nm">' + esc(nm) + '</b>' +
        '<span class="ps-ac-sub"><span class="ps-ac-unl">프로필 미연동</span></span></span></span>';
    }

    var st = mannerOf(nm);
    var temp = Number(st.temp) || 36.5, lv = Number(st.level) || 1;
    var col = st.color || LV_COLORS[lv] || LV_COLORS[1];
    var titleName = (info && info.titleName) || (info && info.titleId ? titleNameOfId(info.titleId) : "") || "";
    var titleHtml = titleName ? '<span class="ps-ac-tt">♛ ' + esc(titleName) + "</span>" : '<span class="ps-ac-tt">대표 칭호 미연동</span>';
    var aria = nm + " 프로필 열기 — 대표 칭호 " + (titleName || "미연동") + " · 매너 " + temp.toFixed(1) + "도 Lv." + lv;
    return '<button type="button" class="ps-ac ps-ac-linked' + sizeCls + extra + '" data-ps-ac="1" data-uid="' + esc(uid) + '" data-name="' + esc(nm) + '" aria-label="' + esc(aria) + '">' +
      avatarHTML(info, nm, o.size) +
      '<span class="ps-ac-tx"><b class="ps-ac-nm">' + esc(nm) + '</b>' +
      '<span class="ps-ac-sub">' + titleHtml +
      '<span class="ps-ac-temp" style="--ps-col:' + col + ';color:' + col + '">' + temp.toFixed(1) + '°C <em>Lv.' + lv + "</em></span></span></span></button>";
  }

  /* ───────────────────────────── #52 프로필 진열대 ───────────────────────────── */
  var profileCtx = null;

  function safeScoreOfMe() {
    try {
      var S = myS(); var c = (S && S.today && S.today.counts) || {};
      var p = (Number(c.harshStart) || 0) * 4 + (Number(c.harshAccel) || 0) * 3 + (Number(c.harshBrake) || 0) * 5 + (Number(c.phoneUse) || 0) * 8;
      return Math.max(0, Math.min(100, 100 - p));
    } catch (e) { return null; }
  }

  function shelfDataFromHost(host) {
    var isMe = !!host.querySelector("#cy-edit-profile");
    var nameEl = host.querySelector("#cy-name");
    var nm = isMe ? (myName() || cleanName(nameEl && nameEl.textContent)) : cleanName(nameEl && nameEl.textContent);
    if (!nm) nm = "라이더";

    var titleEl = host.querySelector("#cy-title");
    var repTitle = cleanName(titleEl && titleEl.textContent) || "신입 라이더";
    var titleId = "";
    try {
      var cls = titleEl ? String(titleEl.className || "") : "";
      var mm = /(?:^|\s)tt-([a-z0-9_]+)/i.exec(cls);
      if (mm) titleId = mm[1];
    } catch (e) { }
    if (!titleId) { var tb = host.querySelector(".cy-title-btn"); if (tb && tb.dataset && tb.dataset.cyFocus) titleId = String(tb.dataset.cyFocus); }
    if (!titleId) titleId = "tt_rookie";

    var figId = "";
    try { var hf = host.querySelector("#cy-fighero"); if (hf && hf.dataset && hf.dataset.figId) figId = String(hf.dataset.figId); } catch (e) { }
    var figName = "";
    try { var im = host.querySelector(".cy-hero-fig"); if (im) figName = cleanName(im.getAttribute("alt")); } catch (e) { }
    if (!figName) { try { var fn = host.querySelector("#cy-fighero-name"); if (fn) figName = cleanName(fn.textContent); } catch (e) { } }
    if (!figName || figName === "내 프로필 사진") figName = "맥시미";

    var ownedTitleIds = $$("[data-cy-title-id]", host).map(function (el) { return String(el.dataset.cyTitleId || ""); }).filter(Boolean);
    var ownedBadgeCodes = $$("[data-cy-badge-code]", host).map(function (el) { return String(el.dataset.cyBadgeCode || ""); }).filter(Boolean);
    /* 타인 프로필: 앱이 프레젠스 유실로 기본값(신입 라이더/tt_rookie)으로 폴백했으면
     * 작성자 디렉터리 캐시(같은 방·친구·이전 조회)에서 대표 칭호·맥시미·보유 목록을 복원 */
    if (!isMe) {
      try {
        var cached = resolveAuthor("", nm);
        if (cached) {
          if ((!repTitle || repTitle === "신입 라이더" || titleId === "tt_rookie") && cached.titleName) { repTitle = cleanName(cached.titleName); }
          if (titleId === "tt_rookie" && cached.titleId) titleId = String(cached.titleId);
          if (!figId && cached.fig) figId = String(cached.fig);
          if (ownedTitleIds.length <= 1 && Array.isArray(cached.titles) && cached.titles.length) ownedTitleIds = cached.titles.map(String);
          if (ownedBadgeCodes.length === 0 && Array.isArray(cached.badges) && cached.badges.length) ownedBadgeCodes = cached.badges.map(String);
        }
      } catch (e) { }
    }
    if (titleId && ownedTitleIds.indexOf(titleId) < 0) ownedTitleIds.unshift(titleId);

    var vm = null;
    try {
      var ec = window.ECON;
      if (ec && typeof ec.titleBookVM === "function") {
        if (isMe) vm = ec.titleBookVM({ isMe: true, equipped: { titleId: titleId }, ownedTitles: ownedTitleIds });
        else vm = ec.titleBookVM({ isMe: false, name: nm, equipped: { titleId: titleId }, ownedTitles: ownedTitleIds, ownedBadges: ownedBadgeCodes });
      }
    } catch (e) { vm = null; }

    var manner = mannerOf(isMe ? (myName() || nm) : nm);
    var safe = null;
    if (isMe) safe = safeScoreOfMe();
    else {
      try {
        var cell = host.querySelector("#cy-today .cy-td:nth-child(3) b");
        var tx = cell ? String(cell.textContent || "") : "";
        var sm = /(\d+)/.exec(tx); if (sm) safe = Number(sm[1]);
      } catch (e) { }
    }
    return { isMe: isMe, name: nm, repTitle: repTitle, titleId: titleId, figId: figId, figName: figName, ownedTitleIds: ownedTitleIds, ownedBadgeCodes: ownedBadgeCodes, vm: vm, manner: manner, safe: safe };
  }

  function titleOfVm(vm, id) {
    if (!vm || !Array.isArray(vm.items)) return null;
    for (var i = 0; i < vm.items.length; i++) if (vm.items[i] && vm.items[i].id === id) return vm.items[i];
    return null;
  }
  function badgeOfVm(vm, code) {
    if (!vm || !Array.isArray(vm.badges)) return null;
    for (var i = 0; i < vm.badges.length; i++) if (vm.badges[i] && vm.badges[i].code === code) return vm.badges[i];
    return null;
  }

  function shelfHTML(d) {
    var m = d.manner || {};
    var lv = Number(m.level) || 1;
    var col = m.color || LV_COLORS[lv] || LV_COLORS[1];
    var sold = Number(m.sold) || 0;
    var safeTxt = d.safe == null ? "—" : (Math.round(d.safe) + "점");
    var vm = d.vm;
    var ownedTitles = (vm && Array.isArray(vm.items)) ? vm.items.filter(function (x) { return x && x.owned; }) : [];
    var ownedBadges = (vm && Array.isArray(vm.badges)) ? vm.badges.filter(function (b) { return b && b.unlocked; }) : [];

    /* 진열대 슬롯 — 최대 6: [대표 칭호] + 보유 배지(최대 5) + 남으면 다른 보유 칭호 */
    var slots = [];
    var repItem = titleOfVm(vm, d.titleId);
    slots.push({ kind: "title", id: d.titleId, name: d.repTitle || (repItem && repItem.name) || "대표 칭호", rep: true, icon: "♛" });
    for (var i = 0; i < ownedBadges.length && slots.length < 6; i++) slots.push({ kind: "badge", id: ownedBadges[i].code, name: ownedBadges[i].name, icon: "✦" });
    if (slots.length < 6) {
      var others = ownedTitles.filter(function (x) { return x.id !== d.titleId; });
      for (var j = 0; j < others.length && slots.length < 6; j++) slots.push({ kind: "title", id: others[j].id, name: others[j].name, icon: "♛" });
    }
    while (slots.length < 6) slots.push(null);

    var slotsHtml = slots.map(function (s) {
      if (!s) return '<span class="ps-slot ps-slot-empty" role="listitem" aria-hidden="true"><i>＋</i><span>빈 슬롯</span></span>';
      return '<button type="button" class="ps-slot ps-slot-' + s.kind + (s.rep ? " ps-slot-rep" : "") + '" role="listitem" data-ps-slot="1" data-ps-kind="' + s.kind + '" data-ps-id="' + esc(s.id) + '" data-ps-name="' + esc(s.name) + '" aria-label="' + esc(s.name) + ' — 획득 조건 보기"><i aria-hidden="true">' + s.icon + '</i><span>' + esc(s.name) + "</span></button>";
    }).join("");

    var url = figThumbUrl(d.figId);
    var figHtml = url ? '<img src="' + esc(url) + '" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\'">' : '<b aria-hidden="true">' + esc(initialOf(d.name)) + "</b>";
    var ownedCount = ownedBadges.length + ownedTitles.length;
    var shelfHeadCount = (d.isMe ? "보유 배지 " + ownedBadges.length + " · " : "") + "칭호 " + ownedTitles.length;

    return '' +
      '<section class="ps-shelf" id="ps-shelf" data-ps-isme="' + (d.isMe ? "1" : "0") + '" aria-label="프로필 진열대 — 대표 칭호 · 장착 맥시미 · 매너 온도 · 거래 완료 · 안전운전 점수">' +
        '<div class="ps-top">' +
          '<span class="ps-fig" aria-hidden="true">' + figHtml + "</span>" +
          '<span class="ps-top-main"><span class="ps-top-k">장착 맥시미</span><b class="ps-top-fig" id="ps-fig-name">' + esc(d.figName) + "</b></span>" +
        "</div>" +
        '<button type="button" class="ps-repbtn" id="ps-rep-btn" data-ps-slot="1" data-ps-kind="title" data-ps-id="' + esc(d.titleId) + '" data-ps-name="' + esc(d.repTitle) + '" aria-label="대표 칭호 ' + esc(d.repTitle) + ' — 획득 조건 보기"><em>대표 칭호</em><b>♛ ' + esc(d.repTitle) + '</b><i aria-hidden="true">›</i></button>' +
        '<div class="ps-metrics">' +
          '<div class="ps-metric ps-m-temp" id="ps-m-temp" data-ps-lv="' + lv + '" data-ps-temp="' + (Number(m.temp) || 36.5).toFixed(1) + '" style="--ps-col:' + col + '"><small>매너 온도</small><b>' + (Number(m.temp) || 36.5).toFixed(1) + '°C <em>Lv.' + lv + "</em></b></div>" +
          '<div class="ps-metric ps-m-sold" id="ps-m-sold"><small>거래 완료</small><b>' + fmtInt(sold) + "건</b></div>" +
          '<div class="ps-metric ps-m-safe" id="ps-m-safe" data-ps-none="' + (d.safe == null ? "1" : "0") + '"><small>안전운전 점수</small><b>' + esc(safeTxt) + "</b></div>" +
        "</div>" +
        '<div class="ps-shelf-head"><b>대표 배지·칭호 진열대</b><small id="ps-shelf-count">' + esc(shelfHeadCount) + "</small></div>" +
        '<div class="ps-slots" role="list" aria-label="배지·칭호 진열대 최대 6슬롯">' + slotsHtml + "</div>" +
        '<div class="ps-btns">' +
          '<button type="button" class="ps-btn ps-btn-book" id="ps-btn-book" data-ps-book="all">전체 도감 <em>1탭</em> <span aria-hidden="true">›</span></button>' +
          '<button type="button" class="ps-btn ps-btn-share" id="ps-btn-share" data-ps-share="1">자랑 카드 공유</button>' +
        "</div>" +
      "</section>";
  }

  function decorateProfile() {
    var host = document.getElementById("econ-profile-host");
    if (!host) return;
    if (!host.querySelector(".cy-card")) return;
    if (host.querySelector("#ps-shelf")) return;
    var d = shelfDataFromHost(host);
    if (!d.vm) { try { d.vm = window.ECON && window.ECON.titleBookVM ? window.ECON.titleBookVM({ isMe: !!d.isMe, name: d.name, equipped: { titleId: d.titleId }, ownedTitles: d.ownedTitleIds, ownedBadges: d.ownedBadgeCodes }) : null; } catch (e) { } }
    profileCtx = d;
    try {
      host.insertAdjacentHTML("afterbegin", shelfHTML(d));
    } catch (e) { return; }
    var shelf = host.querySelector("#ps-shelf");
    if (shelf) shelf.addEventListener("click", onShelfClick);
  }

  function onShelfClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-ps-slot],[data-ps-book],[data-ps-share]") : null;
    if (!t) return;
    ev.preventDefault();
    ev.stopPropagation();
    try { if (window.__rider && window.__riderSfx) window.__riderSfx("tick"); } catch (e) { }
    if (t.hasAttribute("data-ps-share")) { openShareCard(); return; }
    if (t.hasAttribute("data-ps-book")) { openBookViaHost("title", ""); return; }
    var kind = t.getAttribute("data-ps-kind") === "badge" ? "badge" : "title";
    var id = t.getAttribute("data-ps-id") || "";
    openCondPop(kind, id);
  }

  function openBookViaHost(kind, id) {
    var host = document.getElementById("econ-profile-host");
    if (!host) return false;
    var b = document.createElement("button");
    b.type = "button"; b.style.display = "none";
    b.setAttribute("data-cy-open-book", kind === "badge" ? "badge" : "title");
    if (id) b.setAttribute("data-cy-focus", String(id));
    host.appendChild(b);
    try { b.click(); } catch (e) { }
    try { b.remove(); } catch (e) { }
    return true;
  }

  /* ── 획득 조건 팝업 ── */
  function badgeCond(b) {
    var k = String((b && b.kind) || ""), n = fmtInt((b && b.need) || 0), u = (b && b.unit) || "";
    if (k === "deliveries") return "누적 배달 완료 " + n + u;
    if (k === "safekm") return "무과속 주행 " + n + u;
    if (k === "streak") return "연속 출근 " + n + u;
    if (k === "weekend") return "주말 운행 " + n + u;
    if (k === "allday") return "하루 전 시간대 운행 " + n + u;
    if (k === "community") return "커뮤니티 기여(제보·후기·응원) " + n + u;
    if (/^time[0-6]$/.test(k)) return (TIME_BUCKET[+k.slice(4)] || k) + " 배달 완료 " + n + u;
    return ((b && b.catLabel) || "배지") + " " + n + u;
  }
  function closeCondPop() { try { var e = document.getElementById("ps-cond-pop"); if (e) e.remove(); } catch (e) { } }

  function openCondPop(kind, id) {
    var d = profileCtx; if (!d) return;
    closeCondPop();
    var isBadge = kind === "badge";
    var item = isBadge ? badgeOfVm(d.vm, id) : titleOfVm(d.vm, id);
    var fallbackName = "";
    try { var s = document.querySelector('#ps-shelf [data-ps-id="' + String(id).replace(/"/g, "") + '"]'); if (s) fallbackName = s.getAttribute("data-ps-name") || ""; } catch (e) { }
    var name = (item && item.name) || fallbackName || id;
    var cond = isBadge ? (item ? badgeCond(item) : "") : ((item && item.cond) || "");
    var rarity = item ? (item.rar || item.rarity || "") : "";
    var icon = isBadge ? "✦" : "♛";
    var kindLabel = isBadge ? "배지" : "칭호";
    var html = "";

    if (isBadge && item) {
      if (d.isMe && item.known && typeof item.progress === "number") {
        var pct = Math.max(0, Math.min(100, Number(item.pct) || 0));
        html = '<div class="ps-pop-prog"><div class="ps-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div><span>' + fmtInt(item.progress) + " / " + fmtInt(item.need) + esc(item.unit || "") + " · " + pct + "%</span></div>";
      } else if (item.unlocked) {
        html = '<div class="ps-pop-ok">✓ 획득 완료</div>';
      } else {
        html = '<div class="ps-pop-hint">진행도는 본인 프로필에서만 볼 수 있어요</div>';
      }
    } else if (!isBadge && item) {
      if (d.isMe && item.prog) {
        var p2 = Math.max(0, Math.min(100, Number(item.pct) || 0));
        html = '<div class="ps-pop-prog"><div class="ps-bar" aria-hidden="true"><i style="width:' + p2 + '%"></i></div><span>' + esc(item.prog) + " · " + p2 + "%</span></div>";
      } else if (item.owned) {
        html = '<div class="ps-pop-ok">✓ 보유 중인 칭호' + (item.equipped ? " · 대표 칭호 장착 중" : "") + "</div>";
      } else {
        html = '<div class="ps-pop-hint">' + (d.isMe ? "미보유 칭호" : "보유하지 않은 칭호예요") + "</div>";
      }
    }
    var rpmHtml = (isBadge && item && item.rpm) ? '<div class="ps-pop-rpm">획득 보상 +' + fmtInt(item.rpm) + " RPM</div>" : "";

    var bg = document.createElement("div");
    bg.className = "ps-pop-bg"; bg.id = "ps-cond-pop"; bg.setAttribute("role", "dialog"); bg.setAttribute("aria-modal", "true"); bg.setAttribute("aria-label", name + " 획득 조건");
    bg.innerHTML = '<div class="ps-pop" data-ps-pop-kind="' + kindLabel + '" data-ps-pop-id="' + esc(id) + '">' +
      '<div class="ps-pop-ic" aria-hidden="true">' + icon + "</div>" +
      '<span class="ps-pop-kind">' + kindLabel + (rarity ? " · " + esc(rarity) : "") + "</span>" +
      "<h3>" + esc(name) + "</h3>" +
      '<div class="ps-pop-cond"><small>획득 조건</small><b>' + esc(cond || "조건 정보가 없어요") + "</b></div>" + html + rpmHtml +
      '<div class="ps-pop-btns">' +
        (isBadge ? '<button type="button" class="ps-btn ps-btn-book" data-ps-pop-book="badge">배지 도감에서 보기 ›</button>' : '<button type="button" class="ps-btn ps-btn-book" data-ps-pop-book="title">칭호 북에서 보기 ›</button>') +
        '<button type="button" class="ps-btn ps-btn-ghost" data-ps-pop-close="1">닫기</button>' +
      "</div></div>";
    bg.addEventListener("click", function (e) {
      if (e.target === bg || (e.target.closest && e.target.closest("[data-ps-pop-close]"))) { closeCondPop(); return; }
      var b = e.target.closest ? e.target.closest("[data-ps-pop-book]") : null;
      if (b) { var k = b.getAttribute("data-ps-pop-book") === "badge" ? "badge" : "title"; closeCondPop(); setTimeout(function () { openBookViaHost(k, id); }, 40); }
    });
    document.body.appendChild(bg);
  }

  /* ── 자랑 카드 공유 ── */
  function shareTextOf(d) {
    var m = d.manner || {};
    var safeTxt = d.safe == null ? "—" : (Math.round(d.safe) + "점");
    var lines = [];
    lines.push("[맥시멈 라이더 자랑 카드]");
    lines.push("라이더 · " + d.name);
    lines.push("맥시미 · " + d.figName);
    lines.push("대표 칭호 · ♛ " + d.repTitle);
    lines.push("매너 온도 · " + (Number(m.temp) || 36.5).toFixed(1) + "°C Lv." + (Number(m.level) || 1));
    lines.push("거래 완료 · " + fmtInt(m.sold) + "건");
    lines.push("안전운전 점수 · " + safeTxt);
    var chips = [];
    try {
      var items = (d.vm && d.vm.items) || []; var badges = (d.vm && d.vm.badges) || [];
      for (var i = 0; i < items.length && chips.length < 5; i++) if (items[i] && items[i].owned && items[i].id !== d.titleId) chips.push(items[i].name);
      for (var j = 0; j < badges.length && chips.length < 6; j++) if (badges[j] && badges[j].unlocked) chips.push(badges[j].name);
    } catch (e) { }
    if (chips.length) lines.push("진열대 · " + chips.join(" / "));
    lines.push("— MAXIMUM RIDER");
    return lines.join("\n");
  }

  function copyText(txt) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { var p = navigator.clipboard.writeText(txt); if (p && p.catch) p.catch(function () { }); return true; }
    } catch (e) { }
    try {
      var ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.left = "-9999px";
      document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); ta.remove(); return !!ok;
    } catch (e) { return false; }
  }

  function openShareCard() {
    var d = profileCtx; if (!d) return;
    try { var old = document.getElementById("ps-share-bg"); if (old) old.remove(); } catch (e) { }
    var m = d.manner || {};
    var lv = Number(m.level) || 1;
    var col = m.color || LV_COLORS[lv] || LV_COLORS[1];
    var safeTxt = d.safe == null ? "—" : (Math.round(d.safe) + "점");
    var url = figThumbUrl(d.figId);
    var hero = url ? '<img src="' + esc(url) + '" alt="">' : "<b>" + esc(initialOf(d.name)) + "</b>";
    var chipNames = [];
    try {
      var badges = (d.vm && d.vm.badges) || []; var items = (d.vm && d.vm.items) || [];
      for (var i = 0; i < badges.length && chipNames.length < 5; i++) if (badges[i] && badges[i].unlocked) chipNames.push("✦ " + badges[i].name);
      if (chipNames.length < 5) { for (var j = 0; j < items.length && chipNames.length < 6; j++) if (items[j] && items[j].owned && items[j].id !== d.titleId) chipNames.push("♛ " + items[j].name); }
    } catch (e) { }
    var chipsHtml = chipNames.map(function (n) { return '<span class="ps-share-chip">' + esc(n) + "</span>"; }).join("");
    var txt = shareTextOf(d);

    var bg = document.createElement("div");
    bg.className = "ps-share-bg"; bg.id = "ps-share-bg"; bg.setAttribute("role", "dialog"); bg.setAttribute("aria-modal", "true"); bg.setAttribute("aria-label", "자랑 카드 공유");
    bg.innerHTML = '<div class="ps-share-card" id="ps-share-card">' +
      '<div class="ps-share-brand">MAXIMUM RIDER · 자랑 카드</div>' +
      '<div class="ps-share-hero" aria-hidden="true">' + hero + "</div>" +
      '<div class="ps-share-nm" id="ps-share-nm">' + esc(d.name) + "</div>" +
      '<div class="ps-share-rep" id="ps-share-rep">♛ ' + esc(d.repTitle) + "</div>" +
      '<div class="ps-share-grid">' +
        '<div class="ps-share-cell"><small>매너 온도</small><b style="color:' + col + '">' + (Number(m.temp) || 36.5).toFixed(1) + "°C Lv." + lv + "</b></div>" +
        '<div class="ps-share-cell"><small>거래 완료</small><b>' + fmtInt(m.sold) + "건</b></div>" +
        '<div class="ps-share-cell"><small>안전운전 점수</small><b>' + esc(safeTxt) + "</b></div>" +
      "</div>" +
      (chipsHtml ? '<div class="ps-share-chips">' + chipsHtml + "</div>" : "") +
      '<div class="ps-share-foot">장착 맥시미 · ' + esc(d.figName) + "</div>" +
      '<textarea class="ps-share-text" id="ps-share-text" readonly aria-label="자랑 카드 텍스트">' + esc(txt) + "</textarea>" +
      '<div class="ps-share-btns">' +
        '<button type="button" class="ps-btn ps-share-go" id="ps-share-send" data-ps-share-send="1">공유하기</button>' +
        '<button type="button" class="ps-btn" id="ps-share-copy" data-ps-share-copy="1">복사</button>' +
        '<button type="button" class="ps-btn ps-share-close" data-ps-share-close="1">닫기</button>' +
      "</div></div>";
    bg.addEventListener("click", function (e) {
      if (e.target === bg || (e.target.closest && e.target.closest("[data-ps-share-close]"))) { bg.remove(); return; }
      var cp = e.target.closest ? e.target.closest("[data-ps-share-copy]") : null;
      if (cp) {
        var ta = document.getElementById("ps-share-text"); if (ta) { try { ta.select(); ta.setSelectionRange(0, ta.value.length); } catch (er) { } }
        var ok = copyText(txt); bg.dataset.psCopied = ok ? "1" : "0";
        toast(ok ? "자랑 카드를 복사했어요 — 카톡·카페에 붙여 넣기만!" : "복사하지 못했어요 — 아래 텍스트를 길게 눌러 복사해 주세요", ok ? "ok" : "err");
        return;
      }
      var sd = e.target.closest ? e.target.closest("[data-ps-share-send]") : null;
      if (sd) {
        if (navigator.share) {
          try { navigator.share({ title: "맥시멈 라이더 자랑 카드", text: txt }).then(function () { bg.dataset.psShared = "1"; }).catch(function () { }); return; } catch (er) { }
        }
        var ok2 = copyText(txt); bg.dataset.psCopied = ok2 ? "1" : "0";
        toast(ok2 ? "공유 문구를 복사했어요 — 원하는 곳에 붙여 넣어 주세요" : "공유를 열지 못했어요", ok2 ? "ok" : "err");
      }
    });
    document.body.appendChild(bg);
  }

  /* ───────────────────────────── #54 작성자 칩 데코레이터 ───────────────────────────── */
  function goodsMap() {
    var m = {}; var arr = read(LS_GOODS, []); if (Array.isArray(arr)) for (var i = 0; i < arr.length; i++) { var g = arr[i]; if (g && g.id != null) m[String(g.id)] = g; } return m;
  }
  function storeMap() {
    var m = {}; var arr = read(LS_STORES, []); if (Array.isArray(arr)) for (var i = 0; i < arr.length; i++) { var s = arr[i]; if (s && s.id != null) m[String(s.id)] = s; } return m;
  }
  function listMap(arr, key) {
    var m = {}; if (!Array.isArray(arr)) return m;
    for (var i = 0; i < arr.length; i++) { var x = arr[i]; if (x && x[key] != null) m[String(x[key])] = x; }
    return m;
  }

  /* (1) 중고장터 글 카드 — 판매자 칩 */
  function decorateMarketCards() {
    var list = document.getElementById("hl-used-list"); if (!list) return;
    var gm = goodsMap();
    $$(".hl-card[data-goods-id]", list).forEach(function (card) {
      if (card.querySelector(".ps-ac")) return;
      var meta = $(".hl-meta", card); if (!meta) return;
      var g = gm[String(card.dataset.goodsId || "")] || null;
      var nm = g ? cleanName(g.ownerName) : cleanName(($(".hl-seller", card) || {}).textContent);
      var uid = g ? String(g.ownerId || "").trim() : "";
      var chip = renderAuthorChip({ name: nm || "라이더", uid: uid, size: "sm" });
      var old = $(".hl-seller", meta);
      if (old) { old.insertAdjacentHTML("beforebegin", chip); old.remove(); }
      else { meta.insertAdjacentHTML("afterbegin", chip); }
    });
  }

  /* (2) 중고장터 거래 채팅방 — 판매자 · 구매자 칩 */
  function decorateTradeChat() {
    var list = document.getElementById("chat-list"); if (!list) return;
    var head = $(".tc-head", list); if (!head) return;
    if ($("#ps-tc-parties", list)) return;
    var c = null;
    try { var S = myS(); var id = S && S.tradeRoom; var all = read(LS_CHATS, {}); c = id ? (all && all[id]) : null; } catch (e) { }
    if (!c) return;
    var sellerName = cleanName(c.ownerName) || "판매자";
    var g = goodsMap()[String(c.goodsId || c.id || "")] || null;
    var sellerUid = c.mine ? myId() : (g ? String(g.ownerId || "").trim() : resolveUidByName(sellerName));
    var peerRaw = cleanName(c.peerName);
    var peerName = peerRaw && peerRaw !== sellerName ? peerRaw : (c.mine ? "구매자" : (myName() || "나"));
    var peerUid = c.mine ? resolveUidByName(peerName) : myId();
    if (peerName === "구매자") peerUid = "";
    var party2Label = c.mine ? "구매자" : (peerUid === myId() ? "나" : "구매자");
    var html = '<div class="ps-party"><small>판매자</small>' + renderAuthorChip({ name: sellerName, uid: sellerUid, size: "sm" }) + "</div>" +
      '<div class="ps-party"><small>' + party2Label + "</small>" + renderAuthorChip({ name: peerName, uid: peerUid, size: "sm" }) + "</div>";
    var div = document.createElement("div");
    div.className = "ps-tc-parties"; div.id = "ps-tc-parties";
    div.innerHTML = html;
    head.insertAdjacentElement("afterend", div);
  }

  /* (3) 커뮤니티 글/상세 — 작성자 칩 */
  function decorateCommunity() {
    var posts = listMap(read(LS_POSTS, []), "id");
    $$("#community-home .cm-card[data-cm-id]").forEach(function (card) {
      if (card.querySelector(".ps-ac")) return;
      var p = posts[String(card.dataset.cmId || "")]; if (!p) return;
      var hostName = cleanName(p.host) || "라이더";
      var uid = resolveUidByName(hostName);
      var chip = renderAuthorChip({ name: hostName, uid: uid, size: "sm", cls: "ps-ac-cm" });
      var sub = $(".cm-card-sub", card), meta = $(".cm-card-meta", card);
      var el = null;
      [sub, meta].forEach(function (cand) { if (!el && cand && cleanName(cand.textContent).indexOf(hostName) === 0) el = cand; });
      if (!el) return;
      var raw = cleanName(el.textContent);
      var rest = raw.slice(hostName.length);
      el.innerHTML = chip + '<span class="ps-cm-rest">' + esc(rest) + "</span>";
    });
    var dmeta = $(".sheet-cm-detail .cm-detail-meta");
    if (dmeta && !dmeta.querySelector(".ps-ac")) {
      var txt = cleanName(dmeta.textContent);
      var host = txt.split("·")[0].trim();
      if (host) {
        var title = cleanName(($(".sheet-cm-detail .cm-detail-title") || {}).textContent);
        var p2 = null;
        try { var arr = read(LS_POSTS, []); for (var i = 0; i < (arr || []).length; i++) { if (arr[i] && cleanName(arr[i].title) === title) { p2 = arr[i]; break; } } } catch (e) { }
        if (p2 && cleanName(p2.host)) host = cleanName(p2.host);
        var uid2 = resolveUidByName(host);
        var chip2 = renderAuthorChip({ name: host, uid: uid2, size: "sm" });
        var rest2 = txt.slice(host.length);
        dmeta.innerHTML = chip2 + '<span class="ps-cm-rest">' + esc(rest2) + "</span>";
      }
    }
  }

  /* (4) 동네 맛집 — 가게 등록 · 영수증 후기 · 현장 확인 작성자 칩 */
  function decorateFood() {
    var list = document.getElementById("hl-food-list"); if (!list) return;
    var sm = storeMap();
    var rm = listMap(read(LS_REVIEWS, []), "id");
    var votes = read(LS_VOTES, {}); if (!votes || typeof votes !== "object") votes = {};

    $$(".hl-card[data-store-id]", list).forEach(function (card) {
      var sid = String(card.dataset.storeId || "");
      var st = sm[sid] || null;

      /* 가게 등록자 */
      var own = $(".hl-owner-line", card) || $(".hl-own-line", card);
      if (own && !own.querySelector(".ps-ac")) {
        var isMine = !!own.querySelector(".hl-mine-tag") || !!card.querySelector(".hl-mine-tag");
        var oName = st ? cleanName(st.ownerName) : cleanName(own.textContent).replace(/^등록\s*/, "");
        var oUid = st ? String(st.ownerId || "").trim() : "";
        if (isMine && oName === myName()) oUid = myId();
        var label = isMine ? "내 등록 · " : "등록 · ";
        own.innerHTML = '<span class="ps-owner-lbl">' + label + "</span>" + renderAuthorChip({ name: oName || "라이더", uid: oUid, size: "sm" });
      }

      /* 영수증 후기 작성자 */
      $$(".hl-review[data-hl-review-id]", card).forEach(function (rv) {
        if (rv.querySelector(".ps-ac")) return;
        var by = $(".hl-rv-by", rv); if (!by) return;
        var r = rm[String(rv.dataset.hlReviewId || "")] || null;
        var name = r ? cleanName(r.byName) : cleanName(by.textContent);
        var uid = r ? String(r.byId || "").trim() : "";
        if (uid) {
          var info = resolveAuthor(uid, name);
          if (info && info.name) name = info.name;
          else if (uid === myId() && myName()) name = myName();
        }
        by.insertAdjacentHTML("beforebegin", renderAuthorChip({ name: name || "라이더", uid: uid, size: "sm" }));
        by.remove();
      });

      /* 현장 확인 참여 라이더 */
      if (!$(".ps-voters", card)) {
        var rec = votes[sid]; var arr = (rec && typeof rec === "object") ? Object.keys(rec).map(function (k) { var v = rec[k] || {}; return { uid: k, name: v.name, v: v.v }; }) : [];
        if (arr.length) {
          var chips = arr.slice(0, 3).map(function (v) { return renderAuthorChip({ name: v.name || "라이더", uid: v.uid, size: "xs" }); }).join("");
          var more = arr.length > 3 ? '<span class="ps-voters-more">+' + (arr.length - 3) + "명</span>" : "";
          var row = document.createElement("div");
          row.className = "ps-voters"; row.setAttribute("data-ps-store", sid);
          row.innerHTML = '<span class="ps-voters-k">현장 확인 ' + arr.length + "명</span>" + chips + more;
          var anchor = $(".hl-badges", card);
          if (anchor) anchor.insertAdjacentElement("afterend", row);
        }
      }
    });
  }

  /* (5) 현장 확인(교차인증) 시트 — 투표 라이더 칩 */
  var lastVoteStoreId = "";
  function decorateVoteSheet() {
    var wrap = $(".hw-vote-wrap"); if (!wrap) return;
    if ($(".ps-voters", wrap)) return;
    var sid = lastVoteStoreId;
    if (!sid) {
      try {
        var title = (($(".sheet-head h2, .sheet-title, .sheet h2") || {}).textContent || "").split("·")[0].trim();
        var st = read(LS_STORES, []) || [];
        for (var i = 0; i < st.length; i++) { if (st[i] && cleanName(st[i].name) === title) { sid = String(st[i].id); break; } }
      } catch (e) { }
    }
    if (!sid) return;
    var votes = read(LS_VOTES, {}) || {};
    var rec = votes[sid]; if (!rec || typeof rec !== "object") return;
    var arr = Object.keys(rec).map(function (k) { var v = rec[k] || {}; return { uid: k, name: v.name, v: v.v }; });
    if (!arr.length) return;
    var row = document.createElement("div");
    row.className = "ps-voters"; row.id = "ps-vote-people"; row.setAttribute("data-ps-store", sid);
    row.innerHTML = '<span class="ps-voters-k">참여 라이더 ' + arr.length + "명</span>" +
      arr.map(function (v) { return renderAuthorChip({ name: v.name || "라이더", uid: v.uid, size: "xs" }); }).join("");
    var info = $(".hw-vote-info", wrap);
    if (info) info.insertAdjacentElement("afterend", row); else wrap.insertBefore(row, wrap.firstChild);
  }

  /* (6) 안전 제보(사건·사고·도로 위험) — 제보자 칩 */
  function decorateHazard() {
    var list = document.getElementById("hazard-active-list"); if (!list) return;
    var hm = listMap(read(LS_HAZARDS, []), "id");
    $$(".hazard-row[data-hazard-id]", list).forEach(function (row) {
      if (row.querySelector(".ps-ac")) return;
      var h = hm[String(row.dataset.hazardId || "")] || null;
      if (!h) return;
      var sm = $(".tr-main > small", row); if (!sm) return;
      var raw = String(sm.textContent || "");
      var cut = raw.indexOf(" · ");
      var rest = cut >= 0 ? raw.slice(cut) : "";
      var nm = cleanName(h.name) || "라이더";
      var uid = String(h.from || "").trim();
      if (uid && uid === myId()) nm = myName() || nm;
      sm.innerHTML = renderAuthorChip({ name: nm, uid: uid, size: "xs" }) + '<span class="ps-hz-rest">' + esc(rest) + "</span>";
    });
  }

  /* (7) 채팅 메시지 — 작성자 칩 */
  function decorateChat() {
    var list = document.getElementById("chat-list"); if (!list) return;
    if ($(".tc-head", list)) return; /* 거래 채팅방은 별도 처리 */
    var S = myS(); var msgs = [];
    try { if (S && S.backend && Array.isArray(S.backend.messages)) msgs = S.backend.messages; } catch (e) { }
    var mmap = {}; for (var i = 0; i < msgs.length; i++) { var m = msgs[i]; if (m && m.id != null) mmap[String(m.id)] = m; }

    $$(".msg-row[data-msg-id]", list).forEach(function (row) {
      var m = mmap[String(row.dataset.msgId || "")] || null;
      var mine = row.classList.contains("mine") || !!(m && m.mine);
      var nameEl = $(".msg-name", row);
      if (!nameEl && mine) {
        /* 지역 글 전용 방: 앱이 내 메시지 명줄을 생략 → 작성자 칩 줄을 직접 붙인다 */
        var col = $(".msg-col", row); if (!col) return;
        nameEl = document.createElement("div"); nameEl.className = "msg-name msg-my-name";
        col.insertBefore(nameEl, col.firstChild);
      }
      if (!nameEl) return;
      if (nameEl.querySelector(".ps-ac")) return;
      var nm, uid;
      if (mine) { nm = myName() || cleanName(m && m.name) || "라이더"; uid = myId() || "me"; }
      else if (m) { nm = cleanName(m.name) || "라이더"; uid = String(m.from || "").trim(); }
      else { nm = cleanName(nameEl.textContent) || "라이더"; uid = ""; }
      var chip = renderAuthorChip({ name: nm, uid: uid, size: "xs" });
      if (mine) {
        var extras = Array.prototype.slice.call(nameEl.children);
        nameEl.innerHTML = '<span class="ps-ac-cap">내 계정</span>' + chip;
        extras.forEach(function (el) { try { if (el.className && String(el.className).indexOf("ps-ac") < 0) nameEl.appendChild(el); } catch (e) { } });
        return;
      }
      var btn = $(".msg-name-btn", nameEl);
      if (btn) { btn.insertAdjacentHTML("beforebegin", chip); btn.remove(); }
      else {
        var extras2 = Array.prototype.slice.call(nameEl.children);
        nameEl.innerHTML = chip;
        extras2.forEach(function (el) { try { if (el.className && String(el.className).indexOf("gu") < 0) nameEl.appendChild(el); } catch (e) { } });
      }
    });
  }

  function decorateAll() {
    try { decorateProfile(); } catch (e) { }
    try { decorateMarketCards(); } catch (e) { }
    try { decorateTradeChat(); } catch (e) { }
    try { decorateCommunity(); } catch (e) { }
    try { decorateFood(); } catch (e) { }
    try { decorateVoteSheet(); } catch (e) { }
    try { decorateHazard(); } catch (e) { }
    try { decorateChat(); } catch (e) { }
  }

  /* ───────────────────────────── 이벤트 위임 ───────────────────────────── */
  function onDocClickCapture(e) {
    var t = e.target;
    if (!t || !t.closest) return;

    /* 현장 확인 버튼 → 투표 시트 매칭용 store id 기억 */
    try { var vb = t.closest("[data-hl-vote]"); if (vb) lastVoteStoreId = String(vb.getAttribute("data-hl-vote") || ""); } catch (er) { }

    var ac = t.closest("[data-ps-ac]");
    if (ac) {
      e.preventDefault(); e.stopPropagation();
      var uid = ac.getAttribute("data-uid") || "", nm = ac.getAttribute("data-name") || "";
      try { if (window.ECON && typeof window.ECON.openMiniProfile === "function") window.ECON.openMiniProfile(uid, nm); } catch (er) { }
      return;
    }
    var un = t.closest("[data-ps-unlinked]");
    if (un) {
      e.preventDefault(); e.stopPropagation();
      toast("프로필 미연동 — 작성자 프로필이 없는 이전 기록이에요", "");
      return;
    }
  }
  function onDocKey(e) {
    if (e && e.key === "Escape") { closeCondPop(); try { var s = document.getElementById("ps-share-bg"); if (s) s.remove(); } catch (er) { } }
  }

  /* ───────────────────────────── 부팅 ───────────────────────────── */
  var started = false, timer = null;
  function start() {
    if (started) return; started = true;
    document.addEventListener("click", onDocClickCapture, true);
    document.addEventListener("keydown", onDocKey, true);
    decorateAll();
    try {
      var mo = new MutationObserver(function () {
        if (timer) return;
        timer = setTimeout(function () { timer = null; try { decorateAll(); } catch (e) { } }, 70);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) { }
    setInterval(function () { try { decorateAll(); } catch (e) { } }, 1500);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  /* 테스트/디버그 노출 */
  window.__profileShelfV43113 = {
    __v: VERSION, version: VERSION,
    renderAuthorChip: renderAuthorChip, resolveAuthor: resolveAuthor, mannerOf: mannerOf,
    decorateAll: decorateAll, openCondPop: openCondPop, openShareCard: openShareCard,
    getCtx: function () { return profileCtx; },
    _keys: { dir: LS_DIR, goods: LS_GOODS, stores: LS_STORES, reviews: LS_REVIEWS, votes: LS_VOTES, chats: LS_CHATS, hazards: LS_HAZARDS, posts: LS_POSTS }
  };
})();
