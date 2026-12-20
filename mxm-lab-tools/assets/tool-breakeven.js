/* MAXIMUM MOBILITY Tools — Small Business Break-Even & Rent-Ratio Calculator. Runs 100% in the browser. */
(function () {
  'use strict';
  var SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', AUD: 'A$', SGD: 'S$', INR: '₹', JPY: '¥', KRW: '₩' };
  var ZERO_DECIMAL = { JPY: true, KRW: true };
  var STORAGE_KEY = 'mxm-breakeven-v1';
  var DEFAULTS = { currency: 'USD', rent: 3000, otherFixed: 4000, price: 45, varPct: 30, varFixed: 1.5, days: 26, target: 5000, revenue: 25000 };
  var PRESETS = {
    retail: { currency: 'USD', rent: 3000, otherFixed: 4000, price: 45, varPct: 30, varFixed: 1.5, days: 26, target: 5000, revenue: 25000 },
    coffee: { currency: 'USD', rent: 2500, otherFixed: 5500, price: 7.5, varPct: 30, varFixed: 0.35, days: 28, target: 3500, revenue: 30000 },
    salon: { currency: 'USD', rent: 2200, otherFixed: 1800, price: 65, varPct: 15, varFixed: 2, days: 24, target: 4500, revenue: 15000 }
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
  function ceilInt(v) { return isFinite(v) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.ceil(v - 1e-9)) : '—'; }

  function readState() {
    return {
      currency: $('b-currency').value,
      rent: Math.max(0, num('b-rent', 0)),
      otherFixed: Math.max(0, num('b-other-fixed', 0)),
      price: Math.max(0, num('b-price', 0)),
      varPct: clamp(num('b-var-pct', 0), 0, 100),
      varFixed: Math.max(0, num('b-var-fixed', 0)),
      days: clamp(num('b-days', 1), 1, 31),
      target: Math.max(0, num('b-target', 0)),
      revenue: Math.max(0, num('b-revenue', 0))
    };
  }

  function compute(s) {
    var totalFixed = s.rent + s.otherFixed;
    var unitVar = s.price * s.varPct / 100 + s.varFixed;
    var contribution = s.price - unitVar;
    var achievable = contribution > 0 && s.price > 0;
    var margin = s.price > 0 ? contribution / s.price : 0;
    var beUnits = achievable ? totalFixed / contribution : Infinity;
    var beRevenue = achievable ? beUnits * s.price : Infinity;
    var bePerDay = achievable ? beUnits / s.days : Infinity;
    var targetUnits = achievable ? (totalFixed + s.target) / contribution : Infinity;
    var targetRevenue = achievable ? targetUnits * s.price : Infinity;
    var targetPerDay = achievable ? targetUnits / s.days : Infinity;
    var expectedUnits = s.price > 0 ? s.revenue / s.price : 0;
    var expectedVar = s.revenue * s.varPct / 100 + expectedUnits * s.varFixed;
    var expectedProfit = s.revenue - expectedVar - totalFixed;
    var expectedMargin = s.revenue > 0 ? expectedProfit / s.revenue : 0;
    var rentRatio = s.revenue > 0 ? s.rent / s.revenue : 0;
    var rentRatioBE = achievable && beRevenue > 0 ? s.rent / beRevenue : 0;
    var revFor10 = s.rent / 0.10;
    var revFor15 = s.rent / 0.15;
    var rentStatus = rentRatio <= 0.10 ? 'good' : (rentRatio <= 0.15 ? 'warn' : 'bad');
    return {
      totalFixed: totalFixed, unitVar: unitVar, contribution: contribution, achievable: achievable,
      margin: margin, beUnits: beUnits, beRevenue: beRevenue, bePerDay: bePerDay,
      targetUnits: targetUnits, targetRevenue: targetRevenue, targetPerDay: targetPerDay,
      expectedUnits: expectedUnits, expectedVar: expectedVar, expectedProfit: expectedProfit,
      expectedMargin: expectedMargin, rentRatio: rentRatio, rentRatioBE: rentRatioBE,
      revFor10: revFor10, revFor15: revFor15, rentStatus: rentStatus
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

    var hero = $('b-hero');
    if (hero) hero.classList.toggle('is-bad', !r.achievable);
    if (!r.achievable) {
      setText('b-be-revenue', 'Not achievable');
      setText('b-hero-sub', 'Your variable cost per sale is ' + fmt(r.unitVar, cur) + ' against a sale price of ' + fmt(s.price, cur) + '. Raise the price or cut variable costs.');
      setText('b-be-units', '—');
      setText('b-be-day', '—');
      setText('b-contrib', '—');
      setText('b-margin', '—');
      setText('b-target-day', '—');
      setText('b-target-rev', '—');
    } else {
      setText('b-be-revenue', fmt(r.beRevenue, cur));
      setText('b-hero-sub', '≈ ' + ceilInt(r.beUnits) + ' sales a month · ' + ceilInt(r.bePerDay) + ' sales a day across ' + int(s.days) + ' open days');
      setText('b-be-units', ceilInt(r.beUnits));
      setText('b-be-day', ceilInt(r.bePerDay));
      setText('b-contrib', fmt(r.contribution, cur));
      setText('b-margin', pct(r.margin * 100));
      setText('b-target-day', ceilInt(r.targetPerDay));
      setText('b-target-rev', fmt(r.targetRevenue, cur));
    }
    setText('b-total-fixed', fmt(r.totalFixed, cur));
    setText('b-exp-profit', fmt(r.expectedProfit, cur));
    setText('b-exp-margin', pct(r.expectedMargin * 100));

    // Verdict on expected revenue
    var verdict = $('b-verdict');
    if (verdict) {
      if (!r.achievable) {
        verdict.className = 'verdict bad';
        verdict.textContent = 'Break-even is not achievable while the variable cost per sale (' + fmt(r.unitVar, cur) + ') is equal to or above the sale price (' + fmt(s.price, cur) + ').';
      } else if (r.expectedProfit > 0) {
        var above = s.revenue - r.beRevenue;
        verdict.className = 'verdict good';
        verdict.textContent = 'At ' + fmt(s.revenue, cur) + ' expected monthly revenue you are ' + fmt(above, cur) + ' above break-even — about ' + fmt(r.expectedProfit, cur) + ' profit a month.';
      } else if (Math.abs(r.expectedProfit) < 0.005) {
        verdict.className = 'verdict warn';
        verdict.textContent = 'At ' + fmt(s.revenue, cur) + ' expected monthly revenue you are exactly at break-even — no profit and no loss.';
      } else {
        verdict.className = 'verdict bad';
        verdict.textContent = 'At ' + fmt(s.revenue, cur) + ' expected monthly revenue you are ' + fmt(r.beRevenue - s.revenue, cur) + ' short of break-even — a loss of ' + fmt(Math.abs(r.expectedProfit), cur) + ' a month.';
      }
    }

    // P&L breakdown
    setText('b-b-revenue', fmt(s.revenue, cur));
    setText('b-b-var', '−' + fmt(r.expectedVar, cur));
    setText('b-b-var-lbl', '(' + s.varPct + '% + ' + fmt(s.varFixed, cur) + '/sale)');
    setText('b-b-rent', '−' + fmt(s.rent, cur));
    setText('b-b-other', '−' + fmt(s.otherFixed, cur));
    setText('b-b-profit', fmt(r.expectedProfit, cur));

    // Split bar of expected revenue
    var vShare = s.revenue > 0 ? r.expectedVar / s.revenue : 0;
    var fShare = s.revenue > 0 ? r.totalFixed / s.revenue : 0;
    var pShare = s.revenue > 0 ? Math.max(0, r.expectedProfit) / s.revenue : 0;
    if ($('b-split-profit')) $('b-split-profit').style.width = Math.min(100, pShare * 100).toFixed(2) + '%';
    if ($('b-split-fixed')) $('b-split-fixed').style.width = Math.min(100, fShare * 100).toFixed(2) + '%';
    if ($('b-split-var')) $('b-split-var').style.width = Math.min(100, vShare * 100).toFixed(2) + '%';
    setText('b-share-profit', pct(pShare * 100));
    setText('b-share-fixed', pct(fShare * 100));
    setText('b-share-var', pct(vShare * 100));

    // Rent ratio panel
    var rentHero = $('b-rent-hero');
    if (rentHero) rentHero.classList.toggle('is-bad', r.rentStatus === 'bad');
    setText('b-rent-ratio', pct(r.rentRatio * 100));
    setText('b-rent-sub', 'Monthly rent ' + fmt(s.rent, cur) + ' ÷ expected revenue ' + fmt(s.revenue, cur));
    setText('b-rent-kpi', fmt(s.rent, cur));
    var fillPct = Math.min(100, (r.rentRatio / 0.30) * 100);
    if ($('b-rent-fill')) $('b-rent-fill').style.width = fillPct.toFixed(1) + '%';
    if ($('b-rent-fill')) $('b-rent-fill').classList.toggle('is-bad', r.rentStatus === 'bad');
    setText('b-rent-at-be', r.achievable && r.rentRatioBE > 0 ? pct(r.rentRatioBE * 100) : '—');
    setText('b-rev-10', fmt(r.revFor10, cur));
    setText('b-rev-15', fmt(r.revFor15, cur));
    var rentVerdict = $('b-rent-verdict');
    if (rentVerdict) {
      if (r.rentStatus === 'good') {
        rentVerdict.className = 'verdict good';
        rentVerdict.textContent = 'Healthy: rent is ' + pct(r.rentRatio * 100) + ' of expected revenue — under the 10% guideline many retail and café businesses aim for.';
      } else if (r.rentStatus === 'warn') {
        rentVerdict.className = 'verdict warn';
        rentVerdict.textContent = 'Watch zone: rent is ' + pct(r.rentRatio * 100) + ' of expected revenue — above the 10% guideline many retail and café businesses use. Revenue of ' + fmt(r.revFor10, cur) + ' a month would bring it to 10%.';
      } else {
        rentVerdict.className = 'verdict bad';
        rentVerdict.textContent = 'High: rent is ' + pct(r.rentRatio * 100) + ' of expected revenue — above 15%, which leaves little room for costs and profit. Revenue of ' + fmt(r.revFor15, cur) + ' a month would bring it to 15%.';
      }
      if (s.revenue <= 0) {
        rentVerdict.className = 'verdict warn';
        rentVerdict.textContent = 'Enter an expected monthly revenue to see your rent ratio.';
      }
    }

    // Sensitivity: if rent changes
    var tbody = $('b-sens');
    if (tbody) {
      var deltas = [-20, -10, 0, 10, 20];
      var html = '';
      for (var k = 0; k < deltas.length; k++) {
        var d = deltas[k];
        var rentK = s.rent * (1 + d / 100);
        var fixedK = rentK + s.otherFixed;
        var beUnitsK = r.achievable ? fixedK / r.contribution : Infinity;
        var beRevK = r.achievable ? beUnitsK * s.price : Infinity;
        var beDayK = r.achievable ? beUnitsK / s.days : Infinity;
        var ratioK = s.revenue > 0 ? rentK / s.revenue : 0;
        var isCur = d === 0;
        var label = d === 0 ? 'Current rent' : (d > 0 ? '+' : '−') + Math.abs(d) + '% rent';
        html += '<tr class="' + (isCur ? 'hl' : '') + '"><td>' + label + (isCur ? ' (you)' : '') + '</td>' +
          '<td class="num">' + fmt(rentK, cur) + '</td>' +
          '<td class="num">' + fmt(fixedK, cur) + '</td>' +
          '<td class="num">' + (r.achievable ? fmt(beRevK, cur) : '—') + '</td>' +
          '<td class="num">' + (r.achievable ? ceilInt(beDayK) : '—') + '</td>' +
          '<td class="num">' + pct(ratioK * 100) + '</td></tr>';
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
    $('b-currency').value = s.currency || 'USD';
    if ($('b-currency').selectedIndex < 0) $('b-currency').value = 'USD';
    $('b-rent').value = s.rent != null ? s.rent : DEFAULTS.rent;
    $('b-other-fixed').value = s.otherFixed != null ? s.otherFixed : DEFAULTS.otherFixed;
    $('b-price').value = s.price != null ? s.price : DEFAULTS.price;
    $('b-var-pct').value = s.varPct != null ? s.varPct : DEFAULTS.varPct;
    $('b-var-fixed').value = s.varFixed != null ? s.varFixed : DEFAULTS.varFixed;
    $('b-days').value = s.days != null ? s.days : DEFAULTS.days;
    $('b-target').value = s.target != null ? s.target : DEFAULTS.target;
    $('b-revenue').value = s.revenue != null ? s.revenue : DEFAULTS.revenue;
  }

  function summary() {
    var s = readState();
    var r = compute(s);
    var cur = s.currency;
    var lines = [
      'Small business break-even & rent ratio — MAXIMUM MOBILITY Tools',
      'Monthly rent: ' + fmt(s.rent, cur),
      'Other monthly fixed costs: ' + fmt(s.otherFixed, cur) + ' → total fixed ' + fmt(r.totalFixed, cur),
      'Average sale price: ' + fmt(s.price, cur),
      'Variable cost per sale: ' + fmt(r.unitVar, cur) + ' (' + s.varPct + '% + ' + fmt(s.varFixed, cur) + ') → contribution ' + fmt(r.contribution, cur) + ' (' + pct(r.margin * 100) + ')',
      'Open days per month: ' + int(s.days),
      'Expected monthly revenue: ' + fmt(s.revenue, cur),
      'Break-even revenue per month: ' + (r.achievable ? fmt(r.beRevenue, cur) + ' (' + ceilInt(r.beUnits) + ' sales / month, ' + ceilInt(r.bePerDay) + ' / day)' : 'Not achievable'),
      'Target monthly profit: ' + fmt(s.target, cur) + ' → ' + (r.achievable ? fmt(r.targetRevenue, cur) + ' revenue (' + ceilInt(r.targetPerDay) + ' sales / day)' : '—'),
      'Expected monthly profit: ' + fmt(r.expectedProfit, cur) + ' (' + pct(r.expectedMargin * 100) + ' margin)',
      'Rent ratio at expected revenue: ' + pct(r.rentRatio * 100) + ' (' + r.rentStatus + ')',
      'Revenue for a 10% rent ratio: ' + fmt(r.revFor10, cur) + ' / month; for 15%: ' + fmt(r.revFor15, cur) + ' / month',
      'Estimate only — not financial, tax or legal advice.'
    ];
    return lines.join('\n');
  }

  function init() {
    var saved = loadState();
    applyState(saved || DEFAULTS);
    [$('b-currency'), $('b-rent'), $('b-other-fixed'), $('b-price'), $('b-var-pct'), $('b-var-fixed'), $('b-days'), $('b-target'), $('b-revenue')].forEach(function (el) {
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

    var reset = $('b-reset');
    if (reset) reset.addEventListener('click', function () { applyState(DEFAULTS); render(); });

    var copyBtn = $('b-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var text = summary();
      if (window.SOT && window.SOT.copyText) {
        window.SOT.copyText(text).then(function (ok) { window.SOT.toast(ok ? 'Summary copied to clipboard' : 'Copy failed — select and copy manually'); });
      }
    });

    var printBtn = $('b-print');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.SOTBreakeven = { compute: compute, readState: readState, render: render };
})();
