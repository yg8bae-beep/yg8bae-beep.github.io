/* MAXIMUM SYSTEMS. loader — MXMLoader.show(text)|hide()|track(p,text)|run(fn,text)
   v4.3.128 (2027-01-01) — 실기기 '전체 화면 껌덩색 + 모래시계' 깜빡임(dg_myc8p09z / dg_myc8rlcv) P0 수리
     · 원인: 이 파일이 window.fetch 를 몽키패치해 /api/ · workers.dev · identitytoolkit · securetoken · accounts.google
       요청이면(유휴 중 백그라운드 폴링까지!) 250ms 뒤 전체 화면 #mxml-root(검은 95% + 회전 스피너)를 띄우고
       응답이 오면 60ms 뒤 숨겼다 → 느린 통신마다 화면 전체가 검게 깜빡였다.
     · 수정: 전역 fetch 자동 래핑 제거(백그라운드 통신은 100% 조용히). 로더는 명시적 호출(show/track/run)로만 표시.
       track() 타이머를 공유 변수 대신 요청별 지역 변수로 분리해 동시 요청 count 경합·잔류 오버레이도 제거.
     · API 시그니처(show/hide/track/run/isShown/DELAY/TIMEOUT)는 그대로 유지 — 호출부 0 변경. */
(function () {
  "use strict";
  if (window.MXMLoader) return;
  var DELAY = 250, TIMEOUT = 15000, root, txEl, count = 0, hideTimer, guardT, lastText = "처리 중…", shownAt = 0;
  function ensure() {
    if (root || !document.body) return root;
    root = document.createElement("div");
    root.id = "mxml-root"; root.className = "mxml-root";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = '<div class="mxml-card"><div class="mxml-ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="30" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="6"/><circle class="mxml-arc2" cx="40" cy="40" r="30"/><circle class="mxml-arc" cx="40" cy="40" r="30"/></svg><span class="mxml-m">M</span></div><span class="mxml-tx"></span><span class="mxml-brand">MAXIMUM SYSTEMS.</span></div>';
    document.body.appendChild(root); txEl = root.querySelector(".mxml-tx");
    return root;
  }
  function clearTimers() { if (hideTimer) clearTimeout(hideTimer); if (guardT) clearTimeout(guardT); hideTimer = guardT = 0; }
  function hideNow() { if (!root) return; root.classList.remove("on"); root.setAttribute("aria-hidden", "true"); shownAt = 0; }
  function paint() {
    var r = ensure(); if (!r) return;
    if (txEl) txEl.textContent = lastText;
    r.classList.add("on"); r.setAttribute("aria-hidden", "false"); shownAt = Date.now();
  }
  function show(text) {
    if (text) lastText = String(text).slice(0, 40);
    count = Math.max(1, count + 1); clearTimers(); paint();
    guardT = setTimeout(function () { count = 0; hideNow(); }, TIMEOUT);
  }
  function hide() { count = Math.max(0, count - 1); if (count > 0) return; clearTimers(); hideTimer = setTimeout(hideNow, 60); }
  function track(p, text) {
    if (!p || typeof p.then !== "function") return p;
    var done = 0, t = 0;
    count += 1;
    t = setTimeout(function () { t = 0; if (!done) { if (text) lastText = String(text).slice(0, 40); paint(); } }, DELAY);
    var fin = function () { if (done) return; done = 1; if (t) clearTimeout(t); t = 0; hide(); };
    try { p.then(fin, fin); } catch (e) { fin(); }
    return p;
  }
  function run(fn, text) { var p; try { p = Promise.resolve(fn()); } catch (e) { return Promise.reject(e); } return track(p, text); }
  /* v4.3.128 — 전역 window.fetch 자동 래핑 삭제(백그라운드 /api/ 폴링이 전체 화면 로더를 띄우지 않는다).
     로딩 화면이 꼭 필요한 '막는 동작'(로그인·결제·제출)만 MXMLoader.show()/run() 을 직접 호출한다. */
  /* v4.3.129 P0 (#94836) — 재개 스윕용: 오래 남은 로더 강제 해제 (전역 fetch 래핑은 없음 그대로) */
  function sweep(maxAgeMs) { try { if (root && root.classList.contains("on") && shownAt && (Date.now() - shownAt) > (+maxAgeMs || 8000)) { count = 0; clearTimers(); hideNow(); return true; } } catch (e) {} return false; }
  function forceHide() { count = 0; clearTimers(); hideNow(); }
  window.MXMLoader = { show: show, hide: hide, track: track, run: run, isShown: function () { return !!(root && root.classList.contains("on")); }, sweep: sweep, forceHide: forceHide, DELAY: DELAY, TIMEOUT: TIMEOUT };
})();
