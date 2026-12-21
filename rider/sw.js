/* 맥시멈 라이더 서비스워커 v10 — 앱 껍데기만 캐시(오프라인에서도 화면은 열림). 지도 타일·릴레이는 캐시하지 않음. */
const CACHE = "maximum-rider-shell-v10";
const SHELL = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/app.js",
  "./js/v3.js",
  "./js/util.js",
  "./js/geo.js",
  "./js/sample.js",
  "./js/backend.js",
  "./js/realtime.js",
  "./js/call.js",
  "./js/voicefx.js",
  "./js/voicefx-worklet.js",
  "./js/music.js",
  "./js/speaker.js",
  "./js/qr.js",
  "./js/restroom-store.js",
  "./js/restroom-seed.js",
  "./js/map.js",
  "./js/lounge.js",
  "./js/bss-data.js",
  "./js/bike-data.js",
  "./vendor/leaflet/leaflet.js",
  "./vendor/leaflet/leaflet.css",
  "./vendor/noble/secp256k1.js",
  "./vendor/rnnoise/rnnoise.wasm",
  "./vendor/PretendardVariable.woff2",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/favicon-64.png",
  "./icons/apple-touch-icon.png",
  "./icons/logo-hex-128.png",
  "./icons/logo-rider-256.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // 다른 출처(지도 타일 등)와 API 는 그대로 네트워크로 통과
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: req.mode === "navigate" }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => {
        if (req.mode === "navigate") return caches.match("./index.html");
        throw new Error("offline");
      });
    })
  );
});
