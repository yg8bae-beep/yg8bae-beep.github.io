/* MAXIMUM MOBILITY Tools — Short-Term Rental Break-Even Calculator. Runs 100% in the browser. */
(function () {
  'use strict';
  var SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', AUD: 'A$', JPY: '¥', KRW: '₩' };
  var ZERO_DECIMAL = { JPY: true, KRW: true };
  var STORAGE_KEY = 'sot-rental-v1';
  var NIGHTS_PER_MONTH = 30.4;
  var DEFAULTS = {
    preset: 'city', currency: 'USD', rate: 185, cleanFee: 85, stay: 3, fee: 15, mgmt: 0,
    cleanCost: 70, supplies: 15, fixed: 2550, ltr: 2400, occ: 65
  };
  var PRESETS = {
    city: { rate: 185, cleanFee: 85, stay: 3, fee: 15, mgmt: 0, cleanCost: 70, supplies: 15, fixed: 2550, ltr: 2400, occ: 65 },
    direct: { rate: 175, cleanFee: 80, stay: 3, fee: 3, mgmt: 0, cleanCost: 70, supplies: 15, fixed: 2450, ltr: 2300, occ: 60 },
    managed: { rate: 210, cleanFee: 95, stay: 3, fee: 15, mgmt: 10, cleanCost: 75, supplies: 18, fixed: 2650, ltr: 2450, occ: 70 }
  };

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
  function p1(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  function readState() {
    return {
      currency: $('r-currency').value,
      rate: Math.max(0, num('r-rate', 0)),
      cleanFee: Math.max(0, num('r-cleanfee', 0)),
      stay: clamp(num('r-stay', 1), 1, 60),
      fee: clamp(num('r-fee', 0), 0, 40),
      mgmt: clamp(num('r-mgmt', 0), 0, 50),
      cleanCost: Math.max(0, num('r-cleancost', 0)),
      supplies: Math.max(0, num('r-supplies', 0)),
      fixed: Math.max(0, num('r-fixed', 0)),
      ltr: Math.max(0, num('r-ltr', 0)),
      occ: clamp(num('r-occ', 0), 0, 100)
    };
  }

  function compute(s) {
    var u = 1 - (s.fee + s.mgmt) / 100; // share of gross kept after platform + management fees
    if (u < 0) u = 0;
    var stayGross = s.rate * s.stay + s.cleanFee;
    var stayNet = stayGross * u - s.cleanCost - s.supplies;
    var contribution = stayNet / s.stay; // per booked night
    var beNights = contribution > 0 ? s.fixed / contribution : Infinity;
    var beOcc = beNights / NIGHTS_PER_MONTH * 100;
    var nights = s.occ / 100 * NIGHTS_PER_MONTH;
    var stays = nights / s.stay;
    var gross = s.rate * nights + s.cleanFee * stays;
    var platformFee = gross * s.fee / 100;
    var mgmtFee = gross * s.mgmt / 100;
    var variable = stays * (s.cleanCost + s.supplies);
    var net = gross - platformFee - mgmtFee - variable - s.fixed;
    var margin = gross > 0 ? net / gross : 0;
    var ltrNights = contribution > 0 ? (s.fixed + s.ltr) / contribution : Infinity;
    var ltrOcc = ltrNights / NIGHTS_PER_MONTH * 100;
    var beRate = (nights > 0 && u > 0) ? (s.fixed + stays * (s.cleanCost + s.supplies - s.cleanFee * u)) / (nights * u) : NaN;
    return {
      u: u, stayGross: stayGross, stayNet: stayNet, contribution: contribution, beNights: beNights, beOcc: beOcc,
      nights: nights, stays: stays, gross: gross, platformFee: platformFee, mgmtFee: mgmtFee, variable: variable,
      net: net, margin: margin, ltrNights: ltrNights, ltrOcc: ltrOcc, beRate: beRate
    };
  }

  function profitAtOcc(s, occ) {
    var u = 1 - (s.fee + s.mgmt) / 100;
    if (u < 0) u = 0;
    var nights = occ / 100 * NIGHTS_PER_MONTH;
    var stays = nights / s.stay;
    var gross = s.rate * nights + s.cleanFee * stays;
    var fees = gross * (s.fee + s.mgmt) / 100;
    var variable = stays * (s.cleanCost + s.supplies);
    return { nights: nights, stays: stays, gross: gross, net: gross - fees - variable - s.fixed };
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
    setText('r-net', fmt(r.net, cur));
    setText('r-occ-echo', Math.round(s.occ) + '%');
    setText('r-nights-echo', p1(r.nights));
    setText('r-stays-echo', p1(r.stays));
    setText('r-occ-nights', p1(r.nights));
    var hero = $('r-hero');
    if (hero) { if (r.net < 0) hero.classList.add('is-bad'); else hero.classList.remove('is-bad'); }

    // verdict
    var verdict = $('r-verdict');
    if (verdict) {
      var cls, msg;
      if (r.net >= 0) {
        cls = 'good';
        var above = isFinite(r.beNights) ? Math.max(0, r.nights - r.beNights) : 0;
        msg = 'Covers all monthly costs with ' + fmt(r.net, cur) + ' to spare — ' + p1(above) + ' booked nights above break-even.';
      } else {
        cls = 'bad';
        if (!isFinite(r.beNights)) {
          msg = 'Short by ' + fmt(Math.abs(r.net), cur) + ' a month — at these costs and fees, booked nights never cover the fixed costs. Raise the rate or cut costs.';
        } else {
          var gap = Math.max(0, r.beNights - r.nights);
          msg = 'Short by ' + fmt(Math.abs(r.net), cur) + ' a month — you need ' + p1(gap) + ' more booked nights, or a nightly rate of at least ' + (isFinite(r.beRate) ? fmt(Math.max(0, r.beRate), cur) : '—') + '.';
        }
      }
      verdict.className = 'verdict ' + cls;
      verdict.textContent = msg;
    }

    setText('r-be-occ', isFinite(r.beOcc) ? p1(r.beOcc) + '%' : 'Not achievable');
    setText('r-be-nights', isFinite(r.beNights) ? p1(r.beNights) : '—');
    setText('r-be-rate', isFinite(r.beRate) ? fmt(Math.max(0, r.beRate), cur) : '—');
    if (s.ltr > 0 && isFinite(r.ltrOcc)) {
      setText('r-be-ltr', r.ltrOcc > 100 ? p1(r.ltrOcc) + '%' : p1(r.ltrOcc) + '%');
    } else {
      setText('r-be-ltr', s.ltr <= 0 ? '—' : 'Not achievable');
    }
    setText('r-contrib', isFinite(r.contribution) ? fmt(r.contribution, cur) : '—');
    setText('r-gross', fmt(r.gross, cur));
    setText('r-margin', (Math.round(r.margin * 1000) / 10).toFixed(1) + '%');
    setText('r-stays', p1(r.stays));

    // gauge
    var fill = $('r-gauge-fill');
    if (fill) {
      fill.style.width = clamp(s.occ, 0, 100) + '%';
      if (r.net < 0) fill.classList.add('is-bad'); else fill.classList.remove('is-bad');
    }
    var marker = $('r-gauge-marker');
    if (marker) marker.style.left = isFinite(r.beOcc) ? clamp(r.beOcc, 0, 100) + '%' : '100%';

    // breakdown
    setText('r-b-gross', fmt(r.gross, cur));
    setText('r-b-fee-lbl', '(' + s.fee + '%)');
    setText('r-b-platform', '−' + fmt(r.platformFee, cur));
    setText('r-b-mgmt-lbl', '(' + s.mgmt + '%)');
    setText('r-b-mgmt', r.mgmtFee > 0 ? '−' + fmt(r.mgmtFee, cur) : fmt(0, cur));
    setText('r-b-stays-lbl', '(' + p1(r.stays) + ' stays)');
    setText('r-b-var', '−' + fmt(r.variable, cur));
    setText('r-b-fixed', '−' + fmt(s.fixed, cur));
    setText('r-b-net', fmt(r.net, cur));

    // occupancy table
    var tbody = $('r-table');
    if (tbody) {
      var levels = [30, 50, 70, 90];
      var html = '';
      for (var k = 0; k < levels.length; k++) {
        var occ = levels[k];
        var p = profitAtOcc(s, occ);
        var good = p.net >= 0;
        var isCur = Math.round(s.occ) === occ;
        html += '<tr class="' + (isCur ? 'hl' : '') + '"><td>' + occ + '%' + (isCur ? ' (you)' : '') + '</td>' +
          '<td class="num">' + p1(p.nights) + '</td>' +
          '<td class="num">' + fmt(p.gross, cur) + '</td>' +
          '<td class="num" style="color:' + (good ? 'var(--good)' : 'var(--bad)') + ';font-weight:700">' + fmtSigned(p.net, cur) + '</td>' +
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

  function applyState(s) {
    $('r-currency').value = s.currency || 'USD';
    if ($('r-currency').selectedIndex < 0) $('r-currency').value = 'USD';
    $('r-rate').value = s.rate != null ? s.rate : DEFAULTS.rate;
    $('r-cleanfee').value = s.cleanFee != null ? s.cleanFee : DEFAULTS.cleanFee;
    $('r-stay').value = s.stay != null ? s.stay : DEFAULTS.stay;
    $('r-fee').value = s.fee != null ? s.fee : DEFAULTS.fee;
    $('r-mgmt').value = s.mgmt != null ? s.mgmt : DEFAULTS.mgmt;
    $('r-cleancost').value = s.cleanCost != null ? s.cleanCost : DEFAULTS.cleanCost;
    $('r-supplies').value = s.supplies != null ? s.supplies : DEFAULTS.supplies;
    $('r-fixed').value = s.fixed != null ? s.fixed : DEFAULTS.fixed;
    $('r-ltr').value = s.ltr != null ? s.ltr : DEFAULTS.ltr;
    $('r-occ').value = s.occ != null ? s.occ : DEFAULTS.occ;
    $('r-occ-range').value = s.occ != null ? s.occ : DEFAULTS.occ;
  }

  function summary() {
    var s = readState();
    var r = compute(s);
    var cur = s.currency;
    return [
      'Short-term rental break-even — MAXIMUM MOBILITY Tools',
      'Nightly rate: ' + fmt(s.rate, cur) + ' · Cleaning fee: ' + fmt(s.cleanFee, cur) + ' · Avg stay: ' + s.stay + ' nights',
      'Platform fee: ' + s.fee + '% · Management fee: ' + s.mgmt + '%',
      'Cleaning cost: ' + fmt(s.cleanCost, cur) + ' · Supplies: ' + fmt(s.supplies, cur) + ' per stay',
      'Monthly fixed costs: ' + fmt(s.fixed, cur),
      'Occupancy: ' + s.occ + '% (' + p1(r.nights) + ' nights, ' + p1(r.stays) + ' stays)',
      'Contribution per booked night: ' + (isFinite(r.contribution) ? fmt(r.contribution, cur) : '—'),
      'Break-even occupancy: ' + (isFinite(r.beOcc) ? p1(r.beOcc) + '% (' + p1(r.beNights) + ' nights)' : 'Not achievable'),
      'Break-even nightly rate at this occupancy: ' + (isFinite(r.beRate) ? fmt(Math.max(0, r.beRate), cur) : '—'),
      'Occupancy to beat long-term rent: ' + (s.ltr > 0 && isFinite(r.ltrOcc) ? p1(r.ltrOcc) + '%' : '—'),
      'Monthly gross revenue: ' + fmt(r.gross, cur),
      'Monthly net profit: ' + fmt(r.net, cur) + ' (' + (Math.round(r.margin * 1000) / 10).toFixed(1) + '% margin)',
      'Estimate only — not financial, tax or legal advice.'
    ].join('\n');
  }

  function init() {
    var saved = loadState();
    applyState(saved || DEFAULTS);

    ['r-currency', 'r-rate', 'r-cleanfee', 'r-stay', 'r-fee', 'r-mgmt', 'r-cleancost', 'r-supplies', 'r-fixed', 'r-ltr'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });

    var occ = $('r-occ');
    var range = $('r-occ-range');
    if (occ) occ.addEventListener('input', function () { if (range) range.value = clamp(parseFloat(occ.value) || 0, 0, 100); render(); });
    if (range) range.addEventListener('input', function () { if (occ) occ.value = range.value; render(); });

    var presetBtns = document.querySelectorAll('[data-rpreset]');
    for (var i = 0; i < presetBtns.length; i++) {
      presetBtns[i].addEventListener('click', function (ev) {
        var p = PRESETS[ev.currentTarget.getAttribute('data-rpreset')];
        if (!p) return;
        var cur = $('r-currency').value;
        applyState(Object.assign({}, p, { currency: cur }));
        render();
      });
    }

    var reset = $('r-reset');
    if (reset) reset.addEventListener('click', function () { applyState(DEFAULTS); render(); });

    var copyBtn = $('r-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (window.SOT && window.SOT.copyText) {
        window.SOT.copyText(summary()).then(function (ok) { window.SOT.toast(ok ? 'Summary copied to clipboard' : 'Copy failed — select and copy manually'); });
      }
    });
    var printBtn = $('r-print');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.SOTRental = { compute: compute, readState: readState, render: render, profitAtOcc: profitAtOcc };
})();
