/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 #51 — 단일 RPG 퀘스트 창 (일일 | 주간·시즌 | 업적·히든 ???)
 *
 *   index.html </body> 직전, 기존 모듈들 뒤에 1줄:
 *     <script type="module" src="js/quest_rpg_v43113.js"></script>
 *   짝 CSS: css/quest_rpg_v43113.css
 *
 *   · 기존 quest_loop_v43110.js / economy.js(칭호 북·배지) / hidden_viral_v43110.js(??? 비밀 칭호)
 *     의 데이터·함수·보상 지급(econAwardRpm · claimDaily · claimAllClear · addXp)을 그대로 재사용.
 *   · 지도 위 퀘스트 HUD(#ql-hud, 2~4칩) → 얇은 퀘스트 배지 1개(#qr-hud)로 대체.
 *   · 퀘스트 창 = 상단 탭 3개 + 슬림 1줄 카드 + 탭하면 조건·달성 팁 설명 팝업 + 황금빛 [보상 받기].
 *   · 시간 보상(라디오 30분 등)은 quest_loop 의 GPS 정지 차단(#35 movedRecently) 규칙을 그대로 따름.
 *   · 원본 파일 수정 0 — window.__QL110.openBoard 교체 + #qr-hud 생성만.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__QRPG113) return;
  window.__QRPG113 = true;

  var VERSION = "4.3.113";
  function isDelModeNow() { try { return !!(window.DualMode77 && window.DualMode77.mode && window.DualMode77.mode() === "delivery"); } catch (e) { return false; } }
  var LS_KEY = "rider_qrpg_v43113";
  var WEEK_TTL = 0;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function nfmt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function round1(n) { return Math.round((Number(n) || 0) * 10) / 10; }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function toast(m, t) { try { if (window.__rider && window.__rider.toast) window.__rider.toast(m, t || ""); } catch (e) {} }
  function sfx(k) { try { if (window.__rider && window.__rider.actions && window.__rider.actions.sfx) window.__rider.actions.sfx(k || "tick"); } catch (e) {} }
  function ql() { try { return window.__QL110 || null; } catch (e) { return null; } }
  function summary() { try { var q = ql(); return q && typeof q.summary === "function" ? q.summary() : null; } catch (e) { return null; } }
  function constants() { try { var q = ql(); return (q && q.constants) || {}; } catch (e) { return {}; } }
  function appState() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
  function getState() { try { return (window.__rider && typeof window.__rider.getState === "function") ? window.__rider.getState() : null; } catch (e) { return null; } }

  /* ── 로컬 저장(DualMode77 계정 스코프 호환) ──────────────────────────── */
  function lsGet() {
    try { if (window.DualMode77 && typeof window.DualMode77.lsGet === "function") { var r = window.DualMode77.lsGet(LS_KEY); if (r != null) return r; } } catch (e) {}
    try { return localStorage.getItem(LS_KEY); } catch (e) { return null; }
  }
  function lsSet(v) {
    var s = JSON.stringify(v);
    try { if (window.DualMode77 && typeof window.DualMode77.lsSet === "function") { window.DualMode77.lsSet(LS_KEY, s); return; } } catch (e) {}
    try { localStorage.setItem(LS_KEY, s); } catch (e) {}
  }

  /* ── 주간 저장소: {v, week:{wk, cam, claims}, snap:{day, cam}} ─────────── */
  var store = null;
  function loadStore() {
    if (store) return store;
    var o = null;
    try { var raw = lsGet(); o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    if (!o || typeof o !== "object" || o.v !== 1) o = { v: 1, week: { wk: "", cam: 0, claims: {} }, snap: { day: "", cam: 0 } };
    if (!o.week || typeof o.week !== "object") o.week = { wk: "", cam: 0, claims: {} };
    if (!o.week.claims || typeof o.week.claims !== "object") o.week.claims = {};
    if (!o.snap || typeof o.snap !== "object") o.snap = { day: "", cam: 0 };
    store = o;
    return store;
  }
  function saveStore() { try { lsSet(store); } catch (e) {} }

  /* ── 날짜/주간 계산 (영업일 키 YYYY-MM-DD · 월요일 시작) ─────────────── */
  function weekKeyOf(dayStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dayStr || ""));
    if (!m) return "";
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    var dow = d.getUTCDay();               /* 0=일 */
    var shift = dow === 0 ? -6 : 1 - dow;
    d.setUTCDate(d.getUTCDate() + shift);
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }
  function weekRangeLabel(wk) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(wk || ""));
    if (!m) return "";
    var a = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    var b = new Date(a.getTime() + 6 * 86400000);
    return (a.getUTCMonth() + 1) + "/" + a.getUTCDate() + " ~ " + (b.getUTCMonth() + 1) + "/" + b.getUTCDate();
  }
  function scoreFromCounts(c) {
    if (!c) return 100;
    var pen = (Number(c.harshStart) || 0) * 4 + (Number(c.harshAccel) || 0) * 3 + (Number(c.harshBrake) || 0) * 5 + (Number(c.phoneUse) || 0) * 8;
    return Math.max(0, Math.min(100, 100 - pen));
  }

  var WEEKLY = [
    { id: "w_km30", icon: "🛣️", title: "주간 30km 달리기", short: "주간 30km", need: 30, unit: "km", kind: "km", rpm: 60, xp: 30,
      cond: "이번 주(월~일)에 30km 이상 달리기 — 오늘 주행 거리도 바로 더해져요",
      tip: "운행 시작을 누르고 달리면 주행 거리가 이번 주 합계에 쌓여요. 매주 월요일 아침에 새 주로 리셋돼요." },
    { id: "w_safe5", icon: "🛡️", title: "주간 무사고 5일", short: "무사고 5일", need: 5, unit: "일", kind: "days", rpm: 80, xp: 40,
      cond: "이번 주에 안전점수 95점 이상으로 1km 이상 달린 날이 5일",
      tip: "급출발·급가속·급정거·주행 중 조작 없이 하루를 마치면 그날이 무사고 운행일로 쌓여요." },
    { id: "w_cam15", icon: "📸", title: "주간 단속 PERFECT 15곳", short: "PERFECT 15곳", need: 15, unit: "곳", kind: "cam", rpm: 50, xp: 25,
      cond: "이번 주에 단속카메라를 규정 속도로 15곳 PERFECT 통과",
      tip: "과속 없이 지나가면 1곳씩 쌓여요. 과속하면 연속 기록은 0이 되지만 주간 합계는 줄지 않아요." }
  ];
  var WEEKLY_MAP = {};
  WEEKLY.forEach(function (w) { WEEKLY_MAP[w.id] = w; });

  /* ── 일일 퀘스트 조건·달성 팁 (기존 quest_loop DAILY 3줄과 1:1) ────────── */
  var DAILY_META = {
    q_safe10: {
      cond: "오늘 안전점수 95점 이상을 유지하며 10km 주행",
      tip: "급가속·급정지·급출발·주행 중 조작 1번마다 점수가 깎여요. 신호 대기에서 천천히 출발하면 점수가 그대로 유지돼요."
    },
    q_cam5: {
      cond: "단속카메라 5곳을 규정 속도로 PERFECT 통과",
      tip: "카메라 300m 전부터 제한속도 아래로 줄이면 PERFECT로 집계돼요. 과속하면 연속 기록이 리셋돼요."
    },
    q_pin1: {
      cond: "저장 핀 · 현장 팁 · 장소 상세 중 1개 열어 보기",
      tip: "지도의 핀을 탭하거나 장소·팁 상세를 한 번 열면 완료돼요."
    }
  };

  /* ── ??? 비밀 칭호 (hidden_viral_v43110.js HV_SECRETS 와 같은 7종) ──────── */
  var HV_ORDER = ["s1", "s2", "s3", "s4", "s5", "s6", "s7"];
  var HV_NAMES = {
    s1: "365 · 1년 개근", s2: "777 · 럭키 세븐", s3: "1,004 · 도움 천사", s4: "8,282 · 빨리빨리",
    s5: "40,075km · 지구 한 바퀴", s6: "04:00 · 새벽 불침번", s7: "23:59 · 마지막 콜"
  };
  var HV_TEASERS = {
    s1: "폭우와 심야의 길을 끝까지 버틴 자", s2: "행운의 숫자가 세 번 겹치는 날, 잭팟이 터진다",
    s3: "수많은 손길과 제보가 모일 때 천사가 강림한다", s4: "이 땅의 라이딩을 상징하는 속도의 기록",
    s5: "전설의 기록이 새겨질 때 나타난다", s6: "모두가 잠든 어둠 속, 길을 지켜본 자", s7: "하루의 마지막 신호음이 울리는 순간"
  };

  /* ═══════════════════════ 주간 진행 동기화 ═══════════════════════ */
  function syncWeek(sm) {
    sm = sm || summary();
    if (!sm) return;
    var st = loadStore();
    var wk = weekKeyOf(sm.day);
    if (!wk) return;
    if (st.week.wk !== wk) {
      st.week = { wk: wk, cam: 0, claims: {} };
      st.snap = { day: "", cam: 0 };
    }
    var todayCam = (sm.cam && sm.cam.today) || 0;
    if (st.snap.day !== sm.day) {
      st.snap.day = sm.day; st.snap.cam = todayCam;
    } else {
      var d = todayCam - (Number(st.snap.cam) || 0);
      if (d > 0) st.week.cam = (Number(st.week.cam) || 0) + d;
      if (d !== 0) st.snap.cam = todayCam;
    }
    saveStore();
  }
  function weekStats(sm) {
    sm = sm || summary();
    var st = loadStore();
    var gs = getState();
    var S = appState();
    var wk = weekKeyOf(sm ? sm.day : "");
    var archKm = 0, archDays = 0;
    try {
      var days = (gs && gs.days) || {};
      Object.keys(days).forEach(function (k) {
        if (weekKeyOf(k) !== wk) return;
        var v = days[k]; if (!v) return;
        var km = Number(v.distanceKm) || 0;
        archKm += km;
        if (km >= 1 && scoreFromCounts(v.counts) >= 95) archDays += 1;
      });
    } catch (e) {}
    var todayKm = 0, todayScore = 100;
    try { todayKm = Number(S && S.today && S.today.distanceKm) || 0; todayScore = Number(sm ? sm.score : 100); } catch (e) {}
    var todayInArch = false;
    try { todayInArch = !!(gs && gs.days && sm && gs.days[sm.day]); } catch (e) {}
    var km = archKm + (todayInArch ? 0 : todayKm);
    var daysCount = archDays + (!todayInArch && todayKm >= 1 && todayScore >= 95 ? 1 : 0);
    return {
      wk: wk, label: weekRangeLabel(wk),
      km: round1(km), days: daysCount, cam: Number(st.week.cam) || 0,
      claims: st.week.claims || {}
    };
  }
  function addXpDirect(base) {
    try {
      var q = ql(); if (!q) return 0;
      var s = q.state(); if (!s || !s.today) return 0;
      var cap = (constants().XP_DAILY_CAP) || 300;
      var remain = Math.max(0, cap - (Number(s.today.xpEarned) || 0));
      var amt = Math.max(0, Math.min(Math.round(Number(base) || 0), remain));
      if (amt <= 0) return 0;
      s.xp = (Number(s.xp) || 0) + amt;
      s.today.xpEarned = (Number(s.today.xpEarned) || 0) + amt;
      q.__test.setState(s);
      return amt;
    } catch (e) { return 0; }
  }
  function awardRpm(amt, reason, ref) {
    var granted = 0;
    try {
      if (window.ECON && window.ECON.actions && typeof window.ECON.actions.econAwardRpm === "function") {
        granted = Number(window.ECON.actions.econAwardRpm(Math.round(Number(amt) || 0), reason || "주간 퀘스트 보상", ref)) || 0;
      }
    } catch (e) { granted = 0; }
    return granted;
  }
  function claimWeekly(id) {
    var def = WEEKLY_MAP[id];
    if (!def) return false;
    var sm = summary(); syncWeek(sm);
    var w = weekStats(sm);
    if (w.claims[id]) return false;
    var val = def.kind === "km" ? w.km : def.kind === "days" ? w.days : w.cam;
    if (val < def.need) return false;
    var st = loadStore();
    st.week.claims[id] = Date.now(); saveStore();
    var xg = addXpDirect(def.xp);
    var gr = awardRpm(def.rpm, "주간 퀘스트 · " + def.title, "qrpg:" + w.wk + ":" + id);
    if (gr > 0) toast("✅ 주간 퀘스트 보상 수령 — +" + gr + " RPM" + (xg ? " · +" + xg + " XP" : ""), "ok");
    else toast("✅ 주간 퀘스트 완료 — +" + def.rpm + " RPM" + (xg ? " · +" + xg + " XP" : ""), "ok");
    sfx("double");
    return true;
  }

  /* ═══════════════════════ 뷰 모델 ═══════════════════════ */
  var honorCache = null, honorAt = 0;
  function titleBook() {
    var t = Date.now();
    if (honorCache && t - honorAt < 12000) return honorCache;
    try {
      if (window.ECON && typeof window.ECON.titleBookVM === "function") honorCache = window.ECON.titleBookVM({ isMe: true });
    } catch (e) { honorCache = null; }
    honorAt = t;
    return honorCache;
  }

  function dailyRem(q) {
    if (q.done) return q.claimed ? "받음" : "받을 보상";
    var left = Math.max(0, q.need - q.val);
    if (q.id === "q_safe10") return round1(left) + "km 남음";
    return round1(left) + q.unit + " 남음";
  }
  function dailyProg(q) {
    if (q.id === "q_safe10") return round1(q.val) + " / " + q.need + " km";
    return round1(q.val) + " / " + q.need + " " + q.unit;
  }

  function buildDailyTab(sm) {
    var dv = sm.quests || { list: [] };
    var C = constants();
    var R = (C.REWARD && C.REWARD.allclear) || { rpm: 55, xp: 12 };
    var list = [];
    (dv.list || []).forEach(function (q) {
      var meta = DAILY_META[q.id] || {};
      list.push({
        id: q.id, kind: "daily", group: 0, icon: q.icon, title: q.title, kicker: "일일 퀘스트 · " + (q.claimed ? "수령 완료" : q.done ? "달성" : "진행 중"),
        cond: meta.cond || q.sub, tip: meta.tip || "",
        rewardText: "+" + q.rpm + " RPM · +" + q.xp + " XP", rpm: q.rpm, xp: q.xp,
        progText: dailyProg(q), rem: dailyRem(q), pct: q.pct, val: q.val, need: q.need,
        done: !!q.done, claimed: !!q.claimed, claimable: !!(q.done && !q.claimed)
      });
    });
    list.push({
      id: "allclear", kind: "allclear", group: 1, icon: "🎁", title: "3줄 올클 보너스", kicker: "일일 보너스 · " + dv.doneCount + "/3",
      cond: "오늘의 3줄 일일 퀘스트를 모두 달성", tip: "세 줄을 다 채우면 열려요 · 무사고 콤보 배수가 붙어요 · 받기 전에 자정(영업일 06:00)이 지나면 새 퀘스트로 바뀌어요.",
      rewardText: "+" + R.rpm + " RPM · +" + R.xp + " XP", rpm: R.rpm, xp: R.xp,
      progText: dv.doneCount + " / 3 줄", rem: dv.allDone ? (dv.allClaimed ? "받음" : "받을 보상") : (3 - dv.doneCount) + "줄 남음",
      pct: Math.round(dv.doneCount / 3 * 100), val: dv.doneCount, need: 3,
      done: !!dv.allDone, claimed: !!dv.allClaimed, claimable: !!(dv.allDone && !dv.allClaimed)
    });
    var cv = sm.challenge;
    if (cv) {
      var doneC = !!cv.doneFlag || !!cv.done;
      list.push({
        id: "chosen", kind: "chosen", group: 1, icon: cv.def.icon, title: cv.def.title, kicker: "오늘의 도전 · " + (doneC ? "완료" : "진행 중"),
        cond: cv.def.sub, tip: "[운행 시작] 때 고른 도전이에요 · 완료하면 보너스 RPM·XP가 자동 지급돼요 · 도전은 [도전 바꾸기]로 언제든 바꿀 수 있어요.",
        rewardText: "+" + cv.rpm + " RPM · +" + cv.xp + " XP", rpm: cv.rpm, xp: cv.xp,
        progText: cv.valText, rem: doneC ? "자동 지급 완료" : (cv.valText + " · 자동 지급"),
        pct: cv.pct, val: cv.val, need: cv.need,
        done: doneC, claimed: doneC, claimable: false, special: doneC ? "" : "pick", pickLabel: "도전 바꾸기"
      });
    } else {
      list.push({
        id: "chosen", kind: "chosen", group: 1, icon: "🛵", title: "오늘의 도전 고르기", kicker: "오늘의 도전 · 미선택",
        cond: "운행 시작 전에 오늘 도전할 안전 미션 1개를 고르기", tip: "고른 도전은 운행 중 지도에 작게 표시돼요 · 완료하면 보너스 RPM·XP를 받아요.",
        rewardText: "+45 RPM · +18 XP", rpm: 45, xp: 18,
        progText: "0 / 1 도전", rem: "", pct: 0, val: 0, need: 1,
        done: false, claimed: false, claimable: false, special: "pick", pickLabel: "도전 고르기"
      });
    }
    var rd = sm.radio || {};
    var rx = (C.XP && C.XP.radio30) || 15;
    var rsec = Number(rd.sec) || 0;
    var rpct = Math.min(100, Math.round(rsec / 1800 * 100));
    var rdone = !!rd.done;
    list.push({
      id: "q_radio30", kind: "radio", group: 2, icon: "📻", title: "피크·심야 라디오 30분 동행", kicker: "시간 퀘스트 · " + (rdone ? "완료" : Math.floor(rsec / 60) + "/30분"),
      cond: "점심·저녁 피크(11:30~13:30 · 17:30~20:00) 또는 심야(22:00~06:00)에 라디오를 들으며 실제로 이동 30분",
      tip: "GPS 이동이 2분 넘게 멈추면 시간이 쌓이지 않아요 · 상단 [음악] 버튼을 눌러 라디오를 켜고 달려요.",
      rewardText: "+" + rx + " XP", rpm: 0, xp: rx,
      progText: Math.floor(rsec / 60) + " / 30 분", rem: rdone ? "오늘 완료" : (30 - Math.floor(rsec / 60)) + "분 남음",
      pct: rpct, val: Math.floor(rsec / 60), need: 30,
      done: rdone, claimed: rdone, claimable: false
    });
    return { groups: [{ t: "오늘의 3줄 일일 퀘스트", r: dv.doneCount + "/3 완료" }, { t: "보너스 · 오늘의 도전", r: dv.allClear ? "" : "" }, { t: "오늘의 시간 퀘스트", r: "이동 중에만 시간이 쌓여요" }], items: list };
  }

  function buildWeeklyTab(sm) {
    var w = weekStats(sm);
    var items = [];
    WEEKLY.forEach(function (def) {
      var val = def.kind === "km" ? w.km : def.kind === "days" ? w.days : w.cam;
      var done = val >= def.need;
      var claimed = !!w.claims[def.id];
      var pct = Math.min(100, Math.round(val / def.need * 100));
      var left = Math.max(0, round1(def.need - val));
      items.push({
        id: def.id, kind: "weekly", group: 0, icon: def.icon, title: def.title,
        kicker: "주간 퀘스트 · " + (w.label || "이번 주") + " · " + (claimed ? "수령 완료" : done ? "달성" : "진행 중"),
        cond: def.cond, tip: def.tip, rewardText: "+" + def.rpm + " RPM · +" + def.xp + " XP", rpm: def.rpm, xp: def.xp,
        progText: round1(val) + " / " + def.need + " " + def.unit,
        rem: done ? (claimed ? "받음" : "받을 보상") : left + def.unit + " 남음",
        pct: pct, val: Math.round(val * 10) / 10, need: def.need,
        done: done, claimed: claimed, claimable: !!(done && !claimed)
      });
    });
    var season = [];
    try {
      var list = (window.ECON && typeof window.ECON.seasonItems === "function") ? (window.ECON.seasonItems() || []) : [];
      list = list.filter(function (x) { return x && !x.ended; }).slice(0, 6);
      list.forEach(function (it) {
        var days = Math.max(0, Math.ceil((Number(it.remainingMs) || 0) / 86400000));
        var label = (it.season && it.season.label) || it.label || "기간 한정";
        season.push({
          id: "season:" + it.id, kind: "season", group: 1, icon: it.type === "title" ? "✦" : (it.type === "set" ? "◆" : "✧"),
          itemId: it.id, itemKind: it.type || "", itemRarity: it.rarity || "", seasonLabel: label,
          title: it.name || "시즌 아이템", kicker: "시즌 한정 · " + label,
          cond: label + " — 기간이 끝나면 상점에서 내려가요",
          tip: "남은 기간이 지나면 다시 구할 수 없어요 — 아래 [시즌 아이템 보러 가기]에서 지금 바로 확인할 수 있어요.",
          rewardText: "시즌 한정", noBar: true, subText: "기간 한정 · 기간이 끝나면 상점에서 내려가요",
          pct: 0, val: days, need: 60,
          progText: "마감까지 " + days + "일", rem: "D-" + days + " 남음", stateText: "시즌 한정 — 기간이 끝나면 내려가요",
          done: false, claimed: false, claimable: false, season: true
        });
      });
    } catch (e) {}
    return {
      groups: [
        { t: "주간 퀘스트 · " + (w.label || "이번 주"), r: "매주 월요일 리셋" },
        { t: "시즌 한정 드랍", r: season.length ? season.length + "종 진행 중" : "진행 중인 시즌 없음" }
      ],
      items: items.concat(season)
    };
  }

  function buildAchTab(sm) {
    var items = [];
    var unlocked = {};
    try { (window.HiddenViral ? window.HiddenViral.secretState() : []).forEach(function (x) { unlocked[x.id] = !!x.unlocked; }); } catch (e) {}
    HV_ORDER.forEach(function (id) {
      var un = !!unlocked[id];
      items.push({
        id: "hv:" + id, kind: "hidden", group: 0, icon: un ? "✦" : "🔒",
        title: un ? HV_NAMES[id] : "???", kicker: "비밀 칭호 · " + (un ? "해금 완료" : "잠김"),
        teaser: HV_TEASERS[id], locked: !un, done: un, claimed: un, claimable: false,
        rewardText: un ? "해금 완료" : "", progText: un ? "해금" : "???", rem: un ? "해금 완료" : "???",
        pct: un ? 100 : 0
      });
    });
    var tb = titleBook();
    var honor = [];
    if (tb && Array.isArray(tb.items)) {
      var hp = tb.items.filter(function (x) { return x && x.hasProg && !x.owned; });
      hp.sort(function (a, b) { return (Number(b.pct) || 0) - (Number(a.pct) || 0) || (Number(a.sortKey) || 0) - (Number(b.sortKey) || 0); });
      hp.slice(0, 8).forEach(function (x) {
        honor.push({
          id: "hn:" + x.id, kind: "honor", group: 1, icon: "🏅", title: x.name, kicker: "명예 칭호 · " + (x.rar || x.rarity || ""),
          cond: x.cond || ("업적 달성 — " + (x.prog || "")), tip: "조건을 채우면 자동으로 해금돼요 · 칭호 북에서 대표 칭호로 장착할 수 있어요.",
          rewardText: "칭호", progText: x.prog || "", rem: x.prog || "", pct: Number(x.pct) || 0,
          val: Number(x.raw) || 0, need: Number(x.need) || 0, unit: x.unit || "",
          done: false, claimed: false, claimable: false
        });
      });
    }
    var badges = [];
    if (tb && Array.isArray(tb.badges)) {
      var bd = tb.badges.filter(function (b) { return b && !b.unlocked; });
      bd.sort(function (a, b) { return (Number(b.pct) || 0) - (Number(a.pct) || 0); });
      if (!isDelModeNow()) bd = bd.filter(function (b) { return !/배달|전업|단가|콜맵|배차|취소율|픽업|정산/.test(String(b.name || "") + " " + String(b.catLabel || "")); });
      bd.slice(0, 8).forEach(function (b) {
        badges.push({
          id: "bd:" + b.code, kind: "badge", group: 2, icon: "🎖️", title: b.name, kicker: "배지 · " + (b.catLabel || ""),
          cond: (b.catLabel || "기록") + " " + nfmt(b.need) + (b.unit || "") + " 달성",
          tip: "배지가 열리면 보상 RPM이 함께 지급돼요 · 칭호 북 · 배지 도감에서 전체 목록을 봐요.",
          rewardText: b.rpm ? "+" + b.rpm + " RPM" : "배지", progText: nfmt(b.progress) + " / " + nfmt(b.need) + " " + (b.unit || ""),
          rem: nfmt(Math.max(0, (Number(b.need) || 0) - (Number(b.progress) || 0))) + (b.unit || "") + " 남음",
          pct: Number(b.pct) || 0, val: Number(b.progress) || 0, need: Number(b.need) || 0, unit: b.unit || "",
          done: false, claimed: false, claimable: false
        });
      });
    }
    var ownedBadges = tb ? (tb.badgeOwnedCount || 0) : 0, totalBadges = tb ? (tb.badgeTotal || 0) : 0;
    return {
      groups: [
        { t: "??? 히든 칭호", r: "달성 전 이름·조건 비공개" },
        { t: "명예 업적 칭호", r: tb ? ("보유 " + (tb.ownedCount || 0) + " / " + (tb.totalCount || 0)) : "" },
        { t: "배지", r: totalBadges ? ("보유 " + ownedBadges + " / " + totalBadges) : "" }
      ],
      items: items.concat(honor, badges)
    };
  }

  /* ═══════════════════════ 시트 렌더 ═══════════════════════ */
  var ui = { tab: "daily" };
  var curTab = null;       /* {groups, items} */
  var curMap = {};
  var detailId = "";
  var sheetOpen = false;
  var lastSig = "";

  function rowHTML(it) {
    var cls = "qrpg-row" + (it.done ? " done" : "") + (it.claimed ? " claimed" : "") + (it.locked ? " locked" : "") + (it.season ? " season" : "");
    var h = '<div class="' + cls + '" data-qrpg-item="' + esc(it.id) + '">' +
      '<button class="qrpg-main" type="button" data-qrpg-open="' + esc(it.id) + '" aria-label="' + esc(it.title) + ' — 조건과 달성 팁 보기">' +
        '<span class="qrpg-ic" aria-hidden="true">' + it.icon + '</span>' +
        '<span class="qrpg-body">' +
          '<span class="qrpg-t"><b>' + esc(it.title) + '</b><em class="qrpg-rw">' + esc(it.rewardText || "") + '</em></span>' +
          '<span class="qrpg-sub">' +
            (it.locked
              ? '<span class="qrpg-teaser">' + esc(it.teaser || "") + '</span>'
              : (it.noBar
                  ? ('<span class="qrpg-subtxt">' + esc(it.subText || "") + '</span><span class="qrpg-rem">' + esc(it.rem || "") + '</span>')
                  : ('<i class="qrpg-bar" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, Math.round(it.pct || 0))) + '%"></i></i>' +
                     '<span class="qrpg-rem">' + esc(it.rem || "") + '</span>')))
          + '</span>' +
        '</span>' +
      '</button>';
    if (it.claimable) {
      h += '<button class="qrpg-claim" type="button" data-qrpg-claim="' + esc(it.id) + '" aria-label="' + esc(it.title) + ' 보상 받기">보상 받기</button>';
    } else if (it.special === "pick") {
      h += '<span class="qrpg-claimed on">' + esc(it.pickLabel || "고르기") + ' ›</span>';
    } else if (it.kind === "hidden") {
      h += '<span class="qrpg-claimed' + (it.done ? " on" : "") + '">' + (it.done ? "해금" : "???") + '</span>';
    } else if (it.claimed) {
      h += '<span class="qrpg-claimed on">받음</span>';
    }
    h += '</div>';
    return h;
  }

  function listHTML() {
    if (!curTab) return "";
    var groups = curTab.groups || [];
    var items = curTab.items || [];
    var h = "";
    var gi = 0;
    var CTRL_ITEM_KINDS = { hidden: 1, honor: 1, badge: 1 };
    var CTRL_BY_GROUP_INDEX = true;
    for (var g = 0; g < groups.length; g++) {
      var rows = items.filter(function (x) { return x.group === g; });
      if (g === 2 && ui.tab === "daily" && !rows.length) continue;
      h += '<div class="qrpg-sec"><b>' + esc(groups[g].t) + '</b><span>' + esc(groups[g].r || "") + '</span></div>';
      if (!rows.length) {
        h += '<div class="qrpg-empty">아직 보여줄 항목이 없어요 — 달성하면 이곳에 나타나요.</div>';
      } else {
        rows.forEach(function (it) { h += rowHTML(it); });
      }
    }
    return h;
  }

  function tabsHTML() {
    var t = ui.tab;
    return '<div class="qrpg-tabs" role="tablist" aria-label="퀘스트 분류 — 일일 · 주간·시즌 · 업적·히든">' +
      '<button class="qrpg-tab' + (t === "daily" ? " on" : "") + '" type="button" role="tab" aria-selected="' + (t === "daily" ? "true" : "false") + '" data-qrpg-tab="daily">일일</button>' +
      '<button class="qrpg-tab' + (t === "weekly" ? " on" : "") + '" type="button" role="tab" aria-selected="' + (t === "weekly" ? "true" : "false") + '" data-qrpg-tab="weekly">주간·시즌</button>' +
      '<button class="qrpg-tab' + (t === "ach" ? " on" : "") + '" type="button" role="tab" aria-selected="' + (t === "ach" ? "true" : "false") + '" data-qrpg-tab="ach">업적·히든 <span class="qrpg-tab-q">???</span></button>' +
      '</div>';
  }
  function sumHTML(sm) {
    if (!sm) return "";
    return '<div class="qrpg-sum" id="qrpg-sum">' +
      '<span>오늘 RPM <b>' + nfmt(sm.rpmToday) + '</b>/' + sm.rpmCap + '</span>' +
      '<span>XP <b>+' + nfmt(sm.xpToday) + '</b>/' + sm.xpCap + '</span>' +
      '<span>무사고 콤보 <b>' + esc(sm.combo ? sm.combo.label : "×1.0") + '</b></span>' +
      '</div>';
  }

  function buildTab(tab, sm) {
    sm = sm || summary();
    if (!sm) return { groups: [], items: [] };
    if (tab === "weekly") return buildWeeklyTab(sm);
    if (tab === "ach") return buildAchTab(sm);
    return buildDailyTab(sm);
  }

  function sigOf(sm) {
    if (!sm) return "";
    var parts = [ui.tab, sm.day, sm.rpmToday, sm.xpToday, sm.quests ? sm.quests.doneCount + ":" + sm.quests.claimable + ":" + (sm.quests.allClaimed ? 1 : 0) : "", sm.cam ? sm.cam.today : "", sm.radio ? sm.radio.sec : "", detailId];
    if (curTab && curTab.items) {
      for (var i = 0; i < curTab.items.length; i++) {
        var it = curTab.items[i];
        parts.push(it.id + ":" + Math.round((Number(it.val) || 0) * 10) + ":" + (it.done ? 1 : 0) + (it.claimed ? 1 : 0) + (it.claimable ? 1 : 0));
      }
    }
    return parts.join("|");
  }

  function renderBoard(force) {
    var root = document.getElementById("qrpg-root");
    if (!root || !root.isConnected) return;
    var sm = summary();
    if (!sm) return;
    syncWeek(sm);
    curTab = buildTab(ui.tab, sm);
    curMap = {};
    (curTab.items || []).forEach(function (it) { curMap[it.id] = it; });
    var sig = sigOf(sm);
    if (!force && sig === lastSig) return;
    lastSig = sig;
    root.innerHTML = tabsHTML() + sumHTML(sm) + '<div class="qrpg-list" id="qrpg-list">' + listHTML() + '</div>' +
      '<div class="qrpg-foot">항목을 탭하면 조건과 달성 팁을 보여줘요 · 달성하면 황금빛 [보상 받기] · 시간 보상은 GPS가 2분 넘게 멈추면 쌓이지 않아요</div>';
  }

  /* ── 상세 설명 팝업 ───────────────────────────────────────────────────── */
  function closeDetail() {
    detailId = "";
    var root = document.getElementById("qrpg-detail");
    if (root) { root.classList.remove("open"); root.innerHTML = ""; }
  }
  function detailHTML(it) {
    var h = '<div class="qrpg-d-scrim" data-qrpg-dclose="1"></div>' +
      '<div class="qrpg-d-panel" role="dialog" aria-modal="true" aria-labelledby="qrpg-d-title">' +
      '<div class="qrpg-d-grip"></div>' +
      '<div class="qrpg-d-head"><span class="qrpg-d-ic' + (it.season ? ' qrpg-d-ic-season' : '') + '" aria-hidden="true">' + (it.season ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="M12 6.6 10 4.8M12 6.6l2-1.8M12 17.4l-2 1.8M12 17.4l2 1.8"/></svg>' : it.icon) + '</span>' +
      '<div class="qrpg-d-ht"><b id="qrpg-d-title">' + esc(it.title) + '</b><small>' + esc(it.kicker || "") + '</small></div>' +
      '<button class="qrpg-d-x" type="button" data-qrpg-dclose="1" aria-label="설명 닫기">✕</button></div>';
    if (it.locked) {
      h += '<div class="qrpg-d-lock">🔒 ???</div>' +
        '<div class="qrpg-d-sec"><b>힌트</b><p>' + esc(it.teaser || "") + '</p></div>' +
        '<div class="qrpg-d-sec"><b>조건</b><p>달성하는 순간 정체가 공개돼요 — 달성 전에는 이름·조건·숫자를 알려주지 않아요.</p></div>' +
        '<div class="qrpg-d-rew"><span>보상</span><b>??? 비밀 칭호</b></div>' +
        '<div class="qrpg-d-act"><div class="qrpg-d-state">아직 잠긴 비밀 칭호예요</div></div>';
    } else {
      var pct = Math.max(0, Math.min(100, Math.round(it.pct || 0)));
      if (it.season) {
        /* v4.3.120: 시즌 대표 쇼케이스 — 이모지 하나 대신 실제 칭호 칩 + 한 줄 메타 (남은 기간은 한 번만) */
        var _sbase = String(it.itemId || it.id || "").replace(/^season:/, "");
        var _stier = String(it.itemRarity || "rare");
        h += '<div class="qrpg-d-season-art"><span class="es-titlechip rar-' + esc(_stier) + ' tt-' + esc(_sbase) + '">' + esc(it.title || "시즌 아이템") + '</span>' +
          '<span class="qrpg-d-season-meta">' + esc(it.seasonLabel || "기간 한정") + ' · <b>' + esc(it.progText || "") + '</b></span></div>';
      } else if (it.noBar) {
        h += '<div class="qrpg-d-prog"><div class="qrpg-d-num"><b>' + esc(it.progText || "") + '</b><em>' + esc(it.rem || "") + '</em></div></div>';
      } else {
        h += '<div class="qrpg-d-prog"><div class="qrpg-d-num"><b>' + esc(it.progText || "") + '</b><em>' + pct + '%</em></div>' +
          '<span class="qrpg-d-bar"><i style="width:' + pct + '%"></i></span></div>';
      }
      if (it.cond) h += '<div class="qrpg-d-sec"><b>조건</b><p>' + esc(it.cond) + '</p></div>';
      if (it.tip) h += '<div class="qrpg-d-sec"><b>달성 팁</b><p>' + esc(it.tip) + '</p></div>';
      if (it.rewardText) h += '<div class="qrpg-d-rew"><span>보상</span><b>' + esc(it.rewardText) + '</b></div>';
      if (it.claimable) {
        h += '<div class="qrpg-d-act"><button class="qrpg-claim" type="button" data-qrpg-claim="' + esc(it.id) + '">보상 받기</button></div>';
      } else if (it.special === "pick") {
        h += '<div class="qrpg-d-act"><button class="qrpg-btn2" type="button" data-qrpg-pick="1">' + esc(it.pickLabel || "도전 고르기") + '</button></div>';
      } else if (it.season) {
        h += '<div class="qrpg-d-act"><button class="qrpg-season-go" type="button" data-qrpg-season-go="' + esc(String(it.itemId || it.id || "").replace(/^season:/, "")) + '">시즌 아이템 보러 가기<span aria-hidden="true"> ›</span></button></div>';
      } else if (it.claimed) {
        h += '<div class="qrpg-d-act"><div class="qrpg-d-state on">' + (it.kind === "hidden" ? "해금 완료" : (it.kind === "season" ? "시즌 한정" : "오늘 보상 수령 완료")) + '</div></div>';
      } else {
        h += '<div class="qrpg-d-act"><div class="qrpg-d-state">' + esc(it.stateText || (it.rem ? it.rem : "진행 중")) + '</div></div>';
      }
    }
    h += '</div>';
    return h;
  }
  function openDetail(id) {
    var it = curMap[id];
    if (!it) return false;
    detailId = id;
    var root = document.getElementById("qrpg-detail");
    if (!root) {
      root = document.createElement("div");
      root.id = "qrpg-detail";
      root.className = "qrpg-detail";
      document.body.appendChild(root);
    }
    root.innerHTML = detailHTML(it);
    root.classList.add("open");
    return true;
  }

  function doClaim(id) {
    var it = curMap[id];
    if (!it || !it.claimable) return false;
    var q = ql(); if (!q) return false;
    var ok = false;
    try {
      if (it.kind === "daily") ok = !!q.__test.claimDaily(id);
      else if (it.kind === "allclear") ok = !!q.__test.claimAllClear();
      else if (it.kind === "weekly") ok = claimWeekly(id);
    } catch (e) { ok = false; }
    refresh(true);
    if (detailId === id) openDetail(id);
    return ok;
  }

  function refresh(force) {
    try { renderBoard(force); } catch (e) {}
    try { renderChip(true); } catch (e) {}
  }

  /* ═══════════════════════ 퀘스트 시트 열기 ═══════════════════════ */
  function openBoard(tab) {
    try {
      if (tab && (tab === "daily" || tab === "weekly" || tab === "ach")) ui.tab = tab;
      var r = window.__rider;
      if (!r || typeof r.openSheet !== "function") { toast("퀘스트 창을 열 수 없어요", "err"); return false; }
      lastSig = "";
      r.openSheet({
        title: "퀘스트",
        desc: "",
        sheetClass: "sheet-questrpg",
        body: '<div id="qrpg-root" class="qrpg" data-qrpg-current="' + ui.tab + '"></div>',
        onMount: function (el) {
          sheetOpen = true;
          lastSig = "";
          renderBoard(true);
        },
        onClose: function () { sheetOpen = false; closeDetail(); }
      });
      return true;
    } catch (e) { return false; }
  }

  /* ═══════════════════════ 지도 위 얇은 퀘스트 배지 1개 ═══════════════════════ */
  var lastChipSig = "";
  function ensureChip() {
    var uiEl = document.getElementById("map-ui");
    if (!uiEl) return null;
    var h = document.getElementById("qr-hud");
    if (!h) {
      h = document.createElement("div");
      h.id = "qr-hud";
      h.className = "qr-hud";
      uiEl.appendChild(h);
    }
    return h;
  }
  function layoutChip() {
    var h = document.getElementById("qr-hud");
    var uiEl = document.getElementById("map-ui");
    if (!h || !uiEl) return;
    try {
      var ur = uiEl.getBoundingClientRect();
      var tips = document.getElementById("map-feature-tips");
      var tr = tips ? tips.getBoundingClientRect() : null;
      var mid = document.getElementById("map-mid");
      var mr = mid ? mid.getBoundingClientRect() : null;
      var base = (tr && tr.height > 0.5) ? tr.bottom : ((mr && mr.height > 0) ? mr.top : (ur.top + 60));
      var top = Math.max(0, Math.round(base - ur.top + 6));
      h.style.top = top + "px";
      var hs = document.documentElement.getAttribute("data-hand-side") || "left";
      if (hs === "right") { h.style.left = "12px"; h.style.right = "auto"; }
      else { h.style.right = "12px"; h.style.left = "auto"; }
    } catch (e) {}
  }
  function renderChip(force) {
    var h = ensureChip();
    if (!h) return;
    try {
      var sm = summary();
      if (!sm || !sm.quests) return;
      var dv = sm.quests;
      syncWeek(sm);
      var w = weekStats(sm);
      var wkClaim = 0;
      WEEKLY.forEach(function (def) {
        var val = def.kind === "km" ? w.km : def.kind === "days" ? w.days : w.cam;
        if (val >= def.need && !w.claims[def.id]) wkClaim += 1;
      });
      var claimable = (dv.claimable || 0) > 0 || wkClaim > 0;
      var pct = Math.round((dv.doneCount || 0) / 3 * 100);
      var sig = [sm.day, dv.doneCount, dv.list ? dv.list.map(function (x) { return x.done ? 1 : 0; }).join("") : "", claimable ? 1 : 0, Math.floor((sm.radio ? sm.radio.sec : 0) / 60)].join("|");
      layoutChip();
      if (!force && sig === lastChipSig) return;
      lastChipSig = sig;
      h.innerHTML = '<button type="button" class="qr-chip' + (claimable ? " is-alert" : "") + '" id="qr-chip-btn" data-qrpg-open-board="1" aria-label="오늘의 퀘스트 — RPG 퀘스트 창 열기 (' + dv.doneCount + '/3 완료' + (claimable ? " · 받을 보상 있음" : "") + ')">' +
        '<span class="qr-ico" aria-hidden="true">🎯</span><span class="qr-tx">퀘스트 <b>' + dv.doneCount + '/3</b></span>' +
        '<i class="qr-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></i>' +
        '<i class="qr-dot" aria-hidden="true"></i></button>';
    } catch (e) {}
  }

  /* ═══════════════════════ 클릭 처리(캡처) ═══════════════════════ */
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    try {
      var openBtn = t.closest("#qr-chip-btn, #qr-hud, [data-ql-open], [data-qrpg-open-board]");
      if (openBtn) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        sfx("tick");
        openBoard();
        return;
      }
      var tab = t.closest("button[data-qrpg-tab]");
      if (tab) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        var nt = tab.getAttribute("data-qrpg-tab") || "daily";
        if (nt !== ui.tab) {
          ui.tab = nt; sfx("tick");
          closeDetail();
          var root = document.getElementById("qrpg-root");
          if (root) root.setAttribute("data-qrpg-current", nt);
          renderBoard(true);
        }
        return;
      }
      var cl = t.closest("[data-qrpg-claim]");
      if (cl) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        sfx("tick");
        doClaim(cl.getAttribute("data-qrpg-claim"));
        return;
      }
      var op = t.closest("[data-qrpg-open]");
      if (op) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        sfx("tick");
        openDetail(op.getAttribute("data-qrpg-open"));
        return;
      }
      var pk = t.closest("[data-qrpg-pick]");
      if (pk) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        sfx("tick");
        closeDetail();
        var q = ql();
        if (q && typeof q.openGate === "function") q.openGate({ after: false });
        return;
      }
      var sgo = t.closest("[data-qrpg-season-go]");
      if (sgo) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        sfx("tick");
        var _sid = sgo.getAttribute("data-qrpg-season-go") || "";
        closeDetail();
        try { if (window.__rider && typeof window.__rider.closeSheet === "function") window.__rider.closeSheet(); } catch (eS0) {}
        setTimeout(function () {
          try { window.ECON && window.ECON.openShop && window.ECON.openShop(); } catch (eS1) {}
          setTimeout(function () {
            try {
              if (window.__MXM118__ && window.__MXM118__.focusItem) window.__MXM118__.focusItem(_sid);
              else if (window.__MXM118__ && window.__MXM118__.setCat) window.__MXM118__.setCat(/^tt_/.test(_sid) ? "title" : "all");
            } catch (eS2) {}
          }, 380);
        }, 80);
        return;
      }
      if (t.closest("[data-qrpg-dclose]")) {
        if (document.getElementById("qrpg-detail") && document.getElementById("qrpg-detail").classList.contains("open")) {
          e.preventDefault(); e.stopPropagation();
          if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          closeDetail();
        }
        return;
      }
    } catch (err) {}
  }, true);

  document.addEventListener("keydown", function (e) {
    if ((e.key === "Escape" || e.key === "Esc") && detailId) { closeDetail(); }
  }, false);

  /* ═══════════════════════ 부트 & 폴링 ═══════════════════════ */
  var booted = false;
  function hookQL() {
    try {
      var q = ql();
      if (q && q.openBoard !== openBoard) q.openBoard = openBoard;
    } catch (e) {}
  }
  function tick() {
    try {
      if (document.documentElement.dataset.ready !== "1") return;
      if (!booted) {
        var q = ql();
        if (!q || !window.__rider) return;
        booted = true;
        document.documentElement.dataset.qrpg = "1";
        hookQL();
        ensureChip();
        renderChip(true);
        try { window.addEventListener("resize", function () { layoutChip(); }); } catch (e) {}
        try {
          var tips = document.getElementById("map-feature-tips");
          if (tips && typeof ResizeObserver !== "undefined") new ResizeObserver(function () { layoutChip(); }).observe(tips);
        } catch (e) {}
      }
      hookQL();
      renderChip(false);
      if (sheetOpen) renderBoard(false);
      if (detailId && sheetOpen) {
        var dr = document.getElementById("qrpg-detail");
        if (dr && dr.classList.contains("open")) {
          /* 진행 수치가 바뀌면 상세 팝업도 다시 그린다 */
          var it0 = curMap[detailId]; var sg = it0 ? (Math.round((Number(it0.val) || 0) * 10) + (it0.claimable ? 1 : 0) + (it0.claimed ? 1 : 0)) : "";
          if (dr.getAttribute("data-sig") !== String(sg)) { dr.setAttribute("data-sig", String(sg)); openDetail(detailId); }
        }
      }
    } catch (e) {}
  }
  function loop() { tick(); setInterval(tick, 900); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loop);
  else loop();

  /* ── 검증용 공개 핸들 ─────────────────────────────────────────────────── */
  try {
    window.__QRPG = {
      version: VERSION,
      open: openBoard,
      close: function () { try { if (window.__rider && window.__rider.closeSheet) window.__rider.closeSheet(); } catch (e) {} },
      setTab: function (t) { if (t === "daily" || t === "weekly" || t === "ach") { ui.tab = t; renderBoard(true); return true; } return false; },
      tab: function () { return ui.tab; },
      items: function () { return (curTab && curTab.items) ? curTab.items.map(function (x) { return { id: x.id, title: x.title, kind: x.kind, val: x.val, need: x.need, pct: x.pct, done: !!x.done, claimed: !!x.claimed, claimable: !!x.claimable, locked: !!x.locked, rem: x.rem }; }) : []; },
      detail: function () { return detailId; },
      openDetail: openDetail,
      closeDetail: closeDetail,
      claim: doClaim,
      week: function () { return weekStats(); },
      store: function () { return loadStore(); },
      chip: function () {
        var b = document.getElementById("qr-chip-btn");
        if (!b) return null;
        var r = b.getBoundingClientRect();
        return { text: (b.textContent || "").replace(/\s+/g, " ").trim(), alert: b.classList.contains("is-alert"), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), fs: getComputedStyle(b).fontSize };
      },
      debug: { resetWeek: function () { store = null; try { lsSet({ v: 1, week: { wk: "", cam: 0, claims: {} }, snap: { day: "", cam: 0 } }); } catch (e) {} } }
    };
  } catch (e) {}
})();
