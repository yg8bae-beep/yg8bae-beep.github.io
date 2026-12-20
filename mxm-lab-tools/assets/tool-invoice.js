/* MAXIMUM MOBILITY Tools — Clean Invoice & Receipt Generator. Runs 100% in the browser. */
(function () {
  'use strict';
  var SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', AUD: 'A$', SGD: 'S$', INR: '₹', JPY: '¥', KRW: '₩' };
  var ZERO_DECIMAL = { JPY: true, KRW: true };
  var STORAGE_KEY = 'sot-invoice-v1';
  var MAX_LOGO_BYTES = 600 * 1024;
  var state = null;

  function $(id) { return document.getElementById(id); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function addDaysISO(iso, days) {
    var p = String(iso || todayISO()).split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    d.setUTCDate(d.getUTCDate() + days);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function fmtDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '—';
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  }
  function decimals(cur) { return ZERO_DECIMAL[cur] ? 0 : 2; }
  function fmt(v, cur) {
    if (!isFinite(v)) v = 0;
    var d = decimals(cur);
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }
  function fmtQty(q) {
    var n = parseFloat(q);
    if (!isFinite(n)) n = 0;
    return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function numVal(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }

  function defaultState() {
    var t = todayISO();
    return {
      type: 'invoice', number: 'INV-0001', currency: 'USD', issue: t, due: addDaysISO(t, 14),
      taxPct: 8, discType: 'pct', discVal: 5, shipping: 0, paid: 0,
      biz: { name: 'Northwind Studio', email: 'hello@northwind.studio', phone: '+1 (503) 555-0142', address: '123 Harbor Lane\nPortland, OR 97209', logo: '' },
      client: { name: 'Brightline Dental', email: 'office@brightlinedental.com', address: '88 Market Street\nPortland, OR 97205' },
      items: [
        { desc: 'Website redesign — landing page (10 hrs)', qty: 10, rate: 85 },
        { desc: 'Copywriting — 4 service pages', qty: 4, rate: 120 }
      ],
      notes: 'Thank you for your business!',
      pay: 'Bank transfer: Northwind Studio · Account 000-000000\nOr pay online: https://pay.example.com/northwind-studio',
      terms: 'Payment due within 14 days of the issue date.'
    };
  }

  function normalizeState(s) {
    var d = defaultState();
    if (!s || typeof s !== 'object') return d;
    s.biz = Object.assign({}, d.biz, s.biz || {});
    s.client = Object.assign({}, d.client, s.client || {});
    if (!Array.isArray(s.items) || !s.items.length) s.items = d.items.slice();
    s.type = s.type === 'receipt' ? 'receipt' : 'invoice';
    if (!SYMBOLS[s.currency]) s.currency = 'USD';
    return s;
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalizeState(JSON.parse(raw)) : null;
    } catch (e) { return null; }
  }

  function totals() {
    var subtotal = 0;
    for (var i = 0; i < state.items.length; i++) {
      subtotal += Math.max(0, numVal(state.items[i].qty)) * Math.max(0, numVal(state.items[i].rate));
    }
    var dv = Math.max(0, numVal(state.discVal));
    var discount = state.discType === 'amt' ? Math.min(dv, subtotal) : subtotal * clamp(dv, 0, 100) / 100;
    var taxable = Math.max(0, subtotal - discount);
    var taxPct = clamp(numVal(state.taxPct), 0, 100);
    var tax = taxable * taxPct / 100;
    var shipping = Math.max(0, numVal(state.shipping));
    var total = taxable + tax + shipping;
    var paid = state.type === 'receipt' ? total : clamp(numVal(state.paid), 0, total);
    return { subtotal: subtotal, discount: discount, taxable: taxable, taxPct: taxPct, tax: tax, shipping: shipping, total: total, paid: paid, balance: Math.max(0, total - paid) };
  }

  /* ---------- form binding ---------- */
  function bindText(id, get, set) {
    var el = $(id);
    if (!el) return;
    el.value = get() == null ? '' : get();
    el.addEventListener('input', function () { set(el.value); onChange(); });
    el.addEventListener('change', function () { set(el.value); onChange(); });
  }
  function bindNum(id, get, set) {
    var el = $(id);
    if (!el) return;
    el.value = get();
    el.addEventListener('input', function () { set(numVal(el.value)); onChange(); });
    el.addEventListener('change', function () { set(numVal(el.value)); onChange(); });
  }

  function syncForm() {
    $('inv-number').value = state.number;
    $('inv-currency').value = state.currency;
    if ($('inv-currency').selectedIndex < 0) $('inv-currency').value = 'USD';
    $('inv-issue').value = state.issue;
    $('inv-due').value = state.due;
    $('inv-tax').value = state.taxPct;
    $('inv-disc-type').value = state.discType;
    $('inv-disc-val').value = state.discVal;
    $('inv-shipping').value = state.shipping;
    $('inv-paid').value = state.paid;
    $('inv-biz-name').value = state.biz.name;
    $('inv-biz-email').value = state.biz.email;
    $('inv-biz-phone').value = state.biz.phone;
    $('inv-biz-address').value = state.biz.address;
    $('inv-client-name').value = state.client.name;
    $('inv-client-email').value = state.client.email;
    $('inv-client-address').value = state.client.address;
    $('inv-notes').value = state.notes;
    $('inv-pay').value = state.pay;
    $('inv-terms').value = state.terms;
    $('inv-logo-row').style.display = state.biz.logo ? 'flex' : 'none';
    syncTypeUI();
  }

  function syncTypeUI() {
    var isReceipt = state.type === 'receipt';
    $('inv-type-invoice').setAttribute('aria-pressed', isReceipt ? 'false' : 'true');
    $('inv-type-receipt').setAttribute('aria-pressed', isReceipt ? 'true' : 'false');
    $('inv-due-field').style.display = isReceipt ? 'none' : '';
    $('inv-client-heading').textContent = isReceipt ? 'Received from' : 'Bill to';
  }

  function bindAll() {
    $('inv-number').addEventListener('input', function () { state.number = $('inv-number').value; onChange(); });
    $('inv-currency').addEventListener('change', function () { state.currency = $('inv-currency').value; refreshCurrencyUI(); onChange(); });
    $('inv-issue').addEventListener('change', function () { state.issue = $('inv-issue').value; onChange(); });
    $('inv-due').addEventListener('change', function () { state.due = $('inv-due').value; onChange(); });
    $('inv-tax').addEventListener('input', function () { state.taxPct = numVal($('inv-tax').value); onChange(); });
    $('inv-disc-type').addEventListener('change', function () { state.discType = $('inv-disc-type').value; onChange(); });
    $('inv-disc-val').addEventListener('input', function () { state.discVal = numVal($('inv-disc-val').value); onChange(); });
    $('inv-shipping').addEventListener('input', function () { state.shipping = numVal($('inv-shipping').value); onChange(); });
    $('inv-paid').addEventListener('input', function () { state.paid = numVal($('inv-paid').value); onChange(); });
    $('inv-biz-name').addEventListener('input', function () { state.biz.name = $('inv-biz-name').value; onChange(); });
    $('inv-biz-email').addEventListener('input', function () { state.biz.email = $('inv-biz-email').value; onChange(); });
    $('inv-biz-phone').addEventListener('input', function () { state.biz.phone = $('inv-biz-phone').value; onChange(); });
    $('inv-biz-address').addEventListener('input', function () { state.biz.address = $('inv-biz-address').value; onChange(); });
    $('inv-client-name').addEventListener('input', function () { state.client.name = $('inv-client-name').value; onChange(); });
    $('inv-client-email').addEventListener('input', function () { state.client.email = $('inv-client-email').value; onChange(); });
    $('inv-client-address').addEventListener('input', function () { state.client.address = $('inv-client-address').value; onChange(); });
    $('inv-notes').addEventListener('input', function () { state.notes = $('inv-notes').value; onChange(); });
    $('inv-pay').addEventListener('input', function () { state.pay = $('inv-pay').value; onChange(); });
    $('inv-terms').addEventListener('input', function () { state.terms = $('inv-terms').value; onChange(); });

    $('inv-type-invoice').addEventListener('click', function () { state.type = 'invoice'; syncTypeUI(); onChange(); });
    $('inv-type-receipt').addEventListener('click', function () { state.type = 'receipt'; syncTypeUI(); onChange(); });

    $('inv-add-item').addEventListener('click', function () {
      state.items.push({ desc: '', qty: 1, rate: 0 });
      renderItems();
      var rows = $('inv-items').querySelectorAll('tr');
      var last = rows[rows.length - 1];
      if (last) { var d = last.querySelector('.item-desc'); if (d) d.focus(); }
      onChange();
    });

    $('inv-logo').addEventListener('change', function (ev) {
      var file = ev.target.files && ev.target.files[0];
      if (!file) return;
      if (file.size > MAX_LOGO_BYTES) {
        if (window.SOT) window.SOT.toast('Logo must be under 600 KB');
        ev.target.value = '';
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var url = String(reader.result || '');
        if (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(url)) {
          if (window.SOT) window.SOT.toast('Please choose a PNG, JPEG, WebP or SVG image');
          return;
        }
        state.biz.logo = url;
        $('inv-logo-row').style.display = 'flex';
        onChange();
      };
      reader.readAsDataURL(file);
    });
    $('inv-logo-remove').addEventListener('click', function () {
      state.biz.logo = '';
      $('inv-logo').value = '';
      $('inv-logo-row').style.display = 'none';
      onChange();
    });

    $('inv-print').addEventListener('click', function () {
      var paper = $('inv-paper');
      var stage = paper.parentNode;
      var root = document.createElement('div');
      root.className = 'print-root';
      document.body.appendChild(root);
      root.appendChild(paper);
      document.body.classList.add('print-invoice');
      function restore() {
        if (paper.parentNode === root) stage.appendChild(paper);
        if (root.parentNode) root.parentNode.removeChild(root);
        document.body.classList.remove('print-invoice');
      }
      window.addEventListener('afterprint', restore, { once: true });
      try { window.print(); } finally { setTimeout(restore, 200); }
    });

    $('inv-copy').addEventListener('click', function () {
      if (window.SOT && window.SOT.copyText) {
        window.SOT.copyText(plainText()).then(function (ok) { window.SOT.toast(ok ? 'Invoice text copied to clipboard' : 'Copy failed — select and copy manually'); });
      }
    });

    $('inv-new').addEventListener('click', function () {
      var t = todayISO();
      state.number = nextNumber(state.number);
      state.issue = t;
      state.due = addDaysISO(t, 14);
      state.paid = 0;
      state.type = 'invoice';
      state.client = { name: '', email: '', address: '' };
      state.items = [{ desc: '', qty: 1, rate: 0 }];
      syncForm();
      renderItems();
      onChange();
      if (window.SOT) window.SOT.toast('New invoice started — ' + state.number);
    });
  }

  function nextNumber(num) {
    var s = String(num || '').trim();
    var m = /(\d+)\s*$/.exec(s);
    if (m) {
      var digits = m[1];
      var n = parseInt(digits, 10) + 1;
      var padded = String(n).padStart(digits.length, '0');
      return s.slice(0, m.index) + padded;
    }
    return s ? s + '-2' : 'INV-0001';
  }

  function refreshCurrencyUI() {
    var sym = SYMBOLS[state.currency] || '$';
    var syms = document.querySelectorAll('.cur-sym');
    for (var i = 0; i < syms.length; i++) syms[i].textContent = sym;
    var rows = $('inv-items').querySelectorAll('tr');
    for (var k = 0; k < rows.length; k++) {
      var it = state.items[k];
      if (!it) continue;
      var amt = rows[k].querySelector('.item-amt');
      if (amt) amt.textContent = fmt(Math.max(0, numVal(it.qty)) * Math.max(0, numVal(it.rate)), state.currency);
    }
  }

  function renderItems() {
    var tbody = $('inv-items');
    tbody.innerHTML = '';
    state.items.forEach(function (it, idx) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td><input type="text" class="item-desc" aria-label="Item description" placeholder="Description of work or product" autocomplete="off"></td>' +
        '<td class="col-qty"><input type="number" class="item-qty" aria-label="Quantity" inputmode="decimal" min="0" step="0.25"></td>' +
        '<td class="col-rate"><input type="number" class="item-rate" aria-label="Rate" inputmode="decimal" min="0" step="0.01"></td>' +
        '<td class="col-amt item-amt"></td>' +
        '<td class="col-del"><button type="button" class="icon-btn item-del" aria-label="Remove item" title="Remove item">×</button></td>';
      var desc = tr.querySelector('.item-desc');
      var qty = tr.querySelector('.item-qty');
      var rate = tr.querySelector('.item-rate');
      var amt = tr.querySelector('.item-amt');
      var del = tr.querySelector('.item-del');
      desc.value = it.desc || '';
      qty.value = it.qty != null ? it.qty : 1;
      rate.value = it.rate != null ? it.rate : 0;
      amt.textContent = fmt(Math.max(0, numVal(it.qty)) * Math.max(0, numVal(it.rate)), state.currency);

      desc.addEventListener('input', function () { it.desc = desc.value; onChange(); });
      qty.addEventListener('input', function () {
        it.qty = Math.max(0, numVal(qty.value));
        amt.textContent = fmt(it.qty * Math.max(0, numVal(it.rate)), state.currency);
        onChange();
      });
      rate.addEventListener('input', function () {
        it.rate = Math.max(0, numVal(rate.value));
        amt.textContent = fmt(Math.max(0, numVal(it.qty)) * it.rate, state.currency);
        onChange();
      });
      del.addEventListener('click', function () {
        if (state.items.length <= 1) {
          state.items[0] = { desc: '', qty: 1, rate: 0 };
        } else {
          state.items.splice(idx, 1);
        }
        renderItems();
        onChange();
      });
      tbody.appendChild(tr);
    });
  }

  function multiline(s) { return esc(s || '').replace(/\n/g, '<br>'); }

  function updatePreview() {
    var t = totals();
    var cur = state.currency;
    var isReceipt = state.type === 'receipt';
    var logo = '';
    if (state.biz.logo && /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(state.biz.logo)) {
      logo = '<img class="ip-logo" src="' + esc(state.biz.logo) + '" alt="Business logo">';
    }
    var contactBits = [];
    if (state.biz.email) contactBits.push(esc(state.biz.email));
    if (state.biz.phone) contactBits.push(esc(state.biz.phone));
    var biz = '<div class="ip-biz">' + logo +
      '<b>' + (esc(state.biz.name) || 'Your business') + '</b>' +
      (state.biz.address ? '<div>' + multiline(state.biz.address) + '</div>' : '') +
      (contactBits.length ? '<div>' + contactBits.join(' · ') + '</div>' : '') +
      '</div>';

    var client = '<div class="lbl">' + (isReceipt ? 'Received from' : 'Bill to') + '</div><div>' +
      '<strong>' + (esc(state.client.name) || 'Client name') + '</strong>' +
      (state.client.address ? '\n' + multiline(state.client.address) : '') +
      (state.client.email ? '\n' + esc(state.client.email) : '') +
      '</div>';

    var dates = '<div class="lbl">Issue date</div><div>' + esc(fmtDate(state.issue)) + '</div>';
    if (!isReceipt) {
      dates += '<div class="lbl" style="margin-top:8px">Due date</div><div>' + esc(fmtDate(state.due)) + '</div>';
    }

    var rowsHtml = '';
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      var q = Math.max(0, numVal(it.qty));
      var r = Math.max(0, numVal(it.rate));
      var amt = q * r;
      if (!it.desc && amt === 0) continue;
      rowsHtml += '<tr><td>' + (esc(it.desc) || '&nbsp;') + '</td><td class="r">' + esc(fmtQty(q)) + '</td><td class="r">' + esc(fmt(r, cur)) + '</td><td class="r">' + esc(fmt(amt, cur)) + '</td></tr>';
    }
    if (!rowsHtml) rowsHtml = '<tr><td colspan="4" style="color:#6b7280">Add line items on the left…</td></tr>';

    var sum = '<table>';
    sum += '<tr><td>Subtotal</td><td>' + esc(fmt(t.subtotal, cur)) + '</td></tr>';
    if (t.discount > 0) {
      var dl = state.discType === 'pct' ? 'Discount (' + clamp(numVal(state.discVal), 0, 100) + '%)' : 'Discount';
      sum += '<tr><td>' + esc(dl) + '</td><td>−' + esc(fmt(t.discount, cur)) + '</td></tr>';
    }
    if (t.tax > 0) sum += '<tr><td>Tax (' + esc(t.taxPct) + '%)</td><td>' + esc(fmt(t.tax, cur)) + '</td></tr>';
    if (t.shipping > 0) sum += '<tr><td>Shipping / other</td><td>' + esc(fmt(t.shipping, cur)) + '</td></tr>';
    sum += '<tr class="grand"><td>Total</td><td>' + esc(fmt(t.total, cur)) + '</td></tr>';
    if (isReceipt) {
      sum += '<tr class="bal"><td>Amount paid</td><td>' + esc(fmt(t.total, cur)) + '</td></tr>';
    } else if (t.paid > 0) {
      sum += '<tr><td>Less paid</td><td>−' + esc(fmt(t.paid, cur)) + '</td></tr>';
      sum += '<tr class="bal"><td>Balance due</td><td>' + esc(fmt(t.balance, cur)) + '</td></tr>';
    }
    sum += '</table>';

    var notes = '';
    if (state.notes) notes += '<div><div class="lbl">Notes</div><div>' + multiline(state.notes) + '</div></div>';
    if (state.pay) notes += '<div><div class="lbl">Payment details</div><div>' + multiline(state.pay) + '</div></div>';
    if (state.terms) notes += '<div><div class="lbl">Terms</div><div>' + multiline(state.terms) + '</div></div>';

    var stamp = (isReceipt || (t.total > 0 && t.paid >= t.total - 0.000001)) ? '<div class="ip-paid">PAID</div>' : '';

    $('inv-paper').innerHTML =
      '<div class="ip-top">' + biz + '<div class="ip-title"><h2>' + (isReceipt ? 'Receipt' : 'Invoice') + '</h2><div class="ip-num">#' + esc(state.number) + '</div></div></div>' +
      '<div class="ip-meta"><div>' + client + '</div><div style="text-align:right">' + dates + '</div></div>' +
      '<table class="items"><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>' + rowsHtml + '</tbody></table>' +
      '<div class="ip-sum">' + sum + '</div>' +
      (notes ? '<div class="ip-notes">' + notes + '</div>' : '') +
      stamp;
  }

  function plainText() {
    var t = totals();
    var cur = state.currency;
    var lines = [];
    lines.push((state.type === 'receipt' ? 'RECEIPT ' : 'INVOICE ') + state.number);
    lines.push((state.biz.name || 'Your business') + ' → ' + (state.client.name || 'Client'));
    lines.push('Issue: ' + fmtDate(state.issue) + (state.type === 'receipt' ? '' : ' | Due: ' + fmtDate(state.due)));
    lines.push('');
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      var amt = Math.max(0, numVal(it.qty)) * Math.max(0, numVal(it.rate));
      if (!it.desc && amt === 0) continue;
      lines.push('- ' + (it.desc || 'Item') + ' × ' + fmtQty(it.qty) + ' @ ' + fmt(numVal(it.rate), cur) + ' = ' + fmt(amt, cur));
    }
    lines.push('');
    lines.push('Subtotal: ' + fmt(t.subtotal, cur));
    if (t.discount > 0) lines.push('Discount: −' + fmt(t.discount, cur));
    if (t.tax > 0) lines.push('Tax (' + t.taxPct + '%): ' + fmt(t.tax, cur));
    if (t.shipping > 0) lines.push('Shipping / other: ' + fmt(t.shipping, cur));
    lines.push('Total: ' + fmt(t.total, cur));
    if (state.type !== 'receipt' && t.paid > 0) lines.push('Paid: ' + fmt(t.paid, cur) + ' | Balance due: ' + fmt(t.balance, cur));
    if (state.pay) lines.push('', 'Payment: ' + state.pay);
    if (state.terms) lines.push('Terms: ' + state.terms);
    lines.push('', 'Made with MAXIMUM MOBILITY Tools — Free Invoice & Receipt Generator');
    return lines.join('\n');
  }

  function onChange() {
    save();
    updatePreview();
  }

  function init() {
    state = load() || defaultState();
    syncForm();
    renderItems();
    bindAll();
    refreshCurrencyUI();
    updatePreview();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.SOTInvoice = {
    totals: totals,
    getState: function () { return state; },
    setState: function (patch) { Object.assign(state, patch || {}); },
    updatePreview: updatePreview,
    renderItems: renderItems
  };
})();
