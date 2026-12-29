/* ═══════════════════════════════════════════════════════════════════════════════
 * board_kbd_colmap_v43113.js — v4.3.113 팀 5 드롭인 패치
 *
 *   #58 채팅에서 맵 누르면 키보드 내려가여지
 *       지도 하단 채팅 HUD(#map-chat-hud) 입력창 #mch-input 에 포커스(키보드 올라옴)
 *       상태에서 HUD 바깥(지도·버튼·탭바 등)을 pointerdown / touchstart 하면
 *       즉시 blur() → Android IME 닫힘 + mch 의 220ms blur 처리가 지도 UI 복원.
 *       ※ HUD 내부(전송·접기·칩·로그 등)는 target.closest('#map-chat-hud') 가드로
 *         절대 blur 하지 않는다 (전송·설정 탭이 끊기지 않게).
 *       ※ blur 는 pointerdown 에서만 한다 — preventDefault 금지(그 버튼의 탭 동작 유지).
 *
 *   #59 현황판 자동 맞춤 (짝 CSS: board_kbd_colmap_v43113.css)
 *       v4.3.112 슬림 후 금액이 길어지면 Row2 가 두 줄로 접히고(카드 97→121px)
 *       목표 문구가 잘렸다. #map-top 이 다시 그려질 때마다 실측해
 *       ① 금액 글자 크기(--drc-amt-fs, 현황판 글씨 5단 기준값에서 시작)
 *       ② 1단: 오늘 +N RPM 칩 숨김  ③ 2단: 목표 바 숨김  ④ 3단: 목표 문구 숨김(바 전체폭)
 *       순으로 최소한만 줄여 한 줄(97px)을 유지한다. html[data-drc-fit] 로 상태 저장
 *       (재렌더로 사라지지 않음 · 계속 관측하며 다시 맞춤).
 *
 *   #60 콜맵 은 CSS 담당(메뉴 접힘 시 숨김). 롱프레스/짧은 탭 규칙은
 *       dash_rank_call_v43112.js 그대로 둔다.
 *
 *   원본 공통 파일 무수정. index.html 에 <script src="js/board_kbd_colmap_v43113.js"> 1줄.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var W = window;
  var D = document;
  var BRD = (W.__brd113 = W.__brd113 || { ready: false, fit: '', raf: 0 });

  /* ───────────────────────────────────────────────────────────────────────────
   * #58  채팅 입력 중 지도(밖) 탭 → 키보드 내림
   * ─────────────────────────────────────────────────────────────────────────── */
  function blurChatInputOnOutside(e) {
    var inp = D.getElementById('mch-input');
    if (!inp) return;
    if (D.activeElement !== inp) return;
    var t = e && e.target;
    if (t && t.closest && t.closest('#map-chat-hud')) return;   /* HUD 내부는 그대로 입력 */
    try { inp.blur(); } catch (_e) {}
    try { if (D.activeElement === inp) D.activeElement.blur(); } catch (_e) {}
    try {
      var sel = W.getSelection && W.getSelection();
      if (sel && sel.removeAllRanges) sel.removeAllRanges();
    } catch (_e2) {}
  }
  D.addEventListener('pointerdown', blurChatInputOnOutside, true);
  D.addEventListener('touchstart', blurChatInputOnOutside, { capture: true, passive: true });

  /* ───────────────────────────────────────────────────────────────────────────
   * #74779  접힘(io-folded) 상태에서 접힌 바 본문(#map-sum-bar) 탭 → 펼치기
   *   · ⌄ 버튼(#map-io-fold)은 app 이 처리. 평소 #map-sum-bar 는 '장부 열기'지만
   *     접힌 한 줄 현황판을 누르면 펼치는 것이 기대 동작(#74779 '현황판 안펼쳐짐')
   *   · capture 에서 가로채 장부 이동(data-action=open-ledger)을 막고
   *     #map-io-fold 클릭을 대신 보낸다(접힘 토글·토스트·aria 는 app 로직 그대로).
   * ─────────────────────────────────────────────────────────────────────────── */
  D.addEventListener('click', function (e) {
    var t = e && e.target;
    if (!t || !t.closest) return;
    if (t.closest('#map-io-fold')) return;
    if (!t.closest('#map-sum-bar')) return;
    var card = D.getElementById('map-iocard');
    if (!card || !card.classList.contains('io-folded')) return;
    e.preventDefault();
    e.stopPropagation();
    var foldBtn = D.getElementById('map-io-fold');
    if (foldBtn) foldBtn.click();
  }, true);

  /* ───────────────────────────────────────────────────────────────────────────
   * #59  Row2 한 줄 자동 맞춤
   * ─────────────────────────────────────────────────────────────────────────── */
  var AMT_BASE = { xsmall: 18, small: 20, medium: 21, large: 24, xlarge: 27 };
  var AMT_MIN = 13;

  function boardKey() {
    var k = D.documentElement.getAttribute('data-board-size') || 'medium';
    if (k === 'normal') k = 'medium';
    return AMT_BASE[k] ? k : 'medium';
  }

  function setFit(level, fs) {
    var de = D.documentElement;
    if (level > 0) de.setAttribute('data-drc-fit', String(level));
    else de.removeAttribute('data-drc-fit');
    if (fs) de.style.setProperty('--drc-amt-fs', fs + 'px');
    else de.style.removeProperty('--drc-amt-fs');
    BRD.fit = level + ':' + (fs || '');
  }

  function applyRow2Fit() {
    var card = D.getElementById('map-iocard');
    if (!card) { setFit(0, null); return; }
    if (card.classList.contains('io-folded')) { setFit(0, null); return; }
    var hero = D.getElementById('map-io-hero');
    if (!hero) return;
    var base = AMT_BASE[boardKey()] || 21;
    var txt = hero.querySelector('.map-goal-row .mg-txt');
    if (!txt) { setFit(0, base); return; }
    var clipped = function () { return txt.scrollWidth > txt.clientWidth + 1; };

    /* 0단 — 기준 크기 그대로 */
    setFit(0, base);
    if (!clipped()) return;

    /* 1단 — 오늘 +N RPM 칩 숨김 + 간격 4px, 금액 글씨만 1px씩 줄이며 확인 */
    var fs = base;
    setFit(1, fs);
    while (clipped() && fs > AMT_MIN) {
      fs -= 1;
      setFit(1, fs);
    }
    if (!clipped()) return;

    /* 2단 — 목표 바 숨김 (목표 문구 우선) */
    setFit(2, fs);
    if (!clipped()) return;

    /* 3단 — 목표 문구 숨김 → 목표 바가 전체 폭 */
    setFit(3, fs);
  }

  function scheduleFit() {
    if (BRD.raf) return;
    BRD.raf = W.requestAnimationFrame(function () {
      BRD.raf = 0;
      try { applyRow2Fit(); } catch (_e) {}
    });
  }

  /* ───────────────────────────────────────────────────────────────────────────
   * #60-B  메뉴 펼침 [콜맵] ON → 필터 칩(#map-subpop)을 흐름 안 가로 줄(CSS static)로
   *        app.positionLayerSub 가 박은 inline top/left/right/transform 제거
   *        (inline !important 는 스타일시트로 못 이기므로 JS 로 지운다)
   * ─────────────────────────────────────────────────────────────────────────── */
  var _subClearing = false;
  function clearOpenSubpopInline() {
    if (_subClearing) return;
    var fabs = D.getElementById('map-fabs');
    var pop = D.getElementById('map-subpop');
    if (!fabs || !pop) return;
    if (!fabs.classList.contains('open')) return;
    if (pop.classList.contains('hidden') || !pop.firstChild) return;
    var st = pop.style;
    if (!st.top && !st.left && !st.right && !st.bottom && !st.transform && !st.position) return;
    _subClearing = true;
    try {
      ['position', 'top', 'left', 'right', 'bottom', 'transform', 'width', 'max-width', 'min-width'].forEach(function (p) {
        st.removeProperty(p);
      });
    } finally { _subClearing = false; }
  }
  function scheduleSubClear() {
    if (BRD.subRaf) return;
    BRD.subRaf = W.requestAnimationFrame(function () {
      BRD.subRaf = 0;
      try { clearOpenSubpopInline(); } catch (_e) {}
    });
  }

  function bindObservers() {
    var top = D.getElementById('map-top');
    if (top && !BRD.topObs) {
      BRD.topObs = new MutationObserver(function () { scheduleFit(); });
      BRD.topObs.observe(top, { childList: true, subtree: true });
    }
    var pop = D.getElementById('map-subpop');
    if (pop && !BRD.popObs) {
      BRD.popObs = new MutationObserver(function () { scheduleSubClear(); });
      BRD.popObs.observe(pop, { attributes: true, attributeFilter: ['class', 'style'], childList: true });
    }
    var fabs = D.getElementById('map-fabs');
    if (fabs && !BRD.fabObs) {
      BRD.fabObs = new MutationObserver(function () { scheduleSubClear(); });
      BRD.fabObs.observe(fabs, { attributes: true, attributeFilter: ['class'] });
    }
    if (!BRD.htmlObs) {
      BRD.htmlObs = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var an = muts[i].attributeName;
          if (an === 'data-board-size' || an === 'data-font-scale' || an === 'data-theme') { scheduleFit(); break; }
        }
      });
      BRD.htmlObs.observe(D.documentElement, { attributes: true, attributeFilter: ['data-board-size', 'data-font-scale', 'data-theme'] });
    }
    if (!BRD.resizeBound) {
      BRD.resizeBound = true;
      W.addEventListener('resize', scheduleFit);
      W.addEventListener('orientationchange', scheduleFit);
    }
  }

  /* ───────────────────────────────────────────────────────────────────────────
   * 부트 — app.js(#map-top) 준비를 짧게 기다린다
   * ─────────────────────────────────────────────────────────────────────────── */
  function waitReady(tries) {
    tries = tries || 0;
    if (!D.getElementById('map-top') || !D.getElementById('map-iocard')) {
      if (tries < 600) W.setTimeout(function () { waitReady(tries + 1); }, 100);
      return;
    }
    if (BRD.ready) return;
    BRD.ready = true;
    bindObservers();
    scheduleFit();
  }

  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { waitReady(0); });
  else waitReady(0);
})();
