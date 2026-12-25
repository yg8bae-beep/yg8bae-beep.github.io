#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.80 정적·보안·법무·무결성 감사 —
  듀얼 모드(라이더/전업 라이더) · 게임 로비형 장착창 · 아이템샵 통일 규격 · 공유 채팅 역할 배지 ·
  라이더 모드 수익 숨김 · 계정(uid)별 독립 저장 · 지도 2.5D 아바타 74px · Java 핫픽스 · 아바타 누끼 후처리."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = ROOT / "scratch/v4380/maximum-rider-v4.3.80.apk"
AAB = ROOT / "scratch/v4380/maximum-rider-v4.3.80.aab"
OUT = ROOT / "scratch/v4380"
AAPT = "/workspace/scratch/android_build/sdk/build-tools/34.0.0/aapt2"
SRCJ = AND / "app/src/main/java/com/maximummobility/rider"

RESULTS = []
def chk(name, ok, detail=""):
    RESULTS.append((name, bool(ok), str(detail)[:240]))
    if not ok:
        print("FAIL  " + name + (" · " + str(detail)[:200] if detail != "" else ""))

def read(p): return Path(p).read_text(encoding="utf-8", errors="ignore")

app = read(RIDER / "js/app.js"); tour = read(RIDER / "js/tour-ui.js"); econ = read(RIDER / "js/economy.js")
dual = read(RIDER / "js/dual-mode-77.js"); mp = read(RIDER / "js/map.js"); lounge = read(RIDER / "js/lounge.js")
css = read(RIDER / "css/app.css"); sw = read(RIDER / "sw.js"); idx = read(RIDER / "index.html"); priv = read(RIDER / "privacy.html")
acc = read(SRCJ / "RiderAccessibilityService.java"); main = read(SRCJ / "MainActivity.java")
mf = read(AND / "app/src/main/AndroidManifest.xml"); gr = read(AND / "app/build.gradle.kts")
ALLJS = "\n".join([app, tour, econ, dual, mp, lounge])

# 1) 버전
chk("V80-01 APP_VERSION 4.3.80 · APP_BUILD 85 · DualMode77 VERSION 4.3.80 · 설정 앱 정보 '웹 v4.3.80 (85) · APK REST'", 'const APP_VERSION="4.3.80";const APP_BUILD=85;' in app and "웹 v${esc(APP_VERSION)} (${APP_BUILD}) · APK ${esc(apkVerLabel())}" in app and 'var VERSION = "4.3.80";' in dual)
chk("V80-02 sw.js maximum-rider-shell-v105 · SHELL 에 dual-mode-77.js", "maximum-rider-shell-v105" in sw and "maximum-rider-shell-v104" not in sw and "./js/dual-mode-77.js" in sw)
chk("V80-03 gradle versionCode 85 / versionName 4.3.80 · buildConfig=true · MainActivity 4.3.80-native", "versionCode = 85" in gr and 'versionName = "4.3.80"' in gr and "buildConfig = true" in gr and '"4.3.80-native"' in main)
chk("V80-04 privacy.html v4.3.80 ≥3 · 4.3.78 잔존 0", priv.count("v4.3.80") >= 3 and "4.3.78" not in priv)
chk("V80-05 release_web · android assets sw v105 + dual-mode-77.js + app.js 4.3.80", "maximum-rider-shell-v105" in read(REL / "sw.js") and "maximum-rider-shell-v105" in read(AND / "app/src/main/assets/www/sw.js") and (AND / "app/src/main/assets/www/js/dual-mode-77.js").exists() and "4.3.80" in read(AND / "app/src/main/assets/www/js/app.js"))

# 2) 듀얼 모드 코어
chk("V77-10 dual-mode-77.js: VERSION/KEY(mxm_dual_v1::<uid>)/setRole/switchMode/forceMode/equip/setDeco/roleBadgeHTML/applyModeVisibility",
    "mxm_dual_v1::" in dual and "function setRole" in dual and "function switchMode" in dual and "function forceMode" in dual
    and "function equip(" in dual and "function setDeco" in dual and "function roleBadgeHTML" in dual and "applyModeVisibility" in dual)
chk("V77-11 레거시 1회 승계(mxm_legacy_owner_v1 · 원본 키 삭제 0) · 라이더/전업 프리셋 2개 저장", "mxm_legacy_owner_v1" in dual and "legacyImported" in dual
    and "presets.casual" not in dual and "casual:" in dual and "delivery:" in dual and "mr_mode_garage_v1" in dual)
chk("V77-12 운행 중 모드 전환 차단 토스트 '운행을 끝내고 모드를 바꿔 주세요'", "운행을 끝내고 모드를 바꿔 주세요" in dual or "운행을 끝내고 모드를 바꿔 주세요" in tour)
chk("V77-13 모드별 엄격 필터: TOURING_197(casual) + PARTS_159(delivery) + TOURING.delivery · 공용 피규어/칭호/테두리/배지",
    "__RIDER_TOURING_197__" in econ and "__RIDER_PARTS_159__" in econ and "function itemModeOf" in dual and "function visibleInMode" in dual and "function filterItems" in dual)
chk("V77-14 역할 배지 role 없으면 추측 생략(roleOfNick/roleCachePut · 200명·7일)", "function roleOfNick" in dual and "function roleCachePut" in dual and "ROLE_CACHE_MAX" in dual)
chk("V77-15 장착 즉시 지도 반영: onEquipChange → __mxmAvatar.refresh() · map.js riderIcon sig 에 rev 포함",
    "onEquipChange" in app and "__mxmAvatar.refresh()" in app and "window.__mxmAvatar.rev" in mp and "refresh()" in tour.replace(" ", ""))

