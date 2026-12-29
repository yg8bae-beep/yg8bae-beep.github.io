/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 #57 — 지도 기능 팁 롤링 띠 · 데이터 파일 (매일 교체용)
 *
 *   ★ 매일 새 기능·변경점을 분석한 뒤 **이 파일 하나만** 갈아끼우면 팁 목록이 바뀐다.
 *     (js/tips_slim_v43113.js · css/tips_slim_v43113.css 는 건드리지 않는다)
 *
 *   항목 형식
 *     { id: 고유키, t: "1줄 문구", act: "동작키(선택)", mode: "all" | "delivery" | "general", cat: "분류" }
 *       · mode "all"      — 일반·배달 모드 모두
 *       · mode "delivery" — 배달 모드에서만 (현황판 · 콜맵 · 배차 등)
 *       · mode "general"  — 일반(라이더) 모드에서만 (커뮤니티 · 동호회 · 게시판 등 공개 커뮤니티)
 *         → 배달 모드에는 공개 커뮤니티 팁이 절대 노출되지 않는다(tips_slim_v43113.js 가 필터).
 *       · act 동작키: music · quest · pinSave · safety · fit · navi · weather · theme · profile · menu ·
 *                    cam · rest · settings · drive · ledger · neighborhood · community · chatFold ·
 *                    chatMore · fuel · ioFold · heat
 *       · 문구는 이 앱에 실제로 있는 기능만 근거로 쓴다. (11px 이상 · 1줄 ~26자 권장)
 * ═══════════════════════════════════════════════════════════════════════════════ */
