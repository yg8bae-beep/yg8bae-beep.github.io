#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.75 정적·보안·법무·상표·무결성 감사 — 커뮤니티 3행·장터 1행 연결·버튼 2행 마감·뉴스 계절 폴백·모드바 상시 숨김·아바타 피규어 2.5D."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = ROOT / "scratch/v4375/maximum-rider-v4.3.75.apk"
AAB = ROOT / "scratch/v4375/maximum-rider-v4.3.75.aab"
OUT = ROOT / "scratch/v4375"
AAPT = "/workspace/scratch/android_build/sdk/build-tools/34.0.0/aapt2"
SRCJ = AND / "app/src/main/java/com/maximummobility/rider"

RESULTS = []
def chk(name, ok, detail=""):
    RESULTS.append((name, bool(ok), str(detail)[:240]))
    if not ok:
        print("FAIL  " + name + (" · " + str(detail)[:200] if detail != "" else ""))

def read(p): return Path(p).read_text(encoding="utf-8", errors="ignore")

app = read(RIDER / "js/app.js"); v3 = read(RIDER / "js/v3.js"); v43 = read(RIDER / "js/v43.js")
tour = read(RIDER / "js/tour-ui.js"); comm = read(RIDER / "js/community-ui.js"); mp = read(RIDER / "js/map.js")
econ = read(RIDER / "js/economy.js"); util = read(RIDER / "js/util.js")
css = read(RIDER / "css/app.css"); sw = read(RIDER / "sw.js"); idx = read(RIDER / "index.html")
priv = read(RIDER / "privacy.html")
acc = read(SRCJ / "RiderAccessibilityService.java"); noti = read(SRCJ / "RiderNotificationListener.java")
main = read(SRCJ / "MainActivity.java"); diag = read(SRCJ / "RiderDiagLogic.java")
mf = read(AND / "app/src/main/AndroidManifest.xml"); gr = read(AND / "app/build.gradle.kts")
ALLJS = "\n".join([app, v3, v43, tour, comm, mp, econ, util])

# 1) 버전
chk("V75-01 APP_VERSION 4.3.75 · APP_BUILD 80 · (빌드 80)", 'const APP_VERSION="4.3.75";const APP_BUILD=80;' in app and "(빌드 80)" in app and "(빌드 79)" not in app)
chk("V75-02 sw.js maximum-rider-shell-v100", "maximum-rider-shell-v100" in sw and "maximum-rider-shell-v99" not in sw)
chk("V75-03 gradle versionCode 80 / versionName 4.3.75 · MainActivity 4.3.75-native", "versionCode = 80" in gr and 'versionName = "4.3.75"' in gr and '"4.3.75-native"' in main)
chk("V75-04 privacy.html v4.3.75", priv.count("v4.3.75") >= 3)
chk("V75-05 release_web · android assets sw v100", "maximum-rider-shell-v100" in read(REL / "sw.js") and "maximum-rider-shell-v100" in read(AND / "app/src/main/assets/www/sw.js"))

# 2) 커뮤니티 게시판 3행 다이어트
chk("V75-10 게시판 3보드(모임·후기·정비) · 직거래 게시판 제거 · [직거래 ↗] → 동네 맥시멈장터 1탭 이동",
    'var BOARDS = [' in comm and 'key: "meet"' in comm and 'key: "review"' in comm and 'key: "qa"' in comm and 'key: "trade"' not in comm
    and 'data-cm-goto-market' in comm and 'function gotoMarket()' in comm and 'button[data-hl-tab="used"]' in comm and 'data-screen="neighborhood"' in comm
    and 'board === "trade"' in comm and 'key: "market"' in comm)
chk("V75-11 게시판 3행 DOM: cm-tabs(언더라인) + cm-tools-row(검색·필터 1행) + cm-list + cm-fab · 노란 경고 박스/보드헤드 제거",
    'class="cm-tabs"' in comm and 'class="cm-tab' in comm and 'class="cm-tools-row"' in comm and 'id="cm-filter"' in comm
    and 'class="cm-fab"' in comm and 'cm-board-head' not in comm and 'cm-board-tabs' not in comm and 'cm-notice' not in comm
    and 'cm-guide-notice' in comm and 'title: "커뮤니티 이용규칙"' in comm)
chk("V75-12 카드 = 당근식 2~3줄(제목+배지 / 메타 / 보조) · 참석 체크·지도는 상세 시트 안(detailSheet)",
    'class="cm-card"' in comm and 'cm-card-title-row' in comm and 'cm-card-sub' in comm and 'cm-card-meta' in comm
    and 'function detailSheet(' in comm and 'data-cm-join' in comm and 'data-cm-navi' in comm
    and "sheetClass: \"sheet-cm-detail\"" in comm and 'cm-meet-btns' not in comm.split('function detailSheet')[0].split('function cardHTML')[1].split('function render')[0])
