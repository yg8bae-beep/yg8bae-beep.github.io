/* ═══════════════════════════════════════════════════════════════════════════
   v4.3.125 UI 폴리시 오버레이 JS (로컬 전용 패치 · classic script)
   · ticket-gift.js 보다 먼저 실행되도록 index.html 에서 그 앞에 로드한다.
   구성
     1) P1-01  복권 404 7일 백오프 키(rider_ticket_state_404_v1) 부팅 1회 자동 제거
     2) F-01   메뉴 서랍 [닫기] → 목록 밖 하단 푸터 분리 + 스크롤 힌트 상태 관리
     3) F-04   개러지 일반 모드 바이크 탭 → 바이크 상세 시트(선택/이동 안내)
   기존 파일 수정 0 · nav_hud_v43116.js / checkCameraAlert 무관
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__v43125UiPolish) return;
  window.__v43125UiPolish = { version: "4.3.125", boot: Date.now(), ticket: null, drawer: null, bikeDetailAt: 0 };

  /* ─────────────────────────────────────────────────────────────────────────
     1) P1-01 · 복권 404 7일 백오프 키 — 부팅 1회 자동 제거 + 재기록 차단
     - live_fix_v43114.js(ticketMark404/patchTicketApi) · ticket-gift.js(stopStatePolling/refresh)가
       쓰는 키를 이 세션에서 더 이상 저장하지 않는다(부팅 1회 삭제 · 세션 동안 재기록만 막음).
     - Worker 1.0.36 배포 후 기존 기기가 최대 7일 + 재시작까지 복권 UI가 고정되던 문제 해소.
     ───────────────────────────────────────────────────────────────────────── */
  var TICKET_BACKOFF_KEY = "rider_ticket_state_404_v1";
  (function ticketBackoffPatch() {
    var removed = false, prevRaw = null;
    try {
      prevRaw = window.localStorage.getItem(TICKET_BACKOFF_KEY);
      if (prevRaw !== null) { window.localStorage.removeItem(TICKET_BACKOFF_KEY); removed = true; }
    } catch (e) {}
    var blocked = 0;
    try {
      var proto = window.Storage && window.Storage.prototype;
      if (proto && !proto.__v43125SetItemPatched) {
        var origSet = proto.setItem;
        proto.setItem = function (k, v) {
          try {
            if (this === window.localStorage && String(k) === TICKET_BACKOFF_KEY) { blocked += 1; return; }
          } catch (e) {}
          return origSet.apply(this, arguments);
        };
        proto.__v43125SetItemPatched = true;
        proto.__v43125OrigSetItem = origSet;
      }
    } catch (e) {}
    window.__v43125UiPolish.ticket = {
      key: TICKET_BACKOFF_KEY,
      removedAtBoot: removed,
      prev: prevRaw ? String(prevRaw).slice(0, 120) : null,
      blockedWrites: function () { return blocked; },
      stored: function () { try { return window.localStorage.getItem(TICKET_BACKOFF_KEY); } catch (e) { return "err"; } }
    };
  })();

  /* ─────────────────────────────────────────────────────────────────────────
     2) F-01 · 메뉴 서랍 [닫기] 를 목록 밖 하단 푸터로
     ───────────────────────────────────────────────────────────────────────── */
  var FOOT_ID = "v43125-drawer-foot";
  var POLISH_CLS = "v43125-footer-on";
  var MORE_CLS = "v43125-has-more";
  var MAX_VAR = "--v43125-drawer-max";
  var DR_ = { foot: null, moved: 0, restored: 0 };

  function drRefs() {
    return {
      sm: document.getElementById("screen-map"),
      fabs: document.getElementById("map-fabs"),
      toggle: document.getElementById("fab-menu-toggle"),
      mid: document.querySelector("#screen-map .map-mid")
    };
  }
  function drEnsureFoot(fabs) {
    var foot = document.getElementById(FOOT_ID);
    if (!foot) {
      foot = document.createElement("div");
      foot.id = FOOT_ID;
      foot.className = "vi25-drawer-foot";
      foot.setAttribute("role", "group");
      foot.setAttribute("aria-label", "메뉴 닫기");
      if (fabs && fabs.parentNode) fabs.parentNode.insertBefore(foot, fabs.nextSibling);
    }
    return foot;
  }
  function drUpdateHint(r) {
    try {
      var more = (r.fabs.scrollHeight - r.fabs.scrollTop - r.fabs.clientHeight) > 2;
      r.sm.classList.toggle(MORE_CLS, !!more);
      window.__v43125UiPolish.drawer.hasMore = !!more;
    } catch (e) {}
  }
  function drLayout() {
    var r = drRefs();
    if (!r.sm || !r.fabs || !r.toggle || !r.mid) return;
    if (!r.sm.classList.contains(POLISH_CLS)) return;
    try {
      var fTop = r.fabs.getBoundingClientRect().top;
      // 기준은 탭바 상단(고정) — .map-mid 는 서랍 내용이 넘치면 flex-shrink 로 줄어들어 측정이 순환하므로 쓰지 않는다.
      var tab = document.getElementById("tabbar");
      var limit = tab ? tab.getBoundingClientRect().top : r.mid.getBoundingClientRect().bottom + 12;
      var footH = (r.toggle.parentNode && r.toggle.parentNode.id === FOOT_ID) ? r.toggle.parentNode.getBoundingClientRect().height : r.toggle.getBoundingClientRect().height;
      if (!(footH > 0)) footH = 42;
      var max = Math.floor(limit - 12 - fTop - footH);
      if (max < 120) max = 120;
      var cur = r.sm.style.getPropertyValue(MAX_VAR);
      var next = max + "px";
      if (cur !== next) r.sm.style.setProperty(MAX_VAR, next);
      window.__v43125UiPolish.drawer.maxH = max;
      window.__v43125UiPolish.drawer.calc = { limit: Math.round(limit), fTop: Math.round(fTop), footH: Math.round(footH), max: max, at: Date.now() };
      drUpdateHint(r);
    } catch (e) {}
  }
  function drSync() {
    var r = drRefs();
    if (!r.sm || !r.fabs || !r.toggle || !r.mid) return;
    var open = r.fabs.classList.contains("open") && r.sm.classList.contains("menu-open");
    window.__v43125UiPolish.drawer = window.__v43125UiPolish.drawer || {};
    if (open) {
      var foot = drEnsureFoot(r.fabs);
      if (r.toggle.parentNode !== foot) {
        if (r.toggle.classList.contains("fab-menu-toggle")) foot.appendChild(r.toggle);
        DR_.moved += 1;
      }
      DR_.foot = foot;
      r.sm.classList.add(POLISH_CLS);
      drLayout();
      // 레이아웃 확정 뒤 재계산(열림 직후 .map-quick-left 등 HUD 전환·폰트 로드 지연 대비)
      requestAnimationFrame(function () { drLayout(); });
      setTimeout(function () { drLayout(); }, 80);
      setTimeout(function () { drLayout(); }, 320);
    } else {
      r.sm.classList.remove(POLISH_CLS, MORE_CLS);
      if (r.toggle.parentNode !== r.fabs && r.toggle.classList.contains("fab-menu-toggle")) {
        r.fabs.appendChild(r.toggle);
        DR_.restored += 1;
      }
      r.sm.style.removeProperty(MAX_VAR);
    }
    window.__v43125UiPolish.drawer.moved = DR_.moved;
    window.__v43125UiPolish.drawer.restored = DR_.restored;
    window.__v43125UiPolish.drawer.footerOn = r.sm.classList.contains(POLISH_CLS);
  }

  function drInit() {
    var r = drRefs();
    if (!r.sm || !r.fabs || !r.toggle) return;
    // 클릭 이벤트 전파(같은 태스크) 중에 토글을 옮기면 app.js 의 '지도 탭 시 서랍 닫기'에 걸리므로
    // 옮기기는 다음 태스크(setTimeout 0)로 미룬다 — 그 전까지 토글은 #map-fabs 안에 남아 있다.
    var pend = false;
    function scheduleSync() {
      if (pend) return;
      pend = true;
      setTimeout(function () { pend = false; drSync(); }, 0);
    }
    var mo = new MutationObserver(function () { scheduleSync(); });
    mo.observe(r.fabs, { attributes: true, attributeFilter: ["class"] });
    mo.observe(r.sm, { attributes: true, attributeFilter: ["class"] });
    r.fabs.addEventListener("scroll", function () { drUpdateHint(r); }, { passive: true });
    window.addEventListener("resize", function () { requestAnimationFrame(drLayout); });
    try { if (window.visualViewport) window.visualViewport.addEventListener("resize", function () { requestAnimationFrame(drLayout); }); } catch (e) {}
    // 열림 상태에서 서랍 크기/위치가 바뀌면(하위 팝업·HUD 전환·회전) 다시 계산
    try {
      var ro = new ResizeObserver(function () { if (r.sm.classList.contains(POLISH_CLS)) requestAnimationFrame(drLayout); });
      ro.observe(r.fabs);
    } catch (e) {}
    drSync();
  }

  /* ─────────────────────────────────────────────────────────────────────────
     3) F-04 · 개러지 일반 모드(비편집) 바이크 탭 → 바이크 상세 시트
     ───────────────────────────────────────────────────────────────────────── */
  function bikeInfoById(id) {
    try {
      var g = window.__GARAGE_V41__;
      var list = (g && g.bikes) || [];
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    } catch (e) {}
    return null;
  }
  var SLOT_LABEL = { B1: "B1 주차칸", B2: "B2 주차칸", B3: "B3 주차칸" };

  function openBikeDetail(it) {
    var room = it.closest(".gv4-room");
    if (!room) return;
    var id = it.getAttribute("data-gv4-item") || "";
    var at = it.getAttribute("data-gv4-at") || "";
    var info = bikeInfoById(id);
    var name = (info && info.name) || id || "바이크";
    var img = (info && info.img) || "";
    var isMe = false;
    try { isMe = (room.closest("#p120-room") || document).getAttribute("data-gv4-isMe") === "1"; } catch (e) {}
    var asset = "";
    try {
      var im = it.querySelector("img.gv4-it-img");
      if (im && im.getAttribute("src")) asset = im.getAttribute("src");
    } catch (e) {}
    if (!asset && img) {
      try { asset = "assets/garage_v41/" + img; } catch (e) {}
    }
    var api = window.__rider || {};
    var openSheet = api.openSheet;
    window.__v43125UiPolish.bikeDetailAt = Date.now();
    window.__v43125UiPolish.lastBike = { id: id, name: name, at: at };
    if (typeof openSheet !== "function") {
      try { if (api.toast) api.toast(name + " · " + (SLOT_LABEL[at] || at), "ok"); } catch (e) {}
      return;
    }
    var body =
      '<div class="vi25-bike-detail">' +
        '<div class="vi25-bike-hero">' + (asset ? '<img src="' + String(asset).replace(/"/g, "&quot;") + '" alt="">' : "") + '</div>' +
        '<div class="vi25-bike-meta"><span>놓인 자리</span><b>' + (SLOT_LABEL[at] || at || "개러지") + '</b></div>' +
        '<p class="vi25-bike-note">개러지 무대에 놓인 바이크예요. 배치 편집에서 다른 주차칸으로 옮기거나 보관할 수 있어요.</p>' +
        (isMe ? '<button class="btn btn-primary btn-block" type="button" id="vi25-bike-edit">배치 편집에서 옮기기</button>' : "") +
        '<button class="btn btn-ghost btn-block" type="button" data-close>닫기</button>' +
      '</div>';
    try {
      openSheet({
        title: name,
        desc: (SLOT_LABEL[at] || at || "내 개러지") + " · 개러지 무대",
        body: body,
        onMount: function (el, close) {
          var b = el.querySelector("#vi25-bike-edit");
          if (b) b.addEventListener("click", function () {
            try { close(); } catch (e) {}
            // closeSheet() 가 프로필 시트를 다시 마운트하므로(개러지 DOM 재생성) 준비될 때까지 기다렸다가 편집 모드 진입
            var tries = 0;
            (function waitGarage() {
              tries += 1;
              var g = window.__GARAGE_V41__;
              var room = document.querySelector("#p120-room .gv4-room");
              if (g && room && tries < 40) {
                try {
                  if (g.ui && !g.ui().edit) g.toggleEdit(true);
                  setTimeout(function () { try { g.pick(id); } catch (e) {} }, 160);
                } catch (e) {}
                return;
              }
              if (tries < 40) setTimeout(waitGarage, 100);
            })();
          });
        }
      });
    } catch (e) {
      try { if (api.toast) api.toast(name + " · " + (SLOT_LABEL[at] || at), "ok"); } catch (e2) {}
    }
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var it = t.closest(".gv4-it-bike");
    if (!it) return;
    var room = it.closest(".gv4-room");
    if (!room) return;
    if (room.getAttribute("data-gv4-editmode") === "1") return; // 편집 모드는 기존 pick() 이 처리
    ev.preventDefault();
    ev.stopPropagation();
    openBikeDetail(it);
  }, true);

  /* ─────────────────────────────────────────────────────────────────────────
     부팅
     ───────────────────────────────────────────────────────────────────────── */
  function boot() {
    try { drInit(); } catch (e) {}
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
