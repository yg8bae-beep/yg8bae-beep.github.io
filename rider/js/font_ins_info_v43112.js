/* ═══════════════════════════════════════════════════════════════════════════════
 * font_ins_info_v43112.js — v4.3.112 #7 최소 글씨 바닥선 런타임 안전망 · #8 보험 설명문 느낌표 버튼
 *   · 짝: css/font_ins_info_v43112.css (index.html <link> 맨 끝 = polish_v43111.css 뒤)
 *   · index.html </body> 직전, 기존 <script> 들 맨 끝 뒤에 1줄:
 *       <script src="js/font_ins_info_v43112.js"></script>
 *   · 하는 일 (앱 원본 코드·전역 함수는 읽기만 한다 · 멱등 · 저장소/네트워크 쓰기 0):
 *       #7  CSS 바닥선(font-size < 11px 전수 덮어쓰기)이 못 잡는 나머지 — JS 템플릿 인라인
 *           style="font-size:9px" · em/% 상속 · 글씨 크기 '소'(0.9×)에서 10.8px 로 내려간 요소 — 를
 *           계산된 font-size 기준으로 잡아 max(11px, calc(11px * var(--font-scale,1))) 로 올린다.
 *       #8  시간제 보험 비교 카드: 긴 설명문/법령/과금 기준/유의사항/카드별 보장·조건·출처를
 *           CSS(.fii-on)로 기본 숨김. 제목·항목(kicker) 옆 원형 '!' 버튼, 보험사 카드 우상단
 *           원형 'i' 버튼(터치 44px) → 깔끔한 바텀시트로 내용을 보여준다.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__fontInsInfoV43112) return;
  window.__fontInsInfoV43112 = true;

  var FLOOR_EXPR = 'max(11px, calc(11px * var(--font-scale,1)))';
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, HEAD: 1, META: 1, LINK: 1, TITLE: 1 };

  function qs(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function qsa(sel, root) { try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; } }
  function txt(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* <br> 을 줄바꿈으로 보고 텍스트 줄 배열로 */
  function linesOf(el) {
    if (!el) return [];
    var out = [], cur = '';
    (function walk(node) {
      var kids = node.childNodes;
      for (var i = 0; i < kids.length; i++) {
        var c = kids[i];
        if (c.nodeType === 3) cur += c.nodeValue;
        else if (c.nodeType === 1) {
          if (c.tagName === 'BR') { out.push(cur); cur = ''; }
          else walk(c);
        }
      }
    })(el);
    out.push(cur);
    return out.map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  }
  function scaleKey() {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue('--font-scale');
      return (v || '').trim() || '1';
    } catch (e) { return '1'; }
  }

  /* ═════════════════════════════════════════════════════════════════════════════
   * #7 런타임 글씨 바닥선 안전망
   * ═════════════════════════════════════════════════════════════════════════════ */
  function floorEl(el, key) {
    try {
      if (el.getAttribute('data-fii-fl') !== '1') {
        /* 원래 인라인 font-size(앱 템플릿이 넣은 값)를 기억해 둔다 — 글씨 크기 변경 시 되돌림용 */
        el.setAttribute('data-fii-of', el.style.getPropertyValue('font-size') || '');
        el.setAttribute('data-fii-ofp', el.style.getPropertyPriority('font-size') || '');
      }
      el.style.setProperty('font-size', FLOOR_EXPR, 'important');
      el.setAttribute('data-fii-fl', '1');
      el.setAttribute('data-fii-chk', key);
    } catch (e) {}
  }
  function restoreFloor(el) {
    try {
      el.style.removeProperty('font-size');
      var of = el.getAttribute('data-fii-of') || '';
      if (of) el.style.setProperty('font-size', of, el.getAttribute('data-fii-ofp') || '');
    } catch (e) {}
    el.removeAttribute('data-fii-fl');
  }
  function checkFloorEl(el, key) {
    if (el.getAttribute('data-fii-chk') === key) return 0;
    /* 글씨 크기 설정이 바뀌었으면(다른 key) 바닥선으로 덮었던 값을 원래대로 돌리고 다시 잰다 */
    if (el.getAttribute('data-fii-fl') === '1') restoreFloor(el);
    var fs = 0;
    try { fs = parseFloat(getComputedStyle(el).fontSize) || 0; } catch (e) { fs = 0; }
    if (fs > 0 && fs < 10.99) { floorEl(el, key); return 1; }
    try { el.setAttribute('data-fii-chk', key); } catch (e) {}
    return 0;
  }
  function floorSweep() {
    if (!document.body) return 0;
    var key = scaleKey(), fixed = 0;
    try {
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
      var n;
      while ((n = walker.nextNode())) {
        var v = n.nodeValue;
        if (!v || !v.trim()) continue;
        var p = n.parentElement;
        if (!p) continue;
        if (SKIP_TAGS[p.tagName]) continue;
        fixed += checkFloorEl(p, key);
      }
      /* 입력칸(값·플레이스홀더) 도 같은 바닥선 */
      var flds = qsa('input,textarea,select');
      for (var i = 0; i < flds.length; i++) {
        var f = flds[i];
        if (f.type === 'checkbox' || f.type === 'radio' || f.type === 'hidden') continue;
        fixed += checkFloorEl(f, key);
      }
    } catch (e) {}
    return fixed;
  }

  /* ═════════════════════════════════════════════════════════════════════════════
   * #8 시간제 보험 비교 — 느낌표 버튼 + 바텀시트
   * ═════════════════════════════════════════════════════════════════════════════ */
  function infoBtn(attr, val, label, glyph, extraCls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'fii-info' + (extraCls ? ' ' + extraCls : '');
    b.setAttribute(attr, val);
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-haspopup', 'dialog');
    var g = document.createElement('b');
    g.setAttribute('aria-hidden', 'true');
    g.textContent = glyph;
    b.appendChild(g);
    return b;
  }

  function insHero(card) {
    var hero = qs('.insv-hero', card);
    if (!hero || hero.getAttribute('data-fii-hero') === '1') return;
    var title = qs('.insv-title', hero);
    if (title) {
      var tr = document.createElement('div');
      tr.className = 'fii-trow';
      title.parentNode.insertBefore(tr, title);
      tr.appendChild(title);
      tr.appendChild(infoBtn('data-fii-open', 'guide', '시간제 보험 안내 보기', '!'));
    }
    hero.setAttribute('data-fii-hero', '1');
  }

  function insProducts(card) {
    var list = qs('#insv-list', card);
    if (!list) return;
    qsa('.insv-card', list).forEach(function (c) {
      var pn = c.parentNode;
      if (pn && pn.classList && pn.classList.contains('fii-cw')) return;
      if (!pn) return;
      var wrap = document.createElement('div');
      wrap.className = 'fii-cw';
      pn.insertBefore(wrap, c);
      wrap.appendChild(c);
      var name = txt(qs('.insv-insurer', c));
      var b = infoBtn('data-fii-prod', c.getAttribute('data-insv-pick') || '', (name || '보험 상품') + ' 보장·조건 자세히 보기', 'i', 'fii-prod');
      wrap.appendChild(b);
    });
  }

  function insPass() {
    var card = document.getElementById('ins-card');
    if (!card) return;
    if (!qs('#insv-list', card)) return;            /* 로딩·오류 카드는 그대로 */
    if (!card.classList.contains('fii-on')) card.classList.add('fii-on');
    insHero(card);
    insProducts(card);
  }

  /* ── 바텀시트 ─────────────────────────────────────────────────────────────── */
  var SHEET = null, _lastFocus = null;

  function ensureSheet() {
    if (SHEET && SHEET.root && SHEET.root.parentNode) return SHEET;
    var root = document.createElement('div');
    root.className = 'fii-root';
    root.id = 'fii-root';
    root.innerHTML =
      '<div class="fii-scrim" data-fii-close="1"></div>' +
      '<div class="fii-panel" role="dialog" aria-modal="true" aria-labelledby="fii-sheet-title">' +
        '<div class="fii-grip" aria-hidden="true"></div>' +
        '<div class="fii-head">' +
          '<span class="fii-headic" aria-hidden="true">!</span>' +
          '<div class="fii-htxt"><h3 class="fii-title" id="fii-sheet-title"></h3><div class="fii-sub" id="fii-sheet-sub"></div></div>' +
          '<button type="button" class="fii-close" data-fii-close="1" aria-label="닫기">✕</button>' +
        '</div>' +
        '<div class="fii-body" id="fii-sheet-body"></div>' +
      '</div>';
    document.body.appendChild(root);
    SHEET = {
      root: root,
      icon: qs('.fii-headic', root),
      title: qs('#fii-sheet-title', root),
      sub: qs('#fii-sheet-sub', root),
      body: qs('#fii-sheet-body', root),
      close: qs('.fii-close', root)
    };
    return SHEET;
  }

  function closeInfo() {
    if (!SHEET || !SHEET.root.classList.contains('fii-show')) return;
    try { SHEET.body.scrollTop = 0; } catch (e) {}
    SHEET.root.classList.remove('fii-show');
    if (_lastFocus && _lastFocus.focus) { try { _lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    _lastFocus = null;
  }

  function showInfo(spec) {
    var S = ensureSheet();
    S.icon.textContent = spec.icon || '!';
    S.title.textContent = spec.title || '';
    S.sub.textContent = spec.sub || '';
    S.sub.style.display = spec.sub ? '' : 'none';
    var html = '';
    (spec.secs || []).forEach(function (sec) {
      html += '<div class="fii-sec">';
      if (sec.t) html += '<div class="fii-sec-t">' + esc(sec.t) + '</div>';
      if (sec.kv && sec.kv.length) {
        html += '<dl class="fii-kv">';
        sec.kv.forEach(function (pair) { html += '<dt>' + esc(pair[0]) + '</dt><dd>' + esc(pair[1] || '—') + '</dd>'; });
        html += '</dl>';
      }
      (sec.p || []).forEach(function (para) { if (para) html += '<p class="fii-p">' + esc(para) + '</p>'; });
      html += '</div>';
    });
    if (spec.foot) html += '<div class="fii-foot">' + esc(spec.foot) + '</div>';
    S.body.innerHTML = html || '<p class="fii-p muted">표시할 안내가 없습니다.</p>';
    _lastFocus = document.activeElement;
    S.root.classList.add('fii-show');
    /* display:none → block 으로 다시 보일 때 브라우저가 이전 스크롤 위치를 되살리므로 한 프레임 뒤에도 0으로 */
    S.body.scrollTop = 0;
    try {
      var bEl = S.body;
      requestAnimationFrame(function () { try { bEl.scrollTop = 0; } catch (e) {} });
    } catch (e) {}
    try { S.close.focus({ preventScroll: true }); } catch (e) {}
  }

  function prodData(id) {
    try {
      var d = window.__INS_RATES;
      if (d && Array.isArray(d.insurers)) {
        for (var i = 0; i < d.insurers.length; i++) if (d.insurers[i].id === id) return d.insurers[i];
      }
    } catch (e) {}
    return null;
  }

  function openGuide(card) {
    var secs = [];
    /* 1) 법적 의무 — 가장 중요한 안내라 맨 위에 */
    var law = qs('.insv-law', card);
    if (law) {
      var lt = txt(qs('b', law));
      var ls = qsa('p', law).map(txt).filter(Boolean);
      if (lt || ls.length) secs.push({ t: lt || '법적 안내', p: ls });
    }
    /* 2) 소개 · 과금 기준 · 할인 · 유의사항 */
    var desc = txt(qs('.insv-desc', card));
    if (desc) secs.push({ t: '어떤 보험인가요', p: [desc] });
    var hint = txt(qs('.insv-calc .insv-hint', card)).replace(/^과금\s*기준\s*[:：]\s*/, '');
    if (hint) secs.push({ t: '과금 기준', p: [hint] });
    var dnote = txt(qs('.insv-sources .insv-hint', card));
    if (dnote) secs.push({ t: '할인 안내', p: [dnote] });
    var disc = txt(qs('.insv-disc', card));
    if (disc) secs.push({ t: '꼭 확인하세요', p: [disc] });
    /* 3) 지금 운송수단 기준 (이륜차가 아닐 때만 있음) */
    var vn = qs('.insv-vnote', card);
    if (vn) {
      var vl = linesOf(vn);
      if (vl.length) secs.push({ t: vl[0], p: vl.slice(1) });
    }
    showInfo({ icon: '!', title: '시간제 보험 안내', sub: '', secs: secs });
  }

  function openProduct(btn) {
    var wrap = btn.parentNode;
    var c = wrap ? qs('.insv-card', wrap) : null;
    if (!c) return;
    var id = c.getAttribute('data-insv-pick') || btn.getAttribute('data-fii-prod') || '';
    var insurer = txt(qs('.insv-insurer', c));
    var product = txt(qs('.insv-product', c));
    var warn = txt(qs('.insv-tag.warn', c));

    var priceEl = qs('.insv-price', c);
    var price = '';
    if (priceEl) {
      var pb = txt(qs('b', priceEl)), ps = txt(qs('span', priceEl)), pe = txt(qs('em', priceEl));
      price = (pb + ps) + (pe ? ' · ' + pe : '');
    }
    var cap = txt(qs('.insv-cap b', c));
    var capS = txt(qs('.insv-cap small', c));
    var plats = qsa('.insv-chip.plat', c).map(txt).filter(Boolean);
    var ages = qsa('.insv-chip:not(.plat)', c).map(txt).filter(Boolean);

    var kv = [];
    if (price) kv.push(['시간당', price]);
    if (cap) kv.push([capS || '일 상한', cap]);
    if (ages.length) kv.push(['연령', ages.join(' · ')]);
    if (plats.length) kv.push(['가입 앱', plats.join(' · ')]);

    var coverage = '', condition = '', hourlyNote = '', note = '';
    qsa('.insv-line', c).forEach(function (l) {
      var b = qs('b', l);
      var t = txt(l);
      if (b) {
        var k = txt(b);
        var v = t.slice(k.length).trim();
        if (k === '보장') coverage = v;
        else if (k === '조건') condition = v;
        else kv.push([k, v]);
      } else if (t.indexOf('※') === 0) {
        note = t.replace(/^※\s*/, '');
      } else {
        hourlyNote = t;
      }
    });

    var footSpans = qsa('.insv-foot span', c).map(txt).filter(Boolean);
    var foot = footSpans.join(' · ');
    var pd = prodData(id);
    var capNote = pd && pd.capNote ? String(pd.capNote) : '';

    var secs = [];
    if (kv.length) secs.push({ t: '요금', kv: kv });
    if (coverage) secs.push({ t: '보장', p: [coverage] });
    if (condition) secs.push({ t: '가입 조건', p: [condition] });
    if (hourlyNote) secs.push({ t: '시간대별 요금 메모', p: [hourlyNote] });
    if (note) secs.push({ t: '참고', p: [note] });
    if (capNote) secs.push({ t: '일 상한 안내', p: [capNote] });

    showInfo({
      icon: 'i',
      title: insurer || '보험 상품',
      sub: (product || '') + (warn ? ' · ' + warn : ''),
      secs: secs,
      foot: foot
    });
  }

  /* ── 클릭 위임 ────────────────────────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t || !t.closest) return;
    var closeEl = t.closest('[data-fii-close]');
    if (closeEl) { closeInfo(); return; }
    var prod = t.closest('[data-fii-prod]');
    if (prod) { try { openProduct(prod); } catch (err) {} return; }
    var op = t.closest('[data-fii-open]');
    if (op) {
      var card = document.getElementById('ins-card');
      if (!card) return;
      var kind = op.getAttribute('data-fii-open');
      if (kind === 'guide') openGuide(card);
      return;
    }
  }, false);

  document.addEventListener('keydown', function (e) {
    if (!SHEET || !SHEET.root.classList.contains('fii-show')) return;
    if (e.key === 'Escape' || e.key === 'Esc') { closeInfo(); }
  }, false);

  /* ═════════════════════════════════════════════════════════════════════════════
   * 스케줄러 — DOM 변경을 150ms 디바운스로 몰아 한 번씩 (멱등)
   * ═════════════════════════════════════════════════════════════════════════════ */
  var _t = 0;
  function pass() {
    try { insPass(); } catch (e) {}
    try { floorSweep(); } catch (e) {}
  }
  function schedule() {
    if (_t) return;
    _t = setTimeout(function () { _t = 0; pass(); }, 150);
  }
  function start() {
    pass();
    try {
      var mo = new MutationObserver(function () { schedule(); });
      mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-font-scale', 'data-theme'] });
    } catch (e) {}
    /* 글씨 크기 변경 직후 한 번 더 (CSS 변수는 속성 변경만으로 observer 가 못 잡음) */
    document.addEventListener('click', function () { setTimeout(function () { try { floorSweep(); } catch (e) {} }, 60); }, false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  /* 검증용 읽기 전용 핸들 */
  try {
    window.__fontInsInfoV43112Api = { pass: pass, sweep: floorSweep, open: showInfo, close: closeInfo };
  } catch (e) {}
})();
