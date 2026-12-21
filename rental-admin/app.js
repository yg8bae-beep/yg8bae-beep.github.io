/* ============================================================
   맥시멈모빌리티 리스·렌탈 통합관리 — v3
   - 단순 UI: 차량·미수 / 사진·입금 등록 / 보험·만기 / (마스터) 정산·초대
   - 마스터(대표님): 전체 관리 + 수익·마진·10% 정산 + 초대 + 삭제·초기화
   - 입력 담당자(서브): 조회 + 입금/과태료/계약서/보험 입력만
     · 수익성 데이터(정산 금액·누적 수익·마진율 등)는 UI/DOM에 렌더링 자체를 하지 않음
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
    view: 'fleet', fleetFilter: 'all', fleetOpFilter: 'all', fleetQuery: '',
    inputMode: null,
    detailId: null,
    ledgerQuery: '', ledgerMonth: '',
    modal: null,
    depOCR: { busy: false, progress: 0, raw: '', txs: [], error: '', text: '', files: [] },
    fineOCR: { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true, files: [], parsedFiles: 0 },
    contractOCR: { busy: false, progress: 0, raw: '', parsed: null, error: '', files: [] },
    photoURLs: {}, photoLoading: {},
    archiveQuery: '', archiveCat: 'all',
    invite: null, note: '',
    openDetails: {}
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
  function todayStr() { return DT.today(); }
  function agoTxt(days) { if (days === null || days === undefined) return '-'; if (days <= 0) return '오늘'; return days + '일 전'; }
  function isMaster() { return S.role === 'master'; }
  function phoneDigits(p) { return String(p || '').replace(/[^0-9]/g, ''); }
  function smsHref(phone, body) { return 'sms:' + phoneDigits(phone) + (body ? '?body=' + encodeURIComponent(body) : ''); }
  function kv(k, val) { return '<span class="k">' + k + '</span><span>' + (val || val === 0 ? esc(val) : '<span class="sub">-</span>') + '</span>'; }
  function fineStatusBadge(f) {
    if (f.status === '납부완료') return '<span class="badge ok">납부완료</span>';
    if (f.deductDeposit) return '<span class="badge orange">보증금 차감</span>';
    return '<span class="badge danger">미납</span>';
  }

  /* 차량 운영 상태 (v3.1) — 기존 '운행중' 값은 그대로 🟢 대여중으로 호환 */
  var OP_STATUS = [
    { v: '운행중', label: '🟢 대여중', cls: 'ok' },
    { v: '공차', label: '🟡 대기(공차)', cls: 'warn' },
    { v: '수리중', label: '🔧 정비중', cls: 'warn' },
    { v: '사고·보험처리중', label: '🚨 사고·보험처리중', cls: 'danger' },
    { v: '연체회수', label: '⛔ 연체회수', cls: 'danger' },
    { v: '반납완료', label: '⬛ 반납완료', cls: 'idle' }
  ];
  function opStatusInfo(v) {
    var s = (v && v.status) || '운행중';
    for (var i = 0; i < OP_STATUS.length; i++) if (OP_STATUS[i].v === s) return OP_STATUS[i];
    return { v: s, label: s, cls: 'warn' };
  }
  function opStatusLabel(s) { return opStatusInfo({ status: s }).label; }
  function payTypeLabel(r) {
    var t = r.payType || '';
    if (t === '선불월납') return '선불 월납';
    if (t === '후불일납') return '후불 일납';
    if (t === '후불주납') return '후불 주납';
    return '후불 주납 (기본)';
  }
  function ddayTxt(d) { return d === null || d === undefined ? '' : (d > 0 ? 'D-' + d : (d === 0 ? 'D-0 (오늘)' : 'D+' + (-d))); }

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
    if (op.log) {
      d.logs = d.logs || [];
      d.logs.push({ id: uid('lg'), ts: DT.nowISO(), by: S.name || '-', role: S.role || '-', action: op.log.action || op.type, target: op.log.target || '', detail: op.log.detail || '' });
      if (d.logs.length > 400) d.logs = d.logs.slice(-400);
    }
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
    if (S.depOCR.busy || S.fineOCR.busy || (S.contractOCR && S.contractOCR.busy)) return false;
    var a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return false;
    return true;
  }
  function showBanner(msg, onclick) {
    var b = $('banner'); if (!b) return;
    b.innerHTML = '<button class="btn gold sm" id="btnBannerRefresh">' + esc(msg) + '</button>';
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
      html += '<div class="panel" style="border-color:var(--red);background:rgba(255,93,93,.08)"><b style="color:var(--red)">⛔ ' + esc(S.kickedMsg) + '</b><div class="sub mt8">대표님(마스터)이 이 기기의 관리자 권한을 해제했습니다. 다시 사용하려면 대표님께 새 초대 링크를 받아 주세요.</div></div>';
    }
    html += '<div class="gate-brand"><div class="brand-mark">M</div><div class="brand-txt"><b>MAXIMUM MOBILITY</b><span>리스·렌탈 통합관리</span></div></div>';
    if (invite) {
      html += '<h1>초대 링크로 합류</h1><div class="sub mb8">이름만 입력하면 바로 합류됩니다. (입력 담당자)</div>' +
        '<form id="fJoin" class="mt12">' +
        '<div class="field"><label>이름</label><input class="input" name="name" id="joinName" placeholder="예: 김실장" autocomplete="off" required maxlength="20"></div>' +
        '<button class="btn gold lg block mt16" type="submit"' + (S.gateBusy ? ' disabled' : '') + '>' + (S.gateBusy ? '합류 중…' : '합류하기') + '</button>' +
        '</form>' +
        (S.gateErr ? '<div class="mt12" style="color:var(--red);font-weight:800">' + esc(S.gateErr) + '</div>' : '') +
        '<div class="hint mt12">초대 링크는 1회용이며 7일 후 만료됩니다.</div>';
    } else {
      html += '<h1>대표님(마스터) 로그인</h1><div class="sub mb8">마스터 키를 입력해 주세요.</div>' +
        '<form id="fLogin" class="mt12">' +
        '<div class="field"><label>마스터 키</label><input class="input" name="key" id="loginKey" type="password" placeholder="MM-MASTER-…" autocomplete="off" required></div>' +
        '<button class="btn gold lg block mt16" type="submit"' + (S.gateBusy ? ' disabled' : '') + '>' + (S.gateBusy ? '확인 중…' : '🔓 로그인') + '</button>' +
        '</form>' +
        (S.gateErr ? '<div class="mt12" style="color:var(--red);font-weight:800">' + esc(S.gateErr) + '</div>' : '') +
        '<div class="hint mt12">직원(입력 담당자)은 대표님이 보내드린 <b>초대 링크</b>로 접속해 이름만 입력하면 됩니다.</div>';
    }
    app.innerHTML = '<div class="gate"><div class="gate-card">' + html + '</div></div>';
    document.body.classList.add('gate-mode');
  }

  function kicked(msg) {
    S.kickedMsg = msg || '권한이 해제되었습니다';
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
    }).catch(function (e) { S.gateBusy = false; S.gateErr = '네트워크 오류: ' + (e.message || e); renderGate(); });
  }

  function loadState() {
    return api('getState').then(function (res) {
      if (!res.ok) { if (res.code === 'AUTH' || res.code === 'REVOKED') { kicked(res.error); } else S.gateErr = res.error; renderGate(); return; }
      S.version = res.version; S.server = res.data; S.data = res.data; S.pending = [];
      S.conn = 'ok'; S.lastSync = new Date(); S.today = DT.today();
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
      ? '<span class="role-badge master" id="roleBadge">👑 마스터</span>'
      : '<span class="role-badge staff" id="roleBadge">📝 입력 담당자</span>';
  }

  function tabs() {
    var a = [
      { id: 'fleet', ic: '🏍️', label: '차량·미수', short: '차량·미수' },
      { id: 'input', ic: '📸', label: '사진·입금 등록', short: '사진·입금' },
      { id: 'ins', ic: '🛡️', label: '보험·만기', short: '보험·만기' }
    ];
    if (isMaster()) a.push({ id: 'master', ic: '💰', label: '정산·초대', short: '정산·초대' });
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
      return '<button class="tab ' + (S.view === t.id ? 'on' : '') + '" data-act="tab" data-id="' + t.id + '">' + t.ic + ' ' + esc(t.label) + (c ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
    }).join('');
    return '<header class="topbar"><div class="tb-in">' +
      '<div class="brand"><div class="brand-mark">M</div><div class="brand-txt"><b>MAXIMUM MOBILITY</b><span>리스·렌탈 관리</span></div></div>' +
      '<div class="tb-right">' + syncBadge() + roleBadge() +
      '<button class="icon-btn" data-act="logout" title="로그아웃" aria-label="로그아웃">⏻</button>' +
      '</div></div>' +
      '<nav class="tabs">' + tb + '</nav></header>';
  }
  function bottomNavHTML() {
    var list = tabs();
    return '<nav class="bottom-nav" style="--n:' + list.length + '">' + list.map(function (t) {
      var c = tabCount(t.id);
      return '<button class="bn ' + (S.view === t.id ? 'on' : '') + '" data-act="tab" data-id="' + t.id + '"><span class="ic">' + t.ic + '</span>' + esc(t.short) + (c ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
    }).join('') + '</nav>';
  }

  function viewHTML() {
    switch (S.view) {
      case 'fleet': return viewFleet();
      case 'input': return viewInput();
      case 'ins': return viewIns();
      case 'master': return viewMaster();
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
    if (!isMaster() && S.view === 'input' && S.inputMode === 'reset') S.inputMode = null;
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
  }

  function afterRender() {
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
     1) 차량 · 미수
     ============================================================ */
  function fleetFilterFn(r) {
    var f = S.fleetFilter;
    if (f === 'unpaid') return r.statusKey === 'danger';
    if (f === 'normal') return r.statusKey === 'ok';
    return true;
  }
  function fleetRows() {
    var q = S.fleetQuery.trim().replace(/\s+/g, '').toLowerCase();
    return S.calc.rows.filter(function (r) {
      if (S.fleetOpFilter && S.fleetOpFilter !== 'all') { if (((r.v.status || '운행중') !== S.fleetOpFilter)) return false; }
      if (!fleetFilterFn(r)) return false;
      if (!q) return true;
      var v = r.v;
      return ((v.vehicleNo || '') + (v.customer || '') + (v.phone || '') + (v.notes || '')).replace(/\s+/g, '').toLowerCase().indexOf(q) >= 0;
    });
  }
  function stateText(r) {
    if (r.statusKey === 'idle') {
      return { cls: 'none', big: opStatusInfo(r.v).label, sub: '운영중지 · 관리대장 제외' };
    }
    if (r.statusKey === 'ok') {
      var sub = '';
      if (r.payPhase === 'exempt') sub = '입금 불필요';
      else if (r.payPhase === 'paid') sub = (r.payType === '선불월납' ? '선불 만료 ' : '입금 완료 ') + dv(r.coveredEnd) + ' (' + ddayTxt(DT.diff(S.today, r.coveredEnd)) + ')';
      else if (r.payPhase === 'window') sub = '입금 예정 ' + dv(r.normalUntil) + ' (' + ddayTxt(DT.diff(S.today, r.normalUntil)) + ')';
      return { cls: 'ok', big: '🟢 정상 대여중', sub: sub };
    }
    if (r.unpaid === null) return { cls: 'none', big: r.status, sub: '일요금을 확인하세요' };
    if (r.statusKey === 'danger') {
      var note = (r.status === '입금 기록 없음') ? '입금 기록 없음' : ('연체 D+' + r.overdueDays);
      return { cls: 'red', big: '🚨 미수 관리대장', sub: '미수 ' + wonW(r.unpaidShown || r.unpaid || 0) + ' · ' + note };
    }
    return { cls: 'none', big: r.status, sub: '' };
  }
  function endText(r) {
    if (!r.contractEnd) return '만기 미정';
    var v = r.v, d = r.endDday, lease = v.planType === '리스' || !!v.endOverride;
    var label = lease ? '만기' : '월 갱신';
    var dd = d < 0 ? ('+' + (-d) + '일 지남') : (d === 0 ? '오늘' : ('D-' + d));
    return label + ' ' + dv(r.contractEnd) + ' (' + dd + ')';
  }
  function vrowHTML(r) {
    var v = r.v, st = stateText(r), op = opStatusInfo(v);
    var tags = '<span class="pill">' + esc(v.planType || '-') + '</span>' +
      ' <span class="pill ' + op.cls + '">' + esc(op.label) + '</span>' +
      (v.payType === '선불월납' ? ' <span class="pill gold">선불 월납</span>' : '');
    var noteTxt = String(v.notes || '').replace(/\s+/g, ' ').trim();
    return '<button class="vrow' + (r.dueNow ? ' hit' : '') + '" data-act="open-vehicle" data-id="' + v.id + '">' +
      '<div class="vr-main"><div class="vr-plate">' + esc(v.vehicleNo) + ' ' + tags + '</div><div class="vr-name">' + esc(v.customer || '고객 미입력') + '</div>' +
        (noteTxt ? '<div class="vr-note">📝 ' + esc(noteTxt.slice(0, 60)) + (noteTxt.length > 60 ? '…' : '') + '</div>' : '') + '</div>' +
      '<div class="vr-status"><div class="vr-state ' + st.cls + '">' + esc(st.big) + (st.sub ? ' <span class="vr-sub">· ' + esc(st.sub) + '</span>' : '') + '</div>' +
        '<div class="vr-sub">' + esc(endText(r)) + '</div>' +
        (isMaster() ? '<div class="vr-profit">누적 수익 ' + wonW(r.netProfit) + ' · 마진 ' + (r.margin === null ? '-' : r.margin + '%') + '</div>' : '') +
      '</div><div class="vr-chev">›</div></button>';
  }
  function fleetListHTML() {
    var rows = fleetRows();
    if (!rows.length) return '<div class="panel"><div class="sub">조건에 맞는 차량이 없습니다.</div></div>';
    return rows.map(vrowHTML).join('');
  }
  function refreshFleetList() {
    var el = $('fleetList'); if (!el) return;
    el.innerHTML = fleetListHTML();
  }

  function viewFleet() {
    var s = S.calc.sum, rows = fleetRows();
    var chips = [
      { id: 'all', t: '전체', n: S.calc.rows.length },
      { id: 'normal', t: '🟢 정상 대여중', n: s.normalCount, cls: 'green' },
      { id: 'unpaid', t: '🚨 미수 관리대장', n: s.managedCount, cls: 'red' }
    ].map(function (ch) {
      return '<button class="chip ' + (ch.cls || '') + ' ' + (S.fleetFilter === ch.id ? 'on' : '') + '" data-act="fleet-filter" data-id="' + ch.id + '">' + ch.t + ' <b>' + ch.n + '</b></button>';
    }).join('');
    var opOpts = '<option value="all"' + (S.fleetOpFilter === 'all' ? ' selected' : '') + '>전체 운영 상태</option>' + OP_STATUS.map(function (o) {
      return '<option value="' + esc(o.v) + '"' + (S.fleetOpFilter === o.v ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    }).join('');
    var cards = '<div class="stat-cards">' +
      '<div class="scard red"><div class="sc-k">🚨 미수 관리대장</div><div class="sc-v">' + wonW(s.unpaidTotal) + '</div><div class="sc-s">미수 ' + s.managedCount + '대 · 전체 ' + s.total + '대</div></div>' +
      '<div class="scard green"><div class="sc-k">🟢 정상 대여중</div><div class="sc-v">' + s.normalCount + '<small>대</small></div><div class="sc-s">입금 완료 · 입금기간 · 선불 월납' + (s.noRateCount ? ' · 요금 미입력 ' + s.noRateCount + '대' : '') + (s.idleCount ? ' · 운영중지 ' + s.idleCount + '대' : '') + '</div></div>' +
      (isMaster() ? '<div class="scard gold"><div class="sc-k">누적 순수익</div><div class="sc-v">' + wonW(s.profitTotal) + '</div><div class="sc-s">평균 마진율 ' + (s.marginAvg === null ? '-' : s.marginAvg + '%') + '</div></div>' : '') +
      '</div>';
    return cards +
      '<section class="panel">' +
      '<div class="row between"><h2>🏍️ 차량 · 미수</h2><div class="row">' + (isMaster() ? '<button class="btn gold sm" data-act="add-vehicle">➕ 차량 추가</button>' : '') + '<span class="hint">' + esc(S.today) + ' 기준</span></div></div>' +
      '<div class="row mt12"><input class="input grow" id="fleetSearch" data-act="fleet-search" placeholder="🔍 차량번호 · 임차인 · 특이사항 검색" value="' + esc(S.fleetQuery) + '" autocomplete="off">' +
      '<select class="input" id="fleetOp" data-act="fleet-op" style="max-width:190px">' + opOpts + '</select></div>' +
      '<div class="chips mt12">' + chips + '</div>' +
      '</section>' +
      '<div class="vlist" id="fleetList">' + fleetListHTML() + '</div>';
  }

  /* ============================================================
     2) 상세 서랍 (차량 클릭)
     ============================================================ */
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

  function ledgerListHTML(r) {
    var all = buildVehicleLedger(r);
    var rows = all.slice().reverse();
    var totalIn = all.reduce(function (a, x) { return a + (x.kind === '입금' ? x.amount : 0); }, 0);
    var totalCharge = all.reduce(function (a, x) { return a + (x.debit ? x.amount : 0); }, 0);
    var lastBal = all.length ? all[all.length - 1].balance : 0;
    var body = rows.map(function (x) {
      var kcls = x.kind === '입금' ? 'in' : (x.kind === '과태료' ? 'fine' : (x.kind === '이월' ? 'carry' : 'charge'));
      var amtTxt = (x.debit ? '−' : '+') + won(x.amount) + '원';
      var balTxt = x.balance > 0 ? wonW(x.balance) : (x.balance < 0 ? '선납 ' + wonW(-x.balance) : '0원');
      var balCls = x.balance > 0 ? 'red' : (x.balance < 0 ? 'green' : 'muted');
      return '<div class="lg-row ' + kcls + (x.counted === false ? ' dim' : '') + '">' +
        '<div class="lg-date">' + dv(x.date) + '</div>' +
        '<div><span class="lg-kind ' + kcls + '">' + esc(x.kind) + '</span></div>' +
        '<div class="lg-amt ' + (x.debit ? 'red' : 'green') + '">' + amtTxt + '</div>' +
        '<div class="lg-bal ' + balCls + '">' + balTxt + '</div>' +
        '<div class="lg-memo">' + esc(x.memo || '') + '</div></div>';
    }).join('');
    return '<div class="ledger-sum"><span>입금 <b class="green">' + wonW(totalIn) + '</b></span><span>차감 <b class="orange">' + wonW(totalCharge) + '</b></span><span>현재 잔액 <b class="' + (lastBal > 0 ? 'red' : 'green') + '">' + (lastBal > 0 ? wonW(lastBal) : '0원') + '</b></span></div>' +
      '<div class="lg-list mt8">' + (body || '<div class="sub">표시할 내역이 없습니다.</div>') + '</div>';
  }

  function profitSectionHTML(r) {
    var mcls = r.netProfit >= 0 ? 'green' : 'red';
    return '<section class="dr-sec profit">' +
      '<h3>📈 수익 · 마진 <span class="sub">계약 시작일 기준</span></h3>' +
      '<div class="mini-grid">' +
      '<div><span>누적 수납액</span><b>' + wonW(r.receivedTotal) + '</b></div>' +
      '<div><span>보험료 (실결제)</span><b>' + wonW(r.insPremium) + '</b></div>' +
      '<div><span>정비 · 수리</span><b>' + wonW(r.maintCost) + '</b></div>' +
      '<div><span>매입 · 할부</span><b>' + wonW(r.purchaseCost) + '</b></div>' +
      '<div class="hl"><span>누적 순수익</span><b class="' + mcls + '">' + wonW(r.netProfit) + '</b></div>' +
      '<div class="hl"><span>마진율</span><b class="' + mcls + '">' + (r.margin === null ? '-' : r.margin + '%') + '</b></div>' +
      '</div>' +
      '<div class="hint mt8">순수익 = 누적 수납액 − (보험료 + 정비·수리 + 매입·할부) · 기대 약정 ' + wonW(r.expected) + ' · 수납률 ' + (r.collectRate === null ? '-' : r.collectRate + '%') + '</div></section>';
  }

  function settleBasisHTML(r) {
    var v = r.v;
    return '<details class="dr-sec" data-dk="basis_' + v.id + '"><summary><h3>🧮 정산 기준 설정 <span class="sub">기준 정산일 · 이월 잔액</span></h3></summary>' +
      '<form id="fSettleBasis" class="row mt8" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<div class="field"><label>기준 정산일 (이 날짜까지 정산 완료)</label><input class="input" type="date" name="settleDate" value="' + esc(v.settleDate || '') + '"></div>' +
      '<div class="field"><label>이월 잔액(원)</label><input class="input" type="number" step="100" name="carryOver" value="' + esc(v.carryOver || 0) + '"></div>' +
      '<button class="btn gold" type="submit">💾 저장</button>' +
      '<button class="btn" type="button" data-act="basis-today" data-id="' + v.id + '">오늘까지 정산 처리</button>' +
      '<button class="btn ghost sm" type="button" data-act="basis-auto" data-id="' + v.id + '">자동(첫 입금일)으로</button></form>' +
      '<div class="hint mt8">비워두면 <b>원장 첫 입금일(' + dv(r.firstPay) + ')</b>부터 자동 계산합니다. 기준 정산일을 넣으면 그 다음날부터 새로 커버리지를 셉니다.</div></details>';
  }

  /* ---- v3.1: 차량 특이사항 메모 (마스터·입력 담당자 모두 수정 가능) ---- */
  function notesHTML(r) {
    var v = r.v;
    return '<section class="dr-sec notes"><h3>📝 차량 특이사항 메모 <span class="sub">마스터·입력 담당자 모두 저장 가능</span></h3>' +
      '<form id="fNotes" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<textarea class="input" name="notes" id="notes_' + v.id + '" style="min-height:76px" placeholder="예: 탑박스 흠집 있음 · 오일 교환 시기 · 주차 위치 · 고객 요청사항">' + esc(v.notes || '') + '</textarea>' +
      '<div class="row mt8"><button class="btn gold sm" type="submit">💾 메모 저장</button><span class="hint">저장하면 모든 기기에 실시간 반영됩니다.</span></div></form></section>';
  }

  /* ---- v3.1: 차량 운영 상태 (마스터·입력 담당자 모두) ---- */
  function opStatusFormHTML(r) {
    var v = r.v, cur = v.status || '운행중';
    var list = OP_STATUS.slice();
    if (!list.some(function (o) { return o.v === cur; })) list.push({ v: cur, label: cur, cls: 'warn' });
    var opts = list.map(function (o) { return '<option value="' + esc(o.v) + '"' + (o.v === cur ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('');
    return '<section class="dr-sec"><h3>🚚 차량 운영 상태 <span class="sub">대여중 · 대기 · 정비중 · 사고 · 연체회수 · 반납완료</span></h3>' +
      '<form id="fOpStatus" class="row" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<div class="field grow"><label>현재 운영 상태</label><select class="input" name="status">' + opts + '</select></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn gold" type="submit">💾 상태 저장</button></div></form>' +
      '<div class="hint mt8">🟢 대여중이 아니면(대기·정비중·사고·연체회수·반납완료) 🚨 미수 관리대장에서 제외됩니다.</div></section>';
  }

  /* ---- v3.1: 납부 방식 · 다음 입금일/선불 만기일 (마스터 전용) ---- */
  function payPlanHTML(r) {
    var v = r.v, cur = v.payType || '';
    var o = function (val, label) { return '<option value="' + val + '"' + (cur === val ? ' selected' : '') + '>' + label + '</option>'; };
    var normTxt = r.normalUntil ? (dv(r.normalUntil) + ' (' + ddayTxt(DT.diff(S.today, r.normalUntil)) + ')') : '-';
    return '<section class="dr-sec"><h3>💳 납부 방식 · 다음 입금일 <span class="sub">선불 월납 / 입금기간</span></h3>' +
      '<div class="kv">' +
        kv('입금 커버일', r.coveredEnd ? dv(r.coveredEnd) + (r.manualCover ? ' (직접 지정)' : ' (원장 자동)') : '-') +
        kv('정상 대여 기준일', normTxt) +
      '</div>' +
      '<form id="fPayPlan" class="row mt12" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<div class="field grow"><label>납부 방식</label><select class="input" name="payType">' +
        o('', '후불 주납 (기본 · 입금기간 7일)') + o('후불주납', '후불 주납 (입금기간 7일)') + o('후불일납', '후불 일납 (입금기간 1일)') + o('선불월납', '선불 월납 (선불 만기일까지 정상 대여중)') +
      '</select></div>' +
      '<div class="field"><label>다음 입금일 · 선불 만기일</label><input class="input" type="date" name="payDueDate" id="payDueDate_' + v.id + '" value="' + esc(v.payDueDate || '') + '"></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn gold" type="submit">💾 저장</button></div></form>' +
      '<div class="row mt8">' +
        '<button class="btn sm" type="button" data-act="paydue-quick" data-id="' + v.id + '|7">오늘 +1주</button>' +
        '<button class="btn sm" type="button" data-act="paydue-quick" data-id="' + v.id + '|30">오늘 +1개월</button>' +
        '<button class="btn sm ghost" type="button" data-act="paydue-auto" data-id="' + v.id + '">원장 자동으로</button>' +
      '</div>' +
      '<div class="hint mt8">‘다음 입금일 · 선불 만기일’은 <b>이 날짜까지 입금 완료</b>로 보는 기준일입니다(원장에서 자동 계산 · 직접 조정 가능). · <b>선불 월납</b>: 만기일까지 🟢 정상 대여중 → 다음날부터 🚨 미수 관리대장. · <b>후불 주납</b>: 커버 종료 다음날부터 ' + r.cycleDays + '일간이 입금기간(🟢 정상 대여중 · 입금 예정)이고, 그 다음날부터 🚨 미수 관리대장.</div></section>';
  }

  /* ---- v3.1: 인수·반납 4면 사진 & 주행거리 (마스터·입력 담당자 모두) ---- */
  function handoverHTML(r) {
    var v = r.v;
    var photos = v.photos || [];
    var inN = photos.filter(function (p) { return p.cat === '인수사진'; }).length;
    var outN = photos.filter(function (p) { return p.cat === '반납사진'; }).length;
    var mi = (v.mileageIn === null || v.mileageIn === undefined) ? '' : v.mileageIn;
    var mo = (v.mileageOut === null || v.mileageOut === undefined) ? '' : v.mileageOut;
    var diffTxt = (mi !== '' && mo !== '') ? ('주행거리 차이 ' + won((Number(mo) || 0) - (Number(mi) || 0)) + ' km') : '';
    return '<section class="dr-sec"><h3>📸 인수 · 반납 사진 · 주행거리 <span class="sub">인수사진 ' + inN + '장 · 반납사진 ' + outN + '장</span></h3>' +
      '<form id="fMileage" class="row" autocomplete="off"><input type="hidden" name="vehicleId" value="' + v.id + '">' +
      '<div class="field"><label>인수 주행거리(km)</label><input class="input" type="number" name="mileageIn" min="0" step="1" value="' + esc(mi) + '" placeholder="예: 12500"></div>' +
      '<div class="field"><label>반납 주행거리(km)</label><input class="input" type="number" name="mileageOut" min="0" step="1" value="' + esc(mo) + '" placeholder="예: 24350"></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn gold" type="submit">💾 주행거리 저장</button></div></form>' +
      (diffTxt ? '<div class="hint mt8">' + esc(diffTxt) + '</div>' : '') +
      '<div class="row mt12">' +
        '<select class="input" id="handoverCat" style="max-width:190px"><option value="인수사진">인수사진 (4면)</option><option value="반납사진">반납사진 (4면)</option></select>' +
        '<label class="btn gold sm" style="cursor:pointer">📤 사진 추가<input type="file" id="handoverInput" data-act="photo-upload" data-id="' + v.id + '" data-cat-sel="handoverCat" accept="image/*" multiple style="display:none"></label>' +
        '<span class="hint" id="photoStatus"></span>' +
      '</div>' +
      '<div class="hint mt8">인수·반납 때 외관 4면을 찍어 보관하면 파손·스크래치 분쟁 때 근거가 됩니다. 사진은 아래 📷 사진함에 함께 보관됩니다.</div></section>';
  }

  function detailHTML(r) {
    var v = r.v, ins = v.insurance || {}, master = isMaster();
    var st = stateText(r);
    var op = opStatusInfo(v);
    var fines = (S.data.fines || []).filter(function (x) { return x.vehicleId === v.id; }).sort(function (a, b) { return (a.violationAt || '') < (b.violationAt || '') ? 1 : -1; });
    var expenses = (S.data.expenses || []).filter(function (x) { return x.vehicleId === v.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var photos = v.photos || [];
    var contractPhoto = photos.filter(function (p) { return p.cat === '계약서'; })[0] || null;

    var html = '<div class="dr-head">' +
      '<div><div class="dr-plate">' + esc(v.vehicleNo) + ' <span class="pill">' + esc(v.planType || '-') + '</span></div>' +
      '<div class="dr-cust">' + esc(v.customer || '고객 미입력') + (v.phone ? ' · ' + esc(v.phone) : '') + '</div></div>' +
      '<button class="x" data-act="drawer-close" aria-label="닫기">✕</button></div>' +
      '<div class="dr-body">';

    /* 핵심 상태 */
    var normSub = r.normalUntil ? ddayTxt(DT.diff(S.today, r.normalUntil)) : '';
    html += '<div class="dr-core ' + st.cls + '">' +
      '<div class="dc-status">' + esc(st.big) + '<span class="pill ' + op.cls + '">' + esc(op.label) + '</span>' + (v.payType === '선불월납' ? '<span class="pill gold">선불 월납</span>' : '') + '</div>' +
      (st.sub ? '<div class="dc-sub">' + esc(st.sub) + '</div>' : '') +
      '<div class="dc-grid">' +
      '<div><span>계약기간</span><b>' + esc(contractPeriodTxt(r)) + '</b><i>' + esc(endText(r)) + '</i></div>' +
      '<div><span>다음 입금일 (정상 기준일)</span><b>' + (r.normalUntil ? dv(r.normalUntil) : '-') + '</b><i>' + esc(normSub) + '</i></div>' +
      '<div><span>최근 입금</span><b>' + (r.N ? dv(r.N) : '없음') + '</b><i>' + (r.N ? agoTxt(r.daysSinceLast) : '') + '</i></div>' +
      '<div><span>보험 만기</span><b>' + (ins.expireDate ? dv(ins.expireDate) : '미입력') + '</b><i>' + (r.insMissing ? '입력 필요' : (r.insDday >= 0 ? 'D-' + r.insDday : '만료 D+' + (-r.insDday))) + '</i></div>' +
      '<div><span>납부 방식</span><b>' + esc(payTypeLabel(r)) + '</b><i>' + (r.coveredEnd ? ('입금 커버 ' + dv(r.coveredEnd)) : '') + '</i></div>' +
      '<div><span>환경검사 만기</span><b>' + (r.inspDue ? dv(r.inspDue) : '미입력') + '</b><i>' + (r.inspMissing ? '입력 필요' : (r.inspDday >= 0 ? 'D-' + r.inspDday : '만료 D+' + (-r.inspDday))) + '</i></div>' +
      '</div></div>';

    /* v3.1 특이사항 메모 (상단) */
    html += notesHTML(r);

    /* 빠른 동작 */
    html += '<div class="dr-actions">' +
      '<button class="btn gold" data-act="edit-insurance" data-id="' + v.id + '">🛡️ 보험 입력/수정</button>' +
      '<a class="btn" href="contract.html?vid=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener">🖨 A4 계약서</a>' +
      (contractPhoto ? '<button class="btn" data-act="view-contract-photo" data-id="' + v.id + '">📷 계약서 원본</button>' : '') +
      (master ? '<button class="btn" data-act="sms" data-id="' + v.id + '" data-tpl="due">💬 문자</button>' +
        '<button class="btn" data-act="edit-vehicle" data-id="' + v.id + '">✏️ 차량 수정</button>' : '') +
      '</div>';

    /* 운영 상태 (둘 다 입력 가능) */
    html += opStatusFormHTML(r);

    /* 마스터 전용 수익·정산 */
    if (master) html += profitSectionHTML(r);

    /* 마스터 전용 납부 방식 · 다음 입금일 */
    if (master) html += payPlanHTML(r);

    /* 입금·차감 내역 */
    html += '<section class="dr-sec"><h3>💳 입금 · 차감 내역</h3>' + ledgerListHTML(r) + '</section>';

    /* 인수·반납 사진 · 주행거리 (둘 다 입력 가능) */
    html += handoverHTML(r);

    /* 보험 정보 */
    html += '<section class="dr-sec"><h3>🛡️ 보험 정보 <button class="btn sm gold" data-act="edit-insurance" data-id="' + v.id + '">입력/수정</button></h3>' +
      '<div class="kv">' +
      kv('보험사', ins.company) + kv('상품·담보', ins.type) +
      kv('가입 기간', (ins.startDate || ins.expireDate) ? (dv(ins.startDate) + ' ~ ' + dv(ins.expireDate)) : '') +
      kv('보험료 (실결제)', ins.premium ? wonW(ins.premium) : '') + kv('결제일', ins.payDate ? dv(ins.payDate) : '') +
      kv('납입 방식', ins.payMethod) + kv('보험 메모', ins.memo) +
      '</div></section>';

    /* 과태료 */
    html += '<section class="dr-sec"><h3>🚨 과태료 <span class="sub">' + fines.length + '건</span></h3>' +
      (fines.length ? fines.map(function (f) {
        return '<div class="fine-row"><div><b>' + esc(f.violationAt || f.createdAt || '') + '</b> · ' + esc(f.description || '') + ' · <b>' + wonW(f.amount) + '</b> ' + fineStatusBadge(f) +
          (f.location ? '<div class="hint">' + esc(f.location) + '</div>' : '') + '</div>' +
          '<div class="row">' + ((f.photoFileIds && f.photoFileIds.length) ? '<button class="btn sm" data-act="fine-photo" data-id="' + f.id + '">📷</button>' : '') +
          (master ? '<button class="btn sm" data-act="fine-toggle" data-id="' + f.id + '">' + (f.status === '납부완료' ? '납부취소' : '납부완료') + '</button>' +
            '<button class="btn sm red" data-act="del-fine" data-id="' + f.id + '">삭제</button>' : '') + '</div></div>';
      }).join('') : '<div class="sub">등록된 과태료가 없습니다.</div>') +
      '</section>';

    /* 계약 이력 */
    var contracts = (v.contracts || []).map(function (c) {
      var days = c.start ? (((c.end ? DT.diff(c.start, c.end) : DT.diff(c.start, S.today))) + 1) : null;
      return '<tr><td>' + esc(c.customer) + '</td><td>' + esc(c.phone || '') + '</td><td>' + dv(c.start) + ' ~ ' + (c.end ? dv(c.end) : '<span class="badge ok">현재</span>') + '</td><td class="num">' + (days !== null ? days + '일' : '-') + '</td></tr>';
    }).join('');
    html += '<details class="dr-sec" data-dk="ct_' + v.id + '"><summary><h3>📑 계약 이력 <span class="sub">' + (v.contracts || []).length + '건</span></h3></summary>' +
      '<div class="table-wrap mt8"><table class="t"><thead><tr><th>임차인</th><th>연락처</th><th>계약기간</th><th class="num">기간</th></tr></thead><tbody>' +
      (contracts || '<tr><td colspan="4" class="sub">계약 이력이 없습니다.</td></tr>') + '</tbody></table></div></details>';

    /* 사진함 */
    html += '<details class="dr-sec" data-dk="ph_' + v.id + '"><summary><h3>📷 사진함 <span class="sub">' + photos.length + '장</span></h3></summary>' +
      '<div class="photogrid mt8">' + photos.map(function (p) {
        return '<div class="photo-item"><img class="thumb" data-photo="' + esc(p.fileId) + '" data-act="view-photo" data-id="' + esc(p.fileId) + '" alt="' + esc(p.cat) + '">' +
          (master ? '<button data-act="del-photo" data-id="' + v.id + '|' + esc(p.id) + '" title="삭제">×</button>' : '') +
          '<div class="hint" style="text-align:center">' + esc(p.cat) + '</div></div>';
      }).join('') + (photos.length ? '' : '<div class="sub">사진이 없습니다.</div>') + '</div>' +
      (master ? '<div class="row mt12"><select class="input" id="photoCat" style="max-width:170px"><option value="서류">서류</option><option value="면허증">면허증</option><option value="인수사진">인수사진</option><option value="반납사진">반납사진</option><option value="기타">기타</option></select>' +
        '<label class="btn gold sm" style="cursor:pointer">📤 사진 추가<input type="file" id="photoInput" data-act="photo-upload" data-id="' + v.id + '" accept="image/*" multiple style="display:none"></label><span class="hint" id="photoStatus"></span></div>' : '') +
      '</details>';

    /* 고객·차량 정보 */
    html += '<details class="dr-sec" data-dk="info_' + v.id + '"><summary><h3>🧾 고객 · 차량 정보</h3></summary><div class="kv mt8">' +
      kv('연락처', v.phone) + kv('운전면허번호', v.licenseNo) + kv('비상연락처', v.emergency) + kv('생년월일', v.birth) + kv('주소지', v.address) +
      kv('차종/배기량', ((v.model || '') + (v.cc ? ' (' + v.cc + 'cc)' : '')).trim()) + kv('차대번호(VIN)', v.vin) +
      kv('계약시작일', v.startDate ? dv(v.startDate) : '미입력') + kv('일요금', wonW(v.dailyRate)) + kv('입금예외', v.payExempt || '-') + kv('메모', v.memo) +
      kv('정기(환경)검사 만기', v.inspectionDue ? dv(v.inspectionDue) : '') + kv('사용신고필증', v.regCertNo || '') +
      kv('보증금(예치금)', v.depositAmount ? wonW(v.depositAmount) : '') +
      kv('주행거리', (v.mileageIn || v.mileageOut) ? (won(v.mileageIn || 0) + ' km 인수' + (v.mileageOut ? ' · ' + won(v.mileageOut) + ' km 반납' : '')) : '') +
      '</div></details>';

    /* 마스터 전용: 정산 기준 · 정비·수리 · 반납 정산 계산기 · 삭제 */
    if (master) {
      html += settleBasisHTML(r);

      html += '<details class="dr-sec" data-dk="ex_' + v.id + '"><summary><h3>🔧 정비 · 수리 이력 <span class="sub">' + expenses.length + '건 · ' + won(expenses.reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0)) + '원</span></h3></summary>' +
        '<form id="fExpense" class="row mt12" autocomplete="off">' +
        '<div class="field"><label>날짜</label><input class="input" type="date" name="date" value="' + esc(S.today) + '" required></div>' +
        '<div class="field"><label>구분</label><select class="input" name="type"><option>정비</option><option>수리</option><option>소모품</option><option>타이어</option><option>기타</option></select></div>' +
        '<div class="field grow"><label>내용</label><input class="input" name="description" placeholder="예: 엔진오일 교환" required></div>' +
        '<div class="field"><label>금액(원)</label><input class="input" type="number" name="amount" min="0" step="100" placeholder="0"></div>' +
        '<div class="field"><label>메모</label><input class="input" name="memo"></div>' +
        '<button class="btn gold" type="submit">➕ 추가</button><input type="hidden" name="vehicleId" value="' + v.id + '"></form>' +
        '<div class="table-wrap mt12"><table class="t"><thead><tr><th>날짜</th><th>구분</th><th>내용</th><th class="num">금액</th><th>메모</th><th></th></tr></thead><tbody>' +
        (expenses.map(function (x) {
          return '<tr><td>' + dv(x.date) + '</td><td>' + esc(x.type) + '</td><td>' + esc(x.description) + '</td><td class="num">' + won(x.amount) + '</td><td>' + esc(x.memo || '') + '</td><td><button class="btn sm red" data-act="del-expense" data-id="' + x.id + '">삭제</button></td></tr>';
        }).join('') || '<tr><td colspan="6" class="sub">정비·수리 이력이 없습니다.</td></tr>') + '</tbody></table></div></details>';

      html += '<details class="dr-sec" data-dk="sc_' + v.id + '"><summary><h3>🧮 반납 시 보증금 정산 계산기</h3></summary>' + settleCalcHTML(v.id) + '</details>';

      html += '<div class="mt16" style="text-align:right"><button class="btn red sm" data-act="vehicle-delete" data-id="' + v.id + '">🗑 이 차량 삭제</button></div>';
    }

    html += '</div>';
    return '<div class="overlay drawer-ov" data-act="drawer-close"><aside class="drawer" role="dialog" aria-modal="true">' + html + '</aside></div>';
  }

  function contractPeriodTxt(r) {
    var v = r.v;
    if (!v.startDate) return '시작일 미입력';
    return dv(v.startDate) + ' ~ ' + (r.contractEnd ? dv(r.contractEnd) : '-');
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
      '<div class="field"><label>차량</label><select class="input" id="settleVeh_' + p + '" data-act="settle-select" data-id="' + p + '">' + opt + '</select></div>' +
      '<div class="form-grid mt8">' +
      '<div class="field"><label>보증금(예치금 실수령액)</label><input class="input" type="number" id="settleDep_' + p + '" value="' + pre.dep + '" step="100"></div>' +
      '<div class="field"><label>미수금액</label><input class="input" type="number" id="settleUnpaid_' + p + '" value="' + pre.unpaid + '" step="100"></div>' +
      '<div class="field"><label>수리비</label><input class="input" type="number" id="settleRepair_' + p + '" value="' + pre.repair + '" step="100"></div>' +
      '<div class="field"><label>과태료</label><input class="input" type="number" id="settleFine_' + p + '" value="' + pre.fine + '" step="100"></div>' +
      '<div class="field"><label>기타 차감</label><input class="input" type="number" id="settleEtc_' + p + '" value="0" step="100"></div>' +
      '</div>' +
      '<div class="row mt12"><button class="btn gold" type="button" data-act="settle-run" data-id="' + p + '">계산하기</button>' +
      '<button class="btn" type="button" data-act="settle-save" data-id="' + p + '">정산 기록 저장</button>' +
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
      '<div class="hl"><span>' + (result >= 0 ? '환급(돌려줄 금액)' : '추가 청구(부족)') + '</span><b class="' + (result >= 0 ? 'green' : 'red') + '">' + wonW(Math.abs(result)) + '</b></div>' +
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
      return '<section class="panel"><h2>📸 사진 · 입금 등록</h2><div class="sub">무엇을 등록할까요?</div></section>' +
        '<button class="big-act" data-act="input-mode" data-id="dep"><span class="ba-ic">💳</span><span class="ba-tx"><span class="ba-t">입금 캡쳐/입력</span><span class="ba-s">은행앱 캡처 · 카톡 입금 알림 → 자동 정리 · 직접 입력</span></span><span class="ba-go">›</span></button>' +
        '<button class="big-act" data-act="input-mode" data-id="fine"><span class="ba-ic">🚨</span><span class="ba-tx"><span class="ba-t">과태료 고지서 찍기</span><span class="ba-s">고지서 사진을 올리면 차량 · 금액 · 납부기한 자동 입력</span></span><span class="ba-go">›</span></button>' +
        '<button class="big-act" data-act="input-mode" data-id="contract"><span class="ba-ic">📄</span><span class="ba-tx"><span class="ba-t">계약서 사진 찍기</span><span class="ba-s">계약서 사진으로 계약 등록 · 갱신</span></span><span class="ba-go">›</span></button>';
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
    return '<section class="panel"><h2>💳 입금 캡쳐 / 입력</h2>' +
      '<div class="dropzone' + (o.busy ? ' busy' : '') + '" data-drop="dep">' +
      '<div class="dz-t"><b>은행앱 · 카톡 입금 캡처를 여기에 끌어다 놓거나 눌러서 선택</b></div>' +
      '<div class="hint mt8">여러 장 가능 · Ctrl+V 붙여넣기 · 중복 입금은 자동 체크 해제</div>' +
      '<label class="btn gold lg mt12" style="cursor:pointer">🖼️ 사진 선택 / 촬영<input type="file" id="depFile" data-act="dep-ocr" accept="image/*" multiple style="display:none"></label></div>' +
      (o.busy ? '<div class="progress"><i style="width:' + Math.round((o.progress || 0) * 100) + '%"></i></div><div class="hint mt8">인식 중… ' + Math.round((o.progress || 0) * 100) + '%</div>' : '') +
      ocrFileChips(o) +
      (o.error ? '<div class="mt8" style="color:var(--red);font-weight:800">' + esc(o.error) + '</div>' : '') +
      (o.raw ? '<details class="mt12" data-dk="dep_raw"><summary class="hint">OCR 원문 보기</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '') +
      (o.txs && o.txs.length ? ocrDepTableHTML() : '') +
      '</section>' +
      '<section class="panel"><h2>✍️ 입금 알림 문구 붙여넣기</h2>' +
      '<textarea class="input" id="depText" style="min-height:110px" placeholder="예: 국민은행 12/21 14:23 김민석님 175,000원 입금">' + esc(o.text || '') + '</textarea>' +
      '<div class="row mt12"><button class="btn" data-act="dep-parse-text">문구 분석</button><button class="btn ghost sm" data-act="dep-clear">지우기</button></div></section>' +
      '<section class="panel"><h2>➕ 직접 입력</h2>' + manualLedgerFormHTML() + '</section>' +
      '<section class="panel"><div class="row between"><h2>입금 내역 <span class="sub" id="ledgerSum">' + ledgerSumText() + '</span></h2></div>' +
      '<div class="row mt8"><input class="input grow" id="ledgerSearch" data-act="ledger-search" placeholder="🔍 입금자 · 차량 · 구분 검색" value="' + esc(S.ledgerQuery) + '" autocomplete="off">' +
      '<select class="input" id="ledgerMonth" data-act="ledger-month" style="max-width:170px">' + ledgerMonthOptions() + '</select></div>' +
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
          (master ? '<td><button class="btn sm red" data-act="del-ledger" data-id="' + l.id + '">삭제</button></td>' : '') + '</tr>';
      }).join('') || '<tr><td colspan="' + (master ? 7 : 6) + '" class="sub">해당하는 입금 내역이 없습니다.</td></tr>') + '</tbody></table></div>';
  }
  function refreshLedgerTable() {
    var el = $('ledgerTable'); if (el) el.innerHTML = ledgerTableHTML();
    var s = $('ledgerSum'); if (s) s.textContent = ledgerSumText();
  }
  function manualLedgerFormHTML() {
    var vopt = '<option value="">차량 선택…</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '">' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    return '<form id="fManualLedger" class="form-grid mt8" autocomplete="off">' +
      '<div class="field"><label>입금일</label><input class="input" type="date" name="date" value="' + esc(S.today) + '" required></div>' +
      '<div class="field"><label>차량/고객</label><select class="input" name="vehicleId" id="mlVehicle" data-act="ml-vehicle">' + vopt + '</select></div>' +
      '<div class="field"><label>입금자명</label><input class="input" name="payer" id="mlPayer" placeholder="고객명" required></div>' +
      '<div class="field"><label>구분</label><select class="input" name="kind"><option>렌탈료</option><option>리스</option><option>계약금</option><option>선납</option><option>선납분할</option></select></div>' +
      '<div class="field"><label>금액(원)</label><input class="input" type="number" name="amount" min="0" step="100" required></div>' +
      '<div class="field"><label>메모</label><input class="input" name="memo"></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn gold" type="submit">반영</button></div></form>';
  }
  function ocrDepTableHTML() {
    var o = S.depOCR;
    var voptFn = function (cur) { return '<option value="">차량 미매칭</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '"' + (r.v.id === cur ? ' selected' : '') + '>' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join(''); };
    var kinds = ['렌탈료', '리스', '계약금', '선납', '선납분할', '기타'];
    var rows = o.txs.map(function (t, i) {
      return '<tr class="' + (t.include ? '' : 'dim') + '">' +
        '<td><input type="checkbox" style="width:22px;height:22px;accent-color:var(--gold)" data-act="dep-toggle" data-id="' + i + '" ' + (t.include ? 'checked' : '') + '></td>' +
        '<td><input class="input" style="min-height:38px;min-width:130px" type="date" data-act="dep-field" data-id="' + i + '" data-f="date" value="' + esc(t.date) + '"></td>' +
        '<td><input class="input" style="min-height:38px;width:92px" data-act="dep-field" data-id="' + i + '" data-f="name" value="' + esc(t.name) + '"></td>' +
        '<td><select class="input" style="min-height:38px;max-width:190px" data-act="dep-field" data-id="' + i + '" data-f="vehicleId">' + voptFn(t.vehicleId) + '</select></td>' +
        '<td><select class="input" style="min-height:38px;width:110px" data-act="dep-field" data-id="' + i + '" data-f="kind">' + kinds.map(function (k) { return '<option ' + (k === t.kind ? 'selected' : '') + '>' + k + '</option>'; }).join('') + '</select></td>' +
        '<td><input class="input" style="min-height:38px;width:120px;text-align:right" type="number" step="100" data-act="dep-field" data-id="' + i + '" data-f="amount" value="' + esc(t.amount) + '"></td>' +
        '<td>' + (t.dup ? '<span class="badge danger">중복 의심</span>' : '<span class="badge ok">신규</span>') + '<div class="hint" style="max-width:220px;white-space:normal">' + esc((t.raw || '').slice(0, 60)) + '</div></td>' +
        '<td><button class="btn sm red" data-act="dep-del" data-id="' + i + '">×</button></td></tr>';
    }).join('');
    var n = o.txs.filter(function (t) { return t.include; }).length;
    return '<div class="mt12"><div class="row between mb8"><b>추출 결과 ' + o.txs.length + '건</b><button class="btn gold" data-act="dep-apply"' + (n ? '' : ' disabled') + '>✅ 선택 ' + n + '건 일괄 반영</button></div>' +
      '<div class="table-wrap"><table class="t" style="min-width:980px"><thead><tr><th>반영</th><th>입금일</th><th>입금자명</th><th>차량 매칭</th><th>구분</th><th class="num">금액</th><th>체크</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  /* ---- 과태료 ---- */
  function ocrFileChips(o) {
    if (!o.files || !o.files.length) return '';
    return '<div class="file-chips mt8">' + o.files.map(function (f) {
      var st = f.status === 'done' ? '<span class="badge ok">인식 완료</span>' : (f.status === 'error' ? '<span class="badge danger">실패</span>' : (f.status === 'run' ? '<span class="badge warn">인식 중 ' + Math.round((f.progress || 0) * 100) + '%</span>' : '<span class="badge">대기</span>'));
      return '<div class="file-chip">' + (f.url ? '<img src="' + f.url + '" alt="">' : '') + '<div class="fc-name">' + esc(f.name) + '</div>' + st + '</div>';
    }).join('') + '</div>';
  }

  function viewFine() {
    var o = S.fineOCR;
    var fines = (S.data.fines || []).slice().sort(function (a, b) { return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1; });
    var selVid = (o.parsed && o.parsed.vehicleId) || '';
    var vopt = '<option value="">차량 미매칭</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '"' + (r.v.id === selVid ? ' selected' : '') + '>' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    var html = '<section class="panel"><h2>🚨 과태료 고지서 찍기 <span class="sub">사진 2장 이상을 한 번에 → 하나로 병합 분석</span></h2>' +
      '<div class="dropzone' + (o.busy ? ' busy' : '') + '" data-drop="fine">' +
      '<div class="dz-ic">📄 ＋ 📄</div>' +
      '<div class="dz-t"><b>고지서 사진을 여기에 끌어다 놓거나 눌러서 여러 장 선택</b></div>' +
      '<div class="hint">앞면·뒷면 2장을 한 번에 올리면 하나로 합쳐서 분석합니다 · Ctrl+V 붙여넣기도 가능 · 원본은 보관함에 저장</div>' +
      '<label class="btn gold lg mt8" style="cursor:pointer">🖼️ 고지서 사진 선택 / 촬영 (여러 장)<input type="file" id="fineFile" data-act="fine-ocr" accept="image/*" multiple style="display:none"></label>' +
      '</div>' +
      ocrFileChips(o) +
      (o.busy ? '<div class="progress"><i style="width:' + Math.round((o.progress || 0) * 100) + '%"></i></div><div class="hint mt8">인식 중… ' + Math.round((o.progress || 0) * 100) + '%</div>' : '') +
      (o.error ? '<div class="mt8" style="color:var(--red);font-weight:800">' + esc(o.error) + '</div>' : '') +
      (o.raw ? '<details class="mt12" data-dk="fine_raw"><summary class="hint">OCR 원문 보기 (' + (o.files ? o.files.length : 0) + '장 병합)</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '');

    if (o.parsed) {
      var p = o.parsed;
      html += '<form id="fFineConfirm" class="card-form mt12" autocomplete="off">' +
        '<div class="row between"><h3 class="sec-h">📋 인식 결과 확인 <span class="sub">' + (o.parsedFiles || 1) + '장 병합</span></h3>' +
        (p.vehicleMatched ? '<span class="badge ok">✓ 차량 자동매칭 ' + esc(p.vehicleNo) + '</span>' : '<span class="badge danger">차량 미매칭 — 직접 선택</span>') + '</div>' +
        '<div class="form-grid mt8">' +
        '<div class="field"><label>차량 <b class="rq">*</b></label><select class="input" name="vehicleId" id="fineVehicle" data-act="fine-vehicle">' + vopt + '</select></div>' +
        '<div class="field"><label>위반일시</label><input class="input" name="violationAt" id="fineWhen" data-act="fine-when" placeholder="2026-12-15 14:30" value="' + esc(p.violationAt || '') + '"></div>' +
        '<div class="field"><label>사전납부 금액(원)</label><input class="input" type="number" name="amount" id="fineAmount" step="100" value="' + esc(p.amount || '') + '"></div>' +
        '<div class="field"><label>납부기한</label><input class="input" type="date" name="dueDate" id="fineDue" value="' + esc(p.dueDate || '') + '"></div>' +
        '<div class="field grow"><label>위반내용</label><input class="input" name="description" id="fineDesc" value="' + esc(p.description || '') + '"></div>' +
        '<div class="field grow"><label>위반장소</label><input class="input" name="location" id="fineLoc" value="' + esc(p.location || '') + '"></div>' +
        '<div class="field"><label>과태료 고지서번호</label><input class="input" name="noticeNo" id="fineNoticeNo" value="' + esc(p.noticeNo || '') + '"></div>' +
        '<div class="field"><label>일련번호</label><input class="input" name="serialNo" id="fineSerialNo" value="' + esc(p.serialNo || '') + '"></div>' +
        '</div>' +
        '<div class="mt8 fine-match" id="fineMatch"><b>매칭 임차인:</b> ' + (p.matchedName ? '<span style="color:var(--gold);font-weight:900;font-size:17px">' + esc(p.matchedName) + ' ' + esc(p.matchedPhone || '') + '</span> <span class="hint">(위반일시 당시 운행 계약)</span>' : '<span style="color:var(--red)">' + esc(p.matchNote || '미매칭') + '</span>') + (p.payerName ? ' · 고지서 납부자 ' + esc(p.payerName) : '') + '</div>' +
        '<div class="row mt12"><label class="checkrow"><input type="checkbox" name="deductDeposit" checked> 보증금/미수금 차감 등록</label>' +
        '<button class="btn gold" type="submit">✅ 과태료 등록</button>' +
        (isMaster() ? '<button class="btn" type="button" data-act="fine-sms">💬 안내 문자 생성</button>' : '') +
        '<button class="btn ghost sm" type="button" data-act="fine-discard">취소</button></div></form>';
    }
    html += '</section>';

    html += '<section class="panel"><div class="row between"><h2>📋 과태료 대장 <span class="sub">' + fines.length + '건</span></h2></div>' +
      '<div class="table-wrap mt12"><table class="t"><thead><tr><th>등록일</th><th>차량</th><th>위반일시</th><th>내용 · 장소</th><th class="num">금액</th><th>납부기한</th><th>매칭 임차인</th><th>처리</th><th>원본</th>' + (isMaster() ? '<th></th>' : '') + '</tr></thead><tbody>' +
      (fines.map(function (f) {
        var due = f.dueDate ? dv(f.dueDate) : '-';
        return '<tr><td>' + dv((f.createdAt || '').slice(0, 10)) + '</td><td><b>' + esc(f.vehicleNo || '') + '</b></td><td>' + esc(f.violationAt || '') + '</td><td style="white-space:normal;min-width:160px">' + esc(f.description || '') + (f.location ? '<div class="sub">' + esc(f.location) + '</div>' : '') + '</td>' +
          '<td class="num"><b>' + won(f.amount) + '</b></td><td>' + due + '</td><td>' + esc(f.matchedName || '-') + '</td><td>' + fineStatusBadge(f) + '</td>' +
          '<td>' + ((f.photoFileIds && f.photoFileIds.length) ? '<button class="btn sm" data-act="fine-photo" data-id="' + f.id + '">📷 ' + f.photoFileIds.length + '</button>' : '<span class="sub">-</span>') + '</td>' +
          (isMaster() ? '<td><button class="btn sm" data-act="fine-toggle" data-id="' + f.id + '">' + (f.status === '납부완료' ? '납부취소' : '납부완료') + '</button> <button class="btn sm gold" data-act="fine-sms-row" data-id="' + f.id + '">💬</button> <button class="btn sm red" data-act="del-fine" data-id="' + f.id + '">삭제</button></td>' : '') + '</tr>';
      }).join('') || '<tr><td colspan="' + (isMaster() ? 10 : 9) + '" class="sub">등록된 과태료가 없습니다. 위에서 고지서 사진을 올려 등록하세요.</td></tr>') + '</tbody></table></div></section>';
    return html;
  }

  /* ---- 계약서 ---- */
  function viewContract() {
    var o = S.contractOCR || (S.contractOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', files: [] });
    var selV = (o.parsed && o.parsed.vehicleId) || '';
    var vopt = '<option value="">🆕 신규 차량으로 등록</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '"' + (r.v.id === selV ? ' selected' : '') + '>' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    var html = '<section class="panel"><h2>📄 계약서 사진 찍기 <span class="sub">원본을 옆에 두고 확인·수정 후 등록</span></h2>' +
      '<div class="dropzone' + (o.busy ? ' busy' : '') + '" data-drop="contract">' +
      '<div class="dz-ic">📄 ＋ 📷</div>' +
      '<div class="dz-t"><b>작성·서명한 계약서 사진을 여기에 끌어다 놓거나 눌러서 선택</b></div>' +
      '<div class="hint">차량번호 · 임차인 · 연락처 · 계약기간 · 요금을 자동 추출합니다</div>' +
      '<label class="btn gold lg mt8" style="cursor:pointer">📄 계약서 사진 선택 / 촬영<input type="file" id="contractFile" data-act="contract-ocr" accept="image/*" multiple style="display:none"></label>' +
      '</div>' +
      ocrFileChips(o) +
      (o.busy ? '<div class="progress"><i style="width:' + Math.round((o.progress || 0) * 100) + '%"></i></div><div class="hint mt8">계약서 인식 중… ' + Math.round((o.progress || 0) * 100) + '%</div>' : '') +
      (o.error ? '<div class="mt8" style="color:var(--red);font-weight:800">' + esc(o.error) + '</div>' : '') +
      (o.raw && !o.parsed ? '<details class="mt12" data-dk="ct_raw"><summary class="hint">OCR 원문 보기</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '') +
      '<div class="row mt12"><button class="btn sm ghost" data-act="contract-manual">✍️ 사진 없이 수기로 계약 등록</button></div>' +
      '</section>';

    if (o.parsed) {
      var p = o.parsed;
      html += '<section class="panel"><h2>📋 인식 결과 확인 · 계약 등록 <span class="sub">' + (p.vehicleMatched ? '기존 차량 자동 매칭 ✓' : (p.vehicleNo ? '신규/미등록 차량' : '차량번호 직접 입력')) + '</span></h2>' +
        '<div class="ocr-split mt8">' +
        '<div class="ocr-photo">' +
        '<div class="op-head"><b>원본 계약서 사진</b> <span class="hint">탭하면 크게 보기</span></div>' +
        '<div class="op-imgs">' + (o.files || []).map(function (f, i) {
          return '<div class="op-img" data-act="ocr-zoom" data-id="' + i + '"><img src="' + f.url + '" alt="계약서 원본"><span class="op-zoom">🔍 확대</span></div>';
        }).join('') + '</div>' +
        (o.raw ? '<details class="mt8" data-dk="ct_raw2"><summary class="hint">OCR 원문 보기</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '') +
        '</div>' +
        '<form id="fContractConfirm" class="ocr-form card-form" autocomplete="off">' +
        '<div class="field"><label>기존 차량에 갱신 / 신규 등록</label><select class="input" name="vehicleId" id="ctVehicle" data-act="ct-vehicle">' + vopt + '</select></div>' +
        '<div class="form-grid">' +
        '<div class="field"><label>차량번호 <b class="rq">*</b></label><input class="input" name="vehicleNo" id="ctPlate" placeholder="예: 1라8 1771" value="' + esc(p.vehicleNo || '') + '" required></div>' +
        '<div class="field"><label>임차인 성명 <b class="rq">*</b></label><input class="input" name="customer" id="ctName" value="' + esc(p.customer || '') + '" required></div>' +
        '<div class="field"><label>연락처</label><input class="input" name="phone" id="ctPhone" placeholder="010-0000-0000" value="' + esc(p.phone || '') + '"></div>' +
        '<div class="field"><label>계약 방식</label><select class="input" name="planType" id="ctPlan"><option ' + (p.planType !== '리스' ? 'selected' : '') + '>렌탈</option><option ' + (p.planType === '리스' ? 'selected' : '') + '>리스</option></select></div>' +
        '<div class="field"><label>계약 시작일 <b class="rq">*</b></label><input class="input" type="date" name="startDate" id="ctStart" value="' + esc(p.startDate || S.today) + '" required></div>' +
        '<div class="field"><label>계약 만기일(도착일)</label><input class="input" type="date" name="endDate" id="ctEnd" value="' + esc(p.endDate || '') + '"></div>' +
        '<div class="field"><label>일요금(원) <b class="rq">*</b></label><input class="input" type="number" name="dailyRate" id="ctDaily" step="100" value="' + esc(p.dailyRate || '') + '" required></div>' +
        '<div class="field"><label>월 대여금액(30일)</label><input class="input" type="number" name="monthly" id="ctMonthly" step="100" value="' + esc(p.monthly || '') + '"></div>' +
        '<div class="field"><label>차대번호(VIN)</label><input class="input" name="vin" value="' + esc(p.vin || '') + '"></div>' +
        '<div class="field"><label>운전면허번호</label><input class="input" name="licenseNo" value="' + esc(p.licenseNo || '') + '"></div>' +
        '<div class="field grow"><label>주소지</label><input class="input" name="address" value="' + esc(p.address || '') + '"></div>' +
        '</div>' +
        '<label class="checkrow mt8"><input type="checkbox" name="savePhoto" checked> 계약서 원본 사진을 이 차량 사진함에 저장</label>' +
        '<div class="row mt12"><button class="btn gold lg" type="submit">📝 장부에 계약 등록/저장</button>' +
        '<button class="btn ghost sm" type="button" data-act="contract-discard">취소</button></div>' +
        '<div class="hint mt8">기존 차량을 고르면 그 차량의 새 계약으로 갱신됩니다(이전 계약은 이력으로 닫힘).</div>' +
        '</form></div></section>';
    }

    /* 보관함 */
    var items = archiveItems();
    var q = (S.archiveQuery || '').trim().toLowerCase(), cat = S.archiveCat || 'all';
    var filtered = items.filter(function (it) {
      if (cat !== 'all') { if (cat === '기타') { if (it.cat === '계약서' || it.cat === '과태료') return false; } else if (it.cat !== cat) return false; }
      if (!q) return true;
      return ((it.vehicleNo || '') + (it.customer || '') + (it.cat || '') + (it.name || '')).toLowerCase().replace(/\s+/g, '').indexOf(q.replace(/\s+/g, '')) >= 0;
    });
    html += '<section class="panel"><div class="row between"><h2>🗂️ 계약서 · 고지서 보관함 <span class="sub" id="archiveCount">' + filtered.length + '장 / 전체 ' + items.length + '장</span></h2></div>' +
      '<div class="row mt8"><input class="input grow" id="archiveSearch" data-act="archive-search" placeholder="🔍 차량번호 · 고객명 · 분류 검색" value="' + esc(S.archiveQuery || '') + '" autocomplete="off"></div>' +
      '<div class="chips mt8">' + [['all', '전체'], ['계약서', '📄 계약서'], ['과태료', '🚨 과태료'], ['기타', '기타 서류']].map(function (c) {
        var n = c[0] === 'all' ? items.length : (c[0] === '기타' ? items.filter(function (x) { return x.cat !== '계약서' && x.cat !== '과태료'; }).length : items.filter(function (x) { return x.cat === c[0]; }).length);
        return '<button class="chip' + (cat === c[0] ? ' on' : '') + '" data-act="archive-cat" data-id="' + c[0] + '">' + c[1] + ' <b>' + n + '</b></button>';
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
    if (!items.length) return '<div class="sub mt12">보관된 사진이 없습니다. 계약서나 과태료 고지서 사진을 올리면 원본이 여기에 보관됩니다.</div>';
    return '<div class="archive-grid mt12">' + items.map(function (it) {
      return '<div class="arc-card"><div class="arc-thumb" data-act="archive-open" data-id="' + esc(it.fileId) + '"><img data-photo="' + esc(it.fileId) + '" alt="' + esc(it.name) + '"></div>' +
        '<div class="arc-meta"><div class="arc-plate">' + esc(it.vehicleNo) + ' <span class="badge ' + (it.cat === '계약서' ? 'ok' : (it.cat === '과태료' ? 'danger' : 'info')) + '">' + esc(it.cat) + '</span></div>' +
        '<div class="sub">' + esc(it.customer || '') + ' · ' + esc(it.date || '') + '</div>' +
        '<div class="row mt8"><button class="btn sm" data-act="archive-open" data-id="' + esc(it.fileId) + '" data-meta="' + esc(JSON.stringify({ plate: it.vehicleNo, customer: it.customer, cat: it.cat, name: it.name, date: it.date })) + '">🔍 보기</button>' +
        '<button class="btn sm gold" data-act="photo-download" data-id="' + esc(it.fileId) + '" data-name="' + esc(it.name || it.cat) + '">⬇ 다운로드</button></div></div></div>';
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
  function viewIns() {
    var rows = S.calc.rows.slice().sort(function (a, b) {
      if (a.insMissing !== b.insMissing) return a.insMissing ? -1 : 1;
      var da = a.insDday === null ? 99999 : a.insDday, db = b.insDday === null ? 99999 : b.insDday;
      return da - db;
    });
    var done = S.calc.rows.length - S.calc.sum.insuranceMissing.length;
    var inspDone = S.calc.rows.length - S.calc.sum.inspectionMissing;
    var cards = '<div class="stat-cards">' +
      '<div class="scard ' + (done === S.calc.rows.length ? 'green' : 'red') + '"><div class="sc-k">보험 입력 완료</div><div class="sc-v">' + done + '<small> / ' + S.calc.rows.length + '대</small></div><div class="sc-s">보험료 · 만기일 입력 기준</div></div>' +
      '<div class="scard ' + (S.calc.sum.insuranceSoon.length ? 'red' : 'green') + '"><div class="sc-k">보험 만기 임박 · 만료</div><div class="sc-v">' + S.calc.sum.insuranceSoon.length + '<small>대</small></div><div class="sc-s">보험 만기 7일 이내</div></div>' +
      '<div class="scard ' + (S.calc.sum.inspectionSoon ? 'red' : 'green') + '"><div class="sc-k">환경검사 임박 D-30</div><div class="sc-v">' + S.calc.sum.inspectionSoon + '<small>대</small></div><div class="sc-s">환경검사 입력 ' + inspDone + ' / ' + S.calc.rows.length + '대</div></div>' +
      '</div>';
    var list = rows.map(function (r) {
      var v = r.v, ins = v.insurance || {};
      var badge = r.insMissing ? '<span class="badge danger">미입력</span>' : '<span class="badge ' + (r.insDday < 0 ? 'danger' : (r.insDday <= 30 ? 'warn' : 'info')) + '">' + (r.insDday >= 0 ? 'D-' + r.insDday : '만료 D+' + (-r.insDday)) + '</span>';
      var inspBadge = r.inspMissing ? '<span class="badge">미입력</span>' : '<span class="badge ' + (r.inspDday < 0 ? 'danger' : (r.inspDday <= 30 ? 'warn' : 'info')) + '">' + (r.inspDday >= 0 ? 'D-' + r.inspDday : '만료 D+' + (-r.inspDday)) + '</span>';
      return '<div class="irow">' +
        '<div class="vr-main"><div class="vr-plate">' + esc(v.vehicleNo) + '</div><div class="vr-name">' + esc(v.customer || '고객 미입력') + '</div></div>' +
        '<div class="ir-mid">' + (r.insMissing ? '<b>보험 정보 없음</b>' : '<b>' + esc(ins.company || '보험사 미입력') + '</b> <span class="sub">' + esc(ins.type || '') + '</span>') +
        '<div class="vr-sub">' + (r.insMissing ? '만기일을 입력하세요' : ('만기 ' + dv(ins.expireDate) + (ins.premium ? ' · 보험료 ' + wonW(ins.premium) : ''))) + '</div>' +
        '<div class="vr-sub">환경검사 ' + (r.inspDue ? dv(r.inspDue) + ' ' + inspBadge : inspBadge) + '</div></div>' +
        '<div class="ir-right">' + badge + '<button class="btn sm gold" data-act="edit-insurance" data-id="' + v.id + '">🛡️ 입력/수정</button></div></div>';
    }).join('');
    return cards +
      '<section class="panel"><h2>🛡️ 보험 · 만기</h2><div class="hint">만기 빠른 차량부터 표시합니다. [입력/수정]을 눌러 보험사 · 가입기간 · 보험료 · 보험 만기일 · <b>환경검사 만기일 · 사용신고필증</b>을 넣으세요.</div></section>' +
      '<div class="vlist">' + list + '</div>';
  }

  /* ============================================================
     5) 마스터 전용 — 정산 · 초대
     ============================================================ */
  function scard(cls, k, v, s) {
    return '<div class="scard ' + cls + '"><div class="sc-k">' + k + '</div><div class="sc-v">' + v + '</div><div class="sc-s">' + s + '</div></div>';
  }
  function viewMaster() {
    if (!isMaster()) return viewFleet();
    var c = S.calc, s = c.sum;
    var html = '<section class="panel"><div class="row between"><h2>💰 수익 · 정산 대시보드</h2><span class="sub">정산 비율 ' + s.settleRate + '%</span></div>' +
      '<div class="stat-cards mt8">' +
      scard('gold', '① 전체 입금 매출액', wonW(s.revenueTotal), '원장 입금 ' + (S.data.ledger || []).length + '건 합계') +
      scard('blue', '② 내 정산 몫 (' + s.settleRate + '%)', wonW(s.settleCut), '전체 입금 매출액 × ' + s.settleRate + '%') +
      scard('red', '③ 보험 비용 합계', wonW(s.insPremiumTotal), '보험료 입력 ' + s.insPremiumCount + '/' + s.total + '대') +
      scard(s.profitTotal >= 0 ? 'green' : 'red', '④ 보험 비용 제외 순수익', wonW(s.profitTotal), '마진율 ' + (s.marginAvg === null ? '-' : s.marginAvg + '%') + ' · 정비 ' + wonW(s.maintCostTotal) + ' · 매입 ' + wonW(s.purchaseCostTotal)) +
      '</div></section>';

    var rows = c.rows.slice().sort(function (a, b) { return (b.netProfit || 0) - (a.netProfit || 0); });
    html += '<section class="panel"><h2>차량별 누적 수익 · 마진율</h2>' +
      '<div class="table-wrap mt8"><table class="t"><thead><tr><th>차량 · 임차인</th><th class="num">누적 수납</th><th class="num">보험료</th><th class="num">정비</th><th class="num">매입</th><th class="num">순수익</th><th class="num">마진율</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td><b>' + esc(r.v.vehicleNo) + '</b> <span class="sub">' + esc(r.v.customer || '') + '</span></td>' +
          '<td class="num">' + won(r.receivedTotal) + '</td><td class="num">' + won(r.insPremium) + '</td><td class="num">' + won(r.maintCost) + '</td><td class="num">' + won(r.purchaseCost) + '</td>' +
          '<td class="num"><b class="' + (r.netProfit >= 0 ? 'green' : 'red') + '">' + won(r.netProfit) + '</b></td>' +
          '<td class="num">' + (r.margin === null ? '-' : r.margin + '%') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="hint mt8">순수익 = 누적 수납액 − (보험료 + 정비·수리 + 매입·할부)</div></section>';

    html += adminHTML();
    html += settingsHTML();
    html += backupHTML();
    html += logsHTML();
    return html;
  }

  function adminHTML() {
    var members = S.data.members || [];
    var invites = (S.data.invites || []).slice().reverse();
    var inv = S.invite;
    var html = '<section class="panel"><h2>👥 관리자 · 직원 초대 <span class="sub">활동 중 ' + members.filter(function (m) { return m.active; }).length + '명</span></h2>' +
      '<div class="table-wrap"><table class="t"><thead><tr><th>이름</th><th>역할</th><th>상태</th><th>합류일</th><th></th></tr></thead><tbody>' +
      members.map(function (m) {
        return '<tr><td><b>' + esc(m.name) + '</b></td><td>' + (m.role === 'master' ? '<span class="badge gold">👑 마스터</span>' : '<span class="badge info">📝 입력 담당자</span>') + '</td>' +
          '<td>' + (m.active ? '<span class="badge ok">활성</span>' : '<span class="badge danger">권한 해제</span>') + '</td>' +
          '<td>' + esc(String(m.createdAt || '').slice(0, 10)) + '</td>' +
          '<td>' + (m.role === 'master' ? '' : (m.active ? '<button class="btn sm red" data-act="revoke" data-id="' + esc(m.id) + '" data-name="' + esc(m.name) + '">권한 해제</button>' : '<button class="btn sm" data-act="restore" data-id="' + esc(m.id) + '" data-name="' + esc(m.name) + '">권한 복구</button>')) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="mt16"><h3 class="sec-h">🔗 직원 초대 링크 만들기</h3>' +
      '<div class="row mt8"><input class="input grow" id="inviteNote" placeholder="초대 메모 (선택 · 예: 김실장)" value="' + esc(S.note || '') + '" style="max-width:320px" autocomplete="off">' +
      '<button class="btn gold" data-act="create-invite">➕ 초대 링크 생성</button></div>' +
      '<div class="hint mt8">링크를 카톡으로 보내면 직원은 이름만 입력하고 바로 합류합니다. (1회용 · 7일 유효 · 입력 담당자 1명)</div>' +
      (inv ? '<div class="invite-box mt12"><div class="hint">초대 링크 (7일 유효 · 1회용)</div>' +
        '<div class="row mt8"><input class="input grow" id="inviteUrl" readonly value="' + esc(inv.url) + '"><button class="btn gold sm" data-act="copy-invite-url">📋 링크 복사</button></div>' +
        '<div class="row mt8"><button class="btn sm" data-act="copy-invite-kakao">💬 카톡용 문구 복사</button></div></div>' : '') +
      '</div>' +
      (invites.length ? '<div class="mt16"><h3 class="sec-h">초대 내역</h3><div class="table-wrap mt8"><table class="t"><thead><tr><th>생성</th><th>메모</th><th>상태</th><th></th></tr></thead><tbody>' +
        invites.map(function (it) {
          var st = it.used ? '<span class="badge info">사용됨' + (it.usedBy ? ' · ' + esc(it.usedBy) : '') + '</span>' : (new Date(it.expiresAt).getTime() < Date.now() ? '<span class="badge danger">만료</span>' : '<span class="badge ok">대기중</span>');
          return '<tr><td>' + esc(String(it.createdAt || '').slice(0, 16).replace('T', ' ')) + '</td><td>' + esc(it.note || '') + '</td><td>' + st + '</td><td>' + (it.used ? '' : '<button class="btn sm" data-act="copy-invite-old" data-id="' + esc(it.token) + '">📋 복사</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' : '') +
      '</section>';
    return html;
  }

  function settingsHTML() {
    var s = S.data.settings || {}, sms = s.sms || {};
    return '<details class="panel" data-dk="settings"><summary><h2 class="sum-h">⚙️ 운영 설정</h2></summary>' +
      '<form id="fSettings" class="mt12" autocomplete="off">' +
      '<div class="form-grid">' +
      '<div class="field"><label>내 정산 비율(%) — 입금 매출의</label><input class="input" type="number" name="settleRate" min="0" max="100" step="0.5" value="' + esc(s.settleRate === undefined ? 10 : s.settleRate) + '"></div>' +
      '<div class="field"><label>월 요금 기준일수</label><input class="input" type="number" name="monthDays" value="' + esc(s.monthDays || 30) + '"></div>' +
      '<div class="field"><label>선납(계약금) 기본주수</label><input class="input" type="number" name="depositWeeks" value="' + esc(s.depositWeeks || 2) + '"></div>' +
      '<div class="field"><label>리스 표준일수</label><input class="input" type="number" name="leaseDays" value="' + esc(s.leaseDays || 360) + '"></div>' +
      '<div class="field"><label>계약만기 경고 D-일</label><input class="input" type="number" name="dueWarnDays" value="' + esc(s.dueWarnDays || 30) + '"></div>' +
      '<div class="field"><label>렌탈 월갱신 경고 D-일</label><input class="input" type="number" name="rentalRenewWarnDays" value="' + esc(s.rentalRenewWarnDays || 7) + '"></div>' +
      '<div class="field"><label>보험만기 경고 D-일</label><input class="input" type="number" name="insuranceWarnDays" value="' + esc(s.insuranceWarnDays || 7) + '"></div>' +
      '<div class="field"><label>환경검사 경고 D-일</label><input class="input" type="number" name="inspectionWarnDays" value="' + esc(s.inspectionWarnDays || 30) + '"></div>' +
      '<div class="field"><label>회사명(문자 서명)</label><input class="input" name="companyName" value="' + esc(s.companyName || '') + '"></div>' +
      '<div class="field"><label>대표전화</label><input class="input" name="companyPhone" value="' + esc(s.companyPhone || '') + '"></div>' +
      '<div class="field grow"><label>주소</label><input class="input" name="companyAddress" value="' + esc(s.companyAddress || '') + '"></div>' +
      '</div>' +
      '<details class="mt12" data-dk="smsapi"><summary class="hint" style="cursor:pointer;font-weight:800">문자 API (선택 · 지금은 0원 폰 문자앱 연동)</summary><div class="form-grid mt8">' +
      '<div class="field"><label>발송 서비스</label><select class="input" name="smsProvider"><option value="" ' + (!sms.provider ? 'selected' : '') + '>미설정 (폰 문자앱 sms: 사용)</option><option value="solapi" ' + (sms.provider === 'solapi' ? 'selected' : '') + '>솔라피(SOLAPI)</option><option value="aligo" ' + (sms.provider === 'aligo' ? 'selected' : '') + '>알리고(ALIGO)</option></select></div>' +
      '<div class="field"><label>API Key</label><input class="input" name="smsApiKey" value="' + esc(sms.apiKey || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>API Secret / 알리고 key</label><input class="input" name="smsApiSecret" value="' + esc(sms.apiSecret || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>알리고 아이디 (알리고만)</label><input class="input" name="smsUserId" value="' + esc(sms.userId || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>발신번호</label><input class="input" name="smsSender" value="' + esc(sms.sender || '') + '" placeholder="16885478"></div>' +
      '</div></details>' +
      '<div class="row mt12"><button class="btn gold" type="submit">💾 설정 저장</button></div></form></details>';
  }

  function backupHTML() {
    return '<section class="panel"><h2>💾 백업 · 초기화</h2><div class="row">' +
      '<button class="btn" data-act="export-json">전체 백업 (JSON)</button>' +
      '<button class="btn" data-act="export-csv" data-id="vehicles">차량 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="ledger">입금내역 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="fines">과태료 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="expenses">정비이력 CSV</button>' +
      '</div>' +
      '<div class="hint mt8">DB 버전 v' + S.version + ' · 동기화 ' + (S.lastSync ? S.lastSync.toLocaleTimeString('ko-KR') : '-') + '</div>' +
      '<div class="danger-zone mt16"><b class="red">위험 구역</b><div class="hint mt8">차량 · 입금 · 과태료 · 정비 · 정산 기록을 모두 지웁니다. 되돌릴 수 없습니다. 먼저 [전체 백업 JSON]을 받아두세요.</div>' +
      '<button class="btn red sm mt8" data-act="reset-all">전체 데이터 초기화</button></div></section>';
  }

  function logsHTML() {
    var logs = (S.data.logs || []).slice(-80).reverse();
    return '<details class="panel" data-dk="logs"><summary><h2 class="sum-h">📝 작업 로그 <span class="sub">최근 ' + logs.length + '건</span></h2></summary>' +
      '<div class="table-wrap mt12"><table class="t"><thead><tr><th>시각</th><th>작성자</th><th>작업</th><th>대상</th><th>내용</th></tr></thead><tbody>' +
      (logs.map(function (g) {
        return '<tr><td>' + esc(String(g.ts || '').slice(0, 16).replace('T', ' ')) + '</td><td>' + esc(g.by) + (g.role === 'master' ? ' <span class="badge gold">마스터</span>' : '') + '</td><td>' + esc(g.action) + '</td><td>' + esc(g.target || '') + '</td><td style="white-space:normal;min-width:220px">' + esc(g.detail || '') + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="sub">아직 기록이 없습니다.</td></tr>') + '</tbody></table></div></details>';
  }

  /* ============================================================
     모달 (문자 · 차량 수정 · 보험 · 사진)
     ============================================================ */
  function openModal(m) { S.modal = m; renderModal(); afterRender(); if (m && m.type === 'insurance') { var ex = $('insExpire'); if (ex && !ex.value) recalcInsExpire(); } }
  function closeModal() { S.modal = null; $('modal-root').innerHTML = ''; }

  function renderModal() {
    var root = $('modal-root'); if (!root) return;
    if (!S.modal) { if (root.innerHTML) root.innerHTML = ''; return; }
    var m = S.modal, html = '';
    if (m.type === 'sms') html = smsModalHTML(m);
    else if (m.type === 'vehicle') html = vehicleModalHTML(m);
    else if (m.type === 'insurance') html = insuranceModalHTML(m);
    else if (m.type === 'photo') html = '<div class="overlay" data-act="overlay-close"><div class="modal wide"><button class="x" data-act="modal-close">×</button>' +
      (m.meta ? '<div class="row mb8"><b>' + esc(m.meta.plate || '') + '</b> <span class="badge">' + esc(m.meta.cat || '사진') + '</span> <span class="sub">' + esc(m.meta.customer || '') + ' ' + esc(m.meta.date || '') + '</span>' +
        (m.localUrl
          ? '<a class="btn sm gold" style="margin-left:auto" href="' + esc(m.localUrl) + '" download="' + esc(m.meta.name || 'photo.jpg') + '">⬇ 다운로드</a>'
          : '<button class="btn sm gold" style="margin-left:auto" data-act="photo-download" data-id="' + esc(m.fileId) + '" data-name="' + esc(m.meta.name || m.meta.cat || 'photo') + '">⬇ 다운로드</button>') + '</div>' : '') +
      (m.localUrl ? '<img src="' + esc(m.localUrl) + '" style="width:100%;border-radius:10px" alt="사진">' : '<img data-photo="' + esc(m.fileId) + '" src="' + esc(S.photoURLs[m.fileId] || '') + '" style="width:100%;border-radius:10px" alt="사진">') + '</div></div>';
    root.innerHTML = html;
  }

  function insuranceModalHTML(m) {
    var v = m.vehicle || {};
    var ins = v.insurance || {};
    var master = isMaster();
    var term = ins.term || (ins.startDate && ins.expireDate ? '직접입력' : '1년');
    var f = function (name, label, type, val, extra) {
      return '<div class="field"><label>' + label + '</label><input class="input" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val === null || val === undefined ? '' : val) + '" ' + (extra || '') + '></div>';
    };
    return '<div class="overlay" data-act="overlay-close"><div class="modal wide"><div class="card-form">' +
      '<h3 class="sec-h">🛡️ 보험 정보 입력 <span class="sub" style="font-size:14px;font-weight:600">' + esc(v.vehicleNo || '') + ' · ' + esc(v.customer || '') + '</span> <button class="x" data-act="modal-close">×</button></h3>' +
      '<form id="fInsurance" class="mt12" autocomplete="off"><input type="hidden" name="vehicleId" value="' + esc(v.id || '') + '">' +
      '<div class="form-grid">' +
      f('insCompany', '보험사', 'text', ins.company, 'placeholder="예: 현대해상" list="insCompanyList"') +
      f('insType', '담보 · 상품 구분', 'text', ins.type, 'placeholder="예: 책임보험 / 유상운송 종합" list="insTypeList"') +
      '<div class="field"><label>가입 기간</label><select class="input" name="insTerm" id="insTerm" data-act="ins-recalc"><option ' + (term === '1년' ? 'selected' : '') + '>1년</option><option ' + (term === '6개월' ? 'selected' : '') + '>6개월</option><option ' + (term === '3개월' ? 'selected' : '') + '>3개월</option><option ' + (term === '직접입력' ? 'selected' : '') + '>직접입력</option></select></div>' +
      f('insStart', '가입 시작일', 'date', ins.startDate || v.startDate || S.today, 'id="insStart" data-act="ins-recalc"') +
      f('insExpire', '보험 만기일', 'date', ins.expireDate, 'id="insExpire"') +
      f('insPremium', '실제 결제된 보험료(원) — 가입기간 전체', 'number', ins.premium || '', 'step="100" min="0" placeholder="예: 320000"') +
      f('insPayDate', '보험료 결제일', 'date', ins.payDate, '') +
      '<div class="field"><label>납입 방식</label><select class="input" name="insPayMethod"><option ' + (!ins.payMethod || ins.payMethod === '일시납' ? 'selected' : '') + '>일시납</option><option ' + (ins.payMethod === '분납·월납' ? 'selected' : '') + '>분납·월납</option></select></div>' +
      f('insPayMethodDetail', '결제 수단 · 카드/계좌 메모', 'text', ins.payMethodDetail, 'placeholder="예: 신한카드 일시불"') +
      (master ? f('purchaseCost', '차량 매입·할부 원가(원, 선택)', 'number', v.purchaseCost || '', 'step="100" min="0" placeholder="비우면 0"') : '') +
      f('insAgeLimit', '연령한정(만 세 이상, 선택)', 'number', ins.ageLimit, '') +
      f('inspectionDue', '정기(환경)검사 만기일', 'date', v.inspectionDue) +
      f('regCertNo', '사용신고필증 번호', 'text', v.regCertNo, 'placeholder="예: 서울송파-1234"') +
      '</div>' +
      '<datalist id="insTypeList"><option>책임보험</option><option>유상운송 종합</option><option>비유상 종합·책임</option><option>유상운송(1인)</option><option>기타</option></datalist>' +
      '<datalist id="insCompanyList"><option>현대해상</option><option>삼성화재</option><option>DB손해보험</option><option>KB손해보험</option><option>메리츠화재</option><option>한화손해보험</option><option>캐롯손해보험</option></datalist>' +
      '<div class="field mt8"><label>보험 메모</label><input class="input" name="insMemo" value="' + esc(ins.memo || '') + '" placeholder="예: 1년 일시납 · 26년 1월 5일 만기"></div>' +
      '<div class="hint mt8">' + (master ? '저장하면 수익·마진에서 이 보험료가 원가로 차감됩니다.' : '저장하면 보험·만기 목록에 바로 반영됩니다.') + '</div>' +
      '<div class="row mt12"><button class="btn gold lg" type="submit">💾 보험 정보 저장</button><button class="btn ghost" type="button" data-act="modal-close">취소</button></div></form></div></div></div>';
  }

  function smsModalHTML(m) {
    var cfg = (S.data.settings && S.data.settings.sms) || {};
    var hasApi = !!(cfg.apiKey && cfg.apiSecret && cfg.sender);
    return '<div class="overlay" data-act="overlay-close"><div class="modal">' +
      '<h3 class="sec-h">💬 문자 안내 <button class="x" data-act="modal-close">×</button></h3>' +
      '<div class="chips mb8">' + m.templates.map(function (t, i) { return '<button class="chip ' + (i === m.tplIdx ? 'on' : '') + '" data-act="sms-tpl" data-id="' + i + '">' + esc(t.label) + '</button>'; }).join('') + '</div>' +
      '<div class="field"><label>받는 번호</label><input class="input" id="smsTo" value="' + esc(m.to || '') + '" placeholder="010-0000-0000"></div>' +
      '<div class="field mt8"><label>문자 내용 (자유롭게 수정)</label><textarea class="input" id="smsBody" style="min-height:150px">' + esc(m.text || '') + '</textarea></div>' +
      '<div class="row mt12">' +
      '<button class="btn gold lg" data-act="sms-open-app">📱 문자앱으로 보내기</button>' +
      '<button class="btn" data-act="sms-copy">📋 문구 복사</button>' +
      (hasApi ? '<button class="btn orange" data-act="sms-send">⚡ 웹 즉시 발송</button>' : '<span class="hint">⚡ 웹 발송: 설정에 문자 API 키를 넣으면 열립니다</span>') +
      '</div>' +
      '<div class="hint mt8">[문자앱으로 보내기]는 이 기기의 기본 문자앱을 열어 번호·내용을 채워줍니다(0원). PC에서는 [문구 복사] 후 문자앱에 붙여넣으세요.</div>' +
      '<div id="smsResult" class="mt8"></div></div></div>';
  }

  function vehicleModalHTML(m) {
    var v = m.vehicle || {};
    var isNew = !v.id;
    var ins = v.insurance || {};
    var f = function (name, label, type, val, extra) {
      return '<div class="field"><label>' + label + '</label><input class="input" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val === null || val === undefined ? '' : val) + '" ' + (extra || '') + '></div>';
    };
    var opt = function (name, label, list, cur) {
      return '<div class="field"><label>' + label + '</label><select class="input" name="' + name + '">' + list.map(function (x) { return '<option ' + (x === cur ? 'selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>';
    };
    var opCur = v.status || '운행중';
    var opList = OP_STATUS.slice();
    if (!opList.some(function (o) { return o.v === opCur; })) opList.push({ v: opCur, label: opCur });
    var statusSel = '<div class="field"><label>운영 상태</label><select class="input" name="status">' + opList.map(function (o) { return '<option value="' + esc(o.v) + '"' + (o.v === opCur ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select></div>';
    var ptCur = v.payType || '';
    var paySel = '<div class="field"><label>납부 방식</label><select class="input" name="payType">' + [['', '후불 주납 (기본 · 입금기간 7일)'], ['후불주납', '후불 주납 (입금기간 7일)'], ['후불일납', '후불 일납 (입금기간 1일)'], ['선불월납', '선불 월납 (선불 만기일까지 정상)']].map(function (x) { return '<option value="' + x[0] + '"' + (ptCur === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>';
    return '<div class="overlay" data-act="overlay-close"><div class="modal wide">' +
      '<h3 class="sec-h">' + (isNew ? '➕ 차량 추가' : '✏️ 차량 · 계약 수정 — ' + esc(v.vehicleNo)) + ' <button class="x" data-act="modal-close">×</button></h3>' +
      '<form id="fVehicle" class="mt12" autocomplete="off"><input type="hidden" name="id" value="' + esc(v.id || '') + '">' +
      '<h3 class="sec-h sm">차량</h3><div class="form-grid">' +
      f('vehicleNo', '차량번호 *', 'text', v.vehicleNo, 'required placeholder="예: 1다7 1935"') +
      f('model', '차종', 'text', v.model, 'placeholder="예: PCX 125"') +
      f('cc', '배기량(cc)', 'number', v.cc) +
      f('vin', '차대번호(VIN)', 'text', v.vin) +
      f('regCertNo', '사용신고필증 번호', 'text', v.regCertNo, 'placeholder="예: 서울송파-1234"') +
      '</div><h3 class="sec-h sm">고객(현재 임차인)</h3><div class="form-grid">' +
      f('customer', '고객명', 'text', v.customer) + f('phone', '연락처', 'text', v.phone, 'placeholder="010-0000-0000"') +
      f('birth', '생년월일', 'text', v.birth, 'placeholder="예: 1990-05-01"') + f('licenseNo', '운전면허번호', 'text', v.licenseNo) +
      f('emergency', '비상연락처', 'text', v.emergency) + f('address', '주소지', 'text', v.address) +
      '</div><h3 class="sec-h sm">계약</h3><div class="form-grid">' +
      opt('planType', '계약방식', ['렌탈', '리스'], v.planType || '렌탈') +
      statusSel +
      f('startDate', '계약시작일', 'date', v.startDate) +
      f('dailyRate', '일요금(원)', 'number', v.dailyRate, 'step="100" min="0"') +
      '<div class="field"><label>입금예외</label><select class="input" name="payExempt"><option value="" ' + (!v.payExempt ? 'selected' : '') + '>없음</option><option ' + (v.payExempt === '면제' ? 'selected' : '') + '>면제</option><option ' + (v.payExempt === '무료' ? 'selected' : '') + '>무료</option><option ' + (v.payExempt === '입금불필요' ? 'selected' : '') + '>입금불필요</option></select></div>' +
      paySel +
      f('payDueDate', '다음 입금일 · 선불 만기일 (입금 커버일, 선택)', 'date', v.payDueDate) +
      f('depositOverride', '계약금 약정액 직접입력(선택)', 'number', v.depositOverride, 'placeholder="비우면 일요금×7×주수"') +
      f('depositAmount', '보증금(예치금) 실수령액(원)', 'number', v.depositAmount, 'step="100" min="0" placeholder="예: 350000"') +
      f('inspectionDue', '정기(환경)검사 만기일', 'date', v.inspectionDue) +
      f('mileageIn', '인수 주행거리(km)', 'number', v.mileageIn, 'min="0" step="1"') +
      f('mileageOut', '반납 주행거리(km)', 'number', v.mileageOut, 'min="0" step="1"') +
      f('coverageOverride', '커버리지 종료일 직접입력(선택)', 'date', v.coverageOverride) +
      f('endOverride', '약정 종료일 직접입력(선택)', 'date', v.endOverride) +
      '</div><div class="field mt8"><label>차량 특이사항 메모</label><textarea class="input" name="notes" style="min-height:64px">' + esc(v.notes || '') + '</textarea></div>' +
      '<div class="field mt8"><label>메모</label><input class="input" name="memo" value="' + esc(v.memo || '') + '"></div>' +
      '<h3 class="sec-h sm">보험 가입 내역 <button class="btn sm" type="button" data-act="edit-insurance" data-id="' + esc(v.id || '') + '">🛡️ 기간·보험료 상세 입력</button></h3><div class="form-grid">' +
      f('insCompany', '보험사', 'text', ins.company, 'placeholder="예: 현대해상"') +
      opt('insType', '보험유형', ['', '책임보험', '유상운송 종합', '배달 유상운송종합', '비유상종합/책임', '기타'], ins.type || '') +
      f('insAgeLimit', '연령한정(만 세 이상)', 'number', ins.ageLimit, 'placeholder="예: 21"') +
      f('insDaeMul', '대물 한도(원)', 'number', ins.daeMul, 'placeholder="예: 10000000"') +
      f('insExpire', '보험 만기일', 'date', ins.expireDate) +
      f('insDaeIn', '대인 한도', 'text', ins.daeIn || '대인1(법정)·대인2(무한)') +
      f('insPremium', '실제 결제된 보험료(원)', 'number', ins.premium, 'step="100" min="0"') +
      f('insMemo', '보험 메모', 'text', ins.memo) +
      '</div><div class="field mt8"><label>차량 매입·할부 원가(원, 선택)</label><input class="input" name="purchaseCost" type="number" step="100" min="0" value="' + esc(v.purchaseCost || '') + '"></div>' +
      (isNew ? '' : '<div class="hint mt8">고객명 또는 계약시작일을 바꾸면 기존 계약은 이력으로 닫히고 새 계약이 시작됩니다.</div>') +
      '<div class="row mt16"><button class="btn gold lg" type="submit">💾 저장</button><button class="btn ghost" type="button" data-act="modal-close">취소</button>' +
      (isNew ? '' : '<button class="btn red" type="button" style="margin-left:auto" data-act="vehicle-delete" data-id="' + esc(v.id) + '">차량 삭제</button>') + '</div></form></div></div>';
  }

  /* ---------------- 문자 모달 열기 ---------------- */
  function buildSmsTemplates(vid, tplKey, fineObj) {
    var s = S.data.settings || {};
    var sign = s.companyName || '맥시멈모빌리티';
    var tel = s.companyPhone || '1688-5478';
    var r = S.calc.byId[vid];
    var list = [];
    if (fineObj) {
      list.push({ label: '과태료 안내', text: '[' + sign + '] ' + (fineObj.matchedName || '') + '님 안녕하세요. ' + fineObj.vehicleNo + ' 차량 ' + (fineObj.violationAt || '') + ' ' + (fineObj.description || '위반') + ' 과태료 ' + won(fineObj.amount) + '원 고지서가 도착했습니다. 확인 후 연락 부탁드립니다. 문의 ' + tel });
      list.push({ label: '직접 입력', text: '' });
      return list;
    }
    if (!r) return list;
    var v = r.v;
    list.push({
      label: '미수금 안내',
      text: '[' + sign + '] ' + v.customer + '님 안녕하세요. ' + v.vehicleNo + ' 차량 ' + (r.unpaidShown > 0 ? won(r.unpaidShown) + '원' : '이번 주 요금 ' + won(r.R) + '원') + ' 입금이 확인되지 않아 안내드립니다. 확인 후 입금 부탁드립니다. 문의 ' + tel
    });
    if (r.Q) list.push({ label: '계약만기 안내', text: '[' + sign + '] ' + v.customer + '님 ' + v.vehicleNo + ' 차량 ' + v.planType + ' 계약 만기일은 ' + dv(r.Q) + '입니다. 연장·반납 일정을 회신해 주세요. 문의 ' + tel });
    list.push({ label: '보험만기 안내', text: '[' + sign + '] ' + v.customer + '님 ' + v.vehicleNo + ' 차량 보험 만기일이 ' + dv((v.insurance || {}).expireDate) + '입니다. 연장 진행을 위해 연락 부탁드립니다. 문의 ' + tel });
    list.push({ label: '직접 입력', text: '' });
    return list;
  }
  function openSms(vid, tplKey, fineObj) {
    if (!isMaster()) return;
    var r = vid ? S.calc.byId[vid] : null;
    var tpls = buildSmsTemplates(vid, tplKey, fineObj);
    var idx = 0;
    if (fineObj) idx = 0;
    else if (tplKey === 'end') idx = 1;
    else if (tplKey === 'ins') idx = Math.max(0, tpls.length - 2);
    var to = fineObj ? (fineObj.matchedPhone || '') : (r ? r.v.phone : '');
    openModal({ type: 'sms', vid: vid, fineId: fineObj ? fineObj.id : null, to: to, templates: tpls, tplIdx: idx, text: tpls[idx].text });
  }

  /* ============================================================
     OCR 핸들러 (여러 장 병합)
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
      return {
        id: uid('l'), no: maxNo + i + 1, date: t.date, payer: t.name || (veh ? veh.customer : ''), vehicleId: veh ? veh.id : null,
        vehicleNo: veh ? veh.vehicleNo : '', kind: t.kind, amount: Number(t.amount) || 0, memo: '', source: 'ocr'
      };
    });
    commit({ type: 'ledger.add', rows: rows, log: { action: '입금 반영(OCR)', target: rows.length + '건', detail: rows.map(function (r) { return r.payer + ' ' + won(r.amount); }).join(', ').slice(0, 180) } });
    S.depOCR = { busy: false, progress: 0, raw: '', txs: [], error: '', text: '', files: [] };
    render();
    toast(rows.length + '건 입금을 반영했습니다');
  }

  function runFineOCR(incoming) {
    var files = toFiles(incoming).filter(isImageFile);
    if (!files.length || S.fineOCR.busy) return;
    var entries = makeEntries(files);
    S.fineOCR = { busy: true, progress: 0, raw: '', parsed: null, error: '', include: true, files: entries, parsedFiles: 0 };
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
      if (!S.fineOCR.parsed.vDate && !S.fineOCR.parsed.amount && !S.fineOCR.parsed.vehicleNo) S.fineOCR.error = '고지서 정보를 찾지 못했습니다. 원문을 확인하고 아래 칸에 직접 입력해 주세요.';
      render();
    }).catch(function (e) { S.fineOCR.busy = false; S.fineOCR.error = 'OCR 오류: ' + (e.message || e); render(); });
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
      commit({
        type: 'fine.add', fine: fine,
        log: { action: '과태료 등록', target: fine.vehicleNo + ' ' + (fine.matchedName || ''), detail: fine.violationAt + ' ' + fine.description + ' ' + won(fine.amount) + '원' + (fine.deductDeposit ? ' · 보증금 차감' : '') + (ups.length ? ' · 원본 ' + ups.length + '장 보관' : '') }
      });
      S.fineOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true, files: [], parsedFiles: 0 };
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
    commit({ type: 'vehicle.update', id: vid, patch: patch, log: { action: '보험 정보 저장', target: old.vehicleNo + ' ' + (old.customer || ''), detail: (ins.company || '보험사 -') + ' · ' + (ins.type || '-') + ' · ' + (ins.term || '직접입력') + ' · ' + won(ins.premium) + '원 · 만기 ' + (ins.expireDate || '-') + (patch.inspectionDue ? ' · 환경검사 ' + patch.inspectionDue : '') } });
    closeModal(); toast('보험 정보를 저장했습니다');
  }

  /* ============================================================
     이벤트 핸들러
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
      case 'tab': S.view = id; S.inputMode = null; S.modal = null; $('modal-root').innerHTML = ''; render(); window.scrollTo(0, 0); break;
      case 'logout': S.token = ''; S.data = null; S.server = null; S.pending = []; S.kickedMsg = ''; S.detailId = null; S.modal = null; try { localStorage.removeItem('mm_token'); } catch (err) { } renderGate(); break;
      case 'fleet-filter': S.fleetFilter = id; render(); break;
      case 'paydue-quick': { if (!isMaster()) break; var pq = String(id || '').split('|'); var pvid = pq[0], pdays = Number(pq[1]) || 7; var inp = $('payDueDate_' + pvid); if (inp) { inp.value = DT.addDays(S.today, pdays); toast('날짜를 채웠습니다 — [💾 저장]을 눌러 반영하세요'); } break; }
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
            if (res.ok) { box.innerHTML = '<span style="color:var(--green);font-weight:800">✅ 발송 완료 (' + esc(res.provider || '') + ')</span>'; commit({ type: 'log.only', log: { action: '문자 발송', target: to, detail: body.slice(0, 80) } }); }
            else box.innerHTML = '<span style="color:var(--red);font-weight:800">' + esc(res.error || '발송 실패') + '</span>';
          }).catch(function (e) { box.innerHTML = '<span style="color:var(--red);font-weight:800">오류: ' + esc(e.message || e) + '</span>'; });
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
      case 'fine-sms': if (!isMaster()) break; { var fd = new FormData($('fFineConfirm')); var p = S.fineOCR.parsed || {};
          var vsel = fd.get('vehicleId'); var veh = vsel ? S.data.vehicles.filter(function (v) { return v.id === vsel; })[0] : null;
          var vd = (String(fd.get('violationAt') || '').match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
          var matched = veh && vd ? (veh.contracts || []).filter(function (c) { return c.start && c.start <= vd && (!c.end || c.end >= vd); })[0] : null;
          openSms(vsel, 'fine', { id: null, vehicleNo: veh ? veh.vehicleNo : p.vehicleNo, violationAt: fd.get('violationAt'), description: fd.get('description'), amount: Number(fd.get('amount')) || 0, matchedName: matched ? matched.customer : p.matchedName, matchedPhone: matched ? matched.phone : p.matchedPhone });
        } break;
      case 'fine-discard': S.fineOCR.parsed = null; S.fineOCR.raw = ''; render(); break;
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
      default: break;
    }
  }

  function exportCSV(which) {
    if (!isMaster()) return;
    var d = S.data, rows = [];
    if (which === 'vehicles') {
      rows.push(['차량번호', '고객명', '연락처', '계약방식', '상태', '계약시작일', '계약만기일', '일요금', '주요금(7일)', '월요금(30일)', '계약금약정', '계약금입금', '렌탈/리스입금', '최근입금일', '커버리지시작일', '커버리지종료일', '다음납부일', '입금상태', '연체일수(원장)', '미수금(원장)', '정상정산일', '이월잔액', '보험사', '보험담보', '보험기간', '보험료', '보험만기일', '기대약정액', '누적수납액', '보험료제외순수익', '마진율', '매입원가', '차대번호', '면허번호', '비상연락처', '메모', '납부방식', '입금커버일', '정상대여기준일', '환경검사만기일', '보증금(예치금)', '인수주행거리', '반납주행거리', '특이사항']);
      S.calc.rows.forEach(function (c) { var v = c.v, ins = v.insurance || {}; rows.push([v.vehicleNo, v.customer, v.phone, v.planType, v.status, v.startDate || '', c.contractEnd || '', v.dailyRate, c.R, c.S, c.K, c.L, c.M, c.N || '', c.anchor || '', c.coverageEnd || '', c.normalUntil || '', c.status, c.overdueDays, c.unpaidShown, v.settleDate || '', v.carryOver || 0, ins.company || '', ins.type || '', ins.term || '', c.insPremium || 0, ins.expireDate || '', c.expected || 0, c.receivedTotal || 0, c.netProfit || 0, c.margin === null ? '' : c.margin, c.purchaseCost || 0, v.vin || '', v.licenseNo || '', v.emergency || '', v.memo || '', payTypeLabel(c), c.coveredEnd || '', c.normalUntil || '', v.inspectionDue || '', v.depositAmount || 0, v.mileageIn === null || v.mileageIn === undefined ? '' : v.mileageIn, v.mileageOut === null || v.mileageOut === undefined ? '' : v.mileageOut, v.notes || '']); });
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
    if (!veh) { box.innerHTML = '<b>매칭 임차인:</b> <span style="color:var(--red)">차량을 선택하면 임차인을 자동으로 찾습니다</span>'; return; }
    var m = null;
    if (vd) m = (veh.contracts || []).filter(function (c) { return c.start && c.start <= vd && (!c.end || c.end >= vd); })[0] || null;
    box.innerHTML = '<b>매칭 임차인:</b> ' + (m ? '<span style="color:var(--gold);font-weight:900;font-size:17px">' + esc(m.customer) + ' ' + esc(m.phone || '') + '</span> <span class="hint">(위반일시 당시 운행 계약)</span>' : '<span style="color:var(--red)">' + (vd ? '해당 일시 운행 계약 없음' : '위반일시를 입력하면 임차인을 찾습니다') + '</span>');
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
    if (act === 'fleet-op') { S.fleetOpFilter = t.value; render(); return; }
    if (act === 'ledger-search') { S.ledgerQuery = t.value; refreshLedgerTable(); return; }
    if (act === 'ledger-month') { S.ledgerMonth = t.value; refreshLedgerTable(); return; }
    if (act === 'settle-select') { if (!isMaster()) return; var p = t.getAttribute('data-id'); var pre = prefillsSettle(t.value); $('settleDep_' + p).value = pre.dep; $('settleUnpaid_' + p).value = pre.unpaid; $('settleRepair_' + p).value = pre.repair; $('settleFine_' + p).value = pre.fine; if (t.value) settleRun(p); else $('settleOut_' + p).innerHTML = ''; return; }
    if (act === 'ml-vehicle') { var v = S.data.vehicles.filter(function (x) { return x.id === t.value; })[0]; if (v && $('mlPayer')) $('mlPayer').value = v.customer || ''; return; }
    if (act === 'fine-vehicle') { refreshFineMatch(); return; }
    if (act === 'ct-vehicle') { fillContractFormFromVehicle(t.value); return; }
    if (act === 'ins-recalc') { recalcInsExpire(); return; }
    if (act === 'dep-field') { onDepField(t); return; }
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
    if (act === 'dep-field' && t.tagName !== 'SELECT') { onDepField(t); return; }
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
      toast('특이사항 메모를 저장했습니다'); return;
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
      vehicleNo: g('vehicleNo'), model: g('model'), cc: g('cc') ? Number(g('cc')) : '', vin: g('vin'),
      customer: g('customer'), phone: g('phone'), birth: g('birth'), licenseNo: g('licenseNo'), emergency: g('emergency'), address: g('address'),
      planType: g('planType') || '렌탈', status: g('status') || '운행중', startDate: g('startDate') || null, dailyRate: num('dailyRate') || 0,
      payExempt: g('payExempt') || '', depositOverride: num('depositOverride'), coverageOverride: g('coverageOverride') || null, endOverride: g('endOverride') || null,
      payType: g('payType') || '', payDueDate: g('payDueDate') || null, depositAmount: num('depositAmount') || 0,
      inspectionDue: g('inspectionDue') || '', regCertNo: g('regCertNo'), mileageIn: num('mileageIn'), mileageOut: num('mileageOut'),
      notes: g('notes'),
      memo: g('memo'), purchaseCost: num('purchaseCost') || 0,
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
    if (old) { ['customer', 'phone', 'startDate', 'dailyRate', 'planType', 'status', 'payExempt', 'payType', 'payDueDate', 'depositAmount', 'inspectionDue', 'regCertNo', 'mileageIn', 'mileageOut', 'notes', 'vehicleNo', 'model', 'vin', 'licenseNo', 'emergency', 'address', 'memo'].forEach(function (k) { if (String(old[k] === null || old[k] === undefined ? '' : old[k]) !== String(fields[k] === null || fields[k] === undefined ? '' : fields[k])) changed.push(k); }); }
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
    if (t && t.getAttribute && t.getAttribute('data-act') === 'photo-upload') { handlePhotoUpload(t); return; }
    if (t && t.getAttribute && t.getAttribute('data-act') === 'dep-ocr') { runDepOCR(t.files); return; }
    if (t && t.getAttribute && t.getAttribute('data-act') === 'fine-ocr') { runFineOCR(t.files); return; }
    if (t && t.getAttribute && t.getAttribute('data-act') === 'contract-ocr') { runContractOCR(t.files); return; }
    if (t && t.getAttribute && t.getAttribute('data-act') === 'fine-when') { refreshFineMatch(); return; }
    onChange(e);
  });
  document.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
  window.addEventListener('focus', function () { poll(); });
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.tagName === 'DETAILS' && d.getAttribute && d.getAttribute('data-dk')) S.openDetails[d.getAttribute('data-dk')] = d.open;
  }, true);

  function dropTarget(el) { return el && el.closest ? el.closest('.dropzone') : null; }
  document.addEventListener('dragover', function (e) { var dz = dropTarget(e.target); if (dz) { e.preventDefault(); dz.classList.add('over'); } });
  document.addEventListener('dragleave', function (e) { var dz = dropTarget(e.target); if (dz && !dz.contains(e.relatedTarget)) dz.classList.remove('over'); });
  document.addEventListener('drop', function (e) {
    var dz = dropTarget(e.target); if (!dz) return;
    e.preventDefault(); dz.classList.remove('over');
    var files = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []).filter(isImageFile);
    if (!files.length) return;
    var kind = dz.getAttribute('data-drop');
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
        if (res.ok) { S.role = res.role; S.name = res.name; S.memberId = res.memberId; loadState(); }
        else { kicked(res.error || '로그인이 필요합니다'); }
      }).catch(function () { loadState(); });
    } else renderGate();
  }

  window.MMApp = { S: S, render: render, poll: poll, isMaster: isMaster };
  boot();
})();
