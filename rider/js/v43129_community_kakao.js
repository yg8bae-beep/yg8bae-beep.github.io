/* ═══════════════════════════════════════════════════════════════════════════
   v4.3.129 — 커뮤니티 > 친구  「카카오톡식 초슬림 1줄」 리디자인 (로컬 프로토타입 JS)
   · 앱 코드는 건드리지 않고, 친구 탭이 열린 동안(#screen-chat.k29-friends)에만
     #friends-list 안에 #k29-root 를 다시 그린다.
   · + 시트(6자리 초대코드 복사·입력·별명 검색) / 친구 프로필 시트(통화·콕·초대·삭제) / ≡ 메뉴 시트
   · 28자 uid(추천인 id)를 '내 초대코드'로 보여주던 버그 → 6자리 크루방 초대코드(S.room.code)만 표시
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.__K29) return;
  var VERSION = "4.3.129";
  var FAV_KEY = "rider_friends_fav_v1";

  /* ── 유틸 ─────────────────────────────────────────────────────────────── */
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function S() { try { return (W.__rider && W.__rider.state) || null; } catch (e) { return null; } }
  function A() { try { return (W.__rider && W.__rider.actions) || {}; } catch (e) { return {}; } }
  function toast(m, t) { try { var a = A(); if (a && typeof a.toast === "function") a.toast(m, t || ""); } catch (e) {} }
  function sfx(k) { try { var a = A(); if (a && typeof a.sfx === "function") a.sfx(k || "tick"); } catch (e) {} }
  function vib(n) { try { if (navigator.vibrate) navigator.vibrate(n || 6); } catch (e) {} }

  var IC = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    phone: '<path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z"/>',
    poke: '<circle cx="12" cy="12" r="3.4"/><path d="M12 3.6v2.6M12 17.8v2.6M3.6 12h2.6M17.8 12h2.6"/><path d="M6.3 6.3l1.8 1.8M15.9 15.9l1.8 1.8M17.7 6.3l-1.8 1.8M8.1 15.9l-1.8 1.8" opacity=".55"/>',
    userPlus: '<path d="M15 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 4 17.5V19"/><circle cx="9.5" cy="8" r="3.2"/><path d="M19 8v6M16 11h6"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l.8 12.4a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7"/><path d="M10 11v6M14 11v6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".8" fill="currentColor" stroke="none"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.9 2c-.9.6-1.5 1.1-1.5 2.1"/><circle cx="12" cy="16.6" r=".8" fill="currentColor" stroke="none"/>',
    ticket: '<path d="M4 8.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.2a2.3 2.3 0 0 0 0 4.6v1.2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.2a2.3 2.3 0 0 0 0-4.6z"/><path d="M14.5 7v10" stroke-dasharray="2 3"/>',
    tools: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2"/><circle cx="8.5" cy="17" r="2"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/><path d="M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11"/><path d="M12 14v4M8 21h8M9 18h6"/>'
  };
  function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[name] || "") + '</svg>';
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && W.isSecureContext) {
        return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
      }
    } catch (e) {}
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = D.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-1000px;left:0;opacity:0";
      D.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, ta.value.length);
      var ok = D.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function setMsg(el, text, cls) { if (!el) return; el.textContent = text || ""; el.className = "k29-msg" + (cls ? " " + cls : ""); }

  /* ── 상태 읽기 ────────────────────────────────────────────────────────── */
  function friends() { try { return (W.__rider && typeof W.__rider.getFriends === "function") ? (W.__rider.getFriends() || []) : []; } catch (e) { return []; } }
  function favList() { try { var a = JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); return Array.isArray(a) ? a.filter(function (x) { return typeof x === "string"; }) : []; } catch (e) { return []; } }
  function setFav(ref, on) {
    var cur = favList(), i = cur.indexOf(ref);
    if (on && i < 0) cur.unshift(ref);
    if (!on && i >= 0) cur.splice(i, 1);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(cur.slice(0, 200))); } catch (e) {}
  }
  function members() { var s = S(); return (s && s.state && Array.isArray(s.state.members)) ? s.state.members : []; }
  function memberOf(nick) {
    var m = members();
    for (var i = 0; i < m.length; i++) if (m[i] && !m[i].me && String(m[i].name || "") === String(nick || "")) return m[i];
    return null;
  }
  function statusOf(fr) {
    var m = memberOf(fr && fr.nickname);
    if (!m) return { key: "off", label: "오프라인", member: null };
    var bw = !!(m.driving || m.tripActive);
    return { key: bw ? "drive" : "rest", label: bw ? "운행 중" : "휴식", member: m };
  }
  function friendByRef(ref) {
    var fs = friends();
    for (var i = 0; i < fs.length; i++) if (fs[i] && fs[i].ref === ref) return fs[i];
    return null;
  }
  /* 6자리 '초대코드' = 지금 들어가 있는 크루방 코드 (지역 오픈채팅방 코드는 제외) */
  function crewCode() {
    var s = S(); if (!s) return null;
    var r = s.room; if (!r) return null;
    var code = String(r.code || "").toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return null;
    if (r.regionId || r.type === "region") return null;
    if (String(s.chatMode || "") !== "group") return null;
    return { code: code, name: String(r.name || "크루방") };
  }

  /* 원본 렌더에서 아바타·내 프로필·업데이트 정보를 읽는다 (figurine 썸네일 재사용) */
  function origRow(ref) {
    var rows = $$("#friends-list .fr-row[data-fr-ref]");
    for (var i = 0; i < rows.length; i++) if (rows[i].getAttribute("data-fr-ref") === ref) return rows[i];
    return null;
  }
  function avatarInner(fr) {
    var row = origRow(fr && fr.ref);
    var img = row ? row.querySelector(".fr-av img") : null;
    var ini = '<b>' + esc(String((fr && fr.nickname) || "?").slice(0, 1)) + '</b>';
    if (img && img.getAttribute("src")) return ini + '<img src="' + esc(img.getAttribute("src")) + '" alt="" loading="lazy" decoding="async">';
    return ini;
  }
  function meInfo() {
    var s = S() || {};
    var card = $("#friends-list .fr-me-card");
    function tx(sel) { var e = card && card.querySelector(sel); return e ? String(e.textContent || "").trim() : ""; }
    var nm = tx(".fr-me-nick") || String((s.profile && s.profile.name) || "라이더");
    var av = card ? card.querySelector(".fr-me-av img") : null;
    return { name: nm, title: tx(".fr-me-title"), status: tx(".fr-me-status"), avatar: av ? (av.getAttribute("src") || "") : "" };
  }
  function updates() {
    var out = [];
    $$("#friends-list .fr-upd-item[data-fr-upd]").forEach(function (b) { var n = b.getAttribute("data-fr-upd"); if (n) out.push(n); });
    return out;
  }

  /* ── 목록 렌더 ────────────────────────────────────────────────────────── */
  function rowHtml(fr, fav, isNew) {
    var st = statusOf(fr);
    var m = st.member;
    var stx = m ? String((m.home && m.home.statusText) || m.statusText || "").trim() : "";
    var sub = stx || [fr.region, fr.bike].filter(Boolean).join(" · ") || "라이더";
    var nick = String(fr.nickname || "라이더");
    return '<button type="button" class="k29-row" data-k29-open="' + esc(fr.ref) + '" aria-label="' + esc(nick + ", " + st.label + ", 프로필 열기") + '">' +
      '<span class="k29-av ' + st.key + '" aria-hidden="true">' + avatarInner(fr) + '</span>' +
      '<span class="k29-txt">' +
        '<span class="k29-name">' + (fav ? '<span class="k29-star" aria-hidden="true">★</span>' : '') + '<span>' + esc(nick) + '</span>' + (isNew ? '<i class="k29-newdot" aria-hidden="true"></i>' : '') + '</span>' +
        '<span class="k29-sub">' + esc(sub) + '</span>' +
      '</span>' +
      '<span class="k29-pill ' + st.key + '"><i></i>' + esc(st.label) + '</span>' +
    '</button>';
  }

  function buildHTML() {
    var list = friends().slice();
    var favs = favList();
    list.sort(function (a, b) {
      var fa = favs.indexOf(a.ref) >= 0 ? 0 : 1, fb = favs.indexOf(b.ref) >= 0 ? 0 : 1;
      if (fa !== fb) return fa - fb;
      return String(a.nickname || "").localeCompare(String(b.nickname || ""), "ko");
    });
    var me = meInfo();
    var upd = updates();
    var out = [];
    out.push('<div class="k29-me" id="k29-me" role="button" tabindex="0" aria-label="내 프로필 열기 — ' + esc(me.name) + '">' +
      '<span class="k29-av k29-av-me" aria-hidden="true">' +
        '<b>' + esc(me.name.slice(0, 1)) + '</b>' + (me.avatar ? '<img src="' + esc(me.avatar) + '" alt="" loading="lazy" decoding="async">' : '') +
      '</span>' +
      '<span class="k29-txt">' +
        '<span class="k29-name"><span>' + esc(me.name) + '</span></span>' +
        '<span class="k29-sub">' + esc([me.title, me.status].filter(Boolean).join(" · ") || "라이더") + '</span>' +
      '</span>' +
      '<button type="button" class="k29-dress" id="k29-me-dress" aria-label="내 꾸미기 열기">꾸미기</button>' +
    '</div>');
    out.push('<div class="k29-sec"><span>친구<b>' + list.length + '</b></span></div>');
    if (!list.length) {
      out.push('<div class="k29-empty"><b>아직 친구가 없어요</b><span>오른쪽 <b>＋</b>를 눌러 6자리 초대코드나 별명으로 친구를 추가해 보세요</span>' +
        '<button type="button" class="k29-empty-btn" data-k29-act="open-add">친구 추가</button></div>');
    } else {
      list.forEach(function (fr) { out.push(rowHtml(fr, favs.indexOf(fr.ref) >= 0, upd.indexOf(String(fr.nickname || "")) >= 0)); });
    }
    return out.join("");
  }

  var lastSig = "", busy = false;
  function isFriendsView() {
    var sc = D.getElementById("screen-chat"), fl = D.getElementById("friends-list");
    if (!sc || !fl) return false;
    return sc.classList.contains("chat-listview") && !fl.classList.contains("hidden");
  }
  function ensureHeader() {
    var head = D.querySelector("#screen-chat .cc-head.cc-head-tabs");
    if (!head) return;
    if (!D.getElementById("k29-add-btn")) {
      var b = D.createElement("button");
      b.id = "k29-add-btn"; b.type = "button"; b.className = "k29-ico-btn k29-add-btn";
      b.setAttribute("aria-label", "친구 추가 — 내 초대코드 복사 · 6자리 초대코드 입력");
      b.innerHTML = svg("plus");
      var tools = D.getElementById("cc-tools-btn");
      if (tools && tools.parentNode === head) head.insertBefore(b, tools); else head.appendChild(b);
    }
  }
  function render() {
    if (busy) return;
    var host = D.getElementById("friends-list"), sc = D.getElementById("screen-chat");
    if (!host || !sc) return;
    busy = true;
    try {
      var on = isFriendsView();
      sc.classList.toggle("k29-friends", on);
      if (!on) {
        host.classList.remove("k29-on");
        var old = D.getElementById("k29-root");
        if (old && old.parentNode) old.parentNode.removeChild(old);
        lastSig = "";
        return;
      }
      ensureHeader();
      host.classList.add("k29-on");
      var html = buildHTML();
      if (html === lastSig && host.querySelector("#k29-root")) return;
      var root = host.querySelector("#k29-root");
      if (!root) {
        root = D.createElement("div");
        root.id = "k29-root"; root.className = "k29-root";
        host.appendChild(root);
      }
      root.innerHTML = html;
      lastSig = html;
    } finally { busy = false; }
  }
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; try { render(); } catch (e) {} }, 24);
  }

  /* ── ＋ 친구 추가 시트 ────────────────────────────────────────────────── */
  function roomMates() {
    var fs = friends(), known = {};
    fs.forEach(function (f) { known[String(f.nickname || "")] = 1; });
    var out = [];
    members().forEach(function (m) {
      if (!m || m.me) return;
      var n = String(m.name || "").trim();
      if (!n || known[n]) return;
      if (out.indexOf(n) < 0) out.push(n);
    });
    return out.slice(0, 8);
  }
  function addSheetHTML() {
    var cc = crewCode();
    var codeBox;
    if (cc) {
      codeBox = '<section class="k29-box k29-box-code">' +
        '<div class="k29-box-h"><span class="k29-box-k">내 초대코드</span><span class="k29-box-room">' + esc(cc.name) + '</span></div>' +
        '<div class="k29-code-row"><b class="k29-code" id="k29-my-code">' + esc(cc.code) + '</b>' +
        '<button type="button" class="k29-btn k29-btn-ghost" id="k29-copy-btn" data-k29-act="copy-code" aria-label="내 초대코드 ' + esc(cc.code) + ' 복사">복사</button></div>' +
        '<p class="k29-box-sub">친구가 이 6자리를 넣으면 <b>' + esc(cc.name) + '</b> 크루방으로 들어와요</p>' +
        '<p class="k29-msg" id="k29-copy-msg" aria-live="polite"></p>' +
      '</section>';
    } else {
      codeBox = '<section class="k29-box k29-box-code">' +
        '<div class="k29-box-h"><span class="k29-box-k">내 초대코드</span></div>' +
        '<p class="k29-box-empty">아직 크루방이 없어서 6자리 초대코드가 없어요.<br>크루방을 만들면 바로 초대코드가 생겨요.</p>' +
        '<button type="button" class="k29-btn k29-btn-gold k29-btn-block" data-k29-act="open-room-sheet">크루방 만들기</button>' +
      '</section>';
    }
    var mates = roomMates();
    var matesBox = mates.length ? '<section class="k29-box" id="k29-mates-box"><div class="k29-box-h"><span class="k29-box-k">같은 방 라이더</span></div><div class="k29-chips">' +
      mates.map(function (n) {
        return '<button type="button" class="k29-chip" data-k29-act="add-room" data-nick="' + esc(n) + '"><b>＋</b>' + esc(n) + '</button>';
      }).join("") + '</div></section>' : '';
    return '<div class="k29-add">' + codeBox +
      '<section class="k29-box">' +
        '<div class="k29-box-h"><span class="k29-box-k">친구 초대코드 6자리 입력</span></div>' +
        '<div class="k29-code-row">' +
          '<input type="text" id="k29-code-input" class="k29-input k29-input-code" maxlength="300" placeholder="예: 3UM6NV" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="친구 초대코드 6자리 입력">' +
          '<button type="button" class="k29-btn k29-btn-gold" id="k29-code-btn" data-k29-act="join-code">친구 추가</button>' +
        '</div>' +
        '<p class="k29-msg" id="k29-code-msg" aria-live="polite"></p>' +
      '</section>' +
      '<section class="k29-box">' +
        '<div class="k29-box-h"><span class="k29-box-k">별명으로 찾기</span></div>' +
        '<div class="k29-code-row">' +
          '<input type="search" id="k29-nick-input" class="k29-input" maxlength="20" placeholder="별명 2자 이상" autocomplete="off" aria-label="별명으로 라이더 검색">' +
          '<button type="button" class="k29-btn k29-btn-ghost" id="k29-nick-btn" data-k29-act="search-nick">검색</button>' +
        '</div>' +
        '<p class="k29-msg" id="k29-nick-msg" aria-live="polite"></p>' +
        '<div class="k29-results" id="k29-search-res"></div>' +
      '</section>' + matesBox +
      '<div class="k29-foot">' +
        '<button type="button" class="k29-linkbtn" data-k29-act="invite-hub">초대 링크 · 내 QR · 추천인 등록</button>' +
        '<p class="k29-fine">배달 라이더 모드 · 지인 비공개 크루방만 이용할 수 있어요<br>친구 추가에는 별명·지역·바이크만 표시돼요 (이메일·전화번호 비공개)</p>' +
      '</div>' +
    '</div>';
  }
  function openAddSheet() {
    var a = A();
    if (typeof a.openSheet !== "function") return;
    a.openSheet({
      title: "친구 추가", hideTopClose: true, sheetClass: "k29-sheet k29-sheet-add",
      body: addSheetHTML(),
      onMount: function (el) {
        var ci = el.querySelector("#k29-code-input");
        if (ci) {
          ci.addEventListener("input", function () {
            var v = String(ci.value || "");
            if (v.indexOf("?") < 0 && !/https?:/i.test(v)) {
              var nv = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
              if (nv !== v) ci.value = nv;
            }
            setMsg(el.querySelector("#k29-code-msg"), "", "");
          });
          ci.addEventListener("keydown", function (e) {
            if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); submitCode(el); }
          });
        }
        var ni = el.querySelector("#k29-nick-input");
        if (ni) {
          ni.addEventListener("input", function () { setMsg(el.querySelector("#k29-nick-msg"), "", ""); });
          ni.addEventListener("keydown", function (e) {
            if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); searchNick(el); }
          });
        }
      }
    });
  }
  function submitCode(el) {
    var inp = el.querySelector("#k29-code-input"), msg = el.querySelector("#k29-code-msg");
    var raw = String((inp && inp.value) || "").trim();
    if (!raw) { setMsg(msg, "초대코드를 입력해 주세요", "err"); return; }
    var m = raw.match(/[?&](?:join|room)=([A-Za-z0-9]{4,8})/i);
    var code = m ? m[1].toUpperCase() : raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!m && code.length !== 6) { setMsg(msg, "초대코드는 영문·숫자 6자리예요 (예: 3UM6NV)", "err"); return; }
    setMsg(msg, "초대코드 확인 — 인증번호를 넣으면 크루방에 들어가요", "ok");
    closeSheetNow();
    var a = A();
    setTimeout(function () { try { if (typeof a.openJoinRoom === "function") a.openJoinRoom(m ? raw : code); } catch (e) {} }, 70);
  }
  function searchNick(el) {
    var inp = el.querySelector("#k29-nick-input"), msg = el.querySelector("#k29-nick-msg"), box = el.querySelector("#k29-search-res");
    var q = String((inp && inp.value) || "").trim();
    if (q.length < 2) { setMsg(msg, "별명을 2자 이상 입력해 주세요", "err"); return; }
    var a = A();
    if (typeof a.searchFriendsByNickname !== "function") { setMsg(msg, "검색을 사용할 수 없어요", "err"); return; }
    setMsg(msg, "검색 중…", "");
    Promise.resolve(a.searchFriendsByNickname(q)).then(function (list) {
      list = Array.isArray(list) ? list : [];
      if (!list.length) { if (box) box.innerHTML = ""; setMsg(msg, "'" + q + "' 별명을 찾지 못했어요", "err"); return; }
      setMsg(msg, list.length + "명 찾았어요 — [+ 추가]를 눌러요", "ok");
      if (box) box.innerHTML = list.map(function (r) {
        var nick = String(r.nickname || "라이더");
        var sub = [r.region || "", r.bike || ""].filter(Boolean).join(" · ") || "지역 미설정";
        return '<div class="k29-res">' +
          '<span class="k29-av" aria-hidden="true"><b>' + esc(nick.slice(0, 1)) + '</b></span>' +
          '<span class="k29-txt"><span class="k29-name"><span>' + esc(nick) + '</span></span><span class="k29-sub">' + esc(sub) + '</span></span>' +
          '<button type="button" class="k29-btn k29-btn-gold" data-k29-act="add-result" data-ref="' + esc(r.ref || ("nm:" + nick)) + '" data-nick="' + esc(nick) + '" data-region="' + esc(r.region || "") + '" data-bike="' + esc(r.bike || "") + '">+ 추가</button>' +
        '</div>';
      }).join("");
    }).catch(function () { setMsg(msg, "검색하지 못했어요 — 잠시 후 다시 시도해 주세요", "err"); });
  }

  /* ── 친구 프로필 시트 ─────────────────────────────────────────────────── */
  function openFriendSheet(ref) {
    var fr = friendByRef(ref);
    if (!fr) { toast("친구 정보를 찾을 수 없어요", "err"); return; }
    var a = A();
    if (typeof a.openSheet !== "function") return;
    var st = statusOf(fr);
    var m = st.member;
    var nick = String(fr.nickname || "라이더");
    var fav = favList().indexOf(ref) >= 0;
    var sub = [fr.region, fr.bike].filter(Boolean).join(" · ") || "라이더";
    var stx = m ? String((m.home && m.home.statusText) || m.statusText || "").trim() : "";
    var meta = '<span class="k29-prof-pill k29-pill ' + st.key + '"><i></i>' + esc(st.label) + '</span>' +
      (m ? '<span class="k29-prof-pill k29-pill">같은 방</span>' : '');
    var html = '<div class="k29-prof">' +
      '<div class="k29-prof-hero">' +
        '<span class="k29-prof-av ' + st.key + '" aria-hidden="true">' + avatarInner(fr) + '</span>' +
        '<span class="k29-prof-id"><b class="k29-prof-name">' + esc(nick) + '</b><span class="k29-prof-sub">' + esc(sub) + '</span></span>' +
        '<button type="button" class="k29-prof-fav' + (fav ? ' on' : '') + '" data-k29-act="fav" data-ref="' + esc(ref) + '" aria-pressed="' + (fav ? "true" : "false") + '" aria-label="' + (fav ? "즐겨찾기 해제" : "즐겨찾기 추가") + '">' + (fav ? "★" : "☆") + '</button>' +
      '</div>' +
      '<div class="k29-prof-meta">' + meta + '</div>' +
      (stx ? '<p class="k29-prof-status">' + esc(stx) + '</p>' : '') +
      '<div class="k29-prof-acts">' +
        '<button type="button" class="k29-pa k29-pa-call' + (m ? '' : ' is-off') + '" data-k29-act="call" data-ref="' + esc(ref) + '">' + svg("phone") + '<span>통화</span></button>' +
        '<button type="button" class="k29-pa' + (m ? '' : ' is-off') + '" data-k29-act="poke" data-ref="' + esc(ref) + '">' + svg("poke") + '<span>콕</span></button>' +
        '<button type="button" class="k29-pa" data-k29-act="invite" data-ref="' + esc(ref) + '">' + svg("userPlus") + '<span>초대</span></button>' +
        '<button type="button" class="k29-pa k29-pa-danger" data-k29-act="del" data-ref="' + esc(ref) + '" data-nick="' + esc(nick) + '">' + svg("trash") + '<span>삭제</span></button>' +
      '</div>' +
      (m ? '' : '<p class="k29-prof-note">통화·콕은 지금 같은 방에 있을 때 돼요</p>') +
      '<p class="k29-fine">친구 추가에는 별명·지역·바이크만 표시돼요 (이메일·전화번호 비공개)</p>' +
    '</div>';
    a.openSheet({ title: "친구 프로필", hideTopClose: true, sheetClass: "k29-sheet k29-sheet-friend", body: html });
  }

  /* ── ≡ 메뉴 시트 ──────────────────────────────────────────────────────── */
  function isDelivery() {
    try { return D.documentElement.dataset.riderMode === "delivery" || D.documentElement.dataset.mxcsDel === "1"; } catch (e) { return false; }
  }
  function openMenuSheet() {
    var a = A();
    if (typeof a.openSheet !== "function") return;
    var del = isDelivery();
    var items = [];
    items.push({ act: "menu-rules", icon: "info", t: "커뮤니티 이용규칙", s: del ? "배달 라이더 모드 · 지인 비공개 크루방 안내" : "커뮤니티 이용규칙 · 동호회 안내" });
    items.push({ act: "menu-help", icon: "help", t: "커뮤니티 도움말", s: "친구 · 채팅 사용법 한눈에 보기" });
    items.push({ act: "menu-invite", icon: "userPlus", t: "친구 초대 · 추천인 등록", s: "초대 링크 · 내 QR · 추천인 자동 연결" });
    if (W.TicketGift) items.push({ act: "menu-ticket", icon: "ticket", t: "행운 복권", s: "친구끼리 주고받는 무료 행운 복권" });
    if (!del) items.push({ act: "menu-rank", icon: "trophy", t: "랭킹", s: "전국 · 우리 동네 라이더 순위" });
    items.push({ act: "menu-tools", icon: "tools", t: "채팅 · 음성 도구", s: "소음제거 · 소리 · 프라이버시 · 라디오" });
    var html = '<div class="k29-menu">' + items.map(function (it) {
      return '<button type="button" class="k29-mitem" data-k29-act="' + it.act + '">' +
        '<span class="k29-mico" aria-hidden="true">' + svg(it.icon) + '</span>' +
        '<span class="k29-mtxt"><b>' + it.t + '</b><small>' + it.s + '</small></span>' +
        '<span class="k29-mgo" aria-hidden="true">›</span></button>';
    }).join("") +
      '<div class="k29-foot"><p class="k29-fine">' + (del ? '배달 라이더 모드 · 지인 비공개 크루방만 이용할 수 있어요' : '공개 커뮤니티는 일반 라이더 모드에서 열려요') + '</p></div>' +
    '</div>';
    a.openSheet({ title: "메뉴 · 안내", hideTopClose: true, sheetClass: "k29-sheet k29-sheet-menu", body: html });
  }

  function closeSheetNow() { try { var a = A(); if (typeof a.closeSheet === "function") a.closeSheet(); } catch (e) {} }
  function afterClose(fn) { closeSheetNow(); setTimeout(function () { try { fn(); } catch (e) {} }, 70); }

  /* ── 동작 처리 ────────────────────────────────────────────────────────── */
  function handleAct(el, e) {
    var act = el.getAttribute("data-k29-act") || "";
    var a = A();
    if (act === "open-add") { e.preventDefault(); e.stopPropagation(); sfx("tick"); openAddSheet(); return; }
    if (act === "copy-code") {
      e.preventDefault(); e.stopPropagation();
      var cc = crewCode();
      if (!cc) { toast("크루방을 만든 뒤 초대코드를 복사할 수 있어요", "err"); return; }
      copyText(cc.code).then(function (ok) {
        setMsg(D.getElementById("k29-copy-msg"), ok ? "초대코드 " + cc.code + " 복사 완료 — 친구에게 보내 주세요" : "복사하지 못했어요 — 코드를 길게 눌러 복사해 주세요", ok ? "ok" : "err");
        toast(ok ? "초대코드 " + cc.code + " 복사했어요" : "복사하지 못했어요", ok ? "ok" : "err");
      });
      return;
    }
    if (act === "join-code") { e.preventDefault(); e.stopPropagation(); var sh = el.closest(".sheet"); if (sh) submitCode(sh); return; }
    if (act === "search-nick") { e.preventDefault(); e.stopPropagation(); var sh2 = el.closest(".sheet"); if (sh2) searchNick(sh2); return; }
    if (act === "add-result") {
      e.preventDefault(); e.stopPropagation();
      var okAdd = true;
      try { okAdd = a.addFriend({ ref: el.getAttribute("data-ref"), nickname: el.getAttribute("data-nick") || "라이더", region: el.getAttribute("data-region") || "", bike: el.getAttribute("data-bike") || "" }); } catch (er) { okAdd = false; }
      if (okAdd) { el.disabled = true; el.textContent = "추가됨"; el.className = "k29-btn k29-btn-ghost"; try { W.__rider.refreshFriendsPanel(); } catch (er2) {} }
      return;
    }
    if (act === "add-room") {
      e.preventDefault(); e.stopPropagation();
      var nickR = el.getAttribute("data-nick") || "라이더";
      var okR = true;
      try { okR = a.addFriend({ ref: "nm:" + nickR, nickname: nickR, region: "", bike: "" }); } catch (er3) { okR = false; }
      if (okR) { el.disabled = true; el.innerHTML = '<b>✓</b>' + esc(nickR); el.style.opacity = ".55"; try { W.__rider.refreshFriendsPanel(); } catch (er4) {} }
      return;
    }
    if (act === "open-room-sheet") { e.preventDefault(); e.stopPropagation(); afterClose(function () { if (typeof a.openGroupRoomSheet === "function") a.openGroupRoomSheet(); }); return; }
    if (act === "invite-hub") { e.preventDefault(); e.stopPropagation(); afterClose(function () { if (typeof a.openInviteHubSheet === "function") a.openInviteHubSheet(); }); return; }
    if (act === "fav") {
      e.preventDefault(); e.stopPropagation();
      var refF = el.getAttribute("data-ref");
      var next = !(favList().indexOf(refF) >= 0);
      setFav(refF, next);
      el.classList.toggle("on", next);
      el.textContent = next ? "★" : "☆";
      el.setAttribute("aria-pressed", next ? "true" : "false");
      el.setAttribute("aria-label", next ? "즐겨찾기 해제" : "즐겨찾기 추가");
      try { W.__rider.refreshFriendsPanel(); } catch (er5) {}
      toast(next ? "즐겨찾기에 추가했어요" : "즐겨찾기에서 뺐어요", "ok");
      return;
    }
    if (act === "call" || act === "poke") {
      e.preventDefault(); e.stopPropagation();
      var fr = friendByRef(el.getAttribute("data-ref"));
      if (!fr) return;
      var st = statusOf(fr);
      if (!st.member) { toast(act === "call" ? "지금 같은 방에 있을 때 통화할 수 있어요" : "지금 같은 방에 있을 때 콕을 보낼 수 있어요", "err"); return; }
      if (act === "call") afterClose(function () { if (typeof a.startCallTo === "function") a.startCallTo(st.member); });
      else { if (typeof a.pokeMember === "function") { try { a.pokeMember(st.member.id || st.member.from, fr.nickname); } catch (er6) {} } }
      return;
    }
    if (act === "invite") {
      e.preventDefault(); e.stopPropagation();
      afterClose(function () {
        var s = S() || {};
        if (String(s.chatMode || "") === "group" && s.room && !s.room.regionId) { if (typeof a.openInviteSheet === "function") a.openInviteSheet(); }
        else if (typeof a.openGroupRoomSheet === "function") a.openGroupRoomSheet();
      });
      return;
    }
    if (act === "del") {
      e.preventDefault(); e.stopPropagation();
      var refD = el.getAttribute("data-ref"), nickD = el.getAttribute("data-nick") || "라이더";
      if (typeof a.openConfirm === "function") {
        a.openConfirm({
          title: "친구 삭제", message: esc(nickD) + "님을 친구에서 삭제할까요?", confirmText: "삭제", cancelText: "취소", danger: true,
          onConfirm: function () { closeSheetNow(); try { if (typeof a.removeFriend === "function") a.removeFriend(refD); } catch (er7) {} }
        });
      }
      return;
    }
    if (act === "menu-invite") { e.preventDefault(); e.stopPropagation(); afterClose(function () { if (typeof a.openInviteHubSheet === "function") a.openInviteHubSheet(); }); return; }
    if (act === "menu-rules") { e.preventDefault(); e.stopPropagation(); afterClose(function () { var b = D.getElementById("cc-info-btn"); if (b) b.click(); }); return; }
    if (act === "menu-help") { e.preventDefault(); e.stopPropagation(); afterClose(function () { var b = D.getElementById("og-qb-chat-list"); if (b) b.click(); else toast("도움말을 열 수 없어요", "err"); }); return; }
    if (act === "menu-ticket") {
      e.preventDefault(); e.stopPropagation();
      var tg = W.TicketGift;
      if (!tg) { toast("행운 복권을 열 수 없어요", "err"); return; }
      var stT = null; try { stT = tg.state ? tg.state() : null; } catch (er8) {}
      var lv = stT && stT.level || 1, xp = stT && stT.xp || 0;
      if (lv < 2) { toast(typeof tg.unlockText === "function" ? tg.unlockText(lv, xp) : "행운 복권은 Lv.2부터 열려요", "err"); return; }
      afterClose(function () { try { tg.ticketListSheet(); } catch (er9) {} });
      return;
    }
    if (act === "menu-rank") { e.preventDefault(); e.stopPropagation(); afterClose(function () { if (typeof a.openRankSheet === "function") a.openRankSheet(); }); return; }
    if (act === "menu-tools") { e.preventDefault(); e.stopPropagation(); afterClose(function () { if (typeof a.openChatToolsSheet === "function") a.openChatToolsSheet(); }); return; }
  }

  function openMyProfile() {
    try {
      if (W.ECON && typeof W.ECON.openMiniProfile === "function") { W.ECON.openMiniProfile("me"); return; }
      var a = A(); if (typeof a.openMiniProfile === "function") a.openMiniProfile("me");
    } catch (e) {}
  }
  function openDeco() {
    try {
      if (W.ECON && typeof W.ECON.openShop === "function") { W.ECON.openShop({ main: "deco" }); return; }
      var a = A(); if (typeof a.econOpenShop === "function") a.econOpenShop();
    } catch (e) {}
  }

  /* ── 전역 클릭(캡처) — 헤더 ＋/≡ · 내 프로필 · 친구 행 · 시트 버튼 ────── */
  D.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    if (t.closest("#k29-add-btn")) {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      sfx("tick"); vib(6); openAddSheet(); return;
    }
    if (isFriendsView() && t.closest("#cc-tools-btn")) {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      sfx("tick"); openMenuSheet(); return;
    }
    if (t.closest("#k29-me-dress")) {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      openDeco(); return;
    }
    if (t.closest("#k29-me")) {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      openMyProfile(); return;
    }
    var row = t.closest("[data-k29-open]");
    if (row) {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      sfx("tick"); vib(6); openFriendSheet(row.getAttribute("data-k29-open")); return;
    }
    var act = t.closest("[data-k29-act]");
    if (act) {
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      handleAct(act, e); return;
    }
  }, true);

  D.addEventListener("keydown", function (e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === "k29-me" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openMyProfile(); }
  }, true);

  /* 탭 전환([친구][채팅][게시판]) 직후 다시 그리기 */
  D.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (t && t.closest("[data-cc-view]")) { setTimeout(schedule, 40); setTimeout(schedule, 220); setTimeout(schedule, 600); }
  }, true);

  /* ── 관찰자 · 부트 ────────────────────────────────────────────────────── */
  function boot() {
    var host = D.getElementById("friends-list"), sc = D.getElementById("screen-chat");
    if (!host || !sc) { setTimeout(boot, 250); return; }
    try { new MutationObserver(schedule).observe(host, { childList: true }); } catch (e) {}
    try { new MutationObserver(schedule).observe(host, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
    try { new MutationObserver(schedule).observe(sc, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
    schedule();
    setInterval(function () { try { if (!pending) render(); } catch (e) {} }, 800);
  }
  boot();

  try {
    W.__K29 = {
      version: VERSION,
      render: function () { try { render(); } catch (e) {} },
      openAdd: openAddSheet, openMenu: openMenuSheet,
      openFriend: openFriendSheet,
      crewCode: function () { var c = crewCode(); return c ? c.code : ""; },
      isFriendsView: isFriendsView
    };
  } catch (e) {}
})();
