/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.114 — 맥시미샵 UX 개편 드롭인 JS (짝: shop_ux_v43114.css)
 *
 *  위치(통합 시): work/pages-repo/rider/js/shop_ux_v43114.js  (index.html <script> 1줄, 맨 끝)
 *  원본 rider/ 파일 수정 0 — DOM 후처리(MutationObserver) + 캡처 클릭만 사용.
 *
 *  ① 도색 컬러 상시 띠(#bp-pick)는 CSS 로 숨김 → 바이크 카드를 탭하면 '색상 선택 시트'가 열린다
 *  ② 상단 무대: 큰 프리뷰(hero 200px) — CSS 담당. 이 스크립트는 무대의 바이크 레이어에만
 *     카울 알파 마스크(assets/modular/v2/cowl_masks/<id>.png) 기반 도색 캔버스를 끼워 넣는다.
 *  ③ 도색 방식 = 전역 CSS filter/tint 금지. 마스크 알파 가중합(명암·하이라이트 보존)만 사용.
 *  ④ 색상 선택 시트: 순정 색상(무료 · 출고 색만) / 사제·커스텀 도색(RPM 잠금 해제) 2구역
 *     + 부위 선택 칩(전체 카울 | 부위별 → 프론트 카울·사이드 카울·프론트 휀더)
 *  ⑤ paintByPart 구조(바이크/헬멧/배달통 각각 독립) — 지금은 bike 만 사용, 나머지 자리만 확보
 *  ⑥ ^ 올리기/내리기 토글: 스크롤 접힘(data-fs-sc=1) 상태에서도 반드시 화면이 바뀌도록
 *     스크롤 Top=0 리셋(경제 모듈의 fsXL 토글 클릭 뒤 후처리)
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__MXM114__ && window.__MXM114__.version) return;

  var VERSION = "4.3.114";
  var LS = "rider_paint114_v1";
  var FACTORY = {"schema": "maximum-rider.factory-colors.v1", "version": "4.3.114", "internalOnly": true, "note": "내부 조사 근거(제조사/실차명)는 docs/FACTORY_COLORS_RESEARCH.md 에만 둔다. 앱 코드·UI 는 무브랜드 아키타입 id/색 이름만 사용한다.", "archetypes": {"city125": {"label": "도심 125 스쿠터", "basis": "국내 판매 125cc 도심 스쿠터 2025년형 공식 컬러 4종", "colors": [{"id": "fac_pearl_white", "name": "펄 화이트", "hex": "#F1F2F5"}, {"id": "fac_pearl_black", "name": "펄 블랙", "hex": "#16171B"}, {"id": "fac_mat_black", "name": "맷 블랙", "hex": "#2C2E33"}, {"id": "fac_pearl_gray", "name": "펄 그레이", "hex": "#8E959F"}]}, "sport_mid": {"label": "미들급 풀페어링 스포츠", "basis": "국내·글로벌 미들급 풀페어링 스포츠 2025 공식 컬러 계열", "colors": [{"id": "fac_crimson_red", "name": "크림슨 레드", "hex": "#C21F28"}, {"id": "fac_mat_black", "name": "매트 블랙", "hex": "#1C1D21"}, {"id": "fac_pearl_white", "name": "펄 화이트", "hex": "#ECEDEF"}, {"id": "fac_cobalt_blue", "name": "코발트 블루", "hex": "#1E4A9A"}]}, "maxi": {"label": "맥시 스쿠터 · 투어러", "basis": "350~400cc 맥시 스쿠터 2024~2025 공식 컬러(화이트·그레이·블랙·레드·그린·블루)", "colors": [{"id": "fac_cool_white", "name": "쿨 화이트", "hex": "#EDEEE9"}, {"id": "fac_falcon_gray", "name": "팔콘 그레이", "hex": "#8A8E93"}, {"id": "fac_night_black", "name": "나이트 블랙", "hex": "#111214"}, {"id": "fac_carnelian_red", "name": "카넬리안 레드", "hex": "#8E1B24"}, {"id": "fac_shadow_green", "name": "섀도 그린", "hex": "#23402F"}, {"id": "fac_reflect_blue", "name": "리플렉티브 블루", "hex": "#1B3F86"}]}, "adv350": {"label": "쿼터급 어드벤처 스쿠터", "basis": "국내 2025년형 쿼터급 어드벤처 스쿠터 공식 3컬러(블랙·블루·레드)", "colors": [{"id": "fac_gunpowder_black", "name": "매트 블랙", "hex": "#2A2B2E"}, {"id": "fac_agile_blue", "name": "매트 블루", "hex": "#1E4D8C"}, {"id": "fac_moscato_red", "name": "레드", "hex": "#8E1F2F"}]}, "trail125": {"label": "어드벤처 언더본 · 상용", "basis": "국내·일본 2024~2025 언더본 트레일 3컬러(샌드베이지·스모키그레이·글로잉레드)", "colors": [{"id": "fac_sugar_beige", "name": "샌드 베이지", "hex": "#D8C9AC"}, {"id": "fac_smoky_gray", "name": "스모키 그레이", "hex": "#6B6F73"}, {"id": "fac_glowing_red", "name": "글로잉 레드", "hex": "#C62A2E"}]}, "classic125": {"label": "클래식 언더본 · 커브", "basis": "국내 2024년형 클래식 언더본 4컬러(화이트·펄그레이·펄그린·블랙)", "colors": [{"id": "fac_horizon_white", "name": "화이트", "hex": "#EFEEE6"}, {"id": "fac_cadet_gray", "name": "펄 그레이", "hex": "#B6B9BD"}, {"id": "fac_organic_green", "name": "펄 그린", "hex": "#226B4E"}, {"id": "fac_asteroid_black", "name": "블랙", "hex": "#1B1C1F"}]}, "classic_scooter": {"label": "레트로 클래식 스쿠터", "basis": "클래식 스쿠터 통용 파스텔 출고 팔레트(크림·화이트·민트·플럼)", "colors": [{"id": "fac_cream", "name": "크림", "hex": "#EFE6D2"}, {"id": "fac_pearl_white", "name": "펄 화이트", "hex": "#F1F2F5"}, {"id": "fac_retro_mint", "name": "레트로 민트", "hex": "#BFE3D4"}, {"id": "fac_plum", "name": "플럼", "hex": "#6E3B63"}]}, "cruiser": {"label": "클래식 크루저 · 카페 · 바버", "basis": "클래식/크루저 계열 통용 출고 팔레트(건메탈·크림·블랙·딥그린·와인)", "colors": [{"id": "fac_gunmetal", "name": "건메탈", "hex": "#4A4E55"}, {"id": "fac_cream", "name": "크림", "hex": "#E8DFC8"}, {"id": "fac_black", "name": "블랙", "hex": "#17181B"}, {"id": "fac_deep_green", "name": "딥 그린", "hex": "#22402F"}, {"id": "fac_wine", "name": "와인", "hex": "#5E1F2B"}]}, "scrambler": {"label": "스크램블러 · 슈퍼모토", "basis": "스크램블러/슈퍼모토 통용 출고 팔레트(브론즈·블랙·오렌지·올리브)", "colors": [{"id": "fac_bronze", "name": "브론즈", "hex": "#8A5A2B"}, {"id": "fac_mat_black", "name": "매트 블랙", "hex": "#1E1F22"}, {"id": "fac_orange", "name": "오렌지", "hex": "#D2601A"}, {"id": "fac_olive", "name": "올리브", "hex": "#5A5F33"}]}, "ev_scooter": {"label": "전동 스쿠터 · 미니", "basis": "전동 스쿠터 통용 출고 팔레트(화이트·라임·틸·그레이)", "colors": [{"id": "fac_white", "name": "화이트", "hex": "#F0F0EC"}, {"id": "fac_lime", "name": "라임", "hex": "#C6E23C"}, {"id": "fac_teal", "name": "틸", "hex": "#1F6F73"}, {"id": "fac_gray", "name": "그레이", "hex": "#8A8E93"}]}, "ev_swap": {"label": "전기 스왑형 · 전동 카고", "basis": "전기 스왑 스쿠터 통용 출고 팔레트(화이트·틸·그레이·블랙)", "colors": [{"id": "fac_white", "name": "화이트", "hex": "#F0F0EC"}, {"id": "fac_teal", "name": "틸", "hex": "#1F6F73"}, {"id": "fac_gray", "name": "그레이", "hex": "#7C8087"}, {"id": "fac_black", "name": "블랙", "hex": "#1D1E21"}]}, "trike": {"label": "삼륜 스쿠터", "basis": "삼륜 스쿠터 통용 출고 팔레트(실버·네이비·블랙)", "colors": [{"id": "fac_silver", "name": "실버", "hex": "#C3C7CC"}, {"id": "fac_navy", "name": "네이비", "hex": "#22355E"}, {"id": "fac_black", "name": "블랙", "hex": "#17181B"}]}, "ebike": {"label": "E-바이크 · 전동 자전거", "basis": "배달·출퇴근 E-바이크 통용 출고 팔레트(블랙·화이트·그레이)", "colors": [{"id": "fac_black", "name": "블랙", "hex": "#1A1B1E"}, {"id": "fac_white", "name": "화이트", "hex": "#EFEFEA"}, {"id": "fac_gray", "name": "그레이", "hex": "#8B9096"}]}, "cycle": {"label": "자전거", "basis": "도심 자전거 통용 출고 팔레트(블랙·화이트·그레이)", "colors": [{"id": "fac_black", "name": "블랙", "hex": "#1A1B1E"}, {"id": "fac_white", "name": "화이트", "hex": "#EFEFEA"}, {"id": "fac_gray", "name": "그레이", "hex": "#8B9096"}]}, "car": {"label": "사륜 경차 · 세단 · SUV", "basis": "국내 시판 경차·준중형 세단·소형 SUV 대표 출고 컬러", "colors": [{"id": "fac_pearl_white", "name": "펄 화이트", "hex": "#ECEDEF"}, {"id": "fac_silver", "name": "실버", "hex": "#C3C7CC"}, {"id": "fac_charcoal", "name": "차콜 그레이", "hex": "#3A3D42"}, {"id": "fac_mint", "name": "민트", "hex": "#BFE3D4"}]}}, "bikes": {"mk_bike_pulse_white": {"archetype": "city125", "factory": ["fac_pearl_white", "fac_pearl_black", "fac_mat_black", "fac_pearl_gray"]}, "mk_bike_metro_pearl": {"archetype": "city125", "factory": ["fac_pearl_white", "fac_pearl_black", "fac_mat_black", "fac_pearl_gray"]}, "mk_bike_step_blue": {"archetype": "city125", "factory": ["fac_pearl_white", "fac_pearl_black", "fac_mat_black", "fac_pearl_gray"]}, "mk_bike_retro_mint": {"archetype": "classic_scooter", "factory": ["fac_cream", "fac_pearl_white", "fac_retro_mint", "fac_plum"]}, "mk_bike_plum_classic_scooter": {"archetype": "classic_scooter", "factory": ["fac_cream", "fac_pearl_white", "fac_retro_mint", "fac_plum"]}, "mk_bike_cafe_amber": {"archetype": "scrambler", "factory": ["fac_bronze", "fac_mat_black", "fac_orange", "fac_olive"]}, "mk_bike_sport_crimson": {"archetype": "sport_mid", "factory": ["fac_crimson_red", "fac_mat_black", "fac_pearl_white", "fac_cobalt_blue"]}, "mk_bike_maxi_obsidian": {"archetype": "maxi", "factory": ["fac_cool_white", "fac_falcon_gray", "fac_night_black", "fac_carnelian_red", "fac_shadow_green", "fac_reflect_blue"]}, "mk_bike_s1_obsidian_gold": {"archetype": "maxi", "factory": ["fac_cool_white", "fac_falcon_gray", "fac_night_black", "fac_carnelian_red", "fac_shadow_green", "fac_reflect_blue"]}, "mk_bike_tourer_cobalt": {"archetype": "adv350", "factory": ["fac_gunpowder_black", "fac_agile_blue", "fac_moscato_red"]}, "mk_bike_adv_sand": {"archetype": "adv350", "factory": ["fac_gunpowder_black", "fac_agile_blue", "fac_moscato_red"]}, "mk_bike_trail_olive": {"archetype": "trail125", "factory": ["fac_sugar_beige", "fac_smoky_gray", "fac_glowing_red"]}, "mk_bike_cargo_yellow": {"archetype": "trail125", "factory": ["fac_sugar_beige", "fac_smoky_gray", "fac_glowing_red"]}, "mk_bike_cub_cream": {"archetype": "classic125", "factory": ["fac_horizon_white", "fac_cadet_gray", "fac_organic_green", "fac_asteroid_black"]}, "mk_bike_underbone_mint": {"archetype": "classic125", "factory": ["fac_horizon_white", "fac_cadet_gray", "fac_organic_green", "fac_asteroid_black"]}, "mk_bike_cruiser_matte": {"archetype": "cruiser", "factory": ["fac_gunmetal", "fac_cream", "fac_black", "fac_deep_green", "fac_wine"]}, "mk_bike_bobber_cream": {"archetype": "cruiser", "factory": ["fac_gunmetal", "fac_cream", "fac_black", "fac_deep_green", "fac_wine"]}, "mk_bike_wine_cafe_racer": {"archetype": "cruiser", "factory": ["fac_gunmetal", "fac_cream", "fac_black", "fac_deep_green", "fac_wine"]}, "mk_bike_scrambler_bronze": {"archetype": "scrambler", "factory": ["fac_bronze", "fac_mat_black", "fac_orange", "fac_olive"]}, "mk_bike_supermoto_orange": {"archetype": "scrambler", "factory": ["fac_bronze", "fac_mat_black", "fac_orange", "fac_olive"]}, "mk_bike_electric_lime": {"archetype": "ev_scooter", "factory": ["fac_white", "fac_lime", "fac_teal", "fac_gray"]}, "mk_bike_throttle_ev_mini": {"archetype": "ev_scooter", "factory": ["fac_white", "fac_lime", "fac_teal", "fac_gray"]}, "mk_bike_eco_swap_white": {"archetype": "ev_swap", "factory": ["fac_white", "fac_teal", "fac_gray", "fac_black"]}, "mk_bike_longtail_ev_teal": {"archetype": "ev_swap", "factory": ["fac_white", "fac_teal", "fac_gray", "fac_black"]}, "mk_bike_trike_silver": {"archetype": "trike", "factory": ["fac_silver", "fac_navy", "fac_black"]}, "mk_bike_pas_fat_ebike": {"archetype": "ebike", "factory": ["fac_black", "fac_white", "fac_gray"]}, "mk_bike_fold_minivelo_ebike": {"archetype": "ebike", "factory": ["fac_black", "fac_white", "fac_gray"]}, "mk_bike_stepthru_city_ebike": {"archetype": "ebike", "factory": ["fac_black", "fac_white", "fac_gray"]}, "mk_bike_fullsup_moped_ebike": {"archetype": "ebike", "factory": ["fac_black", "fac_white", "fac_gray"]}, "mk_bike_trekking_mtb_ebike": {"archetype": "ebike", "factory": ["fac_black", "fac_white", "fac_gray"]}, "mk_bike_cargo_longtail_ebike": {"archetype": "ebike", "factory": ["fac_black", "fac_white", "fac_gray"]}, "mk_bike_micro_fold_ebike": {"archetype": "ebike", "factory": ["fac_black", "fac_white", "fac_gray"]}, "mk_bike_city_hybrid_cycle": {"archetype": "cycle", "factory": ["fac_black", "fac_white", "fac_gray"]}, "mk_bike_car_kei_mint": {"archetype": "car", "factory": ["fac_pearl_white", "fac_silver", "fac_charcoal", "fac_mint"]}, "mk_bike_car_sedan_pearl": {"archetype": "car", "factory": ["fac_pearl_white", "fac_silver", "fac_charcoal", "fac_mint"]}, "mk_bike_car_suv_charcoal": {"archetype": "car", "factory": ["fac_pearl_white", "fac_silver", "fac_charcoal", "fac_mint"]}}, "custom": [{"id": "bp_pearl_white", "name": "펄 화이트", "hex": "#F2F3F5", "rpm": 120}, {"id": "bp_matte_black", "name": "매트 블랙", "hex": "#2B2E34", "rpm": 120}, {"id": "bp_titan_gray", "name": "티탄 그레이", "hex": "#737B86", "rpm": 150}, {"id": "bp_racing_red", "name": "레이싱 레드", "hex": "#D4212C", "rpm": 180}, {"id": "bp_cobalt_blue", "name": "코발트 블루", "hex": "#1F57D6", "rpm": 180}, {"id": "bp_emerald_mint", "name": "에메랄드 민트", "hex": "#17A97B", "rpm": 220}, {"id": "bp_gold_edition", "name": "골드 에디션", "hex": "#E2A93A", "rpm": 320}, {"id": "bp_aurora", "name": "오로라 스페셜", "hex": "#8E5BE8", "rpm": 480}]};

  var SIDE256 = "assets/modular/v1/side256/bike/";
  var SIDE1024 = "assets/modular/v1/side/bike/";
  var MASK_DIR = "assets/modular/v2/cowl_masks/";
  var THUMB_ITEM = "assets/modular/v1/thumbs_item/";

  var BP_STOPS = [0, .18, .40, .66, .86, 1], BP_MULT = [0, .05, .35, .85, 1, 1];

  /* ───────────────────────── 색 표 (FACTORY_COLORS_MAP) ───────────────────────── */
  var COLOR = {};          /* id -> {id,name,hex} */
  (function buildColorIndex() {
    if (!FACTORY) return;
    Object.keys(FACTORY.archetypes || {}).forEach(function (k) {
      (FACTORY.archetypes[k].colors || []).forEach(function (c) {
        if (!COLOR[c.id]) COLOR[c.id] = { id: c.id, name: c.name, hex: c.hex, kind: "factory" };
      });
    });
    (FACTORY.custom || []).forEach(function (c) {
      COLOR[c.id] = { id: c.id, name: c.name, hex: c.hex, rpm: c.rpm, kind: "custom" };
    });
  })();

  function archetypeOf(bikeId) { try { return FACTORY.bikes[bikeId].archetype; } catch (e) { return ""; } }
  function factoryColorsOf(bikeId) {
    try { return (FACTORY.archetypes[archetypeOf(bikeId)].colors || []).slice(); } catch (e) { return []; }
  }
  function hexOf(id) {
    if (!id || id === "bp_stock") return "";
    if (COLOR[id]) return COLOR[id].hex;
    if (/^bp_c_[0-9a-f]{6}$/i.test(id)) return "#" + id.slice(5).toUpperCase();
    return "";
  }
  function labelOf(id) {
    if (!id || id === "bp_stock") return "순정";
    if (COLOR[id]) return COLOR[id].name;
    if (/^bp_c_[0-9a-f]{6}$/i.test(id)) return "커스텀 #" + id.slice(5).toUpperCase();
    return String(id);
  }
  function isFactoryColor(bikeId, id) { return factoryColorsOf(bikeId).some(function (c) { return c.id === id; }); }
  function customListFor(bikeId) {
    var own = factoryColorsOf(bikeId).map(function (c) { return c.id; });
    return (FACTORY.custom || []).filter(function (c) { return own.indexOf(c.id) < 0; });
  }
  function rpmOf(id) { try { return +COLOR[id].rpm || 0; } catch (e) { return 0; } }

  /* ───────────────────────── 상태 (paintByPart) ───────────────────────── */
  function defState() {
    return { v: 1, owned: {}, paintByPart: {
      bike: { base: "bp_stock", area: "all", zones: { front: "", side: "", fender: "" } },
      helmet: null, box: null } };
  }
  var S = (function () {
    try {
      var o = JSON.parse(localStorage.getItem(LS) || "null");
      if (o && o.v === 1 && o.paintByPart && o.paintByPart.bike) {
        o.owned = o.owned || {};
        o.paintByPart.bike = o.paintByPart.bike || {};
        o.paintByPart.bike.base = o.paintByPart.bike.base || "bp_stock";
        o.paintByPart.bike.area = o.paintByPart.bike.area || "all";
        o.paintByPart.bike.zones = o.paintByPart.bike.zones || { front: "", side: "", fender: "" };
        return o;
      }
    } catch (e) {}
    return defState();
  })();
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }
  function bikePaint() { return S.paintByPart.bike; }

  /* ───────────────────────── 도색 수학 (BP 17단 LUT · 마스크 알파 가중합) ───────────────────────── */
  function lutOfHex(hex) {
    var m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || "").trim());
    if (!m) return null;
    var c = [0, 2, 4].map(function (i) { return parseInt(m[1].slice(i, i + 2), 16) / 255; });
    function mk(ci) {
      var out = [];
      for (var i = 0; i < 17; i += 1) {
        var t = i / 16, mm = BP_MULT[BP_MULT.length - 1];
        for (var k = 0; k < BP_STOPS.length - 1; k += 1) {
          if (t <= BP_STOPS[k + 1]) { var f = (t - BP_STOPS[k]) / (BP_STOPS[k + 1] - BP_STOPS[k]); mm = BP_MULT[k] + f * (BP_MULT[k + 1] - BP_MULT[k]); break; }
        }
        var v = mm * c[ci];
        if (t > .86) v += ((t - .86) / .14) * .55 * (1 - c[ci]);
        out.push(Math.max(0, Math.min(1, v)));
      }
      return out;
    }
    return { r: mk(0), g: mk(1), b: mk(2) };
  }
  function lutSample(tbl, t) {
    var n = 16, pos = Math.max(0, Math.min(n - 1e-6, t * n)), i = Math.floor(pos), f = pos - i;
    return [tbl.r[i] + (tbl.r[i + 1] - tbl.r[i]) * f, tbl.g[i] + (tbl.g[i + 1] - tbl.g[i]) * f, tbl.b[i] + (tbl.b[i + 1] - tbl.b[i]) * f];
  }

  var imgCache = {}, urlCache = {}, urlPending = {};

  function loadImg(url) {
    if (imgCache[url]) return imgCache[url];
    imgCache[url] = new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error("load " + url)); };
      im.src = url;
    });
    return imgCache[url];
  }
  function maskURL(bikeId) { return MASK_DIR + bikeId + ".png"; }
  function masked(bikeId) { return false; }   /* placeholder — Promise 기반으로 대체 */

  function hasActivePaint(spec) {
    if (!spec) return false;
    if (spec.base && spec.base !== "bp_stock") return true;
    var z = spec.zones || {};
    return !!(z.front || z.side || z.fender);
  }
  function specOf(bikeId) {
    var b = bikePaint();
    return { base: b.base || "bp_stock", zones: { front: b.zones.front || "", side: b.zones.side || "", fender: b.zones.fender || "" } };
  }
  function specKey(spec) { return [spec.base || "", (spec.zones || {}).front || "", (spec.zones || {}).side || "", (spec.zones || {}).fender || ""].join("~"); }

  /* 마스크 알파 + 라이트닝 보존 듀오톤 합성. 반환: Promise<blobURL|null> */
  function composePainted(bikeId, spec, size) {
    size = size || 256;
    var key = bikeId + "|" + specKey(spec) + "|" + size;
    if (urlCache[key]) return Promise.resolve(urlCache[key]);
    if (urlPending[key]) return urlPending[key];
    urlPending[key] = (function () {
      return Promise.all([loadImg(SIDE256 + bikeId + ".webp"), loadImg(maskURL(bikeId)).catch(function () { return null; })]).then(function (arr) {
        var base = arr[0], mask = arr[1];
        if (!mask) { delete urlPending[key]; return null; }
        return new Promise(function (resolve) {
          try {
            var cv = document.createElement("canvas"); cv.width = size; cv.height = size;
            var cx = cv.getContext("2d", { willReadFrequently: true });
            cx.drawImage(base, 0, 0, size, size);
            var mc = document.createElement("canvas"); mc.width = size; mc.height = size;
            var mx = mc.getContext("2d", { willReadFrequently: true });
            mx.drawImage(mask, 0, 0, size, size);
            var md = mx.getImageData(0, 0, size, size).data;
            var idata = cx.getImageData(0, 0, size, size); var d = idata.data;

            /* 마스크 bbox → 부위 구역(휴리스틱 자리: 부위별 마스크 자산이 오면 그 마스크로 대체) */
            var x0 = size, x1 = 0, y0 = size, y1 = 0;
            for (var yy = 0; yy < size; yy += 1) for (var xx = 0; xx < size; xx += 1) {
              if (md[(yy * size + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
            }
            var bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0);

            var tblBase = (spec.base && spec.base !== "bp_stock") ? lutOfHex(hexOf(spec.base)) : null;
            var zs = spec.zones || {};
            var tblZ = { front: zs.front ? lutOfHex(hexOf(zs.front)) : null, side: zs.side ? lutOfHex(hexOf(zs.side)) : null, fender: zs.fender ? lutOfHex(hexOf(zs.fender)) : null };

            for (var y = 0; y < size; y += 1) {
              for (var x = 0; x < size; x += 1) {
                var i = (y * size + x) * 4;
                var a = md[i + 3] / 255;
                if (a <= 0.003 || d[i + 3] === 0) continue;
                var fx = (x - x0) / bw, fy = (y - y0) / bh;
                var tbl = tblBase;
                if (tblZ.fender && fx > 0.55 && fy > 0.68) tbl = tblZ.fender;
                else if (tblZ.front && fx > 0.60) tbl = tblZ.front;
                else if (tblZ.side && fx > 0.28 && fx <= 0.60) tbl = tblZ.side;
                if (!tbl) continue;
                var r = d[i], g = d[i + 1], b = d[i + 2];
                var t = (0.213 * r + 0.715 * g + 0.072 * b) / 255;
                var p = lutSample(tbl, t);
                d[i] = Math.round(r + (p[0] * 255 - r) * a);
                d[i + 1] = Math.round(g + (p[1] * 255 - g) * a);
                d[i + 2] = Math.round(b + (p[2] * 255 - b) * a);
              }
            }
            cx.putImageData(idata, 0, 0);
            if (cv.toBlob) cv.toBlob(function (bl) {
              var u = bl ? URL.createObjectURL(bl) : cv.toDataURL("image/png");
              urlCache[key] = u; delete urlPending[key]; resolve(u);
            }, "image/png");
            else { var u2 = cv.toDataURL("image/png"); urlCache[key] = u2; delete urlPending[key]; resolve(u2); }
          } catch (e) { delete urlPending[key]; resolve(null); }
        });
      }, function () { delete urlPending[key]; return null; });
    })();
    return urlPending[key];
  }

  /* ───────────────────────── 무대/카드 후처리 ───────────────────────── */
  function bikeIdFromSrc(src) {
    var m = /(?:side256|side)\/bike\/(mk_bike_[a-z0-9_]+)\.webp/.exec(String(src || ""));
    return m ? m[1] : "";
  }
  function apply() {
    var root = document.getElementById("fs-root");
    if (!root) return;
    root.dataset.mx114 = "1";
    var main = root.dataset.fsCurMain || "", mslot = root.dataset.fsCurMslot || "";

    if (main === "mod" && mslot === "bike") {
      var heroImg = root.querySelector('#fs-mod-hero [data-mk-layer="bike"]');
      if (heroImg) paintHero(heroImg);
      markCards(root);
    }
    updateChip(root);
  }

  function paintHero(img) {
    var orig = img.getAttribute("data-mx-orig") || img.getAttribute("src") || "";
    if (!img.getAttribute("data-mx-orig")) { img.setAttribute("data-mx-orig", orig); }
    var bikeId = bikeIdFromSrc(orig);
    if (!bikeId) return;
    /* 전역 CSS 필터 도색 금지 — 인라인 filter 제거 */
    if (img.style.filter) { img.style.removeProperty("filter"); }
    if (img.getAttribute("data-mk-paint")) img.removeAttribute("data-mk-paint");

    var spec = specOf(bikeId);
    if (!hasActivePaint(spec)) {
      if (img.getAttribute("data-mx-painted") === "1") { img.src = orig; img.removeAttribute("data-mx-painted"); }
      return;
    }
    var want = bikeId + "|" + specKey(spec);
    if (img.getAttribute("data-mx-for") === want.trim() && img.getAttribute("data-mx-painted") === "1") return;
    img.setAttribute("data-mx-for", want);
    composePainted(bikeId, spec, 256).then(function (url) {
      if (!url) return;
      if (document.body.contains(img) && img.getAttribute("data-mx-for") === want) {
        img.src = url; img.setAttribute("data-mx-painted", "1"); img.style.removeProperty("filter");
      }
    });
  }

  function markCards(root) {
    var cards = root.querySelectorAll("#fs-grid .fs-card");
    var spec = specOf(""), active = hasActivePaint(spec);
    var hex = active ? (hexOf(bikePaint().base) || hexOf(bikePaint().zones.front) || "#ddd") : "";
    for (var i = 0; i < cards.length; i += 1) {
      var c = cards[i];
      if (c.hasAttribute("data-mx-orig-f")) { var im = c.querySelector(".fs-art img"); if (im && im.style.filter) im.style.removeProperty("filter"); }
      if (active && c.classList.contains("equipped")) { c.setAttribute("data-mx-painted", "1"); c.style.setProperty("--mx-paint", hex); }
      else { c.removeAttribute("data-mx-painted"); }
    }
  }

  function updateChip(root) {
    var chip = root.querySelector("#bp-hero-chip");
    if (!chip) return;
    var b = bikePaint();
    var active = hasActivePaint(specOf(""));
    var lbl;
    if (!active) lbl = "순정";
    else if (b.area !== "all" && (b.zones.front || b.zones.side || b.zones.fender)) lbl = "투톤 도색";
    else lbl = labelOf(b.base);
    var hx = hexOf(b.base) || hexOf(b.zones.front) || hexOf(b.zones.side) || hexOf(b.zones.fender) || "";
    chip.classList.toggle("on", active);
    chip.innerHTML = '<i aria-hidden="true"' + (hx ? ' style="--bp-sw:' + hx + '"' : "") + "></i>" + lbl;
    chip.setAttribute("aria-label", "도색 컬러 " + lbl);
  }

  /* ───────────────────────── 경제 동기화 (RPM 차감 · E.bikePaint) ───────────────────────── */
  function econPaintId(id) {
    if (!id || id === "bp_stock") return "bp_stock";
    if (COLOR[id] && COLOR[id].kind === "custom") return id;
    var hx = hexOf(id).replace("#", "").toLowerCase();
    return hx ? ("bp_c_" + hx) : "bp_stock";
  }
  function syncEconomyPaint() {
    try { window.ECON.bikePaint.set(econPaintId(bikePaint().base)); } catch (e) {}
  }
  function spendRpm(price, memo) {
    var st = null; try { st = window.ECON.getState(); } catch (e) {}
    if (!st || (+st.rpm || 0) < price) return { ok: false, msg: "RPM이 부족해요" };
    var keys = [];
    for (var i = 0; i < localStorage.length; i += 1) { var k = localStorage.key(i); if (k === "rider_econ_v1" || (k && k.indexOf("rider_econ_v1::") === 0)) keys.push(k); }
    keys.forEach(function (k) {
      try {
        var o = JSON.parse(localStorage.getItem(k));
        if (o && typeof o.rpm === "number") {
          o.rpm = Math.max(0, o.rpm - price);
          if (!Array.isArray(o.ledger)) o.ledger = [];
          o.ledger.unshift({ at: Date.now(), currency: "RPM", delta: -price, kind: "paint_unlock", memo: String(memo || "사제 도색 잠금 해제") });
          localStorage.setItem(k, JSON.stringify(o));
        }
      } catch (e) {}
    });
    try { window.ECON.reloadAccount(); } catch (e) {}
    try { window.ECON.renderShop(); } catch (e) {}
    return { ok: true };
  }

  /* ───────────────────────── 색상 선택 시트 ───────────────────────── */
  var sheetEl = null, sheetBike = "", confirmId = "";

  function lockIco() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>'; }

  function swHTML(c, opts) {
    var on = opts.on, stock = !!opts.stock, tag = "";
    if (stock) tag = '<span class="mxp-tag">무료</span>';
    else if (opts.factory) tag = '<span class="mxp-tag">무료</span>';
    else if (opts.owned) tag = '<span class="mxp-tag owned">보유</span>';
    else tag = '<span class="mxp-tag lock">' + lockIco() + opts.rpm + " RPM</span>";
    return '<button class="mxp-sw' + (on ? " on" : "") + '" type="button" data-mx-color="' + esc(c.id) + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' + esc(c.name) + '">' +
      '<span class="mxp-dot' + (stock ? " stock" : "") + '"' + (!stock ? ' style="--mx-c:' + (c.hex || "#bbb") + '"' : "") + "></span>" +
      '<span class="mxp-nm">' + esc(c.name) + "</span>" + tag + "</button>";
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }

  function zoneTarget() { var b = bikePaint(); return b.area === "all" ? "base" : (b.area || "front"); }
  function currentColorFor(target) {
    var b = bikePaint();
    return target === "base" ? b.base : (b.zones[target] || "");
  }
  function setColorFor(target, id) {
    var b = bikePaint();
    if (target === "base") b.base = id;
    else b.zones[target] = id;
    save();
  }

  function sheetHTML(bikeId) {
    var name = bikeName(bikeId);
    var fac = factoryColorsOf(bikeId);
    var cust = customListFor(bikeId);
    var stock = { id: "bp_stock", name: "순정 그대로", hex: "" };
    var tgt = zoneTarget();
    var cur = currentColorFor(tgt);
    var fHtml = swHTML(stock, { on: cur === "bp_stock", stock: true }) + fac.map(function (c) { return swHTML(c, { on: cur === c.id, factory: true }); }).join("");
    var cHtml = cust.map(function (c) { return swHTML(c, { on: cur === c.id, owned: !!S.owned[c.id], rpm: c.rpm }); }).join("");
    var z = bikePaint().zones;
    return '' +
      '<div class="mxp" id="mxp" data-bike="' + esc(bikeId) + '">' +
        '<div class="mxp-top">' +
          '<div class="mxp-prev"><img id="mxp-prev-img" src="' + esc(THUMB_ITEM + bikeId + ".webp") + '" alt=""></div>' +
          '<div class="mxp-head">' +
            '<div class="mxp-name" id="mxp-name">' + esc(name) + "</div>" +
            '<div class="mxp-cur"><i id="mxp-cur-dot" aria-hidden="true"></i><span>도색</span> <b id="mxp-cur-lbl">' + esc(curLabel(cur)) + "</b></div>" +
          "</div>" +
        "</div>" +
        '<div class="mxp-areas" role="tablist" aria-label="도색 부위">' +
          '<button class="mxp-chip' + (bikePaint().area === "all" ? " on" : "") + '" type="button" role="tab" aria-selected="' + (bikePaint().area === "all") + '" data-mxp-area="all">전체 카울</button>' +
          '<button class="mxp-chip' + (bikePaint().area !== "all" ? " on" : "") + '" type="button" role="tab" aria-selected="' + (bikePaint().area !== "all") + '" data-mxp-area="zones">부위별</button>' +
        "</div>" +
        '<div class="mxp-zones" id="mxp-zones"' + (bikePaint().area === "all" ? " hidden" : "") + ">" +
          "<small>부위를 고르고 색을 선택하세요 · 부위별 투톤 도색</small>" +
          '<button class="mxp-chip' + (bikePaint().area === "front" ? " on" : "") + '" type="button" data-mxp-zone="front">프론트 카울</button>' +
          '<button class="mxp-chip' + (bikePaint().area === "side" ? " on" : "") + '" type="button" data-mxp-zone="side">사이드 카울</button>' +
          '<button class="mxp-chip' + (bikePaint().area === "fender" ? " on" : "") + '" type="button" data-mxp-zone="fender">프론트 휀더</button>' +
        "</div>" +
        '<section class="mxp-sec" data-mxp-sec="factory">' +
          '<div class="mxp-sec-h"><h3>순정 색상</h3><span class="mxp-badge free">무료</span><small>이 모델 출고 색상만</small></div>' +
          '<div class="mxp-grid" id="mxp-factory">' + fHtml + "</div>" +
        "</section>" +
        '<section class="mxp-sec" data-mxp-sec="custom">' +
          '<div class="mxp-sec-h"><h3>사제 · 커스텀 도색</h3><span class="mxp-badge rpm">RPM</span><small>출고 색이 아닌 도색</small></div>' +
          '<div class="mxp-grid" id="mxp-custom">' + cHtml + "</div>" +
        "</section>" +
        '<div class="mxp-foot">' +
          '<div class="mxp-confirm" id="mxp-confirm" hidden></div>' +
          '<div class="mxp-footrow">' +
            '<button class="mxp-btn ghost" type="button" data-mxp-close id="mxp-close">닫기</button>' +
            '<button class="mxp-btn ghost" type="button" id="mxp-apply">적용</button>' +
            '<button class="mxp-btn gold" type="button" id="mxp-stage"></button>' +
          "</div>" +
        "</div>" +
      "</div>";
  }
  function curLabel(id) { return id ? labelOf(id) : "선택 안 함"; }
  function bikeName(id) {
    try {
      var cards = document.querySelectorAll("#fs-grid .fs-card");
      for (var i = 0; i < cards.length; i += 1) if (cards[i].dataset.fsCard === id) { var nm = cards[i].querySelector(".fs-nm"); if (nm) return nm.textContent.trim(); }
      var h = document.querySelector("#fs-hero-name"); if (h) return h.textContent.replace(/순정|코발트.*$/,"").trim();
    } catch (e) {}
    return "바이크";
  }

  function refreshSheet() {
    if (!sheetEl || !document.body.contains(sheetEl)) return;
    var bikeId = sheetBike;
    var fac = factoryColorsOf(bikeId), cust = customListFor(bikeId);
    var tgt = zoneTarget(), cur = currentColorFor(tgt);
    var stock = { id: "bp_stock", name: "순정 그대로", hex: "" };
    var fEl = sheetEl.querySelector("#mxp-factory"), cEl = sheetEl.querySelector("#mxp-custom");
    if (fEl) fEl.innerHTML = swHTML(stock, { on: cur === "bp_stock", stock: true }) + fac.map(function (c) { return swHTML(c, { on: cur === c.id, factory: true }); }).join("");
    if (cEl) cEl.innerHTML = cust.map(function (c) { return swHTML(c, { on: cur === c.id, owned: !!S.owned[c.id], rpm: c.rpm }); }).join("");
    var lbl = sheetEl.querySelector("#mxp-cur-lbl"); if (lbl) lbl.textContent = curLabel(cur);
    var dot = sheetEl.querySelector("#mxp-cur-dot"); if (dot) dot.style.setProperty("--mx-sw", hexOf(cur) || "#8E96A4");
    var zonesBox = sheetEl.querySelector("#mxp-zones"); if (zonesBox) zonesBox.hidden = bikePaint().area === "all";
    sheetEl.querySelectorAll("[data-mxp-area]").forEach(function (b) {
      var on = (b.dataset.mxpArea === "all") === (bikePaint().area === "all"); b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
    });
    sheetEl.querySelectorAll("[data-mxp-zone]").forEach(function (b) {
      b.classList.toggle("on", bikePaint().area === b.dataset.mxpZone);
    });
    /* 미리보기 이미지 */
    var pv = sheetEl.querySelector("#mxp-prev-img");
    if (pv) {
      var spec = specOf(bikeId);
      if (hasActivePaint(spec)) {
        composePainted(bikeId, spec, 256).then(function (url) { if (url && pv) pv.src = url; else if (pv) pv.src = THUMB_ITEM + bikeId + ".webp"; });
      } else pv.src = THUMB_ITEM + bikeId + ".webp";
    }
    /* 스테이지 버튼(구매/장착) */
    var stBtn = sheetEl.querySelector("#mxp-stage");
    if (stBtn) {
      var act = document.querySelector('#fs-actionbar [data-fs-act]');
      var k = act ? act.dataset.fsAct : "";
      if (k === "buy") { stBtn.hidden = false; stBtn.textContent = "구매 · " + (act.textContent || "").replace(/^\s+|\s+$/g, ""); }
      else if (k === "equip") { stBtn.hidden = false; stBtn.textContent = "장착"; }
      else { stBtn.hidden = true; }
    }
    /* 잠금 해제 확인 바 */
    var cf = sheetEl.querySelector("#mxp-confirm");
    if (cf) {
      if (confirmId && !S.owned[confirmId]) {
        var c = COLOR[confirmId];
        var st = null; try { st = window.ECON.getState(); } catch (e) {}
        cf.hidden = false;
        cf.innerHTML = '<span>' + esc(c.name) + " · " + rpmOf(confirmId) + " RPM 잠금 해제<br><small>보유 " + (st ? (+st.rpm || 0).toLocaleString("ko-KR") : "-") + " RPM</small></span>" +
          '<button class="no" type="button" data-mxp-cancel>취소</button>' +
          '<button class="ok" type="button" data-mxp-unlock="' + esc(confirmId) + '">해제 · 적용</button>';
      } else { cf.hidden = true; cf.innerHTML = ""; }
    }
  }

  function openPaintSheet(bikeId) {
    if (!bikeId) return;
    if (sheetEl && document.body.contains(sheetEl) && sheetBike === bikeId) return;
    sheetBike = bikeId; confirmId = "";
    var os = window.__rider && window.__rider.openSheet;
    if (typeof os !== "function") return;
    os({
      title: "색상 선택", desc: "", hideTopClose: false, topLabel: "닫기", sheetClass: "sheet-paint114 sheet-bike-paint",
      body: sheetHTML(bikeId),
      onMount: function (el) {
        sheetEl = el;
        el.id = "mxp-sheet-host";
        el.addEventListener("click", onSheetClick, true);
        refreshSheet();
      },
      onClose: function () { sheetEl = null; confirmId = ""; }
    });
  }

  function onSheetClick(e) {
    var t = e.target; if (!t || !t.closest) return;
    var sw = t.closest("[data-mx-color]");
    if (sw) {
      e.preventDefault(); e.stopPropagation();
      var id = sw.dataset.mxColor;
      var tgt = zoneTarget();
      var isFree = (id === "bp_stock") || isFactoryColor(sheetBike, id);
      if (!isFree && !S.owned[id]) { confirmId = id; refreshSheet(); return; }
      confirmId = "";
      setColorFor(tgt, id);
      apply(); refreshSheet();
      return;
    }
    var area = t.closest("[data-mxp-area]");
    if (area) {
      e.preventDefault(); e.stopPropagation();
      var a = area.dataset.mxpArea;
      if (a === "all") bikePaint().area = "all";
      else bikePaint().area = (bikePaint().area === "all") ? "front" : bikePaint().area;
      confirmId = ""; save(); apply(); refreshSheet(); return;
    }
    var zone = t.closest("[data-mxp-zone]");
    if (zone) {
      e.preventDefault(); e.stopPropagation();
      bikePaint().area = zone.dataset.mxpZone; confirmId = ""; save(); apply(); refreshSheet(); return;
    }
    var unlock = t.closest("[data-mxp-unlock]");
    if (unlock) {
      e.preventDefault(); e.stopPropagation();
      var uid = unlock.dataset.mxpUnlock, price = rpmOf(uid);
      var r = spendRpm(price, "사제 도색 잠금 해제 · " + labelOf(uid));
      if (!r.ok) { try { window.__rider.toast(r.msg || "RPM이 부족해요", "err"); } catch (e0) {} return; }
      S.owned[uid] = true; confirmId = "";
      setColorFor(zoneTarget(), uid);
      save(); apply(); refreshSheet();
      try { window.__rider.toast(labelOf(uid) + " 도색 해제 · 적용했어요", "ok"); } catch (e1) {}
      return;
    }
    if (t.closest("[data-mxp-cancel]")) { e.preventDefault(); e.stopPropagation(); confirmId = ""; refreshSheet(); return; }
    if (t.closest("#mxp-apply")) {
      e.preventDefault(); e.stopPropagation();
      save(); syncEconomyPaint(); apply();
      try { window.__rider.closeSheet(); } catch (e2) {}
      return;
    }
    if (t.closest("#mxp-close")) {
      e.preventDefault(); e.stopPropagation();
      save(); apply();
      try { window.__rider.closeSheet(); } catch (e3) {}
      return;
    }
    if (t.closest("#mxp-stage")) {
      e.preventDefault(); e.stopPropagation();
      save(); syncEconomyPaint(); apply();
      try { window.__rider.closeSheet(); } catch (e4) {}
      setTimeout(function () {
        var act = document.querySelector('#fs-actionbar [data-fs-act]');
        if (act) act.click();
      }, 120);
      return;
    }
  }

  /* ───────────────────────── 지도 아바타(184px) — 마스크 도색 합성 ─────────────────────────
   * modular_avatar.js drawMap 은 바이크 레이어 '전체 픽셀'에 듀오톤(LUT)을 씌운다 → 타이어·휠까지 물든다.
   * → 내부 LUT(BP.table)을 null 로 만들어 종전 전역 픽셀 도색을 끄고(원본 폴백),
   *    도색이 걸린 경우에만 이 스크립트가 drawMap 과 같은 좌표로 다시 합성해(바이크 레이어만 마스크 도색) img 를 바꾼다. */
  var MAP_SIZE = 184, MAP_ANCHOR = { x: 46, y: 83.375 };
  var mapCache = {}, mapPending = {};
  function mapKeyOf(ld) { return [ld.bike || "", ld.box || "", ld.jacket || "", ld.helmet || "", ld.base || "", ld.pants || "", ld.shoes || "", ld.gloves || "", ld.mount || "", ld.cupholder || "", ld.bluetooth || "", ld.carHead ? 1 : 0, specKey(specOf(ld.bike))].join("|"); }

  function composeMapPainted(loadout) {
    var MA = window.ModularAvatar; if (!MA || !MA.effLoadout) return Promise.resolve("");
    var ld = MA.effLoadout(loadout);
    var key = mapKeyOf(ld);
    if (mapCache[key]) return Promise.resolve(mapCache[key]);
    if (mapPending[key]) return mapPending[key];
    mapPending[key] = (function () {
      var k = MAP_SIZE / 1024, full = 1024 * k;
      var spec = specOf(ld.bike);
      var layers = ["shadow", "box", "bike", "mount", "cupholder", "base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"];
      var urls = {};
      urls.shadow = MA.shadowOf ? MA.shadowOf(true) : "";
      ["box", "bike", "mount", "cupholder", "base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"].forEach(function (s) {
        if (ld[s]) urls[s] = MA.layerOf ? MA.layerOf(ld[s], true) : "";
      });
      var jobs = layers.map(function (s) { return urls[s] ? loadImg(urls[s]).catch(function () { return null; }) : Promise.resolve(null); });
      jobs.push(composePainted(ld.bike, spec, 256).then(function (u) { return u ? loadImg(u).catch(function () { return null; }) : null; }));
      return Promise.all(jobs).then(function (arr) {
        try {
          var im = {}; layers.forEach(function (s, i) { im[s] = arr[i]; });
          var bikeIm = arr[layers.length] || im.bike;
          var g = MA.groundOf ? MA.groundOf(ld.bike) : { x: 512, y: 887 };
          var ox = MAP_ANCHOR.x * 2 - g.x * k, oy = MAP_ANCHOR.y * 2 - g.y * k;
          var cv = document.createElement("canvas"); cv.width = MAP_SIZE; cv.height = MAP_SIZE;
          var cx = cv.getContext("2d"); cx.imageSmoothingEnabled = true;
          function put(img, dx, dy) { if (img) cx.drawImage(img, ox + (dx || 0) * k, oy + (dy || 0) * k, full, full); }
          if (im.shadow) cx.drawImage(im.shadow, ox, oy, full, full);
          if (ld.carHead) { delete mapPending[key]; return ""; } /* 차량(사륜)은 마스크 없음 — 원본 경로 폴백 */
          var dy = MA.boxDy ? MA.boxDy(ld.bike) : 0;
          var mo = MA.mountOff ? MA.mountOff(ld.bike) : [0, 0];
          var go = MA.gripOff ? MA.gripOff(ld.bike) : [0, 0];
          put(im.box, 0, dy);
          put(bikeIm, 0, 0);
          put(im.mount, mo[0], mo[1]);
          put(im.cupholder, go[0], go[1]);
          ["base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"].forEach(function (s) { put(im[s], 0, 0); });
          return new Promise(function (res) {
            if (cv.toBlob) cv.toBlob(function (bl) {
              var u = bl ? URL.createObjectURL(bl) : cv.toDataURL("image/png");
              mapCache[key] = u; delete mapPending[key]; res(u);
            }, "image/png");
            else { var u2 = cv.toDataURL("image/png"); mapCache[key] = u2; delete mapPending[key]; res(u2); }
          });
        } catch (e) { delete mapPending[key]; return ""; }
      });
    })();
    return mapPending[key];
  }
  function ensureMapPainted(loadout) {
    return composeMapPainted(loadout).then(function (u) {
      try { if (u && window.__mxmAvatar && typeof window.__mxmAvatar.refresh === "function") window.__mxmAvatar.refresh(); } catch (e) {}
      return u || "";
    });
  }
  function hookMapAvatar() {
    var MA = window.ModularAvatar; if (!MA || MA.__mx114Hooked) return;
    try {
      var BP = window.__BIKE_PAINT__;
      if (BP && BP.table) BP.table = function () { return null; };   /* 종전 전역 픽셀 듀오톤 OFF */
    } catch (e0) {}
    try {
      var origUrl = MA.mapUrlFor, origEnsure = MA.ensureMap;
      MA.mapUrlFor = function (loadout) {
        try {
          if (loadout && hasActivePaint(specOf(loadout.bike)) && !loadout.carHead) {
            var k = mapKeyOf(loadout);
            if (mapCache[k]) return mapCache[k];
            ensureMapPainted(loadout);
            return "";
          }
        } catch (e) {}
        return origUrl.apply(MA, arguments);
      };
      MA.ensureMap = function (loadout) {
        try {
          if (loadout && hasActivePaint(specOf(loadout.bike)) && !loadout.carHead) return ensureMapPainted(loadout);
        } catch (e) {}
        return origEnsure.apply(MA, arguments);
      };
      MA.__mx114Hooked = true;
    } catch (e1) {}
  }

  /* ───────────────────────── 이벤트 훅 ───────────────────────── */
  var pendingCard = null;

  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    /* 상단 '닫기' 바 폴백 — 다른 캡처 리스너가 전파를 끊어도 1탭으로 닫히게 (정상 동작 시 bd 가 이미 사라져 무동작) */
    if (t.closest("#sheet-top-close")) {
      var bd = t.closest(".sheet-backdrop");
      setTimeout(function () {
        try { if (bd && document.body.contains(bd) && window.__rider && window.__rider.closeSheet) window.__rider.closeSheet(); } catch (eF) {}
      }, 70);
      return;
    }
    if (t.closest("#mxp")) return;
    if (t.closest("#fs-xtoggle")) {
      /* ^ 올리기/내리기: 경제 모듈이 fsXL 토글·renderShop 한 뒤 → 스크롤 Top 0 으로 리셋(sc=0) */
      setTimeout(function () {
        try {
          var g = document.getElementById("fs-grid"); if (g) g.scrollTop = 0;
          var fb = document.getElementById("fs-fscroll"); if (fb) fb.scrollLeft = fb.scrollLeft;
        } catch (e0) {}
      }, 30);
      return;
    }
    var card = t.closest("#econ-shop-host #fs-grid .fs-card");
    if (!card) return;
    var root = document.getElementById("fs-root");
    if (!root || root.dataset.fsCurMain !== "mod" || root.dataset.fsCurMslot !== "bike") return;
    if (root.dataset.fsCurMslot === "bike") {
      pendingCard = { id: card.dataset.fsCard, t: Date.now() };
      setTimeout(function () {
        if (pendingCard && Date.now() - pendingCard.t >= 55) { var pid = pendingCard.id; pendingCard = null; openPaintSheet(pid); }
      }, 70);
    }
  }, true);

  /* DOM 변경 감시 → apply() */
  var raf = 0;
  function schedule() {
    if (raf) return;
    raf = (window.requestAnimationFrame || setTimeout)(function () { raf = 0; try { apply(); } catch (e) {} });
  }
  /* 기존 v4.3.109 도색 사용자 이행: LS 없음 + E.equipped.bikePaint != 순정 → 그 색을 '보유' 처리해 그대로 유지 */
  var _migrated = false;
  function migrateLegacy() {
    if (_migrated) return;
    try {
      if (localStorage.getItem(LS)) { _migrated = true; return; }
      var cur = (window.ECON && window.ECON.bikePaint && window.ECON.bikePaint.current) ? window.ECON.bikePaint.current() : "bp_stock";
      if (!cur || cur === "bp_stock") { _migrated = true; return; }
      bikePaint().base = cur;
      if (/^bp_/.test(cur) && cur !== "bp_stock") S.owned[cur] = true;
      save(); _migrated = true;
    } catch (e) {}
  }

  /* v4.3.114 (#76679 깜빡임): 지도 맥시미 합성이 늦게 끝나 기본 스프라이트 → 합성본으로 '한 번 바뀌는' 현상 방지 — 부팅 직후 미리 합성해 캐시 적중 */
  function modularLoadoutNow() {
    try {
      var st = (window.ECON && typeof window.ECON.getState === "function") ? window.ECON.getState() : null;
      var eq = (st && st.equipped) || {};
      if (String(eq.avatarMode || "") !== "modular") return null;
      if (!window.ModularAvatar || !window.ModularAvatar.ready()) return null;
      return { base: eq.base || "mk_base_m01", bike: eq.bike || "mk_bike_pulse_white", box: eq.box || "mk_box_black_hard", jacket: eq.jacket || "mk_jacket_black_leather", helmet: eq.helmet || "mk_helmet_black_openface", gloves: eq.gloves || "mk_gloves_black_knit", pants: eq.pants || "mk_pants_cotton_cargo", shoes: eq.shoes || "mk_shoes_black_sneakers", mount: eq.mount || "mk_mount_silver_clamp", cupholder: eq.cupholder || "mk_cup_black_cage", bluetooth: eq.bluetooth || "", paint: (window.__BIKE_PAINT__ && window.__BIKE_PAINT__.current) ? window.__BIKE_PAINT__.current() : "bp_stock" };
    } catch (e) { return null; }
  }
  function prewarmMap() {
    try {
      var ld = modularLoadoutNow(); if (!ld) return false;
      if (hasActivePaint(specOf(ld.bike))) ensureMapPainted(ld);
      else {
        try { composePainted(ld.bike, specOf(ld.bike), 256); } catch (e0) {}
        try { if (window.ModularAvatar && window.ModularAvatar.ensureMap) window.ModularAvatar.ensureMap(ld); } catch (e1) {}
      }
      return true;
    } catch (e) { return false; }
  }
  function schedulePrewarm() {
    var tries = 0;
    var timer = setInterval(function () { tries += 1; if (prewarmMap() || tries >= 40) clearInterval(timer); }, 150);
  }

  function boot() {
    migrateLegacy();
    hookMapAvatar();
    schedulePrewarm();
    try {
      var mr = document.getElementById("modal-root") || document.body;
      new MutationObserver(schedule).observe(mr, { childList: true, subtree: true });
    } catch (e) {}
    try { apply(); } catch (e2) {}
    /* 파트너 시트(장착창) 히어로 등 전역 필터 잔존 제거 보조 */
    setInterval(function () { try { stripStrayFilters(); } catch (e3) {} }, 1200);
  }
  function stripStrayFilters() {
    var v = document.getElementById("v77-eq-hero"); if (v && v.style.filter) v.style.removeProperty("filter");
    var f = document.getElementById("fs-hero-img"); if (f && f.style.filter) f.style.removeProperty("filter");
    var cy = document.querySelectorAll(".cy-hero-fig"); for (var i = 0; i < cy.length; i += 1) if (cy[i].style.filter) cy[i].style.removeProperty("filter");
    var g = document.querySelectorAll('#fs-grid .fs-card .fs-art img[data-bp-slot="bike"]');
    for (var j = 0; j < g.length; j += 1) if (g[j].style.filter) g[j].style.removeProperty("filter");
    var m = document.querySelectorAll('#fs-mod-hero [data-mk-layer="bike"]');
    for (var k = 0; k < m.length; k += 1) { if (m[k].style.filter) m[k].style.removeProperty("filter"); }
  }

  window.__MXM114__ = {
    version: VERSION,
    state: function () { return S; },
    bikePaint: bikePaint,
    openPaintSheet: openPaintSheet,
    composePainted: composePainted,
    factoryFor: function (id) { return factoryColorsOf(id); },
    customFor: function (id) { return customListFor(id); },
    hasMask: function (id) { return loadImg(maskURL(id)).then(function () { return true; }, function () { return false; }); },
    apply: apply,
    spendRpm: spendRpm,
    COLOR: COLOR
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
