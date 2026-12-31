/* ═══════════════════════════════════════════════════════════════════════════
   v4.3.125 RC — 미니 채팅바 접힘/펼침 토글 문구·화살표·aria (로컬 정본 · classic)
     · 접힘(#map-chat-hud.collapsed): [∧ 펼치기]  aria-label "채팅 펼치기 — 최근 글 보기"  aria-expanded=false
     · 펼침:                          [∨ 접기]    aria-label "채팅 접기 — 지도만 보기"      aria-expanded=true
   기존 map_chat_hud.js 는 aria-expanded 만 갱신하고 문구·화살표는 템플릿 고정("접기" ∨)이라
   접힌 상태에서도 "접기"가 남았다. 이 오버레이는 표시(문구·아이콘·aria)만 상태에 맞춘다.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__v43125HudFix) return;
  window.__v43125HudFix = { version: "4.3.125", applied: 0 };

  var CHEV_UP = '<path d="M6 15l6-6 6 6"/>';    /* ∧  접힘 → 누르면 펼치기 */
  var CHEV_DOWN = '<path d="M6 9l6 6 6-6"/>';   /* ∨  펼침 → 누르면 접기 */

  function apply() {
    try {
      var hud = document.getElementById("map-chat-hud");
      var fold = document.getElementById("mch-fold");
      if (!hud || !fold) return;
      var folded = hud.classList.contains("collapsed");
      var tx = fold.querySelector(".mch-fold-tx");
      var lab = folded ? "펼치기" : "접기";
      if (tx && tx.textContent !== lab) tx.textContent = lab;
      var al = folded ? "채팅 펼치기 — 최근 글 보기" : "채팅 접기 — 지도만 보기";
      if (fold.getAttribute("aria-label") !== al) fold.setAttribute("aria-label", al);
      var exp = folded ? "false" : "true";
      if (fold.getAttribute("aria-expanded") !== exp) fold.setAttribute("aria-expanded", exp);
      var svg = fold.querySelector("svg");
      if (svg) {
        var want = folded ? "up" : "down";
        if (svg.dataset.v43125Chev !== want) {
          svg.dataset.v43125Chev = want;
          svg.innerHTML = folded ? CHEV_UP : CHEV_DOWN;
        }
      }
      window.__v43125HudFix.applied += 1;
      window.__v43125HudFix.folded = folded;
    } catch (e) {}
    fitHero();
  }

  /* 금액이 길면(예: 113,400원) "남음" 문구가 말줄임으로 잘리지 않게 — 금액·남음 글자만 한 단계 줄여
     한 줄을 지켜낸다. (0원처럼 짧으면 손대지 않음) */
  function fitHero() {
    try {
      var hero = document.getElementById("map-io-hero");
      if (!hero) return;
      var gt = hero.querySelector("#map-goal-row .mg-txt");
      if (!gt) return;
      hero.classList.remove("mh-squeeze", "mh-squeeze-hard");
      if (gt.scrollWidth > gt.clientWidth) {
        hero.classList.add("mh-squeeze");
        if (gt.scrollWidth > gt.clientWidth) hero.classList.add("mh-squeeze-hard");
      }
    } catch (e) {}
  }
  window.__v43125HudFix.apply = apply;

  function boot() {
    apply();
    var hud = document.getElementById("map-chat-hud");
    if (hud && window.MutationObserver) {
      try {
        new MutationObserver(apply).observe(hud, { attributes: true, attributeFilter: ["class"] });
      } catch (e) {}
    }
    var card = document.getElementById("map-iocard");
    if (card && window.MutationObserver) {
      try {
        new MutationObserver(function () { fitHero(); }).observe(card, { subtree: true, childList: true, characterData: true });
      } catch (e) {}
    }
    /* 접힘 상태의 [∧ 펼치기] 클릭: 앱 기본 핸들러는 #mch-fold 를 항상 "접기(true)"로만 처리하고
       펼치기는 💬 채팅 알약(#mch-quick-write) 몫이었다. 접힘에서 알약을 숨겼으니(rc_hudfix.css)
       접힘 중 #mch-fold 클릭은 앱의 펼치기 경로(#mch-quick-write 클릭)로 넘긴다. */
    document.addEventListener("click", function (ev) {
      try {
        var t = ev.target && ev.target.closest ? ev.target.closest("#mch-fold") : null;
        if (!t) return;
        var hud = document.getElementById("map-chat-hud");
        if (!hud || !hud.classList.contains("collapsed")) return; /* 펼침의 [∨ 접기]는 앱 기본 동작 그대로 */
        ev.preventDefault();
        ev.stopPropagation();
        var q = document.getElementById("mch-quick-write");
        if (q) q.click();
        apply();
        setTimeout(apply, 60);
        setTimeout(apply, 300);
      } catch (e) {}
    }, true);
    /* 접기/펼치기 클릭 직후(같은 태스크 뒤) 한 번 더 — 앱 렌더가 aria-expanded 만 덮어써도 문구가 유지되게 */
    document.addEventListener("click", function () {
      setTimeout(apply, 0);
      setTimeout(apply, 120);
      setTimeout(apply, 400);
    }, true);
    setInterval(apply, 1500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
