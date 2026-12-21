/* Leaflet 지도 (v3) — 친구 라이더 실시간 위치(+상태 배지·속도), 내 위치, 화장실, 단속카메라, 공유 핀, 건물 팁, SOS */
import { esc, initialOf, colorFor } from "./util.js";
import { DEFAULT_CENTER } from "./sample.js";
import { motionOfMember, TIP_CAT } from "./v3.js";

const L = () => window.L;

const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTR = "&copy; OpenStreetMap";

export function kakaoMapLink(lat, lng, name) {
  return `https://map.kakao.com/link/to/${encodeURIComponent(name || "목적지")},${lat},${lng}`;
}
export function kakaoViewLink(lat, lng, name) {
  return `https://map.kakao.com/link/map/${encodeURIComponent(name || "위치")},${lat},${lng}`;
}
export function naverMapLink(lat, lng, name) {
  return `https://map.naver.com/v5/search/${encodeURIComponent(name || "위치")}?c=${lng},${lat},16,0,0,0,dh`;
}

function riderIcon(member, isMe) {
  if (isMe) {
    const mo = motionOfMember({ ...member, me: true });
    return L().divIcon({
      className: "", iconSize: [150, 86], iconAnchor: [75, 62],
      html: `<div class="mk-me-wrap"><div class="mk-me-pulse"></div><div class="mk mk-me">${esc(initialOf(member.name))}</div><div class="mk-me-tag">나 · ${mo.emoji} ${esc(mo.label)} ${mo.speed}km/h</div></div>`,
    });
  }
  const color = member.color || colorFor(member.name || member.id);
  const mo = motionOfMember(member);
  return L().divIcon({
    className: "", iconSize: [176, 94], iconAnchor: [88, 68],
    html: `<div class="mk-friend-wrap"><div class="mk-status mk-st-${mo.cls}">${mo.emoji} ${esc(mo.label)} · ${mo.speed}km/h</div><div class="mk mk-friend" style="background:${esc(color)}">${esc(initialOf(member.name))}</div><div class="mk-name">${esc(member.name || "라이더")}</div></div>`,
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
    className: "", iconSize: [32, 32], iconAnchor: [16, 16],
    html: `<div class="mk mk-rest ${esc(status)}"><span>WC</span></div>`,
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

export function createMapView({ onRestroomClick, onPinClick, onGeofenceClick, onTipClick, onSosClick } = {}) {
  let map = null;
  let riderLayer, restLayer, camLayer, pinLayer, meLayer, geoLayer, tipLayer, sosLayer;
  const riderMarks = new Map(); // id -> {marker, sig}
  const restMarks = new Map();
  const pinMarks = new Map();
  const geoMarks = new Map(); // id -> {marker, circle, sig}
  const tipMarks = new Map();
  const sosMarks = new Map();
  let camDrawn = false;
  let lastMe = null;   

  function init(elId = "map") {
    if (map) return map;
    map = L().map(elId, {
      center: DEFAULT_CENTER,
      zoom: 15,
      zoomControl: false,
      attributionControl: true,
    });
    L().tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTR }).addTo(map);
    geoLayer = L().layerGroup().addTo(map);
    pinLayer = L().layerGroup().addTo(map);
    restLayer = L().layerGroup().addTo(map);
    camLayer = L().layerGroup().addTo(map);
    riderLayer = L().layerGroup().addTo(map);
    meLayer = L().layerGroup().addTo(map);
    tipLayer = L().layerGroup().addTo(map);
    sosLayer = L().layerGroup().addTo(map);
    map.attributionControl.setPrefix(false);
    return map;
  }

  function render({ members = [], restrooms = [], cameras = [], pins = [], geofences = [], tips = [], sosList = [], showCameras = true, myPos = null } = {}) {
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
    members.forEach((m) => {
      const lat = m.me && myPos ? myPos.lat : m.lat;
      const lng = m.me && myPos ? myPos.lng : m.lng;
      if (lat == null || lng == null) return;
      if (!m.me && !m.online && m.online !== undefined) return; // 오프라인 친구는 지도에서 숨김
      const id = m.id || m.from;
      seen.add(id);
      const isMe = !!m.me;
      const mo = motionOfMember(m);
      const sig = JSON.stringify([Math.round(lat * 1e5), Math.round(lng * 1e5), !!m.tripActive, Math.round(m.speed || 0), mo.mode, m.name, isMe]);
      let rec = riderMarks.get(id);
      if (!rec) {
        const layer = isMe ? meLayer : riderLayer;
        const mk = L().marker([lat, lng], { icon: riderIcon(m, isMe), zIndexOffset: isMe ? 1200 : 700, keyboard: false });
        mk.addTo(layer);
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

    // ── 단속카메라 ──
    if (!camDrawn) {
      cameras.forEach((c) => {
        const mk = L().marker([c.lat, c.lng], { icon: camIcon(), zIndexOffset: 100, keyboard: false });
        const typeTxt = c.type === "rear" ? "후면 단속" : c.type === "section" ? "구간 단속" : "전면 단속";
        mk.bindPopup(`<b>${esc(c.name)}</b><br>${typeTxt} · 제한 ${c.limit}km/h`);
        mk.addTo(camLayer);
      });
      camDrawn = true;
    }
    if (showCameras) camLayer.addTo(map); else map.removeLayer(camLayer);
  }

  function focusMe(lat, lng, zoom) {
    if (!map) return;
    map.setView([lat, lng], zoom || Math.max(map.getZoom(), 16), { animate: true });
  }
  function focusPin(id) {
    const rec = pinMarks.get(id);
    if (!rec) return false;
    const ll = rec.marker.getLatLng();
    map.setView([ll.lat, ll.lng], Math.max(map.getZoom(), 16), { animate: true });
    setTimeout(() => rec.marker.openPopup(), 350);
    return true;
  }
  function focusGeofence(id) {
    const rec = geoMarks.get(id);
    if (!rec) return false;
    const ll = rec.marker.getLatLng();
    map.setView([ll.lat, ll.lng], Math.max(map.getZoom(), 17), { animate: true });
    return true;
  }
  function center() {
    if (!map) return null;
    const c = map.getCenter();
    return { lat: c.lat, lng: c.lng };
  }
  function fitPoints(points) {
    if (!map || !points || points.length < 2) return;
    try { map.fitBounds(points, { padding: [50, 50], maxZoom: 16 }); } catch (e) { /* ignore */ }
  }
  function setView(lat, lng, zoom = 14) { if (map) map.setView([lat, lng], zoom); }
  function focusAt(lat, lng, zoom = 16) { if (map && lat != null && lng != null) map.setView([lat, lng], zoom, { animate: true }); }
  function invalidate() { if (map) setTimeout(() => map.invalidateSize(), 60); }

  return { init, render, focusMe, focusPin, focusGeofence, focusAt, center, fitPoints, setView, invalidate, get map() { return map; }, get lastMe() { return lastMe; } };
}

/* 미니 지도 — 핀/화장실 위치 선택 */
export function createMiniMap(elId, { lat, lng, onPick, color = "#E5B935" } = {}) {
  const start = [typeof lat === "number" ? lat : DEFAULT_CENTER[0], typeof lng === "number" ? lng : DEFAULT_CENTER[1]];
  const map = L().map(elId, { center: start, zoom: 16, zoomControl: false, attributionControl: false });
  L().tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTR }).addTo(map);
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
