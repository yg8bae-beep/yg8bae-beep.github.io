


export const MXV13_VERSION = "4.3.113";
export const MXV13_WIDE_MIN = 560;           
export const MXV13_WIDE_MIN_H = 480;         
export const MXV13_COLUMN_MAX = 520;         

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

 

 
export function readFpdState(wrap) {
  try {
    if (!wrap) return null;
    const btn = wrap.querySelector('#fpd-state-seg [data-fpd-state][aria-pressed="true"]');
    const k = btn && btn.getAttribute("data-fpd-state");
    if (k === "normal" || k === "music" || k === "delivery") return k;
     
    const on = wrap.querySelector('#fpd-state-seg [data-fpd-state].on');
    const k2 = on && on.getAttribute("data-fpd-state");
    return (k2 === "normal" || k2 === "music" || k2 === "delivery") ? k2 : "normal";
  } catch (e) { return null; }
}

 
export const MXV13_DELIVERY_HIDE = Object.freeze([
  "#fpd-sizes", "#fpd-apply", "#fpd-badge",
  "#fpd-occ > .fpd-occ-k", "#fpd-occ > .fpd-occ-v", "#fpd-occ > .fpd-occ-d",
  "#fpd-occ > .fpd-occ-s", "#fpd-occ > .fpd-occ-note",
]);

 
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

 

 
export function isWideViewport(width, height) {
  if (!(Number(width) >= MXV13_WIDE_MIN)) return false;
  if (height === undefined || height === null) return true;
  return Number(height) >= MXV13_WIDE_MIN_H;
}

 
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
