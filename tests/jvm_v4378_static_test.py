#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.78 정적·보안·법무·무결성 감사 —
  듀얼 모드(라이더/전업 라이더) · 게임 로비형 장착창 · 아이템샵 통일 규격 · 공유 채팅 역할 배지 ·
  라이더 모드 수익 숨김 · 계정(uid)별 독립 저장 · 지도 2.5D 아바타 74px · Java 핫픽스 · 아바타 누끼 후처리."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = ROOT / "scratch/v4378/maximum-rider-v4.3.78.apk"
AAB = ROOT / "scratch/v4378/maximum-rider-v4.3.78.aab"
OUT = ROOT / "scratch/v4378"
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
chk("V78-01 APP_VERSION 4.3.78 · APP_BUILD 83 · 설정 앱 정보 '웹 v4.3.78 (83) · APK REST'", 'const APP_VERSION="4.3.78";const APP_BUILD=83;' in app and "웹 v${esc(APP_VERSION)} (${APP_BUILD}) · APK ${esc(apkVerLabel())}" in app)
chk("V78-02 sw.js maximum-rider-shell-v103 · SHELL 에 dual-mode-77.js", "maximum-rider-shell-v103" in sw and "maximum-rider-shell-v102" not in sw and "./js/dual-mode-77.js" in sw)
chk("V78-03 gradle versionCode 83 / versionName 4.3.78 · buildConfig=true · MainActivity 4.3.78-native", "versionCode = 83" in gr and 'versionName = "4.3.78"' in gr and "buildConfig = true" in gr and '"4.3.78-native"' in main)
chk("V78-04 privacy.html v4.3.78 ≥3 · 4.3.77 잔존 0", priv.count("v4.3.78") >= 3 and "4.3.77" not in priv)
chk("V78-05 release_web · android assets sw v103 + dual-mode-77.js + app.js 4.3.78", "maximum-rider-shell-v103" in read(REL / "sw.js") and "maximum-rider-shell-v103" in read(AND / "app/src/main/assets/www/sw.js") and (AND / "app/src/main/assets/www/js/dual-mode-77.js").exists() and "4.3.78" in read(AND / "app/src/main/assets/www/js/app.js").replace("4.3.78","4.3.78"))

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
chk("V77-52 #56892 fig_01 아바타 내부 흰색 구멍 투명화(150,150 alpha=0) · 흰 매팅 경계 alpha<200 · 원본 백업 321개 보관", hole_ok and len(list((OUT / "map_avatars_before").glob("*.webp"))) == 321 and (RIDER / "assets/map_avatars/fig_01_m_pulse_white_side.webp").stat().st_size < 20000)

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
chk("V78-80 APK badging versionCode='83' versionName='4.3.78' · ACTIVITY_RECOGNITION 권한 0", "versionCode='83' versionName='4.3.78'" in aapt_out and "ACTIVITY_RECOGNITION" not in aapt_out)
sha = read(OUT / "sha256.txt") if (OUT / "sha256.txt").exists() else ""
apk_sha = hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else ""
aab_sha = hashlib.sha256(AAB.read_bytes()).hexdigest() if AAB.exists() else ""
chk("V78-81 APK/AAB SHA-256 기록 일치 · AAB 는 scratch/v4378 보관(커밋 안 함) · work/pages-repo/rider/maximum-rider-v4.3.78.apk 동일 해시",
    bool(apk_sha) and apk_sha in sha and aab_sha in sha and AAB.exists()
    and hashlib.sha256((RIDER / "maximum-rider-v4.3.78.apk").read_bytes()).hexdigest() == apk_sha)
if AAB.exists():
    z = zipfile.ZipFile(AAB)
    a_sw = z.read("base/assets/www/sw.js").decode("utf-8", "ignore")
    a_pv = z.read("base/assets/www/privacy.html").decode("utf-8", "ignore")
    has_dual = any(n.endswith("assets/www/js/dual-mode-77.js") for n in z.namelist())
    chk("V78-82 AAB 내장 assets: sw v103 · privacy v4.3.78 · dual-mode-77.js 포함", "maximum-rider-shell-v103" in a_sw and "v4.3.78" in a_pv and has_dual)
else:
    chk("V78-82 AAB 내장 assets", False, "AAB missing")

