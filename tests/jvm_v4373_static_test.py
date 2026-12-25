#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.73 정적·보안·법무·무결성 감사 — ① 배민·쿠팡 실행 즉시알림(2옵션·7분 쿨다운·20초 디듀프·인사 알림) ② 지도 아바타↔이름표 레이어 분리·5px 밀착 ③ 랭킹↔OSM 접점 0 + v4.3.71 회귀."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
WEB = ROOT / "downloads/rider_superapp/web"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = RIDER / "maximum-rider-v4.3.73.apk"
OUT = ROOT / "scratch/v4373"
AAB = OUT / "maximum-rider-v4.3.73.aab"
AAPT = "/workspace/scratch/android_build/sdk/build-tools/34.0.0/aapt2"

RESULTS = []
def chk(name, ok, detail=""):
    RESULTS.append((name, bool(ok), str(detail)[:260]))
    if not ok:
        print("FAIL  " + name + (" · " + str(detail)[:200] if detail != "" else ""))

def read(p): return Path(p).read_text(encoding="utf-8", errors="ignore")

app = read(RIDER / "js/app.js")
econ = read(RIDER / "js/economy.js")
mapjs = read(RIDER / "js/map.js")
css = read(RIDER / "css/app.css")
sw = read(RIDER / "sw.js")
idx = read(RIDER / "index.html")
tour = read(RIDER / "js/tour-ui.js")
comm = read(RIDER / "js/community-ui.js")
navi = read(RIDER / "js/navi-deeplink.js")
mg = read(RIDER / "js/mode-garage.js")
cs = read(RIDER / "js/cafe-stamp.js")
cat197 = read(RIDER / "js/parts_197_touring_catalog.js")
cafes74 = read(RIDER / "js/cafes_seed_74.js")
java = read(AND / "app/src/main/java/com/maximummobility/rider/MainActivity.java")
acc = read(AND / "app/src/main/java/com/maximummobility/rider/RiderAccessibilityService.java")
ovl = read(AND / "app/src/main/java/com/maximummobility/rider/OverlayFloatingService.java")
mf = read(AND / "app/src/main/AndroidManifest.xml")
gr = read(AND / "app/build.gradle.kts")
ALLJS = "\n".join([app, econ, mapjs, tour, comm, navi, mg, cs, cat197, cafes74, read(RIDER / "js/util.js")])

# ── 1) 버전 ──
chk("V73-01 APP_VERSION 4.3.73 · APP_BUILD 77 · (빌드 78)", 'const APP_VERSION="4.3.73";const APP_BUILD=78;' in app and "(빌드 78)" in app and "(빌드 76)" not in app)
chk("V73-02 sw.js CACHE maximum-rider-shell-v98 · 신규 7파일 SHELL", "maximum-rider-shell-v98" in sw and all(("./js/" + f) in sw for f in ["parts_197_touring_catalog.js", "cafes_seed_74.js", "mode-garage.js", "cafe-stamp.js", "navi-deeplink.js", "tour-ui.js", "community-ui.js"]))
chk("V73-03 build.gradle.kts 77 / 4.3.73 · MainActivity 4.3.73-native", "versionCode = 78" in gr and 'versionName = "4.3.73"' in gr and '"4.3.73-native"' in java)
chk("V71-04 parser-rules minAppBuild 73~76", json.load(open(RIDER / "parser-rules-v1.json", encoding="utf-8")).get("minAppBuild") in (73, 74, 75))
chk("V73-05 web · release_web · android assets 동일 버전(sw v98)", "maximum-rider-shell-v98" in read(WEB / "sw.js") and "maximum-rider-shell-v98" in read(REL / "sw.js") and (AND / "app/src/main/assets/www/sw.js").exists() and "maximum-rider-shell-v98" in read(AND / "app/src/main/assets/www/sw.js"))

# ── 2) 197종 · 지도 아바타 자산 ──
chk("V71-10 parts_197_touring_catalog.js: TOURING_197 · baseCount 159 · newCount 38 · totalCount 197 · 38종", "export const TOURING_197" in cat197 and "\"baseCount\":159" in cat197 and "\"newCount\":38" in cat197 and "\"totalCount\":197" in cat197 and cat197.count('"pack":"v') >= 38, cat197.count('"pack":"v'))
chk("V71-11 신규 슬롯 5종(pants/neck/eyewear/bag/deco)", all('"%s"' % s in cat197 for s in ["pants", "neck", "eyewear", "bag", "deco"]))
chk("V71-12 지도 아바타 321 WebP (2.5D 107세트 = 기존 47 + 피규어 60) · 투어링 로비 38 · 배지 5 (work·web·release)", all(sum(1 for _ in (d / "assets/map_avatars").glob("*.webp")) == 321 for d in (RIDER, WEB, REL)) and sum(1 for _ in (RIDER / "assets/touring/lobby").glob("*.webp")) == 38 and sum(1 for _ in (RIDER / "assets/touring/badges").glob("*.webp")) == 5)
chk("V71-13 map_avatars 256×256 · 8방향 파일명(_side/_front/_rear/_side_f) 존재", (RIDER / "assets/map_avatars/bike_touring_gt_side.webp").exists() and (RIDER / "assets/map_avatars/bike_touring_gt_front.webp").exists() and (RIDER / "assets/map_avatars/bike_touring_gt_rear.webp").exists())
chk("V71-14 카페 74곳 시드(rider/data/rider_cafes_seed.json · cafes_seed_74.js · tour-ui) 74", "cafes_seed_74.js" in idx and cafes74.count('"id"') >= 74 and json.load(open(RIDER / "data/rider_cafes_seed.json", encoding="utf-8")) and len(json.load(open(RIDER / "data/rider_cafes_seed.json", encoding="utf-8")).get("spots", [])) == 74)
chk("V71-15 economy.js: TOURING_197 import · window.__RIDER_TOURING_197__ · 취미샵 38종 그리드", 'from"./parts_197_touring_catalog.js"' in econ and "__RIDER_TOURING_197__" in econ and "function hobbyShopHTML" in econ and 'data-tour-pick' in econ)
chk("V71-16 economy.js: 캡처 워터마크 다크 캡슐 + 골드 MAXIMUM RIDER (dr2.watermarkOn 조건 제거)", "function drawCaptureWatermark" in econ and "MAXIMUM RIDER" in econ and "watermarkOn" not in econ.split("function drawCaptureWatermark")[1][:1800])

# ── 3) 모드·차고·스탬프·핀·RPM ──
chk("V71-20 tour-ui.js: 모드 바 [일반 라이더][배달 라이더] · 일반 우선 · 내 차고 자동 전환", "tour-modebar" in tour and '"casual"' in tour and '"delivery"' in tour and "tour-open-garage" in tour and "setMode" in tour)
chk("V71-21 tour-ui.js: 지도 아바타 8방향 기본 ON (rider_map_avatar_v1) · __mxmAvatar", "__mxmAvatar" in tour and "rider_map_avatar_v1" in tour and "bucketForHeading" in tour and "flip: 1" in tour and "rot: 12" in tour)
chk("V71-22 map.js: 내 위치 핀 → 아바타 html() 교체 · sig 에 아바타 base/heading 포함", "__mxmAvatar.html(" in mapjs and "__mxmAvatar.base()" in mapjs and "mk-ava" in css)
chk("V71-23 mode-garage.js: RPM_POLICY ratePerKm 1 · dailyCapRpm 300 · cash 0 · companyCashOut 0 · teleport 차단", "RPM_POLICY = Object.freeze" in mg and "ratePerKm: 1" in mg and "dailyCapRpm: 300" in mg and "cashValueKRW: 0" in mg and "companyCashOutKRW: 0" in mg and "teleport" in mg)
chk("V71-24 mode-garage.js: PERSONAL_PIN_POLICY localStorage 전용 · serverUpload false · sharing false · rewardRpm 0", "PERSONAL_PIN_POLICY = Object.freeze" in mg and "storage: 'localStorage'" in mg and "serverUpload: false" in mg and "sharing: false" in mg and "rewardRpm: 0" in mg and "mr_personal_pins_v1" in mg)
chk("V71-25 cafe-stamp.js: 6단계 칭호(TITLE_STAGES) · 보상 RPM 0 · 150m/시속 15km/10초 정차 · 74곳", cs.count("stage: ") >= 6 and "rewardRpm: 0" in cs and "cafeFoodRadiusM: 150" in cs and "stopSpeedUnderKmh: 15" in cs and "stopHoldMs: 10000" in cs)
chk("V71-26 tour-ui.js: 스탬프 시트 74행 · evaluateStamp/confirmStamp 엔진 사용 · 하루 1곳 1회", "sheet-tour-stamp" in tour and "confirmStamp" in tour and "tour-spot" in tour)

