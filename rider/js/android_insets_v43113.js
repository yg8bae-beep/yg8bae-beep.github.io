/* ═══════════════════════════════════════════════════════════════════════════════
 * android_insets_v43113.js — v4.3.113 팀 7 · #62 Android edge-to-edge 안전 여백 브리지 (짝: css/android_insets_v43113.css)
 *
 *   · v4.3.113 APK 부터 네이티브(DecorView 리스너)가 systemBars|displayCutout|ime 인셋을
 *     루트 컨테이너 패딩으로 적용하고 인셋을 CONSUMED 한다 → 이 스크립트는 applied=true 를 보고 --sat/--sab = 0px 유지.
 *   · 만약 네이티브 패딩이 아직 안 붙은 기기(applied=false) 이면 AndroidRider.getSafeAreaInsets() 의 top/bottom(dp)을
 *     --sat / --sab 에 넣고 html.inset-fallback 클래스를 붙여 CSS 가 안전 여백을 확보한다(이중 패딩 0).
 *   · 브리지가 없는 구버전 APK · 일반 브라우저(PWA)에서는 아무 일도 하지 않는다(무영향).
 *   · 노출(검증용): window.__mrInsets113 · window.__mrInsetsSync()
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__mrInsets113) return;
  var state = { supported: false, applied: true, top: 0, bottom: 0, left: 0, right: 0, at: 0 };
  window.__mrInsets113 = state;

  function setVar(name, value) {
    try { document.documentElement.style.setProperty(name, value); } catch (e) {}
  }

  function sync() {
    try {
      var A = window.AndroidRider;
      if (!A || typeof A.getSafeAreaInsets !== "function") {
        state.supported = false;
        document.documentElement.classList.remove("inset-fallback");
        setVar("--sat", "0px"); setVar("--sab", "0px"); setVar("--sal", "0px"); setVar("--sar", "0px");
        return state;
      }
      var raw = A.getSafeAreaInsets();
      var o = (typeof raw === "string") ? JSON.parse(raw) : (raw || {});
      var top = Math.max(0, Math.round(+o.top || 0));
      var bottom = Math.max(0, Math.round(+o.bottom || 0));
      var left = Math.max(0, Math.round(+o.left || 0));
      var right = Math.max(0, Math.round(+o.right || 0));
      var applied = o.applied !== false;
      state.supported = true;
      state.applied = applied;
      state.top = top; state.bottom = bottom; state.left = left; state.right = right;
      state.at = Date.now();
      if (applied) {
        /* 네이티브 패딩이 처리 중 → 웹은 0 (이중 패딩 금지) */
        document.documentElement.classList.remove("inset-fallback");
        setVar("--sat", "0px"); setVar("--sab", "0px"); setVar("--sal", "0px"); setVar("--sar", "0px");
      } else if (top || bottom || left || right) {
        /* 폴백: 네이티브 패딩이 안 붙은 경우에만 CSS 로 예약 */
        document.documentElement.classList.add("inset-fallback");
        setVar("--sat", top + "px"); setVar("--sab", bottom + "px");
        setVar("--sal", left + "px"); setVar("--sar", right + "px");
      } else {
        document.documentElement.classList.remove("inset-fallback");
        setVar("--sat", "0px"); setVar("--sab", "0px"); setVar("--sal", "0px"); setVar("--sar", "0px");
      }
    } catch (e) {
      state.error = String((e && e.message) || e);
    }
    return state;
  }

  window.__mrInsetsSync = sync;

  function boot() {
    sync();
    /* WebView 첫 프레임 직후엔 브리지/FitSystemWindows 적용 전일 수 있어 몇 번 더 확인(멱등) */
    [120, 600, 1500, 3000, 6000].forEach(function (ms) { try { setTimeout(sync, ms); } catch (e) {} });
    try {
      window.addEventListener("resize", sync);
      window.addEventListener("orientationchange", sync);
      document.addEventListener("visibilitychange", sync);
    } catch (e) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
