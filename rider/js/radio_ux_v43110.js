/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.110 — 라디오 UX 독립 모듈
 *  1) 지도(메인) 1탭 미니 오디오 바 — [이전 · 재생/정지 · 다음] 44~48px+ + 현재 채널명 + 접기
 *     · 하단 채팅 HUD · 탭바 · 오류 버튼 · 우측 FAB 실측 회피(겹침 0) · 자리가 좁으면 자동 접힘
 *  2) 라디오 시트 5칩 분류 — [인기 FM | 가요/트로트 | 힙합/팝 | 심야 토크 | 즐겨찾기] (기존 102채널 전부 활용)
 *     · 채널별 즐겨찾기 토글(rider_radio_favs_v1) · 마지막 재생 채널(rider_radio_last_v1) 기억
 *  3) 자동 볼륨 덕킹 — sound.js 의 mxm:soundplay 이벤트(단속 경고음·알림/벨) 수신 → radio.js setDuck(0.27) → 부드럽게 복귀
 *  4) 이퀄라이저 실제 재생 상태 동기화 — rs_playing / ms_playing / extM + visibilitychange
 *     · 미재생·백그라운드에서는 .rqu-eq / #map-media-fab .mmf-eq 애니메이션 완전 정지
 *  · 기존 app.js 는 건드리지 않는다 — window.__rider 공개 API + 캡처 클릭 가로채기만 사용
 * ═══════════════════════════════════════════════════════════════════════════════ */
import { RADIO_CHANNELS, RADIO_TOP_IDS } from "./radio-data.js";

const LS_FAVS = "rider_radio_favs_v1";
const LS_LAST = "rider_radio_last_v1";
const LS_UX = "rider_radio_ux_v43110";

const DUCK_FACTOR = 0.27;          /* 경고음·알림 재생 중 라디오 출력 배율(약 27%) */
const DUCK_HOLD_PAD_MS = 180;      /* 소리 길이 + 여유 */
const DUCK_RETURN_MS = 650;        /* 복귀 램프(부드럽게) */
const DUCK_KINDS = {
  camera: 680, camWarn: 900, rear_cam: 680, alert: 680, safety: 680, sos: 680,
  ring: 840, chime2: 420, delivery_call: 1200,
};

const CHIPS = [
  { id: "popular", label: "인기 FM" },
  { id: "kr", label: "가요/트로트" },
  { id: "hiphop", label: "힙합/팝" },
  { id: "night", label: "심야 토크" },
  { id: "fav", label: "즐겨찾기" },
];
const CHIP_TITLE = {
  popular: "인기 FM",
  kr: "가요/트로트",
  hiphop: "힙합/팝",
  night: "심야 토크",
  fav: "★ 즐겨찾기",
};

const byId = new Map(RADIO_CHANNELS.map((c) => [c.id, c]));
const IN_APP = RADIO_CHANNELS.filter((c) => c.playMode !== "external_link" && !!c.streamUrl);
const EXT = RADIO_CHANNELS.filter((c) => c.playMode === "external_link");

/* 102개 in_app 채널을 3개 음악 칩에 빠짐없이 1:1 배분 (+ 외부 공식앱 채널도 같은 칩에) */
const GENRE_BUCKET = {
  "K-Pop / 가요 / 한국 음악": "kr",
  "힙합 / R&B / 소울": "hiphop",
  "일렉 / EDM / 하우스": "hiphop",
  "시티팝 / 신스웨이브 / 드라이브": "hiphop",
  "록 / 인디 / 메탈": "hiphop",
  "Lo-Fi / 칠홉": "hiphop",
  "뉴스 / 토크 (참고)": "night",
  "앰비언트 / 수면 / 칠아웃": "night",
  "재즈 / 카페 / 라운지": "night",
  "클래식": "night",
};
function bucketOf(ch) { return (ch && GENRE_BUCKET[ch.genre]) || "hiphop"; }
function sortChip(a, b) {
  return (a.top || 99) - (b.top || 99)
    || (a.tier === "core" ? 0 : 1) - (b.tier === "core" ? 0 : 1)
    || String(a.name).localeCompare(String(b.name));
}

/* ── 저장소 헬퍼 ─────────────────────────────────────────────── */
function readJson(key, fb) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
function writeJson(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } }
function favs() { const a = readJson(LS_FAVS, []); return Array.isArray(a) ? a.filter((x) => typeof x === "string" && byId.has(x)) : []; }
function isFav(id) { return favs().includes(id); }
function toggleFav(id) {
  if (!id || !byId.has(id)) return false;
  let a = favs(); const had = a.includes(id);
  a = had ? a.filter((x) => x !== id) : [id, ...a.filter((x) => x !== id)];
  writeJson(LS_FAVS, a.slice(0, 40));
  return !had;
}
function lastSavedId() { try { return localStorage.getItem(LS_LAST) || ""; } catch (e) { return ""; } }

const ui = { chip: "popular", folded: false };
(function loadUi() {
  const saved = readJson(LS_UX, null);
  if (saved && typeof saved === "object") {
    if (CHIPS.some((c) => c.id === saved.chip)) ui.chip = saved.chip;
    ui.folded = !!saved.folded;
  }
})();
function persistUi() { writeJson(LS_UX, { chip: ui.chip, folded: !!ui.folded }); }

