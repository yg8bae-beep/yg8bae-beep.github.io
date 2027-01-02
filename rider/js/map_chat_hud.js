


import { levelFromXp, levelTitleOf, ECON_ITEMS, tierThemeOf, tierKeyOf } from './economy.js';

const MCH_ALPHAS = ['solid', 'mid', 'clear'];
const MCH_LV_PAD = (n) => String(Math.max(1, Math.min(99, Math.floor(Number(n) || 1)))).padStart(2, '0');
const MCH_FALLBACK_TIER = { key: 'common', order: 0, color: '#9AA3AF', color2: '#C9CDD4', glow: 'rgba(154,163,175,.42)' };

 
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
  photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="3.2"/><circle cx="8.7" cy="9.6" r="1.5"/><path d="M4 16.5l4.6-4.2 3.4 3 2.6-2.4L20 17.4"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.2A2.2 2.2 0 0 1 6.2 6h1.6l1.1-1.7h6.2L16.2 6h1.6A2.2 2.2 0 0 1 20 8.2v9.6A2.2 2.2 0 0 1 17.8 20H6.2A2.2 2.2 0 0 1 4 17.8z"/><circle cx="12" cy="12.8" r="3.4"/></svg>',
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
        <div class="mch-op-head"><span class="mch-pop-lb">배경 불투명도</span><b class="mch-op-val" id="mch-op-val" aria-live="polite">65%</b></div>
        <input type="range" class="mch-op-range" id="mch-op-range" min="0" max="100" step="1" value="65" aria-label="채팅 HUD 배경 불투명도 0에서 100까지 — 0% 완전 투명 · 100% 가장 선명">
        <div class="mch-op-hint" id="mch-op-hint">0% 완전 투명 · 100% 가장 선명</div>
      </div>
      <button type="button" class="mch-hide-btn" id="mch-hide" aria-label="지도에서 숨기기">지도에서 숨기기</button>
    </div>
    <div class="mch-body" id="mch-body">
      <div class="mch-log" id="mch-log" role="log" aria-live="polite" aria-label="최근 채팅 글"></div>
    </div>
    <div class="mch-compose" id="mch-compose">
      <button type="button" class="mch-att mch-att-cam hidden" id="mch-cam-btn" aria-label="카메라로 촬영 — 인증 크루방 전용 · 24시간 후 자동 삭제">${MCH_ICON.camera}</button>
      <button type="button" class="mch-att mch-att-photo hidden" id="mch-photo-btn" aria-label="사진 첨부 — 인증 크루방 전용 · 24시간 후 자동 삭제">${MCH_ICON.photo}</button>
      <input type="text" class="mch-input" id="mch-input" maxlength="500" placeholder="한 줄 채팅" autocomplete="off" enterkeyhint="send" aria-label="지도 채팅 입력 — 글만 보낼 수 있어요">
      <button type="button" class="mch-send" id="mch-send" aria-label="채팅 보내기" disabled>${MCH_ICON.send}</button>
    </div>
    <div class="mch-ticker" id="mch-ticker">
      <span class="mch-tk-dot" aria-hidden="true"></span>
      <span class="mch-tk-tag" id="mch-tk-tag">전국</span>
      <span class="mch-tk-ct hidden" id="mch-tk-ct"></span>
      <span class="mch-tk-div" aria-hidden="true"></span>
      <span class="mch-tk-text empty" id="mch-tk-text">메시지 보내기...</span>
      <span class="mch-tk-new hidden" id="mch-tk-new">0</span>
      <button type="button" class="mch-tk-chev" id="mch-tk-chev" aria-label="채팅 펼치기 — 최근 글 보기" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>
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
/* v4.3.139 P0 — 한글 IME 조합 추적(조합 중 value 변경·blur 금지) + 전송 후 정리 타이머 */
let mchComposing = false;
let mchAfterSendT = 0;
let mchCompactOn = false;
let mchCompactHidden = [];
let mchCompactMO = null;
const MCH_COMPACT_HIDE = ['#map-top', '#map-feature-tips', '#map-quick-left', '#map-fabs', '#map-bottom', '#map-fit-chip', '#map-media-fab', '#map-track-chip', '#center-rec', '#ql-hud', '#beta-report-btn'];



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


