/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.114 — 화면 떨림(Jitter) 완치 · DOM 무의미 쓰기 가드 (클래식 · </head> 로드)
 *
 *  실기기 제보: "동네도 창 떨림" (dg_my8elcoq) · "커뮤니티.창 떨림" (dg_my8ekuy2)
 *               "채팅방조 창 떨림" (dg_my8g3f4u)
 *
 *  원인 (Playwright 실측 · probe/jitter_deep_before.json):
 *    · 프레즌스 하트비트(2초)·pushPresence(4틱) → backend "state" 이벤트 → scheduleRender → renderLive()
 *      → 현재 화면 전체를 매번 다시 그림:
 *        - 동네: HL.render() 가 #hl-* 7개 컨테이너 innerHTML 을 "똑같은 문자열"로 재대입 (44회 중 34회 SAME)
 *        - 커뮤니티: #friends-list · #cc-list 동일 문자열 재대입 + renderChatCommunityList() 가
 *          #cc-count · #cc-sort-btn 을 #cc-row-tools → #cc-sec-tools 로 매 렌더마다 두 번씩 이동(핑퐁)
 *        - 채팅방: renderChat() 가 메시지 목록을 같은 내용으로 재대입 → 스크롤·포커스 튐
 *        - 헤더/보조: renderHeader·renderHeaderBadges 가 같은 textContent 를 매초 재대입
 *        - community_spam_v43113 syncBanner() 700ms 마다 동일 data-* 속성 재대입
 *    · 결과: MutationObserver 3초 68~86건 · 프레임 내 잦은 리페인트 → 사용자에게는 "창 떨림"
 *
 *  해법 (원본 무수정 · 프로토타입 단위 무해 가드):
 *    ① innerHTML — 직전에 같은 문자열을 넣었고 자식이 남아 있으면 대입 자체를 스킵 (동일 내용 재파괴 0)
 *    ② textContent — 이미 같은 텍스트(자식 0 또는 텍스트노드 1개)면 스킵
 *    ③ setAttribute / removeAttribute — 현재 값과 같으면 스킵
 *    ④ classList.add/remove/toggle — 변화가 없으면 스킵
 *    ⑤ HTMLElement.hidden — 현재 상태와 같으면 스킵
 *    ⑥ appendChild / insertBefore — 이미 그 자리에 있으면 스킵(+ #cc-count/#cc-sort-btn 핑퐁 이동 차단)
 *  → 화면 내용이 실제로 바뀔 때만 DOM 이 변한다. (내용이 다르면 100% 정상 반영)
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__domStabilityV43114) return;
  window.__domStabilityV43114 = true;
  var STATS = { ihSkip: 0, tcSkip: 0, attrSkip: 0, clsSkip: 0, hiddenSkip: 0, moveSkip: 0, ccMoveSkip: 0, dataSkip: 0, propSkip: 0, paceSkip: 0 };
  try { window.__DOMSTAB114 = STATS; } catch (e) {}

  var hasProto = typeof Element !== "undefined" && Element.prototype;

  /* ① innerHTML — 같은 문자열 재대입 스킵 (자식이 비워졌으면 다시 넣는다) */
  try {
    if (hasProto && Element.prototype.hasOwnProperty("innerHTML")) {
      var ihDesc = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
      if (ihDesc && ihDesc.set) {
        var lastIH = new WeakMap();
        Object.defineProperty(Element.prototype, "innerHTML", {
          configurable: true,
          enumerable: ihDesc.enumerable,
          get: ihDesc.get,
          set: function (v) {
            var s = String(v);
            var prev = lastIH.get(this);
            if (prev === s) {
              if (s === "") {
                if (this.childNodes.length === 0) { STATS.ihSkip++; return; }
              } else if (this.childNodes.length > 0) {
                STATS.ihSkip++; return;
              }
            }
            lastIH.set(this, s);
            return ihDesc.set.call(this, v);
          }
        });
      }
    }
  } catch (e) {}

  /* ② textContent — 이미 같은 텍스트면 스킵 */
  try {
    if (hasProto && Node.prototype.hasOwnProperty("textContent")) {
      var tcDesc = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
      if (tcDesc && tcDesc.set) {
        var lastPaceKey = new WeakMap();
        Object.defineProperty(Node.prototype, "textContent", {
          configurable: true,
          enumerable: tcDesc.enumerable,
          get: tcDesc.get,
          set: function (v) {
            var s = v == null ? "" : String(v);
            /* 장부 페이스 한 줄(#lg-pace-line): 24시간 목표 페이스(expected)가 매초 1원씩 바뀌어 매 렌더 textContent 가 바뀐다.
             *  표시는 1,000원·1% 단위로 반올림해 흔들림 제거 — 값이 실제로 달라지면(현재 수입) 즉시 반영. */
            try {
              var host = (this.nodeType === 3 ? this.parentElement : this);
              if (host && host.id === "lg-pace-line") {
                var key = s.replace(/(목표(?:보다)?\s*)([\d,]+)원/g, function (m, p, n) { return p + (Math.round(parseInt(n.replace(/,/g, ""), 10) / 1000) * 1000) + "원"; })
                           .replace(/(\d+)% 경과/, function (m, n) { return Math.round(parseInt(n, 10) / 10) * 10 + "% 경과"; });
                if (lastPaceKey.get(host) === key) { STATS.paceSkip++; return; }
                lastPaceKey.set(host, key);
              }
            } catch (e) {}
            var cn = this.childNodes;
            if (cn) {
              if (cn.length === 0) { if (s === "") { STATS.tcSkip++; return; } }
              else if (cn.length === 1 && cn[0].nodeType === 3 && cn[0].nodeValue === s) { STATS.tcSkip++; return; }
            }
            return tcDesc.set.call(this, v);
          }
        });
      }
    }
  } catch (e) {}

  /* ③ setAttribute / removeAttribute — 같은 값이면 스킵 */
  try {
    if (hasProto) {
      var _sa = Element.prototype.setAttribute;
      if (_sa) {
        Element.prototype.setAttribute = function (name, value) {
          var v = String(value);
          try { if (this.getAttribute(name) === v) { STATS.attrSkip++; return; } } catch (e) {}
          return _sa.call(this, name, v);
        };
      }
      var _ra = Element.prototype.removeAttribute;
      if (_ra) {
        Element.prototype.removeAttribute = function (name) {
          try { if (!this.hasAttribute(name)) { STATS.attrSkip++; return; } } catch (e) {}
          return _ra.call(this, name);
        };
      }
    }
  } catch (e) {}

  /* ④ classList.add / remove / toggle — 변화 없으면 스킵 */
  try {
    if (typeof DOMTokenList !== "undefined" && DOMTokenList.prototype) {
      var _add = DOMTokenList.prototype.add;
      var _rem = DOMTokenList.prototype.remove;
      var _tog = DOMTokenList.prototype.toggle;
      if (_add) DOMTokenList.prototype.add = function () {
        var a = arguments, changed = false;
        for (var i = 0; i < a.length; i++) { if (!this.contains(a[i])) { changed = true; break; } }
        if (!changed) { STATS.clsSkip++; return; }
        return _add.apply(this, a);
      };
      if (_rem) DOMTokenList.prototype.remove = function () {
        var a = arguments, changed = false;
        for (var i = 0; i < a.length; i++) { if (this.contains(a[i])) { changed = true; break; } }
        if (!changed) { STATS.clsSkip++; return; }
        return _rem.apply(this, a);
      };
      if (_tog) DOMTokenList.prototype.toggle = function (token, force) {
        var has = this.contains(token);
        var want = force === undefined ? !has : !!force;
        if (has === want) { STATS.clsSkip++; return want; }
        return _tog.apply(this, arguments);
      };
    }
  } catch (e) {}

  /* ⑤ element.hidden — 같은 상태면 스킵 */
  try {
    if (typeof HTMLElement !== "undefined" && HTMLElement.prototype.hasOwnProperty("hidden")) {
      var hdDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "hidden");
      if (hdDesc && hdDesc.set) {
        Object.defineProperty(HTMLElement.prototype, "hidden", {
          configurable: true,
          enumerable: hdDesc.enumerable,
          get: hdDesc.get,
          set: function (v) {
            var b = !!v;
            try { if (this.hasAttribute("hidden") === b) { STATS.hiddenSkip++; return; } } catch (e) {}
            return hdDesc.set.call(this, v);
          }
        });
      }
    }
  } catch (e) {}

  /* ⑤-B dataset.* — 같은 값 재대입 스킵 (DOMStringMap setter 는 setAttribute 래퍼를 우회하므로 Proxy 로 감싼다) */
  try {
    if (typeof HTMLElement !== "undefined" && HTMLElement.prototype.hasOwnProperty("dataset")) {
      var dsDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "dataset");
      if (dsDesc && dsDesc.get) {
        var dsProxy = new WeakMap();
        Object.defineProperty(HTMLElement.prototype, "dataset", {
          configurable: true,
          enumerable: dsDesc.enumerable,
          get: function () {
            var real = dsDesc.get.call(this);
            if (!real) return real;
            var p = dsProxy.get(real);
            if (!p) {
              p = new Proxy(real, {
                set: function (target, prop, value) {
                  try {
                    if (typeof prop === "string") {
                      var cur = target[prop];
                      if (cur !== undefined && cur === String(value)) { STATS.dataSkip++; return true; }
                    }
                  } catch (e) {}
                  target[prop] = value;
                  return true;
                },
                deleteProperty: function (target, prop) {
                  try { if (!(prop in target)) { STATS.dataSkip++; return true; } } catch (e) {}
                  return delete target[prop];
                }
              });
              dsProxy.set(real, p);
            }
            return p;
          }
        });
      }
    }
  } catch (e) {}

  /* ⑤-B2 className — 같은 문자열 재대입 스킵 (mw-dust 등이 매 렌더 className 을 직접 대입) */
  try {
    if (hasProto && Element.prototype.hasOwnProperty("className")) {
      var cnDesc = Object.getOwnPropertyDescriptor(Element.prototype, "className");
      if (cnDesc && cnDesc.set) {
        Object.defineProperty(Element.prototype, "className", {
          configurable: true,
          enumerable: cnDesc.enumerable,
          get: cnDesc.get,
          set: function (v) {
            var s = String(v == null ? "" : v);
            try { if (cnDesc.get.call(this) === s) { STATS.clsSkip++; return; } } catch (e) {}
            return cnDesc.set.call(this, v);
          }
        });
      }
    }
  } catch (e) {}

  /* ⑤-C 반사(reflected) 프로퍼티 — 같은 값이면 스킵 */
  function guardProp(proto, prop) {
    try {
      if (!proto || !Object.prototype.hasOwnProperty.call(proto, prop)) return;
      var d = Object.getOwnPropertyDescriptor(proto, prop);
      if (!d || !d.set || !d.configurable) return;
      Object.defineProperty(proto, prop, {
        configurable: true,
        enumerable: d.enumerable,
        get: d.get,
        set: function (v) {
          var same = false;
          try {
            var cur = d.get.call(this);
            if (typeof cur === "string") same = (cur === String(v == null ? "" : v));
            else if (typeof cur === "boolean") same = (cur === !!v);
            else if (typeof cur === "number") same = (cur === +v);
          } catch (e) {}
          if (same) { STATS.propSkip++; return; }
          return d.set.call(this, v);
        }
      });
    } catch (e) {}
  }
  try {
    if (typeof HTMLElement !== "undefined") {
      guardProp(HTMLElement.prototype, "title");
      guardProp(HTMLElement.prototype, "lang");
      guardProp(HTMLElement.prototype, "dir");
    }
    if (typeof HTMLInputElement !== "undefined") { guardProp(HTMLInputElement.prototype, "placeholder"); guardProp(HTMLInputElement.prototype, "disabled"); guardProp(HTMLInputElement.prototype, "value"); }
    if (typeof HTMLTextAreaElement !== "undefined") { guardProp(HTMLTextAreaElement.prototype, "placeholder"); guardProp(HTMLTextAreaElement.prototype, "disabled"); guardProp(HTMLTextAreaElement.prototype, "value"); }
    if (typeof HTMLButtonElement !== "undefined") { guardProp(HTMLButtonElement.prototype, "disabled"); }
    if (typeof HTMLSelectElement !== "undefined") { guardProp(HTMLSelectElement.prototype, "disabled"); }
    if (typeof HTMLOptionElement !== "undefined") { guardProp(HTMLOptionElement.prototype, "disabled"); }
    if (typeof HTMLImageElement !== "undefined") { guardProp(HTMLImageElement.prototype, "src"); guardProp(HTMLImageElement.prototype, "alt"); }
  } catch (e) {}

  /* ⑥ appendChild / insertBefore — 제자리 재이동 스킵 + #cc-count/#cc-sort-btn 핑퐁 차단 */
  try {
    if (hasProto) {
      var CC_IDS = { "cc-count": 1, "cc-sort-btn": 1 };
      var _ac = Node.prototype.appendChild;
      if (_ac) Node.prototype.appendChild = function (child) {
        if (child && child.parentNode === this && child === this.lastChild) { STATS.moveSkip++; return child; }
        if (child && CC_IDS[child.id] && this.id === "cc-row-tools" && document.getElementById("cc-sec-tools")) {
          /* renderChatCommunityList: row-tools → sec-tools 로 곧바로 다시 옮기는 죽은 이동 (v4.3.101 잔재) */
          STATS.ccMoveSkip++; return child;
        }
        return _ac.call(this, child);
      };
      var _ib = Node.prototype.insertBefore;
      if (_ib) Node.prototype.insertBefore = function (child, ref) {
        if (child && child.parentNode === this && child.nextSibling === ref) { STATS.moveSkip++; return child; }
        if (child && CC_IDS[child.id] && this.id === "cc-row-tools" && document.getElementById("cc-sec-tools")) {
          STATS.ccMoveSkip++; return child;
        }
        return _ib.call(this, child, ref);
      };
    }
  } catch (e) {}
})();