/* ── 상태 접근 (app.js 내부를 건드리지 않고 공개 API만) ───────── */
function riderState() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
function station() { const S = riderState(); return S && S.radioStation ? S.radioStation : null; }
function nowState() {
  const st = station();
  if (st && st.state) return st.state;
  return { channelId: null, name: "", genre: "", playing: false, status: "idle", vol: 70, error: "" };
}
function radioApi() { try { return (window.__rider && window.__rider.radio) || null; } catch (e) { return null; } }
function isPlaying() { const s = nowState(); return !!(s && s.playing === true); }
function currentId() {
  const s = nowState();
  if (s && s.channelId && byId.has(s.channelId)) return s.channelId;
  const l = lastSavedId();
  if (l && byId.has(l) && byId.get(l).playMode !== "external_link") return l;
  const first = RADIO_TOP_IDS && RADIO_TOP_IDS[0];
  return first && byId.has(first) ? first : (IN_APP[0] && IN_APP[0].id) || "";
}
function statusLabel(s) {
  if (!s || !s.channelId) return s && s.status === "error" ? "연결 오류" : (isPlaying() ? "재생 중" : "대기");
  if (s.status === "playing" || s.playing === true) return "재생 중";
  if (s.status === "loading") return "연결 중…";
  if (s.status === "paused") return "일시정지";
  if (s.status === "error") return "연결 오류";
  return "대기";
}
function genreShort(g) { return String(g || "라디오").split(" / ")[0] || "라디오"; }
function esc(x) {
  return String(x == null ? "" : x).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
function snd(k) { try { if (window.__rider && window.__rider.actions && window.__rider.actions.sfx) window.__rider.actions.sfx(k || "tick"); } catch (e) {} }
function toast(msg) { try { if (window.__rider && window.__rider.actions && window.__rider.actions.toast) window.__rider.actions.toast(msg); } catch (e) {} }
function openExternal(ch) {
  const url = ch && (ch.homepage || ch.url);
  if (!url) return false;
  try { if (window.AndroidRider && typeof window.AndroidRider.openExternalUrl === "function" && window.AndroidRider.openExternalUrl(url)) return true; } catch (e) {}
  try { const w = window.open(url, "_blank", "noopener"); if (w) return true; } catch (e) {}
  try { location.href = url; return true; } catch (e) {}
  return false;
}

/* ── 아이콘 ──────────────────────────────────────────────────── */
const SVG_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.22.68l10.4-6.8a.8.8 0 0 0 0-1.36L9.22 4.52A.8.8 0 0 0 8 5.2Z"/></svg>';
const SVG_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.3" y="5" width="4.2" height="14" rx="1.3"/></svg>';
const SVG_PREV = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5.6 5h2.2v14H5.6z"/><path d="M19.4 5.6v12.8a.7.7 0 0 1-1.1.6l-8.3-6.4a.7.7 0 0 1 0-1.2l8.3-6.4a.7.7 0 0 1 1.1.6Z"/></svg>';
const SVG_NEXT = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.2 5h2.2v14h-2.2z"/><path d="M4.6 5.6v12.8a.7.7 0 0 0 1.1.6l8.3-6.4a.7.7 0 0 0 0-1.2L5.7 5a.7.7 0 0 0-1.1.6Z"/></svg>';
const SVG_CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 14.5 12 8.5l6 6"/></svg>';
const SVG_EXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 16 16 8"/><path d="M9 8h7v7"/></svg>';
function eqHTML(small) {
  return `<span class="rqu-eq${small ? " rqu-eq-sm" : ""}" aria-hidden="true"><i></i><i></i><i></i>${small ? "" : "<i></i>"}</span>`;
}

/* ═══════════════════════ 1) 1탭 미니 오디오 바 ═══════════════════════ */
let elBar = null;
let lastBarSig = "";
function buildBar() {
  if (elBar || !document.body) return;
  elBar = document.createElement("div");
  elBar.id = "rqu-bar";
  elBar.className = "rqu-bar hidden";
  elBar.setAttribute("role", "region");
  elBar.setAttribute("aria-label", "라디오 미니 컨트롤 — 이전 · 재생/정지 · 다음");
  elBar.innerHTML = `
    <div class="rqu-bar-top">
      <span class="rqu-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <button class="rqu-name-btn" type="button" data-rqu-act="open" aria-label="라디오 목록 열기">
        <b class="rqu-name">라디오</b><small class="rqu-sub">한 번 눌러 듣기 · 인기 FM</small>
      </button>
      <button class="rqu-fold" type="button" data-rqu-act="fold" aria-label="라디오 바 접기" aria-expanded="true">${SVG_CHEV}</button>
    </div>
    <div class="rqu-bar-main">
      <button class="rqu-skip rqu-prev" type="button" data-rqu-act="prev" aria-label="이전 채널">${SVG_PREV}<span>이전</span></button>
      <button class="rqu-play" type="button" data-rqu-act="toggle" aria-label="라디오 재생" aria-pressed="false">${SVG_PLAY}<span>재생</span></button>
      <button class="rqu-skip rqu-next" type="button" data-rqu-act="next" aria-label="다음 채널"><span>다음</span>${SVG_NEXT}</button>
    </div>`;
  document.body.appendChild(elBar);
  elBar.addEventListener("click", onBarClick);
  renderBar();
}

function renderBar() {
  if (!elBar) return;
  const s = nowState();
  const id = currentId();
  const ch = byId.get(id);
  const playing = isPlaying();
  const ducked = duckLevel < 0.92;
  elBar.classList.toggle("rqu-playing", playing);
  elBar.classList.toggle("rqu-folded", !!ui.folded);
  elBar.classList.toggle("rqu-ducked", ducked);
  const nm = elBar.querySelector(".rqu-name");
  if (nm) nm.textContent = ch ? ch.name : "라디오";
  const sb = elBar.querySelector(".rqu-sub");
  if (sb) {
    if (ducked) sb.textContent = "자동 볼륨↓ · 곧 복귀";
    else if (ch) sb.textContent = (!s.channelId && !playing ? "탭해서 듣기 · " : (statusLabel(s) + " · ")) + genreShort(ch.genre);
    else sb.textContent = "한 번 눌러 듣기 · 인기 FM";
  }
  const eq = elBar.querySelector(".rqu-eq");
  if (eq) eq.classList.toggle("rqu-eq-on", playing);
  const pb = elBar.querySelector(".rqu-play");
  if (pb) {
    pb.innerHTML = (playing ? SVG_PAUSE : SVG_PLAY) + `<span>${playing ? "정지" : "재생"}</span>`;
    pb.setAttribute("aria-label", playing ? "라디오 일시정지" : "라디오 재생");
    pb.setAttribute("aria-pressed", playing ? "true" : "false");
  }
  const fb = elBar.querySelector(".rqu-fold");
  if (fb) { fb.setAttribute("aria-label", ui.folded ? "라디오 바 펼치기" : "라디오 바 접기"); fb.setAttribute("aria-expanded", ui.folded ? "false" : "true"); }
  const nb = elBar.querySelector(".rqu-name-btn");
  if (nb) nb.setAttribute("aria-label", `${ch ? ch.name : "라디오"} — 라디오 목록 열기`);
  applyEq(true);
}

function onBarClick(e) {
  const b = e.target && e.target.closest ? e.target.closest("[data-rqu-act]") : null;
  if (!b || !elBar || !elBar.contains(b)) return;
  e.preventDefault(); e.stopPropagation();
  const a = b.dataset.rquAct;
  if (a === "prev") { snd("tick"); doSkip(-1); }
  else if (a === "next") { snd("tick"); doSkip(1); }
  else if (a === "toggle") { snd("tick"); doToggle(); }
  else if (a === "fold") { ui.folded = !ui.folded; persistUi(); snd("tick"); renderBar(); scheduleLayout(); }
  else if (a === "open") { snd("tick"); openRquSheet(); }
  lastBarSig = "";
  renderBar();
  if (sheetOpen && !volBusy()) renderSheet(true);
}

/* ── 재생 제어 ─────────────────────────────────────────────── */
function doPlay(id) {
  const a = radioApi(); const ch = byId.get(id);
  if (!a || !ch) return false;
  if (ch.playMode === "external_link") { openExternal(ch); return false; }
  let r = null;
  try { r = a.play(id); } catch (e) { r = null; }
  if (r && r.ok === false) { toast(r.error || "재생할 수 없어요"); return false; }
  renderBar(); if (sheetOpen && !volBusy()) renderSheet(true);
  setTimeout(() => {
    try {
      const s = nowState();
      if (s && s.status === "error" && s.error) toast(s.error);
      renderBar(); if (sheetOpen && !volBusy()) renderSheet(true);
    } catch (e) {}
  }, 90);
  return true;
}
function doToggle() {
  const a = radioApi(); if (!a) return;
  const s = nowState(); const id = currentId();
  if (s && s.playing === true) { try { a.pause(); } catch (e) {} renderBar(); if (sheetOpen && !volBusy()) renderSheet(true); return; }
  if (s && s.channelId === id && s.status === "paused" && s.engine && s.engine !== "none") {
    try { a.resume(); } catch (e) {}
    renderBar(); if (sheetOpen && !volBusy()) renderSheet(true); return;
  }
  doPlay(id);
}
function doSkip(dir) {
  const ids = queueIdsForCurrent();
  if (!ids.length) { toast("이 분류에 재생할 채널이 없어요"); return; }
  const curId = currentId();
  const i = ids.indexOf(curId);
  let nextId;
  if (i < 0) nextId = dir > 0 ? ids[0] : ids[ids.length - 1];
  else nextId = ids[(i + dir + ids.length) % ids.length];
  if (nextId === curId) { if (!isPlaying()) doPlay(nextId); return; }
  doPlay(nextId);
}

/* ═══════════════════════ 2) 5칩 분류 목록 ═══════════════════════ */
function chipInAppIds(chip) {
  if (chip === "fav") return favs().map((id) => byId.get(id)).filter((c) => c && c.playMode !== "external_link" && c.streamUrl).map((c) => c.id);
  if (chip === "popular") return IN_APP.filter((c) => c.top).sort((a, b) => a.top - b.top).map((c) => c.id);
  return IN_APP.filter((c) => bucketOf(c) === chip).sort(sortChip).map((c) => c.id);
}
function queueIdsForCurrent() {
  const ids = chipInAppIds(ui.chip);
  const curId = currentId();
  if (!ids.length || ids.includes(curId)) return ids;
  const st = station();
  if (st && typeof st.queueIds === "function") {
    try { const q = st.queueIds(); if (Array.isArray(q) && q.length && q.includes(curId)) return q; } catch (e) {}
  }
  return ids;
}
function chipListForSheet(chip) {
  if (chip === "fav") return favs().map((id) => byId.get(id)).filter(Boolean);
  if (chip === "popular") return IN_APP.filter((c) => c.top).sort((a, b) => a.top - b.top);
  const inApp = IN_APP.filter((c) => bucketOf(c) === chip).sort(sortChip);
  const ext = EXT.filter((c) => bucketOf(c) === chip).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return inApp.concat(ext);
}

function rowHTML(ch, curId, playing) {
  const on = ch.id === curId;
  const ext = ch.playMode === "external_link";
  const fav = isFav(ch.id);
  const live = on && playing && !ext;
  const sub = ext ? "공식 앱·웹에서 열기" : (genreShort(ch.genre) + (ch.note ? " · " + ch.note : ""));
  const ico = live ? eqHTML(true) : (ext ? SVG_EXT : ((on && playing) ? SVG_PAUSE : SVG_PLAY));
  return `<div class="rqu-row${on ? " on" : ""}${ext ? " ext" : ""}" role="listitem" data-rqu-row="${esc(ch.id)}">
    <button class="rqu-row-main" type="button" data-rqu-id="${esc(ch.id)}" aria-pressed="${live ? "true" : "false"}" aria-label="${esc(ch.name)} ${ext ? "공식 앱으로 열기" : (live ? "일시정지" : "재생")}">
      <span class="rqu-row-ico" aria-hidden="true">${ico}</span>
      <span class="rqu-row-txt"><b class="rqu-row-name">${esc(ch.name)}</b><small class="rqu-row-sub">${esc(sub)}</small></span>
    </button>
    <button class="rqu-row-fav${fav ? " on" : ""}" type="button" data-rqu-fav="${esc(ch.id)}" aria-label="${esc(ch.name)} 즐겨찾기 ${fav ? "해제" : "추가"}" aria-pressed="${fav ? "true" : "false"}">${fav ? "★" : "☆"}</button>
  </div>`;
}

function sheetHTML(s, id) {
  const ch = byId.get(id);
  const playing = !!(s && s.playing === true);
  const fav = isFav(id);
  const stName = ch ? ch.name : "채널을 골라 주세요";
  const stSub = ch ? (statusLabel(s) + " · " + genreShort(ch.genre)) : "인기 FM에서 한 번 눌러 시작해요";
  const chips = CHIPS.map((c) => `<button class="rqu-chip${ui.chip === c.id ? " on" : ""}" type="button" role="tab" aria-selected="${ui.chip === c.id ? "true" : "false"}" data-rqu-chip="${c.id}">${esc(c.label)}</button>`).join("");
  const list = chipListForSheet(ui.chip);
  const inAppList = list.filter((c) => c.playMode !== "external_link");
  const extList = list.filter((c) => c.playMode === "external_link");
  let listHtml;
  if (ui.chip === "fav" && !list.length) {
    listHtml = `<div class="rqu-hint">아직 즐겨찾기한 채널이 없어요 — 채널 오른쪽 ☆를 누르면 여기에 모여요.</div>`;
  } else {
    listHtml = `<div class="rqu-sec"><span>${esc(CHIP_TITLE[ui.chip] || "채널")}</span><em>${inAppList.length}개${extList.length ? ` · 공식앱 ${extList.length}` : ""}</em></div>`;
    listHtml += inAppList.map((c) => rowHTML(c, id, playing)).join("");
    if (extList.length) listHtml += `<div class="rqu-sec"><span>공식 앱·웹에서 열기</span><em>${extList.length}개</em></div>` + extList.map((c) => rowHTML(c, id, playing)).join("");
  }
  return `<div class="rqu-now${playing ? " rqu-now-playing" : ""}" data-status="${esc(s.status || "idle")}">
      <div class="rqu-now-head">
        <span class="rqu-eq${playing ? " rqu-eq-on" : ""}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <div class="rqu-now-txt"><b class="rqu-now-name">${esc(stName)}</b><small class="rqu-now-sub">${esc(stSub)}</small></div>
        <button class="rqu-now-fav${fav ? " on" : ""}" type="button" data-rqu-fav="${esc(id)}" aria-label="현재 채널 즐겨찾기 ${fav ? "해제" : "추가"}" aria-pressed="${fav ? "true" : "false"}">${fav ? "★" : "☆"}</button>
      </div>
      <div class="rqu-vol"><input type="range" id="rqu-vol" min="0" max="100" step="5" value="${Number(s.vol) || 70}" aria-label="라디오 볼륨"><b id="rqu-vol-val">${Number(s.vol) || 70}%</b></div>
      <div class="rqu-ctrl">
        <button class="rqu-big rqu-big-skip" type="button" data-rqu-act="prev" aria-label="이전 채널">${SVG_PREV}<span>이전</span></button>
        <button class="rqu-big rqu-big-play" type="button" data-rqu-act="toggle" aria-label="${playing ? "일시정지" : "재생"}">${playing ? SVG_PAUSE : SVG_PLAY}<span>${playing ? "정지" : "재생"}</span></button>
        <button class="rqu-big rqu-big-skip" type="button" data-rqu-act="next" aria-label="다음 채널"><span>다음</span>${SVG_NEXT}</button>
      </div>
      ${s.error ? `<div class="rqu-err">${esc(s.error)}</div>` : ""}
    </div>
    <div class="rqu-chips" role="tablist" aria-label="라디오 분류 — 인기 FM · 가요/트로트 · 힙합/팝 · 심야 토크 · 즐겨찾기">${chips}</div>
    <div class="rqu-list" role="list" id="rqu-list">${listHtml}</div>
    <button class="rqu-more-btn" type="button" data-rqu-act="more">전체 채널 · 장르 · 공식 앱 · 내 링크 더보기 ›</button>`;
}

/* ── 라디오 시트 ─────────────────────────────────────────────── */
let sheetRoot = null, sheetEl = null, sheetOpen = false, lastSheetSig = "", lastSheetHtml = "", lastVolAt = 0;
function volBusy() {
  const ae = document.activeElement;
  return !!(ae && ae.id === "rqu-vol") || (Date.now() - lastVolAt < 700);
}
function openRquSheet() {
  tryInitApi();
  if (sheetOpen) return true;
  const r = window.__rider;
  if (!r || typeof r.openSheet !== "function") return false;
  r.openSheet({
    title: "라디오", desc: "", sheetClass: "sheet-radio sheet-media sheet-rqu",
    body: `<div id="rqu-sheet" class="rqu-sheet"></div>`,
    onMount(el, close) {
      sheetRoot = el; sheetEl = el.querySelector("#rqu-sheet"); sheetOpen = true; lastSheetSig = ""; lastSheetHtml = "";
      bindSheet(el); renderSheet(true);
    },
    onClose() { sheetOpen = false; sheetRoot = null; sheetEl = null; lastSheetSig = ""; lastSheetHtml = ""; },
  });
  return true;
}
function closeRquSheet() { try { if (window.__rider && window.__rider.closeSheet) window.__rider.closeSheet(); } catch (e) {} }

function bindSheet(root) {
  root.addEventListener("click", onSheetClick);
  root.addEventListener("input", onSheetInput);
  root.addEventListener("change", onSheetInput);
}
function onSheetInput(e) {
  const t = e.target;
  if (t && t.id === "rqu-vol") {
    const st = station(); if (!st) return;
    const v = st.setVolume(t.value); lastVolAt = Date.now();
    const lab = sheetEl && sheetEl.querySelector("#rqu-vol-val");
    if (lab) lab.textContent = `${v}%`;
  }
}
function onSheetClick(e) {
  const t = e.target && e.target.closest ? e.target : null;
  if (!t || !sheetRoot || !sheetRoot.contains(t)) return;
  const chipBtn = t.closest("[data-rqu-chip]");
  if (chipBtn) { ui.chip = chipBtn.dataset.rquChip || "popular"; persistUi(); snd("tick"); renderSheet(true); return; }
  const favBtn = t.closest("[data-rqu-fav]");
  if (favBtn) {
    e.preventDefault(); e.stopPropagation();
    const id = favBtn.getAttribute("data-rqu-fav");
    if (id) { const on = toggleFav(id); snd("tick"); toast(on ? "즐겨찾기에 추가했어요 ★" : "즐겨찾기에서 뺐어요"); renderSheet(true); }
    return;
  }
  const act = t.closest("[data-rqu-act]");
  if (act) {
    const a = act.dataset.rquAct;
    if (a === "prev") { snd("tick"); doSkip(-1); }
    else if (a === "next") { snd("tick"); doSkip(1); }
    else if (a === "toggle") { snd("tick"); doToggle(); }
    else if (a === "stop") { const st = station(); if (st) st.stop(); }
    else if (a === "more") {
      snd("tick");
      try { if (window.__rider && window.__rider.closeSheet) window.__rider.closeSheet(); } catch (e) {}
      if (typeof origOpenRadioSheet === "function") origOpenRadioSheet();
      return;
    }
    renderSheet(true); renderBar();
    return;
  }
  const row = t.closest("[data-rqu-id]");
  if (row) {
    const id = row.dataset.rquId; const ch = byId.get(id);
    if (!ch) return;
    if (ch.playMode === "external_link") { snd("tick"); openExternal(ch); return; }
    snd("tick");
    const cur = nowState();
    if (cur && cur.channelId === id && cur.playing) { const a = radioApi(); if (a) a.pause(); }
    else doPlay(id);
    renderSheet(true); renderBar();
  }
}

function renderSheet(force) {
  if (!sheetEl || !sheetEl.isConnected) return;
  const s = nowState();
  const id = currentId();
  const sig = [ui.chip, id, s.playing ? 1 : 0, s.status || "", s.vol, s.name || "", s.error || "", favs().join(",")].join("|");
  if (!force && sig === lastSheetSig) return;
  lastSheetSig = sig;
  const html = sheetHTML(s, id);
  if (html !== lastSheetHtml) { sheetEl.innerHTML = html; lastSheetHtml = html; }
  applyEq(true);
}

/* ═══════════════════════ 3) 자동 볼륨 덕킹 ═══════════════════════ */
let duckLevel = 1, lastDuckAt = 0, lastDuckKind = "";
const duckTimers = { hold: 0, raf: 0 };
function setDuckLevel(level) {
  const v = Math.max(0, Math.min(1, Number(level)));
  if (!Number.isFinite(v)) return;
  const wasDucked = duckLevel < 0.92;
  duckLevel = v;
  const st = station();
  if (st && typeof st.setDuck === "function") { try { st.setDuck(duckLevel); } catch (e) {} }
  const isD = duckLevel < 0.92;
  if (elBar) elBar.classList.toggle("rqu-ducked", isD);
  if (wasDucked !== isD) renderBar();
}
function cancelRamp() { if (duckTimers.raf) { try { cancelAnimationFrame(duckTimers.raf); } catch (e) {} duckTimers.raf = 0; } }
function startRamp(to, ms) {
  cancelRamp();
  const from = duckLevel;
  const nowFn = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());
  const t0 = nowFn();
  const step = () => {
    const p = Math.min(1, (nowFn() - t0) / ms);
    const e = p * p * (3 - 2 * p);
    if (p >= 1) { setDuckLevel(to); duckTimers.raf = 0; return; }
    setDuckLevel(from + (to - from) * e);
    duckTimers.raf = requestAnimationFrame(step);
  };
  duckTimers.raf = requestAnimationFrame(step);
}
function duckTrigger(kind, durMs) {
  const st = station();
  if (!st || typeof st.setDuck !== "function") return false;
  if (!isPlaying()) return false;
  const k = String(kind || "");
  const dur = Math.max(240, Number(durMs) || DUCK_KINDS[k] || 600);
  lastDuckAt = Date.now(); lastDuckKind = k;
  cancelRamp(); clearTimeout(duckTimers.hold);
  setDuckLevel(DUCK_FACTOR);
  duckTimers.hold = setTimeout(() => { startRamp(1, DUCK_RETURN_MS); }, dur + DUCK_HOLD_PAD_MS);
  return true;
}
function duckReset() {
  clearTimeout(duckTimers.hold); duckTimers.hold = 0; cancelRamp();
  if (duckLevel !== 1) setDuckLevel(1);
}
try {
  window.addEventListener("mxm:soundplay", (e) => {
    try {
      const d = (e && e.detail) || {};
      const kind = String(d.kind || "");
      if (Object.prototype.hasOwnProperty.call(DUCK_KINDS, kind)) duckTrigger(kind, d.durMs);
    } catch (err) {}
  });
} catch (e) {}

