/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER — 메인 지도 하단 초슬림 게임형 채팅 HUD (v4.3.109 개편)
 *  파일: work/pages-repo/rider/js/map_chat_hud.js (기존 파일 정밀 개편)
 *
 *  · 지도(메인 = #screen-map) 하단에 얇게 붙는다 — mchPosition() 이 하단 버튼
 *    (길찾기·랭킹·맞춤) 실측 rect 를 피해 --mch-left/--mch-right/--mch-bottom 을 정한다.
 *  · 가운데 `오류` 버튼(#map-log-btn)은 **실제로 보일 때만** 그 위 6px 에 맞추고(대표님/테스트 기기),
 *    숨겨진 일반 유저 상태에서는 하단 탭바(#tabbar) 상단 바로 위 8px 에 밀착한다.
 *    접힘 한 줄 미니바·재열기 버블도 같은 --mch-bottom 기준을 쓴다.
 *  · 방 선택: 전국 잡담방 · 내 지역(송파구) 라이더방 · 내 크루방(있으면) — 기존 경로 그대로.
 *  · 글 전용: 텍스트만 — 사진/유튜브/위치/투표/음성/친구추천 버튼 0.
 *    (미니 프로필 안의 친구 관련 동작은 기존 앱의 지역방 규칙 그대로 동작한다)
 *  · 각 줄 = [대표 칭호] Lv.OO 닉네임: 내용 — 본인 줄도 숨기지 않고 본인 아이디·칭호·레벨·
 *    장착 테마 색 그대로 노출(은은한 강조만). 칭호/닉네임 탭 → 미니 프로필(맥시미·칭호 북).
 *  · economy.js 의 levelFromXp · levelTitleOf · ECON_ITEMS · tierThemeOf/tierKeyOf 를
 *    안전하게 읽어 표시한다(없거나 비면 기본값으로 깨지지 않게).
 *  · 상태 저장은 S.settings:
 *      mapChatHudOn(기본 true) · mapChatHudFolded(기본 false) ·
 *      mapChatHudAlpha('solid'|'mid'|'clear', 기본 'mid'=반투명) · mapChatHudRoom({key,kind,code})
 * ═══════════════════════════════════════════════════════════════════════════════ */

import { levelFromXp, levelTitleOf, ECON_ITEMS, tierThemeOf, tierKeyOf } from './economy.js';

const MCH_ALPHAS = ['solid', 'mid', 'clear'];
const MCH_LV_PAD = (n) => String(Math.max(1, Math.min(99, Math.floor(Number(n) || 1)))).padStart(2, '0');
const MCH_FALLBACK_TIER = { key: 'common', order: 0, color: '#9AA3AF', color2: '#C9CDD4', glow: 'rgba(154,163,175,.42)' };

/* economy.js 아이템 표(칭호 이름·등급) — 한 번만 만들어 두고 방어적으로 읽는다 */
const MCH_ITEM_MAP = new Map();
try {
  for (const it of ECON_ITEMS || []) {
    if (it && it.id) MCH_ITEM_MAP.set(it.id, it);
  }
} catch (e) {}

const MCH_ICON = {
  globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.5 4 5.5 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.5-4-9s1.4-6.5 4-9Z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s6.2-5.6 6.2-10.4A6.2 6.2 0 0 0 5.8 10.6C5.8 15.4 12 21 12 21Z"/><circle cx="12" cy="10.6" r="2.1"/></svg>',
  crew: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 19v-1.4a3.4 3.4 0 0 0-3.4-3.4H6.4A3.4 3.4 0 0 0 3 17.6V19"/><circle cx="9.5" cy="8.2" r="3"/><path d="M21 19v-1.4a3.4 3.4 0 0 0-2.6-3.3"/><path d="M15.4 5.4a3 3 0 0 1 0 5.6"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
  fold: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
  foldDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10.5 13.5"/><path d="M21 3l-6.5 18-4-8.5L2 8.5z"/></svg>',
  write: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="M13.5 6.5l3 3"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.7-.8L3 21l1.3-4.8A8.5 8.5 0 1 1 21 12Z"/></svg>',
};

const MCH_TEMPLATE = `
  <div class="mch-card" id="mch-card">
    <div class="mch-head">
      <div class="mch-chips" id="mch-chips" role="tablist" aria-label="지도 채팅방 — 전국 · 내 지역 · 내 크루"></div>
      <button type="button" class="mch-ico mch-more" id="mch-more" aria-label="채팅 HUD 설정 — 투명도 · 지도에서 숨기기" aria-expanded="false">${MCH_ICON.more}</button>
      <button type="button" class="mch-ico mch-fold" id="mch-fold" aria-label="채팅 접기 — 지도만 보기" aria-expanded="true">${MCH_ICON.foldDown}<span class="mch-fold-tx">접기</span><span class="mch-new hidden" id="mch-new">0</span></button>
    </div>
    <div class="mch-pop hidden" id="mch-pop" role="dialog" aria-label="채팅 HUD 투명도 · 지도에서 숨기기">
      <div class="mch-pop-row">
        <span class="mch-pop-lb">투명도</span>
        <div class="mch-alpha-seg" id="mch-alpha-seg" role="group" aria-label="채팅 HUD 투명도">
          <button type="button" class="mch-alpha-btn" data-mch-alpha="solid">진하게</button>
          <button type="button" class="mch-alpha-btn" data-mch-alpha="mid">보통</button>
          <button type="button" class="mch-alpha-btn" data-mch-alpha="clear">맑게</button>
        </div>
      </div>
      <button type="button" class="mch-hide-btn" id="mch-hide" aria-label="지도에서 숨기기">지도에서 숨기기</button>
    </div>
    <div class="mch-body" id="mch-body">
      <div class="mch-log" id="mch-log" role="log" aria-live="polite" aria-label="최근 채팅 글"></div>
    </div>
    <div class="mch-compose" id="mch-compose">
      <input type="text" class="mch-input" id="mch-input" maxlength="500" placeholder="한 줄 채팅" autocomplete="off" enterkeyhint="send" aria-label="지도 채팅 입력 — 글만 보낼 수 있어요">
      <button type="button" class="mch-send" id="mch-send" aria-label="채팅 보내기" disabled>${MCH_ICON.send}</button>
    </div>
    <div class="mch-ticker" id="mch-ticker">
      <button type="button" class="mch-pill" id="mch-quick-write" aria-label="채팅 펼치기 — 최근 글 보기">
        ${MCH_ICON.chat}<span class="mch-pill-tx">채팅</span><span class="mch-pill-badge hidden" id="mch-new-pill">0</span>
      </button>
      <span class="mch-tk-dot" aria-hidden="true"></span>
      <span class="mch-tk-tag" id="mch-tk-tag">전국</span>
      <span class="mch-tk-text empty" id="mch-tk-text">아직 글이 없어요 — 첫 글을 써 보세요</span>
      <span class="mch-tk-new hidden" id="mch-tk-new">새 글</span>
    </div>
  </div>`;

let mchHud = null;
let mchReopen = null;
let mchEls = {};
let mchChipsSig = '';
let mchLogSig = '';
let mchTickerSig = '';
let mchRoomSig = '';
let mchSeenIds = new Set();
let mchNewCount = 0;
let mchPopOpen = false;
let mchSending = false;
let mchPosCache = { box: '', logMax: -1, tight: false };
let mchBound = false;
let mchTyping = false;
let mchBlurT = 0;
let mchCompactOn = false;
let mchCompactHidden = [];
let mchCompactMO = null;
const MCH_COMPACT_HIDE = ['#map-top', '#map-feature-tips', '#map-quick-left', '#map-fabs', '#map-bottom', '#map-fit-chip', '#map-media-fab', '#map-track-chip', '#center-rec', '#ql-hud'];

/* v4.3.111 P0 — 입력 중(키보드 열림) 잠시 지도 UI 를 비운다. app.css 의 display:…!important 들을 이기려고
   인라인 !important 로 숨기고, 끝나면 원래 인라인 값으로 그대로 복원한다.
   · #map-fit-chip·#map-media-fab 은 app.js(mapSideColLayout)가 리사이즈마다 display:inline-flex !important 로
     되돌리므로, compact 인 동안 style 변경을 감시해 다시 숨긴다. */
function mchRehideCompact() {
  if (!mchCompactOn) return;
  for (const item of mchCompactHidden) {
    const el = item[0];
    if (!el || !el.isConnected) continue;
    if (el.style.getPropertyValue('display') !== 'none' || el.style.getPropertyPriority('display') !== 'important') {
      el.style.setProperty('display', 'none', 'important');
    }
  }
}
function mchApplyCompact(on) {
  const v = !!on;
  if (mchCompactOn === v) { if (v) mchRehideCompact(); return; }
  mchCompactOn = v;
  if (v) {
    mchCompactHidden = [];
    for (const sel of MCH_COMPACT_HIDE) {
      const el = document.querySelector(sel);
      if (!el) continue;
      mchCompactHidden.push([el, el.style.getPropertyValue('display'), el.style.getPropertyPriority('display')]);
      el.style.setProperty('display', 'none', 'important');
    }
    if (typeof MutationObserver !== 'undefined' && !mchCompactMO) {
      mchCompactMO = new MutationObserver(() => { try { mchRehideCompact(); } catch (e) {} });
      for (const sel of ['#map-fit-chip', '#map-media-fab']) {
        const el = document.querySelector(sel);
        if (el) mchCompactMO.observe(el, { attributes: true, attributeFilter: ['style'] });
      }
    }
  } else {
    if (mchCompactMO) { try { mchCompactMO.disconnect(); } catch (e) {} mchCompactMO = null; }
    for (const item of mchCompactHidden) {
      const el = item[0];
      if (!el || !el.isConnected) continue;
      if (item[1]) el.style.setProperty('display', item[1], item[2] || '');
      else el.style.removeProperty('display');
    }
    mchCompactHidden = [];
  }
}

const mchSt = () => (window.__rider && window.__rider.state) || null;
const mchBr = () => window.__mapChatHudBridge || null;

function mchEsc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function mchShortName(name, n = 5) {
  const t = String(name || '').replace(/\s*(라이더방|잡담방|크루방)$/, '').trim() || String(name || '').trim();
  return t.length > n ? t.slice(0, n) + '…' : t;
}
function mchSettings() {
  const s = mchSt();
  return (s && s.settings) || {};
}
function mchIsOn() { return mchSettings().mapChatHudOn !== false; }
function mchIsFolded() { return mchSettings().mapChatHudFolded === true; }
function mchAlpha() {
  const a = mchSettings().mapChatHudAlpha;
  return MCH_ALPHAS.includes(a) ? a : 'mid';
}
function mchSave() {
  try { mchBr() && mchBr().saveSettings && mchBr().saveSettings(); } catch (e) {}
}

/* ── 자랑·꺼드럭 표시용 — 대표 칭호 · 레벨 · 장착 테마 색 ─────────────── */
function mchItemOf(id) {
  try { return id ? (MCH_ITEM_MAP.get(String(id)) || null) : null; } catch (e) { return null; }
}
function mchLevelSafe(xp, fallback) {
  const fb = Math.max(1, Math.min(99, Math.floor(Number(fallback) || 1)));
  try {
    const v = Number(xp);
    if (isFinite(v) && v >= 0) return Math.max(1, Math.min(99, levelFromXp(v)));
  } catch (e) {}
  return fb;
}
function mchTitleNameOf(id, level) {
  let nm = '';
  try {
    const it = mchItemOf(id);
    if (it && it.name) nm = String(it.name);
  } catch (e) {}
  if (!nm) {
    try { nm = String(levelTitleOf(level) || ''); } catch (e) { nm = ''; }
  }
  return nm || '입문 라이더';
}
/* 장착 부위(테두리·말풍선·스킨·닉네임 이펙트) 중 가장 높은 등급의 테마 */
function mchBestTier(ids) {
  let best = null;
  let bestKey = '';
  let bestOrder = -1;
  for (const id of ids || []) {
    if (!id || id === 'ef_none') continue;
    try {
      const it = mchItemOf(id);
      if (!it || !it.rarity) continue;
      const key = tierKeyOf(it.rarity);
      const th = tierThemeOf(it.rarity);
      const ord = Number(th && th.order) || 0;
      if (th && ord > bestOrder) { best = th; bestKey = key; bestOrder = ord; }
    } catch (e) {}
  }
  if (!best) return MCH_FALLBACK_TIER;
  return { key: bestKey || 'common', order: Number(best.order) || 0, color: best.color || MCH_FALLBACK_TIER.color, color2: best.color2 || best.color || MCH_FALLBACK_TIER.color2, glow: best.glow || MCH_FALLBACK_TIER.glow };
}

function mchSelfCard() {
  const s = mchSt();
  const name = String((s && s.profile && s.profile.name) || '나');
  let es = null;
  try { es = (window.ECON && typeof window.ECON.getState === 'function') ? window.ECON.getState() : null; } catch (e) { es = null; }
  const ds = (typeof document !== 'undefined' && document.documentElement && document.documentElement.dataset) || {};
  const eq = (es && es.equipped) || {};
  const names = (es && es.equippedNames) || {};
  const titleId = eq.title || ds.econTitle || 'tt_rookie';
  let level = Number(es && es.level) || 0;
  if (!(level >= 1 && level <= 99)) level = mchLevelSafe(es && es.xp, 1);
  const titleName = names.title || mchTitleNameOf(titleId, level);
  const titleTheme = mchBestTier([titleId]);
  const theme = mchBestTier([eq.border || ds.econBorder, eq.bubble || ds.econBubble, eq.skin || ds.econSkin, eq.effect || ds.econEffect]);
  return { uid: 'me', name, titleId, titleName, titleTheme, level, theme };
}
function mchOtherCard(m, mem) {
  const h = (mem && mem.home && typeof mem.home === 'object') ? mem.home : {};
  const look = (mem && mem.look && typeof mem.look === 'object') ? mem.look : {};
  const titleId = look.title || h.title || '';
  let level = Number(h.level) || 0;
  if (!(level >= 1 && level <= 99)) level = 1;
  const titleName = h.titleName || mchTitleNameOf(titleId, level);
  const titleTheme = mchBestTier([titleId]);
  const theme = mchBestTier([h.border || look.border, h.bubble || look.bubble, h.skin || look.skin, h.effect || look.effect]);
  return {
    uid: String((m && m.from) || (m && m.name) || ''),
    name: String((m && m.name) || '라이더'),
    titleId, titleName, titleTheme, level, theme,
  };
}

function mchResolveRooms() {
  let rooms = [];
  try { rooms = (mchBr() && mchBr().rooms && mchBr().rooms()) || []; } catch (e) { rooms = []; }
  if (!rooms.length) {
    rooms = [{ key: 'national', kind: 'national', short: '전국', label: '전국 잡담방', code: 'ALLKRX', online: 0, active: false }];
  }
  const active = rooms.find((r) => r.active) || null;
  const saved = mchSettings().mapChatHudRoom && mchSettings().mapChatHudRoom.key;
  const sel = active || rooms.find((r) => r.key === saved) || rooms[0];
  return { rooms, active, sel, activeMatch: !!active && active.key === sel.key };
}

function mchMessages() {
  const s = mchSt();
  if (!s || !s.backend || !Array.isArray(s.backend.messages)) return [];
  const members = (s.state && Array.isArray(s.state.members)) ? s.state.members : [];
  const out = [];
  let selfCard = null;
  for (const m of s.backend.messages) {
    if (!m) continue;
    if (m.kind && m.kind !== 'chat' && m.kind !== 'text') continue; /* 글만 — 사진·핀·음성 등 제외 */
    const txt = typeof m.text === 'string' ? m.text.trim() : '';
    if (!txt) continue;
    const mine = !!m.mine;
    let card;
    if (mine) {
      if (!selfCard) selfCard = mchSelfCard();
      card = selfCard;
    } else {
      const from = String(m.from || '');
      const nm = String(m.name || '');
      let mem = null;
      for (const x of members) {
        if (!x || x.me) continue;
        if ((from && (x.from === from || x.id === from)) || (nm && x.name === nm)) { mem = x; break; }
      }
      card = mchOtherCard(m, mem);
    }
    out.push({
      id: String(m.id || (m.at + '|' + txt)),
      mine,
      uid: mine ? 'me' : card.uid,
      name: card.name,
      titleId: card.titleId || '',
      titleName: card.titleName,
      titleKey: card.titleTheme.key,
      titleColor: card.titleTheme.color,
      titleGlow: card.titleTheme.glow,
      level: card.level,
      themeKey: card.theme.key,
      themeColor: card.theme.color,
      themeGlow: card.theme.glow,
      text: txt,
      at: +m.at || 0,
    });
  }
  return out.slice(-12);
}

function mchUpdateBadges() {
  if (!mchHud) return;
  const on = mchNewCount > 0;
  mchHud.classList.toggle('has-new', on);
  if (mchEls.new) {
    mchEls.new.classList.toggle('hidden', !on);
    mchEls.new.textContent = String(mchNewCount);
    mchEls.new.setAttribute('aria-label', `새 글 ${mchNewCount}건 — 눌러서 확인`);
  }
  if (mchEls.tkNew) {
    mchEls.tkNew.classList.toggle('hidden', !on);
    mchEls.tkNew.textContent = `+${mchNewCount}`;
  }
  /* v4.3.111 #72933 — 접힌 알약 버튼의 골드 새 글 배지 */
  if (mchEls.newPill) {
    mchEls.newPill.classList.toggle('hidden', !on);
    mchEls.newPill.textContent = String(mchNewCount);
    mchEls.newPill.setAttribute('aria-label', `새 글 ${mchNewCount}건`);
  }
}

function mchTrackNew(selKey, msgs, activeMatch) {
  if (!activeMatch) {
    mchRoomSig = '';
    mchSeenIds = new Set();
    mchNewCount = 0;
    mchUpdateBadges();
    return;
  }
  if (mchRoomSig !== selKey) {
    mchRoomSig = selKey;
    mchSeenIds = new Set(msgs.map((m) => m.id));
    mchNewCount = 0;
    mchUpdateBadges();
    return;
  }
  let add = 0;
  for (const m of msgs) {
    if (mchSeenIds.has(m.id)) continue;
    mchSeenIds.add(m.id);
    if (!m.mine) add += 1;
  }
  if (add > 0) mchNewCount += add;
  mchUpdateBadges();
}

function mchUpdateSendState() {
  const inp = mchEls.input;
  const btn = mchEls.send;
  if (!inp || !btn) return;
  const has = !!(inp.value || '').trim();
  btn.disabled = !has || mchSending;
  btn.classList.toggle('busy', mchSending);
  btn.setAttribute('aria-label', mchSending ? '채팅 보내는 중' : '채팅 보내기');
}

/* ── 위치: 하단 초슬림 — 실제로 보이는 하단 버튼(우측 길찾기·랭킹·맞춤 / 가운데 오류)과 겹침 0 ── */
function mchVisible(el) {
  if (!el || !el.isConnected) return false;
  try {
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
  } catch (e) { return false; }
}
/* #map-log-btn(오류 버튼)이 '실제로 화면에 그려졌는지' — 일반 유저 상태(숨김)에서는 false 가 되어야 한다.
   · display/visibility/opacity + hidden/aria-hidden + 실제 면적(>0) + 그려진 client rect 확인
   · 오류 버튼은 position:fixed 일 수 있어(가운데 배치 CSS) 보여도 offsetParent 가 null 이다 →
     fixed/absolute 가 아닐 때만 offsetParent null 을 숨김으로 본다. */
function mchBtnShown(el) {
  if (!el || !el.isConnected) return false;
  try {
    if (el.hidden || el.getAttribute('aria-hidden') === 'true') return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
    if (!(parseFloat(cs.opacity) > 0)) return false;
    if (el.offsetParent === null && cs.position !== 'fixed' && cs.position !== 'absolute') return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || r.right <= 0 || r.bottom <= 0) return false;
    return el.getClientRects().length > 0;
  } catch (e) { return false; }
}
function mchPosition() {
  const screenEl = document.getElementById('screen-map');
  if (!mchHud || !screenEl) return;
  const sr = screenEl.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10 || sr.bottom <= 0) return;
  /* v4.3.111 P0 — 입력창에 포커스가 가면(Android adjustResize 로 키보드가 열려 화면이 줄어도) HUD 를 숨기지 않는다.
     키보드로 화면이 좁아지면(innerHeight<480 또는 지도 높이<400) 지도 UI 를 잠시 비우고(mch-typing-compact)
     HUD 를 탭바 바로 위에 도킹한다. 포커스·키보드는 그대로 유지된다. */
  const typing = mchTyping || !!(mchEls.input && document.activeElement === mchEls.input);
  const compact = typing && ((window.innerHeight || 0) < 480 || sr.height < 400);
  try {
    document.documentElement.classList.toggle('mch-typing', typing);
    document.documentElement.classList.toggle('mch-typing-compact', compact);
  } catch (e) {}
  try { mchApplyCompact(compact); } catch (e) {}
  const gap = 6;
  const TAB_GAP = 8; /* 일반 유저: 하단 탭바 상단 바로 위 8px */
  const ctrls = [];
  document.querySelectorAll('#map-ui button, #map-bottom button, #map-quick-left button').forEach((el) => {
    if (mchHud.contains(el) || !mchVisible(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    if (r.bottom <= sr.top || r.top >= sr.bottom) return;
    ctrls.push({ id: el.id || '', l: r.left - sr.left, t: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top });
  });
  let left = 8;
  let rightEdge = sr.width - 8;
  /* 기본 바닥 = 화면 맨 아래 8px. 하단 탭바가 보이면 그 상단 바로 위 8px 을 기준선으로 쓴다(일반 유저). */
  let bottomEdge = sr.height - TAB_GAP;
  let topLimit = 4;
  const tabEl = document.getElementById('tabbar');
  if (mchVisible(tabEl)) {
    const tr = tabEl.getBoundingClientRect();
    if (tr.height > 1 && tr.top > sr.top) {
      const tabTop = Math.min(sr.height, tr.top - sr.top);
      bottomEdge = Math.max(0, tabTop - TAB_GAP);
    }
  }
  /* 상단 요소(현황판 · 기능 팁 띠) 아래로 */
  for (const sel of ['#map-top', '#map-feature-tips']) {
    const el = document.querySelector(sel);
    if (!mchVisible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > sr.top && r.top < sr.bottom) topLimit = Math.max(topLimit, r.bottom - sr.top + gap);
  }
  /* 가운데 `오류` 버튼(#map-log-btn) — 실제로 보일 때만 그 위 6px 에 정렬(대표님/테스트 기기).
     숨겨진 일반 유저 상태에서는 위 탭바 기준선(8px)을 그대로 둔다. */
  const logBtn = document.getElementById('map-log-btn');
  let logBtnBottomAnchored = false;
  if (mchBtnShown(logBtn)) {
    const lr = logBtn.getBoundingClientRect();
    const lt = lr.top - sr.top;
    /* 하단 영역(화면 아래 65%)에 있을 때만 '가운데 오류 버튼'으로 취급 — 구석 배치(corner)에선 좌측 버튼으로 일반 처리 */
    if (lt >= sr.height * 0.35 && lt < sr.height && lt < bottomEdge) {
      bottomEdge = Math.max(0, lt - gap);
      logBtnBottomAnchored = true;
    }
  }
  /* 지도 버튼들 실측 — 우측 세로 버튼 열은 폭 한계, 하단 버튼(오류·랭킹·맞춤)은 아래 한계, 나머지(좌측 안전제보·메뉴)는 위 한계
     · 하단 판정은 '화면 맨 아래 100px 안' 기준 — 현황판이 커지면 좌측 메뉴 버튼도 아래로 밀려 내려오는데, 그걸 하단 버튼으로 오인하면 HUD 가 좌측 버튼 위로 겹친다
     · 우측 열 판정: 오른쪽 끝 92px 안이면서 가로 위치도 오른쪽 28% 안(q.l >= 72%W) — 가운데 오류/관리자 버튼과 겹치지 않게 */
  for (const q of ctrls) {
    if (q.id === 'map-log-btn' && logBtnBottomAnchored) continue; /* 위에서 이미 실측 반영 */
    const fromBottom = sr.height - q.b;
    const atRight = q.l >= sr.width * 0.72 && q.t >= sr.height * 0.35;
    const atBottom = fromBottom <= 100;
    if (atRight) { rightEdge = Math.min(rightEdge, q.l - gap); continue; }
    if (atBottom) { bottomEdge = Math.min(bottomEdge, q.t - gap); continue; }
    topLimit = Math.max(topLimit, q.b + gap);
  }
  rightEdge = Math.max(left + 120, rightEdge);
  const bottomCss = Math.max(0, Math.round(sr.height - bottomEdge));
  const rightCss = Math.max(0, Math.round(sr.width - rightEdge));
  /* 정말 공간이 없을 때만 숨긴다 — 입력 중(키보드 열림)에는 절대 숨기지 않는다(포커스·키보드 유지).
     접힘(티커)은 34px, 펼침은 로그를 접은 최소 높이 56px. */
  const foldedNow = mchHud.classList.contains('collapsed');
  const needMin = foldedNow ? 42 : 56;
  const squeezed = !typing && (bottomEdge - topLimit) < needMin;
  mchHud.classList.toggle('mch-squeezed', squeezed);
  if (squeezed && mchHud.classList.contains('mch-tight')) mchHud.classList.remove('mch-tight');
  const boxSig = left + '|' + rightCss + '|' + bottomCss;
  if (boxSig !== mchPosCache.box) {
    mchPosCache.box = boxSig;
    mchHud.style.setProperty('--mch-left', left + 'px');
    mchHud.style.setProperty('--mch-right', rightCss + 'px');
    mchHud.style.setProperty('--mch-bottom', bottomCss + 'px');
  }
  if (mchReopen) {
    mchReopen.style.setProperty('--mch-left', left + 'px');
    mchReopen.style.setProperty('--mch-bottom', bottomCss + 'px');
  }
  if (mchHud.classList.contains('hidden')) return;

  const card = mchEls.card;
  const log = mchEls.log;
  const folded = mchHud.classList.contains('collapsed');
  if (folded || !card || !log) {
    if (mchHud.classList.contains('mch-tight')) mchHud.classList.remove('mch-tight');
    if (mchPosCache.logMax !== -2) {
      mchPosCache.logMax = -2;
      mchHud.style.removeProperty('--mch-log-max');
    }
    return;
  }
  /* 세로 공간(clamp): 기본 4줄 → 안 들어가면 로그만 줄이고, 정말 좁으면 로그를 접는다 */
  const avail = Math.max(0, Math.floor(bottomEdge - topLimit));
  let lineH = 14;
  try { lineH = parseFloat(getComputedStyle(log).lineHeight) || 14; } catch (e) {}
  if (!mchHud.classList.contains('mch-tight')) {
    /* 이전 clamp 값을 잠시 풀고 '기본 최대 4줄' 높이로 다시 잰다(값이 남아 있으면 실제보다 작게 측정됨) */
    if (mchHud.style.getPropertyValue('--mch-log-max')) {
      mchHud.style.removeProperty('--mch-log-max');
      mchPosCache.logMax = -1;
    }
    const fullH = card.offsetHeight;
    if (fullH > avail) {
      const curH = log.offsetHeight;
      const want = Math.floor(curH - (fullH - avail));
      if (want >= Math.ceil(lineH * 2)) {
        if (mchPosCache.logMax !== want) {
          mchPosCache.logMax = want;
          mchHud.style.setProperty('--mch-log-max', want + 'px');
        }
      } else {
        mchHud.classList.add('mch-tight');
        mchPosCache.tight = true;
        mchPosCache.logMax = -2;
        mchHud.style.removeProperty('--mch-log-max');
      }
    } else if (mchPosCache.logMax !== -2) {
      mchPosCache.logMax = -2;
    }
  } else {
    /* 접힘(tight)에서 공간이 다시 생기면(현황판 접힘 등) 4줄까지 복원 */
    const baseH = card.offsetHeight;
    if (baseH + Math.ceil(lineH * 4) + 8 <= avail) {
      mchHud.classList.remove('mch-tight');
      mchPosCache.tight = false;
      mchPosCache.logMax = -1;
      mchHud.style.removeProperty('--mch-log-max');
      try { mchPosition(); } catch (e) {}
    }
  }
}

/* ── 한 줄 렌더: [대표 칭호] Lv.OO 닉네임: 내용 (칭호·닉네임 탭 → 미니 프로필) ── */
function mchLineHTML(m) {
  const pad = MCH_LV_PAD(m.level);
  const tc = mchEsc(m.titleColor || MCH_FALLBACK_TIER.color);
  const tg = mchEsc(m.titleGlow || MCH_FALLBACK_TIER.glow);
  const nc = mchEsc(m.themeColor || MCH_FALLBACK_TIER.color);
  const ng = mchEsc(m.themeGlow || MCH_FALLBACK_TIER.glow);
  const uid = m.mine ? 'me' : m.uid;
  const aria = `${m.name} 프로필 보기 — 맥시미 · 칭호 북`;
  return `<div class="mch-msg${m.mine ? ' mine' : ''}" data-mch-msg="${mchEsc(m.id)}" data-mch-tier="${mchEsc(m.themeKey || 'common')}" data-mch-level="${m.level}">` +
    `<button type="button" class="mch-who" data-mch-uid="${mchEsc(uid)}" data-mch-name="${mchEsc(m.name)}" aria-label="${mchEsc(aria)}">` +
      `<span class="mch-title" data-mch-title="${mchEsc(m.titleId || '')}" data-mch-tkey="${mchEsc(m.titleKey || 'common')}" style="--mch-tc:${tc};--mch-tg:${tg}">[${mchEsc(m.titleName)}]</span> ` +
      `<span class="mch-lv">Lv.${pad}</span> ` +
      `<b class="mch-nick" data-mch-tkey="${mchEsc(m.themeKey || 'common')}" style="--mch-nc:${nc};--mch-ng:${ng}">${mchEsc(m.name)}</b>` +
    `</button>` +
    `<span class="mch-colon">:</span> <span class="mch-txt">${mchEsc(m.text)}</span>` +
  `</div>`;
}

async function mchOpenProfile(uid, name) {
  try {
    const s = mchSt();
    const meId = (s && s.profile && s.profile.id) || '';
    const self = uid === 'me' || (!!meId && uid === meId);
    const fn = (window.ECON && typeof window.ECON.openMiniProfile === 'function')
      ? window.ECON.openMiniProfile
      : (window.__rider && window.__rider.actions && window.__rider.actions.econOpenMiniProfile);
    if (typeof fn !== 'function') return;
    const pr = self ? fn('me', null) : fn(uid || name, name || '라이더');
    if (pr && typeof pr.catch === 'function') pr.catch(() => {});
  } catch (e) {}
}

function mchRender(reason) {
  const s = mchSt();
  if (!s || !mchHud) return;
  const onMap = s.screen === 'map';
  const on = mchIsOn();
  /* 지도 왼쪽 [메뉴] 펼침 패널은 넓게 펼쳐지므로 열려 있는 동안 HUD 를 잠시 숨긴다(버튼 가림 0) */
  const fabsEl = document.getElementById('map-fabs');
  const menuOpen = !!(fabsEl && !fabsEl.classList.contains('collapsed'));
  const show = on && onMap && !menuOpen;
  mchHud.dataset.mchAlpha = mchAlpha();
  mchHud.classList.toggle('hidden', !show);
  if (mchReopen) mchReopen.classList.toggle('hidden', !(!on && onMap && !menuOpen));
  if (!show) {
    try { document.documentElement.classList.remove('mch-typing', 'mch-typing-compact'); } catch (e) {}
    try { mchApplyCompact(false); } catch (e) {}
    try { mchPosition(); } catch (e) {}
    return;
  }

  const folded = mchIsFolded();
  mchHud.classList.toggle('collapsed', folded);

  const { rooms, sel, activeMatch } = mchResolveRooms();

  /* 방 칩 */
  const chipsSig = JSON.stringify(rooms.map((r) => [r.key, r.kind, r.short, r.online, !!r.active])) + '|' + sel.key;
  if (chipsSig !== mchChipsSig && mchEls.chips) {
    mchChipsSig = chipsSig;
    mchEls.chips.innerHTML = rooms.map((r) => {
      const icon = r.kind === 'national' ? MCH_ICON.globe : r.kind === 'district' ? MCH_ICON.pin : MCH_ICON.crew;
      const short = r.kind === 'crew' ? mchShortName(r.name || r.short || '크루', 5) : (r.short || r.label || '');
      const on = !!(sel && sel.key === r.key);
      const cnt = Number(r.online) > 0 ? `<span class="mch-ct">${Number(r.online)}</span>` : '';
      return `<button type="button" class="mch-chip${on ? ' on' : ''}" role="tab" aria-selected="${on ? 'true' : 'false'}" data-mch-key="${mchEsc(r.key)}" data-mch-kind="${mchEsc(r.kind)}" data-mch-code="${mchEsc(r.code || '')}" data-kind="${mchEsc(r.kind)}" aria-label="${mchEsc(r.label || short)}${Number(r.online) > 0 ? ' — 접속 ' + Number(r.online) + '명' : ''}">${icon}<span>${mchEsc(short)}</span>${cnt}</button>`;
    }).join('');
    const onChip = mchEls.chips.querySelector('.mch-chip.on');
    if (onChip && mchEls.chips.scrollWidth > mchEls.chips.clientWidth) {
      try {
        const cr0 = onChip.getBoundingClientRect();
        const pr0 = mchEls.chips.getBoundingClientRect();
        if (cr0.left < pr0.left) mchEls.chips.scrollLeft -= (pr0.left - cr0.left) + 2;
        else if (cr0.right > pr0.right) mchEls.chips.scrollLeft += (cr0.right - pr0.right) + 2;
      } catch (e) {}
    }
  }

  /* 최근 글 */
  const msgs = activeMatch ? mchMessages() : [];
  mchTrackNew(sel ? sel.key : '', msgs, activeMatch);
  const tail = msgs.slice(-10);
  const logHtml = tail.length
    ? tail.map((m) => mchLineHTML(m)).join('')
    : activeMatch
      ? `<div class="mch-empty">아직 글이 없어요 — <b>첫 글</b>을 써 보세요</div>`
      : `<div class="mch-empty"><b>${mchEsc((sel && (sel.label || sel.short)) || '채팅방')}</b> — 방을 눌러 대화를 열어 보세요</div>`;
  if (logHtml !== mchLogSig && mchEls.log) {
    const nearBottom = mchEls.log.scrollHeight - mchEls.log.scrollTop - mchEls.log.clientHeight < 28;
    mchLogSig = logHtml;
    mchEls.log.innerHTML = logHtml;
    if (nearBottom || reason === 'init' || reason === 'select' || reason === 'sent') {
      requestAnimationFrame(() => { try { mchEls.log.scrollTop = mchEls.log.scrollHeight; } catch (e) {} });
    }
  }

  /* 접힘 한 줄 미니바 */
  const last = msgs[msgs.length - 1];
  const tkTag = sel ? (sel.kind === 'crew' ? mchShortName(sel.name || sel.short || '크루', 6) : (sel.short || sel.label || '')) : '전국';
  const tkText = last
    ? `[${last.titleName}] Lv.${MCH_LV_PAD(last.level)} ${last.name}: ${last.text}`
    : activeMatch
      ? '아직 글이 없어요 — 첫 글을 써 보세요'
      : `${(sel && (sel.label || sel.short)) || '채팅방'} — 눌러서 대화 열기`;
  const tickerSig = tkTag + '|' + tkText + '|' + (last ? 'm' : 'e');
  if (tickerSig !== mchTickerSig) {
    mchTickerSig = tickerSig;
    if (mchEls.tkTag) mchEls.tkTag.textContent = tkTag;
    if (mchEls.tkText) {
      mchEls.tkText.textContent = tkText;
      mchEls.tkText.classList.toggle('empty', !last);
    }
  }

  /* 입력창 placeholder */
  if (mchEls.input) {
    const ph = `${sel ? (sel.kind === 'crew' ? mchShortName(sel.name || sel.short || '크루', 8) : (sel.short || sel.label || '채팅')) : '채팅'}에 한 줄 채팅`;
    if (mchEls.input.placeholder !== ph) mchEls.input.placeholder = ph;
  }
  mchUpdateSendState();

  /* 접근성: 접힘 상태 */
  if (mchEls.fold) mchEls.fold.setAttribute('aria-expanded', folded ? 'false' : 'true');
  try { mchPosition(); } catch (e) {}
  /* 레이아웃 전환(현황판 펼침 · 글씨 크기 변경 · 팁 띠 이동 · 탭 전환)이 늦게 정착하는 경우 재측정 */
  clearTimeout(mchRender._t);
  clearTimeout(mchRender._t2);
  mchRender._t = setTimeout(() => { try { mchPosition(); } catch (e) {} }, 60);
  mchRender._t2 = setTimeout(() => { try { mchPosition(); } catch (e) {} }, 300);
}

function mchSetFolded(fold) {
  const s = mchSt();
  if (!s) return;
  s.settings.mapChatHudFolded = !!fold;
  if (!fold) mchNewCount = 0;
  mchSave();
  mchUpdateBadges();
  mchPosCache.logMax = -1;
  mchRender('fold');
  if (!fold) {
    requestAnimationFrame(() => {
      try { mchPosition(); } catch (e) {}
      try { if (mchEls.input) mchEls.input.focus({ preventScroll: true }); } catch (e) {}
    });
  }
}

function mchSetTyping(on) {
  const v = !!on;
  if (mchTyping === v) { try { mchPosition(); } catch (e) {} return; }
  mchTyping = v;
  mchPosCache.box = '';
  mchPosCache.logMax = -1;
  try { mchPosition(); } catch (e) {}
  clearTimeout(mchSetTyping._t);
  mchSetTyping._t = setTimeout(() => { try { mchPosition(); } catch (e) {} }, 90);
}

function mchClosePop() {
  if (!mchPopOpen) return;
  mchPopOpen = false;
  if (mchEls.pop) mchEls.pop.classList.add('hidden');
  if (mchEls.more) mchEls.more.setAttribute('aria-expanded', 'false');
}

async function mchSelectChip(el) {
  if (!el || mchSending) return;
  const kind = el.dataset.mchKind || 'national';
  const code = el.dataset.mchCode || '';
  try {
    const res = await mchBr().select(kind, code);
    if (res && res.ok) {
      mchNewCount = 0;
      mchRoomSig = '';
      mchLogSig = '';
      mchTickerSig = '';
      mchRender('select');
    }
  } catch (e) {}
}

async function mchDoSend() {
  if (mchSending) return;
  const inp = mchEls.input;
  if (!inp) return;
  const text = String(inp.value || '').trim();
  if (!text) return;
  const { sel } = mchResolveRooms();
  if (!sel) return;
  mchSending = true;
  mchUpdateSendState();
  try {
    /* v4.3.111: 전송이 영원히 끝나지 않아 버튼이 잠기는 일이 없게 10초 상한을 둔다 */
    const res = await Promise.race([
      Promise.resolve(mchBr().send(sel.kind, sel.code || '', text)),
      new Promise((resolve) => setTimeout(() => resolve({ ok: false, reason: 'timeout' }), 10000)),
    ]);
    if (res && res.ok) {
      inp.value = '';
      mchNewCount = 0;
      mchLogSig = '';
      mchRender('sent');
      try { inp.focus({ preventScroll: true }); } catch (e) {}
    } else if (!res || res.reason === 'timeout') {
      /* 차단·오프라인·스팸 등은 sendChatCore 가 이미 토스트로 알린다 — 여기서는 지연/무응답만 알린다 */
      try {
        mchBr().toast && mchBr().toast(res && res.reason === 'timeout'
          ? '전송이 지연되고 있어요 — 잠시 후 다시 시도해 주세요'
          : '메시지를 보내지 못했어요 — 잠시 후 다시 시도해 주세요', 'err');
      } catch (_e) {}
      mchRender('sendfail');
    }
  } catch (e) {
    try { mchBr().toast && mchBr().toast('메시지를 보내지 못했어요 — 잠시 후 다시 시도해 주세요', 'err'); } catch (_e) {}
  } finally {
    mchSending = false;
    mchUpdateSendState();
  }
}

function mchBind() {
  if (mchBound) return;
  mchBound = true;

  mchHud.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const chip = t.closest('[data-mch-key]');
    if (chip) { e.preventDefault(); mchSelectChip(chip); return; }
    if (t.closest('#mch-more')) {
      e.preventDefault();
      mchPopOpen = !mchPopOpen;
      if (mchEls.pop) mchEls.pop.classList.toggle('hidden', !mchPopOpen);
      if (mchEls.more) mchEls.more.setAttribute('aria-expanded', mchPopOpen ? 'true' : 'false');
      return;
    }
    if (t.closest('#mch-new')) {
      e.preventDefault(); e.stopPropagation();
      mchNewCount = 0;
      mchUpdateBadges();
      try { mchEls.log.scrollTop = mchEls.log.scrollHeight; } catch (err) {}
      return;
    }
    if (t.closest('#mch-fold')) { e.preventDefault(); mchSetFolded(true); return; }
    if (t.closest('#mch-quick-write')) { e.preventDefault(); e.stopPropagation(); mchSetFolded(false); return; }
    if (t.closest('#mch-ticker') && !t.closest('button')) { e.preventDefault(); mchSetFolded(false); return; }
    /* 칭호·닉네임 탭 → 그 사람 미니 프로필(맥시미·칭호 북). 글 본문 탭은 아무 동작 없음 */
    const who = t.closest('.mch-who[data-mch-uid]');
    if (who) {
      e.preventDefault(); e.stopPropagation();
      mchOpenProfile(who.dataset.mchUid || '', who.dataset.mchName || '');
      return;
    }
    if (t.closest('#mch-log')) return;
    const ab = t.closest('.mch-alpha-btn[data-mch-alpha]');
    if (ab) {
      e.preventDefault();
      const s = mchSt();
      const a = ab.dataset.mchAlpha;
      if (s && MCH_ALPHAS.includes(a)) {
        s.settings.mapChatHudAlpha = a;
        mchSave();
        mchRender('alpha');
      }
      return;
    }
    if (t.closest('#mch-hide')) {
      e.preventDefault();
      const s = mchSt();
      if (s) {
        s.settings.mapChatHudOn = false;
        mchSave();
        mchClosePop();
        mchRender('hide');
      }
      return;
    }
  });

  mchReopen.addEventListener('click', (e) => {
    e.preventDefault();
    const s = mchSt();
    if (!s) return;
    s.settings.mapChatHudOn = true;
    mchSave();
    mchRender('reopen');
  });

  if (mchEls.input) {
    mchEls.input.addEventListener('input', mchUpdateSendState);
    mchEls.input.addEventListener('focus', () => {
      clearTimeout(mchBlurT);
      if (mchNewCount > 0) { mchNewCount = 0; mchUpdateBadges(); }
      mchSetTyping(true);
    });
    mchEls.input.addEventListener('blur', () => {
      clearTimeout(mchBlurT);
      mchBlurT = setTimeout(() => {
        if (document.activeElement !== mchEls.input) mchSetTyping(false);
      }, 220);
    });
    mchEls.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); mchDoSend(); }
    });
  }
  if (mchEls.send) {
    /* 전송 버튼을 눌러도 입력창 포커스(키보드)를 잃지 않게 — 포커스 이동 기본동작 차단 */
    mchEls.send.addEventListener('pointerdown', (e) => { try { e.preventDefault(); } catch (_e) {} });
    mchEls.send.addEventListener('mousedown', (e) => { try { e.preventDefault(); } catch (_e) {} });
    mchEls.send.addEventListener('click', (e) => { e.preventDefault(); mchDoSend(); });
  }

  document.addEventListener('click', (e) => {
    if (!mchPopOpen) return;
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#mch-pop') || t.closest('#mch-more')) return;
    mchClosePop();
  });

  const rePos = () => {
    mchPosCache.box = ''; mchPosCache.logMax = -1;
    try { mchPosition(); } catch (e) {}
    clearTimeout(mchBind._rp); mchBind._rp = setTimeout(() => { try { mchPosition(); } catch (e) {} }, 120);
  };
  window.addEventListener('resize', rePos);
  try {
    const rops = [];
    for (const sel of ['#map-top', '#map-feature-tips', '#map-iocard', '#map-bottom', '#screen-map', '#tabbar', '#map-log-btn']) {
      const el = document.querySelector(sel);
      if (el && typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(rePos);
        ro.observe(el);
        rops.push(ro);
      }
    }
    const fabsEl = document.getElementById('map-fabs');
    if (fabsEl && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(() => { try { mchRender('menu'); } catch (e) {} });
      mo.observe(fabsEl, { attributes: true, attributeFilter: ['class'] });
    }
    /* 오류 버튼(#map-log-btn) 노출/숨김 전환(관리자 로그인·권한 반영 등) 즉시 재배치 — 일반 유저 = 탭바 위 8px */
    const logBtnEl = document.getElementById('map-log-btn');
    if (logBtnEl && typeof MutationObserver !== 'undefined') {
      const lo = new MutationObserver(() => { try { mchPosCache.box = ''; mchPosition(); } catch (e) {} });
      lo.observe(logBtnEl, { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] });
    }
  } catch (e) {}
}

