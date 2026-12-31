/* v4.3.124 — 지도 메뉴 서랍: 로그 분석기(항상) · 관리자 도구(관리자 계정) 1탭 진입 + 로그아웃 재로그인 배너 연결 */
(function () {
  'use strict';
  var bound = false;

  function A() {
    try { return (window.__rider && window.__rider.actions) || null; } catch (e) { return null; }
  }
  function closeMenu() {
    try {
      var a = A();
      if (a && typeof a.setMapMenuOpen === 'function') a.setMapMenuOpen(false);
      else if (a && typeof a.toggleMapMenu === 'function') {
        var f = document.getElementById('map-fabs');
        if (f && f.classList.contains('open')) a.toggleMapMenu();
      }
    } catch (e) {}
  }
  function isAdmin() {
    try {
      var a = A();
      if (a && typeof a.isAdminAccount === 'function') return !!a.isAdminAccount();
      if (a && typeof a.isMasterEmailUser === 'function') return !!a.isMasterEmailUser();
    } catch (e) {}
    return false;
  }
  function syncAdminRow() {
    var el = document.getElementById('mch-menu-admin');
    if (!el) return;
    var on = isAdmin();
    el.classList.toggle('hidden', !on);
    if (on) { el.removeAttribute('hidden'); el.setAttribute('aria-hidden', 'false'); }
    else { el.setAttribute('hidden', ''); el.setAttribute('aria-hidden', 'true'); }
  }
  function bind() {
    if (bound) return;
    var logBtn = document.getElementById('mch-menu-log');
    var admBtn = document.getElementById('mch-menu-admin');
    var reBtn = document.getElementById('auth-relogin-btn');
    if (!logBtn || !admBtn) return;
    bound = true;

    logBtn.addEventListener('click', function (ev) {
      try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
      var a = A();
      closeMenu();
      setTimeout(function () {
        try {
          var act = A();
          if (act && typeof act.diagUnifiedOpenSheet === 'function') act.diagUnifiedOpenSheet(isAdmin() ? 'admin' : 'sheet');
          else if (act && typeof act.openDiagLogSheet === 'function') act.openDiagLogSheet(isAdmin() ? 'admin' : 'sheet');
        } catch (e) {}
      }, 30);
    }, true);

    admBtn.addEventListener('click', function (ev) {
      try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
      closeMenu();
      setTimeout(function () {
        try {
          var act = A();
          if (act && typeof act.openAdminQuickSheet === 'function') act.openAdminQuickSheet();
        } catch (e) {}
      }, 30);
    }, true);

    if (reBtn) {
      reBtn.addEventListener('click', function (ev) {
        try { ev.preventDefault(); } catch (e) {}
        try {
          var act = A();
          if (act && typeof act.triggerGoogleSignIn === 'function') act.triggerGoogleSignIn();
        } catch (e) {}
      });
    }

    var fabs = document.getElementById('map-fabs');
    if (fabs && typeof MutationObserver !== 'undefined' && !fabs.__mchMenuObs) {
      fabs.__mchMenuObs = new MutationObserver(function () { try { syncAdminRow(); } catch (e) {} });
      fabs.__mchMenuObs.observe(fabs, { attributes: true, attributeFilter: ['class'] });
    }
    syncAdminRow();
    /* v4.3.124: 700ms 폴링 제거 — 서랍 class MutationObserver + app.js refreshAdminLogBtn() 이벤트로 동기화 */
    document.addEventListener('click', function () { try { setTimeout(syncAdminRow, 0); } catch (e) {} }, true);
  }

  function boot() {
    if (window.__rider && (window.__rider.actions || window.__rider.state)) { bind(); return; }
    setTimeout(boot, 150);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 300);
})();
