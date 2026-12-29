/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 — #70 라디오 시트 개편 · #63/#64 버튼 ON/OFF 통일
 *   짝 CSS: css/radio_buttons_v43113.css
 *
 *  #70 라디오 시트
 *   ① 채널 목록 앞 동그란 ▶ 버튼 제거 — 행 전체 탭 = 즉시 재생 · 우측 ☆ 만 유지
 *   ② 현재 **재생 중인** 채널만 노란 테두리/배경 + 미니 EQ
 *   ③ P0 스크롤: .sheet-body(overflow:hidden) 안에서 잘리던 목록을 .rb-list 내부 세로 스크롤로
 *      복구(고정 높이 flex:1 1 0 · min-height:0 · overflow-y:auto)
 *   ④ 장르 세분화 — 실제 보유 채널(RADIO_CHANNELS 102 in-app + 11 외부)의 실장르 10종을
 *      읽어 '전체 · 인기 FM · K-Pop · 힙합 · 시티팝 · Lo-Fi · 재즈 · 록/인디 · EDM · 앰비언트 ·
 *      클래식 · 뉴스/시사 · 즐겨찾기' 1줄 가로 스크롤 칩(스크롤바 숨김)으로
 *      · 채널이 0개인 장르(트로트·발라드·팝·심야 토크)는 자동 제외
 *   ⑤ 맵 위 중복 음악/라디오 버튼(#map-media-fab) 숨김 — 상단 헤더 [음악]/EQ 1곳만
 *
 *  #63·#64 버튼 ON/OFF 통일
 *   ⑥ 메뉴/지도/시트 버튼의 중복 [ON]/[OFF] 알약 글자 제거 → 노란 활성 점등(.on)만
 *      · 상세 모드 칩(과속 후방/전방/전체/숨김, 콜맵 전체/배민/쿠팡)은 유지
 *      · 짧은 탭 = ON/OFF 토글(앱 기존) · 롱프레스 = 설정/세부 기능(앱 기존 + #63 핀업) 그대로
 *
 *  원본 파일 수정 0 — radio_ux_v43110.js 의 공개 API(window.__riderRadioUx)와 시트 DOM 만 사용.
 * ═══════════════════════════════════════════════════════════════════════════════ */
import { RADIO_CHANNELS } from "./radio-data.js";

(function () {
  "use strict";
  if (window.__riderRadioButtons) return;

  const VERSION = "4.3.113";
  const LS = "rider_radio_rb_v43113";

  const byId = new Map(RADIO_CHANNELS.map((c) => [c.id, c]));
  const isExt = (c) => !!c && c.playMode === "external_link";
  const isInApp = (c) => !!c && !isExt(c) && !!c.streamUrl;
  const tierRank = (c) => (c.tier === "core" ? 0 : c.tier === "news_ref" ? 1 : 2);
  const sortInApp = (a, b) =>
    (a.top || 99) - (b.top || 99) || tierRank(a) - tierRank(b) || String(a.name).localeCompare(String(b.name));
  const sortExt = (a, b) => String(a.name).localeCompare(String(b.name));
  const shortGenre = (g) => String(g || "라디오").split(" / ")[0] || "라디오";
  function esc(x) {
    return String(x == null ? "" : x).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  /* ── 장르 세분화 — 데이터의 실장르 라벨(RADIO_GENRE_ORDER 10종)을 짧은 칩 이름으로 ── */
  const DATA_GENRES = [
    { id: "kpop", dg: "K-Pop / 가요 / 한국 음악", label: "K-Pop", title: "K-Pop · 가요 · 한국 음악" },
    { id: "hiphop", dg: "힙합 / R&B / 소울", label: "힙합", title: "힙합 · R&B · 소울" },
    { id: "citypop", dg: "시티팝 / 신스웨이브 / 드라이브", label: "시티팝", title: "시티팝 · 신스웨이브 · 드라이브" },
    { id: "lofi", dg: "Lo-Fi / 칠홉", label: "Lo-Fi", title: "Lo-Fi · 칠홉" },
    { id: "jazz", dg: "재즈 / 카페 / 라운지", label: "재즈", title: "재즈 · 카페 · 라운지" },
    { id: "rock", dg: "록 / 인디 / 메탈", label: "록/인디", title: "록 · 인디 · 메탈" },
    { id: "edm", dg: "일렉 / EDM / 하우스", label: "EDM", title: "일렉 · EDM · 하우스" },
    { id: "ambient", dg: "앰비언트 / 수면 / 칠아웃", label: "앰비언트", title: "앰비언트 · 수면 · 칠아웃" },
    { id: "classic", dg: "클래식", label: "클래식", title: "클래식" },
    { id: "news", dg: "뉴스 / 토크 (참고)", label: "뉴스/시사", title: "뉴스 · 토크" },
  ];

  /* 실제 채널이 있는 장르만 — 칩 순서: 전체 · 인기 FM · (실보유 장르) · 즐겨찾기 */
  const GENRES = [];
  const GENRE_BY_ID = {};
  GENRES.push({ id: "all", label: "전체", inApp: RADIO_CHANNELS.filter(isInApp).length, ext: RADIO_CHANNELS.filter(isExt).length });
  GENRES.push({ id: "popular", label: "인기 FM", inApp: RADIO_CHANNELS.filter((c) => isInApp(c) && c.top).length, ext: 0 });
  for (const g of DATA_GENRES) {
    const inApp = RADIO_CHANNELS.filter((c) => isInApp(c) && c.genre === g.dg).length;
    const ext = RADIO_CHANNELS.filter((c) => isExt(c) && c.genre === g.dg).length;
    if (inApp + ext > 0) {
      const entry = { id: g.id, label: g.label, title: g.title, dg: g.dg, inApp, ext };
      GENRES.push(entry);
      GENRE_BY_ID[g.id] = entry;
    }
  }
  GENRES.push({ id: "fav", label: "즐겨찾기", inApp: 0, ext: 0 });

  /* ── 상태 ─────────────────────────────────────────────────────────────────── */
  function loadState() {
    try {
      const o = JSON.parse(localStorage.getItem(LS) || "null");
      if (o && typeof o === "object" && GENRES.some((g) => g.id === o.genre)) return { genre: o.genre };
    } catch (e) {}
    return { genre: "popular" };
  }
  const state = loadState();
  function saveState() {
    try { localStorage.setItem(LS, JSON.stringify({ genre: state.genre })); } catch (e) {}
  }

  /* ── DOM refs ─────────────────────────────────────────────────────────────── */
  let rbSheet = null, host = null, genresEl = null, listEl = null;
  let lastSig = "", lastGenre = "";
  let moRqu = null, moModal = null, modalTimer = 0;

  function ux() { try { return window.__riderRadioUx || null; } catch (e) { return null; } }
  function curState() { try { const u = ux(); return u && typeof u.current === "function" ? u.current() : null; } catch (e) { return null; } }
  function favList() { try { const u = ux(); return u && typeof u.favs === "function" ? u.favs() : []; } catch (e) { return []; } }

  /* ── 행 / 섹션 HTML — 앞 ▶ 아이콘 없음 · 행 전체 탭(data-rqu-id) · 재생 중만 rb-live ── */
  function rowHTML(c, cur) {
    const ext = isExt(c);
    const live = !ext && !!cur && cur.playing === true && cur.id === c.id;
    const fav = favList().includes(c.id);
    const sub = ext ? "공식 앱·웹에서 열기" : (shortGenre(c.genre) + (c.note ? " · " + c.note : ""));
    const eq = live ? '<span class="rb-eq rqu-eq rqu-eq-on rqu-eq-sm" aria-hidden="true"><i></i><i></i><i></i></span>' : "";
    return `<div class="rqu-row rb-row${live ? " on rb-live" : ""}${ext ? " ext" : ""}" role="listitem" data-rqu-row="${esc(c.id)}" data-rb-row="${esc(c.id)}" data-rb-live="${live ? "1" : "0"}">
    <button class="rqu-row-main rb-row-main" type="button" data-rqu-id="${esc(c.id)}" aria-pressed="${live ? "true" : "false"}" aria-label="${esc(c.name)} ${ext ? "공식 앱으로 열기" : (live ? "일시정지" : "재생")}">
      ${eq}<span class="rqu-row-txt"><b class="rqu-row-name">${esc(c.name)}</b><small class="rqu-row-sub">${esc(sub)}</small></span>
    </button>
    <button class="rqu-row-fav${fav ? " on" : ""}" type="button" data-rqu-fav="${esc(c.id)}" aria-label="${esc(c.name)} 즐겨찾기 ${fav ? "해제" : "추가"}" aria-pressed="${fav ? "true" : "false"}">${fav ? "★" : "☆"}</button>
  </div>`;
  }
  function secHTML(title, count) {
    return `<div class="rqu-sec rb-sec"><span>${esc(title)}</span><em>${esc(count)}</em></div>`;
  }

  function buildListHTML() {
    const cur = curState();
    const gid = state.genre;
    let html = "";
    if (gid === "fav") {
      const rows = favList().map((id) => byId.get(id)).filter(Boolean);
      if (!rows.length) html += '<div class="rqu-hint rb-hint">아직 즐겨찾기한 채널이 없어요 — 채널 오른쪽 ☆를 누르면 여기에 모여요.</div>';
      else html += secHTML("★ 즐겨찾기", `${rows.length}개`) + rows.map((c) => rowHTML(c, cur)).join("");
    } else if (gid === "popular") {
      const rows = RADIO_CHANNELS.filter((c) => isInApp(c) && c.top).sort((a, b) => a.top - b.top);
      html += secHTML("인기 FM", `${rows.length}개`) + rows.map((c) => rowHTML(c, cur)).join("");
    } else if (gid === "all") {
      const top = RADIO_CHANNELS.filter((c) => isInApp(c) && c.top).sort((a, b) => a.top - b.top);
      const rest = RADIO_CHANNELS.filter((c) => isInApp(c) && !c.top).sort(sortInApp);
      const ext = RADIO_CHANNELS.filter(isExt).sort(sortExt);
      html += secHTML("인기 FM", `${top.length}개`) + top.map((c) => rowHTML(c, cur)).join("");
      html += secHTML("전체 채널", `${rest.length}개`) + rest.map((c) => rowHTML(c, cur)).join("");
      if (ext.length) html += secHTML("공식 앱·웹에서 열기", `${ext.length}개`) + ext.map((c) => rowHTML(c, cur)).join("");
    } else {
      const g = GENRE_BY_ID[gid];
      if (!g) return "";
      const rows = RADIO_CHANNELS.filter((c) => isInApp(c) && c.genre === g.dg).sort(sortInApp);
      const ext = RADIO_CHANNELS.filter((c) => isExt(c) && c.genre === g.dg).sort(sortExt);
      html += secHTML(g.title, `${rows.length}개${ext.length ? ` · 공식앱 ${ext.length}` : ""}`);
      html += rows.map((c) => rowHTML(c, cur)).join("");
      if (ext.length) html += secHTML("공식 앱·웹에서 열기", `${ext.length}개`) + ext.map((c) => rowHTML(c, cur)).join("");
    }
    html += '<button class="rqu-more-btn rb-more-btn" type="button" data-rb-more="1" aria-label="전체 채널 · 장르 · 공식 앱 · 내 링크 더보기">전체 채널 · 장르 · 공식 앱 · 내 링크 더보기 ›</button>';
    return html;
  }

  function genresHTML() {
    return GENRES.map((g) =>
      `<button class="rb-genre${state.genre === g.id ? " on" : ""}" type="button" role="tab" aria-selected="${state.genre === g.id ? "true" : "false"}" data-rb-genre="${g.id}">${esc(g.label)}</button>`
    ).join("");
  }

  function renderGenres() {
    if (!genresEl) return;
    const html = genresHTML();
    if (genresEl.__rbHtml !== html) { genresEl.innerHTML = html; genresEl.__rbHtml = html; }
  }
  function renderList(keepScroll) {
    if (!listEl) return;
    const prevTop = keepScroll ? listEl.scrollTop : 0;
    listEl.innerHTML = buildListHTML();
    if (keepScroll) listEl.scrollTop = prevTop; else listEl.scrollTop = 0;
  }

  function curSig() {
    const cur = curState();
    return [state.genre, cur && cur.id, cur && cur.playing ? 1 : 0, (cur && cur.status) || "", favList().join(","), RADIO_CHANNELS.length].join("|");
  }
  function syncList(force) {
    if (!host || !host.isConnected) return;
    const genreChanged = state.genre !== lastGenre;
    if (genreChanged) { lastGenre = state.genre; renderGenres(); renderList(false); lastSig = curSig(); return; }
    const sig = curSig();
    if (force || sig !== lastSig) { lastSig = sig; renderGenres(); renderList(true); }
  }

  function setGenre(id) {
    if (!GENRES.some((g) => g.id === id)) return false;
    state.genre = id;
    saveState();
    lastGenre = "";
    if (host && host.isConnected) {
      renderGenres();
      lastGenre = id;
      renderList(false);
      lastSig = curSig();
    }
    return true;
  }

  /* radio_ux 원본 목록/칩 제거(숨김 대신 DOM 에서도 제거 → 앞 ▶ 0건) — 더보기 버튼은 레거시 진입용으로 유지 */
  function sweepRqu() {
    try {
      const rqu = rbSheet && rbSheet.querySelector("#rqu-sheet");
      if (!rqu) return;
      rqu.querySelectorAll(":scope > .rqu-chips, :scope > .rqu-list").forEach((el) => el.remove());
    } catch (e) {}
  }

  function ensureHost() {
    const sheet = document.querySelector("#modal-root .sheet.sheet-rqu");
    if (!sheet) { rbSheet = null; host = null; genresEl = null; listEl = null; lastSig = ""; lastGenre = ""; return; }
    if (rbSheet !== sheet) { rbSheet = sheet; host = null; genresEl = null; listEl = null; lastSig = ""; lastGenre = ""; }
    const rqu = sheet.querySelector("#rqu-sheet");
    if (!rqu) return;
    let h = sheet.querySelector("#rb-host");
    if (!h) {
      h = document.createElement("div");
      h.id = "rb-host"; h.className = "rb-host";
      h.innerHTML = '<div class="rb-genres" role="tablist" aria-label="라디오 장르 — 옆으로 넘겨 고르기" id="rb-genres"></div><div class="rb-list" role="list" aria-label="라디오 채널 목록" id="rb-list"></div>';
      rqu.insertAdjacentElement("afterend", h);
      host = h; genresEl = h.querySelector("#rb-genres"); listEl = h.querySelector("#rb-list");
      lastGenre = ""; lastSig = "";
      try { if (moRqu) moRqu.disconnect(); } catch (e) {}
      if (typeof MutationObserver !== "undefined") {
        try {
          moRqu = new MutationObserver(() => { sweepRqu(); });
          moRqu.observe(rqu, { childList: true });
        } catch (e) {}
      }
      sweepRqu();
      syncList(true);
    } else if (h !== host) {
      host = h; genresEl = h.querySelector("#rb-genres"); listEl = h.querySelector("#rb-list");
      lastSig = ""; lastGenre = "";
    }
    sweepRqu();
  }

  /* ── #63·#64 ON/OFF 통일 ─────────────────────────────────────────────────── */
  const ONOFF_SUFFIX = /^(.*?\S)\s*[:：]?\s*(ON|OFF)$/;
  const TOGGLE_TEXT_SEL = "#mo-overlay, .room-opt-btn, .rsw-loc, #ro-loc, #ro-notify, #bss-closed-toggle, #bss-layer-toggle, #mm-shuffle";

  function normalizeOnoff() {
    try {
      document.querySelectorAll(TOGGLE_TEXT_SEL).forEach((el) => {
        const raw = (el.textContent || "").trim();
        const m = raw.match(ONOFF_SUFFIX);
        if (!m) return;
        const base = String(m[1]).replace(/[\s:：]+$/, "").trim();
        const on = m[2] === "ON";
        if (!base) return;
        if (raw !== base) el.textContent = base;
        el.classList.toggle("on", on);
        const want = on ? "true" : "false";
        if (el.getAttribute("aria-pressed") !== want) el.setAttribute("aria-pressed", want);
        if (el.getAttribute("data-rb-on") !== (on ? "1" : "0")) el.setAttribute("data-rb-on", on ? "1" : "0");
      });
      /* 지도 메뉴 부가 라벨의 ON/OFF 알약(핀업 등) · 카메라 팝업 전방/후방 ON/OFF → data-rb-onoff 로 숨김
       *  (app.js 가 지도 재렌더마다 textContent 를 다시 'ON'/'OFF' 로 쓰므로 글자는 건드리지 않고
       *   숨김 표시 속성만 유지 — 깜빡임·재기록 경쟁 0) */
      document.querySelectorAll("#map-fabs .mc-sub, #fab-cam-pop .fcp-btn small").forEach((el) => {
        const t = (el.textContent || "").trim();
        if (t === "ON" || t === "OFF") {
          if (el.getAttribute("data-rb-onoff") !== "1") el.setAttribute("data-rb-onoff", "1");
          const v = t === "ON" ? "1" : "0";
          if (el.getAttribute("data-rb-on") !== v) el.setAttribute("data-rb-on", v);
        } else if (t !== "" && el.hasAttribute("data-rb-onoff")) {
          el.removeAttribute("data-rb-onoff");
        }
      });
    } catch (e) {}
  }

  /* ── #75088 맵 위 중복 음악/라디오 버튼 숨김 ──────────────────────────────
   *  app.js mapSideColLayout 이 리사이즈·상태변화마다 #map-media-fab 에 인라인
   *  display:inline-flex !important 를 다시 걸기 때문에, 속성 변경을 즉시 감시해
   *  display:none !important 로 되돌린다(마이크로태스크 → 페인트 전에 반영, 깜빡임 0). */
  let mmfEl = null, mmfMo = null;
  function suppressMapMediaEl(el) {
    if (!el) return;
    try {
      if (el.style.getPropertyValue("display") !== "none" || el.style.getPropertyPriority("display") !== "important") {
        el.style.setProperty("display", "none", "important");
      }
      if (el.getAttribute("aria-hidden") !== "true") el.setAttribute("aria-hidden", "true");
      if (el.getAttribute("data-rb-suppressed") !== "1") el.setAttribute("data-rb-suppressed", "1");
    } catch (e) {}
  }
  function watchMapMedia() {
    const el = document.getElementById("map-media-fab");
    if (el === mmfEl) { if (el) suppressMapMediaEl(el); return; }
    try { if (mmfMo) mmfMo.disconnect(); } catch (e) {}
    mmfMo = null; mmfEl = el || null;
    if (!el) return;
    suppressMapMediaEl(el);
    try {
      mmfMo = new MutationObserver(() => suppressMapMediaEl(el));
      mmfMo.observe(el, { attributes: true, attributeFilter: ["style", "class", "hidden", "aria-hidden"] });
    } catch (e) {}
  }

  /* ── 전역 클릭 가로채기: 장르 칩 · 더보기 ─────────────────────────────────── */
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    try {
      const g = t.closest("[data-rb-genre]");
      if (g) {
        e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        setGenre(g.getAttribute("data-rb-genre"));
        try { if (window.__rider && window.__rider.actions && window.__rider.actions.sfx) window.__rider.actions.sfx("tick"); } catch (err) {}
        return;
      }
      const m = t.closest("[data-rb-more]");
      if (m) {
        e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        const mb = document.querySelector("#rqu-sheet > .rqu-more-btn");
        if (mb) { try { mb.click(); } catch (err) {} }
        return;
      }
    } catch (err) {}
  }, true);

  /* ── 관찰자 · 주기 동기화 ─────────────────────────────────────────────────── */
  function hookModal() {
    const root = document.getElementById("modal-root");
    if (!root) { setTimeout(hookModal, 400); return; }
    if (moModal) return;
    try {
      moModal = new MutationObserver(() => scheduleModal());
      moModal.observe(root, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  }
  function scheduleModal() {
    if (modalTimer) return;
    modalTimer = setTimeout(() => {
      modalTimer = 0;
      try { ensureHost(); } catch (e) {}
      try { normalizeOnoff(); } catch (e) {}
    }, 40);
  }

  let tickN = 0;
  function tick() {
    try { ensureHost(); } catch (e) {}
    try { syncList(false); } catch (e) {}
    try { normalizeOnoff(); } catch (e) {}
    try { watchMapMedia(); } catch (e) {}
    tickN++;
  }

  function boot() {
    hookModal();
    tick();
    setInterval(tick, 180);
    try {
      if (typeof MutationObserver !== "undefined" && document.body) {
        const moBody = new MutationObserver(() => {
          if (!mmfEl || !mmfEl.isConnected) { try { watchMapMedia(); } catch (e) {} }
        });
        moBody.observe(document.body, { childList: true, subtree: false });
      }
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  /* ── 검증용 공개 핸들 ─────────────────────────────────────────────────────── */
  try {
    window.__riderRadioButtons = {
      version: VERSION,
      genres: () => GENRES.map((g) => ({ id: g.id, label: g.label, inApp: g.inApp, ext: g.ext, total: g.inApp + g.ext })),
      genre: () => state.genre,
      setGenre,
      listCount: () => document.querySelectorAll("#rb-list .rqu-row").length,
      totalChannels: RADIO_CHANNELS.length,
      inAppChannels: RADIO_CHANNELS.filter(isInApp).length,
      extChannels: RADIO_CHANNELS.filter(isExt).length,
      liveIds: () => Array.from(document.querySelectorAll("#rb-list .rqu-row[data-rb-live='1']")).map((e) => e.getAttribute("data-rb-row")),
      host: () => !!(host && host.isConnected),
      scrollInfo: () => {
        const l = document.querySelector("#rb-list");
        if (!l) return null;
        const r = l.getBoundingClientRect();
        return { scrollTop: l.scrollTop, scrollH: l.scrollHeight, clientH: l.clientHeight, top: Math.round(r.top), bottom: Math.round(r.bottom), overflowY: getComputedStyle(l).overflowY, touchAction: getComputedStyle(l).touchAction };
      },
      chipInfo: () => {
        const c = document.querySelector("#rb-genres");
        if (!c) return null;
        const r = c.getBoundingClientRect();
        return { scrollLeft: c.scrollLeft, scrollW: c.scrollWidth, clientW: c.clientWidth, h: Math.round(r.height), overflowX: getComputedStyle(c).overflowX, wrap: getComputedStyle(c).flexWrap, count: c.querySelectorAll(".rb-genre").length, labels: Array.from(c.querySelectorAll(".rb-genre")).map((b) => b.textContent.trim()), sbH: c.offsetHeight - c.clientHeight };
      },
      refresh: () => { try { ensureHost(); syncList(true); normalizeOnoff(); watchMapMedia(); } catch (e) {} },
      mediaFab: () => {
        const el = document.getElementById("map-media-fab");
        if (!el) return null;
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        return { shown: r.width > 0 && r.height > 0 && cs.display !== "none" && cs.visibility !== "hidden", display: cs.display, inline: el.style.display, cls: el.className, rect: { w: Math.round(r.width), h: Math.round(r.height) } };
      },
    };
  } catch (e) {}
})();
