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

export function buildSampleRestrooms() {
  const now = Date.now();
  const h = 3600 * 1000;
  return [
    {
      id: "rest_s1", name: "가락시장역 3번 출구 상가 2층", building: "가락시장역 3번 출구 상가", floor: "2층 계단 옆",
      category: "store", sourceType: "receipt", sourcePlace: "가락시장역 약국", sourceNote: "영수증 하단 화장실 안내",
      lat: 37.4929, lng: 127.1186, password: "1234*", accessNote: "영수증 보여주고 이용",
      authorId: "sim_kim", authorName: "김송파", status: "verified",
      verifiedById: "sim_park", verifiedByName: "박강남", verifiedAt: now - 20 * h,
      createdAt: now - 26 * h, sample: true,
      events: [
        { type: "create", by: "sim_kim", name: "김송파", at: now - 26 * h },
        { type: "verify", by: "sim_park", name: "박강남", at: now - 20 * h },
      ],
    },
    {
      id: "rest_s2", name: "오금역 롯데리아 건물 2층", building: "오금역 롯데리아 건물", floor: "2층 복도 끝",
      category: "store", sourceType: "sign", sourcePlace: "오금역 롯데리아", sourceNote: "계단 앞 안내문",
      lat: 37.5025, lng: 127.1283, password: "4829*", accessNote: "키패드 왼쪽에 붙은 번호",
      authorId: "sim_kim", authorName: "김송파", status: "pending",
      createdAt: now - 3 * h, sample: true,
      events: [{ type: "create", by: "sim_kim", name: "김송파", at: now - 3 * h }],
    },
    {
      id: "rest_s3", name: "문정법조단지 파리바게뜨 옆 상가", building: "문정법조단지 상가", floor: "1층 안쪽",
      category: "store", sourceType: "staff", sourcePlace: "문정 파리바게뜨", sourceNote: "직원이 번호 알려줌",
      lat: 37.4861, lng: 127.1227, password: "3571*", accessNote: "음료 한 잔 구매 후 이용",
      authorId: "sim_park", authorName: "박강남", status: "verified",
      verifiedById: "sim_kim", verifiedByName: "김송파", verifiedAt: now - 8 * h,
      createdAt: now - 12 * h, sample: true,
      events: [
        { type: "create", by: "sim_park", name: "박강남", at: now - 12 * h },
        { type: "verify", by: "sim_kim", name: "김송파", at: now - 8 * h },
      ],
    },
    {
      id: "rest_s4", name: "경찰병원역 CU 편의점 옆 상가 3층", building: "경찰병원역 CU 옆 상가", floor: "3층 엘리베이터 앞",
      category: "store", sourceType: "sign", sourcePlace: "경찰병원역 CU 편의점", sourceNote: "계산대 옆 안내문",
      lat: 37.4958, lng: 127.1243, password: "0917*", accessNote: "비밀번호가 자주 바뀜",
      authorId: "sim_lee", authorName: "이강동", status: "change_pending",
      verifiedById: "sim_kim", verifiedByName: "김송파", verifiedAt: now - 30 * h,
      changePw: "1122*", changeById: "sim_park", changeByName: "박강남", changeAt: now - 1 * h, changeNote: "오늘 새 번호로 바뀜",
      createdAt: now - 40 * h, sample: true,
      events: [
        { type: "create", by: "sim_lee", name: "이강동", at: now - 40 * h },
        { type: "verify", by: "sim_kim", name: "김송파", at: now - 30 * h },
        { type: "change_request", by: "sim_park", name: "박강남", at: now - 1 * h },
      ],
    },
    {
      id: "rest_s5", name: "잠실새내역 먹자골목 상가 3층", building: "잠실새내역 먹자골목 상가", floor: "3층 왼쪽",
      category: "store", sourceType: "receipt", sourcePlace: "잠실새내 분식집", sourceNote: "영수증 안내",
      lat: 37.5112, lng: 127.1016, password: "2480#", accessNote: "저녁 시간대만 개방",
      authorId: "sim_lee", authorName: "이강동", status: "verified",
      verifiedById: "sim_kim", verifiedByName: "김송파", verifiedAt: now - 5 * h,
      createdAt: now - 7 * h, sample: true,
      events: [
        { type: "create", by: "sim_lee", name: "이강동", at: now - 7 * h },
        { type: "verify", by: "sim_kim", name: "김송파", at: now - 5 * h },
      ],
    },
    {
      id: "rest_s6", name: "올림픽공원역 1번 출구 공공화장실", building: "올림픽공원역 1번 출구", floor: "지상 대합실 옆",
      category: "public", sourceType: "sign", sourcePlace: "올림픽공원역 안내도", sourceNote: "역 안내 표지판",
      lat: 37.5166, lng: 127.1312, password: "열림", accessNote: "운행 시간 내 상시 개방",
      authorId: "sim_park", authorName: "박강남", status: "verified",
      verifiedById: "sim_lee", verifiedByName: "이강동", verifiedAt: now - 15 * h,
      createdAt: now - 18 * h, sample: true,
      events: [
        { type: "create", by: "sim_park", name: "박강남", at: now - 18 * h },
        { type: "verify", by: "sim_lee", name: "이강동", at: now - 15 * h },
      ],
    },
  ];
}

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
