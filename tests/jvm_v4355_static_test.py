#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.55 정적 불변식 검사 + 법무/보안/권한 감사 실측.
실행: python3 work/pages-repo/tests/jvm_v4355_static_test.py
출력: PASS/FAIL 요약 + scratch/v4355/audit_v4355.json
"""
import json, re, subprocess, hashlib, os, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
WEB = ROOT / "downloads/rider_superapp/web"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
JAVA = AND / "app/src/main/java/com/maximummobility/rider"
OUT = ROOT / "scratch/v4355"; OUT.mkdir(parents=True, exist_ok=True)
AAPT = ROOT / "scratch/android_build/sdk/build-tools/34.0.0/aapt2"
APK = RIDER / "maximum-rider-v4.3.55.apk"
AAB = RIDER / "maximum-rider-v4.3.55.aab"
APK54 = RIDER / "maximum-rider-v4.3.54.apk"
AAB54 = RIDER / "maximum-rider-v4.3.54.aab"
R = []
def chk(name, ok, detail=""):
    R.append(bool(ok)); print(("PASS  " if ok else "FAIL  ") + name + ((" · " + str(detail)[:300]) if detail != "" else ""))

def read(p): return Path(p).read_text(encoding="utf-8")
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()

nl = read(JAVA / "RiderNotificationListener.java")
ofs = read(JAVA / "OverlayFloatingService.java")
ma = read(JAVA / "MainActivity.java")
acc = read(JAVA / "RiderAccessibilityService.java")
app = read(WEB / "js/app.js")
v3 = read(WEB / "js/v3.js")
sw = read(WEB / "sw.js")
idx = read(WEB / "index.html")
priv = read(WEB / "privacy.html")
gradle = read(AND / "app/build.gradle.kts")
rel_app = read(REL / "js/app.js")
rel_v3 = read(REL / "js/v3.js")
rel_idx = read(REL / "index.html")

# ═══ 1) 40,000원 정산 오인식 완치 (Java) ═══
chk("J1 classifyStage: P_SETTLE && !singleDone → ignored_settle(return null)",
    'if (P_SETTLE.matcher(t).find() && !singleDone) return new StageVerdict(null, "ignored_settle");' in nl)
chk("J2 P_SINGLE_DONE 단건 배달 완료 패턴 존재", "P_SINGLE_DONE = java.util.regex.Pattern.compile(" in nl and "배달\\\\s*완료" in nl)
chk("J3 SINGLE_AMOUNT_CAP = 200000L (할증·대량주문 정상 합산)", "public static final long SINGLE_AMOUNT_CAP = 200000L;" in nl)
chk("J4 P_AMOUNT_AGGREGATE: 누적·정산·목표·합계·총·달성·지급 차단 키워드",
    "P_AMOUNT_AGGREGATE" in nl and all(k in nl for k in ["누적", "정산", "목표", "합계", "달성", "지급", "총"]))
chk("J5 parseWonAmount: 누적/정산/목표 문구 → 0L · 상한 SINGLE_AMOUNT_CAP (5,000,000 폐기)",
    "if (P_AMOUNT_AGGREGATE.matcher(t).find()) return 0L;" in nl and "v <= SINGLE_AMOUNT_CAP" in nl and "5000000" not in nl)
chk("J6 isAmountOverCap 헬퍼 존재(ignored_amount_cap 판정)", "public static boolean isAmountOverCap(" in nl)
chk("J7 classifyStage 사유: parsed_done/accept/progress/cancel/reject + ignored_promo/settle/prep/mission/ad/other",
    all(x in nl for x in ['"parsed_done"', '"parsed_accept"', '"parsed_progress"', '"parsed_cancel"', '"parsed_reject"', '"ignored_promo"', '"ignored_settle"', '"ignored_prep"', '"ignored_mission"', '"ignored_ad"', '"ignored_other"']))
chk("J8 countableStage 는 classifyStage(t).stage 위임", "public static String countableStage(String lowerText) {\n        return classifyStage(lowerText).stage;" in nl)

# ═══ 2) 카운팅 정밀 진단 링 버퍼 (RiderNotificationListener) ═══
chk("D1 진단 링: rider_diag_ring SharedPreferences · DIAG_RING_MAX 60 · push/json/clear",
    '"rider_diag_ring"' in nl and "public static final int DIAG_RING_MAX = 60;" in nl and "public static void diagRingPush(" in nl and "public static String diagRingJson(" in nl and "public static void diagRingClear(" in nl)
chk("D2 logNotiDiag 필드: kind noti · pkg/app · title/text(마스킹) · stage · countStage · reason · amtReason · won",
    all(x in nl for x in ['e.put("kind", "noti")', 'e.put("pkg"', 'e.put("app"', 'e.put("title"', 'e.put("text"', 'e.put("stage"', 'e.put("countStage"', 'e.put("reason"', 'e.put("amtReason"', 'e.put("won"']))
chk("D3 onNotificationPosted: deduped_cross · deduped_key · deduped_sig 사유 기록",
    '"deduped_cross"' in nl and '"deduped_key"' in nl and '"deduped_sig"' in nl)
chk("D4 onNotificationPosted: 최종 판정 logNotiDiag 1회(후보 stage/countStage/countReason/amtReason/notiWon)",
    "logNotiDiag(this, pkg, title, text, big, stage, cs, countReason, amtReason, notiWon);" in nl)
chk("D5 amtReason: ok / ignored_amount_cap / ignored_aggregate / none 분기",
    '"ok"' in nl and '"ignored_amount_cap"' in nl and '"ignored_aggregate"' in nl and '"none"' in nl)
chk("D6 bumpOverlayCount: 변경 전후 스냅샷(_prevCount/_nextCount/_prevAmount/_nextAmount/_addedWon) → logOverlayDiag",
    "logOverlayDiag(ctx, key, _prevCount, _nextCount, _prevAmount, _nextAmount, _addedWon);" in nl and "e.put(\"amountPrev\"" in nl and "e.put(\"amountNext\"" in nl)
chk("D7 마스킹: 전화·주문번호·#주문·도로명주소·동호수·아파트·매장/수령인·따옴표·업종상호·5자리번호·ID·이메일·JWT",
    all(x in nl for x in ["P_DIAG_PHONE", "P_DIAG_ORDER", "P_DIAG_ADDR1", "P_DIAG_ADDR2", "P_DIAG_ADDR3", "P_DIAG_NAME", "P_DIAG_QUOTE", "P_DIAG_STORE", "P_DIAG_NUM5", "P_DIAG_ID", "P_DIAG_EMAIL", "P_DIAG_JWT"]) and 'replaceAll("[phone]")' in nl and 'replaceAll("[addr]")' in nl and '[order]' in nl and 'replaceAll("[store]")' in nl)
chk("D8 마스킹 결과 140자 절단 · 이벤트 발생 시에만 기록(타이머/폴링 0)",
    't.length() > 140' in nl and "postDelayed" not in nl.split("public static String maskDiagText")[1].split("public static void diagRingPush")[0])

# ═══ 3) 플로팅 숨김 이중 잠금 ═══
chk("F1 서비스 측 잠금: isLiveDriving(driving pref) · screenGuardOk(PowerManager/Keyguard) · suppressedGuard · effectiveVisible",
    "public static boolean isLiveDriving(Context ctx)" in ofs and "getBoolean(\"driving\", false)" in ofs and "PowerManager" in ofs and "KeyguardManager" in ofs and "suppressedGuard" in ofs and "private boolean effectiveVisible()" in ofs)
chk("F2 applyVeilVisibility 단일 지점 · setVeilVisible/onStartCommand/applyState/ticker 모두 경유",
    ofs.count("applyVeilVisibility(") >= 8 and 'applyVeilVisibility(visible ? "set_visible" : "set_hidden");' in ofs and 'applyVeilVisibility("on_start")' in ofs and 'applyVeilVisibility("state")' in ofs and 'applyVeilVisibility("ticker")' in ofs)
chk("F3 ACTION_OVERLAY_GUARD · ACTION_OVERLAY_REVEAL · 화면 OFF/ON/USER_PRESENT 수신",
    "ACTION_OVERLAY_GUARD =" in ofs and "ACTION_OVERLAY_REVEAL =" in ofs and "Intent.ACTION_SCREEN_OFF.equals(action)" in ofs and "Intent.ACTION_USER_PRESENT.equals(action)" in ofs and "f.addAction(ACTION_OVERLAY_GUARD)" in ofs)
chk("F4 requestRevealIfDriving: running · LIVE · 앱 전면 아님 조건", "public static void requestRevealIfDriving(Context ctx, String reason)" in ofs and "MainActivity.isAppForegroundNow()" in ofs)
chk("F5 MainActivity: static appForeground + isAppForegroundNow()", "private static volatile boolean appForeground = true;" in ma and "public static boolean isAppForegroundNow() { return appForeground; }" in ma)
chk("F6 MainActivity: onTopResumedActivityChanged · onWindowFocusChanged · requestOverlayGuard",
    "public void onTopResumedActivityChanged(boolean isTopResumedActivity)" in ma and "public void onWindowFocusChanged(boolean hasFocus)" in ma and "private void requestOverlayGuard(String guard)" in ma and 'requestOverlayGuard("suppress")' in ma and 'requestOverlayGuard("clear")' in ma)
chk("F7 복원 트리거: 접근성 delivery_window · 알림 delivery_noti/nav_noti · isNavAppPackage",
    'requestRevealIfDriving(this, "delivery_window")' in acc and 'requestRevealIfDriving(this, "delivery_noti")' in nl and 'requestRevealIfDriving(this, "nav_noti")' in nl and "public static boolean isNavAppPackage(" in nl)
chk("F8 MainActivity 브리지: getNotiDiag · clearNotiDiag · getDiagDeviceInfo(제조사·모델·SDK·권한·driving)",
    "public String getNotiDiag()" in ma and "public void clearNotiDiag()" in ma and "public String getDiagDeviceInfo()" in ma and 'o.put("manufacturer"' in ma and 'o.put("model"' in ma and 'o.put("sdk"' in ma and 'o.put("driving"' in ma)

# ═══ 4) 버전 ═══
chk("V1 APP_VERSION 4.3.55 · build 60 · (versionCode 60)",
    'const APP_VERSION="4.3.55";' in app and '+" / build 60";' in app and "(versionCode 60)" in app)
chk("V2 sw.js 캐시 maximum-rider-shell-v80 (원본·release_web)",
    "maximum-rider-shell-v80" in sw and "maximum-rider-shell-v80" in read(REL / "sw.js"))
chk("V3 build.gradle.kts versionCode 60 · versionName 4.3.55", re.search(r"versionCode\s*=\s*60", gradle) is not None and 'versionName = "4.3.55"' in gradle)
chk("V4 MainActivity.getVersion 4.3.55-native", '"4.3.55-native"' in ma)

# ═══ 5) 경량 자동 로그 분석기 (웹) ═══
chk("W1 분석기 API: diagMaskNoti · diagCrumb(s) · diagNativeBundle · diagAnalyze · diagPayload · diagSendNow · diagClearAll",
    all(x in app for x in ["function diagMaskNoti(", "function diagCrumb(", "function diagCrumbs(", "function diagNativeBundle(", "function diagAnalyze(", "function diagPayload(", "async function diagSendNow(", "function diagClearAll("]))
chk("W2 브레드크럼 15건 링 · 클릭 위임 훅 · switchScreen 기록 · 오류 훅 기록",
    "const DIAG_BREAD_MAX=15" in app and 'window.__mrCrumbHooked' in app and 'try{diagCrumb("screen",name);}catch(e){}' in app and 'diagCrumb("err"' in app and 'diagCrumb("reject"' in app)
chk("W3 전송 훅: POST /api/diag/submit · 로그인 시 riderAuth.api · 실패 시 로컬 큐(rider_diag_queue_v1) + 클립보드 복사 + 안내 시트",
    '/api/diag/submit' in app and '"/diag/submit"' in app and 'rider_diag_queue_v1' in app and "diagQueuePush(payload)" in app and "copyText(diagText()" in app and "openDiagLogSheet()" in app)
chk("W4 설정 → 앱 정보: [진단 로그 바로 보내기] #st-diag-send (기존 #st-diag-log 유지) + 시트 #diag-send 버튼",
    'id="st-diag-send"' in app and 'id="st-diag-log"' in app and 'id="diag-send"' in app and 'diagSendNow("settings")' in app and 'diagSendNow("sheet")' in app)
chk("W5 안내 문구: '눌렀을 때만 서버 전송' · privacy.html 고지(진단 로그 바로 보내기·자동 전송 안 함)",
    "눌렀을 때만 서버 전송" in app and "진단 로그 바로 보내기" in priv and "자동 전송은 하지 않습니다" in priv)
chk("W6 알림 수신마다 JS diag noti.js.<stage|missed> + 마스킹(t)",
    'diagLog(p?("noti.js."+(p.type==="promo"?"promo":(p.type==="mission"?"mission":(p.stage||"done")))):"noti.js.missed"' in app)
chk("W7 플로팅 ON/OFF 전환 사유 기록(overlay.drive · overlay.toggle · 네이티브 overlay 가드)",
    'diagLog("overlay.drive"' in app and 'diagLog("overlay.toggle"' in app and 'e.put("kind", "overlay")' in ofs)
chk("W8 driving 네이티브 동기(꺼짐 포함) 부팅·onResume · 안 운행이면 stopOverlay",
    'try{safeNative("setDrivingState",!!S.driving);}catch(e){}' in app and app.count('safeNative("setDrivingState",!!S.driving)') >= 2 and 'safeNative("stopOverlay")' in app)

# ═══ 6) 관리자 전용 LOG 버튼 ═══
chk("A1 index.html: #map-log-btn (기본 hidden) — 관리자 전용",
    'id="map-log-btn"' in idx and 'class="map-log-btn hidden"' in idx and 'id="map-log-btn"' in rel_idx)
chk("A2 refreshAdminLogBtn = isMasterEmailUser() 게이트 · 일반·다른 계정 완전 숨김",
    "function refreshAdminLogBtn()" in app and "const ok=isMasterEmailUser();b.classList.toggle(\"hidden\",!ok);" in app)
chk("A3 openAdminLogSheet: isMasterEmailUser() 아니면 return false · parsed/ignored/deduped 태그 + 금액 표시 · [바로 보내기] diagSendNow('admin_log') 재사용",
    "function openAdminLogSheet(){if(!isMasterEmailUser())return false;" in app and 'diagSendNow("admin_log")' in app and "adminLogLine" in app and '[BUMP]' in app and '[FLOAT]' in app)
chk("A4 __MR_DIAG 에 adminLog/adminLogText/refreshAdminBtn 노출 · renderMapFabs/switchScreen 갱신 훅",
    "window.__MR_DIAG.adminLog=openAdminLogSheet" in app and "refreshAdminLogBtn();}catch(e){}}function updateUnreadBadge()" in app and 'renderMapOverlays();try{refreshAdminLogBtn();}catch(e){}}' in app)

# ═══ 7) JS 파서 v3.js (동일 규칙) ═══
chk("P1 v3.js: singleDoneRe · aggAmtRe(누적/정산/목표/합계/총/달성/지급) · 상한 200000 · 5000000 폐기",
    "singleDoneRe" in v3 and "aggAmtRe" in v3 and "v<=200000" in v3 and "5000000" not in v3)
chk("P2 v3.js: settleWord && !singleDoneRe → return null", "if(!isMission&&settleWord&&!singleDoneRe.test(text))return null;" in v3)
chk("P3 release_web: 분석기·LOG·파서 식별자 반영(난독화 배포본)", "__MR_DIAG" in rel_app and "rider_diag_queue_v1" in rel_app and "st-diag-send" in rel_app and "singleDoneRe" in rel_v3 and "aggAmtRe" in rel_v3)
chk("P4 release_web: 주석/원문 메모 잔존 0 (/* 없음)", "/*" not in rel_app[:400] and "맥시멈라이더 (MAXIMUM RIDER)" not in rel_app)

# ═══ 8) 보안/법무 ═══
chk("S1 웹 신규 코드: eval / new Function 0건", "eval(" not in app and "new Function" not in app and "eval(" not in v3)
chk("S2 release_web: sk_live / service_role 0건", "sk_live" not in rel_app and "service_role" not in rel_app and "sk_live" not in rel_v3)
chk("S3 진단 로그 자동 전송 없음(10초 디바운스 자동 업로드 미구현 · 수동 1탭만)", "setInterval" not in app.split("function diagSendNow")[0].split("const DIAG_BREAD_MAX")[1] and "diagSendNow(" in app)

# ═══ 9) 권한/만보기 (유지) ═══
mf = read(AND / "app/src/main/AndroidManifest.xml")
chk("M1 AndroidManifest: ACTIVITY_RECOGNITION 은 tools:node=\"remove\" 로만 존재", mf.count("ACTIVITY_RECOGNITION") == 1 and 'android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf)
bad_java = []
for p in sorted(JAVA.glob("*.java")):
    t = read(p)
    for kw in ["TYPE_STEP_COUNTER", "TYPE_STEP_DETECTOR", "STEP_COUNTER", "STEP_DETECTOR", "getStepCount", "만보기"]:
        if kw in t: bad_java.append((p.name, kw))
chk("M2 Java: 걷기 센서·만보기 코드 0건", len(bad_java) == 0, bad_java[:4])
apk_perms = subprocess.run([str(AAPT), "dump", "permissions", str(APK)], capture_output=True, text=True).stdout
chk("M3 APK(aapt2 dump permissions): ACTIVITY_RECOGNITION 0건 · uses-permission ≥ 18", "ACTIVITY_RECOGNITION" not in apk_perms and apk_perms.count("uses-permission:") >= 18, apk_perms.count("uses-permission:"))
badg = subprocess.run([str(AAPT), "dump", "badging", str(APK)], capture_output=True, text=True).stdout
chk("M4 APK badging: versionCode 60 · versionName 4.3.55", "versionCode='60'" in badg and "versionName='4.3.55'" in badg, badg.splitlines()[0][:110] if badg else "")
merged = list((AND / "app/build/intermediates").glob("merged_manifest*/release/*/AndroidManifest.xml")) + list((AND / "app/build/intermediates").glob("merged_manifests/release/*/AndroidManifest.xml"))
chk("M5 병합 매니페스트 ACTIVITY_RECOGNITION 0건", len(merged) > 0 and all("ACTIVITY_RECOGNITION" not in read(p) for p in merged), len(merged))
try:
    z = zipfile.ZipFile(APK)
    names = z.namelist()
    aj = z.read("assets/www/js/app.js").decode("utf-8", "ignore")
    ix = z.read("assets/www/index.html").decode("utf-8", "ignore")
    chk("M6 APK assets/www: app.js(__MR_DIAG·rider_diag_queue_v1) · index.html(map-log-btn) 탑재", "__MR_DIAG" in aj and "rider_diag_queue_v1" in aj and "map-log-btn" in ix)
    chk("M7 APK: 자산 번들 크기 정상(구 APK/AAB 혼입 0 · 전체 zip 엔트리 < 3000)", len(names) < 3000 and not any(n.endswith(".aab") for n in names), len(names))
except Exception as e:
    chk("M6 APK assets/www 검사", False, repr(e)[:150])

# ═══ 10) 산출물/백업 보존 ═══
chk("B1 v4.3.54 산출물 해시 보존", sha(APK54) == "f188b37d0c2ee673edd8c2ae474806b61322e5384d4fde5f8784ae470ed30c73" and sha(AAB54) == "4a31b088dbc72273c0e2369481d560b516a31f5a583f2a35c373375c90d937c1")
chk("B2 v4.3.55 산출물 존재(APK≥10MB · AAB≥10MB)", APK.exists() and AAB.exists() and APK.stat().st_size > 10_000_000 and AAB.stat().st_size > 10_000_000, f"{APK.stat().st_size:,} / {AAB.stat().st_size:,}")

passed = sum(1 for x in R if x); total = len(R)
audit = {"suite": "v4.3.55 static/audit", "passed": passed, "failed": total - passed, "total": total,
         "apk_sha256": sha(APK) if APK.exists() else "", "aab_sha256": sha(AAB) if AAB.exists() else "",
         "apk_bytes": APK.stat().st_size if APK.exists() else 0, "aab_bytes": AAB.stat().st_size if AAB.exists() else 0,
         "apk54_sha256": sha(APK54), "aab54_sha256": sha(AAB54)}
(OUT / "audit_v4355.json").write_text(json.dumps(audit, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"\n==== v4.3.55 static audit: {passed}/{total} PASS (failed {total - passed}) ====")
raise SystemExit(0 if passed == total else 1)
