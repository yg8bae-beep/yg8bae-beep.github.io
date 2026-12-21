/* Leaflet 지도 (v4.0.3) — 친구 라이더 실시간 위치(+상태 배지·속도), 내 위치, 화장실, 안전운행 구간, 주유소/BSS, 공유 핀, 건물 팁, SOS */
import { esc, initialOf, colorFor } from "./util.js";
import { DEFAULT_CENTER } from "./sample.js";
import { motionOfMember, TIP_CAT } from "./v3.js";
import { HAZARD_KIND } from "./bike-data.js";

const L = () => window.L;

/* v4.0.3 타일 — 다크: CartoDB DarkMatter / 라이트: CartoDB Voyager ({r} 레티나 @2x 지원) · 실패 시 OSM 폴백 */
const TILE_DARK = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const TILE_LIGHT = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
const TILE_OSM = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTR = "&copy; OpenStreetMap &copy; CARTO";
const TILE_ATTR_OSM = "&copy; OpenStreetMap";

export function kakaoMapLink(lat, lng, name) {
  return `https://map.kakao.com/link/to/${encodeURIComponent(name || "목적지")},${lat},${lng}`;
}
export function kakaoViewLink(lat, lng, name) {
  return `https://map.kakao.com/link/map/${encodeURIComponent(name || "위치")},${lat},${lng}`;
}
export function naverMapLink(lat, lng, name) {
  return `https://map.naver.com/v5/search/${encodeURIComponent(name || "위치")}?c=${lng},${lat},16,0,0,0,dh`;
}

/* v4.0.4: 말하는 라이더 핀 머리 위 골드 🔊 스피커/음파 말풍선 */
function talkBubbleHTML(speaking) {
  if (!speaking) return "";
  return `<div class="mk-talk" role="img" aria-label="말하는 중"><span class="mk-talk-ico">🔊</span><i class="mk-talk-w w1"></i><i class="mk-talk-w w2"></i></div>`;
}

function riderIcon(member, isMe) {
  const photo = member.photo ? String(member.photo) : "";
  const speaking = !!(member.voice && member.voice.speaking);
  const photoCss = photo ? "background-image:url('" + esc(photo) + "');background-size:cover;background-position:center" : "";
  if (isMe) {
    const mo = motionOfMember({ ...member, me: true });
    return L().divIcon({
      className: "", iconSize: [150, 86], iconAnchor: [75, 62],
      html: `<div class="mk-me-wrap ${speaking ? "talking" : ""}">${talkBubbleHTML(speaking)}<div class="mk-me-pulse"></div><div class="mk mk-me ${photo ? "mk-photo" : ""}" style="${photoCss}">${photo ? "" : esc(initialOf(member.name))}</div><div class="mk-me-tag">나 · ${mo.emoji} ${esc(mo.label)} ${mo.speed}km/h</div></div>`,
    });
  }
  const color = member.color || colorFor(member.name || member.id);
  const mo = motionOfMember(member);
  return L().divIcon({
    className: "", iconSize: [176, 94], iconAnchor: [88, 68],
    html: `<div class="mk-friend-wrap ${speaking ? "talking" : ""}">${talkBubbleHTML(speaking)}<div class="mk-status mk-st-${mo.cls}">${mo.emoji} ${esc(mo.label)} · ${mo.speed}km/h</div><div class="mk mk-friend ${photo ? "mk-photo" : ""}" style="background:${photo ? "#0F1114" : esc(color)};${photoCss}">${photo ? "" : esc(initialOf(member.name))}</div><div class="mk-name">${esc(member.name || "라이더")}</div></div>`,
  });
}

function sosIcon(s) {
  return L().divIcon({
    className: "", iconSize: [80, 78], iconAnchor: [40, 68],
    html: `<div class="mk-sos-wrap"><div class="mk-sos-pulse"></div><div class="mk-sos">🆘</div><span class="mk-sos-name">${esc(s.name || "SOS")}</span></div>`,
  });
}

function tipIcon(t) {
  const cat = TIP_CAT[t.category] || TIP_CAT.other;
  return L().divIcon({
    className: "", iconSize: [54, 54], iconAnchor: [27, 50],
    html: `<div class="mk-tip-wrap"><div class="mk-tip">${cat.emoji}</div><span class="mk-tip-name">${esc((t.place || "건물 팁").slice(0, 12))}</span></div>`,
  });
}