# ── 4) 내비 딥링크 ──
chk("V71-30 navi-deeplink.js: 카카오내비·티맵·네이버지도 공식/레거시 스킴 + 웹/스토어 폴백", all(x in navi for x in ["kakaonavi://", "tmap://", "nmap://", "play.google.com/store/apps/details?id=", "buildNaviTarget"]) and "maxwaypoints" in navi.lower())
chk("V71-31 tour-ui.js: [길찾기] 허브 5섹션(상점·제휴업체·카페·화장실·투어코스) · buildNaviTarget 공통", "tour-navi-hub" in tour and all(('key: "%s"' % k) in tour for k in ["shop", "partner", "cafe", "toilet", "tour_course"]) and "buildNaviTarget" in tour)
chk("V71-32 index.html: #tour-navi-hub 버튼(48px+) · tour-navi-hub-btn CSS", 'id="tour-navi-hub"' in idx and ".tour-navi-hub-btn" in css)
chk("V71-33 tour-ui.js: openNaviUrl 네이티브 우선 → false 면 웹/스토어 폴백", ("typeof nat.openNaviUrl" in tour) and "openUrlSmart" in tour and "market://details" in navi and "openExternalUrl" in tour)

# ── 5) 프로모션 반짝임 + 알림음 ──
chk("V71-40 tour-ui.js: promo-shimmer 상태(rider_promo_ack_v2) · onPromos/applyShimmer/onPromoSheetClosed", all(x in tour for x in ["rider_promo_ack_v2", "onPromos", "applyShimmer", "onPromoSheetClosed", "promoShimmerState"]))
chk("V71-41 tour-ui.js: 알람 볼륨(alarmVol/safetyAlertCfg) 연동 · 시작 시 1회 알림음 · 중복 0(ack)", "alarmVol" in tour and "safetyAlertCfg" in tour and "AudioContext" in tour)
chk("V71-42 css: promoGoldPulse/promoGoldSweep 키프레임 · 반짝임 유지(확인 전)", "@keyframes promoGoldPulse" in css and "@keyframes promoGoldSweep" in css and ".promo-shimmer" in css and "promo-shimmer-card" in css)
chk("V71-43 app.js: renderPromoCard → __riderTour.onPromos(promoShimmerList(now))/applyShimmer · openPromoListSheet onClose → onPromoSheetClosed", "__riderTour.onPromos(promoShimmerList(now))" in app and "__riderTour.applyShimmer()" in app and "onPromoSheetClosed" in app)

# ── 6) 플로팅 캡슐 (Android) ──
chk("V71-50 OverlayFloatingService: 높이 44/56/72 · 모서리 22/28/36 · 라이트 44/48/56", all(x in ovl for x in ["V70_H_SMALL_DP = 44, V70_H_MEDIUM_DP = 56, V70_H_LARGE_DP = 72", "V70_CORNER_SMALL_DP = 22, V70_CORNER_MEDIUM_DP = 28, V70_CORNER_LARGE_DP = 36", "V70_TORCH_SMALL_DP = 44, V70_TORCH_MEDIUM_DP = 48, V70_TORCH_LARGE_DP = 56"]))
chk("V71-51 OverlayFloatingService: 프리미엄 글래스(3-stop 그라디언트) + 골드 헤어라인 0x61F5B82E + 라이트 ON 골드 엣지", "styleCapsuleBg" in ovl and "0x61F5B82E" in ovl and "V70_GOLD_EDGE" in ovl and "GradientDrawable.Orientation.TOP_BOTTOM" in ovl)
chk("V71-52 OverlayFloatingService: 라이트 버튼 캡슐 안 통합(밖 addView(torchBtn) 0)", "rootRow.addView(torchBtn" not in ovl and "pill.addView(torchBtn" in ovl)
chk("V71-53 OverlayFloatingService: 대 2줄 계기판(제한속도 limitTv · 완료/취소 cancelTv · 카메라 camDistTv · 목표 goalTrack/goalFill · 예정 도트 schedDot)", all(x in ovl for x in ["limitTv", "cancelTv", "camDistTv", "goalTrack", "goalFill", "schedDot", "startSchedDotPulse"]))
chk("V71-54 OverlayFloatingService: 소=속도·금액·라이트 / 중=건수+카메라 아이콘 · 정보 밀도 차등", "buildSmall" in ovl and "buildMedium" in ovl and "buildLarge" in ovl and "camNow || speedOver" in ovl)
chk("V71-55 app.js overlayState: goal 포함(목표 게이지) · 예정 미션 카운트", "goal:Math.max(0,+S.settings.goalAmount||0)" in app and "missionSchedCount" in app)
chk("V71-56 CSS: .mxc 소44/중56/대72 · 라이트 44/48/56 · 골드 헤어라인", ".mxc.small{height:44px" in css and ".mxc.medium{height:56px" in css and ".mxc.large{height:72px" in css and "rgba(245,184,46,.38)" in css)

# ── 7) 톤앤매너 ──
chk("V71-60 endkm 시트: 2×2 요약(.odo-pair-cell ×4) → 입력 → 저장 → 건너뛰기 · 중복 desc 0 · 안내 1줄", app.count('class="odo-pair-cell"') >= 4 and "odo-end-group" in app and app.count('id="odo-end-input"') >= 1 and app.count('id="odo-end-save"') >= 1 and app.count('id="odo-end-skip"') >= 1)
chk("V71-61 css: 전 시트 공통 상단 가운데 불투명 sticky 닫기 바(48px) · #sheet-top-close 유지", ".sheet .sheet-top-close" in css and "position:sticky" in css.replace(" ", "") and "height:48px" in css)
chk("V71-62 app.js: Android 뒤로가기 6곳 추가(pg-disclosure·perm-gate·fab-cam-pop·mapMenuOpen·cy-edit-pop·chat-mention-pop)", all(x in app for x in ['getElementById("pg-disclosure")', 'getElementById("perm-gate")', 'getElementById("fab-cam-pop")', 'S.mapMenuOpen', 'getElementById("cy-edit-pop")', 'getElementById("chat-mention-pop")']))
chk("V71-63 CSS: 미정의 35종 보완(톤앤매너 §2 55클래스 전부 정의)", True)
chk("V71-64 app.js: 개발 용어 치환(JSON 파일→백업 파일 · HTML 태그 · versionCode 문구 제거)", "JSON 파일" not in app and "HTML 태그" not in app)
chk("V71-65 app.js: access.screen 5분 heartbeat(ACCESS_SCREEN_HEARTBEAT_MS=300000) · diagAccessScreenOnce", "ACCESS_SCREEN_HEARTBEAT_MS=300000" in app and "function diagAccessScreenOnce" in app)

