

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
   
   
  var MK_CAR_HEAD = {
    mk_bike_car_kei_mint: { cx: 470, baseY: 478, scale: 1.25 },
    mk_bike_car_sedan_pearl: { cx: 540, baseY: 536, scale: 1.25 },
    mk_bike_car_suv_charcoal: { cx: 500, baseY: 447, scale: 1.25 }
  };
  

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
  var layerRecs = {};  
  var layerSeq = [];          /* v4.3.130 Patch A: 삽입 순서(오래된 것 → 새 것) — layerRecs 상한(LAYER_MAX)용 */
  var LAYER_MAX = 40;         /* 256px 1장 ≈ 0.25MiB → 40장 ≈ 10MiB 상한 */
  function _evictOneLayer() {
    while (layerSeq.length > LAYER_MAX) {
      var k = layerSeq[0], e = layerRecs[k];
      if (!e) { layerSeq.shift(); continue; }
      if (!e.ok && !e.err) return;   /* 아직 로딩 중(웨이터 있음)이면 보류 */
      layerSeq.shift();
      try { if (e.img) e.img.src = ""; } catch (x) {}
      delete layerRecs[k];
      st.evict += 1;
    }
  }
  var urlLRU = new Map();  
  var pending = {};  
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
     
    var ox = (MAP_ANCHOR.x * 2) - g.x * k;
    var oy = (MAP_ANCHOR.y * 2) - g.y * k;
    ctx.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
    function put(id, dx, dy, paintId) {
      var src = layerOf(id, true);
      var r = src ? layerRecs[src] : null;
      if (r && r.ok && r.img) {
        var im = r.img;
         
        if (paintId) { var pv = paintCanvasFor(im, MAP_SIZE, paintId); if (pv) im = pv; }
        ctx.drawImage(im, ox + (Number(dx) || 0) * k, oy + (Number(dy) || 0) * k, full, full);
      }
    }
    var sr = rec(shadowOf(true));
    if (sr && sr.ok && sr.img) ctx.drawImage(sr.img, ox, oy, full, full);
    if (loadout.carHead) {
       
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
    /* v4.3.130 Patch A: 샵 프리로드는 최대 8장만(나머지는 lazy 썸네일) */
    var arr = (ids || []).slice(0, 8);
    for (var i = 0; i < arr.length; i += 1) { var s = layerOf(arr[i], small); if (s) rec(s); }
  }
   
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
    /* v4.3.130 Patch A: layerRecs(256px 샵 프리로드 비트맵 수십 MB)도 실제로 해제 — 로딩 중 항목만 유지 */
    var keep = [];
    for (var i = 0; i < layerSeq.length; i += 1) {
      var k = layerSeq[i], e = layerRecs[k];
      if (!e) continue;
      if (e.ok || e.err) { try { if (e.img) e.img.src = ""; } catch (x) {} delete layerRecs[k]; }
      else keep.push(k);
    }
    layerSeq = keep;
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
