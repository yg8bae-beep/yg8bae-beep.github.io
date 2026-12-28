/* ============================================================
   맥시멈모빌리티 리스·렌탈 통합관리 — v3.2 (초간결 모노톤 어드민)
   - 초간결 대기업 어드민 톤: 화이트/라이트 그레이 + 굵은 검정 타이포
   - 상태 강조 2색: 정상=그린 / 미수·만기=레드
   - 고밀도 차량 테이블 · 검색/필터/정렬 · 우측 통합 상세 패널
   - 메모·범칙금/과태료(OCR+직접 추가·수정·납부 토글) 한 자리 통합
   - 대량 운영 도구: 빠른 등록 · CSV/엑셀 일괄 업로드(미리보기) · 미수 안내 일괄
   - 마스터/입력 담당자 권한 분리 유지 · 기존 Google Apps Script DB 100% 호환
   ============================================================ */
(function () {
  'use strict';
  var DT = MMCalc.DT, won = MMCalc.won, wonW = MMCalc.wonW;
  var CFG = window.MM_CONFIG || {};

  /* ---------------- 상태 ---------------- */
  var S = {
    token: '', role: '', name: '', memberId: '', kickedMsg: '', gateErr: '', gateBusy: false,
    version: 0, server: null, data: null, pending: [], syncing: false, conn: 'idle', lastSync: null, lastErr: '',
    today: DT.today(), calc: null,
    view: 'home', fleetFilter: 'all', fleetQuery: '', fleetSort: 'default',
    inputMode: null,
    detailId: null,
    ledgerQuery: '', ledgerMonth: '',
    modal: null,
    depOCR: { busy: false, progress: 0, raw: '', txs: [], error: '', text: '', files: [] },
    fineOCR: { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true, files: [], parsedFiles: 0, fromDetail: null },
    fineFlow: { on: false, step: 1, query: '', vehicleId: null, draft: null, recId: null, text: '', pasteOpen: false },
    fineText: '',
    contractOCR: { busy: false, progress: 0, raw: '', parsed: null, error: '', files: [] },
    photoURLs: {}, photoLoading: {},
    archiveQuery: '', archiveCat: 'all',
    invite: null, note: '',
    openDetails: {},
    imp: null,
    insDraft: {}, insSel: {},
    sid: '',
    audit: { tab: 'all', q: '', from: '', to: '', who: 'all', vehicleId: 'all', sessions: [], loadedAt: 0, loading: false, err: '' }
  };

  /* ---------------- 유틸 ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }
  function uid(p) { return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function toast(msg) {
    var root = $('toast'); if (!root) return;
    var d = document.createElement('div'); d.className = 'toast-item'; d.textContent = msg; root.appendChild(d);
    setTimeout(function () { d.remove(); }, 3200);
  }
  function copyText(text, okMsg) {
    function done(ok) { toast(ok ? (okMsg || '복사되었습니다') : '복사 실패 — 길게 눌러 직접 복사해 주세요'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else done(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select(); var ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'application/octet-stream' }); var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
  }
  function csvCell(v) { v = String(v === null || v === undefined ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(rows) { return '\ufeff' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n'); }
  function dv(iso) { return iso ? DT.fmtKo(iso) : '-'; }
  function dvShort(iso) { return iso ? String(iso).slice(0, 10).replace(/-/g, '.') : '-'; }
  function todayStr() { return DT.today(); }
  function agoTxt(days) { if (days === null || days === undefined) return '-'; if (days <= 0) return '오늘'; return days + '일 전'; }
  function isMaster() { return S.role === 'master'; }
  function phoneDigits(p) { return String(p || '').replace(/[^0-9]/g, ''); }
  function smsHref(phone, body) { return 'sms:' + phoneDigits(phone) + (body ? '?body=' + encodeURIComponent(body) : ''); }
  function ddayTxt(d) { return d === null || d === undefined ? '' : (d > 0 ? 'D-' + d : (d === 0 ? 'D-0' : 'D+' + (-d))); }
  function normPlate(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function tag(text, cls) { return '<span class="tag ' + (cls || '') + '">' + esc(text) + '</span>'; }
  function payTypeLabel(r) {
    var t = r.payType || '';
    if (t === '선불월납') return '선불 월납';
    if (t === '후불일납') return '후불 일납';
    if (t === '후불주납') return '후불 주납';
    return '후불 주납 (기본)';
  }
  function fineStatusTag(f) {
    if (f.status === '납부완료') return '<span class="tag ok">납부완료</span>';
    if (f.deductDeposit) return '<span class="tag danger">보증금 차감</span>';
    return '<span class="tag danger">미납</span>';
  }

  /* 차량 운영 상태 — 기존 '운행중' 값 그대로 호환 */
  var OP_STATUS = [
    { v: '운행중', label: '대여중', cls: 'ok' },
    { v: '공차', label: '대기(공차)', cls: 'muted' },
    { v: '수리중', label: '정비중', cls: 'muted' },
    { v: '사고·보험처리중', label: '사고·보험처리', cls: 'danger' },
    { v: '연체회수', label: '연체회수', cls: 'danger' },
    { v: '반납완료', label: '반납완료', cls: 'muted' }
  ];
  function opStatusInfo(v) {
    var s = (v && v.status) || '운행중';
    for (var i = 0; i < OP_STATUS.length; i++) if (OP_STATUS[i].v === s) return OP_STATUS[i];
    return { v: s, label: s, cls: 'muted' };
  }
  function opStatusLabel(s) { return opStatusInfo({ status: s }).label; }
  function modelTxt(v) {
    var m = String(v.model || '').trim();
    var y = String(v.year || '').trim();
    if (y && /^\d{2}$/.test(y)) y = '20' + y;
    return (m || '—') + (y ? ' · ' + y : '');
  }

  /* 입력 담당자에게는 수익성 원가 데이터를 calc 입력에서도 제외 (화면 렌더링 0과 이중 방어) */
  function viewData() {
    if (isMaster()) return S.data;
    var d = JSON.parse(JSON.stringify(S.data || {}));
    d.expenses = []; d.settlements = [];
    d.settings = d.settings || {};
    delete d.settings.settleRate; delete d.settings.sms;
    (d.vehicles || []).forEach(function (v) { delete v.purchaseCost; });
    return d;
  }

  /* ---------------- API ---------------- */
  function api(action, params) {
    params = params || {};
    if (S.token && params.token === undefined) params.token = S.token;
    return MMApi.call(action, params).catch(function (err) { throw err; });
  }

  /* ============================================================
     접속 세션 기록 (마스터 전용 '접속·기록' 탭)
     - 로그인/하트비트(60초)/화면 이탈/종료를 서버 action=session으로 기록
     - 세션은 서버의 별도 시트('접속기록')에 보관, state 버전은 건드리지 않음
     ============================================================ */
  var SESSION_HB_MS = 60000;
  function uaSummary() {
    var s = (navigator && navigator.userAgent) || '';
    var os = /Android/i.test(s) ? 'Android' : (/iPhone|iPad|iPod/i.test(s) ? 'iOS' : (/Windows/i.test(s) ? 'Windows' : (/Mac OS X|Macintosh/i.test(s) ? 'Mac' : (/Linux/i.test(s) ? 'Linux' : '기타'))));
    var br = /Edg\//.test(s) ? 'Edge' : (/SamsungBrowser/.test(s) ? 'Samsung' : (/KAKAOTALK/i.test(s) ? '카카오톡' : (/Whale/.test(s) ? 'Whale' : (/Chrome\//.test(s) ? 'Chrome' : (/Firefox\//.test(s) ? 'Firefox' : (/Safari\//.test(s) ? 'Safari' : '기타'))))));
    return os + ' · ' + br;
  }
  function sessionSend(op) {
    if (!S.token) return Promise.resolve(null);
    return api('session', { op: op, sid: S.sid || '', ua: uaSummary() }).then(function (res) {
      if (res && res.ok && res.sid) { S.sid = res.sid; try { sessionStorage.setItem('mm_sid', res.sid); } catch (e) { } }
      return res;
    }).catch(function () { return null; });
  }
  function sessionBeacon(op) {
    if (!S.token || !S.sid) return;
    var body = JSON.stringify({ action: 'session', op: op, sid: S.sid, token: S.token, ua: uaSummary() });
    try {
      if (navigator.sendBeacon) { navigator.sendBeacon(CFG.API_URL, new Blob([body], { type: 'text/plain;charset=utf-8' })); return; }
    } catch (e) { }
    try { fetch(CFG.API_URL, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body }); } catch (e2) { }
  }
  function startSession(fresh) {
    if (!S.token) return;
    if (fresh) { S.sid = ''; S.audit.loadedAt = 0; try { sessionStorage.removeItem('mm_sid'); } catch (e) { } }
    if (!S.sid) { try { S.sid = sessionStorage.getItem('mm_sid') || ''; } catch (e2) { } }
    sessionSend(S.sid ? 'resume' : 'login');
    if (!window.__mmSessTimer) window.__mmSessTimer = setInterval(function () {
      if (!document.hidden && S.token) sessionSend('heartbeat');
    }, SESSION_HB_MS);
  }
  function endSession() {
    sessionBeacon('logout');
    S.sid = '';
    try { sessionStorage.removeItem('mm_sid'); } catch (e) { }
  }

  /* ============================================================
     변경 이력(필드 단위 before → after) — 모든 저장(commit op)에서
     기존 값과 비교해 실제로 달라진 필드만 기록한다.
     - 값이 비어 있으면 '(빈칸)' · 원래 → 바뀜 방향
     - 추가: (빈칸) → 값 / 삭제: 값 → (빈칸) (삭제 전 값 보존)
     - 비밀값(문자 API 키·시크릿)은 값 대신 (설정됨)/(빈칸)만 남긴다
     ============================================================ */
  var LOG_CAP = 2000;
  var FLD_VEHICLE = {
    vehicleNo: '차량번호', model: '차종', year: '연식', cc: '배기량', vin: '차대번호', customer: '임차인', phone: '연락처',
    birth: '생년월일', licenseNo: '면허번호', emergency: '비상연락처', address: '주소', planType: '계약방식', status: '운영 상태',
    startDate: '계약 시작일', dailyRate: '일요금', payExempt: '입금 예외', depositOverride: '계약금 약정액', coverageOverride: '커버리지 종료일 지정',
    endOverride: '계약 만기일(약정 종료일)', payType: '납부 방식', payDueDate: '다음 입금일·선불 만기일', depositAmount: '보증금 실수령액',
    settleDate: '정산 기준일', carryOver: '이월 잔액', inspectionDue: '환경검사 만기일', regCertNo: '사용신고필증 번호',
    mileageIn: '인수 주행거리', mileageOut: '반납 주행거리', notes: '차량 메모', memo: '메모(구)', purchaseCost: '매입·할부 원가',
    srcRow: '원본 행', createdAt: '등록일시'
  };
  var VEH_KEYS = ['vehicleNo', 'model', 'year', 'cc', 'vin', 'customer', 'phone', 'birth', 'licenseNo', 'emergency', 'address', 'planType', 'status', 'startDate', 'dailyRate', 'payExempt', 'depositOverride', 'coverageOverride', 'endOverride', 'payType', 'payDueDate', 'depositAmount', 'settleDate', 'carryOver', 'inspectionDue', 'regCertNo', 'mileageIn', 'mileageOut', 'notes', 'memo', 'purchaseCost'];
  var FLD_INS = {
    company: '보험사', type: '담보·상품', term: '가입기간', startDate: '보험 시작일', expireDate: '보험 만기일',
    premium: '보험료', payDate: '보험료 결제일', payMethod: '납입 방식', payMethodDetail: '결제 수단',
    ageLimit: '연령한정', daeIn: '대인 한도', daeMul: '대물 한도', memo: '보험 메모'
  };
  var INS_KEYS = ['company', 'type', 'term', 'startDate', 'expireDate', 'premium', 'payDate', 'payMethod', 'payMethodDetail', 'ageLimit', 'daeIn', 'daeMul', 'memo'];
  var FLD_LEDGER = { no: '원장번호', date: '입금일자', payer: '입금자명', vehicleNo: '차량번호', kind: '입금구분', amount: '입금액', memo: '비고', source: '출처' };
  var LEDGER_KEYS = ['date', 'payer', 'vehicleNo', 'kind', 'amount', 'memo', 'source', 'no'];
  var FLD_FINE = { violationAt: '위반일시', amount: '금액', description: '위반내용', location: '장소', dueDate: '납부기한', noticeNo: '고지서 번호', serialNo: '전자납부번호', matchedName: '매칭 임차인', matchedPhone: '매칭 연락처', deductDeposit: '보증금 차감', status: '처리 상태', memo: '메모' };
  var FINE_KEYS = ['violationAt', 'amount', 'description', 'location', 'dueDate', 'noticeNo', 'serialNo', 'matchedName', 'matchedPhone', 'deductDeposit', 'status', 'memo'];
  var FLD_EXPENSE = { date: '날짜', type: '구분', description: '내용', amount: '금액', memo: '메모', vehicleNo: '차량번호' };
  var EXPENSE_KEYS = ['date', 'type', 'description', 'amount', 'memo', 'vehicleNo'];
  var FLD_SETTLEMENT = { deposit: '보증금', unpaid: '미수 공제', repair: '수리비 공제', fine: '과태료 공제', etc: '기타 공제', deduct: '공제 합계', result: '정산 결과(환급액)' };
  var SETTLE_KEYS = ['vehicleNo', 'customer', 'deposit', 'unpaid', 'repair', 'fine', 'etc', 'deduct', 'result'];
  var FLD_CONTRACT = { customer: '임차인', phone: '연락처', start: '계약 시작일', end: '계약 종료일' };
  var FLD_SETTINGS = { monthDays: '월 요금 기준일수', depositWeeks: '선납 기본주수', leaseDays: '리스 표준일수', dueWarnDays: '계약만기 경고 D-일', rentalRenewWarnDays: '렌탈 월갱신 경고 D-일', insuranceWarnDays: '보험만기 경고 D-일', inspectionWarnDays: '환경검사 경고 D-일', settleRate: '내 정산 비율(%)', companyName: '회사명', companyPhone: '대표전화', companyAddress: '주소' };
  var FLD_SMS = { provider: '문자 발송 서비스', apiKey: '문자 API 키', apiSecret: '문자 API 시크릿', sender: '발신번호', userId: '알리고 아이디' };
  var WON_VEHICLE = { dailyRate: 1, depositOverride: 1, depositAmount: 1, carryOver: 1, purchaseCost: 1, mileageIn: 1, mileageOut: 1, cc: 1 };
  var WON_INS = { premium: 1, daeMul: 1 };
  var WON_LEDGER = { amount: 1 };
  var WON_FINE = { amount: 1 };
  var WON_EXPENSE = { amount: 1 };
  var WON_SETTLEMENT = { deposit: 1, unpaid: 1, repair: 1, fine: 1, etc: 1, deduct: 1, result: 1 };
  var LOG_ACT = {
    'vehicle.add': '차량 등록', 'vehicle.update': '차량 정보 수정', 'vehicle.remove': '차량 삭제',
    'contracts.set': '계약 이력 변경', 'photo.add': '사진 등록', 'photo.remove': '사진 삭제',
    'ledger.add': '입금 등록', 'ledger.update': '입금 수정', 'ledger.remove': '입금 삭제',
    'fine.add': '범칙금·과태료 등록', 'fine.update': '범칙금·과태료 수정', 'fine.remove': '범칙금·과태료 삭제',
    'expense.add': '정비·수리 등록', 'expense.update': '정비·수리 수정', 'expense.remove': '정비·수리 삭제',
    'settlement.add': '반납 정산 등록', 'settings.update': '운영 설정 변경', 'data.reset': '전체 데이터 초기화'
  };

  function logCmp(v) { if (v === null || v === undefined) return ''; if (typeof v === 'boolean') return v ? 'true' : 'false'; return String(v); }
  function logFmtVal(v, fmtWon) {
    if (v === null || v === undefined || v === '') return '(빈칸)';
    if (typeof v === 'boolean') return v ? '예' : '아니오';
    if (fmtWon && String(v).trim() !== '' && !isNaN(Number(v))) return won(Number(v)) + '원';
    var s = String(v);
    if (s.length > 200) s = s.slice(0, 200) + '…';
    return s;
  }
  function mkLog(action, target, field, before, after, fmtWon, kind, vid) {
    var b = logFmtVal(before, fmtWon), a = logFmtVal(after, fmtWon);
    var o = { id: uid('lg'), ts: DT.nowISO(), by: S.name || '-', role: S.role || '-', action: action, target: target, field: field || '', before: b, after: a, kind: kind || 'update', detail: b + ' → ' + a };
    if (vid) o.vid = vid;
    return o;
  }
  function vehLabel(v) { return v ? (String(v.vehicleNo || '(차량번호 없음)') + (v.customer ? ' · ' + v.customer : '')) : '(차량)'; }
  function ledgerLabel(r) { r = r || {}; return (r.payer || '(입금자 없음)') + ' ' + won(r.amount) + '원' + (r.vehicleNo ? ' · ' + r.vehicleNo : ''); }
  function fineLabel(f) { f = f || {}; return [f.vehicleNo, f.matchedName, f.description].filter(Boolean).join(' · ') || '과태료'; }
  function expenseLabel(x) { x = x || {}; return [x.vehicleNo, x.type, x.description].filter(Boolean).join(' · ') || '정비'; }
  function settleLabel(s) { s = s || {}; return [s.vehicleNo, s.customer].filter(Boolean).join(' · ') || '정산'; }
  function photoTxt(ph) { ph = ph || {}; return (ph.cat || '사진') + ' · ' + (ph.name || '사진') + (ph.uploadedBy ? ' (' + ph.uploadedBy + ')' : ''); }
  function findVeh(data, id) { return ((data && data.vehicles) || []).filter(function (x) { return x.id === id; })[0] || null; }

  function logDiffKeys(logs, action, label, oldObj, newObj, labels, wonSet, keys, vid) {
    var o = oldObj || {}, n = newObj || {};
    (keys || Object.keys(n)).forEach(function (k) {
      if (logCmp(o[k]) === logCmp(n[k])) return;
      var lab = labels[k] || k;
      logs.push(mkLog(action, label + ' · ' + lab, lab, o[k], n[k], !!(wonSet && wonSet[k]), 'update', vid));
    });
  }
  function logAddKeys(logs, action, label, obj, labels, wonSet, keys, vid) {
    var o = obj || {};
    (keys || Object.keys(o)).forEach(function (k) {
      if (logCmp(o[k]) === '') return;
      var lab = labels[k] || k;
      logs.push(mkLog(action, label + ' · ' + lab, lab, '', o[k], !!(wonSet && wonSet[k]), 'add', vid));
    });
  }
  function logDelKeys(logs, action, label, obj, labels, wonSet, keys, vid) {
    var o = obj || {};
    (keys || Object.keys(o)).forEach(function (k) {
      if (logCmp(o[k]) === '') return;
      var lab = labels[k] || k;
      logs.push(mkLog(action, label + ' · ' + lab, lab, o[k], '', !!(wonSet && wonSet[k]), 'delete', vid));
    });
  }

  function buildLeafLogs(data, op) {
    var logs = [];
    if (!op || !op.type) return logs;
    var action = LOG_ACT[op.type] || op.type;
    var v, el, p, k, lab;
    switch (op.type) {
      case 'vehicle.add': {
        v = op.vehicle || {};
        el = vehLabel(v);
        logAddKeys(logs, action, el, v, FLD_VEHICLE, WON_VEHICLE, VEH_KEYS, v.id);
        logAddKeys(logs, action, el, v.insurance || {}, FLD_INS, WON_INS, INS_KEYS, v.id);
        (v.contracts || []).forEach(function (c, i) {
          ['customer', 'phone', 'start', 'end'].forEach(function (ck) {
            if (logCmp(c[ck]) === '') return;
            var cl = FLD_CONTRACT[ck] || ck;
            logs.push(mkLog(action, el + ' · 계약 이력 ' + (i + 1) + ' ' + cl, '계약 이력 ' + (i + 1) + ' · ' + cl, '', c[ck], false, 'add', v.id));
          });
        });
        (v.photos || []).forEach(function (ph) { logs.push(mkLog('사진 등록', el + ' · 사진', ph.cat || '사진', '', photoTxt(ph), false, 'add', v.id)); });
        break;
      }
      case 'vehicle.update': {
        var oldV = findVeh(data, op.id) || {};
        el = vehLabel(oldV);
        p = op.patch || {};
        Object.keys(p).forEach(function (kk) {
          if (kk === 'insurance') {
            var oi = oldV.insurance || {}, ni = p.insurance || {};
            Object.keys(ni).forEach(function (ik) {
              if (logCmp(oi[ik]) === logCmp(ni[ik])) return;
              var ilab = FLD_INS[ik] || ik;
              logs.push(mkLog(action, el + ' · ' + ilab, ilab, oi[ik], ni[ik], !!WON_INS[ik], 'update', op.id));
            });
            return;
          }
          lab = FLD_VEHICLE[kk] || kk;
          if (logCmp(oldV[kk]) === logCmp(p[kk])) return;
          logs.push(mkLog(action, el + ' · ' + lab, lab, oldV[kk], p[kk], !!WON_VEHICLE[kk], 'update', op.id));
        });
        break;
      }
      case 'vehicle.remove': {
        var remV = findVeh(data, op.id);
        if (remV) {
          el = vehLabel(remV);
          logDelKeys(logs, action, el, remV, FLD_VEHICLE, WON_VEHICLE, VEH_KEYS, remV.id);
          logDelKeys(logs, action, el, remV.insurance || {}, FLD_INS, WON_INS, INS_KEYS, remV.id);
        }
        break;
      }
      case 'contracts.set': {
        var cv = findVeh(data, op.vehicleId) || {};
        el = vehLabel(cv);
        var oldC = cv.contracts || [], newC = op.contracts || [];
        var oldById = {}, newById = {};
        oldC.forEach(function (c, i) { oldById[c.id || ('#' + i)] = c; });
        newC.forEach(function (c, i) { newById[c.id || ('#' + i)] = c; });
        newC.forEach(function (c, i) {
          var key = c.id || ('#' + i), oc = oldById[key], tagName = '계약 이력 ' + (i + 1);
          ['customer', 'phone', 'start', 'end'].forEach(function (ck) {
            var cl = FLD_CONTRACT[ck] || ck;
            if (!oc) {
              if (logCmp(c[ck]) === '') return;
              logs.push(mkLog(action, el + ' · ' + tagName + ' ' + cl, tagName + ' · ' + cl, '', c[ck], false, 'add', op.vehicleId));
            } else if (logCmp(oc[ck]) !== logCmp(c[ck])) {
              logs.push(mkLog(action, el + ' · ' + tagName + ' ' + cl, tagName + ' · ' + cl, oc[ck], c[ck], false, 'update', op.vehicleId));
            }
          });
        });
        oldC.forEach(function (c, i) {
          var key = c.id || ('#' + i);
          if (newById[key]) return;
          ['customer', 'phone', 'start', 'end'].forEach(function (ck) {
            if (logCmp(c[ck]) === '') return;
            var cl2 = FLD_CONTRACT[ck] || ck;
            logs.push(mkLog(action, el + ' · 계약 이력 ' + cl2, '계약 이력 · ' + cl2, c[ck], '', false, 'delete', op.vehicleId));
          });
        });
        break;
      }
      case 'photo.add': {
        var pv = findVeh(data, op.vehicleId) || {};
        var ph = op.photo || {};
        logs.push(mkLog(action, vehLabel(pv) + ' · 사진', ph.cat || '사진', '', photoTxt(ph), false, 'add', op.vehicleId));
        break;
      }
      case 'photo.remove': {
        var pv2 = findVeh(data, op.vehicleId) || {};
        var ph2 = (pv2.photos || []).filter(function (x) { return x.id === op.photoId; })[0] || {};
        logs.push(mkLog(action, vehLabel(pv2) + ' · 사진', ph2.cat || '사진', photoTxt(ph2), '', false, 'delete', op.vehicleId));
        break;
      }
      case 'ledger.add': {
        (op.rows || []).forEach(function (r) { logAddKeys(logs, action, ledgerLabel(r), r, FLD_LEDGER, WON_LEDGER, LEDGER_KEYS, r.vehicleId); });
        break;
      }
      case 'ledger.update': {
        var ol = ((data && data.ledger) || []).filter(function (x) { return x.id === op.id; })[0] || {};
        logDiffKeys(logs, action, ledgerLabel(ol), ol, op.patch || {}, FLD_LEDGER, WON_LEDGER, Object.keys(op.patch || {}), ol.vehicleId);
        break;
      }
      case 'ledger.remove': {
        var ol2 = ((data && data.ledger) || []).filter(function (x) { return x.id === op.id; })[0];
        if (ol2) logDelKeys(logs, action, ledgerLabel(ol2), ol2, FLD_LEDGER, WON_LEDGER, LEDGER_KEYS, ol2.vehicleId);
        break;
      }
      case 'fine.add': {
        var fa = op.fine || {};
        logAddKeys(logs, action, fineLabel(fa), fa, FLD_FINE, WON_FINE, FINE_KEYS, fa.vehicleId);
        if ((fa.photoNames || []).length) logs.push(mkLog(action, fineLabel(fa) + ' · 고지서 원본', '고지서 원본', '', (fa.photoNames || []).join(', '), false, 'add', fa.vehicleId));
        break;
      }
      case 'fine.update': {
        var of = ((data && data.fines) || []).filter(function (x) { return x.id === op.id; })[0] || {};
        logDiffKeys(logs, action, fineLabel(of), of, op.patch || {}, FLD_FINE, WON_FINE, Object.keys(op.patch || {}), of.vehicleId);
        break;
      }
      case 'fine.remove': {
        var of2 = ((data && data.fines) || []).filter(function (x) { return x.id === op.id; })[0];
        if (of2) {
          logDelKeys(logs, action, fineLabel(of2), of2, FLD_FINE, WON_FINE, FINE_KEYS, of2.vehicleId);
          if ((of2.photoNames || []).length) logs.push(mkLog(action, fineLabel(of2) + ' · 고지서 원본', '고지서 원본', (of2.photoNames || []).join(', '), '', false, 'delete', of2.vehicleId));
        }
        break;
      }
      case 'expense.add': {
        var xa = op.expense || {};
        logAddKeys(logs, action, expenseLabel(xa), xa, FLD_EXPENSE, WON_EXPENSE, EXPENSE_KEYS, xa.vehicleId);
        break;
      }
      case 'expense.update': {
        var ox = ((data && data.expenses) || []).filter(function (x) { return x.id === op.id; })[0] || {};
        logDiffKeys(logs, action, expenseLabel(ox), ox, op.patch || {}, FLD_EXPENSE, WON_EXPENSE, Object.keys(op.patch || {}), ox.vehicleId);
        break;
      }
      case 'expense.remove': {
        var ox2 = ((data && data.expenses) || []).filter(function (x) { return x.id === op.id; })[0];
        if (ox2) logDelKeys(logs, action, expenseLabel(ox2), ox2, FLD_EXPENSE, WON_EXPENSE, EXPENSE_KEYS, ox2.vehicleId);
        break;
      }
      case 'settlement.add': {
        var sa = op.settlement || {};
        logAddKeys(logs, action, settleLabel(sa), sa, FLD_SETTLEMENT, WON_SETTLEMENT, SETTLE_KEYS, sa.vehicleId);
        break;
      }
      case 'settings.update': {
        var os = (data && data.settings) || {}, ns = op.patch || {};
        Object.keys(FLD_SETTINGS).forEach(function (sk) {
          if (!Object.prototype.hasOwnProperty.call(ns, sk)) return;
          if (logCmp(os[sk]) === logCmp(ns[sk])) return;
          var sl = FLD_SETTINGS[sk];
          logs.push(mkLog(action, '운영 설정 · ' + sl, sl, os[sk], ns[sk], false, 'update'));
        });
        if (ns.sms) {
          var osm = os.sms || {}, nsm = ns.sms || {};
          Object.keys(nsm).forEach(function (mk) {
            if (logCmp(osm[mk]) === logCmp(nsm[mk])) return;
            var ml = FLD_SMS[mk] || mk, secret = (mk === 'apiKey' || mk === 'apiSecret');
            var bv = secret ? (osm[mk] ? '(설정됨)' : '') : osm[mk];
            var av = secret ? (nsm[mk] ? '(설정됨)' : '') : nsm[mk];
            logs.push(mkLog(action, '문자 설정 · ' + ml, ml, bv, av, false, 'update'));
          });
        }
        break;
      }
      case 'data.reset': {
        var cnt = '삭제 전 값: 차량 ' + ((data.vehicles || []).length) + '대 · 입금 ' + ((data.ledger || []).length) + '건 · 과태료 ' + ((data.fines || []).length) + '건 · 정비 ' + ((data.expenses || []).length) + '건 · 정산 ' + ((data.settlements || []).length) + '건';
        logs.push(mkLog(action, '전체 데이터', '삭제 전 값', cnt, '', false, 'delete'));
        break;
      }
      default: break;
    }
    return logs;
  }
  function buildOpLogs(data, op) {
    var logs = [];
    if (!op) return logs;
    if (op.type === 'batch') {
      (op.ops || []).forEach(function (o) { logs = logs.concat(buildLeafLogs(data, o)); });
      return logs;
    }
    return buildLeafLogs(data, op);
  }

  /* ============================================================
     동기화 엔진 (낙관적 잠금 + op 재적용)
     ============================================================ */
  function applyOp(data, op) {
    var d = JSON.parse(JSON.stringify(data));
    if (op.type === 'batch') {
      (op.ops || []).forEach(function (o) { d = applyOp(d, o); });
    } else {
      var v, l, f, x;
      switch (op.type) {
        case 'vehicle.add': d.vehicles.push(op.vehicle); break;
        case 'vehicle.update': v = d.vehicles.filter(function (a) { return a.id === op.id; })[0]; if (v) Object.assign(v, op.patch); break;
        case 'vehicle.remove': d.vehicles = d.vehicles.filter(function (a) { return a.id !== op.id; }); break;
        case 'contracts.set': v = d.vehicles.filter(function (a) { return a.id === op.vehicleId; })[0]; if (v) v.contracts = op.contracts; break;
        case 'photo.add': v = d.vehicles.filter(function (a) { return a.id === op.vehicleId; })[0]; if (v) { v.photos = v.photos || []; v.photos.push(op.photo); } break;
        case 'photo.remove': v = d.vehicles.filter(function (a) { return a.id === op.vehicleId; })[0]; if (v) v.photos = (v.photos || []).filter(function (p) { return p.id !== op.photoId; }); break;
        case 'ledger.add': d.ledger = d.ledger || []; (op.rows || []).forEach(function (r) { d.ledger.push(r); }); break;
        case 'ledger.update': l = (d.ledger || []).filter(function (a) { return a.id === op.id; })[0]; if (l) Object.assign(l, op.patch); break;
        case 'ledger.remove': d.ledger = (d.ledger || []).filter(function (a) { return a.id !== op.id; }); break;
        case 'fine.add': d.fines = d.fines || []; d.fines.push(op.fine); break;
        case 'fine.update': f = (d.fines || []).filter(function (a) { return a.id === op.id; })[0]; if (f) Object.assign(f, op.patch); break;
        case 'fine.remove': d.fines = (d.fines || []).filter(function (a) { return a.id !== op.id; }); break;
        case 'expense.add': d.expenses = d.expenses || []; d.expenses.push(op.expense); break;
        case 'expense.update': x = (d.expenses || []).filter(function (a) { return a.id === op.id; })[0]; if (x) Object.assign(x, op.patch); break;
        case 'expense.remove': d.expenses = (d.expenses || []).filter(function (a) { return a.id !== op.id; }); break;
        case 'settlement.add': d.settlements = d.settlements || []; d.settlements.push(op.settlement); break;
        case 'settings.update': d.settings = Object.assign({}, d.settings || {}, op.patch); break;
        case 'data.reset': d.vehicles = []; d.ledger = []; d.fines = []; d.expenses = []; d.settlements = []; break;
      }
    }
    if (op._logs && op._logs.length) {
      d.logs = d.logs || [];
      for (var li = 0; li < op._logs.length; li++) d.logs.push(Object.assign({}, op._logs[li]));
    }
    if (op.log) {
      d.logs = d.logs || [];
      d.logs.push({ id: uid('lg'), ts: DT.nowISO(), by: S.name || '-', role: S.role || '-', action: op.log.action || op.type, target: op.log.target || '', detail: op.log.detail || '' });
    }
    if (d.logs && d.logs.length > LOG_CAP) d.logs = d.logs.slice(d.logs.length - LOG_CAP);
    return d;
  }

  /* 입력 담당자 허용 op (삭제·설정·초대·정산 등 차단) */
  function staffAllowed(op) {
    if (!op) return false;
    if (op.type === 'batch') {
      var ops = op.ops || [];
      if (!ops.length) return false;
      for (var i = 0; i < ops.length; i++) { if (!staffAllowed(ops[i])) return false; }
      return true;
    }
    if (op.type === 'log.only') return true;
    if (op.type === 'ledger.add' || op.type === 'fine.add' || op.type === 'photo.add' || op.type === 'contracts.set') return true;
    if (op.type === 'vehicle.add') return true;               // 계약서 OCR 신규 등록
    if (op.type === 'vehicle.update') {
      var keys = Object.keys(op.patch || {});
      var contractKeys = { vehicleNo: 1, customer: 1, phone: 1, planType: 1, startDate: 1, dailyRate: 1, endOverride: 1, vin: 1, licenseNo: 1, address: 1,
        status: 1, inspectionDue: 1, regCertNo: 1, mileageIn: 1, mileageOut: 1, notes: 1 };
      return keys.every(function (k) { return k === 'insurance' || contractKeys[k]; });
    }
    return false;
  }

  function commit(op) {
    if (!S.data) return;
    if (!isMaster() && !staffAllowed(op)) { toast('입력 담당자는 이 작업을 할 수 없습니다'); return; }
    try { op._logs = buildOpLogs(S.data, op); } catch (e) { op._logs = []; }
    S.pending.push(op);
    S.data = applyOp(S.data, op);
    render();
    flush();
  }

  var flushing = false;
  function flush() {
    if (flushing || !S.pending.length || !S.token) return Promise.resolve();
    flushing = true; S.syncing = true; S.conn = 'busy'; renderSync();
    var attempt = 0;
    function step() {
      if (!S.pending.length) { flushing = false; S.syncing = false; S.conn = 'ok'; S.lastSync = new Date(); renderSync(); return Promise.resolve(); }
      var ops = S.pending.slice();
      var newData = S.server; ops.forEach(function (op) { newData = applyOp(newData, op); });
      return api('saveState', { baseVersion: S.version, data: newData }).then(function (res) {
        if (res.ok) {
          S.version = res.version; S.server = newData; S.pending = S.pending.slice(ops.length);
          S.data = S.pending.reduce(function (d, op) { return applyOp(d, op); }, S.server);
          S.conn = 'ok'; S.lastSync = new Date(); S.lastErr = '';
          if (S.pending.length) return step();
          flushing = false; S.syncing = false; render(); renderSync();
          return;
        }
        if (res.conflict) {
          S.server = res.data; S.version = res.version; attempt++;
          if (attempt > 5) throw new Error('동시 수정 충돌이 반복됩니다');
          return step();
        }
        if (res.code === 'AUTH' || res.code === 'REVOKED') { kicked(res.error || '권한이 해제되었습니다'); throw new Error(res.error || 'auth'); }
        throw new Error(res.error || '저장 실패');
      }).catch(function (err) {
        if (S.kickedMsg) return;
        flushing = false; S.syncing = false; S.conn = 'err'; S.lastErr = String(err.message || err); renderSync();
        toast('저장 실패: ' + S.lastErr + ' — 8초 후 자동 재시도');
        setTimeout(function () { flush(); }, 8000);
      });
    }
    return step();
  }

  function poll() {
    if (!S.token || !S.data || document.hidden || flushing || S.pending.length || S.syncing) return;
    if (S.view === 'audit' && isMaster()) ensureSessionsLoaded();
    api('getState', { since: S.version }).then(function (res) {
      if (!res.ok) { if (res.code === 'AUTH' || res.code === 'REVOKED') kicked(res.error || '권한이 해제되었습니다'); return; }
      S.conn = 'ok'; S.lastSync = new Date(); S.lastErr = '';
      if (res.unchanged) { renderSync(); return; }
      S.version = res.version; S.server = res.data; S.data = res.data;
      if (canAutoRender()) { render(); } else { renderSync(); showBanner('다른 관리자가 수정했습니다 — 여기를 눌러 새로고침', function () { render(); }); }
    }).catch(function () { S.conn = 'err'; renderSync(); });
  }

  function canAutoRender() {
    if (S.modal) return false;
    if (S.view === 'fine' && S.fineFlow && S.fineFlow.on) return false;
    if (S.depOCR.busy || S.fineOCR.busy || (S.contractOCR && S.contractOCR.busy)) return false;
    var a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return false;
    return true;
  }
  function showBanner(msg, onclick) {
    var b = $('banner'); if (!b) return;
    b.innerHTML = '<button class="btn" id="btnBannerRefresh">' + esc(msg) + '</button>';
    b.classList.remove('hidden');
    $('btnBannerRefresh').onclick = function () { b.classList.add('hidden'); onclick(); };
  }

  /* ============================================================
     인증 (로그인 게이트 / 초대 링크 합류)
     ============================================================ */
  function qs(name) { var p = new URLSearchParams(location.search); return p.get(name); }

  function renderGate() {
    var app = $('app');
    var invite = qs('invite');
    var dr = $('drawer-root'); if (dr) dr.innerHTML = '';
    var mr = $('modal-root'); if (mr) mr.innerHTML = '';
    document.body.classList.remove('drawer-open');
    var html = '';
    if (S.kickedMsg) {
      html += '<div class="danger-zone mb12"><b class="red">' + esc(S.kickedMsg) + '</b><div class="hint mt8">대표님(마스터)이 이 기기의 관리자 권한을 해제했습니다. 다시 사용하려면 대표님께 새 초대 링크를 받아 주세요.</div></div>';
    }
    html += '<div class="gate-brand"><div class="brand-mark">M</div><div class="brand-txt"><b>MAXIMUM MOBILITY</b><span>리스·렌탈 통합관리</span></div></div>';
    if (invite) {
      html += '<h1>초대 링크로 합류</h1><div class="sub mb8">이름만 입력하면 바로 합류됩니다. (입력 담당자)</div>' +
        '<form id="fJoin" class="mt12">' +
        '<div class="field"><label>이름</label><input class="inp" name="name" id="joinName" placeholder="예: 김실장" autocomplete="off" required maxlength="20"></div>' +
        '<button class="btn primary lg block mt16" type="submit"' + (S.gateBusy ? ' disabled' : '') + '>' + (S.gateBusy ? '합류 중…' : '합류하기') + '</button>' +
        '</form>' +
        (S.gateErr ? '<div class="mt12 red" style="font-weight:700">' + esc(S.gateErr) + '</div>' : '') +
        '<div class="hint mt12">초대 링크는 1회용이며 7일 후 만료됩니다.</div>';
    } else {
      html += '<h1>대표님(마스터) 로그인</h1><div class="sub mb8">마스터 키를 입력해 주세요.</div>' +
        '<form id="fLogin" class="mt12">' +
        '<div class="field"><label>마스터 키</label><input class="inp" name="key" id="loginKey" type="password" placeholder="MM-MASTER-…" autocomplete="off" required></div>' +
        '<button class="btn primary lg block mt16" type="submit"' + (S.gateBusy ? ' disabled' : '') + '>' + (S.gateBusy ? '확인 중…' : '로그인') + '</button>' +
        '</form>' +
        (S.gateErr ? '<div class="mt12 red" style="font-weight:700">' + esc(S.gateErr) + '</div>' : '') +
        '<div class="hint mt12">직원(입력 담당자)은 대표님이 보내드린 <b>초대 링크</b>로 접속해 이름만 입력하면 됩니다.</div>';
    }
    app.innerHTML = '<div class="gate"><div class="gate-card">' + html + '</div></div>';
    document.body.classList.add('gate-mode');
  }

  function kicked(msg) {
    S.kickedMsg = msg || '권한이 해제되었습니다';
    try { endSession(); } catch (e) { }
    S.token = ''; S.data = null; S.server = null; S.pending = []; S.detailId = null; S.modal = null;
    try { localStorage.removeItem('mm_token'); } catch (e) { }
    renderGate();
  }

  function loginWithKey(key) {
    S.gateBusy = true; S.gateErr = ''; renderGate();
    api('auth', { token: key }).then(function (res) {
      S.gateBusy = false;
      if (!res.ok) { S.gateErr = res.error || '키가 올바르지 않습니다'; renderGate(); return; }
      S.token = key; S.role = res.role; S.name = res.name; S.memberId = res.memberId;
      try { localStorage.setItem('mm_token', key); } catch (e) { }
      loadState();
      startSession(true);
    }).catch(function (e) { S.gateBusy = false; S.gateErr = '네트워크 오류: ' + (e.message || e); renderGate(); });
  }

  function joinWithInvite(invToken, name) {
    S.gateBusy = true; S.gateErr = ''; renderGate();
    api('acceptInvite', { inviteToken: invToken, name: name }).then(function (res) {
      S.gateBusy = false;
      if (!res.ok) { S.gateErr = res.error || '합류 실패'; renderGate(); return; }
      S.token = res.memberToken; S.role = res.role; S.name = res.name; S.memberId = res.memberId;
      try { localStorage.setItem('mm_token', res.memberToken); } catch (e) { }
      try { history.replaceState(null, '', location.pathname); } catch (e) { }
      loadState();
      startSession(true);
    }).catch(function (e) { S.gateBusy = false; S.gateErr = '네트워크 오류: ' + (e.message || e); renderGate(); });
  }

  function loadState() {
    return api('getState').then(function (res) {
      if (!res.ok) { if (res.code === 'AUTH' || res.code === 'REVOKED') { kicked(res.error); } else S.gateErr = res.error; renderGate(); return; }
      S.version = res.version; S.server = res.data; S.data = res.data; S.pending = [];
      S.conn = 'ok'; S.lastSync = new Date(); S.today = DT.today();
      S.insDraft = {}; S.insSel = {};
      document.body.classList.remove('gate-mode');
      render();
      if (!window.__mmTimer) window.__mmTimer = setInterval(poll, CFG.POLL_MS || 12000);
    }).catch(function (e) { S.gateErr = '불러오기 실패: ' + (e.message || e); renderGate(); });
  }

  /* ============================================================
     공통 HTML 조각
     ============================================================ */
  function syncBadge() {
    var cls = S.conn === 'ok' ? 'ok' : (S.conn === 'busy' || S.syncing ? 'busy' : (S.conn === 'err' ? 'err' : ''));
    var txt = S.conn === 'err' ? ('오프라인') : (S.syncing ? '저장 중' : (S.lastSync ? ('동기화 ' + S.lastSync.toTimeString().slice(0, 5)) : '연결 중'));
    return '<span class="sync ' + cls + '" id="syncBadge"><i class="dot"></i>' + esc(txt) + '</span>';
  }
  function renderSync() {
    var b = $('syncBadge'); if (!b) return;
    var tmp = document.createElement('div'); tmp.innerHTML = syncBadge();
    b.parentNode.replaceChild(tmp.firstChild, b);
  }
  function roleBadge() {
    return isMaster()
      ? '<span class="role-badge master" id="roleBadge">마스터</span>'
      : '<span class="role-badge staff" id="roleBadge">입력 담당자</span>';
  }

  function tabs() {
    var a = [
      { id: 'home', label: '홈', short: '홈' },
      { id: 'fleet', label: '차량·미수', short: '차량' },
      { id: 'input', label: '사진·입금 등록', short: '등록' },
      { id: 'ins', label: '보험·만기', short: '보험' }
    ];
    if (isMaster()) a.push({ id: 'master', label: '정산·초대', short: '정산' });
    if (isMaster()) a.push({ id: 'audit', label: '접속·기록', short: '기록' });
    return a;
  }
  function tabCount(id) {
    if (!S.calc) return 0;
    if (id === 'fleet') return S.calc.sum.managedCount;
    if (id === 'ins') return S.calc.rows.filter(function (r) { return r.insMissing || r.insSoon || r.inspMissing || r.inspSoon; }).length;
    return 0;
  }
  function headerHTML() {
    var tb = tabs().map(function (t) {
      var c = tabCount(t.id);
      return '<button class="tab ' + (S.view === t.id ? 'on' : '') + '" data-act="tab" data-id="' + t.id + '">' + tabIcon(t.id) + esc(t.label) + (c ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
    }).join('');
    return '<header class="topbar"><div class="tb-in">' +
      '<div class="brand"><div class="brand-mark">M</div><div class="brand-txt"><b>MAXIMUM MOBILITY</b><span>리스·렌탈 통합관리</span></div></div>' +
      '<div class="tb-right">' + syncBadge() + roleBadge() +
      '<button class="icon-btn" data-act="logout" title="로그아웃" aria-label="로그아웃">로그아웃</button>' +
      '</div></div>' +
      '<nav class="tabs">' + tb + '</nav></header>';
  }
  function bottomNavHTML() {
    var list = tabs();
    return '<nav class="bottom-nav" style="--n:' + list.length + '">' + list.map(function (t) {
      var c = tabCount(t.id);
      return '<button class="bn ' + (S.view === t.id || (t.id === 'home' && S.view === 'fine') ? 'on' : '') + '" data-act="tab" data-id="' + t.id + '">' + tabIcon(t.id) + '<span>' + esc(t.short) + '</span>' + (c ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
    }).join('') + '</nav>';
  }

  function viewHTML() {
    switch (S.view) {
      case 'home': return viewHome();
      case 'fine': return viewFineFlow();
      case 'fleet': return viewFleet();
      case 'input': return viewInput();
      case 'ins': return viewIns();
      case 'master': return viewMaster();
      case 'audit': return viewAudit();
      default: return viewFleet();
    }
  }

  /* ============================================================
     본문 렌더
     ============================================================ */
  function restoreDetails(root) {
    (root || document).querySelectorAll('details[data-dk]').forEach(function (d) {
      var k = d.getAttribute('data-dk');
      if (S.openDetails[k]) d.open = true;
    });
  }

  function render() {
    if (!S.token || !S.data) { renderGate(); return; }
    if (S.view === 'master' && !isMaster()) S.view = 'fleet';
    if (S.view === 'audit' && !isMaster()) S.view = 'fleet';
    if (!isMaster() && S.view === 'input' && S.inputMode === 'reset') S.inputMode = null;
    if (S.view === 'home' && qs('go') === 'fine' && !(S.fineFlow && S.fineFlow.on)) { S.view = 'fine'; S.fineFlow = { on: true, step: 1, query: '', vehicleId: null, draft: null, recId: null, text: '', pasteOpen: false }; S.fineOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true, files: [], parsedFiles: 0, fromDetail: null }; try { history.replaceState(null, '', location.pathname); } catch (e) { } }
    var bn = $('banner'); if (bn) bn.classList.add('hidden');
    S.today = DT.today();
    S.calc = MMCalc.calcAll(viewData(), S.today);
    var active = document.activeElement, focusId = active && active.id ? active.id : null, ss = null, se = null;
    try { if (focusId && active.setSelectionRange) { ss = active.selectionStart; se = active.selectionEnd; } } catch (e) { }
    $('app').innerHTML = headerHTML() + '<main>' + viewHTML() + '</main>' + bottomNavHTML();
    restoreDetails($('app'));
    if (focusId) { var el = $(focusId); if (el) { el.focus(); try { if (ss !== null) el.setSelectionRange(ss, se); } catch (e) { } } }
    renderSync();
    renderDetail();
    renderModal();
    afterRender();
    if (S.view === 'audit' && isMaster()) ensureSessionsLoaded();
  }

  function afterRender() {
    if (S.view === 'fine' && S.fineFlow && S.fineFlow.on && S.fineFlow.step === 3) refreshFineMatch();
    Array.prototype.forEach.call(document.querySelectorAll('img[data-photo]'), function (img) {
      var fid = img.getAttribute('data-photo');
      if (S.photoURLs[fid]) { img.src = S.photoURLs[fid]; return; }
      if (S.photoLoading[fid]) return;
      S.photoLoading[fid] = true;
      api('getPhoto', { fileId: fid }).then(function (res) {
        if (res && res.ok) {
          var url = 'data:' + (res.mime || 'image/jpeg') + ';base64,' + res.data;
          S.photoURLs[fid] = url;
          Array.prototype.forEach.call(document.querySelectorAll('img[data-photo="' + fid + '"]'), function (im) { im.src = url; });
        }
      }).catch(function () { }).then(function () { S.photoLoading[fid] = false; });
    });
  }

  /* ============================================================
     1) 차량 · 미수 — 고밀도 테이블
     ============================================================ */
  function dueHorizon() { return (S.calc && S.calc.cfg && S.calc.cfg.dueWarnDays) || 30; }
  function isRunning(r) { return ((r.v && r.v.status) || '운행중') === '운행중'; }
  function isDueSoon(r) {
    if (!isRunning(r)) return false;
    if (r.contractSoon) return true;
    if (r.insDday !== null && r.insDday !== undefined && r.insDday <= dueHorizon()) return true;
    if (r.inspDday !== null && r.inspDday !== undefined && r.inspDday <= 30) return true;
    return false;
  }
  function fleetFilterFn(r) {
    var f = S.fleetFilter;
    if (f === 'normal') return r.statusKey === 'ok';
    if (f === 'unpaid') return r.statusKey === 'danger';
    if (f === 'due') return isDueSoon(r);
    if (f === 'idle') return r.statusKey === 'idle';
    return true;
  }
  function fleetRows() {
    var q = S.fleetQuery.trim().replace(/\s+/g, '').toLowerCase();
    var list = S.calc.rows.filter(function (r) {
      if (!fleetFilterFn(r)) return false;
      if (!q) return true;
      var v = r.v;
      var hay = ((v.vehicleNo || '') + (v.customer || '') + (v.phone || '') + phoneDigits(v.phone || '') + (v.model || '') + (v.year || '') + (v.notes || '') + (v.memo || '')).replace(/\s+/g, '').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    if (S.fleetSort === 'unpaid') list.sort(function (a, b) { return (b.unpaidShown || 0) - (a.unpaidShown || 0) || (b.overdueDays || 0) - (a.overdueDays || 0); });
    else if (S.fleetSort === 'due') list.sort(function (a, b) { var da = (a.endDday === null || a.endDday === undefined) ? 99999 : a.endDday; var db = (b.endDday === null || b.endDday === undefined) ? 99999 : b.endDday; return da - db; });
    else if (S.fleetSort === 'plate') list.sort(function (a, b) { return String(a.v.vehicleNo || '').localeCompare(String(b.v.vehicleNo || ''), 'ko'); });
    return list;
  }
  function filterLabel() {
    var m = { all: '전체', normal: '정상 대여', unpaid: '미수 관리', due: '만기 D-30', idle: '공차·정비' };
    return m[S.fleetFilter] || '전체';
  }
  function statusInfo(r) {
    if (r.statusKey === 'idle') return { cls: 'muted', label: opStatusInfo(r.v).label, sub: '운영중지 · 미수 제외' };
    if (r.statusKey === 'ok') {
      var sub = '';
      if (r.payPhase === 'exempt') sub = '입금 불필요';
      else if (r.payPhase === 'paid') sub = (r.payType === '선불월납' ? '선불 만료 ' : '입금 완료 ') + ddayTxt(DT.diff(S.today, r.coveredEnd));
      else if (r.payPhase === 'window') sub = '입금 예정 ' + ddayTxt(DT.diff(S.today, r.normalUntil));
      return { cls: 'ok', label: '정상 대여', sub: sub };
    }
    if (r.unpaid === null) return { cls: 'muted', label: '일요금 미입력', sub: '일요금을 입력하세요' };
    if (r.statusKey === 'danger') return { cls: 'danger', label: '미수 관리', sub: (r.status === '입금 기록 없음') ? '입금 기록 없음' : ('연체 D+' + r.overdueDays) };
    return { cls: 'muted', label: r.status || '-', sub: '' };
  }
  function endCellHTML(r) {
    if (!r.contractEnd) return '<div class="d muted">미정</div>';
    var isLease = r.v.planType === '리스' || !!r.v.endOverride;
    var d = r.endDday;
    var cls = r.contractSoon ? 'red' : '';
    return '<div class="d">' + dvShort(r.contractEnd) + '</div><span class="st-sub ' + cls + '">' + (isLease ? '만기 ' : '월 갱신 ') + ddayTxt(d) + '</span>';
  }
  function insCellHTML(r) {
    var ins = r.v.insurance || {};
    if (!ins.expireDate) return '<div class="d muted">미입력</div>';
    var cls = (r.insDday !== null && r.insDday <= dueHorizon()) ? 'red' : '';
    return '<div class="d">' + dvShort(ins.expireDate) + '</div><span class="st-sub ' + cls + '">' + ddayTxt(r.insDday) + '</span>';
  }
  function vrowHTML(r) {
    var v = r.v, st = statusInfo(r);
    var note = String(v.notes || v.memo || '').replace(/\s+/g, ' ').trim();
    var rate = Number(v.dailyRate) || 0;
    var unpaidHtml = (r.statusKey === 'danger' && r.unpaidShown > 0) ? '<b class="red">' + won(r.unpaidShown) + '원</b>' : '<span class="muted">—</span>';
    return '<tr class="vrow' + (r.dueNow ? ' hit' : '') + (S.detailId === v.id ? ' sel' : '') + '" data-act="open-vehicle" data-id="' + esc(v.id) + '" tabindex="0">' +
      '<td class="c-plate"><b>' + esc(v.vehicleNo) + '</b><span class="plan">' + esc(v.planType || '-') + '</span></td>' +
      '<td class="c-model hide-m">' + esc(modelTxt(v)) + '</td>' +
      '<td class="c-tenant"><span class="name">' + esc(v.customer || '미입력') + '</span><span class="phone">' + esc(v.phone || '') + '</span></td>' +
      '<td class="c-status"><span class="st ' + st.cls + '"><i></i>' + esc(st.label) + '</span>' + (st.sub ? '<span class="st-sub">' + esc(st.sub) + '</span>' : '') + '</td>' +
      '<td class="c-rate num">' + (rate ? won(rate) + '원' : '<span class="muted">미입력</span>') + '</td>' +
      '<td class="c-unpaid num">' + unpaidHtml + '</td>' +
      '<td class="c-end">' + endCellHTML(r) + '</td>' +
      '<td class="c-ins hide-m">' + insCellHTML(r) + '</td>' +
      '<td class="c-memo"><span class="memo-txt" title="' + esc(note) + '">' + (note ? esc(note) : '<span class="muted">—</span>') + '</span></td>' +
      '</tr>';
  }
  function fleetListHTML() {
    var rows = fleetRows();
    if (!rows.length) return '<tr class="empty"><td colspan="9">조건에 맞는 차량이 없습니다.</td></tr>';
    return rows.map(vrowHTML).join('');
  }
  function refreshFleetList() {
    var el = $('fleetList'); if (!el) return;
    el.innerHTML = fleetListHTML();
    var c = $('fleetCount');
    if (c) c.textContent = filterLabel() + ' · ' + fleetRows().length + '대 표시 / 전체 ' + S.calc.rows.length + '대';
  }
  function summaryHTML() {
    var s = S.calc.sum, rows = S.calc.rows, master = isMaster();
    var dueN = rows.filter(isDueSoon).length;
    var items = [
      '<div class="sumitem"><div class="sum-k">미수금 <span class="n">' + s.managedCount + '대</span></div><div class="sum-v ' + (s.unpaidTotal > 0 ? 'red' : '') + '">' + wonW(s.unpaidTotal) + '</div></div>',
      '<div class="sumitem"><div class="sum-k">정상 대여 <span class="n">전체 ' + s.total + '대</span></div><div class="sum-v green">' + s.normalCount + '대</div></div>',
      '<div class="sumitem"><div class="sum-k">만기 D-30 <span class="n">계약·보험·검사</span></div><div class="sum-v ' + (dueN ? 'red' : '') + '">' + dueN + '대</div></div>',
      master
        ? '<div class="sumitem"><div class="sum-k">누적 수납 <span class="n">계약 시작 기준</span></div><div class="sum-v">' + wonW(s.contractRevenueTotal) + '</div><div class="sum-sub">원장 확인 입금 ' + wonW(s.ledgerRevenueTotal) + '</div></div>'
        : '<div class="sumitem"><div class="sum-k">일요금 미입력</div><div class="sum-v ' + (s.noRateCount ? 'red' : '') + '">' + s.noRateCount + '대</div></div>'
    ];
    return '<div class="sumline" id="sumline">' + items.join('') + '</div>';
  }
  function viewFleet() {
    var s = S.calc.sum, rows = fleetRows();
    var dueN = S.calc.rows.filter(isDueSoon).length;
    var counts = { all: S.calc.rows.length, normal: s.normalCount, unpaid: s.managedCount, due: dueN, idle: s.idleCount };
    var chipDefs = [['all', '전체'], ['normal', '정상 대여'], ['unpaid', '미수 관리'], ['due', '만기 D-30'], ['idle', '공차·정비']];
    var chips = chipDefs.map(function (c) {
      return '<button class="fchip ' + (S.fleetFilter === c[0] ? 'on' : '') + '" data-act="fleet-filter" data-id="' + c[0] + '">' + c[1] + ' <span class="n">' + counts[c[0]] + '</span></button>';
    }).join('');
    var sortOpt = function (v, l) { return '<option value="' + v + '"' + (S.fleetSort === v ? ' selected' : '') + '>' + l + '</option>'; };
    var actions = (isMaster() ? '<button class="btn primary sm" data-act="add-vehicle">+ 차량 등록</button><button class="btn sm" data-act="open-import">CSV·엑셀 업로드</button>' : '') +
      '<button class="btn sm" data-act="open-notices">미수 안내 일괄</button>';
    return summaryHTML() +
      '<section class="board">' +
      '<div class="toolbar"><div class="tbar-row">' +
      '<input class="inp search" id="fleetSearch" data-act="fleet-search" placeholder="차량번호 · 임차인 · 연락처 · 메모 검색" value="' + esc(S.fleetQuery) + '" autocomplete="off">' +
      '<div class="fchips">' + chips + '</div>' +
      '<div class="tbar-right">' +
      '<select class="sortsel" id="fleetSort" data-act="fleet-sort" title="정렬">' + sortOpt('default', '기본 순') + sortOpt('unpaid', '미수금 많은 순') + sortOpt('due', '만기 임박 순') + sortOpt('plate', '차량번호 순') + '</select>' +
      actions + '</div></div></div>' +
      '<div class="table-x"><table class="ftable" id="fleetTable"><thead><tr>' +
      '<th>차량번호</th><th class="hide-m">차종·연식</th><th>임차인</th><th>상태</th><th class="num">일요금</th><th class="num">미수금</th><th>계약만기</th><th class="hide-m">보험만기</th><th>최근 메모</th>' +
      '</tr></thead><tbody id="fleetList">' + fleetListHTML() + '</tbody></table></div>' +
      '<div class="tfoot"><span id="fleetCount">' + esc(filterLabel()) + ' · ' + rows.length + '대 표시 / 전체 ' + S.calc.rows.length + '대</span><span>' + esc(S.today) + ' 기준 · 자동 동기화</span></div>' +
      '</section>';
  }

  /* ============================================================
     2) 우측 통합 상세 패널 (계약 · 입금 · 범칙금/과태료 · 보험 · 메모)
     ============================================================ */
  function kvI(k, valHtml) { return '<div class="kv-i"><span>' + k + '</span><b>' + (valHtml === '' || valHtml === null || valHtml === undefined ? '<span class="muted">-</span>' : valHtml) + '</b></div>'; }
  function contractPeriodTxt(r) {
    var v = r.v;
    if (!v.startDate) return '시작일 미입력';
    return dv(v.startDate) + ' ~ ' + (r.contractEnd ? dv(r.contractEnd) : '-');
  }

  function buildVehicleLedger(r) {
    var v = r.v, F = Number(v.dailyRate) || 0;
    var list = [], seq = 0;
    if (r.carryOver > 0) list.push({ date: r.anchor ? DT.addDays(r.anchor, -1) : (v.settleDate || S.today), kind: '이월', debit: true, ord: -1, seq: seq++, amount: r.carryOver, memo: '이월 잔액' });
    if (r.anchor && F > 0 && !r.exempt) {
      var cap = S.today;
      if (v.planType === '리스' && r.Q && S.today > r.Q) cap = r.Q;
      var days = DT.diff(r.anchor, cap) + 1;
      for (var k = 0; k * 7 < days; k++) {
        var s0 = DT.addDays(r.anchor, k * 7);
        var n = Math.min(days - k * 7, 7);
        var s1 = DT.addDays(s0, n - 1);
        list.push({ date: s1, kind: '주간차감', debit: true, ord: 0, seq: seq++, amount: n * F, memo: DT.fmtShort(s0) + '~' + DT.fmtShort(s1) + ' · ' + n + '일 × ' + won(F) + '원' });
      }
    }
    (r.rows || []).forEach(function (l) {
      var counted = MMCalc.isCountedPay(l);
      var beforeSettle = !!(r.settleDate && r.anchor && (l.date || '') < r.anchor);
      list.push({
        date: l.date, kind: '입금', debit: false, ord: 1, seq: seq++, amount: Number(l.amount) || 0,
        counted: counted && !beforeSettle,
        memo: (l.kind || '구분 미지정') + (l.memo ? ' · ' + l.memo : '') + (l.payer ? ' · ' + l.payer : '') + (!counted ? ' · 미수 계산 제외' : (beforeSettle ? ' · 이전 기준일' : ''))
      });
    });
    (S.data.fines || []).filter(function (f) { return f.vehicleId === v.id; }).forEach(function (f) {
      list.push({ date: (f.violationAt || f.createdAt || '').slice(0, 10), kind: '과태료', debit: true, ord: 2, seq: seq++, amount: Number(f.amount) || 0, memo: (f.description || '과태료') + ' · ' + (f.status === '납부완료' ? '납부완료' : (f.deductDeposit ? '보증금 차감' : '미납')) + (f.location ? ' · ' + f.location : '') });
    });
    list.sort(function (a, b) { if (a.date !== b.date) return (a.date || '') < (b.date || '') ? -1 : 1; if (a.ord !== b.ord) return a.ord - b.ord; return a.seq - b.seq; });
    var bal = 0;
    list.forEach(function (x) {
      if (x.debit) bal += x.amount;
      else if (x.counted !== false) bal -= x.amount;
      x.balance = bal;
    });
    return list;
  }

  function statusSectionHTML(r) {
    var st = statusInfo(r), op = opStatusInfo(r.v);
    return '<section class="psec">' +
      '<div class="dc-status ' + st.cls + '"><span class="st ' + st.cls + '"><i></i>' + esc(st.label) + '</span>' + (op.v !== '운행중' ? '<span class="tag">' + esc(op.label) + '</span>' : '') + '</div>' +
      (st.sub ? '<div class="dc-sub">' + esc(st.sub) + '</div>' : '') +
      '<div class="kv-grid">' +
      kvI('계약기간', esc(contractPeriodTxt(r))) +
      kvI('일요금', Number(r.v.dailyRate) ? wonW(r.v.dailyRate) : '<span class="muted">미입력</span>') +
      kvI('미수금', (r.statusKey === 'danger' && r.unpaidShown > 0) ? '<span class="red">' + wonW(r.unpaidShown) + '</span>' : '—') +
      kvI('다음 입금일', r.normalUntil ? dv(r.normalUntil) + ' ' + ddayTxt(DT.diff(S.today, r.normalUntil)) : '-') +
      kvI('계약 만기', r.contractEnd ? dv(r.contractEnd) + ' ' + ddayTxt(r.endDday) : '미정') +
      kvI('보험 만기', (r.v.insurance || {}).expireDate ? dv(r.v.insurance.expireDate) + ' ' + ddayTxt(r.insDday) : '<span class="muted">미입력</span>') +
      '</div></section>';
  }

  function notesHTML(r) {
    var v = r.v;
    var legacy = (v.memo && String(v.memo).trim() && !String(v.notes || '').trim()) ? '<span class="hint">이전 메모: ' + esc(v.memo) + '</span>' : '';
    return '<section class="psec memo"><form id="fNotes" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<div class="psec-h"><h3>차량 메모</h3><span class="cnt">특이사항 · 여러 줄 입력</span><span class="sp"><button class="btn primary sm" type="submit">저장</button></span></div>' +
      '<textarea class="inp" name="notes" id="notes_' + v.id + '" placeholder="예: 탑박스 흠집 있음 · 오일 교환 시기 · 주차 위치 · 고객 요청사항">' + esc(v.notes || '') + '</textarea>' +
      '<div class="memo-foot"><span class="hint">저장하면 목록의 최근 메모에 한 줄로 표시되고 모든 기기에 실시간 반영됩니다.</span>' + legacy + '</div>' +
      '</form></section>';
  }

  function finesPanelHTML(r) {
    var v = r.v, master = isMaster();
    var fines = (S.data.fines || []).filter(function (x) { return x.vehicleId === v.id; }).sort(function (a, b) { return String(a.violationAt || a.createdAt || '') < String(b.violationAt || b.createdAt || '') ? 1 : -1; });
    var list = fines.length ? fines.map(function (f) {
      return '<div class="fine-row" data-fid="' + esc(f.id) + '"><div class="fine-main"><b>' + esc(String(f.violationAt || f.createdAt || '').slice(0, 10)) + '</b> · ' + esc(f.description || '위반') + ' · <span class="amt">' + wonW(f.amount) + '</span> ' + fineStatusTag(f) +
        ((f.dueDate || f.location || f.memo) ? '<div class="fine-sub">' + [f.dueDate ? '납부기한 ' + esc(f.dueDate) : '', f.location ? esc(f.location) : '', f.memo ? esc(f.memo) : ''].filter(Boolean).join(' · ') + '</div>' : '') + '</div>' +
        '<div class="fine-btns">' + ((f.photoFileIds && f.photoFileIds.length) ? '<button class="btn sm" data-act="fine-photo" data-id="' + esc(f.id) + '">원본</button>' : '') +
        (master ? '<button class="btn sm" data-act="fine-toggle" data-id="' + esc(f.id) + '">' + (f.status === '납부완료' ? '납부 취소' : '납부완료') + '</button><button class="btn sm" data-act="fine-edit" data-id="' + esc(f.id) + '">수정</button><button class="btn sm danger" data-act="del-fine" data-id="' + esc(f.id) + '">삭제</button>' : '') +
        '</div></div>';
    }).join('') : '<div class="hint">등록된 범칙금·과태료가 없습니다. 위 한 줄 입력으로 바로 추가하거나 고지서 사진 OCR을 쓰세요.</div>';
    return '<section class="psec" id="psecFines"><div class="psec-h"><h3>범칙금 · 과태료</h3><span class="cnt">' + fines.length + '건</span><span class="sp"><label class="btn sm">고지서 사진 OCR<input type="file" id="fineOcrPanel" data-act="fine-ocr-panel" data-id="' + v.id + '" accept="image/*" multiple style="display:none"></label></span></div>' +
      '<form id="fFineQuick" class="fine-quick" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<input class="inp sm" type="date" name="date" value="' + esc(S.today) + '" aria-label="위반일">' +
      '<input class="inp sm grow" name="desc" placeholder="내용 (예: 신호위반)" required maxlength="60">' +
      '<input class="inp sm amt" type="number" name="amount" min="0" step="100" placeholder="금액" required>' +
      '<button class="btn sm primary" type="submit">+ 추가</button></form>' +
      '<div class="fine-list">' + list + '</div></section>';
  }

  function ledgerPanelHTML(r) {
    var all = buildVehicleLedger(r), rows = all.slice().reverse();
    var totalIn = all.reduce(function (a, x) { return a + (x.kind === '입금' ? x.amount : 0); }, 0);
    var totalCharge = all.reduce(function (a, x) { return a + (x.debit ? x.amount : 0); }, 0);
    var lastBal = all.length ? all[all.length - 1].balance : 0;
    var body = rows.map(function (x) {
      var kcls = x.kind === '입금' ? 'in' : (x.kind === '과태료' ? 'fine' : (x.kind === '이월' ? 'carry' : 'charge'));
      var amtTxt = (x.debit ? '−' : '+') + won(x.amount) + '원';
      var balTxt = x.balance > 0 ? wonW(x.balance) : (x.balance < 0 ? '선납 ' + wonW(-x.balance) : '0원');
      var balCls = x.balance > 0 ? 'red' : (x.balance < 0 ? 'green' : 'muted');
      return '<div class="lg-row ' + kcls + (x.counted === false ? ' dim' : '') + '">' +
        '<div class="lg-date">' + dvShort(x.date) + '</div>' +
        '<div><span class="lg-kind ' + kcls + '">' + esc(x.kind) + '</span></div>' +
        '<div class="lg-amt ' + (x.debit ? 'minus' : 'plus') + '">' + amtTxt + '</div>' +
        '<div class="lg-bal ' + balCls + '">' + balTxt + '</div>' +
        '<div class="lg-memo" title="' + esc(x.memo || '') + '">' + esc(x.memo || '') + '</div></div>';
    }).join('');
    return '<section class="psec"><div class="psec-h"><h3>입금 · 차감 내역</h3><span class="cnt">' + all.length + '건</span></div>' +
      '<div class="ledger-sum"><span>입금 <b class="green">' + wonW(totalIn) + '</b></span><span>차감 <b>' + wonW(totalCharge) + '</b></span><span>현재 잔액 <b class="' + (lastBal > 0 ? 'red' : '') + '">' + (lastBal > 0 ? wonW(lastBal) : '0원') + '</b></span></div>' +
      '<div class="scroll-box">' + (body || '<div class="hint" style="padding:8px">표시할 내역이 없습니다.</div>') + '</div></section>';
  }

  function payPlanHTML(r) {
    var v = r.v, cur = v.payType || '';
    var o = function (val, label) { return '<option value="' + val + '"' + (cur === val ? ' selected' : '') + '>' + label + '</option>'; };
    return '<details class="det" data-dk="pay_' + v.id + '"><summary>납부 방식 · 입금 기준일 <span class="hint">선불 월납 / 입금기간</span></summary><div class="det-body">' +
      '<form id="fPayPlan" class="row" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<div class="field grow"><label>납부 방식</label><select class="inp sm" name="payType">' +
      o('', '후불 주납 (기본 · 입금기간 7일)') + o('후불주납', '후불 주납 (입금기간 7일)') + o('후불일납', '후불 일납 (입금기간 1일)') + o('선불월납', '선불 월납 (선불 만기일까지 정상 대여)') +
      '</select></div>' +
      '<div class="field"><label>다음 입금일 · 선불 만기일</label><input class="inp sm" type="date" name="payDueDate" id="payDueDate_' + v.id + '" value="' + esc(v.payDueDate || '') + '"></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn primary sm" type="submit">저장</button></div></form>' +
      '<div class="row mt8"><button class="btn sm" type="button" data-act="paydue-quick" data-id="' + v.id + '|7">오늘 +1주</button><button class="btn sm" type="button" data-act="paydue-quick" data-id="' + v.id + '|30">오늘 +1개월</button><button class="btn sm ghost" type="button" data-act="paydue-auto" data-id="' + v.id + '">원장 자동으로</button></div>' +
      '<div class="hint mt8">‘다음 입금일 · 선불 만기일’은 이 날짜까지 입금 완료로 보는 기준일입니다. 선불 월납은 만기일까지 정상 대여 → 다음날부터 미수 관리. 후불 주납은 커버 종료 다음날부터 ' + r.cycleDays + '일간 입금기간(정상 대여)입니다.</div></div></details>';
  }

  function contractPanelHTML(r) {
    var v = r.v, master = isMaster();
    var contractPhoto = (v.photos || []).filter(function (p) { return p.cat === '계약서'; })[0] || null;
    var cur = v.status || '운행중';
    var opList = OP_STATUS.slice(); if (!opList.some(function (o) { return o.v === cur; })) opList.push({ v: cur, label: cur, cls: 'muted' });
    var opOpts = opList.map(function (o) { return '<option value="' + esc(o.v) + '"' + (o.v === cur ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('');
    var btns = '<span class="sp">' +
      '<a class="btn sm" href="contract.html?vid=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener">A4 계약서</a>' +
      (contractPhoto ? '<button class="btn sm" data-act="view-contract-photo" data-id="' + v.id + '">계약서 원본</button>' : '') +
      (master ? '<button class="btn sm" data-act="sms" data-id="' + v.id + '" data-tpl="due">문자</button><button class="btn sm" data-act="edit-vehicle" data-id="' + v.id + '">수정</button>' : '') +
      '</span>';
    return '<section class="psec"><div class="psec-h"><h3>계약 정보</h3>' + btns + '</div>' +
      '<div class="kv-grid">' +
      kvI('계약기간', esc(contractPeriodTxt(r))) +
      kvI('계약 방식', esc(v.planType || '-')) +
      kvI('일요금', Number(v.dailyRate) ? wonW(v.dailyRate) : '<span class="muted">미입력</span>') +
      kvI('납부 방식', esc(payTypeLabel(r)) + (v.payDueDate ? ' <span class="hint">직접 지정</span>' : '')) +
      kvI('입금 커버일', r.coveredEnd ? dv(r.coveredEnd) + (r.manualCover ? ' (지정)' : ' (자동)') : '-') +
      kvI('정상 대여 기준일', r.normalUntil ? dv(r.normalUntil) + ' ' + ddayTxt(DT.diff(S.today, r.normalUntil)) : '-') +
      kvI('최근 입금', r.N ? dv(r.N) + ' <span class="hint">' + agoTxt(r.daysSinceLast) + '</span>' : '<span class="muted">없음</span>') +
      kvI('계약 만기', r.contractEnd ? dv(r.contractEnd) + ' ' + ddayTxt(r.endDday) : '미정') +
      kvI('보증금(예치금)', v.depositAmount ? wonW(v.depositAmount) : '-') +
      (v.settleDate ? kvI('기준 정산일', dv(v.settleDate)) : '') +
      '</div>' +
      '<form id="fOpStatus" class="row mt12" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<label class="hint" for="opStatusSel">운영 상태</label><select class="inp sm" id="opStatusSel" name="status" style="max-width:170px">' + opOpts + '</select>' +
      '<button class="btn sm" type="submit">운영 상태 저장</button><span class="hint">대여중이 아니면 미수 관리에서 제외됩니다.</span></form>' +
      (master ? payPlanHTML(r) : '') +
      '</section>';
  }

  function insuranceSectionHTML(r) {
    var v = r.v, ins = v.insurance || {};
    var expTxt = ins.expireDate ? dv(ins.expireDate) + ' ' + ddayTxt(r.insDday) : '미입력';
    var inspTxt = r.inspDue ? dv(r.inspDue) + ' ' + ddayTxt(r.inspDday) : '미입력';
    var insBtn = r.insMissing
      ? '<button class="btn primary sm" data-act="edit-insurance" data-id="' + v.id + '">보험 입력</button>'
      : '<button class="btn sm" data-act="edit-insurance" data-id="' + v.id + '">수정</button>';
    return '<section class="psec"><div class="psec-h"><h3>보험 · 검사</h3>' + (r.insMissing ? '<span class="tag danger ins-misstag">미입력</span>' : '') + '<span class="sp">' + insBtn + '</span></div>' +
      (r.insMissing ? '<div class="hint mb8">보험 정보가 아직 없습니다 — [보험 입력]을 눌러 보험사 · 가입기간 · 보험료 · 만기일을 바로 채울 수 있습니다.</div>' : '') +
      '<div class="kv-grid">' +
      kvI('보험사', ins.company ? esc(ins.company) : '<span class="muted">-</span>') +
      kvI('상품·담보', ins.type ? esc(ins.type) : '<span class="muted">-</span>') +
      kvI('보험료', ins.premium ? wonW(ins.premium) : '<span class="muted">-</span>') +
      kvI('가입 기간', (ins.startDate || ins.expireDate) ? dv(ins.startDate) + ' ~ ' + dv(ins.expireDate) : '<span class="muted">-</span>') +
      kvI('보험 만기', r.insMissing ? '<span class="muted">미입력</span>' : '<span class="' + (r.insDday <= dueHorizon() ? 'red' : '') + '">' + expTxt + '</span>') +
      kvI('환경검사 만기', r.inspMissing ? '<span class="muted">미입력</span>' : '<span class="' + (r.inspDday <= 30 ? 'red' : '') + '">' + inspTxt + '</span>') +
      kvI('사용신고필증', v.regCertNo ? esc(v.regCertNo) : '<span class="muted">-</span>') +
      kvI('보험 메모', ins.memo ? esc(ins.memo) : '<span class="muted">-</span>') +
      '</div></section>';
  }

  function profitSectionHTML(r) {
    var mcls = r.netProfit >= 0 ? 'green' : 'red';
    var ct = r.contractTotal === null ? '<span class="muted">요금 미입력</span>' : wonW(r.contractTotal);
    var note = '';
    if (r.basisMode === 'noRate') note = '일요금을 입력하면 계약 시작일 기준 누적 수납이 자동 계산됩니다.';
    else if (r.basisMode === 'noStart') note = '계약시작일이 없어 원장 확인 입금만 표시합니다.';
    else if (r.basisEnd) note = '계약 ' + dv(r.v.startDate) + ' ~ 기준일 ' + dv(r.basisEnd) + ' (' + r.basisDays + '일 × ' + wonW(r.v.dailyRate) + ')' + ((r.basisMode === 'untilCovered' || r.basisMode === 'untilUnpaid') ? ' · 미수 ' + wonW(r.unpaidShown) + ' 제외' : '') + ' 정상 납부 가정';
    return '<section class="psec"><div class="psec-h"><h3>수익 · 정산</h3><span class="cnt">계약 시작일 기준</span></div>' +
      '<div class="mini-grid">' +
      '<div><span>누적 수납 (계약 기준)</span><b>' + ct + '</b></div>' +
      '<div><span>원장 확인 입금</span><b>' + wonW(r.receivedTotal) + '</b></div>' +
      '<div><span>보험료 (실결제)</span><b>' + wonW(r.insPremium) + '</b></div>' +
      '<div><span>정비·수리</span><b>' + wonW(r.maintCost) + '</b></div>' +
      '<div><span>매입·할부</span><b>' + wonW(r.purchaseCost) + '</b></div>' +
      '<div><span>누적 순수익</span><b class="' + mcls + '">' + wonW(r.netProfit) + '</b></div>' +
      '<div><span>마진율</span><b class="' + mcls + '">' + (r.margin === null ? '-' : r.margin + '%') + '</b></div>' +
      '</div>' + (note ? '<div class="hint mt8">' + esc(note) + '</div>' : '') + '<div class="hint mt8">순수익 = 누적 수납(계약 기준) − (보험료 + 정비·수리 + 매입·할부) · 기대 약정 ' + wonW(r.expected) + ' · 수납률(계약 기준) ' + (r.collectRate === null ? '-' : r.collectRate + '%') + '</div></section>';
  }

  function settleBasisHTML(r) {
    var v = r.v;
    return '<details class="det" data-dk="basis_' + v.id + '"><summary>정산 기준 설정 <span class="hint">기준 정산일 · 이월 잔액</span></summary><div class="det-body">' +
      '<form id="fSettleBasis" class="row" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<div class="field"><label>기준 정산일 (이 날짜까지 정산 완료)</label><input class="inp sm" type="date" name="settleDate" value="' + esc(v.settleDate || '') + '"></div>' +
      '<div class="field"><label>이월 잔액(원)</label><input class="inp sm" type="number" step="100" name="carryOver" value="' + esc(v.carryOver || 0) + '"></div>' +
      '<button class="btn primary sm" type="submit">저장</button>' +
      '<button class="btn sm" type="button" data-act="basis-today" data-id="' + v.id + '">오늘까지 정산 처리</button>' +
      '<button class="btn sm ghost" type="button" data-act="basis-auto" data-id="' + v.id + '">자동(첫 입금일)으로</button></form>' +
      '<div class="hint mt8">비워두면 원장 첫 입금일(' + dv(r.firstPay) + ')부터 자동 계산합니다. 기준 정산일을 넣으면 그 다음날부터 새로 커버리지를 셉니다.</div></div></details>';
  }

  function expensesHTML(r) {
    var v = r.v;
    var expenses = (S.data.expenses || []).filter(function (x) { return x.vehicleId === v.id; }).sort(function (a, b) { return String(a.date || '') < String(b.date || '') ? 1 : -1; });
    var sum = expenses.reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0);
    return '<details class="det" data-dk="ex_' + v.id + '"><summary>정비 · 수리 이력 <span class="hint">' + expenses.length + '건 · ' + won(sum) + '원</span></summary><div class="det-body">' +
      '<form id="fExpense" class="row" autocomplete="off">' +
      '<div class="field"><label>날짜</label><input class="inp sm" type="date" name="date" value="' + esc(S.today) + '" required></div>' +
      '<div class="field"><label>구분</label><select class="inp sm" name="type"><option>정비</option><option>수리</option><option>소모품</option><option>타이어</option><option>기타</option></select></div>' +
      '<div class="field grow"><label>내용</label><input class="inp sm" name="description" placeholder="예: 엔진오일 교환" required></div>' +
      '<div class="field"><label>금액(원)</label><input class="inp sm" type="number" name="amount" min="0" step="100" placeholder="0"></div>' +
      '<div class="field"><label>메모</label><input class="inp sm" name="memo"></div>' +
      '<button class="btn primary sm" type="submit">추가</button><input type="hidden" name="vehicleId" value="' + v.id + '"></form>' +
      '<div class="table-wrap mt8"><table class="t"><thead><tr><th>날짜</th><th>구분</th><th>내용</th><th class="num">금액</th><th>메모</th><th></th></tr></thead><tbody>' +
      (expenses.map(function (x) {
        return '<tr><td>' + dv(x.date) + '</td><td>' + esc(x.type) + '</td><td class="wrap">' + esc(x.description) + '</td><td class="num">' + won(x.amount) + '</td><td>' + esc(x.memo || '') + '</td><td><button class="btn sm danger" data-act="del-expense" data-id="' + x.id + '">삭제</button></td></tr>';
      }).join('') || '<tr><td colspan="6" class="empty">정비·수리 이력이 없습니다.</td></tr>') + '</tbody></table></div></div></details>';
  }

  function settleCalcSectionHTML(r) {
    return '<details class="det" data-dk="sc_' + r.v.id + '"><summary>반납 보증금 정산 계산기</summary><div class="det-body">' + settleCalcHTML(r.v.id) + '</div></details>';
  }

  function historyHTML(r) {
    var v = r.v;
    var contracts = (v.contracts || []).map(function (c) {
      var days = c.start ? (((c.end ? DT.diff(c.start, c.end) : DT.diff(c.start, S.today))) + 1) : null;
      return '<tr><td>' + esc(c.customer) + '</td><td>' + esc(c.phone || '') + '</td><td>' + dv(c.start) + ' ~ ' + (c.end ? dv(c.end) : tag('현재', 'ok')) + '</td><td class="num">' + (days !== null ? days + '일' : '-') + '</td></tr>';
    }).join('');
    return '<details class="det" data-dk="ct_' + v.id + '"><summary>계약 이력 <span class="hint">' + (v.contracts || []).length + '건</span></summary><div class="det-body">' +
      '<div class="table-wrap"><table class="t"><thead><tr><th>임차인</th><th>연락처</th><th>계약기간</th><th class="num">기간</th></tr></thead><tbody>' +
      (contracts || '<tr><td colspan="4" class="empty">계약 이력이 없습니다.</td></tr>') + '</tbody></table></div></div></details>';
  }

  function photosSectionHTML(r) {
    var v = r.v, master = isMaster();
    var mi = (v.mileageIn === null || v.mileageIn === undefined) ? '' : v.mileageIn;
    var mo = (v.mileageOut === null || v.mileageOut === undefined) ? '' : v.mileageOut;
    var diffTxt = (mi !== '' && mo !== '') ? ('주행거리 차이 ' + won((Number(mo) || 0) - (Number(mi) || 0)) + ' km') : '';
    var photos = v.photos || [];
    var inN = photos.filter(function (p) { return p.cat === '인수사진'; }).length;
    var outN = photos.filter(function (p) { return p.cat === '반납사진'; }).length;
    return '<details class="det" data-dk="ph_' + v.id + '"><summary>사진 · 인수반납 주행거리 <span class="hint">사진 ' + photos.length + '장 · 인수 ' + inN + ' · 반납 ' + outN + '</span></summary><div class="det-body">' +
      '<form id="fMileage" class="row" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<div class="field"><label>인수 주행거리(km)</label><input class="inp sm" type="number" name="mileageIn" min="0" step="1" value="' + esc(mi) + '" placeholder="예: 12500"></div>' +
      '<div class="field"><label>반납 주행거리(km)</label><input class="inp sm" type="number" name="mileageOut" min="0" step="1" value="' + esc(mo) + '" placeholder="예: 24350"></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn primary sm" type="submit">주행거리 저장</button></div></form>' +
      (diffTxt ? '<div class="hint mt8">' + esc(diffTxt) + '</div>' : '') +
      '<div class="row mt8"><select class="inp sm" id="handoverCat" style="max-width:150px"><option value="인수사진">인수사진</option><option value="반납사진">반납사진</option><option value="계약서">계약서</option><option value="서류">서류</option><option value="면허증">면허증</option><option value="기타">기타</option></select>' +
      '<label class="btn sm" style="cursor:pointer">사진 추가<input type="file" id="handoverInput" data-act="photo-upload" data-id="' + v.id + '" data-cat-sel="handoverCat" accept="image/*" multiple style="display:none"></label><span class="hint" id="photoStatus"></span></div>' +
      '<div class="photo-grid mt8">' + photos.map(function (p) {
        return '<div class="photo-item"><img class="thumb" data-photo="' + esc(p.fileId) + '" data-act="view-photo" data-id="' + esc(p.fileId) + '" alt="' + esc(p.cat) + '">' +
          (master ? '<button data-act="del-photo" data-id="' + v.id + '|' + esc(p.id) + '" title="삭제">×</button>' : '') +
          '<div class="hint" style="text-align:center">' + esc(p.cat) + '</div></div>';
      }).join('') + (photos.length ? '' : '<div class="hint">사진이 없습니다.</div>') + '</div></div></details>';
  }

  function infoHTML(r) {
    var v = r.v;
    return '<details class="det" data-dk="info_' + v.id + '"><summary>고객 · 차량 정보</summary><div class="det-body"><div class="kv-grid">' +
      kvI('연락처', v.phone ? esc(v.phone) : '<span class="muted">-</span>') +
      kvI('운전면허번호', v.licenseNo ? esc(v.licenseNo) : '<span class="muted">-</span>') +
      kvI('비상연락처', v.emergency ? esc(v.emergency) : '<span class="muted">-</span>') +
      kvI('생년월일', v.birth ? esc(v.birth) : '<span class="muted">-</span>') +
      kvI('주소지', v.address ? esc(v.address) : '<span class="muted">-</span>') +
      kvI('차종·연식', esc(modelTxt(v))) +
      kvI('배기량', v.cc ? esc(v.cc) + 'cc' : '<span class="muted">-</span>') +
      kvI('차대번호(VIN)', v.vin ? esc(v.vin) : '<span class="muted">-</span>') +
      kvI('계약시작일', v.startDate ? dv(v.startDate) : '<span class="muted">미입력</span>') +
      kvI('입금예외', v.payExempt ? esc(v.payExempt) : '<span class="muted">-</span>') +
      kvI('정기(환경)검사', v.inspectionDue ? dv(v.inspectionDue) : '<span class="muted">-</span>') +
      kvI('사용신고필증', v.regCertNo ? esc(v.regCertNo) : '<span class="muted">-</span>') +
      kvI('보증금(예치금)', v.depositAmount ? wonW(v.depositAmount) : '<span class="muted">-</span>') +
      kvI('주행거리', (v.mileageIn || v.mileageOut) ? (won(v.mileageIn || 0) + ' km 인수' + (v.mileageOut ? ' · ' + won(v.mileageOut) + ' km 반납' : '')) : '<span class="muted">-</span>') +
      kvI('이전 메모', v.memo ? esc(v.memo) : '<span class="muted">-</span>') +
      '</div></div></details>';
  }

  function detailHTML(r) {
    var v = r.v, master = isMaster();
    var html = '<div class="dr-head"><div><div class="dr-plate">' + esc(v.vehicleNo) + '<span class="plan">' + esc(v.planType || '-') + '</span></div>' +
      '<div class="dr-cust">' + esc(v.customer || '미입력') + (v.phone ? ' · ' + esc(v.phone) : '') + '</div></div>' +
      '<button class="x" data-act="drawer-close" aria-label="닫기">✕</button></div>' +
      '<div class="drawer-body">' +
      statusSectionHTML(r) +
      notesHTML(r) +
      finesPanelHTML(r) +
      ledgerPanelHTML(r) +
      contractPanelHTML(r) +
      insuranceSectionHTML(r) +
      (master ? profitSectionHTML(r) : '') +
      historyHTML(r) +
      photosSectionHTML(r) +
      infoHTML(r) +
      (master ? settleBasisHTML(r) + expensesHTML(r) + settleCalcSectionHTML(r) +
        '<div class="psec"><button class="btn danger sm" data-act="vehicle-delete" data-id="' + v.id + '">이 차량 삭제</button></div>' : '') +
      '</div>';
    return '<div class="overlay drawer-ov" data-act="drawer-close"><aside class="drawer" role="dialog" aria-modal="true">' + html + '</aside></div>';
  }

  function renderDetail() {
    var root = $('drawer-root'); if (!root) return;
    var r = S.detailId && S.calc ? S.calc.byId[S.detailId] : null;
    if (!r) {
      if (root.innerHTML) root.innerHTML = '';
      document.body.classList.remove('drawer-open');
      if (S.detailId) S.detailId = null;
      return;
    }
    var prevBody = root.querySelector('.drawer-body');
    var st = prevBody ? prevBody.scrollTop : 0;
    var act = document.activeElement, fid = act && act.id ? act.id : null;
    root.innerHTML = detailHTML(r);
    document.body.classList.add('drawer-open');
    restoreDetails(root);
    var nb = root.querySelector('.drawer-body');
    if (nb && st) nb.scrollTop = st;
    if (fid) { var el = $(fid); if (el) { try { el.focus(); } catch (e) { } } }
  }
  function closeDetail() { S.detailId = null; render(); }

  /* ---- 반납 정산 계산기 (마스터 전용) ---- */
  function settleCalcHTML(vid) {
    var opt = '<option value="">차량 선택…</option>' + S.calc.rows.map(function (x) {
      return '<option value="' + x.v.id + '" ' + (x.v.id === vid ? 'selected' : '') + '>' + esc(x.v.vehicleNo + ' · ' + (x.v.customer || '')) + '</option>';
    }).join('');
    var pre = vid ? prefillsSettle(vid) : { dep: 0, unpaid: 0, repair: 0, fine: 0 };
    var p = 'detail';
    return '<div id="settle_' + p + '" class="mt8">' +
      '<div class="field"><label>차량</label><select class="inp sm" id="settleVeh_' + p + '" data-act="settle-select" data-id="' + p + '">' + opt + '</select></div>' +
      '<div class="form-grid mt8">' +
      '<div class="field"><label>보증금(예치금 실수령액)</label><input class="inp sm" type="number" id="settleDep_' + p + '" value="' + pre.dep + '" step="100"></div>' +
      '<div class="field"><label>미수금액</label><input class="inp sm" type="number" id="settleUnpaid_' + p + '" value="' + pre.unpaid + '" step="100"></div>' +
      '<div class="field"><label>수리비</label><input class="inp sm" type="number" id="settleRepair_' + p + '" value="' + pre.repair + '" step="100"></div>' +
      '<div class="field"><label>과태료</label><input class="inp sm" type="number" id="settleFine_' + p + '" value="' + pre.fine + '" step="100"></div>' +
      '<div class="field"><label>기타 차감</label><input class="inp sm" type="number" id="settleEtc_' + p + '" value="0" step="100"></div>' +
      '</div>' +
      '<div class="row mt12"><button class="btn primary sm" type="button" data-act="settle-run" data-id="' + p + '">계산하기</button>' +
      '<button class="btn sm" type="button" data-act="settle-save" data-id="' + p + '">정산 기록 저장</button>' +
      '<span class="hint">보증금 − (미수금 + 수리비 + 과태료 + 기타)</span></div>' +
      '<div id="settleOut_' + p + '" class="mt12"></div></div>';
  }
  function prefillsSettle(vid) {
    var r = S.calc.byId[vid]; if (!r) return { dep: 0, unpaid: 0, repair: 0, fine: 0 };
    var repair = (S.data.expenses || []).filter(function (x) { return x.vehicleId === vid && !x.settled; }).reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0);
    var fine = (S.data.fines || []).filter(function (f) { return f.vehicleId === vid && f.status !== '납부완료'; }).reduce(function (a, f) { return a + (Number(f.amount) || 0); }, 0);
    var depAmt = Number(r.v.depositAmount) || 0;
    return { dep: depAmt > 0 ? depAmt : r.L, unpaid: (r.statusKey === 'danger' ? (r.unpaidShown || 0) : 0), repair: repair, fine: fine };
  }
  function settleRun(p) {
    var vid = $('settleVeh_' + p).value;
    var dep = +$('settleDep_' + p).value || 0, unpaid = +$('settleUnpaid_' + p).value || 0, repair = +$('settleRepair_' + p).value || 0, fine = +$('settleFine_' + p).value || 0, etc = +$('settleEtc_' + p).value || 0;
    var deduct = unpaid + repair + fine + etc;
    var result = dep - deduct;
    var r = vid ? S.calc.byId[vid] : null;
    var out = '<div class="mini-grid">' +
      '<div><span>보증금</span><b>' + wonW(dep) + '</b></div>' +
      '<div><span>공제 합계</span><b class="red">' + wonW(deduct) + '</b></div>' +
      '<div><span>' + (result >= 0 ? '환급(돌려줄 금액)' : '추가 청구(부족)') + '</span><b class="' + (result >= 0 ? 'green' : 'red') + '">' + wonW(Math.abs(result)) + '</b></div>' +
      '</div>';
    if (r) {
      out += '<div class="hint mt8">' + esc(r.v.vehicleNo + ' · ' + r.v.customer) + ' · 미수 ' + won(unpaid) + ' + 수리비 ' + won(repair) + ' + 과태료 ' + won(fine) + ' + 기타 ' + won(etc) + '</div>';
      out += '<div class="hidden" id="settleVid_' + p + '">' + esc(JSON.stringify({ vid: vid, dep: dep, unpaid: unpaid, repair: repair, fine: fine, etc: etc, deduct: deduct, result: result })) + '|' + esc(r.v.vehicleNo) + '|' + esc(r.v.customer || '') + '</div>';
    }
    $('settleOut_' + p).innerHTML = out;
  }
  function settleSave(p) {
    var hid = $('settleVid_' + p); if (!hid) { toast('먼저 [계산하기]를 눌러 주세요'); return; }
    var parts = hid.textContent.split('|'); var x = JSON.parse(parts[0]);
    if (!x.vid) { toast('차량을 선택해 주세요'); return; }
    var st = { id: uid('st'), at: DT.nowISO(), vehicleId: x.vid, vehicleNo: parts[1] || '', customer: parts[2] || '', deposit: x.dep, unpaid: x.unpaid, repair: x.repair, fine: x.fine, etc: x.etc, deduct: x.deduct, result: x.result, by: S.name };
    commit({ type: 'settlement.add', settlement: st, log: { action: '반납 정산', target: st.vehicleNo + ' ' + st.customer, detail: '보증금 ' + won(st.deposit) + ' − 공제 ' + won(st.deduct) + ' = ' + won(st.result) + '원' } });
    toast('정산 기록을 저장했습니다');
  }

  /* ============================================================
     3) 사진 · 입금 등록
     ============================================================ */
  function viewInput() {
    var m = S.inputMode;
    if (!m) {
      return '<section class="panel"><h2>사진 · 입금 등록</h2><div class="sub">무엇을 등록할까요?</div></section>' +
        '<div class="menu-list">' +
        '<button class="big-act" data-act="input-mode" data-id="dep"><span class="ba-tx"><span class="ba-t">입금 캡처 · 직접 입력</span><span class="ba-s">은행앱 캡처 · 카톡 입금 알림 자동 정리 · 직접 입력</span></span><span class="ba-go">›</span></button>' +
        '<button class="big-act" data-act="input-mode" data-id="fine"><span class="ba-tx"><span class="ba-t">과태료 고지서 찍기</span><span class="ba-s">고지서 사진을 올리면 차량 · 금액 · 납부기한 자동 입력</span></span><span class="ba-go">›</span></button>' +
        '<button class="big-act" data-act="input-mode" data-id="contract"><span class="ba-tx"><span class="ba-t">계약서 사진 찍기</span><span class="ba-s">계약서 사진으로 계약 등록 · 갱신</span></span><span class="ba-go">›</span></button>' +
        '</div>';
    }
    var back = '<div class="mb12"><button class="btn sm ghost" data-act="input-back">← 등록 메뉴로</button></div>';
    if (m === 'dep') return back + viewDep();
    if (m === 'fine') return back + viewFine();
    if (m === 'contract') return back + viewContract();
    return '';
  }

  /* ---- 입금 ---- */
  function viewDep() {
    var o = S.depOCR;
    return '<section class="panel"><h2>입금 캡처 / 입력</h2>' +
      '<div class="dropzone' + (o.busy ? ' busy' : '') + '" data-drop="dep">' +
      '<div class="dz-t">은행앱 · 카톡 입금 캡처를 여기에 끌어다 놓거나 눌러서 선택</div>' +
      '<div class="hint mt8">여러 장 가능 · Ctrl+V 붙여넣기 · 중복 입금은 자동 체크 해제</div>' +
      '<label class="btn primary lg mt12" style="cursor:pointer">사진 선택 / 촬영<input type="file" id="depFile" data-act="dep-ocr" accept="image/*" multiple style="display:none"></label></div>' +
      (o.busy ? '<div class="progress"><i style="width:' + Math.round((o.progress || 0) * 100) + '%"></i></div><div class="hint mt8">인식 중… ' + Math.round((o.progress || 0) * 100) + '%</div>' : '') +
      ocrFileChips(o) +
      (o.error ? '<div class="mt8 red" style="font-weight:700">' + esc(o.error) + '</div>' : '') +
      (o.raw ? '<details class="mt12" data-dk="dep_raw"><summary class="hint" style="cursor:pointer">OCR 원문 보기</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '') +
      (o.txs && o.txs.length ? ocrDepTableHTML() : '') +
      '</section>' +
      '<section class="panel"><h2>입금 알림 문구 붙여넣기</h2>' +
      '<textarea class="inp" id="depText" style="min-height:100px" placeholder="예: 국민은행 12/21 14:23 김민석님 175,000원 입금">' + esc(o.text || '') + '</textarea>' +
      '<div class="row mt12"><button class="btn" data-act="dep-parse-text">문구 분석</button><button class="btn sm ghost" data-act="dep-clear">지우기</button></div></section>' +
      '<section class="panel"><h2>직접 입력</h2>' + manualLedgerFormHTML() + '</section>' +
      '<section class="panel"><div class="row between"><h2>입금 내역 <span class="sub" id="ledgerSum">' + ledgerSumText() + '</span></h2></div>' +
      '<div class="row mt8"><input class="inp grow" id="ledgerSearch" data-act="ledger-search" placeholder="입금자 · 차량 · 구분 검색" value="' + esc(S.ledgerQuery) + '" autocomplete="off">' +
      '<select class="inp" id="ledgerMonth" data-act="ledger-month" style="max-width:150px">' + ledgerMonthOptions() + '</select></div>' +
      '<div id="ledgerTable">' + ledgerTableHTML() + '</div></section>';
  }
  function ledgerRowsFiltered() {
    var q = S.ledgerQuery.trim().toLowerCase();
    return (S.data.ledger || []).filter(function (l) {
      if (S.ledgerMonth && (l.date || '').slice(0, 7) !== S.ledgerMonth) return false;
      if (!q) return true;
      return ((l.payer || '') + (l.vehicleNo || '') + (l.kind || '') + (l.memo || '') + String(l.amount)).toLowerCase().indexOf(q) >= 0;
    }).slice().sort(function (a, b) { return (b.date || '') < (a.date || '') ? -1 : ((b.date || '') > (a.date || '') ? 1 : (b.no - a.no)); });
  }
  function ledgerSumText() {
    var rows = ledgerRowsFiltered();
    var inc = 0, out = 0;
    rows.forEach(function (l) { var a = Number(l.amount) || 0; if ((l.kind || '') === '출금' || a < 0) out += Math.abs(a); else inc += a; });
    return rows.length + '건 · 입금 ' + won(inc) + '원' + (out ? ' · 출금 ' + won(out) + '원' : '');
  }
  function ledgerMonthOptions() {
    var months = {};
    (S.data.ledger || []).forEach(function (l) { if (l.date) months[l.date.slice(0, 7)] = true; });
    return '<option value="">전체 기간</option>' + Object.keys(months).sort().reverse().map(function (m) { return '<option value="' + m + '" ' + (S.ledgerMonth === m ? 'selected' : '') + '>' + m + '</option>'; }).join('');
  }
  function ledgerTableHTML() {
    var rows = ledgerRowsFiltered();
    var master = isMaster();
    return '<div class="table-wrap mt12"><table class="t" style="min-width:640px"><thead><tr><th>입금일</th><th>입금자</th><th>차량번호</th><th>구분</th><th class="num">금액</th><th>비고</th>' + (master ? '<th></th>' : '') + '</tr></thead><tbody>' +
      (rows.map(function (l) {
        return '<tr><td>' + dv(l.date) + '</td><td>' + esc(l.payer) + '</td><td>' + esc(l.vehicleNo || '') + '</td><td>' + esc(l.kind || '') + '</td>' +
          '<td class="num">' + won(l.amount) + '</td><td>' + esc(l.memo || '') + '</td>' +
          (master ? '<td><button class="btn sm danger" data-act="del-ledger" data-id="' + l.id + '">삭제</button></td>' : '') + '</tr>';
      }).join('') || '<tr><td colspan="' + (master ? 7 : 6) + '" class="empty">해당하는 입금 내역이 없습니다.</td></tr>') + '</tbody></table></div>';
  }
  function refreshLedgerTable() {
    var el = $('ledgerTable'); if (el) el.innerHTML = ledgerTableHTML();
    var s = $('ledgerSum'); if (s) s.textContent = ledgerSumText();
  }
  function manualLedgerFormHTML() {
    var vopt = '<option value="">차량 선택…</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '">' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    return '<form id="fManualLedger" class="form-grid mt8" autocomplete="off">' +
      '<div class="field"><label>입금일</label><input class="inp" type="date" name="date" value="' + esc(S.today) + '" required></div>' +
      '<div class="field"><label>차량/고객</label><select class="inp" name="vehicleId" id="mlVehicle" data-act="ml-vehicle">' + vopt + '</select></div>' +
      '<div class="field"><label>입금자명</label><input class="inp" name="payer" id="mlPayer" placeholder="고객명" required></div>' +
      '<div class="field"><label>구분</label><select class="inp" name="kind"><option>렌탈료</option><option>리스</option><option>계약금</option><option>선납</option><option>선납분할</option><option>범칙금</option></select></div>' +
      '<div class="field"><label>금액(원)</label><input class="inp" type="number" name="amount" min="0" step="100" required></div>' +
      '<div class="field"><label>메모</label><input class="inp" name="memo"></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn primary" type="submit">반영</button></div></form>';
  }
  function ocrDepTableHTML() {
    var o = S.depOCR;
    var voptFn = function (cur) { return '<option value="">차량 미매칭</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '"' + (r.v.id === cur ? ' selected' : '') + '>' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join(''); };
    var kinds = ['렌탈료', '리스', '계약금', '선납', '선납분할', '기타'];
    var rows = o.txs.map(function (t, i) {
      var badges = '';
      if (t.dup) badges += tag('중복 의심', 'danger');
      if (t.balanceSuspect) badges += tag('잔액 의심 · 제외됨', 'danger');
      if (t.noName) badges += tag('입금자 없음 · 확인', 'danger');
      if (t.abnormal) badges += tag('금액 확인 ' + (t.amount < 30000 ? '3만 미만' : '50만 초과'), 'danger');
      if (!badges) badges = t.include ? tag('신규', 'ok') : tag('제외됨');
      return '<tr class="' + (t.include ? '' : 'dim') + '">' +
        '<td><input type="checkbox" style="width:16px;height:16px;accent-color:#0B0D12" data-act="dep-toggle" data-id="' + i + '" ' + (t.include ? 'checked' : '') + '></td>' +
        '<td><input class="inp sm" type="date" data-act="dep-field" data-id="' + i + '" data-f="date" value="' + esc(t.date) + '"></td>' +
        '<td><input class="inp sm" style="width:86px" data-act="dep-field" data-id="' + i + '" data-f="name" value="' + esc(t.name) + '"></td>' +
        '<td><select class="inp sm" style="max-width:170px" data-act="dep-field" data-id="' + i + '" data-f="vehicleId">' + voptFn(t.vehicleId) + '</select></td>' +
        '<td><select class="inp sm" style="width:96px" data-act="dep-field" data-id="' + i + '" data-f="kind">' + kinds.map(function (k) { return '<option ' + (k === t.kind ? 'selected' : '') + '>' + k + '</option>'; }).join('') + '</select></td>' +
        '<td><input class="inp sm" style="width:100px;text-align:right" type="number" step="100" data-act="dep-field" data-id="' + i + '" data-f="amount" value="' + esc(t.amount) + '"></td>' +
        '<td>' + badges + '<div class="hint" style="max-width:200px;white-space:normal">' + esc((t.raw || '').slice(0, 60)) + '</div></td>' +
        '<td><button class="btn sm danger" data-act="dep-del" data-id="' + i + '">×</button></td></tr>';
    }).join('');
    var sel = o.txs.filter(function (t) { return t.include && Number(t.amount) > 0; });
    var n = sel.length, sum = sel.reduce(function (a, t) { return a + (Number(t.amount) || 0); }, 0);
    var ex = o.txs.length - n;
    var wBad = o.txs.filter(function (t) { return t.balanceSuspect || t.noName || t.abnormal; }).length;
    return '<div class="mt12"><div class="row between mb8"><div><b>추출 결과 ' + o.txs.length + '건</b> <span class="dep-sum">반영 선택 <b>' + n + '건</b> · 합계 <b>' + won(sum) + '원</b>' + (ex ? ' · 제외 ' + ex + '건' : '') + '</span>' +
      (wBad ? '<div class="hint mt8 red" style="font-weight:700">잔액 의심 · 입금자 없음 · 금액 확인 필요 ' + wBad + '건은 기본 제외했습니다. 실제 입금이면 체크해서 반영하세요.</div>' : '') +
      '</div><button class="btn primary" data-act="dep-apply"' + (n ? '' : ' disabled') + '>선택 ' + n + '건 (' + won(sum) + '원) 일괄 반영</button></div>' +
      '<div class="table-wrap"><table class="t" style="min-width:960px"><thead><tr><th>반영</th><th>입금일</th><th>입금자명</th><th>차량 매칭</th><th>구분</th><th class="num">금액</th><th>체크</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }
  function ocrFileChips(o) {
    if (!o.files || !o.files.length) return '';
    return '<div class="file-chips">' + o.files.map(function (f) {
      var st = f.status === 'done' ? tag('인식 완료', 'ok') : (f.status === 'error' ? tag('실패', 'danger') : (f.status === 'run' ? tag('인식 중 ' + Math.round((f.progress || 0) * 100) + '%') : tag('대기')));
      return '<div class="file-chip">' + (f.url ? '<img src="' + f.url + '" alt="">' : '') + '<div class="fc-name">' + esc(f.name) + '</div>' + st + '</div>';
    }).join('') + '</div>';
  }

  /* ---- 과태료 ---- */
  function fineConfirmFormHTML(p) {
    var selVid = (p && p.vehicleId) || '';
    var vopt = '<option value="">차량 미매칭</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '"' + (r.v.id === selVid ? ' selected' : '') + '>' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    return '<form id="fFineConfirm" class="card-form mt8" autocomplete="off">' +
      '<div class="row between"><b class="sec-h">인식 결과 확인 <span class="sub">' + ((S.fineOCR.parsedFiles || 1)) + '장 병합</span></b>' +
      (p.vehicleMatched ? tag('차량 자동매칭 ' + (p.vehicleNo || ''), 'ok') : tag('차량 미매칭 — 직접 선택', 'danger')) + '</div>' +
      '<div class="form-grid mt8">' +
      '<div class="field"><label>차량 <b class="rq">*</b></label><select class="inp" name="vehicleId" id="fineVehicle" data-act="fine-vehicle">' + vopt + '</select></div>' +
      '<div class="field"><label>위반일시</label><input class="inp" name="violationAt" id="fineWhen" data-act="fine-when" placeholder="2026-12-15 14:30" value="' + esc(p.violationAt || '') + '"></div>' +
      '<div class="field"><label>사전납부 금액(원)</label><input class="inp" type="number" name="amount" id="fineAmount" step="100" value="' + esc(p.amount || '') + '"></div>' +
      '<div class="field"><label>납부기한</label><input class="inp" type="date" name="dueDate" id="fineDue" value="' + esc(p.dueDate || '') + '"></div>' +
      '<div class="field grow"><label>위반내용</label><input class="inp" name="description" id="fineDesc" value="' + esc(p.description || '') + '"></div>' +
      '<div class="field grow"><label>위반장소</label><input class="inp" name="location" id="fineLoc" value="' + esc(p.location || '') + '"></div>' +
      '<div class="field"><label>과태료 고지서번호</label><input class="inp" name="noticeNo" id="fineNoticeNo" value="' + esc(p.noticeNo || '') + '"></div>' +
      '<div class="field"><label>일련번호</label><input class="inp" name="serialNo" id="fineSerialNo" value="' + esc(p.serialNo || '') + '"></div>' +
      '</div>' +
      '<div class="mt8 fine-match" id="fineMatch"><b>매칭 임차인:</b> ' + (p.matchedName ? '<span style="font-weight:800">' + esc(p.matchedName) + ' ' + esc(p.matchedPhone || '') + '</span> <span class="hint">(위반일시 당시 운행 계약)</span>' : '<span class="red">' + esc(p.matchNote || '미매칭') + '</span>') + (p.payerName ? ' · 고지서 납부자 ' + esc(p.payerName) : '') + '</div>' +
      '<div class="row mt12"><label class="checkrow"><input type="checkbox" name="deductDeposit"> 보증금/미수금 차감 등록 (체크 안 하면 미납)</label>' +
      '<button class="btn primary" type="submit">과태료 등록</button>' +
      (isMaster() ? '<button class="btn" type="button" data-act="fine-sms">안내 문자 생성</button>' : '') +
      '<button class="btn ghost sm" type="button" data-act="fine-discard">취소</button></div></form>';
  }

  function viewFine() {
    var o = S.fineOCR;
    var fines = (S.data.fines || []).slice().sort(function (a, b) { return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1; });
    var html = '<section class="panel"><h2>과태료 고지서 찍기 <span class="sub">사진 2장 이상을 한 번에 → 하나로 병합 분석</span></h2>' +
      '<div class="dropzone' + (o.busy ? ' busy' : '') + '" data-drop="fine">' +
      '<div class="dz-t">고지서 사진을 여기에 끌어다 놓거나 눌러서 여러 장 선택</div>' +
      '<div class="hint">같은 고지서의 앞·뒷면 2장을 한 번에 올리면 하나로 합쳐서 분석합니다 (서로 다른 고지서는 한 장씩 따로 등록) · Ctrl+V 붙여넣기도 가능 · 원본은 보관함에 저장</div>' +
      '<label class="btn primary lg mt8" style="cursor:pointer">고지서 사진 선택 / 촬영 (여러 장)<input type="file" id="fineFile" data-act="fine-ocr" accept="image/*" multiple style="display:none"></label>' +
      '</div>' +
      ocrFileChips(o) +
      (o.busy ? '<div class="progress"><i style="width:' + Math.round((o.progress || 0) * 100) + '%"></i></div><div class="hint mt8">인식 중… ' + Math.round((o.progress || 0) * 100) + '%</div>' : '') +
      (o.error ? '<div class="mt8 red" style="font-weight:700">' + esc(o.error) + '</div>' : '') +
      (o.raw ? '<details class="mt12" data-dk="fine_raw"><summary class="hint" style="cursor:pointer">OCR 원문 보기 (' + (o.files ? o.files.length : 0) + '장 병합)</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '');
    if (o.parsed) html += fineConfirmFormHTML(o.parsed);
    html += '</section>';
    html += '<section class="panel"><h2>문자 · 카톡 · 조회화면 문구 붙여넣기 <span class="sub">사진 없이도 문구로 과태료 등록</span></h2>' +
      '<textarea class="inp mt8" id="fineText" style="min-height:96px" placeholder="예: [서울시] 과태료 사전납부 안내 · 차량번호 12가3456 · 위반일시 2026.12.15 10:23 · 사전납부금액 32,000원">' + esc(S.fineText || '') + '</textarea>' +
      '<div class="row mt8"><button class="btn primary" type="button" data-act="fine-parse-text">문구에서 고지서 정보 읽기</button><button class="btn sm ghost" type="button" data-act="fine-parse-clear">지우기</button></div></section>';

    html += '<section class="panel"><div class="row between"><h2>과태료 대장 <span class="sub">' + fines.length + '건</span></h2></div>' +
      '<div class="table-wrap mt12"><table class="t" style="min-width:760px"><thead><tr><th>등록일</th><th>차량</th><th>위반일시</th><th>내용 · 장소</th><th class="num">금액</th><th>납부기한</th><th>매칭 임차인</th><th>처리</th><th>원본</th>' + (isMaster() ? '<th></th>' : '') + '</tr></thead><tbody>' +
      (fines.map(function (f) {
        var due = f.dueDate ? dv(f.dueDate) : '-';
        return '<tr><td>' + dv((f.createdAt || '').slice(0, 10)) + '</td><td><b>' + esc(f.vehicleNo || '') + '</b></td><td>' + esc(f.violationAt || '') + '</td><td class="wrap">' + esc(f.description || '') + (f.location ? '<div class="sub">' + esc(f.location) + '</div>' : '') + '</td>' +
          '<td class="num"><b>' + won(f.amount) + '</b></td><td>' + due + '</td><td>' + esc(f.matchedName || '-') + '</td><td>' + fineStatusTag(f) + '</td>' +
          '<td>' + ((f.photoFileIds && f.photoFileIds.length) ? '<button class="btn sm" data-act="fine-photo" data-id="' + f.id + '">사진 ' + f.photoFileIds.length + '</button>' : '<span class="muted">-</span>') + '</td>' +
          (isMaster() ? '<td><button class="btn sm" data-act="fine-toggle" data-id="' + f.id + '">' + (f.status === '납부완료' ? '납부취소' : '납부완료') + '</button> <button class="btn sm" data-act="fine-edit" data-id="' + f.id + '">수정</button> <button class="btn sm danger" data-act="del-fine" data-id="' + f.id + '">삭제</button></td>' : '') + '</tr>';
      }).join('') || '<tr><td colspan="' + (isMaster() ? 10 : 9) + '" class="empty">등록된 과태료가 없습니다. 위에서 고지서 사진을 올려 등록하세요.</td></tr>') + '</tbody></table></div></section>';
    return html;
  }

  /* ---- 계약서 ---- */
  function viewContract() {
    var o = S.contractOCR || (S.contractOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', files: [] });
    var selV = (o.parsed && o.parsed.vehicleId) || '';
    var vopt = '<option value="">신규 차량으로 등록</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '"' + (r.v.id === selV ? ' selected' : '') + '>' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    var html = '<section class="panel"><h2>계약서 사진 찍기 <span class="sub">원본을 옆에 두고 확인·수정 후 등록</span></h2>' +
      '<div class="dropzone' + (o.busy ? ' busy' : '') + '" data-drop="contract">' +
      '<div class="dz-t">작성·서명한 계약서 사진을 여기에 끌어다 놓거나 눌러서 선택</div>' +
      '<div class="hint">차량번호 · 임차인 · 연락처 · 계약기간 · 요금을 자동 추출합니다</div>' +
      '<label class="btn primary lg mt8" style="cursor:pointer">계약서 사진 선택 / 촬영<input type="file" id="contractFile" data-act="contract-ocr" accept="image/*" multiple style="display:none"></label>' +
      '</div>' +
      ocrFileChips(o) +
      (o.busy ? '<div class="progress"><i style="width:' + Math.round((o.progress || 0) * 100) + '%"></i></div><div class="hint mt8">계약서 인식 중… ' + Math.round((o.progress || 0) * 100) + '%</div>' : '') +
      (o.error ? '<div class="mt8 red" style="font-weight:700">' + esc(o.error) + '</div>' : '') +
      (o.raw && !o.parsed ? '<details class="mt12" data-dk="ct_raw"><summary class="hint" style="cursor:pointer">OCR 원문 보기</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '') +
      '<div class="row mt12"><button class="btn sm ghost" data-act="contract-manual">사진 없이 수기로 계약 등록</button></div>' +
      '</section>';

    if (o.parsed) {
      var p = o.parsed;
      html += '<section class="panel"><h2>인식 결과 확인 · 계약 등록 <span class="sub">' + (p.vehicleMatched ? '기존 차량 자동 매칭' : (p.vehicleNo ? '신규/미등록 차량' : '차량번호 직접 입력')) + '</span></h2>' +
        '<div class="ocr-split mt8">' +
        '<div class="ocr-photo">' +
        '<div class="op-head"><b>원본 계약서 사진</b> <span class="hint">탭하면 크게 보기</span></div>' +
        '<div class="op-imgs">' + (o.files || []).map(function (f, i) {
          return '<div class="op-img" data-act="ocr-zoom" data-id="' + i + '"><img src="' + f.url + '" alt="계약서 원본"><span class="op-zoom">확대</span></div>';
        }).join('') + '</div>' +
        (o.raw ? '<details class="mt8" data-dk="ct_raw2"><summary class="hint" style="cursor:pointer">OCR 원문 보기</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '') +
        '</div>' +
        '<form id="fContractConfirm" class="ocr-form card-form" autocomplete="off">' +
        '<div class="field"><label>기존 차량에 갱신 / 신규 등록</label><select class="inp" name="vehicleId" id="ctVehicle" data-act="ct-vehicle">' + vopt + '</select></div>' +
        '<div class="form-grid mt8">' +
        '<div class="field"><label>차량번호 <b class="rq">*</b></label><input class="inp" name="vehicleNo" id="ctPlate" placeholder="예: 1라8 1771" value="' + esc(p.vehicleNo || '') + '" required></div>' +
        '<div class="field"><label>임차인 성명 <b class="rq">*</b></label><input class="inp" name="customer" id="ctName" value="' + esc(p.customer || '') + '" required></div>' +
        '<div class="field"><label>연락처</label><input class="inp" name="phone" id="ctPhone" placeholder="010-0000-0000" value="' + esc(p.phone || '') + '"></div>' +
        '<div class="field"><label>계약 방식</label><select class="inp" name="planType" id="ctPlan"><option ' + (p.planType !== '리스' ? 'selected' : '') + '>렌탈</option><option ' + (p.planType === '리스' ? 'selected' : '') + '>리스</option></select></div>' +
        '<div class="field"><label>계약 시작일 <b class="rq">*</b></label><input class="inp" type="date" name="startDate" id="ctStart" value="' + esc(p.startDate || S.today) + '" required></div>' +
        '<div class="field"><label>계약 만기일(도착일)</label><input class="inp" type="date" name="endDate" id="ctEnd" value="' + esc(p.endDate || '') + '"></div>' +
        '<div class="field"><label>일요금(원) <b class="rq">*</b></label><input class="inp" type="number" name="dailyRate" id="ctDaily" step="100" value="' + esc(p.dailyRate || '') + '" required></div>' +
        '<div class="field"><label>월 대여금액(30일)</label><input class="inp" type="number" name="monthly" id="ctMonthly" step="100" value="' + esc(p.monthly || '') + '"></div>' +
        '<div class="field"><label>차대번호(VIN)</label><input class="inp" name="vin" value="' + esc(p.vin || '') + '"></div>' +
        '<div class="field"><label>운전면허번호</label><input class="inp" name="licenseNo" value="' + esc(p.licenseNo || '') + '"></div>' +
        '<div class="field grow"><label>주소지</label><input class="inp" name="address" value="' + esc(p.address || '') + '"></div>' +
        '</div>' +
        '<label class="checkrow mt8"><input type="checkbox" name="savePhoto" checked> 계약서 원본 사진을 이 차량 사진함에 저장</label>' +
        '<div class="row mt12"><button class="btn primary lg" type="submit">장부에 계약 등록/저장</button>' +
        '<button class="btn ghost sm" type="button" data-act="contract-discard">취소</button></div>' +
        '<div class="hint mt8">기존 차량을 고르면 그 차량의 새 계약으로 갱신됩니다(이전 계약은 이력으로 닫힘).</div>' +
        '</form></div></section>';
    }

    var items = archiveItems();
    var q = (S.archiveQuery || '').trim().toLowerCase(), cat = S.archiveCat || 'all';
    var filtered = items.filter(function (it) {
      if (cat !== 'all') { if (cat === '기타') { if (it.cat === '계약서' || it.cat === '과태료') return false; } else if (it.cat !== cat) return false; }
      if (!q) return true;
      return ((it.vehicleNo || '') + (it.customer || '') + (it.cat || '') + (it.name || '')).toLowerCase().replace(/\s+/g, '').indexOf(q.replace(/\s+/g, '')) >= 0;
    });
    html += '<section class="panel"><div class="row between"><h2>계약서 · 고지서 보관함 <span class="sub" id="archiveCount">' + filtered.length + '장 / 전체 ' + items.length + '장</span></h2></div>' +
      '<div class="row mt8"><input class="inp grow" id="archiveSearch" data-act="archive-search" placeholder="차량번호 · 고객명 · 분류 검색" value="' + esc(S.archiveQuery || '') + '" autocomplete="off"></div>' +
      '<div class="fchips mt8">' + [['all', '전체'], ['계약서', '계약서'], ['과태료', '과태료'], ['기타', '기타 서류']].map(function (c) {
        var n = c[0] === 'all' ? items.length : (c[0] === '기타' ? items.filter(function (x) { return x.cat !== '계약서' && x.cat !== '과태료'; }).length : items.filter(function (x) { return x.cat === c[0]; }).length);
        return '<button class="fchip' + (cat === c[0] ? ' on' : '') + '" data-act="archive-cat" data-id="' + c[0] + '">' + c[1] + ' <span class="n">' + n + '</span></button>';
      }).join('') + '</div>' +
      '<div id="archiveGrid">' + archiveGridHTML(filtered) + '</div></section>';
    return html;
  }
  function archiveItems() {
    var items = [];
    S.calc.rows.forEach(function (r) {
      (r.v.photos || []).forEach(function (p) {
        items.push({ fileId: p.fileId, cat: p.cat || '기타', name: p.name || '', vehicleNo: r.v.vehicleNo, customer: r.v.customer || '', date: (p.uploadedAt || '').slice(0, 10) });
      });
    });
    (S.data.fines || []).forEach(function (f) {
      (f.photoFileIds || []).forEach(function (fid, i) {
        items.push({ fileId: fid, cat: '과태료', name: (f.photoNames && f.photoNames[i]) || ('고지서_' + (i + 1)), vehicleNo: f.vehicleNo || '', customer: f.matchedName || '', date: (f.violationAt || f.createdAt || '').slice(0, 10) });
      });
    });
    items.sort(function (a, b) { return (a.date || '') < (b.date || '') ? 1 : -1; });
    return items;
  }
  function archiveGridHTML(items) {
    if (!items.length) return '<div class="hint mt12">보관된 사진이 없습니다. 계약서나 과태료 고지서 사진을 올리면 원본이 여기에 보관됩니다.</div>';
    return '<div class="archive-grid mt12">' + items.map(function (it) {
      return '<div class="arc-card"><div class="arc-thumb" data-act="archive-open" data-id="' + esc(it.fileId) + '"><img data-photo="' + esc(it.fileId) + '" alt="' + esc(it.name) + '"></div>' +
        '<div class="arc-meta"><div class="arc-plate">' + esc(it.vehicleNo) + ' ' + tag(it.cat, it.cat === '계약서' ? 'ok' : (it.cat === '과태료' ? 'danger' : '')) + '</div>' +
        '<div class="sub">' + esc(it.customer || '') + ' · ' + esc(it.date || '') + '</div>' +
        '<div class="row mt8"><button class="btn sm" data-act="archive-open" data-id="' + esc(it.fileId) + '" data-meta="' + esc(JSON.stringify({ plate: it.vehicleNo, customer: it.customer, cat: it.cat, name: it.name, date: it.date })) + '">보기</button>' +
        '<button class="btn sm" data-act="photo-download" data-id="' + esc(it.fileId) + '" data-name="' + esc(it.name || it.cat) + '">다운로드</button></div></div></div>';
    }).join('') + '</div>';
  }
  function refreshArchive() {
    var items = archiveItems();
    var q = (S.archiveQuery || '').trim().toLowerCase(), cat = S.archiveCat || 'all';
    var filtered = items.filter(function (it) {
      if (cat !== 'all') { if (cat === '기타') { if (it.cat === '계약서' || it.cat === '과태료') return false; } else if (it.cat !== cat) return false; }
      if (!q) return true;
      return ((it.vehicleNo || '') + (it.customer || '') + (it.cat || '') + (it.name || '')).toLowerCase().replace(/\s+/g, '').indexOf(q.replace(/\s+/g, '')) >= 0;
    });
    var g = $('archiveGrid'); if (g) g.innerHTML = archiveGridHTML(filtered);
    var c = $('archiveCount'); if (c) c.textContent = filtered.length + '장 / 전체 ' + items.length + '장';
    afterRender();
  }

  /* ============================================================
     4) 보험 · 만기
     ============================================================ */
  /* ---- v3.2.1 보험 일괄 편집 도우미 ---- */
  function insOrigVal(v, k) {
    var ins = v.insurance || {};
    if (k === 'company') return ins.company || '';
    if (k === 'type') return ins.type || '';
    if (k === 'startDate') return ins.startDate || '';
    if (k === 'expireDate') return ins.expireDate || '';
    if (k === 'premium') return (ins.premium === null || ins.premium === undefined || ins.premium === '') ? '' : String(ins.premium);
    if (k === 'memo') return ins.memo || '';
    if (k === 'inspectionDue') return v.inspectionDue || '';
    if (k === 'regCertNo') return v.regCertNo || '';
    return '';
  }
  function insVal(v, k) {
    var d = S.insDraft && S.insDraft[v.id];
    if (d && Object.prototype.hasOwnProperty.call(d, k)) return d[k] === null || d[k] === undefined ? '' : String(d[k]);
    return insOrigVal(v, k);
  }
  function insNorm(k, val) {
    var s = String(val === null || val === undefined ? '' : val).trim();
    if (k === 'premium') s = s.replace(/[^0-9]/g, '');
    return s;
  }
  function insDraftChanges(v) {
    var d = S.insDraft && S.insDraft[v.id]; if (!d) return null;
    var out = {}, any = false;
    Object.keys(d).forEach(function (k) {
      if (insNorm(k, d[k]) !== insNorm(k, insOrigVal(v, k))) { out[k] = String(d[k] === null || d[k] === undefined ? '' : d[k]).trim(); any = true; }
    });
    return any ? out : null;
  }
  function insChangedCount() {
    var n = 0; (S.data.vehicles || []).forEach(function (v) { if (insDraftChanges(v)) n++; }); return n;
  }
  function insSelectedIds() { return Object.keys(S.insSel || {}).filter(function (k) { return S.insSel[k]; }); }
  function insSelCount() { return insSelectedIds().length; }
  function insSetDraft(vid, f, val) {
    if (!S.insDraft) S.insDraft = {};
    if (!S.insDraft[vid]) S.insDraft[vid] = {};
    S.insDraft[vid][f] = val;
  }
  function refreshInsState() {
    var chg = insChangedCount(), sel = insSelCount();
    Array.prototype.forEach.call(document.querySelectorAll('#insBody tr.ins-row'), function (tr) {
      var vid = tr.getAttribute('data-vid');
      var v = (S.data.vehicles || []).filter(function (x) { return x.id === vid; })[0]; if (!v) return;
      var c = !!insDraftChanges(v);
      tr.classList.toggle('ichg', c);
      var tg = tr.querySelector('.ins-chgtag'); if (tg) tg.style.display = c ? '' : 'none';
    });
    Array.prototype.forEach.call(document.querySelectorAll('#insBody input[data-act="ins-sel"]'), function (cb) {
      cb.checked = !!(S.insSel && S.insSel[cb.getAttribute('data-id')]);
    });
    var lbl = '변경 사항 일괄 저장 (' + chg + '대)';
    ['insSaveTop', 'insSaveBottom'].forEach(function (id) { var b = $(id); if (b) { b.textContent = lbl; b.disabled = chg === 0; } });
    var sc = $('insSelCount'); if (sc) sc.textContent = sel;
    var bb = $('insBulkBtn'); if (bb) bb.textContent = '선택 차량 일괄 적용 (' + sel + '대)';
    var fh = $('insFootHint'); if (fh) fh.textContent = chg ? ('변경된 행 ' + chg + '대 — [변경 사항 일괄 저장]을 누르면 한 번에 저장됩니다.') : '표에서 값을 바꾸면 변경된 행만 강조됩니다.';
    var all = $('insSelAll');
    if (all) { var tot = document.querySelectorAll('#insBody input[data-act="ins-sel"]').length; all.checked = tot > 0 && sel >= tot; all.indeterminate = sel > 0 && sel < tot; }
  }
  function insFieldChanged(t) {
    if (!t || !t.getAttribute) return;
    var vid = t.getAttribute('data-id'), f = t.getAttribute('data-f');
    if (!vid || !f) return;
    insSetDraft(vid, f, t.value);
    refreshInsState();
  }
  function insSelToggle(t) {
    var vid = t.getAttribute('data-id');
    S.insSel = S.insSel || {};
    if (t.checked) S.insSel[vid] = true; else delete S.insSel[vid];
    refreshInsState();
  }
  function insSelAll(t) {
    S.insSel = S.insSel || {};
    var on = !!t.checked;
    Array.prototype.forEach.call(document.querySelectorAll('#insBody input[data-act="ins-sel"]'), function (cb) {
      cb.checked = on; var vid = cb.getAttribute('data-id'); if (on) S.insSel[vid] = true; else delete S.insSel[vid];
    });
    refreshInsState();
  }
  function insResetDraft() {
    if (!insChangedCount()) { toast('취소할 변경 사항이 없습니다'); return; }
    S.insDraft = {};
    render();
    toast('변경 사항을 취소했습니다');
  }
  function insApplyChanges() {
    var ops = [], n = 0, detail = [];
    (S.data.vehicles || []).forEach(function (v) {
      var ch = insDraftChanges(v); if (!ch) return;
      var ins = Object.assign({}, v.insurance || {});
      if (Object.prototype.hasOwnProperty.call(ch, 'company')) ins.company = ch.company;
      if (Object.prototype.hasOwnProperty.call(ch, 'type')) ins.type = ch.type;
      if (Object.prototype.hasOwnProperty.call(ch, 'startDate')) ins.startDate = ch.startDate;
      if (Object.prototype.hasOwnProperty.call(ch, 'expireDate')) ins.expireDate = ch.expireDate;
      if (Object.prototype.hasOwnProperty.call(ch, 'premium')) ins.premium = Number(String(ch.premium).replace(/[^0-9]/g, '')) || 0;
      if (Object.prototype.hasOwnProperty.call(ch, 'memo')) ins.memo = ch.memo;
      var patch = { insurance: ins };
      if (Object.prototype.hasOwnProperty.call(ch, 'inspectionDue')) patch.inspectionDue = ch.inspectionDue;
      if (Object.prototype.hasOwnProperty.call(ch, 'regCertNo')) patch.regCertNo = ch.regCertNo;
      ops.push({ type: 'vehicle.update', id: v.id, patch: patch });
      detail.push(v.vehicleNo + ' ' + (v.customer || '') + ' [' + Object.keys(ch).join(',') + ']');
      n++;
    });
    if (!ops.length) { toast('변경된 차량이 없습니다'); return; }
    S.insDraft = {};
    commit({ type: 'batch', ops: ops, log: { action: '보험 정보 일괄 저장', target: n + '대', detail: detail.join(' / ').slice(0, 180) } });
    toast('보험 정보 ' + n + '대를 한 번에 저장했습니다');
  }
  function insBulkApply() {
    var sel = insSelectedIds();
    if (!sel.length) { toast('먼저 표 왼쪽 체크박스로 차량을 선택하세요'); return; }
    var map = { company: 'insBulkCompany', startDate: 'insBulkStart', expireDate: 'insBulkExpire', premium: 'insBulkPremium', inspectionDue: 'insBulkInspection' };
    var fields = {};
    Object.keys(map).forEach(function (f) { var el = $(map[f]); if (el && String(el.value || '').trim() !== '') fields[f] = String(el.value).trim(); });
    if (!Object.keys(fields).length) { toast('일괄 적용할 값을 하나 이상 입력하세요'); return; }
    var n = 0;
    sel.forEach(function (vid) {
      var v = (S.data.vehicles || []).filter(function (x) { return x.id === vid; })[0]; if (!v) return;
      Object.keys(fields).forEach(function (f) {
        insSetDraft(vid, f, fields[f]);
        var el = document.querySelector('[data-act="ins-field"][data-id="' + vid + '"][data-f="' + f + '"]');
        if (el) el.value = fields[f];
      });
      n++;
    });
    refreshInsState();
    toast('선택한 ' + n + '대에 일괄 적용했습니다 — [변경 사항 일괄 저장]을 누르세요');
  }
  function insCsvTemplate() {
    var rows = [['차량번호', '임차인', '보험사', '담보', '보험시작일', '보험만기일', '보험료', '환경검사만기일', '사용신고필증번호', '보험메모']];
    S.calc.rows.forEach(function (r) {
      var v = r.v, ins = v.insurance || {};
      rows.push([v.vehicleNo, v.customer || '', ins.company || '', ins.type || '', ins.startDate || '', ins.expireDate || '', ins.premium || '', v.inspectionDue || '', v.regCertNo || '', ins.memo || '']);
    });
    download('맥시멈모빌리티_보험_양식_' + S.today + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
    toast('보험 CSV 양식을 저장했습니다 (현재 입력값 포함)');
  }
  var INS_ALIAS = [
    ['vehicleNo', ['차량번호', '번호판', '차번', '차량', 'plate', 'vehicleNo']],
    ['company', ['보험사', '보험회사', 'company']],
    ['type', ['담보', '상품', '보험유형', '보험종류', '담보상품', 'type']],
    ['startDate', ['보험시작일', '가입시작일', '시작일', 'startDate']],
    ['expireDate', ['보험만기일', '만기일', '보험종료일', 'expireDate']],
    ['premium', ['보험료', '보험비', 'premium']],
    ['inspectionDue', ['환경검사만기일', '환경검사', '정기검사만기일', '정기검사', '검사만기일', 'inspectionDue']],
    ['regCertNo', ['사용신고필증번호', '사용신고필증', '신고필증번호', 'regCertNo']],
    ['memo', ['보험메모', '메모', 'memo']]
  ];
  async function handleInsCsvFile(file) {
    if (!file) return;
    try {
      var rows2d, lower = String(file.name || '').toLowerCase();
      if (/\.xlsx$/.test(lower) || String(file.type || '').indexOf('spreadsheetml') >= 0) {
        rows2d = await parseXlsxBuffer(await file.arrayBuffer());
      } else {
        var u8 = new Uint8Array(await file.arrayBuffer());
        var text = ''; try { text = new TextDecoder('utf-8').decode(u8); } catch (e) { text = ''; }
        if (text.indexOf('\uFFFD') >= 0) { try { text = new TextDecoder('euc-kr').decode(u8); } catch (e) { } }
        rows2d = parseCSVText(text);
      }
      if (!rows2d || rows2d.length < 2) throw new Error('표에 제목 줄과 데이터 줄이 필요합니다');
      var headers = rows2d[0].map(function (h) { return String(h === null || h === undefined ? '' : h).trim(); });
      var mapping = mapHeaders(headers, INS_ALIAS);
      if (mapping.indexOf('vehicleNo') < 0) throw new Error('차량번호 열을 찾지 못했습니다. 첫 줄 제목에 [차량번호]가 있어야 합니다.');
      var applied = 0, unmatched = 0;
      for (var i = 1; i < rows2d.length; i++) {
        var row = rows2d[i]; if (!row) continue;
        var o = {};
        for (var c = 0; c < mapping.length; c++) { if (mapping[c]) o[mapping[c]] = row[c] === undefined || row[c] === null ? '' : String(row[c]).trim(); }
        if (!o.vehicleNo) continue;
        var v = (S.data.vehicles || []).filter(function (x) { return normPlate(x.vehicleNo) === normPlate(o.vehicleNo); })[0];
        if (!v) { unmatched++; continue; }
        if (mapped(o, 'company')) insSetDraft(v.id, 'company', o.company || '');
        if (mapped(o, 'type')) insSetDraft(v.id, 'type', o.type || '');
        if (mapped(o, 'startDate')) insSetDraft(v.id, 'startDate', parseDateLoose(o.startDate));
        if (mapped(o, 'expireDate')) insSetDraft(v.id, 'expireDate', parseDateLoose(o.expireDate));
        if (mapped(o, 'premium')) { var pn = parseNumLoose(o.premium); insSetDraft(v.id, 'premium', pn === null || pn === undefined ? '' : String(pn)); }
        if (mapped(o, 'inspectionDue')) insSetDraft(v.id, 'inspectionDue', parseDateLoose(o.inspectionDue));
        if (mapped(o, 'regCertNo')) insSetDraft(v.id, 'regCertNo', o.regCertNo || '');
        if (mapped(o, 'memo')) insSetDraft(v.id, 'memo', o.memo || '');
        applied++;
      }
      render();
      toast('보험 CSV ' + applied + '대 반영 대기' + (unmatched ? ' · 차량 미매칭 ' + unmatched + '행' : '') + ' — [변경 사항 일괄 저장]을 누르세요');
    } catch (e) { toast('보험 CSV 오류: ' + ((e && e.message) || e)); }
  }
  function insViewField(v, f, type, extra) {
    return '<input class="inp sm ins-inp' + (f === 'premium' ? ' num' : '') + '" type="' + (type || 'text') + '" data-act="ins-field" data-id="' + esc(v.id) + '" data-f="' + f + '" id="ins_' + esc(v.id) + '_' + f + '" value="' + esc(insVal(v, f)) + '" ' + (extra || '') + ' autocomplete="off">';
  }
  function insRowHTML(r) {
    var v = r.v;
    var chg = !!insDraftChanges(v);
    var sel = !!(S.insSel && S.insSel[v.id]);
    var miss = r.insMissing;
    return '<tr class="irow ins-row' + (chg ? ' ichg' : '') + '" data-vid="' + esc(v.id) + '">' +
      '<td class="c-chk"><input type="checkbox" data-act="ins-sel" data-id="' + esc(v.id) + '"' + (sel ? ' checked' : '') + ' aria-label="' + esc(v.vehicleNo) + ' 선택"></td>' +
      '<td class="c-plate"><b>' + esc(v.vehicleNo) + '</b><span class="plan">' + esc(v.planType || '-') + '</span>' +
        '<div class="ins-sub"><span>' + esc(v.customer || '미입력') + '</span>' +
        (miss ? '<span class="tag danger ins-misstag">미입력</span>' : '<span class="st-sub' + (r.insDday !== null && r.insDday <= dueHorizon() ? ' red' : '') + ' ins-inline">보험 ' + ddayTxt(r.insDday) + '</span>') +
        '<span class="tag chg ins-chgtag"' + (chg ? '' : ' style="display:none"') + '>변경됨</span></div></td>' +
      '<td>' + insViewField(v, 'company', 'text', 'placeholder="보험사" list="insCompanyListInline" aria-label="보험사"') + '</td>' +
      '<td>' + insViewField(v, 'startDate', 'date', 'aria-label="보험 시작일"') + '</td>' +
      '<td>' + insViewField(v, 'expireDate', 'date', 'aria-label="보험 만기일"') + '</td>' +
      '<td class="num">' + insViewField(v, 'premium', 'number', 'min="0" step="100" placeholder="0" aria-label="보험료"') + '</td>' +
      '<td>' + insViewField(v, 'inspectionDue', 'date', 'aria-label="환경검사 만기일"') + '</td>' +
      '<td>' + insViewField(v, 'regCertNo', 'text', 'placeholder="예: 서울송파-1234" aria-label="사용신고필증 번호"') + '</td>' +
      '<td class="c-insbtn"><button class="btn sm" type="button" data-act="edit-insurance" data-id="' + esc(v.id) + '" title="담보·메모 등 상세 입력">상세</button></td>' +
      '</tr>';
  }

  function viewIns() {
    var total = S.calc.rows.length;
    var rows = S.calc.rows.slice().sort(function (a, b) {
      if (a.insMissing !== b.insMissing) return a.insMissing ? -1 : 1;
      var da = a.insDday === null ? 99999 : a.insDday, db = b.insDday === null ? 99999 : b.insDday;
      return da - db;
    });
    var done = total - ((S.calc.sum.insuranceMissing || []).length);
    var inspDone = total - (S.calc.sum.inspectionMissing || 0);
    var soon = (S.calc.sum.insuranceSoon || []).length;
    var inspSoon = S.calc.sum.inspectionSoon || 0;
    var chg = insChangedCount(), sel = insSelCount();
    var line = '<div class="sumline">' +
      '<div class="sumitem"><div class="sum-k">보험 입력 완료 <span class="n">미입력 ' + (total - done) + '대</span></div><div class="sum-v ' + (done === total ? 'green' : '') + '">' + done + '<span style="font-size:13px;font-weight:700;color:var(--muted)"> / ' + total + '대</span></div></div>' +
      '<div class="sumitem"><div class="sum-k">보험 만기 임박 · 만료</div><div class="sum-v ' + (soon ? 'red' : '') + '">' + soon + '대</div></div>' +
      '<div class="sumitem"><div class="sum-k">환경검사 임박 D-30 <span class="n">입력 ' + inspDone + '/' + total + '</span></div><div class="sum-v ' + (inspSoon ? 'red' : '') + '">' + inspSoon + '대</div></div>' +
      '<div class="sumitem"><div class="sum-k">저장 대기 <span class="n">변경된 차량</span></div><div class="sum-v" id="insChgNum">' + chg + '대</div></div>' +
      '</div>';
    var head = '<section class="board">' +
      '<div class="toolbar">' +
      '<div class="tbar-row"><b class="sec-h">보험 · 만기 일괄 관리</b><span class="hint">표에서 바로 입력·수정 → 바뀐 행만 강조 → [변경 사항 일괄 저장]으로 한 번에 반영</span>' +
      '<span style="flex:1"></span>' +
      '<button class="btn sm" type="button" data-act="ins-csv-template">보험 CSV 양식 받기</button>' +
      '<label class="btn sm">보험 CSV 올리기<input type="file" id="insCsvFile" data-act="ins-csv-file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:none"></label>' +
      '<button class="btn sm" type="button" data-act="ins-reset" id="insResetBtn">변경 취소</button>' +
      '<button class="btn primary sm" type="button" data-act="ins-save" id="insSaveTop"' + (chg ? '' : ' disabled') + '>변경 사항 일괄 저장 (' + chg + '대)</button></div>' +
      '<div class="tbar-row ins-bulk">' +
      '<span class="hint">선택 <b id="insSelCount">' + sel + '</b>대</span>' +
      '<input class="inp sm" id="insBulkCompany" placeholder="공통 보험사 (예: 현대해상)" list="insCompanyListInline" autocomplete="off" aria-label="공통 보험사">' +
      '<input class="inp sm" type="date" id="insBulkStart" title="공통 보험 시작일" aria-label="공통 보험 시작일">' +
      '<input class="inp sm" type="date" id="insBulkExpire" title="공통 보험 만기일" aria-label="공통 보험 만기일">' +
      '<input class="inp sm" type="number" min="0" step="100" id="insBulkPremium" placeholder="공통 보험료(원)" aria-label="공통 보험료">' +
      '<input class="inp sm" type="date" id="insBulkInspection" title="공통 환경검사 만기일" aria-label="공통 환경검사 만기일">' +
      '<button class="btn sm" type="button" data-act="ins-bulk-apply" id="insBulkBtn">선택 차량 일괄 적용 (' + sel + '대)</button>' +
      '<span class="hint">비워 둔 칸은 그대로 둡니다</span></div></div>' +
      '<div class="table-x ins-x"><table class="ftable itable" id="insTable"><thead><tr>' +
      '<th class="c-chk"><input type="checkbox" id="insSelAll" data-act="ins-sel-all" aria-label="전체 선택"></th>' +
      '<th>차량 · 임차인</th><th>보험사</th><th>보험 시작일</th><th>보험 만기일</th><th class="num">보험료(원)</th><th>환경검사 만기일</th><th>사용신고필증 번호</th><th></th>' +
      '</tr></thead><tbody id="insBody">' + rows.map(insRowHTML).join('') + '</tbody></table></div>' +
      '<datalist id="insCompanyListInline"><option>현대해상</option><option>삼성화재</option><option>DB손해보험</option><option>KB손해보험</option><option>메리츠화재</option><option>한화손해보험</option><option>캐롯손해보험</option></datalist>' +
      '<div class="ins-foot"><span class="hint" id="insFootHint">' + (chg ? ('변경된 행 ' + chg + '대 — [변경 사항 일괄 저장]을 누르면 한 번에 저장됩니다.') : '표에서 값을 바꾸면 변경된 행만 강조됩니다.') + '</span>' +
      '<button class="btn primary" type="button" data-act="ins-save" id="insSaveBottom"' + (chg ? '' : ' disabled') + '>변경 사항 일괄 저장 (' + chg + '대)</button></div>' +
      '</section>';
    return line + head;
  }

  /* ============================================================
     5) 마스터 전용 — 정산 · 초대
     ============================================================ */
  function basisModeNote(r) {
    var m = r.basisMode;
    if (m === 'noRate') return '일요금 미입력 (제외)';
    if (m === 'noStart') return '시작일 미입력 · 원장 기준';
    if (m === 'prepaid') return '선납분 ' + dvShort(r.basisEnd) + '까지';
    if (m === 'normal') return '오늘까지 정상 가정';
    if (m === 'untilCovered') return '미수 직전까지 정상';
    if (m === 'untilUnpaid') return '미수 ' + won(r.unpaidShown) + '원 제외';
    if (m === 'ledgerOnly') return '원장 기준';
    if (m === 'exempt') return '면제 · 원장 기준';
    if (m === 'idle') return '운영중지 · 원장 기준';
    return '-';
  }

  function viewMaster() {
    if (!isMaster()) return viewFleet();
    var c = S.calc, s = c.sum;
    var line = '<div class="sumline">' +
      '<div class="sumitem"><div class="sum-k">누적 수납 <span class="n">계약 시작 기준 · ' + s.contractCount + '/' + s.total + '대</span></div><div class="sum-v">' + wonW(s.contractRevenueTotal) + '</div><div class="sum-sub">원장 확인 입금 ' + wonW(s.ledgerRevenueTotal) + ' · ' + (S.data.ledger || []).length + '건</div></div>' +
      '<div class="sumitem"><div class="sum-k">내 정산 몫 (' + s.settleRate + '%)</div><div class="sum-v">' + wonW(s.settleCut) + '</div><div class="sum-sub">원장 입금 기준 ' + wonW(s.ledgerSettleCut) + '</div></div>' +
      '<div class="sumitem"><div class="sum-k">보험 비용 합계 <span class="n">입력 ' + s.insPremiumCount + '/' + s.total + '대</span></div><div class="sum-v">' + wonW(s.insPremiumTotal) + '</div></div>' +
      '<div class="sumitem"><div class="sum-k">누적 순수익 <span class="n">마진율 ' + (s.marginAvg === null ? '-' : s.marginAvg + '%') + '</span></div><div class="sum-v ' + (s.profitTotal >= 0 ? 'green' : 'red') + '">' + wonW(s.profitTotal) + '</div><div class="sum-sub">누적 수납(계약 기준) − 원가</div></div>' +
      '</div>';

    var rows = c.rows.slice().sort(function (a, b) { return (b.contractTotal || 0) - (a.contractTotal || 0); });
    var html = line + '<section class="board">' +
      '<div class="toolbar"><div class="tbar-row"><b class="sec-h">차량별 누적 수납 · 수익 · 마진율</b><span class="hint">계약 시작일 ~ 최근 정산주기까지 매 정산주기 연체 없이 정상 납부 가정 (미수 차량은 실제 미수 발생 직전까지) · 순수익 = 누적 수납(계약 기준) − (보험료 + 정비·수리 + 매입·할부)</span></div></div>' +
      '<div class="table-x"><table class="t" id="masterTable"><thead><tr><th>차량 · 임차인</th><th>계약 시작</th><th>계산 기준일</th><th class="num">누적 수납 (계약 기준)</th><th class="num">원장 확인 입금</th><th class="num">보험료</th><th class="num">정비</th><th class="num">매입</th><th class="num">순수익</th><th class="num">마진율</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var ct = r.contractTotal === null ? '<span class="muted">요금 미입력</span>' : '<b>' + won(r.contractTotal) + '</b>';
        var basis = r.basisEnd ? dvShort(r.basisEnd) + '<div class="hint">' + esc(basisModeNote(r)) + '</div>' : '<span class="muted">' + (r.basisMode === 'noStart' ? '시작일 미입력' : '—') + '</span>';
        return '<tr data-vid="' + esc(r.v.id) + '"><td><b>' + esc(r.v.vehicleNo) + '</b> <span class="sub">' + esc(r.v.customer || '') + '</span><div class="hint">' + (Number(r.v.dailyRate) ? won(r.v.dailyRate) + '원/일' : '일요금 미입력') + '</div></td>' +
          '<td>' + (r.v.startDate ? dvShort(r.v.startDate) : '<span class="muted">—</span>') + '</td>' +
          '<td>' + basis + '</td>' +
          '<td class="num">' + ct + '</td>' +
          '<td class="num">' + won(r.receivedTotal) + '</td><td class="num">' + won(r.insPremium) + '</td><td class="num">' + won(r.maintCost) + '</td><td class="num">' + won(r.purchaseCost) + '</td>' +
          '<td class="num"><b class="' + (r.netProfit >= 0 ? 'green' : 'red') + '">' + won(r.netProfit) + '</b></td>' +
          '<td class="num">' + (r.margin === null ? '-' : r.margin + '%') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="tfoot"><span>누적 수납(계약 기준) = 계약 시작일 ~ 최근 정산주기 정상 납부 가정 · 요금 미입력 ' + s.noRateCount + '대 · 시작일 미입력 ' + s.noStartCount + '대 별도</span><span>원장 확인 입금 = 실제 입력된 입금 내역 합계</span></div></section>';
    html += adminHTML() + settingsHTML() + backupHTML() + logsHTML();
    return html;
  }

  function adminHTML() {
    var members = S.data.members || [];
    var invites = (S.data.invites || []).slice().reverse();
    var inv = S.invite;
    return '<section class="board"><div class="toolbar"><div class="tbar-row"><b class="sec-h">관리자 · 직원 초대</b><span class="hint">활동 중 ' + members.filter(function (m) { return m.active; }).length + '명</span></div></div><div class="psec">' +
      '<div class="table-wrap"><table class="t" style="min-width:520px"><thead><tr><th>이름</th><th>역할</th><th>상태</th><th>합류일</th><th></th></tr></thead><tbody>' +
      members.map(function (m) {
        return '<tr><td><b>' + esc(m.name) + '</b></td><td>' + (m.role === 'master' ? tag('마스터', 'solid') : tag('입력 담당자')) + '</td>' +
          '<td>' + (m.active ? tag('활성', 'ok') : tag('권한 해제', 'danger')) + '</td>' +
          '<td>' + esc(String(m.createdAt || '').slice(0, 10)) + '</td>' +
          '<td>' + (m.role === 'master' ? '' : (m.active ? '<button class="btn sm danger" data-act="revoke" data-id="' + esc(m.id) + '" data-name="' + esc(m.name) + '">권한 해제</button>' : '<button class="btn sm" data-act="restore" data-id="' + esc(m.id) + '" data-name="' + esc(m.name) + '">권한 복구</button>')) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="mt16"><b class="sec-h">직원 초대 링크 만들기</b>' +
      '<div class="row mt8"><input class="inp grow" id="inviteNote" placeholder="초대 메모 (선택 · 예: 김실장)" value="' + esc(S.note || '') + '" style="max-width:300px" autocomplete="off">' +
      '<button class="btn primary" data-act="create-invite">+ 초대 링크 생성</button></div>' +
      '<div class="hint mt8">링크를 카톡으로 보내면 직원은 이름만 입력하고 바로 합류합니다. (1회용 · 7일 유효 · 입력 담당자 1명)</div>' +
      (inv ? '<div class="invite-box mt12"><div class="hint">초대 링크 (7일 유효 · 1회용)</div>' +
        '<div class="row mt8"><input class="inp grow" id="inviteUrl" readonly value="' + esc(inv.url) + '"><button class="btn primary sm" data-act="copy-invite-url">링크 복사</button></div>' +
        '<div class="row mt8"><button class="btn sm" data-act="copy-invite-kakao">카톡용 문구 복사</button></div></div>' : '') +
      '</div>' +
      (invites.length ? '<div class="psec"><b class="sec-h">초대 내역</b><div class="table-wrap mt8"><table class="t" style="min-width:480px"><thead><tr><th>생성</th><th>메모</th><th>상태</th><th></th></tr></thead><tbody>' +
        invites.map(function (it) {
          var st = it.used ? tag('사용됨' + (it.usedBy ? ' · ' + it.usedBy : '')) : (new Date(it.expiresAt).getTime() < Date.now() ? tag('만료', 'danger') : tag('대기중', 'ok'));
          return '<tr><td>' + esc(String(it.createdAt || '').slice(0, 16).replace('T', ' ')) + '</td><td>' + esc(it.note || '') + '</td><td>' + st + '</td><td>' + (it.used ? '' : '<button class="btn sm" data-act="copy-invite-old" data-id="' + esc(it.token) + '">복사</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' : '') +
      '</section>';
  }

  function settingsHTML() {
    var s = S.data.settings || {}, sms = s.sms || {};
    return '<details class="panel" data-dk="settings"><summary><h2 class="sec-h">운영 설정</h2></summary>' +
      '<form id="fSettings" class="mt12" autocomplete="off">' +
      '<div class="form-grid">' +
      '<div class="field"><label>내 정산 비율(%) — 입금 매출의</label><input class="inp" type="number" name="settleRate" min="0" max="100" step="0.5" value="' + esc(s.settleRate === undefined ? 10 : s.settleRate) + '"></div>' +
      '<div class="field"><label>월 요금 기준일수</label><input class="inp" type="number" name="monthDays" value="' + esc(s.monthDays || 30) + '"></div>' +
      '<div class="field"><label>선납(계약금) 기본주수</label><input class="inp" type="number" name="depositWeeks" value="' + esc(s.depositWeeks || 2) + '"></div>' +
      '<div class="field"><label>리스 표준일수</label><input class="inp" type="number" name="leaseDays" value="' + esc(s.leaseDays || 360) + '"></div>' +
      '<div class="field"><label>계약만기 경고 D-일</label><input class="inp" type="number" name="dueWarnDays" value="' + esc(s.dueWarnDays || 30) + '"></div>' +
      '<div class="field"><label>렌탈 월갱신 경고 D-일</label><input class="inp" type="number" name="rentalRenewWarnDays" value="' + esc(s.rentalRenewWarnDays || 7) + '"></div>' +
      '<div class="field"><label>보험만기 경고 D-일</label><input class="inp" type="number" name="insuranceWarnDays" value="' + esc(s.insuranceWarnDays || 7) + '"></div>' +
      '<div class="field"><label>환경검사 경고 D-일</label><input class="inp" type="number" name="inspectionWarnDays" value="' + esc(s.inspectionWarnDays || 30) + '"></div>' +
      '<div class="field"><label>회사명(문자 서명)</label><input class="inp" name="companyName" value="' + esc(s.companyName || '') + '"></div>' +
      '<div class="field"><label>대표전화</label><input class="inp" name="companyPhone" value="' + esc(s.companyPhone || '') + '"></div>' +
      '<div class="field grow"><label>주소</label><input class="inp" name="companyAddress" value="' + esc(s.companyAddress || '') + '"></div>' +
      '</div>' +
      '<details class="mt12" data-dk="smsapi"><summary class="hint" style="cursor:pointer;font-weight:700">문자 API (선택 · 지금은 0원 폰 문자앱 연동)</summary><div class="form-grid mt8">' +
      '<div class="field"><label>발송 서비스</label><select class="inp" name="smsProvider"><option value="" ' + (!sms.provider ? 'selected' : '') + '>미설정 (폰 문자앱 sms: 사용)</option><option value="solapi" ' + (sms.provider === 'solapi' ? 'selected' : '') + '>솔라피(SOLAPI)</option><option value="aligo" ' + (sms.provider === 'aligo' ? 'selected' : '') + '>알리고(ALIGO)</option></select></div>' +
      '<div class="field"><label>API Key</label><input class="inp" name="smsApiKey" value="' + esc(sms.apiKey || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>API Secret / 알리고 key</label><input class="inp" name="smsApiSecret" value="' + esc(sms.apiSecret || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>알리고 아이디 (알리고만)</label><input class="inp" name="smsUserId" value="' + esc(sms.userId || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>발신번호</label><input class="inp" name="smsSender" value="' + esc(sms.sender || '') + '" placeholder="16885478"></div>' +
      '</div></details>' +
      '<div class="row mt12"><button class="btn primary" type="submit">설정 저장</button></div></form></details>';
  }

  function backupHTML() {
    return '<section class="panel"><h2>백업 · 초기화</h2><div class="row mt8">' +
      '<button class="btn" data-act="export-json">전체 백업 (JSON)</button>' +
      '<button class="btn" data-act="export-csv" data-id="vehicles">차량 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="ledger">입금내역 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="fines">과태료 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="expenses">정비이력 CSV</button>' +
      '</div>' +
      '<div class="hint mt8">DB 버전 v' + S.version + ' · 동기화 ' + (S.lastSync ? S.lastSync.toLocaleTimeString('ko-KR') : '-') + '</div>' +
      '<div class="danger-zone mt16"><b class="red">위험 구역</b><div class="hint mt8">차량 · 입금 · 과태료 · 정비 · 정산 기록을 모두 지웁니다. 되돌릴 수 없습니다. 먼저 [전체 백업 JSON]을 받아두세요.</div>' +
      '<button class="btn danger sm mt8" data-act="reset-all">전체 데이터 초기화</button></div></section>';
  }

  function logsHTML() {
    var logs = (S.data.logs || []).slice(-80).reverse();
    return '<details class="panel" data-dk="logs"><summary><h2 class="sec-h">작업 로그 <span class="sub">최근 ' + logs.length + '건 · 필드별 원래 → 바뀜 포함</span></h2></summary>' +
      '<div class="hint mt8">접속 기록(들어온·나간 시각)과 전체 변경 이력은 <button class="btn sm" data-act="tab" data-id="audit">접속·기록 탭</button> 에서 봅니다.</div>' +
      '<div class="table-wrap mt12"><table class="t" style="min-width:820px"><thead><tr><th>시각</th><th>작성자</th><th>작업</th><th>대상</th><th>원래 → 바뀜</th><th>구분</th></tr></thead><tbody>' +
      (logs.map(function (g) {
        var cell = (g.before !== undefined && g.after !== undefined && g.field)
          ? '<span class="chg-b">' + esc(g.before) + '</span><span class="chg-arr">→</span><span class="chg-a">' + esc(g.after) + '</span>'
          : esc(g.detail || '');
        return '<tr><td>' + esc(kstFull(g.ts)) + '</td><td>' + esc(g.by) + (g.role === 'master' ? ' ' + tag('마스터', 'solid') : (g.role === 'sub' ? ' ' + tag('입력 담당자') : '')) + '</td><td>' + esc(g.action) + '</td><td class="wrap">' + esc(g.target || '') + '</td><td class="wrap change-cell">' + cell + '</td><td>' + kindTag(g.kind) + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="empty">아직 기록이 없습니다.</td></tr>') + '</tbody></table></div></details>';
  }

  /* ============================================================
     마스터 전용 '접속·기록' 탭 — 접속 세션 + 필드 단위 작업·변경 이력
     ============================================================ */
  function kstShift(iso) { var t = new Date(iso); return isNaN(t.getTime()) ? null : new Date(t.getTime() + 9 * 3600000); }
  function kstDate(iso) { var d = kstShift(iso); return d ? d.toISOString().slice(0, 10) : ''; }
  function kstFull(iso) {
    if (!iso) return '-';
    var d = kstShift(iso); if (!d) return String(iso).slice(0, 16).replace('T', ' ');
    var s = d.toISOString(); return s.slice(0, 10).replace(/-/g, '.') + ' ' + s.slice(11, 19);
  }
  function agoShort(iso) {
    var t = new Date(iso).getTime(); if (!t) return '';
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return '방금'; if (m < 60) return m + '분 전';
    var h = Math.floor(m / 60); if (h < 24) return h + '시간 전';
    return Math.floor(h / 24) + '일 전';
  }
  function durTxt(a, b) {
    var ms = new Date(b).getTime() - new Date(a).getTime(); if (!(ms > 0)) return '-';
    var m = Math.round(ms / 60000); if (m < 1) return '1분 미만'; if (m < 60) return m + '분';
    return Math.floor(m / 60) + '시간 ' + (m % 60) + '분';
  }
  function sessionStatus(s) {
    if (s.logoutAt) return { label: '나감', cls: '' };
    var last = new Date(s.lastSeen || s.loginAt).getTime();
    if (Date.now() - last <= 150000) {
      if (s.awayAt && s.awayAt === s.lastSeen) return { label: '화면 전환', cls: '' };
      return { label: '접속 중', cls: 'ok' };
    }
    return { label: '종료(기록 없음)', cls: '' };
  }
  function kindTag(k) {
    if (k === 'add') return '<span class="tag ok">추가</span>';
    if (k === 'delete') return '<span class="tag danger">삭제</span>';
    if (k === 'update') return '<span class="tag">수정</span>';
    return '';
  }
  function auditFilterLogs() {
    var a = S.audit, q = String(a.q || '').trim().toLowerCase();
    var out = [], logs = (S.data.logs || []);
    for (var i = logs.length - 1; i >= 0; i--) {
      var g = logs[i];
      if (a.who && a.who !== 'all' && (g.by || '') !== a.who) continue;
      if (a.vehicleId && a.vehicleId !== 'all' && (g.vid || '') !== a.vehicleId) continue;
      var d = kstDate(g.ts);
      if (a.from && d && d < a.from) continue;
      if (a.to && d && d > a.to) continue;
      if (q) {
        var hay = [g.by, g.action, g.target, g.field, g.before, g.after, g.detail].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) continue;
      }
      out.push(g);
    }
    return out;
  }
  function auditFilterSessions() {
    var a = S.audit, q = String(a.q || '').trim().toLowerCase();
    return (a.sessions || []).filter(function (s) {
      if (a.who && a.who !== 'all' && (s.name || '') !== a.who) return false;
      var d = kstDate(s.loginAt);
      if (a.from && d && d < a.from) return false;
      if (a.to && d && d > a.to) return false;
      if (q) {
        var hay = [s.name, s.role === 'master' ? '마스터' : '입력 담당자', s.ua].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function auditChip(id, label, n) {
    return '<button class="fchip' + (S.audit.tab === id ? ' on' : '') + '" data-act="audit-tab" data-id="' + id + '">' + esc(label) + ' <span class="n">' + n + '</span></button>';
  }
  function auditSessionsHTML(sessions) {
    var rows = sessions.map(function (s) {
      var st = sessionStatus(s);
      return '<tr class="as-row"><td>' + esc(kstFull(s.loginAt)) + '</td>' +
        '<td><b>' + esc(s.name || '-') + '</b></td>' +
        '<td>' + (s.role === 'master' ? tag('마스터', 'solid') : tag('입력 담당자')) + '</td>' +
        '<td>' + esc(kstFull(s.lastSeen)) + ' <span class="hint">' + esc(agoShort(s.lastSeen)) + '</span></td>' +
        '<td>' + (s.logoutAt ? esc(kstFull(s.logoutAt)) : '<span class="muted">—</span>') + '</td>' +
        '<td><span class="tag ' + st.cls + '">' + esc(st.label) + '</span></td>' +
        '<td>' + esc(durTxt(s.loginAt, s.logoutAt || s.lastSeen)) + '</td>' +
        '<td class="wrap">' + esc(s.ua || '-') + '</td></tr>';
    }).join('');
    return '<div class="psec"><div class="psec-h"><h3>접속 기록</h3><span class="cnt">' + sessions.length + '건 · 들어온 순 최신순 · ‘접속 중’은 최근 2분 내 활동</span></div>' +
      '<div class="table-wrap"><table class="t audit-tbl" id="auditSessionsTable" style="min-width:900px"><thead><tr><th>들어온 시각</th><th>이름</th><th>역할</th><th>마지막 활동</th><th>나간 시각</th><th>상태</th><th>이용 시간</th><th>기기</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="8" class="empty">아직 접속 기록이 없습니다.</td></tr>') + '</tbody></table></div></div>';
  }
  function auditChangesHTML(logs) {
    var max = 300, list = logs.slice(0, max);
    var rows = list.map(function (g) {
      var cell = (g.before !== undefined && g.after !== undefined && g.field)
        ? '<span class="chg-b">' + esc(g.before) + '</span><span class="chg-arr">→</span><span class="chg-a">' + esc(g.after) + '</span>'
        : esc(g.detail || '');
      return '<tr class="aud-row aud-' + esc(g.kind || 'log') + '"><td>' + esc(kstFull(g.ts)) + '</td>' +
        '<td><b>' + esc(g.by || '-') + '</b>' + (g.role === 'master' ? ' ' + tag('마스터', 'solid') : (g.role === 'sub' ? ' ' + tag('입력 담당자') : '')) + '</td>' +
        '<td>' + esc(g.action || '') + '</td>' +
        '<td class="wrap">' + esc(g.target || '') + '</td>' +
        '<td class="wrap change-cell">' + cell + '</td>' +
        '<td>' + kindTag(g.kind) + '</td></tr>';
    }).join('');
    return '<div class="psec"><div class="psec-h"><h3>작업 · 변경 이력</h3><span class="cnt">' + logs.length + '건' + (logs.length > max ? ' · 최신 ' + max + '건 표시 (CSV로 전체)' : '') + ' · 원래 값 → 바뀐 값</span></div>' +
      '<div class="table-wrap"><table class="t audit-tbl" id="auditLogTable" style="min-width:900px"><thead><tr><th>시각</th><th>작성자</th><th>작업</th><th>대상 (차량 · 필드)</th><th>원래 → 바뀜</th><th>구분</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="6" class="empty">조건에 맞는 기록이 없습니다.</td></tr>') + '</tbody></table></div>' +
      '<div class="hint mt8">값이 비어 있으면 (빈칸)으로 표시됩니다. 차량을 고르면 위에 현재 계약 정보가 나와 종이 계약서와 대조할 수 있습니다.</div></div>';
  }
  function auditVehicleCard() {
    if (!S.audit.vehicleId || S.audit.vehicleId === 'all') return '';
    var v = (S.data.vehicles || []).filter(function (x) { return x.id === S.audit.vehicleId; })[0];
    if (!v) return '';
    var ins = v.insurance || {};
    return '<div class="psec audit-compare"><div class="psec-h"><h3>계약서 대조 — ' + esc(vehLabel(v)) + '</h3><span class="cnt">지금 저장된 계약 값 (종이 계약서와 대조)</span>' +
      '<span class="sp"><button class="btn sm" data-act="open-vehicle" data-id="' + esc(v.id) + '">차량 상세 열기</button></span></div>' +
      '<div class="kv-grid">' + kvI('차량번호', esc(v.vehicleNo)) + kvI('임차인', esc(v.customer || '')) + kvI('연락처', esc(v.phone || '')) +
      kvI('계약방식', esc(v.planType || '')) + kvI('계약 시작일', esc(v.startDate || '')) + kvI('계약 만기일', esc(v.endOverride || '미지정')) +
      kvI('일요금', v.dailyRate ? won(v.dailyRate) + '원' : '') + kvI('보증금', v.depositAmount ? won(v.depositAmount) + '원' : '') +
      kvI('보험사', esc(ins.company || '')) + kvI('보험 만기일', esc(ins.expireDate || '')) + kvI('차대번호', esc(v.vin || '')) + kvI('면허번호', esc(v.licenseNo || '')) + '</div>' +
      '<div class="hint mt8">계약 이력: ' + ((v.contracts || []).map(function (c) { return esc((c.customer || '') + ' ' + (c.start || '') + ' ~ ' + (c.end || '진행')); }).join(' / ') || '-') + '</div></div>';
  }
  function auditBodyHTML() {
    var a = S.audit;
    var logs = auditFilterLogs(), sessions = auditFilterSessions();
    var html = '<div class="toolbar" style="border-top:0"><div class="fchips">' +
      auditChip('all', '전체', logs.length + sessions.length) +
      auditChip('sessions', '접속 기록', sessions.length) +
      auditChip('changes', '작업 · 변경 이력', logs.length) + '</div></div>';
    if (a.err) html += '<div class="psec red" style="font-weight:700">' + esc(a.err) + '</div>';
    if (!a.sessions.length && !a.loadedAt && !a.err) html += '<div class="psec hint">접속 기록을 불러오는 중…</div>';
    if (a.tab !== 'changes') html += auditSessionsHTML(sessions);
    if (a.tab !== 'sessions') { html += auditVehicleCard(); html += auditChangesHTML(logs); }
    return html;
  }
  function refreshAudit() { var el = $('auditBody'); if (el) el.innerHTML = auditBodyHTML(); }
  function ensureSessionsLoaded(force) {
    if (!isMaster() || S.view !== 'audit') return;
    var a = S.audit;
    if (a.loading) return;
    if (!force && a.loadedAt && Date.now() - a.loadedAt < 20000) return;
    a.loading = true;
    api('getSessions').then(function (res) {
      a.loading = false; a.loadedAt = Date.now();
      if (res && res.ok) { a.sessions = res.sessions || []; a.err = ''; } else a.err = (res && res.error) || '접속 기록을 불러오지 못했습니다';
      refreshAudit();
    }).catch(function (e) {
      a.loading = false; a.loadedAt = Date.now(); a.err = '접속 기록 오류: ' + (e.message || e);
      refreshAudit();
    });
  }
  function viewAudit() {
    if (!isMaster()) return viewFleet();
    var a = S.audit;
    var whoOpts = ['<option value="all"' + (a.who === 'all' ? ' selected' : '') + '>전체 이름</option>'];
    var names = {};
    (S.data.logs || []).forEach(function (g) { if (g.by) names[g.by] = 1; });
    (a.sessions || []).forEach(function (s) { if (s.name) names[s.name] = 1; });
    (S.data.members || []).forEach(function (m) { if (m.name) names[m.name] = 1; });
    Object.keys(names).sort().forEach(function (n) { whoOpts.push('<option value="' + esc(n) + '"' + (a.who === n ? ' selected' : '') + '>' + esc(n) + '</option>'); });
    var vehOpts = ['<option value="all"' + (a.vehicleId === 'all' ? ' selected' : '') + '>전체 차량</option>'];
    (S.data.vehicles || []).forEach(function (v) { vehOpts.push('<option value="' + esc(v.id) + '"' + (a.vehicleId === v.id ? ' selected' : '') + '>' + esc(v.vehicleNo + ' · ' + (v.customer || '')) + '</option>'); });
    return '<section class="board audit-board"><div class="toolbar">' +
      '<div class="tbar-row"><b class="sec-h">접속 · 작업 기록</b><span class="hint">마스터 전용 · 누가 언제 들어와 나갔고, 어떤 값을 무엇에서 무엇으로 바꿨는지 전체 기록</span>' +
      '<span class="sp" style="margin-left:auto;display:flex;gap:6px"><button class="btn sm" data-act="audit-refresh">새로고침</button><button class="btn sm" data-act="audit-export">CSV 받기</button></span></div>' +
      '<div class="tbar-row audit-filters">' +
      '<input class="inp" type="date" id="auditFrom" data-act="audit-from" value="' + esc(a.from) + '" aria-label="시작일">' +
      '<span class="hint">~</span>' +
      '<input class="inp" type="date" id="auditTo" data-act="audit-to" value="' + esc(a.to) + '" aria-label="종료일">' +
      '<select class="inp" id="auditWho" data-act="audit-who" style="max-width:170px">' + whoOpts.join('') + '</select>' +
      '<select class="inp" id="auditVeh" data-act="audit-veh" style="max-width:210px">' + vehOpts.join('') + '</select>' +
      '<input class="inp grow" id="auditQ" data-act="audit-q" placeholder="이름 · 작업 · 필드 · 값 검색" value="' + esc(a.q) + '" autocomplete="off" style="min-width:160px">' +
      '</div></div>' +
      '<div id="auditBody">' + auditBodyHTML() + '</div></section>';
  }
  function exportAuditCSV() {
    var logs = auditFilterLogs(), sessions = auditFilterSessions();
    var rows = [['구분', '시각', '이름', '역할', '작업', '대상', '필드', '원래 값', '바뀐 값', '내용', '기기/기타']];
    sessions.forEach(function (s) {
      var st = sessionStatus(s);
      rows.push(['접속', kstFull(s.loginAt), s.name || '', s.role === 'master' ? '마스터' : '입력 담당자', '로그인', '', '', '', '', '마지막 활동 ' + kstFull(s.lastSeen) + (s.logoutAt ? ' · 나감 ' + kstFull(s.logoutAt) : '') + ' · 상태 ' + st.label, s.ua || '']);
    });
    logs.forEach(function (g) {
      rows.push(['작업', kstFull(g.ts), g.by || '', g.role === 'master' ? '마스터' : (g.role === 'sub' ? '입력 담당자' : ''), g.action || '', g.target || '', g.field || '', g.before || '', g.after || '', g.detail || '', g.kind || '']);
    });
    download('맥시멈모빌리티_접속_작업기록_' + S.today + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
    toast('접속·작업 기록 CSV를 저장했습니다 (' + logs.length + '건 · 접속 ' + sessions.length + '건)');
  }

  /* ============================================================
     모달 (문자 · 차량 · 보험 · 사진 · 범칙금 · 가져오기 · 미수 안내)
     ============================================================ */
  function openModal(m) { S.modal = m; renderModal(); afterRender(); if (m && m.type === 'insurance') { var ex = $('insExpire'); if (ex && !ex.value) recalcInsExpire(); } }
  function closeModal() { S.modal = null; var r = $('modal-root'); if (r) r.innerHTML = ''; }
  function mHead(title, sub) {
    return '<div class="m-head"><h3>' + title + (sub ? ' <span class="sub">' + sub + '</span>' : '') + '</h3><button class="x" data-act="modal-close" aria-label="닫기">✕</button></div>';
  }
  function mOverlay(inner, wide) {
    return '<div class="overlay" data-act="overlay-close"><div class="modal' + (wide ? ' wide' : '') + '">' + inner + '</div></div>';
  }

  function renderModal() {
    var root = $('modal-root'); if (!root) return;
    if (!S.modal) { if (root.innerHTML) root.innerHTML = ''; return; }
    var m = S.modal, html = '';
    if (m.type === 'sms') html = smsModalHTML(m);
    else if (m.type === 'vehicle') html = vehicleModalHTML(m);
    else if (m.type === 'insurance') html = insuranceModalHTML(m);
    else if (m.type === 'fine') html = fineEditModalHTML(m);
    else if (m.type === 'fineOcr') html = fineOcrModalHTML(m);
    else if (m.type === 'import') html = importModalHTML(m);
    else if (m.type === 'notices') html = noticesModalHTML(m);
    else if (m.type === 'photo') html = mOverlay('<div class="m-head"><h3>' + (m.meta ? (esc(m.meta.plate || '') + ' ' + tag(m.meta.cat || '사진', '') + ' <span class="sub">' + esc(m.meta.customer || '') + ' ' + esc(m.meta.date || '') + '</span>') : '사진') + '</h3><div class="row">' +
      (m.meta ? (m.localUrl
        ? '<a class="btn sm" href="' + esc(m.localUrl) + '" download="' + esc(m.meta.name || 'photo.jpg') + '">다운로드</a>'
        : '<button class="btn sm" data-act="photo-download" data-id="' + esc(m.fileId) + '" data-name="' + esc(m.meta.name || m.meta.cat || 'photo') + '">다운로드</button>') : '') +
      '<button class="x" data-act="modal-close" aria-label="닫기">✕</button></div></div>' +
      (m.localUrl ? '<img src="' + esc(m.localUrl) + '" style="width:100%;border-radius:8px" alt="사진">' : '<img data-photo="' + esc(m.fileId) + '" src="' + esc(S.photoURLs[m.fileId] || '') + '" style="width:100%;border-radius:8px" alt="사진">'), true);
    root.innerHTML = html;
  }

  function insuranceModalHTML(m) {
    var v = m.vehicle || {};
    var ins = v.insurance || {};
    var master = isMaster();
    var term = ins.term || (ins.startDate && ins.expireDate ? '직접입력' : '1년');
    var f = function (name, label, type, val, extra) {
      return '<div class="field"><label>' + label + '</label><input class="inp" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val === null || val === undefined ? '' : val) + '" ' + (extra || '') + '></div>';
    };
    return mOverlay(mHead('보험 정보 입력', esc(v.vehicleNo || '') + ' · ' + esc(v.customer || '')) +
      '<form id="fInsurance" autocomplete="off"><input type="hidden" name="vehicleId" value="' + esc(v.id || '') + '">' +
      '<div class="form-grid">' +
      f('insCompany', '보험사', 'text', ins.company, 'placeholder="예: 현대해상" list="insCompanyList"') +
      f('insType', '담보 · 상품 구분', 'text', ins.type, 'placeholder="예: 책임보험 / 유상운송 종합" list="insTypeList"') +
      '<div class="field"><label>가입 기간</label><select class="inp" name="insTerm" id="insTerm" data-act="ins-recalc"><option ' + (term === '1년' ? 'selected' : '') + '>1년</option><option ' + (term === '6개월' ? 'selected' : '') + '>6개월</option><option ' + (term === '3개월' ? 'selected' : '') + '>3개월</option><option ' + (term === '직접입력' ? 'selected' : '') + '>직접입력</option></select></div>' +
      f('insStart', '가입 시작일', 'date', ins.startDate || v.startDate || S.today, 'id="insStart" data-act="ins-recalc"') +
      f('insExpire', '보험 만기일', 'date', ins.expireDate, 'id="insExpire"') +
      f('insPremium', '실제 결제된 보험료(원) — 가입기간 전체', 'number', ins.premium || '', 'step="100" min="0" placeholder="예: 320000"') +
      f('insPayDate', '보험료 결제일', 'date', ins.payDate, '') +
      '<div class="field"><label>납입 방식</label><select class="inp" name="insPayMethod"><option ' + (!ins.payMethod || ins.payMethod === '일시납' ? 'selected' : '') + '>일시납</option><option ' + (ins.payMethod === '분납·월납' ? 'selected' : '') + '>분납·월납</option></select></div>' +
      f('insPayMethodDetail', '결제 수단 · 카드/계좌 메모', 'text', ins.payMethodDetail, 'placeholder="예: 신한카드 일시불"') +
      (master ? f('purchaseCost', '차량 매입·할부 원가(원, 선택)', 'number', v.purchaseCost || '', 'step="100" min="0" placeholder="비우면 0"') : '') +
      f('insAgeLimit', '연령한정(만 세 이상, 선택)', 'number', ins.ageLimit, '') +
      f('inspectionDue', '정기(환경)검사 만기일', 'date', v.inspectionDue) +
      f('regCertNo', '사용신고필증 번호', 'text', v.regCertNo, 'placeholder="예: 서울송파-1234"') +
      '</div>' +
      '<datalist id="insTypeList"><option>책임보험</option><option>유상운송 종합</option><option>비유상 종합·책임</option><option>유상운송(1인)</option><option>기타</option></datalist>' +
      '<datalist id="insCompanyList"><option>현대해상</option><option>삼성화재</option><option>DB손해보험</option><option>KB손해보험</option><option>메리츠화재</option><option>한화손해보험</option><option>캐롯손해보험</option></datalist>' +
      '<div class="field mt8"><label>보험 메모</label><input class="inp" name="insMemo" value="' + esc(ins.memo || '') + '" placeholder="예: 1년 일시납 · 26년 1월 5일 만기"></div>' +
      '<div class="hint mt8">' + (master ? '저장하면 수익·마진에서 이 보험료가 원가로 차감됩니다.' : '저장하면 보험·만기 목록에 바로 반영됩니다.') + '</div>' +
      '<div class="row mt12"><button class="btn primary lg" type="submit">보험 정보 저장</button><button class="btn ghost" type="button" data-act="modal-close">취소</button></div></form>', true);
  }

  function smsModalHTML(m) {
    var cfg = (S.data.settings && S.data.settings.sms) || {};
    var hasApi = !!(cfg.apiKey && cfg.apiSecret && cfg.sender);
    return mOverlay(mHead('문자 안내') +
      '<div class="fchips mb8">' + m.templates.map(function (t, i) { return '<button class="fchip ' + (i === m.tplIdx ? 'on' : '') + '" data-act="sms-tpl" data-id="' + i + '">' + esc(t.label) + '</button>'; }).join('') + '</div>' +
      '<div class="field"><label>받는 번호</label><input class="inp" id="smsTo" value="' + esc(m.to || '') + '" placeholder="010-0000-0000"></div>' +
      '<div class="field mt8"><label>문자 내용 (자유롭게 수정)</label><textarea class="inp" id="smsBody" style="min-height:130px">' + esc(m.text || '') + '</textarea></div>' +
      '<div class="row mt12">' +
      '<button class="btn primary lg" data-act="sms-open-app">문자앱으로 보내기</button>' +
      '<button class="btn" data-act="sms-copy">문구 복사</button>' +
      (hasApi ? '<button class="btn" data-act="sms-send">웹 즉시 발송</button>' : '<span class="hint">웹 발송: 설정에 문자 API 키를 넣으면 열립니다</span>') +
      '</div>' +
      '<div class="hint mt8">[문자앱으로 보내기]는 이 기기의 기본 문자앱을 열어 번호·내용을 채워줍니다(0원). PC에서는 [문구 복사] 후 문자앱에 붙여넣으세요.</div>' +
      '<div id="smsResult" class="mt8"></div>');
  }

  function vehicleModalHTML(m) {
    var v = m.vehicle || {};
    var isNew = !v.id;
    var ins = v.insurance || {};
    var f = function (name, label, type, val, extra) {
      return '<div class="field"><label>' + label + '</label><input class="inp" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val === null || val === undefined ? '' : val) + '" ' + (extra || '') + '></div>';
    };
    var opt = function (name, label, list, cur) {
      return '<div class="field"><label>' + label + '</label><select class="inp" name="' + name + '">' + list.map(function (x) { return '<option value="' + esc(x) + '" ' + (x === cur ? 'selected' : '') + '>' + esc(x || '-') + '</option>'; }).join('') + '</select></div>';
    };
    var opCur = v.status || '운행중';
    var opList = OP_STATUS.slice();
    if (!opList.some(function (o) { return o.v === opCur; })) opList.push({ v: opCur, label: opCur });
    var statusSel = '<div class="field"><label>운영 상태</label><select class="inp" name="status">' + opList.map(function (o) { return '<option value="' + esc(o.v) + '"' + (o.v === opCur ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select></div>';
    var ptCur = v.payType || '';
    var paySel = '<div class="field"><label>납부 방식</label><select class="inp" name="payType">' + [['', '후불 주납 (기본 · 입금기간 7일)'], ['후불주납', '후불 주납 (입금기간 7일)'], ['후불일납', '후불 일납 (입금기간 1일)'], ['선불월납', '선불 월납 (선불 만기일까지 정상)']].map(function (x) { return '<option value="' + x[0] + '"' + (ptCur === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>';
    return mOverlay(mHead((isNew ? '차량 · 계약 등록' : '차량 · 계약 수정'), esc(v.vehicleNo || '')) +
      '<form id="fVehicle" autocomplete="off"><input type="hidden" name="id" value="' + esc(v.id || '') + '">' +
      '<div class="m-section">차량</div><div class="form-grid">' +
      f('vehicleNo', '차량번호 *', 'text', v.vehicleNo, 'required placeholder="예: 1다7 1935"') +
      f('model', '차종', 'text', v.model, 'placeholder="예: PCX 125"') +
      f('year', '연식', 'text', v.year, 'placeholder="예: 2021"') +
      f('cc', '배기량(cc)', 'number', v.cc) +
      f('vin', '차대번호(VIN)', 'text', v.vin) +
      f('regCertNo', '사용신고필증 번호', 'text', v.regCertNo, 'placeholder="예: 서울송파-1234"') +
      '</div><div class="m-section">고객(현재 임차인)</div><div class="form-grid">' +
      f('customer', '고객명', 'text', v.customer) + f('phone', '연락처', 'text', v.phone, 'placeholder="010-0000-0000"') +
      f('birth', '생년월일', 'text', v.birth, 'placeholder="예: 1990-05-01"') + f('licenseNo', '운전면허번호', 'text', v.licenseNo) +
      f('emergency', '비상연락처', 'text', v.emergency) + f('address', '주소지', 'text', v.address) +
      '</div><div class="m-section">계약</div><div class="form-grid">' +
      opt('planType', '계약방식', ['렌탈', '리스'], v.planType || '렌탈') +
      statusSel +
      f('startDate', '계약시작일', 'date', v.startDate) +
      f('dailyRate', '일요금(원)', 'number', v.dailyRate, 'step="100" min="0"') +
      '<div class="field"><label>입금예외</label><select class="inp" name="payExempt"><option value="" ' + (!v.payExempt ? 'selected' : '') + '>없음</option><option ' + (v.payExempt === '면제' ? 'selected' : '') + '>면제</option><option ' + (v.payExempt === '무료' ? 'selected' : '') + '>무료</option><option ' + (v.payExempt === '입금불필요' ? 'selected' : '') + '>입금불필요</option></select></div>' +
      paySel +
      f('payDueDate', '다음 입금일 · 선불 만기일 (입금 커버일, 선택)', 'date', v.payDueDate) +
      f('depositOverride', '계약금 약정액 직접입력(선택)', 'number', v.depositOverride, 'placeholder="비우면 일요금×7×주수"') +
      f('depositAmount', '보증금(예치금) 실수령액(원)', 'number', v.depositAmount, 'step="100" min="0" placeholder="예: 350000"') +
      f('inspectionDue', '정기(환경)검사 만기일', 'date', v.inspectionDue) +
      f('mileageIn', '인수 주행거리(km)', 'number', v.mileageIn, 'min="0" step="1"') +
      f('mileageOut', '반납 주행거리(km)', 'number', v.mileageOut, 'min="0" step="1"') +
      f('coverageOverride', '커버리지 종료일 직접입력(선택)', 'date', v.coverageOverride) +
      f('endOverride', '약정 종료일 직접입력(선택)', 'date', v.endOverride) +
      '</div><div class="field mt8"><label>차량 메모 (특이사항 · 여러 줄)</label><textarea class="inp" name="notes" style="min-height:70px">' + esc(v.notes || '') + '</textarea></div>' +
      '<div class="m-section">보험 가입 내역 <button class="btn sm" type="button" data-act="edit-insurance" data-id="' + esc(v.id || '') + '">기간·보험료 상세 입력</button></div><div class="form-grid">' +
      f('insCompany', '보험사', 'text', ins.company, 'placeholder="예: 현대해상"') +
      opt('insType', '보험유형', ['', '책임보험', '유상운송 종합', '배달 유상운송종합', '비유상종합/책임', '기타'], ins.type || '') +
      f('insAgeLimit', '연령한정(만 세 이상)', 'number', ins.ageLimit, 'placeholder="예: 21"') +
      f('insDaeMul', '대물 한도(원)', 'number', ins.daeMul, 'placeholder="예: 10000000"') +
      f('insExpire', '보험 만기일', 'date', ins.expireDate) +
      f('insDaeIn', '대인 한도', 'text', ins.daeIn || '대인1(법정)·대인2(무한)') +
      f('insPremium', '실제 결제된 보험료(원)', 'number', ins.premium, 'step="100" min="0"') +
      f('insMemo', '보험 메모', 'text', ins.memo) +
      '</div><div class="field mt8"><label>차량 매입·할부 원가(원, 선택)</label><input class="inp" name="purchaseCost" type="number" step="100" min="0" value="' + esc(v.purchaseCost || '') + '"></div>' +
      (isNew ? '' : '<div class="hint mt8">고객명 또는 계약시작일을 바꾸면 기존 계약은 이력으로 닫히고 새 계약이 시작됩니다.</div>') +
      '<div class="row mt16"><button class="btn primary lg" type="submit">저장</button><button class="btn ghost" type="button" data-act="modal-close">취소</button>' +
      (isNew ? '' : '<button class="btn danger" type="button" style="margin-left:auto" data-act="vehicle-delete" data-id="' + esc(v.id || '') + '">차량 삭제</button>') + '</div></form>', true);
  }

  function fineEditModalHTML(m) {
    var f = m.fine || {};
    var v = f.vehicleId ? S.calc.byId[f.vehicleId] : null;
    var st = f.status || '미납';
    return mOverlay(mHead('범칙금·과태료 수정', esc((v ? v.v.vehicleNo + ' · ' + (v.v.customer || '') : (f.vehicleNo || '')) || '')) +
      '<form id="fFineEdit" autocomplete="off"><input type="hidden" name="id" value="' + esc(f.id || '') + '">' +
      '<div class="form-grid">' +
      '<div class="field"><label>위반일시</label><input class="inp" name="violationAt" value="' + esc(f.violationAt || '') + '" placeholder="2026-12-15 14:30"></div>' +
      '<div class="field"><label>금액(원)</label><input class="inp" type="number" name="amount" step="100" value="' + esc(f.amount || '') + '" required></div>' +
      '<div class="field grow"><label>위반내용</label><input class="inp" name="description" value="' + esc(f.description || '') + '"></div>' +
      '<div class="field grow"><label>위반장소</label><input class="inp" name="location" value="' + esc(f.location || '') + '"></div>' +
      '<div class="field"><label>납부기한</label><input class="inp" type="date" name="dueDate" value="' + esc(f.dueDate || '') + '"></div>' +
      '<div class="field"><label>처리 상태</label><select class="inp" name="status"><option value="미납"' + (st === '미납' ? ' selected' : '') + '>미납</option><option value="납부완료"' + (st === '납부완료' ? ' selected' : '') + '>납부완료</option><option value="보증금차감"' + (st === '보증금차감' ? ' selected' : '') + '>보증금차감</option></select></div>' +
      '<div class="field"><label>고지서번호</label><input class="inp" name="noticeNo" value="' + esc(f.noticeNo || '') + '"></div>' +
      '<div class="field"><label>메모</label><input class="inp" name="memo" value="' + esc(f.memo || '') + '"></div>' +
      '</div>' +
      '<label class="checkrow mt8"><input type="checkbox" name="deductDeposit" ' + (f.deductDeposit ? 'checked' : '') + '> 보증금/미수금 차감 등록</label>' +
      '<div class="row mt12"><button class="btn primary" type="submit">저장</button><button class="btn ghost" type="button" data-act="modal-close">취소</button></div></form>');
  }

  function fineOcrModalHTML(m) {
    return mOverlay(mHead('고지서 OCR 인식 결과', esc(m.plate || '')) + fineConfirmFormHTML(S.fineOCR.parsed || {}), true);
  }

  function noticesModalHTML(m) {
    var s = S.data.settings || {};
    var sign = s.companyName || '맥시멈모빌리티';
    var tel = s.companyPhone || '1688-5478';
    var rows = S.calc.rows.filter(function (r) { return r.statusKey === 'danger'; }).sort(function (a, b) { return (b.unpaidShown || 0) - (a.unpaidShown || 0); });
    var total = rows.reduce(function (a, r) { return a + (r.unpaidShown || 0); }, 0);
    var items = rows.map(function (r, i) {
      var v = r.v;
      var why = (r.status === '입금 기록 없음') ? '입금 내역이 확인되지 않아' : (won(r.unpaidShown) + '원(연체 ' + r.overdueDays + '일)이 확인되어');
      var text = '[' + sign + '] ' + (v.customer || '고객') + '님 안녕하세요. ' + v.vehicleNo + ' 차량 ' + why + ' 안내드립니다. 확인 후 입금 부탁드립니다. 문의 ' + tel;
      return '<div class="notice-item" data-veh="' + esc(v.id) + '"><div class="n-head"><b>' + esc(v.vehicleNo) + ' · ' + esc(v.customer || '') + '</b><span class="red" style="font-weight:800">' + wonW(r.unpaidShown || 0) + '</span>' +
        '<div class="row"><button class="btn sm" data-act="notice-copy" data-id="' + i + '">복사</button>' +
        '<a class="btn sm primary" href="' + esc(smsHref(v.phone || '', text)) + '">문자앱 열기</a></div></div>' +
        '<textarea class="inp" id="noticeTxt_' + i + '">' + esc(text) + '</textarea></div>';
    }).join('');
    return mOverlay(mHead('미수 안내 일괄 발송 준비', '미수 ' + rows.length + '대 · 합계 ' + wonW(total)) +
      (rows.length ? '<div class="row mb8"><span class="hint">문구를 확인·수정한 뒤 복사하거나 각자 문자앱을 열어 보내세요. 자동 발송은 하지 않습니다.</span><span style="margin-left:auto"><button class="btn primary sm" data-act="notices-copy-all">전체 문구 복사</button></span></div>' + items
        : '<div class="empty">미수 관리 중인 차량이 없습니다.</div>'), true);
  }

  /* ============================================================
     6) 대량 운영 도구 — CSV / 엑셀 일괄 업로드
     ============================================================ */
  var VEH_ALIAS = [
    ['vehicleNo', ['차량번호', '번호판', '차번', '차량', 'vehicleNo', 'plate']],
    ['customer', ['임차인', '임차인명', '고객명', '고객', '성명', '이름', '라이더명', '기사명', 'customer', 'name']],
    ['phone', ['연락처', '전화번호', '전화', '휴대폰', '폰', 'phone', 'tel']],
    ['planType', ['계약방식', '계약종류', '계약형태', '방식', 'planType']],
    ['status', ['운영상태', '상태', 'status']],
    ['startDate', ['계약시작일', '시작일', '계약일', 'startDate']],
    ['dailyRate', ['일요금', '일대여료', '일요금액', 'dailyRate', '요금']],
    ['model', ['차종', '모델', '기종', 'model']],
    ['year', ['연식', '년식', 'year']],
    ['endOverride', ['계약만기일', '만기일', '종료일', '약정종료일', 'endOverride', 'endDate']],
    ['insExpire', ['보험만기일', '보험만기', '보험종료일', 'insExpire']],
    ['insCompany', ['보험사', '보험회사']],
    ['insPremium', ['보험료', '보험비']],
    ['inspectionDue', ['환경검사만기일', '환경검사', '정기검사만기일', '정기검사', '검사만기일']],
    ['notes', ['특이사항', '메모', '비고', 'notes', 'note']],
    ['depositAmount', ['보증금', '예치금', '보증금실수령액']],
    ['payType', ['납부방식', 'payType']],
    ['payDueDate', ['다음입금일', '입금커버일', '선불만기일', 'payDueDate']]
  ];
  var FINE_ALIAS = [
    ['violationAt', ['위반일시', '위반일', '날짜', '일자', '일시', 'date', 'violationAt']],
    ['vehicleNo', ['차량번호', '번호판', '차번', 'plate']],
    ['amount', ['금액', '과태료', '범칙금', 'amount']],
    ['description', ['내용', '위반내용', '위반', '사유', 'description']],
    ['location', ['장소', '위반장소', 'location']],
    ['dueDate', ['납부기한', '납기', 'dueDate']],
    ['status', ['상태', '처리', '처리상태', 'status']],
    ['memo', ['메모', '비고', 'memo']]
  ];
  function mapped(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function normH(h) { return String(h === null || h === undefined ? '' : h).replace(/\(.*?\)/g, '').replace(/[\s_\-]/g, '').toLowerCase(); }
  function mapHeaders(headers, aliasDefs) {
    var norm = headers.map(normH);
    var out = headers.map(function () { return ''; });
    aliasDefs.forEach(function (def) {
      var al = def[1].map(function (a) { return a.toLowerCase(); });
      for (var i = 0; i < norm.length; i++) { if (out[i]) continue; if (al.indexOf(norm[i]) >= 0) { out[i] = def[0]; break; } }
    });
    for (var i2 = 0; i2 < norm.length; i2++) {
      if (out[i2] || !norm[i2]) continue;
      var best = '', bestLen = 0;
      aliasDefs.forEach(function (def) {
        if (out.indexOf(def[0]) >= 0) return;
        def[1].forEach(function (a) { a = a.toLowerCase(); if (a.length >= 2 && norm[i2].indexOf(a) >= 0 && a.length > bestLen) { best = def[0]; bestLen = a.length; } });
      });
      if (best) out[i2] = best;
    }
    return out;
  }
  function parseDateLoose(v) {
    if (v === undefined || v === null) return '';
    var s = String(v).trim(); if (!s) return '';
    if (/^\d{5}(\.\d+)?$/.test(s)) { var n = Math.floor(Number(s)); if (n > 20000 && n < 80000) return DT.addDays('1899-12-30', n); }
    s = s.replace(/[.\/]/g, '-');
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    var m2 = s.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m2) return m2[1] + '-' + m2[2] + '-' + m2[3];
    return '';
  }
  function parseNumLoose(v) {
    if (v === undefined || v === null || v === '') return null;
    if (typeof v === 'number') return isNaN(v) ? null : v;
    var s = String(v).replace(/,/g, '').replace(/[^0-9.\-]/g, '');
    if (s === '' || s === '-') return null;
    var n = Number(s); return isNaN(n) ? null : n;
  }
  function normStatusLoose(s) {
    var t = String(s || '').trim(); if (!t) return '';
    if (/운행|대여|정상/.test(t)) return '운행중';
    if (/공차|대기/.test(t)) return '공차';
    if (/정비|수리/.test(t)) return '수리중';
    if (/사고/.test(t)) return '사고·보험처리중';
    if (/연체회수/.test(t)) return '연체회수';
    if (/반납/.test(t)) return '반납완료';
    return '';
  }
  function parseCSVText(text) {
    if (!text) return [];
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var first = text.split(/\r?\n/)[0] || '';
    var delim = (first.indexOf('\t') >= 0 && first.indexOf(',') < 0) ? '\t' : ((first.indexOf(';') >= 0 && first.indexOf(',') < 0) ? ';' : ',');
    var rows = [], row = [], cur = '', inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQ) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; }
      else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); cur = ''; rows.push(row); row = []; }
      else if (ch === '\r') { }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }
  function u16(dv, o) { return dv.getUint16(o, true); }
  function u32(dv, o) { return dv.getUint32(o, true); }
  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('이 브라우저에서는 엑셀(.xlsx)을 읽을 수 없습니다. CSV로 저장해 올려주세요.');
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function parseXlsxBuffer(buf) {
    var u8 = new Uint8Array(buf), dv = new DataView(buf);
    var eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 65536); i--) { if (u32(dv, i) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('엑셀(.xlsx) 파일 형식이 아닙니다');
    var count = u16(dv, eocd + 10), cdOff = u32(dv, eocd + 16);
    var entries = {}, p = cdOff;
    for (var k = 0; k < count; k++) {
      if (u32(dv, p) !== 0x02014b50) break;
      var method = u16(dv, p + 10), compSize = u32(dv, p + 20), nameLen = u16(dv, p + 28), extraLen = u16(dv, p + 30), cmtLen = u16(dv, p + 32), lho = u32(dv, p + 42);
      var nm = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen));
      entries[nm] = { method: method, compSize: compSize, lho: lho };
      p += 46 + nameLen + extraLen + cmtLen;
    }
    async function readEntry(name) {
      var e = entries[name]; if (!e) return null;
      var lh = e.lho; if (u32(dv, lh) !== 0x04034b50) throw new Error('엑셀 파일 헤더 오류');
      var nl = u16(dv, lh + 26), el = u16(dv, lh + 28);
      var start = lh + 30 + nl + el; var data = u8.subarray(start, start + e.compSize);
      if (e.method === 0) return data;
      if (e.method === 8) return inflateRaw(data);
      throw new Error('지원하지 않는 엑셀 압축 방식');
    }
    var shared = [];
    var ssBytes = await readEntry('xl/sharedStrings.xml');
    if (ssBytes) {
      var ssx = new DOMParser().parseFromString(new TextDecoder().decode(ssBytes), 'application/xml');
      Array.prototype.forEach.call(ssx.getElementsByTagName('si'), function (si) {
        var ts = si.getElementsByTagName('t'); var s = '';
        for (var j = 0; j < ts.length; j++) s += ts[j].textContent;
        shared.push(s);
      });
    }
    var sheetNames = Object.keys(entries).filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); }).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
    if (!sheetNames.length) throw new Error('엑셀 시트를 찾지 못했습니다');
    var sxBytes = await readEntry(sheetNames[0]);
    var sx = new DOMParser().parseFromString(new TextDecoder().decode(sxBytes), 'application/xml');
    var rowEls = sx.getElementsByTagName('row'); var rows = [];
    for (var r = 0; r < rowEls.length; r++) {
      var cells = rowEls[r].getElementsByTagName('c'); var arr = [];
      for (var c = 0; c < cells.length; c++) {
        var ce = cells[c]; var ref = ce.getAttribute('r') || ''; var col = 0;
        for (var q = 0; q < ref.length; q++) { var ch = ref.charCodeAt(q); if (ch >= 65 && ch <= 90) col = col * 26 + (ch - 64); else break; }
        col = Math.max(0, col - 1);
        var t = ce.getAttribute('t') || ''; var val = '';
        if (t === 's') { var vi = ce.getElementsByTagName('v')[0]; val = vi ? (shared[Number(vi.textContent)] || '') : ''; }
        else if (t === 'inlineStr') { var its = ce.getElementsByTagName('t'); for (var z = 0; z < its.length; z++) val += its[z].textContent; }
        else { var vv = ce.getElementsByTagName('v')[0]; val = vv ? vv.textContent : ''; }
        arr[col] = val;
      }
      for (var f = 0; f < arr.length; f++) if (arr[f] === undefined) arr[f] = '';
      rows.push(arr);
    }
    return rows.filter(function (rr) { return rr.some(function (cc) { return String(cc).trim() !== ''; }); });
  }

  function buildVehiclePreview(objects) {
    return objects.map(function (o, idx) {
      var plate = String(o.vehicleNo || '').trim();
      var p = { _idx: idx, vehicleNo: plate, customer: String(o.customer || '').trim(), phone: String(o.phone || '').trim(), planType: /리스/.test(String(o.planType || '')) ? '리스' : (/렌탈/.test(String(o.planType || '')) ? '렌탈' : ''), status: normStatusLoose(o.status), startDate: parseDateLoose(o.startDate), dailyRate: parseNumLoose(o.dailyRate), model: String(o.model || '').trim(), year: String(o.year || '').trim(), endOverride: parseDateLoose(o.endOverride), insExpire: parseDateLoose(o.insExpire), insCompany: String(o.insCompany || '').trim(), insPremium: parseNumLoose(o.insPremium), inspectionDue: parseDateLoose(o.inspectionDue), notes: String(o.notes || '').trim(), depositAmount: parseNumLoose(o.depositAmount), payType: String(o.payType || '').trim(), payDueDate: parseDateLoose(o.payDueDate), action: '신규', err: '', existingId: null, data: o };
      if (!plate) { p.err = (idx + 2) + '행: 차량번호가 없습니다'; return p; }
      if (o.startDate !== undefined && String(o.startDate).trim() !== '' && !p.startDate) { p.err = (idx + 2) + '행: 계약시작일 형식을 읽을 수 없습니다 (' + o.startDate + ')'; return p; }
      if (o.dailyRate !== undefined && String(o.dailyRate).trim() !== '' && p.dailyRate === null) { p.err = (idx + 2) + '행: 일요금이 숫자가 아닙니다 (' + o.dailyRate + ')'; return p; }
      var ex = S.data.vehicles.filter(function (v) { return normPlate(v.vehicleNo) === normPlate(plate); })[0];
      p.existingId = ex ? ex.id : null; p.action = ex ? '갱신' : '신규';
      return p;
    });
  }
  function buildFinePreview(objects) {
    return objects.map(function (o, idx) {
      var p = { _idx: idx, vehicleNo: String(o.vehicleNo || '').trim(), violationAt: String(o.violationAt || '').trim(), amount: parseNumLoose(o.amount), description: String(o.description || '').trim(), location: String(o.location || '').trim(), dueDate: parseDateLoose(o.dueDate) || String(o.dueDate || '').trim(), status: String(o.status || '').trim(), memo: String(o.memo || '').trim(), err: '' };
      if (!p.vehicleNo) { p.err = (idx + 2) + '행: 차량번호가 없습니다'; return p; }
      if (p.amount === null || p.amount <= 0) { p.err = (idx + 2) + '행: 금액이 없거나 숫자가 아닙니다'; return p; }
      if (!p.description) p.description = '위반';
      if (!p.dueDate) p.dueDate = '';
      return p;
    });
  }

  function applyVehicleImport() {
    var prev = S.imp.preview.filter(function (p) { return !p.err; });
    var ops = [], nNew = 0, nUpd = 0;
    prev.forEach(function (p) {
      var o = p.data;
      var insFields = {}, hasIns = false;
      if (mapped(o, 'insCompany')) { insFields.company = p.insCompany; hasIns = true; }
      if (mapped(o, 'insExpire')) { insFields.expireDate = p.insExpire; hasIns = true; }
      if (mapped(o, 'insPremium')) { insFields.premium = p.insPremium || 0; hasIns = true; }
      var ex = p.existingId ? S.data.vehicles.filter(function (v) { return v.id === p.existingId; })[0] : null;
      if (ex) {
        var patch = {};
        if (mapped(o, 'vehicleNo')) patch.vehicleNo = p.vehicleNo;
        if (mapped(o, 'customer')) patch.customer = p.customer;
        if (mapped(o, 'phone')) patch.phone = p.phone;
        if (mapped(o, 'planType') && p.planType) patch.planType = p.planType;
        if (mapped(o, 'status') && p.status) patch.status = p.status;
        if (mapped(o, 'startDate')) patch.startDate = p.startDate || null;
        if (mapped(o, 'dailyRate')) patch.dailyRate = p.dailyRate || 0;
        if (mapped(o, 'model')) patch.model = p.model;
        if (mapped(o, 'year')) patch.year = p.year;
        if (mapped(o, 'endOverride')) patch.endOverride = p.endOverride || null;
        if (mapped(o, 'inspectionDue')) patch.inspectionDue = p.inspectionDue || '';
        if (mapped(o, 'notes')) patch.notes = p.notes;
        if (mapped(o, 'depositAmount')) patch.depositAmount = p.depositAmount || 0;
        if (mapped(o, 'payType')) patch.payType = p.payType;
        if (mapped(o, 'payDueDate')) patch.payDueDate = p.payDueDate || null;
        if (hasIns) patch.insurance = Object.assign({}, ex.insurance || {}, insFields);
        ops.push({ type: 'vehicle.update', id: ex.id, patch: patch });
        var custChanged = mapped(o, 'customer') && p.customer && p.customer !== (ex.customer || '');
        var startChanged = mapped(o, 'startDate') && p.startDate && p.startDate !== (ex.startDate || null);
        if ((custChanged || startChanged) && p.customer && (p.startDate || ex.startDate)) {
          var contracts = JSON.parse(JSON.stringify(ex.contracts || []));
          var ns = p.startDate || ex.startDate;
          contracts.forEach(function (c) { if (!c.end && c.start <= ns) c.end = ns > c.start ? DT.addDays(ns, -1) : S.today; });
          contracts.push({ id: uid('c'), customer: p.customer, phone: p.phone || ex.phone || '', start: ns, end: null });
          ops.push({ type: 'contracts.set', vehicleId: ex.id, contracts: contracts });
        }
        nUpd++;
      } else {
        var nv = {
          id: uid('v'), vehicleNo: p.vehicleNo, model: p.model || '', year: p.year || '', cc: '', vin: '', customer: p.customer || '', phone: p.phone || '', birth: '',
          address: '', licenseNo: '', emergency: '', planType: p.planType || '렌탈', status: p.status || '운행중', startDate: p.startDate || null, dailyRate: p.dailyRate || 0,
          payExempt: '', memo: '', notes: p.notes || '', photos: [], createdAt: DT.nowISO(),
          insurance: Object.assign({ company: '', type: '', ageLimit: null, daeIn: '대인1(법정)·대인2(무한)', daeMul: null, expireDate: '', memo: '' }, insFields),
          contracts: (p.startDate && p.customer) ? [{ id: uid('c'), customer: p.customer, phone: p.phone || '', start: p.startDate, end: null }] : []
        };
        if (p.endOverride) nv.endOverride = p.endOverride;
        if (p.inspectionDue) nv.inspectionDue = p.inspectionDue;
        if (p.depositAmount !== null) nv.depositAmount = p.depositAmount;
        if (p.payType) nv.payType = p.payType;
        if (p.payDueDate) nv.payDueDate = p.payDueDate;
        ops.push({ type: 'vehicle.add', vehicle: nv });
        nNew++;
      }
    });
    if (!ops.length) { toast('반영할 행이 없습니다'); return; }
    commit({ type: 'batch', ops: ops, log: { action: 'CSV·엑셀 일괄 업로드(차량)', target: prev.length + '행', detail: '신규 ' + nNew + ' · 갱신 ' + nUpd } });
    S.imp = null; closeModal();
    toast('차량 ' + prev.length + '행을 반영했습니다 (신규 ' + nNew + ' · 갱신 ' + nUpd + ')');
  }
  function applyFineImport() {
    var prev = S.imp.preview.filter(function (p) { return !p.err; });
    var ops = [];
    prev.forEach(function (p) {
      var v = S.data.vehicles.filter(function (x) { return normPlate(x.vehicleNo) === normPlate(p.vehicleNo); })[0];
      var st = /납부완료|완납/.test(p.status) ? '납부완료' : (/차감|보증금/.test(p.status) ? '보증금차감' : '미납');
      ops.push({ type: 'fine.add', fine: { id: uid('fn'), createdAt: DT.nowISO(), createdBy: S.name, vehicleId: v ? v.id : null, vehicleNo: v ? v.vehicleNo : p.vehicleNo, violationAt: p.violationAt || S.today, amount: p.amount, description: p.description, location: p.location, dueDate: p.dueDate, noticeNo: '', serialNo: '', matchedName: v ? (v.customer || '') : '', matchedPhone: v ? (v.phone || '') : '', matchedContractId: null, deductDeposit: st === '보증금차감', status: st, memo: p.memo, photoFileIds: [], photoNames: [] } });
    });
    if (!ops.length) { toast('반영할 행이 없습니다'); return; }
    commit({ type: 'batch', ops: ops, log: { action: 'CSV·엑셀 일괄 업로드(범칙금)', target: prev.length + '행', detail: '범칙금·과태료 ' + prev.length + '건' } });
    S.imp = null; closeModal();
    toast('범칙금·과태료 ' + prev.length + '건을 반영했습니다');
  }
  function importModalHTML(m) {
    var imp = S.imp || (S.imp = { type: 'vehicle', fileName: '', headers: [], objects: [], preview: [], error: '', busy: false });
    var isV = imp.type !== 'fine';
    var prev = imp.preview || [];
    var okN = prev.filter(function (p) { return !p.err; }).length;
    var newN = prev.filter(function (p) { return !p.err && p.action === '신규'; }).length;
    var updN = prev.filter(function (p) { return !p.err && p.action === '갱신'; }).length;
    var errN = prev.filter(function (p) { return !!p.err; }).length;
    var head = '<div class="imp-top">' +
      '<div class="field"><label>가져올 항목</label><select class="inp" id="impType" data-act="imp-type" style="min-width:140px"><option value="vehicle"' + (isV ? ' selected' : '') + '>차량 · 계약</option><option value="fine"' + (!isV ? ' selected' : '') + '>범칙금 · 과태료</option></select></div>' +
      '<button class="btn sm" data-act="imp-template">' + (isV ? '차량' : '범칙금') + ' 양식 CSV 받기</button>' +
      '<span class="hint">CSV(UTF-8/EUC-KR) · 엑셀(.xlsx) 첫 시트 지원 · 첫 줄이 제목</span>' +
      '</div>' +
      '<div class="dropzone sm" data-drop="import">' +
      '<div class="dz-t">' + (imp.fileName ? ('선택: ' + esc(imp.fileName)) : '파일을 선택하거나 여기에 끌어다 놓으세요') + '</div>' +
      '<div class="hint">' + (isV ? '차량번호가 같으면 기존 차량을 갱신하고 없으면 신규 등록합니다.' : '차량번호로 차량을 자동 연결합니다.') + '</div>' +
      '<label class="btn primary sm mt8" style="cursor:pointer">파일 선택<input type="file" id="impFile" data-act="import-file" accept=".csv,.tsv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:none"></label>' +
      '</div>';
    var err = imp.error ? '<div class="mt8 red" style="font-weight:700">' + esc(imp.error) + '</div>' : '';
    var body = '';
    if (prev.length) {
      body = '<div class="imp-sum"><span>총 <b>' + prev.length + '</b>행</span><span>반영 가능 <b>' + okN + '</b></span>' +
        (isV ? '<span>신규 <b>' + newN + '</b></span><span>갱신 <b>' + updN + '</b></span>' : '') +
        (errN ? '<span class="red">오류 <b>' + errN + '</b></span>' : '') + '</div>' +
        '<div class="table-wrap"><table class="t" style="min-width:' + (isV ? 760 : 600) + 'px"><thead><tr>' +
        (isV ? '<th>판정</th><th>차량번호</th><th>임차인</th><th>연락처</th><th>차종·연식</th><th>방식</th><th>계약시작</th><th class="num">일요금</th><th>보험만기</th><th>메모</th>'
          : '<th>판정</th><th>차량번호</th><th>위반일</th><th>내용</th><th class="num">금액</th><th>납부기한</th>') +
        '</tr></thead><tbody>' +
        prev.slice(0, 30).map(function (p) {
          var cells;
          if (p.err) cells = '<td>' + tag('오류', 'danger') + '</td><td colspan="' + (isV ? 9 : 5) + '" class="wrap">' + esc(p.err) + '</td>';
          else if (isV) cells = '<td>' + tag(p.action, p.action === '갱신' ? '' : 'ok') + '</td><td><b>' + esc(p.vehicleNo) + '</b></td><td>' + esc(p.customer || '') + '</td><td>' + esc(p.phone || '') + '</td><td>' + esc((p.model || '') + (p.year ? ' · ' + p.year : '')) + '</td><td>' + esc(p.planType || '') + '</td><td>' + esc(p.startDate || '') + '</td><td class="num">' + (p.dailyRate ? won(p.dailyRate) : '') + '</td><td>' + esc(p.insExpire || '') + '</td><td class="wrap">' + esc(p.notes || '') + '</td>';
          else cells = '<td>' + tag('반영', 'ok') + '</td><td><b>' + esc(p.vehicleNo || '') + '</b></td><td>' + esc(p.violationAt || '') + '</td><td class="wrap">' + esc(p.description || '') + '</td><td class="num">' + won(p.amount || 0) + '</td><td>' + esc(p.dueDate || '') + '</td>';
          return '<tr>' + cells + '</tr>';
        }).join('') + '</tbody></table></div>' +
        (prev.length > 30 ? '<div class="hint mt8">앞 30행만 미리보기 — 반영은 ' + prev.length + '행 전체에 적용됩니다.</div>' : '') +
        '<div class="row mt12"><button class="btn primary" data-act="imp-apply"' + (okN ? '' : ' disabled') + '>' + okN + '행 반영하기</button><button class="btn ghost sm" data-act="imp-reset">선택 초기화</button></div>';
    }
    return mOverlay(mHead('CSV · 엑셀 일괄 업로드') + head + err + body, true);
  }
  function downloadImportTemplate() {
    if (!isMaster()) return;
    var isV = !S.imp || S.imp.type !== 'fine';
    var rows = isV
      ? [['차량번호', '차종', '연식', '임차인', '연락처', '계약방식', '운영상태', '계약시작일', '일요금', '계약만기일', '보험사', '보험만기일', '보험료', '환경검사만기일', '보증금', '특이사항'],
        ['1가0 0000', 'PCX 125', '2022', '홍길동', '010-0000-0000', '렌탈', '대여중', S.today, '25000', '', '현대해상', '2027-01-01', '320000', '', '0', '예시 행 — 지우고 올려주세요']]
      : [['위반일', '차량번호', '금액', '내용', '장소', '납부기한', '상태', '메모'],
        ['2026-12-15', '1라8 1771', '30000', '신호위반', '송파구', '2027-01-20', '미납', '예시 행 — 지우고 올려주세요']];
    download('맥시멈모빌리티_' + (isV ? '차량' : '범칙금') + '_양식_' + S.today + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
    toast('양식 CSV를 저장했습니다');
  }
  async function handleImportFile(file) {
    if (!file) return;
    if (!isMaster()) { toast('입력 담당자는 일괄 업로드를 할 수 없습니다'); return; }
    var imp = S.imp || (S.imp = { type: 'vehicle' });
    imp.busy = true; imp.error = ''; imp.fileName = file.name; imp.headers = []; imp.objects = []; imp.preview = [];
    renderModal();
    try {
      var lower = String(file.name || '').toLowerCase();
      var rows2d;
      if (/\.xlsx$/.test(lower) || String(file.type || '').indexOf('spreadsheetml') >= 0) {
        var buf = await file.arrayBuffer();
        rows2d = await parseXlsxBuffer(buf);
      } else {
        var buf2 = await file.arrayBuffer();
        var u8 = new Uint8Array(buf2);
        var text = '';
        try { text = new TextDecoder('utf-8').decode(u8); } catch (e) { text = ''; }
        if (text.indexOf('\uFFFD') >= 0) { try { text = new TextDecoder('euc-kr').decode(u8); } catch (e) { } }
        rows2d = parseCSVText(text);
      }
      if (!rows2d || rows2d.length < 2) throw new Error('표에 제목 줄과 데이터 줄이 필요합니다');
      var headers = rows2d[0].map(function (h) { return String(h === null || h === undefined ? '' : h).trim(); });
      var alias = imp.type === 'fine' ? FINE_ALIAS : VEH_ALIAS;
      var mapping = mapHeaders(headers, alias);
      if (mapping.indexOf('vehicleNo') < 0) throw new Error('차량번호 열을 찾지 못했습니다. 첫 줄 제목에 [차량번호]가 있어야 합니다.');
      var objects = [];
      for (var r = 1; r < rows2d.length; r++) {
        var row = rows2d[r];
        if (!row || row.every(function (c) { return String(c === null || c === undefined ? '' : c).trim() === ''; })) continue;
        var o = {};
        for (var c = 0; c < mapping.length; c++) {
          if (!mapping[c]) continue;
          var val = row[c] === undefined ? '' : row[c];
          if (typeof val === 'string') val = val.trim();
          o[mapping[c]] = val;
        }
        objects.push(o);
      }
      if (!objects.length) throw new Error('가져올 데이터 행이 없습니다');
      imp.headers = headers; imp.objects = objects;
      imp.preview = imp.type === 'fine' ? buildFinePreview(objects) : buildVehiclePreview(objects);
    } catch (e) { imp.error = String((e && e.message) || e); imp.preview = []; imp.objects = []; }
    imp.busy = false; renderModal();
  }

  /* ============================================================
     7) OCR 핸들러 (여러 장 병합)
     ============================================================ */
  function isImageFile(f) { return !!f && ((/^image\//.test(f.type || '')) || /\.(jpe?g|png|webp|bmp|gif|heic)$/i.test(f.name || '')); }
  function toFiles(x) {
    if (!x) return [];
    if (typeof x.length === 'number' && typeof x !== 'string' && !x.tagName) return Array.prototype.slice.call(x);
    return [x];
  }
  function makeEntries(files) {
    return files.map(function (f) { return { name: f.name || '사진', url: URL.createObjectURL(f), status: 'wait', progress: 0, _f: f }; });
  }
  function uploadImages(files, vehicleId) {
    var out = [], i = 0;
    function next() {
      if (i >= files.length) return Promise.resolve(out);
      var f = files[i++];
      return resizeImage(f, 1600, 0.84).then(function (dataUrl) {
        return api('uploadPhoto', { vehicleId: vehicleId || '', name: f.name || ('photo_' + i + '.jpg'), mime: 'image/jpeg', data: dataUrl });
      }).then(function (res) {
        if (res && res.ok) out.push({ fileId: res.fileId, name: f.name || '' });
        return next();
      }).catch(function () { return next(); });
    }
    return next();
  }

  function runDepOCR(incoming) {
    var files = toFiles(incoming).filter(isImageFile);
    if (!files.length || S.depOCR.busy) return;
    var entries = makeEntries(files);
    S.depOCR = { busy: true, progress: 0, raw: '', txs: [], error: '', text: S.depOCR.text, files: entries };
    render();
    MMOcr.ocrFiles(files, function (p) {
      S.depOCR.progress = p.progress || 0;
      var e = entries[p.index]; if (e) { e.status = 'run'; e.progress = p.fileProgress || 0; if (p.fileProgress >= 1) e.status = 'done'; }
      var bar = document.querySelector('.progress > i'); if (bar) bar.style.width = Math.round(S.depOCR.progress * 100) + '%';
      if (p.fileProgress === 0 || p.fileProgress >= 1) render();
    }).then(function (res) {
      var text = res.map(function (x) { return x.text; }).join('\n\n');
      entries.forEach(function (e) { e.status = 'done'; e.progress = 1; });
      S.depOCR.raw = text; S.depOCR.busy = false; S.depOCR.progress = 1;
      S.depOCR.txs = MMOcr.parseDeposits(text, { vehicles: S.data.vehicles, ledger: S.data.ledger, today: S.today });
      if (!S.depOCR.txs.length) S.depOCR.error = '입금 내역을 찾지 못했습니다. 원문을 확인하고, 문구를 직접 붙여넣어 보세요.';
      render();
    }).catch(function (e) { S.depOCR.busy = false; S.depOCR.error = 'OCR 오류: ' + (e.message || e); render(); });
  }
  function parseDepText() {
    var ta = $('depText'); S.depOCR.text = ta ? ta.value : '';
    var text = S.depOCR.text;
    if (!text.trim()) { toast('문구를 붙여넣어 주세요'); return; }
    S.depOCR.raw = text;
    S.depOCR.txs = MMOcr.parseDeposits(text, { vehicles: S.data.vehicles, ledger: S.data.ledger, today: S.today });
    S.depOCR.error = S.depOCR.txs.length ? '' : '입금 내역을 찾지 못했습니다.';
    render();
  }
  function depApply() {
    var o = S.depOCR;
    var sel = o.txs.filter(function (t) { return t.include && t.amount > 0; });
    if (!sel.length) { toast('반영할 항목이 없습니다'); return; }
    var maxNo = (S.data.ledger || []).reduce(function (a, l) { return Math.max(a, Number(l.no) || 0); }, 0);
    var rows = sel.map(function (t, i) {
      var veh = t.vehicleId ? S.data.vehicles.filter(function (v) { return v.id === t.vehicleId; })[0] : null;
      return { id: uid('l'), no: maxNo + i + 1, date: t.date, payer: t.name || (veh ? veh.customer : ''), vehicleId: veh ? veh.id : null, vehicleNo: veh ? veh.vehicleNo : '', kind: t.kind, amount: Number(t.amount) || 0, memo: '', source: 'ocr' };
    });
    commit({ type: 'ledger.add', rows: rows, log: { action: '입금 반영(OCR)', target: rows.length + '건', detail: rows.map(function (r) { return r.payer + ' ' + won(r.amount); }).join(', ').slice(0, 180) } });
    S.depOCR = { busy: false, progress: 0, raw: '', txs: [], error: '', text: '', files: [] };
    render();
    toast(rows.length + '건 입금을 반영했습니다');
  }
  function runFineOCR(incoming, opts) {
    var files = toFiles(incoming).filter(isImageFile);
    if (!files.length || S.fineOCR.busy) return;
    var entries = makeEntries(files);
    var fromDetail = (opts && opts.vid) ? opts.vid : null;
    var flow = !!(opts && opts.flow);
    if (flow) { S.view = 'fine'; S.fineFlow = { on: true, step: 1, query: '', vehicleId: null, draft: null, recId: null, text: (S.fineFlow && S.fineFlow.text) || '', pasteOpen: false }; }
    S.fineOCR = { busy: true, progress: 0, raw: '', parsed: null, error: '', include: true, files: entries, parsedFiles: 0, fromDetail: fromDetail };
    render();
    MMOcr.ocrFiles(files, function (p) {
      S.fineOCR.progress = p.progress || 0;
      var e = entries[p.index]; if (e) { e.status = 'run'; e.progress = p.fileProgress || 0; if (p.fileProgress >= 1) e.status = 'done'; }
      var bar = document.querySelector('.progress > i'); if (bar) bar.style.width = Math.round(S.fineOCR.progress * 100) + '%';
      if (p.fileProgress === 0 || p.fileProgress >= 1) render();
    }).then(function (res) {
      var text = res.map(function (x) { return x.text; }).join('\n\n');
      entries.forEach(function (e) { e.status = 'done'; e.progress = 1; });
      S.fineOCR.raw = text; S.fineOCR.busy = false; S.fineOCR.progress = 1; S.fineOCR.parsedFiles = res.length;
      S.fineOCR.parsed = MMOcr.parseFine(text, { vehicles: S.data.vehicles, today: S.today });
      if (fromDetail && S.fineOCR.parsed && !S.fineOCR.parsed.vehicleId) S.fineOCR.parsed.vehicleId = fromDetail;
      var pr = S.fineOCR.parsed || {};
      if (!pr.vDate && !pr.amount && !pr.vehicleNo) S.fineOCR.error = '고지서 정보를 찾지 못했습니다. 원문을 확인하고 아래 칸에 직접 입력해 주세요.';
      render();
      if (fromDetail) {
        if (pr.vDate || pr.amount || pr.vehicleNo) {
          var vr = S.calc.byId[fromDetail];
          openModal({ type: 'fineOcr', plate: vr ? (vr.v.vehicleNo + ' · ' + (vr.v.customer || '')) : '' });
          refreshFineMatch();
        } else toast(S.fineOCR.error || '고지서 정보를 읽지 못했습니다');
      }
      if (flow) fineFlowAfterOcr();
    }).catch(function (e) { S.fineOCR.busy = false; S.fineOCR.error = 'OCR 오류: ' + (e.message || e); render(); toast(S.fineOCR.error); if (flow) { toast(S.fineOCR.error + ' — 차량과 금액을 직접 입력하세요'); fineFlowAfterOcr(); } });
  }
  function fineRegister(form) {
    var fd = new FormData(form);
    var vid = fd.get('vehicleId');
    var veh = vid ? S.data.vehicles.filter(function (v) { return v.id === vid; })[0] : null;
    var p = S.fineOCR.parsed || {};
    var when = String(fd.get('violationAt') || '').trim();
    var vDate = (when.match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
    var matched = null;
    if (veh && vDate) matched = (veh.contracts || []).filter(function (c) { return c.start && c.start <= vDate && (!c.end || c.end >= vDate); })[0] || null;
    var rawFiles = (S.fineOCR.files || []).map(function (e) { return e._f; }).filter(Boolean);
    var fine = {
      id: uid('fn'), createdAt: DT.nowISO(), createdBy: S.name, vehicleId: vid || null, vehicleNo: veh ? veh.vehicleNo : (p.vehicleNo || ''),
      violationAt: when, amount: Number(fd.get('amount')) || 0, description: String(fd.get('description') || '').trim() || '위반',
      location: String(fd.get('location') || '').trim(), dueDate: String(fd.get('dueDate') || '').trim(), noticeNo: String(fd.get('noticeNo') || '').trim(), serialNo: String(fd.get('serialNo') || '').trim(),
      matchedName: matched ? matched.customer : (p.matchedName || ''), matchedPhone: matched ? (matched.phone || '') : (p.matchedPhone || ''),
      matchedContractId: matched ? matched.id : null, deductDeposit: !!fd.get('deductDeposit'), status: fd.get('deductDeposit') ? '보증금차감' : '미납',
      memo: (p.matchNote || ''), photoFileIds: [], photoNames: []
    };
    var finish = function (ups) {
      fine.photoFileIds = ups.map(function (u) { return u.fileId; });
      fine.photoNames = ups.map(function (u) { return u.name || '고지서'; });
      var wasModal = S.modal && S.modal.type === 'fineOcr';
      commit({
        type: 'fine.add', fine: fine,
        log: { action: '과태료 등록', target: fine.vehicleNo + ' ' + (fine.matchedName || ''), detail: fine.violationAt + ' ' + fine.description + ' ' + won(fine.amount) + '원' + (fine.deductDeposit ? ' · 보증금 차감' : '') + (ups.length ? ' · 원본 ' + ups.length + '장 보관' : '') }
      });
      S.fineOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true, files: [], parsedFiles: 0, fromDetail: null };
      if (S.fineFlow && S.fineFlow.on) { S.fineFlow = { on: false, step: 1, query: '', vehicleId: null, draft: null, recId: null, text: '', pasteOpen: false }; if (S.view === 'fine') S.view = 'home'; }
      if (wasModal) closeModal();
      render();
      toast('과태료를 등록했습니다 (' + (matched ? matched.customer + '님 매칭' : '임차인 미매칭') + ')' + (ups.length ? ' · 원본 ' + ups.length + '장 보관' : ''));
    };
    if (rawFiles.length) { toast('고지서 원본 사진 보관 중…'); uploadImages(rawFiles, vid || '').then(finish); }
    else finish([]);
  }
  function runContractOCR(incoming) {
    var files = toFiles(incoming).filter(isImageFile);
    if (!files.length || (S.contractOCR && S.contractOCR.busy)) return;
    var entries = makeEntries(files);
    S.contractOCR = { busy: true, progress: 0, raw: '', parsed: null, error: '', files: entries };
    render();
    MMOcr.ocrFiles(files, function (p) {
      S.contractOCR.progress = p.progress || 0;
      var e = entries[p.index]; if (e) { e.status = 'run'; e.progress = p.fileProgress || 0; if (p.fileProgress >= 1) e.status = 'done'; }
      var bar = document.querySelector('.progress > i'); if (bar) bar.style.width = Math.round(S.contractOCR.progress * 100) + '%';
      if (p.fileProgress === 0 || p.fileProgress >= 1) render();
    }).then(function (res) {
      var text = res.map(function (x) { return x.text; }).join('\n\n');
      entries.forEach(function (e) { e.status = 'done'; e.progress = 1; });
      S.contractOCR.raw = text; S.contractOCR.busy = false; S.contractOCR.progress = 1;
      var parsed = MMOcr.parseContract(text, { vehicles: S.data.vehicles, settings: S.data.settings });
      if (!parsed.vehicleNo && !parsed.customer && !parsed.dailyRate && !parsed.monthly) S.contractOCR.error = '계약서 글자를 자동으로 읽지 못했습니다 — 옆의 원본 사진을 보며 아래 칸에 직접 입력해 등록하세요.';
      S.contractOCR.parsed = parsed;
      render();
    }).catch(function (e) { S.contractOCR.busy = false; S.contractOCR.error = 'OCR 오류: ' + (e.message || e); render(); });
  }
  function contractApply(form) {
    var fd = new FormData(form);
    var vid = String(fd.get('vehicleId') || '');
    var plate = String(fd.get('vehicleNo') || '').trim();
    var customer = String(fd.get('customer') || '').trim();
    var phone = String(fd.get('phone') || '').trim();
    var planType = String(fd.get('planType') || '렌탈');
    var startDate = String(fd.get('startDate') || '');
    var endDate = String(fd.get('endDate') || '') || null;
    if (endDate && startDate && endDate < startDate) endDate = null;
    var dailyRate = Number(fd.get('dailyRate')) || Math.round((Number(fd.get('monthly')) || 0) / ((S.calc.cfg && S.calc.cfg.monthDays) || 30));
    if (!plate) { toast('차량번호를 입력하세요'); return; }
    if (!customer) { toast('임차인 성명을 입력하세요'); return; }
    if (!startDate) { toast('계약 시작일을 입력하세요'); return; }
    if (!dailyRate) { toast('일요금(또는 월 대여금액)을 입력하세요'); return; }
    var savePhoto = !!fd.get('savePhoto');
    var rawFiles = (S.contractOCR.files || []).map(function (e) { return e._f; }).filter(Boolean);
    var doIt = function (ups) {
      var photos = ups.map(function (u) { return { id: uid('ph'), fileId: u.fileId, cat: '계약서', name: u.name || '계약서', mime: 'image/jpeg', uploadedAt: DT.nowISO(), uploadedBy: S.name }; });
      var existing = vid ? S.data.vehicles.filter(function (x) { return x.id === vid; })[0] : null;
      if (existing) {
        var patch = { vehicleNo: plate, customer: customer, phone: phone, planType: planType, startDate: startDate, dailyRate: dailyRate, endOverride: endDate };
        var vin = String(fd.get('vin') || '').trim(); if (vin) patch.vin = vin;
        var lic = String(fd.get('licenseNo') || '').trim(); if (lic) patch.licenseNo = lic;
        var addr = String(fd.get('address') || '').trim(); if (addr) patch.address = addr;
        var contracts = JSON.parse(JSON.stringify(existing.contracts || []));
        var openSame = contracts.filter(function (c) { return !c.end && c.start === startDate && c.customer === customer; })[0];
        if (openSame) { openSame.phone = phone; }
        else {
          contracts.forEach(function (c) { if (!c.end && c.start <= startDate) c.end = startDate > c.start ? DT.addDays(startDate, -1) : S.today; });
          contracts.push({ id: uid('c'), customer: customer, phone: phone, start: startDate, end: null });
        }
        var ops = [{ type: 'vehicle.update', id: existing.id, patch: patch }, { type: 'contracts.set', vehicleId: existing.id, contracts: contracts }];
        photos.forEach(function (ph) { ops.push({ type: 'photo.add', vehicleId: existing.id, photo: ph }); });
        commit({ type: 'batch', ops: ops, log: { action: '계약서 OCR 계약 갱신', target: plate + ' ' + customer, detail: planType + ' · ' + startDate + '~' + (endDate || '진행') + ' · 일요금 ' + won(dailyRate) + (photos.length ? ' · 원본 ' + photos.length + '장 보관' : '') } });
        S.contractOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', files: [] };
        S.view = 'fleet'; S.inputMode = null; S.detailId = existing.id; render(); window.scrollTo(0, 0);
        toast('계약을 갱신하고 원본을 저장했습니다');
      } else {
        var nv = {
          id: uid('v'), vehicleNo: plate, model: '', cc: '', vin: String(fd.get('vin') || '').trim(), customer: customer, phone: phone, birth: '',
          address: String(fd.get('address') || '').trim(), licenseNo: String(fd.get('licenseNo') || '').trim(), emergency: '',
          planType: planType, status: '운행중', startDate: startDate, dailyRate: dailyRate, payExempt: '', memo: '',
          insurance: { company: '', type: '', ageLimit: null, daeIn: '대인1(법정)·대인2(무한)', daeMul: null, expireDate: '', memo: '' },
          photos: photos, contracts: [{ id: uid('c'), customer: customer, phone: phone, start: startDate, end: null }],
          endOverride: endDate, createdAt: DT.nowISO()
        };
        commit({ type: 'vehicle.add', vehicle: nv, log: { action: '계약서 OCR 신규 등록', target: plate + ' ' + customer, detail: planType + ' · ' + startDate + '~' + (endDate || '진행') + ' · 일요금 ' + won(dailyRate) + (photos.length ? ' · 원본 ' + photos.length + '장 보관' : '') } });
        S.contractOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', files: [] };
        S.view = 'fleet'; S.inputMode = null; S.detailId = nv.id; render(); window.scrollTo(0, 0);
        toast('신규 차량 계약을 등록했습니다');
      }
    };
    if (savePhoto && rawFiles.length) { toast('계약서 원본 사진 저장 중…'); uploadImages(rawFiles, vid || '').then(doIt); }
    else doIt([]);
  }

  function addMonths(iso, n) {
    if (!iso) return '';
    var y = +iso.slice(0, 4), m = +iso.slice(5, 7), d = +iso.slice(8, 10);
    var t = new Date(Date.UTC(y, m - 1 + n, 1));
    var lastDay = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    var dd = Math.min(d, lastDay);
    return t.getUTCFullYear() + '-' + ((t.getUTCMonth() + 1) < 10 ? '0' : '') + (t.getUTCMonth() + 1) + '-' + (dd < 10 ? '0' : '') + dd;
  }
  function insTermMonths(term) { return term === '1년' ? 12 : (term === '6개월' ? 6 : (term === '3개월' ? 3 : 0)); }
  function recalcInsExpire() {
    var term = $('insTerm'), st = $('insStart'), ex = $('insExpire');
    if (!term || !st || !ex) return;
    var mo = insTermMonths(term.value);
    if (mo > 0 && st.value) ex.value = DT.addDays(addMonths(st.value, mo), -1);
  }
  function saveInsurance(f) {
    var fd = new FormData(f);
    var vid = String(fd.get('vehicleId') || '');
    var old = S.data.vehicles.filter(function (x) { return x.id === vid; })[0];
    if (!old) return;
    var g = function (k) { return String(fd.get(k) || '').trim(); };
    var ins = Object.assign({}, old.insurance || {}, {
      company: g('insCompany'), type: g('insType'), term: g('insTerm'),
      startDate: g('insStart'), expireDate: g('insExpire'),
      premium: Number(String(fd.get('insPremium') || '').replace(/[^0-9]/g, '')) || 0,
      payDate: g('insPayDate'), payMethod: g('insPayMethod'), payMethodDetail: g('insPayMethodDetail'),
      ageLimit: fd.get('insAgeLimit') === '' ? (old.insurance && old.insurance.ageLimit) || null : Number(fd.get('insAgeLimit')),
      memo: g('insMemo')
    });
    var patch = { insurance: ins };
    if (fd.get('inspectionDue') !== null) patch.inspectionDue = g('inspectionDue');
    if (fd.get('regCertNo') !== null) patch.regCertNo = g('regCertNo');
    if (isMaster() && fd.get('purchaseCost') !== null) {
      var buy = String(fd.get('purchaseCost') || '').replace(/[^0-9]/g, '');
      patch.purchaseCost = buy === '' ? (old.purchaseCost || 0) : Number(buy);
    }
    if (S.insDraft) delete S.insDraft[vid];   // 상세 모달에서 저장한 값이 표 인라인 편집값을 덮어쓰지 않도록
    commit({ type: 'vehicle.update', id: vid, patch: patch, log: { action: '보험 정보 저장', target: old.vehicleNo + ' ' + (old.customer || ''), detail: (ins.company || '보험사 -') + ' · ' + (ins.type || '-') + ' · ' + (ins.term || '직접입력') + ' · ' + won(ins.premium) + '원 · 만기 ' + (ins.expireDate || '-') + (patch.inspectionDue ? ' · 환경검사 ' + patch.inspectionDue : '') } });
    closeModal(); toast('보험 정보를 저장했습니다');
  }

  /* ============================================================
     8) 이벤트 핸들러
     ============================================================ */
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act'), id = t.getAttribute('data-id');
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
    switch (act) {
      case 'overlay-close': if (e.target === t) closeModal(); break;
      case 'modal-close': closeModal(); break;
      case 'drawer-close': if (e.target === t || t.classList.contains('x')) closeDetail(); break;
      case 'tab': S.view = id; S.inputMode = null; S.modal = null; closeModal(); S.detailId = null; render(); window.scrollTo(0, 0); break;
      case 'logout': endSession(); S.token = ''; S.data = null; S.server = null; S.pending = []; S.kickedMsg = ''; S.detailId = null; S.modal = null; S.insDraft = {}; S.insSel = {}; try { localStorage.removeItem('mm_token'); } catch (err) { } renderGate(); break;
      case 'fleet-filter': S.fleetFilter = id; render(); break;
      case 'paydue-quick': { if (!isMaster()) break; var pq = String(id || '').split('|'); var pvid = pq[0], pdays = Number(pq[1]) || 7; var inp = $('payDueDate_' + pvid); if (inp) { inp.value = DT.addDays(S.today, pdays); toast('날짜를 채웠습니다 — [저장]을 눌러 반영하세요'); } break; }
      case 'paydue-auto': { if (!isMaster()) break; var av = S.data.vehicles.filter(function (x) { return x.id === id; })[0]; if (av) { commit({ type: 'vehicle.update', id: id, patch: { payDueDate: null }, log: { action: '납부 기준일 자동복귀', target: av.vehicleNo + ' ' + (av.customer || ''), detail: '원장 입금 내역 자동 계산' } }); toast('원장 자동 계산으로 되돌렸습니다'); } break; }
      case 'open-vehicle': S.detailId = id; render(); (function () { var b = document.querySelector('.drawer-body'); if (b) b.scrollTop = 0; })(); break;
      case 'input-mode': S.inputMode = id; render(); window.scrollTo(0, 0); break;
      case 'input-back': S.inputMode = null; render(); window.scrollTo(0, 0); break;
      case 'add-vehicle': if (!isMaster()) break; openModal({ type: 'vehicle', vehicle: { planType: '렌탈', status: '운행중', dailyRate: 25000, insurance: {} } }); break;
      case 'edit-vehicle': if (!isMaster()) break; (function () { var v = S.data.vehicles.filter(function (x) { return x.id === id; })[0]; if (v) openModal({ type: 'vehicle', vehicle: JSON.parse(JSON.stringify(v)) }); })(); break;
      case 'vehicle-delete': if (!isMaster()) break;
        if (confirm('이 차량을 삭제할까요? (입금 원장은 남습니다)')) {
          var vdel = S.data.vehicles.filter(function (x) { return x.id === id; })[0];
          commit({ type: 'vehicle.remove', id: id, log: { action: '차량 삭제', target: vdel ? vdel.vehicleNo : id, detail: vdel ? (vdel.customer || '') : '' } });
          closeModal(); if (S.detailId === id) S.detailId = null; render();
        } break;
      case 'sms': if (!isMaster()) break; openSms(id, t.getAttribute('data-tpl')); break;
      case 'sms-tpl': { if (!isMaster()) break; var m = S.modal; if (!m) break; m.tplIdx = +id; m.text = m.templates[+id].text; renderModal(); break; }
      case 'sms-open-app': { var to = $('smsTo').value, body = $('smsBody').value; if (!to) { toast('받는 번호를 입력하세요'); break; } window.location.href = smsHref(to, body); break; }
      case 'sms-copy': copyText($('smsBody').value, '문자 문구를 복사했습니다'); break;
      case 'sms-send': if (!isMaster()) break; (function () {
          var to = $('smsTo').value, body = $('smsBody').value; var box = $('smsResult');
          box.innerHTML = '<span class="hint">발송 중…</span>';
          api('sendSms', { to: to, text: body }).then(function (res) {
            if (res.ok) { box.innerHTML = '<span class="green" style="font-weight:800">발송 완료 (' + esc(res.provider || '') + ')</span>'; commit({ type: 'log.only', log: { action: '문자 발송', target: to, detail: body.slice(0, 80) } }); }
            else box.innerHTML = '<span class="red" style="font-weight:800">' + esc(res.error || '발송 실패') + '</span>';
          }).catch(function (e) { box.innerHTML = '<span class="red" style="font-weight:800">오류: ' + esc(e.message || e) + '</span>'; });
        })(); break;
      case 'dep-toggle': { var i = +id; S.depOCR.txs[i].include = !S.depOCR.txs[i].include; render(); break; }
      case 'dep-del': S.depOCR.txs.splice(+id, 1); render(); break;
      case 'dep-apply': depApply(); break;
      case 'dep-parse-text': parseDepText(); break;
      case 'dep-clear': S.depOCR = { busy: false, progress: 0, raw: '', txs: [], error: '', text: '', files: [] }; render(); break;
      case 'del-ledger': if (!isMaster()) break;
        if (confirm('이 입금 기록을 삭제할까요?')) {
          var l = (S.data.ledger || []).filter(function (x) { return x.id === id; })[0];
          commit({ type: 'ledger.remove', id: id, log: { action: '입금 삭제', target: l ? (l.payer + ' ' + won(l.amount)) : id, detail: l ? l.date : '' } });
        } break;
      case 'del-expense': if (!isMaster()) break; if (confirm('이 정비·수리 기록을 삭제할까요?')) { var ex = (S.data.expenses || []).filter(function (x) { return x.id === id; })[0]; commit({ type: 'expense.remove', id: id, log: { action: '정비이력 삭제', target: ex ? ex.description : id, detail: '' } }); } break;
      case 'del-fine': if (!isMaster()) break; if (confirm('이 과태료 기록을 삭제할까요?')) { var fn = (S.data.fines || []).filter(function (x) { return x.id === id; })[0]; commit({ type: 'fine.remove', id: id, log: { action: '과태료 삭제', target: fn ? fn.vehicleNo : id, detail: fn ? (fn.violationAt + ' ' + won(fn.amount)) : '' } }); } break;
      case 'fine-toggle': if (!isMaster()) break; { var f2 = (S.data.fines || []).filter(function (x) { return x.id === id; })[0]; if (f2) { var ns = f2.status === '납부완료' ? '미납' : '납부완료'; commit({ type: 'fine.update', id: id, patch: { status: ns }, log: { action: '과태료 상태 변경', target: f2.vehicleNo + ' ' + (f2.matchedName || ''), detail: ns + ' (' + won(f2.amount) + '원)' } }); } } break;
      case 'fine-edit': if (!isMaster()) break; { var fe = (S.data.fines || []).filter(function (x) { return x.id === id; })[0]; if (fe) openModal({ type: 'fine', fine: JSON.parse(JSON.stringify(fe)) }); } break;
      case 'fine-sms': if (!isMaster()) break; { var fdf = new FormData($('fFineConfirm')); var p = S.fineOCR.parsed || {};
          var vsel = fdf.get('vehicleId'); var veh = vsel ? S.data.vehicles.filter(function (v) { return v.id === vsel; })[0] : null;
          var vd = (String(fdf.get('violationAt') || '').match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
          var matched = veh && vd ? (veh.contracts || []).filter(function (c) { return c.start && c.start <= vd && (!c.end || c.end >= vd); })[0] : null;
          openSms(vsel, 'fine', { id: null, vehicleNo: veh ? veh.vehicleNo : p.vehicleNo, violationAt: fdf.get('violationAt'), description: fdf.get('description'), amount: Number(fdf.get('amount')) || 0, matchedName: matched ? matched.customer : p.matchedName, matchedPhone: matched ? matched.phone : p.matchedPhone });
        } break;
      case 'fine-discard': S.fineOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true, files: [], parsedFiles: 0, fromDetail: null }; if (S.modal && S.modal.type === 'fineOcr') closeModal(); render(); break;
      case 'fine-sms-row': if (!isMaster()) break; { var fr = (S.data.fines || []).filter(function (x) { return x.id === id; })[0]; if (fr) openSms(fr.vehicleId, 'fine', fr); } break;
      case 'settle-run': if (!isMaster()) break; settleRun(id); break;
      case 'settle-save': if (!isMaster()) break; settleSave(id); break;
      case 'export-json': if (!isMaster()) break; download('맥시멈모빌리티_통합DB_백업_' + S.today + '.json', JSON.stringify({ exportedAt: DT.nowISO(), version: S.version, data: S.data }, null, 1), 'application/json'); toast('전체 백업 JSON을 저장했습니다'); break;
      case 'export-csv': if (!isMaster()) break; exportCSV(id); break;
      case 'create-invite': if (!isMaster()) break; {
          var note = ($('inviteNote') && $('inviteNote').value || '').trim();
          S.note = note;
          toast('초대 링크 생성 중…');
          flush().then(function () { return api('createInvite', { note: note }); }).then(function (res) {
            if (!res.ok) { toast(res.error || '초대 실패'); return; }
            S.invite = { token: res.inviteToken, url: CFG.SITE_URL + '?invite=' + res.inviteToken, expiresAt: res.expiresAt };
            return refreshState().then(function () { toast('초대 링크를 만들었습니다 — [링크 복사] 후 카톡으로 보내세요'); });
          }).catch(function (e) { toast('오류: ' + (e.message || e)); });
        } break;
      case 'copy-invite-url': copyText(S.invite.url, '초대 링크를 복사했습니다'); break;
      case 'copy-invite-kakao': copyText('[맥시멈모빌리티 통합관리] 초대 링크입니다. 열고 이름만 입력하면 바로 합류됩니다.\n' + S.invite.url + '\n(1회용 · 7일 유효)', '카톡용 문구를 복사했습니다 — 카톡에 그대로 붙여넣으세요'); break;
      case 'copy-invite-old': copyText(CFG.SITE_URL + '?invite=' + id, '초대 링크를 복사했습니다'); break;
      case 'audit-tab': if (!isMaster()) break; S.audit.tab = id; render(); break;
      case 'audit-refresh': if (!isMaster()) break; S.audit.loadedAt = 0; ensureSessionsLoaded(true); render(); toast('기록을 새로 불러옵니다'); break;
      case 'audit-export': if (!isMaster()) break; exportAuditCSV(); break;
      case 'revoke': if (!isMaster()) break;
        if (confirm(t.getAttribute('data-name') + ' 님의 관리자 권한을 해제할까요? 즉시 접속이 차단됩니다.')) {
          api('revokeMember', { memberId: id }).then(function (res) {
            if (!res.ok) { toast(res.error || '실패'); return; }
            return refreshState().then(function () { toast('권한을 해제했습니다'); });
          });
        } break;
      case 'restore': if (!isMaster()) break; api('restoreMember', { memberId: id }).then(function (res) { if (!res.ok) { toast(res.error || '실패'); return; } return refreshState().then(function () { toast('권한을 복구했습니다'); }); }); break;
      case 'view-photo': openModal({ type: 'photo', fileId: id }); break;
      case 'del-photo': if (!isMaster()) break; { var parts = id.split('|'); if (confirm('이 사진을 삭제할까요?')) {
            var vi = parts[0], pid = parts[1];
            var vv = S.data.vehicles.filter(function (x) { return x.id === vi; })[0];
            var ph = vv && (vv.photos || []).filter(function (p) { return p.id === pid; })[0];
            commit({ type: 'photo.remove', vehicleId: vi, photoId: pid, log: { action: '사진 삭제', target: vv ? vv.vehicleNo : vi, detail: ph ? ph.cat + ' ' + ph.name : '' } });
            if (ph && ph.fileId) api('deletePhoto', { fileId: ph.fileId }).catch(function () { });
          } } break;
      case 'edit-insurance': { var iv = S.data.vehicles.filter(function (x) { return x.id === id; })[0]; if (iv) openModal({ type: 'insurance', vehicle: JSON.parse(JSON.stringify(iv)) }); break; }
      case 'basis-today': if (!isMaster()) break; { var bv = S.data.vehicles.filter(function (x) { return x.id === id; })[0]; if (bv && confirm(S.today + ' 까지 정산 완료로 처리할까요?\n기준 정산일이 오늘로 설정되고 미수는 이월 잔액만 남습니다.')) { commit({ type: 'vehicle.update', id: id, patch: { settleDate: S.today, carryOver: 0 }, log: { action: '정산 기준일 설정', target: bv.vehicleNo + ' ' + (bv.customer || ''), detail: '기준 정산일 ' + S.today + ' · 이월 잔액 0원' } }); toast('오늘까지 정산 처리했습니다'); } } break;
      case 'basis-auto': if (!isMaster()) break; { var bv2 = S.data.vehicles.filter(function (x) { return x.id === id; })[0]; commit({ type: 'vehicle.update', id: id, patch: { settleDate: null, carryOver: 0 }, log: { action: '정산 기준 자동복귀', target: bv2 ? bv2.vehicleNo : id, detail: '원장 첫 입금일 기준 자동 계산' } }); toast('자동(첫 입금일 기준)으로 되돌렸습니다'); } break;
      case 'view-contract-photo': { var cv2 = S.data.vehicles.filter(function (x) { return x.id === id; })[0]; var cp = cv2 && (cv2.photos || []).filter(function (p) { return p.cat === '계약서'; })[0]; if (cp) openModal({ type: 'photo', fileId: cp.fileId, meta: { plate: cv2.vehicleNo, customer: cv2.customer, cat: '계약서', name: cp.name, date: (cp.uploadedAt || '').slice(0, 10) } }); else toast('저장된 계약서 원본이 없습니다'); break; }
      case 'fine-photo': { var ff = (S.data.fines || []).filter(function (x) { return x.id === id; })[0]; if (ff && ff.photoFileIds && ff.photoFileIds.length) openModal({ type: 'photo', fileId: ff.photoFileIds[0], meta: { plate: ff.vehicleNo, customer: ff.matchedName, cat: '과태료', name: (ff.photoNames && ff.photoNames[0]) || '고지서', date: ff.violationAt } }); break; }
      case 'archive-cat': S.archiveCat = id; render(); break;
      case 'archive-open': { var meta = t.getAttribute('data-meta'); try { meta = meta ? JSON.parse(meta) : null; } catch (e2) { meta = null; } openModal({ type: 'photo', fileId: id, meta: meta }); break; }
      case 'photo-download': downloadPhoto(id, t.getAttribute('data-name') || 'photo.jpg'); break;
      case 'ocr-zoom': { var of = (S.contractOCR.files || [])[+id]; if (of) openModal({ type: 'photo', localUrl: of.url, meta: { plate: '원본 계약서 사진', cat: 'OCR 원본', name: of.name, date: '' } }); break; }
      case 'contract-discard': S.contractOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', files: [] }; render(); break;
      case 'contract-manual': S.contractOCR = { busy: false, progress: 0, raw: '', parsed: { vehicleNo: '', customer: '', phone: '', planType: '렌탈', startDate: S.today, endDate: '', dailyRate: '', monthly: '' }, error: '', files: [] }; render(); break;
      case 'reset-all': if (!isMaster()) break;
        if (prompt('정말 전체 데이터를 초기화합니다. 계속하려면 "초기화"라고 입력하세요.') === '초기화') {
          commit({ type: 'data.reset', log: { action: '전체 데이터 초기화', target: '전체', detail: '차량·입금·과태료·정비·정산 기록 삭제' } });
          toast('전체 데이터를 초기화했습니다');
        } break;
      case 'open-import': if (!isMaster()) break; S.imp = { type: 'vehicle', fileName: '', headers: [], objects: [], preview: [], error: '', busy: false }; openModal({ type: 'import' }); break;
      case 'imp-apply': if (!isMaster() || !S.imp) break; if (S.imp.type === 'fine') applyFineImport(); else applyVehicleImport(); break;
      case 'imp-reset': if (!isMaster()) break; S.imp = { type: (S.imp && S.imp.type) || 'vehicle', fileName: '', headers: [], objects: [], preview: [], error: '', busy: false }; renderModal(); break;
      case 'imp-template': if (!isMaster()) break; downloadImportTemplate(); break;
      case 'ins-save': insApplyChanges(); break;
      case 'ins-bulk-apply': insBulkApply(); break;
      case 'ins-reset': insResetDraft(); break;
      case 'ins-csv-template': insCsvTemplate(); break;
      case 'open-notices': openModal({ type: 'notices' }); break;
      case 'notice-copy': { var nta = $('noticeTxt_' + id); if (nta) copyText(nta.value, '안내 문구를 복사했습니다'); break; }
      case 'notices-copy-all': { var tas = document.querySelectorAll('[id^="noticeTxt_"]'); var parts = []; Array.prototype.forEach.call(tas, function (x) { parts.push(x.value); }); if (parts.length) copyText(parts.join('\n\n'), '미수 안내 문구 ' + parts.length + '건을 복사했습니다'); break; }
      default: break;
    }
  }

  function exportCSV(which) {
    if (!isMaster()) return;
    var d = S.data, rows = [];
    if (which === 'vehicles') {
      rows.push(['차량번호', '차종', '연식', '고객명', '연락처', '계약방식', '상태', '계약시작일', '계약만기일', '일요금', '주요금(7일)', '월요금(30일)', '계약금약정', '계약금입금', '렌탈/리스입금', '최근입금일', '커버리지시작일', '커버리지종료일', '다음납부일', '입금상태', '연체일수(원장)', '미수금(원장)', '정상정산일', '이월잔액', '보험사', '보험담보', '보험기간', '보험료', '보험만기일', '기대약정액', '계산기준일', '계약기준누적수납', '원장확인입금', '보험료제외순수익', '마진율', '매입원가', '차대번호', '면허번호', '비상연락처', '메모', '납부방식', '입금커버일', '정상대여기준일', '환경검사만기일', '사용신고필증번호', '보증금(예치금)', '인수주행거리', '반납주행거리', '특이사항']);
      S.calc.rows.forEach(function (c) { var v = c.v, ins = v.insurance || {}; rows.push([v.vehicleNo, v.model || '', v.year || '', v.customer, v.phone, v.planType, v.status, v.startDate || '', c.contractEnd || '', v.dailyRate, c.R, c.S, c.K, c.L, c.M, c.N || '', c.anchor || '', c.coverageEnd || '', c.normalUntil || '', c.status, c.overdueDays, c.unpaidShown, v.settleDate || '', v.carryOver || 0, ins.company || '', ins.type || '', ins.term || '', c.insPremium || 0, ins.expireDate || '', c.expected || 0, c.basisEnd || '', c.contractTotal === null ? '' : c.contractTotal, c.receivedTotal || 0, c.netProfit || 0, c.margin === null ? '' : c.margin, c.purchaseCost || 0, v.vin || '', v.licenseNo || '', v.emergency || '', v.memo || '', payTypeLabel(c), c.coveredEnd || '', c.normalUntil || '', v.inspectionDue || '', v.regCertNo || '', v.depositAmount || 0, v.mileageIn === null || v.mileageIn === undefined ? '' : v.mileageIn, v.mileageOut === null || v.mileageOut === undefined ? '' : v.mileageOut, v.notes || '']); });
    } else if (which === 'ledger') {
      rows.push(['원장번호', '입금일자', '입금자명', '차량번호', '입금구분', '입금액', '비고', '출처']);
      (d.ledger || []).forEach(function (l) { rows.push([l.no, l.date, l.payer, l.vehicleNo || '', l.kind || '', l.amount, l.memo || '', l.source || '']); });
    } else if (which === 'fines') {
      rows.push(['등록일', '차량번호', '위반일시', '금액', '위반내용', '위반장소', '납부기한', '고지서번호', '일련번호', '매칭임차인', '처리상태', '원본사진수', '비고']);
      (d.fines || []).forEach(function (f) { rows.push([(f.createdAt || '').slice(0, 10), f.vehicleNo || '', f.violationAt || '', f.amount || 0, f.description || '', f.location || '', f.dueDate || '', f.noticeNo || '', f.serialNo || '', f.matchedName || '', f.status || '', (f.photoFileIds || []).length, f.memo || '']); });
    } else if (which === 'expenses') {
      rows.push(['날짜', '차량번호', '구분', '내용', '금액', '메모']);
      (d.expenses || []).forEach(function (x) { rows.push([x.date || '', x.vehicleNo || '', x.type || '', x.description || '', x.amount || 0, x.memo || '']); });
    } else if (which === 'logs') {
      rows.push(['시각', '작성자', '역할', '작업', '대상', '내용']);
      (d.logs || []).forEach(function (g) { rows.push([g.ts || '', g.by || '', g.role || '', g.action || '', g.target || '', g.detail || '']); });
    }
    download('맥시멈모빌리티_' + which + '_' + S.today + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
    toast('CSV를 저장했습니다');
  }

  function downloadPhoto(fileId, name) {
    function go(u) { var a = document.createElement('a'); a.href = u; a.download = name || 'photo.jpg'; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); }
    var cached = S.photoURLs[fileId];
    if (cached) { go(cached); toast('사진을 다운로드했습니다'); return; }
    api('getPhoto', { fileId: fileId }).then(function (res) {
      if (!res || !res.ok) throw new Error('사진을 불러오지 못했습니다');
      var u = 'data:' + (res.mime || 'image/jpeg') + ';base64,' + res.data;
      S.photoURLs[fileId] = u; go(u); toast('사진을 다운로드했습니다');
    }).catch(function (e) { toast('다운로드 실패: ' + (e.message || e)); });
  }

  function refreshFineMatch() {
    var sel = $('fineVehicle'), when = $('fineWhen');
    if (!sel || !S.fineOCR.parsed) return;
    var veh = sel.value ? S.data.vehicles.filter(function (v) { return v.id === sel.value; })[0] : null;
    var vd = (String(when ? when.value : '').match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
    var box = $('fineMatch'); if (!box) return;
    if (!veh) { box.innerHTML = '<b>매칭 임차인:</b> <span class="red">차량을 선택하면 임차인을 자동으로 찾습니다</span>'; return; }
    var m = null;
    if (vd) m = (veh.contracts || []).filter(function (c) { return c.start && c.start <= vd && (!c.end || c.end >= vd); })[0] || null;
    box.innerHTML = '<b>매칭 임차인:</b> ' + (m ? '<span style="font-weight:800">' + esc(m.customer) + ' ' + esc(m.phone || '') + '</span> <span class="hint">(위반일시 당시 운행 계약)</span>' : '<span class="red">' + (vd ? '해당 일시 운행 계약 없음' : '위반일시를 입력하면 임차인을 찾습니다') + '</span>');
  }
  function fillContractFormFromVehicle(vid) {
    var v = vid ? S.data.vehicles.filter(function (x) { return x.id === vid; })[0] : null;
    if (!v) return;
    var set = function (id, val) { var el = $(id); if (el && val !== undefined && val !== null) el.value = val; };
    set('ctPlate', v.vehicleNo); set('ctName', v.customer || ''); set('ctPhone', v.phone || ''); set('ctPlan', v.planType || '렌탈'); set('ctDaily', v.dailyRate || '');
    var m = $('ctMonthly'); if (m && v.dailyRate) m.value = (Number(v.dailyRate) || 0) * ((S.calc.cfg && S.calc.cfg.monthDays) || 30);
  }

  function onChange(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var act = t.getAttribute('data-act');
    if (act === 'fleet-search') { S.fleetQuery = t.value; refreshFleetList(); return; }
    if (act === 'fleet-sort') { S.fleetSort = t.value; render(); return; }
    if (act === 'imp-type') { if (!isMaster()) return; S.imp = { type: t.value, fileName: '', headers: [], objects: [], preview: [], error: '', busy: false }; renderModal(); return; }
    if (act === 'ledger-search') { S.ledgerQuery = t.value; refreshLedgerTable(); return; }
    if (act === 'ledger-month') { S.ledgerMonth = t.value; refreshLedgerTable(); return; }
    if (act === 'settle-select') { if (!isMaster()) return; var p = t.getAttribute('data-id'); var pre = prefillsSettle(t.value); $('settleDep_' + p).value = pre.dep; $('settleUnpaid_' + p).value = pre.unpaid; $('settleRepair_' + p).value = pre.repair; $('settleFine_' + p).value = pre.fine; if (t.value) settleRun(p); else $('settleOut_' + p).innerHTML = ''; return; }
    if (act === 'ml-vehicle') { var v = S.data.vehicles.filter(function (x) { return x.id === t.value; })[0]; if (v && $('mlPayer')) $('mlPayer').value = v.customer || ''; return; }
    if (act === 'fine-vehicle') { refreshFineMatch(); return; }
    if (act === 'ct-vehicle') { fillContractFormFromVehicle(t.value); return; }
    if (act === 'ins-recalc') { recalcInsExpire(); return; }
    if (act === 'ins-field') { insFieldChanged(t); return; }
    if (act === 'ins-sel') { insSelToggle(t); return; }
    if (act === 'ins-sel-all') { insSelAll(t); return; }
    if (act === 'dep-field') { onDepField(t); return; }
    if (act === 'audit-from') { if (!isMaster()) return; S.audit.from = t.value || ''; refreshAudit(); return; }
    if (act === 'audit-to') { if (!isMaster()) return; S.audit.to = t.value || ''; refreshAudit(); return; }
    if (act === 'audit-who') { if (!isMaster()) return; S.audit.who = t.value || 'all'; refreshAudit(); return; }
    if (act === 'audit-veh') { if (!isMaster()) return; S.audit.vehicleId = t.value || 'all'; refreshAudit(); return; }
  }
  function onDepField(t) {
    if (t.tagName !== 'SELECT' && t.tagName !== 'INPUT') return;
    var i = +t.getAttribute('data-id'), f = t.getAttribute('data-f');
    var tx = S.depOCR.txs[i]; if (!tx) return;
    if (f === 'amount') tx.amount = +t.value || 0; else tx[f] = t.value;
    if (f === 'vehicleId') { var veh = S.data.vehicles.filter(function (x) { return x.id === t.value; })[0]; if (veh && !tx.name) { tx.name = veh.customer; var nm = document.querySelector('[data-act="dep-field"][data-id="' + i + '"][data-f="name"]'); if (nm) nm.value = tx.name; } }
  }
  function onInput(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.id === 'depText') { S.depOCR.text = t.value; return; }
    var act = t.getAttribute('data-act');
    if (act === 'fleet-search') { S.fleetQuery = t.value; refreshFleetList(); return; }
    if (act === 'ledger-search') { S.ledgerQuery = t.value; refreshLedgerTable(); return; }
    if (act === 'archive-search') { S.archiveQuery = t.value; refreshArchive(); return; }
    if (t.id === 'ctDaily') { var mm = $('ctMonthly'); if (mm) mm.value = Math.round((Number(t.value) || 0) * ((S.calc.cfg && S.calc.cfg.monthDays) || 30)); return; }
    if (t.id === 'ctMonthly') { var dd = $('ctDaily'); if (dd) dd.value = Math.round((Number(t.value) || 0) / ((S.calc.cfg && S.calc.cfg.monthDays) || 30)); return; }
    if (act === 'ins-field') { insFieldChanged(t); return; }
    if (act === 'dep-field' && t.tagName !== 'SELECT') { onDepField(t); return; }
    if (act === 'audit-q') { if (!isMaster()) return; S.audit.q = t.value; refreshAudit(); return; }
  }

  function onSubmit(e) {
    var f = e.target;
    var fid = f && f.getAttribute ? f.getAttribute('id') : '';
    if (!f || !fid) return;
    e.preventDefault();
    if (fid === 'fLogin') { loginWithKey(f.elements['key'].value.trim()); return; }
    if (fid === 'fJoin') { var nm = f.elements['name'].value.trim(); if (!nm) { toast('이름을 입력하세요'); return; } joinWithInvite(qs('invite'), nm); return; }
    if (fid === 'fVehicle') { if (!isMaster()) return; try { saveVehicle(f); } catch (err) { console.error('saveVehicle error', err && err.stack || err); toast('저장 오류: ' + (err && err.message || err)); } return; }
    if (fid === 'fExpense') {
      if (!isMaster()) return;
      var fd = new FormData(f); var vid = fd.get('vehicleId');
      var veh = S.data.vehicles.filter(function (x) { return x.id === vid; })[0];
      var ex = { id: uid('ex'), vehicleId: vid, vehicleNo: veh ? veh.vehicleNo : '', date: fd.get('date'), type: fd.get('type'), description: fd.get('description'), amount: Number(fd.get('amount')) || 0, memo: fd.get('memo') || '', createdBy: S.name, createdAt: DT.nowISO() };
      commit({ type: 'expense.add', expense: ex, log: { action: '정비·수리 등록', target: (veh ? veh.vehicleNo : '') + ' ' + ex.type, detail: ex.description + ' ' + won(ex.amount) + '원 (' + ex.date + ')' } });
      toast('정비·수리 이력을 추가했습니다'); return;
    }
    if (fid === 'fManualLedger') {
      var fd2 = new FormData(f); var vid2 = fd2.get('vehicleId');
      var veh2 = vid2 ? S.data.vehicles.filter(function (x) { return x.id === vid2; })[0] : null;
      if (!veh2) { toast('차량을 선택해 주세요'); return; }
      var maxNo = (S.data.ledger || []).reduce(function (a, l) { return Math.max(a, Number(l.no) || 0); }, 0);
      var row = { id: uid('l'), no: maxNo + 1, date: fd2.get('date'), payer: fd2.get('payer'), vehicleId: veh2.id, vehicleNo: veh2.vehicleNo, kind: fd2.get('kind'), amount: Number(fd2.get('amount')) || 0, memo: fd2.get('memo') || '', source: 'manual' };
      commit({ type: 'ledger.add', rows: [row], log: { action: '입금 수동 추가', target: row.payer + ' ' + won(row.amount), detail: row.date + ' ' + row.kind } });
      toast('입금을 반영했습니다'); return;
    }
    if (fid === 'fSettings') {
      if (!isMaster()) return;
      var fd3 = new FormData(f);
      var patch = {
        monthDays: +fd3.get('monthDays') || 30, depositWeeks: +fd3.get('depositWeeks') || 2, leaseDays: +fd3.get('leaseDays') || 360,
        dueWarnDays: +fd3.get('dueWarnDays') || 30, rentalRenewWarnDays: +fd3.get('rentalRenewWarnDays') || 7, insuranceWarnDays: +fd3.get('insuranceWarnDays') || 7,
        inspectionWarnDays: +fd3.get('inspectionWarnDays') || 30,
        settleRate: fd3.get('settleRate') === '' || fd3.get('settleRate') === null ? 10 : Number(fd3.get('settleRate')),
        companyName: String(fd3.get('companyName') || '').trim(), companyPhone: String(fd3.get('companyPhone') || '').trim(), companyAddress: String(fd3.get('companyAddress') || '').trim(),
        sms: { provider: fd3.get('smsProvider') || '', apiKey: String(fd3.get('smsApiKey') || '').trim(), apiSecret: String(fd3.get('smsApiSecret') || '').trim(), sender: String(fd3.get('smsSender') || '').trim(), userId: String(fd3.get('smsUserId') || '').trim() }
      };
      commit({ type: 'settings.update', patch: patch, log: { action: '설정 변경', target: '운영·문자 설정', detail: '정산비율 ' + patch.settleRate + '% · 월 기준일수 ' + patch.monthDays + ' · 문자API ' + (patch.sms.provider || '미설정') } });
      toast('설정을 저장했습니다'); return;
    }
    if (fid === 'fInsurance') { saveInsurance(f); return; }
    if (fid === 'fPayPlan') {
      if (!isMaster()) return;
      var fdpp = new FormData(f); var ppvid = fdpp.get('vehicleId');
      var ppv = S.data.vehicles.filter(function (x) { return x.id === ppvid; })[0]; if (!ppv) return;
      var pt = String(fdpp.get('payType') || ''); var pdd = String(fdpp.get('payDueDate') || '') || null;
      commit({ type: 'vehicle.update', id: ppvid, patch: { payType: pt, payDueDate: pdd }, log: { action: '납부 방식 저장', target: ppv.vehicleNo + ' ' + (ppv.customer || ''), detail: (pt || '후불 주납(기본)') + ' · 기준일 ' + (pdd || '원장 자동') } });
      toast('납부 방식을 저장했습니다'); return;
    }
    if (fid === 'fOpStatus') {
      var fdos = new FormData(f); var osvid = fdos.get('vehicleId');
      var osv = S.data.vehicles.filter(function (x) { return x.id === osvid; })[0]; if (!osv) return;
      var osvNew = String(fdos.get('status') || '운행중');
      commit({ type: 'vehicle.update', id: osvid, patch: { status: osvNew }, log: { action: '차량 운영 상태 변경', target: osv.vehicleNo + ' ' + (osv.customer || ''), detail: opStatusLabel(osvNew) } });
      toast('운영 상태를 저장했습니다'); return;
    }
    if (fid === 'fMileage') {
      var fdml = new FormData(f); var mlvid = fdml.get('vehicleId');
      var mlv = S.data.vehicles.filter(function (x) { return x.id === mlvid; })[0]; if (!mlv) return;
      var mi = String(fdml.get('mileageIn') || '').trim(), mo = String(fdml.get('mileageOut') || '').trim();
      var patchMl = { mileageIn: mi === '' ? null : Number(mi), mileageOut: mo === '' ? null : Number(mo) };
      commit({ type: 'vehicle.update', id: mlvid, patch: patchMl, log: { action: '주행거리 저장', target: mlv.vehicleNo + ' ' + (mlv.customer || ''), detail: '인수 ' + (mi === '' ? '-' : won(mi) + 'km') + ' · 반납 ' + (mo === '' ? '-' : won(mo) + 'km') } });
      toast('주행거리를 저장했습니다'); return;
    }
    if (fid === 'fNotes') {
      var fdn = new FormData(f); var ntvid = fdn.get('vehicleId');
      var ntv = S.data.vehicles.filter(function (x) { return x.id === ntvid; })[0]; if (!ntv) return;
      var ntVal = String(fdn.get('notes') || '').trim();
      commit({ type: 'vehicle.update', id: ntvid, patch: { notes: ntVal }, log: { action: '차량 특이사항 메모', target: ntv.vehicleNo + ' ' + (ntv.customer || ''), detail: ntVal ? ntVal.slice(0, 120) : '(지움)' } });
      toast('차량 메모를 저장했습니다'); return;
    }
    if (fid === 'fFineQuick') {
      var fdq = new FormData(f); var qvid = fdq.get('vehicleId');
      var qv = S.data.vehicles.filter(function (x) { return x.id === qvid; })[0]; if (!qv) return;
      var qamt = Number(String(fdq.get('amount') || '').replace(/[^0-9]/g, '')) || 0;
      var qdesc = String(fdq.get('desc') || '').trim();
      if (!qamt) { toast('금액을 입력하세요'); return; }
      if (!qdesc) { toast('내용을 입력하세요'); return; }
      var qdate = String(fdq.get('date') || '').trim() || S.today;
      var qfine = { id: uid('fn'), createdAt: DT.nowISO(), createdBy: S.name, vehicleId: qv.id, vehicleNo: qv.vehicleNo, violationAt: qdate, amount: qamt, description: qdesc, location: '', dueDate: '', noticeNo: '', serialNo: '', matchedName: qv.customer || '', matchedPhone: qv.phone || '', matchedContractId: null, deductDeposit: false, status: '미납', memo: '', photoFileIds: [], photoNames: [] };
      commit({ type: 'fine.add', fine: qfine, log: { action: '범칙금·과태료 추가', target: qv.vehicleNo + ' ' + (qv.customer || ''), detail: qdate + ' ' + qdesc + ' ' + won(qamt) + '원' } });
      toast('범칙금·과태료를 추가했습니다'); return;
    }
    if (fid === 'fFineEdit') {
      if (!isMaster()) return;
      var fde = new FormData(f); var feid = fde.get('id');
      var oldf = (S.data.fines || []).filter(function (x) { return x.id === feid; })[0]; if (!oldf) return;
      var fest = String(fde.get('status') || '미납');
      var fpatch = { violationAt: String(fde.get('violationAt') || '').trim(), amount: Number(String(fde.get('amount') || '').replace(/[^0-9]/g, '')) || 0, description: String(fde.get('description') || '').trim() || '위반', location: String(fde.get('location') || '').trim(), dueDate: String(fde.get('dueDate') || '').trim(), status: fest, noticeNo: String(fde.get('noticeNo') || '').trim(), memo: String(fde.get('memo') || '').trim(), deductDeposit: !!fde.get('deductDeposit') };
      commit({ type: 'fine.update', id: feid, patch: fpatch, log: { action: '범칙금·과태료 수정', target: oldf.vehicleNo + ' ' + (oldf.matchedName || ''), detail: fpatch.violationAt + ' ' + fpatch.description + ' ' + won(fpatch.amount) + '원 · ' + fpatch.status } });
      closeModal(); toast('범칙금·과태료를 수정했습니다'); return;
    }
    if (fid === 'fContractConfirm') { try { contractApply(f); } catch (err) { toast('계약 저장 오류: ' + (err && err.message || err)); } return; }
    if (fid === 'fSettleBasis') {
      if (!isMaster()) return;
      var fd4 = new FormData(f); var bvid = fd4.get('vehicleId');
      var bv = S.data.vehicles.filter(function (x) { return x.id === bvid; })[0]; if (!bv) return;
      var sd = String(fd4.get('settleDate') || '') || null;
      var co = Number(String(fd4.get('carryOver') || '0').replace(/[^0-9-]/g, '')) || 0;
      commit({ type: 'vehicle.update', id: bvid, patch: { settleDate: sd, carryOver: co }, log: { action: '정산 기준 저장', target: bv.vehicleNo + ' ' + (bv.customer || ''), detail: '기준 정산일 ' + (sd || '자동(첫 입금일)') + ' · 이월 잔액 ' + won(co) + '원' } });
      toast('정산 기준을 저장했습니다'); return;
    }
    if (fid === 'fFineConfirm') { fineRegister(f); return; }
  }

  function saveVehicle(f) {
    if (!isMaster()) return;
    var fd = new FormData(f);
    var id = fd.get('id');
    var g = function (k) { return String(fd.get(k) || '').trim(); };
    var num = function (k) { var v = String(fd.get(k) || '').trim(); return v === '' ? null : Number(v); };
    var oldForIns = id ? (S.data.vehicles.filter(function (x) { return x.id === id; })[0]) : null;
    var baseIns = (oldForIns && oldForIns.insurance) || {};
    var fields = {
      vehicleNo: g('vehicleNo'), model: g('model'), year: g('year'), cc: g('cc') ? Number(g('cc')) : '', vin: g('vin'),
      customer: g('customer'), phone: g('phone'), birth: g('birth'), licenseNo: g('licenseNo'), emergency: g('emergency'), address: g('address'),
      planType: g('planType') || '렌탈', status: g('status') || '운행중', startDate: g('startDate') || null, dailyRate: num('dailyRate') || 0,
      payExempt: g('payExempt') || '', depositOverride: num('depositOverride'), coverageOverride: g('coverageOverride') || null, endOverride: g('endOverride') || null,
      payType: g('payType') || '', payDueDate: g('payDueDate') || null, depositAmount: num('depositAmount') || 0,
      inspectionDue: g('inspectionDue') || '', regCertNo: g('regCertNo'), mileageIn: num('mileageIn'), mileageOut: num('mileageOut'),
      notes: g('notes'),
      memo: fd.get('memo') !== null ? g('memo') : ((oldForIns && oldForIns.memo) || ''),
      purchaseCost: num('purchaseCost') || 0,
      insurance: Object.assign({}, baseIns, { company: g('insCompany'), type: g('insType'), ageLimit: num('insAgeLimit'), daeIn: g('insDaeIn') || '대인1(법정)·대인2(무한)', daeMul: num('insDaeMul'), expireDate: g('insExpire') || '', memo: g('insMemo'), premium: fd.get('insPremium') !== null && String(fd.get('insPremium') || '') !== '' ? Number(String(fd.get('insPremium')).replace(/[^0-9]/g, '')) || 0 : (baseIns.premium || 0) })
    };
    if (!fields.vehicleNo) { toast('차량번호를 입력하세요'); return; }
    if (!id) {
      var nv = Object.assign({ id: uid('v'), photos: [], createdAt: DT.nowISO() }, fields);
      nv.contracts = (fields.startDate && fields.customer) ? [{ id: uid('c'), customer: fields.customer, phone: fields.phone, start: fields.startDate, end: null }] : [];
      commit({ type: 'vehicle.add', vehicle: nv, log: { action: '차량 추가', target: nv.vehicleNo + ' ' + nv.customer, detail: nv.planType + ' · 일요금 ' + won(nv.dailyRate) } });
      closeModal(); toast('차량을 추가했습니다'); return;
    }
    var old = S.data.vehicles.filter(function (x) { return x.id === id; })[0];
    var ops = [{ type: 'vehicle.update', id: id, patch: fields }];
    var contractChanged = old && (old.customer !== fields.customer || old.startDate !== fields.startDate || old.phone !== fields.phone);
    var contracts = (old && old.contracts ? JSON.parse(JSON.stringify(old.contracts)) : []);
    if (contractChanged) {
      var open = contracts.filter(function (c) { return !c.end; })[0];
      var newStart = fields.startDate;
      if (open && newStart && newStart > open.start) open.end = DT.addDays(newStart, -1);
      else if (open) open.end = S.today;
      if (fields.customer && newStart) contracts.push({ id: uid('c'), customer: fields.customer, phone: fields.phone, start: newStart, end: null });
      ops.push({ type: 'contracts.set', vehicleId: id, contracts: contracts });
    }
    var nameForLog = fields.vehicleNo + ' ' + (fields.customer || '');
    var changed = [];
    if (old) { ['customer', 'phone', 'startDate', 'dailyRate', 'planType', 'status', 'payExempt', 'payType', 'payDueDate', 'depositAmount', 'inspectionDue', 'regCertNo', 'mileageIn', 'mileageOut', 'notes', 'vehicleNo', 'model', 'year', 'vin', 'licenseNo', 'emergency', 'address', 'memo'].forEach(function (k) { if (String(old[k] === null || old[k] === undefined ? '' : old[k]) !== String(fields[k] === null || fields[k] === undefined ? '' : fields[k])) changed.push(k); }); }
    var oi = old && old.insurance || {};
    if (JSON.stringify(oi) !== JSON.stringify(fields.insurance)) changed.push('보험');
    commit({ type: 'batch', ops: ops, log: { action: '차량 정보 수정', target: nameForLog, detail: changed.length ? ('변경: ' + changed.join(', ')) : '저장' } });
    closeModal(); toast('저장했습니다');
  }

  function refreshState() {
    return api('getState').then(function (res) {
      if (!res.ok) return;
      S.version = res.version; S.server = res.data; S.pending = []; S.data = applyOp(res.data, { type: 'noop' });
      S.conn = 'ok'; S.lastSync = new Date(); render();
    });
  }

  /* ============================================================
     부트스트랩
     ============================================================ */
  document.addEventListener('click', onClick);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var act = t.getAttribute('data-act');
    if (act === 'photo-upload') { handlePhotoUpload(t); return; }
    if (act === 'dep-ocr') { runDepOCR(t.files); return; }
    if (act === 'fine-ocr') { runFineOCR(t.files); return; }
    if (act === 'fine-ocr-panel') { runFineOCR(t.files, { vid: t.getAttribute('data-id') }); return; }
    if (act === 'contract-ocr') { runContractOCR(t.files); return; }
    if (act === 'import-file') { handleImportFile(t.files && t.files[0]); return; }
    if (act === 'ins-csv-file') { handleInsCsvFile(t.files && t.files[0]); return; }
    if (act === 'fine-when') { refreshFineMatch(); return; }
    onChange(e);
  });
  document.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (S.token) sessionBeacon('away'); }
    else { if (S.token) { sessionSend('heartbeat'); poll(); } }
  });
  window.addEventListener('pagehide', function () { if (S.token) sessionBeacon('logout'); });
  window.addEventListener('focus', function () { poll(); });
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.tagName === 'DETAILS' && d.getAttribute && d.getAttribute('data-dk')) S.openDetails[d.getAttribute('data-dk')] = d.open;
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute('data-act') === 'open-vehicle') { e.preventDefault(); S.detailId = t.getAttribute('data-id'); render(); }
  });

  function dropTarget(el) { return el && el.closest ? el.closest('.dropzone') : null; }
  document.addEventListener('dragover', function (e) { var dz = dropTarget(e.target); if (dz) { e.preventDefault(); dz.classList.add('over'); } });
  document.addEventListener('dragleave', function (e) { var dz = dropTarget(e.target); if (dz && !dz.contains(e.relatedTarget)) dz.classList.remove('over'); });
  document.addEventListener('drop', function (e) {
    var dz = dropTarget(e.target); if (!dz) return;
    e.preventDefault(); dz.classList.remove('over');
    var raw = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []);
    var kind = dz.getAttribute('data-drop');
    if (kind === 'import') { if (raw[0]) handleImportFile(raw[0]); return; }
    var files = raw.filter(isImageFile);
    if (!files.length) return;
    if (kind === 'fine') runFineOCR(files); else if (kind === 'dep') runDepOCR(files); else if (kind === 'contract') runContractOCR(files);
  });
  document.addEventListener('paste', function (e) {
    if (S.modal) return;
    var files = [];
    var cd = e.clipboardData || window.clipboardData;
    if (cd) {
      if (cd.files && cd.files.length) files = Array.prototype.slice.call(cd.files);
      if (!files.length && cd.items) { for (var i = 0; i < cd.items.length; i++) { if (cd.items[i].kind === 'file') { var f = cd.items[i].getAsFile(); if (f) files.push(f); } } }
    }
    files = files.filter(isImageFile);
    if (!files.length) return;
    if (S.view === 'input' && S.inputMode === 'fine') { e.preventDefault(); runFineOCR(files); }
    else if (S.view === 'input' && S.inputMode === 'dep') { e.preventDefault(); runDepOCR(files); }
    else if (S.view === 'input' && S.inputMode === 'contract') { e.preventDefault(); runContractOCR(files); }
  });
  document.addEventListener('click', function (e) {
    var dz = dropTarget(e.target);
    if (dz && !(e.target.closest && (e.target.closest('label') || e.target.closest('input') || e.target.closest('button')))) {
      var inp = dz.querySelector('input[type=file]'); if (inp) inp.click();
    }
  });

  function handlePhotoUpload(input) {
    var vid = input.getAttribute('data-id');
    var catSel = input.getAttribute('data-cat-sel');
    var cat = (catSel && $(catSel) && $(catSel).value) || ($('photoCat') && $('photoCat').value) || '기타';
    var files = Array.prototype.slice.call(input.files || []);
    if (!files.length) return;
    var st = $('photoStatus');
    var i = 0;
    function next() {
      if (i >= files.length) { toast(files.length + '장 사진을 저장했습니다'); render(); return; }
      var file = files[i++];
      if (st) st.textContent = '업로드 중… ' + i + '/' + files.length;
      resizeImage(file, 1400, 0.82).then(function (dataUrl) {
        return api('uploadPhoto', { vehicleId: vid, name: file.name, mime: 'image/jpeg', data: dataUrl });
      }).then(function (res) {
        if (!res.ok) throw new Error(res.error || 'upload fail');
        var photo = { id: uid('ph'), fileId: res.fileId, cat: cat, name: file.name, mime: 'image/jpeg', uploadedAt: DT.nowISO(), uploadedBy: S.name };
        commit({ type: 'photo.add', vehicleId: vid, photo: photo, log: { action: '사진 등록', target: (S.calc.byId[vid] ? S.calc.byId[vid].v.vehicleNo : vid), detail: cat + ' · ' + file.name } });
        return next();
      }).catch(function (e) { if (st) st.textContent = '업로드 실패: ' + (e.message || e); });
    }
    next();
  }

  function resizeImage(file, maxSide, q) {
    return new Promise(function (resolve, reject) {
      var img = new Image(); var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var sc = Math.min(1, maxSide / Math.max(img.width, img.height));
        var w = Math.round(img.width * sc), h = Math.round(img.height * sc);
        var c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', q || 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('이미지 오류')); };
      img.src = url;
    });
  }

  function boot() {
    var t = '';
    try { t = localStorage.getItem('mm_token') || ''; } catch (e) { }
    if (t) {
      S.token = t;
      api('auth', { token: t }).then(function (res) {
        if (res.ok) { S.role = res.role; S.name = res.name; S.memberId = res.memberId; loadState(); startSession(); }
        else { kicked(res.error || '로그인이 필요합니다'); }
      }).catch(function () { loadState(); });
    } else renderGate();
  }

  /* ============================================================
     v3.4 웹앱 레이어 — 홈(카메라 고지서 촬영) · 3단계 과태료 입력
      ① 고지서 찍기(카메라 capture=environment / 앨범 / 문자·카톡 붙여넣기 / 직접 입력)
      ② 차량 선택(검색 · 자주 쓰는 차량 · OCR 추천은 '추천' 표시만, 자동 선택 금지)
      ③ 금액·내용·납부기한 확인 → 저장(기존 fine.add op 그대로 사용)
     기존 화면·DB·권한·동기화 로직은 그대로 두고 위에 얹기만 한다.
     ============================================================ */
  function tabIcon(id) {
    var p = {
      home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/>',
      fleet: '<path d="M4 6.5h16M4 12h16M4 17.5h10"/>',
      input: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
      ins: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
      master: '<path d="M4 20V11M10 20V4M16 20v-6M2 20h20"/>',
      logs: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
      audit: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'
    };
    return '<svg class="ti" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (p[id] || p.fleet) + '</svg>';
  }
  function camIcon(cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.1-1.7A1.5 1.5 0 0 1 10 3.6h4a1.5 1.5 0 0 1 1.2.7L16.3 6h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.4"/></svg>';
  }

  /* ---------------- 홈 (앱 첫 화면) ---------------- */
  function viewHome() {
    var rows = S.calc.rows;
    var unpaid = rows.filter(function (r) { return r.statusKey === 'danger'; }).sort(function (a, b) { return (b.unpaidShown || 0) - (a.unpaidShown || 0); }).slice(0, 4);
    var fines = (S.data.fines || []).slice().sort(function (a, b) { return String(a.createdAt || '') < String(b.createdAt || '') ? 1 : -1; }).slice(0, 3);
    var dow = ['일', '월', '화', '수', '목', '금', '토'][new Date(S.today + 'T00:00:00').getDay()] || '';
    var nm = String(S.name || '');
    if (isMaster() && nm && nm.indexOf('마스터') < 0 && nm.indexOf('대표') < 0) nm += ' 마스터';
    else if (!isMaster() && nm && nm.indexOf('담당') < 0) nm += ' 입력 담당자';
    var h = '<div class="home-hi"><span>' + esc(dv(S.today)) + ' ' + dow + '요일</span><b>' + esc(nm) + '</b></div>';
    h += '<button class="cam-cta" data-ff="start" type="button" aria-label="카메라로 고지서 찍어 과태료 등록">' +
      '<span class="cam-ico">' + camIcon() + '</span>' +
      '<span class="cam-tx"><b>고지서 찍고 과태료 등록</b><small>사진 한 장 → 차량 선택 → 금액 확인 → 저장</small></span>' +
      '<span class="cam-go" aria-hidden="true">›</span></button>';
    h += '<div class="quick-grid">' +
      '<button class="qbtn" data-act="tab" data-id="input" type="button"><span>＋</span>입금 캡처 등록</button>' +
      '<button class="qbtn" data-act="tab" data-id="fleet" type="button"><span>≡</span>차량·미수</button>' +
      '<button class="qbtn" data-act="tab" data-id="ins" type="button"><span>✓</span>보험·만기</button>' +
      (isMaster()
        ? '<button class="qbtn" data-act="open-notices" type="button"><span>!</span>미수 안내</button>'
        : '<button class="qbtn" data-act="tab" data-id="input" type="button"><span>≡</span>입금 내역</button>') +
      '</div>';
    h += summaryHTML();
    if (unpaid.length) {
      h += '<div class="home-sec-h"><b>미수 관리 차량</b><span>' + rows.filter(function (r) { return r.statusKey === 'danger'; }).length + '대</span></div><div class="home-list">' +
        unpaid.map(function (r) {
          return '<button class="home-row" type="button" data-act="open-vehicle" data-id="' + esc(r.v.id) + '"><span class="hr-l"><b>' + esc(r.v.vehicleNo) + ' · ' + esc(r.v.customer || '') + '</b><span>연체 D+' + esc(r.overdueDays) + ' · 일요금 ' + (Number(r.v.dailyRate) ? won(r.v.dailyRate) + '원' : '미입력') + '</span></span><span class="hr-r red">' + won(r.unpaidShown || 0) + '원</span></button>';
        }).join('') + '</div>';
    }
    if (fines.length) {
      h += '<div class="home-sec-h"><b>최근 과태료</b><span>전체 ' + (S.data.fines || []).length + '건</span></div><div class="home-list">' +
        fines.map(function (f) {
          var act = isMaster() ? 'fine-edit' : (f.vehicleId ? 'open-vehicle' : '');
          var att = act ? ' data-act="' + act + '" data-id="' + esc(act === 'fine-edit' ? f.id : f.vehicleId) + '"' : '';
          var inner = '<span class="hr-l"><b>' + esc(f.vehicleNo || '차량 미지정') + ' · ' + esc(f.description || '위반') + '</b><span>' + esc(f.violationAt || '-') + ' · ' + esc(f.matchedName || '임차인 미매칭') + '</span></span><span class="hr-r">' + won(f.amount) + '원<small>' + esc(f.status || '미납') + '</small></span>';
          return act ? '<button class="home-row" type="button"' + att + '>' + inner + '</button>' : '<div class="home-row">' + inner + '</div>';
        }).join('') + '</div>';
    }
    return h;
  }

  /* ---------------- 3단계 과태료 입력 흐름 ---------------- */
  function ffEmpty() { return { on: false, step: 1, query: '', vehicleId: null, draft: null, recId: null, text: '', pasteOpen: false }; }
  function emptyFineOcr() { return { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true, files: [], parsedFiles: 0, fromDetail: null }; }
  function emptyFineParsed() {
    return { vehicleId: null, vehicleNo: '', vehicleMatched: false, vehicleHint: '', violationAt: '', vDate: '', vTime: '', amount: 0, amountMissing: true, docKind: '', description: '', location: '', dueDate: '', noticeNo: '', serialNo: '', payerName: '', matchedName: '', matchedPhone: '', matchedContractId: null, matchNote: '', raw: '' };
  }
  function ensureFineParsed() { if (!S.fineOCR.parsed) S.fineOCR.parsed = emptyFineParsed(); return S.fineOCR.parsed; }
  function startFineFlow() {
    S.fineOCR = emptyFineOcr();
    S.fineFlow = { on: true, step: 1, query: '', vehicleId: null, draft: null, recId: null, text: '', pasteOpen: false };
    S.view = 'fine'; S.detailId = null; S.modal = null;
    render(); window.scrollTo(0, 0);
  }
  function fineFlowExit() {
    S.fineFlow = ffEmpty(); S.fineOCR = emptyFineOcr();
    S.view = 'home'; render(); window.scrollTo(0, 0);
  }
  function fineFlowAfterOcr() {
    ensureFineParsed();
    var p = S.fineOCR.parsed;
    S.fineFlow.step = 2; S.fineFlow.query = ''; S.fineFlow.vehicleId = null; S.fineFlow.draft = null;
    S.fineFlow.recId = (p && p.vehicleMatched && p.vehicleId) ? p.vehicleId : null;   /* 추천 표시용으로만 — 자동 선택 안 함 */
    render(); window.scrollTo(0, 0);
  }
  function ffStepper(step) {
    var names = ['고지서 찍기', '차량 선택', '금액 확인 · 저장'];
    return '<ol class="ff-steps" aria-label="진행 단계">' + names.map(function (n, i) {
      var k = i + 1;
      return '<li class="' + (k === step ? 'on' : (k < step ? 'done' : '')) + '"><i>' + (k < step ? '✓' : k) + '</i><span>' + n + '</span></li>';
    }).join('') + '</ol>';
  }
  function ffThumbsHTML() {
    var o = S.fineOCR;
    if (!o.files || !o.files.length) return '';
    return '<div class="ff-thumbs">' + o.files.map(function (f) { return f.url ? '<img src="' + f.url + '" alt="고지서 사진">' : ''; }).join('') + '</div>';
  }
  function ffStep1HTML() {
    var o = S.fineOCR, fl = S.fineFlow;
    var h = '<div class="ff-wrap"><div class="ff-bar"><button class="btn ghost sm" type="button" data-ff="exit">← 닫기</button><b>새 과태료 · 범칙금</b><span class="ff-b1">1/3</span></div>' + ffStepper(1);
    h += '<section class="ff-card ff-cam-card">' +
      '<div class="ff-cam-ico">' + camIcon() + '</div>' +
      '<h2>고지서를 사진으로 찍으세요</h2>' +
      '<p class="sub">과태료·범칙금 고지서를 찍으면<br>금액·위반일시·납부기한을 자동으로 읽습니다.</p>' +
      '<label class="ff-btn-cam" for="ffCam" role="button" tabindex="0">' + camIcon() + '<span>카메라로 고지서 찍기</span></label>' +
      '<input type="file" id="ffCam" accept="image/*" capture="environment" class="ff-file" aria-label="카메라로 고지서 촬영">' +
      '<label class="ff-btn-sub" for="ffAlbum" role="button" tabindex="0">앨범 · 파일에서 고르기</label>' +
      '<input type="file" id="ffAlbum" accept="image/*" multiple class="ff-file" aria-label="앨범에서 고지서 고르기">' +
      '<div class="hint mt12" style="line-height:1.5">여러 장은 <b>같은 고지서의 앞·뒷면</b>을 합쳐 읽을 때만 고르세요.<br>서로 다른 고지서는 한 장씩 따로 등록하세요.</div>' +
      '</section>';
    if (o.busy) {
      var pc = Math.round((o.progress || 0) * 100);
      h += '<section class="ff-card ff-busy"><div class="row between"><b>고지서를 읽는 중…</b><span class="ff-pct">' + pc + '%</span></div>' +
        '<div class="progress"><i style="width:' + pc + '%"></i></div>' +
        '<div class="hint mt8">처음 한 번은 글자 인식 엔진을 내려받느라 조금 더 걸릴 수 있어요.</div>' + ocrFileChipsList(o) + '</section>';
    }
    h += '<details class="ff-paste"' + (fl.pasteOpen ? ' open' : '') + ' data-ark="ff-paste"><summary>문자 · 카톡 · 조회화면 문구 붙여넣기</summary>' +
      '<textarea class="inp mt8" id="ffText" style="min-height:96px" placeholder="예: [서울시] 과태료 사전납부 안내&#10;차량번호 12가3456&#10;위반일시 2026.12.15 10:23&#10;사전납부금액 32,000원">' + esc(fl.text || '') + '</textarea>' +
      '<button class="btn primary lg block mt8" type="button" data-ff="parse-text">문구에서 고지서 정보 읽기</button></details>';
    h += '<div class="ff-alt"><button class="btn ghost" type="button" data-ff="manual">사진·문구 없이 직접 입력</button></div>';
    h += '<p class="ff-note">사진 글자 인식은 이 기기 브라우저 안에서만 처리됩니다. 저장할 때 고지서 원본 사진이 함께 보관됩니다.</p></div>';
    return h;
  }
  function ocrFileChipsList(o) {
    if (!o.files || !o.files.length) return '';
    return '<div class="file-chips">' + o.files.map(function (f) {
      var st = f.status === 'done' ? tag('인식 완료', 'ok') : (f.status === 'error' ? tag('실패', 'danger') : (f.status === 'run' ? tag('인식 중 ' + Math.round((f.progress || 0) * 100) + '%') : tag('대기')));
      return '<div class="file-chip">' + (f.url ? '<img src="' + f.url + '" alt="">' : '') + '<div class="fc-name">' + esc(f.name) + '</div>' + st + '</div>';
    }).join('') + '</div>';
  }
  function ffVehicleBtn(v, extraCls, badge) {
    var st = opStatusInfo(v);
    return '<button class="ff-veh ' + (extraCls || '') + '" type="button" data-ff="pick" data-id="' + esc(v.id) + '">' +
      '<span class="ff-veh-l"><b>' + esc(v.vehicleNo) + '</b><span class="plan">' + esc(v.planType || '-') + '</span>' +
      '<span class="ff-veh-sub">' + esc(v.customer || '임차인 미입력') + (v.phone ? ' · ' + esc(v.phone) : '') + ' · ' + esc(st.label) + '</span></span>' +
      (badge || '') + '<span class="ff-veh-go" aria-hidden="true">›</span></button>';
  }
  function ffFrequent(limit) {
    var cnt = {};
    (S.data.ledger || []).forEach(function (l) { if (l.vehicleId) cnt[l.vehicleId] = (cnt[l.vehicleId] || 0) + 1; });
    (S.data.fines || []).forEach(function (f) { if (f.vehicleId) cnt[f.vehicleId] = (cnt[f.vehicleId] || 0) + 1; });
    return S.data.vehicles.filter(function (v) { return cnt[v.id]; }).sort(function (a, b) { return (cnt[b.id] || 0) - (cnt[a.id] || 0); }).slice(0, limit || 4);
  }
  function ffVehicleListHTML() {
    var p = S.fineOCR.parsed || {};
    var q = String(S.fineFlow.query || '').trim().replace(/\s+/g, '').toLowerCase();
    var all = S.data.vehicles.slice();
    var h = '';
    if (q) {
      var hit = all.filter(function (v) {
        var hay = ((v.vehicleNo || '') + (v.customer || '') + (v.phone || '') + phoneDigits(v.phone || '') + (v.model || '')).replace(/\s+/g, '').toLowerCase();
        return hay.indexOf(q) >= 0;
      });
      h += '<div class="ff-sec-h"><b>검색 결과</b><span>' + hit.length + '대</span></div>';
      h += hit.length ? hit.map(function (v) { return ffVehicleBtn(v, v.id === S.fineFlow.recId ? 'rec' : '', v.id === S.fineFlow.recId ? '<span class="tag ok">추천</span>' : ''); }).join('')
        : '<div class="ff-empty">일치하는 차량이 없습니다.<br>차량번호 · 임차인 이름 · 연락처로 검색해 보세요.</div>';
      return h;
    }
    if (S.fineFlow.recId) {
      var rv = all.filter(function (v) { return v.id === S.fineFlow.recId; })[0];
      if (rv) {
        h += '<div class="ff-sec-h rec"><b>추천</b><span>고지서에서 읽은 차량번호와 일치</span></div>' +
          ffVehicleBtn(rv, 'rec', '<span class="tag solid">추천</span>') +
          '<div class="ff-rec-note">자동 선택은 하지 않았어요 — 이 차량이 맞는지 확인하고 눌러 주세요.</div>';
      }
    } else if ((p.vehicleHint || p.vehicleNo) && !p.vehicleMatched) {
      h += '<div class="ff-unmatched">사진에서 읽힌 번호 <b>' + esc(p.vehicleHint || p.vehicleNo) + '</b> — 등록된 차량과 일치하지 않아요. 아래에서 직접 골라 주세요.</div>';
    }
    var freq = ffFrequent(4);
    if (freq.length) {
      h += '<div class="ff-sec-h"><b>자주 쓰는 차량</b><span>입금·과태료 기록 많은 순</span></div><div class="ff-chips">' + freq.map(function (v) {
        return '<button class="ff-chip" type="button" data-ff="pick" data-id="' + esc(v.id) + '"><b>' + esc(v.vehicleNo) + '</b><span>' + esc(v.customer || '') + '</span></button>';
      }).join('') + '</div>';
    }
    h += '<div class="ff-sec-h"><b>전체 차량</b><span>' + all.length + '대</span></div>' + all.map(function (v) { return ffVehicleBtn(v); }).join('');
    return h;
  }
  function refreshFFList() {
    var el = $('ffVehicleList'); if (el) el.innerHTML = ffVehicleListHTML();
  }
  function ffPick(vid) {
    var v = S.data.vehicles.filter(function (x) { return x.id === vid; })[0];
    if (!v) return;
    ensureFineParsed();
    if (S.fineFlow.vehicleId !== vid) S.fineFlow.draft = null;
    S.fineFlow.vehicleId = vid; S.fineFlow.step = 3;
    render(); window.scrollTo(0, 0);
  }
  function ffMatchedFor(veh, when) {
    if (!veh) return null;
    var vd = (String(when || '').match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
    var cs = veh.contracts || [];
    if (vd) {
      var m = cs.filter(function (c) { return c.start && c.start <= vd && (!c.end || c.end >= vd); })[0] || null;
      if (m) return m;
    }
    if (!cs.length && veh.customer) return { id: null, customer: veh.customer, phone: veh.phone || '', start: veh.startDate || '', end: '', _fallback: true };
    return null;
  }
  function ffStep2HTML() {
    var p = S.fineOCR.parsed || {}, o = S.fineOCR;
    var chips = [];
    if (p.docKind) chips.push('<span class="ff-sumc"><i>문서</i><b>' + esc(p.docKind) + '</b></span>');
    if (p.amount) chips.push('<span class="ff-sumc"><i>금액</i><b>' + won(p.amount) + '원</b></span>');
    if (p.violationAt) chips.push('<span class="ff-sumc"><i>위반일시</i><b>' + esc(p.violationAt) + '</b></span>');
    if (p.description) chips.push('<span class="ff-sumc"><i>내용</i><b>' + esc(p.description) + '</b></span>');
    if (p.dueDate) chips.push('<span class="ff-sumc"><i>납부기한</i><b>' + esc(p.dueDate) + '</b></span>');
    var sum = chips.length ? '<div class="ff-sum">' + chips.join('') + '</div>'
      : '<div class="ff-sum fail">고지서에서 금액을 읽지 못했어요. 아래에서 차량을 고른 뒤 금액을 직접 입력하면 됩니다.</div>';
    if (o.error && chips.length && !o.parsed) sum += '<div class="hint mt8 red">' + esc(o.error) + '</div>';
    return '<div class="ff-wrap">' +
      '<div class="ff-bar"><button class="btn ghost sm" type="button" data-ff="back1">← 다시 찍기</button><b>차량 선택</b><span class="ff-b1">2/3</span></div>' + ffStepper(2) +
      ffThumbsHTML() + sum +
      '<div class="ff-search-wrap"><input class="inp lg" id="ffQuery" type="search" placeholder="차량번호 · 임차인 · 연락처 검색" value="' + esc(S.fineFlow.query || '') + '" autocomplete="off" enterkeyhint="search"></div>' +
      '<div id="ffVehicleList">' + ffVehicleListHTML() + '</div>' +
      '<div class="ff-none"><button class="btn ghost sm" type="button" data-ff="picknone">목록에 없음 — 차량 미지정으로 저장</button></div>' +
      '</div>';
  }
  function ffStep3HTML() {
    var p = ensureFineParsed();
    var vid = S.fineFlow.vehicleId || '';
    var veh = vid ? S.data.vehicles.filter(function (v) { return v.id === vid; })[0] : null;
    if (vid && !veh) { S.fineFlow.step = 2; return ffStep2HTML(); }
    var d = S.fineFlow.draft || { amount: p.amount || '', description: p.description || '', violationAt: p.violationAt || '', dueDate: p.dueDate || '', location: p.location || '', noticeNo: p.noticeNo || '', serialNo: p.serialNo || '', deductDeposit: false };
    var m = ffMatchedFor(veh, d.violationAt);
    var matchHtml = '<b>매칭 임차인:</b> ' + (veh
      ? (m ? '<span style="font-weight:800">' + esc(m.customer) + ' ' + esc(m.phone || '') + '</span> <span class="hint">' + (m._fallback ? '(계약 이력 없음 — 차량 등록 임차인 기준)' : '(위반일시 당시 운행 계약)') + '</span>'
        : '<span class="red">' + (d.violationAt ? '해당 일시 운행 계약 없음' : '위반일시를 입력하면 임차인을 찾습니다') + '</span>')
      : '<span class="red">차량 미지정 — 차량번호 없이 저장됩니다</span>') + (p.payerName ? ' · 고지서 납부자 ' + esc(p.payerName) : '');
    var extraOpen = !!(d.location || d.noticeNo || d.serialNo);
    var picked = veh
      ? '<div class="ff-picked"><span class="ff-veh-l"><b>' + esc(veh.vehicleNo) + '</b><span class="plan">' + esc(veh.planType || '-') + '</span><span class="ff-veh-sub">' + esc(veh.customer || '') + (veh.phone ? ' · ' + esc(veh.phone) : '') + '</span></span><button class="btn sm" type="button" data-ff="back2">변경</button></div>'
      : '<div class="ff-picked"><span class="ff-veh-l"><b>차량 미지정</b><span class="ff-veh-sub">고지서에 읽힌 번호: ' + esc(p.vehicleNo || p.vehicleHint || '없음') + '</span></span><button class="btn sm" type="button" data-ff="back2">변경</button></div>';
    return '<div class="ff-wrap">' +
      '<div class="ff-bar"><button class="btn ghost sm" type="button" data-ff="back2">← 차량 변경</button><b>금액 확인 · 저장</b><span class="ff-b1">3/3</span></div>' + ffStepper(3) +
      picked + ffThumbsHTML() +
      '<form id="fFineConfirm" class="card-form ff-form" autocomplete="off">' +
      '<input type="hidden" name="vehicleId" id="fineVehicle" value="' + esc(vid) + '">' +
      (p.amountMissing && !String(d.amount || '').trim() ? '<div class="ff-warn">고지서에서 금액을 읽지 못했어요 — 고지서를 보고 직접 입력해 주세요.</div>' : '') +
      '<div class="ff-amt-box"><label for="fineAmount">' + (p.docKind === '범칙금' ? '범칙금 금액 (1차 납부)' : '사전납부 · 납부 금액') + '</label><div class="ff-amt-in"><input class="ff-amt" type="number" inputmode="numeric" name="amount" id="fineAmount" step="100" min="0" placeholder="0" value="' + esc(d.amount) + '"><span>원</span></div></div>' +
      '<div class="field"><label for="fineDesc">위반내용</label><input class="inp lg" name="description" id="fineDesc" placeholder="예: 신호위반 · 속도위반 · 주정차위반" value="' + esc(d.description) + '"></div>' +
      '<div class="ff-row2">' +
      '<div class="field"><label for="fineWhen">위반일시</label><input class="inp lg" name="violationAt" id="fineWhen" data-act="fine-when" placeholder="2026-12-15 14:30" value="' + esc(d.violationAt) + '"></div>' +
      '<div class="field"><label for="fineDue">납부기한</label><input class="inp lg" type="date" name="dueDate" id="fineDue" value="' + esc(d.dueDate) + '"></div>' +
      '</div>' +
      '<div class="mt8 fine-match" id="fineMatch">' + matchHtml + '</div>' +
      '<details class="ff-more"' + ((extraOpen || S.fineFlow.moreOpen) ? ' open' : '') + ' data-ark="ff-more"><summary>추가 정보 (위반장소 · 고지서번호 · 일련번호)</summary>' +
      '<div class="field mt8"><label for="fineLoc">위반장소</label><input class="inp" name="location" id="fineLoc" value="' + esc(d.location) + '"></div>' +
      '<div class="field mt8"><label for="fineNoticeNo">과태료 고지서번호 · 통고서번호</label><input class="inp" name="noticeNo" id="fineNoticeNo" value="' + esc(d.noticeNo) + '"></div>' +
      '<div class="field mt8"><label for="fineSerialNo">일련번호</label><input class="inp" name="serialNo" id="fineSerialNo" value="' + esc(d.serialNo) + '"></div>' +
      '</details>' +
      '<label class="checkrow mt12"><input type="checkbox" name="deductDeposit"' + (d.deductDeposit ? ' checked' : '') + '> 보증금/미수금 차감 등록 (체크 안 하면 미납으로 등록)</label>' +
      '<div class="ff-save"><button class="ff-btn-save" type="submit">과태료 등록 저장</button>' +
      (isMaster() ? '<button class="btn lg" type="button" data-act="fine-sms">안내 문자 생성</button>' : '') + '</div>' +
      '<div class="row mt8"><button class="btn ghost sm" type="button" data-ff="restep1">사진 다시 찍기</button><button class="btn ghost sm" type="button" data-ff="exit">취소</button></div>' +
      '</form></div>';
  }
  function viewFineFlow() {
    if (!S.fineFlow || !S.fineFlow.on) { S.view = 'home'; return viewHome(); }
    if (S.fineFlow.step === 2) return ffStep2HTML();
    if (S.fineFlow.step === 3) return ffStep3HTML();
    return ffStep1HTML();
  }
  function ffReadDraft() {
    if (S.view !== 'fine' || !S.fineFlow.on || S.fineFlow.step !== 3) return;
    if (!$('fineAmount')) return;
    var g = function (id) { var el = $(id); return el ? el.value : ''; };
    var chk = document.querySelector('#fFineConfirm input[name="deductDeposit"]');
    S.fineFlow.draft = {
      amount: g('fineAmount'), description: g('fineDesc'), violationAt: g('fineWhen'), dueDate: g('fineDue'),
      location: g('fineLoc'), noticeNo: g('fineNoticeNo'), serialNo: g('fineSerialNo'), deductDeposit: chk ? !!chk.checked : false
    };
  }
  function ffParseText(text) {
    var t = String(text || '').trim();
    if (!t) { toast('붙여넣은 문구가 없습니다'); return; }
    S.fineOCR = emptyFineOcr();
    S.fineOCR.raw = t;
    S.fineOCR.parsed = MMOcr.parseFine(t, { vehicles: S.data.vehicles, today: S.today });
    S.fineFlow.text = t; S.fineFlow.pasteOpen = true;
    if (S.fineFlow.on) fineFlowAfterOcr();
    else render();
  }

  /* ---------------- 문자 안내 모달 (기존 호출부 openSms 복구) ---------------- */
  function openSms(vid, tplKey, fine) {
    var v = vid ? S.data.vehicles.filter(function (x) { return x.id === vid; })[0] : null;
    if (!v && !fine) { toast('차량을 찾을 수 없습니다'); return; }
    var name = (fine && fine.matchedName) || (v && v.customer) || '';
    var phone = (fine && fine.matchedPhone) || (v && v.phone) || '';
    var plate = (v && v.vehicleNo) || (fine && fine.vehicleNo) || '';
    var co = (S.data.settings && S.data.settings.companyName) || '맥시멈모빌리티';
    var fl = fine ? ('· 차량 ' + plate + (fine.violationAt ? ' · ' + fine.violationAt : '') + (fine.description ? ' · ' + fine.description : '') + (fine.amount ? ' · ' + won(fine.amount) + '원' : '') + (fine.dueDate ? ' · 납부기한 ' + fine.dueDate : '') + (fine.noticeNo ? ' · 고지서번호 ' + fine.noticeNo : '')) : '';
    var templates = [];
    if (fine || tplKey === 'fine') {
      templates.push({ label: '과태료 안내', text: name + '님, 안녕하세요. ' + co + '입니다.\n' + fl + '\n위반일시 기준 운행 계약 차량으로 확인되어 안내드립니다. 확인 후 회신 부탁드립니다.' });
      templates.push({ label: '과태료 간단', text: '[' + co + '] ' + (name ? name + '님 ' : '') + '과태료 고지 안내 ' + fl + ' 문의 주세요.' });
    }
    if (tplKey !== 'fine') {
      var unpaid = 0;
      if (v && S.calc && S.calc.byId[v.id]) { var rr = S.calc.byId[v.id]; if (rr.statusKey === 'danger') unpaid = rr.unpaidShown || 0; }
      templates.push({ label: '미수 안내', text: name + '님, ' + co + '입니다.\n' + plate + (unpaid ? ' 미수금 ' + won(unpaid) + '원' : '') + ' 관련 안내드립니다. 확인 부탁드립니다.' });
      templates.push({ label: '계약 만기', text: name + '님, ' + co + '입니다. ' + plate + ' 계약 만기 안내드립니다. 연장 여부 회신 부탁드립니다.' });
    }
    openModal({ type: 'sms', to: phone, templates: templates, tplIdx: 0, text: templates[0].text, vehicleId: vid || '', fineId: (fine && fine.id) || null });
  }

  /* ---------------- 웹앱 이벤트 (기존 onClick/onChange/onInput 위에 얹음) ---------------- */
  document.addEventListener('click', function (e) {
    var tg = e.target;
    if (!tg || !tg.closest) return;
    var tabBtn = tg.closest('[data-act="tab"]');
    if (tabBtn && S.fineFlow && S.fineFlow.on) { S.fineFlow = ffEmpty(); S.fineOCR = emptyFineOcr(); }
    if (tg.closest('[data-act="logout"]')) { S.fineFlow = ffEmpty(); S.fineOCR = emptyFineOcr(); S.view = 'home'; }
    var cbtn = tg.closest('[data-act="fine-parse-clear"]');
    if (cbtn) { S.fineText = ''; S.fineOCR = emptyFineOcr(); render(); return; }
    var pbtn = tg.closest('[data-act="fine-parse-text"]');
    if (pbtn) {
      var ta = $('fineText'); var txt = ta ? ta.value : (S.fineText || '');
      if (!String(txt).trim()) { toast('붙여넣은 문구가 없습니다'); return; }
      ensureFineParsed();
      S.fineOCR = { busy: false, progress: 0, raw: txt, parsed: MMOcr.parseFine(txt, { vehicles: S.data.vehicles, today: S.today }), error: '', include: true, files: [], parsedFiles: 0, fromDetail: null };
      S.fineText = txt; render(); window.scrollTo(0, 0);
      toast('문구에서 고지서 정보를 읽었습니다 — 차량·금액을 확인하세요');
      return;
    }
    var t = tg.closest('[data-ff]');
    if (!t) return;
    var act = t.getAttribute('data-ff');
    if (act === 'start') { startFineFlow(); return; }
    if (act === 'exit') { fineFlowExit(); return; }
    if (act === 'manual') {
      S.fineOCR = emptyFineOcr(); S.fineOCR.parsed = emptyFineParsed();
      S.fineFlow.on = true; S.fineFlow.step = 2; S.fineFlow.query = ''; S.fineFlow.vehicleId = null; S.fineFlow.draft = null; S.fineFlow.recId = null;
      render(); window.scrollTo(0, 0); return;
    }
    if (act === 'back1') { S.fineOCR = emptyFineOcr(); S.fineFlow.step = 1; S.fineFlow.vehicleId = null; S.fineFlow.draft = null; S.fineFlow.recId = null; render(); window.scrollTo(0, 0); return; }
    if (act === 'restep1') { S.fineOCR = emptyFineOcr(); S.fineFlow.step = 1; S.fineFlow.vehicleId = null; S.fineFlow.draft = null; S.fineFlow.recId = null; render(); window.scrollTo(0, 0); return; }
    if (act === 'back2') { S.fineFlow.step = 2; render(); window.scrollTo(0, 0); return; }
    if (act === 'pick') { ffPick(t.getAttribute('data-id')); return; }
    if (act === 'picknone') { S.fineFlow.vehicleId = ''; S.fineFlow.step = 3; S.fineFlow.draft = null; render(); window.scrollTo(0, 0); return; }
    if (act === 'parse-text') {
      var ta2 = $('ffText'); var txt2 = ta2 ? ta2.value : (S.fineFlow.text || '');
      if (!String(txt2).trim()) { toast('붙여넣은 문구가 없습니다'); return; }
      S.fineFlow.text = txt2;
      ffParseText(txt2); return;
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'ffCam' || t.id === 'ffAlbum') {
      var files = Array.prototype.slice.call(t.files || []);
      if (files.length) runFineOCR(files, { flow: true });
      try { t.value = ''; } catch (err) { }
      return;
    }
    if (t.id === 'ffText') { if (S.fineFlow) S.fineFlow.text = t.value; return; }
    if (t.id === 'fineText') { S.fineText = t.value; return; }
    if (S.view === 'fine' && S.fineFlow.on && S.fineFlow.step === 3) {
      ffReadDraft();
      if (t.id === 'fineWhen') { S.fineFlow.draft.violationAt = t.value; }
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'ffQuery') { if (S.fineFlow) S.fineFlow.query = t.value; refreshFFList(); return; }
    if (t.id === 'ffText') { if (S.fineFlow) { S.fineFlow.text = t.value; S.fineFlow.pasteOpen = true; } return; }
    if (t.id === 'fineText') { S.fineText = t.value; return; }
    if (S.view === 'fine' && S.fineFlow.on && S.fineFlow.step === 3) ffReadDraft();
  });
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || d.tagName !== 'DETAILS' || !d.getAttribute) return;
    var k = d.getAttribute('data-ark');
    if (k === 'ff-paste' && S.fineFlow) S.fineFlow.pasteOpen = d.open;
    if (k === 'ff-more' && S.fineFlow) S.fineFlow.moreOpen = d.open;
  }, true);
  /* 저장 전 검증 (capture — 앱 onSubmit 보다 먼저) */
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.id !== 'fFineConfirm' || !(S.fineFlow && S.fineFlow.on)) return;
    ffReadDraft();
    var d = S.fineFlow.draft || {};
    if (!(Number(d.amount) > 0)) {
      e.preventDefault(); e.stopPropagation();
      toast('금액을 입력해 주세요');
      var a = $('fineAmount'); if (a) { a.focus(); try { a.select(); } catch (err) { } }
      return;
    }
  }, true);
  /* 저장 직후(앱 onSubmit 이 fineRegister 실행) 흐름 정리 → 홈으로 */
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.id !== 'fFineConfirm') return;
    if (S.fineFlow && S.fineFlow.on) {
      S.fineFlow = ffEmpty();
      if (S.view === 'fine') { S.view = 'home'; render(); window.scrollTo(0, 0); }
    }
  });

  window.MMApp = { S: S, render: render, poll: poll, isMaster: isMaster, dueSoon: isDueSoon };
  boot();
})();
