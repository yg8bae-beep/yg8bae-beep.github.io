/* v4.3.122 — 모바일 가상 키보드 인셋 보정 (#85539 오류 제보 입력칸이 키보드에 가려짐)
 * · visualViewport resize/scroll 감지 → --kb-inset(px) + html.kb-open
 * · 시트/모달(.sheet-backdrop) 하단 패딩·max-height 보정 → 시트가 키보드 위로 올라옴
 * · 입력 포커스 시 scrollIntoView({block:'center'}) + 오류 제보 시트는 [제출하기] 버튼까지 보이도록 스크롤
 * 로드 위치: </body> 직전(toggle_ux_v43122.js 다음).
 */
(function () {
  "use strict";
  if (typeof window === "undefined" || window.__kbInset) return;
  var root = document.documentElement;
  var vv = window.visualViewport || null;
  var last = -1;
  var raf = 0;
  var stats = window.__kbInset = { version: "43122", kb: 0, events: 0, focuses: 0, scrollCalls: 0 };
  var EDITABLE = /^(INPUT|TEXTAREA|SELECT)$|^true$/;

  function kbNow() {
    try {
      if (!vv) return 0;
      var gap = Math.round((window.innerHeight || 0) - vv.height - (vv.offsetTop || 0));
      return gap > 60 ? gap : 0;
    } catch (e) { return 0; }
  }

  function isEditable(el) {
    if (!el || !el.tagName) return false;
    if (EDITABLE.test(el.tagName)) return true;
    try { return el.isContentEditable === true; } catch (e) { return false; }
  }

  function reveal(el) {
    if (!el || !el.getBoundingClientRect) return;
    var sheet = null;
    try { sheet = el.closest ? el.closest(".sheet") : null; } catch (e) {}
    if (!sheet) return;
    stats.scrollCalls++;
    try {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
    } catch (e2) {
      try { el.scrollIntoView(); } catch (e3) {}
    }
    // 오류 제보 시트: 제출 버튼도 함께 보이도록 시트를 아래로 마저 스크롤
    try {
      if (sheet.classList.contains("sheet-err-report")) {
        var btn = sheet.querySelector("#err-rep-submit");
        if (btn) {
          var sr = sheet.getBoundingClientRect();
          var br = btn.getBoundingClientRect();
          var over = br.bottom - (sr.bottom - 8);
          if (over > 0) sheet.scrollBy({ top: over, behavior: "smooth" });
        }
      }
    } catch (e4) {}
  }

  function apply() {
    raf = 0;
    var kb = kbNow();
    if (kb !== last) {
      last = kb;
      stats.kb = kb;
      try {
        if (kb > 0) {
          root.style.setProperty("--kb-inset", kb + "px");
          root.classList.add("kb-open");
        } else {
          root.style.setProperty("--kb-inset", "0px");
          root.classList.remove("kb-open");
        }
      } catch (e) {}
    }
    var ae = document.activeElement;
    if (kb > 0 && isEditable(ae)) {
      try { if (ae.closest && ae.closest(".sheet")) reveal(ae); } catch (e2) {}
    }
  }

  function schedule() {
    stats.events++;
    if (raf) return;
    try { raf = requestAnimationFrame(apply); } catch (e) { raf = 0; apply(); }
  }

  if (vv) {
    try { vv.addEventListener("resize", schedule); } catch (e) {}
    try { vv.addEventListener("scroll", schedule); } catch (e) {}
  }
  window.addEventListener("resize", schedule, { passive: true });
  window.addEventListener("orientationchange", function () { setTimeout(schedule, 220); }, { passive: true });
  document.addEventListener("focusin", function (e) {
    if (!isEditable(e.target)) return;
    stats.focuses++;
    setTimeout(schedule, 40);
    setTimeout(schedule, 260);
    setTimeout(schedule, 520);
  }, true);
  document.addEventListener("focusout", function () {
    setTimeout(schedule, 60);
    setTimeout(schedule, 320);
  }, true);
  // 시트가 열릴 때(내용 삽입)에도 한 번 재계산
  try {
    new MutationObserver(function () { if (document.querySelector(".sheet")) schedule(); })
      .observe(document.body || document.documentElement, { childList: true });
  } catch (e) {}
})();
