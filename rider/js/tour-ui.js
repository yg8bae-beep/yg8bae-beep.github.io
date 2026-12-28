/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.70 — 투어 모드 UI 통합 (일반·배달 모드 바 · 내 차고 · 74곳 스탬프 ·
 *   개인 핀 · 1km당 RPM · 외부 내비 허브 · 지도 8방향 아바타 · 프로모션 반짝임 · 프리미엄 캡슐)
 *  · 원본 모듈: TourModeGarage(mode-garage.js) · TourCafeStamp(cafe-stamp.js) · TourNaviDeeplink(navi-deeplink.js)
 *  · 비용 0원 · 외부 SDK/키 0 · 개인 핀은 localStorage 전용(공유 0건 · 0 RPM) · 회사 출혈 0원
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var LS_MODE = "mr_mode_garage_v1";
  var LS_RPM = "mr_rpm_ledger_v1";
  var LS_PINS = "mr_personal_pins_v1";
  var LS_STAMP = "mr_cafe_stamp_v1";
  var LS_PROMO = "rider_promo_ack_v2";
  var LS_AVATAR = "rider_map_avatar_v1";

  function TG() { return window.TourModeGarage || null; }
  function CS() { return window.TourCafeStamp || null; }
  function ND() { return window.TourNaviDeeplink || null; }
  function R() { return window.__rider || null; }
  function A() { return (window.__rider && window.__rider.actions) || {}; }
  function toast(m, t) { try { if (R() && R().toast) return R().toast(m, t || ""); } catch (e) {} }
  function sfx(k) { try { if (A().sfx) return A().sfx(k || "tick"); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function lget(k, d) { try { var raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : d; } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function state() { try { return R().getState(); } catch (e) { return {}; } }
  function myPos() { var s = state(); return s && s.myPos ? s.myPos : null; }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function fmtInt(n) { return Math.round(num(n)).toLocaleString("ko-KR"); }
  function fmtKm(m) { var km = num(m) / 1000; return km >= 10 ? km.toFixed(1) : km.toFixed(2); }
  function haversineKm(lat1, lng1, lat2, lng2) {
    var Rr = 6371, toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad, dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * Rr * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function isDriving() { var s = state(); return !!(s && (s.driving || s.tripActive)); }

  /* ─────────────────────────── 1) 모드 · 내 차고 ─────────────────────────── */
  var modeState = null;
  function DM() { return window.DualMode77 || null; }
  /* v4.3.77: 모드 상태 단일 주체 = DualMode77(mxm_dual_v1::<uid>). 레거시 mr_mode_garage_v1 은 승계 입력 전용 */
  function loadMode() {
    var D = DM();
    if (D && typeof D.state === "function") { try { modeState = D.state(); if (modeState) return modeState; } catch (e) {} }
    if (modeState) return modeState;
    var tg = TG();
    try { modeState = tg && tg.loadModeGarageState ? tg.loadModeGarageState() : (tg ? tg.createModeGarageState() : { mode: "casual" }); } catch (e) { modeState = { mode: "casual" }; }
    if (!modeState || (modeState.mode !== "casual" && modeState.mode !== "delivery")) modeState = { mode: "casual" };
    return modeState;
  }
  function saveMode() {
    var D = DM();
    if (D && typeof D.state === "function") { try { modeState = D.state(); return; } catch (e) {} }
    try { var tg = TG(); if (tg && tg.saveModeGarageState) tg.saveModeGarageState(modeState); else lset(LS_MODE, modeState); } catch (e) {}
  }
  function currentMode() {
    var D = DM();
    if (D && typeof D.mode === "function") { try { return D.mode() === "delivery" ? "delivery" : "casual"; } catch (e) {} }
    return loadMode().mode === "delivery" ? "delivery" : "casual";
  }
  function modeLabel(m) { return m === "delivery" ? "전업 라이더" : "라이더"; }
  /* v4.3.71: 2.5D 입체 아바타 전량 교체 — 47세트 141장. 구 2D 세트 ID 는 가장 가까운 2.5D 세트로 폴백 */
  /* v4.3.79: 38종에 없는 유령 키 kit_cafe_starter 제거 · 대체 세트가 없던 장갑 3·부츠 1 폴백 추가(끊긴 스프라이트 참조 0) */
  var AVATAR_FALLBACK = { boots_touring_highcut: "suit_touring_adventure", glove_allseason_short: "kit_cafe_starter", glove_half_finger_tour: "kit_cafe_starter", glove_long_racing: "suit_onepiece_racing" };   /* v4.3.87: 2탄 18세트 스프라이트 반영 — v2 18키 삭제 · 장갑 2종 kit_cafe_starter */
  function avatarSetOf(id) { return AVATAR_FALLBACK[id] || id || (currentMode() === "delivery" ? "scooter_white" : "bike_touring_gt"); }

  function syncMode(kind) {
    try {
      var next = (kind === "general" || kind === "casual") ? "casual" : "delivery";
      var D = DM();
      if (D && typeof D.forceMode === "function") { try { D.forceMode(next); } catch (e0) {} }
      loadMode(); if (modeState) modeState.mode = next; saveMode();
      try { document.documentElement.dataset.riderMode = next === "casual" ? "general" : "delivery"; } catch (e) {}
      /* v4.3.79: 모드가 바뀌면 ECON.equipped(칭호·테두리·효과·스킨·말풍선·피규어)도 그 모드 프리셋 기준으로 즉시 전환 */
      try { if (window.ECON && typeof window.ECON.applyModePreset === "function") window.ECON.applyModePreset(next); } catch (e1) {}
      renderModeBar();
    } catch (e) {}
    return currentMode();
  }
  function setMode(m) {
    var tg = TG();
    var next = m === "delivery" ? "delivery" : "casual";
    var D = DM();
    /* v4.3.77: 모드 전환 단일 주체 = DualMode77.switchMode(운행 중 차단 E3) */
    if (D && typeof D.switchMode === "function") {
      var r = D.switchMode(next);
      if (r && r.ok === false && r.reason === "driving") { toast("운행을 끝내고 모드를 바꿔 주세요", "err"); return currentMode(); }
      modeState = D.state();
    } else {
      /* v4.3.75: switchMode 는 상태를 제자리에서 바꾸고 요약({ok,from,to,...})을 돌려준다 */
      if (tg && tg.switchMode) { try { var cur = loadMode(); var res = tg.switchMode(cur, next); if (res && res.state) modeState = res.state; } catch (e) {} }
      if (!modeState || modeState.mode !== next) { loadMode(); modeState.mode = next; }
      saveMode();
    }
    try { lset("rider_tour_mode_v1", next); } catch (e) {}
    /* v4.3.73: 모드 바 [라이더 | 전업 라이더] ↔ 운행 모드(driveKind) 단일 동기 */
    try { var _ad = (window.__rider && window.__rider.actions) || {}; if (typeof _ad.setDriveKind === "function") _ad.setDriveKind(next === "delivery" ? "delivery" : "general"); } catch (e) {}
    try { document.documentElement.dataset.riderMode = next === "delivery" ? "delivery" : "general"; } catch (e) {}
    try { if (D && D.applyModeVisibility) D.applyModeVisibility(); } catch (e) {}
    /* v4.3.79: 모드 전환 시 ECON.equipped 를 새 모드 프리셋(deco·figurine)으로 동기화 → applyEquipped/onEquipChange 로 프로필·랭킹·이름표 데코 즉시 전환 */
    try { if (window.ECON && typeof window.ECON.applyModePreset === "function") window.ECON.applyModePreset(next); } catch (e1) {}
    renderModeBar();
    try { A().renderMapOverlays && A().renderMapOverlays(); } catch (e) {}
    try { if (D && D.refresh) D.refresh(); } catch (e) {}
    try { refreshGarageBadge(); } catch (e) {}
    try { if (window.__mxmCommunity && window.__mxmCommunity.render) window.__mxmCommunity.render(); } catch (e) {}
    var g = garageEquippedFor(next);
    toast(modeLabel(next) + " 모드 · 내 차고 " + (g ? g.label : "기본") + " 로 자동 전환", "ok");
    return currentMode();
  }

  /* 내 차고: 일반 = 취미 바이크/투어링 키트, 배달 = 배달 스쿠터/날씨 키트 */
  var TOURING = null;
  function touring() {
    if (TOURING) return TOURING;
    try { TOURING = window.__RIDER_TOURING_197__ || null; } catch (e) { TOURING = null; }
    return TOURING;
  }
  function touringItem(id) {
    var t = touring(); if (!t) return null;
    for (var i = 0; i < t.items.length; i += 1) if (t.items[i].id === id) return t.items[i];
    return null;
  }
  function deliveryItem(id) {
    var t = touring(); if (!t) return null;
    for (var i = 0; i < t.delivery.length; i += 1) if (t.delivery[i].id === id) return t.delivery[i];
    return null;
  }
  var DEFAULT_CASUAL = "kit_touring_gt";
  var DEFAULT_DELIVERY = "scooter_white";
  function garageEquippedFor(mode) {
    var D = DM();
    if (D && typeof D.presetOf === "function") {
      try {
        var _p = D.presetOf(mode) || {}; var _it = _p.items || {};
        var _bike = _it.bike || (mode === "delivery" ? DEFAULT_DELIVERY : DEFAULT_CASUAL);
        if (mode === "delivery") {
          var _d = deliveryItem(_bike);
          if (!_d) _bike = DEFAULT_DELIVERY;
          return { id: _bike, label: (deliveryItem(_bike) || {}).label || "기본 화이트 스쿠터", item: deliveryItem(_bike), preset: "delivery" };
        }
        var _t = touringItem(_bike);
        if (!_t || _t.slot !== "bike") { _bike = DEFAULT_CASUAL; _t = touringItem(_bike); }
        return { id: _bike, label: (_t && _t.label) || "투어링 GT", item: _t, preset: "casual" };
      } catch (e) {}
    }
    var st = loadMode();
    var presets = st.presets || {};
    var defaultPid = mode === "delivery" ? "work" : "hobby";
    /* v4.3.75 (#56240): 다른 모드의 프리셋(예: 라이더의 hobby)이 active 여도 현재 모드 차종을 찾는다 — 모드 전환 후 기본 스쿠터 덮어쓰기 방지 */
    var active = (st.activePresetId && presets[st.activePresetId]) ? st.activePresetId : "";
    var activeMode = active ? (presets[active].mode || (active === "work" ? "delivery" : (active === "hobby" ? "casual" : ""))) : "";
    var pid = (active && (!activeMode || activeMode === mode)) ? active : defaultPid;
    var p = presets[pid] || null;
    var items = (p && p.items) || {};
    var bikeId = items.bike || (mode === "delivery" ? DEFAULT_DELIVERY : DEFAULT_CASUAL);
    if (mode === "delivery") {
      var d = deliveryItem(bikeId);
      if (!d) bikeId = DEFAULT_DELIVERY;
      return { id: bikeId, label: (deliveryItem(bikeId) || {}).label || "기본 화이트 스쿠터", item: deliveryItem(bikeId), preset: pid };
    }
    var it = touringItem(bikeId);
    if (!it || it.slot !== "bike") { bikeId = DEFAULT_CASUAL; it = touringItem(bikeId); }
    return { id: bikeId, label: (it && it.label) || "투어링 GT", item: it, preset: pid };
  }
  function equipGarageItem(mode, itemId) {
    var D = DM();
    if (D && typeof D.equip === "function") {
      try { D.equip("bike", itemId, mode); } catch (e) {}
      try { A().renderMapOverlays && A().renderMapOverlays(); } catch (e) {}
      try { if (D.refresh) D.refresh(); } catch (e) {}
      refreshGarageBadge();
      return;
    }
    var st = loadMode();
    if (!st.presets) st.presets = {};
    var pid = mode === "delivery" ? "work" : "hobby";
    if (!st.presets[pid]) st.presets[pid] = { id: pid, label: mode === "delivery" ? "업무용" : "취미용", items: {} };
    st.presets[pid].items = st.presets[pid].items || {};
    st.presets[pid].items.bike = itemId;
    if (mode === "casual") st.presets[pid].items.outfit = st.presets[pid].items.outfit || "";
    saveMode();
    try { A().renderMapOverlays && A().renderMapOverlays(); } catch (e) {}
    refreshGarageBadge();
  }

  /* ─────────────────────────── 1-B) v4.3.77 게임 로비형 장착창 ─────────────────────────── */
  /*  아이템샵과 같은 규격: 헤더(제목 · 공유 RPM 칩) → 모드 세그먼트 → 중앙 2.5D 받침대 무대
   *  + 좌 3슬롯(바이크·헬멧·수트/자켓) / 우 3슬롯(배달통·장갑/부츠·칭호/테두리) → 프리셋 2탭 → 하단 2버튼 */
  function dmDoc() { return window.DualMode77 || null; }
  function econState() { try { return (window.ECON && typeof window.ECON.getState === "function") ? window.ECON.getState() : null; } catch (e) { return null; } }
  function econItems() { var s = econState(); return (s && s.items) || []; }
  function econOwned(id) { var its = econItems(); for (var i = 0; i < its.length; i++) { if (its[i].id === id) return !!its[i].owned; } return false; }
  function econName(id) { var its = econItems(); for (var i = 0; i < its.length; i++) { if (its[i].id === id) return its[i].name.split(" · ").pop(); } return ""; }
  function partsMap() { try { return (window.__RIDER_PARTS_159__ && window.__RIDER_PARTS_159__.parts) || {}; } catch (e) { return {}; } }
  function itemNameOf(id) {
    if (!id) return "기본";
    if (id === "kit_touring_gt") id = "bike_touring_gt"; /* v4.3.111: 일반 프리셋 기본 별칭 → 투어링 GT */
    var t = touringItem(id); if (t) return t.label;
    var d = deliveryItem(id); if (d) return d.label;
    var pm = partsMap(); if (pm[id]) return pm[id].l || pm[id].name || id;
    var en = econName(id); if (en) return en;
    return id;
  }
  var LOBBY_SLOTS = [
    { key: "bike", label: "바이크", side: "left", slots: ["bike"] },
    { key: "helmet", label: "헬멧", side: "left", slots: ["helmet"] },
    { key: "outfit", label: "수트 / 자켓", side: "left", slots: ["outfit"] },
    { key: "box", label: "탑박스 · 배달통", side: "right", slots: ["box"] },
    { key: "gloves", label: "장갑 / 부츠", side: "right", slots: ["gloves", "boots"] },
    { key: "deco", label: "칭호 · 테두리", side: "right", slots: ["deco"] }
  ];
  function slotValue(slotDef, items) {
    if (slotDef.key === "deco") {
      var d = (items && items.deco) || {};
      return { id: d.title || "tt_rookie", sub: d.border || "bd_classic", text: (econName(d.title || "tt_rookie") || "신입 라이더") + " · " + (econName(d.border || "bd_classic") || "클래식 블랙") };
    }
    if (slotDef.key === "gloves") {
      var g = items.gloves || ""; var b = items.boots || "";
      return { id: g || b, text: itemNameOf(g) + " · " + itemNameOf(b) };
    }
    var id = (items && items[slotDef.key]) || "";
    return { id: id, text: itemNameOf(id) };
  }
  function equipCandidates(slotDef, mode) {
    var D = dmDoc(); var out = [];
    var T = touring();
    if (slotDef.key === "deco") {
      econItems().forEach(function (it) { if ((it.type === "title" || it.type === "border") && it.owned) out.push({ id: it.id, slot: it.type, name: it.name, sub: it.type === "title" ? "칭호" : "테두리", owned: true }); });
      return out;
    }
    if (mode === "casual") {
      var map = { bike: "bike", helmet: "helmet", outfit: "outfit", box: "cargo_box", gloves: "glove", boots: "shoes" };
      var wants = slotDef.slots.map(function (s) { return map[s]; });
      /* v4.3.79: '장갑/부츠' 칸은 slots[0] 고정이 아니라 아이템 실제 슬롯으로 저장 — 부츠가 장갑 칸에 덮어쓰이던 버그 완치 */
      ((T && T.items) || []).forEach(function (it) { if (wants.indexOf(it.slot) >= 0) { var _rs = (it.slot === "shoes") ? "boots" : (it.slot === "glove" ? "gloves" : slotDef.key); out.push({ id: it.id, slot: _rs, name: it.label, sub: (it.slotLabel || "") + " · " + (it.gradeLabel || ""), owned: true }); } });
      return out;
    }
    /* delivery */
    var dItems = (T && T.delivery) || [];
    if (slotDef.key === "bike") dItems.forEach(function (it) { if (it.category === "scooter") out.push({ id: it.id, slot: "bike", name: it.label, sub: it.subtitle || "배달 스쿠터", owned: true }); });
    if (slotDef.key === "box") dItems.forEach(function (it) { if (it.category === "box") out.push({ id: it.id, slot: "box", name: it.label, sub: it.subtitle || "배달통", owned: true }); });
    var pmap = { helmet: ["helmet"], outfit: ["outfit"], box: ["box"], gloves: ["accessory"], boots: ["shoes"] };
    var pkeys = slotDef.slots.reduce(function (a, s) { return a.concat(pmap[s] || []); }, []);
    var pm = partsMap();
    Object.keys(pm).forEach(function (pid) {
      var p = pm[pid];
      if (pkeys.indexOf(p.s) < 0) return;
      var own = econOwned("part_" + pid);
      out.push({ id: pid, slot: (p.s === "shoes" ? "boots" : (p.s === "accessory" ? "gloves" : p.s)), name: p.l || pid, sub: (p.gl || p.g || "") + " · " + (own ? "보유" : "미보유"), owned: own });
    });
    return out;
  }
  function equipPickerSheet(slotDef) {
    var mode = currentMode();
    var p = dmDoc() ? dmDoc().presetOf(mode) : null;
    var items = (p && p.items) || {};
    var cands = equipCandidates(slotDef, mode);
    var cur = slotValue(slotDef, items);
    var rows = cands.map(function (c) {
      var on = (slotDef.key === "deco") ? (items.deco && items.deco[c.slot] === c.id) : (c.id === cur.id || c.id === (items.boots || "") || c.id === (items.gloves || ""));
      return '<button class="v77-pick' + (on ? " on" : "") + (c.owned ? "" : " off") + '" type="button" data-v77-pick="' + esc(c.id) + '" data-v77-pick-slot="' + esc(c.slot) + '" data-v77-owned="' + (c.owned ? "1" : "0") + '">' +
        '<span class="v77-pick-txt"><b>' + esc(c.name) + '</b><small>' + esc(c.sub || "") + '</small></span>' +
        '<span class="v77-pick-go">' + (on ? "장착 중" : (c.owned ? "장착" : "샵에서 보기")) + '</span></button>';
    }).join("");
    var body = '<div class="v77-picker" data-v77-slot="' + esc(slotDef.key) + '">' +
      '<div class="v77-picker-head"><b>' + esc(slotDef.label) + '</b>' + (dmDoc() ? dmDoc().roleBadgeHTML(mode) : "") + '</div>' +
      (rows || '<div class="es-empty">이 슬롯에 장착할 아이템이 없어요</div>') + '</div>';
    openSheetSafe({
      title: slotDef.label, desc: "", sheetClass: "sheet-v77-picker",
      body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-v77-pick]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.dataset.v77Pick, s = b.dataset.v77PickSlot || slotDef.key;
            if (b.dataset.v77Owned === "0") { toast("아직 보유하지 않은 아이템이에요 — 샵에서 볼 수 있어요", "err"); return; }
            var D = dmDoc();
            if (slotDef.key === "deco") {
              if (D) D.equip(s, id);
              try { Promise.resolve(window.ECON && window.ECON.equip ? window.ECON.equip(s, id) : null).catch(function () {}); } catch (e) {}
            } else {
              if (D) D.equip(slotDef.key === "gloves" ? s : slotDef.key, id);
            }
            try { sfx("toggle"); } catch (e) {}
            try { if (D && D.refresh) D.refresh(); } catch (e2) {}
            close();
            setTimeout(function () { openEquipLobby(); }, 40);
          });
        });
      }
    });
  }
  function figPickerSheet() {
    var mode = currentMode();
    var D = dmDoc();
    var items = (D ? D.presetOf(mode).items : {}) || {};
    var cands = econItems().filter(function (it) { return it.type === "figurine" && it.owned; });
    var rows = cands.map(function (it) {
      var on = items.figurine === it.id;
      return '<button class="v77-pick' + (on ? " on" : "") + '" type="button" data-v77-fig="' + esc(it.id) + '"><span class="v77-pick-txt"><b>' + esc(it.name) + '</b><small>내 맥시미</small></span><span class="v77-pick-go">' + (on ? "장착 중" : "장착") + '</span></button>';
    }).join("");
    openSheetSafe({
      title: "내 맥시미", desc: "", sheetClass: "sheet-v77-picker",
      body: '<div class="v77-picker" data-v77-slot="figurine">' + (rows || '<div class="es-empty">보유한 피규어가 없어요</div>') + '</div>',
      onMount: function (el, close) {
        el.querySelectorAll("[data-v77-fig]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.dataset.v77Fig;
            if (D) D.equip("figurine", id);
            try { Promise.resolve(window.ECON && window.ECON.equip ? window.ECON.equip("figurine", id) : null).catch(function () {}); } catch (e) {}
            try { if (D && D.refresh) D.refresh(); } catch (e2) {}
            close();
            setTimeout(function () { openEquipLobby(); }, 40);
          });
        });
      }
    });
  }
  function lobbyHTML() {
    var mode = currentMode();
    var D = dmDoc();
    var p = D ? D.presetOf(mode) : { items: {} };
    var items = p.items || {};
    var es = econState();
    var rpm = es ? es.rpm : 0;
    var fig = (items.figurine || "fig_01_m_pulse_white");
    /* v4.3.78: 중앙 2.5D 이미지 — 마지막에 장착한 쪽(세트 avatar="set" / 피규어 avatar="fig")을 그대로 보여준다 */
    var wantSet = (items.avatar === "set") || !items.figurine;
    var setBase = "";
    if (wantSet) { try { setBase = spriteSetForPreset(mode, items); } catch (eS) { setBase = ""; } }
    var hero = (wantSet && setBase) ? ("assets/map_avatars/" + setBase + "_side.webp") : ("assets/figurines/thumbs/" + fig + ".webp");
    var figName = (wantSet && setBase) ? ((itemNameOf(items.bike) || "2.5D 세트") + " 세트") : (itemNameOf(fig) || "맥시미");
    /* v4.3.109: 장착창 히어로에도 내 바이크 도색 컬러 실시간 반영 */
    var _bpId = "bp_stock", _bpShort = "순정", _bpF = "", _bpHex = "";
    try { if (window.ECON && window.ECON.bikePaint) { _bpId = window.ECON.bikePaint.current(); _bpShort = window.ECON.bikePaint.shortOf(_bpId); _bpF = window.ECON.bikePaint.figFilter(_bpId); _bpHex = window.ECON.bikePaint.hexOf(_bpId); } } catch (eBP) {}
    var title = (items.deco && items.deco.title) || "tt_rookie";
    var rar = "v77-rar--legend";
    var cls = econItems().filter(function (it) { return it.id === title; })[0];
    if (cls && cls.rarity === "epic") rar = "v77-rar--epic"; else if (cls && cls.rarity === "rare") rar = "v77-rar--rare"; else if (cls && cls.rarity === "common") rar = "v77-rar--common";
    var left = "", right = "";
    LOBBY_SLOTS.forEach(function (sd) {
      var v = slotValue(sd, items);
      var html = '<button class="v77-slot" type="button" data-v77-slot="' + esc(sd.key) + '" aria-label="' + esc(sd.label) + ' 교체">' +
        '<span class="v77-slot-txt"><small>' + esc(sd.label) + '</small><b>' + esc(v.text) + '</b></span><i class="v77-slot-go">›</i></button>';
      if (sd.side === "left") left += html; else right += html;
    });
    var seg = '<div class="v77-modeseg" role="tablist" aria-label="라이더 유형">' +
      '<button type="button" role="tab" data-v77-mode-tab="casual" aria-selected="' + (mode === "casual") + '" class="' + (mode === "casual" ? "on" : "") + '"><i class="role-dot role-dot--casual"></i>라이더</button>' +
      '<button type="button" role="tab" data-v77-mode-tab="delivery" aria-selected="' + (mode === "delivery") + '" class="' + (mode === "delivery" ? "on" : "") + '"><i class="role-dot role-dot--delivery"></i>전업 라이더</button></div>';
    return '<div class="v77-equip" data-v77-mode="' + mode + '">' +
      '<div class="v77-head"><button class="v77-close" type="button" data-close aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<div class="v77-title"><small>MAXIMUM RIDER</small><b>장착창</b></div>' +
      '<div class="v77-wallet" id="v77-eq-wallet" aria-label="공유 지갑 RPM ' + fmtInt(rpm) + '"><span class="coin">◆</span><span class="k">RPM</span><b>' + fmtInt(rpm) + '</b><i>공유</i></div></div>' +
      seg +
      '<section class="v77-lobby" aria-label="' + esc(modeLabel(mode)) + ' 2.5D 장착창">' +
      '<div class="v77-lobby-kick">' + (D ? D.roleBadgeHTML(mode) : "") + esc(modeLabel(mode)) + ' 프리셋 · 2개 중 ' + (mode === "delivery" ? "2" : "1") + '번째</div>' +
      '<div class="v77-beam"></div>' +
      '<div class="v77-slotcol left">' + left + '</div><div class="v77-slotcol right">' + right + '</div>' +
      '<div class="v77-pedestal"></div>' +
      '<button class="v77-hero-btn" type="button" id="v77-eq-hero-btn" data-hero-kind="' + ((wantSet && setBase) ? "set" : "fig") + '" aria-label="내 맥시미 교체"><img class="v77-hero" id="v77-eq-hero" src="' + esc(hero) + '" alt="' + esc(figName) + '"' + (_bpF ? ' data-bike-paint="' + esc(_bpId) + '" style="filter:' + esc(_bpF) + '"' : '') + '></button>' +
      '<div class="v77-plate"><div class="row"><span class="v77-rar ' + rar + '">2.5D</span><b id="v77-eq-figname">' + esc(figName) + '</b><button class="v77-bpchip' + (_bpId !== "bp_stock" ? " on" : "") + '" type="button" id="v77-eq-paint" data-bike-paint="' + esc(_bpId) + '" aria-label="도색 컬러 바꾸기 — ' + esc(_bpShort) + '"><i aria-hidden="true"' + (_bpId !== "bp_stock" && _bpHex ? ' style="--bp-sw:' + esc(_bpHex) + '"' : '') + '></i>' + esc(_bpShort) + '</button></div>' +
      '<small>대표 2.5D · ' + esc(itemNameOf(items.box)) + ' · ' + esc(itemNameOf(items.helmet)) + '</small></div>' +
      '<div class="v77-lobby-note">지도 맥시미는 대표 2.5D 세트로 반영 · 부위별 조합은 맥시미샵 [맥시미 조합]에서</div>' +
      '</section>' +
      '<div class="v77-presets" role="tablist" aria-label="모드별 프리셋">' +
      '<button class="v77-ptab' + (mode === "casual" ? " on" : "") + '" type="button" role="tab" aria-selected="' + (mode === "casual") + '" data-v77-mode-tab="casual"><i class="role-dot role-dot--casual"></i>라이더 프리셋</button>' +
      '<button class="v77-ptab' + (mode === "delivery" ? " on" : "") + '" type="button" role="tab" aria-selected="' + (mode === "delivery") + '" data-v77-mode-tab="delivery"><i class="role-dot role-dot--delivery"></i>전업 프리셋</button></div>' +
      '<div class="v77-lobbyfoot"><button class="v77-btn ghost" type="button" id="v77-eq-shop">맥시미샵</button>' +
      '<button class="v77-btn primary" type="button" id="v77-eq-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 9.5 17 19 7"/></svg>장착 완료 · 지도에 적용</button></div>' +
      '</div>';
  }
  function bindLobby(el, close) {
    el.querySelectorAll("[data-v77-mode-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = b.dataset.v77ModeTab === "delivery" ? "delivery" : "casual";
        if (m === currentMode()) return;
        var before = currentMode();
        setMode(m);
        if (currentMode() === before) return;   /* 운행 중 차단 등 — 변경 없음 */
        close();
        setTimeout(function () { openEquipLobby(); }, 40);
      });
    });
    el.querySelectorAll("[data-v77-slot]").forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.dataset.v77Slot;
        var sd = LOBBY_SLOTS.filter(function (x) { return x.key === key; })[0];
        if (sd) equipPickerSheet(sd);
      });
    });
    var hb = el.querySelector("#v77-eq-hero-btn"); if (hb) hb.addEventListener("click", function () { figPickerSheet(); });
    var pb2 = el.querySelector("#v77-eq-paint"); if (pb2) pb2.addEventListener("click", function () { paintPickerSheet(); });
    var sh = el.querySelector("#v77-eq-shop"); if (sh) sh.addEventListener("click", function () { close(); setTimeout(function () { try { window.ECON && window.ECON.openShop && window.ECON.openShop(); } catch (e) {} }, 60); });
    var dn = el.querySelector("#v77-eq-done"); if (dn) dn.addEventListener("click", function () {
      try { var D = dmDoc(); if (D && D.refresh) D.refresh(); } catch (e) {}
      try { sfx("ok"); } catch (e2) {}
      toast("장착 완료 · 지도 맥시미에 바로 반영됐어요", "ok");
      close();
    });
  }
  function openEquipLobby() {
    var body = lobbyHTML();
    openSheetSafe({
      title: "장착창", desc: "", bare: true, hideTopClose: true, sheetClass: "sheet-v77-equip",
      body: body,
      onMount: function (el, close) { bindLobby(el, close); }
    });
  }

  /* v4.3.109: 장착창에서 여는 도색 컬러 시트 — 맥시미샵과 같은 스와치(8색+직접 고르기) · 실시간 반영 */
  function paintPickerSheet() {
    if (!(window.ECON && window.ECON.bikePaint)) { try { toast("도색은 업데이트 후 사용할 수 있어요", ""); } catch (e0) {} return; }
    openSheetSafe({
      title: "도색 컬러", desc: "내 바이크·자전거 색상 고르기 — 탭 즉시 반영", sheetClass: "sheet-bike-paint",
      body: '<div id="v77-paint-host"></div>',
      onMount: function (el2, close2) {
        var host = el2.querySelector("#v77-paint-host");
        var draw = function () {
          host.innerHTML = '<div class="v77-paint-sheet">' + window.ECON.bikePaint.pickerHTML()
            + '<div class="v77-paint-hint">고른 도색은 바이크·자전거 모델 어디에나 그대로 입혀져요 — 장착창·맥시미샵·프로필 맥시미 카드·지도 아바타에 바로 반영돼요.</div>'
            + '<button class="btn btn-primary btn-lg btn-block" type="button" id="v77-paint-ok">도색 적용 완료</button></div>';
        };
        var refreshHero = function () {
          try {
            var id = window.ECON.bikePaint.current(); var f = window.ECON.bikePaint.figFilter(id);
            var h = document.getElementById("v77-eq-hero"); if (h) { if (f) { h.style.filter = f; h.setAttribute("data-bike-paint", id); } else { h.style.removeProperty("filter"); h.removeAttribute("data-bike-paint"); } }
            var cp = document.getElementById("v77-eq-paint"); if (cp) { cp.setAttribute("data-bike-paint", id); cp.classList.toggle("on", id !== "bp_stock"); cp.innerHTML = '<i aria-hidden="true"' + (id !== "bp_stock" ? ' style="--bp-sw:' + window.ECON.bikePaint.hexOf(id) + '"' : '') + '></i>' + window.ECON.bikePaint.shortOf(id); }
          } catch (eR) {}
        };
        draw();
        host.addEventListener("click", function (ev) {
          var b = ev.target && ev.target.closest ? ev.target.closest("[data-bp-id]") : null;
          if (b) { try { window.ECON.bikePaint.set(b.dataset.bpId); } catch (eS) {} try { sfx("toggle"); } catch (eS2) {} draw(); refreshHero(); return; }
          if (ev.target && ev.target.id === "v77-paint-ok") { close2(); setTimeout(function () { openEquipLobby(); }, 40); }
        });
        host.addEventListener("input", function (ev) {
          var t = ev.target; if (!t || t.id !== "bp-color") return;
          var hx = window.__BIKE_PAINT__ ? window.__BIKE_PAINT__.hex6(t.value) : ""; if (!hx) return;
          try { window.ECON.bikePaint.set("bp_c_" + hx); } catch (eS3) {}
          refreshHero();
        });
        host.addEventListener("change", function (ev) {
          var t = ev.target; if (!t || t.id !== "bp-color") return;
          var hx = window.__BIKE_PAINT__ ? window.__BIKE_PAINT__.hex6(t.value) : ""; if (!hx) return;
          try { window.ECON.bikePaint.set("bp_c_" + hx); } catch (eS4) {}
          draw(); refreshHero();
        });
      },
    });
  }
  function garageSheet() { return openEquipLobby(); }
  function garageSheetLegacy() {
    var mode = currentMode();
    var items = (touring() && touring().items) || [];
    var dItems = (touring() && touring().delivery) || [];
    var cur = garageEquippedFor(mode);
    var list = mode === "delivery"
      ? dItems.filter(function (it) { return /^(scooter_|kit_)/.test(it.id); })
      : items.filter(function (it) { return it.slot === "bike" || /^kit_/.test(it.id); });
    var cards = list.map(function (it) {
      var on = it.id === cur.id;
      var img = mode === "delivery" ? ("assets/map_avatars/" + avatarSetOf(it.id) + "_side.webp") : (it.lobby || ("assets/map_avatars/" + avatarSetOf(it.id) + "_side.webp"));
      var meta = it.rpm ? (fmtInt(it.rpm) + " RPM · " + (it.gradeLabel || "")) : (it.subtitle || "");
      return '<button class="tour-garage-card' + (on ? " on" : "") + '" type="button" data-tour-equip="' + esc(it.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
        '<span class="tgc-img"><img src="' + esc(img) + '" alt="" loading="lazy" decoding="async"></span>' +
        '<span class="tgc-main"><b>' + esc(it.label) + '</b><small>' + esc(meta) + '</small></span>' +
        '<span class="tgc-go">' + (on ? "장착됨" : "장착") + '</span></button>';
    }).join("");
    var body = '<div class="tour-garage">' +
      '<div class="tour-garage-head"><span class="tour-pill">' + esc(modeLabel(mode)) + '</span><span class="tour-garage-sub">모드를 바꾸면 내 차고가 자동으로 바뀌어요</span></div>' +
      '<div class="tour-garage-grid" id="tour-garage-grid">' + (cards || '<div class="tour-empty">차고 아이템이 없어요</div>') + '</div>' +
      '<div class="tour-shortcuts">' +
      '<button class="tour-btn tour-btn-ghost" type="button" id="tour-go-stamp">74곳 스탬프</button>' +
      '<button class="tour-btn tour-btn-ghost" type="button" id="tour-go-pins">개인 핀</button>' +
      '<button class="tour-btn tour-btn-ghost" type="button" id="tour-go-capsule">캡슐 미리보기</button>' +
      '<button class="tour-btn tour-btn-ghost" type="button" id="tour-go-settings">모드 설정</button>' +
      '</div>' +
      '<p class="tour-note">지도에는 장착한 바이크가 8방향으로 달려요 · 장착은 기기에만 저장돼요</p></div>';
    openSheetSafe({
      title: "내 차고", desc: "", sheetClass: "sheet-tour-garage",
      body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-tour-equip]").forEach(function (b) {
          b.addEventListener("click", function () {
            equipGarageItem(mode, b.dataset.tourEquip);
            sfx("toggle");
            close();
            setTimeout(garageSheet, 40);
          });
        });
        var _gs = el.querySelector("#tour-go-stamp"); if (_gs) _gs.addEventListener("click", function () { close(); setTimeout(stampSheet, 40); });
        var _gp = el.querySelector("#tour-go-pins"); if (_gp) _gp.addEventListener("click", function () { close(); setTimeout(pinSheet, 40); });
        var _gc = el.querySelector("#tour-go-capsule"); if (_gc) _gc.addEventListener("click", function () { close(); setTimeout(capsulePreviewSheet, 40); });
        var _gt = el.querySelector("#tour-go-settings"); if (_gt) _gt.addEventListener("click", function () { close(); setTimeout(settingsSheet, 40); });
      },
    });
  }

  /* ─────────────────────────── 2) 지도 8방향 아바타 ─────────────────────────── */
  /* heading(GPS: 0=북, 90=동) → 화면 기준 각도(0=오른쪽) → 8방향 버킷 */
  var BUCKET = [
    { dir: "E", view: "side", flip: 1, rot: 0 },
    { dir: "SE", view: "side", flip: 1, rot: 12 },
    { dir: "S", view: "front", flip: 1, rot: 0 },
    { dir: "SW", view: "side", flip: -1, rot: -12 },
    { dir: "W", view: "side", flip: -1, rot: 0 },
    { dir: "NW", view: "side", flip: -1, rot: 12 },
    { dir: "N", view: "rear", flip: 1, rot: 0 },
    { dir: "NE", view: "side", flip: 1, rot: -12 },
  ];
  function avatarEnabled() { var v = lget(LS_AVATAR, true); return v !== false; }
  function setAvatarEnabled(on) { lset(LS_AVATAR, !!on); try { A().renderMapOverlays && A().renderMapOverlays(); } catch (e) {} }
  function bucketForHeading(h) {
    var heading = ((num(h) % 360) + 360) % 360;
    var screenDeg = (heading + 270) % 360; // 화면 기준 시계방향 (0=오른쪽)
    var idx = Math.round(screenDeg / 45) % 8;
    return BUCKET[idx];
  }
  /* v4.3.75 (#56240/#56247): 지도 아바타 베이스 — 꾸미기·아이템샵에서 장착한 피규어(fig_* 80/80)가 최우선.
     피규어가 없으면 내 차고 차종(현재 모드 프리셋) → 그래도 없으면 2.5D 기본 세트.
     어떤 상태(기본·미장착·라이더·전업 라이더)에서도 2.5D 스프라이트(assets/map_avatars/*_{side,front,rear}.webp)만 반환한다. */
  /* v4.3.77: 모드별 프리셋의 대표 피규어(1순위) */
  function presetFigurine(mode) {
    var D = DM();
    if (D && typeof D.presetOf === "function") {
      try {
        var f = String((D.presetOf(mode).items || {}).figurine || "").trim();
        if (/^fig_\d\d_[a-z0-9_]+$/.test(f) && AVA_HEAD[f]) return f;
      } catch (e) {}
    }
    return "";
  }
  function equippedFigurineId() {
    try {
      var _pf = presetFigurine(currentMode());
      if (_pf) return _pf;
      var cands = [];
      var ds = (typeof document !== "undefined" && document.documentElement && document.documentElement.dataset) || {};
      if (ds.econFigurine) cands.push(ds.econFigurine);
      try {
        var st = (window.ECON && typeof window.ECON.getState === "function") ? window.ECON.getState() : null;
        var eq = (st && st.equipped) || {};
        if (eq.figurine) cands.push(eq.figurine);
      } catch (e2) {}
      for (var i = 0; i < cands.length; i += 1) {
        var id = String(cands[i] || "").trim();
        if (/^fig_\d\d_[a-z0-9_]+$/.test(id) && AVA_HEAD[id]) return id;
      }
    } catch (e) {}
    return "";
  }
  /* v4.3.78: 프리셋의 마지막 장착 슬롯(avatarSlot) → 실제 존재하는 2.5D 세트 스프라이트 매핑.
   *  바이크·배달통·헬멧·수트/자켓(BOX·HELMET·SUIT·JACKET 2.5D 스프라이트 보유)을 바꾸면 그 세트가 지도에 반영된다.
   *  스프라이트가 없는 슬롯(장갑·부츠 등)은 바이크 대표 세트로 폴백. */
  function spriteSetForPreset(mode, items) {
    var it = items || {};
    var ex = (it.extra && typeof it.extra === "object") ? it.extra : {};
    var EXTRA_KEYS = ["neck", "eyewear", "bag", "pants", "deco", "kit"];
    var order = [String(it.avatarSlot || "bike"), "bike", "box", "helmet", "outfit", "neck", "eyewear", "bag", "pants", "deco", "kit"];
    for (var i = 0; i < order.length; i += 1) {
      var slot = order[i];
      /* v4.3.79: 장갑·부츠는 2.5D 대표 스프라이트가 없다 — 폴백 세트로 대표를 덮지 않고 다음 후보(바이크 등)로 넘긴다 */
      if (slot === "gloves" || slot === "boots") continue;
      /* v4.3.87: 2탄 새 슬롯 9종(목·고글·가방·하의·장식)은 items.extra 에서 읽는다(it.deco 는 칭호·테두리 객체라 별도) */
      var id = (EXTRA_KEYS.indexOf(slot) >= 0 ? String(ex[slot] || "") : String(it[slot] || "")).trim();
      if (!id) continue;
      if (slot === "outfit") {
        if (/winter|겨울|한파/i.test(id)) return "kit_winter";
        if (/rain|레인|우천/i.test(id)) return "kit_rain";
      }
      var base = avatarSetOf(id);
      if (AVA_HEAD[base]) return base;
    }
    var D = DM();
    if (D && typeof D.mapSetForPreset === "function") { try { var b2 = avatarSetOf(D.mapSetForPreset(mode, it)); if (AVA_HEAD[b2]) return b2; } catch (e) {} }
    return (mode === "delivery" ? "scooter_white" : "kit_touring_gt");
  }
  /* v4.3.90: 커스텀 조합(모듈형) 아바타 — E.equipped.avatarMode === "modular" 이면 지도도 합성 92px(184² 캐시)을 쓴다 */
  function modularLoadout() {
    try {
      var st = (window.ECON && typeof window.ECON.getState === "function") ? window.ECON.getState() : null;
      var eq = (st && st.equipped) || {};
      if (String(eq.avatarMode || "") !== "modular") return null;
      if (!window.ModularAvatar || !window.ModularAvatar.ready()) return null;
      return { base: eq.base || "mk_base_m01", bike: eq.bike || "mk_bike_pulse_white", box: eq.box || "mk_box_black_hard", jacket: eq.jacket || "mk_jacket_black_leather", helmet: eq.helmet || "mk_helmet_black_openface", gloves: eq.gloves || "mk_gloves_black_knit", pants: eq.pants || "mk_pants_cotton_cargo", shoes: eq.shoes || "mk_shoes_black_sneakers", mount: eq.mount || "mk_mount_silver_clamp", cupholder: eq.cupholder || "mk_cup_black_cage", bluetooth: eq.bluetooth || "", paint: (window.__BIKE_PAINT__ && window.__BIKE_PAINT__.current) ? window.__BIKE_PAINT__.current() : "bp_stock" };
    } catch (e) { return null; }
  }
  function spriteBaseFor(mode) {
    if (modularLoadout()) return "modular";
    var m = mode === "delivery" ? "delivery" : (mode === "casual" ? "casual" : currentMode());
    var D = DM();
    if (D && typeof D.presetOf === "function") {
      try {
        var _items = (D.presetOf(m).items || {});
        /* v4.3.78: 지도 2.5D 아바타 우선순위 — 프리셋의 avatar("fig"|"set") 를 따른다.
         *  종전에는 피규어(기본 fig_01/fig_49)가 항상 우선이라 바이크·수트·헬멧·배달통을 바꿔도 지도가 같은 피규어로 고정됐다. */
        var _wantSet = (_items.avatar === "set") || !_items.figurine;
        if (!_wantSet) {
          var _pf = presetFigurine(m);
          if (_pf) return _pf;
        }
        /* 피규어가 없거나(또는 아이템 장착 직후) 대표 2.5D 세트 매핑 (§7.2 · 개별 파츠 합성 아님, 정직 표기) */
        return spriteSetForPreset(m, _items);
      } catch (e) {}
    }
    var fig = equippedFigurineId();
    if (fig) return fig;
    var g = garageEquippedFor(mode);
    var set = avatarSetOf(g && g.id ? g.id : "");
    if (!AVA_HEAD[set]) set = (mode === "delivery" ? "scooter_white" : "kit_touring_gt");
    return set;
  }
  function avatarHTML(member, opts) {
    try {
      if (!avatarEnabled()) return "";
      var s = state();
      var mode = currentMode();
      var base = spriteBaseFor(mode);
      var tp = myPos();
      var heading = 0;
      if (tp && tp.heading != null && isFinite(Number(tp.heading))) heading = Number(tp.heading);
      var b = bucketForHeading(heading);
      var src = "assets/map_avatars/" + base + "_" + b.view + ".webp";
      var o = opts || {};
      var spd = num(tp && tp.speed);
      var fb = (mode === "delivery" ? "scooter_white" : "bike_touring_gt") + "_" + b.view + ".webp";
      if (base === "modular") {
        /* v4.3.90: 92px 합성 아바타 — 장착 변경 시 1회 합성한 blobURL(LRU 24)을 <img> 1장으로. 미완료면 대표 스프라이트로 잠깐 표시 */
        var _ml = modularLoadout();
        var _mu = "";
        try { _mu = (window.ModularAvatar && window.ModularAvatar.mapUrlFor) ? window.ModularAvatar.mapUrlFor(_ml) : ""; } catch (eM) {}
        var _mfb = "assets/map_avatars/" + fb;
        var _bdId = ""; try { _bdId = (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.econBorder) || ""; } catch (eB) {}
        /* v4.3.95: 모듈러 92px 아바타에도 테두리·아우라(data-econ-bd) 부여 */
        return '<div class="mk-ava ava-25d ava-modular' + (spd > 2 ? " riding" : "") + '" data-econ-bd="' + esc(_bdId) + '" data-ava-dir="' + b.dir + '" data-ava-view="' + b.view + '" data-ava-base="modular" data-ava-mode="' + mode + '" data-ava-mod="1" data-ava-ready="' + (_mu ? 1 : 0) + '" data-ava-flip="' + b.flip + '" data-ava-rot="' + b.rot + '" style="--ava-rot:' + b.rot + 'deg;--ava-flip:' + b.flip + '">' +
          '<img class="mk-ava-img" src="' + esc(_mu || _mfb) + '" alt="" draggable="false" decoding="async" onerror="this.onerror=null;this.src=\'' + _mfb + '\'">' +
          '</div>' + (o.tag === false ? "" : '<span class="mk-ava-halo" aria-hidden="true"></span>');
      }
      var _bdId2 = ""; try { _bdId2 = (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.econBorder) || ""; } catch (eB2) {}
      return '<div class="mk-ava ava-25d' + (spd > 2 ? " riding" : "") + '" data-econ-bd="' + esc(_bdId2) + '" data-ava-dir="' + b.dir + '" data-ava-view="' + b.view + '" data-ava-base="' + esc(base) + '" data-ava-mode="' + mode + '" data-ava-flip="' + b.flip + '" data-ava-rot="' + b.rot + '" style="--ava-rot:' + b.rot + 'deg;--ava-flip:' + b.flip + '">' +
        '<img class="mk-ava-img" src="' + esc(src) + '" alt="" draggable="false" decoding="async" onerror="this.onerror=null;this.src=\'assets/map_avatars/' + fb + '\'">' +
        '</div>' + (o.tag === false ? "" : '<span class="mk-ava-halo" aria-hidden="true"></span>');
    } catch (e) { return ""; }
  }
  /* v4.3.72: 스프라이트별 '아바타 실제 머리 꼭대기(앵커 위 px)' — 62px 환산 · 알파 최상단 픽셀을 8방향(flip·±12° 리닝) 변환해 사전 계산.
   *  · row = [side 0°, side flip+ 12°, side flip+ -12°, side flip- 12°, side flip- -12°, front, rear]
   *  · 이름표 레이어(avatar-nameplate-layer)가 이 값 + 5px 간격으로 머리 꼭대기를 밀착 추종한다(고정 96px 기준 공백 제거). */
  var AVA_HEAD={"bike_adventure_dual":[46.5,46.7,45.6,45.6,46.7,54.0,54.0],"bike_classic_cafe":[41.9,41.7,41.6,41.6,41.7,54.0,54.0],"bike_mid_cruiser":[40.0,40.4,39.0,39.0,40.4,54.0,54.0],"bike_sport_superbike":[45.8,45.2,45.7,45.7,45.2,54.0,54.0],"bike_street_naked":[45.1,44.9,44.6,44.6,44.9,54.0,54.0],"bike_touring_gt":[41.2,41.0,40.8,40.8,41.0,54.0,54.0],"box_black":[49.4,49.3,48.5,48.5,49.3,54.0,54.0],"box_black_alu_top":[47.0,46.7,46.6,46.6,46.7,54.0,54.0],"box_carbon":[47.8,47.5,46.9,46.9,47.5,54.0,54.0],"box_darkgreen":[48.5,48.2,47.9,47.9,48.2,54.0,54.0],"box_monoblack_slim":[43.4,43.1,42.9,42.9,43.1,54.0,54.0],"box_silver_alu_top":[44.4,44.1,43.8,43.8,44.1,54.0,54.0],"box_touring_trilogy_set":[41.5,41.3,41.0,41.0,41.3,54.0,54.0],"fig_01_m_pulse_white":[53.8,53.2,53.3,53.3,53.2,54.0,54.0],"fig_02_f_pulse_white":[54.0,53.9,53.2,53.2,53.9,54.0,54.0],"fig_03_m_pulse_black":[54.0,53.7,53.3,53.3,53.7,54.0,54.0],"fig_04_f_trail_olive":[52.1,52.1,51.1,51.1,52.1,54.0,54.0],"fig_05_m_max125_gray":[46.0,45.9,45.8,45.8,45.9,54.0,54.0],"fig_06_m_pulse_red":[51.6,51.3,51.0,51.0,51.3,54.0,54.0],"fig_07_f_max125_blue":[47.2,48.2,46.8,46.8,48.2,54.0,54.0],"fig_08_m_adventure_sand":[52.6,52.4,51.7,51.7,52.4,54.0,54.0],"fig_09_f_rain_neon":[49.4,48.9,49.1,49.1,48.9,54.0,54.0],"fig_10_m_helmet_arm":[53.5,52.7,53.4,53.4,52.7,54.0,54.0],"fig_11_m_grand350_carbon":[45.3,45.3,44.5,44.5,45.3,54.0,54.0],"fig_12_f_trail_yellow":[50.4,50.2,49.7,49.7,50.2,54.0,54.0],"fig_13_m_max300_gold":[48.2,48.1,47.5,47.5,48.1,54.0,54.0],"fig_14_m_gold_vip":[47.7,47.6,47.0,47.0,47.6,54.0,54.0],"fig_15_f_gold_vip":[51.6,50.3,51.0,51.0,50.3,54.0,54.0],"fig_16_mythic_stealth":[47.2,46.9,46.7,46.7,46.9,54.0,54.0],"fig_17_f_lounge_white":[53.3,53.0,52.5,52.5,53.0,54.0,54.0],"fig_18_m_classic_black":[53.8,53.5,53.1,53.1,53.5,54.0,54.0],"fig_19_f_retro_green":[54.0,53.6,53.4,53.4,53.6,54.0,54.0],"fig_20_m_ev_silver":[51.8,51.7,51.0,51.0,51.7,54.0,54.0],"fig_21_f_retro_yellow":[54.0,53.8,53.2,53.2,53.8,54.0,54.0],"fig_22_m_pulse_pearlgray":[46.3,45.9,45.7,45.7,45.9,54.0,54.0],"fig_23_f_max125_milky":[45.3,44.9,44.9,44.9,44.9,54.0,54.0],"fig_24_m_highway_blue":[43.6,43.4,43.0,43.0,43.4,54.0,54.0],"fig_25_f_adventure_khaki":[54.0,54.0,53.2,53.2,54.0,54.0,54.0],"fig_26_m_ev_gunblack":[52.3,52.2,51.5,51.5,52.2,54.0,54.0],"fig_27_m_master_sapphire":[53.6,53.6,52.6,52.6,53.6,54.0,54.0],"fig_28_f_master_sapphire":[54.0,55.3,50.8,50.8,55.3,54.0,54.0],"fig_29_m_grand_emerald":[48.2,47.7,47.9,47.9,47.7,54.0,54.0],"fig_30_f_grand_emerald":[52.6,50.5,52.7,52.7,50.5,54.0,54.0],"fig_31_m_imperial_crimson":[51.9,51.5,51.6,51.6,51.5,54.0,54.0],"fig_32_f_imperial_crimson":[51.6,50.4,52.1,52.1,50.4,54.0,54.0],"fig_33_m_eternal_aurora":[54.0,53.8,53.5,53.5,53.8,54.0,54.0],"fig_34_f_eternal_aurora":[54.0,53.3,53.8,53.8,53.3,54.0,54.0],"fig_35_m_maxblack_titan":[54.0,53.8,53.9,53.9,53.8,54.0,54.0],"fig_36_f_maxblack_empress":[54.0,52.2,53.9,53.9,52.2,54.0,54.0],"fig_37_m_uncommon_mint":[54.0,53.6,53.6,53.6,53.6,54.0,54.0],"fig_38_f_uncommon_coral":[54.0,55.5,53.4,53.4,55.5,54.0,54.0],"fig_39_m_uncommon_navy":[52.8,52.5,52.6,52.6,52.5,54.0,54.0],"fig_40_f_uncommon_cream":[54.0,53.8,53.2,53.2,53.8,54.0,54.0],"fig_41_m_epic_neon":[54.0,53.7,53.3,53.3,53.7,54.0,54.0],"fig_42_f_epic_cyber":[53.0,54.0,50.7,50.7,54.0,54.0,54.0],"fig_43_m_epic_graphite":[49.9,49.8,49.1,49.1,49.8,54.0,54.0],"fig_44_f_epic_crimson_lite":[51.8,51.5,51.1,51.1,51.5,54.0,54.0],"fig_45_m_winter_arctic":[54.0,54.0,52.2,52.2,54.0,54.0,52.8],"fig_46_f_sakura_spring":[53.8,53.5,53.1,53.1,53.5,54.0,54.0],"fig_47_m_monsoon_storm":[54.0,53.6,53.4,53.4,53.6,54.0,54.0],"fig_48_f_midnight_galaxy":[54.0,53.3,53.7,53.7,53.3,54.0,54.0],"fig_49_m_delivery_vet":[53.3,53.0,52.8,52.8,53.0,54.0,54.0],"fig_50_m_hoodie_street":[54.0,53.8,53.2,53.2,53.8,54.0,54.0],"fig_51_m_flannel_classic":[52.3,52.2,51.5,51.5,52.2,54.0,54.0],"fig_52_m_racer_crimson":[45.0,45.0,44.4,44.4,45.0,54.0,54.0],"fig_53_m_adventure_tactical":[51.3,51.3,50.5,50.5,51.3,54.0,54.0],"fig_54_m_cyber_cobalt":[44.8,44.5,43.7,43.7,44.5,54.0,52.6],"fig_55_m_carbon_ninja":[45.8,45.8,45.1,45.1,45.8,54.0,54.0],"fig_56_m_gold_trim_boss":[47.5,47.5,46.7,46.7,47.5,54.0,54.0],"fig_57_m_24k_captain":[46.5,46.2,46.1,46.1,46.2,54.0,54.0],"fig_58_m_master_gunmetal":[49.9,49.7,49.3,49.3,49.7,54.0,54.0],"fig_59_m_imperial_general":[51.4,50.7,51.4,51.4,50.7,54.0,54.0],"fig_60_m_maxblack_king":[49.9,48.9,50.5,50.5,48.9,54.0,54.0],"fig_61_m_standard_125":[52.8,52.6,52.1,52.1,52.6,54.0,54.0],"fig_62_m_daily_110":[54.0,53.9,53.2,53.2,53.9,54.0,54.0],"fig_63_f_urban_125":[54.0,53.5,53.5,53.5,53.5,54.0,54.0],"fig_64_m_business_cargo_110":[51.3,51.2,50.6,50.6,51.2,54.0,54.0],"fig_65_m_swap_electric":[48.7,48.6,48.0,48.0,48.6,54.0,54.0],"fig_66_m_emotion_electric":[52.6,52.4,51.8,51.8,52.4,54.0,54.0],"fig_67_m_highway_125_winter":[45.0,45.0,44.4,44.4,45.0,54.0,54.0],"fig_68_m_max_125":[47.8,47.7,47.1,47.1,47.7,54.0,54.0],"fig_69_f_lounge_125":[53.6,53.4,52.7,52.7,53.4,54.0,54.0],"fig_70_m_classic_125":[53.3,52.9,52.9,52.9,52.9,54.0,54.0],"fig_71_m_grand_350":[49.2,49.0,48.4,48.4,49.0,54.0,54.0],"fig_72_f_smart_electric":[54.0,54.1,53.3,53.3,54.1,54.0,54.0],"fig_73_f_cute_mint_retro":[54.0,53.8,53.2,53.2,53.8,54.0,54.0],"fig_74_f_cute_peach_curve":[54.0,54.0,53.1,53.1,54.0,54.0,54.0],"fig_75_f_cute_lavender_cat":[54.0,53.6,53.2,53.2,53.6,54.0,54.0],"fig_76_f_cute_butter_quilt":[53.5,54.4,53.1,53.1,54.4,54.0,54.0],"fig_77_f_cute_rosegold_pearl":[54.0,53.9,53.1,53.1,53.9,54.0,54.0],"fig_78_f_cute_opal_earmuff":[54.0,53.6,52.8,52.8,53.6,54.0,54.0],"fig_79_f_cute_cherry_blossom":[53.1,52.9,52.4,52.4,52.9,54.0,54.0],"fig_80_f_cute_rosegold_crown":[54.0,53.6,53.5,53.5,53.6,54.0,54.0],"helmet_aero_fullface":[48.5,48.4,47.8,47.8,48.4,54.0,54.0],"helmet_modular_touring":[49.0,48.8,48.3,48.3,48.8,54.0,54.0],"helmet_retro_openface":[47.0,46.9,46.4,46.4,46.9,54.0,54.0],"jacket_classic_leather":[45.3,45.2,44.7,44.7,45.2,54.0,54.0],"kit_night":[51.6,51.5,50.7,50.7,51.5,54.0,54.0],"kit_rain":[52.1,51.9,51.3,51.3,51.9,54.0,54.0],"kit_summer":[50.4,50.3,49.7,49.7,50.3,54.0,54.0],"kit_touring_gt":[43.4,43.2,43.1,43.1,43.2,54.0,54.0],"kit_winter":[48.0,47.7,47.4,47.4,47.7,54.0,54.0],"scooter_black_gold":[47.8,47.4,47.2,47.2,47.4,54.0,54.0],"scooter_electric":[53.1,52.8,52.3,52.3,52.8,54.0,54.0],"scooter_white":[50.7,50.7,49.7,49.7,50.7,54.0,54.0],"suit_onepiece_racing":[50.4,50.1,49.9,49.9,50.1,54.0,54.0],"suit_touring_adventure":[45.6,45.5,44.9,44.9,45.5,54.0,54.0],"bike_cafe_cream_white":[45.3,45.0,45.3,45.3,45.0,54.0,54.0],"bike_naked_olive_matte":[44.3,44.3,43.8,43.8,44.3,54.0,54.0],"bike_adventure_desert_tan":[47.2,47.7,46.7,46.7,47.7,54.0,54.0],"bike_cruiser_matte_black":[40.7,41.2,39.7,39.7,41.2,54.0,54.0],"jacket_black_denim":[46.7,46.7,46.3,46.3,46.7,54.0,54.0],"pants_kevlar_denim":[45.5,45.3,45.3,45.3,45.3,54.0,54.0],"shirt_flannel_protector":[45.8,45.8,45.3,45.3,45.8,54.0,54.0],"jacket_touring_windbreaker":[47.2,47.2,46.7,46.7,47.2,54.0,54.0],"vest_summer_cool_mesh":[47.2,47.2,46.7,46.7,47.2,54.0,54.0],"neck_warmer_classic_check":[48.2,48.4,47.5,47.5,48.4,54.0,54.0],"goggles_bubble_shield":[48.0,48.2,47.5,47.5,48.2,54.0,54.0],"helmet_half_matte_black":[44.3,44.3,44.1,44.1,44.3,54.0,54.0],"neck_gaiter_touring":[46.5,46.7,45.8,45.8,46.7,54.0,54.0],"bag_side_leather_tool":[50.6,50.6,49.9,49.9,50.6,54.0,54.0],"bag_tank_magnetic":[45.3,45.5,44.6,44.6,45.5,54.0,54.0],"deco_barend_mirror_chrome":[44.6,44.6,44.1,44.1,44.6,54.0,54.0],"neck_classic_muffler_wrap":[46.3,46.3,45.8,45.8,46.3,54.0,54.0],"neck_retro_check_muffler":[45.5,45.3,45.0,45.0,45.3,54.0,54.0],"kit_cafe_starter":[45.3,45.3,45.0,45.0,45.3,54.0,54.0]};
  function avatarBucket() {
    var tp = myPos();
    var heading = (tp && tp.heading != null && isFinite(Number(tp.heading))) ? Number(tp.heading) : 0;
    return bucketForHeading(heading);
  }
  function headTopPxFor(base, b) {
    if (base === "modular") { try { return window.ModularAvatar ? window.ModularAvatar.headTop62(modularLoadout()) : 44.9; } catch (eH) { return 44.9; } }
    var row = AVA_HEAD[base] || AVA_HEAD.bike_touring_gt;
    if (!row) return 50;
    if (b.view === "front") return row[5];
    if (b.view === "rear") return row[6];
    if (b.rot === 12) return b.flip === -1 ? row[3] : row[1];
    if (b.rot === -12) return b.flip === -1 ? row[4] : row[2];
    return row[0];
  }
  /* v4.3.76 (#56462): 아바타 62→74px(+약 20%) — 머리 꼭대기 px 도 같은 비율(74/62)로 환산해 이름표 밀착(5px) 유지 */
  var AVA_SIZE_PX = 92, AVA_HEAD_BASE_PX = 62;   /* v4.3.89: 지도 아바타 74→92px (+24%) */
  function avatarHeadPx() {
    try {
      var base = spriteBaseFor(currentMode());
      var v = headTopPxFor(base, avatarBucket()) * (AVA_SIZE_PX / AVA_HEAD_BASE_PX);
      return Math.round(v * 10) / 10;
    } catch (e) { return Math.round(50 * (AVA_SIZE_PX / AVA_HEAD_BASE_PX) * 10) / 10; }
  }
  var avatarRev = 0;
  window.__mxmAvatar = {
    enabled: avatarEnabled,
    setEnabled: setAvatarEnabled,
    bucketForHeading: bucketForHeading,
    bucket: avatarBucket,
    headPx: avatarHeadPx,
    headTopPx: headTopPxFor,
    riding: function () { var tp = myPos(); return num(tp && tp.speed) > 2; },
    headTable: AVA_HEAD,
    base: spriteBaseFor,
    html: avatarHTML,
    mode: currentMode,
    garage: garageEquippedFor,
    equippedFigurineId: equippedFigurineId,
    /* v4.3.77: 장착 즉시 지도 반영 — rev 를 올려 마커 sig 를 바꾸고 지도 오버레이를 1회 재렌더 */
    rev: function () { return avatarRev; },
    refresh: function () { avatarRev += 1; try { if (A().renderMapOverlays) A().renderMapOverlays(); } catch (e) {} },
    baseFor: spriteBaseFor,
    modular: modularLoadout,
  };
  try { if (window.ModularAvatar && window.ModularAvatar.setOnReady) window.ModularAvatar.setOnReady(function () { try { window.__mxmAvatar.refresh(); } catch (e) {} }); } catch (e) {}

  /* ─────────────────────────── 3) 1km당 +1 RPM ─────────────────────────── */
  var rpmLedger = null;
  function loadRpm() {
    if (rpmLedger) return rpmLedger;
    var tg = TG();
    try { rpmLedger = tg && tg.loadRpmLedger ? tg.loadRpmLedger() : lget(LS_RPM, null); } catch (e) { rpmLedger = null; }
    if (!rpmLedger) rpmLedger = tg ? tg.createRpmLedger() : { day: null, dayKmM: 0, dayRpm: 0, totalKmM: 0, totalRpm: 0, anchor: null, dailyCapRpm: 300, entries: [] };
    return rpmLedger;
  }
  function saveRpm() { try { var tg = TG(); if (tg && tg.saveRpmLedger) tg.saveRpmLedger(rpmLedger); else lset(LS_RPM, rpmLedger); } catch (e) {} }
  function ingestRpmTick() {
    if (!isDriving()) return;
    var p = myPos(); if (!p || p.lat == null || p.lng == null) return;
    var tg = TG(); if (!tg) return;
    var now = Date.now();
    var res = tg.ingestGpsPoint(loadRpm(), { lat: num(p.lat), lng: num(p.lng), t: now, accuracyM: p.accuracy != null ? num(p.accuracy) : 20, speedKmh: num(p.speed) }, { mode: currentMode() });
    if (res && res.ok) { saveRpm(); }
  }
  function rpmSummary() {
    var lg = loadRpm();
    return { dayKm: num(lg.dayKmM) / 1000, dayRpm: num(lg.dayRpm), totalRpm: num(lg.totalRpm), cap: num(lg.dailyCapRpm) || 300, cash: 0 };
  }

  /* ─────────────────────────── 4) 74곳 스탬프 ─────────────────────────── */
  var stampState = null;
  function seedSpots() { return (window.__RIDER_CAFE_SPOTS__ || []).slice(); }
  function stampIndexOf() { var idx = {}; seedSpots().forEach(function (s) { idx[s.id] = s; }); return idx; }
  function loadStamp() {
    if (stampState) return stampState;
    var cs = CS();
    try { stampState = lget(LS_STAMP, null); } catch (e) { stampState = null; }
    if (!stampState || !Array.isArray(stampState.stamps)) {
      try { stampState = cs && cs.createStampState ? cs.createStampState() : { version: 1, nextId: 1, stamps: [], dailyCounts: {} }; } catch (e) { stampState = { version: 1, nextId: 1, stamps: [], dailyCounts: {} }; }
    }
    if (!stampState.dailyCounts) stampState.dailyCounts = {};
    return stampState;
  }
  function saveStamp() { lset(LS_STAMP, stampState); }
  function stampedSpotIds() {
    var st = loadStamp(); var out = {};
    (st.stamps || []).forEach(function (x) { if (x && x.spotId) out[x.spotId] = true; });
    return out;
  }
  function stampTitle() {
    var cs = CS(); var st = loadStamp();
    try {
      if (cs && cs.stampSummary) {
        var sum = cs.stampSummary(st, stampIndexOf());
        return { count: sum.uniqueSpots || 0, totalStamps: sum.totalStamps || 0, title: sum.currentTitle || "첫 스탬프 도전", next: sum.nextTitle || null, nextProgress: sum.nextProgress || null, todayStamps: sum.todayStamps || 0, dailyMax: sum.dailyMax || 8, rewardRpm: 0 };
      }
    } catch (e) {}
    var n = (st.stamps || []).length;
    return { count: n, totalStamps: n, title: n >= 1 ? "카페 입문자" : "첫 스탬프 도전", next: null, todayStamps: 0, dailyMax: 8, rewardRpm: 0 };
  }
  function tryStampSpot(spot) {
    var cs = CS(); if (!cs || !cs.confirmStamp) return { ok: false, code: "no_engine" };
    var p = myPos();
    if (!p || p.lat == null) return { ok: false, code: "no_gps", msg: "위치를 먼저 확인해 주세요" };
    var now = Date.now();
    var st = loadStamp();
    var reading = { lat: num(p.lat), lng: num(p.lng), speedKmh: num(p.speed), accuracyM: p.accuracy != null ? num(p.accuracy) : 20, t: now, measuredAt: now };
    var res;
    try { res = cs.confirmStamp(spot, reading, st, { now: now, stopHeldMs: 10000, spotIndex: stampIndexOf() }); } catch (e) { return { ok: false, code: "engine_error", msg: "스탬프 확인 중 문제가 생겼어요" }; }
    if (res && res.ok) { saveStamp(); sfx("confirm"); return { ok: true, spot: spot, summary: stampTitle(), res: res }; }
    return res || { ok: false, code: "not_near" };
  }
  function stampSheet() {
    var spots = seedSpots();
    var p = myPos();
    var stamped = stampedSpotIds();
    var rows = spots.map(function (sp) {
      var d = (p && p.lat != null) ? haversineKm(num(p.lat), num(p.lng), num(sp.lat), num(sp.lng)) : null;
      return { sp: sp, d: d, on: !!stamped[sp.id] };
    });
    if (p && p.lat != null) rows.sort(function (a, b) { return (a.d == null ? 1e9 : a.d) - (b.d == null ? 1e9 : b.d); });
    var sum = stampTitle();
    var list = rows.map(function (r) {
      var sp = r.sp; var distTxt = r.d == null ? "위치 확인 중" : (r.d < 1 ? Math.round(r.d * 1000) + "m" : r.d.toFixed(1) + "km");
      var can = r.d != null && r.d <= 0.3;
      return '<div class="tour-spot' + (r.on ? " on" : "") + '" data-spot-id="' + esc(sp.id) + '">' +
        '<div class="ts-main"><b>' + esc(sp.name) + '</b><small>' + esc(sp.category === "rider_cafe" ? "라이더 카페" : sp.category === "tour_food" ? "맛집" : "명소") + ' · ' + esc(sp.region || "") + ' ' + esc(sp.city || "") + ' · ' + distTxt + '</small></div>' +
        (r.on ? '<span class="tour-spot-on">✓ 인증</span>' : '<button class="tour-btn tour-stamp-btn" type="button" data-tour-stamp="' + esc(sp.id) + '"' + (can ? "" : " disabled") + ' aria-label="' + esc(sp.name) + ' 스탬프 찍기">' + (can ? "스탬프" : "멀어요") + '</button>') +
        '</div>';
    }).join("");
    var _np = Array.isArray(sum.nextProgress) ? sum.nextProgress.map(function (x) { return (x.current != null ? x.current : (x.count != null ? x.count : 0)) + " / " + (x.need != null ? x.need : (x.target != null ? x.target : "")); }).join(" · ") : "";
    var progress = sum.next ? ("다음 칭호: " + sum.next + (_np ? " (" + _np + ")" : "")) : "최고 칭호 달성!";
    var body = '<div class="tour-stamp">' +
      '<div class="tour-stamp-hero"><div class="tsh-badge"><b id="tour-stamp-count">' + sum.count + '</b><small>/ ' + spots.length + '곳</small></div>' +
      '<div class="tsh-main"><small>내 칭호</small><b id="tour-stamp-title">' + esc(sum.title) + '</b>' +
      '<div class="tsh-bar"><i style="width:' + Math.min(100, Math.round(sum.count / Math.max(1, spots.length) * 100)) + '%"></i></div>' +
      '<span>' + esc(progress) + ' · 150m 안에서 서행(시속 15km 이하) 10초면 인증돼요 · 하루 1곳 1회 · RPM 0</span></div></div>' +
      '<div class="tour-spot-list" id="tour-spot-list">' + list + '</div></div>';
    openSheetSafe({
      title: "라이더 카페 74곳 스탬프", desc: "", sheetClass: "sheet-tour-stamp", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-tour-stamp]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.dataset.tourStamp;
            var sp = spots.filter(function (x) { return x.id === id; })[0];
            if (!sp) return;
            var res = tryStampSpot(sp);
            if (res.ok) { toast(sp.name + " 스탬프 인증! (" + res.summary.count + "/74 · " + res.summary.title + ")", "ok"); close(); setTimeout(stampSheet, 40); }
            else {
              var msgs = { out_of_radius: "스탬프를 찍기엔 조금 멀어요 — 가까이 이동해 주세요", moving: "속도를 조금 줄여 주세요 (시속 15km 이하)", accuracy_too_poor: "위치 정확도가 낮아요 — 잠시 후 다시 시도해 주세요", accuracy_retry: "위치 정확도가 부족해요 — 3초 뒤 다시 시도해 주세요", already_stamped: "오늘은 이미 인증한 곳이에요", daily_cap_reached: "오늘 인증 한도를 채웠어요", not_stopped: "10초 정차 확인 중이에요 — 잠시 머물러 주세요", too_soon: "직전 인증과 20분 이상 떨어져야 해요" };
              toast(msgs[res.code] || res.message || res.msg || "아직 인증할 수 없어요", "err");
            }
          });
        });
      },
    });
  }

  /* ─────────────────────────── 5) 개인 핀·메모 (localStorage 전용) ─────────────────────────── */
  function listPins() { var v = lget(LS_PINS, []); return Array.isArray(v) ? v : []; }
  function savePins(arr) { lset(LS_PINS, arr); }
  function addPin(cat, memo, lat, lng) {
    var tg = TG();
    var st = { pins: listPins().map(function (p) { return p; }), nextId: 1, updatedAt: Date.now() };
    try {
      var out = tg && tg.addPersonalPin ? tg.addPersonalPin({ pins: listPins(), nextId: Date.now() }, { category: cat, memo: memo, lat: lat, lng: lng }) : null;
      var pin = out && (out.pin || out.item || out);
      if (pin && pin.id) {
        var arr = listPins(); arr.unshift(pin); savePins(arr);
        return { ok: true, pin: pin };
      }
    } catch (e) {}
    var p2 = { id: "pin_" + Date.now().toString(36), category: cat || "other", memo: String(memo || "").slice(0, 60), lat: num(lat), lng: num(lng), createdAt: Date.now() };
    var arr2 = listPins(); arr2.unshift(p2); savePins(arr2);
    return { ok: true, pin: p2 };
  }
  function sharePins() {
    var tg = TG();
    try { var out = tg && tg.sharePersonalPin ? tg.sharePersonalPin(listPins()[0] || {}) : null; return out; } catch (e) { return null; }
  }
  var PIN_CATS = [
    { key: "toilet", label: "화장실" }, { key: "parking", label: "주차" }, { key: "entrance", label: "출입구" }, { key: "caution", label: "주의" }, { key: "other", label: "기타" },
  ];
  function pinSheet() {
    var pins = listPins();
    var catOpts = PIN_CATS.map(function (c) { return '<option value="' + c.key + '">' + c.label + '</option>'; }).join("");
    var rows = pins.length ? pins.map(function (p) {
      var c = PIN_CATS.filter(function (x) { return x.key === p.category; })[0];
      return '<div class="tour-pin-row" data-pin-id="' + esc(p.id) + '"><span class="tour-pin-cat">' + esc(c ? c.label : "기타") + '</span>' +
        '<span class="tour-pin-memo">' + esc(p.memo || "메모 없음") + '</span>' +
        '<button class="tour-btn tour-btn-ghost" type="button" data-pin-go="' + esc(p.id) + '">지도</button>' +
        '<button class="tour-btn tour-btn-ghost" type="button" data-pin-del="' + esc(p.id) + '">삭제</button></div>';
    }).join("") : '<div class="tour-empty">저장한 개인 핀이 없어요</div>';
    var body = '<div class="tour-pins">' +
      '<div class="tour-pin-form"><label class="tour-lbl" for="tour-pin-cat">분류</label><select id="tour-pin-cat" class="tour-input">' + catOpts + '</select>' +
      '<label class="tour-lbl" for="tour-pin-memo">메모</label><input id="tour-pin-memo" class="tour-input" type="text" maxlength="60" placeholder="예) 24시간 개방 · 2층 입구 옆">' +
      '<button class="tour-btn tour-btn-gold" type="button" id="tour-pin-add">현위치에 개인 핀 저장</button></div>' +
      '<p class="tour-note">개인 핀은 이 기기에만 저장돼요 · 서버 전송 0 · 공유 0 · RPM 0</p>' +
      '<div class="tour-pin-list" id="tour-pin-list">' + rows + '</div></div>';
    openSheetSafe({
      title: "개인 핀 · 메모", desc: "", sheetClass: "sheet-tour-pins", body: body,
      onMount: function (el, close) {
        el.querySelector("#tour-pin-add").addEventListener("click", function () {
          var p = myPos();
          if (!p || p.lat == null) { toast("위치를 먼저 확인해 주세요", "err"); return; }
          var memo = el.querySelector("#tour-pin-memo").value.trim();
          var cat = el.querySelector("#tour-pin-cat").value;
          if (!memo) { toast("메모를 한 줄 적어 주세요", "err"); return; }
          addPin(cat, memo, num(p.lat), num(p.lng));
          toast("개인 핀을 저장했어요 (이 기기에만)", "ok");
          close(); setTimeout(pinSheet, 40);
        });
        el.querySelectorAll("[data-pin-go]").forEach(function (b) {
          b.addEventListener("click", function () {
            var p = pins.filter(function (x) { return x.id === b.dataset.pinGo; })[0];
            if (!p) return; close();
            try { A().mapSetView && A().mapSetView(p.lat, p.lng, 16); } catch (e) {}
            try { A().switchScreen && A().switchScreen("map"); } catch (e) {}
          });
        });
        el.querySelectorAll("[data-pin-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            var arr = listPins().filter(function (x) { return x.id !== b.dataset.pinDel; }); savePins(arr);
            toast("개인 핀을 삭제했어요"); close(); setTimeout(pinSheet, 40);
          });
        });
      },
    });
  }

  /* ─────────────────────────── 6) 외부 내비 1탭 딥링크 ─────────────────────────── */
  function openUrlSmart(url, step) {
    try {
      var nat = window.AndroidRider;
      if (nat && typeof nat.openNaviUrl === "function") {
        var ok = nat.openNaviUrl(String(url));
        if (ok !== false) return true;
      }
      if (nat && typeof nat.openExternalUrl === "function" && /^https?:\/\//i.test(url)) {
        var ok2 = nat.openExternalUrl(String(url));
        if (ok2 !== false) return true;
      }
      if (/^(https?:|market:)/i.test(url)) { window.open(String(url), "_blank", "noopener"); return true; }
    } catch (e) {}
    return false;
  }
  function naviLaunch(appId, target, motorcycle) {
    var nd = ND(); if (!nd) { toast("길찾기 모듈을 불러오지 못했어요", "err"); return null; }
    var res = nd.launchNavi(appId, target, { platform: "android", motorcycle: motorcycle !== false, openUrl: openUrlSmart });
    return res;
  }
  function naviSelectSheet(target) {
    var nd = ND(); var cs = CS();
    var model = nd.getNaviSelectSheetModel(target, { motorcycle: true });
    if (!model || model.ok === false) { toast("목적지 위치를 확인할 수 없어요", "err"); return; }
    var t = model.target;
    var btns = model.buttons.map(function (b) {
      return '<button class="tour-navi-app" type="button" data-navi-app="' + esc(b.appId) + '">' +
        '<span class="tna-main"><b>' + esc(b.label) + '</b><small>' + esc(b.badge) + (b.legCount > 1 ? ' · ' + b.legCount + '구간' : '') + '</small></span>' +
        '<span class="tna-go" aria-hidden="true">›</span></button>';
    }).join("");
    var body = '<div class="tour-navi-select">' +
      '<div class="tour-navi-dest"><small>' + esc(t.typeLabel || "길찾기") + '</small><b>' + esc(t.destinationName || t.name) + '</b>' + (t.address ? '<span>' + esc(t.address) + '</span>' : '') + '</div>' +
      (t.waypoints && t.waypoints.length ? '<p class="tour-note">경유지 ' + t.waypoints.length + '곳 — 앱마다 한 번에 담을 수 있는 수가 달라 구간을 나눠 안내해요</p>' : '') +
      '<div class="tour-navi-apps" id="tour-navi-apps">' + btns + '</div>' +
      '<p class="tour-note">이륜차 경로는 각 앱의 차량 설정에 따라 달라요 · 앱이 없으면 웹 지도 · Play 스토어로 자동 연결돼요</p></div>';
    openSheetSafe({
      title: "길찾기", desc: "", sheetClass: "sheet-tour-navi", body: body,
      onClose: function () { try { R().state; } catch (e) {} },
      onMount: function (el, close) {
        el.querySelectorAll("[data-navi-app]").forEach(function (b) {
          b.addEventListener("click", function () {
            var appId = b.dataset.naviApp;
            close();
            var res = naviLaunch(appId, t, true);
            if (res && res.ok) toast((model.buttons.filter(function (x) { return x.appId === appId; })[0] || {}).label + "로 연결했어요", "ok");
            else if (res && res.code === "no_fallback_succeeded") toast("내비 앱을 열지 못했어요 — 스토어로 이동할게요", "err");
          });
        });
      },
    });
  }
  function tourCourses() {
    var spots = seedSpots(); var byCity = {};
    spots.forEach(function (s) { var k = (s.region || "") + " " + (s.city || ""); (byCity[k] = byCity[k] || []).push(s); });
    var keys = Object.keys(byCity).filter(function (k) { return byCity[k].length >= 4; });
    var courses = [];
    keys.slice(0, 3).forEach(function (k, i) {
      var list = byCity[k].slice(0, 8);
      courses.push({ id: "course_" + (i + 1), name: k.trim() + " 투어 코스", stops: list.map(function (s) { return { name: s.name, lat: s.lat, lng: s.lng, address: s.address }; }) });
    });
    return courses;
  }
  function naviHubSheet() {
    var sections = [
      { key: "shop", label: "상점", sub: "매장 · 상점으로 길찾기" },
      { key: "partner", label: "제휴업체", sub: "정비소 · 타이어 · 리스/렌탈" },
      { key: "cafe", label: "카페 74곳", sub: "전국 라이더 투어 명소" },
      { key: "toilet", label: "화장실", sub: "가까운 개방 화장실" },
      { key: "tour_course", label: "투어 코스", sub: "경유지 최대 8곳" },
    ];
    var body = '<div class="tour-navi-hub" id="tour-navi-hub-list">' + sections.map(function (s) {
      return '<button class="tour-navi-sec" type="button" data-navi-sec="' + s.key + '"><span class="tns-main"><b>' + esc(s.label) + '</b><small>' + esc(s.sub) + '</small></span><span class="tns-go" aria-hidden="true">›</span></button>';
    }).join("") + '<p class="tour-note">내비 앱을 고르면 1탭으로 길을 안내해요 · 카카오내비 · 티맵 · 네이버지도</p></div>';
    openSheetSafe({
      title: "길찾기", desc: "어디로 갈까요?", sheetClass: "sheet-tour-navi-hub", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-navi-sec]").forEach(function (b) {
          b.addEventListener("click", function () { close(); naviTargetListSheet(b.dataset.naviSec); });
        });
      },
    });
  }
  function naviTargetListSheet(sec) {
    var p = myPos(); var nd = ND();
    var items = [];
    if (sec === "cafe") {
      items = seedSpots().map(function (s) { return { type: "cafe", id: s.id, name: s.name, address: s.address, lat: s.lat, lng: s.lng, sub: s.category === "rider_cafe" ? "라이더 카페" : s.category === "food" ? "맛집" : "명소" }; });
    } else if (sec === "partner") {
      try { items = (A().centersList ? A().centersList() : []).map(function (c) { return { type: "partner", id: c.id, name: c.name, address: c.addr || c.address || "", lat: c.lat, lng: c.lng, partnerKind: c.kind || "repair", sub: c.partner ? "제휴 정비소" : "정비소" }; }); } catch (e) {}
    } else if (sec === "shop") {
      try { var all = A().centersList ? A().centersList() : []; items = all.filter(function (c) { return !c.partner; }).slice(0, 80).map(function (c) { return { type: "shop", id: c.id, name: c.name, address: c.addr || c.address || "", lat: c.lat, lng: c.lng, sub: "매장" }; }); } catch (e) {}
    } else if (sec === "toilet") {
      try { var ts = A().publicToiletsInView ? A().publicToiletsInView() : []; items = ts.slice(0, 80).map(function (t) { return { type: "toilet", id: t.id, name: t.name || "공중화장실", address: t.address || "", lat: t.lat, lng: t.lng, sub: "화장실" }; }); } catch (e) {}
      listPins().filter(function (x) { return x.category === "toilet"; }).forEach(function (x) { items.unshift({ type: "toilet", id: x.id, name: x.memo || "내 화장실 핀", address: "", lat: x.lat, lng: x.lng, sub: "개인 핀" }); });
    } else if (sec === "tour_course") {
      items = tourCourses().map(function (c) { return { type: "tour_course", id: c.id, name: c.name, stops: c.stops, lat: c.stops[c.stops.length - 1].lat, lng: c.stops[c.stops.length - 1].lng, sub: "경유지 " + (c.stops.length - 1) + "곳" }; });
    }
    if (p && p.lat != null) items.forEach(function (it) { it.d = haversineKm(num(p.lat), num(p.lng), num(it.lat), num(it.lng)); });
    items = items.filter(function (it) { return isFinite(num(it.lat)) && isFinite(num(it.lng)) && num(it.lat) !== 0; });
    if (p && p.lat != null) items.sort(function (a, b) { return (a.d == null ? 1e9 : a.d) - (b.d == null ? 1e9 : b.d); });
    var rows = items.slice(0, 80).map(function (it, i) {
      var dtxt = it.d == null ? "" : (it.d < 1 ? Math.round(it.d * 1000) + "m" : it.d.toFixed(1) + "km");
      return '<button class="tour-navi-target" type="button" data-navi-idx="' + i + '"><span class="tnt-main"><b>' + esc(it.name) + '</b><small>' + esc(it.sub || "") + (dtxt ? " · " + dtxt : "") + '</small></span><span class="tnt-go" aria-hidden="true">길찾기 ›</span></button>';
    }).join("");
    var body = '<div class="tour-navi-list" id="tour-navi-targets">' + (rows || '<div class="tour-empty">표시할 장소가 없어요</div>') + '</div>';
    openSheetSafe({
      title: ({ shop: "상점", partner: "제휴업체", cafe: "카페 74곳", toilet: "화장실", tour_course: "투어 코스" })[sec] || "길찾기", desc: "", sheetClass: "sheet-tour-navi-list", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-navi-idx]").forEach(function (b) {
          b.addEventListener("click", function () {
            var it = items[+b.dataset.naviIdx]; if (!it) return;
            close();
            var res;
            if (it.type === "cafe") res = nd.buildNaviTargetFromSpot ? nd.buildNaviTargetFromSpot(spotOf(it.id) || it) : nd.buildNaviTarget(it);
            else if (it.type === "partner") res = nd.buildNaviTargetFromPartner ? nd.buildNaviTargetFromPartner(it) : nd.buildNaviTarget(it);
            else if (it.type === "shop") res = nd.buildNaviTargetFromShop ? nd.buildNaviTargetFromShop(it) : nd.buildNaviTarget(it);
            else if (it.type === "toilet") res = nd.buildNaviTargetFromToilet ? nd.buildNaviTargetFromToilet(it) : nd.buildNaviTarget(it);
            else if (it.type === "tour_course") res = nd.buildNaviTargetFromTourCourse ? nd.buildNaviTargetFromTourCourse(it) : nd.buildNaviTarget(it);
            if (res && res.ok) naviSelectSheet(res.target); else toast("좌표를 확인할 수 없어요", "err");
          });
        });
      },
    });
  }
  function spotOf(id) { var a = seedSpots(); for (var i = 0; i < a.length; i += 1) if (a[i].id === id) return a[i]; return null; }

  /* ─────────────────────────── 7) 프로모션 골드 반짝임 + 1회 알림음 ─────────────────────────── */
  var promoAck = null;
  function loadAck() { if (!promoAck) promoAck = lget(LS_PROMO, { alerted: {}, acked: {} }); if (!promoAck.alerted) promoAck.alerted = {}; if (!promoAck.acked) promoAck.acked = {}; return promoAck; }
  function saveAck() { lset(LS_PROMO, promoAck); }
  var promoShimmer = false;
  function promoKey(p) { return String(p.id || p.text || "") + "|" + num(p.startAt); }
  function chimeOnce() {
    try {
      var vol = 0.7;
      try { var cfg = A().safetyAlertCfg ? A().safetyAlertCfg() : null; if (cfg && cfg.alarmVol != null) vol = Math.max(0, Math.min(100, +cfg.alarmVol)) / 100; } catch (e) {}
      if (!(vol > 0)) return false;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      if (!chimeOnce._ctx) chimeOnce._ctx = new AC();
      var ctx = chimeOnce._ctx; if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
      var t0 = ctx.currentTime + 0.02;
      [[880, 0], [1320, 0.11]].forEach(function (pair) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(pair[0], t0 + pair[1]);
        g.gain.setValueAtTime(0.0001, t0 + pair[1]);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.22), t0 + pair[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + pair[1] + 0.32);
        o.connect(g); g.connect(ctx.destination); o.start(t0 + pair[1]); o.stop(t0 + pair[1] + 0.36);
      });
      return true;
    } catch (e) { return false; }
  }
  function applyShimmer() {
    var chip = document.getElementById("map-promo-chip");
    var card = document.getElementById("map-iocard");
    if (chip) chip.classList.toggle("promo-shimmer", !!promoShimmer);
    if (card) card.classList.toggle("promo-shimmer-card", !!promoShimmer);
    var pop = document.getElementById("promo-pop-list");
    if (pop) pop.classList.toggle("promo-shimmer-list", !!promoShimmer);
  }
  function onPromos(list) {
    var now = Date.now(); var ack = loadAck(); var active = false;
    (list || []).forEach(function (p) {
      var k = promoKey(p);
      var exists = !!ack.alerted[k];
      var started = p.startAt && now >= num(p.startAt);
      if (!exists) {
        ack.alerted[k] = now;
        if (!ack.acked[k]) {
          active = true;
          if (!chimeOnce._played) chimeOnce._played = {};
          if (chimeOnce() && !chimeOnce._played[k]) { chimeOnce._played[k] = true; }
        }
      } else if (started && !ack.acked[k]) {
        active = true;
      } else if (!ack.acked[k] && !started) {
        active = true; // 예정 미션 — 확인 전까지 반짝임 유지
      }
    });
    saveAck();
    promoShimmer = active;
    applyShimmer();
    return promoShimmer;
  }
  function onPromoSheetClosed() {
    var ack = loadAck();
    var list = [];
    try { list = (window.__rider.promoShimmerList ? window.__rider.promoShimmerList() : (window.__rider.getState().promos || [])); } catch (e) {}
    list.forEach(function (p) { ack.acked[promoKey(p)] = Date.now(); });
    saveAck();
    promoShimmer = false;
    applyShimmer();
  }
  function promoShimmerState() { return { shimmer: promoShimmer, ack: loadAck() }; }

  /* ─────────────────────────── 8) 프리미엄 통합 캡슐 프리뷰 ─────────────────────────── */
  var svgTorch = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l1 3.5-2 2V12H10V8.5L8 6.5z"/><path d="M10 12h4v6.5a2 2 0 0 1-2 2 2 2 0 0 1-2-2z"/></svg>';
  var svgCam = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 22 20H2z"/><path d="M12 9.6v4.8"/><circle cx="12" cy="17" r=".6" fill="currentColor" stroke="none"/></svg>';
  function capsuleData() {
    var s = state(); var tt = (s && s.today) || {};
    var done = num(tt.done != null ? tt.done : (tt.deliveries != null ? tt.deliveries : 12));
    var cancel = num(tt.cancel != null ? tt.cancel : 1);
    var total = num(tt.total != null ? tt.total : 184500);
    var p = myPos(); var speed = Math.round(num(p && p.speed));
    var goal = 0; try { goal = Math.round(num(s && s.today && s.today.goalRate)); } catch (e) {}
    if (!goal) goal = total > 0 ? Math.min(100, Math.round(total / 250000 * 100)) : 0;
    var camM = 0; try { var ca = s && s.camAlert; camM = ca ? Math.round(num(ca.distM)) : 0; } catch (e) {}
    return { speed: speed || 52, done: done || 12, cancel: cancel, amount: total || 184500, goal: goal || 68, camM: camM || 120, limit: 50, pending: promoShimmer ? 1 : 0, torch: false };
  }
  function capsuleHTML(size, d, opts) {
    var o = opts || {};
    var sz = size === "small" ? "small" : size === "large" ? "large" : "medium";
    var torchOn = o.torch ? " on" : "";
    var edge = "";
    if (o.overspeed) edge += " edge-red"; if (o.camera) edge += " edge-amber";
    var torch = '<button class="mxc-torch' + torchOn + '" type="button" data-mxc-torch="1" aria-label="라이트 켜기/끄기" aria-pressed="' + (o.torch ? "true" : "false") + '">' + svgTorch + '</button>';
    if (sz === "small") {
      return '<div class="mxc small' + edge + (o.torch ? " torch-on" : "") + '" data-cap-size="small" role="group" aria-label="플로팅 캡슐 소 44dp">' +
        '<span class="mxc-block mxc-speed"><b>' + d.speed + '</b><span>km/h</span></span>' +
        '<span class="mxc-vdiv" aria-hidden="true"></span>' +
        '<span class="mxc-block mxc-amount"><b>' + fmtInt(d.amount) + '</b><span>원</span></span>' +
        '<span class="mxc-vdiv" aria-hidden="true"></span>' + torch + '</div>';
    }
    if (sz === "medium") {
      return '<div class="mxc medium' + edge + (o.torch ? " torch-on" : "") + '" data-cap-size="medium" role="group" aria-label="플로팅 캡슐 중 56dp">' +
        '<span class="mxc-block mxc-speed"><b>' + d.speed + '</b><span>km/h</span></span>' +
        '<span class="mxc-vdiv" aria-hidden="true"></span>' +
        '<span class="mxc-block mxc-count"><b>' + d.done + '</b><span>건</span></span>' +
        '<span class="mxc-vdiv" aria-hidden="true"></span>' +
        '<span class="mxc-block mxc-amount"><b>' + fmtInt(d.amount) + '</b><span>원</span></span>' +
        '<span class="mxc-alert' + (o.camera ? " on" : "") + '" aria-hidden="true">' + svgCam + '</span>' +
        '<span class="mxc-vdiv" aria-hidden="true"></span>' + torch + '</div>';
    }
    return '<div class="mxc large' + edge + (o.torch ? " torch-on" : "") + '" data-cap-size="large" role="group" aria-label="플로팅 캡슐 대 72dp">' +
      '<div class="mxc-l-row mxc-l-top">' +
      '<span class="mxc-block mxc-speed"><b>' + d.speed + '</b><span>km/h</span></span>' +
      '<span class="mxc-limit" aria-label="제한속도 ' + d.limit + '"><b>' + d.limit + '</b></span>' +
      '<span class="mxc-vdiv" aria-hidden="true"></span>' +
      '<span class="mxc-block mxc-count"><small>완료</small><b>' + d.done + '</b><small>취소</small><b class="cancel">' + d.cancel + '</b></span>' +
      '<span class="mxc-vdiv" aria-hidden="true"></span>' +
      '<span class="mxc-cam' + (o.camera ? " on" : "") + '" aria-label="단속카메라 ' + d.camM + 'm">' + svgCam + '<b>' + d.camM + '<small>m</small></b></span>' +
      '</div>' +
      '<div class="mxc-l-row mxc-l-bot">' +
      '<span class="mxc-block mxc-amount"><small>오늘</small><b>' + fmtInt(d.amount) + '</b><span>원</span></span>' +
      '<span class="mxc-goal" aria-label="목표 진행 ' + d.goal + '%"><span class="mxc-goal-track"><i style="width:' + Math.max(3, Math.min(100, d.goal)) + '%"></i></span><small>목표 ' + d.goal + '%</small></span>' +
      '<span class="mxc-dot' + (d.pending ? " show" : "") + '" aria-label="예정 미션 있음" title="예정 미션 있음"></span>' +
      '</div>' + torch + '</div>';
  }
  function capsulePreviewSheet() {
    var d = capsuleData();
    var body = '<div class="mxc-showcase" id="mxc-showcase">' +
      '<div class="mxcs-row"><span class="mxcs-lbl">소 · 44dp</span>' + capsuleHTML("small", d, { torch: false }) + '</div>' +
      '<div class="mxcs-row"><span class="mxcs-lbl">중 · 56dp</span>' + capsuleHTML("medium", d, { torch: false }) + '</div>' +
      '<div class="mxcs-row"><span class="mxcs-lbl">대 · 72dp</span>' + capsuleHTML("large", d, { torch: false, camera: true }) + '</div>' +
      '<div class="mxcs-row"><span class="mxcs-lbl">라이트 ON · 골드 엣지</span>' + capsuleHTML("medium", d, { torch: true }) + '</div>' +
      '<p class="tour-note">크기마다 보이는 정보가 달라요 — 소: 속도·금액 / 중: 속도·건수·금액·카메라 / 대: 2줄 계기판(제한속도·완료·취소·카메라·목표 게이지·예정 미션 반짝)</p></div>';
    openSheetSafe({
      title: "플로팅 캡슐 미리보기", desc: "", sheetClass: "sheet-tour-capsule", body: body,
      onMount: function (el) {
        el.querySelectorAll("[data-mxc-torch]").forEach(function (b) { b.addEventListener("click", function () { var on = b.classList.toggle("on"); b.setAttribute("aria-pressed", on ? "true" : "false"); var cap = b.closest(".mxc"); if (cap) cap.classList.toggle("torch-on", on); }); });
      },
    });
  }
  function settingsSheet() {
    var mode = currentMode();
    var av = avatarEnabled();
    var body = '<div class="tour-settings">' +
      '<div class="tour-set-row"><div><b>모드</b><small>라이더가 기본이에요</small></div>' +
      '<div class="tour-seg" id="tour-set-mode"><button type="button" data-set-mode="casual" class="' + (mode === "casual" ? "on" : "") + '">라이더</button><button type="button" data-set-mode="delivery" class="' + (mode === "delivery" ? "on" : "") + '">전업</button></div></div>' +
      '<div class="tour-set-row"><div><b>지도 맥시미</b><small>장착한 바이크가 8방향으로 달려요</small></div>' +
      '<div class="tour-seg" id="tour-set-avatar"><button type="button" data-set-avatar="1" class="' + (av ? "on" : "") + '">ON</button><button type="button" data-set-avatar="0" class="' + (!av ? "on" : "") + '">OFF</button></div></div>' +
      '<button class="tour-btn tour-btn-ghost tour-btn-block" type="button" id="tour-set-garage">내 차고 열기</button>' +
      '<button class="tour-btn tour-btn-ghost tour-btn-block" type="button" id="tour-set-capsule">플로팅 캡슐 미리보기</button>' +
      '<button class="tour-btn tour-btn-ghost tour-btn-block" type="button" id="tour-set-pins">개인 핀 · 메모</button>' +
      '</div>';
    openSheetSafe({
      title: "라이더 모드 · 맥시미", desc: "", sheetClass: "sheet-tour-settings", body: body,
      onMount: function (el, close) {
        el.querySelectorAll("[data-set-mode]").forEach(function (b) { b.addEventListener("click", function () { setMode(b.dataset.setMode); close(); }); });
        el.querySelectorAll("[data-set-avatar]").forEach(function (b) { b.addEventListener("click", function () { setAvatarEnabled(b.dataset.setAvatar === "1"); toast(b.dataset.setAvatar === "1" ? "지도 맥시미 ON" : "지도 맥시미 OFF"); close(); }); });
        el.querySelector("#tour-set-garage").addEventListener("click", function () { close(); garageSheet(); });
        el.querySelector("#tour-set-capsule").addEventListener("click", function () { close(); capsulePreviewSheet(); });
        el.querySelector("#tour-set-pins").addEventListener("click", function () { close(); pinSheet(); });
      },
    });
  }

  /* ─────────────────────────── 공통 시트 래퍼 ─────────────────────────── */
  function openSheetSafe(opts) {
    var a = A();
    if (a && typeof a.openSheet === "function") { try { return a.openSheet(opts); } catch (e) {} }
    toast("화면을 열지 못했어요", "err");
    return null;
  }

  /* ─────────────────────────── 모드 바 DOM ─────────────────────────── */
  function injectModeBar() {
    if (document.getElementById("tour-modebar")) return;
    var el = document.createElement("div");
    el.id = "tour-modebar";
    el.className = "tour-modebar";
    el.setAttribute("role", "tablist");
    el.setAttribute("aria-label", "라이더 모드 — 라이더 · 전업 라이더");
    el.innerHTML =
      '<button class="tour-mode-btn" type="button" role="tab" data-tour-mode="casual" aria-selected="true"><span class="tmb-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="16.5" r="3"/><circle cx="18.5" cy="16.5" r="3"/><path d="M5.5 16.5l3.5-7h5.5l2 7M9 9.5h5M14 9.5l4 7"/></svg></span>라이더</button>' +
      '<button class="tour-mode-btn" type="button" role="tab" data-tour-mode="delivery" aria-selected="false"><span class="tmb-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="7" width="16" height="11" rx="2.5"/><path d="M8 7V4.5h8V7M9 13h6"/></svg></span>전업 라이더</button>' +
      '<button class="tour-mode-garage" type="button" id="tour-open-garage" aria-label="내 차고 열기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V9l8-5 8 5v11"/><path d="M8 20v-6h8v6"/></svg></button>';
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      var g = e.target.closest("#tour-open-garage");
      if (g) { garageSheet(); return; }
      var b = e.target.closest("[data-tour-mode]");
      if (b) { if (b.dataset.tourMode !== currentMode()) { setMode(b.dataset.tourMode); sfx("toggle"); } }
    });
    renderModeBar();
    /* v4.3.102: 800ms 상시 setInterval 제거(모드 바는 항상 숨김 — 강제 레이아웃·전역 스타일 재계산 0.8초마다) → resize·3초 tick·화면 전환 때만 */
    window.addEventListener("resize", positionModeBar);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { try { positionModeBar(); } catch (e) {} } });
    positionModeBar();
  }
  var _pmTop = -1;
  function positionModeBar() {
    var el = document.getElementById("tour-modebar"); if (!el) return;
    /* v4.3.75 (#56221): 지도 위 [라이더 | 전업 라이더] 모드 바는 대기·운행 모두 항상 숨김.
       모드 선택·전환은 [운행 시작] 시트와 내 차고에서만! 지도 상단 공간은 항상 깨끗하게(--tour-mid-pad: 0px). */
    if (!el.classList.contains("hidden")) el.classList.add("hidden");
    try {
      var _t0 = document.getElementById("map-top"); var _tp0 = 84;
      if (_t0) { var _tr0 = _t0.getBoundingClientRect(); if (_tr0.height > 0) _tp0 = Math.max(44, _tr0.bottom + 6); }
      var _want = Math.round(_tp0 + 6);
      if (_want !== _pmTop) { _pmTop = _want; document.documentElement.style.setProperty("--tour-promo-top", _want + "px"); }
      document.documentElement.style.setProperty("--tour-mid-pad", "0px");
    } catch (e) {}
  }
  function renderModeBar() {
    var el = document.getElementById("tour-modebar"); if (!el) return;
    var m = currentMode();
    el.querySelectorAll("[data-tour-mode]").forEach(function (b) {
      var on = b.dataset.tourMode === m;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    var g = garageEquippedFor(m);
    var gi = document.getElementById("tour-open-garage");
    if (gi) { gi.setAttribute("aria-label", "내 차고 — " + g.label); gi.title = "내 차고 · " + g.label; }
  }
  function refreshGarageBadge() { renderModeBar(); }

  /* ─────────────────────────── 주기 틱 (RPM · 모드바 위치) ─────────────────────────── */
  function _tourBg() {
    try { return !!(document.hidden || (window.__rider && window.__rider.state && window.__rider.state.power && window.__rider.state.power.bg)); } catch (e) { return false; }
  }
  function tick() {
    if (_tourBg()) return; /* v4.3.102: 백그라운드·화면 꺼짐에선 3초 tick 정지 */
    try { ingestRpmTick(); } catch (e) {}
    try { positionModeBar(); } catch (e) {}
    try { applyShimmer(); } catch (e) {}
  }

  /* ─────────────────────────── 초기화 ─────────────────────────── */
  var inited = false;
  function init() {
    if (inited) return; inited = true;
    try { loadMode(); } catch (e) {}
    try { injectModeBar(); } catch (e) { console.error(e); }
    try {
      var _nh = document.getElementById("tour-navi-hub");
      if (_nh && !_nh.dataset.bound) { _nh.dataset.bound = "1"; _nh.addEventListener("click", function () { naviHubSheet(); }); }
    } catch (e) {}
    try { loadRpm(); loadStamp(); } catch (e) {}
    setInterval(tick, 3000);
    setTimeout(function () { try { onPromos((state().promos) || []); } catch (e) {} }, 800);
    // 커뮤니티 탭도 같이 초기화
    try { if (window.__mxmCommunity && window.__mxmCommunity.init) window.__mxmCommunity.init(); } catch (e) {}
  }
  window.__riderTour = {
    getMode: currentMode, setMode: setMode, syncMode: syncMode, modeLabel: modeLabel,
    garageEquippedFor: garageEquippedFor, equipGarageItem: equipGarageItem,
    openGarageSheet: garageSheet, openStampSheet: stampSheet, openPinSheet: pinSheet,
    openSettingsSheet: settingsSheet, openCapsulePreview: capsulePreviewSheet,
    openEquipLobby: openEquipLobby,
    openNaviHub: naviHubSheet, naviSelectSheet: naviSelectSheet, naviTargetListSheet: naviTargetListSheet,
    naviLaunch: naviLaunch, tourCourses: tourCourses,
    addPin: addPin, listPins: listPins, savePins: savePins, tryStampSpot: tryStampSpot, stampTitle: stampTitle, seedSpots: seedSpots,
    rpmSummary: rpmSummary, ingestRpmTick: ingestRpmTick, loadRpm: loadRpm, saveRpm: saveRpm,
    avatarHTML: avatarHTML, setAvatarEnabled: setAvatarEnabled, avatarEnabled: avatarEnabled, equippedFigurineId: equippedFigurineId,
    bucketForHeading: bucketForHeading, spriteBaseFor: spriteBaseFor, avatarSetOf: avatarSetOf, AVATAR_FALLBACK: AVATAR_FALLBACK,
    capsuleHTML: capsuleHTML, capsuleData: capsuleData,
    onPromos: onPromos, onPromoSheetClosed: onPromoSheetClosed, promoShimmerState: promoShimmerState, chimeOnce: chimeOnce,
    applyShimmer: applyShimmer,
    _refreshGarage: function () { renderModeBar(); positionModeBar(); },
    _ls: { LS_MODE: LS_MODE, LS_RPM: LS_RPM, LS_PINS: LS_PINS, LS_STAMP: LS_STAMP, LS_PROMO: LS_PROMO, LS_AVATAR: LS_AVATAR },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { /* wait rider */ });
  (function wait() {
    if (window.__rider && window.__rider.actions && typeof window.__rider.actions.openSheet === "function") { init(); return; }
    setTimeout(wait, 120);
  })();
})();
