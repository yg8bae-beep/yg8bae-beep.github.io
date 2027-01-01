

const BETA_REPORT_BADGE = true;  

const _flagOn = () => (typeof window.BETA_REPORT_BADGE === "boolean" ? window.BETA_REPORT_BADGE : BETA_REPORT_BADGE);

let _raf = 0;

function _openErrorReport() {
  const fn = window.__MR_OPEN_ERROR_REPORT;
  if (typeof fn === "function") {
    try { fn(); return true; } catch (e) {   }
  }
  return false;
}

 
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
  const left = tr.left - hr.left;           
  const top = tr.bottom - hr.top + 6;      /* v4.3.124: 10 → 6 (버튼 간격 균일) */
  el.style.setProperty("left", left.toFixed(2) + "px", "important");
  el.style.setProperty("top", top.toFixed(2) + "px", "important");
  /* v4.3.133 최종 마감 — OSM 저작자 표기(© OpenStreetMap contributors)를 가리지 않게:
     기본 자리(메뉴 버튼 바로 아래)가 표기 줄과 겹치면(짧은 화면에서 지도 채팅 HUD 가 접혀 표기가 제자리로 내려올 때)
     [오류] 버튼을 [메뉴] 버튼과 같은 줄 오른쪽으로 비켜 놓는다. 겹치지 않으면 기본 자리 그대로. */
  try {
    const wrap = document.querySelector("#screen-map .leaflet-bottom.leaflet-right") || document.querySelector("#screen-map .leaflet-bottom");
    const ac = wrap ? (wrap.querySelector(".leaflet-control-attribution") || wrap) : null;
    if (ac) {
      const ar = ac.getBoundingClientRect();
      const bw = el.offsetWidth || 56, bh = el.offsetHeight || 46;
      const bx = hr.left + left, by = hr.top + top;
      const ox = Math.min(bx + bw, ar.right) - Math.max(bx, ar.left);
      const oy = Math.min(by + bh, ar.bottom) - Math.max(by, ar.top);
      if (ar.width > 2 && ar.height > 2 && ox > 2 && oy > 2) {
        el.style.setProperty("left", (tr.right - hr.left + 6).toFixed(2) + "px", "important");
        el.style.setProperty("top", (tr.top - hr.top).toFixed(2) + "px", "important");
      }
    }
  } catch (e) {   }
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
  try { document.documentElement.dataset.betaReportBadge = on ? "1" : "0"; } catch (e) {   }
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
     
    setInterval(() => {
      if (!_flagOn()) return;
      if (!document.getElementById("beta-report-btn")) _apply();
      else _schedule();
    }, 1000);
  } catch (e) {   }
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
} catch (e) {   }

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", _wire, { once: true });
else _wire();
