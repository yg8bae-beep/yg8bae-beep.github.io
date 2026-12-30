/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.75 — 커뮤니티 탭 (하단 커뮤니티 · 내부 3탭 [친구]|[채팅]|[게시판])
 *  · 게시판 3행: ① [친구|채팅|게시판] + [ⓘ] + [≡]  ② 언더라인 탭 [모임 · 후기 · 정비 · 직거래 ↗]
 *                ③ 검색·필터 1행  +  우하단 골드 FAB [글쓰기]
 *  · 게시판 3종: 모임·번개투어 / 내 바이크·투어 후기 / 정비 Q&A
 *  · 직거래는 동네 → 맥시멈장터에만 존재(중복 게시판 0) — [직거래 ↗] 탭은 맥시멈장터로 1탭 이동
 *  · 카드는 당근식 2~3줄(제목 + 메타 + 우측 상태 배지 1개) → 누르면 상세 시트(참석 체크 · 지도)
 *  · 라이더 전용 동호회(클럽) — 전업 라이더 모드에서만 · ⓘ 이용규칙 시트 안
 *  · 배달 지사·협력사 모집·홍보 필터 차단(모드 무관) — 게시물 즉시 삭제 + 계정 영구 정지 대상
 *  · Worker API 미배포 상태에서도 안전한 로컬/폴백 UX (기기 저장 글 · 서버 호출 실패 시 조용히 폴백)
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var LS_POSTS = "mxm_community_posts_v1";
  var LS_CLUBS = "mxm_community_clubs_v1";
  var LS_BLOCKED = "mxm_community_blocked_v1";
  var LS_HIDDEN = "mxm_community_hidden_v1";
  var LS_PROFILE = "mxm_community_profile_v1";

  var BOARDS = [
    { key: "meet", label: "모임", full: "모임 · 번개투어", desc: "참석 체크 · 정원 · 집합지", ph: "모임·지역 검색" },
    { key: "review", label: "후기", full: "내 바이크 · 투어 후기", desc: "사진 · 도장 · 도움돼요", ph: "후기·바이크 검색" },
    { key: "qa", label: "정비", full: "정비 Q&A", desc: "질문 · 답변 · 정답 채택", ph: "증상·부품 검색" },
  ];
  var MARKET_TAB = { key: "market", label: "직거래", full: "맥시멈장터", desc: "동네 → 맥시멈장터" };
  var FILTERS = ["전체", "서울", "경기", "초보환영", "야간", "주말"];
  var REPORT_REASONS = [
    { value: "agency", label: "광고·모집 홍보 (즉시 숨김 · 영구 정지 대상)" },
    { value: "spam", label: "스팸·도배" }, { value: "abuse", label: "욕설·괴롭힘" },
    { value: "fraud", label: "사기·허위 거래" }, { value: "etc", label: "기타" },
  ];
  var AGENCY_RE = /(지사|협력사|모집\s*(공고|중|합니다|해요)|홍보\s*(글|합니다|해요)|영업\s*(활동|모집)|지사\s*모집|센터\s*모집|기사\s*모집|팀장\s*모집|수수료\s*0\s*보장|고수익\s*보장)/;

  var state = { open: false, board: "meet", filter: "전체", q: "", writing: false, onlyMine: false };

  function R() { return window.__rider || null; }
  function A() { return (window.__rider && window.__rider.actions) || {}; }
  function toast(m, t) { try { if (R() && R().toast) return R().toast(m, t || ""); } catch (e) {} }
  function sfx(k) { try { if (A().sfx) return A().sfx(k || "tick"); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function lget(k, d) { try { var raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : d; } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function mode() { try { return (window.__riderTour && window.__riderTour.getMode()) || "casual"; } catch (e) { return "casual"; } }
  function isDeliveryRole() { try { var m = (window.DualMode77 && window.DualMode77.mode) ? window.DualMode77.mode() : "casual"; return m === "delivery"; } catch (e) { return false; } }
  function myNick() {
    try {
      var s = R().getState();
      var n = (s && s.profile && s.profile.name) || "";
      n = String(n).trim(); if (n) return n.slice(0, 12);
    } catch (e) {}
    var p = lget(LS_PROFILE, null); if (p && p.nick) return p.nick;
    return "나";
  }
  function nowAgo(ts) {
    var d = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (d < 60) return "방금"; if (d < 3600) return Math.floor(d / 60) + "분 전"; if (d < 86400) return Math.floor(d / 3600) + "시간 전"; return Math.floor(d / 86400) + "일 전";
  }
  function boardKeys() { var o = {}; BOARDS.forEach(function (b) { o[b.key] = 1; }); return o; }
  function boardOf(key) {
    for (var i = 0; i < BOARDS.length; i += 1) if (BOARDS[i].key === key) return BOARDS[i];
    return BOARDS[0];
  }
  function startOfDay(ts) { var d = new Date(+ts || Date.now()); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function fmtMeetWhen(ts) {
    if (!ts) return "";
    var d = new Date(+ts); if (isNaN(d.getTime())) return "";
    var hh = String(d.getHours()); if (hh.length < 2) hh = "0" + hh;
    var mm = String(d.getMinutes()); if (mm.length < 2) mm = "0" + mm;
    var dayDiff = Math.round((startOfDay(+ts) - startOfDay(Date.now())) / 86400000);
    var day = dayDiff === 0 ? "오늘" : (dayDiff === 1 ? "내일" : (d.getMonth() + 1) + "/" + d.getDate());
    return day + " " + hh + ":" + mm;
  }

  function seedPosts() {
    var t = Date.now();
    return [
      { id: "lp_meet_1", board: "meet", title: "한강 야간 번개투어 — 뚝섬 → 잠실", body: "오늘 저녁 뚝섬유원지역 2번 출구 집합. 안전장비 필수, 선두질주 금지. 초보환영!", region: "서울", tags: ["야간", "초보환영"], host: "한강라이더", meetAt: t + 4 * 3600 * 1000, cap: 8, going: ["한강라이더", "바람의아들", "송파쏘렌토", "잠실러너", "오금스쿠터"], place: "뚝섬유원지역 2번 출구", kind: "번개투어", status: "open", local: true, createdAt: t - 40 * 60 * 1000, cheers: 0, answers: 0 },
      { id: "lp_meet_2", board: "meet", title: "남양주 와인딩 입문 모임 — 북한강 루트", body: "주말 오전 9시, 와인딩 입문자 대상 정규 모임. 2시간 코스, 카페 한 곳 경유.", region: "경기", tags: ["주말", "초보환영"], host: "북한강마스터", meetAt: t + 3 * 86400 * 1000, cap: 12, going: ["북한강마스터", "구리라이더", "남양주크루", "하남패밀리"], place: "양수역 공영주차장", kind: "모임", status: "open", local: true, createdAt: t - 5 * 3600 * 1000, cheers: 0, answers: 0 },
      { id: "lp_rev_1", board: "review", title: "양평 카페 투어 다녀왔습니다 (사진 없음 후기)", body: "북한강 루트로 다녀왔어요. 주말 오전이 한적하고 좋습니다. 총 160km, 연비 좋았어요.", region: "경기", tags: ["주말", "장거리"], host: "양평투어러", local: true, createdAt: t - 9 * 3600 * 1000, cheers: 12, answers: 0 },
      { id: "lp_qa_1", board: "qa", title: "오토바이 체인 소음 — 어떤 부품부터 봐야 할까요?", body: "저속에서 딸깍 소리가 납니다. 체인 장력·스프로킷 마모 중 어디부터 확인할까요?", region: "서울", tags: ["정비"], host: "초보라이더", local: true, createdAt: t - 2 * 3600 * 1000, cheers: 0, answers: 2 },
    ];
  }
  function allPosts() {
    var v = lget(LS_POSTS, null);
    if (!Array.isArray(v)) { v = seedPosts(); lset(LS_POSTS, v); return v; }
    /* v4.3.75: 직거래 게시판은 동네 → 맥시멈장터에만 — 커뮤니티에 남아 있는 옛 직거래 글은 정리 */
    var hasTrade = false;
    for (var i = 0; i < v.length; i += 1) if (v[i] && v[i].board === "trade") { hasTrade = true; break; }
    if (hasTrade) { v = v.filter(function (p) { return p && p.board !== "trade"; }); lset(LS_POSTS, v); }
    return v;
  }
  function savePosts(v) { lset(LS_POSTS, v); }
  function hiddenSet() { var h = lget(LS_HIDDEN, []); return Array.isArray(h) ? h : []; }
  function blockedSet() { var h = lget(LS_BLOCKED, []); return Array.isArray(h) ? h : []; }

  function seedClubs() {
    return [
      { id: "club_hangang", name: "한강 라이더스", region: "서울", members: 128, role: "방장", joined: true, desc: "한강·잠실·뚝섬 중심 주말 라이딩" },
      { id: "club_yangpyeong", name: "양평 카페 투어팀", region: "경기", members: 86, role: "", joined: false, desc: "북한강 카페 투어 코스 공유" },
      { id: "club_dawn", name: "새벽 커피헌터", region: "전국", members: 54, role: "", joined: false, desc: "일출 전 카페 스탬프 도장깨기" },
    ];
  }
  function clubs() { var v = lget(LS_CLUBS, null); if (!Array.isArray(v)) { v = seedClubs(); lset(LS_CLUBS, v); } return v; }
  function saveClubs(v) { lset(LS_CLUBS, v); }

  /* ─────────────────────────── 렌더 ─────────────────────────── */
  function ensureHost() {
    var host = document.getElementById("community-home");
    if (host) return host;
    var wrap = document.getElementById("chat-community");
    if (!wrap) return null;
    host = document.createElement("div");
    host.id = "community-home";
    host.className = "community-home hidden";
    host.setAttribute("aria-label", "라이더 커뮤니티 게시판");
    wrap.appendChild(host);
    host.addEventListener("click", onClick);
    host.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var c = e.target && e.target.closest && e.target.closest("[data-cm-open]");
      if (c) { e.preventDefault(); detailSheet(c.dataset.cmOpen); }
    });
    return host;
  }
  function visiblePosts() {
    if (isDeliveryRole()) return [];
    var hid = hiddenSet(), blk = blockedSet();
    var q = state.q.trim().toLowerCase();
    var keys = boardKeys();
    return allPosts().filter(function (p) {
      if (!p || !keys[p.board]) return false;
      if (hid.indexOf(p.id) >= 0) return false;
      if (blk.indexOf(p.host) >= 0) return false;
      if (p.board !== state.board) return false;
      if (state.filter !== "전체") {
        if (state.filter === "서울" || state.filter === "경기") { if (p.region !== state.filter) return false; }
        else if ((p.tags || []).indexOf(state.filter) < 0) return false;
      }
      if (q && (String(p.title) + " " + String(p.body) + " " + String(p.host)).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }
  function boardCounts() {
    var out = {}; var all = allPosts(); var hid = hiddenSet();
    BOARDS.forEach(function (b) { out[b.key] = all.filter(function (p) { return p.board === b.key && hid.indexOf(p.id) < 0; }).length; });
    return out;
  }
  function meetParts(p) {
    var going = (p.going || []).length, cap = +p.cap || 0, left = Math.max(0, cap - going);
    var joined = (p.going || []).indexOf(myNick()) >= 0;
    return { going: going, cap: cap, left: left, joined: joined };
  }
  function statusBadge(p) {
    if (p.board === "meet") { var m = meetParts(p); return '<span class="cm-badge ' + (m.left > 0 ? "open" : "closed") + '">' + (m.left > 0 ? "모집중" : "마감") + '</span>'; }
    if (p.board === "qa") return '<span class="cm-badge soft">답변 ' + (+p.answers || 0) + '</span>';
    if (p.board === "review") return '<span class="cm-badge soft">도움 ' + (+p.cheers || 0) + '</span>';
    return "";
  }
  /* 당근식 2~3줄 카드: 제목 + 우측 배지 1개 / 메타 1줄 / 한 줄 보조 */
  function cardHTML(p) {
    var sub = "";
    var third = "";
    if (p.board === "meet") {
      var mt = meetParts(p);
      sub = [fmtMeetWhen(p.meetAt), p.place || "", mt.going + "/" + mt.cap + "명"].filter(Boolean).join(" · ");
      third = esc(p.host || "") + " · " + nowAgo(p.createdAt || Date.now()) + ((p.tags || []).length ? " · " + esc((p.tags || []).map(function (t) { return "#" + t; }).join(" ")) : "");
    } else {
      sub = esc(p.host || "") + " · " + nowAgo(p.createdAt || Date.now()) + (p.region ? " · " + esc(p.region) : "");
      third = esc(String(p.body || "").replace(/\s+/g, " "));
    }
    return '<article class="cm-card" data-cm-id="' + esc(p.id) + '" data-cm-open="' + esc(p.id) + '" tabindex="0" role="button" aria-label="' + esc(p.title) + ' 상세 보기">' +
      '<div class="cm-card-title-row"><h3 class="cm-title">' + esc(p.title) + '</h3>' + statusBadge(p) + '</div>' +
      '<div class="cm-card-sub">' + sub + '</div>' +
      (third ? '<div class="cm-card-meta">' + third + '</div>' : "") +
      '</article>';
  }
  function render() {
    var host = ensureHost(); if (!host) return;
    if (isDeliveryRole()) { host.classList.add("hidden"); host.innerHTML = ""; return; }
    var isBoard = false;
    try { var s = R().getState(); isBoard = s && s.ccView === "board"; } catch (e) {}
    host.classList.toggle("hidden", !isBoard);
    if (!isBoard) return;
    /* v4.3.75: 게시판에서는 친구·채팅 목록/헤더를 완전히 숨긴다 (app.js hideChat 이 friends-list 를 되살리는 것까지 차단) */
    ["#friends-list", "#cc-list", "#cc-invite-hub"].forEach(function (sel) { var el = document.querySelector(sel); if (el) el.classList.add("hidden"); });
    document.querySelectorAll(".cc-search-row, .cc-tab-row, #cc-topic-chips").forEach(function (el) { el.classList.add("hidden"); });
    if (state.board !== "meet" && state.board !== "review" && state.board !== "qa") state.board = "meet";
    var posts = visiblePosts();
    var bTab = boardOf(state.board);
    var tabs = '<div class="cm-tabs" role="tablist" aria-label="게시판 — 모임 · 후기 · 정비 · 직거래">' + BOARDS.map(function (b) {
      return '<button class="cm-tab' + (b.key === state.board ? " on" : "") + '" type="button" role="tab" aria-selected="' + (b.key === state.board ? "true" : "false") + '" data-cm-board="' + b.key + '">' + esc(b.label) + '</button>';
    }).join("") + '<button class="cm-tab cm-tab-market" type="button" role="tab" aria-selected="false" data-cm-goto-market="1" aria-label="직거래 — 동네 맥시멈장터로 이동">직거래 <span class="cm-tab-arrow" aria-hidden="true">↗</span></button></div>';
    var opts = FILTERS.map(function (f) { return '<option value="' + esc(f) + '"' + (f === state.filter ? " selected" : "") + '>' + esc(f) + '</option>'; }).join("");
    var tools = '<div class="cm-tools-row"><input class="cm-search" id="cm-search" type="search" placeholder="' + esc(bTab.ph) + '" value="' + esc(state.q) + '" aria-label="' + esc(bTab.full) + ' 검색" autocomplete="off"><select class="cm-filter-select" id="cm-filter" aria-label="지역·태그 필터">' + opts + '</select></div>';
    var cards = posts.length ? posts.map(cardHTML).join("") : '<div class="cm-empty"><b>아직 글이 없어요</b><span>첫 글을 남겨 보세요</span></div>';
    var fab = '<button class="cm-fab" type="button" data-cm-write="1" aria-label="글쓰기 — 새 글 작성"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>글쓰기</span></button>';
    host.innerHTML = tabs + tools + '<div class="cm-list" id="cm-list" role="list">' + cards + '</div>' + fab;

    var inp = host.querySelector("#cm-search");
    if (inp) inp.addEventListener("input", function () { state.q = inp.value; var pos = inp.selectionStart; render(); var n2 = document.getElementById("cm-search"); if (n2) { n2.focus(); try { n2.setSelectionRange(pos, pos); } catch (e) {} } });
    var sel = host.querySelector("#cm-filter");
    if (sel) sel.addEventListener("change", function () { state.filter = FILTERS.indexOf(sel.value) >= 0 ? sel.value : "전체"; sfx("tick"); render(); });
  }

  /* ─────────────────────────── 시트들 ─────────────────────────── */
  function openSheetSafe(opts) {
    var a = A();
    if (a && typeof a.openSheet === "function") { try { return a.openSheet(opts); } catch (e) {} }
    return null;
  }
  function findPost(id) { var all = allPosts(); for (var i = 0; i < all.length; i += 1) if (all[i].id === id) return all[i]; return null; }

  function toggleJoin(id) {
    var p = findPost(id); if (!p) return null;
    p.going = p.going || []; var me = myNick(); var i = p.going.indexOf(me);
    if (i >= 0) { p.going.splice(i, 1); toast("참석을 취소했어요"); }
    else if (p.going.length >= (+p.cap || 50)) { toast("정원이 찼어요 — 대기 신청은 다음 업데이트에서 열려요", "err"); return null; }
    else { p.going.push(me); toast("참석 체크 완료! 모임에서 만나요", "ok"); sfx("confirm"); }
    var all = allPosts(); all.forEach(function (x) { if (x.id === p.id) x.going = p.going; }); savePosts(all); render();
    return p;
  }
  function bumpCheer(id) {
    var all = allPosts(); all.forEach(function (x) { if (x.id === id) x.cheers = (+x.cheers || 0) + 1; }); savePosts(all); sfx("tick"); render();
  }
  function detailSheet(id) {
    if (isDeliveryRole()) return;
    var p = findPost(id); if (!p) return;
    var b = boardOf(p.board);
    var tags = (p.tags || []).map(function (t) { return '<span class="cm-tag">#' + esc(t) + '</span>'; }).join("");
    var extra = "";
    if (p.board === "meet") {
      var mt = meetParts(p);
      extra = '<div class="cm-detail-meet">' +
        '<div class="cm-meet-meta"><span class="cm-badge jm ' + (mt.left > 0 ? "open" : "closed") + '">' + (mt.left > 0 ? "모집중" : "마감") + '</span><span>' + esc(p.kind || "모임") + ' · ' + esc(p.place || "") + '</span></div>' +
        '<div class="cm-detail-meet-sub cm-meet-sub">정원 ' + mt.cap + '명 · 참석 ' + mt.going + '명 · ' + mt.left + '자리 남음</div>' +
        ((p.meetAt) ? '<div class="cm-detail-when">' + esc(fmtMeetWhen(p.meetAt)) + '</div>' : "") +
        '<div class="cm-meet-btns"><button class="cm-btn cm-btn-gold" type="button" data-cm-join="' + esc(p.id) + '">' + (mt.joined ? "참석 취소" : "참석 체크") + '</button>' +
        '<button class="cm-btn" type="button" data-cm-navi="' + esc(p.id) + '">지도</button></div></div>';
    } else if (p.board === "review") {
      extra = '<div class="cm-foot-row"><button class="cm-btn cm-btn-sm" type="button" data-cm-cheer="' + esc(p.id) + '">도움돼요 ' + (+p.cheers || 0) + '</button></div>';
    } else if (p.board === "qa") {
      extra = '<div class="cm-foot-row"><span>답변 ' + (+p.answers || 0) + '</span><span>도움돼요 ' + (+p.cheers || 0) + '</span></div>';
    }
    var body = '<div class="cm-detail">' +
      '<div class="cm-detail-top"><span class="cm-badge">' + esc(b.label) + '</span>' + (p.local ? '<span class="cm-badge local">이 기기 저장</span>' : '') + '</div>' +
      '<h2 class="cm-detail-title">' + esc(p.title) + '</h2>' +
      '<div class="cm-detail-meta">' + esc(p.host || "") + ' · ' + nowAgo(p.createdAt || Date.now()) + (p.region ? ' · ' + esc(p.region) : '') + '</div>' +
      '<p class="cm-detail-body">' + esc(p.body || "") + '</p>' +
      (tags ? '<div class="cm-tags">' + tags + '</div>' : '') + extra +
      '<div class="cm-detail-foot"><button class="cm-link" type="button" data-cm-report="' + esc(p.id) + '">신고</button><i>·</i><button class="cm-link" type="button" data-cm-block="' + esc(p.id) + '">차단</button><i>·</i><button class="cm-link" type="button" data-cm-policy="1">운영정책</button></div>' +
      '</div>';
    openSheetSafe({
      title: "게시글", desc: "", sheetClass: "sheet-cm-detail", body: body,
      onMount: function (el, close) {
        var joinBtn = el.querySelector("[data-cm-join]");
        if (joinBtn) joinBtn.addEventListener("click", function () {
          var up = toggleJoin(id); if (!up) return;
          var mt2 = meetParts(up);
          joinBtn.textContent = mt2.joined ? "참석 취소" : "참석 체크";
          var badge = el.querySelector(".cm-badge.jm"); if (badge) { badge.textContent = mt2.left > 0 ? "모집중" : "마감"; badge.className = "cm-badge jm " + (mt2.left > 0 ? "open" : "closed"); }
          var sub = el.querySelector(".cm-detail-meet-sub"); if (sub) sub.textContent = "정원 " + mt2.cap + "명 · 참석 " + mt2.going + "명 · " + mt2.left + "자리 남음";
        });
        var naviBtn = el.querySelector("[data-cm-navi]");
        if (naviBtn) naviBtn.addEventListener("click", function () { try { if (window.__riderTour && window.__riderTour.openNaviHub) window.__riderTour.openNaviHub(); } catch (e) {} });
        var cheerBtn = el.querySelector("[data-cm-cheer]");
        if (cheerBtn) cheerBtn.addEventListener("click", function () { bumpCheer(id); var q = findPost(id); cheerBtn.textContent = "도움돼요 " + (+(q && q.cheers) || 0); });
        var rep = el.querySelector("[data-cm-report]");
        if (rep) rep.addEventListener("click", function () { close(); reportSheet(id); });
        var blk = el.querySelector("[data-cm-block]");
        if (blk) blk.addEventListener("click", function () { var p2 = findPost(id); if (p2) { var bl = blockedSet(); if (bl.indexOf(p2.host) < 0) bl.push(p2.host); lset(LS_BLOCKED, bl); toast(p2.host + "님을 차단했어요 — 이 회원의 글이 내 화면에서 숨겨져요", "ok"); } close(); render(); });
        var pol = el.querySelector("[data-cm-policy]");
        if (pol) pol.addEventListener("click", function () { close(); policySheet(); });
      },
    });
  }

  function gotoMarket() {
    try { sfx("tick"); } catch (e) {}
    state.open = false;
    var host = document.getElementById("community-home"); if (host) host.classList.add("hidden");
    try { var tb = document.querySelector('.tab-btn[data-screen="neighborhood"]'); if (tb) tb.click(); } catch (e) {}
    var go = function () {
      try { var mt = document.querySelector('#hl-seg button[data-hl-tab="used"]'); if (mt) mt.click(); } catch (e) {}
      try { var sc = document.getElementById("screen-neighborhood"); if (sc && sc.scrollTo) sc.scrollTo(0, 0); } catch (e) {}
    };
    go();
    setTimeout(go, 60);
  }

  function writeSheet() {
    if (isDeliveryRole()) return;
    var bTab = boardOf(state.board);
    var body = '<div class="cm-write">' +
      '<div class="cm-write-board">' + esc(bTab.full) + '</div>' +
      '<label class="tour-lbl" for="cm-w-title">제목</label><input class="tour-input" id="cm-w-title" type="text" maxlength="40" placeholder="제목 (2~40자)">' +
      '<label class="tour-lbl" for="cm-w-body">내용</label><textarea class="tour-input cm-textarea" id="cm-w-body" maxlength="500" rows="4" placeholder="내용을 적어 주세요 (10~500자)"></textarea>' +
      '<label class="cm-ack"><input type="checkbox" id="cm-w-ack"> <span>운영정책 동의 — 욕설·광고·외부 모집 글 금지 · 전화번호는 자동으로 가려져요</span></label>' +
      '<button class="cm-btn cm-btn-gold cm-btn-block" type="button" id="cm-w-save">등록</button>' +
      '<p class="tour-note">이 기기에만 저장돼요 (커뮤니티 서버 연결 전) · 계좌번호·송금 유도·광고·모집은 등록할 수 없어요</p></div>';
    openSheetSafe({
      title: "글쓰기", desc: "", sheetClass: "sheet-cm-write", body: body,
      onMount: function (el, close) {
        el.querySelector("#cm-w-save").addEventListener("click", function () {
          var title = el.querySelector("#cm-w-title").value.trim();
          var text = el.querySelector("#cm-w-body").value.trim();
          var ack = el.querySelector("#cm-w-ack").checked;
          if (title.length < 2 || title.length > 40) { toast("제목은 2~40자로 적어 주세요", "err"); return; }
          if (text.length < 10) { toast("내용은 10자 이상 적어 주세요", "err"); return; }
          if (!ack) { toast("운영정책 동의에 체크해 주세요", "err"); return; }
          if (AGENCY_RE.test(title + " " + text)) { toast("상업적 광고·외부 모집·홍보 글은 등록할 수 없어요 — 게시물 삭제 + 계정 영구 정지 대상", "err"); sfx("err"); return; }
          if (/\d{2,4}[-\s]?\d{2,4}[-\s]?\d{3,4}/.test(title + " " + text) && /(계좌|송금|입금|이체)/.test(title + " " + text)) { toast("계좌번호·송금 유도는 등록할 수 없어요", "err"); return; }
          var masked = text.replace(/\b(01[016789])[-.\s]?(\d{3,4})[-.\s]?(\d{4})\b/g, "$1-****-$3");
          var all = allPosts(); var _pid = "lp_" + Date.now().toString(36);
          all.unshift({ id: _pid, board: state.board, title: title, body: masked, region: state.filter === "서울" || state.filter === "경기" ? state.filter : "서울", tags: state.filter !== "전체" && state.filter !== "서울" && state.filter !== "경기" ? [state.filter] : [], host: myNick(), local: true, createdAt: Date.now(), cheers: 0, answers: 0, cap: 8, going: [myNick()], place: "", kind: "모임", status: "open" });
          savePosts(all); try { if (A().noteCommunity) A().noteCommunity("board_post", "post:" + _pid); } catch (e0) {} close(); toast("글을 등록했어요 (이 기기에 저장)", "ok"); sfx("confirm"); render();
        });
      },
    });
  }
  function reportSheet(id) {
    var p = findPost(id); if (!p) return;
    var body = '<div class="cm-report"><p class="cm-report-sub">' + esc(p.title) + '</p>' + REPORT_REASONS.map(function (r) {
      return '<button class="cm-reason" type="button" data-cm-reason="' + r.value + '">' + esc(r.label) + '</button>';
    }).join("") + '<p class="tour-note">신고가 접수되면 운영자 검토 전까지 이 기기에서 즉시 숨겨져요 · 광고·모집 홍보 신고는 1건만으로 즉시 숨김 + 운영자 확인 후 영구 정지</p></div>';
    openSheetSafe({
      title: "신고하기", desc: "", sheetClass: "sheet-cm-report", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-cm-reason]").forEach(function (b) {
          b.addEventListener("click", function () {
            var h = hiddenSet(); if (h.indexOf(id) < 0) h.push(id); lset(LS_HIDDEN, h);
            close(); toast(b.dataset.cmReason === "agency" ? "광고·모집 홍보 신고 — 게시물을 즉시 숨겼어요" : "신고를 접수했어요 — 이 기기에서 숨겼어요", "ok"); render();
          });
        });
      },
    });
  }
  function moreSheet(id) {
    var p = findPost(id); if (!p) return;
    var body = '<div class="cm-more-sheet">' +
      '<button class="cm-reason" type="button" data-cm-more-act="report">신고하기</button>' +
      '<button class="cm-reason" type="button" data-cm-more-act="block">이 회원 차단 — ' + esc(p.host) + '</button>' +
      '<button class="cm-reason" type="button" data-cm-more-act="hide">내 화면에서 숨기기</button>' +
      (p.local ? '<button class="cm-reason danger" type="button" data-cm-more-act="del">내 글 삭제</button>' : '') +
      '</div>';
    openSheetSafe({
      title: "게시물 관리", desc: "", sheetClass: "sheet-cm-more", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-cm-more-act]").forEach(function (b) {
          b.addEventListener("click", function () {
            var act = b.dataset.cmMoreAct; close();
            if (act === "report") { reportSheet(id); return; }
            if (act === "block") { var bl = blockedSet(); if (bl.indexOf(p.host) < 0) bl.push(p.host); lset(LS_BLOCKED, bl); toast(p.host + "님의 글·댓글이 내 화면에서 숨겨졌어요", "ok"); render(); return; }
            if (act === "hide") { var h = hiddenSet(); if (h.indexOf(id) < 0) h.push(id); lset(LS_HIDDEN, h); toast("내 화면에서 숨겼어요"); render(); return; }
            if (act === "del") { var all = allPosts().filter(function (x) { return x.id !== id; }); savePosts(all); toast("글을 삭제했어요"); render(); return; }
          });
        });
      },
    });
  }
  /* ⓘ 이용규칙 시트 — 예전 노란 경고 박스 + 운영정책 + 동호회 입구를 여기로 모았다 */
  function policySheet() {
    /* v4.3.119 모드 분리 — 라이더 커뮤니티 이용규칙 / 배달 커뮤니티 이용규칙 */
    var casual = mode() !== "delivery";
    var myClub = clubs().filter(function (c) { return c.joined; })[0] || null;
    var clubBlock = casual
      ? '<div class="cm-club-strip"><button class="cm-club-chip" type="button" data-cm-club="' + (myClub ? esc(myClub.id) : "") + '"><b>내 동호회</b><span>' + (myClub ? esc(myClub.name) + (myClub.role ? ' (' + esc(myClub.role) + ')' : '') : '아직 없어요') + '</span> ›</button><button class="cm-club-find" type="button" data-cm-club-find="1">＋ 동호회 찾기</button></div>'
      : '';
    var _p1 = '<p><b>1. 결제·수수료 0원</b> — 직거래는 동네 → 맥시멈장터에서 회원 간 직접 만남 전용이에요. 결제 중개·에스크로·배송은 제공하지 않아요.</p>' +
      '<p><b>4. 개인정보</b> — 전화번호는 자동으로 가려지고, 계좌번호·송금 유도는 등록할 수 없어요. 구글 인증 계정만 글을 쓸 수 있어요.</p>';
    var body;
    if (casual) {
      body = '<div class="cm-policy">' +
        '<div class="cm-guide-notice"><b>라이더 커뮤니티</b> · 동호회는 라이더 모드에서 열려요 · 결제·수수료 0원 · 상업적 광고·외부 모집·홍보 글은 즉시 삭제 + 영구 정지</div>' +
        '<p><b>1. 결제·수수료 0원</b> — 직거래는 동네 → 맥시멈장터에서 회원 간 직접 만남 전용이에요. 결제 중개·에스크로·배송은 제공하지 않아요.</p>' +
        '<p><b>2. 상업적 광고·외부 모집·홍보 금지</b> — 모드와 무관하게 금지해요. 적발 시 게시물 즉시 삭제 + 계정 영구 정지.</p>' +
        '<p><b>3. 동호회는 라이더 전용</b> — 라이더 모드에서 동호회가 보이고, 다른 모드에서는 숨겨져요.</p>' +
        '<p><b>4. 개인정보</b> — 전화번호는 자동으로 가려지고, 계좌번호·송금 유도는 등록할 수 없어요. 구글 인증 계정만 글을 쓸 수 있어요.</p>' +
        '<p><b>5. 신고</b> — 서로 다른 회원 3명 신고 시 자동 임시 숨김, 운영자 검토 후 삭제·복구. 광고·모집 홍보 신고는 1건만으로 즉시 숨김.</p>' +
        '<div class="cm-guide-clubs"><b class="cm-guide-t">동호회</b>' + clubBlock + '</div>' +
        '</div>';
    } else {
      body = '<div class="cm-policy">' +
        '<div class="cm-guide-notice"><b>배달 커뮤니티</b> · 배달 지사·협력사 모집·홍보 글은 즉시 삭제 + 영구 정지 · 결제·수수료 0원</div>' +
        '<p><b>1. 결제·수수료 0원</b> — 직거래는 동네 → 맥시멈장터에서 회원 간 직접 만남 전용이에요. 결제 중개·에스크로·배송은 제공하지 않아요.</p>' +
        '<p><b>2. 배달 지사·협력사 모집·홍보 금지</b> — 적발 시 게시물 즉시 삭제 + 계정 영구 정지.</p>' +
        '<p><b>3. 공개 커뮤니티 안내</b> — 게시판·동호회·지역방·랭킹은 라이더 모드에서 열려요. 배달 모드에서는 친구·초대 링크로만 가입하는 지인 비공개 크루방을 이용해요.</p>' +
        '<p><b>4. 개인정보</b> — 전화번호는 자동으로 가려지고, 계좌번호·송금 유도는 등록할 수 없어요. 구글 인증 계정만 글을 쓸 수 있어요.</p>' +
        '<p><b>5. 신고</b> — 서로 다른 회원 3명 신고 시 자동 임시 숨김, 운영자 검토 후 삭제·복구. 지사·모집 홍보 신고는 1건만으로 즉시 숨김.</p>' +
        '</div>';
    }
    openSheetSafe({
      title: casual ? "라이더 커뮤니티 이용규칙" : "배달 커뮤니티 이용규칙", desc: "", sheetClass: "sheet-cm-policy", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-cm-club],[data-cm-club-find]").forEach(function (b) {
          b.addEventListener("click", function () { close(); setTimeout(function () { clubsSheet(); }, 50); });
        });
      },
    });
  }
  function clubsSheet(openId) {
    if (isDeliveryRole()) return;
    var list = clubs();
    var my = list.filter(function (c) { return c.joined; });
    var find = list.filter(function (c) { return !c.joined; });
    var clubCard = function (c) {
      return '<div class="cm-club-card' + (c.joined ? " on" : "") + '" data-club-id="' + esc(c.id) + '"><div class="cmc-main"><b>' + esc(c.name) + '</b><small>' + esc(c.region) + ' · 멤버 ' + (+c.members || 0) + '명 · ' + esc(c.desc || "") + '</small></div>' +
        (c.joined ? '<span class="cm-badge ok">가입됨' + (c.role ? ' · ' + esc(c.role) : '') + '</span>' : '<button class="cm-btn cm-btn-gold" type="button" data-cm-join-club="' + esc(c.id) + '">가입</button>') + '</div>';
    };
    var body = '<div class="cm-clubs">' +
      '<div class="cm-club-sec"><b>내 동호회</b>' + (my.length ? my.map(clubCard).join("") : '<div class="cm-empty"><span>가입한 동호회가 없어요</span></div>') + '</div>' +
      '<div class="cm-club-sec"><b>동호회 찾기</b>' + find.map(clubCard).join("") + '</div>' +
      '<button class="cm-btn cm-btn-ghost cm-btn-block" type="button" id="cm-club-create">＋ 새 동호회 만들기</button>' +
      '<p class="tour-note">동호회는 라이더 모드 전용이에요</p></div>';
    openSheetSafe({
      title: "라이더 동호회", desc: "", sheetClass: "sheet-cm-clubs", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-cm-join-club]").forEach(function (b) {
          b.addEventListener("click", function () {
            var arr = clubs(); arr.forEach(function (c) { if (c.id === b.dataset.cmJoinClub) { c.joined = true; c.role = c.role || "멤버"; } }); saveClubs(arr);
            toast("동호회에 가입했어요", "ok"); close(); setTimeout(function () { clubsSheet(); }, 40); render();
          });
        });
        var cr = el.querySelector("#cm-club-create");
        if (cr) cr.addEventListener("click", function () {
          var arr = clubs(); arr.push({ id: "club_" + Date.now().toString(36), name: "내 동호회 " + (arr.length + 1), region: "서울", members: 1, role: "방장", joined: true, desc: "새로 만든 동호회" }); saveClubs(arr);
          toast("동호회를 만들었어요 (이 기기에 저장)", "ok"); close(); setTimeout(function () { clubsSheet(); }, 40); render();
        });
      },
    });
  }

  /* ─────────────────────────── 이벤트 ─────────────────────────── */
  function onClick(e) {
    if (isDeliveryRole()) return;
    var t = e.target;
    var b;
    if ((b = t.closest("[data-cm-board]"))) { state.board = b.dataset.cmBoard; if (state.board !== "meet" && state.board !== "review" && state.board !== "qa") state.board = "meet"; sfx("tick"); render(); return; }
    if ((b = t.closest("[data-cm-goto-market]"))) { gotoMarket(); return; }
    if ((b = t.closest("[data-cm-open]"))) { detailSheet(b.dataset.cmOpen); return; }
    if ((b = t.closest("[data-cm-write]"))) { writeSheet(); return; }
    if ((b = t.closest("[data-cm-policy]"))) { policySheet(); return; }
    if ((b = t.closest("[data-cm-join]"))) { toggleJoin(b.dataset.cmJoin); return; }
    if ((b = t.closest("[data-cm-navi]"))) { var p3 = findPost(b.dataset.cmNavi); if (p3 && window.__riderTour && window.__riderTour.openNaviHub) { window.__riderTour.openNaviHub(); } return; }
    if ((b = t.closest("[data-cm-cheer]"))) { bumpCheer(b.dataset.cmCheer); return; }
    if ((b = t.closest("[data-cm-club-find]"))) { clubsSheet(); return; }
    if ((b = t.closest("[data-cm-club]"))) { clubsSheet(); return; }
    if ((b = t.closest("[data-cm-more]"))) { moreSheet(b.dataset.cmMore); return; }
    if ((b = t.closest("[data-cm-report]"))) { reportSheet(b.dataset.cmReport); return; }
    if ((b = t.closest("[data-cm-block]"))) { var p = findPost(b.dataset.cmBlock); if (p) { var bl = blockedSet(); if (bl.indexOf(p.host) < 0) bl.push(p.host); lset(LS_BLOCKED, bl); toast(p.host + "님을 차단했어요 — 이 회원의 글이 내 화면에서 숨겨져요", "ok"); render(); } return; }
  }

  /* 채팅 화면의 [친구]|[채팅]|[게시판] 탭 클릭을 가로채 게시판 렌더 */
  function bindTabs() {
    var seg = document.getElementById("cc-view-seg");
    if (!seg || seg.dataset.cmBound) return;
    seg.dataset.cmBound = "1";
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cc-view]"); if (!b) return;
      if (isDeliveryRole() && b.dataset.ccView !== "chat") return;
      if (b.dataset.ccView === "board") {
        try { R().state.ccView = "board"; } catch (err) {}
        var fl = document.getElementById("friends-list"); if (fl) fl.classList.add("hidden");
        var cl = document.getElementById("cc-list"); if (cl) cl.classList.add("hidden");
        ["#cc-invite-hub", ".cc-search-row", "#cc-topic-chips", ".cc-tab-row"].forEach(function (sel) { var el = document.querySelector(sel); if (el) el.classList.add("hidden"); });
        seg.querySelectorAll("[data-cc-view]").forEach(function (x) { var on = x.dataset.ccView === "board"; x.classList.toggle("on", on); x.setAttribute("aria-selected", on ? "true" : "false"); });
        state.open = true; render();
      } else {
        var host = document.getElementById("community-home"); if (host) host.classList.add("hidden");
        state.open = false;
      }
    }, true);
    // app.js 자체 전환 후에도 게시판 상태 유지
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cc-view]"); if (!b) return;
      setTimeout(function () {
        try { if (R().getState().ccView !== "board") { var h = document.getElementById("community-home"); if (h) h.classList.add("hidden"); } } catch (err) {}
      }, 30);
    });
  }
  function bindInfo() {
    var btn = document.getElementById("cc-info-btn");
    if (!btn || btn.dataset.cmBound) return;
    btn.dataset.cmBound = "1";
    btn.addEventListener("click", function (e) { try { e.stopPropagation(); } catch (err) {} policySheet(); });
  }

  var inited = false;
  function init() {
    bindTabs(); bindInfo();
    if (inited) return; inited = true;
    try { document.body.dataset.role = isDeliveryRole() ? "delivery" : "casual"; } catch (e) {}
    // 탭 라벨(커뮤니티) 확인 · 게시판 탭 존재 보장
    var seg = document.getElementById("cc-view-seg");
    if (seg && !seg.querySelector('[data-cc-view="board"]')) {
      var b = document.createElement("button");
      b.className = "cc-view-btn"; b.type = "button"; b.setAttribute("role", "tab"); b.dataset.ccView = "board"; b.setAttribute("aria-selected", "false"); b.textContent = "게시판";
      seg.appendChild(b); seg.classList.add("seg-3");
    }
    ensureHost();
    window.addEventListener("resize", function () { if (state.open) render(); });
    var _lastRole = isDeliveryRole() ? "delivery" : "casual";
    setInterval(function () { try { var _r = isDeliveryRole() ? "delivery" : "casual"; if (_r !== _lastRole) { _lastRole = _r; try { document.body.dataset.role = _r; } catch (e0) {} if (_r === "delivery") { try { R().state.ccView = "chat"; } catch (e1) {} var h = document.getElementById("community-home"); if (h) { h.classList.add("hidden"); h.innerHTML = ""; } } render(); } var s = R().getState(); if (s.screen === "chat" && s.ccView === "board" && _lastRole !== "delivery" && !state.open) { state.open = true; render(); } } catch (e) {} }, 1500);
  }
  window.__mxmCommunity = {
    init: init, render: render, state: function () { return state; },
    setBoard: function (k) { if (isDeliveryRole()) return; state.board = k; render(); },
    setFilter: function (f) { if (isDeliveryRole()) return; state.filter = f; render(); },
    setQuery: function (q) { if (isDeliveryRole()) return; state.q = q; render(); },
    allPosts: allPosts, savePosts: savePosts, visiblePosts: visiblePosts,
    boards: function () { return BOARDS.map(function (b) { return { key: b.key, label: b.label, full: b.full }; }); },
    detailSheet: detailSheet, gotoMarket: gotoMarket, toggleJoin: toggleJoin,
    writeLocal: function (title, body, extra) { var all = allPosts(); var _pid = "lp_" + Date.now().toString(36); all.unshift(Object.assign({ id: _pid, board: state.board, title: title, body: body, host: myNick(), local: true, createdAt: Date.now(), cheers: 0, answers: 0, tags: [], region: "서울" }, extra || {})); savePosts(all); try { if (A().noteCommunity) A().noteCommunity("board_post", "post:" + _pid); } catch (e0) {} render(); return all[0]; },
    isAgencyText: function (t) { return AGENCY_RE.test(String(t || "")); },
    clubs: clubs, saveClubs: saveClubs, clubsSheet: clubsSheet, writeSheet: writeSheet, reportSheet: reportSheet, policySheet: policySheet,
    hiddenSet: hiddenSet, blockedSet: blockedSet, boardCounts: boardCounts,
  };
  (function wait() {
    if (window.__rider && window.__rider.getState) { init(); return; }
    setTimeout(wait, 150);
  })();
  document.addEventListener("DOMContentLoaded", function () { setTimeout(function () { try { init(); } catch (e) {} }, 400); });
})();