chk("V75-13 헤더 1행 [ⓘ]+[≡] · index.html cc-info-btn · CSS 언더라인·FAB·필터셀렉트",
    'id="cc-info-btn"' in idx and '커뮤니티 이용규칙' in idx and 'cc-tools-btn' in idx
    and '.cm-tab.on::after' in css and '.cm-filter-select{' in css and '.cm-fab{' in css and '.community-home .cm-fab{bottom:-40px;}' in css
    and '.cm-guide-notice{' in css and '.cm-detail-meet{' in css)
chk("V75-14 커뮤니티에 옛 직거래 글 정리(allPosts trade 필터) · 동호회는 ⓘ 시트 안",
    'p.board !== "trade"' in comm and 'cm-guide-clubs' in comm and 'data-cm-club-find' in comm)

# 3) 맥시멈장터 카드 버튼 2행 마감
chk("V75-20 장터 카드 버튼 2행: [찜][채팅 거래] + [수수료 0%][가격 제안][신고] · '채팅으로 거래하기' 잘림 문구 제거",
    'hl-actions2' in v43 and 'hl-act-main' in v43 and 'hl-act-sub' in v43 and '채팅 거래' in v43 and '채팅으로 거래하기' not in v43
    and 'data-hl-offer' in v43 and 'data-hl-report-goods' in v43 and 'hl-like-btn' in v43)
chk("V75-21 장터 버튼 CSS 2행 그리드 + FAB 하단 여백(bottom:-96px) + 104px 스크린 여백",
    '.hl-actions2{' in css and '.hl-act-main{display:grid' in css and '.hl-sub-btn{' in css
    and '#hl-panel-used .hl-mkt-fab{bottom:-96px;}' in css and '#screen-neighborhood,#screen-settings{padding-bottom:104px !important;}' in css)

# 4) 뉴스 티커 계절 폴백
chk("V75-30 뉴스 계절 폴백: RIDER_NEWS_SEASONAL(winter/summer) · riderNewsSeasonOf · riderNewsFallback · newsSeasonFilter",
    "RIDER_NEWS_SEASONAL={" in app and "winter:[" in app and "summer:[" in app and "function riderNewsSeasonOf" in app
    and "function riderNewsFallback" in app and "function newsSeasonFilter" in app and "RIDER_NEWS_FALLBACK" not in app)
chk("V75-31 겨울 폴백 = 한파·대설·빙판 안내 / 여름 = 장마·집중호우·폭염 (여름 문구는 summer 목록에만) · 옛 캐시 여름 문구 필터",
    all(x in app for x in ["한파·대설 특보", "겨울철 빙판길", "한파·대설 대비 이륜차 안전운행 캠페인", "집중호우·폭염 이륜차 안전운행 캠페인 안내"])
    and "newsSeasonFilter(newsSanitizeList(c.tabs.delivery))" in app and "newsSeasonFilter(newsSanitizeList(j.tabs.delivery))" in app
    and 'x.id==="police_campaign"' in app)

# 5) #56221 지도 모드 바 상시 숨김
_pos = tour[tour.find("function positionModeBar()"):tour.find("function renderModeBar()")]
chk("V75-40 (#56221) positionModeBar: 대기·운행 구분 없이 항상 hidden · --tour-mid-pad 0px 상시",
    'function positionModeBar()' in tour and 'el.classList.add("hidden")' in _pos and "s.driving" not in _pos
    and 'document.documentElement.style.setProperty("--tour-mid-pad", "0px")' in _pos)
chk("V75-41 모드 바 CSS 상시 숨김 + 기본 패딩 0px · [운행 시작] 시트에 모드 선택(2버튼)+내 차고 열기",
    "#tour-modebar.hidden{display:none !important;}" in css and ".map-mid{padding-top:var(--tour-mid-pad,0px) !important;}" in css
    and 'id="start-open-garage"' in app and 'start-open-garage' in app and 'openDriveStartSheet' in app)

# 6) #56240/#56247 지도 아바타 = 꾸미기 피규어 2.5D 우선
chk("V75-50 (#56240) spriteBaseFor: 장착 피규어(equippedFigurineId) 최우선 → 내 차고 차종 → 2.5D 기본 세트",
    "function equippedFigurineId" in tour and "function spriteBaseFor(mode)" in tour and "var fig = equippedFigurineId();" in tour
    and "if (fig) return fig;" in tour and "if (!AVA_HEAD[set]) set = (mode === \"delivery\" ? \"scooter_white\" : \"kit_touring_gt\");" in tour)
chk("V75-51 (#56247) 2.5D 전용: map_avatars 스프라이트만 사용(onerror 폴백도 2.5D 세트) · AVA_HEAD fig 80종 · 모드 포함 마커 시그니처",
    'src = "assets/map_avatars/" + base + "_" + b.view + ".webp"' in tour and "assets/map_avatars/' + fb" in tour
    and len(re.findall(r'"fig_\d\d_[a-z0-9_]+":\[', tour)) == 80
    and 'window.__mxmAvatar.mode?window.__mxmAvatar.mode():""' in mp)