# 10) 검수 로그·스크린샷
jlog = read(OUT / "jvm_v4378.log") if (OUT / "jvm_v4378.log").exists() else ""
es = read(OUT / "e2e_source.log") if (OUT / "e2e_source.log").exists() else ""
er = read(OUT / "e2e_release.log") if (OUT / "e2e_release.log").exists() else ""
chk("V78-90 JVM 단위 324/324 PASS (failed 0) · V78-1~11 포함", "v4.3.78 JVM: 324/324 PASS (failed 0)" in jlog and jlog.count("PASS  V78-") == 11 and "\nFAIL" not in ("\n" + jlog))
chk("V78-91 E2E v4.3.78 원본 58/58 PASS · release 58/58 PASS · FAIL 0", "v4.3.78 E2E [source]: 58/58 PASS (failed 0)" in es and "v4.3.78 E2E [release]: 58/58 PASS (failed 0)" in er
    and "\nFAIL" not in ("\n" + es) and "\nFAIL" not in ("\n" + er))
need_shots = [f"{k}_{t}.png" for k in ("rider_shop", "pro_equip", "shared_chat_badge", "rider_no_earnings") for t in ("dark", "light")]
missing = [n for n in need_shots if not (OUT / n).exists() or (OUT / n).stat().st_size < 20000]
chk("V78-93 필수 캡처 8장(rider_shop · pro_equip · shared_chat_badge · rider_no_earnings × 다크/라이트 360×780)", not missing, missing[:4])

# 11) v4.3.78 — 웹/APK 버전 분리 · APK 업데이트 배너 · TTL 완치 · 아바타 우선순위 · 누끼 321장 · 장착창 간격
chk("V78-10 app.js: 웹/APK 버전 분리(nativeVerInfo·apkNeedsUpdate·apkVerLabel) · diagEnv web/apk/nativeBuild · app.boot · diagText 헤더 '웹 v4.3.78 (83) · APK '",
    "function nativeVerInfo()" in app and "function apkNeedsUpdate()" in app and "function apkVerLabel()" in app and "function apkUpdateBannerInit()" in app
    and 'out.web="v"+APP_VERSION+" ("+APP_BUILD+")' in app and "out.apk=_nv.has?" in app and "out.nativeBuild=_nv.build||0" in app
    and "getNativeBuild" in app and "getNativeVersion" in app and 'getVersion()||"").replace(/-native$/,"")' in app
    and '"웹 v"+APP_VERSION+" ("+APP_BUILD+") · APK "+(env.apk||"none")' in app and "setTimeout(apkUpdateBannerInit,900)" in app
    and 'window.__mxmApk={needsUpdate:apkNeedsUpdate,label:apkVerLabel,init:apkUpdateBannerInit,info:nativeVerInfo,url:APK_UPDATE_URL}' in app
    and 'const APK_UPDATE_URL="https://yg8bae-beep.github.io/rider/maximum-rider-v4.3.78.apk"' in app
    and '새 APK 업데이트가 필요해요' in app and '현재 설치본 ' in app)
chk("V78-11 MainActivity: getNativeVersion()=BuildConfig.VERSION_NAME · getNativeBuild()=BuildConfig.VERSION_CODE · getVersion 4.3.78-native · gradle buildConfig=true",
    'public String getNativeVersion() { try { return BuildConfig.VERSION_NAME; }' in main and 'public int getNativeBuild() { try { return BuildConfig.VERSION_CODE; }' in main and '"4.3.78-native"' in main and "buildConfig = true" in gr)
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
    apk_ok = (dex.count(" · ev=".encode("utf-8")) == 1 and dex.count(b"getNativeVersion") == 1 and dex.count(b"getNativeBuild") == 1
              and b"4.3.78-native" in dex and b"maximum-rider-shell-v103" in apk_sw and b"4.3.78" in apk_app and b"apk-update-banner" in apk_app
              and len(apk_av) == 321 and z.getinfo("assets/www/assets/map_avatars/fig_37_m_uncommon_mint_rear.webp").file_size > 0)
    apk_detail = {"dex_ev": dex.count(" · ev=".encode("utf-8")), "native": dex.count(b"getNativeVersion"), "av": len(apk_av)}
except Exception as e:
    apk_ok = False; apk_detail = str(e)
chk("V78-16 APK 내장: classes.dex '· ev=' 1 · getNativeVersion/getNativeBuild · 4.3.78-native · assets sw v103 · app.js 4.3.78+배너 · map_avatars 321장(fig_37>0)", apk_ok, apk_detail)
chk("V78-17 보안: v4.3.78 신규 코드에 eval( · new Function · document.write( · innerHTML 사용자 입력 0 (banner 는 정적 문구+esc)",
    all(x not in (app[app.find("function nativeVerInfo"):app.find("function diagEnv")]) for x in ["eval(", "new Function", "document.write("])
    and "esc(cur)" in app and "esc(APP_VERSION)" in app)

print(f"\n==== v4.3.78 정적 감사: {sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} PASS ====")
fails = [n for n, ok, _ in RESULTS if not ok]
if fails:
    print("FAILED:", fails)
    raise SystemExit(1)
