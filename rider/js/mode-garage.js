

(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module && module.exports) {
    module.exports = factory();
  } else if (root) {
    root.TourModeGarage = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';

  

  var UI_RULES = Object.freeze({
    minTouchPx: 48,          
    minTouchFloorPx: 44,     
    modeTabMinHeightPx: 48,  
    sheetHeader: Object.freeze({
      closeButtonPosition: 'top-center', 
      opaque: true,                      
      sticky: true,
      closeButtonPx: 48,
      androidBackCloses: true            
    }),
    capsuleScales: Object.freeze({ small: 0.78, medium: 1.0, large: 1.28 })
  });

  

  var MODE_CASUAL = 'casual';
  var MODE_DELIVERY = 'delivery';
  
  var MODE_IDS = Object.freeze([MODE_CASUAL, MODE_DELIVERY]);

  var MODE_META = Object.freeze({
    casual: Object.freeze({
      id: 'casual',
      label: '라이더',
      shortLabel: '일반',
      side: 'left',
      order: 0,
      primary: true,
      defaultPresetId: 'hobby',
      tagline: '투어 · 취미 바이크 · 카페 스탬프'
    }),
    delivery: Object.freeze({
      id: 'delivery',
      label: '전업 라이더',
      shortLabel: '배달',
      side: 'right',
      order: 1,
      primary: false,
      defaultPresetId: 'work',
      tagline: '배달 · 업무용 스쿠터 · 정산'
    })
  });

  function isMode(mode) {
    return mode === MODE_CASUAL || mode === MODE_DELIVERY;
  }

  function autoPresetFor(mode) {
    return isMode(mode) ? MODE_META[mode].defaultPresetId : MODE_META[MODE_CASUAL].defaultPresetId;
  }

  

  var GARAGE_SLOTS = Object.freeze(['bike', 'box', 'outfit', 'helmet', 'shoes']);

  
  var HOBBY_BIKE_IDS = Object.freeze([
    'bike_street_naked', 'bike_sport_superbike', 'bike_touring_gt',
    'bike_adventure_dual', 'bike_classic_cafe', 'bike_mid_cruiser'
  ]);
  
  var HOBBY_BOX_IDS = Object.freeze([
    'box_black_alu_top', 'box_silver_alu_top', 'box_monoblack_slim', 'box_touring_trilogy_set'
  ]);
  var HOBBY_TOPBOX_IDS = Object.freeze([
    'box_black_alu_top', 'box_silver_alu_top', 'box_monoblack_slim', 'box_touring_trilogy_set'
  ]);
  
  var WORK_BIKE_IDS = Object.freeze(['bike_work_scooter']);
  var WORK_BOX_IDS = Object.freeze(['box_matte_black_100l', 'box_gold', 'box_black_soft', 'box_silver_alu']);

  var ITEM_LABELS = Object.freeze({
    bike_street_naked: '스트리트 네이키드',
    bike_sport_superbike: '스포츠 슈퍼바이크',
    bike_touring_gt: '투어링 GT',
    bike_adventure_dual: '어드벤처 듀얼퍼포즈',
    bike_classic_cafe: '클래식 카페레이서',
    bike_mid_cruiser: '미드 크루저',
    box_black_alu_top: '블랙 알루미늄 탑박스 45L',
    box_silver_alu_top: '실버 알루미늄 탑박스 45L',
    box_monoblack_slim: '모노블랙 슬림 탑박스',
    box_touring_trilogy_set: '투어링 삼박스 풀세트',
    bike_work_scooter: '업무용 스쿠터',
    box_matte_black_100l: '매트 블랙 배달통 100L',
    box_gold: '골드 배달통',
    box_black_soft: '블랙 소프트 배달통',
    box_silver_alu: '실버 알루미늄 배달통',
    suit_touring_adventure: '투어링 어드벤처 수트',
    outfit_techwear_shell: '테크웨어 셸',
    helmet_modular_touring: '모듈러 투어링 헬멧',
    helm_open_black: '오픈페이스 블랙 헬멧',
    boots_touring_highcut: '투어링 하이컷 부츠',
    shoes_work_boots: '워크 부츠'
  });

  var DEFAULT_GARAGE_PRESETS = Object.freeze({
    hobby: Object.freeze({
      id: 'hobby',
      label: '취미용',
      mode: MODE_CASUAL,
      items: Object.freeze({
        bike: 'bike_touring_gt',
        box: 'box_touring_trilogy_set',
        outfit: 'suit_touring_adventure',
        helmet: 'helmet_modular_touring',
        shoes: 'boots_touring_highcut'
      })
    }),
    work: Object.freeze({
      id: 'work',
      label: '업무용',
      mode: MODE_DELIVERY,
      items: Object.freeze({
        bike: 'bike_work_scooter',
        box: 'box_matte_black_100l',
        outfit: 'outfit_techwear_shell',
        helmet: 'helm_open_black',
        shoes: 'shoes_work_boots'
      })
    })
  });

  function cloneItems(items) {
    var out = {};
    if (!items || typeof items !== 'object') return out;
    GARAGE_SLOTS.forEach(function (slot) {
      if (typeof items[slot] === 'string') out[slot] = items[slot];
    });
    return out;
  }

  function clonePreset(p) {
    return {
      id: p.id,
      label: p.label,
      mode: isMode(p.mode) ? p.mode : MODE_CASUAL,
      items: cloneItems(p.items)
    };
  }

  function defaultInventory(presets) {
    var seen = {};
    var list = [];
    function push(id) {
      if (typeof id === 'string' && id && !seen[id]) {
        seen[id] = true;
        list.push(id);
      }
    }
    HOBBY_BIKE_IDS.forEach(push);
    HOBBY_BOX_IDS.forEach(push);
    WORK_BIKE_IDS.forEach(push);
    WORK_BOX_IDS.forEach(push);
    Object.keys(presets || {}).forEach(function (k) {
      var items = presets[k] && presets[k].items;
      if (items) GARAGE_SLOTS.forEach(function (slot) { push(items[slot]); });
    });
    return list;
  }

  

  function createModeGarageState(opts) {
    var o = opts || {};
    var mode = isMode(o.mode) ? o.mode : MODE_CASUAL;
    var presets = {};
    Object.keys(DEFAULT_GARAGE_PRESETS).forEach(function (k) {
      presets[k] = clonePreset(DEFAULT_GARAGE_PRESETS[k]);
    });
    if (o.presets && typeof o.presets === 'object') {
      Object.keys(o.presets).forEach(function (k) {
        var src = o.presets[k] || {};
        presets[k] = clonePreset({
          id: k,
          label: typeof src.label === 'string' && src.label ? src.label : k,
          mode: isMode(src.mode) ? src.mode : MODE_CASUAL,
          items: src.items || {}
        });
      });
    }
    var wantedPreset = typeof o.activePresetId === 'string' && presets[o.activePresetId]
      ? o.activePresetId
      : autoPresetFor(mode);
    if (!presets[wantedPreset]) wantedPreset = Object.keys(presets)[0];
    return {
      version: 1,
      mode: mode,
      autoPreset: o.autoPreset !== false,
      activePresetId: wantedPreset,
      presets: presets,
      equipped: cloneItems(presets[wantedPreset] ? presets[wantedPreset].items : null),
      inventory: Array.isArray(o.inventory) ? o.inventory.slice() : defaultInventory(presets),
      updatedAt: typeof o.now === 'number' ? o.now : null
    };
  }

  

  function switchMode(state, nextMode, now) {
    if (!state || !isMode(nextMode)) {
      return { ok: false, code: 'invalid_mode', state: state || null };
    }
    var from = state.mode;
    if (from === nextMode) {
      return {
        ok: true, changed: false, from: from, to: nextMode,
        activePresetId: state.activePresetId,
        presetSwitched: false,
        equipped: cloneItems(state.equipped)
      };
    }
    var inventoryBefore = Array.isArray(state.inventory) ? state.inventory.slice() : [];
    var previousPresetId = state.activePresetId;
    var presetSwitched = false;
    state.mode = nextMode;
    if (state.autoPreset) {
      var targetPresetId = autoPresetFor(nextMode);
      if (state.presets && state.presets[targetPresetId]) {
        state.activePresetId = targetPresetId;
        state.equipped = cloneItems(state.presets[targetPresetId].items);
        presetSwitched = previousPresetId !== targetPresetId;
      }
    }
    state.inventory = inventoryBefore; 
    state.updatedAt = typeof now === 'number' ? now : (state.updatedAt || null);
    return {
      ok: true,
      changed: true,
      from: from,
      to: nextMode,
      activePresetId: state.activePresetId,
      previousPresetId: previousPresetId,
      presetSwitched: presetSwitched,
      equipped: cloneItems(state.equipped)
    };
  }

   
  function setAutoPreset(state, enabled) {
    if (!state) return { ok: false, code: 'no_state' };
    state.autoPreset = !!enabled;
    return { ok: true, autoPreset: state.autoPreset };
  }

   
  function selectPreset(state, presetId, now) {
    if (!state || !state.presets || !state.presets[presetId]) {
      return { ok: false, code: 'unknown_preset', presetId: presetId };
    }
    state.activePresetId = presetId;
    state.equipped = cloneItems(state.presets[presetId].items);
    state.updatedAt = typeof now === 'number' ? now : (state.updatedAt || null);
    return {
      ok: true,
      activePresetId: presetId,
      equipped: cloneItems(state.equipped),
      preset: clonePreset(state.presets[presetId])
    };
  }

   
  function savePresetItems(state, presetId, items, now) {
    if (!state || !state.presets || !state.presets[presetId]) {
      return { ok: false, code: 'unknown_preset' };
    }
    var clean = cloneItems(items);
    if (!Object.keys(clean).length) return { ok: false, code: 'empty_preset' };
    state.presets[presetId] = clonePreset({
      id: presetId,
      label: state.presets[presetId].label,
      mode: state.presets[presetId].mode,
      items: clean
    });
    if (state.activePresetId === presetId) state.equipped = cloneItems(clean);
    state.updatedAt = typeof now === 'number' ? now : (state.updatedAt || null);
    return { ok: true, preset: clonePreset(state.presets[presetId]) };
  }

  function presetFitsMode(preset) {
    if (!preset || !preset.items) return false;
    var hasBox = typeof preset.items.box === 'string';
    var hasBike = typeof preset.items.bike === 'string';
    if (!hasBox || !hasBike) return false;
    if (preset.mode === MODE_CASUAL) {
      return HOBBY_BIKE_IDS.indexOf(preset.items.bike) !== -1 && HOBBY_TOPBOX_IDS.indexOf(preset.items.box) !== -1;
    }
    if (preset.mode === MODE_DELIVERY) {
      return WORK_BIKE_IDS.indexOf(preset.items.bike) !== -1 && WORK_BOX_IDS.indexOf(preset.items.box) !== -1;
    }
    return false;
  }

   
  function getModeBarModel(state) {
    var current = state && isMode(state.mode) ? state.mode : MODE_CASUAL;
    var items = MODE_IDS.slice().sort(function (a, b) {
      return MODE_META[a].order - MODE_META[b].order;
    }).map(function (id) {
      var m = MODE_META[id];
      return {
        id: id,
        label: m.label,
        shortLabel: m.shortLabel,
        side: m.side,
        order: m.order,
        primary: m.primary,
        selected: id === current,
        minHeightPx: UI_RULES.modeTabMinHeightPx,
        ariaPressed: id === current,
        ariaLabel: m.label + ' 모드' + (id === current ? ' 선택됨' : '')
      };
    });
    return {
      layout: 'split-2',
      widthPercent: { casual: 50, delivery: 50 },
      minTouchPx: UI_RULES.modeTabMinHeightPx,
      items: items
    };
  }

  var MODE_GARAGE_STORAGE_KEY = 'mr_mode_garage_v1';

  function saveModeGarageState(state, storage) {
    var st = storage || getDefaultStorage();
    if (!st || !state) return { ok: false, code: 'no_storage' };
    try {
      st.setItem(MODE_GARAGE_STORAGE_KEY, JSON.stringify(state));
      return { ok: true, key: MODE_GARAGE_STORAGE_KEY };
    } catch (e) {
      return { ok: false, code: 'storage_error' };
    }
  }

  function loadModeGarageState(storage, opts) {
    var st = storage || getDefaultStorage();
    if (!st) return createModeGarageState(opts);
    try {
      var raw = st.getItem(MODE_GARAGE_STORAGE_KEY);
      if (!raw) return createModeGarageState(opts);
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return createModeGarageState(opts);
      return createModeGarageState({
        mode: isMode(parsed.mode) ? parsed.mode : MODE_CASUAL,
        autoPreset: parsed.autoPreset !== false,
        activePresetId: typeof parsed.activePresetId === 'string' ? parsed.activePresetId : undefined,
        presets: parsed.presets && typeof parsed.presets === 'object' ? parsed.presets : undefined,
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory : undefined,
        now: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined
      });
    } catch (e) {
      return createModeGarageState(opts);
    }
  }

  

  var RPM_POLICY = Object.freeze({
    unit: 'RPM',
    ratePerKm: 1,                  
    eligibleModes: Object.freeze([MODE_CASUAL, MODE_DELIVERY]),
    maxSpeedKmh: 140,              
    teleportKmh: 300,              
    teleportMinMeters: 2000,       
    teleportMaxWindowMs: 5000,
    maxAccuracyM: 50,              
    maxSegmentGapMs: 120000,       
    minSegmentMeters: 3,           
    dailyCapRpm: 300,              
    kstOffsetMs: 9 * 60 * 60 * 1000,
    refundable: false,
    cashOutAllowed: false,
    cashValueKRW: 0,               
    companyCashOutKRW: 0           
  });

  var RPM_STORAGE_KEY = 'mr_rpm_ledger_v1';

  function getDefaultStorage() {
    try {
      if (typeof globalThis !== 'undefined' && globalThis.localStorage) return globalThis.localStorage;
      if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    } catch (e) {   }
    return null;
  }

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function round(v, digits) {
    var p = Math.pow(10, digits);
    return Math.round(v * p) / p;
  }

  function toMs(t) {
    if (isNum(t)) return t;
    if (typeof t === 'string' && t) {
      var parsed = Date.parse(t);
      return isNaN(parsed) ? NaN : parsed;
    }
    if (t instanceof Date) return t.getTime();
    return NaN;
  }

   
  function haversineMeters(lat1, lng1, lat2, lng2) {
    var R = 6371008.8;
    var toRad = Math.PI / 180;
    var p1 = lat1 * toRad;
    var p2 = lat2 * toRad;
    var dp = (lat2 - lat1) * toRad;
    var dl = (lng2 - lng1) * toRad;
    var h = Math.sin(dp / 2) * Math.sin(dp / 2) +
      Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

   
  function kstDateString(ts) {
    var ms = toMs(ts);
    if (!isNum(ms)) return null;
    return new Date(ms + RPM_POLICY.kstOffsetMs).toISOString().slice(0, 10);
  }

  function createRpmLedger(opts) {
    var o = opts || {};
    return {
      version: 1,
      day: null,
      dayKmM: 0,
      dayRpm: 0,
      totalKmM: 0,
      totalRpm: 0,
      dailyCapRpm: isNum(o.dailyCapRpm) && o.dailyCapRpm >= 0 ? Math.floor(o.dailyCapRpm) : RPM_POLICY.dailyCapRpm,
      anchor: null,
      entries: [],
      cashOutKRW: 0,
      companyCashOutKRW: 0,
      nextEntryId: 1
    };
  }

   
  function ensureRpmDay(ledger, ts) {
    var day = kstDateString(ts);
    if (!day) return false;
    if (ledger.day !== day) {
      ledger.day = day;
      ledger.dayKmM = 0;
      ledger.dayRpm = 0;
      return true;
    }
    return false;
  }

  function rpmResult(ledger, base) {
    var out = base || {};
    out.day = ledger.day;
    out.dayKmM = round(ledger.dayKmM, 2);
    out.dayRpm = ledger.dayRpm;
    out.dayCapRpm = ledger.dailyCapRpm;
    out.totalRpm = ledger.totalRpm;
    out.totalKmM = round(ledger.totalKmM, 2);
    out.cashOutKRW = 0;
    out.companyCashOutKRW = 0;
    return out;
  }

  

  function ingestGpsPoint(ledger, point, opts) {
    var o = opts || {};
    var mode = isMode(o.mode) ? o.mode : MODE_CASUAL;
    if (!ledger || !point) {
      return { ok: false, code: 'invalid_point', addedRpm: 0, addedMeters: 0 };
    }
    var lat = Number(point.lat);
    var lng = Number(point.lng);
    var t = toMs(point.t != null ? point.t : point.measuredAt);
    var accuracyM = point.accuracyM == null ? null : Number(point.accuracyM);
    var reportedSpeed = point.speedKmh == null ? null : Number(point.speedKmh);

    if (!isNum(lat) || !isNum(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || !isNum(t)) {
      return rpmResult(ledger, { ok: false, code: 'invalid_point', addedRpm: 0, addedMeters: 0 });
    }
    if (accuracyM != null && isNum(accuracyM) && accuracyM > RPM_POLICY.maxAccuracyM) {
      return rpmResult(ledger, { ok: false, code: 'accuracy_poor', addedRpm: 0, addedMeters: 0, accuracyM: accuracyM });
    }

    ensureRpmDay(ledger, t);

    if (!ledger.anchor) {
      ledger.anchor = { lat: lat, lng: lng, t: t };
      return rpmResult(ledger, { ok: true, code: 'anchor_set', addedRpm: 0, addedMeters: 0 });
    }

    var a = ledger.anchor;
    var dt = t - a.t;
    if (dt <= 0) {
      return rpmResult(ledger, { ok: false, code: 'time_not_increasing', addedRpm: 0, addedMeters: 0 });
    }
    var distM = haversineMeters(a.lat, a.lng, lat, lng);

    
    if (dt > RPM_POLICY.maxSegmentGapMs) {
      ledger.anchor = { lat: lat, lng: lng, t: t };
      return rpmResult(ledger, { ok: false, code: 'gap_resync', addedRpm: 0, addedMeters: 0 });
    }

    var computedKmh = (distM / 1000) / (dt / 3600000);

    
    if (computedKmh > RPM_POLICY.teleportKmh ||
      (distM >= RPM_POLICY.teleportMinMeters && dt <= RPM_POLICY.teleportMaxWindowMs)) {
      ledger.anchor = { lat: lat, lng: lng, t: t };
      return rpmResult(ledger, {
        ok: false, code: 'teleport', addedRpm: 0, addedMeters: 0,
        distanceM: round(distM, 1), speedKmh: round(computedKmh, 1)
      });
    }

    var effKmh = computedKmh;
    if (reportedSpeed != null && isNum(reportedSpeed) && reportedSpeed > effKmh) effKmh = reportedSpeed;

    
    if (effKmh > RPM_POLICY.maxSpeedKmh) {
      ledger.anchor = { lat: lat, lng: lng, t: t };
      return rpmResult(ledger, {
        ok: false, code: 'speed_over_140', addedRpm: 0, addedMeters: 0,
        distanceM: round(distM, 1), speedKmh: round(effKmh, 1)
      });
    }

    
    if (distM < RPM_POLICY.minSegmentMeters) {
      return rpmResult(ledger, {
        ok: true, code: 'below_min_segment', addedRpm: 0, addedMeters: 0, speedKmh: round(effKmh, 1)
      });
    }

    ledger.anchor = { lat: lat, lng: lng, t: t };
    ledger.dayKmM += distM;
    ledger.totalKmM += distM;

    var earnedWholeKm = Math.floor(ledger.dayKmM / 1000); 
    var rawDelta = Math.max(0, earnedWholeKm - ledger.dayRpm);
    var room = Math.max(0, ledger.dailyCapRpm - ledger.dayRpm); 
    var delta = Math.min(rawDelta, room);
    var capped = rawDelta > room;

    var entry = null;
    if (delta > 0) {
      ledger.dayRpm += delta;
      ledger.totalRpm += delta;
      entry = {
        id: 'rpm_' + ledger.nextEntryId,
        ts: t,
        day: ledger.day,
        km: delta,
        rpm: delta,
        mode: mode,
        kind: 'km_rpm',
        cashValueKRW: 0
      };
      ledger.nextEntryId += 1;
      ledger.entries.push(entry);
    }

    return rpmResult(ledger, {
      ok: true,
      code: capped ? 'ok_daily_cap' : 'ok',
      addedRpm: delta,
      addedMeters: round(distM, 2),
      speedKmh: round(effKmh, 1),
      capped: capped,
      entry: entry
    });
  }

   
  function ingestGpsPoints(ledger, points, opts) {
    var list = Array.isArray(points) ? points : [];
    var summary = { ok: true, addedRpm: 0, addedMeters: 0, accepted: 0, rejected: [], codes: {} };
    for (var i = 0; i < list.length; i += 1) {
      var r = ingestGpsPoint(ledger, list[i], opts);
      if (r.addedRpm) summary.addedRpm += r.addedRpm;
      if (r.addedMeters) summary.addedMeters += r.addedMeters;
      if (r.ok) summary.accepted += 1; else summary.rejected.push({ index: i, code: r.code });
      summary.codes[r.code] = (summary.codes[r.code] || 0) + 1;
    }
    summary.addedMeters = round(summary.addedMeters, 2);
    summary.dayRpm = ledger.dayRpm;
    summary.totalRpm = ledger.totalRpm;
    summary.cashOutKRW = 0;
    return summary;
  }

  function getRpmSummary(ledger) {
    if (!ledger) return null;
    var a = ledger.anchor;
    return {
      day: ledger.day,
      dayKm: round(ledger.dayKmM / 1000, 2),
      dayRpm: ledger.dayRpm,
      dayCapRpm: ledger.dailyCapRpm,
      dayCapRemain: Math.max(0, ledger.dailyCapRpm - ledger.dayRpm),
      totalKm: round(ledger.totalKmM / 1000, 2),
      totalRpm: ledger.totalRpm,
      entries: ledger.entries.length,
      anchorSet: !!a,
      cashOutKRW: 0,
      companyCashOutKRW: 0,
      refundable: false,
      cashOutAllowed: false,
      cashValueKRW: 0
    };
  }

  function saveRpmLedger(ledger, storage) {
    var st = storage || getDefaultStorage();
    if (!st || !ledger) return { ok: false, code: 'no_storage' };
    try {
      st.setItem(RPM_STORAGE_KEY, JSON.stringify(ledger));
      return { ok: true, key: RPM_STORAGE_KEY };
    } catch (e) {
      return { ok: false, code: 'storage_error' };
    }
  }

  function loadRpmLedger(storage) {
    var st = storage || getDefaultStorage();
    var fresh = createRpmLedger();
    if (!st) return fresh;
    try {
      var raw = st.getItem(RPM_STORAGE_KEY);
      if (!raw) return fresh;
      var p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return fresh;
      fresh.day = typeof p.day === 'string' ? p.day : null;
      fresh.dayKmM = isNum(p.dayKmM) ? p.dayKmM : 0;
      fresh.dayRpm = isNum(p.dayRpm) ? p.dayRpm : 0;
      fresh.totalKmM = isNum(p.totalKmM) ? p.totalKmM : 0;
      fresh.totalRpm = isNum(p.totalRpm) ? p.totalRpm : 0;
      fresh.dailyCapRpm = isNum(p.dailyCapRpm) ? p.dailyCapRpm : RPM_POLICY.dailyCapRpm;
      fresh.anchor = p.anchor && isNum(p.anchor.lat) && isNum(p.anchor.lng) && isNum(p.anchor.t) ? p.anchor : null;
      fresh.entries = Array.isArray(p.entries) ? p.entries : [];
      fresh.nextEntryId = isNum(p.nextEntryId) ? p.nextEntryId : fresh.entries.length + 1;
      fresh.cashOutKRW = 0;
      fresh.companyCashOutKRW = 0;
      return fresh;
    } catch (e) {
      return fresh;
    }
  }

  

  var PIN_CATEGORIES = Object.freeze([
    Object.freeze({ id: 'toilet', label: '화장실', icon: 'wc' }),
    Object.freeze({ id: 'parking', label: '주차', icon: 'parking' }),
    Object.freeze({ id: 'entrance', label: '출입구', icon: 'entrance' }),
    Object.freeze({ id: 'caution', label: '주의', icon: 'caution' }),
    Object.freeze({ id: 'other', label: '기타', icon: 'pin' })
  ]);
  var PIN_CATEGORY_IDS = Object.freeze(PIN_CATEGORIES.map(function (c) { return c.id; }));

  var PERSONAL_PIN_POLICY = Object.freeze({
    storage: 'localStorage',
    storageKey: 'mr_personal_pins_v1',
    serverUpload: false,
    serverSentCount: 0,
    sharing: false,
    sharedCount: 0,
    rewardRpm: 0,
    maxMemoLength: 200,
    maxPins: 500,
    latRange: Object.freeze([33.0, 39.0]),   
    lngRange: Object.freeze([124.0, 132.0]),
    note: '개인 핀·메모는 이 기기에서만 보인다. 서버 전송·타인 공유·RPM 적립 모두 0건.'
  });

  function createPinState() {
    return { version: 1, nextId: 1, pins: [] };
  }

  function isPinCategory(id) {
    return PIN_CATEGORY_IDS.indexOf(id) !== -1;
  }

  function pinCategoryLabel(id) {
    for (var i = 0; i < PIN_CATEGORIES.length; i += 1) {
      if (PIN_CATEGORIES[i].id === id) return PIN_CATEGORIES[i].label;
    }
    return '';
  }

  function sanitizeMemo(memo) {
    if (memo == null) return '';
    return String(memo).replace(/\s+/g, ' ').trim().slice(0, PERSONAL_PIN_POLICY.maxMemoLength);
  }

  function validPinCoord(lat, lng) {
    return isNum(lat) && isNum(lng) &&
      lat >= PERSONAL_PIN_POLICY.latRange[0] && lat <= PERSONAL_PIN_POLICY.latRange[1] &&
      lng >= PERSONAL_PIN_POLICY.lngRange[0] && lng <= PERSONAL_PIN_POLICY.lngRange[1];
  }

  

  function addPersonalPin(state, input, now) {
    if (!state || !Array.isArray(state.pins)) return { ok: false, code: 'no_state' };
    var o = input || {};
    if (!isPinCategory(o.category)) return { ok: false, code: 'invalid_category', allowed: PIN_CATEGORY_IDS.slice() };
    var lat = Number(o.lat);
    var lng = Number(o.lng);
    if (!validPinCoord(lat, lng)) return { ok: false, code: 'invalid_coord' };
    if (state.pins.length >= PERSONAL_PIN_POLICY.maxPins) return { ok: false, code: 'pin_limit' };
    var ts = isNum(now) ? now : Date.now();
    var pin = {
      id: 'pin_' + state.nextId,
      category: o.category,
      categoryLabel: pinCategoryLabel(o.category),
      memo: sanitizeMemo(o.memo),
      lat: round(lat, 6),
      lng: round(lng, 6),
      createdAt: ts,
      updatedAt: ts,
      visibility: 'device_only',
      shared: false,
      serverSynced: false,
      rewardRpm: 0
    };
    state.nextId += 1;
    state.pins.push(pin);
    return { ok: true, code: 'ok', pin: pin, rewardRpm: 0, shared: false, serverSent: 0 };
  }

  function getPersonalPin(state, id) {
    if (!state || !Array.isArray(state.pins)) return null;
    for (var i = 0; i < state.pins.length; i += 1) {
      if (state.pins[i].id === id) return state.pins[i];
    }
    return null;
  }

  function updatePersonalPin(state, id, patch, now) {
    var pin = getPersonalPin(state, id);
    if (!pin) return { ok: false, code: 'not_found' };
    var p = patch || {};
    if (p.category != null) {
      if (!isPinCategory(p.category)) return { ok: false, code: 'invalid_category' };
      pin.category = p.category;
      pin.categoryLabel = pinCategoryLabel(p.category);
    }
    if (p.memo != null) pin.memo = sanitizeMemo(p.memo);
    if (p.lat != null || p.lng != null) {
      var lat = p.lat != null ? Number(p.lat) : pin.lat;
      var lng = p.lng != null ? Number(p.lng) : pin.lng;
      if (!validPinCoord(lat, lng)) return { ok: false, code: 'invalid_coord' };
      pin.lat = round(lat, 6);
      pin.lng = round(lng, 6);
    }
    pin.updatedAt = isNum(now) ? now : pin.updatedAt;
    pin.shared = false;
    pin.serverSynced = false;
    pin.rewardRpm = 0;
    return { ok: true, code: 'ok', pin: pin, rewardRpm: 0 };
  }

  function deletePersonalPin(state, id) {
    if (!state || !Array.isArray(state.pins)) return { ok: false, code: 'not_found' };
    for (var i = 0; i < state.pins.length; i += 1) {
      if (state.pins[i].id === id) {
        var removed = state.pins.splice(i, 1)[0];
        return { ok: true, code: 'ok', removed: removed };
      }
    }
    return { ok: false, code: 'not_found' };
  }

   
  function listPersonalPins(state, filter) {
    var f = filter || {};
    var list = (state && Array.isArray(state.pins) ? state.pins : []).filter(function (pin) {
      if (f.category && pin.category !== f.category) return false;
      if (typeof f.query === 'string' && f.query.trim()) {
        var q = f.query.trim().toLowerCase();
        var hay = (pin.memo || '') + ' ' + (pin.categoryLabel || '');
        if (hay.toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    });
    if (f.sort === 'oldest') {
      return list.slice().sort(function (a, b) { return a.createdAt - b.createdAt; });
    }
    return list.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

   
  function savePersonalPins(state, storage) {
    var st = storage || getDefaultStorage();
    if (!st || !state) return { ok: false, code: 'no_storage' };
    try {
      st.setItem(PERSONAL_PIN_POLICY.storageKey, JSON.stringify(state));
      return { ok: true, key: PERSONAL_PIN_POLICY.storageKey, serverSent: 0 };
    } catch (e) {
      return { ok: false, code: 'storage_error' };
    }
  }

  function loadPersonalPins(storage) {
    var st = storage || getDefaultStorage();
    var fresh = createPinState();
    if (!st) return fresh;
    try {
      var raw = st.getItem(PERSONAL_PIN_POLICY.storageKey);
      if (!raw) return fresh;
      var p = JSON.parse(raw);
      if (!p || !Array.isArray(p.pins)) return fresh;
      var state = createPinState();
      state.pins = p.pins.filter(function (pin) {
        return pin && typeof pin.id === 'string' && isPinCategory(pin.category) && validPinCoord(pin.lat, pin.lng);
      }).map(function (pin) {
        return {
          id: pin.id,
          category: pin.category,
          categoryLabel: pinCategoryLabel(pin.category),
          memo: sanitizeMemo(pin.memo),
          lat: round(Number(pin.lat), 6),
          lng: round(Number(pin.lng), 6),
          createdAt: isNum(pin.createdAt) ? pin.createdAt : 0,
          updatedAt: isNum(pin.updatedAt) ? pin.updatedAt : 0,
          visibility: 'device_only',
          shared: false,
          serverSynced: false,
          rewardRpm: 0
        };
      });
      state.nextId = isNum(p.nextId) ? p.nextId : state.pins.length + 1;
      return state;
    } catch (e) {
      return fresh;
    }
  }

   
  function serializePersonalPins(state) {
    return JSON.stringify({
      version: 1,
      exportedAt: null,
      shareable: false,
      serverUpload: false,
      pins: (state && Array.isArray(state.pins) ? state.pins : []).map(function (p) {
        return {
          id: p.id, category: p.category, memo: p.memo,
          lat: p.lat, lng: p.lng, createdAt: p.createdAt, updatedAt: p.updatedAt
        };
      })
    });
  }

  function deserializePersonalPins(json) {
    var fresh = createPinState();
    try {
      var p = JSON.parse(json);
      if (!p || !Array.isArray(p.pins)) return fresh;
      p.pins.forEach(function (item, i) {
        var r = addPersonalPin(fresh, item, isNum(item.createdAt) ? item.createdAt : i);
        if (r.ok) fresh.pins[fresh.pins.length - 1].id = 'pin_' + (fresh.nextId - 1);
      });
      return fresh;
    } catch (e) {
      return fresh;
    }
  }

   
  function sharePersonalPin() {
    return { ok: false, code: 'sharing_disabled', shared: 0, reason: '개인 핀·메모는 기기 전용 — 공유 0건' };
  }

  function syncPersonalPins() {
    return { ok: false, code: 'server_sync_disabled', sent: 0, reason: '개인 핀·메모는 서버 전송 0건' };
  }

  function personalPinReward() {
    return { rpm: 0, cashValueKRW: 0 };
  }

  function personalPinStats(state) {
    var pins = state && Array.isArray(state.pins) ? state.pins : [];
    var byCategory = {};
    PIN_CATEGORY_IDS.forEach(function (id) { byCategory[id] = 0; });
    var shared = 0;
    var serverSynced = 0;
    var reward = 0;
    pins.forEach(function (p) {
      byCategory[p.category] = (byCategory[p.category] || 0) + 1;
      if (p.shared) shared += 1;
      if (p.serverSynced) serverSynced += 1;
      reward += Number(p.rewardRpm) || 0;
    });
    return {
      total: pins.length,
      byCategory: byCategory,
      sharedCount: shared,
      serverSentCount: serverSynced,
      serverUpload: false,
      sharing: false,
      rewardRpm: reward,
      cashValueKRW: 0
    };
  }

  

  return {
    VERSION: VERSION,
    UI_RULES: UI_RULES,

    
    MODE_CASUAL: MODE_CASUAL,
    MODE_DELIVERY: MODE_DELIVERY,
    MODE_IDS: MODE_IDS,
    MODE_META: MODE_META,
    isMode: isMode,
    autoPresetFor: autoPresetFor,
    createModeGarageState: createModeGarageState,
    switchMode: switchMode,
    setAutoPreset: setAutoPreset,
    selectPreset: selectPreset,
    savePresetItems: savePresetItems,
    presetFitsMode: presetFitsMode,
    getModeBarModel: getModeBarModel,
    MODE_GARAGE_STORAGE_KEY: MODE_GARAGE_STORAGE_KEY,
    saveModeGarageState: saveModeGarageState,
    loadModeGarageState: loadModeGarageState,

    
    GARAGE_SLOTS: GARAGE_SLOTS,
    HOBBY_BIKE_IDS: HOBBY_BIKE_IDS,
    HOBBY_BOX_IDS: HOBBY_BOX_IDS,
    HOBBY_TOPBOX_IDS: HOBBY_TOPBOX_IDS,
    WORK_BIKE_IDS: WORK_BIKE_IDS,
    WORK_BOX_IDS: WORK_BOX_IDS,
    ITEM_LABELS: ITEM_LABELS,
    DEFAULT_GARAGE_PRESETS: DEFAULT_GARAGE_PRESETS,

    
    RPM_POLICY: RPM_POLICY,
    RPM_STORAGE_KEY: RPM_STORAGE_KEY,
    haversineMeters: haversineMeters,
    kstDateString: kstDateString,
    createRpmLedger: createRpmLedger,
    ensureRpmDay: ensureRpmDay,
    ingestGpsPoint: ingestGpsPoint,
    ingestGpsPoints: ingestGpsPoints,
    getRpmSummary: getRpmSummary,
    saveRpmLedger: saveRpmLedger,
    loadRpmLedger: loadRpmLedger,

    
    PIN_CATEGORIES: PIN_CATEGORIES,
    PIN_CATEGORY_IDS: PIN_CATEGORY_IDS,
    PERSONAL_PIN_POLICY: PERSONAL_PIN_POLICY,
    createPinState: createPinState,
    addPersonalPin: addPersonalPin,
    getPersonalPin: getPersonalPin,
    updatePersonalPin: updatePersonalPin,
    deletePersonalPin: deletePersonalPin,
    listPersonalPins: listPersonalPins,
    savePersonalPins: savePersonalPins,
    loadPersonalPins: loadPersonalPins,
    serializePersonalPins: serializePersonalPins,
    deserializePersonalPins: deserializePersonalPins,
    sharePersonalPin: sharePersonalPin,
    syncPersonalPins: syncPersonalPins,
    personalPinReward: personalPinReward,
    personalPinStats: personalPinStats
  };
});
