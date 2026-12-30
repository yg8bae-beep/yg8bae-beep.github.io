/* ═══════════════════════════════════════════════════════════════════════════════
 * play_banner_hotfix_v43120.js — v4.3.119 라이브에 "1분 웹 핫픽스"로 바로 얹는 초소형 드롭인
 *   #81615 · #81625 "업데이트가 계속 충돌난다고함" →
 *   상단 새 버전 배너를 누르면 외부 GitHub APK 가 아니라 Play 스토어(업데이트)로 보낸다.
 *
 *   · Play 설치본(AndroidRider.isPlayInstall()===true / getInstallSource()==="play") → Play 스토어
 *   · 직접 APK 설치본(isPlayInstall()===false / getInstallSource()==="sideload") → GitHub APK
 *   · 구 APK(브리지 없음 · 판별 불가) → 기본 Play 스토어 우선(서명 충돌 유발 0)
 *   · app.js 는 건드리지 않는다. MutationObserver 로 #apk-update-banner 가 붙는 순간
 *     내용·클릭 핸들러를 교체(복제 후 replaceWith — 기존 리스너 제거).
 *   · 노출(검증용): window.__MR_PLAY_BANNER_HOTFIX = { upgrade, target, source, playUrl, apkUrl }
 * ═══════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.__MR_PLAY_BANNER_HOTFIX) return;

  var PLAY_APP_URL = "https://play.google.com/store/apps/details?id=com.maximummobility.rider";
  var APK_URL = "https://yg8bae-beep.github.io/rider/maximum-rider-v4.3.119.apk";

  function isPlay() {
    try {
      var n = window.AndroidRider;
      if (n) {
        if (typeof n.isPlayInstall === "function") return !!n.isPlayInstall();
        if (typeof n.getInstallSource === "function") {
          var s = String(n.getInstallSource() || "").toLowerCase();
          if (s === "sideload" || s === "direct") return false;
          if (s === "play") return true;
        }
      }
    } catch (e) { /* ignore */ }
    return true; /* 판별 불가(구 APK) → Play 스토어 우선 */
  }

  function target() { return isPlay() ? PLAY_APP_URL : APK_URL; }

  function openUrl(url) {
    try {
      var nat = window.AndroidRider;
      if (nat && typeof nat.openExternalUrl === "function" && nat.openExternalUrl(url)) return true;
    } catch (e) { /* ignore */ }
    try { window.open(url, "_blank"); } catch (e2) { /* ignore */ }
    return false;
  }

  function upgrade(el) {
    if (!el || el.dataset.hotfixPlay === "1") return false;
    var src = isPlay() ? "play" : "sideload";
    var url = target();
    var sub = "";
    try { sub = (el.querySelector("span") || {}).textContent || ""; } catch (e) { /* ignore */ }

    var box = el.cloneNode(false); /* 기존 click/keydown 리스너 제거용 복제 */
    box.dataset.hotfixPlay = "1";
    box.dataset.updSource = src;
    box.dataset.updUrl = url;

    var wrap = document.createElement("div");
    wrap.style.minWidth = "0";
    wrap.style.flex = "1 1 auto";
    var b = document.createElement("b");
    b.textContent = src === "sideload" ? "새 APK 업데이트가 필요해요" : "Play 스토어에서 업데이트해요";
    var sp = document.createElement("span");
    sp.textContent = sub;
    wrap.appendChild(b); wrap.appendChild(sp);
    var em = document.createElement("em");
    em.textContent = src === "sideload" ? "받기" : "업데이트";
    box.appendChild(wrap); box.appendChild(em);

    var go = function () { openUrl(url); };
    box.addEventListener("click", go);
    box.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") go(); });
    el.replaceWith(box);
    return true;
  }

  function scan() {
    var el = document.getElementById("apk-update-banner");
    if (el) upgrade(el);
  }

  try {
    window.__MR_PLAY_BANNER_HOTFIX = { upgrade: upgrade, target: target, source: function () { return isPlay() ? "play" : "sideload"; }, playUrl: PLAY_APP_URL, apkUrl: APK_URL, scan: scan };
  } catch (e) { /* ignore */ }

  function wire() {
    scan();
    try {
      if (typeof MutationObserver !== "undefined") {
        new MutationObserver(scan).observe(document.body, { childList: true });
      }
      setInterval(scan, 800); /* 안전 점검(배너는 app.js 가 부팅 900ms 후 1회 생성) */
    } catch (e) { /* ignore */ }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire, { once: true });
  else wire();
})();