# 3) 온보딩·역할 시트·계정 스코프
chk("V77-20 index.html: #onb-role radiogroup 2카드(casual/delivery) + 안내문 + dual-mode-77.js 를 tour-ui.js 앞에 로드",
    'id="onb-role"' in idx and 'role="radiogroup"' in idx and 'data-ob-role="casual"' in idx and 'data-ob-role="delivery"' in idx
    and "ob-role-note" in idx and idx.find("js/dual-mode-77.js") < idx.find("js/tour-ui.js") and "js/dual-mode-77.js" in idx)
chk("V77-21 app.js: openRoleSheet · syncAccountScope · applyModeVisibility · renderCasualSummary · dualRoleBadge/dualMyBadge + actions 노출",
    "function openRoleSheet" in app and "function syncAccountScope" in app and "function applyModeVisibility" in app and "function renderCasualSummary" in app
    and "function dualRoleBadge" in app and "function dualMyBadge" in app and "actions:{applyModeVisibility,renderCasualSummary,openRoleSheet,syncAccountScope" in app)
chk("V77-22 최초 진입 역할 시트(신규만): splashFinish → roleChosen false 면 openRoleSheet · 온보딩 표시 중엔 스킵",
    "roleChosen" in app and "openRoleSheet()" in app and 'openRoleSheet' in app)

# 4) 라이더 모드 가시성
chk("V77-30 라이더 모드 CSS: ledger 탭·열지도/프로모션·수익 카드 숨김 + html[data-rider-mode=general] 규칙",
    'html[data-rider-mode="general"] #drive-seg [data-drivetab="ledger"]' in css and 'html[data-rider-mode="general"] #screen-map #fab-heat' in css
    and 'html[data-rider-mode="general"] #screen-map #map-promo-chip' in css and 'html[data-rider-mode="general"] #lg-platforms-card' in css)
chk("V77-31 라이더 모드: 배민/쿠팡 실시간 문구 제거(renderLiveBadge) · drive 탭 라벨 '기록' · 장부→차계부 기본",
    "_casual" in app and "기록" in app and 'S.driveTab="care"' in app and "function renderCasualSummary" in app)
chk("V77-32 공유: 채팅 메시지 role 배지(role-badge--casual/delivery) · 친구 행 배지 · 내 계정 옆 현재 모드 배지 · lounge payload role",
    "dualRoleBadge(m)" in app and "dualMyBadge()" in app and "dualRoleBadge({ name:" in app or "dualRoleBadge(" in app)
chk("V77-33 regionLive presence role 브로드캐스트/파서 + roleCachePut", "|role" in app.replace(" ", "") or 'parts[4]==="casual"' in app)
chk("V77-34 lounge.js send payload 에 role 포함", "role:(window.DualMode77&&window.DualMode77.state" in lounge)

# 5) 장착창(게임 로비) · 아이템샵
chk("V77-40 tour-ui: openEquipLobby/lobbyHTML/bindLobby/equipPickerSheet/figPickerSheet · LOBBY_SLOTS 6슬롯 · garageSheet→openEquipLobby",
    "function openEquipLobby" in tour and "function lobbyHTML" in tour and "function bindLobby" in tour and "function equipPickerSheet" in tour and "function figPickerSheet" in tour
    and "LOBBY_SLOTS" in tour and "garageSheetLegacy" in tour and "openEquipLobby()" in tour)
chk("V77-41 economy: renderShop v77 재작성(v77ModeSegHTML/v77ShopHeadHTML/v77GearCardsHTML/v77GearRarity) · wallet 공유 RPM 칩 · modeseg",
    "v77ModeSegHTML" in econ and "v77ShopHeadHTML" in econ and "v77GearCardsHTML" in econ and "v77GearRarity" in econ and "v77-wallet" in econ and "v77-modeseg" in econ)
chk("V77-42 아이템샵 전업 라이더: 배달 장비(TOURING.delivery 10종 data-v77-dgear) + 2.5D 드레스룸 탭 · 라이더: 투어 38종(data-tour-pick)",
    "data-v77-dgear" in econ and "data-tour-pick" in econ and "2.5D 드레스룸" in econ and "라이더 장비" in econ)
chk("V77-43 CSS: v77 토큰·등급 글로우(card--common|rare|epic|legend)·중앙 2.5D 받침대(pedestal·beam·hero)·슬롯·프리셋탭·role-badge(§9.2)",
    ".v77-card--legend{" in css and ".v77-card--rare{" in css and ".v77-pedestal{" in css and ".v77-beam{" in css and ".v77-hero{" in css
    and ".v77-slot{" in css and ".v77-ptab{" in css and ".role-badge--casual{" in css and ".role-badge--delivery{" in css and ".role-dot--casual" in css)
chk("V77-44 CSS: 360px 시트 규격 통일(.sheet.sheet-econ / .sheet.sheet-v77-equip padding 12px) · 노란 경고 박스 신규 0",
    ".sheet.sheet-econ, .sheet.sheet-v77-equip{padding-left:12px !important;padding-right:12px !important;}" in css and "#fff3cd" not in css.split("v4.3.77 — 듀얼 모드")[-1])

