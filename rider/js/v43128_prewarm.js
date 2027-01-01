/* ═══════════════════════════════════════════════════════════════════════════
   v4.3.128 — 유휴 프리워밍(instant switch) · classic script · 마지막 로드
     · 실기기 요청(2027-01-01 09:20 KST): "너무 느린 부분에서 저게 자주 돌아가니까 짜증나
       그냥 온라인으로 기능들 미리미리 준비해뒀다가 넘어가듯이 해야지"
     · 홈(지도)이 다 그려진 뒤 유휴 시간(requestIdleCallback)에, 사용자가 누르기 전에
       미리 준비해 두는 것만 가볍게 한다. 막는 동작·전체 화면 로더·폴링 없음.
       1) econ  — ECON.econRefreshFromServer(): MAX·RPM·프로필 값 1회 조용히 갱신
       2) hud   — __v43127UnifiedHud.warmDetail(): 현황판 상세 시트 HTML 미리 빌드
       3) sheet — openSheet 컨테이너 스타일 워밍업(레이아웃 1회 강제 계산 → 첫 시트 열기 지연 제거)
     · 한 번만 실행 · 화면이 백그라운드(document.hidden)면 건너뜀 · 실패는 전부 조용히 무시
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__v43128Prewarm) return;
  var W = window, D = document;
  var API = (W.__v43128Prewarm = { version: "4.3.128", ran: false, steps: [] });
  var now = function () { try { return (W.performance && W.performance.now) ? W.performance.now() : Date.now(); } catch (e) { return Date.now(); } };

  function step(name, fn) {
    var t0 = now();
    try {
      var r = fn();
      if (r && typeof r.then === "function") {
        r.then(function () { API.steps.push({ name: name, ok: true, ms: Math.round(now() - t0) }); },
               function () { API.steps.push({ name: name, ok: false, ms: Math.round(now() - t0) }); });
        return;
      }
      API.steps.push({ name: name, ok: true, ms: Math.round(now() - t0) });
    } catch (e) { API.steps.push({ name: name, ok: false, ms: Math.round(now() - t0) }); }
  }

  function idle(fn, timeout) {
    try {
      if (typeof W.requestIdleCallback === "function") return W.requestIdleCallback(fn, { timeout: timeout || 2600 });
    } catch (e) {}
    return setTimeout(fn, 900);
  }

  function warmed() {
    /* 막는 일이 없는 유휴 작업만 */
    step("hudDetail", function () { var H = W.__v43127UnifiedHud; return (H && typeof H.warmDetail === "function") ? H.warmDetail() : false; });
    step("sheetCss", function () { var d = D.createElement("div"); d.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none"; d.className = "sheet-backdrop"; D.body.appendChild(d); var h = d.offsetHeight; d.remove(); return h >= 0; });
    step("econ", function () { var E = W.ECON; if (!E || typeof E.econRefreshFromServer !== "function") return false; return E.econRefreshFromServer(); });
  }

  function schedule() {
    if (API.ran) return;
    if (!(D.documentElement.dataset.ready === "1" && D.documentElement.dataset.splashDone === "1")) return;
    API.ran = true;
    var fire = function () {
      try { if (D.hidden) return; } catch (e) {}
      idle(warmed, 2600);
    };
    setTimeout(fire, 1600);
  }

  var tries = 0;
  (function wait() {
    tries += 1;
    try { schedule(); } catch (e) {}
    if (!API.ran && tries < 900) setTimeout(wait, 120);
  })();
})();
