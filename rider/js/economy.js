import{$,$$,esc,uid,fmtInt,fmtAgo,maskPublicId,toast,openSheet,closeSheet,colorFor,initialOf}from"./util.js";import{tbCatOf,tbRarLabel,tbTitleBookHTML}from"./titlebook.js";import{PARTS_159}from"./parts_159_catalog.js";import{TOURING_197}from"./parts_197_touring_catalog.js";
try{window.__RIDER_TOURING_197__=TOURING_197;}catch(e){}export const ECON_LS="rider_econ_v1";const lsScopeGet=(k)=>{try{if(window.DualMode77&&window.DualMode77.lsGet)return window.DualMode77.lsGet(k);}catch(e){}try{return localStorage.getItem(k);}catch(e){return null;}};const lsScopeSet=(k,v)=>{try{if(window.DualMode77&&window.DualMode77.lsSet)return window.DualMode77.lsSet(k,v);}catch(e){}try{localStorage.setItem(k,v);}catch(e){}};try{window.__RIDER_PARTS_159__=PARTS_159;}catch(e){}export const ECON_CURRENCY_NOTE="RPM = 운행·활동·출석으로 모으는 무료 포인트 · MAX = 프리미엄 재화 (정식 출시 시 인앱결제 오픈 예정, 1 MAX = 1 RPM = 1원 (1:1))";export const ECON_RARITY={common:{key:"common",label:"일반",min:150,max:250,cls:"rar-common"},advanced:{key:"advanced",label:"고급",min:400,max:550,cls:"rar-advanced"},rare:{key:"rare",label:"레어",min:600,max:900,cls:"rar-rare"},epic:{key:"epic",label:"에픽",min:1200,max:1700,cls:"rar-epic"},unique:{key:"unique",label:"유니크",min:1800,max:2500,cls:"rar-unique"},legend:{key:"legend",label:"레전드",min:5000,max:8000,cls:"rar-legend"},mythic:{key:"mythic",label:"신화",min:15000,max:20000,cls:"rar-mythic"},master:{key:"master",label:"마스터",min:30000,max:35000,cls:"rar-master"},grand:{key:"grand",label:"그랜드",min:50000,max:60000,cls:"rar-grand"},imperial:{key:"imperial",label:"임페리얼",min:85000,max:100000,cls:"rar-imperial"},eternal:{key:"eternal",label:"이터널",min:150000,max:180000,cls:"rar-eternal"},maximum_black:{key:"maximum_black",label:"맥시멈 블랙",min:300000,max:500000,cls:"rar-maximum-black"},}; export const ECON_RARITY_ORDER=["common","rare","unique","legend","mythic","master","grand","imperial","eternal","maximum_black"]; export const FIG_RARITY_ORDER=["common","advanced","rare","epic","unique","legend","mythic","master","grand","imperial","eternal","maximum_black"];



export const ECON_TIER_ORDER=["common","rare","unique","legend","mythic","master","grand","imperial","eternal","maximum_black"];
 
export const ECON_TIER_THEME={
  common:{order:1,label:"일반",color:"#9AA3AF",color2:"#C9CDD4",glow:"rgba(154,163,175,.42)",cls:"tier-common",visual:"브러시드 다크 그레이 · 심플 미니멀"},
   
  advanced:{order:1.5,label:"고급",color:"#45C6A3",color2:"#B4F0DC",glow:"rgba(69,198,163,.50)",cls:"tier-advanced",visual:"포레스트 틸 그린 × 브러시드 실버 림"},
  rare:{order:2,label:"레어",color:"#3D9BFF",color2:"#A8D4FF",glow:"rgba(61,155,255,.50)",cls:"tier-rare",visual:"딥 코발트 블루 + 실버 엣지 림"},
  epic:{order:2.5,label:"에픽",color:"#9D7BFF",color2:"#D6C8FF",glow:"rgba(157,123,255,.52)",cls:"tier-epic",visual:"바이올렛 크리스털 × 홀로그램 림"},
  unique:{order:3,label:"유니크",color:"#E35BFF",color2:"#F4BDFF",glow:"rgba(227,91,255,.55)",cls:"tier-unique",visual:"포지드 카본 + 네온 바이올렛 광선"},
  legend:{order:4,label:"레전드",color:"#FFC53D",color2:"#FFE7A6",glow:"rgba(255,197,61,.55)",cls:"tier-legend",visual:"브러시드 24K 골드 크롬 + 따뜻한 황금 글로우"},
  mythic:{order:5,label:"신화",color:"#FF8A3D",color2:"#FFD0A8",glow:"rgba(255,138,61,.60)",cls:"tier-mythic",visual:"옵시디언 블랙 × 홀로 골드 기하학 + 골드 입자",alias:"#FF5C7A"},
  master:{order:6,label:"마스터",color:"#28D0E0",color2:"#A8F0F7",glow:"rgba(40,208,224,.60)",cls:"tier-master",visual:"딥 사파이어 크리스탈 × 플래티넘 실버"},
  grand:{order:7,label:"그랜드",color:"#35C26B",color2:"#A6EDC0",glow:"rgba(53,194,107,.58)",cls:"tier-grand",visual:"에메랄드 컷 젬 × 샴페인 골드"},
  imperial:{order:8,label:"임페리얼",color:"#EF5D75",color2:"#FFB3BC",glow:"rgba(239,93,117,.58)",cls:"tier-imperial",visual:"로열 크림슨 루비 × 왕관 골드 몰딩"},
  eternal:{order:9,label:"이터널",color:"#C7E9FF",color2:"#F2FBFF",glow:"rgba(199,233,255,.68)",cls:"tier-eternal",visual:"펄 화이트 × 홀로그램 프리즘 오로라 크리스탈"},
  maximum_black:{order:10,label:"맥시멈 블랙",color:"#F5E6A8",color2:"#FFF6D6",glow:"rgba(245,230,168,.72)",cls:"tier-maximum-black",visual:"무광 옵시디언 모놀리스 × 리퀴드 24K 골드 균열 + 황금 번개 오라"},
};
const ECON_TIER_ALIAS={maximum:"maximum_black",maximumblack:"maximum_black","maximum-black":"maximum_black","maximum_black":"maximum_black",black:"maximum_black",maxim:"maximum_black"};
export function tierKeyOf(r){let k=String(r==null?"":r).trim().toLowerCase();if(ECON_TIER_ALIAS[k])k=ECON_TIER_ALIAS[k];return ECON_TIER_THEME[k]?k:"common";}
export function tierThemeOf(r){return ECON_TIER_THEME[tierKeyOf(r)];}
export function tierClassOf(r){return tierThemeOf(r).cls;}
export const ECON_TYPE_LABEL={all:"\uc804\uccb4",border:"\ud14c\ub450\ub9ac",bubble:"\ub9d0\ud48d\uc120",title:"\uce6d\ud638",badge:"\ubc30\uc9c0",skin:"\ubc30\uacbd \uc2a4\ud0a8",effect:"\ub2c9\ub124\uc784 \uc774\ud399\ud2b8",utility:"\uc2e4\uc18d \uae30\ub2a5",set:"세트",figurine:"피규어",bike:"바이크",box:"배달통",jacket:"재킷",helmet:"헬멧",base:"캐릭터",gloves:"장갑",pants:"바지",shoes:"신발",mount:"거치대",cupholder:"물병거치대"};Object.assign(ECON_TYPE_LABEL,{evpart:"전기 파츠",eyewear:"고글",bluetooth:"블루투스"});const CY_MOODS=[{key:"best",label:"최고"},{key:"good",label:"좋아요"},{key:"calm",label:"평온"},{key:"focus",label:"집중"},{key:"excited",label:"신남"},{key:"chill",label:"여유"},{key:"tired",label:"피곤"},{key:"hungry",label:"배고파"}];export const ECON_REWARDS={checkinRpm:30,checkinStreak7Rpm:200,checkinMax:50,safeKmPer10:10,totalKmPerKm:2,totalKmDailyCap:150,storeCreate:50,firstStoreBonus:50,review:20,vote:5,hazardReport:15,goodsCreate:20,firstGoodsBonus:30,referralRpm:600,};

 export const ECON_GEAR_BANDS=[{tier:1,key:"common",label:"일반",rpmMin:120,rpmMax:299},{tier:2,key:"advanced",label:"고급",rpmMin:300,rpmMax:599},{tier:3,key:"rare",label:"레어",rpmMin:600,rpmMax:1199},{tier:4,key:"epic",label:"에픽",rpmMin:1200,rpmMax:2499},{tier:5,key:"unique",label:"유니크",rpmMin:2500,rpmMax:4999},{tier:6,key:"legend",label:"레전드",rpmMin:5000,rpmMax:9999},{tier:7,key:"mythic",label:"신화",rpmMin:10000,rpmMax:19999},{tier:8,key:"master",label:"마스터",rpmMin:20000,rpmMax:39999},{tier:9,key:"grand",label:"그랜드",rpmMin:40000,rpmMax:79999},{tier:10,key:"imperial",label:"임페리얼",rpmMin:80000,rpmMax:149999},{tier:11,key:"eternal",label:"이터널",rpmMin:150000,rpmMax:299999},{tier:12,key:"maximum_black",label:"맥시멈 블랙",rpmMin:300000,rpmMax:499999}];
export function gearBandOf(rpm){const p=Math.max(0,Math.round(Number(rpm)||0));return ECON_GEAR_BANDS.find((b)=>p>=b.rpmMin&&p<=b.rpmMax)||null;}


export const ECON_MODULAR_FLAGS={season1:true,wave1a:true,wave1b:true,wave2:true,wave2a:true,wave2b:true,wave3a:true,wave3b:true,wave4:true,wave5a:true,wave5b:true,repriceNotice:true,flagship6:true};Object.assign(ECON_MODULAR_FLAGS,{maximeTitles108:true,evWave1:false,gear60:false});
 
const MK_ITEMS_SEASON1=[{id:"mk_bike_s1_obsidian_gold",type:"bike",name:"옵시디언 골드 클라우드 맥시",rarity:"legend",price:6300,season:{code:"season1_2027_newyear",label:"2027 시즌 1 · 새해·설날 한정",endsAt:"2027-02-28T14:59:59Z"},gearTier:6},{id:"mk_box_s1_lacquer_gold",type:"box",name:"흑칠 골드 매듭 탑박스",rarity:"epic",price:1300,season:{code:"season1_2027_newyear",label:"2027 시즌 1 · 새해·설날 한정",endsAt:"2027-02-28T14:59:59Z"},gearTier:4},{id:"mk_jacket_s1_hanbok_bomber",type:"jacket",name:"한복 봄버 라이딩 재킷",rarity:"epic",price:1400,season:{code:"season1_2027_newyear",label:"2027 시즌 1 · 새해·설날 한정",endsAt:"2027-02-28T14:59:59Z"},gearTier:4},{id:"mk_helmet_s1_cloud_tassel",type:"helmet",name:"구름 태슬 풀페이스",rarity:"epic",price:1600,season:{code:"season1_2027_newyear",label:"2027 시즌 1 · 새해·설날 한정",endsAt:"2027-02-28T14:59:59Z"},gearTier:4}];
 
const MK_ITEMS_WAVE1A=[{id:"mk_bike_metro_pearl",type:"bike",name:"펄 실버 메트로 125 스쿠터",rarity:"unique",price:4525,gearTier:5},{id:"mk_bike_cub_cream",type:"bike",name:"크림 클래식 언더본",rarity:"unique",price:3325,gearTier:5},{id:"mk_bike_eco_swap_white",type:"bike",name:"화이트 EV 스왑 스쿠터",rarity:"unique",price:4730,gearTier:5},{id:"mk_box_epp_cooler",type:"box",name:"민트 EPP 보냉 탑박스",rarity:"advanced",price:480,gearTier:2},{id:"mk_box_expand_backpack",type:"box",name:"블랙 36L 확장형 배달 백팩",rarity:"common",price:270,gearTier:1},{id:"mk_box_giant_alu",type:"box",name:"100L 그랜드 알루미늄 탑박스",rarity:"rare",price:755,gearTier:3},{id:"mk_jacket_black_shell",type:"jacket",name:"블랙 3레이어 라이딩 쉘 재킷",rarity:"rare",price:790,gearTier:3},{id:"mk_jacket_neon_rain",type:"jacket",name:"네온 라임 레인 재킷",rarity:"common",price:215,gearTier:1},{id:"mk_jacket_puffer_long",type:"jacket",name:"블랙 롱 패딩",rarity:"rare",price:755,gearTier:3},{id:"mk_helmet_system_gray",type:"helmet",name:"그레이 시스템 플립업",rarity:"rare",price:825,gearTier:3}];

/* v4.3.123 RC — 주력 스쿠터 6종(컬러 12종) 오리지널 실루엣 (flagship_scooters_6_20261231/catalog_entry.json) */
const MK_ITEMS_FLAGSHIP6=[
{"id":"mk_bike_urban_stream_125_pearl_white","type":"bike","name":"어반 스트림 125 · 펄 화이트","subtitle":"도심형 유선 센터터널 125 커뮤터","ccGroup":"125cc","genre":"어반 커뮤터","rarity":"unique","price":4525,"gearTier":5,"shopTop":620},
{"id":"mk_bike_urban_stream_125_slate_blue","type":"bike","name":"어반 스트림 125 · 슬레이트 블루","subtitle":"도심형 유선 센터터널 125 커뮤터","ccGroup":"125cc","genre":"어반 커뮤터","rarity":"unique","price":4525,"gearTier":5,"shopTop":610},
{"id":"mk_bike_neo_stride_125_matte_obsidian","type":"bike","name":"네오 스트라이드 125 · 매트 옵시디언","subtitle":"스포티 컴팩트 트윈아이 125 시티 스쿠터","ccGroup":"125cc","genre":"스포티 시티","rarity":"unique","price":4525,"gearTier":5,"shopTop":520},
{"id":"mk_bike_neo_stride_125_metallic_silver","type":"bike","name":"네오 스트라이드 125 · 메탈릭 실버","subtitle":"스포티 컴팩트 트윈아이 125 시티 스쿠터","ccGroup":"125cc","genre":"스포티 시티","rarity":"unique","price":4525,"gearTier":5,"shopTop":510},
{"id":"mk_bike_touring_grand_300_gunmetal_dark","type":"bike","name":"투어링 그랜드 300 · 건메탈 다크","subtitle":"롱 윈드스크린 300 맥시 투어러","ccGroup":"300cc","genre":"맥시 투어링","rarity":"legend","price":6300,"gearTier":6,"shopTop":420},
{"id":"mk_bike_touring_grand_300_bronze_matte","type":"bike","name":"투어링 그랜드 300 · 브론즈 매트","subtitle":"롱 윈드스크린 300 맥시 투어러","ccGroup":"300cc","genre":"맥시 투어링","rarity":"legend","price":6300,"gearTier":6,"shopTop":410},
{"id":"mk_bike_apex_luxe_350_titanium_gray","type":"bike","name":"아펙스 럭스 350 · 티타늄 그레이","subtitle":"와이드 프론트 350 럭셔리 맥시","ccGroup":"350cc","genre":"럭셔리 맥시","rarity":"legend","price":6205,"gearTier":6,"shopTop":320},
{"id":"mk_bike_apex_luxe_350_deep_navy","type":"bike","name":"아펙스 럭스 350 · 딥 네이비","subtitle":"와이드 프론트 350 럭셔리 맥시","ccGroup":"350cc","genre":"럭셔리 맥시","rarity":"legend","price":6205,"gearTier":6,"shopTop":310},
{"id":"mk_bike_trail_scout_160_tactical_sand","type":"bike","name":"트레일 스카우트 160 · 택티컬 샌드","subtitle":"하이 클리어런스 160 어드벤처 크로스오버","ccGroup":"160cc","genre":"어드벤처 크로스오버","rarity":"unique","price":4885,"gearTier":5,"shopTop":220},
{"id":"mk_bike_trail_scout_160_charcoal_orange","type":"bike","name":"트레일 스카우트 160 · 차콜 오렌지","subtitle":"하이 클리어런스 160 어드벤처 크로스오버","ccGroup":"160cc","genre":"어드벤처 크로스오버","rarity":"unique","price":4885,"gearTier":5,"shopTop":210},
{"id":"mk_bike_classic_retro_110_cream_ivory","type":"bike","name":"클래식 레트로 110 · 크림 아이보리","subtitle":"라운드 램프 110 클래식 언더본","ccGroup":"110cc","genre":"클래식 언더본","rarity":"unique","price":3275,"gearTier":5,"shopTop":120},
{"id":"mk_bike_classic_retro_110_forest_sage","type":"bike","name":"클래식 레트로 110 · 포레스트 세이지","subtitle":"라운드 램프 110 클래식 언더본","ccGroup":"110cc","genre":"클래식 언더본","rarity":"unique","price":3275,"gearTier":5,"shopTop":110}
];
 
export const MK_REPRICE_NOTICE={key:"mk_reprice_v2_seen",title:"커스텀 조각 가격 개편 안내",banner:"커스텀 조각 24종 가격이 실물 시중가 기준으로 바뀌었어요 · 주행 1km당 +2 RPM(하루 150km)으로 적립도 늘었어요",detail:["바이크·배달통·재킷·헬멧 24종의 가격이 실제 시중가 기준으로 조정됐어요.","주행 1km당 +2 RPM (하루 150km = 최대 +300 RPM) · 무과속 10km당 +10 MAX 는 그대로예요.","이미 보유한 조각·무료 시작 5종은 그대로 쓸 수 있어요."]};
 
const MK_ITEMS_WAVE1B=[{"id":"mk_cup_hbar_black","type":"cupholder","name":"핸들바 클램프 매트블랙 물병거치대","rarity":"common","price":190,"gearTier":1},{"id":"mk_cup_hbar_silver","type":"cupholder","name":"핸들바 클램프 실버 텀블러 거치대","rarity":"common","price":245,"gearTier":1},{"id":"mk_box_dual_zip_black","type":"box","name":"배달용 확장형 듀얼 지퍼 보온백","rarity":"advanced","price":545,"gearTier":2},{"id":"mk_box_slim_hard_olive","type":"box","name":"올리브 슬림 경량 하드 탑박스","rarity":"advanced","price":455,"gearTier":2},{"id":"mk_box_tall_pro_silver","type":"box","name":"실버·골드 대용량 프로 알루미늄 탑박스","rarity":"rare","price":805,"gearTier":3},{"id":"mk_jacket_heated_vest_navy","type":"jacket","name":"네이비 발열조끼 레이어드 방한 재킷","rarity":"rare","price":855,"gearTier":3},{"id":"mk_jacket_mesh_summer_gray","type":"jacket","name":"라이트그레이 풀메쉬 여름 재킷","rarity":"rare","price":630,"gearTier":3},{"id":"mk_jacket_rain_poncho_yellow","type":"jacket","name":"옐로·블랙 고시인성 우비 쉘","rarity":"common","price":280,"gearTier":1},{"id":"mk_helmet_modular_white","type":"helmet","name":"펄화이트 모듈러 플립업 헬멧","rarity":"rare","price":875,"gearTier":3},{"id":"mk_helmet_half_matte","type":"helmet","name":"매트 차콜 클래식 하프 헬멧","rarity":"common","price":270,"gearTier":1},{"id":"mk_bike_step_blue","type":"bike","name":"스틸블루 도심 평바닥 125 스쿠터","rarity":"unique","price":4550,"gearTier":5},{"id":"mk_bike_cargo_yellow","type":"bike","name":"앰버옐로 짐칸 강화 상용 언더본","rarity":"unique","price":3575,"gearTier":5}];
 
const MK_ITEMS_WAVE2=[{"id":"mk_gloves_black_knit","type":"gloves","name":"기본 블랙 니트 장갑","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},{"id":"mk_gloves_leather_rider","type":"gloves","name":"가죽 라이더 장갑","rarity":"advanced","price":420,"gearTier":2},{"id":"mk_gloves_neon_lime_summer","type":"gloves","name":"네온 라임 하계 장갑","rarity":"advanced","price":480,"gearTier":2},{"id":"mk_gloves_winter_muff","type":"gloves","name":"방한 윈터 토시형 장갑","rarity":"rare","price":780,"gearTier":3},{"id":"mk_gloves_carbon_knuckle_pro","type":"gloves","name":"카본 너클 프로 장갑","rarity":"unique","price":3400,"gearTier":5},{"id":"mk_gloves_gold_limited","type":"gloves","name":"골드 리미티드 장갑","rarity":"mythic","price":15000,"gearTier":7},{"id":"mk_pants_cotton_cargo","type":"pants","name":"기본 코튼 카고 바지","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},{"id":"mk_pants_slim_black_denim","type":"pants","name":"슬림 블랙 데님 바지","rarity":"common","price":240,"gearTier":1},{"id":"mk_pants_kevlar_riding_jeans","type":"pants","name":"케블라 라이딩 진","rarity":"advanced","price":540,"gearTier":2},{"id":"mk_pants_navy_windproof_work","type":"pants","name":"네이비 방풍 워크팬츠","rarity":"rare","price":720,"gearTier":3},{"id":"mk_pants_carbon_protector_touring","type":"pants","name":"카본 프로텍터 투어링 팬츠","rarity":"epic","price":1980,"gearTier":4},{"id":"mk_pants_obsidian_gold_limited","type":"pants","name":"옵시디언 골드 리미티드 팬츠","rarity":"grand","price":44000,"gearTier":9},{"id":"mk_shoes_black_sneakers","type":"shoes","name":"기본 블랙 스니커즈","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},{"id":"mk_shoes_rain_boots","type":"shoes","name":"방수 레인부츠","rarity":"advanced","price":430,"gearTier":2},{"id":"mk_shoes_hightop_riding","type":"shoes","name":"하이탑 라이딩 슈즈","rarity":"advanced","price":560,"gearTier":2},{"id":"mk_shoes_brown_work_boots","type":"shoes","name":"브라운 워크부츠","rarity":"rare","price":690,"gearTier":3},{"id":"mk_shoes_carbon_short_racing","type":"shoes","name":"카본 숏 레이싱부츠","rarity":"unique","price":3600,"gearTier":5},{"id":"mk_shoes_gold_edge_limited","type":"shoes","name":"골드 엣지 리미티드 부츠","rarity":"legend","price":6900,"gearTier":6},{"id":"mk_mount_silver_clamp","type":"mount","name":"기본 실버 클램프 거치대","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},{"id":"mk_mount_matte_vibration","type":"mount","name":"매트블랙 진동방지 거치대","rarity":"advanced","price":460,"gearTier":2},{"id":"mk_mount_alu_waterproof_case","type":"mount","name":"알루미늄 방수 케이스형 거치대","rarity":"rare","price":840,"gearTier":3},{"id":"mk_mount_gold_pro_magnetic","type":"mount","name":"골드 프로 마그네틱 거치대","rarity":"imperial","price":88000,"gearTier":10},{"id":"mk_cup_black_cage","type":"cupholder","name":"기본 블랙 케이지 물병거치대","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},{"id":"mk_cup_mint_retro","type":"cupholder","name":"민트 레트로 보온 물병거치대","rarity":"common","price":260,"gearTier":1},{"id":"mk_cup_stainless_touring","type":"cupholder","name":"스텐 투어링 보냉 물병거치대","rarity":"advanced","price":595,"gearTier":2},{"id":"mk_cup_carbon_gold","type":"cupholder","name":"카본 골드 리미티드 물병거치대","rarity":"master","price":24000,"gearTier":8}];
 
const MK_ITEMS_WAVE2A=[{"id":"mk_bike_sport_crimson","type":"bike","name":"크림슨 레드 풀페어링 미들급 스포츠","rarity":"legend","price":6825,"gearTier":6},{"id":"mk_bike_cruiser_matte","type":"bike","name":"매트 건메탈 로우시트 클래식 크루저","rarity":"legend","price":5495,"gearTier":6},{"id":"mk_bike_electric_lime","type":"bike","name":"화이트·라임 슬림 도심 전기 스쿠터","rarity":"unique","price":3645,"gearTier":5},{"id":"mk_bike_tourer_cobalt","type":"bike","name":"코발트블루 하이스크린 어드벤처 투어러","rarity":"legend","price":9000,"gearTier":6},{"id":"mk_box_side_pannier_black","type":"box","name":"매트블랙 하드 사이드 패니어 케이스","rarity":"rare","price":1015,"gearTier":3},{"id":"mk_box_insulated_red","type":"box","name":"다크레드 슬림 스퀘어 방수 보온백","rarity":"advanced","price":405,"gearTier":2},{"id":"mk_helmet_race_carbon","type":"helmet","name":"카본·레드 에지 에어로 레이싱 헬멧","rarity":"epic","price":1320,"gearTier":4},{"id":"mk_helmet_retro_cream","type":"helmet","name":"크림·브라운 버블쉴드 빈티지 3/4 헬멧","rarity":"rare","price":660,"gearTier":3},{"id":"mk_jacket_denim_rider","type":"jacket","name":"인디고 케블라 라이딩 데님 재킷","rarity":"rare","price":620,"gearTier":3},{"id":"mk_jacket_racing_leather","type":"jacket","name":"블랙·화이트 라인 투어링 스피드 가죽 재킷","rarity":"epic","price":1240,"gearTier":4},{"id":"mk_mount_dual_wireless","type":"mount","name":"블랙·골드 듀얼 댐퍼 무선충전 거치대","rarity":"advanced","price":590,"gearTier":2},{"id":"mk_gloves_heated_winter","type":"gloves","name":"블랙·레드LED 열선 롱 방한 가죽 장갑","rarity":"rare","price":700,"gearTier":3}];
 
const MK_ITEMS_WAVE2B=[{"id":"mk_bike_scrambler_bronze","type":"bike","name":"브론즈·매트블랙 어반 스크램블러","rarity":"unique","price":3845,"gearTier":5},{"id":"mk_bike_bobber_cream","type":"bike","name":"크림·딥그린 솔로시트 클래식 바버","rarity":"legend","price":5270,"gearTier":6},{"id":"mk_bike_trike_silver","type":"bike","name":"실버·네이비 듀얼프론트휠 삼륜 스쿠터","rarity":"legend","price":5485,"gearTier":6},{"id":"mk_box_pizza_wide_black","type":"box","name":"블랙·골드 파이핑 와이드 피자백","rarity":"advanced","price":390,"gearTier":2},{"id":"mk_box_frame_rack_olive","type":"box","name":"올리브 스틸 오픈 카고 프레임랙","rarity":"advanced","price":465,"gearTier":2},{"id":"mk_box_aero_tailbag_slate","type":"box","name":"매트슬레이트 유선형 하드 테일백","rarity":"rare","price":735,"gearTier":3},{"id":"mk_jacket_tactical_vest_olive","type":"jacket","name":"올리브 멀티포켓 메쉬 전술 조끼","rarity":"advanced","price":440,"gearTier":2},{"id":"mk_jacket_touring_silver","type":"jacket","name":"실버·오렌지 3레이어 투어링 재킷","rarity":"rare","price":1100,"gearTier":3},{"id":"mk_helmet_adv_sand","type":"helmet","name":"샌드·차콜 피크바이저 어드벤처 헬멧","rarity":"rare","price":790,"gearTier":3},{"id":"mk_helmet_half_mat_navy","type":"helmet","name":"매트네이비·골드라인 초경량 반모","rarity":"advanced","price":515,"gearTier":2},{"id":"mk_pants_rain_over_navy","type":"pants","name":"네이비·실버 반사띠 방수 레인 오버팬츠","rarity":"advanced","price":305,"gearTier":2},{"id":"mk_shoes_touring_gore_olive","type":"shoes","name":"올리브·블랙 방수 미드컷 투어링 부츠","rarity":"rare","price":735,"gearTier":3}];
 
const MK_ITEMS_WAVE3A=[{"id":"mk_bike_underbone_mint","type":"bike","name":"민트·크림 레트로 언더본","rarity":"unique","price":3275,"gearTier":5},{"id":"mk_bike_supermoto_orange","type":"bike","name":"오렌지·블랙 슈퍼모토","rarity":"unique","price":4230,"gearTier":5},{"id":"mk_bike_longtail_ev_teal","type":"bike","name":"틸·그래파이트 롱테일 전동 카고","rarity":"unique","price":4620,"gearTier":5},{"id":"mk_box_touring_alu_brushed","type":"box","name":"브러시드 알루미늄 투어링 탑박스","rarity":"rare","price":855,"gearTier":3},{"id":"mk_box_saddlebag_vintage_leather","type":"box","name":"브라운 빈티지 레더 사이드 새들백","rarity":"rare","price":600,"gearTier":3},{"id":"mk_box_hiyiz_rolltop_yellow","type":"box","name":"하이비즈 옐로 방수 롤탑 배달팩","rarity":"advanced","price":440,"gearTier":2},{"id":"mk_helmet_adv_peak_hiyiz","type":"helmet","name":"하이비즈 옐로 하이피크 어드벤처 헬멧","rarity":"rare","price":840,"gearTier":3},{"id":"mk_helmet_jet_smoke_neon","type":"helmet","name":"건메탈 제트 오픈페이스 스모크 쉴드","rarity":"rare","price":700,"gearTier":3},{"id":"mk_jacket_mesh_hiyiz_summer","type":"jacket","name":"하이비즈 옐로 풀메쉬 여름 재킷","rarity":"advanced","price":560,"gearTier":2},{"id":"mk_jacket_allweather_tech_teal","type":"jacket","name":"스톰틸·오렌지 3레이어 테크 쉘 재킷","rarity":"rare","price":1015,"gearTier":3},{"id":"mk_gloves_carbon_mesh_short","type":"gloves","name":"화이트·카본 통풍 메쉬 쇼트 장갑","rarity":"advanced","price":405,"gearTier":2},{"id":"mk_shoes_touring_hicut_waterproof","type":"shoes","name":"블랙·실버 하이컷 방수 투어링 부츠","rarity":"rare","price":890,"gearTier":3}];
 
 
const MK_ITEMS_WAVE4=[{"id":"mk_cup_teal_anodized_flask","type":"cupholder","name":"틸 아노다이징 진공 보틀 거치대","rarity":"common","price":295,"gearTier":1},{"id":"mk_cup_khaki_canvas_sleeve","type":"cupholder","name":"카키 캔버스 보틀 슬리브 거치대","rarity":"common","price":205,"gearTier":1},{"id":"mk_mount_burgundy_cnc_cradle","type":"mount","name":"버건디 아노다이징 크래들 거치대","rarity":"advanced","price":385,"gearTier":2},{"id":"mk_mount_brown_leather_brass","type":"mount","name":"브라운 레더·브라스 클램프 거치대","rarity":"advanced","price":330,"gearTier":2},{"id":"mk_pants_forest_waxed_cargo","type":"pants","name":"딥포레스트 그린 왁스드 팬츠","rarity":"rare","price":630,"gearTier":3},{"id":"mk_pants_camel_cord_touring","type":"pants","name":"카멜 코듀로이 투어링 팬츠","rarity":"advanced","price":570,"gearTier":2},{"id":"mk_gloves_teal_perf_racer","type":"gloves","name":"틸 퍼포레이티드 레이싱 장갑","rarity":"advanced","price":500,"gearTier":2},{"id":"mk_gloves_camel_elkskin_gauntlet","type":"gloves","name":"카멜 엘크스킨 건틀렛 장갑","rarity":"advanced","price":545,"gearTier":2},{"id":"mk_shoes_sand_suede_chelsea","type":"shoes","name":"샌드 스웨이드 첼시 라이딩 부츠","rarity":"advanced","price":590,"gearTier":2},{"id":"mk_box_sage_canvas_rolltop","type":"box","name":"세이지 캔버스 롤탑 토트","rarity":"advanced","price":485,"gearTier":2},{"id":"mk_jacket_burgundy_quilted_cafe","type":"jacket","name":"버건디 퀼팅 카페 재킷","rarity":"rare","price":755,"gearTier":3},{"id":"mk_helmet_teal_cream_stripe","type":"helmet","name":"딥틸·크림 스트라이프 라이딩 헬멧","rarity":"rare","price":840,"gearTier":3}];
 
const MK_ITEMS_WAVE5A=[{"id":"mk_bike_pas_fat_ebike","type":"bike","name":"샌드 화이트 팻타이어 파스 E-바이크","rarity":"epic","price":2325,"gearTier":4},{"id":"mk_bike_throttle_ev_mini","type":"bike","name":"딥 틸 스로틀 전동 미니바이크","rarity":"epic","price":2045,"gearTier":4},{"id":"mk_bike_city_hybrid_cycle","type":"bike","name":"포레스트 그린 시티 하이브리드 자전거","rarity":"epic","price":1255,"gearTier":4},{"id":"mk_bike_car_kei_mint","type":"bike","name":"민트·아이보리 시티 경차","rarity":"mythic","price":10250,"gearTier":7},{"id":"mk_helmet_cycle_urban_visor","type":"helmet","name":"스톤 그레이 어반 사이클 헬멧","rarity":"advanced","price":410,"gearTier":2},{"id":"mk_helmet_cycle_aero_road","type":"helmet","name":"화이트·코발트 에어로 로드 헬멧","rarity":"rare","price":670,"gearTier":3},{"id":"mk_helmet_cycle_mtb_peak","type":"helmet","name":"카키·블랙 MTB 피크 헬멧","rarity":"advanced","price":495,"gearTier":2},{"id":"mk_bt_helmet_intercom","type":"bluetooth","name":"매트 블랙 블루투스 헬멧 인터콤","rarity":"rare","price":610,"gearTier":3},{"id":"mk_box_walk_cooler_backpack","type":"box","name":"차콜 도보 보냉 배달 백팩","rarity":"advanced","price":445,"gearTier":2},{"id":"mk_box_walk_sling_cooler","type":"box","name":"라임 도보 보냉 슬링백","rarity":"common","price":290,"gearTier":1}];
 
const MK_ITEMS_WAVE5B=[{"id":"mk_bike_fold_minivelo_ebike","type":"bike","name":"스카이 블루 폴딩 미니벨로 E-바이크","rarity":"epic","price":2190,"gearTier":4},{"id":"mk_bike_stepthru_city_ebike","type":"bike","name":"더스티 로즈 스텝스루 시티 E-바이크","rarity":"epic","price":2130,"gearTier":4},{"id":"mk_bike_fullsup_moped_ebike","type":"bike","name":"바이올렛 풀서스펜션 모페드 E-바이크","rarity":"epic","price":2495,"gearTier":4},{"id":"mk_bike_trekking_mtb_ebike","type":"bike","name":"애시드 라임 26인치 트레킹 E-바이크","rarity":"unique","price":2685,"gearTier":5},{"id":"mk_bike_cargo_longtail_ebike","type":"bike","name":"네이비 카고 롱테일 E-바이크","rarity":"unique","price":3050,"gearTier":5},{"id":"mk_bike_micro_fold_ebike","type":"bike","name":"체리 레드 14인치 미니 폴딩 E-바이크","rarity":"epic","price":1615,"gearTier":4},{"id":"mk_bike_car_sedan_pearl","type":"bike","name":"펄 화이트 미드사이즈 세단","rarity":"mythic","price":15185,"gearTier":7},{"id":"mk_bike_car_suv_charcoal","type":"bike","name":"차콜 그레이 어반 SUV","rarity":"mythic","price":16845,"gearTier":7}];
const MK_ITEMS_WAVE3B=[{"id":"mk_bike_plum_classic_scooter","type":"bike","name":"플럼퍼플·크림 클래식 스쿠터","rarity":"unique","price":3365,"gearTier":5},{"id":"mk_bike_wine_cafe_racer","type":"bike","name":"와인·골드 클래식 카페 레이서","rarity":"legend","price":5430,"gearTier":6},{"id":"mk_box_rattan_cream_basket","type":"box","name":"크림 라탄 위커 바구니","rarity":"advanced","price":375,"gearTier":2},{"id":"mk_box_drybag_charcoal_lime","type":"box","name":"차콜·네온라임 방수 드라이백","rarity":"advanced","price":465,"gearTier":2},{"id":"mk_helmet_mx_white_cobalt","type":"helmet","name":"화이트·코발트 모토크로스 고글 헬멧","rarity":"rare","price":790,"gearTier":3},{"id":"mk_helmet_vintage_plum_cream","type":"helmet","name":"플럼퍼플·크림 빈티지 오픈페이스","rarity":"rare","price":715,"gearTier":3},{"id":"mk_jacket_flannel_red_check","type":"jacket","name":"레드·블랙 체크 플란넬 라이딩 셔츠","rarity":"advanced","price":515,"gearTier":2},{"id":"mk_jacket_retro_track_plum","type":"jacket","name":"플럼퍼플·크림 레트로 트랙 재킷","rarity":"rare","price":620,"gearTier":3},{"id":"mk_pants_camo_cargo_riding","type":"pants","name":"우드랜드 카모 카고 라이딩 팬츠","rarity":"advanced","price":560,"gearTier":2},{"id":"mk_gloves_retro_leather_plum","type":"gloves","name":"플럼퍼플·크림 레트로 가죽 장갑","rarity":"advanced","price":440,"gearTier":2},{"id":"mk_shoes_canvas_hightop_red","type":"shoes","name":"레드·블랙 캔버스 하이탑 라이딩 스니커즈","rarity":"advanced","price":490,"gearTier":2},{"id":"mk_mount_red_4arm_lock","type":"mount","name":"레드 아노다이징 4암 락 거치대","rarity":"advanced","price":350,"gearTier":2}];
 
const MK_TITLES_108=[{"id":"tt_km001","type":"title","name":"첫 바퀴","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":1,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km002","type":"title","name":"골목 한 바퀴","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":3,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km003","type":"title","name":"동네 한 바퀴","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":5,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km004","type":"title","name":"첫 나들이","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":10,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km005","type":"title","name":"아침 산책로","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":20,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km006","type":"title","name":"주말 라이딩 입문","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":30,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km007","type":"title","name":"오십 킬로의 기쁨","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":50,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km008","type":"title","name":"도시 한 바퀴","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":70,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km009","type":"title","name":"백 킬로 첫 메달","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":100,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km010","type":"title","name":"강 건너 라이더","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":150,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km011","type":"title","name":"주말 투어 입문","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":250,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km012","type":"title","name":"사백 킬로 탐험가","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":400,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km013","type":"title","name":"육백 킬로 순례자","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":600,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km014","type":"title","name":"팔백 킬로 도약","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":800,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km015","type":"title","name":"천이백 킬로 개척자","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":1200,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km016","type":"title","name":"천팔백 킬로 원정대","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":1800,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km017","type":"title","name":"이천육백 킬로 여행자","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":2600,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km018","type":"title","name":"삼천오백 킬로 로드워리어","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":3500,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km019","type":"title","name":"오천 킬로 오디세이","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":5000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km020","type":"title","name":"육천오백 킬로 항해자","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":6500,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km021","type":"title","name":"팔천 킬로 지평선","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":8000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km022","type":"title","name":"만사천 킬로 원정왕","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":14000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km023","type":"title","name":"이만 킬로 그랜드 투어러","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":20000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km024","type":"title","name":"이만팔천 킬로 철마","rarity":"master","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":28000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km025","type":"title","name":"사만 킬로 대륙 횡단자","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":40000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km026","type":"title","name":"오만오천 킬로 정복자","rarity":"imperial","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":55000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km027","type":"title","name":"칠만오천 킬로 전설","rarity":"eternal","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":75000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km028","type":"title","name":"십만 킬로 이터널","rarity":"maximum_black","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":100000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km029","type":"title","name":"십오만 킬로 신화","rarity":"maximum_black","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":150000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_km030","type":"title","name":"이십만 킬로 맥시멈","rarity":"maximum_black","price":0,"achOnly":true,"honor":{"kind":"totalKm","need":200000,"unit":"km","label":"누적 운행 거리(모드별)"}},{"id":"tt_days001","type":"title","name":"첫 운행 도장","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"attendance","need":1,"unit":"일","label":"운행 일수"}},{"id":"tt_days002","type":"title","name":"사흘 라이더","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"attendance","need":3,"unit":"일","label":"운행 일수"}},{"id":"tt_days003","type":"title","name":"십사일 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"attendance","need":14,"unit":"일","label":"운행 일수"}},{"id":"tt_days004","type":"title","name":"쉰 날의 길","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"attendance","need":50,"unit":"일","label":"운행 일수"}},{"id":"tt_days005","type":"title","name":"칠십오일 라이더","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"attendance","need":75,"unit":"일","label":"운행 일수"}},{"id":"tt_days006","type":"title","name":"백오십일 라이더","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"attendance","need":150,"unit":"일","label":"운행 일수"}},{"id":"tt_days007","type":"title","name":"이백오십일 라이더","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"attendance","need":250,"unit":"일","label":"운행 일수"}},{"id":"tt_days008","type":"title","name":"오백일 라이더","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"attendance","need":500,"unit":"일","label":"운행 일수"}},{"id":"tt_days009","type":"title","name":"이 년 라이더","rarity":"master","price":0,"achOnly":true,"honor":{"kind":"attendance","need":730,"unit":"일","label":"운행 일수"}},{"id":"tt_days010","type":"title","name":"천일 라이더","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"attendance","need":1000,"unit":"일","label":"운행 일수"}},{"id":"tt_days011","type":"title","name":"천오백일 라이더","rarity":"imperial","price":0,"achOnly":true,"honor":{"kind":"attendance","need":1500,"unit":"일","label":"운행 일수"}},{"id":"tt_days012","type":"title","name":"이천오백일 라이더","rarity":"eternal","price":0,"achOnly":true,"honor":{"kind":"attendance","need":2500,"unit":"일","label":"운행 일수"}},{"id":"tt_days013","type":"title","name":"삼천일 라이더","rarity":"eternal","price":0,"achOnly":true,"honor":{"kind":"attendance","need":3000,"unit":"일","label":"운행 일수"}},{"id":"tt_days014","type":"title","name":"오천일 라이더","rarity":"maximum_black","price":0,"achOnly":true,"honor":{"kind":"attendance","need":5000,"unit":"일","label":"운행 일수"}},{"id":"tt_stk001","type":"title","name":"이틀 연속","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"streak","need":2,"unit":"일","label":"연속 운행"}},{"id":"tt_stk002","type":"title","name":"삼일 연속","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"streak","need":3,"unit":"일","label":"연속 운행"}},{"id":"tt_stk003","type":"title","name":"닷새 연속","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"streak","need":5,"unit":"일","label":"연속 운행"}},{"id":"tt_stk004","type":"title","name":"이레 연속","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"streak","need":7,"unit":"일","label":"연속 운행"}},{"id":"tt_stk005","type":"title","name":"이주 연속","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"streak","need":14,"unit":"일","label":"연속 운행"}},{"id":"tt_stk006","type":"title","name":"삼주 연속","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"streak","need":21,"unit":"일","label":"연속 운행"}},{"id":"tt_stk007","type":"title","name":"한 달 연속","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"streak","need":30,"unit":"일","label":"연속 운행"}},{"id":"tt_stk008","type":"title","name":"두 달 연속","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"streak","need":60,"unit":"일","label":"연속 운행"}},{"id":"tt_stk009","type":"title","name":"백일 연속","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"streak","need":100,"unit":"일","label":"연속 운행"}},{"id":"tt_stk010","type":"title","name":"이백일 연속","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"streak","need":200,"unit":"일","label":"연속 운행"}},{"id":"tt_stk011","type":"title","name":"일 년 연속","rarity":"master","price":0,"achOnly":true,"honor":{"kind":"streak","need":365,"unit":"일","label":"연속 운행"}},{"id":"tt_stk012","type":"title","name":"오백일 연속","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"streak","need":500,"unit":"일","label":"연속 운행"}},{"id":"tt_tim001","type":"title","name":"첫 한 시간","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":1,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim002","type":"title","name":"다섯 시간의 여유","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":5,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim003","type":"title","name":"열 시간 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":10,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim004","type":"title","name":"스물다섯 시간","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":25,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim005","type":"title","name":"쉰 시간의 기록","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":50,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim006","type":"title","name":"백 시간 클럽","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":100,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim007","type":"title","name":"이백오십 시간 항해","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":250,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim008","type":"title","name":"오백 시간의 궤적","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":500,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim009","type":"title","name":"천 시간의 베테랑","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":1000,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim010","type":"title","name":"이천오백 시간의 달인","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":2500,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim011","type":"title","name":"오천 시간의 전설","rarity":"master","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":5000,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_tim012","type":"title","name":"만 시간의 신화","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"tripTimeHours","need":10000,"unit":"시간","label":"누적 운행 시간"}},{"id":"tt_dmax001","type":"title","name":"하루 삼십 킬로","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":30,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax002","type":"title","name":"반나절 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":50,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax003","type":"title","name":"백 킬로 챌린저","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":100,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax004","type":"title","name":"하루 백오십 원정","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":150,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax005","type":"title","name":"이백 킬로 마라톤","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":200,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax006","type":"title","name":"삼백 킬로 철인","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":300,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax007","type":"title","name":"사백 킬로 산악 원정","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":400,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax008","type":"title","name":"오백 킬로 국토 종주","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":500,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax009","type":"title","name":"칠백 킬로 한계 돌파","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":700,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_dmax010","type":"title","name":"천 킬로 데이 라이더","rarity":"imperial","price":0,"achOnly":true,"honor":{"kind":"maxDayKm","need":1000,"unit":"km","label":"하루 최장 주행"}},{"id":"tt_spd001","type":"title","name":"도심 크루저","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"maxSpeed","need":60,"unit":"km/h","label":"최고 속도"}},{"id":"tt_spd002","type":"title","name":"간선도로 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"maxSpeed","need":70,"unit":"km/h","label":"최고 속도"}},{"id":"tt_spd003","type":"title","name":"고속도로 입문","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"maxSpeed","need":80,"unit":"km/h","label":"최고 속도"}},{"id":"tt_spd004","type":"title","name":"스피드 러너","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"maxSpeed","need":90,"unit":"km/h","label":"최고 속도"}},{"id":"tt_spd005","type":"title","name":"백 킬로 스프린터","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"maxSpeed","need":100,"unit":"km/h","label":"최고 속도"}},{"id":"tt_spd006","type":"title","name":"한계 돌파자","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"maxSpeed","need":110,"unit":"km/h","label":"최고 속도"}},{"id":"tt_tb001","type":"title","name":"동트기 전 출발","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"time0","need":1,"unit":"회","label":"새벽(05~08시) 운행"}},{"id":"tt_tb002","type":"title","name":"새벽 공기 탐험가","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"time0","need":15,"unit":"회","label":"새벽(05~08시) 운행"}},{"id":"tt_tb003","type":"title","name":"새벽길 단골","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"time0","need":60,"unit":"회","label":"새벽(05~08시) 운행"}},{"id":"tt_tb004","type":"title","name":"여명의 개척자","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"time0","need":250,"unit":"회","label":"새벽(05~08시) 운행"}},{"id":"tt_tb005","type":"title","name":"아침 첫 바람","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"time1","need":1,"unit":"회","label":"아침(08~11시) 운행"}},{"id":"tt_tb006","type":"title","name":"모닝 라이드 입문","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"time1","need":15,"unit":"회","label":"아침(08~11시) 운행"}},{"id":"tt_tb007","type":"title","name":"오전의 산책자","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"time1","need":60,"unit":"회","label":"아침(08~11시) 운행"}},{"id":"tt_tb008","type":"title","name":"아침을 여는 라이더","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"time1","need":250,"unit":"회","label":"아침(08~11시) 운행"}},{"id":"tt_tb009","type":"title","name":"점심 바람 산책","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"time2","need":1,"unit":"회","label":"점심(11~14시) 운행"}},{"id":"tt_tb010","type":"title","name":"정오의 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"time2","need":15,"unit":"회","label":"점심(11~14시) 운행"}},{"id":"tt_tb011","type":"title","name":"런치 크루","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"time2","need":60,"unit":"회","label":"점심(11~14시) 운행"}},{"id":"tt_tb012","type":"title","name":"한낮의 질주자","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"time2","need":250,"unit":"회","label":"점심(11~14시) 운행"}},{"id":"tt_tb013","type":"title","name":"오후의 여유","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"time3","need":1,"unit":"회","label":"오후(14~17시) 운행"}},{"id":"tt_tb014","type":"title","name":"나른한 오후 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"time3","need":15,"unit":"회","label":"오후(14~17시) 운행"}},{"id":"tt_tb015","type":"title","name":"오후 세 시의 바람","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"time3","need":60,"unit":"회","label":"오후(14~17시) 운행"}},{"id":"tt_tb016","type":"title","name":"오후를 접수한 자","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"time3","need":250,"unit":"회","label":"오후(14~17시) 운행"}},{"id":"tt_tb017","type":"title","name":"해질녘 출발","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"time4","need":1,"unit":"회","label":"황혼(17~20시) 운행"}},{"id":"tt_tb018","type":"title","name":"노을 물든 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"time4","need":15,"unit":"회","label":"황혼(17~20시) 운행"}},{"id":"tt_tb019","type":"title","name":"황혼의 산책자","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"time4","need":60,"unit":"회","label":"황혼(17~20시) 운행"}},{"id":"tt_tb020","type":"title","name":"해질녘 지배자","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"time4","need":250,"unit":"회","label":"황혼(17~20시) 운행"}},{"id":"tt_tb021","type":"title","name":"저녁 바람 라이더","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"time5","need":1,"unit":"회","label":"저녁(20~22시) 운행"}},{"id":"tt_tb022","type":"title","name":"야시장 산책자","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"time5","need":15,"unit":"회","label":"저녁(20~22시) 운행"}},{"id":"tt_tb023","type":"title","name":"저녁 여덟 시의 시민","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"time5","need":60,"unit":"회","label":"저녁(20~22시) 운행"}},{"id":"tt_tb024","type":"title","name":"도시의 불빛에 빠진 자","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"time5","need":250,"unit":"회","label":"저녁(20~22시) 운행"}},{"id":"tt_tb025","type":"title","name":"자정 전 출발","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"time6","need":1,"unit":"회","label":"심야(22~05시) 운행"}},{"id":"tt_tb026","type":"title","name":"불 꺼진 거리의 친구","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"time6","need":15,"unit":"회","label":"심야(22~05시) 운행"}},{"id":"tt_tb027","type":"title","name":"한밤의 라이더","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"time6","need":60,"unit":"회","label":"심야(22~05시) 운행"}},{"id":"tt_tb028","type":"title","name":"심야 도로의 주인","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"time6","need":250,"unit":"회","label":"심야(22~05시) 운행"}},{"id":"tt_wkd001","type":"title","name":"토요일의 시작","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"weekend","need":1,"unit":"일","label":"주말 운행 일수"}},{"id":"tt_wkd002","type":"title","name":"주말 드림 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"weekend","need":10,"unit":"일","label":"주말 운행 일수"}},{"id":"tt_wkd003","type":"title","name":"주말 루틴 메이커","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"weekend","need":30,"unit":"일","label":"주말 운행 일수"}},{"id":"tt_wkd004","type":"title","name":"주말 레귤러","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"weekend","need":100,"unit":"일","label":"주말 운행 일수"}},{"id":"tt_wkd005","type":"title","name":"주말 캡틴","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"weekend","need":200,"unit":"일","label":"주말 운행 일수"}},{"id":"tt_safe001","type":"title","name":"안전 운행 첫걸음","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"safekm","need":100,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe002","type":"title","name":"무과속 이백오십","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"safekm","need":250,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe003","type":"title","name":"무과속 오백","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"safekm","need":500,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe004","type":"title","name":"안전선 지킴이","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"safekm","need":750,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe005","type":"title","name":"무과속 이천","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"safekm","need":2000,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe006","type":"title","name":"무과속 삼천","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"safekm","need":3000,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe007","type":"title","name":"무과속 오천","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"safekm","need":5000,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe008","type":"title","name":"무과속 칠천","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"safekm","need":7000,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe009","type":"title","name":"무과속 팔천오백","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"safekm","need":8500,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe010","type":"title","name":"무과속 만오천","rarity":"imperial","price":0,"achOnly":true,"honor":{"kind":"safekm","need":15000,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe011","type":"title","name":"무과속 이만오천","rarity":"eternal","price":0,"achOnly":true,"honor":{"kind":"safekm","need":25000,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe012","type":"title","name":"무과속 사만","rarity":"maximum_black","price":0,"achOnly":true,"honor":{"kind":"safekm","need":40000,"unit":"km","label":"무과속 주행"}},{"id":"tt_safe013","type":"title","name":"무과속 육만","rarity":"maximum_black","price":0,"achOnly":true,"honor":{"kind":"safekm","need":60000,"unit":"km","label":"무과속 주행"}},{"id":"tt_wth001","type":"title","name":"첫 빗길","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"rainRides","need":1,"unit":"회","label":"비 오는 날 운행"}},{"id":"tt_wth002","type":"title","name":"비 오는 길 산책","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"rainRides","need":10,"unit":"회","label":"비 오는 날 운행"}},{"id":"tt_wth003","type":"title","name":"빗속의 길잡이","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"rainRides","need":50,"unit":"회","label":"비 오는 날 운행"}},{"id":"tt_wth004","type":"title","name":"첫 강설","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"snowRides","need":1,"unit":"회","label":"눈 오는 날 운행"}},{"id":"tt_wth005","type":"title","name":"설원 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"snowRides","need":10,"unit":"회","label":"눈 오는 날 운행"}},{"id":"tt_wth006","type":"title","name":"눈길 개척자","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"snowRides","need":50,"unit":"회","label":"눈 오는 날 운행"}},{"id":"tt_wth007","type":"title","name":"폭염 라이더","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"heatRides","need":1,"unit":"회","label":"폭염 운행"}},{"id":"tt_wth008","type":"title","name":"영하의 라이더","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"coldRides","need":1,"unit":"회","label":"영하 운행"}},{"id":"tt_stm001","type":"title","name":"첫 스탬프","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":2,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm002","type":"title","name":"스탬프 산책자","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":5,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm003","type":"title","name":"여덟 곳의 추억","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":8,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm004","type":"title","name":"열두 곳 수집가","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":12,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm005","type":"title","name":"열여덟 곳 탐험가","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":18,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm006","type":"title","name":"스물다섯 곳 마스터","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":25,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm007","type":"title","name":"마흔 곳 컬렉터","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":40,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm008","type":"title","name":"쉰다섯 곳 기록가","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":55,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm009","type":"title","name":"칠십사 곳 완주자","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"stampUnique","need":74,"unit":"곳","label":"투어 스탬프(전체)"}},{"id":"tt_stm010","type":"title","name":"카페 세 곳","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"stampCafe","need":3,"unit":"곳","label":"라이더 카페 스탬프"}},{"id":"tt_stm011","type":"title","name":"카페 다섯 잔","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"stampCafe","need":5,"unit":"곳","label":"라이더 카페 스탬프"}},{"id":"tt_stm012","type":"title","name":"카페 열 곳","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"stampCafe","need":10,"unit":"곳","label":"라이더 카페 스탬프"}},{"id":"tt_stm013","type":"title","name":"카페 피프틴","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"stampCafe","need":15,"unit":"곳","label":"라이더 카페 스탬프"}},{"id":"tt_stm014","type":"title","name":"카페 스무 곳","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"stampCafe","need":20,"unit":"곳","label":"라이더 카페 스탬프"}},{"id":"tt_stm015","type":"title","name":"카페 스물다섯","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"stampCafe","need":25,"unit":"곳","label":"라이더 카페 스탬프"}},{"id":"tt_stm016","type":"title","name":"카페 서른다섯 완주","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"stampCafe","need":35,"unit":"곳","label":"라이더 카페 스탬프"}},{"id":"tt_stm017","type":"title","name":"첫 투어 맛집","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"stampFood","need":1,"unit":"곳","label":"투어 맛집 스탬프"}},{"id":"tt_stm018","type":"title","name":"맛집 세 곳","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"stampFood","need":3,"unit":"곳","label":"투어 맛집 스탬프"}},{"id":"tt_stm019","type":"title","name":"맛집 다섯 곳","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"stampFood","need":5,"unit":"곳","label":"투어 맛집 스탬프"}},{"id":"tt_stm020","type":"title","name":"맛집 여덟 곳","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"stampFood","need":8,"unit":"곳","label":"투어 맛집 스탬프"}},{"id":"tt_stm021","type":"title","name":"투어 맛집 완주","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"stampFood","need":13,"unit":"곳","label":"투어 맛집 스탬프"}},{"id":"tt_stm022","type":"title","name":"첫 명소","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"stampScenic","need":1,"unit":"곳","label":"투어 명소 스탬프"}},{"id":"tt_stm023","type":"title","name":"명소 세 곳","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"stampScenic","need":3,"unit":"곳","label":"투어 명소 스탬프"}},{"id":"tt_stm024","type":"title","name":"명소 다섯 곳","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"stampScenic","need":5,"unit":"곳","label":"투어 명소 스탬프"}},{"id":"tt_stm025","type":"title","name":"명소 열 곳","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"stampScenic","need":10,"unit":"곳","label":"투어 명소 스탬프"}},{"id":"tt_stm026","type":"title","name":"명소 열다섯 곳","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"stampScenic","need":15,"unit":"곳","label":"투어 명소 스탬프"}},{"id":"tt_stm027","type":"title","name":"명소 스무 곳","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"stampScenic","need":20,"unit":"곳","label":"투어 명소 스탬프"}},{"id":"tt_stm028","type":"title","name":"명소 스물여섯 완주","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"stampScenic","need":26,"unit":"곳","label":"투어 명소 스탬프"}},{"id":"tt_stm029","type":"title","name":"두 권역 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"stampRegion","need":2,"unit":"권역","label":"투어 권역 스탬프"}},{"id":"tt_stm030","type":"title","name":"세 권역 라이더","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"stampRegion","need":3,"unit":"권역","label":"투어 권역 스탬프"}},{"id":"tt_stm031","type":"title","name":"다섯 권역 라이더","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"stampRegion","need":5,"unit":"권역","label":"투어 권역 스탬프"}},{"id":"tt_stm032","type":"title","name":"여섯 권역 라이더","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"stampRegion","need":6,"unit":"권역","label":"투어 권역 스탬프"}},{"id":"tt_stm033","type":"title","name":"팔 권역 전국 완주","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"stampRegion","need":8,"unit":"권역","label":"투어 권역 스탬프"}},{"id":"tt_stm034","type":"title","name":"새벽 카페 첫 잔","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"stampDawn","need":1,"unit":"곳","label":"새벽 카페 스탬프"}},{"id":"tt_stm035","type":"title","name":"새벽 카페 수집가","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"stampDawn","need":10,"unit":"곳","label":"새벽 카페 스탬프"}},{"id":"tt_stm036","type":"title","name":"성지 첫 발걸음","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"stampHoly","need":1,"unit":"곳","label":"성지 스탬프"}},{"id":"tt_stm037","type":"title","name":"성지 세 곳","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"stampHoly","need":3,"unit":"곳","label":"성지 스탬프"}},{"id":"tt_stm038","type":"title","name":"성지 칠 곳 순례","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"stampHoly","need":7,"unit":"곳","label":"성지 스탬프"}},{"id":"tt_stm039","type":"title","name":"양평 카페 첫 잔","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"stampYangpyeong","need":1,"unit":"곳","label":"양평 카페 스탬프"}},{"id":"tt_stm040","type":"title","name":"양평 카페 다섯 잔","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"stampYangpyeong","need":5,"unit":"곳","label":"양평 카페 스탬프"}},{"id":"tt_frn001","type":"title","name":"첫 라이더 친구","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"friends","need":1,"unit":"명","label":"라이더 친구"}},{"id":"tt_frn002","type":"title","name":"라이더 삼총사","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"friends","need":3,"unit":"명","label":"라이더 친구"}},{"id":"tt_frn003","type":"title","name":"열 명의 친구","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"friends","need":10,"unit":"명","label":"라이더 친구"}},{"id":"tt_frn004","type":"title","name":"서른 명 라이더","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"friends","need":30,"unit":"명","label":"라이더 친구"}},{"id":"tt_frn005","type":"title","name":"백 명의 라이더 친구","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"friends","need":100,"unit":"명","label":"라이더 친구"}},{"id":"tt_chr001","type":"title","name":"첫 커피 콕","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"cheersSent","need":1,"unit":"회","label":"보낸 응원(커피 콕)"}},{"id":"tt_chr002","type":"title","name":"응원 열 번","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"cheersSent","need":10,"unit":"회","label":"보낸 응원(커피 콕)"}},{"id":"tt_chr003","type":"title","name":"응원 쉰 번","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"cheersSent","need":50,"unit":"회","label":"보낸 응원(커피 콕)"}},{"id":"tt_chr004","type":"title","name":"응원 이백 번","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"cheersSent","need":200,"unit":"회","label":"보낸 응원(커피 콕)"}},{"id":"tt_gst001","type":"title","name":"방명록 첫 글","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"guestbookWrites","need":1,"unit":"글","label":"방명록 작성"}},{"id":"tt_gst002","type":"title","name":"방명록 단골","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"guestbookWrites","need":10,"unit":"글","label":"방명록 작성"}},{"id":"tt_gst003","type":"title","name":"방명록 쉰 글","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"guestbookWrites","need":50,"unit":"글","label":"방명록 작성"}},{"id":"tt_gst004","type":"title","name":"방명록 백단","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"guestbookWrites","need":200,"unit":"글","label":"방명록 작성"}},{"id":"tt_vis001","type":"title","name":"미니홈 탐방 입문","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"homeVisits","need":10,"unit":"회","label":"미니홈 방문"}},{"id":"tt_vis002","type":"title","name":"미니홈 산책자","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"homeVisits","need":100,"unit":"회","label":"미니홈 방문"}},{"id":"tt_vis003","type":"title","name":"미니홈 투어러","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"homeVisits","need":500,"unit":"회","label":"미니홈 방문"}},{"id":"tt_vis004","type":"title","name":"미니홈 지도 제작자","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"homeVisits","need":2000,"unit":"회","label":"미니홈 방문"}},{"id":"tt_rev001","type":"title","name":"첫 후기","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"reviews","need":1,"unit":"건","label":"영수증 후기"}},{"id":"tt_rev002","type":"title","name":"후기 다섯","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"reviews","need":5,"unit":"건","label":"영수증 후기"}},{"id":"tt_rev003","type":"title","name":"후기 열","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"reviews","need":10,"unit":"건","label":"영수증 후기"}},{"id":"tt_rev004","type":"title","name":"후기 스무","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"reviews","need":20,"unit":"건","label":"영수증 후기"}},{"id":"tt_rev005","type":"title","name":"후기 백","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"reviews","need":100,"unit":"건","label":"영수증 후기"}},{"id":"tt_rev006","type":"title","name":"후기 이백오십","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"reviews","need":250,"unit":"건","label":"영수증 후기"}},{"id":"tt_rev007","type":"title","name":"후기 오백","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"reviews","need":500,"unit":"건","label":"영수증 후기"}},{"id":"tt_prf001","type":"title","name":"내 상태 한 줄","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"statusSet","need":1,"unit":"회","label":"상태 메시지 설정"}},{"id":"tt_prf002","type":"title","name":"오늘의 기분","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"moodSet","need":1,"unit":"회","label":"기분 설정"}},{"id":"tt_haz001","type":"title","name":"첫 안전 제보","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"hazardReports","need":1,"unit":"건","label":"안전 제보"}},{"id":"tt_haz002","type":"title","name":"안전 제보 다섯","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"hazardReports","need":5,"unit":"건","label":"안전 제보"}},{"id":"tt_haz003","type":"title","name":"안전 제보 스무","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"hazardReports","need":20,"unit":"건","label":"안전 제보"}},{"id":"tt_haz004","type":"title","name":"안전 제보 지킴이","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"hazardReports","need":100,"unit":"건","label":"안전 제보"}},{"id":"tt_rsta001","type":"title","name":"화장실 지도 첫 핀","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"restroomAdds","need":1,"unit":"곳","label":"화장실 등록"}},{"id":"tt_rsta002","type":"title","name":"화장실 등록 다섯","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"restroomAdds","need":5,"unit":"곳","label":"화장실 등록"}},{"id":"tt_rsta003","type":"title","name":"화장실 등록 스무","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"restroomAdds","need":20,"unit":"곳","label":"화장실 등록"}},{"id":"tt_rsta004","type":"title","name":"화장실 지도 완성","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"restroomAdds","need":50,"unit":"곳","label":"화장실 등록"}},{"id":"tt_rstv001","type":"title","name":"첫 교차인증","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"restVerifies","need":1,"unit":"회","label":"화장실 교차인증"}},{"id":"tt_rstv002","type":"title","name":"교차인증 열 번","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"restVerifies","need":10,"unit":"회","label":"화장실 교차인증"}},{"id":"tt_rstv003","type":"title","name":"교차인증 쉰 번","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"restVerifies","need":50,"unit":"회","label":"화장실 교차인증"}},{"id":"tt_rstv004","type":"title","name":"교차인증 이백","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"restVerifies","need":200,"unit":"회","label":"화장실 교차인증"}},{"id":"tt_ful001","type":"title","name":"첫 주유가 제보","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"fuelReports","need":1,"unit":"건","label":"주유가 제보"}},{"id":"tt_ful002","type":"title","name":"주유가 제보 열","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"fuelReports","need":10,"unit":"건","label":"주유가 제보"}},{"id":"tt_ful003","type":"title","name":"주유가 제보 쉰","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"fuelReports","need":50,"unit":"건","label":"주유가 제보"}},{"id":"tt_ful004","type":"title","name":"주유가 레이더","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"fuelReports","need":200,"unit":"건","label":"주유가 제보"}},{"id":"tt_ctr001","type":"title","name":"정비소 첫 후기","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"centerReviews","need":1,"unit":"건","label":"정비소 후기"}},{"id":"tt_ctr002","type":"title","name":"정비소 후기 다섯","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"centerReviews","need":5,"unit":"건","label":"정비소 후기"}},{"id":"tt_ctr003","type":"title","name":"정비소 후기 스무","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"centerReviews","need":20,"unit":"건","label":"정비소 후기"}},{"id":"tt_bkr001","type":"title","name":"첫 바이크 후기","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"bikeReviews","need":1,"unit":"건","label":"바이크 후기"}},{"id":"tt_bkr002","type":"title","name":"바이크 후기 다섯","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"bikeReviews","need":5,"unit":"건","label":"바이크 후기"}},{"id":"tt_bkr003","type":"title","name":"바이크 후기 스무","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"bikeReviews","need":20,"unit":"건","label":"바이크 후기"}},{"id":"tt_rcp001","type":"title","name":"영수증 정리 입문","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"receipts","need":10,"unit":"장","label":"영수증 정리"}},{"id":"tt_rcp002","type":"title","name":"영수증 백 장","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"receipts","need":100,"unit":"장","label":"영수증 정리"}},{"id":"tt_rcp003","type":"title","name":"영수증 오백 장","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"receipts","need":500,"unit":"장","label":"영수증 정리"}},{"id":"tt_exp001","type":"title","name":"가계부 첫 달","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"expenseEntries","need":10,"unit":"건","label":"지출 기록"}},{"id":"tt_exp002","type":"title","name":"지출 기록 백","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"expenseEntries","need":100,"unit":"건","label":"지출 기록"}},{"id":"tt_exp003","type":"title","name":"지출 기록 천","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"expenseEntries","need":1000,"unit":"건","label":"지출 기록"}},{"id":"tt_pin001","type":"title","name":"핀 첫 저장","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"pinsSaved","need":1,"unit":"곳","label":"핀 저장"}},{"id":"tt_pin002","type":"title","name":"핀 열 곳","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"pinsSaved","need":10,"unit":"곳","label":"핀 저장"}},{"id":"tt_pin003","type":"title","name":"핀 쉰 곳","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"pinsSaved","need":50,"unit":"곳","label":"핀 저장"}},{"id":"tt_inv001","type":"title","name":"첫 친구 초대","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"invites","need":1,"unit":"명","label":"친구 초대"}},{"id":"tt_inv002","type":"title","name":"세 명 초대","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"invites","need":3,"unit":"명","label":"친구 초대"}},{"id":"tt_inv003","type":"title","name":"다섯 명 초대","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"invites","need":5,"unit":"명","label":"친구 초대"}},{"id":"tt_inv004","type":"title","name":"열 명 초대","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"invites","need":10,"unit":"명","label":"친구 초대"}},{"id":"tt_stp001","type":"title","name":"천 걸음 산책","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"steps","need":1000,"unit":"걸음","label":"걸음 수"}},{"id":"tt_stp002","type":"title","name":"만 보 라이더","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"steps","need":10000,"unit":"걸음","label":"걸음 수"}},{"id":"tt_stp003","type":"title","name":"십만 보 행군","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"steps","need":100000,"unit":"걸음","label":"걸음 수"}},{"id":"tt_stp004","type":"title","name":"백만 보 전설","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"steps","need":1000000,"unit":"걸음","label":"걸음 수"}},{"id":"tt_dlv001","type":"title","name":"세 건의 설렘","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":3,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv002","type":"title","name":"다섯 번의 벨","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":5,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv003","type":"title","name":"스무 번의 문앞","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":20,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv004","type":"title","name":"서른 건의 리듬","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":30,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv005","type":"title","name":"일흔 번의 인사","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":70,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv006","type":"title","name":"백오십 건의 발자국","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":150,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv007","type":"title","name":"삼백 건의 길","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":300,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv008","type":"title","name":"칠백 건의 노련함","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":700,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv009","type":"title","name":"천오백 건의 달인","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":1500,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv010","type":"title","name":"이천오백 건의 고수","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":2500,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv011","type":"title","name":"삼천오백 건의 전설","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":3500,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv012","type":"title","name":"칠천 건의 신화","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":7000,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv013","type":"title","name":"만오천 건의 대장","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":15000,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv014","type":"title","name":"이만 건의 마스터","rarity":"master","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":20000,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv015","type":"title","name":"삼만 건의 그랜드","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":30000,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv016","type":"title","name":"오만 건의 황제","rarity":"imperial","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":50000,"unit":"건","label":"완료 건수"}},{"id":"tt_dlv017","type":"title","name":"십만 건의 신","rarity":"maximum_black","price":0,"achOnly":true,"honor":{"kind":"deliveries","need":100000,"unit":"건","label":"완료 건수"}},{"id":"tt_buy001","type":"title","name":"산들바람 입문자","rarity":"common","price":150},{"id":"tt_buy002","type":"title","name":"맞바람 라이더","rarity":"advanced","price":400},{"id":"tt_buy003","type":"title","name":"순풍의 동반자","rarity":"rare","price":600},{"id":"tt_buy004","type":"title","name":"강풍 돌파자","rarity":"epic","price":1200},{"id":"tt_buy005","type":"title","name":"태풍의 눈","rarity":"unique","price":1800},{"id":"tt_buy006","type":"title","name":"바람의 지배자","rarity":"legend","price":5000},{"id":"tt_buy007","type":"title","name":"폭풍의 군주","rarity":"mythic","price":15000},{"id":"tt_buy008","type":"title","name":"노을 입문","rarity":"common","price":190},{"id":"tt_buy009","type":"title","name":"황혼 산책자","rarity":"advanced","price":450},{"id":"tt_buy010","type":"title","name":"노을 수집가","rarity":"rare","price":700},{"id":"tt_buy011","type":"title","name":"석양의 길잡이","rarity":"epic","price":1400},{"id":"tt_buy012","type":"title","name":"황금 노을 마스터","rarity":"unique","price":2060},{"id":"tt_buy013","type":"title","name":"노을 제왕","rarity":"legend","price":6000},{"id":"tt_buy014","type":"title","name":"첫 햇살","rarity":"common","price":230},{"id":"tt_buy015","type":"title","name":"일출 산책자","rarity":"advanced","price":500},{"id":"tt_buy016","type":"title","name":"여명의 길잡이","rarity":"rare","price":800},{"id":"tt_buy017","type":"title","name":"일출의 지배자","rarity":"legend","price":7000},{"id":"tt_buy018","type":"title","name":"골목 산책자","rarity":"common","price":250},{"id":"tt_buy019","type":"title","name":"스카이라인 헌터","rarity":"advanced","price":550},{"id":"tt_buy020","type":"title","name":"브리지 크로서","rarity":"rare","price":900},{"id":"tt_buy021","type":"title","name":"야경 수집가","rarity":"epic","price":1600},{"id":"tt_buy022","type":"title","name":"도시의 맥박","rarity":"unique","price":2240},{"id":"tt_buy023","type":"title","name":"메트로폴리스 라이더","rarity":"legend","price":8000},{"id":"tt_buy024","type":"title","name":"카페 탐험 입문","rarity":"common","price":150},{"id":"tt_buy025","type":"title","name":"원두 로드","rarity":"advanced","price":400},{"id":"tt_buy026","type":"title","name":"강변 투어러","rarity":"rare","price":600},{"id":"tt_buy027","type":"title","name":"해안선 라이더","rarity":"epic","price":1700},{"id":"tt_buy028","type":"title","name":"산악 투어러","rarity":"unique","price":2500},{"id":"tt_buy029","type":"title","name":"국토 종주자","rarity":"legend","price":5000},{"id":"tt_buy030","type":"title","name":"전국 일주 마스터","rarity":"mythic","price":17000},{"id":"tt_buy031","type":"title","name":"공구 한 벌","rarity":"common","price":190},{"id":"tt_buy032","type":"title","name":"오일 체커","rarity":"advanced","price":450},{"id":"tt_buy033","type":"title","name":"셀프 정비 입문","rarity":"rare","price":700},{"id":"tt_buy034","type":"title","name":"개러지 크루","rarity":"epic","price":1200},{"id":"tt_buy035","type":"title","name":"엔진의 목소리","rarity":"unique","price":1800},{"id":"tt_buy036","type":"title","name":"정비의 신","rarity":"legend","price":6000},{"id":"tt_buy037","type":"title","name":"헬멧 마스터","rarity":"common","price":230},{"id":"tt_buy038","type":"title","name":"반사조끼의 달인","rarity":"advanced","price":500},{"id":"tt_buy039","type":"title","name":"방어운전 입문","rarity":"rare","price":800},{"id":"tt_buy040","type":"title","name":"안전거리 수호자","rarity":"epic","price":1400},{"id":"tt_buy041","type":"title","name":"무사고 전도사","rarity":"unique","price":2060},{"id":"tt_buy042","type":"title","name":"세이프티 캡틴","rarity":"legend","price":7000},{"id":"tt_buy043","type":"title","name":"주말 탐험가","rarity":"common","price":250},{"id":"tt_buy044","type":"title","name":"주말 투어클럽","rarity":"advanced","price":550},{"id":"tt_buy045","type":"title","name":"주말 로드클럽","rarity":"rare","price":900},{"id":"tt_buy046","type":"title","name":"주말 프론티어","rarity":"epic","price":1600},{"id":"tt_buy047","type":"title","name":"주말 오너","rarity":"legend","price":8000},{"id":"tt_buy048","type":"title","name":"크루 새내기","rarity":"common","price":150},{"id":"tt_buy049","type":"title","name":"크루 메신저","rarity":"advanced","price":400},{"id":"tt_buy050","type":"title","name":"크루 리더","rarity":"rare","price":600},{"id":"tt_buy051","type":"title","name":"크루 마스터","rarity":"epic","price":1700},{"id":"tt_buy052","type":"title","name":"동호회 설립자","rarity":"unique","price":2240},{"id":"tt_buy053","type":"title","name":"라이더 연합 대표","rarity":"legend","price":5000},{"id":"tt_buy054","type":"title","name":"출퇴근 라이더","rarity":"common","price":190},{"id":"tt_buy055","type":"title","name":"캠핑 라이더","rarity":"advanced","price":450},{"id":"tt_buy056","type":"title","name":"낚시 라이더","rarity":"advanced","price":500},{"id":"tt_buy057","type":"title","name":"사진 라이더","rarity":"rare","price":700},{"id":"tt_buy058","type":"title","name":"미식 투어러","rarity":"rare","price":800},{"id":"tt_buy059","type":"title","name":"온천 라이더","rarity":"rare","price":900},{"id":"tt_buy060","type":"title","name":"카페 투어러","rarity":"epic","price":1200},{"id":"tt_buy061","type":"title","name":"클래식 러버","rarity":"epic","price":1400},{"id":"tt_buy062","type":"title","name":"미드나잇 클럽","rarity":"epic","price":1600},{"id":"tt_buy063","type":"title","name":"스쿠터 라이버","rarity":"unique","price":2500},{"id":"tt_buy064","type":"title","name":"드라이브 인","rarity":"unique","price":1800},{"id":"tt_buy065","type":"title","name":"로드 트리퍼","rarity":"legend","price":6000},{"id":"tt_buy066","type":"title","name":"헬멧 컬렉터","rarity":"common","price":230},{"id":"tt_buy067","type":"title","name":"장갑 덕후","rarity":"advanced","price":550},{"id":"tt_buy068","type":"title","name":"부츠 스탬퍼","rarity":"advanced","price":400},{"id":"tt_buy069","type":"title","name":"재킷 컬렉터","rarity":"rare","price":600},{"id":"tt_buy070","type":"title","name":"올블랙 스타일리스트","rarity":"epic","price":1700},{"id":"tt_buy071","type":"title","name":"레트로 무드","rarity":"epic","price":1200},{"id":"tt_buy072","type":"title","name":"카모 러너","rarity":"unique","price":2060},{"id":"tt_buy073","type":"title","name":"인터콤 아티스트","rarity":"unique","price":2240},{"id":"tt_buy074","type":"title","name":"길 위의 시인","rarity":"common","price":250},{"id":"tt_buy075","type":"title","name":"바람의 노래","rarity":"common","price":150},{"id":"tt_buy076","type":"title","name":"노을 수필가","rarity":"advanced","price":450},{"id":"tt_buy077","type":"title","name":"도로의 철학자","rarity":"advanced","price":500},{"id":"tt_buy078","type":"title","name":"여유로운 속도","rarity":"rare","price":700},{"id":"tt_buy079","type":"title","name":"내일도 달린다","rarity":"rare","price":800},{"id":"tt_buy080","type":"title","name":"먼 길이 좋다","rarity":"epic","price":1400},{"id":"tt_buy081","type":"title","name":"멈추지 않는 바퀴","rarity":"epic","price":1600},{"id":"tt_buy082","type":"title","name":"길은 나를 기다린다","rarity":"unique","price":2500},{"id":"tt_buy083","type":"title","name":"라이딩은 자유다","rarity":"legend","price":7000},{"id":"tt_buy084","type":"title","name":"서울 라이더","rarity":"advanced","price":400},{"id":"tt_buy085","type":"title","name":"인천 라이더","rarity":"advanced","price":400},{"id":"tt_buy086","type":"title","name":"경기 라이더","rarity":"advanced","price":400},{"id":"tt_buy087","type":"title","name":"강원 라이더","rarity":"advanced","price":400},{"id":"tt_buy088","type":"title","name":"충청 라이더","rarity":"advanced","price":400},{"id":"tt_buy089","type":"title","name":"경상 라이더","rarity":"advanced","price":400},{"id":"tt_buy090","type":"title","name":"전라 라이더","rarity":"advanced","price":400},{"id":"tt_buy091","type":"title","name":"제주 라이더","rarity":"advanced","price":400},{"id":"tt_buy092","type":"title","name":"맥시미 첫 수집","rarity":"common","price":190},{"id":"tt_buy093","type":"title","name":"맥시미 컬렉터","rarity":"advanced","price":550},{"id":"tt_buy094","type":"title","name":"맥시미 큐레이터","rarity":"rare","price":900},{"id":"tt_buy095","type":"title","name":"맥시미 아키비스트","rarity":"epic","price":1700},{"id":"tt_buy096","type":"title","name":"맥시미 애호가","rarity":"unique","price":1800},{"id":"tt_buy097","type":"title","name":"맥시미 마스터","rarity":"legend","price":8000},{"id":"tt_buy098","type":"title","name":"맥시멈 컬렉터","rarity":"mythic","price":20000},{"id":"tt_buy099","type":"title","name":"맥시멈 아카이브","rarity":"master","price":30000},{"id":"tt_buy100","type":"title","name":"맥시멈 레거시","rarity":"imperial","price":85000},{"id":"tt_buy101","type":"title","name":"맥시멈 블랙 오너","rarity":"maximum_black","price":300000},{"id":"tt_buy102","type":"title","name":"맥시멈 라이더 레전드","rarity":"eternal","price":150000},{"id":"tt_buy103","type":"title","name":"천상의 라이더","rarity":"eternal","price":180000},{"id":"tt_buy104","type":"title","name":"맥시멈 블랙 페어","rarity":"maximum_black","price":500000},{"id":"tt_buy105","type":"title","name":"이터널 파운더","rarity":"maximum_black","price":300000},{"id":"tt_buy106","type":"title","name":"벚꽃 에디션","rarity":"rare","price":15000,"season":{"code":"v43108_season","label":"계절·명절 한정","endsAt":"2027-12-31T14:59:59Z"}},{"id":"tt_buy107","type":"title","name":"장마 에디션","rarity":"rare","price":15000,"season":{"code":"v43108_season","label":"계절·명절 한정","endsAt":"2027-12-31T14:59:59Z"}},{"id":"tt_buy108","type":"title","name":"한여름 에디션","rarity":"epic","price":15000,"season":{"code":"v43108_season","label":"계절·명절 한정","endsAt":"2027-12-31T14:59:59Z"}},{"id":"tt_buy109","type":"title","name":"단풍 에디션","rarity":"epic","price":15000,"season":{"code":"v43108_season","label":"계절·명절 한정","endsAt":"2027-12-31T14:59:59Z"}},{"id":"tt_buy110","type":"title","name":"첫눈 에디션","rarity":"epic","price":15000,"season":{"code":"v43108_season","label":"계절·명절 한정","endsAt":"2027-12-31T14:59:59Z"}},{"id":"tt_buy111","type":"title","name":"송년 에디션","rarity":"legend","price":15000,"season":{"code":"v43108_season","label":"계절·명절 한정","endsAt":"2027-12-31T14:59:59Z"}},{"id":"tt_buy112","type":"title","name":"새해 첫 라이딩","rarity":"legend","price":15000,"season":{"code":"v43108_season","label":"계절·명절 한정","endsAt":"2027-12-31T14:59:59Z"}},{"id":"tt_buy113","type":"title","name":"계절의 지배자","rarity":"mythic","price":15000,"season":{"code":"v43108_season","label":"계절·명절 한정","endsAt":"2027-12-31T14:59:59Z"}}];
const MK_TITLES_108_TOTKM=[{"id":"tt_totkm01","type":"title","name":"첫 백 킬로 총운행","rarity":"common","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":100,"unit":"km","label":"총 운행 거리(전 모드 합산)"}},{"id":"tt_totkm02","type":"title","name":"오백 킬로 총운행","rarity":"advanced","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":500,"unit":"km","label":"총 운행 거리(전 모드 합산)"}},{"id":"tt_totkm03","type":"title","name":"천 킬로 총운행","rarity":"rare","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":1000,"unit":"km","label":"총 운행 거리(전 모드 합산)"}},{"id":"tt_totkm04","type":"title","name":"오천 킬로 총운행","rarity":"epic","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":5000,"unit":"km","label":"총 운행 거리(전 모드 합산)"}},{"id":"tt_totkm05","type":"title","name":"만 킬로 총운행","rarity":"unique","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":10000,"unit":"km","label":"총 운행 거리(전 모드 합산)"}},{"id":"tt_totkm06","type":"title","name":"삼만 킬로 총운행","rarity":"legend","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":30000,"unit":"km","label":"총 운행 거리(전 모드 합산)"}},{"id":"tt_totkm07","type":"title","name":"오만 킬로 총운행","rarity":"mythic","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":50000,"unit":"km","label":"총 운행 거리(전 모드 합산)"}},{"id":"tt_totkm08","type":"title","name":"십만 킬로 총운행","rarity":"grand","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":100000,"unit":"km","label":"총 운행 거리(전 모드 합산)"}},{"id":"tt_totkm09","type":"title","name":"이십만 킬로 총운행","rarity":"eternal","price":0,"achOnly":true,"honor":{"kind":"totalAllKm","need":200000,"unit":"km","label":"총 운행 거리(전 모드 합산)"}}];
const MK_ITEMS_EV_WAVE1=[{"id":"mk_evb_delivery_dual_48v_500w","type":"bike","name":"배달 특화 듀얼 E-바이크 · 48V 15·20Ah 500W","rarity":"epic","price":2235,"gearTier":4},{"id":"mk_evb_delivery_highpower_48v_850w","type":"bike","name":"배달용 고출력 E-바이크 · 48V 10·20Ah 850W","rarity":"epic","price":1705,"gearTier":4},{"id":"mk_evb_delivery_pro_48v_500w","type":"bike","name":"배달 특화 E-바이크 · 48V 15·20·25Ah 500W","rarity":"epic","price":1810,"gearTier":4},{"id":"mk_evb_city_24","type":"bike","name":"24인치 시티 E-바이크","rarity":"unique","price":2585,"gearTier":5},{"id":"mk_evm_swap_6_8kw_90kmh","type":"bike","name":"교환형 전기이륜 · 6.8kW 90km/h (BSS)","rarity":"legend","price":5055,"gearTier":6},{"id":"mk_evm_swap_95kmh_140km","type":"bike","name":"교환형 전기이륜 · 95km/h 140km","rarity":"unique","price":4800,"gearTier":5},{"id":"mk_evk_kick_36v_450w_70km","type":"bike","name":"전동 킥보드 · 36V 450W 70km","rarity":"epic","price":2180,"gearTier":4},{"id":"mk_evb_midmotor_48v_19_6ah_500w","type":"bike","name":"미드모터 E-바이크 · 48V 19.6Ah 500W","rarity":"unique","price":2775,"gearTier":5},{"id":"mk_evb_longrange_48v_20ah_160km","type":"bike","name":"장거리 E-바이크 · 48V 20Ah 500W 160km","rarity":"unique","price":2750,"gearTier":5},{"id":"mk_evb_cargo_trike_16","type":"bike","name":"16인치 삼륜 카고 E-바이크","rarity":"epic","price":2415,"gearTier":4},{"id":"mk_evb_delivery_touring_48v_20ah","type":"bike","name":"배달·투어링 E-바이크 · 48V 20Ah","rarity":"unique","price":2685,"gearTier":5},{"id":"mk_evb_emtb_26","type":"bike","name":"26인치 E-MTB","rarity":"epic","price":2190,"gearTier":4},{"id":"mk_evb_folding_16_2","type":"bike","name":"샌드 화이트 16인치 접이식 E-바이크","rarity":"epic","price":2190,"gearTier":4},{"id":"mk_evb_light_folding_36v_460w","type":"bike","name":"경량 접이식 E-바이크 · 36V 5.2Ah 460W","rarity":"epic","price":1330,"gearTier":4},{"id":"mk_evb_fatbike_48v_20ah_500w","type":"bike","name":"팻바이크 E-바이크 · 48V 20Ah 500W","rarity":"epic","price":2485,"gearTier":4},{"id":"mk_evb_trike_48v_10ah","type":"bike","name":"삼륜 E-바이크 · 48V 10Ah","rarity":"epic","price":1995,"gearTier":4},{"id":"mk_evb_fatbike_48v_25ah_1000w","type":"bike","name":"자토바이 E-바이크 · 48V 25Ah 1000W","rarity":"unique","price":2585,"gearTier":5},{"id":"mk_evb_emtb_light_250w_750wh","type":"bike","name":"라이트 E-MTB · 250W 750Wh","rarity":"unique","price":3790,"gearTier":5},{"id":"mk_evk_kick_700w_45_55km","type":"bike","name":"전동 킥보드 · 700W 45~55km","rarity":"epic","price":1680,"gearTier":4},{"id":"mk_evk_kick_36v_10_4ah_8in","type":"bike","name":"전동 킥보드 · 36V 10.4Ah 8인치","rarity":"rare","price":1130,"gearTier":3},{"id":"mk_evm_swap_105kmh_150km","type":"bike","name":"교환형 전기이륜 · 105km/h 150km","rarity":"legend","price":5360,"gearTier":6},{"id":"mk_evm_swap_scooter","type":"bike","name":"교환형 전기이륜 · 스쿠터","rarity":"unique","price":4365,"gearTier":5},{"id":"mk_evm_swap_std","type":"bike","name":"교환형 전기이륜","rarity":"unique","price":4655,"gearTier":5},{"id":"mk_evm_swap_elution","type":"bike","name":"교환형 전기이륜 · 이루션","rarity":"unique","price":4295,"gearTier":5},{"id":"mk_evp_battery_aux_48v","type":"evpart","name":"보조 배터리 팩 · 48V (E-바이크용)","rarity":"rare","price":1150,"gearTier":3},{"id":"mk_evp_charger_54v3a","type":"evpart","name":"E-바이크 충전기 · 54V 3A","rarity":"advanced","price":365,"gearTier":2},{"id":"mk_evp_brake_hydraulic_lever","type":"evpart","name":"유압 브레이크 레버 · 좌/우","rarity":"advanced","price":365,"gearTier":2},{"id":"mk_evp_brake_pad_disc","type":"evpart","name":"디스크 브레이크 패드 · 세미메탈릭","rarity":"common","price":130,"gearTier":1},{"id":"mk_evp_tire_ebike_multi","type":"evpart","name":"E-바이크 타이어 · 20×2.40 / 24×4.0 / 20×4.0","rarity":"common","price":215,"gearTier":1},{"id":"mk_evp_tire_kick_multi","type":"evpart","name":"전동킥보드 타이어 · 10×3.00-6 / 10×2.50 / 8.5인치","rarity":"common","price":150,"gearTier":1},{"id":"mk_evp_chain_crank_bb_set","type":"evpart","name":"E-바이크 체인·크랭크·바텀브라켓 세트","rarity":"common","price":220,"gearTier":1},{"id":"mk_evp_controller_48v","type":"evpart","name":"E-바이크 컨트롤러 · 48V","rarity":"advanced","price":490,"gearTier":2},{"id":"mk_evp_display_lcd","type":"evpart","name":"LCD 디스플레이 계기판 · E-바이크용","rarity":"advanced","price":330,"gearTier":2},{"id":"mk_evp_sensor_speed","type":"evpart","name":"스피드 센서 · E-바이크용","rarity":"common","price":210,"gearTier":1},{"id":"mk_evp_motor_mid_48v500w_kit","type":"evpart","name":"미드드라이브 모터 키트 · 48V 500W (배터리·충전기 포함)","rarity":"epic","price":2390,"gearTier":4},{"id":"mk_evp_wheel_motor_set","type":"evpart","name":"모터 휠 세트 · E-바이크용","rarity":"rare","price":905,"gearTier":3},{"id":"mk_evp_light_head_usb_high","type":"evpart","name":"고휘도 USB LED 전조등","rarity":"advanced","price":415,"gearTier":2},{"id":"mk_evp_light_head_tail_set","type":"evpart","name":"USB LED 전조등·후미등 세트","rarity":"common","price":220,"gearTier":1},{"id":"mk_evp_signal_rear_set","type":"evpart","name":"LED 방향지시등 · 후면 세트","rarity":"advanced","price":415,"gearTier":2},{"id":"mk_evp_lock_folding_chain_90","type":"evpart","name":"접이식 강철 체인락 · 90cm (최고등급)","rarity":"rare","price":660,"gearTier":3},{"id":"mk_evp_chain_7_8speed_set","type":"evpart","name":"7·8단 체인·변속 레버·가드 세트","rarity":"common","price":200,"gearTier":1},{"id":"mk_evp_mount_handlebar_pro","type":"mount","name":"핸들바 스마트폰 거치대 · 진동방지 마운트","rarity":"advanced","price":400,"gearTier":2},{"id":"mk_evp_mount_topbridge_quickgrip","type":"mount","name":"탑브릿지 스마트폰 거치대 · 퀵그립","rarity":"advanced","price":405,"gearTier":2},{"id":"mk_evp_battery_800wh_integrated","type":"evpart","name":"일체형 리튬 배터리 · 800Wh","rarity":"epic","price":2155,"gearTier":4},{"id":"mk_evp_motor_system_cx_kit","type":"evpart","name":"미드드라이브 모터 시스템 키트 · CX급","rarity":"epic","price":1880,"gearTier":4},{"id":"mk_evp_battery_545wh_frame","type":"evpart","name":"프레임 마운트 배터리 · 545Wh","rarity":"epic","price":1790,"gearTier":4},{"id":"mk_evp_lock_alarm_smart","type":"evpart","name":"무선 경보기 잠금장치 · 스마트 관절락","rarity":"common","price":295,"gearTier":1},{"id":"mk_evp_light_tail_smartbrake","type":"evpart","name":"스마트 브레이크 후미등","rarity":"common","price":200,"gearTier":1},{"id":"mk_evbt_delivery_4way_16h","type":"bluetooth","name":"딜리버리 라이더 인터콤 · 4자 통화·16시간","rarity":"advanced","price":330,"gearTier":2},{"id":"mk_evbt_camera_mesh","type":"bluetooth","name":"메시 인터콤 · 4K 카메라 옵션","rarity":"rare","price":920,"gearTier":3},{"id":"mk_evbt_premium_mesh_ipx7","type":"bluetooth","name":"프리미엄 메시 인터콤 · IPX7","rarity":"epic","price":1200,"gearTier":4},{"id":"mk_evbt_value_2way_13h","type":"bluetooth","name":"가성비 2인 인터콤 · 13시간","rarity":"advanced","price":490,"gearTier":2},{"id":"mk_eveye_cycle_sport_asianfit","type":"eyewear","name":"사이클 스포츠 선글라스 · 아시안핏","rarity":"rare","price":670,"gearTier":3},{"id":"mk_eveye_aero_cycle","type":"eyewear","name":"에어로 사이클 고글·선글라스","rarity":"rare","price":600,"gearTier":3},{"id":"mk_eveye_mtb_polarized_mirror","type":"eyewear","name":"MTB 스포츠 고글 · 편광 미러","rarity":"advanced","price":490,"gearTier":2},{"id":"mk_eveye_trail_sport","type":"eyewear","name":"트레일 스포츠 고글","rarity":"advanced","price":525,"gearTier":2},{"id":"mk_evh_fullface_entry_visor","type":"helmet","name":"엔트리 풀페이스 헬멧 · 선바이저","rarity":"advanced","price":500,"gearTier":2},{"id":"mk_evh_openface_classic","type":"helmet","name":"클래식 오픈페이스 헬멧","rarity":"advanced","price":320,"gearTier":2},{"id":"mk_evh_modular_carbon","type":"helmet","name":"카본 모듈러 헬멧","rarity":"epic","price":1265,"gearTier":4},{"id":"mk_evh_smart_intercom_builtin","type":"helmet","name":"인터콤 일체형 스마트 헬멧","rarity":"epic","price":1715,"gearTier":4},{"id":"mk_evh_cycle_road_city","type":"helmet","name":"로드·시티 사이클 헬멧","rarity":"advanced","price":350,"gearTier":2},{"id":"mk_evh_openface_delivery_small","type":"helmet","name":"배달용 경량 오픈페이스 헬멧 · 소형 사이즈","rarity":"common","price":245,"gearTier":1},{"id":"mk_eva_jacket_waterproof_touring","type":"jacket","name":"방수 투어링 재킷 · 3레이어","rarity":"rare","price":1015,"gearTier":3},{"id":"mk_eva_jacket_heated_inner","type":"jacket","name":"열선 이너 조끼·재킷","rarity":"advanced","price":525,"gearTier":2},{"id":"mk_eva_jacket_rain_suit","type":"jacket","name":"방수 레인 팬츠·상하 세트","rarity":"advanced","price":410,"gearTier":2},{"id":"mk_eva_jacket_winter_jumpsuit","type":"jacket","name":"일체형 방한 우주복","rarity":"advanced","price":335,"gearTier":2},{"id":"mk_eva_gloves_winter_protect","type":"gloves","name":"방한 윈터 라이딩 장갑 · 프로텍트","rarity":"advanced","price":390,"gearTier":2},{"id":"mk_eva_pants_winter_over","type":"pants","name":"방한 오버팬츠 · 방수 투어링","rarity":"advanced","price":575,"gearTier":2},{"id":"mk_eva_pants_waterproof_over","type":"pants","name":"방수 오버팬츠 · 투어링","rarity":"rare","price":905,"gearTier":3},{"id":"mk_eva_boots_waterproof_touring","type":"shoes","name":"모토 라이딩 부츠 · 투어링·레이싱","rarity":"epic","price":1380,"gearTier":4},{"id":"mk_evbag_magnetic_30_86l","type":"box","name":"자석 개폐 배달가방 · 30~86L","rarity":"common","price":285,"gearTier":1},{"id":"mk_evbag_light_large_31_100l","type":"box","name":"경량 대용량 배달가방 · 31~100L","rarity":"advanced","price":300,"gearTier":2},{"id":"mk_evbag_flat_insulated_25_80l","type":"box","name":"평면형·보온 배달가방 · 25~80L","rarity":"advanced","price":325,"gearTier":2}];
const MK_ITEMS_GEAR60=[{"id":"mk_gr001","type":"mount","name":"핸들바 폰 거치대 · 입문","rarity":"common","price":300},{"id":"mk_gr002","type":"mount","name":"핸들바 폰 거치대 · 스탠다드","rarity":"common","price":180},{"id":"mk_gr003","type":"mount","name":"핸들바 폰 거치대 · 프로","rarity":"advanced","price":415},{"id":"mk_gr004","type":"mount","name":"핸들바 폰 거치대 · 프리미엄","rarity":"advanced","price":440},{"id":"mk_gr005","type":"mount","name":"핸들바 폰 거치대 · 마스터","rarity":"common","price":275},{"id":"mk_gr006","type":"evpart","name":"윈드스크린 · 입문","rarity":"common","price":260},{"id":"mk_gr007","type":"evpart","name":"윈드스크린 · 스탠다드","rarity":"common","price":315},{"id":"mk_gr008","type":"evpart","name":"윈드스크린 · 프로","rarity":"advanced","price":430},{"id":"mk_gr009","type":"evpart","name":"윈드스크린 · 프리미엄","rarity":"advanced","price":530},{"id":"mk_gr010","type":"evpart","name":"윈드스크린 · 마스터","rarity":"rare","price":795},{"id":"mk_gr011","type":"evpart","name":"컴포트 시트 · 입문","rarity":"common","price":305},{"id":"mk_gr012","type":"evpart","name":"캐리어 랙 · 입문","rarity":"advanced","price":450},{"id":"mk_gr013","type":"evpart","name":"컴포트 시트 · 스탠다드","rarity":"rare","price":755},{"id":"mk_gr014","type":"evpart","name":"엔진 가드 · 입문","rarity":"rare","price":730},{"id":"mk_gr015","type":"evpart","name":"핸드가드 · 입문","rarity":"advanced","price":525},{"id":"mk_gr016","type":"evpart","name":"프레임 슬라이더 · 입문","rarity":"advanced","price":415},{"id":"mk_gr017","type":"evpart","name":"라운드 미러 · 입문","rarity":"common","price":280},{"id":"mk_gr018","type":"evpart","name":"기어 인디케이터 · 입문","rarity":"advanced","price":480},{"id":"mk_gr019","type":"box","name":"탑박스 · 입문","rarity":"advanced","price":480},{"id":"mk_gr020","type":"box","name":"배달 가방 · 스탠다드","rarity":"common","price":350},{"id":"mk_gr021","type":"evpart","name":"열선 그립 · 입문","rarity":"common","price":375},{"id":"mk_gr022","type":"evpart","name":"투채널 블랙박스 · 입문","rarity":"advanced","price":550},{"id":"mk_gr023","type":"evpart","name":"슬립온 머플러 · 입문","rarity":"epic","price":1845},{"id":"mk_gr024","type":"evpart","name":"슬립온 머플러 · 스탠다드","rarity":"epic","price":3860},{"id":"mk_gr025","type":"jacket","name":"라이딩 재킷 · 입문","rarity":"rare","price":805},{"id":"mk_gr026","type":"jacket","name":"라이딩 재킷 · 스탠다드","rarity":"rare","price":955},{"id":"mk_gr027","type":"jacket","name":"라이딩 재킷 · 프로","rarity":"rare","price":920},{"id":"mk_gr028","type":"jacket","name":"라이딩 재킷 · 프리미엄","rarity":"rare","price":830},{"id":"mk_gr029","type":"jacket","name":"라이딩 재킷 · 마스터","rarity":"rare","price":1015},{"id":"mk_gr030","type":"jacket","name":"라이딩 재킷 · 플래그십","rarity":"epic","price":1640},{"id":"mk_gr031","type":"jacket","name":"라이딩 재킷 · 통기 에디션","rarity":"rare","price":735},{"id":"mk_gr032","type":"jacket","name":"라이딩 재킷 · 방수 에디션","rarity":"rare","price":750},{"id":"mk_gr033","type":"jacket","name":"라이딩 재킷 · 보온 에디션","rarity":"rare","price":870},{"id":"mk_gr034","type":"jacket","name":"라이딩 재킷 · 경량 에디션","rarity":"rare","price":1060},{"id":"mk_gr035","type":"jacket","name":"라이딩 재킷 · 터프 에디션","rarity":"rare","price":970},{"id":"mk_gr036","type":"gloves","name":"라이딩 장갑 · 입문","rarity":"advanced","price":515},{"id":"mk_gr037","type":"gloves","name":"라이딩 장갑 · 스탠다드","rarity":"rare","price":600},{"id":"mk_gr038","type":"gloves","name":"라이딩 장갑 · 프로","rarity":"advanced","price":405},{"id":"mk_gr039","type":"gloves","name":"라이딩 장갑 · 프리미엄","rarity":"rare","price":770},{"id":"mk_gr040","type":"shoes","name":"라이딩 부츠 · 입문","rarity":"rare","price":800},{"id":"mk_gr041","type":"shoes","name":"라이딩 부츠 · 스탠다드","rarity":"rare","price":710},{"id":"mk_gr042","type":"shoes","name":"라이딩 부츠 · 프로","rarity":"rare","price":970},{"id":"mk_gr043","type":"gloves","name":"방한 토시 · 입문","rarity":"common","price":180},{"id":"mk_gr044","type":"helmet","name":"오픈페이스 헬멧 · 입문","rarity":"advanced","price":500},{"id":"mk_gr045","type":"helmet","name":"오픈페이스 헬멧 · 스탠다드","rarity":"advanced","price":575},{"id":"mk_gr046","type":"helmet","name":"오픈페이스 헬멧 · 프로","rarity":"rare","price":820},{"id":"mk_gr047","type":"helmet","name":"오픈페이스 헬멧 · 프리미엄","rarity":"rare","price":1155},{"id":"mk_gr048","type":"helmet","name":"오픈페이스 헬멧 · 마스터","rarity":"epic","price":1330},{"id":"mk_gr049","type":"helmet","name":"오픈페이스 헬멧 · 플래그십","rarity":"epic","price":1395},{"id":"mk_gr050","type":"helmet","name":"오픈페이스 헬멧 · 통기 에디션","rarity":"epic","price":1630},{"id":"mk_gr051","type":"helmet","name":"오픈페이스 헬멧 · 방수 에디션","rarity":"epic","price":1265},{"id":"mk_gr052","type":"eyewear","name":"라이딩 고글 · 입문","rarity":"common","price":160},{"id":"mk_gr053","type":"bluetooth","name":"블루투스 인터콤 · 입문","rarity":"rare","price":720},{"id":"mk_gr054","type":"bluetooth","name":"블루투스 인터콤 · 스탠다드","rarity":"rare","price":1045},{"id":"mk_gr055","type":"bluetooth","name":"블루투스 인터콤 · 프로","rarity":"rare","price":1130},{"id":"mk_gr056","type":"bluetooth","name":"블루투스 인터콤 · 프리미엄","rarity":"epic","price":1200},{"id":"mk_gr057","type":"bluetooth","name":"블루투스 인터콤 · 마스터","rarity":"advanced","price":545},{"id":"mk_gr058","type":"gloves","name":"방한 넥워머 · 스탠다드","rarity":"common","price":120},{"id":"mk_gr059","type":"gloves","name":"방한 토시 · 프로","rarity":"common","price":160},{"id":"mk_gr060","type":"evpart","name":"휠 림 데칼 · 입문","rarity":"common","price":120}];


export const FX_GROUND_LEVELS=[
  {lvl:1,key:"ember",label:"잔불",rarity:"common",rarityLabel:"일반",price:240,desc:"작은 불씨 링이 바닥을 은은하게 이글거린다"},
  {lvl:2,key:"flame",label:"플레임",rarity:"rare",rarityLabel:"레어",price:780,desc:"두 겹 회전 불꽃 링 + 튀는 불티"},
  {lvl:3,key:"blaze",label:"블레이즈",rarity:"epic",rarityLabel:"에픽",price:1500,desc:"세 겹 대형 화염 링이 힘차게 타오른다"},
  {lvl:4,key:"inferno",label:"인페르노",rarity:"mythic",rarityLabel:"신화",price:15000,desc:"네 겹 인페르노 링 — 거대 회전 화염 + 불티 폭풍"}
];
export const FX_GROUND_COLORS=[
  {key:"red",label:"인페르노 레드",short:"레드"},
  {key:"blue",label:"청염 블루",short:"블루"},
  {key:"violet",label:"네온 바이올렛",short:"바이올렛"},
  {key:"gold",label:"골드 엠퍼러",short:"골드"}
];
export const FX_GROUND_WIDTHS={1:"72%",2:"82%",3:"92%",4:"104%"};
export const FX_GROUND_GLOW={red:"rgba(255,86,34,.55)",blue:"rgba(46,155,255,.55)",violet:"rgba(155,77,255,.55)",gold:"rgba(255,176,0,.55)",emerald:"rgba(16,185,129,.55)",white:"rgba(199,233,255,.62)"};
const FX_GROUND_EXTRA=[
  {id:"fx_ground_blaze_emerald",color:"emerald",colorLabel:"에메랄드",short:"에메랄드",lvl:3},
  {id:"fx_ground_inferno_white",color:"white",colorLabel:"백염 화이트",short:"백염 화이트",lvl:4}
];
const FX_GROUND_ITEMS=(()=>{
  const out=[];
  for(const L of FX_GROUND_LEVELS){for(const C of FX_GROUND_COLORS){
    out.push({id:`fx_ground_${L.key}_${C.key}`,part:"fx",fxColor:C.key,fxLvl:L.lvl,fxColorLabel:C.label,
      type:"effect",name:`${L.label} 링 · ${C.short}`,rarity:L.rarity,rarityLabel:L.rarityLabel,price:L.price,
      desc:`${C.label} ${L.label} — ${L.desc}`});
  }}
  for(const X of FX_GROUND_EXTRA){const L=FX_GROUND_LEVELS.find((v)=>v.lvl===X.lvl);
    out.push({id:X.id,part:"fx",fxColor:X.color,fxLvl:X.lvl,fxColorLabel:X.colorLabel,
      type:"effect",name:`${L.label} 링 · ${X.short}`,rarity:L.rarity,rarityLabel:L.rarityLabel,price:L.price,
      desc:`${X.colorLabel} ${L.label} — ${L.desc}`});
  }
  return out;
})();
export const ECON_ITEMS=[{id:"bd_classic",type:"border",name:"\ud074\ub798\uc2dd \ube14\ub799",rarity:"common",price:0,default:true},{id:"tt_rookie",type:"title",name:"\uc2e0\uc785 \ub77c\uc774\ub354",rarity:"common",price:0,default:true},{id:"bb_standard",type:"bubble",name:"\uc2a4\ud0e0\ub2e4\ub4dc \ub2e4\ud06c",rarity:"common",price:0,default:true},{id:"sk_deepblack",type:"skin",name:"\ub525 \ube14\ub799",rarity:"common",price:0,default:true},{id:"bd_silver",type:"border",name:"\uc2e4\ubc84 \ub9c1",rarity:"common",price:150},{id:"bd_carbon_gray",type:"border",name:"\uce74\ubcf8 \uadf8\ub808\uc774",rarity:"common",price:190},{id:"bd_emerald_shield",type:"border",name:"\uc5d0\uba54\ub784\ub4dc \uc274\ub4dc",rarity:"common",price:230},{id:"bd_gold_neon",type:"border",name:"\uace8\ub4dc \ub124\uc628",rarity:"rare",price:600},{id:"bd_carbon_red",type:"border",name:"\uce74\ubcf8 \ub808\ub4dc",rarity:"rare",price:700},{id:"bd_bolt_pulse",type:"border",name:"\ubc88\uac1c \ud384\uc2a4",rarity:"rare",price:850},{id:"bd_aurora",type:"border",name:"\uc624\ub85c\ub77c \ub9c1",rarity:"unique",price:1800},{id:"bd_holo_vip",type:"border",name:"\ud640\ub85c\uadf8\ub7a8 VIP \ub9c1",rarity:"unique",price:2060},{id:"bd_royal_crown",type:"border",name:"\ub85c\uc5f4 \ud06c\ub77c\uc6b4 \ub9c1",rarity:"unique",price:2500},{id:"bd_gold_crown",type:"border",name:"\uace8\ub4dc \ud06c\ub77c\uc6b4 \ub9c1",rarity:"legend",price:5000,ach:"att30"},{id:"bd_night_legend",type:"border",name:"\uc57c\uac04 \ub808\uc804\ub4dc \ub9c1",rarity:"legend",price:5000,ach:"att100"},{id:"bd_blackhole",type:"border",name:"\ube14\ub799\ud640 \uace8\ub4dc \uc624\ub77c \ub9c1",rarity:"mythic",price:15000,ach:"att365"},{id:"bb_deep_carbon",type:"bubble",name:"\ub525 \uce74\ubcf8",rarity:"common",price:170},{id:"bb_steel_gray",type:"bubble",name:"\uc2a4\ud2f8 \uadf8\ub808\uc774",rarity:"common",price:210},{id:"bb_gold_line",type:"bubble",name:"\uace8\ub4dc \ub77c\uc778",rarity:"rare",price:625},{id:"bb_emerald_wave",type:"bubble",name:"\uc5d0\uba54\ub784\ub4dc \uc6e8\uc774\ube0c",rarity:"rare",price:725},{id:"bb_aurora_teal",type:"bubble",name:"\uc624\ub85c\ub77c \ud2f8",rarity:"rare",price:800},{id:"bb_mat_gold",type:"bubble",name:"\ub9e4\ud2b8 \uace8\ub4dc",rarity:"unique",price:1800},{id:"bb_midnight_blue",type:"bubble",name:"\ubbf8\ub4dc\ub098\uc787 \ube14\ub8e8",rarity:"unique",price:2060},{id:"bb_neon_violet",type:"bubble",name:"\ub124\uc628 \ubc14\uc774\uc62c\ub81b",rarity:"unique",price:2240},{id:"bb_holo_vip",type:"bubble",name:"\ud640\ub85c\uadf8\ub7a8 VIP \ub9d0\ud48d\uc120",rarity:"legend",price:5000,ach:"att30"},{id:"bb_aurora_prism",type:"bubble",name:"\uc624\ub85c\ub77c \ud504\ub9ac\uc998 \ub9d0\ud48d\uc120",rarity:"mythic",price:15000,ach:"att365"},{id:"tt_road_friend",type:"title",name:"\uae38 \uc704\uc758 \uce5c\uad6c",rarity:"common",price:150},{id:"tt_wind_rider",type:"title",name:"\ubc14\ub78c\uc758 \ub77c\uc774\ub354",rarity:"common",price:190},{id:"tt_gourmet",type:"title",name:"\ub9db\uc9d1 \uac10\ubcc4\uc0ac",rarity:"rare",price:600},{id:"tt_garage_hero",type:"title",name:"\uc815\ube44 \ub2ec\uc778",rarity:"rare",price:750},{id:"tt_neighborhood_sheriff",type:"title",name:"\ub3d9\ub124 \ubcf4\uc548\uad00",rarity:"unique",price:2060},{id:"tt_speed_master",type:"title",name:"\ubb34\uacfc\uc18d \uc7a5\uc778",rarity:"unique",price:2240},{id:"tt_night_legend",type:"title",name:"\uc57c\uac04 \ub808\uc804\ub4dc",rarity:"legend",price:5000,ach:"att100"},{id:"tt_national_top",type:"title",name:"\uc804\uad6d \ud0d1\ub77c\uc774\ub354",rarity:"legend",price:5000,ach:"safekm1000"},{id:"tt_gourmet_king",type:"title",name:"\ub9db\uc9d1 \uc808\ub300\uc790",rarity:"legend",price:5000,ach:"review20"},{id:"tt_max_emperor",type:"title",name:"\ub9e5\uc2dc\uba48 \uc5e0\ud37c\ub7ec",rarity:"mythic",price:15000,ach:"att365"},{id:"sk_midnight",type:"skin",name:"\ubbf8\ub4dc\ub098\uc787",rarity:"common",price:170},{id:"sk_sunset",type:"skin",name:"\uc120\uc14b \uae00\ub85c\uc6b0",rarity:"common",price:210},{id:"sk_ocean",type:"skin",name:"\uc624\uc158 \ube14\ub8e8",rarity:"rare",price:600},{id:"sk_neon_city",type:"skin",name:"\ub124\uc628 \uc2dc\ud2f0",rarity:"rare",price:850},{id:"sk_gold_luxe",type:"skin",name:"\uace8\ub4dc \ub7ed\uc154\ub9ac",rarity:"unique",price:1800},{id:"sk_aurora",type:"skin",name:"\uc624\ub85c\ub77c",rarity:"unique",price:2500},{id:"sk_cyber_night",type:"skin",name:"\uc0ac\uc774\ubc84 \ub098\uc774\ud2b8",rarity:"legend",price:5000,ach:"att30"},{id:"sk_galaxy",type:"skin",name:"\uac24\ub7ed\uc2dc",rarity:"mythic",price:15000,ach:"att365"},{"id":"bd_carbon_black","type":"border","name":"카본 블랙","rarity":"common","price":170},{"id":"bd_mat_titanium","type":"border","name":"매트 티타늄","rarity":"common","price":210},{"id":"bd_chrome_metal","type":"border","name":"크롬 메탈","rarity":"rare","price":675},{"id":"bd_neon_gold","type":"border","name":"네온 골드","rarity":"rare","price":825},{"id":"bd_blue_pulse","type":"border","name":"블루 펄스","rarity":"rare","price":775},{"id":"bd_night_reflect","type":"border","name":"야간 반사 링","rarity":"unique","price":2060},{"id":"bd_ice_blue","type":"border","name":"아이스 블루 링","rarity":"unique","price":1980},{"id":"bd_stealth_black","type":"border","name":"스텔스 블랙 링","rarity":"unique","price":2240},{"id":"bd_gold_phoenix","type":"border","name":"골드 피닉스 링","rarity":"legend","price":5000},{"id":"bb_carbon_dark","type":"bubble","name":"카본 다크","rarity":"common","price":190},{"id":"bb_titanium","type":"bubble","name":"티타늄 그레이","rarity":"common","price":210},{"id":"bb_blue_pulse","type":"bubble","name":"블루 펄스","rarity":"rare","price":725},{"id":"bb_glass_white","type":"bubble","name":"글래스 화이트","rarity":"rare","price":800},{"id":"bb_sunset_gold","type":"bubble","name":"선셋 골드","rarity":"unique","price":1890},{"id":"tt_night_ace","type":"title","name":"야간 에이스","rarity":"rare","price":600},{"id":"tt_dawn_first","type":"title","name":"새벽 첫콜","rarity":"common","price":210},{"id":"tt_safe_master","type":"title","name":"무사고 마스터","rarity":"unique","price":2060},{"id":"tt_rain_warrior","type":"title","name":"빗길 전사","rarity":"rare","price":750},{"id":"tt_peak_king","type":"title","name":"풀피크 제왕","rarity":"legend","price":5000},{"id":"tt_town_veteran","type":"title","name":"우리 동네 터줏대감","rarity":"rare","price":850},{"id":"tt_rain_rider","type":"title","name":"우천 질주 라이더","rarity":"common","price":170},{"id":"tt_late_light","type":"title","name":"밤길 등불","rarity":"rare","price":650},{"id":"tt_gold_hour","type":"title","name":"골든아워 헌터","rarity":"unique","price":2240},{"id":"sk_dark_garage","type":"skin","name":"다크 개러지","rarity":"common","price":210},{"id":"sk_blue_steel","type":"skin","name":"블루 스틸","rarity":"common","price":190},{"id":"sk_seoul_night","type":"skin","name":"서울 야경","rarity":"rare","price":675},{"id":"sk_rain_neon","type":"skin","name":"레인 네온","rarity":"rare","price":850},{"id":"sk_titanium_grid","type":"skin","name":"티타늄 그리드","rarity":"unique","price":1980},{"id":"sk_gold_sunset","type":"skin","name":"골드 선셋","rarity":"unique","price":2240},{"id":"sk_aurora_gold","type":"skin","name":"오로라 골드","rarity":"legend","price":5000},{id:"bdg_att30",type:"badge",name:"30\uc77c \uac1c\uadfc \ubc30\uc9c0",rarity:"legend",price:0,ach:"att30",achOnly:true},{id:"bdg_att100",type:"badge",name:"100\uc77c \uac1c\uadfc \ubc30\uc9c0",rarity:"legend",price:0,ach:"att100",achOnly:true},{id:"bdg_att365",type:"badge",name:"365\uc77c \uc804\uc124 \ubc30\uc9c0",rarity:"mythic",price:0,ach:"att365",achOnly:true},{id:"bdg_review20",type:"badge",name:"\ub9db\uc9d1 \uc808\ub300\uc790 \ubc30\uc9c0",rarity:"legend",price:0,ach:"review20",achOnly:true},{id:"bdg_safegod",type:"badge",name:"\ubb34\uc0ac\uace0\uc758 \uc2e0 \ubc30\uc9c0",rarity:"mythic",price:0,ach:"safekm1000",achOnly:true},
   
  {id:"ef_none",type:"effect",name:"없음",rarity:"common",price:0,default:true},
  {id:"ef_gold_shimmer",type:"effect",name:"골드 쉬머",rarity:"rare",price:900},
  {id:"ef_blue_pulse",type:"effect",name:"블루 펄스",rarity:"rare",price:875},
  {id:"ef_chrome_metal",type:"effect",name:"크롬 메탈",rarity:"unique",price:2150},
  {id:"ef_neon_glow",type:"effect",name:"네온 글로우",rarity:"unique",price:2320},
  {id:"ef_prism",type:"effect",name:"프리즘",rarity:"legend",price:8000},
  {id:"bd_gold_fire_ring",type:"border",name:"골드 파이어 링",rarity:"legend",price:6500},
  {id:"bd_blue_lightning",type:"border",name:"블루 라이트닝",rarity:"unique",price:2150},
  {id:"bd_chrome_holo",type:"border",name:"크롬 홀로그램",rarity:"legend",price:5000},
  {id:"bd_royal_flame",type:"border",name:"로얄 플레임 링",rarity:"unique",price:2240},
  {id:"bd_aurora_glass",type:"border",name:"오로라 글래스 링",rarity:"rare",price:800},
  {id:"bd_black_gold_ink",type:"border",name:"블랙골드 잉크 링",rarity:"rare",price:850},
  {id:"sk_aurora_veil",type:"skin",name:"오로라 커튼",rarity:"unique",price:2410},
  {id:"sk_seoul_skyline",type:"skin",name:"서울 야경",rarity:"legend",price:5000},
  {id:"sk_cyber_rain",type:"skin",name:"사이버 빗길",rarity:"legend",price:5000},
  {id:"sk_neon_horizon",type:"skin",name:"네온 호라이즌",rarity:"unique",price:2150},
  {id:"tt_hanpa_edition",type:"title",name:"한파 에디션",rarity:"rare",price:15000,season:{code:"hanpa",label:"한파 에디션",endsAt:"2027-02-28T14:59:59Z"}},
  {id:"bd_frost_ring",type:"border",name:"한파 프로스트 링",rarity:"unique",price:15000,season:{code:"hanpa",label:"한파 에디션",endsAt:"2027-02-28T14:59:59Z"}},
  {id:"sk_snow_night",type:"skin",name:"눈꽃 밤하늘",rarity:"unique",price:15000,season:{code:"hanpa",label:"한파 에디션",endsAt:"2027-02-28T14:59:59Z"}},
  {id:"tt_seollal_2027",type:"title",name:"설날 한정",rarity:"legend",price:15000,season:{code:"seollal",label:"설날 한정",endsAt:"2027-02-10T14:59:59Z"}},
  {id:"tt_dawn_king",type:"title",name:"새벽 첫콜의 제왕",rarity:"rare",price:0,achOnly:true,timeTitle:true},
  {id:"tt_lunch_hunter",type:"title",name:"런치 피크 헌터",rarity:"rare",price:0,achOnly:true,timeTitle:true},
  {id:"tt_golden_ruler",type:"title",name:"골든아워 지배자",rarity:"unique",price:0,achOnly:true,timeTitle:true},
  {id:"tt_midnight_sprinter",type:"title",name:"심야의 질주자",rarity:"unique",price:0,achOnly:true,timeTitle:true},
  {id:"tt_weekend_warrior",type:"title",name:"주말 풀타임 전사",rarity:"legend",price:0,achOnly:true,timeTitle:true},
  {id:"tt_allday_iron",type:"title",name:"올데이 철인",rarity:"mythic",price:0,achOnly:true,timeTitle:true},
  {id:"tt_wonnyeon",type:"title",name:"한정판 혜택",rarity:"mythic",price:0,achOnly:true,grantOnly:true},
  {id:"ut_alert_siren",type:"utility",name:"커스텀 단속 알림음 · 시리우스",rarity:"common",price:230},
  {id:"ut_alert_bell",type:"utility",name:"커스텀 단속 알림음 · 클래식 벨",rarity:"common",price:230},
  {id:"ut_bg_slot_2",type:"utility",name:"프로필 배경 슬롯 +2",rarity:"rare",price:750},
  {id:"ut_summary_gold",type:"utility",name:"월간 요약 카드 테마 · 골드",rarity:"rare",price:625},
  {id:"ut_summary_graphite",type:"utility",name:"월간 요약 카드 테마 · 그래파이트",rarity:"common",price:250},
{id:"bd_set_goldenhour",type:"border",name:"골든아워 링",rarity:"common",price:210,set:"set_goldenhour"},
{id:"ef_set_goldenhour",type:"effect",name:"골든아워 새틴 글로우",rarity:"common",price:200,set:"set_goldenhour"},
{id:"sk_set_goldenhour",type:"skin",name:"골든아워 스킨",rarity:"common",price:210,set:"set_goldenhour"},
{id:"bb_set_goldenhour",type:"bubble",name:"골든아워 말풍선",rarity:"common",price:200,set:"set_goldenhour"},
{id:"bd_set_bluelightning",type:"border",name:"블루 라이트닝 링",rarity:"rare",price:850,set:"set_bluelightning"},
{id:"ef_set_bluelightning",type:"effect",name:"블루 라이트닝 이펙트",rarity:"rare",price:800,set:"set_bluelightning"},
{id:"sk_set_bluelightning",type:"skin",name:"블루 라이트닝 스킨",rarity:"rare",price:800,set:"set_bluelightning"},
{id:"bb_set_bluelightning",type:"bubble",name:"블루 라이트닝 말풍선",rarity:"rare",price:750,set:"set_bluelightning"},
{id:"bd_set_cyberrain",type:"border",name:"사이버 빗길 링",rarity:"unique",price:2240,set:"set_cyberrain"},
{id:"ef_set_cyberrain",type:"effect",name:"사이버 빗길 이펙트",rarity:"unique",price:2320,set:"set_cyberrain"},
{id:"sk_set_cyberrain",type:"skin",name:"사이버 빗길 스킨",rarity:"unique",price:2240,set:"set_cyberrain"},
{id:"bb_set_cyberrain",type:"bubble",name:"사이버 빗길 말풍선",rarity:"unique",price:2060,set:"set_cyberrain"},
{id:"bd_set_auroranight",type:"border",name:"오로라 나이트 링",rarity:"legend",price:6500,set:"set_auroranight"},
{id:"ef_set_auroranight",type:"effect",name:"오로라 나이트 이펙트",rarity:"legend",price:6500,set:"set_auroranight"},
{id:"sk_set_auroranight",type:"skin",name:"오로라 나이트 스킨",rarity:"legend",price:6500,set:"set_auroranight"},
{id:"bb_set_auroranight",type:"bubble",name:"오로라 나이트 말풍선",rarity:"legend",price:5000,set:"set_auroranight"},
{id:"bd_set_chromeholo",type:"border",name:"크롬 홀로그램 링",rarity:"mythic",price:15000,set:"set_chromeholo"},
{id:"ef_set_chromeholo",type:"effect",name:"크롬 홀로그램 이펙트",rarity:"mythic",price:15000,set:"set_chromeholo"},
{id:"sk_set_chromeholo",type:"skin",name:"크롬 홀로그램 스킨",rarity:"mythic",price:15000,set:"set_chromeholo"},
{id:"bb_set_chromeholo",type:"bubble",name:"크롬 홀로그램 말풍선",rarity:"mythic",price:15000,set:"set_chromeholo"},
{id:"set_goldenhour",type:"set",name:"골든아워 풀세트",rarity:"common",price:690,origPrice:820,setId:"set_goldenhour",setItems:["bd_set_goldenhour","ef_set_goldenhour","sk_set_goldenhour","bb_set_goldenhour"]},
{id:"set_bluelightning",type:"set",name:"블루 라이트닝 풀세트",rarity:"rare",price:2690,origPrice:3200,setId:"set_bluelightning",setItems:["bd_set_bluelightning","ef_set_bluelightning","sk_set_bluelightning","bb_set_bluelightning"]},
{id:"set_cyberrain",type:"set",name:"사이버 빗길 풀세트",rarity:"unique",price:7490,origPrice:8860,setId:"set_cyberrain",setItems:["bd_set_cyberrain","ef_set_cyberrain","sk_set_cyberrain","bb_set_cyberrain"]},
{id:"set_auroranight",type:"set",name:"오로라 나이트 풀세트",rarity:"legend",price:19900,origPrice:24500,setId:"set_auroranight",setItems:["bd_set_auroranight","ef_set_auroranight","sk_set_auroranight","bb_set_auroranight"]},
{id:"set_chromeholo",type:"set",name:"크롬 홀로그램 풀세트",rarity:"mythic",price:49000,origPrice:60000,setId:"set_chromeholo",setItems:["bd_set_chromeholo","ef_set_chromeholo","sk_set_chromeholo","bb_set_chromeholo"]},
{id:"tt_broth_safe",type:"title",name:"국물 안 흘린 자",rarity:"rare",price:700},
{id:"tt_rain_goes",type:"title",name:"비 와도 간다",rarity:"common",price:200},
{id:"tt_speedbump_master",type:"title",name:"방지턱 마스터",rarity:"common",price:180},
{id:"tt_safe_no_accident",type:"title",name:"오늘도 안전무복",rarity:"rare",price:650},
{id:"tt_hotpack3",type:"title",name:"핫팩 3개 장착",rarity:"common",price:150},
{id:"tt_dawn_caffeine",type:"title",name:"새벽의 카페인",rarity:"rare",price:700},
{id:"tt_alley_navi",type:"title",name:"골목길 내비게이터",rarity:"common",price:190},
{id:"tt_knife_delivery",type:"title",name:"칼배송 장인",rarity:"unique",price:1900},
{id:"tt_hill_lowfly",type:"title",name:"언덕길 저공비행",rarity:"rare",price:750},
{id:"tt_elevator_regular",type:"title",name:"엘리베이터 단골",rarity:"common",price:170},
{id:"tt_apt_geo_master",type:"title",name:"아파트 지리 마스터",rarity:"unique",price:2000},
{id:"tt_night_owl_light",type:"title",name:"심야 골목의 빛",rarity:"rare",price:800},

 
{id:"ef_cosmic_crown",type:"effect",name:"코스믹 크라운 오라",rarity:"mythic",price:15000},
{id:"ef_thunder_god",type:"effect",name:"천둥신의 번개 오라",rarity:"mythic",price:15000},
{id:"ef_inferno_aura",type:"effect",name:"인페르노 불꽃 오라",rarity:"mythic",price:15000},
{id:"ef_aurora_sovereign",type:"effect",name:"오로라 소버린 오라",rarity:"mythic",price:15000},
{id:"ef_gold_lightning",type:"effect",name:"골드 라이트닝",rarity:"legend",price:8000},
{id:"bd_thunder_crown",type:"border",name:"썬더 크라운 링",rarity:"mythic",price:15000},
{id:"bd_inferno_blaze",type:"border",name:"인페르노 블레이즈 링",rarity:"mythic",price:15000},
{id:"bd_aurora_throne",type:"border",name:"오로라 스론 링",rarity:"mythic",price:15000},
{id:"bd_neon_samurai",type:"border",name:"네온 사무라이 링",rarity:"legend",price:6500},
{id:"bd_gold_rivet",type:"border",name:"골드 리벳 링",rarity:"rare",price:780},
{id:"bb_inferno_flame",type:"bubble",name:"인페르노 불꽃 말풍선",rarity:"mythic",price:15000},
{id:"bb_cosmic_aurora",type:"bubble",name:"코스믹 오로라 말풍선",rarity:"mythic",price:15000},
{id:"bb_neon_heart",type:"bubble",name:"네온 하트 말풍선",rarity:"unique",price:2200},
{id:"sk_inferno_night",type:"skin",name:"인페르노 나이트",rarity:"mythic",price:15000},
{id:"sk_cosmic_throne",type:"skin",name:"코스믹 스론",rarity:"mythic",price:15000},
{id:"sk_thunder_sky",type:"skin",name:"썬더 스카이",rarity:"legend",price:6000},
{id:"sk_gold_marble",type:"skin",name:"골드 마블",rarity:"unique",price:2300},
{id:"tt_dawn_legend",type:"title",name:"새벽의 지배자",rarity:"legend",price:5000},
{id:"tt_rain_king",type:"title",name:"빗길의 왕",rarity:"legend",price:5000},
{id:"tt_chicken_emperor",type:"title",name:"치킨 배달 황제",rarity:"legend",price:5000},
{id:"tt_golden_arrow",type:"title",name:"황금 배달 화살",rarity:"mythic",price:15000},
{id:"tt_midnight_ghost",type:"title",name:"심야 도로의 유령",rarity:"unique",price:2060},
{id:"tt_noodle_guardian",type:"title",name:"국물 지킴이",rarity:"unique",price:1900},
{id:"tt_peak_hunter",type:"title",name:"피크타임 사냥꾼",rarity:"rare",price:750},
{id:"tt_weekend_king",type:"title",name:"주말 무휴 라이더",rarity:"rare",price:700},
{id:"tt_dawn_warrior",type:"title",name:"해 뜨기 전의 전사",rarity:"rare",price:650},
{id:"tt_night_owl",type:"title",name:"올빼미 라이더",rarity:"common",price:200},
{id:"tt_coffee_rush",type:"title",name:"커피 러시 메신저",rarity:"common",price:180},
{id:"tt_elevator_ninja",type:"title",name:"엘리베이터 잠행자",rarity:"common",price:220},
 
{id:"fig_01_m_pulse_white",type:"figurine",name:"펄 화이트 펄스 125 · 클래식 라이더",rarity:"common",rarityLabel:"일반",price:0,num:"01",genderLabel:"남",bike:"펄스 125 · 펄 화이트",tagline:"깔끔한 펄 화이트 펄스 125와 블랙/골드 헬멧 — 시리즈의 기준이 되는 스탠다드 라이더.",season:1,tierNumber:0,thumb:"thumbs/fig_01_m_pulse_white.webp",asset:"items/fig_01_m_pulse_white.webp",origPrice:180,default:true,starterFree:true},
{id:"fig_02_f_pulse_white",type:"figurine",name:"펄 화이트 펄스 125 · 미소 라이더",rarity:"common",rarityLabel:"일반",price:190,num:"02",genderLabel:"여",bike:"펄스 125 · 펄 화이트",tagline:"크림 오픈페이스 헬멧과 환한 미소 — 가장 친근한 첫 차.",season:1,tierNumber:0,thumb:"thumbs/fig_02_f_pulse_white.webp",asset:"items/fig_02_f_pulse_white.webp",origPrice:190},
{id:"fig_03_m_pulse_black",type:"figurine",name:"매트 블랙 펄스 125 · 나이트 라이더",rarity:"common",rarityLabel:"일반",price:170,num:"03",genderLabel:"남",bike:"펄스 125 · 매트 블랙",tagline:"매트 블랙 펄스 125 풀 블랙 세팅 — 도심 야간 라이딩의 기본.",season:1,tierNumber:0,thumb:"thumbs/fig_03_m_pulse_black.webp",asset:"items/fig_03_m_pulse_black.webp",origPrice:170},
{id:"fig_04_f_trail_olive",type:"figurine",name:"올리브 트레일 125 · 클래식 레이디",rarity:"common",rarityLabel:"일반",price:200,num:"04",genderLabel:"여",bike:"트레일 125 · 올리브 그린",tagline:"올리브그린 클래식 컵 바이크 — 베이지 레트로 헬멧의 레이디 라이더.",season:1,tierNumber:0,thumb:"thumbs/fig_04_f_trail_olive.webp",asset:"items/fig_04_f_trail_olive.webp",origPrice:200},
{id:"fig_05_m_max125_gray",type:"figurine",name:"매트 그레이 맥스 125 · 윈드브레이커",rarity:"common",rarityLabel:"일반",price:220,num:"05",genderLabel:"남",bike:"맥스 125 · 매트 그레이",tagline:"매트 그레이 맥시 스쿠터 — 후드 바람막이와 네이비 박스.",season:1,tierNumber:0,thumb:"thumbs/fig_05_m_max125_gray.webp",asset:"items/fig_05_m_max125_gray.webp",origPrice:220},
{id:"fig_06_m_pulse_red",type:"figurine",name:"캔디 레드 펄스 125 · 레드 제트",rarity:"rare",rarityLabel:"레어",price:650,num:"06",genderLabel:"남",bike:"펄스 125 · 캔디 레드",tagline:"캔디 레드 스쿠터와 풀페이스 블랙 헬멧 — 레드 포인트 레이싱 스타일.",season:1,tierNumber:0,thumb:"thumbs/fig_06_m_pulse_red.webp",asset:"items/fig_06_m_pulse_red.webp",origPrice:650},
{id:"fig_07_f_max125_blue",type:"figurine",name:"다크 블루 맥스 125 · 네온 라임",rarity:"rare",rarityLabel:"레어",price:700,num:"07",genderLabel:"여",bike:"맥스 125 · 다크 블루",tagline:"다크블루 맥스 125 × 네온라임 포인트 — 포니테일과 컬러 림 라이트.",season:1,tierNumber:0,thumb:"thumbs/fig_07_f_max125_blue.webp",asset:"items/fig_07_f_max125_blue.webp",origPrice:700},
{id:"fig_08_m_adventure_sand",type:"figurine",name:"샌드 어드벤처 160 · 투어링 고글",rarity:"rare",rarityLabel:"레어",price:750,num:"08",genderLabel:"남",bike:"어드벤처 160 · 샌드 베이지",tagline:"샌드 베이지 어드벤처 160와 카모 박스 — 고글 레트로 헬멧의 어드벤처.",season:1,tierNumber:0,thumb:"thumbs/fig_08_m_adventure_sand.webp",asset:"items/fig_08_m_adventure_sand.webp",origPrice:750},
{id:"fig_09_f_rain_neon",type:"figurine",name:"네온 레인 · 안전 우비 라이더",rarity:"rare",rarityLabel:"레어",price:800,num:"09",genderLabel:"여",bike:"펄스 125 · 다크 슬레이트 (우천)",tagline:"형광 안전 우비와 빗방울 광택 스쿠터 — 비 오는 날의 네온 히어로.",season:1,tierNumber:0,thumb:"thumbs/fig_09_f_rain_neon.webp",asset:"items/fig_09_f_rain_neon.webp",origPrice:800},
{id:"fig_10_m_helmet_arm",type:"figurine",name:"카키 워크웨어 · 헬멧 포즈",rarity:"rare",rarityLabel:"레어",price:850,num:"10",genderLabel:"남",bike:"펄스 125 · 매트 블랙",tagline:"헬멧을 옆구리에 끼고 선 카키 워크웨어 포즈 — 스탠딩 라이더.",season:1,tierNumber:0,thumb:"thumbs/fig_10_m_helmet_arm.webp",asset:"items/fig_10_m_helmet_arm.webp",origPrice:850},
{id:"fig_11_m_grand350_carbon",type:"figurine",name:"그랜드 350 카본 · 레이싱 테크",rarity:"unique",rarityLabel:"유니크",price:1900,num:"11",genderLabel:"남",bike:"그랜드 350 · 펄 블랙 카본",tagline:"펄블랙 투어링 스쿠터 + 카본 레이싱 풀페이스 + 테크웨어 — 얇은 바이올렛 발광 링.",season:1,tierNumber:0,thumb:"thumbs/fig_11_m_grand350_carbon.webp",asset:"items/fig_11_m_grand350_carbon.webp",origPrice:1900},
{id:"fig_12_f_trail_yellow",type:"figurine",name:"시그니처 옐로우 트레일 125 · 선샤인",rarity:"unique",rarityLabel:"유니크",price:2000,num:"12",genderLabel:"여",bike:"트레일 125 · 시그니처 옐로우",tagline:"시그니처 옐로우 트레일 125와 윙크 — 화이트·골드 박스, 바이올렛 발광 링.",season:1,tierNumber:0,thumb:"thumbs/fig_12_f_trail_yellow.webp",asset:"items/fig_12_f_trail_yellow.webp",origPrice:2000},
{id:"fig_13_m_max300_gold",type:"figurine",name:"맥시 300 블랙&골드 · 골드 바이저",rarity:"unique",rarityLabel:"유니크",price:2300,num:"13",genderLabel:"남",bike:"맥시 300 · 매트 블랙 & 골드",tagline:"매트블랙 & 골드 포인트 맥시 300 + 골드 바이저 — 바이올렛 발광 링.",season:1,tierNumber:0,thumb:"thumbs/fig_13_m_max300_gold.webp",asset:"items/fig_13_m_max300_gold.webp",origPrice:2300},
{id:"fig_14_m_gold_vip",type:"figurine",name:"VIP 브러쉬드 골드 · 골드 크롬",rarity:"legend",rarityLabel:"레전드",price:5500,num:"14",genderLabel:"남",bike:"VIP 스쿠터 · 브러쉬드 골드 & 매트 블랙",tagline:"브러쉬드 24K 골드 크롬 VIP 스쿠터와 골드 크롬 헬멧 — 황금 발광 받침대.",season:1,tierNumber:0,thumb:"thumbs/fig_14_m_gold_vip.webp",asset:"items/fig_14_m_gold_vip.webp",origPrice:5500},
{id:"fig_15_f_gold_vip",type:"figurine",name:"24K 펄 & 골드 · 골든 퀸",rarity:"legend",rarityLabel:"레전드",price:6500,num:"15",genderLabel:"여",bike:"VIP 맥시 스쿠터 · 펄 화이트 & 24K 골드",tagline:"펄화이트 & 24K 골드 리미티드 스쿠터, 헬멧 옆구리 포즈 — 황금 발광 받침대.",season:1,tierNumber:0,thumb:"thumbs/fig_15_f_gold_vip.webp",asset:"items/fig_15_f_gold_vip.webp",origPrice:6500},
{id:"fig_16_mythic_stealth",type:"figurine",name:"옵시디언 스텔스 · 홀로 골드",rarity:"mythic",rarityLabel:"신화",price:18000,num:"16",genderLabel:"스페셜",bike:"스텔스 슈퍼 스쿠터 · 옵시디언 & 홀로 골드",tagline:"옵시디언 블랙 × 홀로 골드 스텔스 슈퍼 스쿠터 + 풀아머 레이싱 슈트 — 황금 아우라와 각진 콜렉터 받침대.",season:1,tierNumber:0,thumb:"thumbs/fig_16_mythic_stealth.webp",asset:"items/fig_16_mythic_stealth.webp",origPrice:18000},
{id:"fig_17_f_lounge_white",type:"figurine",name:"라운지 펄 화이트 · 시티 레이디",rarity:"common",rarityLabel:"일반",price:210,num:"17",genderLabel:"여",bike:"라운지 125 · 펄 화이트",tagline:"펄 화이트 럭셔리 시티 스쿠터와 크림 오픈페이스 헬멧 — 단정한 시티 레이디의 출근길.",season:2,tierNumber:1,thumb:"thumbs/fig_17_f_lounge_white.webp",asset:"items/fig_17_f_lounge_white.webp",origPrice:210},
{id:"fig_18_m_classic_black",type:"figurine",name:"클래식 매트 블랙 · 스트릿 라이더",rarity:"common",rarityLabel:"일반",price:180,num:"18",genderLabel:"남",bike:"클래식 125 · 매트 블랙",tagline:"매트 블랙 클래식 커뮤터에 후드·데님 — 동네를 누비는 스트릿 라이더.",season:2,tierNumber:1,thumb:"thumbs/fig_18_m_classic_black.webp",asset:"items/fig_18_m_classic_black.webp",origPrice:180},
{id:"fig_19_f_retro_green",type:"figurine",name:"레트로 언더본 그린 · 캠핑 무드",rarity:"common",rarityLabel:"일반",price:230,num:"19",genderLabel:"여",bike:"레트로 언더본 110 · 클래식 그린",tagline:"그린 클래식 언더본과 베이지 고글 헬멧, 뒷자리 캠핑 롤백 — 주말 캠핑 무드.",season:2,tierNumber:1,thumb:"thumbs/fig_19_f_retro_green.webp",asset:"items/fig_19_f_retro_green.webp",origPrice:230},
{id:"fig_20_m_ev_silver",type:"figurine",name:"스마트 EV-1 실버 · 네온 시티",rarity:"rare",rarityLabel:"레어",price:650,num:"20",genderLabel:"남",bike:"스마트 EV-1 · 실버 & 네온 시안",tagline:"실버 전기 스쿠터에 네온 시안 라인 — 야간 도심을 달리는 스마트 라이더.",season:2,tierNumber:3,thumb:"thumbs/fig_20_m_ev_silver.webp",asset:"items/fig_20_m_ev_silver.webp",origPrice:650},
{id:"fig_21_f_retro_yellow",type:"figurine",name:"레트로 언더본 시그니처 옐로우 · 카페 라이더",rarity:"rare",rarityLabel:"레어",price:720,num:"21",genderLabel:"여",bike:"레트로 언더본 110 · 시그니처 옐로우",tagline:"옐로우 언더본에 레이싱 스트라이프·체커 밴드, 바스켓엔 커피 한 잔 — 카페 라이더.",season:2,tierNumber:3,thumb:"thumbs/fig_21_f_retro_yellow.webp",asset:"items/fig_21_f_retro_yellow.webp",origPrice:720},
{id:"fig_22_m_pulse_pearlgray",type:"figurine",name:"펄 그레이 펄스 125 · 어반 테크",rarity:"rare",rarityLabel:"레어",price:780,num:"22",genderLabel:"남",bike:"펄스 125 · 펄 그레이",tagline:"펄 그레이 스쿠터에 기하학 트라이앵글·카본 데칼 — 어반 테크웨어 라이더.",season:2,tierNumber:3,thumb:"thumbs/fig_22_m_pulse_pearlgray.webp",asset:"items/fig_22_m_pulse_pearlgray.webp",origPrice:780},
{id:"fig_23_f_max125_milky",type:"figurine",name:"밀키 화이트 맥스 125 · 포니테일 제트",rarity:"rare",rarityLabel:"레어",price:820,num:"23",genderLabel:"여",bike:"맥스 125 · 밀키 화이트",tagline:"밀키 화이트 스쿠터에 로즈 레이싱 스트라이프 — 포니테일이 흩날리는 제트 라이더.",season:2,tierNumber:3,thumb:"thumbs/fig_23_f_max125_milky.webp",asset:"items/fig_23_f_max125_milky.webp",origPrice:820},
{id:"fig_24_m_highway_blue",type:"figurine",name:"하이웨이 블루 · 롱디스턴스",rarity:"unique",rarityLabel:"유니크",price:1850,num:"24",genderLabel:"남",bike:"하이웨이 125 · 하이웨이 블루",tagline:"하이웨이 블루 투어링 스쿠터에 카본 포인트·스피드 라인, 대형 윈드스크린 — 장거리 라이더.",season:2,tierNumber:5,thumb:"thumbs/fig_24_m_highway_blue.webp",asset:"items/fig_24_m_highway_blue.webp",origPrice:1850},
{id:"fig_25_f_adventure_khaki",type:"figurine",name:"어드벤처 카키 · 고글 테크웨어",rarity:"unique",rarityLabel:"유니크",price:2200,num:"25",genderLabel:"여",bike:"어드벤처 160 · 어드벤처 카키",tagline:"카키 어드벤처 스쿠터에 등고선 데칼·고글 테크웨어 — 오프로드 무드의 유니크.",season:2,tierNumber:5,thumb:"thumbs/fig_25_f_adventure_khaki.webp",asset:"items/fig_25_f_adventure_khaki.webp",origPrice:2200},
{id:"fig_26_m_ev_gunblack",type:"figurine",name:"건블랙 EV · 사이버 메신저",rarity:"unique",rarityLabel:"유니크",price:2400,num:"26",genderLabel:"남",bike:"스마트 EV-1 · 건블랙",tagline:"건블랙 EV에 서킷 트레이스 발광 라인·카본 패널 — 사이버 메신저 라이더.",season:2,tierNumber:5,thumb:"thumbs/fig_26_m_ev_gunblack.webp",asset:"items/fig_26_m_ev_gunblack.webp",origPrice:2400},
{id:"fig_27_m_master_sapphire",type:"figurine",name:"마스터 사파이어 · 풀아머",rarity:"master",rarityLabel:"마스터",price:30000,num:"27",genderLabel:"남",bike:"마스터 슈퍼 스쿠터 · 딥 사파이어 & 실버 크롬",tagline:"딥 사파이어 블루×실버 크롬 풀아머와 육각 메탈 받침대 — 블루 림라이트가 흐르는 마스터.",season:2,tierNumber:6,thumb:"thumbs/fig_27_m_master_sapphire.webp",asset:"items/fig_27_m_master_sapphire.webp",origPrice:30000},
{id:"fig_28_f_master_sapphire",type:"figurine",name:"마스터 사파이어 · 발키리",rarity:"master",rarityLabel:"마스터",price:35000,num:"28",genderLabel:"여",bike:"마스터 슈퍼 스쿠터 · 딥 사파이어 & 실버 크롬",tagline:"날개 달린 실버 크롬 발키리 헬멧과 윙 페더 데칼 — 사파이어 마스터의 여신.",season:2,tierNumber:6,thumb:"thumbs/fig_28_f_master_sapphire.webp",asset:"items/fig_28_f_master_sapphire.webp",origPrice:35000},
{id:"fig_29_m_grand_emerald",type:"figurine",name:"그랜드 에메랄드 · 에이스",rarity:"grand",rarityLabel:"그랜드",price:50000,num:"29",genderLabel:"남",bike:"그랜드 슈퍼 스쿠터 · 로열 에메랄드 & 샴페인 골드",tagline:"로열 에메랄드×샴페인 골드 에이스 슈트와 다이아몬드 격자 데칼 — 이중 광채 받침대.",season:2,tierNumber:7,thumb:"thumbs/fig_29_m_grand_emerald.webp",asset:"items/fig_29_m_grand_emerald.webp",origPrice:50000},
{id:"fig_30_f_grand_emerald",type:"figurine",name:"그랜드 에메랄드 · 퀸",rarity:"grand",rarityLabel:"그랜드",price:60000,num:"30",genderLabel:"여",bike:"그랜드 슈퍼 스쿠터 · 로열 에메랄드 & 샴페인 골드",tagline:"에메랄드 여왕의 골드 필리그리 갑옷과 티아라 헬멧 — 이중 광채 받침대의 그랜드 퀸.",season:2,tierNumber:7,thumb:"thumbs/fig_30_f_grand_emerald.webp",asset:"items/fig_30_f_grand_emerald.webp",origPrice:60000},
{id:"fig_31_m_imperial_crimson",type:"figurine",name:"임페리얼 크림슨 · 황제",rarity:"imperial",rarityLabel:"임페리얼",price:85000,num:"31",genderLabel:"남",bike:"임페리얼 슈퍼 스쿠터 · 로열 크림슨 & 브러쉬드 골드",tagline:"크림슨 황제 갑옷·왕관 헬멧·월계수 골드 데칼 — 붉은-금 오라가 타오르는 임페리얼.",season:2,tierNumber:8,thumb:"thumbs/fig_31_m_imperial_crimson.webp",asset:"items/fig_31_m_imperial_crimson.webp",origPrice:85000},
{id:"fig_32_f_imperial_crimson",type:"figurine",name:"임페리얼 크림슨 · 여제",rarity:"imperial",rarityLabel:"임페리얼",price:100000,num:"32",genderLabel:"여",bike:"임페리얼 슈퍼 스쿠터 · 로열 크림슨 & 브러쉬드 골드",tagline:"크림슨 여제의 왕관과 금빛 불꽃 필리그리 — 붉은-금 오라의 정점.",season:2,tierNumber:8,thumb:"thumbs/fig_32_f_imperial_crimson.webp",asset:"items/fig_32_f_imperial_crimson.webp",origPrice:100000},
{id:"fig_33_m_eternal_aurora",type:"figurine",name:"이터널 오로라 · 천상",rarity:"eternal",rarityLabel:"이터널",price:150000,num:"33",genderLabel:"남",bike:"이터널 슈퍼 스쿠터 · 펄 화이트 & 프리즘 오로라",tagline:"펄 화이트 홀로그램 오로라 갑옷과 천상의 고리 — 부유 크리스탈이 감도는 제단.",season:2,tierNumber:9,thumb:"thumbs/fig_33_m_eternal_aurora.webp",asset:"items/fig_33_m_eternal_aurora.webp",origPrice:150000},
{id:"fig_34_f_eternal_aurora",type:"figurine",name:"이터널 오로라 · 세라핌",rarity:"eternal",rarityLabel:"이터널",price:180000,num:"34",genderLabel:"여",bike:"이터널 슈퍼 스쿠터 · 펄 화이트 & 프리즘 오로라",tagline:"빛의 날개를 펼친 세라핌과 프리즘 오로라 홀로그램 — 발광 원형 제단의 이터널.",season:2,tierNumber:9,thumb:"thumbs/fig_34_f_eternal_aurora.webp",asset:"items/fig_34_f_eternal_aurora.webp",origPrice:180000},
{id:"fig_35_m_maxblack_titan",type:"figurine",name:"맥시멈 블랙 · 타이탄 560",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:300000,num:"35",genderLabel:"남",bike:"타이탄 560 · 옵시디언 블랙 & 리퀴드 24K 골드",tagline:"옵시디언 매트 블랙에 리퀴드 24K 골드 균열과 황금 번개 — 모놀리스 받침대의 끝판왕.",season:2,tierNumber:10,thumb:"thumbs/fig_35_m_maxblack_titan.webp",asset:"items/fig_35_m_maxblack_titan.webp",origPrice:300000},
{id:"fig_36_f_maxblack_empress",type:"figurine",name:"맥시멈 블랙 · 엠프레스",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:500000,num:"36",genderLabel:"여",bike:"타이탄 560 · 옵시디언 블랙 & 리퀴드 24K 골드",tagline:"황금 균열 갑옷과 크라운 헬멧의 엠프레스 — 맥시멈 블랙 최종 끝판왕.",season:2,tierNumber:10,thumb:"thumbs/fig_36_f_maxblack_empress.webp",asset:"items/fig_36_f_maxblack_empress.webp",origPrice:500000},
{id:"fig_37_m_uncommon_mint",type:"figurine",name:"민트 스쿠터 · 어반 후드",rarity:"advanced",rarityLabel:"고급",price:420,num:"37",genderLabel:"남",bike:"민트 스쿠터 · 민트 & 틸",tagline:"민트 스쿠터에 어반 후드·유틸리티 베스트 — 2단계 고급의 문을 여는 깔끔한 스트라이프 데칼.",season:3,tierNumber:2,thumb:"thumbs/fig_37_m_uncommon_mint.webp",asset:"items/fig_37_m_uncommon_mint.webp",origPrice:420},
{id:"fig_38_f_uncommon_coral",type:"figurine",name:"코랄 핑크 스쿠터 · 캐주얼 데님",rarity:"advanced",rarityLabel:"고급",price:460,num:"38",genderLabel:"여",bike:"코랄 스쿠터 · 코랄 핑크 & 크림",tagline:"코랄 핑크 스쿠터와 캐주얼 데님 — 크림 헬멧·포니테일이 산뜻한 데일리 라이더.",season:3,tierNumber:2,thumb:"thumbs/fig_38_f_uncommon_coral.webp",asset:"items/fig_38_f_uncommon_coral.webp",origPrice:460},
{id:"fig_39_m_uncommon_navy",type:"figurine",name:"네이비 스트릿 · 캡틴 윈드브레이커",rarity:"advanced",rarityLabel:"고급",price:490,num:"39",genderLabel:"남",bike:"네이비 스쿠터 · 네이비 & 화이트",tagline:"네이비 스트릿 스쿠터에 캡틴 윈드브레이커 — 화이트·틸 스트라이프의 깔끔한 신사 라이더.",season:3,tierNumber:2,thumb:"thumbs/fig_39_m_uncommon_navy.webp",asset:"items/fig_39_m_uncommon_navy.webp",origPrice:490},
{id:"fig_40_f_uncommon_cream",type:"figurine",name:"크림 베이지 레트로 언더본 · 라떼 라이더",rarity:"advanced",rarityLabel:"고급",price:520,num:"40",genderLabel:"여",bike:"크림 언더본 · 크림 베이지 & 라떼",tagline:"크림 베이지 언더본과 라떼 니트 카디건 — 커피 한 잔 들고 달리는 따뜻한 무드.",season:3,tierNumber:2,thumb:"thumbs/fig_40_f_uncommon_cream.webp",asset:"items/fig_40_f_uncommon_cream.webp",origPrice:520},
{id:"fig_41_m_epic_neon",type:"figurine",name:"네온 시안 레이서 · 스트릿 테크",rarity:"epic",rarityLabel:"에픽",price:1250,num:"41",genderLabel:"남",bike:"에픽 일렉트릭 스쿠터 · 딥 일렉트릭 퍼플 & 실버",tagline:"딥 일렉트릭 퍼플×실버에 네온 시안 LED 라인 — 스트릿 테크의 에픽 레이서.",season:3,tierNumber:4,thumb:"thumbs/fig_41_m_epic_neon.webp",asset:"items/fig_41_m_epic_neon.webp",origPrice:1250},
{id:"fig_42_f_epic_cyber",type:"figurine",name:"사이버 라벤더 · 퓨처 포니테일",rarity:"epic",rarityLabel:"에픽",price:1380,num:"42",genderLabel:"여",bike:"에픽 일렉트릭 스쿠터 · 일렉트릭 라벤더 & 실버",tagline:"사이버 라벤더 스쿠터와 퓨처 포니테일 — 바이올렛 LED 라인이 흐르는 에픽.",season:3,tierNumber:4,thumb:"thumbs/fig_42_f_epic_cyber.webp",asset:"items/fig_42_f_epic_cyber.webp",origPrice:1380},
{id:"fig_43_m_epic_graphite",type:"figurine",name:"그라파이트 카본 · 나이트 헌터",rarity:"epic",rarityLabel:"에픽",price:1500,num:"43",genderLabel:"남",bike:"에픽 카본 스쿠터 · 그라파이트 카본 & 퍼플",tagline:"그라파이트 카본×일렉트릭 퍼플, 나이트 헌터 아머 — 어둠 속 바이올렛 HUD 바이저.",season:3,tierNumber:4,thumb:"thumbs/fig_43_m_epic_graphite.webp",asset:"items/fig_43_m_epic_graphite.webp",origPrice:1500},
{id:"fig_44_f_epic_crimson_lite",type:"figurine",name:"로즈 크림슨 · 벨벳 레이서",rarity:"epic",rarityLabel:"에픽",price:1650,num:"44",genderLabel:"여",bike:"에픽 로즈 스쿠터 · 로즈 크림슨 & 실버",tagline:"로즈 크림슨 벨벳 레이서 — 마젠타 LED 라인과 메탈 림 받침대의 에픽.",season:3,tierNumber:4,thumb:"thumbs/fig_44_f_epic_crimson_lite.webp",asset:"items/fig_44_f_epic_crimson_lite.webp",origPrice:1650},
{id:"fig_45_m_winter_arctic",type:"figurine",name:"아크틱 화이트 × 퍼 패딩 스노우 라이더",rarity:"legend",rarityLabel:"레전드",price:6200,num:"45",genderLabel:"남",bike:"아크틱 스쿠터 · 아크틱 화이트 & 아이스 블루",tagline:"[겨울 한정] 아크틱 화이트 스쿠터와 퍼 패딩 파카 — 눈꽃 데칼·골드 글로우 받침대의 레전드.",limitedTag:"겨울 한정",season:3,tierNumber:7,thumb:"thumbs/fig_45_m_winter_arctic.webp",asset:"items/fig_45_m_winter_arctic.webp",origPrice:6200},
{id:"fig_46_f_sakura_spring",type:"figurine",name:"사쿠라 핑크 × 화이트 골드 벚꽃 라이더",rarity:"legend",rarityLabel:"레전드",price:6800,num:"46",genderLabel:"여",bike:"사쿠라 스쿠터 · 사쿠라 핑크 & 화이트 골드",tagline:"[봄 한정] 사쿠라 핑크×화이트 골드 — 벚꽃 데칼과 흩날리는 꽃잎의 레전드.",limitedTag:"봄 한정",season:3,tierNumber:7,thumb:"thumbs/fig_46_f_sakura_spring.webp",asset:"items/fig_46_f_sakura_spring.webp",origPrice:6800},
{id:"fig_47_m_monsoon_storm",type:"figurine",name:"스톰 블루 × 투명 광택 레인 아머",rarity:"unique",rarityLabel:"유니크",price:2300,num:"47",genderLabel:"남",bike:"스톰 스쿠터 · 스톰 블루",tagline:"[장마 한정] 스톰 블루×투명 광택 레인 아머 — 빗방울 맺힌 유니크.",limitedTag:"장마 한정",season:3,tierNumber:5,thumb:"thumbs/fig_47_m_monsoon_storm.webp",asset:"items/fig_47_m_monsoon_storm.webp",origPrice:2300},
{id:"fig_48_f_midnight_galaxy",type:"figurine",name:"미드나잇 갤럭시 × 성운 홀로그램",rarity:"mythic",rarityLabel:"신화",price:19000,num:"48",genderLabel:"여",bike:"미드나잇 슈퍼 스쿠터 · 미드나잇 갤럭시 & 네뷸라 홀로그램",tagline:"[야간 한정] 미드나잇 갤럭시×성운 홀로그램 — 은하수 아우라와 각진 받침대의 신화.",limitedTag:"야간 한정",season:3,tierNumber:8,thumb:"thumbs/fig_48_f_midnight_galaxy.webp",asset:"items/fig_48_f_midnight_galaxy.webp",origPrice:19000},
{id:"fig_49_m_delivery_vet",type:"figurine",name:"맷 블랙 스쿠터 · 베테랑 워크웨어",rarity:"common",rarityLabel:"일반",price:220,num:"49",genderLabel:"남",bike:"맷 블랙 스쿠터 · 카키 워크웨어",tagline:"카키 필드재킷과 카고 팬츠, 오픈페이스 헬멧 — 맷 블랙 스쿠터를 몰고 동네를 누비는 현장 베테랑.",season:4,tierNumber:1,thumb:"thumbs/fig_49_m_delivery_vet.webp",asset:"items/fig_49_m_delivery_vet.webp",origPrice:220},
{id:"fig_50_m_hoodie_street",type:"figurine",name:"차콜 그레이 스트릿 · 오버핏 후드",rarity:"advanced",rarityLabel:"고급",price:480,num:"50",genderLabel:"남",bike:"차콜 그레이 스쿠터 · 틸 스트라이프",tagline:"오버핏 차콜 후드와 틸 스트라이프 데칼 — 2단계 고급다운 깔끔한 스트릿 라이더.",season:4,tierNumber:2,thumb:"thumbs/fig_50_m_hoodie_street.webp",asset:"items/fig_50_m_hoodie_street.webp",origPrice:480},
{id:"fig_51_m_flannel_classic",type:"figurine",name:"버건디 레트로 언더본 · 체크 플래널",rarity:"advanced",rarityLabel:"고급",price:530,num:"51",genderLabel:"남",bike:"버건디 클래식 언더본 · 크림 포인트",tagline:"체크 셔츠에 데님 베스트, 레트로 헬멧 — 버건디 클래식 언더본을 탄 클래식 라이더.",season:4,tierNumber:2,thumb:"thumbs/fig_51_m_flannel_classic.webp",asset:"items/fig_51_m_flannel_classic.webp",origPrice:530},
{id:"fig_52_m_racer_crimson",type:"figurine",name:"크림슨 레드 빅스쿠터 · 레이서 재킷",rarity:"rare",rarityLabel:"레어",price:760,num:"52",genderLabel:"남",bike:"크림슨 레드 빅스쿠터 · 레이싱 스트라이프",tagline:"블랙 가죽 라이더 재킷과 스모크 풀페이스 — 크림슨 빅스쿠터의 3단계 레어 레이서.",season:4,tierNumber:3,thumb:"thumbs/fig_52_m_racer_crimson.webp",asset:"items/fig_52_m_racer_crimson.webp",origPrice:760},
{id:"fig_53_m_adventure_tactical",type:"figurine",name:"올리브 드랩 어드벤처 · 택티컬 고글",rarity:"rare",rarityLabel:"레어",price:880,num:"53",genderLabel:"남",bike:"올리브 드랩 어드벤처 · 카모 탑박스",tagline:"택티컬 고글 헬멧과 카모 탑박스 — 거친 길을 달리는 어반 택티컬 레어.",season:4,tierNumber:3,thumb:"thumbs/fig_53_m_adventure_tactical.webp",asset:"items/fig_53_m_adventure_tactical.webp",origPrice:880},
{id:"fig_54_m_cyber_cobalt",type:"figurine",name:"코발트 메탈릭 맥시 · 사이버 스탠딩",rarity:"epic",rarityLabel:"에픽",price:1450,num:"54",genderLabel:"남",bike:"코발트 메탈릭 맥시스쿠터 · 일렉트릭 라인",tagline:"일렉트릭 블루 LED 라인에 풀페이스 헬멧 옆구리 스탠딩 포즈 — 4단계 에픽의 사이버 라이더.",season:4,tierNumber:4,thumb:"thumbs/fig_54_m_cyber_cobalt.webp",asset:"items/fig_54_m_cyber_cobalt.webp",origPrice:1450},
{id:"fig_55_m_carbon_ninja",type:"figurine",name:"풀 카본 블랙 · 다크 나이트 테크",rarity:"epic",rarityLabel:"에픽",price:1680,num:"55",genderLabel:"남",bike:"풀 카본 블랙 맥시스쿠터 · 바이올렛 라인",tagline:"풀 카본 블랙 테크웨어와 미러 바이저 — 어둠을 가르는 다크 나이트 에픽.",season:4,tierNumber:4,thumb:"thumbs/fig_55_m_carbon_ninja.webp",asset:"items/fig_55_m_carbon_ninja.webp",origPrice:1680},
{id:"fig_56_m_gold_trim_boss",type:"figurine",name:"맷 화이트 × 골드 트림 · 보스핏 봄버",rarity:"unique",rarityLabel:"유니크",price:2450,num:"56",genderLabel:"남",bike:"매트 화이트 맥시스쿠터 · 골드 트림",tagline:"보스핏 블랙 봄버 재킷과 골드 바이저 — 맷 화이트×골드의 5단계 유니크.",season:4,tierNumber:5,thumb:"thumbs/fig_56_m_gold_trim_boss.webp",asset:"items/fig_56_m_gold_trim_boss.webp",origPrice:2450},
{id:"fig_57_m_24k_captain",type:"figurine",name:"24K 브러쉬드 골드 빅스쿠터 · 골드 캡틴",rarity:"legend",rarityLabel:"레전드",price:7200,num:"57",genderLabel:"남",bike:"24K 브러쉬드 골드 빅스쿠터 · 골드 풀아머",tagline:"24K 골드 풀아머와 옐로우 골드 발광 받침대 — 황금빛 7단계 레전드.",season:4,tierNumber:7,thumb:"thumbs/fig_57_m_24k_captain.webp",asset:"items/fig_57_m_24k_captain.webp",origPrice:7200},
{id:"fig_58_m_master_gunmetal",type:"figurine",name:"딥 건메탈 × 사파이어 · 아머드 캡틴",rarity:"master",rarityLabel:"마스터",price:34000,num:"58",genderLabel:"남",bike:"딥 건메탈 맥시스쿠터 · 사파이어 크리스탈",tagline:"사파이어 크리스탈 코어를 품은 풀아머 캡틴 — 육각 메탈 받침대의 6단계 마스터.",season:4,tierNumber:6,thumb:"thumbs/fig_58_m_master_gunmetal.webp",asset:"items/fig_58_m_master_gunmetal.webp",origPrice:34000},
{id:"fig_59_m_imperial_general",type:"figurine",name:"로열 크림슨 × 브러쉬드 골드 · 제국 장군",rarity:"imperial",rarityLabel:"임페리얼",price:95000,num:"59",genderLabel:"남",bike:"로열 크림슨 맥시스쿠터 · 브러쉬드 골드",tagline:"제국 장군 풀페이스 아머와 붉은-금 오라 — 8단계 임페리얼.",season:4,tierNumber:8,thumb:"thumbs/fig_59_m_imperial_general.webp",asset:"items/fig_59_m_imperial_general.webp",origPrice:95000},
{id:"fig_60_m_maxblack_king",type:"figurine",name:"무광 옵시디언 × 리퀴드 24K · 최종 황제 타이탄",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:450000,num:"60",genderLabel:"남",bike:"무광 옵시디언 맥시스쿠터 · 리퀴드 24K 골드 균열",tagline:"망토·황금 번개·모놀리스 받침대 — 시리즈를 닫는 10단계 맥시멈 블랙 최종 황제.",season:4,tierNumber:10,thumb:"thumbs/fig_60_m_maxblack_king.webp",asset:"items/fig_60_m_maxblack_king.webp",origPrice:450000},
{id:"fig_61_m_standard_125",type:"figurine",name:"스탠다드 125 · 클래식 화이트 스트리트",rarity:"common",rarityLabel:"일반",price:180,num:"61",genderLabel:"남",bike:"스탠다드 125 · 클래식 화이트 & 매트 차콜",tagline:"매트 차콜과 클래식 화이트의 깔끔한 투톤 — 기본 스탠다드 125를 입은 미니멀 서울 스트리트 라이더.",season:4,tierNumber:1,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_61_m_standard_125.webp",asset:"items/fig_61_m_standard_125.webp",origPrice:180},
{id:"fig_62_m_daily_110",type:"figurine",name:"데일리 110 · 110L 쿨러백 스트리트",rarity:"common",rarityLabel:"일반",price:220,num:"62",genderLabel:"남",bike:"데일리 110 · 화이트 & EPP 110L 소프트백",tagline:"EPP 110L 소프트백을 얹은 데일리 110 — 후드에 바시티 재킷, 동네를 누비는 힙한 스트리트 룩.",season:4,tierNumber:1,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_62_m_daily_110.webp",asset:"items/fig_62_m_daily_110.webp",origPrice:220},
{id:"fig_63_f_urban_125",type:"figurine",name:"어반 125 · 맷 그레이 카페 레이서",rarity:"rare",rarityLabel:"레어",price:680,num:"63",genderLabel:"여",bike:"어반 125 · 맷 그레이 & 펄 그레이",tagline:"맷 그레이×펄 그레이 카페 레이서 — 크림 레더 재킷과 퀼팅 시트, 앰버 고글의 감성 라이더.",season:4,tierNumber:2,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_63_f_urban_125.webp",asset:"items/fig_63_f_urban_125.webp",origPrice:680},
{id:"fig_64_m_business_cargo_110",type:"figurine",name:"비즈니스 카고 110 · 플랫리어 유틸리티",rarity:"rare",rarityLabel:"레어",price:760,num:"64",genderLabel:"남",bike:"비즈니스 카고 110 · 화이트×브라운 플랫리어",tagline:"화이트×브라운 플랫리어 카고 — 유틸리티 베스트와 레더 툴롤, 클래식 비즈니스 110의 정석.",season:4,tierNumber:2,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_64_m_business_cargo_110.webp",asset:"items/fig_64_m_business_cargo_110.webp",origPrice:760},
{id:"fig_65_m_swap_electric",type:"figurine",name:"전기 스왑 스쿠터 · 미러 블루 85L",rarity:"unique",rarityLabel:"유니크",price:2000,num:"65",genderLabel:"남",bike:"전기 스왑 스쿠터 · 펄 화이트 & 미러 블루",tagline:"미러 블루 LED와 85L 알루미늄 탑박스 — 전기 스왑 스쿠터의 테크웨어 어반 라이더.",season:4,tierNumber:3,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_65_m_swap_electric.webp",asset:"items/fig_65_m_swap_electric.webp",origPrice:2000},
{id:"fig_66_m_emotion_electric",type:"figurine",name:"이모션 전기 스쿠터 · 24K 골드 트림",rarity:"legend",rarityLabel:"레전드",price:6000,num:"66",genderLabel:"남",bike:"이모션 전기 스쿠터 · 실버 & 24K 브러쉬드 골드",tagline:"실버와 24K 골드 트림 — 전기 실용 스쿠터를 럭셔리 스트릿 테크로 끌어올린 레전드.",season:4,tierNumber:4,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_66_m_emotion_electric.webp",asset:"items/fig_66_m_emotion_electric.webp",origPrice:6000},
{id:"fig_67_m_highway_125_winter",type:"figurine",name:"하이웨이 125 · 윈터 토시 & 85L 알루",rarity:"mythic",rarityLabel:"신화",price:18000,num:"67",genderLabel:"남",bike:"하이웨이 125 · 옵시디언 & 홀로 골드 · 윈터 세팅",tagline:"윈터 토시·스모크 윈드스크린·85L 알루미늄 탑박스 — 한겨울 장거리 배달을 위한 신화 등급 윈터 세팅.",season:4,tierNumber:5,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_67_m_highway_125_winter.webp",asset:"items/fig_67_m_highway_125_winter.webp",origPrice:18000},
{id:"fig_68_m_max_125",type:"figurine",name:"맥스 125 · 세라믹 그레이 사파이어",rarity:"master",rarityLabel:"마스터",price:32000,num:"68",genderLabel:"남",bike:"맥스 125 · 세라믹 그레이 & 사파이어",tagline:"세라믹 그레이와 사파이어 크리스털 — 맥스 125의 어반 테크웨어, 육각 메탈 받침대의 마스터.",season:4,tierNumber:6,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_68_m_max_125.webp",asset:"items/fig_68_m_max_125.webp",origPrice:32000},
{id:"fig_69_f_lounge_125",type:"figurine",name:"라운지 125 · 스텔라 블루 에메랄드",rarity:"grand",rarityLabel:"그랜드",price:55000,num:"69",genderLabel:"여",bike:"라운지 125 · 매트 스텔라 블루 & 로열 에메랄드",tagline:"매트 스텔라 블루와 로열 에메랄드 — 라운지 125의 스트리트 럭스, 더블 헤일로의 그랜드.",season:4,tierNumber:7,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_69_f_lounge_125.webp",asset:"items/fig_69_f_lounge_125.webp",origPrice:55000},
{id:"fig_70_m_classic_125",type:"figurine",name:"클래식 125 · 펄 화이트 임페리얼",rarity:"imperial",rarityLabel:"임페리얼",price:90000,num:"70",genderLabel:"남",bike:"클래식 125 · 펄 화이트 & 로열 크림슨",tagline:"펄 화이트와 로열 크림슨·브러시드 골드 — 클래식 125의 임페리얼 커맨더.",season:4,tierNumber:8,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_70_m_classic_125.webp",asset:"items/fig_70_m_classic_125.webp",origPrice:90000},
{id:"fig_71_m_grand_350",type:"figurine",name:"그랜드 350 · 100L 알루미늄 오로라",rarity:"eternal",rarityLabel:"이터널",price:160000,num:"71",genderLabel:"남",bike:"그랜드 350 · 펄 화이트 & 프리즘 오로라 · 100L 알루",tagline:"펄 화이트 프리즘 오로라와 100L 알루미늄 탑박스 — 그랜드 350의 이터널 컬렉터.",season:4,tierNumber:9,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_71_m_grand_350.webp",asset:"items/fig_71_m_grand_350.webp",origPrice:160000},
{id:"fig_72_f_smart_electric",type:"figurine",name:"스마트 전기 스쿠터 · 맥시멈 블랙",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:420000,num:"72",genderLabel:"여",bike:"스마트 전기 스쿠터 · 옵시디언 & 리퀴드 24K",tagline:"옵시디언과 리퀴드 24K — 스마트 전기 스쿠터를 감싼 최종 여제, 맥시멈 블랙.",season:4,tierNumber:10,pack:"배달 차급 전수 완성 팩",thumb:"thumbs/fig_72_f_smart_electric.webp",asset:"items/fig_72_f_smart_electric.webp",origPrice:420000},
{id:"fig_73_f_cute_mint_retro",type:"figurine",name:"크림 민트 레트로 스쿠터 · 니트 머플러",rarity:"common",rarityLabel:"일반",price:220,num:"73",genderLabel:"여",bike:"크림 민트 레트로 스쿠터 · 베이지 버블 쉴드",tagline:"베이지 버블 쉴드 헬멧과 포근한 니트 머플러 — 크림 민트 레트로 스쿠터를 탄 아기자기 첫 피규어.",season:5,tierNumber:1,pack:"여성 감성·아기자기 팩",thumb:"thumbs/fig_73_f_cute_mint_retro.webp",asset:"items/fig_73_f_cute_mint_retro.webp",origPrice:220},
{id:"fig_74_f_cute_peach_curve",type:"figurine",name:"밀크 피치 클래식 언더본 · 체크 리본 스카프",rarity:"rare",rarityLabel:"레어",price:760,num:"74",genderLabel:"여",bike:"밀크 피치 클래식 언더본 · 브라운 라탄 바스켓",tagline:"체크 리본 스카프와 브라운 라탄 바스켓 배달통 — 밀크 피치 클래식 언더본의 사랑스러운 레어.",season:5,tierNumber:2,pack:"여성 감성·아기자기 팩",thumb:"thumbs/fig_74_f_cute_peach_curve.webp",asset:"items/fig_74_f_cute_peach_curve.webp",origPrice:760},
{id:"fig_75_f_cute_lavender_cat",type:"figurine",name:"라벤더 펄 도심 스쿠터 · 고양이귀 헬멧",rarity:"rare",rarityLabel:"레어",price:840,num:"75",genderLabel:"여",bike:"라벤더 펄 도심 스쿠터 · 파스텔 토트 배달백",tagline:"작은 고양이귀 포인트 헬멧과 파스텔 토트 배달백 — 라벤더 펄 스쿠터의 말랑 레어.",season:5,tierNumber:2,pack:"여성 감성·아기자기 팩",thumb:"thumbs/fig_75_f_cute_lavender_cat.webp",asset:"items/fig_75_f_cute_lavender_cat.webp",origPrice:840},
{id:"fig_76_f_cute_butter_quilt",type:"figurine",name:"버터 옐로우 미니 커뮤터 · 퀼팅 패딩",rarity:"unique",rarityLabel:"유니크",price:2250,num:"76",genderLabel:"여",bike:"버터 옐로우 미니 커뮤터 · 아이보리 퀼팅",tagline:"아이보리 퀼팅 패딩과 곰돌이 텀블러 홀더 — 버터 옐로우 미니 커뮤터의 포근한 유니크.",season:5,tierNumber:3,pack:"여성 감성·아기자기 팩",thumb:"thumbs/fig_76_f_cute_butter_quilt.webp",asset:"items/fig_76_f_cute_butter_quilt.webp",origPrice:2250},
{id:"fig_77_f_cute_rosegold_pearl",type:"figurine",name:"로즈 골드 크롬 스쿠터 · 진주 스티치 헬멧",rarity:"legend",rarityLabel:"레전드",price:6500,num:"77",genderLabel:"여",bike:"로즈 골드 크롬 스쿠터 · 샴페인 골드 미러 바이저",tagline:"샴페인 골드 미러 바이저와 진주 스티치 헬멧 — 로즈 골드 크롬 스쿠터의 우아한 레전드.",season:5,tierNumber:4,pack:"여성 감성·아기자기 팩",thumb:"thumbs/fig_77_f_cute_rosegold_pearl.webp",asset:"items/fig_77_f_cute_rosegold_pearl.webp",origPrice:6500},
{id:"fig_78_f_cute_opal_earmuff",type:"figurine",name:"스노우 화이트×오팔 펄 전기 스쿠터 · 퍼 이어머프",rarity:"mythic",rarityLabel:"신화",price:17500,num:"78",genderLabel:"여",bike:"스노우 화이트×오팔 펄 전기 스쿠터 · 홀로그램 탑박스",tagline:"보송 퍼 이어머프 헬멧과 홀로그램 탑박스 — 스노우 화이트×오팔 펄 전기 스쿠터의 신화.",season:5,tierNumber:5,pack:"여성 감성·아기자기 팩",thumb:"thumbs/fig_78_f_cute_opal_earmuff.webp",asset:"items/fig_78_f_cute_opal_earmuff.webp",origPrice:17500},
{id:"fig_79_f_cute_cherry_blossom",type:"figurine",name:"체리 블라썸 투어러 스쿠터 · 꽃잎 엠보싱 바이저",rarity:"eternal",rarityLabel:"이터널",price:165000,num:"79",genderLabel:"여",bike:"체리 블라썸(벚꽃 핑크×아이보리) 투어러 스쿠터 · 크리스탈 페탈 받침대",tagline:"꽃잎 엠보싱 바이저와 크리스탈 페탈 받침대 — 벚꽃 핑크×아이보리 투어러 스쿠터의 이터널.",season:5,tierNumber:9,pack:"여성 감성·아기자기 팩",thumb:"thumbs/fig_79_f_cute_cherry_blossom.webp",asset:"items/fig_79_f_cute_cherry_blossom.webp",origPrice:165000},
{id:"fig_80_f_cute_rosegold_crown",type:"figurine",name:"옵시디언 벨벳×로즈골드 · 24K 왕관 헬멧",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:420000,num:"80",genderLabel:"여",bike:"옵시디언 벨벳×샴페인 로즈골드 럭셔리 스쿠터 · 24K 로즈골드 왕관",tagline:"24K 로즈골드 왕관 포인트 헬멧과 옵시디언 벨벳 — 아기자기 팩을 장식하는 10단계 맥시멈 블랙.",season:5,tierNumber:10,pack:"여성 감성·아기자기 팩",thumb:"thumbs/fig_80_f_cute_rosegold_crown.webp",asset:"items/fig_80_f_cute_rosegold_crown.webp",origPrice:420000},
 
{id:"part_bike_gold_trim",type:"part",name:"바이크 색상 · 옵시디언×골드 트림",rarity:"legend",rarityLabel:"레전드",price:6500,part:"bike_gold_trim"},
{id:"part_bike_crimson_red",type:"part",name:"바이크 색상 · 크림슨 레드",rarity:"rare",rarityLabel:"레어",price:780,part:"bike_crimson_red"},
{id:"part_bike_deep_green",type:"part",name:"바이크 색상 · 딥 그린",rarity:"rare",rarityLabel:"레어",price:650,part:"bike_deep_green"},
{id:"part_bike_orange",type:"part",name:"바이크 색상 · 오렌지",rarity:"rare",rarityLabel:"레어",price:620,part:"bike_orange"},
{id:"part_bike_pearl_white",type:"part",name:"바이크 색상 · 펄 화이트",rarity:"rare",rarityLabel:"레어",price:620,part:"bike_pearl_white"},
{id:"part_bike_matte_gray",type:"part",name:"바이크 색상 · 매트 그레이",rarity:"common",rarityLabel:"일반",price:200,part:"bike_matte_gray"},
{id:"part_bike_mint",type:"part",name:"바이크 색상 · 민트",rarity:"common",rarityLabel:"일반",price:180,part:"bike_mint"},
{id:"part_bike_skyblue",type:"part",name:"바이크 색상 · 스카이 블루",rarity:"common",rarityLabel:"일반",price:180,part:"bike_skyblue"},
{id:"part_outfit_crimson_white",type:"part",name:"복장 · 임페리얼 크림슨·화이트",rarity:"unique",rarityLabel:"유니크",price:2200,part:"outfit_crimson_white"},
{id:"part_outfit_olive_cargo",type:"part",name:"복장 · 올리브 카고 유틸리티",rarity:"rare",rarityLabel:"레어",price:760,part:"outfit_olive_cargo"},
{id:"part_outfit_summer_tank",type:"part",name:"복장 · 화이트 민소매·반바지",rarity:"common",rarityLabel:"일반",price:250,part:"outfit_summer_tank"},
{id:"part_shoes_clog_black_gold",type:"part",name:"신발 · 블랙×골드 프리미엄 클로그",rarity:"legend",rarityLabel:"레전드",price:6000,part:"shoes_clog_black_gold"},
{id:"part_shoes_clogs",type:"part",name:"신발 · 화이트 무지 구멍 클로그",rarity:"rare",rarityLabel:"레어",price:620,part:"shoes_clogs"},
{id:"part_hair_twoblock_ash",type:"part",name:"헤어 · 투블럭 애쉬",rarity:"rare",rarityLabel:"레어",price:700,part:"hair_twoblock_ash"},
{id:"part_hair_bob",type:"part",name:"헤어 · 단발 보브",rarity:"rare",rarityLabel:"레어",price:650,part:"hair_bob"},
{id:"part_hair_ponytail",type:"part",name:"헤어 · 포니테일",rarity:"rare",rarityLabel:"레어",price:650,part:"hair_ponytail"},
{id:"part_hair_wavy_brown",type:"part",name:"헤어 · 사이드 웨이브 브라운",rarity:"rare",rarityLabel:"레어",price:650,part:"hair_wavy_brown"},
{id:"part_helm_carbon_matte",type:"part",name:"헬멧 · 카본 매트 풀페이스",rarity:"legend",rarityLabel:"레전드",price:5500,part:"helm_carbon_matte"},
{id:"part_helm_full_black_gold",type:"part",name:"헬멧 · 풀페이스 블랙×골드",rarity:"unique",rarityLabel:"유니크",price:2200,part:"helm_full_black_gold"},
{id:"part_helm_retro_cream",type:"part",name:"헬멧 · 레트로 크림 버블",rarity:"rare",rarityLabel:"레어",price:800,part:"helm_retro_cream"},
{id:"part_helm_open_black",type:"part",name:"헬멧 · 오픈페이스 블랙",rarity:"rare",rarityLabel:"레어",price:650,part:"helm_open_black"},
{id:"part_box_gold",type:"part",name:"배달통 · 24K 골드 탑박스",rarity:"mythic",rarityLabel:"신화",price:15000,part:"box_gold"},
{id:"part_box_black_soft",type:"part",name:"배달통 · 블랙 110L 소프트 쿨러백",rarity:"legend",rarityLabel:"레전드",price:6000,part:"box_black_soft"},
{id:"part_box_matte_black_100l",type:"part",name:"배달통 · 매트 블랙 100L 탑박스",rarity:"legend",rarityLabel:"레전드",price:5000,part:"box_matte_black_100l"},
{id:"part_box_silver_alu",type:"part",name:"배달통 · 실버 알루 85L",rarity:"unique",rarityLabel:"유니크",price:2000,part:"box_silver_alu"},
{id:"part_face_tired",type:"part",name:"표정 · 야간 다크서클",rarity:"common",rarityLabel:"일반",price:230,part:"face_tired"},
{id:"part_face_cool",type:"part",name:"표정 · 쿨한 시크",rarity:"common",rarityLabel:"일반",price:220,part:"face_cool"},
{id:"part_face_wink",type:"part",name:"표정 · 윙크",rarity:"common",rarityLabel:"일반",price:200,part:"face_wink"},
{id:"part_face_smile",type:"part",name:"표정 · 활짝 웃음",rarity:"common",rarityLabel:"일반",price:180,part:"face_smile"},
{id:"part_acc_goggles",type:"part",name:"악세사리 · 미러 고글",rarity:"rare",rarityLabel:"레어",price:620,part:"acc_goggles"},
{id:"part_acc_winter_mitts",type:"part",name:"악세사리 · 방한 토시",rarity:"common",rarityLabel:"일반",price:240,part:"acc_winter_mitts"},
{id:"part_hair_twin_tails",type:"part",name:"헤어 · 하이 사이드 테일",rarity:"rare",rarityLabel:"레어",price:800,part:"hair_twin_tails",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_twin_tails.webp"},
{id:"part_hair_buzz_silver",type:"part",name:"헤어 · 실버 반삭",rarity:"rare",rarityLabel:"레어",price:780,part:"hair_buzz_silver",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_buzz_silver.webp"},
{id:"part_hair_long_straight",type:"part",name:"헤어 · 롱 스트레이트",rarity:"rare",rarityLabel:"레어",price:750,part:"hair_long_straight",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_long_straight.webp"},
{id:"part_hair_buzz_wine",type:"part",name:"헤어 · 와인 레드 반삭",rarity:"rare",rarityLabel:"레어",price:720,part:"hair_buzz_wine",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_buzz_wine.webp"},
{id:"part_hair_buzz_blonde",type:"part",name:"헤어 · 탈색 금발 반삭",rarity:"rare",rarityLabel:"레어",price:700,part:"hair_buzz_blonde",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_buzz_blonde.webp"},
{id:"part_hair_perm_volume",type:"part",name:"헤어 · 볼륨 애즈펌",rarity:"rare",rarityLabel:"레어",price:700,part:"hair_perm_volume",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_perm_volume.webp"},
{id:"part_hair_buzz_blueblack",type:"part",name:"헤어 · 블루 블랙 반삭",rarity:"rare",rarityLabel:"레어",price:680,part:"hair_buzz_blueblack",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_buzz_blueblack.webp"},
{id:"part_hair_buzz_milktea",type:"part",name:"헤어 · 밀크티 베이지 반삭",rarity:"rare",rarityLabel:"레어",price:660,part:"hair_buzz_milktea",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_buzz_milktea.webp"},
{id:"part_hair_buzz_ash",type:"part",name:"헤어 · 애쉬 그레이 반삭",rarity:"rare",rarityLabel:"레어",price:650,part:"hair_buzz_ash",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_buzz_ash.webp"},
{id:"part_hair_slick_back",type:"part",name:"헤어 · 올백 리젠트",rarity:"rare",rarityLabel:"레어",price:650,part:"hair_slick_back",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_slick_back.webp"},
{id:"part_hair_beanie_knit",type:"part",name:"헤어 · 비니 착용 숏헤어",rarity:"rare",rarityLabel:"레어",price:620,part:"hair_beanie_knit",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_beanie_knit.webp"},
{id:"part_hair_buzz_choco",type:"part",name:"헤어 · 초코 브라운 반삭",rarity:"rare",rarityLabel:"레어",price:620,part:"hair_buzz_choco",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_buzz_choco.webp"},
{id:"part_hair_side_part",type:"part",name:"헤어 · 5:5 가르마",rarity:"rare",rarityLabel:"레어",price:600,part:"hair_side_part",slot:"hair",category:"헤어",tierNumber:2,asset:"assets/parts_128/wave2/hair_side_part.webp"},
{id:"part_hair_crop_fringe",type:"part",name:"헤어 · 크롭 덮머리",rarity:"common",rarityLabel:"일반",price:220,part:"hair_crop_fringe",slot:"hair",category:"헤어",tierNumber:1,asset:"assets/parts_128/wave2/hair_crop_fringe.webp"},
{id:"part_hair_buzz_cut",type:"part",name:"헤어 · 버즈컷 반삭",rarity:"common",rarityLabel:"일반",price:180,part:"hair_buzz_cut",slot:"hair",category:"헤어",tierNumber:1,asset:"assets/parts_128/wave2/hair_buzz_cut.webp"},
{id:"part_face_sunglasses_mirror",type:"part",name:"표정 · 미러 렌즈 선글라스",rarity:"unique",rarityLabel:"유니크",price:2000,part:"face_sunglasses_mirror",slot:"face",category:"얼굴",tierNumber:3,asset:"assets/parts_128/wave2/face_sunglasses_mirror.webp"},
{id:"part_face_full_beard",type:"part",name:"표정 · 덥수룩한 수염",rarity:"rare",rarityLabel:"레어",price:600,part:"face_full_beard",slot:"face",category:"얼굴",tierNumber:2,asset:"assets/parts_128/wave2/face_full_beard.webp"},
{id:"part_face_sunglasses",type:"part",name:"표정 · 선글라스",rarity:"rare",rarityLabel:"레어",price:600,part:"face_sunglasses",slot:"face",category:"얼굴",tierNumber:2,asset:"assets/parts_128/wave2/face_sunglasses.webp"},
{id:"part_face_stubble_beard",type:"part",name:"표정 · 깔끔한 수염",rarity:"common",rarityLabel:"일반",price:230,part:"face_stubble_beard",slot:"face",category:"얼굴",tierNumber:1,asset:"assets/parts_128/wave2/face_stubble_beard.webp"},
{id:"part_face_angry",type:"part",name:"표정 · 열받음",rarity:"common",rarityLabel:"일반",price:200,part:"face_angry",slot:"face",category:"얼굴",tierNumber:1,asset:"assets/parts_128/wave2/face_angry.webp"},
{id:"part_face_tired_smile",type:"part",name:"표정 · 피곤한 웃음",rarity:"common",rarityLabel:"일반",price:200,part:"face_tired_smile",slot:"face",category:"얼굴",tierNumber:1,asset:"assets/parts_128/wave2/face_tired_smile.webp"},
{id:"part_face_sleepy",type:"part",name:"표정 · 졸림",rarity:"common",rarityLabel:"일반",price:190,part:"face_sleepy",slot:"face",category:"얼굴",tierNumber:1,asset:"assets/parts_128/wave2/face_sleepy.webp"},
{id:"part_face_sweat",type:"part",name:"표정 · 땀방울 폭염",rarity:"common",rarityLabel:"일반",price:190,part:"face_sweat",slot:"face",category:"얼굴",tierNumber:1,asset:"assets/parts_128/wave2/face_sweat.webp"},
{id:"part_face_mustache",type:"part",name:"표정 · 콧수염",rarity:"common",rarityLabel:"일반",price:180,part:"face_mustache",slot:"face",category:"얼굴",tierNumber:1,asset:"assets/parts_128/wave2/face_mustache.webp"},
{id:"part_face_bandaid",type:"part",name:"표정 · 얼굴 반창고",rarity:"common",rarityLabel:"일반",price:170,part:"face_bandaid",slot:"face",category:"얼굴",tierNumber:1,asset:"assets/parts_128/wave2/face_bandaid.webp"},
{id:"part_face_blush",type:"part",name:"표정 · 볼터치",rarity:"common",rarityLabel:"일반",price:160,part:"face_blush",slot:"face",category:"얼굴",tierNumber:1,asset:"assets/parts_128/wave2/face_blush.webp"},
{id:"part_outfit_techwear_shell",type:"part",name:"복장 · 테크웨어 쉘",rarity:"legend",rarityLabel:"레전드",price:6000,part:"outfit_techwear_shell",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/wave2/outfit_techwear_shell.webp"},
{id:"part_outfit_leather_jacket",type:"part",name:"복장 · 가죽 라이더 재킷",rarity:"legend",rarityLabel:"레전드",price:5500,part:"outfit_leather_jacket",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/wave2/outfit_leather_jacket.webp"},
{id:"part_outfit_rain_suit_black",type:"part",name:"복장 · 매트 블랙 2피스 테크 레인슈트",rarity:"unique",rarityLabel:"유니크",price:2400,part:"outfit_rain_suit_black",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/wave2/outfit_rain_suit_black.webp"},
{id:"part_outfit_rain_suit_neon",type:"part",name:"복장 · 네온 옐로우 2피스 테크 레인슈트",rarity:"unique",rarityLabel:"유니크",price:2400,part:"outfit_rain_suit_neon",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/wave2/outfit_rain_suit_neon.webp"},
{id:"part_outfit_rain_suit_olive",type:"part",name:"복장 · 올리브 2피스 테크 레인슈트",rarity:"unique",rarityLabel:"유니크",price:2400,part:"outfit_rain_suit_olive",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/wave2/outfit_rain_suit_olive.webp"},
{id:"part_outfit_winter_padding",type:"part",name:"복장 · 방한 롱패딩",rarity:"unique",rarityLabel:"유니크",price:2300,part:"outfit_winter_padding",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/wave2/outfit_winter_padding.webp"},
{id:"part_outfit_rain_poncho_black",type:"part",name:"복장 · 매트 블랙 롱 판초 우비",rarity:"rare",rarityLabel:"레어",price:820,part:"outfit_rain_poncho_black",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave2/outfit_rain_poncho_black.webp"},
{id:"part_outfit_rain_poncho_neon",type:"part",name:"복장 · 네온 옐로우 롱 판초 우비",rarity:"rare",rarityLabel:"레어",price:820,part:"outfit_rain_poncho_neon",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave2/outfit_rain_poncho_neon.webp"},
{id:"part_outfit_rain_poncho_olive",type:"part",name:"복장 · 올리브 롱 판초 우비",rarity:"rare",rarityLabel:"레어",price:820,part:"outfit_rain_poncho_olive",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave2/outfit_rain_poncho_olive.webp"},
{id:"part_outfit_hivis_vest",type:"part",name:"복장 · 형광 안전 조끼",rarity:"rare",rarityLabel:"레어",price:700,part:"outfit_hivis_vest",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave2/outfit_hivis_vest.webp"},
{id:"part_outfit_cooling_sleeves",type:"part",name:"복장 · 여름 냉감 토시 세트",rarity:"rare",rarityLabel:"레어",price:640,part:"outfit_cooling_sleeves",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave2/outfit_cooling_sleeves.webp"},
{id:"part_outfit_raincoat_classic_black",type:"part",name:"복장 · 국민 클래식 현장 우의 · 매트 블랙",rarity:"common",rarityLabel:"일반",price:250,part:"outfit_raincoat_classic_black",slot:"outfit",category:"상의",tierNumber:1,asset:"assets/parts_128/wave2/outfit_raincoat_classic_black.webp"},
{id:"part_outfit_raincoat_classic_frost",type:"part",name:"복장 · 국민 클래식 현장 우의 · 프로스트 화이트",rarity:"common",rarityLabel:"일반",price:250,part:"outfit_raincoat_classic_frost",slot:"outfit",category:"상의",tierNumber:1,asset:"assets/parts_128/wave2/outfit_raincoat_classic_frost.webp"},
{id:"part_outfit_raincoat_classic_navy",type:"part",name:"복장 · 국민 클래식 현장 우의 · 네이비",rarity:"common",rarityLabel:"일반",price:250,part:"outfit_raincoat_classic_navy",slot:"outfit",category:"상의",tierNumber:1,asset:"assets/parts_128/wave2/outfit_raincoat_classic_navy.webp"},
{id:"part_outfit_raincoat_classic_yellow",type:"part",name:"복장 · 국민 클래식 현장 우의 · 클래식 옐로우",rarity:"common",rarityLabel:"일반",price:250,part:"outfit_raincoat_classic_yellow",slot:"outfit",category:"상의",tierNumber:1,asset:"assets/parts_128/wave2/outfit_raincoat_classic_yellow.webp"},
{id:"part_outfit_hoodie_zip",type:"part",name:"복장 · 차콜 후드집업",rarity:"common",rarityLabel:"일반",price:240,part:"outfit_hoodie_zip",slot:"outfit",category:"상의",tierNumber:1,asset:"assets/parts_128/wave2/outfit_hoodie_zip.webp"},
{id:"part_shoes_gold_boots",type:"part",name:"신발 · 맥시멈 골드 부츠",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:320000,part:"shoes_gold_boots",slot:"shoes",category:"신발",tierNumber:10,asset:"assets/parts_128/wave2/shoes_gold_boots.webp"},
{id:"part_shoes_carbon_boots",type:"part",name:"신발 · 카본 라이딩 부츠",rarity:"legend",rarityLabel:"레전드",price:6200,part:"shoes_carbon_boots",slot:"shoes",category:"신발",tierNumber:4,asset:"assets/parts_128/wave2/shoes_carbon_boots.webp"},
{id:"part_shoes_buckle_slipper",type:"part",name:"신발 · 메탈 버클 프리미엄 슬리퍼",rarity:"legend",rarityLabel:"레전드",price:5200,part:"shoes_buckle_slipper",slot:"shoes",category:"신발",tierNumber:4,asset:"assets/parts_128/wave2/shoes_buckle_slipper.webp"},
{id:"part_shoes_clog_neon_lime",type:"part",name:"신발 · 네온 라임 커스텀 클로그",rarity:"unique",rarityLabel:"유니크",price:2200,part:"shoes_clog_neon_lime",slot:"shoes",category:"신발",tierNumber:3,asset:"assets/parts_128/wave2/shoes_clog_neon_lime.webp"},
{id:"part_shoes_work_boots",type:"part",name:"신발 · 브라운 작업화",rarity:"unique",rarityLabel:"유니크",price:2100,part:"shoes_work_boots",slot:"shoes",category:"신발",tierNumber:3,asset:"assets/parts_128/wave2/shoes_work_boots.webp"},
{id:"part_shoes_hightop_sneakers",type:"part",name:"신발 · 화이트 하이탑 스니커즈",rarity:"unique",rarityLabel:"유니크",price:2000,part:"shoes_hightop_sneakers",slot:"shoes",category:"신발",tierNumber:3,asset:"assets/parts_128/wave2/shoes_hightop_sneakers.webp"},
{id:"part_shoes_rain_boots",type:"part",name:"신발 · 매트 블랙 방수 장화",rarity:"rare",rarityLabel:"레어",price:800,part:"shoes_rain_boots",slot:"shoes",category:"신발",tierNumber:2,asset:"assets/parts_128/wave2/shoes_rain_boots.webp"},
{id:"part_shoes_side_line_sneaker",type:"part",name:"신발 · 트리플 라인 스니커즈",rarity:"rare",rarityLabel:"레어",price:650,part:"shoes_side_line_sneaker",slot:"shoes",category:"신발",tierNumber:2,asset:"assets/parts_128/wave2/shoes_side_line_sneaker.webp"},
{id:"part_shoes_slide_gray",type:"part",name:"신발 · 그레이 무지 슬라이드",rarity:"common",rarityLabel:"일반",price:150,part:"shoes_slide_gray",slot:"shoes",category:"신발",tierNumber:1,asset:"assets/parts_128/wave2/shoes_slide_gray.webp"},
{id:"part_acc_smartwatch",type:"part",name:"악세사리 · 스마트워치",rarity:"unique",rarityLabel:"유니크",price:2000,part:"acc_smartwatch",slot:"accessory",category:"악세사리",tierNumber:3,asset:"assets/parts_128/wave2/acc_smartwatch.webp"},
{id:"part_acc_balaclava_neckwarmer",type:"part",name:"악세사리 · 넥워머+바라클라바",rarity:"rare",rarityLabel:"레어",price:780,part:"acc_balaclava_neckwarmer",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/wave2/acc_balaclava_neckwarmer.webp"},
{id:"part_acc_radio",type:"part",name:"악세사리 · 무전기",rarity:"rare",rarityLabel:"레어",price:760,part:"acc_radio",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/wave2/acc_radio.webp"},
{id:"part_acc_thermal_pouch",type:"part",name:"악세사리 · 보온 배달 파우치",rarity:"rare",rarityLabel:"레어",price:680,part:"acc_thermal_pouch",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/wave2/acc_thermal_pouch.webp"},
{id:"part_acc_drink_carrier",type:"part",name:"악세사리 · 음료 2구 캐리어",rarity:"common",rarityLabel:"일반",price:240,part:"acc_drink_carrier",slot:"accessory",category:"악세사리",tierNumber:1,asset:"assets/parts_128/wave2/acc_drink_carrier.webp"},
{id:"part_acc_neck_towel",type:"part",name:"악세사리 · 목수건",rarity:"common",rarityLabel:"일반",price:160,part:"acc_neck_towel",slot:"accessory",category:"악세사리",tierNumber:1,asset:"assets/parts_128/wave2/acc_neck_towel.webp"},
{id:"part_outfit_armor_riding_jacket",type:"part",name:"복장 · 어깨·팔꿈치 보호대 내장 라이딩 재킷",rarity:"legend",rarityLabel:"레전드",price:5800,part:"outfit_armor_riding_jacket",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/wave3/outfit_armor_riding_jacket.webp"},
{id:"part_outfit_winter_jumpsuit_black",type:"part",name:"복장 · 기모 방한 우주복 · 매트 블랙",rarity:"unique",rarityLabel:"유니크",price:2400,part:"outfit_winter_jumpsuit_black",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/wave3/outfit_winter_jumpsuit_black.webp"},
{id:"part_outfit_winter_jumpsuit_khaki",type:"part",name:"복장 · 기모 방한 우주복 · 카키",rarity:"unique",rarityLabel:"유니크",price:2400,part:"outfit_winter_jumpsuit_khaki",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/wave3/outfit_winter_jumpsuit_khaki.webp"},
{id:"part_outfit_winter_jumpsuit_navy",type:"part",name:"복장 · 기모 방한 우주복 · 딥 네이비",rarity:"unique",rarityLabel:"유니크",price:2400,part:"outfit_winter_jumpsuit_navy",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/wave3/outfit_winter_jumpsuit_navy.webp"},
{id:"part_outfit_padded_pants_set",type:"part",name:"복장 · 방한 패딩 바지 세트 (매트 블랙 + 이중 무릎)",rarity:"unique",rarityLabel:"유니크",price:2100,part:"outfit_padded_pants_set",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/wave3/outfit_padded_pants_set.webp"},
{id:"part_outfit_twotone_hivis_raincoat",type:"part",name:"복장 · 투톤 형광 우의 (형광그린×차콜그레이)",rarity:"rare",rarityLabel:"레어",price:850,part:"outfit_twotone_hivis_raincoat",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave3/outfit_twotone_hivis_raincoat.webp"},
{id:"part_outfit_long_coat_hivis_raincoat",type:"part",name:"복장 · 롱 코트형 원피스 형광 우의",rarity:"rare",rarityLabel:"레어",price:800,part:"outfit_long_coat_hivis_raincoat",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave3/outfit_long_coat_hivis_raincoat.webp"},
{id:"part_outfit_cooling_mesh_vest_charcoal",type:"part",name:"복장 · 여름 쿨링 메쉬 조끼 세트 · 차콜",rarity:"rare",rarityLabel:"레어",price:700,part:"outfit_cooling_mesh_vest_charcoal",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave3/outfit_cooling_mesh_vest_charcoal.webp"},
{id:"part_outfit_cooling_mesh_vest_neon",type:"part",name:"복장 · 여름 쿨링 메쉬 조끼 세트 · 네온",rarity:"rare",rarityLabel:"레어",price:700,part:"outfit_cooling_mesh_vest_neon",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/wave3/outfit_cooling_mesh_vest_neon.webp"},
{id:"part_shoes_winter_fur_boots",type:"part",name:"신발 · 미끄럼방지 방한 털부츠",rarity:"rare",rarityLabel:"레어",price:680,part:"shoes_winter_fur_boots",slot:"shoes",category:"신발",tierNumber:2,asset:"assets/parts_128/wave3/shoes_winter_fur_boots.webp"},
{id:"part_shoes_rain_cover_black",type:"part",name:"신발 · 매트 블랙 방수 신발 커버 (덧신)",rarity:"common",rarityLabel:"일반",price:250,part:"shoes_rain_cover_black",slot:"shoes",category:"신발",tierNumber:1,asset:"assets/parts_128/wave3/shoes_rain_cover_black.webp"},
{id:"part_shoes_rain_cover_clear",type:"part",name:"신발 · 투명 방수 신발 커버 (덧신)",rarity:"common",rarityLabel:"일반",price:250,part:"shoes_rain_cover_clear",slot:"shoes",category:"신발",tierNumber:1,asset:"assets/parts_128/wave3/shoes_rain_cover_clear.webp"},
{id:"part_hat_usppa_earflap_black",type:"part",name:"모자 · 귀달이 군밤모자 · 매트 블랙",rarity:"common",rarityLabel:"일반",price:240,part:"hat_usppa_earflap_black",slot:"hat",category:"모자",tierNumber:1,asset:"assets/parts_128/wave3/hat_usppa_earflap_black.webp"},
{id:"part_hat_usppa_earflap_khaki",type:"part",name:"모자 · 귀달이 군밤모자 · 카키",rarity:"common",rarityLabel:"일반",price:240,part:"hat_usppa_earflap_khaki",slot:"hat",category:"모자",tierNumber:1,asset:"assets/parts_128/wave3/hat_usppa_earflap_khaki.webp"},
{id:"part_helm_open_white_short_visor",type:"part",name:"헬멧 · 화이트 오픈페이스 헬멧 + 숏 챙 + 인터콤",rarity:"rare",rarityLabel:"레어",price:850,part:"helm_open_white_short_visor",slot:"helmet",category:"헬멧",tierNumber:2,asset:"assets/parts_128/wave3/helm_open_white_short_visor.webp"},
{id:"part_acc_carbon_knuckle_gloves",type:"part",name:"악세사리 · 카본 너클 방한장갑",rarity:"unique",rarityLabel:"유니크",price:2100,part:"acc_carbon_knuckle_gloves",slot:"accessory",category:"장갑",tierNumber:3,asset:"assets/parts_128/wave3/acc_carbon_knuckle_gloves.webp"},
{id:"part_acc_handle_mitts_pvc_cover",type:"part",name:"악세사리 · 대형 핸들 방한토시 + 투명 PVC 방수커버",rarity:"rare",rarityLabel:"레어",price:850,part:"acc_handle_mitts_pvc_cover",slot:"accessory",category:"핸들",tierNumber:2,asset:"assets/parts_128/wave3/acc_handle_mitts_pvc_cover.webp"},
{id:"part_acc_handle_mitts_large_reflective",type:"part",name:"악세사리 · 대형 핸들 방한토시 (네오프렌 + 고휘도 반사띠)",rarity:"rare",rarityLabel:"레어",price:820,part:"acc_handle_mitts_large_reflective",slot:"accessory",category:"핸들",tierNumber:2,asset:"assets/parts_128/wave3/acc_handle_mitts_large_reflective.webp"},
{id:"part_acc_phone_mount_cupholder",type:"part",name:"악세사리 · 스마트폰 방수 거치대 + 컵홀더",rarity:"rare",rarityLabel:"레어",price:780,part:"acc_phone_mount_cupholder",slot:"accessory",category:"핸들",tierNumber:2,asset:"assets/parts_128/wave3/acc_phone_mount_cupholder.webp"},
{id:"part_acc_knee_warmer_shell_reflective",type:"part",name:"악세사리 · 방한 무릎토시 (반사띠 방수 쉘)",rarity:"rare",rarityLabel:"레어",price:680,part:"acc_knee_warmer_shell_reflective",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/wave3/acc_knee_warmer_shell_reflective.webp"},
{id:"part_acc_convertible_winter_gloves",type:"part",name:"악세사리 · 벙어리↔손가락 전환 방한장갑",rarity:"rare",rarityLabel:"레어",price:640,part:"acc_convertible_winter_gloves",slot:"accessory",category:"장갑",tierNumber:2,asset:"assets/parts_128/wave3/acc_convertible_winter_gloves.webp"},
{id:"part_acc_mesh_nose_balaclava",type:"part",name:"악세사리 · 입체 메쉬 코뚫림 바라클라바",rarity:"rare",rarityLabel:"레어",price:640,part:"acc_mesh_nose_balaclava",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/wave3/acc_mesh_nose_balaclava.webp"},
{id:"part_acc_knee_warmer_sherpa",type:"part",name:"악세사리 · 방한 무릎토시 (벨보아 기모 블랙)",rarity:"rare",rarityLabel:"레어",price:620,part:"acc_knee_warmer_sherpa",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/wave3/acc_knee_warmer_sherpa.webp"},
{id:"part_acc_handle_mini_umbrella",type:"part",name:"악세사리 · 핸들 미니 우산 (블랙)",rarity:"common",rarityLabel:"일반",price:250,part:"acc_handle_mini_umbrella",slot:"accessory",category:"핸들",tierNumber:1,asset:"assets/parts_128/wave3/acc_handle_mini_umbrella.webp"},
{id:"part_outfit_winter_shearling_mustang",type:"part",name:"복장 · 블랙 시어링 무스탕 라이더 재킷",rarity:"mythic",rarityLabel:"신화",price:17500,part:"outfit_winter_shearling_mustang",slot:"outfit",category:"상의",tierNumber:5,asset:"assets/parts_128/winter_peak/outfit_winter_shearling_mustang.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_outfit_winter_led_heated_vest",type:"part",name:"복장 · LED 발열조끼 + 기모 후드 레이어드",rarity:"legend",rarityLabel:"레전드",price:6400,part:"outfit_winter_led_heated_vest",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/winter_peak/outfit_winter_led_heated_vest.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_outfit_winter_n3b_parka_black",type:"part",name:"복장 · 혹한기 퍼 트림 N3B 파카 (매트 블랙)",rarity:"legend",rarityLabel:"레전드",price:6200,part:"outfit_winter_n3b_parka_black",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/winter_peak/outfit_winter_n3b_parka_black.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_outfit_winter_n3b_parka_olive",type:"part",name:"복장 · 혹한기 퍼 트림 N3B 파카 (다크 올리브)",rarity:"legend",rarityLabel:"레전드",price:6200,part:"outfit_winter_n3b_parka_olive",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/winter_peak/outfit_winter_n3b_parka_olive.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_outfit_winter_ivory_short_puffer",type:"part",name:"복장 · 아이보리 숏 푸퍼 패딩",rarity:"unique",rarityLabel:"유니크",price:2300,part:"outfit_winter_ivory_short_puffer",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/winter_peak/outfit_winter_ivory_short_puffer.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_hat_winter_fleece_short_beanie",type:"part",name:"모자 · 플리스 숏 비니 + 보온 귀마개",rarity:"rare",rarityLabel:"레어",price:820,part:"hat_winter_fleece_short_beanie",slot:"hat",category:"모자",tierNumber:2,asset:"assets/parts_128/winter_peak/hat_winter_fleece_short_beanie.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_acc_winter_navy_check_muffler",type:"part",name:"악세사리 · 매트 네이비 체크 울 머플러",rarity:"rare",rarityLabel:"레어",price:780,part:"acc_winter_navy_check_muffler",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/winter_peak/acc_winter_navy_check_muffler.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_acc_winter_red_check_muffler",type:"part",name:"악세사리 · 레드 체크 울 머플러 (레트로 겨울)",rarity:"rare",rarityLabel:"레어",price:780,part:"acc_winter_red_check_muffler",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/winter_peak/acc_winter_red_check_muffler.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_box_addon_winter_snow_cover",type:"part",name:"배달통 부속 · 눈 쌓인 배달통 커버",rarity:"legend",rarityLabel:"레전드",price:6000,part:"box_addon_winter_snow_cover",slot:"box_addon",category:"배달통",tierNumber:4,asset:"assets/parts_128/winter_peak/box_addon_winter_snow_cover.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_handle_gear_winter_heated_grip",type:"part",name:"핸들 악세사리 · 오렌지 열선 그립 발광 핸들",rarity:"legend",rarityLabel:"레전드",price:5800,part:"handle_gear_winter_heated_grip",slot:"handle_gear",category:"핸들",tierNumber:4,asset:"assets/parts_128/winter_peak/handle_gear_winter_heated_grip.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_fx_winter_frost_aura",type:"part",name:"이펙트 · 얼음 결정 빙결 아우라 (윈터 프로스트)",rarity:"mythic",rarityLabel:"신화",price:18000,part:"fx_winter_frost_aura",slot:"fx",category:"오라",tierNumber:5,asset:"assets/parts_128/winter_peak/fx_winter_frost_aura.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_fx_winter_breath_vapor",type:"part",name:"이펙트 · 하얀 입김 이펙트",rarity:"rare",rarityLabel:"레어",price:820,part:"fx_winter_breath_vapor",slot:"fx",category:"오라",tierNumber:2,asset:"assets/parts_128/winter_peak/fx_winter_breath_vapor.webp",season:{code:"hanpa",label:"2027 1월 한파 시즌 한정",endsAt:"2027-02-28T14:59:59Z"}},
{id:"part_outfit_xmas_santa",type:"part",name:"복장 · 산타 벨벳 풀세트",rarity:"legend",rarityLabel:"레전드",price:6500,part:"outfit_xmas_santa",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/xmas/outfit_xmas_santa.webp",season:{code:"xmas_2026",label:"2026 크리스마스 한정",endsAt:"2026-12-31T14:59:59Z"}},
{id:"part_hat_xmas_santa",type:"part",name:"모자 · 산타 모자",rarity:"unique",rarityLabel:"유니크",price:2200,part:"hat_xmas_santa",slot:"hat",category:"모자",tierNumber:3,asset:"assets/parts_128/xmas/hat_xmas_santa.webp",season:{code:"xmas_2026",label:"2026 크리스마스 한정",endsAt:"2026-12-31T14:59:59Z"}},
{id:"part_box_xmas_tree",type:"part",name:"배달통 · 크리스마스 트리 배달통",rarity:"mythic",rarityLabel:"신화",price:17500,part:"box_xmas_tree",slot:"box",category:"배달통",tierNumber:5,asset:"assets/parts_128/xmas/box_xmas_tree.webp",season:{code:"xmas_2026",label:"2026 크리스마스 한정",endsAt:"2026-12-31T14:59:59Z"}},
{id:"part_box_xmas_gift_ribbon",type:"part",name:"배달통 · 선물상자 리본 배달통",rarity:"legend",rarityLabel:"레전드",price:6000,part:"box_xmas_gift_ribbon",slot:"box",category:"배달통",tierNumber:4,asset:"assets/parts_128/xmas/box_xmas_gift_ribbon.webp",season:{code:"xmas_2026",label:"2026 크리스마스 한정",endsAt:"2026-12-31T14:59:59Z"}},
{id:"part_acc_xmas_reindeer",type:"part",name:"악세사리 · 루돌프 뿔 머리띠 + 빨간 코",rarity:"unique",rarityLabel:"유니크",price:2000,part:"acc_xmas_reindeer",slot:"accessory",category:"악세사리",tierNumber:3,asset:"assets/parts_128/xmas/acc_xmas_reindeer.webp",season:{code:"xmas_2026",label:"2026 크리스마스 한정",endsAt:"2026-12-31T14:59:59Z"}},
{id:"part_acc_xmas_beard",type:"part",name:"악세사리 · 산타 턱수염",rarity:"rare",rarityLabel:"레어",price:700,part:"acc_xmas_beard",slot:"accessory",category:"얼굴",tierNumber:2,asset:"assets/parts_128/xmas/acc_xmas_beard.webp",season:{code:"xmas_2026",label:"2026 크리스마스 한정",endsAt:"2026-12-31T14:59:59Z"}},
{id:"part_acc_xmas_scarf_earmuffs",type:"part",name:"악세사리 · 눈꽃 털목도리 + 방한 귀마개",rarity:"rare",rarityLabel:"레어",price:680,part:"acc_xmas_scarf_earmuffs",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/xmas/acc_xmas_scarf_earmuffs.webp",season:{code:"xmas_2026",label:"2026 크리스마스 한정",endsAt:"2026-12-31T14:59:59Z"}},
{id:"part_fx_xmas_snow_aura",type:"part",name:"이펙트 · 윈터 스노우 아우라 이펙트",rarity:"grand",rarityLabel:"그랜드",price:55000,part:"fx_xmas_snow_aura",slot:"fx",category:"오라",tierNumber:7,asset:"assets/parts_128/xmas/fx_xmas_snow_aura.webp",season:{code:"xmas_2026",label:"2026 크리스마스 한정",endsAt:"2026-12-31T14:59:59Z"}},
{id:"part_outfit_rain_twotone_lime",type:"part",name:"복장 · 투톤 클래식 현장 우의 (블랙×라임)",rarity:"rare",rarityLabel:"레어",price:780,part:"outfit_rain_twotone_lime",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/twotone_rain/outfit_rain_twotone_lime.webp"},
{id:"part_outfit_rain_twotone_orange",type:"part",name:"복장 · 투톤 클래식 현장 우의 (블랙×오렌지)",rarity:"rare",rarityLabel:"레어",price:780,part:"outfit_rain_twotone_orange",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/twotone_rain/outfit_rain_twotone_orange.webp"},
{id:"part_outfit_rain_twotone_yellow",type:"part",name:"복장 · 투톤 클래식 현장 우의 (블랙×옐로우)",rarity:"rare",rarityLabel:"레어",price:780,part:"outfit_rain_twotone_yellow",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/twotone_rain/outfit_rain_twotone_yellow.webp"},
{id:"part_outfit_summer_mesh_jacket",type:"part",name:"복장 · 썸머 풀매쉬 통풍 라이딩 재킷 (그레이×네이비)",rarity:"legend",rarityLabel:"레전드",price:6090,part:"outfit_summer_mesh_jacket",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/spring_summer_diver/outfit_summer_mesh_jacket.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_shoes_diver_flippers",type:"part",name:"신발 · 옐로우×블랙 스쿠버 오리발",rarity:"rare",rarityLabel:"레어",price:850,part:"shoes_diver_flippers",slot:"shoes",category:"신발",tierNumber:2,asset:"assets/parts_128/spring_summer_diver/shoes_diver_flippers.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_hat_diver_snorkel_mask",type:"part",name:"모자 · 오션블루 스노클 + 물안경 헤드기어",rarity:"rare",rarityLabel:"레어",price:750,part:"hat_diver_snorkel_mask",slot:"hat",category:"모자",tierNumber:2,asset:"assets/parts_128/spring_summer_diver/hat_diver_snorkel_mask.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_box_addon_summer_pineapple_cover",type:"part",name:"배달통 부속 · 파인애플 썸머 바이브 배달통 커버",rarity:"rare",rarityLabel:"레어",price:760,part:"box_addon_summer_pineapple_cover",slot:"box_addon",category:"배달통",tierNumber:2,asset:"assets/parts_128/spring_summer_diver/box_addon_summer_pineapple_cover.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_acc_summer_sport_shield_sunglasses",type:"part",name:"악세사리 · 스포츠 미러 쉴드 선글라스 (고글형)",rarity:"unique",rarityLabel:"유니크",price:1850,part:"acc_summer_sport_shield_sunglasses",slot:"accessory",category:"얼굴",tierNumber:3,asset:"assets/parts_128/spring_summer_diver/acc_summer_sport_shield_sunglasses.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_acc_summer_ice_sleeve_halfglove",type:"part",name:"악세사리 · 아이스 쿨토시 + 하프핑거 라이딩 글러브",rarity:"rare",rarityLabel:"레어",price:730,part:"acc_summer_ice_sleeve_halfglove",slot:"accessory",category:"장갑",tierNumber:2,asset:"assets/parts_128/spring_summer_diver/acc_summer_ice_sleeve_halfglove.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_acc_diver_yellow_tube",type:"part",name:"악세사리 · 옐로우 도넛 구명 튜브 (오리 헤드)",rarity:"rare",rarityLabel:"레어",price:680,part:"acc_diver_yellow_tube",slot:"accessory",category:"악세사리",tierNumber:2,asset:"assets/parts_128/spring_summer_diver/acc_diver_yellow_tube.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_acc_summer_check_bandana",type:"part",name:"악세사리 · 시그니처 체크 썸머 반다나",rarity:"common",rarityLabel:"일반",price:180,part:"acc_summer_check_bandana",slot:"accessory",category:"악세사리",tierNumber:1,asset:"assets/parts_128/spring_summer_diver/acc_summer_check_bandana.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_handle_gear_summer_mini_fan",type:"part",name:"핸들 악세사리 · 핸들바 미니 선풍기",rarity:"rare",rarityLabel:"레어",price:780,part:"handle_gear_summer_mini_fan",slot:"handle_gear",category:"핸들",tierNumber:2,asset:"assets/parts_128/spring_summer_diver/handle_gear_summer_mini_fan.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_handle_gear_summer_ice_cupholder",type:"part",name:"핸들 악세사리 · 아이스 아메리카노 핸들 컵홀더",rarity:"rare",rarityLabel:"레어",price:660,part:"handle_gear_summer_ice_cupholder",slot:"handle_gear",category:"핸들",tierNumber:2,asset:"assets/parts_128/spring_summer_diver/handle_gear_summer_ice_cupholder.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_fx_diver_rain_splash_aura",type:"part",name:"이펙트 · 폭우 물보라 + 레인보우 우산 아우라",rarity:"grand",rarityLabel:"그랜드",price:55000,part:"fx_diver_rain_splash_aura",slot:"fx",category:"오라",tierNumber:7,asset:"assets/parts_128/spring_summer_diver/fx_diver_rain_splash_aura.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_fx_spring_cherry_blossom_aura",type:"part",name:"이펙트 · 벚꽃 휘날림 봄 시즌 아우라",rarity:"legend",rarityLabel:"레전드",price:6000,part:"fx_spring_cherry_blossom_aura",slot:"fx",category:"오라",tierNumber:4,asset:"assets/parts_128/spring_summer_diver/fx_spring_cherry_blossom_aura.webp",season:{code:"spring_summer_2027",label:"2027 봄·여름 시즌 한정",endsAt:"2027-08-31T14:59:59Z"}},
{id:"part_decal_night_neon_rim_ring",type:"part",name:"차체 데칼 · 야간 네온 휠·림 포인트 링",rarity:"common",rarityLabel:"일반",price:240,part:"decal_night_neon_rim_ring",slot:"bike_decal",category:"바이크",tierNumber:1,asset:"assets/parts_128/autumn_night/decal_night_neon_rim_ring.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_outfit_autumn_check_shirt_jacket",type:"part",name:"복장 · 버건디×카멜 체크 셔츠 레이어드 재킷",rarity:"legend",rarityLabel:"레전드",price:6180,part:"outfit_autumn_check_shirt_jacket",slot:"outfit",category:"상의",tierNumber:4,asset:"assets/parts_128/autumn_night/outfit_autumn_check_shirt_jacket.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_outfit_autumn_corduroy_work_jacket",type:"part",name:"복장 · 카키 코듀로이 워크 재킷",rarity:"unique",rarityLabel:"유니크",price:2030,part:"outfit_autumn_corduroy_work_jacket",slot:"outfit",category:"상의",tierNumber:3,asset:"assets/parts_128/autumn_night/outfit_autumn_corduroy_work_jacket.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_outfit_night_reflective_windbreaker",type:"part",name:"복장 · 블랙×네온 오렌지 리플렉티브 윈드브레이커",rarity:"rare",rarityLabel:"레어",price:770,part:"outfit_night_reflective_windbreaker",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/autumn_night/outfit_night_reflective_windbreaker.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_outfit_night_360_reflective_vest",type:"part",name:"복장 · 네온 라임×실버 360도 반사 밴드 조끼",rarity:"rare",rarityLabel:"레어",price:760,part:"outfit_night_360_reflective_vest",slot:"outfit",category:"상의",tierNumber:2,asset:"assets/parts_128/autumn_night/outfit_night_360_reflective_vest.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_hat_autumn_mocha_knit_beanie",type:"part",name:"모자 · 모카 골지 니트 비니",rarity:"rare",rarityLabel:"레어",price:750,part:"hat_autumn_mocha_knit_beanie",slot:"hat",category:"모자",tierNumber:2,asset:"assets/parts_128/autumn_night/hat_autumn_mocha_knit_beanie.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_helmet_night_led_visor",type:"part",name:"헬멧 · 시그니처 시안 LED 후미등 일체형 헬멧 바이저",rarity:"unique",rarityLabel:"유니크",price:1870,part:"helmet_night_led_visor",slot:"helmet",category:"헬멧",tierNumber:3,asset:"assets/parts_128/autumn_night/helmet_night_led_visor.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_box_addon_autumn_fallen_leaf_cover",type:"part",name:"배달통 부속 · 낙엽 데칼 배달통 커버",rarity:"rare",rarityLabel:"레어",price:880,part:"box_addon_autumn_fallen_leaf_cover",slot:"box_addon",category:"배달통",tierNumber:2,asset:"assets/parts_128/autumn_night/box_addon_autumn_fallen_leaf_cover.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_box_addon_night_reflective_wing",type:"part",name:"배달통 부속 · 반사 윙 파츠 (배달통 부착)",rarity:"rare",rarityLabel:"레어",price:710,part:"box_addon_night_reflective_wing",slot:"box_addon",category:"배달통",tierNumber:2,asset:"assets/parts_128/autumn_night/box_addon_night_reflective_wing.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_acc_autumn_warm_brown_half_glove",type:"part",name:"악세사리 · 웜브라운 하프 글러브",rarity:"rare",rarityLabel:"레어",price:700,part:"acc_autumn_warm_brown_half_glove",slot:"accessory",category:"장갑",tierNumber:2,asset:"assets/parts_128/autumn_night/acc_autumn_warm_brown_half_glove.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_fx_night_firefly_trail_aura",type:"part",name:"이펙트 · 반딧불 잔상 스피드 오라",rarity:"mythic",rarityLabel:"신화",price:18000,part:"fx_night_firefly_trail_aura",slot:"fx",category:"오라",tierNumber:5,asset:"assets/parts_128/autumn_night/fx_night_firefly_trail_aura.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"part_fx_autumn_falling_maple_aura",type:"part",name:"이펙트 · 단풍 날림 오라",rarity:"legend",rarityLabel:"레전드",price:6000,part:"fx_autumn_falling_maple_aura",slot:"fx",category:"오라",tierNumber:4,asset:"assets/parts_128/autumn_night/fx_autumn_falling_maple_aura.webp",season:{code:"autumn_night_2027",label:"2027 가을·야간 시즌 한정",endsAt:"2027-11-30T14:59:59Z"}},
{id:"bundle_freeze_full",type:"set",name:"혹한기 완전 방어 풀세트",rarity:"unique",rarityLabel:"유니크",price:5130,origPrice:6040,setId:"bundle_freeze_full",setItems:["part_outfit_winter_jumpsuit_black","part_acc_handle_mitts_large_reflective","part_acc_knee_warmer_sherpa","part_hat_usppa_earflap_black","part_acc_convertible_winter_gloves","part_shoes_winter_fur_boots","part_acc_mesh_nose_balaclava"],partBundle:true,discountPct:15,savedRpm:910},
{id:"bundle_heavy_rain_full",type:"set",name:"폭우 완전 방어 풀세트",rarity:"rare",rarityLabel:"레어",price:3110,origPrice:3660,setId:"bundle_heavy_rain_full",setItems:["part_outfit_twotone_hivis_raincoat","part_acc_handle_mitts_pvc_cover","part_acc_phone_mount_cupholder","part_acc_handle_mini_umbrella","part_shoes_rain_cover_clear","part_acc_knee_warmer_shell_reflective"],partBundle:true,discountPct:15,savedRpm:550},
{id:"bundle_winter_starter",type:"set",name:"입문 한파팩 (4종)",rarity:"legend",rarityLabel:"레전드",price:6990,origPrice:8220,setId:"bundle_winter_starter",setItems:["part_hat_winter_fleece_short_beanie","part_acc_winter_red_check_muffler","part_fx_winter_breath_vapor","part_handle_gear_winter_heated_grip"],partBundle:true,discountPct:15,savedRpm:1230},
{id:"bundle_winter_full",type:"set",name:"혹한기 풀셋 (12종)",rarity:"mythic",rarityLabel:"신화",price:60860,origPrice:71600,setId:"bundle_winter_full",setItems:["part_outfit_winter_led_heated_vest","part_outfit_winter_shearling_mustang","part_outfit_winter_n3b_parka_olive","part_outfit_winter_n3b_parka_black","part_outfit_winter_ivory_short_puffer","part_hat_winter_fleece_short_beanie","part_acc_winter_red_check_muffler","part_acc_winter_navy_check_muffler","part_box_addon_winter_snow_cover","part_handle_gear_winter_heated_grip","part_fx_winter_frost_aura","part_fx_winter_breath_vapor"],partBundle:true,discountPct:15,savedRpm:10740},
{id:"bundle_winter_signature",type:"set",name:"시그니처 한정 번들 (7종)",rarity:"mythic",rarityLabel:"신화",price:56190,origPrice:66100,setId:"bundle_winter_signature",setItems:["part_outfit_winter_shearling_mustang","part_fx_winter_frost_aura","part_outfit_winter_led_heated_vest","part_outfit_winter_n3b_parka_olive","part_outfit_winter_n3b_parka_black","part_box_addon_winter_snow_cover","part_handle_gear_winter_heated_grip"],partBundle:true,discountPct:15,savedRpm:9910},
{id:"bundle_xmas_full",type:"set",name:"크리스마스 한정 풀세트 (8종)",rarity:"grand",rarityLabel:"그랜드",price:76990,origPrice:90580,setId:"bundle_xmas_full",setItems:["part_outfit_xmas_santa","part_hat_xmas_santa","part_box_xmas_gift_ribbon","part_box_xmas_tree","part_acc_xmas_beard","part_acc_xmas_reindeer","part_acc_xmas_scarf_earmuffs","part_fx_xmas_snow_aura"],partBundle:true,discountPct:15,savedRpm:13590},
{id:"bundle_diver_monsoon_set",type:"set",name:"폭우 잠수부 한정 세트 (4종)",rarity:"grand",rarityLabel:"그랜드",price:48690,origPrice:57280,setId:"bundle_diver_monsoon_set",setItems:["part_hat_diver_snorkel_mask","part_acc_diver_yellow_tube","part_shoes_diver_flippers","part_fx_diver_rain_splash_aura"],partBundle:true,discountPct:15,savedRpm:8590},
{id:"bundle_summer_cooling_8",type:"set",name:"썸머 쿨링 시그니처 (8종)",rarity:"legend",rarityLabel:"레전드",price:14490,origPrice:17050,setId:"bundle_summer_cooling_8",setItems:["part_outfit_summer_mesh_jacket","part_acc_summer_ice_sleeve_halfglove","part_acc_summer_sport_shield_sunglasses","part_handle_gear_summer_ice_cupholder","part_handle_gear_summer_mini_fan","part_fx_spring_cherry_blossom_aura","part_box_addon_summer_pineapple_cover","part_acc_summer_check_bandana"],partBundle:true,discountPct:15,savedRpm:2560},
{id:"bundle_spring_summer_full",type:"set",name:"봄·여름·잠수부 풀세트 (12종)",rarity:"grand",rarityLabel:"그랜드",price:63180,origPrice:74330,setId:"bundle_spring_summer_full",setItems:["part_hat_diver_snorkel_mask","part_acc_diver_yellow_tube","part_shoes_diver_flippers","part_fx_diver_rain_splash_aura","part_outfit_summer_mesh_jacket","part_acc_summer_ice_sleeve_halfglove","part_acc_summer_sport_shield_sunglasses","part_handle_gear_summer_ice_cupholder","part_handle_gear_summer_mini_fan","part_fx_spring_cherry_blossom_aura","part_box_addon_summer_pineapple_cover","part_acc_summer_check_bandana"],partBundle:true,discountPct:15,savedRpm:11150},
{id:"bundle_autumn_riding_6",type:"set",name:"가을 라이딩 시그니처 (6종)",rarity:"legend",rarityLabel:"레전드",price:14060,origPrice:16540,setId:"bundle_autumn_riding_6",setItems:["part_outfit_autumn_check_shirt_jacket","part_outfit_autumn_corduroy_work_jacket","part_hat_autumn_mocha_knit_beanie","part_fx_autumn_falling_maple_aura","part_acc_autumn_warm_brown_half_glove","part_box_addon_autumn_fallen_leaf_cover"],partBundle:true,discountPct:15,savedRpm:2480},
{id:"bundle_night_safety_6",type:"set",name:"야간 반사·안전 시그니처 (6종)",rarity:"mythic",rarityLabel:"신화",price:19000,origPrice:22350,setId:"bundle_night_safety_6",setItems:["part_outfit_night_360_reflective_vest","part_helmet_night_led_visor","part_box_addon_night_reflective_wing","part_decal_night_neon_rim_ring","part_outfit_night_reflective_windbreaker","part_fx_night_firefly_trail_aura"],partBundle:true,discountPct:15,savedRpm:3350},
{id:"bundle_autumn_night_full",type:"set",name:"가을 라이딩·야간 안전 풀세트 (12종)",rarity:"mythic",rarityLabel:"신화",price:33060,origPrice:38890,setId:"bundle_autumn_night_full",setItems:["part_outfit_autumn_check_shirt_jacket","part_outfit_autumn_corduroy_work_jacket","part_hat_autumn_mocha_knit_beanie","part_fx_autumn_falling_maple_aura","part_acc_autumn_warm_brown_half_glove","part_box_addon_autumn_fallen_leaf_cover","part_outfit_night_360_reflective_vest","part_helmet_night_led_visor","part_box_addon_night_reflective_wing","part_decal_night_neon_rim_ring","part_outfit_night_reflective_windbreaker","part_fx_night_firefly_trail_aura"],partBundle:true,discountPct:15,savedRpm:5830},

 
{id:"set_01_common_matte_border",type:"border",name:"매트 슬레이트 · 프로필 테두리",rarity:"common",rarityLabel:"일반",price:44,fxset:1,set:"set_01_common_matte",desc:"매트 슬레이트 라운드 링 — 장식 없는 두툼한 베벨 밴드"},
{id:"set_01_common_matte_bubble",type:"bubble",name:"매트 슬레이트 · 채팅 말풍선",rarity:"common",rarityLabel:"일반",price:44,fxset:1,set:"set_01_common_matte",desc:"매트 슬레이트 라운드 말풍선 — 다크 글래스 빈 내부"},
{id:"set_01_common_matte_pin",type:"effect",name:"매트 슬레이트 · 지도 핀",rarity:"common",rarityLabel:"일반",price:44,fxset:1,set:"set_01_common_matte",desc:"매트 슬레이트 티어드롭 핀 — 원형 홀 중앙 정렬"},
{id:"set_01_common_matte_skin",type:"skin",name:"매트 슬레이트 · 배경 스킨 · 바이크 데칼",rarity:"common",rarityLabel:"일반",price:44,fxset:1,set:"set_01_common_matte",desc:"다크 슬레이트 브러시드 스킨 + 그래파이트 레이싱 스트라이프 데칼"},
{id:"set_01_common_matte",type:"set",name:"일반 · 매트 슬레이트",rarity:"common",price:150,origPrice:176,setId:"set_01_common_matte",setItems:["set_01_common_matte_border","set_01_common_matte_bubble","set_01_common_matte_pin","set_01_common_matte_skin"],fxset:1,tierNumber:1,sheet:"assets/fxsets/thumbs/set_01_common_matte.webp"},
{id:"set_02_rare_cobalt_border",type:"border",name:"코발트 메탈 · 프로필 테두리",rarity:"rare",rarityLabel:"레어",price:191,fxset:2,set:"set_02_rare_cobalt",desc:"코발트 아노다이즈드 메탈 링 + 폴리싱 실버 엣지 림"},
{id:"set_02_rare_cobalt_bubble",type:"bubble",name:"코발트 메탈 · 채팅 말풍선",rarity:"rare",rarityLabel:"레어",price:191,fxset:2,set:"set_02_rare_cobalt",desc:"코발트 메탈 + 실버 트림 말풍선 — 쿨 블루 림 라이트"},
{id:"set_02_rare_cobalt_pin",type:"effect",name:"코발트 메탈 · 지도 핀",rarity:"rare",rarityLabel:"레어",price:191,fxset:2,set:"set_02_rare_cobalt",desc:"코발트 메탈 + 실버 림 핀 — 스탠드 베이스"},
{id:"set_02_rare_cobalt_skin",type:"skin",name:"코발트 메탈 · 배경 스킨 · 바이크 데칼",rarity:"rare",rarityLabel:"레어",price:191,fxset:2,set:"set_02_rare_cobalt",desc:"코발트 블루 레이싱 스트라이프 + 실버 핀스트라이프 데칼 스킨"},
{id:"set_02_rare_cobalt",type:"set",name:"레어 · 코발트 메탈",rarity:"rare",price:650,origPrice:765,setId:"set_02_rare_cobalt",setItems:["set_02_rare_cobalt_border","set_02_rare_cobalt_bubble","set_02_rare_cobalt_pin","set_02_rare_cobalt_skin"],fxset:2,tierNumber:2,sheet:"assets/fxsets/thumbs/set_02_rare_cobalt.webp"},
{id:"set_03_unique_violet_border",type:"border",name:"카본 바이올렛 · 프로필 테두리",rarity:"unique",rarityLabel:"유니크",price:559,fxset:3,set:"set_03_unique_violet",desc:"포지드 카본 포러스 링 + 네온 바이올렛 발광 이너 라인"},
{id:"set_03_unique_violet_bubble",type:"bubble",name:"카본 바이올렛 · 채팅 말풍선",rarity:"unique",rarityLabel:"유니크",price:559,fxset:3,set:"set_03_unique_violet",desc:"포지드 카본 말풍선 + 바이올렛 네온 광선 엣지"},
{id:"set_03_unique_violet_pin",type:"effect",name:"카본 바이올렛 · 지도 핀",rarity:"unique",rarityLabel:"유니크",price:559,fxset:3,set:"set_03_unique_violet",desc:"포지드 카본 핀 + 바이올렛 글로우 림"},
{id:"set_03_unique_violet_skin",type:"skin",name:"카본 바이올렛 · 배경 스킨 · 바이크 데칼",rarity:"unique",rarityLabel:"유니크",price:559,fxset:3,set:"set_03_unique_violet",desc:"포지드 카본 위 바이올렛 셰브런 스트라이프 데칼 스킨"},
{id:"set_03_unique_violet",type:"set",name:"유니크 · 카본 바이올렛",rarity:"unique",price:1900,origPrice:2235,setId:"set_03_unique_violet",setItems:["set_03_unique_violet_border","set_03_unique_violet_bubble","set_03_unique_violet_pin","set_03_unique_violet_skin"],fxset:3,tierNumber:3,sheet:"assets/fxsets/thumbs/set_03_unique_violet.webp"},
{id:"set_04_legend_gold_border",type:"border",name:"24K 골드 · 프로필 테두리",rarity:"legend",rarityLabel:"레전드",price:1765,fxset:4,set:"set_04_legend_gold",desc:"브러시드 24K 골드 크롬 링 — 엥그레이브 패턴 밴드"},
{id:"set_04_legend_gold_bubble",type:"bubble",name:"24K 골드 · 채팅 말풍선",rarity:"legend",rarityLabel:"레전드",price:1765,fxset:4,set:"set_04_legend_gold",desc:"24K 골드 크롬 말풍선 + 따뜻한 황금 글로우"},
{id:"set_04_legend_gold_pin",type:"effect",name:"24K 골드 · 지도 핀",rarity:"legend",rarityLabel:"레전드",price:1765,fxset:4,set:"set_04_legend_gold",desc:"24K 골드 크롬 핀 + 골든 림 라이트"},
{id:"set_04_legend_gold_skin",type:"skin",name:"24K 골드 · 배경 스킨 · 바이크 데칼",rarity:"legend",rarityLabel:"레전드",price:1765,fxset:4,set:"set_04_legend_gold",desc:"브러시드 24K 골드 엥그레이브 스트라이프 데칼 스킨"},
{id:"set_04_legend_gold",type:"set",name:"레전드 · 24K 골드",rarity:"legend",price:6000,origPrice:7059,setId:"set_04_legend_gold",setItems:["set_04_legend_gold_border","set_04_legend_gold_bubble","set_04_legend_gold_pin","set_04_legend_gold_skin"],fxset:4,tierNumber:4,sheet:"assets/fxsets/thumbs/set_04_legend_gold.webp"},
{id:"set_05_mythic_obsidian_border",type:"border",name:"옵시디언 스텔스 · 프로필 테두리",rarity:"mythic",rarityLabel:"신화",price:5294,fxset:5,set:"set_05_mythic_obsidian",desc:"옵시디언 링 + 홀로 골드 기하학 인레이 + 골드 입자"},
{id:"set_05_mythic_obsidian_bubble",type:"bubble",name:"옵시디언 스텔스 · 채팅 말풍선",rarity:"mythic",rarityLabel:"신화",price:5294,fxset:5,set:"set_05_mythic_obsidian",desc:"옵시디언 말풍선 + 홀로 골드 기하학 라인, 골든 아우라"},
{id:"set_05_mythic_obsidian_pin",type:"effect",name:"옵시디언 스텔스 · 지도 핀",rarity:"mythic",rarityLabel:"신화",price:5294,fxset:5,set:"set_05_mythic_obsidian",desc:"옵시디언 핀 + 홀로 골드 기하학 인레이"},
{id:"set_05_mythic_obsidian_skin",type:"skin",name:"옵시디언 스텔스 · 배경 스킨 · 바이크 데칼",rarity:"mythic",rarityLabel:"신화",price:5294,fxset:5,set:"set_05_mythic_obsidian",desc:"옵시디언 카본 + 홀로 골드 앵귤러 인레이 데칼 스킨"},
{id:"set_05_mythic_obsidian",type:"set",name:"신화 · 옵시디언 스텔스",rarity:"mythic",price:18000,origPrice:21176,setId:"set_05_mythic_obsidian",setItems:["set_05_mythic_obsidian_border","set_05_mythic_obsidian_bubble","set_05_mythic_obsidian_pin","set_05_mythic_obsidian_skin"],fxset:5,tierNumber:5,sheet:"assets/fxsets/thumbs/set_05_mythic_obsidian.webp"},
{id:"set_06_master_sapphire_border",type:"border",name:"사파이어 크롬 · 프로필 테두리",rarity:"master",rarityLabel:"마스터",price:9412,fxset:6,set:"set_06_master_sapphire",desc:"딥 사파이어 패싯 크리스탈 링 + 플래티넘 실버 트림"},
{id:"set_06_master_sapphire_bubble",type:"bubble",name:"사파이어 크롬 · 채팅 말풍선",rarity:"master",rarityLabel:"마스터",price:9412,fxset:6,set:"set_06_master_sapphire",desc:"사파이어 크리스탈 말풍선 + 플래티넘 실버 트림"},
{id:"set_06_master_sapphire_pin",type:"effect",name:"사파이어 크롬 · 지도 핀",rarity:"master",rarityLabel:"마스터",price:9412,fxset:6,set:"set_06_master_sapphire",desc:"사파이어 패싯 크리스탈 핀 + 플래티넘 림"},
{id:"set_06_master_sapphire_skin",type:"skin",name:"사파이어 크롬 · 배경 스킨 · 바이크 데칼",rarity:"master",rarityLabel:"마스터",price:9412,fxset:6,set:"set_06_master_sapphire",desc:"사파이어 크리스탈 패싯 + 플래티넘 스트라이프 데칼 스킨"},
{id:"set_06_master_sapphire",type:"set",name:"마스터 · 사파이어 크롬",rarity:"master",price:32000,origPrice:37647,setId:"set_06_master_sapphire",setItems:["set_06_master_sapphire_border","set_06_master_sapphire_bubble","set_06_master_sapphire_pin","set_06_master_sapphire_skin"],fxset:6,tierNumber:6,sheet:"assets/fxsets/thumbs/set_06_master_sapphire.webp"},
{id:"set_07_grand_emerald_border",type:"border",name:"로열 에메랄드 · 프로필 테두리",rarity:"grand",rarityLabel:"그랜드",price:16176,fxset:7,set:"set_07_grand_emerald",desc:"에메랄드 컷 젬 테두리 링 + 샴페인 골드 베젤"},
{id:"set_07_grand_emerald_bubble",type:"bubble",name:"로열 에메랄드 · 채팅 말풍선",rarity:"grand",rarityLabel:"그랜드",price:16176,fxset:7,set:"set_07_grand_emerald",desc:"에메랄드 컷 젬 말풍선 + 샴페인 골드 트림"},
{id:"set_07_grand_emerald_pin",type:"effect",name:"로열 에메랄드 · 지도 핀",rarity:"grand",rarityLabel:"그랜드",price:16176,fxset:7,set:"set_07_grand_emerald",desc:"에메랄드 컷 젬 핀 + 샴페인 골드 림"},
{id:"set_07_grand_emerald_skin",type:"skin",name:"로열 에메랄드 · 배경 스킨 · 바이크 데칼",rarity:"grand",rarityLabel:"그랜드",price:16176,fxset:7,set:"set_07_grand_emerald",desc:"에메랄드 컷 모자이크 + 아르데코 골드 라인 데칼 스킨"},
{id:"set_07_grand_emerald",type:"set",name:"그랜드 · 로열 에메랄드",rarity:"grand",price:55000,origPrice:64706,setId:"set_07_grand_emerald",setItems:["set_07_grand_emerald_border","set_07_grand_emerald_bubble","set_07_grand_emerald_pin","set_07_grand_emerald_skin"],fxset:7,tierNumber:7,sheet:"assets/fxsets/thumbs/set_07_grand_emerald.webp"},
{id:"set_08_imperial_crimson_border",type:"border",name:"크림슨 크라운 · 프로필 테두리",rarity:"imperial",rarityLabel:"임페리얼",price:26470,fxset:8,set:"set_08_imperial_crimson",desc:"크림슨 루비 링 + 왕관 골드 몰딩 필리그리"},
{id:"set_08_imperial_crimson_bubble",type:"bubble",name:"크림슨 크라운 · 채팅 말풍선",rarity:"imperial",rarityLabel:"임페리얼",price:26470,fxset:8,set:"set_08_imperial_crimson",desc:"크림슨 루비 말풍선 + 왕관 골드 몰딩 크레스트"},
{id:"set_08_imperial_crimson_pin",type:"effect",name:"크림슨 크라운 · 지도 핀",rarity:"imperial",rarityLabel:"임페리얼",price:26470,fxset:8,set:"set_08_imperial_crimson",desc:"크림슨 루비 핀 + 왕관 골드 몰딩"},
{id:"set_08_imperial_crimson_skin",type:"skin",name:"크림슨 크라운 · 배경 스킨 · 바이크 데칼",rarity:"imperial",rarityLabel:"임페리얼",price:26470,fxset:8,set:"set_08_imperial_crimson",desc:"크림슨 루비 패싯 + 크라운 필리그리 데칼 스킨"},
{id:"set_08_imperial_crimson",type:"set",name:"임페리얼 · 크림슨 크라운",rarity:"imperial",price:90000,origPrice:105882,setId:"set_08_imperial_crimson",setItems:["set_08_imperial_crimson_border","set_08_imperial_crimson_bubble","set_08_imperial_crimson_pin","set_08_imperial_crimson_skin"],fxset:8,tierNumber:8,sheet:"assets/fxsets/thumbs/set_08_imperial_crimson.webp"},
{id:"set_09_eternal_aurora_border",type:"border",name:"프리즘 오로라 · 프로필 테두리",rarity:"eternal",rarityLabel:"이터널",price:47059,fxset:9,set:"set_09_eternal_aurora",desc:"펄 화이트 프리즘 오로라 크리스탈 링"},
{id:"set_09_eternal_aurora_bubble",type:"bubble",name:"프리즘 오로라 · 채팅 말풍선",rarity:"eternal",rarityLabel:"이터널",price:47059,fxset:9,set:"set_09_eternal_aurora",desc:"펄 화이트 오로라 크리스탈 말풍선 — 무지갯빛 굴절"},
{id:"set_09_eternal_aurora_pin",type:"effect",name:"프리즘 오로라 · 지도 핀",rarity:"eternal",rarityLabel:"이터널",price:47059,fxset:9,set:"set_09_eternal_aurora",desc:"펄 화이트 프리즘 크리스탈 핀 + 오로라 림"},
{id:"set_09_eternal_aurora_skin",type:"skin",name:"프리즘 오로라 · 배경 스킨 · 바이크 데칼",rarity:"eternal",rarityLabel:"이터널",price:47059,fxset:9,set:"set_09_eternal_aurora",desc:"오로라 프리즘 스월 + 무지갯빛 굴절 데칼 스킨"},
{id:"set_09_eternal_aurora",type:"set",name:"이터널 · 프리즘 오로라",rarity:"eternal",price:160000,origPrice:188235,setId:"set_09_eternal_aurora",setItems:["set_09_eternal_aurora_border","set_09_eternal_aurora_bubble","set_09_eternal_aurora_pin","set_09_eternal_aurora_skin"],fxset:9,tierNumber:9,sheet:"assets/fxsets/thumbs/set_09_eternal_aurora.webp"},
{id:"set_10_maximum_black_border",type:"border",name:"최종 끝판왕 · 프로필 테두리",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:102941,fxset:10,set:"set_10_maximum_black",desc:"무광 옵시디언 링 + 리퀴드 24K 골드 균열 + 황금 번개 오라"},
{id:"set_10_maximum_black_bubble",type:"bubble",name:"최종 끝판왕 · 채팅 말풍선",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:102941,fxset:10,set:"set_10_maximum_black",desc:"무광 옵시디언 말풍선 + 리퀴드 골드 균열, 골든 라이트닝 아우라"},
{id:"set_10_maximum_black_pin",type:"effect",name:"최종 끝판왕 · 지도 핀",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:102941,fxset:10,set:"set_10_maximum_black",desc:"무광 옵시디언 핀 + 리퀴드 골드 균열 + 번개 오라"},
{id:"set_10_maximum_black_skin",type:"skin",name:"최종 끝판왕 · 배경 스킨 · 바이크 데칼",rarity:"maximum_black",rarityLabel:"맥시멈 블랙",price:102941,fxset:10,set:"set_10_maximum_black",desc:"옵시디언 리퀴드 골드 크랙 + 골든 라이트닝 데칼 스킨"},
{id:"set_10_maximum_black",type:"set",name:"맥시멈 블랙 · 최종 끝판왕",rarity:"maximum_black",price:350000,origPrice:411765,setId:"set_10_maximum_black",setItems:["set_10_maximum_black_border","set_10_maximum_black_bubble","set_10_maximum_black_pin","set_10_maximum_black_skin"],fxset:10,tierNumber:10,sheet:"assets/fxsets/thumbs/set_10_maximum_black.webp"},
 
{id:"tt_h_first",type:"title",name:"첫 발걸음",rarity:"common",price:0,achOnly:true,honor:{kind:"deliveries",need:1,unit:"건",label:"첫 배달 완료"}},
{id:"tt_h_ten",type:"title",name:"열 번째 도착",rarity:"common",price:0,achOnly:true,honor:{kind:"deliveries",need:10,unit:"건",label:"누적 배달 10건"}},
{id:"tt_h_fifty",type:"title",name:"오십 번의 벨소리",rarity:"rare",price:0,achOnly:true,honor:{kind:"deliveries",need:50,unit:"건",label:"누적 배달 50건"}},
{id:"tt_h_hundred",type:"title",name:"백 번의 도착",rarity:"rare",price:0,achOnly:true,honor:{kind:"deliveries",need:100,unit:"건",label:"누적 배달 100건"}},
{id:"tt_h_thousand",type:"title",name:"천 건의 베테랑",rarity:"unique",price:0,achOnly:true,honor:{kind:"deliveries",need:1000,unit:"건",label:"누적 배달 1,000건"}},
{id:"tt_h_fivethousand",type:"title",name:"오천 번의 주인공",rarity:"legend",price:0,achOnly:true,honor:{kind:"deliveries",need:5000,unit:"건",label:"누적 배달 5,000건"}},
{id:"tt_h_tenthousand",type:"title",name:"만 건의 전설",rarity:"mythic",price:0,achOnly:true,honor:{kind:"deliveries",need:10000,unit:"건",label:"누적 배달 10,000건"}},
{id:"tt_h_week",type:"title",name:"7일 개근",rarity:"common",price:0,achOnly:true,honor:{kind:"attendance",need:7,unit:"일",label:"출석·운행 7일"}},
{id:"tt_h_month",type:"title",name:"한 달 라이더",rarity:"rare",price:0,achOnly:true,honor:{kind:"attendance",need:30,unit:"일",label:"출석·운행 30일"}},
{id:"tt_h_hundredday",type:"title",name:"100일 라이더",rarity:"unique",price:0,achOnly:true,honor:{kind:"attendance",need:100,unit:"일",label:"출석·운행 100일"}},
{id:"tt_h_year",type:"title",name:"1년 베테랑",rarity:"legend",price:0,achOnly:true,honor:{kind:"attendance",need:365,unit:"일",label:"출석·운행 365일"}},
{id:"tt_h_fiveyear",type:"title",name:"5년 베테랑",rarity:"imperial",price:0,achOnly:true,honor:{kind:"attendance",need:1825,unit:"일",label:"출석·운행 1,825일"}},
{id:"tt_h_tenyear",type:"title",name:"10년 레전드",rarity:"maximum_black",price:0,achOnly:true,honor:{kind:"attendance",need:3650,unit:"일",label:"출석·운행 3,650일"}},
{id:"tt_h_safekm1k",type:"title",name:"무사고 천 킬로",rarity:"rare",price:0,achOnly:true,honor:{kind:"safekm",need:1000,unit:"km",label:"무과속 주행 1,000km"}},
{id:"tt_h_safekm10k",type:"title",name:"무사고 만 킬로",rarity:"grand",price:0,achOnly:true,honor:{kind:"safekm",need:10000,unit:"km",label:"무과속 주행 10,000km"}},
{id:"tt_h_km10k",type:"title",name:"만 킬로 클럽",rarity:"unique",price:0,achOnly:true,honor:{kind:"totalKm",need:10000,unit:"km",label:"누적 주행 10,000km"}},
{id:"tt_h_reviews50",type:"title",name:"후기 장인",rarity:"rare",price:0,achOnly:true,honor:{kind:"reviews",need:50,unit:"건",label:"영수증 후기 50건"}},
 
{"id":"mk_bike_pulse_white","type":"bike","name":"화이트 시티 스쿠터","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},
{"id":"mk_bike_retro_mint","type":"bike","name":"민트 클래식 라운드 스쿠터","rarity":"unique","price":4100,"gearTier":5},
{"id":"mk_bike_cafe_amber","type":"bike","name":"앰버·블랙 네이키드 커뮤터","rarity":"unique","price":4875,"gearTier":5},
{"id":"mk_bike_trail_olive","type":"bike","name":"올리브 어드벤처 언더본","rarity":"unique","price":4585,"gearTier":5},
{"id":"mk_bike_adv_sand","type":"bike","name":"샌드 도심 어드벤처","rarity":"unique","price":4885,"gearTier":5},
{"id":"mk_bike_maxi_obsidian","type":"bike","name":"옵시디언 맥시 투어러","rarity":"legend","price":6300,"gearTier":6},
{"id":"mk_box_black_hard","type":"box","name":"블랙 하드 탑박스","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},
{"id":"mk_box_mint_basket","type":"box","name":"민트 철망 바구니","rarity":"common","price":155,"gearTier":1},
{"id":"mk_box_tactical_bag","type":"box","name":"택티컬 사각 배달가방","rarity":"common","price":270,"gearTier":1},
{"id":"mk_box_khaki_crate","type":"box","name":"카키 캠핑 폴딩 크레이트","rarity":"common","price":190,"gearTier":1},
{"id":"mk_box_orange_soft","type":"box","name":"오렌지 방수 소프트 배달가방","rarity":"advanced","price":465,"gearTier":2},
{"id":"mk_box_silver_alu","type":"box","name":"실버 알루미늄 탑박스","rarity":"advanced","price":580,"gearTier":2},
{"id":"mk_jacket_black_leather","type":"jacket","name":"블랙 가죽 재킷","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},
{"id":"mk_jacket_gray_hoodie","type":"jacket","name":"그레이 후드 재킷","rarity":"advanced","price":375,"gearTier":2},
{"id":"mk_jacket_orange_team","type":"jacket","name":"오렌지·블랙 팀 재킷","rarity":"advanced","price":490,"gearTier":2},
{"id":"mk_jacket_navy_wind","type":"jacket","name":"네이비 리플렉티브 바람막이","rarity":"advanced","price":535,"gearTier":2},
{"id":"mk_jacket_olive_field","type":"jacket","name":"올리브 필드 야상","rarity":"rare","price":715,"gearTier":3},
{"id":"mk_jacket_beige_puffer","type":"jacket","name":"베이지 숏 패딩","rarity":"rare","price":640,"gearTier":3},
{"id":"mk_helmet_black_openface","type":"helmet","name":"블랙 오픈페이스","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},
{"id":"mk_helmet_matte_half","type":"helmet","name":"매트 블랙 시티 오픈페이스","rarity":"advanced","price":305,"gearTier":2},
{"id":"mk_helmet_white_retro","type":"helmet","name":"화이트 레트로","rarity":"advanced","price":375,"gearTier":2},
{"id":"mk_helmet_olive_adv","type":"helmet","name":"올리브 어드벤처 듀얼스포츠","rarity":"rare","price":640,"gearTier":3},
{"id":"mk_helmet_amber_full","type":"helmet","name":"앰버 스트릿 풀페이스","rarity":"rare","price":735,"gearTier":3},
{"id":"mk_helmet_carbon_neon","type":"helmet","name":"카본 네온 풀페이스","rarity":"rare","price":1130,"gearTier":3},
{"id":"mk_base_m01","type":"base","name":"라이더 베이스 · 남성","rarity":"common","price":0,"gearTier":1,"default":true,"starterFree":true},
 
...(ECON_MODULAR_FLAGS.season1?MK_ITEMS_SEASON1:[]),
...(ECON_MODULAR_FLAGS.flagship6?MK_ITEMS_FLAGSHIP6:[]),
...(ECON_MODULAR_FLAGS.wave1a?MK_ITEMS_WAVE1A:[]),
...(ECON_MODULAR_FLAGS.wave1b?MK_ITEMS_WAVE1B:[]),
...(ECON_MODULAR_FLAGS.wave2?MK_ITEMS_WAVE2:[]),
...(ECON_MODULAR_FLAGS.wave2a?MK_ITEMS_WAVE2A:[]),
...(ECON_MODULAR_FLAGS.wave2b?MK_ITEMS_WAVE2B:[]),
...(ECON_MODULAR_FLAGS.wave3a?MK_ITEMS_WAVE3A:[]),
...(ECON_MODULAR_FLAGS.wave3b?MK_ITEMS_WAVE3B:[]),
...(ECON_MODULAR_FLAGS.wave4?MK_ITEMS_WAVE4:[]),
...(ECON_MODULAR_FLAGS.wave5a?MK_ITEMS_WAVE5A:[]),
...(ECON_MODULAR_FLAGS.wave5b?MK_ITEMS_WAVE5B:[]),
...(ECON_MODULAR_FLAGS.maximeTitles108?MK_TITLES_108:[]),
...(ECON_MODULAR_FLAGS.maximeTitles108?MK_TITLES_108_TOTKM:[]),
...(ECON_MODULAR_FLAGS.evWave1?MK_ITEMS_EV_WAVE1:[]),
...(ECON_MODULAR_FLAGS.gear60?MK_ITEMS_GEAR60:[]),
...FX_GROUND_ITEMS
];export const ECON_ITEM_MAP=Object.fromEntries(ECON_ITEMS.map((it)=>[it.id,it]));
/* v4.3.129 (MAXIMUM SYSTEMS · 아이템샵 P0+P1 전수수리) — 가격 밴드 정규화 + 이름 표기 정리.
   · 카탈로그(ECON_ITEMS)만 바꾼다 — 이미 보유한 아이템(inventory)은 그대로 유지된다.
   · 슬롯 중앙값 ×8 초과 이상치 5종 + 세트 부품(테두리·말풍선·지도 핀·스킨) 비라운드 레거시 분해값 40종. */
export const ECON_PRICE_FIX_V43129={
  mk_mount_gold_pro_magnetic:2900, mk_cup_carbon_gold:1900, mk_gloves_gold_limited:3900,
  mk_pants_obsidian_gold_limited:3900, mk_shoes_gold_edge_limited:4900,
  set_01_common_matte_border:50, set_01_common_matte_bubble:50, set_01_common_matte_pin:50, set_01_common_matte_skin:50,
  set_02_rare_cobalt_border:200, set_02_rare_cobalt_bubble:200, set_02_rare_cobalt_pin:200, set_02_rare_cobalt_skin:200,
  set_03_unique_violet_border:600, set_03_unique_violet_bubble:600, set_03_unique_violet_pin:600, set_03_unique_violet_skin:600,
  set_04_legend_gold_border:1800, set_04_legend_gold_bubble:1800, set_04_legend_gold_pin:1800, set_04_legend_gold_skin:1800,
  set_05_mythic_obsidian_border:5000, set_05_mythic_obsidian_bubble:5000, set_05_mythic_obsidian_pin:5000, set_05_mythic_obsidian_skin:5000,
  set_06_master_sapphire_border:9000, set_06_master_sapphire_bubble:9000, set_06_master_sapphire_pin:9000, set_06_master_sapphire_skin:9000,
  set_07_grand_emerald_border:16000, set_07_grand_emerald_bubble:16000, set_07_grand_emerald_pin:16000, set_07_grand_emerald_skin:16000,
  set_08_imperial_crimson_border:26000, set_08_imperial_crimson_bubble:26000, set_08_imperial_crimson_pin:26000, set_08_imperial_crimson_skin:26000,
  set_09_eternal_aurora_border:47000, set_09_eternal_aurora_bubble:47000, set_09_eternal_aurora_pin:47000, set_09_eternal_aurora_skin:47000,
  set_10_maximum_black_border:100000, set_10_maximum_black_bubble:100000, set_10_maximum_black_pin:100000, set_10_maximum_black_skin:100000
};
export const ECON_NAME_FIX_V43129={
  mk_jacket_gray_hoodie:"그레이 후드 재킷", bike_adventure_dual:"어드벤처 듀얼퍼포즈",
  sk_seoul_skyline:"서울 스카이라인", mk_pants_slim_black_denim:"슬림 블랙 데님 팬츠"
};
try{for(const _id in ECON_PRICE_FIX_V43129){const _it=ECON_ITEM_MAP[_id];if(_it)_it.price=ECON_PRICE_FIX_V43129[_id];}for(const _id2 in ECON_NAME_FIX_V43129){const _it2=ECON_ITEM_MAP[_id2];if(_it2)_it2.name=ECON_NAME_FIX_V43129[_id2];}}catch(e){}
export const FX_GROUND_MAP=Object.fromEntries(ECON_ITEMS.filter((it)=>it.part==="fx").map((it)=>[it.id,it]));function groundFxItemOf(id){const it=/^fx_ground_/.test(String(id||""))?ECON_ITEM_MAP[id]:null;return it&&it.part==="fx"?it:null;}function groundFxDefaultLv(rarity){const i=FIG_RARITY_ORDER.indexOf(tierKeyOf(rarity));return i<=1?1:i<=3?2:i<=6?3:4;}function groundFxLayersHTML(){try{if(window.__AURA_V43111__&&typeof window.__AURA_V43111__.layersHTML==="function")return window.__AURA_V43111__.layersHTML();}catch(e){}return '<i class="gfx-glow"></i><i class="gfx-ring gfx-ring-1"></i><i class="gfx-ring gfx-ring-2"></i><i class="gfx-ring gfx-ring-3"></i><i class="gfx-core"></i><i class="gfx-sparks"></i>';}try{window.__FX_GROUND__={map:FX_GROUND_MAP,levels:FX_GROUND_LEVELS,colors:FX_GROUND_COLORS,defaultLv:groundFxDefaultLv};}catch(e){}export const __V43108_TITLES=MK_TITLES_108;export const __V43108_TOTALKM_TITLES=MK_TITLES_108_TOTKM;try{window.__RIDER_ECON_TYPE__=function(id){const it=ECON_ITEM_MAP[id];return it?it.type:"";};}catch(e){}
const MK_SLOT_KEYS=["bike","box","jacket","helmet","gloves","pants","shoes","mount","cupholder","bluetooth","base"];MK_SLOT_KEYS.push("evpart","eyewear");
export const ECON_PART_BUNDLES={"bundle_freeze_full":{"label":"혹한기 완전 방어 풀세트","parts":["outfit_winter_jumpsuit_black","acc_handle_mitts_large_reflective","acc_knee_warmer_sherpa","hat_usppa_earflap_black","acc_convertible_winter_gloves","shoes_winter_fur_boots","acc_mesh_nose_balaclava"],"listRpm":6040,"rpm":5130,"savedRpm":910,"discountPct":15,"rarity":"unique","sameSlotAlternates":{}},"bundle_heavy_rain_full":{"label":"폭우 완전 방어 풀세트","parts":["outfit_twotone_hivis_raincoat","acc_handle_mitts_pvc_cover","acc_phone_mount_cupholder","acc_handle_mini_umbrella","shoes_rain_cover_clear","acc_knee_warmer_shell_reflective"],"listRpm":3660,"rpm":3110,"savedRpm":550,"discountPct":15,"rarity":"rare","sameSlotAlternates":{}},"bundle_winter_starter":{"label":"입문 한파팩 (4종)","parts":["hat_winter_fleece_short_beanie","acc_winter_red_check_muffler","fx_winter_breath_vapor","handle_gear_winter_heated_grip"],"listRpm":8220,"rpm":6990,"savedRpm":1230,"discountPct":15,"rarity":"legend","sameSlotAlternates":{}},"bundle_winter_full":{"label":"혹한기 풀셋 (12종)","parts":["outfit_winter_led_heated_vest","outfit_winter_shearling_mustang","outfit_winter_n3b_parka_olive","outfit_winter_n3b_parka_black","outfit_winter_ivory_short_puffer","hat_winter_fleece_short_beanie","acc_winter_red_check_muffler","acc_winter_navy_check_muffler","box_addon_winter_snow_cover","handle_gear_winter_heated_grip","fx_winter_frost_aura","fx_winter_breath_vapor"],"listRpm":71600,"rpm":60860,"savedRpm":10740,"discountPct":15,"rarity":"mythic","sameSlotAlternates":{"outfit":["outfit_winter_led_heated_vest","outfit_winter_shearling_mustang","outfit_winter_n3b_parka_olive","outfit_winter_n3b_parka_black","outfit_winter_ivory_short_puffer"]}},"bundle_winter_signature":{"label":"시그니처 한정 번들 (7종)","parts":["outfit_winter_shearling_mustang","fx_winter_frost_aura","outfit_winter_led_heated_vest","outfit_winter_n3b_parka_olive","outfit_winter_n3b_parka_black","box_addon_winter_snow_cover","handle_gear_winter_heated_grip"],"listRpm":66100,"rpm":56190,"savedRpm":9910,"discountPct":15,"rarity":"mythic","sameSlotAlternates":{"outfit":["outfit_winter_shearling_mustang","outfit_winter_led_heated_vest","outfit_winter_n3b_parka_olive","outfit_winter_n3b_parka_black"]}},"bundle_xmas_full":{"label":"크리스마스 한정 풀세트 (8종)","parts":["outfit_xmas_santa","hat_xmas_santa","box_xmas_gift_ribbon","box_xmas_tree","acc_xmas_beard","acc_xmas_reindeer","acc_xmas_scarf_earmuffs","fx_xmas_snow_aura"],"listRpm":90580,"rpm":76990,"savedRpm":13590,"discountPct":15,"rarity":"grand","sameSlotAlternates":{"box":["box_xmas_gift_ribbon","box_xmas_tree"]}},"bundle_diver_monsoon_set":{"label":"폭우 잠수부 한정 세트 (4종)","parts":["hat_diver_snorkel_mask","acc_diver_yellow_tube","shoes_diver_flippers","fx_diver_rain_splash_aura"],"listRpm":57280,"rpm":48690,"savedRpm":8590,"discountPct":15,"rarity":"grand","sameSlotAlternates":{}},"bundle_summer_cooling_8":{"label":"썸머 쿨링 시그니처 (8종)","parts":["outfit_summer_mesh_jacket","acc_summer_ice_sleeve_halfglove","acc_summer_sport_shield_sunglasses","handle_gear_summer_ice_cupholder","handle_gear_summer_mini_fan","fx_spring_cherry_blossom_aura","box_addon_summer_pineapple_cover","acc_summer_check_bandana"],"listRpm":17050,"rpm":14490,"savedRpm":2560,"discountPct":15,"rarity":"legend","sameSlotAlternates":{}},"bundle_spring_summer_full":{"label":"봄·여름·잠수부 풀세트 (12종)","parts":["hat_diver_snorkel_mask","acc_diver_yellow_tube","shoes_diver_flippers","fx_diver_rain_splash_aura","outfit_summer_mesh_jacket","acc_summer_ice_sleeve_halfglove","acc_summer_sport_shield_sunglasses","handle_gear_summer_ice_cupholder","handle_gear_summer_mini_fan","fx_spring_cherry_blossom_aura","box_addon_summer_pineapple_cover","acc_summer_check_bandana"],"listRpm":74330,"rpm":63180,"savedRpm":11150,"discountPct":15,"rarity":"grand","sameSlotAlternates":{}},"bundle_autumn_riding_6":{"label":"가을 라이딩 시그니처 (6종)","parts":["outfit_autumn_check_shirt_jacket","outfit_autumn_corduroy_work_jacket","hat_autumn_mocha_knit_beanie","fx_autumn_falling_maple_aura","acc_autumn_warm_brown_half_glove","box_addon_autumn_fallen_leaf_cover"],"listRpm":16540,"rpm":14060,"savedRpm":2480,"discountPct":15,"rarity":"legend","sameSlotAlternates":{"outfit":["outfit_autumn_check_shirt_jacket","outfit_autumn_corduroy_work_jacket"]}},"bundle_night_safety_6":{"label":"야간 반사·안전 시그니처 (6종)","parts":["outfit_night_360_reflective_vest","helmet_night_led_visor","box_addon_night_reflective_wing","decal_night_neon_rim_ring","outfit_night_reflective_windbreaker","fx_night_firefly_trail_aura"],"listRpm":22350,"rpm":19000,"savedRpm":3350,"discountPct":15,"rarity":"mythic","sameSlotAlternates":{"outfit":["outfit_night_360_reflective_vest","outfit_night_reflective_windbreaker"]}},"bundle_autumn_night_full":{"label":"가을 라이딩·야간 안전 풀세트 (12종)","parts":["outfit_autumn_check_shirt_jacket","outfit_autumn_corduroy_work_jacket","hat_autumn_mocha_knit_beanie","fx_autumn_falling_maple_aura","acc_autumn_warm_brown_half_glove","box_addon_autumn_fallen_leaf_cover","outfit_night_360_reflective_vest","helmet_night_led_visor","box_addon_night_reflective_wing","decal_night_neon_rim_ring","outfit_night_reflective_windbreaker","fx_night_firefly_trail_aura"],"listRpm":38890,"rpm":33060,"savedRpm":5830,"discountPct":15,"rarity":"mythic","sameSlotAlternates":{"outfit":["outfit_autumn_check_shirt_jacket","outfit_autumn_corduroy_work_jacket","outfit_night_360_reflective_vest","outfit_night_reflective_windbreaker"]}}};
export const ECON_SETS=[{id:"set_goldenhour",tier:"common",name:"골든아워 풀세트",tag:"단색 미니멀",desc:"따스한 골드 한 줄 — 군더더기 없는 미니멀",items:{border:"bd_set_goldenhour",effect:"ef_set_goldenhour",skin:"sk_set_goldenhour",bubble:"bb_set_goldenhour"},price:690,origPrice:820},
{id:"set_bluelightning",tier:"rare",name:"블루 라이트닝 풀세트",tag:"단일 글로우",desc:"시원한 블루 한 줄기 글로우",items:{border:"bd_set_bluelightning",effect:"ef_set_bluelightning",skin:"sk_set_bluelightning",bubble:"bb_set_bluelightning"},price:2690,origPrice:3200},
{id:"set_cyberrain",tier:"unique",name:"사이버 빗길 풀세트",tag:"투톤 펄스",desc:"시안×바이올렛 투톤이 천천히 맥동",items:{border:"bd_set_cyberrain",effect:"ef_set_cyberrain",skin:"sk_set_cyberrain",bubble:"bb_set_cyberrain"},price:7490,origPrice:8860},
{id:"set_auroranight",tier:"legend",name:"오로라 나이트 풀세트",tag:"메탈릭 · 파이어 · 라이트닝",desc:"메탈릭 오로라 + 파이어·라이트닝 레이어",items:{border:"bd_set_auroranight",effect:"ef_set_auroranight",skin:"sk_set_auroranight",bubble:"bb_set_auroranight"},price:19900,origPrice:24500},
{id:"set_chromeholo",tier:"mythic",name:"크롬 홀로그램 풀세트",tag:"홀로그램 · 프리즘 회전",desc:"프리즘 홀로그램이 회전하는 최상위 세트",items:{border:"bd_set_chromeholo",effect:"ef_set_chromeholo",skin:"sk_set_chromeholo",bubble:"bb_set_chromeholo"},price:49000,origPrice:60000},
{id:"set_01_common_matte",tier:"common",name:"일반 · 매트 슬레이트",tag:"10단계 FX 세트",desc:"가장 단정한 기본 세트 — 브러시드 슬레이트 매트로 통일한 미니멀 4종",items:{border:"set_01_common_matte_border",effect:"set_01_common_matte_pin",skin:"set_01_common_matte_skin",bubble:"set_01_common_matte_bubble"},price:150,origPrice:176,fxset:true,tierNumber:1,sheet:"assets/fxsets/thumbs/set_01_common_matte.webp"},
{id:"set_02_rare_cobalt",tier:"rare",name:"레어 · 코발트 메탈",tag:"10단계 FX 세트",desc:"딥 코발트 블루 + 폴리싱 실버 엣지 — 첫 컬러 포인트 등급",items:{border:"set_02_rare_cobalt_border",effect:"set_02_rare_cobalt_pin",skin:"set_02_rare_cobalt_skin",bubble:"set_02_rare_cobalt_bubble"},price:650,origPrice:765,fxset:true,tierNumber:2,sheet:"assets/fxsets/thumbs/set_02_rare_cobalt.webp"},
{id:"set_03_unique_violet",tier:"unique",name:"유니크 · 카본 바이올렛",tag:"10단계 FX 세트",desc:"포지드 카본 + 네온 바이올렛 광선 — 테크웨어 감성의 유니크 등급",items:{border:"set_03_unique_violet_border",effect:"set_03_unique_violet_pin",skin:"set_03_unique_violet_skin",bubble:"set_03_unique_violet_bubble"},price:1900,origPrice:2235,fxset:true,tierNumber:3,sheet:"assets/fxsets/thumbs/set_03_unique_violet.webp"},
{id:"set_04_legend_gold",tier:"legend",name:"레전드 · 24K 골드",tag:"10단계 FX 세트",desc:"브러시드 24K 골드 크롬 + 황금 글로우 — 첫 번째 전설 등급",items:{border:"set_04_legend_gold_border",effect:"set_04_legend_gold_pin",skin:"set_04_legend_gold_skin",bubble:"set_04_legend_gold_bubble"},price:6000,origPrice:7059,fxset:true,tierNumber:4,sheet:"assets/fxsets/thumbs/set_04_legend_gold.webp"},
{id:"set_05_mythic_obsidian",tier:"mythic",name:"신화 · 옵시디언 스텔스",tag:"10단계 FX 세트",desc:"옵시디언 × 홀로 골드 기하학 + 골드 입자 — 신화 등급 스텔스",items:{border:"set_05_mythic_obsidian_border",effect:"set_05_mythic_obsidian_pin",skin:"set_05_mythic_obsidian_skin",bubble:"set_05_mythic_obsidian_bubble"},price:18000,origPrice:21176,fxset:true,tierNumber:5,sheet:"assets/fxsets/thumbs/set_05_mythic_obsidian.webp"},
{id:"set_06_master_sapphire",tier:"master",name:"마스터 · 사파이어 크롬",tag:"10단계 FX 세트",desc:"딥 사파이어 크리스탈 × 플래티넘 실버 — 마스터 등급",items:{border:"set_06_master_sapphire_border",effect:"set_06_master_sapphire_pin",skin:"set_06_master_sapphire_skin",bubble:"set_06_master_sapphire_bubble"},price:32000,origPrice:37647,fxset:true,tierNumber:6,sheet:"assets/fxsets/thumbs/set_06_master_sapphire.webp"},
{id:"set_07_grand_emerald",tier:"grand",name:"그랜드 · 로열 에메랄드",tag:"10단계 FX 세트",desc:"에메랄드 컷 젬 × 샴페인 골드 — 그랜드 등급",items:{border:"set_07_grand_emerald_border",effect:"set_07_grand_emerald_pin",skin:"set_07_grand_emerald_skin",bubble:"set_07_grand_emerald_bubble"},price:55000,origPrice:64706,fxset:true,tierNumber:7,sheet:"assets/fxsets/thumbs/set_07_grand_emerald.webp"},
{id:"set_08_imperial_crimson",tier:"imperial",name:"임페리얼 · 크림슨 크라운",tag:"10단계 FX 세트",desc:"로열 크림슨 루비 × 왕관 골드 몰딩 — 임페리얼 등급",items:{border:"set_08_imperial_crimson_border",effect:"set_08_imperial_crimson_pin",skin:"set_08_imperial_crimson_skin",bubble:"set_08_imperial_crimson_bubble"},price:90000,origPrice:105882,fxset:true,tierNumber:8,sheet:"assets/fxsets/thumbs/set_08_imperial_crimson.webp"},
{id:"set_09_eternal_aurora",tier:"eternal",name:"이터널 · 프리즘 오로라",tag:"10단계 FX 세트",desc:"펄 화이트 × 홀로그램 프리즘 오로라 크리스탈 — 이터널 등급",items:{border:"set_09_eternal_aurora_border",effect:"set_09_eternal_aurora_pin",skin:"set_09_eternal_aurora_skin",bubble:"set_09_eternal_aurora_bubble"},price:160000,origPrice:188235,fxset:true,tierNumber:9,sheet:"assets/fxsets/thumbs/set_09_eternal_aurora.webp"},
{id:"set_10_maximum_black",tier:"maximum",name:"맥시멈 블랙 · 최종 끝판왕",tag:"10단계 FX 세트",desc:"무광 옵시디언 모놀리스 × 리퀴드 24K 골드 균열 + 황금 번개 오라 — 최종 끝판왕",items:{border:"set_10_maximum_black_border",effect:"set_10_maximum_black_pin",skin:"set_10_maximum_black_skin",bubble:"set_10_maximum_black_bubble"},price:350000,origPrice:411765,fxset:true,tierNumber:10,sheet:"assets/fxsets/thumbs/set_10_maximum_black.webp"},
];
export const ECON_SET_MAP=Object.fromEntries(ECON_SETS.map((x)=>[x.id,x]));export const ECON_ACHIEVEMENTS=[{code:"att30",name:"\ud55c \ub2ec \ucd9c\uadfc",kind:"attendance",need:30,unit:"\uc77c",unlocks:["bd_gold_crown","bb_holo_vip","sk_cyber_night","bdg_att30"]},{code:"att100",name:"100\uc77c \ucd9c\uadfc",kind:"attendance",need:100,unit:"\uc77c",unlocks:["bd_night_legend","tt_night_legend","bdg_att100"]},{code:"att365",name:"365\uc77c \ucd9c\uc11d\u00b7\uc6b4\ud589",kind:"attendance",need:365,unit:"\uc77c",unlocks:["bd_blackhole","bb_aurora_prism","tt_max_emperor","sk_galaxy","bdg_att365"]},{code:"review20",name:"\ub2f9\uc77c \uc601\uc218\uc99d \ud6c4\uae30 20\uac74",kind:"reviews",need:20,unit:"\uac74",unlocks:["tt_gourmet_king","bdg_review20"]},{code:"safekm1000",name:"\ubb34\uacfc\uc18d \uc8fc\ud589 1,000km",kind:"safekm",need:1000,unit:"km",unlocks:["tt_national_top","bdg_safegod"]},];export const ECON_ACH_MAP=Object.fromEntries(ECON_ACHIEVEMENTS.map((a)=>[a.code,a]));
export const ECON_BADGES=[{"code":"dlv_1","cat":"deliveries","catLabel":"누적 건수","name":"첫 배달의 설렘","kind":"deliveries","need":1,"unit":"건","rpm":20},{"code":"dlv_100","cat":"deliveries","catLabel":"누적 건수","name":"백 번의 발자국","kind":"deliveries","need":100,"unit":"건","rpm":50},{"code":"dlv_500","cat":"deliveries","catLabel":"누적 건수","name":"오백 번의 도착","kind":"deliveries","need":500,"unit":"건","rpm":80},{"code":"dlv_1000","cat":"deliveries","catLabel":"누적 건수","name":"천 건의 베테랑","kind":"deliveries","need":1000,"unit":"건","rpm":150},{"code":"dlv_2000","cat":"deliveries","catLabel":"누적 건수","name":"이천 건의 달인","kind":"deliveries","need":2000,"unit":"건","rpm":200},{"code":"dlv_5000","cat":"deliveries","catLabel":"누적 건수","name":"오천 건의 지배자","kind":"deliveries","need":5000,"unit":"건","rpm":350},{"code":"dlv_10000","cat":"deliveries","catLabel":"누적 건수","name":"만 건의 전설","kind":"deliveries","need":10000,"unit":"건","rpm":1000},{"code":"dlv_30000","cat":"deliveries","catLabel":"누적 건수","name":"삼만 건의 신화","kind":"deliveries","need":30000,"unit":"건","rpm":2000},{"code":"dlv_50000","cat":"deliveries","catLabel":"누적 건수","name":"오만 건의 신","kind":"deliveries","need":50000,"unit":"건","rpm":3000},{"code":"dlv_100000","cat":"deliveries","catLabel":"누적 건수","name":"십만 건의 불멸","kind":"deliveries","need":100000,"unit":"건","rpm":5000},{"code":"tm_dawn_100","cat":"time","catLabel":"시간대·요일","name":"새벽 입문","kind":"time0","need":100,"unit":"건","rpm":30},{"code":"tm_dawn_500","cat":"time","catLabel":"시간대·요일","name":"새벽 숙련","kind":"time0","need":500,"unit":"건","rpm":60},{"code":"tm_dawn_1500","cat":"time","catLabel":"시간대·요일","name":"새벽 베테랑","kind":"time0","need":1500,"unit":"건","rpm":150},{"code":"tm_dawn_3000","cat":"time","catLabel":"시간대·요일","name":"새벽 마스터","kind":"time0","need":3000,"unit":"건","rpm":400},{"code":"tm_lunch_100","cat":"time","catLabel":"시간대·요일","name":"점심 입문","kind":"time2","need":100,"unit":"건","rpm":30},{"code":"tm_lunch_500","cat":"time","catLabel":"시간대·요일","name":"점심 숙련","kind":"time2","need":500,"unit":"건","rpm":60},{"code":"tm_lunch_1500","cat":"time","catLabel":"시간대·요일","name":"점심 베테랑","kind":"time2","need":1500,"unit":"건","rpm":150},{"code":"tm_lunch_3000","cat":"time","catLabel":"시간대·요일","name":"점심 마스터","kind":"time2","need":3000,"unit":"건","rpm":400},{"code":"tm_golden_100","cat":"time","catLabel":"시간대·요일","name":"골든아워 입문","kind":"time4","need":100,"unit":"건","rpm":30},{"code":"tm_golden_500","cat":"time","catLabel":"시간대·요일","name":"골든아워 숙련","kind":"time4","need":500,"unit":"건","rpm":60},{"code":"tm_golden_1500","cat":"time","catLabel":"시간대·요일","name":"골든아워 베테랑","kind":"time4","need":1500,"unit":"건","rpm":150},{"code":"tm_golden_3000","cat":"time","catLabel":"시간대·요일","name":"골든아워 마스터","kind":"time4","need":3000,"unit":"건","rpm":400},{"code":"tm_midnight_100","cat":"time","catLabel":"시간대·요일","name":"심야 입문","kind":"time6","need":100,"unit":"건","rpm":30},{"code":"tm_midnight_500","cat":"time","catLabel":"시간대·요일","name":"심야 숙련","kind":"time6","need":500,"unit":"건","rpm":60},{"code":"tm_midnight_1500","cat":"time","catLabel":"시간대·요일","name":"심야 베테랑","kind":"time6","need":1500,"unit":"건","rpm":150},{"code":"tm_midnight_3000","cat":"time","catLabel":"시간대·요일","name":"심야 마스터","kind":"time6","need":3000,"unit":"건","rpm":400},{"code":"tm_weekend_5","cat":"time","catLabel":"시간대·요일","name":"주말 라이더","kind":"weekend","need":5,"unit":"일","rpm":30},{"code":"tm_weekend_20","cat":"time","catLabel":"시간대·요일","name":"주말 단골","kind":"weekend","need":20,"unit":"일","rpm":100},{"code":"tm_weekend_50","cat":"time","catLabel":"시간대·요일","name":"주말 전설","kind":"weekend","need":50,"unit":"일","rpm":300},{"code":"tm_allday_10","cat":"time","catLabel":"시간대·요일","name":"올데이 철인","kind":"allday","need":10,"unit":"일","rpm":50},{"code":"tm_allday_50","cat":"time","catLabel":"시간대·요일","name":"올데이 마스터","kind":"allday","need":50,"unit":"일","rpm":200},{"code":"tm_allday_150","cat":"time","catLabel":"시간대·요일","name":"올데이 신화","kind":"allday","need":150,"unit":"일","rpm":600},{"code":"st_7","cat":"streak","catLabel":"연속 출근","name":"7일 연속 출근","kind":"streak","need":7,"unit":"일","rpm":30},{"code":"st_30","cat":"streak","catLabel":"연속 출근","name":"한 달 개근","kind":"streak","need":30,"unit":"일","rpm":100},{"code":"st_100","cat":"streak","catLabel":"연속 출근","name":"백일 개근","kind":"streak","need":100,"unit":"일","rpm":300},{"code":"st_365","cat":"streak","catLabel":"연속 출근","name":"365일 철인","kind":"streak","need":365,"unit":"일","rpm":1200},{"code":"safe_500","cat":"safekm","catLabel":"무과속 안전","name":"무과속 500km","kind":"safekm","need":500,"unit":"km","rpm":50},{"code":"safe_2000","cat":"safekm","catLabel":"무과속 안전","name":"무과속 2,000km","kind":"safekm","need":2000,"unit":"km","rpm":100},{"code":"safe_5000","cat":"safekm","catLabel":"무과속 안전","name":"무과속 5,000km","kind":"safekm","need":5000,"unit":"km","rpm":250},{"code":"safe_10000","cat":"safekm","catLabel":"무과속 안전","name":"무과속 1만km","kind":"safekm","need":10000,"unit":"km","rpm":1200},{"code":"safe_30000","cat":"safekm","catLabel":"무과속 안전","name":"무과속 3만km","kind":"safekm","need":30000,"unit":"km","rpm":2500},{"code":"com_10","cat":"community","catLabel":"커뮤니티 기여","name":"기여 입문 10건","kind":"community","need":10,"unit":"건","rpm":30},{"code":"com_50","cat":"community","catLabel":"커뮤니티 기여","name":"기여 숙련 50건","kind":"community","need":50,"unit":"건","rpm":80},{"code":"com_200","cat":"community","catLabel":"커뮤니티 기여","name":"기여 베테랑 200건","kind":"community","need":200,"unit":"건","rpm":250},{"code":"com_500","cat":"community","catLabel":"커뮤니티 기여","name":"기여 레전드 500건","kind":"community","need":500,"unit":"건","rpm":1200}];
export const ECON_BADGE_CATS=[{key:"deliveries",label:"누적 건수"},{key:"time",label:"시간대·요일"},{key:"streak",label:"연속 출근"},{key:"safekm",label:"무과속 안전"},{key:"community",label:"커뮤니티 기여"}];
export const ECON_LEVEL_TITLES=[{min:1,max:9,title:"\uc785\ubb38 \ub77c\uc774\ub354"},{min:10,max:24,title:"\uace8\ubaa9 \uc5d0\uc774\uc2a4"},{min:25,max:44,title:"\ubca0\ud14c\ub791 \ub77c\uc774\ub354"},{min:45,max:69,title:"\ub3c4\ub85c\uc758 \ub9c8\uc2a4\ud130"},{min:70,max:89,title:"\uc9c0\uc5ed \ub808\uc804\ub4dc"},{min:90,max:99,title:"\ub9e5\uc2dc\uba48 \uc5e0\ud37c\ub7ec"},];export function levelFromXp(xp){const v=Math.max(0,Math.floor(Number(xp)||0));return Math.max(1,Math.min(99,1+Math.floor(v/50)));}export function levelTitleOf(level){const l=Math.max(1,Math.min(99,Math.floor(Number(level)||1)));const t=ECON_LEVEL_TITLES.find((x)=>l>=x.min&&l<=x.max);return t?t.title:"\uc785\ubb38 \ub77c\uc774\ub354";}export function levelInfo(xp){const v=Math.max(0,Math.floor(Number(xp)||0));const level=levelFromXp(v);const base=(level-1)*50;const nextXp=level>=99?null:level*50;return{xp:v,level,title:levelTitleOf(level),nextXp,pct:level>=99?100:Math.max(0,Math.min(100,Math.round(((v-base)/50)*100)))};} 
export const ECON_TIME_BUCKETS=[{from:5,to:8,title:"새벽 첫콜의 제왕",code:"tt_dawn_king",titles:["아침잠이 뭔가요","해 뜨기 전 선봉장","편의점 커피 단골","새벽 첫콜의 제왕"]},{from:8,to:11,title:"아침 출근길 라이더",code:"",titles:["모닝콜 수호자","브런치 셔틀 장인","출근길 지배자","아침 출근길 라이더"]},{from:11,to:14,title:"런치 피크 헌터",code:"tt_lunch_hunter",titles:["점심 전쟁 생존자","직장인 배고픔 해결사","엘리베이터 눈치 9단","런치 피크 헌터"]},{from:14,to:17,title:"오후 한가한 시간",code:"",titles:["비수기 지키는 의리파","커피 배달 인간문화재","오후의 숨은 고수","오후 한가한 시간"]},{from:17,to:20,title:"골든아워 지배자",code:"tt_golden_ruler",titles:["치킨 냄새 유발자","퇴근길 식탁 지킴이","단가 상승의 귀재","골든아워 지배자"]},{from:20,to:22,title:"저녁 배달 라이더",code:"",titles:["야식 탕진 공범","네온사인 유령","치맥 배달 요정","저녁 배달 라이더"]},{from:22,to:26,title:"심야의 질주자",code:"tt_midnight_sprinter",titles:["올빼미 영주","불 꺼진 동네 보안관","새벽 3시 야식의 신","심야의 질주자"]}];export const ECON_WEEKEND_TITLES=["남들 쉴 때 버는 사람","우비 쓴 번개","빗길 전설","주말 풀타임 전사"];export const ECON_TIME_TIER_NEEDS=[100,500,1500,3000];export const ECON_TIME_TITLES=ECON_TIME_BUCKETS.map((b)=>b.title).concat(["주말 풀타임 전사","올데이 철인"]);export function timeBucketIndex(hour){const h=((Math.floor(Number(hour)||0)%24)+24)%24;if(h>=5&&h<8)return 0;if(h>=8&&h<11)return 1;if(h>=11&&h<14)return 2;if(h>=14&&h<17)return 3;if(h>=17&&h<20)return 4;if(h>=20&&h<22)return 5;return 6;}export function timeTitleFromHist(hist){const arr=Array.isArray(hist)?hist:[];const counts=new Array(ECON_TIME_BUCKETS.length).fill(0);let total=0;for(let h=0;h<24;h++){const n=Math.max(0,Number(arr[h])||0);if(!n)continue;counts[timeBucketIndex(h)]+=n;total+=n;}if(!total)return"올데이 철인";const max=Math.max(...counts);if(max/total>=0.35){const idx=counts.indexOf(max);return ECON_TIME_BUCKETS[idx].title;}return"올데이 철인";}export function timeCodeFromHist(hist){const arr=Array.isArray(hist)?hist:[];const counts=new Array(ECON_TIME_BUCKETS.length).fill(0);let total=0;for(let h=0;h<24;h++){const n=Math.max(0,Number(arr[h])||0);if(!n)continue;counts[timeBucketIndex(h)]+=n;total+=n;}if(!total)return"";const max=Math.max(...counts);const idx=counts.indexOf(max);return max/total>=0.35?(ECON_TIME_BUCKETS[idx].code||""):"";}export function timeUnlockedCodes(hist,opts={}){const arr=Array.isArray(hist)?hist:[];const out=new Set();const counts=new Array(ECON_TIME_BUCKETS.length).fill(0);let total=0;for(let h=0;h<24;h++){const n=Math.max(0,Number(arr[h])||0);if(!n)continue;counts[timeBucketIndex(h)]+=n;total+=n;}if(total<=0)return out;for(let k=0;k<ECON_TIME_BUCKETS.length;k++){const b=ECON_TIME_BUCKETS[k];if(!b.code)continue;if(counts[k]>=3&&counts[k]/total>=0.25)out.add(b.code);}const weekend=Math.max(0,Number(opts.weekend)||0);if(weekend>=5)out.add("tt_weekend_warrior");const covered=[0,2,4,6].filter((k)=>counts[k]>=1).length;if(total>=10&&covered===4)out.add("tt_allday_iron");return out;}export function streakMultiplier(streak){const n=Math.max(0,Math.floor(Number(streak)||0));if(n>=30)return 2.0;if(n>=7)return 1.5;if(n>=3)return 1.2;return 1.0;}export function seasonRemainingMs(item,now=Date.now()){try{if(!item||!item.season||!item.season.endsAt)return null;const end=Date.parse(item.season.endsAt);if(!Number.isFinite(end))return null;return end-now;}catch(e){return null;}}export function kstDayKey(ms=Date.now()){const d=new Date(ms+9*3600*1000);return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;}function shiftDay(day,delta){const d=new Date(`${day}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);}export function streakFromDays(days,today){const set=new Set(Array.isArray(days)?days:[]);if(!set.size)return 0;let start=today;if(!set.has(start)){const y=shiftDay(today,-1);if(!set.has(y))return 0;start=y;}let n=0;for(let d=start;set.has(d);d=shiftDay(d,-1))n++;return n;}export function sanitizeStatus(raw){return String(raw==null?"":raw).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/[<>"'`&\\]/g,"").replace(/\s+/g," ").trim().slice(0,24);}const DEFAULT_EQUIPPED={border:"bd_classic",bubble:"bb_standard",title:"tt_rookie",skin:"sk_deepblack",badge:"",effect:"ef_none",figurine:"fig_01_m_pulse_white", bike:"mk_bike_pulse_white",box:"mk_box_black_hard",jacket:"mk_jacket_black_leather",helmet:"mk_helmet_black_openface",base:"mk_base_m01",gloves:"mk_gloves_black_knit",pants:"mk_pants_cotton_cargo",shoes:"mk_shoes_black_sneakers",mount:"mk_mount_silver_clamp",cupholder:"mk_cup_black_cage",avatarMode:"figurine",bikePaint:"bp_stock"};const SLOT_TYPE={border:"border",bubble:"bubble",title:"title",skin:"skin",badge:"badge",effect:"effect",figurine:"figurine"};export const FIG_DEFAULT_ID="fig_01_m_pulse_white";
 
export const BIKE_PAINTS=[
 {id:"bp_stock",label:"순정 그대로",short:"순정",hex:""},
 {id:"bp_pearl_white",label:"펄 화이트",short:"펄 화이트",hex:"#F2F3F5"},
 {id:"bp_matte_black",label:"매트 블랙",short:"매트 블랙",hex:"#2B2E34"},
 {id:"bp_racing_red",label:"레이싱 레드",short:"레이싱 레드",hex:"#D4212C"},
 {id:"bp_cobalt_blue",label:"코발트 블루",short:"코발트 블루",hex:"#1F57D6"},
 {id:"bp_titan_gray",label:"티탄 그레이",short:"티탄 그레이",hex:"#737B86"},
 {id:"bp_gold_edition",label:"골드 에디션",short:"골드",hex:"#E2A93A"},
 {id:"bp_emerald_mint",label:"에메랄드 민트",short:"에메랄드",hex:"#17A97B"}
];
export const BIKE_PAINT_MAP=Object.fromEntries(BIKE_PAINTS.map((p)=>[p.id,p]));
const BP_STOPS=[0,.18,.40,.66,.86,1],BP_MULT=[0,.05,.35,.85,1,1];
export function bikePaintHex6(v){const m=/^#?([0-9a-fA-F]{6})$/.exec(String(v||"").trim());return m?m[1].toLowerCase():"";}
export function bikePaintNormId(v){const s=String(v||"").trim();if(BIKE_PAINT_MAP[s])return s;if(/^bp_c_[0-9a-fA-F]{6}$/.test(s))return "bp_c_"+s.slice(5).toLowerCase();return "bp_stock";}
export function bikePaintHexOf(id){const pid=bikePaintNormId(id);if(BIKE_PAINT_MAP[pid])return BIKE_PAINT_MAP[pid].hex||"";return "#"+pid.slice(5).toUpperCase();}
export function bikePaintLabelOf(id){const pid=bikePaintNormId(id);if(BIKE_PAINT_MAP[pid])return BIKE_PAINT_MAP[pid].label;return "커스텀 #"+pid.slice(5).toUpperCase();}
export function bikePaintShortOf(id){const pid=bikePaintNormId(id);if(BIKE_PAINT_MAP[pid])return BIKE_PAINT_MAP[pid].short;return "#"+pid.slice(5).toUpperCase();}
export function bikePaintTable(id){const hx=bikePaintHexOf(id);const m=/^#([0-9a-fA-F]{6})$/.exec(hx);if(!m)return null;const c=[0,2,4].map((i)=>parseInt(m[1].slice(i,i+2),16)/255);const mk=(ch)=>{const out=[];for(let i=0;i<17;i+=1){const t=i/16;let mm=BP_MULT[BP_MULT.length-1];for(let k=0;k<BP_STOPS.length-1;k+=1){if(t<=BP_STOPS[k+1]){const f=(t-BP_STOPS[k])/(BP_STOPS[k+1]-BP_STOPS[k]);mm=BP_MULT[k]+f*(BP_MULT[k+1]-BP_MULT[k]);break;}}let v=mm*c[ch];if(t>.86)v+=((t-.86)/.14)*.55*(1-c[ch]);out.push(Math.max(0,Math.min(1,v)));}return out;};return{r:mk(0),g:mk(1),b:mk(2)};}
export function bikePaintPixel(r,g,b,tbl){const t=(0.213*r+0.715*g+0.072*b)/255;const n=tbl.r.length-1;const pos=Math.max(0,Math.min(n-1e-6,t*n));const i=Math.floor(pos);const f=pos-i;return[(tbl.r[i]+(tbl.r[i+1]-tbl.r[i])*f)*255,(tbl.g[i]+(tbl.g[i+1]-tbl.g[i])*f)*255,(tbl.b[i]+(tbl.b[i+1]-tbl.b[i])*f)*255];}
 
export const FIG_LEGACY_ID_MAP={"fig_01_m_pcx_white": "fig_01_m_pulse_white", "fig_02_f_pcx_white": "fig_02_f_pulse_white", "fig_03_m_pcx_black": "fig_03_m_pulse_black", "fig_04_f_ct125_olive": "fig_04_f_trail_olive", "fig_05_m_nmax_gray": "fig_05_m_max125_gray", "fig_06_m_pcx_red": "fig_06_m_pulse_red", "fig_07_f_nmax_blue": "fig_07_f_max125_blue", "fig_08_m_adv_sand": "fig_08_m_adventure_sand", "fig_11_m_forza_carbon": "fig_11_m_grand350_carbon", "fig_12_f_ct125_yellow": "fig_12_f_trail_yellow", "fig_13_m_xmax_gold": "fig_13_m_max300_gold", "fig_17_f_burgman_white": "fig_17_f_lounge_white", "fig_18_m_address_black": "fig_18_m_classic_black", "fig_19_f_cub_green": "fig_19_f_retro_green", "fig_21_f_cub_yellow": "fig_21_f_retro_yellow", "fig_22_m_pcx_pearlgray": "fig_22_m_pulse_pearlgray", "fig_23_f_nmax_milky": "fig_23_f_max125_milky", "fig_24_m_uhr_blue": "fig_24_m_highway_blue", "fig_25_f_adv_khaki": "fig_25_f_adventure_khaki", "fig_53_m_urban_tactical": "fig_53_m_adventure_tactical"};function figNormId(id){return (id&&FIG_LEGACY_ID_MAP[id])||id;} export function normalizeFigId(id){try{const k=String(id==null?"":id).trim();if(!k)return FIG_DEFAULT_ID;const n=FIG_LEGACY_ID_MAP[k]||k;return (ECON_ITEM_MAP[n]&&ECON_ITEM_MAP[n].type==="figurine")?n:FIG_DEFAULT_ID;}catch(e){return FIG_DEFAULT_ID;}}try{if(typeof window!=="undefined")window.normalizeFigId=normalizeFigId;}catch(e){}function figMigrateLegacy(E){try{const _nz=(v)=>(v&&FIG_LEGACY_ID_MAP[v])||v;if(!E.equipped||typeof E.equipped!=="object")E.equipped={};const eq=normalizeFigId(E.equipped.figurine||E.fig_equipped);E.equipped.figurine=eq;E.fig_equipped=eq;E.fig_owned=Array.from(new Set((Array.isArray(E.fig_owned)?E.fig_owned:[]).map(normalizeFigId)));if(E.inventory&&typeof E.inventory==="object"){const inv={};for(const k of Object.keys(E.inventory)){const nk=_nz(k);if(!inv[nk])inv[nk]=E.inventory[k];}E.inventory=inv;}}catch(e){}}function defaultEcon(){return{v:1,max:0,rpm:0,inventory:{},equipped:{...DEFAULT_EQUIPPED},fig_owned:["fig_01_m_pulse_white"],fig_equipped:"fig_01_m_pulse_white",statusText:"",timeTitle:"",attendance:{days:[],lastDay:""},progress:{safekm:0,day:"",dayValue:0,totalKm:0,tday:"",tdayValue:0},timeHist:new Array(24).fill(0),weekendCount:0,alldayDays:0,communityCount:0,weekendDates:{},alldayDates:{},timeHistSeen:{},timeHistDay:{},communitySeen:{},communityByKind:{},server:null,ledger:[],keys:{},stepRpmLocal:0,referral:{status:"none",referrerCode:"",rewardedAt:0},};}try{(function(){if(typeof document==="undefined"||document.getElementById("shop-showcase-v43109"))return;const st=document.createElement("style");st.id="shop-showcase-v43109";st.textContent=`/* ═══ v4.3.109 아이템샵 쇼케이스 — ① 큰 장착창 입구 ② 테마 세트 중앙 데모 팝업 ③ LV.1~10 라인업 ═══ */
.fs-equip-entry{display:flex;align-items:center;gap:8px;width:100%;min-height:58px;padding:8px 10px;border-radius:17px;background:linear-gradient(135deg,rgba(245,184,46,.22),rgba(245,184,46,.05) 62%,rgba(245,184,46,.12));border:1.5px solid rgba(245,184,46,.62);color:var(--fs-text,#F5F3EC);text-align:left;box-shadow:0 6px 16px rgba(245,170,20,.16),inset 0 1px 0 rgba(255,255,255,.12);flex:0 0 auto;}
.fs-equip-entry:active{transform:scale(.99);}
.fs-grid > .fs-equip-entry{grid-column:1/-1;margin-bottom:2px;}
.fs-deco > .fs-equip-entry{margin:4px 0 8px;width:100%;}
.fse-ico{flex:0 0 38px;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(180deg,#FFD866,#F8B31E);color:#1B1300;box-shadow:0 4px 10px rgba(245,170,20,.32);}
.fse-ico svg{width:22px;height:22px;}
.fse-txt{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;line-height:1.15;}
.fse-txt small{font-size:9.5px;font-weight:800;color:var(--fs-muted,#A8ABB2);letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.fse-txt b{font-size:14px;font-weight:900;letter-spacing:-.02em;margin-top:2px;color:var(--fs-text,#F5F3EC);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.fse-minis{flex:0 0 auto;display:flex;align-items:center;gap:3px;}
.fse-mini{width:24px;height:24px;border-radius:8px;overflow:hidden;display:grid;place-items:center;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.16);flex:0 0 24px;}
.fse-mini-img img{width:100%;height:100%;object-fit:contain;padding:1px;}
.fse-mini-txt{font-size:9px;font-weight:900;color:#FFD166;letter-spacing:-.02em;}
.fse-mini-txt[data-role="bubble"]{color:#8AD8FF;}
.fse-mini-txt[data-role="effect"]{color:#FF9A9A;}
.fse-mini-txt[data-role="skin"]{color:#B6A8FF;}
html[data-theme="light"] .fs-equip-entry{background:linear-gradient(135deg,#FFF4D2,#FFE9AE 62%,#FFF7DF);border-color:#D9A21B;color:#14171B;box-shadow:0 4px 12px rgba(200,150,30,.18);}
html[data-theme="light"] .fse-txt b{color:#14171B;}
html[data-theme="light"] .fse-txt small{color:#6B4700;}
html[data-theme="light"] .fse-mini{background:#FFFFFF;border-color:#D9D2BC;}
html[data-theme="light"] .fse-mini-txt{color:#7A4A00;}
html[data-theme="light"] .fse-mini-txt[data-role="bubble"]{color:#0B5C8A;}
html[data-theme="light"] .fse-mini-txt[data-role="effect"]{color:#A4262C;}
html[data-theme="light"] .fse-mini-txt[data-role="skin"]{color:#4B3BA8;}
/* ── 세트/단품 라인업 탭 ── */
.sl-seg{display:flex;gap:4px;padding:3px;border-radius:14px;background:var(--surface-2,#1E2228);border:1px solid var(--line,#2A2F37);margin:6px 0 4px;}
.sl-segbtn{flex:1 1 0;min-width:0;height:40px;border-radius:11px;font-size:12.5px;font-weight:800;color:var(--muted,#A8ABB2);display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;}
.sl-segbtn.on{background:linear-gradient(180deg,#FFD866,#F8B31E);color:#1B1300;font-weight:900;box-shadow:0 4px 10px rgba(245,170,20,.26);}
html[data-theme="light"] .sl-segbtn.on{color:#1B1300;}
.sl-root{display:flex;flex-direction:column;gap:2px;}
.sl-sec{margin:8px 0 2px;}
.sl-sec-head{display:flex;align-items:center;gap:6px;margin:0 2px 6px;}
.sl-lv{flex:0 0 auto;display:inline-flex;align-items:center;height:21px;padding:0 7px;border-radius:7px;background:var(--tc,#9AA3AF);color:#0F1114;font-size:10px;font-weight:900;letter-spacing:-.01em;}
.sl-tier{font-size:13px;font-weight:900;color:var(--text,#F5F3EC);letter-spacing:-.02em;}
.sl-sec-head small{font-size:10.5px;font-weight:800;color:var(--muted,#A8ABB2);}
.sl-line{flex:1 1 auto;height:1px;background:var(--line,#2A2F37);margin-left:4px;}
html[data-theme="light"] .sl-lv{color:#0F1114 !important;}
html[data-theme="light"] .sl-tier{color:#111827;}
/* 구성 4종 (카드) */
#econ-shop-host .fx-pkg .fx-parts span i{font-style:normal;color:var(--muted,#A8ABB2);font-weight:800;}
#econ-shop-host .fx-pkg .fx-demo-hint{margin-left:auto;display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:999px;font-size:9px;font-weight:900;color:#FFD166;border:1px solid rgba(245,184,46,.45);background:rgba(245,184,46,.12);white-space:nowrap;}
html[data-theme="light"] #econ-shop-host .fx-pkg .fx-demo-hint{color:#7A5200;border-color:#D9A21B;background:#FFF4D2;}
#econ-shop-host .es-card.es-setcard:not(.fx-setcard) .es-prev.es-setprev{background:#101318 !important;}
/* ── 단품 부위 카드 ── */
#econ-shop-host .es-card.es-partcard .es-prev.es-partprev{height:76px !important;min-height:76px !important;position:relative;display:grid;place-items:center;overflow:hidden;border-radius:10px;background:radial-gradient(75% 75% at 50% 50%,rgba(255,255,255,.09),rgba(0,0,0,.05) 70%),#101318;}
html[data-theme="light"] #econ-shop-host .es-card.es-partcard .es-prev.es-partprev{background:radial-gradient(75% 75% at 50% 50%,#FFFFFF,#ECE9DE 75%);}
#econ-shop-host .es-card.es-partcard .sd-rolepill{position:absolute;left:5px;top:5px;z-index:2;display:inline-flex;align-items:center;height:17px;padding:0 6px;border-radius:6px;font-size:9px;font-weight:900;color:#1B1300;background:linear-gradient(180deg,#FFD866,#F8B31E);letter-spacing:-.01em;}
.sd-partimg{display:block;position:relative;flex:0 0 auto;overflow:hidden;}
.sd-partimg > img{display:block;width:100%;height:100%;object-fit:contain;max-width:none;}
.sd-prevpart{max-height:64px;max-width:100%;object-fit:contain;}
span.sd-prevpart{max-height:none;}
/* ── 중앙 데모 팝업 (진짜 가운데 모달) ── */
.sheet-backdrop:has(> .sheet.sheet-setdemo){align-items:center !important;justify-content:center !important;padding:14px 8px !important;background:rgba(5,7,10,.78) !important;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);}
html[data-theme="light"] .sheet-backdrop:has(> .sheet.sheet-setdemo){background:rgba(20,22,26,.5) !important;}
.sheet.sheet-setdemo{width:100% !important;max-width:348px !important;max-height:calc(100dvh - 24px) !important;margin:0 !important;padding:0 !important;border-radius:24px !important;border:1.5px solid rgba(245,184,46,.5) !important;overflow:hidden !important;display:flex !important;flex-direction:column !important;background:var(--surface,#15181D) !important;box-shadow:0 24px 60px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.06) !important;animation:sdPop .18s cubic-bezier(.22,.61,.36,1) !important;}
@keyframes sdPop{from{opacity:0;transform:scale(.94) translateY(10px);}to{opacity:1;transform:none;}}
html body .sheet-backdrop:has(> .sheet.sheet-setdemo) > .sheet.sheet-setdemo{max-height:calc(100dvh - 24px) !important;}
.sheet.sheet-setdemo .sheet-grab{display:none !important;}
.sheet.sheet-setdemo .sheet-body{padding:0 !important;overflow-y:auto !important;overflow-x:hidden !important;flex:1 1 auto;min-height:0;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;}
.sd-wrap{display:flex;flex-direction:column;min-width:0;max-width:100%;}
.sd-head{position:relative;padding:12px 14px 10px;display:flex;flex-direction:column;gap:3px;background:radial-gradient(120% 130% at 100% 0%,rgba(245,184,46,.24),rgba(0,0,0,0) 58%),var(--surface,#15181D);border-bottom:1px solid var(--line,#2A2F37);}
.sd-close{position:absolute;right:10px;top:10px;width:36px;height:36px;border-radius:50%;background:var(--surface-2,#1E2228);color:var(--text,#F5F3EC);display:grid;place-items:center;font-size:15px;font-weight:900;border:1px solid var(--line-2,#3A404A);z-index:2;}
.sd-close:active{transform:scale(.94);}
.sd-headtop{display:flex;align-items:center;gap:5px;padding-right:42px;flex-wrap:wrap;}
.sd-tier{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:8px;font-size:10px;font-weight:900;color:#0F1114;letter-spacing:-.01em;white-space:nowrap;}
.sd-rar{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:8px;font-size:10px;font-weight:900;color:var(--muted,#A8ABB2);border:1px solid var(--line-2,#3A404A);white-space:nowrap;}
.sd-fxtag{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:8px;font-size:10px;font-weight:900;color:#FFD166;border:1px solid rgba(245,184,46,.55);background:rgba(245,184,46,.12);white-space:nowrap;}
html[data-theme="light"] .sd-fxtag{color:#7A5200;}
.sd-name{font-size:17px;font-weight:900;letter-spacing:-.02em;color:var(--text,#F5F3EC);line-height:1.25;padding-right:42px;word-break:keep-all;}
.sd-sub{font-size:11px;font-weight:700;color:var(--muted,#A8ABB2);line-height:1.45;word-break:keep-all;}
.sd-scroll{display:flex;flex-direction:column;gap:8px;padding:10px 10px 6px;min-width:0;}
.sd-mock{border:1px solid var(--line,#2A2F37);border-radius:15px;overflow:hidden;background:var(--surface-2,#1E2228);min-width:0;}
.sd-mock.sd-on{border-color:rgba(245,184,46,.7);box-shadow:0 0 0 1px rgba(245,184,46,.35) inset;}
.sd-loc{display:flex;align-items:center;gap:6px;padding:7px 9px;font-size:10.5px;font-weight:800;color:var(--muted,#A8ABB2);border-bottom:1px solid var(--line,#2A2F37);min-width:0;}
.sd-loc span{flex:0 0 auto;display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:6px;background:rgba(245,184,46,.18);color:#F5B82E;font-weight:900;font-size:9px;white-space:nowrap;}
html[data-theme="light"] .sd-loc span{color:#7A5200;background:rgba(245,184,46,.24);}
.sd-loc b{font-size:11.5px;font-weight:900;color:var(--text,#F5F3EC);letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
.sd-loc em{flex:0 0 auto;margin-left:auto;font-style:normal;font-size:9px;font-weight:800;color:var(--dim,#8E95A2);white-space:nowrap;}
.sd-stagebox{position:relative;min-width:0;overflow:hidden;}
/* 지도 핀 목업 */
.sd-stagebox.sd-map{height:156px;background:radial-gradient(70% 70% at 50% 42%,rgba(245,184,46,.14),rgba(0,0,0,0) 70%),linear-gradient(180deg,#131821,#0A0D12);}
.sd-map-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px);background-size:28px 28px;pointer-events:none;}
.sd-map-pinwrap{position:absolute;left:50%;top:8px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px;max-width:90%;}
.sd-map-nc{position:relative;display:flex;align-items:center;justify-content:center;width:124px;height:56px;overflow:hidden;}
.sd-map-nc > img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;z-index:0;}
.sd-map-nc > b{position:relative;z-index:1;font-size:11px;font-weight:900;color:#fff;letter-spacing:-.01em;white-space:nowrap;text-shadow:0 1px 3px rgba(0,0,0,.9);max-width:94px;overflow:hidden;text-overflow:ellipsis;}
.sd-map-pinbox{position:relative;width:44px;aspect-ratio:.75;display:grid;place-items:center;}
.sd-map-pinbox > img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 4px 6px rgba(0,0,0,.55));}
.sd-map-pinbox > i{position:absolute;left:50%;top:36%;transform:translate(-50%,-50%);width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:10.5px;font-weight:900;color:#fff;background:rgba(0,0,0,.42);text-shadow:0 1px 2px #000;}
.sd-map-speed{margin-top:1px;font-size:9px;font-weight:900;color:#1B1300;background:#F5B82E;padding:1px 6px;border-radius:5px;line-height:1.35;}
.sd-map-here{position:absolute;right:8px;bottom:6px;font-size:8.5px;font-weight:800;color:rgba(255,255,255,.55);letter-spacing:-.01em;}
/* 채팅 말풍선 목업 */
.sd-stagebox.sd-chat{padding:12px 10px;background:linear-gradient(165deg,#10151D,#0A0D12);display:flex;align-items:center;}
.sd-chat-row{display:flex;align-items:flex-start;gap:8px;min-width:0;width:100%;}
.sd-chat-av{position:relative;flex:0 0 40px;width:40px;height:40px;display:grid;place-items:center;}
.sd-chat-av > img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;}
.sd-chat-av > i{position:relative;z-index:1;width:21px;height:21px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:10px;font-weight:900;color:#fff;background:rgba(0,0,0,.5);}
.sd-chat-av.ld-swring{border-radius:50%;}
.sd-chat-col{display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-width:0;flex:1 1 auto;}
.sd-chat-name{font-size:11.5px;font-weight:900;color:#FFD166;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;text-shadow:0 1px 2px rgba(0,0,0,.8);}
.sd-bubble{position:relative;display:inline-flex;align-items:center;justify-content:center;width:174px;max-width:100%;aspect-ratio:1.24;}
.sd-bubble > img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;z-index:0;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5));}
.sd-bubble > em{position:relative;z-index:1;font-style:normal;font-size:12px;font-weight:800;color:#fff;padding:0 10% 22%;text-align:center;line-height:1.3;word-break:keep-all;text-shadow:0 1px 2px rgba(0,0,0,.85);}
/* 프로필 카드 목업 */
.sd-stagebox.sd-profile{padding:10px;background:radial-gradient(80% 90% at 85% 0%,rgba(245,184,46,.14),rgba(0,0,0,0) 65%),linear-gradient(160deg,#12161E,#0A0D12);}
.sd-profile-card{position:relative;border-radius:14px;padding:10px;background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(0,0,0,.32) 62%),#12151C;border:1px solid rgba(255,255,255,.13);overflow:hidden;min-width:0;}
.sd-profile-card.ld-home{min-height:0;color:#F5F3EC;padding:10px;}
.sd-profile-top{display:flex;align-items:center;gap:9px;min-width:0;}
.sd-profile-av{position:relative;flex:0 0 52px;width:52px;height:52px;display:grid;place-items:center;}
.sd-profile-av > img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;}
.sd-profile-av > i{position:relative;z-index:1;width:29px;height:29px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:13px;font-weight:900;color:#fff;background:rgba(0,0,0,.5);}
.sd-profile-av.ld-swring{border-radius:50%;border-width:4px;}
.sd-profile-who{min-width:0;}
.sd-profile-who b{display:block;font-size:13.5px;font-weight:900;letter-spacing:-.02em;color:#F5F3EC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sd-profile-who small{display:block;margin-top:1px;font-size:9.5px;font-weight:700;color:#A8ABB2;}
.sd-namecard{position:relative;display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;height:50px;margin-top:8px;padding:0 14px;overflow:hidden;border-radius:10px;}
.sd-namecard > img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;z-index:0;}
.sd-namecard > b{position:relative;z-index:1;font-size:12px;font-weight:900;color:#fff;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px rgba(0,0,0,.9);}
.sd-namecard > small{position:relative;z-index:1;flex:0 0 auto;font-size:8.5px;font-weight:800;color:rgba(255,255,255,.88);white-space:nowrap;text-shadow:0 1px 2px #000;}
/* 랭킹 순위 행 목업 */
.sd-stagebox.sd-rankbox{padding:12px 10px;background:linear-gradient(160deg,#11151C,#0A0D12);}
.sd-rank{position:relative;display:flex;align-items:center;gap:7px;height:52px;padding:0 10px;border-radius:12px;overflow:hidden;background:#12151C;border:1px solid rgba(255,255,255,.10);min-width:0;}
.sd-rank.ld-home{min-height:0;padding:0 10px;height:52px;border-radius:12px;}
.sd-rank > img.sd-rank-bg{position:absolute;right:0;top:0;width:76%;height:100%;object-fit:cover;object-position:right center;-webkit-mask-image:linear-gradient(90deg,transparent,#000 42%);mask-image:linear-gradient(90deg,transparent,#000 42%);opacity:.92;z-index:0;}
.sd-rank > *:not(.sd-rank-bg){position:relative;z-index:1;}
.sd-rank-no{flex:0 0 22px;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:10.5px;font-weight:900;color:#1B1300;background:linear-gradient(180deg,#FFD866,#F8B31E);}
.sd-rank-av{position:relative;flex:0 0 30px;width:30px;height:30px;display:grid;place-items:center;}
.sd-rank-av > img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;}
.sd-rank-av > i{position:relative;z-index:1;width:15px;height:15px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:8px;font-weight:900;color:#fff;background:rgba(0,0,0,.5);}
.sd-rank-av.ld-swring{border-radius:50%;border-width:2px;}
.sd-rank-nick{font-size:12px;font-weight:900;color:#fff;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:86px;text-shadow:0 1px 2px rgba(0,0,0,.8);}
.sd-rank-reg{margin-left:auto;font-size:9.5px;font-weight:700;color:#C7CBD1;white-space:nowrap;}
.sd-rank-cnt{font-style:normal;font-size:10.5px;font-weight:900;color:#FFD166;white-space:nowrap;}
/* 레거시 세트(골든아워~크롬 홀로그램) CSS 목업 오버라이드 */
.sd-map-nc-css{width:auto;min-width:96px;height:30px;padding:0 11px;border-radius:9px;border:1px solid rgba(245,184,46,.55);background:#171B22;gap:4px;}
.sd-map-nc-css.ld-home{min-height:0;height:30px;padding:0 11px;display:flex;align-items:center;justify-content:center;border-radius:9px;}
.sd-map-nc-css > b{font-size:11px;max-width:120px;}
.sd-map-pin-css{width:42px;height:42px;border-radius:50%;border:3.5px solid #F5B82E;background:#171B22;aspect-ratio:auto;display:grid;place-items:center;box-shadow:0 4px 10px rgba(0,0,0,.5);}
.sd-map-pin-css > i{position:static;transform:none;width:26px;height:26px;background:rgba(0,0,0,.42);}
.sd-profile-card.ld-home.sk-sk_set_goldenhour,.sd-profile-card.ld-home.sk-sk_set_bluelightning,.sd-profile-card.ld-home.sk-sk_set_cyberrain,.sd-profile-card.ld-home.sk-sk_set_auroranight,.sd-profile-card.ld-home.sk-sk_set_chromeholo{color:#F5F3EC;}
.sd-namecard-css.ld-swskin{position:relative;display:flex;align-items:center;justify-content:space-between;width:100%;height:46px;padding:0 14px;margin-top:8px;border-radius:10px;border:1px solid rgba(255,255,255,.16);}
.sd-namecard-css > b{font-size:12px;font-weight:900;color:#fff;}
.sd-namecard-css > small{font-size:8.5px;font-weight:800;color:rgba(255,255,255,.86);}
.sd-rank-css.ld-home{background:#12151C;}
.sd-rank-css.ld-home.sk-sk_set_goldenhour,.sd-rank-css.ld-home.sk-sk_set_bluelightning,.sd-rank-css.ld-home.sk-sk_set_cyberrain,.sd-rank-css.ld-home.sk-sk_set_auroranight,.sd-rank-css.ld-home.sk-sk_set_chromeholo{color:#F5F3EC;}
/* ── 구성 4종 · 단품 구매 줄 ── */
.sd-parts{border:1px solid var(--line,#2A2F37);border-radius:15px;background:var(--surface-2,#1E2228);padding:9px 9px 6px;min-width:0;}
.sd-parts-cap{display:flex;align-items:baseline;justify-content:space-between;gap:6px;margin:0 2px 6px;flex-wrap:wrap;}
.sd-parts-cap b{font-size:12.5px;font-weight:900;color:var(--text,#F5F3EC);letter-spacing:-.02em;}
.sd-parts-cap small{font-size:9.5px;font-weight:700;color:var(--muted,#A8ABB2);}
.sd-partrow{display:flex;align-items:center;gap:7px;min-height:48px;padding:5px 7px;border-radius:11px;border:1px solid transparent;cursor:pointer;}
.sd-partrow + .sd-partrow{margin-top:3px;}
.sd-partrow.on{border-color:rgba(245,184,46,.55);background:rgba(245,184,46,.10);}
.sd-partico{flex:0 0 34px;width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:rgba(0,0,0,.28);overflow:hidden;}
.sd-partico .sd-partimg{max-height:30px;display:flex;align-items:center;justify-content:center;}
.sd-partico .sd-partimg > img{height:100%;width:auto;max-width:100%;}
.sd-parttxt{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;line-height:1.2;}
.sd-parttxt small{font-size:9.5px;font-weight:800;color:#F5B82E;letter-spacing:-.01em;}
html[data-theme="light"] .sd-parttxt small{color:#7A5200;}
.sd-parttxt b{font-size:11px;font-weight:800;color:var(--text,#F5F3EC);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sd-partprice{flex:0 0 auto;font-size:10px;font-weight:900;color:var(--gold,#F5B82E);white-space:nowrap;font-variant-numeric:tabular-nums;}
.sd-partbtn{flex:0 0 auto;min-width:70px;height:36px;padding:0 9px;border-radius:10px;border:1px solid var(--line-2,#3A404A);background:var(--surface,#15181D);color:var(--text,#F5F3EC);font-size:10px;font-weight:900;letter-spacing:-.01em;white-space:nowrap;}
.sd-partbtn.primary{background:linear-gradient(180deg,#FFD866,#F8B31E);border-color:transparent;color:#1B1300;}
.sd-partbtn:disabled{opacity:.55;}
/* ── 하단 CTA ── */
.sd-foot{position:sticky;bottom:0;z-index:3;display:flex;flex-direction:column;gap:5px;padding:9px 10px 10px;background:linear-gradient(180deg,rgba(21,24,29,.86),var(--surface,#15181D) 38%);border-top:1px solid var(--line,#2A2F37);}
html[data-theme="light"] .sd-foot{background:linear-gradient(180deg,rgba(255,255,255,.9),var(--surface,#FFFFFF) 38%);}
.sd-cta{width:100%;min-height:48px;padding:6px 10px;border-radius:14px;font-size:12.5px;font-weight:900;letter-spacing:-.015em;line-height:1.25;color:#1B1300;background:linear-gradient(180deg,#FFD866,#F8B31E);box-shadow:0 8px 18px rgba(245,170,20,.3),inset 0 1px 0 rgba(255,255,255,.55);white-space:normal;word-break:keep-all;}
.sd-cta.alt{background:var(--surface-2,#1E2228);color:var(--text,#F5F3EC);border:1.5px solid rgba(245,184,46,.6);box-shadow:none;}
.sd-cta i{font-style:normal;color:#1B1300;font-weight:900;opacity:.75;}
.sd-cta:disabled{opacity:.6;}
.sd-footnote{font-size:9.5px;font-weight:700;color:var(--muted,#A8ABB2);text-align:center;line-height:1.4;word-break:keep-all;}
@media (max-height:660px){
  .sd-stagebox.sd-map{height:140px;}
  .sd-bubble{width:152px;}
  .sd-parts-cap small{display:none;}
}
`;document.head.appendChild(st);})();}catch(e){}
export function createEconomy(ctx){const S=ctx.S;const load=(k,fb)=>{try{const v=ctx.load(k,fb);return v==null?fb:v;}catch(e){return fb;}};const save=(k,v)=>{try{ctx.save(k,v);}catch(e){}};const econLS=()=>{try{return (window.DualMode77&&window.DualMode77.econKey)?window.DualMode77.econKey():ECON_LS;}catch(e){return ECON_LS;}};function loadEconFromStore(){let E=load(econLS(),null);if(!E||typeof E!=="object")E=defaultEcon();E.equipped={...DEFAULT_EQUIPPED,...(E.equipped||{})};E.equipped.bikePaint=bikePaintNormId(E.equipped.bikePaint);if(!E.equipped.figurine)E.equipped.figurine=(typeof E.fig_equipped==="string"&&E.fig_equipped)?E.fig_equipped:"fig_01_m_pulse_white";E.fig_equipped=E.equipped.figurine;E.fig_owned=Array.isArray(E.fig_owned)?E.fig_owned.slice():["fig_01_m_pulse_white"];figMigrateLegacy(E);E.inventory=E.inventory&&typeof E.inventory==="object"?E.inventory:{};E.attendance=E.attendance&&Array.isArray(E.attendance.days)?E.attendance:{days:[],lastDay:""};E.progress={safekm:0,day:"",dayValue:0,totalKm:0,tday:"",tdayValue:0,...(E.progress||{})};E.timeHist=Array.isArray(E.timeHist)&&E.timeHist.length===24?E.timeHist:new Array(24).fill(0);E.weekendCount=Math.max(0,Math.floor(Number(E.weekendCount)||0));E.alldayDays=Math.max(0,Math.floor(Number(E.alldayDays)||0));E.communityCount=Math.max(0,Math.floor(Number(E.communityCount)||0));E.weekendDates=E.weekendDates&&typeof E.weekendDates==="object"&&!Array.isArray(E.weekendDates)?E.weekendDates:{};E.alldayDates=E.alldayDates&&typeof E.alldayDates==="object"&&!Array.isArray(E.alldayDates)?E.alldayDates:{};E.timeHistSeen=E.timeHistSeen&&typeof E.timeHistSeen==="object"&&!Array.isArray(E.timeHistSeen)?E.timeHistSeen:{};E.timeHistDay=E.timeHistDay&&typeof E.timeHistDay==="object"&&!Array.isArray(E.timeHistDay)?E.timeHistDay:{};E.communitySeen=E.communitySeen&&typeof E.communitySeen==="object"&&!Array.isArray(E.communitySeen)?E.communitySeen:{};E.communityByKind=E.communityByKind&&typeof E.communityByKind==="object"&&!Array.isArray(E.communityByKind)?E.communityByKind:{};E.ledger=Array.isArray(E.ledger)?E.ledger:[];E.keys=E.keys&&typeof E.keys==="object"?E.keys:{};E.referral=E.referral&&typeof E.referral==="object"?E.referral:{status:"none",referrerCode:"",rewardedAt:0};if(typeof E.max!=="number")E.max=0;if(typeof E.rpm!=="number")E.rpm=0;if(typeof E.statusText!=="string")E.statusText="";if(typeof E.timeTitle!=="string")E.timeTitle="";if(typeof E.timeTitleLocked!=="boolean")E.timeTitleLocked=false;if(typeof E.stepRpmLocal!=="number"){let allStepKeys=0,todayStepKeys=0;try{const todayPrefix=`rpm:steps:${kstDayKey(ctx.now ? ctx.now() : Date.now())}:`;const ks=Object.keys(E.keys||{}).filter((k)=>k.startsWith("rpm:steps:"));allStepKeys=ks.length;todayStepKeys=ks.filter((k)=>k.startsWith(todayPrefix)).length;}catch(e){allStepKeys=0;todayStepKeys=0;}E.stepRpmLocal=allStepKeys;if(todayStepKeys>0&&E.rpm<todayStepKeys)E.rpm=todayStepKeys;}E.stepRpmLocal=Math.max(0,Math.floor(+E.stepRpmLocal||0));return E;}let E=loadEconFromStore();let shopType="all";let shopRarity="all";let shopView="all";let miniProfileData=null;const myId=()=>(S.profile&&S.profile.id)||"me";const myAuthUid=()=>{try{const r=S.riderAuth&&S.riderAuth.session;return String((r&&(r.uid||(r.user&&r.user.uid)))||"");}catch(e){return "";}};const myName=()=>(S.profile&&S.profile.name)||"\ub77c\uc774\ub354";const isSignedIn=()=>{try{return!!(ctx.isSignedIn&&ctx.isSignedIn());}catch(e){return false;}};let _badgeEvalTimer=null;const persist=()=>{try{E.equipped=E.equipped&&typeof E.equipped==="object"?E.equipped:{...DEFAULT_EQUIPPED};const fq=E.equipped.figurine||"fig_01_m_pulse_white";E.fig_equipped=fq;const set=new Set(["fig_01_m_pulse_white"]);Object.keys(E.inventory||{}).forEach((id)=>{if(ECON_ITEM_MAP[id]&&ECON_ITEM_MAP[id].type==="figurine")set.add(id);});Object.keys(E.inventory||{}).forEach((id)=>{if(ECON_ITEM_MAP[id]&&ECON_ITEM_MAP[id].type==="figurine"&&ECON_ITEM_MAP[id].default)set.add(id);});E.fig_owned=Array.from(set);}catch(e){}save(econLS(),E);try{if(!_badgeEvalTimer){_badgeEvalTimer=setTimeout(()=>{_badgeEvalTimer=null;try{evaluateBadges();}catch(e){}},40);}}catch(e){}};const sfxTick=()=>{try{ctx.sfx&&ctx.sfx("tick");}catch(e){}};const say=(msg,type)=>{try{(ctx.toast||toast)(msg,type||"");}catch(e){}};function pushLedger(currency,delta,kind,memo){E.ledger.unshift({at:Date.now(),currency,delta,kind,memo:String(memo||"")});E.ledger=E.ledger.slice(0,60);}const pulseRpmAward=(amount,reason)=>{try{if(ctx.onRpmAward&&amount>0)ctx.onRpmAward(Math.round(Number(amount)||0),String(reason||""));}catch(e){}};function localProgressCounts(){const attendance=E.attendance.days.length;const reviews=(()=>{try{return Number(ctx.getReviewCount?ctx.getReviewCount():0)||0;}catch(e){return 0;}})();const safekm=Math.floor(Number(E.progress.safekm)||0);return{attendance,reviews,safekm};} 
function totalDeliveriesNow(){try{const fromCtx=ctx.getTotalDeliveries?Number(ctx.getTotalDeliveries()):NaN;const local=Math.max(0,Math.floor(Number(E.deliveriesTotal)||0));if(Number.isFinite(fromCtx)&&fromCtx>=0)return Math.max(local,Math.floor(fromCtx));}catch(e){}return Math.max(0,Math.floor(Number(E.deliveriesTotal)||0));}
function serverCountNow(field){try{const v=E.server&&E.server[field];return(typeof v==="number"&&isFinite(v)&&v>=0)?Math.floor(v):null;}catch(e){return null;}}
function timeHistCountsNow(){const local=Array.isArray(E.timeHist)?E.timeHist:[];let ledger=null;try{if(ctx.getTimeHist)ledger=ctx.getTimeHist();}catch(e){ledger=null;}const byHour=new Array(24).fill(0);for(let h=0;h<24;h++){const a=Math.max(0,Math.floor(Number(local[h])||0));const b=Array.isArray(ledger)?Math.max(0,Math.floor(Number(ledger[h])||0)):0;byHour[h]=Math.max(a,b);}if(E.server&&Array.isArray(E.server.timeHist)){for(let h=0;h<24;h++)byHour[h]=Math.max(byHour[h],Math.max(0,Math.floor(Number(E.server.timeHist[h])||0)));}return byHour;}
function timeBucketCountsNow(){const arr=timeHistCountsNow();const counts=new Array(ECON_TIME_BUCKETS.length).fill(0);for(let h=0;h<24;h++){const n=Math.max(0,Number(arr[h])||0);if(!n)continue;counts[timeBucketIndex(h)]+=n;}return counts;}
function weekendCountNow(){const dates=Math.max(0,Object.keys(E.weekendDates||{}).length);const local=Math.max(Math.max(0,Math.floor(Number(E.weekendCount)||0)),dates);const sv=serverCountNow("weekendCount");return sv==null?local:Math.max(local,sv);}
function alldayDaysNow(){let fromCtx=0;try{if(ctx.getAlldayDays)fromCtx=Math.max(0,Math.floor(Number(ctx.getAlldayDays())||0));}catch(e){}const dates=Math.max(0,Object.keys(E.alldayDates||{}).length);const local=Math.max(Math.max(0,Math.floor(Number(E.alldayDays)||0)),dates,fromCtx);const sv=serverCountNow("alldayDays");return sv==null?local:Math.max(local,sv);}
function communityCountNow(){const local=Math.max(0,Math.floor(Number(E.communityCount)||0));const sv=serverCountNow("communityCount");const own=sv==null?local:Math.max(local,sv);return own+reviewsCountNow();}
function badgeRaw(kind){const k=String(kind||"");if(k==="deliveries")return totalDeliveriesNow();if(k.startsWith("time")){const i=Math.max(0,Math.min(ECON_TIME_BUCKETS.length-1,Number(k.slice(4))||0));return timeBucketCountsNow()[i]||0;}if(k==="weekend")return weekendCountNow();if(k==="allday")return alldayDaysNow();if(k==="streak")return streakDaysNow();if(k==="safekm")return safeKmNow();if(k==="community")return communityCountNow();return 0;}
function badgeProgress(){const claimed=E.badgeClaimed&&typeof E.badgeClaimed==="object"?E.badgeClaimed:{};return ECON_BADGES.map((def)=>{const raw=Math.max(0,Number(badgeRaw(def.kind))||0);const progress=Math.min(def.need,raw);return{...def,raw,progress,pct:Math.min(100,Math.round((progress/Math.max(1,def.need))*100)),unlocked:raw>=def.need,claimed:!!claimed[def.code]};});}
function creditBadgeLocal(b){const amt=Math.max(0,Math.min(100000,Math.round(Number(b.rpm)||0)));if(!E.badgeClaimed||typeof E.badgeClaimed!=="object")E.badgeClaimed={};E.badgeClaimed[b.code]=Date.now();if(amt>0){E.rpm=Math.max(0,Math.floor(Number(E.rpm)||0))+amt;E.badgeRpmLocal=Math.max(0,Math.floor(Number(E.badgeRpmLocal)||0))+amt;pushLedger("RPM",amt,"badge",`배지 달성 — ${b.name}`);try{pulseRpmAward(amt,`배지 달성 — ${b.name}`);}catch(e){}}}
async function claimBadgeFromServer(b){try{const r=await ctx.apiAuthed("/econ/badge-claim",{method:"POST",body:{code:b.code}});if(!E.badgeClaimed||typeof E.badgeClaimed!=="object")E.badgeClaimed={};E.badgeClaimed[b.code]=Date.now();try{if(E.badgeDeniedAt&&E.badgeDeniedAt[b.code])delete E.badgeDeniedAt[b.code];}catch(e0){}try{delete E.badgePending[b.code];}catch(e){}if(r&&r.state)applyServerState(r.state);if(r&&r.claimed){try{pulseRpmAward(Number(b.rpm)||0,`배지 달성 — ${b.name}`);}catch(e){}try{say(`배지 달성! ${b.name} · +${fmtInt(b.rpm)} RPM`,"ok");}catch(e){}}persist();try{ctx.onChange&&ctx.onChange();}catch(e){}}catch(e){try{delete E.badgePending[b.code];}catch(_e){} const _be=String((e&&e.code)||"");const _bs=+(e&&e.status)||0;if(_be==="not_earned"||_bs===403||_be==="http_403"||_be==="forbidden"){try{E.badgePending=E.badgePending||{};delete E.badgePending[b.code];E.badgeDeniedAt=E.badgeDeniedAt||{};E.badgeDeniedAt[b.code]=Date.now();}catch(_e2){}persist();try{ctx.onChange&&ctx.onChange();}catch(_e3){}try{say("배지 달성 조건 확인 후 지급됩니다","ok");}catch(_e4){}return;}creditBadgeLocal(b);persist();try{ctx.onChange&&ctx.onChange();}catch(_e){}try{say(`배지 달성! ${b.name} · +${fmtInt(b.rpm)} RPM`,"ok");}catch(_e){}}}
function evaluateBadges(notify=true){try{const list=badgeProgress();const newly=[];if(!E.badgePending||typeof E.badgePending!=="object")E.badgePending={};const nowT=Date.now();for(const k of Object.keys(E.badgePending)){if(nowT-(+E.badgePending[k]||0)>30000)delete E.badgePending[k];}
  const _denied=E.badgeDeniedAt&&typeof E.badgeDeniedAt==="object"?E.badgeDeniedAt:{};for(const b of list){if(!b.unlocked||b.claimed||E.badgePending[b.code])continue;if(isSignedIn()){const _da=+_denied[b.code]||0;if(_da&&nowT-_da<600000)continue;E.badgePending[b.code]=nowT;newly.push(b);claimBadgeFromServer(b);continue;}creditBadgeLocal(b);newly.push(b);}
  if(newly.length){persist();try{ctx.onChange&&ctx.onChange();}catch(e){}if(notify&&!isSignedIn()){try{const n=newly[0];say(`배지 달성! ${n.name} · +${fmtInt(n.rpm)} RPM${newly.length>1?` 외 ${newly.length-1}개`:""}`,"ok");}catch(e){}}}
  return{list,newly};}catch(e){return{list:[],newly:[]};}}function achievementsView(){if(E.server&&Array.isArray(E.server.achievements)&&E.server.achievements.length){return ECON_ACHIEVEMENTS.map((def)=>{const s=E.server.achievements.find((x)=>x.code===def.code);const progress=Math.min(def.need,Math.max(0,Number(s?s.progress:0)||0));return{code:def.code,name:def.name,kind:def.kind,need:def.need,unit:def.unit,progress,unlocked:!!(s&&s.unlocked),label:progressLabel(def,progress),serverVerified:true};});}const c=localProgressCounts();return ECON_ACHIEVEMENTS.map((def)=>{const progress=Math.min(def.need,Math.max(0,Number(c[def.kind]||0)||0));return{code:def.code,name:def.name,kind:def.kind,need:def.need,unit:def.unit,progress,unlocked:false,label:progressLabel(def,progress),serverVerified:false};});}function progressLabel(def,progress){if(def.kind==="attendance")return `출근 ${progress} / ${def.need}일`;if(def.kind==="reviews")return `영수증 후기 ${progress} / ${def.need}건`;return `무과속 ${fmtInt(progress)} / ${fmtInt(def.need)}km`;}function achByCode(code){return achievementsView().find((a)=>a.code===code)||null;}function achUnlocked(code){const a=achByCode(code);return!!(a&&a.unlocked&&a.serverVerified);}function attendanceDaysNow(){if(E.server)return Math.max(0,Number(E.server.attendanceDays)||0);return E.attendance.days.length;}function streakDaysNow(){if(E.server)return Math.max(0,Number(E.server.streakDays)||0);return streakFromDays(E.attendance.days,kstDayKey());}function reviewsCountNow(){if(E.server)return Math.max(0,Number(E.server.reviews)||0);return localProgressCounts().reviews;}function safeKmNow(){if(E.server)return Math.max(0,Number(E.server.safekm)||0);return Math.floor(Number(E.progress.safekm)||0);}function totalKmNow(){if(E.server)return Math.max(0,Math.round(Number(E.server.totalKm)||0));try{if(ctx.getTotalKm)return Math.max(0,Math.round(Number(ctx.getTotalKm())||0));}catch(e){}return Math.max(0,Math.round(Number(E.progress.totalKm)||0));}function xpNow(){const _qx=()=>{try{return Math.max(0,Math.round(Number(window.__QL110&&window.__QL110.xpTotal&&window.__QL110.xpTotal())||0));}catch(e){return 0;}};if(E.server)return Math.max(0,Number(E.server.xp)||0)+_qx();return attendanceDaysNow()*20+reviewsCountNow()*10+safeKmNow()+_qx();}function timeTitleNow(){if(E.timeTitle&&ECON_TIME_TITLES.includes(E.timeTitle))return E.timeTitle;return timeTitleFromHist(E.timeHist);}function timeCodesNow(){try{return timeUnlockedCodes(E.timeHist,{weekend:E.weekendCount||0});}catch(e){return new Set();}}function setOf(item){try{if(!item)return null;if(item.type==="set")return ECON_SET_MAP[item.id]||null;if(item.set)return ECON_SET_MAP[item.set]||null;}catch(e){}return null;}
function isSetOwned(set){try{if(!set)return false;return Object.values(set.items).every((id)=>isOwned(ECON_ITEM_MAP[id]));}catch(e){return false;}}
function isSetEquipped(set){try{if(!set)return false;const it=set.items;return E.equipped.border===it.border&&E.equipped.effect===it.effect&&E.equipped.skin===it.skin&&E.equipped.bubble===it.bubble;}catch(e){return false;}}
function setOwnedCount(set){try{return Object.values(set.items).filter((id)=>isOwned(ECON_ITEM_MAP[id])).length;}catch(e){return 0;}}
async function equipSet(setId){const set=ECON_SET_MAP[setId];if(!set)return{ok:false,code:"set_not_found",msg:"없는 세트예요"};if(!isSetOwned(set))return{ok:false,code:"not_owned",msg:"세트를 먼저 구매해 주세요"};const entries=[["border",set.items.border],["effect",set.items.effect],["skin",set.items.skin],["bubble",set.items.bubble]];for(const [slot,id] of entries){const r=await equip(slot,id);if(!r||!r.ok)return{ok:false,code:(r&&r.code)||"equip_failed",msg:(r&&r.msg)||("장착에 실패했어요 ("+slot+")")};}try{syncDualAfterEquip("set",setId);}catch(e_set){}try{syncAllEquippedSurfaces();}catch(e_sae){}return{ok:true,setId,equipped:true,slots:Object.fromEntries(entries)};}
function ownedItemIds(){const out=new Set();for(const it of ECON_ITEMS)if(it.default)out.add(it.id);const tc=timeCodesNow();tc&&tc.forEach((c)=>out.add(c));Object.keys(E.inventory||{}).forEach((id)=>{if(ECON_ITEM_MAP[id])out.add(id);});return out;}let __honorExtraCache=null,__honorExtraAt=0;function honorExtra(){const t=Date.now();if(__honorExtraCache&&t-__honorExtraAt<1500)return __honorExtraCache;try{__honorExtraCache=(ctx.getHonorData&&ctx.getHonorData())||{};}catch(e){__honorExtraCache={};}__honorExtraAt=t;return __honorExtraCache;}
function totalAllKmNow(){try{if(E.server&&Number(E.server.totalKm)>0)return Math.round(Number(E.server.totalKm)||0);}catch(e){}const ex=honorExtra();if(ex&&Number(ex.totalAllKm)>0)return Math.round(Number(ex.totalAllKm)||0);return totalKmNow();}
function v108NeedText(need,unit){const n=Math.max(0,Math.floor(Number(need)||0));if(n>=10000&&unit==="km"){const man=n/10000;return (Number.isInteger(man)?String(man):String(Math.round(man*10)/10))+"\ub9cc "+unit;}if(n>=1000&&unit==="km")return fmtInt(n)+" "+unit;return fmtInt(n)+(unit?(" "+unit):"");}
function honorValue(kind){const k=String(kind||"");if(k==="deliveries")return totalDeliveriesNow();if(k==="attendance")return attendanceDaysNow();if(k==="safekm")return safeKmNow();if(k==="totalKm")return totalKmNow();if(k==="totalAllKm")return totalAllKmNow();if(k==="reviews")return reviewsCountNow();if(k==="streak")return streakDaysNow();if(k==="weekend")return Math.max(0,Math.floor(Number(E.weekendCount)||0));if(/^time[0-6]$/.test(k)){const c=timeBucketCountsNow();return Math.max(0,Math.floor(Number(c[+k.slice(4)])||0));}const ex=honorExtra();return Math.max(0,Math.floor(Number(ex&&ex[k])||0));}
function honorProgress(item){try{if(!item||!item.honor)return null;const h=item.honor;const cur=Math.max(0,Math.floor(Number(honorValue(h.kind))||0));const need=Math.max(1,Math.floor(Number(h.need)||1));const shown=Math.min(need,cur);const unit=h.unit||"건";return{cur:shown,progress:shown,raw:cur,need,unit,label:h.label||"업적 달성",needText:v108NeedText(need,unit),pct:Math.min(100,Math.round(shown/need*100)),unlocked:cur>=need};}catch(e){return null;}}
function isOwned(item){if(!item)return false;if(item.default)return true;if(item.timeTitle)return timeCodesNow().has(item.id);if(item.honor){const hp=honorProgress(item);return!!(hp&&hp.unlocked);}if(item.ach&&!achUnlocked(item.ach))return false;return!!E.inventory[item.id];}function itemLocked(item){if(!item)return false;if(item.timeTitle)return !timeCodesNow().has(item.id);if(item.honor){const hp=honorProgress(item);return!(hp&&hp.unlocked);}return!!(item.ach&&!achUnlocked(item.ach));}function isEquipped(item){return!!(item&&E.equipped[item.type]===item.id);}function equippedItem(slot){return ECON_ITEM_MAP[E.equipped[slot]]||null;}function equippedSummary(){const b=equippedItem("border"),bb=equippedItem("bubble"),t=equippedItem("title"),sk=equippedItem("skin"),bg=equippedItem("badge");return{border:b?b.name:"\ud074\ub798\uc2dd \ube14\ub799",borderId:b?b.id:"bd_classic",bubble:bb?bb.name:"\uc2a4\ud0e0\ub2e4\ub4dc \ub2e4\ud06c",bubbleId:bb?bb.id:"bb_standard",title:t?t.name:"\uc2e0\uc785 \ub77c\uc774\ub354",titleId:t?t.id:"tt_rookie",skin:sk?sk.name:"\ub525 \ube14\ub799",skinId:sk?sk.id:"sk_deepblack",badge:bg?bg.name:"",badgeId:bg?bg.id:"",effect:(()=>{const ef=equippedItem("effect");return ef?ef.id:"ef_none";})(),effectName:(()=>{const ef=equippedItem("effect");return ef?ef.name:"없음";})(),figurineId:normalizeFigId((E.equipped&&E.equipped.figurine)||"fig_01_m_pulse_white"),figurine:(()=>{const fg=figOf((E.equipped&&E.equipped.figurine)||"fig_01_m_pulse_white");return fg?fg.name:"";})(),bikePaintId:bikePaintIdNow(),bikePaintLabel:bikePaintLabelOf(bikePaintIdNow()),bikePaintHex:bikePaintHexOf(bikePaintIdNow())};}function syncDualAfterEquip(slot,itemId){try{if(slot==="figurine"){E.equipped.avatarMode="figurine";persist();}}catch(e_am){}try{const D=window.DualMode77;if(!D)return;if(typeof D.invalidateOwn==="function")D.invalidateOwn();if(slot==="set"){ const _set=ECON_SET_MAP[itemId]||(E.equipped&&null);const _items=(_set&&_set.items)||{};["border","effect","skin","bubble"].forEach(function(sl){if(_items[sl])try{D.equip(sl,_items[sl]);}catch(e_s){}});if(typeof D.invalidateOwn==="function")D.invalidateOwn();}else if(slot==="figurine")D.equip("figurine",itemId);else if(["title","border","badge","effect","skin","bubble"].indexOf(slot)>=0)D.equip(slot,itemId);}catch(e){}}
 
function syncAllEquippedSurfaces(){
  try{applyEquipped();}catch(e){}
  try{if(typeof window.__syncAllEquippedSurfaces==="function"){window.__syncAllEquippedSurfaces();return;}}catch(e){}
  try{if(typeof window.renderMapOverlays==="function")window.renderMapOverlays();}catch(e){}
  try{if(typeof window.renderChat==="function")window.renderChat();}catch(e){}
  try{if(typeof window.renderMapChat==="function")window.renderMapChat();}catch(e){}
  try{if(typeof window.renderRankBoard==="function")window.renderRankBoard();}catch(e){}
  try{const A=window.__rider&&window.__rider.actions;if(A&&A.renderMapOverlays)A.renderMapOverlays();if(A&&A.renderChat)A.renderChat();if(A&&A.renderRankBoard)A.renderRankBoard();}catch(e){}
  try{window.dispatchEvent(new CustomEvent("rider:equipped-changed"));}catch(e){}
} 
function fxSetOfTier(n){try{const k=Number(n);if(!(k>=1&&k<=10))return null;return ECON_SETS.find((x)=>x.fxset===k||(x.fxset===true&&Number(x.tierNumber)===k))||null;}catch(e){return null;}}
function fxSheetURLOfTier(n){const s=fxSetOfTier(n);return s?`../assets/fxsets/items/${s.id}.webp`:"";} 
function econFxTier(eq){let best=0;const ids=[eq&&eq.border,eq&&eq.effect,eq&&eq.bubble,eq&&eq.skin];for(const id of ids){const m=/^set_(\d\d)_/.exec(String(id||""));if(m){const n=parseInt(m[1],10);if(n>=1&&n<=10)best=Math.max(best,n);}}return best;}
try{window.__fxSetOfTier=fxSetOfTier;window.__fxSheetURLOfTier=fxSheetURLOfTier;}catch(e){}
function applyEquipped(){const eq=E.equipped||DEFAULT_EQUIPPED;const root=document.documentElement;if(root){try{const _fxt=econFxTier(eq);root.dataset.econFxTier=String(_fxt);root.dataset.econFxSheet=_fxt?fxSheetURLOfTier(_fxt):"";}catch(e){}root.dataset.econBorder=eq.border||"bd_classic";root.dataset.econBubble=eq.bubble||"bb_standard";root.dataset.econTitle=eq.title||"tt_rookie";root.dataset.econSkin=eq.skin||"sk_deepblack";root.dataset.econBadge=eq.badge||"";root.dataset.econEffect=eq.effect||"ef_none";let _fgSrc=eq.figurine;try{const _D=window.DualMode77;if(_D&&_D.presetOf){const _pf=_D.presetOf(_D.mode()).items||{};if(_pf.figurine)_fgSrc=_pf.figurine;}}catch(e0){}const _fgNorm=normalizeFigId(_fgSrc);root.dataset.econFigurine=_fgNorm;root.dataset.econAvatarMode=(eq.avatarMode==="modular")?"modular":"figurine";try{const _bpNow=bikePaintIdNow();root.dataset.bikePaint=_bpNow;if(_bpNow!=="bp_stock")bpEnsureFilter(_bpNow);}catch(e_bp){}}try{ctx.onEquipChange&&ctx.onEquipChange({...eq,mode:(window.DualMode77?window.DualMode77.mode():""),preset:(window.DualMode77?window.DualMode77.presetOf(window.DualMode77.mode()):null)});}catch(e){}}function applyModePreset(mode){try{const D=window.DualMode77;if(!D||typeof D.presetOf!=="function")return null;const m=(mode==="delivery"?"delivery":"casual");const p=D.presetOf(m)||{};const it=p.items||{};const d=it.deco||{};E.equipped=E.equipped&&typeof E.equipped==="object"?E.equipped:{...DEFAULT_EQUIPPED};["title","border","badge","effect","skin","bubble"].forEach((k)=>{if(typeof d[k]==="string")E.equipped[k]=d[k];});if(typeof it.figurine==="string"&&it.figurine)E.equipped.figurine=normalizeFigId(it.figurine);persist();applyEquipped();return E.equipped;}catch(e){return null;}}function applyServerState(state){if(!state||typeof state!=="object")return null;E.server={achievements:Array.isArray(state.achievements)?state.achievements.map((a)=>({code:a.code,progress:Number(a.progress)||0,unlocked:!!a.unlocked,unlockedAt:Number(a.unlockedAt)||0})):[],attendanceDays:Number(state.attendanceDays)||0,streakDays:Number(state.streakDays)||0,reviews:Number(state.reviews)||0,safekm:Number(state.safekm)||0,xp:Number(state.xp)||0,level:Number(state.level)||1,levelTitle:state.levelTitle||"",totalKm:Number(state.totalKm)||0,timeHist:Array.isArray(state.timeHist)&&state.timeHist.length===24?state.timeHist.map((n)=>Math.max(0,Math.floor(Number(n)||0))):null,weekendCount:(state.weekendCount!=null&&isFinite(Number(state.weekendCount)))?Math.max(0,Math.floor(Number(state.weekendCount))):null,alldayDays:(state.alldayDays!=null&&isFinite(Number(state.alldayDays)))?Math.max(0,Math.floor(Number(state.alldayDays))):null,communityCount:(state.communityCount!=null&&isFinite(Number(state.communityCount)))?Math.max(0,Math.floor(Number(state.communityCount))):null,syncedAt:Date.now(),};if(Array.isArray(state.ledger))E.ledger=state.ledger.slice(0,20).map((r)=>({at:Number(r.at||r.createdAt)||0,currency:r.currency==="RPM"?"RPM":"MAX",delta:Number(r.delta)||0,kind:r.kind||"",memo:r.memo||""}));const _prevRpm=E.rpm;E.max=Math.max(0,Number(state.max)||0);E.rpm=Math.max(0,Number(state.rpm)||0)+Math.max(0,Math.floor(+E.stepRpmLocal||0))+Math.max(0,Math.floor(+E.badgeRpmLocal||0));if(E.rpm>_prevRpm)pulseRpmAward(E.rpm-_prevRpm,"RPM \uc801\ub9bd");const _prevInv=E.inventory||{};E.inventory={};(Array.isArray(state.inventory)?state.inventory:[]).forEach((r)=>{if(r&&r.itemId)E.inventory[r.itemId]={source:r.source||"purchase",acquiredAt:Number(r.acquiredAt)||Date.now()};}); Object.keys(_prevInv).forEach((k)=>{if(/^mk_/.test(k)&&!E.inventory[k])E.inventory[k]=_prevInv[k];});const _prevEq=E.equipped||{};const _figLocal=(E.equipped&&E.equipped.figurine)||FIG_DEFAULT_ID;const _locTitle=(E.equipped&&E.equipped.title)||"";E.equipped={...DEFAULT_EQUIPPED,...(state.equipped||{})};["bike","box","jacket","helmet","base"].forEach((k)=>{if(typeof _prevEq[k]==="string"&&/^mk_/.test(_prevEq[k]))E.equipped[k]=_prevEq[k];});if(_prevEq.avatarMode==="modular")E.equipped.avatarMode="modular";E.equipped.bikePaint=(typeof _prevEq.bikePaint==="string"&&/^bp_/.test(_prevEq.bikePaint))?bikePaintNormId(_prevEq.bikePaint):"bp_stock";E.equipped.figurine=(E.equipped.figurine||_figLocal)?normalizeFigId(E.equipped.figurine||_figLocal):FIG_DEFAULT_ID;try{const _lt=ECON_ITEM_MAP[_locTitle];if(_lt&&_lt.honor&&isOwned(_lt))E.equipped.title=_locTitle;}catch(e){}if(typeof state.statusText==="string")E.statusText=sanitizeStatus(state.statusText);if(typeof state.timeTitle==="string"){E.timeTitle=ECON_TIME_TITLES.includes(state.timeTitle)?state.timeTitle:"";E.timeTitleLocked=!!E.timeTitle;}if(state.referral&&typeof state.referral==="object")E.referral={status:state.referral.status||"none",referrerCode:String(state.referral.referrerCode||""),rewardedAt:Number(state.referral.rewardedAt)||0};persist();try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return E.server;}async function refreshFromServer(){if(!isSignedIn())return null;try{const r=await ctx.apiAuthed("/econ/state");if(r&&r.state){applyServerState(r.state);return r.state;}}catch(e){}return null;} 
function checkinLocal(){
  const day=kstDayKey(ctx.now?ctx.now():Date.now());if(E.attendance.days.includes(day)){return{ok:true,checkedIn:false,already:true,day,streak:streakDaysNow(),attendanceDays:attendanceDaysNow(),granted:{rpm:0,max:0},server:false};}if(E.attendance.lastDay&&day<E.attendance.lastDay){return{ok:false,code:"clock_invalid",msg:"\uae30\uae30 \ub0a0\uc9dc\uac00 \uc774\uc804 \ucd9c\uc11d\uc77c\ubcf4\ub2e4 \uc55e\uc11c \uc788\uc5b4 \ucd9c\uc11d\ud560 \uc218 \uc5c6\uc5b4\uc694"};}E.attendance.days.push(day);E.attendance.days=Array.from(new Set(E.attendance.days)).sort().slice(-400);E.attendance.lastDay=day; 
  const streak=streakFromDays(E.attendance.days,day);let rpm=30,bonus=0;pushLedger("RPM",30,"attendance_rpm","\uc77c\uc77c \ucd9c\uc11d\uccb4\ud06c");if(streak>0&&streak%7===0){bonus=200;rpm+=bonus;pushLedger("RPM",200,"attendance_streak7",`\uc5f0\uc18d ${streak}\uc77c \ucd9c\uc11d \ubcf4\ub108\uc2a4`);}E.rpm+=rpm;persist();pulseRpmAward(rpm,"\ucd9c\uc11d \uccb4\ud06c");try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,checkedIn:true,already:false,day,streak,attendanceDays:E.attendance.days.length,granted:{rpm:rpm,max:0,bonusRpm:bonus,totalRpm:rpm},referralAwarded:0,server:false};}
function withTimeout(p,ms,code){return new Promise((res,rej)=>{let done=false;const t=setTimeout(()=>{if(done)return;done=true;const e=new Error("\uc694\uccad \uc2dc\uac04\uc774 \ucd08\uacfc\ub410\uc5b4\uc694");e.code=code||"timeout";rej(e);},Math.max(1000,ms||10000));Promise.resolve(p).then((v)=>{if(done)return;done=true;clearTimeout(t);res(v);},(e)=>{if(done)return;done=true;clearTimeout(t);rej(e);});});}
async function checkin(){
  const day0=kstDayKey(ctx.now?ctx.now():Date.now());
  const alreadyLocal=Array.isArray(E.attendance&&E.attendance.days)&&E.attendance.days.includes(day0);
  if(isSignedIn()&&!alreadyLocal){
    try{
       
      const r=await withTimeout(ctx.apiAuthed("/econ/attendance-claim",{method:"POST"}),10000,"timeout");
      if(r&&r.state)applyServerState(r.state);
      const g=r&&r.granted&&typeof r.granted==="object"?r.granted:{};
      const gRpm=Number(g.totalRpm!=null?g.totalRpm:((Number(g.rpm)||0)+(Number(g.bonusRpm)||0)))||0;
      return{ok:true,checkedIn:!!(r&&(r.claimed||r.checkedIn)),already:!!(r&&r.already),streak:Number(r&&r.streak)||0,granted:{rpm:gRpm,max:0,bonusRpm:Number(g.bonusRpm)||0,totalRpm:gRpm},day:(r&&r.day)||day0,server:true,cycleEndDay:(r&&r.cycleEndDay)||"",daysToCycleEnd:r&&r.daysToCycleEnd!=null?Number(r.daysToCycleEnd):null};
    }catch(e){
      const _off=("undefined"!==typeof navigator&&navigator&&navigator.onLine===false);
      const _to=(e&&e.code)==="timeout";
      if(_off){
        try{const lr=checkinLocal();if(lr&&lr.ok)lr.server=false;return lr;}catch(e2){}
      }
      return{ok:false,code:(e&&e.code)||"server_error",retry:true,msg:_to?"서버 응답이 10초 안에 오지 않아 출석 확인을 멈췄어요 — 다시 시도해 주세요":"출석 확인에 실패했어요 — 잠시 뒤 다시 시도해 주세요"};
    }
  }
  return checkinLocal();
}
async function exchangeMaxToRpm(amount,idempotencyKey){const amt=Math.floor(Number(amount));if(!Number.isFinite(amt)||amt<1)return{ok:false,code:"invalid_amount",msg:"\uad50\ud658\ud560 MAX \uc218\ub7c9\uc744 1 \uc774\uc0c1 \uc785\ub825\ud574 \uc8fc\uc138\uc694"};if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/exchange",{method:"POST",body:{from:"MAX",to:"RPM",amount:amt,idempotencyKey:idempotencyKey||uid("ex")}});if(r&&r.state)applyServerState(r.state);return{ok:true,exchanged:amt,rate:"1:1",direction:"MAX\u2192RPM",server:true};}catch(e){return{ok:false,code:(e&&e.code)||"server_error",msg:(e&&e.message)||"\uad50\ud658\uc5d0 \uc2e4\ud328\ud588\uc5b4\uc694"};}}const ik=idempotencyKey?`ex:${idempotencyKey}`:"";if(ik&&E.keys[ik])return{ok:true,exchanged:amt,rate:"1:1",direction:"MAX\u2192RPM",replayed:true,server:false};if(E.max<amt)return{ok:false,code:"insufficient_max",msg:`MAX 잔액이 부족해요 (보유 ${fmtInt(E.max)} MAX · 요청 ${fmtInt(amt)} MAX)`};E.max-=amt;E.rpm+=amt;pushLedger("MAX",-amt,"exchange_out","MAX \u2192 RPM 1:1 \uad50\ud658");pushLedger("RPM",amt,"exchange_in","MAX \u2192 RPM 1:1 \uad50\ud658");if(ik)E.keys[ik]=Date.now();persist();try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,exchanged:amt,rate:"1:1",direction:"MAX\u2192RPM",server:false};}async function exchangeRpmToMax(amount){return{ok:false,code:"reverse_exchange_forbidden",msg:"RPM \u2192 MAX \uc5ed\ubc29\ud5a5 \uad50\ud658\uc740 \ubd88\uac00\ub2a5\ud574\uc694 \u2014 MAX \u2192 RPM 1:1 \ub2e8\ubc29\ud5a5\ub9cc \uc9c0\uc6d0\ud574\uc694",amount:Number(amount)||0};}async function purchase(itemId){const item=ECON_ITEM_MAP[itemId];if(!item)return{ok:false,code:"item_not_found",msg:"\uc5c6\ub294 \uc544\uc774\ud15c\uc774\uc5d0\uc694"};try{if(window.DualMode77){const _pchk=window.DualMode77.canEquip(itemId,window.DualMode77.mode());if(!_pchk.ok)return{ok:false,code:"mode_locked",msg:_pchk.msg||"지금 모드에서 사용할 수 없는 아이템이에요"};}}catch(e){}if(item.default)return{ok:true,alreadyOwned:true,equipped:true,itemId};if(item.ach&&!achUnlocked(item.ach)){const def=ECON_ACH_MAP[item.ach];const a=achByCode(item.ach);return{ok:false,code:"achievement_locked",msg:`업적 달성 시에만 해금 — ${def ? `${def.name} (${a ? a.label : ""})` : item.ach}`};}if(item.achOnly)return{ok:false,code:"achievement_only",msg:"\uc5c5\uc801 \ubc30\uc9c0\ub294 \uc5c5\uc801 \ub2ec\uc131 \uc2dc \uc790\ub3d9 \uc9c0\uae09\ub418\uba70 \uad6c\ub9e4\u00b7\ucda9\uc804\uc73c\ub85c \uc5bb\uc744 \uc218 \uc5c6\uc5b4\uc694"};if(item.season){const _sr=seasonRemainingMs(item);if(_sr!==null&&_sr<=0)return{ok:false,code:"season_ended",msg:"\uae30\uac04 \ud55c\uc815 \uc544\uc774\ud15c\uc758 \ud310\ub9e4\uac00 \ub9c8\uac10\ub418\uc5c8\uc5b4\uc694"};}if(item.type==="set"){const _set=ECON_SET_MAP[item.id];if(_set&&isSetOwned(_set)){const er=await equipSet(item.id);return er&&er.ok?{ok:true,alreadyOwned:true,equipped:true,itemId,setId:item.id}:er;}}if(isOwned(item))return{ok:true,alreadyOwned:true,itemId};if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/purchase",{method:"POST",body:{itemId}});if(r&&r.state)applyServerState(r.state);if(r&&r.purchased){if(item.type==="set"&&ECON_PART_BUNDLES[item.id])return{ok:true,purchased:true,equipped:false,partBundle:true,itemId,price:item.price,server:true};if(item.type==="set"){const _set=ECON_SET_MAP[item.id];if(_set){const nowT=Date.now();for(const sid of Object.values(_set.items)){if(!E.inventory[sid])E.inventory[sid]={source:"purchase",acquiredAt:nowT};}persist();applyEquipped();}const er=await equipSet(item.id);return er&&er.ok?{ok:true,purchased:true,equipped:true,itemId,setId:item.id,price:item.price,server:true}:er;}await equip(item.type,itemId);return{ok:true,purchased:true,equipped:true,itemId,server:true};}return{ok:true,alreadyOwned:!!(r&&r.alreadyOwned),itemId,server:true};}catch(e){return{ok:false,code:(e&&e.code)||"server_error",msg:(e&&e.message)||"\uad6c\ub9e4\uc5d0 \uc2e4\ud328\ud588\uc5b4\uc694"};}}if(E.rpm<item.price)return{ok:false,code:"insufficient_rpm",msg:`RPM이 부족해요 (보유 ${fmtInt(E.rpm)} RPM · 필요 ${fmtInt(item.price)} RPM)`};E.rpm-=item.price;{const fromSteps=Math.min(Math.max(0,+E.stepRpmLocal||0),item.price);if(fromSteps>0)E.stepRpmLocal=Math.max(0,(+E.stepRpmLocal||0)-fromSteps);}E.inventory[itemId]={source:"purchase",acquiredAt:Date.now()};pushLedger("RPM",-item.price,"purchase",`${item.name} 구매`);if(item.type==="set"&&Array.isArray(item.setItems)){const nowT=Date.now();for(const sid of item.setItems){if(!E.inventory[sid])E.inventory[sid]={source:"purchase",acquiredAt:nowT};}const _set=ECON_SET_MAP[item.id];if(_set){E.equipped.border=_set.items.border;E.equipped.effect=_set.items.effect;E.equipped.skin=_set.items.skin;E.equipped.bubble=_set.items.bubble;}}else{E.equipped[item.type]=itemId;}persist();try{syncDualAfterEquip(item.type,itemId);}catch(e){}try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,purchased:true,equipped:!ECON_PART_BUNDLES[item.id],partBundle:!!ECON_PART_BUNDLES[item.id],itemId,price:item.price,server:false};}async function equip(slot,itemId){const _dm=(typeof window.DualMode77!=="undefined")?window.DualMode77:null;if(_dm&&itemId){const _chk=_dm.canEquip(itemId,_dm.mode());if(!_chk.ok)return{ok:false,code:"mode_locked",msg:_chk.msg||"지금 모드에서 장착할 수 없는 아이템이에요"};}if(!SLOT_TYPE[slot])return{ok:false,code:"invalid_slot",msg:"\uc7a5\ucc29 \uce78\uc774 \uc62c\ubc14\ub974\uc9c0 \uc54a\uc544\uc694"};if(slot==="badge"&&!itemId){if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/equip",{method:"POST",body:{slot,itemId:""}});if(r&&r.state)applyServerState(r.state);try{syncDualAfterEquip("badge","");syncAllEquippedSurfaces();}catch(e2){}return{ok:true,slot,itemId:"",server:true};}catch(e){return{ok:false,code:(e&&e.code)||"server_error",msg:(e&&e.message)||"\uc7a5\ucc29 \ud574\uc81c\uc5d0 \uc2e4\ud328\ud588\uc5b4\uc694"};}}E.equipped.badge="";persist();try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,slot,itemId:"",server:false};}const item=ECON_ITEM_MAP[itemId];if(!item)return{ok:false,code:"item_not_found",msg:"\uc5c6\ub294 \uc544\uc774\ud15c\uc774\uc5d0\uc694"};if(item.type!==slot)return{ok:false,code:"invalid_slot",msg:"\uc774 \uc544\uc774\ud15c\uc740 \ud574\ub2f9 \uce78\uc5d0 \uc7a5\ucc29\ud560 \uc218 \uc5c6\uc5b4\uc694"};if(item.honor||item.timeTitle){if(item.honor){const hp=honorProgress(item);if(!hp||!hp.unlocked)return{ok:false,code:"achievement_locked",msg:`업적 달성 시 해금되는 칭호예요 — ${item.honor.label}`};}else if(!timeCodesNow().has(item.id)){return{ok:false,code:"achievement_locked",msg:"시간대 조건을 채우면 자동 해금되는 칭호예요 — 아직 조건을 채우지 않았어요"};}E.equipped[slot]=itemId;persist();try{syncDualAfterEquip(slot,itemId);}catch(e0){}try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,slot,itemId,server:false};}if(item.ach&&!achUnlocked(item.ach))return{ok:false,code:"achievement_locked",msg:"\uc5c5\uc801 \ub2ec\uc131 \uc2dc\uc5d0\ub9cc \ud574\uae08\ub418\ub294 \uc544\uc774\ud15c\uc774\uc5d0\uc694 \u2014 \uba3c\uc800 \uc5c5\uc801\uc744 \ub2ec\uc131\ud574 \uc8fc\uc138\uc694"};if(!isOwned(item))return{ok:false,code:"not_owned",msg:"\ubcf4\uc720\ud558\uc9c0 \uc54a\uc740 \uc544\uc774\ud15c\uc740 \uc7a5\ucc29\ud560 \uc218 \uc5c6\uc5b4\uc694"};if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/equip",{method:"POST",body:{slot,itemId}});if(r&&r.state)applyServerState(r.state);try{syncDualAfterEquip(slot,(E.equipped&&E.equipped[slot])||itemId);syncAllEquippedSurfaces();}catch(e2){}return{ok:true,slot,itemId,server:true};}catch(e){return{ok:false,code:(e&&e.code)||"server_error",msg:(e&&e.message)||"\uc7a5\ucc29\uc5d0 \uc2e4\ud328\ud588\uc5b4\uc694"};}}E.equipped[slot]=itemId;persist();try{syncDualAfterEquip(slot,itemId);}catch(e){}try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,slot,itemId,server:false};}async function setStatusText(text){const clean=sanitizeStatus(text);if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/profile",{method:"PATCH",body:{statusText:clean}});if(r&&r.state)applyServerState(r.state);return{ok:true,statusText:clean,server:true};}catch(e){return{ok:false,code:(e&&e.code)||"server_error",msg:(e&&e.message)||"\uc0c1\ud0dc \uc800\uc7a5\uc5d0 \uc2e4\ud328\ud588\uc5b4\uc694"};}}E.statusText=clean;persist();try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,statusText:clean,server:false};}async function setTimeTitle(title){const t=ECON_TIME_TITLES.includes(title)?title:"";E.timeTitle=t;E.timeTitleLocked=!!t;if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/profile",{method:"PATCH",body:{timeTitle:t}});if(r&&r.state)applyServerState(r.state);}catch(e){}}persist();return{ok:true,timeTitle:t};}function recordDriveHour(hour,opts){const O=opts&&typeof opts==="object"?opts:{};const now=Number.isFinite(+O.at)?+O.at:(ctx.now?ctx.now():Date.now());let h=Number(hour);if(!Number.isFinite(h)&&Number.isFinite(+O.at)){h=new Date(+O.at+9*3600*1000).getUTCHours();}h=((Math.floor(Number(h)||0)%24)+24)%24;const day=String(O.date||kstDayKey(now));const key=String(O.eventKey||"").trim().slice(0,140);if(key){E.timeHistSeen=E.timeHistSeen&&typeof E.timeHistSeen==="object"?E.timeHistSeen:{};if(E.timeHistSeen[key]){const auto0=timeTitleFromHist(E.timeHist);if(!E.timeTitleLocked)E.timeTitle=auto0;return auto0;}}E.timeHistDay=E.timeHistDay&&typeof E.timeHistDay==="object"?E.timeHistDay:{};if((Math.max(0,Math.floor(Number(E.timeHistDay[day])||0)))>=200){const auto1=timeTitleFromHist(E.timeHist);if(!E.timeTitleLocked)E.timeTitle=auto1;return auto1;}if(key){E.timeHistSeen[key]=now;const ks=Object.keys(E.timeHistSeen);if(ks.length>1200){ks.sort((a,b)=>(+E.timeHistSeen[a]||0)-(+E.timeHistSeen[b]||0));for(let i=0;i<ks.length-800;i+=1)delete E.timeHistSeen[ks[i]];}}E.timeHistDay[day]=(Math.max(0,Math.floor(Number(E.timeHistDay[day])||0))+1);const dk=Object.keys(E.timeHistDay).sort();if(dk.length>60)for(let i=0;i<dk.length-60;i+=1)delete E.timeHistDay[dk[i]];E.timeHist=Array.isArray(E.timeHist)&&E.timeHist.length===24?E.timeHist:new Array(24).fill(0);E.timeHist[h]=Math.max(0,Number(E.timeHist[h])||0)+1;const auto=timeTitleFromHist(E.timeHist);if(!E.timeTitleLocked)E.timeTitle=auto;persist();return auto;}async function recordSafeKm(km){const addKm=Math.max(0,Math.min(100,Math.round(Number(km)||0)));if(!addKm)return{ok:true,added:0};if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/progress",{method:"POST",body:{code:"safekm",delta:addKm}});if(r&&r.state)applyServerState(r.state);return{ok:true,added:addKm,server:true};}catch(e){return{ok:false,code:(e&&e.code)||"server_error"};}}const today=kstDayKey(ctx.now?ctx.now():Date.now());if(E.progress.day!==today){E.progress.day=today;E.progress.dayValue=0;}const room=Math.max(0,300-(Number(E.progress.dayValue)||0));const add=Math.min(addKm,room);if(add<=0)return{ok:true,added:0,capped:true};const before=Math.floor((Number(E.progress.safekm)||0)/10);E.progress.safekm=(Number(E.progress.safekm)||0)+add;E.progress.dayValue=(Number(E.progress.dayValue)||0)+add;const after=Math.floor(E.progress.safekm/10);if(after>before){const reward=(after-before)*10;E.max+=reward;pushLedger("MAX",reward,"safe_km","\ubb34\uacfc\uc18d \uc8fc\ud589 10km\ub2f9 +10 MAX");}persist();try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,added:add,safekm:E.progress.safekm,server:false};}

async function recordTotalKm(km){const addKm=Math.max(0,Math.min(100,Math.round(Number(km)||0)));if(!addKm)return{ok:true,added:0,rpmAwarded:0};const _perKm=Math.max(1,Number(ECON_REWARDS.totalKmPerKm)||2);const _cap=Math.max(0,Number(ECON_REWARDS.totalKmDailyCap)||150);if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/progress",{method:"POST",body:{code:"total_km",delta:addKm}});if(r&&r.state)applyServerState(r.state);const _aw=(r&&r.awarded&&Number(r.awarded.rpm))||0;const _ak=(r&&r.awarded&&Number(r.awarded.km))||0;if(_aw>0){try{say(`주행 ${fmtInt(_ak||addKm)}km · +${fmtInt(_aw)} RPM`,"ok");}catch(e){}}return{ok:true,added:_ak||addKm,rpmAwarded:_aw,totalKm:(r&&r.state&&Number(r.state.totalKm))||0,server:true};}catch(e){try{say("주행 기록을 서버에 못 보냈어요 — 연결되면 다시 적립돼요","");}catch(_e){}return{ok:false,code:(e&&e.code)||"server_error",rpmAwarded:0};}}const today=kstDayKey(ctx.now?ctx.now():Date.now());if(E.progress.tday!==today){E.progress.tday=today;E.progress.tdayValue=0;}const before=Number(E.progress.tdayValue)||0;const room=Math.max(0,_cap-before);const add=Math.min(addKm,room);let rpmAwarded=0;if(add>0){const after=before+add;E.progress.totalKm=(Number(E.progress.totalKm)||0)+add;E.progress.tdayValue=after;rpmAwarded=add*_perKm;E.rpm=Math.max(0,Math.floor(Number(E.rpm)||0))+rpmAwarded;pushLedger("RPM",rpmAwarded,"total_km",`주행 ${add}km · 1km당 +${_perKm} RPM (기기 저장)`);try{pulseRpmAward(rpmAwarded,`주행 1km당 +${_perKm} RPM`);}catch(e){}try{if(Math.floor(after/10)>Math.floor(before/10))say(`주행 ${fmtInt(after)}km · 오늘 +${fmtInt(after*_perKm)} RPM (기기 저장 · 로그인하면 서버에 적립돼요)`,"ok");}catch(e){}}else{try{if(before>=_cap)say(`오늘 주행 적립 한도(${fmtInt(_cap)}km)를 다 채웠어요`,"");}catch(e){}}persist();try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,added:add,rpmAwarded,totalKm:E.progress.totalKm||0,capped:add<addKm,server:false,guest:true};}
function referralNow(){return E.referral&&E.referral.status?E.referral:{status:"none",referrerCode:"",rewardedAt:0};}async function applyReferral(codeRaw){const code=String(codeRaw||"").replace(/[^A-Za-z0-9_-]/g,"").slice(0,80);if(!code)return{ok:false,code:"invalid_code",msg:"\ucd94\ucc9c\uc778 \ucf54\ub4dc\ub97c \uc785\ub825\ud574 \uc8fc\uc138\uc694."};if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/referral",{method:"POST",body:{code}});if(r&&r.state)applyServerState(r.state);return{ok:true,referral:(r&&r.referral)||referralNow(),rewardRpm:ECON_REWARDS.referralRpm,server:true};}catch(e){const c=(e&&e.code)||"server_error";const msg=c==="self_referral"?"\ub0b4 \ucd94\ucc9c\uc778 \ucf54\ub4dc\ub294 \ub0b4\uac00 \ub4f1\ub85d\ud560 \uc218 \uc5c6\uc5b4\uc694":c==="already_referred"?"\uc774\ubbf8 \uce5c\uad6c \ucd08\ub300\ub97c \ub4f1\ub85d\ud588\uc5b4\uc694 (1\uc778 1\ud68c)":c==="referrer_not_found"?"\ucd94\ucc9c\uc778\uc744 \ucc3e\uc744 \uc218 \uc5c6\uc5b4\uc694 \u2014 \ucf54\ub4dc\ub97c \ud655\uc778\ud574 \uc8fc\uc138\uc694":(e&&e.message)||"\ucd08\ub300 \ucf54\ub4dc\ub97c \ub4f1\ub85d\ud558\uc9c0 \ubabb\ud588\uc5b4\uc694";return{ok:false,code:c,msg,server:true};}}if(code===myId())return{ok:false,code:"self_referral",msg:"\ub0b4 \ucd94\ucc9c\uc778 \ucf54\ub4dc\ub294 \ub0b4\uac00 \ub4f1\ub85d\ud560 \uc218 \uc5c6\uc5b4\uc694"};if(referralNow().status!=="none")return{ok:false,code:"already_referred",msg:"\uc774\ubbf8 \uce5c\uad6c \ucd08\ub300\ub97c \ub4f1\ub85d\ud588\uc5b4\uc694 (1\uc778 1\ud68c)"};E.referral={status:"pending",referrerCode:code,rewardedAt:0};persist();try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,referral:{...E.referral},rewardRpm:ECON_REWARDS.referralRpm,server:false};}function completeReferralLocal(){if(isSignedIn())return 0;const r=referralNow();if(r.status!=="pending")return 0;r.status="rewarded";r.rewardedAt=Date.now();E.rpm+=ECON_REWARDS.referralRpm;pushLedger("RPM",ECON_REWARDS.referralRpm,"referral_bonus","\uce5c\uad6c \ucd08\ub300 \ubcf4\uc0c1 (\ud53c\ucd94\ucc9c\uc778 \u00b7 \uccab \ud65c\ub3d9 \uc644\ub8cc)");persist();pulseRpmAward(ECON_REWARDS.referralRpm,"\uce5c\uad6c \ucd08\ub300 \ubcf4\uc0c1");return ECON_REWARDS.referralRpm;} 
async function shiftEnd(completedCount){const count=Math.max(0,Math.floor(Number(completedCount)||0));if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/shift-end",{method:"POST",body:{completedCount:count,day:fortuneDay()}});if(r&&r.state)applyServerState(r.state);return{ok:true,server:true,count,referral:(r&&r.referral)||{completed:false,awarded:0},shiftEnded:!!(r&&r.shiftEnded)};}catch(e){if(e&&(e.code==="NETWORK"||e.code==="TIMEOUT")&&window.MXMNet&&typeof window.MXMNet.queueSettlement==="function"){try{window.MXMNet.queueSettlement({completedCount:count,day:fortuneDay()});}catch(e2){}}return{ok:false,queued:!!(e&&(e.code==="NETWORK"||e.code==="TIMEOUT")),code:(e&&e.code)||"server_error",count};}}let awarded=0;if(count>=1)awarded=completeReferralLocal();try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,server:false,count,referral:{completed:awarded>0,awarded},shiftEnded:true};}function awardMax(amount,reason,refId){if(isSignedIn())return 0;const amt=Math.round(Number(amount)||0);if(amt<=0)return 0;const key=refId?`max:${refId}`:"";if(key&&E.keys[key])return 0;E.max+=amt;if(key)E.keys[key]=Date.now();pushLedger("MAX",amt,"award",reason||"\ud604\uc7a5 \ud65c\ub3d9");persist();try{ctx.onChange&&ctx.onChange();}catch(e){}return amt;}/* v4.3.123 (Worker v1.0.34): 퀘스트 보드 RPM 로그인 실지급 — POST /api/econ/quest-claim
 *  · 퀘스트 보드(quest_loop_v43110) awardRpm(amt, reason, "ql110:<day>:<questId>", {mult}) 로그인 분기 전용
 *  · 서버 권위: 금액(ECON_QUEST_REWARDS 표 × mult) · 일일 250 RPM 상한 · 멱등키는 서버가 결정 · 통화 RPM 고정
 *  · 중복 방지: 같은 (day, questId) 진행 중 요청은 1개로 합침(_questInflight) · 성공 확인된 키는 E.questClaimed 에 기억
 *  · 오류 안전: 400/401/403/404/409/422/429/5xx/네트워크 모두 throw 없이 {ok:false, code, status, retryable} 로 정규화 */
const ECON_QUEST_CLAIM_IDS=["daily:q_safe10","daily:q_cam5","daily:q_pin1","allclear","chosen:c_nospeed10","chosen:c_cam5","chosen:c_nightwx30","chosen:c_fuel1","combo_ms:3","combo_ms:5","combo_ms:10","combo_ms:30"];
const ECON_QUEST_CLAIM_MULTS=[1,1.2,1.5,2];
const ECON_QUEST_CLAIM_RE=/^ql110:(\d{4}-\d{2}-\d{2}):(.+)$/;
const _questInflight=Object.create(null);
function questClaimDay(){try{if(typeof ctx.bizDayKey==="function"){const b=String(ctx.bizDayKey()||"");if(/^\d{4}-\d{2}-\d{2}$/.test(b))return b;}}catch(e){}const ms=ctx.now?ctx.now():Date.now();const d=new Date(ms-6*3600*1000+9*3600*1000);return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`;}
function questClaimedMap(){if(!E.questClaimed||typeof E.questClaimed!=="object"||Array.isArray(E.questClaimed))E.questClaimed={};return E.questClaimed;}
function pruneQuestClaimed(){try{const m=questClaimedMap();const ks=Object.keys(m);if(ks.length>120){const today=questClaimDay();const keep={};ks.forEach((k)=>{if(String(k).slice(0,10)===today)keep[k]=m[k];});E.questClaimed=keep;}}catch(e){}}
function questClaim(questId,dayArg,mult){
  const qid=String(questId||"").trim();
  if(!isSignedIn())return Promise.resolve({ok:false,claimed:false,rpm:0,code:"not_signed_in",retryable:false,questId:qid});
  if(ECON_QUEST_CLAIM_IDS.indexOf(qid)<0)return Promise.resolve({ok:false,claimed:false,rpm:0,code:"quest_not_found",retryable:false,questId:qid});
  let m=1;
  if(!/^combo_ms:/.test(qid)){const mm=Number(mult);m=ECON_QUEST_CLAIM_MULTS.indexOf(mm)>=0?mm:1;}
  const today=questClaimDay();
  const day=String(dayArg||today).slice(0,10);
  if(day!==today)return Promise.resolve({ok:false,claimed:false,rpm:0,code:"day_mismatch",status:400,retryable:false,day,serverDay:today,questId:qid,mult:m});
  const dk=`${day}|${qid}`;
  const done=questClaimedMap();
  if(done[dk])return Promise.resolve({ok:true,claimed:false,already:true,rpm:0,skipped:true,day,questId:qid,mult:m,dailyUsed:null,retryable:false});
  if(_questInflight[dk])return _questInflight[dk];
  const p=(async()=>{
    try{
      const r=await ctx.apiAuthed("/econ/quest-claim",{method:"POST",body:{questId:qid,day,mult:m}});
      if(r&&r.state)applyServerState(r.state);
      const out={ok:true,claimed:!!(r&&r.claimed),already:!!(r&&r.already),capped:!!(r&&r.capped),partial:!!(r&&r.partial),rpm:Math.max(0,Math.round(Number(r&&r.rpm)||0)),requested:Math.max(0,Math.round(Number(r&&r.requested)||0)),mult:m,day,questId:qid,dailyCap:Math.max(0,Number(r&&r.dailyCap)||250),dailyUsed:Math.max(0,Math.round(Number(r&&r.dailyUsed)||0)),remaining:Math.max(0,Math.round(Number(r&&r.remaining)||0)),retryable:false};
      if(out.claimed||out.already){done[dk]=Date.now();pruneQuestClaimed();persist();}
      return out;
    }catch(e){
      const status=Number(e&&e.status)||0;
      const code=String((e&&e.code)||"")||(status?`http_${status}`:"network");
      const d=(e&&e.data&&typeof e.data==="object")?e.data:null;
      const out={ok:false,claimed:false,rpm:0,code,status,day,questId:qid,mult:m,msg:String((e&&e.message)||"").slice(0,140),retryable:false};
      if(d){if(d.retryAfterSec)out.retryAfterSec=Math.max(1,Number(d.retryAfterSec)||1);if(d.progress!=null)out.progress=Number(d.progress)||0;if(d.need!=null)out.need=Number(d.need)||0;if(d.serverDay)out.serverDay=String(d.serverDay);}
      if(status===0||status>=500)out.retryable=true;
      else if(status===429||code==="rate_limited")out.retryable=true;
      else if(code==="not_earned")out.retryable=true; /* 서버 safekm 기록이 늦게 따라올 수 있어 같은 날 안에서 재시도 */
      return out;
    }finally{delete _questInflight[dk];}
  })();
  _questInflight[dk]=p;
  return p;
}
function awardRpm(amount,reason,refId,opts){
  const amt=Math.round(Number(amount)||0);
  if(amt<=0)return 0;
  if(isSignedIn()){
    const mm=typeof refId==="string"?ECON_QUEST_CLAIM_RE.exec(refId):null;
    if(!mm)return 0; /* 다른 로그인 보상(ref)은 기존과 동일하게 0 — 이 훅은 퀘스트 보드 전용 */
    const qid=mm[2];
    if(ECON_QUEST_CLAIM_IDS.indexOf(qid)<0)return 0;
    const today=questClaimDay();
    if(mm[1]!==today)return Promise.resolve({ok:false,claimed:false,rpm:0,code:"day_mismatch",status:400,retryable:false,day:mm[1],serverDay:today,questId:qid});
    const mult=opts&&Number(opts.mult)>0?Number(opts.mult):1;
    return questClaim(qid,today,mult);
  }
  const key=refId?`rpm:${refId}`:"";
  if(key&&E.keys[key])return 0;
  E.rpm+=amt;
  if(key)E.keys[key]=Date.now();
  pushLedger("RPM",amt,"award",reason||"커뮤니티 활동");
  persist();
  pulseRpmAward(amt,reason);
  try{ctx.onChange&&ctx.onChange();}catch(e){}
  return amt;
}function buyAndEquip(itemId){return purchase(itemId);}function shopItems(){return ECON_ITEMS.map((it)=>{const owned=isOwned(it),locked=itemLocked(it),equipped=isEquipped(it);const ach=it.ach?achByCode(it.ach):(it.honor?honorProgress(it):null);const set=setOf(it);if(it.type==="set"&&set)return{...it,owned:isSetOwned(set),equipped:isSetEquipped(set),locked:false,achInfo:null,set,ownedCount:setOwnedCount(set)};return{...it,owned,locked,equipped,achInfo:ach,set};});}function shopRarityRank(r){const k=ECON_RARITY_ORDER.indexOf(r);return k<0?0:k;}
 
const SHOP_SORTS=[{key:"tier_asc",label:"등급 낮은 순 ↑"},{key:"rarity_desc",label:"희귀도 높은 순 ↓"},{key:"rarity_asc",label:"희귀도 낮은 순 ↑"},{key:"price_desc",label:"가격 높은 순 ↓"},{key:"price_asc",label:"가격 낮은 순 ↑"},{key:"set_first",label:"세트 우선"},{key:"name",label:"이름순"}];
let shopSort="tier_asc";let figSort="rarity_desc";let sortMenu=null;
 
const FS_SORTS=[{key:"default",label:"기본"},{key:"price_asc",label:"가격 낮은순"},{key:"price_desc",label:"가격 높은순"},{key:"tier",label:"등급순"},{key:"owned",label:"보유만"}];
let fsSort="default";
function fsSortCmp(a,b){const pa=+a.price||0,pb=+b.price||0;const ra=FIG_RARITY_ORDER.indexOf(tierKeyOf(a&&a.rarity)),rb=FIG_RARITY_ORDER.indexOf(tierKeyOf(b&&b.rarity));const ncmp=String(a.name||"").localeCompare(String(b.name||""),"ko");if(fsSort==="price_asc")return (pa-pb)||(ra-rb)||ncmp;if(fsSort==="price_desc")return (pb-pa)||(rb-ra)||ncmp;if(fsSort==="tier")return (rb-ra)||(pb-pa)||ncmp;return fsTierCmp(a,b);}
function fsApplySort(list){let out=list.slice();if(fsSort==="owned")out=out.filter((it)=>fsOwned(it));out.sort(fsSortCmp);return out;}
function fsSortChipsHTML(){return `<div class="fs-sorts" id="fs-sorts" role="tablist" aria-label="정렬">${FS_SORTS.map((o)=>`<button class="fs-sort${fsSort===o.key?" on":""}" type="button" role="tab" aria-selected="${fsSort===o.key}" data-fs-sort="${o.key}">${esc(o.label)}</button>`).join("")}</div>`;}
function shopSortLabelOf(scope){const key=scope==="fig"?figSort:shopSort;const o=SHOP_SORTS.find((x)=>x.key===key);return o?o.label:SHOP_SORTS[0].label;}
function shopSortBarHTML(scope){const open=sortMenu===scope;const key=scope==="fig"?figSort:shopSort;const akey=scope==="fig"?"data-fig-sort":"data-shop-sort";return `<div class="shop-sortrow" data-sort-scope="${scope}"><div class="shop-sortdd"><button class="shop-sortbtn" type="button" data-shop-sort-toggle="${scope}" aria-haspopup="listbox" aria-expanded="${open?"true":"false"}" aria-label="정렬 기준 — ${esc(shopSortLabelOf(scope))}">정렬 <b>${esc(shopSortLabelOf(scope))}</b><i class="ssb-caret" aria-hidden="true">▾</i></button><div class="shop-sortmenu${open?"":" hidden"}" role="listbox" aria-label="${scope==="fig"?"맥시미샵":"효과·꾸미기"} 정렬 기준">${SHOP_SORTS.map((o)=>`<button class="shop-sortopt${key===o.key?" on":""}" type="button" role="option" aria-selected="${key===o.key}" ${akey}="${o.key}">${esc(o.label)}</button>`).join("")}</div></div></div>`;}
function figRarityRank(r){const k=FIG_RARITY_ORDER.indexOf(tierKeyOf(r));return k<0?0:k;}
function shopSortCmp(sort){return (a,b)=>{const nr=String(a.name||"").localeCompare(String(b.name||""),"ko");const fr=(o)=>FIG_RARITY_ORDER.indexOf(tierKeyOf(o&&o.rarity));switch(sort){case "tier_asc":return fr(a)-fr(b)||(+a.price||0)-(+b.price||0)||nr;case "tier_desc":return fr(b)-fr(a)||(+b.price||0)-(+a.price||0)||nr;case "rarity_asc":return shopRarityRank(a.rarity)-shopRarityRank(b.rarity)||(+a.price||0)-(+b.price||0)||nr;case "price_desc":return (+b.price||0)-(+a.price||0)||shopRarityRank(b.rarity)-shopRarityRank(a.rarity)||nr;case "price_asc":return (+a.price||0)-(+b.price||0)||shopRarityRank(a.rarity)-shopRarityRank(b.rarity)||nr;case "name":return nr;case "set_first":return (a.type==="set"?0:1)-(b.type==="set"?0:1)||shopRarityRank(b.rarity)-shopRarityRank(a.rarity)||(+b.price||0)-(+a.price||0)||nr;default:return shopRarityRank(b.rarity)-shopRarityRank(a.rarity)||(+b.price||0)-(+a.price||0)||nr;}};}
function figSortCmp(sort){return (a,b)=>{const na=String(a.num||"").localeCompare(String(b.num||""));const nr=String(a.name||"").localeCompare(String(b.name||""),"ko");switch(sort){case "rarity_asc":return figRarityRank(a.rarity)-figRarityRank(b.rarity)||(+a.price||0)-(+b.price||0)||na;case "price_desc":return (+b.price||0)-(+a.price||0)||figRarityRank(b.rarity)-figRarityRank(a.rarity)||na;case "price_asc":return (+a.price||0)-(+b.price||0)||figRarityRank(a.rarity)-figRarityRank(b.rarity)||na;case "name":return nr;case "set_first":return (figEquippedId()===a.id?0:1)-(figEquippedId()===b.id?0:1)||(isOwned(a)?0:1)-(isOwned(b)?0:1)||figRarityRank(b.rarity)-figRarityRank(a.rarity)||na;case "rarity_desc":return figRarityRank(b.rarity)-figRarityRank(a.rarity)||(+b.price||0)-(+a.price||0)||na;default:return figRarityRank(b.rarity)-figRarityRank(a.rarity)||na;}};}
function isShopBuyableTitle(it){return !!(it&&it.type==="title"&&!it.achOnly&&!it.default&&!it.grantOnly&&!it.timeTitle&&!it.honor&&(+it.price>0));}
function isShopHonorTitle(it){return !!(it&&it.type==="title"&&(it.honor||it.achOnly||it.timeTitle||it.grantOnly)&&!it.default);}
function saleShopItems(){return shopItems().filter((it)=>it.id!=="ef_none"&&it.type!=="figurine"&&((it.type==="set"&&!!ECON_SET_MAP[it.id])||sdIsThemePart(it)||it.part==="fx"||isShopBuyableTitle(it)));}
function filteredShopItems(){if(shopView==="owned"){let list=shopItems().filter((it)=>it.id!=="ef_none"&&it.type!=="figurine"&&it.type!=="part"&&!/^mk_/.test(it.id)&&(it.owned||it.equipped||it.default));if(shopType==="set")list=list.filter((it)=>setLineupView==="part"?sdIsThemePart(it):(it.type==="set"&&!!ECON_SET_MAP[it.id]));else if(shopType==="title")list=list.filter((it)=>it.type==="title");else if(shopType==="fx")list=list.filter((it)=>it.part==="fx");else list=list.filter((it)=>!(it.fxset&&it.type!=="set")&&!(it.type==="set"&&!it.fxset&&!isShopBuyableTitle(it))&&!sdIsThemePart(it));if(shopRarity!=="all")list=list.filter((it)=>it.rarity===shopRarity);const c0=shopSortCmp(shopSort);list.sort((a,b)=>(b.equipped?1:0)-(a.equipped?1:0)||(b.owned?1:0)-(a.owned?1:0)||c0(a,b));try{if(window.DualMode77)list=window.DualMode77.filterItems(list,window.DualMode77.mode());}catch(e){}return list;}let list=saleShopItems().filter((it)=>it.type!=="part");if(shopType==="title"){list=saleShopItems().filter((it)=>it.type==="title").concat(shopItems().filter((it)=>isShopHonorTitle(it)));}else if(shopType==="set"){list=list.filter((it)=>setLineupView==="part"?sdIsThemePart(it):(it.type==="set"&&!!ECON_SET_MAP[it.id]));}else if(shopType==="fx"){list=list.filter((it)=>it.part==="fx");}else{list=list.filter((it)=>!(it.type==="set"&&!!ECON_SET_MAP[it.id])&&!sdIsThemePart(it));}if(shopRarity!=="all")list=list.filter((it)=>it.rarity===shopRarity);list.sort(shopSortCmp(shopSort));try{if(window.DualMode77)list=window.DualMode77.filterItems(list,window.DualMode77.mode());}catch(e){}return list;}

function previewHTML(it){const rar=ECON_RARITY[it.rarity]||ECON_RARITY.common;if(it.type==="border")return `<span class="es-ring bd-${esc(it.id)}"><i></i></span>`;if(it.type==="bubble")return `<span class="es-bubble bb-${esc(it.id)}">오늘도 안전운전</span>`;if(it.type==="title")return `<span class="es-titlechip tt-${esc(it.id)}">${esc(it.name)}</span>`;if(it.type==="skin")return `<span class="es-skin sk-${esc(it.id)}"></span>`;if(it.part==="fx")return `<span class="es-gfprev" data-gf-prev="${esc(it.id)}"><i class="es-gf-sky"></i><span class="gfx gf-${esc(it.fxColor)} gf-lv${esc(String(it.fxLvl))}" aria-hidden="true">${groundFxLayersHTML()}</span><em class="es-gf-tag">${esc((FX_GROUND_LEVELS.find((L)=>L.lvl===it.fxLvl)||{}).label||"바닥 불꽃")}</em></span>`;if(it.type==="effect")return `<span class="es-effectprev nke-${esc(it.id)}">${esc(it.name==="없음"?"라이더 닉네임":it.name)}</span>`;if(it.type==="utility"){if(it.id==="ut_alert_siren"||it.id==="ut_alert_bell")return `<button class="es-preview-btn" type="button" data-es-preview="${esc(it.id)}" aria-label="${esc(it.name)} 알림음 미리듣기">▶ 미리듣기</button>`;if(it.id==="ut_summary_gold"||it.id==="ut_summary_graphite"){const _g=it.id==="ut_summary_gold";return `<span class="es-cardprev ${_g?"gold":"graphite"}" role="img" aria-label="월간 요약 카드 ${_g?"골드":"그래파이트"} 테마 미리보기"><i class="ecp-dot"></i><b>12월 요약</b><em>48건 · 215,400원</em><i class="ecp-bar"><u></u></i></span>`;}return `<span class="es-utilprev">${esc(it.name)}</span>`;}return `<span class="es-badgeprev bdg-${esc(it.id)}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5 7 21l5-2.4L17 21l-1.5-7.5"/></svg></span>`;} 
function shopLockInfo(it){try{if(!it)return{short:"잠김",full:"아직 해금되지 않았어요"};if(it.timeTitle){const b=ECON_TIME_BUCKETS.find((x)=>x.code===it.id);if(b){const th=String(b.to%24);return{short:`${b.from}~${th}시 운행 시 해금`,full:`${b.from}~${th}시 시간대에 운행 3회 이상 · 비중 25%↑이면 자동 해금돼요`};}if(it.id==="tt_weekend_warrior")return{short:"주말 운행 5회 시 해금",full:"주말에 5회 이상 운행하면 자동 해금돼요"};if(it.id==="tt_allday_iron")return{short:"4대 시간대 운행 시 해금",full:"새벽·점심·골든·심야 시간대를 모두 채워 10회 이상 운행하면 자동 해금돼요"};return{short:"시간대 조건 달성 시 해금",full:"운행 시간대 조건을 채우면 자동 해금돼요"};}if(it.honor){const lb=String(it.honor.label||"공로 조건");const hp=honorProgress(it);return{short:`${lb} 달성 시 해금`,full:`${lb} 달성 시 해금돼요${hp?` (현재 ${fmtInt(hp.raw)}/${fmtInt(hp.need)}${it.honor.unit||""})`:""}`};}if(it.ach&&ECON_ACH_MAP[it.ach]){const d=ECON_ACH_MAP[it.ach];const a=achByCode(it.ach);return{short:`${d.name} 달성 시 해금`,full:`${d.name} 달성 시 해금돼요${a?` (현재 ${fmtInt(a.progress)}/${fmtInt(a.need)}${d.unit||""})`:""}`};}}catch(e){}return{short:"달성 조건 충족 시 해금",full:"달성 조건을 채우면 자동 해금돼요"};}
function shopCardHTML(it){if(it.type==="set")return setCardHTML(it);const rar=ECON_RARITY[it.rarity]||ECON_RARITY.common;const ach=it.achInfo;let btn="",btnKind="equip",disabled=false,label="";if(it.locked){btnKind="locked";disabled=false;label=shopLockInfo(it).short;}else if(it.achOnly){btnKind=it.owned?"equip":"achonly";disabled=!it.owned;label=it.owned?(it.equipped?"\uc7a5\ucc29\ub428":"\uc7a5\ucc29"):(it.honor?"업적 달성 시 해금":(it.timeTitle?"\uc2dc\uac04\ub300 \ubd84\uc11d \uc790\ub3d9 \ud574\uae08":(it.grantOnly?"\ud55c\uc815\ud310 \uc9c0\uae09":"\uc5c5\uc801 \ub2ec\uc131 \uc2dc \uc9c0\uae09")));}else if(it.equipped){btnKind="equipped";disabled=true;label="\uc7a5\ucc29\ub428";}else if(it.owned){btnKind="equip";label="\uc7a5\ucc29";}else if(it.default){btnKind="equip";label="\uc7a5\ucc29";}else{btnKind="buy";label=`구매 · 장착 (${fmtInt(it.price)} RPM)`;}const progPct=ach?Math.round((ach.progress/ach.need)*100):0;return `<div class="es-card ${rar.cls}${it.owned ? " owned" : ""}${it.equipped ? " equipped" : ""}${it.locked ? " locked" : ""}" data-es-item="${esc(it.id)}" data-es-type="${esc(it.type)}"${it.part==="fx"?' data-es-fx="1"':""} data-es-rarity="${esc(it.rarity)}" data-es-demo="${esc(it.id)}" data-tier="${esc(tierKeyOf(it.rarity))}">
      <div class="es-prev">${previewHTML(it)}</div>
      <div class="es-name">${esc(it.name)}</div>
      <div class="es-meta"><span class="es-rar" data-tier="${esc(tierKeyOf(it.rarity))}">${esc(rar.label)}</span>${(()=>{try{const ms=seasonRemainingMs(it);if(it.season&&ms!=null)return ms>0?`<span class="es-chip-season">${esc(it.season.label)} <b class="es-cd">${Math.max(0,Math.ceil(ms/86400000))}일 남음</b></span>`:`<span class="es-chip-season">마감</span>`;}catch(e){}return"";})()}<span class="es-price">${it.achOnly ? (it.timeTitle ? "시간대 자동 해금" : it.grantOnly ? "한정판 지급" : "업적 전용") : it.price ? `${fmtInt(it.price)} RPM` : "기본 무료"}</span></div>
      
      ${it.honor&&it.achInfo?`<div class="es-honor" data-honor-pct="${it.achInfo.pct}"><div class="es-honor-lbl"><span>${esc(it.honor.label)}</span><b>${fmtInt(it.achInfo.progress)} / ${esc(it.achInfo.needText||(fmtInt(it.achInfo.need)+" "+(it.honor.unit||"건")))}${it.achInfo.unlocked?" · 달성":""}</b></div><div class="es-honor-bar"><i style="width:${it.achInfo.pct}%"></i></div></div>`:""}
      <button class="es-btn" type="button" data-es-action="${btnKind}" data-es-item="${esc(it.id)}" ${disabled ? "disabled" : ""}>${esc(label)}</button>
    </div>`;}function demoLookFor(itemId){const it=ECON_ITEM_MAP[itemId]||null;const eq={...E.equipped};if(it){if(it.type==="set"){const set=ECON_SET_MAP[it.id];if(set){eq.border=set.items.border;eq.effect=set.items.effect;eq.skin=set.items.skin;eq.bubble=set.items.bubble;}}else if(it.type==="border"||it.type==="effect"||it.type==="skin"||it.type==="bubble"||it.type==="title"){eq[it.type]=it.id;}}return eq;}
function setCardHTML(it){
  const rar=ECON_RARITY[it.rarity]||ECON_RARITY.common;const set=it.set||ECON_SET_MAP[it.id];if(!set)return "";
  const owned=!!it.owned,equipped=!!it.equipped;const kind=equipped?"equipped":owned?"equip":"buy";
  const label=equipped?"4곳 적용 중":owned?"1탭 풀세트 장착":`구매 · ${fmtInt(it.price)} RPM`;
  const off=(it.origPrice&&it.origPrice>it.price)?Math.round((1-it.price/it.origPrice)*100):0;
  const sheet=(it.fxset&&set.sheet)?set.sheet:"";
  const where=["지도","채팅","프로필","랭킹"];
  return `<div class="es-card es-setcard es-aaa fx-pkg ${rar.cls}${it.fxset?" fx-setcard":""}${owned?" owned":""}${equipped?" equipped":""}" data-es-item="${esc(it.id)}" data-es-type="set" data-es-rarity="${esc(it.rarity)}" data-es-demo="${esc(it.id)}" data-fx-set="${esc(set.id)}" data-tier="${esc(tierKeyOf(it.rarity))}">
  ${sheet?`<div class="es-prev es-setprev fx-prev"><img class="fx-sheetimg" src="${esc(sheet)}" alt="${esc(it.name)} 4곳 적용 미리보기" width="512" height="384" loading="lazy" decoding="async" draggable="false"></div>`:`<div class="es-prev es-setprev"><span class="ld-swring bd-${esc(set.items.border)}"></span><span class="ld-swnick nke-${esc(set.items.effect)}">${esc(myName())}</span><span class="ld-swbubble bb-${esc(set.items.bubble)}">말풍선</span><span class="ld-swskin sk-${esc(set.items.skin)}"></span></div>`}
  <div class="fx-where" aria-label="적용 위치 — 지도·채팅·프로필·랭킹">${where.map((w)=>`<span class="fx-w-chip on">${w}</span>`).join("")}<span class="fx-demo-hint">탭 → 적용 데모</span></div>
  <div class="es-name">${esc(it.name)}</div>
  <div class="es-meta"><span class="es-rar" data-tier="${esc(tierKeyOf(it.rarity))}">${esc(rar.label)}</span><span class="es-price">${fmtInt(it.price)} RPM</span>${off>0?`<span class="es-off">-${off}%</span>`:""}</div>
  <div class="fx-parts" aria-label="세트 구성 4종 — 프레임 · 말풍선 · 지도 핀 · 네임카드">${SD_ROLE_ORDER.map((sl)=>{const mi=ECON_ITEM_MAP[set.items[sl]];return mi?`<span><i>${esc((SD_ROLE_META[sl]||{}).label||sl)}</i> ${fmtInt(mi.price)}</span>`:"";}).join("")}</div>
  <button class="es-btn" type="button" data-es-action="${kind}" data-es-item="${esc(it.id)}" ${equipped?"disabled":""}>${esc(label)}</button>
 </div>`;
}


let setLineupView="set";
const SD_ROLE_ORDER=["border","bubble","effect","skin"];
const SD_ROLE_META={
  border:{label:"프레임",short:"프",where:"프로필·랭킹 테두리 · 지도 핀 링"},
  bubble:{label:"말풍선",short:"말",where:"채팅방 말풍선"},
  effect:{label:"지도 핀",short:"핀",where:"지도 위 내 핀 · 마커"},
  skin:{label:"네임카드",short:"네",where:"프로필 카드 · 랭킹 네임카드"}
};
function sdSetOfItem(it){try{if(!it)return null;if(it.type==="set")return ECON_SET_MAP[it.id]||(it.set&&typeof it.set==="object"?it.set:null)||null;if(it.set){if(typeof it.set==="object")return it.set;return ECON_SET_MAP[it.set]||null;}}catch(e){}return null;}
function sdIsThemeSet(it){return !!(it&&it.type==="set"&&sdSetOfItem(it));}
function sdIsThemePart(it){return !!(it&&it.type!=="set"&&it.type!=="title"&&SD_ROLE_META[it.type]&&sdSetOfItem(it));}
function sdIsFxSet(set){return !!(set&&set.fxset);}
function sdPartAsset(setId,type){return `assets/fxsets/parts/${setId}_${type}.webp`;}
function sdPartPreviewHTML(itemId,w,extraCls){
  const it=ECON_ITEM_MAP[itemId];if(!it)return "";
  const set=sdSetOfItem(it);const role=SD_ROLE_META[it.type];
  if(set&&sdIsFxSet(set)&&role){
    const ar={border:1.02,bubble:1.24,effect:0.75,skin:2.15}[it.type]||1;
    return `<span class="sd-partimg${extraCls?" "+extraCls:""}" style="width:${w}px;aspect-ratio:${ar}"><img src="${esc(sdPartAsset(set.id,it.type))}" alt="" loading="lazy" decoding="async" draggable="false"></span>`;
  }
  if(it.type==="border")return `<span class="ld-swring bd-${esc(it.id)}${extraCls?" "+extraCls:""}" style="width:${w}px;height:${w}px"></span>`;
  if(it.type==="bubble")return `<span class="ld-bubble bb-${esc(it.id)}${extraCls?" "+extraCls:""}" style="font-size:${Math.max(8,Math.round(w*0.26))}px;padding:2px 5px">말풍선</span>`;
  if(it.type==="effect")return `<span class="nke-${esc(it.id)}${extraCls?" "+extraCls:""}" style="font-size:${Math.max(10,Math.round(w*0.34))}px;font-weight:900">Aa</span>`;
  if(it.type==="skin")return `<span class="ld-swskin sk-${esc(it.id)}${extraCls?" "+extraCls:""}" style="width:${w}px;height:${Math.round(w*0.6)}px"></span>`;
  return `<span class="${extraCls||""}" style="font-weight:900">${esc((role&&role.short)||"?")}</span>`;
}
function fsEquipEntryHTML(){
  const eq=E.equipped||{};
  const ids=["border","bubble","effect","skin"].map((k)=>eq[k]).filter(Boolean);
  const minis=ids.map((id)=>{const it=ECON_ITEM_MAP[id];if(!it)return "";const role=SD_ROLE_META[it.type];if(!role)return "";
    const set=sdSetOfItem(it);
    if(set&&sdIsFxSet(set)){
      return `<span class="fse-mini fse-mini-img" title="${esc(role.label)} · ${esc(it.name)}"><img src="${esc(sdPartAsset(set.id,it.type))}" alt="" loading="lazy" decoding="async" draggable="false"></span>`;
    }
    return `<span class="fse-mini fse-mini-txt" data-role="${esc(it.type)}" title="${esc(role.label)} · ${esc(it.name)}">${esc(role.short)}</span>`;
  }).join("");
  const nm=equippedSummary();
  return `<button class="fs-equip-entry" type="button" data-fs-equip-entry aria-label="내 맥시미 장착창 열기 — 현재 착용 ${esc(nm.border)} · ${esc(nm.effectName||"이펙트 없음")} · ${esc(nm.bubble)} · ${esc(nm.skin)}">
    <span class="fse-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.4-2.9 7.7-7 9-4.1-1.3-7-4.6-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg></span>
    <span class="fse-txt"><small>내 맥시미 · 부위별 장착 · 프로필 &amp; 공개방</small><b>내 맥시미 장착창 열기</b></span>
    <span class="fse-minis" aria-hidden="true">${minis||'<span class="fse-mini fse-mini-txt">장</span>'}</span>
  </button>`;
}
function sdGroupByTier(items){const g={};items.forEach((it)=>{const set=sdSetOfItem(it);const tk=tierKeyOf((set&&set.tier)||it.rarity||"common");(g[tk]=g[tk]||[]).push(it);});return g;}
function sdTierLevel(tk){const i=ECON_TIER_ORDER.indexOf(tk);return i>=0?i+1:1;}
function sdPartCardHTML(it){
  const rar=ECON_RARITY[it.rarity]||ECON_RARITY.common;const role=SD_ROLE_META[it.type]||{label:it.type,short:"?"};
  const owned=!!it.owned,equipped=!!it.equipped;
  const kind=equipped?"equipped":owned?"equip":"buy";
  const label=equipped?"장착됨":owned?"1탭 장착":`구매 · ${fmtInt(it.price)} RPM`;
  const prev=sdPartPreviewHTML(it.id,it.type==="skin"?82:50,"sd-prevpart");
  return `<div class="es-card es-partcard es-aaa ${rar.cls}${owned?" owned":""}${equipped?" equipped":""}" data-es-item="${esc(it.id)}" data-es-type="${esc(it.type)}" data-es-rarity="${esc(it.rarity)}" data-es-demo="${esc(it.id)}" data-set-demo="${esc(it.id)}" data-tier="${esc(tierKeyOf(it.rarity))}">
    <div class="es-prev es-partprev"><span class="sd-rolepill">${esc(role.label)}</span>${prev}</div>
    <div class="es-name">${esc(it.name)}</div>
    <div class="es-meta"><span class="es-rar" data-tier="${esc(tierKeyOf(it.rarity))}">${esc(rar.label)}</span><span class="es-price">${fmtInt(it.price)} RPM</span></div>
    <button class="es-btn" type="button" data-es-action="${kind}" data-es-item="${esc(it.id)}" ${equipped?"disabled":""}>${esc(label)}</button>
  </div>`;
}
function sdLineupSectionsHTML(items,kind){
  if(!items.length)return "";
  const groups=sdGroupByTier(items);
  const order=ECON_TIER_ORDER.slice();
  Object.keys(groups).forEach((k)=>{if(order.indexOf(k)<0)order.push(k);});
  let out="";
  for(const tk of order){
    const arr=groups[tk];if(!arr||!arr.length)continue;
    const th=ECON_TIER_THEME[tk]||ECON_TIER_THEME.common;const lv=ECON_TIER_ORDER.indexOf(tk)+1;
    const ordered=arr.slice();if(kind==="part"){ordered.sort((a,b)=>{const sa=sdSetOfItem(a),sb=sdSetOfItem(b);const fa=(sa&&sdIsFxSet(sa))?0:1,fb=(sb&&sdIsFxSet(sb))?0:1;if(fa!==fb)return fa-fb;const na=(sa&&sa.tierNumber)||99,nb=(sb&&sb.tierNumber)||99;if(na!==nb)return na-nb;const ida=sa?sa.id:"",idb=sb?sb.id:"";if(ida!==idb)return ida<idb?-1:1;return SD_ROLE_ORDER.indexOf(a.type)-SD_ROLE_ORDER.indexOf(b.type);});}else{ordered.sort((a,b)=>{const sa=sdSetOfItem(a),sb=sdSetOfItem(b);const fa=(sa&&sdIsFxSet(sa))?0:1,fb=(sb&&sdIsFxSet(sb))?0:1;if(fa!==fb)return fa-fb;return (+a.price||0)-(+b.price||0)||String(a.name||"").localeCompare(String(b.name||""),"ko");});}const inner=kind==="part"?ordered.map(sdPartCardHTML).join(""):ordered.map(setCardHTML).join("");
    out+=`<section class="sl-sec" data-sl-tier="${esc(tk)}" data-sl-lv="${lv}">
      <header class="sl-sec-head" style="--tc:${th.color||"#9AA3AF"}"><span class="sl-lv">LV.${lv}</span><b class="sl-tier">${esc(th.label||tk)}</b><small>${arr.length}종</small><i class="sl-line" aria-hidden="true"></i></header>
      <div class="es-grid es-grid-aaa${kind==="set"?" fs-pkg-grid":" fs-part-grid"}">${inner}</div>
    </section>`;
  }
  return out;
}
function sdMocksHTML(set,focusType){
  const nm=myName();const ini=initialOf(nm);const items=set.items||{};
  const fx=sdIsFxSet(set);
  const a=(type)=>sdPartAsset(set.id,type);
  if(fx){
    return `
      <section class="sd-mock${focusType==="effect"?" sd-on":""}" data-sd-mock="map">
        <div class="sd-loc"><span>적용 위치</span><b>지도 위 내 핀 · 마커</b><em>지도 핀 · 네임카드</em></div>
        <div class="sd-stagebox sd-map">
          <span class="sd-map-grid" aria-hidden="true"></span>
          <div class="sd-map-pinwrap">
            <span class="sd-map-nc"><img src="${esc(a("skin"))}" alt="" loading="lazy" decoding="async"><b>${esc(nm)}</b></span>
            <span class="sd-map-pinbox"><img class="sd-map-pin" src="${esc(a("effect"))}" alt="지도 핀 미리보기" loading="lazy" decoding="async"><i>${esc(ini)}</i></span>
            <span class="sd-map-speed">18 km/h</span>
          </div>
          <span class="sd-map-here">내 위치 · 지도</span>
        </div>
      </section>
      <section class="sd-mock${focusType==="bubble"?" sd-on":""}" data-sd-mock="chat">
        <div class="sd-loc"><span>적용 위치</span><b>채팅방 말풍선 · 별명</b><em>채팅 말풍선</em></div>
        <div class="sd-stagebox sd-chat">
          <div class="sd-chat-row">
            <span class="sd-chat-av"><img src="${esc(a("border"))}" alt=""><i>${esc(ini)}</i></span>
            <div class="sd-chat-col">
              <span class="sd-chat-name">${esc(nm)}</span>
              <span class="sd-bubble"><img src="${esc(a("bubble"))}" alt="채팅 말풍선 미리보기" loading="lazy" decoding="async"><em>오늘도 안전운전!</em></span>
            </div>
          </div>
        </div>
      </section>
      <section class="sd-mock${focusType==="border"||focusType==="skin"?" sd-on":""}" data-sd-mock="profile">
        <div class="sd-loc"><span>적용 위치</span><b>프로필 카드 · 프레임 · 네임카드</b><em>프로필 테두리 · 배경 스킨</em></div>
        <div class="sd-stagebox sd-profile">
          <div class="sd-profile-card">
            <div class="sd-profile-top">
              <span class="sd-profile-av"><img src="${esc(a("border"))}" alt="프레임 미리보기"><i>${esc(ini)}</i></span>
              <div class="sd-profile-who"><b>${esc(nm)}</b><small>신입 라이더 · LV.12</small></div>
            </div>
            <span class="sd-namecard"><img src="${esc(a("skin"))}" alt="네임카드 미리보기" loading="lazy" decoding="async"><b>${esc(nm)}</b><small>TODAY 0 · TOTAL 0</small></span>
          </div>
        </div>
      </section>
      <section class="sd-mock${focusType==="skin"||focusType==="border"?" sd-on":""}" data-sd-mock="rank">
        <div class="sd-loc"><span>적용 위치</span><b>랭킹 순위 행</b><em>프레임 · 네임카드</em></div>
        <div class="sd-stagebox sd-rankbox">
          <div class="sd-rank">
            <img class="sd-rank-bg" src="${esc(a("skin"))}" alt="" loading="lazy" decoding="async">
            <span class="sd-rank-no">1</span>
            <span class="sd-rank-av"><img src="${esc(a("border"))}" alt=""><i>${esc(ini)}</i></span>
            <b class="sd-rank-nick">${esc(nm)}</b>
            <span class="sd-rank-reg">송파구</span><em class="sd-rank-cnt">42건</em>
          </div>
        </div>
      </section>`;
  }
  const bd=items.border,bb=items.bubble,ef=items.effect,sk=items.skin;
  return `
    <section class="sd-mock${focusType==="effect"?" sd-on":""}" data-sd-mock="map">
      <div class="sd-loc"><span>적용 위치</span><b>지도 위 내 핀 · 마커</b><em>지도 핀 · 네임카드</em></div>
      <div class="sd-stagebox sd-map">
        <span class="sd-map-grid" aria-hidden="true"></span>
        <div class="sd-map-pinwrap">
          <span class="ld-home sk-${esc(sk)} sd-map-nc sd-map-nc-css"><b class="nke-${esc(ef)}">${esc(nm)}</b></span>
          <span class="sd-map-pinbox sd-map-pin-css bd-${esc(bd)}"><i>${esc(ini)}</i></span>
          <span class="sd-map-speed">18 km/h</span>
        </div>
        <span class="sd-map-here">내 위치 · 지도</span>
      </div>
    </section>
    <section class="sd-mock${focusType==="bubble"?" sd-on":""}" data-sd-mock="chat">
      <div class="sd-loc"><span>적용 위치</span><b>채팅방 말풍선 · 별명</b><em>채팅 말풍선</em></div>
      <div class="sd-stagebox sd-chat">
        <div class="sd-chat-row">
          <span class="sd-chat-av ld-swring bd-${esc(bd)}"><i>${esc(ini)}</i></span>
          <div class="sd-chat-col">
            <span class="sd-chat-name nke-${esc(ef)}">${esc(nm)}</span>
            <span class="ld-bubble bb-${esc(bb)}">오늘도 안전운전!</span>
          </div>
        </div>
      </div>
    </section>
    <section class="sd-mock${focusType==="border"||focusType==="skin"?" sd-on":""}" data-sd-mock="profile">
      <div class="sd-loc"><span>적용 위치</span><b>프로필 카드 · 프레임 · 네임카드</b><em>프로필 테두리 · 배경 스킨</em></div>
      <div class="sd-stagebox sd-profile">
        <div class="ld-home sd-profile-card sk-${esc(sk)}">
          <div class="sd-profile-top">
            <span class="sd-profile-av ld-swring bd-${esc(bd)}"><i>${esc(ini)}</i></span>
            <div class="sd-profile-who"><b class="nke-${esc(ef)}">${esc(nm)}</b><small>신입 라이더 · LV.12</small></div>
          </div>
          <span class="ld-swskin sk-${esc(sk)} sd-namecard sd-namecard-css"><b class="nke-${esc(ef)}">${esc(nm)}</b><small>TODAY 0 · TOTAL 0</small></span>
        </div>
      </div>
    </section>
    <section class="sd-mock${focusType==="skin"||focusType==="border"?" sd-on":""}" data-sd-mock="rank">
      <div class="sd-loc"><span>적용 위치</span><b>랭킹 순위 행</b><em>프레임 · 네임카드</em></div>
      <div class="sd-stagebox sd-rankbox">
        <div class="ld-home sk-${esc(sk)} sd-rank sd-rank-css">
          <span class="sd-rank-no">1</span>
          <span class="sd-rank-av ld-swring bd-${esc(bd)}"><i>${esc(ini)}</i></span>
          <b class="sd-rank-nick nke-${esc(ef)}">${esc(nm)}</b>
          <span class="sd-rank-reg">송파구</span><em class="sd-rank-cnt">42건</em>
        </div>
      </div>
    </section>`;
}
function openSetDemo(itemId){
  const it=ECON_ITEM_MAP[itemId];if(!it)return null;
  const set=sdSetOfItem(it);if(!set)return openItemDetail(itemId);
  const focusPart=it.type==="set"?"":it.type;
  const targetIt=focusPart?it:null;
  const setItem=ECON_ITEM_MAP[set.id]||it;
  const rar=ECON_RARITY[setItem.rarity]||ECON_RARITY.common;
  const tk=tierKeyOf(setItem.rarity||set.tier||"common");const th=tierThemeOf(tk);const lv=sdTierLevel(tk);
  const ownedAll=isSetOwned(set);const equippedAll=isSetEquipped(set);
  const items=set.items||{};
  const off=(setItem.origPrice&&setItem.origPrice>setItem.price)?Math.round((1-setItem.price/setItem.origPrice)*100):0;
  const partsHTML=SD_ROLE_ORDER.map((sl)=>{
    const mid=items[sl];const mi=ECON_ITEM_MAP[mid];if(!mi)return "";
    const o=isOwned(mi),eq=isEquipped(mi);
    const kind=eq?"equipped":o?"equip":"buy";
    const lbl=eq?"장착됨":o?"장착":`구매 · ${fmtInt(mi.price)}`;
    return `<div class="sd-partrow${focusPart===sl?" on":""}" data-sd-part="${sl}" data-sd-item="${esc(mi.id)}">
      <span class="sd-partico">${sdPartPreviewHTML(mid,24)}</span>
      <span class="sd-parttxt"><small>${esc((SD_ROLE_META[sl]||{}).label||sl)}</small><b>${esc(mi.name)}</b></span>
      <span class="sd-partprice">${fmtInt(mi.price)} RPM</span>
      <button class="sd-partbtn${kind==="buy"?" primary":""}" type="button" data-sd-act="${kind}" data-sd-item="${esc(mi.id)}" ${eq?"disabled":""}>${esc(lbl)}</button>
    </div>`;
  }).join("");
  const setBtnKind=equippedAll?"equipped":ownedAll?"equip":"buy";
  const setBtnLbl=equippedAll?"이미 4곳에 적용 중":ownedAll?"세트 전체 1탭 장착":`세트 전체 구매 · 즉시 4곳 장착 (${fmtInt(setItem.price)} RPM)`;
  const targetKind=targetIt?(isEquipped(targetIt)?"equipped":isOwned(targetIt)?"equip":"buy"):setBtnKind;
  const targetRole=targetIt?(SD_ROLE_META[targetIt.type]||{label:targetIt.type}).label:"";
  const targetLbl=targetIt?(targetKind==="equipped"?`이 ${targetRole} 장착됨`:targetKind==="equip"?`이 ${targetRole}만 1탭 장착`:`이 ${targetRole}만 구매 · ${fmtInt(targetIt.price)} RPM`):setBtnLbl;
  const title=focusPart?targetIt.name:set.name;
  const subTxt=`${set.tag||(sdIsFxSet(set)?"10단계 FX 세트":"테마 세트")} · LV.${lv} ${th.label||tk} · 프레임·말풍선·지도 핀·네임카드 4곳 적용`;
  const body=`<div class="sd-wrap" data-sd-root="${esc(itemId)}" data-sd-set="${esc(set.id)}" data-sd-focus="${esc(focusPart||"")}" style="--tc:${th.color||"#F5B82E"}">
    <header class="sd-head">
      <button class="sd-close" type="button" data-sd-close aria-label="데모 팝업 닫기">✕</button>
      <div class="sd-headtop"><span class="sd-tier" style="background:${th.color||"#9AA3AF"}">LV.${lv} · ${esc(th.label||tk)}</span><span class="sd-rar">${esc(rar.label)}</span>${sdIsFxSet(set)?'<span class="sd-fxtag">FX 세트</span>':""}</div>
      <b class="sd-name">${esc(title)}</b>
      <small class="sd-sub">${esc(subTxt)}</small>
    </header>
    <div class="sd-scroll">
      ${sdMocksHTML(set,focusPart)}
      <section class="sd-parts">
        <div class="sd-parts-cap"><b>세트 구성 4종</b><small>단품으로도 각각 구매 가능 · 줄을 누르면 그 부위만 보기</small></div>
        ${partsHTML}
      </section>
    </div>
    <footer class="sd-foot">
      ${focusPart?`<button class="sd-cta" type="button" data-sd-act="${targetKind}" data-sd-item="${esc(targetIt.id)}" ${targetKind==="equipped"?"disabled":""}>${esc(targetLbl)}</button>
      <button class="sd-cta alt" type="button" data-sd-act="${setBtnKind}" data-sd-item="${esc(set.id)}" ${setBtnKind==="equipped"?"disabled":""}>${esc(setBtnLbl)}${off>0?` <i>-${off}%</i>`:""}</button>`
      :`<button class="sd-cta" type="button" data-sd-act="${setBtnKind}" data-sd-item="${esc(set.id)}" ${setBtnKind==="equipped"?"disabled":""}>${esc(setBtnLbl)}${off>0?` <i>-${off}%</i>`:""}</button><div class="sd-footnote">${esc(set.desc||"")}</div>`}
    </footer>
  </div>`;
  return openSheet({title:set.name,desc:"",bare:true,hideTopClose:true,sheetClass:"sheet-setdemo",body,onMount(el){
    el.querySelectorAll("[data-sd-close]").forEach((b)=>b.addEventListener("click",(e)=>{e.preventDefault();sfxTick();closeSheet();}));
    el.querySelectorAll("[data-sd-act]").forEach((b)=>b.addEventListener("click",async(e)=>{
      e.preventDefault();e.stopPropagation();
      const act=b.dataset.sdAct;const id=b.dataset.sdItem;if(!id||act==="equipped"||b.disabled)return;
      const it2=ECON_ITEM_MAP[id];if(!it2)return;
      let r=null;
      try{
        if(it2.type==="set"){r=(isSetOwned(sdSetOfItem(it2))||act==="equip")?await equipSet(id):await purchase(id);}
        else if(act==="buy"){r=await purchase(id);}
        else if(act==="equip"){r=await equip(it2.type,id);}
      }catch(_e){r={ok:false,msg:"처리하지 못했어요"};}
      if(r&&r.ok){
        const nm2=it2.type==="set"?`${it2.name} 세트`:it2.name;
        say(it2.type==="set"?`${nm2} 구매 · 4곳 즉시 장착 완료`:`${nm2} ${r.alreadyOwned?"장착 완료":"구매 · 즉시 장착 완료"} — 장착창에서 전체 꾸미기`,"ok");
        sfxTick();
        try{closeSheet();}catch(_e2){}
        try{openSetDemo(itemId);}catch(_e3){}
        try{renderShop();}catch(_e4){}
      }else if(r){say(r.msg||"처리하지 못했어요","err");}
    }));
    el.querySelectorAll(".sd-partrow").forEach((row)=>row.addEventListener("click",(e)=>{
      if(e.target.closest("[data-sd-act]"))return;
      const mid=row.dataset.sdItem;if(!mid||mid===itemId)return;
      e.preventDefault();e.stopPropagation();sfxTick();
      try{closeSheet();}catch(_e){}
      try{openSetDemo(mid);}catch(_e2){}
    }));
  }});
}
 
function flashFxCards(itemId){try{const el=document.querySelector(`.es-card[data-es-item="${String(itemId||"").replace(/"/g,"")}"]`);if(!el)return;el.classList.remove("fx-flash");void el.offsetWidth;el.classList.add("fx-flash");setTimeout(()=>{try{el.classList.remove("fx-flash");}catch(e){}} ,900);}catch(e){}} 
function itemPreviewChipList(it){const t=it.type;if(it.part==="fx")return["맥시미 카드","바퀴 접지 바닥"];if(t==="utility")return["실속 기능"];if(t==="badge")return["프로필","랭킹"];if(t==="bubble")return["채팅 · 별명","프로필","랭킹"];if(t==="skin")return["프로필","랭킹"];return["지도 핀","채팅 · 별명","프로필","랭킹"];}
function itemWhereText(it){const t=it.type;if(it.part==="fx")return "맥시미 프로필 카드에서 바이크 바퀴가 닿는 바닥면에 이 불꽃 링이 평면으로 깔려 돌며 타올라요. 바이크 누끼는 그대로 유지돼요.";if(t==="border")return "지도 내 핀·채팅 아바타·프로필·랭킹 한 줄의 테두리가 이 링 디자인으로 바뀌어요.";if(t==="bubble")return "채팅 말풍선과 프로필 말풍선, 랭킹 한 줄까지 이 말풍선 스타일로 바뀌어요.";if(t==="title")return "지도 내 핀 위 칭호·채팅 별명 옆·프로필 칭호·랭킹 한 줄에 이 칭호가 표시돼요.";if(t==="skin")return "프로필 배경 카드와 랭킹 한 줄 배경이 이 스킨으로 바뀌어요.";if(t==="effect")return "지도 핀·채팅 별명·프로필 이름·랭킹 별명에 이 반짝임/오라 효과가 적용돼요.";if(t==="badge")return "프로필 배지 진열장과 프로필 배지 칩, 랭킹에 이 배지가 표시돼요.";if(t==="utility")return "외형 아이템이 아닌 실속 기능이에요. 구매 후 바로 사용할 수 있어요.";if(t==="set")return "세트 하나로 테두리·이펙트·스킨·말풍선이 지도 핀·채팅·프로필·랭킹 4곳에서 한 번에 통일돼요.";return "장착하면 지도 핀·채팅·프로필·랭킹 4곳에 동시에 반영돼요.";}
function openItemDetail(itemId){const it=ECON_ITEM_MAP[itemId];if(!it)return null;const eq=demoLookFor(itemId);const nm=myName();const ini=initialOf(nm);const tit=(ECON_ITEM_MAP[eq.title]||{}).name||"라이더";const rar=ECON_RARITY[it.rarity]||ECON_RARITY.common;const isSet=it.type==="set";const set=isSet?ECON_SET_MAP[it.id]:null;const owned=isSet?isSetOwned(set):isOwned(it);const equipped=isSet?isSetEquipped(set):isEquipped(it);const locked=itemLocked(it);const ach=it.ach?achByCode(it.ach):null;const chips=itemPreviewChipList(it).map((c)=>`<span class="id-chip">${esc(c)}</span>`).join("");const btnLbl=equipped?"이미 장착 중":owned?"1탭 장착하기":(locked?shopLockInfo(it).short:(it.achOnly?"업적 달성 시 지급":(it.price?`구매 · 즉시 장착 (${fmtInt(it.price)} RPM)`:"장착하기")));const disabled=equipped||(locked&&!owned);const act=equipped?"equipped":owned?"equip":(it.achOnly?"achonly":"buy");const where=itemWhereText(it);const soundHtml=(it.type==="utility"&&(it.id==="ut_alert_siren"||it.id==="ut_alert_bell"))?`<div class="ld-block"><div class="ld-cap"><i>4</i> 소리 미리듣기</div><button class="btn btn-ghost btn-sm" type="button" id="id-sound" data-es-preview="${esc(it.id)}">▶ 미리듣기</button></div>`:"";const sumHtml=(it.type==="utility"&&(it.id==="ut_summary_gold"||it.id==="ut_summary_graphite"))?`<div class="ld-block"><div class="ld-cap"><i>4</i> 월간 요약 카드 테마</div><span class="es-cardprev ${it.id==="ut_summary_gold"?"gold":"graphite"}" role="img" aria-label="월간 요약 카드 테마 미리보기"><i class="ecp-dot"></i><b>12월 요약</b><em>48건 · 215,400원</em><i class="ecp-bar"><u></u></i></span></div>`:"";const achHtml=ach?`<div class="id-ach ${ach.unlocked?"on":""}"><div class="id-ach-top"><b>${esc(ach.name)}</b><span>${ach.unlocked?"해금 완료":`${ach.progress}/${ach.need} ${esc(ach.unit||"")}`}</span></div><div class="es-prog-bar"><i style="width:${Math.min(100,Math.round((ach.progress/Math.max(1,ach.need))*100))}%"></i></div></div>`:"";const rr=(()=>{try{return ctx.homeRegion?ctx.homeRegion():"송파구";}catch(e){return "송파구";}})();const body=`<div class="id-wrap" data-id-item="${esc(it.id)}">
  <div class="id-top"><span class="id-rar ${rar.cls}" data-tier="${esc(tierKeyOf(it.rarity))}">${esc(rar.label)}</span><b class="id-name">${esc(it.name)}</b><span class="id-price">${it.achOnly?"업적 전용":(locked?shopLockInfo(it).short:(it.price?`${fmtInt(it.price)} RPM`:"기본 무료"))}</span></div>
  <div class="id-chips" aria-label="적용 위치">${chips}</div>
  <div class="id-where">${esc(where)}</div>
  <div class="id-live${it.part==="fx"?" id-live-fx":""}" aria-label="실제 적용 모습 대형 라이브 미리보기">
    ${it.part==="fx"?`<div class="id-stage id-stage-fx"><div class="id-cap">내 맥시미 카드 · 바퀴 접지 바닥</div><div class="gf-demo" data-tier="${esc(tierKeyOf(figOf(figEquippedId()).rarity||"common"))}" style="--hero-gf-w:${FX_GROUND_WIDTHS[it.fxLvl]||"88%"};--gf-glow:${FX_GROUND_GLOW[it.fxColor]||"rgba(255,255,255,.55)"}${(window.__AURA_V43111__&&typeof window.__AURA_V43111__.styleVars==="function")?window.__AURA_V43111__.styleVars(figEquippedId(),"contain"):""}"><i class="cy-hero-aura" aria-hidden="true"></i><span class="cy-ground gfx gf-${esc(it.fxColor)} gf-lv${esc(String(it.fxLvl))}" aria-hidden="true">${groundFxLayersHTML()}</span><div class="cy-hero-art"><img class="cy-hero-fig" src="${esc(figAssetURL(figEquippedId()))}" alt="내 맥시미"${bpFigFilter(bikePaintIdNow())?` data-bike-paint="${esc(bikePaintIdNow())}" style="filter:${bpFigFilter(bikePaintIdNow())}"`:""}></div>${(window.__AURA_V43111__&&typeof window.__AURA_V43111__.overlayHTML==="function")?window.__AURA_V43111__.overlayHTML():""}</div></div>`:""}
    <div class="id-stage"><div class="id-cap">지도 위 내 핀</div><div class="ld-map"><div class="ld-pinwrap"><div class="ld-pill tt-${esc(eq.title)}">${esc(tit)}</div><div class="mk-me-pulse"></div><div class="mk mk-me" data-econ-bd="${esc(eq.border)}"><span>${esc(ini)}</span></div><div class="ld-nick nke-${esc(eq.effect)}">${esc(nm)}</div><div class="ld-speed">18 km/h</div></div></div></div>
    <div class="id-stage"><div class="id-cap">채팅 말풍선 · 별명</div><div class="ld-chat"><div class="ld-chatname nke-${esc(eq.effect)}">${esc(nm)}</div><div class="ld-bubble bb-${esc(eq.bubble)}">${esc(E.statusText||"오늘도 안전운전!")}</div></div></div>
    <div class="id-stage"><div class="id-cap">프로필</div><div class="ld-home sk-${esc(eq.skin)}"><div class="ld-home-top"><b>${esc(nm)}</b><span class="ld-home-title">${esc(tit)}</span></div><div class="ld-home-nick nke-${esc(eq.effect)}">${esc(nm)}</div><small>TODAY 0 · TOTAL 0 · ${esc(E.statusText||"오늘도 안전운전")}</small></div></div>
    <div class="id-stage"><div class="id-cap">랭킹 한 줄</div><div class="ld-rank"><span class="ld-rank-no">1</span><span class="ld-rank-nick nke-${esc(eq.effect)}">${esc(nm)}</span><span class="ld-rank-reg">${esc(rr)}</span><span class="ld-rank-cnt">42건</span></div></div>
  </div>
  ${achHtml}${soundHtml}${sumHtml}
  <div class="ld-actions"><button class="btn btn-primary btn-lg btn-block" id="id-primary" type="button" data-id-act="${act}" data-id-item="${esc(it.id)}" ${disabled?"disabled":""}>${esc(btnLbl)}</button>${it.part==="fx"?"":`<button class="btn btn-ghost btn-sm btn-block id-demo-btn" type="button" id="id-demo" data-id-demo="${esc(it.id)}">크게 미리보기 — 지도 핀 · 채팅 · 프로필</button>`}<div class="ld-note">${esc(where)}</div></div></div>`;
 return openSheet({title:`${it.name} · 상세`,desc:"어디에 어떻게 바뀌는지 실제 모습으로 확인하고 1탭으로 구매·장착하세요.",sheetClass:"sheet-itemdetail",body,onMount(el){const sp=el.querySelector("#id-sound");if(sp){sp.addEventListener("click",(e)=>{e.preventDefault();e.stopPropagation();try{const fn=window.__riderUtilityPreview;if(typeof fn==="function")fn(sp.dataset.esPreview);else sfxTick();}catch(_e){}});}const db=el.querySelector("#id-demo");if(db)db.addEventListener("click",()=>{sfxTick();openLookDemo(it.id);});const pb=el.querySelector("#id-primary");if(pb)pb.addEventListener("click",async()=>{const id=pb.dataset.idItem;const it2=ECON_ITEM_MAP[id];if(!it2)return;let r;if(it2.type==="set"){r=await purchase(id);}else if(isOwned(it2)){if(it2.type==="utility"||it2.type==="badge"){say(`${it2.name} 보유 중`,"ok");closeSheet();renderShop();return;}r=await equip(it2.type,id);}else{r=await purchase(id);}if(r&&r.ok){if(it2.type!=="utility")say(it2.part==="fx"?`${it2.name} 장착 완료 · 맥시미 카드 바닥에 반영`:`${it2.name} ${it2.type==="set"?"풀세트 ":""}장착 완료 · 4곳 동시 반영`,"ok");sfxTick();closeSheet();renderShop();}else if(r){say(r.msg||"처리하지 못했어요","err");}});}});}
function openLookDemo(itemId){const it=ECON_ITEM_MAP[itemId];if(!it)return null;const eq=demoLookFor(itemId);const nm=myName();const ini=initialOf(nm);const tit=ECON_ITEM_MAP[eq.title];const titled=tit?tit.name:"라이더";const rar=ECON_RARITY[it.rarity]||ECON_RARITY.common;const isSet=it.type==="set";const set=isSet?ECON_SET_MAP[it.id]:null;const owned=isSet?isSetOwned(set):isOwned(it);const equipped=isSet?isSetEquipped(set):isEquipped(it);const btnLbl=equipped?"이미 장착 중":owned?"1탭 장착하기":(it.price?`구매 · 즉시 장착 (${fmtInt(it.price)} RPM)`:"장착하기");
 const soundHtml=(it.type==="utility"&&(it.id==="ut_alert_siren"||it.id==="ut_alert_bell"))?`<div class="ld-block"><div class="ld-cap"><i>4</i> 소리 미리듣기</div><button class="btn btn-ghost btn-sm" type="button" id="ld-sound" data-es-preview="${esc(it.id)}">▶ 미리듣기</button></div>`:"";
 const sumHtml=(it.type==="utility"&&(it.id==="ut_summary_gold"||it.id==="ut_summary_graphite"))?`<div class="ld-block"><div class="ld-cap"><i>4</i> 월간 요약 카드 테마</div><span class="es-cardprev ${it.id==="ut_summary_gold"?"gold":"graphite"}" role="img" aria-label="월간 요약 카드 테마 미리보기"><i class="ecp-dot"></i><b>12월 요약</b><em>48건 · 215,400원</em><i class="ecp-bar"><u></u></i></span></div>`:"";
 const utilKind=(it.type==="utility"||it.type==="badge")?"실속·배지 아이템 — 장착 외형 변화 없음":"";
 const body=`<div class="ld-wrap" data-ld-item="${esc(it.id)}" data-ld-kind="${esc(it.type)}">
  <div class="ld-head"><span class="ld-rar">${esc(rar.label)}</span><b>${esc(it.name)}</b><small>${isSet?esc(set.tag):(utilKind||"실제 내 모습으로 미리보기")}</small></div>
  <div class="ld-block"><div class="ld-cap"><i>1</i> 지도 위 내 핀 <small>${esc(nm)} · 초성 ${esc(ini)}</small></div>
    <div class="ld-map"><div class="ld-pinwrap"><div class="ld-pill tt-${esc(eq.title)}">${esc(titled)}</div><div class="mk-me-pulse"></div><div class="mk mk-me" data-econ-bd="${esc(eq.border)}"><span>${esc(ini)}</span></div><div class="ld-nick nke-${esc(eq.effect)}">${esc(nm)}</div><div class="ld-speed">18 km/h</div></div></div></div>
  <div class="ld-block"><div class="ld-cap"><i>2</i> 채팅방 내 아이디 · 말풍선</div><div class="ld-chat"><div class="ld-chatname nke-${esc(eq.effect)}">${esc(nm)}</div><div class="ld-bubble bb-${esc(eq.bubble)}">${esc(E.statusText||"오늘도 안전운전!")}</div></div></div>
  <div class="ld-block"><div class="ld-cap"><i>3</i> 프로필 카드</div><div class="ld-home sk-${esc(eq.skin)}"><div class="ld-home-top"><b>${esc(nm)}</b><span class="ld-home-title">${esc(titled)}</span></div><div class="ld-home-nick nke-${esc(eq.effect)}">${esc(nm)}</div><small>TODAY 0 · TOTAL 0 · ${esc(E.statusText||"오늘도 안전운전")}</small></div></div>
  ${soundHtml}${sumHtml}
  <div class="ld-actions"><button class="btn btn-primary btn-lg btn-block" id="ld-primary" type="button" data-ld-act="${equipped?"equipped":owned?"equip":"buy"}" data-ld-item="${esc(it.id)}" ${equipped?"disabled":""}>${esc(btnLbl)}</button><div class="ld-note">${isSet?"세트 하나로 테두리 · 닉네임 이펙트 · 배경 스킨 · 말풍선이 지도 핀·채팅·프로필·랭킹 4곳에서 한 번에 통일돼요.":(it.type==="utility"||it.type==="badge"?"외형 아이템이 아니에요.":"장착 즉시 지도 핀 · 채팅 · 프로필 · 랭킹 4곳에 동시에 반영돼요.")}</div></div></div>`;
 return openSheet({title:`${it.name} · 3곳 미리보기`,desc:"구매 전에 지도 핀 · 채팅 · 프로필에서 내 실제 모습으로 확인해 보세요.",body,onMount(el){const sp=el.querySelector("#ld-sound");if(sp){sp.addEventListener("click",(e)=>{e.preventDefault();e.stopPropagation();try{const fn=window.__riderUtilityPreview;if(typeof fn==="function")fn(sp.dataset.esPreview);else sfxTick();}catch(_e){}});}const pb=el.querySelector("#ld-primary");if(pb){pb.addEventListener("click",async()=>{const id=pb.dataset.ldItem;const it2=ECON_ITEM_MAP[id];if(!it2)return;let r;if(it2.type==="set"){r=await purchase(id);}else if(isOwned(it2)){if(it2.type==="utility"||it2.type==="badge"){say(`${it2.name} 보유 중`,"ok");try{closeSheet();}catch(_e){}renderShop();return;}r=await equip(it2.type,id);}else{r=await purchase(id);}if(r&&r.ok){if(it2.type!=="utility")say(it2.part==="fx"?`${it2.name} 장착 완료 · 맥시미 카드 바닥에 반영`:`${it2.name} ${it2.type==="set"?"풀세트 ":""}장착 완료 · 4곳 동시 반영`,"ok");sfxTick();try{closeSheet();}catch(_e){}renderShop();}else if(r){say(r.msg||"처리하지 못했어요","err");}});}}});
}
function checkinUIState(){const day=kstDayKey(ctx.now?ctx.now():Date.now());const days=Array.isArray(E.attendance&&E.attendance.days)?E.attendance.days:[];const done=days.includes(day);let st=streakFromDays(days,day);try{if(E.server&&Number.isFinite(Number(E.server.streakDays))&&Number(E.server.streakDays)>0)st=Number(E.server.streakDays);}catch(e){}const next=((Math.max(st,0))%7===0&&st>0)?7:7-(st%7);const toBonus=next===0?7:next;return{done,streak:st,next:toBonus,tier:streakMultiplier(st),dailyRpm:30,streak7Rpm:200};}
function isCheckedInToday(){if(E.server)return E.server.streakDays>0&&E.attendance.lastCheckinDay===kstDayKey();return E.attendance.days.includes(kstDayKey(ctx.now?ctx.now():Date.now()));}
 
var AC_ICON={
  check:'<span class="ac-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>',
  lock:'<span class="ac-lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></span>',
  gem:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10l4 5-9 11L3 9l4-5z"/><path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5" fill="none"/></svg>',
  gemFill:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4h10l4 5-9 11L3 9l4-5z" opacity=".95"/><path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5" fill="none" stroke="rgba(15,17,20,.35)" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  dot:'<span class="ac-dot"></span>'
};
function acMidnightMs(){try{const now=ctx.now?ctx.now():Date.now();const kst=now+9*3600000;const day=86400000;const next=Math.floor(kst/day+1)*day;return Math.max(0,next-kst);}catch(e){return 0;}}
function acFmtCd(ms){ms=Math.max(0,Math.round(ms));const s=Math.floor(ms/1000);const h=String(Math.floor(s/3600)).padStart(2,"0"),m=String(Math.floor((s%3600)/60)).padStart(2,"0"),ss=String(s%60).padStart(2,"0");return `${h}:${m}:${ss}`;}
var _acCdTimer=null;
function startAcCdTimer(){if(_acCdTimer)return;try{_acCdTimer=setInterval(()=>{try{const cd=acFmtCd(acMidnightMs());document.querySelectorAll(".ac-cd").forEach((el)=>{if(el.textContent!==cd)el.textContent=cd;});}catch(e){}},1000);}catch(e){}}
function checkinBoardHTML(){
  try{
    const a=checkinUIState();
    let completed,todayCell,isDay7Done=false;
    if(a.done){completed=a.streak>0?((a.streak-1)%7)+1:1;todayCell=completed;isDay7Done=(completed===7&&(a.streak%7===0));}
    else{completed=a.streak%7;todayCell=Math.min(7,completed+1);}
    if(a.done&&completed===7)isDay7Done=true;
    let board="";
    for(let d=1;d<=7;d+=1){
      const isBonus=d===7,isDone=d<=completed,isToday=d===todayCell,isJust=isDone&&isToday;
      let cls="ac-cell",ico="",tag="";
      if(isDone){if(isBonus){cls+=" done bonus";ico=AC_ICON.gemFill;tag="완주";}else{cls+=" done";ico=AC_ICON.check;tag="완료";}if(isToday)cls+=" today";if(isJust)cls+=" just";}
      else if(isToday){cls+=" today";ico=AC_ICON.dot;tag="오늘";}
      else if(isBonus){cls+=" bonus";ico=AC_ICON.gem;tag="+200";}
      else{cls+=" future";ico=AC_ICON.lock;tag="";}
      const aria=`${d}일차 `+(isDone?(isBonus?"완주 완료":"완료"):(isToday?"오늘 출석 전":(isBonus?"보너스 대기":"잠김")));
      board+=`<li class="${cls}" data-day="${d}" aria-label="${aria}"><span class="ac-day">${d}</span>${isJust&&!isBonus?'<span class="ac-float">+30</span>':(isBonus&&isDone?'<span class="ac-spark s1"></span><span class="ac-spark s2"></span>':"")}<span class="ac-ico">${ico}</span><span class="ac-tag">${tag}</span></li>`;
    }
    const dots=Array.from({length:7},(_,i)=>`<i class="${i<Math.min(a.streak,7)?"on":""}"></i>`).join("");
    const streakTxt=`연속 ${Math.max(0,a.streak)}일`;
    const leftDays=Math.max(0,7-completed);
    let info="";
    if(a.done&&isDay7Done)info='<p class="ac-info ok only-day7">오늘 <b>+30 RPM</b> · 7일 완주 <b>+200 RPM</b> 지급 완료<span class="sep"></span>새 시즌은 내일 시작</p>';
    else if(a.done)info=`<p class="ac-info ok only-after">오늘 <b>+30 RPM</b> 지급 완료<span class="sep"></span>7일 완주까지 <b>${leftDays}일</b> 남음</p>`;
    else info='<p class="ac-info only-before">오늘 출석 <b>+30 RPM</b><span class="sep"></span>7일 완주 <b>+200 RPM</b></p>';
    const ribbon=(a.done&&isDay7Done)?'<div class="ac-bonus-ribbon only-day7"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 3h10v2h3v3c0 2.2-1.6 4-3.7 4.3A5 5 0 0 1 13 15.9V18h3v2H8v-2h3v-2.1a5 5 0 0 1-3.3-3.6C5.6 12 4 10.2 4 8V5h3V3zm0 4H6v1c0 1.1.8 2 1.8 2.2A7 7 0 0 1 7 8V7zm10 0v1a7 7 0 0 1-.8 2.2c1-.2 1.8-1.1 1.8-2.2V7h-1z"/></svg>7일 완주 보너스 +200 RPM 지급 완료</div>':"";
    const cd=acFmtCd(acMidnightMs());
    let cta="";
    if(!a.done){
      cta=`<button class="ac-cta" id="es-checkin-btn" type="button" aria-label="오늘 출석 체크, +30 RPM"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8.5 15.5l2.3 2.3 4.7-4.8"/></svg><span id="acCtaText">오늘 출석 체크 · +30 RPM</span></button>`;
    }else if(isDay7Done){
      cta=`<button class="ac-cta done" id="es-checkin-btn" type="button" disabled aria-label="7일 완주 달성 — 내일 새 시즌 시작"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>7일 완주 달성 · 내일 새 시즌까지 <span class="cd ac-cd">${cd}</span></span></button>`;
    }else{
      cta=`<button class="ac-cta done" id="es-checkin-btn" type="button" disabled aria-label="오늘 출석 완료 — 내일 +30 RPM까지"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>오늘 출석 완료 · 내일 +30 RPM까지 <span class="cd ac-cd">${cd}</span></span></button>`;
    }
    const st=a.done?(isDay7Done?"day7":"after"):"before";
    return `<section class="ac-card" id="attendCard" data-state="${st}" aria-label="7일 연속 출석 보드">
      <div class="ac-head">
        <div class="ac-title"><span class="ac-flame" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.7 2.2c.3 2.5-.9 4-2.3 5.6C8.8 9.5 7 11.5 7 14.6 7 18.2 9.4 21 12.4 21c3.2 0 5.6-2.6 5.6-6.1 0-2.4-1-4.3-2.3-5.6-.3 1.2-1 2-1.9 2.5.3-3.3-.3-6.6-1.1-9.6z"/></svg></span><h2>7일 연속 출석</h2></div>
        <div class="ac-progress"><div class="ac-dots" id="acDots" aria-hidden="true">${dots}</div><span class="ac-streak" id="acStreak">${streakTxt}</span></div>
      </div>
      <ol class="ac-board" id="acBoard" aria-label="7일 출석 스탬프">${board}</ol>
      ${info}${ribbon}${cta}
    </section>`;
  }catch(e){return "";}
}let _seasonRollTimer=null,_seasonRollIdx=0;
function seasonRollItems(){try{return seasonItems().filter((x)=>!x.ended);}catch(e){return[];}}
function seasonRollInner(x){const days=Math.max(0,Math.ceil((x.remainingMs||0)/86400000));const lbl=String(x.label||(x.season&&x.season.label)||"").trim();const showLbl=!!lbl&&lbl!==String(x.name||"").trim();return `${showLbl?`<span class="sr-season">${esc(lbl)}</span>`:""}<b class="sr-name">${esc(x.name||"시즌 아이템")}</b><i class="sr-dot">·</i><span class="sr-days">D-${days}</span>`;}
function seasonRollHTML(){const list=seasonRollItems();if(!list.length)return"";if(_seasonRollIdx<0||_seasonRollIdx>=list.length)_seasonRollIdx=0;const x=list[_seasonRollIdx];return `<button class="season-roll" id="season-roll" type="button" data-season-item="${esc(x.id)}" aria-label="기간 한정 시즌 아이템 — ${esc(x.name||"")}"><span class="sr-k">시즌 한정</span><span class="sr-track" id="season-roll-track">${seasonRollInner(x)}</span><span class="sr-go" aria-hidden="true">›</span></button>`;}
function stopSeasonRoll(){if(_seasonRollTimer){try{clearInterval(_seasonRollTimer);}catch(e){}_seasonRollTimer=null;}}
function startSeasonRoll(){stopSeasonRoll();try{if(typeof document!=="undefined"&&!window.__riderSeasonVis){window.__riderSeasonVis=1;document.addEventListener("visibilitychange",()=>{try{if(document.hidden)stopSeasonRoll();else if(document.getElementById("season-roll"))startSeasonRoll();}catch(e){}});}window.__riderSeason={idx:()=>_seasonRollIdx,start:startSeasonRoll,stop:stopSeasonRoll,step:()=>{const ls=seasonRollItems();if(ls.length<2)return -1;_seasonRollIdx=(_seasonRollIdx+1)%ls.length;const el=document.getElementById("season-roll"),track=document.getElementById("season-roll-track");if(el&&track){const x=ls[_seasonRollIdx];el.dataset.seasonItem=x.id;track.classList.remove("sr-in");void track.offsetWidth;track.innerHTML=seasonRollInner(x);track.classList.add("sr-in");}return _seasonRollIdx;}};}catch(e){}if(typeof document!=="undefined"&&document.hidden)return;if(seasonRollItems().length<2)return;_seasonRollTimer=setInterval(()=>{try{if(typeof document!=="undefined"&&document.hidden)return;if(window.__riderSeason&&window.__riderSeason.step)window.__riderSeason.step();const el=document.getElementById("season-roll");if(!el)stopSeasonRoll();}catch(e){}},3800);}
 
const FIG_BASE="assets/figurines/";
let shopMain="gear";
let shopSeg="hobby"; 
let figFilter="all";
let figPack="all";
function figItem(id){const it=ECON_ITEM_MAP[id];return it&&it.type==="figurine"?it:null;}
function figOf(id){return figItem(normalizeFigId(id))||figItem(FIG_DEFAULT_ID);}
function figThumbURL(id){const it=figOf(id);return it?FIG_BASE+(it.thumb||""):"";}
function figAssetURL(id){const it=figOf(id);return it?FIG_BASE+(it.asset||it.thumb||""):"";}
function figEquippedId(){return normalizeFigId((E.equipped&&E.equipped.figurine)||E.fig_equipped||FIG_DEFAULT_ID);}
function figAll(){return ECON_ITEMS.filter((it)=>it.type==="figurine");}
function figFiltered(){let list=figAll();try{if(window.DualMode77)list=window.DualMode77.filterItems(list,window.DualMode77.mode());}catch(e){}if(figPack==="s4")list=list.filter((it)=>it.season===4&&it.pack);else if(figPack==="girl")list=list.filter((it)=>it.season===5);if(figFilter==="owned")list=list.filter((it)=>isOwned(it));else if(figFilter!=="all")list=list.filter((it)=>tierKeyOf(it.rarity)===tierKeyOf(figFilter));return list.slice().sort(figSortCmp(figSort));}
function figCardHTML(it){const rar=ECON_RARITY[it.rarity]||ECON_RARITY.common;const owned=isOwned(it),eqd=figEquippedId()===it.id;const priceTxt=it.default?"무료 · 기본 보유":`${fmtInt(it.price)} RPM`;const chip=eqd?'<span class="fg-chip on">장착 중</span>':(owned?'<span class="fg-chip own">보유</span>':"");const _t=tierThemeOf(it.rarity);return `<button class="fg-card ${rar.cls} ${tierClassOf(it.rarity)}${eqd?" equipped":""}${owned?" owned":""}" style="--tier-c:${_t.color};--tier-c2:${_t.color2};--tier-g:${_t.glow}" type="button" data-fig-id="${esc(it.id)}" data-fig-rarity="${esc(tierKeyOf(it.rarity))}" aria-label="${esc(it.name)} 피규어 상세 보기">
    <span class="fg-thumbwrap"><img class="fg-thumb" src="${esc(figThumbURL(it.id))}" alt="${esc(it.name)}" width="384" height="512" loading="lazy" decoding="async" draggable="false">${it.limitedTag?`<span class="fg-limitchip">${esc(it.limitedTag)}</span>`:""}${it.pack?`<span class="fg-packchip">${it.season===5?"여성 팩":"시즌 4"}</span>`:""}<span class="fg-rarchip">${esc(it.rarityLabel||rar.label)}</span>${chip}</span>
    <span class="fg-name">${esc(it.name)}</span>
    <span class="fg-meta">${esc(it.genderLabel||"")} · ${esc(String(it.bike||"").split(" · ")[0])}</span>
    <span class="fg-price">${priceTxt}</span>
  </button>`;}
function figShopHTML(){const list=figFiltered();const eq=figOf(figEquippedId());const chips=[{key:"all",label:"전체"}].concat(FIG_RARITY_ORDER.map((k)=>({key:k,label:ECON_RARITY[k]?ECON_RARITY[k].label:k}))).concat([{key:"owned",label:"보유함"}]);return `
      <div class="es-top2 fg-top"><div class="es-wallet"><span>보유 <b id="es-rpm">${fmtInt(E.rpm)}</b> <em>RPM</em></span><i>·</i><span><b id="es-max">${fmtInt(E.max)}</b> <em>MAX</em></span></div><div class="es-topchips"><button class="es-mini" type="button" id="es-exchange-btn">교환</button></div></div>
      <div class="fg-eqline" id="fg-eqline" role="button" tabindex="0" aria-label="내 맥시미 장착창 열기"><span class="fg-eq-ico"><img src="${esc(figThumbURL(eq.id))}" alt="" width="384" height="512"></span><span class="fg-eq-txt"><small>내 맥시미 · 프로필 &amp; 공개방</small><b id="fg-eq-name">${esc(eq.name)}</b></span><span class="fg-eq-go" aria-hidden="true">›</span></div>
      <div class="chip-wrap es-cats es-cats-goldscroll fg-filters" id="fg-filter-chips" role="tablist" aria-label="피규어 등급 필터">${chips.map((c)=>`<button class="es-cat${figFilter===c.key?" on":""}" type="button" role="tab" aria-selected="${figFilter===c.key}" data-fg-filter="${c.key}">${esc(c.label)}</button>`).join("")}</div>
      <div class="chip-wrap es-cats es-cats-goldscroll fg-filters" id="fg-pack-chips" role="tablist" aria-label="피규어 팩 필터"><button class="es-cat${figPack==="all"?" on":""}" type="button" role="tab" aria-selected="${figPack==="all"}" data-fg-pack="all">전체 80종</button><button class="es-cat${figPack==="s4"?" on":""}" type="button" role="tab" aria-selected="${figPack==="s4"}" data-fg-pack="s4">시즌 4 · 12종</button><button class="es-cat${figPack==="girl"?" on":""}" type="button" role="tab" aria-selected="${figPack==="girl"}" data-fg-pack="girl">여성 팩 · 8종</button></div>
      <div class="es-count-line">3D 디자이너 피규어 전체 ${figAll().length}종 · 지금 ${list.length}종 · ${esc(shopSortLabelOf("fig"))}</div>${shopSortBarHTML("fig")}
      <div class="fg-grid" id="fg-grid">${list.length?list.map(figCardHTML).join(""):'<div class="es-empty">조건에 맞는 피규어가 없어요.</div>'}</div>`;}

 
let hobbyPack = "all";
const HOBBY_PACKS = [
  { k: "all", l: "전체 38" }, { k: "v1", l: "1탄 18" }, { k: "v2", l: "2탄 20" },
  { k: "bike", l: "바이크" }, { k: "outfit", l: "의류" }, { k: "helmet", l: "헬멧·고글" }, { k: "gear", l: "가방·장식" },
];
const HOBBY_GARAGE_LS = "rider_touring_equipped_v1";
 
function hobbyEquippedPreset(){try{const D=window.DualMode77;if(D&&typeof D.presetOf==="function"){const it=(D.presetOf("casual")||{}).items||{};const ex=(it.extra&&typeof it.extra==="object")?it.extra:{};return{bike:it.bike||"kit_touring_gt",helmet:it.helmet||"",outfit:it.outfit||"",cargo_box:it.box||"",glove:it.gloves||"",shoes:it.boots||"",neck:ex.neck||"",bag:ex.bag||"",pants:ex.pants||"",eyewear:ex.eyewear||"",deco:ex.deco||"",figurine:it.figurine||"",_src:"preset"};}}catch(e){}return null;}
function hobbyEquipped(){const p=hobbyEquippedPreset();if(p)return p;try{const v=JSON.parse(lsScopeGet(HOBBY_GARAGE_LS)||"{}");return v&&typeof v==="object"?v:{bike:"kit_touring_gt"};}catch(e){return{bike:"kit_touring_gt"};}}
function hobbySaveEquip(item){try{const D=window.DualMode77;if(!D||!item)return;const _m={bike:"bike",helmet:"helmet",outfit:"outfit",cargo_box:"box",glove:"gloves",shoes:"boots",neck:"neck",bag:"bag",pants:"pants",eyewear:"eyewear",deco:"deco"};const s=_m[item.slot||"bike"];if(s)D.equip(s,item.id);try{D.refresh&&D.refresh();}catch(e1){}}catch(e){}try{if(window.__riderTour){window.__riderTour._refreshGarage&&window.__riderTour._refreshGarage();}}catch(e){}}
function hobbyItems(){if(typeof window.DualMode77!=="undefined"&&window.DualMode77&&window.DualMode77.mode()!=="casual")return [];const list=(TOURING_197.items||[]).slice();if(hobbyPack==="all")return list;if(hobbyPack==="v1"||hobbyPack==="v2")return list.filter((it)=>it.pack===hobbyPack);if(hobbyPack==="gear")return list.filter((it)=>it.slot==="bag"||it.slot==="deco"||it.slot==="neck");return list.filter((it)=>it.slot===hobbyPack||(hobbyPack==="helmet"&&it.slot==="eyewear"));}
function hobbyShopHTML(){
  const eq=hobbyEquipped();const list=hobbyItems();
  const packs=HOBBY_PACKS.map((p)=>`<button class="fg-packchip${hobbyPack===p.k?" on":""}" type="button" role="tab" aria-selected="${hobbyPack===p.k}" data-hobby-pack="${p.k}">${esc(p.l)}</button>`).join("");
  const cards=list.map((it)=>{
    const on=(eq[it.slot]||"")===it.id||(it.slot==="bike"&&(eq.bike||"kit_touring_gt")===it.id);
    return `<button class="tour-shop-card${on?" on":""}" type="button" data-tour-pick="${esc(it.id)}" aria-pressed="${on?"true":"false"}">
      <span class="tsc-img"><img src="${esc(it.lobby)}" alt="" loading="lazy" decoding="async"></span>
      <span class="tsc-main"><span class="tsc-grade ${esc(it.gradeClass||"")}">${esc(it.gradeLabel||"")}</span><b>${esc(it.label)}</b><small>${esc(it.slotLabel)} · 무료 기본 제공</small></span>
      <span class="tsc-go">${on?"장착됨":"장착"}</span></button>`;}).join("");
  const newSlots=(TOURING_197.newSlots||[]).length;
  return `<div class="hobby-shop" id="hobby-shop">
    <div class="hobby-shop-head"><div><b>라이더 투어링</b><small>배달·업무 159종 + 일반·취미 38종 = <b>197종</b> · 새 슬롯 ${newSlots}(하의·목·고글·가방·장식)</small></div><span class="hobby-count">${list.length} / 38</span></div>
    <div class="fg-packchips" role="tablist" aria-label="투어링 팩">${packs}</div>
    <div class="tour-shop-grid" id="tour-shop-grid">${cards||'<div class="tour-empty">이 분류의 아이템이 없어요</div>'}</div>
    <p class="tour-note">장착한 바이크는 지도에서 8방향으로 달려요 · 라이더 모드의 내 차고와 함께 바뀌어요</p></div>`;
}
function v77ModeSegHTML(mode){const m=mode==="delivery"?"delivery":"casual";return `<div class="v77-modeseg" role="tablist" aria-label="라이더 유형"><button type="button" role="tab" class="${m==="casual"?"on":""}" aria-selected="${m==="casual"}" data-v77-mode-tab="casual"><i class="role-dot role-dot--casual"></i>라이더</button><button type="button" role="tab" class="${m==="delivery"?"on":""}" aria-selected="${m==="delivery"}" data-v77-mode-tab="delivery"><i class="role-dot role-dot--delivery"></i>배달 라이더</button></div>`;}
function v77ShopHeadHTML(mode){
  let fig=figEquippedId();try{const D=window.DualMode77;if(D&&D.presetOf){const pf=D.presetOf(mode).items||{};if(pf.figurine)fig=pf.figurine;}}catch(e){}
  const fg=figOf(fig);const fname=(fg&&fg.name)||"맥시미";
  const hero=FIG_BASE+((fg&&(fg.thumb||fg.asset))?(fg.thumb||fg.asset):"thumbs/fig_01_m_pulse_white.webp");
  const rr=ECON_RARITY[(fg&&fg.rarity)]||ECON_RARITY.common;
  return `<div class="v77-head"><button class="v77-close" type="button" data-close aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button>`+
    `<div class="v77-title"><small>MAXIMUM RIDER</small><b>아이템샵</b></div>`+
    `<div class="v77-wallet" id="v77-shop-wallet" aria-label="공유 지갑 RPM ${fmtInt(E.rpm)}"><span class="coin">◆</span><span class="k">RPM</span><b>${fmtInt(E.rpm)}</b><i>공유</i></div></div>`+
    v77ModeSegHTML(mode)+
    `<section class="v77-stagecard" aria-label="지금 장착 중인 맥시미"><div class="v77-stage"><div class="v77-beam"></div><div class="v77-pedestal"></div>`+
    `<img class="v77-hero" src="${esc(hero)}" alt="${esc(fname)}">`+
    `<div class="v77-stageinfo"><div class="name"><b>${esc(fname)}</b><small>${mode==="delivery"?"배달 라이더":"라이더"} 프리셋 · ${esc(rr.label)}</small></div><button class="v77-ghostsm" type="button" id="v77-shop-lobby">장착창 <i>›</i></button></div></div></section>`;
}
function v77GearRarity(g){const k=String(g||"").toLowerCase();if(k==="legend"||k==="mythic"||k==="master")return "legend";return k;}
 
function shopGearThumb(id){return "assets/shop/gear/"+String(id)+".webp";}
function v77GearCardsHTML(mode){
  if(mode!=="delivery"){
    const eq=hobbyEquipped();const list=hobbyItems();
    const packs=HOBBY_PACKS.map((p)=>`<button class="v77-chip${hobbyPack===p.k?" on":""}" type="button" role="tab" aria-selected="${hobbyPack===p.k}" data-hobby-pack="${p.k}">${esc(p.l)}</button>`).join("");
    const cards=list.map((it)=>{
      const on=(eq[it.slot]||"")===it.id||(it.slot==="bike"&&(eq.bike||"kit_touring_gt")===it.id);
      const rc=v77GearRarity(it.grade);
      return `<button class="v77-card v77-card--${rc}${on?" on":""}" type="button" data-tour-pick="${esc(it.id)}" data-v77-gear="${esc(it.id)}" aria-pressed="${on?"true":"false"}">`+
        `<span class="v77-thumb"><img src="${esc(shopGearThumb(it.id))}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${esc(it.lobby||("assets/map_avatars/"+it.id+"_side.webp"))}'"><span class="v77-rar v77-rar--${rc}">${esc(it.gradeLabel||"")}</span></span>`+
        `<span class="v77-cname">${esc(it.label)}</span>`+
        `<span class="v77-cmeta">${esc(it.slotLabel||"")} · ${esc((it.tags&&it.tags[0])||it.subtitle||"")}</span>`+
        `<span class="v77-cfoot"><b class="v77-price owned">${on?"장착 중":"무료"}</b><span class="v77-buy${on?" ghost":""}">${on?"장착됨":"장착"}</span></span></button>`;
    }).join("");
    return `<div class="v77-chips" id="v77-pack-chips" aria-label="투어링 팩">${packs}</div><div class="v77-listhead"><span>라이더 전용 라인업 · <b>${list.length}종</b> · 무료 기본 제공(장착 0 RPM)</span></div><div class="v77-grid" id="tour-shop-grid">${cards||'<div class="es-empty">이 분류의 아이템이 없어요</div>'}</div>`;
  }
  let curBike="",curBox="";try{const D=window.DualMode77;if(D&&D.presetOf){const pf=D.presetOf("delivery").items||{};curBike=pf.bike||"";curBox=pf.box||"";}}catch(e){}
  const deliv=(TOURING_197.delivery||[]);
  const cards=deliv.map((it)=>{
    const on=(it.category==="box"?curBox:curBike)===it.id;
    const rc=it.category==="scooter"?"legend":(it.category==="box"?"epic":"rare");
    const img=shopGearThumb(it.id);
    const imgFb=(it.views&&it.views.side)||("assets/map_avatars/"+it.id+"_side.webp");
    return `<button class="v77-card v77-card--${rc}${on?" on":""}" type="button" data-v77-dgear="${esc(it.id)}" aria-pressed="${on?"true":"false"}">`+
      `<span class="v77-thumb"><img src="${esc(img)}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${esc(imgFb)}'"><span class="v77-rar v77-rar--${rc}">${esc(it.category==="scooter"?"바이크":(it.category==="box"?"배달통":"키트"))}</span></span>`+
      `<span class="v77-cname">${esc(it.label)}</span>`+
      `<span class="v77-cmeta">${esc(it.subtitle||it.categoryLabel||"")}</span>`+
      `<span class="v77-cfoot"><b class="v77-price owned">${on?"장착 중":"보유"}</b><span class="v77-buy${on?" ghost":""}">${on?"장착됨":"장착"}</span></span></button>`;
  }).join("");
  return `<div class="v77-listhead"><span>배달 라이더 전용 라인업 · <b>${deliv.length}종</b> · 파츠 159종은 아래 2.5D 드레스룸</span></div><div class="v77-grid" id="tour-shop-grid">${cards||'<div class="es-empty">이 분류의 아이템이 없어요</div>'}</div>`;
}


let fsMain="mod",fsSlot="fig",fsTab="all",fsGender="all",fsPreview=null,fsMslot="bike",fsXL=false;try{fsXL=localStorage.getItem("rider_fs_xl_v1")==="1";}catch(_e){}
const FS_SLOT_DEFS=[{k:"fig",l:"내 맥시미"},{k:"helmet",l:"헬멧"},{k:"outfit",l:"재킷"},{k:"bike",l:"바이크"},{k:"closet",l:"내 맥시미 보관함",sep:true}];
const FS_GEAR_SLOT={helmet:"helmet",outfit:"outfit",bike:"bike"};
const FS_ICON={
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.6l5 5 10-11.2"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.6-5.7-6.6-11.2a6.6 6.6 0 1113.2 0C18.6 15.3 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4" fill="currentColor" stroke="none"/></svg>',
  undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
  coin:'<i class="fs-coin" aria-hidden="true"></i>'
};


const MK_SLOT_DEFS=[{k:"bike",l:"바이크"},{k:"box",l:"배달통"},{k:"jacket",l:"재킷"},{k:"helmet",l:"헬멧"},{k:"gloves",l:"장갑"},{k:"pants",l:"바지"},{k:"shoes",l:"신발"},{k:"mount",l:"거치대"},{k:"cupholder",l:"물병거치대"},{k:"bluetooth",l:"블루투스"},{k:"base",l:"캐릭터"}];MK_SLOT_DEFS.push({k:"evpart",l:"전기 파츠"},{k:"eyewear",l:"고글"});
const MK_DEF_LOADOUT={base:"mk_base_m01",bike:"mk_bike_pulse_white",box:"mk_box_black_hard",jacket:"mk_jacket_black_leather",helmet:"mk_helmet_black_openface",gloves:"mk_gloves_black_knit",pants:"mk_pants_cotton_cargo",shoes:"mk_shoes_black_sneakers",mount:"mk_mount_silver_clamp",cupholder:"mk_cup_black_cage"};
const FS_MAIN_TABS=[{k:"mod",l:"맥시미 조합"},{k:"fig",l:"완성 세트"},{k:"deco",l:"효과·꾸미기"}];
function mkCat(){try{return (typeof window!=="undefined"&&window.MODULAR_V1)||null;}catch(e){return null;}}
function avaMode(){try{return (E.equipped&&E.equipped.avatarMode==="modular")?"modular":"figurine";}catch(e){return "figurine";}}
 
const MK_CAR_IDS=["mk_bike_car_kei_mint","mk_bike_car_sedan_pearl","mk_bike_car_suv_charcoal"];
const MK_CAR_FALLBACK="mk_bike_car_kei_mint";
const MK_CAR_SLOTS=["bike","helmet","bluetooth"];
function mkIsCarId(id){return MK_CAR_IDS.indexOf(String(id||""))>=0;}
function mkVehicleType(){let vt="",dv="";try{const st=(window.__rider&&window.__rider.state&&window.__rider.state.settings)||null;if(st){vt=String(st.vehicleType||"");dv=String(st.deliveryVehicle||"");}}catch(e){}if(!vt||!dv){try{const ls=JSON.parse(localStorage.getItem("rider_settings_v2")||"{}")||{};if(!vt)vt=String(ls.vehicleType||"");if(!dv)dv=String(ls.deliveryVehicle||"");}catch(e){}}if(vt==="car"||dv==="car")return "car";return vt==="ev"?"ev":"ice";}
function mkIsCarMode(){return mkVehicleType()==="car";}
function mkEquipped(){const eq=(E.equipped||{});const o={};for(const k of MK_SLOT_KEYS){const v=String(eq[k]||"");const it=ECON_ITEM_MAP[v];o[k]=(it&&it.type===k)?v:MK_DEF_LOADOUT[k];}if(mkIsCarMode()){if(!mkIsCarId(o.bike))o.bike=MK_CAR_FALLBACK;}else if(mkIsCarId(o.bike)){o.bike=MK_DEF_LOADOUT.bike;}return o;}
function mkLoadout(){const o=mkEquipped();if(fsPreview){const it=ECON_ITEM_MAP[fsPreview];if(it&&it.type===fsMslot&&fsMslot!=="base")o[fsMslot]=fsPreview;}try{const c=mkCat();if(c&&c.hasHandlebarOf&&!c.hasHandlebarOf(o.bike)){o.mount=null;o.cupholder=null;}}catch(e){}o.paint=bikePaintIdNow();o.vehicle=mkVehicleType();return o;}
function mkKey(ld){return MK_SLOT_KEYS.map((k)=>ld[k]||"").join("|");}
 
function fsTierCmp(a,b){const rr=(o)=>{const k=FIG_RARITY_ORDER.indexOf(tierKeyOf(o&&o.rarity));return k<0?0:k;};return rr(a)-rr(b)||(+a.price||0)-(+b.price||0)||String(a.name||"").localeCompare(String(b.name||""),"ko");}
function mkSlotItems(slot){const _car=mkIsCarMode();return ECON_ITEMS.filter((it)=>it.type===slot&&/^mk_/.test(it.id)&&(slot!=="bike"||(mkIsCarId(it.id)===_car))).slice().sort(fsTierCmp);}
function mkSlotItem(slot){const eq=mkEquipped();return ECON_ITEM_MAP[eq[slot]]||null;}
function mkShownItem(){if(fsPreview){const it=ECON_ITEM_MAP[fsPreview];if(it&&it.type===fsMslot)return it;}return mkSlotItem(fsMslot);}
function mkPreviewing(){const sh=mkShownItem();return !!(sh&&fsPreview&&sh.id!==mkEquipped()[fsMslot]);}
function mkThumbURL(id){const c=mkCat();const o=c&&c.items[id]; return o?(o.thumbItem||o.thumb):"";}
function mkPreloadSlot(){try{if(!mkCat()||!window.ModularAvatar)return;/* v4.3.130 Patch A-4: 전 슬롯(50~167장) 프리로드 금지 — 8장만 */window.ModularAvatar.preload(mkSlotItems(fsMslot).slice(0,8).map((it)=>it.id),true);}catch(e){}}
function fsMainTabsHTML(cur){const c=cur||fsMain;const xl=!!fsXL;return `<div class="fs-tabrow" id="fs-tabrow"><div class="fs-maintabs" id="fs-maintabs" role="tablist" aria-label="맥시미샵 구분">${FS_MAIN_TABS.map((t)=>`<button class="fs-mtab${c===t.k?" on":""}" type="button" role="tab" aria-selected="${c===t.k}" data-fs-main="${t.k}">${t.l}</button>`).join("")}</div><button class="fs-xtoggle${xl?" on":""}" id="fs-xtoggle" type="button" data-fs-xl-toggle aria-expanded="${xl?"true":"false"}" aria-label="${xl?"목록 기본 크기로 — 무대 크게 보기":"목록 넓게 보기 — 위로 펼치기"}" title="${xl?"기본 크기":"넓게 보기"}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${xl?'<path d="M6 9l6 6 6-6"/>':'<path d="M6 15l6-6 6 6"/>'}</svg></button></div>`;}
function mkEquip(slot,itemId){try{const item=ECON_ITEM_MAP[itemId];if(!item||item.type!==slot||!/^mk_/.test(itemId))return{ok:false,code:"invalid_slot",msg:"이 슬롯에 장착할 수 없어요"};if(slot==="bike"&&mkIsCarId(itemId)!==mkIsCarMode())return{ok:false,code:"vehicle_mismatch",msg:mkIsCarMode()?"차량 모드에서는 차량만 장착할 수 있어요":"자동차는 운송수단을 차량으로 선택했을 때만 장착할 수 있어요"};if(mkIsCarMode()&&MK_CAR_SLOTS.indexOf(slot)<0)return{ok:false,code:"vehicle_mismatch",msg:"차량 모드에서는 차체와 머리(헬멧·블루투스)만 장착해요"};if(!isOwned(item))return{ok:false,code:"not_owned",msg:"보유하지 않은 아이템은 장착할 수 없어요"};E.equipped[slot]=itemId;E.equipped.avatarMode="modular";persist();try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,slot,itemId,server:false,localOnly:true};}catch(e){return{ok:false,code:"error",msg:"장착에 실패했어요"};}}
async function mkPurchase(itemId){try{const item=ECON_ITEM_MAP[itemId];if(!item||!/^mk_/.test(itemId))return{ok:false,code:"item_not_found",msg:"없는 아이템이에요"};if(isOwned(item))return{ok:true,alreadyOwned:true,itemId};const price=+item.price||0;if(E.rpm<price)return{ok:false,code:"insufficient_rpm",msg:`RPM이 부족해요 (보유 ${fmtInt(E.rpm)} RPM · 필요 ${fmtInt(price)} RPM)`};E.rpm-=price;E.inventory[itemId]={source:"purchase_local_modular",acquiredAt:Date.now()};pushLedger("RPM",-price,"purchase_modular",`${item.name} 구매 (커스텀 조각 · 기기 저장)`);E.equipped[item.type]=itemId;E.equipped.avatarMode="modular";persist();try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,purchased:true,equipped:true,itemId,price,server:false,localOnly:true};}catch(e){return{ok:false,code:"error",msg:"구매에 실패했어요"};}}
function mkUseMod(){try{E.equipped.avatarMode="modular";persist();try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,avatarMode:"modular"};}catch(e){return{ok:false};}}
function mkReset(){try{for(const k of MK_SLOT_KEYS){E.equipped[k]=MK_DEF_LOADOUT[k];}fsPreview=null;persist();try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true};}catch(e){return{ok:false};}}
function mkRandom(){try{const o=mkEquipped();for(const s of (mkIsCarMode()?["bike","helmet","bluetooth"]:["bike","box","jacket","helmet","gloves","pants","shoes","mount","cupholder"])){const all=mkSlotItems(s);const own=all.filter((it)=>isOwned(it));const pool=own.length>1?own:all;if(pool.length){const pick=pool[Math.floor(Math.random()*pool.length)];if(pick){E.equipped[s]=pick.id;o[s]=pick.id;}}}E.equipped.avatarMode="modular";fsPreview=null;persist();try{syncAllEquippedSurfaces();}catch(e_sae){}try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,loadout:o};}catch(e){return{ok:false};}}
 
function bikePaintIdNow(){try{return bikePaintNormId(E.equipped&&E.equipped.bikePaint);}catch(e){return "bp_stock";}}
function bpEnsureFilter(id){
  const pid=bikePaintNormId(id);
  if(pid==="bp_stock"||typeof document==="undefined")return "";
  const key="bpf_"+pid,keyg="bpfg_"+pid;
  const NS="http://www.w3.org/2000/svg";
  let svg=document.getElementById("bp-svg-defs");
  if(!svg){
    svg=document.createElementNS(NS,"svg");svg.setAttribute("id","bp-svg-defs");svg.setAttribute("aria-hidden","true");svg.setAttribute("width","0");svg.setAttribute("height","0");svg.style.cssText="position:absolute;left:-9999px;top:-9999px;width:0;height:0;overflow:hidden;pointer-events:none";
    svg.appendChild(document.createElementNS(NS,"defs"));(document.body||document.documentElement).appendChild(svg);
  }
  const defs=svg.querySelector("defs")||svg;
  if(document.getElementById(key)&&document.getElementById(keyg))return pid;
  if(pid.indexOf("bp_c_")===0){try{defs.querySelectorAll('filter[id^="bpf_bp_c_"],filter[id^="bpfg_bp_c_"]').forEach((el)=>{if(el.id!==key&&el.id!==keyg)el.remove();});}catch(e){}}
  const tbl=bikePaintTable(pid);if(!tbl)return "";
  const mkEl=(n,attrs)=>{const e=document.createElementNS(NS,n);Object.keys(attrs||{}).forEach((k)=>e.setAttribute(k,attrs[k]));return e;};
  const tstr=(a)=>a.map((v)=>Math.round(v*10000)/10000).join(" ");
  const build=(fid,figMode)=>{
    const f=mkEl("filter",{id:fid,"color-interpolation-filters":"sRGB"});
    f.appendChild(mkEl("feColorMatrix",{in:"SourceGraphic",type:"saturate",values:"0",result:"bp_gr"}));
    const tr=mkEl("feComponentTransfer",{in:"bp_gr",result:"bp_du"});
    [["R","r"],["G","g"],["B","b"]].forEach((pair)=>tr.appendChild(mkEl("feFunc"+pair[0],{type:"table",tableValues:tstr(tbl[pair[1]])})));
    f.appendChild(tr);
    if(figMode)f.appendChild(mkEl("feComposite",{in:"bp_du",in2:"SourceGraphic",operator:"arithmetic",k1:"0",k2:"0.72",k3:"0.28",k4:"0"}));
    return f;
  };
  defs.appendChild(build(key,false));defs.appendChild(build(keyg,true));
  return pid;
}
function bpLayerFilter(id){const pid=bikePaintNormId(id);if(pid==="bp_stock")return "";try{bpEnsureFilter(pid);}catch(e){}return `url(#bpf_${pid})`;}
function bpFigFilter(id){const pid=bikePaintNormId(id);if(pid==="bp_stock")return "";try{bpEnsureFilter(pid);}catch(e){}return `url(#bpfg_${pid}) drop-shadow(0 14px 26px rgba(0,0,0,.55))`;}
function bpRefreshShopDom(){
  try{
    const pid=bikePaintIdNow();const lf=bpLayerFilter(pid);const ff=bpFigFilter(pid);
    const stage=document.getElementById("fs-stage");if(stage)stage.setAttribute("data-bike-paint",pid);
    document.querySelectorAll('#fs-mod-hero .fs-mod-l[data-mk-layer="bike"]').forEach((im)=>{if(mkIsCarMode()){im.style.removeProperty("filter");im.removeAttribute("data-mk-paint");return;}if(lf){im.style.filter=lf;im.setAttribute("data-mk-paint",pid);}else{im.style.removeProperty("filter");im.removeAttribute("data-mk-paint");}});
    document.querySelectorAll('#fs-grid .fs-card .fs-art img[data-bp-slot="bike"]').forEach((im)=>{if(lf){im.style.filter=lf+" drop-shadow(0 6px 6px rgba(0,0,0,.35))";im.setAttribute("data-mk-paint",pid);}else{im.style.removeProperty("filter");im.removeAttribute("data-mk-paint");}});
    const heroImg=document.getElementById("fs-hero-img");if(heroImg){if(ff){heroImg.style.filter=ff;heroImg.setAttribute("data-bike-paint",pid);}else{heroImg.style.removeProperty("filter");heroImg.removeAttribute("data-bike-paint");}}
    const cur=document.getElementById("bp-pick-cur");if(cur)cur.textContent=bikePaintLabelOf(pid);
    document.querySelectorAll("#bp-sws [data-bp-id]").forEach((b)=>{const on=b.getAttribute("data-bp-id")===pid;b.classList.toggle("on",on);b.setAttribute("aria-checked",on?"true":"false");});
    const custom=document.querySelector("#bp-sws .bp-sw-custom");if(custom)custom.classList.toggle("on",/^bp_c_/.test(pid));
    const inp=document.getElementById("bp-color");if(inp){const hx=bikePaintHexOf(pid);if(hx)inp.value=hx;}
    const chip=document.getElementById("bp-hero-chip");if(chip){chip.setAttribute("data-bike-paint",pid);chip.classList.toggle("on",pid!=="bp_stock");chip.innerHTML=`<i aria-hidden="true"${pid!=="bp_stock"?` style="--bp-sw:${esc(bikePaintHexOf(pid))}"`:""}></i>${esc(bikePaintShortOf(pid))}`;}
  }catch(e){}
}
function setBikePaint(id){
  const pid=bikePaintNormId(id);
  try{E.equipped=E.equipped&&typeof E.equipped==="object"?E.equipped:{...DEFAULT_EQUIPPED};E.equipped.bikePaint=pid;if(pid!=="bp_stock")bpEnsureFilter(pid);persist();}catch(e){}
  try{if(document.documentElement)document.documentElement.dataset.bikePaint=pid;}catch(e){}
  try{applyEquipped();}catch(e){}
  try{if(window.__mxmAvatar&&typeof window.__mxmAvatar.refresh==="function")window.__mxmAvatar.refresh();}catch(e){}
  try{const host=$("#econ-profile-host");if(host&&miniProfileData&&miniProfileData.isMe){const pv=miniProfileData;miniProfileData=publicProfileFromLocal();try{miniProfileData.visits=pv.visits;miniProfileData.guestbook=pv.guestbook;miniProfileData.mood=pv.mood;miniProfileData.pinMeta=pv.pinMeta;}catch(e){}renderMiniProfile();}}catch(e){}
  try{ctx.onChange&&ctx.onChange();}catch(e){}
  return{ok:true,id:pid,label:bikePaintLabelOf(pid)};
}
function bpPickerHTML(){
  if(mkIsCarMode())return ""; 
  const cur=bikePaintIdNow();const curHex=bikePaintHexOf(cur);
  const sws=BIKE_PAINTS.map((p)=>`<button class="bp-sw${p.id===cur?" on":""}" type="button" role="radio" aria-checked="${p.id===cur?"true":"false"}" data-bp-id="${esc(p.id)}" aria-label="도색 ${esc(p.label)}" title="${esc(p.label)}"><i class="bp-dot"${p.hex?` style="--sw:${esc(p.hex)}"`:""} aria-hidden="true"></i></button>`).join("");
  const customOn=/^bp_c_/.test(cur);
  return `<div class="bp-pick" id="bp-pick" role="radiogroup" aria-label="도색 컬러 — 바이크 색상 선택">
    <div class="bp-pick-hd"><span class="bp-pick-ttl">도색 컬러</span><b class="bp-pick-cur" id="bp-pick-cur">${esc(bikePaintLabelOf(cur))}</b></div>
    <div class="bp-sws" id="bp-sws">${sws}<label class="bp-sw bp-sw-custom${customOn?" on":""}" title="직접 색 고르기"><input class="bp-color" id="bp-color" type="color" value="${esc(curHex||"#D4212C")}" aria-label="직접 색 고르기"><i class="bp-dot bp-dot-custom" aria-hidden="true"></i></label></div>
  </div>`;
}
function bpHeroChipHTML(pid){
  const id=bikePaintNormId(pid);const on=id!=="bp_stock";
  return `<span class="bp-hero-chip${on?" on":""}" id="bp-hero-chip" data-bike-paint="${esc(id)}" aria-label="도색 컬러 ${esc(bikePaintLabelOf(id))}"><i aria-hidden="true"${on?` style="--bp-sw:${esc(bikePaintHexOf(id))}"`:""}></i>${esc(bikePaintShortOf(id))}</span>`;
}
function fsModStageHTML(){
  const sh=mkShownItem();const eq4=mkEquipped();const ld=mkLoadout();
  const previewing=mkPreviewing();
  const owned=sh?isOwned(sh):false;const price=sh?(+sh.price||0):0;
  const modOn=avaMode()==="modular";
  const nm=sh?String(sh.name||""):"표시할 아이템이 없어요";
  const th=tierThemeOf(sh?sh.rarity:"common")||tierThemeOf("common");const color=th.color||"#FFC53D";
  const stTxt=previewing?"미리보기 중":(modOn?"지도에 바로 표시 중":"완성 세트 표시 중 · 맥시미 조합은 미착용");
  const stCls=previewing?"preview":"on";
  let bar="";
  if(previewing&&owned){bar=`<button class="fs-undo" type="button" data-fs-act="undo">${FS_ICON.undo}원래대로</button><button class="fs-cta gold" type="button" data-fs-act="equip">${FS_ICON.pin}지도에 장착</button>`;}
  else if(previewing){bar=`<button class="fs-undo" type="button" data-fs-act="undo">${FS_ICON.undo}원래대로</button><button class="fs-cta gold" type="button" data-fs-act="buy">${FS_ICON.coin}${fmtInt(price)} RPM 구매</button>`;}
  else if(modOn){bar=`<button class="fs-undo fs-rand" type="button" data-fs-act="random">랜덤 조합</button><button class="fs-cta idle" type="button" aria-disabled="true">${FS_ICON.check}장착 중</button>`;}
  else{bar=`<button class="fs-undo fs-rand" type="button" data-fs-act="random">랜덤 조합</button><button class="fs-cta gold" type="button" data-fs-act="use-mod">${FS_ICON.pin}지도에 표시</button>`;}
  const _bpId=bikePaintIdNow();const _bpChip=mkIsCarMode()?"":bpHeroChipHTML(_bpId);
  const stack=(window.ModularAvatar&&window.ModularAvatar.stackHTML)?window.ModularAvatar.stackHTML(ld):"";
  return `<section class="fs-stage fs-mod-stage" id="fs-stage" data-fs-preview="${previewing?1:0}" data-mk-loadout="${esc(mkKey(ld))}" data-avatar-mode="${modOn?"modular":"figurine"}" data-bike-paint="${esc(_bpId)}" data-vehicle-type="${esc(mkVehicleType())}" data-car-head="${mkIsCarMode()?1:0}" style="--rar:${color};--rar-glow:${fsRgba(color,.17)};--rar-soft:${fsRgba(color,.20)};--rar-ring:${fsRgba(color,.36)}" aria-label="맥시미 조합 무대">
    <span class="fs-dots" aria-hidden="true"></span>
    <header class="fs-topbar">
      <div class="fs-brand"><span class="fs-eyebrow">MAXIMUM RIDER</span><h1 class="fs-title">맥시미샵</h1></div>
      <div class="fs-topactions">
        <div class="fs-wallets" id="fs-wallets"><button class="fs-wallet fs-cap fs-cap-max" type="button" id="fs-wallet-max" data-fs-max="1" aria-label="MAX ${fmtInt(E.max)} — 탭하면 MAX 전환 열기"><i class="fs-coin max" aria-hidden="true"></i><span class="fs-wunit">MAX</span><b class="fs-wnum" id="fs-max">${fmtInt(E.max)}</b></button><button class="fs-wallet fs-cap fs-cap-rpm" type="button" id="fs-wallet" data-fs-max="1" aria-label="RPM ${fmtInt(E.rpm)} — 탭하면 MAX 전환 열기"><i class="fs-coin" aria-hidden="true"></i><span class="fs-wunit">RPM</span><b class="fs-wnum" id="fs-rpm">${fmtInt(E.rpm)}</b></button></div>
        <button class="fs-close" type="button" data-close aria-label="맥시미샵 닫기 — 이 창 닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></button>
      </div>
    </header>
    <div class="fs-hero fs-mod-herowrap" aria-live="polite"><i class="fs-floor" aria-hidden="true"></i><i class="fs-floor-ring" aria-hidden="true"></i><div class="fs-mod-hero" id="fs-mod-hero">${stack}</div></div>
    <div class="fs-hero-name" id="fs-hero-name">${_bpChip}${esc(nm)}</div>
    <div class="fs-hero-sub" id="fs-hero-sub"><i class="fs-sdot ${stCls}" id="fs-hero-dot"></i><span id="fs-hero-status">${stTxt}</span></div>
    <div class="fs-actionbar" id="fs-actionbar">${bar}</div>
  </section>`;
}
function fsModListHTML(){
  const allList=mkSlotItems(fsMslot);const list=fsApplySort(allList);const eq4=mkEquipped();
  const _bpGridF=(fsMslot==="bike")?bpLayerFilter(bikePaintIdNow()):"";
  const _car=mkIsCarMode();
  const chips=MK_SLOT_DEFS.filter((sd)=>!_car||MK_CAR_SLOTS.indexOf(sd.k)>=0).map((sd)=>`<button class="fs-chip${fsMslot===sd.k?" on":""}" type="button" role="tab" aria-selected="${fsMslot===sd.k}" data-fs-mslot="${sd.k}">${esc(sd.k==="bike"&&_car?"차량":sd.l)}</button>`).join("");
  const grid=list.map((c)=>{const cOwned=isOwned(c);const cEq=eq4[fsMslot]===c.id;const cSel=(fsPreview===c.id)||(!fsPreview&&cEq);const cth=tierThemeOf(c.rarity);const cc=cth.color||"#FFC53D";const tk=tierKeyOf(c.rarity);let line="";if(cEq)line=`<span class="fs-ln equipped-on">${FS_ICON.check}장착 중</span>`;else if(cOwned)line=`<span class="fs-ln owned">보유</span>`;else line=`<span class="fs-ln price">${FS_ICON.coin}${fmtInt(+c.price||0)} RPM</span>`;return `<button class="fs-card${cSel?" sel":""}${cEq?" equipped":""}${cOwned?" owned":""}" type="button" data-fs-card="${esc(c.id)}" data-tier="${esc(tk)}" aria-label="${esc(c.name)}" style="--rar:${cc};--rar-soft:${fsRgba(cc,.16)};--rar-ring:${fsRgba(cc,.34)}"><span class="fs-art"><img src="${esc(mkThumbURL(c.id))}" alt="" width="220" height="220" loading="lazy" decoding="async" draggable="false"${(fsMslot==="bike")?` data-bp-slot="bike"${_bpGridF?` data-mk-paint="${esc(bikePaintIdNow())}" style="filter:${_bpGridF} drop-shadow(0 6px 6px rgba(0,0,0,.35))"`:""}`:""}></span><span class="fs-rar" data-tier="${esc(tk)}" aria-label="등급 ${esc(cth.label||"일반")}">${esc(cth.label||"")}</span><span class="fs-nm">${esc(c.name)}</span>${line}</button>`;}).join("");
  const ribbon=`<div class="fs-chips" id="fs-chips" role="tablist" aria-label="슬롯">${chips}</div><i class="fs-fsep" aria-hidden="true"></i><span class="fs-flbl" aria-hidden="true">정렬</span>${fsSortChipsHTML()}`;
  return `<section class="fs-list fs-mod-list" aria-label="맥시미 조합 목록"><div class="fs-grab" aria-hidden="true"></div>${fsMainTabsHTML("mod")}
    ${bpPickerHTML()}
    <div class="fs-filterbar" id="fs-filterbar"><div class="fs-fscroll" id="fs-fscroll" role="group" aria-label="슬롯 · 정렬">${ribbon}</div></div>
    <div class="fs-modinfo" id="fs-modinfo">${fsSort==="owned"?"보유만 · ":""}${mkIsCarMode()?"차량":"맥시미 조합"} ${list.length}종 · 탭 → 미리보기 · 보유는 1탭 장착</div>
    <div class="fs-grid" id="fs-grid" data-fs-count="${list.length}">${fsEquipEntryHTML()}${mkRepriceBannerHTML()}${grid}</div></section>`;
}

 
function mkRepriceBannerHTML(){try{if(!ECON_MODULAR_FLAGS.repriceNotice)return "";if(lsScopeGet(MK_REPRICE_NOTICE.key)==="1")return "";return `<div class="fs-reprice-note" id="fs-reprice-note" role="status"><span class="fs-rpn-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l6 4V6l-6 4H4Z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg></span><span class="fs-rpn-tx">${esc(MK_REPRICE_NOTICE.banner)}</span><button type="button" class="fs-reprice-ok" data-fs-act="reprice-ok" aria-label="가격 개편 안내 닫기">확인</button></div>`;}catch(e){return "";}}
function fsRgba(hex,a){try{const v=String(hex||"").replace("#","");if(v.length<6)return `rgba(255,197,61,${a})`;const r=parseInt(v.slice(0,2),16),g=parseInt(v.slice(2,4),16),b=parseInt(v.slice(4,6),16);return `rgba(${r},${g},${b},${a})`;}catch(e){return `rgba(255,197,61,${a})`;}}
function fsModeOf(){try{const D=window.DualMode77;return (D&&D.mode)?D.mode():"casual";}catch(e){return "casual";}}
function fsPresetOf(){try{const D=window.DualMode77;if(D&&D.presetOf)return D.presetOf(fsModeOf())||{};}catch(e){}return {};}
function fsFigList(){return figAll().map((it)=>Object.assign({},it,{fsKind:"fig"}));}
function fsGearList(slot){const T=(typeof TOURING_197!=="undefined"&&TOURING_197)?TOURING_197:{items:[],delivery:[]};const out=[];try{if(slot==="bike"){for(const it of (T.items||[]))if(it&&it.slot==="bike")out.push(Object.assign({},it,{fsKind:"gear",fsSlot:"bike",fsMode:"casual"}));for(const it of (T.delivery||[]))if(it&&it.category==="scooter")out.push(Object.assign({},it,{fsKind:"gear",fsSlot:"bike",fsMode:"delivery"}));}else{for(const it of (T.items||[]))if(it&&it.slot===slot)out.push(Object.assign({},it,{fsKind:"gear",fsSlot:slot,fsMode:"casual"}));}}catch(e){}const cur=fsModeOf();out.sort((a,b)=>(b.fsMode===cur?1:0)-(a.fsMode===cur?1:0));return out;}
function fsSlotItems(slot){if(slot==="fig"||slot==="closet"){let list=fsFigList();if(slot==="closet")list=list.filter((f)=>isOwned(f));return list;}return fsGearList(slot);}
function fsEquippedId(slot){try{if(slot==="fig"||slot==="closet")return figEquippedId();const p=fsPresetOf();const it=(p&&p.items)||{};return String(it[FS_GEAR_SLOT[slot]]||"");}catch(e){return "";}}
function fsOwned(it){try{if(!it)return false;if(it.fsKind==="gear")return true;return isOwned(it);}catch(e){return false;}}
function fsItemName(it){if(!it)return "";return it.fsKind==="gear"?String(it.label||""):String(it.name||"");}
function fsItemRarity(it){try{if(!it)return "common";return String(it.fsKind==="gear"?(it.grade||"common"):(it.rarity||"common")).toLowerCase();}catch(e){return "common";}}
 
const FS_GEAR_PART_ART={helm_open_black:"assets/parts_v1/helm_open_black.webp",outfit_techwear_shell:"assets/parts_128/wave2/outfit_techwear_shell.webp",box_matte_black_100l:"assets/parts_v1/box_matte_black_100l.webp",shoes_work_boots:"assets/parts_128/wave2/shoes_work_boots.webp"};
function fsSpriteURL(it){if(!it)return "";const id=String(it.id||"");if(it.fsPseudo&&FS_GEAR_PART_ART[id])return FS_GEAR_PART_ART[id];if(it.views&&it.views.side)return it.views.side;return "assets/map_avatars/"+id+"_side.webp";}
function mrFsImgErr(img){try{if(!img)return;if(img.dataset&&img.dataset.fbDone!=="1"){const fb=img.getAttribute("data-fb")||"";img.dataset.fbDone="1";if(fb&&fb!==img.getAttribute("src")){img.src=fb;return;}}img.style.visibility="hidden";img.dataset.hidden="1";}catch(e){}}try{if(typeof window!=="undefined")window.mrFsImgErr=mrFsImgErr;}catch(e){}
function fsFallbackURL(it){try{if(!it)return "";if(it.fsKind==="fig")return figThumbURL(it.id);return it.lobby||fsSpriteURL(it);}catch(e){return "";}}
function fsPseudoDefault(slot){try{if(slot==="fig"||slot==="closet")return null;const eq=fsEquippedId(slot);if(!eq)return null;const lab=slot==="bike"?(fsModeOf()==="delivery"?"기본 스쿠터":"기본 투어링 세트"):(slot==="helmet"?"기본 헬멧":"기본 수트");return {id:eq,fsKind:"gear",fsSlot:slot,fsPseudo:true,label:lab,subtitle:"기본 2.5D 세트",grade:"common",gradeLabel:"일반",lobby:FS_GEAR_PART_ART[eq]||""};}catch(e){return null;}}
function fsShownItem(){try{const list=fsSlotItems(fsSlot);if(fsPreview){const p=list.find((x)=>x.id===fsPreview);if(p)return p;}const eq=fsEquippedId(fsSlot);const e=list.find((x)=>x.id===eq);if(e)return e;const pd=fsPseudoDefault(fsSlot);if(pd)return pd;return list.length?list[0]:null;}catch(e){return null;}}
function fsFiltered(){try{let list=fsSlotItems(fsSlot);const tab=(fsMain==="deco")?"all":fsTab;if(tab==="limited")list=list.filter((it)=>it.fsKind==="fig"&&it.limitedTag);else if(tab==="mine")list=list.filter((it)=>fsOwned(it));if(fsSlot==="fig"||fsSlot==="closet"){if(fsGender==="male")list=list.filter((it)=>it.genderLabel==="남");else if(fsGender==="female")list=list.filter((it)=>it.genderLabel==="여");}return fsApplySort(list);}catch(e){return [];}}
function fsFilterList(){let list=fsSlotItems(fsSlot);const tab=(fsMain==="deco")?"all":fsTab;if(tab==="limited")list=list.filter((it)=>it.fsKind==="fig"&&it.limitedTag);else if(tab==="mine")list=list.filter((it)=>fsOwned(it));if(fsSlot==="fig"||fsSlot==="closet"){if(fsGender==="male")list=list.filter((it)=>it.genderLabel==="남");else if(fsGender==="female")list=list.filter((it)=>it.genderLabel==="여");}return fsApplySort(list);}
function fsStageHTML(){
  const sh=fsShownItem();const eq=fsEquippedId(fsSlot);
  const _bpStageF=bpFigFilter(bikePaintIdNow());
  const previewing=!!(sh&&!sh.fsPseudo&&sh.id!==eq);
  const owned=sh?fsOwned(sh):false;
  const th=tierThemeOf(fsItemRarity(sh||{}))||tierThemeOf("common");
  const color=th.color||"#FFC53D";
  const nm=sh?fsItemName(sh):"표시할 아이템이 없어요";
  const price=sh?(+sh.price||0):0;
  let bar="";
  if(!sh){bar=`<button class="fs-cta idle" type="button" aria-disabled="true">${FS_ICON.check}장착 중</button>`;}
  else if(!previewing){bar=(avaMode()==="modular"&&sh&&!sh.fsPseudo)?`<button class="fs-cta gold" type="button" data-fs-act="equip">${FS_ICON.pin}지도에 표시</button>`:`<button class="fs-cta idle" type="button" aria-disabled="true">${FS_ICON.check}장착 중</button>`;}
  else if(owned){bar=`<button class="fs-undo" type="button" data-fs-act="undo">${FS_ICON.undo}원래대로</button><button class="fs-cta gold" type="button" data-fs-act="equip">${FS_ICON.pin}지도에 장착</button>`;}
  else{bar=`<button class="fs-undo" type="button" data-fs-act="undo">${FS_ICON.undo}원래대로</button><button class="fs-cta gold" type="button" data-fs-act="buy">${FS_ICON.coin}${fmtInt(price)} RPM 구매</button>`;}
  const stCls=previewing?"preview":"equipped";
  return `<section class="fs-stage" id="fs-stage" data-fs-preview="${previewing?1:0}" style="--rar:${color};--rar-glow:${fsRgba(color,.17)};--rar-soft:${fsRgba(color,.20)};--rar-ring:${fsRgba(color,.36)}" aria-label="피팅룸 무대">
    <span class="fs-dots" aria-hidden="true"></span>
    <header class="fs-topbar">
      <div class="fs-brand"><span class="fs-eyebrow">MAXIMUM RIDER</span><h1 class="fs-title">맥시미샵</h1></div>
      <div class="fs-topactions">
        <div class="fs-wallets" id="fs-wallets"><button class="fs-wallet fs-cap fs-cap-max" type="button" id="fs-wallet-max" data-fs-max="1" aria-label="MAX ${fmtInt(E.max)} — 탭하면 MAX 전환 열기"><i class="fs-coin max" aria-hidden="true"></i><span class="fs-wunit">MAX</span><b class="fs-wnum" id="fs-max">${fmtInt(E.max)}</b></button><button class="fs-wallet fs-cap fs-cap-rpm" type="button" id="fs-wallet" data-fs-max="1" aria-label="RPM ${fmtInt(E.rpm)} — 탭하면 MAX 전환 열기"><i class="fs-coin" aria-hidden="true"></i><span class="fs-wunit">RPM</span><b class="fs-wnum" id="fs-rpm">${fmtInt(E.rpm)}</b></button></div>
        <button class="fs-close" type="button" data-close aria-label="맥시미샵 닫기 — 이 창 닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></button>
      </div>
    </header>
    <div class="fs-hero" aria-live="polite"><i class="fs-floor" aria-hidden="true"></i><i class="fs-floor-ring" aria-hidden="true"></i><img class="fs-hero-img" id="fs-hero-img" src="${esc(sh?fsSpriteURL(sh):"")}" alt="" data-fb="${esc(sh?fsFallbackURL(sh):"")}" onerror="mrFsImgErr(this)"${_bpStageF?` data-bike-paint="${esc(bikePaintIdNow())}" style="filter:${_bpStageF}"`:""}></div>
    <div class="fs-hero-name" id="fs-hero-name">${esc(nm)}</div>
    <div class="fs-hero-sub" id="fs-hero-sub"><i class="fs-sdot ${stCls==="preview"?"preview":"on"}" id="fs-hero-dot"></i><span id="fs-hero-status">${previewing?"미리보기 중":(avaMode()==="modular"?"완성 세트 · 지금은 맥시미 조합 표시 중":"지도에 바로 표시 중")}</span></div>
    <div class="fs-actionbar" id="fs-actionbar">${bar}</div>
  </section>`;
}
function fsListHTML(){
  const list=fsFilterList();const sh=fsShownItem();const eq=fsEquippedId(fsSlot);
  const chips=FS_SLOT_DEFS.map((sd)=>(sd.sep?'<i class="fs-chip-sep" aria-hidden="true"></i>':"")+`<button class="fs-chip${fsSlot===sd.k?" on":""}" type="button" role="tab" aria-selected="${fsSlot===sd.k}" data-fs-slot="${sd.k}">${esc(sd.l)}</button>`).join("");
  const tabs=[["all","전체"],["limited","시즌한정"]].map(([k,lb])=>`<button class="fs-tab${fsTab===k?" on":""}" type="button" role="tab" aria-selected="${fsTab===k}" data-fs-tab="${k}">${lb}</button>`).join("");
  const showGender=(fsSlot==="fig"||fsSlot==="closet");
  const gfilter=showGender?[["all","전체"],["male","남"],["female","여"]].map(([k,lb])=>`<button class="fs-gf${fsGender===k?" on":""}" type="button" role="tab" aria-selected="${fsGender===k}" data-fs-gender="${k}">${lb}</button>`).join(""):"";
  let grid="";
  if(!list.length){grid=`<div class="fs-empty">${fsTab==="limited"?"이 슬롯에는 시즌 한정이 없어요":(fsSort==="owned"?"보유한 맥시미가 아직 없어요 — 보유만을 끄고 전체에서 만나 보세요":(fsTab==="mine"?"아직 보유한 맥시미가 없어요 — 전체에서 첫 맥시미를 만나 보세요":"표시할 아이템이 없어요"))}</div>`;}
  else{grid=list.map((c)=>{const cOwned=fsOwned(c);const cEq=(c.id===eq);const cSel=!!(sh&&sh.id===c.id&&!sh.fsPseudo||sh&&sh.id===c.id&&cEq);const cth=tierThemeOf(fsItemRarity(c));const cc=cth.color||"#FFC53D";const tk=tierKeyOf(fsItemRarity(c));let line="";if(cEq)line=`<span class="fs-ln equipped-on">${FS_ICON.check}장착 중</span>`;else if(cOwned)line=`<span class="fs-ln owned">보유</span>`;else line=`<span class="fs-ln price">${FS_ICON.coin}${fmtInt(+c.price||0)} RPM</span>`;return `<button class="fs-card${cSel?" sel":""}${cEq?" equipped":""}${cOwned?" owned":""}" type="button" data-fs-card="${esc(c.id)}" data-tier="${esc(tk)}" aria-label="${esc(fsItemName(c))}" style="--rar:${cc};--rar-soft:${fsRgba(cc,.16)};--rar-ring:${fsRgba(cc,.34)}"><span class="fs-art"><img src="${esc(fsSpriteURL(c))}" alt="" loading="lazy" decoding="async" draggable="false" data-fb="${esc(fsFallbackURL(c))}" onerror="mrFsImgErr(this)"></span><span class="fs-rar" data-tier="${esc(tk)}" aria-label="등급 ${esc(cth.label||"일반")}">${esc(cth.label||"")}</span><span class="fs-nm">${esc(fsItemName(c))}</span>${line}</button>`;}).join("");}
  const ribbon=`<div class="fs-chips" id="fs-chips" role="tablist" aria-label="슬롯">${chips}</div><i class="fs-fsep" aria-hidden="true"></i><span class="fs-flbl" aria-hidden="true">기간</span><div class="fs-tabs" id="fs-tabs" role="tablist" aria-label="기간 필터">${tabs}</div>${showGender?`<i class="fs-fsep" aria-hidden="true"></i><span class="fs-flbl" aria-hidden="true">성별</span><div class="fs-gfilter" id="fs-gfilter" role="tablist" aria-label="성별">${gfilter}</div>`:""}<i class="fs-fsep" aria-hidden="true"></i><span class="fs-flbl" aria-hidden="true">정렬</span>${fsSortChipsHTML()}`;
  return `<section class="fs-list" aria-label="완성 세트 목록"><div class="fs-grab" aria-hidden="true"></div>${fsMainTabsHTML("fig")}
    <div class="fs-filterbar" id="fs-filterbar"><div class="fs-fscroll" id="fs-fscroll" role="group" aria-label="필터 · 정렬">${ribbon}</div></div>
    <div class="fs-grid" id="fs-grid" data-fs-count="${list.length}">${fsEquipEntryHTML()}${grid}</div></section>`;
}
 
function fsDecoStageHTML(){
  return `<section class="fs-stage fs-deco-stage" id="fs-stage" aria-label="맥시미샵 테마">
    <header class="fs-topbar">
      <div class="fs-brand"><span class="fs-eyebrow">MAXIMUM RIDER</span><h1 class="fs-title">맥시미샵</h1></div>
      <div class="fs-topactions">
        <div class="fs-wallets" id="fs-wallets"><button class="fs-wallet fs-cap fs-cap-max" type="button" id="fs-wallet-max" data-fs-max="1" aria-label="MAX ${fmtInt(E.max)} — 탭하면 MAX 전환 열기"><i class="fs-coin max" aria-hidden="true"></i><span class="fs-wunit">MAX</span><b class="fs-wnum" id="fs-max">${fmtInt(E.max)}</b></button><button class="fs-wallet fs-cap fs-cap-rpm" type="button" id="fs-wallet" data-fs-max="1" aria-label="RPM ${fmtInt(E.rpm)} — 탭하면 MAX 전환 열기"><i class="fs-coin" aria-hidden="true"></i><span class="fs-wunit">RPM</span><b class="fs-wnum" id="fs-rpm">${fmtInt(E.rpm)}</b></button></div>
        <button class="fs-close" type="button" data-close aria-label="맥시미샵 닫기 — 이 창 닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></button>
      </div>
    </header>
  </section>`;
}
function fsDecoHTML(){
  const tkey=(shopType==="fx")?"fx":((shopType==="title")?"title":"set");
  const items=filteredShopItems();
  const rarityChips=[{key:"all",label:"전체"}].concat(FIG_RARITY_ORDER.map((k)=>({key:k,label:(ECON_RARITY[k]||{}).label||k})));
  const chips=[{key:"set",label:"테마 패키지"},{key:"title",label:"칭호"},{key:"fx",label:"바닥 불꽃"}];
  const activeKey=tkey;
  const titleSplit=shopView!=="owned"&&tkey==="title";
  const buyTitles=titleSplit?items.filter((it)=>isShopBuyableTitle(it)):[];
  const achTitles=titleSplit?items.filter((it)=>isShopHonorTitle(it)):[];
  const _noItem=`<div class="es-empty">${shopView==="owned"?(tkey==="title"?"아직 보유한 칭호가 없어요 — 전체에서 첫 칭호를 만나 보세요.":(tkey==="fx"?"아직 보유한 바닥 불꽃 이펙트가 없어요 — 전체에서 첫 불꽃을 만나 보세요.":"아직 보유한 테마 패키지가 없어요 — 전체에서 첫 테마를 만나 보세요.")):(tkey==="title"?"조건에 맞는 칭호가 없어요 — 등급 필터를 전체로 바꿔 보세요.":(tkey==="fx"?"조건에 맞는 바닥 불꽃 이펙트가 없어요 — 등급 필터를 전체로 바꿔 보세요.":"조건에 맞는 테마 패키지가 없어요 — 등급 필터를 전체로 바꿔 보세요."))}</div>`;
  const _cnt=shopView==="owned"?`보유·장착 ${tkey==="title"?"칭호":(tkey==="fx"?"바닥 불꽃":"테마 패키지")} ${items.length}개`:(titleSplit?`구매 가능 ${buyTitles.length}종 · 업적 해금 ${achTitles.length}종`:(tkey==="fx"?`바퀴 접지면 바닥 불꽃 이펙트 ${items.length}종 · 색 6계열 × 화려함 4단계`:(setLineupView==="part"?`테마 단품 부위 ${items.length}종 · 프레임·말풍선·지도 핀·네임카드 각각 구매`:`등급별 테마 세트 ${items.length}종 · LV.1~10 라인업 · 4곳 동시 변신`)));
  const _gridMain=(tkey==="set")?`<div class="sl-root" id="es-grid">${items.length?sdLineupSectionsHTML(items,setLineupView):_noItem}</div>`:`<div class="es-grid es-grid-aaa${tkey==="fx"?" fs-gf-grid":""}" id="es-grid">${items.length?items.map(shopCardHTML).join(""):_noItem}</div>`;
  const _gridTitle=`<div class="es-subhead" id="es-sub-buy"><b>구매 가능 칭호</b><small>RPM으로 바로 구매 · ${buyTitles.length}종</small></div><div class="es-grid es-grid-aaa" id="es-grid">${buyTitles.length?buyTitles.map(shopCardHTML).join(""):`<div class="es-empty">조건에 맞는 구매 칭호가 없어요.</div>`}</div><div class="es-subhead" id="es-sub-ach"><b>업적 해금 칭호</b><small>돈으로 살 수 없는 명예 칭호 · 달성 시 자동 해금 · ${achTitles.length}종</small></div><div class="es-grid es-grid-aaa" id="es-grid-ach">${achTitles.length?achTitles.map(shopCardHTML).join(""):`<div class="es-empty">조건에 맞는 업적 칭호가 없어요.</div>`}</div>`;
  return `<div class="fs-deco" id="fs-deco" data-es-kind="${tkey}">
      ${fsMainTabsHTML("deco")}
      ${fsEquipEntryHTML()}
      <div class="fx-attend-row">${checkinBoardHTML()}</div>
      <div class="es-viewseg" id="es-view-seg" role="tablist" aria-label="테마 패키지 · 칭호 전체 · 보유함"><button class="es-viewbtn${shopView==="all"?" on":""}" type="button" role="tab" data-es-view="all" aria-selected="${shopView==="all"}">전체</button><button class="es-viewbtn${shopView==="owned"?" on":""}" type="button" role="tab" data-es-view="owned" aria-selected="${shopView==="owned"}">보유함</button></div>
      <div class="chip-wrap es-cats es-cats-goldscroll" id="es-type-chips" role="tablist" aria-label="꾸미기 분류 — 테마 패키지 · 칭호 · 바닥 불꽃">${chips.map((c)=>`<button class="es-cat${activeKey===c.key?" on":""}" type="button" role="tab" aria-selected="${activeKey===c.key}" data-es-type="${c.key}">${esc(c.label)}</button>`).join("")}</div>
      ${tkey==="set"?`<div class="sl-seg" id="es-lineup-seg" role="tablist" aria-label="테마 패키지 라인업 — 세트 패키지 · 단품 부위"><button class="sl-segbtn${setLineupView==="set"?" on":""}" type="button" role="tab" aria-selected="${setLineupView==="set"}" data-set-lineup="set">세트 패키지</button><button class="sl-segbtn${setLineupView==="part"?" on":""}" type="button" role="tab" aria-selected="${setLineupView==="part"}" data-set-lineup="part">단품 부위</button></div>`:""}
      <div class="es-rars" id="es-rarity-chips" aria-label="등급 필터 12단계">${rarityChips.map((c)=>`<button class="es-rar-t${shopRarity===c.key?" on":""}" type="button" data-es-rarity="${c.key}"${c.key!=="all"?` data-tier="${esc(c.key)}"`:""}>${esc(c.label)}</button>`).join("")}</div>
      <div class="es-count-line">${_cnt} · ${esc(shopSortLabelOf("deco"))}</div>${shopSortBarHTML("deco")}
      ${titleSplit?_gridTitle:_gridMain}</div>`;
}
function fsEquipGear(it){try{const D=window.DualMode77;if(!D||!it)return{ok:false,msg:"장착할 수 없어요"};const sm=FS_GEAR_SLOT[it.fsSlot||it.slot];if(!sm)return{ok:false,msg:"장착할 수 없는 슬롯이에요"};const cur=fsModeOf();let r=D.equip(sm,it.id,cur);if(r&&r.ok){try{D.refresh&&D.refresh();}catch(e){}return {ok:true,otherMode:false};}const om=cur==="delivery"?"casual":"delivery";r=D.equip(sm,it.id,om);if(r&&r.ok){try{D.refresh&&D.refresh();}catch(e){}return {ok:true,otherMode:true,otherModeName:om};}return{ok:false,msg:(r&&(r.msg||r.reason))||"장착에 실패했어요"};}catch(e){return{ok:false,msg:"장착에 실패했어요"};}}
 
let fsCollapsed=false;
function fsApplyScrollCollapse(sc){try{const root=document.getElementById("fs-root");if(!root)return;if(root.getAttribute("data-fs-cur-main")==="deco"){if(fsCollapsed){fsCollapsed=false;root.dataset.fsSc="0";}return;}const top=sc?sc.scrollTop:0;let next=fsCollapsed;if(!fsCollapsed&&top>36)next=true;else if(fsCollapsed&&top<=8)next=false;if(next!==fsCollapsed){fsCollapsed=next;root.dataset.fsSc=next?"1":"0";}}catch(e){}}
function fsBindScroll(sc){try{if(!sc||sc.dataset.fsScrollBound==="1")return;sc.dataset.fsScrollBound="1";sc.addEventListener("scroll",()=>{fsApplyScrollCollapse(sc);},{passive:true});fsApplyScrollCollapse(sc);}catch(e){}}
function renderShop(){const host=$("#econ-shop-host");if(!host)return;
  if(["mod","fig","deco"].indexOf(fsMain)<0)fsMain="mod";
  if(!FS_SLOT_DEFS.some((x)=>x.k===fsSlot))fsSlot="fig";
  if(fsMain==="fig"&&["all","limited","mine"].indexOf(fsTab)<0)fsTab="all";
  if(fsSlot!=="fig"&&fsSlot!=="closet")fsGender="all";
  if(!MK_SLOT_DEFS.some((x)=>x.k===fsMslot))fsMslot="bike";
  if(mkIsCarMode()&&MK_CAR_SLOTS.indexOf(fsMslot)<0)fsMslot="bike";
  if(fsMain==="deco")fsPreview=null;
  const pg0=host.querySelector("#fs-grid");const keepTop=pg0?pg0.scrollTop:0;const fb0=host.querySelector("#fs-fscroll");const keepL=fb0?fb0.scrollLeft:0;
  host.innerHTML=`<div class="fs-root" id="fs-root" data-fs-cur-main="${fsMain}" data-fs-cur-slot="${esc(fsSlot)}" data-fs-cur-tab="${esc(fsTab)}" data-fs-cur-mslot="${esc(fsMslot)}" data-fs-xl="${fsXL?"1":"0"}" data-fs-sc="${fsCollapsed?"1":"0"}" data-avatar-mode="${avaMode()}" data-vehicle-type="${esc(mkVehicleType())}">${fsMain==="mod"?fsModStageHTML():(fsMain==="deco"?fsDecoStageHTML():fsStageHTML())}${fsMain==="deco"?fsDecoHTML():(fsMain==="mod"?fsModListHTML():fsListHTML())}</div>`;
  const g=host.querySelector("#fs-grid");if(g&&keepTop>0)g.scrollTop=keepTop;const fb1=host.querySelector("#fs-fscroll");if(fb1&&keepL>0)fb1.scrollLeft=keepL;
  try{fsBindScroll(g);}catch(e){}
  try{const _sc=host.querySelector("#bp-sws");const _on=_sc?_sc.querySelector(".bp-sw.on"):null;if(_sc&&_on&&_sc.scrollWidth>_sc.clientWidth+2){_sc.scrollLeft=Math.max(0,_on.offsetLeft-_sc.clientWidth/2+_on.offsetWidth/2);}}catch(e){}
  if(fsMain==="mod")mkPreloadSlot();
  if(fsMain==="deco"){startSeasonRoll();startAcCdTimer();}else stopSeasonRoll();
}
 
const PARTS_V1={"base":"assets/parts_v1/base_clean.webp","dir":"assets/parts_v1/","canvas":[864,1152],"slots":[{"key":"bike_color","label":"바이크 색상","def":"화이트 세라믹","multi":false,"z":10,"o":["bike_gold_trim","bike_crimson_red","bike_deep_green","bike_orange","bike_pearl_white","bike_matte_gray","bike_mint","bike_skyblue"]},{"key":"outfit","label":"복장","def":"테크웨어 블랙","multi":false,"z":20,"o":["outfit_crimson_white","outfit_olive_cargo","outfit_summer_tank"]},{"key":"shoes","label":"신발","def":"블랙 스니커즈","multi":false,"z":25,"o":["shoes_clog_black_gold","shoes_clogs"]},{"key":"hair","label":"헤어","def":"숏컷 블랙","multi":false,"z":30,"o":["hair_twoblock_ash","hair_bob","hair_ponytail","hair_wavy_brown"]},{"key":"helmet","label":"헬멧","def":"없음","multi":false,"z":35,"o":["helm_carbon_matte","helm_full_black_gold","helm_retro_cream","helm_open_black"]},{"key":"box","label":"배달통","def":"없음","multi":false,"z":40,"o":["box_gold","box_black_soft","box_matte_black_100l","box_silver_alu"]},{"key":"face","label":"표정","def":"기본 미소","multi":false,"z":50,"o":["face_tired","face_cool","face_wink","face_smile"]},{"key":"accessory","label":"악세사리","def":"없음","multi":true,"z":55,"o":["acc_goggles","acc_winter_mitts"]}],"parts":{"bike_gold_trim":{"s":"bike_color","l":"옵시디언×골드 트림","g":"legend","gl":"레전드","r":6500,"c":[170,514,520,369],"z":10,"f":{}},"bike_crimson_red":{"s":"bike_color","l":"크림슨 레드","g":"rare","gl":"레어","r":780,"c":[170,514,520,369],"z":10,"f":{}},"bike_deep_green":{"s":"bike_color","l":"딥 그린","g":"rare","gl":"레어","r":650,"c":[170,514,520,369],"z":10,"f":{"recolor":true}},"bike_orange":{"s":"bike_color","l":"오렌지","g":"rare","gl":"레어","r":620,"c":[170,514,520,369],"z":10,"f":{"recolor":true}},"bike_pearl_white":{"s":"bike_color","l":"펄 화이트","g":"rare","gl":"레어","r":620,"c":[170,514,520,369],"z":10,"f":{"recolor":true}},"bike_matte_gray":{"s":"bike_color","l":"매트 그레이","g":"common","gl":"일반","r":200,"c":[170,514,520,369],"z":10,"f":{"recolor":true}},"bike_mint":{"s":"bike_color","l":"민트","g":"common","gl":"일반","r":180,"c":[170,514,520,369],"z":10,"f":{"recolor":true}},"bike_skyblue":{"s":"bike_color","l":"스카이 블루","g":"common","gl":"일반","r":180,"c":[170,514,520,369],"z":10,"f":{"recolor":true}},"outfit_crimson_white":{"s":"outfit","l":"임페리얼 크림슨·화이트","g":"unique","gl":"유니크","r":2200,"c":[308,414,272,392],"z":20,"f":{}},"outfit_olive_cargo":{"s":"outfit","l":"올리브 카고 유틸리티","g":"rare","gl":"레어","r":760,"c":[309,437,271,368],"z":20,"f":{}},"outfit_summer_tank":{"s":"outfit","l":"화이트 민소매·반바지","g":"common","gl":"일반","r":250,"c":[246,407,334,406],"z":20,"f":{"bareSkin":true,"fixed":"v2 — 어깨 뒤 자켓 잔상 0"}},"shoes_clog_black_gold":{"s":"shoes","l":"블랙×골드 프리미엄 클로그","g":"legend","gl":"레전드","r":6000,"c":[405,777,120,84],"z":25,"f":{"bareLegs":true}},"shoes_clogs":{"s":"shoes","l":"화이트 무지 구멍 클로그","g":"rare","gl":"레어","r":620,"c":[384,762,140,112],"z":25,"f":{"bareLegs":true}},"hair_twoblock_ash":{"s":"hair","l":"투블럭 애쉬","g":"rare","gl":"레어","r":700,"c":[294,113,350,324],"z":30,"f":{"helmetLocksHair":true,"visibleOutsideHelmet":false}},"hair_bob":{"s":"hair","l":"단발 보브","g":"rare","gl":"레어","r":650,"c":[294,114,359,386],"z":30,"f":{"helmetLocksHair":true,"visibleOutsideHelmet":true}},"hair_ponytail":{"s":"hair","l":"포니테일","g":"rare","gl":"레어","r":650,"c":[294,114,410,427],"z":30,"f":{"helmetLocksHair":true,"visibleOutsideHelmet":true}},"hair_wavy_brown":{"s":"hair","l":"사이드 웨이브 브라운","g":"rare","gl":"레어","r":650,"c":[294,114,350,326],"z":30,"f":{"helmetLocksHair":true,"visibleOutsideHelmet":false}},"helm_carbon_matte":{"s":"helmet","l":"카본 매트 풀페이스","g":"legend","gl":"레전드","r":5500,"c":[288,114,356,436],"z":35,"f":{"helmetLocksHair":true,"faceVisible":true}},"helm_full_black_gold":{"s":"helmet","l":"풀페이스 블랙×골드","g":"unique","gl":"유니크","r":2200,"c":[270,114,374,433],"z":35,"f":{"helmetLocksHair":true,"faceVisible":true}},"helm_retro_cream":{"s":"helmet","l":"레트로 크림 버블","g":"rare","gl":"레어","r":800,"c":[264,114,381,388],"z":35,"f":{"helmetLocksHair":true,"faceVisible":true}},"helm_open_black":{"s":"helmet","l":"오픈페이스 블랙","g":"rare","gl":"레어","r":650,"c":[277,114,369,388],"z":35,"f":{"helmetLocksHair":true,"faceVisible":true}},"box_gold":{"s":"box","l":"24K 골드 탑박스","g":"mythic","gl":"신화","r":15000,"c":[539,490,217,238],"z":40,"f":{}},"box_black_soft":{"s":"box","l":"블랙 110L 소프트 쿨러백","g":"legend","gl":"레전드","r":6000,"c":[384,406,333,310],"z":40,"f":{"outfitCompat":["outfit_summer_tank"],"fringeOnDarkOutfit":"여름 민소매(맨살) 복장 전용 최적화 — 어두운 복장 위에서는 팔·어깨 경계에 피부톤 1~2px 테두리(확대 시 보임, 1x에서는 거의 안 보임)"}},"box_matte_black_100l":{"s":"box","l":"매트 블랙 100L 탑박스","g":"legend","gl":"레전드","r":5000,"c":[536,472,233,267],"z":40,"f":{}},"box_silver_alu":{"s":"box","l":"실버 알루 85L","g":"unique","gl":"유니크","r":2000,"c":[542,492,223,243],"z":40,"f":{}},"face_tired":{"s":"face","l":"야간 다크서클","g":"common","gl":"일반","r":230,"c":[330,288,194,155],"z":50,"f":{"overHelmet":true}},"face_cool":{"s":"face","l":"쿨한 시크","g":"common","gl":"일반","r":220,"c":[328,288,197,155],"z":50,"f":{"overHelmet":true}},"face_wink":{"s":"face","l":"윙크","g":"common","gl":"일반","r":200,"c":[329,284,194,156],"z":50,"f":{"overHelmet":true}},"face_smile":{"s":"face","l":"활짝 웃음","g":"common","gl":"일반","r":180,"c":[333,283,188,189],"z":50,"f":{"overHelmet":true,"fullFaceCaveat":"풀페이스 헬멧에서 입꼬리 아래가 턱 가드 위로 살짝 겹침"}},"acc_goggles":{"s":"accessory","l":"미러 고글","g":"rare","gl":"레어","r":620,"c":[304,277,327,150],"z":55,"f":{"multi":true,"worksWithHair":true,"worksWithHelmet":true}},"acc_winter_mitts":{"s":"accessory","l":"방한 토시","g":"common","gl":"일반","r":240,"c":[216,499,336,153],"z":60,"f":{"multi":true,"universal":true}}}};


 
const LEGACY_CATEGORY = { acc_goggles: "얼굴", acc_winter_mitts: "핸들" };

 
const PARTS_V2 = (() => {
  const slot13 = PARTS_159.slots;
  const catOfSlot = {};
  for (const s of slot13) catOfSlot[s.key] = s.category;
  const parts = {};
  for (const pid of Object.keys(PARTS_V1.parts)) {
    const p = PARTS_V1.parts[pid];
    const order = (ECON_TIER_THEME[p.g] && ECON_TIER_THEME[p.g].order) || 1;
    parts[pid] = {
      s: p.s, l: p.l, g: p.g, gl: p.gl, r: p.r, c: p.c, z: p.z, f: p.f || {},
      asset: PARTS_V1.dir + pid + ".webp",
      pack: "existing_v1",
      cat: LEGACY_CATEGORY[pid] || catOfSlot[p.s] || "",
      tier: order,
      itemId: "part_" + pid,
      limited: false, limitedTag: null, seasonKey: null, source: "existing31",
    };
  }
  for (const pid of Object.keys(PARTS_159.parts)) {
    const p = PARTS_159.parts[pid];
    parts[pid] = Object.assign({}, p, { source: p.source || "new128" });
  }
  const slots = slot13.map((s) => ({
    key: s.key, label: s.label, def: s.def, multi: !!s.multi, z: s.z, o: s.o.slice(),
  }));
  return { base: PARTS_159.base, dir: PARTS_159.dir, canvas: PARTS_159.canvas, slots: slots, parts: parts };
})();

const PARTS_MAP = PARTS_V2.parts;
 
const PARTS_ORDER = Object.keys(PARTS_MAP).sort((a, b) => (PARTS_MAP[a].z - PARTS_MAP[b].z) || a.localeCompare(b));
 
const PARTS_INDEX = Object.fromEntries(Object.keys(PARTS_MAP).map((pid, i) => [pid, i]));
const PART_BUNDLES = PARTS_159.bundles;
const PART_BUNDLE_MAP = Object.fromEntries(PART_BUNDLES.map((b) => [b.id, b]));



function partsLayerHTML(pid, p) {
  const c = p.c;
  const src = p.asset || (PARTS_V1.dir + pid + ".webp");
  return `<img class="dr-layer" data-dr-layer="${esc(pid)}" data-src="${esc(src)}" alt="" width="${c[2]}" height="${c[3]}" style="left:${(c[0] / 864 * 100).toFixed(3)}%;top:${(c[1] / 1152 * 100).toFixed(3)}%;width:${(c[2] / 864 * 100).toFixed(3)}%;height:${(c[3] / 1152 * 100).toFixed(3)}%" loading="lazy" decoding="async" draggable="false">`;
}

 
function partsCategoryOf(pid) {
  const p = PARTS_MAP[pid];
  return p ? p.cat : "";
}


const PARTS_SLOTS_LS="rider_parts_slots_v1";
const PARTS_SLOT_META=[{key:"bike",label:"바이크",count:"19종 · 61컬러",def:"스탠다드 스쿠터"},{key:"helmet",label:"헬멧",count:"8종 · 46컬러 · 바이저 8",def:"클래식 하프"},{key:"box",label:"배달통",count:"10종 · 52컬러",def:"데일리 백 32"},{key:"outfitDecal",label:"의상 · 데칼",count:"10등급 스타일",def:"맥시멈 블랙 스타일"}];
function partsSlotsNow(){let o={};try{o=JSON.parse(lsScopeGet(PARTS_SLOTS_LS)||"{}")||{};}catch(e){o={};}return o;}
function partsSlotLineHTML(){const cur=partsSlotsNow();return PARTS_SLOT_META.map((s)=>{const v=String(cur[s.key]||s.def).slice(0,24);return `<span class="fgd-part" data-parts-slot="${s.key}"><i>${esc(s.label)}</i><b>${esc(v)}</b><small>${esc(s.count)}</small></span>`;}).join("");}
 
function openFigurineDetail(itemId){const it=figItem(itemId);if(!it)return null;const rar=ECON_RARITY[it.rarity]||ECON_RARITY.common;const owned=isOwned(it),eqd=figEquippedId()===it.id;const btnTxt=eqd?"장착 중":owned?"장착하기":(it.default?"무료로 장착":`구매 · 장착 (${fmtInt(it.price)} RPM)`);const btnAct=eqd?"equipped":(owned||it.default)?"equip":"buy";const priceTxt=it.default?"기본 무료":`${fmtInt(it.price)} RPM`;const nm=myName();openSheet({title:"3D 피규어",desc:"",sheetClass:"sheet-figdetail",body:`<div class="fgd ${tierClassOf(it.rarity)}" id="fg-detail" data-fgd-id="${esc(it.id)}" data-fgd-rarity="${esc(tierKeyOf(it.rarity))}" data-fgd-tier="${tierThemeOf(it.rarity).order}">
      <div class="fgd-hero ${rar.cls}"><img class="fgd-img" src="${esc(figAssetURL(it.id))}" alt="${esc(it.name)}" width="864" height="1152" decoding="async"><span class="fgd-rar" data-tier="${esc(tierKeyOf(it.rarity))}">${esc(it.rarityLabel||rar.label)}</span><span class="fgd-num">NO.${esc(it.num||"")}</span></div>
      <div class="fgd-title"><b class="fgd-name">${esc(it.name)}</b><span class="fgd-price">${priceTxt}</span></div>
      <div class="fgd-meta">${esc(it.genderLabel||"")} · ${esc(it.bike||"")}</div>
      <p class="fgd-tag">${esc(it.tagline||"")}</p>
      <div class="fgd-prev-lbl">프로필 &amp; 공개방 적용 미리보기</div>
      <div class="fgd-previews">
        <div class="fgd-pv fgd-pv-profile"><span class="fgd-pv-cap">내 프로필</span><span class="fgd-avatar"><img src="${esc(figThumbURL(it.id))}" alt="" width="384" height="512"></span><b class="fgd-pv-nick">${esc(nm)}</b></div>
        <div class="fgd-pv fgd-pv-room"><span class="fgd-pv-cap">공개방 · 구별 랭킹</span><span class="fgd-roomrow"><i class="fgd-rk">1</i><span class="fgd-rav"><img src="${esc(figThumbURL(it.id))}" alt="" width="384" height="512"></span><span class="fgd-pv-nick">${esc(nm)}</span></span></div>
      </div>
      <div class="fgd-parts" id="fgd-parts"><div class="fgd-prev-lbl">커스텀 파츠 슬롯 연계 준비 <small>다음 업데이트에서 장착</small></div><div class="fgd-parts-row">${partsSlotLineHTML()}</div></div>
      <div class="fgd-actions"><button class="btn btn-primary btn-lg btn-block" type="button" id="fgd-action" data-fgd-action="${btnAct}" data-fgd-item="${esc(it.id)}" ${eqd?"disabled":""}>${esc(btnTxt)}</button><button class="btn btn-block fgd-tomod" type="button" id="fgd-tomod" data-fgd-tomod="1" style="margin-top:8px;min-height:44px">맥시미 조합으로 만들기</button></div>
    </div>`,onMount(el,close){const _tm=el.querySelector("#fgd-tomod");if(_tm)_tm.addEventListener("click",()=>{try{localStorage.setItem("rider_shop_main_v1","mod");}catch(e){}try{close();}catch(e){}setTimeout(()=>{try{openShop();}catch(e){}},140);});const b=el.querySelector("#fgd-action");if(!b)return;b.addEventListener("click",async()=>{const act=b.dataset.fgdAction;if(act==="equipped"||b.disabled)return;b.disabled=true;let r;if(act==="buy"){r=await purchase(it.id);if(r&&r.ok)say(`${it.name} 구매 완료 · 바로 장착됐어요`,"ok");else say((r&&r.msg)||"구매할 수 없어요","err");}else{r=await equip("figurine",it.id);if(r&&r.ok)say(`${it.name} 장착 완료 — 프로필 · 공개방 내 맥시미에 반영됐어요`,"ok");else say((r&&r.msg)||"장착할 수 없어요","err");}sfxTick();try{renderShop();}catch(e){}try{ctx.onChange&&ctx.onChange();}catch(e){}try{close();}catch(e){}});}});return it;}
 
 
const PARTS_EQUIP_LS = "rider_parts_v1";
const PARTS_PRESETS_LS = "rider_parts_presets_v1";
const PART_SINGLE = ["bike_color", "outfit", "shoes", "hair", "hat", "helmet", "box", "face"];
const PART_MULTI = ["accessory", "box_addon", "handle_gear", "fx", "bike_decal"];
const PART_SLOT_KEYS = PART_SINGLE.concat(PART_MULTI);
const PARTS_BASE_SLOTS = 30;   
const PARTS_MAX_SLOTS = 150;   

function partsEmptyState() {
  const o = {};
  for (const k of PART_SINGLE) o[k] = "";
  for (const k of PART_MULTI) o[k] = [];
  return o;
}
function partsCloneState(st) {
  const o = partsEmptyState();
  const s = st && typeof st === "object" ? st : {};
  for (const k of PART_SINGLE) o[k] = typeof s[k] === "string" ? s[k] : "";
  for (const k of PART_MULTI) o[k] = Array.isArray(s[k]) ? s[k].slice() : [];
  return o;
}
function partsItemId(pid) { return "part_" + pid; }
function partsOwned(pid) { const it = ECON_ITEM_MAP[partsItemId(pid)]; return !!(it && isOwned(it)); }
function partsSlotOf(key) { return PARTS_V2.slots.find((s) => s.key === key) || PARTS_V2.slots[0]; }
function partsIsOn(o, pid) {
  const p = PARTS_MAP[pid];
  if (!p) return false;
  if (PART_MULTI.includes(p.s)) return (o[p.s] || []).includes(pid);
  return o[p.s] === pid;
}
function partsOwnedCount() { return Object.keys(PARTS_MAP).filter((pid) => partsOwned(pid)).length; }

 
function partsNormalizeState(raw) {
  const out = partsEmptyState();
  const src = raw && typeof raw === "object" ? raw : {};
  for (const k of PART_SINGLE) {
    const v = src[k];
    if (typeof v === "string" && PARTS_MAP[v] && PARTS_MAP[v].s === k && partsOwned(v)) out[k] = v;
  }
  for (const k of PART_MULTI) {
    const arr = Array.isArray(src[k]) ? src[k] : [];
    const seen = new Set();
    const list = [];
    for (const pid of arr) {
      const p = PARTS_MAP[pid];
      if (!p || p.s !== k || seen.has(pid) || !partsOwned(pid)) continue;
      seen.add(pid);
      list.push(pid);
    }
    out[k] = list;
  }
   
  const groupSeen = {};
  for (const k of PART_MULTI) {
    const kept = [];
    for (const pid of out[k]) {
      const g = (PARTS_MAP[pid].f || {}).exclusiveGroup;
      if (g) { if (groupSeen[g]) continue; groupSeen[g] = pid; }
      kept.push(pid);
    }
    out[k] = kept;
  }
   
  const replaced = new Set();
  for (const k of PART_MULTI) for (const pid of out[k]) {
    const t = (PARTS_MAP[pid].f || {}).replacesWave1;
    if (t) replaced.add(t);
  }
  if (replaced.size) for (const k of PART_MULTI) out[k] = out[k].filter((pid) => !replaced.has(pid));
   
  if (out.helmet) {
    if (out.hat && ((PARTS_MAP[out.hat] || {}).f || {}).helmetLocks) out.hat = "";
    if (out.face && ((PARTS_MAP[out.face] || {}).f || {}).worksWithHelmet === false) out.face = "";
  }
  return out;
}

function partsEquipState() {
  let raw = null;
  try { raw = JSON.parse(lsScopeGet(PARTS_EQUIP_LS) || "null"); } catch (e) { raw = null; }
  return partsNormalizeState(raw);
}
function partsSaveState(o) {
  try { lsScopeSet(PARTS_EQUIP_LS, JSON.stringify(partsCloneState(o))); } catch (e) {}
}

 
function partsValidateEquip(state, pid) {
  const p = PARTS_MAP[pid];
  if (!p) return { ok: false, code: "unknown", msg: "없는 파츠예요" };
  if (!partsOwned(pid)) return { ok: false, code: "not_owned", msg: "보유하지 않은 파츠예요" };
  const next = partsCloneState(state);
  const f = p.f || {};
  const unequipped = [];
  if (PART_SINGLE.includes(p.s)) {
    if (p.s === "helmet") {
      if (next.hat && ((PARTS_MAP[next.hat] || {}).f || {}).helmetLocks) { unequipped.push(next.hat); next.hat = ""; }
      if (next.face && ((PARTS_MAP[next.face] || {}).f || {}).worksWithHelmet === false) { unequipped.push(next.face); next.face = ""; }
    }
    if (p.s === "face" && f.worksWithHelmet === false && next.helmet) {
      return { ok: false, code: "needs_no_helmet", msg: "헬멧과 함께 쓸 수 없는 표정·선글라스예요 — 헬멧을 벗기거나 다른 표정을 골라요" };
    }
    if (p.s === "hat" && f.helmetLocks && next.helmet) { unequipped.push(next.helmet); next.helmet = ""; }
    next[p.s] = pid;
    return { ok: true, state: next, unequipped: unequipped, warn: "" };
  }
   
  let arr = next[p.s].slice();
  if (f.exclusiveGroup) {
    for (const k of PART_MULTI) {
      const drop = next[k].filter((x) => ((PARTS_MAP[x] || {}).f || {}).exclusiveGroup === f.exclusiveGroup);
      if (drop.length) {
        unequipped.push.apply(unequipped, drop);
        next[k] = next[k].filter((x) => drop.indexOf(x) < 0);
      }
    }
    arr = next[p.s].slice();
  }
  if (f.replacesWave1 && arr.includes(f.replacesWave1)) {
    unequipped.push(f.replacesWave1);
    arr = arr.filter((x) => x !== f.replacesWave1);
  }
  const sym = arr.filter((x) => ((PARTS_MAP[x] || {}).f || {}).replacesWave1 === pid);
  if (sym.length) {
    unequipped.push.apply(unequipped, sym);
    arr = arr.filter((x) => sym.indexOf(x) < 0);
  }
  arr.push(pid);
  next[p.s] = arr;
  let warn = "";
  if (f.boxSlotCompatible === false && next.box) warn = "배달통과 함께 쓰면 커버·윙 옆면이 겹쳐요 — 단독 거치를 권장해요";
  else if (f.hatCompat === false && next.hat) warn = "모자와 함께 쓰면 머리카락 잔상이 보일 수 있어요";
  return { ok: true, state: next, unequipped: unequipped, warn: warn };
}

 
function partsApplyEquip(state, pid) {
  if (typeof window.DualMode77 !== "undefined" && window.DualMode77 && window.DualMode77.mode() !== "delivery") return { ok: false, code: "mode_locked", msg: "2.5D 드레스룸 파츠는 배달 라이더 모드에서만 장착할 수 있어요" };
  const p = PARTS_MAP[pid];
  if (!p) return { ok: false, code: "unknown", msg: "없는 파츠예요" };
  if (partsIsOn(state, pid)) {
    const next = partsCloneState(state);
    if (PART_MULTI.includes(p.s)) next[p.s] = next[p.s].filter((x) => x !== pid);
    else next[p.s] = "";
    return { ok: true, state: next, unequipped: [pid], toggledOff: true, warn: "" };
  }
  return partsValidateEquip(state, pid);
}

 
function partsVisibleSet(o) {
  const s = new Set();
  for (const k of PART_SINGLE) if (o[k] && PARTS_MAP[o[k]]) s.add(o[k]);
  for (const k of PART_MULTI) (Array.isArray(o[k]) ? o[k] : []).forEach((pid) => { if (PARTS_MAP[pid]) s.add(pid); });
  const hm = o.helmet ? PARTS_MAP[o.helmet] : null;
  if (hm && (hm.f || {}).helmetLocksHair) {
    Array.from(s).forEach((pid) => {
      const p = PARTS_MAP[pid];
      if (!p) return;
      if (p.s === "hair" && !((p.f || {}).visibleOutsideHelmet)) s.delete(pid);
      if (p.s === "hat" && (p.f || {}).helmetLocks) s.delete(pid);
    });
  }
   
  const win = {};
  s.forEach((pid) => {
    const g = (PARTS_MAP[pid].f || {}).exclusiveGroup;
    if (!g) return;
    if (!win[g] || PARTS_MAP[pid].z >= PARTS_MAP[win[g]].z) win[g] = pid;
  });
  Array.from(s).forEach((pid) => {
    const g = (PARTS_MAP[pid].f || {}).exclusiveGroup;
    if (g && win[g] && win[g] !== pid) s.delete(pid);
  });
  return s;
}

 
function partsPresetList() {
  let o = {};
  try { o = JSON.parse(lsScopeGet(PARTS_PRESETS_LS) || "{}") || {}; } catch (e) { o = {}; }
  const out = {};
  const defNames = ["평소", "우천", "혹한"];
  for (const n of [1, 2, 3]) {
    const p = o[n] || o[String(n)];
    out[n] = {
      name: (p && typeof p.name === "string" && p.name.trim()) ? p.name.trim().slice(0, 12) : defNames[n - 1],
      state: p && p.state ? partsNormalizeState(p.state) : null,
    };
  }
  return out;
}
function partsPresetSave(n, name, state) {
  const cur = partsPresetList();
  cur[n] = { name: String(name || cur[n].name || "").trim().slice(0, 12), state: partsCloneState(state) };
  try { lsScopeSet(PARTS_PRESETS_LS, JSON.stringify(cur)); } catch (e) {}
}

const PARTS_BASE_SLOTS_UI = 30;   
const DR2_EXPAND_TIERS = [
  { step: 1, add: 10, total: 40, rpm: 990 },
  { step: 2, add: 20, total: 60, rpm: 2900 },
  { step: 3, add: 30, total: 90, rpm: 4900 },
  { step: 4, add: 30, total: 120, rpm: 7900 },
  { step: 5, add: 30, total: 150, rpm: 9900 },
];
const DR2_DISCARD_ENABLED = false;

function dr2StashSlots() {
  const n = Math.floor(Number(E && E.stash_slots) || PARTS_BASE_SLOTS);
  return Math.max(PARTS_BASE_SLOTS, Math.min(PARTS_MAX_SLOTS, n));
}

function dr2StashHeadHTML() {
  const owned = partsOwnedCount();
  const slots = dr2StashSlots();
  const canExpand = slots < PARTS_MAX_SLOTS;
  return `<span class="dr2-stash-count">보관함 <b>${owned}</b> / ${slots}칸</span>${canExpand ? '<button class="dr2-btn dr2-expand" type="button" id="dr2-expand">+ 확장</button>' : ""}`;
}

 
function dr2StashEmptyHTML(msg) {
  return `<div class="dr2-empty"><b>보유 아이템 없음</b><span>${esc(msg || "2.5D 파츠 159종은 다음 업데이트에서 판매를 시작해요 — 지금은 보관함이 비어 있어요")}</span><button class="dr2-btn dr2-btn-main" type="button" data-dr2-goshop>아이템샵 둘러보기</button></div>`;
}

 
function dr2StashWrapHTML() {
  if (dr2.filter === "칭호") return dr2TitleStashHTML();
  const list = dr2StashList().filter((pid) => partsOwned(pid));
  if (!list.length) return dr2StashEmptyHTML(dr2.filter === "worn" ? "아직 착용 중인 아이템이 없어요" : "");
  const pages = Math.max(1, Math.ceil(list.length / PARTS_BASE_SLOTS_UI));
  if (dr2.page > pages) dr2.page = pages;
  if (dr2.page < 1) dr2.page = 1;
  const start = (dr2.page - 1) * PARTS_BASE_SLOTS_UI;
  const paged = list.slice(start, start + PARTS_BASE_SLOTS_UI);
  const st = dr2State();
  const cells = [];
  for (let i = 0; i < PARTS_BASE_SLOTS_UI; i++) {
    const pid = paged[i];
    if (!pid) { cells.push('<span class="dr2-cell dr2-cell-empty" aria-hidden="true"></span>'); continue; }
    const p = PARTS_MAP[pid];
    const on = partsIsOn(st, pid);
    const src = p.asset || (PARTS_V1.dir + pid + ".webp");
    cells.push(`<button class="dr2-cell${on ? " on" : ""}" type="button" data-dr2-item="${esc(pid)}" aria-pressed="${on}" aria-label="${esc(p.l)}" style="${dr2TierStyle(p.g)}">
      <img src="${esc(src)}" alt="" loading="lazy" decoding="async" draggable="false">
      <span class="dr2-cell-tier">${esc(p.gl)}</span>
      ${on ? '<span class="dr2-cell-on">장착</span>' : ""}
      ${p.limited ? '<span class="dr2-cell-lim" aria-hidden="true"></span>' : ""}
    </button>`);
  }
  const pager = pages > 1
    ? `<div class="dr2-pager"><button class="dr2-btn" type="button" id="dr2-prev" ${dr2.page <= 1 ? "disabled" : ""}>이전</button><span>${dr2.page} / ${pages}</span><button class="dr2-btn" type="button" id="dr2-next" ${dr2.page >= pages ? "disabled" : ""}>다음</button></div>`
    : "";
  return `<div class="dr2-stash" role="grid" aria-label="보관함 ${PARTS_BASE_SLOTS_UI}칸">${cells.join("")}</div>${pager}`;
}

 
function dr2TitleStashHTML() {
  const eqTitle = (E.equipped && E.equipped.title) || "";
  const list = ECON_ITEMS.filter((it) => it.type === "title" && !it.achOnly && isOwned(it));
  if (!list.length) return dr2StashEmptyHTML("아이템샵에서 칭호를 골라 보세요");
  const cells = [];
  for (let i = 0; i < PARTS_BASE_SLOTS_UI; i++) {
    const it = list[i];
    if (!it) { cells.push('<span class="dr2-cell dr2-cell-empty" aria-hidden="true"></span>'); continue; }
    const on = eqTitle === it.id;
    cells.push(`<button class="dr2-cell dr2-cell-title${on ? " on" : ""}" type="button" data-dr2-title="${esc(it.id)}" aria-pressed="${on}">
      <span class="dr2-title-name">${esc(it.name)}</span>
      ${on ? '<span class="dr2-cell-on">장착</span>' : ""}
    </button>`);
  }
  return `<div class="dr2-stash" role="grid" aria-label="칭호 보관함">${cells.join("")}</div>`;
}

 
function dr2DetailHTML() {
  const pid = dr2.detail;
  if (!pid) return "";
  const p = PARTS_MAP[pid];
  if (!p) return "";
  const on = partsIsOn(dr2State(), pid);
  const f = p.f || {};
  const long = f.note || p.wearingNote || p.description || "";
  const desc = String(long).slice(0, 140);
  return `<div class="dr2-detail" style="${dr2TierStyle(p.g)}">
    <div class="dr2-detail-top"><b class="dr2-detail-name">${esc(p.l)}</b><span class="dr2-detail-meta">${esc(p.gl)} · ${fmtInt(p.r)} RPM${p.limited ? " · 한정" : ""}</span></div>
    ${desc ? `<p class="dr2-detail-desc">${esc(desc)}</p>` : ""}
    <div class="dr2-detail-btns">
      <button class="dr2-btn dr2-btn-main" type="button" id="dr2-detail-equip">${on ? "장착 해제" : "장착"}</button>
      <button class="dr2-btn" type="button" id="dr2-detail-close">닫기</button>
    </div>
  </div>`;
}

 
function dr2DiscardTap(root, pid) {
  if (!pid || !PARTS_MAP[pid]) return;
  if (!DR2_DISCARD_ENABLED) { say("버리기는 서버 반영 준비 중이에요", "ok"); return; }
  if (dr2.pendDiscard !== pid) { dr2.pendDiscard = pid; sfxTick(); refreshDressRoom(root); return; }
  dr2.pendDiscard = "";
  say("버리기 처리는 다음 업데이트에서 열려요", "ok");
  refreshDressRoom(root);
}

const DR2_TABS = [{ key: "char", label: "캐릭터" }, { key: "bike", label: "오토바이" }];
 
const DR2_BOXES = {
  char: {
    left: [
      { box: "helmet", label: "헬멧", match: { slot: "helmet" } },
      { box: "hat", label: "모자", match: { slot: "hat" } },
      { box: "hair", label: "헤어", match: { slot: "hair" } },
      { box: "face", label: "표정", match: { cat: "얼굴" } },
      { box: "outfit", label: "복장", match: { slot: "outfit" } },
    ],
    right: [
      { box: "shoes", label: "신발", match: { slot: "shoes" } },
      { box: "gloves", label: "장갑", match: { cat: "장갑" } },
      { box: "acc", label: "악세", match: { cat: "악세사리" } },
      { box: "fx", label: "이펙트", match: { slot: "fx" } },
      { box: "title", label: "칭호", match: { title: true } },
    ],
  },
  bike: {
    left: [
      { box: "bike_color", label: "색상", match: { slot: "bike_color" } },
      { box: "bike_decal", label: "데칼", match: { slot: "bike_decal" } },
      { box: "box", label: "적재·박스", match: { slot: "box" } },
      { box: "box_addon", label: "박스 부속", match: { slot: "box_addon" } },
    ],
    right: [
      { box: "handle", label: "핸들", match: { cat: "핸들" } },
      { box: "fx", label: "이펙트", match: { slot: "fx" } },
      { box: "title", label: "칭호", match: { title: true } },
      { box: "skin", label: "배경", match: { skin: true } },
    ],
  },
};
 
const DR2_FILTERS = [
  { key: "all", label: "전체" },
  { key: "worn", label: "착용중" },
  { key: "헤어", label: "헤어" },
  { key: "얼굴", label: "얼굴" },
  { key: "상의", label: "복장" },
  { key: "헬멧", label: "헬멧" },
  { key: "모자", label: "모자" },
  { key: "신발", label: "신발" },
  { key: "장갑", label: "장갑" },
  { key: "핸들", label: "핸들" },
  { key: "악세사리", label: "악세사리" },
  { key: "배달통", label: "배달통" },
  { key: "오라", label: "오라" },
  { key: "칭호", label: "칭호" },
];
const DR2_SORTS = [{ key: "new", label: "최신순" }, { key: "tier", label: "등급순" }, { key: "worn", label: "착용중 먼저" }];
 
const DR2_SLOTJUMPS = [
  { slot: "bike_color", tab: "bike", box: "bike_color", label: "색상", ic: "◉" },
  { slot: "bike_decal", tab: "bike", box: "bike_decal", label: "데칼", ic: "✧" },
  { slot: "outfit", tab: "char", box: "outfit", label: "복장", ic: "▣" },
  { slot: "shoes", tab: "char", box: "shoes", label: "신발", ic: "▲" },
  { slot: "hair", tab: "char", box: "hair", label: "헤어", ic: "≋" },
  { slot: "hat", tab: "char", box: "hat", label: "모자", ic: "⌂" },
  { slot: "helmet", tab: "char", box: "helmet", label: "헬멧", ic: "⬢" },
  { slot: "box", tab: "bike", box: "box", label: "박스", ic: "▤" },
  { slot: "box_addon", tab: "bike", box: "box_addon", label: "부속", ic: "▥" },
  { slot: "face", tab: "char", box: "face", label: "표정", ic: "☺" },
  { slot: "accessory", tab: "char", box: "acc", label: "악세", ic: "✚" },
  { slot: "handle_gear", tab: "bike", box: "handle", label: "핸들", ic: "⚙" },
  { slot: "fx", tab: "char", box: "fx", label: "이펙", ic: "✺" },
];

 
let dr2 = {
  tab: "char",
  slot: "helmet",
  filter: "all",
  sort: "new",
  page: 1,
  mode: "owned",
  preview: null,
  saved: true,
  pendBuy: "",
  pendDiscard: "",
  detail: "",
  watermarkOn: true,
  bound: false,
};

function dr2State() {
  if (!dr2.preview) dr2.preview = partsEquipState();
  return dr2.preview;
}
function dr2Reset() {
  dr2.preview = partsEquipState();
  dr2.saved = true;
  dr2.pendBuy = "";
  dr2.pendDiscard = "";
  dr2.detail = "";
  dr2.page = 1;
}
function dr2TierStyle(g) {
  const th = ECON_TIER_THEME[tierKeyOf(g)] || ECON_TIER_THEME.common;
  return `--tier-color:${esc(th.color)};--tier-glow:${esc(th.glow)};`;
}
function dr2BoxItems(cond) {
  return Object.keys(PARTS_MAP).filter((pid) => {
    const p = PARTS_MAP[pid];
    if (cond.slot) return p.s === cond.slot;
    if (cond.cat) return p.cat === cond.cat;
    return false;
  });
}
 
function dr2BoxShown(cond, st) {
  const ids = dr2BoxItems(cond);
  for (const pid of ids) {
    const p = PARTS_MAP[pid];
    if (PART_SINGLE.includes(p.s) && st[p.s] === pid) return pid;
  }
  const vis = partsVisibleSet(st);
  for (const pid of ids) if (vis.has(pid)) return pid;
  return "";
}
function dr2BoxGlyph(box) {
  const g = { helmet: "⬢", hat: "⌂", hair: "≋", face: "☺", outfit: "▣", shoes: "▲", gloves: "✋", acc: "✚", fx: "✺", title: "♛", bike_color: "◉", bike_decal: "✧", box: "▤", box_addon: "▥", handle: "⚙", skin: "▦" };
  return g[box] || "+";
}
function dr2BoxHTML(box, st) {
  const cur = box.box;
  let pid = "";
  let glyph = dr2BoxGlyph(cur);
  if (box.match.title) {
    const it = ECON_ITEM_MAP[(E.equipped && E.equipped.title) || ""];
    if (it) glyph = "♛";
  } else if (box.match.skin) {
    const it = ECON_ITEM_MAP[(E.equipped && E.equipped.skin) || ""];
    if (it) glyph = "▦";
  } else {
    pid = dr2BoxShown(box.match, st);
  }
  const p = pid ? PARTS_MAP[pid] : null;
  const src = p ? (p.asset || (PARTS_V1.dir + pid + ".webp")) : "";
  const lock = cur === "hat" && st.helmet ? '<span class="dr2-box-lock" aria-hidden="true">🔒</span>' : "";
  const style = p ? dr2TierStyle(p.g) : "";
  return `<button class="dr2-box${dr2.slot === cur ? " on" : ""}${p ? " has" : " empty"}" type="button" data-dr2-box="${esc(cur)}" aria-pressed="${dr2.slot === cur}" aria-label="${esc(box.label)}" style="${style}">
    <span class="dr2-box-ic" aria-hidden="true">${p ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" draggable="false">` : `<i>${esc(glyph)}</i>`}</span>
    <span class="dr2-box-lbl">${esc(box.label)}</span>${lock}
  </button>`;
}
function dr2BoxesHTML(side, st) {
  const conf = (DR2_BOXES[dr2.tab] || DR2_BOXES.char)[side] || [];
  return conf.map((b) => dr2BoxHTML(b, st)).join("");
}
function dr2ActionsHTML() {
  const presets = partsPresetList();
  const pbtns = [1, 2, 3].map((n) => `<button class="dr2-btn dr2-preset" type="button" data-dr2-preset="${n}" title="${esc(presets[n].name)}">${esc(presets[n].name)}</button>`).join("");
  return `<div class="dr2-presets">${pbtns}</div>
    <button class="dr2-btn dr2-save${dr2.saved ? "" : " dirty"}" type="button" id="dr2-save">저장</button>
    <button class="dr2-btn dr2-avatar" type="button" data-dr2-cam="profile">프로필 맥시미 반영</button>
    <button class="dr2-btn" type="button" data-dr2-cam="bg">배경 9:16</button>
    <button class="dr2-btn dr2-shopbtn" type="button" data-dr2-goshop>아이템샵 둘러보기</button>`;
}
function dr2FilterForBox(boxKey) {
  if (boxKey === "title") return "칭호";
  if (boxKey === "skin") return "all";
  const tabConf = DR2_BOXES[dr2.tab] || DR2_BOXES.char;
  const def = tabConf.left.concat(tabConf.right).find((b) => b.box === boxKey);
  if (!def) return "all";
  if (def.match.cat) return def.match.cat;
  const first = dr2BoxItems(def.match)[0];
  return first ? (PARTS_MAP[first].cat || "all") : "all";
}
function dr2SlotStripHTML() {
  return DR2_SLOTJUMPS.map((j) => `<button class="dr2-slotjump${dr2.slot === j.box && dr2.tab === j.tab ? " on" : ""}" type="button" data-dr2-jump="${esc(j.slot)}" aria-pressed="${dr2.slot === j.box && dr2.tab === j.tab}"><i aria-hidden="true">${esc(j.ic)}</i>${esc(j.label)}</button>`).join("");
}
function dr2FiltersHTML() {
  const chips = DR2_FILTERS.map((f) => `<button class="dr2-chip${dr2.filter === f.key ? " on" : ""}" type="button" data-dr2-filter="${esc(f.key)}" aria-pressed="${dr2.filter === f.key}">${esc(f.label)}</button>`).join("");
  const sorts = DR2_SORTS.map((s) => `<button class="dr2-chip dr2-sort${dr2.sort === s.key ? " on" : ""}" type="button" data-dr2-sort="${esc(s.key)}" aria-pressed="${dr2.sort === s.key}">${esc(s.label)}</button>`).join("");
  return `${chips}${sorts}`;
}

 
function dressRoomHTML() {
  const st = dr2State();
  const layers = PARTS_ORDER.map((pid) => partsLayerHTML(pid, PARTS_MAP[pid])).join("");
  return `<div class="dr2-wrap" id="dr2-host" data-dr2-bound="0">
    <div class="dr2-head" id="dr2-head">
      <div class="dr2-hdr-t"><b class="dr2-title">2.5D 장착창</b><span class="dr2-badge" id="dr2-own">보유 ${partsOwnedCount()} / ${Object.keys(PARTS_MAP).length}</span></div>
      <button class="dr2-icon" type="button" data-dr2-cam="profile" aria-label="프로필 캡처">📷</button>
      <button class="dr2-x" type="button" data-dr2-close aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <div class="dr2-tabs" role="tablist" aria-label="장착창 탭">${DR2_TABS.map((t) => `<button class="dr2-tab${dr2.tab === t.key ? " on" : ""}" type="button" role="tab" aria-selected="${dr2.tab === t.key}" data-dr2-tab="${esc(t.key)}">${esc(t.label)}</button>`).join("")}</div>
    <div class="dr2-stage-grid">
      <div class="dr2-slotcol" id="dr2-left">${dr2BoxesHTML("left", st)}</div>
      <div class="dr2-stage" id="dr2-stage">
        <div class="dr2-canvas" id="dr2-canvas" aria-label="2.5D 라이더 장착 미리보기">
          <img class="dr-base" src="${esc(PARTS_V2.base)}" alt="라이더 기본 바디" width="864" height="1152" loading="eager" decoding="async" draggable="false">
          ${layers}
        </div>
        <div class="dr2-pedestal" aria-hidden="true"></div>
      </div>
      <div class="dr2-slotcol" id="dr2-right">${dr2BoxesHTML("right", st)}</div>
    </div>
    <div class="dr2-slotstrip" id="dr2-slotstrip" role="tablist" aria-label="슬롯 아이콘 타일 13개">${dr2SlotStripHTML()}</div>
    <div class="dr2-actions" id="dr2-actions">${dr2ActionsHTML()}</div>
    <div class="dr2-filters" id="dr2-filters">${dr2FiltersHTML()}</div>
    <div class="dr2-stash-head" id="dr2-stash-head">${dr2StashHeadHTML()}</div>
    <div id="dr2-stash-wrap">${dr2StashWrapHTML()}</div>
    <div id="dr2-detail">${dr2DetailHTML()}</div>
    <div class="dr2-hint">보유 파츠는 탭 즉시 미리보기 · [저장]은 착용 상태를 이 기기에 저장해요 · 2.5D 파츠 159종 판매·지도 반영은 다음 업데이트에서 열려요</div>
  </div>`;
}

function dr2RootOf(host) {
  if (!host) return null;
  if (host.id === "dr2-host") return host;
  return host.querySelector ? host.querySelector("#dr2-host") : null;
}

 
function refreshDressRoom(host) {
  const root = dr2RootOf(host);
  if (!root) return;
  const st = dr2State();
  const vis = partsVisibleSet(st);
  root.querySelectorAll(".dr-layer").forEach((img) => {
    const pid = img.dataset.drLayer;
    const on = vis.has(pid);
    const src = img.dataset.drSrc || "";
    if (on && !img.getAttribute("src") && src) img.src = src;
    img.classList.toggle("on", on);
    img.style.visibility = on ? "visible" : "hidden";
  });
  const put = (sel, html) => { const el = root.querySelector(sel); if (el) el.innerHTML = html; };
  put("#dr2-left", dr2BoxesHTML("left", st));
  put("#dr2-right", dr2BoxesHTML("right", st));
  put("#dr2-actions", dr2ActionsHTML());
  put("#dr2-slotstrip", dr2SlotStripHTML());
  put("#dr2-filters", dr2FiltersHTML());
  put("#dr2-stash-head", dr2StashHeadHTML());
  put("#dr2-stash-wrap", dr2StashWrapHTML());
  put("#dr2-detail", dr2DetailHTML());
  const own = root.querySelector("#dr2-own");
  if (own) own.textContent = `보유 ${partsOwnedCount()} / ${Object.keys(PARTS_MAP).length}`;
  root.querySelectorAll("[data-dr2-tab]").forEach((b) => {
    const on = b.dataset.dr2Tab === dr2.tab;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  const save = root.querySelector("#dr2-save");
  if (save) save.classList.toggle("dirty", !dr2.saved);
}

 
function dr2FilterMatch(pid, key) {
  const p = PARTS_MAP[pid];
  if (!p) return false;
  if (key === "all") return true;
  if (key === "worn") return partsIsOn(dr2State(), pid);
  return p.cat === key;
}

 
function dr2StashList() {
  const st = dr2State();
  const worn = partsVisibleSet(st);
  let ids = Object.keys(PARTS_MAP).filter((pid) => dr2FilterMatch(pid, dr2.filter));
  if (dr2.mode === "owned") ids = ids.filter((pid) => partsOwned(pid));
  const byNew = (a, b) => PARTS_INDEX[b] - PARTS_INDEX[a];
  const byTier = (a, b) => (PARTS_MAP[b].tier - PARTS_MAP[a].tier) || (PARTS_MAP[b].r - PARTS_MAP[a].r) || a.localeCompare(b);
  const byWorn = (a, b) => (Number(worn.has(b)) - Number(worn.has(a))) || byTier(a, b);
  const cmp = dr2.sort === "tier" ? byTier : (dr2.sort === "worn" ? byWorn : byNew);
  return ids.sort(cmp);
}

 
async function dr2TapItem(root, pid) {
  const p = PARTS_MAP[pid];
  if (!p) return;
  if (!partsOwned(pid)) { say("아이템샵에서 구매한 뒤 장착할 수 있어요", "ok"); return; }
  const res = partsApplyEquip(dr2State(), pid);
  if (!res.ok) { say(res.msg || "장착할 수 없어요", "err"); return; }
  dr2.preview = res.state;
  dr2.saved = false;
  dr2.detail = pid;
  dr2.pendDiscard = "";
  if (res.warn) say(res.warn, "ok");
  refreshDressRoom(root);
}

 
async function dr2TapTitle(root, itemId) {
  const it = ECON_ITEM_MAP[itemId];
  if (!it || it.type !== "title") return;
  if (!isOwned(it)) { say("아이템샵에서 구매한 뒤 장착할 수 있어요", "ok"); return; }
  const r = await equip("title", itemId);
  if (!r || !r.ok) { say((r && r.msg) || "장착할 수 없어요", "err"); return; }
  say(`${it.name} 칭호를 장착했어요`, "ok");
  try { ctx.onEquipChange && ctx.onEquipChange(); } catch (e) {}
  refreshDressRoom(root);
}

 
function bindDressRoom(host) {
  const root = dr2RootOf(host);
  if (!root) return;
  if (root.dataset.dr2Bound === "1") { refreshDressRoom(root); return; }
  dr2Reset();
  root.dataset.dr2Bound = "1";
  dr2.bound = true;
  root.addEventListener("click", async (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const tab = t.closest("[data-dr2-tab]");
    if (tab) { dr2.tab = tab.dataset.dr2Tab === "bike" ? "bike" : "char"; dr2.slot = DR2_BOXES[dr2.tab].left[0].box; dr2.filter = dr2FilterForBox(dr2.slot); sfxTick(); refreshDressRoom(root); return; }
    const jump = t.closest("[data-dr2-jump]");
    if (jump) {
      const j = DR2_SLOTJUMPS.find((x) => x.slot === jump.dataset.dr2Jump);
      if (j) { dr2.tab = j.tab; dr2.slot = j.box; dr2.filter = dr2FilterForBox(j.box); dr2.page = 1; sfxTick(); refreshDressRoom(root); }
      return;
    }
    const box = t.closest("[data-dr2-box]");
    if (box) {
      dr2.slot = box.dataset.dr2Box || "";
      dr2.filter = dr2FilterForBox(dr2.slot);
      dr2.page = 1;
      sfxTick();
      refreshDressRoom(root);
      return;
    }
    const flt = t.closest("[data-dr2-filter]");
    if (flt) { dr2.filter = flt.dataset.dr2Filter || "all"; dr2.page = 1; sfxTick(); refreshDressRoom(root); return; }
    const srt = t.closest("[data-dr2-sort]");
    if (srt) { dr2.sort = srt.dataset.dr2Sort || "new"; dr2.page = 1; sfxTick(); refreshDressRoom(root); return; }
    if (t.closest("[data-dr2-goshop]")) { sfxTick(); say("2.5D 파츠 159종 판매는 다음 업데이트에서 열려요 — 지금 아이템샵에는 라이더·배달 장비, 피규어, 꾸미기가 있어요", "ok"); try { openShop(); } catch (e) {} return; }
    if (t.closest("[data-dr2-close]")) { sfxTick(); try { closeSheet(); } catch (e) {} return; }
    if (t.closest("#dr2-prev")) { dr2.page = Math.max(1, dr2.page - 1); sfxTick(); refreshDressRoom(root); return; }
    if (t.closest("#dr2-next")) { dr2.page = dr2.page + 1; sfxTick(); refreshDressRoom(root); return; }
    const cell = t.closest("[data-dr2-item]");
    if (cell) { await dr2TapItem(root, cell.dataset.dr2Item || ""); sfxTick(); return; }
    const titleCell = t.closest("[data-dr2-title]");
    if (titleCell) { await dr2TapTitle(root, titleCell.dataset.dr2Title || ""); sfxTick(); return; }
    if (t.closest("#dr2-detail-equip")) {
      const pid = dr2.detail;
      if (pid && PARTS_MAP[pid]) await dr2TapItem(root, pid);
      return;
    }
    if (t.closest("#dr2-detail-close")) { dr2.detail = ""; dr2.pendDiscard = ""; refreshDressRoom(root); return; }
    if (t.closest("#dr2-detail-discard")) { dr2DiscardTap(root, dr2.detail); return; }
    if (t.closest("#dr2-expand")) { say("보관함 확장은 준비 중이에요 — 다음 업데이트에서 열려요", "ok"); return; }
    if (t.closest("#dr2-save")) {
      partsSaveState(dr2State());
      dr2.saved = true;
      say(partsOwnedCount() > 0 ? "장착 상태를 이 기기에 저장했어요 — 지도·채팅·프로필 반영은 다음 업데이트에서 열려요" : "2.5D 파츠 159종은 다음 업데이트에서 열려요 — 아직 보유한 파츠가 없어 저장할 장착 상태가 없어요", "ok");
      refreshDressRoom(root);
      try { ctx.onEquipChange && ctx.onEquipChange(); } catch (e2) {}
      return;
    }
    const pre = t.closest("[data-dr2-preset]");
    if (pre) {
      const n = Number(pre.dataset.dr2Preset) || 1;
      const list = partsPresetList();
      const item = list[n];
      if (item && item.state) {
        dr2.preview = item.state;
        dr2.saved = false;
        dr2.detail = "";
        say(`${item.name} 프리셋을 불러왔어요 — [저장]을 누르면 확정돼요`, "ok");
      } else {
        partsPresetSave(n, item ? item.name : "", dr2State());
        say(`${item ? item.name : "코디"} 프리셋 ${n}에 현재 미리보기를 저장했어요`, "ok");
      }
      sfxTick();
      refreshDressRoom(root);
      return;
    }
    const cam = t.closest("[data-dr2-cam]");
    if (cam) { sfxTick(); openCaptureSheet(cam.dataset.dr2Cam === "bg" ? "bg" : "profile", dr2State()); return; }
    sfxTick();
  });
  refreshDressRoom(root);
}

 
function dr2ResetPreview(root) {
  dr2.preview = partsEmptyState();
  dr2.saved = false;
  dr2.detail = "";
  refreshDressRoom(root);
}

 
function openEquipSheet() {
  try { if (window.__riderTour && typeof window.__riderTour.openEquipLobby === "function") return window.__riderTour.openEquipLobby(); } catch (e) {}
  dr2Reset();
  openSheet({
    title: "2.5D 장착창",
    desc: "",
    bare: true,
    hideTopClose: true,
    sheetClass: "sheet-equip",
    body: `<div class="dr2-sheet" id="dr2-sheet">${dressRoomHTML()}</div>`,
    onMount(el, close) {
      try { bindDressRoom(el); } catch (e) {}
    },
  });
}

const CAPTURE_BASE_URL = PARTS_V2.base;             
const AVATAR_CAPTURE_SIZE = 256;
const AVATAR_CAPTURE_QUALITY = 0.82;
const CAPTURE_WATERMARK = "MAXIMUM RIDER.";
const CAPTURE_TEXT_LIMIT = 24;
const CAPTURE_MAX_BYTES = 9000000;                  

 
const SKIN_CANVAS_PALETTE = {
  sk_deepblack: ["#232833", "#0B0D11"],
  sk_midnight: ["#1B2340", "#0A0D18"],
  sk_sunset: ["#5A2A3A", "#160F1E"],
  sk_ocean: ["#123A5A", "#07121F"],
  sk_neon_city: ["#2A1450", "#0A0A16"],
  sk_gold_luxe: ["#4A3A14", "#12100A"],
  sk_aurora: ["#123A3A", "#0B1220"],
  sk_cyber_night: ["#2B1240", "#0B0B18"],
  sk_galaxy: ["#231A55", "#07070F"],
  sk_dark_garage: ["#26292E", "#0C0D10"],
  sk_blue_steel: ["#1D2C3F", "#0A0F16"],
  sk_seoul_night: ["#1A2440", "#080C16"],
  sk_rain_neon: ["#1F2A3A", "#0A0D14"],
  sk_titanium_grid: ["#2C3038", "#0E1014"],
  sk_gold_sunset: ["#4A2A1A", "#150C0A"],
  sk_aurora_gold: ["#1A3A2E", "#0C120E"],
};

function partsAssetURL(pid) {
  const p = PARTS_MAP[pid];
  if (!p) return "";
  return p.asset || (PARTS_V1.dir + pid + ".webp");
}

function loadCaptureImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image_load_failed"));
    img.src = url;
  });
}

function cleanCaptureText(v, max) {
  const s = String(v == null ? "" : v).replace(/[\u0000-\u001F\u007F<>]/g, "").trim();
  return s.slice(0, max || CAPTURE_TEXT_LIMIT);
}

function drawStudioBackdrop(g, w, h, palette) {
  const top = palette ? palette[0] : "#232833";
  const bottom = palette ? palette[1] : "#0B0D11";
  const grad = g.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.55, Math.max(w, h) * 0.8);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(0,0,0,0.28)";
  g.fillRect(0, Math.round(h * 0.82), w, Math.round(h * 0.18));
}

function drawCaptureWatermark(g, text, x, y, px, align) {
   
  const label = String(text || CAPTURE_WATERMARK).replace(/\.$/,"");
  const fs = Math.max(15, Math.round(px || 24));
  g.save();
  g.font = `900 ${fs}px system-ui, -apple-system, "Pretendard Variable", sans-serif`;
  const tw = g.measureText(label).width;
  const cw = Math.round(tw + fs * 2.6), chh = Math.round(fs * 1.9);
  const cx = Math.round((align === "center") ? (x - cw / 2) : (x - cw));
  const cy = Math.round(y - chh);
  const r = chh / 2;
  const grad = g.createLinearGradient(0, cy, 0, cy + chh);
  grad.addColorStop(0, "rgba(18,21,27,0.74)");
  grad.addColorStop(1, "rgba(8,10,14,0.82)");
  g.beginPath();
  g.moveTo(cx + r, cy); g.arcTo(cx + cw, cy, cx + cw, cy + chh, r); g.arcTo(cx + cw, cy + chh, cx, cy + chh, r);
  g.arcTo(cx, cy + chh, cx, cy, r); g.arcTo(cx, cy, cx + cw, cy, r); g.closePath();
  g.fillStyle = grad; g.fill();
  g.lineWidth = Math.max(1, fs * 0.06); g.strokeStyle = "rgba(245,184,46,0.55)"; g.stroke();
   
  g.fillStyle = "#FFD166";
  g.beginPath(); g.arc(cx + fs * 0.95, cy + chh / 2, Math.max(2, fs * 0.16), 0, Math.PI * 2); g.fill();
  g.textAlign = "left"; g.textBaseline = "middle";
  g.shadowColor = "rgba(245,184,46,0.45)"; g.shadowBlur = fs * 0.4;
  g.fillStyle = "#F5C242";
  g.fillText(label, cx + fs * 1.45, cy + chh / 2 + 1);
  g.restore();
}

 
async function drawRiderComposite(g, state, opts) {
  const vis = partsVisibleSet(state);
  const order = PARTS_ORDER.filter((pid) => vis.has(pid) && PARTS_MAP[pid]);
  const scale = opts.scale, ox = opts.ox, oy = opts.oy;
  try {
    const base = await loadCaptureImage(CAPTURE_BASE_URL);
    g.drawImage(base, ox, oy, 864 * scale, 1152 * scale);
  } catch (e) {   }
  const results = await Promise.allSettled(order.map((pid) => loadCaptureImage(partsAssetURL(pid))));
  results.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const pid = order[i];
    const p = PARTS_MAP[pid];
    const c = p.c;
    g.drawImage(r.value, ox + c[0] * scale, oy + c[1] * scale, c[2] * scale, c[3] * scale);
  });
  return order.length;
}

 
async function captureProfile1to1(state) {
  const cv = document.createElement("canvas");
  cv.width = 1080; cv.height = 1080;
  const g = cv.getContext("2d");
  drawStudioBackdrop(g, 1080, 1080, null);
  await drawRiderComposite(g, state, { scale: 0.84, ox: 177, oy: 84 });
  drawCaptureWatermark(g, CAPTURE_WATERMARK, 1040, 1052, 26, "right");
  return cv;
}

 
async function captureBackground9to16(state) {
  const cv = document.createElement("canvas");
  cv.width = 1080; cv.height = 1920;
  const g = cv.getContext("2d");
  const skinId = (E.equipped && E.equipped.skin) || "";
  const pal = SKIN_CANVAS_PALETTE[skinId] || null;
  drawStudioBackdrop(g, 1080, 1920, pal);
  await drawRiderComposite(g, state, { scale: 0.74, ox: 220, oy: 250 });
  const titleIt = ECON_ITEM_MAP[(E.equipped && E.equipped.title) || ""];
  const titleTxt = cleanCaptureText(titleIt ? titleIt.name : "", 18);
  const nickTxt = cleanCaptureText((ctx.S && ctx.S.profile && ctx.S.profile.name) || "", 16);
  if (titleTxt) {
    g.save();
    g.font = '800 30px system-ui, -apple-system, "Pretendard Variable", sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "rgba(255,255,255,0.72)";
    g.fillText(titleTxt, 540, 104);
    g.restore();
  }
  if (nickTxt) {
    g.save();
    g.font = '900 54px system-ui, -apple-system, "Pretendard Variable", sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "rgba(255,255,255,0.92)";
    g.fillText(nickTxt, 540, 1768);
    g.restore();
  }
  drawCaptureWatermark(g, CAPTURE_WATERMARK, 540, 1858, 34, "center");
  return cv;
}

 
function avatarDataUrlFromCanvas(cv) {
  try {
    const out = document.createElement("canvas");
    out.width = AVATAR_CAPTURE_SIZE; out.height = AVATAR_CAPTURE_SIZE;
    const g = out.getContext("2d");
    g.drawImage(cv, 0, 0, AVATAR_CAPTURE_SIZE, AVATAR_CAPTURE_SIZE);
    const url = out.toDataURL("image/jpeg", AVATAR_CAPTURE_QUALITY);
    out.width = 0; out.height = 0;
    return url;
  } catch (e) { return ""; }
}

function dataUrlToBlob(dataUrl) {
  try {
    const parts = String(dataUrl || "").split(",");
    if (parts.length < 2) return null;
    const m = parts[0].match(/data:(image\/[a-z]+);base64/i);
    const mime = m ? m[1] : "image/png";
    const bin = atob(parts[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  } catch (e) { return null; }
}

function canvasToBlob(cv) {
  return new Promise((resolve) => {
    try {
      if (typeof cv.toBlob === "function") { cv.toBlob((b) => resolve(b || null), "image/png"); return; }
    } catch (e) {}
    try {
      const blob = dataUrlToBlob(cv.toDataURL("image/png"));
      resolve(blob);
    } catch (e2) { resolve(null); }
  });
}

 
function downloadBlob(name, blob) {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 2000);
    return true;
  } catch (e) { return false; }
}

function captureStamp() {
  try { return new Date().toISOString().slice(0, 10).replace(/-/g, ""); } catch (e) { return "00000000"; }
}

 
async function shareCapture(dataUrl, kind) {
  const isBg = kind === "bg";
  const name = `maximum_rider_${isBg ? "bg_9x16" : "profile_1x1"}_${captureStamp()}.png`;
  const title = "맥시멈 라이더 — 내 2.5D 라이더 캐릭터";
  const text = "맥시멈 라이더";
  try {
    const nat = ctx.S && ctx.S.native;
    if (nat && typeof nat.shareBase64File === "function") {
      const ok = nat.shareBase64File(name, "image/png", title, text, dataUrl);
      if (ok !== false) { say("원하는 앱을 골라 1탭으로 보내세요", "ok"); return { ok: true, via: "native" }; }
    }
  } catch (e) {}
  try {
    const blob = dataUrlToBlob(dataUrl);
    if (blob && blob.size <= CAPTURE_MAX_BYTES && typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof File !== "undefined") {
      const file = new File([blob], name, { type: "image/png" });
      const can = !navigator.canShare || navigator.canShare({ files: [file] });
      if (can) {
        await navigator.share({ files: [file], title: title, text: text });
        say("원하는 앱으로 보냈어요", "ok");
        return { ok: true, via: "web" };
      }
    }
  } catch (e) { if (e && e.name === "AbortError") return { ok: false, cancelled: true }; }
  try {
    const blob = dataUrlToBlob(dataUrl);
    if (blob && downloadBlob(name, blob)) {
      say("이미지를 저장했어요 — 공유로 다시 시도해 주세요", "ok");
      return { ok: true, via: "fallback" };
    }
  } catch (e) {}
  say("저장하지 못했어요 — 공유로 다시 시도해 주세요", "err");
  return { ok: false };
}

 
async function openCaptureSheet(kind, state) {
  const isBg = kind === "bg";
  const st = state || dr2State();
  let cv;
  try {
    cv = isBg ? await captureBackground9to16(st) : await captureProfile1to1(st);
  } catch (e) {
    say("화면을 만들지 못했어요 — 다시 시도해 주세요", "err");
    return null;
  }
  let dataUrl = "";
  try { dataUrl = cv.toDataURL("image/png"); } catch (e) { dataUrl = ""; }
  if (!dataUrl) { say("화면을 만들지 못했어요 — 다시 시도해 주세요", "err"); return null; }
  openSheet({
    title: isBg ? "배경용 캡처 9:16" : "프로필 맥시미용 캡처 1:1",
    desc: isBg ? "홈·잠금화면 배경에 맞춘 9:16 이미지예요" : "메신저 원형 프로필에 맞춘 1:1 이미지예요",
    sheetClass: "sheet-capture",
    body: `<div class="cap-wrap" id="cap-wrap" data-cap-kind="${isBg ? "9to16" : "1to1"}">
      <div class="cap-preview${isBg ? "" : " cap-round"}"><img id="cap-img" src="${esc(dataUrl)}" alt="" decoding="async"><span class="cap-guide" aria-hidden="true"></span></div>
      <div class="cap-hint">${isBg ? "칭호와 별명, 워터마크가 함께 들어가요" : "원형 가이드는 미리보기 전용 — 저장 이미지에는 들어가지 않아요"}</div>
      <div class="cap-actions">
        ${isBg ? "" : '<button class="btn btn-primary btn-block" type="button" id="cap-set-avatar">프로필 맥시미 반영</button>'}
        <button class="btn btn-ghost btn-block" type="button" id="cap-save">이미지 저장</button>
        <button class="btn btn-ghost btn-block" type="button" id="cap-share">공유</button>
      </div>
    </div>`,
    onMount(el, close) {
      const root = el.querySelector("#cap-wrap");
      if (!root) return;
      const setBtn = root.querySelector("#cap-set-avatar");
      if (setBtn) setBtn.addEventListener("click", () => {
        const small = avatarDataUrlFromCanvas(cv);
        if (!small) { say("프로필 사진을 만들지 못했어요", "err"); return; }
        if (typeof ctx.onSetAvatarDataUrl === "function") {
          ctx.onSetAvatarDataUrl(small);
          say("프로필 맥시미에 반영했어요 — 지도·채팅·프로필에 바로 보여요", "ok");
          try { cv.width = 0; cv.height = 0; } catch (e) {}
          close();
        } else {
          say("프로필 사진 반영을 준비하지 못했어요", "err");
        }
      });
      const saveBtn = root.querySelector("#cap-save");
      if (saveBtn) saveBtn.addEventListener("click", async () => {
        const blob = await canvasToBlob(cv);
        if (!blob) { say("저장하지 못했어요 — 공유로 다시 시도해 주세요", "err"); return; }
        const name = `maximum_rider_${isBg ? "bg_9x16" : "profile_1x1"}_${captureStamp()}.png`;
        if (downloadBlob(name, blob)) say("이미지를 저장했어요", "ok");
        else say("저장하지 못했어요 — 공유로 다시 시도해 주세요", "err");
      });
      const shareBtn = root.querySelector("#cap-share");
      if (shareBtn) shareBtn.addEventListener("click", () => { shareCapture(dataUrl, isBg ? "bg" : "profile"); });
    },
  });
  return cv;
}


function bindShop(){const host=$("#econ-shop-host");if(!host||host.dataset.bound==="1")return;host.dataset.bound="1";if(!host.dataset.bpBound){host.dataset.bpBound="1";host.addEventListener("input",(e)=>{const _bt=e.target;if(_bt&&_bt.id==="bp-color"){const _hx=bikePaintHex6(_bt.value);if(!_hx)return;setBikePaint("bp_c_"+_hx);bpRefreshShopDom();}});host.addEventListener("change",(e)=>{const _bt=e.target;if(_bt&&_bt.id==="bp-color"){const _hx=bikePaintHex6(_bt.value);if(!_hx)return;setBikePaint("bp_c_"+_hx);sfxTick();renderShop();}});}host.addEventListener("click",async(e)=>{const t=e.target;if(!t||!t.closest)return;
const _bpSw=t.closest("[data-bp-id]");if(_bpSw){const _bpr=setBikePaint(_bpSw.dataset.bpId);sfxTick();say(`도색 컬러 — ${_bpr.label} 적용`,"ok");renderShop();return;}
 
if(t.closest("[data-fs-max]")){sfxTick();switchEconTab("max");return;}
const _fsXlBtn=t.closest("[data-fs-xl-toggle]");if(_fsXlBtn){fsXL=!fsXL;try{localStorage.setItem("rider_fs_xl_v1",fsXL?"1":"0");}catch(_e){}sfxTick();renderShop();return;}
const _fsMainBtn=t.closest("[data-fs-main]");if(_fsMainBtn){const _fm=_fsMainBtn.dataset.fsMain||"mod";fsMain=(_fm==="fig"||_fm==="deco")?_fm:"mod";fsPreview=null;if(fsMain==="deco"){fsSlot="fig";if(shopType!=="title")shopType="set";}try{localStorage.setItem("rider_shop_main_v1",fsMain);}catch(_e){}sfxTick();renderShop();return;}
const _fsMslotBtn=t.closest("[data-fs-mslot]");if(_fsMslotBtn){fsMain="mod";fsMslot=_fsMslotBtn.dataset.fsMslot||"bike";fsPreview=null;sfxTick();renderShop();return;}
const _fsSlotBtn=t.closest("[data-fs-slot]");if(_fsSlotBtn){fsMain="fig";fsSlot=_fsSlotBtn.dataset.fsSlot||"fig";fsPreview=null;if(fsSlot!=="fig"&&fsSlot!=="closet"){fsTab="all";fsGender="all";}sfxTick();renderShop();return;}
const _fsTabBtn=t.closest("[data-fs-tab]");if(_fsTabBtn){const _k=_fsTabBtn.dataset.fsTab||"all";if(_k==="deco"){fsMain="deco";fsSlot="fig";fsPreview=null;}else{fsMain="fig";fsTab=_k;}sfxTick();renderShop();return;}
const _fsGen=t.closest("[data-fs-gender]");if(_fsGen){fsGender=_fsGen.dataset.fsGender||"all";fsPreview=null;sfxTick();renderShop();return;}
const _fsSortBtn=t.closest("[data-fs-sort]");if(_fsSortBtn){const _sk=_fsSortBtn.dataset.fsSort||"default";fsSort=FS_SORTS.some((o)=>o.key===_sk)?_sk:"default";fsPreview=null;sfxTick();renderShop();return;}
const _fsCard=t.closest("[data-fs-card]");if(_fsCard){const _cid=_fsCard.dataset.fsCard||null;if(fsMain==="mod"){const _cit=ECON_ITEM_MAP[_cid];if(_cit&&_cit.type===fsMslot){(isOwned(_cit)&&fsMslot!=="base")?(function(){const _r=mkEquip(fsMslot,_cid);fsPreview=null;if(_r&&_r.ok)say(_cit.name+" 착용 · 무대에 바로 반영됐어요","ok");else say((_r&&_r.msg)||"장착에 실패했어요","err");})():fsPreview=_cid;}sfxTick();renderShop();return;}fsPreview=_cid;sfxTick();renderShop();return;}
const _fsAct=t.closest("[data-fs-act]");if(_fsAct){const _a=_fsAct.dataset.fsAct;if(_a==="undo"){fsPreview=null;sfxTick();renderShop();return;}if(fsMain==="mod"){if(_a==="reprice-ok"){try{lsScopeSet(MK_REPRICE_NOTICE.key,"1");}catch(e){}sfxTick();renderShop();return;}if(_a==="buy"){const _mi=mkShownItem();if(_mi&&/^mk_/.test(_mi.id)&&fsPreview){const _mr=await mkPurchase(_mi.id);if(_mr&&_mr.ok){fsPreview=null;say(_mi.name+" 구매 완료 · 바로 착용했어요 (기기 저장)","ok");}else say((_mr&&_mr.msg)||"구매할 수 없어요","err");}sfxTick();renderShop();return;}if(_a==="equip"){const _mi=mkShownItem();if(_mi){const _mr=mkEquip(fsMslot,_mi.id);if(_mr&&_mr.ok){fsPreview=null;say(_mi.name+" 장착 완료 · 지도에 바로 반영됐어요","ok");}else say((_mr&&_mr.msg)||"장착에 실패했어요","err");}sfxTick();renderShop();return;}if(_a==="random"){const _rr=mkRandom();if(_rr&&_rr.ok)say("랜덤 조합 완성 · 무대에서 바로 확인하세요","ok");sfxTick();renderShop();return;}if(_a==="use-mod"){mkUseMod();say("지도에 맥시미 조합을 표시해요","ok");sfxTick();renderShop();return;}return;}const _sh=fsShownItem();if(!_sh){return;}if(_a==="buy"){const _nm=fsItemName(_sh);let _r=null;try{_r=await purchase(_sh.id);}catch(_err){_r={ok:false,msg:"구매에 실패했어요"};}if(_r&&_r.ok){fsPreview=null;say(_r.alreadyOwned?`${_nm} — 이미 보유한 아이템이에요 · 바로 장착됐어요`:`${_nm} 구매 완료 · 바로 장착됐어요`,"ok");}else{try{window.__fsLastErr=String((_r&&(_r.code||_r.msg))||"");}catch(_e){}say((_r&&_r.msg)||"구매할 수 없어요","err");}sfxTick();renderShop();return;}if(_a==="equip"){if(_sh.fsKind==="gear"){const _gr=fsEquipGear(_sh);if(_gr&&_gr.ok){fsPreview=null;if(_gr.otherMode)say(`${_sh.label} — ${_gr.otherModeName==="casual"?"라이더":"배달 라이더"} 모드에 저장했어요 (지금은 ${fsModeOf()==="casual"?"라이더":"배달 라이더"} 모드)`,"ok");else say(`${_sh.label} 장착 완료 · 지도에 바로 반영됐어요`,"ok");}else say((_gr&&_gr.msg)||"장착에 실패했어요","err");}else{const _nm=fsItemName(_sh);let _r=null;try{_r=await equip("figurine",_sh.id);}catch(_err){_r={ok:false,msg:"장착에 실패했어요"};}if(_r&&_r.ok){fsPreview=null;say(`${_nm} 장착 완료 · 지도에 바로 반영됐어요`,"ok");}else say((_r&&_r.msg)||"장착에 실패했어요","err");}sfxTick();renderShop();return;}return;}const _feq=t.closest("[data-fs-equip-entry]");if(_feq){e.preventDefault();sfxTick();try{openEquipSheet();}catch(_e0){}return;}const _lsg=t.closest("[data-set-lineup]");if(_lsg){setLineupView=_lsg.dataset.setLineup==="part"?"part":"set";sfxTick();renderShop();return;}if(t.closest("#fg-eqline")){e.preventDefault();sfxTick();try{openEquipSheet();}catch(_e0){}return;}const _sst=t.closest("[data-shop-sort-toggle]");if(_sst){const _sc=_sst.dataset.shopSortToggle==="fig"?"fig":"deco";sortMenu=sortMenu===_sc?null:_sc;sfxTick();renderShop();return;}const _fso=t.closest("[data-fig-sort]");if(_fso){figSort=_fso.dataset.figSort||"rarity_desc";sortMenu=null;sfxTick();renderShop();return;}const _dso=t.closest("[data-shop-sort]");if(_dso){shopSort=_dso.dataset.shopSort||"set_first";sortMenu=null;sfxTick();renderShop();return;}const _hp=t.closest("[data-hobby-pack]");if(_hp){hobbyPack=_hp.dataset.hobbyPack||"all";sfxTick();renderShop();return;}const _tp=t.closest("[data-tour-pick]");if(_tp){const _id=_tp.dataset.tourPick;const _it=hobbyItems().filter((x)=>x.id===_id)[0]||(TOURING_197.items||[]).filter((x)=>x.id===_id)[0];if(_it){try{if(window.DualMode77){const _ck=window.DualMode77.canEquip(_id,window.DualMode77.mode());if(!_ck.ok){toast(_ck.msg||"지금 모드에서 사용할 수 없는 아이템이에요","err");return;}const _slotMap={bike:"bike",helmet:"helmet",outfit:"outfit",cargo_box:"box",glove:"gloves",shoes:"boots",neck:"neck",bag:"bag",pants:"pants",eyewear:"eyewear",deco:"deco"};const _ds=_slotMap[_it.slot];if(!_ds){toast("지금은 프리셋에 저장할 수 없는 슬롯이에요","err");return;}const _er=window.DualMode77.equip(_ds,_id);if(!_er||!_er.ok){toast((_er&&(_er.msg||_er.reason))||"장착에 실패했어요","err");return;}window.DualMode77.refresh();}else{hobbySaveEquip(_it);}}catch(_e4){toast("장착에 실패했어요","err");return;}sfxTick();toast(_it.label+(("bike"===_it.slot||/^kit_/.test(_id))?" 내 차고에 장착했어요":" 저장했어요"),"ok");renderShop();}return;}const _seg=t.closest("[data-shop-seg]");if(_seg){shopSeg=_seg.dataset.shopSeg==="hobby"?"hobby":"work";try{localStorage.setItem("rider_shop_segment_v1",shopSeg);}catch(_e){}sfxTick();renderShop();return;}const _vmt=t.closest("[data-v77-mode-tab]");if(_vmt){const _m=_vmt.dataset.v77ModeTab==="delivery"?"delivery":"casual";const _cur=(window.DualMode77?window.DualMode77.mode():"casual");if(_m!==_cur){try{if(window.__riderTour&&window.__riderTour.setMode)window.__riderTour.setMode(_m);}catch(_e){}}sfxTick();renderShop();return;}const _vlg=t.closest("#v77-shop-lobby");if(_vlg){try{closeSheet();}catch(_e){}setTimeout(function(){try{window.__riderTour&&window.__riderTour.openEquipLobby&&window.__riderTour.openEquipLobby();}catch(_e2){}},60);return;}const _vdg=t.closest("[data-v77-dgear]");if(_vdg){const _did=_vdg.dataset.v77Dgear;const _dslot=/^scooter_|^kit_/.test(_did)?"bike":(/^box_/.test(_did)?"box":"bike");try{if(window.DualMode77){window.DualMode77.equip(_dslot,_did);window.DualMode77.refresh();}}catch(_e3){}sfxTick();toast("장착 완료 · 지도 맥시미에 바로 반영됐어요","ok");renderShop();return;}const _sm=t.closest("[data-shop-main]");if(_sm){const _smv=_sm.dataset.shopMain;shopMain=_smv==="deco"?"deco":(_smv==="dress"?"dress":(_smv==="gear"?"gear":"fig"));sfxTick();renderShop();return;}const _fgf=t.closest("[data-fg-filter]");if(_fgf){figFilter=_fgf.dataset.fgFilter||"all";sfxTick();renderShop();return;}const _fgp=t.closest("[data-fg-pack]");if(_fgp){figPack=_fgp.dataset.fgPack||"all";sfxTick();renderShop();return;}const _fgc=t.closest("[data-fig-id]");if(_fgc&&!_fgc.closest(".fgd")){e.preventDefault();sfxTick();try{openFigurineDetail(_fgc.dataset.figId);}catch(err){try{window.__fgDetailErr=String((err&&err.stack)||err);}catch(_e){}say("피규어 상세를 열지 못했어요","err");}return;}const _pv=t.closest("[data-es-preview]");if(_pv){e.preventDefault();e.stopPropagation();try{const fn=window.__riderUtilityPreview;if(typeof fn==="function")fn(_pv.dataset.esPreview);else sfxTick();}catch(_e){}return;}if(t.closest("#fortune-draw")){const r=await drawFortuneOnce();if(r&&r.ok&&!r.already){say(`오늘의 운세 — +${r.awarded||0} RPM`,"ok");sfxTick();}else if(r&&r.already){say("오늘의 운세는 이미 뽑았어요","ok");}renderShop();return;}if(t.closest("[data-season-item]")){const sid=t.closest("[data-season-item]").dataset.seasonItem;shopType="all";shopRarity="all";sfxTick();const it=ECON_ITEM_MAP[sid];if(it){shopType=it.type;renderShop();const card=host.querySelector(`.es-card[data-es-item="${sid}"]`);if(card){try{card.scrollIntoView({behavior:"smooth",block:"center"});}catch(_){}}}return;}const rar=t.closest("[data-es-rarity]");if(rar&&(rar.classList.contains("chip")||rar.classList.contains("es-rar-t"))){shopRarity=rar.dataset.esRarity;renderShop();return;}const vb=t.closest("[data-es-view]");if(vb&&vb.classList.contains("es-viewbtn")){shopView=vb.dataset.esView==="owned"?"owned":"all";if(shopType!=="set"&&shopType!=="title"&&shopType!=="fx")shopType="set";shopRarity="all";renderShop();return;}const typ=t.closest("#es-type-chips [data-es-type]");if(typ){const _tt=typ.dataset.esType;shopType=(_tt==="title"||_tt==="fx")?_tt:"set";shopRarity="all";if(shopType==="fx")shopView="all";renderShop();return;}if(t.closest("#es-exchange-btn")){switchEconTab("max");return;}const ck=t.closest("#es-checkin-btn");if(ck){if(ck.disabled||ck.dataset.busy==="1")return;const _ckLabel='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8.5 15.5l2.3 2.3 4.7-4.8"/></svg><span id="acCtaText">오늘 출석 체크 · +30 RPM</span>';let r=null;let _timedOut=false;try{ck.dataset.busy="1";ck.disabled=true;ck.classList.add("loading");ck.setAttribute("aria-busy","true");ck.innerHTML='<span class="spinner" aria-hidden="true"></span><span>출석 확인 중…</span>';}catch(_e){}try{r=await withTimeout(checkin(),12000,"timeout");}catch(_e2){_timedOut=(_e2&&_e2.code)==="timeout";r={ok:false,code:(_e2&&_e2.code)||"error",msg:_timedOut?"응답이 늦어 출석 확인을 멈췄어요 — 다시 시도해 주세요":((_e2&&_e2.message)||"출석 확인에 실패했어요 — 다시 시도해 주세요")};}finally{try{delete ck.dataset.busy;if(r&&r.ok){ck.disabled=true;ck.classList.remove("loading");ck.removeAttribute("aria-busy");ck.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span id="acCtaText">출석 완료 · +30 RPM</span>';}else if(!r||!r.ok){ck.disabled=false;ck.classList.remove("loading");ck.removeAttribute("aria-busy");ck.classList.add("retry");ck.setAttribute("aria-label","출석 체크 다시 시도 — +30 RPM");ck.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8.5 15.5l2.3 2.3 4.7-4.8"/></svg><span id="acCtaText">출석 체크 다시 시도 · +30 RPM</span>';let _box=document.getElementById("acErrLine");if(!_box){_box=document.createElement("p");_box.id="acErrLine";_box.className="ac-info ac-err";const card=document.getElementById("attendCard");if(card)card.appendChild(_box);}if(_box)_box.textContent=String(r&&r.msg||"출석 확인에 실패했어요 — 다시 시도해 주세요");}}catch(_e3){}}if(!r||!r.ok){say((r&&r.msg)||"출석 확인에 실패했어요 — 다시 시도해 주세요","err");return;}try{const _er=document.getElementById("acErrLine");if(_er)_er.remove();}catch(_e4){}if(r.ok&&r.server===false)say("연결이 끊겨 이 기기에만 출석을 기록했어요 — 연결되면 서버에 반영돼요","ok");else if(r.ok)say(r.already?"\uc624\ub298 \ucd9c\uc11d\uc740 \uc774\ubbf8 \uc644\ub8cc\ud588\uc5b4\uc694":`출석 체크 완료 · +${r.granted.totalRpm!=null?r.granted.totalRpm:r.granted.rpm} RPM${(r.granted.bonusRpm||0)>0?` (7일 연속 +${r.granted.bonusRpm} 포함)`:""}${r.streak > 1 ? ` · 연속 ${r.streak}일` : ""}`,"ok");renderShop();return;}const _actEarly=t.closest("[data-es-action]");if(!_actEarly){const _demoT=t.closest("[data-es-demo]");if(_demoT){e.preventDefault();e.stopPropagation();sfxTick();const _dId=_demoT.dataset.esDemo;const _dIt=ECON_ITEM_MAP[_dId];if(_dIt&&(_dIt.type==="set"||sdIsThemePart(_dIt))){try{openSetDemo(_dId);}catch(_eD){}}else{openItemDetail(_dId);}return;}}const b=t.closest("[data-es-action]");if(!b||b.disabled)return;const id=b.dataset.esItem;const act=b.dataset.esAction;if(act==="buy"){const r=await purchase(id);if(r.ok)say(r.alreadyOwned?"\uc774\ubbf8 \ubcf4\uc720\ud55c \uc544\uc774\ud15c\uc774\uc5d0\uc694 \u2014 \ubc14\ub85c \uc7a5\ucc29\ud588\uc5b4\uc694":`${ECON_ITEM_MAP[id].name} 구매 완료 · 즉시 장착!`,"ok");else say(r.msg||"\uad6c\ub9e4\ud560 \uc218 \uc5c6\uc5b4\uc694","err");sfxTick();renderShop();}else if(act==="equip"){const it=ECON_ITEM_MAP[id];const r=it.type==="set"?await equipSet(id):await equip(it.type,id);if(r.ok){if(it.type==="set")say(`${it.name} — 지도·채팅·프로필·랭킹 4곳 적용 완료`,"ok");else say(`${it.name} 장착 완료`,"ok");}else say(r.msg||"\uc7a5\ucc29\ud560 \uc218 \uc5c6\uc5b4\uc694","err");sfxTick();renderShop();if(it.type==="set"&&r.ok)flashFxCards(id);}else if(act==="locked"){const it=ECON_ITEM_MAP[id];if(it){const _li=shopLockInfo(it);say(`${it.name} 잠김 — ${_li.full}`,"ok");}sfxTick();}});}let econTab="rpm";function switchEconTab(tab){econTab=tab==="max"?"max":"rpm";const tabs=$("#econ-tabs");if(tabs)tabs.querySelectorAll("[data-econ-tab]").forEach((b)=>{const on=b.dataset.econTab===econTab;b.classList.toggle("on",on);b.setAttribute("aria-selected",on?"true":"false");});const pr=$("#econ-panel-rpm"),pm=$("#econ-panel-max");if(pr)pr.classList.toggle("hidden",econTab!=="rpm");if(pm)pm.classList.toggle("hidden",econTab!=="max");if(econTab==="rpm")renderShop();else renderEconMax();return econTab;}function ledgerView(){return(E.ledger||[]).slice(0,14).map((r)=>({currency:r.currency==="RPM"?"RPM":"MAX",delta:Number(r.delta)||0,kind:r.kind||"",memo:r.memo||"",at:Number(r.at)||0}));}function econLedgerHTML(){const rows=ledgerView();if(!rows.length)return `<div class="econ-lg-empty">아직 내역이 없어요.</div>`;return rows.map((r)=>`<div class="econ-lg-row ${r.currency === "RPM" ? "rpm" : "max"}"><span class="econ-lg-amt">${r.delta >= 0 ? "+" : ""}${fmtInt(r.delta)} <em>${esc(r.currency)}</em></span><span class="econ-lg-memo">${esc(r.memo || r.kind || "내역")}</span><small class="econ-lg-at">${esc(fmtAgo(r.at))}</small></div>`).join("");}function renderEconMax(){const host=$("#econ-exchange-host");if(host){const inp0=host.querySelector("#ex-amount");const keep=inp0?inp0.value:"";renderExchange(keep);}const lg=$("#econ-max-ledger");if(lg)lg.innerHTML=econLedgerHTML();}function openEcon(tab){try{shopMain="fig";let _sm="mod";try{const _v=localStorage.getItem("rider_shop_main_v1");if(_v==="mod"||_v==="fig"||_v==="deco")_sm=_v;}catch(_e){}fsMain=_sm;fsSlot="fig";fsTab="all";fsGender="all";fsPreview=null;fsMslot="bike";figFilter="all";figSort="rarity_desc";shopSort="tier_asc";shopView="all";shopRarity="all";shopType=(fsMain==="deco")?"set":"all";setLineupView="set";sortMenu=null;}catch(e){}openSheet({title:"맥시미샵",desc:"",sheetClass:"sheet-econ sheet-fs",body:`<div class="econ-tabs" id="econ-tabs" role="tablist" aria-label="RPM 아이템샵 · MAX">
          <button class="econ-tab" type="button" role="tab" data-econ-tab="rpm" id="econ-tab-rpm" aria-selected="true">RPM</button>
          <button class="econ-tab" type="button" role="tab" data-econ-tab="max" id="econ-tab-max" aria-selected="false">MAX</button>
        </div>
        <div class="econ-panel" id="econ-panel-rpm"><div id="econ-shop-host" class="es-host"></div></div>
        <div class="econ-panel hidden" id="econ-panel-max">
          <button class="econ-max-back" type="button" id="econ-max-back" aria-label="맥시미샵으로 돌아가기">‹ 맥시미샵으로</button>
          <div class="econ-max-banner" id="econ-max-banner">MAX 유료 충전 · 정식 출시 예정</div>
          <div id="econ-exchange-host" class="ex-host"></div>
          <div class="econ-ledger-title">최근 내역</div>
          <div id="econ-max-ledger" class="econ-ledger"></div>
        </div>`,onMount(el){const tabs=el.querySelector("#econ-tabs");if(tabs)tabs.addEventListener("click",(e)=>{const b=e.target.closest&&e.target.closest("[data-econ-tab]");if(b){switchEconTab(b.dataset.econTab);sfxTick();}});const bk=el.querySelector("#econ-max-back");if(bk)bk.addEventListener("click",()=>{switchEconTab("rpm");sfxTick();});bindShop();bindExchange();switchEconTab(tab);},});}function openShop(opts){const _o=(opts&&typeof opts==="object")?opts:{};const _r=openEcon("rpm");try{if(_o.main&&["mod","fig","deco"].indexOf(_o.main)>=0){fsMain=_o.main;fsPreview=null;if(_o.main==="deco"){fsSlot="fig";if(shopType!=="title")shopType="set";}if(_o.slot)fsSlot=_o.slot;try{localStorage.setItem("rider_shop_main_v1",fsMain);}catch(_e){}renderShop();}}catch(_e){}return _r;}function openMaxTab(){return openEcon("max");}function renderExchange(amountHint){const host=$("#econ-exchange-host");if(!host)return;const amt=Math.max(0,Math.floor(Number(amountHint)||0));host.innerHTML=`
      <div class="ex-bal">
        <div class="ex-box"><small>보유 MAX</small><b id="ex-max">${fmtInt(E.max)}</b></div>
        <span class="ex-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></span>
        <div class="ex-box"><small>보유 RPM</small><b id="ex-rpm">${fmtInt(E.rpm)}</b></div>
      </div>
      <div class="ex-head">
        <div class="ex-title" id="econ-exchange-title">MAX → RPM 전환</div>
        <div class="ex-sub">1:1 전환 · 전환 후 되돌릴 수 없어요</div>
      </div>
      <div class="ex-presets" id="ex-presets">
        <button class="ex-quick" type="button" data-ex-amt="100">100</button>
        <button class="ex-quick" type="button" data-ex-amt="500">500</button>
        <button class="ex-quick" type="button" data-ex-amt="1000">1,000</button>
        <button class="ex-quick" type="button" data-ex-amt="all">전체</button>
      </div>
      <input class="ex-input" id="ex-amount" type="number" inputmode="numeric" min="1" placeholder="전환할 MAX 입력" value="${amt || ""}">
      <div class="ex-preview" id="ex-preview">${amt ? `${fmtInt(amt)} MAX → ${fmtInt(amt)} RPM` : ""}</div>
      <button class="btn btn-primary btn-lg btn-block ex-go" id="ex-go" type="button">RPM으로 전환</button>
      <details class="ex-guide"><summary>이용 안내</summary><div class="hint" style="margin-top:6px">RPM → MAX 역방향 교환은 서버에서도 차단돼요. 업적·칭송 아이템은 교환·충전으로 얻을 수 없고 실제 기록 달성 시에만 해금돼요.</div></details>
      <div class="ex-err hidden" id="ex-err"></div>`;}function bindExchange(){const host=$("#econ-exchange-host");if(!host||host.dataset.bound==="1")return;host.dataset.bound="1";const showErr=(m)=>{const er=$("#ex-err");if(er){er.textContent=m||"";er.classList.toggle("hidden",!m);}};host.addEventListener("click",async(e)=>{const t=e.target;if(!t||!t.closest)return;const pre=t.closest("[data-ex-amt]");if(pre){const v=pre.dataset.exAmt==="all"?E.max:Number(pre.dataset.exAmt)||0;const inp=$("#ex-amount");if(inp)inp.value=v?String(v):"";const pv=$("#ex-preview");if(pv)pv.textContent=v?`${fmtInt(v)} MAX → ${fmtInt(v)} RPM`:"";showErr("");return;}if(t.closest("#ex-go")){const inp=$("#ex-amount");const amt=Math.floor(Number(inp&&inp.value)||0);const r=await exchangeMaxToRpm(amt);if(!r.ok){showErr(r.msg||"\uad50\ud658\ud560 \uc218 \uc5c6\uc5b4\uc694");say(r.msg||"\uad50\ud658\ud560 \uc218 \uc5c6\uc5b4\uc694","err");return;}showErr("");say(`${fmtInt(amt)} MAX → ${fmtInt(amt)} RPM 교환 완료 (1:1)`,"ok");sfxTick();renderEconMax();return;}});host.addEventListener("input",(e)=>{const t=e.target;if(!t||t.id!=="ex-amount")return;const amt=Math.floor(Number(t.value)||0);const pv=$("#ex-preview");if(pv)pv.textContent=amt?`${fmtInt(amt)} MAX → ${fmtInt(amt)} RPM`:"";showErr("");});}function publicProfileFromLocal(){const eq=equippedSummary();const lv=levelInfo(xpNow());const ach=achievementsView();let today=null;try{today=ctx.homeToday?ctx.homeToday():null;}catch(e){}return{uid:myId(),name:myName(),isMe:true,maskedName:myName(),level:lv.level,levelTitle:lv.title,xp:lv.xp,nextXp:lv.nextXp,levelPct:lv.pct,statusText:E.statusText||"",timeTitle:timeTitleNow(),streakDays:streakDaysNow(),attendanceDays:attendanceDaysNow(),totalKm:totalKmNow(),reviews:reviewsCountNow(),safekm:safeKmNow(),equipped:eq,achievements:ach,serverVerified:!!E.server,badges:badgeProgress().map((b)=>({code:b.code,name:b.name,unlocked:b.unlocked,cat:b.cat,catLabel:b.catLabel,progress:b.progress,need:b.need,rpm:b.rpm,claimed:b.claimed})),bike:(()=>{try{return ctx.homeBike?ctx.homeBike():"";}catch(e){return"";}})(),region:(()=>{try{return ctx.homeRegion?ctx.homeRegion():"";}catch(e){return"";}})(),ownedTitles:Array.from(ownedTitleIdSetNow()),ownedBadges:badgeProgress().filter((b)=>b.unlocked).map((b)=>b.code),today};}function miniProfileFromMember(m){const name=m&&m.me?myName():maskPublicId((m&&m.name)||"라이더");const h=(m&&m.home)||{};const _lk=(m&&m.look&&typeof m.look==="object")?m.look:null;const _figId=String((m&&(m.fig||m.figurine))||(_lk&&_lk.figurine)||h.figurine||"").trim();const stats=(m&&m.stats)||null;const moodKey=h.mood||"",moodDef=CY_MOODS.find((x)=>x.key===moodKey);let today=null;if(stats){today={calls:stats.counts&&typeof stats.counts.done==="number"?stats.counts.done:null,km:+(Number(stats.distanceKm)||0).toFixed(1),score:Math.round(Number(stats.score)||0)};}return{uid:(m&&m.id)||"",name,isMe:!!(m&&m.me),maskedName:name,level:Number(h.level)||1,levelTitle:levelTitleOf(Number(h.level)||1),xp:0,nextXp:50,levelPct:0,statusText:String(h.statusText||"").slice(0,24),timeTitle:"올데이 철인 라이더",streakDays:0,attendanceDays:0,totalKm:0,reviews:0,safekm:0,equipped:{border:h.borderName||"클래식 블랙",borderId:h.border||(_lk&&_lk.border)||"bd_classic",bubble:h.bubbleName||"스탠다드 다크",bubbleId:h.bubble||"bb_standard",title:(ECON_ITEM_MAP[h.title||(_lk&&_lk.title)]||{}).name||h.titleName||"신입 라이더",titleId:h.title||(_lk&&_lk.title)||"tt_rookie",skin:h.skinName||"딥 블랙",skinId:h.skin||"sk_deepblack",badge:h.badgeName||"",badgeId:h.badge||"",effectId:h.effect||"ef_none",effectName:(ECON_ITEM_MAP[h.effect]||{}).name||"",figurineId:normalizeFigId(_figId||h.figurine),figurine:(ECON_ITEM_MAP[normalizeFigId(_figId||h.figurine)]||{}).name||"",bikePaintId:bikePaintNormId(h.bikePaint||"bp_stock")},achievements:achievementsView().map((a)=>({...a,progress:0,unlocked:false})),badges:[],serverVerified:false,isOtherFallback:true,bike:String(h.bike||"").slice(0,20),region:String(h.region||"").slice(0,20),mood:moodDef?{key:moodDef.key,label:moodDef.label}:{key:"",label:""},ownedTitles:Array.isArray(h.titles)?h.titles.slice(0,520):null,ownedBadges:Array.isArray(h.badges)?h.badges.slice(0,80):null,today};}let cyTab="home",cyEditOpen=false;
 
let tbTab="title",tbStatus="all",tbCat="all",tbBadgeCat="all",tbFocus="",tbOwner=null;

function cyPhotoOf(p){try{if(p&&p.isMe&&ctx.S&&ctx.S.profile)return String(ctx.S.profile.photo||"");}catch(e){}return"";}

function ownedTitleIdSetNow(){const out=new Set();try{for(const it of ECON_ITEMS){if(it.type!=="title")continue;if(isOwned(it))out.add(it.id);}}catch(e){}return out;}
function titleBookItems(){
  const amap={};try{for(const a of achievementsView())amap[a.code]=a;}catch(e){}
  const tbHist={total:0,b:[0,0,0,0,0,0,0]};try{const arr=Array.isArray(E.timeHist)?E.timeHist:[];for(let h=0;h<24;h++){const n=Math.max(0,Number(arr[h])||0);if(!n)continue;tbHist.total+=n;tbHist.b[timeBucketIndex(h)]+=n;}}catch(e){}
  const rorder=ECON_RARITY_ORDER;
  const list=[];
  for(const it of ECON_ITEMS){
    if(it.type!=="title")continue;
    let owned=false;try{owned=isOwned(it);}catch(e){owned=false;}
    let cond="",prog="",pct=0,hasProg=false,raw=0,need=0,unit="",sortKey=0;
    if(it.honor){
      const h=it.honor||{};const hp=honorProgress(it)||{};
      unit=h.unit||"건";need=Math.max(1,Number(h.need)||1);
      const nt=hp.needText||v108NeedText(need,unit);
      const _k=String(h.kind||""),_lb=String(h.label||"업적");
      const _cm={deliveries:"배달 완료",attendance:"출석·운행",streak:"연속 운행",weekend:"주말 운행",tripTimeHours:"누적 운행 시간",maxSpeed:"최고 속도",maxDayKm:"하루 최장 주행",totalKm:"누적 운행 거리(모드별)",totalAllKm:"총 운행 거리(전 모드)",safekm:"무과속 주행",reviews:"영수증 후기",friends:"라이더 친구",cheersSent:"보낸 응원(커피 콕)",guestbookWrites:"방명록 작성",homeVisits:"미니홈 방문",statusSet:"상태 메시지 설정",moodSet:"기분 설정",hazardReports:"안전 제보",restroomAdds:"화장실 등록",restVerifies:"화장실 교차인증",fuelReports:"주유가 제보",centerReviews:"정비소 후기",bikeReviews:"바이크 후기",receipts:"영수증 정리",expenseEntries:"지출 기록",pinsSaved:"핀 저장",invites:"친구 초대",steps:"걸음 수",rainRides:"비 오는 날 운행",snowRides:"눈 오는 날 운행",heatRides:"폭염 운행",coldRides:"영하 운행"};
      cond=`${_cm[_k]||_lb} ${nt} 달성`;
      raw=Math.max(0,Number(hp.raw)||0);
      prog=`${fmtInt(Math.min(raw,need))}${unit?" "+unit:""} / ${nt}`;
      pct=Math.max(0,Math.min(100,Number(hp.pct)||0));hasProg=true;sortKey=need;
    } else if(it.timeTitle){
       
      const b=ECON_TIME_BUCKETS.find((x)=>x.code===it.id)||null;
      if(b){
        const bi=ECON_TIME_BUCKETS.indexOf(b);raw=Math.max(0,Number(tbHist.b[bi])||0);const ratio=tbHist.total?raw/tbHist.total:0;
        const from=String(b.from).padStart(2,"0"),to=String(b.to%24).padStart(2,"0");need=3;unit="회";
        cond=`${from}~${to}시 운행 3회 이상 · 비중 25%↑`;prog=`${fmtInt(raw)}회 / ${need}회 · 비중 ${Math.round(ratio*100)}%`;
        pct=Math.round(Math.min(100,Math.min(raw/need*100,ratio*400)));
      } else if(it.id==="tt_weekend_warrior"){
        raw=Math.max(0,Math.floor(Number(E.weekendCount)||0));need=5;unit="일";cond="주말 운행 5회 이상";prog=`${fmtInt(Math.min(raw,need))}일 / ${need}일`;pct=Math.min(100,Math.round(raw/need*100));
      } else if(it.id==="tt_allday_iron"){
        const covered=[0,2,4,6].filter((k)=>(tbHist.b[k]||0)>=1).length;raw=covered;need=4;unit="대";
        cond="새벽·점심·골든·심야 4대 시간대 모두 운행 · 총 10회 이상";prog=`${covered}/4 시간대 · 총 ${fmtInt(tbHist.total)}회`;
        pct=Math.round(Math.min(100,Math.min(covered/4*100,tbHist.total/10*100)));
      } else {need=1;unit="회";cond="시간대 조건 달성 시 자동 해금";prog=owned?"달성":"미달성";pct=owned?100:0;}
      hasProg=true;sortKey=1;
    } else if(it.ach){
      const def=ECON_ACH_MAP[it.ach]||null;const a=amap[it.ach]||null;
      cond=def?`업적 달성 — ${def.name}`:"업적 달성 시 자동 지급";
      if(def&&a){need=Math.max(1,Number(def.need)||1);unit=def.unit||"";raw=Math.max(0,Number(a.progress)||0);prog=`${fmtInt(raw)} / ${fmtInt(need)}${unit}`;pct=Math.min(100,Math.round(raw/need*100));hasProg=true;sortKey=need;}
    } else if(it.grantOnly){
      cond="한정판 지급 — 운영 이벤트·관리자 지급 전용";prog=owned?"보유":"한정 지급";pct=owned?100:0;sortKey=0;
    } else if(it.default){
      cond="기본 지급 — 모든 라이더";prog="기본 보유";pct=100;sortKey=0;
    } else {
      const price=Math.max(0,Math.floor(Number(it.price)||0));let extra="";
      try{const ms=seasonRemainingMs(it);if(it.season&&ms!=null)extra=ms>0?` · ${it.season.label||"시즌"} ${Math.max(0,Math.ceil(ms/86400000))}일 남음`:" · 판매 마감";}catch(e){}
      cond=`아이템샵에서 ${fmtInt(price)} RPM으로 구매${extra}`;prog=owned?"구매 완료":"미구매";pct=owned?100:0;sortKey=price;
    }
    const rk=String(it.rarity||"common");
    list.push({id:it.id,name:it.name,rarity:rk,rar:tbRarLabel(rk),rarRank:Math.max(0,rorder.indexOf(rk)),cat:tbCatOf(it),owned,equipped:false,cond,prog,hasProg,pct:Math.max(0,Math.min(100,Math.round(pct))),raw,need,unit,sortKey});
  }
  return list;
}
function titleBookVM(p){
  const isMe=!!(p&&p.isMe);
  const items=titleBookItems();
  const eqId=(p&&p.equipped&&p.equipped.titleId)||"tt_rookie";
  let ownedSet=null;
  if(isMe)ownedSet=ownedTitleIdSetNow();
  else{ownedSet=new Set(Array.isArray(p&&p.ownedTitles)?p.ownedTitles:[]);if(eqId)ownedSet.add(eqId);}
  let ownedN=0;
  for(const x of items){const o=ownedSet.has(x.id);x.owned=o;x.equipped=!!(x.id===eqId&&o);if(o)ownedN++;}
   
  if(!isMe){for(const x of items){x.prog="";x.hasProg=false;x.pct=x.owned?100:0;}}
  let bp=[];try{bp=badgeProgress();}catch(e){bp=[];}
  const bset=isMe?new Set(bp.filter((b)=>b.unlocked).map((b)=>b.code)):(Array.isArray(p&&p.ownedBadges)?new Set(p.ownedBadges):null);
  const badgeKnown=isMe||!!bset;
  const badges=bp.map((b)=>({code:b.code,cat:b.cat,catLabel:b.catLabel,kind:b.kind,name:b.name,need:b.need,unit:b.unit,rpm:b.rpm,raw:isMe?(Number(b.raw)||0):null,progress:isMe?(Number(b.progress)||0):null,pct:isMe?(Number(b.pct)||0):0,unlocked:!!(bset&&bset.has(b.code)),claimed:isMe?!!b.claimed:false,known:badgeKnown}));
  return {isMe,ownerName:(p&&p.name)||"라이더",tab:tbTab,status:tbStatus,cat:tbCat,badgeCat:tbBadgeCat,focus:tbFocus,items,ownedCount:ownedN,totalCount:items.length,equippedId:eqId,badges,badgeCats:ECON_BADGE_CATS.map((c)=>({key:c.key,label:c.label})),badgeOwnedCount:badges.filter((b)=>b.unlocked).length,badgeTotal:badges.length,ownedKnown:isMe||Array.isArray(p&&p.ownedTitles),badgeKnown};
}
function titleBookDraw(host){
  if(!host)return;
  host.innerHTML=tbTitleBookHTML(titleBookVM(tbOwner));
  try{if(tbFocus){const el=host.querySelector(`[data-tb-item="${tbFocus}"], [data-tb-badge="${tbFocus}"]`);if(el){el.classList.add("tb-focus");try{el.scrollIntoView({block:"center"});}catch(e){}}tbFocus="";}}catch(e){}
}
async function equipRepresentativeTitle(id){
  const it=ECON_ITEM_MAP[id];
  if(!it||it.type!=="title")return{ok:false};
  if(!isOwned(it)){const li=shopLockInfo(it);say(`${it.name} — ${li.full}`,"ok");return{ok:false,locked:true};}
  if(E.equipped.title===id)return{ok:true,already:true};
  const r=await equip("title",id);
  if(r&&r.ok){
    say(`대표 칭호로 장착했어요 — ${it.name}`,"ok");try{sfxTick();}catch(e){}
    try{const pv=(miniProfileData&&miniProfileData.isMe)?miniProfileData:((tbOwner&&tbOwner.isMe)?tbOwner:null);if(pv){const np=publicProfileFromLocal();np.visits=pv.visits;np.guestbook=pv.guestbook;np.mood=pv.mood;np.pinMeta=pv.pinMeta;if(miniProfileData&&miniProfileData.isMe)miniProfileData=np;if(tbOwner&&tbOwner.isMe)tbOwner=np;}}catch(e){}
  } else say((r&&r.msg)||"대표 칭호로 장착하지 못했어요","err");
  return r||{ok:false};
}
function openTitleBook(tab,focus,owner){
  const p=owner||miniProfileData||publicProfileFromLocal();
  tbOwner=p;tbTab=(tab==="badge")?"badge":"title";
  tbStatus=(p&&p.isMe)?"all":"owned";tbCat="all";tbBadgeCat="all";tbFocus=String(focus||"");
  let hostRef=null;
  openSheet({title:(p&&p.isMe)?"칭호 북":`${(p&&p.name)||"라이더"}님의 칭호 북`,desc:(p&&p.isMe)?"보유·미보유 칭호와 획득 조건을 한눈에 · 대표 칭호 1개 장착":"보유 칭호와 획득 조건을 한눈에",sheetClass:"sheet-titlebook",body:`<div id="tb-host" class="tb-host-root"></div>`,onMount(el){
    const host=el.querySelector("#tb-host");hostRef=host;
    host.addEventListener("click",async(ev)=>{
      const t=ev.target&&ev.target.closest?ev.target.closest("[data-tb-tab],[data-tb-status],[data-tb-cat],[data-tb-bcat],[data-tb-item]"):null;
      if(!t)return;
      if(t.dataset.tbTab!==undefined){const k=t.dataset.tbTab==="badge"?"badge":"title";if(k!==tbTab){tbTab=k;tbFocus="";try{sfxTick();}catch(e){}titleBookDraw(host);}return;}
      if(t.dataset.tbStatus!==undefined){tbStatus=t.dataset.tbStatus;try{sfxTick();}catch(e){}titleBookDraw(host);return;}
      if(t.dataset.tbCat!==undefined){tbCat=t.dataset.tbCat;try{sfxTick();}catch(e){}titleBookDraw(host);return;}
      if(t.dataset.tbBcat!==undefined){tbBadgeCat=t.dataset.tbBcat;try{sfxTick();}catch(e){}titleBookDraw(host);return;}
      if(t.dataset.tbItem!==undefined){
        const id=t.dataset.tbItem;const act=t.dataset.tbAct||"info";
        if(act==="equip"){const r=await equipRepresentativeTitle(id);if(r&&r.ok){tbFocus=id;titleBookDraw(host);}}
        else if(act==="locked"){const it=ECON_ITEM_MAP[id];if(it){const li=shopLockInfo(it);say(`${it.name} 잠김 — ${li.full}`,"ok");try{sfxTick();}catch(e){}}}
        else if(act==="info"){const it=ECON_ITEM_MAP[id];if(it){const li=shopLockInfo(it);say(`${it.name} — ${li.short}`,"ok");}}
        return;
      }
    });
    titleBookDraw(host);
  },onClose(){tbFocus="";}});
}

function miniProfileHTML(p){const effId=p.equipped.effectId||p.equipped.effect||"ef_none";const effCls=effId&&effId!=="ef_none"?` nke-${esc(effId)}`:"";const fr=(()=>{try{return p.isMe?"me":(ctx.friendStateOf?ctx.friendStateOf(p.name):"none");}catch(e){return"none";}})();const isFriend=fr==="friend";const cheerList=(()=>{try{return (!p.isMe&&isFriend&&ctx.cheersFor)?ctx.cheersFor(p.uid||p.name):[];}catch(e){return[];}})();const timeProg=(()=>{try{return (p.isMe&&ctx.timeProgress)?ctx.timeProgress():[];}catch(e){return[];}})();const skin=p.equipped.skinId||"sk_deepblack";const border=p.equipped.borderId||"bd_classic";const bubble=p.equipped.bubbleId||"bb_standard";const titleId=p.equipped.titleId||"tt_rookie";const _fxTier=(()=>{let best=0;for(const id of [border,bubble,effId,skin]){const mm=/^set_(\d\d)_/.exec(String(id||""));if(mm){const nn=parseInt(mm[1],10);if(nn>=1&&nn<=10)best=Math.max(best,nn);}}return best;})();const _fxSheet=_fxTier&&window.__fxSheetURLOfTier?window.__fxSheetURLOfTier(_fxTier):"";const _fxTierCls=["","common","rare","unique","legend","mythic","master","grand","imperial","eternal","maximum-black"];const _fxCls=_fxTier?` fx-tier-${_fxTier} tier-${_fxTierCls[_fxTier]}`:"";const xpNext=p.nextXp==null?"":` · 다음 레벨까지 ${Math.max(0, (p.nextXp || 0) - (p.xp || 0))} XP`;const visits=p.visits||{today:0,total:0};const moodKey=(p.mood&&p.mood.key)||"";const moodLabelTxt=(p.mood&&p.mood.label)||CY_MOODS.filter((m)=>m.key===moodKey).map((m)=>m.label)[0]||"";const gb=Array.isArray(p.guestbook)?p.guestbook:[];const today=p.today||null;const photo=cyPhotoOf(p);const bubbleTxt=String(p.statusText||"").trim()||"오늘도 안전운전!";const _figId=(p.equipped&&p.equipped.figurineId)||FIG_DEFAULT_ID;const _fig=figOf(_figId);const _heroLs=(()=>{try{return localStorage.getItem("rider_profile_hero_v1")==="photo"?"photo":"fig";}catch(e){return "fig";}})();const _photoHero=!!(photo&&_heroLs==="photo");const _tierKey=tierKeyOf(_fig.rarity||"common");const _tierT=tierThemeOf(_tierKey);const _tierLbl=(_fig.rarityLabel||_tierT.label||"일반");const _gfIt=groundFxItemOf(effId);const _gfLvl=_gfIt?_gfIt.fxLvl:groundFxDefaultLv(_fig.rarity||"common");const _gfCls=_gfIt?`gf-${_gfIt.fxColor} gf-lv${_gfIt.fxLvl}`:`gf-tier gf-lv${_gfLvl}`;const _gfKey=_gfIt?_gfIt.id:"tier";const _gfStyle=` style="--hero-gf-w:${FX_GROUND_WIDTHS[_gfLvl]||"88%"}${_gfIt?`;--gf-glow:${FX_GROUND_GLOW[_gfIt.fxColor]||"rgba(255,255,255,.55)"}`:""}${(window.__AURA_V43111__&&typeof window.__AURA_V43111__.styleVars==="function")?window.__AURA_V43111__.styleVars(_fig.id):""}"`;const _bpId=bikePaintNormId(p.equipped&&(p.equipped.bikePaintId||p.equipped.bikePaint));const _bpF=bpFigFilter(_bpId);const figHeroHtml=`<div class="cy-hero${_photoHero?" photo-mode":""}" id="cy-fighero" data-fig-id="${esc(_fig.id)}" data-hero-mode="${_photoHero?"photo":"fig"}" data-tier="${esc(_tierKey)}" data-ground-fx="${esc(_gfKey)}" data-bike-paint="${esc(_bpId)}"${_gfStyle} aria-label="내 맥시미 — ${esc(_fig.name)}">
      <i class="cy-hero-aura" aria-hidden="true"></i><i class="cy-hero-floor" aria-hidden="true"></i><span class="cy-ground gfx ${_gfCls}" aria-hidden="true">${groundFxLayersHTML()}</span>
      <div class="cy-visits" id="cy-visits" aria-label="프로필 방문자"><span>TODAY <b id="cy-visit-today">${fmtInt(visits.today||0)}</b></span><i>·</i><span>TOTAL <b id="cy-visit-total">${fmtInt(visits.total||0)}</b></span></div>
      <div class="cy-hero-art">${_photoHero?`<img class="cy-hero-photo" src="${esc(photo)}" alt="프로필 사진">`:`<img class="cy-hero-fig" src="${esc(figAssetURL(_fig.id))}" alt="${esc(_fig.name)}" width="864" height="1152" decoding="async" onerror="this.style.display='none'"${_bpF?` data-bike-paint="${esc(_bpId)}" style="filter:${_bpF}"`:""}>`}</div>${_photoHero?"":((window.__AURA_V43111__&&typeof window.__AURA_V43111__.overlayHTML==="function")?window.__AURA_V43111__.overlayHTML():"")}
    </div>
    <div class="cy-hero-foot"><span class="cy-tier-badge" id="cy-tier-badge" data-tier="${esc(_tierKey)}"><i aria-hidden="true"></i>${esc(_tierLbl)}</span><span class="cy-hero-name" id="cy-fighero-name">${_photoHero?"내 프로필 사진":esc(_fig.name)}</span>${_bpId!=="bp_stock"?`<span class="cy-bp-chip" id="cy-bp-chip" data-bike-paint="${esc(_bpId)}"><i aria-hidden="true" style="--bp-sw:${esc(bikePaintHexOf(_bpId))}"></i>${esc(bikePaintShortOf(_bpId))}</span>`:""}${(p.isMe&&photo)?`<button class="cy-hero-toggle" type="button" id="cy-hero-toggle">${_photoHero?"피규어로 보기":"내 사진으로 보기"}</button>`:""}</div>`;const todayLine=today?`<div class="cy-today" id="cy-today"><div class="cy-today-grid"><div class="cy-td"><small>오늘 배달</small><b>${today.calls==null?"—":fmtInt(today.calls)+"건"}</b></div><div class="cy-td"><small>오늘 운행</small><b>${fmtInt(today.km||0)} km</b></div><div class="cy-td"><small>안전점수</small><b>${today.score?fmtInt(today.score)+"점":"—"}</b></div></div></div>`:`<div class="cy-today muted" id="cy-today">오늘 기록은 친구·같은 크루방에 함께 있을 때 표시돼요</div>`;const ownedTitleDefs=(()=>{try{let ids=[];if(p.isMe)ids=Array.from(ownedTitleIdSetNow());else if(Array.isArray(p.ownedTitles))ids=p.ownedTitles.slice();else ids=titleId?[titleId]:[];if(titleId&&!ids.includes(titleId))ids.unshift(titleId);return ids.map((id)=>ECON_ITEM_MAP[id]).filter((x)=>x&&x.type==="title");}catch(e){return[];}})();
const ownedTitleSorted=ownedTitleDefs.slice().sort((a,b)=>(b.id===titleId?1:0)-(a.id===titleId?1:0)||(Math.max(0,ECON_RARITY_ORDER.indexOf(b.rarity))-Math.max(0,ECON_RARITY_ORDER.indexOf(a.rarity)))||String(a.name||"").localeCompare(String(b.name||""),"ko"));
const earnedBadges=(()=>{try{if(p.isMe)return badgeProgress().filter((b)=>b.unlocked).map((b)=>({code:b.code,name:b.name}));if(Array.isArray(p.ownedBadges))return p.ownedBadges.map((c)=>{const b=ECON_BADGES.find((x)=>x.code===c);return b?{code:b.code,name:b.name}:null;}).filter(Boolean);return (p.badges||[]).filter((b)=>b.unlocked).map((b)=>({code:b.code||b.name,name:b.name}));}catch(e){return[];}})();
const _tbChipHtml=(t)=>{const on=t.id===titleId;return `<button class="cy-earned-chip title${on?" on rep":""}" type="button" data-cy-title-id="${esc(t.id)}" aria-label="${esc(t.name)} ${on?"대표 칭호":(p.isMe?"대표로 장착":"칭호 북에서 보기")}">${on?'<span class="cy-earned-crown" aria-hidden="true">♛</span>':""}${esc(t.name)}</button>`;};
const earnedHtml=`<div class="cy-earned-sec"><div class="cy-sec-lbl">보유 칭호 <b>${ownedTitleSorted.length}</b></div><div class="cy-earned-chips" id="cy-earned-titles">${ownedTitleSorted.length?ownedTitleSorted.slice(0,9).map(_tbChipHtml).join(""):'<span class="cy-earned-empty">아직 보유한 칭호가 없어요</span>'}<button class="cy-earned-more" type="button" data-cy-open-book="title" aria-label="칭호 북 열기">칭호 북${ownedTitleSorted.length?` ${ownedTitleSorted.length}종`:""} 보기 ›</button></div></div><div class="cy-earned-sec"><div class="cy-sec-lbl">보유 배지 <b>${earnedBadges.length}</b></div><div class="cy-earned-chips" id="cy-earned-badges">${earnedBadges.length?earnedBadges.slice(0,9).map((b)=>`<button class="cy-earned-chip badge" type="button" data-cy-badge-code="${esc(b.code)}" title="${esc(b.name)}">${esc(b.name)}</button>`).join(""):'<span class="cy-earned-empty">아직 보유한 배지가 없어요</span>'}<button class="cy-earned-more" type="button" data-cy-open-book="badge" aria-label="배지 도감 열기">배지 도감 보기 ›</button></div></div>`;const gbHtml=gb.slice(0,12).map((x)=>`<div class="cy-gb-row" data-cy-gb-at="${esc(String(x.at||""))}"><b>${esc(x.by||"라이더")}</b><span>${esc(x.text||"")}</span><small>${(()=>{try{return fmtAgo(x.at);}catch(err){return"";}})()}</small>${p.isMe?`<button class="cy-gb-del" type="button" data-cy-gb-del="${esc(String(x.at||""))}" aria-label="방명록 삭제" title="방명록 삭제">✕</button>`:""}</div>`).join(""); 
const gbAddHtml=p.isMe?"":(isFriend?`<div class="cy-gb-add" id="cy-gb-add"><input type="text" id="cy-gb-input" maxlength="40" placeholder="한줄 방명록 남기기 (40자)" autocomplete="off"><button class="btn btn-primary btn-sm" type="button" id="cy-gb-btn">등록</button></div>`:`<div class="cy-lock-box" id="cy-gb-lock">친구 수락 후에 한줄 방명록 · 1:1 통화/콕 · 크루방 초대 · 커피/핫팩 응원을 보낼 수 있어요.</div>`);const homePanel=`<div class="cy-panel" id="cy-panel-home" data-cy-panel="home">
      ${todayLine}
      <div class="cy-career" id="cy-career" aria-label="커리어 요약"><div class="cy-cs"><small>연속 출근</small><b>${p.streakDays || 0}일</b></div>${p.isMe?`<div class="cy-cs cy-cs-km" data-own-km="mode"><small>누적 운행(모드별)</small><b>${fmtInt(p.totalKm || 0)} km</b></div><div class="cy-cs cy-cs-km" data-own-km="total"><small>총 운행 거리(전 모드)</small><b>${fmtInt(totalAllKmNow())} km</b></div>`:""}<div class="cy-cs"><small>영수증 후기</small><b>${p.reviews || 0}건</b></div>${p.isMe?`<div class="cy-cs cy-cs-km" data-own-km="safe"><small>무과속</small><b>${fmtInt(p.safekm || 0)} km</b></div>`:""}</div>
      <div class="cy-bikerow" id="cy-bikerow"><div class="cy-bk"><small>내 바이크</small><b>${esc(p.bike || "미설정")}</b></div><div class="cy-bk"><small>주 활동 지역</small><b>${esc(p.region || "미설정")}</b></div></div>
      ${earnedHtml}
      <div class="cy-equip-line"><button class="cy-shop-link" type="button" data-cy-shop="1" aria-label="아이템샵에서 보기">장착 테두리 <b>${esc(p.equipped.border || "클래식 블랙")}</b> · 말풍선 <b>${esc(p.equipped.bubble || "스탠다드 다크")}</b> · 배경 <b>${esc(p.equipped.skin || "딥 블랙")}</b>${p.isMe?"":" <em>[샵에서 보기]</em>"}</button></div>
      ${p.isMe?`<div class="cy-actions" id="cy-actions"><button class="btn btn-primary btn-sm" type="button" id="cy-edit-profile">프로필 수정</button><button class="btn btn-ghost btn-sm" type="button" id="cy-dressup">꾸미기</button><button class="btn btn-ghost btn-sm" type="button" id="cy-shop">샵 가기</button></div>`:(p.readOnly?`<div class="cy-readonly-note" id="cy-readonly-note">랭킹에서 구경하는 프로필이에요 — 친구 신청·위치공유·지도 핀은 없어요. 친구 추가는 초대 링크·QR·비공개 크루방으로만.</div>`:(isFriend?`<div class="cy-actions" id="cy-actions"><button class="btn btn-primary btn-sm" type="button" id="cy-friend-call">1:1 통화·콕</button><button class="btn btn-ghost btn-sm" type="button" id="cy-friend-invite">크루방 초대</button></div>`:`<div class="cy-friend-box" id="cy-friend-box"><button class="cy-friend-btn" type="button" id="cy-friend-req" ${fr==="pending"?"disabled":""}>${fr==="pending"?"친구 신청 완료 · 수락 대기 중":"친구 신청"}</button></div>`))}
      ${(!p.isMe&&isFriend)?`<div class="cy-cheer-row" id="cy-cheer-row"><button class="cy-cheer-btn" type="button" data-cy-cheer="coffee">커피 한 잔 콕</button><button class="cy-cheer-btn" type="button" data-cy-cheer="hotpack">핫팩 한 잔 콕</button></div>${cheerList.length?`<div class="cy-cheer-list">${cheerList.slice(0,6).map((c)=>`<span class="cy-cheer-chip">${c&&c.kind==="hotpack"?"핫팩":"커피"} · ${esc((c&&c.by)||"라이더")}</span>`).join("")}</div>`:""}`:""}
    </div>`;
const gbPanel=`<div class="cy-panel hidden" id="cy-panel-gb" data-cy-panel="gb"><div class="cy-gb-title">한줄 방명록 ${gb.length?`<em>${gb.length}</em>`:""}</div><div class="cy-gb" id="cy-gb">${gbHtml||(p.isMe?'<div class="cy-gb-empty" id="cy-gb-empty-me">아직 받은 한줄 방명록이 없어요 — 다른 라이더가 내 프로필에 한 줄을 남길 수 있어요.</div>':'<div class="cy-gb-empty">첫 방명록을 남겨 주세요 — 응원·안부 한 줄!</div>')}</div>${gbAddHtml}</div>`;
const _tbvm=titleBookVM(p);const _dexGoals=_tbvm.items.filter((x)=>!x.owned&&x.hasProg).slice().sort((a,b)=>(b.pct-a.pct)||((a.sortKey||0)-(b.sortKey||0))||String(a.name||"").localeCompare(String(b.name||""),"ko")).slice(0,5);
const dexPanel=`<div class="cy-panel hidden" id="cy-panel-dex" data-cy-panel="dex">
  <div class="cy-dex-cards">
    <button class="cy-dex-card" type="button" data-cy-open-book="title" aria-label="칭호 북 열기"><span class="cy-dex-ic" aria-hidden="true">♛</span><span class="cy-dex-tx"><b>칭호 북</b><small>보유 ${fmtInt(_tbvm.ownedCount)} / ${fmtInt(_tbvm.totalCount)} · 획득 조건·진행도</small></span><span class="cy-dex-go" aria-hidden="true">›</span></button>
    <button class="cy-dex-card" type="button" data-cy-open-book="badge" aria-label="배지 도감 열기"><span class="cy-dex-ic" aria-hidden="true">✦</span><span class="cy-dex-tx"><b>배지 도감</b><small>보유 ${fmtInt(_tbvm.badgeOwnedCount)} / ${fmtInt(_tbvm.badgeTotal)} · 달성 보상 RPM</small></span><span class="cy-dex-go" aria-hidden="true">›</span></button>
  </div>
  <div class="cy-dex-hint">${p.isMe?"칭호 북에서 보유 칭호를 눌러 대표 칭호로 장착하고, 미보유 칭호는 획득 조건과 진행도를 확인해 보세요.":"보유 칭호는 눌러서 획득 조건을 확인할 수 있어요. 진행도는 본인에게만 표시돼요."}</div>
  ${_dexGoals.length?`<div class="cy-dex-goals"><div class="cy-dex-goals-t">${p.isMe?"다음 목표 칭호":"가까운 칭호"}</div>${_dexGoals.map((x)=>`<button class="cy-dex-row" type="button" data-cy-open-book="title" data-cy-focus="${esc(x.id)}"><span class="cy-ach-top"><b>${esc(x.name)}</b><em>${esc(x.prog)}</em></span><span class="cy-ach-bar"><i style="width:${x.pct}%"></i></span><small>${esc(x.cond)}</small></button>`).join("")}</div>`:""}
</div>`;
const editPop=`<div class="cy-edit-pop${cyEditOpen?" show":""}" id="cy-edit-pop" role="dialog" aria-label="말풍선 · 기분 한줄 상태 편집"><div class="cy-status-lbl">오늘의 한줄 상태 (말풍선에 표시)</div><div class="cy-status-edit"><input id="cy-status-input" class="cy-status-input" type="text" maxlength="24" placeholder="20자 내외 · 예) 오늘도 안전운전" value="${esc(p.statusText || "")}"><button class="btn btn-primary btn-sm" type="button" id="cy-status-save">저장</button></div><div class="cy-status-hint">&lt;&gt; 기호·따옴표는 자동으로 지워져요 · 24자 이내</div><div class="cy-status-lbl">오늘의 기분</div><div class="cy-moods" id="cy-moods" role="group" aria-label="오늘의 기분">${CY_MOODS.map((m)=>`<button class="cy-mood${moodKey === m.key ? " on" : ""}" type="button" data-cy-mood="${m.key}">${esc(m.label)}</button>`).join("")}</div><button class="btn btn-ghost btn-sm btn-block" type="button" id="cy-edit-close">닫기</button></div>`;
const _fxKey=_fxTier?["","common","rare","unique","legend","mythic","master","grand","imperial","eternal","maximum_black"][_fxTier]:"";const _fxT=_fxTier?(ECON_TIER_THEME[_fxKey]||null):null;const _cC=_fxT?_fxT.color:_tierT.color,_cC2=_fxT?_fxT.color2:_tierT.color2,_cG=_fxT?_fxT.glow:_tierT.glow;
return `<div class="cy-card sk-${esc(skin)} ${_tierT.cls}${_fxCls}" id="cy-card" data-skin="${esc(skin)}" data-border="${esc(border)}" data-bubble="${esc(bubble)}" data-tier="${esc(_tierKey)}"${_fxTier?` data-fx-tier="${_fxTier}"`:""} style="--tier-c:${_cC};--tier-c2:${_cC2};--tier-g:${_cG}${_fxSheet?`;--fx-sheet:url(\'${esc(_fxSheet)}\')`:""}">
      ${_fxSheet?`<div class="cy-fx-banner" aria-hidden="true"></div>`:""}
      ${figHeroHtml}
      <div class="cy-headwrap">
        <div class="cy-avatar-wrap"><span class="cy-avatar bd-${esc(border)}" data-econ-bd="${esc(border)}" aria-label="${esc(p.name)} 아바타">${photo?`<img src="${esc(photo)}" alt="프로필 사진" onerror="this.style.display='none'">`:esc(initialOf(p.name))}</span>${p.isMe?`<label class="cy-photo-btn" for="cy-photo-input" title="프로필 사진 등록·변경">📷</label><input type="file" id="cy-photo-input" accept="image/*" hidden>${photo?`<button class="cy-photo-clear" type="button" id="cy-photo-clear">사진 삭제</button>`:""}`:""}</div>
        <div class="cy-headmain">
          <div class="cy-name-row"><b class="cy-name${effCls}" id="cy-name" data-cy-effect="${esc(effId)}">${esc(p.name)}</b><span class="cy-lv" id="cy-lv">Lv.${p.level}</span><span class="cy-tier-chip" id="cy-tier-chip" data-tier="${esc(_tierKey)}">${esc(_tierLbl)}</span></div>
          <div class="cy-band" id="cy-band">${esc(p.levelTitle)}</div>${p.isMe?(()=>{try{const _em=window.__riderAccountEmailMasked?window.__riderAccountEmailMasked():"";return _em?`<div class="cy-acct" id="cy-acct" role="status"><span class="cy-acct-ic" aria-hidden="true">G</span>Google 계정 <b>${esc(_em)}</b></div>`:"";}catch(e){return"";}})():""}
          <div class="cy-titleline"><span class="cy-tlab">대표 칭호</span> <button class="cy-title-btn" type="button" data-cy-open-book="title" data-cy-focus="${esc(titleId)}" aria-label="대표 칭호 ${esc(p.equipped.title || "신입 라이더")} — 칭호 북 열기"><span class="cy-rep-crown" aria-hidden="true">♛</span><b class="cy-title tt-${esc(titleId)}" id="cy-title">${esc(p.equipped.title || "신입 라이더")}</b><i class="cy-title-go" aria-hidden="true"></i></button>${p.equipped.badge ? `<span class="cy-badgechip" id="cy-badge">${esc(p.equipped.badge)}</span>` : ""}</div>
          <div class="cy-timetag" id="cy-time-title">주 활동 시간대 <b>${esc(p.timeTitle || "올데이 철인 라이더")}</b></div>
        </div>
      </div>
      <div class="cy-lvbar"><i style="width:${p.levelPct || 0}%"></i></div>
      <div class="cy-xp" id="cy-xp">Lv.${p.level} ${esc(p.levelTitle)} · XP ${fmtInt(p.xp || 0)}${xpNext}</div>
      <div class="cy-bubbleprev"><button class="cy-bubble bb-${esc(bubble)}" type="button" id="cy-bubble" ${p.isMe?'data-cy-bubble-edit="1" aria-label="말풍선 문구 편집"':""}>${esc(bubbleTxt)}</button>${p.isMe?'<button class="cy-bubble-edit" type="button" id="cy-bubble-edit" data-cy-bubble-edit="1" aria-label="말풍선·기분 편집">✎ 편집</button>':""}${moodLabelTxt?`<span class="cy-mood-show" id="cy-mood-show">오늘의 기분 <b>${esc(moodLabelTxt)}</b></span>`:""}</div>
      ${p.isMe?editPop:""}
      <div class="cy-tabs" id="cy-tabs" role="tablist" aria-label="프로필 탭"><button class="cy-tab${cyTab==="home"?" on":""}" type="button" role="tab" data-cy-tab="home" aria-selected="${cyTab==="home"}">홈</button><button class="cy-tab${cyTab==="gb"?" on":""}" type="button" role="tab" data-cy-tab="gb" aria-selected="${cyTab==="gb"}">방명록</button><button class="cy-tab${cyTab==="dex"?" on":""}" type="button" role="tab" data-cy-tab="dex" aria-selected="${cyTab==="dex"}">도감</button></div>
      ${homePanel}${gbPanel}${dexPanel}
      ${p.pinMeta?`<div class="cy-pininfo" id="cy-pin-info"><span class="cy-pininfo-ico" aria-hidden="true">◎</span><span>지도 내 핀 · ${esc(p.pinMeta.text||"")}</span></div>`:""}
      <div class="cy-fine">공개 프로필에는 이메일·실명·정확한 위치가 표시되지 않아요 · 사진은 내 프로필·친구·크루방에만 표시(지역방·공개 랭킹 미노출) · 방문자 수는 이 기기 기준</div>
    </div>`;}

function renderMiniProfile(){const host=$("#econ-profile-host");if(!host||!miniProfileData)return;const p=miniProfileData;host.innerHTML=miniProfileHTML(p);const panel=(t)=>host.querySelector(`[data-cy-panel="${t}"]`);host.querySelectorAll("[data-cy-tab]").forEach((b)=>b.addEventListener("click",()=>{cyTab=b.dataset.cyTab==="gb"?"gb":b.dataset.cyTab==="dex"?"dex":"home";renderMiniProfile();}));["home","gb","dex"].forEach((t)=>{const el=panel(t);if(el)el.classList.toggle("hidden",cyTab!==t);});
  const openEdit=(on)=>{cyEditOpen=on===undefined?!cyEditOpen:!!on;const pop=host.querySelector("#cy-edit-pop");if(pop)pop.classList.toggle("show",cyEditOpen);if(cyEditOpen){const inp=host.querySelector("#cy-status-input");if(inp){try{inp.focus();inp.select&&inp.select();}catch(e){}}}};
  host.querySelectorAll("[data-cy-bubble-edit]").forEach((b)=>b.addEventListener("click",(ev)=>{ev.preventDefault();ev.stopPropagation();openEdit();}));
  const ecl=host.querySelector("#cy-edit-close");if(ecl)ecl.addEventListener("click",()=>openEdit(false));
  const save=$("#cy-status-save");if(save)save.addEventListener("click",async()=>{const inp=$("#cy-status-input");const r=await setStatusText(inp?inp.value:"");if(r.ok){say("한줄 상태를 저장했어요 — 말풍선에 바로 반영됐어요","ok");miniProfileData=publicProfileFromLocal();try{miniProfileData.visits=p.visits;miniProfileData.guestbook=p.guestbook;miniProfileData.mood=ctx.homeMood?ctx.homeMood():p.mood;}catch(e){}cyEditOpen=false;renderMiniProfile();}else say(r.msg||"저장에 실패했어요","err");});
  host.querySelectorAll("[data-cy-mood]").forEach((b)=>b.addEventListener("click",()=>{try{const m=ctx.homeMoodSet?ctx.homeMoodSet(b.dataset.cyMood):null;if(m&&m.key){miniProfileData.mood={key:m.key,label:m.label||""};}else if(!miniProfileData.mood){miniProfileData.mood={key:b.dataset.cyMood,label:""};}renderMiniProfile();}catch(e){}}));
  if(host.dataset.tbBound!=="1"){host.dataset.tbBound="1";host.addEventListener("click",async(ev)=>{const t=ev.target&&ev.target.closest?ev.target.closest("[data-cy-open-book],[data-cy-title-id],[data-cy-badge-code]"):null;if(!t)return;try{sfxTick();}catch(e){}if(t.dataset.cyOpenBook!==undefined){openTitleBook(t.dataset.cyOpenBook,t.dataset.cyFocus||"",miniProfileData);return;}if(t.dataset.cyTitleId!==undefined){const id=t.dataset.cyTitleId;if(miniProfileData&&miniProfileData.isMe){const r=await equipRepresentativeTitle(id);if(r&&r.ok)renderMiniProfile();}else openTitleBook("title",id,miniProfileData);return;}if(t.dataset.cyBadgeCode!==undefined){openTitleBook("badge",t.dataset.cyBadgeCode,miniProfileData);return;}});}
  host.querySelectorAll("[data-cy-shop]").forEach((b)=>b.addEventListener("click",()=>{try{closeSheet();setTimeout(()=>{try{ctx.onOpenShop&&ctx.onOpenShop();}catch(e){}},80);}catch(e){}}));
  const _htb=host.querySelector("#cy-hero-toggle");if(_htb)_htb.addEventListener("click",()=>{try{const cur=miniProfileData&&miniProfileData.equipped&&miniProfileData.equipped.figurineId;localStorage.setItem("rider_profile_hero_v1",(localStorage.getItem("rider_profile_hero_v1")==="photo")?"fig":"photo");}catch(e){}renderMiniProfile();});const phIn=host.querySelector("#cy-photo-input");if(phIn)phIn.addEventListener("change",async()=>{const f=phIn.files&&phIn.files[0];if(!f)return;try{if(typeof ctx.onSetAvatarFile==="function"){await ctx.onSetAvatarFile(f);say("프로필 사진을 등록했어요 — 내 프로필·친구·크루방에만 표시돼요","ok");miniProfileData=publicProfileFromLocal();try{miniProfileData.visits=p.visits;miniProfileData.guestbook=p.guestbook;miniProfileData.mood=p.mood;}catch(e){}renderMiniProfile();}}catch(err){say(err&&err.message||"사진을 등록하지 못했어요","err");}});
  const phClr=host.querySelector("#cy-photo-clear");if(phClr)phClr.addEventListener("click",()=>{try{if(typeof ctx.onSetAvatarFile==="function")ctx.onSetAvatarFile(null);else if(ctx.S&&ctx.S.profile)ctx.S.profile.photo="";say("기본 이니셜 아바타로 돌아왔어요");miniProfileData=publicProfileFromLocal();renderMiniProfile();}catch(e){}});
  const ep=$("#cy-edit-profile");if(ep)ep.addEventListener("click",()=>{try{ctx.onEditProfile&&ctx.onEditProfile();}catch(e){}});const du=$("#cy-dressup");if(du)du.addEventListener("click",()=>{try{ctx.onDressUp&&ctx.onDressUp();}catch(e){}});const sh=$("#cy-shop");if(sh)sh.addEventListener("click",()=>{try{ctx.onOpenShop&&ctx.onOpenShop();}catch(e){}});
  host.querySelectorAll("[data-cy-cheer]").forEach((b)=>b.addEventListener("click",()=>{try{const r=ctx.cheerSend?ctx.cheerSend(p.uid||p.name,b.dataset.cyCheer):null;if(r&&r.ok){renderMiniProfile();}}catch(e){}}));
  const frb=$("#cy-friend-req");if(frb)frb.addEventListener("click",()=>{try{ctx.friendRequest&&ctx.friendRequest(p.name);miniProfileData._fr="pending";renderMiniProfile();}catch(e){}});const fc=$("#cy-friend-call");if(fc)fc.addEventListener("click",()=>{try{ctx.onFriendCall&&ctx.onFriendCall(miniProfileData);}catch(e){}});const fi=$("#cy-friend-invite");if(fi)fi.addEventListener("click",()=>{try{ctx.onFriendInvite&&ctx.onFriendInvite(miniProfileData);}catch(e){}});
  const gbBtn=$("#cy-gb-btn");if(gbBtn)gbBtn.addEventListener("click",()=>{const inp=$("#cy-gb-input");const txt=inp?String(inp.value||"").trim():"";if(!txt){say("방명록 한 줄을 입력해 주세요","err");return;}try{ctx.homeGuestbookAdd&&ctx.homeGuestbookAdd(p.uid||"me",txt);miniProfileData.guestbook=ctx.homeGuestbook?ctx.homeGuestbook(p.uid||"me"):miniProfileData.guestbook;}catch(e){}renderMiniProfile();say("한줄 방명록을 남겼어요","ok");});
  host.querySelectorAll("[data-cy-gb-del]").forEach((b)=>b.addEventListener("click",()=>{try{const at=Number(b.dataset.cyGbDel)||0;const uid=(miniProfileData&&(miniProfileData.uid||"me"))||"me";const ok=ctx.homeGuestbookDel?ctx.homeGuestbookDel(uid,at):false;if(ok){try{miniProfileData.guestbook=ctx.homeGuestbook?ctx.homeGuestbook(uid):(miniProfileData.guestbook||[]).filter((x)=>Number(x.at)!==at);}catch(e){}renderMiniProfile();say("방명록을 삭제했어요","ok");}else say("삭제할 방명록을 찾지 못했어요","err");}catch(e){}}));
}
async function openMiniProfile(uidOrMember,nameHint,opts){/* v4.3.123: 프로필 오픈 600ms 중복 클릭(오터치) 가드 */ const _n0=Date.now();if(_n0-(openMiniProfile._lastAt||0)<600)return Promise.resolve(null);openMiniProfile._lastAt=_n0;const S_=S;let p=null;if(!uidOrMember||uidOrMember==="me"||uidOrMember===myId()||(myAuthUid()&&String(uidOrMember)===myAuthUid())||(uidOrMember&&uidOrMember.me)){p=publicProfileFromLocal();if(isSignedIn()){/* v4.3.128 — 내 프로필 즉시 열기(stale-while-revalidate). 예전엔 refreshFromServer() 를 await 해서 서버 응답이 느리면 시트가 그동안 안 떴다(느린 부위 + 전체 화면 로더 깜빡임). 이제 로컬 값으로 바로 열고, 서버 갱신은 뒤에서 조용히 받아 열린 시트만 다시 그린다. */try{refreshFromServer().then(function(){try{if(!p||!p.isMe||!document.getElementById("econ-profile-host"))return;var np=publicProfileFromLocal();if(np){Object.keys(np).forEach(function(k){if(k==="visits"||k==="mood"||k==="guestbook"||k==="pinMeta")return;p[k]=np[k];});}if(typeof renderMiniProfile==="function")renderMiniProfile();}catch(e0){}}).catch(function(){});}catch(e0){}}}else{const id=typeof uidOrMember==="string"?uidOrMember:(uidOrMember.id||"");const hint=String(nameHint||"").trim().slice(0,20);const mem=(S_.state&&Array.isArray(S_.state.members)?S_.state.members:[]).find((m)=>m&&(m.id===id||m.from===id))||(hint?{id,name:hint}:null)||(typeof uidOrMember==="object"?uidOrMember:null);if(mem&&mem.me)p=publicProfileFromLocal();else{let pub=null;try{if(ctx.apiPublic&&id){const r=await ctx.apiPublic(`/econ/profile/${encodeURIComponent(id)}`);if(r&&r.profile)pub=r.profile;}}catch(e){pub=null;}if(pub){const itemName=(x,fb)=>(x&&x.name)||fb;p={uid:pub.uid,name:pub.nickname||"\ub77c\uc774\ub354",isMe:false,maskedName:pub.nickname||"\ub77c\uc774\ub354",level:pub.level||1,levelTitle:pub.levelTitle||levelTitleOf(pub.level||1),xp:pub.xp||0,nextXp:(pub.level||1)*50,levelPct:pub.levelPct||0,statusText:pub.statusText||"",timeTitle:pub.timeTitle||"\uc62c\ub370\uc774 \ucca0\uc778 \ub77c\uc774\ub354",streakDays:pub.streakDays||0,attendanceDays:pub.attendanceDays||0,totalKm:Math.max(0,Number(pub.totalKm)||0),reviews:Math.max(0,Number(pub.reviews)||0),safekm:Math.max(0,Number(pub.safekm)||0),equipped:{border:itemName(pub.border,"\ud074\ub798\uc2dd \ube14\ub799"),borderId:(pub.border&&pub.border.id)||"bd_classic",bubble:itemName(pub.bubble,"\uc2a4\ud0e0\ub2e4\ub4dc \ub2e4\ud06c"),bubbleId:(pub.bubble&&pub.bubble.id)||"bb_standard",title:itemName(pub.title,"\uc2e0\uc785 \ub77c\uc774\ub354"),titleId:(pub.title&&pub.title.id)||"tt_rookie",skin:itemName(pub.skin,"\ub525 \ube14\ub799"),skinId:(pub.skin&&pub.skin.id)||"sk_deepblack",badge:itemName(pub.badge,""),badgeId:(pub.badge&&pub.badge.id)||"",effectId:(pub.effect&&pub.effect.id)||"ef_none",effectName:itemName(pub.effect,""),figurineId:(pub.figurine&&pub.figurine.id)||FIG_DEFAULT_ID,figurine:itemName(pub.figurine,"")},achievements:ECON_ACHIEVEMENTS.map((def)=>{const hit=(pub.achievements||[]).find((x)=>x.code===def.code);const prog=hit?Math.min(def.need,hit.progress||0):0;return{code:def.code,name:def.name,need:def.need,unit:def.unit,progress:prog,unlocked:!!hit,label:progressLabel(def,prog)};}),badges:(pub.achievements||[]).map((a)=>({code:a.code,name:a.name,unlocked:true})),serverVerified:true,bike:String(pub.bike||"").slice(0,20),region:String(pub.region||"").slice(0,20),mood:{key:"",label:""},ownedTitles:Array.isArray(pub.titles)?pub.titles:null,ownedBadges:Array.isArray(pub.badges)?pub.badges:null,today:null,};}else{p=miniProfileFromMember(mem||{id,name:hint||"\ub77c\uc774\ub354"});}}}if(uidOrMember&&typeof uidOrMember==="object"&&uidOrMember.readOnly){p.readOnly=true;p.isMe=false;}
if(opts&&opts.pinInfo){p.pinMeta=opts.pinInfo;}else{p.pinMeta=null;}
const _hkey=p.uid||String(typeof uidOrMember==="string"?uidOrMember:(uidOrMember&&(uidOrMember.id||uidOrMember.uid))||"me");try{/* v4.3.123 #90284: 내 프로필은 방문 카운트를 올리지 않고 읽기만 */ p.visits=p.isMe?(ctx.homeVisits?ctx.homeVisits(_hkey):{today:0,total:0}):(ctx.homeVisit?ctx.homeVisit(_hkey):{today:0,total:0});}catch(e){p.visits={today:0,total:0};}if(p.isMe){try{p.mood=ctx.homeMood?ctx.homeMood():{key:"",label:""};}catch(e){p.mood={key:"",label:""};}try{p.guestbook=ctx.homeGuestbook?ctx.homeGuestbook(_hkey):[];}catch(e){p.guestbook=[];}}else{if(!p.guestbook){try{p.guestbook=ctx.homeGuestbook?ctx.homeGuestbook(_hkey):[];}catch(e){p.guestbook=[];}}}miniProfileData=p;cyTab="home";cyEditOpen=false;openSheet({title:p.isMe?"\ub0b4 \ud504\ub85c\ud544":`${p.name} · \ub77c\uc774\ub354 \ud504\ub85c\ud544`,desc:"3D 피규어 · 칭호 · 배지 · 한줄 방명록",sheetClass:"sheet-profile",body:`<div id="econ-profile-host"></div>`,onMount(){renderMiniProfile();},});return p;} 
function rpmTodayNow(){try{const day=kstDayKey(ctx.now?ctx.now():Date.now());let sum=0;for(const r of (E.ledger||[])){if(!r)continue;if(r.currency!=="RPM")continue;const d=Number(r.delta)||0;if(d<=0)continue;const at=Number(r.at)||0;if(at>0&&kstDayKey(at)===day)sum+=d;}return Math.round(sum);}catch(e){return 0;}}
function getState(){const lv=levelInfo(xpNow());return{max:E.max,rpm:E.rpm,rpmToday:rpmTodayNow(),currencyNote:ECON_CURRENCY_NOTE,rate:"1:1",reverseAllowed:false,equipped:{...E.equipped},equippedNames:equippedSummary(),inventory:Object.keys(E.inventory),ownedItems:Array.from(ownedItemIds()),statusText:E.statusText,timeTitle:timeTitleNow(),timeTitleAuto:timeTitleFromHist(E.timeHist),timeHist:E.timeHist.slice(),attendanceDays:attendanceDaysNow(),streakDays:streakDaysNow(),checkedInToday:isCheckedInToday(),reviews:reviewsCountNow(),safekm:safeKmNow(),totalKm:totalKmNow(),ledger:ledgerView(),rewards:ECON_REWARDS,xp:lv.xp,level:lv.level,levelTitle:lv.title,nextXp:lv.nextXp,levelPct:lv.pct,serverMode:!!E.server,serverSyncedAt:(E.server&&E.server.syncedAt)||0,referral:{...referralNow(),rewardRpm:ECON_REWARDS.referralRpm},achievements:achievementsView(),items:shopItems().map((it)=>({id:it.id,type:it.type,name:it.name,rarity:it.rarity,price:it.price,ach:it.ach||"",achOnly:!!it.achOnly,default:!!it.default,owned:it.owned,locked:it.locked,equipped:it.equipped,achProgress:it.achInfo?it.achInfo.progress:0,achNeed:it.achInfo?it.achInfo.need:0,achLabel:it.achInfo?it.achInfo.label:""})),rarities:ECON_RARITY_ORDER.map((k)=>({key:k,label:ECON_RARITY[k].label,min:ECON_RARITY[k].min,max:ECON_RARITY[k].max})),levelTitles:ECON_LEVEL_TITLES.map((x)=>({...x})),timeTitles:ECON_TIME_TITLES.slice(),ledger:E.ledger.slice(0,12),shopFilter:{type:shopType,rarity:shopRarity},figurine:{equipped:figEquippedId(),defaultId:FIG_DEFAULT_ID,owned:figAll().filter((it)=>isOwned(it)).map((it)=>it.id),total:figAll().length,thumbBase:FIG_BASE+"thumbs/"},};}let changed=false;for(const slot of["border","bubble","title","skin"]){const cur=ECON_ITEM_MAP[E.equipped[slot]];if(!cur||cur.type!==slot){E.equipped[slot]=DEFAULT_EQUIPPED[slot];changed=true;}else if(!isOwned(cur)){E.equipped[slot]=DEFAULT_EQUIPPED[slot];changed=true;}}if(E.equipped.badge&&(!ECON_ITEM_MAP[E.equipped.badge]||ECON_ITEM_MAP[E.equipped.badge].type!=="badge"||!isOwned(ECON_ITEM_MAP[E.equipped.badge])))E.equipped.badge="";persist();try{applyEquipped();}catch(e){}
   
   
  function fortuneList(){return [
    {code:"sig01",text:"오늘은 신호등이 당신 편이에요 — 노란불엔 잠깐 쉬어 가는 여유가 행운을 불러와요. 안전하게, 천천히!",tone:"good"},
    {code:"sig02",text:"초록불이 줄줄이 이어지듯 오늘의 길도 술술 풀릴 거예요. 그래도 신호는 꼭 확인하고 출발해요!",tone:"good"},
    {code:"sig03",text:"신호 앞에서 한 박자 쉬는 사람이 오늘의 주인공 — 서두르지 않는 만큼 좋은 콜이 따라와요.",tone:"calm"},
    {code:"sig04",text:"빨간불은 '숨 한 번 쉬어 가라'는 하늘이 보낸 쪽지예요. 그 한 박자가 오늘의 안전을 지켜 줍니다.",tone:"calm"},
    {code:"sig05",text:"오늘은 왠지 신호가 술술 — 그런 날일수록 무단횡단·급좌회전은 금지! 멋진 운전이 행운의 열쇠예요.",tone:"good"},
    {code:"sig06",text:"길이 막혀도 마음은 뻥 뚫리는 날 — 정체 속에서도 안전거리를 지키면 기름도 마음도 아껴져요.",tone:"calm"},
    {code:"sig07",text:"우회전 노란불, 한 번 더 멈춰서면 오늘의 좋은 일도 따라옵니다. 당신의 그 성실함을 하늘이 기억해요.",tone:"calm"},
    {code:"sig08",text:"오늘 신호는 당신과 친구 사이 — 길을 비켜 주듯 양보 한 번 하면 웃는 얼굴이 돌아와요.",tone:"good"},
    {code:"sig09",text:"첫 신호부터 운이 열려요. 출발 전 헬멧·밧줄 확인하고 안전하게, 멋지게 달려요!",tone:"good"},
    {code:"sig10",text:"골목길 모퉁이 신호까지 당신을 지켜 줄 거예요. 오늘도 무사히, 반드시 안전하게!",tone:"calm"},
    {code:"sig11",text:"신호 지킬 때마다 작은 행운이 차곡차곡 쌓이는 날 — 저녁엔 뿌듯한 웃음이 찾아와요.",tone:"good"},
    {code:"sig12",text:"오늘은 유난히 길이 잘 풀려요 — 그래도 과속은 없죠? 당신의 안전이 오늘 가장 큰 성과예요.",tone:"warn"},
    {code:"honey01",text:"단거리·장거리 모두 달콤한 꿀콜이 줄줄이 들어올 날! 콜 벨이 울릴 때마다 안전 먼저 기억해요.",tone:"good"},
    {code:"honey02",text:"오늘의 첫 콜은 '아니 이걸?' 하고 웃을 정도로 가까운 꿀콜 — 미소 지으며 출발해요.",tone:"good"},
    {code:"honey03",text:"장거리 한 건이 숨어 있어요 — 탱크 확인하고 천천히, 안전하게 출발하면 딱 좋은 날.",tone:"good"},
    {code:"honey04",text:"피크 시간에 꿀콜이 몰려와요 — 서두르다가 사고 나면 아무것도 안 남아요. 천천히, 안전이 먼저!",tone:"warn"},
    {code:"honey05",text:"당신을 기다리던 손님이 있어요 — 배달의 기쁨이 두 배로 돌아올 꿀콜운 가득!",tone:"good"},
    {code:"honey06",text:"콜이 끊이지 않아도 숨 고를 줄 아는 사람이 이기는 날 — 한 건 더보다 한 잔 물이 먼저예요.",tone:"calm"},
    {code:"honey07",text:"오늘은 동네 꿀콜 로또에 당첨된 기분 — 멋진 하루가 될 거예요. 무사히 돌아오는 게 최우선!",tone:"good"},
    {code:"honey08",text:"가까운 곳만 쏙쏙 들어오는 날 — 짧은 이동도 방심은 금지, 오늘도 안전운전!",tone:"calm"},
    {code:"honey09",text:"손님의 '감사합니다'가 유난히 귀에 콕 박히는 날 — 그 말이 오늘의 꿀콜 부적이에요.",tone:"good"},
    {code:"honey10",text:"오늘은 배달 한 건마다 작은 보너스가 따라붙는 날 — 욕심보다 안전이 먼저일 때 더 잘 들어와요.",tone:"good"},
    {code:"honey11",text:"꿀콜도 좋지만 물 마시고 스트레칭하는 라이더가 결국 이겨요. 오늘도 그대가 이깁니다!",tone:"calm"},
    {code:"honey12",text:"오늘의 콜은 달콤한 꿀처럼 — 짧게, 달게, 그리고 반드시 안전하게 다녀오세요.",tone:"good"},
    {code:"wth01",text:"오늘 바람은 당신 등에 순하게 불어요 — 그래도 방한 장갑·목도리는 꼭 챙기세요!",tone:"calm"},
    {code:"wth02",text:"하늘은 흐려도 당신 앞길은 맑게 트일 날이에요. 빗길엔 속도보다 간격이 수익이에요!",tone:"warn"},
    {code:"wth03",text:"오늘은 괜히 기분 좋은 맑음 — 햇살이 당신의 안전운행을 응원하고 있어요.",tone:"good"},
    {code:"wth04",text:"기온이 떨어져도 당신의 마음은 따사로운 날 — 손끝 시리면 핫팩 켜고, 천천히 출발해요.",tone:"calm"},
    {code:"wth05",text:"안개 낀 길일수록 서두르지 마세요. 오늘 당신의 무사 귀환을 하늘이 진심으로 바라고 있어요.",tone:"warn"},
    {code:"wth06",text:"비 소식이 작은 날씨지만 방수 장갑이 있으면 든든 — 오늘은 빗방울이 행운을 싣고 와요.",tone:"calm"},
    {code:"wth07",text:"오늘은 날씨가 당신 편 — 걱정 없는 하루가 될 거예요. 그래도 기상 확인은 잊지 말고, 안전하게!",tone:"good"},
    {code:"wth08",text:"미끄러운 밤길, 평소보다 한 발짝씩 천천히 — 당신이 집에 닿을 때까지 다들 기다리고 있어요.",tone:"warn"},
    {code:"wth09",text:"해 질 녘 노을이 유난히 곱게 물들 거예요 — 잠시 눈만 즐기고 안전운전은 그대로!",tone:"good"},
    {code:"wth10",text:"날씨 탓에 짜증 날 땐 흰 김 나는 따뜻한 한 잔 — 당신을 위한 작은 운이 오늘을 지켜 줍니다.",tone:"calm"},
    {code:"safe01",text:"오늘은 무사고 0점 위반이 행운의 시작 — 안전운전 90점이면 오늘은 우수 라이더!",tone:"good"},
    {code:"safe02",text:"서두르지 않아도 배달은 도착합니다. 당신이 다치지 않는 게 오늘 가장 큰 수익이에요.",tone:"calm"},
    {code:"safe03",text:"급하지 않아요. 헬멧·안전거리·급조작 금지 — 그 세 가지가 당신을 지켜 줍니다.",tone:"calm"},
    {code:"safe04",text:"과속은 사고의 지름길, 천천히 가는 마음은 복 밭 — 오늘 하루도 무사히, 안전하게!",tone:"warn"},
    {code:"safe05",text:"운전 중 휴대폰은 잠시 주머니에 — 당신이 살아 웃는 오늘의 안전을 진심으로 빌어요.",tone:"warn"},
    {code:"safe06",text:"빗길·야간일수록 속도를 10%만 줄여요. 그 10%가 당신과 가족의 100%를 지킵니다.",tone:"warn"},
    {code:"safe07",text:"오늘은 특히 교차로에서 한 번 더 둘러보세요 — 그 눈짓 하나가 큰 복을 불러옵니다.",tone:"calm"},
    {code:"safe08",text:"피곤하다면 두통약보다 5분의 휴식 — 오늘 당신을 지키는 안전운 기원이 함께합니다.",tone:"calm"},
    {code:"safe09",text:"뒤차와의 거리, 앞차의 브레이크, 노란불 — 오늘의 행운은 '안전'에서 옵니다.",tone:"calm"},
    {code:"safe10",text:"오늘의 부적은 다름 아닌 안전운전 — 무사히 다녀오시면 그게 최고의 부적이에요!",tone:"good"},
    {code:"safe11",text:"긴장한 하루일수록 깊게 숨을 쉬어요 — 당신이 안전하게 도착하면 하루가 완성됩니다.",tone:"calm"},
    {code:"safe12",text:"얼음 길, 젖은 길, 커브 길 — 오늘은 평소보다 천천히! 당신의 무사 귀환을 진심으로 기원합니다.",tone:"warn"},
    {code:"safe13",text:"사고는 갑자기, 안전은 매일 — 오늘도 매일처럼 안전하면 운이 따라옵니다.",tone:"calm"},
    {code:"safe14",text:"오늘 하루만큼은 '안전'에 만점을 드려요. 당신이 지켜 온 수많은 길 위에 행운이 내려요.",tone:"good"},
    {code:"meal01",text:"오늘 점심은 꼭 드세요 — 따뜻한 국물 한 숟갈이 오후의 꿀콜을 부릅니다.",tone:"good"},
    {code:"meal02",text:"밥 굶지 마세요. 허기진 라이더에겐 운도 지치잖아요 — 오늘은 맛있는 한 끼운이 와요!",tone:"calm"},
    {code:"meal03",text:"지갑이 가볍게 느껴질지 몰라도 오늘 한 끼는 제대로! 당신의 건강이 가장 큰 재산입니다.",tone:"calm"},
    {code:"meal04",text:"어딘가의 김치찌개 집이 당신을 부릅니다. 맛있게 먹고 따뜻한 마음으로 출발해요!",tone:"good"},
    {code:"meal05",text:"커피 한 잔의 여유가 오늘의 운을 깨워요 — 이왕이면 따뜻한 걸로, 안전운전은 덤!",tone:"calm"},
    {code:"meal06",text:"오늘은 '밥부터 먹자'가 정답인 날 — 따뜻한 한 끼와 함께 행운이 찾아와요.",tone:"good"},
    {code:"meal07",text:"바쁜 와중에도 물 한 모금 — 목을 축이면 운이 술술 들어옵니다. 안전 운전은 기본이고요!",tone:"calm"},
    {code:"meal08",text:"오늘 저녁은 좋아하는 메뉴로 상을 차려 주세요 — 수고한 당신에게 가장 필요한 선물이에요.",tone:"heart"},
    {code:"meal09",text:"출근길엔 바나나 하나, 피크 전엔 따뜻한 한 끼 — 당신을 위한 식사운이 가득합니다.",tone:"good"},
    {code:"meal10",text:"오늘의 행운 간식은 따뜻한 어묵 — 손 녹이고 발 녹이고, 마음까지 녹여요.",tone:"calm"},
    {code:"jack01",text:"오늘은 잭팟 콜이 숨어 있는 날! 지갑은 열어 두되, 속도는 닫아 두세요.",tone:"good"},
    {code:"jack02",text:"999,990원 같은 하루가 올지도 — 그런 날에도 안전벨트는 멈추지 않는 법이에요.",tone:"good"},
    {code:"jack03",text:"오늘의 금액판이 활짝 웃을 날 — 숫자보다 소중한 건 무사히 돌아오는 당신이에요!",tone:"good"},
    {code:"jack04",text:"대박운★★★★★ — 손이 부들부들 떨릴 만큼 좋은 소식이 있어요. 그 순간일수록 천천히!",tone:"warn"},
    {code:"jack05",text:"오늘은 행운 번호가 콜 번호 끝자리 — 웃으면서 받아 보세요. 안전은 그대로 챙기고요!",tone:"good"},
    {code:"jack06",text:"배달의 신이 오늘은 미소 짓고 있어요 — 대박 콜이 당신을 찾아옵니다. 무사 귀환이 먼저!",tone:"good"},
    {code:"jack07",text:"오늘은 저녁 정산이 유난히 뿌듯할 거예요 — 그 뿌듯함을 안전하게 집까지 가져가세요.",tone:"good"},
    {code:"jack08",text:"황금 같은 하루가 될 조짐이 보여요 — 하지만 황금보다 당신이 더 소중해요.",tone:"heart"},
    {code:"jack09",text:"오늘은 주머니가 두둑해지는 날 — 욕심으로 속도를 올리지 않으면 행운이 배로!",tone:"good"},
    {code:"jack10",text:"대박운이 찾아오는 날일수록 한 박자 쉬어 가세요 — 좋은 일은 기다릴 줄 아는 사람에게 옵니다.",tone:"calm"},
    {code:"jack11",text:"오늘의 운세 한 줄: 기대 이상의 하루, 그리고 기대 이상으로 안전한 하루.",tone:"good"},
    {code:"jack12",text:"행운이 당신의 미소를 보고 먼저 인사할 거예요 — 오늘 하루, 멋지게!",tone:"good"},
    {code:"heart01",text:"당신은 누군가에게 정말 소중한 사람이에요. 오늘 하루도 안전하게 돌아오세요.",tone:"heart"},
    {code:"heart02",text:"오늘 힘들었다면 그저 버텨 낸 것만으로 충분해요 — 당신은 정말 소중한 사람입니다.",tone:"heart"},
    {code:"heart03",text:"따뜻한 차 한 모금, 깊은 숨 한 번 — 오늘도 잘 버텨 낸 당신을 진심으로 응원해요.",tone:"heart"},
    {code:"heart04",text:"괜찮아요. 콜 하나 놓쳐도 하루는 계속되고, 당신은 여전히 소중한 사람이에요.",tone:"heart"},
    {code:"heart05",text:"혼자 달리는 길이라 느껴질 때 — 그 길 위에 당신을 기다리는 사람이 꼭 있다는 걸 기억해요.",tone:"heart"},
    {code:"heart06",text:"오늘의 안전 귀가가 누군가에게 가장 큰 선물이에요 — 당신의 무사함을 진심으로 기원합니다.",tone:"heart"},
    {code:"heart07",text:"일이 잘 안 풀려도 괜찮아요. 당신은 당신이 생각하는 것보다 훨씬 괜찮은 사람입니다.",tone:"heart"},
    {code:"heart08",text:"지치고 외로운 밤에는 창밖의 불빛 하나만 봐도 괜찮아요 — 당신은 소중합니다.",tone:"heart"},
    {code:"heart09",text:"당신이 지켜 온 길, 그 위에 오늘도 따뜻한 기원이 함께합니다. 부디 무사히.",tone:"heart"},
    {code:"heart10",text:"배달은 배달일 뿐, 당신의 가치와는 상관없어요. 당신은 오늘도 충분히 자랑스러운 사람입니다.",tone:"heart"},
    {code:"heart11",text:"오늘 하루도 수고 많으셨어요. 따뜻한 밥 한 끼, 푹 잔 잠 — 그게 당신에게 꼭 필요한 보상이에요.",tone:"heart"},
    {code:"heart12",text:"누군가의 저녁을 따뜻하게 만든 당신 — 그 마음만으로도 세상은 조금 더 따뜻해졌어요.",tone:"heart"},
    {code:"heart13",text:"콜 한 건 놓쳐도 괜찮습니다. 몇 분 늦어도 괜찮습니다. 당신이 무사한 게 세상에서 제일 중요해요.",tone:"heart"},
    {code:"heart14",text:"오늘도 내일도 안전운행 하시길 바라며, 언제나 무사하길 진심으로 기원합니다. 당신은 정말 소중한 사람이에요.",tone:"heart"}    ,{code:"g18a01",text:"오늘도 길 위에 나선 당신, 그 자체로 충분히 멋진 사람이에요. 안전하게, 기분 좋게 달려요!",tone:"heart"},
    {code:"g18a02",text:"아침 첫 콜이든 밤의 마지막 콜이든 — 한 건 한 건이 누군가의 하루를 따뜻하게 만드는 일이에요.",tone:"good"},
    {code:"g18a03",text:"천천히 가도 괜찮아요. 서두르지 않는 오늘의 운전이 내일의 웃음을 지켜 줍니다.",tone:"calm"},
    {code:"g18a04",text:"오늘 하늘은 당신 편이에요. 바람이 등에 부드럽게 불고, 좋은 콜이 하나씩 따라올 거예요.",tone:"good"},
    {code:"g18a05",text:"저녁 노을이 유난히 예쁜 날 — 잠깐 멈춰 숨 한 번 쉬어 가요. 그 여유가 오늘의 행운이에요.",tone:"calm"},
    {code:"g18a06",text:"당신이 무사히 돌아오는 것이 오늘 가장 큰 성공이에요. 부디 안전운행, 그리고 행복한 하루!",tone:"heart"},
    {code:"g18a07",text:"작은 친절 한 번이 오늘의 큰 행운으로 돌아와요. 따뜻한 말 한마디 건네 보세요!",tone:"good"},
    {code:"g18a08",text:"길이 막혀도 마음은 여유롭게 — 음악 한 곡 들으며 쉬어 가는 것도 좋은 운행이에요.",tone:"calm"},
    {code:"g18a09",text:"오늘은 유난히 손님들의 감사 인사가 귀에 들어오는 날 — 당신의 친절이 빛나는 날이에요.",tone:"good"},
    {code:"g18a10",text:"무엇보다 당신의 안전이 먼저예요. 헬멧 꼭 확인하고, 오늘도 무사히 행복하게!",tone:"heart"},
    {code:"g18a11",text:"꿀콜이든 일반 콜이든 — 오늘 달리는 모든 길 위에 좋은 기운이 함께할 거예요.",tone:"good"},
    {code:"g18a12",text:"지쳐 보이는 날에도 당신은 누군가에게 꼭 필요한 사람이에요. 오늘도 수고 많았어요.",tone:"heart"},
    {code:"g18a13",text:"잠깐의 휴식이 오늘의 운을 바꿔 줘요. 물 한 모금, 스트레칭 한 번 잊지 마세요!",tone:"calm"},
    {code:"g18a14",text:"오늘은 예상치 못한 좋은 콜이 찾아올 수 있어요. 콜 벨이 울리면 미소부터 지어 봐요!",tone:"good"},
    {code:"g18a15",text:"비가 오든 해가 뜨든, 오늘 안전하게 달리는 당신을 진심으로 응원합니다.",tone:"heart"},
    {code:"g18a16",text:"오늘 하루의 작은 행운이 저녁까지 이어질 거예요. 웃는 얼굴로 출발해요!",tone:"good"},
    {code:"g18a17",text:"길 위의 작은 배려가 큰 복으로 돌아옵니다. 오늘도 당신만의 리듬으로 달려요.",tone:"calm"},
    {code:"g18a18",text:"누군가의 하루를 배달하는 당신 — 그 성실함을 하늘이 기억하고 있어요. 오늘도 좋은 일이 가득!",tone:"good"},
    {code:"g18a19",text:"운행 후 따뜻한 한 끼 꼭 챙겨 먹어요. 당신을 위하는 마음이 오늘의 가장 큰 행운이에요.",tone:"heart"},
    {code:"g18a20",text:"오늘도 무사히, 그리고 행복하게 — 당신의 모든 길에 좋은 기운이 가득하길 바라요!",tone:"heart"}
  ];}
   
  const FORTUNE_TIERS=[{rpm:5,weight:55,label:"기본 쿠키",tier:"normal"},{rpm:10,weight:30,label:"반짝 쿠키",tier:"sparkle"},{rpm:20,weight:12,label:"대박 쿠키",tier:"big"},{rpm:50,weight:3,label:"황금 쿠키",tier:"gold"}];
  function fortunePickRpm(rnd){const r=Math.max(0,Math.min(0.999999,(typeof rnd==="number"?rnd:(typeof Math.random==="function"?Math.random():0)))*100);let acc=0;for(const t of FORTUNE_TIERS){acc+=t.weight;if(r<acc)return t.rpm;}return 5;}
  function fortuneTierOf(rpm){const v=+rpm||5;for(const t of FORTUNE_TIERS)if(t.rpm===v)return t;return FORTUNE_TIERS[0];}
  function fortuneDay(){try{if(ctx.bizDayKey){const b=ctx.bizDayKey();if(b)return b;}}catch(e){}return kstDayKey(ctx.now?ctx.now():Date.now());}
  function drawFortune(day){const list=fortuneList();let h=0;const key=`${day}|${myId()}|${Date.now()}|${Math.random()}`;for(let i=0;i<key.length;i++)h=(h*31+key.charCodeAt(i))>>>0;const f=list[h%list.length];const rpm=fortunePickRpm();const t=fortuneTierOf(rpm);return{day,code:f.code,text:f.text,tone:f.tone,rpm,tier:t.tier,tierLabel:t.label};}
  function fortuneToday(){const day=fortuneDay();if(E.fortune&&E.fortune.day===day)return{...E.fortune,already:true};return null;}
  function fortuneConfirm(){const day=fortuneDay();if(E.fortune&&E.fortune.day===day&&!E.fortune.confirmedAt){E.fortune.confirmedAt=Date.now();persist();return true;}return false;}
  async function drawFortuneOnce(){const day=fortuneDay();if(E.fortune&&E.fortune.day===day)return{ok:true,already:true,fortune:E.fortune};const f=drawFortune(day);E.fortune={...f,at:Date.now(),confirmedAt:0};let awarded=f.rpm;if(isSignedIn()){try{const r=await ctx.apiAuthed("/econ/fortune",{method:"POST"});if(r&&r.state)applyServerState(r.state);if(typeof r.rpm==="number")awarded=r.rpm;if(r&&r.already)E.fortune.already=true;}catch(e){awarded=0;}}else{awardRpm(f.rpm,"오늘의 라이더 운세",`fortune:${day}`);}const tm=fortuneTierOf(awarded);E.fortune.rpm=awarded;E.fortune.tier=tm.tier;E.fortune.tierLabel=tm.label;persist();try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,already:false,fortune:{...E.fortune,rpm:awarded},awarded};}
  function interactState(){const day=kstDayKey(ctx.now?ctx.now():Date.now());if(!E.interact||E.interact.day!==day)E.interact={day,keys:{},total:0};return E.interact;}
  function interactionRemaining(targetKey,kind){const st=interactState();const k=`${kind||"cheer"}:${targetKey||""}`;if(st.keys[k])return 0;if((st.total||0)>=8)return 0;return 5;}
  function awardInteraction(targetKey,kind,memo){const st=interactState();const k=`${kind||"cheer"}:${targetKey||""}`;if(st.keys[k]||(st.total||0)>=8)return 0;const amt=5;st.keys[k]=Date.now();st.total=(st.total||0)+1;const before=E.rpm;if(isSignedIn()){E.rpm+=amt;}else{E.rpm+=amt;E.keys[`rpm:interact:${st.day}:${k}`]=Date.now();}pushLedger("RPM",amt,"interact",memo||"친구 응원·방명록");persist();try{ctx.onPulseRpmAward&&ctx.onPulseRpmAward(amt,memo);}catch(e){}try{ctx.onChange&&ctx.onChange();}catch(e){}return E.rpm-before;}
  function cheerStore(){try{const v=ctx.load("rider_cheers_v1",{});return v&&typeof v==="object"?v:{};}catch(e){return{};}}
  function sendCheer(uid,kind){const day=kstDayKey(ctx.now?ctx.now():Date.now());const who=String(uid||"me");const k=kind==="hotpack"?"hotpack":"coffee";const st=cheerStore();const arr=Array.isArray(st[who])?st[who]:[];if(arr.some((x)=>x&&x.day===day&&x.kind===k&&x.from===myId()))return{ok:true,already:true};arr.unshift({day,kind:k,from:myId(),by:myName(),at:Date.now()});st[who]=arr.slice(0,30);try{ctx.save("rider_cheers_v1",st);}catch(e){}const earned=awardInteraction(who,`${k}` ,k==="coffee"?"커피 한 잔 콕 응원":"핫팩 한 잔 콕 응원");say(k==="coffee"?"커피 한 잔 콕! ☕ 응원을 보냈어요":"핫팩 한 잔 콕! 응원을 보냈어요","ok");return{ok:true,kind:k,earned};}
  function cheersFor(uid){try{const st=cheerStore();return Array.isArray(st[uid])?st[uid].slice(0,10):[];}catch(e){return[];}}
  function timeUnlocked(){return Array.from(timeCodesNow());}
  function timeProgress(){const arr=Array.isArray(E.timeHist)?E.timeHist:[];const counts=new Array(ECON_TIME_BUCKETS.length).fill(0);let total=0;for(let h=0;h<24;h++){const n=Math.max(0,Number(arr[h])||0);if(!n)continue;counts[timeBucketIndex(h)]+=n;total+=n;}const tiers=ECON_TIME_TIER_NEEDS;const tLabel=(c)=>{let t=-1;for(let i=0;i<tiers.length;i++)if(c>=tiers[i])t=i;return t;};const list=ECON_TIME_BUCKETS.map((b,idx)=>{const c=counts[idx]||0;const t=tLabel(c);const need=t>=tiers.length-1?tiers[tiers.length-1]:tiers[Math.max(0,t+1)];const title=t>=0?(b.titles&&b.titles[t])||b.title:b.title;const pct=Math.min(100,Math.round((c/need)*100));const code=b.code||("tm_bucket_"+idx);const unlocked=!!(b.code&&timeCodesNow().has(b.code))||t>=0;return{code,title,baseTitle:b.title,count:c,need,pct,tier:t,unlocked};});const wc=Math.max(0,Math.floor(Number(E.weekendCount)||0));{const t=tLabel(wc);const need=t>=tiers.length-1?tiers[tiers.length-1]:tiers[Math.max(0,t+1)];list.push({code:"tt_weekend_warrior",title:t>=0?ECON_WEEKEND_TITLES[Math.min(t,3)]:"주말 풀타임 전사",baseTitle:"주말 풀타임 전사",count:wc,need,pct:Math.min(100,Math.round((wc/need)*100)),tier:t,unlocked:wc>=tiers[0]});}const ad=Math.max(0,Math.floor(Number(E.alldayDays)||0));list.push({code:"tt_allday_iron",title:"올데이 철인",baseTitle:"올데이 철인",count:ad,need:ad>=150?150:(ad>=50?150:50),pct:Math.min(100,Math.round((ad/(ad>=50?150:50))*100)),tier:ad>=150?2:ad>=50?1:ad>=10?0:-1,unlocked:ad>=10});return list;}
  function seasonItems(){const now=ctx.now?ctx.now():Date.now();return ECON_ITEMS.filter((it)=>it.season&&((it.type==="set"&&it.fxset)||(it.type==="title"&&!it.default&&(it.honor||it.achOnly||it.timeTitle||it.grantOnly||(+it.price>0))))).map((it)=>{const ms=seasonRemainingMs(it,now);return{...it,remainingMs:ms,ended:ms!=null&&ms<=0};});}
  const ALLDAY_MIN_SECONDS=36000;  
  const ALLDAY_MIN_DELIVERIES=30;
  function noteWeekendDrive(dayIdx,opts){const O=opts&&typeof opts==="object"?opts:{};const now=Number.isFinite(+O.at)?+O.at:(ctx.now?ctx.now():Date.now());let idx=Number(dayIdx);if(O.date){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(O.date));if(m){const dt=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));idx=dt.getUTCDay();}}else if(!Number.isFinite(idx)){idx=new Date(now+9*3600*1000).getUTCDay();}if(idx!==0&&idx!==6)return 0;const dateKey=String(O.date||kstDayKey(now));E.weekendDates=E.weekendDates&&typeof E.weekendDates==="object"?E.weekendDates:{};if(E.weekendDates[dateKey])return 0;E.weekendDates[dateKey]=now;const ks=Object.keys(E.weekendDates).sort();if(ks.length>400)for(let i=0;i<ks.length-400;i+=1)delete E.weekendDates[ks[i]];E.weekendCount=Math.max(0,Math.floor(Number(E.weekendCount)||0))+1;persist();return E.weekendCount;}
  function noteAlldayDay(opts,secArg,dlvArg){const O=(opts&&typeof opts==="object")?opts:{date:opts,seconds:secArg,deliveries:dlvArg};const now=Number.isFinite(+O.at)?+O.at:(ctx.now?ctx.now():Date.now());const dateKey=String(O.date||kstDayKey(now));const sec=Math.max(0,Math.floor(Number(O.seconds!=null?O.seconds:O.tripTimeSec)||0));const dlv=Math.max(0,Math.floor(Number(O.deliveries)||0));if(sec<ALLDAY_MIN_SECONDS||dlv<ALLDAY_MIN_DELIVERIES)return 0;E.alldayDates=E.alldayDates&&typeof E.alldayDates==="object"?E.alldayDates:{};if(E.alldayDates[dateKey])return 0;E.alldayDates[dateKey]=now;const ks=Object.keys(E.alldayDates).sort();if(ks.length>400)for(let i=0;i<ks.length-400;i+=1)delete E.alldayDates[ks[i]];E.alldayDays=Math.max(0,Math.floor(Number(E.alldayDays)||0))+1;persist();return E.alldayDays;}
  function recordCommunityContribution(kind,eventKey,opts){const O=opts&&typeof opts==="object"?opts:{};const now=Number.isFinite(+O.at)?+O.at:(ctx.now?ctx.now():Date.now());const k=String(kind||"community").trim().slice(0,32)||"community";const key=String(eventKey||"").trim().slice(0,160);if(k==="hl_review"||k==="review"){persist();return communityCountNow();}if(key){E.communitySeen=E.communitySeen&&typeof E.communitySeen==="object"?E.communitySeen:{};if(E.communitySeen[key])return communityCountNow();E.communitySeen[key]=now;const ks=Object.keys(E.communitySeen);if(ks.length>1500){ks.sort((a,b)=>(+E.communitySeen[a]||0)-(+E.communitySeen[b]||0));for(let i=0;i<ks.length-1000;i+=1)delete E.communitySeen[ks[i]];}}E.communityCount=Math.max(0,Math.floor(Number(E.communityCount)||0))+1;E.communityByKind=E.communityByKind&&typeof E.communityByKind==="object"?E.communityByKind:{};E.communityByKind[k]=(Math.max(0,Math.floor(Number(E.communityByKind[k])||0))+1);persist();return communityCountNow();}
  function hasUtility(id){return isOwned(ECON_ITEM_MAP[id]||null);}
  function fortuneCardHTML(){const f=fortuneToday();const tone=f?(f.tone||"calm"):"";if(f)return `<div class="fortune-card" id="fortune-card" data-done="1"><div class="fc-sub">오늘의 라이더 운세 · +${fmtInt(f.rpm||0)} RPM 적립 완료</div><div class="fc-text">${esc(f.text||"")}</div><div class="fc-sub">내일 다시 뽑을 수 있어요</div></div>`;return `<div class="fortune-card" id="fortune-card" data-done="0"><div class="fc-sub">오늘의 라이더 운세 — 하루 1회, +5~50 RPM</div><button class="btn btn-primary btn-sm" type="button" id="fortune-draw" style="margin-top:6px">오늘의 운세 뽑기</button></div>`;}
  function seasonStripHTML(){const list=seasonItems().filter((x)=>!x.ended);if(!list.length)return"";return `<div class="season-strip" id="season-strip" aria-label="기간 한정 시즌 드랍">${list.map((x)=>`<button class="season-chip" type="button" data-season-item="${esc(x.id)}">${esc(x.label||(x.season&&x.season.label)||"시즌")} · ${esc(x.name)}<small>마감 ${Math.max(0,Math.ceil((x.remainingMs||0)/86400000))}일 남음</small></button>`).join("")}</div>`;}
function reloadAccount(){try{E=loadEconFromStore();applyEquipped();return E;}catch(e){return E;}}try{window.__BIKE_PAINT__={list:BIKE_PAINTS,map:BIKE_PAINT_MAP,normId:bikePaintNormId,hexOf:bikePaintHexOf,labelOf:bikePaintLabelOf,shortOf:bikePaintShortOf,table:bikePaintTable,current:bikePaintIdNow,layerFilter:bpLayerFilter,figFilter:bpFigFilter,ensureFilter:bpEnsureFilter,hex6:bikePaintHex6};}catch(e){}    function spendRpm(price,kind,memo){const amt=Math.max(0,Math.round(Number(price)||0));if(!amt)return{ok:true,charged:0,rpm:E.rpm};if(E.rpm<amt)return{ok:false,code:"insufficient_rpm",msg:`RPM이 부족해요 (보유 ${fmtInt(E.rpm)} RPM · 필요 ${fmtInt(amt)} RPM)`,rpm:E.rpm,have:E.rpm,need:amt};E.rpm-=amt;const fromSteps=Math.min(Math.max(0,+E.stepRpmLocal||0),amt);if(fromSteps>0)E.stepRpmLocal=Math.max(0,(+E.stepRpmLocal||0)-fromSteps);pushLedger("RPM",-amt,String(kind||"spend"),String(memo||"RPM 사용"));persist();try{ctx.onChange&&ctx.onChange();}catch(e){}return{ok:true,charged:amt,rpm:E.rpm};}
    return{getState,applyEquipped,syncDualAfterEquip,syncAllEquippedSurfaces,applyModePreset,refreshFromServer,applyServerState,openShop,reloadAccount,spendRpm,openExchange:openMaxTab,openMaxTab,openMiniProfile,openTitleBook,titleBookVM,equipRepresentativeTitle,renderShop,switchEconTab,openSetDemo,dressRoomHTML,bindDressRoom,partsEquipState,openEquipSheet,partsValidateEquip,partsApplyEquip,partsVisibleSet,PARTS_MAP,ECON_PART_BUNDLES,ECON_REWARDS,fortune:{today:fortuneToday,draw:drawFortuneOnce,confirm:fortuneConfirm,list:fortuneList,tiers:FORTUNE_TIERS,pick:fortunePickRpm,tierOf:fortuneTierOf},cheer:{send:sendCheer,for:cheersFor,interactionRemaining},fortuneCardHTML,seasonStripHTML,time:{unlocked:timeUnlocked,progress:timeProgress},seasonItems,noteWeekendDrive,hasUtility,streakMultiplier,timeCodes:timeCodesNow,actions:{econOpenShop:openShop,econOpenSetDemo:openSetDemo,openEquipSheet,fsEquipEntryHTML,econMkEquip:mkEquip,econMkPurchase:mkPurchase,econMkUseMod:mkUseMod,econMkRandom:mkRandom,econMkReset:mkReset,econAvatarMode:avaMode,econMkLoadout:mkLoadout,econOpenFigurineDetail:openFigurineDetail,econFigEquippedId:figEquippedId,econFigThumbURL:figThumbURL,econFigAssetURL:figAssetURL,econFigAll:figAll,econOpenLookDemo:openLookDemo,econOpenItemDetail:openItemDetail,econEquipSet:equipSet,econIsSetOwned:isSetOwned,econOpenExchange:openMaxTab,econOpenMax:openMaxTab,econOpenMiniProfile:openMiniProfile,econOpenTitleBook:openTitleBook,econTitleBookVM:titleBookVM,econEquipRepresentativeTitle:equipRepresentativeTitle,econSwitchTab:switchEconTab,econCheckin:checkin,econExchangeMaxToRpm:exchangeMaxToRpm,econExchangeRpmToMax:exchangeRpmToMax,econPurchase:purchase,econSpendRpm:spendRpm,econEquip:equip,econSetStatus:setStatusText,econSetTimeTitle:setTimeTitle,econRecordDriveHour:recordDriveHour,econNoteWeekendDrive:noteWeekendDrive,econNoteAlldayDay:noteAlldayDay,econRecordCommunity:recordCommunityContribution,econRecordSafeKm:recordSafeKm,econRecordTotalKm:recordTotalKm,econShiftEnd:shiftEnd,econAwardMax:awardMax,econAwardRpm:awardRpm,econQuestClaim:questClaim,econQuestClaimDay:questClaimDay,econRefreshFromServer:refreshFromServer,econApplyServerState:applyServerState,econRenderShop:renderShop,econState:getState,econApplyReferral:applyReferral,econReferralState:()=>({...referralNow(),rewardRpm:ECON_REWARDS.referralRpm}),econEvaluateBadges:evaluateBadges,econBadgeProgress:badgeProgress,econBadgeRaw:badgeRaw,econBikePaintSet:setBikePaint},badges:{list:evaluateBadges,progress:badgeProgress,raw:badgeRaw,driveHour:recordDriveHour,weekend:noteWeekendDrive,allday:noteAlldayDay,community:recordCommunityContribution},v43108:{honorValue,totalAllKm:totalAllKmNow,honorProgressOf:(id)=>{const it=ECON_ITEM_MAP[id];return it?honorProgress(it):null;},honorData:honorExtra},bikePaint:{list:BIKE_PAINTS,map:BIKE_PAINT_MAP,current:bikePaintIdNow,set:setBikePaint,hexOf:bikePaintHexOf,labelOf:bikePaintLabelOf,shortOf:bikePaintShortOf,normId:bikePaintNormId,ensureFilter:bpEnsureFilter,layerFilter:bpLayerFilter,figFilter:bpFigFilter,pickerHTML:bpPickerHTML,refreshDom:bpRefreshShopDom}};}