/* ═══════════════════════ 4) EQ 실제 재생 상태 동기화 ═══════════════════════ */
function eqState() {
  const S = riderState() || {};
  const rs = !!(S.radioStation && S.radioStation.state && S.radioStation.state.playing === true);
  const ms = !!(S.musicStation && S.musicStation.state && S.musicStation.state.playing === true);
  let extM = false;
  try { extM = !!(window.__mapMediaState && window.__mapMediaState.extM); } catch (e) {}
  let fabShown = false;
  try { const fab = document.getElementById("map-media-fab"); fabShown = !!(fab && !fab.classList.contains("hidden")); } catch (e) {}
  const hidden = !!document.hidden;
  return { rs_playing: rs, ms_playing: ms, extM, hidden, fabShown, on: !hidden && (rs || ms || extM) };
}
let lastEqKey = "";
function applyEq(force) {
  const s = eqState();
  const key = [s.rs_playing ? 1 : 0, s.ms_playing ? 1 : 0, s.extM ? 1 : 0, s.hidden ? 1 : 0, s.fabShown ? 1 : 0].join("");
  if (!force && key === lastEqKey) return s;
  lastEqKey = key;
  const root = document.documentElement;
  root.dataset.rqEq = s.on ? "on" : "off";
  root.dataset.rqBg = s.hidden ? "1" : "0";
  const bars = document.querySelectorAll(".rqu-eq i, #map-media-fab .mmf-eq i");
  bars.forEach((el) => {
    let live = false;
    if (s.on) {
      const fab = el.closest("#map-media-fab");
      if (fab) live = !fab.classList.contains("hidden");
      else live = !!el.closest(".rqu-eq-on");
    }
    if (live) {
      el.style.removeProperty("animation");
      el.style.removeProperty("transform");
    } else {
      el.style.setProperty("animation", "none", "important");
      el.style.setProperty("transform", "scaleY(.3)", "important");
    }
  });
  return s;
}