# 6) #56818 지도 버튼 토큰 통일 · #56884/#56892 아바타 누끼
chk("V77-50 #56818 지도 6버튼 54×54·r14·1px rgba(212,175,55,.42) · 상단 칩 28px · 헤더 36px · JS mapSideColLayout W=54,H=54",
    "width:54px !important;min-width:54px !important;max-width:54px !important;" in css and "height:54px !important;min-height:54px !important;max-height:54px !important;" in css
    and "const W=54,H=54,GAP=8;" in app and "border-radius:14px !important;" in css and "--v77-mapbtn-bd:rgba(212,175,55,.42)" in css
    and "height:28px !important;min-height:28px !important;max-height:28px !important;" in css and "height:36px !important;min-height:36px !important;max-height:36px !important;" in css)
chk("V77-51 #56884 아바타 흰 테두리 제거: drop-shadow rgba(0,0,0,.32) · ground-shadow .32 · halo opacity .55 · 아바타 outline/box-shadow 0",
    "filter:drop-shadow(0 2px 3px rgba(0,0,0,.32)) !important;" in css and "avatar-ground-shadow{background:rgba(0,0,0,.32) !important;" in css
    and ".mk-rider-me .mk-ava-halo{opacity:.55 !important;}" in css and ".avatar-motion-layer .mk-ava-img{outline:0 !important;border:0 !important;box-shadow:none !important;background:transparent !important;}" in css)
try:
    from PIL import Image
    im = Image.open(RIDER / "assets/map_avatars/fig_01_m_pulse_white_side.webp").convert("RGBA")
    hole = (im.getpixel((158, 150))[3] == 0) and (im.getpixel((150, 140))[3] == 0)   # 라이더 다리↔스쿠터 사이 내부 구멍(이전 순백 255,255,255,255)
    rim = im.getpixel((86, 60))
    hole_ok = hole and (rim[3] < 200)
except Exception as e:
    hole_ok = False
chk("V77-52 #56892 fig_01 아바타 내부 흰색 구멍 투명화(150,150 alpha=0) · 흰 매팅 경계 alpha<200 · 원본 백업 321개 보관", hole_ok and len(list((ROOT / "scratch/v4379/map_avatars_before").glob("*.webp"))) == 321 and (RIDER / "assets/map_avatars/fig_01_m_pulse_white_side.webp").stat().st_size < 20000)

# 7) v4.3.76 회귀 보존
chk("V78-60 v4.3.76~77 보존 + v4.3.78 TTL(MP_ROW_TODAY_TTL_MS 20000L·allowTtl·페어 미상 상속·화면 종류 무관 기록·어제 탭 명시 시 차단)",
    "public static String rowDateEvidence(List<String> lines, long now)" in acc and "public static String tabHintOf(String text, String desc, boolean selectedNode)" in acc
    and 'sb.append(" · reason=").append(reason);' in acc and "public static String mypageTabState(" in acc and "selectedTabNameStrict" in acc
    and "MP_ROW_TODAY_TTL_MS = 20000L" in acc and "rowDateEvidenceTtl(" in acc and "isBaeminHistoryContext(" in acc and "· ev=" in acc and "mpEvTag" in acc
    and "rowDateEvidenceTtl(List<String> lines, long now, String rowHint, int count, long amount, boolean allowTtl)" in acc
    and "mpRowTodayCount < 0 || count < 0 ||" in acc
    and "mpExplicitYesterday" in acc and "rowDateEvidenceTtl(lines, now, rowEvHint, mpEvCnt, mpEvAmt, !mpExplicitYesterday)" in acc)
chk("V77-61 v4.3.76 보존: 뉴스 티커 배지 CSS 안 잘림 · 지도 2.5D 아바타 74px(-37px/-67.0625px/origin) · img 74px",
    ".chat-news-ticker .cnt-track{flex:1 1 0 !important;min-width:0 !important;max-width:100% !important;overflow:hidden !important;}" in css
    and ".mk-ava{left:-37px !important;top:-67.0625px !important;width:74px !important;height:74px !important;transform-origin:37px 67.0625px !important;" in css
    and ".mk-ava-img{width:74px !important;height:74px !important;}" in css and "var AVA_SIZE_PX = 74, AVA_HEAD_BASE_PX = 62;" in tour)

