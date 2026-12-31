/* ═══════════════════════════════════════════════════════════════════════════════
 * v4.3.123 — 🏠 맥시미 멀티 개러지 v3.1 · 2.5D 프리미엄 디오라마 (garage_v3.js · 4.3.123-garage-v3.1)
 *   v4.3.123 미니 홈피의 「미니룸(맥시미 방)」(#p120-room)을 「멀티 개러지 v3」로 업그레이드한다.
 *   · 테마 3종 (🇺🇸 미국 드림 / 🇰🇷 한국 빌라 필로티 / 🇰🇷 동네 정비소) — 2.5D 디오라마 배경 WebP · 1탭 전환
 *   · 멀티 바이크 파킹 베이 1~3대 (보유 스쿠터 6종) — 접촉 그림자 + 바닥 반사 + 베이를 누르면 교체
 *   · 꾸미기 5슬롯 (공구함 · 게임기 · 소파 · 벽걸이 TV · 네온 무드등) — 2.5D 투명 누끼 WebP · ON/OFF
 *   · 맥시미 = 앱의 실제 장착 맥시미 그대로 (재생성 피규어 ✕)
 *       avatarMode "modular" → MODULAR_V1 파츠(재킷·헬멧·장갑·바지·신발·배달통…)를 장착 로드아웃으로
 *         ModularAvatar 합성 그대로 세우고, 샵에서 파츠를 바꾸면 개러지에도 실시간 반영
 *       avatarMode "figurine" → 앱 지도가 쓰는 완성 피규어 옆모습(assets/map_avatars/fig_*_side.webp)
 *     + 접촉 그림자 + 유리/필 말풍선
 *   로컬 데모 전용 — D1/서버 경제 테이블 무수정. 가격은 garage_items_proposal.json 제안값.
 *   기존 profile_1chon_v43120.js 는 무수정(덧붙이기만) — #p120-room 이 새로 그려질 때마다 자동으로 갈아끼운다.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var VERSION = "4.3.123-garage-v3.1";
  if (window.__GARAGE_V3__) return;

  function $(s, r) { try { return (r || document).querySelector(s); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function fmt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }

  /* ── 테마 3종 (1탭 전환 · 0원~RPM 제안 스펙) ─────────────────────────────── */
  var THEMES = [
    {
      id: "us_dream", flag: "flag_us.svg", name: "미국 드림", full: "미국 드림 개러지",
      bg: "bg_us_dream.webp", price: 0, priceTag: "기본 0", priceLabel: "기본 0 RPM",
      desc: "앰버 펜던트 조명 · 우드/메탈 툴월 · 다크 에폭시 반사 바닥 · 골든아워 창",
      slot: "theme"
    },
    {
      id: "kr_villa", flag: "flag_kr.svg", name: "한국 필로티", full: "한국 빌라 필로티 지하주차장",
      bg: "bg_kr_villa.webp", price: 800, priceTag: "800 RPM", priceLabel: "800 RPM",
      desc: "밝은 민트 에폭시 주차라인 P · 기둥 반사띠 · LED 형광등 · 엘리베이터 홀",
      slot: "theme"
    },
    {
      id: "kr_shop", flag: "flag_kr.svg", name: "동네 정비소", full: "동네 정비소 개러지",
      bg: "bg_kr_shop.webp", price: 1200, priceTag: "1,200 RPM", priceLabel: "1,200 RPM",
      desc: "반투명 철제 셔터 · 체커 밴드 타일 바닥 · 공구 보드 벽면 · 작업등 무드",
      slot: "theme"
    }
  ];

  /* ── 꾸미기 5슬롯 (RPM 제안가 · 2.5D 투명 누끼 WebP) ──────────────────────── */
  var ITEMS = [
    { id: "toolbox", name: "공구함", icon: "🧰", price: 0, priceLabel: "0 · 기본 포함", img: "furn_toolbox.webp", slot: "바닥 좌측 벽면" },
    { id: "arcade", name: "게임기", icon: "🕹️", price: 1800, priceLabel: "1,800 RPM", img: "furn_arcade.webp", slot: "바닥 좌측 앞" },
    { id: "sofa", name: "소파", icon: "🛋️", price: 1200, priceLabel: "1,200 RPM", img: "furn_sofa.webp", slot: "바닥 우측 앞" },
    { id: "tv", name: "벽걸이 TV", icon: "📺", price: 1500, priceLabel: "1,500 RPM", img: "furn_tv.webp", slot: "벽면 우측 상단" },
    { id: "neon", name: "네온 무드등", icon: "💡", price: 900, priceLabel: "900 RPM", img: "furn_neon.webp", slot: "벽면 중앙" }
  ];

  /* ── 보유 주력 스쿠터 6종 (modular/v1 side256 스프라이트) ─────────────────── */
  var BIKES = [
    { id: "mk_bike_pulse_white", name: "펄스 125 · 펄 화이트" },
    { id: "mk_bike_retro_mint", name: "레트로 민트" },
    { id: "mk_bike_cafe_amber", name: "카페 앰버" },
    { id: "mk_bike_trail_olive", name: "트레일 올리브" },
    { id: "mk_bike_adv_sand", name: "어드벤처 샌드" },
    { id: "mk_bike_maxi_obsidian", name: "맥시 옵시디언" }
  ];

  /* ── 실제 장착 맥시미 (앱 원본 아바타 · 생성 이미지 ✕) ──────────────────────
   *   modular → 지금 장착한 파츠(재킷·헬멧·장갑·바지·신발·배달통·거치대·물병거치대·바이크)
   *     그대로를 ModularAvatar.composePNG(장착 로드아웃)로 합성한다. 앱 지도·맥시미샵 무대와
   *     같은 스프라이트·같은 순서·같은 좌표라서, 샵에서 파츠를 바꾸면 여기도 바로 바뀐다.
   *     (톱5 신차 리페인트/짐대를 고른 바이크는 __SHOP_REPAINT115__.resolveUrl 결과 레이어를 쓴다.)
   *   figurine → 앱 지도 아바타와 같은 완성 피규어 옆모습(assets/map_avatars/fig_*_side.webp).
   */
  var MX_FIG_DIR = "assets/map_avatars/";
  var MX_FIG_DEF = "fig_01_m_pulse_white";
  var MX_KEYS = ["base", "bike", "box", "jacket", "helmet", "gloves", "pants", "shoes", "mount", "cupholder", "bluetooth"];
  var MX_DEF = { base: "mk_base_m01", bike: "mk_bike_pulse_white", box: "mk_box_black_hard", jacket: "mk_jacket_black_leather", helmet: "mk_helmet_black_openface", gloves: "mk_gloves_black_knit", pants: "mk_pants_cotton_cargo", shoes: "mk_shoes_black_sneakers", mount: "mk_mount_silver_clamp", cupholder: "mk_cup_black_cage", bluetooth: "" };
  var MX_LABEL = { jacket: "재킷", helmet: "헬멧", gloves: "장갑", pants: "바지", shoes: "신발", box: "배달통", bike: "바이크" };
  var MX_PX = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  var MX_COMPOSED_H = 340;                 // 합성 결과 이미지 세로 px (무대 표시 70px × 2배율 이상 선명)
  var MX_SRC = {};                         // sig → dataURL (크롭·축소 완료)
  var MX_PEND = {};                        // sig → [cb]

  function econSnapshot() {
    try { var E = window.ECON; if (E && typeof E.getState === "function") return E.getState() || null; } catch (e) { }
    return null;
  }
  function nameOfItems(st) {
    var out = {};
    try { var arr = (st && st.items) || []; for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id) out[arr[i].id] = arr[i].name || ""; } catch (e) { }
    return out;
  }

  /* 지금 장착 상태 → {mode, sig, src, loadout, parts, label} */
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
    for (var m = 0; m < ["bike", "jacket", "helmet", "gloves", "pants", "shoes"].length; m++) {
      var sk = ["bike", "jacket", "helmet", "gloves", "pants", "shoes"][m];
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

  /* 톱5 신차 리페인트·짐대가 걸린 바이크: 앱과 같은 레이어 순서로 1024 합성 (composePNG 와 동일 규칙) */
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

  /* 1024 합성 PNG → 내용 bounding box 로 잘라 MX_COMPOSED_H 높이로 축소 */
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
    return '<div class="gv3-maxime" data-gv3-max-mode="" data-gv3-max-sig="" data-gv3-max-state="pending">' +
      '<span class="gv3-max-sh" aria-hidden="true"></span>' +
      '<img class="gv3-max-img" src="' + MX_PX + '" alt="" draggable="false"></div>';
  }

  /* 남(1촌)의 개러지: 그 사람 프로필 카드의 맥시미(완성 피규어)에서 fig id 를 읽어 지도 아바타와 같은 옆모습 스프라이트를 세운다. */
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

  /* 무대의 맥시미를 지금 장착 상태로 맞춘다(바뀐 게 없으면 no-op). */
  function syncMaxime(room, meta) {
    var mx = room ? room.querySelector(".gv3-maxime") : null;
    if (!mx) return;
    var av = avatarFor(meta || room.__gv3Meta || null);
    var img = mx.querySelector(".gv3-max-img");
    if (!img) return;
    if (mx.getAttribute("data-gv3-max-sig") === av.sig && mx.getAttribute("data-gv3-max-state") !== "pending") return;
    mx.setAttribute("data-gv3-max-sig", av.sig);
    mx.setAttribute("data-gv3-max-mode", av.mode);
    mx.setAttribute("aria-label", av.label);
    img.setAttribute("alt", av.mode === "modular" ? "맥시미 실제 장착" : "맥시미");
    try {
      var fl = room.querySelector(".gv3-figline");
      if (fl && av.plate) {
        var ft = av.plate + (av.mode === "figurine" ? " · 맥시미는 지도 아바타와 같은 모습" : " · 맥시미는 실제 장착한 모습 그대로");
        if (fl.textContent !== ft) fl.textContent = ft;
      }
    } catch (eF) { }
    function apply(src, state) {
      if (mx.getAttribute("data-gv3-max-sig") !== av.sig) return;      // 그새 또 바뀜 → 새 요청에 맡긴다
      if (src && img.getAttribute("src") !== src) img.setAttribute("src", src);
      mx.setAttribute("data-gv3-max-state", state);
    }
    if (av.mode === "figurine") { apply(av.src, "ready"); return; }
    mx.setAttribute("data-gv3-max-state", "pending");
    composeMaxime(av, function (url) {
      if (url) { apply(url, "ready"); return; }
      // 합성 실패(스프라이트 로드 실패 등) → 앱 지도 아바타 피규어로 폴백
      apply(MX_FIG_DIR + (av.fig || MX_FIG_DEF) + "_side.webp", "fallback");
    });
  }

  var LS = "rider_gv2_state_v1";
  var DEF = { theme: "us_dream", count: 3, bays: [0, 1, 5], furn: { toolbox: 1, arcade: 1, sofa: 1, tv: 1, neon: 1 } };
  var MEM = null;

  function loadAll() {
    if (MEM && typeof MEM === "object") return MEM;
    try { var s = localStorage.getItem(LS); var j = s ? JSON.parse(s) : null; MEM = (j && typeof j === "object") ? j : {}; }
    catch (e) { MEM = {}; }
    return MEM;
  }
  function saveAll() { try { localStorage.setItem(LS, JSON.stringify(MEM || {})); } catch (e) { } }

  function themeById(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i]; return THEMES[0]; }
  function itemById(id) { for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i]; return null; }

  function normState(s) {
    s = (s && typeof s === "object") ? s : {};
    var th = themeById(s.theme);
    var count = (s.count === 1 || s.count === 2 || s.count === 3) ? s.count : DEF.count;
    var bays = [0, 0, 0];
    var src = Array.isArray(s.bays) ? s.bays : [];
    for (var i = 0; i < 3; i++) {
      var v = parseInt(src[i], 10);
      bays[i] = (v >= 0 && v < BIKES.length) ? v : DEF.bays[i];
    }
    // 활성 베이끼리 같은 바이크가 겹치지 않게 보정
    for (var a = 0; a < 3; a++) {
      for (var b = 0; b < a; b++) {
        if (b < count && a < count && bays[a] === bays[b]) bays[a] = (bays[b] + 1 + a) % BIKES.length;
      }
    }
    var furn = {};
    ITEMS.forEach(function (it) {
      var f = (s.furn && typeof s.furn === "object") ? s.furn[it.id] : undefined;
      furn[it.id] = (f === undefined || f === null) ? !!DEF.furn[it.id] : !!f;
    });
    return { theme: th.id, count: count, bays: bays, furn: furn };
  }
  function stateFor(key) { var all = loadAll(); return normState(all[key]); }
  function writeState(key, st) { var all = loadAll(); all[key] = st; saveAll(); }

  /* ── 지금 열려 있는 미니홈피 (미니홈피 모듈과는 DOM 계약만으로 연결 — 모듈 전역 무참조) ── */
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
    return { key: key, isMe: isMe, name: name };
  }

  function isDelivery() {
    try {
      if (document.documentElement.dataset.riderMode === "delivery") return true;
      if (window.DualMode77 && typeof window.DualMode77.mode === "function") return window.DualMode77.mode() === "delivery";
    } catch (e) { }
    return false;
  }

  /* ── #p120-room 원본(미니룸)에서 메타 읽기 ───────────────────────────────── */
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

  /* ── 렌더 ────────────────────────────────────────────────────────────────── */
  function tabsHTML(cur, editable) {
    return THEMES.map(function (t) {
      var sel = t.id === cur;
      return '<button class="gv3-tab' + (sel ? " is-on" : "") + '" type="button" role="tab" aria-selected="' + (sel ? "true" : "false") + '" data-gv3-tab="' + t.id + '"' + (editable ? "" : " disabled") + ' aria-label="' + esc(t.full) + ' 테마 — ' + esc(t.priceLabel) + '">' +
        '<img class="gv3-tab-flag" src="assets/garage_v3/' + t.flag + '" alt="" aria-hidden="true">' +
        '<span class="gv3-tab-tx"><b>' + esc(t.name) + '</b><small>' + esc(t.priceTag) + '</small></span></button>';
    }).join("");
  }

  function baysHTML(st, editable) {
    var out = "";
    for (var i = 0; i < st.count; i++) {
      var b = BIKES[st.bays[i]];
      out += '<button class="gv3-bay" type="button" data-gv3-bay="' + i + '"' + (editable ? "" : " disabled") +
        ' aria-label="' + (i + 1) + '번 베이 — ' + esc(b.name) + (editable ? ". 누르면 다음 바이크로 바꾸기" : "") + '">' +
        '<span class="gv3-bay-sh" aria-hidden="true"></span>' +
        '<span class="gv3-bay-refl" aria-hidden="true"><span class="gv3-bay-bike"><img src="assets/modular/v1/side256/bike/' + b.id + '.webp" alt=""></span></span>' +
        '<span class="gv3-bay-bike"><img src="assets/modular/v1/side256/bike/' + b.id + '.webp" alt="" draggable="false"></span>' +
        '</button>';
    }
    return out;
  }

  function furnHTML(st, editable) {
    var out = "";
    ITEMS.forEach(function (it) {
      if (!st.furn[it.id]) return;
      out += '<button class="gv3-furn gv3-furn-' + it.id + '" type="button" data-gv3-furn="' + it.id + '" aria-pressed="true"' + (editable ? "" : " disabled") +
        ' aria-label="' + esc(it.name) + ' — 놓여 있음' + (editable ? ". 누르면 치우기" : "") + '">' +
        '<img src="assets/garage_v3/' + it.img + '" alt="" draggable="false"></button>';
    });
    return out;
  }

  function chipsHTML(st) {
    return ITEMS.map(function (it) {
      var on = !!st.furn[it.id];
      return '<button class="gv3-chip' + (on ? " is-on" : "") + '" type="button" data-gv3-furn-toggle="' + it.id + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' + esc(it.name) + (on ? " 빼기" : " 놓기") + ' — ' + esc(it.priceLabel) + '">' +
        '<i aria-hidden="true">' + it.icon + '</i><span>' + esc(it.name) + '</span></button>';
    }).join("");
  }

  function build(room, meta) {
    var st = stateFor(meta.key);
    var th = themeById(st.theme);
    var editable = !!meta.isMe;
    var onNames = ITEMS.filter(function (it) { return st.furn[it.id]; }).map(function (it) { return it.name; });
    var roomAria = meta.name + "의 " + th.full + " — 바이크 " + st.count + "대 · 맥시미" + (onNames.length ? " · 꾸미기 " + onNames.join(", ") : "");
    var priceNote = "RPM 제안 · 테마 미국 드림 0 / 필로티 800 / 정비소 1,200 · 꾸미기 " +
      ITEMS.map(function (it) { return it.name + " " + (it.price ? fmt(it.price) : "0"); }).join(" · ");

    var ctrl = editable
      ? '<div class="gv3-ctrl">' +
          '<div class="gv3-ctrl-row">' +
            '<span class="gv3-ctrl-k">주차</span>' +
            '<div class="gv3-seg" role="group" aria-label="주차할 바이크 수">' +
              [1, 2, 3].map(function (n) {
                return '<button class="gv3-seg-b' + (st.count === n ? " is-on" : "") + '" type="button" data-gv3-count="' + n + '" aria-pressed="' + (st.count === n ? "true" : "false") + '" aria-label="바이크 ' + n + '대 주차">' + n + '대</button>';
              }).join("") +
            '</div>' +
          '</div>' +
          '<div class="gv3-ctrl-row gv3-ctrl-furn">' +
            '<span class="gv3-ctrl-k">꾸미기</span>' +
            '<div class="gv3-chips" role="group" aria-label="개러지 꾸미기 아이템">' + chipsHTML(st) + '</div>' +
          '</div>' +
          '<p class="gv3-price-note">' + esc(priceNote) + '</p>' +
        '</div>'
      : '<p class="gv3-readonly-note">' + esc(meta.name) + '님의 개러지 · 꾸미기는 본인 미니홈피에서만 바꿀 수 있어요</p>';

    room.className = "p120-room gv3";
    room.setAttribute("data-gv3-ver", VERSION);
    room.setAttribute("data-gv3-theme", th.id);
    room.setAttribute("data-gv3-count", String(st.count));
    room.setAttribute("data-gv3-isMe", editable ? "1" : "0");
    room.innerHTML =
      '<div class="p120-room-hd gv3-hd">' +
        '<b class="p120-room-t">멀티 개러지 <em>맥시미 차고</em></b>' +
        '<span class="p120-room-nm" aria-label="' + esc(meta.name) + '의 개러지">🏠 ' + esc(meta.name) + '</span>' +
        '<button class="p120-swim" type="button" data-p120-swim aria-label="파도타기 — 1촌의 1촌 미니홈피 구경">🌊 파도타기</button>' +
      '</div>' +
      '<div class="gv3-themebar" role="tablist" aria-label="개러지 테마">' + tabsHTML(th.id, editable) + '</div>' +
      '<div class="gv3-stage">' +
        '<div class="gv3-room gv3-th-' + th.id + '" role="img" aria-label="' + esc(roomAria) + '">' +
          '<img class="gv3-bg" src="assets/garage_v3/' + th.bg + '" alt="" draggable="false" aria-hidden="true">' +
          '<span class="gv3-glow" aria-hidden="true"></span>' +
          furnHTML(st, editable) +
          '<div class="gv3-bays" data-count="' + st.count + '">' + baysHTML(st, editable) + '</div>' +
          maximeHTML() +
          '<span class="gv3-say">' + esc(meta.say) + '</span>' +
          '<span class="gv3-vig" aria-hidden="true"></span>' +
        '</div>' +
      '</div>' +
      '<p class="gv3-tdesc"><img class="gv3-tdesc-flag" src="assets/garage_v3/' + th.flag + '" alt="" aria-hidden="true"><b>' + esc(th.full) + '</b> · ' + esc(th.desc) + '</p>' +
      '<p class="gv3-figline">' + esc(meta.plate) + ' · 맥시미는 실제 장착한 모습 그대로</p>' +
      ctrl;

    room.__gv3Meta = meta;
    try { syncMaxime(room, meta); } catch (e) { }
    return st;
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
    if (!room) return false;                        // 배달 모드 · 미니홈피 아님
    if (!force && room.querySelector(".gv3-stage") && room.getAttribute("data-gv3-ver") === VERSION) { try { syncMaxime(room, room.__gv3Meta || null); } catch (e) { } return false; }
    building = true;
    try {
      var prof = currentProfile();
      var meta = readMeta(room, prof);
      build(room, meta);
    } catch (e) { building = false; return false; }
    building = false;
    return true;
  }

  /* ── 상태 변경 ───────────────────────────────────────────────────────────── */
  function mutate(fn) {
    var prof = currentProfile();
    if (!prof.isMe) return false;
    var room = document.querySelector("#econ-profile-host #p115 #p120-room");
    if (!room || !room.__gv3Meta) return false;
    var st = stateFor(prof.key);
    var r = fn(st);
    writeState(prof.key, st);
    building = true;
    try { build(room, room.__gv3Meta); } catch (e) { }
    building = false;
    return r === undefined ? true : r;
  }

  function setTheme(id) {
    var t = themeById(id); if (!t || t.id !== id) return false;
    return mutate(function (st) { st.theme = t.id; return true; });
  }
  function setCount(n) {
    n = parseInt(n, 10); if (!(n >= 1 && n <= 3)) return false;
    return mutate(function (st) {
      st.count = n;
      // 활성 베이끼리 겹치지 않게
      for (var a = 0; a < n; a++) for (var b = 0; b < a; b++) if (st.bays[a] === st.bays[b]) st.bays[a] = (st.bays[b] + 1 + a) % BIKES.length;
      return true;
    });
  }
  function toggleFurn(id, want) {
    var it = itemById(id); if (!it) return false;
    return mutate(function (st) {
      st.furn[id] = (want === undefined || want === null) ? !st.furn[id] : !!want;
      return true;
    });
  }
  function cycleBay(i) {
    i = parseInt(i, 10); if (!(i >= 0 && i < 3)) return false;
    return mutate(function (st) {
      if (i >= st.count) return false;
      var used = {};
      for (var k = 0; k < 3; k++) if (k !== i && k < st.count) used[st.bays[k]] = 1;
      var cur = st.bays[i], nxt = cur;
      for (var s = 1; s <= BIKES.length; s++) {
        var cand = (cur + s) % BIKES.length;
        if (!used[cand]) { nxt = cand; break; }
      }
      st.bays[i] = nxt;
      return true;
    });
  }
  function reset() {
    return mutate(function (st) { st.theme = DEF.theme; st.count = DEF.count; st.bays = DEF.bays.slice(); var f = {}; ITEMS.forEach(function (it) { f[it.id] = !!DEF.furn[it.id]; }); st.furn = f; return true; });
  }

  /* ── 클릭 위임 ───────────────────────────────────────────────────────────── */
  document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-gv3-tab],[data-gv3-count],[data-gv3-furn-toggle],[data-gv3-furn],[data-gv3-bay]") : null;
    if (!t) return;
    var room = t.closest("#p120-room.gv3"); if (!room) return;
    if (t.disabled) return;
    var ok = false;
    if (t.hasAttribute("data-gv3-tab")) ok = setTheme(t.getAttribute("data-gv3-tab"));
    else if (t.hasAttribute("data-gv3-count")) ok = setCount(t.getAttribute("data-gv3-count"));
    else if (t.hasAttribute("data-gv3-furn-toggle")) ok = toggleFurn(t.getAttribute("data-gv3-furn-toggle"));
    else if (t.hasAttribute("data-gv3-furn")) ok = toggleFurn(t.getAttribute("data-gv3-furn"), false);
    else if (t.hasAttribute("data-gv3-bay")) ok = cycleBay(t.getAttribute("data-gv3-bay"));
    if (ok) { ev.preventDefault(); ev.stopPropagation(); }
  });

  /* ── 관찰: #modal-root 안의 변화 + 1초 폴백 ─────────────────────────────── */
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

  window.__GARAGE_V3__ = {
    version: VERSION,
    themes: THEMES, items: ITEMS, bikes: BIKES, defaults: DEF, lsKey: LS,
    state: function (key) { return stateFor(key || currentProfile().key); },
    setTheme: setTheme, setCount: setCount, toggleFurn: toggleFurn, cycleBay: cycleBay, reset: reset,
    mount: function () { return ensureMounted(true); },
    reload: function () { MEM = null; ensureMounted(true); return true; },
    profile: currentProfile,
    maxime: function () { var r = document.querySelector("#p120-room .gv3-maxime"); var im = r ? r.querySelector(".gv3-max-img") : null;
      return r ? { mode: r.getAttribute("data-gv3-max-mode"), sig: r.getAttribute("data-gv3-max-sig"), state: r.getAttribute("data-gv3-max-state"), label: r.getAttribute("aria-label"),
        src: im ? im.getAttribute("src") : "", nw: im ? im.naturalWidth : 0, nh: im ? im.naturalHeight : 0 } : null; },
    avatar: function () { return avatarNow(); },
    priceTable: function () { return { themes: THEMES.map(function (t) { return { id: t.id, name: t.full, rpm: t.price }; }), items: ITEMS.map(function (it) { return { id: it.id, name: it.name, rpm: it.price }; }) }; }
  };
})();