/* ═══════════════════════ 5) 배치 — 겹침 0 실측 ═══════════════════════ */
let layoutRaf = 0;
function scheduleLayout() {
  if (layoutRaf) return;
  layoutRaf = requestAnimationFrame(() => { layoutRaf = 0; layoutBar(); });
}
function fabsOpen() {
  const f = document.getElementById("map-fabs");
  return !!(f && f.classList.contains("open"));
}
function visibleRect(el) {
  if (!el || !el.isConnected) return null;
  try {
    if (el.classList && el.classList.contains("hidden")) return null;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse") return null;
    if (parseFloat(cs.opacity) === 0) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return r;
  } catch (e) { return null; }
}
/* v4.3.110 통합 검수: #mch-pop(HUD 투명도·숨기기 팝오버)이 HUD 위로 열리면 미니바가 그 위를 덮어 클릭을 가로챘다 → 팝오버도 장애물로 회피 */
const OBS_IDS = ["map-chat-hud", "map-chat-hud-reopen", "mch-pop", "map-log-btn", "tabbar", "map-media-fab", "tour-navi-hub", "map-rank-btn", "map-fit-chip", "map-feature-tips", "map-top", "map-quick-left", "map-bottom", "map-fabs"];
function collectObstacles() {
  const out = []; const seen = new Set();
  const add = (el) => {
    if (!el || seen.has(el) || (elBar && elBar.contains(el))) return;
    seen.add(el);
    const r = visibleRect(el);
    if (r) out.push(r);
  };
  for (const id of OBS_IDS) add(document.getElementById(id));
  document.querySelectorAll("#map-quick-left > *, #map-bottom button, #map-bottom-tools > *, #map-fabs > button, #map-bottom-row > *").forEach(add);
  return out;
}
function layoutBar() {
  if (!elBar) return;
  const S = riderState();
  const openNow = document.body.classList.contains("sheet-open") || !!document.querySelector("#modal-root .sheet-backdrop");
  const canShow = !!S && S.screen === "map" && !!(S.profile || S.authUser) && !openNow && !fabsOpen();
  if (!canShow) {
    if (!elBar.classList.contains("hidden")) elBar.classList.add("hidden");
    elBar.dataset.pos = "";
    return;
  }
  const vw = window.innerWidth || document.documentElement.clientWidth || 360;
  const vh = window.innerHeight || document.documentElement.clientHeight || 640;
  const obs = collectObstacles();
  const M = 8, GAP = 8, MINW = 200;
  const tryLayout = (folded) => {
    elBar.classList.remove("hidden");
    elBar.classList.toggle("rqu-folded", !!folded);
    elBar.classList.toggle("rqu-autofold", !!folded && !ui.folded);
    const H = elBar.offsetHeight || (folded ? 55 : 104);
    let left = M, right = vw - M, bottom = vh - M;
    for (const r of obs) {
      if (r.bottom <= vh * 0.45) continue;
      if (!(r.right > left + 4 && r.left < right - 4)) continue;
      const sideCol = (r.width < vw * 0.42 && r.height >= 44 && (r.left > vw * 0.55 || r.right < vw * 0.45));
      if (sideCol) continue;
      if (r.top - GAP < bottom) bottom = r.top - GAP;
    }
    for (let i = 0; i < 8; i++) {
      const top = bottom - H; let changed = false;
      for (const r of obs) {
        if (!(r.left < right - 0.5 && r.right > left + 0.5 && r.top < bottom - 0.5 && r.bottom > top + 0.5)) continue;
        const cx = (r.left + r.right) / 2;
        if (cx > vw / 2) {
          const nr = r.left - GAP;
          if (nr < right - 0.5) { right = nr; changed = true; if (right - left < MINW) return null; }
        } else {
          const nl = r.right + GAP;
          if (nl > left + 0.5) { left = nl; changed = true; if (right - left < MINW) return null; }
        }
      }
      if (!changed) break;
    }
    const top = bottom - H;
    let topLimit = 0;
    for (const id of ["map-top", "map-feature-tips"]) { const rr = visibleRect(document.getElementById(id)); if (rr) topLimit = Math.max(topLimit, rr.bottom); }
    if (top < topLimit + 2) return null;
    if (right - left < MINW) return null;
    for (const r of obs) {
      if (r.left < right - 0.5 && r.right > left + 0.5 && r.top < bottom - 0.5 && r.bottom > top + 0.5) return null;
    }
    return { left: Math.round(left), top: Math.round(top), width: Math.round(right - left), height: H };
  };
  let res = tryLayout(!!ui.folded);
  if (!res && !ui.folded) res = tryLayout(true);
  if (!res) { elBar.classList.add("hidden"); elBar.dataset.pos = ""; return; }
  elBar.classList.remove("hidden");
  elBar.style.left = res.left + "px";
  elBar.style.top = res.top + "px";
  elBar.style.width = res.width + "px";
  elBar.style.bottom = "auto";
  elBar.dataset.pos = `${res.left},${res.top},${res.width},${res.height}`;
}

