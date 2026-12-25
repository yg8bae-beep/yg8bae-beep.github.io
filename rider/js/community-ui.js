/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.70 — 커뮤니티 탭 통합 (하단 채팅→커뮤니티 · 내부 3탭 [친구]|[채팅]|[게시판])
 *  · 4대 보드: 모임·번개투어 / 내 바이크·투어 후기 / 정비 Q&A / 회원 간 직거래(수수료 0)
 *  · 일반 라이더 전용 동호회(클럽) — 배달 라이더 모드에서는 미노출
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
    { key: "qa", label: "정비 Q&A", full: "정비 Q&A", desc: "질문 · 답변 · 정답 채택", ph: "증상·부품 검색" },
    { key: "trade", label: "직거래", full: "회원 간 직거래", desc: "직접 만남 전용 · 수수료 0원", ph: "부품·장비 검색" },
  ];
  var FILTERS = ["전체", "서울", "경기", "초보환영", "야간", "주말"];
  var REPORT_REASONS = [
    { value: "agency", label: "지사·모집 홍보 (즉시 숨김 · 영구 정지 대상)" },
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

  function seedPosts() {
    var t = Date.now();
    return [
      { id: "lp_meet_1", board: "meet", title: "한강 야간 번개투어 — 뚝섬 → 잠실", body: "오늘 19:30 뚝섬유원지역 2번 출구 집합. 안전장비 필수, 선두질주 금지. 초보환영!", region: "서울", tags: ["야간", "초보환영"], host: "한강라이더", meetAt: t + 4 * 3600 * 1000, cap: 8, going: ["한강라이더", "바람의아들", "송파쏘렌토", "잠실러너", "오금스쿠터"], place: "뚝섬유원지역 2번 출구", kind: "번개투어", status: "open", local: true, createdAt: t - 40 * 60 * 1000, cheers: 0, answers: 0 },
      { id: "lp_meet_2", board: "meet", title: "남양주 와인딩 입문 모임 — 북한강 루트", body: "주말 오전 9시, 와인딩 입문자 대상 정규 모임. 2시간 코스, 카페 한 곳 경유.", region: "경기", tags: ["주말", "초보환영"], host: "북한강마스터", meetAt: t + 3 * 86400 * 1000, cap: 12, going: ["북한강마스터", "구리라이더", "남양주크루", "하남패밀리"], place: "양수역 공영주차장", kind: "모임", status: "open", local: true, createdAt: t - 5 * 3600 * 1000, cheers: 0, answers: 0 },
      { id: "lp_rev_1", board: "review", title: "양평 카페 투어 다녀왔습니다 (사진 없음 후기)", body: "북한강 루트로 다녀왔어요. 주말 오전이 한적하고 좋습니다. 총 160km, 연비 좋았어요.", region: "경기", tags: ["주말", "장거리"], host: "양평투어러", local: true, createdAt: t - 9 * 3600 * 1000, cheers: 12, answers: 0 },
      { id: "lp_qa_1", board: "qa", title: "오토바이 체인 소음 — 어떤 부품부터 봐야 할까요?", body: "저속에서 딸깍 소리가 납니다. 체인 장력·스프로킷 마모 중 어디부터 확인할까요?", region: "서울", tags: ["정비"], host: "초보라이더", local: true, createdAt: t - 2 * 3600 * 1000, cheers: 0, answers: 2 },
      { id: "lp_trade_1", board: "trade", title: "미사용 탑박스 45L (직접 만남 · 송파)", body: "개봉만 한 탑박스입니다. 송파구 오금동에서 직접 만나 거래해요. 결제·배송 중개 없음.", region: "서울", tags: ["직거래"], host: "오금탑박스", local: true, createdAt: t - 70 * 60 * 1000, cheers: 0, answers: 0 },
    ];
  }
  function allPosts() {
    var v = lget(LS_POSTS, null);
    if (!Array.isArray(v)) { v = seedPosts(); lset(LS_POSTS, v); }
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
    return host;
  }
  function visiblePosts() {
    var hid = hiddenSet(), blk = blockedSet();
    var q = state.q.trim().toLowerCase();
    return allPosts().filter(function (p) {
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
  function cardHTML(p) {
    var b = BOARDS.filter(function (x) { return x.key === p.board; })[0] || BOARDS[0];
    var tags = (p.tags || []).map(function (t) { return '<span class="cm-tag">#' + esc(t) + '</span>'; }).join("");
    var extra = "";
    if (p.board === "meet") {
      var left = Math.max(0, (+p.cap || 0) - (p.going || []).length);
      extra = '<div class="cm-meet-meta"><span class="cm-badge ' + (left > 0 ? "open" : "closed") + '">' + (left > 0 ? "모집중" : "마감") + '</span><span>' + esc(p.kind || "모임") + ' · ' + esc(p.place || "") + '</span></div>' +
        '<div class="cm-meet-sub">정원 ' + (+p.cap || 0) + '명 · 참석 ' + (p.going || []).length + '명 · ' + left + '자리 남음</div>' +
        '<div class="cm-meet-btns"><button class="cm-btn cm-btn-gold" type="button" data-cm-join="' + esc(p.id) + '">' + ((p.going || []).indexOf(myNick()) >= 0 ? "참석 취소" : "참석 체크") + '</button>' +
        '<button class="cm-btn" type="button" data-cm-navi="' + esc(p.id) + '">지도</button></div>';
    }
    if (p.board === "trade") extra = '<div class="cm-trade-note">직접 만남 전용 · 수수료 0원 · 앱 밖 거래 (결제·배송 중개 없음)</div>';
    if (p.board === "qa") extra = '<div class="cm-foot-row"><span>답변 ' + (+p.answers || 0) + '</span><span>도움돼요 ' + (+p.cheers || 0) + '</span></div>';
    if (p.board === "review") extra = '<div class="cm-foot-row"><button class="cm-btn cm-btn-sm" type="button" data-cm-cheer="' + esc(p.id) + '">도움돼요 ' + (+p.cheers || 0) + '</button></div>';
    return '<article class="cm-card" data-cm-id="' + esc(p.id) + '">' +
      '<div class="cm-card-top"><span class="cm-badge">' + esc(b.label) + '</span>' + (p.local ? '<span class="cm-badge local">이 기기 저장</span>' : '') +
      '<button class="cm-more" type="button" data-cm-more="' + esc(p.id) + '" aria-label="더보기 — 신고 · 차단">⋮</button></div>' +
      '<h3 class="cm-title">' + esc(p.title) + '</h3>' +
      '<p class="cm-body">' + esc(p.body) + '</p>' +
      '<div class="cm-tags">' + tags + '</div>' + extra +
      '<div class="cm-author"><span class="cm-av" aria-hidden="true">' + esc(String(p.host || "?").slice(0, 1)) + '</span><b>' + esc(p.host) + '</b>' +
      '<span class="cm-verified">구글 인증</span><span class="cm-time">' + nowAgo(p.createdAt || Date.now()) + '</span></div>' +
      '<div class="cm-police"><button class="cm-link" type="button" data-cm-report="' + esc(p.id) + '">신고</button><i>·</i><button class="cm-link" type="button" data-cm-block="' + esc(p.id) + '">차단</button><i>·</i><button class="cm-link" type="button" data-cm-policy="1">운영정책</button></div>' +
      '</article>';
  }
  function render() {
    var host = ensureHost(); if (!host) return;
    var isBoard = false;
    try { var s = R().getState(); isBoard = s && s.ccView === "board"; } catch (e) {}
    host.classList.toggle("hidden", !isBoard);
    if (!isBoard) return;
    var m = mode();
    var casual = m !== "delivery";
    var counts = boardCounts();
    var posts = visiblePosts();
    var bTab = BOARDS.filter(function (b) { return b.key === state.board; })[0] || BOARDS[0];
    var myClub = clubs().filter(function (c) { return c.joined; })[0] || null;
    var clubStrip = casual
      ? '<div class="cm-club-strip"><button class="cm-club-chip" type="button" data-cm-club="' + (myClub ? esc(myClub.id) : "") + '"><b>내 동호회</b><span>' + (myClub ? esc(myClub.name) + (myClub.role ? ' (' + esc(myClub.role) + ')' : '') : '아직 없어요') + '</span> ›</button><button class="cm-club-find" type="button" data-cm-club-find="1">＋ 동호회 찾기</button></div>'
      : '';
    var tabs = '<div class="cm-board-tabs" role="tablist" aria-label="게시판 — 모임 · 후기 · 정비 Q&A · 직거래">' + BOARDS.map(function (b) {
      return '<button class="cm-board-tab' + (b.key === state.board ? " on" : "") + '" type="button" role="tab" aria-selected="' + (b.key === state.board ? "true" : "false") + '" data-cm-board="' + b.key + '">' + esc(b.label) + ' <i>' + (counts[b.key] || 0) + '</i></button>';
    }).join("") + '</div>';
    var chips = '<div class="cm-chips" role="tablist" aria-label="필터">' + FILTERS.map(function (f) {
      return '<button class="cm-chip' + (f === state.filter ? " on" : "") + '" type="button" data-cm-filter="' + esc(f) + '" aria-pressed="' + (f === state.filter ? "true" : "false") + '">' + esc(f) + '</button>';
    }).join("") + '</div>';
    var search = '<div class="cm-search-row"><input class="cm-search" id="cm-search" type="search" placeholder="' + esc(bTab.ph) + '" value="' + esc(state.q) + '" aria-label="' + esc(bTab.full) + ' 검색"></div>';
    var head = '<div class="cm-board-head"><div class="cm-bh-main"><b>' + esc(bTab.full) + '</b><small>' + esc(bTab.desc) + '</small></div><button class="cm-btn cm-btn-gold" type="button" data-cm-write="1">+ 글쓰기</button></div>';
    var cards = posts.length ? posts.map(cardHTML).join("") : '<div class="cm-empty"><b>아직 글이 없어요</b><span>첫 글을 남겨 보세요</span></div>';
    var notice = '<div class="cm-notice"><b>일반 라이더 커뮤니티</b> · ' + (casual ? '동호회는 일반 라이더 모드에서 열려요' : '배달 모드에서는 동호회가 숨겨져요') + ' · 결제·수수료 0원 · 지사·협력사 모집·홍보 글은 즉시 삭제 + 영구 정지</div>';
    host.innerHTML = notice + clubStrip + tabs + head + search + chips + '<div class="cm-list" id="cm-list">' + cards + '</div>';

    var inp = host.querySelector("#cm-search");
    if (inp) inp.addEventListener("input", function () { state.q = inp.value; var pos = inp.selectionStart; render(); var n2 = document.getElementById("cm-search"); if (n2) { n2.focus(); try { n2.setSelectionRange(pos, pos); } catch (e) {} } });
  }

  /* ─────────────────────────── 시트들 ─────────────────────────── */
  function openSheetSafe(opts) {
    var a = A();
    if (a && typeof a.openSheet === "function") { try { return a.openSheet(opts); } catch (e) {} }
    return null;
  }
  function findPost(id) { var all = allPosts(); for (var i = 0; i < all.length; i += 1) if (all[i].id === id) return all[i]; return null; }

  function writeSheet() {
    var bTab = BOARDS.filter(function (b) { return b.key === state.board; })[0] || BOARDS[0];
    var body = '<div class="cm-write">' +
      '<div class="cm-write-board">' + esc(bTab.full) + '</div>' +
      '<label class="tour-lbl" for="cm-w-title">제목</label><input class="tour-input" id="cm-w-title" type="text" maxlength="40" placeholder="제목 (2~40자)">' +
      '<label class="tour-lbl" for="cm-w-body">내용</label><textarea class="tour-input cm-textarea" id="cm-w-body" maxlength="500" rows="4" placeholder="내용을 적어 주세요 (10~500자)"></textarea>' +
      '<label class="cm-ack"><input type="checkbox" id="cm-w-ack"> <span>운영정책 동의 — 욕설·광고·지사 모집 글 금지 · 전화번호는 자동으로 가려져요</span></label>' +
      '<button class="cm-btn cm-btn-gold cm-btn-block" type="button" id="cm-w-save">등록</button>' +
      '<p class="tour-note">이 기기에만 저장돼요 (커뮤니티 서버 연결 전) · 계좌번호·송금 유도·지사 모집은 등록할 수 없어요</p></div>';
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
          if (AGENCY_RE.test(title + " " + text)) { toast("배달 지사·협력사 모집·홍보 글은 등록할 수 없어요 — 게시물 삭제 + 계정 영구 정지 대상", "err"); sfx("err"); return; }
          if (/\d{2,4}[-\s]?\d{2,4}[-\s]?\d{3,4}/.test(title + " " + text) && /(계좌|송금|입금|이체)/.test(title + " " + text)) { toast("계좌번호·송금 유도는 등록할 수 없어요", "err"); return; }
          var masked = text.replace(/\b(01[016789])[-.\s]?(\d{3,4})[-.\s]?(\d{4})\b/g, "$1-****-$3");
          var all = allPosts();
          all.unshift({ id: "lp_" + Date.now().toString(36), board: state.board, title: title, body: masked, region: state.filter === "서울" || state.filter === "경기" ? state.filter : "서울", tags: state.filter !== "전체" && state.filter !== "서울" && state.filter !== "경기" ? [state.filter] : [], host: myNick(), local: true, createdAt: Date.now(), cheers: 0, answers: 0, cap: 8, going: [myNick()], place: "", kind: "모임", status: "open" });
          savePosts(all); close(); toast("글을 등록했어요 (이 기기에 저장)", "ok"); sfx("confirm"); render();
        });
      },
    });
  }
  function reportSheet(id) {
    var p = findPost(id); if (!p) return;
    var body = '<div class="cm-report"><p class="cm-report-sub">' + esc(p.title) + '</p>' + REPORT_REASONS.map(function (r) {
      return '<button class="cm-reason" type="button" data-cm-reason="' + r.value + '">' + esc(r.label) + '</button>';
    }).join("") + '<p class="tour-note">신고가 접수되면 운영자 검토 전까지 이 기기에서 즉시 숨겨져요 · 지사·모집 홍보 신고는 1건만으로 즉시 숨김 + 운영자 확인 후 영구 정지</p></div>';
    openSheetSafe({
      title: "신고하기", desc: "", sheetClass: "sheet-cm-report", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-cm-reason]").forEach(function (b) {
          b.addEventListener("click", function () {
            var h = hiddenSet(); if (h.indexOf(id) < 0) h.push(id); lset(LS_HIDDEN, h);
            close(); toast(b.dataset.cmReason === "agency" ? "지사·모집 홍보 신고 — 게시물을 즉시 숨겼어요" : "신고를 접수했어요 — 이 기기에서 숨겼어요", "ok"); render();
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
  function policySheet() {
    var body = '<div class="cm-policy">' +
      '<p><b>1. 결제·수수료 0원</b> — 직거래는 회원 간 직접 만남 전용이에요. 결제 중개·에스크로·배송은 제공하지 않아요.</p>' +
      '<p><b>2. 배달 지사·협력사 모집·홍보 금지</b> — 모드와 무관하게 금지해요. 적발 시 게시물 즉시 삭제 + 계정 영구 정지.</p>' +
      '<p><b>3. 동호회는 일반 라이더 전용</b> — 배달 라이더 모드에서는 동호회가 보이지 않아요.</p>' +
      '<p><b>4. 개인정보</b> — 전화번호는 자동으로 가려지고, 계좌번호·송금 유도는 등록할 수 없어요. 구글 인증 계정만 글을 쓸 수 있어요.</p>' +
      '<p><b>5. 신고</b> — 서로 다른 회원 3명 신고 시 자동 임시 숨김, 운영자 검토 후 삭제·복구. 지사·모집 홍보 신고는 1건만으로 즉시 숨김.</p></div>';
    openSheetSafe({ title: "커뮤니티 운영정책", desc: "", sheetClass: "sheet-cm-policy", body: body });
  }
  function clubsSheet(openId) {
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
      '<p class="tour-note">동호회는 일반 라이더 모드 전용이에요 · 배달 모드에서는 열리지 않아요</p></div>';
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
    var t = e.target;
    var b;
    if ((b = t.closest("[data-cm-board]"))) { state.board = b.dataset.cmBoard; sfx("tick"); render(); return; }
    if ((b = t.closest("[data-cm-filter]"))) { state.filter = b.dataset.cmFilter; sfx("tick"); render(); return; }
    if ((b = t.closest("[data-cm-write]"))) { writeSheet(); return; }
    if ((b = t.closest("[data-cm-more]"))) { moreSheet(b.dataset.cmMore); return; }
    if ((b = t.closest("[data-cm-report]"))) { reportSheet(b.dataset.cmReport); return; }
    if ((b = t.closest("[data-cm-block]"))) { var p = findPost(b.dataset.cmBlock); if (p) { var bl = blockedSet(); if (bl.indexOf(p.host) < 0) bl.push(p.host); lset(LS_BLOCKED, bl); toast(p.host + "님을 차단했어요 — 이 회원의 글이 내 화면에서 숨겨져요", "ok"); render(); } return; }
    if ((b = t.closest("[data-cm-policy]"))) { policySheet(); return; }
    if ((b = t.closest("[data-cm-cheer]"))) { var all = allPosts(); all.forEach(function (x) { if (x.id === b.dataset.cmCheer) x.cheers = (+x.cheers || 0) + 1; }); savePosts(all); sfx("tick"); render(); return; }
    if ((b = t.closest("[data-cm-join]"))) {
      var p2 = findPost(b.dataset.cmJoin); if (!p2) return;
      p2.going = p2.going || []; var me = myNick(); var i = p2.going.indexOf(me);
      if (i >= 0) { p2.going.splice(i, 1); toast("참석을 취소했어요"); }
      else if (p2.going.length >= (+p2.cap || 50)) { toast("정원이 찼어요 — 대기 신청은 다음 업데이트에서 열려요", "err"); return; }
      else { p2.going.push(me); toast("참석 체크 완료! 모임에서 만나요", "ok"); sfx("confirm"); }
      var all2 = allPosts(); all2.forEach(function (x) { if (x.id === p2.id) { x.going = p2.going; } }); savePosts(all2); render(); return;
    }
    if ((b = t.closest("[data-cm-navi]"))) { var p3 = findPost(b.dataset.cmNavi); if (p3 && window.__riderTour && window.__riderTour.openNaviHub) { window.__riderTour.openNaviHub(); } return; }
    if ((b = t.closest("[data-cm-club-find]"))) { clubsSheet(); return; }
    if ((b = t.closest("[data-cm-club]"))) { clubsSheet(); return; }
  }

  /* 채팅 화면의 [친구]|[채팅]|[게시판] 탭 클릭을 가로채 게시판 렌더 */
  function bindTabs() {
    var seg = document.getElementById("cc-view-seg");
    if (!seg || seg.dataset.cmBound) return;
    seg.dataset.cmBound = "1";
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cc-view]"); if (!b) return;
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

  var inited = false;
  function init() {
    if (inited) { bindTabs(); return; } inited = true;
    bindTabs();
    // 탭 라벨(커뮤니티) 확인 · 게시판 탭 존재 보장
    var seg = document.getElementById("cc-view-seg");
    if (seg && !seg.querySelector('[data-cc-view="board"]')) {
      var b = document.createElement("button");
      b.className = "cc-view-btn"; b.type = "button"; b.setAttribute("role", "tab"); b.dataset.ccView = "board"; b.setAttribute("aria-selected", "false"); b.textContent = "게시판";
      seg.appendChild(b); seg.classList.add("seg-3");
    }
    var host = ensureHost();
    window.addEventListener("resize", function () { if (state.open) render(); });
    setInterval(function () { try { var s = R().getState(); if (s.screen === "chat" && s.ccView === "board" && !state.open) { state.open = true; render(); } } catch (e) {} }, 1500);
  }
  window.__mxmCommunity = {
    init: init, render: render, state: function () { return state; },
    setBoard: function (k) { state.board = k; render(); },
    setFilter: function (f) { state.filter = f; render(); },
    setQuery: function (q) { state.q = q; render(); },
    allPosts: allPosts, savePosts: savePosts, visiblePosts: visiblePosts,
    writeLocal: function (title, body, extra) { var all = allPosts(); all.unshift(Object.assign({ id: "lp_" + Date.now().toString(36), board: state.board, title: title, body: body, host: myNick(), local: true, createdAt: Date.now(), cheers: 0, answers: 0, tags: [], region: "서울" }, extra || {})); savePosts(all); render(); return all[0]; },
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