function restIcon(status) {
  return L().divIcon({
    className: "", iconSize: [58, 22], iconAnchor: [29, 11],
    html: `<div class="mk mk-rest ${esc(status)}"><span>🚻 화장실</span></div>`,
  });
}

function camIcon() {
  return L().divIcon({
    className: "", iconSize: [22, 22], iconAnchor: [11, 11],
    html: `<div class="mk mk-cam"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.2"/></svg></div>`,
  });
}

function pinIcon(kind) {
  const label = kind === "pickup" ? "픽업" : kind === "place" ? "위치" : "음식점";
  return L().divIcon({
    className: "", iconSize: [44, 52], iconAnchor: [22, 50],
    html: `<div class="mk-pin mk-pin-${esc(kind || "restaurant")}"><svg width="40" height="48" viewBox="0 0 34 42" style="filter:drop-shadow(0 4px 6px rgba(15,23,42,.35))"><path d="M17 1C8.7 1 2 7.4 2 15.4 2 26 17 40 17 40s15-14 15-24.6C32 7.4 25.3 1 17 1z" fill="currentColor" stroke="#fff" stroke-width="2"/><circle cx="17" cy="15" r="5.6" fill="#fff"/></svg><span class="mk-pin-t">${label}</span></div>`,
  });
}

function geoIcon(f) {
  return L().divIcon({
    className: "", iconSize: [46, 54], iconAnchor: [23, 52],
    html: `<div class="mk-geo"><div class="mk-geo-ico">📌</div><span class="mk-geo-name">${esc(f.name || "관심 장소")}</span></div>`,
  });
}

/* v4.0.1 자동 비율 맞춤(fitBounds) 상수 — 대표님 지시: 로그인 중인 친구들이 항상 한 화면에 알맞게 들어오도록
 * 사용자가 직접 확대/축소/드래그하기 전까지는 노출 인원 기준으로 레벨을 알아서 조절한다. */
const AUTO_FIT_PADDING = [64, 64];
const AUTO_FIT_MAX_ZOOM = 16;
const AUTO_FIT_SINGLE_ZOOM = 15;

