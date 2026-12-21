/* 맥시멈 라이더 서비스워커 v12 (v4.0.6) — 구버전 캐시 영구 초기화
 *  v4.0.5 는 캐시 우선(cache-first)이라 구버전 map.js(CARTO 타일 = API KEY REQUIRED)·app.js 가
 *  캐시에 남아 덮어쓰기 업데이트 후에도 계속 로드되는 문제가 있었다.
 *  v4.0.6 부터는 코드 자산(HTML·JS·CSS·manifest)은 **Network-First**:
 *    · 항상 네트워크에서 최신본을 받는다(HTTP 캐시도 cache:"no-cache" 로 재검증).
 *    · 오프라인일 때만 Cache Storage 폴백 → 화면은 그대로 열림.
 *    · 이미지·폰트·wasm 등 정적 자산만 캐시 우선.
 *    · 지도 타일(다른 출처)과 실시간 릴레이 API 는 캐시하지 않는다.
 */
const CACHE = "maximum-rider-shell-v12";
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
  "./js/sound.js",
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

/* 코드 자산 판별 — HTML·JS·CSS·manifest 등은 항상 네트워크 최신본 우선 */
function isCodeAsset(url, req) {
  if (req.mode === "navigate") return true;
  const p = url.pathname.toLowerCase();
  return p.endsWith("/") || p.endsWith(".html") || p.endsWith(".htm") || p.endsWith(".js")
    || p.endsWith(".css") || p.endsWith(".webmanifest") || p.endsWith(".json");
}

function putCache(req, res) {
  try {
    if (res && res.ok && res.type === "basic") {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
    }
  } catch (e) { /* ignore */ }
  return res;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // HTTP 캐시를 건너뛰고 항상 최신 자산으로 셸을 채운다(구형 로고·구형 JS 잔재 차단)
      Promise.all(SHELL.map((u) => cache.add(new Request(new URL(u, self.location).href, { cache: "reload" })).catch(() => null)))
    ).then(() => self.skipWaiting())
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

  if (isCodeAsset(url, req)) {
    /* v4.0.6 Network-First: 최신 HTML·JS·CSS 를 먼저 받고(HTTP 캐시 재검증), 오프라인일 때만 캐시 폴백 */
    event.respondWith(
      fetch(new Request(req.url, { cache: "no-cache", credentials: "same-origin" })).then((res) => {
        putCache(req, res);
        return res;
      }).catch(() =>
        caches.match(req, { ignoreSearch: req.mode === "navigate" }).then((cached) => {
          if (cached) return cached;
          if (req.mode === "navigate") return caches.match("./index.html").then((idx) => idx || Response.error());
          return Response.error();
        })
      )
    );
    return;
  }

  /* 이미지·폰트·wasm 등 정적 자산: 캐시 우선 + 없으면 네트워크 */
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => putCache(req, res)).catch(() => Response.error());
    })
  );
});
