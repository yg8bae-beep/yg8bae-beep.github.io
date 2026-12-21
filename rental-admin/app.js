/* ============================================================
   맥시멈모빌리티 리스·렌탈 통합관리 — 메인 앱 (SPA)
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
    view: 'home', dashFilter: 'due', fleetFilter: 'all', fleetQuery: '',
    detailId: null, ledgerQuery: '', ledgerMonth: '',
    modal: null, toastN: 0,
    depOCR: { busy: false, progress: 0, raw: '', txs: [], error: '', text: '' },
    fineOCR: { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true },
    photoURLs: {}, photoLoading: {},
    invite: null, note: ''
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
    var blob = new Blob([content], { type: mime || 'application/octet-stream' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
  }
  function csvCell(v) { v = String(v === null || v === undefined ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(rows) { return '\ufeff' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n'); }
  function dv(iso) { return iso ? DT.fmtKo(iso) : '-'; }
  function todayStr() { return DT.today(); }
  function phoneDigits(p) { return String(p || '').replace(/[^0-9]/g, ''); }
  function smsHref(phone, body) { return 'sms:' + phoneDigits(phone) + (body ? '?body=' + encodeURIComponent(body) : ''); }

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
      }
    }
    if (op.log) {
      d.logs = d.logs || [];
      d.logs.push({ id: uid('lg'), ts: DT.nowISO(), by: S.name || '-', role: S.role || '-', action: op.log.action || op.type, target: op.log.target || '', detail: op.log.detail || '' });
      if (d.logs.length > 400) d.logs = d.logs.slice(-400);
    }
    return d;
  }

  function commit(op) {
    if (!S.data) return;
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
          return step(); // 서버 최신 상태 위에 내 작업을 다시 적용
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
      if (canAutoRender()) render(); else { renderSync(); showBanner('다른 관리자가 수정했습니다 — 화면을 새로 불러오려면 여기를 누르세요', function () { render(); }); }
    }).catch(function () { S.conn = 'err'; renderSync(); });
  }

  function canAutoRender() {
    if (S.modal) return false;
    if (S.depOCR.busy || S.fineOCR.busy) return false;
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
    var html = '';
    if (S.kickedMsg) {
      html += '<div class="panel" style="border-color:var(--red);background:rgba(255,93,93,.08)"><b style="color:var(--red)">⛔ ' + esc(S.kickedMsg) + '</b><div class="sub mt8">대표님(마스터)이 이 기기의 관리자 권한을 해제했습니다. 다시 사용하려면 대표님께 새 초대 링크를 받아 주세요.</div></div>';
    }
    html += '<div class="gate-brand"><div class="brand-mark">M</div><div class="brand-txt"><b>MAXIMUM MOBILITY</b><span>리스·렌탈 통합관리</span></div></div>';
    if (invite) {
      html += '<h1>초대 링크로 합류</h1><div class="sub mb8">이름만 입력하면 바로 합류됩니다. (서브 관리자 1명)</div>' +
        '<form id="fJoin" class="mt12">' +
        '<div class="field"><label>이름</label><input class="input" name="name" id="joinName" placeholder="예: 김실장" autocomplete="off" required maxlength="20"></div>' +
        '<button class="btn gold lg block mt16" type="submit"' + (S.gateBusy ? ' disabled' : '') + '>' + (S.gateBusy ? '합류 중…' : '합류하기') + '</button>' +
        '</form>' +
        (S.gateErr ? '<div class="mt12" style="color:var(--red);font-weight:800">' + esc(S.gateErr) + '</div>' : '') +
        '<div class="hint mt12">초대 링크는 1회용이며 7일 후 만료됩니다.</div>';
    } else {
      html += '<h1>메인 관리자 로그인</h1><div class="sub mb8">대표님(마스터) 전용 키를 입력해 주세요.</div>' +
        '<form id="fLogin" class="mt12">' +
        '<div class="field"><label>마스터 키</label><input class="input" name="key" id="loginKey" type="password" placeholder="MM-MASTER-…" autocomplete="off" required></div>' +
        '<button class="btn gold lg block mt16" type="submit"' + (S.gateBusy ? ' disabled' : '') + '>' + (S.gateBusy ? '확인 중…' : '🔓 로그인') + '</button>' +
        '</form>' +
        (S.gateErr ? '<div class="mt12" style="color:var(--red);font-weight:800">' + esc(S.gateErr) + '</div>' : '') +
        '<div class="hint mt12">서브 관리자는 대표님이 보내드린 <b>초대 링크</b>로 접속해 이름만 입력하면 됩니다.</div>';
    }
    app.innerHTML = '<div class="gate"><div class="gate-card">' + html + '</div></div>';
    document.body.classList.add('gate-mode');
  }

  function kicked(msg) {
    S.kickedMsg = msg || '권한이 해제되었습니다';
    S.token = ''; S.data = null; S.server = null; S.pending = [];
    try { localStorage.removeItem('mm_token'); } catch (e) { }
    S.modal = null; renderGate();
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
      if (!window.__mmTimer) window.__mmTimer = setInterval(poll, CFG.POLL_MS || 20000);
    }).catch(function (e) { S.gateErr = '불러오기 실패: ' + (e.message || e); renderGate(); });
  }

  /* ============================================================
     공통 HTML 조각
     ============================================================ */
  function syncBadge() {
    var cls = S.conn === 'ok' ? 'ok' : (S.conn === 'busy' || S.syncing ? 'busy' : (S.conn === 'err' ? 'err' : ''));
    var txt = S.conn === 'err' ? ('오프라인 · 재시도') : (S.syncing ? '저장 중…' : (S.lastSync ? ('동기화 ' + S.lastSync.toTimeString().slice(0, 5)) : '연결 중'));
    return '<span class="sync ' + cls + '" id="syncBadge"><i class="dot"></i>' + esc(txt) + '</span>';
  }
  function renderSync() {
    var b = $('syncBadge'); if (!b) return;
    var tmp = document.createElement('div'); tmp.innerHTML = syncBadge();
    b.parentNode.replaceChild(tmp.firstChild, b);
  }

  var TABS = [
    { id: 'home', label: '오늘 처리판', ic: '📌', short: '처리판' },
    { id: 'fleet', label: '차량·계약·보험', ic: '🏍️', short: '차량' },
    { id: 'ledger', label: '입금·원장', ic: '💰', short: '입금' },
    { id: 'fines', label: '과태료', ic: '🚨', short: '과태료' },
    { id: 'tools', label: '정산·계약서·설정', ic: '🧰', short: '도구' },
    { id: 'admin', label: '관리자', ic: '👥', short: '관리자' }
  ];

  function tabCount(id) {
    if (!S.calc) return 0;
    if (id === 'home') return S.calc.sum.todayDue.length + S.calc.sum.insuranceSoon.length;
    if (id === 'fines') return (S.data.fines || []).filter(function (f) { return f.status !== '납부완료'; }).length;
    return 0;
  }

  function headerHTML() {
    var tabs = TABS.map(function (t) {
      var c = tabCount(t.id);
      return '<button class="tab ' + (S.view === t.id ? 'on' : '') + '" data-act="tab" data-id="' + t.id + '">' + t.ic + ' ' + esc(t.label) + (c ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
    }).join('');
    return '<header class="topbar"><div class="topbar-in">' +
      '<div class="brand"><div class="brand-mark">M</div><div class="brand-txt"><b>MAXIMUM MOBILITY</b><span>리스·렌탈 통합관리</span></div></div>' +
      '<div class="top-right">' + syncBadge() +
      '<div class="who"><b>' + esc(S.name) + (S.role === 'master' ? ' <span class="badge warn">마스터</span>' : ' <span class="badge info">서브</span>') + '</b>' + esc(S.today) + '</div>' +
      '<button class="btn sm ghost" data-act="logout" title="로그아웃">⏻</button>' +
      '</div></div>' +
      '<nav class="tabs">' + tabs + '</nav></header>';
  }

  function bottomNavHTML() {
    return '<nav class="bottom-nav">' + TABS.map(function (t) {
      var c = tabCount(t.id);
      return '<button class="bn ' + (S.view === t.id ? 'on' : '') + '" data-act="tab" data-id="' + t.id + '"><span class="ic">' + t.ic + '</span>' + esc(t.short) + (c ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
    }).join('') + '</nav>';
  }

  function viewHTML() {
    switch (S.view) {
      case 'home': return viewHome();
      case 'fleet': return S.detailId ? viewDetail(S.detailId) : viewFleet();
      case 'ledger': return viewLedger();
      case 'fines': return viewFines();
      case 'tools': return viewTools();
      case 'admin': return viewAdmin();
      default: return viewHome();
    }
  }

  /* ============================================================
     본문 렌더
     ============================================================ */
  function render() {
    if (!S.token || !S.data) { renderGate(); return; }
    var bn = $('banner'); if (bn) bn.classList.add('hidden');
    S.today = DT.today();
    S.calc = MMCalc.calcAll(S.data, S.today);
    var active = document.activeElement, focusId = active && active.id ? active.id : null, ss = null, se = null;
    try { if (focusId && active.setSelectionRange) { ss = active.selectionStart; se = active.selectionEnd; } } catch (e) { }
    $('app').innerHTML = headerHTML() + '<main>' + viewHTML() + '</main>' + bottomNavHTML();
    if (focusId) { var el = $(focusId); if (el) { el.focus(); try { if (ss !== null) el.setSelectionRange(ss, se); } catch (e) { } } }
    renderSync();
    if (S.modal) renderModal(); else $('modal-root').innerHTML = '';
    afterRender();
  }

  function afterRender() {
    // 사진 썸네일 비동기 로드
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

  /* ---------------- 처리판(대시보드) ---------------- */
  function dueRow(r, kind) {
    var v = r.v, c = S.calc;
    if (kind === 'due') {
      var lvl = r.H >= 14 ? 'red' : (r.H >= 7 ? 'orange' : 'gold');
      var amt = r.I > 0 ? r.I : r.R;
      return '<div class="due-item ' + lvl + '">' +
        '<div class="due-main"><b>' + esc(v.customer || '고객 미입력') + '</b> <span class="badge">' + esc(v.vehicleNo) + '</span>' +
        '<div class="m">' + esc(r.G) + (r.H > 0 ? ' · 연체 <b style="color:var(--red)">D+' + r.H + '</b>' : ' · 오늘 커버리지 종료') + ' · 미수 ' + wonW(r.I) + ' · 커버리지 ~' + dv(r.O) + '</div></div>' +
        '<div class="due-amt">' + wonW(amt) + '<small>' + (r.I > 0 ? '미수금' : '다음 주 요금') + '</small></div>' +
        '<button class="btn sm gold" data-act="sms" data-id="' + v.id + '" data-tpl="due">💬 문자</button>' +
        '<button class="btn sm" data-act="open-vehicle" data-id="' + v.id + '">상세</button></div>';
    }
    if (kind === 'contract') {
      var d = r.contractDday;
      var lbl = r.v.planType === '리스' ? ('만기 D-' + d) : ('월 갱신 D-' + d);
      return '<div class="due-item gold"><div class="due-main"><b>' + esc(v.customer) + '</b> <span class="badge">' + esc(v.vehicleNo) + '</span>' +
        '<div class="m">' + esc(v.planType) + ' · ' + (r.v.planType === '리스' ? ('약정종료 ' + dv(r.Q)) : ('다음 갱신일 ' + dv(r.nextRenew))) + (d < 0 ? ' (지남)' : '') + '</div></div>' +
        '<div class="due-amt">' + esc(lbl) + '<small>' + (r.v.planType === '리스' ? '계약 만기' : '월 갱신') + '</small></div>' +
        '<button class="btn sm gold" data-act="sms" data-id="' + v.id + '" data-tpl="end">💬 문자</button>' +
        '<button class="btn sm" data-act="open-vehicle" data-id="' + v.id + '">상세</button></div>';
    }
    if (kind === 'insurance') {
      return '<div class="due-item red"><div class="due-main"><b>' + esc(v.customer || '고객 미입력') + '</b> <span class="badge">' + esc(v.vehicleNo) + '</span>' +
        '<div class="m">' + esc((v.insurance && v.insurance.company) || '보험사 미입력') + ' · ' + esc((v.insurance && v.insurance.type) || '보험유형 미입력') + ' · 만기 ' + dv(v.insurance && v.insurance.expireDate) + '</div></div>' +
        '<div class="due-amt" style="color:var(--red)">보험 ' + (r.insDday >= 0 ? 'D-' + r.insDday : '만료 D+' + (-r.insDday)) + '<small>보험만기</small></div>' +
        '<button class="btn sm" data-act="edit-vehicle" data-id="' + v.id + '">보험 수정</button>' +
        '<button class="btn sm" data-act="open-vehicle" data-id="' + v.id + '">상세</button></div>';
    }
    return '';
  }

  function viewHome() {
    var c = S.calc, s = c.sum, f = S.dashFilter;
    var chips = [
      { id: 'due', cls: 'gold', t: '오늘 입금예정', n: s.todayDue.length },
      { id: 'd3', cls: 'red', t: '연체 D+3', n: s.d3.length },
      { id: 'd7', cls: 'red', t: '연체 D+7', n: s.d7.length },
      { id: 'd14', cls: 'red', t: '연체 D+14', n: s.d14.length },
      { id: 'contract', cls: 'orange', t: '계약만기 임박', n: s.contractSoon.length },
      { id: 'insurance', cls: 'orange', t: '보험만기 D-7', n: s.insuranceSoon.length }
    ].map(function (ch) {
      return '<button class="chip ' + ch.cls + ' ' + (f === ch.id ? 'on' : '') + '" data-act="dash-filter" data-id="' + ch.id + '">' + ch.t + ' <b>' + ch.n + '</b></button>';
    }).join('');

    var list = [], kind = 'due';
    if (f === 'due') list = s.todayDue.slice().sort(function (a, b) { return (b.H - a.H); });
    else if (f === 'd3') list = s.d3.slice().sort(function (a, b) { return b.H - a.H; });
    else if (f === 'd7') list = s.d7.slice().sort(function (a, b) { return b.H - a.H; });
    else if (f === 'd14') list = s.d14.slice().sort(function (a, b) { return b.H - a.H; });
    else if (f === 'contract') { kind = 'contract'; list = s.contractSoon.slice().sort(function (a, b) { return a.contractDday - b.contractDday; }); }
    else if (f === 'insurance') { kind = 'insurance'; list = s.insuranceSoon.slice().sort(function (a, b) { return a.insDday - b.insDday; }); }

    var body = list.length ? list.map(function (r) { return dueRow(r, kind); }).join('') : '<div class="sub" style="padding:14px 0">표시할 항목이 없습니다. 👍</div>';
    var insMissing = s.insuranceMissing.length;

    return '<section class="panel">' +
      '<div class="row between"><h2>📌 오늘의 처리판</h2><span class="sub">기준일 ' + esc(S.today) + ' · ' + esc(['일', '월', '화', '수', '목', '금', '토'][new Date().getDay()]) + '요일</span></div>' +
      '<div class="chips mt8">' + chips + '</div>' +
      '<div class="due-list mt12">' + body + '</div>' +
      '</section>' +
      '<section class="panel"><h2>📊 한눈에</h2>' +
      '<div class="kpis">' +
      kpi('총 계약(차량)', s.total + '<small>대</small>', '') +
      kpi('활성(진행)', s.active + '<small>대</small>', 'green') +
      kpi('연체 차량', s.overdue + '<small>대</small>', 'red') +
      kpi('이번주 입금', won(s.weekPay) + '<small>원</small>', 'gold') +
      kpi('이번달 입금', won(s.monthPay) + '<small>원</small>', 'gold') +
      kpi('미수 합계', won(s.unpaidTotal) + '<small>원</small>', 'red') +
      kpi('시작일 미입력', s.missingStart + '<small>대</small>', s.missingStart ? 'red' : '') +
      kpi('보험 미입력', insMissing + '<small>대</small>', insMissing ? 'red' : 'green') +
      '</div><div class="hint mt8">이번주 ' + dv(s.weekStart) + ' ~ ' + dv(s.weekEnd) + ' · 원본 엑셀 수식 그대로 자동 계산됩니다.</div></section>' +
      (insMissing ? '<section class="panel tight"><div class="row between"><div><b>🛡️ 보험 정보가 비어 있는 차량이 ' + insMissing + '대 있습니다.</b><div class="sub">차량 상세 → [✏️ 수정]에서 보험사·유형·만기일을 넣으면 보험만기 D-7 알림이 자동으로 뜹니다.</div></div><button class="btn sm gold" data-act="tab" data-id="fleet">차량 목록 →</button></div></section>' : '');
  }
  function kpi(k, v, cls) { return '<div class="kpi ' + (cls || '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

  /* ---------------- 차량 목록 ---------------- */
  function fleetFilterFn(r) {
    var f = S.fleetFilter, v = r.v;
    if (f === 'running') return (v.status || '운행중') === '운행중';
    if (f === 'idle') return v.status === '공차';
    if (f === 'repair') return v.status === '수리중';
    if (f === 'recover') return v.status === '연체회수';
    if (f === 'overdue') return r.H > 0;
    if (f === 'unpaid') return r.I > 0;
    if (f === 'noins') return r.insMissing;
    return true;
  }

  function viewFleet() {
    var filters = [
      { id: 'all', t: '전체', n: S.calc.rows.length },
      { id: 'running', t: '운행중', n: S.calc.rows.filter(function (r) { return (r.v.status || '운행중') === '운행중'; }).length },
      { id: 'idle', t: '공차', n: S.calc.rows.filter(function (r) { return r.v.status === '공차'; }).length },
      { id: 'repair', t: '수리중', n: S.calc.rows.filter(function (r) { return r.v.status === '수리중'; }).length },
      { id: 'recover', t: '연체회수', n: S.calc.rows.filter(function (r) { return r.v.status === '연체회수'; }).length },
      { id: 'overdue', t: '연체', n: S.calc.sum.overdue, cls: 'red' },
      { id: 'unpaid', t: '미수금 있음', n: S.calc.rows.filter(function (r) { return r.I > 0; }).length, cls: 'red' },
      { id: 'noins', t: '보험 미입력', n: S.calc.sum.insuranceMissing.length, cls: 'orange' }
    ].map(function (f) {
      return '<button class="chip ' + (f.cls || '') + ' ' + (S.fleetFilter === f.id ? 'on' : '') + '" data-act="fleet-filter" data-id="' + f.id + '">' + f.t + ' <b>' + f.n + '</b></button>';
    }).join('');

    return '<section class="panel tight"><div class="row between"><h2>🏍️ 차량·계약·보험 <span class="sub" style="font-weight:600" id="fleetCount">' + fleetRows().length + '대</span></h2>' +
      '<button class="btn gold sm" data-act="add-vehicle">➕ 차량 추가</button></div>' +
      '<div class="row mt8"><input class="input grow" id="fleetSearch" data-act="fleet-search" placeholder="🔍 차량번호 · 고객명 · 연락처 검색" value="' + esc(S.fleetQuery) + '" autocomplete="off" style="max-width:420px"></div>' +
      '<div class="chips mt8">' + filters + '</div></section>' +
      '<div class="fleet" id="fleetList">' + fleetListHTML() + '</div>';
  }

  function fleetRows() {
    var q = S.fleetQuery.trim().replace(/\s+/g, '').toLowerCase();
    return S.calc.rows.filter(function (r) {
      if (!fleetFilterFn(r)) return false;
      if (!q) return true;
      var v = r.v;
      return ((v.vehicleNo || '') + (v.customer || '') + (v.phone || '') + (v.vin || '') + (v.emergency || '')).replace(/\s+/g, '').toLowerCase().indexOf(q) >= 0;
    });
  }

  function fleetListHTML() {
    var rows = fleetRows();
    var cards = rows.map(function (r) {
      var v = r.v, ins = v.insurance || {};
      var st = v.status || '운행중';
      var stCls = st === '운행중' ? 'ok' : (st === '공차' ? 'info' : (st === '수리중' ? 'warn' : 'danger'));
      var overCls = r.H > 0 ? 'danger' : (/정상/.test(r.G) ? 'ok' : 'warn');
      return '<div class="vcard ' + (r.dueNow || r.insSoon ? 'hit' : '') + '" data-act="open-vehicle" data-id="' + v.id + '">' +
        '<div class="vcard-head"><div><div class="plate">' + esc(v.vehicleNo) + '</div><div class="cust">' + esc(v.customer || '고객 미입력') + (v.phone ? ' · ' + esc(v.phone) : '') + '</div></div>' +
        '<div class="row" style="gap:4px"><span class="badge ' + stCls + '">' + esc(st) + '</span><span class="badge">' + esc(v.planType || '-') + '</span><span class="badge ' + overCls + '">' + esc(r.G) + '</span></div></div>' +
        '<div class="vgrid"><span class="lbl">일요금 <b>' + won(r.v.dailyRate) + '</b></span><span class="lbl">월요금 <b>' + won(r.S) + '</b></span>' +
        '<span class="lbl">연체일수 <b>' + (r.H > 0 ? '<span style="color:var(--red)">D+' + r.H + '</span>' : '0') + '</b></span><span class="lbl">미수금 <b>' + wonW(r.I) + '</b></span>' +
        '<span class="lbl">커버리지 <b>' + dv(r.O) + '</b></span><span class="lbl">계약금 <b>' + esc(r.J) + '</b></span>' +
        '<span class="lbl">보험만기 <b>' + (ins.expireDate ? (esc(ins.expireDate) + (r.insDday !== null ? ' (D' + (r.insDday >= 0 ? '-' : '+') + Math.abs(r.insDday) + ')' : '')) : '<span style="color:var(--red)">미입력</span>') + '</b></span>' +
        '<span class="lbl">' + (v.planType === '리스' ? '약정종료' : '다음갱신') + ' <b>' + dv(v.planType === '리스' ? r.Q : r.nextRenew) + '</b></span></div>' +
        '</div>';
    }).join('');
    return cards || '<div class="sub">조건에 맞는 차량이 없습니다.</div>';
  }

  function refreshFleetList() {
    var el = $('fleetList'); if (!el) return;
    el.innerHTML = fleetListHTML();
    var c = $('fleetCount'); if (c) c.textContent = fleetRows().length + '대';
  }

  /* ---------------- 차량 상세 ---------------- */
  function viewDetail(id) {
    var r = S.calc.byId[id];
    if (!r) { S.detailId = null; return viewFleet(); }
    var v = r.v, ins = v.insurance || {};
    var st = v.status || '운행중';
    var ledgerRows = r.rows.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var expenses = (S.data.expenses || []).filter(function (x) { return x.vehicleId === v.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var fines = (S.data.fines || []).filter(function (x) { return x.vehicleId === v.id; }).sort(function (a, b) { return (a.violationAt || '') < (b.violationAt || '') ? 1 : -1; });
    var photos = v.photos || [];

    var contracts = (v.contracts || []).map(function (c) {
      return '<tr><td>' + esc(c.customer) + '</td><td>' + esc(c.phone || '') + '</td><td>' + dv(c.start) + ' ~ ' + (c.end ? dv(c.end) : '<span class="badge ok">현재</span>') + '</td></tr>';
    }).join('');

    var html = '<section class="panel tight"><div class="row between">' +
      '<div class="row"><button class="btn sm" data-act="fleet-back">← 목록</button><div><b style="font-size:20px">' + esc(v.vehicleNo) + '</b> <span class="sub">' + esc(v.customer || '고객 미입력') + '</span></div>' +
      '<span class="badge ' + (st === '운행중' ? 'ok' : (st === '공차' ? 'info' : (st === '수리중' ? 'warn' : 'danger'))) + '">' + esc(st) + '</span><span class="badge">' + esc(v.planType || '-') + '</span></div>' +
      '<div class="row"><button class="btn sm gold" data-act="sms" data-id="' + v.id + '" data-tpl="due">💬 문자</button>' +
      '<a class="btn sm" href="contract.html?vid=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener">🖨 계약서 A4</a>' +
      '<button class="btn sm" data-act="edit-vehicle" data-id="' + v.id + '">✏️ 수정</button></div></div></section>';

    html += '<section class="panel"><h2>💳 계산 요약 <span class="sub">(자동 계산)</span></h2><div class="kpis">' +
      kpi('연체 상태', esc(r.G), r.H > 0 ? 'red' : 'green') +
      kpi('연체일수', (r.H > 0 ? 'D+' + r.H : '0') + '<small>일</small>', r.H > 0 ? 'red' : '') +
      kpi('미수금액', won(r.I) + '<small>원</small>', r.I > 0 ? 'red' : '') +
      kpi('계약금 완납', esc(r.J) + '<small> ' + won(r.L) + '/' + won(r.K) + '</small>', /완납/.test(r.J) ? 'green' : 'gold') +
      kpi('커버리지 종료', dv(r.O), '') +
      kpi('선납적용 만료', dv(r.P), '') +
      kpi('약정 종료', dv(r.Q), '') +
      kpi('다음 갱신(월)', dv(r.nextRenew), '') +
      kpi('일요금 / 주(7일)', won(r.v.dailyRate) + '<small> / ' + won(r.R) + '</small>', '') +
      kpi('월요금(30일)', won(r.S) + '<small>원</small>', '') +
      kpi('렌탈·리스 입금', won(r.M) + '<small>원</small>', '') +
      kpi('마지막 입금', dv(r.N), '') +
      '</div></section>';

    html += '<section class="panel"><h2>🧾 고객·차량 정보</h2><div class="kv">' +
      kv('연락처', v.phone) + kv('운전면허번호', v.licenseNo) + kv('비상연락처', v.emergency) + kv('생년월일', v.birth) + kv('주소지', v.address) +
      kv('차종/배기량', ((v.model || '') + (v.cc ? ' (' + v.cc + 'cc)' : '')).trim()) + kv('차대번호(VIN)', v.vin) +
      (v.startDate ? kv('계약시작일', dv(v.startDate)) : '<span class="k">계약시작일</span><span style="color:var(--red);font-weight:800">시작일 미입력</span>') + kv('입금예외', v.payExempt || '-') + kv('메모', v.memo) +
      '</div></section>';

    html += '<section class="panel"><h2>🛡️ 보험 가입 내역 ' + (r.insMissing ? '<span class="badge danger">만기일 미입력</span>' : (r.insSoon ? '<span class="badge danger">보험만기 ' + (r.insDday >= 0 ? 'D-' + r.insDday : 'D+' + (-r.insDday)) + '</span>' : '<span class="badge ok">만기 ' + dv(ins.expireDate) + '</span>')) + '</h2><div class="kv">' +
      kv('보험사', ins.company) + kv('보험유형', ins.type) + kv('연령한정', ins.ageLimit ? ('만 ' + ins.ageLimit + '세 이상') : '') +
      kv('대인 한도', ins.daeIn) + kv('대물 한도', ins.daeMul ? wonW(ins.daeMul) : '') + (ins.expireDate ? kv('보험 만기일', dv(ins.expireDate)) : '<span class="k">보험 만기일</span><span style="color:var(--red);font-weight:800">미입력</span>') + kv('보험 메모', ins.memo) +
      '</div><div class="row mt8"><button class="btn sm" data-act="edit-vehicle" data-id="' + v.id + '">보험·계약 수정</button></div></section>';

    html += '<section class="panel"><h2>📑 계약 이력</h2><div class="table-wrap"><table class="t"><thead><tr><th>임차인</th><th>연락처</th><th>계약기간</th></tr></thead><tbody>' +
      (contracts || '<tr><td colspan="3" class="sub">계약 이력이 없습니다.</td></tr>') + '</tbody></table></div></section>';

    html += '<section class="panel"><h2>💰 입금 내역 <span class="sub">총 ' + ledgerRows.length + '건 · ' + won(r.M + r.L) + '원</span></h2>' +
      '<div class="table-wrap"><table class="t"><thead><tr><th>날짜</th><th>구분</th><th class="num">금액</th><th>비고</th></tr></thead><tbody>' +
      (ledgerRows.map(function (l) { return '<tr><td>' + dv(l.date) + '</td><td>' + esc(l.kind) + '</td><td class="num">' + won(l.amount) + '</td><td>' + esc(l.memo || '') + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="sub">입금 내역이 없습니다.</td></tr>') +
      '</tbody></table></div></section>';

    // 사진함
    html += '<section class="panel"><h2>📷 서류·면허·인수/반납 사진함 <span class="sub">' + photos.length + '장</span></h2>' +
      '<div class="row"><select class="input" id="photoCat" style="max-width:170px"><option value="서류">서류</option><option value="면허증">면허증</option><option value="인수사진">인수사진</option><option value="반납사진">반납사진</option><option value="기타">기타</option></select>' +
      '<label class="btn gold sm" style="cursor:pointer">📤 사진 추가<input type="file" id="photoInput" data-act="photo-upload" data-id="' + v.id + '" accept="image/*" multiple style="display:none"></label>' +
      '<span class="hint" id="photoStatus"></span></div>' +
      '<div class="photogrid mt12">' + photos.map(function (p) {
        return '<div class="photo-item"><img class="thumb" data-photo="' + esc(p.fileId) + '" data-act="view-photo" data-id="' + esc(p.fileId) + '" alt="' + esc(p.cat) + '">' +
          '<button data-act="del-photo" data-id="' + v.id + '|' + esc(p.id) + '" title="삭제">×</button>' +
          '<div class="hint" style="text-align:center;max-width:96px">' + esc(p.cat) + '</div></div>';
      }).join('') + (photos.length ? '' : '<div class="sub">아직 등록된 사진이 없습니다.</div>') + '</div></section>';

    // 정비·수리
    html += '<section class="panel"><h2>🔧 정비·수리 이력 <span class="sub">' + expenses.length + '건 · ' + won(expenses.reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0)) + '원</span></h2>' +
      '<form id="fExpense" class="row" autocomplete="off">' +
      '<div class="field"><label>날짜</label><input class="input" type="date" name="date" value="' + esc(S.today) + '" required></div>' +
      '<div class="field"><label>구분</label><select class="input" name="type"><option>정비</option><option>수리</option><option>소모품</option><option>타이어</option><option>기타</option></select></div>' +
      '<div class="field grow"><label>내용</label><input class="input" name="description" placeholder="예: 엔진오일 교환" required></div>' +
      '<div class="field"><label>금액(원)</label><input class="input" type="number" name="amount" min="0" step="100" placeholder="0"></div>' +
      '<div class="field"><label>메모</label><input class="input" name="memo"></div>' +
      '<button class="btn gold" type="submit">➕ 추가</button><input type="hidden" name="vehicleId" value="' + v.id + '"></form>' +
      '<div class="table-wrap mt12"><table class="t"><thead><tr><th>날짜</th><th>구분</th><th>내용</th><th class="num">금액</th><th>메모</th><th></th></tr></thead><tbody>' +
      (expenses.map(function (x) {
        return '<tr><td>' + dv(x.date) + '</td><td>' + esc(x.type) + '</td><td>' + esc(x.description) + '</td><td class="num">' + won(x.amount) + '</td><td>' + esc(x.memo || '') + '</td><td><button class="btn sm red" data-act="del-expense" data-id="' + x.id + '">삭제</button></td></tr>';
      }).join('') || '<tr><td colspan="6" class="sub">정비·수리 이력이 없습니다.</td></tr>') + '</tbody></table></div></section>';

    // 과태료
    html += '<section class="panel"><h2>🚨 과태료·범칙금 <span class="sub">' + fines.length + '건 · 미처리 ' + won(fines.filter(function (f) { return f.status !== '납부완료'; }).reduce(function (a, f) { return a + (Number(f.amount) || 0); }, 0)) + '원</span></h2>' +
      '<div class="table-wrap"><table class="t"><thead><tr><th>위반일시</th><th>위반내용</th><th class="num">금액</th><th>처리</th><th></th></tr></thead><tbody>' +
      (fines.map(function (f) {
        return '<tr><td>' + esc(f.violationAt || '-') + '</td><td>' + esc(f.description || '') + '</td><td class="num">' + won(f.amount) + '</td><td>' + fineStatusBadge(f) + '</td>' +
          '<td><button class="btn sm red" data-act="del-fine" data-id="' + f.id + '">삭제</button></td></tr>';
      }).join('') || '<tr><td colspan="5" class="sub">등록된 과태료가 없습니다. [과태료] 탭에서 고지서 사진으로 1클릭 등록하세요.</td></tr>') + '</tbody></table></div></section>';

    // 반납 정산 계산기
    html += settleCalcHTML(v.id, 'detail');

    return html;
  }

  function kv(k, val) { return '<span class="k">' + k + '</span><span>' + (val || val === 0 ? esc(val) : '<span class="sub">-</span>') + '</span>'; }
  function fineStatusBadge(f) {
    if (f.status === '납부완료') return '<span class="badge ok">납부완료</span>';
    if (f.deductDeposit) return '<span class="badge orange">보증금 차감</span>';
    return '<span class="badge danger">미납</span>';
  }

  /* ---------------- 반납 정산 계산기 ---------------- */
  function settleCalcHTML(vid, where) {
    var r = S.calc.byId[vid];
    var opt = '<option value="">차량 선택…</option>' + S.calc.rows.map(function (x) {
      return '<option value="' + x.v.id + '" ' + (x.v.id === vid ? 'selected' : '') + '>' + esc(x.v.vehicleNo + ' · ' + (x.v.customer || '')) + '</option>';
    }).join('');
    var p = where;
    var pre = vid ? prefillsSettle(vid) : { dep: 0, unpaid: 0, repair: 0, fine: 0 };
    var dep = pre.dep, unpaid = pre.unpaid;
    return '<section class="panel" id="settle_' + p + '"><h2>🧮 반납 시 보증금 정산 계산기</h2>' +
      '<div class="row"><div class="field grow"><label>차량</label><select class="input" id="settleVeh_' + p + '" data-act="settle-select" data-id="' + p + '">' + opt + '</select></div></div>' +
      '<div class="form-grid mt8">' +
      '<div class="field"><label>보증금(계약금 입금액)</label><input class="input" type="number" id="settleDep_' + p + '" value="' + dep + '" step="100"></div>' +
      '<div class="field"><label>미수금액</label><input class="input" type="number" id="settleUnpaid_' + p + '" value="' + unpaid + '" step="100"></div>' +
      '<div class="field"><label>수리비 (미정산 정비이력 합계)</label><input class="input" type="number" id="settleRepair_' + p + '" value="' + pre.repair + '" step="100"></div>' +
      '<div class="field"><label>과태료 (미처리 합계)</label><input class="input" type="number" id="settleFine_' + p + '" value="' + pre.fine + '" step="100"></div>' +
      '<div class="field"><label>기타 차감</label><input class="input" type="number" id="settleEtc_' + p + '" value="0" step="100"></div>' +
      '</div>' +
      '<div class="row mt12"><button class="btn gold" type="button" data-act="settle-run" data-id="' + p + '">계산하기</button>' +
      '<button class="btn" type="button" data-act="settle-save" data-id="' + p + '">정산 기록 저장</button>' +
      '<span class="hint">정산식: 보증금 − (미수금 + 수리비 + 과태료 + 기타)</span></div>' +
      '<div id="settleOut_' + p + '" class="mt12"></div></section>';
  }

  function prefillsSettle(vid) {
    var r = S.calc.byId[vid]; if (!r) return { dep: 0, unpaid: 0, repair: 0, fine: 0 };
    var repair = (S.data.expenses || []).filter(function (x) { return x.vehicleId === vid && !x.settled; }).reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0);
    var fine = (S.data.fines || []).filter(function (f) { return f.vehicleId === vid && f.status !== '납부완료'; }).reduce(function (a, f) { return a + (Number(f.amount) || 0); }, 0);
    return { dep: r.L, unpaid: r.I, repair: repair, fine: fine };
  }

  function settleRun(p) {
    var vid = $('settleVeh_' + p).value;
    var dep = +$('settleDep_' + p).value || 0, unpaid = +$('settleUnpaid_' + p).value || 0, repair = +$('settleRepair_' + p).value || 0, fine = +$('settleFine_' + p).value || 0, etc = +$('settleEtc_' + p).value || 0;
    var deduct = unpaid + repair + fine + etc;
    var result = dep - deduct;
    var r = vid ? S.calc.byId[vid] : null;
    var out = '<div class="kpis">' + kpi('보증금', wonW(dep), 'gold') + kpi('공제 합계', wonW(deduct), 'red') + kpi(result >= 0 ? '환급(돌려줄 금액)' : '추가 청구(부족)', wonW(Math.abs(result)), result >= 0 ? 'green' : 'red') + '</div>';
    if (r) {
      out += '<div class="hint mt8">' + esc(r.v.vehicleNo + ' · ' + r.v.customer) + ' · 공제 내역: 미수 ' + won(unpaid) + ' + 수리비 ' + won(repair) + ' + 과태료 ' + won(fine) + ' + 기타 ' + won(etc) + '</div>';
      out += '<div class="hint mt8" id="settleVid_' + p + '">' + esc(JSON.stringify({ vid: vid, dep: dep, unpaid: unpaid, repair: repair, fine: fine, etc: etc, deduct: deduct, result: result })) + '|' + esc(r.v.vehicleNo) + '|' + esc(r.v.customer || '') + '</div>';
    }
    $('settleOut_' + p).innerHTML = out;
  }

  function settleSave(p) {
    var hid = $('settleVid_' + p); if (!hid) { toast('먼저 [계산하기]를 눌러 주세요'); return; }
    var parts = hid.textContent.split('|');
    var x = JSON.parse(parts[0]);
    if (!x.vid) { toast('차량을 선택해 주세요'); return; }
    var st = {
      id: uid('st'), at: DT.nowISO(), vehicleId: x.vid, vehicleNo: parts[1] || '', customer: parts[2] || '',
      deposit: x.dep, unpaid: x.unpaid, repair: x.repair, fine: x.fine, etc: x.etc, deduct: x.deduct, result: x.result, by: S.name
    };
    commit({ type: 'settlement.add', settlement: st, log: { action: '반납 정산', target: st.vehicleNo + ' ' + st.customer, detail: '보증금 ' + won(st.deposit) + ' − 공제 ' + won(st.deduct) + ' = ' + won(st.result) + '원 ' + (st.result >= 0 ? '환급' : '추가청구') } });
    toast('정산 기록을 저장했습니다');
  }

  /* ---------------- 입금·원장 ---------------- */
  function viewLedger() {
    var o = S.depOCR;
    var html = '<section class="panel"><h2>📷 원클릭 입금 OCR 정리 <span class="sub">은행앱 캡처 · 카톡 입금알림</span></h2>' +
      '<div class="row"><label class="btn gold" style="cursor:pointer">🖼️ 이미지 선택 / 촬영<input type="file" id="depFile" data-act="dep-ocr" accept="image/*" style="display:none"></label>' +
      '<span class="hint">' + (o.busy ? '인식 중… ' + Math.round((o.progress || 0) * 100) + '%' : '한 장에 여러 건이 있어도 한 번에 정리됩니다. 중복 입금은 자동으로 체크 해제됩니다.') + '</span></div>' +
      (o.busy ? '<div class="progress"><i style="width:' + Math.round((o.progress || 0) * 100) + '%"></i></div>' : '') +
      '<div class="row mt12"><textarea class="input grow" id="depText" placeholder="또는 카톡·은행 입금 알림 문구를 그대로 붙여넣으세요 (예: 국민은행 12/21 14:23 김민석님 175,000원 입금)">' + esc(o.text) + '</textarea></div>' +
      '<div class="row mt8"><button class="btn" data-act="dep-parse-text">✍️ 붙여넣은 문구 분석</button><button class="btn ghost sm" data-act="dep-clear">지우기</button></div>' +
      (o.error ? '<div class="mt8" style="color:var(--red);font-weight:800">' + esc(o.error) + '</div>' : '') +
      (o.raw ? '<details class="mt12"><summary class="hint">OCR 원문 보기</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '') +
      (o.txs && o.txs.length ? ocrDepTableHTML() : '') +
      '</section>' +
      '<section class="panel"><div class="row between"><h2>💰 입금 원장 <span class="sub" id="ledgerSum">' + ledgerSumText() + '</span></h2>' +
      '<button class="btn sm gold" data-act="toggle-manual-ledger">➕ 수동 입금 추가</button></div>' +
      '<div id="manualLedger" style="display:none">' + manualLedgerFormHTML() + '</div>' +
      '<div class="row mt8"><input class="input grow" id="ledgerSearch" data-act="ledger-search" placeholder="🔍 입금자 · 차량 · 구분 · 메모 검색" value="' + esc(S.ledgerQuery) + '" style="max-width:360px" autocomplete="off">' +
      '<select class="input" id="ledgerMonth" data-act="ledger-month" style="max-width:180px">' + ledgerMonthOptions() + '</select></div>' +
      '<div id="ledgerTable">' + ledgerTableHTML() + '</div></section>';
    return html;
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
    return rows.length + '건 · ' + won(rows.reduce(function (a, l) { return a + (Number(l.amount) || 0); }, 0)) + '원';
  }
  function ledgerMonthOptions() {
    var months = {};
    (S.data.ledger || []).forEach(function (l) { if (l.date) months[l.date.slice(0, 7)] = true; });
    return '<option value="">전체 기간</option>' + Object.keys(months).sort().reverse().map(function (m) { return '<option value="' + m + '" ' + (S.ledgerMonth === m ? 'selected' : '') + '>' + m + '</option>'; }).join('');
  }
  function ledgerTableHTML() {
    var rows = ledgerRowsFiltered();
    return '<div class="table-wrap mt12"><table class="t"><thead><tr><th class="num">No</th><th>입금일</th><th>입금자명</th><th>차량번호</th><th>구분</th><th class="num">금액</th><th>비고</th><th>출처</th><th></th></tr></thead><tbody>' +
      (rows.map(function (l) {
        return '<tr><td class="num">' + esc(l.no) + '</td><td>' + dv(l.date) + '</td><td>' + esc(l.payer) + '</td><td>' + esc(l.vehicleNo || '') + '</td><td>' + esc(l.kind || '') + '</td>' +
          '<td class="num">' + won(l.amount) + '</td><td>' + esc(l.memo || '') + '</td><td class="sub">' + esc(l.source || '') + '</td>' +
          '<td><button class="btn sm red" data-act="del-ledger" data-id="' + l.id + '">삭제</button></td></tr>';
      }).join('') || '<tr><td colspan="9" class="sub">해당하는 입금 내역이 없습니다.</td></tr>') + '</tbody></table></div>';
  }
  function refreshLedgerTable() {
    var el = $('ledgerTable'); if (el) el.innerHTML = ledgerTableHTML();
    var s = $('ledgerSum'); if (s) s.textContent = ledgerSumText();
  }

  function manualLedgerFormHTML() {
    var vopt = '<option value="">(미매칭)</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '">' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    return '<form id="fManualLedger" class="row mt8" autocomplete="off">' +
      '<div class="field"><label>입금일</label><input class="input" type="date" name="date" value="' + esc(S.today) + '" required></div>' +
      '<div class="field grow"><label>차량/고객</label><select class="input" name="vehicleId" id="mlVehicle" data-act="ml-vehicle">' + vopt + '</select></div>' +
      '<div class="field"><label>입금자명</label><input class="input" name="payer" id="mlPayer" placeholder="고객명" required></div>' +
      '<div class="field"><label>구분</label><select class="input" name="kind"><option>렌탈료</option><option>리스</option><option>계약금</option><option>선납</option><option>선납분할</option></select></div>' +
      '<div class="field"><label>금액(원)</label><input class="input" type="number" name="amount" min="0" step="100" required></div>' +
      '<div class="field"><label>메모</label><input class="input" name="memo"></div>' +
      '<button class="btn gold" type="submit">반영</button></form>';
  }

  function ocrDepTableHTML() {
    var o = S.depOCR;
    var vopt = '<option value="">차량 미매칭</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '">' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    var kinds = ['렌탈료', '리스', '계약금', '선납', '선납분할', '기타'];
    var rows = o.txs.map(function (t, i) {
      return '<tr class="' + (t.include ? '' : 'dim') + '">' +
        '<td><input type="checkbox" style="width:22px;height:22px;accent-color:var(--gold)" data-act="dep-toggle" data-id="' + i + '" ' + (t.include ? 'checked' : '') + '></td>' +
        '<td><input class="input" style="min-height:38px;min-width:130px" type="date" data-act="dep-field" data-id="' + i + '" data-f="date" value="' + esc(t.date) + '"></td>' +
        '<td><input class="input" style="min-height:38px;width:92px" data-act="dep-field" data-id="' + i + '" data-f="name" value="' + esc(t.name) + '"></td>' +
        '<td><select class="input" style="min-height:38px;max-width:190px" data-act="dep-field" data-id="' + i + '" data-f="vehicleId">' + vopt + '</select></td>' +
        '<td><select class="input" style="min-height:38px;width:110px" data-act="dep-field" data-id="' + i + '" data-f="kind">' + kinds.map(function (k) { return '<option ' + (k === t.kind ? 'selected' : '') + '>' + k + '</option>'; }).join('') + '</select></td>' +
        '<td><input class="input" style="min-height:38px;width:120px;text-align:right" type="number" step="100" data-act="dep-field" data-id="' + i + '" data-f="amount" value="' + esc(t.amount) + '"></td>' +
        '<td>' + (t.dup ? '<span class="badge danger">중복 의심</span>' : '<span class="badge ok">신규</span>') + '<div class="hint" style="max-width:220px;white-space:normal">' + esc((t.raw || '').slice(0, 60)) + '</div></td>' +
        '<td><button class="btn sm red" data-act="dep-del" data-id="' + i + '">×</button></td></tr>';
    }).join('');
    var n = o.txs.filter(function (t) { return t.include; }).length;
    return '<div class="mt12"><div class="row between mb8"><b>추출 결과 ' + o.txs.length + '건</b><button class="btn gold" data-act="dep-apply"' + (n ? '' : ' disabled') + '>✅ 선택 ' + n + '건 일괄 반영</button></div>' +
      '<div class="table-wrap"><table class="t" style="min-width:980px"><thead><tr><th>반영</th><th>입금일</th><th>입금자명</th><th>차량 매칭</th><th>구분</th><th class="num">금액</th><th>체크</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  function setDepVehicleSelects() {
    var tbl = document.querySelector('[data-act="dep-table"]');
    document.querySelectorAll('select[data-act="dep-field"][data-f="vehicleId"]').forEach(function (sel) {
      var i = +sel.getAttribute('data-id');
      var t = S.depOCR.txs[i]; if (!t) return;
      sel.value = t.vehicleId || '';
    });
  }

  /* ---------------- 과태료 ---------------- */
  function viewFines() {
    var o = S.fineOCR;
    var fines = (S.data.fines || []).slice().sort(function (a, b) { return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1; });
    var vopt = '<option value="">차량 미매칭</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '">' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    var html = '<section class="panel"><h2>🚨 과태료·범칙금 고지서 사진 인식 <span class="sub">한 장 올리면 임차인 자동 매칭</span></h2>' +
      '<div class="row"><label class="btn gold" style="cursor:pointer">🖼️ 고지서 이미지 선택 / 촬영<input type="file" id="fineFile" data-act="fine-ocr" accept="image/*" style="display:none"></label>' +
      '<span class="hint">' + (o.busy ? '인식 중… ' + Math.round((o.progress || 0) * 100) + '%' : '차량번호 · 위반일시 · 금액 · 위반내용을 자동 추출하고, 그 시각에 그 차량을 운행하던 임차인을 찾아줍니다.') + '</span></div>' +
      (o.busy ? '<div class="progress"><i style="width:' + Math.round((o.progress || 0) * 100) + '%"></i></div>' : '') +
      (o.error ? '<div class="mt8" style="color:var(--red);font-weight:800">' + esc(o.error) + '</div>' : '') +
      (o.raw ? '<details class="mt12" open><summary class="hint">OCR 원문 보기</summary><div class="ocr-text mt8">' + esc(o.raw) + '</div></details>' : '');

    if (o.parsed) {
      var p = o.parsed;
      html += '<form id="fFineConfirm" class="mt12" autocomplete="off">' +
        '<div class="form-grid">' +
        '<div class="field"><label>차량</label><select class="input" name="vehicleId" id="fineVehicle">' + vopt + '</select></div>' +
        '<div class="field"><label>위반일시</label><input class="input" name="violationAt" id="fineWhen" placeholder="2026-12-15 14:30" value="' + esc(p.violationAt || '') + '"></div>' +
        '<div class="field"><label>금액(원)</label><input class="input" type="number" name="amount" step="100" value="' + esc(p.amount || '') + '"></div>' +
        '<div class="field grow"><label>위반내용</label><input class="input" name="description" value="' + esc(p.description || '') + '"></div>' +
        '</div>' +
        '<div class="mt8" id="fineMatch"><b>매칭 임차인:</b> ' + (p.matchedName ? '<span style="color:var(--gold)">' + esc(p.matchedName) + ' ' + esc(p.matchedPhone || '') + '</span>' : '<span style="color:var(--red)">' + esc(p.matchNote || '미매칭') + '</span>') + '</div>' +
        '<div class="row mt12"><label class="checkrow"><input type="checkbox" name="deductDeposit" checked> 보증금/미수금 차감 등록</label>' +
        '<button class="btn gold" type="submit">✅ 과태료 등록</button>' +
        '<button class="btn" type="button" data-act="fine-sms">💬 안내 문자 생성</button>' +
        '<button class="btn ghost sm" type="button" data-act="fine-discard">취소</button></div></form>';
    }
    html += '</section>';

    html += '<section class="panel"><div class="row between"><h2>📋 과태료 대장 <span class="sub">' + fines.length + '건</span></h2></div>' +
      '<div class="table-wrap mt8"><table class="t"><thead><tr><th>등록일</th><th>차량</th><th>위반일시</th><th>내용</th><th class="num">금액</th><th>매칭 임차인</th><th>처리</th><th></th></tr></thead><tbody>' +
      (fines.map(function (f) {
        return '<tr><td>' + dv((f.createdAt || '').slice(0, 10)) + '</td><td>' + esc(f.vehicleNo || '') + '</td><td>' + esc(f.violationAt || '') + '</td><td>' + esc(f.description || '') + '</td>' +
          '<td class="num">' + won(f.amount) + '</td><td>' + esc(f.matchedName || '-') + '</td><td>' + fineStatusBadge(f) + '</td>' +
          '<td><button class="btn sm" data-act="fine-toggle" data-id="' + f.id + '">' + (f.status === '납부완료' ? '납부취소' : '납부완료') + '</button> ' +
          '<button class="btn sm gold" data-act="fine-sms-row" data-id="' + f.id + '">💬</button> ' +
          '<button class="btn sm red" data-act="del-fine" data-id="' + f.id + '">삭제</button></td></tr>';
      }).join('') || '<tr><td colspan="8" class="sub">등록된 과태료가 없습니다.</td></tr>') + '</tbody></table></div></section>';
    return html;
  }

  /* ---------------- 도구(정산·계약서·설정·백업) ---------------- */
  function viewTools() {
    var s = S.data.settings || {};
    var sms = s.sms || {};
    var vopt = '<option value="">계약서 차량 선택…</option>' + S.calc.rows.map(function (r) { return '<option value="' + r.v.id + '">' + esc(r.v.vehicleNo + ' · ' + (r.v.customer || '')) + '</option>'; }).join('');
    var html = settleCalcHTML('', 'tools');
    html += '<section class="panel"><h2>🖨️ A4 임대차 계약서 인쇄</h2>' +
      '<div class="row"><select class="input" id="contractVeh" style="max-width:320px">' + vopt + '</select>' +
      '<button class="btn gold" data-act="contract-open">계약서 채워서 열기 (A4 1장)</button>' +
      '<a class="btn" href="contract.html?blank=1" target="_blank" rel="noopener">빈 계약서 열기</a></div>' +
      '<div class="hint mt8">차량을 고르면 고객·차량·보험·요금이 자동으로 채워집니다. 열린 페이지에서 [🖨 A4 인쇄]를 누르면 A4 1장에 딱 맞게 인쇄됩니다.</div></section>';
    html += '<section class="panel"><h2>⚙️ 운영 설정</h2><form id="fSettings" autocomplete="off">' +
      '<div class="form-grid">' +
      '<div class="field"><label>월 요금 기준일수</label><input class="input" type="number" name="monthDays" value="' + esc(s.monthDays || 30) + '"></div>' +
      '<div class="field"><label>선납(계약금) 기본주수</label><input class="input" type="number" name="depositWeeks" value="' + esc(s.depositWeeks || 2) + '"></div>' +
      '<div class="field"><label>리스 표준일수</label><input class="input" type="number" name="leaseDays" value="' + esc(s.leaseDays || 360) + '"></div>' +
      '<div class="field"><label>계약만기 경고 D-일</label><input class="input" type="number" name="dueWarnDays" value="' + esc(s.dueWarnDays || 30) + '"></div>' +
      '<div class="field"><label>렌탈 월갱신 경고 D-일</label><input class="input" type="number" name="rentalRenewWarnDays" value="' + esc(s.rentalRenewWarnDays || 7) + '"></div>' +
      '<div class="field"><label>보험만기 경고 D-일</label><input class="input" type="number" name="insuranceWarnDays" value="' + esc(s.insuranceWarnDays || 7) + '"></div>' +
      '<div class="field"><label>회사명(문자 서명)</label><input class="input" name="companyName" value="' + esc(s.companyName || '') + '"></div>' +
      '<div class="field"><label>대표전화</label><input class="input" name="companyPhone" value="' + esc(s.companyPhone || '') + '"></div>' +
      '<div class="field grow"><label>주소</label><input class="input" name="companyAddress" value="' + esc(s.companyAddress || '') + '"></div>' +
      '</div><h3>문자 API (선택 · 지금은 0원 폰 문자앱 연동)</h3><div class="form-grid">' +
      '<div class="field"><label>발송 서비스</label><select class="input" name="smsProvider"><option value="" ' + (!sms.provider ? 'selected' : '') + '>미설정 (폰 문자앱 sms: 사용)</option><option value="solapi" ' + (sms.provider === 'solapi' ? 'selected' : '') + '>솔라피(SOLAPI)</option><option value="aligo" ' + (sms.provider === 'aligo' ? 'selected' : '') + '>알리고(ALIGO)</option></select></div>' +
      '<div class="field"><label>API Key</label><input class="input" name="smsApiKey" value="' + esc(sms.apiKey || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>API Secret / 알리고 key</label><input class="input" name="smsApiSecret" value="' + esc(sms.apiSecret || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>알리고 아이디 (알리고만)</label><input class="input" name="smsUserId" value="' + esc(sms.userId || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label>발신번호</label><input class="input" name="smsSender" value="' + esc(sms.sender || '') + '" placeholder="16885478"></div>' +
      '</div><div class="hint mt8">키를 넣고 저장하면 문자 모달의 [⚡ 웹 즉시 발송] 버튼이 동작합니다(솔라피 HMAC / 알리고 API — 알리고는 API Key 칸에 발급 key, 아이디 칸에 알리고 아이디). 키가 없어도 폰 문자앱(sms:) 열기·문구 복사는 항상 무료로 동작합니다.</div>' +
      '<div class="row mt12"><button class="btn gold" type="submit">💾 설정 저장</button></div></form></section>';
    html += '<section class="panel"><h2>💾 전체 백업 / 내보내기</h2><div class="row">' +
      '<button class="btn" data-act="export-json">전체 백업 (JSON)</button>' +
      '<button class="btn" data-act="export-csv" data-id="vehicles">차량 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="ledger">입금내역 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="fines">과태료 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="expenses">정비이력 CSV</button>' +
      '<button class="btn" data-act="export-csv" data-id="logs">작업로그 CSV</button></div>' +
      '<div class="hint mt8">DB 버전 v' + S.version + ' · 동기화 ' + (S.lastSync ? S.lastSync.toLocaleTimeString('ko-KR') : '-') + ' · 원본 엑셀 이관: ' + esc((S.data.meta && S.data.meta.excelImportedAt) || '-') + ' (' + esc((S.data.meta && S.data.meta.excelVehicles) || 0) + '대 · 입금 ' + esc((S.data.meta && S.data.meta.excelLedger) || 0) + '건)</div></section>';
    return html;
  }

  /* ---------------- 관리자 ---------------- */
  function viewAdmin() {
    var members = S.data.members || [];
    var invites = (S.data.invites || []).slice().reverse();
    var logs = (S.data.logs || []).slice(-150).reverse();
    var isMaster = S.role === 'master';
    var html = '';
    if (isMaster) {
      var inv = S.invite;
      html += '<section class="panel"><h2>👥 관리자 (총 ' + members.filter(function (m) { return m.active; }).length + '명 활동 중) <span class="sub">대표님(마스터) + 서브 1명</span></h2>' +
        '<div class="table-wrap"><table class="t"><thead><tr><th>이름</th><th>역할</th><th>상태</th><th>합류일</th><th></th></tr></thead><tbody>' +
        members.map(function (m) {
          return '<tr><td><b>' + esc(m.name) + '</b></td><td>' + (m.role === 'master' ? '<span class="badge warn">메인 관리자(마스터)</span>' : '<span class="badge info">서브 관리자</span>') + '</td>' +
            '<td>' + (m.active ? '<span class="badge ok">활성</span>' : '<span class="badge danger">권한 해제</span>') + (m.revokedAt ? '<div class="hint">' + esc(String(m.revokedAt).slice(0, 16).replace('T', ' ')) + '</div>' : '') + '</td>' +
            '<td>' + esc(String(m.createdAt || '').slice(0, 10)) + '</td>' +
            '<td>' + (m.role === 'master' ? '' : (m.active ? '<button class="btn sm red" data-act="revoke" data-id="' + esc(m.id) + '" data-name="' + esc(m.name) + '">⛔ 권한 해제</button>' : '<button class="btn sm" data-act="restore" data-id="' + esc(m.id) + '" data-name="' + esc(m.name) + '">권한 복구</button>')) + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="mt16"><h3>🔗 초대 링크 만들기</h3>' +
        '<div class="row"><input class="input grow" id="inviteNote" placeholder="초대 메모 (선택 · 예: 김실장)" value="' + esc(S.note || '') + '" style="max-width:280px" autocomplete="off">' +
        '<button class="btn gold" data-act="create-invite">➕ 초대 링크 생성</button></div>' +
        '<div class="hint mt8">버튼 1번 → 링크 복사 → 카톡 전달. 서브 관리자는 링크를 열고 이름만 입력하면 바로 합류합니다. (1회용 · 7일 유효 · 서브 관리자 1명 정원)</div>' +
        (inv ? '<div class="panel tight mt12" style="border-color:var(--gold);background:rgba(229,185,53,.06)"><div class="hint">초대 링크 (7일 유효 · 1회용)</div>' +
          '<div class="row mt8"><input class="input grow" id="inviteUrl" readonly value="' + esc(inv.url) + '"><button class="btn gold sm" data-act="copy-invite-url">📋 링크 복사</button></div>' +
          '<div class="row mt8"><button class="btn sm" data-act="copy-invite-kakao">💬 카톡용 문구 복사</button></div></div>' : '') +
        '</div>' +
        (invites.length ? '<div class="mt16"><h3>초대 내역</h3><div class="table-wrap"><table class="t"><thead><tr><th>생성</th><th>메모</th><th>상태</th><th></th></tr></thead><tbody>' +
          invites.map(function (it) {
            var st = it.used ? '<span class="badge info">사용됨' + (it.usedBy ? ' · ' + esc(it.usedBy) : '') + '</span>' : (new Date(it.expiresAt).getTime() < Date.now() ? '<span class="badge danger">만료</span>' : '<span class="badge ok">대기중</span>');
            var url = CFG.SITE_URL + '?invite=' + it.token;
            return '<tr><td>' + esc(String(it.createdAt || '').slice(0, 16).replace('T', ' ')) + '</td><td>' + esc(it.note || '') + '</td><td>' + st + '</td><td>' + (it.used ? '' : '<button class="btn sm" data-act="copy-invite-old" data-id="' + esc(it.token) + '">📋 복사</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div></div>' : '') +
        '</section>';
    } else {
      html += '<section class="panel"><h2>👤 내 계정</h2><div class="kv">' + kv('이름', S.name) + kv('역할', '서브 관리자') + '</div>' +
        '<div class="hint mt8">관리자 초대·권한 해제는 대표님(마스터)만 할 수 있습니다.</div></section>';
    }
    html += '<section class="panel"><h2>📝 관리자 작업 로그 <span class="sub">최근 ' + logs.length + '건</span></h2>' +
      '<div class="table-wrap"><table class="t"><thead><tr><th>시각</th><th>작성자</th><th>작업</th><th>대상</th><th>내용</th></tr></thead><tbody>' +
      (logs.map(function (g) {
        return '<tr><td>' + esc(String(g.ts || '').slice(0, 16).replace('T', ' ')) + '</td><td>' + esc(g.by) + (g.role === 'master' ? ' <span class="badge warn">마스터</span>' : '') + '</td><td>' + esc(g.action) + '</td><td>' + esc(g.target || '') + '</td><td style="white-space:normal;min-width:220px">' + esc(g.detail || '') + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="sub">아직 기록이 없습니다.</td></tr>') + '</tbody></table></div></section>';
    return html;
  }

  /* ============================================================
     모달 (문자 · 차량 수정 · 사진 보기)
     ============================================================ */
  function openModal(m) { S.modal = m; renderModal(); }
  function closeModal() { S.modal = null; $('modal-root').innerHTML = ''; }

  function renderModal() {
    var root = $('modal-root'); if (!S.modal) { root.innerHTML = ''; return; }
    var m = S.modal, html = '';
    if (m.type === 'sms') html = smsModalHTML(m);
    else if (m.type === 'vehicle') html = vehicleModalHTML(m);
    else if (m.type === 'photo') html = '<div class="overlay" data-act="overlay-close"><div class="modal wide"><button class="x" data-act="modal-close">×</button><img src="' + esc(S.photoURLs[m.fileId] || '') + '" style="max-width:100%;border-radius:10px" alt="사진"></div></div>';
    root.innerHTML = html;
  }

  function smsModalHTML(m) {
    var cfg = (S.data.settings && S.data.settings.sms) || {};
    var hasApi = !!(cfg.apiKey && cfg.apiSecret && cfg.sender);
    return '<div class="overlay" data-act="overlay-close"><div class="modal">' +
      '<h3>💬 문자 안내 <button class="x" data-act="modal-close">×</button></h3>' +
      '<div class="chips mb8">' + m.templates.map(function (t, i) { return '<button class="chip ' + (i === m.tplIdx ? 'on' : '') + '" data-act="sms-tpl" data-id="' + i + '">' + esc(t.label) + '</button>'; }).join('') + '</div>' +
      '<div class="field"><label>받는 번호</label><input class="input" id="smsTo" value="' + esc(m.to || '') + '" placeholder="010-0000-0000"></div>' +
      '<div class="field mt8"><label>문자 내용 (자유롭게 수정)</label><textarea class="input" id="smsBody" style="min-height:150px">' + esc(m.text || '') + '</textarea></div>' +
      '<div class="row mt12">' +
      '<button class="btn gold lg" data-act="sms-open-app">📱 문자앱으로 보내기</button>' +
      '<button class="btn" data-act="sms-copy">📋 문구 복사</button>' +
      (hasApi ? '<button class="btn orange" data-act="sms-send">⚡ 웹 즉시 발송</button>' : '<span class="hint">⚡ 웹 발송: 설정에 문자 API 키를 넣으면 열립니다</span>') +
      '</div>' +
      '<div class="hint mt8">[문자앱으로 보내기]는 이 기기의 기본 문자앱을 열어 번호·내용을 채워줍니다(0원). PC에서 열면 문자가 안 뜰 수 있으니 [문구 복사] 후 문자앱에 붙여넣으세요.</div>' +
      '<div id="smsResult" class="mt8"></div>' +
      '</div></div>';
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
    return '<div class="overlay" data-act="overlay-close"><div class="modal wide">' +
      '<h3>' + (isNew ? '➕ 차량 추가' : '✏️ 차량·계약·보험 수정 — ' + esc(v.vehicleNo)) + ' <button class="x" data-act="modal-close">×</button></h3>' +
      '<form id="fVehicle" autocomplete="off"><input type="hidden" name="id" value="' + esc(v.id || '') + '">' +
      '<h3 style="font-size:15px;margin-top:4px">차량</h3><div class="form-grid">' +
      f('vehicleNo', '차량번호 *', 'text', v.vehicleNo, 'required placeholder="예: 1다7 1935"') +
      f('model', '차종', 'text', v.model, 'placeholder="예: PCX 125"') +
      f('cc', '배기량(cc)', 'number', v.cc) +
      f('vin', '차대번호(VIN)', 'text', v.vin) +
      '</div><h3 style="font-size:15px">고객(현재 임차인)</h3><div class="form-grid">' +
      f('customer', '고객명', 'text', v.customer) + f('phone', '연락처', 'text', v.phone, 'placeholder="010-0000-0000"') +
      f('birth', '생년월일', 'text', v.birth, 'placeholder="예: 1990-05-01"') + f('licenseNo', '운전면허번호', 'text', v.licenseNo) +
      f('emergency', '비상연락처', 'text', v.emergency) + f('address', '주소지', 'text', v.address) +
      '</div><h3 style="font-size:15px">계약</h3><div class="form-grid">' +
      opt('planType', '계약방식', ['렌탈', '리스'], v.planType || '렌탈') +
      opt('status', '상태', ['운행중', '공차', '수리중', '연체회수'], v.status || '운행중') +
      f('startDate', '계약시작일', 'date', v.startDate) +
      f('dailyRate', '일요금(원)', 'number', v.dailyRate, 'step="100" min="0"') +
      '<div class="field"><label>입금예외</label><select class="input" name="payExempt"><option value="" ' + (!v.payExempt ? 'selected' : '') + '>없음</option><option ' + (v.payExempt === '면제' ? 'selected' : '') + '>면제</option><option ' + (v.payExempt === '무료' ? 'selected' : '') + '>무료</option><option ' + (v.payExempt === '입금불필요' ? 'selected' : '') + '>입금불필요</option></select></div>' +
      f('depositOverride', '계약금 약정액 직접입력(선택)', 'number', v.depositOverride, 'placeholder="비우면 일요금×7×주수"') +
      f('coverageOverride', '커버리지 종료일 직접입력(선택)', 'date', v.coverageOverride) +
      f('endOverride', '약정 종료일 직접입력(선택)', 'date', v.endOverride) +
      '</div><div class="field mt8"><label>메모</label><input class="input" name="memo" value="' + esc(v.memo || '') + '"></div>' +
      '<h3 style="font-size:15px">보험 가입 내역</h3><div class="form-grid">' +
      f('insCompany', '보험사', 'text', ins.company, 'placeholder="예: 현대해상"') +
      opt('insType', '보험유형', ['', '배달 유상운송종합', '비유상종합/책임', '책임보험', '기타'], ins.type || '') +
      f('insAgeLimit', '연령한정(만 세 이상)', 'number', ins.ageLimit, 'placeholder="예: 21"') +
      f('insDaeMul', '대물 한도(원)', 'number', ins.daeMul, 'placeholder="예: 10000000"') +
      f('insExpire', '보험 만기일', 'date', ins.expireDate) +
      f('insDaeIn', '대인 한도', 'text', ins.daeIn || '대인1(법정)·대인2(무한)') +
      f('insMemo', '보험 메모', 'text', ins.memo) +
      '</div>' +
      (isNew ? '' : '<div class="hint mt8">고객명 또는 계약시작일을 바꾸면 기존 계약은 이력으로 닫히고 새 계약이 시작됩니다(과태료 시점별 임차인 매칭에 사용).</div>') +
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
      text: '[' + sign + '] ' + v.customer + '님 안녕하세요. ' + v.vehicleNo + ' 차량 ' + (r.I > 0 ? won(r.I) + '원' : '이번 주 요금 ' + won(r.R) + '원') + ' 입금이 확인되지 않아 안내드립니다. 확인 후 입금 부탁드립니다. 문의 ' + tel
    });
    if (r.Q) list.push({ label: '계약만기 안내', text: '[' + sign + '] ' + v.customer + '님 ' + v.vehicleNo + ' 차량 ' + v.planType + ' 계약 만기일은 ' + dv(r.Q) + '입니다. 연장·반납 일정을 회신해 주세요. 문의 ' + tel });
    list.push({ label: '보험만기 안내', text: '[' + sign + '] ' + v.customer + '님 ' + v.vehicleNo + ' 차량 보험 만기일이 ' + dv((v.insurance || {}).expireDate) + '입니다. 연장 진행을 위해 연락 부탁드립니다. 문의 ' + tel });
    list.push({ label: '직접 입력', text: '' });
    return list;
  }

  function openSms(vid, tplKey, fineObj) {
    var r = vid ? S.calc.byId[vid] : null;
    var tpls = buildSmsTemplates(vid, tplKey, fineObj);
    var idx = 0;
    if (fineObj) idx = 0;
    else if (tplKey === 'end') idx = 1;
    else if (tplKey === 'ins') idx = Math.max(0, tpls.length - 2);
    else idx = 0;
    var to = fineObj ? (fineObj.matchedPhone || '') : (r ? r.v.phone : '');
    openModal({ type: 'sms', vid: vid, fineId: fineObj ? fineObj.id : null, to: to, templates: tpls, tplIdx: idx, text: tpls[idx].text });
  }

  /* ============================================================
     OCR 핸들러
     ============================================================ */
  function runDepOCR(file) {
    if (!file) return;
    if (S.depOCR.busy) return;
    S.depOCR = { busy: true, progress: 0, raw: '', txs: [], error: '', text: S.depOCR.text };
    render();
    MMOcr.ocrFile(file, function (m) { S.depOCR.progress = m.progress || 0; var p = document.querySelector('.progress > i'); if (p) p.style.width = Math.round(S.depOCR.progress * 100) + '%'; })
      .then(function (text) {
        S.depOCR.raw = text; S.depOCR.busy = false; S.depOCR.progress = 1;
        S.depOCR.txs = MMOcr.parseDeposits(text, { vehicles: S.data.vehicles, ledger: S.data.ledger, today: S.today });
        if (!S.depOCR.txs.length) S.depOCR.error = '입금 내역을 찾지 못했습니다. 원문을 확인하고, 문구를 직접 붙여넣어 보세요.';
        render(); setTimeout(setDepVehicleSelects, 0);
      }).catch(function (e) { S.depOCR.busy = false; S.depOCR.error = 'OCR 오류: ' + (e.message || e); render(); });
  }

  function parseDepText() {
    var ta = $('depText'); S.depOCR.text = ta ? ta.value : '';
    var text = S.depOCR.text;
    if (!text.trim()) { toast('문구를 붙여넣어 주세요'); return; }
    S.depOCR.raw = text;
    S.depOCR.txs = MMOcr.parseDeposits(text, { vehicles: S.data.vehicles, ledger: S.data.ledger, today: S.today });
    S.depOCR.error = S.depOCR.txs.length ? '' : '입금 내역을 찾지 못했습니다.';
    render(); setTimeout(setDepVehicleSelects, 0);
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
    o.txs = []; o.raw = ''; o.text = ''; o.error = '';
    render();
    toast(rows.length + '건 입금을 반영했습니다');
  }

  function runFineOCR(file) {
    if (!file) return;
    if (S.fineOCR.busy) return;
    S.fineOCR = { busy: true, progress: 0, raw: '', parsed: null, error: '', include: true };
    render();
    MMOcr.ocrFile(file, function (m) { S.fineOCR.progress = m.progress || 0; var p = document.querySelector('.progress > i'); if (p) p.style.width = Math.round(S.fineOCR.progress * 100) + '%'; })
      .then(function (text) {
        S.fineOCR.raw = text; S.fineOCR.busy = false; S.fineOCR.progress = 1;
        S.fineOCR.parsed = MMOcr.parseFine(text, { vehicles: S.data.vehicles, today: S.today });
        render();
        var sel = $('fineVehicle'); if (sel && S.fineOCR.parsed.vehicleId) sel.value = S.fineOCR.parsed.vehicleId;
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
    var fine = {
      id: uid('fn'), createdAt: DT.nowISO(), createdBy: S.name, vehicleId: vid || null, vehicleNo: veh ? veh.vehicleNo : (p.vehicleNo || ''),
      violationAt: when, amount: Number(fd.get('amount')) || 0, description: String(fd.get('description') || '').trim() || '위반',
      matchedName: matched ? matched.customer : (p.matchedName || ''), matchedPhone: matched ? (matched.phone || '') : (p.matchedPhone || ''),
      matchedContractId: matched ? matched.id : null, deductDeposit: !!fd.get('deductDeposit'), status: fd.get('deductDeposit') ? '보증금차감' : '미납',
      memo: (p.matchNote || '')
    };
    commit({
      type: 'fine.add', fine: fine,
      log: { action: '과태료 등록', target: fine.vehicleNo + ' ' + (fine.matchedName || ''), detail: fine.violationAt + ' ' + fine.description + ' ' + won(fine.amount) + '원' + (fine.deductDeposit ? ' · 보증금 차감' : '') }
    });
    S.fineOCR = { busy: false, progress: 0, raw: '', parsed: null, error: '', include: true };
    render();
    toast('과태료를 등록했습니다 (' + (matched ? matched.customer + '님 매칭' : '임차인 미매칭') + ')');
  }

  /* ============================================================
     이벤트 핸들러
     ============================================================ */
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act'), id = t.getAttribute('data-id');
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return; // 폼 필드는 change 핸들러에서 처리
    switch (act) {
      case 'overlay-close': if (e.target === t) closeModal(); break;
      case 'modal-close': closeModal(); break;
      case 'tab': S.view = id; S.detailId = null; S.modal = null; $('modal-root').innerHTML = ''; render(); window.scrollTo(0, 0); break;
      case 'logout': S.token = ''; S.data = null; S.server = null; S.pending = []; S.kickedMsg = ''; try { localStorage.removeItem('mm_token'); } catch (err) { } renderGate(); break;
      case 'dash-filter': S.dashFilter = id; render(); break;
      case 'fleet-filter': S.fleetFilter = id; render(); break;
      case 'fleet-back': S.detailId = null; render(); break;
      case 'open-vehicle': S.view = 'fleet'; S.detailId = id; render(); window.scrollTo(0, 0); break;
      case 'add-vehicle': openModal({ type: 'vehicle', vehicle: { planType: '렌탈', status: '운행중', dailyRate: 25000, insurance: {} } }); break;
      case 'edit-vehicle': { var v = S.data.vehicles.filter(function (x) { return x.id === id; })[0]; if (v) openModal({ type: 'vehicle', vehicle: JSON.parse(JSON.stringify(v)) }); break; }
      case 'vehicle-delete': if (confirm('이 차량을 삭제할까요? (입금 원장은 남습니다)')) {
          var vid = id; commit({ type: 'vehicle.remove', id: vid, log: { action: '차량 삭제', target: vid, detail: '' } }); closeModal(); S.detailId = null; render();
        } break;
      case 'sms': openSms(id, t.getAttribute('data-tpl')); break;
      case 'sms-tpl': { var m = S.modal; if (!m) break; m.tplIdx = +id; m.text = m.templates[+id].text; renderModal(); break; }
      case 'sms-open-app': { var to = $('smsTo').value, body = $('smsBody').value; if (!to) { toast('받는 번호를 입력하세요'); break; } window.location.href = smsHref(to, body); break; }
      case 'sms-copy': copyText($('smsBody').value, '문자 문구를 복사했습니다'); break;
      case 'sms-send': (function () {
          var to = $('smsTo').value, body = $('smsBody').value; var box = $('smsResult');
          box.innerHTML = '<span class="hint">발송 중…</span>';
          api('sendSms', { to: to, text: body }).then(function (res) {
            if (res.ok) { box.innerHTML = '<span style="color:var(--green);font-weight:800">✅ 발송 완료 (' + esc(res.provider || '') + ')</span>'; commit({ type: 'log.only', log: { action: '문자 발송', target: to, detail: body.slice(0, 80) } }); }
            else box.innerHTML = '<span style="color:var(--red);font-weight:800">' + esc(res.error || '발송 실패') + '</span>';
          }).catch(function (e) { box.innerHTML = '<span style="color:var(--red);font-weight:800">오류: ' + esc(e.message || e) + '</span>'; });
        })(); break;
      case 'dep-toggle': { var i = +id; S.depOCR.txs[i].include = !S.depOCR.txs[i].include; render(); setTimeout(setDepVehicleSelects, 0); break; }
      case 'dep-del': S.depOCR.txs.splice(+id, 1); render(); setTimeout(setDepVehicleSelects, 0); break;
      case 'dep-apply': depApply(); break;
      case 'dep-parse-text': parseDepText(); break;
      case 'dep-clear': S.depOCR = { busy: false, progress: 0, raw: '', txs: [], error: '', text: '' }; render(); break;
      case 'toggle-manual-ledger': var box = $('manualLedger'); if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none'; break;
      case 'del-ledger': if (confirm('이 입금 기록을 삭제할까요?')) {
          var l = (S.data.ledger || []).filter(function (x) { return x.id === id; })[0];
          commit({ type: 'ledger.remove', id: id, log: { action: '입금 삭제', target: l ? (l.payer + ' ' + won(l.amount)) : id, detail: l ? l.date : '' } });
        } break;
      case 'del-expense': if (confirm('이 정비·수리 기록을 삭제할까요?')) { var ex = (S.data.expenses || []).filter(function (x) { return x.id === id; })[0]; commit({ type: 'expense.remove', id: id, log: { action: '정비이력 삭제', target: ex ? ex.description : id, detail: '' } }); } break;
      case 'del-fine': if (confirm('이 과태료 기록을 삭제할까요?')) { var fn = (S.data.fines || []).filter(function (x) { return x.id === id; })[0]; commit({ type: 'fine.remove', id: id, log: { action: '과태료 삭제', target: fn ? fn.vehicleNo : id, detail: fn ? (fn.violationAt + ' ' + won(fn.amount)) : '' } }); } break;
      case 'fine-toggle': { var f2 = (S.data.fines || []).filter(function (x) { return x.id === id; })[0]; if (f2) { var ns = f2.status === '납부완료' ? '미납' : '납부완료'; commit({ type: 'fine.update', id: id, patch: { status: ns }, log: { action: '과태료 상태 변경', target: f2.vehicleNo + ' ' + (f2.matchedName || ''), detail: ns + ' (' + won(f2.amount) + '원)' } }); } break; }
      case 'fine-sms': { var fd = new FormData($('fFineConfirm')); var p = S.fineOCR.parsed || {};
          var vsel = fd.get('vehicleId'); var veh = vsel ? S.data.vehicles.filter(function (v) { return v.id === vsel; })[0] : null;
          var vd = (String(fd.get('violationAt') || '').match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
          var matched = veh && vd ? (veh.contracts || []).filter(function (c) { return c.start && c.start <= vd && (!c.end || c.end >= vd); })[0] : null;
          openSms(vsel, 'fine', { id: null, vehicleNo: veh ? veh.vehicleNo : p.vehicleNo, violationAt: fd.get('violationAt'), description: fd.get('description'), amount: Number(fd.get('amount')) || 0, matchedName: matched ? matched.customer : p.matchedName, matchedPhone: matched ? matched.phone : p.matchedPhone });
        } break;
      case 'fine-discard': S.fineOCR.parsed = null; S.fineOCR.raw = ''; render(); break;
      case 'fine-sms-row': { var fr = (S.data.fines || []).filter(function (x) { return x.id === id; })[0]; if (fr) openSms(fr.vehicleId, 'fine', fr); break; }
      case 'settle-run': settleRun(id); break;
      case 'settle-save': settleSave(id); break;
      case 'contract-open': { var cv = $('contractVeh').value; if (!cv) { toast('차량을 선택해 주세요'); break; } window.open('contract.html?vid=' + encodeURIComponent(cv), '_blank'); break; }
      case 'export-json': download('맥시멈모빌리티_통합DB_백업_' + S.today + '.json', JSON.stringify({ exportedAt: DT.nowISO(), version: S.version, data: S.data }, null, 1), 'application/json'); toast('전체 백업 JSON을 저장했습니다'); break;
      case 'export-csv': { var which = id; exportCSV(which); break; }
      case 'create-invite': {
          var note = ($('inviteNote') && $('inviteNote').value || '').trim();
          S.note = note;
          toast('초대 링크 생성 중…');
          flush().then(function () {
            return api('createInvite', { note: note });
          }).then(function (res) {
            if (!res.ok) { toast(res.error || '초대 실패'); return; }
            S.invite = { token: res.inviteToken, url: CFG.SITE_URL + '?invite=' + res.inviteToken, expiresAt: res.expiresAt };
            return refreshState().then(function () { toast('초대 링크를 만들었습니다 — [링크 복사] 후 카톡으로 보내세요'); });
          }).catch(function (e) { toast('오류: ' + (e.message || e)); });
        } break;
      case 'copy-invite-url': copyText(S.invite.url, '초대 링크를 복사했습니다'); break;
      case 'copy-invite-kakao': copyText('[맥시멈모빌리티 통합관리] 초대 링크입니다. 열고 이름만 입력하면 바로 합류됩니다.\n' + S.invite.url + '\n(1회용 · 7일 유효)', '카톡용 문구를 복사했습니다 — 카톡에 그대로 붙여넣으세요'); break;
      case 'copy-invite-old': copyText(CFG.SITE_URL + '?invite=' + id, '초대 링크를 복사했습니다'); break;
      case 'revoke': if (confirm(t.getAttribute('data-name') + ' 님의 관리자 권한을 해제할까요? 즉시 접속이 차단됩니다.')) {
          api('revokeMember', { memberId: id }).then(function (res) {
            if (!res.ok) { toast(res.error || '실패'); return; }
            return refreshState().then(function () { toast('권한을 해제했습니다'); });
          });
        } break;
      case 'restore': api('restoreMember', { memberId: id }).then(function (res) { if (!res.ok) { toast(res.error || '실패'); return; } return refreshState().then(function () { toast('권한을 복구했습니다'); }); }); break;
      case 'view-photo': openModal({ type: 'photo', fileId: id }); break;
      case 'del-photo': { var parts = id.split('|'); if (confirm('이 사진을 삭제할까요?')) {
            var vi = parts[0], pid = parts[1];
            var vv = S.data.vehicles.filter(function (x) { return x.id === vi; })[0];
            var ph = vv && (vv.photos || []).filter(function (p) { return p.id === pid; })[0];
            commit({ type: 'photo.remove', vehicleId: vi, photoId: pid, log: { action: '사진 삭제', target: vv ? vv.vehicleNo : vi, detail: ph ? ph.cat + ' ' + ph.name : '' } });
            if (ph && ph.fileId) api('deletePhoto', { fileId: ph.fileId }).catch(function () { });
          } break; }
      default: break;
    }
  }

  function exportCSV(which) {
    var d = S.data, rows = [];
    if (which === 'vehicles') {
      rows.push(['차량번호', '고객명', '연락처', '계약방식', '상태', '계약시작일', '일요금', '주요금(7일)', '월요금(30일)', '계약금약정', '계약금입금', '렌탈/리스입금', '마지막입금일', '커버리지종료일', '선납적용만료일', '약정종료일', '연체상태', '연체일수', '미수금액', '보험사', '보험유형', '보험만기일', '차대번호', '면허번호', '비상연락처', '메모']);
      S.calc.rows.forEach(function (c) { var v = c.v, ins = v.insurance || {}; rows.push([v.vehicleNo, v.customer, v.phone, v.planType, v.status, v.startDate || '', v.dailyRate, c.R, c.S, c.K, c.L, c.M, c.N || '', c.O || '', c.P || '', c.Q || '', c.G, c.H, c.I, ins.company || '', ins.type || '', ins.expireDate || '', v.vin || '', v.licenseNo || '', v.emergency || '', v.memo || '']); });
    } else if (which === 'ledger') {
      rows.push(['원장번호', '입금일자', '입금자명', '차량번호', '입금구분', '입금액', '비고', '출처']);
      (d.ledger || []).forEach(function (l) { rows.push([l.no, l.date, l.payer, l.vehicleNo || '', l.kind || '', l.amount, l.memo || '', l.source || '']); });
    } else if (which === 'fines') {
      rows.push(['등록일', '차량번호', '위반일시', '금액', '위반내용', '매칭임차인', '처리상태', '비고']);
      (d.fines || []).forEach(function (f) { rows.push([(f.createdAt || '').slice(0, 10), f.vehicleNo || '', f.violationAt || '', f.amount || 0, f.description || '', f.matchedName || '', f.status || '', f.memo || '']); });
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

  function onChange(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var act = t.getAttribute('data-act');
    if (act === 'fleet-search') { S.fleetQuery = t.value; return; }
    if (act === 'ledger-search') { S.ledgerQuery = t.value; return; }
    if (act === 'ledger-month') { S.ledgerMonth = t.value; refreshLedgerTable(); return; }
    if (act === 'settle-select') { var p = t.getAttribute('data-id'); var pre = prefillsSettle(t.value); $('settleDep_' + p).value = pre.dep; $('settleUnpaid_' + p).value = pre.unpaid; $('settleRepair_' + p).value = pre.repair; $('settleFine_' + p).value = pre.fine; if (t.value) settleRun(p); else $('settleOut_' + p).innerHTML = ''; return; }
    if (act === 'ml-vehicle') { var v = S.data.vehicles.filter(function (x) { return x.id === t.value; })[0]; if (v && $('mlPayer')) $('mlPayer').value = v.customer || ''; return; }
  }

  function onInput(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.id === 'depText') { S.depOCR.text = t.value; return; }
    var act = t.getAttribute('data-act');
    if (act === 'fleet-search') { S.fleetQuery = t.value; refreshFleetList(); return; }
    if (act === 'ledger-search') { S.ledgerQuery = t.value; refreshLedgerTable(); return; }
    if (act === 'dep-field') {
      var i = +t.getAttribute('data-id'), f = t.getAttribute('data-f');
      var tx = S.depOCR.txs[i]; if (!tx) return;
      if (f === 'amount') tx.amount = +t.value || 0; else tx[f] = t.value;
      if (f === 'vehicleId') { var veh = S.data.vehicles.filter(function (x) { return x.id === t.value; })[0]; if (veh && !tx.name) tx.name = veh.customer; }
      return;
    }
  }

  function diff(e) { /* no-op */ }

  function onSubmit(e) {
    var f = e.target;
    var fid = f && f.getAttribute ? f.getAttribute('id') : '';
    if (!f || !fid) return;
    e.preventDefault();
    if (fid === 'fLogin') { loginWithKey(f.elements['key'].value.trim()); return; }
    if (fid === 'fJoin') { var nm = f.elements['name'].value.trim(); if (!nm) { toast('이름을 입력하세요'); return; } joinWithInvite(qs('invite'), nm); return; }
    if (fid === 'fVehicle') { try { saveVehicle(f); } catch (err) { console.error('saveVehicle error', err && err.stack || err); toast('저장 오류: ' + (err && err.message || err)); } return; }
    if (fid === 'fExpense') {
      var fd = new FormData(f);
      var vid = fd.get('vehicleId');
      var veh = S.data.vehicles.filter(function (x) { return x.id === vid; })[0];
      var ex = { id: uid('ex'), vehicleId: vid, vehicleNo: veh ? veh.vehicleNo : '', date: fd.get('date'), type: fd.get('type'), description: fd.get('description'), amount: Number(fd.get('amount')) || 0, memo: fd.get('memo') || '', createdBy: S.name, createdAt: DT.nowISO() };
      commit({ type: 'expense.add', expense: ex, log: { action: '정비·수리 등록', target: (veh ? veh.vehicleNo : '') + ' ' + ex.type, detail: ex.description + ' ' + won(ex.amount) + '원 (' + ex.date + ')' } });
      toast('정비·수리 이력을 추가했습니다');
      return;
    }
    if (fid === 'fManualLedger') {
      var fd2 = new FormData(f);
      var vid2 = fd2.get('vehicleId');
      var veh2 = vid2 ? S.data.vehicles.filter(function (x) { return x.id === vid2; })[0] : null;
      var maxNo = (S.data.ledger || []).reduce(function (a, l) { return Math.max(a, Number(l.no) || 0); }, 0);
      var row = { id: uid('l'), no: maxNo + 1, date: fd2.get('date'), payer: fd2.get('payer'), vehicleId: veh2 ? veh2.id : null, vehicleNo: veh2 ? veh2.vehicleNo : '', kind: fd2.get('kind'), amount: Number(fd2.get('amount')) || 0, memo: fd2.get('memo') || '', source: 'manual' };
      commit({ type: 'ledger.add', rows: [row], log: { action: '입금 수동 추가', target: row.payer + ' ' + won(row.amount), detail: row.date + ' ' + row.kind } });
      toast('입금을 반영했습니다');
      return;
    }
    if (fid === 'fSettings') {
      var fd3 = new FormData(f);
      var patch = {
        monthDays: +fd3.get('monthDays') || 30, depositWeeks: +fd3.get('depositWeeks') || 2, leaseDays: +fd3.get('leaseDays') || 360,
        dueWarnDays: +fd3.get('dueWarnDays') || 30, rentalRenewWarnDays: +fd3.get('rentalRenewWarnDays') || 7, insuranceWarnDays: +fd3.get('insuranceWarnDays') || 7,
        companyName: String(fd3.get('companyName') || '').trim(), companyPhone: String(fd3.get('companyPhone') || '').trim(), companyAddress: String(fd3.get('companyAddress') || '').trim(),
        sms: { provider: fd3.get('smsProvider') || '', apiKey: String(fd3.get('smsApiKey') || '').trim(), apiSecret: String(fd3.get('smsApiSecret') || '').trim(), sender: String(fd3.get('smsSender') || '').trim(), userId: String(fd3.get('smsUserId') || '').trim() }
      };
      commit({ type: 'settings.update', patch: patch, log: { action: '설정 변경', target: '운영·문자 설정', detail: '월 기준일수 ' + patch.monthDays + ' · 선납주수 ' + patch.depositWeeks + ' · 문자API ' + (patch.sms.provider || '미설정') } });
      toast('설정을 저장했습니다');
      return;
    }
    if (fid === 'fFineConfirm') { fineRegister(f); return; }
  }

  function saveVehicle(f) {
    var fd = new FormData(f);
    var id = fd.get('id');
    var g = function (k) { return String(fd.get(k) || '').trim(); };
    var num = function (k) { var v = String(fd.get(k) || '').trim(); return v === '' ? null : Number(v); };
    var fields = {
      vehicleNo: g('vehicleNo'), model: g('model'), cc: g('cc') ? Number(g('cc')) : '', vin: g('vin'),
      customer: g('customer'), phone: g('phone'), birth: g('birth'), licenseNo: g('licenseNo'), emergency: g('emergency'), address: g('address'),
      planType: g('planType') || '렌탈', status: g('status') || '운행중', startDate: g('startDate') || null, dailyRate: num('dailyRate') || 0,
      payExempt: g('payExempt') || '', depositOverride: num('depositOverride'), coverageOverride: g('coverageOverride') || null, endOverride: g('endOverride') || null,
      memo: g('memo'),
      insurance: { company: g('insCompany'), type: g('insType'), ageLimit: num('insAgeLimit'), daeIn: g('insDaeIn') || '대인1(법정)·대인2(무한)', daeMul: num('insDaeMul'), expireDate: g('insExpire') || '', memo: g('insMemo') }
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
      contracts = contracts.map(function (c) { return c; });
      if (fields.customer && newStart) contracts.push({ id: uid('c'), customer: fields.customer, phone: fields.phone, start: newStart, end: null });
      ops.push({ type: 'contracts.set', vehicleId: id, contracts: contracts });
    }
    var nameForLog = fields.vehicleNo + ' ' + (fields.customer || '');
    var changed = [];
    if (old) { ['customer', 'phone', 'startDate', 'dailyRate', 'planType', 'status', 'payExempt', 'vehicleNo', 'model', 'vin', 'licenseNo', 'emergency', 'address', 'memo'].forEach(function (k) { if (String(old[k] === null || old[k] === undefined ? '' : old[k]) !== String(fields[k] === null || fields[k] === undefined ? '' : fields[k])) changed.push(k); }); }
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
    if (t && t.getAttribute && t.getAttribute('data-act') === 'dep-ocr') { runDepOCR(t.files && t.files[0]); return; }
    if (t && t.getAttribute && t.getAttribute('data-act') === 'fine-ocr') { runFineOCR(t.files && t.files[0]); return; }
    onChange(e);
  });
  document.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
  window.addEventListener('focus', function () { poll(); });

  function handlePhotoUpload(input) {
    var vid = input.getAttribute('data-id');
    var cat = ($('photoCat') && $('photoCat').value) || '기타';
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

  window.MMApp = { S: S, render: render, poll: poll };
  boot();
})();