export function createMapView({ onRestroomClick, onPinClick, onGeofenceClick, onTipClick, onSosClick, onPlaceClick, onHazardClick, onFriendClick, onAutoFitChange } = {}) {
  let map = null;
  let riderLayer, restLayer, camLayer, pinLayer, meLayer, geoLayer, tipLayer, sosLayer, placeLayer, hazardLayer;
  const riderMarks = new Map(); // id -> {marker, sig}
  const restMarks = new Map();
  const pinMarks = new Map();
  const geoMarks = new Map(); // id -> {marker, circle, sig}
  const tipMarks = new Map();
  const sosMarks = new Map();
  const placeMarks = new Map();
  const hazardMarks = new Map();
  let camDrawn = false;
  let lastMe = null;   

  /* ── 자동 비율 맞춤(fitBounds) 상태 ──
   * autoFit = true  : 노출 중인 라이더(나 + 온라인/위치공유 친구) 전체가 화면에 들어오도록 자동 맞춤
   * autoFit = false : 사용자가 직접 드래그/줌한 수동 모드 — 강제로 이동하지 않는다 (🎯/전체 맞춤으로 복귀 가능)
   * isProgrammaticMove: fitBounds·setView 등 '코드 호출'에 의한 zoomstart/moveend 를 사용자 조작과 구분하는 가드 */
  let autoFit = true;
  let isProgrammaticMove = false;
  let programmaticTimer = null;
  let visiblePoints = []; // 현재 지도에 노출 중인 좌표 [{ id, lat, lng, me }]
  let lastAutoSig = "";
  let fitCount = 0;
  let lastFit = null;

  function beginProgrammaticMove() {
    isProgrammaticMove = true;
    if (programmaticTimer) clearTimeout(programmaticTimer);
    // 애니메이션 종료 이벤트가 오지 않는 경우(뷰 변화 없음 등)에도 잠시 뒤 자동 해제
    programmaticTimer = setTimeout(() => { isProgrammaticMove = false; programmaticTimer = null; }, 1500);
  }
  let userInteracting = false; // 손으로 드래그·핀치 줌하는 중 — 자동 fitBounds 절대 개입 금지
  function onProgrammaticMoveEnd() {
    userInteracting = false;
    if (!isProgrammaticMove) return;
    if (programmaticTimer) clearTimeout(programmaticTimer);
    // 같은 호출에서 동기적으로 이어지는 zoomend/moveend 까지 반영한 뒤 가드 해제
    programmaticTimer = setTimeout(() => { isProgrammaticMove = false; programmaticTimer = null; }, 60);
  }
  function onUserMapMove() {
    if (isProgrammaticMove) return; // fitBounds/setView 등 코드 호출은 사용자 조작이 아님
    userInteracting = true;
    if (!autoFit) return;
    autoFit = false;
    if (onAutoFitChange) { try { onAutoFitChange(false, { reason: "user" }); } catch (e) { /* ignore */ } }
  }
  function programmatic(fn) {
    beginProgrammaticMove();
    try { fn(); } catch (e) { isProgrammaticMove = false; }
  }

  /* ── v4.0.3 타일 레이어: 현재 테마에 맞는 CartoDB 타일, 타일 실패 시 OSM 폴백 ── */
  let tileLayer = null;
  let tileTheme = null;
  let tileFallback = false;
  function useOsmFallback() {
    if (!map || !tileLayer) return;
    try { map.removeLayer(tileLayer); } catch (e) { /* ignore */ }
    const lay = L().tileLayer(TILE_OSM, { maxZoom: 19, attribution: TILE_ATTR_OSM });
    lay.addTo(map);
    tileLayer = lay;
    tileFallback = true;
  }
  function addTileLayer(theme) {
    if (!map) return;
    if (tileLayer) { try { map.removeLayer(tileLayer); } catch (e) { /* ignore */ } }
    const url = theme === "light" ? TILE_LIGHT : TILE_DARK;
    const lay = L().tileLayer(url, {
      maxZoom: 20, subdomains: "abcd", attribution: TILE_ATTR,
      updateWhenZooming: false, updateWhenIdle: true, keepBuffer: 2,
    });
    let errs = 0;
    lay.on("tileerror", () => {
      errs += 1;
      if (errs >= 4 && tileLayer === lay) useOsmFallback();
    });
    lay.addTo(map);
    tileLayer = lay; tileTheme = theme; tileFallback = false;
  }
  function syncTileTheme() {
    if (!map || tileFallback) return;
    const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    if (tileTheme === theme) return;
    addTileLayer(theme);
  }

  function init(elId = "map") {
    if (map) return map;
    map = L().map(elId, {
      center: DEFAULT_CENTER,
      zoom: 15,
      zoomControl: false,
      attributionControl: true,
      // v4.0.3: 60fps 지도 조작감 — 손가락 드래그·핀치 관성과 애니메이션을 부드럽게
      preferCanvas: true,
      inertia: true,
      inertiaDeceleration: 3000,
      inertiaMaxSpeed: 1500,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
      tapTolerance: 15,
    });
    addTileLayer(document.documentElement.dataset.theme === "light" ? "light" : "dark");
    geoLayer = L().layerGroup().addTo(map);
    pinLayer = L().layerGroup().addTo(map);
    restLayer = L().layerGroup().addTo(map);
    camLayer = L().layerGroup().addTo(map);
    placeLayer = L().layerGroup().addTo(map);
    hazardLayer = L().layerGroup().addTo(map);
    riderLayer = L().layerGroup().addTo(map);
    meLayer = L().layerGroup().addTo(map);
    tipLayer = L().layerGroup().addTo(map);
    sosLayer = L().layerGroup().addTo(map);
    map.attributionControl.setPrefix(false);
    // 사용자 직접 조작(드래그·휠/핀치/더블클릭 줌)만 수동 모드로 전환 — 코드 이동은 isProgrammaticMove 가드로 제외
    map.on("dragstart", onUserMapMove);
    map.on("movestart", onUserMapMove);
    map.on("zoomstart", onUserMapMove);
    map.on("moveend", onProgrammaticMoveEnd);
    map.on("zoomend", onProgrammaticMoveEnd);
    return map;
  }

  function render({ members = [], restrooms = [], cameras = [], pins = [], geofences = [], tips = [], sosList = [], hazards = [], places = [], showCameras = true, myPos = null } = {}) {
    if (!map) return;
    // ── 관심 장소(지오펜스) 반경 원 + 핀 ──
    const seenG = new Set();
    (geofences || []).forEach((f) => {
      if (f.lat == null || f.lng == null) return;
      seenG.add(f.id);
      const sig = JSON.stringify([f.lat, f.lng, f.radius, f.name, !!f.alert]);
      let rec = geoMarks.get(f.id);
      if (rec && rec.sig !== sig) {
        rec.marker.remove(); rec.circle.remove(); geoMarks.delete(f.id); rec = null;
      }
      if (!rec) {
        const circle = L().circle([f.lat, f.lng], {
          radius: Math.max(5, f.radius || 10), color: f.alert ? "#E5B935" : "#94A3B8",
          weight: 2, dashArray: "6 5", fillColor: f.alert ? "#E5B935" : "#94A3B8", fillOpacity: 0.14,
        });
        circle.on("click", () => { if (onGeofenceClick) onGeofenceClick(f.id); });
        circle.addTo(geoLayer);
        const mk = L().marker([f.lat, f.lng], { icon: geoIcon(f), zIndexOffset: 850 });
        mk.on("click", () => { if (onGeofenceClick) onGeofenceClick(f.id); });
        mk.addTo(geoLayer);
        rec = { marker: mk, circle, sig };
        geoMarks.set(f.id, rec);
      }
    });
    for (const [id, rec] of geoMarks) {
      if (!seenG.has(id)) { rec.marker.remove(); rec.circle.remove(); geoMarks.delete(id); }
    }
    // ── 라이더 ──
    const seen = new Set();
    const pts = [];
    members.forEach((m) => {
      const lat = m.me && myPos ? myPos.lat : m.lat;
      const lng = m.me && myPos ? myPos.lng : m.lng;
      if (lat == null || lng == null) return;
      if (!m.me && !m.online && m.online !== undefined) return; // 오프라인 친구는 지도에서 숨김
      const id = m.id || m.from;
      seen.add(id);
      const isMe = !!m.me;
      pts.push({ id, lat, lng, me: isMe });
      const mo = motionOfMember(m);
      const sig = JSON.stringify([Math.round(lat * 1e5), Math.round(lng * 1e5), !!m.tripActive, Math.round(m.speed || 0), mo.mode, m.name, isMe, !!(m.voice && m.voice.speaking), m.photo ? String(m.photo).slice(-28) : ""]);
      let rec = riderMarks.get(id);
      if (!rec) {
        const layer = isMe ? meLayer : riderLayer;
        const mk = L().marker([lat, lng], { icon: riderIcon(m, isMe), zIndexOffset: isMe ? 1200 : 700, keyboard: false });
        mk.addTo(layer);
        if (!isMe) mk.on("click", () => { if (onFriendClick) onFriendClick(id, m.name || "라이더"); });
        rec = { marker: mk, sig: "" };
        riderMarks.set(id, rec);
      }
      if (rec.sig !== sig) {
        rec.marker.setIcon(riderIcon(m, isMe));
        rec.marker.bindTooltip(esc(isMe ? `나 · ${mo.emoji} ${mo.label} · ${mo.speed}km/h` : `${m.name} · ${mo.emoji} ${mo.label} · ${mo.speed}km/h`), { direction: "top", offset: [0, -46], className: "rider-tip" });
        rec.sig = sig;
      }
      rec.marker.setLatLng([lat, lng]);
      if (isMe && myPos) lastMe = [lat, lng];
    });
    for (const [id, rec] of riderMarks) {
      if (!seen.has(id)) { rec.marker.remove(); riderMarks.delete(id); }
    }
    visiblePoints = pts; // 자동 비율 맞춤 대상 = 나 + 노출 중인 온라인 친구들

    // ── 공유 핀 ──
    const seenP = new Set();
    (pins || []).forEach((p) => {
      if (p.lat == null || p.lng == null) return;
      seenP.add(p.id);
      let rec = pinMarks.get(p.id);
      if (!rec) {
        const mk = L().marker([p.lat, p.lng], { icon: pinIcon(p.pinKind), zIndexOffset: 900 });
        mk.on("click", () => { if (onPinClick) onPinClick(p.id); });
        mk.addTo(pinLayer);
        rec = { marker: mk };
        pinMarks.set(p.id, rec);
      }
      rec.marker.bindPopup(`<div class="pin-pop"><b>${esc(p.label || "공유 위치")}</b><div class="pin-pop-meta">${esc(p.name || "")}${p.note ? " · " + esc(p.note) : ""}</div><div class="pin-pop-row"><a href="${esc(kakaoMapLink(p.lat, p.lng, p.label))}" target="_blank" rel="noopener">카카오맵 길찾기</a><a href="${esc(naverMapLink(p.lat, p.lng, p.label))}" target="_blank" rel="noopener">네이버지도</a></div></div>`);
    });
    for (const [id, rec] of pinMarks) {
      if (!seenP.has(id)) { rec.marker.remove(); pinMarks.delete(id); }
    }

    // ── 화장실 ──
    const seenR = new Set();
    restrooms.forEach((r) => {
      if (r.lat == null || r.lng == null) return;
      seenR.add(r.id);
      let rec = restMarks.get(r.id);
      if (!rec) {
        const mk = L().marker([r.lat, r.lng], { icon: restIcon(r.status), zIndexOffset: 300 });
        mk.on("click", () => { if (onRestroomClick) onRestroomClick(r.id); });
        mk.addTo(restLayer);
        rec = { marker: mk, sig: "" };
        restMarks.set(r.id, rec);
      }
      if (rec.sig !== r.status) {
        rec.marker.setIcon(restIcon(r.status));
        rec.marker.bindTooltip(esc(r.name), { direction: "top", offset: [0, -14], className: "rest-tip" });
        rec.sig = r.status;
      }
    });
    for (const [id, rec] of restMarks) {
      if (!seenR.has(id)) { rec.marker.remove(); restMarks.delete(id); }
    }

    // ── 건물·뒷문 팁 핀 ──
    const seenT = new Set();
    (tips || []).forEach((t) => {
      if (t.lat == null || t.lng == null) return;
      seenT.add(t.id);
      let rec = tipMarks.get(t.id);
      if (!rec) {
        const mk = L().marker([t.lat, t.lng], { icon: tipIcon(t), zIndexOffset: 600 });
        mk.on("click", () => { if (onTipClick) onTipClick(t.id); });
        mk.addTo(tipLayer);
        rec = { marker: mk, sig: "" };
        tipMarks.set(t.id, rec);
      }
      const sig = JSON.stringify([t.category, t.place]);
      if (rec.sig !== sig) { rec.marker.setIcon(tipIcon(t)); rec.sig = sig; }
    });
    for (const [id, rec] of tipMarks) { if (!seenT.has(id)) { rec.marker.remove(); tipMarks.delete(id); } }

    // ── SOS 긴급 핀 ──
    const seenS = new Set();
    (sosList || []).forEach((s) => {
      if (s.lat == null || s.lng == null) return;
      seenS.add(s.id);
      let rec = sosMarks.get(s.id);
      if (!rec) {
        const mk = L().marker([s.lat, s.lng], { icon: sosIcon(s), zIndexOffset: 1100 });
        mk.on("click", () => { if (onSosClick) onSosClick(s.id); });
        mk.addTo(sosLayer);
        rec = { marker: mk };
        sosMarks.set(s.id, rec);
      }
      rec.marker.setLatLng([s.lat, s.lng]);
    });
    for (const [id, rec] of sosMarks) { if (!seenS.has(id)) { rec.marker.remove(); sosMarks.delete(id); } }

    // ── v4.0.1 당일 현장 돌발 제보 (4시간 자동 소멸) · 친구 지원 요청 핀 ──
    const seenHz = new Set();
    const nowHz = Date.now();
    (hazards || []).forEach((h) => {
      if (h.lat == null || h.lng == null || (h.expiresAt || 0) <= nowHz) return;
      seenHz.add(h.id);
      let rec = hazardMarks.get(h.id);
      const meta = h.kind === "help" ? { emoji: "🆘", label: "지원 요청", cls: "help" } : (HAZARD_KIND[h.kind] || HAZARD_KIND.etc);
      const mins = Math.max(1, Math.ceil(((h.expiresAt || nowHz) - nowHz) / 60000));
      const tag = `${meta.emoji} ${h.note || meta.label} · ${mins >= 60 ? `${Math.floor(mins / 60)}시간` : `${mins}분`} 남음`;
      const icon = L().divIcon({ className: "", iconSize: [180, 82], iconAnchor: [90, 60], html: `<div class="mk-hazard-wrap ${meta.cls || ""}"><div class="mk mk-hazard">${meta.emoji}</div><div class="mk-hazard-tag">${esc(tag)}</div></div>` });
      if (!rec) {
        const mk = L().marker([h.lat, h.lng], { icon, zIndexOffset: 1000 });
        mk.on("click", () => { if (onHazardClick) onHazardClick(h.id); });
        mk.addTo(hazardLayer);
        rec = { marker: mk, sig: "" };
        hazardMarks.set(h.id, rec);
      }
      if (rec.sig !== tag) { rec.marker.setIcon(icon); rec.sig = tag; }
      rec.marker.setLatLng([h.lat, h.lng]);
    });
    for (const [id, rec] of hazardMarks) { if (!seenHz.has(id)) { rec.marker.remove(); hazardMarks.delete(id); } }

    // ── 주유소 휘발유 가격 · 공유 배터리(BSS) 스테이션 — 골드/다크 소형 뱃지 마커 ──
    const seenPl = new Set();
    (places || []).forEach((p) => {
      if (p.lat == null || p.lng == null) return;
      seenPl.add(p.id);
      const isEv = p.kind === "bss";
      const sig = JSON.stringify([p.name, p.badge, p.price || null, isEv, Math.round(p.lat * 1e5), Math.round(p.lng * 1e5)]);
      const nm = String(p.name || (isEv ? "배터리 스테이션" : "주유소"));
      const priceTxt = p.price ? `${Number(p.price).toLocaleString("ko-KR")}원` : "";
      const tagHtml = isEv
        ? `<span class="mp-ico">🔋</span><b>${esc(nm.slice(0, 11))}</b>${p.badge ? `<em>${esc(p.badge)}</em>` : ""}`
        : (priceTxt ? `<span class="mp-ico">⛽</span><b>${esc(priceTxt)}</b>` : `<span class="mp-ico">⛽</span><b>${esc(nm.slice(0, 9))}</b>`);
      const icon = L().divIcon({
        className: "", iconSize: [150, 40], iconAnchor: [75, 38],
        html: `<div class="mk-place-wrap ${isEv ? "ev" : "fuel"}"><div class="mk-place-tag">${tagHtml}</div></div>`,
      });
      let rec = placeMarks.get(p.id);
      if (!rec) {
        const mk = L().marker([p.lat, p.lng], { icon, zIndexOffset: 500, keyboard: false });
        mk.on("click", () => { if (onPlaceClick) onPlaceClick(p.id); });
        mk.addTo(placeLayer);
        rec = { marker: mk, sig: "" };
        placeMarks.set(p.id, rec);
      }
      if (rec.sig !== sig) {
        rec.marker.setIcon(icon);
        rec.marker.bindTooltip(esc(priceTxt ? `${nm} · ${priceTxt}` : `${nm}${p.badge ? " · " + p.badge : ""}`), { direction: "top", offset: [0, -30], className: "rider-tip" });
        rec.sig = sig;
      }
      rec.marker.setLatLng([p.lat, p.lng]);
    });
    for (const [id, rec] of placeMarks) { if (!seenPl.has(id)) { rec.marker.remove(); placeMarks.delete(id); } }

    // ── 안전운행 구간(고정식 속도 안내) ──
    if (!camDrawn) {
      cameras.forEach((c) => {
        const mk = L().marker([c.lat, c.lng], { icon: camIcon(), zIndexOffset: 100, keyboard: false });
        mk.bindPopup(`<b>${esc(c.name)}</b><br>안전운행 주의 구간 · 제한 ${c.limit}km/h`);
        mk.addTo(camLayer);
      });
      camDrawn = true;
    }
    if (showCameras) camLayer.addTo(map); else map.removeLayer(camLayer);

    // ── 자동 비율 맞춤: 사용자가 직접 조작하기 전까지 노출 인원 기준으로 알아서 확대/축소
    //    (손가락으로 드래그·줌하는 중에는 절대 끼어들지 않는다) ──
    if (autoFit && !userInteracting) applyAutoFit();
  }

  function autoSigOf(pts) {
    if (!pts.length) return "";
    const size = map ? map.getSize() : { x: 0, y: 0 };
    if (pts.length === 1) return `1|${pts[0].id}|${pts[0].lat.toFixed(4)}|${pts[0].lng.toFixed(4)}|${size.x}x${size.y}`;
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    for (const p of pts) {
      if (p.lat < minLat) minLat = p.lat; if (p.lat > maxLat) maxLat = p.lat;
      if (p.lng < minLng) minLng = p.lng; if (p.lng > maxLng) maxLng = p.lng;
    }
    const ids = pts.map((p) => p.id).sort().join(",");
    // 중심·범위는 약 100m 단위로 반올림 — 실시간/데모 틱마다 미세하게 흔들리며 재맞춤하지 않게
    return `${pts.length}|${((minLat + maxLat) / 2).toFixed(3)}|${((minLng + maxLng) / 2).toFixed(3)}|${(maxLat - minLat).toFixed(3)}|${(maxLng - minLng).toFixed(3)}|${ids}|${size.x}x${size.y}`;
  }

  /* 내 위치 + 노출 중인 친구들의 바운딩 박스로 fitBounds.
   * 친구가 0명이면 내 위치 중심 zoom 15, 1명 이상이면 padding [64,64]·maxZoom 16 으로 전체가 들어오게 맞춘다. */
  function applyAutoFit({ force = false, animate = true } = {}) {
    if (!map) return false;
    if (userInteracting && !force) return false;
    const pts = visiblePoints;
    if (!pts.length) return false;
    const sig = autoSigOf(pts);
    if (!force && sig === lastAutoSig) return false;
    const Lf = L();
    let targetZoom = AUTO_FIT_SINGLE_ZOOM;
    let center = { lat: pts[0].lat, lng: pts[0].lng };
    let bounds = null;
    if (pts.length === 1) {
      programmatic(() => map.setView([pts[0].lat, pts[0].lng], AUTO_FIT_SINGLE_ZOOM, { animate }));
    } else {
      bounds = Lf.latLngBounds(pts.map((p) => [p.lat, p.lng]));
      try {
        const padPoint = Lf.point(AUTO_FIT_PADDING[0] + AUTO_FIT_PADDING[1], AUTO_FIT_PADDING[0] + AUTO_FIT_PADDING[1]);
        targetZoom = Math.min(AUTO_FIT_MAX_ZOOM, map.getBoundsZoom(bounds, false, padPoint));
      } catch (e) { targetZoom = AUTO_FIT_MAX_ZOOM; }
      programmatic(() => map.fitBounds(bounds, { padding: AUTO_FIT_PADDING, maxZoom: AUTO_FIT_MAX_ZOOM, animate }));
      const c = map.getCenter();
      center = { lat: c.lat, lng: c.lng };
    }
    lastAutoSig = sig;
    fitCount += 1;
    lastFit = {
      at: Date.now(), count: pts.length, targetZoom, zoom: map.getZoom(), center,
      single: pts.length === 1,
      bounds: bounds ? { south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() } : null,
    };
    return true;
  }

  /* 🎯/전체 맞춤: 수동 모드였더라도 자동 맞춤 모드로 복귀해 방 전체를 한 화면에 맞춘다. */
  function fitAll({ animate = true } = {}) {
    if (!map) return false;
    const wasManual = !autoFit;
    autoFit = true;
    const fitted = applyAutoFit({ force: true, animate });
    if (onAutoFitChange) { try { onAutoFitChange(true, { resumed: wasManual, fitted }); } catch (e) { /* ignore */ } }
    return fitted;
  }

  function focusMe(lat, lng, zoom) {
    if (!map) return;
    programmatic(() => map.setView([lat, lng], zoom || Math.max(map.getZoom(), 16), { animate: true }));
  }
  function focusPin(id) {
    const rec = pinMarks.get(id);
    if (!rec) return false;
    const ll = rec.marker.getLatLng();
    programmatic(() => map.setView([ll.lat, ll.lng], Math.max(map.getZoom(), 16), { animate: true }));
    setTimeout(() => rec.marker.openPopup(), 350);
    return true;
  }
  function focusGeofence(id) {
    const rec = geoMarks.get(id);
    if (!rec) return false;
    const ll = rec.marker.getLatLng();
    programmatic(() => map.setView([ll.lat, ll.lng], Math.max(map.getZoom(), 17), { animate: true }));
    return true;
  }
  function center() {
    if (!map) return null;
    const c = map.getCenter();
    return { lat: c.lat, lng: c.lng };
  }
  function fitPoints(points) {
    if (!map || !points || points.length < 2) return;
    programmatic(() => map.fitBounds(points, { padding: AUTO_FIT_PADDING, maxZoom: AUTO_FIT_MAX_ZOOM }));
  }
  function setView(lat, lng, zoom = 14) { if (map) programmatic(() => map.setView([lat, lng], zoom)); }
  function focusAt(lat, lng, zoom = 16) { if (map && lat != null && lng != null) programmatic(() => map.setView([lat, lng], zoom, { animate: true })); }
  function invalidate() {
    if (!map) return;
    setTimeout(() => {
      map.invalidateSize();
      // 화면이 보이기 시작해 지도 크기가 잡히면 자동 모드일 때 현재 인원 기준으로 다시 맞춘다
      if (autoFit && !userInteracting) { lastAutoSig = ""; applyAutoFit({ animate: false }); }
    }, 60);
  }

  function fitInfo() {
    if (!map) return { auto: autoFit, zoom: null, center: null, count: visiblePoints.length, fitCount, points: [], viewBounds: null, bounds: null };
    const c = map.getCenter();
    const vb = map.getBounds();
    let bounds = null;
    if (visiblePoints.length >= 2) {
      const b = L().latLngBounds(visiblePoints.map((p) => [p.lat, p.lng]));
      bounds = { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() };
    }
    return {
      auto: autoFit,
      zoom: map.getZoom(),
      center: { lat: c.lat, lng: c.lng },
      count: visiblePoints.length,
      points: visiblePoints.map((p) => ({ id: p.id, me: !!p.me, lat: p.lat, lng: p.lng })),
      bounds,
      viewBounds: { south: vb.getSouth(), west: vb.getWest(), north: vb.getNorth(), east: vb.getEast() },
      fitCount,
      programmatic: isProgrammaticMove,
      lastFit: lastFit ? { ...lastFit } : null,
    };
  }

  return {
    init, render, focusMe, focusPin, focusGeofence, focusAt, center, fitPoints, setView, invalidate,
    fitAll, resumeAutoFit: fitAll, applyAutoFit, fitInfo, syncTileTheme,
    get autoFit() { return autoFit; }, get map() { return map; }, get lastMe() { return lastMe; },
  };
}

