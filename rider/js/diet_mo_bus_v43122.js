/* v4.3.122 — MutationObserver 폭탄 대청소: 단일 디바운스 버스
 * v4.3.121: `new MutationObserver` 57개(30파일) 중 document.body / document.documentElement / #modal-root
 *           전체 subtree 감시자가 12개 이상 따로 돌아 DOM 변경 1건에 12번 콜백 → 렉.
 * v4.3.122: 루트/모달 subtree 감시자는 실제 native 옵저버 "하나"로 합치고,
 *           레코드를 구독자별로 필터링해 requestAnimationFrame + 150ms 간격(모달 90ms)으로 배치 호출.
 *           - 화면 숨김(document.hidden) 동안 호출 보류(가시화 시 1회 따라잡기)
 *           - 자기-유발 루프(콜백 안 DOM 수정 → 재호출)는 간격 + 폭주 백오프로 상한
 *           - 좁은 컨테이너 감시자는 기존 native 그대로 위임(동작 동일)
 * 로드 위치: index.html <head> 최상단(다른 어떤 스크립트보다 먼저).
 */
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  var Native = window.MutationObserver;
  if (!Native || window.__dietMoBus) return;

  var doc = document;
  var BUS_GAP = 150;      // 루트 subtree 구독자 기본 간격(ms)
  var MODAL_GAP = 90;     // #modal-root subtree 구독자 간격(ms)
  var ATTR_FILTER_KEY = "__dietMoBus";

  var stats = {
    version: "43122",
    logical: 0, busSubs: 0, nativeObserves: 0, busNative: 0,
    nativeCallbacks: 0, invocations: 0, skippedHidden: 0, runawayBackoffs: 0,
    records: 0, lastFlushAt: 0, peakPending: 0, attrKey: ""
  };
  window.__dietMoStats = stats;

  var subs = [];
  var busNative = null;
  var busKey = "";
  var busRecords = [];
  var rafId = 0;
  var timerId = 0;
  var hidden = !!(doc && doc.hidden);
  var MAX_RECORDS = 4000;
  var MAX_PENDING = 120;

  function nowMs() {
    try { return (window.performance && performance.now) ? performance.now() : Date.now(); }
    catch (e) { return Date.now(); }
  }

  function isBusTarget(t) {
    if (!t) return false;
    if (t === doc.documentElement || t === doc.body) return true;
    try { if (t.id === "modal-root") return true; } catch (e) {}
    return false;
  }

  function wantBus(target, opts) {
    if (!target || !opts || !opts.subtree) return false;
    if (!isBusTarget(target)) return false;
    // childList/characterData 만 버스 대상(속성 전용 + 필터 감시자는 이미 좁아서 native 유지)
    if (!opts.childList && !opts.characterData) return false;
    return true;
  }

  function contains(target, node) {
    try {
      if (target === doc.documentElement) return true;
      if (!target || !node) return false;
      return target === node || (target.contains ? target.contains(node) : false);
    } catch (e) { return false; }
  }

  function matches(sub, rec) {
    if (!contains(sub.target, rec.target)) return false;
    var t = rec.type;
    if (t === "childList") return !!sub.opts.childList;
    if (t === "characterData") return !!sub.opts.characterData;
    if (t === "attributes") {
      if (!sub.opts.attributes) return false;
      if (!sub.attrFilter) return true;
      return sub.attrFilter.indexOf(rec.attributeName) >= 0;
    }
    return false;
  }

  function onBusMutations(records) {
    stats.nativeCallbacks++;
    stats.records += records.length;
    for (var i = 0; i < records.length; i++) busRecords.push(records[i]);
    if (busRecords.length > MAX_RECORDS) busRecords.splice(0, busRecords.length - MAX_RECORDS);
    // 구독자별 dirty 표시 + pending 기록(구독자당 상한)
    for (var s = 0; s < subs.length; s++) {
      var sub = subs[s];
      for (var r = 0; r < records.length; r++) {
        if (matches(sub, records[r])) {
          if (!sub.dirty) { sub.dirty = true; }
          if (sub.pending.length < MAX_PENDING) sub.pending.push(records[r]);
          else if (sub.overflowed === false) sub.overflowed = true;
        }
      }
      if (sub.pending.length > stats.peakPending) stats.peakPending = sub.pending.length;
    }
    schedule();
  }

  function ensureBusNative() {
    var names = {};
    var hasAttr = false;
    for (var i = 0; i < subs.length; i++) {
      var sub = subs[i];
      if (sub.opts.attributes && sub.attrFilter && sub.attrFilter.length) {
        hasAttr = true;
        for (var k = 0; k < sub.attrFilter.length; k++) names[sub.attrFilter[k]] = 1;
      }
    }
    var key = hasAttr ? Object.keys(names).sort().join(",") : "";
    if (busNative && key === busKey) return;
    try { if (busNative) busNative.disconnect(); } catch (e) {}
    busNative = new Native(onBusMutations);
    var o = { childList: true, subtree: true, characterData: true };
    if (key) { o.attributes = true; o.attributeFilter = key.split(","); }
    try { busNative.observe(doc.documentElement, o); } catch (e) {}
    busKey = key;
    stats.busNative = 1;
    stats.attrKey = key;
  }

  function schedule() {
    if (hidden) { stats.skippedHidden++; return; }
    if (rafId || timerId) return;
    var ran = false;
    try {
      rafId = (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () { rafId = 0; flush(); });
    } catch (e) {
      if (!ran) { ran = true; timerId = setTimeout(function () { timerId = 0; flush(); }, 42); }
    }
  }

  function scheduleDelay(ms) {
    if (hidden || timerId) return;
    timerId = setTimeout(function () { timerId = 0; flush(); }, ms);
  }

  function flush() {
    if (hidden) return;
    var t = nowMs();
    var next = -1;
    for (var i = 0; i < subs.length; i++) {
      var s = subs[i];
      if (!s.dirty) continue;
      var wait = s.gap - (t - s.lastRun);
      if (wait <= 0) {
        // 폭주 백오프: 1초 내 8회 초과 → 간격 2배(최대 600ms)
        s.runs.push(t);
        while (s.runs.length && t - s.runs[0] > 1000) s.runs.shift();
        if (s.runs.length > 8) {
          s.gap = Math.min(600, Math.round(s.gap * 1.6));
          s.runs.length = 0;
          stats.runawayBackoffs++;
        }
        s.dirty = false;
        s.lastRun = t;
        var recs = s.pending.length ? s.pending.slice() : [];
        s.pending.length = 0;
        s.overflowed = false;
        stats.invocations++;
        try { s.cb.call(s.proxy, recs, s.proxy); } catch (e) {
          try { if (window.console && console.warn) console.warn("[dietMoBus]", e); } catch (e2) {}
        }
      } else if (next < 0 || wait < next) next = wait;
    }
    stats.lastFlushAt = t;
    if (next >= 0) scheduleDelay(Math.max(16, Math.ceil(next)));
  }

  function subscribe(proxy) {
    var opts = proxy._opts || {};
    var target = proxy._target;
    var sub = {
      proxy: proxy,
      cb: proxy._cb,
      target: target,
      opts: opts,
      attrFilter: (opts.attributes && opts.attributeFilter) ? Array.prototype.slice.call(opts.attributeFilter) : null,
      gap: (target && target.id === "modal-root") ? MODAL_GAP : BUS_GAP,
      baseGap: (target && target.id === "modal-root") ? MODAL_GAP : BUS_GAP,
      pending: [],
      dirty: false,
      overflowed: false,
      lastRun: -1e9,
      runs: []
    };
    subs.push(sub);
    proxy._sub = sub;
    stats.busSubs = subs.length;
    ensureBusNative();
    return sub;
  }

  function DietMutationObserver(cb) {
    if (!(this instanceof DietMutationObserver)) return new DietMutationObserver(cb);
    this._cb = typeof cb === "function" ? cb : function () {};
    this._native = null;
    this._sub = null;
    this._target = null;
    this._opts = null;
    stats.logical++;
  }

  DietMutationObserver.prototype.observe = function (target, opts) {
    if (this._sub || this._native) this.disconnect();
    opts = opts || {};
    this._target = target;
    this._opts = opts;
    if (wantBus(target, opts)) {
      subscribe(this);
      return;
    }
    if (!this._native) this._native = new Native(this._cb);
    try { this._native.observe(target, opts); } catch (e) {}
    stats.nativeObserves++;
  };

  DietMutationObserver.prototype.disconnect = function () {
    if (this._sub) {
      var i = subs.indexOf(this._sub);
      if (i >= 0) subs.splice(i, 1);
      this._sub = null;
      stats.busSubs = subs.length;
      if (!subs.length && busNative) {
        try { busNative.disconnect(); } catch (e) {}
        busNative = null; busKey = "";
      } else if (subs.length) {
        ensureBusNative();
      }
    }
    if (this._native) {
      try { this._native.disconnect(); } catch (e) {}
      this._native = null;
    }
  };

  DietMutationObserver.prototype.takeRecords = function () {
    if (this._sub) {
      var p = this._sub.pending.slice();
      this._sub.pending.length = 0;
      this._sub.dirty = false;
      return p;
    }
    return this._native ? this._native.takeRecords() : [];
  };

  try {
    DietMutationObserver.prototype[ATTR_FILTER_KEY] = true;
    window.MutationObserver = DietMutationObserver;
  } catch (e) { return; }

  if (doc.addEventListener) {
    doc.addEventListener("visibilitychange", function () {
      hidden = !!doc.hidden;
      if (!hidden) {
        for (var i = 0; i < subs.length; i++) {
          if (subs[i].dirty) { schedule(); break; }
        }
      }
    }, false);
  }

  // 계측용: 강제 1회 플러시 + 현재 구독 상태
  window.__dietMoBus = {
    version: "43122",
    flushNow: function () { if (!hidden) flush(); },
    snapshot: function () {
      return {
        logical: stats.logical, busSubs: subs.length, nativeCallbacks: stats.nativeCallbacks,
        invocations: stats.invocations, skippedHidden: stats.skippedHidden, runawayBackoffs: stats.runawayBackoffs,
        subs: subs.map(function (s) {
          return { target: (s.target === doc.documentElement ? "html" : (s.target === doc.body ? "body" : (s.target && s.target.id ? "#" + s.target.id : "?"))), gap: s.gap, dirty: s.dirty };
        })
      };
    }
  };
})();
