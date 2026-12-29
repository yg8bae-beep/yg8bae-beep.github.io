/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 #56 — 메인 맨 윗줄 [음악] 버튼 · 라디오/유튜브 소스 선택
 *
 *   index.html </body> 직전, 기존 모듈들 뒤에 1줄:
 *     <script type="module" src="js/music_src_v43113.js"></script>
 *   짝 CSS: css/music_src_v43113.css
 *
 *  ① 상단 헤더 EQ 버튼(#rqu-eq-btn, radio_ux_v43110.js 가 만든 그 버튼) —
 *     · 정지(미재생): `음악` 텍스트 (44×44 · 11px+ · user-select:none)
 *     · 재생 중(rs_playing / ms_playing / extM): 움직이는 이퀄라이저 막대
 *  ② 그 버튼(또는 EQ)을 누르면 열리는 컨트롤 시트 최상단에
 *     [📻 라디오] · [▶ 유튜브] 소스 선택 탭 2개
 *  ③ 라디오 탭 = 기존 radio_ux_v43110.js 시트 그대로 (원본 코드 무수정 · openSheet 가로채기만)
 *     유튜브 탭 = 기존 app.js 유튜브 재생 경로(__rider.actions.musicEnqueue 등) + 링크 열기
 *
 *  원본 파일 수정 0 — window.__rider.openSheet 래핑 + document 캡처 클릭만 사용.
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__rmbMusicSrcV43113) return;
  window.__rmbMusicSrcV43113 = true;

  var VERSION = "4.3.113";
  var rawOpenSheet = null;
  var ytSheetEl = null;
  var ytPoll = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m];
    });
  }
  function toast(msg, type) { try { if (window.__rider && window.__rider.toast) window.__rider.toast(msg, type || ""); } catch (e) {} }
  function sfx(k) { try { if (window.__rider && window.__rider.actions && window.__rider.actions.sfx) window.__rider.actions.sfx(k || "tick"); } catch (e) {} }
  function act() { try { return (window.__rider && window.__rider.actions) || null; } catch (e) { return null; } }
  function pref() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }

  /* ── 재생 상태(라디오 · 유튜브 · 외부) ─────────────────────────────────── */
  function readMedia() {
    var S = pref() || {};
    var rs = !!(S.radioStation && S.radioStation.state && S.radioStation.state.playing === true);
    var ms = !!(S.musicStation && S.musicStation.state && S.musicStation.state.playing === true);
    var extM = false;
    try { extM = !!(window.__mapMediaState && window.__mapMediaState.extM); } catch (e) {}
    return { rs: rs, ms: ms, extM: extM, playing: rs || ms || extM, hidden: !!document.hidden };
  }
  function musicState() {
    try { var a = act(); if (a && typeof a.musicState === "function") return a.musicState() || {}; } catch (e) {}
    try { var S = pref(); return (S && S.musicStation && S.musicStation.state) || {}; } catch (e) { return {}; }
  }
  function chatModeNow() {
    try { var g = window.__rider && window.__rider.getState ? window.__rider.getState() : null; return g ? g.chatMode : ""; } catch (e) { return ""; }
  }

  /* ── ① 헤더 버튼: 미재생 '음악' / 재생 중 EQ ───────────────────────────── */
  function enhanceBtn() {
    var btn = document.getElementById("rqu-eq-btn");
    if (!btn) return;
    var lbl = btn.querySelector(".rmb-lbl");
    if (!lbl) {
      lbl = document.createElement("span");
      lbl.className = "rmb-lbl";
      lbl.setAttribute("aria-hidden", "true");
      lbl.textContent = "음악";
      btn.appendChild(lbl);
    }
    var st = readMedia();
    var live = st.playing && !st.hidden;
    if (btn.classList.contains("rmb-playing") !== st.playing) btn.classList.toggle("rmb-playing", st.playing);
    lbl.classList.toggle("on", !st.playing);
    var eq = btn.querySelector(".rqu-eq");
    if (eq) {
      eq.classList.toggle("rqu-eq-on", live);
      if (live) {
        var bars = eq.querySelectorAll("i");
        for (var i = 0; i < bars.length; i++) {
          try {
            bars[i].style.removeProperty("animation");
            bars[i].style.removeProperty("transform");
          } catch (e) {}
        }
      }
    }
    var src = st.ms ? "yt" : (st.rs ? "radio" : (st.extM ? "ext" : "idle"));
    if (btn.getAttribute("data-rmb-src") !== src) btn.setAttribute("data-rmb-src", src);
    var aria = st.playing ? "음악 재생 중 — 라디오 · 유튜브 컨트롤 열기" : "음악 — 라디오 · 유튜브 열기";
    if (btn.getAttribute("aria-label") !== aria) btn.setAttribute("aria-label", aria);
    if (btn.getAttribute("title") !== "음악 — 라디오 · 유튜브") btn.setAttribute("title", "음악 — 라디오 · 유튜브");
  }

  /* ── ② 소스 탭 [📻 라디오] [▶ 유튜브] ────────────────────────────────── */
  function tabsHTML(active) {
    var r = active === "radio";
    return '<div class="rmb-tabs" role="tablist" aria-label="음악 소스 선택 — 라디오 · 유튜브">' +
      '<button class="rmb-tab' + (r ? " on" : "") + '" type="button" role="tab" aria-selected="' + (r ? "true" : "false") + '" data-rmb-src="radio" aria-label="라디오 선택" id="rmb-tab-radio">📻 라디오</button>' +
      '<button class="rmb-tab' + (!r ? " on" : "") + '" type="button" role="tab" aria-selected="' + (!r ? "true" : "false") + '" data-rmb-src="yt" aria-label="유튜브 선택" id="rmb-tab-yt">▶ 유튜브</button>' +
      "</div>";
  }
  function injectTabs(sheetEl, active) {
    try {
      if (!sheetEl) return;
      var body = sheetEl.querySelector(".sheet-body") || sheetEl;
      if (body.querySelector(".rmb-tabs")) return;
      var host = document.createElement("div");
      host.innerHTML = tabsHTML(active);
      var tabs = host.firstChild;
      body.insertBefore(tabs, body.firstChild);
    } catch (e) {}
  }

  /* ── openSheet 가로채기: 라디오/유튜브 시트에만 탭 삽입 ───────────────── */
  function decorateOpts(opts) {
    try {
      if (!opts || typeof opts !== "object") return opts;
      var sc = String(opts.sheetClass || "");
      var body = String(opts.body || "");
      var isRqu = sc.indexOf("sheet-rqu") >= 0 && body.indexOf("rqu-sheet") >= 0;
      var isYt = sc.indexOf("sheet-rmb-yt") >= 0 || String(opts.title || "").indexOf("유튜브 같이 듣기") >= 0 || body.indexOf("ms-url") >= 0;
      if (!isRqu && !isYt) return opts;
      var out = {};
      for (var k in opts) if (Object.prototype.hasOwnProperty.call(opts, k)) out[k] = opts[k];
      var origMount = opts.onMount;
      var active = isYt ? "yt" : "radio";
      out.onMount = function (el, close) {
        if (typeof origMount === "function") origMount.call(this, el, close);
        injectTabs(el, active);
      };
      return out;
    } catch (e) { return opts; }
  }
  function installWrapper() {
    var r = window.__rider;
    if (!r || typeof r.openSheet !== "function") return false;
    if (r.openSheet.__rmbWrapped) { rawOpenSheet = r.openSheet.__rmbOrig || rawOpenSheet; return true; }
    var orig = r.openSheet;
    rawOpenSheet = orig;
    var wrapped = function (opts) {
      var o = opts;
      try { o = decorateOpts(opts); } catch (e) {}
      return orig.call(r, o);
    };
    wrapped.__rmbWrapped = true;
    wrapped.__rmbOrig = orig;
    r.openSheet = wrapped;
    return true;
  }
  function closeTopSheet() { try { if (window.__rider && typeof window.__rider.closeSheet === "function") window.__rider.closeSheet(); } catch (e) {} }

  /* ── 라디오 허브(기존 radio_ux 시트) ──────────────────────────────────── */
  function openHubRadio() {
    try {
      var ux = window.__riderRadioUx;
      if (ux && typeof ux.open === "function") {
        var ok = ux.open();
        if (ok === false) return false;
        return true;
      }
    } catch (e) {}
    try { var a = act(); if (a && typeof a.openRadioSheet === "function") { a.openRadioSheet(); return true; } } catch (e) {}
    return false;
  }

  /* ── ③ 유튜브 소스 패널 ─────────────────────────────────────────────── */
  function parseYt(url) {
    var t = String(url || "").trim();
    if (!t) return "";
    try { var a = act(); if (a && typeof a.parseYouTubeUrl === "function") { var v = a.parseYouTubeUrl(t); if (v) return v; } } catch (e) {}
    var m = t.match(/(?:youtube\.com\/(?:watch\?[^#\s]*\bv=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/|music\.youtube\.com\/watch\?[^#\s]*\bv=)([A-Za-z0-9_-]{11})/i);
    if (m && m[1]) return m[1];
    var bare = t.match(/^([A-Za-z0-9_-]{11})$/);
    return bare ? bare[1] : "";
  }
  function watchUrl(vid) { return vid ? "https://www.youtube.com/watch?v=" + vid : "https://www.youtube.com/"; }
  function openExternal(url) {
    if (!url) return false;
    try { if (window.AndroidRider && typeof window.AndroidRider.openExternalUrl === "function" && window.AndroidRider.openExternalUrl(url)) return true; } catch (e) {}
    try { var w = window.open(url, "_blank", "noopener"); if (w) return true; } catch (e) {}
    try { location.href = url; return true; } catch (e) {}
    return false;
  }

  function ytBodyHTML() {
    return tabsHTML("yt") +
      '<div class="rmb-yt" id="rmb-yt" data-rmb-yt="1">' +
        '<div class="rmb-now" id="rmb-now">' +
          '<span class="rmb-now-ic" id="rmb-now-ic" aria-hidden="true">▶</span>' +
          '<span class="rmb-now-tx"><b id="rmb-now-title">재생 중인 유튜브가 없어요</b><small id="rmb-now-sub">아래에 유튜브 링크를 붙여넣고 재생을 눌러요</small></span>' +
          '<button class="rmb-ic-btn" type="button" id="rmb-yt-opennow" aria-label="지금 유튜브 영상 유튜브 앱에서 열기" title="유튜브에서 열기">↗</button>' +
        '</div>' +
        '<div class="rmb-yt-ctl">' +
          '<button class="rmb-big rmb-skip" type="button" id="rmb-yt-prev" aria-label="이전 곡">⏮</button>' +
          '<button class="rmb-big rmb-play" type="button" id="rmb-yt-toggle" aria-label="재생 또는 일시정지">▶ 재생</button>' +
          '<button class="rmb-big rmb-skip" type="button" id="rmb-yt-next" aria-label="다음 곡">⏭</button>' +
          '<button class="rmb-big rmb-skip" type="button" id="rmb-yt-stop" aria-label="정지">⏹</button>' +
        '</div>' +
        '<div class="rmb-vol"><span aria-hidden="true">🔊</span><input type="range" id="rmb-yt-vol" min="0" max="100" step="5" value="70" aria-label="유튜브 볼륨"><b id="rmb-yt-vol-val">70%</b></div>' +
        '<div class="rmb-yt-in">' +
          '<label class="rmb-lbl2" for="rmb-yt-url">유튜브 링크 붙여넣기 — 바로 재생하거나 대기열에 넣어요</label>' +
          '<input type="text" id="rmb-yt-url" inputmode="url" placeholder="https://youtu.be/..." autocomplete="off" aria-label="유튜브 링크 입력">' +
          '<div class="rmb-yt-btns">' +
            '<button class="rmb-big rmb-play rmb-grow" type="button" id="rmb-yt-go">▶ 바로 재생</button>' +
            '<button class="rmb-big rmb-skip" type="button" id="rmb-yt-queue">＋ 대기열</button>' +
            '<button class="rmb-big rmb-skip" type="button" id="rmb-yt-ext">↗ 유튜브에서 열기</button>' +
          '</div>' +
          '<div class="rmb-hint" id="rmb-yt-hint"></div>' +
        '</div>' +
        '<button class="rmb-linkbtn" type="button" id="rmb-yt-full">같이 듣기 창 열기 — 재생목록 · 공유 · 대기열 ›</button>' +
      '</div>';
  }

  function refreshYt(force) {
    var el = ytSheetEl;
    if (!el || !el.isConnected) return;
    var ms = musicState();
    var playing = !!ms.playing;
    var has = !!ms.vid;
    var now = el.querySelector("#rmb-now");
    var ic = el.querySelector("#rmb-now-ic");
    var ti = el.querySelector("#rmb-now-title");
    var su = el.querySelector("#rmb-now-sub");
    var tg = el.querySelector("#rmb-yt-toggle");
    var vol = el.querySelector("#rmb-yt-vol");
    var volv = el.querySelector("#rmb-yt-vol-val");
    var hint = el.querySelector("#rmb-yt-hint");
    if (now) now.classList.toggle("on", has);
    if (ic) ic.textContent = playing ? "⏸" : "▶";
    if (ti) ti.textContent = has ? (ms.title || "유튜브 영상 재생 중") : "재생 중인 유튜브가 없어요";
    if (su) {
      su.textContent = has
        ? ("youtu.be/" + ms.vid + " · " + (playing ? "재생 중" : "일시정지") + (ms.engine === "unavailable" ? " · 플레이어 불러오기 실패" : ""))
        : "아래에 유튜브 링크를 붙여넣고 재생을 눌러요";
    }
    if (tg) {
      var txt = playing ? "⏸ 일시정지" : "▶ 재생";
      if (tg.textContent !== txt) tg.textContent = txt;
      tg.setAttribute("aria-label", playing ? "일시정지" : "재생");
    }
    if (vol && document.activeElement !== vol) {
      var v = Number(ms.vol);
      if (!isFinite(v)) v = 70;
      if (String(vol.value) !== String(v)) vol.value = String(v);
    }
    if (volv) volv.textContent = (Number(ms.vol) || 70) + "%";
    if (hint && force) {
      var mode = chatModeNow();
      hint.innerHTML = mode === "group"
        ? "지금은 <b>크루방 같이 듣기</b> — 같은 방 라이더와 같은 시점에 재생돼요."
        : "지금은 <b>혼자 듣기</b>예요 — 같은 방 라이더와 함께 들으려면 크루방에서 [같이 듣기]를 열어요.";
    }
  }
  function startYtPoll() {
    stopYtPoll();
    ytPoll = setInterval(function () {
      if (!ytSheetEl || !ytSheetEl.isConnected) { stopYtPoll(); return; }
      try { refreshYt(false); } catch (e) {}
    }, 700);
  }
  function stopYtPoll() { if (ytPoll) { clearInterval(ytPoll); ytPoll = null; } }

  function bindYt(el) {
    if (!el || el.__rmbYtBound) return;
    el.__rmbYtBound = true;
    el.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest ? ev.target : null;
      if (!t) return;
      var id = t.id || "";
      var a = act();
      if (id === "rmb-yt-toggle") {
        sfx("tick");
        try { a.musicToggle(); } catch (e) {}
        setTimeout(function () { refreshYt(false); }, 60);
        return;
      }
      if (id === "rmb-yt-stop") {
        sfx("tick");
        try { a.musicStop(); } catch (e) {}
        toast("⏹ 유튜브 정지", "ok");
        setTimeout(function () { refreshYt(false); }, 60);
        return;
      }
      if (id === "rmb-yt-next") { sfx("tick"); try { a.musicSkip(); } catch (e) {} setTimeout(function () { refreshYt(false); }, 60); return; }
      if (id === "rmb-yt-prev") { sfx("tick"); try { a.musicPrev(); } catch (e) {} setTimeout(function () { refreshYt(false); }, 60); return; }
      if (id === "rmb-yt-opennow") {
        sfx("tick");
        var ms = musicState();
        openExternal(ms && ms.vid ? watchUrl(ms.vid) : "https://www.youtube.com/");
        return;
      }
      if (id === "rmb-yt-go" || id === "rmb-yt-queue" || id === "rmb-yt-ext") {
        var inp = el.querySelector("#rmb-yt-url");
        var raw = inp ? String(inp.value || "").trim() : "";
        var hint = el.querySelector("#rmb-yt-hint");
        if (!raw) {
          if (inp) { try { inp.focus(); } catch (e) {} }
          toast("유튜브 링크를 붙여넣어 주세요", "err");
          return;
        }
        var vid = parseYt(raw);
        if (!vid && id !== "rmb-yt-ext") {
          toast("유튜브 링크를 확인해 주세요 (예: https://youtu.be/영상ID)", "err");
          if (hint) hint.innerHTML = "<b>링크를 못 읽었어요</b> — youtu.be/… 또는 youtube.com/watch?v=… 주소를 붙여넣어요.";
          return;
        }
        var url = /^https?:\/\//i.test(raw) ? raw : watchUrl(vid);
        if (id === "rmb-yt-go") {
          sfx("tick");
          var r = null;
          try { r = a.musicEnqueue(url); } catch (e) { r = { ok: false, error: "재생할 수 없어요" }; }
          if (r && r.ok) {
            toast("▶ 유튜브 재생 시작" + (r.started ? " — 바로 재생" : " — 대기열 " + r.position + "번째"), "ok");
            if (hint) hint.innerHTML = "재생 시작 · <b>youtu.be/" + esc(r.vid || vid) + "</b>";
          } else {
            toast((r && r.error) || "유튜브 링크를 확인해 주세요", "err");
          }
        } else if (id === "rmb-yt-queue") {
          sfx("tick");
          var q = null;
          try { q = a.musicEnqueueMode(url, "end"); } catch (e) { q = { ok: false }; }
          if (q && q.ok) toast("＋ 대기열에 추가했어요 (" + q.queueLength + "곡)", "ok");
          else toast((q && q.error) || "대기열에 넣지 못했어요", "err");
        } else {
          sfx("tick");
          openExternal(url);
          if (hint) hint.innerHTML = "↗ 유튜브로 열었어요 — <b>" + esc(url) + "</b>";
        }
        setTimeout(function () { refreshYt(false); }, 80);
        return;
      }
      if (id === "rmb-yt-full") {
        sfx("tick");
        closeTopSheet();
        setTimeout(function () {
          try { if (a && typeof a.openMusicSheet === "function") a.openMusicSheet(); } catch (e) {}
        }, 60);
        return;
      }
    });
    el.addEventListener("input", function (ev) {
      var t = ev.target;
      if (t && t.id === "rmb-yt-vol") {
        var a = act();
        try { if (a && typeof a.musicVolume === "function") a.musicVolume(Number(t.value)); } catch (e) {}
        var v = el.querySelector("#rmb-yt-vol-val");
        if (v) v.textContent = Math.round(Number(t.value) || 0) + "%";
      }
    });
  }

  function openYtHub() {
    installWrapper();
    var os = rawOpenSheet || (window.__rider && window.__rider.openSheet);
    if (typeof os !== "function") { toast("유튜브 창을 열 수 없어요", "err"); return false; }
    os({
      title: "유튜브",
      desc: "",
      sheetClass: "sheet-media sheet-rmb-yt",
      body: ytBodyHTML(),
      onMount: function (el) {
        ytSheetEl = el;
        bindYt(el);
        refreshYt(true);
        startYtPoll();
      },
      onClose: function () { ytSheetEl = null; stopYtPoll(); },
    });
    return true;
  }

  /* ── 탭 전환 ─────────────────────────────────────────────────────────── */
  function topSheetHas(sel) {
    try {
      var backs = document.querySelectorAll("#modal-root .sheet-backdrop");
      if (!backs.length) return false;
      var top = backs[backs.length - 1];
      return !!top.querySelector(sel);
    } catch (e) { return false; }
  }
  function switchSrc(src) {
    if (src === "yt") {
      if (topSheetHas("#rmb-yt")) return;
      closeTopSheet();
      setTimeout(function () { try { openYtHub(); } catch (e) {} }, 30);
      return;
    }
    if (topSheetHas("#rqu-sheet")) return;
    closeTopSheet();
    setTimeout(function () { try { openHubRadio(); } catch (e) {} }, 30);
  }

  /* ── 클릭 가로채기(캡처) ─────────────────────────────────────────────── */
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    try {
      if (t.closest("#rqu-eq-btn")) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        sfx("tick");
        openHubRadio();
        return;
      }
      var tb = t.closest("button.rmb-tab[data-rmb-src]");
      if (tb) {
        var src = tb.getAttribute("data-rmb-src");
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        sfx("tick");
        switchSrc(src);
        return;
      }
    } catch (err) {}
  }, true);

  /* ── 부트: 250ms 마다 상태 동기화(radio_ux tick 250ms 와 같은 주기) ──── */
  function tick() {
    try { installWrapper(); } catch (e) {}
    try {
      if (document.documentElement.dataset.ready !== "1") return;
      enhanceBtn();
    } catch (e) {}
  }
  function boot() {
    tick();
    setInterval(tick, 180);
    try {
      if (typeof MutationObserver !== "undefined" && document.body) {
        var mo = new MutationObserver(function () { try { enhanceBtn(); } catch (e) {} });
        var tb = document.querySelector("#topbar .tb-row");
        if (tb) mo.observe(tb, { childList: true, subtree: true });
      }
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  /* ── 검증용 공개 핸들 ─────────────────────────────────────────────────── */
  try {
    window.__rmbMusic = {
      version: VERSION,
      media: readMedia,
      enhance: enhanceBtn,
      openHubRadio: openHubRadio,
      openYt: openYtHub,
      switchSrc: switchSrc,
      parseYt: parseYt,
      refreshYt: function () { refreshYt(true); },
      isYtSheet: function () { return !!(ytSheetEl && ytSheetEl.isConnected); },
      btnState: function () {
        var b = document.getElementById("rqu-eq-btn");
        if (!b) return null;
        var lbl = b.querySelector(".rmb-lbl");
        var eq = b.querySelector(".rqu-eq");
        var cs = lbl ? getComputedStyle(lbl) : null;
        var bar0 = eq ? eq.querySelector("i") : null;
        var bcs = bar0 ? getComputedStyle(bar0) : null;
        return {
          playing: b.classList.contains("rmb-playing"),
          src: b.getAttribute("data-rmb-src") || "",
          aria: b.getAttribute("aria-label") || "",
          labelText: lbl ? lbl.textContent : "",
          labelShown: !!(lbl && cs && cs.display !== "none"),
          labelFont: cs ? cs.fontSize : "",
          eqShown: !!(eq && getComputedStyle(eq).display !== "none"),
          eqAnim: bcs ? bcs.animationName : "",
          eqAnimDur: bcs ? bcs.animationDuration : "",
          w: Math.round(b.getBoundingClientRect().width),
          h: Math.round(b.getBoundingClientRect().height),
        };
      },
    };
  } catch (e) {}
})();
