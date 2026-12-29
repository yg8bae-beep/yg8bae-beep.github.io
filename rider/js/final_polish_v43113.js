/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 — 팀 8 드롭인: #72 플로팅 위젯 미리보기 > 배달앱 실행 탭 정리
 *                                          · #73 전 안드로이드 기종 자동 대응(와이드/폴드 펼침) 표식
 *
 *  위치(통합 시): work/pages-repo/rider/js/final_polish_v43113.js  (index.html 에 module 1줄)
 *  · 원본 rider/ 파일은 읽기만 — 이 파일은 독립 드롭인이다(app.js 내부 클로저 미수정).
 *
 *  #72  플로팅 위젯 미리보기 시트(app.js fpDemoSheetHTML)는 탭(일반 주행 | 음악 재생 | 배달앱 실행)을
 *       바꿀 때마다 .sheet-body 의 innerHTML 을 통째로 다시 그린다.
 *       → 이 드롭인은 DOM 변경(MutationObserver)을 지켜보다가 배달앱 실행 탭이 선택되면
 *          #fp-demo-sheet[data-mxv13-state="delivery"] 표식을 붙이고,
 *          우측 화면 점유 패널(#fpd-occ) 안에 「전환 확인 창 동작 안내」(.mxv13-guide) 를 한 번 주입한다.
 *       → 숨김은 전부 CSS(final_polish_v43113.css): 크기 5단 줄(#fpd-sizes) · [이 크기로 사용](#fpd-apply)
 *          · 우측 화면 점유 %/px 수치 · 머리 배지(#fpd-badge) 만 배달앱 실행 탭에서 숨김.
 *          일반 주행 · 음악 재생 탭에서는 아무것도 바뀌지 않는다(정상 노출).
 *
 *  #73  넓은 화면(≥560px：폴드 펼침·태블릿·가로)은 CSS 미디어쿼리가 담당하고,
 *       이 스크립트는 html[data-mxv13-wide] 표식 + Leaflet 지도 크기 재측정(리사이즈 시)만 보조한다.
 *
 *  · Node 테스트용으로 순수 확인 함수를 named export 로도 제공한다(DOM 없으면 부트하지 않음).
 * ═══════════════════════════════════════════════════════════════════════════════ */

export const MXV13_VERSION = "4.3.113";
export const MXV13_WIDE_MIN = 560;          /* 폴드 펼침·태블릿 기준 폭(px) — CSS 미디어쿼리와 동일 */
export const MXV13_WIDE_MIN_H = 480;        /* 높이 480px 미만의 아주 낮은 가로 폰(780×360 등)은 제외 — CSS 와 동일 */
export const MXV13_COLUMN_MAX = 520;        /* 중앙 컬럼 최대 폭(px) — app.css #app max-width 와 동일 */

export const MXV13_GUIDE_HTML = [
  '<div class="mxv13-guide" id="mxv13-fpd-guide" role="note" aria-label="전환 확인 창 동작 안내">',
  '  <div class="mxv13-guide-kicker"><span class="mxv13-guide-dot" aria-hidden="true"></span>전환 확인 창</div>',
  '  <div class="mxv13-guide-title">배달앱이 실행 중이면<br>1탭 전환 창이 떠요</div>',
  '  <ul class="mxv13-guide-list">',
  '    <li><b>배민·쿠팡</b> 등 배달앱이 켜져 있을 때만 나타나요</li>',
  '    <li><b>배달로 전환</b>을 누르면 바로 배달 모드<br><b>일반 유지</b>를 누르면 그대로예요</li>',
  '    <li>크기 조절 없이 화면에 맞춰 <b>자동</b>으로 떠요</li>',
  '  </ul>',
  '</div>',
].join("");

/* ─────────────────────────── #72 — 배달앱 실행 탭 판정 ─────────────────────────── */

/** 시트 안에서 지금 선택된 미리보기 탭 키(normal | music | delivery)를 읽는다. */
export function readFpdState(wrap) {
  try {
    if (!wrap) return null;
    const btn = wrap.querySelector('#fpd-state-seg [data-fpd-state][aria-pressed="true"]');
    const k = btn && btn.getAttribute("data-fpd-state");
    if (k === "normal" || k === "music" || k === "delivery") return k;
    /* aria-pressed 가 아직 없으면 버튼 클래스(.on) 로 폴백 */
    const on = wrap.querySelector('#fpd-state-seg [data-fpd-state].on');
    const k2 = on && on.getAttribute("data-fpd-state");
    return (k2 === "normal" || k2 === "music" || k2 === "delivery") ? k2 : "normal";
  } catch (e) { return null; }
}

/** 배달앱 실행 탭에서만 숨겨야 하는 컨트롤(검수·진단용 목록). */
export const MXV13_DELIVERY_HIDE = Object.freeze([
  "#fpd-sizes", "#fpd-apply", "#fpd-badge",
  "#fpd-occ > .fpd-occ-k", "#fpd-occ > .fpd-occ-v", "#fpd-occ > .fpd-occ-d",
  "#fpd-occ > .fpd-occ-s", "#fpd-occ > .fpd-occ-note",
]);

/** 현재 DOM 에 #72 표식(data-mxv13-state)과 안내문을 적용. 적용된 탭 키를 돌려준다. */
export function applyFloatDemoMode(doc) {
  try {
    const D = doc || (typeof document !== "undefined" ? document : null);
    if (!D) return null;
    const wrap = D.getElementById("fp-demo-sheet");
    if (!wrap) return null;
    const st = readFpdState(wrap) || "normal";
    if (wrap.getAttribute("data-mxv13-state") !== st) wrap.setAttribute("data-mxv13-state", st);
    const sheet = wrap.closest ? wrap.closest(".sheet") : null;
    if (sheet && sheet.getAttribute("data-mxv13-fpd") !== st) sheet.setAttribute("data-mxv13-fpd", st);
    const occ = wrap.querySelector("#fpd-occ");
    if (occ && !occ.querySelector(".mxv13-guide")) occ.insertAdjacentHTML("beforeend", MXV13_GUIDE_HTML);
    const guide = occ && occ.querySelector(".mxv13-guide");
    if (guide) {
      /* 숨김 상태를 스크린리더에도 반영 */
      const hidden = st === "delivery" ? "true" : "false";
      if (guide.getAttribute("aria-hidden") !== hidden) guide.setAttribute("aria-hidden", hidden);
      for (const sel of ["#fpd-sizes", "#fpd-apply"]) {
        const el = wrap.querySelector(sel);
        if (el) {
          if (st === "delivery") { if (el.getAttribute("aria-hidden") !== "true") el.setAttribute("aria-hidden", "true"); }
          else if (el.hasAttribute("aria-hidden")) el.removeAttribute("aria-hidden");
        }
      }
    }
    return st;
  } catch (e) { return null; }
}

/* ─────────────────────────── #73 — 와이드(폴드 펼침·태블릿) 표식 ─────────────────────────── */

/** 뷰포트 폭·높이 → 와이드 모드 여부(폭 ≥560px · 높이 ≥480px). 순수 함수(테스트용). */
export function isWideViewport(width, height) {
  if (!(Number(width) >= MXV13_WIDE_MIN)) return false;
  if (height === undefined || height === null) return true;
  return Number(height) >= MXV13_WIDE_MIN_H;
}

/** 중앙 컬럼 좌우 여백(px) = max(0, (vw - 520) / 2). */
export function columnGutter(width) {
  const w = Number(width) || 0;
  return Math.max(0, Math.round(((w - MXV13_COLUMN_MAX) / 2) * 100) / 100);
}

function applyWideFlag(doc) {
  try {
    const D = doc || document;
    const w = (typeof window !== "undefined" && window.innerWidth) || D.documentElement.clientWidth || 0;
    const h = (typeof window !== "undefined" && window.innerHeight) || D.documentElement.clientHeight || 0;
    const wide = isWideViewport(w, h);
    const de = D.documentElement;
    if (wide && de.getAttribute("data-mxv13-wide") !== "1") de.setAttribute("data-mxv13-wide", "1");
    else if (!wide && de.hasAttribute("data-mxv13-wide")) de.removeAttribute("data-mxv13-wide");
    const g = columnGutter(w);
    if (de.style.getPropertyValue("--mxv13-gutter") !== (g + "px")) de.style.setProperty("--mxv13-gutter", g + "px");
    return wide;
  } catch (e) { return false; }
}

/* ─────────────────────────── 부트 ─────────────────────────── */

const IS_BROWSER = typeof window !== "undefined" && typeof document !== "undefined";

function boot() {
  if (!IS_BROWSER) return;
  applyWideFlag();
  applyFloatDemoMode();
  window.addEventListener("resize", () => { applyWideFlag(); }, { passive: true });
  try {
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === "childList") {
          const t = m.target;
          if (t && (t.id === "modal-root" || t.id === "fp-demo-sheet" || (t.closest && t.closest("#fp-demo-sheet")) || (t.querySelector && t.querySelector("#fp-demo-sheet")) || (t.id === "app"))) {
            applyFloatDemoMode();
          }
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
}

if (IS_BROWSER) {
  window.__mxv13Final = {
    version: MXV13_VERSION,
    wideMin: MXV13_WIDE_MIN,
    wideMinH: MXV13_WIDE_MIN_H,
    columnMax: MXV13_COLUMN_MAX,
    guideHTML: MXV13_GUIDE_HTML,
    hideSelectors: MXV13_DELIVERY_HIDE,
    applyFloatDemoMode: () => applyFloatDemoMode(),
    readFpdState,
    isWideViewport,
    columnGutter,
    wideNow: () => document.documentElement.getAttribute("data-mxv13-wide") === "1",
    applyWideFlag: () => applyWideFlag(),
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}
