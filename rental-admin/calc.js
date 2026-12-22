/* ============================================================
   맥시멈모빌리티 리스·렌탈 — 계산 엔진 v2
   - 모든 날짜는 'YYYY-MM-DD' 문자열, 날짜 연산은 UTC 기준
   - [중요] 원장 입금 기록은 '이전 정산 완료 이후의 최근 입금 내역'이다.
     → 계약 시작일부터 전체를 누적해 가짜 미수금을 만들지 않는다.
     → 커버리지 시작일(anchor) = 관리자가 지정한 '기준 정산일' 다음날,
       미지정이면 원장 첫 입금일.
     → 커버리지 종료일 = anchor + floor(입금액/일요금) − 1
     → 미수금 = max(0, 경과일수×일요금 − 입금액) + 이월 잔액
     → 마지막 입금일이 최근 10일 이내면 '정상 입금'
   - 엑셀 원본 수식 값(G·H·I·J·O·P·Q)도 그대로 계산해 둔다(참고·호환용).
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

  /* 입금으로 인정하는 구분(엑셀 L·M 과 동일 규칙) */
  function isCountedPay(l) {
    var k = (l && l.kind) || '';
    return k.indexOf('계약금') >= 0 || k.indexOf('선납') >= 0 || k.indexOf('렌탈') >= 0 || k.indexOf('리스') >= 0;
  }

  /* ---- 개별 차량 계산 ---- */
  function calcVehicle(v, rows, cfg, today) {
    var L = 0, M = 0, last = null;
    (rows || []).forEach(function (l) {
      var k = l.kind || '';
      if (k.indexOf('계약금') >= 0 || k.indexOf('선납') >= 0) L += Number(l.amount) || 0;
      if (k.indexOf('렌탈') >= 0 || k.indexOf('리스') >= 0) M += Number(l.amount) || 0;
      // 최근 입금일은 렌탈/리스/선납 등 '입금 인정 구분'만 본다(범칙금·출금 등 제외)
      if (isCountedPay(l) && l.date && (!last || l.date > last)) last = l.date;
    });
    var E = v.startDate || null;
    var F = Number(v.dailyRate) || 0;
    var exempt = (v.payExempt === '면제' || v.payExempt === '무료' || v.payExempt === '입금불필요');
    var K = (v.depositOverride !== null && v.depositOverride !== undefined && v.depositOverride !== '') ? Number(v.depositOverride) : (F * 7 * cfg.depWeeks);
    var Q = null;
    if (E) Q = DT.addDays(E, v.planType === '리스' ? cfg.leaseDays - 1 : cfg.monthDays - 1);
    if (v.endOverride) Q = v.endOverride;
    var O = null; // 엑셀 커버리지 종료(계약시작일 기준)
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

    var I = 0; // 엑셀 '미수(최소 1달 기준)'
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

    /* ============================================================
       v2 원장 기준 모델 (최근 정산 이후 입금 기록만으로 판정)
       ============================================================ */
    var pays = (rows || []).filter(isCountedPay).slice().sort(function (a, b) { return (a.date || '') < (b.date || '') ? -1 : ((a.date || '') > (b.date || '') ? 1 : 0); });
    var firstPay = pays.length ? pays[0].date : null;
    var settleDate = v.settleDate || null;          // 관리자 지정 '기준 정산일'(이 날짜까지 정산 완료)
    var anchor = settleDate ? DT.addDays(settleDate, 1) : firstPay;   // 커버리지 시작일
    var counted = pays.filter(function (l) { return !settleDate || (l.date || '') >= anchor; });
    var paidAmt = counted.reduce(function (a, l) { return a + (Number(l.amount) || 0); }, 0);
    var paidDays = F > 0 ? Math.floor(paidAmt / F) : 0;
    var coverageEnd = (anchor && F > 0) ? DT.addDays(anchor, paidDays - 1) : null;
    var nextPay = coverageEnd ? DT.addDays(coverageEnd, 1) : null;
    var nextPayDday = nextPay ? DT.diff(today, nextPay) : null;    // 0=오늘 납부일, 양수=D-N, 음수=지남
    var overdueDays = nextPay ? Math.max(0, DT.diff(nextPay, today)) : 0; // 마지막 커버일 이후 끊긴 일수(연체일수)
    var daysSinceLast = last ? DT.diff(last, today) : null;
    var carryOver = Number(v.carryOver) || 0;

    /* ============================================================
       v3.1 상태 판정 — 🟢 정상 대여중 vs 🚨 미수 관리대장
       · 납부 방식(payType): ''(기본 후불 주납) | '후불주납' | '후불일납' | '선불월납'
       · 입금 커버 종료일(coveredEnd) = 이 날짜까지 입금 완료(커버)로 처리
           - 원장 자동 계산(anchor + 입금액/일요금) 또는 관리자 수동 지정(v.payDueDate) 우선
         · 선불월납 : 선불 만기일(=커버 종료일)까지 🟢 정상 대여중 → 다음날부터 🚨 미수 관리대장
         · 후불 주납: 커버 종료일 다음날부터 7일간이 '입금기간' → 그 안은 🟢 정상 대여중(입금 예정)
                      입금기간이 끝난 다음날부터 🚨 미수 관리대장 (연체 D+
         · 후불 일납: 입금기간 1일
       · 운영 상태가 '운행중'(🟢 대여중)이 아니면(대기/정비중/사고/연체회수/반납완료)
         미수 관리대장에서 제외하고 운영 상태만 표시(idle)
       ============================================================ */
    var payType = v.payType || '';
    var cycleDays = payType === '선불월납' ? cfg.monthDays : (payType === '후불일납' ? 1 : 7);
    var manualCover = DT.isValid(v.payDueDate) ? v.payDueDate : null;
    var coveredEnd = manualCover || coverageEnd;   // 입금 커버 마지막 날 (수동 지정 우선)
    var normalUntil = null;                        // 이 날짜까지는 🟢 정상 대여중
    var offStatus = (v.status || '운행중') !== '운행중';
    var unpaid = null, status = '', statusKey = 'none', payPhase = 'none';

    if (offStatus) {
      unpaid = 0; overdueDays = 0; status = '운영중지'; statusKey = 'idle'; payPhase = 'idle';
    } else if (exempt) {
      unpaid = 0; overdueDays = 0; status = '정상 대여중(면제)'; statusKey = 'ok'; payPhase = 'exempt';
      normalUntil = coveredEnd || Q || null;
    } else if (!F) {
      unpaid = null; overdueDays = 0; status = '요금 미입력'; statusKey = 'none'; payPhase = 'none';
    } else if (!coveredEnd) {
      // 원장 입금 기록도 없고 수동 기준일도 없음 → 관리대장 (엑셀 최소 1달 기준 참고값)
      unpaid = carryOver + (I || 0);
      overdueDays = H;
      status = '입금 기록 없음'; statusKey = 'danger'; payPhase = 'overdue';
    } else {
      normalUntil = (payType === '선불월납') ? coveredEnd : DT.addDays(coveredEnd, cycleDays);
      if (today <= coveredEnd) {
        statusKey = 'ok'; payPhase = 'paid'; unpaid = 0; overdueDays = 0; status = '정상 대여중(입금 완료)';
      } else if (today <= normalUntil) {
        statusKey = 'ok'; payPhase = 'window'; unpaid = 0; overdueDays = 0; status = '정상 대여중(입금기간)';
      } else {
        statusKey = 'danger'; payPhase = 'overdue';
        overdueDays = DT.diff(normalUntil, today);
        unpaid = Math.max(0, DT.diff(coveredEnd, today)) * F + carryOver;
        status = '미수 관리대장';
      }
    }
    // 정상 대여중·운영중지·면제는 "미수 경고 0"으로 표시(원장 잔액 unpaid 는 내부값으로 유지)
    var unpaidShown = (statusKey === 'ok' || statusKey === 'idle') ? 0 : (unpaid || 0);

    // 오늘 처리판 플래그
    var isRunning = !offStatus;
    var dueNow = statusKey === 'danger';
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
    // 정기(환경)검사 만기 — D-30 임박 알림
    var inspDue = DT.isValid(v.inspectionDue) ? v.inspectionDue : null;
    var inspDday = inspDue ? DT.diff(today, inspDue) : null;
    var inspSoon = !!(isRunning && inspDue && inspDday <= cfg.inspectionWarnDays);
    var inspMissing = !inspDue;

    /* 계약 기간/만기: 리스 = 약정종료일 Q(또는 endOverride), 렌탈 = 다음 월갱신일 */
    var contractEnd = v.endOverride || (v.planType === '리스' ? Q : nextRenew);
    var endDday = contractEnd ? DT.diff(today, contractEnd) : null;

    // '다음 입금일 / 정상 대여 기준일' = normalUntil (이 날짜까지 정상 대여중)
    nextPay = normalUntil;
    nextPayDday = normalUntil ? DT.diff(today, normalUntil) : null;

    return {
      v: v, rows: rows || [], L: L, M: M, N: last, K: K, O: O, P: P, Q: Q, G: G, H: H, I: I, J: J,
      R: F * 7, S: F * cfg.monthDays, recent: recent, exempt: exempt,
      nextRenew: nextRenew, dueNow: dueNow,
      contractSoon: contractSoon, contractDday: contractDday, daysToEnd: daysToEnd,
      insDday: insDday, insSoon: insSoon, insMissing: insMissing,
      inspDue: inspDue, inspDday: inspDday, inspSoon: inspSoon, inspMissing: inspMissing,
      // v2
      contractEnd: contractEnd, endDday: endDday,
      anchor: anchor, firstPay: firstPay, settleDate: settleDate, paidAmt: paidAmt, paidDays: paidDays,
      coverageEnd: coverageEnd, nextPay: nextPay, nextPayDday: nextPayDday, overdueDays: overdueDays,
      daysSinceLast: daysSinceLast, carryOver: carryOver,
      // v3.1
      payType: payType, cycleDays: cycleDays, manualCover: manualCover, coveredEnd: coveredEnd,
      normalUntil: normalUntil, payPhase: payPhase,
      unpaid: unpaid, unpaidShown: unpaidShown, status: status, statusKey: statusKey
    };
  }

  /* ---- 전체 계산 + 랭크 + 요약 ---- */
  function calcAll(data, today) {
    var s = data.settings || {};
    var cfg = {
      monthDays: Number(s.monthDays) || 30, depWeeks: Number(s.depositWeeks) || 2, leaseDays: Number(s.leaseDays) || 360,
      dueWarnDays: Number(s.dueWarnDays) || 30, rentalRenewWarnDays: Number(s.rentalRenewWarnDays) || 7,
      insuranceWarnDays: Number(s.insuranceWarnDays) || 7,
      inspectionWarnDays: Number(s.inspectionWarnDays) || 30,
      settleRate: (s.settleRate !== undefined && s.settleRate !== null && s.settleRate !== '' && !isNaN(Number(s.settleRate))) ? Number(s.settleRate) : 10
    };
    var ledger = data.ledger || [];
    var byVeh = {};
    ledger.forEach(function (l) { if (l.vehicleId) (byVeh[l.vehicleId] = byVeh[l.vehicleId] || []).push(l); });
    var rows = (data.vehicles || []).map(function (v) { return calcVehicle(v, byVeh[v.id] || [], cfg, today); });
    var byId = {};
    rows.forEach(function (r) { byId[r.v.id] = r; });

    /* ---- v2 수익·마진 (계약 시작일 기준 · 미수금 판정과 완전히 분리) ---- */
    var exByVeh = {};
    (data.expenses || []).forEach(function (x) { if (x.vehicleId) exByVeh[x.vehicleId] = (exByVeh[x.vehicleId] || 0) + (Number(x.amount) || 0); });
    rows.forEach(function (r) {
      var v = r.v, F = Number(v.dailyRate) || 0, E = v.startDate || null;
      var elapsed = E ? Math.max(0, DT.diff(E, today) + 1) : 0;
      var capDays = elapsed;
      var leaseCap = (v.planType === '리스' && r.Q) ? r.Q : null;
      if (E && v.planType === '리스' && r.Q && today > r.Q) capDays = Math.max(0, DT.diff(E, r.Q) + 1);
      r.elapsedDays = elapsed;
      r.expected = (E && F) ? capDays * F : 0;                                          // 기대 약정 금액(계약 시작일~오늘)
      r.receivedTotal = (r.rows || []).reduce(function (a, l) { return a + (Number(l.amount) || 0); }, 0); // 원장 확인 입금 합계(원장 전체 행)
      r.ledgerTotal = r.receivedTotal;
      r.ledgerCounted = (r.rows || []).reduce(function (a, l) { return a + (isCountedPay(l) ? (Number(l.amount) || 0) : 0); }, 0); // 입금 인정 구분만

      /* ---- v3.2.1 계약 시작일 기준 누적 수납 (정상 납부 가정) ----
         계약 시작일 ~ 최근 마지막 정산주기까지 매 정산주기 연체 없이 정상 납부되었다고 가정.
         · 정상 대여(ok) : 기준일 = max(오늘, 입금 커버 종료일) → 선납분까지 포함, 리스는 약정종료일(Q)까지
         · 미수(danger)  : 기준일 = 실제 연체·미수 발생 직전(입금 커버 종료일). 누적 = 오늘까지 청구 − 현재 미수금
         · 입금기록 없음 : 오늘까지 청구 − 현재 미수금(최소 1개월 기준)
         · 요금 미입력 / 시작일 미입력 / 면제 / 운영중지 : 가정하지 않고 원장 확인액 기준(요금 미입력은 제외) */
      r.contractTotal = null; r.basisEnd = null; r.basisDays = 0;
      r.basisCharged = 0; r.basisMode = '';
      if (!E) r.basisMode = 'noStart';
      else if (!F) r.basisMode = 'noRate';
      else if (r.exempt) r.basisMode = 'exempt';
      else if (r.statusKey === 'idle') r.basisMode = 'idle';
      else if (r.statusKey === 'ok') {
        var okEnd = (r.coveredEnd && r.coveredEnd > today) ? r.coveredEnd : today;
        if (leaseCap && okEnd > leaseCap) okEnd = leaseCap;
        r.basisEnd = okEnd;
        r.basisDays = okEnd >= E ? DT.diff(E, okEnd) + 1 : 0;
        r.basisMode = (r.coveredEnd && r.coveredEnd > today) ? 'prepaid' : 'normal';
        r.basisCharged = r.basisDays * F;
        r.contractTotal = Math.max(r.ledgerCounted, r.basisCharged);
      } else if (r.statusKey === 'danger') {
        var chDays = elapsed;
        if (E && v.planType === '리스' && r.Q && today > r.Q) chDays = Math.max(0, DT.diff(E, r.Q) + 1);
        var chAmt = chDays * F - (r.unpaidShown || 0);
        if (r.coveredEnd) { r.basisEnd = (leaseCap && r.coveredEnd > leaseCap) ? leaseCap : r.coveredEnd; r.basisMode = 'untilCovered'; }
        else {
          var ud = F > 0 ? Math.floor((r.unpaidShown || 0) / F) : 0;
          r.basisEnd = DT.addDays(today, -ud);
          r.basisMode = 'untilUnpaid';
        }
        r.basisDays = (r.basisEnd && r.basisEnd >= E) ? DT.diff(E, r.basisEnd) + 1 : 0;
        r.basisCharged = Math.max(0, chAmt);
        r.contractTotal = Math.max(r.ledgerCounted, r.basisCharged);
      } else {
        r.basisMode = 'ledgerOnly';
      }
      if (r.contractTotal === null && (r.basisMode === 'noStart' || r.basisMode === 'idle' || r.basisMode === 'exempt' || r.basisMode === 'ledgerOnly')) {
        r.contractTotal = r.ledgerCounted;   // 가정 없이 원장 기준(수수료·범칙금 등 입금 인정 구분만)
      }
      r.contractBase = r.contractTotal === null ? r.receivedTotal : r.contractTotal;
      r.collectRate = r.expected > 0 ? Math.round(r.contractBase / r.expected * 1000) / 10 : null;
      // 보험 가입기간·실제 보험료(경과 기간 비례 원가)
      var ins = v.insurance || {};
      var prem = Number(ins.premium) || 0;
      var pStart = ins.startDate || E || null;
      var pEnd = ins.expireDate || null;
      var pDays = (pStart && pEnd) ? DT.diff(pStart, pEnd) + 1 : 0;
      if (pDays < 0) pDays = 0;
      var insElapsed = pDays > 0 ? Math.min(pDays, Math.max(0, DT.diff(pStart, today) + 1)) : 0;
      r.insStart = pStart; r.insEnd = pEnd; r.insDays = pDays; r.insElapsed = insElapsed; r.insPremium = prem;
      r.insPayDate = ins.payDate || ''; r.insPayMethod = ins.payMethod || '';
      // 1년 총 보험료 전액(실제 결제된 비용)을 원가로 반영 + 경과 기간 비례 참고원가
      r.insCost = prem;
      r.insCostProrated = (prem > 0 && pDays > 0) ? Math.round(prem * insElapsed / pDays) : 0;
      r.insCostMissing = !(prem > 0 && pDays > 0);
      // 기타 원가
      r.maintCost = exByVeh[v.id] || 0;
      r.purchaseCost = Number(v.purchaseCost) || 0;
      r.totalCost = r.insCost + r.maintCost + r.purchaseCost;
      r.netProfit = r.contractBase - r.totalCost;                                      // 계약 기준 누적 수납 − 원가 (누적 순수익)
      r.netProfitProrated = r.contractBase - r.insCostProrated - r.maintCost - r.purchaseCost; // 경과분 보험료 반영 참고치
      r.margin = r.contractBase > 0 ? Math.round(r.netProfit / r.contractBase * 1000) / 10 : null; // 마진율 %
      r.marginProrated = r.contractBase > 0 ? Math.round(r.netProfitProrated / r.contractBase * 1000) / 10 : null;
    });

    // 랭크 U(연체일수)·V(미수금액): 1 = 가장 심함 (v2: 원장 기준 연체일수·미수금)
    ['overdueDays', 'unpaidShown'].forEach(function (key) {
      var sorted = rows.filter(function (r) { return r[key] > 0; }).map(function (r) { return r[key]; }).sort(function (a, b) { return b - a; });
      rows.forEach(function (r) {
        var rank = null;
        if (r[key] > 0) { rank = sorted.indexOf(r[key]) + 1; }
        r[key === 'overdueDays' ? 'U' : 'V'] = rank;
      });
    });

    var weekStart = DT.monday(today), weekEnd = DT.addDays(weekStart, 6), mStart = DT.monthStart(today);
    var weekPay = 0, monthPay = 0, weekRows = [], monthRows = [];
    ledger.forEach(function (l) {
      var amt = Number(l.amount) || 0;
      if (l.date >= weekStart && l.date <= weekEnd) { weekPay += amt; weekRows.push(l); }
      if ((l.date || '').slice(0, 7) === today.slice(0, 7)) { monthPay += amt; monthRows.push(l); }
    });

    var contractRev = rows.reduce(function (a, r) { return a + (r.contractTotal || 0); }, 0);
    var ledgerRev = rows.reduce(function (a, r) { return a + (r.receivedTotal || 0); }, 0);
    var profitTot = rows.reduce(function (a, r) { return a + (r.netProfit || 0); }, 0);
    var sum = {
      total: rows.length,
      active: rows.filter(function (r) { return r.v.startDate && r.O && r.O >= today; }).length,
      overdue: rows.filter(function (r) { return r.statusKey === 'danger'; }).length,
      managedCount: rows.filter(function (r) { return r.statusKey === 'danger'; }).length,
      weekPay: weekPay, monthPay: monthPay,
      unpaidTotal: rows.reduce(function (a, r) { return a + (r.unpaidShown || 0); }, 0),
      unpaidExcelTotal: rows.reduce(function (a, r) { return a + (r.I || 0); }, 0),
      unpaidCount: rows.filter(function (r) { return r.unpaidShown > 0; }).length,
      normalCount: rows.filter(function (r) { return r.statusKey === 'ok'; }).length,
      idleCount: rows.filter(function (r) { return r.statusKey === 'idle'; }).length,
      noRateCount: rows.filter(function (r) { return r.statusKey === 'none'; }).length,
      inspectionSoon: rows.filter(function (r) { return r.inspSoon; }).length,
      inspectionMissing: rows.filter(function (r) { return r.inspMissing; }).length,
      endSoon: rows.filter(function (r) { return r.contractEnd && r.endDday !== null && r.endDday >= 0 && r.endDday <= cfg.dueWarnDays; }).length,
      missingStart: rows.filter(function (r) { return !r.v.startDate; }).length,
      todayDue: rows.filter(function (r) { return r.dueNow; }),
      d3: rows.filter(function (r) { return r.overdueDays >= 3 && r.statusKey === 'danger'; }),
      d7: rows.filter(function (r) { return r.overdueDays >= 7 && r.statusKey === 'danger'; }),
      d14: rows.filter(function (r) { return r.overdueDays >= 14 && r.statusKey === 'danger'; }),
      contractSoon: rows.filter(function (r) { return r.contractSoon; }),
      insuranceSoon: rows.filter(function (r) { return r.insSoon; }),
      insuranceMissing: rows.filter(function (r) { return r.insMissing; }),
      profitTotal: profitTot,
      profitProratedTotal: rows.reduce(function (a, r) { return a + (r.netProfitProrated || 0); }, 0),
      revenueTotal: ledgerRev,                 // 원장 확인 입금 합계(실제 입력된 내역)
      contractRevenueTotal: contractRev,       // 누적 수납 (계약 시작일 기준 · 정상 납부 가정)
      ledgerRevenueTotal: ledgerRev,
      ledgerCountedTotal: rows.reduce(function (a, r) { return a + (r.ledgerCounted || 0); }, 0),
      contractCount: rows.filter(function (r) { return r.contractTotal !== null && r.basisMode !== 'noStart'; }).length,
      noStartCount: rows.filter(function (r) { return r.basisMode === 'noStart'; }).length,
      assumedExtraTotal: Math.max(0, contractRev - rows.reduce(function (a, r) { return a + (r.ledgerCounted || 0); }, 0)),
      expectedTotal: rows.reduce(function (a, r) { return a + (r.expected || 0); }, 0),
      insPremiumTotal: rows.reduce(function (a, r) { return a + (r.insPremium || 0); }, 0),
      insPremiumCount: rows.filter(function (r) { return (r.insPremium || 0) > 0; }).length,
      insCostTotal: rows.reduce(function (a, r) { return a + (r.insCost || 0); }, 0),
      insCostProratedTotal: rows.reduce(function (a, r) { return a + (r.insCostProrated || 0); }, 0),
      maintCostTotal: rows.reduce(function (a, r) { return a + (r.maintCost || 0); }, 0),
      purchaseCostTotal: rows.reduce(function (a, r) { return a + (r.purchaseCost || 0); }, 0),
      settleRate: cfg.settleRate,
      settleCut: Math.round(contractRev * cfg.settleRate / 100),                    // 계약 기준 누적 수납의 10%
      ledgerSettleCut: Math.round(ledgerRev * cfg.settleRate / 100),                // 원장 확인 입금 기준 10%
      marginAvg: contractRev > 0 ? Math.round(profitTot / contractRev * 1000) / 10 : null,
      insCostMissing: rows.filter(function (r) { return r.insCostMissing; }).length,
      weekStart: weekStart, weekEnd: weekEnd
    };
    return { rows: rows, byId: byId, sum: sum, cfg: cfg, today: today, byVehLedger: byVeh };
  }

  root.MMCalc = { DT: DT, won: won, wonW: wonW, calcVehicle: calcVehicle, calcAll: calcAll, isCountedPay: isCountedPay };
})(window);
