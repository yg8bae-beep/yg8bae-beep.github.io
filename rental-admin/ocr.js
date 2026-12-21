/* ============================================================
   OCR + 파서 v2 (0원 브라우저 OCR · Tesseract.js kor+eng 자체 호스팅)
   - 은행앱 캡처 / 카톡 입금알림  -> [날짜·입금자명·금액] 추출 (여러 장 병합 지원)
   - 과태료·범칙금 고지서 사진    -> 여러 장(2장 이상)을 하나로 병합해
       차량번호·위반일시·위반장소·위반내용·사전납부금액·납부기한·고지서번호·일련번호 추출
   - 차량번호 정규화: 공백/하이픈 제거, 라↔리, 0↔O, 1↔l/I, 5↔S, 8↔B, 2↔Z, 6↔G 보정 + 유사도 보정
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
    if (workerPromise) {
      // 이미 만든 워커의 logger 를 현재 진행률 콜백으로 교체
      workerPromise.then(function (w) { if (w && w.__setLogger) w.__setLogger(onProgress); }).catch(function () { });
      return workerPromise;
    }
    workerPromise = ensureTesseract().then(function () {
      var base = new URL(TESS_BASE, location.href).href;
      return root.Tesseract.createWorker('kor+eng', 1, {
        workerPath: base + 'worker.min.js',
        corePath: base,
        langPath: base + 'lang',
        gzip: true,
        logger: function (m) { if (root.__mmOcrLogger && m && typeof m.progress === 'number') root.__mmOcrLogger(m); }
      });
    }).then(function (w) {
      // Tesseract.js 워커는 logger 를 생성 시점에 고정하므로 전역 홀더를 통해 콜백 전달
      w.__setLogger = function (fn) { root.__mmOcrLogger = fn; };
      return w;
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
        var maxSide = opts.maxSide || 2300;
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
        root.__mmOcrLogger = onProgress || null;
        return worker.recognize(dataUrl);
      });
    }).then(function (res) {
      return (res && res.data && res.data.text) ? res.data.text : '';
    });
  }

  /* 여러 장을 순서대로 인식해 [{name, text}] 반환.
     onProgress({ index, total, progress(0..1 전체), fileProgress(0..1 현재 파일) }) */
  function ocrFiles(files, onProgress) {
    files = Array.prototype.slice.call(files || []);
    var out = [];
    var i = 0;
    function next() {
      if (i >= files.length) return Promise.resolve(out);
      var idx = i++;
      var f = files[idx];
      return ocrFile(f, function (m) {
        if (onProgress) onProgress({ index: idx, total: files.length, progress: (idx + ((m && m.progress) || 0)) / files.length, fileProgress: (m && m.progress) || 0 });
      }).then(function (text) {
        out.push({ name: f.name || ('사진' + (idx + 1)), text: text });
        if (onProgress) onProgress({ index: idx, total: files.length, progress: (idx + 1) / files.length, fileProgress: 1 });
        return next();
      });
    }
    return next();
  }

  /* ---------------- 공통 유틸 ---------------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function normSpaces(s) { return String(s || '').replace(/\u00a0/g, ' ').replace(/[|｜]/g, ' ').replace(/\t/g, ' '); }
  function cleanLine(s) { return String(s || '').replace(/[ \t]+/g, ' ').trim(); }

  function isoFromYMD(y, m, d) {
    y = +y; m = +m; d = +d;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    return y + '-' + pad(m) + '-' + pad(d);
  }

  /* 문자열에서 첫 YYYY-MM-DD 날짜 (2026년 10월 22일 / 2027.01.20 / 2027-01-20) */
  function parseDateStr(s) {
    var m = String(s || '').match(/(20\d{2})\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})\s*일?/);
    return m ? isoFromYMD(m[1], m[2], m[3]) : null;
  }
  /* 문자열에서 HH:MM (17시 03분 / 17:03) */
  function parseTimeStr(s) {
    var m = String(s || '').match(/(\d{1,2})\s*(?:시|:)\s*(\d{1,2})?\s*분?/);
    if (!m) return '';
    var hh = +m[1], mm = m[2] === undefined ? 0 : +m[2];
    if (hh > 23 || mm > 59) return '';
    return pad(hh) + ':' + pad(mm);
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
    var out = [], m, re = /(?:^|[^\d])((?:[\dOolI]{1,3}(?:,[\dOolI]{3})+)|(?:[\dOolI]{3,9}))\s*(원)?/g;
    while ((m = re.exec(s))) {
      var raw = m[1];
      var idx = m.index + m[0].indexOf(raw);
      var digits = raw.replace(/,/g, '').replace(/[Oo]/g, '0').replace(/[lI]/g, '1');
      var value = parseInt(digits, 10);
      if (!(value >= 1000 && value <= 99999999)) continue;
      var before = s.slice(Math.max(0, idx - 8), idx);
      if (/잔\s*액|한\s*도|수\s*료|이\s*자/.test(before)) continue;           // 잔액/한도/수수료 제외
      out.push({ idx: idx, value: value, raw: raw, hasWon: !!m[2] });
    }
    return out;
  }

  /* 라벨(예: 위반차량 / 사전납부 금액) 오른쪽 값 추출.
     같은 줄에 값이 있으면 그 값, 없으면 다음 비어있지 않은 줄(최대 2줄)을 값으로 본다. */
  function labelValue(raw, labelRe) {
    var lines = normSpaces(raw).split('\n').map(cleanLine);
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].match(labelRe);
      if (!m) continue;
      var after = lines[i].slice(m.index + m[0].length).replace(/^[\s:：\-]+/, '').trim();
      if (after) return after;
      for (var j = i + 1; j < lines.length && j <= i + 2; j++) {
        if (lines[j]) return lines[j];
      }
      return '';
    }
    return null;
  }

  /* ---------------- 차량번호 정규화 & 매칭 ---------------- */
  /* 공백·하이픈 제거 + OCR 오인식 보정: 0↔O/Q, 1↔l/I/L, 2↔Z, 5↔S, 8↔B, 6↔G, 라↔리 */
  function plateKey(s) {
    var t = String(s || '');
    if (t.normalize) t = t.normalize('NFKC');
    t = t.toUpperCase().replace(/[^0-9A-Z가-힣]/g, '');
    t = t.replace(/[OQ]/g, '0').replace(/[IL]/g, '1').replace(/Z/g, '2').replace(/S/g, '5').replace(/B/g, '8').replace(/G/g, '6');
    t = t.replace(/리/g, '라');
    return t;
  }
  function lev(a, b) {
    a = String(a); b = String(b);
    var n = a.length, m = b.length, d = [], i, j;
    for (i = 0; i <= n; i++) d[i] = [i];
    for (j = 0; j <= m; j++) d[0][j] = j;
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return d[n][m];
  }
  /* 텍스트(또는 차량번호 후보)에서 등록 차량 찾기: 정규화 완전일치 → 유사도 보정 */
  function matchVehicle(text, vehicles) {
    if (!text) return null;
    var vehiclesArr = vehicles || [];
    var flat = plateKey(text);
    var best = null;
    vehiclesArr.forEach(function (v) {
      var k = plateKey(v.vehicleNo); if (!k) return;
      if (flat.indexOf(k) >= 0) { if (!best || k.length > best.k.length) best = { v: v, k: k, exact: true, d: 0 }; }
    });
    if (best) return best;
    // 후보 토큰(번호판 모양) 추출 후 편집거리 보정
    var src = String(text).replace(/[\s\-]/g, ' ');
    var tokens = src.match(/\d{1,3}\s*[가-힣]\s*\d{2,3}\s*\d{2,4}|\d{1,3}\s*[가-힣]{1,2}\s*\d{4}|[가-힣]{2}\s*\d{2}\s*[가-힣]\s*\d{4}/g) || [];
    if (String(text).length <= 26) tokens.push(String(text));
    var fuzzy = null;
    tokens.forEach(function (tok) {
      var tk = plateKey(tok); if (tk.length < 5) return;
      vehiclesArr.forEach(function (v) {
        var k = plateKey(v.vehicleNo); if (!k) return;
        if (Math.abs(tk.length - k.length) > 1) return;
        var dist = lev(tk, k);
        var lim = k.length >= 7 ? 2 : 1;
        if (dist <= lim && (!fuzzy || dist < fuzzy.d)) fuzzy = { v: v, k: k, exact: false, d: dist };
      });
    });
    return fuzzy;
  }
  function findVehicle(text, vehicles) {
    var m = matchVehicle(text, vehicles);
    return m ? m.v : null;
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

  /* ---------------- 2) 과태료·범칙금 고지서 파서 (여러 장 병합 텍스트용) ---------------- */
  var FINE_KEYWORDS = ['속도위반', '신호위반', '주정차위반', '주정차', '안전운전불이행', '안전운전 불이행', '안전모', '무면허운전', '무면허',
    '중앙선침범', '중앙선 침범', '보행자보호의무', '보행자 보호', '끼어들기', '통행금지', '제한속도', '불법구조변경', '구조변경', '유상운송',
    '지정차로', '차로준수', '차로 준수', '차로위반', '차로 위반', '좌회전금지', '유턴', '어린이보호구역', '횡단보도', '정차', '과속'];

  function parseFine(text, ctx) {
    ctx = ctx || {};
    var vehicles = ctx.vehicles || [];
    var raw = normSpaces(text);
    var lines = raw.split('\n').map(cleanLine).filter(function (s) { return s.length > 0; });
    var flat = raw.replace(/\s+/g, '');

    // ---- 차량번호: '위반차량' 라벨 값 우선 → 전체 텍스트 정규화 매칭 ----
    var plateHint = labelValue(raw, /위\s*반\s*차\s*량|차\s*량\s*번\s*호|차\s*번\s*호/) || '';
    var vm = matchVehicle(plateHint, vehicles) || matchVehicle(raw, vehicles);
    var veh = vm ? vm.v : null;
    var vehicleNo = veh ? veh.vehicleNo : '';
    if (!veh) {
      var pm = (plateHint || flat).replace(/\s+/g, '').match(/(\d{1,3}[가-힣][가-힣]?\d{4}|[가-힣]{2}\d{2}[가-힣]\d{4})/);
      if (pm) vehicleNo = pm[1];
    }

    // ---- 위반일시 ----
    var vDate = null, vTime = '';
    var whenVal = labelValue(raw, /위\s*반\s*일\s*시|위\s*반\s*일\s*자|단\s*속\s*일\s*시|위\s*반\s*날\s*짜/);
    if (whenVal && parseDateStr(whenVal)) {
      vDate = parseDateStr(whenVal); vTime = parseTimeStr(whenVal);
    }
    if (!vDate) {
      // '위반' 단어가 있는 줄 중 날짜+시각이 있는 줄
      for (var i = 0; i < lines.length; i++) {
        if (/위반|단속/.test(lines[i]) && parseDateStr(lines[i])) {
          vDate = parseDateStr(lines[i]); vTime = parseTimeStr(lines[i].replace(/(20\d{2}\s*[년.\-\/]\s*\d{1,2}\s*[월.\-\/]\s*\d{1,2}\s*일?)/, '')); break;
        }
      }
    }
    if (!vDate) {
      // 시각(시/분 또는 :)이 붙은 날짜가 전체 텍스트에 하나뿐이면 그것을 위반일시로
      var cand = [], reD = /(20\d{2})\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})\s*일?\s*(\d{1,2}\s*(?:시|:)\s*\d{0,2}\s*분?)/g, mm;
      while ((mm = reD.exec(raw))) { cand.push({ s: mm[0], iso: isoFromYMD(mm[1], mm[2], mm[3]), tm: parseTimeStr(mm[4]) }); }
      if (cand.length) { vDate = cand[0].iso; vTime = cand[0].tm || ''; }
    }

    // ---- 납부기한 (사전납부 기한) ----
    var dueVal = labelValue(raw, /사\s*전\s*납\s*부\s*기\s*한|납\s*부\s*기\s*한|납\s*기\s*일|납\s*부\s*마\s*감/);
    var dueDate = dueVal ? parseDateStr(dueVal) : null;

    // ---- 금액 (사전납부 금액 우선, 없으면 고지금액/납부금액/과태료) ----
    var amount = 0;
    var amtVal = labelValue(raw, /사\s*전\s*납\s*부\s*금\s*액|납\s*부\s*금\s*액|고\s*지\s*금\s*액|과\s*태\s*료\s*금\s*액|납\s*부\s*할\s*금\s*액|총\s*금\s*액/);
    if (amtVal) {
      var as0 = extractAmounts(amtVal).filter(function (a) { return a.value >= 1000; });
      if (as0.length) amount = as0[0].value;
    }
    if (!amount) {
      var amtKeys = /(사전납부|고지금액|납부금액|과태료|범칙금|총액|납부할|부과)/;
      for (var j = 0; j < lines.length && !amount; j++) {
        if (!amtKeys.test(lines[j])) continue;
        var as1 = extractAmounts(lines[j]);
        if (as1.length) amount = as1[as1.length - 1].value;
      }
    }
    if (!amount) {
      var all = extractAmounts(raw).filter(function (a) { return a.value >= 10000; });
      if (all.length) amount = all[0].value;
    }

    // ---- 위반내용 ----
    var desc = '';
    var descVal = labelValue(raw, /위\s*반\s*내\s*용/);
    if (descVal) desc = descVal.replace(/\s+/g, ' ').replace(/^[\s:：\-]+/, '').trim();
    // 라벨 값에 다른 라벨이 붙어 나온 경우 정리
    desc = desc.replace(/\s*(적용\s*법조|위반\s*장소|위반\s*일시|일련\s*번호).*$/, '').trim();
    if (!desc || desc.length < 2) {
      desc = '';
      var flatNoSp = flat.replace(/\s/g, '');
      for (var k = 0; k < FINE_KEYWORDS.length; k++) { if (flatNoSp.indexOf(FINE_KEYWORDS[k].replace(/\s/g, '')) >= 0) { desc = FINE_KEYWORDS[k]; break; } }
    }
    if (!desc) desc = '';

    // ---- 위반장소 ----
    var locVal = labelValue(raw, /위\s*반\s*장\s*소|단\s*속\s*장\s*소|위\s*반\s*지\s*점/);
    var location = locVal ? locVal.replace(/\s+/g, ' ').replace(/\s*(적용\s*법조|위반\s*내용|일련\s*번호).*$/, '').trim() : '';

    // ---- 고지서번호 / 일련번호 / 납부자 ----
    var noVal = labelValue(raw, /고\s*지\s*서\s*번\s*호|전\s*자\s*납\s*부\s*번\s*호|납\s*부\s*번\s*호/);
    var noticeNo = '';
    if (noVal) {
      var n1 = noVal.replace(/\s+/g, '').replace(/[Oo]/g, '0').replace(/[lI]/g, '1');
      var nm = n1.match(/[0-9][0-9\-]{8,}[0-9]/);
      noticeNo = nm ? nm[0] : n1.slice(0, 40);
    }
    if (!noticeNo) {
      var f2 = flat.replace(/[Oo]/g, '0').replace(/[lI]/g, '1');
      var nm2 = f2.match(/\d{4}-\d{4}-\d-\d{3}-\d{6}-\d/);
      if (nm2) noticeNo = nm2[0];
    }
    var serialVal = labelValue(raw, /일\s*련\s*번\s*호|사\s*건\s*번\s*호/);
    var serialNo = serialVal ? (serialVal.replace(/\s+/g, '').match(/[0-9A-Z][0-9A-Z\-]{8,}/i) || [''])[0] : '';
    var payerVal = labelValue(raw, /납\s*부\s*자(?!\s*용)/);
    var payerName = payerVal ? payerVal.replace(/\s+/g, ' ').trim() : '';
    if (payerName && /용\s*\)?$/.test(payerName)) payerName = '';

    // ---- 위반 시점 임차인 매칭 ----
    var matched = null, matchNote = '';
    if (veh && vDate) {
      var cs = veh.contracts || [];
      matched = cs.filter(function (c) { return c.start && c.start <= vDate && (!c.end || c.end >= vDate); })[0] || null;
      if (!matched) {
        if (!cs.length) matchNote = '계약 이력 없음';
        else if (vDate < cs[0].start) matchNote = '첫 계약 시작일(' + cs[0].start + ') 이전 위반';
        else matchNote = '해당 일시 운행 계약 없음';
      }
    } else if (!veh) matchNote = '등록 차량과 매칭되지 않음 — 차량을 직접 선택하세요';
    else if (!vDate) matchNote = '위반일시를 확인하면 임차인을 자동 매칭합니다';

    var violationAt = vDate ? (vDate + (vTime ? ' ' + vTime : '')) : '';
    return {
      vehicleId: veh ? veh.id : null, vehicleNo: vehicleNo, vehicleMatched: !!veh, vehicleHint: plateHint,
      violationAt: violationAt, vDate: vDate || '', vTime: vTime,
      amount: amount, description: desc, location: location,
      dueDate: dueDate || '', noticeNo: noticeNo, serialNo: serialNo, payerName: payerName,
      matchedName: matched ? matched.customer : '', matchedPhone: matched ? (matched.phone || '') : '',
      matchedContractId: matched ? matched.id : null, matchNote: matchNote, raw: raw
    };
  }

  /* ---------------- 3) 계약서(A4 서명본) 사진 파서 ---------------- */
  /* 계약서 라벨은 한 글자씩 띄어 인쇄되는 경우가 많아 \s* 로 매칭한다. */
  function parseContract(text, ctx) {
    ctx = ctx || {};
    var vehicles = ctx.vehicles || [];
    var raw = normSpaces(text);
    if (raw.normalize) raw = raw.normalize('NFKC');
    var flat = raw.replace(/\s+/g, '');

    var plateVal = labelValue(raw, /차\s*량\s*번\s*호/) || '';
    var vm = matchVehicle(plateVal, vehicles) || matchVehicle(raw, vehicles);
    var vehicleNo = vm ? (vm.v ? vm.v.vehicleNo : vm.vehicleNo) : '';
    if (!vehicleNo) {
      var pm = (plateVal || flat).replace(/\s+/g, '').match(/(\d{1,3}[가-힣][가-힣]?\d{4}|[가-힣]{2}\d{2}[가-힣]\d{4})/);
      if (pm) vehicleNo = pm[1];
    }

    /* 임차인명: '임차인명' 라벨 값 → 서명줄 '임차인 성명 :' → 원장에 있는 고객명 중 본문에 나오는 이름 */
    var NAME_STOP = ['생년월일', '년월일', '주소지', '운전면허', '휴대전화', '비상연락', '연락처', '임차인', '임대인', '성명', '보험종류', '보험한도', '연령특약', '대여차종', '차대번호', '차량번호', '대여금액', '임차인명', '계약일자', '지급장비', '대여료', '주민번호'];
    function pickName(s) {
      var toks = String(s || '').split(/\s+/);
      for (var i = 0; i < toks.length; i++) {
        var tk = toks[i].replace(/[^가-힣]/g, '');
        if (tk.length >= 2 && tk.length <= 4 && NAME_STOP.indexOf(tk) < 0 && /^[가-힣]{2,4}$/.test(toks[i].trim())) return tok2(tk);
      }
      return '';
    }
    function tok2(x) { return x; }
    var nameVal = labelValue(raw, /임\s*차\s*인\s*명/) || '';
    var customer = pickName(nameVal.replace(/^[\s:：\-]+/, ''));
    if (!customer) {
      var sm = raw.match(/임\s*차\s*인\s*성\s*명\s*[:：]?\s*([가-힣]{2,5})/);
      if (sm && NAME_STOP.indexOf(sm[1]) < 0) customer = sm[1];
    }
    if (!customer) {
      for (var vi = 0; vi < vehicles.length; vi++) {
        var cn = (vehicles[vi].customer || '').replace(/\s/g, '');
        if (cn && cn.length >= 2 && flat.indexOf(cn) >= 0) { customer = cn; break; }
      }
    }

    // 연락처
    var telVal = labelValue(raw, /휴\s*대\s*전\s*화|연\s*락\s*처/) || '';
    var pm2 = (telVal.replace(/[^0-9]/g, '').match(/01[016789]\d{3,4}\d{4}/) || (raw.replace(/[^0-9]/g, '').match(/01[016789]\d{3,4}\d{4}/) || []))[0] || '';
    var phone = pm2 ? (pm2.slice(0, 3) + '-' + pm2.slice(3, pm2.length - 4) + '-' + pm2.slice(-4)) : '';

    // 계약 방식 (계약서 양식에 없으면 기존 차량 값을 유지, 신규는 렌탈 기본)
    var planType = '';
    var planVal = labelValue(raw, /계\s*약\s*방\s*식/) || '';
    if (/리스/.test(planVal)) planType = '리스';
    else if (/렌\s*탈/.test(planVal)) planType = '렌탈';
    if (!planType && vm && vm.v && vm.v.planType) planType = vm.v.planType;

    // 기간
    var depVal = labelValue(raw, /출\s*발\s*일\s*시|계\s*약\s*시\s*작\s*일|시\s*작\s*일/) || '';
    var startDate = parseDateStr(depVal) || '';
    var arrVal = labelValue(raw, /도\s*착\s*일\s*시|계\s*약\s*만\s*기\s*일|만\s*기\s*일/) || '';
    var endDate = parseDateStr(arrVal) || '';
    if (startDate && endDate && endDate < startDate) endDate = '';
    if (!startDate) {
      var d0 = raw.match(/(?:출발|시작)[^\n]{0,20}?(20\d{2})\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})\s*일?/);
      if (d0) startDate = isoFromYMD(d0[1], d0[2], d0[3]) || '';
    }

    // 금액 (대여금액 = 월 30일 기준 / 대여료 합계)
    var rentVal = labelValue(raw, /대\s*여\s*금\s*액|대\s*여\s*료\s*합\s*계|월\s*대\s*여\s*료|월\s*요\s*금/) || '';
    var monthly = 0;
    var amts = extractAmounts(rentVal).filter(function (a) { return a.value >= 10000; });
    if (amts.length) monthly = amts[0].value;
    if (!monthly) {
      var amts2 = extractAmounts(raw).filter(function (a) { return a.value >= 50000 && a.value <= 5000000; });
      if (amts2.length) monthly = amts2[0].value;
    }
    var monthDays = (ctx.settings && Number(ctx.settings.monthDays)) || 30;
    var dailyRate = monthly ? Math.round(monthly / monthDays) : 0;

    // 기타 참고
    var vinVal = labelValue(raw, /차\s*대\s*번\s*호/) || '';
    var vin = (vinVal.replace(/\s+/g, '').match(/[A-Z0-9]{8,20}/i) || [''])[0];
    var addrVal = labelValue(raw, /주\s*소\s*지/) || '';
    if (NAME_STOP.indexOf(addrVal.trim()) >= 0 || /^(번호|운전면허|비상연락)$/.test(addrVal.trim())) addrVal = '';
    var licVal = labelValue(raw, /운\s*전\s*면\s*허\s*번\s*호/) || '';

    return {
      vehicleId: vm && vm.v ? vm.v.id : null, vehicleNo: vehicleNo, vehicleMatched: !!(vm && vm.v),
      customer: customer, phone: phone, planType: planType || '렌탈',
      startDate: startDate, endDate: endDate, monthly: monthly, dailyRate: dailyRate,
      vin: vin, address: addrVal, licenseNo: licVal.replace(/[^0-9\-]/g, ''),
      raw: raw
    };
  }

  root.MMOcr = {
    ocrFile: ocrFile, ocrFiles: ocrFiles, preprocess: preprocess,
    parseDeposits: parseDeposits, parseFine: parseFine, parseContract: parseContract,
    _util: { extractDates: extractDates, extractAmounts: extractAmounts, plateKey: plateKey, matchVehicle: matchVehicle, labelValue: labelValue, parseDateStr: parseDateStr, parseTimeStr: parseTimeStr }
  };
})(window);
