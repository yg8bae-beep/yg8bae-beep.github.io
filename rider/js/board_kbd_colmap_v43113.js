

(function () {
  'use strict';

  var W = window;
  var D = document;
  var BRD = (W.__brd113 = W.__brd113 || { ready: false, fit: '', raf: 0 });

  

  function blurChatInputOnOutside(e) {
    var inp = D.getElementById('mch-input');
    if (!inp) return;
    if (D.activeElement !== inp) return;
    var t = e && e.target;
    if (t && t.closest && t.closest('#map-chat-hud')) return;    
    try { inp.blur(); } catch (_e) {}
    try { if (D.activeElement === inp) D.activeElement.blur(); } catch (_e) {}
    try {
      var sel = W.getSelection && W.getSelection();
      if (sel && sel.removeAllRanges) sel.removeAllRanges();
    } catch (_e2) {}
  }
  D.addEventListener('pointerdown', blurChatInputOnOutside, true);
  D.addEventListener('touchstart', blurChatInputOnOutside, { capture: true, passive: true });

  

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

     
    setFit(0, base);
    if (!clipped()) return;

     
    var fs = base;
    setFit(1, fs);
    while (clipped() && fs > AMT_MIN) {
      fs -= 1;
      setFit(1, fs);
    }
    if (!clipped()) return;

     
    setFit(2, fs);
    if (!clipped()) return;

     
    setFit(3, fs);
  }

  function scheduleFit() {
    if (BRD.raf) return;
    BRD.raf = W.requestAnimationFrame(function () {
      BRD.raf = 0;
      try { applyRow2Fit(); } catch (_e) {}
    });
  }

  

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
