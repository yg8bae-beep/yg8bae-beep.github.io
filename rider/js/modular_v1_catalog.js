/* ═══════════════════════════════════════════════════════════════════════════════
 * v4.3.90 — 모듈형 자유조합 아바타 카탈로그 (정식 6×6×6×6 = 1,296조합 · 사이드뷰)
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
  function it(id, slot, bbox) {
    return { slot: slot, layer: SIDE + slot + "/" + id + ".webp", layer256: SIDE256 + slot + "/" + id + ".webp", thumb: THUMB + id + ".webp", bbox: bbox };
  }
  window.MODULAR_V1 = {
    schema: "maximum-rider.modular.v1",
    version: "4.3.90",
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
})();
