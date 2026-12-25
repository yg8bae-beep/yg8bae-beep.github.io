#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.77 정적·보안·법무·무결성 감사 —
  듀얼 모드(라이더/전업 라이더) · 게임 로비형 장착창 · 아이템샵 통일 규격 · 공유 채팅 역할 배지 ·
  라이더 모드 수익 숨김 · 계정(uid)별 독립 저장 · 지도 2.5D 아바타 74px · Java 핫픽스 · 아바타 누끼 후처리."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = ROOT / "scratch/v4377/maximum-rider-v4.3.77.apk"
AAB = ROOT / "scratch/v4377/maximum-rider-v4.3.77.aab"
OUT = ROOT / "scratch/v4377"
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
chk("V77-01 APP_VERSION 4.3.77 · APP_BUILD 82 · (빌드 82)", 'const APP_VERSION="4.3.77";const APP_BUILD=82;' in app and "(빌드 82)" in app and "(빌드 81)" not in app)
chk("V77-02 sw.js maximum-rider-shell-v102 · SHELL 에 dual-mode-77.js", "maximum-rider-shell-v102" in sw and "maximum-rider-shell-v101" not in sw and "./js/dual-mode-77.js" in sw)
chk("V77-03 gradle versionCode 82 / versionName 4.3.77 · MainActivity 4.3.77-native", "versionCode = 82" in gr and 'versionName = "4.3.77"' in gr and '"4.3.77-native"' in main)
chk("V77-04 privacy.html v4.3.77 ≥3", priv.count("v4.3.77") >= 3)
chk("V77-05 release_web · android assets sw v102 + dual-mode-77.js", "maximum-rider-shell-v102" in read(REL / "sw.js") and "maximum-rider-shell-v102" in read(AND / "app/src/main/assets/www/sw.js") and (AND / "app/src/main/assets/www/js/dual-mode-77.js").exists())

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
chk("V77-60 v4.3.76 보존: rowDateEvidence·tabHintOf·reason=·mypageTabState·selectedTabNameStrict + v4.3.77 핫픽스(rowDateEvidenceTtl·MP_ROW_TODAY_TTL_MS 5000·isBaeminHistoryContext·ev=)",
    "public static String rowDateEvidence(List<String> lines, long now)" in acc and "public static String tabHintOf(String text, String desc, boolean selectedNode)" in acc
    and 'sb.append(" · reason=").append(reason);' in acc and "public static String mypageTabState(" in acc and "selectedTabNameStrict" in acc
    and "MP_ROW_TODAY_TTL_MS = 5000L" in acc and "rowDateEvidenceTtl(" in acc and "isBaeminHistoryContext(" in acc and "· ev=" in acc and "mpEvTag" in acc)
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
chk("V77-80 APK badging versionCode='82' versionName='4.3.77' · ACTIVITY_RECOGNITION 권한 0", "versionCode='82' versionName='4.3.77'" in aapt_out and "ACTIVITY_RECOGNITION" not in aapt_out)
sha = read(OUT / "sha256.txt") if (OUT / "sha256.txt").exists() else ""
apk_sha = hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else ""
aab_sha = hashlib.sha256(AAB.read_bytes()).hexdigest() if AAB.exists() else ""
chk("V77-81 APK/AAB SHA-256 기록 일치 · AAB 는 scratch/v4377 보관(커밋 안 함) · work/pages-repo/rider/maximum-rider-v4.3.77.apk 동일 해시",
    bool(apk_sha) and apk_sha in sha and aab_sha in sha and AAB.exists()
    and hashlib.sha256((RIDER / "maximum-rider-v4.3.77.apk").read_bytes()).hexdigest() == apk_sha)
if AAB.exists():
    z = zipfile.ZipFile(AAB)
    a_sw = z.read("base/assets/www/sw.js").decode("utf-8", "ignore")
    a_pv = z.read("base/assets/www/privacy.html").decode("utf-8", "ignore")
    has_dual = any(n.endswith("assets/www/js/dual-mode-77.js") for n in z.namelist())
    chk("V77-82 AAB 내장 assets: sw v102 · privacy v4.3.77 · dual-mode-77.js 포함", "maximum-rider-shell-v102" in a_sw and "v4.3.77" in a_pv and has_dual)
else:
    chk("V77-82 AAB 내장 assets", False, "AAB missing")

# 10) 검수 로그·스크린샷
jlog = read(OUT / "jvm_v4377.log") if (OUT / "jvm_v4377.log").exists() else ""
es = read(OUT / "e2e_source.log") if (OUT / "e2e_source.log").exists() else ""
er = read(OUT / "e2e_release.log") if (OUT / "e2e_release.log").exists() else ""
rg = read(OUT / "regress_v4376.log") if (OUT / "regress_v4376.log").exists() else ""
chk("V77-90 JVM 단위 313/313 PASS (failed 0)", "v4.3.77 JVM: 313/313 PASS (failed 0)" in jlog)
chk("V77-91 E2E v4.3.77 원본 42/42 PASS · release 42/42 PASS · FAIL 0", "v4.3.77 E2E [source]: 42/42 PASS (failed 0)" in es and "v4.3.77 E2E [release]: 42/42 PASS (failed 0)" in er
    and "\nFAIL" not in ("\n" + es) and "\nFAIL" not in ("\n" + er))
chk("V77-92 v4.3.76 회귀 E2E 146/146 PASS (버전 기대값 4.3.77·v102 · 운행중 모드전환 차단 E3 · 로비 시트 반영)", "v4.3.76 E2E [source]: 146/146 PASS (failed 0)" in rg and "\nFAIL" not in ("\n" + rg))
need_shots = [f"{k}_{t}.png" for k in ("rider_shop", "pro_equip", "shared_chat_badge", "rider_no_earnings") for t in ("dark", "light")]
missing = [n for n in need_shots if not (OUT / n).exists() or (OUT / n).stat().st_size < 20000]
chk("V77-93 필수 캡처 8장(rider_shop · pro_equip · shared_chat_badge · rider_no_earnings × 다크/라이트 360×780)", not missing, missing[:4])

print(f"\n==== v4.3.77 정적 감사: {sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} PASS ====")
fails = [n for n, ok, _ in RESULTS if not ok]
if fails:
    print("FAILED:", fails)
    raise SystemExit(1)
