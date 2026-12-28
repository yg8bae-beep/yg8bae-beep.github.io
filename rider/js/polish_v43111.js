/* ═══════════════════════════════════════════════════════════════════════════════
 * polish_v43111.js — v4.3.111 여백·스크롤 압축 · P1/P2 패치팩 (드롭인 · 원본 무수정)
 *   · 짝: css/polish_v43111.css (마지막 <link> 뒤)
 *   · index.html 마지막 </body> 직전, 기존 <script> 들 뒤에 1줄: <script src="js/polish_v43111.js"></script>
 *   · 하는 일 (전부 앱 원본 코드를 건드리지 않고 DOM 을 후처리 · 멱등):
 *       1) 장부(배달) 시간제 보험 비교 → 요약 1카드 + [N개 보험사 전체 비교 펼치기] 접힘 아코디언
 *       2) 장착창 바이크 슬롯 원시 ID(kit_touring_gt) → 한글 라벨(투어링 GT)
 *       3) 커뮤니티 채팅방 목록 헤더 문구 중복 제거(최근 대화 ×2) + "2개 방" → "방 2개"
 *       4) 맥시미샵 장착창 진입 버튼 1글자 축약 라벨(프 말 핀 네) → "N부위 착용" 칩
 *       5) 동네>장터 빈 상태에서 FAB 숨김 보강(:has() 미지원 WebView 용 hl-fab-off 클래스)
 *   · 앱의 전역 함수/데이터는 읽기만 한다. 저장소(localStorage)·네트워크 접근 0.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__polishV43111) return;
  window.__polishV43111 = true;

  var P = { insOpen: false };

  function $(id) { return document.getElementById(id); }
  function qs(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function qsa(sel, root) { try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; } }

  /* ── 1) 시간제 보험 비교 — 요약 카드 + 접힘 아코디언 ─────────────────────── */

  function insBuild() {
    var card = qs("#lg-insure-card #ins-card");
    if (!card || !card.querySelector("#insv-list")) return false;   /* 로딩·오류 카드는 그대로 둠 */
    if (card.getAttribute("data-polish-acc") === "1") return true;
    var sec = card.querySelector(".insv-sec");
    if (!sec) return false;

    var sum = document.createElement("div");
    sum.className = "insv-sum";
    sum.id = "insv-sum";
    sum.setAttribute("role", "group");
    sum.setAttribute("aria-label", "시간제 보험 요약 — 최저가와 내 보험료·손익분기");
    sum.innerHTML =
      '<div class="insv-sum-r"><span class="insv-sum-k">최저가</span>' +
        '<div class="insv-sum-b"><b class="insv-sum-main" data-ins-sum="low"></b>' +
        '<small class="insv-sum-sub" data-ins-sum="low-sub"></small></div></div>' +
      '<div class="insv-sum-r"><span class="insv-sum-k">내 보험료</span>' +
        '<div class="insv-sum-b"><b class="insv-sum-main" data-ins-sum="my"></b>' +
        '<small class="insv-sum-sub" data-ins-sum="be"></small></div></div>';

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "insv-toggle";
    btn.setAttribute("data-insv-toggle", "1");
    btn.setAttribute("aria-controls", "insv-list insv-calc");
    btn.innerHTML = '<span class="insv-toggle-t" data-ins-toggle-txt>9개 보험사 전체 비교 펼치기</span>' +
      '<i class="insv-toggle-ic" aria-hidden="true">▾</i>';

    card.insertBefore(sum, sec);
    card.insertBefore(btn, sec);
    card.setAttribute("data-polish-acc", "1");
    card.classList.add("insv-polished");
    return true;
  }

  function insUpdate() {
    var card = qs("#lg-insure-card #ins-card");
    if (!card || card.getAttribute("data-polish-acc") !== "1") return;

    var open = !!P.insOpen;
    var lowTag = qs("#insv-list .insv-card .insv-tag.low", card);
    var lowCard = lowTag ? lowTag.closest(".insv-card") : qs("#insv-list .insv-card", card);
    var n = qsa("#insv-list .insv-card", card).length || 9;

    var ins = lowCard ? ((qs(".insv-insurer", lowCard) || {}).textContent || "").trim() : "";
    var prod = lowCard ? ((qs(".insv-product", lowCard) || {}).textContent || "").trim() : "";
    var price = lowCard ? ((qs(".insv-price b", lowCard) || {}).textContent || "").trim() : "";
    var unit = lowCard ? ((qs(".insv-price span", lowCard) || {}).textContent || "").trim() : "";

    var pd = ((card.querySelector("#insv-perday") || {}).value || "6").toString();
    var dy = ((card.querySelector("#insv-days") || {}).value || "20").toString();
    var cost = ((card.querySelector("#insv-month-cost") || {}).textContent || "—").trim();
    var bv = ((card.querySelector("#insv-breakeven") || {}).textContent || "").trim();
    var bs = ((card.querySelector("#insv-breakeven-sub") || {}).textContent || "").trim();

    var lowMainTxt = ins + " · ";
    var lowAmtTxt = price + unit;
    var myTxt = "하루 " + pd + "시간 × " + dy + "일 · ";
    var myAmtTxt = "월 " + cost;
    var beTxt = (bv && bv !== "—") ? ("손익분기 " + bv + " · " + bs) : bs;
    var btnTxt = open ? "보험 비교 접기" : (n + "개 보험사 전체 비교 펼치기");

    var sig = [open, ins, price, unit, prod, pd, dy, cost, bv, bs, n].join("|");
    if (card.getAttribute("data-polish-sig") === sig) return;   /* 변화 없음 → DOM 안 건드림(루프 방지) */
    card.setAttribute("data-polish-sig", sig);

    card.classList.toggle("insv-open", open);

    var btn = card.querySelector(".insv-toggle");
    if (btn) {
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      var tt = btn.querySelector("[data-ins-toggle-txt]");
      if (tt && tt.textContent !== btnTxt) tt.textContent = btnTxt;
    }

    var lowMain = card.querySelector('[data-ins-sum="low"]');
    if (lowMain) {
      lowMain.textContent = lowMainTxt;
      var b1 = document.createElement("b");
      b1.className = "insv-sum-amt";
      b1.textContent = lowAmtTxt;
      lowMain.appendChild(b1);
    }
    var lowSub = card.querySelector('[data-ins-sum="low-sub"]');
    if (lowSub && lowSub.textContent !== prod) lowSub.textContent = prod;

    var myMain = card.querySelector('[data-ins-sum="my"]');
    if (myMain) {
      myMain.textContent = myTxt;
      var b2 = document.createElement("b");
      b2.className = "insv-sum-amt";
      b2.textContent = myAmtTxt;
      myMain.appendChild(b2);
    }
    var beSub = card.querySelector('[data-ins-sum="be"]');
    if (beSub && beSub.textContent !== beTxt) beSub.textContent = beTxt;
  }

  /* 접기/펼치기 — 캡처 단계(앱 델리게이트보다 먼저) */
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-insv-toggle]") : null;
    if (!t) return;
    e.preventDefault();
    P.insOpen = !P.insOpen;
    try { insBuild(); insUpdate(); } catch (err) {}
    if (!P.insOpen) {
      try {
        var card = qs("#lg-insure-card #ins-card");
        if (card && card.getBoundingClientRect().top < 8) card.scrollIntoView({ block: "start" });
      } catch (e2) {}
    }
  }, true);

  /* 입력·상품 선택 후 앱의 insReflect() 가 끝난 뒤 요약을 다시 읽는다 (버블 단계 = 앱 핸들러 뒤) */
  function insResync() { try { insUpdate(); } catch (e) {} }
  document.addEventListener("click", insResync, false);
  document.addEventListener("input", insResync, false);
  document.addEventListener("change", insResync, false);

  /* ── 2) 장착창 바이크 슬롯 원시 ID → 한글 라벨 ──────────────────────────── */
  var TOURING_ALIAS = { kit_touring_gt: "bike_touring_gt" };
  function touringLabel(id) {
    var alias = TOURING_ALIAS[id] || id;
    var T = window.__RIDER_TOURING_197__ || null;
    if (T) {
      var arr = (T.items || []).concat(T.delivery || []);
      for (var i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].id === alias && arr[i].label) return String(arr[i].label);
      }
    }
    if (alias === "bike_touring_gt") return "투어링 GT";
    return "";
  }
  function polishSlots() {
    qsa(".v77-slot-txt b").forEach(function (b) {
      var t = (b.textContent || "").trim();
      if (!/^[a-z][a-z0-9_]*$/.test(t)) return;   /* 이미 한글 라벨이면 그대로 */
      var lab = touringLabel(t);
      if (lab) b.textContent = lab;
    });
  }

  /* ── 3) 채팅방 목록 헤더 — 탭 "최근 대화" 와 섹션헤더 "최근 대화" 중복 제거 ── */
  function polishChat() {
    var list = $("cc-list");
    if (!list) return;
    var sec = list.querySelector("#cc-sec-all");
    if (sec) {
      var head = sec.querySelector(".cc-sec-head");
      if (head) {
        var b = head.querySelector("b");
        var sm = head.querySelector("small");
        if (b && (b.textContent || "").trim() === "최근 대화") b.textContent = "전체 채팅방";
        if (sm && (sm.textContent || "").trim() === "전체 채팅방") {
          var bt = head.querySelector("b");
          if (bt && (bt.textContent || "").trim() === "전체 채팅방") sm.parentNode && sm.parentNode.removeChild(sm);
        }
      }
    }
    var cnt = $("cc-count");
    if (cnt) {
      var m = (cnt.textContent || "").match(/^\s*(\d+)\s*개\s*방\s*$/);
      if (m) cnt.textContent = "방 " + m[1] + "개";
    }
  }

  /* ── 4) 장착창 진입 버튼 · 24px 1글자 축약(프 말 핀 네) → "N부위 착용" 칩 ──── */
  function polishEquipEntry() {
    qsa(".fs-equip-entry .fse-minis").forEach(function (m) {
      if (m.getAttribute("data-polish-mini") === "1") return;
      var items = qsa(".fse-mini", m);
      if (!items.length) return;
      var titles = items.map(function (x) { return x.getAttribute("title") || ""; }).filter(Boolean);
      var worn = titles.filter(function (s) { return !/없음/.test(s); }).length;
      m.setAttribute("data-polish-mini", "1");
      m.setAttribute("data-count", (worn || items.length) + "부위 착용");
      if (titles.length) m.setAttribute("title", titles.join(" / "));
    });
  }

  /* ── 5) 장터 빈 상태에서 FAB 숨김 보강(:has 미지원 WebView) ──────────────── */
  function polishMarket() {
    var p = $("hl-panel-used");
    if (!p) return;
    var on = !!p.querySelector(".hl-empty-clean");
    if (p.classList.contains("hl-fab-off") !== on) p.classList.toggle("hl-fab-off", on);
  }

  /* ── 공통 패스 — DOM 변경을 rAF 로 몰아서 한 번씩, 멱등 ─────────────────── */
  var pending = false;
  function polishPass() {
    try { insBuild(); } catch (e) {}
    try { insUpdate(); } catch (e) {}
    try { polishSlots(); } catch (e) {}
    try { polishChat(); } catch (e) {}
    try { polishEquipEntry(); } catch (e) {}
    try { polishMarket(); } catch (e) {}
  }
  function schedule() {
    if (pending) return;
    pending = true;
    var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
    raf(function () { pending = false; polishPass(); });
  }
  function start() {
    polishPass();
    if (typeof MutationObserver !== "undefined") {
      try {
        var mo = new MutationObserver(schedule);
        mo.observe(document.documentElement, { childList: true, subtree: true });
      } catch (e) {}
    }
    /* 화면 전환·시트 열림 직후 한 번 더 */
    document.addEventListener("click", schedule, false);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  /* 검증용 읽기 전용 핸들 (디버그·테스트) */
  try { window.__polishV43111Api = { pass: polishPass, state: P }; } catch (e) {}
})();