/* ═══════════════════════ 6) 진입점 가로채기 + 루프 ═══════════════════════ */
let origOpenRadioSheet = null;
function wrapNativeNoti() {
  try {
    const n = window.__riderNative;
    if (!n || typeof n.onNotifications !== "function" || n.__rquWrapped) return false;
    const orig = n.onNotifications;
    n.onNotifications = function (arr) {
      try { duckTrigger("delivery_call", DUCK_KINDS.delivery_call); } catch (e) {}
      return orig.apply(this, arguments);
    };
    n.__rquWrapped = true;
    return true;
  } catch (e) { return false; }
}
function tryInitApi() {
  const r = window.__rider;
  if (!r || !r.actions || !r.radio) return false;
  if (!origOpenRadioSheet && typeof r.actions.openRadioSheet === "function") origOpenRadioSheet = r.actions.openRadioSheet;
  try { if (r.actions.openRadioSheet !== openRquSheet) r.actions.openRadioSheet = openRquSheet; } catch (e) {}
  try { if (r.radio.open !== openRquSheet) r.radio.open = openRquSheet; } catch (e) {}
  wrapNativeNoti();
  return true;
}
let capBound = false;
function bindCapture() {
  if (capBound) return; capBound = true;
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const openBtn = t.closest('[data-action="open-radio"]');
    const mediaFab = t.closest("#map-media-fab");
    if (!openBtn && !mediaFab) return;
    if (mediaFab) {
      let msOn = false; try { msOn = !!(window.__mapMediaState && window.__mapMediaState.ms); } catch (_) {}
      if (msOn) return; /* 유튜브 같이듣기는 기존 음악 시트 유지 */
    }
    if (sheetOpen) return;
    e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    openRquSheet();
  }, true);
}