function mchBoot() {
  if (!window.__rider || !window.__mapChatHudBridge) { setTimeout(mchBoot, 120); return; }
  mchHud = document.getElementById('map-chat-hud');
  mchReopen = document.getElementById('map-chat-hud-reopen');
  if (!mchHud || !mchReopen) { setTimeout(mchBoot, 120); return; }
  if (!mchHud.dataset.mchBuilt) {
    mchHud.dataset.mchBuilt = '1';
    mchHud.innerHTML = MCH_TEMPLATE;
    mchReopen.innerHTML = `${MCH_ICON.chat}<span>채팅</span>`;
  }
  mchEls = {
    card: mchHud.querySelector('#mch-card'),
    chips: mchHud.querySelector('#mch-chips'),
    more: mchHud.querySelector('#mch-more'),
    fold: mchHud.querySelector('#mch-fold'),
    pop: mchHud.querySelector('#mch-pop'),
    log: mchHud.querySelector('#mch-log'),
    new: mchHud.querySelector('#mch-new'),
    input: mchHud.querySelector('#mch-input'),
    send: mchHud.querySelector('#mch-send'),
    tkTag: mchHud.querySelector('#mch-tk-tag'),
    tkText: mchHud.querySelector('#mch-tk-text'),
    tkNew: mchHud.querySelector('#mch-tk-new'),
    newPill: mchHud.querySelector('#mch-new-pill'),
    pill: mchHud.querySelector('#mch-quick-write'),
  };
  mchBind();
  try {
    window.__mapChatHudBridge.notify = (reason) => {
      try { mchRender(reason || 'notify'); } catch (e) {}
    };
  } catch (e) {}
  mchRender('init');
}

mchBoot();
