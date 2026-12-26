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
  /* v4.3.92: 모듈형 2차 확장 플래그 ON (economy.js ECON_MODULAR_FLAGS 와 같은 시점 · Worker v1.0.28 534종과 일치) */
  var MOD_EXTRA_FLAGS = { season1: true, wave1a: true };
  function it(id, slot, bbox) {
    return { slot: slot, layer: SIDE + slot + "/" + id + ".webp", layer256: SIDE256 + slot + "/" + id + ".webp", thumb: THUMB + id + ".webp", bbox: bbox };
  }
  window.MODULAR_V1 = {
    schema: "maximum-rider.modular.v1",
    version: "4.3.94",
    comboCount: 1296,
    view: "side",
    canvas: [1024, 1024],
    dir: SIDE,
    dir256: SIDE256,
    thumbDir: THUMB,
    shadow: { layer: SIDE + "shadow/ground_shadow.webp", layer256: SIDE256 + "shadow/ground_shadow.webp", bbox: [189, 854, 822, 915] },
    anchors: { ground_y: 887, seat_xy: [440, 615], grip_xy: [578, 537], head_xy: [466, 281], rack_xy: [226, 641] },
    z: ["shadow", "box", "bike", "base", "jacket", "helmet"],
    slots: [
      { key: "bike", label: "바이크", items: ["mk_bike_pulse_white", "mk_bike_retro_mint", "mk_bike_cafe_amber", "mk_bike_trail_olive", "mk_bike_adv_sand", "mk_bike_maxi_obsidian"] },
      { key: "box", label: "배달통", items: ["mk_box_black_hard", "mk_box_mint_basket", "mk_box_tactical_bag", "mk_box_khaki_crate", "mk_box_orange_soft", "mk_box_silver_alu"] },
      { key: "jacket", label: "재킷", items: ["mk_jacket_black_leather", "mk_jacket_gray_hoodie", "mk_jacket_orange_team", "mk_jacket_navy_wind", "mk_jacket_olive_field", "mk_jacket_beige_puffer"] },
      { key: "helmet", label: "헬멧", items: ["mk_helmet_black_openface", "mk_helmet_matte_half", "mk_helmet_white_retro", "mk_helmet_olive_adv", "mk_helmet_amber_full", "mk_helmet_carbon_neon"] },
      { key: "base", label: "캐릭터", items: ["mk_base_m01"] },
    ],
    /* 바이크별 배달통 부착 높이(1024 좌표 px) — 리어 랙 높이 차이(맥시·어드벤처 −69 · 앰버 −10 · 화이트 +1) */
    boxOffsetByBikeDy: { mk_bike_pulse_white: 1, mk_bike_maxi_obsidian: -69, mk_bike_trail_olive: 0, mk_bike_adv_sand: -69, mk_bike_retro_mint: 0, mk_bike_cafe_amber: -10 },
    /* 바이크 접지 중심(1024 좌표) — 지도 핀 점 = 이 점을 92px 마커 앵커(46, 83.375)에 맞춘다 */
    bikeGround: {
      mk_bike_pulse_white: { x: 530, y: 887 },
      mk_bike_retro_mint: { x: 530, y: 887 },
      mk_bike_cafe_amber: { x: 529, y: 878 },
      mk_bike_trail_olive: { x: 529, y: 889 },
      mk_bike_adv_sand: { x: 523, y: 872 },
      mk_bike_maxi_obsidian: { x: 526, y: 872 },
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
  if (MOD_EXTRA_FLAGS.season1) modExtraApply(window.MODULAR_V1, S1_EXTRA);
  if (MOD_EXTRA_FLAGS.wave1a) modExtraApply(window.MODULAR_V1, WAVE1A_EXTRA);
  window.MODULAR_V1.modularFlags = MOD_EXTRA_FLAGS;
  window.MODULAR_V1.wave1aPending = WAVE1A_IDS.filter(function (id) { return !window.MODULAR_V1.items[id]; });
})();
