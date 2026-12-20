/* MAXIMUM MOBILITY Tools — Freelance Hourly & Tax Calculator. Runs 100% in the browser. */
(function () {
  'use strict';
  var SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', AUD: 'A$', SGD: 'S$', INR: '₹', JPY: '¥', KRW: '₩' };
  var ZERO_DECIMAL = { JPY: true, KRW: true };
  var STORAGE_KEY = 'sot-freelance-v1';
  var DEFAULTS = { currency: 'USD', income: 75000, expenses: 6000, tax: 30, hours: 25, weeksOff: 5, buffer: 10 };
  var PRESETS = {
    usdev: { currency: 'USD', income: 120000, expenses: 9000, tax: 32, hours: 30, weeksOff: 4, buffer: 15 },
    ukdesign: { currency: 'GBP', income: 55000, expenses: 4000, tax: 28, hours: 25, weeksOff: 6, buffer: 10 },
    euconsult: { currency: 'EUR', income: 70000, expenses: 5000, tax: 35, hours: 20, weeksOff: 6, buffer: 15 }
  };
  var FIELDS = ['income', 'expenses', 'tax', 'hours', 'weeksOff', 'buffer'];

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

  function readState() {
    return {
      currency: $('f-currency').value,
      income: Math.max(0, num('f-income', 0)),
      expenses: Math.max(0, num('f-expenses', 0)),
      tax: clamp(num('f-tax', 0), 0, 90),
      hours: clamp(num('f-hours', 1), 1, 80),
      weeksOff: clamp(num('f-weeksoff', 0), 0, 40),
      buffer: clamp(num('f-buffer', 0), 0, 100)
    };
  }

  function compute(s) {
    var t = s.tax / 100;
    var b = s.buffer / 100;
    var weeks = 52 - s.weeksOff;
    var hoursYear = s.hours * weeks;
    var pretax = s.income / (1 - t);
    var floor = pretax + s.expenses;
    var revenue = floor * (1 + b);
    var hourlyMin = hoursYear > 0 ? floor / hoursYear : 0;
    var hourlyRec = hoursYear > 0 ? revenue / hoursYear : 0;
    var day = hourlyRec * 8;
    var taxAnnual = (revenue - s.expenses) * t;
    var takeHome = revenue - s.expenses - taxAnnual;
    var bufferAmt = revenue - floor;
    return {
      weeks: weeks, hoursYear: hoursYear, pretax: pretax, floor: floor, revenue: revenue,
      hourlyMin: hourlyMin, hourlyRec: hourlyRec, day: day, taxAnnual: taxAnnual,
      taxQuarter: taxAnnual / 4, takeHome: takeHome, bufferAmt: bufferAmt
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

    setText('f-hourly-rec', fmt(r.hourlyRec, cur));
    setText('f-hourly-min', fmt(r.hourlyMin, cur));
    setText('f-buffer-echo', s.buffer + '%');
    setText('f-day', fmt(r.day, cur));
    setText('f-revenue', fmt(r.revenue, cur));
    setText('f-tax-annual', fmt(r.taxAnnual, cur));
    setText('f-tax-quarter', fmt(r.taxQuarter, cur));
    setText('f-takehome', fmt(r.takeHome, cur));
    setText('f-hours-year', new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(r.hoursYear)));

    var sh = r.revenue > 0 ? r.takeHome / r.revenue : 0;
    var st = r.revenue > 0 ? r.taxAnnual / r.revenue : 0;
    var se = r.revenue > 0 ? s.expenses / r.revenue : 0;
    $('f-split-home').style.width = (sh * 100).toFixed(2) + '%';
    $('f-split-tax').style.width = (st * 100).toFixed(2) + '%';
    $('f-split-exp').style.width = (se * 100).toFixed(2) + '%';
    setText('f-share-home', pct(sh * 100));
    setText('f-share-tax', pct(st * 100));
    setText('f-share-exp', pct(se * 100));

    setText('f-floor', fmt(r.floor, cur));
    setText('f-b-exp', fmt(s.expenses, cur));
    setText('f-pretax', fmt(r.pretax, cur));
    setText('f-buf-amt', '+' + fmt(r.bufferAmt, cur));
    setText('f-b-rev', fmt(r.revenue, cur));

    // Sensitivity table
    var tbody = $('f-sens');
    if (tbody) {
      var rows = [15, 20, 25, 30, 35];
      var html = '';
      for (var k = 0; k < rows.length; k++) {
        var h = rows[k];
        var hy = h * r.weeks;
        var minR = hy > 0 ? r.floor / hy : 0;
        var recR = hy > 0 ? r.revenue / hy : 0;
        var isCur = Math.abs(h - s.hours) < 0.001;
        html += '<tr class="' + (isCur ? 'hl' : '') + '"><td>' + h + ' h/week' + (isCur ? ' (you)' : '') + '</td>' +
          '<td class="num">' + new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(hy)) + '</td>' +
          '<td class="num">' + fmt(minR, cur) + '</td>' +
          '<td class="num">' + fmt(recR, cur) + '</td>' +
          '<td class="num">' + fmt(r.revenue, cur) + '</td></tr>';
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
    $('f-currency').value = s.currency || 'USD';
    if ($('f-currency').selectedIndex < 0) $('f-currency').value = 'USD';
    $('f-income').value = s.income != null ? s.income : DEFAULTS.income;
    $('f-expenses').value = s.expenses != null ? s.expenses : DEFAULTS.expenses;
    $('f-tax').value = s.tax != null ? s.tax : DEFAULTS.tax;
    $('f-hours').value = s.hours != null ? s.hours : DEFAULTS.hours;
    $('f-weeksoff').value = s.weeksOff != null ? s.weeksOff : DEFAULTS.weeksOff;
    $('f-buffer').value = s.buffer != null ? s.buffer : DEFAULTS.buffer;
  }

  function summary() {
    var s = readState();
    var r = compute(s);
    var cur = s.currency;
    return [
      'Freelance rate plan — MAXIMUM MOBILITY Tools',
      'Take-home goal: ' + fmt(s.income, cur) + ' / year',
      'Business expenses: ' + fmt(s.expenses, cur) + ' / year',
      'Effective tax rate: ' + s.tax + '%',
      'Billable hours: ' + s.hours + ' h/week × ' + r.weeks + ' weeks = ' + Math.round(r.hoursYear) + ' h/year',
      'Risk buffer: ' + s.buffer + '%',
      'Minimum hourly rate: ' + fmt(r.hourlyMin, cur) + '/hr',
      'Recommended hourly rate: ' + fmt(r.hourlyRec, cur) + '/hr',
      'Day rate (8 h): ' + fmt(r.day, cur),
      'Annual revenue target: ' + fmt(r.revenue, cur),
      'Tax set-aside: ' + fmt(r.taxAnnual, cur) + '/year (' + fmt(r.taxQuarter, cur) + '/quarter)',
      'Take-home at recommended rate: ' + fmt(r.takeHome, cur),
      'Estimate only — not tax or financial advice.'
    ].join('\n');
  }

  function init() {
    var saved = loadState();
    applyState(saved || DEFAULTS);
    FIELDS.forEach(function (f) { /* ids bound below */ });
    [$('f-currency'), $('f-income'), $('f-expenses'), $('f-tax'), $('f-hours'), $('f-weeksoff'), $('f-buffer')].forEach(function (el) {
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

    var reset = $('f-reset');
    if (reset) reset.addEventListener('click', function () { applyState(DEFAULTS); render(); });

    var copyBtn = $('f-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var text = summary();
      if (window.SOT && window.SOT.copyText) {
        window.SOT.copyText(text).then(function (ok) { window.SOT.toast(ok ? 'Summary copied to clipboard' : 'Copy failed — select and copy manually'); });
      }
    });

    var printBtn = $('f-print');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.SOTFreelance = { compute: compute, readState: readState, render: render };
})();