window.MAP_FEATURE_TIPS_V43113 = {
  version: "2026-12-29",
  updatedAt: "2026-12-29T12:00:00+09:00",
  tips: [
    /* ── 음악 · 퀘스트 (v4.3.113 신규) ─────────────────────────────────── */
    { id: "music_open", t: "상단 [음악] 버튼으로 라디오·유튜브를 골라요", act: "music", mode: "all", cat: "음악" },
    { id: "music_eq", t: "재생 중에만 상단 버튼이 이퀄라이저로 바뀌어요", act: "music", mode: "all", cat: "음악" },
    { id: "music_yt_link", t: "음악 창에서 유튜브 링크를 붙이면 바로 재생돼요", act: "music", mode: "all", cat: "음악" },
    { id: "quest_chip", t: "퀘스트 배지를 누르면 RPG 퀘스트 창이 열려요", act: "quest", mode: "all", cat: "퀘스트" },
    { id: "quest_tip", t: "퀘스트 칸을 누르면 조건과 달성 팁을 보여줘요", act: "quest", mode: "all", cat: "퀘스트" },
    { id: "quest_hidden", t: "업적·히든 탭의 ??? 칭호는 달성하면 공개돼요", act: "quest", mode: "all", cat: "퀘스트" },
    { id: "quest_claim", t: "달성한 퀘스트는 황금빛 [보상 받기]로 받아요", act: "quest", mode: "all", cat: "퀘스트" },

    /* ── 지도 조작 (공통) ─────────────────────────────────────────────── */
    { id: "pin_save", t: "지도를 꾹 누르면 그 자리에 핀 저장 창이 열려요", act: "pinSave", mode: "all", cat: "지도" },
    { id: "pin_mini", t: "지도 위 작은 핀을 누르면 이름과 메모를 봐요", act: "", mode: "all", cat: "지도" },
    { id: "safety", t: "안전제보를 누르면 사고·도로 위험을 알려요", act: "safety", mode: "all", cat: "지도" },
    { id: "fit", t: "지도 [맞춤]을 누르면 전체 라이더 위치로 돌아와요", act: "fit", mode: "all", cat: "지도" },
    { id: "navi", t: "길찾기를 누르면 내비 앱을 골라서 열어요", act: "navi", mode: "all", cat: "지도" },
    { id: "weather", t: "날씨 칩을 누르면 시간대별 날씨·미세먼지가 펼쳐져요", act: "weather", mode: "all", cat: "지도" },
    { id: "zoom", t: "지도를 두 손가락으로 벌리면 확대, 오므리면 축소돼요", act: "", mode: "all", cat: "지도" },
    { id: "map_close", t: "지도 빈 곳을 톡 누르면 열려 있던 창이 닫혀요", act: "", mode: "all", cat: "지도" },
    { id: "theme", t: "상단 [야간] 버튼을 누르면 자동·주간·야간이 바뀌어요", act: "theme", mode: "all", cat: "지도" },
    { id: "profile", t: "상단 로고를 누르면 내 프로필·칭호 북이 열려요", act: "profile", mode: "all", cat: "프로필" },
    { id: "menu_count", t: "메뉴 버튼의 숫자는 지금 켜진 지도 레이어 개수예요", act: "menu", mode: "all", cat: "지도" },
    { id: "menu_fold", t: "지도 [메뉴]는 10초 동안 안 건드리면 스스로 접혀요", act: "", mode: "all", cat: "지도" },
    { id: "layer_long", t: "주유·WC·과속 버튼은 길게 누르면 세부 옵션이 열려요", act: "", mode: "all", cat: "지도 레이어" },
    { id: "cam_tap", t: "과속 버튼을 한 번 누르면 과속 카메라 핀을 켜고 꺼요", act: "cam", mode: "all", cat: "지도 레이어" },
    { id: "cam_long", t: "과속 버튼을 길게 누르면 경고 거리와 핀 범위를 골라요", act: "", mode: "all", cat: "지도 레이어" },
    { id: "rest_tap", t: "WC 버튼을 누르면 화장실 핀과 제보 버튼이 나와요", act: "rest", mode: "all", cat: "지도 레이어" },
    { id: "fuel_tap", t: "주유 버튼을 누르면 가까운 주유소 가격 핀을 보여줘요", act: "fuel", mode: "all", cat: "지도 레이어" },
    { id: "settings_font", t: "설정에서 글씨 크기를 소·중·대로 바꿀 수 있어요", act: "settings", mode: "all", cat: "설정" },

    /* ── 운행 · 장부 · 동네 (공통) ────────────────────────────────────── */
    { id: "drive_start", t: "운행 시작을 누르면 주행 거리와 정산이 자동 기록돼요", act: "drive", mode: "all", cat: "운행" },
    { id: "drive_gate", t: "운행 시작 전 안전 도전을 고르면 보너스 RPM을 받아요", act: "", mode: "all", cat: "운행" },
    { id: "ledger_receipt", t: "장부에서 영수증을 찍으면 지출이 자동으로 정리돼요", act: "ledger", mode: "all", cat: "장부" },
    { id: "insurance_help", t: "보험 카드의 ! 와 i 를 누르면 보장·조건을 설명해요", act: "ledger", mode: "all", cat: "장부" },
    { id: "hood_food", t: "동네 탭에서 라이더 맛집과 가까운 정비센터를 봐요", act: "neighborhood", mode: "all", cat: "동네" },
    { id: "hood_shop", t: "맛집 가게를 등록하면 +50 RPM을 받아요", act: "neighborhood", mode: "all", cat: "동네" },
    { id: "hood_center", t: "정비센터 줄을 누르면 전화·길찾기·상세가 열려요", act: "neighborhood", mode: "all", cat: "동네" },

    /* ── 안전 · 기록 (공통) ───────────────────────────────────────────── */
    { id: "cam_perfect", t: "과속 카메라 300m 전부터 줄이면 PERFECT 통과예요", act: "", mode: "all", cat: "안전" },
    { id: "combo", t: "안전점수 95점 이상으로 달리면 무사고 콤보가 쌓여요", act: "", mode: "all", cat: "안전" },
    { id: "nospeed_reset", t: "단속구간 과속이 잡히면 연속 무과속 기록이 0이 돼요", act: "", mode: "all", cat: "안전" },
    { id: "pin_quest", t: "핀과 팁을 한 번 열면 일일 퀘스트 하나가 끝나요", act: "", mode: "all", cat: "안전" },
    { id: "weather_buff", t: "비·눈·강풍에 1분 이상 달리면 그날 XP가 2배가 돼요", act: "", mode: "all", cat: "기록" },
    { id: "stamp", t: "동네를 300m 지나가면 그 시·군·구 도장이 찍혀요", act: "", mode: "all", cat: "기록" },
    { id: "radio30", t: "피크·심야에 라디오 들으며 30분 달리면 +15 XP예요", act: "", mode: "all", cat: "기록" },
    { id: "chat_fold", t: "채팅 [접기]를 누르면 지도만 크게 보고 다시 펴요", act: "chatFold", mode: "all", cat: "채팅 HUD" },
    { id: "chat_more", t: "채팅 HUD ⋯ 에서 투명도와 지도 숨기기를 바꿔요", act: "chatMore", mode: "all", cat: "채팅 HUD" },

    /* ── 배달 모드 전용 ───────────────────────────────────────────────── */
    { id: "io_fold_arrow", t: "현황판 오른쪽 화살표를 누르면 한 줄로 접거나 펴요", act: "ioFold", mode: "delivery", cat: "현황판" },
    { id: "io_fold_row", t: "현황판 숫자 줄을 누르면 배차 6칸으로 펼쳐져요", act: "ioFold", mode: "delivery", cat: "현황판" },
    { id: "cancel_rate", t: "취소율은 취소+거절을 총 배차로 나눈 값이에요", act: "", mode: "delivery", cat: "현황판" },
    { id: "heat_short", t: "콜맵은 짧게 켜기·끄기, 길게 누르면 세부 옵션이에요", act: "heat", mode: "delivery", cat: "콜맵" },
    { id: "heat_filter", t: "콜맵 옆 작은 글씨를 누르면 배민·쿠팡만 골라 봐요", act: "", mode: "delivery", cat: "콜맵" },
    { id: "challenge_hud", t: "운행 시작 전 고른 도전은 운행 중 지도에 작게 보여요", act: "", mode: "delivery", cat: "운행" },
    { id: "noti_auto", t: "배달 통계는 배민·쿠팡 알림을 읽어 자동으로 쌓여요", act: "", mode: "delivery", cat: "장부" },
    { id: "platform_split", t: "장부 플랫폼별 정산에서 배민·쿠팡 수입을 나눠 봐요", act: "ledger", mode: "delivery", cat: "장부" },
    { id: "io_to_ledger", t: "현황판 날짜·운행 줄을 누르면 오늘 운행 장부가 열려요", act: "", mode: "delivery", cat: "현황판" },

    /* ── 일반(라이더) 모드 전용 · 공개 커뮤니티 ─────────────────────────── */
    { id: "cm_board", t: "커뮤니티 [게시판]에서 전국 라이더 글을 읽고 써요", act: "community", mode: "general", cat: "커뮤니티" },
    { id: "cm_club", t: "커뮤니티 ⓘ 안에 라이더 동호회 입구가 있어요", act: "community", mode: "general", cat: "커뮤니티" },
    { id: "cm_text_only", t: "지역 채팅방은 글만 — 사진·위치·투표는 못 올려요", act: "", mode: "general", cat: "커뮤니티" },
    { id: "cm_rank", t: "커뮤니티 상단 랭킹 카드를 누르면 주간 순위를 봐요", act: "community", mode: "general", cat: "커뮤니티" },
    { id: "cm_tools", t: "채팅방 ≡ 에서 라디오·유튜브와 소음제거를 켜요", act: "community", mode: "general", cat: "커뮤니티" },
    { id: "cm_crew", t: "크루방을 만들면 친구와 위치·음성·유튜브를 같이 해요", act: "community", mode: "general", cat: "커뮤니티" },
    { id: "cm_friends", t: "커뮤니티 친구 탭에서 함께 달릴 라이더를 찾아요", act: "community", mode: "general", cat: "커뮤니티" }
  ]
};
