/* ═══════════════════════════════════════════════════════════════════════════════
 * android_insets_v43113.js — v4.3.113 팀 7 · #62 Android edge-to-edge 안전 여백 브리지 (짝: css/android_insets_v43113.css)
 *
 *   · v4.3.113 APK 부터 네이티브(DecorView 리스너)가 systemBars|displayCutout|ime 인셋을
 *     루트 컨테이너 패딩으로 적용하고 인셋을 CONSUMED 한다 → 이 스크립트는 applied=true 를 보고 --sat/--sab = 0px 유지.
 *   · 만약 네이티브 패딩이 아직 안 붙은 기기(applied=false) 이면 AndroidRider.getSafeAreaInsets() 의 top/bottom(dp)을
 *     v4.3.120 (#81649) 부터는 --android-status-h / --android-nav-h 로 넣어, CSS(fix_v43120.css)가
 *       #app padding-top · #tabbar padding-bottom · 하단 고정 컨트롤 margin-bottom 으로 여백을 확보한다(이중 패딩 0).
 *   · 브리지가 없는 구버전 APK · 일반 브라우저(PWA)에서는 --android-* 변수를 건드리지 않는다(CSS 기본 0px).
 *   · 노출(검증용): window.__mrInsets113 · window.__mrInsetsSync()
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__mrInsets113) return;
  var state = { supported: false, applied: true, top: 0, bottom: 0, left: 0, right: 0, at: 0, barTop: 0, barBottom: 0 };
  window.__mrInsets113 = state;

  function setVar(name, value) {
    try { document.documentElement.style.setProperty(name, value); } catch (e) {}
  }

  /* v4.3.120 (#81649): 웹이 직접 확보해야 할 상단(상태바+컷아웃)·하단(내비바) 높이를 CSS 변수로 노출 */
  function setBarVars(top, bottom) {
    state.barTop = top; state.barBottom = bottom;
    setVar("--android-status-h", top + "px");
    setVar("--android-nav-h", bottom + "px");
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
        setBarVars(0, 0);
      } else if (top || bottom || left || right) {
        /* v4.3.120 (#81649): 네이티브 패딩이 안 붙은 기기 — inset-fallback(#app margin/height) 대신
         * 통일된 CSS 변수 경로로 예약한다(#app padding-top · #tabbar padding-bottom · 하단 고정 컨트롤). */
        document.documentElement.classList.remove("inset-fallback");
        setVar("--sat", top + "px"); setVar("--sab", bottom + "px");
        setVar("--sal", left + "px"); setVar("--sar", right + "px");
        setBarVars(top, bottom);
      } else {
        document.documentElement.classList.remove("inset-fallback");
        setVar("--sat", "0px"); setVar("--sab", "0px"); setVar("--sal", "0px"); setVar("--sar", "0px");
        setBarVars(0, 0);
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
