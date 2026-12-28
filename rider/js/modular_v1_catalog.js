/* ═══════════════════════════════════════════════════════════════════════════════
 * v4.3.94 — 모듈형 자유조합 아바타 카탈로그 (스타터 6×6×6×6=1,296 + 2027 시즌1 4 + Wave 1A 10 = 8,000조합 · 사이드뷰)
 *   · 앵커 좌표계 1024×1024 · z순서 shadow → box → bike → base → jacket → helmet
 *   · 레이어는 빌드 타임 정적 WebP (assets/modular/v1/side/*, side256/*, thumbs/*) — 런타임 생성 0
 *   · 아이템 ID 접두 mk_ (기존 fig_ · part_ · 투어링 bike_ box_ helmet_ jacket_ 와 충돌 0)
 *   · 원본 매니페스트: assets/modular/v1/side/manifest.v1.json · anchors.v1.json
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var SIDE = "assets/modular/v1/side/";
  var SIDE256 = "assets/modular/v1/side256/";
  var THUMB = "assets/modular/v1/thumbs/";
  /* v4.3.102: 단독 아이템 썸네일(착용 샷 아님 — 파츠 자체만 크롭) */
  var THUMB_ITEM = "assets/modular/v1/thumbs_item/";
  /* v4.3.92: 모듈형 2차 확장 플래그 ON (economy.js ECON_MODULAR_FLAGS 와 같은 시점 · Worker v1.0.28 534종과 일치) */
  var MOD_EXTRA_FLAGS = { season1: true, wave1a: true, wave1b: true, wave2: true, wave2a: true, wave2b: true, wave3a: true, wave3b: true, wave4: true, wave5a: true, wave5b: true };
  function it(id, slot, bbox) {
    return { slot: slot, layer: SIDE + slot + "/" + id + ".webp", layer256: SIDE256 + slot + "/" + id + ".webp", thumb: THUMB + id + ".webp", thumbItem: THUMB_ITEM + id + ".webp", bbox: bbox };
  }
  window.MODULAR_V1 = {
    schema: "maximum-rider.modular.v1",
    version: "4.3.106",
    comboCount: 1296,
    view: "side",
    canvas: [1024, 1024],
    dir: SIDE,
    dir256: SIDE256,
    thumbDir: THUMB,
    thumbItemDir: THUMB_ITEM,
    shadow: { layer: SIDE + "shadow/ground_shadow.webp", layer256: SIDE256 + "shadow/ground_shadow.webp", bbox: [189, 854, 822, 915] },
    anchors: { ground_y: 887, seat_xy: [440, 615], grip_xy: [578, 537], head_xy: [466, 281], rack_xy: [226, 641] },
    z: ["shadow", "box", "bike", "mount", "cupholder", "base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"],
    slots: [
      { key: "bike", label: "바이크", items: ["mk_bike_pulse_white", "mk_bike_retro_mint", "mk_bike_cafe_amber", "mk_bike_trail_olive", "mk_bike_adv_sand", "mk_bike_maxi_obsidian"] },
      { key: "box", label: "배달통", items: ["mk_box_black_hard", "mk_box_mint_basket", "mk_box_tactical_bag", "mk_box_khaki_crate", "mk_box_orange_soft", "mk_box_silver_alu"] },
      { key: "jacket", label: "재킷", items: ["mk_jacket_black_leather", "mk_jacket_gray_hoodie", "mk_jacket_orange_team", "mk_jacket_navy_wind", "mk_jacket_olive_field", "mk_jacket_beige_puffer"] },
      { key: "helmet", label: "헬멧", items: ["mk_helmet_black_openface", "mk_helmet_matte_half", "mk_helmet_white_retro", "mk_helmet_olive_adv", "mk_helmet_amber_full", "mk_helmet_carbon_neon"] },
      { key: "gloves", label: "장갑", items: ["mk_gloves_black_knit", "mk_gloves_leather_rider", "mk_gloves_neon_lime_summer", "mk_gloves_winter_muff", "mk_gloves_carbon_knuckle_pro", "mk_gloves_gold_limited"] },
      { key: "pants", label: "바지", items: ["mk_pants_cotton_cargo", "mk_pants_slim_black_denim", "mk_pants_kevlar_riding_jeans", "mk_pants_navy_windproof_work", "mk_pants_carbon_protector_touring", "mk_pants_obsidian_gold_limited"] },
      { key: "shoes", label: "신발", items: ["mk_shoes_black_sneakers", "mk_shoes_rain_boots", "mk_shoes_hightop_riding", "mk_shoes_brown_work_boots", "mk_shoes_carbon_short_racing", "mk_shoes_gold_edge_limited"] },
      { key: "mount", label: "거치대", items: ["mk_mount_silver_clamp", "mk_mount_matte_vibration", "mk_mount_alu_waterproof_case", "mk_mount_gold_pro_magnetic"] },
      { key: "cupholder", label: "물병거치대", items: ["mk_cup_black_cage", "mk_cup_mint_retro", "mk_cup_stainless_touring", "mk_cup_carbon_gold", "mk_cup_hbar_black", "mk_cup_hbar_silver"] },
      /* v4.3.106: 블루투스 인터콤 신규 슬롯(z=51) — Wave 5A 1종 */
      { key: "bluetooth", label: "블루투스", items: [] },
      { key: "base", label: "캐릭터", items: ["mk_base_m01"] },
    ],
    /* 바이크별 배달통 부착 높이(1024 좌표 px) — 리어 랙 높이 차이(맥시·어드벤처 −69 · 앰버 −10 · 화이트 +1) */
    boxOffsetByBikeDy: { mk_bike_pulse_white: 1, mk_bike_maxi_obsidian: -69, mk_bike_trail_olive: 0, mk_bike_adv_sand: -69, mk_bike_retro_mint: 0, mk_bike_cafe_amber: -10, mk_bike_step_blue: 2, mk_bike_cargo_yellow: -1 },
    /* 바이크 접지 중심(1024 좌표) — 지도 핀 점 = 이 점을 92px 마커 앵커(46, 83.375)에 맞춘다 */
    bikeGround: {
      mk_bike_pulse_white: { x: 530, y: 887 },
      mk_bike_retro_mint: { x: 530, y: 887 },
      mk_bike_cafe_amber: { x: 529, y: 878 },
      mk_bike_trail_olive: { x: 529, y: 889 },
      mk_bike_adv_sand: { x: 523, y: 872 },
      mk_bike_maxi_obsidian: { x: 526, y: 872 },
      mk_bike_step_blue: { x: 530, y: 887 },
      mk_bike_cargo_yellow: { x: 529, y: 889 },
    },
    /* v4.3.96: 거치대·물병거치대 부착 오프셋 = grip_xy(bike) − [578,537] (anchors_wave1b mount_cupholder_offset_by_bike) */
    gripOffsetByBike: {
      mk_bike_pulse_white: [0, 0], mk_bike_maxi_obsidian: [2, -4], mk_bike_trail_olive: [27, 5],
      mk_bike_adv_sand: [2, -4], mk_bike_retro_mint: [0, 0], mk_bike_cafe_amber: [20, -12],
      mk_bike_metro_pearl: [0, 0], mk_bike_cub_cream: [27, 5], mk_bike_eco_swap_white: [0, 0],
      mk_bike_step_blue: [0, 0], mk_bike_cargo_yellow: [27, 5], mk_bike_s1_obsidian_gold: [2, -4],
      mk_bike_sport_crimson: [21, -1], mk_bike_cruiser_matte: [23, 8], mk_bike_electric_lime: [0, 0], mk_bike_tourer_cobalt: [2, 11],
      mk_bike_scrambler_bronze: [20, -2], mk_bike_bobber_cream: [20, -2], mk_bike_trike_silver: [1, 0],
      mk_bike_underbone_mint: [27, 5], mk_bike_supermoto_orange: [18, 2], mk_bike_longtail_ev_teal: [0, 0],
      mk_bike_plum_classic_scooter: [1, 0], mk_bike_wine_cafe_racer: [20, -2],
      mk_bike_pas_fat_ebike: [45, -45],
      mk_bike_throttle_ev_mini: [7, -131],
      mk_bike_city_hybrid_cycle: [48, -59],
      mk_bike_car_kei_mint: [-32, 17],
      mk_bike_fold_minivelo_ebike: [59, -147],
      mk_bike_stepthru_city_ebike: [49, -67],
      mk_bike_fullsup_moped_ebike: [-25, -92],
      mk_bike_trekking_mtb_ebike: [70, -45],
      mk_bike_cargo_longtail_ebike: [59, -29],
      mk_bike_micro_fold_ebike: [68, -119],
      mk_bike_car_sedan_pearl: [0, 0],
      mk_bike_car_suv_charcoal: [0, 0]
    },
    /* v4.3.106: 핸들바 유무 — 자동차 3종(경차·세단·SUV)은 mount·cupholder 레이어 비노출 */
    hasHandlebar: {"mk_bike_car_kei_mint": false, "mk_bike_car_sedan_pearl": false, "mk_bike_car_suv_charcoal": false},
    /* v4.3.97: 거치대(mount) 차종별 실차 앵커 오프셋 [dx,dy] px — 16종 바이크 전수 실측·보정 (mount 전용 · cupholder 는 gripOffsetByBike 유지) */
    mountOffsetByBike: {
      mk_bike_pulse_white: [0, 0], mk_bike_retro_mint: [0, 0], mk_bike_cafe_amber: [2, 38], mk_bike_trail_olive: [0, 21],
      mk_bike_adv_sand: [-3, 24], mk_bike_maxi_obsidian: [-3, 26], mk_bike_step_blue: [0, 0], mk_bike_cargo_yellow: [2, 21],
      mk_bike_metro_pearl: [0, 0], mk_bike_cub_cream: [2, 21], mk_bike_eco_swap_white: [0, 0], mk_bike_s1_obsidian_gold: [-3, 26],
      mk_bike_sport_crimson: [0, 43], mk_bike_cruiser_matte: [4, 59], mk_bike_electric_lime: [0, 0], mk_bike_tourer_cobalt: [-6, 34],
      mk_bike_scrambler_bronze: [2, 48], mk_bike_bobber_cream: [2, 48], mk_bike_trike_silver: [0, 0],
      mk_bike_underbone_mint: [0, 21], mk_bike_supermoto_orange: [-4, 39], mk_bike_longtail_ev_teal: [0, 0],
      mk_bike_plum_classic_scooter: [1, 0], mk_bike_wine_cafe_racer: [2, 48]
    },
    mapAnchor92: { x: 46, y: 83.375 },
    items: {
      mk_bike_pulse_white: it("mk_bike_pulse_white", "bike", [173, 440, 837, 891]),
      mk_bike_retro_mint: it("mk_bike_retro_mint", "bike", [173, 426, 837, 891]),
      mk_bike_cafe_amber: it("mk_bike_cafe_amber", "bike", [175, 477, 845, 883]),
      mk_bike_trail_olive: it("mk_bike_trail_olive", "bike", [175, 451, 846, 893]),
      mk_bike_adv_sand: it("mk_bike_adv_sand", "bike", [176, 452, 837, 876]),
      mk_bike_maxi_obsidian: it("mk_bike_maxi_obsidian", "bike", [176, 450, 838, 877]),
      mk_box_black_hard: it("mk_box_black_hard", "box", [116, 516, 336, 645]),
      mk_box_mint_basket: it("mk_box_mint_basket", "box", [114, 508, 339, 645]),
      mk_box_tactical_bag: it("mk_box_tactical_bag", "box", [129, 451, 301, 645]),
      mk_box_khaki_crate: it("mk_box_khaki_crate", "box", [112, 499, 340, 645]),
      mk_box_orange_soft: it("mk_box_orange_soft", "box", [124, 471, 329, 645]),
      mk_box_silver_alu: it("mk_box_silver_alu", "box", [110, 493, 330, 644]),
      mk_jacket_black_leather: it("mk_jacket_black_leather", "jacket", [373, 364, 586, 597]),
      mk_jacket_gray_hoodie: it("mk_jacket_gray_hoodie", "jacket", [372, 374, 586, 600]),
      mk_jacket_orange_team: it("mk_jacket_orange_team", "jacket", [373, 368, 586, 600]),
      mk_jacket_navy_wind: it("mk_jacket_navy_wind", "jacket", [372, 361, 585, 598]),
      mk_jacket_olive_field: it("mk_jacket_olive_field", "jacket", [370, 373, 590, 621]),
      mk_jacket_beige_puffer: it("mk_jacket_beige_puffer", "jacket", [368, 373, 590, 603]),
      mk_helmet_black_openface: it("mk_helmet_black_openface", "helmet", [337, 198, 632, 434]),
      mk_helmet_matte_half: it("mk_helmet_matte_half", "helmet", [340, 203, 632, 434]),
      mk_helmet_white_retro: it("mk_helmet_white_retro", "helmet", [336, 148, 639, 435]),
      mk_helmet_olive_adv: it("mk_helmet_olive_adv", "helmet", [333, 145, 688, 495]),
      mk_helmet_amber_full: it("mk_helmet_amber_full", "helmet", [333, 147, 614, 494]),
      mk_helmet_carbon_neon: it("mk_helmet_carbon_neon", "helmet", [329, 146, 618, 491]),
      mk_gloves_black_knit: it("mk_gloves_black_knit", "gloves", [536, 497, 630, 559]),
      mk_gloves_leather_rider: it("mk_gloves_leather_rider", "gloves", [537, 498, 630, 560]),
      mk_gloves_neon_lime_summer: it("mk_gloves_neon_lime_summer", "gloves", [535, 498, 629, 561]),
      mk_gloves_winter_muff: it("mk_gloves_winter_muff", "gloves", [510, 478, 681, 598]),
      mk_gloves_carbon_knuckle_pro: it("mk_gloves_carbon_knuckle_pro", "gloves", [521, 490, 632, 565]),
      mk_gloves_gold_limited: it("mk_gloves_gold_limited", "gloves", [538, 497, 628, 560]),
      mk_pants_cotton_cargo: it("mk_pants_cotton_cargo", "pants", [382, 574, 585, 755]),
      mk_pants_slim_black_denim: it("mk_pants_slim_black_denim", "pants", [382, 574, 585, 755]),
      mk_pants_kevlar_riding_jeans: it("mk_pants_kevlar_riding_jeans", "pants", [382, 574, 585, 755]),
      mk_pants_navy_windproof_work: it("mk_pants_navy_windproof_work", "pants", [382, 574, 585, 755]),
      mk_pants_carbon_protector_touring: it("mk_pants_carbon_protector_touring", "pants", [382, 574, 585, 755]),
      mk_pants_obsidian_gold_limited: it("mk_pants_obsidian_gold_limited", "pants", [382, 574, 585, 755]),
      mk_shoes_black_sneakers: it("mk_shoes_black_sneakers", "shoes", [499, 741, 616, 807]),
      mk_shoes_rain_boots: it("mk_shoes_rain_boots", "shoes", [499, 677, 616, 807]),
      mk_shoes_hightop_riding: it("mk_shoes_hightop_riding", "shoes", [499, 741, 616, 807]),
      mk_shoes_brown_work_boots: it("mk_shoes_brown_work_boots", "shoes", [499, 741, 616, 807]),
      mk_shoes_carbon_short_racing: it("mk_shoes_carbon_short_racing", "shoes", [499, 741, 616, 807]),
      mk_shoes_gold_edge_limited: it("mk_shoes_gold_edge_limited", "shoes", [499, 741, 616, 807]),
      mk_mount_silver_clamp: it("mk_mount_silver_clamp", "mount", [607, 432, 656, 520]),
      mk_mount_matte_vibration: it("mk_mount_matte_vibration", "mount", [596, 451, 643, 518]),
      mk_mount_alu_waterproof_case: it("mk_mount_alu_waterproof_case", "mount", [557, 453, 618, 528]),
      mk_mount_gold_pro_magnetic: it("mk_mount_gold_pro_magnetic", "mount", [608, 421, 672, 553]),
      mk_cup_black_cage: it("mk_cup_black_cage", "cupholder", [581, 635, 639, 740]),
      mk_cup_mint_retro: it("mk_cup_mint_retro", "cupholder", [583, 628, 648, 718]),
      mk_cup_stainless_touring: it("mk_cup_stainless_touring", "cupholder", [579, 635, 644, 747]),
      mk_cup_carbon_gold: it("mk_cup_carbon_gold", "cupholder", [572, 624, 639, 739]),
      mk_cup_hbar_black: it("mk_cup_hbar_black", "cupholder", [537, 429, 613, 536]),
      mk_cup_hbar_silver: it("mk_cup_hbar_silver", "cupholder", [530, 453, 613, 554]),
      mk_box_dual_zip_black: it("mk_box_dual_zip_black", "box", [107, 406, 325, 645]),
      mk_box_slim_hard_olive: it("mk_box_slim_hard_olive", "box", [132, 572, 322, 645]),
      mk_box_tall_pro_silver: it("mk_box_tall_pro_silver", "box", [104, 477, 348, 645]),
      mk_jacket_heated_vest_navy: it("mk_jacket_heated_vest_navy", "jacket", [372, 371, 587, 599]),
      mk_jacket_mesh_summer_gray: it("mk_jacket_mesh_summer_gray", "jacket", [373, 373, 586, 599]),
      mk_jacket_rain_poncho_yellow: it("mk_jacket_rain_poncho_yellow", "jacket", [342, 364, 593, 664]),
      mk_helmet_modular_white: it("mk_helmet_modular_white", "helmet", [331, 146, 619, 491]),
      mk_helmet_half_matte: it("mk_helmet_half_matte", "helmet", [336, 148, 636, 431]),
      mk_bike_step_blue: it("mk_bike_step_blue", "bike", [173, 440, 837, 891]),
      mk_bike_cargo_yellow: it("mk_bike_cargo_yellow", "bike", [149, 450, 847, 893]),
      mk_bike_sport_crimson: it("mk_bike_sport_crimson", "bike", [214, 487, 846, 893]),
      mk_bike_cruiser_matte: it("mk_bike_cruiser_matte", "bike", [202, 490, 847, 894]),
      mk_bike_electric_lime: it("mk_bike_electric_lime", "bike", [189, 439, 837, 893]),
      mk_bike_tourer_cobalt: it("mk_bike_tourer_cobalt", "bike", [176, 419, 838, 892]),
      mk_box_side_pannier_black: it("mk_box_side_pannier_black", "box", [125, 449, 327, 645]),
      mk_box_insulated_red: it("mk_box_insulated_red", "box", [160, 483, 356, 645]),
      mk_helmet_race_carbon: it("mk_helmet_race_carbon", "helmet", [326, 151, 615, 443]),
      mk_helmet_retro_cream: it("mk_helmet_retro_cream", "helmet", [333, 144, 636, 436]),
      mk_jacket_denim_rider: it("mk_jacket_denim_rider", "jacket", [373, 377, 586, 597]),
      mk_jacket_racing_leather: it("mk_jacket_racing_leather", "jacket", [373, 366, 586, 599]),
      mk_mount_dual_wireless: it("mk_mount_dual_wireless", "mount", [611, 438, 661, 518]),
      mk_gloves_heated_winter: it("mk_gloves_heated_winter", "gloves", [512, 487, 631, 563]),
      mk_base_m01: it("mk_base_m01", "base", [339, 149, 630, 810]),
    }
  };
  /* ═══ v4.3.92 모듈형 2차 확장(플래그 ON 시에만 적용) ═══
   *  · season1: 2027 시즌 1 새해·설날 리미티드 4종 — 에셋은 scratch/season1_2027_newyear/pkg/rider/assets/modular/v1/{side,side256,thumbs} 를 같은 경로로 복사
   *    (bbox·box_offset_dy·bikeGround 는 manifest_s1.json 실측값 그대로)
   *  · wave1a : Top 20 확장 1차 10종 — manifest_wave1a.json · anchors_wave1a.json 실측 bbox·box_offset_dy·bikeGround 를 WAVE1A_EXTRA 에 그대로 반영 · 플래그 ON
   *  · 적용 후 comboCount = 10×10×10×8×1 = 8,000 (아래 modExtraApply 가 슬롯 곱으로 재계산) */
  var S1_EXTRA = [
    { id: "mk_bike_s1_obsidian_gold", slot: "bike", bbox: [176, 450, 838, 877], boxDy: -69, ground: { x: 526, y: 872 } },
    { id: "mk_box_s1_lacquer_gold", slot: "box", bbox: [116, 517, 336, 645] },
    { id: "mk_jacket_s1_hanbok_bomber", slot: "jacket", bbox: [371, 369, 586, 596] },
    { id: "mk_helmet_s1_cloud_tassel", slot: "helmet", bbox: [325, 157, 610, 486] }
  ];
  var WAVE1A_IDS = ["mk_bike_metro_pearl", "mk_bike_cub_cream", "mk_bike_eco_swap_white", "mk_box_epp_cooler", "mk_box_expand_backpack", "mk_box_giant_alu", "mk_jacket_black_shell", "mk_jacket_neon_rain", "mk_jacket_puffer_long", "mk_helmet_system_gray"];
  var WAVE1A_EXTRA = [
    { id: "mk_bike_metro_pearl", slot: "bike", bbox: [173, 416, 836, 891], boxDy: 1, ground: { x: 530, y: 887 } },
    { id: "mk_bike_cub_cream", slot: "bike", bbox: [175, 451, 847, 893], boxDy: 0, ground: { x: 529, y: 889 } },
    { id: "mk_bike_eco_swap_white", slot: "bike", bbox: [172, 439, 837, 892], boxDy: 2, ground: { x: 530, y: 888 } },
    { id: "mk_box_epp_cooler", slot: "box", bbox: [116, 517, 336, 645] },
    { id: "mk_box_expand_backpack", slot: "box", bbox: [107, 417, 317, 645] },
    { id: "mk_box_giant_alu", slot: "box", bbox: [101, 471, 357, 645] },
    { id: "mk_jacket_black_shell", slot: "jacket", bbox: [373, 372, 586, 602] },
    { id: "mk_jacket_neon_rain", slot: "jacket", bbox: [372, 374, 590, 610] },
    { id: "mk_jacket_puffer_long", slot: "jacket", bbox: [368, 372, 590, 703] },
    { id: "mk_helmet_system_gray", slot: "helmet", bbox: [333, 151, 613, 444] }
  ]; /* manifest_wave1a.json · anchors_wave1a.json 실측값 (bbox · box_offset_dy · bikeGround) */
  function modExtraApply(M, list) {
    var added = 0;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || !e.id || !e.slot || !e.bbox) continue;
      M.items[e.id] = it(e.id, e.slot, e.bbox);
      for (var s = 0; s < M.slots.length; s++) { if (M.slots[s].key === e.slot) { if (M.slots[s].items.indexOf(e.id) < 0) M.slots[s].items.push(e.id); break; } }
      if (typeof e.boxDy === "number") M.boxOffsetByBikeDy[e.id] = e.boxDy;
      if (e.ground) M.bikeGround[e.id] = e.ground;
      added++;
    }
    if (added > 0) M.comboCount = M.slots.reduce(function (a, sl) { return a * sl.items.length; }, 1);
    return added;
  }
  /* v4.3.96: Wave 1B 12종 (바이크2·배달통3·재킷3·헬멧2·핸들바 물병 2) — manifest_wave1b.json 실측 bbox */
  var WAVE1B_EXTRA = [
    { id: "mk_cup_hbar_black", slot: "cupholder", bbox: [537, 429, 613, 536] },
    { id: "mk_cup_hbar_silver", slot: "cupholder", bbox: [530, 453, 613, 554] },
    { id: "mk_box_dual_zip_black", slot: "box", bbox: [107, 406, 325, 645] },
    { id: "mk_box_slim_hard_olive", slot: "box", bbox: [132, 572, 322, 645] },
    { id: "mk_box_tall_pro_silver", slot: "box", bbox: [104, 477, 348, 645] },
    { id: "mk_jacket_heated_vest_navy", slot: "jacket", bbox: [372, 371, 587, 599] },
    { id: "mk_jacket_mesh_summer_gray", slot: "jacket", bbox: [373, 373, 586, 599] },
    { id: "mk_jacket_rain_poncho_yellow", slot: "jacket", bbox: [342, 364, 593, 664] },
    { id: "mk_helmet_modular_white", slot: "helmet", bbox: [331, 146, 619, 491] },
    { id: "mk_helmet_half_matte", slot: "helmet", bbox: [336, 148, 636, 431] },
    { id: "mk_bike_step_blue", slot: "bike", bbox: [173, 440, 837, 891], boxDy: 2, ground: { x: 530, y: 887 } },
    { id: "mk_bike_cargo_yellow", slot: "bike", bbox: [149, 450, 847, 893], boxDy: -1, ground: { x: 529, y: 889 } }
  ];
  /* v4.3.96: 12부위 1차 확장 26종 (장갑6·바지6·신발6·거치대4·물병거치대4) — manifest_wave2.json 실측 bbox (물병 4종 v2 이너카울 수정본) */
  var WAVE2_EXTRA = [
    { id: "mk_gloves_black_knit", slot: "gloves", bbox: [536, 497, 630, 559] },
    { id: "mk_gloves_leather_rider", slot: "gloves", bbox: [537, 498, 630, 560] },
    { id: "mk_gloves_neon_lime_summer", slot: "gloves", bbox: [535, 498, 629, 561] },
    { id: "mk_gloves_winter_muff", slot: "gloves", bbox: [510, 478, 681, 598] },
    { id: "mk_gloves_carbon_knuckle_pro", slot: "gloves", bbox: [521, 490, 632, 565] },
    { id: "mk_gloves_gold_limited", slot: "gloves", bbox: [538, 497, 628, 560] },
    { id: "mk_pants_cotton_cargo", slot: "pants", bbox: [382, 574, 585, 755] },
    { id: "mk_pants_slim_black_denim", slot: "pants", bbox: [382, 574, 585, 755] },
    { id: "mk_pants_kevlar_riding_jeans", slot: "pants", bbox: [382, 574, 585, 755] },
    { id: "mk_pants_navy_windproof_work", slot: "pants", bbox: [382, 574, 585, 755] },
    { id: "mk_pants_carbon_protector_touring", slot: "pants", bbox: [382, 574, 585, 755] },
    { id: "mk_pants_obsidian_gold_limited", slot: "pants", bbox: [382, 574, 585, 755] },
    { id: "mk_shoes_black_sneakers", slot: "shoes", bbox: [499, 741, 616, 807] },
    { id: "mk_shoes_rain_boots", slot: "shoes", bbox: [499, 677, 616, 807] },
    { id: "mk_shoes_hightop_riding", slot: "shoes", bbox: [499, 741, 616, 807] },
    { id: "mk_shoes_brown_work_boots", slot: "shoes", bbox: [499, 741, 616, 807] },
    { id: "mk_shoes_carbon_short_racing", slot: "shoes", bbox: [499, 741, 616, 807] },
    { id: "mk_shoes_gold_edge_limited", slot: "shoes", bbox: [499, 741, 616, 807] },
    { id: "mk_mount_silver_clamp", slot: "mount", bbox: [607, 432, 656, 520] },
    { id: "mk_mount_matte_vibration", slot: "mount", bbox: [596, 451, 643, 518] },
    { id: "mk_mount_alu_waterproof_case", slot: "mount", bbox: [557, 453, 618, 528] },
    { id: "mk_mount_gold_pro_magnetic", slot: "mount", bbox: [608, 421, 672, 553] },
    { id: "mk_cup_black_cage", slot: "cupholder", bbox: [581, 635, 639, 740] },
    { id: "mk_cup_mint_retro", slot: "cupholder", bbox: [583, 628, 648, 718] },
    { id: "mk_cup_stainless_touring", slot: "cupholder", bbox: [579, 635, 644, 747] },
    { id: "mk_cup_carbon_gold", slot: "cupholder", bbox: [572, 624, 639, 739] }
  ];
  if (MOD_EXTRA_FLAGS.season1) modExtraApply(window.MODULAR_V1, S1_EXTRA);
  if (MOD_EXTRA_FLAGS.wave1a) modExtraApply(window.MODULAR_V1, WAVE1A_EXTRA);
  if (MOD_EXTRA_FLAGS.wave1b) modExtraApply(window.MODULAR_V1, WAVE1B_EXTRA);
  if (MOD_EXTRA_FLAGS.wave2) modExtraApply(window.MODULAR_V1, WAVE2_EXTRA);
  /* v4.3.97: Wave 2A 신규 12종 (바이크4·배달통2·헬멧2·재킷2·거치대1·장갑1) — manifest_wave2a.json 실측 bbox */
  var WAVE2A_EXTRA = [
    { id: "mk_bike_sport_crimson", slot: "bike", bbox: [214, 487, 846, 893], boxDy: -57, ground: { x: 529, y: 889 } },
    { id: "mk_bike_cruiser_matte", slot: "bike", bbox: [202, 490, 847, 894], boxDy: 23, ground: { x: 529, y: 890 } },
    { id: "mk_bike_electric_lime", slot: "bike", bbox: [189, 439, 837, 893], boxDy: 37, ground: { x: 530, y: 888 } },
    { id: "mk_bike_tourer_cobalt", slot: "bike", bbox: [176, 419, 838, 892], boxDy: -54, ground: { x: 526, y: 887 } },
    { id: "mk_box_side_pannier_black", slot: "box", bbox: [125, 449, 327, 645] },
    { id: "mk_box_insulated_red", slot: "box", bbox: [160, 483, 356, 645] },
    { id: "mk_helmet_race_carbon", slot: "helmet", bbox: [326, 151, 615, 443] },
    { id: "mk_helmet_retro_cream", slot: "helmet", bbox: [333, 144, 636, 436] },
    { id: "mk_jacket_denim_rider", slot: "jacket", bbox: [373, 377, 586, 597] },
    { id: "mk_jacket_racing_leather", slot: "jacket", bbox: [373, 366, 586, 599] },
    { id: "mk_mount_dual_wireless", slot: "mount", bbox: [611, 438, 661, 518] },
    { id: "mk_gloves_heated_winter", slot: "gloves", bbox: [512, 487, 631, 563] }
  ];
  if (MOD_EXTRA_FLAGS.wave2a) modExtraApply(window.MODULAR_V1, WAVE2A_EXTRA);
  /* v4.3.98: Wave 2B 신규 12종 (바이크3·배달통3·재킷2·헬멧2·바지1·신발1) — manifest_wave2b.json 실측 bbox */
  var WAVE2B_EXTRA = [
    { id: "mk_bike_scrambler_bronze", slot: "bike", bbox: [211, 486, 847, 895], boxDy: 34, ground: { x: 529, y: 890 } },
    { id: "mk_bike_bobber_cream", slot: "bike", bbox: [213, 486, 848, 893], boxDy: 77, ground: { x: 529, y: 889 } },
    { id: "mk_bike_trike_silver", slot: "bike", bbox: [153, 442, 836, 891], boxDy: 1, ground: { x: 530, y: 888 } },
    { id: "mk_box_pizza_wide_black", slot: "box", bbox: [101, 500, 353, 645] },
    { id: "mk_box_frame_rack_olive", slot: "box", bbox: [157, 495, 375, 645] },
    { id: "mk_box_aero_tailbag_slate", slot: "box", bbox: [127, 520, 363, 645] },
    { id: "mk_jacket_tactical_vest_olive", slot: "jacket", bbox: [369, 364, 585, 614] },
    { id: "mk_jacket_touring_silver", slot: "jacket", bbox: [373, 361, 590, 607] },
    { id: "mk_helmet_adv_sand", slot: "helmet", bbox: [332, 145, 690, 492] },
    { id: "mk_helmet_half_mat_navy", slot: "helmet", bbox: [331, 151, 603, 429] },
    { id: "mk_pants_rain_over_navy", slot: "pants", bbox: [382, 568, 585, 762] },
    { id: "mk_shoes_touring_gore_olive", slot: "shoes", bbox: [499, 703, 616, 807] }
  ];
  if (MOD_EXTRA_FLAGS.wave2b) modExtraApply(window.MODULAR_V1, WAVE2B_EXTRA);
  /* v4.3.103: Wave 3A 신규 12종 (바이크3·배달통3·재킷2·헬멧2·장갑1·신발1) — manifest_wave3a.json 실측 bbox · 100→112종 */
  var WAVE3A_EXTRA = [
    { id: "mk_bike_underbone_mint", slot: "bike", bbox: [174, 451, 846, 893], boxDy: -1, ground: { x: 529, y: 889 } },
    { id: "mk_bike_supermoto_orange", slot: "bike", bbox: [215, 497, 845, 893], boxDy: -26, ground: { x: 529, y: 888 } },
    { id: "mk_bike_longtail_ev_teal", slot: "bike", bbox: [89, 440, 837, 892], boxDy: 1, ground: { x: 530, y: 888 } },
    { id: "mk_box_touring_alu_brushed", slot: "box", bbox: [102, 469, 346, 645] },
    { id: "mk_box_saddlebag_vintage_leather", slot: "box", bbox: [136, 420, 364, 645] },
    { id: "mk_box_hiyiz_rolltop_yellow", slot: "box", bbox: [109, 379, 321, 645] },
    { id: "mk_jacket_mesh_hiyiz_summer", slot: "jacket", bbox: [373, 363, 589, 603] },
    { id: "mk_jacket_allweather_tech_teal", slot: "jacket", bbox: [371, 367, 590, 626] },
    { id: "mk_helmet_adv_peak_hiyiz", slot: "helmet", bbox: [333, 147, 692, 492] },
    { id: "mk_helmet_jet_smoke_neon", slot: "helmet", bbox: [332, 146, 615, 430] },
    { id: "mk_gloves_carbon_mesh_short", slot: "gloves", bbox: [538, 498, 628, 562] },
    { id: "mk_shoes_touring_hicut_waterproof", slot: "shoes", bbox: [494, 649, 620, 808] }
  ];
  if (MOD_EXTRA_FLAGS.wave3a) modExtraApply(window.MODULAR_V1, WAVE3A_EXTRA);
  /* v4.3.104: Wave 3B 신규 12종 (바이크2·배달통2·헬멧2·재킷2·바지1·장갑1·신발1·거치대1) — manifest_wave3b.json 실측 bbox · 112→124종 */
  var WAVE3B_EXTRA = [
    { id: "mk_bike_plum_classic_scooter", slot: "bike", bbox: [174, 439, 836, 891], boxDy: 2, ground: { x: 530, y: 887 } },
    { id: "mk_bike_wine_cafe_racer", slot: "bike", bbox: [176, 487, 846, 893], boxDy: 0, ground: { x: 529, y: 889 } },
    { id: "mk_box_rattan_cream_basket", slot: "box", bbox: [111, 500, 343, 645] },
    { id: "mk_box_drybag_charcoal_lime", slot: "box", bbox: [177, 472, 421, 645] },
    { id: "mk_helmet_mx_white_cobalt", slot: "helmet", bbox: [330, 153, 685, 455] },
    { id: "mk_helmet_vintage_plum_cream", slot: "helmet", bbox: [334, 147, 611, 430] },
    { id: "mk_jacket_flannel_red_check", slot: "jacket", bbox: [372, 371, 590, 611] },
    { id: "mk_jacket_retro_track_plum", slot: "jacket", bbox: [372, 373, 587, 597] },
    { id: "mk_pants_camo_cargo_riding", slot: "pants", bbox: [381, 574, 585, 755] },
    { id: "mk_gloves_retro_leather_plum", slot: "gloves", bbox: [535, 497, 629, 560] },
    { id: "mk_shoes_canvas_hightop_red", slot: "shoes", bbox: [496, 726, 618, 809] },
    { id: "mk_mount_red_4arm_lock", slot: "mount", bbox: [520, 435, 622, 544] }
  ];
  if (MOD_EXTRA_FLAGS.wave3b) modExtraApply(window.MODULAR_V1, WAVE3B_EXTRA);
  /* v4.3.106: Wave 4 신규 12종 (물병거치대2·거치대2·바지2·장갑2·신발1·배달통1·재킷1·헬멧1) — 124→136종 */
  var WAVE4_EXTRA = [
    { id: "mk_cup_teal_anodized_flask", slot: "cupholder", bbox: [533, 416, 618, 540] },
    { id: "mk_cup_khaki_canvas_sleeve", slot: "cupholder", bbox: [530, 419, 602, 564] },
    { id: "mk_mount_burgundy_cnc_cradle", slot: "mount", bbox: [527, 424, 618, 541] },
    { id: "mk_mount_brown_leather_brass", slot: "mount", bbox: [513, 407, 624, 572] },
    { id: "mk_pants_forest_waxed_cargo", slot: "pants", bbox: [381, 574, 585, 755] },
    { id: "mk_pants_camel_cord_touring", slot: "pants", bbox: [381, 572, 585, 755] },
    { id: "mk_gloves_teal_perf_racer", slot: "gloves", bbox: [538, 497, 629, 560] },
    { id: "mk_gloves_camel_elkskin_gauntlet", slot: "gloves", bbox: [512, 487, 630, 561] },
    { id: "mk_shoes_sand_suede_chelsea", slot: "shoes", bbox: [495, 724, 618, 808] },
    { id: "mk_box_sage_canvas_rolltop", slot: "box", bbox: [148, 378, 370, 645] },
    { id: "mk_jacket_burgundy_quilted_cafe", slot: "jacket", bbox: [373, 370, 588, 596] },
    { id: "mk_helmet_teal_cream_stripe", slot: "helmet", bbox: [335, 149, 637, 431] }
  ];
  if (MOD_EXTRA_FLAGS.wave4) modExtraApply(window.MODULAR_V1, WAVE4_EXTRA);
  /* v4.3.106: Wave 5A 신규 10종 (탈것4: 파스·스로틀·자전거·경차 / 자전거 헬멧3 / 블루투스 인터콤1 (z=51 신규 슬롯) / 도보 가방2) — 136→146종 */
  var WAVE5A_EXTRA = [
    { id: "mk_bike_pas_fat_ebike", slot: "bike", bbox: [180, 481, 830, 887], boxDy: -14, ground: { x: 505, y: 885 } },
    { id: "mk_bike_throttle_ev_mini", slot: "bike", bbox: [181, 395, 829, 887], boxDy: -30, ground: { x: 505, y: 885 } },
    { id: "mk_bike_city_hybrid_cycle", slot: "bike", bbox: [175, 466, 835, 887], boxDy: -47, ground: { x: 505, y: 884 } },
    { id: "mk_bike_car_kei_mint", slot: "bike", bbox: [175, 539, 835, 887], boxDy: -86, ground: { x: 505, y: 884 } },
    { id: "mk_helmet_cycle_urban_visor", slot: "helmet", bbox: [331, 144, 610, 433] },
    { id: "mk_helmet_cycle_aero_road", slot: "helmet", bbox: [305, 146, 609, 427] },
    { id: "mk_helmet_cycle_mtb_peak", slot: "helmet", bbox: [321, 145, 666, 431] },
    { id: "mk_bt_helmet_intercom", slot: "bluetooth", bbox: [467, 271, 549, 365] },
    { id: "mk_box_walk_cooler_backpack", slot: "box", bbox: [118, 418, 334, 643] },
    { id: "mk_box_walk_sling_cooler", slot: "box", bbox: [126, 423, 324, 643] }
  ];
  if (MOD_EXTRA_FLAGS.wave5a) modExtraApply(window.MODULAR_V1, WAVE5A_EXTRA);
  /* v4.3.106: Wave 5B 신규 8종 (전기자전거 6 + 세단·SUV 2) — 146→154종·6대 운송수단 풀라인업 */
  var WAVE5B_EXTRA = [
    { id: "mk_bike_fold_minivelo_ebike", slot: "bike", bbox: [175, 375, 835, 887], boxDy: -7, ground: { x: 505, y: 885 } },
    { id: "mk_bike_stepthru_city_ebike", slot: "bike", bbox: [175, 459, 835, 887], boxDy: -33, ground: { x: 505, y: 885 } },
    { id: "mk_bike_fullsup_moped_ebike", slot: "bike", bbox: [175, 434, 835, 887], boxDy: -56, ground: { x: 505, y: 885 } },
    { id: "mk_bike_trekking_mtb_ebike", slot: "bike", bbox: [175, 481, 835, 887], boxDy: -34, ground: { x: 505, y: 885 } },
    { id: "mk_bike_cargo_longtail_ebike", slot: "bike", bbox: [175, 497, 835, 887], boxDy: -3, ground: { x: 505, y: 885 } },
    { id: "mk_bike_micro_fold_ebike", slot: "bike", bbox: [175, 407, 835, 887], boxDy: 12, ground: { x: 505, y: 884 } },
    { id: "mk_bike_car_sedan_pearl", slot: "bike", bbox: [175, 680, 835, 887], boxDy: 88, ground: { x: 505, y: 885 } },
    { id: "mk_bike_car_suv_charcoal", slot: "bike", bbox: [175, 618, 835, 887], boxDy: -6, ground: { x: 505, y: 885 } }
  ];
  if (MOD_EXTRA_FLAGS.wave5b) modExtraApply(window.MODULAR_V1, WAVE5B_EXTRA);
  window.MODULAR_V1.hasHandlebarOf = function (bikeId) { var m = window.MODULAR_V1.hasHandlebar || {}; return m[bikeId] !== false; };
  /* 4슬롯(바이크·배달통·재킷·헬멧) 조합 20,280 · 12부위 전체 조합 수백만(105,131,520) */
  (function () {
    var M = window.MODULAR_V1;
    function prod(keys) { return keys.reduce(function (a, k) { var sl = null; for (var i = 0; i < M.slots.length; i += 1) { if (M.slots[i].key === k) { sl = M.slots[i]; break; } } return a * (sl ? sl.items.length : 1); }, 1); }
    M.comboCount4 = prod(["bike", "box", "jacket", "helmet"]);
    M.comboCountAll = M.slots.reduce(function (a, sl) { return a * sl.items.length; }, 1);
    M.comboCount = M.comboCount4;
    M.itemTotal = Object.keys(M.items).filter(function (id) { return /^mk_/.test(id) && id !== "mk_base_m01"; }).length;
  })();
  window.MODULAR_V1.modularFlags = MOD_EXTRA_FLAGS;
  window.MODULAR_V1.wave1aPending = WAVE1A_IDS.filter(function (id) { return !window.MODULAR_V1.items[id]; });
})();
