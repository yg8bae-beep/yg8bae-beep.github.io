/* MAXIMUM MOBILITY Tools — E-commerce ROAS & Fee Calculator. Runs 100% in the browser. */
(function () {
  'use strict';
  var SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', AUD: 'A$', INR: '₹', JPY: '¥', KRW: '₩' };
  var ZERO_DECIMAL = { JPY: true, KRW: true };
  var STORAGE_KEY = 'sot-ecommerce-v1';
  var DEFAULTS = {
    preset: 'etsy', currency: 'USD', price: 49.99, cogs: 14, ship: 5.20, other: 1.00, returns: 3,
    orders: 150, adspend: 1200, adrev: 4800, sub: 0,
    mktPct: 6.5, mktFixed: 0.20, payPct: 3, payFixed: 0.25
  };
  var PRESETS = {
    etsy: { label: 'Etsy', mktPct: 6.5, mktFixed: 0.20, payPct: 3, payFixed: 0.25, sub: 0 },
    shopify: { label: 'Shopify', mktPct: 0, mktFixed: 0, payPct: 2.9, payFixed: 0.30, sub: 39 },
    amazon: { label: 'Amazon FBA', mktPct: 15, mktFixed: 0, payPct: 0, payFixed: 0, sub: 39.99 },
    ebay: { label: 'eBay', mktPct: 13.25, mktFixed: 0.30, payPct: 0, payFixed: 0, sub: 0 },
    tiktok: { label: 'TikTok Shop', mktPct: 6, mktFixed: 0, payPct: 2.9, payFixed: 0.30, sub: 0 },
    gumroad: { label: 'Gumroad', mktPct: 10, mktFixed: 0, payPct: 0, payFixed: 0, sub: 0 }
  };
  var FEE_FIELDS = ['e-mkt-pct', 'e-mkt-fixed', 'e-pay-pct', 'e-pay-fixed'];

  function $(id) { return document.getElementById(id); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function decimals(cur) { return ZERO_DECIMAL[cur] ? 0 : 2; }
  function fmt(v, cur) {
    if (!isFinite(v)) v = 0;
    var d = decimals(cur);
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }
  function fmtSigned(v, cur) {
    var s = fmt(Math.abs(v), cur);
    if (v > 0.000001) return '+' + s;
    if (v < -0.000001) return '−' + s;
    return s;
  }
  function num(id, fallback) {
    var el = $(id);
    if (!el) return fallback || 0;
    var v = parseFloat(el.value);
    return isFinite(v) ? v : (fallback || 0);
  }
  function pctStr(v) { return (Math.round(v * 1000) / 10).toFixed(1) + '%'; }
  function roasStr(v) { return isFinite(v) ? (Math.round(v * 100) / 100).toFixed(2) + 'x' : '—'; }

  function readState() {
    return {
      preset: $('e-platform-label').getAttribute('data-preset') || 'custom',
      currency: $('e-currency').value,
      price: Math.max(0, num('e-price', 0)),
      cogs: Math.max(0, num('e-cogs', 0)),
      ship: Math.max(0, num('e-ship', 0)),
      other: Math.max(0, num('e-other', 0)),
      returns: clamp(num('e-returns', 0), 0, 100),
      orders: Math.max(0, num('e-orders', 0)),
      adspend: Math.max(0, num('e-adspend', 0)),
      adrev: Math.max(0, num('e-adrev', 0)),
      sub: Math.max(0, num('e-sub', 0)),
      mktPct: clamp(num('e-mkt-pct', 0), 0, 60),
      mktFixed: Math.max(0, num('e-mkt-fixed', 0)),
      payPct: clamp(num('e-pay-pct', 0), 0, 20),
      payFixed: Math.max(0, num('e-pay-fixed', 0))
    };
  }

  function compute(s) {
    var mktFee = s.price * s.mktPct / 100 + s.mktFixed;
    var payFee = s.price * s.payPct / 100 + s.payFixed;
    var fees = mktFee + payFee;
    var retCost = s.price * s.returns / 100;
    var directCosts = s.cogs + s.ship + s.other;
    var net = s.price - fees - directCosts - retCost;
    var margin = s.price > 0 ? net / s.price : 0;
    var beRoas = net > 0 ? s.price / net : Infinity;
    var roas = s.adspend > 0 ? s.adrev / s.adspend : 0;
    var acos = s.adrev > 0 ? s.adspend / s.adrev : 0;
    var monthlyGross = net * s.orders;
    var monthlyNet = monthlyGross - s.adspend - s.sub;
    var adProfit = s.adrev * margin - s.adspend;
    var targetRoas = margin > 0.2 ? 1 / (margin - 0.2) : Infinity;
    return {
      mktFee: mktFee, payFee: payFee, fees: fees, retCost: retCost, directCosts: directCosts,
      net: net, margin: margin, beRoas: beRoas, roas: roas, acos: acos,
      monthlyGross: monthlyGross, monthlyNet: monthlyNet, adProfit: adProfit,
      targetRoas: targetRoas, maxCpa: net
    };
  }

  function setText(id, text) { var el = $(id); if (el) el.textContent = text; }

  function render() {
    var s = readState();
    var r = compute(s);
    var cur = s.currency;
    var sym = SYMBOLS[cur] || '$';
    var syms = document.querySelectorAll('.cur-sym');
    for (var i = 0; i < syms.length; i++) syms[i].textContent = sym;

    // hero
    setText('e-net', fmt(r.net, cur));
    setText('e-margin', pctStr(r.margin));
    setText('e-price-echo', fmt(s.price, cur));
    setText('e-beroas-top', roasStr(r.beRoas));
    var hero = $('e-hero');
    if (hero) { if (r.net <= 0) hero.classList.add('is-bad'); else hero.classList.remove('is-bad'); }

    // verdict
    var verdict = $('e-verdict');
    if (verdict) {
      var cls = 'good', msg;
      if (s.price <= 0) { cls = 'warn'; msg = 'Enter a selling price to see your unit economics.'; }
      else if (r.net <= 0) { cls = 'bad'; msg = 'Losing money on every sale — fees and costs of ' + fmt(r.fees + r.directCosts + r.retCost, cur) + ' exceed the ' + fmt(s.price, cur) + ' price.'; }
      else if (s.adspend > 0 && r.adProfit < 0) { cls = 'warn'; msg = 'Each sale earns ' + fmt(r.net, cur) + ', but ads are losing ' + fmt(Math.abs(r.adProfit), cur) + ' this month: your ' + roasStr(r.roas) + ' ROAS is below the ' + roasStr(r.beRoas) + ' break-even.'; }
      else if (s.adspend > 0) { cls = 'good'; msg = 'Profitable: every sale earns ' + fmt(r.net, cur) + ' (before ads) and ads return ' + fmtSigned(r.adProfit, cur) + ' this month at ' + roasStr(r.roas) + ' ROAS.'; }
      else { cls = 'good'; msg = 'Profitable: every sale earns ' + fmt(r.net, cur) + ' before ads.'; }
      verdict.className = 'verdict ' + cls;
      verdict.textContent = msg;
    }

    setText('e-beroas', roasStr(r.beRoas));
    setText('e-roas', roasStr(r.roas));
    setText('e-acos', s.adspend > 0 && s.adrev > 0 ? pctStr(r.acos) : '—');
    setText('e-maxcpa', r.maxCpa > 0 ? fmt(r.maxCpa, cur) : '—');
    setText('e-monthly', fmtSigned(r.monthlyNet, cur));
    setText('e-adprofit', fmtSigned(r.adProfit, cur));
    setText('e-gross', fmt(r.monthlyGross, cur));
    setText('e-targetroas', roasStr(r.targetRoas));

    var monthlyEl = $('e-monthly');
    if (monthlyEl) { monthlyEl.className = 'v ' + (r.monthlyNet >= 0 ? 'good' : 'bad'); }
    var adEl = $('e-adprofit');
    if (adEl) { adEl.className = 'v ' + (r.adProfit >= 0 ? 'good' : 'bad'); }
    var netEl = $('e-net');

    // Split bar widths (as % of price)
    function w(v) { return s.price > 0 ? clamp(v / s.price * 100, 0, 100).toFixed(2) + '%' : '0%'; }
    $('e-s-mkt').style.width = w(r.mktFee);
    $('e-s-pay').style.width = w(r.payFee);
    $('e-s-cogs').style.width = w(s.cogs);
    $('e-s-ship').style.width = w(s.ship);
    $('e-s-other').style.width = w(s.other);
    $('e-s-ret').style.width = w(r.retCost);
    $('e-s-net').style.width = w(Math.max(0, r.net));

    setText('e-l-mkt', fmt(r.mktFee, cur));
    setText('e-l-pay', fmt(r.payFee, cur));
    setText('e-l-cogs', fmt(s.cogs, cur));
    setText('e-l-ship', fmt(s.ship, cur));
    setText('e-l-other', fmt(s.other, cur));
    setText('e-l-ret', fmt(r.retCost, cur));
    setText('e-l-net', fmt(r.net, cur));

    setText('e-b-price', fmt(s.price, cur));
    setText('e-b-mkt', '−' + fmt(r.mktFee, cur));
    setText('e-b-pay', '−' + fmt(r.payFee, cur));
    setText('e-b-cost', '−' + fmt(r.directCosts, cur));
    setText('e-b-ret', '−' + fmt(r.retCost, cur));
    setText('e-b-net', fmt(r.net, cur));

    // ROAS ladder
    var tbody = $('e-ladder');
    if (tbody) {
      var rows = [];
      var html = '';
      if (isFinite(r.beRoas) && r.beRoas > 0) {
        html += '<tr><td><strong>Break-even — ' + roasStr(r.beRoas) + '</strong></td>' +
          '<td class="num">' + fmt(r.beRoas * s.adspend, cur) + '</td>' +
          '<td class="num">' + fmt(0, cur) + '</td>' +
          '<td><span class="badge">Break-even</span></td></tr>';
      }
      var levels = [1.5, 2, 2.5, 3, 4, 5];
      for (var k = 0; k < levels.length; k++) {
        var roas = levels[k];
        var rev = roas * s.adspend;
        var profit = rev * r.margin - s.adspend;
        var good = profit >= 0;
        var isCur = Math.abs(roas - r.roas) < 0.25 && s.adspend > 0;
        html += '<tr class="' + (isCur ? 'hl' : '') + '"><td>' + roas.toFixed(1) + 'x' + (isCur ? ' (you)' : '') + '</td>' +
          '<td class="num">' + fmt(rev, cur) + '</td>' +
          '<td class="num" style="color:' + (good ? 'var(--good)' : 'var(--bad)') + ';font-weight:700">' + fmtSigned(profit, cur) + '</td>' +
          '<td><span class="badge ' + (good ? 'badge-good' : 'badge-bad') + '">' + (good ? 'Profitable' : 'Losing money') + '</span></td></tr>';
      }
      tbody.innerHTML = html;
    }

    saveState(s);
    return r;
  }

  function saveState(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) {}
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return null;
      return s;
    } catch (e) { return null; }
  }

  function setPreset(key, keepFeesOnly) {
    var p = PRESETS[key];
    if (!p) return;
    $('e-mkt-pct').value = p.mktPct;
    $('e-mkt-fixed').value = p.mktFixed;
    $('e-pay-pct').value = p.payPct;
    $('e-pay-fixed').value = p.payFixed;
    if (!keepFeesOnly) $('e-sub').value = p.sub;
    $('e-platform-label').textContent = p.label;
    $('e-platform-label').setAttribute('data-preset', key);
    var btns = document.querySelectorAll('[data-epreset]');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-epreset') === key ? 'true' : 'false');
  }

  function applyState(s) {
    $('e-currency').value = s.currency || 'USD';
    if ($('e-currency').selectedIndex < 0) $('e-currency').value = 'USD';
    $('e-price').value = s.price != null ? s.price : DEFAULTS.price;
    $('e-cogs').value = s.cogs != null ? s.cogs : DEFAULTS.cogs;
    $('e-ship').value = s.ship != null ? s.ship : DEFAULTS.ship;
    $('e-other').value = s.other != null ? s.other : DEFAULTS.other;
    $('e-returns').value = s.returns != null ? s.returns : DEFAULTS.returns;
    $('e-orders').value = s.orders != null ? s.orders : DEFAULTS.orders;
    $('e-adspend').value = s.adspend != null ? s.adspend : DEFAULTS.adspend;
    $('e-adrev').value = s.adrev != null ? s.adrev : DEFAULTS.adrev;
    $('e-sub').value = s.sub != null ? s.sub : DEFAULTS.sub;
    $('e-mkt-pct').value = s.mktPct != null ? s.mktPct : DEFAULTS.mktPct;
    $('e-mkt-fixed').value = s.mktFixed != null ? s.mktFixed : DEFAULTS.mktFixed;
    $('e-pay-pct').value = s.payPct != null ? s.payPct : DEFAULTS.payPct;
    $('e-pay-fixed').value = s.payFixed != null ? s.payFixed : DEFAULTS.payFixed;
    var key = s.preset && PRESETS[s.preset] ? s.preset : null;
    if (key) {
      $('e-platform-label').textContent = PRESETS[key].label;
      $('e-platform-label').setAttribute('data-preset', key);
    } else {
      $('e-platform-label').textContent = 'Custom rates';
      $('e-platform-label').setAttribute('data-preset', 'custom');
    }
    var btns = document.querySelectorAll('[data-epreset]');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', key && btns[i].getAttribute('data-epreset') === key ? 'true' : 'false');
  }

  function summary() {
    var s = readState();
    var r = compute(s);
    var cur = s.currency;
    return [
      'E-commerce unit economics — MAXIMUM MOBILITY Tools',
      'Platform: ' + ($('e-platform-label').textContent || 'Custom'),
      'Selling price: ' + fmt(s.price, cur),
      'Marketplace fee: ' + fmt(r.mktFee, cur) + ' | Payment fee: ' + fmt(r.payFee, cur),
      'COGS: ' + fmt(s.cogs, cur) + ' | Shipping: ' + fmt(s.ship, cur) + ' | Other: ' + fmt(s.other, cur) + ' | Returns: ' + fmt(r.retCost, cur),
      'Net profit per order: ' + fmt(r.net, cur) + ' (' + pctStr(r.margin) + ' margin)',
      'Break-even ROAS: ' + roasStr(r.beRoas) + ' | Max profitable CPA per order: ' + (r.maxCpa > 0 ? fmt(r.maxCpa, cur) : '—'),
      'Your ROAS: ' + roasStr(r.roas) + ' | ACoS: ' + (s.adspend > 0 && s.adrev > 0 ? pctStr(r.acos) : '—'),
      'Monthly orders: ' + s.orders + ' | Gross profit before ads: ' + fmt(r.monthlyGross, cur),
      'Ad spend: ' + fmt(s.adspend, cur) + ' | Subscription: ' + fmt(s.sub, cur),
      'Monthly profit after ads: ' + fmtSigned(r.monthlyNet, cur),
      'Profit on ad-attributed sales: ' + fmtSigned(r.adProfit, cur),
      'Estimate only — not financial or tax advice.'
    ].join('\n');
  }

  function init() {
    var saved = loadState();
    applyState(saved || DEFAULTS);

    var ids = ['e-currency', 'e-price', 'e-cogs', 'e-ship', 'e-other', 'e-returns', 'e-orders', 'e-adspend', 'e-adrev', 'e-sub'];
    ids.forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });
    FEE_FIELDS.forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () {
        $('e-platform-label').textContent = 'Custom rates';
        $('e-platform-label').setAttribute('data-preset', 'custom');
        var btns = document.querySelectorAll('[data-epreset]');
        for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', 'false');
        render();
      });
    });

    var presetBtns = document.querySelectorAll('[data-epreset]');
    for (var i = 0; i < presetBtns.length; i++) {
      presetBtns[i].addEventListener('click', function (ev) {
        setPreset(ev.currentTarget.getAttribute('data-epreset'));
        render();
      });
    }

    var reset = $('e-reset');
    if (reset) reset.addEventListener('click', function () { applyState(DEFAULTS); render(); });

    var copyBtn = $('e-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (window.SOT && window.SOT.copyText) {
        window.SOT.copyText(summary()).then(function (ok) { window.SOT.toast(ok ? 'Summary copied to clipboard' : 'Copy failed — select and copy manually'); });
      }
    });
    var printBtn = $('e-print');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.SOTEcom = { compute: compute, readState: readState, render: render, PRESETS: PRESETS };
})();