function mchOpacity() {
  const raw = mchSettings().mapChatHudOpacity;
  const n = Number(raw);
  if (raw !== undefined && raw !== null && raw !== '' && isFinite(n)) return Math.max(0, Math.min(100, Math.round(n)));
  const a = mchSettings().mapChatHudAlpha;
  if (a === 'solid') return 88;
  if (a === 'clear') return 42;
  return 65;
}
function mchApplyOpacity(v) {
  if (!mchHud) return;
  /* v4.3.128 — '채팅창 배경 불투명도 조절 안됨'(dg_mybzko3v_d6) 수리.
     v4.3.126 유리 카드가 background 를 rgba(...) 고정값 !important 로 덮어써 --mch-bg-a1/2 가 죽어 있었다.
     이제 카드 배경이 이 변수를 그대로 쓰므로 슬라이더가 실시간으로 반영된다.
     기본 65% = 기존 유리 톤(다크 .88 · 라이트 .92), 0% = 완전 투명, 100% = 거의 불투명(.985/.99). */
  const pct = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
  const p = pct / 100;
  const ramp = (base, top) => p <= 0.65 ? base * (p / 0.65) : base + (top - base) * ((p - 0.65) / 0.35);
  const d1 = Math.max(0, Math.min(0.985, ramp(0.88, 0.985)));
  const d2 = Math.max(0, Math.min(0.975, ramp(0.865, 0.975)));
  const l1 = Math.max(0, Math.min(0.99, ramp(0.92, 0.99)));
  const l2 = Math.max(0, Math.min(0.975, ramp(0.89, 0.975)));
  mchHud.style.setProperty('--mch-bg-a1', d1.toFixed(3));
  mchHud.style.setProperty('--mch-bg-a2', d2.toFixed(3));
  mchHud.style.setProperty('--mch-lt-a1', l1.toFixed(3));
  mchHud.style.setProperty('--mch-lt-a2', l2.toFixed(3));
  mchHud.style.setProperty('--mch-op-p', p.toFixed(2));
  mchHud.style.setProperty('--mch-op-pct', pct + '%');
  mchHud.dataset.mchAlpha = 'custom';
  try { mchHud.dataset.mchOp = String(pct); } catch (_e) {}
}
function mchSave() {
  try { mchBr() && mchBr().saveSettings && mchBr().saveSettings(); } catch (e) {}
}

 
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
    if (m.kind && m.kind !== 'chat' && m.kind !== 'text') continue;  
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
      pending: !!m.pending,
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
    mchEls.tkNew.textContent = String(mchNewCount);
    mchEls.tkNew.setAttribute('aria-label', `새 글 ${mchNewCount}건`);
  }
   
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

 
function mchVisible(el) {
  if (!el || !el.isConnected) return false;
  try {
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
  } catch (e) { return false; }
}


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


const MCH_STACK_IDS = ['map-media-fab', 'tour-navi-hub', 'map-rank-btn', 'map-fit-chip'];
const mchStackShift = new Map();  

function mchStackShown(el) {
  if (!el || !el.isConnected) return false;
   
  try {
    if (!mchVisible(el)) return false;
    if (el.getClientRects().length < 1) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  } catch (e) { return false; }
}

function mchSetStackShift(el, dx, dy) {
  const cur = mchStackShift.get(el) || { dx: 0, dy: 0 };
  const nx = Math.round(dx * 10) / 10;
  const ny = Math.round(dy * 10) / 10;
  if (Math.abs(cur.dx - nx) < 0.5 && Math.abs(cur.dy - ny) < 0.5) return;
  mchStackShift.set(el, { dx: nx, dy: ny });
  try {
    if (nx === 0 && ny === 0) {
      if (el.style.getPropertyValue('translate')) el.style.removeProperty('translate');
    } else {
      el.style.setProperty('translate', nx + 'px ' + ny + 'px');
    }
  } catch (e) {}
}
function mchPlaceStack(topLimit) {
  const els = [];
  for (const id of MCH_STACK_IDS) {
    const el = document.getElementById(id);
    if (mchStackShown(el)) els.push(el);
  }
   
  for (const el of Array.from(mchStackShift.keys())) {
    if (els.indexOf(el) < 0) mchSetStackShift(el, 0, 0);
  }
  if (!els.length) return;
  /* v4.3.126 — 접힘 초슬림 카드도 가로 전체 폭(좌 12 · 우 12)이라, 우측 내비·맞춤 버튼을 카드 위로 올려 겹침 0px 유지 */
  const hudOpen = !!(mchHud && !mchHud.classList.contains('hidden') && !mchHud.classList.contains('mch-squeezed'));
  if (!hudOpen) { for (const el of els) mchSetStackShift(el, 0, 0); return; }
  const hr = mchHud.getBoundingClientRect();
  if (hr.width < 10 || hr.height < 10 || hr.top <= 0) return;
  const GAP = 6;
  const base = els.map((el) => {
    const cur = mchStackShift.get(el) || { dx: 0, dy: 0 };
    const r = el.getBoundingClientRect();  
    return {
      el,
      left: r.left - cur.dx, right: r.right - cur.dx,
      top: r.top - cur.dy, bottom: r.bottom - cur.dy,
      w: r.width, h: r.height,
    };
  });
   
  base.sort((a, b) => b.bottom - a.bottom);
  const maxBottom = Math.max.apply(null, base.map((b) => b.bottom));
  const lift = Math.max(0, Math.ceil(maxBottom - (hr.top - GAP)));
  if (lift <= 0) { for (const b of base) mchSetStackShift(b.el, 0, 0); return; }
  const topAfter = Math.min.apply(null, base.map((b) => b.top)) - lift;
  const obstacle = Math.max(Number(topLimit) || 0, 0);
  if (topAfter >= obstacle) {
     
    for (const b of base) mchSetStackShift(b.el, 0, -lift);
    return;
  }
   
  const mid = window.innerWidth / 2;
  const rightSide = (base[0].left + base[0].w / 2) >= mid;
  const step = base[0].w + 8;
  const anchor = rightSide
    ? Math.max.apply(null, base.map((b) => b.right))
    : Math.min.apply(null, base.map((b) => b.left));
  const rowBottom = hr.top - GAP;
  for (let i = 0; i < base.length; i++) {
    const b = base[i];
    const targetLeft = rightSide ? (anchor - b.w - i * step) : (anchor + i * step);
    mchSetStackShift(b.el, targetLeft - b.left, rowBottom - b.bottom);
  }
}

 
/* OSM 저작자 표기(© OpenStreetMap contributors)가 지도 채팅 HUD 뒤에 깔려 글자가 겹치지 않도록,
   겹치는 동안에만 표기 컨트롤을 HUD 위로 올린다. (겹치지 않으면 CSS 기본 위치 그대로) */