chk("V75-52 모드 전환 버그 수정: setMode 가 switchMode 요약으로 modeState 를 덮어쓰지 않음 · garageEquippedFor 현재 모드 프리셋 선택",
    "var res = tg.switchMode(cur, next); if (res && res.state) modeState = res.state;" in tour and "activeMode === mode" in tour)

# 7) 보안·법무·상표
chk("V75-90 보안: eval( · new Function · document.write( 0 (신규 모듈 포함)", all(x not in ALLJS for x in ["eval(", "new Function", "document.write("]))
chk("V75-91 Manifest: ACTIVITY_RECOGNITION tools:node=remove 유지 · 접근성 읽기 전용(performGlobalAction 0)",
    'android:name="android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf and "performGlobalAction(" not in acc)
third = [str(f) for f in (RIDER / "assets").rglob("*") if f.is_file() and any(k in f.name.lower() for k in ["baemin", "baedal", "coupang", "yogiyo", "kakaonavi", "tmap_logo", "naver_logo", "kbs_logo", "mbc_logo", "sbs_logo"])]
chk("V75-92 타사 로고/아이콘 복제 0", len(third) == 0, third[:3])
_mb = read(OUT / "marpple_tree_hash_before.txt").strip() if (OUT / "marpple_tree_hash_before.txt").exists() else ""
_ma = read(OUT / "marpple_tree_hash_after.txt").strip() if (OUT / "marpple_tree_hash_after.txt").exists() else ""
chk("V75-93 마픽(marpple) 리브랜드 자산 무수정(before == after 해시)", bool(_mb) and _mb == _ma and (ROOT / "downloads/marpple_rider_rebrand_20261225").exists(), _mb[:16] + "/" + _ma[:16])

# 8) APK/AAB 증적
aapt_out = subprocess.run([AAPT, "dump", "badging", str(APK)], capture_output=True, text=True).stdout if APK.exists() else ""
chk("V75-94 APK badging versionCode='80' versionName='4.3.75' · ACTIVITY_RECOGNITION 권한 0", "versionCode='80' versionName='4.3.75'" in aapt_out and "ACTIVITY_RECOGNITION" not in aapt_out)
sha = read(OUT / "sha256.txt") if (OUT / "sha256.txt").exists() else ""
apk_sha = hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else ""
aab_sha = hashlib.sha256(AAB.read_bytes()).hexdigest() if AAB.exists() else ""
chk("V75-95 APK/AAB SHA-256 기록 일치 · AAB 는 scratch/v4375 보관(커밋 안 함)", bool(apk_sha) and apk_sha in sha and aab_sha in sha and AAB.exists(), apk_sha[:16] + "/" + aab_sha[:16])
if AAB.exists():
    z = zipfile.ZipFile(AAB)
    a_sw = z.read("base/assets/www/sw.js").decode("utf-8", "ignore")
    a_pv = z.read("base/assets/www/privacy.html").decode("utf-8", "ignore")
    chk("V75-96 AAB 내장 assets: sw v100 · privacy v4.3.75", "maximum-rider-shell-v100" in a_sw and "v4.3.75" in a_pv)
else:
    chk("V75-96 AAB 내장 assets: sw v100 · privacy v4.3.75", False, "AAB missing")

# 9) 검수 로그·스크린샷
jlog = read(OUT / "jvm_v4375.log") if (OUT / "jvm_v4375.log").exists() else ""
es = read(OUT / "e2e_source.log") if (OUT / "e2e_source.log").exists() else ""
er = read(OUT / "e2e_release.log") if (OUT / "e2e_release.log").exists() else ""
chk("V75-110 JVM 단위 292/292 PASS (failed 0)", "v4.3.75 JVM: 292/292 PASS (failed 0)" in jlog)
chk("V75-111 E2E 원본 116/116 PASS · release 116/116 PASS", "v4.3.75 E2E [source]: 116/116 PASS (failed 0)" in es and "v4.3.75 E2E [release]: 116/116 PASS (failed 0)" in er
    and "\nFAIL" not in ("\n" + es) and "\nFAIL" not in ("\n" + er))
need_shots = [f"{t}_{w}x{h}_{k}.png" for t in ("light", "dark") for w, h in ((360, 640), (360, 780)) for k in ("community_board", "market", "news_winter")]
missing = [n for n in need_shots if not (OUT / n).exists() or (OUT / n).stat().st_size < 20000]
chk("V75-112 필수 캡처 12장(community_board · market · news_winter × 라이트/다크 × 360×640·360×780)", not missing, missing[:4])

print(f"\n==== v4.3.75 정적 감사: {sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} PASS ====")
fails = [n for n, ok, _ in RESULTS if not ok]
if fails:
    print("FAILED:", fails)
    raise SystemExit(1)
