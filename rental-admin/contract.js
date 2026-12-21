/* ============================================================
   A4 오토바이 임대차 계약서 — 자동 채움 (원본 엑셀 계약서 100% 반영)
   ============================================================ */
(function () {
  'use strict';
  var DT = MMCalc.DT, won = MMCalc.won;
  var S = { token: '', data: null, vehicles: [], today: DT.today() };
  function $(id) { return document.getElementById(id); }
  function setText(id, text) { var el = $(id); if (el) el.textContent = text; }

  function ymdKo(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
    return { y: iso.slice(0, 4), m: (+iso.slice(5, 7)), d: (+iso.slice(8, 10)) };
  }
  function fmtDateSlot(iso, timeH) {
    var t = ymdKo(iso);
    if (!t) return '202   년       월       일       시';
    return t.y + ' 년  ' + t.m + ' 월  ' + t.d + ' 일' + (timeH ? '  ' + timeH + ' 시' : '       시');
  }

  function fillVehicle(v) {
    if (!v) { blank(); return; }
    var st = (S.data.settings || {});
    var calc = MMCalc.calcVehicle(v, (S.data.ledger || []).filter(function (l) { return l.vehicleId === v.id; }), {
      monthDays: +st.monthDays || 30, depWeeks: +st.depositWeeks || 2, leaseDays: +st.leaseDays || 360
    }, S.today);
    var ins = v.insurance || {};
    setText('fPhone', (st.companyPhone || '1688-5478').replace(/(\d{4})\s*-?\s*(\d{4})/, '$1 - $2'));
    setText('fLessor', '맥시멈모빌리티');
    setText('fLessorAddr', st.companyAddress || '서울특별시 송파구 송이로21길 41, 1층');
    setText('fDepart', fmtDateSlot(S.today, '10'));
    var endIso = v.endOverride || calc.Q || null;
    setText('fArrive', endIso ? fmtDateSlot(endIso, '18') : '202   년       월       일       시');
    setText('fModel', (v.model || '') + (v.cc ? ' (' + v.cc + ' cc )' : ' (        cc )'));
    setText('fVin', v.vin || '');
    setText('fPlate', v.vehicleNo || '');
    setText('fRent', calc.S ? won(calc.S) + ' 원' : '');
    setText('fName', v.customer || '');
    var b = ymdKo(v.birth);
    setText('fBirth', b ? (b.y + ' 년  ' + b.m + ' 월  ' + b.d + ' 일') : '    년       월       일');
    setText('fAddr', v.address || '');
    setText('fLicense', v.licenseNo || '');
    setText('fTel', v.phone || '010 - - ');
    setText('fEmergency', v.emergency || '010 - - ');
    var bt = ins.type || '';
    var c1 = /유상/.test(bt) ? '☑' : '□', c2 = (/비유상/.test(bt) || /책임/.test(bt)) ? '☑' : '□';
    setText('fInsType', c1 + ' 배달 유상운송종합   ' + c2 + ' 비유상종합/책임');
    setText('fInsLimit', '대인1(법정)·대인2(무한) / 대물(' + (ins.daeMul ? won(ins.daeMul) + ' 원' : '              원') + ')');
    setText('fAge', '본 차량은 "만 ' + (ins.ageLimit ? (' ' + ins.ageLimit + ' ') : '          ') + ' 세 이상" 한정운전특약이 적용되어 있으며, 해당 연령 미만자 및 계약 외 제3자 운전 중\n발생한 사고에 대하여는 일체의 보험보상을 받을 수 없습니다.');
    setText('fTotal', '₩ ' + (calc.S ? won(calc.S) : '________________________') + ' 원정    ( □ 현금   ☑ 계좌이체   □ 카드   /   VAT □ 포함   □ 별도 )');
    var t = ymdKo(S.today);
    setText('fSign', '계약일자 :   ' + t.y + '   년     ' + t.m + '   월     ' + t.d + '   일          임차인 성명 :  ' + (v.customer || '__________________') + '  (인/서명)');
  }

  function blank() {
    setText('fPlate', ''); setText('fVin', ''); setText('fName', ''); setText('fAddr', ''); setText('fLicense', ''); setText('fRent', '');
    setText('fTel', '010  -               - '); setText('fEmergency', '010  -               - ');
    setText('fModel', '(            cc )'); setText('fBirth', '    년        월        일');
    setText('fInsType', '□ 배달 유상운송종합   □ 비유상종합/책임');
    setText('fInsLimit', '대인1(법정)·대인2(무한) / 대물(              원)');
    setText('fAge', '본 차량은 "만         세 이상" 한정운전특약이 적용되어 있으며, 해당 연령 미만자 및 계약 외 제3자 운전 중\n발생한 사고에 대하여는 일체의 보험보상을 받을 수 없습니다.');
    setText('fTotal', '₩ ________________________ 원정    ( □ 현금   □ 계좌이체   □ 카드   /   VAT □ 포함   □ 별도 )');
    setText('fDepart', '202   년       월       일       시'); setText('fArrive', '202   년       월       일       시');
    setText('fSign', '계약일자 :  202    년      월      일          임차인 성명 :  __________________  (인/서명)');
  }

  function fillToday() {
    var t = ymdKo(S.today);
    setText('fDepart', fmtDateSlot(S.today, '10'));
    setText('fSign', '계약일자 :   ' + t.y + '   년     ' + t.m + '   월     ' + t.d + '   일          임차인 성명 :  ' + ($('fName').textContent || '__________________') + '  (인/서명)');
  }

  function boot() {
    var q = new URLSearchParams(location.search);
    var blankMode = q.get('blank') === '1';
    var vid = q.get('vid') || '';
    try { S.token = localStorage.getItem('mm_token') || ''; } catch (e) { }
    if (blankMode || !S.token) { blank(); if (blankMode) fillToday(); document.title = '오토바이 임대차 계약서 (빈 양식)'; return; }
    MMApi.call('getState', { token: S.token }).then(function (res) {
      if (!res.ok) { blank(); return; }
      S.data = res.data; S.vehicles = res.data.vehicles || [];
      var sel = $('vehSel');
      sel.innerHTML = '<option value="">차량 선택…</option>' + S.vehicles.map(function (v) {
        return '<option value="' + v.id + '">' + (v.vehicleNo + ' · ' + (v.customer || '')).replace(/</g, '') + '</option>';
      }).join('');
      if (vid) sel.value = vid;
      var v = S.vehicles.filter(function (x) { return x.id === sel.value; })[0];
      if (v) { fillVehicle(v); document.title = '오토바이 임대차 계약서 — ' + v.vehicleNo + ' ' + (v.customer || ''); } else blank();
      sel.addEventListener('change', function () {
        var vv = S.vehicles.filter(function (x) { return x.id === sel.value; })[0];
        if (vv) { fillVehicle(vv); document.title = '오토바이 임대차 계약서 — ' + vv.vehicleNo + ' ' + (vv.customer || ''); } else { blank(); }
      });
    }).catch(function () { blank(); });

    $('btnPrint').addEventListener('click', function () { window.print(); });
    $('btnBlank').addEventListener('click', function () { blank(); fillToday(); $('vehSel').value = ''; });
    $('btnToday').addEventListener('click', fillToday);
  }

  window.addEventListener('DOMContentLoaded', boot);
})();
