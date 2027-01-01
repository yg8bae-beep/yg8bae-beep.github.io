/* ═══════════════════════════════════════════════════════════════════════════════
 * v4.3.124 — 🏠 맥시미 멀티 개러지 v4.1 · 직접 칸 배치 + RPM 구매 + 3/4 SD 클레이 바이크
 *   (garage_v41.js · 4.3.124-garage-v4.1)
 *
 *   v4.0(고정 꾸미기 5슬롯 ON/OFF · 90° 옆면 바이크) → v4.1
 *   · 바이크 6종 = 3/4 아이소메트릭 SD 클레이 미니어처(364×252 공통 프레임 · 바퀴 접촉 그림자)
 *   · 고정 칸: 벽 W1~W3 / 바닥 주차 B1~B3 / 바닥 가구 F1~F4 / 중앙 M1(맥시미 전용 · composePNG)
 *       → [배치 편집] 1탭: 점선 칸 표시 → 1탭 선택 → 1탭 빈 칸 이동 (드래그 0) · 1칸 1아이템 자동 잠금
 *       → localStorage 자동 저장 (rider_gv41_state_v1) · [기본 배치] 초기화
 *   · 전 품목 RPM 구매: 스타터 무료 = 미국 드림 테마 + 공구함 / 나머지 테마 2종 + 소품 7종 구매
 *       → ECON.actions.econSpendRpm(price, 'garage_purchase', memo) 로 실제 RPM 차감 · 부족 시 안내
 *       → 구매 직후 편집 모드 · 새 아이템 선택 상태로 빈 칸 대기
 *   · 소셜 구경: 메이트 개러지도 같은 칸 렌더 · 👍 감각 칭찬(좋아요) 토글+카운트 · 📸 사진첩 공유
 *       → 좋아요는 로컬 상태(rider_gv41_state_v1 > charm:<key>) + window.__GV41_CHARM_API__.like() 목 API 훅 폴백
 *       → 사진첩 공유 = 무대 스냅샷 → 내 사진첩(rider_120_album_v1)에 추가 + __MXM120__.render()
 *   · 맥시미 = 앱의 실제 장착 맥시미 그대로 (ModularAvatar.composePNG · figurine 모드 별칭 유지)
 *   로컬 전용 — D1/서버 경제 테이블 무수정.
 *   v4.3.125 (garage_v41_sync.patch.js): 로그인 시 서버 동기화 — GET/PUT /api/garage/state · POST /api/garage/buy · POST /api/garage/like (Worker v1.0.37). 게스트·오프라인은 기존 로컬 그대로.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var VERSION = "4.3.124-garage-v4.1";
  if (window.__GARAGE_V41__) return;

  function $(s, r) { try { return (r || document).querySelector(s); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function fmt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function hashStr(s) { var h = 2166136261; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; } return h >>> 0; }
  function toast(msg, kind) { try { var R = window.__rider; if (R && typeof R.toast === "function") R.toast(String(msg), kind || ""); } catch (e) { } }

  var ASSET = "assets/garage_v4/";

  /* ── 테마 3종 (미국 드림=스타터 무료 / 나머지 RPM 구매) ────────────────────── */
  var THEMES = [
    { id: "us_dream", key: "th_us_dream", flag: "flag_us.svg", name: "미국 드림", full: "미국 드림 SD 개러지",
      bg: "bg_us_dream.webp", price: 0,
      desc: "골든아워 창 · 허니 우드 슬랫 월 · 앰버 광택 바닥 · SD 미니어처 코너 룸" },
    { id: "kr_villa", key: "th_kr_villa", flag: "flag_kr.svg", name: "한국 필로티", full: "한국 빌라 필로티 주차장",
      bg: "bg_kr_villa.webp", price: 800,
      desc: "민트 에폭시 라인 · LED 라이트 · 스틸 엘리베이터 · SD 미니어처 코너 룸" },
    { id: "kr_shop", key: "th_kr_shop", flag: "flag_kr.svg", name: "동네 정비소", full: "동네 정비소 개러지",
      bg: "bg_kr_shop.webp", price: 1200,
      desc: "반투명 철제 셔터 · 체커 타일 바닥 · 그린 작업등 · SD 미니어처 코너 룸" }
  ];

  /* ── 꾸미기·소품 8종 (kind: floor=바닥 F칸 / wall=벽 W칸 · ih = 표시 높이 cqw) ── */
  var ITEMS = [
    { id: "toolbox", name: "공구함", icon: "🧰", price: 0, kind: "floor", img: "furn_toolbox.webp", ih: 10.5 },
    { id: "arcade", name: "게임기", icon: "🕹️", price: 1800, kind: "floor", img: "furn_arcade.webp", ih: 15 },
    { id: "sofa", name: "소파", icon: "🛋️", price: 1200, kind: "floor", img: "furn_sofa.webp", ih: 10.4 },
    { id: "plant", name: "화분", icon: "🪴", price: 600, kind: "floor", img: "furn_plant.webp", ih: 13 },
    { id: "helmet", name: "헬멧 스탠드", icon: "🪖", price: 700, kind: "floor", img: "furn_helmet.webp", ih: 13.5 },
    { id: "tv", name: "벽걸이 TV", icon: "📺", price: 1500, kind: "wall", img: "furn_tv.webp", ih: 10.5 },
    { id: "neon", name: "네온 무드등", icon: "💡", price: 900, kind: "wall", img: "furn_neon.webp", ih: 11 },
    { id: "clock", name: "벽시계", icon: "🕰️", price: 500, kind: "wall", img: "furn_clock.webp", ih: 8.5 }
  ];
  var ITEM_DEF_SLOT = { toolbox: "F1", arcade: "F2", plant: "F3", sofa: "F4", tv: "W1", neon: "W2", clock: "W3" };

  /* ── 보유 주력 스쿠터 6종 (3/4 SD 클레이 WebP 364×252 공통 프레임) ──────────
   *   sh = 바퀴 접촉점 (상자 기준 비율: cx 중심x, w 바퀴 폭, b 접지 y 0=위 1=아래)
   *        · 앞바퀴 = 프레임 최하단(y≈0.99) · 뒤바퀴 = 3/4 원근으로 살짝 위(y≈0.84~0.87)
   */
  var BIKES = [
    { id: "mk_bike_pulse_white", name: "펄스 125 · 펄 화이트", img: "bike_mk_bike_pulse_white.webp",
      sh: [{ cx: 0.2885, w: 0.1429, b: 0.9921 }, { cx: 0.6168, w: 0.18, b: 0.8413 }] },
    { id: "mk_bike_retro_mint", name: "레트로 민트", img: "bike_mk_bike_retro_mint.webp",
      sh: [{ cx: 0.2610, w: 0.1429, b: 0.9921 }, { cx: 0.6964, w: 0.15, b: 0.8452 }] },
    { id: "mk_bike_cafe_amber", name: "카페 앰버", img: "bike_mk_bike_cafe_amber.webp",
      sh: [{ cx: 0.2802, w: 0.1484, b: 0.9921 }, { cx: 0.7129, w: 0.15, b: 0.8651 }] },
    { id: "mk_bike_trail_olive", name: "트레일 올리브", img: "bike_mk_bike_trail_olive.webp",
      sh: [{ cx: 0.2596, w: 0.1676, b: 0.9921 }, { cx: 0.6497, w: 0.18, b: 0.8373 }] },
    { id: "mk_bike_adv_sand", name: "어드벤처 샌드", img: "bike_mk_bike_adv_sand.webp",
      sh: [{ cx: 0.2665, w: 0.1538, b: 0.9921 }, { cx: 0.6291, w: 0.18, b: 0.8452 }] },
    { id: "mk_bike_maxi_obsidian", name: "맥시 옵시디언", img: "bike_mk_bike_maxi_obsidian.webp",
      sh: [{ cx: 0.2761, w: 0.1566, b: 0.9921 }, { cx: 0.6305, w: 0.18, b: 0.8651 }] }
  ];
  var BIKE_DEFAULT = ["mk_bike_pulse_white", "mk_bike_retro_mint", "mk_bike_maxi_obsidian"];

  /* ── 고정 칸(슬롯) 기하 — 단위 cqw (무대 가로 100cqw · 세로 80cqw = 5:4) ──
   *   W1~W3 = 벽(테마별: 창문·셔터·엘리베이터·조명 안 가림) / B1~B3 = 바닥 주차 / F1~F4 = 바닥 가구
   *   M1 = 중앙 맥시미 전용 (배치 불가 · 연출 전용)
   *   ★ 어떤 두 칸도 bounding box 가 겹치지 않는다 (E2E 실측 0px).
   */
  var COMMON_SLOTS = {
    B1: { x: 7.75, y: 43.15, w: 25.5, h: 17.65, kind: "bike" },
    B2: { x: 38.5, y: 40.08, w: 23.0, h: 15.92, kind: "bike" },
    B3: { x: 66.75, y: 43.15, w: 25.5, h: 17.65, kind: "bike" },
    F1: { x: 1.0, y: 61.8, w: 16.5, h: 17.2, kind: "floor" },
    F2: { x: 21.5, y: 61.8, w: 16.5, h: 17.2, kind: "floor" },
    F3: { x: 62.0, y: 61.8, w: 16.5, h: 17.2, kind: "floor" },
    F4: { x: 82.5, y: 61.8, w: 16.5, h: 17.2, kind: "floor" },
    M1: { x: 41.5, y: 57.8, w: 17.0, h: 21.0, kind: "maxime" }
  };
  var WALL_SLOTS = {
    us_dream: { W1: { x: 53.5, y: 15, w: 13, h: 23 }, W2: { x: 69.5, y: 15, w: 13, h: 23 }, W3: { x: 85.5, y: 15, w: 13, h: 23 } },
    kr_villa: { W1: { x: 12, y: 15, w: 12, h: 23 }, W2: { x: 27, y: 15, w: 12, h: 23 }, W3: { x: 56, y: 15, w: 12, h: 23 } },
    kr_shop: { W1: { x: 32, y: 20, w: 12, h: 19 }, W2: { x: 55, y: 20, w: 13, h: 19 }, W3: { x: 72, y: 16, w: 13, h: 24 } }
  };
  /* 벽면 금지 구역(cqw) — 슬롯이 절대 가리면 안 되는 것들 (E2E 교차 검증용으로 공개) */
  var EXCLUDE = {
    us_dream: [{ id: "창문", x: 3, y: 8, w: 38, h: 39 }],
    kr_villa: [{ id: "환풍구", x: 0, y: 18, w: 7, h: 18 }, { id: "엘리베이터", x: 79, y: 33, w: 21, h: 33 }, { id: "천장등", x: 0, y: 0, w: 100, h: 12 }],
    kr_shop: [{ id: "셔터", x: 0, y: 12, w: 31, h: 46 }, { id: "작업등", x: 41, y: 4, w: 17, h: 15 }]
  };
  var SLOT_ORDER = ["W1", "W2", "W3", "B1", "B2", "B3", "F1", "F2", "F3", "F4"];
  var SLOT_KIND_WORD = { wall: "벽", bike: "주차", floor: "바닥", maxime: "맥시미" };

  function slotsFor(theme) {
    var out = {};
    var w = WALL_SLOTS[theme] || WALL_SLOTS.us_dream;
    for (var i = 0; i < SLOT_ORDER.length; i++) {
      var sid = SLOT_ORDER[i];
      if (sid.charAt(0) === "W") { var ws = w[sid]; out[sid] = { x: ws.x, y: ws.y, w: ws.w, h: ws.h, kind: "wall" }; }
      else { var c = COMMON_SLOTS[sid]; out[sid] = { x: c.x, y: c.y, w: c.w, h: c.h, kind: c.kind }; }
    }
    var m = COMMON_SLOTS.M1; out.M1 = { x: m.x, y: m.y, w: m.w, h: m.h, kind: "maxime" };
    return out;
  }
  function slotKind(sid) { return String(sid).charAt(0) === "W" ? "wall" : String(sid).charAt(0) === "B" ? "bike" : String(sid).charAt(0) === "F" ? "floor" : "maxime"; }

  /* ── 실제 장착 맥시미 (앱 원본 아바타 · 생성 이미지 ✕) ────────────────────── */
  var MX_FIG_DIR = "assets/map_avatars/";
  var MX_FIG_DEF = "fig_01_m_pulse_white";
  var MX_KEYS = ["base", "bike", "box", "jacket", "helmet", "gloves", "pants", "shoes", "mount", "cupholder", "bluetooth"];
  var MX_DEF = { base: "mk_base_m01", bike: "mk_bike_pulse_white", box: "mk_box_black_hard", jacket: "mk_jacket_black_leather", helmet: "mk_helmet_black_openface", gloves: "mk_gloves_black_knit", pants: "mk_pants_cotton_cargo", shoes: "mk_shoes_black_sneakers", mount: "mk_mount_silver_clamp", cupholder: "mk_cup_black_cage", bluetooth: "" };
  var MX_LABEL = { jacket: "재킷", helmet: "헬멧", gloves: "장갑", pants: "바지", shoes: "신발", box: "배달통", bike: "바이크" };
  var MX_PX = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  var MX_COMPOSED_H = 360;
  var MX_SRC = {};
  var MX_PEND = {};

  function econSnapshot() {
    try { var E = window.ECON; if (E && typeof E.getState === "function") return E.getState() || null; } catch (e) { }
    return null;
  }
  function rpmNow() { try { var st = econSnapshot(); return Math.max(0, Math.round(Number(st && st.rpm) || 0)); } catch (e) { return 0; } }
  function nameOfItems(st) {
    var out = {};
    try { var arr = (st && st.items) || []; for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id) out[arr[i].id] = arr[i].name || ""; } catch (e) { }
    return out;
  }

  function avatarNow() {
    var st = econSnapshot();
    var eq = (st && st.equipped) || {};
    var ds = (document.documentElement && document.documentElement.dataset) || {};
    var mode = String(eq.avatarMode || ds.econAvatarMode || "") === "modular" ? "modular" : "figurine";
    if (mode === "figurine") {
      var fid = String(eq.figurine || ds.econFigurine || MX_FIG_DEF);
      if (!/^fig_[0-9a-z_]+$/.test(fid)) fid = MX_FIG_DEF;
      var fn = "";
      try { fn = String((st && st.equippedNames && st.equippedNames.figurine) || ""); } catch (e0) { }
      if (!fn) fn = nameOfItems(st)[fid] || "";
      fn = fn.split(" · ")[0];
      return { mode: "figurine", sig: "fig|" + fid, src: MX_FIG_DIR + fid + "_side.webp", fig: fid, loadout: null, parts: null,
        plate: fn ? "✦ " + fn : "", label: "맥시미 — 완성 피규어" + (fn ? " " + fn : "") };
    }
    var ld = {}, parts = [];
    for (var i = 0; i < MX_KEYS.length; i++) {
      var k = MX_KEYS[i], v = String(eq[k] || "");
      ld[k] = /^mk_/.test(v) ? v : (MX_DEF[k] || "");
    }
    var paint = "bp_stock";
    try { paint = (window.__BIKE_PAINT__ && typeof window.__BIKE_PAINT__.current === "function") ? (window.__BIKE_PAINT__.current() || "bp_stock") : (eq.bikePaint || "bp_stock"); } catch (e) { paint = "bp_stock"; }
    ld.paint = paint;
    var names = nameOfItems(st);
    for (var j = 0; j < MX_KEYS.length; j++) { var kk = MX_KEYS[j]; parts.push(ld[kk] || ""); }
    var sig = "mod|" + parts.join("|") + "|p:" + (ld.paint || "");
    var pl = [];
    var showKeys = ["bike", "jacket", "helmet", "gloves", "pants", "shoes"];
    for (var m = 0; m < showKeys.length; m++) {
      var sk = showKeys[m];
      if (ld[sk] && names[ld[sk]]) pl.push(MX_LABEL[sk] + " " + names[ld[sk]]);
    }
    return { mode: "modular", sig: sig, src: "", fig: "", loadout: ld, parts: ld,
      plate: "✦ " + (names[ld.bike] || "내 바이크"),
      label: "맥시미 — 실제 장착" + (pl.length ? ": " + pl.join(" · ") : "") };
  }

  function repaintChoice(bike) {
    try {
      var R = window.__SHOP_REPAINT115__;
      if (!R || typeof R.isTop5 !== "function" || !R.isTop5(bike)) return null;
      var c = R.choiceOf(bike);
      if (!c || (c.color === "stock" && !c.rack)) return null;
      return c;
    } catch (e) { return null; }
  }

  function mxLoadImg(url) {
    return new Promise(function (res) {
      try { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = url; } catch (e) { res(null); }
    });
  }

  function composeRepainted(ld, cb) {
    var MA = window.ModularAvatar, R = window.__SHOP_REPAINT115__;
    try {
      var eff = (MA.effLoadout ? MA.effLoadout(ld) : ld) || {};
      var ch = repaintChoice(eff.bike);
      if (!ch || eff.carHead) { cb(""); return; }
      var order = ["box", "mount", "cupholder", "base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"];
      var urls = { shadow: (MA.shadowOf ? MA.shadowOf(false) : "") };
      for (var i = 0; i < order.length; i++) { if (eff[order[i]] && MA.layerOf) urls[order[i]] = MA.layerOf(eff[order[i]], false); }
      R.resolveUrl(eff.bike, ch).then(function (bikeUrl) {
        urls.bike = bikeUrl || "";
        var keys = Object.keys(urls);
        Promise.all(keys.map(function (k) { return urls[k] ? mxLoadImg(urls[k]) : Promise.resolve(null); })).then(function (imgs) {
          var im = {}; for (var q = 0; q < keys.length; q++) im[keys[q]] = imgs[q];
          try {
            var cv = document.createElement("canvas"); cv.width = 1024; cv.height = 1024;
            var cx = cv.getContext("2d"); cx.imageSmoothingEnabled = true;
            function put(name, dx, dy) { var el = im[name]; if (el) cx.drawImage(el, Number(dx) || 0, Number(dy) || 0, 1024, 1024); }
            put("shadow", 0, 0);
            if (eff.box) put("box", 0, (MA.boxDy ? MA.boxDy(eff.bike) : 0));
            put("bike", 0, 0);
            var mo = MA.mountOff ? MA.mountOff(eff.bike) : [0, 0];
            var go = MA.gripOff ? MA.gripOff(eff.bike) : [0, 0];
            if (eff.mount) put("mount", mo[0], mo[1]);
            if (eff.cupholder) put("cupholder", go[0], go[1]);
            var rest = ["base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"];
            for (var w = 0; w < rest.length; w++) if (eff[rest[w]]) put(rest[w], 0, 0);
            cb(cv.toDataURL("image/png"));
          } catch (e1) { cb(""); }
        });
      }).catch(function () { cb(""); });
    } catch (e) { cb(""); }
  }

  function mxCrop(pngUrl) {
    return new Promise(function (resolve) {
      try {
        var im = new Image();
        im.onload = function () {
          try {
            var W = im.naturalWidth || 1024, H = im.naturalHeight || 1024;
            var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
            var cx = cv.getContext("2d", { willReadFrequently: true });
            cx.drawImage(im, 0, 0, W, H);
            var d = cx.getImageData(0, 0, W, H).data;
            var x0 = W, y0 = H, x1 = -1, y1 = -1;
            for (var y = 0; y < H; y++) {
              var row = y * W * 4;
              for (var x = 0; x < W; x++) {
                if (d[row + x * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
              }
            }
            if (x1 < x0 || y1 < y0) { resolve(pngUrl); return; }
            x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W - 1, x1 + 2); y1 = Math.min(H - 1, y1 + 2);
            var bw = x1 - x0 + 1, bh = y1 - y0 + 1;
            var oh = MX_COMPOSED_H, ow = Math.max(1, Math.round(bw * oh / bh));
            var oc = document.createElement("canvas"); oc.width = ow; oc.height = oh;
            var ox = oc.getContext("2d"); ox.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in ox) ox.imageSmoothingQuality = "high";
            ox.drawImage(cv, x0, y0, bw, bh, 0, 0, ow, oh);
            var out = "";
            try { out = oc.toDataURL("image/webp", 0.92); } catch (e1) { out = ""; }
            if (!out || out.indexOf("data:image") !== 0) out = "";
            if (!out) { try { out = oc.toDataURL("image/png"); } catch (e2) { out = ""; } }
            resolve(out || pngUrl);
          } catch (e3) { resolve(pngUrl); }
        };
        im.onerror = function () { resolve(""); };
        im.src = pngUrl;
      } catch (e) { resolve(""); }
    });
  }

  function composeMaxime(av, cb) {
    var sig = av.sig;
    if (MX_SRC[sig]) { cb(MX_SRC[sig]); return; }
    if (MX_PEND[sig]) { MX_PEND[sig].push(cb); return; }
    MX_PEND[sig] = [cb];
    function done(url) {
      if (url) MX_SRC[sig] = url;
      var w = MX_PEND[sig] || []; delete MX_PEND[sig];
      for (var i = 0; i < w.length; i++) { try { w[i](url || ""); } catch (e) { } }
    }
    try {
      var MA = window.ModularAvatar;
      if (!MA || typeof MA.composePNG !== "function") { done(""); return; }
      var ld = av.loadout || {};
      var hasRepaint = false;
      try { var eff = MA.effLoadout ? MA.effLoadout(ld) : ld; hasRepaint = !!(eff && !eff.carHead && repaintChoice(eff.bike)); } catch (e0) { hasRepaint = false; }
      var p = hasRepaint ? new Promise(function (res) { composeRepainted(ld, res); }) : MA.composePNG(ld);
      Promise.resolve(p).then(function (png) {
        if (!png) { done(""); return; }
        mxCrop(png).then(done);
      }).catch(function () { done(""); });
    } catch (e) { done(""); }
  }

  function maximeHTML() {
    return '<div class="gv4-maxime" data-gv4-max-mode="" data-gv4-max-sig="" data-gv4-max-state="pending">' +
      '<span class="gv4-max-sh" aria-hidden="true"></span>' +
      '<img class="gv4-max-img" src="' + MX_PX + '" alt="" draggable="false"></div>';
  }

  function figIdFromSrc(src) {
    var m = /(fig_[0-9a-z_]+)\.(?:webp|png)/i.exec(String(src || ""));
    return m ? m[1] : "";
  }
  function avatarFor(meta) {
    if (meta && meta.isMe === false) {
      var host = null, src = "";
      try { host = document.getElementById("econ-profile-host"); } catch (e) { }
      try { var hi = host ? host.querySelector("#cy-fighero img.cy-hero-fig") : null; if (hi) src = hi.getAttribute("src") || ""; } catch (e) { }
      var fid = figIdFromSrc(src);
      if (!fid) { try { var ti = host ? host.querySelector("#p115 .p115-thumb img") : null; if (ti) fid = figIdFromSrc(ti.getAttribute("src")); } catch (e) { } }
      if (!fid) fid = MX_FIG_DEF;
      return { mode: "figurine", sig: "mate|" + fid, src: MX_FIG_DIR + fid + "_side.webp", fig: fid, loadout: null, parts: null,
        plate: "", label: "맥시미 — " + (meta.name || "라이더") + "의 완성 피규어" };
    }
    return avatarNow();
  }

  function syncMaxime(room, meta) {
    var mx = room ? room.querySelector(".gv4-maxime") : null;
    if (!mx) return;
    var av = avatarFor(meta || room.__gv4Meta || null);
    var img = mx.querySelector(".gv4-max-img");
    if (!img) return;
    if (mx.getAttribute("data-gv4-max-sig") === av.sig && mx.getAttribute("data-gv4-max-state") !== "pending") return;
    mx.setAttribute("data-gv4-max-sig", av.sig);
    mx.setAttribute("data-gv4-max-mode", av.mode);
    mx.setAttribute("aria-label", av.label);
    img.setAttribute("alt", av.mode === "modular" ? "맥시미 실제 장착" : "맥시미");
    try {
      var fl = room.querySelector(".gv4-figline");
      if (fl && av.plate) {
        var ft = av.plate + (av.mode === "figurine" ? " · 맥시미는 지도 아바타와 같은 모습" : " · 맥시미는 실제 장착한 모습 그대로");
        if (fl.textContent !== ft) fl.textContent = ft;
      }
    } catch (eF) { }
    function apply(src, state) {
      if (mx.getAttribute("data-gv4-max-sig") !== av.sig) return;
      if (src && img.getAttribute("src") !== src) img.setAttribute("src", src);
      mx.setAttribute("data-gv4-max-state", state);
    }
    if (av.mode === "figurine") { apply(av.src, "ready"); return; }
    mx.setAttribute("data-gv4-max-state", "pending");
    composeMaxime(av, function (url) {
      if (url) { apply(url, "ready"); return; }
      apply(MX_FIG_DIR + (av.fig || MX_FIG_DEF) + "_side.webp", "fallback");
    });
  }

  /* ── 저장 (localStorage) ─────────────────────────────────────────────────── */
  var LS = "rider_gv41_state_v1";
  var LS_V4 = "rider_gv4_state_v1";
  var LS_ALBUM = "rider_120_album_v1";
  var MEM = null;

  function loadAll() {
    if (MEM && typeof MEM === "object") return MEM;
    try {
      var s = localStorage.getItem(LS);
      var j = s ? JSON.parse(s) : null; MEM = (j && typeof j === "object") ? j : {};
    } catch (e) { MEM = {}; }
    return MEM;
  }
  function saveAll() { try { localStorage.setItem(LS, JSON.stringify(MEM || {})); } catch (e) { } }

  function themeById(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i]; return THEMES[0]; }
  function itemById(id) { for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i]; return null; }
  function bikeById(id) { for (var i = 0; i < BIKES.length; i++) if (BIKES[i].id === id) return BIKES[i]; return null; }
  function anyById(id) { return bikeById(id) || itemById(id); }
  function itemKind(id) { return /^mk_bike_/.test(String(id)) ? "bike" : (itemById(id) ? itemById(id).kind : ""); }
  function themeOwned(st, t) { return t.id === "us_dream" || !!(st.owned && st.owned[t.key]); }
  function isOwned(st, id) { if (/^mk_bike_/.test(id)) return !!bikeById(id); var it = itemById(id); if (!it) return false; if (it.price === 0) return true; return !!(st.owned && st.owned[id]); }

  function normState(s) {
    s = (s && typeof s === "object") ? s : {};
    var st = { theme: "us_dream", owned: {}, placed: {} };
    for (var i = 0; i < ITEMS.length; i++) { var it = ITEMS[i]; st.owned[it.id] = (it.price === 0) ? true : !!(s.owned && s.owned[it.id]); }
    st.owned.th_kr_villa = !!(s.owned && s.owned.th_kr_villa);
    st.owned.th_kr_shop = !!(s.owned && s.owned.th_kr_shop);
    var th = themeById(s.theme || "us_dream");
    if (!themeOwned(st, th)) th = themeById("us_dream");
    st.theme = th.id;
    var src = (s.placed && typeof s.placed === "object") ? s.placed : {};
    var used = {};
    for (var k = 0; k < SLOT_ORDER.length; k++) {
      var sid = SLOT_ORDER[k]; var id = String(src[sid] || "");
      if (!id || used[id]) continue;
      if (!anyById(id)) continue;
      if (itemKind(id) !== slotKind(sid)) continue;
      if (!isOwned(st, id)) continue;
      st.placed[sid] = id; used[id] = 1;
    }
    return st;
  }
  function starterState() {
    return normState({ theme: "us_dream", owned: {}, placed: { B1: BIKE_DEFAULT[0], B2: BIKE_DEFAULT[1], B3: BIKE_DEFAULT[2], F1: "toolbox" } });
  }
  function defaultLayout(st) {
    var placed = { B1: BIKE_DEFAULT[0], B2: BIKE_DEFAULT[1], B3: BIKE_DEFAULT[2] };
    var order = ["toolbox", "arcade", "plant", "sofa", "helmet"];
    for (var i = 0; i < order.length; i++) {
      var id = order[i]; if (!isOwned(st, id)) continue;
      var ds = ITEM_DEF_SLOT[id]; if (ds && !placed[ds]) placed[ds] = id;
    }
    var worder = ["tv", "neon", "clock"];
    for (var j = 0; j < worder.length; j++) { if (isOwned(st, worder[j])) placed[ITEM_DEF_SLOT[worder[j]]] = worder[j]; }
    return placed;
  }
  function migrateFromV4(key) {
    try {
      var s = localStorage.getItem(LS_V4); if (!s) return null;
      var all = JSON.parse(s); var o = all && all[key]; if (!o) return null;
      var st = starterState();
      var th = (o.theme === "kr_villa" || o.theme === "kr_shop") ? o.theme : "us_dream";
      if (th !== "us_dream") { st.owned["th_" + th] = true; st.theme = th; }
      var furn = o.furn || {};
      ["arcade", "sofa", "tv", "neon"].forEach(function (id) { if (furn[id]) st.owned[id] = true; });
      st.placed = defaultLayout(st);
      var cnt = (o.count === 1 || o.count === 2) ? o.count : 3;
      var bays = Array.isArray(o.bays) ? o.bays : [];
      for (var i = 0; i < 3; i++) delete st.placed["B" + (i + 1)];
      for (var j = 0; j < cnt; j++) { var b = bays[j]; if (typeof b === "number" && BIKES[b]) st.placed["B" + (j + 1)] = BIKES[b].id; }
      return normState(st);
    } catch (e) { return null; }
  }
  /* 메이트(친구) 개러지: 저장된 배치가 있으면 그대로, 없으면 이름 해시 기반 데모 배치(로컬 전용) */
  function demoMateState(key) {
    var h = hashStr(key);
    var st = starterState();
    var th = ["us_dream", "kr_villa", "kr_shop"][h % 3];
    if (th !== "us_dream") { st.owned["th_" + th] = true; st.theme = th; }
    var extra = ["arcade", "sofa", "tv", "neon", "plant", "helmet", "clock"];
    for (var i = 0; i < extra.length; i++) { if ((h >> (i + 3)) & 1) st.owned[extra[i]] = true; }
    st.owned.tv = true; st.owned.sofa = true; st.owned.plant = true;
    st.placed = defaultLayout(st);
    if (st.owned.helmet && !st.placed.F4) st.placed.F4 = "helmet";
    return normState(st);
  }
  function stateFor(key, isMe) {
    var all = loadAll();
    var raw = all[key];
    if (raw && typeof raw === "object" && raw.placed) return normState(raw);
    if (isMe === true || (isMe === undefined && (key === "me" || String(key).indexOf("u:") === 0))) {
      var mg = migrateFromV4(key);
      if (mg) return mg;
      return starterState();
    }
    return demoMateState(key);
  }
  function writeState(key, st) { var all = loadAll(); all[key] = st; saveAll(); }

  /* ═══ v4.3.125 — 개러지 v4.1 서버 동기화 (Worker v1.0.37 · CLIENT_INTEGRATION_SPEC §2) ═══════════
   *   · 로그인(authApi 존재)일 때만 서버 경유: GET/PUT /api/garage/state · POST /api/garage/buy · POST /api/garage/like
   *   · 비로그인(게스트)·오프라인은 이 함수들이 아무것도 하지 않는다 → 지금의 로컬 동작 그대로
   *   · 서버 상태가 권위(theme·owned·placed·rev·charm). 로컬 owned 를 서버로 올리지 않는다(무한 지급 0)
   *   · 구매는 서버 가격표로만 차감 → 로그인 구매에서 로컬 spendRpm() 호출 금지(이중 차감 방지)
   *   · 배치 저장은 300ms 디바운스 PUT + rev 낙관적 잠금(409 → 최신 state 로 덮고 안내)
   * ══════════════════════════════════════════════════════════════════════════════════════════════ */
  var SYNC = {
    v: "garage-v4.1-sync/1.0.37", hooked: false,
    lastLoadAt: 0, loadedFor: "", loadingMy: false, failedAt: 0,
    mateUid: "", mateName: "", mateAt: 0, mateLoadedFor: "", mateLoading: false, mateFailedAt: 0,
    buying: "", pushing: "", pushTimer: 0, pushPayload: null, pushAgain: false,
    errors: 0, lastError: "", lastOkAt: 0, priceTable: null
  };

  /* 로그인 세션 — riderAuth.api(path, {method, body}) 그대로 사용(Authorization·X-Session-Id 기존 그대로) */
  function authApi() {
    try {
      var S = window.__rider && window.__rider.state;
      var ra = S && S.riderAuth;
      if (!ra || typeof ra.api !== "function") return null;
      if (typeof ra.isSignedIn === "function" && !ra.isSignedIn()) return null;
      var uid = String(ra.uid || "");
      if (!uid) return null;
      return { api: function (path, opts) { return ra.api(path, opts || {}); }, uid: uid };
    } catch (e) { return null; }
  }
  function signedIn() { return !!authApi(); }
  function errCode(e) { try { return String((e && (e.code || (e.data && e.data.error))) || ""); } catch (x) { return ""; } }
  function errData(e, k) { try { var d = e && e.data; return d && d[k] !== undefined ? d[k] : undefined; } catch (x) { return undefined; } }

  function revOf(uid) { var all = loadAll(); var v = all["__rev:u:" + uid]; return (v === undefined || v === null || isNaN(Number(v))) ? null : Number(v); }
  function setRev(uid, rev) { var all = loadAll(); all["__rev:u:" + uid] = Number(rev || 0); saveAll(); }

  /* 서버 state({theme, owned[], placed{}, rev}) → 클라 상태(key) 로 반영. uidForRev 가 있으면 rev 도 저장 */
  function applyServerGarage(key, sv, uidForRev) {
    if (!sv || typeof sv !== "object") return null;
    var owned = {};
    var arr = sv.owned || [];
    for (var i = 0; i < arr.length; i++) owned[arr[i]] = true;
    var st = normState({ theme: sv.theme || "us_dream", owned: owned, placed: sv.placed || {} });
    var all = loadAll();
    all[key] = st;
    if (uidForRev) all["__rev:u:" + uidForRev] = Number(sv.rev || 0);
    saveAll();
    return st;
  }
  function setCharm(key, liked, count) {
    var all = loadAll();
    all["charm:" + key] = { n: Math.max(0, parseInt(count, 10) || 0), liked: !!liked };
    saveAll();
  }
  function refreshEconFromServer() {
    try {
      var E = window.ECON;
      if (E && E.actions && typeof E.actions.econRefreshFromServer === "function") {
        var p = E.actions.econRefreshFromServer();
        if (p && typeof p.then === "function") {
          /* 잔액이 서버 값으로 덮인 뒤 무대의 🪙 표시를 다시 맞춘다 */
          return p.then(function (x) { try { var r0 = getRoom(); if (r0) syncRpm(r0); } catch (e2) { } return x; }, function () { });
        }
      }
    } catch (e) { }
    return null;
  }
  function rebuildSoon() { try { var room = getRoom(); if (room) ensureMounted(true); } catch (e) { } }

  /* ② 진입 시 내 상태 로드 — GET /api/garage/state */
  function requestMyState(prof) {
    var a = authApi(); if (!a) return;
    if (SYNC.loadingMy) return;
    var now = Date.now();
    if (SYNC.loadedFor === a.uid && (now - SYNC.lastLoadAt) < 12000) return;
    if (SYNC.failedAt && (now - SYNC.failedAt) < 5000) return;
    SYNC.loadingMy = true;
    a.api("/garage/state", { method: "GET" }).then(function (r) {
      SYNC.loadingMy = false; SYNC.loadedFor = a.uid; SYNC.lastLoadAt = Date.now(); SYNC.failedAt = 0; SYNC.lastOkAt = Date.now();
      if (!r || !r.state) return;
      if (Array.isArray(r.priceTable) && r.priceTable.length) SYNC.priceTable = r.priceTable;   /* 서버 가격표가 권위 */
      applyServerGarage("u:" + a.uid, r.state, a.uid);
      refreshEconFromServer();
      rebuildSoon();
    }).catch(function (e) {
      SYNC.loadingMy = false; SYNC.failedAt = Date.now(); SYNC.errors += 1; SYNC.lastError = errCode(e) || "load_failed";
      /* 실패(오프라인·401·404) → 지금처럼 로컬 상태 유지(5초 뒤 재시도) */
    });
  }

  /* ③ 메이트 개러지 구경 — GET /api/garage/state?uid=<상대 uid> · 403 mate_only → 데모(로컬) 폴백 */
  function requestMateState(prof) {
    var a = authApi(); if (!a) return;
    var muid = prof.mateUid || mateUidForName(prof.name);
    if (!muid) return;
    if (SYNC.mateLoading) return;
    var now = Date.now();
    if (SYNC.mateLoadedFor === prof.key + "|" + muid && (now - SYNC.mateAt) < 12000) return;
    if (SYNC.mateFailedAt && (now - SYNC.mateFailedAt) < 5000) return;
    SYNC.mateLoading = true;
    a.api("/garage/state?uid=" + encodeURIComponent(muid), { method: "GET" }).then(function (r) {
      SYNC.mateLoading = false;
      if (!r || !r.state) return;
      SYNC.mateLoadedFor = prof.key + "|" + muid; SYNC.mateAt = Date.now(); SYNC.mateFailedAt = 0;
      applyServerGarage(prof.key, r.state, "");
      if (r.charm) setCharm(prof.key, !!r.charm.liked, r.charm.count);
      rebuildSoon();
    }).catch(function (e) {
      SYNC.mateLoading = false; SYNC.mateFailedAt = Date.now(); SYNC.errors += 1; SYNC.lastError = errCode(e) || "mate_load_failed";
      /* mate_only(403)·user_not_found(404)·오프라인 → 지금의 이름 해시 데모 배치 그대로 */
    });
  }

  /* ⑤ 배치·테마 저장 — 300ms 디바운스 PUT /api/garage/state { theme, placed, rev } */
  function queuePush(key, st) {
    var a = authApi(); if (!a) return false;
    if (key !== "u:" + a.uid) return false;
    SYNC.pushPayload = { theme: st.theme, placed: JSON.parse(JSON.stringify(st.placed || {})) };
    if (SYNC.pushTimer) clearTimeout(SYNC.pushTimer);
    SYNC.pushTimer = setTimeout(function () { SYNC.pushTimer = 0; flushPush(); }, 300);
    return true;
  }
  function flushPush() {
    var a = authApi(); if (!a) return;
    var payload = SYNC.pushPayload; if (!payload) return;
    if (SYNC.pushing) { SYNC.pushAgain = true; return; }
    SYNC.pushing = "1"; SYNC.pushAgain = false; SYNC.pushPayload = null;
    var body = { theme: payload.theme, placed: payload.placed };
    var rv = revOf(a.uid);
    if (rv !== null) body.rev = rv;
    a.api("/garage/state", { method: "PUT", body: body }).then(function (r) {
      SYNC.pushing = ""; SYNC.lastOkAt = Date.now();
      if (r && r.state && r.state.rev !== undefined && r.state.rev !== null) setRev(a.uid, r.state.rev);
      if (SYNC.pushAgain) { SYNC.pushAgain = false; var st = stateFor("u:" + a.uid, true); queuePush("u:" + a.uid, st); }
    }).catch(function (e) {
      SYNC.pushing = ""; SYNC.errors += 1; SYNC.lastError = errCode(e) || "push_failed";
      var c = errCode(e);
      if ((c === "NETWORK" || c === "TIMEOUT") && window.MXMNet && typeof window.MXMNet.queueGarage === "function") { try { window.MXMNet.queueGarage({ theme: body.theme, placed: body.placed, rev: body.rev }); } catch (e2) { } }
      if (c === "garage_conflict") {
        var sv = errData(e, "state");
        if (sv) applyServerGarage("u:" + a.uid, sv, a.uid);
        say("다른 기기에서 먼저 바뀌었어요 — 최신 배치를 불러왔어요", "err");
        toast("다른 기기에서 먼저 바뀌었어요", "err");
        rebuild();
      } else if (c === "invalid_placement" || c === "theme_not_owned" || c === "invalid_theme" || c === "invalid_rev") {
        SYNC.loadedFor = ""; SYNC.lastLoadAt = 0;   /* 로컬이 서버 기준과 어긋남 → 다음 주기에 서버 상태로 다시 맞춘다 */
      }
    });
  }

  /* ④ 서버 구매 — POST /api/garage/buy { itemId } 만 보낸다(가격·금액 미전송 · 서버 가격표 권위) */
  function buyViaServer(a, c, price, name, kind) {
    if (SYNC.buying) return false;
    var itemId = c.type === "theme" ? ("th_" + c.id) : c.id;
    SYNC.buying = itemId;
    say(name + " 구매 중…", "ok"); rebuild();
    a.api("/garage/buy", { method: "POST", body: { itemId: itemId } }).then(function (r) {
      SYNC.buying = ""; SYNC.lastOkAt = Date.now();
      if (!r || r.ok !== true) throw Object.assign(new Error("구매 응답을 받지 못했어요"), { code: "bad_response" });
      if (r.state) applyServerGarage("u:" + a.uid, r.state, a.uid);
      UI.confirm = null; UI.shop = false;
      if (r.purchased !== true && r.alreadyOwned) {
        say(name + " — 이미 보유한 아이템이에요 (RPM 차감 0)", "ok");
        refreshEconFromServer(); rebuild();
        return;
      }
      if (c.type === "theme") {
        var all = loadAll(); var cur = all["u:" + a.uid];
        if (cur) { cur.theme = c.id; all["u:" + a.uid] = cur; saveAll(); }
        UI.sel = null;
        say(name + " 구매 완료! (-" + fmt(price) + " RPM · 남은 " + fmt(r.rpm !== undefined && r.rpm !== null ? r.rpm : rpmNow()) + " RPM)", "ok");
        toast(name + " 구매 완료!", "ok");
        queuePush("u:" + a.uid, cur || stateFor("u:" + a.uid, true));
      } else {
        UI.edit = true; UI.sel = c.id;
        say(name + " 구매 완료! (-" + fmt(price) + " RPM) 이제 빈 " + (kind === "wall" ? "벽(W)" : "바닥(F)") + " 칸을 누르면 배치돼요", "ok");
        toast(name + " 구매 완료 — 빈 칸에 바로 배치하세요!", "ok");
      }
      refreshEconFromServer();
      rebuild();
    }).catch(function (e) {
      SYNC.buying = ""; SYNC.errors += 1; SYNC.lastError = errCode(e) || "buy_failed";
      var code = errCode(e);
      var msg;
      if (code === "insufficient_rpm") {
        var have = errData(e, "rpm"), need = errData(e, "price");
        msg = "RPM이 부족해요 — 보유 " + fmt(have !== undefined && have !== null ? have : rpmNow()) + " RPM · 필요 " + fmt(need !== undefined && need !== null ? need : price) + " RPM";
      } else if (code === "not_purchasable" || code === "item_not_found") {
        msg = "구매할 수 있는 아이템이 아니에요";
      } else {
        msg = (e && e.message) || "구매하지 못했어요";
      }
      say(msg, "err");
      rebuild();
    });
    return true;
  }

  /* ⑥ 좋아요 — 서버(1인 1표) · 게스트는 기존 로컬 */
  function likeViaServer(a, prof, key, want, fromApi) {
    var muid = prof.mateUid || mateUidForName(prof.name) || ownerUidOfKey(key);
    if (!muid) return null;
    return a.api("/garage/like", { method: "POST", body: { ownerUid: muid, liked: want } }).then(function (r) {
      if (!r || r.ok !== true) throw new Error("like_failed");
      setCharm(key, r.liked, r.count); SYNC.lastOkAt = Date.now();
      if (!fromApi) {
        say(r.liked ? ("👍 감각 칭찬! " + prof.name + "님 개러지에 한 표 보냈어요 (총 " + r.count + ")") : "감각 칭찬을 취소했어요 (총 " + r.count + ")", "ok");
        rebuild();
      }
      return r;
    }).catch(function (e) {
      var code = errCode(e);
      SYNC.errors += 1; SYNC.lastError = code || "like_failed";
      if (!fromApi) {
        var m = code === "self_like_forbidden" ? "내 개러지에는 감각 칭찬을 보낼 수 없어요"
          : code === "mate_only" ? "맥시메이트 개러지에만 감각 칭찬을 보낼 수 있어요"
            : code === "like_daily_cap" ? "오늘 보낼 수 있는 감각 칭찬을 다 보냈어요"
              : (e && e.message) || "감각 칭찬을 보내지 못했어요";
        toast(m, "err"); say(m, "err"); rebuild();
      }
      throw e;
    });
  }

  /* ⑦ window.__GV41_CHARM_API__ — 목 훅 폴백을 서버 구현으로 교체: like({ ownerUid|key, liked }) => Promise */
  function installCharmApi() {
    try {
      var api = (window.__GV41_CHARM_API__ && typeof window.__GV41_CHARM_API__ === "object") ? window.__GV41_CHARM_API__ : {};
      api.like = function (o) {
        o = o || {};
        var a = authApi();
        var key = String(o.key || "");
        var ownerUid = String(o.ownerUid || ownerUidOfKey(key) || "");
        if (!a || !ownerUid) return Promise.reject(Object.assign(new Error("not_signed_in_or_no_owner"), { code: "local_only" }));
        var body = { ownerUid: ownerUid };
        if (typeof o.liked === "boolean") body.liked = o.liked;
        return a.api("/garage/like", { method: "POST", body: body }).then(function (r) {
          if (!r || r.ok !== true) throw new Error("like_failed");
          if (key) setCharm(key, r.liked, r.count);
          return r;
        });
      };
      window.__GV41_CHARM_API__ = api;
    } catch (e) { }
  }

  /* ③ 상대 uid 확보 — ECON.openMiniProfile 이 돌려주는 프로필 p.uid 를 기억(profile_1chon 의 래퍼와 공존) */
  function rememberMateProfile(p) {
    try {
      if (!p || typeof p !== "object") return;
      if (p.isMe) { SYNC.mateUid = ""; SYNC.mateName = String(p.name || ""); SYNC.mateAt = Date.now(); return; }
      var uid = String(p.uid || p.id || "");
      if (!uid || uid === myUid()) return;
      SYNC.mateUid = uid; SYNC.mateName = String(p.name || ""); SYNC.mateAt = Date.now();
    } catch (e) { }
  }
  function hookMiniProfileUid() {
    try {
      var E = window.ECON;
      if (!E || typeof E.openMiniProfile !== "function" || E.openMiniProfile.__gv41Sync) return false;
      var orig = E.openMiniProfile;
      var wrapped = function () {
        var r = orig.apply(this, arguments);
        try { Promise.resolve(r).then(function (p) { rememberMateProfile(p); }).catch(function () { }); } catch (e) { }
        return r;
      };
      wrapped.__gv41Sync = true;
      E.openMiniProfile = wrapped;
      return true;
    } catch (e) { return false; }
  }
  function hookSyncHooks() { installCharmApi(); hookMiniProfileUid(); if (!SYNC.hooked) SYNC.hooked = true; }
  function mateUidForName(name) {
    try {
      var host = document.getElementById("econ-profile-host");
      var p115 = host ? host.querySelector("#p115") : null;
      var du = p115 && (p115.getAttribute("data-p115-uid") || p115.getAttribute("data-uid"));
      if (du) return String(du);
      if (SYNC.mateUid && (!SYNC.mateName || !name || SYNC.mateName === name)) return SYNC.mateUid;
    } catch (e) { }
    return "";
  }
  function ownerUidOfKey(key) {
    var k = String(key || "");
    if (k.indexOf("u:") === 0) return k.slice(2);
    if (SYNC.mateUid && k === "n:" + SYNC.mateName) return SYNC.mateUid;
    return "";
  }

  /* ── 감각 칭찬(좋아요) — 로컬 상태 + 목 API 훅 폴백 ─────────────────────── */
  function charmOf(key) {
    var all = loadAll(); var c = all["charm:" + key];
    if (c && typeof c === "object") return { n: Math.max(0, parseInt(c.n, 10) || 0), liked: !!c.liked };
    var base = 3 + (hashStr(key) % 8);
    return { n: base, liked: false, seed: true };
  }
  function pushCharm(key, liked, n) {
    try {
      var api = window.__GV41_CHARM_API__;
      if (api && typeof api.like === "function") { Promise.resolve(api.like({ key: key, ownerUid: ownerUidOfKey(key), liked: liked, count: n })).catch(function () { }); return "api"; }
    } catch (e) { }
    return "local";
  }

  /* ── 지금 열려 있는 미니홈피 ─────────────────────────────────────────────── */
  function myUid() {
    try { var S = window.__rider && window.__rider.state; return String((S && S.profile && S.profile.id) || "") || ""; } catch (e) { return ""; }
  }
  function currentProfile() {
    var host = document.getElementById("econ-profile-host");
    var p115 = host ? host.querySelector("#p115") : null;
    var isMe = !!(p115 && p115.getAttribute("data-p115-isme") === "1");
    var nmEl = p115 ? p115.querySelector(".p115-name") : null;
    var name = nmEl ? String(nmEl.textContent || "").replace(/\s+/g, " ").trim() : "";
    name = name || "라이더";
    var key;
    if (isMe) { var u = myUid(); key = u ? ("u:" + u) : "me"; }
    else key = "n:" + name;
    /* v4.3.125: 남의 개러지는 ECON.openMiniProfile 이 알려준 uid 로 GET /api/garage/state?uid= (없으면 데모) */
    var mateUid = isMe ? "" : mateUidForName(name);
    return { key: key, isMe: isMe, name: name, mateUid: mateUid };
  }

  function isDelivery() {
    try {
      if (document.documentElement.dataset.riderMode === "delivery") return true;
      if (window.DualMode77 && typeof window.DualMode77.mode === "function") return window.DualMode77.mode() === "delivery";
    } catch (e) { }
    return false;
  }

  function readMeta(room, prof) {
    var nmEl = room.querySelector(".p120-room-nm");
    var name = prof && prof.name ? prof.name : "라이더";
    if (nmEl) {
      var t = String(nmEl.textContent || "").replace(/\s+/g, " ").trim();
      t = t.replace(/^(🏠|🏡)\s*/, "").replace(/의\s*(방|개러지)\s*$/, "").trim();
      if (t) name = t;
    }
    var sayEl = room.querySelector(".p120-room-say");
    var say = sayEl ? String(sayEl.textContent || "").replace(/\s+/g, " ").trim() : "";
    if (!say) say = "오늘도 안전운전!";
    var plateEl = room.querySelector(".p120-room-plate");
    var plate = plateEl ? String(plateEl.textContent || "").replace(/\s+/g, " ").trim() : "";
    if (!plate) plate = "✦ 맥시미";
    return { key: prof.key, isMe: !!prof.isMe, name: name, say: say, plate: plate };
  }

  /* ── UI 상태 (메모리 전용: 편집/선택/샵/확인창/메시지) ───────────────────── */
  var UI = { edit: false, sel: null, shop: false, confirm: null, msg: "", msgKind: "" };
  var UI_KEY = "";
  function resetUI() { UI.edit = false; UI.sel = null; UI.shop = false; UI.confirm = null; UI.msg = ""; UI.msgKind = ""; }
  function say(msg, kind) { UI.msg = String(msg || ""); UI.msgKind = kind || "ok"; }

  /* ── 렌더 조각 ───────────────────────────────────────────────────────────── */
  function tabsHTML(st) {
    return THEMES.map(function (t) {
      var owned = themeOwned(st, t), sel = t.id === st.theme, lock = !owned;
      var small = t.price === 0 ? "기본 0" : (owned ? "보유 ✓" : fmt(t.price) + " RPM");
      return '<button class="gv4-tab' + (sel ? " is-on" : "") + (owned ? " is-owned" : " is-lock") + '" type="button" role="tab" aria-selected="' + (sel ? "true" : "false") + '" data-gv4-tab="' + t.id + '"' +
        ' aria-label="' + esc(t.full) + ' 테마 — ' + (owned ? "보유" : fmt(t.price) + " RPM 구매") + '">' +
        '<img class="gv4-tab-flag" src="' + ASSET + t.flag + '" alt="" aria-hidden="true">' +
        '<span class="gv4-tab-tx"><b>' + esc(t.name) + '</b><small>' + esc(small) + '</small></span></button>';
    }).join("");
  }

  function slotsHTML(st, theme) {
    var defs = slotsFor(theme);
    var order = SLOT_ORDER.concat(["M1"]);
    var out = "";
    for (var i = 0; i < order.length; i++) {
      var sid = order[i], d = defs[sid];
      var occ = !!st.placed[sid];
      var cls = "gv4-slot gv4-slot-" + sid.charAt(0);
      if (sid === "M1") cls += " gv4-slot-M";
      else {
        if (occ) cls += UI.sel ? " is-locked" : " is-occ";
        else if (UI.sel && itemKind(UI.sel) === d.kind) cls += " is-target";
      }
      var label = sid === "M1" ? "M1 맥시미 전용 자리" : (sid + " " + SLOT_KIND_WORD[d.kind] + " 칸 — " + (occ ? (anyById(st.placed[sid]) || {}).name + " 있음(잠김)" : (UI.sel ? "여기로 이동" : "비어 있음")));
      out += '<div class="' + cls + '" data-gv4-slot="' + sid + '"' + (sid === "M1" ? ' aria-hidden="true"' : ' role="button" tabindex="' + (UI.sel ? "0" : "-1") + '"') +
        ' aria-label="' + esc(label) + '" style="left:' + d.x + 'cqw;top:' + d.y + 'cqw;width:' + d.w + 'cqw;height:' + d.h + 'cqw">' +
        (sid === "M1" ? "" : '<span class="gv4-slot-id">' + sid + '</span><span class="gv4-slot-plus" aria-hidden="true">＋</span>') +
        '</div>';
    }
    return out;
  }
  function wheelShadows(b) {
    var out = "";
    for (var i = 0; i < b.sh.length; i++) {
      var w = b.sh[i];
      var sw = Math.max(0.10, Math.min(w.w, 0.18) * 1.5);
      var left = Math.max(0, w.cx - sw / 2);
      var bottom = (1 - w.b) * 100 - 3.6;
      out += '<span class="gv4-it-sh" aria-hidden="true" style="left:' + (left * 100).toFixed(2) + '%;width:' + (sw * 100).toFixed(2) + '%;bottom:' + bottom.toFixed(2) + '%"></span>';
    }
    return out;
  }

  function itemsHTML(st, theme, editable, editMode) {
    var defs = slotsFor(theme);
    var out = "";
    var seen = {};
    for (var k = 0; k < SLOT_ORDER.length; k++) {
      var sid = SLOT_ORDER[k], id = st.placed[sid];
      if (!id || seen[id]) continue;
      seen[id] = 1;
      var d = defs[sid];
      var style = "left:" + d.x + "cqw;top:" + d.y + "cqw;width:" + d.w + "cqw;height:" + d.h + "cqw";
      var cls = "gv4-it gv4-it-" + itemKind(id) + (id === "neon" ? " gv4-it-neon" : "") + (editable && editMode ? " is-btn" : "") + (editMode && UI.sel === id ? " is-sel" : "");
      var name = (anyById(id) || {}).name || id;
      var inner, tag;
      if (itemKind(id) === "bike") {
        var b = bikeById(id);
        inner = wheelShadows(b) + '<img class="gv4-it-img" src="' + ASSET + b.img + '" alt="" draggable="false">';
      } else {
        var it = itemById(id);
        inner = '<img class="gv4-it-img" src="' + ASSET + it.img + '" alt="" draggable="false" style="height:' + it.ih + 'cqw">';
      }
      if (editable && editMode) {
        tag = '<button type="button" class="' + cls + '" data-gv4-placed="' + esc(id) + '" data-gv4-item="' + esc(id) + '" data-gv4-at="' + sid + '" style="' + style + '"' +
          ' aria-pressed="' + (UI.sel === id ? "true" : "false") + '" aria-label="' + esc(name) + ' — ' + sid + ' 칸에 있음. 누르면 선택' + (UI.sel === id ? " 해제" : "") + '">' + inner + '</button>';
      } else {
        tag = '<div class="' + cls + '" data-gv4-item="' + esc(id) + '" data-gv4-at="' + sid + '" style="' + style + '" aria-hidden="true">' + inner + '</div>';
      }
      out += tag;
    }
    return out;
  }

  function dockHTML(st) {
    if (!UI.edit) return "";
    var where = {};
    for (var sid in st.placed) where[st.placed[sid]] = sid;
    var out = '<div class="gv4-dock" role="group" aria-label="배치할 아이템 고르기">';
    out += '<div class="gv4-dock-row"><span class="gv4-dock-k">바이크</span><div class="gv4-dock-g">';
    for (var i = 0; i < BIKES.length; i++) {
      var b = BIKES[i]; var at = where[b.id];
      out += '<button type="button" class="gv4-chip2' + (UI.sel === b.id ? " is-sel" : "") + (at ? "" : " is-out") + '" data-gv4-pick="' + b.id + '" aria-pressed="' + (UI.sel === b.id ? "true" : "false") + '" aria-label="' + esc(b.name) + ' — ' + (at ? at + " 주차칸" : "보관 중") + '">' +
        '<img src="' + ASSET + b.img + '" alt="" aria-hidden="true">' +
        '<span class="gv4-chip2-tx"><b>' + esc(b.name.split(" · ")[0]) + '</b><small>' + (at ? at + " 배치됨" : "보관 중") + '</small></span></button>';
    }
    out += '</div></div>';
    out += '<div class="gv4-dock-row"><span class="gv4-dock-k">꾸미기</span><div class="gv4-dock-g">';
    for (var j = 0; j < ITEMS.length; j++) {
      var it = ITEMS[j];
      if (!isOwned(st, it.id)) continue;
      var at2 = where[it.id];
      out += '<button type="button" class="gv4-chip2' + (UI.sel === it.id ? " is-sel" : "") + (at2 ? "" : " is-out") + '" data-gv4-pick="' + it.id + '" aria-pressed="' + (UI.sel === it.id ? "true" : "false") + '" aria-label="' + esc(it.name) + ' — ' + (at2 ? at2 + " 칸" : "보관 중") + '">' +
        '<img src="' + ASSET + it.img + '" alt="" aria-hidden="true">' +
        '<span class="gv4-chip2-tx"><b>' + esc(it.name) + '</b><small>' + (at2 ? at2 + " 배치됨" : "보관 중") + '</small></span></button>';
    }
    out += '</div></div>';
    if (UI.sel) {
      var selName = (anyById(UI.sel) || {}).name || UI.sel;
      out += '<div class="gv4-dock-sel"><span class="gv4-dock-seltx">선택: <b>' + esc(selName) + '</b> → 빈 ' + (itemKind(UI.sel) === "bike" ? "주차(B)" : itemKind(UI.sel) === "wall" ? "벽(W)" : "바닥(F)") + ' 칸을 누르세요</span>' +
        '<button type="button" class="gv4-btn-sm" data-gv4-pick="' + esc(UI.sel) + '" aria-label="선택 해제">선택 해제</button>' +
        (where[UI.sel] ? '<button type="button" class="gv4-btn-sm gv4-btn-unplace" data-gv4-unplace aria-label="' + esc(selName) + ' 빼기 — 보관함으로">빼기</button>' : '') +
        '</div>';
    }
    out += '</div>';
    return out;
  }

  function shopHTML(st) {
    if (!UI.shop) return "";
    var rpm = rpmNow();
    var out = '<div class="gv4-shop" role="region" aria-label="꾸미기 샵 — RPM 구매">' +
      '<div class="gv4-shop-hd"><b>🛍 꾸미기 샵</b><span class="gv4-shop-rpm">🪙 보유 <b>' + fmt(rpm) + '</b> RPM</span>' +
      '<button type="button" class="gv4-btn-sm" data-gv4-shop aria-label="꾸미기 샵 닫기">닫기</button></div>' +
      confirmHTML();
    out += '<div class="gv4-shop-sec">테마 · 배경</div><div class="gv4-shop-grid gv4-shop-themes">';
    for (var i = 0; i < THEMES.length; i++) {
      var t = THEMES[i], own = themeOwned(st, t), on = st.theme === t.id;
      out += '<div class="gv4-card gv4-tcard' + (own ? " is-owned" : "") + (on ? " is-on" : "") + '" data-gv4-card="theme:' + t.id + '">' +
        '<span class="gv4-tcard-th"><img src="' + ASSET + t.bg + '" alt="" aria-hidden="true"></span>' +
        '<b class="gv4-card-nm">' + esc(t.name) + '</b>' +
        '<span class="gv4-badge ' + (own ? "is-own" : "is-no") + '">' + (own ? "보유 ✓" : "미보유") + '</span>' +
        (own ? '<span class="gv4-card-own">' + (on ? "사용 중" : "보유 중") + '</span>'
          : '<button type="button" class="gv4-buy gv4-buy-t" data-gv4-buy="theme:' + t.id + '" aria-label="' + esc(t.full) + ' 테마 구매 — ' + fmt(t.price) + ' RPM">' + fmt(t.price) + ' RPM</button>') +
        '</div>';
    }
    out += '</div><div class="gv4-shop-sec">꾸미기 · 소품</div><div class="gv4-shop-grid">';
    for (var j = 0; j < ITEMS.length; j++) {
      var it = ITEMS[j], ow = isOwned(st, it.id);
      out += '<div class="gv4-card' + (ow ? " is-owned" : "") + '" data-gv4-card="item:' + it.id + '">' +
        '<div class="gv4-card-top"><span class="gv4-card-th"><img src="' + ASSET + it.img + '" alt="" aria-hidden="true"></span>' +
        '<span class="gv4-card-tx"><b>' + esc(it.name) + '</b><span class="gv4-badge ' + (ow ? "is-own" : "is-no") + '">' + (ow ? "보유 ✓" : "미보유") + '</span>' +
        '<small class="gv4-card-kind">' + (it.kind === "wall" ? "벽 칸(W)" : "바닥 칸(F)") + (it.price === 0 ? " · 무료 포함" : "") + '</small></span></div>' +
        (ow ? '<span class="gv4-card-own">✓ 보유 중 — 배치 편집에서 옮길 수 있어요</span>'
          : '<button type="button" class="gv4-buy" data-gv4-buy="item:' + it.id + '" aria-label="' + esc(it.name) + ' 구매 — ' + fmt(it.price) + ' RPM">' + fmt(it.price) + ' RPM 구매</button>') +
        '</div>';
    }
    out += '</div></div>';
    return out;
  }

  function confirmHTML() {
    if (!UI.confirm) return "";
    var c = UI.confirm, price = 0, name = "";
    if (c.type === "theme") { var t = themeById(c.id); price = t.price; name = t.full + " 테마"; }
    else { var it = itemById(c.id); if (!it) return ""; price = it.price; name = it.name; }
    var rpm = rpmNow(), enough = rpm >= price;
    return '<div class="gv4-confirm" role="dialog" aria-modal="true" aria-label="구매 확인 — ' + esc(name) + '">' +
      '<div class="gv4-confirm-card">' +
      '<b class="gv4-confirm-t">' + esc(name) + ' 구매</b>' +
      '<p class="gv4-confirm-d">' + fmt(price) + ' RPM · 보유 ' + fmt(rpm) + ' RPM' + (enough ? ' → 구매 후 ' + fmt(rpm - price) + ' RPM' : '') + '</p>' +
      (enough ? '' : '<p class="gv4-confirm-warn" role="alert">RPM이 부족해요 — 보유 ' + fmt(rpm) + ' RPM · 필요 ' + fmt(price) + ' RPM</p>') +
      '<div class="gv4-confirm-btns">' +
      '<button type="button" class="gv4-ok" data-gv4-buy-ok' + (enough ? '' : ' disabled aria-disabled="true"') + '>' + (enough ? '구매하기' : 'RPM 부족') + '</button>' +
      '<button type="button" class="gv4-cancel" data-gv4-buy-cancel>' + (enough ? '취소' : '닫기') + '</button>' +
      '</div></div></div>';
  }

  function likeOverlayHTML(meta) {
    var key = meta.key;
    var c = charmOf(key);
    if (meta.isMe) return "";       // 본인 개러지는 아래 액션 줄에 카운트만
    return '<button type="button" class="gv4-like' + (c.liked ? " is-on" : "") + '" data-gv4-like aria-pressed="' + (c.liked ? "true" : "false") + '"' +
      ' aria-label="감각 칭찬 ' + c.n + '개' + (c.liked ? ' — 다시 누르면 취소' : ' — 누르면 칭찬') + '">👍 <b>' + c.n + '</b></button>';
  }

  function build(room, meta) {
    var st = stateFor(meta.key, meta.isMe);
    if (meta.isMe) { var all0 = loadAll(); if (!(all0[meta.key] && typeof all0[meta.key] === "object")) { all0[meta.key] = st; saveAll(); } }
    var th = themeById(st.theme);
    var editable = !!meta.isMe;
    var defs = slotsFor(th.id);
    var placedNames = [];
    for (var i = 0; i < SLOT_ORDER.length; i++) { var pid = st.placed[SLOT_ORDER[i]]; if (pid) placedNames.push(SLOT_ORDER[i] + " " + ((anyById(pid) || {}).name || pid)); }
    var roomAria = meta.name + "의 " + th.full + " — SD 미니어처 쇼룸 · " + (placedNames.length ? placedNames.join(", ") : "빈 개러지") + " · 맥시미";
    var charm = charmOf(meta.key);
    var rpm = rpmNow();

    var actions = "";
    if (editable) {
      actions =
        '<div class="gv4-actions">' +
          '<button type="button" class="gv4-btn' + (UI.edit ? " is-on" : "") + '" data-gv4-edit aria-pressed="' + (UI.edit ? "true" : "false") + '">🧩 ' + (UI.edit ? "편집 중" : "배치 편집") + '</button>' +
          '<button type="button" class="gv4-btn' + (UI.shop ? " is-on" : "") + '" data-gv4-shop aria-pressed="' + (UI.shop ? "true" : "false") + '">🛍 꾸미기 샵</button>' +
          '<button type="button" class="gv4-btn" data-gv4-share aria-label="내 개러지 사진을 사진첩에 공유">📸 사진첩 공유</button>' +
          '<span class="gv4-rpm" aria-label="보유 RPM ' + fmt(rpm) + '">🪙 <b>' + fmt(rpm) + '</b> RPM</span>' +
        '</div>' +
        (UI.edit ?
          '<div class="gv4-editbar">' +
            '<span class="gv4-edit-hint">① 아이템을 누르고 → ② 빈 칸을 누르면 이동! (1칸 1아이템 자동 잠금 · 자동 저장)</span>' +
            '<button type="button" class="gv4-btn-sm" data-gv4-reset aria-label="기본 배치로 초기화">↺ 기본 배치</button>' +
            '<button type="button" class="gv4-btn-sm gv4-btn-done" data-gv4-edit aria-label="배치 편집 완료">✓ 완료</button>' +
          '</div>' : '') +
        dockHTML(st);
    } else {
      actions =
        '<div class="gv4-social">' +
          '<button type="button" class="gv4-btn gv4-btn-share" data-gv4-share aria-label="이 개러지 사진을 내 사진첩에 공유">📸 사진첩 공유</button>' +
          '<span class="gv4-charmnote">👍 감각 칭찬 <b>' + charm.n + '</b> · 우상단 👍 를 누르면 칭찬!' + (charm.liked ? ' (눌렀어요)' : '') + '</span>' +
        '</div>' +
        '<p class="gv4-readonly-note">' + esc(meta.name) + '님의 개러지 · 배치와 꾸미기는 본인만 바꿀 수 있어요</p>';
    }

    room.className = "p120-room gv4";
    room.setAttribute("data-gv4-ver", VERSION);
    room.setAttribute("data-gv4-theme", th.id);
    room.setAttribute("data-gv4-isMe", editable ? "1" : "0");
    room.setAttribute("data-gv4-editmode", UI.edit ? "1" : "0");
    room.setAttribute("data-gv4-sel", UI.sel || "");
    room.innerHTML =
      '<div class="p120-room-hd gv4-hd">' +
        '<b class="p120-room-t">멀티 개러지 <em>맥시미 쇼룸</em></b>' +
        '<span class="p120-room-nm" aria-label="' + esc(meta.name) + '의 개러지">🏠 ' + esc(meta.name) + '</span>' +
        '<button class="p120-swim" type="button" data-p120-swim aria-label="파도타기 — 1촌의 1촌 미니홈피 구경">🌊 파도타기</button>' +
      '</div>' +
      '<div class="gv4-themebar" role="tablist" aria-label="개러지 테마">' + tabsHTML(st) + '</div>' +
      '<div class="gv4-stage">' +
        '<div class="gv4-room gv4-th-' + th.id + (UI.sel ? " is-selecting" : "") + '" data-gv4-editmode="' + (UI.edit ? "1" : "0") + '" role="img" aria-label="' + esc(roomAria) + '">' +
          '<img class="gv4-bg" src="' + ASSET + th.bg + '" alt="" draggable="false" aria-hidden="true">' +
          '<span class="gv4-vig" aria-hidden="true"></span>' +
          '<div class="gv4-slots" aria-hidden="' + (UI.edit ? "false" : "true") + '">' + slotsHTML(st, th.id) + '</div>' +
          '<div class="gv4-items">' + itemsHTML(st, th.id, editable, UI.edit) + '</div>' +
          '<span class="gv4-m1tag" aria-hidden="true">M1 · 맥시미</span>' +
          maximeHTML() +
          '<span class="gv4-say">' + esc(meta.say) + '</span>' +
          likeOverlayHTML(meta) +
        '</div>' +
      '</div>' +
      '<p class="gv4-tdesc"><img class="gv4-tdesc-flag" src="' + ASSET + th.flag + '" alt="" aria-hidden="true"><b>' + esc(th.full) + '</b> · ' + esc(th.desc) + '</p>' +
      '<p class="gv4-figline">' + esc(meta.plate) + ' · 맥시미는 실제 장착한 모습 그대로</p>' +
      actions +
      (!UI.shop ? confirmHTML() : '') +
      (editable ? '<p class="gv4-charmline">👍 감각 칭찬 <b>' + charm.n + '</b> · 내 개러지에 받은 감각 칭찬</p>' : '') +
      shopHTML(st) +
      (UI.msg ? '<p class="gv4-msg is-' + (UI.msgKind === "err" ? "err" : "ok") + '" role="status">' + esc(UI.msg) + '</p>' : '');

    room.__gv4Meta = meta;
    try { syncMaxime(room, meta); } catch (e) { }
    try { syncRpm(room); } catch (e) { }
    return st;
  }

  function syncRpm(room) {
    var all = room ? room.querySelectorAll(".gv4-rpm b, .gv4-shop-rpm b") : [];
    var txt = fmt(rpmNow());
    for (var i = 0; i < all.length; i++) if (all[i].textContent !== txt) all[i].textContent = txt;
  }

  /* ── 마운트 / 유지 ───────────────────────────────────────────────────────── */
  var building = false;
  function ensureMounted(force) {
    if (building) return false;
    if (isDelivery()) return false;
    var host = document.getElementById("econ-profile-host");
    if (!host) return false;
    var p115 = host.querySelector("#p115");
    if (!p115) return false;
    var room = p115.querySelector("#p120-room");
    if (!room) return false;
    var prof = currentProfile();
    try { hookSyncHooks(); } catch (e0) { }
    try { if (prof.isMe) requestMyState(prof); else requestMateState(prof); } catch (e1) { }
    if (UI_KEY !== prof.key) { UI_KEY = prof.key; resetUI(); force = true; }
    if (!force && room.querySelector(".gv4-stage") && room.getAttribute("data-gv4-ver") === VERSION) {
      try { syncMaxime(room, room.__gv4Meta || null); } catch (e) { }
      try { syncRpm(room); } catch (e) { }
      return false;
    }
    building = true;
    try {
      var meta = readMeta(room, prof);
      build(room, meta);
    } catch (e) { building = false; return false; }
    building = false;
    return true;
  }

  function getRoom() { return document.querySelector("#econ-profile-host #p115 #p120-room.gv4"); }
  function rebuild() {
    var room = getRoom(); if (!room || !room.__gv4Meta) return false;
    building = true;
    try { build(room, room.__gv4Meta); } catch (e) { }
    building = false;
    return true;
  }
  function mutate(fn) {
    var prof = currentProfile();
    if (!prof.isMe) return false;
    var room = getRoom(); if (!room || !room.__gv4Meta) return false;
    var st = stateFor(prof.key, true);
    var r = fn(st);
    writeState(prof.key, st);
    try { queuePush(prof.key, st); } catch (e0) { }
    rebuild();
    return r === undefined ? true : r;
  }

  /* ── 액션 ────────────────────────────────────────────────────────────────── */
  function toggleEdit(force) {
    var prof = currentProfile(); if (!prof.isMe) return false;
    UI.edit = (force === undefined || force === null) ? !UI.edit : !!force;
    if (!UI.edit) { UI.sel = null; }
    UI.msg = ""; UI.msgKind = "";
    rebuild();
    return UI.edit;
  }
  function toggleShop(force) {
    var prof = currentProfile(); if (!prof.isMe) return false;
    UI.shop = (force === undefined || force === null) ? !UI.shop : !!force;
    if (UI.shop) { UI.confirm = null; }
    UI.msg = ""; UI.msgKind = "";
    rebuild();
    return UI.shop;
  }
  function pick(id) {
    if (!UI.edit) return false;
    var st = stateFor(currentProfile().key, true);
    if (!isOwned(st, id)) return false;
    UI.sel = (UI.sel === id) ? null : id;
    UI.msg = UI.sel ? ("선택: " + ((anyById(id) || {}).name || id) + " → 빈 " + (itemKind(id) === "bike" ? "주차(B)" : itemKind(id) === "wall" ? "벽(W)" : "바닥(F)") + " 칸을 누르세요") : "";
    UI.msgKind = "ok";
    rebuild();
    return true;
  }
  function placeAt(sid) {
    if (!UI.edit) return false;
    if (sid === "M1") { say("M1은 맥시미 전용 자리예요 — 옮길 수 없어요", "err"); rebuild(); return false; }
    var st = stateFor(currentProfile().key, true);
    var sel = UI.sel;
    if (!sel) {
      var occ0 = st.placed[sid];
      if (occ0) { return pick(occ0); }
      say("먼저 옮길 아이템을 눌러요 (아래 목록 또는 무대 위 아이템)", "err"); rebuild(); return false;
    }
    var cur = st.placed[sid];
    if (cur) {
      say("여긴 이미 " + ((anyById(cur) || {}).name || cur) + "이(가) 있어요 — 1칸 1아이템! 먼저 비워요", "err");
      rebuild(); return false;                 // 1칸 1아이템 자동 잠금 — 상태 변경 0
    }
    if (itemKind(sel) !== slotKind(sid)) {
      say(((anyById(sel) || {}).name || sel) + "은(는) " + SLOT_KIND_WORD[slotKind(sid)] + " 칸(" + sid + ")에 못 놓아요 — " + (itemKind(sel) === "wall" ? "벽(W) 칸" : itemKind(sel) === "bike" ? "주차(B) 칸" : "바닥(F) 칸") + "으로!", "err");
      rebuild(); return false;
    }
    return mutate(function (s) {
      for (var k in s.placed) if (s.placed[k] === sel) delete s.placed[k];
      s.placed[sid] = sel;
      UI.sel = null;
      say(((anyById(sel) || {}).name || sel) + " → " + sid + " 칸에 놓았어요 · 자동 저장", "ok");
      return true;
    });
  }
  function unplaceSel() {
    if (!UI.edit || !UI.sel) return false;
    var sel = UI.sel;
    return mutate(function (s) {
      for (var k in s.placed) if (s.placed[k] === sel) delete s.placed[k];
      say(((anyById(sel) || {}).name || sel) + "을(를) 보관함으로 뺐어요 — 빈 칸을 누르면 다시 놓여요", "ok");
      return true;
    });
  }
  function resetLayout() {
    if (!currentProfile().isMe) return false;
    return mutate(function (s) {
      s.theme = "us_dream";
      s.placed = defaultLayout(s);
      UI.sel = null;
      say("기본 배치로 되돌렸어요 (미국 드림 · 주차 3대 · 공구함)", "ok");
      return true;
    });
  }
  function selectTheme(id) {
    var t = themeById(id); if (!t || t.id !== id) return false;
    var prof = currentProfile(); if (!prof.isMe) return false;
    var st = stateFor(prof.key, true);
    if (!themeOwned(st, t)) { openConfirm("theme", id); return false; }
    UI.confirm = null; UI.sel = null;
    return mutate(function (s) { s.theme = t.id; say(t.full + " 테마로 바꿨어요", "ok"); return true; });
  }
  function openConfirm(type, id) {
    if (!currentProfile().isMe) return false;
    UI.confirm = { type: type, id: id };
    UI.msg = ""; UI.msgKind = "";
    rebuild();
    try { var d = document.querySelector("#p120-room .gv4-confirm"); if (d && d.scrollIntoView) d.scrollIntoView({ block: "nearest" }); } catch (e) { }
    return true;
  }
  function closeConfirm() { UI.confirm = null; rebuild(); return true; }
  function spendRpm(price, memo) {
    try {
      var E = window.ECON;
      if (E && E.actions && typeof E.actions.econSpendRpm === "function") {
        return E.actions.econSpendRpm(price, "garage_purchase", memo) || { ok: false, msg: "RPM을 쓸 수 없어요" };
      }
      return { ok: false, msg: "RPM 정보를 불러오지 못했어요" };
    } catch (e) { return { ok: false, msg: String(e && e.message || e) }; }
  }
  function doBuy() {
    var c = UI.confirm; if (!c) return false;
    var prof = currentProfile(); if (!prof.isMe) return false;
    var price = 0, name = "", kind = "";
    if (c.type === "theme") { var t = themeById(c.id); price = t.price; name = t.full + " 테마"; kind = "테마"; }
    else { var it = itemById(c.id); if (!it) return false; price = it.price; name = it.name; kind = it.kind; }
    var rpm = rpmNow();
    if (rpm < price) { say("RPM이 부족해요 — 보유 " + fmt(rpm) + " RPM · 필요 " + fmt(price) + " RPM", "err"); rebuild(); return false; }
    var a = authApi();
    /* v4.3.125: 로그인 — 서버 원장(POST /api/garage/buy)으로만 결제. 로컬 spendRpm() 호출 금지(이중 차감 방지) */
    if (a) return buyViaServer(a, c, price, name, kind);
    /* 비로그인(게스트) — 기존 로컬 구매 그대로 */
    var r = spendRpm(price, name + " 구매");
    if (!r || !r.ok) { say((r && r.msg) || "구매하지 못했어요", "err"); rebuild(); return false; }
    var st = stateFor(prof.key, true);
    if (c.type === "theme") { st.owned["th_" + c.id] = true; st.theme = c.id; }
    else { st.owned[c.id] = true; }
    writeState(prof.key, st);
    UI.confirm = null; UI.shop = false;
    if (c.type === "theme") {
      UI.sel = null;
      say(name + " 구매 완료! (-" + fmt(price) + " RPM · 남은 " + fmt(rpmNow()) + " RPM)", "ok");
      toast(name + " 구매 완료!", "ok");
    } else {
      UI.edit = true; UI.sel = c.id;
      say(name + " 구매 완료! (-" + fmt(price) + " RPM) 이제 빈 " + (kind === "wall" ? "벽(W)" : "바닥(F)") + " 칸을 누르면 배치돼요", "ok");
      toast(name + " 구매 완료 — 빈 칸에 바로 배치하세요!", "ok");
    }
    rebuild();
    return true;
  }

  function toggleCharm() {
    var prof = currentProfile(); if (prof.isMe) return false;
    var c = charmOf(prof.key);
    var want = !c.liked;
    var a = authApi();
    /* v4.3.125: 로그인 + 상대 uid — 서버 1인 1표가 권위. 응답 liked/count 로 확정(낙관적 로컬 증감 없음) */
    if (a && (prof.mateUid || mateUidForName(prof.name))) {
      likeViaServer(a, prof, prof.key, want, false).catch(function () { });
      return { liked: want, n: c.n, pending: true };
    }
    /* 비로그인(게스트) 또는 상대 uid 미확인 — 기존 로컬 동작 그대로 */
    var all = loadAll();
    c.liked = want;
    c.n = Math.max(0, c.n + (c.liked ? 1 : -1));
    all["charm:" + prof.key] = { n: c.n, liked: c.liked };
    saveAll();
    pushCharm(prof.key, c.liked, c.n);
    say(c.liked ? ("👍 감각 칭찬! " + prof.name + "님 개러지에 한 표 보냈어요 (총 " + c.n + ")") : "감각 칭찬을 취소했어요 (총 " + c.n + ")", "ok");
    rebuild();
    return c;
  }

  /* ── 사진첩 공유: 무대 스냅샷 → 내 사진첩(rider_120_album_v1) ─────────────── */
  function snapshotRoom(room) {
    return new Promise(function (resolve) {
      try {
        var rr = room.querySelector(".gv4-room"); if (!rr) { resolve(""); return; }
        var rect = rr.getBoundingClientRect(); if (!rect.width || !rect.height) { resolve(""); return; }
        var W = 720, H = 576;
        var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        var cx = cv.getContext("2d"); cx.fillStyle = "#14100c"; cx.fillRect(0, 0, W, H);
        var k = W / rect.width;
        function drawImg(im) {
          if (!im || !im.complete || !im.naturalWidth) return;
          var r = im.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) return;
          try { cx.drawImage(im, (r.left - rect.left) * k, (r.top - rect.top) * k, r.width * k, r.height * k); } catch (e) { }
        }
        drawImg(rr.querySelector(".gv4-bg"));
        var imgs = rr.querySelectorAll(".gv4-it-img");
        for (var i = 0; i < imgs.length; i++) drawImg(imgs[i]);
        drawImg(rr.querySelector(".gv4-max-img"));
        var out = "";
        try { out = cv.toDataURL("image/webp", 0.6); } catch (e) { out = ""; }
        if ((!out || out.indexOf("data:image") !== 0) || out.length > 136000) {
          try { out = cv.toDataURL("image/webp", 0.42); } catch (e2) { }
        }
        if (!out || out.indexOf("data:image") !== 0) { try { out = cv.toDataURL("image/jpeg", 0.6); } catch (e3) { out = ""; } }
        resolve(out || "");
      } catch (e) { resolve(""); }
    });
  }
  function addPhotoToMyAlbum(dataUrl, cap) {
    try {
      var uid = myUid(); var key = uid ? ("u:" + uid) : "me";
      var all = {};
      try { all = JSON.parse(localStorage.getItem(LS_ALBUM) || "{}") || {}; } catch (e0) { all = {}; }
      var a = (all[key] && typeof all[key] === "object") ? all[key] : { main: "", items: [] };
      if (!Array.isArray(a.items)) a.items = [];
      if (a.items.length >= 9) return { ok: false, full: true, count: a.items.length };
      var id = "gv" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
      a.items.push({ id: id, src: dataUrl, cap: String(cap || "").slice(0, 40), at: Date.now(), likes: {} });
      if (!a.main) a.main = id;
      all[key] = a;
      localStorage.setItem(LS_ALBUM, JSON.stringify(all));
      try { if (window.__MXM120__ && typeof window.__MXM120__.render === "function") window.__MXM120__.render(); } catch (e1) { }
      return { ok: true, id: id, key: key, count: a.items.length };
    } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
  }
  function shareSnapshot() {
    return new Promise(function (resolve) {
      var room = getRoom(); if (!room || !room.__gv4Meta) { resolve({ ok: false, msg: "개러지를 찾지 못했어요" }); return; }
      var meta = room.__gv4Meta;
      snapshotRoom(room).then(function (url) {
        if (!url) { say("개러지 사진을 만들지 못했어요", "err"); rebuild(); resolve({ ok: false, msg: "snapshot_failed" }); return; }
        var cap = meta.isMe ? "내 SD 개러지" : (meta.name + "님 개러지 구경");
        var r = addPhotoToMyAlbum(url, cap);
        if (r.ok) {
          say("📸 사진첩에 개러지 사진을 공유했어요 — 내 사진첩 " + r.count + "장", "ok");
          toast("사진첩에 개러지 사진을 공유했어요", "ok");
        } else if (r.full) { say("사진첩이 가득 찼어요 — 최대 9장", "err"); }
        else { say("사진첩에 저장하지 못했어요", "err"); }
        rebuild();
        resolve(r);
      });
    });
  }

  /* ── 클릭 위임 ───────────────────────────────────────────────────────────── */
  document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-gv4-tab],[data-gv4-edit],[data-gv4-shop],[data-gv4-reset],[data-gv4-slot],[data-gv4-placed],[data-gv4-pick],[data-gv4-unplace],[data-gv4-buy],[data-gv4-buy-ok],[data-gv4-buy-cancel],[data-gv4-like],[data-gv4-share]") : null;
    if (!t) return;
    var room = t.closest("#p120-room.gv4"); if (!room) return;
    var hit = true;
    if (t.hasAttribute("data-gv4-tab")) { var tid = t.getAttribute("data-gv4-tab"); if (tid !== currentStateTheme()) selectTheme(tid); else hit = false; }
    else if (t.hasAttribute("data-gv4-edit")) toggleEdit();
    else if (t.hasAttribute("data-gv4-shop")) toggleShop();
    else if (t.hasAttribute("data-gv4-reset")) resetLayout();
    else if (t.hasAttribute("data-gv4-slot")) placeAt(t.getAttribute("data-gv4-slot"));
    else if (t.hasAttribute("data-gv4-placed")) pick(t.getAttribute("data-gv4-placed"));
    else if (t.hasAttribute("data-gv4-pick")) pick(t.getAttribute("data-gv4-pick"));
    else if (t.hasAttribute("data-gv4-unplace")) unplaceSel();
    else if (t.hasAttribute("data-gv4-buy")) { var b = t.getAttribute("data-gv4-buy").split(":"); openConfirm(b[0], b.slice(1).join(":")); }
    else if (t.hasAttribute("data-gv4-buy-ok")) doBuy();
    else if (t.hasAttribute("data-gv4-buy-cancel")) closeConfirm();
    else if (t.hasAttribute("data-gv4-like")) toggleCharm();
    else if (t.hasAttribute("data-gv4-share")) shareSnapshot();
    if (hit) { try { ev.preventDefault(); ev.stopPropagation(); } catch (e) { } }
  }, false);

  function currentStateTheme() { try { return stateFor(currentProfile().key, currentProfile().isMe).theme; } catch (e) { return "us_dream"; } }

  /* ── 관찰: #modal-root 변화 + 1초 폴백 ──────────────────────────────────── */
  var pend = 0;
  function schedule() {
    if (pend) return;
    pend = setTimeout(function () { pend = 0; try { ensureMounted(); } catch (e) { } }, 70);
  }
  try {
    var mo = new MutationObserver(function () { schedule(); });
    var mr = document.getElementById("modal-root") || document.body;
    mo.observe(mr, { childList: true, subtree: true });
  } catch (e) { }
  setInterval(function () { try { ensureMounted(); } catch (e) { } }, 1000);

  window.__GARAGE_V41__ = {
    version: VERSION,
    themes: THEMES, items: ITEMS, bikes: BIKES, lsKey: LS, slotOrder: SLOT_ORDER, exclude: EXCLUDE,
    slots: slotsFor, kindOf: itemKind, slotKind: slotKind,
    state: function (key, isMe) { return stateFor(key || currentProfile().key, isMe); },
    ui: function () { return { edit: UI.edit, sel: UI.sel, shop: UI.shop, confirm: UI.confirm, msg: UI.msg, msgKind: UI.msgKind, key: UI_KEY }; },
    toggleEdit: toggleEdit, toggleShop: toggleShop, pick: pick, placeAt: placeAt, unplaceSel: unplaceSel,
    setTheme: selectTheme, reset: resetLayout, openConfirm: openConfirm, closeConfirm: closeConfirm, buy: doBuy,
    charm: function (key) { return charmOf(key || currentProfile().key); }, toggleCharm: toggleCharm,
    share: shareSnapshot, snapshot: function () { var r = getRoom(); return r ? snapshotRoom(r) : Promise.resolve(""); },
    rpm: rpmNow, priceTable: function () { return { themes: THEMES.map(function (t) { return { id: t.id, key: t.key, name: t.full, rpm: t.price }; }), items: ITEMS.map(function (it) { return { id: it.id, name: it.name, rpm: it.price, kind: it.kind }; }) }; },
    mount: function () { return ensureMounted(true); },
    reload: function () { MEM = null; UI_KEY = ""; ensureMounted(true); return true; },
    profile: currentProfile,
    maxime: function () { var r = document.querySelector("#p120-room .gv4-maxime"); var im = r ? r.querySelector(".gv4-max-img") : null;
      return r ? { mode: r.getAttribute("data-gv4-max-mode"), sig: r.getAttribute("data-gv4-max-sig"), state: r.getAttribute("data-gv4-max-state"), label: r.getAttribute("aria-label"),
        src: im ? im.getAttribute("src") : "", nw: im ? im.naturalWidth : 0, nh: im ? im.naturalHeight : 0 } : null; },
    avatar: function () { return avatarNow(); },
    syncState: function () { return { v: SYNC.v, hooked: SYNC.hooked, signedIn: signedIn(), loadedFor: SYNC.loadedFor, lastLoadAt: SYNC.lastLoadAt, buying: SYNC.buying, pushing: SYNC.pushing, mateUid: SYNC.mateUid, mateLinked: SYNC.mateLoadedFor, errors: SYNC.errors, lastError: SYNC.lastError, lastOkAt: SYNC.lastOkAt, rev: (function () { var a = authApi(); return a ? revOf(a.uid) : null; })(), serverPriceTable: SYNC.priceTable }; },
    syncPull: function () { SYNC.loadedFor = ""; SYNC.lastLoadAt = 0; SYNC.failedAt = 0; SYNC.mateLoadedFor = ""; SYNC.mateAt = 0; SYNC.mateFailedAt = 0; return true; }
  };
  window.__GARAGE_V4__ = window.__GARAGE_V41__;
})();
