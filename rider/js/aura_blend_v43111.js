/* ════════════════════════════════════════════════════════════════════════════════
 * aura_blend_v43111.js — v4.3.112 「수평 0° · 게임 스타일」 바닥 오오라 · JS 패치 (드롭인)
 *
 *   aura_blend_v43111.css 와 함께 얹는다. 이 파일 하나로:
 *     1) 피규어별 지오메트리(aura_geom_map.js → window.__GA_GEOM__)를
 *        .cy-hero 인라인 style 에 --ga-cx/cy/w/tilt(=0 고정)/ratio/rx/dyk 로 주입
 *     2) groundFxLayersHTML() 용 레이어 HTML (빛 웅덩이 · 얇은 동심원 궤도 · 눈금 · 헤어라인)
 *     3) 아트 위(z3) 레이어 HTML (.ga-occl 수평 접지 그림자 · .ga-bounce 반사광 · .ga-front 상승 불씨 6점)
 *
 *   ※ work/pages-repo/rider/ 는 직접 수정하지 않는다(통합 검수 후 반영용 패치안).
 *   ※ index.html 로드 순서: aura_geom_map.js → (economy.js) → aura_blend_v43111.js
 * ════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var G = (window.__GA_GEOM__ = window.__GA_GEOM__ || {});

  /* 표준 원판 기본값 기반 수평 아레나 — 측정 실패/미등록 피규어(헥사·바위 받침 등) */
  var DEF = window.__GA_GEOM_DEF__ || [51.3, 84.92, 86.77, 0, 0.155, 81.39, -0.0198];

  function geomOf(figId) {
    var g = G[figId];
    if (!g) {
      var k = String(figId || '').replace(/\.webp$/, '');
      g = G[k];
    }
    return g || DEF;
  }

  /* .cy-hero 인라인 style 에 붙일 조각 (기존 _gfStyle 뒤에 이어 붙이면 된다)
   * mode='full'(기본): cover 로 가로 100% 채움 — 프로필 히어로
   * mode='contain': 정사각 .gf-demo 에서 object-fit:contain(세로 100%) — 가로 12.5% 여백 + 0.75 배율 보정
   * ★ --ga-tilt 는 항상 0 (수평 고정). 지오메트리 맵의 4번째 값도 전부 0. */
  function styleVars(figId, mode) {
    var g = geomOf(figId);
    if (mode === 'contain') {
      return ';--ga-cx:' + (12.5 + 0.75 * g[0]).toFixed(2) + ';--ga-cy:' + g[1] + ';--ga-w:' + (0.75 * g[2]).toFixed(2) +
        ';--ga-tilt:0;--ga-ratio:' + g[4] + ';--ga-rx:' + g[5] + ';--ga-dyk:' + g[6];
    }
    return ';--ga-cx:' + g[0] + ';--ga-cy:' + g[1] + ';--ga-w:' + g[2] + ';--ga-tilt:0' +
      ';--ga-ratio:' + g[4] + ';--ga-rx:' + g[5] + ';--ga-dyk:' + g[6];
  }

  /* style="..." 속성 값 */
  function styleAttr(figId) {
    return ' style="' + styleVars(figId).slice(1) + '"';
  }

  /* groundFxLayersHTML() 대체 — 전부 아트 아래(z1) 지면 레이어 */
  function layersHTML() {
    return '<i class="gfx-glow"></i><i class="gfx-pool"></i><i class="gfx-core"></i>' +
      '<i class="gfx-ticks"></i>' +
      '<i class="gfx-ring gfx-ring-3"></i><i class="gfx-ring gfx-ring-2"></i><i class="gfx-ring gfx-ring-1"></i>' +
      '<i class="gfx-orbit"></i><i class="gfx-sparks"></i>';
  }

  /* .cy-hero-art(z2) 바로 뒤에 넣는 아트 위(z3) 레이어 — 접지 그림자 · 하부 반사광 · 상승 불씨 6점 */
  function overlayHTML() {
    return '<i class="ga-occl" aria-hidden="true"></i>' +
      '<i class="ga-bounce" aria-hidden="true"></i>' +
      '<span class="ga-front" aria-hidden="true">' +
      '<b class="ga-em"></b><b class="ga-em"></b><b class="ga-em"></b><b class="ga-em"></b><b class="ga-em"></b><b class="ga-em"></b></span>';
  }

  window.__AURA_V43111__ = { geomOf: geomOf, styleVars: styleVars, styleAttr: styleAttr, layersHTML: layersHTML, overlayHTML: overlayHTML, DEF: DEF };

  /* ── 통합 시 economy.js 에서 바꿀 4곳 (통합 검수 후 적용) ───────────────────────
   * ① groundFxLayersHTML() 본문(약 l.573 부근):
   *      function groundFxLayersHTML(){return window.__AURA_V43111__.layersHTML();}
   * ② miniProfileHTML 안 _gfStyle (약 l.2906):
   *      const _gfStyle=` style="--hero-gf-w:${...}${window.__AURA_V43111__.styleVars(_fig.id)}"`;
   * ③ miniProfileHTML 안 figHeroHtml 의 `</div>\n    </div>` (cy-hero-art 닫힘 뒤, cy-hero 닫힘 앞):
   *      ... </div>${_photoHero?"":window.__AURA_V43111__.overlayHTML()}\n    </div>\n    <div class="cy-hero-foot">
   * ④ previewHTML() fx 분기의 gf-demo (약 l.1187) — 정사각 컨테이너라 contain 모드:
   *      style="--hero-gf-w:...;--gf-glow:...${window.__AURA_V43111__.styleVars(figEquippedId(),'contain')}"
   *      + `</div></div>` 앞에 ${window.__AURA_V43111__.overlayHTML()}
   * ⑤ index.html: <script src="js/aura_geom_map.js"></script> ,
   *      <link rel="stylesheet" href="css/aura_blend_v43111.css"> (profile_v43109.css 뒤) 추가.
   * ────────────────────────────────────────────────────────────────────────────── */
})();
