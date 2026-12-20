/* MAXIMUM MOBILITY — MOBILITY B2B (/mobility/)
   Scroll progress, reveal, nav spy and the offline lease & rental break-even simulator.
   No network calls. Inputs stay in this browser's localStorage only. */
(function () {
  var doc = document.documentElement;
  doc.classList.add('js');

  /* ---------- scroll progress ---------- */
  var bar = document.getElementById('progress-bar');
  function onScroll() {
    var max = doc.scrollHeight - window.innerHeight;
    var y = window.scrollY || window.pageYOffset || 0;
    var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    if (bar) bar.style.width = (p * 100).toFixed(2) + '%';
  }
  var raf = 0;
  window.addEventListener('scroll', function () {
    if (raf) return;
    raf = window.requestAnimationFrame(function () { raf = 0; onScroll(); });
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- reveal ---------- */
  var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- nav spy ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a[data-nav]'));
  var sections = navLinks.map(function (a) {
    return document.getElementById(a.getAttribute('data-nav'));
  }).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    var setActive = function (id) {
      navLinks.forEach(function (a) {
        if (a.getAttribute('data-nav') === id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    };
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ---------- year ---------- */
  var years = document.querySelectorAll('[data-year]');
  for (var i = 0; i < years.length; i++) years[i].textContent = String(new Date().getFullYear());

  /* ---------- simulator ---------- */
  var form = document.getElementById('sim-form');
  if (!form) return;

  var STORE_KEY = 'mxm-mobility-sim-v1';
  var DEFAULTS = {
    unit: 'month',
    fee: 360000,
    days: 24,
    orders: 30,
    price: 4500,
    running: 12000,
    fixed: 50000
  };
  var LIMITS = { fee: 100000000, days: 31, orders: 500, price: 1000000, running: 10000000, fixed: 100000000 };

  var els = {
    unitMonth: document.getElementById('sim-unit-month'),
    unitDay: document.getElementById('sim-unit-day'),
    fee: document.getElementById('sim-fee'),
    days: document.getElementById('sim-days'),
    orders: document.getElementById('sim-orders'),
    price: document.getElementById('sim-price'),
    running: document.getElementById('sim-running'),
    fixed: document.getElementById('sim-fixed'),
    feeLabel: document.getElementById('sim-fee-label'),
    feeHint: document.getElementById('sim-fee-hint'),
    reset: document.getElementById('sim-reset'),
    be: document.getElementById('out-be'),
    beUnit: document.getElementById('out-be-unit'),
    desc: document.getElementById('out-desc'),
    dailyFee: document.getElementById('out-daily-fee'),
    dailyCost: document.getElementById('out-daily-cost'),
    dailyPL: document.getElementById('out-daily-pl'),
    monthlyPL: document.getElementById('out-monthly-pl'),
    gaugeFill: document.getElementById('gauge-fill'),
    gaugeMark: document.getElementById('gauge-mark'),
    gaugeBe: document.getElementById('gauge-be-label'),
    gaugeEx: document.getElementById('gauge-ex-label'),
    verdict: document.getElementById('out-verdict')
  };

  function won(v) {
    var n = Math.round(Math.abs(v));
    var s = n.toLocaleString('ko-KR');
    return (v < 0 ? '\u2212' : '') + s + '원';
  }
  function num(el, limit) {
    var v = parseFloat(el.value);
    if (!isFinite(v) || v < 0) v = 0;
    if (v > limit) v = limit;
    return v;
  }
  function currentUnit() {
    return els.unitDay && els.unitDay.checked ? 'day' : 'month';
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        unit: currentUnit(),
        fee: els.fee.value,
        days: els.days.value,
        orders: els.orders.value,
        price: els.price.value,
        running: els.running.value,
        fixed: els.fixed.value
      }));
    } catch (e) { /* storage unavailable: the calculator still works */ }
  }
  function load() {
    var data = null;
    try {
      data = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    } catch (e) { data = null; }
    if (!data || typeof data !== 'object') return false;
    if (data.unit === 'day') els.unitDay.checked = true; else els.unitMonth.checked = true;
    ['fee', 'days', 'orders', 'price', 'running', 'fixed'].forEach(function (k) {
      if (data[k] !== undefined && data[k] !== null && String(data[k]) !== '') els[k].value = data[k];
    });
    return true;
  }
  function applyDefaults() {
    els.unitMonth.checked = true;
    els.unitDay.checked = false;
    els.fee.value = DEFAULTS.fee;
    els.days.value = DEFAULTS.days;
    els.orders.value = DEFAULTS.orders;
    els.price.value = DEFAULTS.price;
    els.running.value = DEFAULTS.running;
    els.fixed.value = DEFAULTS.fixed;
  }
  function syncUnitLabels(unit) {
    if (unit === 'day') {
      els.feeLabel.textContent = '일 리스·렌탈료 (원 / 일)';
      els.feeHint.textContent = '예: 일 단위 렌탈 계약 금액';
    } else {
      els.feeLabel.textContent = '월 리스·렌탈료 (원 / 월)';
      els.feeHint.textContent = '월 운행일수로 나눠 일 비용으로 환산합니다';
    }
  }

  function calc() {
    var unit = currentUnit();
    syncUnitLabels(unit);

    var fee = num(els.fee, LIMITS.fee);
    var daysRaw = num(els.days, LIMITS.days);
    var days = Math.max(1, daysRaw);
    var orders = num(els.orders, LIMITS.orders);
    var price = num(els.price, LIMITS.price);
    var running = num(els.running, LIMITS.running);
    var fixed = num(els.fixed, LIMITS.fixed);

    var dailyFee = unit === 'day' ? fee : fee / days;
    var dailyFixed = fixed / days;
    var dailyCost = dailyFee + running + dailyFixed;
    var breakEven = price > 0 ? Math.ceil(dailyCost / price) : null;
    var dailyRevenue = orders * price;
    var dailyPL = dailyRevenue - dailyCost;
    var monthlyPL = dailyPL * days;

    // headline
    if (breakEven === null) {
      els.be.textContent = '\u2014';
      els.beUnit.hidden = true;
      els.desc.textContent = '건당 평균 수입을 입력하면 일 손익분기 건수를 계산합니다.';
    } else {
      els.be.textContent = breakEven.toLocaleString('ko-KR');
      els.beUnit.hidden = false;
      els.desc.textContent = '일 총비용 ' + won(dailyCost) + ' \u00f7 건당 수입 ' + won(price) + ' = 일 손익분기 ' + breakEven.toLocaleString('ko-KR') + '건';
    }

    // metrics
    els.dailyFee.textContent = won(dailyFee);
    els.dailyCost.textContent = won(dailyCost);
    els.dailyPL.textContent = (dailyPL > 0 ? '+' : '') + won(dailyPL);
    els.dailyPL.className = 'm-val' + (dailyPL > 0 ? ' plus' : dailyPL < 0 ? ' minus' : '');
    els.monthlyPL.textContent = (monthlyPL > 0 ? '+' : '') + won(monthlyPL);
    els.monthlyPL.className = 'm-val' + (monthlyPL > 0 ? ' plus' : monthlyPL < 0 ? ' minus' : '');

    // gauge
    var maxV = Math.max(orders, breakEven || 0, 1);
    var fillV = breakEven === null ? 0 : Math.min(orders, breakEven);
    var fillPct = Math.max(0, Math.min(100, (fillV / maxV) * 100));
    var markPct = breakEven === null ? 0 : Math.max(0, Math.min(100, (breakEven / maxV) * 100));
    els.gaugeFill.style.width = fillPct.toFixed(2) + '%';
    els.gaugeMark.style.left = markPct.toFixed(2) + '%';
    els.gaugeMark.style.display = breakEven === null ? 'none' : 'block';
    els.gaugeBe.textContent = '손익분기 ' + (breakEven === null ? '\u2014' : breakEven.toLocaleString('ko-KR') + '건');
    els.gaugeEx.textContent = '입력 건수 ' + orders.toLocaleString('ko-KR') + '건';
    var short = breakEven !== null && orders < breakEven;
    els.gaugeFill.classList.toggle('short', short);

    // verdict
    els.verdict.classList.toggle('short', short);
    if (breakEven === null) {
      els.verdict.innerHTML = '숫자를 입력하면 <b>손익분기와 여유 건수</b>를 바로 보여드립니다.';
    } else if (orders >= breakEven) {
      var margin = orders - breakEven;
      els.verdict.innerHTML = '입력하신 일 ' + orders.toLocaleString('ko-KR') + '건은 손익분기 ' + breakEven.toLocaleString('ko-KR') + '건 대비 <b>+' + margin.toLocaleString('ko-KR') + '건 여유</b>입니다. 예상 월 손익은 ' + won(monthlyPL) + '입니다.';
    } else {
      var lack = breakEven - orders;
      els.verdict.innerHTML = '입력하신 일 ' + orders.toLocaleString('ko-KR') + '건은 손익분기 ' + breakEven.toLocaleString('ko-KR') + '건보다 <b>' + lack.toLocaleString('ko-KR') + '건 부족</b>합니다. 예상 월 손익은 ' + won(monthlyPL) + '입니다.';
    }
  }

  form.addEventListener('input', function () {
    calc();
    save();
  });
  form.addEventListener('change', function () {
    calc();
    save();
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    calc();
    save();
  });
  if (els.reset) {
    els.reset.addEventListener('click', function () {
      applyDefaults();
      calc();
      save();
      if (els.fee && els.fee.focus) els.fee.focus();
    });
  }

  if (!load()) applyDefaults();
  calc();
})();