/* 미니 지도 — 핀/화장실 위치 선택 */
export function createMiniMap(elId, { lat, lng, onPick, color = "#E5B935" } = {}) {
  const start = [typeof lat === "number" ? lat : DEFAULT_CENTER[0], typeof lng === "number" ? lng : DEFAULT_CENTER[1]];
  const map = L().map(elId, { center: start, zoom: 16, zoomControl: false, attributionControl: false, preferCanvas: true, fadeAnimation: false, markerZoomAnimation: false });
  const miniUrl = document.documentElement.dataset.theme === "light" ? TILE_LIGHT : TILE_DARK;
  L().tileLayer(miniUrl, { maxZoom: 20, subdomains: "abcd", attribution: TILE_ATTR }).addTo(map);
  const pin = L().divIcon({
    className: "", iconSize: [34, 42], iconAnchor: [17, 42],
    html: `<svg width="34" height="42" viewBox="0 0 24 30" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,.45))"><path d="M12 1C6 1 1.5 5.6 1.5 11.3 1.5 19 12 29 12 29s10.5-10 10.5-17.7C22.5 5.6 18 1 12 1z" fill="${color}" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="11.3" r="4.2" fill="#fff"/></svg>`,
  });
  const marker = L().marker(start, { draggable: true, icon: pin }).addTo(map);
  let pos = { lat: start[0], lng: start[1] };
  function pick() {
    const ll = marker.getLatLng();
    pos = { lat: ll.lat, lng: ll.lng };
    if (onPick) onPick(pos);
  }
  marker.on("dragend", pick);
  map.on("click", (e) => { marker.setLatLng(e.latlng); pick(); });
  setTimeout(() => map.invalidateSize(), 120);
  return {
    getPos: () => pos,
    setPos: (la, ln) => { pos = { lat: la, lng: ln }; marker.setLatLng([la, ln]); map.setView([la, ln]); },
    invalidate: () => map.invalidateSize(),
    destroy: () => { try { map.remove(); } catch (e) { /* ignore */ } },
  };
}
