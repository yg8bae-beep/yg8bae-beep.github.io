

import { ECON_ITEM_MAP, ECON_SET_MAP, ECON_RARITY, ECON_TIER_THEME, tierKeyOf } from "./economy.js";

(function () {
  "use strict";
  if (window.__MXM118__ && window.__MXM118__.version) return;

  var VERSION = "4.3.129";
  var TOP5_FALLBACK = ["mk_bike_tk_luxe_commuter_125", "mk_bike_tk_sport_scooter_155", "mk_bike_tp_flat_utility_125", "mk_bike_bv_urban_adv_scooter_400", "mk_bike_ev_swap_scooter_68"];
  var HERO_ITEM = "mk_bike_tk_luxe_commuter_125";
  var PAGE = 24;
  var MAP_SIZE = 184, MAP_ANCHOR = { x: 46, y: 83.375 };
  var SLOT_LABEL = { bike: "바이크", box: "배달통", jacket: "재킷", helmet: "헬멧", gloves: "장갑", pants: "팬츠", shoes: "신발", mount: "거치대", cupholder: "물병거치대", bluetooth: "블루투스", base: "캐릭터" };
  var SLOT_ORDER = ["bike", "box", "jacket", "helmet", "gloves", "pants", "shoes", "mount", "cupholder", "bluetooth", "base"];
  var BIKE_CC_CHIPS = [{ k: "all", l: "전체" }, { k: "ev", l: "전기" }, { k: "le125", l: "125cc 이하" }, { k: "cc126", l: "126~249cc" }, { k: "cc250", l: "250~500cc" }, { k: "cc500", l: "500cc+" }, { k: "cycle", l: "자전거" }, { k: "car", l: "차량" }];
  var BIKE_GENRE_CHIPS = [{ k: "all", l: "전체" }, { k: "scooter", l: "스쿠터" }, { k: "naked", l: "네이키드" }, { k: "replica", l: "레플리카" }, { k: "cruiser", l: "크루저" }, { k: "adventure", l: "어드벤처" }, { k: "tourer", l: "투어러" }];
  var BIKE_CLASS = {
    mk_bike_pulse_white: ["le125", "scooter"], mk_bike_retro_mint: ["le125", "scooter"], mk_bike_cafe_amber: ["cc250", "naked"],
    mk_bike_trail_olive: ["le125", "adventure"], mk_bike_adv_sand: ["cc250", "adventure"], mk_bike_maxi_obsidian: ["cc250", "tourer"],
    mk_bike_s1_obsidian_gold: ["cc250", "tourer"], mk_bike_metro_pearl: ["le125", "scooter"], mk_bike_cub_cream: ["le125", "scooter"],
    mk_bike_eco_swap_white: ["ev", "scooter"], mk_bike_step_blue: ["le125", "scooter"], mk_bike_cargo_yellow: ["le125", "scooter"],
    mk_bike_sport_crimson: ["cc250", "replica"], mk_bike_cruiser_matte: ["cc250", "cruiser"], mk_bike_electric_lime: ["ev", "scooter"],
    mk_bike_tourer_cobalt: ["cc250", "tourer"], mk_bike_scrambler_bronze: ["cc250", "naked"], mk_bike_bobber_cream: ["cc250", "cruiser"],
    mk_bike_trike_silver: ["le125", "scooter"], mk_bike_underbone_mint: ["le125", "scooter"], mk_bike_supermoto_orange: ["cc250", "naked"],
    mk_bike_longtail_ev_teal: ["ev", ""], mk_bike_plum_classic_scooter: ["le125", "scooter"], mk_bike_wine_cafe_racer: ["cc250", "naked"],
    mk_bike_pas_fat_ebike: ["ev", ""], mk_bike_throttle_ev_mini: ["ev", ""], mk_bike_city_hybrid_cycle: ["cycle", ""],
    mk_bike_car_kei_mint: ["car", ""], mk_bike_fold_minivelo_ebike: ["ev", ""], mk_bike_stepthru_city_ebike: ["ev", ""],
    mk_bike_fullsup_moped_ebike: ["ev", "scooter"], mk_bike_trekking_mtb_ebike: ["ev", ""], mk_bike_cargo_longtail_ebike: ["ev", ""],
    mk_bike_micro_fold_ebike: ["ev", ""], mk_bike_car_sedan_pearl: ["car", ""], mk_bike_car_suv_charcoal: ["car", ""],
    mk_bike_tk_luxe_commuter_125: ["le125", "scooter"], mk_bike_tk_sport_scooter_155: ["cc126", "scooter"], mk_bike_tp_flat_utility_125: ["le125", "scooter"],
    mk_bike_bv_urban_adv_scooter_400: ["cc250", "adventure"], mk_bike_ev_swap_scooter_68: ["ev", "scooter"],
    mk_bike_urban_stream_125_pearl_white: ["le125", "scooter"], mk_bike_urban_stream_125_slate_blue: ["le125", "scooter"],
    mk_bike_neo_stride_125_matte_obsidian: ["le125", "scooter"], mk_bike_neo_stride_125_metallic_silver: ["le125", "scooter"],
    mk_bike_touring_grand_300_gunmetal_dark: ["cc250", "tourer"], mk_bike_touring_grand_300_bronze_matte: ["cc250", "tourer"],
    mk_bike_apex_luxe_350_titanium_gray: ["cc250", "tourer"], mk_bike_apex_luxe_350_deep_navy: ["cc250", "tourer"],
    mk_bike_trail_scout_160_tactical_sand: ["cc126", "adventure"], mk_bike_trail_scout_160_charcoal_orange: ["cc126", "adventure"],
    mk_bike_classic_retro_110_cream_ivory: ["le125", "scooter"], mk_bike_classic_retro_110_forest_sage: ["le125", "scooter"]
  };
  function bikeClassOf(id) { var c = BIKE_CLASS[id]; return c ? { cc: c[0], genre: c[1] } : { cc: "", genre: "" }; }
  function bikeSlotAll() { try { var st = econState(); var items = (st && st.items) || []; return items.filter(function (it) { return it.type === "bike" && isMk(it.id); }); } catch (e) { return []; } }
  function bikeFilterCounts() {
    var all = bikeSlotAll(); var cc = {}, g = {}, total = 0;
    all.forEach(function (it) {
      var c = bikeClassOf(it.id);
      if (c.cc === "car") { cc.car = (cc.car || 0) + 1; return; }
      total += 1; cc[c.cc || "other"] = (cc[c.cc || "other"] || 0) + 1;
      if (c.genre) g[c.genre] = (g[c.genre] || 0) + 1;
    });
    return { cc: cc, genre: g, total: total, car: cc.car || 0 };
  }
  function applyBikeFilters(list) {
    var cc = UI.cc || "all", g = UI.genre || "all";
    return list.filter(function (it) {
      var c = bikeClassOf(it.id);
      if (cc === "car") return c.cc === "car";
      if (c.cc === "car") return false;
      if (cc !== "all" && c.cc !== cc) return false;
      if (g !== "all" && c.genre !== g) return false;
      return true;
    });
  }
  function bikeFilterChipsHTML() {
    if ((UI.slot || "bike") !== "bike") return "";
    var cnt = bikeFilterCounts();
    var h = '<div class="spp-filters" id="spp-filters">';
    h += '<div class="spp-subchips spp-bf-row" id="spp-bf-cc" role="tablist" aria-label="배기량(cc)·차량 필터">';
    BIKE_CC_CHIPS.forEach(function (c) {
      var n = c.k === "all" ? cnt.total : (cnt.cc[c.k] || 0);
      if (c.k !== "all" && n <= 0) return;
      var on = (UI.cc || "all") === c.k;
      h += '<button class="spp-sub spp-bf' + (on ? " on" : "") + '" type="button" role="tab" aria-selected="' + on + '" data-spp-cc="' + esc(c.k) + '">' + esc(c.l) + ' <i class="spp-bf-n">' + n + "</i></button>";
    });
    var gOn = (UI.genre || "all") !== "all";
    var gLabel = "장르";
    if (gOn) { for (var gi = 0; gi < BIKE_GENRE_CHIPS.length; gi++) if (BIKE_GENRE_CHIPS[gi].k === UI.genre) gLabel = BIKE_GENRE_CHIPS[gi].l; }
    h += '<button class="spp-sub spp-bf spp-bf-toggle' + (gOn || UI.genreOpen ? " on" : "") + '" type="button" id="spp-bf-gtoggle" data-spp-gopen="1" aria-expanded="' + (!!UI.genreOpen) + '">' + esc(gLabel) + ' <i class="spp-bf-caret" aria-hidden="true">' + (UI.genreOpen ? "▴" : "▾") + "</i></button>";
    h += "</div>";
    if (UI.genreOpen) {
      h += '<div class="spp-subchips spp-bf-row spp-bf-genre" id="spp-bf-genre" role="tablist" aria-label="장르별 필터">';
      BIKE_GENRE_CHIPS.forEach(function (c) {
        var n = c.k === "all" ? cnt.total : (cnt.genre[c.k] || 0);
        if (c.k !== "all" && n <= 0) return;
        var on = (UI.genre || "all") === c.k;
        h += '<button class="spp-sub spp-bf' + (on ? " on" : "") + '" type="button" role="tab" aria-selected="' + on + '" data-spp-genre="' + esc(c.k) + '">' + esc(c.l) + ' <i class="spp-bf-n">' + n + "</i></button>";
      });
      h += "</div>";
    }
    return h + "</div>";
  }

  
  var GEAR_REMASTER = {
    bag_side_leather_tool: 1, bag_tank_magnetic: 1, bike_adventure_desert_tan: 1, bike_adventure_dual: 1,
    bike_cafe_cream_white: 1, bike_naked_olive_matte: 1, bike_sport_superbike: 1, bike_touring_gt: 1,
    boots_touring_highcut: 1, deco_barend_mirror_chrome: 1, glove_allseason_short: 1, glove_half_finger_tour: 1,
    glove_long_racing: 1, goggles_bubble_shield: 1, helmet_half_matte_black: 1, jacket_black_denim: 1,
    jacket_touring_windbreaker: 1, neck_gaiter_touring: 1, neck_retro_check_muffler: 1, neck_warmer_classic_check: 1,
    pants_kevlar_denim: 1, shirt_flannel_protector: 1, vest_summer_cool_mesh: 1,
    /* v4.3.129 — 라이더 투어링 잔여 15종 리마스터 머지 (shop_touring_rem15_20261231) */
    bike_classic_cafe: 1, bike_cruiser_matte_black: 1, bike_mid_cruiser: 1, bike_street_naked: 1, box_black_alu_top: 1, box_monoblack_slim: 1, box_silver_alu_top: 1, box_touring_trilogy_set: 1, helmet_aero_fullface: 1, helmet_modular_touring: 1, helmet_retro_openface: 1, jacket_classic_leather: 1, neck_classic_muffler_wrap: 1, suit_onepiece_racing: 1, suit_touring_adventure: 1
  };
  function gearRemasterURL(id) { var k = String(id == null ? "" : id); return GEAR_REMASTER[k] ? ("assets/shop/gear/" + k + ".webp") : ""; }
  try { window.__RIDER_GEAR_ART__ = { ids: Object.keys(GEAR_REMASTER), has: function (id) { return !!GEAR_REMASTER[String(id == null ? "" : id)]; }, url: gearRemasterURL }; } catch (eGA) { }

  
  var TOUR_SLOT = { bike: "bike", helmet: "helmet", eyewear: "eyewear", outfit: "outfit", glove: "gloves", shoes: "boots", pants: "pants", neck: "neck", bag: "bag", deco: "deco", cargo_box: "box" };
  function tourItems() { try { return (window.__RIDER_TOURING_197__ && window.__RIDER_TOURING_197__.items) || []; } catch (e) { return []; } }
  function tourItemById(id) { var a = tourItems(); for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === id) return a[i]; return null; }
  function tourEquipped() {
    var out = {};
    try {
      var D = window.DualMode77; if (!D || typeof D.presetOf !== "function") return out;
      var p = D.presetOf("casual") || {}; var it = p.items || {};
      var ex = (it && typeof it.extra === "object" && it.extra) ? it.extra : {};
      out.bike = it.bike || ""; out.helmet = it.helmet || ""; out.outfit = it.outfit || ""; out.box = it.box || "";
      out.gloves = it.gloves || ""; out.boots = it.boots || "";
      out.pants = ex.pants || ""; out.neck = ex.neck || ""; out.bag = ex.bag || ""; out.eyewear = ex.eyewear || ""; out.deco = ex.deco || "";
    } catch (e) { }
    return out;
  }
  function tourList() {
    var eq = tourEquipped();
    return tourItems().map(function (t) {
      var slot = TOUR_SLOT[t.slot] || "";
      var art = gearRemasterURL(t.id);
      var fb = t.lobby || (slot ? ("assets/touring/lobby/" + t.id + ".webp") : "");
      return { id: t.id, type: "touring", name: t.label || t.id, rarity: t.grade || "common", price: 0, owned: true,
        equipped: !!(slot && eq[slot] === t.id), slotLabel: t.slotLabel || "", tourSlot: t.slot || "",
        art: art || fb, artFb: art ? fb : "" };
    });
  }
  function equipTourItem(id) {
    var t = tourItemById(id); if (!t) return;
    var slot = TOUR_SLOT[t.slot] || "";
    var D = window.DualMode77;
    if (!slot || !D || typeof D.equip !== "function") { toast("지금은 장착할 수 없어요", "err"); return; }
    var r = D.equip(slot, id, "casual");
    if (!r || r.ok === false) { toast((r && r.code === "mode_locked") ? "라이더(취미) 모드 전용 아이템이에요" : "장착에 실패했어요", "err"); return; }
    try { if (D.refresh) D.refresh(); } catch (e1) { }
    try { if (window.__riderTour && typeof window.__riderTour._refreshGarage === "function") window.__riderTour._refreshGarage(); } catch (e2) { }
    try { if (window.__syncAllEquippedSurfaces) window.__syncAllEquippedSurfaces(); } catch (e3) { }
    sfx("toggle"); toast("장착했어요 — 라이더(취미) 프리셋에 반영됐어요", "ok");
    shopDirty = true; renderShopAll(false);
  }

  var RAR_ORDER = ["common", "advanced", "rare", "epic", "unique", "legend", "mythic", "master", "grand", "imperial", "eternal", "maximum_black"];

   
  function $(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function $$(sel, root) { try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function txt(el) { return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function fmtInt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function readLS(k, fb) { try { var v = localStorage.getItem(k); if (v) return JSON.parse(v); } catch (e) { } return fb; }
  function toast(msg, type) { try { if (window.__rider && typeof window.__rider.toast === "function") window.__rider.toast(msg, type || ""); } catch (e) { } }
  function sfx(k) { try { if (window.__rider && window.__rider.sfx) window.__rider.sfx(k); } catch (e) { } }

  function econState() { try { return (window.ECON && typeof window.ECON.getState === "function") ? window.ECON.getState() : null; } catch (e) { return null; } }
  function econActions() { try { return (window.ECON && window.ECON.actions) || null; } catch (e) { return null; } }
  function repApi() { try { return window.__SHOP_REPAINT115__ || null; } catch (e) { return null; } }
  function top5() { var R = repApi(); try { if (R && R.bikes) { var a = R.bikes(); if (a && a.length) return a; } } catch (e) { } return TOP5_FALLBACK; }
  function isTop5(id) { var R = repApi(); try { if (R && typeof R.isTop5 === "function") return !!R.isTop5(id); } catch (e) { } return TOP5_FALLBACK.indexOf(id) >= 0; }
  function isMk(id) { return /^mk_/.test(String(id || "")); }

  function repState() { var R = repApi(); try { if (R && typeof R.state === "function") return R.state(); } catch (e) { } return readLS("rider_repaint115_v1", null) || { v: 1, owned: {}, byBike: {} }; }
  function repChoice(id) {
    var R = repApi();
    try { if (R && typeof R.choiceOf === "function") { var c = R.choiceOf(id); if (c && c.color) return { color: c.color, rack: !!c.rack }; } } catch (e) { }
    var s = repState(); var c2 = (s && s.byBike && s.byBike[id]) || {};
    return { color: c2.color || "stock", rack: !!c2.rack };
  }
  function repColors() {
    var R = repApi();
    try { if (R && typeof R.colors === "function") { var a = R.colors(); if (a && a.length) return a; } } catch (e) { }
    return [
      { key: "red", label: "레이싱 레드", hex: "#E2363E", rpm: 180 },
      { key: "pearl_white", label: "펄 화이트", hex: "#F0F0EA", rpm: 120 },
      { key: "orange", label: "선셋 오렌지", hex: "#F37A2C", rpm: 180 },
      { key: "matte_black", label: "매트 블랙", hex: "#26282E", rpm: 120 }
    ];
  }
  function repColorDef(key) {
    if (!key || key === "stock") return { key: "stock", label: "순정", hex: "", rpm: 0 };
    var a = repColors();
    for (var i = 0; i < a.length; i++) if (a[i].key === key) return a[i];
    return { key: key, label: key, hex: "#888", rpm: 0 };
  }
  function repColorOwned(key) { var s = repState(); return !!(s && s.owned && s.owned[key]); }
  function repDisplayName(id, colorKey) {
    var R = repApi();
    try { if (R && typeof R.displayName === "function") { var n = R.displayName(id, colorKey || "stock"); if (n) return n; } } catch (e) { }
    var it = itemState(id); return (it && it.name) || "바이크";
  }
  function repLayerFile(id, color) { var R = repApi(); try { return R.layerFile(id, color); } catch (e) { } return "assets/modular/v2/repaint/" + id + "__" + color + ".webp"; }
  function repRackFile(id) { var R = repApi(); try { return R.rackFile(id); } catch (e) { } return "assets/modular/v2/repaint/rack_" + id + ".webp"; }
  function repStaticUrl(id, ch) { var R = repApi(); try { return R.staticUrlFor(id, ch); } catch (e) { } return ""; }
  function repCompose(id, color) { var R = repApi(); try { return R.composeColorRack(id, color); } catch (e) { } return Promise.resolve(""); }

  function itemState(id) {
    var st = econState(); if (!st) return null;
    var arr = st.items || [];
    for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === id) return arr[i];
    return null;
  }
  function itemDef(id) { return ECON_ITEM_MAP[id] || null; }
  function rarLabelOf(r) { var k = tierKeyOf(r); return (ECON_RARITY[k] && ECON_RARITY[k].label) || (ECON_TIER_THEME[k] && ECON_TIER_THEME[k].label) || "일반"; }
  function rarRank(r) { var i = RAR_ORDER.indexOf(tierKeyOf(r)); return i < 0 ? 0 : i; }
  function modThumb(id) {
    try { var M = window.MODULAR_V1; var o = M && M.items && M.items[id]; if (o && (o.thumbItem || o.thumb)) return o.thumbItem || o.thumb; } catch (e) { }
    return "assets/modular/v1/thumbs_item/" + id + ".webp";
  }
  function figThumb(id) { return /^fig_[0-9a-z_]+$/i.test(String(id || "")) ? ("assets/figurines/thumbs/" + encodeURIComponent(id) + ".webp") : ""; }
  function myId() { try { var S = window.__rider && window.__rider.state; return String((S && S.profile && S.profile.id) || "").trim(); } catch (e) { return ""; } }
  function myName() { try { var S = window.__rider && window.__rider.state; return String((S && S.profile && S.profile.name) || "").trim(); } catch (e) { return ""; } }
  function cleanName(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }

   
  var LOOK = { look: null, sig: "", subs: [] };

  function lookSig(l) {
    if (!l) return "";
    return [l.mode, l.bikeId, l.colorKey, l.rack ? 1 : 0, l.paintId, l.titleId, l.badgeCode, l.theme.border, l.theme.skin, l.theme.bubble, l.theme.effect, l.figId, l.ownedCount, l.equippedCount, l.rpm, l.max].join("|");
  }

  function computeLook() {
    var st = econState(); if (!st) return null;
    var eq = st.equipped || {};
    var items = st.items || [];
    var bikeId = eq.bike || "mk_bike_pulse_white";
    var bikeIt = null;
    for (var i = 0; i < items.length; i++) if (items[i] && items[i].id === bikeId) { bikeIt = items[i]; break; }
    var t5 = isTop5(bikeId);
    var ch = t5 ? repChoice(bikeId) : { color: "stock", rack: false };
    var cdef = repColorDef(ch.color);
    var paintId = eq.bikePaint || "bp_stock";
    var paintLabel = "";
    try { if (paintId !== "bp_stock" && window.ECON && window.ECON.bikePaint) paintLabel = window.ECON.bikePaint.labelOf(paintId) || ""; } catch (e) { }
    var bikeName = t5 ? repDisplayName(bikeId, ch.color) : ((bikeIt && bikeIt.name) || "바이크");
    if (!t5 && paintId !== "bp_stock" && paintLabel) bikeName = bikeName + " · " + paintLabel;

    var titleDef = ECON_ITEM_MAP[eq.title] || null;
    var badgeDef = ECON_ITEM_MAP[eq.badge] || null;
    var figId = "";
    try { figId = String((st.figurine && st.figurine.equipped) || eq.figurine || ""); } catch (e) { }
    if (!figId) figId = "fig_01_m_pulse_white";
    var figDef = ECON_ITEM_MAP[figId] || null;

    var mode = eq.avatarMode === "modular" ? "modular" : "figurine";
    var ownedCount = (st.ownedItems || []).length;
    var equippedCount = 0;
    for (var j = 0; j < items.length; j++) if (items[j] && items[j].equipped) equippedCount += 1;

    var l = {
      mode: mode, modular: mode === "modular",
      bikeId: bikeId, bikeName: bikeName, bikeRarity: bikeIt ? bikeIt.rarity : "common",
      t5: t5, colorKey: ch.color, colorLabel: cdef.label, colorHex: cdef.hex, rack: !!ch.rack,
      paintId: paintId, paintLabel: paintLabel,
      titleId: eq.title || "tt_rookie", titleName: (titleDef && titleDef.name) || "", titleRarity: (titleDef && titleDef.rarity) || "common",
      badgeCode: eq.badge || "", badgeName: (badgeDef && badgeDef.name) || "",
      theme: { border: eq.border || "", skin: eq.skin || "", bubble: eq.bubble || "", effect: eq.effect || "" },
      figId: figId, figName: (figDef && figDef.name) || "",
      ownedCount: ownedCount, equippedCount: equippedCount,
      rpm: +st.rpm || 0, max: +st.max || 0
    };
    l.bikeShort = l.bikeName;
    l.bikeSub = (t5 && ch.color !== "stock" ? cdef.label + " · " : "") + (l.rack ? "짐대 장착" : "짐대 없음");
    l.bikeLine = "맥시미 · " + l.bikeName + (l.rack ? " · 짐대" : "");
    l.bikeThumb = bikeThumbFor(bikeId, ch, t5);
    return l;
  }

   
  function bikeThumbFor(bikeId, ch, t5) {
    if (!t5) return modThumb(bikeId);
    ch = ch || repChoice(bikeId);
    if (ch.color === "stock") return ch.rack ? repRackFile(bikeId) : modThumb(bikeId);
    return repLayerFile(bikeId, ch.color);  
  }
  function bikeThumbHTML(bikeId, ch, t5, cls, alt) {
    ch = ch || repChoice(bikeId);
    if (t5 && ch.color !== "stock" && ch.rack) {
      return '<img class="' + (cls || "") + '" data-spp-rcomp="' + esc(bikeId + "|" + ch.color) + '" src="' + esc(repLayerFile(bikeId, ch.color)) + '" alt="' + esc(alt || "") + '" loading="lazy" decoding="async">';
    }
    return '<img class="' + (cls || "") + '" src="' + esc(bikeThumbFor(bikeId, ch, t5)) + '" alt="' + esc(alt || "") + '" loading="lazy" decoding="async">';
  }
  function fillRepComp(root) {
    $$("img[data-spp-rcomp]", root || document).forEach(function (img) {
      var parts = String(img.getAttribute("data-spp-rcomp") || "").split("|");
      if (parts.length < 2) return;
      var id = parts[0], color = parts[1];
      var key = id + "|" + color;
      if (img.getAttribute("data-spp-rcomp-done") === key) return;
      img.setAttribute("data-spp-rcomp-done", key);
      repCompose(id, color).then(function (u) {
        if (u && img.isConnected && img.getAttribute("data-spp-rcomp-done") === key) img.src = u;
      }).catch(function () { });
    });
  }

   
  function lookLoadout() {
    var st = econState(); if (!st) return null;
    var eq = st.equipped || {};
    if (String(eq.avatarMode || "") !== "modular") return null;
    if (!window.ModularAvatar || typeof window.ModularAvatar.ready !== "function" || !window.ModularAvatar.ready()) return null;
    var paint = "bp_stock";
    try { paint = (window.__BIKE_PAINT__ && window.__BIKE_PAINT__.current) ? window.__BIKE_PAINT__.current() : "bp_stock"; } catch (e) { }
    return {
      base: eq.base || "mk_base_m01", bike: eq.bike || "mk_bike_pulse_white", box: eq.box || "mk_box_black_hard",
      jacket: eq.jacket || "mk_jacket_black_leather", helmet: eq.helmet || "mk_helmet_black_openface",
      gloves: eq.gloves || "mk_gloves_black_knit", pants: eq.pants || "mk_pants_cotton_cargo",
      shoes: eq.shoes || "mk_shoes_black_sneakers", mount: eq.mount || "mk_mount_silver_clamp",
      cupholder: eq.cupholder || "mk_cup_black_cage", bluetooth: eq.bluetooth || "", paint: paint
    };
  }

   
  var imgCache = {}, mapCache = {}, mapPending = {};

  function loadImg(url) {
    if (!url) return Promise.reject(new Error("empty"));
    if (imgCache[url]) return imgCache[url];
    imgCache[url] = new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error("img " + url)); };
      im.src = url;
    });
    return imgCache[url];
  }
  function repaintChoiceOf(bikeId) {
    if (!isTop5(bikeId)) return null;
    var ch = repChoice(bikeId);
    if (ch.color === "stock" && !ch.rack) return null;
    return ch;
  }
  function lookMapKey(eff) {
    var ch = repaintChoiceOf(eff.bike);
    return [eff.base, eff.bike, eff.box, eff.jacket, eff.helmet, eff.gloves, eff.pants, eff.shoes, eff.mount, eff.cupholder, eff.bluetooth, eff.paint || "", ch ? ch.color : "", ch && ch.rack ? 1 : 0].join("|");
  }
  function bikeLookImgUrl(bikeId, ch) {
    var u = repStaticUrl(bikeId, ch);
    if (u) return Promise.resolve(u);
    return repCompose(bikeId, ch.color);
  }
  function composeLookMap(loadout) {
    var MA = window.ModularAvatar; if (!MA) return Promise.resolve("");
    var eff = MA.effLoadout ? MA.effLoadout(loadout || {}) : (loadout || {});
    var ch = repaintChoiceOf(eff.bike);
    if (!ch || eff.carHead) return Promise.resolve("");
    var key = lookMapKey(eff);
    if (mapCache[key]) return Promise.resolve(mapCache[key]);
    if (mapPending[key]) return mapPending[key];
    var k = MAP_SIZE / 1024, full = 1024 * k;
    var g = MA.groundOf ? MA.groundOf(eff.bike) : { x: 505, y: 887 };
    var ox = MAP_ANCHOR.x * 2 - g.x * k, oy = MAP_ANCHOR.y * 2 - g.y * k;
    var layers = ["box", "mount", "cupholder", "base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"];
    var urls = { shadow: MA.shadowOf ? MA.shadowOf(true) : "" };
    layers.forEach(function (s) { if (eff[s] && MA.layerOf) urls[s] = MA.layerOf(eff[s], true); });
    mapPending[key] = Promise.all([
      bikeLookImgUrl(eff.bike, ch).catch(function () { return ""; }),
      Promise.all(Object.keys(urls).map(function (kk) { return urls[kk] ? loadImg(urls[kk]).catch(function () { return null; }) : Promise.resolve(null); }))
    ]).then(function (arr) {
      var bikeUrl = arr[0], imgs = arr[1];
      return loadImg(bikeUrl).then(function (bikeImg) {
        var im = {}; Object.keys(urls).forEach(function (kk, i) { im[kk] = imgs[i]; });
        var cv = document.createElement("canvas"); cv.width = MAP_SIZE; cv.height = MAP_SIZE;
        var cx = cv.getContext("2d"); cx.imageSmoothingEnabled = true;
        if (im.shadow) cx.drawImage(im.shadow, ox, oy, full, full);
        if (im.box) cx.drawImage(im.box, ox, oy + (MA.boxDy ? MA.boxDy(eff.bike) : 0) * k, full, full);
        cx.drawImage(bikeImg, ox, oy, full, full);
        var mo = MA.mountOff ? MA.mountOff(eff.bike) : [0, 0];
        var go = MA.gripOff ? MA.gripOff(eff.bike) : [0, 0];
        if (im.mount) cx.drawImage(im.mount, ox + mo[0] * k, oy + mo[1] * k, full, full);
        if (im.cupholder) cx.drawImage(im.cupholder, ox + go[0] * k, oy + go[1] * k, full, full);
        ["base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"].forEach(function (s) { if (im[s]) cx.drawImage(im[s], ox, oy, full, full); });
        return new Promise(function (res) {
          try {
            cv.toBlob(function (bl) {
              var u = "";
              try { u = bl ? URL.createObjectURL(bl) : cv.toDataURL("image/png"); } catch (e) { u = ""; }
              mapCache[key] = u; delete mapPending[key]; res(u);
            }, "image/png");
          } catch (e) { delete mapPending[key]; res(""); }
        });
      });
    }).catch(function () { delete mapPending[key]; return ""; });
    mapPending[key].then(function (u) { if (u) { try { onLookArtReady(); } catch (e) { } } });
    return mapPending[key];
  }
  function ensureLookMap(loadout) {
    var MA = window.ModularAvatar; if (!MA) return "";
    var eff = MA.effLoadout ? MA.effLoadout(loadout || {}) : (loadout || {});
    if (!eff || eff.carHead) return "";
    var ch = repaintChoiceOf(eff.bike);
    if (!ch) return "";
    var key = lookMapKey(eff);
    if (mapCache[key]) return mapCache[key];
    composeLookMap(eff);
    return "";
  }
  /* v4.3.131 P1-2: 모듈러 모드 프로필 헤더·아바타 서피스용 — 실제 장착 조합 합성 URL(준비 전 "") */
  function modularLookUrl() {
    try {
      if (!window.ModularAvatar || typeof window.ModularAvatar.mapUrlFor !== "function") return "";
      if (!window.ModularAvatar.ready || !window.ModularAvatar.ready()) return "";
      var ld = lookLoadout(); if (!ld) return "";
      return window.ModularAvatar.mapUrlFor(ld) || "";
    } catch (e) { return ""; }
  }

   
  function hookMapAvatar() {
    var MA = window.ModularAvatar; if (!MA || MA.__mx118Hooked) return;
    var origUrl = MA.mapUrlFor, origEnsure = MA.ensureMap;
    MA.mapUrlFor = function (loadout) {
      try {
        var eff = MA.effLoadout ? MA.effLoadout(loadout || {}) : loadout;
        if (eff && !eff.carHead && repaintChoiceOf(eff.bike)) return ensureLookMap(loadout);
      } catch (e) { }
      return origUrl ? origUrl.apply(MA, arguments) : "";
    };
    MA.ensureMap = function (loadout) {
      try {
        var eff = MA.effLoadout ? MA.effLoadout(loadout || {}) : loadout;
        if (eff && !eff.carHead && repaintChoiceOf(eff.bike)) { composeLookMap(eff); return Promise.resolve(mapCache[lookMapKey(eff)] || ""); }
      } catch (e) { }
      return origEnsure ? origEnsure.apply(MA, arguments) : Promise.resolve("");
    };
    MA.__mx118Hooked = true;
  }

  function onLookArtReady() {
     
    try { if (window.__mxmAvatar && typeof window.__mxmAvatar.refresh === "function") window.__mxmAvatar.refresh(); } catch (e) { }
    try { decorateProfile(); } catch (e) { }
    try { syncMyAvatarSurfaces(); } catch (e) { }
    try { syncMapTitleChip(); } catch (e2) { }
  }

  function refreshLook(broadcast) {
    var l = computeLook();
    if (!l) return false;
    var sig = lookSig(l);
    if (sig === LOOK.sig && !broadcast) return false;
    var changed = sig !== LOOK.sig;
    LOOK.look = l; LOOK.sig = sig;
    if (changed) { try { onLookChanged(); } catch (e) { } }
    return changed;
  }

  function onLookChanged() {
    shopDirty = true;
    try { if (document.getElementById("spp-shop")) renderShopAll(false); } catch (e) { }
    try { decorateProfile(); } catch (e) { }
    try { syncMyAvatarSurfaces(); } catch (e) { }
    try { syncMapTitleChip(); } catch (e) { }
    try { prewarmLook(); } catch (e) { }
  }

  function prewarmLook() {
    try {
      var ld = lookLoadout(); if (!ld) return;
      if (repaintChoiceOf(ld.bike)) composeLookMap(ld);
      else if (window.ModularAvatar && window.ModularAvatar.ensureMap) window.ModularAvatar.ensureMap(ld);
    } catch (e) { }
  }

   
  function hookSyncSurfaces() {
    var orig = window.__syncAllEquippedSurfaces;
    if (typeof orig !== "function" || orig.__mx118) return false;
    var wrapped = function () {
      var r = null;
      try { r = orig.apply(this, arguments); } catch (e) { }
      try { refreshLook(true); } catch (e2) { }
      return r;
    };
    wrapped.__mx118 = true;
    window.__syncAllEquippedSurfaces = wrapped;
    return true;
  }

   
  var UI = { cat: "all", slot: "bike", sub: "all", titleOwned: false, page: 1, legacy: false, cc: "all", genre: "all", genreOpen: false, qOpen: false, q: "", sort: "rec" };
  var shopDirty = true;

  var CATS = [
    { k: "all", l: "전체" },
    { k: "bike", l: "맥시미 조합" },
    { k: "tour", l: "라이더 투어링" },
    { k: "theme", l: "올인원 테마" },
    { k: "title", l: "칭호" },
    { k: "fig", l: "피규어" },
    { k: "fx", l: "이펙트" },
    { k: "deco", l: "꾸미기" },
    { k: "part", l: "파츠" }
  ];
  var DECO_TYPES = { border: 1, bubble: 1, skin: 1, badge: 1 };
  var PART_CATS = ["헤어", "얼굴", "상의", "장갑", "신발", "헬멧", "모자", "악세사리", "핸들", "바이크", "배달통", "오라"];
  var FX_SUBS = [{ k: "all", l: "전체" }, { k: "nick", l: "닉네임" }, { k: "floor", l: "바닥 불꽃" }, { k: "pin", l: "지도 핀" }];
  var THEME_SUBS = [{ k: "all", l: "전체" }, { k: "theme", l: "올인원 테마" }, { k: "bundle", l: "시즌 세트" }];
  var DECO_SUBS = [{ k: "all", l: "전체" }, { k: "border", l: "테두리" }, { k: "bubble", l: "말풍선" }, { k: "skin", l: "배경" }, { k: "badge", l: "배지" }];
  var TITLE_SUBS = [{ k: "all", l: "전체" }, { k: "owned", l: "보유" }, { k: "perf", l: "성과" }, { k: "act", l: "활동" }, { k: "cond", l: "조건 구매" }, { k: "special", l: "한정" }];
  var SORTS = [{ k: "rec", l: "추천순" }, { k: "price_desc", l: "가격 높은순" }, { k: "price_asc", l: "가격 낮은순" }, { k: "name", l: "이름순" }, { k: "tier", l: "등급순" }];
  /* v4.3.129 — 다크 카드에서 묻히는 저휘도(휘도<0.28) 모듈러 75종: 다크 모드 한정 스포트라이트·림글로우 */
  var DARK_IDS = {"mk_bike_adv_sand":1, "mk_bike_apex_luxe_350_deep_navy":1, "mk_bike_bobber_cream":1, "mk_bike_bv_urban_adv_scooter_400":1, "mk_bike_cafe_amber":1, "mk_bike_fullsup_moped_ebike":1, "mk_bike_longtail_ev_teal":1, "mk_bike_maxi_obsidian":1, "mk_bike_micro_fold_ebike":1, "mk_bike_neo_stride_125_matte_obsidian":1, "mk_bike_s1_obsidian_gold":1, "mk_bike_scrambler_bronze":1, "mk_bike_sport_crimson":1, "mk_bike_supermoto_orange":1, "mk_bike_tk_sport_scooter_155":1, "mk_bike_tourer_cobalt":1, "mk_bike_touring_grand_300_bronze_matte":1, "mk_bike_touring_grand_300_gunmetal_dark":1, "mk_bike_trail_scout_160_charcoal_orange":1, "mk_bike_urban_stream_125_slate_blue":1, "mk_bike_wine_cafe_racer":1, "mk_box_black_hard":1, "mk_box_dual_zip_black":1, "mk_box_insulated_red":1, "mk_box_pizza_wide_black":1, "mk_box_s1_lacquer_gold":1, "mk_box_saddlebag_vintage_leather":1, "mk_box_side_pannier_black":1, "mk_box_tactical_bag":1, "mk_box_walk_cooler_backpack":1, "mk_cup_carbon_gold":1, "mk_gloves_black_knit":1, "mk_gloves_carbon_knuckle_pro":1, "mk_gloves_gold_limited":1, "mk_gloves_heated_winter":1, "mk_gloves_leather_rider":1, "mk_gloves_winter_muff":1, "mk_helmet_black_openface":1, "mk_helmet_carbon_neon":1, "mk_helmet_half_mat_navy":1, "mk_helmet_matte_half":1, "mk_helmet_race_carbon":1, "mk_helmet_s1_cloud_tassel":1, "mk_jacket_allweather_tech_teal":1, "mk_jacket_black_leather":1, "mk_jacket_black_shell":1, "mk_jacket_burgundy_quilted_cafe":1, "mk_jacket_denim_rider":1, "mk_jacket_flannel_red_check":1, "mk_jacket_heated_vest_navy":1, "mk_jacket_navy_wind":1, "mk_jacket_puffer_long":1, "mk_jacket_racing_leather":1, "mk_jacket_s1_hanbok_bomber":1, "mk_jacket_tactical_vest_olive":1, "mk_mount_brown_leather_brass":1, "mk_mount_burgundy_cnc_cradle":1, "mk_mount_dual_wireless":1, "mk_mount_matte_vibration":1, "mk_mount_red_4arm_lock":1, "mk_pants_camo_cargo_riding":1, "mk_pants_carbon_protector_touring":1, "mk_pants_forest_waxed_cargo":1, "mk_pants_kevlar_riding_jeans":1, "mk_pants_navy_windproof_work":1, "mk_pants_obsidian_gold_limited":1, "mk_pants_rain_over_navy":1, "mk_pants_slim_black_denim":1, "mk_shoes_brown_work_boots":1, "mk_shoes_carbon_short_racing":1, "mk_shoes_gold_edge_limited":1, "mk_shoes_hightop_riding":1, "mk_shoes_rain_boots":1, "mk_shoes_touring_gore_olive":1, "mk_shoes_touring_hicut_waterproof":1};

  function catLabel(k) { for (var i = 0; i < CATS.length; i++) if (CATS[i].k === k) return CATS[i].l; return "전체"; }
  function isBundleSet(it, def) { return /^bundle_/.test(String((it && it.id) || "")) || !!(def && def.partBundle); }
  function isPinFx(it) { return /_pin$/.test(String((it && it.id) || "")); }
  function fxKind(it, def) { if (def && def.part === "fx") return "floor"; if (isPinFx(it)) return "pin"; return "nick"; }
  var PART_PREFIX_CAT = { bike: "바이크", outfit: "상의", shoes: "신발", hair: "헤어", helm: "헬멧", box: "배달통", face: "얼굴", acc: "악세사리", hat: "모자", glove: "장갑", handle: "핸들", fx: "오라", decal: "바이크" };
  function partCatOf(it, def) {
    if (def && def.category) return def.category;
    var k = String((it && it.id) || "").replace(/^part_/, "").split("_")[0];
    return PART_PREFIX_CAT[k] || "기타";
  }

  function sortMod(arr) {
    return arr.slice().sort(function (a, b) {
      /* v4.3.123 RC — 주력 스쿠터 6종(shopTop 620..110) 최상단 고정 */
      var as = +(ECON_ITEM_MAP[a.id] && ECON_ITEM_MAP[a.id].shopTop) || 0, bs = +(ECON_ITEM_MAP[b.id] && ECON_ITEM_MAP[b.id].shopTop) || 0;
      if (as || bs) return bs - as;
      var at = isTop5(a.id) ? 0 : 1, bt = isTop5(b.id) ? 0 : 1;
      if (at !== bt) return at - bt;
      if (!!a.equipped !== !!b.equipped) return a.equipped ? -1 : 1;
      if (!!a.owned !== !!b.owned) return a.owned ? -1 : 1;
      return rarRank(b.rarity) - rarRank(a.rarity) || (+b.price || 0) - (+a.price || 0) || String(a.name || "").localeCompare(String(b.name || ""), "ko");
    });
  }
  function sortTheme(arr) {
    return arr.slice().sort(function (a, b) {
      return rarRank(b.rarity) - rarRank(a.rarity) || (+b.price || 0) - (+a.price || 0) || String(a.name || "").localeCompare(String(b.name || ""), "ko");
    });
  }
  function sortTitles(arr) {
    var st = econState() || {};
    function grp(it) {
      var ti = titleInfo(it, ECON_ITEM_MAP[it.id] || null, st);
      if (it.equipped) return 0;
      if (it.owned) return 1;
      if (ti && ti.group === "cond" && ti.condMet) return 2;
      if (ti && ti.hasProg) return 3;
      return 4;
    }
    function pctOf(it) { var ti = titleInfo(it, ECON_ITEM_MAP[it.id] || null, st); return (ti && ti.hasProg) ? (ti.cur / ti.need) : 0; }
    return arr.slice().sort(function (a, b) {
      var ga = grp(a), gb = grp(b); if (ga !== gb) return ga - gb;
      if (ga === 3) { var d = pctOf(b) - pctOf(a); if (Math.abs(d) > 1e-6) return d; }
      return rarRank(b.rarity) - rarRank(a.rarity) || (+b.price || 0) - (+a.price || 0) || String(a.name || "").localeCompare(String(b.name || ""), "ko");
    });
  }
  function sortFig(arr) {
    return arr.slice().sort(function (a, b) { return rarRank(b.rarity) - rarRank(a.rarity) || (+b.price || 0) - (+a.price || 0) || String(a.name || "").localeCompare(String(b.name || ""), "ko"); });
  }
  function sortFx(arr) {
    return arr.slice().sort(function (a, b) { return rarRank(b.rarity) - rarRank(a.rarity) || (+b.price || 0) - (+a.price || 0) || String(a.name || "").localeCompare(String(b.name || ""), "ko"); });
  }
  function sortGeneric(arr) {
    return arr.slice().sort(function (a, b) {
      if (!!a.owned !== !!b.owned) return a.owned ? -1 : 1;
      return rarRank(b.rarity) - rarRank(a.rarity) || (+b.price || 0) - (+a.price || 0) || String(a.name || "").localeCompare(String(b.name || ""), "ko");
    });
  }
  function sortDeco(arr) {
    var ord = { border: 1, bubble: 2, skin: 3, badge: 4 };
    return arr.slice().sort(function (a, b) {
      return (ord[a.type] || 9) - (ord[b.type] || 9) || rarRank(b.rarity) - rarRank(a.rarity) || (+b.price || 0) - (+a.price || 0) || String(a.name || "").localeCompare(String(b.name || ""), "ko");
    });
  }

  function mapById(st) { var m = {}; (st.items || []).forEach(function (it) { if (it) m[it.id] = it; }); return m; }

  function listFor(cat, st) {
    var items = st.items || []; var byId = mapById(st);
    if (cat === "tour") return tourList();
    if (cat === "bike") {
      var slot = UI.slot || "bike";
      var bl = items.filter(function (it) { return it.type === slot && isMk(it.id); });
      if (slot === "bike") bl = applyBikeFilters(bl);
      return sortMod(bl);
    }
    if (cat === "theme") {
      var ts = items.filter(function (it) { return it.type === "set"; });
      if (UI.sub === "theme") ts = ts.filter(function (it) { return !isBundleSet(it, ECON_ITEM_MAP[it.id]); });
      else if (UI.sub === "bundle") ts = ts.filter(function (it) { return isBundleSet(it, ECON_ITEM_MAP[it.id]); });
      return sortTheme(ts);
    }
    if (cat === "title") {
      var tarr = items.filter(function (it) { return it.type === "title"; });
      if (UI.sub === "owned") tarr = tarr.filter(function (it) { return !!it.owned; });
      else if (UI.sub === "perf" || UI.sub === "act" || UI.sub === "cond" || UI.sub === "special") tarr = tarr.filter(function (it) { var ti = titleInfo(it, ECON_ITEM_MAP[it.id] || null, st); return !!(ti && ti.group === UI.sub); });
      return sortTitles(tarr);
    }
    if (cat === "fig") return sortFig(items.filter(function (it) { return it.type === "figurine"; }));
    if (cat === "fx") {
      var farr = items.filter(function (it) { return it.type === "effect" && it.id !== "ef_none"; });
      if (UI.sub && UI.sub !== "all") farr = farr.filter(function (it) { return fxKind(it, ECON_ITEM_MAP[it.id]) === UI.sub; });
      return sortFx(farr);
    }
    if (cat === "deco") {
      var darr = items.filter(function (it) { return !!DECO_TYPES[it.type]; });
      if (UI.sub && UI.sub !== "all") darr = darr.filter(function (it) { return it.type === UI.sub; });
      return sortDeco(darr);
    }
    if (cat === "part") {
      var parr = items.filter(function (it) { return it.type === "part"; });
      if (UI.sub && UI.sub !== "all") parr = parr.filter(function (it) { return partCatOf(it, ECON_ITEM_MAP[it.id]) === UI.sub; });
      return sortGeneric(parr);
    }
    var out = [];
    top5().forEach(function (id) { if (byId[id]) out.push(byId[id]); });
    out = out.concat(sortTheme(items.filter(function (it) { return it.type === "set"; })));
    out = out.concat(sortMod(items.filter(function (it) { return /^mk_bike_/.test(it.id) && !isTop5(it.id); })));
    out = out.concat(sortMod(items.filter(function (it) { return isMk(it.id) && it.type !== "bike"; })));
    out = out.concat(sortFig(items.filter(function (it) { return it.type === "figurine"; })));
    out = out.concat(sortFx(items.filter(function (it) { return it.type === "effect" && it.id !== "ef_none"; })));
    out = out.concat(sortDeco(items.filter(function (it) { return !!DECO_TYPES[it.type]; })));
    out = out.concat(sortGeneric(items.filter(function (it) { return it.type === "part"; })));
    out = out.concat(sortTitles(items.filter(function (it) { return it.type === "title"; })));
    out = out.concat(items.filter(function (it) { return it.type === "utility"; }));
    return out;
  }
  function applyQuery(list) {
    var q = String(UI.q || "").trim().toLowerCase();
    if (!q) return list;
    return list.filter(function (it) { return (String(it.name || "") + " " + String(it.id || "")).toLowerCase().indexOf(q) >= 0; });
  }
  function applySortUI(list) {
    var s = UI.sort || "rec"; if (s === "rec") return list;
    var a = list.slice();
    if (s === "price_desc") a.sort(function (x, y) { return (+y.price || 0) - (+x.price || 0) || rarRank(y.rarity) - rarRank(x.rarity); });
    else if (s === "price_asc") a.sort(function (x, y) { return (+x.price || 0) - (+y.price || 0) || rarRank(y.rarity) - rarRank(x.rarity); });
    else if (s === "name") a.sort(function (x, y) { return String(x.name || "").localeCompare(String(y.name || ""), "ko"); });
    else if (s === "tier") a.sort(function (x, y) { return rarRank(y.rarity) - rarRank(x.rarity) || (+y.price || 0) - (+x.price || 0); });
    return a;
  }
  function visibleList(cat, st) { return applySortUI(applyQuery(listFor(cat, st))); }


  var T3_BANDS = [[250, 30], [500, 60], [900, 120], [1700, 250], [2500, 400], [8000, 700], [20000, 1000], [85000, 2000], [1e15, 3000]];
  var PERF_KINDS = { totalKm: 1, totalAllKm: 1, tripTimeHours: 1, maxDayKm: 1, streak: 1, deliveries: 1, attendance: 1, maxSpeed: 1, weekend: 1, time0: 1, time1: 1, time2: 1, time3: 1, time4: 1, time5: 1, time6: 1, rainRides: 1, snowRides: 1, heatRides: 1, coldRides: 1, stampUnique: 1, stampCafe: 1, stampScenic: 1, stampFood: 1, stampRegion: 1, stampHoly: 1, stampDawn: 1, stampYangpyeong: 1 };

  function t3KmFor(price) { for (var i = 0; i < T3_BANDS.length; i++) if (price <= T3_BANDS[i][0]) return T3_BANDS[i][1]; return 3000; }
  function totalKmOf(st) { return Math.max(0, Math.round(Number(st && st.totalKm) || 0)); }

  function honorCondText(h) {
    var k = h && h.kind, n = fmtInt(h && h.need || 0), u = (h && h.unit) || "";
    switch (k) {
      case "totalKm": return "누적 운행 " + n + "km";
      case "totalAllKm": return "총 운행 " + n + "km";
      case "streak": return n + "일 연속 운행";
      case "attendance": return "출석·운행 " + n + "일";
      case "tripTimeHours": return "누적 운행 " + n + "시간";
      case "deliveries": return "배달 완료 " + n + "건";
      case "maxDayKm": return "하루 최장 " + n + "km";
      case "maxSpeed": return "최고 속도 " + n + "km/h";
      case "safekm": return "무과속 주행 " + n + "km";
      case "reviews": return "영수증 후기 " + n + "건";
      case "hazardReports": return "안전 제보 " + n + "건";
      case "restVerifies": return "현장 교차인증 " + n + "회";
      default: return ((h && h.label) || "조건") + " " + n + u;
    }
  }

  function titleInfo(it, def, st) {
    if (!it || it.type !== "title" || !def) return null;
    var s = { owned: !!it.owned || !!it.default, equipped: !!it.equipped };
    var km = totalKmOf(st);
    if (def.default) return { group: "basic", tag: "기본 지급", locked: false, hasProg: false, cond: "기본 지급 칭호", cur: 1, need: 1, unit: "" };
    if (def.honor) {
      var h = def.honor; var need = Math.max(1, +h.need || 1);
      var cur = Math.min(need, Math.max(0, +it.achProgress || 0));
      var group = PERF_KINDS[h.kind] ? "perf" : "act";
      return { group: group, tag: group === "perf" ? "성과 해금" : "활동 해금", locked: !s.owned, hasProg: true, cond: honorCondText(h), cur: cur, need: need, unit: h.unit || "", condMet: s.owned || cur >= need };
    }
    if (def.ach) {
      var need2 = Math.max(1, +it.achNeed || 1);
      var cur2 = Math.min(need2, Math.max(0, +it.achProgress || 0));
      var lbl = String(it.achLabel || "업적").replace(/\s*[0-9,]+\s*\/\s*[0-9,]+.*$/, "").trim() || "업적";
      return { group: "act", tag: "활동 해금", locked: !s.owned, hasProg: true, cond: lbl, cur: cur2, need: need2, unit: "", condMet: s.owned || cur2 >= need2 };
    }
    if (def.timeTitle) return { group: "act", tag: "활동 해금", locked: !s.owned, hasProg: false, cond: "시간대 운행 자동 해금", condMet: s.owned };
    if (def.grantOnly) return { group: "special", tag: "한정 지급", locked: true, hasProg: false, cond: "이벤트 한정 지급 전용", condMet: false };
    if ((+it.price || 0) > 0) {
      var kn = t3KmFor(+it.price || 0);
      var ok = km >= kn;
      return { group: "cond", tag: "조건 구매", locked: !s.owned && !ok, hasProg: true, cond: "누적 운행 " + fmtInt(kn) + "km", cur: Math.min(km, kn), need: kn, unit: "km", km: kn, condMet: ok };
    }
    return null;
  }

  var SVG_LOCK = '<svg class="spp-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.4"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
  var SVG_OK = '<svg class="spp-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.5 17 19 7"/></svg>';
  var SVG_GEM = '<svg class="spp-uic-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 20.4 12 12 20.8 3.6 12z"/><path d="M12 7.6 16.4 12 12 16.4 7.6 12z"/></svg>';

  function utilIcon(id) {
    if (/siren|bell/.test(id)) return '<svg class="spp-uic-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 16v-3a5.5 5.5 0 0 1 11 0v3"/><path d="M4 16h16"/><path d="M12 4v2"/><path d="M18.5 6.5l1.5-1.5"/><path d="M5.5 6.5 4 5"/><path d="M10 19h4"/></svg>';
    if (/bg_slot/.test(id)) return '<svg class="spp-uic-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.4"/><path d="M3.5 10h17"/><path d="M12 13.5v3"/><path d="M10.5 15h3"/></svg>';
    return '<svg class="spp-uic-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.4"/><path d="M7 15l3-3.5 2.4 2.4L15 10l2.5 5"/><circle cx="9" cy="9" r="1.1"/></svg>';
  }

  function bundleCollage(def) {
    var ids = (def && def.setItems) || [];
    var cells = [];
    for (var i = 0; i < ids.length && cells.length < 4; i++) {
      var pd = ECON_ITEM_MAP[ids[i]];
      if (pd && pd.asset) cells.push('<i class="spp-bc"><img src="' + esc(pd.asset) + '" alt="" loading="lazy" decoding="async"></i>');
    }
    if (!cells.length) return "";
    return '<span class="spp-bcol n' + cells.length + '" aria-hidden="true">' + cells.join("") + "</span>";
  }

  function cardSub(it, def, st) {
    if (it.type === "touring") return (it.slotLabel || "라이더 장비") + " · 무료 기본 제공";
    switch (it.type) {
      case "bike": if (isTop5(it.id)) { var ch = repChoice(it.id); return "리페인트 4색" + (ch.rack ? " · 짐대" : ""); } if (bikeClassOf(it.id).cc === "car") return "차량 · 승용"; return "";
      case "set": if (def && def.partBundle) return "세트 번들 · " + ((def.setItems || []).length) + "종"; return "올인원 테마";
      case "title":
        var ti = titleInfo(it, def, st || econState() || {});
        return ti ? ("칭호 · " + ti.tag) : "칭호";
      case "figurine": return "피규어";
      case "effect": if (isPinFx(it)) return "지도 핀 이펙트"; return (def && def.part === "fx") ? "바닥 이펙트" : "닉네임 이펙트";
      case "part": return "파츠 · " + partCatOf(it, def);
      case "utility": return "실속 기능";
      case "border": return "테두리";
      case "bubble": return "말풍선";
      case "skin": return "배경";
      default: if (isMk(it.id) && SLOT_LABEL[it.type]) return (def && def.starterFree) ? "무료 시작 세트" : "";
        return SLOT_LABEL[it.type] || "아이템";
    }
  }

  function artInner(it, def) {
    var id = it.id, type = it.type;
    if (type === "touring") {
      var _fb = it.artFb ? ' onerror="this.onerror=null;this.src=\'' + esc(it.artFb) + '\'"' : "";
      return '<img class="spp-art-img" src="' + esc(it.art || "") + '" alt="' + esc(it.name) + '" loading="lazy" decoding="async"' + _fb + ">";
    }
    if (type === "bike" && isMk(id)) {
      var t5 = isTop5(id);
      var ch = t5 ? repChoice(id) : { color: "stock", rack: false };
      return bikeThumbHTML(id, ch, t5, "spp-art-img", it.name);
    }
    if (isMk(id) && SLOT_LABEL[type]) return '<img class="spp-art-img" src="' + esc(modThumb(id)) + '" alt="" loading="lazy" decoding="async">';
    if (type === "figurine") return '<img class="spp-art-img spp-fig-img" src="' + esc(figThumb(id)) + '" alt="" loading="lazy" decoding="async">';
    if (type === "set") {
      if (def && def.sheet) return '<img class="spp-art-img spp-art-sheet" src="' + esc(def.sheet) + '" alt="" loading="lazy" decoding="async">';
      var set = ECON_SET_MAP[id];
      if (set && set.items) {
        return '<span class="spp-tprev" aria-hidden="true"><span class="es-ring bd-' + esc(set.items.border) + '"><i></i></span><span class="es-skin sk-' + esc(set.items.skin) + '"></span></span>';
      }
      var col = bundleCollage(def);
      if (col) return col;
      return '<span class="spp-uic" aria-hidden="true">' + SVG_GEM + "</span>";
    }
    if (type === "part") {
      var pa = (def && def.asset) || "";
      if (pa) return '<img class="spp-art-img spp-part-img" src="' + esc(pa) + '" alt="" loading="lazy" decoding="async">';
      return '<span class="spp-uic" aria-hidden="true">' + SVG_GEM + "</span>";
    }
    if (type === "title") return '<span class="spp-prevwrap spp-prev-tt"><span class="es-titlechip spp-ttchip tt-' + esc(id) + '"><svg class="spp-ttcrown" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18h16l1.5-9-5 3.5L12 6 7.5 12.5l-5-3.5z"/></svg></span></span>';
    if (type === "border") return '<span class="spp-prevwrap spp-prev-bd"><span class="es-ring bd-' + esc(id) + '"><i></i></span></span>';
    if (type === "bubble") return '<span class="spp-prevwrap spp-prev-bb"><span class="es-bubble bb-' + esc(id) + '">오늘도 안전운전</span></span>';
    if (type === "skin") return '<span class="spp-prevwrap spp-prev-skin"><span class="es-skin sk-' + esc(id) + '"></span></span>';
    if (type === "badge") return '<span class="spp-prevwrap spp-prev-badge"><span class="es-badgeprev bdg-' + esc(id) + '" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5 7 21l5-2.4L17 21l-1.5-7.5"/></svg></span></span>';
    if (type === "effect") {
      if (def && def.part === "fx") {
        return '<span class="spp-prevwrap spp-prev-gf"><span class="es-gfprev" data-gf-prev="' + esc(id) + '"><i class="es-gf-sky"></i><span class="gfx gf-' + esc(def.fxColor || "gold") + ' gf-lv' + esc(String(def.fxLvl || 1)) + '" aria-hidden="true"><i class="gfx-glow"></i><i class="gfx-ring gfx-ring-1"></i><i class="gfx-ring gfx-ring-2"></i><i class="gfx-ring gfx-ring-3"></i><i class="gfx-core"></i><i class="gfx-sparks"></i></span></span></span>';
      }
      if (isPinFx(it)) {
        var pth = ECON_TIER_THEME[tierKeyOf(it.rarity)] || {};
        var pc1 = pth.color || "#9AA3AF", pc2 = pth.color2 || "#C9CDD4";
        return '<span class="spp-prevwrap spp-prev-pin" style="--pin1:' + esc(pc1) + ";--pin2:" + esc(pc2) + '"><span class="spp-mapdemo" aria-hidden="true"><span class="spp-mapdemo-pin"><svg viewBox="0 0 32 46"><path d="M16 1.8C8.1 1.8 1.8 8.1 1.8 16c0 9.9 11.4 22 14.2 26.4C18.8 38 30.2 25.9 30.2 16 30.2 8.1 23.9 1.8 16 1.8z" fill="var(--pin1)" stroke="var(--pin2)" stroke-width="1.7"/><circle cx="16" cy="16" r="6" fill="#0E1118" opacity=".82"/><circle cx="16" cy="16" r="2.4" fill="var(--pin2)"/></svg></span></span></span>';
      }
      return '<span class="spp-prevwrap spp-prev-eff"><span class="spp-effdemo"><span class="spp-effdemo-av" aria-hidden="true">R</span><span class="es-effectprev nke-' + esc(id) + '">안전운전 라이더</span></span></span>';
    }
    if (type === "utility") return '<span class="spp-uic" aria-hidden="true">' + utilIcon(id) + "</span>";
    return '<span class="spp-uic" aria-hidden="true">' + SVG_GEM + "</span>";
  }

  function stateOf(it) {
    if (!it) return { owned: false, equipped: false, locked: false };
    var owned = !!it.owned || !!it.default || it.type === "touring";
    var equipped;
    if (isMk(it.id)) {
      var st = econState(); var eq = (st && st.equipped) || {};
      equipped = (eq.avatarMode === "modular") && eq[it.type] === it.id;
    } else equipped = !!it.equipped;
    return { owned: owned, equipped: equipped, locked: !!it.locked };
  }

  function cardHTML(it, st) {
    var def = ECON_ITEM_MAP[it.id] || null;
    var s = stateOf(it);
    var rk = tierKeyOf(it.rarity); var rl = rarLabelOf(it.rarity) || "일반";
    var price = +it.price || 0;
    var nm = isTop5(it.id) ? repDisplayName(it.id, repChoice(it.id).color) : (it.name || "");
    var ti = titleInfo(it, def, st);
    var locked = !s.owned && (ti ? !!ti.locked : !!(it.locked || it.achOnly));
    var condMet = !!(ti && ti.group === "cond" && ti.condMet && !s.owned);
    var sub = cardSub(it, def, st);
    var extra = "";
    if (locked && ti && ti.hasProg) {
      var pct = Math.max(0, Math.min(100, Math.round((ti.cur / ti.need) * 100)));
      extra = '<span class="spp-prog" aria-hidden="true"><i style="width:' + pct + '%"></i></span>' +
        '<span class="spp-progtx">' + fmtInt(ti.cur) + " / " + fmtInt(ti.need) + esc(ti.unit || "") + "</span>";
    } else if (locked) {
      extra = '<span class="spp-locktx">' + SVG_LOCK + "<span>" + esc((ti && ti.cond) || "조건 달성 시 해금") + "</span></span>";
    } else if (condMet) {
      extra = '<span class="spp-oktx">' + SVG_OK + "<span>조건 달성</span></span>";
    }
    var footL = "", footR = "";
    if (s.equipped) footL = '<span class="spp-st eq">장착 중</span>';
    else if (s.owned) footL = '<span class="spp-st own">보유 중</span>';
    else if (locked) footL = '<span class="spp-st lock">' + (ti && ti.group === "cond" ? "조건 미달" : ti && ti.group === "special" ? "지급 전용" : "잠김") + "</span>";
    else if (price <= 0) footL = '<span class="spp-st free">무료</span>';
    if (!s.owned && price > 0) footR = '<span class="spp-price' + (locked ? " off" : "") + '">' + fmtInt(price) + "<em>RPM</em></span>";

    var aria = nm + " — " + (s.equipped ? "장착 중" : s.owned ? "보유 중" : locked ? ((ti && ti.cond) || "조건") + " 달성 시 해금" : price > 0 ? fmtInt(price) + " RPM" : "무료");
    return '<button class="spp-card' + (s.equipped ? " is-eq" : "") + (s.owned ? " is-own" : "") + (locked ? " is-lock" : "") + (condMet ? " is-met" : "") + (DARK_IDS[it.id] ? " is-dark" : "") + '" type="button" data-spp-item="' + esc(it.id) + '" data-spp-kind="' + esc(it.type) + '" data-tier="' + esc(rk) + '" aria-label="' + esc(aria) + '">' +
      '<span class="spp-stage"><span class="spp-stage-in">' + artInner(it, def) + "</span></span>" +
      '<span class="spp-body">' +
        '<span class="spp-tierlbl">' + esc(rl) + "</span>" +
        '<b class="spp-nm">' + esc(nm) + "</b>" +
        '<small class="spp-csub">' + esc(sub) + "</small>" +
        '<span class="spp-extra">' + extra + "</span>" +
        '<span class="spp-footline">' + footL + footR + "</span>" +
      "</span>" +
      '<i class="spp-rline" aria-hidden="true"></i>' +
    "</button>";
  }

  function subChipsRow(list, cur, label) {
    var h = '<div class="spp-subchips" id="spp-subchips" role="tablist" aria-label="' + esc(label) + '">';
    list.forEach(function (c) {
      var on = (cur || "all") === c.k;
      h += '<button class="spp-sub' + (on ? " on" : "") + '" type="button" role="tab" aria-selected="' + on + '" data-spp-sub="' + esc(c.k) + '">' + esc(c.l) + "</button>";
    });
    return h + "</div>";
  }

  function subChipsHTML() {
    if (UI.cat === "tour") {
      return '<div class="spp-subchips" id="spp-subchips"><span class="spp-tournote">라이더(취미) 38종 · 무료 기본 제공 · 카드를 누르면 상세에서 장착해요</span></div>';
    }
    if (UI.cat === "bike") {
      var h = '<div class="spp-subchips" id="spp-subchips" role="tablist" aria-label="모듈 파츠 슬롯">';
      SLOT_ORDER.forEach(function (k) {
        h += '<button class="spp-sub' + (UI.slot === k ? " on" : "") + '" type="button" role="tab" aria-selected="' + (UI.slot === k) + '" data-spp-slot="' + esc(k) + '">' + esc(SLOT_LABEL[k]) + "</button>";
      });
      h += "</div>";
      if ((UI.slot || "bike") === "bike") h += bikeFilterChipsHTML();
      return h;
    }
    if (UI.cat === "theme") return subChipsRow(THEME_SUBS, UI.sub, "테마 구분");
    if (UI.cat === "title") return subChipsRow(TITLE_SUBS, UI.sub, "칭호 필터");
    if (UI.cat === "fx") return subChipsRow(FX_SUBS, UI.sub, "이펙트 종류");
    if (UI.cat === "deco") return subChipsRow(DECO_SUBS, UI.sub, "꾸미기 종류");
    if (UI.cat === "part") return subChipsRow([{ k: "all", l: "전체" }].concat(PART_CATS.map(function (c) { return { k: c, l: c }; })), UI.sub, "파츠 카테고리");
    return "";
  }

  function secttlFor(cat) {
    switch (cat) {
      case "all": return "전체 아이템";
      case "bike": return SLOT_LABEL[UI.slot] || "바이크";
      case "tour": return "라이더 투어링";
      case "theme": return UI.sub === "bundle" ? "시즌 세트" : UI.sub === "theme" ? "올인원 테마" : "올인원 테마 · 시즌 세트";
      case "title": return "칭호";
      case "fig": return "피규어";
      case "fx": return "이펙트";
      case "deco": return "꾸미기";
      case "part": return "파츠";
      default: return "아이템";
    }
  }

  function toolsHTML() {
    var h = '<div class="spp-bar" id="spp-bar">';
    h += '<div class="spp-bar-ttl"><b>' + esc(secttlFor(UI.cat)) + '</b><small id="spp-count">' + fmtInt(UI._count || 0) + '종</small></div>';
    h += '<button class="spp-iconbtn' + ((UI.qOpen || UI.q) ? " on" : "") + '" id="spp-qbtn" type="button" data-spp-qopen="1" aria-label="검색 ' + ((UI.qOpen || UI.q) ? "닫기" : "열기") + '" aria-expanded="' + (!!(UI.qOpen || UI.q)) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8 20.5 20.5"/></svg></button>';
    h += '<select id="spp-sort" class="spp-sort" aria-label="정렬">';
    SORTS.forEach(function (s) { h += '<option value="' + esc(s.k) + '"' + ((UI.sort || "rec") === s.k ? " selected" : "") + ">" + esc(s.l) + "</option>"; });
    h += "</select></div>";
    if (UI.qOpen || UI.q) {
      h += '<div class="spp-searchrow"><label class="spp-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8 20.5 20.5"/></svg><input id="spp-search" type="search" inputmode="search" enterkeyhint="search" placeholder="아이템 이름 검색" autocomplete="off" value="' + esc(UI.q || "") + '" aria-label="아이템 검색"></label></div>';
    }
    return h;
  }

  function shopHTML(st, look) {
    var rawList = listFor(UI.cat, st);
    var list = applySortUI(applyQuery(rawList));
    UI._count = list.length;
    var limit = UI.page * PAGE;
    var slice = list.slice(0, limit);
    var hasMore = list.length > slice.length;
    var cats = '<div class="spp-catwrap"><nav class="spp-cats" id="spp-cats" role="tablist" aria-label="카테고리">';
    CATS.forEach(function (c) {
      var on = UI.cat === c.k;
      cats += '<button class="spp-cat' + (on ? " on" : "") + '" type="button" role="tab" aria-selected="' + on + '" data-spp-cat="' + esc(c.k) + '">' + esc(c.l) + "</button>";
    });
    cats += '</nav><i class="spp-catfade l" aria-hidden="true"></i><i class="spp-catfade r" aria-hidden="true"></i></div>';

    var grid = slice.map(function (it) { return cardHTML(it, st); }).join("");
    if (!slice.length) {
      grid = '<div class="spp-empty">' + (String(UI.q || "").trim() ? "검색 결과가 없어요." : "조건에 맞는 아이템이 없어요.") +
        (UI.cat === "bike" && UI.slot === "bike" && ((UI.cc || "all") !== "all" || (UI.genre || "all") !== "all") ? '<br><button class="spp-sub" type="button" data-spp-cc="all" data-spp-genre="all" style="margin-top:10px">필터 초기화</button>' : "") + "</div>";
    }

    var rpm = look ? look.rpm : (+st.rpm || 0), mx = look ? look.max : (+st.max || 0);
    var eqN = look ? look.equippedCount : 0, ownN = look ? look.ownedCount : 0;

    var hero = "";
    if (UI.cat === "all") {
      hero = '<section class="spp-hero" id="spp-hero" aria-label="오늘의 추천 — 신상 리페인트 20색">' +
        '<div class="spp-hero-copy">' +
          '<h2 class="spp-hero-ttl">신상 리페인트 20색</h2>' +
          '<p class="spp-hero-sub">실사진 리페인트 · 슬라이드 짐대 5대 · 시그니처 올인원</p>' +
          '<button class="spp-hero-cta" type="button" data-spp-act="hero">바로 보기<span aria-hidden="true">›</span></button>' +
        "</div>" +
        '<div class="spp-hero-art"><img src="assets/modular/v2/repaint/mk_bike_tk_luxe_commuter_125__red.webp" alt="" loading="lazy" decoding="async"></div>' +
      "</section>";
    }

    return '' +
      '<header class="spp-head">' +
        '<div class="spp-titlerow"><h1 class="spp-title">아이템샵</h1><span class="spp-wal-meta" id="spp-wal-meta">장착 <b>' + eqN + "</b> · 보유 <b>" + ownN + "</b></span></div>" +
        '<div class="spp-wallet" id="spp-wallet" role="group" aria-label="재화 지갑">' +
          '<span class="spp-wal rpm" id="spp-wallet-rpm" aria-label="보유 RPM ' + fmtInt(rpm) + '"><i class="spp-coin rpm" aria-hidden="true"></i><span>RPM</span><b>' + fmtInt(rpm) + "</b></span>" +
          '<button class="spp-wal max" type="button" id="spp-wallet-max" data-spp-act="max" aria-label="보유 MAX ' + fmtInt(mx) + ' — MAX 전환 열기"><i class="spp-coin max" aria-hidden="true"></i><span>MAX</span><b>' + fmtInt(mx) + '</b><i class="spp-wal-go" aria-hidden="true">›</i></button>' +
        "</div>" +
      "</header>" +
      '<div class="spp-scroll" id="spp-scroll">' +
        hero +
        cats +
        subChipsHTML() +
        toolsHTML() +
        '<div class="spp-grid" id="spp-grid">' + grid + "</div>" +
        (hasMore ? '<button class="spp-more" type="button" id="spp-more" data-spp-more="1">더 보기 · ' + fmtInt(list.length - slice.length) + "개 남음</button>" : "") +
        '<div class="spp-foot"><button class="spp-legacy" type="button" data-spp-act="legacy">' + (UI.legacy ? "쇼케이스로 돌아가기" : "간편 상점(기존 화면) 열기") + "</button></div>" +
      "</div>";
  }

  function wireCats(root) {
    var sc = root.querySelector(".spp-cats"); var wrap = root.querySelector(".spp-catwrap");
    if (!sc || !wrap) return;
    var upd = function () {
      var max = sc.scrollWidth - sc.clientWidth;
      wrap.classList.toggle("can-l", sc.scrollLeft > 4);
      wrap.classList.toggle("can-r", max > 4 && sc.scrollLeft < max - 4);
    };
    sc.addEventListener("scroll", upd, { passive: true });
    var on = sc.querySelector(".spp-cat.on");
    if (on) {
      try { var left = on.offsetLeft - (sc.clientWidth - on.offsetWidth) / 2; sc.scrollLeft = Math.max(0, Math.min(sc.scrollWidth - sc.clientWidth, left)); } catch (e) { }
    }
    upd();
  }

  function renderShopAll(resetScroll) {
    var root = document.getElementById("spp-shop"); if (!root) return;
    var st = econState(); if (!st) return;
    var look = LOOK.look || computeLook();
    var sc = root.querySelector(".spp-scroll"); var top = (!resetScroll && sc) ? sc.scrollTop : 0;
    root.innerHTML = shopHTML(st, look);
    root.dataset.ready = "1";
    shopDirty = false;
    if (!resetScroll && top > 0) { var sc2 = root.querySelector(".spp-scroll"); if (sc2) sc2.scrollTop = top; }
    fillRepComp(root);
    wireCats(root);
  }

  function bindShopEvents(root) {
    root.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest("[data-spp-act],[data-spp-cat],[data-spp-slot],[data-spp-cc],[data-spp-genre],[data-spp-gopen],[data-spp-qopen],[data-spp-sub],[data-spp-titlef],[data-spp-item],[data-spp-more]") : null;
      if (!t || !root.contains(t)) return;
      if (t.hasAttribute("data-spp-cat")) {
        ev.preventDefault(); sfx("tick");
        UI.cat = t.getAttribute("data-spp-cat") || "all"; UI.page = 1; UI.sub = "all"; UI.genreOpen = false;
        if (UI.cat !== "bike") { UI.cc = "all"; UI.genre = "all"; }
        if (UI.cat === "bike" && SLOT_ORDER.indexOf(UI.slot) < 0) UI.slot = "bike";
        renderShopAll(true); return;
      }
      if (t.hasAttribute("data-spp-qopen")) {
        ev.preventDefault(); sfx("tick");
        UI.qOpen = !(UI.qOpen || UI.q); if (!UI.qOpen) UI.q = "";
        UI.page = 1; renderShopAll(false);
        var qi = document.getElementById("spp-search"); if (qi) { try { qi.focus(); } catch (e) { } }
        return;
      }
      if (t.hasAttribute("data-spp-gopen")) {
        ev.preventDefault(); sfx("tick"); UI.genreOpen = !UI.genreOpen; renderShopAll(false); return;
      }
      if (t.hasAttribute("data-spp-cc")) {
        ev.preventDefault(); sfx("tick"); UI.cc = t.getAttribute("data-spp-cc") || "all"; UI.genre = "all"; UI.page = 1; renderShopAll(true); return;
      }
      if (t.hasAttribute("data-spp-genre")) {
        ev.preventDefault(); sfx("tick"); UI.genre = t.getAttribute("data-spp-genre") || "all"; UI.genreOpen = true; UI.page = 1; renderShopAll(true); return;
      }
      if (t.hasAttribute("data-spp-slot")) {
        ev.preventDefault(); sfx("tick");
        UI.slot = t.getAttribute("data-spp-slot") || "bike"; UI.page = 1; UI.cc = "all"; UI.genre = "all"; UI.genreOpen = false;
        renderShopAll(true); return;
      }
      if (t.hasAttribute("data-spp-sub")) {
        ev.preventDefault(); sfx("tick");
        UI.sub = t.getAttribute("data-spp-sub") || "all"; UI.page = 1; renderShopAll(true); return;
      }
      if (t.hasAttribute("data-spp-titlef")) {
        ev.preventDefault(); sfx("tick");
        UI.sub = t.getAttribute("data-spp-titlef") === "owned" ? "owned" : "all"; UI.page = 1; renderShopAll(true); return;
      }
      if (t.hasAttribute("data-spp-more")) {
        ev.preventDefault(); sfx("tick");
        UI.page += 1; renderShopAll(false); return;
      }
      if (t.hasAttribute("data-spp-item")) {
        ev.preventDefault();
        var _sid = t.getAttribute("data-spp-item") || "";
        openDetail(_sid); return;
      }
      var act = t.getAttribute("data-spp-act");
      if (act === "hero") { ev.preventDefault(); openDetail(HERO_ITEM); return; }
      if (act === "max") { ev.preventDefault(); try { window.ECON.openMaxTab(); } catch (e) { } return; }
      if (act === "legacy") { ev.preventDefault(); toggleLegacy(); return; }
    });
    root.addEventListener("input", function (ev) {
      var t = ev.target;
      if (!t || t.id !== "spp-search") return;
      UI.q = t.value || ""; UI.page = 1;
      var pos = 0; try { pos = t.selectionStart || 0; } catch (e) { }
      renderShopAll(false);
      var el = document.getElementById("spp-search");
      if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e2) { } }
    });
    root.addEventListener("change", function (ev) {
      var t = ev.target;
      if (t && t.id === "spp-sort") { UI.sort = t.value || "rec"; UI.page = 1; renderShopAll(true); }
    });
  }

  function toggleLegacy() {
    UI.legacy = !UI.legacy;
    var host = document.getElementById("econ-shop-host");
    var root = document.getElementById("spp-shop");
    if (host) host.classList.toggle("spp-hidden", !UI.legacy);
    if (root) root.classList.toggle("spp-off", UI.legacy);
    if (UI.legacy) { try { window.ECON.renderShop(); } catch (e) { } }
  }

  function ensureShopMounted() {
    var panel = document.getElementById("econ-panel-rpm");
    if (!panel) return null;
    var sheet = panel.closest ? panel.closest(".sheet") : null;
    if (!sheet || !sheet.classList.contains("sheet-fs")) return null;
    var host = document.getElementById("econ-shop-host");
    if (host) host.classList.toggle("spp-hidden", !UI.legacy);
    var root = document.getElementById("spp-shop");
    if (root) root.classList.toggle("spp-off", UI.legacy);
    if (!root) {
      root = document.createElement("section");
      root.id = "spp-shop";
      root.className = "spp-shop";
      root.setAttribute("aria-label", "아이템샵 — 맥시미 쇼케이스");
      panel.appendChild(root);
      bindShopEvents(root);
      shopDirty = true;
    }
    if (!root.dataset.ready || shopDirty) { refreshLook(false); renderShopAll(true); }
    return root;
  }

  function closeShopDetailIfAny() {   }

   
  var DETAIL = { id: "", confirm: "" };

  function detailItemOf(id) {
    var it = itemState(id);
    if (it) return it;
    var a = tourList();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }

  function detailName(id) {
    if (isTop5(id)) return repDisplayName(id, repChoice(id).color);
    var it = detailItemOf(id); return (it && it.name) || "아이템";
  }
  function detailDesc(id, it, def) {
    if (it && it.type === "touring") return "라이더(취미) 프리셋에 장착되는 무료 기본 장비 — 장착하면 지도·프로필에 바로 반영돼요";
    if (it.type === "bike" && isTop5(id)) return "실사진 리페인트 4색 · 슬라이드 짐대 장착 — 지도와 프로필에 바로 반영";
    if (/^mk_bike_/.test(id)) return "모듈형 바이크 · 장착하면 지도 아바타와 프로필에 바로 반영";
    if (it.type === "set") { var s = ECON_SET_MAP[id]; return s ? (s.desc || "테두리·말풍선·스킨·이펙트 4곳에 동시 적용") : "부위별 모듈 파츠 묶음 — 구매하면 한 번에 장착"; }
    if (it.type === "title") {
      var tdef = ECON_ITEM_MAP[id] || {};
      if (tdef.default) return "기본 지급 대표 칭호 — 모든 라이더가 처음부터 보유";
      if (tdef.honor) return (PERF_KINDS[tdef.honor.kind] ? "운행 실적" : "앱 활동") + "을 달성하면 자동으로 해금되는 명예 칭호";
      if (tdef.ach) return "활동 실적을 달성하면 해금되는 명예 칭호";
      if (tdef.timeTitle) return "시간대 운행 기록을 쌓으면 자동으로 해금되는 칭호";
      if (tdef.grantOnly) return "이벤트·한정 지급 전용 칭호";
      return "운행 조건을 달성하면 RPM으로 구매할 수 있는 대표 칭호";
    }
    if (it.type === "figurine") return "완성형 맥시미 피규어 · 지도와 프로필에 표시";
    if (it.type === "effect") return (def && def.part === "fx") ? "바퀴 접지면에 피어나는 바닥 불꽃 이펙트" : "닉네임과 테두리에 흐르는 이펙트";
    if (SLOT_LABEL[it.type]) return "모듈형 맥시미 파츠 · 장착 즉시 지도·프로필에 반영";
    if (it.type === "border") return "프로필·채팅·지도 테두리에 적용되는 링";
    if (it.type === "bubble") return "채팅 말풍선 스타일";
    if (it.type === "skin") return "프로필 배경 스킨";
    return "맥시멈 라이더 아이템";
  }

  function swatchesHTML(id) {
    var colors = repColors(); var S = repState(); var ownedMap = (S && S.owned) || {};
    var cur = repChoice(id);
    var h = '<div class="spp-sws" id="spp-sws" role="radiogroup" aria-label="리페인트 색상">';
    function sw(key, label, hex, tag, on, sub) {
      return '<button class="spp-sw' + (on ? " on" : "") + '" type="button" role="radio" aria-checked="' + on + '" aria-pressed="' + on + '" data-spp-color="' + esc(key) + '" aria-label="' + esc(label + " — " + sub) + '">' +
        '<i class="spp-sw-dot' + (key === "stock" ? " stock" : "") + '"' + (hex ? ' style="--c:' + esc(hex) + '"' : "") + ' aria-hidden="true"></i>' +
        '<span class="spp-sw-nm">' + esc(label) + "</span>" +
        '<span class="spp-sw-tag' + (tag.owned ? " owned" : tag.lock ? " lock" : "") + '">' + esc(tag.text) + "</span>" +
      "</button>";
    }
    h += sw("stock", "순정", "", { text: "무료" }, cur.color === "stock", "순정 그대로 — 무료");
    colors.forEach(function (c) {
      var owned = !!ownedMap[c.key];
      var tag = owned ? { text: "보유", owned: true } : { text: fmtInt(c.rpm) + " RPM", lock: true };
      h += sw(c.key, c.label, c.hex || "", tag, cur.color === c.key, c.label + (owned ? " — 보유" : " — " + c.rpm + " RPM 잠금 해제"));
    });
    h += "</div>";
    h += '<button class="spp-rack' + (cur.rack ? " on" : "") + '" id="spp-rack" type="button" role="switch" data-spp-rack="1" aria-checked="' + (!!cur.rack) + '" aria-label="슬라이드 짐대 장착 — 무료">' +
      '<span class="spp-rack-ic" aria-hidden="true"><svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h20l3 3"/><path d="M7 8v4"/><path d="M8 12l4 7"/><path d="M20 12l-4 7"/><rect x="3" y="5" width="21" height="3.4" rx="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.5" fill="currentColor" stroke="none"/></svg></span>' +
      '<span class="spp-rack-tx"><b>슬라이드 짐대</b><small>실물 짐대 · 배달통 얹기 · 무료</small></span>' +
      '<i class="spp-knob" aria-hidden="true"></i>' +
    "</button>";
    return h;
  }

  function detailActState(id) {
    var it = detailItemOf(id) || {}; var def = ECON_ITEM_MAP[id] || {};
    var st = econState() || {}; var eq = st.equipped || {};
    var s = stateOf(it);
    var price = +it.price || 0;
    var res = { kind: "locked", label: "장착할 수 없어요", disabled: true, owned: s.owned, equipped: s.equipped, price: price, it: it, def: def };
    if (!it || !it.id) { res.label = "아이템 정보를 불러오지 못했어요"; return res; }
    if (it.type === "touring") { res.kind = s.equipped ? "equipped" : "equip"; res.label = s.equipped ? "장착 중" : "무료로 장착하기"; res.disabled = !!s.equipped; res.owned = true; return res; }
    if (s.equipped) { res.kind = "equipped"; res.label = "장착 중"; res.disabled = true; return res; }
    var ti = titleInfo(it, def, st);
    if (ti && ti.group === "cond" && !s.owned && !ti.condMet) {
      res.kind = "locked"; res.label = ti.cond + " 달성 후 구매"; res.disabled = true; return res;
    }
    if (it.locked || (it.achOnly && !s.owned)) {
      res.kind = "locked";
      res.label = it.timeTitle ? "시간대 조건 달성 시 해금" : (it.grantOnly ? "한정판 지급 아이템" : (def.honor ? "실적 달성 시 자동 해금" : "업적 달성 시 해금"));
      res.disabled = true; return res;
    }
    if (s.owned) { res.kind = "equip"; res.label = "장착하기"; res.disabled = false; return res; }
    if (price <= 0) { res.kind = "equip"; res.label = "무료로 장착하기"; res.disabled = false; return res; }
    res.kind = "buy"; res.label = "구매하기 · " + fmtInt(price) + " RPM"; res.disabled = false;
    return res;
  }

  function detailHTML(id) {
    var it = detailItemOf(id); if (!it) return "";
    var def = ECON_ITEM_MAP[id] || null;
    var st = econState() || {};
    var s = stateOf(it);
    var t5 = isTop5(id);
    var ch = t5 ? repChoice(id) : null;
    var art;
    if (t5) {
      art = bikeThumbHTML(id, ch, true, "spp-d-img", detailName(id));
      if (ch.color !== "stock" && ch.rack) {
         
      } else if (ch.color === "stock" && ch.rack) {
        art = '<img class="spp-d-img" src="' + esc(repRackFile(id)) + '" alt="" decoding="async">';
      }
    } else {
      art = artInner(it, def);
    }
    var act = detailActState(id);
    var tiD = titleInfo(it, def || {}, econState() || {});
    var condBar = "";
    if (tiD && tiD.group !== "basic") {
      var pctD = tiD.hasProg ? Math.max(0, Math.min(100, Math.round((tiD.cur / tiD.need) * 100))) : 0;
      var stTxt = s.owned ? "달성 완료" : tiD.locked ? (tiD.group === "cond" ? "조건 달성 시 구매 가능" : (tiD.group === "special" ? "지급 전용" : "조건 달성 시 자동 해금")) : (tiD.group === "cond" ? "조건 달성 · 구매 가능" : "달성 완료");
      condBar = '<div class="spp-d-cond" data-group="' + esc(tiD.group) + '">' +
        '<div class="spp-d-condrow"><span class="spp-d-tag">' + esc(tiD.tag) + "</span><b>" + esc(tiD.cond) + "</b></div>" +
        (tiD.hasProg ? '<div class="spp-d-bar" aria-hidden="true"><i style="width:' + pctD + '%"></i></div><div class="spp-d-nums"><span>' + fmtInt(tiD.cur) + " / " + fmtInt(tiD.need) + esc(tiD.unit || "") + "</span><span>" + esc(stTxt) + "</span></div>" : '<div class="spp-d-nums"><span></span><span>' + esc(stTxt) + "</span></div>") +
        "</div>";
    }
    var confirmBar = "";
    if (DETAIL.confirm && !repColorOwned(DETAIL.confirm)) {
      var c = repColorDef(DETAIL.confirm);
      confirmBar = '<div class="spp-confirm" id="spp-confirm"><span>' + esc(c.label) + " · " + fmtInt(c.rpm) + ' RPM 잠금 해제</span>' +
        '<button class="no" type="button" data-spp-dc="cancel">취소</button>' +
        '<button class="ok" type="button" data-spp-dc="unlock" data-spp-unlock="' + esc(DETAIL.confirm) + '">해제 · 적용</button></div>';
    }
    return '<div class="spp-detail" id="spp-detail-body" data-item="' + esc(id) + '" data-kind="' + esc(it.type) + '" data-tier="' + esc(tierKeyOf(it.rarity)) + '">' +
      '<div class="spp-d-art" id="spp-d-art"><div class="spp-d-art-in">' + art + "</div></div>" +
      '<div class="spp-d-tierlbl">' + esc(rarLabelOf(it.rarity)) + "</div>" +
      '<div class="spp-d-head"><h3 class="spp-d-nm" id="spp-d-nm">' + esc(detailName(id)) + '</h3><span class="spp-d-kind" id="spp-d-kind">' + esc(cardSub(it, def || {}, st)) + "</span></div>" +
      '<p class="spp-d-desc" id="spp-d-desc">' + esc(detailDesc(id, it, def || {})) + "</p>" +
      condBar +
      (t5 ? swatchesHTML(id) : "") +
      confirmBar +
      '<div class="spp-d-note" id="spp-d-note" role="status" aria-live="polite"></div>' +
      '<button class="spp-d-act' + (act.kind === "equipped" ? " is-eq" : act.kind === "buy" ? " is-buy" : "") + '" id="spp-d-act" type="button" data-spp-dact="1"' + (act.disabled ? ' aria-disabled="true" disabled' : "") + ">" + esc(act.label) + "</button>" +
    "</div>";
  }

  function detailTitle(id) { if (tourItemById(id)) return "라이더 투어링 상세"; return isTop5(id) ? "리페인트 · 짐대" : "아이템 상세"; }

  function fillDetailArt() {
    var img = document.querySelector("#spp-d-art img.spp-d-img"); if (!img) return;
    var id = DETAIL.id; if (!isTop5(id)) return;
    var ch = repChoice(id);
    if (ch.color !== "stock" && ch.rack) {
      var key = id + "|" + ch.color;
      img.setAttribute("data-spp-rcomp-done", key);
      repCompose(id, ch.color).then(function (u) { if (u && img.isConnected && img.getAttribute("data-spp-rcomp-done") === key) img.src = u; }).catch(function () { });
    }
  }

  function refreshDetail() {
    var sheet = document.getElementById("spp-detail"); if (!sheet) return;
    var body = sheet.querySelector("#spp-detail-body"); if (!body) return;
    var holder = document.createElement("div");
    holder.innerHTML = detailHTML(DETAIL.id);
    var next = holder.firstElementChild;
    if (next) body.replaceWith(next);
    fillDetailArt();
  }

  function showNote(msg) {
    var n = document.getElementById("spp-d-note"); if (!n) return;
    n.textContent = msg || "";
    n.classList.toggle("on", !!msg);
  }

  function openDetail(id) {
    if (!id || !detailItemOf(id)) return;
    DETAIL.id = id; DETAIL.confirm = "";
    var R = window.__rider;
    if (!R || typeof R.openSheet !== "function") return;
    R.openSheet({
      title: detailTitle(id), desc: "", hideTopClose: false, topLabel: "닫기",
      sheetClass: "sheet-spp-detail",
      body: detailHTML(id),
      onMount: function (el) {
        el.id = "spp-detail";
        el.addEventListener("click", onDetailClick, true);
        fillDetailArt();
      },
      onClose: function () { DETAIL.id = ""; DETAIL.confirm = ""; try { refreshLook(false); } catch (e) { } }
    });
  }

  function onDetailClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-spp-color],[data-spp-rack],[data-spp-dc],[data-spp-dact]") : null;
    if (!t) return;
    var id = DETAIL.id; if (!id) return;
    if (t.hasAttribute("data-spp-color")) {
      ev.preventDefault(); ev.stopPropagation();
      var key = t.getAttribute("data-spp-color") || "stock";
      var free = key === "stock" || repColorOwned(key);
      if (!free) {
        var c = repColorDef(key); var st0 = econState() || {};
        if ((+st0.rpm || 0) < c.rpm) { showNote("RPM이 부족해요 · 보유 " + fmtInt(st0.rpm) + " RPM · 필요 " + fmtInt(c.rpm) + " RPM"); toast("RPM이 부족해요", "err"); return; }
        DETAIL.confirm = key; showNote(""); refreshDetail(); return;
      }
      DETAIL.confirm = "";
      try { repApi().setChoice(id, { color: key }); } catch (e) { }
      refreshDetail(); showNote("");
      refreshLook(true);
      return;
    }
    if (t.hasAttribute("data-spp-rack")) {
      ev.preventDefault(); ev.stopPropagation();
      var ch = repChoice(id);
      try { repApi().setChoice(id, { rack: !ch.rack }); } catch (e2) { }
      DETAIL.confirm = "";
      refreshDetail(); showNote("");
      refreshLook(true);
      return;
    }
    var dc = t.getAttribute("data-spp-dc");
    if (dc === "cancel") { ev.preventDefault(); ev.stopPropagation(); DETAIL.confirm = ""; showNote(""); refreshDetail(); return; }
    if (dc === "unlock") {
      ev.preventDefault(); ev.stopPropagation();
      var uid = t.getAttribute("data-spp-unlock") || DETAIL.confirm;
      var cdef = repColorDef(uid);
      var sp = (window.__MXM114__ && typeof window.__MXM114__.spendRpm === "function") ? window.__MXM114__.spendRpm : null;
      var st1 = econState() || {};
      if ((+st1.rpm || 0) < cdef.rpm) { showNote("RPM이 부족해요 · 보유 " + fmtInt(st1.rpm) + " RPM · 필요 " + fmtInt(cdef.rpm) + " RPM"); toast("RPM이 부족해요", "err"); return; }
      var r = sp ? sp(cdef.rpm, "사제 리페인트 잠금 해제 · " + cdef.label) : { ok: false, msg: "RPM 차감을 할 수 없어요" };
      if (!r || !r.ok) { showNote((r && r.msg) || "RPM이 부족해요"); toast((r && r.msg) || "RPM이 부족해요", "err"); return; }
      var S = repState(); if (S && S.owned) S.owned[uid] = true;
      try { repApi().setChoice(id, { color: uid }); } catch (e3) { }
      DETAIL.confirm = ""; showNote("");
      refreshDetail();
      toast(cdef.label + " 도색 해제 · 적용했어요", "ok");
      refreshLook(true);
      return;
    }
    if (t.getAttribute("data-spp-dact") !== null && t.id === "spp-d-act") {
      ev.preventDefault(); ev.stopPropagation();
      onDetailAct();
      return;
    }
  }

  async function onDetailAct() {
    var id = DETAIL.id; if (!id) return;
    var stt = detailActState(id);
    if (stt.disabled) { if (stt.kind === "equipped") toast("이미 장착 중이에요", "ok"); return; }
    var st = econState(); if (!st) return;
    var A = econActions(); if (!A) return;
    var it = stt.it;
    if (it && it.type === "touring") { equipTourItem(id); refreshDetail(); return; }
    if (!stt.owned) {
      if ((+st.rpm || 0) < stt.price) {
        showNote("RPM이 부족해요 · 보유 " + fmtInt(st.rpm) + " RPM · 필요 " + fmtInt(stt.price) + " RPM");
        toast("RPM이 부족해요", "err");
        return;
      }
      var rp = null;
      try { rp = isMk(id) ? await A.econMkPurchase(id) : await A.econPurchase(id); } catch (e) { rp = { ok: false, msg: "구매에 실패했어요" }; }
      if (!rp || !rp.ok) { showNote((rp && rp.msg) || "구매에 실패했어요"); toast((rp && rp.msg) || "구매에 실패했어요", "err"); return; }
      toast((it.name || "아이템") + " 구매 완료", "ok");
    } else {
      var rq = null;
      try {
        if (isMk(id)) rq = A.econMkEquip(it.type, id);
        else if (it.type === "set") rq = await A.econEquipSet(id);
        else rq = await A.econEquip(it.type, id);
      } catch (e2) { rq = { ok: false, msg: "장착에 실패했어요" }; }
      if (!rq || !rq.ok) { showNote((rq && rq.msg) || "장착에 실패했어요"); toast((rq && rq.msg) || "장착에 실패했어요", "err"); return; }
      toast(it.type === "set" ? "올인원 테마를 장착했어요" : "장착했어요", "ok");
    }
     
    refreshLook(true);
    refreshDetail(); showNote("");
  }

  function onKeydown(e) {
    if (!e || (e.key !== "Escape" && e.key !== "Esc")) return;
    var sheet = document.getElementById("spp-detail"); if (!sheet) return;
    var bds = document.querySelectorAll(".sheet-backdrop"); if (!bds.length) return;
    var top = bds[bds.length - 1];
    if (top && top.contains(sheet)) { e.preventDefault(); try { window.__rider.closeSheet(); } catch (x) { } }
  }

   
  function mannerPctOf(p115) {
    var m = p115.querySelector(".p115-manner b"); var t = txt(m);
    var mt = /([0-9]+(?:\.[0-9]+)?)/.exec(t);
    var temp = mt ? parseFloat(mt[1]) : 36.5;
    return Math.max(6, Math.min(100, Math.round((temp / 99) * 100)));
  }

  function shelfInfoOf(host) {
    var badge = "", title = "";
    $$('#ps-shelf .ps-slots > [data-ps-kind][data-ps-name]', host).forEach(function (el) {
      var kind = el.getAttribute("data-ps-kind"); var nm = el.getAttribute("data-ps-name") || "";
      if (!nm) return;
      if (kind === "badge" && !badge) badge = nm;
      if (kind === "title" && !title) title = nm;
    });
    return { badge: badge, title: title };
  }

  function decorateProfile() {
    var host = document.getElementById("econ-profile-host"); if (!host) return;
    var p115 = host.querySelector("#p115"); if (!p115) return;
    var isMe = p115.getAttribute("data-p115-isme") === "1";

    if (p115.getAttribute("data-p118") !== "1") {
      p115.classList.add("p118");
      p115.setAttribute("data-p118", "1");

       
      var manner = p115.querySelector(".p115-manner");
      if (manner && !manner.querySelector(".p118-gauge")) {
        var g = document.createElement("span");
        g.className = "p118-gauge"; g.setAttribute("aria-hidden", "true");
        g.innerHTML = '<u style="width:' + mannerPctOf(p115) + '%"></u>';
        manner.appendChild(g);
      }
       
      if (isMe) {
        var acts = p115.querySelector("#p115-actions");
        if (acts) {
          var bEdit = acts.querySelector('[data-p115-act="edit"]');
          var bDress = acts.querySelector('[data-p115-act="dressup"]');
          var bShop = acts.querySelector('[data-p115-act="shop"]');
          if (bEdit) bEdit.textContent = "프로필 수정";
          if (bDress) bDress.textContent = "프로필 꾸미기";
          if (bShop) bShop.textContent = "아이템샵";
          if (bDress) { try { acts.insertBefore(bDress, bEdit || acts.firstChild); } catch (e) { } }
          $$(".p115-btn", acts).forEach(function (b) { b.classList.remove("p115-btn-main"); });
          if (bDress) bDress.classList.add("p115-btn-main");
        }
      }
       
      buildShowcase(p115, host, isMe);
    } else if (!p115.querySelector(".p118-shelf")) {
      buildShowcase(p115, host, isMe);
    }
    updateProfileDynamic(p115, host, isMe);
  }

  function buildShowcase(p115, host, isMe) {
    var show = p115.querySelector(".p115-show"); if (!show) return;
    var titleBtn = p115.querySelector(".p115-title");
    var repTitle = txt(p115.querySelector(".p115-title b")) || "신입 라이더";
    var titleId = (titleBtn && titleBtn.dataset && titleBtn.dataset.cyFocus) || "tt_rookie";
    var info = shelfInfoOf(host);
    var badgeName = txt(host.querySelector("#cy-badge")) || info.badge;
    if (isMe && LOOK.look && LOOK.look.badgeName) badgeName = LOOK.look.badgeName;

    var figLine = txt(p115.querySelector(".p115-fig")) || "맥시미";
    var bikeLabel = (isMe && LOOK.look) ? LOOK.look.bikeName : figLine.replace(/^맥시미\s*·\s*/, "");

    show.innerHTML =
      '<div class="p118-shelf" role="list" aria-label="대표 진열대 — 바이크 · 칭호 · 배지">' +
        '<div class="p118-tile p118-tile-bike" role="listitem" data-p118-tile="bike">' +
          '<span class="p118-tart" data-p118-art="bike"></span>' +
          '<span class="p118-tx"><small>' + (isMe ? "장착 바이크" : "맥시미") + '</small><b data-p118-bike>' + esc(bikeLabel || "맥시미") + "</b></span>" +
        "</div>" +
        '<div class="p118-tile" role="listitem" data-p118-tile="title">' +
          '<span class="p118-ico" aria-hidden="true">♛</span>' +
          '<span class="p118-tx"><small>대표 칭호</small><b>' + esc(repTitle) + "</b></span>" +
        "</div>" +
        '<div class="p118-tile" role="listitem" data-p118-tile="badge">' +
          '<span class="p118-ico" aria-hidden="true">✦</span>' +
          '<span class="p118-tx"><small>대표 배지</small><b>' + esc(badgeName || "미설정") + "</b></span>" +
        "</div>" +
        '<button class="p118-dex p115-dex" type="button" data-cy-open-book="title" data-cy-focus="' + esc(titleId) + '" aria-label="칭호 북 · 배지 도감 열기"><b>도감</b><i aria-hidden="true">›</i></button>' +
      "</div>";

     
    if (!isMe) {
      var art = show.querySelector('[data-p118-art="bike"]');
      var tImg = p115.querySelector(".p115-thumb img");
      if (art) {
        if (tImg) art.innerHTML = '<img src="' + esc(tImg.getAttribute("src") || "") + '" alt="" loading="lazy" decoding="async">';
        else art.textContent = "맥";
      }
    }
  }

  function updateProfileDynamic(p115, host, isMe) {
    if (!isMe || !LOOK.look) return;
    var l = LOOK.look;
    /* v4.3.131 P1-2: 모듈러 모드 프로필 헤더 아바타 = 실제 장착 중인 모듈러 합성(mapUrlFor). 옛 피규어(fig_01) 폴백 금지 */
    var modUrl = l.modular ? modularLookUrl() : "";
    var sig = [l.mode, l.bikeId, l.colorKey, l.rack ? 1 : 0, l.titleName, l.badgeName, l.modular ? modUrl : "", l.bikeName].join("|");
    if (p115.getAttribute("data-p118-sig") === sig) return;
    if (l.modular && !modUrl) {
      /* 합성 완료 전 — sig 를 비워 두고 대기(완료 시 ModularAvatar onReady → onLookArtReady → 여기 재진입) */
      p115.setAttribute("data-p118-sig", "");
      try { if (window.ModularAvatar && window.ModularAvatar.ensureMap) window.ModularAvatar.ensureMap(lookLoadout()); } catch (eP) { }
    } else p115.setAttribute("data-p118-sig", sig);

     
    var thumb = p115.querySelector(".p115-thumb");
    if (thumb) {
      var avUrl = "";
      if (l.modular) avUrl = modUrl;
      else avUrl = figThumb(l.figId);
      var img = thumb.querySelector("img");
      if (avUrl) {
        if (!img) { thumb.innerHTML = ""; img = document.createElement("img"); img.alt = ""; img.setAttribute("decoding", "async"); thumb.appendChild(img); }
        if ((img.getAttribute("src") || "") !== avUrl) img.src = avUrl;
        img.style.display = "";
      }
    }
     
    var fig = p115.querySelector(".p115-fig");
    if (fig) {
      var line = l.bikeLine;
      if (fig.textContent !== line) fig.textContent = line;
    }
     
    var tile = p115.querySelector('[data-p118-tile="bike"]');
    if (tile) {
      var art = tile.querySelector('[data-p118-art="bike"]');
      if (art) {
        var tch = l.t5 ? repChoice(l.bikeId) : null;
        var t5 = l.t5;
        var html = bikeThumbHTML(l.bikeId, tch || { color: "stock", rack: false }, t5, "p118-tart-img", l.bikeName);
        if (art.getAttribute("data-p118-art-src") !== html) { art.innerHTML = html; art.setAttribute("data-p118-art-src", html); fillRepComp(p115); }
      }
      var bEl = tile.querySelector("[data-p118-bike]");
      if (bEl) { var bt = l.bikeName + (l.rack ? " · 짐대" : ""); if (bEl.textContent !== bt) bEl.textContent = bt; }
    }
  }

   
  function syncMyAvatarSurfaces() {
    var l = LOOK.look; if (!l) return;
    var url = "";
    if (l.modular) url = modularLookUrl();
    var figUrl = figThumb(l.figId);
    var target = url || figUrl;
    if (!target) return;
    var meN = cleanName(myName()), meI = myId();
    $$(".ps-ac[data-ps-ac]").forEach(function (el) {
      var nm = cleanName(el.getAttribute("data-name") || ""); var uid = String(el.getAttribute("data-uid") || "");
      if ((meI && uid === meI) || (meN && nm === meN)) {
        var img = el.querySelector(".ps-ac-av img");
        if (img && img.getAttribute("src") !== target) img.src = target;
      }
    });
    $$("#fr-me-card .fr-me-av img, .rk-row.me .rk-av img").forEach(function (img) {
      if (img.getAttribute("src") !== target) img.src = target;
    });
  }

  

  var LOBBY_GEAR_ART = {
    kit_touring_gt: "assets/map_avatars/kit_touring_gt_side.webp",
    scooter_white: "assets/shop/gear/scooter_white.webp",
    helm_open_black: "assets/parts_v1/helm_open_black.webp",
    outfit_techwear_shell: "assets/parts_128/wave2/outfit_techwear_shell.webp",
    box_matte_black_100l: "assets/parts_v1/box_matte_black_100l.webp",
    acc_winter_mitts: "assets/parts_v1/acc_winter_mitts.webp",
    shoes_work_boots: "assets/parts_128/wave2/shoes_work_boots.webp"
  };
  function lobbyCands(id) {
    var out = []; if (!id) return out;
    var _ga = gearRemasterURL(id); if (_ga) return [_ga];   
    if (LOBBY_GEAR_ART[id]) return [LOBBY_GEAR_ART[id]];
    try {
      var T = window.__RIDER_TOURING_197__ || {};
      var arr = T.items || [];
      for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === id && arr[i].lobby) out.push(arr[i].lobby);
    } catch (e) { }
    try { var pm = ECON_ITEM_MAP["part_" + id]; if (pm && pm.asset) out.push(pm.asset); } catch (e2) { }
    try { var em = ECON_ITEM_MAP[id]; if (em && em.asset) out.push(em.asset); } catch (e3) { }
    out.push("assets/parts_v1/" + id + ".webp", "assets/parts_128/wave2/" + id + ".webp", "assets/shop/gear/" + id + ".webp", "assets/map_avatars/" + id + "_side.webp");
    return out;
  }
  var CROWN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18h16l1.5-9-5 3.5L12 6 7.5 12.5l-5-3.5z"/></svg>';
  function decorateEquipLobby() {
    var eq = document.querySelector(".sheet-v77-equip .v77-equip"); if (!eq) return;
    var D = window.DualMode77; var mode = (D && D.mode) ? D.mode() : "delivery";
    var items = {};
    try { var p = (D && D.presetOf) ? D.presetOf(mode) : null; items = (p && p.items) || {}; } catch (e) { }
    var ids = { bike: items.bike || "", helmet: items.helmet || "", outfit: items.outfit || "", box: items.box || "", gloves: items.gloves || items.boots || "", deco: (items.deco && items.deco.title) || "" };
    $$(".v77-slot", eq).forEach(function (b) {
      var key = b.getAttribute("data-v77-slot") || "";
      var id = ids[key] || "";
      var th = b.querySelector(".v77-slot-thumb");
      if (!th) { th = document.createElement("span"); th.className = "v77-slot-thumb"; th.setAttribute("aria-hidden", "true"); b.insertBefore(th, b.firstChild); }
      var sig = id + "|" + (key === "deco" ? "crown" : (id ? "img" : "empty"));
      if (th.getAttribute("data-sig") !== sig) {
        th.setAttribute("data-sig", sig);
        th.innerHTML = "";
        if (id && key !== "deco") {
          var cands = lobbyCands(id);
          var img = document.createElement("img"); img.alt = ""; img.decoding = "async";
          img.setAttribute("data-cands", cands.join("|")); img.setAttribute("data-ci", "0");
          img.onerror = function () {
            var el = this; var arr = String(el.getAttribute("data-cands") || "").split("|"); var ci = (+el.getAttribute("data-ci")) + 1;
            if (ci < arr.length) { el.setAttribute("data-ci", String(ci)); el.src = arr[ci]; } else { el.style.display = "none"; }
          };
          img.src = cands[0];
          th.appendChild(img);
        } else if (key === "deco") th.innerHTML = CROWN_SVG;
      }
      b.classList.toggle("is-empty", !id && key !== "deco");
    });
    eq.setAttribute("data-spp120", "1");
  }

   
  var ticking = false;
  function tick() {
    if (ticking) return; ticking = true;
    try {
      try { hookSyncSurfaces(); } catch (e) { }
      refreshLook(false);
      try { ensureShopMounted(); } catch (e2) { }
      try { decorateProfile(); } catch (e3) { }
      try { syncMyAvatarSurfaces(); } catch (e4) { }
      try { syncMapTitleChip(); } catch (e5) { }
      try { decorateEquipLobby(); } catch (e6) { }
    } finally { ticking = false; }
  }

  var schedT = 0;
  function scheduleTick() {
    if (schedT) return;
    schedT = setTimeout(function () { schedT = 0; tick(); }, 60);
  }

  

  function syncMapTitleChip() {
    var l = LOOK.look; if (!l) return;
    var np = document.querySelector('.avatar-nameplate-layer[data-nameplate-layer="me"]');
    if (!np) return;
    var cur = np.querySelector('.mk-me-title');
    if (!l.titleId || !l.titleName) { if (cur) cur.remove(); return; }
    var rk = tierKeyOf(l.titleRarity) || "common";
    if (cur) {
      if (cur.getAttribute("data-econ-title") === l.titleId && cur.textContent === l.titleName) return;
      cur.setAttribute("data-econ-title", l.titleId); cur.setAttribute("data-rarity", rk);
      cur.setAttribute("aria-label", "칭호 " + l.titleName); cur.textContent = l.titleName;
      return;
    }
    var chip = document.createElement("div");
    chip.className = "mk-me-title";
    chip.setAttribute("data-econ-title", l.titleId);
    chip.setAttribute("data-rarity", rk);
    chip.setAttribute("aria-label", "칭호 " + l.titleName);
    chip.textContent = l.titleName;
    var tag = np.querySelector(".mk-me-tag");
    if (tag && tag.parentNode === np) np.insertBefore(chip, tag); else np.appendChild(chip);
  }

  function boot() {
    hookMapAvatar();
    hookSyncSurfaces();
    /* v4.3.131 P1-2: 모듈러 합성 완료(onReady) → 프로필 헤더·아바타 서피스 재도색 */
    try { if (window.ModularAvatar && window.ModularAvatar.setOnReady) window.ModularAvatar.setOnReady(function () { try { onLookArtReady(); } catch (e0) { } }); } catch (e1) { }
    document.addEventListener("keydown", onKeydown, true);
    try {
      var mo = new MutationObserver(scheduleTick);
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) { }
    setInterval(tick, 900);   /* v4.3.124: 400ms → 900ms */
    refreshLook(true);
    tick();
  }

  function waitReady(tries) {
    tries = tries || 0;
    if (window.ECON && typeof window.ECON.getState === "function" && window.ModularAvatar && (window.__SHOP_REPAINT115__ || tries > 80)) {
      boot(); return;
    }
    if (tries > 400) return;  
    setTimeout(function () { waitReady(tries + 1); }, 120);
  }

  function focusItem(id) {
    var def = ECON_ITEM_MAP[id] || null; var st = econState(); if (!st) return false;
    UI.sub = "all"; UI.page = 1;
    if (tourItemById(id)) UI.cat = "tour";
    else if (def && def.type === "title") UI.cat = "title";
    else if (def && DECO_TYPES[def.type]) UI.cat = "deco";
    else if (def && def.type === "part") UI.cat = "part";
    else if (def && def.type === "set") UI.cat = "theme";
    else if (def && def.type === "figurine") UI.cat = "fig";
    else if (def && def.type === "effect") UI.cat = "fx";
    else if (isMk(id)) { UI.cat = "bike"; UI.slot = def.type; UI.cc = "all"; UI.genre = "all"; UI.genreOpen = false; }
    else UI.cat = "all";
    var list = visibleList(UI.cat, st); var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) { idx = i; break; }
    if (idx >= 0) UI.page = Math.ceil((idx + 1) / PAGE);
    renderShopAll(true);
    var card = document.querySelector('#spp-grid .spp-card[data-spp-item="' + id + '"]');
    if (!card) return false;
    try { card.scrollIntoView({ block: "center" }); } catch (e) { }
    card.classList.add("is-focus");
    setTimeout(function () { try { card.classList.remove("is-focus"); } catch (e2) { } }, 2600);
    return true;
  }

  window.__MXM118__ = {
    version: VERSION,
    look: function () { return LOOK.look; },
    refresh: function () { refreshLook(true); tick(); },
    ui: function () { return UI; },
    detail: function () { return DETAIL; },
    openDetail: openDetail,
    closeDetail: function () { try { window.__rider.closeSheet(); } catch (e) { } },
    ensureShop: ensureShopMounted,
    setCat: function (cat, slot, sub) { UI.cat = cat || "all"; if (slot) UI.slot = slot; UI.sub = sub || "all"; UI.page = 1; renderShopAll(true); },
    focusItem: focusItem,
    ensureLookMap: ensureLookMap,
    composeLookMap: composeLookMap,
    lookLoadout: lookLoadout,
    decorateProfile: decorateProfile,
    versionOf: function () { return VERSION; },
    trimCaches: function () { var k, n = 0; try { for (k in imgCache) { if (imgCache[k] && imgCache[k].src && String(imgCache[k].src).indexOf("blob:") === 0) { try { URL.revokeObjectURL(imgCache[k].src); } catch (e0) {} } n += 1; } } catch (e1) {} try { for (k in imgCache) delete imgCache[k]; } catch (e2) {} try { for (k in mapCache) { try { if (mapCache[k] && String(mapCache[k]).indexOf("blob:") === 0) URL.revokeObjectURL(mapCache[k]); } catch (e3) {} n += 1; } } catch (e4) {} try { for (k in mapCache) delete mapCache[k]; } catch (e5) {} try { for (k in mapPending) delete mapPending[k]; } catch (e6) {} return n; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { waitReady(0); });
  else waitReady(0);
})();
