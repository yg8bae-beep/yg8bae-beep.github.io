#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.74 정적·보안·법무·상표·무결성 감사 — 6대 과제 + 16:52/17:07/17:10/17:27 스티어링 반영 확인."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = ROOT / "scratch/v4374/maximum-rider-v4.3.74.apk"
AAB = ROOT / "scratch/v4374/maximum-rider-v4.3.74.aab"
OUT = ROOT / "scratch/v4374"
AAPT = "/workspace/scratch/android_build/sdk/build-tools/34.0.0/aapt2"
SRCJ = AND / "app/src/main/java/com/maximummobility/rider"

RESULTS = []
def chk(name, ok, detail=""):
    RESULTS.append((name, bool(ok), str(detail)[:240]))
    if not ok:
        print("FAIL  " + name + (" · " + str(detail)[:200] if detail != "" else ""))

def read(p): return Path(p).read_text(encoding="utf-8", errors="ignore")

app = read(RIDER / "js/app.js"); v3 = read(RIDER / "js/v3.js"); v43 = read(RIDER / "js/v43.js")
css = read(RIDER / "css/app.css"); sw = read(RIDER / "sw.js"); idx = read(RIDER / "index.html")
priv = read(RIDER / "privacy.html")
acc = read(SRCJ / "RiderAccessibilityService.java"); noti = read(SRCJ / "RiderNotificationListener.java")
hud = read(SRCJ / "HudOverlayLogic.java"); ovl = read(SRCJ / "OverlayFloatingService.java")
main = read(SRCJ / "MainActivity.java"); radio = read(SRCJ / "RadioForegroundService.java")
diag = read(SRCJ / "RiderDiagLogic.java")
mf = read(AND / "app/src/main/AndroidManifest.xml"); gr = read(AND / "app/build.gradle.kts")
ALLJS = "\n".join([app, v3, v43, read(RIDER / "js/util.js")])

# 1) 버전
chk("V74-01 APP_VERSION 4.3.74 · APP_BUILD 79 · (빌드 79)", 'const APP_VERSION="4.3.74";const APP_BUILD=79;' in app and "(빌드 79)" in app and "(빌드 78)" not in app)
chk("V74-02 sw.js maximum-rider-shell-v99", "maximum-rider-shell-v99" in sw and "maximum-rider-shell-v98" not in sw)
chk("V74-03 gradle versionCode 79 / versionName 4.3.74 · MainActivity 4.3.74-native", "versionCode = 79" in gr and 'versionName = "4.3.74"' in gr and '"4.3.74-native"' in main)
chk("V74-04 privacy.html v4.3.74 · Open-Meteo 미세먼지(PM10·PM2.5) 고지", priv.count("v4.3.74") >= 4 and "PM10" in priv and "PM2.5" in priv)
chk("V74-05 release_web · android assets sw v99", "maximum-rider-shell-v99" in read(REL / "sw.js") and "maximum-rider-shell-v99" in read(AND / "app/src/main/assets/www/sw.js"))

# 2) 차계부 P0
chk("V74-10 차계부: card 'carex' 클래스(.exp 충돌 제거) · flex-direction:column CSS · 7열 달력 그리드",
    'lg-month-sum carex' in app and 'lg-cal-card carex' in app and '#care-panel{display:flex!important;flex-direction:column!important' in css
    and 'grid-template-columns:repeat(7,minmax(0,1fr))!important' in css)
chk("V74-11 차계부: 534,310원 등 금액 nowrap·tabular-nums · 넘침 hidden", '#care-panel .lgms-stat b{display:block;white-space:nowrap!important;font-variant-numeric:tabular-nums;' in css)

# 3) 맥시멈장터
_used_seg = idx[idx.find('id="hl-panel-used"'):][:8000]
chk("V74-20 장터: 3겹 경고 박스 제거(#hl-panel-used 안 hl-hero·hl-used-info·hl-safe-banner 없음) · 새 헤더/알림/안전안내 버튼",
    'hl-mkt-head' in idx and 'hl-mkt-alert-btn' in idx and 'hl-mkt-safety-btn' in idx and 'hl-hero' not in _used_seg and 'hl-used-info' not in idx and 'hl-safe-banner' not in idx)
chk("V74-21 장터: 칩 필터 가로 스크롤 · 정렬 select · 보기 [전체|내 거래|찜] · 고지 1줄 · 글쓰기 FAB",
    '.hl-mkt-cats{display:flex!important;flex-wrap:nowrap!important' in css and 'HL_GOODS_SORTS' in v43 and 'label:"\\ucc1c"' in v43
    and '직거래는 당사자 간 거래입니다' in v43 and '.hl-mkt-fab{position:sticky' in css)
chk("V74-22 장터 ⓘ 안전안내 시트 (수칙 5줄 · 수수료 0원 · 선입금·계좌이체 경고)", 'function openSafetySheet' in v43 and 'hl-safety-list' in v43 and '선입금' in v43)

