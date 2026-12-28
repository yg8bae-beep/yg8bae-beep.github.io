/* ═══════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.110 — 계기판(ODO) 사진 숫자 자동 인식 + 맥시멈 장터 매너 레벨·활동 칭호
 *
 *  A) ODO OCR (오프라인·무료·외부 API/CDN 0):
 *     · 기존 시작/종료 km 입력 시트에 [출발 계기판 촬영] / [종료 계기판 촬영] 버튼을 덧붙인다(직접 입력 유지).
 *     · 촬영 사진 → 그레이스케일 → 명암 스트레치 → Otsu 이진화 → 연결요소(숫자 글자) 추출
 *       → 세로줄 클러스터 → 16×24 정규화 → 내장 글꼴/7세그먼트 템플릿 매칭(구멍 수·가로세로비 보정)
 *       → 숫자 후보 + 신뢰도 → **확인·수정 시트** → 사용자가 승인해야만 기존 입력칸에 기입.
 *     · 오늘 주행거리 = 종료 ODO − 시작 ODO 자동 계산 + 가드(음수·1,000km 초과·직전 마감 미만).
 *  B) 맥시멈 장터 매너 레벨·활동 칭호·신뢰 배지:
 *     · 기본 36.5°C · Lv.1 / 거래 후 받은 매너 평가(별점)로 온도·레벨·색상 게이지 산출.
 *     · 장터 활동 기반 칭호(등록·거래완료·후기) + 활동 점수.
 *     · 판매글 카드 · 거래 채팅방 · 프로필(내/타인)에 신뢰 배지(매너 온도·레벨·칭호·거래/후기·동네인증) 주입.
 *     · 어뷰징 가드: 거래완료 상태에서만 평가 1회(거래 1건당 1회) · 동일 상대 하루 1회.
 *  · 기존 앱 코드 무수정(0줄 훅) — DOM 관찰(MutationObserver) + 캡처 클릭 가드 + localStorage 읽기/전용 키.
 *  · localStorage: rider_mkt_manner_v43110_v1(자체) · rider_hl_goods_v1 / rider_hl_trade_reviews_v1 /
 *    rider_trade_chats_v1 / rider_profile_v1 / rider_odo_v1 (읽기·기존 저장 경로 그대로 사용)
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const VERSION = "4.3.110";
  if (window.__odoMannerV43110 && window.__odoMannerV43110.__v === VERSION) return;

  /* ───────────────────────────── 공통 유틸 ───────────────────────────── */
  const LS_MANNER = "rider_mkt_manner_v43110_v1";
  const LS_GOODS = "rider_hl_goods_v1";
  const LS_REVIEWS = "rider_hl_trade_reviews_v1";
  const LS_CHATS = "rider_trade_chats_v1";
  const LS_PROFILE = "rider_profile_v1";

  function $(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function $$(sel, root) { try { return Array.from((root || document).querySelectorAll(sel)); } catch (e) { return []; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function fmtInt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function readJSON(key, fb) { try { const v = localStorage.getItem(key); if (v) return JSON.parse(v); } catch (e) {} return fb; }
  function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } }
  function toast(msg, type) { try { if (window.__rider && typeof window.__rider.toast === "function") window.__rider.toast(msg, type || ""); } catch (e) {} }
  function vibrate(pat) { try { if (navigator && navigator.vibrate) navigator.vibrate(pat); } catch (e) {} }
  function htmlToEl(html) { const t = document.createElement("template"); t.innerHTML = String(html).trim(); return t.content.firstElementChild; }
  function todayStr(d) { d = d || new Date(); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
  function kstDayKey(ms) { const d = new Date((Number(ms) || Date.now()) + 9 * 3600 * 1000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`; }

  /* ═════════════════════════════════════════════════════════════════════════
   *  PART B — 맥시멈 장터 매너 레벨 · 활동 칭호 · 신뢰 배지
   * ═════════════════════════════════════════════════════════════════════════ */
  const BASE_TEMP = 36.5;
  const STAR_DELTA = { 5: 0.5, 4: 0.2, 3: 0, 2: -0.5, 1: -1.0 };
  const LV_MIN = [40, 50, 60, 70, 80, 90];
  const LV_COLORS = { 1: "#8aa0b8", 2: "#3fbf8f", 3: "#2fb8c9", 4: "#4c8dff", 5: "#e0a83a", 6: "#f07f2e", 7: "#ef4b3f" };
  const LV_LABELS = { 1: "새싹", 2: "따뜻", 3: "신뢰", 4: "우수", 5: "골드", 6: "핫", 7: "전설" };
  const MKT_TITLES = [
    { id: "mk_newbie", name: "장터 새내기", desc: "장터 활동을 시작하면 자동으로 받는 기본 칭호", need: () => 0, cur: () => 0, ok: () => true },
    { id: "mk_first", name: "장터 첫걸음", desc: "장터에 첫 물건을 등록", need: () => 1, cur: (s) => s.listed },
    { id: "mk_regular", name: "동네 장터 단골", desc: "거래완료 3건", need: () => 3, cur: (s) => s.sold },
    { id: "mk_kind", name: "친절한 라이더", desc: "받은 매너 후기 5개 · 평균 4.5점 이상", need: () => 5, cur: (s) => s.reviews, extra: (s) => s.avg >= 4.5 },
    { id: "mk_popular", name: "인기 라이더", desc: "받은 매너 후기 10개", need: () => 10, cur: (s) => s.reviews },
    { id: "mk_trust", name: "믿음의 거래왕", desc: "거래완료 10건", need: () => 10, cur: (s) => s.sold },
    { id: "mk_master", name: "장터 마스터", desc: "거래완료 30건 · 매너 Lv.4 이상", need: () => 30, cur: (s) => s.sold, extra: (s) => s.level >= 4 },
    { id: "mk_legend", name: "전설의 장터왕", desc: "거래완료 50건 · 매너 Lv.5 이상", need: () => 50, cur: (s) => s.sold, extra: (s) => s.level >= 5 },
  ];

  function loadReviews() { const v = readJSON(LS_REVIEWS, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function loadGoods() { const v = readJSON(LS_GOODS, []); return Array.isArray(v) ? v : []; }
  function myName() { try { const p = readJSON(LS_PROFILE, null); return String((p && p.name) || "").trim() || "라이더"; } catch (e) { return "라이더"; } }

  function levelOfTemp(t) { let lv = 1; for (const m of LV_MIN) { if (t >= m) lv++; } return lv; }

  function mannerStats(name) {
    const nm = String(name || "").trim() || "라이더";
    const reviewsAll = loadReviews();
    const arr = Array.isArray(reviewsAll[nm]) ? reviewsAll[nm] : [];
    let delta = 0, starSum = 0;
    const tagCount = {};
    for (const r of arr) {
      const st = Math.max(1, Math.min(5, Math.round(+r.stars || 5)));
      delta += (STAR_DELTA[st] || 0);
      starSum += st;
      if (Array.isArray(r.tags)) for (const t of r.tags) { const k = String(t || "").slice(0, 12); if (k) tagCount[k] = (tagCount[k] || 0) + 1; }
    }
    const temp = Math.round(Math.max(-20, Math.min(99, BASE_TEMP + delta)) * 10) / 10;
    const level = levelOfTemp(temp);
    const n = arr.length;
    const avg = n ? Math.round((starSum / n) * 10) / 10 : 0;
    const goods = loadGoods().filter((g) => g && String(g.ownerName || "").trim() === nm);
    const listed = goods.length;
    const sold = goods.filter((g) => g.tradeStatus === "sold").length;
    const verified = goods.some((g) => String((g && g.district) || "").trim()) || (nm === myName());
    const topTags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, c]) => ({ tag: k, count: c }));
    const s = { name: nm, temp, level, color: LV_COLORS[level] || LV_COLORS[1], levelLabel: LV_LABELS[level] || "", pct: Math.max(4, Math.min(100, Math.round((temp / 99) * 100))), reviews: n, avg, listed, sold, verified, topTags };
    s.titles = MKT_TITLES.map((t) => {
      const cur = Math.max(0, Number(t.cur(s)) || 0);
      const need = Number(t.need(s)) || 0;
      const okExtra = t.extra ? !!t.extra(s) : true;
      const owned = okExtra && cur >= need;
      return { id: t.id, name: t.name, desc: t.desc, cur, need, owned, pct: need > 0 ? Math.min(100, Math.round((cur / need) * 100)) : 100 };
    });
    const owned = s.titles.filter((t) => t.owned);
    const rep = owned.length ? owned[owned.length - 1] : s.titles[0];
    s.activityTitle = rep ? rep.name : "장터 새내기";
    s.activityScore = sold * 10 + listed * 2 + n * 3;
    s.nextTitle = s.titles.find((t) => !t.owned) || null;
    s.recentReviews = arr.slice(0, 3).map((r) => ({ stars: Math.max(1, Math.min(5, Math.round(+r.stars || 5))), tags: Array.isArray(r.tags) ? r.tags.slice(0, 3) : [], at: +r.at || 0 }));
    return s;
  }

  function tempGaugeHTML(st) {
    const col = st.color;
    return `<span class="om-temp" data-om-lv="${st.level}" style="--om-col:${col};--om-pct:${st.pct}%">` +
      `<span class="om-temp-bar" aria-hidden="true"><i></i></span>` +
      `<b class="om-temp-val">${Number(st.temp).toFixed(1)}°C</b>` +
      `<em class="om-temp-lv">Lv.${st.level}</em>` +
      `</span>`;
  }

  /* 판매글 카드·채팅방용 컴팩트 신뢰 배지 */
  function trustBadgeHTML(st, opts) {
    opts = opts || {};
    const who = opts.who ? `<span class="om-who">${esc(opts.who)}</span>` : "";
    return `<div class="om-trust${opts.cls ? " " + opts.cls : ""}" role="note" aria-label="판매자 신뢰 배지 — 매너 ${Number(st.temp).toFixed(1)}도 Lv.${st.level} · ${esc(st.activityTitle)}" data-om-lv="${st.level}" data-om-name="${esc(st.name)}">` +
      who +
      tempGaugeHTML(st) +
      `<span class="om-chip om-title-chip">[${esc(st.activityTitle)}]</span>` +
      `<span class="om-chip">거래 <b>${fmtInt(st.sold)}</b></span>` +
      `<span class="om-chip">후기 <b>${fmtInt(st.reviews)}</b></span>` +
      `<span class="om-chip om-cert${st.verified ? " on" : ""}">동네인증 ${st.verified ? "✓" : "—"}</span>` +
      `</div>`;
  }

  /* 프로필용 상세 카드 */
  function profileCardHTML(st, isMe) {
    const col = st.color;
    const titleChips = st.titles.filter((t) => t.owned).map((t) =>
      `<span class="om-pt-chip${t.id === (st.titles.filter((x) => x.owned).slice(-1)[0] || {}).id ? " rep" : ""}">${t.id === (st.titles.filter((x) => x.owned).slice(-1)[0] || {}).id ? "♛ " : ""}${esc(t.name)}</span>`
    ).join("");
    const revHtml = st.recentReviews.length
      ? `<div class="om-prof-revs"><div class="om-prof-k">${isMe ? "최근 받은 매너 평가" : "최근 매너 평가"}</div>${st.recentReviews.map((r) =>
          `<div class="om-prof-rev"><span class="om-prof-stars" aria-label="${r.stars}점">${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</span>${r.tags.length ? `<span class="om-prof-revtags">${esc(r.tags.join(" · "))}</span>` : ""}</div>`).join("")}</div>`
      : "";
    const next = st.nextTitle
      ? `<div class="om-prof-next"><div class="om-prof-k">다음 활동 칭호 <b>[${esc(st.nextTitle.name)}]</b></div><div class="om-prof-next-d">${esc(st.nextTitle.desc)} <em>${fmtInt(st.nextTitle.cur)} / ${fmtInt(st.nextTitle.need)}</em></div><div class="om-prof-next-bar"><i style="width:${st.nextTitle.pct}%"></i></div></div>`
      : `<div class="om-prof-next"><div class="om-prof-k">최고 활동 칭호 달성 <b>[${esc(st.activityTitle)}]</b></div></div>`;
    return `<div class="om-prof-card" data-om-lv="${st.level}" aria-label="맥시멈 장터 신뢰도 — 매너 ${Number(st.temp).toFixed(1)}도 Lv.${st.level} · ${esc(st.activityTitle)}">` +
      `<div class="om-prof-head"><span class="om-prof-k">맥시멈 장터 신뢰도</span><span class="om-prof-lv" style="--om-col:${col}">매너 Lv.${st.level} · ${esc(st.levelLabel)}</span></div>` +
      `<div class="om-prof-main">` +
        `<div class="om-prof-tempbox"><b class="om-prof-temp">${Number(st.temp).toFixed(1)}<small>°C</small></b><span class="om-prof-tempg"><i style="width:${st.pct}%;background:${col}"></i></span></div>` +
        `<div class="om-prof-side"><span class="om-prof-ttl">[${esc(st.activityTitle)}]</span><small>장터 활동 점수 <b>${fmtInt(st.activityScore)}</b></small></div>` +
      `</div>` +
      `<div class="om-prof-stats">` +
        `<span>등록 <b>${fmtInt(st.listed)}</b></span><span>거래완료 <b>${fmtInt(st.sold)}</b></span><span>받은 후기 <b>${fmtInt(st.reviews)}</b></span><span>평균 ★ <b>${st.reviews ? st.avg.toFixed(1) : "—"}</b></span><span>동네인증 <b>${st.verified ? "✓" : "—"}</b></span>` +
      `</div>` +
      `<div class="om-prof-chips">${titleChips}</div>` +
      next + revHtml +
      `<div class="om-prof-note">기본 36.5°C · 거래완료 후 상대가 남긴 매너 평가(별점)로 온도가 오르고 내려요 · 거래 1건당 1회 · 같은 상대는 하루 1회</div>` +
      `</div>`;
  }

  /* ── 평가 어뷰징 가드 ── */
  function tradeChatsAll() { const v = readJSON(LS_CHATS, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function currentTradeChat() {
    try { const S = window.__rider && window.__rider.state; const id = S && S.tradeRoom; if (!id) return null; return tradeChatsAll()[id] || null; } catch (e) { return null; }
  }
  function mannerStore() {
    let s = readJSON(LS_MANNER, null);
    if (!s || typeof s !== "object") s = {};
    if (!s.evals || typeof s.evals !== "object") s.evals = {};
    if (!s.daily || typeof s.daily !== "object") s.daily = {};
    return s;
  }
  function reviewGuard(c) {
    if (!c || !(c.goodsId || c.id)) return { ok: false, code: "no_chat", msg: "거래 채팅방을 찾을 수 없어요." };
    const gid = String(c.goodsId || c.id);
    const store = mannerStore();
    if (c.reviewDone || store.evals[gid]) return { ok: false, code: "duplicate_trade", msg: "이 거래의 매너 평가는 이미 남겼어요 — 거래 1건당 1회만 가능해요." };
    const g = loadGoods().find((x) => String(x && x.id) === gid);
    const status = (g && g.tradeStatus) || c.tradeStatus || "selling";
    if (status !== "sold") return { ok: false, code: "not_sold", msg: "거래완료 상태에서만 매너 평가를 남길 수 있어요 — 판매글 상태가 [거래완료]가 된 뒤 다시 시도해 주세요." };
    const peer = String(c.ownerName || c.peerName || "").trim() || "라이더";
    const today = kstDayKey(Date.now());
    const dp = store.daily[peer];
    if (dp && dp.date === today && (+dp.count || 0) >= 1) return { ok: false, code: "same_peer_daily", msg: `같은 상대(${peer})에게는 매너 평가를 하루 1회만 남길 수 있어요 — 내일 다시 남겨 주세요.` };
    return { ok: true };
  }
  /* 기존 매너 후기 저장(reviewDone=true)을 자체 원장에 1회 기록 — 거래 1건당 1회·상대별 일일 제한 추적 */
  function reconcileReviews() {
    const chats = tradeChatsAll();
    const store = mannerStore();
    let changed = false;
    for (const id of Object.keys(chats)) {
      const c = chats[id];
      if (!c || !c.reviewDone) continue;
      const gid = String(c.goodsId || c.id || id);
      if (store.evals[gid]) continue;
      const peer = String(c.ownerName || c.peerName || "").trim() || "라이더";
      const at = +(c.reviewedAt || c.lastAt || Date.now());
      store.evals[gid] = { peer, stars: Math.max(1, Math.min(5, Math.round(+c.myReview || 5))), at, title: String(c.title || "").slice(0, 50) };
      const day = kstDayKey(at);
      const cur = store.daily[peer];
      store.daily[peer] = (cur && cur.date === day) ? { date: day, count: (+cur.count || 0) + 1 } : { date: day, count: 1 };
      changed = true;
    }
    if (changed) writeJSON(LS_MANNER, store);
    return changed;
  }

  /* 캡처 단계 클릭 가드 — [★ 매너 후기] 칩을 누르기 전에 거래 상태·중복·일일 제한 검사 */
  document.addEventListener("click", function (e) {
    try {
      const t = e.target && e.target.closest ? e.target.closest('[data-trade-quick="review"]') : null;
      if (!t) return;
      reconcileReviews();
      const c = currentTradeChat();
      const g = reviewGuard(c);
      if (!g.ok) {
        e.preventDefault();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        e.stopPropagation();
        toast(g.msg, "err");
        vibrate([50, 30, 50]);
      }
    } catch (err) {}
  }, true);

  /* ── DOM 주입: 판매글 카드 / 거래 채팅방 / 프로필 ── */
  function decorateCards() {
    const list = document.getElementById("hl-used-list");
    if (!list) return;
    const cards = $$(".hl-card[data-goods-id]", list);
    if (!cards.length) return;
    const goods = loadGoods();
    const byId = {};
    for (const g of goods) if (g && g.id != null) byId[String(g.id)] = g;
    for (const card of cards) {
      if ($(".om-trust", card)) continue;
      const g = byId[String(card.dataset.goodsId || "")];
      if (!g) continue;
      const nm = String(g.ownerName || "").trim() || "라이더";
      const st = mannerStats(nm);
      const certEl = $(".hl-seller-sum span.on, .hl-seller-sum span.off", card);
      if (certEl) st.verified = certEl.classList.contains("on");
      const anchor = $(".hl-seller-sum", card) || $(".hl-meta", card);
      if (!anchor) continue;
      const el = htmlToEl(trustBadgeHTML(st, { cls: "om-trust-card", who: "" }));
      if (el) anchor.insertAdjacentElement("beforebegin", el);
    }
  }

  function decorateTradeChat() {
    const list = document.getElementById("chat-list");
    if (!list) return;
    const head = $(".tc-head", list);
    if (!head) return;
    if ($("#om-trust-chat", list)) return;
    const c = currentTradeChat();
    if (!c) return;
    const nm = String(c.ownerName || c.peerName || "").trim() || "라이더";
    const st = mannerStats(nm);
    const el = htmlToEl(trustBadgeHTML(st, { cls: "om-trust-chat", who: c.mine ? "내 상품" : "판매자" }));
    if (!el) return;
    el.id = "om-trust-chat";
    const warn = $(".tc-warn", list) || $(".tc-card", list);
    if (warn) warn.insertAdjacentElement("afterend", el);
  }

  function decorateProfile() {
    const host = document.getElementById("econ-profile-host");
    if (!host) return;
    const panel = $("#cy-panel-home", host);
    if (!panel) return;
    if ($(".om-prof-card", panel)) return;
    const isMe = !!$("#cy-edit-profile", host);
    const nameEl = $("#cy-name", host);
    const nm = isMe ? myName() : String((nameEl && nameEl.textContent) || "").trim() || "라이더";
    const st = mannerStats(nm);
    const el = htmlToEl(profileCardHTML(st, isMe));
    if (!el) return;
    const anchor = $("#cy-today", panel) || $("#cy-career", panel);
    if (anchor) anchor.insertAdjacentElement("beforebegin", el); else panel.insertBefore(el, panel.firstChild);
  }

  function decorateAll() { try { decorateCards(); } catch (e) {} try { decorateTradeChat(); } catch (e) {} try { decorateProfile(); } catch (e) {} }

  /* ═════════════════════════════════════════════════════════════════════════
   *  PART A — 계기판(ODO) 사진 OCR (오프라인 내장 엔진)
   * ═════════════════════════════════════════════════════════════════════════ */
  const GW = 16, GH = 24; /* 정규화 글리프 그리드 */

  function makeCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  function imgToCanvas(img, maxDim) {
    const iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1;
    const sc = Math.min(1, maxDim / Math.max(iw, ih));
    const w = Math.max(1, Math.round(iw * sc)), h = Math.max(1, Math.round(ih * sc));
    const c = makeCanvas(w, h); const x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#000"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
    return c;
  }

  function grayFromCanvas(c) {
    const w = c.width, h = c.height;
    const x = c.getContext("2d", { willReadFrequently: true });
    const d = x.getImageData(0, 0, w, h).data;
    const g = new Float32Array(w * h);
    for (let i = 0, p = 0; i < w * h; i++, p += 4) g[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
    return { g, w, h };
  }

  function stretchContrast(g) {
    const hist = new Uint32Array(256); let n = 0;
    for (let i = 0; i < g.length; i += 2) { const v = g[i] < 0 ? 0 : (g[i] > 255 ? 255 : g[i] | 0); hist[v]++; n++; }
    if (!n) return g;
    const cut = n * 0.02; let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= cut) { lo = v; break; } }
    acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= cut) { hi = v; break; } }
    if (hi - lo < 24) { lo = 0; hi = 255; }
    const out = new Float32Array(g.length); const sc = 255 / (hi - lo);
    for (let i = 0; i < g.length; i++) { let v = (g[i] - lo) * sc; out[i] = v < 0 ? 0 : (v > 255 ? 255 : v); }
    return out;
  }

  function otsu(g) {
    const hist = new Uint32Array(256); let total = 0, sum = 0;
    for (let i = 0; i < g.length; i += 2) { const v = g[i] | 0; hist[v]++; total++; sum += v; }
    let sumB = 0, wB = 0, maxVar = -1, thr = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > maxVar) { maxVar = v; thr = t; }
    }
    return thr;
  }

  /* 부분 히스토그램 Otsu — 2단계 임계값(배경 vs 어두운 세그먼트 vs 밝은 세그먼트 분리)용 */
  function otsuFiltered(g, pred) {
    const hist = new Uint32Array(256); let total = 0, sum = 0;
    for (let i = 0; i < g.length; i += 2) { const v = g[i] | 0; if (!pred(v)) continue; hist[v]++; total++; sum += v; }
    if (total < 60) return null;
    let sumB = 0, wB = 0, maxVar = -1, thr = null;
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > maxVar) { maxVar = v; thr = t; }
    }
    return thr;
  }

  function pctValue(g, p) {
    const hist = new Uint32Array(256); let n = 0;
    for (let i = 0; i < g.length; i += 2) { const v = g[i] < 0 ? 0 : (g[i] > 255 ? 255 : g[i] | 0); hist[v]++; n++; }
    let acc = 0; const target = Math.max(1, Math.floor(n * p));
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) return v; }
    return 255;
  }

  function components(bin, w, h) {
    const labels = new Int32Array(w * h);
    const stack = new Int32Array(w * h);
    const comps = []; let id = 0;
    for (let i = 0; i < w * h; i++) {
      if (!bin[i] || labels[i]) continue;
      id++; let sp = 0; stack[sp++] = i; labels[i] = id;
      let area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
      while (sp > 0) {
        const p = stack[--sp]; const x = p % w, y = (p / w) | 0; area++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy; if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const xx = x + dx; if (xx < 0 || xx >= w) continue;
            const q = yy * w + xx;
            if (bin[q] && !labels[q]) { labels[q] = id; stack[sp++] = q; }
          }
        }
      }
      comps.push({ id, area, x0, y0, x1, y1, bw: x1 - x0 + 1, bh: y1 - y0 + 1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
    }
    return comps;
  }

  /* 구멍(닫힌 빈 공간) 수 — 0/6/8/9 vs 1/2/3/4/5/7 구분 보조 */
  function countHoles(bin, w, h, c) {
    const bw = c.bw, bh = c.bh; if (bw < 3 || bh < 3) return 0;
    const W = bw + 2, H = bh + 2;
    const inside = new Uint8Array(W * H);
    for (let y = 0; y < bh; y++) {
      const row = (c.y0 + y) * w + c.x0;
      for (let x = 0; x < bw; x++) inside[(y + 1) * W + (x + 1)] = bin[row + x] ? 1 : 0;
    }
    const seen = new Uint8Array(W * H); const st = [0]; seen[0] = 1;
    while (st.length) {
      const p = st.pop(); const x = p % W, y = (p / W) | 0;
      if (x + 1 < W) { const q = p + 1; if (!seen[q] && !inside[q]) { seen[q] = 1; st.push(q); } }
      if (x - 1 >= 0) { const q = p - 1; if (!seen[q] && !inside[q]) { seen[q] = 1; st.push(q); } }
      if (y + 1 < H) { const q = p + W; if (!seen[q] && !inside[q]) { seen[q] = 1; st.push(q); } }
      if (y - 1 >= 0) { const q = p - W; if (!seen[q] && !inside[q]) { seen[q] = 1; st.push(q); } }
    }
    let holes = 0; const seen2 = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (inside[i] || seen[i] || seen2[i]) continue;
      holes++; const s2 = [i]; seen2[i] = 1;
      while (s2.length) {
        const p = s2.pop(); const x = p % W, y = (p / W) | 0;
        if (x + 1 < W) { const q = p + 1; if (!seen[q] && !seen2[q] && !inside[q]) { seen2[q] = 1; s2.push(q); } }
        if (x - 1 >= 0) { const q = p - 1; if (!seen[q] && !seen2[q] && !inside[q]) { seen2[q] = 1; s2.push(q); } }
        if (y + 1 < H) { const q = p + W; if (!seen[q] && !seen2[q] && !inside[q]) { seen2[q] = 1; s2.push(q); } }
        if (y - 1 >= 0) { const q = p - W; if (!seen[q] && !seen2[q] && !inside[q]) { seen2[q] = 1; s2.push(q); } }
      }
    }
    return holes;
  }

  function countHolesGrid(arr, W, H, thr) {
    const inb = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) inb[i] = arr[i] > thr ? 1 : 0;
    const seen = new Uint8Array(W * H); const st = [0]; seen[0] = 1;
    while (st.length) {
      const p = st.pop(); const x = p % W, y = (p / W) | 0;
      const nb = [];
      if (x + 1 < W) nb.push(p + 1); if (x - 1 >= 0) nb.push(p - 1); if (y + 1 < H) nb.push(p + W); if (y - 1 >= 0) nb.push(p - W);
      for (const q of nb) if (!seen[q] && !inb[q]) { seen[q] = 1; st.push(q); }
    }
    let holes = 0; const seen2 = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (inb[i] || seen[i] || seen2[i]) continue;
      holes++; const s2 = [i]; seen2[i] = 1;
      while (s2.length) {
        const p = s2.pop(); const x = p % W, y = (p / W) | 0;
        const nb = [];
        if (x + 1 < W) nb.push(p + 1); if (x - 1 >= 0) nb.push(p - 1); if (y + 1 < H) nb.push(p + W); if (y - 1 >= 0) nb.push(p - W);
        for (const q of nb) if (!seen[q] && !seen2[q] && !inb[q]) { seen2[q] = 1; s2.push(q); }
      }
    }
    return holes;
  }

  function countHolesTpl(bmp, thr) {
    const W = GW + 2, H = GH + 2; const pad = new Float32Array(W * H);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) pad[(y + 1) * W + (x + 1)] = bmp[y * GW + x];
    return countHolesGrid(pad, W, H, thr == null ? 0.5 : thr);
  }

  function normalizeBitmap(gray, w, c) {
    const out = new Float32Array(GW * GH);
    const x0 = c.x0, y0 = c.y0, bw = c.bw, bh = c.bh;
    let mn = 255, mx = 0;
    for (let y = y0; y < y0 + bh; y++) { const row = y * w; for (let x = x0; x < x0 + bw; x++) { const v = gray[row + x]; if (v < mn) mn = v; if (v > mx) mx = v; } }
    const rng = Math.max(1, mx - mn);
    for (let gy = 0; gy < GH; gy++) {
      const sy0 = y0 + Math.floor((gy * bh) / GH); let sy1 = y0 + Math.floor(((gy + 1) * bh) / GH); if (sy1 <= sy0) sy1 = sy0 + 1; if (sy1 > y0 + bh) sy1 = y0 + bh;
      for (let gx = 0; gx < GW; gx++) {
        const sx0 = x0 + Math.floor((gx * bw) / GW); let sx1 = x0 + Math.floor(((gx + 1) * bw) / GW); if (sx1 <= sx0) sx1 = sx0 + 1; if (sx1 > x0 + bw) sx1 = x0 + bw;
        let acc = 0, n = 0;
        for (let y = sy0; y < sy1; y++) { const row = y * w; for (let x = sx0; x < sx1; x++) { acc += (gray[row + x] - mn) / rng; n++; } }
        out[gy * GW + gx] = n ? acc / n : 0;
      }
    }
    // 배경보다 살짝 밝은 '꺼진 세그먼트'(0.1~0.2)와 미세 노이즈는 0으로 정리
    for (let i = 0; i < out.length; i++) { const v = (out[i] - 0.2) / 0.62; out[i] = v < 0 ? 0 : (v > 1 ? 1 : v); }
    return out;
  }

  /* 7세그먼트 LCD 글리프 — 실제 LCD 사진에서 글자가 위/아래로 끊겨 보이는 형태(0..23행)와 같은 비율로 그린 뒤
     잉크 영역만 잘라 16×24 로 정규화(폰트 템플릿과 동일 규칙) */
  function sevenSegRaw(d) {
    const segs = {
      0: "abcdef".split(""), 1: "bc".split(""), 2: "abged".split(""), 3: "abgcd".split(""), 4: "fgbc".split(""),
      5: "afgcd".split(""), 6: "afgecd".split(""), 7: "abc".split(""), 8: "abcdefg".split(""), 9: "abcdfg".split(""),
    };
    const on = new Set(segs[d] || []);
    const b = new Float32Array(GW * GH);
    const paint = (x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (x >= 0 && x < GW && y >= 0 && y < GH) b[y * GW + x] = 1; } };
    if (on.has("a")) paint(3, 12, 0, 1);
    if (on.has("f")) paint(0, 2, 2, 11);
    if (on.has("b")) paint(13, 15, 2, 11);
    if (on.has("g")) paint(3, 12, 11, 12);
    if (on.has("e")) paint(0, 2, 14, 20);
    if (on.has("c")) paint(13, 15, 14, 20);
    if (on.has("d")) paint(3, 12, 21, 23);
    return b;
  }

  function cropAndNormalize(bm, W, H) {
    let x0 = W, y0 = H, x1 = 0, y1 = 0, found = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (bm[y * W + x] > 0.5) { found = true; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (!found) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const out = new Float32Array(GW * GH);
    for (let gy = 0; gy < GH; gy++) {
      const sy0 = y0 + Math.floor((gy * bh) / GH); let sy1 = y0 + Math.floor(((gy + 1) * bh) / GH); if (sy1 <= sy0) sy1 = sy0 + 1; if (sy1 > y1 + 1) sy1 = y1 + 1;
      for (let gx = 0; gx < GW; gx++) {
        const sx0 = x0 + Math.floor((gx * bw) / GW); let sx1 = x0 + Math.floor(((gx + 1) * bw) / GW); if (sx1 <= sx0) sx1 = sx0 + 1; if (sx1 > x1 + 1) sx1 = x1 + 1;
        let acc = 0, n = 0;
        for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) { acc += bm[y * W + x]; n++; }
        out[gy * GW + gx] = n ? acc / n : 0;
      }
    }
    return { bmp: out, aspect: bw / bh };
  }

  let _tpls = null;
  function buildTemplates() {
    if (_tpls) return _tpls;
    const list = [];
    const fonts = [
      "bold 180px Arial, Helvetica, 'Liberation Sans', sans-serif",
      "normal 180px Arial, Helvetica, 'Liberation Sans', sans-serif",
      "bold 180px 'DejaVu Sans', Arial, sans-serif",
      "normal 180px monospace",
      "bold 180px monospace",
      "bold 180px Georgia, 'Times New Roman', serif",
    ];
    const cw = 240, ch = 280;
    const cv = makeCanvas(cw, ch), cx = cv.getContext("2d", { willReadFrequently: true });
    for (const font of fonts) {
      for (let d = 0; d <= 9; d++) {
        cx.fillStyle = "#000"; cx.fillRect(0, 0, cw, ch);
        cx.fillStyle = "#fff"; cx.font = font; cx.textAlign = "center"; cx.textBaseline = "middle";
        try { cx.fillText(String(d), cw / 2, ch / 2); } catch (e) { continue; }
        const img = cx.getImageData(0, 0, cw, ch).data;
        let bx0 = cw, by0 = ch, bx1 = 0, by1 = 0, found = false;
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          if (img[(y * cw + x) * 4] > 110) { found = true; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
        }
        if (!found) continue;
        const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
        if (bw < 4 || bh < 8) continue;
        const bmp = new Float32Array(GW * GH);
        for (let gy = 0; gy < GH; gy++) {
          const sy0 = by0 + Math.floor((gy * bh) / GH); let sy1 = by0 + Math.floor(((gy + 1) * bh) / GH); if (sy1 <= sy0) sy1 = sy0 + 1; if (sy1 > by1 + 1) sy1 = by1 + 1;
          for (let gx = 0; gx < GW; gx++) {
            const sx0 = bx0 + Math.floor((gx * bw) / GW); let sx1 = bx0 + Math.floor(((gx + 1) * bw) / GW); if (sx1 <= sx0) sx1 = sx0 + 1; if (sx1 > bx1 + 1) sx1 = bx1 + 1;
            let acc = 0, n = 0;
            for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) { acc += img[(y * cw + x) * 4] / 255; n++; }
            bmp[gy * GW + gx] = n ? acc / n : 0;
          }
        }
        list.push({ d, bmp, aspect: bw / bh, holes: countHolesTpl(bmp, 0.5), seg: false });
      }
    }
    for (let d = 0; d <= 9; d++) {
      const raw = sevenSegRaw(d);
      const cn = cropAndNormalize(raw, GW, GH);
      if (!cn) continue;
      list.push({ d, bmp: cn.bmp, aspect: cn.aspect * 0.78, holes: countHolesTpl(cn.bmp, 0.5), seg: true }); /* 16×24 격자가 정사각이 아님(78×150 셀 비율 보정) */
    }
    _tpls = list;
    return list;
  }

  function classifyDigit(gray, w, comp, bin) {
    const bmp = normalizeBitmap(gray, w, comp);
    const tpls = buildTemplates();
    const holes = countHoles(bin, w, 0, comp);
    const aspect = comp.bw / comp.bh;
    const scores = {};
    for (const t of tpls) {
      let mad = 0;
      for (let i = 0; i < bmp.length; i++) mad += Math.abs(bmp[i] - t.bmp[i]);
      mad /= bmp.length;
      let s = 1 - mad;
      const ap = Math.abs(Math.log(Math.max(0.05, aspect) / Math.max(0.05, t.aspect)));
      s -= Math.min(0.10, ap * 0.12);
      if (t.holes !== holes) s -= 0.07;
      if (!(t.d in scores) || s > scores[t.d]) scores[t.d] = s;
    }
    const arr = Object.keys(scores).map((d) => ({ d: +d, s: scores[d] })).sort((a, b) => b.s - a.s);
    const best = arr[0] || { d: 0, s: 0 };
    const conf = Math.max(0, Math.min(1, (best.s - 0.42) / 0.42));
    return { d: best.d, s: Math.round(best.s * 1000) / 1000, conf: Math.round(conf * 100) / 100, alt: arr.slice(1, 3).map((x) => x.d), top: arr.slice(0, 3).map((x) => x.d + ":" + Math.round(x.s * 1000) / 1000) };
  }

  function stripLeadingZeros(num) {
    const s = String(num || ""); if (s.length <= 3) return s;
    const t = s.replace(/^0+(?=\d{3,})/, ""); return t || "0";
  }

  /* 7세그먼트 LCD처럼 글자가 위·아래 조각으로 끊겨 있는 경우 세로로 맞닿은 조각을 한 글자로 병합 */
  function mergeStacked(comps) {
    const mk = (c) => ({ id: c.id, area: c.area, x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, bw: c.bw, bh: c.bh, cx: c.cx, cy: c.cy, fill: c.area / Math.max(1, c.bw * c.bh) });
    let list = comps.filter((c) => c.area >= 10 && c.bh >= 6).map(mk);
    let changed = true, guard = 0;
    while (changed && guard++ < 200) {
      changed = false;
      outer: for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j];
          // 껍데기(사각 테두리 등 속 빈 큰 덩어리)는 절대 글자 조각과 합치지 않는다
          if (a.fill < 0.22 || b.fill < 0.22) continue;
          const small = a.bw <= b.bw ? a : b, big = a.bw <= b.bw ? b : a;
          const ov = Math.min(small.x1, big.x1) - Math.max(small.x0, big.x0) + 1;
          if (ov < small.bw * 0.8) continue; // 작은 조각이 큰 조각의 가로 범위 안에 들어와야 같은 글자
          const top = a.y0 < b.y0 ? a : b, bot = a.y0 < b.y0 ? b : a;
          const gap = bot.y0 - top.y1 - 1;
          if (gap > Math.max(3, Math.max(a.bh, b.bh) * 0.28)) continue;
          if (Math.min(a.bh, b.bh) / Math.max(a.bh, b.bh) < 0.4) continue;
          const m = { id: a.id, area: a.area + b.area, x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
          m.bw = m.x1 - m.x0 + 1; m.bh = m.y1 - m.y0 + 1; m.cx = (m.x0 + m.x1) / 2; m.cy = (m.y0 + m.y1) / 2; m.fill = m.area / Math.max(1, m.bw * m.bh);
          list.splice(j, 1); list[i] = m; changed = true;
          break outer;
        }
      }
    }
    return list;
  }

  function analyzeBinary(gray, bin, w, h) {
    const comps0 = mergeStacked(components(bin, w, h));
    const maxH = h * 0.82;
    const minH = Math.max(9, Math.round(h * 0.026));
    const comps = comps0.filter((c) => {
      if (c.area < 22) return false;
      if (c.bh < minH || c.bh > maxH) return false;
      if (c.bw > w * 0.5) return false;
      const ar = c.bw / c.bh; if (ar < 0.06 || ar > 1.25) return false;
      const fill = c.area / (c.bw * c.bh); if (fill < 0.10 || fill > 0.94) return false;
      if (c.area > w * h * 0.2) return false;
      return true;
    });
    if (comps.length < 2) return null;
    const sorted = comps.slice().sort((a, b) => b.bh - a.bh);
    const used = new Set();
    const clusters = [];
    for (const seed of sorted) {
      if (used.has(seed.id)) continue;
      const group = [seed]; const hs = seed.bh;
      for (const c of sorted) {
        if (c.id === seed.id || used.has(c.id)) continue;
        if (c.bh / hs < 0.62 || c.bh / hs > 1.6) continue;
        if (Math.abs(c.cy - seed.cy) > Math.max(seed.bh, c.bh) * 0.55) continue;
        let dup = false;
        for (const g2 of group) {
          const ox = Math.min(c.x1, g2.x1) - Math.max(c.x0, g2.x0);
          if (ox > Math.min(c.bw, g2.bw) * 0.6) { dup = true; break; }
        }
        if (dup) continue;
        group.push(c);
      }
      for (const c of group) used.add(c.id);
      if (group.length >= 2) { group.sort((a, b) => a.x0 - b.x0); clusters.push(group); }
    }
    if (!clusters.length) return null;
    const results = [];
    for (const grp of clusters) {
      const digits = grp.map((c) => classifyDigit(gray, w, c, bin));
      const raw = digits.map((x) => x.d).join("");
      const avgS = digits.reduce((a, x) => a + x.s, 0) / digits.length;
      const avgConf = digits.reduce((a, x) => a + x.conf, 0) / digits.length;
      // 큰 숫자 덩어리(글자 수) 우선, 같은 수면 글자 크기(높이) 우선
      const bh = grp.reduce((a, c) => a + c.bh, 0) / grp.length;
      results.push({ group: grp, digits, raw, number: stripLeadingZeros(raw), score: grp.length * 1.0 + avgS + bh / Math.max(1, h) * 2, avgConf, bh });
    }
    results.sort((a, b) => (b.score - a.score) || (b.bh - a.bh));
    const top = results[0];
    if (top.group.length < 2) return null;
    const cands = []; const push = (v) => { const s = String(v || ""); if (s && !cands.includes(s)) cands.push(s); };
    push(top.number); push(top.raw);
    for (let i = 1; i < results.length && cands.length < 6; i++) { push(results[i].number); push(results[i].raw); }
    return {
      ok: true, number: top.number, raw: top.raw, candidates: cands.slice(0, 5),
      digits: top.digits, confidence: Math.round(top.avgConf * 100) / 100,
      debug: { digits: top.group.length, clusters: results.length, inverted: false },
    };
  }

  /* Otsu가 '꺼진 세그먼트'(배경보다 살짝 밝은 회색)까지 전경으로 잡은 경우(3단 밝기 분포)를 보정 */
  function refineBrightThr(gray, t0) {
    let mx = 0;
    for (let i = 0; i < gray.length; i += 4) { const v = gray[i] | 0; if (v > mx) mx = v; }
    if (mx - t0 < 40) return t0;
    const mid = t0 + (mx - t0) * 0.5;
    let tot = 0, dim = 0;
    for (let i = 0; i < gray.length; i += 2) { const v = gray[i]; if (v > t0) { tot++; if (v < mid) dim++; } }
    if (!tot || dim / tot < 0.15) return t0;
    let thr = Math.round(mid);
    const t2 = otsuFiltered(gray, (v) => v > thr);
    if (t2 != null && t2 > thr) thr = Math.round((thr + t2) / 2);
    return Math.min(254, thr);
  }

  function recognizeCanvas(cv) {
    const gs = grayFromCanvas(cv);
    const gray = stretchContrast(gs.g);
    const w = gs.w, h = gs.h;
    const t0 = otsu(gray);
    const t0r = refineBrightThr(gray, t0);
    const cands = [{ thr: t0r, inv: 0 }, { thr: t0r, inv: 1 }];
    if (t0r !== t0) cands.push({ thr: t0, inv: 0 });
    const tHi = otsuFiltered(gray, (v) => v > t0); if (tHi != null) cands.push({ thr: tHi, inv: 0 });
    const tLo = otsuFiltered(gray, (v) => v <= t0); if (tLo != null) cands.push({ thr: tLo, inv: 1 });
    // LCD처럼 '꺼진 세그먼트'가 배경보다 밝아 Otsu가 어중간하게 잡히는 경우를 위한 상·하위 꼬리 분위수 임계값 후보
    for (const p of [0.978, 0.985, 0.992]) cands.push({ thr: pctValue(gray, p) - 1, inv: 0 });
    for (const p of [0.022, 0.015, 0.008]) cands.push({ thr: pctValue(gray, p), inv: 1 });
    let best = null, bestMetric = -1;
    for (const c of cands) {
      const thr = Math.max(0, Math.min(254, c.thr));
      const bin = new Uint8Array(w * h);
      if (!c.inv) { for (let i = 0; i < w * h; i++) bin[i] = gray[i] > thr ? 1 : 0; }
      else { for (let i = 0; i < w * h; i++) bin[i] = gray[i] <= thr ? 1 : 0; }
      const re = analyzeBinary(gray, bin, w, h);
      if (!re) continue;
      const metric = re.digits.length * 0.35 + re.confidence * 5 + (re.confidence >= 0.75 ? 0.6 : 0);
      if (metric > bestMetric) { re.debug.thr = thr; re.debug.inverted = !!c.inv; best = re; bestMetric = metric; }
      if (best && best.confidence >= 0.95 && best.digits.length >= 3) break;
    }
    if (!best) return { ok: false, number: "", raw: "", candidates: [], digits: [], confidence: 0, debug: { digits: 0, clusters: 0 } };
    return best;
  }

  async function evalAt(dataURL, thr, inv) {
    const im = await loadImage(dataURL); const cv = imgToCanvas(im, 1100);
    const gs = grayFromCanvas(cv); const gray = stretchContrast(gs.g); const w = gs.w, h = gs.h;
    const bin = new Uint8Array(w * h);
    if (!inv) { for (let i = 0; i < w * h; i++) bin[i] = gray[i] > thr ? 1 : 0; }
    else { for (let i = 0; i < w * h; i++) bin[i] = gray[i] <= thr ? 1 : 0; }
    return analyzeBinary(gray, bin, w, h);
  }

  async function debugGlyphs(dataURL, thrIn) {
    const im = await loadImage(dataURL); const cv = imgToCanvas(im, 1100);
    const gs = grayFromCanvas(cv); const gray = stretchContrast(gs.g); const w = gs.w, h = gs.h;
    const thr = thrIn == null ? otsu(gray) : thrIn; const bin = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) bin[i] = gray[i] > thr ? 1 : 0;
    const all = mergeStacked(components(bin, w, h));
    return all.map((c) => ({ id: c.id, bbox: [c.x0, c.y0, c.bw, c.bh], area: c.area, fill: +(c.area / (c.bw * c.bh)).toFixed(2), holes: countHoles(bin, w, h, c), aspect: +(c.bw / c.bh).toFixed(2) })).sort((a, b) => a.bbox[0] - b.bbox[0]);
  }

  function loadImage(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error("img_load_failed"));
      im.src = src;
    });
  }
  async function recognizeDataURL(dataURL) {
    const im = await loadImage(dataURL);
    const cv = imgToCanvas(im, 1100);
    return recognizeCanvas(cv);
  }
  async function recognizeFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await loadImage(url);
      const cv = imgToCanvas(im, 1100);
      const prev = downscaleDataURL(cv, 420, 0.72);
      const res = recognizeCanvas(cv);
      return { result: res, preview: prev };
    } finally { try { URL.revokeObjectURL(url); } catch (e) {} }
  }
  function downscaleDataURL(cv, maxW, q) {
    try {
      const sc = Math.min(1, maxW / cv.width);
      const w = Math.max(1, Math.round(cv.width * sc)), h = Math.max(1, Math.round(cv.height * sc));
      const c2 = makeCanvas(w, h); const x = c2.getContext("2d");
      x.drawImage(cv, 0, 0, w, h);
      return c2.toDataURL("image/jpeg", q || 0.72);
    } catch (e) { return ""; }
  }

  /* ── ODO 날짜·이전 마감 계산 (app.js todayKeyBiz/bizCutoff 와 동일 규칙) ── */
  function bizKeyNow() {
    try {
      const v = window.__rider && window.__rider.v43109;
      if (v && typeof v.todayKeyBiz === "function") return v.todayKeyBiz();
      const S = window.__rider && window.__rider.state;
      const cut = (S && S.settings && S.settings.bizCutoff != null) ? +S.settings.bizCutoff : 6;
      const d = new Date(); d.setHours(d.getHours() - (isFinite(cut) ? cut : 6));
      return todayStr(d);
    } catch (e) { return todayStr(); }
  }
  function odoDays() { try { const S = window.__rider && window.__rider.state; return (S && S.odo && S.odo.days) || {}; } catch (e) { return {}; } }
  function prevEndOf(days, key) {
    const keys = Object.keys(days || {}).filter((k) => k < key).sort().reverse();
    for (const k of keys) { const d = days[k]; if (d && d.endKm != null && isFinite(+d.endKm)) return { km: +d.endKm, date: k }; }
    return null;
  }

  function guardOdo(kind, v) {
    if (!isFinite(v) || v < 0) return { ok: false, msg: "숫자로 입력해 주세요. 예) 24510" };
    const key = bizKeyNow(); const days = odoDays(); const day = days[key] || {};
    const prev = prevEndOf(days, key);
    if (kind === "end") {
      const start = day.startKm != null && isFinite(+day.startKm) ? +day.startKm : null;
      if (start != null) {
        const diff = v - start;
        if (diff < 0) return { ok: false, msg: `종료 계기판(${fmtInt(Math.round(v))}km)이 오늘 시작(${fmtInt(Math.round(start))}km)보다 작아요 — 인식 오류일 수 있어요. 숫자를 다시 확인해 주세요.` };
        if (diff > 1000) return { ok: false, msg: `하루 주행이 1,000km를 넘어요(${fmtInt(Math.round(diff))}km) — 오타·인식 오류인지 확인해 주세요.` };
      } else if (prev && v < prev.km - 0.5) {
        return { ok: false, msg: `직전 마감(${fmtInt(Math.round(prev.km))}km)보다 작아요 — 숫자를 다시 확인해 주세요.` };
      }
    } else {
      if (prev && v < prev.km - 0.5) return { ok: false, msg: `직전 마감(${fmtInt(Math.round(prev.km))}km)보다 작아요 — 숫자를 다시 확인해 주세요.` };
      if (day.endKm != null && v > +day.endKm) return { ok: false, msg: `오늘 마감(${fmtInt(Math.round(+day.endKm))}km)보다 커요 — 시작 계기판을 다시 확인해 주세요.` };
    }
    return { ok: true };
  }

  function calcLineHTML(kind, raw) {
    const v = parseFloat(String(raw == null ? "" : raw).replace(/,/g, ""));
    if (!isFinite(v)) return "";
    const key = bizKeyNow(); const days = odoDays(); const day = days[key] || {}; const prev = prevEndOf(days, key);
    if (kind === "end") {
      const start = day.startKm != null && isFinite(+day.startKm) ? +day.startKm : null;
      if (start == null) return `<span class="om-calc-k">오늘 주행거리</span><b class="om-calc-muted">시작 계기판(출발 km)을 먼저 입력하면 자동으로 계산돼요</b>`;
      const d = v - start;
      if (d < 0) return `<span class="om-calc-k">오늘 주행거리 = 종료 − 시작</span><b class="om-calc-bad">${fmtInt(Math.round(v))} − ${fmtInt(Math.round(start))} = ${fmtInt(Math.round(d))}km · 음수예요 — 확인 필요</b>`;
      if (d > 1000) return `<span class="om-calc-k">오늘 주행거리 = 종료 − 시작</span><b class="om-calc-bad">${fmtInt(Math.round(v))} − ${fmtInt(Math.round(start))} = ${fmtInt(Math.round(d))}km · 1,000km 초과 — 오인 의심</b>`;
      return `<span class="om-calc-k">오늘 주행거리 = 종료 − 시작</span><b class="om-calc-ok">${fmtInt(Math.round(v))} − ${fmtInt(Math.round(start))} = <em>${fmtInt(Math.round(d))}km</em></b>`;
    }
    const personal = prev ? Math.max(0, v - prev.km) : null;
    let out = `<span class="om-calc-k">출발 계기판</span><b class="om-calc-ok">${fmtInt(Math.round(v))}km${personal != null ? ` · 직전 마감 ${fmtInt(Math.round(prev.km))}km 대비 개인 주행 ${fmtInt(Math.round(personal))}km` : ""}</b>`;
    if (day.endKm != null) {
      const d = +day.endKm - v;
      if (d >= 0) out += `<span class="om-calc-k">오늘 주행거리 = 종료 − 시작</span><b class="om-calc-ok">${fmtInt(Math.round(+day.endKm))} − ${fmtInt(Math.round(v))} = <em>${fmtInt(Math.round(d))}km</em></b>`;
    }
    return out;
  }

  /* ── ODO 입력 시트에 촬영 버튼 블록 주입 ── */
  function odoCamHTML(kind) {
    const label = kind === "start" ? "출발 계기판 촬영" : "종료 계기판 촬영";
    return `<div class="om-odo-cam" data-om-odo-cam="${kind}">
      <button type="button" class="om-odo-shot" data-om-odo-shot="${kind}" id="om-odo-shot-${kind}" aria-label="${label} — 사진으로 계기판 숫자 자동 인식">
        <span class="om-odo-shot-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h3l1.4-2.2h7.2L17 8.5h3v10.5H4z"/><circle cx="12" cy="13.5" r="3.4"/></svg></span>
        <span class="om-odo-shot-tx"><b>${label}</b><small>계기판 사진 → 숫자 자동 인식 → 확인·수정 후 입력</small></span>
        <span class="om-odo-shot-go" aria-hidden="true">›</span>
      </button>
      <input type="file" class="om-odo-file" id="om-odo-file-${kind}" data-om-odo-file="${kind}" accept="image/*" capture="environment" tabindex="-1" aria-hidden="true">
      <div class="om-odo-note">빛 반사·빗물엔 잘못 읽을 수 있어요 — 인식된 숫자를 꼭 확인·수정해 주세요. 직접 입력도 그대로 돼요.</div>
    </div>`;
  }

  function ensureFormCalc(form, kind) {
    if (!form) return null;
    let calc = $(".om-odo-formcalc", form);
    if (!calc) { calc = document.createElement("div"); calc.className = "om-odo-formcalc"; calc.id = "om-odo-formcalc-" + kind; form.appendChild(calc); }
    return calc;
  }
  function refreshFormCalc(kind) {
    const form = document.getElementById(kind === "start" ? "odo-start-form" : "odo-end-form");
    if (!form) return;
    const inp = document.getElementById(kind === "start" ? "odo-start-input" : "odo-end-input");
    const raw = inp ? inp.value : "";
    const html = calcLineHTML(kind, raw);
    if (!html) { const ex = $(".om-odo-formcalc", form); if (ex) ex.remove(); return; }
    const calc = ensureFormCalc(form, kind);
    calc.innerHTML = html;
    calc.classList.remove("hidden");
  }

  let _odoDraft = { key: "", start: null, end: null };
  function odoDraft(kind) {
    const k = bizKeyNow();
    if (_odoDraft.key !== k) _odoDraft = { key: k, start: null, end: null };
    return _odoDraft;
  }

  function scanOdoForms() {
    const pairs = [["odo-start-form", "odo-start-err", "start"], ["odo-end-form", "odo-end-err", "end"]];
    for (const [formId, errId, kind] of pairs) {
      const form = document.getElementById(formId);
      if (!form) continue;
      if (!$(".om-odo-cam", form)) {
        const err = document.getElementById(errId);
        const el = htmlToEl(odoCamHTML(kind));
        if (el) {
          if (err && err.parentNode === form) err.insertAdjacentElement("afterend", el);
          else form.insertBefore(el, form.firstChild);
        }
      }
      // 시트가 다시 그려져도(다른 시트가 닫히며 재마운트) 직전에 사용자가 확인한 값·계산줄을 되살린다
      const inp = document.getElementById(kind === "start" ? "odo-start-input" : "odo-end-input");
      if (inp) {
        const d = odoDraft(kind);
        if (!inp.value && d[kind] != null) inp.value = String(d[kind]);
        if (inp.value) refreshFormCalc(kind);
        if (!inp.dataset.omCalcBound) {
          inp.dataset.omCalcBound = "1";
          inp.addEventListener("input", () => { try { refreshFormCalc(kind); } catch (e) {} });
        }
      }
    }
  }

  async function handleOdoFile(kind, file) {
    if (!file) return;
    toast("계기판 숫자를 읽는 중…");
    let res = null, preview = "";
    try { const r = await recognizeFile(file); res = r.result; preview = r.preview; } catch (e) { res = null; }
    openOdoConfirm(kind, res, preview);
  }

  function openOdoConfirm(kind, result, preview) {
    const R = window.__rider;
    if (!R || typeof R.openSheet !== "function") { toast("숫자 인식 창을 열 수 없어요", "err"); return; }
    const best = result && result.number ? String(result.number) : "";
    const conf = result ? +result.confidence || 0 : 0;
    const confCls = conf >= 0.75 ? "hi" : conf >= 0.45 ? "mid" : "lo";
    const confLabel = !result || !result.ok ? "인식 실패" : `신뢰도 ${Math.round(conf * 100)}%`;
    const digitsHtml = (result && result.ok && result.digits && result.digits.length)
      ? result.digits.map((d) => `<span class="om-odo-dg ${d.conf >= 0.75 ? "hi" : (d.conf >= 0.45 ? "mid" : "lo")}">${d.d}</span>`).join("")
      : `<span class="om-odo-fail">숫자를 찾지 못했어요 — 아래에 직접 입력해 주세요.</span>`;
    const cands = (result && result.candidates && result.candidates.length > 1)
      ? `<div class="om-odo-cands">${result.candidates.map((c) => `<button type="button" class="om-odo-cand${c === best ? " on" : ""}" data-om-cand="${esc(c)}">${esc(fmtInt(c))}</button>`).join("")}</div>` : "";
    const title = kind === "start" ? "출발 계기판 숫자 확인" : "종료 계기판 숫자 확인";
    R.openSheet({
      title, desc: "사진에서 읽은 숫자예요. 다르면 직접 고쳐 주세요.", sheetClass: "om-odo-sheet",
      body: `<div class="om-odo-confirm" id="om-odo-confirm" data-om-kind="${kind}">
        ${preview ? `<img class="om-odo-prev" src="${preview}" alt="촬영한 계기판 사진">` : ""}
        <div class="om-odo-read">
          <div class="om-odo-read-top"><small>자동 인식 결과</small><em class="om-odo-conf ${confCls}">${esc(confLabel)}</em></div>
          <div class="om-odo-digits" aria-label="인식된 숫자">${digitsHtml}</div>
          ${cands}
        </div>
        <label class="hl-lbl" for="om-odo-edit">계기판 숫자 (km) — 확인·수정</label>
        <input class="hl-input" id="om-odo-edit" type="number" inputmode="decimal" min="0" step="0.1" placeholder="예) 24510" value="${esc(best)}">
        <div class="om-odo-guard hidden" id="om-odo-guard" role="alert"></div>
        <div class="om-odo-calc" id="om-odo-calc"></div>
        <button class="btn btn-primary btn-block om-odo-apply" type="button" id="om-odo-apply">이 숫자로 입력하기</button>
        <p class="om-odo-foot">빛 반사·빗물·각도에 따라 잘못 읽을 수 있어요 — 반드시 눈으로 확인한 값으로 저장하세요.</p>
      </div>`,
      onMount(el, close) {
        const inp = el.querySelector("#om-odo-edit");
        const guardEl = el.querySelector("#om-odo-guard");
        const calcEl = el.querySelector("#om-odo-calc");
        const refresh = () => {
          try { calcEl.innerHTML = calcLineHTML(kind, inp.value); } catch (e) {}
          guardEl.classList.add("hidden"); guardEl.textContent = "";
        };
        el.querySelectorAll("[data-om-cand]").forEach((b) => b.addEventListener("click", () => {
          inp.value = b.dataset.omCand || ""; el.querySelectorAll("[data-om-cand]").forEach((x) => x.classList.toggle("on", x === b)); refresh();
        }));
        inp.addEventListener("input", refresh);
        refresh();
        el.querySelector("#om-odo-apply").addEventListener("click", () => {
          const v = parseFloat(String(inp.value == null ? "" : inp.value).replace(/,/g, "").trim());
          const g = guardOdo(kind, v);
          if (!g.ok) {
            guardEl.textContent = g.msg; guardEl.classList.remove("hidden");
            try { guardEl.scrollIntoView({ block: "nearest" }); } catch (e) {}
            toast(g.msg, "err"); vibrate([60, 40, 60]);
            return;
          }
          try { odoDraft(kind)[kind] = v; } catch (e) {}
          close();
          const target = document.getElementById(kind === "start" ? "odo-start-input" : "odo-end-input");
          if (target) { target.value = String(v); try { target.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) {} }
          try { refreshFormCalc("start"); refreshFormCalc("end"); } catch (e) {}
          toast(`${kind === "start" ? "출발" : "종료"} 계기판 ${fmtInt(Math.round(v))}km 입력 — 저장 버튼을 눌러 마무리하세요`, "ok");
        });
      },
    });
  }

  /* ── 전역 위임 리스너 (ODO 촬영 버튼·파일 선택) ── */
  document.addEventListener("click", function (e) {
    try {
      const b = e.target && e.target.closest ? e.target.closest("[data-om-odo-shot]") : null;
      if (!b) return;
      const kind = b.dataset.omOdoShot === "start" ? "start" : "end";
      const inp = document.getElementById("om-odo-file-" + kind);
      if (inp) { try { inp.value = ""; } catch (_) {} inp.click(); }
    } catch (err) {}
  }, false);

  document.addEventListener("change", function (e) {
    try {
      const inp = e.target && e.target.closest ? e.target.closest("input.om-odo-file") : null;
      if (!inp) return;
      const kind = inp.dataset.omOdoFile === "start" ? "start" : "end";
      const file = inp.files && inp.files[0];
      if (file) handleOdoFile(kind, file);
    } catch (err) {}
  }, false);

  /* ── 관찰자: 필요한 컨테이너만 ── */
  function observe(el, cb) {
    if (!el || typeof MutationObserver === "undefined") return null;
    try { const mo = new MutationObserver(() => { try { cb(); } catch (e) {} }); mo.observe(el, { childList: true, subtree: true }); return mo; } catch (e) { return null; }
  }
  let _scanQueued = false;
  function queueModalScan() {
    if (_scanQueued) return; _scanQueued = true;
    const run = () => { _scanQueued = false; try { scanOdoForms(); } catch (e) {} try { decorateProfile(); } catch (e) {} };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run); else setTimeout(run, 30);
  }
  let _cardQueued = false;
  function queueCardScan() {
    if (_cardQueued) return; _cardQueued = true;
    const run = () => { _cardQueued = false; try { decorateCards(); } catch (e) {} };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run); else setTimeout(run, 30);
  }
  let _chatQueued = false;
  function queueChatScan() {
    if (_chatQueued) return; _chatQueued = true;
    const run = () => { _chatQueued = false; try { decorateTradeChat(); } catch (e) {} };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run); else setTimeout(run, 30);
  }

  function init() {
    const modalRoot = document.getElementById("modal-root");
    const usedList = document.getElementById("hl-used-list");
    const chatList = document.getElementById("chat-list");
    observe(modalRoot, queueModalScan);
    observe(usedList, queueCardScan);
    observe(chatList, queueChatScan);
    queueModalScan(); queueCardScan(); queueChatScan();
    try { reconcileReviews(); } catch (e) {}
    setInterval(() => { try { if (reconcileReviews()) queueCardScan(); } catch (e) {} }, 3000);
    // 장터 탭·프로필이 열리면 즉시 한 번 더
    document.addEventListener("click", () => { setTimeout(queueModalScan, 60); setTimeout(queueCardScan, 60); setTimeout(queueChatScan, 60); }, true);
  }

  window.__odoMannerV43110 = {
    __v: VERSION, version: VERSION,
    ocr: { recognizeCanvas, recognizeDataURL, recognizeFile, debugGlyphs, evalAt, _tpl: (d) => buildTemplates().filter((t) => t.d === d).map((t) => ({ seg: t.seg, aspect: +t.aspect.toFixed(3), holes: t.holes, rows: Array.from({ length: GH }, (_, gy) => Array.from(t.bmp.slice(gy * GW, (gy + 1) * GW)).map((v) => v > 0.5 ? '#' : '.').join('')) })) },
    manner: { stats: mannerStats, guardReview: reviewGuard, reconcile: reconcileReviews, titles: MKT_TITLES, baseTemp: BASE_TEMP, levelMin: LV_MIN, levelOfTemp },
    scan: () => { try { scanOdoForms(); } catch (e) {} decorateAll(); },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
