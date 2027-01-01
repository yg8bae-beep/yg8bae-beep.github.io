

(function () {
  "use strict";
  var LRU_MAX = 24;
  var MAP_SIZE = 184;  
  var MAP_ANCHOR = { x: 46, y: 83.375 };  
   
   
  var LAYER_ORDER = ["box", "bike", "mount", "cupholder", "base", "pants", "shoes", "jacket", "gloves", "helmet", "bluetooth"];
  

  var MK_CAR_IDS = { mk_bike_car_kei_mint: 1, mk_bike_car_sedan_pearl: 1, mk_bike_car_suv_charcoal: 1 };
  var MK_CAR_FALLBACK = "mk_bike_car_kei_mint";
  var MK_BIKE_FALLBACK = "mk_bike_pulse_white";
  var MK_DEF_HELMET = "mk_helmet_black_openface";
  var MK_HEAD_REF = { cx: 484.5, bottom: 432 };
  /* v4.3.131 P0-3: 차량(자동차) 모드 — 헬멧 bbox bottom 이 아니라 차량별 고정 창문/좌석 앵커 + 기본 헤드(MK_HEAD_REF) 기준.
     · win    = 차 아트(side 1024)에서 실측한 앞좌석 창문 사각형(이 안으로만 머리를 그린다)
     · anchor = 기본 헤드 기준점(MK_HEAD_REF)이 놓이는 자리 — 헬멧과 무관하게 고정 → 헬멧 교체 시 높이 점프 0px
     · scale  = 0.84 (기존 1.25 → 지붕 위로 뜨지 않고 창문 안에 앉는 크기) */
  var MK_CAR_HEAD = {
    mk_bike_car_kei_mint: { win: { x: 451, y: 530, w: 138, h: 112 }, anchor: { x: 506, y: 614 }, scale: 0.84 },
    mk_bike_car_sedan_pearl: { win: { x: 495, y: 565, w: 83, h: 107 }, anchor: { x: 522, y: 646 }, scale: 0.84 },
    mk_bike_car_suv_charcoal: { win: { x: 437, y: 523, w: 114, h: 115 }, anchor: { x: 480, y: 608 }, scale: 0.84 }
  };

  var MK_CAR_BASE = "mk_base_m01";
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
  function carHeadGeom(bikeId, helmetId) {
    var a = MK_CAR_HEAD[bikeId];
    if (!a) return null;
    var s = Number(a.scale) || 0.84;
    var bo = itemOf(bikeId);
    var bikeTop = (bo && bo.bbox && bo.bbox.length === 4) ? Number(bo.bbox[1]) : a.win.y;
    if (!isFinite(bikeTop)) bikeTop = a.win.y;
    /* helmetId 는 시그니처 호환용 — 위치는 헬멧과 무관하게 고정(점프 0) */
    return { cx: a.anchor.x, cy: a.anchor.y, scale: s,
      x: a.anchor.x - MK_HEAD_REF.cx * s, y: a.anchor.y - MK_HEAD_REF.bottom * s, size: 1024 * s,
      win: a.win, top: Math.min(bikeTop, a.win.y) };
  }
  function carClipRect(ctx, cg, k, ox, oy) {
    var w = cg.win;
    ctx.beginPath();
    ctx.rect(ox + w.x * k, oy + w.y * k, w.w * k, w.h * k);
    ctx.clip();
  }
  function carClipCss(cg) {
    var s = cg.scale, w = cg.win;
    function pct(v) { return Math.round(Math.max(0, Math.min(100, v / 1024 * 100)) * 1000) / 1000; }
    var lx0 = MK_HEAD_REF.cx + (w.x - cg.cx) / s;
    var ly0 = MK_HEAD_REF.bottom + (w.y - cg.cy) / s;
    var lx1 = MK_HEAD_REF.cx + (w.x + w.w - cg.cx) / s;
    var ly1 = MK_HEAD_REF.bottom + (w.y + w.h - cg.cy) / s;
    return "inset(" + pct(ly0) + "% " + pct(1024 - lx1) + "% " + pct(1024 - ly1) + "% " + pct(lx0) + "%)";
  }
  var layerRecs = {};
  var layerSeq = [];          /* v4.3.130 Patch A: 삽입 순서(오래된 것 → 새 것) — layerRecs 상한(LAYER_MAX)용 */
  var pinCount = {};          /* v4.3.131 P0-2: 합성 중 필요한 레이어(need[])는 evict 금지 */
  var LAYER_MAX = 40;         /* 256px 1장 ≈ 0.25MiB → 40장 ≈ 10MiB 상한 */
  function _evictOneLayer() {
    /* v4.3.131 P0-2: 조기 return 제거 — pinned/로딩 중 항목은 맨 뒤로 순환시키고 다음 항목을 evict.
       전부 pinned/로딩 중이면 아무것도 지우지 않고 빠져나온다(상한 초과 고착 후 대량 evict 방지). */
    var guard = layerSeq.length + 2;
    while (layerSeq.length > LAYER_MAX && guard > 0) {
      guard -= 1;
      var k = layerSeq[0], e = layerRecs[k];
      if (!e) { layerSeq.shift(); continue; }
      if (pinCount[k] > 0) { layerSeq.push(layerSeq.shift()); continue; }
      if (!e.ok && !e.err) { layerSeq.push(layerSeq.shift()); continue; }
      layerSeq.shift();
      try { if (e.img) e.img.src = ""; } catch (x) {}
      delete layerRecs[k];
      st.evict += 1;
    }
  }
  var urlLRU = new Map();  
  var pending = {};  
  var onReadyFns = [];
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
   
  function gripOff(bikeId) {
    var c = C();
    var a = c && c.gripOffsetByBike ? c.gripOffsetByBike[bikeId] : null;
    if (!a || a.length < 2) return [0, 0];
    return [Number(a[0]) || 0, Number(a[1]) || 0];
  }
   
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
    layerSeq.push(src);
    _evictOneLayer();
    try {
      var im = new Image();
      im.decoding = "async";
      im.onload = function () {
        r.img = im; r.ok = true;
        var w = r.waiters; r.waiters = [];
        for (var i = 0; i < w.length; i += 1) { try { w[i](true); } catch (e) {} }
        _evictOneLayer();   /* v4.3.131: 로딩 완료 → 보류했던 evict 재시도 */
      };
      im.onerror = function () {
        r.err = true;
        var w = r.waiters; r.waiters = [];
        for (var i = 0; i < w.length; i += 1) { try { w[i](false); } catch (e) {} }
        _evictOneLayer();
      };
      im.src = src;
    } catch (e) { r.err = true; }
    return r;
  }
   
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
    /* v4.3.131 P0-2: 이 합성에 필요한 레이어 전부 pinned — 확보·합성 중 evict 금지 */
    for (var p = 0; p < need.length; p += 1) pinCount[need[p]] = (pinCount[need[p]] || 0) + 1;
    var released = false;
    function releasePins() {
      if (released) return; released = true;
      for (var q = 0; q < need.length; q += 1) {
        var v = (pinCount[need[q]] || 0) - 1;
        if (v > 0) pinCount[need[q]] = v; else { delete pinCount[need[q]]; }
      }
    }
    function finish(ok) {
      if (!ok) bad += 1;
      left -= 1;
      if (left <= 0 && !fired) {
        fired = true;
        try { cb(bad === 0); } finally { releasePins(); }
      }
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
  function needAllLoaded(need) {
    for (var i = 0; i < need.length; i += 1) {
      var r = layerRecs[need[i]];
      if (!r || !r.ok || !r.img) return false;
    }
    return true;
  }
  function drawMap(ctx, loadout) {
    loadout = effLoadout(loadout);
    var c = C();
    var k = MAP_SIZE / 1024;
    var full = 1024 * k;
    var g = groundOf(loadout && loadout.bike);
     
    var ox = (MAP_ANCHOR.x * 2) - g.x * k;
    var oy = (MAP_ANCHOR.y * 2) - g.y * k;
    ctx.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
    var miss = 0;   /* v4.3.131 P0-2: 하나라도 못 그리면 합성 폐기(부분 합성 캐시 금지) */
    function put(id, dx, dy, paintId) {
      var src = layerOf(id, true);
      var r = src ? layerRecs[src] : null;
      if (r && r.ok && r.img) {
        var im = r.img;
         
        if (paintId) { var pv = paintCanvasFor(im, MAP_SIZE, paintId); if (pv) im = pv; }
        ctx.drawImage(im, ox + (Number(dx) || 0) * k, oy + (Number(dy) || 0) * k, full, full);
      } else miss += 1;
    }
    var ssrc = shadowOf(true);
    var sr = ssrc ? layerRecs[ssrc] : null;
    if (sr && sr.ok && sr.img) ctx.drawImage(sr.img, ox, oy, full, full); else miss += 1;
    if (loadout.carHead) {
      /* v4.3.131 P0-3: 차 + 고정 창문 앵커(헬멧 무관) + 창문 사각형 클립 — 목 조각 0, 부유 0 */
      var cg = carHeadGeom(loadout.bike, loadout.helmet);
      if (loadout.bike) put(loadout.bike, 0, 0, "");
      if (cg) {
        var putHead = function (id) {
          var hsrc = layerOf(id, true);
          var hr = hsrc ? layerRecs[hsrc] : null;
          if (hr && hr.ok && hr.img) ctx.drawImage(hr.img, ox + cg.x * k, oy + cg.y * k, cg.size * k, cg.size * k);
          else miss += 1;
        };
        ctx.save();
        carClipRect(ctx, cg, k, ox, oy);
        putHead(MK_CAR_BASE);
        if (loadout.helmet) putHead(loadout.helmet);
        if (loadout.bluetooth) putHead(loadout.bluetooth);
        ctx.restore();
      }
      return miss === 0;
    }
    var g2 = gripOff(loadout && loadout.bike);
    var mo = mountOff(loadout && loadout.bike);
    if (loadout.box) put(loadout.box, 0, boxDy(loadout.bike));
    if (loadout.bike) put(loadout.bike, 0, 0, loadout.paint);
    if (loadout.mount) put(loadout.mount, mo[0], mo[1]);
    if (loadout.cupholder) put(loadout.cupholder, g2[0], g2[1]);
    if (loadout.base) put(loadout.base, 0, 0);
    if (loadout.pants) put(loadout.pants, 0, 0);
    if (loadout.shoes) put(loadout.shoes, 0, 0);
    if (loadout.jacket) put(loadout.jacket, 0, 0);
    if (loadout.gloves) put(loadout.gloves, 0, 0);
    if (loadout.helmet) put(loadout.helmet, 0, 0);
    if (loadout.bluetooth) put(loadout.bluetooth, 0, 0);
    return miss === 0;
  }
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
      function failAll() {
        st.fallback += 1;
        var ws0 = pending[key] || []; delete pending[key];
        for (var q = 0; q < ws0.length; q += 1) { try { ws0[q](""); } catch (e) {} }
      }
      function attempt(n) {
        whenLayers(loadout, true, function (ok) {
          if (!ok || typeof document === "undefined") { failAll(); return; }
          try {
            var t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
            var cv = document.createElement("canvas");
            cv.width = MAP_SIZE; cv.height = MAP_SIZE;
            var ctx = cv.getContext("2d");
            ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
            var complete = drawMap(ctx, loadout);
            if (!complete) {
              /* v4.3.131 P0-2: 레이어가 빠진 깨진 합성은 절대 캐시하지 않는다 — 1회 재시도 후 폐기 */
              if (n < 1) { attempt(n + 1); return; }
              failAll(); return;
            }
            function done(url) {
              st.compose += 1;
              var t1 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
              st.lastMs = Math.round((t1 - t0) * 100) / 100;
              put(key, url);
              var ws = pending[key] || []; delete pending[key];
              for (var i = 0; i < ws.length; i += 1) { try { ws[i](url); } catch (e) {} }
              if (url && onReadyFns.length) {
                for (var r = 0; r < onReadyFns.length; r += 1) { try { onReadyFns[r](loadout, url); } catch (e2) {} }
              }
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
            if (n < 1) { attempt(n + 1); return; }
            failAll();
          }
        });
      }
      attempt(0);
    });
  }
  function mapUrlFor(loadout) {
    if (!loadout) return "";
    var key = keyOf(loadout, MAP_SIZE);
    if (urlLRU.has(key)) { touch(key); st.hit += 1; return urlLRU.get(key).url; }
    ensureMap(loadout);
    return "";
  }
   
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
      var src = slot === "shadow" ? shadowOf(true) : layerOf(id, true);  
      if (!src) return "";
       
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
      /* v4.3.131 P0-3: DOM 무대도 같은 고정 앵커 + 창문 사각형 클립 (clip-path 는 레이어 좌표로 환산한 inset) */
      var cgh = carHeadGeom(l.bike, l.helmet);
      var headStyle = "";
      if (cgh) {
        var clipCss = carClipCss(cgh);
        headStyle = ' style="transform-origin:0 0;transform:translate(' + (Math.round(cgh.x * k * 100) / 100) + 'px,' + (Math.round(cgh.y * k * 100) / 100) + 'px) scale(' + cgh.scale + ');clip-path:' + clipCss + ';-webkit-clip-path:' + clipCss + '" data-car-head="1"'
          + ' data-head-bottom="' + cgh.y + '" data-head-x="' + cgh.x + '" data-head-size="' + cgh.size + '"';
      }
      if (l.bike) out += img("bike", l.bike);
      if (cgh) {
        out += img("base", MK_CAR_BASE, headStyle.replace(" data-car-head=", " data-car-head-base="));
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
    /* v4.3.130 Patch A: 샵 프리로드는 최대 8장만(나머지는 lazy 썸네일) */
    var arr = (ids || []).slice(0, 8);
    for (var i = 0; i < arr.length; i += 1) { var s = layerOf(arr[i], small); if (s) rec(s); }
  }
   
  function composePNG(loadout) {
    loadout = effLoadout(loadout);
    return new Promise(function (resolve) {
      var settled = false;
      function finishUrl(u) { if (settled) return; settled = true; resolve(u); }
      function attempt(n) {
        whenLayers(loadout, false, function (ok) {
          if (!ok || typeof document === "undefined") { finishUrl(""); return; }
          try {
            var cv = document.createElement("canvas");
            cv.width = 1024; cv.height = 1024;
            var ctx = cv.getContext("2d");
            var miss = 0;   /* v4.3.131 P0-2: 레이어 누락 시 부분 합성을 성공으로 내보내지 않는다 */
            function put(id, dx, dy, paintId) {
              var src = layerOf(id, false);
              var r = src ? layerRecs[src] : null;
              if (r && r.ok && r.img) {
                var im = r.img;
                if (paintId) { var pv = paintCanvasFor(im, 1024, paintId); if (pv) im = pv; }
                ctx.drawImage(im, Number(dx) || 0, Number(dy) || 0, 1024, 1024);
              } else miss += 1;
            }
            var ssrc = shadowOf(false);
            var sr = ssrc ? layerRecs[ssrc] : null;
            if (sr && sr.ok && sr.img) ctx.drawImage(sr.img, 0, 0, 1024, 1024); else miss += 1;
            if (loadout.carHead) {
              var cgp = carHeadGeom(loadout.bike, loadout.helmet);
              if (loadout.bike) put(loadout.bike, 0, 0, "");
              if (cgp) {
                var putHeadP = function (id) {
                  var hrp = layerRecs[layerOf(id, false)];
                  if (hrp && hrp.ok && hrp.img) ctx.drawImage(hrp.img, cgp.x, cgp.y, cgp.size, cgp.size);
                  else miss += 1;
                };
                ctx.save();
                carClipRect(ctx, cgp, 1, 0, 0);
                putHeadP(MK_CAR_BASE);
                if (loadout.helmet) putHeadP(loadout.helmet);
                if (loadout.bluetooth) putHeadP(loadout.bluetooth);
                ctx.restore();
              }
              if (miss) { if (n < 1) { attempt(n + 1); return; } finishUrl(""); return; }
              st.png += 1;
              finishUrl(cv.toDataURL("image/png"));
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
            if (miss) { if (n < 1) { attempt(n + 1); return; } finishUrl(""); return; }
            st.png += 1;
            finishUrl(cv.toDataURL("image/png"));
          } catch (e) { if (n < 1) { attempt(n + 1); return; } finishUrl(""); }
        });
      }
      attempt(0);
    });
  }
  function stats() {
    var readyCount = 0, keys = Object.keys(layerRecs);
    for (var i = 0; i < keys.length; i += 1) if (layerRecs[keys[i]].ok) readyCount += 1;
    return {
      compose: st.compose, hit: st.hit, miss: st.miss, evict: st.evict, revoke: st.revoke, fallback: st.fallback,
      lastMs: st.lastMs, png: st.png, cacheSize: urlLRU.size, lruMax: LRU_MAX, mapSize: MAP_SIZE,
      layersLoaded: readyCount, pending: Object.keys(pending).length, pinned: Object.keys(pinCount).length
    };
  }
  function clear() {
    urlLRU.forEach(function (r) { try { if (/^blob:/.test(r.url)) URL.revokeObjectURL(r.url); } catch (e) {} });
    urlLRU.clear();
    pending = {};
    /* v4.3.130 Patch A: layerRecs(256px 샵 프리로드 비트맵 수십 MB)도 실제로 해제 — 로딩 중 항목만 유지 */
    var keep = [];
    for (var i = 0; i < layerSeq.length; i += 1) {
      var k = layerSeq[i], e = layerRecs[k];
      if (!e) continue;
      if (pinCount[k] > 0) { keep.push(k); continue; }   /* v4.3.131: 합성 중(pinned) 레이어는 유지 */
      if (e.ok || e.err) { try { if (e.img) e.img.src = ""; } catch (x) {} delete layerRecs[k]; }
      else keep.push(k);
    }
    layerSeq = keep;
  }
  window.ModularAvatar = {
    version: "1.3.1",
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
    setOnReady: function (fn) { if (typeof fn === "function" && onReadyFns.indexOf(fn) < 0) onReadyFns.push(fn); },
    _urlCache: urlLRU
  };
})();
