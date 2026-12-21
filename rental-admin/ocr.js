/* ============================================================
   OCR + 파서 (0원 브라우저 OCR · Tesseract.js kor+eng 자체 호스팅)
   - 은행앱 캡처 / 카톡 입금알림  -> [날짜·입금자명·금액] 추출
   - 과태료·범칙금 고지서 사진   -> [차량번호·위반일시·금액·위반내용] 추출
   ============================================================ */
(function (root) {
  'use strict';
  var TESS_BASE = 'vendor/tess/';
  var workerPromise = null;
  var tesseractLoaded = false;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = function () { reject(new Error('script load fail: ' + src)); };
      document.head.appendChild(s);
    });
  }

  function ensureTesseract() {
    if (tesseractLoaded && root.Tesseract) return Promise.resolve();
    return loadScript(TESS_BASE + 'tesseract.min.js').then(function () { tesseractLoaded = true; });
  }

  function getWorker(onProgress) {
    if (workerPromise) return workerPromise;
    workerPromise = ensureTesseract().then(function () {
      var base = new URL(TESS_BASE, location.href).href;
      return root.Tesseract.createWorker('kor+eng', 1, {
        workerPath: base + 'worker.min.js',
        corePath: base,
        langPath: base + 'lang',
        gzip: true,
        logger: function (m) { if (onProgress && m && typeof m.progress === 'number') onProgress(m); }
      });
    }).catch(function (e) { workerPromise = null; throw e; });
    return workerPromise;
  }

  /* 파일 -> 캔버스(업스케일·그레이스케일·대비 강화) -> dataURL */
  function preprocess(file, opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var maxSide = opts.maxSide || 2200;
        var scale = 1;
        if (img.width < 1100) scale = Math.min(2.2, 1100 / img.width);
        if (Math.max(img.width, img.height) * scale > maxSide) scale = maxSide / Math.max(img.width, img.height);
        var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d');
        g.drawImage(img, 0, 0, w, h);
        var d = g.getImageData(0, 0, w, h), p = d.data;
        for (var i = 0; i < p.length; i += 4) {
          var y = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
          y = Math.max(0, Math.min(255, (y - 128) * 1.35 + 128));
          p[i] = p[i + 1] = p[i + 2] = y;
        }
        g.putImageData(d, 0, 0);
        resolve(c.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다')); };
      img.src = url;
    });
  }

  function ocrFile(file, onProgress) {
    return preprocess(file).then(function (dataUrl) {
      return getWorker(onProgress).then(function (worker) {
        return worker.recognize(dataUrl);
      });
    }).then(function (res) {
      return (res && res.data && res.data.text) ? res.data.text : '';
    });
  }

  /* ---------------- 공통 유틸 ---------------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function normSpaces(s) { return String(s || '').replace(/\u00a0/g, ' ').replace(/[|｜]/g, ' '); }

  function isoFromYMD(y, m, d) {
    y = +y; m = +m; d = +d;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    return y + '-' + pad(m) + '-' + pad(d);
  }

  /* 줄에서 날짜 추출: 2026.12.21 / 2026-12-21 / 12/21 / 12월 21일 */
  function extractDates(line, today) {
    var out = [];
    var ty = +today.slice(0, 4), tm = +today.slice(5, 7);
    var reFull = /(20\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*일?/g, m;
    var consumed = [];
    while ((m = reFull.exec(line))) {
      var iso = isoFromYMD(m[1], m[2], m[3]);
      if (iso) { out.push({ idx: m.index, iso: iso }); consumed.push([m.index, reFull.lastIndex]); }
    }
    var masked = line;
    consumed.forEach(function (c) { masked = masked.slice(0, c[0]) + ' '.repeat(c[1] - c[0]) + masked.slice(c[1]); });
    var reShort = /(?:^|[^\d])(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*일?(?!\d)/g;
    while ((m = reShort.exec(masked))) {
      var mm = +m[1], dd = +m[2], idx = m.index + m[0].indexOf(m[1]);
      if (mm < 1 || mm > 12 || dd < 1 || dd > 31) continue;
      var yy = ty;
      if (mm > tm + 1) yy = ty - 1; // 연말연시: 미래월이면 작년
      var iso2 = isoFromYMD(yy, mm, dd);
      if (iso2) out.push({ idx: idx, iso: iso2 });
    }
    out.sort(function (a, b) { return a.idx - b.idx; });
    return out;
  }

  /* 줄에서 금액 추출 (날짜·시간 제거 후) */
  function extractAmounts(line) {
    var s = String(line);
    s = s.replace(/20\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}\s*일?/g, ' ');
    s = s.replace(/(?:^|[^\d])\d{1,2}\s*[.\-\/월]\s*\d{1,2}\s*일?(?!\d)/g, ' ');
    s = s.replace(/\d{1,2}\s*:\s*\d{2}(?::\d{2})?/g, ' ');   // 시각
    var out = [], m, re = /(?:^|[^\d])((?:\d{1,3}(?:,\d{3})+)|(?:\d{3,9}))\s*(원)?/g;
    while ((m = re.exec(s))) {
      var raw = m[1];
      var idx = m.index + m[0].indexOf(raw);
      var value = parseInt(raw.replace(/,/g, ''), 10);
      if (!(value >= 1000 && value <= 99999999)) continue;
      var before = s.slice(Math.max(0, idx - 8), idx);
      if (/잔\s*액|한\s*도|수\s*료|이\s*자/.test(before)) continue;           // 잔액/한도/수수료 제외
      if (/^[\d\-,]{10,}$/.test(raw)) continue;                                // 계좌번호 같은 긴 숫자 제외
      out.push({ idx: idx, value: value, raw: raw });
    }
    return out;
  }

  function knownNames(vehicles, ledger) {
    var set = {};
    (vehicles || []).forEach(function (v) { if (v.customer) set[v.customer.replace(/\s/g, '')] = true; });
    (ledger || []).forEach(function (l) { if (l.payer && /^[가-힣]{2,5}$/.test(l.payer)) set[l.payer] = true; });
    return Object.keys(set).sort(function (a, b) { return b.length - a.length; });
  }

  function findNames(text, names) {
    var flat = String(text).replace(/\s+/g, '');
    var out = [];
    names.forEach(function (n) {
      var from = 0, i;
      while ((i = flat.indexOf(n, from)) >= 0) { out.push({ name: n, idx: i }); from = i + 1; }
    });
    if (!out.length) {
      // 등록 고객이 아니어도 한글 이름 후보 추출 (2~4글자, 흔한 단어 제외)
      var stop = ['입금', '출금', '이체', '은행', '계좌', '잔액', '오늘', '어제', '이용', '안내', '알림', '결제', '승인', '취소', '합계'];
      var m, re = /(?:^|\s)([가-힣]{2,4})(?=\s|$)/g;
      while ((m = re.exec(String(text)))) {
        if (stop.indexOf(m[1]) >= 0) continue;
        out.push({ name: m[1], idx: 0 });
      }
    }
    return out;
  }

  function findVehicle(text, vehicles) {
    var flat = String(text).replace(/\s+/g, '');
    var best = null;
    (vehicles || []).forEach(function (v) {
      var plate = (v.vehicleNo || '').replace(/\s+/g, '');
      if (plate && flat.indexOf(plate) >= 0) { if (!best || plate.length > best.plate.length) best = { v: v, plate: plate }; }
    });
    return best ? best.v : null;
  }

  /* ---------------- 1) 입금내역 파서 ---------------- */
  function parseDeposits(text, ctx) {
    ctx = ctx || {};
    var vehicles = ctx.vehicles || [], ledger = ctx.ledger || [], today = ctx.today || new Date().toISOString().slice(0, 10);
    var names = knownNames(vehicles, ledger);
    var lines = normSpaces(text).split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
    var txs = [];
    var lastDate = null;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var dates = extractDates(line, today);
      if (dates.length) lastDate = dates[dates.length - 1].iso;
      if (/잔\s*액/.test(line) && extractAmounts(line).length === 1 && !/입금|이체/.test(line)) continue; // 잔액 단독 줄
      var amts = extractAmounts(line);
      if (!amts.length) continue;
      var prev = lines[i - 1] || '', next = lines[i + 1] || '';
      var prevDates = extractDates(prev, today);
      var date = dates.length ? dates[0].iso : (prevDates.length ? prevDates[prevDates.length - 1].iso : lastDate);
      if (!date) date = today;
      var lineNames = findNames(line, names);
      var winNames = lineNames.length ? lineNames : findNames(prev + ' ' + next, names);
      amts.forEach(function (a) {
        var name = '', vehicleId = null;
        if (lineNames.length) {
          var best = null;
          lineNames.forEach(function (n) { var d = Math.abs(n.idx - a.idx); if (!best || d < best.d) best = { d: d, name: n.name }; });
          name = best.name;
        } else if (winNames.length) name = winNames[0].name;
        var veh = null;
        if (name) veh = vehicles.filter(function (v) { return (v.customer || '').replace(/\s/g, '') === name.replace(/\s/g, ''); })[0] || null;
        if (!veh) veh = findVehicle(line + ' ' + prev + ' ' + next, vehicles);
        if (veh) { vehicleId = veh.id; if (!name) name = veh.customer || ''; }
        var kind = '렌탈료';
        if (/선납/.test(line + prev)) kind = '선납';
        else if (/계약금/.test(line + prev)) kind = '계약금';
        else if (veh && veh.planType === '리스') kind = '리스';
        var dup = ledger.some(function (l) {
          return l.date === date && Number(l.amount) === a.value && ((vehicleId && l.vehicleId === vehicleId) || (!vehicleId && l.payer && name && l.payer === name));
        });
        txs.push({
          date: date, name: name, amount: a.value, kind: kind, vehicleId: vehicleId,
          vehicleNo: veh ? veh.vehicleNo : '', dup: dup, include: !dup, raw: line
        });
      });
    }
    return txs;
  }

  /* ---------------- 2) 과태료·범칙금 고지서 파서 ---------------- */
  var FINE_KEYWORDS = ['속도위반', '신호위반', '주정차위반', '주정차', '안전운전불이행', '안전운전 불이행', '안전모', '무면허운전', '무면허',
    '중앙선침범', '중앙선 침범', '보행자보호의무', '보행자 보호', '끼어들기', '통행금지', '제한속도', '불법구조변경', '구조변경', '유상운송',
    '차로위반', '좌회전금지', '유턴', '어린이보호구역', '횡단보도', '정차', '과속'];

  function parseFine(text, ctx) {
    ctx = ctx || {};
    var vehicles = ctx.vehicles || [];
    var raw = normSpaces(text);
    var flat = raw.replace(/\s+/g, '');
    var veh = findVehicle(raw, vehicles);
    var vehicleNo = veh ? veh.vehicleNo : '';
    if (!veh) {
      var pm = flat.match(/([가-힣]{2}[가-힣]{1,2}[가-힣]\d{4})/);
      if (pm) vehicleNo = pm[1];
    }
    // 위반일시
    var vDate = null, vTime = '';
    var reDT = /(20\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*일?\s*(\d{1,2})?\s*(?::|시|:00|시\s*)\s*(\d{1,2})?/;
    var m = raw.match(reDT);
    if (m) {
      vDate = isoFromYMD(m[1], m[2], m[3]);
      if (m[4] !== undefined) vTime = pad(+m[4]) + ':' + pad(m[5] !== undefined ? +m[5] : 0);
    }
    if (!vDate) {
      var ds = extractDates(raw, ctx.today || new Date().toISOString().slice(0, 10));
      // 고지서 발행일이 먼저 나올 수 있으므로 '위반' 근처 날짜 우선
      var linesAll = raw.split('\n');
      for (var i = 0; i < linesAll.length; i++) {
        if (/위반|단속/.test(linesAll[i])) {
          var d2 = extractDates(linesAll[i], ctx.today || new Date().toISOString().slice(0, 10));
          if (d2.length) { vDate = d2[0].iso; var tm = linesAll[i].match(/(\d{1,2})\s*[:시]\s*(\d{2})?/); if (tm) vTime = pad(+tm[1]) + ':' + pad(tm[2] ? +tm[2] : 0); break; }
        }
      }
      if (!vDate && ds.length) vDate = ds[0].iso;
    }
    // 금액
    var amount = 0;
    var lines = raw.split('\n');
    var amtKeys = /(고지금액|납부금액|과태료|범칙금|총액|금액|납부할|부과)/;
    for (var j = 0; j < lines.length && !amount; j++) {
      if (!amtKeys.test(lines[j])) continue;
      var as = extractAmounts(lines[j]);
      if (as.length) amount = as[as.length - 1].value;
    }
    if (!amount) {
      var all = extractAmounts(raw).filter(function (a) { return a.value >= 10000; });
      if (all.length) amount = all[0].value;
    }
    // 위반내용
    var desc = '';
    for (var k = 0; k < FINE_KEYWORDS.length; k++) { if (flat.indexOf(FINE_KEYWORDS[k].replace(/\s/g, '')) >= 0) { desc = FINE_KEYWORDS[k]; break; } }
    if (!desc) {
      for (var q = 0; q < lines.length; q++) {
        if (/위반\s*내용/.test(lines[q].replace(/\s+/g, '')) || /위반내용/.test(lines[q])) {
          var after = lines[q].replace(/^.*위반\s*내용\s*:?\s*/, '').trim();
          if (after.length >= 2) desc = after;
          else if (lines[q + 1]) desc = lines[q + 1].trim();
          break;
        }
      }
    }
    // 위반 시점 임차인 매칭
    var matched = null, matchNote = '';
    if (veh && vDate) {
      var cs = veh.contracts || [];
      matched = cs.filter(function (c) { return c.start && c.start <= vDate && (!c.end || c.end >= vDate); })[0] || null;
      if (!matched) {
        if (!cs.length) matchNote = '계약 이력 없음';
        else if (vDate < cs[0].start) matchNote = '첫 계약 시작일(' + cs[0].start + ') 이전 위반';
        else matchNote = '해당 일시 운행 계약 없음';
      }
    } else if (!veh) matchNote = '등록 차량과 매칭되지 않음';
    var violationAt = vDate ? (vDate + (vTime ? ' ' + vTime : '')) : '';
    return {
      vehicleId: veh ? veh.id : null, vehicleNo: vehicleNo,
      violationAt: violationAt, vDate: vDate || '', vTime: vTime,
      amount: amount, description: desc,
      matchedName: matched ? matched.customer : '', matchedPhone: matched ? (matched.phone || '') : '',
      matchedContractId: matched ? matched.id : null, matchNote: matchNote, raw: raw
    };
  }

  root.MMOcr = {
    ocrFile: ocrFile, preprocess: preprocess, parseDeposits: parseDeposits, parseFine: parseFine,
    _util: { extractDates: extractDates, extractAmounts: extractAmounts }
  };
})(window);