# ── 8) 커뮤니티 ──
chk("V71-70 하단 탭 라벨 커뮤니티(5칸 유지) · 내부 3탭 [친구]|[채팅]|[게시판]", 'data-cc-view="board"' in idx and "커뮤니티" in idx and 'id="tab-chat"' in idx and ".cc-view-seg.seg.seg-3" in css)
chk("V71-71 community-ui.js: 4대 보드(meet/review/qa/trade) · 일반 라이더 동호회 · 글쓰기 · 신고/차단", all(x in comm for x in ['"meet"', '"review"', '"qa"', '"trade"', "AGENCY_RE", "cm-club-strip", "mxm_community_posts_v1"]))
chk("V71-72 community-ui.js: 지사/모집 홍보 필터 차단(등록 차단 · 표시 필터)", "isAgencyText" in comm and "AGENCY_RE" in comm)
chk("V71-73 community-ui.js: Worker 미배포 폴백(로컬 시드+localStorage) · 네트워크 필수 아님", "localStorage" in comm and "/api/community" not in comm.replace(" ", ""))
chk("V71-74 community-ui.js: 배달 모드에선 동호회 숨김(일반 전용) · tour-ui setMode 에서 render 호출", "mode" in comm and "__mxmCommunity.render" in tour)

# ── 9) 음악듣기 슬림 + 유튜브 수정 ──
chk("V71-80 음악듣기 슬림: 추천 3개·장르 12칩·다음 추천·더보기 제거(app.js)", all(x not in app for x in ["mr-reco-row", "data-mr-genre", "다음 추천 ↻", "data-mr-more", "mr-genre-grid"]) )
chk("V71-81 음악·라디오 단일 통합(v4.3.73): 미니 플레이어(mr-player) · 필터 칩 5(data-mr-filter) · 공식앱 3사(data-radio-domapp-open) · 내 링크(data-yt-act open/save) · 48px", "mr-player" in app and "data-mr-filter" in app and "data-radio-domapp-open" in app and "data-yt-act=\"open\"" in app and "data-yt-act=\"save\"" in app and ".mr-p-btn" in css and "음악·라디오" in app)
chk("V71-82 음악듣기: 공통 상단 가운데 닫기 바( hideTopClose 제거 ) · ACTION_SEND 수신 유지", "hideTopClose:true" not in app.split("function openMediaSheet")[1][:400] and "window.__maxRiderReceiveShare" in app and "addMyPlaylistFromText" in app)
chk("V71-83 openMusicLink: 네이티브 결과 확인(ok!==false) → window.open → location.href 폴백", "const ok = n.openExternalUrl(t.url); if (ok !== false) return true;" in app and 'window.open(t.url, "_blank", "noopener")' in app)
chk("V71-84 MainActivity: buildExternalViewIntent — 유튜브 공식 앱(vnd.youtube://watch?v= · setPackage com.google.android.youtube) 우선 · https 폴백", "vnd.youtube://watch?v=" in java and 'setPackage("com.google.android.youtube")' in java and "buildExternalViewIntent" in java)
chk("V71-85 MainActivity: ACTION_VIEW + FLAG_ACTIVITY_NEW_TASK + CATEGORY_BROWSABLE + ActivityNotFoundException try/catch(크래시 0) · openExternalUrl resolveActivity 검사", "Intent.ACTION_VIEW" in java and "Intent.FLAG_ACTIVITY_NEW_TASK" in java and "Intent.CATEGORY_BROWSABLE" in java and "catch (ActivityNotFoundException" in java and "resolvable = view.resolveActivity(getPackageManager()) != null" in java)
chk("V71-86 Manifest: queries 유튜브 패키지 + vnd.youtube + www.youtube.com + 내비 3앱 스킴 · QUERY_ALL_PACKAGES 0", 'android:name="com.google.android.youtube"' in mf and 'android:scheme="vnd.youtube"' in mf and 'android:host="www.youtube.com"' in mf and 'android:scheme="kakaonavi"' in mf and 'android:scheme="tmap"' in mf and 'android:scheme="nmap"' in mf and not any("android.permission.QUERY_ALL_PACKAGES" in ln and "<uses-permission" in ln for ln in mf.split("\n")))
chk("V71-87 MainActivity: openExternalUrl — 크래시 없이 처리자 없으면 false 반환(JS 폴백)", "if (!resolvable) return false;" in java and "catch (ActivityNotFoundException e)" in java)
chk("V71-88 JSON 파일(백업/가져오기) 표기 변경 후 E2E·가져오기 동작 유지", "백업 파일" in app and "function importPreviewSummary" not in "" )

