/* ═══════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.113 — 🏅 뱃지 컬렉션 (에나멜/메탈 SVG 엠블럼 250종 · 1:1 활동 카운터)
 *   rider/js/badge_collection_v43113.js  (클래식 스크립트 · window.__badgeCollectionV43113)
 *   rider/css/badge_collection_v43113.css
 *
 *  · 사용자 #69 확정: 뱃지 컬렉션은 "앱 내 기능·활동" 전용 기념비 배지 250종(10 카테고리 × 25).
 *    운행(거리·배차·속도·무사고 등) 실적은 기존 `칭호`가 전담 — 이 모듈은 운행 실적 배지를 만들지 않는다.
 *  · 모든 배지는 실제 앱 데이터/실제 앱 액션 카운터에 1:1 매핑(더미/억지 배지 0):
 *    출석·방문, 안전 제보·현장 교차인증, 맛집 등록·영수증 후기, 주유·배터리·화장실·정비,
 *    중고장터·매너 온도, 친구·초대·방명록·응원, 커뮤니티 글·채팅, 라디오·음악,
 *    퀘스트·스탬프·맥시미 샵 수집, 창립·계절·기념일·히든(???).
 *  · 원본 코드 0줄 수정(드롭인) — DOM 관찰 + 캡처 클릭 위임 + localStorage 읽기/자체 키.
 *  · 자체 저장 키: rider_badge_collection_v43113_v1
 *      { firstAt, days{}, seasons{}, holidays{}, ev{...누적 이벤트}, unlocked{id:{at,day}}, shelf[≤6] }
 *  · 카운터 소스(읽기 전용): app.js S(state) · rider_econ_v1 · rider_hazards_v1 · rider_hl_* ·
 *    rider_places_v1 · rider_restrooms_v2/S.backend.restrooms · rider_friends_v1 · rider_invite_log_v1 ·
 *    rider_cheers_v1 · rider_minihome_* · mxm_community_posts_v1 · rider_meetups_v1 · rider_radio_favs_v1 ·
 *    rider_music_* · rider_quest_loop_v43110 · mr_cafe_stamp_v1 · rider_center_reviews_v1 · …
 *  · 프로필 진열대 호환: `scratch/v43113_profile_noanon/profile_shelf_v43113.js` 의 #ps-shelf 슬롯(대표 칭호 제외 5칸)에
 *    [진열대에 전시] 한 배지를 미니 에나멜로 표시(캡처 클릭 → 뱃지 상세). 자체 진열대는 6슬롯.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var VERSION = "4.3.113";
  if (window.__badgeCollectionV43113 && window.__badgeCollectionV43113.__v === VERSION) return;

  /* ── 정적 카탈로그 (250종 · src/catalog_v43113.json 빌드 산출) ── */
  var BC_DATA = {"version":"4.3.113","total":250,"cats":[{"key":"att","label":"출석","full":"출석·연속·방문","icon":"calendar","shape":"shield"},{"key":"safety","label":"안전","full":"안전 제보·교차인증","icon":"shield","shape":"hex"},{"key":"food","label":"맛집","full":"동네 맛집·영수증 후기","icon":"store","shape":"circle"},{"key":"utility","label":"주유·정비","full":"주유·배터리·화장실·정비","icon":"fuel","shape":"hexstar"},{"key":"market","label":"장터","full":"중고장터·매너","icon":"box","shape":"diamond"},{"key":"friends","label":"친구·초대","full":"친구·크루·초대","icon":"users","shape":"star"},{"key":"community","label":"커뮤니티","full":"채팅·커뮤니티","icon":"chat","shape":"banner"},{"key":"radio","label":"라디오·음악","full":"라디오·음악","icon":"radio","shape":"circle"},{"key":"shop","label":"샵·퀘스트","full":"퀘스트·도감·맥시미 샵","icon":"trophy","shape":"crown"},{"key":"special","label":"시즌·히든","full":"창립·시즌·히든","icon":"sparkle","shape":"star"}],"activities":{"attDays":{"name":"출석 체크하기","unit":"일","go":"attendance","icon":"calendar"},"attStreak":{"name":"연속 출석 체크","unit":"일","go":"attendance","icon":"flame"},"visitDays":{"name":"앱 열고 방문하기","unit":"일","go":"home","icon":"door"},"morningVisits":{"name":"아침(05~08시) 앱 방문","unit":"일","go":"home","icon":"sunrise"},"nightVisits":{"name":"심야(22~05시) 앱 방문","unit":"일","go":"home","icon":"moon"},"weekendVisits":{"name":"주말 앱 방문","unit":"일","go":"home","icon":"sun"},"hazardReports":{"name":"안전 제보(사고·위험·공사) 올리기","unit":"건","go":"hazard","icon":"alert"},"hazardVerifies":{"name":"안전 제보 교차 확인하기","unit":"회","go":"map","icon":"check"},"storeVotes":{"name":"맛집 현장 교차인증 참여","unit":"회","go":"food","icon":"pin"},"pinSaves":{"name":"지도에 핀 저장","unit":"개","go":"map","icon":"pin"},"tipVotes":{"name":"현장 팁 도움 반응 남기기","unit":"회","go":"map","icon":"thumb"},"storeAdds":{"name":"동네 가게 등록","unit":"곳","go":"food","icon":"store"},"storeVerified":{"name":"내 가게 라이더 확인 완료","unit":"곳","go":"food","icon":"check"},"storeReviews":{"name":"영수증 후기 작성","unit":"건","go":"food","icon":"receipt"},"reviewPhotos":{"name":"사진 후기·가게 사진 올리기","unit":"장","go":"food","icon":"camera"},"storeClaims":{"name":"사장님 확인 신청","unit":"건","go":"food","icon":"store"},"receipts":{"name":"영수증 촬영(OCR)","unit":"장","go":"drive","icon":"receipt"},"reviewKeywords":{"name":"후기 키워드 고르기","unit":"개","go":"food","icon":"star"},"fuelReports":{"name":"주유소 유가 제보","unit":"건","go":"fuel","icon":"fuel"},"bssReports":{"name":"배터리 교환소 제보","unit":"건","go":"bss","icon":"battery"},"restroomAdds":{"name":"개방 화장실 제보","unit":"곳","go":"restroom","icon":"wc"},"restroomVerifies":{"name":"화장실 확인(교차인증)","unit":"회","go":"restroom","icon":"check"},"centerReviews":{"name":"정비센터 후기 작성","unit":"건","go":"center","icon":"wrench"},"bikeReviews":{"name":"바이크 시승·구매 후기","unit":"건","go":"center","icon":"helmet"},"bikeVotes":{"name":"정비·바이크 정보 평가","unit":"회","go":"center","icon":"thumb"},"goodsListed":{"name":"중고장터 물건 등록","unit":"건","go":"market","icon":"box"},"goodsSold":{"name":"장터 거래 완료","unit":"건","go":"market","icon":"ticket"},"goodsLiked":{"name":"장터 물건 찜하기","unit":"개","go":"market","icon":"heart"},"tradeReviewsGot":{"name":"거래 후기 받기","unit":"건","go":"market","icon":"star"},"tradeChats":{"name":"거래 채팅 시작","unit":"건","go":"market","icon":"chat"},"mannerTemp":{"name":"매너 온도 올리기 (거래 후기 5점)","unit":"°C","go":"market","icon":"flame","scale":0.1,"decimals":1},"friends":{"name":"친구 추가","unit":"명","go":"friends","icon":"users"},"inviteLog":{"name":"친구 초대 공유","unit":"회","go":"invite","icon":"megaphone"},"inviteRewards":{"name":"초대 보상 받기","unit":"명","go":"invite","icon":"gift"},"cheersSent":{"name":"친구 응원(커피·핫팩) 보내기","unit":"회","go":"friends","icon":"heart"},"guestbookWrites":{"name":"미니홈 방명록 남기기","unit":"개","go":"friends","icon":"pen"},"homeVisits":{"name":"라이더 홈 방문","unit":"회","go":"friends","icon":"door"},"posts":{"name":"커뮤니티 글 작성","unit":"개","go":"community","icon":"pen"},"postBoards":{"name":"여러 게시판에 글쓰기","unit":"종","go":"community","icon":"book"},"postDays":{"name":"커뮤니티 글 쓴 날","unit":"일","go":"community","icon":"calendar"},"postChars":{"name":"커뮤니티 글 글자 쓰기","unit":"자","go":"community","icon":"pen"},"meetupsHosted":{"name":"번개 모임 열기","unit":"회","go":"community","icon":"users"},"chatMsgsSent":{"name":"채팅 메시지 보내기","unit":"개","go":"chat","icon":"chat"},"chatDays":{"name":"채팅 참여한 날","unit":"일","go":"chat","icon":"chat"},"radioFavs":{"name":"라디오 채널 즐겨찾기","unit":"개","go":"radio","icon":"star"},"radioPlays":{"name":"라디오 재생","unit":"회","go":"radio","icon":"radio"},"radioChannels":{"name":"다른 라디오 채널 듣기","unit":"개","go":"radio","icon":"compass"},"radioSec":{"name":"라디오 청취","unit":"분","go":"radio","icon":"headphones"},"radioDays":{"name":"라디오 30분 동행","unit":"일","go":"radio","icon":"radio"},"musicPlaylists":{"name":"음악 플레이리스트 저장","unit":"개","go":"music","icon":"music"},"musicGenreTaps":{"name":"음악 장르 탐색","unit":"회","go":"music","icon":"disc"},"questsClaimed":{"name":"퀘스트 보상 수령","unit":"회","go":"quest","icon":"medal"},"comboBest":{"name":"무사고 콤보 달성","unit":"연속","go":"quest","icon":"flame"},"camBest":{"name":"단속카메라 퍼펙트 연속 통과","unit":"연속","go":"home","icon":"camera"},"stamps":{"name":"카페·명소 스탬프 적립","unit":"곳","go":"stamps","icon":"stamp"},"weatherDays":{"name":"악천후 운행","unit":"일","go":"home","icon":"snow"},"fuelSavedCount":{"name":"알뜰 주유 절약","unit":"회","go":"fuel","icon":"fuel"},"ownedFigs":{"name":"맥시미(피규어) 보유","unit":"종","go":"shop","icon":"box"},"ownedTitles":{"name":"칭호 보유","unit":"종","go":"titlebook","icon":"crown"},"ownedItems":{"name":"맥시미 샵 아이템 보유","unit":"종","go":"shop","icon":"chest"},"founder":{"name":"창립 베타 기간에 앱 사용","unit":"회","go":"home","icon":"flag"},"betaDays":{"name":"창립 베타와 함께한 날","unit":"일","go":"home","icon":"rocket"},"seasonSpring":{"name":"봄에 앱 방문","unit":"회","go":"home","icon":"flower"},"seasonSummer":{"name":"여름에 앱 방문","unit":"회","go":"home","icon":"sun"},"seasonAutumn":{"name":"가을에 앱 방문","unit":"회","go":"home","icon":"leaf"},"seasonWinter":{"name":"겨울에 앱 방문","unit":"회","go":"home","icon":"snow"},"seasonCount":{"name":"사계절 모두 방문","unit":"계절","go":"home","icon":"compass"},"holidays":{"name":"기념일에 앱 방문","unit":"일","go":"home","icon":"gift"},"totalOwned":{"name":"배지 수집","unit":"종","go":"hall","icon":"trophy"}},"mats":["bronze","silver","gold","emerald","diamond","obsidian"],"shapes":["shield","hex","circle","star","diamond","crown","banner","hexstar"],"badges":[{"id":"att_attDays_1","cat":"att","counter":"attDays","need":1,"name":"첫 출석 도장","icon":"calendar","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"att_attDays_3","cat":"att","counter":"attDays","need":3,"name":"사흘의 시작","icon":"calendar","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"att_attDays_7","cat":"att","counter":"attDays","need":7,"name":"일주일 개근","icon":"calendar","mat":"silver","shape":"circle","hidden":0,"desc":""},{"id":"att_attDays_14","cat":"att","counter":"attDays","need":14,"name":"이주 개근","icon":"calendar","mat":"gold","shape":"star","hidden":0,"desc":""},{"id":"att_attDays_30","cat":"att","counter":"attDays","need":30,"name":"한 달의 약속","icon":"calendar","mat":"gold","shape":"diamond","hidden":0,"desc":""},{"id":"att_attDays_50","cat":"att","counter":"attDays","need":50,"name":"쉰 날의 성실","icon":"calendar","mat":"emerald","shape":"crown","hidden":0,"desc":""},{"id":"att_attDays_100","cat":"att","counter":"attDays","need":100,"name":"백 일의 발자국","icon":"calendar","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"att_attDays_200","cat":"att","counter":"attDays","need":200,"name":"이백 일의 궤적","icon":"calendar","mat":"diamond","shape":"hexstar","hidden":0,"desc":""},{"id":"att_attDays_365","cat":"att","counter":"attDays","need":365,"name":"일 년의 여정","icon":"calendar","mat":"obsidian","shape":"shield","hidden":0,"desc":""},{"id":"att_attStreak_2","cat":"att","counter":"attStreak","need":2,"name":"이틀 연속","icon":"flame","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"att_attStreak_3","cat":"att","counter":"attStreak","need":3,"name":"삼일 연속","icon":"flame","mat":"bronze","shape":"circle","hidden":0,"desc":""},{"id":"att_attStreak_7","cat":"att","counter":"attStreak","need":7,"name":"칠일 개근왕","icon":"flame","mat":"silver","shape":"star","hidden":0,"desc":""},{"id":"att_attStreak_14","cat":"att","counter":"attStreak","need":14,"name":"이주 연속","icon":"flame","mat":"gold","shape":"diamond","hidden":0,"desc":""},{"id":"att_attStreak_30","cat":"att","counter":"attStreak","need":30,"name":"한 달 연속","icon":"flame","mat":"emerald","shape":"crown","hidden":0,"desc":""},{"id":"att_attStreak_60","cat":"att","counter":"attStreak","need":60,"name":"두 달 연속","icon":"flame","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"att_attStreak_100","cat":"att","counter":"attStreak","need":100,"name":"백일 연속","icon":"flame","mat":"obsidian","shape":"hexstar","hidden":0,"desc":""},{"id":"att_visitDays_1","cat":"att","counter":"visitDays","need":1,"name":"첫 방문","icon":"door","mat":"bronze","shape":"circle","hidden":0,"desc":""},{"id":"att_visitDays_5","cat":"att","counter":"visitDays","need":5,"name":"다섯 번 방문","icon":"door","mat":"silver","shape":"star","hidden":0,"desc":""},{"id":"att_visitDays_10","cat":"att","counter":"visitDays","need":10,"name":"열 번 방문","icon":"door","mat":"gold","shape":"diamond","hidden":0,"desc":""},{"id":"att_visitDays_30","cat":"att","counter":"visitDays","need":30,"name":"한 달 방문","icon":"door","mat":"emerald","shape":"crown","hidden":0,"desc":""},{"id":"att_visitDays_100","cat":"att","counter":"visitDays","need":100,"name":"백일 방문","icon":"door","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"att_morningVisits_1","cat":"att","counter":"morningVisits","need":1,"name":"아침의 첫 인사","icon":"sunrise","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"att_morningVisits_5","cat":"att","counter":"morningVisits","need":5,"name":"아침 단골","icon":"sunrise","mat":"emerald","shape":"diamond","hidden":0,"desc":""},{"id":"att_nightVisits_1","cat":"att","counter":"nightVisits","need":1,"name":"밤의 라이더","icon":"moon","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"att_weekendVisits_1","cat":"att","counter":"weekendVisits","need":1,"name":"주말의 동행","icon":"sun","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"safety_hazardReports_1","cat":"safety","counter":"hazardReports","need":1,"name":"첫 안전 제보","icon":"alert","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"safety_hazardReports_3","cat":"safety","counter":"hazardReports","need":3,"name":"길잡이의 눈","icon":"alert","mat":"bronze","shape":"hexstar","hidden":0,"desc":""},{"id":"safety_hazardReports_5","cat":"safety","counter":"hazardReports","need":5,"name":"동네 파수꾼","icon":"alert","mat":"silver","shape":"shield","hidden":0,"desc":""},{"id":"safety_hazardReports_10","cat":"safety","counter":"hazardReports","need":10,"name":"안전 지킴이","icon":"alert","mat":"gold","shape":"hex","hidden":0,"desc":""},{"id":"safety_hazardReports_20","cat":"safety","counter":"hazardReports","need":20,"name":"도로 탐정","icon":"alert","mat":"emerald","shape":"circle","hidden":0,"desc":""},{"id":"safety_hazardReports_40","cat":"safety","counter":"hazardReports","need":40,"name":"길 위의 수호자","icon":"alert","mat":"diamond","shape":"star","hidden":0,"desc":""},{"id":"safety_hazardReports_100","cat":"safety","counter":"hazardReports","need":100,"name":"안전의 전설","icon":"alert","mat":"obsidian","shape":"diamond","hidden":0,"desc":""},{"id":"safety_hazardVerifies_1","cat":"safety","counter":"hazardVerifies","need":1,"name":"첫 교차 확인","icon":"check","mat":"bronze","shape":"hexstar","hidden":0,"desc":""},{"id":"safety_hazardVerifies_3","cat":"safety","counter":"hazardVerifies","need":3,"name":"믿음의 확인","icon":"check","mat":"silver","shape":"shield","hidden":0,"desc":""},{"id":"safety_hazardVerifies_10","cat":"safety","counter":"hazardVerifies","need":10,"name":"현장 검증대","icon":"check","mat":"gold","shape":"hex","hidden":0,"desc":""},{"id":"safety_hazardVerifies_30","cat":"safety","counter":"hazardVerifies","need":30,"name":"현장의 목격자","icon":"check","mat":"emerald","shape":"circle","hidden":0,"desc":""},{"id":"safety_hazardVerifies_50","cat":"safety","counter":"hazardVerifies","need":50,"name":"신뢰의 눈","icon":"check","mat":"diamond","shape":"star","hidden":0,"desc":""},{"id":"safety_storeVotes_1","cat":"safety","counter":"storeVotes","need":1,"name":"첫 현장 인증","icon":"pin","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"safety_storeVotes_5","cat":"safety","counter":"storeVotes","need":5,"name":"맛집 검증단","icon":"pin","mat":"silver","shape":"hex","hidden":0,"desc":""},{"id":"safety_storeVotes_10","cat":"safety","counter":"storeVotes","need":10,"name":"동네 심사위원","icon":"pin","mat":"gold","shape":"circle","hidden":0,"desc":""},{"id":"safety_storeVotes_30","cat":"safety","counter":"storeVotes","need":30,"name":"현장 인증 달인","icon":"pin","mat":"emerald","shape":"star","hidden":0,"desc":""},{"id":"safety_storeVotes_100","cat":"safety","counter":"storeVotes","need":100,"name":"신뢰의 기준","icon":"pin","mat":"diamond","shape":"diamond","hidden":0,"desc":""},{"id":"safety_pinSaves_1","cat":"safety","counter":"pinSaves","need":1,"name":"첫 핀 저장","icon":"pin","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"safety_pinSaves_5","cat":"safety","counter":"pinSaves","need":5,"name":"지도 수집가","icon":"pin","mat":"silver","shape":"circle","hidden":0,"desc":""},{"id":"safety_pinSaves_10","cat":"safety","counter":"pinSaves","need":10,"name":"핀 아카이브","icon":"pin","mat":"emerald","shape":"star","hidden":0,"desc":""},{"id":"safety_pinSaves_30","cat":"safety","counter":"pinSaves","need":30,"name":"지도 큐레이터","icon":"pin","mat":"diamond","shape":"diamond","hidden":0,"desc":""},{"id":"safety_tipVotes_1","cat":"safety","counter":"tipVotes","need":1,"name":"첫 도움 반응","icon":"thumb","mat":"bronze","shape":"circle","hidden":0,"desc":""},{"id":"safety_tipVotes_5","cat":"safety","counter":"tipVotes","need":5,"name":"고마워요!","icon":"thumb","mat":"silver","shape":"star","hidden":0,"desc":""},{"id":"safety_tipVotes_10","cat":"safety","counter":"tipVotes","need":10,"name":"팁 평가단","icon":"thumb","mat":"emerald","shape":"diamond","hidden":0,"desc":""},{"id":"safety_tipVotes_30","cat":"safety","counter":"tipVotes","need":30,"name":"도움의 손길","icon":"thumb","mat":"diamond","shape":"crown","hidden":0,"desc":""},{"id":"food_storeAdds_1","cat":"food","counter":"storeAdds","need":1,"name":"첫 가게 등록","icon":"store","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"food_storeAdds_2","cat":"food","counter":"storeAdds","need":2,"name":"두 곳의 지도","icon":"store","mat":"silver","shape":"diamond","hidden":0,"desc":""},{"id":"food_storeAdds_3","cat":"food","counter":"storeAdds","need":3,"name":"동네 맛집 지기","icon":"store","mat":"gold","shape":"crown","hidden":0,"desc":""},{"id":"food_storeAdds_5","cat":"food","counter":"storeAdds","need":5,"name":"맛집 탐험가","icon":"store","mat":"emerald","shape":"banner","hidden":0,"desc":""},{"id":"food_storeAdds_10","cat":"food","counter":"storeAdds","need":10,"name":"동네 미식 지도","icon":"store","mat":"diamond","shape":"hexstar","hidden":0,"desc":""},{"id":"food_storeAdds_20","cat":"food","counter":"storeAdds","need":20,"name":"골목의 안내자","icon":"store","mat":"obsidian","shape":"shield","hidden":0,"desc":""},{"id":"food_storeVerified_1","cat":"food","counter":"storeVerified","need":1,"name":"라이더 확인 완료","icon":"check","mat":"bronze","shape":"diamond","hidden":0,"desc":""},{"id":"food_storeVerified_3","cat":"food","counter":"storeVerified","need":3,"name":"믿음직한 가게","icon":"check","mat":"gold","shape":"crown","hidden":0,"desc":""},{"id":"food_storeVerified_10","cat":"food","counter":"storeVerified","need":10,"name":"동네 공인 맛집","icon":"check","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"food_storeReviews_1","cat":"food","counter":"storeReviews","need":1,"name":"첫 영수증 후기","icon":"receipt","mat":"bronze","shape":"crown","hidden":0,"desc":""},{"id":"food_storeReviews_3","cat":"food","counter":"storeReviews","need":3,"name":"솔직 후기","icon":"receipt","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"food_storeReviews_5","cat":"food","counter":"storeReviews","need":5,"name":"미식 리뷰어","icon":"receipt","mat":"silver","shape":"hexstar","hidden":0,"desc":""},{"id":"food_storeReviews_10","cat":"food","counter":"storeReviews","need":10,"name":"맛집 평론가","icon":"receipt","mat":"gold","shape":"shield","hidden":0,"desc":""},{"id":"food_storeReviews_20","cat":"food","counter":"storeReviews","need":20,"name":"동네 미식가","icon":"receipt","mat":"emerald","shape":"hex","hidden":0,"desc":""},{"id":"food_storeReviews_50","cat":"food","counter":"storeReviews","need":50,"name":"후기 장인","icon":"receipt","mat":"diamond","shape":"circle","hidden":0,"desc":""},{"id":"food_storeReviews_100","cat":"food","counter":"storeReviews","need":100,"name":"맛집 백과사전","icon":"receipt","mat":"obsidian","shape":"star","hidden":0,"desc":""},{"id":"food_reviewPhotos_1","cat":"food","counter":"reviewPhotos","need":1,"name":"첫 사진 후기","icon":"camera","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"food_reviewPhotos_3","cat":"food","counter":"reviewPhotos","need":3,"name":"한 끼의 기록","icon":"camera","mat":"gold","shape":"hexstar","hidden":0,"desc":""},{"id":"food_reviewPhotos_10","cat":"food","counter":"reviewPhotos","need":10,"name":"사진 미식가","icon":"camera","mat":"diamond","shape":"shield","hidden":0,"desc":""},{"id":"food_storeClaims_1","cat":"food","counter":"storeClaims","need":1,"name":"첫 사장님 신청","icon":"store","mat":"bronze","shape":"hexstar","hidden":0,"desc":""},{"id":"food_storeClaims_2","cat":"food","counter":"storeClaims","need":2,"name":"우리 가게 등록","icon":"store","mat":"emerald","shape":"shield","hidden":0,"desc":""},{"id":"food_receipts_1","cat":"food","counter":"receipts","need":1,"name":"첫 영수증 촬영","icon":"receipt","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"food_receipts_5","cat":"food","counter":"receipts","need":5,"name":"영수증 수집가","icon":"receipt","mat":"emerald","shape":"hex","hidden":0,"desc":""},{"id":"food_reviewKeywords_5","cat":"food","counter":"reviewKeywords","need":5,"name":"키워드 한 스푼","icon":"star","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"food_reviewKeywords_20","cat":"food","counter":"reviewKeywords","need":20,"name":"한 줄 평의 달인","icon":"star","mat":"emerald","shape":"circle","hidden":0,"desc":""},{"id":"utility_fuelReports_1","cat":"utility","counter":"fuelReports","need":1,"name":"첫 주유가 제보","icon":"fuel","mat":"bronze","shape":"circle","hidden":0,"desc":""},{"id":"utility_fuelReports_3","cat":"utility","counter":"fuelReports","need":3,"name":"알뜰 주유 정보","icon":"fuel","mat":"silver","shape":"star","hidden":0,"desc":""},{"id":"utility_fuelReports_10","cat":"utility","counter":"fuelReports","need":10,"name":"유가 지킴이","icon":"fuel","mat":"gold","shape":"diamond","hidden":0,"desc":""},{"id":"utility_fuelReports_30","cat":"utility","counter":"fuelReports","need":30,"name":"주유소 탐정","icon":"fuel","mat":"emerald","shape":"crown","hidden":0,"desc":""},{"id":"utility_fuelReports_100","cat":"utility","counter":"fuelReports","need":100,"name":"유가 백과","icon":"fuel","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"utility_bssReports_1","cat":"utility","counter":"bssReports","need":1,"name":"첫 배터리 제보","icon":"battery","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"utility_bssReports_3","cat":"utility","counter":"bssReports","need":3,"name":"충전 지도","icon":"battery","mat":"gold","shape":"diamond","hidden":0,"desc":""},{"id":"utility_bssReports_5","cat":"utility","counter":"bssReports","need":5,"name":"배터리 길잡이","icon":"battery","mat":"diamond","shape":"crown","hidden":0,"desc":""},{"id":"utility_restroomAdds_1","cat":"utility","counter":"restroomAdds","need":1,"name":"첫 화장실 제보","icon":"wc","mat":"bronze","shape":"diamond","hidden":0,"desc":""},{"id":"utility_restroomAdds_3","cat":"utility","counter":"restroomAdds","need":3,"name":"급할 때 은인","icon":"wc","mat":"silver","shape":"crown","hidden":0,"desc":""},{"id":"utility_restroomAdds_10","cat":"utility","counter":"restroomAdds","need":10,"name":"개방 화장실 지도","icon":"wc","mat":"gold","shape":"banner","hidden":0,"desc":""},{"id":"utility_restroomAdds_30","cat":"utility","counter":"restroomAdds","need":30,"name":"화장실 탐험가","icon":"wc","mat":"emerald","shape":"hexstar","hidden":0,"desc":""},{"id":"utility_restroomAdds_50","cat":"utility","counter":"restroomAdds","need":50,"name":"비상구 지기","icon":"wc","mat":"diamond","shape":"shield","hidden":0,"desc":""},{"id":"utility_restroomVerifies_1","cat":"utility","counter":"restroomVerifies","need":1,"name":"첫 화장실 확인","icon":"check","mat":"bronze","shape":"crown","hidden":0,"desc":""},{"id":"utility_restroomVerifies_5","cat":"utility","counter":"restroomVerifies","need":5,"name":"현장 확인대","icon":"check","mat":"gold","shape":"banner","hidden":0,"desc":""},{"id":"utility_restroomVerifies_20","cat":"utility","counter":"restroomVerifies","need":20,"name":"믿음의 화장실","icon":"check","mat":"diamond","shape":"hexstar","hidden":0,"desc":""},{"id":"utility_centerReviews_1","cat":"utility","counter":"centerReviews","need":1,"name":"첫 정비 후기","icon":"wrench","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"utility_centerReviews_3","cat":"utility","counter":"centerReviews","need":3,"name":"정비소 리뷰어","icon":"wrench","mat":"silver","shape":"hexstar","hidden":0,"desc":""},{"id":"utility_centerReviews_10","cat":"utility","counter":"centerReviews","need":10,"name":"정비 지도","icon":"wrench","mat":"emerald","shape":"shield","hidden":0,"desc":""},{"id":"utility_centerReviews_30","cat":"utility","counter":"centerReviews","need":30,"name":"정비 박사","icon":"wrench","mat":"diamond","shape":"hex","hidden":0,"desc":""},{"id":"utility_bikeReviews_1","cat":"utility","counter":"bikeReviews","need":1,"name":"첫 바이크 후기","icon":"helmet","mat":"bronze","shape":"hexstar","hidden":0,"desc":""},{"id":"utility_bikeReviews_3","cat":"utility","counter":"bikeReviews","need":3,"name":"시승 리뷰어","icon":"helmet","mat":"gold","shape":"shield","hidden":0,"desc":""},{"id":"utility_bikeReviews_10","cat":"utility","counter":"bikeReviews","need":10,"name":"바이크 평론가","icon":"helmet","mat":"diamond","shape":"hex","hidden":0,"desc":""},{"id":"utility_bikeVotes_1","cat":"utility","counter":"bikeVotes","need":1,"name":"첫 정보 평가","icon":"thumb","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"utility_bikeVotes_5","cat":"utility","counter":"bikeVotes","need":5,"name":"정비 정보 심사","icon":"thumb","mat":"emerald","shape":"hex","hidden":0,"desc":""},{"id":"market_goodsListed_1","cat":"market","counter":"goodsListed","need":1,"name":"첫 장터 등록","icon":"box","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"market_goodsListed_3","cat":"market","counter":"goodsListed","need":3,"name":"장터 셀러","icon":"box","mat":"silver","shape":"circle","hidden":0,"desc":""},{"id":"market_goodsListed_5","cat":"market","counter":"goodsListed","need":5,"name":"장터 상인","icon":"box","mat":"gold","shape":"star","hidden":0,"desc":""},{"id":"market_goodsListed_10","cat":"market","counter":"goodsListed","need":10,"name":"중고 거래 달인","icon":"box","mat":"emerald","shape":"diamond","hidden":0,"desc":""},{"id":"market_goodsListed_20","cat":"market","counter":"goodsListed","need":20,"name":"장터 마스터","icon":"box","mat":"diamond","shape":"crown","hidden":0,"desc":""},{"id":"market_goodsListed_50","cat":"market","counter":"goodsListed","need":50,"name":"장터 사장님","icon":"box","mat":"obsidian","shape":"banner","hidden":0,"desc":""},{"id":"market_goodsSold_1","cat":"market","counter":"goodsSold","need":1,"name":"첫 거래 완료","icon":"ticket","mat":"bronze","shape":"circle","hidden":0,"desc":""},{"id":"market_goodsSold_2","cat":"market","counter":"goodsSold","need":2,"name":"두 번의 손길","icon":"ticket","mat":"silver","shape":"star","hidden":0,"desc":""},{"id":"market_goodsSold_5","cat":"market","counter":"goodsSold","need":5,"name":"거래 성사","icon":"ticket","mat":"gold","shape":"diamond","hidden":0,"desc":""},{"id":"market_goodsSold_10","cat":"market","counter":"goodsSold","need":10,"name":"판매의 달인","icon":"ticket","mat":"emerald","shape":"crown","hidden":0,"desc":""},{"id":"market_goodsSold_30","cat":"market","counter":"goodsSold","need":30,"name":"장터 전설","icon":"ticket","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"market_goodsLiked_1","cat":"market","counter":"goodsLiked","need":1,"name":"첫 찜","icon":"heart","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"market_goodsLiked_3","cat":"market","counter":"goodsLiked","need":3,"name":"찜 수집가","icon":"heart","mat":"silver","shape":"diamond","hidden":0,"desc":""},{"id":"market_goodsLiked_10","cat":"market","counter":"goodsLiked","need":10,"name":"장터 눈썰미","icon":"heart","mat":"emerald","shape":"crown","hidden":0,"desc":""},{"id":"market_goodsLiked_30","cat":"market","counter":"goodsLiked","need":30,"name":"찜의 달인","icon":"heart","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"market_tradeReviewsGot_1","cat":"market","counter":"tradeReviewsGot","need":1,"name":"첫 거래 후기","icon":"star","mat":"bronze","shape":"diamond","hidden":0,"desc":""},{"id":"market_tradeReviewsGot_3","cat":"market","counter":"tradeReviewsGot","need":3,"name":"매너 칭찬","icon":"star","mat":"gold","shape":"crown","hidden":0,"desc":""},{"id":"market_tradeReviewsGot_10","cat":"market","counter":"tradeReviewsGot","need":10,"name":"신뢰의 거래","icon":"star","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"market_tradeChats_1","cat":"market","counter":"tradeChats","need":1,"name":"첫 거래 채팅","icon":"chat","mat":"bronze","shape":"crown","hidden":0,"desc":""},{"id":"market_tradeChats_5","cat":"market","counter":"tradeChats","need":5,"name":"거래 대화 달인","icon":"chat","mat":"emerald","shape":"banner","hidden":0,"desc":""},{"id":"market_mannerTemp_370","cat":"market","counter":"mannerTemp","need":370,"name":"37°C 따뜻한 거래","icon":"flame","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"market_mannerTemp_400","cat":"market","counter":"mannerTemp","need":400,"name":"40°C 신뢰의 온기","icon":"flame","mat":"silver","shape":"hexstar","hidden":0,"desc":""},{"id":"market_mannerTemp_450","cat":"market","counter":"mannerTemp","need":450,"name":"45°C 매너의 정점","icon":"flame","mat":"gold","shape":"shield","hidden":0,"desc":""},{"id":"market_mannerTemp_500","cat":"market","counter":"mannerTemp","need":500,"name":"50°C 전설의 매너","icon":"flame","mat":"emerald","shape":"hex","hidden":0,"desc":""},{"id":"market_mannerTemp_600","cat":"market","counter":"mannerTemp","need":600,"name":"60°C 거래의 신","icon":"flame","mat":"diamond","shape":"circle","hidden":0,"desc":""},{"id":"friends_friends_1","cat":"friends","counter":"friends","need":1,"name":"첫 친구","icon":"users","mat":"bronze","shape":"hexstar","hidden":0,"desc":""},{"id":"friends_friends_2","cat":"friends","counter":"friends","need":2,"name":"둘도 없는 사이","icon":"users","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"friends_friends_3","cat":"friends","counter":"friends","need":3,"name":"동료 라이더","icon":"users","mat":"silver","shape":"hex","hidden":0,"desc":""},{"id":"friends_friends_5","cat":"friends","counter":"friends","need":5,"name":"다섯 친구","icon":"users","mat":"gold","shape":"circle","hidden":0,"desc":""},{"id":"friends_friends_10","cat":"friends","counter":"friends","need":10,"name":"우리 크루","icon":"users","mat":"emerald","shape":"star","hidden":0,"desc":""},{"id":"friends_friends_20","cat":"friends","counter":"friends","need":20,"name":"라이더 네트워크","icon":"users","mat":"diamond","shape":"diamond","hidden":0,"desc":""},{"id":"friends_friends_50","cat":"friends","counter":"friends","need":50,"name":"인싸 라이더","icon":"users","mat":"obsidian","shape":"crown","hidden":0,"desc":""},{"id":"friends_inviteLog_1","cat":"friends","counter":"inviteLog","need":1,"name":"첫 초대","icon":"megaphone","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"friends_inviteLog_2","cat":"friends","counter":"inviteLog","need":2,"name":"초대의 시작","icon":"megaphone","mat":"silver","shape":"hex","hidden":0,"desc":""},{"id":"friends_inviteLog_5","cat":"friends","counter":"inviteLog","need":5,"name":"초대 전도사","icon":"megaphone","mat":"gold","shape":"circle","hidden":0,"desc":""},{"id":"friends_inviteLog_10","cat":"friends","counter":"inviteLog","need":10,"name":"친구 모으기","icon":"megaphone","mat":"emerald","shape":"star","hidden":0,"desc":""},{"id":"friends_inviteLog_30","cat":"friends","counter":"inviteLog","need":30,"name":"초대 대장","icon":"megaphone","mat":"diamond","shape":"diamond","hidden":0,"desc":""},{"id":"friends_inviteRewards_1","cat":"friends","counter":"inviteRewards","need":1,"name":"첫 초대 보상","icon":"gift","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"friends_inviteRewards_3","cat":"friends","counter":"inviteRewards","need":3,"name":"초대 성과","icon":"gift","mat":"gold","shape":"circle","hidden":0,"desc":""},{"id":"friends_inviteRewards_10","cat":"friends","counter":"inviteRewards","need":10,"name":"초대왕","icon":"gift","mat":"diamond","shape":"star","hidden":0,"desc":""},{"id":"friends_cheersSent_1","cat":"friends","counter":"cheersSent","need":1,"name":"첫 응원","icon":"heart","mat":"bronze","shape":"circle","hidden":0,"desc":""},{"id":"friends_cheersSent_5","cat":"friends","counter":"cheersSent","need":5,"name":"커피 한 잔","icon":"heart","mat":"silver","shape":"star","hidden":0,"desc":""},{"id":"friends_cheersSent_10","cat":"friends","counter":"cheersSent","need":10,"name":"응원단장","icon":"heart","mat":"emerald","shape":"diamond","hidden":0,"desc":""},{"id":"friends_cheersSent_30","cat":"friends","counter":"cheersSent","need":30,"name":"따뜻한 손길","icon":"heart","mat":"diamond","shape":"crown","hidden":0,"desc":""},{"id":"friends_guestbookWrites_1","cat":"friends","counter":"guestbookWrites","need":1,"name":"첫 방명록","icon":"pen","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"friends_guestbookWrites_5","cat":"friends","counter":"guestbookWrites","need":5,"name":"한 줄의 정","icon":"pen","mat":"gold","shape":"diamond","hidden":0,"desc":""},{"id":"friends_guestbookWrites_10","cat":"friends","counter":"guestbookWrites","need":10,"name":"방명록 작가","icon":"pen","mat":"diamond","shape":"crown","hidden":0,"desc":""},{"id":"friends_homeVisits_1","cat":"friends","counter":"homeVisits","need":1,"name":"첫 라이더 홈 방문","icon":"door","mat":"bronze","shape":"diamond","hidden":0,"desc":""},{"id":"friends_homeVisits_10","cat":"friends","counter":"homeVisits","need":10,"name":"홈 방문객","icon":"door","mat":"gold","shape":"crown","hidden":0,"desc":""},{"id":"friends_homeVisits_50","cat":"friends","counter":"homeVisits","need":50,"name":"단골 방문객","icon":"door","mat":"diamond","shape":"banner","hidden":0,"desc":""},{"id":"community_posts_1","cat":"community","counter":"posts","need":1,"name":"첫 글","icon":"pen","mat":"bronze","shape":"crown","hidden":0,"desc":""},{"id":"community_posts_2","cat":"community","counter":"posts","need":2,"name":"두 번째 이야기","icon":"pen","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"community_posts_3","cat":"community","counter":"posts","need":3,"name":"동네 글쓴이","icon":"pen","mat":"silver","shape":"hexstar","hidden":0,"desc":""},{"id":"community_posts_5","cat":"community","counter":"posts","need":5,"name":"커뮤니티 멤버","icon":"pen","mat":"gold","shape":"shield","hidden":0,"desc":""},{"id":"community_posts_10","cat":"community","counter":"posts","need":10,"name":"동네 소식통","icon":"pen","mat":"gold","shape":"hex","hidden":0,"desc":""},{"id":"community_posts_20","cat":"community","counter":"posts","need":20,"name":"게시판 단골","icon":"pen","mat":"emerald","shape":"circle","hidden":0,"desc":""},{"id":"community_posts_30","cat":"community","counter":"posts","need":30,"name":"커뮤니티 기둥","icon":"pen","mat":"diamond","shape":"star","hidden":0,"desc":""},{"id":"community_posts_50","cat":"community","counter":"posts","need":50,"name":"이야기꾼","icon":"pen","mat":"diamond","shape":"diamond","hidden":0,"desc":""},{"id":"community_posts_100","cat":"community","counter":"posts","need":100,"name":"커뮤니티의 전설","icon":"pen","mat":"obsidian","shape":"crown","hidden":0,"desc":""},{"id":"community_meetupsHosted_1","cat":"community","counter":"meetupsHosted","need":1,"name":"첫 번개 열기","icon":"users","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"community_meetupsHosted_3","cat":"community","counter":"meetupsHosted","need":3,"name":"모임 호스트","icon":"users","mat":"gold","shape":"hexstar","hidden":0,"desc":""},{"id":"community_meetupsHosted_10","cat":"community","counter":"meetupsHosted","need":10,"name":"라이더 모임장","icon":"users","mat":"diamond","shape":"shield","hidden":0,"desc":""},{"id":"community_postBoards_2","cat":"community","counter":"postBoards","need":2,"name":"두 게시판 탐험","icon":"book","mat":"bronze","shape":"hexstar","hidden":0,"desc":""},{"id":"community_postBoards_3","cat":"community","counter":"postBoards","need":3,"name":"세 게시판 마스터","icon":"book","mat":"emerald","shape":"shield","hidden":0,"desc":""},{"id":"community_chatMsgsSent_1","cat":"community","counter":"chatMsgsSent","need":1,"name":"첫 인사","icon":"chat","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"community_chatMsgsSent_10","cat":"community","counter":"chatMsgsSent","need":10,"name":"수다쟁이","icon":"chat","mat":"silver","shape":"hex","hidden":0,"desc":""},{"id":"community_chatMsgsSent_50","cat":"community","counter":"chatMsgsSent","need":50,"name":"채팅 달인","icon":"chat","mat":"gold","shape":"circle","hidden":0,"desc":""},{"id":"community_chatMsgsSent_100","cat":"community","counter":"chatMsgsSent","need":100,"name":"대화의 중심","icon":"chat","mat":"emerald","shape":"star","hidden":0,"desc":""},{"id":"community_chatMsgsSent_500","cat":"community","counter":"chatMsgsSent","need":500,"name":"채팅의 신","icon":"chat","mat":"diamond","shape":"diamond","hidden":0,"desc":""},{"id":"community_chatDays_1","cat":"community","counter":"chatDays","need":1,"name":"첫 채팅날","icon":"chat","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"community_chatDays_7","cat":"community","counter":"chatDays","need":7,"name":"일주일 수다","icon":"chat","mat":"gold","shape":"circle","hidden":0,"desc":""},{"id":"community_chatDays_30","cat":"community","counter":"chatDays","need":30,"name":"한 달 채팅","icon":"chat","mat":"diamond","shape":"star","hidden":0,"desc":""},{"id":"community_postChars_1000","cat":"community","counter":"postChars","need":1000,"name":"천 자의 기록","icon":"pen","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"community_postDays_1","cat":"community","counter":"postDays","need":1,"name":"첫 글 쓴 날","icon":"calendar","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"community_postDays_7","cat":"community","counter":"postDays","need":7,"name":"일주일 글쓰기","icon":"calendar","mat":"emerald","shape":"diamond","hidden":0,"desc":""},{"id":"radio_radioFavs_1","cat":"radio","counter":"radioFavs","need":1,"name":"첫 즐겨찾기","icon":"star","mat":"bronze","shape":"diamond","hidden":0,"desc":""},{"id":"radio_radioFavs_3","cat":"radio","counter":"radioFavs","need":3,"name":"채널 수집","icon":"star","mat":"silver","shape":"crown","hidden":0,"desc":""},{"id":"radio_radioFavs_5","cat":"radio","counter":"radioFavs","need":5,"name":"라디오 단골","icon":"star","mat":"gold","shape":"banner","hidden":0,"desc":""},{"id":"radio_radioFavs_10","cat":"radio","counter":"radioFavs","need":10,"name":"취향 저격","icon":"star","mat":"emerald","shape":"hexstar","hidden":0,"desc":""},{"id":"radio_radioFavs_20","cat":"radio","counter":"radioFavs","need":20,"name":"라디오 매니아","icon":"star","mat":"diamond","shape":"shield","hidden":0,"desc":""},{"id":"radio_radioPlays_1","cat":"radio","counter":"radioPlays","need":1,"name":"첫 재생","icon":"radio","mat":"bronze","shape":"crown","hidden":0,"desc":""},{"id":"radio_radioPlays_5","cat":"radio","counter":"radioPlays","need":5,"name":"출근길 라디오","icon":"radio","mat":"silver","shape":"banner","hidden":0,"desc":""},{"id":"radio_radioPlays_10","cat":"radio","counter":"radioPlays","need":10,"name":"라디오 애청자","icon":"radio","mat":"gold","shape":"hexstar","hidden":0,"desc":""},{"id":"radio_radioPlays_30","cat":"radio","counter":"radioPlays","need":30,"name":"방송 덕후","icon":"radio","mat":"emerald","shape":"shield","hidden":0,"desc":""},{"id":"radio_radioPlays_100","cat":"radio","counter":"radioPlays","need":100,"name":"라디오 중독","icon":"radio","mat":"diamond","shape":"hex","hidden":0,"desc":""},{"id":"radio_radioChannels_1","cat":"radio","counter":"radioChannels","need":1,"name":"첫 채널 탐험","icon":"compass","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"radio_radioChannels_5","cat":"radio","counter":"radioChannels","need":5,"name":"채널 탐험가","icon":"compass","mat":"silver","shape":"hexstar","hidden":0,"desc":""},{"id":"radio_radioChannels_10","cat":"radio","counter":"radioChannels","need":10,"name":"주파수 여행자","icon":"compass","mat":"emerald","shape":"shield","hidden":0,"desc":""},{"id":"radio_radioChannels_30","cat":"radio","counter":"radioChannels","need":30,"name":"라디오 백과","icon":"compass","mat":"diamond","shape":"hex","hidden":0,"desc":""},{"id":"radio_radioSec_10","cat":"radio","counter":"radioSec","need":10,"name":"10분 청취","icon":"headphones","mat":"bronze","shape":"hexstar","hidden":0,"desc":""},{"id":"radio_radioSec_60","cat":"radio","counter":"radioSec","need":60,"name":"한 시간 청취","icon":"headphones","mat":"silver","shape":"shield","hidden":0,"desc":""},{"id":"radio_radioSec_300","cat":"radio","counter":"radioSec","need":300,"name":"다섯 시간 청취","icon":"headphones","mat":"emerald","shape":"hex","hidden":0,"desc":""},{"id":"radio_radioSec_1000","cat":"radio","counter":"radioSec","need":1000,"name":"라디오와 함께","icon":"headphones","mat":"diamond","shape":"circle","hidden":0,"desc":""},{"id":"radio_radioDays_1","cat":"radio","counter":"radioDays","need":1,"name":"첫 30분 동행","icon":"radio","mat":"bronze","shape":"shield","hidden":0,"desc":""},{"id":"radio_radioDays_7","cat":"radio","counter":"radioDays","need":7,"name":"일주일 동행","icon":"radio","mat":"gold","shape":"hex","hidden":0,"desc":""},{"id":"radio_radioDays_30","cat":"radio","counter":"radioDays","need":30,"name":"한 달 동행","icon":"radio","mat":"diamond","shape":"circle","hidden":0,"desc":""},{"id":"radio_musicPlaylists_1","cat":"radio","counter":"musicPlaylists","need":1,"name":"첫 플레이리스트","icon":"music","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"radio_musicPlaylists_3","cat":"radio","counter":"musicPlaylists","need":3,"name":"음악 큐레이터","icon":"music","mat":"emerald","shape":"circle","hidden":0,"desc":""},{"id":"radio_musicGenreTaps_5","cat":"radio","counter":"musicGenreTaps","need":5,"name":"장르 탐색","icon":"disc","mat":"bronze","shape":"circle","hidden":0,"desc":""},{"id":"radio_musicGenreTaps_20","cat":"radio","counter":"musicGenreTaps","need":20,"name":"취향 탐험","icon":"disc","mat":"emerald","shape":"star","hidden":0,"desc":""},{"id":"shop_questsClaimed_1","cat":"shop","counter":"questsClaimed","need":1,"name":"첫 퀘스트 완료","icon":"medal","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"shop_questsClaimed_3","cat":"shop","counter":"questsClaimed","need":3,"name":"오늘의 도전","icon":"medal","mat":"silver","shape":"diamond","hidden":0,"desc":""},{"id":"shop_questsClaimed_5","cat":"shop","counter":"questsClaimed","need":5,"name":"퀘스트 러너","icon":"medal","mat":"gold","shape":"crown","hidden":0,"desc":""},{"id":"shop_questsClaimed_10","cat":"shop","counter":"questsClaimed","need":10,"name":"도전의 습관","icon":"medal","mat":"emerald","shape":"banner","hidden":0,"desc":""},{"id":"shop_questsClaimed_25","cat":"shop","counter":"questsClaimed","need":25,"name":"퀘스트 헌터","icon":"medal","mat":"diamond","shape":"hexstar","hidden":0,"desc":""},{"id":"shop_questsClaimed_50","cat":"shop","counter":"questsClaimed","need":50,"name":"퀘스트 마스터","icon":"medal","mat":"obsidian","shape":"shield","hidden":0,"desc":""},{"id":"shop_comboBest_1","cat":"shop","counter":"comboBest","need":1,"name":"무사고 스타트","icon":"flame","mat":"bronze","shape":"diamond","hidden":0,"desc":""},{"id":"shop_comboBest_3","cat":"shop","counter":"comboBest","need":3,"name":"안전 콤보","icon":"flame","mat":"silver","shape":"crown","hidden":0,"desc":""},{"id":"shop_comboBest_5","cat":"shop","counter":"comboBest","need":5,"name":"무사고 러너","icon":"flame","mat":"emerald","shape":"banner","hidden":0,"desc":""},{"id":"shop_comboBest_10","cat":"shop","counter":"comboBest","need":10,"name":"안전의 정석","icon":"flame","mat":"diamond","shape":"hexstar","hidden":0,"desc":""},{"id":"shop_camBest_5","cat":"shop","counter":"camBest","need":5,"name":"단속 퍼펙트 5","icon":"camera","mat":"bronze","shape":"crown","hidden":0,"desc":""},{"id":"shop_camBest_10","cat":"shop","counter":"camBest","need":10,"name":"단속 퍼펙트 10","icon":"camera","mat":"gold","shape":"banner","hidden":0,"desc":""},{"id":"shop_camBest_30","cat":"shop","counter":"camBest","need":30,"name":"단속 마스터","icon":"camera","mat":"diamond","shape":"hexstar","hidden":0,"desc":""},{"id":"shop_stamps_1","cat":"shop","counter":"stamps","need":1,"name":"첫 스탬프","icon":"stamp","mat":"bronze","shape":"banner","hidden":0,"desc":""},{"id":"shop_stamps_5","cat":"shop","counter":"stamps","need":5,"name":"카페 순례","icon":"stamp","mat":"silver","shape":"hexstar","hidden":0,"desc":""},{"id":"shop_stamps_10","cat":"shop","counter":"stamps","need":10,"name":"스탬프 수집가","icon":"stamp","mat":"emerald","shape":"shield","hidden":0,"desc":""},{"id":"shop_stamps_30","cat":"shop","counter":"stamps","need":30,"name":"도장 수집가","icon":"stamp","mat":"diamond","shape":"hex","hidden":0,"desc":""},{"id":"shop_weatherDays_1","cat":"shop","counter":"weatherDays","need":1,"name":"비 오는 날에도","icon":"snow","mat":"bronze","shape":"hexstar","hidden":0,"desc":""},{"id":"shop_weatherDays_3","cat":"shop","counter":"weatherDays","need":3,"name":"악천후 용사","icon":"snow","mat":"emerald","shape":"shield","hidden":0,"desc":""},{"id":"shop_fuelSavedCount_1","cat":"shop","counter":"fuelSavedCount","need":1,"name":"알뜰 주유 첫걸음","icon":"fuel","mat":"silver","shape":"crown","hidden":0,"desc":""},{"id":"shop_ownedFigs_1","cat":"shop","counter":"ownedFigs","need":1,"name":"첫 맥시미","icon":"box","mat":"bronze","shape":"hex","hidden":0,"desc":""},{"id":"shop_ownedFigs_3","cat":"shop","counter":"ownedFigs","need":3,"name":"맥시미 컬렉터","icon":"box","mat":"gold","shape":"circle","hidden":0,"desc":""},{"id":"shop_ownedFigs_5","cat":"shop","counter":"ownedFigs","need":5,"name":"맥시미 마스터","icon":"box","mat":"diamond","shape":"star","hidden":0,"desc":""},{"id":"shop_ownedTitles_3","cat":"shop","counter":"ownedTitles","need":3,"name":"칭호 수집가","icon":"crown","mat":"gold","shape":"crown","hidden":0,"desc":""},{"id":"shop_ownedItems_10","cat":"shop","counter":"ownedItems","need":10,"name":"샵 컬렉터","icon":"chest","mat":"emerald","shape":"crown","hidden":0,"desc":""},{"id":"special_founder_1","cat":"special","counter":"founder","need":1,"name":"창립 라이더","icon":"flag","mat":"obsidian","shape":"star","hidden":0,"desc":""},{"id":"special_betaDays_7","cat":"special","counter":"betaDays","need":7,"name":"창립 7일","icon":"rocket","mat":"bronze","shape":"crown","hidden":0,"desc":""},{"id":"special_betaDays_30","cat":"special","counter":"betaDays","need":30,"name":"창립 30일","icon":"rocket","mat":"gold","shape":"banner","hidden":0,"desc":""},{"id":"special_betaDays_100","cat":"special","counter":"betaDays","need":100,"name":"창립 100일","icon":"rocket","mat":"diamond","shape":"hexstar","hidden":0,"desc":""},{"id":"special_seasonSpring_1","cat":"special","counter":"seasonSpring","need":1,"name":"봄의 라이더","icon":"flower","mat":"emerald","shape":"star","hidden":0,"desc":""},{"id":"special_seasonSummer_1","cat":"special","counter":"seasonSummer","need":1,"name":"여름의 라이더","icon":"sun","mat":"gold","shape":"star","hidden":0,"desc":""},{"id":"special_seasonAutumn_1","cat":"special","counter":"seasonAutumn","need":1,"name":"가을의 라이더","icon":"leaf","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"special_seasonWinter_1","cat":"special","counter":"seasonWinter","need":1,"name":"겨울의 라이더","icon":"snow","mat":"diamond","shape":"star","hidden":0,"desc":""},{"id":"special_seasonCount_2","cat":"special","counter":"seasonCount","need":2,"name":"두 계절의 추억","icon":"compass","mat":"bronze","shape":"circle","hidden":0,"desc":""},{"id":"special_seasonCount_4","cat":"special","counter":"seasonCount","need":4,"name":"사계절 라이더","icon":"compass","mat":"emerald","shape":"star","hidden":0,"desc":""},{"id":"special_holidays_1","cat":"special","counter":"holidays","need":1,"name":"기념일의 방문","icon":"gift","mat":"bronze","shape":"star","hidden":0,"desc":""},{"id":"special_holidays_3","cat":"special","counter":"holidays","need":3,"name":"기념일 수집가","icon":"gift","mat":"emerald","shape":"diamond","hidden":0,"desc":""},{"id":"special_totalOwned_1","cat":"special","counter":"totalOwned","need":1,"name":"첫 배지","icon":"trophy","mat":"bronze","shape":"diamond","hidden":0,"desc":""},{"id":"special_totalOwned_10","cat":"special","counter":"totalOwned","need":10,"name":"배지 수집가","icon":"trophy","mat":"silver","shape":"crown","hidden":0,"desc":""},{"id":"special_totalOwned_25","cat":"special","counter":"totalOwned","need":25,"name":"트로피 헌터","icon":"trophy","mat":"gold","shape":"banner","hidden":0,"desc":""},{"id":"special_totalOwned_50","cat":"special","counter":"totalOwned","need":50,"name":"컬렉션 마스터","icon":"trophy","mat":"emerald","shape":"hexstar","hidden":0,"desc":""},{"id":"special_totalOwned_100","cat":"special","counter":"totalOwned","need":100,"name":"배지 백","icon":"trophy","mat":"diamond","shape":"shield","hidden":0,"desc":""},{"id":"special_totalOwned_150","cat":"special","counter":"totalOwned","need":150,"name":"뱃지 컬렉션의 전설","icon":"trophy","mat":"obsidian","shape":"hex","hidden":0,"desc":""},{"id":"special_nightVisits_7","cat":"special","counter":"nightVisits","need":7,"name":"심야의 지킴이","icon":"moon","mat":"obsidian","shape":"hex","hidden":1,"desc":""},{"id":"special_restroomAdds_25","cat":"special","counter":"restroomAdds","need":25,"name":"화장실 지도왕","icon":"wc","mat":"diamond","shape":"diamond","hidden":1,"desc":""},{"id":"special_stamps_50","cat":"special","counter":"stamps","need":50,"name":"도장 수집의 신","icon":"stamp","mat":"obsidian","shape":"hexstar","hidden":1,"desc":""},{"id":"special_camBest_50","cat":"special","counter":"camBest","need":50,"name":"단속의 신","icon":"camera","mat":"diamond","shape":"circle","hidden":1,"desc":""},{"id":"special_comboBest_30","cat":"special","counter":"comboBest","need":30,"name":"무사고 전설","icon":"flame","mat":"obsidian","shape":"crown","hidden":1,"desc":""},{"id":"special_storeVotes_50","cat":"special","counter":"storeVotes","need":50,"name":"동네 신뢰의 왕","icon":"check","mat":"diamond","shape":"shield","hidden":1,"desc":""},{"id":"special_ownedTitles_10","cat":"special","counter":"ownedTitles","need":10,"name":"칭호 수집의 신","icon":"crown","mat":"obsidian","shape":"star","hidden":1,"desc":""}]};
  if (!BC_DATA || !BC_DATA.badges) return;

  var LS = "rider_badge_collection_v43113_v1";
  var CATS = BC_DATA.cats;
  var ACT = BC_DATA.activities;
  var MATS = BC_DATA.mats;
  var SHAPES = BC_DATA.shapes;
  var CATALOG = BC_DATA.badges.slice();
  var BADGE_MAP = {};
  var CAT_MAP = {};
  CATS.forEach(function (c) { CAT_MAP[c.key] = c; });
  CATALOG.forEach(function (b, i) {
    b.order = i;
    BADGE_MAP[b.id] = b;
    if (!b.desc) b.desc = descOf(b);
  });
  var DAY = 86400000;
  var HOLIDAYS = { "01-01": 1, "03-01": 1, "05-05": 1, "06-06": 1, "08-15": 1, "10-03": 1, "10-09": 1, "12-25": 1 };
  var FOUNDER_CUTOFF = Date.UTC(2027, 0, 1) - 9 * 3600 * 1000; /* 2027-01-01 00:00 KST 이전 첫 실행 = 창립 베타 */

  /* ─────────────── 유틸 ─────────────── */
  function $(s, r) { try { return (r || document).querySelector(s); } catch (e) { return null; } }
  function $$(s, r) { try { return Array.prototype.slice.call((r || document).querySelectorAll(s)); } catch (e) { return []; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" ? v : {}; }
  function fmtInt(n) { try { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); } catch (e) { return String(Math.round(Number(n) || 0)); } }
  function fmtVal(counter, v) {
    var a = ACT[counter] || {};
    var n = Number(v) || 0;
    if (a.scale === 0.1 || (a.decimals && a.decimals > 0)) return (n * (a.scale || 1)).toFixed(a.decimals || 1);
    return fmtInt(n);
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function kst(now) {
    var t = new Date((now || Date.now()) + 9 * 3600 * 1000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), dow: t.getUTCDay() };
  }
  function kday(now) { var k = kst(now); return k.y + "-" + pad2(k.m) + "-" + pad2(k.d); }
  function dotDay(day) { return String(day || "").replace(/-/g, "."); }
  function ribbonDay(day) { var p = String(day || "").split("-"); return p.length === 3 ? p[0].slice(2) + "." + p[1] + "." + p[2] : ""; }
  function dayNum(day) { var p = String(day || "").split("-"); return Date.UTC(+p[0], (+p[1]) - 1, +p[2]); }
  function seasonOfMonth(m) { return m >= 3 && m <= 5 ? "spring" : (m >= 6 && m <= 8 ? "summer" : (m >= 9 && m <= 11 ? "autumn" : "winter")); }
  function sameName(a, b) {
    a = String(a == null ? "" : a).trim(); b = String(b == null ? "" : b).trim();
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length === b.length && a.length >= 2 && a.indexOf("*") >= 0) {
      for (var i = 0; i < a.length; i++) { if (a[i] !== "*" && a[i] !== b[i]) return false; }
      return true;
    }
    if (b.length === a.length && b.indexOf("*") >= 0) return sameName(b, a);
    return false;
  }
  function toast(msg, type) { try { if (window.__rider && typeof window.__rider.toast === "function") { window.__rider.toast(msg, type || "ok"); return; } } catch (e) { } }
  function safeCall(fn) { try { return fn(); } catch (e) { return null; } }

  function appS() { try { return (window.__rider && window.__rider.state) || null; } catch (e) { return null; } }
  function myId() { var s = appS(); return String((s && s.profile && s.profile.id) || "").trim(); }
  function myName() { var s = appS(); return String((s && s.profile && s.profile.name) || "").trim(); }
  function isBooted() { try { return document.documentElement.dataset.ready === "1" && !!appS(); } catch (e) { return false; } }

  /* localStorage 읽기 — DualMode77 계정 스코프 키 우선, 없으면 plain / key::* 스캔 */
  function readLS(key, fb) {
    var raw = null;
    try { if (window.DualMode77 && typeof window.DualMode77.lsGet === "function") raw = window.DualMode77.lsGet(key); } catch (e) { }
    if (raw == null) {
      try {
        raw = localStorage.getItem(key);
        if (raw == null) {
          var pre = key + "::";
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k && k.indexOf(pre) === 0) { var v = localStorage.getItem(k); if (v != null && v !== "") { raw = v; break; } }
          }
        }
      } catch (e) { }
    }
    if (raw == null) return fb;
    try { return JSON.parse(raw); } catch (e) { return fb; }
  }
  function readRaw(key, fb) {
    try { var v = localStorage.getItem(key); return v == null ? fb : v; } catch (e) { return fb; }
  }

  /* ─────────────── 자체 상태 저장 ─────────────── */
  function blankEv() {
    return {
      chatMsgs: 0, chatDays: {}, radioPlays: 0, radioChannels: {}, radioLastCh: "", radioLastAt: 0,
      musicByDate: {}, questSeen: {}, questsClaimed: 0,
      hazardSeen: {}, hazardReports: 0, hazardVerSeen: {}, hazardVerifies: 0
    };
  }
  function blankState() {
    return { v: 1, firstAt: 0, days: {}, seasons: {}, holidays: {}, ev: blankEv(), unlocked: {}, shelf: [] };
  }
  function loadState() {
    var o = readLS(LS, null);
    var b = blankState();
    if (!o || typeof o !== "object") return b;
    b.firstAt = num(o.firstAt);
    b.days = obj(o.days); b.seasons = obj(o.seasons); b.holidays = obj(o.holidays);
    b.unlocked = obj(o.unlocked); b.shelf = arr(o.shelf).filter(function (id) { return BADGE_MAP[id]; }).slice(0, 6);
    var ev = obj(o.ev);
    var be = blankEv();
    Object.keys(be).forEach(function (k) { if (ev[k] !== undefined) be[k] = ev[k]; });
    be.chatDays = obj(be.chatDays); be.radioChannels = obj(be.radioChannels); be.musicByDate = obj(be.musicByDate);
    be.questSeen = obj(be.questSeen); be.hazardSeen = obj(be.hazardSeen); be.hazardVerSeen = obj(be.hazardVerSeen);
    b.ev = be;
    return b;
  }
  var st = loadState();
  var saveTimer = 0;
  function saveState(now) {
    if (saveTimer) { try { clearTimeout(saveTimer); } catch (e) { } saveTimer = 0; }
    try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) { }
  }
  function saveStateSoon() {
    if (saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = 0; try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) { } }, 160);
  }
  function pruneMap(m, max) {
    var ks = Object.keys(m || {});
    if (ks.length > max) { for (var i = 0; i < ks.length - max; i++) delete m[ks[i]]; }
  }

  /* ─────────────── 방문·시즌·기념일 기록 (실제 앱 실행) ─────────────── */
  function recordVisit(now) {
    now = now || Date.now();
    var k = kst(now), d = kday(now), changed = false;
    if (!st.firstAt || st.firstAt > now) { st.firstAt = now; changed = true; }
    if (!st.days[d]) {
      st.days[d] = { first: now, morning: 0, night: 0, weekend: 0 };
      changed = true;
    }
    var rec = st.days[d];
    if (k.h >= 5 && k.h < 8 && !rec.morning) { rec.morning = 1; changed = true; }
    if ((k.h >= 22 || k.h < 5) && !rec.night) { rec.night = 1; changed = true; }
    if ((k.dow === 0 || k.dow === 6) && !rec.weekend) { rec.weekend = 1; changed = true; }
    var sea = seasonOfMonth(k.m);
    if (!st.seasons[sea]) { st.seasons[sea] = 1; changed = true; }
    var mmdd = pad2(k.m) + "-" + pad2(k.d);
    if (HOLIDAYS[mmdd] && !st.holidays[d]) { st.holidays[d] = 1; changed = true; }
    pruneMap(st.days, 800);
    if (changed) saveStateSoon();
  }

  /* ─────────────── 누적 이벤트 스캔 (실제 데이터 변화 → +N) ─────────────── */
  function scanHazards(list) {
    list = arr(list);
    var me = myId(), nm = myName(), ch = false;
    for (var i = 0; i < list.length; i++) {
      var h = list[i]; if (!h || !h.id) continue;
      if ((me && h.from === me) || sameName(h.name, nm)) {
        if (!st.ev.hazardSeen[h.id]) { st.ev.hazardSeen[h.id] = 1; st.ev.hazardReports++; ch = true; }
      }
      var vb = arr(h.verifiedBy);
      for (var j = 0; j < vb.length; j++) {
        var v = vb[j];
        if (v && me && v.id === me) {
          var tk = h.id + ":" + me;
          if (!st.ev.hazardVerSeen[tk]) { st.ev.hazardVerSeen[tk] = 1; st.ev.hazardVerifies++; ch = true; }
        }
      }
    }
    pruneMap(st.ev.hazardSeen, 500); pruneMap(st.ev.hazardVerSeen, 500);
    if (ch) saveStateSoon();
  }
  function scanQuestClaims(q) {
    q = obj(q); if (!q.today) return;
    var claimed = obj(q.today.claimed), day = String(q.day || "");
    var ch = false;
    Object.keys(claimed).forEach(function (id) {
      if (!claimed[id]) return;
      var tk = day + "|" + id;
      if (!st.ev.questSeen[tk]) { st.ev.questSeen[tk] = 1; st.ev.questsClaimed++; ch = true; }
    });
    pruneMap(st.ev.questSeen, 600);
    if (ch) saveStateSoon();
  }
  function scanMusicTaps(t) {
    t = obj(t); var date = String(t.date || ""), counts = obj(t.counts);
    if (!date || !Object.keys(counts).length) return;
    var bucket = st.ev.musicByDate[date] || (st.ev.musicByDate[date] = {});
    var ch = false;
    Object.keys(counts).forEach(function (g) { var n = Math.floor(num(counts[g])); if (n > num(bucket[g])) { bucket[g] = n; ch = true; } });
    pruneMap(st.ev.musicByDate, 120);
    if (ch) saveStateSoon();
  }
  function scanAllEvents() {
    scanHazards(readLS("rider_hazards_v1", []));
    scanQuestClaims(readLS("rider_quest_loop_v43110", {}));
    scanMusicTaps(readLS("rider_music_genre_taps_v1", {}));
  }

  /* ─────────────── 카운터 계산 (전부 실제 앱 데이터 기반) ─────────────── */
  function econState() { return obj(readLS("rider_econ_v1", {})); }
  function streakOfDays(days) {
    var set = {}; arr(days).forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) set[d] = 1; });
    var n0 = Date.now(), d0 = kday(n0);
    var cur = d0, n = 0;
    if (!set[cur]) {
      var y = kday(n0 - DAY);
      if (!set[y]) return 0;
      cur = y;
    }
    while (set[cur]) { n++; cur = kday(dayNum(cur) - 12 * 3600 * 1000); }
    return n;
  }
  function restroomList() {
    var s = appS(); var out = [], seen = {};
    function add(r) { if (!r || !r.id || seen[r.id]) return; seen[r.id] = 1; out.push(r); }
    try { arr(s && s.backend && s.backend.restrooms).forEach(add); } catch (e) { }
    try { arr(s && s.state && s.state.restrooms).forEach(add); } catch (e) { }
    var lg = readLS("rider_restrooms_v2", []);
    arr(Array.isArray(lg) ? lg : (lg && lg.rooms)).forEach(add);
    return out;
  }
  function mineBy(r, keys) {
    var me = myId(), nm = myName();
    if (!r) return false;
    if (r.mine === true) return true;
    for (var i = 0; i < keys.length; i++) {
      var v = r[keys[i]];
      if (v && me && String(v) === me) return true;
      if (v && sameName(v, nm)) return true;
    }
    return false;
  }

  function computeCounters() {
    var c = {};
    var me = myId(), nm = myName();
    var e = econState();
    var att = obj(e.attendance), attDays = arr(att.days);

    /* 1) 출석·방문 */
    c.attDays = Object.keys(attDays.reduce(function (m, d) { if (d) m[d] = 1; return m; }, {})).length;
    c.attStreak = streakOfDays(attDays);
    var dkeys = Object.keys(st.days || {});
    c.visitDays = dkeys.length;
    c.morningVisits = dkeys.filter(function (k) { return st.days[k] && st.days[k].morning; }).length;
    c.nightVisits = dkeys.filter(function (k) { return st.days[k] && st.days[k].night; }).length;
    c.weekendVisits = dkeys.filter(function (k) { return st.days[k] && st.days[k].weekend; }).length;

    /* 2) 안전 제보·교차인증 */
    var hz = arr(readLS("rider_hazards_v1", []));
    var hzMine = hz.filter(function (h) { return h && ((me && h.from === me) || sameName(h.name, nm)); }).length;
    c.hazardReports = Math.max(num(st.ev.hazardReports), hzMine);
    var hzVer = 0;
    hz.forEach(function (h) { if (h && arr(h.verifiedBy).some(function (v) { return v && me && v.id === me; })) hzVer++; });
    c.hazardVerifies = Math.max(num(st.ev.hazardVerifies), hzVer);
    var votes = obj(readLS("rider_hl_votes_v1", {}));
    var storeVotes = 0;
    Object.keys(votes).forEach(function (sid) { var rec = obj(votes[sid]); if (me && rec[me]) storeVotes++; });
    c.storeVotes = storeVotes;
    var pins = readLS("mr_personal_pins_v1", []);
    c.pinSaves = Array.isArray(pins) ? pins.length : Object.keys(obj(pins)).length;
    var tv = obj(readLS("rider_tip_votes_v1", {}));
    var tipVotes = 0;
    Object.keys(tv).forEach(function (tid) { var m = obj(tv[tid]); if (me && m[me] != null && m[me] !== "" && m[me] !== 0) tipVotes++; });
    c.tipVotes = tipVotes;

    /* 3) 동네 맛집·영수증 후기 */
    var stores = arr(readLS("rider_hl_stores_v1", []));
    var myStores = stores.filter(function (s) { return s && ((me && s.ownerId === me) || s.mine === true); });
    c.storeAdds = myStores.length;
    c.storeVerified = myStores.filter(function (s) { return s.verifyStatus === "verified" || num(s.agreeCount) >= 10; }).length;
    var reviews = arr(readLS("rider_hl_reviews_v1", []));
    var myReviews = reviews.filter(function (r) { return r && me && r.byId === me; });
    c.storeReviews = myReviews.length;
    c.reviewPhotos = myReviews.filter(function (r) { return r && String(r.photo || "").length > 0; }).length +
      myStores.filter(function (s) { return s && String(s.photo || "").length > 0; }).length;
    c.storeClaims = arr(readLS("rider_hl_claims_v1", [])).filter(function (x) { return x && x.status !== "rejected"; }).length;
    c.receipts = arr(readLS("rider_receipts_v1", [])).length;
    c.reviewKeywords = myReviews.reduce(function (n, r) { return n + arr(r.keywords).length; }, 0);

    /* 4) 주유·배터리·화장실·정비 */
    var places = obj(readLS("rider_places_v1", {}));
    c.fuelReports = Object.keys(obj(places.fuelReports)).length;
    c.bssReports = arr(places.bssReports).filter(function (x) { return x && ((me && x.byId === me) || !x.byId); }).length;
    var rests = restroomList();
    c.restroomAdds = rests.filter(function (r) { return r && ((me && r.authorId === me) || sameName(r.authorName, nm)); }).length;
    c.restroomVerifies = rests.filter(function (r) {
      return r && (arr(r.verifications).some(function (v) { return v && me && v.id === me; }) || (me && r.verifiedById === me));
    }).length;
    var cr = readLS("rider_center_reviews_v1", []);
    var crList = Array.isArray(cr) ? cr : [].concat.apply([], Object.keys(obj(cr)).map(function (k) { return arr(cr[k]); }));
    c.centerReviews = crList.filter(function (r) { return mineBy(r, ["authorId", "byId", "uid", "byName", "by"]); }).length;
    var br = arr(readLS("rider_bike_reviews_v1", []));
    c.bikeReviews = br.filter(function (r) { return mineBy(r, ["authorId", "byId", "uid", "byName", "by"]); }).length;
    var bv = obj(readLS("rider_bike_votes_v1", {}));
    var bikeVotes = 0;
    Object.keys(bv).forEach(function (rid) {
      var v = obj(bv[rid]);
      if (me && (arr(v.agree).indexOf(me) >= 0 || arr(v.disagree).indexOf(me) >= 0)) bikeVotes++;
    });
    c.bikeVotes = bikeVotes;

    /* 5) 중고장터·매너 */
    var goods = arr(readLS("rider_hl_goods_v1", []));
    var myGoods = goods.filter(function (g) { return g && ((me && g.ownerId === me) || g.mine === true); });
    c.goodsListed = myGoods.length;
    c.goodsSold = myGoods.filter(function (g) { return g.tradeStatus === "sold"; }).length;
    var likes = obj(readLS("rider_hl_likes_v1", {}));
    c.goodsLiked = Object.keys(likes).filter(function (id) { return obj(likes[id]).me; }).length;
    var thr = obj(readLS("rider_hl_trade_reviews_v1", {}));
    c.tradeReviewsGot = arr(thr[nm]).length || arr(thr[nm ? nm.charAt(0) + "*" + nm.charAt(nm.length - 1) : ""]).length;
    c.tradeChats = Object.keys(obj(readLS("rider_trade_chats_v1", {}))).length;
    var temp10 = 365;
    try {
      var om = window.__odoMannerV43110;
      if (om && om.manner && typeof om.manner.stats === "function" && nm) {
        var ms = om.manner.stats(nm);
        if (ms && isFinite(Number(ms.temp))) temp10 = Math.round(Number(ms.temp) * 10);
      } else {
        var rv = arr(thr[nm]);
        var dl = { 5: 5, 4: 2, 3: 0, 2: -5, 1: -10 };
        rv.forEach(function (x) { temp10 += dl[Math.max(1, Math.min(5, Math.round(num(x && x.stars)))) || 5] || 0; });
      }
    } catch (e2) { }
    c.mannerTemp = Math.max(0, temp10);

    /* 6) 친구·초대·응원 */
    var friends = arr(readLS("rider_friends_v1", []));
    c.friends = friends.filter(function (f) { return f && f.nickname && f.status !== "pending"; }).length;
    c.inviteLog = arr(readLS("rider_invite_log_v1", [])).length;
    var invN = 0;
    try { invN = Math.max(invN, Math.floor(num(JSON.parse(readRaw("rider_invite_reward_count_v1", "0"))))); } catch (e3) { }
    try { invN = Math.max(invN, Math.floor(num(JSON.parse(readRaw("hv_referral_count_v1", "\"0\""))))); } catch (e4) { }
    try {
      arr(e.ledger).forEach(function (r) {
        if (!r) return;
        if (r.kind === "referral_reward" || r.kind === "referral_bonus" || (r.kind === "referral" && r.delta > 0)) invN++;
      });
    } catch (e5) { }
    c.inviteRewards = invN;
    var cheers = obj(readLS("rider_cheers_v1", {}));
    var cheersSent = 0;
    Object.keys(cheers).forEach(function (who) {
      arr(cheers[who]).forEach(function (x) { if (x && ((me && x.from === me) || sameName(x.by, nm))) cheersSent++; });
    });
    c.cheersSent = cheersSent;
    var gb = obj(readLS("rider_minihome_guestbook_v1", {}));
    var gbW = 0;
    Object.keys(gb).forEach(function (uid) {
      arr(gb[uid]).forEach(function (x) {
        if (x && ((me && (x.from === me || x.byId === me)) || sameName(x.by, nm))) gbW++;
      });
    });
    c.guestbookWrites = gbW;
    var vs = obj(readLS("rider_minihome_visits_v1", {}));
    var hv = 0;
    Object.keys(vs).forEach(function (k) { hv += Math.floor(num(vs[k] && vs[k].total)); });
    c.homeVisits = hv;

    /* 7) 커뮤니티·채팅 */
    var posts = arr(readLS("mxm_community_posts_v1", []));
    var myPosts = posts.filter(function (p) { return p && (sameName(p.host, nm) || (me && p.hostUid === me)); });
    c.posts = myPosts.length;
    var boards = {};
    var pchars = 0, pdays = {};
    myPosts.forEach(function (p) {
      if (p.board) boards[p.board] = 1;
      pchars += String(p.title || "").length + String(p.body || "").length;
      if (p.createdAt) pdays[kday(Number(p.createdAt))] = 1;
    });
    c.postBoards = Object.keys(boards).length;
    c.postChars = pchars;
    c.postDays = Object.keys(pdays).length;
    c.meetupsHosted = arr(readLS("rider_meetups_v1", [])).filter(function (m) { return m && ((me && m.hostUid === me) || sameName(m.hostName, nm)); }).length;
    c.chatMsgsSent = num(st.ev.chatMsgs);
    c.chatDays = Object.keys(obj(st.ev.chatDays)).length;

    /* 8) 라디오·음악 */
    c.radioFavs = arr(readLS("rider_radio_favs_v1", [])).length;
    c.radioPlays = num(st.ev.radioPlays);
    c.radioChannels = Object.keys(obj(st.ev.radioChannels)).length;
    var q = obj(readLS("rider_quest_loop_v43110", {}));
    c.radioSec = Math.floor(num(q.radio && q.radio.totalSec) / 60);
    c.radioDays = Math.floor(num(q.radio && q.radio.doneDays));
    c.musicPlaylists = arr(readLS("rider_music_my_playlists_v1", [])).length;
    var mt = 0;
    Object.keys(obj(st.ev.musicByDate)).forEach(function (d) {
      var b = obj(st.ev.musicByDate[d]);
      Object.keys(b).forEach(function (g) { mt += Math.floor(num(b[g])); });
    });
    c.musicGenreTaps = mt;

    /* 9) 퀘스트·도감·맥시미 샵 */
    c.questsClaimed = num(st.ev.questsClaimed);
    c.comboBest = Math.floor(num(q.combo && q.combo.best));
    c.camBest = Math.floor(num(q.camPerfect && q.camPerfect.best));
    var stamps = readLS("mr_cafe_stamp_v1", {});
    var sSeen = {};
    arr(stamps && stamps.stamps).forEach(function (x) { if (x && x.spotId) sSeen[x.spotId] = 1; });
    c.stamps = Object.keys(sSeen).length;
    var wx = 0; Object.keys(obj(q.weatherDays)).forEach(function (k) { wx += Math.floor(num(q.weatherDays[k])); });
    c.weatherDays = wx;
    c.fuelSavedCount = Math.floor(num(q.fuel && q.fuel.count));
    var inv = obj(e.inventory);
    var figKeys = {}, ttKeys = {};
    figKeys["fig_01_m_pulse_white"] = 1; ttKeys["tt_rookie"] = 1;
    Object.keys(inv).forEach(function (id) {
      if (!inv[id]) return;
      if (/^fig_/i.test(id)) figKeys[id] = 1;
      if (/^tt_/i.test(id)) ttKeys[id] = 1;
    });
    c.ownedFigs = Object.keys(figKeys).length;
    c.ownedTitles = Object.keys(ttKeys).length;
    c.ownedItems = Object.keys(inv).filter(function (k) { return inv[k]; }).length;

    /* 10) 창립·시즌·기념일 (totalOwned 는 evaluate 에서 채움) */
    c.founder = st.firstAt && st.firstAt <= FOUNDER_CUTOFF ? 1 : 0;
    c.betaDays = st.firstAt ? Math.max(1, Math.floor((dayNum(kday()) - dayNum(kday(st.firstAt))) / DAY) + 1) : 0;
    c.seasonSpring = st.seasons.spring ? 1 : 0;
    c.seasonSummer = st.seasons.summer ? 1 : 0;
    c.seasonAutumn = st.seasons.autumn ? 1 : 0;
    c.seasonWinter = st.seasons.winter ? 1 : 0;
    c.seasonCount = Object.keys(st.seasons || {}).length;
    c.holidays = Object.keys(st.holidays || {}).length;
    return c;
  }

  /* ─────────────── 해금 평가 ─────────────── */
  var sessionNew = {};
  var evalTimer = 0;
  var LAST_COUNTERS = null;
  function evaluate(opts) {
    opts = opts || {};
    var now = Date.now(), day = kday(now);
    var c = computeCounters();
    var newly = [];
    for (var pass = 0; pass < 5; pass++) {
      c.totalOwned = Object.keys(st.unlocked).length;
      LAST_COUNTERS = c;
      var changed = false;
      for (var i = 0; i < CATALOG.length; i++) {
        var b = CATALOG[i];
        if (st.unlocked[b.id]) continue;
        if ((Number(c[b.counter]) || 0) >= b.need) {
          st.unlocked[b.id] = { at: now, day: day };
          newly.push(b); if (!opts.boot) sessionNew[b.id] = now;
          changed = true;
        }
      }
      if (!changed) break;
    }
    c.totalOwned = Object.keys(st.unlocked).length;
    LAST_COUNTERS = c;
    if (newly.length) {
      saveState(now);
      if (!opts.silent) {
        if (newly.length === 1) toast("🏅 새 배지 획득 — " + newly[0].name, "ok");
        else toast("🏅 새 배지 " + newly.length + "종 획득 — 뱃지 컬렉션에서 확인하세요", "ok");
      }
    }
    refreshUI();
    return newly;
  }
  function scheduleEvaluate() {
    if (evalTimer) return;
    evalTimer = setTimeout(function () {
      evalTimer = 0;
      try { scanAllEvents(); evaluate(); } catch (e) { }
    }, 90);
  }

  /* ─────────────── 에나멜/메탈 SVG 엠블럼 엔진 ───────────────
   *  형태 8종(SHAPE_PATHS) × 등급 재질 6단계(MAT_CFG) × 중앙 아이콘 44종(ICONS) + 획득일 각인 리본.
   *  미획득: 같은 형태의 어두운 실루엣(다크/라이트 자동 색) — hidden 은 '?' 만 표시. */
  var SHAPE_PATHS = {
    shield: "M32 4 L56 11 V29 C56 43 45 52 32 58 C19 52 8 43 8 29 V11 Z",
    hex: "M32 4 L56 18 V46 L32 60 L8 46 V18 Z",
    circle: "M32 5 A27 27 0 1 1 31.98 5 Z",
    star: "M32 4 L39.2 21.4 L58 23 L43.6 35.6 L47.8 54 L32 44 L16.2 54 L20.4 35.6 L6 23 L24.8 21.4 Z",
    diamond: "M32 4 L58 25 L32 60 L6 25 Z",
    crown: "M8 18 L21 29 L32 8 L43 29 L56 18 L51 54 H13 Z",
    banner: "M11 6 H53 V39 L32 58 L11 39 Z",
    hexstar: "M32 2 L39 18.9 L57.1 16.5 L46 31 L57.1 45.5 L39 43.1 L32 60 L25 43.1 L6.9 45.5 L18 31 L6.9 16.5 L25 18.9 Z"
  };
  var MAT_CFG = {
    bronze: { label: "브론즈", rim: "#F8D9B8", ink: "#FFF4E4" },
    silver: { label: "실버", rim: "#FFFFFF", ink: "#1A222C" },
    gold: { label: "골드", rim: "#FFF4C8", ink: "#3A2803" },
    emerald: { label: "에메랄드", rim: "#AEFFDC", ink: "#04301F" },
    diamond: { label: "다이아", rim: "#D9F6FF", ink: "#082A4A" },
    obsidian: { label: "옵시디언", rim: "#A992FF", ink: "#F3ECFF" }
  };
  var ICONS = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    flame: '<path d="M12 3c1.5 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.5.4 1.4 1.2 2 2 2.2C10.5 8 11 5.5 12 3Z"/>',
    door: '<path d="M5 21V4h10v17"/><path d="M15 8h4v13"/><circle cx="11" cy="12" r="1.2"/>',
    sunrise: '<path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 3v4M5.6 8.6l1.8 1.8M18.4 8.6l-1.8 1.8M2 22h20"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9.5C7.4 20 4 16.5 4 12V6l8-3Z"/><path d="M9 12l2 2 4-4"/>',
    alert: '<path d="M12 3 22 20H2L12 3Z"/><path d="M12 9v5M12 17.5v.2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.6 2.7L16 9.5"/>',
    pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
    thumb: '<path d="M7 11v9H3v-9h4Zm0 0 4-8a2 2 0 0 1 3 1.7V9h4.5a2 2 0 0 1 2 2.4l-1.4 6.6a2 2 0 0 1-2 1H7"/>',
    store: '<path d="M4 10 5.5 4h13L20 10"/><path d="M4 10a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0"/><path d="M5 12v8h14v-8"/><path d="M10 20v-4h4v4"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/>',
    camera: '<path d="M4 8h3l1.5-2h7L17 8h3v12H4V8Z"/><circle cx="12" cy="14" r="3.5"/>',
    star: '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8L12 3Z"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.4 2.4-2.6-.4-.4-2.6 2.4-2.4Z"/>',
    helmet: '<path d="M4 16a8 8 0 0 1 16 0v2H4v-2Z"/><path d="M3 18h18M8 12h8"/>',
    megaphone: '<path d="M4 10v4l12 5V5L4 10Z"/><path d="M16 9h3a3 3 0 0 1 0 6h-3M7 15v4"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.5A5 5 0 0 1 21 19"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8C10 3 6 4 7 7c.5 1.5 3 1 5 1Zm0 0c2-5 6-4 5-1-.5 1.5-3 1-5 1Z"/>',
    ticket: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z"/><path d="M14 6v12"/>',
    chat: '<path d="M21 12a8 8 0 0 1-8.5 8 9 9 0 0 1-3.7-.8L3 21l1.3-4.8A8 8 0 1 1 21 12Z"/>',
    pen: '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"/><path d="M13.5 8.5l3 3"/>',
    radio: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M7 8l10-5"/><circle cx="8" cy="14" r="2.5"/><path d="M14 12h4M14 16h4"/>',
    headphones: '<path d="M4 14a8 8 0 0 1 16 0"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 7a5 5 0 0 1 5 5"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9.5 17h5"/>',
    medal: '<circle cx="12" cy="14" r="5.5"/><path d="M8.5 9 6 3h4l2 5M15.5 9 18 3h-4l-2 5"/>',
    chest: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 12h18M10 12v3h4v-3"/><path d="M5 7l2-3h10l2 3"/>',
    box: '<path d="M3 8l9-4 9 4v8l-9 4-9-4V8Z"/><path d="M3 8l9 4 9-4M12 12v8"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2Z"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
    fuel: '<path d="M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16"/><path d="M3 21h13M9 8h2"/><path d="M14 9h3a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
    battery: '<rect x="3" y="8" width="16" height="9" rx="2"/><path d="M21 11v3"/><path d="M11 10l-2 3h3l-2 3"/>',
    wc: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8v4M8 16v.2M15 8l2 4h-4l2-4ZM15 13v3"/>',
    bike: '<circle cx="6" cy="16" r="3"/><circle cx="18" cy="16" r="3"/><path d="M6 16l4-7h4l2 7M10 9h5M14 16l-2-4"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 0 2 2h14v-4"/>',
    stamp: '<path d="M9 3h6v5a3 3 0 0 1-1 2h-4a3 3 0 0 1-1-2V3Z"/><path d="M5 14h14v5H5zM4 19h16"/>',
    snow: '<path d="M12 2v20M4 6l16 12M20 6 4 18M9 4l3 2 3-2M9 20l3-2 3 2"/>',
    leaf: '<path d="M5 19C5 10 11 5 20 4c-1 9-5 14-11 15"/><path d="M5 19c3-4 6-7 10-9"/>',
    flower: '<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5C12 6 10 4 12 3s3 3 0 6.5ZM14.5 12c3.5 0 5.5-2 7 0s-3 3-6.5 0ZM12 14.5c0 3.5 2 5.5 0 7s-3-3 0-6.5ZM9.5 12C6 12 4 14 3 12s3-3 6.5 0Z"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
    key: '<circle cx="7.5" cy="15.5" r="4"/><path d="M10.5 12.5 20 3M16 7l3 3M13 10l2 2"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    flag: '<path d="M5 21V3M5 4h13l-3 4 3 4H5"/>',
    crown: '<path d="M4 18 6 7l5 4 1-6 1 6 5-4 2 11H4Z"/><path d="M4 21h16"/>',
    rocket: '<path d="M12 3c3 2 5 5 5 9l-5 3-5-3c0-4 2-7 5-9Z"/><path d="M7 12l-3 2 2 3M17 12l3 2-2 3M10 19l2 2 2-2"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 .9-1 1.7M12 17v.2"/>',
    gem: '<path d="M7 4h10l4 6-9 11L3 10l4-6Z"/><path d="M3 10h18M9 4l3 6 3-6M12 10v11"/>'
  };

  function descOf(b) {
    var a = ACT[b.counter] || {};
    var c = CAT_MAP[b.cat] || {};
    if (b.hidden) return "비밀 배지 — 조건을 달성하면 정체가 드러나요.";
    return (c.full || c.label || "활동") + " · " + (a.name || "") + " " + fmtVal(b.counter, b.need) + (a.unit || "") +
      " 달성 기념 에나멜 엠블럼";
  }

  function ensureDefs() {
    if (document.getElementById("bc-defs")) return;
    var g = {
      bronze: ["#FFD7AE", "#C0712C", "#6B3A12"],
      silver: ["#FFFFFF", "#B9C4CF", "#6B7683"],
      gold: ["#FFF0B5", "#F0B429", "#9A6A0C"],
      emerald: ["#C9FFE6", "#1FB97A", "#0A5C40"],
      diamond: ["#EAFDFF", "#7FD8FF", "#1C6ED9"],
      obsidian: ["#5A5570", "#231D33", "#07060C"]
    };
    var defs = '<svg id="bc-defs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>';
    Object.keys(g).forEach(function (k) {
      var s = g[k];
      defs += '<linearGradient id="bcg-' + k + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + s[0] + '"/><stop offset=".5" stop-color="' + s[1] + '"/><stop offset="1" stop-color="' + s[2] + '"/></linearGradient>';
    });
    defs += '<linearGradient id="bcg-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>';
    defs += '<linearGradient id="bcg-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>';
    Object.keys(SHAPE_PATHS).forEach(function (k) {
      defs += '<clipPath id="bcclip-' + k + '"><path d="' + SHAPE_PATHS[k] + '"/></clipPath>';
    });
    defs += "</defs></svg>";
    try { var d = document.createElement("div"); d.innerHTML = defs; document.body.appendChild(d.firstChild); } catch (e) { }
  }

  function iconSVG(name, attrs) {
    var ic = ICONS[name] || ICONS.star;
    return '<g ' + (attrs || "") + '>' + ic + "</g>";
  }

  function emblemSVG(b, unlocked, opts) {
    opts = opts || {};
    if (!b) return "";
    var p = SHAPE_PATHS[b.shape] || SHAPE_PATHS.shield;
    var shape = b.shape && SHAPE_PATHS[b.shape] ? b.shape : "shield";
    var vb = opts.mini ? "0 0 64 64" : "0 0 64 74";
    if (!unlocked) {
      var lk = '<svg viewBox="' + vb + '" class="bc-em-lock" aria-hidden="true" focusable="false">' +
        '<path class="bc-lf bc-ls" d="' + p + '" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path class="bc-ls" d="' + p + '" transform="translate(32 31) scale(.82) translate(-32 -31)" fill="none" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<g transform="translate(20 19)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="bc-li">' + (ICONS[b.icon] || ICONS.lock) + "</g>";
      if (!opts.mini) {
        lk += b.hidden
          ? '<text x="32" y="70" text-anchor="middle" font-size="12" font-weight="800" class="bc-ld">?</text>'
          : '<text x="32" y="69" text-anchor="middle" font-size="7" font-weight="700" letter-spacing=".6" class="bc-ld" opacity=".8">LOCKED</text>';
      }
      lk += "</svg>";
      return lk;
    }
    var mc = MAT_CFG[b.mat] || MAT_CFG.bronze;
    var day = opts.day || "";
    var svg = '<svg viewBox="' + vb + '" aria-hidden="true" focusable="false">' +
      '<g clip-path="url(#bcclip-' + shape + ')">' +
      '<rect x="0" y="0" width="64" height="64" fill="url(#bcg-' + (MAT_CFG[b.mat] ? b.mat : "bronze") + ')"/>' +
      '<ellipse cx="25" cy="18" rx="24" ry="11" fill="#fff" opacity=".26"/>' +
      '<rect x="0" y="25" width="64" height="39" fill="url(#bcg-shade)"/>' +
      "</g>" +
      '<path d="' + p + '" fill="none" stroke="' + mc.rim + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="' + p + '" transform="translate(32 31) scale(.86) translate(-32 -31)" fill="none" stroke="rgba(0,0,0,.26)" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<g transform="translate(20 19)" fill="none" stroke="' + mc.ink + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[b.icon] || ICONS.star) + "</g>";
    if (!opts.mini) {
      var rd = ribbonDay(day);
      if (rd) {
        svg += '<rect x="9" y="59" width="46" height="13" rx="6.5" fill="#0b0d12" stroke="' + mc.rim + '" stroke-width="1.2"/>' +
          '<text x="32" y="68.6" text-anchor="middle" font-family="ui-sans-serif,system-ui,-apple-system,sans-serif" font-size="8" font-weight="800" letter-spacing=".4" fill="#FFE9A8">' + esc(rd) + "</text>";
      } else {
        svg += '<rect x="14" y="59" width="36" height="12" rx="6" fill="#0b0d12" stroke="' + mc.rim + '" stroke-width="1.2"/>' +
          '<text x="32" y="68" text-anchor="middle" font-family="ui-sans-serif,system-ui,-apple-system,sans-serif" font-size="7" font-weight="700" letter-spacing=".5" fill="#FFE9A8">ENAMEL</text>';
      }
    }
    svg += "</svg>";
    return svg;
  }

  /* ─────────────── UI — 트로피장 ─────────────── */
  var hallOpen = false, curCat = "all", detailId = null;

  function ownedCount() { return Object.keys(st.unlocked).length; }
  function catOwned(cat) {
    var n = 0;
    for (var i = 0; i < CATALOG.length; i++) { var b = CATALOG[i]; if ((cat === "all" || b.cat === cat) && st.unlocked[b.id]) n++; }
    return n;
  }

  function entryHTML(id, bookMode) {
    var own = ownedCount();
    return '<span class="bc-entry-ico" aria-hidden="true"><svg viewBox="0 0 64 74"><g clip-path="url(#bcclip-hexstar)"><rect width="64" height="64" fill="url(#bcg-gold)"/><ellipse cx="25" cy="18" rx="24" ry="11" fill="#fff" opacity=".26"/></g><path d="' + SHAPE_PATHS.hexstar + '" fill="none" stroke="#FFF4C8" stroke-width="2.6" stroke-linejoin="round"/><g transform="translate(20 19)" fill="none" stroke="#3A2803" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS.trophy + "</g></svg></span>" +
      '<span class="bc-entry-txt"><b>' + (bookMode ? "🏅 뱃지 컬렉션 — 앱 활동 에나멜 배지 250종" : "🏅 뱃지 컬렉션") + "</b><small>" +
      (bookMode ? "운행 실적은 칭호에서 · 출석·제보·후기·장터·라디오·샵 활동으로 모아요" : "출석·제보·후기·장터·라디오·샵 활동으로 모으는 에나멜 배지") + "</small></span>" +
      '<span class="bc-entry-cnt">' + own + " / " + CATALOG.length + '</span><span class="bc-entry-go" aria-hidden="true">›</span>';
  }

  function ensureHall() {
    var h = document.getElementById("bc-hall");
    if (h) return h;
    ensureDefs();
    h = document.createElement("div");
    h.id = "bc-hall"; h.className = "bc-hall";
    h.setAttribute("role", "dialog"); h.setAttribute("aria-modal", "true"); h.setAttribute("aria-label", "뱃지 컬렉션");
    h.setAttribute("hidden", "");
    document.body.appendChild(h);
    h.addEventListener("click", onHallClick, false);
    return h;
  }
  var _lastHallSig = "", _lastDetailSig = "";
  function hallSig() { return ownedCount() + "|" + Object.keys(st.unlocked).length + "|" + st.shelf.join(",") + "|" + curCat; }
  function openHall(cat) {
    ensureHall();
    curCat = cat && (cat === "all" || CAT_MAP[cat]) ? cat : (curCat || "all");
    hallOpen = true;
    renderHall();
    var h = document.getElementById("bc-hall");
    if (h) h.removeAttribute("hidden");
    try { var hd = h.querySelector(".bc-hall-in"); if (hd) hd.scrollTop = 0; } catch (e) { }
  }
  function closeHall() {
    hallOpen = false; closeDetail();
    var h = document.getElementById("bc-hall");
    if (h) h.setAttribute("hidden", "");
  }

  function renderHall() {
    var h = document.getElementById("bc-hall");
    if (!h) return;
    var own = ownedCount(), tot = CATALOG.length, pct = Math.round(own / Math.max(1, tot) * 100);
    var chips = '<button class="bc-chip' + (curCat === "all" ? " on" : "") + '" type="button" role="tab" aria-selected="' + (curCat === "all") + '" data-bc-cat="all">전체 <em>' + own + "/" + tot + "</em></button>";
    CATS.forEach(function (c) {
      var all = 0; for (var i = 0; i < CATALOG.length; i++) if (CATALOG[i].cat === c.key) all++;
      chips += '<button class="bc-chip' + (curCat === c.key ? " on" : "") + '" type="button" role="tab" aria-selected="' + (curCat === c.key) + '" data-bc-cat="' + c.key + '">' + esc(c.label) + " <em>" + catOwned(c.key) + "/" + all + "</em></button>";
    });

    var shelfHtml = "";
    for (var si = 0; si < 6; si++) {
      var sid = st.shelf[si];
      var sb = sid ? BADGE_MAP[sid] : null;
      if (sb && st.unlocked[sid]) {
        shelfHtml += '<button class="bc-slot" type="button" role="listitem" data-bc-slot-id="' + esc(sid) + '" aria-label="' + esc(sb.name) + ' — 진열대 배지 상세 보기">' +
          '<span class="bc-slot-em">' + emblemSVG(sb, true, { mini: true }) + "</span><span>" + esc(sb.name) + "</span></button>";
      } else {
        shelfHtml += '<span class="bc-slot empty" role="listitem" aria-hidden="true"><i>＋</i><span>빈 슬롯</span></span>';
      }
    }

    var list = CATALOG.filter(function (b) { return curCat === "all" || b.cat === curCat; });
    var tiles = list.map(tileHTML).join("");
    var catLabel = curCat === "all" ? "전체 배지" : (CAT_MAP[curCat].full || CAT_MAP[curCat].label);
    var prevInner = h.querySelector(".bc-hall-in");
    var prevScroll = prevInner ? prevInner.scrollTop : 0;

    h.innerHTML = '<div class="bc-hall-in">' +
      '<div class="bc-sticky">' +
        '<div class="bc-hall-head">' +
          '<button class="bc-iconbtn" id="bc-hall-close" type="button" aria-label="뱃지 컬렉션 닫기" data-bc-hall-close="1">←</button>' +
          '<div class="bc-hall-title"><span class="bc-kicker">MAXIMUM RIDER · BADGES</span><h1>🏅 뱃지 컬렉션</h1></div>' +
          '<span class="bc-hall-pct" id="bc-hall-pct">' + pct + "%</span>" +
        "</div>" +
        '<div class="bc-prog"><div class="bc-prog-line"><b id="bc-owned-n">' + own + "</b><span>/ " + tot + " 보유</span></div>" +
        '<div class="bc-prog-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i id="bc-owned-bar" style="width:' + pct + '%"></i></div></div>' +
        '<div class="bc-chips" id="bc-chips" role="tablist" aria-label="뱃지 카테고리">' + chips + "</div>" +
      "</div>" +
      '<div class="bc-body">' +
        '<div class="bc-shelfbox"><div class="bc-shelf-head"><b>내 진열대</b><small>최대 6슬롯 · 프로필에 표시돼요</small></div>' +
        '<div class="bc-shelf" id="bc-shelf" role="list" aria-label="내 진열대 6슬롯">' + shelfHtml + "</div></div>" +
        '<div class="bc-grid-head"><b>' + esc(catLabel) + "</b><small>" + list.length + "종 · 보유 " + list.filter(function (b) { return st.unlocked[b.id]; }).length + "종</small></div>" +
        '<div class="bc-grid" id="bc-grid" role="list" aria-label="뱃지 목록">' + (tiles || '<div class="bc-empty">배지가 없어요</div>') + "</div>" +
      "</div>" +
      "</div>";
    _lastHallSig = hallSig();
    if (prevScroll > 0) { try { var nInner = h.querySelector(".bc-hall-in"); if (nInner) nInner.scrollTop = prevScroll; } catch (e) { } }
  }

  function tileHTML(b) {
    var un = st.unlocked[b.id];
    var hiddenLocked = b.hidden && !un;
    var nm = hiddenLocked ? "???" : b.name;
    var sub = un ? dotDay(un.day) : (hiddenLocked ? "비밀 배지" : "미획득");
    var cls = "bc-tile" + (un ? " on" : " lock") + (sessionNew[b.id] ? " new" : "");
    var aria = hiddenLocked ? "비밀 배지 — 미획득" : (b.name + " — " + (un ? ("획득 · " + dotDay(un.day)) : "미획득") + " · " + ((ACT[b.counter] || {}).name || ""));
    return '<button class="' + cls + '" type="button" role="listitem" data-bc-id="' + esc(b.id) + '" aria-label="' + esc(aria) + '">' +
      '<span class="bc-em">' + emblemSVG(b, !!un, { day: un ? un.day : "" }) + "</span>" +
      '<span class="bc-tile-name">' + esc(nm) + "</span>" +
      '<span class="bc-tile-sub">' + esc(sub) + "</span></button>";
  }

  function onHallClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-bc-cat],[data-bc-id],[data-bc-slot-id],[data-bc-hall-close]") : null;
    if (!t) return;
    if (t.getAttribute("data-bc-hall-close")) { closeHall(); return; }
    if (t.getAttribute("data-bc-cat")) {
      curCat = t.getAttribute("data-bc-cat") || "all";
      renderHall();
      try { var hd = $(".bc-hall-in"); var stc = $(".bc-sticky"); if (hd && stc) hd.scrollTop = 0; } catch (e) { }
      return;
    }
    if (t.getAttribute("data-bc-id")) { openDetail(t.getAttribute("data-bc-id")); return; }
    if (t.getAttribute("data-bc-slot-id")) { openDetail(t.getAttribute("data-bc-slot-id")); return; }
  }

  /* ─────────────── 상세 팝업 ─────────────── */
  function openDetail(id) {
    var b = BADGE_MAP[id];
    if (!b) return;
    ensureDefs();
    detailId = id;
    var host = document.getElementById("bc-detail");
    if (!host) {
      host = document.createElement("div");
      host.id = "bc-detail"; host.className = "bc-detail";
      host.setAttribute("role", "dialog"); host.setAttribute("aria-modal", "true"); host.setAttribute("aria-label", "배지 상세");
      document.body.appendChild(host);
      host.addEventListener("click", onDetailClick, false);
    }
    renderDetail();
    host.removeAttribute("hidden");
  }
  function closeDetail() {
    detailId = null;
    var host = document.getElementById("bc-detail");
    if (host) host.setAttribute("hidden", "");
  }
  function renderDetail() {
    var host = document.getElementById("bc-detail");
    if (!host || !detailId) return;
    var b = BADGE_MAP[detailId]; if (!b) return;
    var c = LAST_COUNTERS || computeCounters();
    var a = ACT[b.counter] || { name: "", unit: "", go: "home" };
    var un = st.unlocked[b.id];
    var cur = Number(c[b.counter]) || 0;
    var pct = Math.min(100, Math.round(cur / Math.max(1, b.need) * 100));
    var cat = CAT_MAP[b.cat] || {};
    var mc = MAT_CFG[b.mat] || MAT_CFG.bronze;
    var hiddenLocked = b.hidden && !un;
    var pinned = st.shelf.indexOf(b.id) >= 0;

    var tags = '<span class="bc-tag">' + esc(cat.label || "") + "</span>" +
      '<span class="bc-tag bc-tag-mat" data-bc-mat="' + esc(b.mat) + '">' + esc(mc.label) + "</span>" +
      '<span class="bc-tag">에나멜 엠블럼</span>' +
      (b.hidden ? '<span class="bc-tag bc-tag-hidden">히든 ' + (un ? "공개" : "비밀") + "</span>" : "");

    var body = "";
    if (hiddenLocked) {
      body = '<h2 id="bc-detail-name">???</h2>' +
        '<p class="bc-detail-desc">아직 비밀 배지예요 — 앱 활동을 계속하면 조건이 드러나요.</p>' +
        '<div class="bc-act"><div class="bc-act-k">카운팅 활동</div><div class="bc-act-name" id="bc-detail-act">??? (비밀 조건)</div>' +
        '<div class="bc-act-num"><b id="bc-detail-cur">?</b> / <span id="bc-detail-need">?</span></div>' +
        '<div class="bc-act-bar"><i id="bc-detail-fill" style="width:0%"></i></div>' +
        '<div class="bc-act-rem" id="bc-detail-rem">달성하면 정체와 조건이 공개돼요</div></div>';
    } else {
      body = '<h2 id="bc-detail-name">' + esc(b.name) + "</h2>" +
        '<p class="bc-detail-desc">' + esc(b.desc) + "</p>" +
        '<div class="bc-act"><div class="bc-act-k">카운팅 활동</div>' +
        '<div class="bc-act-name" id="bc-detail-act">' + esc(a.name) + "</div>" +
        '<div class="bc-act-num"><b id="bc-detail-cur">' + esc(fmtVal(b.counter, Math.min(cur, b.need))) + '</b> / <span id="bc-detail-need">' + esc(fmtVal(b.counter, b.need)) + "</span><span>" + esc(a.unit || "") + "</span></div>" +
        '<div class="bc-act-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i id="bc-detail-fill" style="width:' + pct + '%"></i></div>' +
        '<div class="bc-act-rem" id="bc-detail-rem">' + (un ? "달성 완료" : (esc(fmtVal(b.counter, Math.max(0, b.need - cur)) + (a.unit || "") + " 남음")) + "</div>") + "</div>";
    }

    var ok = un ? '<div class="bc-detail-ok" id="bc-detail-ok">✓ 달성 완료 · ' + esc(dotDay(un.day)) + " 획득</div>" : "";
    var goBtn = hiddenLocked ? '<button class="bc-btn bc-btn-primary" id="bc-detail-go" type="button" disabled>하러 가기 ›</button>'
      : '<button class="bc-btn bc-btn-primary" id="bc-detail-go" type="button" data-bc-go="' + esc(a.go || "home") + '">하러 가기 ›</button>';
    var pinBtn = '<button class="bc-btn' + (pinned ? " bc-btn-on" : "") + '" id="bc-detail-pin" type="button" data-bc-pin="' + esc(b.id) + '"' + ((!un || hiddenLocked) ? " disabled" : "") + ">" +
      (pinned ? "진열대에서 해제" : "진열대에 전시") + "</button>";

    _lastDetailSig = detailSig();
    host.innerHTML = '<div class="bc-detail-card" data-bc-detail-id="' + esc(b.id) + '">' +
      '<button class="bc-detail-x" id="bc-detail-x" type="button" aria-label="닫기" data-bc-detail-close="1">✕</button>' +
      '<div class="bc-detail-em">' + emblemSVG(b, !!un, { day: un ? un.day : "" }) + "</div>" +
      '<div class="bc-detail-tags">' + tags + "</div>" + body + ok +
      '<div class="bc-detail-btns">' + goBtn + pinBtn + "</div></div>";
  }

  function detailSig() {
    if (!detailId) return "";
    var b = BADGE_MAP[detailId]; if (!b) return "";
    var c = LAST_COUNTERS || computeCounters();
    return [detailId, Number(c[b.counter]) || 0, st.unlocked[detailId] ? 1 : 0, st.shelf.indexOf(detailId) >= 0 ? 1 : 0, st.shelf.length].join("|");
  }
  function onDetailClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-bc-detail-close],[data-bc-go],[data-bc-pin]") : null;
    if (!t) { if (ev.target && ev.target.id === "bc-detail") closeDetail(); return; }
    if (t.getAttribute("data-bc-detail-close")) { closeDetail(); return; }
    if (t.getAttribute("data-bc-pin")) { togglePin(t.getAttribute("data-bc-pin")); return; }
    if (t.getAttribute("data-bc-go")) { goActivity(t.getAttribute("data-bc-go")); return; }
  }

  function togglePin(id) {
    var b = BADGE_MAP[id]; if (!b) return false;
    if (!st.unlocked[id]) { toast("획득한 배지만 진열대에 전시할 수 있어요", "err"); return false; }
    var i = st.shelf.indexOf(id);
    if (i >= 0) { st.shelf.splice(i, 1); saveState(); toast("진열대에서 내렸어요", "ok"); }
    else {
      if (st.shelf.length >= 6) { toast("진열대는 최대 6슬롯까지예요 — 하나를 내리고 전시해 주세요", "err"); return false; }
      st.shelf.push(id); saveState();
      toast("진열대에 전시했어요 — 프로필 진열대에 표시돼요", "ok");
    }
    if (detailId === id) renderDetail();
    if (hallOpen) renderHall();
    decorateAll();
    return true;
  }

  /* ─────────────── [하러 가기 ›] — 실제 앱 화면·시트로 이동 ─────────────── */
  function act(fn) { try { return (window.__rider && window.__rider.actions && typeof window.__rider.actions[fn] === "function") ? window.__rider.actions[fn] : null; } catch (e) { return null; } }
  function callAct(fn, arg) { var f = act(fn); if (f) { try { return f(arg); } catch (e) { } } return null; }
  function switchScreen(name) {
    try { var f = act("switchScreen"); if (f) { f(name); return true; } } catch (e) { }
    try { var b = document.querySelector('#tabbar [data-screen="' + name + '"]'); if (b) { b.click(); return true; } } catch (e) { }
    return false;
  }
  function clickSel(sel) { try { var el = $(sel); if (el) { el.click(); return true; } } catch (e) { } return false; }

  function goActivity(go) {
    closeHall();
    switch (go) {
      case "attendance": safeCall(function () { window.ECON.openShop({ main: "deco" }); }); break;
      case "home": switchScreen("map"); break;
      case "hazard": if (!callAct("openHazardSheet")) switchScreen("map"); break;
      case "map": switchScreen("map"); break;
      case "food": switchScreen("neighborhood"); clickSel('#screen-neighborhood [data-hl-tab="food"]'); break;
      case "drive": switchScreen("drive"); break;
      case "fuel":
        switchScreen("map");
        safeCall(function () { if (window.__rider.actions.layerOn && !window.__rider.actions.layerOn("fuel") && window.__rider.actions.toggleLayer) window.__rider.actions.toggleLayer("fuel"); });
        break;
      case "bss": if (!callAct("openBssSheet")) switchScreen("map"); break;
      case "restroom": if (!callAct("openQuickRestroomForm")) switchScreen("restroom"); break;
      case "center": switchScreen("neighborhood"); clickSel('#screen-neighborhood [data-hl-tab="center"]'); break;
      case "market": switchScreen("neighborhood"); clickSel('#screen-neighborhood [data-hl-tab="used"]'); break;
      case "friends": switchScreen("chat"); callAct("openChatListView"); clickSel('#cc-view-seg [data-cc-view="friends"]'); break;
      case "invite": if (!callAct("openInviteSheet")) switchScreen("chat"); break;
      case "community": switchScreen("chat"); callAct("openChatListView"); clickSel('#cc-view-seg [data-cc-view="board"]'); break;
      case "chat": switchScreen("chat"); callAct("openChatListView"); clickSel('#cc-view-seg [data-cc-view="chat"]'); break;
      case "radio": if (!callAct("openRadioSheet")) { try { window.__rider.radio.open(); } catch (e) { } } break;
      case "music": if (!callAct("openMusicSheet")) switchScreen("map"); break;
      case "quest": if (!(window.__QL110 && typeof window.__QL110.openBoard === "function" && (window.__QL110.openBoard(), true))) switchScreen("map"); break;
      case "stamps": try { if (window.__riderTour && window.__riderTour.openStampSheet) window.__riderTour.openStampSheet(); else switchScreen("map"); } catch (e) { switchScreen("map"); } break;
      case "shop": safeCall(function () { window.ECON.openShop(); }); break;
      case "titlebook": safeCall(function () { window.ECON.openTitleBook("title"); }); break;
      default: switchScreen("map"); break;
    }
  }

  /* ─────────────── 진입 버튼 데코레이터 (프로필 · 칭호 북 · 진열대 호환) ─────────────── */
  function decorateProfile() {
    var host = document.getElementById("econ-profile-host");
    if (!host || !host.querySelector(".cy-card")) return;
    var btn = host.querySelector("#bc-entry-profile");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button"; btn.id = "bc-entry-profile"; btn.className = "bc-entry";
      btn.setAttribute("data-bc-open", "hall");
      btn.setAttribute("aria-label", "뱃지 컬렉션 열기 — 앱 활동 에나멜 배지 250종");
      btn.innerHTML = entryHTML("bc-entry-profile", false);
      var shelf = host.querySelector("#ps-shelf");
      if (shelf && shelf.nextSibling) host.insertBefore(btn, shelf.nextSibling);
      else if (shelf) host.appendChild(btn);
      else host.insertBefore(btn, host.firstChild);
    } else {
      var cnt = btn.querySelector(".bc-entry-cnt");
      if (cnt) cnt.textContent = ownedCount() + " / " + CATALOG.length;
    }
  }
  function decorateTitlebook() {
    var host = document.querySelector(".sheet-titlebook #tb-host");
    if (!host) return;
    if (host.querySelector("#bc-entry-book")) return;
    var btn = document.createElement("button");
    btn.type = "button"; btn.id = "bc-entry-book"; btn.className = "bc-entry bc-entry-book";
    btn.setAttribute("data-bc-open", "hall");
    btn.setAttribute("aria-label", "뱃지 컬렉션 열기 — 앱 활동 에나멜 배지 250종");
    btn.innerHTML = entryHTML("bc-entry-book", true);
    host.insertBefore(btn, host.firstChild);
  }
  function makePinnedSlot(b, origHtml) {
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "ps-slot ps-slot-badge bc-pinned";
    btn.setAttribute("role", "listitem");
    btn.setAttribute("data-bc-pin-id", b.id);
    btn.setAttribute("data-ps-kind", "badge"); btn.setAttribute("data-ps-id", b.id); btn.setAttribute("data-ps-name", b.name);
    btn.setAttribute("aria-label", b.name + " — 뱃지 상세 보기");
    btn._bcOrigHTML = origHtml || "";
    btn.innerHTML = '<i class="bc-pin-em" aria-hidden="true">' + emblemSVG(b, true, { mini: true }) + "</i><span>" + esc(b.name) + "</span>";
    return btn;
  }
  function decorateShelf() {
    var shelf = document.getElementById("ps-shelf");
    if (!shelf) return;
    var slotsEl = shelf.querySelector(".ps-slots");
    if (!slotsEl) return;
    var kids = Array.prototype.slice.call(slotsEl.children);
    for (var i = 1; i < kids.length && i <= 5; i++) {
      var el = kids[i];
      if (!el || !el.getAttribute) continue;
      var want = (i - 1 < st.shelf.length) ? st.shelf[i - 1] : null;
      var cur = el.getAttribute("data-bc-pin-id");
      if (want) {
        var b = BADGE_MAP[want]; if (!b || !st.unlocked[want]) continue;
        if (cur === want) continue;
        var orig = el._bcOrigHTML || (cur ? "" : el.outerHTML);
        try { slotsEl.replaceChild(makePinnedSlot(b, orig), el); } catch (e) { }
      } else if (cur) {
        if (el._bcOrigHTML) {
          try { var tmp = document.createElement("div"); tmp.innerHTML = el._bcOrigHTML; if (tmp.firstElementChild) slotsEl.replaceChild(tmp.firstElementChild, el); } catch (e2) { }
        }
      }
    }
  }
  function decorateAll() {
    try { decorateProfile(); } catch (e) { }
    try { decorateTitlebook(); } catch (e) { }
    try { decorateShelf(); } catch (e) { }
  }

  function refreshUI() {
    var own = ownedCount();
    try { $$(".bc-entry .bc-entry-cnt").forEach(function (el) { el.textContent = own + " / " + CATALOG.length; }); } catch (e) { }
    if (hallOpen && hallSig() !== _lastHallSig) { try { renderHall(); } catch (e) { } }
    if (detailId && detailSig() !== _lastDetailSig) { try { renderDetail(); } catch (e) { } }
  }

  /* ─────────────── localStorage 쓰기 훅 (실제 앱 액션 → 누적 이벤트) ─────────────── */
  var _origSetItem = null;
  function onLSWrite(key, val) {
    try {
      if (key === LS) return;
      var base = key.indexOf("::") >= 0 ? key.slice(0, key.indexOf("::")) : key;
      if (base === "rider_radio_last_v1") {
        var ch = String(val || "").replace(/^"|"$/g, "").trim();
        var now = Date.now();
        if (ch && ch !== "null" && ch !== "undefined") {
          var prev = st.ev.radioLastCh, pat = Number(st.ev.radioLastAt) || 0;
          if (ch !== prev || now - pat > 20000) {
            st.ev.radioPlays = num(st.ev.radioPlays) + 1;
            st.ev.radioChannels[ch] = 1;
            st.ev.radioLastCh = ch; st.ev.radioLastAt = now;
            saveStateSoon();
          }
        }
        scheduleEvaluate(); return;
      }
      if (base === "rider_quest_loop_v43110") { try { scanQuestClaims(JSON.parse(val)); } catch (e) { } scheduleEvaluate(); return; }
      if (base === "rider_hazards_v1") { try { scanHazards(JSON.parse(val)); } catch (e) { } scheduleEvaluate(); return; }
      if (base === "rider_music_genre_taps_v1") { try { scanMusicTaps(JSON.parse(val)); } catch (e) { } scheduleEvaluate(); return; }
      if (/^rider_(econ_v1|hl_|friends_v1|invite|cheers|minihome|meetups|radio_favs|music_my|trade_chats|tip_votes|bike_|center_reviews|receipts|restrooms|places_v1)|^mr_(personal_pins|cafe_stamp)|^mxm_community_posts/.test(base)) {
        scheduleEvaluate();
      }
    } catch (e) { }
  }
  function installLSHook() {
    try {
      if (window.__bcLSHookV43113) return;
      window.__bcLSHookV43113 = 1;
      _origSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        try { if (this === window.localStorage) onLSWrite(String(k), String(v)); } catch (e) { }
        return _origSetItem.apply(this, arguments);
      };
    } catch (e) { }
  }

  /* 채팅 전송 버튼/Enter — 실제 전송 시에만 +1 (입력창이 비워졌는지 확인) */
  function hookChatSend() {
    function bump() {
      var inp = document.getElementById("chat-input");
      setTimeout(function () {
        try {
          if (inp && String(inp.value || "").trim() !== "") return; /* 전송 안 됨 */
          st.ev.chatMsgs = num(st.ev.chatMsgs) + 1;
          st.ev.chatDays[kday()] = 1;
          saveStateSoon(); scheduleEvaluate();
        } catch (e) { }
      }, 90);
    }
    document.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest("#btn-chat-send") : null;
      if (t) bump();
    }, true);
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" || ev.shiftKey) return;
      var t = ev.target;
      if (t && t.id === "chat-input") bump();
    }, true);
  }

  /* 전역 캡처 클릭 — 진입 버튼 · 프로필 진열대 핀 슬롯 */
  function hookDocClick() {
    document.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest("[data-bc-open],[data-bc-pin-id],[data-bc-pin-remove]") : null;
      if (!t) return;
      if (t.getAttribute("data-bc-open")) {
        ev.preventDefault(); ev.stopPropagation();
        openHall(t.getAttribute("data-bc-open") === "hall" ? "all" : "all");
        return;
      }
      if (t.getAttribute("data-bc-pin-id")) {
        ev.preventDefault(); ev.stopPropagation();
        openDetail(t.getAttribute("data-bc-pin-id"));
        return;
      }
    }, true);
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape") return;
      if (detailId) { closeDetail(); return; }
      if (hallOpen) closeHall();
    }, true);
    document.addEventListener("click", function () { if (booted) scheduleEvaluate(); }, true);
  }

  /* DOM 관찰 — 프로필 시트 · 칭호 북 · 진열대 재렌더 시 데코레이터 재적용 */
  var moTimer = 0;
  function startObserver() {
    try {
      var mo = new MutationObserver(function () {
        if (moTimer) return;
        moTimer = setTimeout(function () { moTimer = 0; decorateAll(); }, 70);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) { }
  }

  /* ─────────────── 부팅 ─────────────── */
  var booted = false;
  function boot() {
    if (booted) return true;
    if (!isBooted()) return false;
    booted = true;
    try {
      recordVisit(Date.now());
      scanAllEvents();
      evaluate({ silent: false, boot: true });
      decorateAll();
      startObserver();
      setInterval(function () { try { recordVisit(Date.now()); scanAllEvents(); evaluate(); } catch (e) { } }, 2000);
      setInterval(function () { try { recordVisit(Date.now()); scanAllEvents(); } catch (e) { } }, 60000);
    } catch (e) { }
    return true;
  }

  installLSHook();
  hookDocClick();
  hookChatSend();
  (function waitBoot() {
    if (boot()) return;
    var n = 0;
    var t = setInterval(function () { n++; if (boot() || n > 480) clearInterval(t); }, 250);
  })();

  /* ─────────────── 공개 API ─────────────── */
  window.__badgeCollectionV43113 = {
    __v: VERSION,
    key: LS,
    categories: CATS,
    activities: ACT,
    catalog: function () { return CATALOG; },
    counters: function () { LAST_COUNTERS = computeCounters(); LAST_COUNTERS.totalOwned = ownedCount(); return LAST_COUNTERS; },
    badges: function () {
      var c = LAST_COUNTERS || computeCounters();
      return CATALOG.map(function (b) {
        var un = st.unlocked[b.id];
        var cur = Number(c[b.counter]) || 0;
        return {
          id: b.id, name: b.name, cat: b.cat, counter: b.counter, need: b.need, icon: b.icon, mat: b.mat, shape: b.shape,
          hidden: !!b.hidden, unlocked: !!un, at: un ? un.at : 0, day: un ? un.day : "", cur: cur,
          pct: Math.min(100, Math.round(cur / Math.max(1, b.need) * 100))
        };
      });
    },
    state: function () { return st; },
    owned: ownedCount,
    shelf: function () { return st.shelf.slice(); },
    openHall: openHall,
    closeHall: closeHall,
    openDetail: openDetail,
    closeDetail: closeDetail,
    pin: togglePin,
    refresh: function () { scanAllEvents(); return evaluate({ silent: true }); },
    emblemSVG: function (id, unlocked, opts) { var b = typeof id === "string" ? BADGE_MAP[id] : id; return emblemSVG(b, unlocked !== false, opts || {}); },
    go: goActivity,
    __test: {
      resetStore: function () { st = blankState(); saveState(); LAST_COUNTERS = null; sessionNew = {}; if (hallOpen) renderHall(); if (detailId) renderDetail(); },
      setStore: function (o) { st = loadStateFrom(o); saveState(); LAST_COUNTERS = null; },
      evaluate: evaluate,
      counters: computeCounters,
      decorateAll: decorateAll
    }
  };
  function loadStateFrom(o) { try { localStorage.setItem(LS, JSON.stringify(o || {})); } catch (e) { } return loadState(); }
})();
