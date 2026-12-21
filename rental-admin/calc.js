/* ============================================================
   맥시멈모빌리티 리스·렌탈 — 계산 엔진 (원본 엑셀 수식 100% 재현)
   - 모든 날짜는 'YYYY-MM-DD' 문자열, 날짜 연산은 UTC 기준
   ============================================================ */
(function (root) {
  'use strict';

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var DT = {
    today: function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
    nowISO: function () { return new Date().toISOString(); },
    addDays: function (iso, n) {
      if (!iso) return null;
      var t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10);
    },
    diff: function (a, b) { // b - a (일)
      if (!a || !b) return null;
      return Math.round((new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()) / 86400000);
    },
    isValid: function (iso) { return typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso); },
    monthStart: function (iso) { return iso.slice(0, 8) + '01'; },
    monday: function (iso) { var wd = new Date(iso + 'T00:00:00Z').getUTCDay(); return DT.addDays(iso, -((wd + 6) % 7)); },
    fmtKo: function (iso) { if (!iso) return '-'; return iso.slice(0, 4) + '.' + iso.slice(5, 7) + '.' + iso.slice(8, 10); },
    fmtShort: function (iso) { if (!iso) return '-'; return iso.slice(5, 7) + '/' + iso.slice(8, 10); },
    fromLocalInput: function (s) { return s ? s.slice(0, 10) : ''; }
  };

  function won(n) { n = Math.round(Number(n) || 0); return n.toLocaleString('ko-KR'); }
  function wonW(n) { return won(n) + '원'; }

  /* ---- 개별 차량 계산 (엑셀 0_원페이지 G..V 열 로직 그대로) ---- */
  function calcVehicle(v, rows, cfg, today) {
    var L = 0, M = 0, last = null;
    (rows || []).forEach(function (l) {
      var k = l.kind || '';
      if (k.indexOf('계약금') >= 0 || k.indexOf('선납') >= 0) L += Number(l.amount) || 0;
      if (k.indexOf('렌탈') >= 0 || k.indexOf('리스') >= 0) M += Number(l.amount) || 0;
      if (l.date && (!last || l.date > last)) last = l.date;
    });
    var E = v.startDate || null;
    var F = Number(v.dailyRate) || 0;
    var exempt = (v.payExempt === '면제' || v.payExempt === '무료' || v.payExempt === '입금불필요');
    var K = (v.depositOverride !== null && v.depositOverride !== undefined && v.depositOverride !== '') ? Number(v.depositOverride) : (F * 7 * cfg.depWeeks);
    var Q = null;
    if (E) Q = DT.addDays(E, v.planType === '리스' ? cfg.leaseDays - 1 : cfg.monthDays - 1);
    if (v.endOverride) Q = v.endOverride;
    var O = null;
    if (E) {
      if (exempt) O = Q;
      else if (!F || M === 0) O = DT.addDays(E, -1);
      else O = DT.addDays(E, Math.floor(M / F) - 1);
    }
    if (v.coverageOverride) O = v.coverageOverride;
    var P = (E && F) ? DT.addDays(E, Math.floor((L + M) / F) - 1) : null;
    var recent = last ? (DT.diff(last, today) <= 7) : false;

    var G;
    if (!E) G = '시작일 미입력';
    else if (exempt) G = '정상(면제)';
    else if (recent) G = '정상(최근입금)';
    else if (O && today <= O) G = '정상';
    else if (!O) G = '시작일 미입력';
    else if (DT.diff(O, today) <= 7) G = '1주 연체';
    else G = (Math.floor(DT.diff(O, today) / 7) + 1) + '주 연체';

    var H = 0;
    if (E && O && !exempt && !recent && today > O) H = Math.max(0, DT.diff(O, today) - 1);

    var I = 0;
    if (!exempt && !recent) {
      if (v.planType === '리스' && E && Q) I = Math.max(0, (DT.diff(E, today < Q ? today : Q) + 1) * F - M);
      else I = Math.max(0, F * cfg.monthDays - M);
    }
    var J;
    if (exempt) J = '면제(완납)';
    else if (!K) J = '미설정';
    else if (L >= K) J = '완납';
    else if (L > 0) J = '분납중 (' + Math.round(L / K * 100) + '%)';
    else J = '미납';

    // 렌탈 월 갱신일(계약 만기 아님): 시작일 + 30일*k 중 오늘 이후 가장 가까운 날
    var nextRenew = null;
    if (E && v.planType !== '리스' && cfg.monthDays > 0) {
      var k = Math.max(1, Math.ceil((DT.diff(E, today) + 1) / cfg.monthDays));
      nextRenew = DT.addDays(E, k * cfg.monthDays - 1); // 이번 커버리지 종료일(월 단위)
      nextRenew = DT.addDays(nextRenew, 1);             // 다음 갱신(입금) 시작일
    }

    // 오늘의 처리판 플래그
    var isRunning = (v.status || '운행중') === '운행중';
    var dueNow = !!(isRunning && E && !exempt && O && today >= O && !recent);
    var daysToEnd = Q ? DT.diff(today, Q) : null;
    var contractSoon = false, contractDday = null;
    if (isRunning && E) {
      if (v.planType === '리스') { contractDday = daysToEnd; contractSoon = daysToEnd !== null && daysToEnd <= cfg.dueWarnDays; }
      else { contractDday = DT.diff(today, nextRenew); contractSoon = contractDday !== null && contractDday <= cfg.rentalRenewWarnDays; }
    }
    var ins = v.insurance || {};
    var insDday = ins.expireDate ? DT.diff(today, ins.expireDate) : null;
    var insSoon = !!(isRunning && ins.expireDate && insDday <= cfg.insuranceWarnDays);
    var insMissing = !(ins.expireDate && ins.expireDate.length === 10);

    return {
      v: v, rows: rows || [], L: L, M: M, N: last, K: K, O: O, P: P, Q: Q, G: G, H: H, I: I, J: J,
      R: F * 7, S: F * cfg.monthDays, recent: recent, exempt: exempt,
      nextRenew: nextRenew, dueNow: dueNow,
      contractSoon: contractSoon, contractDday: contractDday, daysToEnd: daysToEnd,
      insDday: insDday, insSoon: insSoon, insMissing: insMissing
    };
  }

  /* ---- 전체 계산 + 랭크 + 요약 ---- */
  function calcAll(data, today) {
    var s = data.settings || {};
    var cfg = {
      monthDays: Number(s.monthDays) || 30, depWeeks: Number(s.depositWeeks) || 2, leaseDays: Number(s.leaseDays) || 360,
      dueWarnDays: Number(s.dueWarnDays) || 30, rentalRenewWarnDays: Number(s.rentalRenewWarnDays) || 7,
      insuranceWarnDays: Number(s.insuranceWarnDays) || 7
    };
    var ledger = data.ledger || [];
    var byVeh = {};
    ledger.forEach(function (l) { if (l.vehicleId) (byVeh[l.vehicleId] = byVeh[l.vehicleId] || []).push(l); });
    var rows = (data.vehicles || []).map(function (v) { return calcVehicle(v, byVeh[v.id] || [], cfg, today); });
    var byId = {};
    rows.forEach(function (r) { byId[r.v.id] = r; });

    // 랭크 U(연체일수)·V(미수금액): 1 = 가장 심함
    ['H', 'I'].forEach(function (key) {
      var sorted = rows.filter(function (r) { return r[key] > 0; }).map(function (r) { return r[key]; }).sort(function (a, b) { return b - a; });
      rows.forEach(function (r) {
        var rank = null;
        if (r[key] > 0) { rank = sorted.indexOf(r[key]) + 1; }
        r[key === 'H' ? 'U' : 'V'] = rank;
      });
    });

    var weekStart = DT.monday(today), weekEnd = DT.addDays(weekStart, 6), mStart = DT.monthStart(today);
    var weekPay = 0, monthPay = 0, weekRows = [], monthRows = [];
    ledger.forEach(function (l) {
      var amt = Number(l.amount) || 0;
      if (l.date >= weekStart && l.date <= weekEnd) { weekPay += amt; weekRows.push(l); }
      if ((l.date || '').slice(0, 7) === today.slice(0, 7)) { monthPay += amt; monthRows.push(l); }
    });

    var sum = {
      total: rows.length,
      active: rows.filter(function (r) { return r.v.startDate && r.O && r.O >= today; }).length,
      overdue: rows.filter(function (r) { return r.H > 0; }).length,
      weekPay: weekPay, monthPay: monthPay,
      unpaidTotal: rows.reduce(function (a, r) { return a + (r.I || 0); }, 0),
      missingStart: rows.filter(function (r) { return !r.v.startDate; }).length,
      todayDue: rows.filter(function (r) { return r.dueNow; }),
      d3: rows.filter(function (r) { return r.H >= 3; }),
      d7: rows.filter(function (r) { return r.H >= 7; }),
      d14: rows.filter(function (r) { return r.H >= 14; }),
      contractSoon: rows.filter(function (r) { return r.contractSoon; }),
      insuranceSoon: rows.filter(function (r) { return r.insSoon; }),
      insuranceMissing: rows.filter(function (r) { return r.insMissing && (r.v.status || '운행중') !== '공차' ? true : r.insMissing; }),
      weekStart: weekStart, weekEnd: weekEnd
    };
    return { rows: rows, byId: byId, sum: sum, cfg: cfg, today: today, byVehLedger: byVeh };
  }

  root.MMCalc = { DT: DT, won: won, wonW: wonW, calcVehicle: calcVehicle, calcAll: calcAll };
})(window);
