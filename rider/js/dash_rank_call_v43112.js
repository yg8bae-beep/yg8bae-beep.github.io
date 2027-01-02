

(function () {
  'use strict';

  var W = window;
  var D = document;
  var DRC = (W.__drcV43112 = W.__drcV43112 || { state: { stageOpen: false }, ready: false });
  var _repositionRaf = 0;
  var _settingStyle = false;

  

  

  function ensureRateCell() {
    var bar = D.getElementById('map-stage-bar');
    if (!bar) return null;
    var cell = D.getElementById('drc-stage-rate');
    if (cell && cell.parentNode === bar) return cell;
    if (cell) cell.remove();
    cell = D.createElement('span');
    cell.id = 'drc-stage-rate';
    cell.className = 'mio-cell drc-rate';
    cell.setAttribute('role', 'status');
    cell.innerHTML = '<small>취소율</small><b>\u2014</b>';
    bar.appendChild(cell);
    return cell;
  }

  function numOfCell(id) {
    var el = D.getElementById(id);
    if (!el) return 0;
    var b = el.querySelector('b') || el;
    var n = parseInt(String(b.textContent || '').replace(/[^0-9-]/g, ''), 10);
    return isFinite(n) ? n : 0;
  }

  function updateCancelRate() {
    var cell = ensureRateCell();
    if (!cell) return;
    var total = numOfCell('map-stage-total');
    var cancel = numOfCell('map-stage-cancel');
    var reject = numOfCell('map-stage-reject');
    var b = cell.querySelector('b');
    var small = cell.querySelector('small');
    var txt, aria, pctStr = '';
    if (total > 0) {
      var pct = Math.round(((cancel + reject) / total) * 1000) / 10;  
      pctStr = pct.toFixed(1);
      txt = pctStr + '%';
      aria = '취소율 ' + txt + ' — 하루 전체 (취소+거절) ÷ 총 배차 = (' + cancel + '+' + reject + ') / ' + total;
    } else {
      txt = '\u2014';
      aria = '취소율 — (총 배차 0건 · 하루 전체 (취소+거절) ÷ 총 배차)';
    }
    if (b && b.textContent !== txt) b.textContent = txt;
    if (small && small.textContent !== '취소율') small.textContent = '취소율';
    cell.setAttribute('data-drc-pct', pctStr);
    cell.setAttribute('title', '취소율 — 하루 전체 (취소+거절) ÷ 총 배차');
    cell.setAttribute('aria-label', aria);
  }

  function syncDashboard() {
    var card = D.getElementById('map-iocard');
    if (!card) return;
    if (DRC.state.stageOpen) card.classList.add('drc-stage-open');
    else card.classList.remove('drc-stage-open');
    var stage = D.getElementById('map-io-stage');
    if (stage && stage.dataset.drcBound !== '1') {
      stage.dataset.drcBound = '1';
      stage.setAttribute('role', 'button');
      stage.setAttribute('tabindex', '0');
    }
    if (stage) {
      stage.setAttribute('aria-expanded', DRC.state.stageOpen ? 'true' : 'false');
      stage.setAttribute('aria-label', DRC.state.stageOpen
        ? '배달 수치 접기 — 얇은 한 줄로 줄이기'
        : '배달 수치 펼치기 — 총 배차·수락·완료·진행·취소·거절');
    }
    try { updateCancelRate(); } catch (e) {}
  }

  function haptic(ms) {
    try {
      var a = W.__rider && W.__rider.actions;
      if (a && typeof a.haptic === 'function') a.haptic(ms || 10);
    } catch (e) {}
  }

  function toggleStage(force) {
    DRC.state.stageOpen = (typeof force === 'boolean') ? force : !DRC.state.stageOpen;
    syncDashboard();
    haptic(10);
  }

  

  var RANK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/>'
    + '<path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/>'
    + '<path d="M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11"/>'
    + '<path d="M12 14v4M8 21h8M9 18h6"/></svg>';

  function retireMapRankButton() {
    var old = D.getElementById('map-rank-btn');
    if (!old) return;
    old.id = 'drc-old-map-rank-btn';
    old.classList.add('drc-retired');
    old.setAttribute('aria-hidden', 'true');
    old.setAttribute('tabindex', '-1');
    old.style.setProperty('display', 'none', 'important');
    old.style.setProperty('pointer-events', 'none', 'important');
    var row = D.getElementById('map-bottom-row');
    if (row) {
      row.setAttribute('aria-hidden', 'true');
      row.style.setProperty('display', 'none', 'important');
    }
    
    try { W.dispatchEvent(new Event('resize')); } catch (e) {}
    W.setTimeout(function () { try { W.dispatchEvent(new Event('resize')); } catch (e) {} }, 160);
    W.setTimeout(function () { try { W.dispatchEvent(new Event('resize')); } catch (e) {} }, 600);
  }

  function ensureRankEntry() {
    if (D.getElementById('drc-rank-entry')) return;
    var wrap = D.getElementById('chat-community');
    if (!wrap) return;
    var head = wrap.querySelector('.cc-head');
    if (!head) return;
    var btn = D.createElement('button');
    btn.id = 'drc-rank-entry';
    btn.type = 'button';
    btn.className = 'drc-rank-entry';
    btn.setAttribute('data-action', 'open-rank');
    btn.setAttribute('data-tab', 'solo');
    btn.setAttribute('aria-label', '랭킹 열기 — 전국 · 우리 동네 라이더 순위');
    btn.innerHTML = '<span class="drc-re-ico" aria-hidden="true">' + RANK_ICON + '</span>'
      + '<span class="drc-re-main"><b>랭킹</b><small>전국 · 우리 동네 라이더 순위 보기</small></span>'
      + '<span class="drc-re-go" aria-hidden="true">\u203A</span>';
    if (head.nextSibling) head.parentNode.insertBefore(btn, head.nextSibling);
    else head.parentNode.appendChild(btn);
  }

  

  function clearSubpopOverride(pop) {
    if (!pop || pop.dataset.drcPos !== '1') return;
    _settingStyle = true;
    try {
      ['position', 'left', 'right', 'top', 'transform'].forEach(function (p) {
        pop.style.removeProperty(p);
      });
      delete pop.dataset.drcPos;
    } finally { _settingStyle = false; }
  }

  function positionSubpop() {
    var host = D.getElementById('map-fabs');
    var pop = D.getElementById('map-subpop');
    var btn = D.getElementById('fab-heat');
    if (!host || !pop || !btn) return;
    if (!host.classList.contains('collapsed') || pop.classList.contains('hidden') || !pop.firstChild) {
      clearSubpopOverride(pop);
      return;
    }
    var r = btn.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;      
    var w = pop.offsetWidth;
    var h = pop.offsetHeight;
    if (!w || !h) return;
    var side = D.documentElement.getAttribute('data-hand-side');
    var left = (side === 'right') ? (r.left - 8 - w) : (r.right + 8);
    var maxLeft = W.innerWidth - 8 - w;
    if (left > maxLeft) left = maxLeft;
    if (left < 8) left = 8;
    var top = r.top + r.height / 2;
    if (top - h / 2 < 8) top = 8 + h / 2;
    if (top + h / 2 > W.innerHeight - 8) top = W.innerHeight - 8 - h / 2;
    _settingStyle = true;
    try {
      pop.style.setProperty('position', 'fixed', 'important');
      pop.style.setProperty('left', Math.round(left) + 'px', 'important');
      pop.style.setProperty('right', 'auto', 'important');
      pop.style.setProperty('top', Math.round(top) + 'px', 'important');
      pop.style.setProperty('transform', 'translateY(-50%)', 'important');
      pop.dataset.drcPos = '1';
    } finally { _settingStyle = false; }
  }

  function scheduleSubpop() {
    if (_repositionRaf) return;
    _repositionRaf = W.requestAnimationFrame(function () {
      _repositionRaf = 0;
      try { positionSubpop(); } catch (e) {}
    });
  }

  

  var HEAT_FILTER_OPTS = [{ v: 'all', l: '전체' }, { v: 'baemin', l: '배민' }, { v: 'coupang', l: '쿠팡' }];
  var HEAT_RADIUS_OPTS = [1, 3, 5];

   
  function riderFn(name) {
    var r = W.__rider || {};
    if (r.actions && typeof r.actions[name] === 'function') return r.actions[name].bind(r.actions);
    if (r.v4335 && typeof r.v4335[name] === 'function') return r.v4335[name].bind(r.v4335);
    return null;
  }

  function heatRadiusNow() {
    var f = riderFn('heatRadiusKm');
    if (f) { try { return f(); } catch (e) {} }
    try { var h = W.__rider.getState().heat; var s = W.__rider.state; return Math.round(Number(s && s.settings && s.settings.heatRadius) || 3); } catch (e) { return 3; }
  }

  function setHeatRadiusCompat(k) {
    var f = riderFn('setHeatRadius');
    if (f) { try { return f(k); } catch (e) {} }
    
    try {
      var S = W.__rider.state;
      S.settings.heatRadius = k;
      try { localStorage.setItem('rider_settings_v2', JSON.stringify(S.settings)); } catch (e) {}
      var A = W.__rider.actions || {};
      if (typeof A.renderMapOverlays === 'function') A.renderMapOverlays();
      if (typeof A.renderHeatBar === 'function') A.renderHeatBar();
      var rl = riderFn('renderHeatLegend');
      if (rl) rl();
      return k;
    } catch (e) { return null; }
  }

  function openHeatOptionsSheet() {
    var rider = W.__rider;
    var A = rider && rider.actions;
    if (!rider || typeof rider.openSheet !== 'function' || !A) return;
    var st = (typeof rider.getState === 'function') ? rider.getState().heat : null;
    var heatOn = !!(st && st.on);
    var curF = (st && st.filter) || 'all';
    var curR = heatRadiusNow();
    var chipsH = HEAT_FILTER_OPTS.map(function (f) {
      return '<button class="mlo-chip' + (f.v === curF ? ' on' : '') + '" type="button" role="radio" aria-checked="' + (f.v === curF ? 'true' : 'false') + '" data-drc-heat-filter="' + f.v + '">' + f.l + '</button>';
    }).join('');
    var chipsR = HEAT_RADIUS_OPTS.map(function (k) {
      return '<button class="mlo-chip' + (k === curR ? ' on' : '') + '" type="button" role="radio" aria-checked="' + (k === curR ? 'true' : 'false') + '" data-drc-heat-radius="' + k + '">' + k + 'km</button>';
    }).join('');
    var body = '<div class="mlo-wrap" id="drc-heat-wrap">'
      + '<div class="mlo-sec-lbl">배달 앱</div><div class="mlo-chips" role="radiogroup" aria-label="콜맵 배달 앱">' + chipsH + '</div>'
      + '<div class="mlo-sec-lbl">표시 반경</div><div class="mlo-chips" role="radiogroup" aria-label="콜맵 표시 반경">' + chipsR + '</div>'
      + '<div class="drc-heat-note">' + (heatOn ? '지금 콜맵 ON — 짧게 누르면 OFF' : '지금 콜맵 OFF — 짧게 누르면 ON')
      + ' · 최근 24시간 실제 픽업(픽업 완료 알림 1건 = +1) 기준으로 지역을 육각형으로 보여줘요.</div>'
      + '</div>';
    rider.openSheet({
      title: '콜맵 · 세부 옵션',
      desc: '지도 실제 픽업 히트맵 — 짧게 누르면 콜맵 ON/OFF',
      sheetClass: 'sheet-mlo',
      body: body,
      onMount: function (el, close) {
        el.querySelectorAll('[data-drc-heat-filter]').forEach(function (b) {
          b.addEventListener('click', function () {
            var v = b.getAttribute('data-drc-heat-filter');
            try {
              var s2 = (typeof rider.getState === 'function') ? rider.getState().heat : null;
              if (!s2 || !s2.on) { if (typeof A.toggleHeatmap === 'function') A.toggleHeatmap(true); }
              if (typeof A.setHeatFilter === 'function') A.setHeatFilter(v);
            } catch (e) {}
            try { if (A.sfx) A.sfx('tick'); } catch (e) {}
            haptic(8);
            try { close(); } catch (e) {}
          });
        });
        el.querySelectorAll('[data-drc-heat-radius]').forEach(function (b) {
          b.addEventListener('click', function () {
            var k = Number(b.getAttribute('data-drc-heat-radius'));
            setHeatRadiusCompat(k);
            try { if (typeof rider.toast === 'function') rider.toast('콜맵 표시 반경 · ' + k + 'km', 'ok'); } catch (e) {}
            try { if (A.sfx) A.sfx('tick'); } catch (e) {}
            haptic(8);
            try { close(); } catch (e) {}
          });
        });
      }
    });
  }

  function bindHeatLongPress() {
    if (DRC.lpBound) return;
    var host = D.getElementById('map-fabs');
    var btn = D.getElementById('fab-heat');
    if (!host || !btn) return;
    DRC.lpBound = true;
    try { btn.setAttribute('aria-label', '콜맵 — 짧게 누르면 실제 픽업 히트맵 ON/OFF, 길게 누르면 세부 옵션'); } catch (e) {}
    var timer = null, sx = 0, sy = 0, active = false, fired = false;

    function clear() { if (timer) { clearTimeout(timer); timer = null; } }
    function cancelHold() { clear(); active = false; btn.classList.remove('drc-holding'); }

    
    D.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      var t = e.target && e.target.closest ? e.target.closest('#fab-heat') : null;
      if (!t) return;
      if (btn.getBoundingClientRect().width < 1) return;   
      active = true; fired = false; sx = e.clientX; sy = e.clientY;
      btn.classList.add('drc-holding');
      clear();
      timer = W.setTimeout(function () {
        timer = null;
        if (!active) return;
        fired = true; active = false;
        btn.classList.remove('drc-holding');
        btn.classList.add('drc-lp-fired');
        W.setTimeout(function () { btn.classList.remove('drc-lp-fired'); }, 280);
        haptic(18);
        try { openHeatOptionsSheet(); } catch (err) {}
      }, 500);
    }, true);

    D.addEventListener('pointermove', function (e) {
      if (!active) return;
      if (Math.hypot((e.clientX || 0) - sx, (e.clientY || 0) - sy) > 10) cancelHold();
    }, true);

    function up() {
      clear();
      if (active) { active = false; btn.classList.remove('drc-holding'); }
      if (fired) W.setTimeout(function () { fired = false; }, 450);
    }
    D.addEventListener('pointerup', up, true);
    D.addEventListener('pointercancel', function () { cancelHold(); fired = false; }, true);

    
    D.addEventListener('click', function (e) {
      if (!fired) return;
      var t = e.target && e.target.closest ? e.target.closest('#fab-heat') : null;
      if (!t) return;
      fired = false;
      e.stopPropagation();
      e.preventDefault();
    }, true);

    
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('selectstart', function (e) { e.preventDefault(); });
    btn.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  

  function startObservers() {
    if (DRC.ready) return;
    DRC.ready = true;

    
    var top = D.getElementById('map-top');
    if (top) {
      new MutationObserver(function () {
        try { syncDashboard(); } catch (e) {}
      }).observe(top, { childList: true, subtree: true });
    }

    
    var pop = D.getElementById('map-subpop');
    if (pop) {
      new MutationObserver(function () {
        if (_settingStyle) return;
        scheduleSubpop();
      }).observe(pop, { attributes: true, attributeFilter: ['class', 'style'], childList: true });
    }
    var fabs = D.getElementById('map-fabs');
    if (fabs) {
      new MutationObserver(function () { scheduleSubpop(); })
        .observe(fabs, { attributes: true, attributeFilter: ['class'] });
    }

    
    var wrap = D.getElementById('chat-community');
    if (wrap) {
      new MutationObserver(function () {
        if (!D.getElementById('drc-rank-entry')) ensureRankEntry();
      }).observe(wrap, { childList: true });
    }

    W.addEventListener('resize', function () {
      try { syncDashboard(); } catch (e) {}
      try { ensureRankEntry(); } catch (e) {}
      scheduleSubpop();
    });
  }

  function boot() {
    retireMapRankButton();
    ensureRankEntry();
    syncDashboard();
    bindHeatLongPress();
    startObservers();
  }

   
  D.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#map-io-stage')) {
      e.preventDefault();
      toggleStage();
      return;
    }
    
    if (t.closest('#tab-chat') || t.closest('[data-cc-view]')) {
      W.setTimeout(ensureRankEntry, 80);
    }
  });

  D.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var a = D.activeElement;
    if (a && a.id === 'map-io-stage') {
      e.preventDefault();
      toggleStage();
    }
  });

   
  function waitReady(tries) {
    tries = tries || 0;
    if (!D.getElementById('map-top') || !theBooted()) {
      if (tries < 600) W.setTimeout(function () { waitReady(tries + 1); }, 100);
      return;
    }
    boot();
  }
  function theBooted() {
    return !!(W.__rider && D.getElementById('map-iocard'));
  }

  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { waitReady(0); });
  else waitReady(0);
})();
