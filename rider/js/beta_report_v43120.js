/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.120 — 지도 [! 오류] 테스터 오류 제보 버튼 (드롭인 · #80837·#80842·#81600·#81605·#81610)
 *   "맵 한쪽에 테스터들 오류 버튼 만들어놔 빨간색 ! 등으로 강조해서"
 *   "너무 크다 / 라인은 맞춰야지 / 대기업 바이브!!!!"
 *   · [제보]·[메뉴] 와 같은 가로 폭(56) · 같은 둥근 네모(radius 16px) · 같은 왼쪽 라인(left 오차 0px) ·
 *     같은 세로 간격(10px)으로 [메뉴] 바로 아래에 배치한다. 높이만 컴팩트 46px (44~48px · 장갑 터치 OK).
 *   · 탭 1번 → 기존 1탭 오류 제보 시트(openErrorReportSheet) 즉시 열기.
 *   · 지도 메뉴 펼침 · 날씨 예보 팝업 동안에는 CSS(fix_v43120.css)로 숨겨 겹침 0.
 *   · 정식 출시 때 강조 끄기: 아래 BETA_REPORT_BADGE = false
 *     (또는 부팅 전 window.BETA_REPORT_BADGE=false — 런타임엔 window.__MR_BETA_REPORT.apply()).
 * ═══════════════════════════════════════════════════════════════════════════════ */
const BETA_REPORT_BADGE = true; /* v4.3.120 · 정식 출시 때 false → 빨간 ! 배지 안내 제거 */

const _flagOn = () => (typeof window.BETA_REPORT_BADGE === "boolean" ? window.BETA_REPORT_BADGE : BETA_REPORT_BADGE);

let _raf = 0;

function _openErrorReport() {
  const fn = window.__MR_OPEN_ERROR_REPORT;
  if (typeof fn === "function") {
    try { fn(); return true; } catch (e) { /* ignore */ }
  }
  return false;
}

/* [제보]·[메뉴] 와 같은 왼쪽 라인·세로 간격(10px) — [메뉴] 버튼 실측값 그대로 복사한다. */
function _reposition() {
  _raf = 0;
  const el = document.getElementById("beta-report-btn");
  if (!el) return;
  const host = document.getElementById("map-ui");
  const toggle = document.getElementById("fab-menu-toggle");
  if (!host || !toggle) return;
  const hr = host.getBoundingClientRect();
  const tr = toggle.getBoundingClientRect();
  if (hr.height < 1 || tr.height < 1) return;
  const left = tr.left - hr.left;          /* [메뉴] 실제 left — X축 오차 0.0px */
  const top = tr.bottom - hr.top + 10;     /* [메뉴] 실측 bottom + 10px — 세로 간격 동일 */
  el.style.setProperty("left", left.toFixed(2) + "px", "important");
  el.style.setProperty("top", top.toFixed(2) + "px", "important");
}

function _schedule() {
  if (_raf) return;
  try { _raf = requestAnimationFrame(_reposition); } catch (e) { _reposition(); }
}

function _build() {
  const host = document.getElementById("map-ui");
  if (!host) return null;
  let el = document.getElementById("beta-report-btn");
  if (!el) {
    el = document.createElement("button");
    el.id = "beta-report-btn";
    el.type = "button";
    el.className = "brb-fab";
    el.setAttribute("aria-label", "테스터 오류 제보 — 탭 한 번으로 오류 신고 창 열기");
    el.setAttribute("aria-haspopup", "dialog");
    el.innerHTML = '<svg class="brb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5.2v8.6"/><circle cx="12" cy="18.4" r="1.5" fill="currentColor" stroke="none"/></svg><span class="brb-lbl" aria-hidden="true">오류</span>';
    el.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      _openErrorReport();
    });
    host.appendChild(el);
  }
  return el;
}

function _apply() {
  const on = _flagOn();
  try { document.documentElement.dataset.betaReportBadge = on ? "1" : "0"; } catch (e) { /* ignore */ }
  const cur = document.getElementById("beta-report-btn");
  if (!on) {
    if (cur) cur.remove();
    return;
  }
  if (!cur) _build();
  _schedule();
  setTimeout(_schedule, 120);
  setTimeout(_schedule, 420);
}

function _wire() {
  _apply();
  try {
    window.addEventListener("resize", _schedule, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(_schedule);
      ["#map-fabs", "#map-quick-left", "#map-feature-tips", "#map-top", "#topbar"].forEach((sel) => {
        const el = document.querySelector(sel);
        if (el) ro.observe(el);
      });
    }
    if (typeof MutationObserver !== "undefined") {
      const fabs = document.getElementById("map-fabs");
      if (fabs) new MutationObserver(_schedule).observe(fabs, { attributes: true, attributeFilter: ["class", "style"] });
      const mid = document.getElementById("map-mid");
      if (mid) new MutationObserver(_schedule).observe(mid, { childList: true, subtree: false });
    }
    /* [메뉴] 버튼이 없는 순간(재렌더 등)에도 버튼이 사라지지 않게 1초 안전 점검 */
    setInterval(() => {
      if (!_flagOn()) return;
      if (!document.getElementById("beta-report-btn")) _apply();
      else _schedule();
    }, 1000);
  } catch (e) { /* ignore */ }
}

try {
  window.BETA_REPORT_BADGE = BETA_REPORT_BADGE;
  window.__MR_BETA_REPORT = {
    flag: BETA_REPORT_BADGE,
    isOn: () => _flagOn(),
    apply: _apply,
    open: _openErrorReport,
    reposition: _reposition,
    el: () => document.getElementById("beta-report-btn"),
  };
} catch (e) { /* ignore */ }

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", _wire, { once: true });
else _wire();
