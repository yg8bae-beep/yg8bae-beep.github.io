/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.115 — 맥시미샵 「배달 Top 5 리페인트 20색 · 슬라이드 짐대 5대」 카탈로그 연결 드롭인
 *
 *   · 원본 rider/ 파일 수정 0 — 이 모듈 + 짝 CSS + 카탈로그 베이스 자산(20장)만 추가
 *   · v4.3.114 에서 정적 자산 + 매핑 JSON(repaint_catalog.v1.json)으로만 대기하던 25장을
 *     **실제 맥시미샵 카탈로그**에 등록하고, 바이크 카드 탭 → 「색상 · 짐대」 시트로 연결한다.
 *
 *   ① 카탈로그 등록: Top 5 바이크를 MODULAR_V1(stage/카드 레이어·bbox·boxDy) + ECON_ITEMS(샵 목록·구매) 에 주입
 *        - 가격·등급: catalog_patch.json suggested (legend 5200·6400·5055 / unique 4600·4500)
 *        - boxDy = repaint_catalog.box_anchor_px[1] − 641 (앵커 규격: anchors.rack_xy [226,641])
 *   ② 색상 시트(openPaintSheet 후킹): Top 5 바이크면 v4.3.114 마스크 듀오톤 시트 대신 이 시트를 연다
 *        - 순정 색상(무료): 출고 그대로
 *        - 사제 · 커스텀 도색(RPM): 실사진 리페인트 정적 WebP 4색
 *            레이싱 레드 180 RPM · 펄 화이트 120 RPM · 선셋 오렌지 180 RPM · 매트 블랙 120 RPM
 *          잠금 해제 → window.__MXM114__.spendRpm (v4.3.114 사제 도색 잠금 해제와 같은 원장·차감 경로)
 *          보유는 색 키 전역(5차종 공용) — 한 번 해제한 색은 5차종 모두에서 쓴다
 *   ③ 슬라이드 짐대 장착 토글(무료)
 *        - 순정 + 짐대  → rack_<id>.webp (출고색 + 실물 짐대 합성본, 그대로 표시)
 *        - 도색 + 짐대  → 리페인트 WebP 위에 짐대 픽셀만 합성(캔버스 1회 · 캐시)
 *                         짐대 픽셀 = rack_footprint_bbox 안에서 (rack webp ≠ stock 1024) 인 픽셀
 *        - 도색만      → <id>__<color>.webp
 *   ④ 무대 히어로(#fs-mod-hero 바이크 레이어)에 정적 WebP 반영 — v4.3.114 마스크 캔버스 도색보다 뒤에 실행되어 덮어쓴다.
 *        (cowl_masks 를 Top 5 에는 넣지 않으므로 v4.3.114 동적 도색은 이 5차종에서 아무것도 하지 않는다)
 * ═══════════════════════════════════════════════════════════════════════════════ */
import { ECON_ITEMS, ECON_ITEM_MAP } from "./economy.js";

(function () {
  "use strict";
  if (window.__SHOP_REPAINT115__ && window.__SHOP_REPAINT115__.version) return;

  var VERSION = "4.3.115";
  var LS = "rider_repaint115_v1";
  var CATALOG_URL = "assets/modular/v2/repaint/repaint_catalog.v1.json";
  var REPAINT_DIR = "assets/modular/v2/repaint/";
  var RACK_Y_BASE = 641; /* MODULAR_V1.anchors.rack_xy[1] — boxDy 기준선 */

  /* ── 색 팔레트 (매핑 JSON colors 와 같은 key·label·hex · RPM 가격은 v4.3.114 사제 도색 대역) ── */
  var COLORS = {
    red: { key: "red", label: "레이싱 레드", hex: "#E2363E", rpm: 180 },
    pearl_white: { key: "pearl_white", label: "펄 화이트", hex: "#F0F0EA", rpm: 120 },
    orange: { key: "orange", label: "선셋 오렌지", hex: "#F37A2C", rpm: 180 },
    matte_black: { key: "matte_black", label: "매트 블랙", hex: "#26282E", rpm: 120 }
  };
  var COLOR_ORDER = ["red", "pearl_white", "orange", "matte_black"];

  /* ── Top 5 메타 (catalog_patch.json suggested + repaint_catalog.v1.json 실측값의 폴백) ── */
  var BIKES = [
    { id: "mk_bike_tk_luxe_commuter_125", name: "펄 실버 럭셔리 125 커뮤터", stockColor: "펄 실버", rarity: "legend", price: 5200, gearTier: 6,
      bbox: [175, 392, 835, 887], rack_top_y: 554, footprint: [121, 554, 350, 700] },
    { id: "mk_bike_tk_sport_scooter_155", name: "매트 차콜 스포티 155 스쿠터", stockColor: "매트 차콜", rarity: "unique", price: 4600, gearTier: 5,
      bbox: [175, 441, 835, 887], rack_top_y: 522, footprint: [95, 522, 350, 700] },
    { id: "mk_bike_tp_flat_utility_125", name: "화이트 유틸 평바닥 125 유틸 스쿠터", stockColor: "화이트", rarity: "unique", price: 4500, gearTier: 5,
      bbox: [175, 430, 835, 887], rack_top_y: 549, footprint: [100, 549, 350, 700] },
    { id: "mk_bike_bv_urban_adv_scooter_400", name: "샌드 그레이 어반 어드벤처 400 스쿠터", stockColor: "샌드 그레이", rarity: "legend", price: 6400, gearTier: 6,
      bbox: [175, 456, 835, 887], rack_top_y: 536, footprint: [115, 536, 350, 700] },
    { id: "mk_bike_ev_swap_scooter_68", name: "화이트 민트 배터리교환 EV 스쿠터 68", stockColor: "화이트 민트", rarity: "legend", price: 5055, gearTier: 6,
      bbox: [175, 429, 835, 887], rack_top_y: 557, footprint: [125, 557, 350, 700] }
  ];
  var IDX = {};
  BIKES.forEach(function (b) { IDX[b.id] = b; });
  function isTop5(id) { return !!IDX[id]; }

  /* v43115-pre: 표시 이름 색상 동기화 */
  /* 출고색 형용사(예: 펄 실버)를 뺀 모델명 — 사제 색 선택 시 "<색상 라벨> <모델명>" 으로 표시 */
  function nameRest(b) {
    var nm = String(b.name || ""), p = String(b.stockColor || "");
    if (p && nm.indexOf(p) === 0) return nm.slice(p.length).replace(/^\s+/, "");
    return nm;
  }
  function displayName(id, colorKey) {
    var b = IDX[id];
    if (!b) return "";
    if (!colorKey || colorKey === "stock" || !COLORS[colorKey]) return b.name;
    return COLORS[colorKey].label + " " + nameRest(b);
  }

  var CAT = null; /* repaint_catalog.v1.json (fetch 완료 시) */

  /* ── 상태 ─────────────────────────────────────────────────────────────────── */
  function defState() { return { v: 1, owned: {}, byBike: {} }; }
  var S = (function () {
    try {
      var o = JSON.parse(localStorage.getItem(LS) || "null");
      if (o && o.v === 1) {
        o.owned = (o.owned && typeof o.owned === "object") ? o.owned : {};
        o.byBike = (o.byBike && typeof o.byBike === "object") ? o.byBike : {};
        return o;
      }
    } catch (e) {}
    return defState();
  })();
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }
  function choiceOf(id) {
    var c = S.byBike[id] || {};
    var color = (c.color && (c.color === "stock" || COLORS[c.color])) ? c.color : "stock";
    return { color: color, rack: !!c.rack };
  }
  function setChoice(id, patch) {
    var c = choiceOf(id);
    if (patch.color !== undefined) c.color = patch.color;
    if (patch.rack !== undefined) c.rack = !!patch.rack;
    S.byBike[id] = c;
    save();
    return c;
  }

  /* ── 경로 ─────────────────────────────────────────────────────────────────── */
  function stock256(id) { return "assets/modular/v1/side256/bike/" + id + ".webp"; }
  function stock1024(id) { return "assets/modular/v1/side/bike/" + id + ".webp"; }
  function layerFile(id, color) {
    try { var f = CAT.bikes[id].layers[color].file; if (f) return f; } catch (e) {}
    return REPAINT_DIR + id + "__" + color + ".webp";
  }
  function rackFile(id) {
    try { var f = CAT.bikes[id].rack.file; if (f) return f; } catch (e) {}
    return REPAINT_DIR + "rack_" + id + ".webp";
  }
  function footprintOf(id) {
    try { var fp = CAT.bikes[id].rack.rack_footprint_bbox; if (fp && fp.length === 4) return fp; } catch (e) {}
    return IDX[id].footprint;
  }
  function rackTopOf(id) {
    try { var y = CAT.bikes[id].rack.rack_top_y; if (typeof y === "number") return y; } catch (e) {}
    return IDX[id].rack_top_y;
  }

  /* 동기 URL (합성 필요 없을 때) — '' 이면 비동기 합성 필요 */
  function staticUrlFor(id, ch) {
    if (ch.color === "stock") return ch.rack ? rackFile(id) : stock256(id);
    return ch.rack ? "" : layerFile(id, ch.color);
  }

  /* ── 이미지 로더 · 짐대 픽셀 마스크 · 도색+짐대 합성 (캔버스 1024 · 1회 캐시) ───────────── */
  var imgCache = {}, maskCache = {}, compCache = {}, compPending = {};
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
  function readPixels(im, w, h) {
    var cv = document.createElement("canvas"); cv.width = w || 1024; cv.height = h || 1024;
    var cx = cv.getContext("2d", { willReadFrequently: true });
    cx.drawImage(im, 0, 0, cv.width, cv.height);
    return cx.getImageData(0, 0, cv.width, cv.height).data;
  }
  /* 짐대 픽셀 마스크: footprint bbox 안 & (rack≠stock 색차 >30 | stock 비어있음 | alpha 차 >60) */
  function rackMask(id) {
    if (maskCache[id]) return maskCache[id];
    maskCache[id] = Promise.all([loadImg(stock1024(id)), loadImg(rackFile(id))]).then(function (arr) {
      var stock = readPixels(arr[0], 1024, 1024), rack = readPixels(arr[1], 1024, 1024);
      var fp = footprintOf(id);
      var x0 = Math.max(0, fp[0] | 0), y0 = Math.max(0, fp[1] | 0);
      var x1 = Math.min(1024, fp[2] | 0), y1 = Math.min(1024, fp[3] | 0);
      var mask = new Uint8Array(1024 * 1024);
      var n = 0;
      for (var y = y0; y < y1; y += 1) {
        for (var x = x0; x < x1; x += 1) {
          var i = (y * 1024 + x) * 4;
          var ra = rack[i + 3], sa = stock[i + 3];
          if (ra <= 16) continue;
          var d = Math.abs(rack[i] - stock[i]);
          var d2 = Math.abs(rack[i + 1] - stock[i + 1]);
          var d3 = Math.abs(rack[i + 2] - stock[i + 2]);
          if (d2 > d) d = d2; if (d3 > d) d = d3;
          if (d > 30 || sa < 16 || Math.abs(ra - sa) > 60) { mask[y * 1024 + x] = 1; n += 1; }
        }
      }
      return { mask: mask, count: n, bbox: [x0, y0, x1, y1] };
    });
    return maskCache[id];
  }
  /* 도색 리페인트 + 짐대 → blob URL (1024 PNG) */
  function composeColorRack(id, color) {
    var key = id + "|" + color;
    if (compCache[key]) return Promise.resolve(compCache[key]);
    if (compPending[key]) return compPending[key];
    compPending[key] = Promise.all([loadImg(layerFile(id, color)), loadImg(rackFile(id)), rackMask(id)]).then(function (arr) {
      var repaint = arr[0], rack = arr[1], mk = arr[2];
      try {
        var cv = document.createElement("canvas"); cv.width = 1024; cv.height = 1024;
        var cx = cv.getContext("2d", { willReadFrequently: true });
        cx.drawImage(repaint, 0, 0, 1024, 1024);
        /* 짐대 픽셀만 남긴 레이어 캔버스 */
        var rc = document.createElement("canvas"); rc.width = 1024; rc.height = 1024;
        var rx = rc.getContext("2d", { willReadFrequently: true });
        rx.drawImage(rack, 0, 0, 1024, 1024);
        var rid = rx.getImageData(0, 0, 1024, 1024);
        var rd = rid.data, mask = mk.mask;
        for (var i = 0, n = mask.length; i < n; i += 1) {
          if (!mask[i]) { rd[i * 4 + 3] = 0; }
        }
        rx.putImageData(rid, 0, 0);
        cx.drawImage(rc, 0, 0);
        return new Promise(function (resolve) {
          try {
            cv.toBlob(function (bl) {
              var u = bl ? URL.createObjectURL(bl) : cv.toDataURL("image/png");
              compCache[key] = u; delete compPending[key]; resolve(u);
            }, "image/png");
          } catch (e2) { delete compPending[key]; resolve(""); }
        });
      } catch (e) { delete compPending[key]; resolve(""); }
    }, function () { delete compPending[key]; return ""; });
    return compPending[key];
  }
  /* 어떤 선택이든 최종 이미지 URL (비동기) */
  function resolveUrl(id, ch) {
    var u = staticUrlFor(id, ch || choiceOf(id));
    if (u) {
      /* 합성이던 캐시가 있으면 그걸 우선 */
      return Promise.resolve(u);
    }
    return composeColorRack(id, ch.color);
  }

  /* ── ① 카탈로그 등록 (MODULAR_V1 + ECON_ITEMS) ────────────────────────────────── */
  function injectCatalog() {
    var M = window.MODULAR_V1;
    if (!M || !M.items) return false;
    if (M.__mxr115Injected) return true;
    var slot = null;
    for (var i = 0; i < (M.slots || []).length; i += 1) if (M.slots[i].key === "bike") { slot = M.slots[i]; break; }
    BIKES.forEach(function (b) {
      var c = (CAT && CAT.bikes && CAT.bikes[b.id]) ? CAT.bikes[b.id] : null;
      var bbox = (c && c.stock_png_bbox && c.stock_png_bbox.length === 4) ? c.stock_png_bbox.slice() : b.bbox.slice();
      if (!M.items[b.id]) {
        M.items[b.id] = {
          slot: "bike",
          layer: "assets/modular/v1/side/bike/" + b.id + ".webp",
          layer256: "assets/modular/v1/side256/bike/" + b.id + ".webp",
          thumb: "assets/modular/v1/thumbs/" + b.id + ".webp",
          thumbItem: "assets/modular/v1/thumbs_item/" + b.id + ".webp",
          bbox: bbox
        };
      } else if (bbox) {
        M.items[b.id].bbox = bbox;
      }
      if (slot && slot.items.indexOf(b.id) < 0) slot.items.push(b.id);
      /* boxDy: 짐대 상단 y(= box_anchor_px[1]) − 기준선 641 → 박스 하단이 짐대 상판에 얹힌다 */
      var boxAnchorY = (c && c.box_anchor_px) ? c.box_anchor_px[1] : b.rack_top_y;
      if (M.boxOffsetByBikeDy) M.boxOffsetByBikeDy[b.id] = (+boxAnchorY) - RACK_Y_BASE;
      if (M.bikeGround && !M.bikeGround[b.id]) M.bikeGround[b.id] = { x: 505, y: 885 };
      if (M.gripOffsetByBike && !M.gripOffsetByBike[b.id]) M.gripOffsetByBike[b.id] = [0, 0];
      if (M.mountOffsetByBike && !M.mountOffsetByBike[b.id]) M.mountOffsetByBike[b.id] = [0, 0];
      if (!ECON_ITEM_MAP[b.id]) {
        var item = { id: b.id, type: "bike", name: (c && c.name) || b.name, rarity: b.rarity, price: b.price, gearTier: b.gearTier };
        ECON_ITEMS.push(item);
        ECON_ITEM_MAP[b.id] = item;
      }
    });
    M.__mxr115Injected = true;
    return true;
  }

  function loadCatalogJson() {
    try {
      fetch(CATALOG_URL, { cache: "force-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.bikes) return;
        CAT = j;
        /* JSON 실측값 재적용 (bbox·boxDy) — 이미 주입된 항목도 JSON 기준으로 맞춘다 */
        injectCatalog();
      }).catch(function () {});
    } catch (e) {}
  }

  /* ── ② 색상 · 짐대 시트 ──────────────────────────────────────────────────────── */
  var sheetEl = null, sheetBike = "", confirmId = "";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function lockIco() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>'; }
  function rackIco() { return '<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h20l3 3"/><path d="M7 8v4"/><path d="M8 12l4 7"/><path d="M20 12l-4 7"/><rect x="3" y="5" width="21" height="3.4" rx="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.5" fill="currentColor" stroke="none"/></svg>'; }

  function colorName(k) { return k === "stock" ? "순정" : (COLORS[k] ? COLORS[k].label : k); }
  function colorHex(k) { return k === "stock" ? "" : (COLORS[k] ? COLORS[k].hex : ""); }

  function swHTML(key) {
    if (key === "stock") {
      return '<button class="mxr-sw" type="button" data-mxr-color="stock" aria-pressed="false" aria-label="순정 그대로 — 무료">' +
        '<span class="mxr-dot stock" aria-hidden="true"></span>' +
        '<span class="mxr-nm">순정 그대로</span>' +
        '<span class="mxr-tag">무료</span></button>';
    }
    var c = COLORS[key], owned = !!S.owned[key];
    var tag = owned ? '<span class="mxr-tag owned">보유</span>'
      : '<span class="mxr-tag lock">' + lockIco() + c.rpm + " RPM</span>";
    return '<button class="mxr-sw" type="button" data-mxr-color="' + key + '" aria-pressed="false" aria-label="' + esc(c.label) + (owned ? " — 보유" : " — " + c.rpm + " RPM 잠금 해제") + '">' +
      '<span class="mxr-dot" style="--mx-c:' + c.hex + '" aria-hidden="true"></span>' +
      '<span class="mxr-nm">' + esc(c.label) + '</span>' + tag + '</button>';
  }
  function factoryHTML(ch) {
    return swHTML("stock").replace('aria-pressed="false"', 'aria-pressed="' + (ch.color === "stock" ? "true" : "false") + '"')
      .replace('class="mxr-sw"', 'class="mxr-sw' + (ch.color === "stock" ? " on" : "") + '"');
  }
  function customHTML(ch) {
    return COLOR_ORDER.map(function (k) {
      var s = swHTML(k);
      if (ch.color === k) s = s.replace('class="mxr-sw"', 'class="mxr-sw on"').replace('aria-pressed="false"', 'aria-pressed="true"');
      return s;
    }).join("");
  }

  function sheetHTML(bikeId) {
    var b = IDX[bikeId];
    var ch = choiceOf(bikeId);
    return '' +
      '<div class="mxr" id="mxr" data-bike="' + esc(bikeId) + '">' +
        '<div class="mxr-top">' +
          '<div class="mxr-prev"><img id="mxr-prev-img" alt="" src="' + esc(stock256(bikeId)) + '"></div>' +
          '<div class="mxr-head">' +
            '<div class="mxr-name" id="mxr-name">' + esc(displayName(bikeId, ch.color)) + '</div>' +
            '<div class="mxr-cur"><i id="mxr-cur-dot" aria-hidden="true"></i><span>도색</span> <b id="mxr-cur-lbl">순정</b></div>' +
            '<div class="mxr-rackst" id="mxr-rackst">짐대 없음</div>' +
          '</div>' +
        '</div>' +
        '<button class="mxr-rack" id="mxr-rack" type="button" role="switch" aria-checked="false" aria-label="슬라이드 짐대 장착 — 무료">' +
          '<span class="mxr-rack-ic" aria-hidden="true">' + rackIco() + '</span>' +
          '<span class="mxr-rack-txt"><b>슬라이드 짐대 장착</b><small>실물 짐대 · 배달통 얹기 · 무료</small></span>' +
          '<i class="mxr-knob" aria-hidden="true"></i>' +
        '</button>' +
        '<section class="mxr-sec" data-mxr-sec="factory">' +
          '<div class="mxr-sec-h"><h3>순정 색상</h3><span class="mxr-badge free">무료</span><small>출고 그대로</small></div>' +
          '<div class="mxr-grid" id="mxr-factory">' + factoryHTML(ch) + '</div>' +
        '</section>' +
        '<section class="mxr-sec" data-mxr-sec="custom">' +
          '<div class="mxr-sec-h"><h3>사제 · 커스텀 도색</h3><span class="mxr-badge rpm">RPM</span><small>실사진 리페인트 4색</small></div>' +
          '<div class="mxr-grid" id="mxr-custom">' + customHTML(ch) + '</div>' +
        '</section>' +
        '<div class="mxr-foot">' +
          '<div class="mxr-confirm" id="mxr-confirm" hidden></div>' +
          '<div class="mxr-footrow">' +
            '<button class="mxr-btn ghost" type="button" id="mxr-close">닫기</button>' +
            '<button class="mxr-btn ghost" type="button" id="mxr-apply">적용</button>' +
            '<button class="mxr-btn gold" type="button" id="mxr-stage"></button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function refreshSheet() {
    if (!sheetEl || !document.body.contains(sheetEl)) return;
    var id = sheetBike, ch = choiceOf(id);
    var fEl = sheetEl.querySelector("#mxr-factory"); if (fEl) fEl.innerHTML = factoryHTML(ch);
    var cEl = sheetEl.querySelector("#mxr-custom"); if (cEl) cEl.innerHTML = customHTML(ch);
    var lbl = sheetEl.querySelector("#mxr-cur-lbl"); if (lbl) lbl.textContent = colorName(ch.color);
    var nmEl = sheetEl.querySelector("#mxr-name"); if (nmEl) nmEl.textContent = displayName(id, ch.color);
    var dot = sheetEl.querySelector("#mxr-cur-dot"); if (dot) dot.style.setProperty("--mx-sw", colorHex(ch.color) || "#8E96A4");
    var rst = sheetEl.querySelector("#mxr-rackst"); if (rst) rst.textContent = ch.rack ? "슬라이드 짐대 장착" : "짐대 없음";
    var rk = sheetEl.querySelector("#mxr-rack");
    if (rk) {
      rk.classList.toggle("on", ch.rack);
      rk.setAttribute("aria-checked", ch.rack ? "true" : "false");
    }
    /* 미리보기 이미지 */
    var pv = sheetEl.querySelector("#mxr-prev-img");
    if (pv) {
      var u = staticUrlFor(id, ch);
      if (u) { pv.src = u; pv.dataset.mxrPrev = "0"; }
      else {
        var key = id + "|" + ch.color + "|" + (ch.rack ? "1" : "0");
        pv.dataset.mxrPrev = key;
        composeColorRack(id, ch.color).then(function (url) {
          if (url && pv && document.body.contains(pv) && pv.dataset.mxrPrev === key && sheetBike === id) pv.src = url;
        });
      }
    }
    /* 잠금 해제 확인 바 */
    var cf = sheetEl.querySelector("#mxr-confirm");
    if (cf) {
      if (confirmId && !S.owned[confirmId]) {
        var c = COLORS[confirmId];
        var st = null; try { st = window.ECON.getState(); } catch (e) {}
        cf.hidden = false;
        cf.innerHTML = '<span>' + esc(c.label) + " · " + c.rpm + " RPM 잠금 해제<br><small>보유 " + (st ? (+st.rpm || 0).toLocaleString("ko-KR") : "-") + " RPM</small></span>" +
          '<button class="no" type="button" data-mxr-cancel>취소</button>' +
          '<button class="ok" type="button" data-mxr-unlock="' + esc(confirmId) + '">해제 · 적용</button>';
      } else { cf.hidden = true; cf.innerHTML = ""; }
    }
    /* 하단 단계 버튼(구매 · N RPM / 장착) — 시트가 열려 있는 동안 상점 시트는 DOM 에서 분리되므로
       액션바 DOM 대신 ECON 상태(보유·장착)로 판정한다 */
    var stBtn = sheetEl.querySelector("#mxr-stage");
    if (stBtn) {
      var stg = stageOf(id);
      if (stg === "buy") { stBtn.hidden = false; stBtn.dataset.mxrStage = "buy"; stBtn.textContent = "구매 · " + IDX[id].price.toLocaleString("ko-KR") + " RPM"; }
      else if (stg === "equip") { stBtn.hidden = false; stBtn.dataset.mxrStage = "equip"; stBtn.textContent = "장착"; }
      else { stBtn.hidden = true; stBtn.dataset.mxrStage = ""; }
    }
  }

  function ownedSet() {
    try { var st = window.ECON.getState(); return (st && st.ownedItems) || []; } catch (e) { return []; }
  }
  function stageOf(id) {
    var own = ownedSet();
    if (own.indexOf(id) < 0) return "buy";
    var eq = {};
    try { eq = (window.ECON.getState().equipped) || {}; } catch (e) {}
    if (eq.bike === id && eq.avatarMode === "modular") return "";
    return "equip";
  }

  function sheetOpts(bikeId) {
    return {
      title: "도색 · 짐대", desc: "", hideTopClose: false, topLabel: "닫기",
      sheetClass: "sheet-repaint115 sheet-bike-paint",
      body: sheetHTML(bikeId),
      onMount: function (el) {
        sheetEl = el;
        el.id = "mxr-sheet-host";
        el.addEventListener("click", onSheetClick, true);
        refreshSheet();
      },
      onClose: function () { sheetEl = null; confirmId = ""; }
    };
  }

  function toast(msg, type) { try { window.__rider.toast(msg, type || ""); } catch (e) {} }

  function onSheetClick(e) {
    var t = e.target; if (!t || !t.closest) return;
    var sw = t.closest("[data-mxr-color]");
    if (sw) {
      e.preventDefault(); e.stopPropagation();
      var id = sw.dataset.mxrColor;
      var free = (id === "stock") || !!S.owned[id];
      if (!free) { confirmId = id; refreshSheet(); return; }
      confirmId = "";
      setChoice(sheetBike, { color: id });
      refreshSheet(); applyHero();
      return;
    }
    if (t.closest("#mxr-rack")) {
      e.preventDefault(); e.stopPropagation();
      var ch = choiceOf(sheetBike);
      setChoice(sheetBike, { rack: !ch.rack });
      refreshSheet(); applyHero();
      return;
    }
    var unlock = t.closest("[data-mxr-unlock]");
    if (unlock) {
      e.preventDefault(); e.stopPropagation();
      var uid = unlock.dataset.mxrUnlock, c = COLORS[uid];
      if (!c) return;
      var sp = window.__MXM114__ && window.__MXM114__.spendRpm;
      var r = sp ? sp(c.rpm, "사제 리페인트 잠금 해제 · " + c.label) : { ok: false, msg: "RPM 차감을 할 수 없어요" };
      if (!r || !r.ok) { toast((r && r.msg) || "RPM이 부족해요", "err"); return; }
      S.owned[uid] = true; confirmId = "";
      setChoice(sheetBike, { color: uid });
      save(); refreshSheet(); applyHero();
      toast(c.label + " 도색 해제 · 적용했어요", "ok");
      return;
    }
    if (t.closest("[data-mxr-cancel]")) { e.preventDefault(); e.stopPropagation(); confirmId = ""; refreshSheet(); return; }
    if (t.closest("#mxr-apply")) {
      e.preventDefault(); e.stopPropagation();
      save(); applyHero();
      try { window.__rider.closeSheet(); } catch (e2) {}
      return;
    }
    if (t.closest("#mxr-close")) {
      e.preventDefault(); e.stopPropagation();
      save(); applyHero();
      try { window.__rider.closeSheet(); } catch (e3) {}
      return;
    }
    if (t.closest("#mxr-stage")) {
      e.preventDefault(); e.stopPropagation();
      var stg0 = t.closest("#mxr-stage").dataset.mxrStage || "";
      save(); applyHero();
      try { window.__rider.closeSheet(); } catch (e4) {}
      setTimeout(function () {
        if (stg0 === "buy" || stg0 === "equip") {
          var act = document.querySelector('#fs-actionbar [data-fs-act="' + stg0 + '"]');
          if (act) act.click();
        }
      }, 160);
      return;
    }
  }

  /* ── ③ 무대 히어로에 정적 WebP 반영 ───────────────────────────────────────────── */
  function bikeIdFromUrl(u) {
    var m = /(?:side256|side)\/bike\/(mk_bike_[a-z0-9_]+)\.webp/.exec(String(u || ""));
    return m ? m[1] : "";
  }
  function heroImg() { return document.querySelector('#fs-mod-hero [data-mk-layer="bike"]'); }
  function heroBikeId(img) {
    if (!img) return "";
    var id = img.getAttribute("data-mxr115-bike") || "";
    if (id) return id;
    id = bikeIdFromUrl(img.getAttribute("data-mx-orig") || "") || bikeIdFromUrl(img.getAttribute("src") || "");
    if (id) return id;
    var stage = document.getElementById("fs-stage");
    var lo = (stage && stage.dataset && stage.dataset.mkLoadout) || "";
    return lo.split("|")[0] || "";
  }
  function setHero(img, id, url, key) {
    try { img.removeAttribute("data-mx-for"); } catch (e) {}
    if (img.style && img.style.filter) img.style.removeProperty("filter");
    img.removeAttribute("data-mk-paint");
    img.setAttribute("data-mx-orig", stock256(id));
    img.setAttribute("data-mxr115-bike", id);
    if ((img.getAttribute("src") || "") !== url) img.src = url;
    img.setAttribute("data-mxr115", key);
  }
  function applyHero() {
    syncCardNames();
    var img = heroImg(); if (!img) return;
    var id = heroBikeId(img);
    if (!isTop5(id)) return;
    var ch = choiceOf(id);
    var key = id + "|" + ch.color + "|" + (ch.rack ? "1" : "0");
    var u = staticUrlFor(id, ch);
    if (u) {
      if (img.getAttribute("data-mxr115") === key && (img.getAttribute("src") || "") === u) { syncChip(id, ch); return; }
      setHero(img, id, u, key);
    } else {
      if (img.getAttribute("data-mxr115") === key) { syncChip(id, ch); return; }
      img.setAttribute("data-mxr115", key + "|pending");
      img.setAttribute("data-mxr115-bike", id);
      composeColorRack(id, ch.color).then(function (url) {
        if (!url) return;
        var cur = heroImg();
        if (cur && cur === img && img.isConnected && img.getAttribute("data-mxr115") === key + "|pending") setHero(img, id, url, key);
      });
    }
    syncChip(id, ch);
  }
  /* 무대 히어로(#fs-hero-name)의 이름 텍스트(칩 제외)를 선택 색상에 맞춘다 */
  /* 이름이 길어 한 줄을 넘치면 data-mxr115-fit=1 → CSS 가 글씨만 13px 로 줄여 전부 보이게 (잘림 0) */
  function fitHeroName(h) {
    if (h.hasAttribute("data-mxr115-fit")) return;
    if (h.scrollWidth > h.clientWidth + 1) h.setAttribute("data-mxr115-fit", "1");
  }
  function syncHeroName(id, ch) {
    var h = document.getElementById("fs-hero-name");
    if (!h) return;
    var want = displayName(id, ch.color);
    var tn = null;
    for (var i = 0; i < h.childNodes.length; i += 1) {
      if (h.childNodes[i].nodeType === 3 && h.childNodes[i].nodeValue.trim()) { tn = h.childNodes[i]; break; }
    }
    var cur = "";
    if (tn) cur = tn.nodeValue.trim();
    else { var ex = h.querySelector("[data-mxr115-name]"); cur = ex ? ex.textContent.trim() : ""; }
    if (cur !== want) {
      h.removeAttribute("data-mxr115-fit");
      if (tn) tn.nodeValue = want;
      else {
        var tx = h.querySelector("[data-mxr115-name]");
        if (tx) tx.textContent = want;
        else {
          tx = document.createElement("span");
          tx.setAttribute("data-mxr115-name", "1");
          tx.textContent = want;
          h.appendChild(tx);
        }
      }
      h.setAttribute("data-mxr115-nm", id + "|" + (ch.color || "stock"));
    }
    fitHeroName(h);
  }
  /* 상점 목록 카드(.fs-nm)도 선택 색상 이름으로 (재렌더 되면 applyHero 틱이 다시 맞춘다) */
  function syncCardNames() {
    var grid = document.getElementById("fs-grid");
    if (!grid) return;
    for (var i = 0; i < BIKES.length; i += 1) {
      var b = BIKES[i];
      var card = grid.querySelector('.fs-card[data-fs-card="' + b.id + '"]');
      if (!card) continue;
      var nm = card.querySelector(".fs-nm");
      if (!nm) continue;
      var want = displayName(b.id, choiceOf(b.id).color);
      if (nm.textContent !== want) nm.textContent = want;
      if (card.getAttribute("aria-label") !== want) card.setAttribute("aria-label", want);
    }
  }
  function syncChip(id, ch) {
    syncHeroName(id, ch);
    /* #bp-hero-chip 은 v4.3.114(shop_ux) updateChip 이 매 apply 마다 자기 상태(전역 도색)로 덮어쓴다.
       Top 5 에서는 그 요소의 id 를 떼어(v4.3.114 가 못 찾게) 이 모듈이 직접 관리한다 */
    var chip = document.getElementById("bp-hero-chip") || document.querySelector('#fs-hero-name [data-mx-chip115]');
    if (!chip) return;
    if (chip.id === "bp-hero-chip") { chip.removeAttribute("id"); chip.setAttribute("data-mx-chip115", "1"); }
    var on = ch.color !== "stock" || ch.rack;
    var lbl = colorName(ch.color) + (ch.rack ? " · 짐대" : "");
    var hx = colorHex(ch.color) || (ch.rack ? "#8E96A4" : "");
    if (chip.dataset.mxrLabel === lbl && chip.classList.contains("on") === on) return;
    chip.classList.toggle("on", on);
    chip.innerHTML = '<i aria-hidden="true"' + (hx ? ' style="--bp-sw:' + hx + '"' : "") + "></i>" + esc(lbl);
    chip.setAttribute("aria-label", "도색 " + lbl);
    chip.dataset.mxrLabel = lbl;
  }

  /* ── ④ openSheet 후킹: v4.3.114 색상 시트가 Top 5 바이크면 이 시트로 교체 ────────── */
  function installOpenSheetHook() {
    var R = window.__rider;
    if (!R || typeof R.openSheet !== "function") return false;
    if (R.openSheet.__mxr115) return true;
    var orig = R.openSheet;
    var wrapped = function (opts) {
      try {
        if (opts && typeof opts.sheetClass === "string" && opts.sheetClass.indexOf("sheet-bike-paint") >= 0 && typeof opts.body === "string") {
          var m = /data-bike="(mk_bike_[a-z0-9_]+)"/.exec(opts.body);
          if (m && isTop5(m[1])) { sheetBike = m[1]; confirmId = ""; return orig.call(R, sheetOpts(m[1])); }
        }
      } catch (e) {}
      return orig.call(R, opts);
    };
    wrapped.__mxr115 = true;
    R.openSheet = wrapped;
    return true;
  }

  /* ── ⑤ 부팅 ─────────────────────────────────────────────────────────────────── */
  function boot() {
    injectCatalog();
    loadCatalogJson();
    var tries = 0;
    (function waitHook() {
      if (installOpenSheetHook()) return;
      tries += 1; if (tries < 40) setTimeout(waitHook, 150);
    })();
    try {
      var mr = document.getElementById("modal-root") || document.body;
      new MutationObserver(function () {
        if (applyRaf) return;
        applyRaf = (window.requestAnimationFrame || setTimeout)(function () { applyRaf = 0; try { applyHero(); } catch (e) {} });
      }).observe(mr, { childList: true, subtree: true });
    } catch (e0) {}
    setInterval(function () { try { applyHero(); } catch (e1) {} }, 600);
    try { applyHero(); } catch (e2) {}
  }
  var applyRaf = 0;

  window.__SHOP_REPAINT115__ = {
    version: VERSION,
    bikes: function () { return BIKES.map(function (b) { return b.id; }); },
    colors: function () { return COLOR_ORDER.map(function (k) { return Object.assign({ stock: false }, COLORS[k]); }); },
    state: function () { return S; },
    choiceOf: choiceOf,
    setChoice: setChoice,
    catalog: function () { return CAT; },
    layerFile: layerFile,
    rackFile: rackFile,
    staticUrlFor: staticUrlFor,
    resolveUrl: resolveUrl,
    composeColorRack: composeColorRack,
    rackMask: rackMask,
    applyHero: applyHero,
    isTop5: isTop5,
    displayName: displayName,
    nameRest: function (id) { return IDX[id] ? nameRest(IDX[id]) : ""; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
