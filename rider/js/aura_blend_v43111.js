

(function () {
  'use strict';
  var G = (window.__GA_GEOM__ = window.__GA_GEOM__ || {});

   
  var DEF = window.__GA_GEOM_DEF__ || [51.3, 84.92, 86.77, 0, 0.155, 81.39, -0.0198];

  function geomOf(figId) {
    var g = G[figId];
    if (!g) {
      var k = String(figId || '').replace(/\.webp$/, '');
      g = G[k];
    }
    return g || DEF;
  }

  

  function styleVars(figId, mode) {
    var g = geomOf(figId);
    if (mode === 'contain') {
      return ';--ga-cx:' + (12.5 + 0.75 * g[0]).toFixed(2) + ';--ga-cy:' + g[1] + ';--ga-w:' + (0.75 * g[2]).toFixed(2) +
        ';--ga-tilt:0;--ga-ratio:' + g[4] + ';--ga-rx:' + g[5] + ';--ga-dyk:' + g[6];
    }
    return ';--ga-cx:' + g[0] + ';--ga-cy:' + g[1] + ';--ga-w:' + g[2] + ';--ga-tilt:0' +
      ';--ga-ratio:' + g[4] + ';--ga-rx:' + g[5] + ';--ga-dyk:' + g[6];
  }

   
  function styleAttr(figId) {
    return ' style="' + styleVars(figId).slice(1) + '"';
  }

   
  function layersHTML() {
    return '<i class="gfx-glow"></i><i class="gfx-pool"></i><i class="gfx-core"></i>' +
      '<i class="gfx-ticks"></i>' +
      '<i class="gfx-ring gfx-ring-3"></i><i class="gfx-ring gfx-ring-2"></i><i class="gfx-ring gfx-ring-1"></i>' +
      '<i class="gfx-orbit"></i><i class="gfx-sparks"></i>';
  }

   
  function overlayHTML() {
    return '<i class="ga-occl" aria-hidden="true"></i>' +
      '<i class="ga-bounce" aria-hidden="true"></i>' +
      '<span class="ga-front" aria-hidden="true">' +
      '<b class="ga-em"></b><b class="ga-em"></b><b class="ga-em"></b><b class="ga-em"></b><b class="ga-em"></b><b class="ga-em"></b></span>';
  }

  window.__AURA_V43111__ = { geomOf: geomOf, styleVars: styleVars, styleAttr: styleAttr, layersHTML: layersHTML, overlayHTML: overlayHTML, DEF: DEF };

  

})();