let tickN = 0;
function tick() {
  try { tryInitApi(); } catch (e) {}
  try {
    applyEq(false);
    const s = nowState();
    const id = currentId();
    const sig = [id, s.playing ? 1 : 0, s.status || "", s.error || "", s.vol, ui.folded ? 1 : 0, duckLevel < 0.92 ? 1 : 0].join("|");
    if (sig !== lastBarSig) { lastBarSig = sig; renderBar(); }
    if (sheetOpen && !volBusy()) renderSheet(false);
    if (!isPlaying() && duckLevel < 1) duckReset();
    tickN++;
    if (tickN % 2 === 0) scheduleLayout();
  } catch (e) {}
}

let observersReady = false;
function setupObservers() {
  if (observersReady) return;
  const ids = ["map-chat-hud", "map-chat-hud-reopen", "map-fabs", "map-media-fab", "map-log-btn", "tabbar", "map-feature-tips", "map-quick-left", "map-bottom"];
  const els = ids.map((id) => document.getElementById(id)).filter(Boolean);
  if (!els.length) return;
  observersReady = true;
  try {
    const mo = new MutationObserver(() => scheduleLayout());
    els.forEach((el) => mo.observe(el, { attributes: true, attributeFilter: ["class", "style"] }));
    /* 자식(버튼) 노출 변화도 감지 */
    const mo2 = new MutationObserver(() => scheduleLayout());
    for (const id of ["map-quick-left", "map-bottom", "map-fabs", "map-chat-hud"]) { const el = document.getElementById(id); if (el) mo2.observe(el, { attributes: true, subtree: true, attributeFilter: ["class", "style"] }); }
  } catch (e) {}
}