# 4) 날씨 + 미세먼지
chk("V74-30 날씨: 미세먼지 5단계 컬러(매우좋음 #16a34a · 좋음 #84cc16 · 보통 #eab308 · 나쁨 #f97316 · 매우나쁨 #ef4444) · PM10/PM2.5 중 나쁜 기준",
    all(c in v3 for c in ["#16a34a", "#84cc16", "#eab308", "#f97316", "#ef4444"]) and "function dustLevelOf" in v3 and "매우좋음" in v3 and "매우나쁨" in v3)
chk("V74-31 날씨: Open-Meteo air-quality(pm10,pm2_5) · 컴팩트 팝오버(padding 8px·mw-hour 48px·24칸) · z-index 1300/1310 · 다크 불투명 배경",
    "air-quality-api.open-meteo.com" in v3 and "pm10,pm2_5" in v3 and "#app #screen-map .map-wrap .map-ui{z-index:1300 !important;}" in css
    and ".mw-pop{top:auto;z-index:1310!important" in css and "background:#0B0D12!important" in css and ".mw-pop .mw-hour{flex:0 0 48px!important" in css)

# 5) 플로팅 캡슐
chk("V74-40 HudOverlayLogic: V74_GAP_DP=6 · overlayRowOrder(좌 flash,capsule,apps / 우 apps,capsule,flash) · mirrorWindowX · normalizeHandSide",
    "V74_GAP_DP = 6" in hud and "overlayRowOrder" in hud and "mirrorWindowX" in hud and "normalizeHandSide" in hud and "flashSizeDp" in hud)
chk("V74-41 OverlayFloatingService: FLASH_GAP_DP=HudOverlayLogic.V74_GAP_DP · 1px 골드 헤어라인 · 대칭 배치 · 금액 tnum + 최소폭 단조 고정(amountMinWLocked)",
    "FLASH_GAP_DP = HudOverlayLogic.V74_GAP_DP" in ovl and "V70_GOLD_HAIRLINE" in ovl and "amountMinWLocked" in ovl
    and 'setFontFeatureSettings("tnum")' in ovl and "mirrorWindowX" in ovl and "FLASH_GAP_DP" in ovl)
chk("V74-42 MainActivity: overlaySide → HudOverlayLogic.normalizeHandSide (좌손 모드 좌우 대칭 반전)", "HudOverlayLogic.normalizeHandSide" in main)

# 6) 뉴스 티커
chk("V74-50 뉴스 티커: 좌우 14px 여백 · .cnt-move 래퍼 · 긴 제목만 cnt-slide · hidden/reduced-motion 정지",
    ".chat-news-wrap{padding-left:14px!important;padding-right:14px!important;}" in css and 'class="cnt-move"' in app
    and "cnt-slide" in css and "cnt-paused" in css and "prefers-reduced-motion" in css and "@keyframes cntSlide" in css)

# 7) 신규배달 → accept 오인 차단
chk("V74-60 알림: STAGE_OFFER_RE · offer→ignored_offer/offers++ · parseDeliveryNotification offer 조기 반환",
    "STAGE_OFFER_RE" in v3 and "STAGE_ACCEPT_RE" in v3 and 'type:"offer"' in v3 and "ignored_offer" in app and "offers+=1" in app)
chk("V74-61 네이티브: P_OFFER · ignored_offer · A11Y P_ACC_OFFER/P_OFFER_POPUP 확장(신규배차_모두수락버튼·모두 거절) · offerPreviewContext 2초",
    "P_OFFER" in noti and "ignored_offer" in noti and "P_ACC_OFFER" in acc and "(?:모두" in acc and "P_OFFER_POPUP" in acc and "거절" in acc
    and "OFFER_PREVIEW_HOLD_MS = 2000L" in acc and "offerPreviewContext" in acc and "itemizedForScan" in acc)

# 8) P00 네이티브 카운터 오염 + mypage 탭 오판 + 플로팅 금액 떨림
chk("V74-70 LIVE_SCHEMA_V=4374 · resetDailyCounters/applyLiveMigration/applyStageEvent · clearTodaySnapshot 단계 카운터 0 · ensureDayAndSave pushOverlay",
    "LIVE_SCHEMA_V = 4374" in acc and "resetDailyCounters" in acc and "applyLiveMigration" in acc and "applyStageEvent" in acc
    and "resetDailyCounters(live);" in acc and "pushOverlay(ctx, live, false)" in acc)
chk("V74-71 mypage 탭 오판: isNegatedSelection(선택되지 않음/Not selected) · isBaeminHistoryLikeScreen → 오늘 기본 · 두 탭 선택 오염 시 배달내역 today",
    "isNegatedSelection" in acc and "isBaeminHistoryLikeScreen" in acc and "historyLike ? \"today\" : \"yesterday\"" in acc and "if (historyLike) return \"today\";" in acc)
chk("V74-72 플로팅 금액 핑퐁: pushOverlay 같은 날 금액 단조 증가(Math.max) · JS overlayState unifiedTodayTotals 단일 출처",
    "_candAmount = Math.max(_candAmount, _prevOvAmount)" in acc and "amount:u.total||0" in app and "function unifiedTodayTotals" in app)

