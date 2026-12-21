/* 1차 프로토타입용 시범 데이터 (서울 송파·강동 일대 공개 장소 기준, 실제 영업정보 아님) */

export const DEFAULT_CENTER = [37.5022, 127.128]; // 오금역 일대

export const REST_CATEGORIES = [
  { value: "store", label: "상가 매장 (영수증·안내 있음)" },
  { value: "public", label: "공공시설 (역·공원·쇼핑몰)" },
  { value: "fuel", label: "주유소·정비소" },
  { value: "mart", label: "편의점·마트" },
];
export const CATEGORY_LABEL = Object.fromEntries(REST_CATEGORIES.map((c) => [c.value, c.label.split(" (")[0]]));

export const SOURCE_TYPES = [
  { value: "receipt", label: "영수증에 화장실 안내가 있음" },
  { value: "sign", label: "출입문·벽면 안내문을 봤음" },
  { value: "staff", label: "직원이 직접 안내해 줬음" },
  { value: "other", label: "기타 (직접 출처 확인)" },
];
export const SOURCE_LABEL = Object.fromEntries(SOURCE_TYPES.map((c) => [c.value, c.label]));

/* 주거 공간·출입금지 구역 등록 차단용 키워드 */
export const RESIDENCE_BLOCKLIST = [
  "아파트", "빌라", "주택", "현관", "세대", "원룸", "오피스텔", "기숙사", "숙소", "객실", "사택", "연립", "다세대",
];

export const REPORT_REASONS = [
  { value: "owner_request", label: "점주·관리자 요청 (사용을 원치 않음)" },
  { value: "residence", label: "주거 공간·출입금지 구역이었음" },
  { value: "wrong", label: "비밀번호가 틀림" },
  { value: "other", label: "기타" },
];
export const REPORT_LABEL = Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label.split(" (")[0]]));

export const STATUS_LABEL = {
  pending: "확인 대기",
  verified: "인증 완료",
  change_pending: "수정 확인 중",
  hidden: "숨김",
};

/* 안전운행 주의 구간 (고정식 속도 안내 지점 · 실제 위치와 다를 수 있음, type 은 내부 구분용) */
export const SAMPLE_CAMERAS = [
  { id: "cam1", name: "가락시장역 사거리", lat: 37.4928, lng: 127.1183, type: "front", limit: 50 },
  { id: "cam2", name: "경찰병원역 앞", lat: 37.495, lng: 127.1245, type: "rear", limit: 50 },
  { id: "cam3", name: "오금역 사거리", lat: 37.5026, lng: 127.1282, type: "front", limit: 50 },
  { id: "cam4", name: "문정역 앞", lat: 37.4855, lng: 127.1225, type: "front", limit: 50 },
  { id: "cam5", name: "석촌호수 남측", lat: 37.5076, lng: 127.1043, type: "rear", limit: 50 },
  { id: "cam6", name: "올림픽공원역 앞", lat: 37.5158, lng: 127.1305, type: "front", limit: 60 },
  { id: "cam7", name: "위례성대로", lat: 37.5001, lng: 127.1298, type: "front", limit: 60 },
  { id: "cam8", name: "송파대로 잠실 방향", lat: 37.509, lng: 127.106, type: "rear", limit: 60 },
];

/* v4.0.4 보안: 화장실 시드 데이터(전국 화장실 DB 기초)는 평문으로 공개하지 않는다.
 *  앱 번들에 AES-256-GCM 암호문(js/restroom-seed.js)만 두고, js/restroom-store.js 데이터 레이어에서만 복호화한다. */

/* 데모 모드에서 움직이는 가상 라이더 3명 */
export const SIM_RIDERS = [
  {
    id: "sim_kim", name: "김송파", bike: "PCX 125", color: "#6FD3FF",
    loop: [
      [37.4955, 127.124], [37.4932, 127.1206], [37.4925, 127.118], [37.495, 127.117],
      [37.498, 127.122], [37.5008, 127.1262], [37.5022, 127.128], [37.4998, 127.1296],
    ],
    startAt: 0, baseSpeed: 36, maxSpeed: 62, startDist: 18.4, startEvents: { harshAccel: 2, harshBrake: 1, harshStart: 1, phoneUse: 1 },
  },
  {
    id: "sim_park", name: "박강남", bike: "NMAX 155", color: "#C4A7FF",
    loop: [
      [37.4857, 127.1224], [37.488, 127.118], [37.491, 127.113], [37.495, 127.116],
      [37.4925, 127.121], [37.489, 127.1238], [37.4865, 127.1242],
    ],
    startAt: 2, baseSpeed: 32, maxSpeed: 48, startDist: 12.7, startEvents: { harshAccel: 1, harshBrake: 0, harshStart: 0, phoneUse: 0 },
  },
  {
    id: "sim_lee", name: "이강동", bike: "PCX 160", color: "#7BD88F",
    loop: [
      [37.5084, 127.1261], [37.512, 127.1285], [37.5164, 127.1309], [37.5166, 127.126],
      [37.5128, 127.1228], [37.5092, 127.1232],
    ],
    startAt: 4, baseSpeed: 42, maxSpeed: 55, startDist: 24.1, startEvents: { harshAccel: 3, harshBrake: 2, harshStart: 1, phoneUse: 2 },
  },
];

export const DEMO_ROOM = { code: "DEMO01", name: "송파 라이더조" };

/* 가상 테스트 주행 경로 (오금역 → 경찰병원역 → 가락시장역 → 되돌아오기) */
export const SIM_ROUTE = [
  [37.5022, 127.128], [37.5002, 127.1295], [37.498, 127.1272], [37.4955, 127.1245],
  [37.4932, 127.1205], [37.4925, 127.118], [37.495, 127.117], [37.498, 127.122],
  [37.5008, 127.1262],
];

/* 1초 간격 속도 프로파일(km/h) — 급출발·급가속·급정거가 섞여 있음 */
export const SIM_SPEEDS = [
  0, 30, 46, 50, 48, 44, 24, 20, 46, 50, 52, 50, 28, 26, 44, 46, 48, 50, 14, 12,
  32, 48, 55, 52, 50, 46, 20, 18, 40, 42, 44, 46, 30, 16, 10, 0, 0, 0,
];