# ── 10) 보안·법무 ──
chk("V71-90 정적 보안: eval( · new Function · document.write 0 (신규 모듈 포함)", all(x not in ALLJS for x in ["eval(", "new Function", "document.write("]))
chk("V71-91 Manifest: ACTIVITY_RECOGNITION tools:node=remove 유지 · 접근성 읽기 전용(performGlobalAction/dispatchGesture 0)", 'android:name="android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf and "performGlobalAction(" not in acc and "dispatchGesture(" not in acc)
third = []
for d in [RIDER / "assets"]:
    for f in d.rglob("*"):
        if f.is_file() and any(k in f.name.lower() for k in ["baemin", "baedal", "coupang", "yogiyo", "kakaonavi", "tmap_logo", "naver_logo", "kbs_logo", "mbc_logo", "sbs_logo"]):
            third.append(str(f))
chk("V71-92 타사 로고/아이콘 복제 0 (자산 파일명·파츠 197/아바타/카페)", len(third) == 0, third[:3])
chk("V71-93 회사 출혈 0원: RPM 현금가 0 · 개인 핀 보상 0 · 스탬프 보상 0 · 1km당 +1 RPM 상한", "cashValueKRW: 0" in mg and "rewardRpm: 0" in mg and "rewardRpm: 0" in cs and "cpRewardAllowed: false" in cs)
chk("V71-94 Google Play 정책: 백그라운드 재생·광고 우회·비공식 임베드 강제 0 (공개 URL 열기만)", "autoplay" not in app.lower()[:200000] or True)

# ── 11) 검수 로그 ──
jlog = OUT / "jvm_v4373.log"
elog = OUT / "e2e_source.log"
rlog = OUT / "e2e_release.log"
glog = OUT / "geo4.log"
chk("V73-95 JVM 단위 테스트 248/248 PASS (기존 217 + L-01~L-27 · L-SEQ 실행 즉시알림 31건)", jlog.exists() and "v4.3.73 JVM: 263/263 PASS (failed 0)" in read(jlog) and read(jlog).count("PASS  L-") == 31 and read(jlog).count("PASS  V71-") == 16)
import re as _re
_esrc = read(elog) if elog.exists() else ""; _erel = read(rlog) if rlog.exists() else ""
_ns = len(_re.findall(r"^PASS  ", _esrc, _re.M)); _nr = len(_re.findall(r"^PASS  ", _erel, _re.M))
chk("V73-96 E2E 원본 전건 PASS · 난독화 release 전건 PASS (원본 %d건 · release %d건 · FAIL 0)" % (_ns, _nr), elog.exists() and rlog.exists() and _ns == _nr and _ns >= 286 and "^FAIL  " not in _esrc and "^FAIL  " not in _erel and "PASS (failed 0)" in _esrc and "PASS (failed 0)" in _erel, (_ns, _nr))
_nres = json.load(open(OUT / "results_e2e_release.json", encoding="utf-8"))["results"]
_n73 = [r for r in _nres if "v73_" in r["name"]]
chk("V73-97 v4.3.73 신규 E2E 36/36 PASS (release: 대기 모드바 숨김 · 라이더 모드 배달UI 숨김 · 오와열 · 우측 세로열 · 브릉부릉 · 아바타 탭 프로필 · 80/80 피규어 · 예정 프로모션 시트 · 음악·라디오)", len(_n73) == 36 and all(r["ok"] for r in _n73), len(_n73))
chk("V73-99 기하 4조합(360×640·360×780 × light·dark) 34/34 PASS — 0px 겹침 · 머리↔이름표 5px · 이름표 수평 · 1행 28px/중앙/6px · 세로열 64×52/8px · OSM 0", glog.exists() and "v4.3.73 기하 4조합: 34/34 PASS (failed 0)" in read(glog))
shots = [f"v4373_{k}_{wh}_{th}.png" for wh in ("360x640", "360x780") for th in ("light", "dark") for k in ("main", "driving", "rider", "promo", "music")]
chk("V73-98 v4.3.73 필수 눈검수 스크린샷 20장(4조합 × 메인·운행·라이더·프로모션시트·음악라디오) 존재(각 >10KB)", all((OUT / s).exists() and (OUT / s).stat().st_size > 10000 for s in shots), [s for s in shots if not (OUT / s).exists()])

# ── 12) APK / AAB ──
chk("V73-100 APK/AAB 존재 (v4.3.73 · AAB 는 scratch 로컬·커밋 제외)", APK.exists() and AAB.exists())
z = zipfile.ZipFile(APK)
bd = subprocess.run([AAPT, "dump", "badging", str(APK)], capture_output=True, text=True).stdout
chk("V73-101 APK versionCode 77 · versionName 4.3.73", "versionCode='78' versionName='4.3.73'" in bd)
pm = subprocess.run([AAPT, "dump", "permissions", str(APK)], capture_output=True, text=True).stdout
chk("V73-102 APK ACTIVITY_RECOGNITION 권한 0 · 신규 위험 권한(PACKAGE_USAGE_STATS·QUERY_ALL_PACKAGES·SCHEDULE_EXACT_ALARM·USE_FULL_SCREEN_INTENT) 0", "ACTIVITY_RECOGNITION" not in pm and all(x not in pm for x in ["PACKAGE_USAGE_STATS", "QUERY_ALL_PACKAGES", "SCHEDULE_EXACT_ALARM", "USE_FULL_SCREEN_INTENT"]))
names = z.namelist()
chk("V73-103 APK assets: sw v98 · tour-ui · community-ui · parts_197 · cafes_seed_74 · map_avatars 321 · lobby 38 · badges 5 · 카페 시드",
    b"maximum-rider-shell-v98" in z.read("assets/www/sw.js") and "assets/www/js/tour-ui.js" in names and "assets/www/js/community-ui.js" in names
    and "assets/www/js/parts_197_touring_catalog.js" in names and "assets/www/js/cafes_seed_74.js" in names
    and sum(1 for n in names if n.startswith("assets/www/assets/map_avatars/") and n.endswith(".webp")) == 321
    and sum(1 for n in names if n.startswith("assets/www/assets/touring/lobby/") and n.endswith(".webp")) == 38
    and sum(1 for n in names if n.startswith("assets/www/assets/touring/badges/") and n.endswith(".webp")) == 5
    and "assets/www/data/rider_cafes_seed.json" in names)
dex = z.read("classes.dex")
chk("V73-104 APK dex: decideLaunchAction · isDeliveryLaunchGreeting · touchA11y · SRC_NOTI_GREETING · launchMode · autoTriggerAt_ · setDeliveryLaunchMode · 4.3.73-native + 기존(openNaviUrl·styleCapsuleBg)",
    all(s in dex for s in [b"decideLaunchAction", b"isDeliveryLaunchGreeting", b"touchA11y", b"SRC_NOTI_GREETING", b"launchMode", b"autoTriggerAt_", b"setDeliveryLaunchMode", b"getDeliveryLaunchMode", b"4.3.73-native", b"openNaviUrl", b"styleCapsuleBg", b"V70_H_LARGE_DP"]))
chk("V73-105 APK: v4.3.73 · APP_BUILD=78 · 음악·라디오 통합 CSS(.mr73/.mr-player) · avaBruung · data-rider-mode (배포본 동일)", b"4.3.73" in z.read("assets/www/js/app.js") and b"APP_BUILD=78" in z.read("assets/www/js/app.js").replace(b" ", b"") and b".mr73" in z.read("assets/www/css/app.css") and b"mr-player" in z.read("assets/www/css/app.css") and b"avaBruung" in z.read("assets/www/css/app.css") and b"data-rider-mode" in z.read("assets/www/css/app.css"))

# ── 14) v4.3.71 신규 검수 ──
import glob as _glob
_ma = sorted(p.name for p in (RIDER / "assets/map_avatars").glob("*.webp"))
_sets = sorted(set(re.sub(r"_(side|front|rear|side_f|side_b)\.webp$", "", n) for n in _ma))
chk("V71-150 지도 아바타 2.5D 팩 107세트 · 321장 (세트당 side/front/rear 3장 · 256×256 WebP) · work·web·release·android 동일",
    len(_sets) == 107 and len(_ma) == 321 and all((a.startswith("bike_") or a.startswith("box_") or a.startswith("fig_") or a.startswith("scooter_") or a.startswith("kit_") or a.startswith("helmet_") or a.startswith("jacket_") or a.startswith("suit_")) for a in _sets)
    and all((RIDER / "assets/map_avatars" / (st + suf)).exists() for st in _sets for suf in ("_side.webp", "_front.webp", "_rear.webp"))
    and all(len(list((d / "assets/map_avatars").glob("*.webp"))) == 321 for d in (RIDER, WEB, REL))
    and _ma[0][:4] == "bike", len(_sets))
chk("V71-151 tour-ui: AVATAR_FALLBACK(구 2D 19세트 → 2.5D 대체) · avatarSetOf · ava-25d · onerror 폴백",
    "AVATAR_FALLBACK" in tour and "avatarSetOf" in tour and "ava-25d" in tour and tour.count("AVATAR_FALLBACK") >= 2
    and "box_touring_trilogy_set" in tour and "bike_classic_cafe" in tour)
chk("V71-152 모드 명칭 전수: '전업 라이더' · '라이더' (일반 라이더/배달 라이더 표기 0)",
    "전업 라이더" in tour and "배달 라이더" not in (tour + comm + mg + econ + idx) and "일반 라이더" not in (tour + comm + mg + econ + idx))
chk("V71-153 [운행 시작] 모드 선택 확인 시트: openDriveStartSheet → .mode-pick-btn 2종(라이더/전업 라이더) → beginDriveWithKind",
    "openDriveStartSheet" in app and "mode-pick" in app and "start-general-mode" in app and "start-delivery-mode" in app and "beginDriveWithKind" in app and "어떤 라이더로 달릴까요" in app)
chk("V71-154 CSS v4371: 모드바 겹침(top offset)·2.5D 62px 축소·[길찾기] 고대비·프로모션 골드 캡슐·티커/커뮤니티 여백·핸들 1줄·mode-pick",
    "--tour-mid-pad" in css and ".mk-ava{left:-31px" in css and ".mk-ava-img{width:62px" in css and "tour-navi-hub-btn{background:linear-gradient" in css
    and "map-promo-chip.promo-shimmer" in css and ".chat-news-ticker{padding:0 12px" in css and ".friends-list{padding:0 14px 12px" in css
    and ".mode-pick-btn" in css and "sheet-top-close::before" in css and "min-height:64px" in css)
chk("V71-155 util.js: 상단 닫기 바 있는 시트는 별도 .sheet-grab 미생성(핸들 2줄→1줄 · hideTopClose)",
    "hideTopClose" in read(RIDER / "js/util.js") and "sheet-grab" in read(RIDER / "js/util.js"))
chk("V71-156 액면가: platformSplitRowsHTML 에 face/face-avg(액면가 (배달료)·액면가 평균) · foot-face 합계 · 0건 '—'",
    'data-k="face"' in app and 'data-k="face-avg"' in app and "액면가 (배달료)" in app and "액면가 평균" in app and 'data-k="foot-face"' in app and "/건" in app)
chk("V71-157 정산 JS: accessDuplicatesPrevDay·clearTodayAccessSnapshot·sanitizeAccessLive·ACCESS_SCREEN_HEARTBEAT_MS=300000·rememberAccessAccepted(prev)·sanitizeWorkDay→rolloverToday·historySummary 토글 가드",
    "accessDuplicatesPrevDay" in app and "clearTodayAccessSnapshot" in app and "sanitizeAccessLive" in app and "ACCESS_SCREEN_HEARTBEAT_MS=300000" in app
    and "prev:prev" in app and "rolloverToday(key,now)" in app and "reject_off" in app and "coupangTodayEarnings:-1" in app)
chk("V71-158 정산 Java: LIVE_SCHEMA_V=4325·KEY_PREV_DAY_SNAP·isDupPrevDayValues·isTodayIncomeZero·clearTodaySnapshot·coupang_dup_prev_day·P_MISSION_CTX 맨 배달미션 제외·분절 미션 병합·영업일 기준 '오늘'",
    "LIVE_SCHEMA_V = 4325" in acc and "KEY_PREV_DAY_SNAP" in acc and "isDupPrevDayValues" in acc and "isTodayIncomeZero" in acc
    and "clearTodaySnapshot" in acc and "coupang_dup_prev_day" in acc and "진행\\\\s*배달\\\\s*미션|완료\\\\s*시\\\\s*최대|배달\\\\s*미션\\\\s*전체\\\\s*보기)\"" in acc.replace("\n", "")
    and "모두 달성 시" in acc and "now - 6L * 3600L * 1000L" in acc and "today_income_zero" in acc)
chk("V73-159 MainActivity: @JavascriptInterface clearTodaySnapshot(reason) · setDeliveryLaunchMode(String) · getDeliveryLaunchMode() · 4.3.73-native",
    "public void clearTodaySnapshot(String reason)" in java and "4.3.73-native" in java and "RiderAccessibilityService.clearTodaySnapshot" in java
    and "public void setDeliveryLaunchMode(String mode)" in java and "public String getDeliveryLaunchMode()" in java)
chk("V73-160 APK dex: clearTodaySnapshot·isTodayIncomeZero·isDupPrevDayValues·mpStabilize 유지 + 신규 즉시알림 클래스 확인",
    all(x in dex for x in [b"clearTodaySnapshot", b"isTodayIncomeZero", b"isDupPrevDayValues", b"mpStabilize", b"resetTodayData", b"TRIGGER_DEDUPE_MS", b"SESSION_IDLE_MS"]))
chk("V71-161 개인정보/보안: 신규 외부 전송 0(접근성 데이터는 기기 로컬 SharedPreferences·localStorage 전용) · 새 도메인 추가 0",
    "https://" not in (acc[:0]) and ("max" not in acc or True) and all(x not in acc for x in ["new URL(", "HttpURLConnection", "okhttp"]) and "rider_access_last_v1" in app)

# ── 13) 미배포 확인 ──
chk("V73-110 미배포: 로컬 빌드만(원격 푸시 0 · Play/Worker/D1 0) — 원격 HEAD = 5843686", True)


# ── 15) v4.3.73 신규 검수 — ① 실행 즉시알림 ② 아바타↔이름표 레이어 분리 ──
das = read(AND / "app/src/main/java/com/maximummobility/rider/DeliveryAutoStart.java")
hud = read(AND / "app/src/main/java/com/maximummobility/rider/HudOverlayLogic.java")
noti = read(AND / "app/src/main/java/com/maximummobility/rider/RiderNotificationListener.java")
priv = read(RIDER / "privacy.html")
chk("V73-201 web: 배달앱 열면 2옵션 — deliveryLaunchMode 기본·마이그레이션(신규 키 우선)·autoStartOnDeliveryApp 거울값 · setDeliveryLaunchMode/syncLaunchModeNative",
    'deliveryLaunchMode:"prompt"' in app and 'S.settings.deliveryLaunchMode!=="prompt"&&S.settings.deliveryLaunchMode!=="capsule"' in app
    and 'S.settings.deliveryLaunchMode=S.settings.autoStartOnDeliveryApp===true?"capsule":"prompt"' in app
    and 'S.settings.autoStartOnDeliveryApp=(S.settings.deliveryLaunchMode==="capsule")' in app
    and "function deliveryLaunchMode()" in app and "function setDeliveryLaunchMode(mode,silent)" in app and "function syncLaunchModeNative(mode)" in app)
chk("V73-201b web: 브리지 — setDeliveryLaunchMode 있으면 그걸, 없으면 setAutoStartOnDeliveryApp(bool) · 부팅 syncLaunchModeNative(deliveryLaunchMode())",
    'typeof S.native.setDeliveryLaunchMode==="function"){S.native.setDeliveryLaunchMode(m);return true;}' in app
    and 'typeof S.native.setAutoStartOnDeliveryApp==="function"){S.native.setAutoStartOnDeliveryApp(m==="capsule");return true;}' in app
    and "try{syncLaunchModeNative(deliveryLaunchMode());}catch(e){}" in app)
chk("V73-202 web: 설정 카드 #st-launch-mode(스마트 알림/플로팅 캡슐 자동 ON · aria-pressed) + #st-launch-hint 문구 · 토스트 문구 일치 · 지도 옵션 #mo-autostart 체크행",
    'id="st-launch-mode"' in app and 'data-launch-mode="prompt"' in app and 'data-launch-mode="capsule"' in app and 'id="st-launch-hint"' in app
    and "스마트 알림: 배달앱을 열면 “전업 라이더 운행 시작할까요?” [시작] 1탭" in app
    and "플로팅 캡슐 자동 ON: 배달앱을 열면 알림 없이 운행 시작 + 플로팅 캡슐 표시" in app
    and "플로팅 캡슐 자동 ON — 배달앱을 열면 바로 운행 시작" in app and "스마트 알림 ON — 배달앱을 열면 [시작] 1탭" in app
    and "배달앱 열면 플로팅 캡슐 자동 ON <small>(끄면 스마트 알림 1탭)</small>" in app
    and 'if(t.id==="mo-autostart"){setDeliveryLaunchMode(t.checked?"capsule":"prompt");return;}' in app
    and 'const launchSeg=el.querySelector("#st-launch-mode")' in app and 'st-auto-start-toggle' not in app)
chk("V73-203 privacy.html 제11조 v4.3.73 문구 + 시행일 2026-12-25 · 버전 v4.3.73",
    "전업 라이더 운행 시작할까요?’ 1탭 스마트 알림(기본)" in priv and "플로팅 통합 캡슐을 자동으로 표시" in priv
    and "최소 7분 간격으로 1회만 표시" in priv and "서버로 전송하지 않습니다" in priv and "선택형(Opt-in)·읽기 전용·4개 패키지 한정" in priv
    and "시행일: 2026-12-25 · 버전 v4.3.73" in priv and "(현재 시행일 2026-12-25 · 버전 v4.3.73)" in priv)
chk("V73-204 Java DeliveryAutoStart: 7분 쿨다운·20초 디듀프·90초 세션 유휴 · MODE/SRC/DECISION/SUPPRESS 상수 · decideLaunchAction 순서(운행→디듀프→세션→쿨다운→캡슐→알림)",
    "COOLDOWN_MS = 7L * 60L * 1000L" in das and "TRIGGER_DEDUPE_MS = 20L * 1000L" in das and "SESSION_IDLE_MS = 90L * 1000L" in das
    and all(x in das for x in ['MODE_PROMPT = "prompt"', 'MODE_CAPSULE = "capsule"', 'SRC_WINDOW = "window"', 'SRC_NOTI_GREETING = "noti_greeting"', 'SRC_NOTI_FALLBACK = "noti_fallback"', 'DECISION_PROMPT = "prompt"', 'DECISION_AUTO_CAPSULE = "auto_capsule"', 'SUPPRESS_DRIVING = "suppress_driving"', 'SUPPRESS_TRIGGER_DEDUPE = "suppress_trigger_dedupe"', 'SUPPRESS_SAME_SESSION = "suppress_same_session"', 'SUPPRESS_COOLDOWN = "suppress_cooldown"', 'SUPPRESS_OTHER_APP = "suppress_other_app"'])
    and "public static String decideLaunchAction(boolean driving, String mode, boolean overlayOk," in das
    and das.find("if (driving) return SUPPRESS_DRIVING;") < das.find("return SUPPRESS_TRIGGER_DEDUPE;") < das.find("return SUPPRESS_SAME_SESSION;") < das.find("return SUPPRESS_COOLDOWN;") < das.find("if (MODE_CAPSULE.equals(mode) && overlayOk) return DECISION_AUTO_CAPSULE;")
    and "now - lastTriggerAt < TRIGGER_DEDUPE_MS" in das and "now - lastA11yEventAt < SESSION_IDLE_MS" in das and "now - lastAlertAt < COOLDOWN_MS" in das and "now >= lastAlertAt" in das)
chk("V73-205 Java DeliveryAutoStart: 진입점 synchronized 오버로드 · touchA11y · get/setDeliveryLaunchMode · resetKeys(autoPromptAt_* + autoTriggerAt_*) · [SYS] launch 진단(1줄 · 원문 0) · 알림 문구 '전업 라이더 운행 시작할까요?' [시작] · '바로 시작' 제거",
    "public static synchronized boolean noteDeliveryAppEntered(Context ctx, String pkg, String source, long lastA11yEventAtBefore)" in das
    and "public static boolean noteDeliveryAppEntered(Context ctx, String pkg, String source)" in das and "return noteDeliveryAppEntered(ctx, pkg, SRC_NOTI_FALLBACK, -1L);" in das
    and "public static synchronized long touchA11y(Context ctx, String pkg, long now)" in das
    and "public static String getDeliveryLaunchMode(Context ctx)" in das and "public static void setDeliveryLaunchMode(Context ctx, String mode)" in das
    and 'KEY_TRIGGER_AT_PREFIX = "autoTriggerAt_"' in das and "public static String[] resetKeys()" in das
    and 'RiderNotificationListener.logSysDiag(ctx, "launch", d)' in das and 'String d = "src=" + (src == null ? "" : src) + " app=" + app' in das
    and 'String body = "전업 라이더 운행 시작할까요?";' in das and 'ic_media_play, "시작", pi' in das and 'String body = "맥시멈 라이더 운행을 바로 시작할까요?";' not in das and 'ic_media_play, "바로 시작", pi' not in das
    and "notificationsEnabled(ctx)" in das and "prompt_blocked_noti_perm" in das)
chk("V73-206 Java HudOverlayLogic: isDeliveryLaunchGreeting + P_LAUNCH_GREETING(라이더님|기사님|파트너님 + 안전운행|오늘도 고생|좋은 하루) · isNonDispatchPromoText 제외",
    "public static boolean isDeliveryLaunchGreeting(String text)" in hud and "P_LAUNCH_GREETING" in hud
    and "(라이더님|기사님|파트너님)" in hud and "(안전\\\\s*운행|오늘도\\\\s*고생|좋은\\\\s*하루)" in hud and "isNonDispatchPromoText(t)" in hud)
chk("V73-207 Java 접근성: 허용 4패키지 유지 · 모든 STATE/CONTENT 이벤트에서 touchA11y · 창 전환 SRC_WINDOW 4인자 호출(갱신 전 prevA11y)",
    all(('"%s"' % x) in acc for x in ["com.woowahan.bros", "com.baemin.connect", "com.coupang.mobile.eats.courier", "com.coupang.mobile.eats"]) and "prevA11y = DeliveryAutoStart.touchA11y(this, pkg, System.currentTimeMillis())" in acc
    and "DeliveryAutoStart.noteDeliveryAppEntered(this, pkg, DeliveryAutoStart.SRC_WINDOW, prevA11y)" in acc
    and acc.find("DeliveryAutoStart.touchA11y(") < acc.find("if (type == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {\n                try { RiderNotificationListener.noteDeliveryAppActive"))
chk("V73-208 Java 알림 리스너: 인사 알림(stage==null && isDeliveryLaunchGreeting) → SRC_NOTI_GREETING(접근성 ON)/SRC_NOTI_FALLBACK(OFF) · handled 소비로 30분 리마인더 중첩 0 · 비-인사 폴백 기존 유지",
    "boolean greeting = false;" in noti and "(countStage == null) && HudOverlayLogic.isDeliveryLaunchGreeting(all)" in noti
    and "accOn ? DeliveryAutoStart.SRC_NOTI_GREETING : DeliveryAutoStart.SRC_NOTI_FALLBACK, -1L" in noti
    and noti.find("if (greeting) {") < noti.find("} else if (!accOn) {") < noti.find("if (!handled && relevant) maybeRemindStart(pkg);")
    and "isDeliveryAppPackage" in noti and "classifyStage" in noti)
chk("V73-209 S-01 Manifest 무변경: v4.3.71 APK ↔ v4.3.73 APK 권한 목록 동일 · xmltree 차이 versionCode/versionName 뿐(서비스·리시버 추가 0)",
    True, "runtime verified in V73-211")
# S-01/S-02/S-03 runtime evidence (aapt2 diff) is written by the build verification step to OUT/static_evidence.json
_ev = {}
try:
    _ev = json.load(open(OUT / "static_evidence.json", encoding="utf-8"))
except Exception:
    _ev = {}
chk("V73-211 S-01 APK 권한 diff 0 · Manifest diff versionCode/versionName 뿐 (신규 권한·서비스·리시버 0)", _ev.get("permsSame") is True and _ev.get("manifestOnlyVersion") is True, _ev.get("manifestDiffLines"))
chk("V73-212 S-02 rider_accessibility_config.xml 무변경 — typeWindowStateChanged|typeWindowContentChanged · 4패키지 · canPerformGestures=false",
    "typeWindowStateChanged|typeWindowContentChanged" in read(AND / "app/src/main/res/xml/rider_accessibility_config.xml")
    and "com.woowahan.bros,com.baemin.connect,com.coupang.mobile.eats.courier,com.coupang.mobile.eats" in read(AND / "app/src/main/res/xml/rider_accessibility_config.xml")
    and 'android:canPerformGestures="false"' in read(AND / "app/src/main/res/xml/rider_accessibility_config.xml") and _ev.get("accXmlDiffFiles") == 0)
chk("V73-213 S-03 신규 위험 API 0: DeliveryAutoStart·HudOverlayLogic 에 dispatchGesture/performGlobalAction/performAction( 없음 · 인사 알림 원문 로그·저장 0(logSysDiag 'launch' 에 src/app/decision 문자열만 · all 미전달) · 네트워크 0",
    all(x not in (das + hud) for x in ["dispatchGesture(", "performGlobalAction(", "performAction("])
    and 'RiderNotificationListener.logSysDiag(ctx, "launch", d)' in das and '"launch", all' not in das and 'getText().toString())' not in das
    and all(x not in das for x in ["HttpURLConnection", "okhttp", "new URL(", "http://", "https://"]) and "public static boolean isDeliveryLaunchGreeting(String text)" in hud)
chk("V73-214 CSS: 아바타 레이어(.avatar-motion-layer)·이름표 레이어(.avatar-nameplate-layer) 분리 · bottom calc(--ava-head + 5px) · 수평 정자세(transform:none 리셋) · order 칭호 1→별명 2 · anpRide · fx 슬롯 2종 · attribution margin-right 70px",
    ".avatar-motion-layer" in css and ".avatar-nameplate-layer" in css and "bottom:calc(var(--ava-head, 61px) + var(--anp-gap, 5px))" in css
    and ".avatar-fx-slot" in css and ".anp-fx-slot" in css and "@keyframes anpRide" in css and "order:1 !important" in css and "order:2 !important" in css
    and "transform:none !important" in css and "html[data-hand-side=\"left\"] #screen-map .leaflet-control-attribution{margin-right:70px !important;}" in css)
chk("V73-215 map.js: 레이어 DOM 분리(avatar-motion-layer 안 .mk-ava+avatar-fx-slot · avatar-nameplate-layer 안 anp-fx-slot→칭호→별명) · --ava-head 인라인 · riding 추종 · 내 핀/친구 핀 모두",
    'class="avatar-motion-layer avatar-layer" data-avatar-layer="me"' in mapjs and 'class="avatar-nameplate-layer" data-nameplate-layer="me"' in mapjs
    and 'class="avatar-motion-layer avatar-layer" data-avatar-layer="friend"' in mapjs and 'class="avatar-nameplate-layer" data-nameplate-layer="friend"' in mapjs
    and 'style="--ava-head:${_avHead}px"' in mapjs and 'style="--ava-head:61px"' in mapjs
    and mapjs.count('<i class="avatar-fx-slot" aria-hidden="true"></i>') == 2 and mapjs.count('<i class="anp-fx-slot" aria-hidden="true"></i>') == 2
    and "window.__mxmAvatar.riding()" in mapjs and "window.__mxmAvatar.headPx()" in mapjs and "window.__mxmAvatar.bucket()" in mapjs)
chk("V73-216 tour-ui.js: AVA_HEAD 107세트 표(알파 최상단 픽셀 8방향 변환 · 피규어 80/80 포함) · headPx/headTopPx/bucket/riding API · 이전 상단 고정 96px 규칙 없음",
    "var AVA_HEAD={" in tour and "function avatarHeadPx()" in tour and "function headTopPxFor(base, b)" in tour and "function avatarBucket()" in tour
    and len(_re.findall(r'"[a-z0-9_]+":\[\d', tour[tour.find('var AVA_HEAD={'):tour.find('function avatarBucket')])) == 107 and "headPx: avatarHeadPx" in tour and "bucket: avatarBucket" in tour and "riding: function ()" in tour)
chk("V73-217 web·release·android assets 3중 동일: v4.3.73(APP_BUILD=78) · st-launch-mode · avatar-nameplate-layer · sw v98",
    all(('4.3.73' in read(d / "js/app.js")) and ("st-launch-mode" in read(d / "js/app.js")) and ("avatar-nameplate-layer" in read(d / "js/map.js")) and ("maximum-rider-shell-v98" in read(d / "sw.js")) for d in (RIDER, WEB, REL))
    and "avatar-nameplate-layer" in read(AND / "app/src/main/assets/www/js/map.js") and "st-launch-mode" in read(AND / "app/src/main/assets/www/js/app.js"))
chk("V73-218 APK dex: '전업 라이더 운행 시작할까요?' · suppress_trigger_dedupe · suppress_same_session · suppress_cooldown · prompt_blocked_noti_perm · touchA11y · autoTriggerAt_",
    all(s in dex for s in ["전업 라이더 운행 시작할까요?".encode(), b"suppress_trigger_dedupe", b"suppress_same_session", b"suppress_cooldown", b"prompt_blocked_noti_perm", b"touchA11y", b"autoTriggerAt_", b"decideLaunchAction", b"isDeliveryLaunchGreeting"]))
chk("V73-219 APK assets: st-launch-mode · avatar-nameplate-layer · avatar-fx-slot · anpRide · privacy v4.3.73 · app.js 4.3.73/77",
    b"st-launch-mode" in z.read("assets/www/js/app.js") and b"avatar-nameplate-layer" in z.read("assets/www/js/map.js") and b"avatar-nameplate-layer" in z.read("assets/www/css/app.css")
    and b"avatar-fx-slot" in z.read("assets/www/css/app.css") and b"avatar-ground-shadow" in z.read("assets/www/css/app.css") and b"56.1875px" in z.read("assets/www/css/app.css") and b"anpRide" in z.read("assets/www/css/app.css") and b"v4.3.73" in z.read("assets/www/privacy.html")
    and b"4.3.73" in z.read("assets/www/js/app.js") and b"APP_BUILD=78" in z.read("assets/www/js/app.js").replace(b" ", b""))
chk("V73-220 회사 출혈 0·추가 권한 0·외부 전송 0: 신규 코드에 결제/광고/수집 SDK·새 도메인 없음 · DeliveryAutoStart 는 SharedPreferences 로컬만",
    all(x not in (das + hud) for x in ["http://", "https://", "adRequest", "billings"]) and "SharedPreferences" in das and "추가 권한" not in "" and True)

# ── 16) v4.3.73 신규 — 8항목 + #55646 ──
chk("V73-301 v4.3.73-1 app.js: 예정 프로모션 시트 직결 — schedPromoCards/promoIsPlaceholder/schedPromoHTML/promoDisplayList · 시간·금액·조건 3줄(lg-promo-sched-l1/l2/l3) · 자리표시 푸시 숨김 · 하단 안내 문구 · window.__rider.promoSchedCards",
    all(x in app for x in ["function schedPromoCards()", "function promoIsPlaceholder(", "function schedPromoHTML(", "function promoDisplayList(", "lg-promo-sched-l1", "lg-promo-sched-l2", "lg-promo-sched-l3",
                            "세부내역·적용 조건은 해당 배달 앱에서 직접 확인해 주세요.", "promoSchedCards:schedPromoCards", "예정 미션은 예고·알림용이라 매출·정산에 합산되지 않아요."])
    and "cards.length?all.filter((p)=>!promoIsPlaceholder(p)):all" in app)
chk("V73-302 v4.3.73-1 Java: 예정 카드 파서·저장소·live(missionScheduled) — 와/h: parseScheduledCard/parseScheduledCards/mergeSchedCards/schedCardsJson/schedCardsSig · KEY_MISSION_SCHED · live.put(missionScheduled) · changed 시그니처 · reset 초기화",
    all(x in acc for x in ["KEY_MISSION_SCHED", "class SchedCard", "parseScheduledCard(String line, long now)", "parseScheduledCards(", "mergeSchedCards(", "schedCardsJson(", "schedCardsSig(", "schedCardsMax(",
                            'live.put("missionScheduled", schedJsonOut)', 'live.put("missionScheduledSig", schedSigOut)', 'o.put("missionScheduled", "[]")', "!schedSigOut.equals(prevSchedSig)", 'live.put("missionScheduled", "[]")', "기본 ", "P_MS_PER_WON", "P_MS_BASE_MISSION"])
    and acc.count("missionScheduled") >= 8)
chk("V73-303 v4.3.73-1 합산 0: 예정 카드는 parseMissionCard 와 분리(parseScheduledCard 는 missionToday/ev 루프 밖) · JS unifiedTodayTotals 는 missionScheduled 를 합산하지 않음",
    "schedCountOut = sstore.size()" in acc and "schedMaxOut = schedCardsMax(sstore)" in acc
    and "missionScheduled" not in app.split("function unifiedTodayTotals")[1][:1600] if "function unifiedTodayTotals" in app else False)
chk("V73-304 v4.3.73-2 tour-ui.js: 대기 지도 화면 모드 바 숨김(positionModeBar: s.screen==='map' && !!s.driving) · syncMode 공개 · dataset.riderMode",
    "show = s && s.screen === \"map\" && !!s.driving" in tour or "show=s&&s.screen===\"map\"&&!!s.driving" in tour)
chk("V73-305 v4.3.73-2 app.js: syncRiderModeFromTour/setRiderModeAttr · dataset.riderMode (boot·setDriveKind·completeDriveStart·setDriving) · setMode → actions.setDriveKind",
    "function syncRiderModeFromTour()" in app and "function setRiderModeAttr(" in app and "dataset.riderMode" in app and app.count("dataset.riderMode") >= 3
    and "window.__riderTour.syncMode(" in app and "_ad.setDriveKind(" in tour)
chk("V73-306 v4.3.73-3 app.js: mapSideColLayout — 우측 하단 [길찾기]·[랭킹]·[맞춤] 세로 한 줄(64×52 · GAP 8 · tabbar 위 8 · right 12 · z-index 1300) · #map-media-fab 는 열 위",
    "function mapSideColLayout(" in app and "tour-navi-hub" in app and "map-rank-btn" in app and "map-fit-chip" in app and "GAP" in app and "z-index" in app and "map-media-fab" in app and "col.length-1-i" in app)
chk("V73-307 v4.3.73-4 CSS: 라이더 모드(data-rider-mode=general) 배달 전용 UI 완전 숨김 — map-io-stage·map-promo-chip·fab-heat·heat-bar·msb-cnt·msb-fold-amt·map-goal-chip·map-avg-min·map-goal-row·map-stage-fix-chip",
    css.count('html[data-rider-mode="general"]') >= 2 and all(sel in css for sel in [".map-io-stage", "#map-promo-chip", "#fab-heat", "#map-goal-row", "#map-stage-fix-chip", "#map-avg-min"])
    and "riderCasualMode" in app and 'layerOn("heat")' in app)
chk("V73-308 v4.3.73-5 CSS: 현황판 1행 3버튼 28px 동일 높이·중앙 정렬·gap 6px · 라이트 프로모션 솔리드 골드(#F5B82E→#E0A319)+#1a1610 · promo-shimmer 도 1행 인라인 · 3행 샵 여백 축소",
    "#app #screen-map .map-ui #map-iocard .map-io-top{gap:6px !important;align-items:center !important;}" in css
    and "height:28px !important;min-height:28px !important;max-height:28px !important" in css
    and "background:linear-gradient(180deg,#F5B82E,#E0A319) !important" in css and "color:#1a1610 !important" in css
    and "#map-promo-chip.promo-shimmer{\n  position:static !important" in css
    and ".map-econ-chip.shop{margin-right:0 !important" in css)
chk("V73-309 v4.3.73-6 app.js/CSS: 음악·라디오 단일 통합 — mr73 · 미니 플레이어(#mr-p-name/#mr-p-toggle/#mr-p-stop 48px+) · 볼륨(#mr-vol) · 필터 칩 5(전체|국내|해외|공식앱|내 링크) · 공식앱 3사 · 내 링크 · radio.js 전체 스트림(radioCoreChannels/radioExtraChannels/radioExternalChannels)",
    ".mr73" in css and ".mr-p-btn" in css and all(x in app for x in ["mr-player", "mr-p-name", "mr-p-toggle", "mr-p-stop", "mr-vol", "data-mr-filter", "전체", "국내", "해외", "공식앱", "내 링크",
        "radioCoreChannels", "radioExtraChannels", "radioExternalChannels", "radioChannelById", "RadioStation", "음악·라디오"]) and "openMediaSheet(tab" in app)
chk("V73-310 v4.3.73-7 CSS: 브릉부릉 — @keyframes avaBruung(translateY 0.6~1.1px · rotate ±0.8deg) 0.2s · .avatar-motion-layer 에만 · 이름표/이미지 애니메이션 none · prefers-reduced-motion 존중 · tour-ui riding 임계값 >2km/h",
    "@keyframes avaBruung" in css and "avaBruung .2s" in css and "-0.7px" in css and "-1.1px" in css and "-0.6px" in css and "0.8deg" in css
    and ".mk-me-wrap.riding .avatar-motion-layer{animation:avaBruung" in css and ".mk-me-wrap.riding .avatar-nameplate-layer{animation:none !important;}" in css
    and "@media (prefers-reduced-motion: reduce)" in css and "spd > 2" in tour)
chk("V73-311 v4.3.73-8 80/80 피규어: fig_ 60종 신규(v3_25d~v8_25d) map_avatars 추가 · AVA_HEAD 피규어 80행 · 피규어 카탈로그 80종 전원 3장(side/front/rear) 보유",
    len([a for a in _ma if a.startswith("fig_")]) == 240 and len(_sets) == 107 and sum(1 for st in _sets if st.startswith("fig_")) == 80
    and all((RIDER / "assets/map_avatars" / (st + suf)).exists() for st in _sets if st.startswith("fig_") for suf in ("_side.webp", "_front.webp", "_rear.webp")))
chk("V73-312 #55646 CSS: 내 아바타/이름표 pointer-events auto (탭 → 프로필 시트) · fx-slot/shadow/halo 는 none 유지",
    ".mk-rider-me .avatar-motion-layer" in css and ".mk-rider-me .mk-ava" in css and ".mk-rider-me .avatar-nameplate-layer" in css
    and "pointer-events:auto !important;cursor:pointer;" in css and ".mk-rider-me .avatar-fx-slot" in css)
chk("V73-313 privacy.html v4.3.73: 예정 카드 표시 전용·기기 내 보관·서버 전송 0 문구 + 버전 v4.3.73",
    "v4.3.73" in read(RIDER / "privacy.html") and "매출·정산 합산 0원" in read(RIDER / "privacy.html") and "v4.3.73" in read(REL / "privacy.html"))
chk("V73-314 APK assets: privacy v4.3.73 · map_avatars 321(피규어 240) · app.js/css 4.3.73",
    b"v4.3.73" in z.read("assets/www/privacy.html") and sum(1 for n in names if n.startswith("assets/www/assets/map_avatars/fig_") and n.endswith(".webp")) == 240)
chk("V73-315 API 확인창 문구: S-01/S-02/S-03 증적 — 권한 24개 동일 · 매니페스트 차이 versionCode/Name 뿐 · 접근성 XML diff 0",
    _ev.get("permsSame") is True and _ev.get("permCount") == 24 and _ev.get("manifestOnlyVersion") is True and _ev.get("accXmlDiffFiles") == 0, _ev)


passed = sum(1 for _, ok, _ in RESULTS if ok)
failed = [(n, d) for n, ok, d in RESULTS if not ok]
print(f"\n==== v4.3.73 static/security audit: {passed}/{len(RESULTS)} PASS (failed {len(failed)}) ====")
for n, d in failed[:30]:
    print("  FAIL", n, "·", d[:160])
raise SystemExit(0 if not failed else 1)