# 9) 16:52 스티어링 — odo-end-save · 라디오 · 모드바
chk("V74-80 #odo-end-save: 빈 값/검증 실패 fail() → 오류 박스 + 토스트 · 저장 검증(verify_failed) · .odo-err CSS",
    'id="odo-end-save"' in app and "const fail=(m)=>{showErr(m)" in app and "verify_failed" in app and ".odo-err{display:block" in css and 'toast(m,"err")' in app)
chk("V74-81 라디오 찌꺼기: MainActivity radioPause/Resume/Stop isRunning 가드 · RadioForegroundService focusHeld · JS radioIsRunning 가드",
    main.count("if (!RadioForegroundService.isRunning()) return;") >= 3 and "focusHeld" in radio and "if (!focusHeld) return;" in radio and "radioIsRunning" in app)
chk("V74-82 모드바 즉시 숨김: setDriving·switchScreen → __riderTour._refreshGarage 호출", app.count("__riderTour._refreshGarage") >= 2)

# 10) 17:07/17:27 스티어링 — 미션 요약 절전 · 복귀 GPS
chk("V74-90 mission probe_summary 60초 쿨다운", '"mission".equals(v) && "probe_summary".equals(r)) return 60000L' in diag)
chk("V74-91 포그라운드 복귀 stale watch 재시작 + 즉시 1회 fix(resume_oneshot) + 마지막 좌표 즉시 표시", "resume_oneshot" in app and "stopGeoWatch();}catch(e){}ensureGeoWatch(true)" in app)

# 11) 보안·법무·상표
chk("V74-95 보안: eval( · new Function · document.write( 0 (신규 모듈 포함)", all(x not in ALLJS for x in ["eval(", "new Function", "document.write("]))
chk("V74-96 Manifest: ACTIVITY_RECOGNITION tools:node=remove 유지 · 접근성 읽기 전용(performGlobalAction 0)", 'android:name="android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf and "performGlobalAction(" not in acc)
third = [str(f) for f in (RIDER / "assets").rglob("*") if f.is_file() and any(k in f.name.lower() for k in ["baemin", "baedal", "coupang", "yogiyo", "kakaonavi", "tmap_logo", "naver_logo", "kbs_logo", "mbc_logo", "sbs_logo"])]
chk("V74-97 타사 로고/아이콘 복제 0", len(third) == 0, third[:3])

# 12) APK/AAB 증적
aapt_out = subprocess.run([AAPT, "dump", "badging", str(APK)], capture_output=True, text=True).stdout if APK.exists() else ""
chk("V74-98 APK badging versionCode='79' versionName='4.3.74' · ACTIVITY_RECOGNITION 권한 0", "versionCode='79' versionName='4.3.74'" in aapt_out and "ACTIVITY_RECOGNITION" not in aapt_out)
sha = read(OUT / "sha256.txt")
apk_sha = hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else ""
aab_sha = hashlib.sha256(AAB.read_bytes()).hexdigest() if AAB.exists() else ""
chk("V74-99 APK/AAB SHA-256 기록 일치 · AAB 는 scratch/v4374 보관(커밋 안 함)", apk_sha in sha and aab_sha in sha and APK.exists() and AAB.exists(), apk_sha[:16] + "/" + aab_sha[:16])
if AAB.exists():
    z = zipfile.ZipFile(AAB)
    a_sw = z.read("base/assets/www/sw.js").decode("utf-8", "ignore")
    a_pv = z.read("base/assets/www/privacy.html").decode("utf-8", "ignore")
    chk("V74-100 AAB 내장 assets: sw v99 · privacy v4.3.74 · js 4.3.74", "maximum-rider-shell-v99" in a_sw and "v4.3.74" in a_pv)

# 13) 검수 로그·스크린샷
jlog = read(OUT / "jvm_v4374.log"); es = read(OUT / "e2e_source.log"); er = read(OUT / "e2e_release.log")
chk("V74-110 JVM 단위 292/292 PASS (failed 0)", "v4.3.74 JVM: 292/292 PASS (failed 0)" in jlog)
chk("V74-111 E2E 원본 110/110 PASS · release 110/110 PASS", "v4.3.74 E2E [source]: 110/110 PASS (failed 0)" in es and "v4.3.74 E2E [release]: 110/110 PASS (failed 0)" in er and "^FAIL" not in es and "^FAIL" not in er)
need_shots = [f"{t}_{w}x{h}_{k}.png" for t in ("light", "dark") for w, h in ((360, 640), (360, 780)) for k in ("home", "community", "ledger_income", "ledger_carbook", "neighborhood_food", "neighborhood_center", "market", "settings", "weather_popover", "news_ticker")]
missing = [n for n in need_shots if not (OUT / n).exists() or (OUT / n).stat().st_size < 20000]
chk("V74-112 전 탭 4조합(360×640·360×780 × light·dark) 캡처 40장 + floating_overlay_spec.png", not missing and (OUT / "floating_overlay_spec.png").exists(), missing[:4])

print(f"\n==== v4.3.74 정적 감사: {sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} PASS ====")
fails = [n for n, ok, _ in RESULTS if not ok]
if fails:
    print("FAILED:", fails)
    raise SystemExit(1)