function onVisibility() { applyEq(true); scheduleLayout(); tick(); }

let booted = false;
function boot() {
  if (booted) return; booted = true;
  buildBar();
  bindCapture();
  setupObservers();
  tryInitApi();
  window.addEventListener("resize", scheduleLayout);
  window.addEventListener("orientationchange", () => setTimeout(scheduleLayout, 120));
  document.addEventListener("visibilitychange", onVisibility);
  renderBar();
  applyEq(true);
  scheduleLayout();
  setInterval(tick, 250);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();

/* ── 공개 진단/검증 API ───────────────────────────────────────── */
try {
  window.__riderRadioUx = {
    version: "4.3.110",
    chips: CHIPS,
    setChip(chip) { if (CHIPS.some((c) => c.id === chip)) { ui.chip = chip; persistUi(); renderSheet(true); return true; } return false; },
    chip: () => ui.chip,
    chipIds: (chip) => chipInAppIds(chip || ui.chip),
    chipList: (chip) => chipListForSheet(chip || ui.chip).map((c) => c.id),
    queueIds: () => queueIdsForCurrent(),
    favs, isFav, toggleFav,
    current: () => { const s = nowState(); const id = currentId(); const ch = byId.get(id); return { id, name: ch ? ch.name : "", playing: isPlaying(), status: s.status || "idle", vol: s.vol, duck: duckLevel }; },
    play: doPlay, toggle: doToggle, skip: doSkip,
    open: openRquSheet, close: closeRquSheet,
    isSheetOpen: () => sheetOpen,
    eqState, applyEq,
    duck: (kind, durMs) => duckTrigger(kind || "camera", durMs),
    duckLevel: () => duckLevel,
    duckKinds: Object.keys(DUCK_KINDS),
    layout: scheduleLayout,
    barRect: () => { if (!elBar) return null; const r = elBar.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, hidden: elBar.classList.contains("hidden"), folded: elBar.classList.contains("rqu-folded"), autofold: elBar.classList.contains("rqu-autofold"), pos: elBar.dataset.pos || "" }; },
    ui: () => ({ ...ui }),
    totalChannels: RADIO_CHANNELS.length,
    inAppChannels: IN_APP.length,
    inAppIds: () => IN_APP.map((c) => c.id),
    extIds: () => EXT.map((c) => c.id),
    buckets: () => { const m = {}; for (const c of IN_APP) { const b = bucketOf(c); m[b] = (m[b] || 0) + 1; } return m; },
    _folded: (v) => { ui.folded = !!v; persistUi(); renderBar(); scheduleLayout(); },
  };
} catch (e) {}