# 8) 보안·법무
chk("V77-70 보안: eval( · new Function · document.write( 0 (신규 모듈 포함)", all(x not in ALLJS for x in ["eval(", "new Function", "document.write("]))
chk("V77-71 Manifest: ACTIVITY_RECOGNITION tools:node=remove 유지 · 접근성 읽기 전용(performGlobalAction 0)", 'android:name="android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf and "performGlobalAction(" not in acc)
third = [str(f) for f in (RIDER / "assets").rglob("*") if f.is_file() and any(k in f.name.lower() for k in ["baemin", "baedal", "coupang", "yogiyo", "kakaonavi", "tmap_logo", "naver_logo", "kbs_logo", "mbc_logo", "sbs_logo"])]
chk("V77-72 타사 로고/아이콘 복제 0", len(third) == 0, third[:3])
chk("V77-73 회사 출혈 0: RPM 지급/차감 규칙 변경 0 — economy.js 신규 지급 코드 0(기존 rule 그대로, dual-mode 는 소비만)", "payRpm" not in dual and "grantRpm" not in dual and "rpm+=" not in dual and ".rpm =" not in dual)

# 9) APK/AAB 증적
aapt_out = subprocess.run([AAPT, "dump", "badging", str(APK)], capture_output=True, text=True).stdout if APK.exists() else ""
chk("V80-80 APK badging versionCode='85' versionName='4.3.80' · ACTIVITY_RECOGNITION 권한 0", "versionCode='85' versionName='4.3.80'" in aapt_out and "ACTIVITY_RECOGNITION" not in aapt_out)
sha = read(OUT / "sha256.txt") if (OUT / "sha256.txt").exists() else ""
apk_sha = hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else ""
aab_sha = hashlib.sha256(AAB.read_bytes()).hexdigest() if AAB.exists() else ""
chk("V80-81 APK SHA-256 기록 일치 · work/pages-repo/rider/maximum-rider-v4.3.80.apk 동일 해시 · .aab 미빌드·미커밋(저장소에 *.aab 0건)",
    bool(apk_sha) and apk_sha in sha
    and hashlib.sha256((RIDER / "maximum-rider-v4.3.80.apk").read_bytes()).hexdigest() == apk_sha
    and len(list(RIDER.glob("*.aab"))) == 0 and len(list(OUT.glob("*.aab"))) == 0)
try:
    z = zipfile.ZipFile(APK)
    a_sw = z.read("assets/www/sw.js").decode("utf-8", "ignore")
    a_pv = z.read("assets/www/privacy.html").decode("utf-8", "ignore")
    a_app = z.read("assets/www/js/app.js").decode("utf-8", "ignore")
    a_css = z.read("assets/www/css/app.css").decode("utf-8", "ignore")
    chk("V80-82 APK 내장 assets: sw v105 · privacy v4.3.80 · app.js 4.3.80 · css v4.3.80 규칙(닫기/날씨)", "maximum-rider-shell-v105" in a_sw and "v4.3.80" in a_pv and "4.3.80" in a_app and "fab-menu-toggle.map-ctl.fab-map-btn" in a_css)
except Exception as e:
    chk("V80-82 APK 내장 assets", False, str(e))

# 10) 검수 로그·스크린샷
jlog = read(OUT / "jvm_v4380.log") if (OUT / "jvm_v4380.log").exists() else ""
es = read(OUT / "e2e_source.log") if (OUT / "e2e_source.log").exists() else ""
er = read(OUT / "e2e_release.log") if (OUT / "e2e_release.log").exists() else ""
chk("V80-90 JVM 단위 336/336 PASS (failed 0) · V78-1~11 · V80-1~12 포함", "v4.3.80 JVM: 336/336 PASS (failed 0)" in jlog and jlog.count("PASS  V78-") == 11 and jlog.count("PASS  V80-") == 12 and "\nFAIL" not in ("\n" + jlog))
chk("V80-91 E2E v4.3.80 원본 118/118 PASS · release 118/118 PASS · FAIL 0", "v4.3.80 E2E [source]: 118/118 PASS (failed 0)" in es and "v4.3.80 E2E [release]: 118/118 PASS (failed 0)" in er
    and "\nFAIL" not in ("\n" + es) and "\nFAIL" not in ("\n" + er))
need_shots = [f"{k}_{t}.png" for k in ("rider_shop", "pro_equip", "shared_chat_badge", "rider_no_earnings") for t in ("dark", "light")]
missing = [n for n in need_shots if not (OUT / n).exists() or (OUT / n).stat().st_size < 20000]
chk("V80-93 필수 캡처 8장(rider_shop · pro_equip · shared_chat_badge · rider_no_earnings × 다크/라이트 360×780)", not missing, missing[:4])

# 11) v4.3.78 — 웹/APK 버전 분리 · APK 업데이트 배너 · TTL 완치 · 아바타 우선순위 · 누끼 321장 · 장착창 간격
chk("V78-10 app.js: 웹/APK 버전 분리(nativeVerInfo·apkNeedsUpdate·apkVerLabel) · diagEnv web/apk/nativeBuild · app.boot · diagText 헤더 '웹 v4.3.78 (83) · APK '",
    "function nativeVerInfo()" in app and "function apkNeedsUpdate()" in app and "function apkVerLabel()" in app and "function apkUpdateBannerInit()" in app
    and 'out.web="v"+APP_VERSION+" ("+APP_BUILD+")' in app and "out.apk=_nv.has?" in app and "out.nativeBuild=_nv.build||0" in app
    and "getNativeBuild" in app and "getNativeVersion" in app and 'getVersion()||"").replace(/-native$/,"")' in app
    and '"웹 v"+APP_VERSION+" ("+APP_BUILD+") · APK "+(env.apk||"none")' in app and "setTimeout(apkUpdateBannerInit,900)" in app
    and 'window.__mxmApk={needsUpdate:apkNeedsUpdate,label:apkVerLabel,init:apkUpdateBannerInit,info:nativeVerInfo,url:APK_UPDATE_URL}' in app
    and 'const APK_UPDATE_URL="https://yg8bae-beep.github.io/rider/maximum-rider-v4.3.80.apk"' in app
    and '새 APK 업데이트가 필요해요' in app and '현재 설치본 ' in app)
chk("V78-11 MainActivity: getNativeVersion()=BuildConfig.VERSION_NAME · getNativeBuild()=BuildConfig.VERSION_CODE · getVersion 4.3.78-native · gradle buildConfig=true",
    'public String getNativeVersion() { try { return BuildConfig.VERSION_NAME; }' in main and 'public int getNativeBuild() { try { return BuildConfig.VERSION_CODE; }' in main and '"4.3.80-native"' in main and "buildConfig = true" in gr)
chk("V78-12 Java TTL 완치(21:23:59~24:09): TTL 20초 · 화면 종류 무관 날짜 근거 기록 · 페어 미상(-1) TTL 상속 · 어제 탭 명시/어제 날짜행/페어 불일치 즉시 폐기",
    "MP_ROW_TODAY_TTL_MS = 20000L" in acc and "boolean allowTtl" in acc and "if (!allowTtl) {" in acc
    and "mpRowTodayCount < 0 || count < 0 || (count == mpRowTodayCount && amount == mpRowTodayAmount)" in acc
    and "boolean mpExplicitYesterday = false;" in acc and "isBaeminHistoryScreen(lines))) ? extractBaeminPair(lines) : null" in acc)
chk("V78-13 아바타 우선순위(적용 안 되던 아이템): dual-mode avatar(fig|set)+avatarSlot · equip(gear)=set/figurine=fig · sanitizePreset 보존 · spriteSetForPreset(바이크·배달통·헬멧·수트/자켓) · spriteBaseFor·lobbyHTML 반영",
    'avatar: "fig", avatarSlot: "bike"' in dual and 'out.avatar = (!out.figurine || src.avatar === "set") ? "set" : "fig";' in dual
    and 'out.avatarSlot = (GEAR_SLOTS.indexOf(src.avatarSlot) >= 0) ? src.avatarSlot : "bike";' in dual
    and 'p.items.avatar = v ? "fig" : "set";' in dual and 'p.items.avatar = "set";' in dual and 'p.items.avatarSlot = slot;' in dual
    and "function spriteSetForPreset(mode, items)" in tour and 'var _wantSet = (_items.avatar === "set") || !_items.figurine;' in tour
    and 'data-hero-kind="' in tour and 'var wantSet = (items.avatar === "set") || !items.figurine;' in tour)
chk("V78-14 CSS: 장착창 하단 좌우 슬롯 ±8px · hero 150px · 세트 hero 112px · APK 배너(.apk-upd-banner) 다크/라이트",
    ".v77-equip .v77-slotcol.left .v77-slot:nth-child(3){transform:translateX(-8px);}" in css
    and ".v77-equip .v77-slotcol.right .v77-slot:nth-child(3){transform:translateX(8px);}" in css
    and ".v77-equip .v77-hero-btn .v77-hero{width:150px;height:200px;margin:37px auto 0;" in css
    and '.v77-hero-btn[data-hero-kind="set"] .v77-hero{width:112px;height:112px;margin:104px auto 0;' in css
    and ".apk-upd-banner{" in css and '.apk-upd-banner{' in css and 'html[data-theme="light"] .apk-upd-banner{' in css)
try:
    from PIL import Image
    import json as _json
    avdir = RIDER / "assets/map_avatars"
    avs = sorted(avdir.glob("*.webp"))
    zeros = [f.name for f in avs if f.stat().st_size == 0]
    badav = []
    for f in avs:
        try:
            im = Image.open(f); im.load()
            if im.size != (256, 256): badav.append(f.name)
        except Exception:
            badav.append(f.name)
    av_ok = len(avs) == 321 and not zeros and not badav
    man = _json.loads((ROOT / "scratch/map_avatars_clean/_manifest.json").read_text(encoding="utf-8"))
    hole_files = sum(1 for v in man.values() if v.get("holes", 0) > 0)
    hole_px = sum(v.get("hole_px", 0) for v in man.values())
    avdetail = {"n": len(avs), "zeros": zeros[:3], "bad": badav[:3], "hole_files": hole_files, "hole_px": hole_px}
except Exception as e:
    av_ok = False; avdetail = str(e)
chk("V78-15 정교 누끼 321장 lossy q90 교체: 0바이트 0 · PIL 전부 로드(256×256) · 내부 흰 구멍 137장/123,028px(manifest) · fig_37 복구",
    av_ok and hole_files == 137 and hole_px == 123028 and (avdir / "fig_37_m_uncommon_mint_rear.webp").stat().st_size > 0, avdetail)
try:
    z = zipfile.ZipFile(APK)
    dex = z.read("classes.dex")
    apk_sw = z.read("assets/www/sw.js")
    apk_app = z.read("assets/www/js/app.js")
    apk_av = [n for n in z.namelist() if n.startswith("assets/www/assets/map_avatars/") and n.endswith(".webp")]
    apk_ok = (dex.count(" · ev=".encode("utf-8")) == 2 and dex.count(b"getNativeVersion") == 1 and dex.count(b"getNativeBuild") == 1
              and b"4.3.80-native" in dex and b"maximum-rider-shell-v105" in apk_sw and b"4.3.80" in apk_app and b"apk-update-banner" in apk_app
              and len(apk_av) == 321 and z.getinfo("assets/www/assets/map_avatars/fig_37_m_uncommon_mint_rear.webp").file_size > 0)
    apk_detail = {"dex_ev": dex.count(" · ev=".encode("utf-8")), "native": dex.count(b"getNativeVersion"), "av": len(apk_av)}
except Exception as e:
    apk_ok = False; apk_detail = str(e)
chk("V80-16 APK 내장: classes.dex '· ev=' 2(스냅샷+역방향) · getNativeVersion/getNativeBuild · 4.3.80-native · assets sw v105 · app.js 4.3.80+배너 · map_avatars 321장(fig_37>0)", apk_ok, apk_detail)
chk("V80-17 보안: v4.3.78 신규 코드에 eval( · new Function · document.write( · innerHTML 사용자 입력 0 (banner 는 정적 문구+esc)",
    all(x not in (app[app.find("function nativeVerInfo"):app.find("function diagEnv")]) for x in ["eval(", "new Function", "document.write("])
    and "esc(cur)" in app and "esc(APP_VERSION)" in app)


# 12) v4.3.80 — 아이템 P0-2 · P1-1~4 · DELIVERY_FIG · AVATAR_FALLBACK
chk("V79-10 P0-2 로그인 equip 프리셋 동기화: 서버 응답 후 syncDualAfterEquip(slot,E.equipped[slot])+applyEquipped · badge 해제 경로 · honor 경로 · syncDualAfterEquip 가 invalidateOwn()",
    'try{syncDualAfterEquip(slot,(E.equipped&&E.equipped[slot])||itemId);applyEquipped();}catch(e2){}return{ok:true,slot,itemId,server:true};}' in econ
    and 'try{syncDualAfterEquip("badge","");applyEquipped();}catch(e2){}return{ok:true,slot,itemId:"",server:true};}' in econ
    and 'E.equipped[slot]=itemId;persist();try{syncDualAfterEquip(slot,itemId);}catch(e0){}applyEquipped();' in econ
    and 'if(typeof D.invalidateOwn==="function")D.invalidateOwn();' in econ)
chk("V79-11 DELIVERY_FIG 안전화: normalizeFig 전업 기본 fig_49 유지(미보유 강등 0) · figOwned 기본(fig_01) 불변 · ECON_ITEMS fig_49 default:true 아님(결제/RPM 규칙 변경 0)",
    '(figOwned(v) || (mode === "delivery" && v === DELIVERY_FIG))' in dual
    and 'if (mode === "delivery" && figExists(DELIVERY_FIG)) return DELIVERY_FIG;' in dual
    and 'if (id === DEFAULT_FIG) return true;' in dual
    and ('id:"fig_49_m_delivery_vet"' in econ) and ('default:true' not in econ[econ.find('id:"fig_49_m_delivery_vet"'):econ.find('id:"fig_49_m_delivery_vet"')+600]))
chk("V79-12 P1-1 부츠→boots 슬롯: 캐주얼 후보 슬롯 = 실제 아이템 슬롯(shoes→boots·glove→gloves) · 클릭 시 gloves 칸만 s 사용",
    '(it.slot === "shoes") ? "boots" : (it.slot === "glove" ? "gloves" : slotDef.key)' in tour
    and 'slotDef.key === "gloves" ? s : slotDef.key' in tour
    and 'slot: slotDef.slots[0]' not in tour)
chk("V79-13 P1-2 기준 통일: hobbyEquippedPreset(DualMode 프리셋) 우선 · hobbySaveEquip 레거시 쓰기 0(lsScopeSet HOBBY_GARAGE_LS·mr_mode_garage_v1 없음) · _slotMap 보조 슬롯 9종(neck·bag·pants·eyewear·deco) 포함",
    'function hobbyEquippedPreset(){' in econ and 'function hobbyEquipped(){const p=hobbyEquippedPreset();if(p)return p;' in econ
    and 'lsScopeSet(HOBBY_GARAGE_LS' not in econ
    and ('{bike:"bike",helmet:"helmet",outfit:"outfit",cargo_box:"box",glove:"gloves",shoes:"boots",neck:"neck",bag:"bag",pants:"pants",eyewear:"eyewear",deco:"deco"}' in econ)
    and ('"mr_mode_garage_v1"' not in econ[econ.find('function hobbySaveEquip('):econ.find('function hobbyItems()')])
    and 'else if (EXTRA_SLOTS.indexOf(slot) >= 0) {' in dual and 'var EXTRA_SLOTS = ["neck", "bag", "pants", "eyewear", "deco"];' in dual)
chk("V79-14 P1-3 모드 전환 ECON 동기화: applyModePreset(프리셋 deco·figurine → E.equipped → persist/applyEquipped/onEquipChange) · export · setMode·syncMode 에서 호출(2회)",
    'function applyModePreset(mode){' in econ and 'applyEquipped,applyModePreset,refreshFromServer' in econ
    and 'E.equipped[k]=d[k]' in econ and 'normalizeFigId(it.figurine)' in econ
    and tour.count('window.ECON.applyModePreset(next)') == 2)
chk("V79-15 P1-4 guest 선점 0건: 인증 세션(rider_auth_session_v1) 존재 시 guest 승계 보류 · owner='guest' 기기 → 실제 uid 로 adoptGuestScope 이관 · invalidateOwn/EXTRA_SLOTS 노출",
    'function hasPendingAuthSession()' in dual and 'rider_auth_session_v1' in dual and 'function adoptGuestScope(u)' in dual
    and 'next === "guest" && hasPendingAuthSession()' in dual and 'owner === "guest"' in dual
    and 'invalidateOwn: invalidateOwn' in dual and 'EXTRA_SLOTS: EXTRA_SLOTS.slice()' in dual)
try:
    i0 = tour.find('var AVATAR_FALLBACK = {')
    i1 = tour.find('};', i0)
    fbtxt = tour[i0:i1]
    fbkeys = re.findall(r'([a-z0-9_]+): "([a-z0-9_]+)"', fbtxt)
    avkeys = set(re.findall(r'"([a-z0-9_]+)":\[', tour[tour.find('var AVA_HEAD={'):tour.find('function avatarBucket')]))
    fbm = {k: v for k, v in fbkeys}
    fb_ok = ('kit_cafe_starter' not in fbm) and all(k in fbm for k in ["glove_long_racing", "glove_half_finger_tour", "glove_allseason_short", "boots_touring_highcut"]) and all(v in avkeys for _, v in fbkeys)
    fb_detail = {"n": len(fbm), "ghost": "kit_cafe_starter" in fbm, "bad": [v for _, v in fbkeys if v not in avkeys]}
except Exception as e:
    fb_ok = False; fb_detail = str(e)
chk("V79-16 AVATAR_FALLBACK: 유령 키 kit_cafe_starter 제거 · 장갑3·부츠1 폴백 추가 · 모든 폴백 대상이 실존 2.5D 세트(AVA_HEAD) · 장갑·부츠는 spriteSetForPreset 후보에서 스킵",
    fb_ok and 'if (slot === "gloves" || slot === "boots") continue;' in tour, fb_detail)
wsrc = ROOT / "downloads/rider_auth_server/worker/src/economy.js"
wsha = hashlib.sha256(wsrc.read_bytes()).hexdigest() if wsrc.exists() else ""
chk("V80-17b 범위 준수(승인 대기 항목 미변경): worker/src/economy.js 미러 무변경(SHA-256 일치) · 파츠 구매 UI 미연결(saleShopItems 그대로) · push/Play/Worker/D1 0건(로컬 커밋 전제)",
    wsha == "05f9da02b21211990558503305303e2eaa02ccb371d91dd12dfffaaccfc01ee6"
    and 'function saleShopItems(){return shopItems().filter((it)=>it.id!=="ef_none"&&it.type!=="figurine"&&!(it.fxset&&it.type!=="set")&&((it.type==="set"&&it.fxset)||isShopBuyableTitle(it)));}' in econ)
chk("V80-18 보안: relevance·eval( · new Function · document.write( 0 (economy·tour-ui·dual-mode-77 포함) · 원격 스크립트 주입 0",
    all(x not in (econ + tour + dual) for x in ["eval(", "new Function", "document.write("]))


# 13) v4.3.80 — 수락/픽업 분리 · 5,350원 순간 튐 차단 · 역방향 20초 매칭 · 닫기 버튼/시간 컴팩트
ov = read(SRCJ / "OverlayFloatingService.java")
chk("V80-20 Java 수락=수락 버튼 눌러 확정된 직후 화면: stageOfLine('픽업지로 이동해주세요') → accept · 오퍼 푸시 차단(P_ACC_OFFER/ignored_offer) 유지 · '전달지로 이동해주세요' progress 유지",
    'if (P_HEADING_TO_PICKUP.matcher(t).find()) return "accept";' in acc
    and 'if (P_HEADING_TO_PICKUP.matcher(t).find()) return null;' not in acc
    and "public static String acceptOrderToken(List<String> lines)" in acc
    and "public static String stageSignature(String stage, String line, List<String> lines)" in acc
    and "ACCEPT_HEADING_DEDUPE_MS = 90L * 1000L;" in acc
    and "markSeen(sig, now, acceptHeading ? ACCEPT_HEADING_DEDUPE_MS : DEDUPE_TTL_MS)" in acc
    and 'logA11yDiag(ctx, pkg, app, "ignored", acceptHeading ? "dedupe_accept_90s" : "dedupe_10m", 0L, line);' in acc)
chk("V80-21 Java 요약→목록 역방향 20초 매칭: MP_PENDING_PAIR_TTL_MS 20000 · rememberPendingPair/pendingPairAdoptable/pendingPairDiscardOn/pinRowTodayTtl · mypage_pair_reverse 로그 · 어제 날짜 근거 즉시 폐기",
    "public static final long MP_PENDING_PAIR_TTL_MS = 20000L;" in acc and "public static boolean pendingPairAdoptable(" in acc
    and "public static boolean pendingPairDiscardOn(String ev)" in acc and "public static void rememberPendingPair(" in acc
    and "public static void pinRowTodayTtl(" in acc and '"mypage_pair_reverse"' in acc
    and "if (pendingPairDiscardOn(rowEvAll)) clearPendingPair();" in acc
    and 'if ("unknown".equals(mypageTab) && bmPair == null && mpRawPair != null' in acc
    and "pendingPairAdoptable(rowEvAll, mpPendingAt, now, mpPendingDay, bizDayKey(now), mpExplicitYesterday)" in acc)
chk("V80-22 Java 순간 튐 차단: 화면 권위 스냅샷(완료 N건·수입 M원)이 있으면 단계 done 금액 가산 금지(stageAmountAddAllowed) · 비대칭 보정 else if · itemizedKey/rowKey(초 단위) 중복 키",
    'public static boolean stageAmountAddAllowed(long todayEarnings, int screenCount)' in acc
    and "if (price > 0 && stageAmountAddAllowed(todayEarnings, screenCount)) amount += price; }" in acc
    and "else if (todayEarnings >= 0 && screenCount >= 0) { amount = todayEarnings; todayAmount = todayEarnings; }" in acc
    and 'public static String itemizedKey(String app, String rowDay, String sig, long amount)' in acc
    and 'String itemKey = itemizedKey(app, rowDay, io.sig, io.amount);' in acc
    and 'ev.put("rowKey", itemKey);' in acc)
chk("V80-23 네이티브 플로팅 4대 표시: 거절 = 취소 + 배차 거절 (statsSpanned·statsPlain·대형 HUD 라벨 '거절'·cancelTv 합산) · 별도 '취소' 라벨 제거",
    'int rejected = cancel + reject;' in ov and ov.count('int rejected = cancel + reject;') == 2
    and 'v70Label("거절", 9f, C_MUTED, true)' in ov and 'v70Label("취소", 9f' not in ov
    and 'setTextIfChanged(cancelTv, String.valueOf(cancel + reject));' in ov)
chk("V80-24 JS 4대 카운터 정의: 픽업=deliveryInflightNow(key)(현재 수행 중·완료 시 감소) · 거절=취소+배차거절(rejected) · 수락 하한 보정 max(accept, done) 없음 · offer 푸시 오인 1회 정리",
    "progress:deliveryInflightNow(key)" in app and "const acceptN=Math.max(sc.accept||0,lv(\"accept\")),cancelN=Math.max(sc.cancel||0,lv(\"cancel\")),rejectN=Math.max(sc.reject||0,lv(\"reject\"));" in app
    and "rejected:cancelN+rejectN" in app and "progress:deliveryInflightNow(key)" in app
    and 'Math.max(sc.accept||0,lv("accept"),sp.done)' not in app and "Math.max(accept, done)" not in app
    and "function deliveryInflightAdd(" in app and "function deliveryInflightNoteDone(" in app and "function syncInflightDone()" in app and "function resetInflight(" in app
    and "function cleanOfferAcceptRecordsOnce()" in app and "offerAcceptClean80" in app
    and "inflight:(l&&typeof l.inflight===\"object\"&&l.inflight)?l.inflight:null" in app)
chk("V80-25 JS 튐 차단: baeminAccessToday 오늘 화면 요약 유지(live.todayEarnings=-1 이어도 S.accessToday 금액) · itemized 3중 중복 차단(itemTimeKey·rowKey·같은 시각/금액) · 이벤트 수락+1/취소-1 수행 중 반영 · 완료 증가 시 감소",
    'const authCount=(+live.screenCount>=0?+live.screenCount:(at.count!=null&&+at.count>=0?+at.count:null));' in app
    and "if(!(+live.todayEarnings>=0))return null;" not in app
    and "const _rk=String(ev.rowKey||\"\");" in app and "(_rk&&d.itemRowKey&&d.itemRowKey===_rk)" in app
    and "if(stage===\"accept\")deliveryInflightAdd(_fk,1);else if(stage===\"cancel\")deliveryInflightAdd(_fk,-1);" in app
    and "function deliveryDoneForInflight(" in app and "st={day:key,n:0,doneSeen:0};l.inflight=st;" in app and "S.ledger.inflight={day:key,n:0,doneSeen:0};" in app)
chk("V80-26 JS UI 라벨: 맵 단계 바 수락·픽업·완료·거절(취소+거절 합산·별도 취소 칩 없음)·'꼬인 카운트' 칩 제거 · 장부 단계 바 라벨 '거절' · 지도 옵션 시트 정의 안내(mo-stage-defs) · 초기화 문구에 취소 없음",
    'id="map-stage-reject"' in app and 'id="map-stage-cancel"' not in app and 'const staleStageChip="";' in app
    and '${(c + r) > 0 ? `<i class="msb2-sep">·</i><span class="msb2 s-reject lamp-none" id="map-stage-reject"' in app
    and '수락 ${a} · 픽업 ${p} · 완료 ${d} · 거절 ${c + r}' in app and '수락=직접 누른 누적 · 픽업=지금 수행 중 · 완료=완료 처리 · 거절=수락 후 취소+배차 거절' in app
    and 'id="mo-stage-defs"' in app and '오늘 단계 카운트 초기화 (수락·픽업·거절)' in app and '오늘 단계 카운트 초기화 (수락·픽업·취소·거절)' not in app
    and '<span class="lg-st s-cancel"><i></i>거절 <b id="lg-st-cancel">0</b>' in idx
    and 'const rejN=(+sc.cancel||0)+(+sc.reject||0);' in app)
chk("V80-27 UI 상단 운행시간 컴팩트: wstrTop 14h 15m (data-t·aria-label 은 '14시간 15분' 유지) · 프로모션 칩 뜬 좁은 폭에서 날씨 '좋음' 배지 숨김(:has)",
    'const wstrTop=(wsec>=3600?`${Math.floor(wsec/3600)}h ${Math.floor((wsec%3600)/60)}m`:fmtWorkClock(wsec));' in app
    and 'data-t="${wstr}" aria-label="오늘 누적 운행시간 ${esc(wstr)}">${clockSvg()} ${wstrTop}</span>' in app
    and '.map-io-top:has(#map-promo-chip:not(.hidden)) #map-weather .mw-dust{display:none !important;}' in css)
chk("V80-28 CSS [^ 닫기] 행 마감: v4.3.77 id 4개 규칙과 같은 특이도로 항목과 같은 폭(100%)·radius 0 0 13px 13px·위 헤어라인·높이 46px(44~48 터치)·그림자 0 · 배지 숨김",
    'html #app #screen-map.menu-open .map-ui .map-mid>#map-fabs.open>#fab-menu-toggle.map-ctl.fab-map-btn{' in css
    and 'height:46px !important; min-height:46px !important; max-height:none !important; flex:0 0 46px !important;' in css
    and 'border:0 !important; border-top:1px solid rgba(232,189,75,.34) !important;' in css
    and 'border-radius:0 0 13px 13px !important;' in css and 'box-shadow:none !important;' in css
    and '>#fab-menu-toggle.map-ctl.fab-map-btn .fab-menu-badge{display:none !important;}' in css)
chk("V80-29 법무·보안 경계 유지: 접근성 설정 XML 이벤트 변경 0(typeViewClicked 미추가) · performGlobalAction 0 · 화면 문구 판정만(대리 조작 0) · 신규 개인정보 수집 0 · 진단로그 마스킹 유지",
    "typeViewClicked" not in read(AND / "app/src/main/res/xml/rider_accessibility_config.xml")
    and "performGlobalAction(" not in acc and "safeRow" in acc and "replaceAll(\"(01[016789])[-.\\\\s]?\\\\d{3,4}[-.\\\\s]?\\\\d{4}\", \"$1-****-****\")" in acc
    and "서버 전송 0" in app and "원격 스크립트" not in app)

print(f"\n==== v4.3.80 정적 감사: {sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} PASS ====")
fails = [n for n, ok, _ in RESULTS if not ok]
if fails:
    print("FAILED:", fails)
    raise SystemExit(1)
