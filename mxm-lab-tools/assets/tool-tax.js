/* MAXIMUM MOBILITY Tools — Quarterly Tax & Take-Home Estimator. Runs 100% in the browser. */
(function () {
  'use strict';
  var SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', AUD: 'A$', SGD: 'S$', INR: '₹', JPY: '¥', KRW: '₩' };
  var ZERO_DECIMAL = { JPY: true, KRW: true };
  var STORAGE_KEY = 'mxm-quarterly-tax-v1';
  var DEFAULTS = { currency: 'USD', revenue: 100000, deductions: 20000, incomeRate: 20, seRate: 15, saved: 4000, quartersLeft: 4 };
  var PRESETS = {
    usfreelancer: { currency: 'USD', revenue: 120000, deductions: 20000, incomeRate: 18, seRate: 15.3, saved: 6000, quartersLeft: 4 },
    uksole: { currency: 'GBP', revenue: 70000, deductions: 8000, incomeRate: 20, seRate: 5, saved: 4000, quartersLeft: 4 },
    euconsult: { currency: 'EUR', revenue: 90000, deductions: 12000, incomeRate: 28, seRate: 18, saved: 5000, quartersLeft: 4 }
  };

  function $(id) { return document.getElementById(id); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function decimals(cur) { return ZERO_DECIMAL[cur] ? 0 : 2; }
  function fmt(v, cur) {
    if (!isFinite(v)) v = 0;
    var d = decimals(cur);
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }
  function num(id, fallback) {
    var el = $(id);
    if (!el) return fallback || 0;
    var v = parseFloat(el.value);
    return isFinite(v) ? v : (fallback || 0);
  }
  function pct(v) { return (Math.round(v * 10) / 10).toFixed(1) + '%'; }
  function int(v) { return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(v)); }

  function readState() {
    return {
      currency: $('t-currency').value,
      revenue: Math.max(0, num('t-revenue', 0)),
      deductions: Math.max(0, num('t-deductions', 0)),
      incomeRate: clamp(num('t-income-rate', 0), 0, 80),
      seRate: clamp(num('t-se-rate', 0), 0, 80),
      saved: Math.max(0, num('t-saved', 0)),
      quartersLeft: clamp(parseInt($('t-quarters').value, 10) || 4, 1, 4)
    };
  }

  function compute(s) {
    var net = Math.max(0, s.revenue - s.deductions);
    var incomeTax = net * s.incomeRate / 100;
    var seTax = net * s.seRate / 100;
    var totalTax = incomeTax + seTax;
    var takeHome = net - totalTax;
    var effRate = net > 0 ? totalTax / net : 0;
    var quarterly = totalTax / 4;
    var monthlySetAside = totalTax / 12;
    var monthlyTakeHome = takeHome / 12;
    var setAsideOfGross = s.revenue > 0 ? totalTax / s.revenue : 0;
    var remaining = Math.max(0, totalTax - s.saved);
    var perRemainingQuarter = s.quartersLeft > 0 ? remaining / s.quartersLeft : 0;
    var perRemainingMonth = s.quartersLeft > 0 ? remaining / (s.quartersLeft * 3) : 0;
    var savedPct = totalTax > 0 ? Math.min(100, s.saved / totalTax * 100) : 100;
    return {
      net: net, incomeTax: incomeTax, seTax: seTax, totalTax: totalTax, takeHome: takeHome,
      effRate: effRate, quarterly: quarterly, monthlySetAside: monthlySetAside,
      monthlyTakeHome: monthlyTakeHome, setAsideOfGross: setAsideOfGross, remaining: remaining,
      perRemainingQuarter: perRemainingQuarter, perRemainingMonth: perRemainingMonth,
      savedPct: savedPct, covered: s.saved >= totalTax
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

    setText('t-quarterly', fmt(r.quarterly, cur));
    setText('t-monthly-set', fmt(r.monthlySetAside, cur));
    setText('t-set-pct', pct(r.setAsideOfGross * 100));
    setText('t-net-profit', fmt(r.net, cur));
    setText('t-income-tax', fmt(r.incomeTax, cur));
    setText('t-se-tax', fmt(r.seTax, cur));
    setText('t-eff-rate', pct(r.effRate * 100));
    setText('t-takehome-year', fmt(r.takeHome, cur));
    setText('t-takehome-month', fmt(r.monthlyTakeHome, cur));

    var sh = r.net > 0 ? r.takeHome / r.net : 0;
    var si = r.net > 0 ? r.incomeTax / r.net : 0;
    var ss = r.net > 0 ? r.seTax / r.net : 0;
    var hero = $('t-hero');
    if (hero) hero.classList.toggle('is-bad', r.takeHome < 0);
    if ($('t-split-home')) $('t-split-home').style.width = Math.max(0, sh * 100).toFixed(2) + '%';
    if ($('t-split-income')) $('t-split-income').style.width = (si * 100).toFixed(2) + '%';
    if ($('t-split-se')) $('t-split-se').style.width = (ss * 100).toFixed(2) + '%';
    setText('t-share-home', pct(sh * 100));
    setText('t-share-income', pct(si * 100));
    setText('t-share-se', pct(ss * 100));

    setText('t-b-revenue', fmt(s.revenue, cur));
    setText('t-b-ded', '−' + fmt(Math.min(s.deductions, s.revenue), cur));
    setText('t-b-net', fmt(r.net, cur));
    setText('t-b-income', fmt(r.incomeTax, cur));
    setText('t-b-se', fmt(r.seTax, cur));
    setText('t-b-total', fmt(r.totalTax, cur));
    setText('t-b-take', fmt(r.takeHome, cur));
    if ($('t-b-income-lbl')) $('t-b-income-lbl').textContent = '(' + s.incomeRate + '%)';
    if ($('t-b-se-lbl')) $('t-b-se-lbl').textContent = '(' + s.seRate + '%)';

    // Set-aside tracker
    setText('t-still', fmt(r.remaining, cur));
    setText('t-tracker-saved', fmt(s.saved, cur));
    setText('t-tracker-total', fmt(r.totalTax, cur));
    setText('t-tracker-quarters', String(s.quartersLeft));
    setText('t-per-quarter', fmt(r.perRemainingQuarter, cur));
    setText('t-per-month', fmt(r.perRemainingMonth, cur));
    setText('t-saved-pct', pct(r.savedPct));
    if ($('t-saved-fill')) $('t-saved-fill').style.width = r.savedPct.toFixed(1) + '%';

    var verdict = $('t-verdict');
    if (verdict) {
      if (r.totalTax <= 0) {
        verdict.className = 'verdict good';
        verdict.textContent = 'No tax is due at these rates — your net profit is $0 or both tax rates are 0%.';
      } else if (r.covered) {
        var ahead = s.saved - r.totalTax;
        verdict.className = 'verdict good';
        verdict.textContent = 'Fully covered: you have set aside ' + fmt(s.saved, cur) + ' against a ' + fmt(r.totalTax, cur) + ' estimate — ' + fmt(ahead, cur) + ' ahead.';
      } else {
        verdict.className = 'verdict warn';
        verdict.textContent = 'You have set aside ' + fmt(s.saved, cur) + ' (' + pct(r.savedPct) + ' of the estimate). Save ' + fmt(r.perRemainingQuarter, cur) + ' per remaining quarter, or ' + fmt(r.perRemainingMonth, cur) + ' a month, to be covered.';
      }
    }

    // Sensitivity table: what if net profit changes
    var tbody = $('t-sens');
    if (tbody) {
      var deltas = [-20, -10, 0, 10, 20];
      var html = '';
      for (var k = 0; k < deltas.length; k++) {
        var d = deltas[k];
        var netK = r.net * (1 + d / 100);
        var incK = netK * s.incomeRate / 100;
        var seK = netK * s.seRate / 100;
        var taxK = incK + seK;
        var takeK = netK - taxK;
        var isCur = d === 0;
        var label = d === 0 ? 'Current profit' : (d > 0 ? '+' : '−') + Math.abs(d) + '% profit';
        html += '<tr class="' + (isCur ? 'hl' : '') + '"><td>' + label + (isCur ? ' (you)' : '') + '</td>' +
          '<td class="num">' + fmt(netK, cur) + '</td>' +
          '<td class="num">' + fmt(taxK, cur) + '</td>' +
          '<td class="num">' + fmt(taxK / 4, cur) + '</td>' +
          '<td class="num">' + fmt(taxK / 12, cur) + '</td>' +
          '<td class="num">' + fmt(takeK, cur) + '</td></tr>';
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

  function applyState(s) {
    $('t-currency').value = s.currency || 'USD';
    if ($('t-currency').selectedIndex < 0) $('t-currency').value = 'USD';
    $('t-revenue').value = s.revenue != null ? s.revenue : DEFAULTS.revenue;
    $('t-deductions').value = s.deductions != null ? s.deductions : DEFAULTS.deductions;
    $('t-income-rate').value = s.incomeRate != null ? s.incomeRate : DEFAULTS.incomeRate;
    $('t-se-rate').value = s.seRate != null ? s.seRate : DEFAULTS.seRate;
    $('t-saved').value = s.saved != null ? s.saved : DEFAULTS.saved;
    $('t-quarters').value = String(s.quartersLeft || DEFAULTS.quartersLeft);
    if ($('t-quarters').selectedIndex < 0) $('t-quarters').value = String(DEFAULTS.quartersLeft);
  }

  function summary() {
    var s = readState();
    var r = compute(s);
    var cur = s.currency;
    return [
      'Quarterly tax & take-home plan — MAXIMUM MOBILITY Tools',
      'Gross revenue: ' + fmt(s.revenue, cur) + ' / year',
      'Business deductions: ' + fmt(s.deductions, cur) + ' / year',
      'Net profit: ' + fmt(r.net, cur),
      'Income tax rate: ' + s.incomeRate + '% → ' + fmt(r.incomeTax, cur),
      'Self-employment / social rate: ' + s.seRate + '% → ' + fmt(r.seTax, cur),
      'Total estimated annual tax: ' + fmt(r.totalTax, cur) + ' (effective ' + pct(r.effRate * 100) + ' of net profit)',
      'Estimated tax per quarter: ' + fmt(r.quarterly, cur),
      'Monthly set-aside: ' + fmt(r.monthlySetAside, cur) + ' (' + pct(r.setAsideOfGross * 100) + ' of gross revenue)',
      'Take-home per year: ' + fmt(r.takeHome, cur) + ' (' + fmt(r.monthlyTakeHome, cur) + ' / month)',
      'Already set aside: ' + fmt(s.saved, cur) + ' — still to save: ' + fmt(r.remaining, cur),
      'Remaining quarters: ' + s.quartersLeft + ' → ' + fmt(r.perRemainingQuarter, cur) + ' per quarter (' + fmt(r.perRemainingMonth, cur) + ' / month)',
      'Estimate only — not tax or financial advice.'
    ].join('\n');
  }

  function init() {
    var saved = loadState();
    applyState(saved || DEFAULTS);
    [$('t-currency'), $('t-revenue'), $('t-deductions'), $('t-income-rate'), $('t-se-rate'), $('t-saved'), $('t-quarters')].forEach(function (el) {
      if (!el) return;
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });

    var presetBtns = document.querySelectorAll('[data-preset]');
    for (var i = 0; i < presetBtns.length; i++) {
      presetBtns[i].addEventListener('click', function (ev) {
        var key = ev.currentTarget.getAttribute('data-preset');
        var p = PRESETS[key];
        if (p) { applyState(p); render(); }
      });
    }

    var reset = $('t-reset');
    if (reset) reset.addEventListener('click', function () { applyState(DEFAULTS); render(); });

    var copyBtn = $('t-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var text = summary();
      if (window.SOT && window.SOT.copyText) {
        window.SOT.copyText(text).then(function (ok) { window.SOT.toast(ok ? 'Summary copied to clipboard' : 'Copy failed — select and copy manually'); });
      }
    });

    var printBtn = $('t-print');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.SOTTax = { compute: compute, readState: readState, render: render };
})();
