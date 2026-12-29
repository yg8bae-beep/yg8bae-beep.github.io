/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.115 — 팀 3 드롭인 (원본 무수정 · index.html 2줄)
 *   A. #dg_my8mg6ym "퀘스트 안뜸" 완치
 *      원인: v4.3.114 dom_stability_v43114.js 의 insertBefore "제자리 스킵" 가드
 *            `if (child && child.nextSibling === ref) return child;`
 *            이 새 노드(child.nextSibling === null) + ref === null(맨 끝 추가) 조합을
 *            "이미 제자리"로 오탐 → 삽입 자체를 삼킴.
 *            ux_polish_v43113.js takeoverQuestSheet() 의
 *            `root.parentNode.insertBefore(host, root.nextSibling)` (host=새 #qrs-root, ref=null)
 *            가 통째로 사라져 .qrs-ready 만 붙고 #qrpg-root 는 CSS 로 숨겨진 채
 *            퀘스트 창이 빈 껍데기(닫기+제목 141px)로 뜸.
 *      해법: insertBefore 를 다시 감싸, child 가 이 부모의 자식이 아닐 때(child.parentNode !== this)
 *            ref===null 로 끝에 추가하는 호출은 undefined 로 넘겨 가드를 정상 통과시킨다.
 *            + 워치독: .sheet-questrpg.qrs-ready 인데 #qrs-root 가 없으면 표식을 풀어
 *              ux_polish 의 700ms 스캔이 다시 인수(takeover)하게 한다(2차 안전망).
 *   B. #dg_my8mwbvn "내 프로필 너무 조잡해 더 간략하게"
 *      #econ-profile-host 안에 미니멀 프로필 #p115 하나만 보이게 재구성(원래 블록은 CSS 로 숨김).
 *        · 히어로 1줄: 맥시미 썸네일 + 닉네임/Lv + 대표 칭호 1개 + 매너 온도
 *        · 핵심 지표 1줄 3칸
 *        · 대표 진열대 1줄 + [도감 ›] 1탭 → 칭호 북
 *        · 나머지(한줄 상태 편집·방명록·바이크/지역·아바타 사진·장착 정보·공유·뱃지 컬렉션)는 <details> 더보기
 *      · 내 프로필 · 타인 프로필 공통. 타인 프로필 1탭 열람·익명 0% 원칙은 그대로(닉네임 실표시).
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var VERSION = "4.3.115";
  if (window.__PROFILE_SLIM_V43115) return;

  /* ═══════════════════ A. insertBefore 가드 오탐 수리 ═══════════════════ */
  try {
    var _ib = Node.prototype.insertBefore;
    if (_ib && !_ib.__v43115fixed) {
      var _fixedIB = function (child, ref) {
        if (child && child.parentNode !== this && (ref === null || ref === undefined)) {
          /* dom_stability 가드(child.nextSibling === ref)를 피해 undefined(=null) 로 끝에 추가 */
          return _ib.call(this, child, undefined);
        }
        return _ib.call(this, child, ref);
      };
      _fixedIB.__v43115fixed = true;
      Node.prototype.insertBefore = _fixedIB;
      window.__PQ115_ibFixed = true;
    }
  } catch (e) {}

  /* ── 워치독(2차 안전망): 퀘스트 시트가 빈 껍데기면 인수 표식을 풀어 재인수 ── */
  try {
    setInterval(function () {
      try {
        var sheet = document.querySelector("#modal-root .sheet.sheet-questrpg");
        if (!sheet) return;
        if (sheet.classList.contains("qrs-ready") && !sheet.querySelector("#qrs-root")) {
          try { sheet.removeAttribute("data-uxp-quest"); } catch (e) {}
          sheet.classList.remove("qrs-ready");
          sheet.dataset.pq115Retake = String(Date.now());
        }
      } catch (e) {}
    }, 450);
  } catch (e) {}

  /* ═══════════════════ B. 미니멀 프로필 #p115 ═══════════════════ */
  function q(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function qa(sel, root) { try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; } }
  function txt(el) { return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var FIG_RE = /^fig_[0-9a-z_]+$/i;

  function statParts(v) {
    /* "1,234 km" → [ "1,234", "km" ] / "100점" → [ "100", "점" ] / "0건" → [ "0", "건" ] */
    var s = String(v == null ? "" : v).trim();
    if (!s || s === "—") return { n: "—", u: "" };
    var m = /^([0-9][0-9,\.]*)\s*(.*)$/.exec(s);
    if (!m) return { n: s, u: "" };
    return { n: m[1], u: String(m[2] || "").trim() };
  }

  function readHost(host) {
    var isMe = !!q("#cy-edit-profile", host);
    var name = txt(q("#cy-name", host)) || "라이더";
    var lv = txt(q("#cy-lv", host)) || "Lv.1";
    var titleEl = q("#cy-title", host);
    var repTitle = txt(titleEl) || "신입 라이더";
    var tcls = titleEl ? String(titleEl.className || "") : "";
    var mm = /(?:^|\s)tt-([a-z0-9_]+)/i.exec(tcls);
    var titleId = (mm && mm[1]) || "";
    var focusEl = q(".cy-title-btn", host);
    if (!titleId && focusEl && focusEl.dataset) titleId = String(focusEl.dataset.cyFocus || "");
    if (!titleId) titleId = "tt_rookie";

    var figName = txt(q("#ps-fig-name", host)) || txt(q("#cy-fighero-name", host)) || "";
    if (figName === "내 프로필 사진") figName = "";
    var heroEl = q("#cy-fighero", host);
    var figId = (heroEl && heroEl.dataset && heroEl.dataset.figId) || "";
    var thumb = "";
    var psImg = q("#ps-shelf .ps-fig img", host);
    if (psImg) thumb = psImg.getAttribute("src") || "";
    if (!thumb) {
      var avImg = q("#cy-card .cy-avatar img, #cy-card .cy-hero-photo", host);
      if (avImg) thumb = avImg.getAttribute("src") || "";
    }
    if (!thumb && FIG_RE.test(figId)) thumb = "assets/figurines/thumbs/" + encodeURIComponent(figId) + ".webp";

    var tempEl = q("#ps-m-temp", host);
    var tempV = tempEl ? String(tempEl.dataset.psTemp || "") : "";
    var tempLv = tempEl ? String(tempEl.dataset.psLv || "") : "";
    var tempCol = tempEl ? (tempEl.style.getPropertyValue("--ps-col") || "") : "";
    if (!tempV || !tempLv) {
      var tt = txt(tempEl);
      if (!tempV) { var mt = /([0-9]+(?:\.[0-9]+)?)\s*°C/.exec(tt); if (mt) tempV = mt[1]; }
      if (!tempLv) { var ml = /Lv\.?\s*([0-9]+)/i.exec(tt); if (ml) tempLv = ml[1]; }
    }

    function val(sel) { return txt(q(sel, host)) || "—"; }
    var safeVal = val("#ps-m-safe b");
    var soldVal = val("#ps-m-sold b");
    var kmVal = val('#cy-career [data-own-km="total"] b');
    var streakVal = val("#cy-career .cy-cs:first-child b");
    var stats = isMe
      ? [{ k: "누적 운행", v: kmVal }, { k: "안전점수", v: safeVal }, { k: "거래 완료", v: soldVal }]
      : [{ k: "연속 출근", v: streakVal }, { k: "안전점수", v: safeVal }, { k: "거래 완료", v: soldVal }];

    /* 진열대 슬롯 — #ps-shelf .ps-slots 의 [data-ps-kind][data-ps-name] (대표 칭호 제외) */
    var slots = [];
    qa("#ps-shelf .ps-slots > [data-ps-name]", host).forEach(function (el) {
      var kind = el.getAttribute("data-ps-kind") === "badge" ? "badge" : "title";
      var id = el.getAttribute("data-ps-id") || "";
      var nm = el.getAttribute("data-ps-name") || txt(el);
      if (!nm) return;
      if (kind === "title" && id === titleId) return; /* 대표 칭호는 히어로에 이미 */
      slots.push({ kind: kind, id: id, name: nm });
    });
    /* ps-shelf 가 없거나 비어있으면 보유 칭호 칩에서 보충 */
    if (!slots.length) {
      qa("#cy-earned-titles [data-cy-title-id]", host).forEach(function (el) {
        var id = el.getAttribute("data-cy-title-id") || "";
        var nm = txt(el).replace(/^♛\s*/, "");
        if (!nm || id === titleId) return;
        slots.push({ kind: "title", id: id, name: nm });
      });
      qa("#cy-earned-badges [data-cy-badge-code]", host).forEach(function (el) {
        var code = el.getAttribute("data-cy-badge-code") || "";
        var nm = txt(el);
        if (nm) slots.push({ kind: "badge", id: code, name: nm });
      });
    }

    var cntTxt = txt(q("#ps-shelf-count", host));
    var bm = /배지\s*([0-9,]+)/.exec(cntTxt), tm = /칭호\s*([0-9,]+)/.exec(cntTxt);
    var ownedBadgesN = bm ? Number(bm[1].replace(/,/g, "")) : 0;
    var ownedTitlesN = tm ? Number(tm[1].replace(/,/g, "")) : 0;
    var totalOther = Math.max(0, ownedBadgesN + ownedTitlesN - 1);

    return {
      isMe: isMe, name: name, lv: lv, repTitle: repTitle, titleId: titleId, figName: figName,
      thumb: thumb, tempV: tempV, tempLv: tempLv, tempCol: tempCol, stats: stats,
      slots: slots, totalOther: totalOther
    };
  }

  function showHTML(d) {
    var showN = d.slots.slice(0, 2);
    var chips = showN.map(function (s) {
      var ic = s.kind === "badge" ? "✦" : "♛";
      return '<span class="p115-chip" role="listitem"><i aria-hidden="true">' + ic + "</i>" + esc(s.name) + "</span>";
    }).join("");
    var rest = Math.max(0, d.totalOther - showN.length);
    var moreN = rest > 0 ? '<span class="p115-cnt">+' + rest + "</span>" : "";
    if (!showN.length) {
      chips = '<span class="p115-chip p115-chip-empty" role="listitem">진열할 배지·칭호 없음</span>';
      moreN = "";
    }
    return '<div class="p115-slots" role="list" aria-label="대표 진열대">' + chips + moreN + "</div>" +
      '<button class="p115-dex" type="button" data-cy-open-book="title" data-cy-focus="' + esc(d.titleId) + '" aria-label="칭호 북 · 배지 도감 열기">도감 <span aria-hidden="true">›</span></button>';
  }

  function actionsHTML(d, host) {
    /* 실제 동작 버튼은 원본(#cy-actions / #cy-friend-box)의 버튼을 눌러 준다 — 리스너 그대로 */
    var h = "";
    if (d.isMe) {
      h = '<div class="p115-actions" id="p115-actions">' +
        '<button type="button" class="p115-btn p115-btn-main" data-p115-act="edit">프로필 수정</button>' +
        '<button type="button" class="p115-btn" data-p115-act="dressup">꾸미기</button>' +
        '<button type="button" class="p115-btn" data-p115-act="shop">샵</button>' +
        "</div>";
    } else if (q("#cy-readonly-note", host)) {
      h = "";
    } else if (q("#cy-friend-call", host) || q("#cy-friend-invite", host)) {
      h = '<div class="p115-actions" id="p115-actions">' +
        (q("#cy-friend-call", host) ? '<button type="button" class="p115-btn p115-btn-main" data-p115-act="call">1:1 통화·콕</button>' : "") +
        (q("#cy-friend-invite", host) ? '<button type="button" class="p115-btn" data-p115-act="invite">크루방 초대</button>' : "") +
        "</div>";
    } else if (q("#cy-friend-req", host)) {
      var pending = q("#cy-friend-req", host) && q("#cy-friend-req", host).disabled;
      h = '<div class="p115-actions" id="p115-actions">' +
        '<button type="button" class="p115-btn p115-btn-main" data-p115-act="friend"' + (pending ? " disabled" : "") + ">" +
        (pending ? "친구 신청 완료 · 수락 대기 중" : "친구 신청") + "</button></div>";
    }
    return h;
  }

  var ACT_MAP = {
    edit: "#cy-edit-profile", dressup: "#cy-dressup", shop: "#cy-shop",
    call: "#cy-friend-call", invite: "#cy-friend-invite", friend: "#cy-friend-req",
    share: "#ps-btn-share", cheerCoffee: '[data-cy-cheer="coffee"]', cheerHotpack: '[data-cy-cheer="hotpack"]'
  };

  function build(host) {
    var d = readHost(host);
    var old = q("#p115", host);
    if (old) { try { old.remove(); } catch (e) {} }
    /* renderMiniProfile 이 host.innerHTML 을 새로 그렸으므로 원본 노드들은 새것 — 이동해도 리스너 유지 */
    var sec = document.createElement("section");
    sec.id = "p115";
    sec.className = "p115";
    sec.setAttribute("data-p115-isme", d.isMe ? "1" : "0");
    sec.setAttribute("aria-label", "프로필 요약 — " + d.name);

    var thumbInner = d.thumb
      ? '<img src="' + esc(d.thumb) + '" alt="" onerror="this.style.display=\'none\'">'
      : '<b aria-hidden="true">' + esc((d.name || "?").trim().slice(0, 1)) + "</b>";

    var statHtml = d.stats.map(function (s) {
      var p = statParts(s.v);
      var unit = p.u ? '<em>' + esc(p.u) + "</em>" : "";
      return '<div class="p115-stat" role="listitem"><small>' + esc(s.k) + "</small><b>" + esc(p.n) + unit + "</b></div>";
    }).join("");

    var figShort = String(d.figName || "").split(" · ")[0].trim();
    var figLine = figShort ? ("맥시미 · " + figShort) : "맥시미";
    var mannerStyle = d.tempCol ? ' style="--p115-temp:' + esc(d.tempCol) + '"' : "";
    var mannerLabel = "매너 온도 " + (d.tempV ? (d.tempV + "도") : "") + (d.tempLv ? (" Lv." + d.tempLv) : "");

    sec.innerHTML =
      '<div class="p115-hero">' +
        '<span class="p115-thumb" aria-hidden="true">' + thumbInner + "</span>" +
        '<div class="p115-id">' +
          '<div class="p115-nm"><b class="p115-name">' + esc(d.name) + '</b><span class="p115-lv">' + esc(d.lv) + "</span></div>" +
          '<button class="p115-title" type="button" data-cy-open-book="title" data-cy-focus="' + esc(d.titleId) + '" aria-label="대표 칭호 ' + esc(d.repTitle) + ' — 칭호 북 열기"><span aria-hidden="true">♛</span><b>' + esc(d.repTitle) + "</b></button>" +
          '<div class="p115-fig">' + esc(figLine) + "</div>" +
        "</div>" +
        '<div class="p115-manner"' + mannerStyle + ' role="img" aria-label="' + esc(mannerLabel) + '">' +
          "<small>매너 온도</small><b>" + esc(d.tempV ? (d.tempV + "°C") : "—") + "</b>" + (d.tempLv ? "<em>Lv." + esc(d.tempLv) + "</em>" : "") +
        "</div>" +
      "</div>" +
      '<div class="p115-stats" role="list" aria-label="핵심 지표">' + statHtml + "</div>" +
      '<div class="p115-show">' + showHTML(d) + "</div>" +
      actionsHTML(d, host) +
      '<details class="p115-more" id="p115-more"><summary>더보기</summary><div class="p115-more-body" id="p115-more-body">' +
        '<div class="p115-links" id="p115-links">' +
          '<button type="button" class="p115-link" data-p115-act="share">자랑 카드 공유</button>' +
          '<button type="button" class="p115-link" data-bc-open="hall">뱃지 컬렉션</button>' +
        "</div>" +
      "</div></details>";

    /* 원본 상호작용 노드 이동 — 방명록 · 한줄 상태 편집 · 바이크/지역 · 아바타 사진 · 장착 요약 · 응원 · 핀 정보 */
    var more = q("#p115-more-body", sec);
    var links = q("#p115-links", sec);
    function move(sel) { var el = q(sel, host); if (el && more) { try { more.insertBefore(el, links); } catch (e) {} } return el; }
    var bp = move(".cy-bubbleprev");
    move("#cy-edit-pop");
    var gb = move("#cy-panel-gb"); if (gb) gb.classList.remove("hidden");
    move("#cy-cheer-row");
    move("#cy-bikerow");
    move(".cy-equip-line");
    move("#cy-pin-info");
    move(".cy-avatar-wrap");

    try { host.insertBefore(sec, host.firstChild); } catch (e) { host.appendChild(sec); }
    host.classList.add("p115-on");
    host.setAttribute("data-p115-ready", "1");
    return sec;
  }

  /* 클릭 위임 — #p115 안의 동작 버튼 */
  document.addEventListener("click", function (ev) {
    try {
      var t = ev.target && ev.target.closest ? ev.target.closest("#p115 [data-p115-act]") : null;
      if (!t) return;
      var act = t.getAttribute("data-p115-act") || "";
      var host = document.getElementById("econ-profile-host");
      if (!host) return;
      var sel = ACT_MAP[act];
      if (!sel) return;
      var orig = host.querySelector(sel);
      if (!orig) return;
      ev.preventDefault();
      ev.stopPropagation();
      try { orig.click(); } catch (e) {}
    } catch (e) {}
  }, true);

  function ensure() {
    try {
      var host = document.getElementById("econ-profile-host");
      if (!host) return;
      if (!host.querySelector("#cy-card")) return;
      if (!host.querySelector("#ps-shelf")) return;      /* profile_shelf 인수 후에 조립 */
      if (host.querySelector("#p115")) return;
      build(host);
    } catch (e) {}
  }

  var _sched = 0;
  function schedule() {
    if (_sched) return;
    _sched = setTimeout(function () { _sched = 0; ensure(); }, 90);
  }
  try {
    var mo = new MutationObserver(function () { schedule(); });
    mo.observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
  setInterval(ensure, 400);

  try {
    window.__P115 = {
      version: VERSION,
      ibFixed: function () { return !!(window.__PQ115_ibFixed); },
      rebuild: function () { var h = document.getElementById("econ-profile-host"); if (h && h.querySelector("#ps-shelf")) { build(h); return true; } return false; },
      data: function () { var h = document.getElementById("econ-profile-host"); return h ? readHost(h) : null; }
    };
  } catch (e) {}
  window.__PROFILE_SLIM_V43115 = true;
})();
