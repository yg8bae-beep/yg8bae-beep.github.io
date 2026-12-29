/* ═══════════════════════════════════════════════════════════════════════════════
 * v4.3.90 — 모듈형 자유조합 합성 엔진 (사이드뷰 · 클라이언트 전용 · 0원 출혈 0)
 *   · 무대 스테이지: <img> 6장 스택(1024 WebP) — 카드 탭 즉시 교체(동기, 모달 0)
 *   · 지도 92px: 장착 변경 시 1회만 184×184 오프스크린 Canvas 합성 → toBlob ObjectURL LRU 24
 *   · 지도 핀은 <img> 1장만(주행 중 재합성 0) — 핀 점 = 선택 바이크 접지 중심(ground)을 92px 앵커(46,83.375)에 정렬
 *   · 신규 Worker 엔드포인트 0 · 신규 재화 0 · 서버 이미지 생성 0(정적 WebP만)
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var LRU_MAX = 24;
  var MAP_SIZE = 184; /* 92px @2x */
  var MAP_ANCHOR = { x: 46, y: 83.375 }; /* .mk-ava 92px 박스의 핀 점(앵커) */
  /* v4.3.96: 12부위 z순서 (shadow → box → bike → mount → cupholder → base → pants → shoes → jacket → gloves → helmet) */
  /* v4.3.106: bluetooth(z=51) 추가 — 헬멧 위 인터콤 */
  var LAYER_ORDER = ["box", "bike", "mount", "cupholder", "base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"];
  /* v4.3.113 #61: 운송수단 차량(car) — 카트라이더 스타일로 머리(헬멧)만 차체 위에 올린다.
   *   · 이륜(ice)/전기(ev): 자동차 아이템 0건 · 예전에 장착한 자동차는 기본 바이크(mk_bike_pulse_white)로 폴백
   *   · 차량(car): 차체 + 머리(헬멧·블루투스)만 합성 — 몸통·다리·배달통·거치대 0px
   *   · 좌표계 1024×1024 · 헤드 기준점(오픈페이스 헬멧 실측): 중심 x 484.5 · 하단 y 432 */
  var MK_CAR_IDS = { mk_bike_car_kei_mint: 1, mk_bike_car_sedan_pearl: 1, mk_bike_car_suv_charcoal: 1 };
  var MK_CAR_FALLBACK = "mk_bike_car_kei_mint";
  var MK_BIKE_FALLBACK = "mk_bike_pulse_white";
  var MK_DEF_HELMET = "mk_helmet_black_openface";
  var MK_HEAD_REF = { cx: 484.5, bottom: 432 };
  /* 차체별 헤드 앵커(1024 좌표) — cx: 머리 중심 x(차체 중앙에서 살짝 뒤) · baseY: 헬멧 하단이 닿는 지붕선(약 8px 잠김) · scale: 카트라이더 머리 비율 */
  /* v4.3.113 #61 SD 미니카 3종 지붕 오픈 틈 실측 앵커 (sd_cars_meta.json) */
  var MK_CAR_HEAD = {
    mk_bike_car_kei_mint: { cx: 470, baseY: 478, scale: 1.25 },
    mk_bike_car_sedan_pearl: { cx: 540, baseY: 536, scale: 1.25 },
    mk_bike_car_suv_charcoal: { cx: 500, baseY: 447, scale: 1.25 }
  };
  /* v4.3.113 #61: 온전한 '얼굴+헬멧' 머리 — 얼굴·머리카락이 든 베이스(mk_base_m01)를
   *   헬멧과 같은 변환으로 아래에 깔고, 목·어깨(베이스 몸통)는 타원으로 잘라낸다(1024 좌표) */
  var MK_CAR_BASE = "mk_base_m01";
  var MK_CAR_HEAD_CLIP = { cx: 490, cy: 300, rx: 150, ry: 118 };
  var MK_CAR_HEAD_CLIP_CSS = "ellipse(14.648% 11.523% at 47.852% 29.297%)";
  function isCarBike(id) { return !!(id && MK_CAR_IDS[id]); }
  function vehicleTypeNow() {
    try {
      var st = window.__rider && window.__rider.state && window.__rider.state.settings;
      if (st) { if (st.vehicleType === "car" || st.deliveryVehicle === "car") return "car"; if (st.vehicleType === "ev") return "ev"; }
    } catch (e) {}
    try {
      var ls = JSON.parse(localStorage.getItem("rider_settings_v2") || "{}") || {};
      if (ls.vehicleType === "car" || ls.deliveryVehicle === "car") return "car";
      if (ls.vehicleType === "ev") return "ev";
    } catch (e) {}
    return "ice";
  }
  /* 1024 좌표: 스케일된 헬멧 이미지 좌상단/크기 + 헬멧 꼭대기(top) — 차체별로 헬멧 하단이 지붕선(baseY)에 닿는다 */
  function carHeadGeom(bikeId, helmetId) {
    var a = MK_CAR_HEAD[bikeId];
    if (!a) return null;
    var o = itemOf(helmetId || MK_DEF_HELMET);
    var bottom = (o && o.bbox && o.bbox.length === 4) ? Number(o.bbox[3]) : MK_HEAD_REF.bottom;
    if (!isFinite(bottom)) bottom = MK_HEAD_REF.bottom;
    var topBbox = (o && o.bbox && o.bbox.length === 4) ? Number(o.bbox[1]) : 198;
    var s = Number(a.scale) || 1;
    return { cx: a.cx, baseY: a.baseY, scale: s, bottom: bottom,
      x: a.cx - MK_HEAD_REF.cx * s, y: a.baseY - bottom * s, size: 1024 * s,
      top: a.baseY + s * (topBbox - bottom) };
  }
  var layerRecs = {}; /* src -> {img, ok, err, waiters[]} */
  var urlLRU = new Map(); /* key -> {url, at} */
  var pending = {}; /* key -> [resolve...] */
  var onReadyFn = null;
  var st = { compose: 0, hit: 0, miss: 0, evict: 0, revoke: 0, fallback: 0, lastMs: 0, png: 0 };

  function C() {
    try { return (typeof window !== "undefined" && window.MODULAR_V1) || null; } catch (e) { return null; }
  }
  function itemOf(id) { var c = C(); return (c && id && c.items && c.items[id]) || null; }
  function layerOf(id, small) {
    var o = itemOf(id);
    if (!o) return "";
    return small ? (o.layer256 || o.layer) : (o.layer || o.layer256);
  }
  function shadowOf(small) {
    var c = C();
    if (!c) return "";
    return small ? (c.shadow.layer256 || c.shadow.layer) : (c.shadow.layer || c.shadow.layer256);
  }
  function hasHandlebar(bikeId) { try { var c = C(); return !(c && c.hasHandlebar && c.hasHandlebar[bikeId] === false); } catch (e) { return true; } }
  /* v4.3.106: 핸들바 없는 탈것(경차·세단·SUV)은 mount·cupholder 레이어 비노출 */
  /* v4.3.113 #61: 운송수단별 합성 정규화 —
   *   · 차량(car): 차체(자동차 3종) + 머리(헬멧·블루투스)만 — 라이더 몸통·다리·배달통·거치대 0px
   *   · 이륜/전기(ice·ev): 자동차가 남아 있으면 기본 바이크로 폴백(깨짐 0) */
  function effLoadout(l) {
    l = l || {};
    var o = {}, vt = vehicleTypeNow(), i, k;
    for (i = 0; i < LAYER_ORDER.length; i += 1) { k = LAYER_ORDER[i]; o[k] = l[k]; }
    if (l.paint !== undefined) o.paint = l.paint;
    if (vt === "car") {
      if (!isCarBike(o.bike)) o.bike = MK_CAR_FALLBACK;
      o.box = null; o.mount = null; o.cupholder = null; o.base = null; o.pants = null; o.shoes = null; o.jacket = null; o.gloves = null;
      if (!o.helmet) o.helmet = MK_DEF_HELMET;
      o.paint = "";
      o.carHead = 1;
      return o;
    }
    if (isCarBike(o.bike)) o.bike = MK_BIKE_FALLBACK;
    if (!hasHandlebar(o.bike)) { o.mount = null; o.cupholder = null; }
    return o;
  }
  function boxDy(bikeId) {
    var c = C();
    var v = c && c.boxOffsetByBikeDy ? Number(c.boxOffsetByBikeDy[bikeId]) : 0;
    return isFinite(v) ? v : 0;
  }
  function groundOf(bikeId) {
    var c = C();
    var g = c && c.bikeGround ? c.bikeGround[bikeId] : null;
    return g ? { x: Number(g.x) || 505, y: Number(g.y) || 887 } : { x: 505, y: 887 };
  }
  /* v4.3.96: 거치대·물병거치대 = grip_xy(bike) − [578,537] 오프셋 (다른 바이크에서도 핸들바에 붙는다) */
  function gripOff(bikeId) {
    var c = C();
    var a = c && c.gripOffsetByBike ? c.gripOffsetByBike[bikeId] : null;
    if (!a || a.length < 2) return [0, 0];
    return [Number(a[0]) || 0, Number(a[1]) || 0];
  }
  /* v4.3.97: 거치대(mount) 차종별 실차 앵커 오프셋 — 미등록 바이크는 gripOff 로 폴백 */
  function mountOff(bikeId) {
    var c = C();
    var a = c && c.mountOffsetByBike ? c.mountOffsetByBike[bikeId] : null;
    if (!a || a.length < 2) return gripOff(bikeId);
    return [Number(a[0]) || 0, Number(a[1]) || 0];
  }
  function headTopY(loadout) {
    var best = 9999;
    var l = effLoadout(loadout || {});
    if (l.carHead) {
      var cg0 = carHeadGeom(l.bike, l.helmet);
      if (cg0 && isFinite(cg0.top)) return cg0.top;
    }
    for (var i = 0; i < LAYER_ORDER.length; i += 1) {
      var o = itemOf(l[LAYER_ORDER[i]]);
      if (o && o.bbox && o.bbox.length === 4 && o.bbox[1] < best) best = o.bbox[1];
    }
    return best === 9999 ? 146 : best;
  }
  /* 이름표(headPx)용: 62px 기준 "바닥에서 머리 꼭대기까지" — tour-ui avatarHeadPx 가 ×92/62 로 환산한다 */
  function headTop62(loadout) {
    try {
      var l62 = effLoadout(loadout || {});
      var g = groundOf(l62 && l62.bike);
      return Math.max(8, Math.round((g.y - headTopY(l62)) * 62 / 1024 * 10) / 10);
    } catch (e) { return 44.9; }
  }
  function keyOf(l, size) {
    l = effLoadout(l);
    var out = [];
    for (var i = 0; i < LAYER_ORDER.length; i += 1) out.push(l[LAYER_ORDER[i]] || "");
    return out.join("|") + "@" + (size || MAP_SIZE) + "|p:" + (l.paint || "");
  }
  function rec(src) {
    if (!src) return null;
    if (layerRecs[src]) return layerRecs[src];
    var r = { img: null, ok: false, err: false, waiters: [] };
    layerRecs[src] = r;
    try {
      var im = new Image();
      im.decoding = "async";
      im.onload = function () {
        r.img = im; r.ok = true;
        var w = r.waiters; r.waiters = [];
        for (var i = 0; i < w.length; i += 1) { try { w[i](true); } catch (e) {} }
      };
      im.onerror = function () {
        r.err = true;
        var w = r.waiters; r.waiters = [];
        for (var i = 0; i < w.length; i += 1) { try { w[i](false); } catch (e) {} }
      };
      im.src = src;
    } catch (e) { r.err = true; }
    return r;
  }
  /* 현재 조합에 필요한 레이어(그림자+5) 로드 완료 콜백 */
  function whenLayers(loadout, small, cb) {
    var l = effLoadout(loadout);
    var srcs = [shadowOf(small)];
    for (var i = 0; i < LAYER_ORDER.length; i += 1) {
      if (l[LAYER_ORDER[i]]) srcs.push(layerOf(l[LAYER_ORDER[i]], small));
    }
    if (l.carHead) { var carBs = layerOf(MK_CAR_BASE, small); if (carBs) srcs.push(carBs); }
    var need = [];
    for (var j = 0; j < srcs.length; j += 1) { if (srcs[j] && need.indexOf(srcs[j]) < 0) need.push(srcs[j]); }
    if (!need.length) { cb(false); return; }
    var left = need.length, bad = 0, fired = false;
    function finish(ok) {
      if (!ok) bad += 1;
      left -= 1;
      if (left <= 0 && !fired) { fired = true; cb(bad === 0); }
    }
    for (var k = 0; k < need.length; k += 1) {
      (function (src) {
        var r = rec(src);
        if (!r) { finish(false); return; }
        if (r.ok) { finish(true); return; }
        if (r.err) { finish(false); return; }
        r.waiters.push(finish);
      })(need[k]);
    }
  }
  function drawMap(ctx, loadout) {
    loadout = effLoadout(loadout);
    var c = C();
    var k = MAP_SIZE / 1024;
    var full = 1024 * k;
    var g = groundOf(loadout && loadout.bike);
    /* 핀 점(선택 바이크의 접지 중심)이 184px 캔버스의 (92, 166.75)에 오도록 전체를 이동 */
    var ox = (MAP_ANCHOR.x * 2) - g.x * k;
    var oy = (MAP_ANCHOR.y * 2) - g.y * k;
    ctx.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
    function put(id, dx, dy, paintId) {
      var src = layerOf(id, true);
      var r = src ? layerRecs[src] : null;
      if (r && r.ok && r.img) {
        var im = r.img;
        /* v4.3.109: 바이크 도색 컬러 — 바이크 레이어에만 듀오톤(다른 파츠·그림자 불변) */
        if (paintId) { var pv = paintCanvasFor(im, MAP_SIZE, paintId); if (pv) im = pv; }
        ctx.drawImage(im, ox + (Number(dx) || 0) * k, oy + (Number(dy) || 0) * k, full, full);
      }
    }
    var sr = rec(shadowOf(true));
    if (sr && sr.ok && sr.img) ctx.drawImage(sr.img, ox, oy, full, full);
    if (loadout.carHead) {
      /* v4.3.113 #61: 카트라이더 스타일 — 차체 + 머리(헬멧·블루투스)만, 차체별 헤드 앵커로 이동·확대 */
      var cg = carHeadGeom(loadout.bike, loadout.helmet);
      if (loadout.bike) put(loadout.bike, 0, 0, "");
      if (cg) {
        var putHead = function (id, clipHead) {
          var hsrc = layerOf(id, true);
          var hr = hsrc ? layerRecs[hsrc] : null;
          if (hr && hr.ok && hr.img) {
            if (clipHead) {
              ctx.save();
              ctx.beginPath();
              ctx.ellipse(ox + (cg.x + MK_CAR_HEAD_CLIP.cx * cg.scale) * k, oy + (cg.y + MK_CAR_HEAD_CLIP.cy * cg.scale) * k, MK_CAR_HEAD_CLIP.rx * cg.scale * k, MK_CAR_HEAD_CLIP.ry * cg.scale * k, 0, 0, Math.PI * 2);
              ctx.clip();
              ctx.drawImage(hr.img, ox + cg.x * k, oy + cg.y * k, cg.size * k, cg.size * k);
              ctx.restore();
            } else ctx.drawImage(hr.img, ox + cg.x * k, oy + cg.y * k, cg.size * k, cg.size * k);
          }
        };
        putHead(MK_CAR_BASE, true);
        if (loadout.helmet) putHead(loadout.helmet);
        if (loadout.bluetooth) putHead(loadout.bluetooth);
      }
      return;
    }
    var g = gripOff(loadout && loadout.bike);
    var mo = mountOff(loadout && loadout.bike);
    if (loadout.box) put(loadout.box, 0, boxDy(loadout.bike));
    if (loadout.bike) put(loadout.bike, 0, 0, loadout.paint);
    if (loadout.mount) put(loadout.mount, mo[0], mo[1]);
    if (loadout.cupholder) put(loadout.cupholder, g[0], g[1]);
    if (loadout.base) put(loadout.base, 0, 0);
    if (loadout.pants) put(loadout.pants, 0, 0);
    if (loadout.shoes) put(loadout.shoes, 0, 0);
    if (loadout.jacket) put(loadout.jacket, 0, 0);
    if (loadout.gloves) put(loadout.gloves, 0, 0);
    if (loadout.helmet) put(loadout.helmet, 0, 0);
    if (loadout.bluetooth) put(loadout.bluetooth, 0, 0);
  }
  /* v4.3.109: 바이크 도색 컬러 캔버스 듀오톤 — SVG 필터(bpf_*)와 같은 17단 테이블 · 알파 보존 */
  function paintCanvasFor(img, size, paintId) {
    try {
      var BP = window.__BIKE_PAINT__;
      if (!img || !paintId || !BP || !BP.table) return null;
      var tbl = BP.table(paintId);
      if (!tbl) return null;
      var cv = document.createElement("canvas");
      cv.width = size; cv.height = size;
      var cx = cv.getContext("2d");
      cx.drawImage(img, 0, 0, size, size);
      var im = cx.getImageData(0, 0, size, size);
      var d = im.data, n = tbl.r.length - 1;
      for (var i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        var t = (0.213 * d[i] + 0.715 * d[i + 1] + 0.072 * d[i + 2]) / 255;
        var pos = t * n; if (pos < 0) pos = 0; if (pos > n - 1e-6) pos = n - 1e-6;
        var k = Math.floor(pos), f = pos - k;
        d[i] = (tbl.r[k] + (tbl.r[k + 1] - tbl.r[k]) * f) * 255;
        d[i + 1] = (tbl.g[k] + (tbl.g[k + 1] - tbl.g[k]) * f) * 255;
        d[i + 2] = (tbl.b[k] + (tbl.b[k + 1] - tbl.b[k]) * f) * 255;
      }
      cx.putImageData(im, 0, 0);
      return cv;
    } catch (e) { return null; }
  }
  function touch(key) {
    var r = urlLRU.get(key);
    if (r) { urlLRU.delete(key); urlLRU.set(key, r); }
  }
  function put(key, url) {
    if (!url) return;
    if (urlLRU.has(key)) urlLRU.delete(key);
    urlLRU.set(key, { url: url, at: Date.now() });
    while (urlLRU.size > LRU_MAX) {
      var oldest = urlLRU.keys().next().value;
      var r = urlLRU.get(oldest);
      urlLRU.delete(oldest);
      st.evict += 1;
      try {
        if (r && /^blob:/.test(r.url) && typeof URL !== "undefined" && URL.revokeObjectURL) {
          URL.revokeObjectURL(r.url);
          st.revoke += 1;
        }
      } catch (e) {}
    }
  }
  /* 184×184 지도 합성 1회 → toBlob ObjectURL → LRU 24. 캐시 히트 시 즉시 resolve */
  function ensureMap(loadout) {
    var key = keyOf(loadout, MAP_SIZE);
    if (urlLRU.has(key)) { touch(key); st.hit += 1; return Promise.resolve(urlLRU.get(key).url); }
    if (pending[key]) {
      return new Promise(function (res) { pending[key].push(res); });
    }
    pending[key] = [];
    st.miss += 1;
    return new Promise(function (resolve) {
      pending[key].push(resolve);
      whenLayers(loadout, true, function (ok) {
        if (!ok || typeof document === "undefined") {
          st.fallback += 1;
          var ws0 = pending[key] || []; delete pending[key];
          for (var q = 0; q < ws0.length; q += 1) { try { ws0[q](""); } catch (e) {} }
          return;
        }
        try {
          var t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
          var cv = document.createElement("canvas");
          cv.width = MAP_SIZE; cv.height = MAP_SIZE;
          var ctx = cv.getContext("2d");
          ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
          drawMap(ctx, loadout);
          function done(url) {
            st.compose += 1;
            var t1 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
            st.lastMs = Math.round((t1 - t0) * 100) / 100;
            put(key, url);
            var ws = pending[key] || []; delete pending[key];
            for (var i = 0; i < ws.length; i += 1) { try { ws[i](url); } catch (e) {} }
            if (url && typeof onReadyFn === "function") { try { onReadyFn(loadout, url); } catch (e) {} }
          }
          if (cv.toBlob) {
            cv.toBlob(function (blob) {
              if (blob) {
                try { done(URL.createObjectURL(blob)); } catch (e) { try { done(cv.toDataURL("image/png")); } catch (e2) { done(""); } }
              } else { try { done(cv.toDataURL("image/png")); } catch (e3) { done(""); } }
            }, "image/png");
          } else {
            done(cv.toDataURL("image/png"));
          }
        } catch (e) {
          var ws1 = pending[key] || []; delete pending[key];
          for (var z = 0; z < ws1.length; z += 1) { try { ws1[z](""); } catch (e4) {} }
        }
      });
    });
  }
  /* 동기 조회 — 캐시 히트면 blobURL, 미스면 "" 반환 + 백그라운드 합성 시작(완료 시 onReady) */
  function mapUrlFor(loadout) {
    if (!loadout) return "";
    var key = keyOf(loadout, MAP_SIZE);
    if (urlLRU.has(key)) { touch(key); st.hit += 1; return urlLRU.get(key).url; }
    ensureMap(loadout);
    return "";
  }
  /* 무대 스테이지 <img> 6장 스택 HTML (1024 WebP · CSS .fs-mod-l 이 280px 로 확대 배치) */
  function stackHTML(loadout) {
    var l = effLoadout(loadout);
    var k = 280 / 1024;
    var dy = boxDy(l.bike) * k;
    var g = gripOff(l.bike);
    var gx = g[0] * k, gy = g[1] * k;
    var mo = mountOff(l.bike);
    var mx = mo[0] * k, my = mo[1] * k;
    function tr(dx, dyy) { return (dx || dyy) ? ' style="transform:translate(' + (Math.round(dx * 100) / 100) + 'px,' + (Math.round(dyy * 100) / 100) + 'px)"' : ""; }
    function img(slot, id, extra) {
      var src = slot === "shadow" ? shadowOf(true) : layerOf(id, true); /* v4.3.102: 280px 무대는 side256 사용 — 1024 레이어 11장 디코드(51MB) 절감 */
      if (!src) return "";
      /* v4.3.109: 바이크 도색 컬러 — 무대에서는 바이크 레이어 <img> 에만 SVG 듀오톤 필터 */
      var paintAttr = "";
      if (slot === "bike" && l.paint && l.paint !== "bp_stock" && window.__BIKE_PAINT__ && window.__BIKE_PAINT__.layerFilter) {
        var pf = "";
        try { pf = window.__BIKE_PAINT__.layerFilter(l.paint); } catch (eP) {}
        if (pf) paintAttr = ' data-mk-paint="' + String(l.paint).replace(/"/g, "") + '" style="filter:' + pf + '"';
      }
      return '<img class="fs-mod-l" data-mk-layer="' + slot + '" src="' + src.replace(/"/g, "%22") + '" alt="" draggable="false" decoding="async"' + (extra || "") + paintAttr + ">";
    }
    var out = img("shadow", "ground_shadow");
    if (l.carHead) {
      /* v4.3.113 #61: 카트라이더 스타일 — 차체 위에 머리(헬멧)만. 몸통·다리·배달통 레이어는 effLoadout 이 이미 비웠다 */
      var cgh = carHeadGeom(l.bike, l.helmet);
      var headStyle = "";
      if (cgh) {
        var htx = (cgh.cx - MK_HEAD_REF.cx) * k;
        var hty = (cgh.baseY - cgh.bottom) * k;
        var hox = MK_HEAD_REF.cx * k, hoy = cgh.bottom * k;
        headStyle = ' style="transform-origin:' + (Math.round(hox * 100) / 100) + 'px ' + (Math.round(hoy * 100) / 100) + 'px;transform:translate(' + (Math.round(htx * 100) / 100) + 'px,' + (Math.round(hty * 100) / 100) + 'px) scale(' + cgh.scale + ')" data-car-head="1"'
          + ' data-head-bottom="' + cgh.y + '" data-head-x="' + cgh.x + '" data-head-size="' + cgh.size + '"';
      }
      if (l.bike) out += img("bike", l.bike);
      if (cgh) {
        var baseHeadStyle = headStyle.replace(" data-car-head=", " data-car-head-base=").replace(/^ style="/, ' style="clip-path:' + MK_CAR_HEAD_CLIP_CSS + ';-webkit-clip-path:' + MK_CAR_HEAD_CLIP_CSS + ';');
        out += img("base", MK_CAR_BASE, baseHeadStyle);
      }
      if (l.helmet) out += img("helmet", l.helmet, headStyle);
      if (l.bluetooth) out += img("bluetooth", l.bluetooth, headStyle);
      return out;
    }
    if (l.box) out += img("box", l.box, tr(0, dy));
    if (l.bike) out += img("bike", l.bike);
    if (l.mount) out += img("mount", l.mount, tr(mx, my));
    if (l.cupholder) out += img("cupholder", l.cupholder, tr(gx, gy));
    if (l.base) out += img("base", l.base);
    if (l.pants) out += img("pants", l.pants);
    if (l.shoes) out += img("shoes", l.shoes);
    if (l.jacket) out += img("jacket", l.jacket);
    if (l.gloves) out += img("gloves", l.gloves);
    if (l.helmet) out += img("helmet", l.helmet);
    if (l.bluetooth) out += img("bluetooth", l.bluetooth);
    return out;
  }
  function preload(ids, small) {
    var arr = ids || [];
    for (var i = 0; i < arr.length; i += 1) { var s = layerOf(arr[i], small); if (s) rec(s); }
  }
  /* 합성 PNG(dataURL) — 1024 원본 레이어로 1회 합성(수동 저장용 · 서버 생성 0) */
  function composePNG(loadout) {
    loadout = effLoadout(loadout);
    return new Promise(function (resolve) {
      whenLayers(loadout, false, function (ok) {
        if (!ok || typeof document === "undefined") { resolve(""); return; }
        try {
          var cv = document.createElement("canvas");
          cv.width = 1024; cv.height = 1024;
          var ctx = cv.getContext("2d");
          function put(id, dx, dy, paintId) {
            var r = rec(layerOf(id, false));
            if (r && r.ok && r.img) {
              var im = r.img;
              if (paintId) { var pv = paintCanvasFor(im, 1024, paintId); if (pv) im = pv; }
              ctx.drawImage(im, Number(dx) || 0, Number(dy) || 0, 1024, 1024);
            }
          }
          var sr = rec(shadowOf(false));
          if (sr && sr.ok && sr.img) ctx.drawImage(sr.img, 0, 0, 1024, 1024);
          if (loadout.carHead) {
            var cgp = carHeadGeom(loadout.bike, loadout.helmet);
            if (loadout.bike) put(loadout.bike, 0, 0, "");
            if (cgp) {
              var putHeadP = function (id, clipHead) {
                var hrp = rec(layerOf(id, false));
                if (hrp && hrp.ok && hrp.img) {
                  if (clipHead) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.ellipse(cgp.x + MK_CAR_HEAD_CLIP.cx * cgp.scale, cgp.y + MK_CAR_HEAD_CLIP.cy * cgp.scale, MK_CAR_HEAD_CLIP.rx * cgp.scale, MK_CAR_HEAD_CLIP.ry * cgp.scale, 0, 0, Math.PI * 2);
                    ctx.clip();
                    ctx.drawImage(hrp.img, cgp.x, cgp.y, cgp.size, cgp.size);
                    ctx.restore();
                  } else ctx.drawImage(hrp.img, cgp.x, cgp.y, cgp.size, cgp.size);
                }
              };
              putHeadP(MK_CAR_BASE, true);
              if (loadout.helmet) putHeadP(loadout.helmet);
              if (loadout.bluetooth) putHeadP(loadout.bluetooth);
            }
            st.png += 1;
            resolve(cv.toDataURL("image/png"));
            return;
          }
          var g = gripOff(loadout.bike);
          var mo = mountOff(loadout.bike);
          if (loadout.box) put(loadout.box, 0, boxDy(loadout.bike));
          if (loadout.bike) put(loadout.bike, 0, 0, loadout.paint);
          if (loadout.mount) put(loadout.mount, mo[0], mo[1]);
          if (loadout.cupholder) put(loadout.cupholder, g[0], g[1]);
          if (loadout.base) put(loadout.base, 0, 0);
          if (loadout.pants) put(loadout.pants, 0, 0);
          if (loadout.shoes) put(loadout.shoes, 0, 0);
          if (loadout.jacket) put(loadout.jacket, 0, 0);
          if (loadout.gloves) put(loadout.gloves, 0, 0);
          if (loadout.helmet) put(loadout.helmet, 0, 0);
          if (loadout.bluetooth) put(loadout.bluetooth, 0, 0);
          st.png += 1;
          resolve(cv.toDataURL("image/png"));
        } catch (e) { resolve(""); }
      });
    });
  }
  function stats() {
    var readyCount = 0, keys = Object.keys(layerRecs);
    for (var i = 0; i < keys.length; i += 1) if (layerRecs[keys[i]].ok) readyCount += 1;
    return {
      compose: st.compose, hit: st.hit, miss: st.miss, evict: st.evict, revoke: st.revoke, fallback: st.fallback,
      lastMs: st.lastMs, png: st.png, cacheSize: urlLRU.size, lruMax: LRU_MAX, mapSize: MAP_SIZE,
      layersLoaded: readyCount, pending: Object.keys(pending).length
    };
  }
  function clear() {
    urlLRU.forEach(function (r) { try { if (/^blob:/.test(r.url)) URL.revokeObjectURL(r.url); } catch (e) {} });
    urlLRU.clear();
    pending = {};
  }
  window.ModularAvatar = {
    version: "1.3.0",
    vehicleType: vehicleTypeNow,
    isCarBike: isCarBike,
    carHead: carHeadGeom,
    effLoadout: effLoadout,
    CAR_HEAD: MK_CAR_HEAD,
    gripOff: gripOff,
    mountOff: mountOff,
    hasHandlebar: hasHandlebar,
    ready: function () { return !!C(); },
    catalog: C,
    keyOf: keyOf,
    boxDy: boxDy,
    groundOf: groundOf,
    headTop62: headTop62,
    layerOf: layerOf,
    shadowOf: shadowOf,
    preload: preload,
    stackHTML: stackHTML,
    mapUrlFor: mapUrlFor,
    ensureMap: ensureMap,
    composePNG: composePNG,
    stats: stats,
    clear: clear,
    setOnReady: function (fn) { onReadyFn = fn; },
    _urlCache: urlLRU
  };
})();
