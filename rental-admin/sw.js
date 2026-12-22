/* 맥시멈모빌리티 리스·렌탈 통합관리 — 오프라인 껍데기 캐시 (네트워크 우선, 실패 시 캐시) */
var CACHE = 'mm-rental-v321';
var SHELL = ['./', './index.html', './styles.css', './config.js', './calc.js', './api.js', './ocr.js', './app.js', './contract.html', './contract.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL).catch(function () { }); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return; // Apps Script API 등 외부 요청은 건드리지 않음
  if (url.pathname.indexOf('/rental-admin/vendor/') >= 0) return; // 대용량 OCR 엔진은 브라우저 캐시에 맡김
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () { return caches.match(req).then(function (r) { return r || caches.match('./index.html'); }); }));
});