function mchKeepAttributionClear() {
  const wrap = document.querySelector('#screen-map .leaflet-bottom.leaflet-right');
  if (!wrap) return;
  const ac = wrap.querySelector('.leaflet-control-attribution');
  const hudOff = !mchHud || mchHud.classList.contains('hidden') || mchHud.classList.contains('mch-squeezed');
  const card = (mchEls && mchEls.card) || (mchHud ? mchHud.querySelector('.mch-card') : null);
  if (wrap.style.getPropertyValue('bottom')) wrap.style.removeProperty('bottom');
  if (hudOff || !ac || !card) return;
  const hr = card.getBoundingClientRect();
  const ar = ac.getBoundingClientRect();
  if (hr.width < 2 || hr.height < 2 || ar.width < 2 || ar.height < 2) return;
  if (ar.right <= hr.left || ar.left >= hr.right) return;      // 가로로 안 겹치면 그대로
  const shift = Math.ceil(ar.bottom - hr.top) + 6;               // 표기 하단이 HUD 윗변보다 6px 위로
  if (shift <= 0) return;
  const base = parseFloat(getComputedStyle(wrap).bottom) || 0;
  wrap.style.setProperty('bottom', Math.ceil(base + shift) + 'px', 'important');
}

function mchPosition() {
  const screenEl = document.getElementById('screen-map');
  if (!mchHud || !screenEl) return;
  const sr = screenEl.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10 || sr.bottom <= 0) return;
  

  const typing = mchTyping || !!(mchEls.input && document.activeElement === mchEls.input);
  /* v4.3.133 (#96928 "채팅 개판"): 입력 중(키보드 열림)이면 화면 높이와 무관하게 지도 군더더기를 접어 채팅 패널이 키보드 위에 붙게 한다 */
  const compact = typing;
  try {
    document.documentElement.classList.toggle('mch-typing', typing);
    document.documentElement.classList.toggle('mch-typing-compact', compact);
  } catch (e) {}
  try { mchApplyCompact(compact); } catch (e) {}
  const gap = 6;
  const TAB_GAP = 8;  
  const ctrls = [];
  document.querySelectorAll('#map-ui button, #map-bottom button, #map-quick-left button').forEach((el) => {
    if (mchHud.contains(el) || !mchVisible(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    if (r.bottom <= sr.top || r.top >= sr.bottom) return;
    ctrls.push({ id: el.id || '', l: r.left - sr.left, t: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top });
  });
  /* v4.3.126 — 좌우 12px 여백(접힘·펼침 동일) */
  let left = 12;
  

  const rightCss = 12;
   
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
   
  for (const sel of ['#map-top', '#map-feature-tips']) {
    const el = document.querySelector(sel);
    if (!mchVisible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > sr.top && r.top < sr.bottom) topLimit = Math.max(topLimit, r.bottom - sr.top + gap);
  }
  

  const logBtn = document.getElementById('map-log-btn');
  let logBtnBottomAnchored = false;
  if (mchBtnShown(logBtn)) {
    const lr = logBtn.getBoundingClientRect();
    const lt = lr.top - sr.top;
     
    if (lt >= sr.height * 0.35 && lt < sr.height && lt < bottomEdge) {
      bottomEdge = Math.max(0, lt - gap);
      logBtnBottomAnchored = true;
    }
  }
  

  for (const q of ctrls) {
    if (q.id === 'map-log-btn' && logBtnBottomAnchored) continue;  
    if (MCH_STACK_IDS.indexOf(q.id) >= 0) continue;  
    const fromBottom = sr.height - q.b;
    const atRight = q.l >= sr.width * 0.72 && q.t >= sr.height * 0.35;
    const atBottom = fromBottom <= 100;
    if (atRight) { topLimit = Math.max(topLimit, q.b + gap); continue; }  
    if (atBottom) { bottomEdge = Math.min(bottomEdge, q.t - gap); continue; }
    topLimit = Math.max(topLimit, q.b + gap);
  }
  const bottomCss = Math.max(0, Math.round(sr.height - bottomEdge));
  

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
  try { mchPlaceStack(sr.top + topLimit); } catch (e) {}
  try { mchKeepAttributionClear(); } catch (e) {}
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
   
  const avail = Math.max(0, Math.floor(bottomEdge - topLimit));
  let lineH = 14;
  try { lineH = parseFloat(getComputedStyle(log).lineHeight) || 14; } catch (e) {}
  if (!mchHud.classList.contains('mch-tight')) {
     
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
    `<span class="mch-colon">:</span> <span class="mch-txt">${mchEsc(m.text)}</span>${m.pending ? ' <span class="mch-pending">전송 대기 중</span>' : ''}` +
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
   
  const fabsEl = document.getElementById('map-fabs');
  const menuOpen = !!(fabsEl && !fabsEl.classList.contains('collapsed'));
  const show = on && onMap && !menuOpen;
  mchApplyOpacity(mchOpacity());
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
   
  const crewSel = !!(sel && sel.kind === 'crew');
  if (mchEls.photo) mchEls.photo.classList.toggle('hidden', !crewSel);
  if (mchEls.cam) mchEls.cam.classList.toggle('hidden', !crewSel);
  mchHud.dataset.mchCrewRoom = crewSel ? '1' : '0';
  if (mchEls.input) {
    const al = crewSel ? '지도 채팅 입력 — 인증 크루방은 사진·카메라 첨부 가능' : '지도 채팅 입력 — 글만 보낼 수 있어요';
    if (mchEls.input.getAttribute('aria-label') !== al) mchEls.input.setAttribute('aria-label', al);
  }
  if (mchEls.range) { const _o = String(mchOpacity()); if (mchEls.range.value !== _o) mchEls.range.value = _o; }
  if (mchEls.opVal) { const _ot = mchOpacity() + '%'; if (mchEls.opVal.textContent !== _ot) mchEls.opVal.textContent = _ot; }

   
  const chipsSig = JSON.stringify(rooms.map((r) => [r.key, r.kind, r.short, r.online, !!r.active])) + '|' + sel.key;
  if (chipsSig !== mchChipsSig && mchEls.chips) {
    mchChipsSig = chipsSig;
    mchEls.chips.innerHTML = rooms.map((r) => {
      const icon = r.kind === 'national' ? MCH_ICON.globe : r.kind === 'district' ? MCH_ICON.pin : MCH_ICON.crew;
      const short = r.kind === 'crew' ? mchShortName(r.name || r.short || '크루', 5) : (r.short || r.label || '');
      const on = !!(sel && sel.key === r.key);
      const cnt = Number(r.online) > 0 ? `<span class="mch-ct">${Number(r.online)}</span>` : '';
      return `<button type="button" class="mch-chip${on ? ' on' : ''}" role="tab" aria-selected="${on ? 'true' : 'false'}" data-mch-key="${mchEsc(r.key)}" data-mch-kind="${mchEsc(r.kind)}" data-mch-code="${mchEsc(r.code || '')}" data-kind="${mchEsc(r.kind)}" aria-label="${mchEsc(r.label || short)}${Number(r.online) > 0 ? ' — 접속 ' + Number(r.online) + '명' : ''} — 눌러서 이 방 채팅 열기">${icon}<span>${mchEsc(short)}</span>${cnt}<span class="mch-chip-go" aria-hidden="true">›</span></button>`;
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

   
  const last = msgs[msgs.length - 1];
  const tkRoom = sel ? (rooms.find((r) => r && r.key === sel.key) || sel) : null;
  const tkOnline = Math.max(0, Math.min(99, Number(tkRoom && tkRoom.online) || 0));
  const tkTag = sel ? (sel.kind === 'crew' ? mchShortName(sel.name || sel.short || '크루', 6) : (sel.short || sel.label || '')) : '전국';
  const tkLastTxt = last ? String(last.text || '').replace(/\s+/g, ' ').trim() : '';
  const tkText = last ? `${last.name}: ${tkLastTxt}` : '메시지 보내기...';
  const tickerSig = tkTag + '|' + tkText + '|' + (last ? 'm' : 'e') + '|' + tkOnline;
  if (tickerSig !== mchTickerSig) {
    mchTickerSig = tickerSig;
    if (mchEls.tkTag) mchEls.tkTag.textContent = tkTag;
    if (mchEls.tkCt) {
      mchEls.tkCt.textContent = tkOnline > 0 ? String(tkOnline) : '';
      mchEls.tkCt.classList.toggle('hidden', tkOnline <= 0);
      mchEls.tkCt.setAttribute('aria-label', tkOnline > 0 ? `접속 ${tkOnline}명` : '접속 없음');
    }
    if (mchEls.tkText) {
      mchEls.tkText.textContent = tkText;
      mchEls.tkText.classList.toggle('empty', !last);
    }
    if (mchEls.ticker) mchEls.ticker.setAttribute('aria-label', folded ? `채팅 펼치기 — ${tkTag} 최신 글 보기` : '채팅 접기 — 지도만 보기');
  }

   
  if (mchEls.input) {
    const ph = `${sel ? (sel.kind === 'crew' ? mchShortName(sel.name || sel.short || '크루', 8) : (sel.short || sel.label || '채팅')) : '채팅'}에 한 줄 채팅`;
    if (mchEls.input.placeholder !== ph) mchEls.input.placeholder = ph;
  }
  mchUpdateSendState();

   
  if (mchEls.fold) mchEls.fold.setAttribute('aria-expanded', folded ? 'false' : 'true');
  try { mchPosition(); } catch (e) {}
   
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





/* v4.3.122 (#85600/#85616) — HUD 방 이름/최신 채팅 줄 탭 → 그 방의 원래 전체 채팅 화면으로 1탭 직행 */
async function mchOpenRoomChat(kind, code) {
  if (mchSending) return false;
  try {
    const res = await mchBr().select(kind, code || '');
    if (!res || !res.ok) return false;
    mchNewCount = 0; mchRoomSig = ''; mchLogSig = ''; mchTickerSig = '';
    mchRender('select');
  } catch (e) { return false; }
  try {
    const s = mchSt();
    if (s) { s.chatListOpen = false; }
    const sc = document.getElementById('screen-chat');
    if (sc) sc.classList.remove('chat-listview');
    const acts = window.__rider && window.__rider.actions;
    if (acts && typeof acts.switchScreen === 'function') acts.switchScreen('chat');
    else { const tb = document.querySelector('#tabbar [data-screen="chat"]'); if (tb) tb.click(); }
    setTimeout(() => { try { const cl = document.getElementById('chat-list'); if (cl) cl.scrollTop = cl.scrollHeight; } catch (e2) {} }, 140);
  } catch (e) {}
  return true;
}

async function mchOpenCrewAttach(mode) {
  const { sel, activeMatch } = mchResolveRooms();
  if (!sel || sel.kind !== 'crew') return { ok: false, code: 'not_crew_room' };
  if (!activeMatch) {
    try {
      const res = await mchBr().select('crew', sel.code);
      if (!res || !res.ok) return { ok: false, code: 'select_failed' };
      mchRoomSig = ''; mchLogSig = ''; mchTickerSig = '';
      mchRender('select');
    } catch (e) { return { ok: false, code: 'select_err' }; }
  }
  const cp = window.__CP24;
  if (!cp) return { ok: false, code: 'no_crew_photo' };
  if (mode === 'camera' && typeof cp.pickCamera === 'function') return cp.pickCamera();
  return cp.pick();
}
window.__mchOpenCrewAttach = mchOpenCrewAttach;

/* v4.3.139 P0 — 한글 IME 조합 상태 판별 */
function mchIsComposing(inp) {
  if (mchComposing) return true;
  try { return !!(inp && inp.isComposing === true); } catch (e) { return false; }
}

/* v4.3.139 P0 — 전송 성공 후 입력칸 정리(조합 안전 순서).
 *   v4.3.137 은 inp.value='' 를 먼저 지우고 곧바로 inp.blur() 했다. 한글 조합('ㅋㅋㅋ' 밑줄 상태) 중에
 *   value 를 바꾸면 Chromium 이 조합을 강제로 끊고, 그 상태의 blur 가 삼성 키보드 등에서 조합을
 *   compositionend 없이 끝내 버려 (1) 키보드가 사라진 채 입력 불능, (2) WebView 높이(dvh)/visualViewport 가
 *   키보드 열림 크기로 고착돼 화면 아래가 검은 빈칸으로 굳는다.
 *   → 순서를 뒤집는다: ① blur 먼저(IME 조합 커밋·InputConnection 정상 종료) ② 다음 프레임에 value 정리
 *     (보낸 글이 그대로일 때만 · 새 입력·조합 중이면 건드리지 않음) ③ 타이핑 상태 해제·위치 재계산. */
function mchFinishSentInput(inp, sentText) {
  if (!inp) return;
  const sent = String(sentText == null ? '' : sentText);
  try { if (document.activeElement === inp) inp.blur(); } catch (e) {}
  try { mchSetTyping(false); } catch (e) {}
  try { mchPosition(); } catch (e) {}
  const clear = (delay) => {
    clearTimeout(mchAfterSendT);
    mchAfterSendT = setTimeout(() => {
      mchAfterSendT = 0;
      let waiting = false;
      try {
        if (document.activeElement === inp) return;              /* 사용자가 바로 다시 눌러 입력 중이면 손대지 않음 */
        if (mchIsComposing(inp)) {
          /* blur 로 조합이 이미 끝났는데 compositionend 가 유실된 경우 자가 복구, 조합이 살아 있으면 잠시 더 기다림 */
          mchComposing = false;
          if (mchIsComposing(inp)) waiting = true;
        }
        if (waiting) { clear(60); return; }
        const cur = String(inp.value || '').trim();
        if (cur === '' || cur === sent) inp.value = '';
      } catch (e) {}
      try { mchUpdateSendState(); } catch (e) {}
      try { mchPosition(); } catch (e) {}
    }, delay == null ? 28 : delay);
  };
  clear();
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
     
    const res = await Promise.race([
      Promise.resolve(mchBr().send(sel.kind, sel.code || '', text)),
      new Promise((resolve) => setTimeout(() => resolve({ ok: false, reason: 'timeout' }), 10000)),
    ]);
    if (res && res.ok) {
      mchNewCount = 0;
      mchLogSig = '';
      mchRender('sent');
      /* v4.3.139 P0 — v4.3.137 '전송 후 blur' 회귀 수리: value 를 먼저 지우지 않고 blur(조합 커밋) → 다음 프레임에 정리.
         (전송 직후 키보드·포커스 해제 후 지도 화면 복귀 · 입력칸 재포커스 금지 유지) */
      mchFinishSentInput(inp, text);
    } else if (!res || res.reason === 'timeout') {
       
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
    if (chip) { e.preventDefault(); mchOpenRoomChat(chip.dataset.mchKind || 'national', chip.dataset.mchCode || ''); return; }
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
    /* v4.3.126 — 접힘 초슬림 1줄 카드: 카드(틱커) 아무 곳이나 탭 → 부드럽게 펼침 */
    if (t.closest('#mch-ticker')) { e.preventDefault(); e.stopPropagation(); mchSetFolded(false); return; }
    if (t.closest('#mch-quick-write')) { e.preventDefault(); e.stopPropagation(); mchSetFolded(false); return; }
    /* 펼침 상태: 상단(머리줄) 빈 곳 탭 → 접기 ([∨] 버튼과 같은 동작) */
    if (!mchHud.classList.contains('collapsed') && t.closest('.mch-head')) { e.preventDefault(); mchSetFolded(true); return; }
     
    const who = t.closest('.mch-who[data-mch-uid]');
    if (who) {
      e.preventDefault(); e.stopPropagation();
      mchOpenProfile(who.dataset.mchUid || '', who.dataset.mchName || '');
      return;
    }
    if (t.closest('#mch-log')) { if (t.closest('.mch-txt') || t.closest('.mch-empty')) { e.preventDefault(); const _rs2 = mchResolveRooms(); const _sel2 = _rs2 && _rs2.sel; if (_sel2) mchOpenRoomChat(_sel2.kind, _sel2.code || ''); } return; }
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
    const att = t.closest('#mch-photo-btn, #mch-cam-btn');
    if (att) {
      e.preventDefault(); e.stopPropagation();
      try { mchOpenCrewAttach(att.id === 'mch-cam-btn' ? 'camera' : 'photo'); } catch (err) {}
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
    /* v4.3.139 P0 — 조합 추적: 조합 중에는 value·blur 를 건드리지 않는다(전송 후 정리는 mchFinishSentInput) */
    mchEls.input.addEventListener('compositionstart', () => { mchComposing = true; });
    mchEls.input.addEventListener('compositionend', () => { mchComposing = false; mchUpdateSendState(); });
    mchEls.input.addEventListener('input', (e) => { if (e && e.isComposing === false) mchComposing = false; mchUpdateSendState(); });
    mchEls.input.addEventListener('focus', () => {
      clearTimeout(mchBlurT);
      if (mchNewCount > 0) { mchNewCount = 0; mchUpdateBadges(); }
      mchSetTyping(true);
    });
    mchEls.input.addEventListener('blur', () => {
      clearTimeout(mchBlurT);
      mchComposing = false;   /* blur 는 IME 조합을 끝낸다 — compositionend 가 유실돼도 조합 플래그가 굳지 않게 */
      mchBlurT = setTimeout(() => {
        if (document.activeElement !== mchEls.input) mchSetTyping(false);
      }, 220);
    });
    mchEls.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); mchDoSend(); }
    });
  }
  if (mchEls.range) {
     
    const onOp = (commit) => {
      const s = mchSt(); if (!s) return;
      const v = Math.max(0, Math.min(100, Math.round(Number(mchEls.range.value) || 0)));
      s.settings.mapChatHudOpacity = v;
      if (mchEls.opVal) mchEls.opVal.textContent = v + '%';
      mchApplyOpacity(v);
      try { mchHud.dataset.mchOp = String(v); } catch (_e) {}
      if (commit) mchSave();
    };
    mchEls.range.addEventListener('input', () => onOp(false));
    mchEls.range.addEventListener('change', () => onOp(true));
    mchEls.range.addEventListener('pointerup', () => onOp(true));
  }
  if (mchEls.send) {
     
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
    for (const sel of ['#map-top', '#map-feature-tips', '#map-iocard', '#map-bottom', '#screen-map', '#tabbar', '#map-log-btn', '#ql-hud', '#map-quick-left']) {
      const el = document.querySelector(sel);
      if (el && typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(rePos);
        ro.observe(el);
        rops.push(ro);
      }
    }
     
    for (const id of MCH_STACK_IDS) {
      const el = document.getElementById(id);
      if (el && typeof MutationObserver !== 'undefined') {
        const so = new MutationObserver(() => { try { mchPosCache.box = ''; mchPosition(); } catch (e) {} });
        so.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
        rops.push(so);
      }
    }
    const qlEl = document.getElementById('ql-hud');
    if (qlEl && typeof MutationObserver !== 'undefined') {
      const qo = new MutationObserver(() => { try { mchPosCache.box = ''; mchPosition(); } catch (e) {} });
      qo.observe(qlEl, { attributes: true, attributeFilter: ['style', 'class'] });
      rops.push(qo);
    }
    const fabsEl = document.getElementById('map-fabs');
    if (fabsEl && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(() => { try { mchRender('menu'); } catch (e) {} });
      mo.observe(fabsEl, { attributes: true, attributeFilter: ['class'] });
    }
     
    const logBtnEl = document.getElementById('map-log-btn');
    if (logBtnEl && typeof MutationObserver !== 'undefined') {
      const lo = new MutationObserver(() => { try { mchPosCache.box = ''; mchPosition(); } catch (e) {} });
      lo.observe(logBtnEl, { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] });
    }
  } catch (e) {}
}



function mchAdminLabel() {
  try {
    const b = document.getElementById('map-admin-btn');
    if (!b) return;
    const lbl = b.querySelector('.mc-lbl');
    if (lbl && lbl.textContent !== '관리') lbl.textContent = '관리';
    const ar = '관리 — 오류 제출 · 받은 제보 · 관리자 도구';
    if (b.getAttribute('aria-label') !== ar) b.setAttribute('aria-label', ar);
  } catch (e) {}
}


function mchAdmStatsStyle() {
  try {
    if (document.getElementById('mch-adm-stats-style')) return;
    const st = document.createElement('style');
    st.id = 'mch-adm-stats-style';
    st.textContent = '.mch-adm-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;}'
      + '.mch-adm-chip{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border:1px solid var(--line);background:var(--surface-2);border-radius:12px;padding:6px 3px;min-height:48px;text-align:center;min-width:0;}'
      + '.mch-adm-chip small{font-size:calc(11px * var(--font-scale,1));font-weight:800;color:var(--muted);line-height:1.15;white-space:nowrap;}'
      + '.mch-adm-chip b{font-size:calc(15px * var(--font-scale,1));font-weight:900;font-variant-numeric:tabular-nums;color:var(--text);line-height:1.15;}'
      + '.mch-adm-chip i{font-style:normal;font-size:calc(11px * var(--font-scale,1));font-weight:800;color:var(--gold-ink);line-height:1.15;white-space:nowrap;}'
      + '.mch-adm-chip.mch-adm-warn{border-color:rgba(229,185,53,.55);}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}
}
function mchAdmStatsSet(box, key, value) {
  try {
    const b = box && box.querySelector('[data-mch-stat="' + key + '"]');
    if (b) b.textContent = value;
  } catch (e) {}
}
function mchAdmStatsLoad(box, force) {
  try {
    if (!box) return;
    if (!force && box.dataset.mchStatsBusy === '1') return;
    box.dataset.mchStatsBusy = '1';
    ['activeNow', 'newToday', 'users', 'diagToday'].forEach((k) => mchAdmStatsSet(box, k, '…'));
    const io0 = box.querySelector('[data-mch-stat="diagOpen"]'); if (io0) io0.hidden = true;
    const S = (window.__rider && window.__rider.state) || {};
    const auth = S.riderAuth;
    const fail = (why) => {
      box.dataset.mchStatsBusy = '0';
      ['activeNow', 'newToday', 'users', 'diagToday'].forEach((k) => mchAdmStatsSet(box, k, '—'));
      box.dataset.mchStatsErr = String(why || 'err').slice(0, 40);
      box.setAttribute('aria-label', '관리 통계를 불러오지 못했어요 — 탭하면 다시 시도');
    };
    if (!auth || typeof auth.api !== 'function') { fail('no_auth'); return; }
    Promise.resolve(auth.api('/admin/stats', { method: 'GET' })).then((d) => {
      const s0 = (d && d.stats) || {};
      const n = (v) => (typeof v === 'number' && isFinite(v)) ? v : null;
      const a = n(s0.activeNow), nt = n(s0.newToday), u = n(s0.users), dt = n(s0.diagToday), dopen = n(s0.diagOpen) || 0;
      mchAdmStatsSet(box, 'activeNow', a == null ? '—' : a + '명');
      mchAdmStatsSet(box, 'newToday', nt == null ? '—' : nt + '명');
      mchAdmStatsSet(box, 'users', u == null ? '—' : u + '명');
      mchAdmStatsSet(box, 'diagToday', dt == null ? '—' : dt + '건');
      const io = box.querySelector('[data-mch-stat="diagOpen"]');
      if (io) { io.hidden = !(dopen > 0); io.textContent = '미처리 ' + dopen; }
      const chip = box.querySelector('[data-mch-stat-chip="diag"]');
      if (chip) { if (dopen > 0) chip.classList.add('mch-adm-warn'); else chip.classList.remove('mch-adm-warn'); }
      box.dataset.mchStatsBusy = '0';
      box.dataset.mchStatsErr = '';
      box.setAttribute('aria-label', '관리 통계 — 지금 접속 ' + (a == null ? '알 수 없음' : a + '명') + ' · 오늘 가입 ' + (nt == null ? '알 수 없음' : nt + '명') + ' · 누적 회원 ' + (u == null ? '알 수 없음' : u + '명') + ' · 오늘 오류·신고 ' + (dt == null ? '알 수 없음' : dt + '건') + (dopen > 0 ? ' · 미처리 ' + dopen : ''));
    }).catch((e) => { fail((e && (e.code || e.message)) || 'err'); });
  } catch (e) { try { box.dataset.mchStatsBusy = '0'; } catch (e2) {} }
}
function mchAdmStatsMount(wrap) {
  try {
    if (!wrap || wrap.querySelector('#mch-adm-stats')) return;
    mchAdmStatsStyle();
    const box = document.createElement('div');
    box.id = 'mch-adm-stats';
    box.className = 'mch-adm-stats';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    box.title = '탭하면 새로고침 · /api/admin/stats (최근 15분 내 앱 하트비트 기준)';
    box.innerHTML = '<div class="mch-adm-chip"><small>지금 접속</small><b data-mch-stat="activeNow">…</b></div>'
      + '<div class="mch-adm-chip"><small>오늘 가입</small><b data-mch-stat="newToday">…</b></div>'
      + '<div class="mch-adm-chip"><small>누적 회원</small><b data-mch-stat="users">…</b></div>'
      + '<div class="mch-adm-chip" data-mch-stat-chip="diag"><small>오늘 오류·신고</small><b data-mch-stat="diagToday">…</b><i data-mch-stat="diagOpen" hidden></i></div>';
    box.addEventListener('click', () => { try { mchAdmStatsLoad(box, true); } catch (e0) {} });
    const tn = wrap.querySelector('.admq-topnote');
    if (tn && tn.parentNode === wrap) wrap.insertBefore(box, tn);
    else wrap.insertBefore(box, wrap.firstChild);
    mchAdmStatsLoad(box, false);
  } catch (e) {}
}
function mchAdminEnhanceSheet() {
  try {
    const wrap = document.querySelector('#modal-root #admq-wrap');
    if (!wrap || wrap.dataset.mchMerged === '1') return;
    wrap.dataset.mchMerged = '1';
    const sheet = wrap.closest('.sheet');
    if (sheet) {
      const h = sheet.querySelector('.sheet-head h2');
      if (h && h.textContent !== '관리') h.textContent = '관리';
      if (sheet.getAttribute('aria-label') === '관리자 도구') sheet.setAttribute('aria-label', '관리');
    }
    const grid = wrap.querySelector('.admq-grid');
    if (grid && !wrap.querySelector('#admq-err-rep')) {
      const btn = document.createElement('button');
      btn.className = 'admq-btn';
      btn.type = 'button';
      btn.id = 'admq-err-rep';
      btn.innerHTML = '<b>오류 제보 · 로그 제출</b><small>오류 신고 작성 — 접수·조회는 아래 「받은 제보」에서</small>';
      btn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        try { window.__rider.closeSheet(); } catch (e0) {}
        setTimeout(() => {
          try { const lb = document.getElementById('map-log-btn'); if (lb) lb.click(); } catch (e1) {}
        }, 60);
      });
      grid.insertBefore(btn, grid.firstChild);
    }
    mchAdmStatsMount(wrap);
  } catch (e) {}
}
function mchAdminObserve() {
  try {
    mchAdminLabel();
    const b = document.getElementById('map-admin-btn');
    if (b && typeof MutationObserver !== 'undefined' && !b._mchObs) {
      b._mchObs = new MutationObserver(() => { try { mchAdminLabel(); } catch (e) {} });
      b._mchObs.observe(b, { attributes: true, attributeFilter: ['class', 'hidden', 'aria-hidden'] });
    }
    const mr = document.getElementById('modal-root');
    if (mr && typeof MutationObserver !== 'undefined' && !mchAdminObserve._mo) {
      mchAdminObserve._mo = new MutationObserver(() => { try { mchAdminEnhanceSheet(); } catch (e) {} });
      mchAdminObserve._mo.observe(mr, { childList: true, subtree: true });
    }
    mchAdminEnhanceSheet();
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
    photo: mchHud.querySelector('#mch-photo-btn'),
    cam: mchHud.querySelector('#mch-cam-btn'),
    range: mchHud.querySelector('#mch-op-range'),
    opVal: mchHud.querySelector('#mch-op-val'),
    ticker: mchHud.querySelector('#mch-ticker'),
    tkTag: mchHud.querySelector('#mch-tk-tag'),
    tkCt: mchHud.querySelector('#mch-tk-ct'),
    tkText: mchHud.querySelector('#mch-tk-text'),
    tkNew: mchHud.querySelector('#mch-tk-new'),
    tkChev: mchHud.querySelector('#mch-tk-chev'),
    newPill: mchHud.querySelector('#mch-new-pill'),
    pill: mchHud.querySelector('#mch-quick-write'),
  };
  mchBind();
  try { mchAdminObserve(); } catch (e) {}
  try {
    window.__mapChatHudBridge.notify = (reason) => {
      try { mchRender(reason || 'notify'); } catch (e) {}
    };
  } catch (e) {}
  mchRender('init');
}

mchBoot();

/* ═══════ v4.3.139 P0 — WebView 키보드 닫힘 후 높이 고착(아래 검은 빈칸) 자가 치유 ═══════
 *   · #app{height:100dvh} 는 IME 상태가 얼어붙은 WebView(삼성 키보드 + 조합 중 blur 등)에서 키보드가
 *     내려간 뒤에도 줄어든 값으로 남아, 화면 아래 ~40%가 html 배경(#08090B) 검은 빈칸으로 굳는다.
 *   · 실제 레이아웃 뷰포트(window.innerHeight)를 --app-h 로 주입해 #app 높이를 항상 맞춘다.
 *       - 키보드가 WebView 자체를 줄인 경우(adjustResize·인셋 패딩): innerHeight 도 줄어들어 그대로 맞음
 *       - WebView 는 그대로고 visualViewport 만 줄어드는 경우: innerHeight 는 전체 높이 → 기존 kb-open 로직이 처리
 *       - inset-fallback(네이티브 패딩 미적용)에서는 기존 calc(100dvh - --sat - --sab) 를 건드리지 않는다.
 *   · CSS: html #app { height: var(--app-h, 100dvh); } (css/map_chat_hud.css) */
(function mchViewportGuard() {
  if (window.__mchViewportGuard) return;
  const root = document.documentElement;
  let last = -1;
  let raf = 0;
  function target() {
    let h = 0;
    try { h = Math.round(window.innerHeight || root.clientHeight || 0); } catch (e) { h = 0; }
    return h > 120 ? h : 0;
  }
  function apply() {
    raf = 0;
    const h = target();
    if (!h) return;
    try {
      if (root.classList.contains('inset-fallback')) {
        if (last !== -2) { last = -2; root.style.removeProperty('--app-h'); }
        return;
      }
      const cur = root.style.getPropertyValue('--app-h');
      if (h !== last || cur !== h + 'px') {
        last = h;
        root.style.setProperty('--app-h', h + 'px');
      }
      const app = document.getElementById('app');
      if (app) {
        const r = app.getBoundingClientRect();
        if (r.height > 1 && Math.abs(r.height - h) > 1.5) {
          /* 높이 값이 맞는데도 레이아웃이 안 따라온 경우(WebView 리사이즈 버그) — 강제 리플로우 후 재적용 */
          void app.offsetHeight;
          root.style.setProperty('--app-h', h + 'px');
        }
      }
    } catch (e) {}
  }
  function sched() {
    if (raf) return;
    try { raf = requestAnimationFrame(apply); } catch (e) { raf = 0; apply(); }
  }
  const later = (ms) => { try { setTimeout(sched, ms); } catch (e) {} };
  window.addEventListener('resize', sched, { passive: true });
  window.addEventListener('orientationchange', () => { later(60); later(300); }, { passive: true });
  window.addEventListener('focus', sched, { passive: true });
  window.addEventListener('blur', () => { later(0); later(200); }, { passive: true });
  window.addEventListener('pageshow', sched, { passive: true });
  document.addEventListener('visibilitychange', () => { sched(); later(120); later(420); });
  document.addEventListener('focusin', () => { sched(); later(120); later(360); }, true);
  document.addEventListener('focusout', () => { sched(); later(80); later(260); later(600); }, true);
  document.addEventListener('compositionend', () => { sched(); later(120); later(360); }, true);
  try {
    const vv = window.visualViewport;
    if (vv) { vv.addEventListener('resize', sched); vv.addEventListener('scroll', sched); }
  } catch (e) {}
  /* 감시 — 키보드가 내려갔는데 높이가 안 돌아온 경우를 0.5초 안에 되돌린다(값이 다를 때만 씀 · 저렴) */
  try { setInterval(sched, 500); } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sched); else sched();
  window.__mchViewportGuard = { apply: apply, target: target };
})();
