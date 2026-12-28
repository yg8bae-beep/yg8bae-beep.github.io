/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.108 (초안) — 시군구(구 단위) 지역방 인덱스
 *  위치: work/pages-repo/rider/js/sigungu-data.js (신규 · sw.js SHELL 등록)
 *
 *  · 정본 데이터 = data/sigungu_kr.min.json (빌드 산출물)
 *      - 공공데이터포털 행정표준코드(5자리 시군구 코드) + rider/data 상점 데이터로 만든 구 중심 좌표
 *      - 초안 seed: draft/data/sigungu_index_seed.json (서울 25구 코드 검증 포함 · 그 외 code는 빌드 시 채움)
 *  · 좌표는 "가장 가까운 구 중심" 근사다(경계 polygon 미사용 · 오차 수 km 가능 · 구 단위 표시 용도).
 *  · 서버에는 구 이름(authorDistrict)만 올려 보낸다 — 정확한 좌표는 업로드하지 않는다.
 * ═══════════════════════════════════════════════════════════════════════════════ */
export const NATIONAL_ROOM = Object.freeze({ id: "all", code: "ALLKRX", kind: "national", label: "전국 잡담방" });

/* 서울 25개 자치구 — 행정표준코드(5자리) 검증 완료분. 전국 표는 sigungu_kr.min.json. */
export const SEOUL_GU_CODE = Object.freeze({
  종로구: "11110", 중구: "11140", 용산구: "11170", 성동구: "11200", 광진구: "11215",
  동대문구: "11230", 중랑구: "11260", 성북구: "11290", 강북구: "11305", 도봉구: "11320",
  노원구: "11350", 은평구: "11380", 서대문구: "11410", 마포구: "11440", 양천구: "11470",
  강서구: "11500", 구로구: "11530", 금천구: "11545", 영등포구: "11560", 동작구: "11590",
  관악구: "11620", 서초구: "11650", 강남구: "11680", 송파구: "11710", 강동구: "11740",
});

/* 시도 중복 구 이름(강서구·중구·동구·서구·남구·북구)은 sidoShort 와 함께 key 를 만든다. */
export function districtKey(it) {
  if (it && it.code) return "d_" + it.code;
  return "d_" + (it.sidoShort || "kr") + "_" + String(it.gu || "").replace(/\s+/g, "");
}

function hav(lat1, lng1, lat2, lng2) {
  const R = 6371, toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad, dLng = (lng2 - lng1) * toRad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export class DistrictIndex {
  constructor(items) {
    this.items = (items || []).map((it) => ({ ...it, key: it.key || districtKey(it) }));
    this.byKey = new Map(this.items.map((it) => [it.key, it]));
    this.byGu = new Map();
    for (const it of this.items) {
      const arr = this.byGu.get(it.gu) || [];
      arr.push(it);
      this.byGu.set(it.gu, arr);
    }
  }
  static async load(url) {
    const res = await fetch(url, { cache: "force-cache" });
    const j = await res.json();
    return new DistrictIndex(j.items || j);
  }
  /* 좌표 → 가장 가까운 구. maxKm 안이어야 인정(도심 밀집 지역 12km · 시 지역 25km). */
  nearest(lat, lng, maxKm) {
    const la = +lat, ln = +lng;
    if (!isFinite(la) || !isFinite(ln)) return null;
    let best = null, bd = Infinity;
    for (const it of this.items) {
      if (!it.lat || !it.lng) continue;
      const d = hav(la, ln, it.lat, it.lng);
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) return null;
    const limit = maxKm || (best.sidoShort === "서울" || best.gu.endsWith("구") ? 12 : 25);
    return bd <= limit ? { ...best, distKm: Math.round(bd * 10) / 10 } : null;
  }
  /* 같은 구 이름이 여러 시도에 있으면(예: 강서구) 위치가 가까운 쪽을 고른다. */
  byGuName(gu, lat, lng) {
    const arr = this.byGu.get(gu) || [];
    if (!arr.length) return null;
    if (arr.length === 1 || lat == null || lng == null) return arr[0];
    let best = arr[0], bd = Infinity;
    for (const it of arr) { const d = hav(+lat, +lng, it.lat, it.lng); if (d < bd) { bd = d; best = it; } }
    return best;
  }
  get(key) { return this.byKey.get(String(key || "")) || null; }
  /* 메시지 배지: 서버가 준 구 이름 → 표시용 라벨. 없으면 "위치 미확인". */
  labelOf(gu, lat, lng) {
    if (!gu) return "위치 미확인";
    const it = this.byGuName(gu, lat, lng);
    return it ? it.gu : String(gu).slice(0, 12);
  }
}

/* 지역방 잠금 규칙 — 위치 권한은 "입장"에만 필요하고 로그인은 막지 않는다.
 *   · accuracy ≤ 1500m 인 최근 위치만 인정(기존 myRegionRoomId 규칙 유지)
 *   · 현재 구 == 방 구 → 입장(읽기·쓰기)
 *   · 위치 없음/부정확 → 잠금(미리보기 읽기만) · 전국방으로 유도 */
export function districtGate({ roomDistrictCode, myDistrict, accuracyM }) {
  if (!roomDistrictCode) return { ok: true };
  if (!myDistrict) {
    return { ok: false, reason: "no-location", msg: "위치 권한을 허용하면 내 구 지역방에 입장할 수 있어요. 지금은 전국 잡담방에서 대화할 수 있어요." };
  }
  if (accuracyM != null && +accuracyM > 1500) {
    return { ok: false, reason: "low-accuracy", msg: "위치 정확도가 낮아요. 잠시 후 다시 확인해 주세요." };
  }
  if (myDistrict.code !== roomDistrictCode) {
    return { ok: false, reason: "other-district", msg: `지금 계신 곳은 ${myDistrict.gu}예요 — ${myDistrict.gu} 라이더방에서 대화할 수 있어요.` };
  }
  return { ok: true };
}

/* 방 room-키(chat_messages.region) — 구 지역방 = d_<5자리코드>, 전국 = all(기존 키 유지) */
export function districtRoomKey(code) { return "d_" + String(code || ""); }
