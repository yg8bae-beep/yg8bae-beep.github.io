

(function () {
  "use strict";
  var W = window, D = document;
  var VERSION = "4.3.113";
  if (W.__UXP113) return;

  function $(sel, root) { return (root || D).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || D).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function nfmt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function toast(m, t) { try { if (W.__rider && typeof W.__rider.toast === "function") W.__rider.toast(m, t || ""); } catch (e) {} }
  function rs() { try { return (W.__rider && W.__rider.state) || null; } catch (e) { return null; } }
  function sfx(k) { try { if (W.__rider && W.__rider.actions && typeof W.__rider.actions.sfx === "function") W.__rider.actions.sfx(k || "tick"); } catch (e) {} }

  

  function ensureRestDefault() {
    var S = rs();
    if (!S || !S.settings) return false;
    if (S.settings.restOpenOnly === undefined) {
      S.settings.restOpenOnly = true;
      return true;
    }
    return false;
  }

  

  var FRP_READY = "1";
  /* v4.3.129 fix: '내 초대코드'는 6자리 크루방 초대코드(S.room.code)다.
     28자 riderAuth.uid 는 추천인(?ref=) id 일 뿐 — 입력칸이 요구하는 6자리 초대코드가 아니다. */
  function myInviteCode() {
    var S = rs();
    try {
      var room = S && S.room;
      var code = String((room && room.code) || "").toUpperCase();
      if (room && !room.regionId && room.type !== "region" && String((S && S.chatMode) || "") === "group" && /^[A-Z0-9]{6}$/.test(code)) return code;
    } catch (e) {}
    return "";
  }
   
  var frpMsgState = { text: "", cls: "", until: 0 };
  function applyFrpMsg() {
    var m = $("#frp-code-msg");
    if (!m) return;
    if (frpMsgState.text && Date.now() > frpMsgState.until) { frpMsgState.text = ""; frpMsgState.cls = ""; }
    m.textContent = frpMsgState.text || "";
    m.className = "frp-msg" + (frpMsgState.cls ? " " + frpMsgState.cls : "");
  }
  function frpMsg(text, cls) {
    frpMsgState.text = String(text || "");
    frpMsgState.cls = cls || "";
    frpMsgState.until = frpMsgState.text ? Date.now() + 6000 : 0;
    applyFrpMsg();
  }
  async function copyTextSafe(text) {
    try { if (navigator.clipboard && W.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) {}
    try {
      var ta = D.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-1000px;left:0;opacity:0";
      D.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, ta.value.length);
      var ok = D.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function frpBuildInviteCard(code) {
    var div = D.createElement("div");
    div.id = "frp-invite-card";
    div.className = "frp-inv";
    div.innerHTML =
      '<div class="frp-row frp-row-mine">' +
        '<span class="frp-k">내 초대코드</span>' +
        '<b class="frp-code" id="frp-my-code">' + esc(code || "크루방 만들면 생겨요") + '</b>' +
        '<button type="button" class="frp-btn frp-copy" id="frp-copy-code" aria-label="내 초대코드 복사">복사</button>' +
      '</div>' +
      '<div class="frp-row frp-row-add">' +
        '<input type="text" class="frp-input" id="frp-code-input" maxlength="300" placeholder="친구 초대코드 6자리 입력" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="친구 초대코드 입력">' +
        '<button type="button" class="frp-btn frp-add" id="frp-code-btn" aria-label="초대코드로 친구 추가">친구 추가</button>' +
      '</div>' +
      '<div class="frp-msg" id="frp-code-msg" aria-live="polite"></div>';
    return div;
  }
  function frpHandleAdd() {
    var inp = $("#frp-code-input");
    var raw = String((inp && inp.value) || "").trim();
    if (!raw) { frpMsg("초대코드를 입력해 주세요", "err"); return false; }
    var compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
    var isLink = /[?&](room|join|invite|ref)=/i.test(raw);
    if (isLink || /^[A-Z0-9]{6}$/.test(compact)) {
      frpMsg("초대코드 확인 — 인증번호를 넣으면 친구 크루방으로 입장해요", "ok");
      try {
        if (W.__rider && W.__rider.actions && typeof W.__rider.actions.openJoinRoom === "function") { W.__rider.actions.openJoinRoom(raw); inp.value = ""; return true; }
      } catch (e) {}
      toast("초대코드를 확인해 주세요", "err");
      return false;
    }
    if (raw.length >= 2) {
      var si = $("#fr-search-input"), sb = $("#fr-search-btn");
      if (si && sb) { si.value = raw; frpMsg("별명으로 검색했어요 — 결과에서 [+ 추가]를 눌러요"); sb.click(); return true; }
    }
    frpMsg("초대코드는 영문·숫자 6자리 또는 초대 링크예요", "err");
    return false;
  }
  function frpBindHost(host) {
    if (!host || host.__uxpBound) return;
    host.__uxpBound = true;
    host.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      if (t.closest("#frp-copy-code")) {
        e.preventDefault(); e.stopPropagation();
        var code = myInviteCode();
        if (!code) { frpMsg("크루방을 만들면 6자리 초대코드가 생겨요", "err"); return; }
        copyTextSafe(code).then(function (ok) {
          frpMsg(ok ? "내 초대코드 복사 완료 — 친구에게 보내 주세요" : "복사에 실패했어요 — 코드를 길게 눌러 복사해 주세요", ok ? "ok" : "err");
          toast(ok ? ("내 초대코드(" + code + ")를 복사했어요") : "복사하지 못했어요", ok ? "ok" : "err");
        });
        return;
      }
      if (t.closest("#frp-code-btn")) {
        e.preventDefault(); e.stopPropagation();
        frpHandleAdd();
        return;
      }
    });
    host.addEventListener("keydown", function (e) {
      if (e.target && e.target.id === "frp-code-input" && (e.key === "Enter")) {
        e.preventDefault(); e.stopPropagation();
        frpHandleAdd();
      }
    });
    host.addEventListener("input", function (e) {
      if (e.target && e.target.id === "frp-code-input") { frpMsgState.text = ""; frpMsgState.cls = ""; applyFrpMsg(); }
    });
  }
  function enhanceFriends() {
    var host = $("#friends-list");
    if (!host) return false;
    frpBindHost(host);
    if (host.dataset.frp === FRP_READY && host.querySelector("#frp-invite-card")) return true;

    var me = host.querySelector(".fr-me-card");
    var upd = host.querySelector(".fr-upd");
    var tk = host.querySelector(".tk-card");
    var add = host.querySelector(".fr-add");
    var sug = host.querySelector(".fr-suggest");
    var sugSec = sug ? sug.previousElementSibling : null;
    if (sugSec && !sugSec.classList.contains("fr-sec")) sugSec = null;
    var list = host.querySelector("#fr-list");
    var listSec = list ? list.previousElementSibling : null;
    if (listSec && !listSec.classList.contains("fr-sec")) listSec = null;
    var favList = host.querySelector("#fr-list-fav");
    var favSec = favList ? favList.previousElementSibling : null;
    if (favSec && !favSec.classList.contains("fr-sec")) favSec = null;
    var note = host.querySelector(".fr-note");

     
    if (list) {
      var em = list.querySelector(".cc-empty");
      if (em) {
        var sp = em.querySelector("span");
        if (sp) { sp.textContent = "초대코드나 별명으로 친구를 추가해 보세요"; sp.title = "별명으로 검색하거나 초대코드로 크루방에 들어가 함께 달려 보세요."; }
        var b = em.querySelector("b");
        if (b) b.textContent = "아직 친구가 없어요";
      }
    }

     
    var inv = frpBuildInviteCard(myInviteCode());
    var order = [];
    if (me) order.push(me);
    order.push(inv);
    if (listSec) order.push(listSec);
    if (list) order.push(list);
    if (upd) order.push(upd);
    if (favSec) order.push(favSec);
    if (favList) order.push(favList);

     
    var findSec = host.querySelector(".frp-find-sec");
    if (!findSec) { findSec = D.createElement("div"); findSec.className = "fr-sec frp-find-sec"; findSec.textContent = "별명으로 친구 찾기"; }
    if (add) { order.push(findSec); order.push(add); }
    if (sugSec) { sugSec.textContent = "같은 방 라이더"; order.push(sugSec); }
    if (sug) order.push(sug);
    if (tk) order.push(tk);
    if (note) {
      note.innerHTML = "온라인 상태는 지금 함께 있는 방 멤버 기준 · 친구 추가에는 별명·지역·바이크만 표시(이메일·전화번호 비공개)";
      order.push(note);
    }
     
    Array.prototype.slice.call(host.children).forEach(function (el) { if (order.indexOf(el) < 0) order.push(el); });

     
    var frag = D.createDocumentFragment();
    order.forEach(function (n) { frag.appendChild(n); });
    host.appendChild(frag);
    applyFrpMsg();
    host.dataset.frp = FRP_READY;
    return true;
  }

  

  function patchSafetySheet(sheet) {
    var changed = false;
     
    var restAdd = sheet.querySelector("#sq-rest-add");
    if (restAdd) { restAdd.remove(); changed = true; }
    var stBtn = sheet.querySelector("#sq-status-report small");
    if (stBtn && /화장실/.test(stBtn.textContent || "")) { stBtn.textContent = "BSS · 주유소 · 도로"; changed = true; }
     
    $$(".cat-sec-title", sheet).forEach(function (t) {
      if (/화장실/.test(t.textContent || "")) {
        var nx = t.nextElementSibling;
        if (nx && nx.classList && nx.classList.contains("sr-list")) nx.remove();
        t.remove(); changed = true;
      }
    });
    var desc = sheet.querySelector(".sheet-desc");
    if (desc && /화장실/.test(desc.textContent || "")) {
      desc.textContent = desc.textContent.replace(/화장실\s*\d+\s*h?\s*(·\s*)?/g, "").replace(/\s{2,}/g, " ").replace(/·\s*·/g, "·").trim();
      changed = true;
    }
     
    $$("[data-sr-rest]", sheet).forEach(function (b) { var r = b.closest(".sr-list"); if (r) r.remove(); else b.remove(); changed = true; });
    return changed;
  }

  function patchPinSaveSheet(sheet) {
    var form = sheet.querySelector("#pin-save-form");
    if (!form) return false;
    if (form.__uxpPin) return false;
    form.__uxpPin = true;
    var visSeg = sheet.querySelector("#pin-vis-seg");
    if (!visSeg) return false;
    var pubBtn = visSeg.querySelector('[data-pin-scope="public"]');
    var privBtn = visSeg.querySelector('[data-pin-scope="private"]');
    var crewBtn = visSeg.querySelector('[data-pin-scope="crew"]');
    var hint = sheet.querySelector("#pin-vis-hint");
    var safeNote = sheet.querySelector("#pin-safe-note");

    function activeScope() {
      var b = visSeg.querySelector("[data-pin-scope].on");
      return b ? b.dataset.pinScope : "";
    }
    function restick() {
      var catBtn = sheet.querySelector("#pin-cat-grid [data-pin-cat].on");
      var isRest = !!(catBtn && catBtn.dataset.pinCat === "restroom");
      if (!isRest) {
        if (pubBtn) { pubBtn.hidden = false; pubBtn.style.display = ""; pubBtn.removeAttribute("aria-hidden"); }
        return;
      }
       
      if (activeScope() === "public") {
        var to = crewBtn || privBtn;
        if (to) to.click();
      }
      if (pubBtn) { pubBtn.hidden = true; pubBtn.style.display = "none"; pubBtn.setAttribute("aria-hidden", "true"); }
      if (hint) hint.textContent = crewBtn
        ? "화장실 핀은 크루방 라이더에게만 공유돼요 · 지역 전체 공개는 개방 화장실 지도에만 보여요"
        : "화장실 핀은 나만 보기로 저장돼요 · 지역 전체 공개는 개방 화장실 지도에만 보여요";
      if (safeNote) safeNote.textContent = "화장실 핀은 지도 핀 위치에만 저장되고 크루방에서만 공유돼요.";
    }
    form.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("[data-pin-cat],[data-pin-scope]")) setTimeout(restick, 0);
    });
    restick();
    return true;
  }

  

  var sharingCrewRest = {};
  async function shareCrewRestroom(pin) {
    if (!pin || !pin.id || sharingCrewRest[pin.id]) return;
    var S = rs();
    if (!S || !S.room || !S.backend || typeof S.backend.sendPin !== "function" || !S.hasChat) return;
    if (String(pin.crewCode || "") !== String(S.room.code || "")) return;
    sharingCrewRest[pin.id] = true;
    try {
      var label = ("[화장실] " + (pin.memo || "")).trim().slice(0, 40);
      var sp = await S.backend.sendPin({ label: label, lat: +pin.lat, lng: +pin.lng, kind: "place", note: pin.memo || "" });
      if (sp && sp.id) {
        try {
          var arr = JSON.parse(localStorage.getItem("rider_pin_notes_v1") || "[]");
          if (Array.isArray(arr)) {
            var t = arr.find(function (x) { return x && x.id === pin.id; });
            if (t) { t.sharedMsgId = sp.id; localStorage.setItem("rider_pin_notes_v1", JSON.stringify(arr)); }
          }
        } catch (e) {}
      }
    } catch (e) {}
  }
  function sweepCrewRestroomShare() {
    try {
      var S = rs();
      if (!S || !S.room || !S.backend || typeof S.backend.sendPin !== "function" || !S.hasChat) return;
      if (S.chatMode !== "group") return;
      var arr = JSON.parse(localStorage.getItem("rider_pin_notes_v1") || "[]");
      if (!Array.isArray(arr)) return;
      arr.forEach(function (p) {
        if (p && p.category === "restroom" && p.scope === "crew" && !p.sharedMsgId && p.lat != null && p.lng != null) shareCrewRestroom(p);
      });
    } catch (e) {}
  }

  

  var QS = { active: false, sheet: null, root: null, lastHtml: "", lastDetailTab: "daily", scrollBound: false, jumpLock: 0 };
  function qlib() { try { return W.__QRPG || null; } catch (e) { return null; } }
  function qsummary() { try { return (W.__QL110 && typeof W.__QL110.summary === "function") ? W.__QL110.summary() : null; } catch (e) { return null; } }

   
  function syncTab(tab) {
    var q = qlib();
    if (!q || !q.setTab) return false;
    try { return !!q.setTab(tab); } catch (e) { return false; }
  }
  function pullTabHtml(tab) {
    var q = qlib();
    if (!q) return "";
    syncTab(tab);
    var r = D.getElementById("qrpg-root");
    var l = r ? r.querySelector("#qrpg-list") : null;
    return l ? l.innerHTML : "";
  }
  function parseGroups(html) {
    var box = D.createElement("div"); box.innerHTML = html || "";
    var groups = [], cur = null;
    Array.prototype.slice.call(box.children).forEach(function (el) {
      if (el.classList && el.classList.contains("qrpg-sec")) { cur = { head: el.outerHTML, rows: [] }; groups.push(cur); }
      else {
        if (!cur) { cur = { head: "", rows: [] }; groups.push(cur); }
        cur.rows.push(el.outerHTML);
      }
    });
    return groups;
  }
  function groupsToHtml(groups) {
    return (groups || []).map(function (g) { return g.head + g.rows.join(""); }).join("");
  }
  function accidentHtml(sm) {
    var cm = (sm && sm.combo) || { streak: 0, best: 0, mult: 1, label: "×1.0", nextAt: 0, nextIn: 0 };
    var st = null;
    try { st = W.__QL110.state(); } catch (e) {}
    var ms = (st && st.combo && st.combo.milestones) || {};
    var tiers = [];
    try { tiers = (W.__QL110.constants && W.__QL110.constants.COMBO_TIERS) || []; } catch (e) {}
    if (!tiers.length) tiers = [{ min: 0, label: "×1.0" }, { min: 1, label: "×1.2" }, { min: 3, label: "×1.5" }, { min: 5, label: "×2.0" }];
    var streak = Math.max(0, Math.floor(Number(cm.streak) || 0));
    var best = Math.max(0, Math.floor(Number(cm.best) || 0));
    var ladder = tiers.slice(1).map(function (t) {
      return '<span class="qrs-tier' + (streak >= t.min ? " on" : "") + '"><b>' + esc(t.label) + '</b><small>연속 ' + t.min + '회</small></span>';
    }).join("");
     
    var MILES = [[3, 20], [5, 40], [10, 80], [30, 150]];
    var rows = MILES.map(function (m) {
      var need = m[0], rpm = m[1], got = !!ms[need];
      var pct = Math.min(100, Math.round(streak / need * 100));
      var rem = got ? "받음" : (streak >= need ? "지급 완료" : (need - streak) + "회 남음");
      return '<div class="qrpg-row qrs-acc-row' + (got ? " done claimed" : "") + '" data-qrs-acc="' + need + '">' +
        '<span class="qrpg-ic" aria-hidden="true">🛡️</span>' +
        '<span class="qrpg-body">' +
          '<span class="qrpg-t"><b>무사고 ' + need + '연속 달성</b><em class="qrpg-rw">+' + rpm + ' RPM</em></span>' +
          '<span class="qrpg-sub"><i class="qrpg-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></i>' +
          '<span class="qrpg-rem">' + esc(rem) + '</span></span>' +
        '</span>' +
        (got ? '<span class="qrpg-claimed on">받음</span>' : '') +
      '</div>';
    }).join("");
    return '<section class="qrs-sec qrs-sec-accident" data-qrs-sec="accident" id="qrs-sec-accident" aria-label="무사고">' +
      '<div class="qrs-h"><b>무사고</b><span>안전점수 95점+ 연속 운행 · 감점 시 리셋</span></div>' +
      '<div class="qrs-acc-hero">' +
        '<div class="qrs-acc-main"><small>무사고 콤보</small><b>' + esc(cm.label || "×1.0") + '</b>' +
          '<span>지금 연속 ' + streak + '회 · 최고 ' + best + '회' + (cm.nextIn ? (' · 다음 단계까지 ' + cm.nextIn + '회') : ' · 최고 단계!') + '</span></div>' +
        '<div class="qrs-ladder">' + ladder + '</div>' +
      '</div>' +
      rows +
    '</section>';
  }
  function jumpPillsHtml(active) {
    var items = [
      ["all", "전체"], ["daily", "일일"], ["weekly", "주간"], ["ach", "업적"], ["hidden", "히든"], ["accident", "무사고"]
    ];
    return '<div class="qrs-jump" id="qrs-jump" role="tablist" aria-label="퀘스트 섹션 바로가기 — 전체 · 일일 · 주간 · 업적 · 히든 · 무사고">' +
      items.map(function (it) {
        var on = it[0] === active;
        return '<button class="qrs-pill' + (on ? " on" : "") + '" type="button" role="tab" aria-selected="' + (on ? "true" : "false") + '" data-qrs-pill="' + it[0] + '" data-qrs-jump="' + it[0] + '">' + it[1] + '</button>';
      }).join("") + '</div>';
  }
  function composeAll(activePill) {
     
    var dailyHtml = pullTabHtml("daily");
    var weeklyHtml = pullTabHtml("weekly");
    var achHtml = pullTabHtml("ach");
    var sm = qsummary() || {};
    var dg = parseGroups(dailyHtml), wg = parseGroups(weeklyHtml), ag = parseGroups(achHtml);
    var achWrapped = ag.map(function (g, i) {
      var first = i === 0;
      return '<div class="qrs-grp" data-qrs-grp="' + i + '"' + (first ? ' id="qrs-sec-hidden"' : '') + '>' + g.head + g.rows.join("") + '</div>';
    }).join("");
    return jumpPillsHtml(activePill || "all") +
      '<div class="qrs-sum" id="qrs-sum">' +
        '<span>오늘 RPM <b>' + nfmt(sm.rpmToday) + '</b>/' + (sm.rpmCap || 250) + '</span>' +
        '<span>XP <b>+' + nfmt(sm.xpToday) + '</b>/' + (sm.xpCap || 300) + '</span>' +
        '<span>무사고 콤보 <b>' + esc(sm.combo ? sm.combo.label : "×1.0") + '</b></span>' +
      '</div>' +
      '<div class="qrs-scroll" id="qrs-list">' +
        '<section class="qrs-sec" data-qrs-sec="daily" id="qrs-sec-daily" aria-label="일일">' +
          '<div class="qrs-h"><b>일일</b><span>매일 06:00 리셋</span></div>' + groupsToHtml(dg) +
        '</section>' +
        '<section class="qrs-sec" data-qrs-sec="weekly" id="qrs-sec-weekly" aria-label="주간·시즌">' +
          '<div class="qrs-h"><b>주간·시즌</b><span>매주 월요일 리셋 · 시즌 한정</span></div>' + groupsToHtml(wg) +
        '</section>' +
        '<section class="qrs-sec" data-qrs-sec="ach" id="qrs-sec-ach" aria-label="업적·히든">' +
          '<div class="qrs-h"><b>업적·히든</b><span>히든 칭호 · 명예 업적 · 배지</span></div>' + achWrapped +
        '</section>' +
        accidentHtml(sm) +
        '<div class="qrs-foot">한 번에 스크롤로 훑어보고, 위 알약으로 섹션 점프 · 항목을 탭하면 조건과 달성 팁 · 달성하면 황금빛 [보상 받기]</div>' +
      '</div>';
  }
  function currentPill() {
    var on = QS.root && QS.root.querySelector(".qrs-pill.on");
    return (on && on.dataset.qrsPill) || "all";
  }
  function markPill(key) {
    if (!QS.root) return;
    $$(".qrs-pill", QS.root).forEach(function (b) {
      var on = b.dataset.qrsPill === key;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }
  function stickyOffset() {
     
    var j = D.getElementById("qrs-jump");
    return 9 + 44 + (j ? Math.round(j.getBoundingClientRect().height) : 52) + 6;
  }
  function jumpTo(key) {
    var sheet = QS.sheet; if (!sheet) return;
    QS.jumpLock = Date.now() + 900;    
    if (key === "all") { try { sheet.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { sheet.scrollTop = 0; } markPill("all"); return; }
    var map = { daily: "qrs-sec-daily", weekly: "qrs-sec-weekly", ach: "qrs-sec-ach", hidden: "qrs-sec-hidden", accident: "qrs-sec-accident" };
    var target = D.getElementById(map[key] || "");
    if (!target) return;
    var sc = sheet;
    var top = Math.max(0, sc.scrollTop + target.getBoundingClientRect().top - sc.getBoundingClientRect().top - stickyOffset());
    try { sc.scrollTo({ top: top, behavior: "smooth" }); } catch (e) { sc.scrollTop = top; }
    markPill(key);
  }
  function onQuestScroll() {
    if (!QS.active || !QS.sheet || !QS.root) return;
    var sc = QS.sheet;
    if (sc.scrollTop <= 4) { markPill("all"); return; }
    var y = sc.getBoundingClientRect().top + stickyOffset() + 10;
    var ids = [["daily", "daily"], ["weekly", "weekly"], ["ach", "ach"], ["accident", "accident"]];
    var cur = "all";
    ids.forEach(function (p) {
      var el = D.getElementById("qrs-sec-" + p[1]);
      if (el && el.getBoundingClientRect().top <= y) cur = p[0];
    });
    if (cur === "ach") {
      var hid = D.getElementById("qrs-sec-hidden");
      if (hid && hid.getBoundingClientRect().top <= y) cur = "hidden";
    }
     
    if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 6) cur = "accident";
    markPill(cur);
  }
  function normQuestHtml(h) { return String(h || "").replace(/class="qrs-pill[^"]*"/g, 'class="qrs-pill"'); }
  function refreshQuest(force) {
    if (!QS.active || !QS.root) return;
    try {
      var html = composeAll(currentPill());
      if (!force && normQuestHtml(html) === normQuestHtml(QS.lastHtml)) { QS.lastHtml = html; return; }
      if (!force && Date.now() < (QS.jumpLock || 0)) return;    
      QS.lastHtml = html;
      var prevTop = QS.sheet ? QS.sheet.scrollTop : 0;
      QS.root.innerHTML = html;
      if (QS.sheet && Date.now() >= (QS.jumpLock || 0)) { try { QS.sheet.scrollTop = prevTop; } catch (e) {} }
    } catch (e) {}
  }
  function takeoverQuestSheet(sheet) {
    if (!sheet || sheet.dataset.uxpQuest === "1") return;
    var root = sheet.querySelector("#qrpg-root");
    if (!root) return;
    sheet.dataset.uxpQuest = "1";
    sheet.classList.add("qrs-ready");
    QS.active = true; QS.sheet = sheet; QS.lastHtml = ""; QS.lastDetailTab = "daily";
    var host = D.createElement("div");
    host.id = "qrs-root"; host.className = "qrs";
    if (root.parentNode) root.parentNode.insertBefore(host, root.nextSibling);
    QS.root = host;
    if (!QS.scrollBound) {
      QS.scrollBound = true;
      D.addEventListener("scroll", function (e) {
        if (QS.active && e.target === QS.sheet) onQuestScroll();
      }, true);
    }
    try { sheet.scrollTop = 0; } catch (e) {}
    refreshQuest(true);
  }

   
  W.addEventListener("click", function (e) {
    if (!QS.active) return;
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    try {
       
      if (t.closest("#qrpg-detail")) {
        if (t.closest("[data-qrpg-claim],[data-qrpg-pick]")) {
          syncTab(QS.lastDetailTab || "daily");
          setTimeout(function () { refreshQuest(false); }, 80);
        }
        return;
      }
      var inRoot = t.closest("#qrs-root");
      if (!inRoot) return;
      var pill = t.closest("[data-qrs-jump]");
      if (pill) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        jumpTo(pill.getAttribute("data-qrs-jump") || "all");
        return;
      }
      var act = t.closest("[data-qrpg-open],[data-qrpg-claim],[data-qrpg-pick]");
      if (act) {
        var sec = act.closest("[data-qrs-sec]");
        var tab = sec ? sec.getAttribute("data-qrs-sec") : "";
        if (tab === "daily" || tab === "weekly" || tab === "ach") {
          syncTab(tab);
          if (act.getAttribute("data-qrpg-open")) QS.lastDetailTab = tab;
        }
        setTimeout(function () { refreshQuest(false); }, 80);
      }
    } catch (err) {}
  }, true);
  W.addEventListener("keydown", function (e) {
    if (!QS.active) return;
    if (e.key === "Escape" || e.key === "Esc") {   }
  }, false);

  

  var scanBusy = false;
  function scanModals() {
    if (scanBusy) return;
    scanBusy = true;
    try {
      $$("#modal-root .sheet").forEach(function (sheet) {
        try { patchSafetySheet(sheet); } catch (e) {}
        try { patchPinSaveSheet(sheet); } catch (e) {}
        try { if (sheet.classList.contains("sheet-questrpg")) takeoverQuestSheet(sheet); } catch (e) {}
      });
      if (QS.active && (!QS.sheet || !QS.sheet.isConnected)) {
        QS.active = false; QS.sheet = null; QS.root = null; QS.lastHtml = "";
      }
    } finally { scanBusy = false; }
  }

  var frTimer = 0;
  function scheduleFriends() {
    clearTimeout(frTimer);
    frTimer = setTimeout(function () { try { enhanceFriends(); } catch (e) {} }, 0);
  }

  var booted = false;
  function boot() {
    if (booted) return;
    var host = $("#friends-list");
    var mr = $("#modal-root");
    if (!host || !mr) return;
    booted = true;
    try {
      var fo = new MutationObserver(function () { scheduleFriends(); });
      fo.observe(host, { childList: true });
      var mo = new MutationObserver(function () { scanModals(); });
      mo.observe(mr, { childList: true, subtree: true });
    } catch (e) {}
    scheduleFriends();
    scanModals();
  }

  var tickTimer = setInterval(function () {
    try {
      ensureRestDefault();
      boot();
      scanModals();
      sweepCrewRestroomShare();
      if (QS.active && QS.root) refreshQuest(false);
      var host = $("#friends-list");
      if (host && host.dataset.frp !== FRP_READY) scheduleFriends();
    } catch (e) {}
  }, 700);

   
  try {
    W.__UXP113 = {
      version: VERSION,
      restDefault: ensureRestDefault,
      restState: function () { var S = rs(); return { restOpenOnly: S && S.settings ? S.settings.restOpenOnly : null, layerRest: S && S.settings ? S.settings.layerRest : null }; },
      enhanceFriends: enhanceFriends,
      inviteCode: myInviteCode,
      quest: {
        active: function () { return QS.active; },
        jump: jumpTo,
        refresh: function () { refreshQuest(true); },
        syncTab: syncTab,
        sections: function () { return $$("#qrs-root [data-qrs-sec]").map(function (s) { return s.getAttribute("data-qrs-sec"); }); },
        pills: function () { return $$("#qrs-root .qrs-pill").map(function (b) { return b.dataset.qrsPill; }); }
      },
      shareCrewRestroom: sweepCrewRestroomShare
    };
  } catch (e) {}
})();
