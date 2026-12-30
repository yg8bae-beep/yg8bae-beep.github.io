

(function () {
  "use strict";
  if (window.__mrInsets113) return;
  var state = { supported: false, applied: true, top: 0, bottom: 0, left: 0, right: 0, at: 0, barTop: 0, barBottom: 0 };
  window.__mrInsets113 = state;

  function setVar(name, value) {
    try { document.documentElement.style.setProperty(name, value); } catch (e) {}
  }

   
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
         
        document.documentElement.classList.remove("inset-fallback");
        setVar("--sat", "0px"); setVar("--sab", "0px"); setVar("--sal", "0px"); setVar("--sar", "0px");
        setBarVars(0, 0);
      } else if (top || bottom || left || right) {
        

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
