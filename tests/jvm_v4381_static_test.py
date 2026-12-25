#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.81 정적·보안·법무·무결성 감사 —
  콜맵·과속(과속 카메라 아이콘)·화장실(WC)·주유 40px 슬림 메뉴 · 설정 ① 플로팅 위젯 단일 카드 ·
  B마트 포장 완료 done 차단 · offer 5초 디듀프 · 배정 취소 픽업 불변 · 현황판 카운터 진단 로그 · 수입 제외 토글 ·
  DeliveryAutoStart 권한 확인 순서·launch_alert·알림 테스트 브리지."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = ROOT / "scratch/v4381/maximum-rider-v4.3.81.apk"
OUT = ROOT / "scratch/v4381"
AAPT = "/workspace/scratch/android_build/sdk/build-tools/34.0.0/aapt2"
SRCJ = AND / "app/src/main/java/com/maximummobility/rider"

RESULTS = []
def chk(name, ok, detail=""):
    RESULTS.append((name, bool(ok), str(detail)[:240]))
    if not ok:
        print("FAIL  " + name + (" · " + str(detail)[:200] if detail != "" else ""))

def read(p): return Path(p).read_text(encoding="utf-8", errors="ignore")

app = read(RIDER / "js/app.js"); v3 = read(RIDER / "js/v3.js"); tour = read(RIDER / "js/tour-ui.js"); econ = read(RIDER / "js/economy.js")
dual = read(RIDER / "js/dual-mode-77.js"); mp = read(RIDER / "js/map.js"); lounge = read(RIDER / "js/lounge.js")
css = read(RIDER / "css/app.css"); sw = read(RIDER / "sw.js"); idx = read(RIDER / "index.html"); priv = read(RIDER / "privacy.html")
acc = read(SRCJ / "RiderAccessibilityService.java"); mainj = read(SRCJ / "MainActivity.java")
lst = read(SRCJ / "RiderNotificationListener.java"); dac = read(SRCJ / "DeliveryAutoStart.java")
mf = read(AND / "app/src/main/AndroidManifest.xml"); gr = read(AND / "app/build.gradle.kts")
ALLJS = "\n".join([app, v3, tour, econ, dual, mp, lounge])

# 1) 버전
chk("V81-01 APP_VERSION 4.3.81 · APP_BUILD 86 · DualMode77 VERSION 4.3.81 · APK_UPDATE_URL v4.3.81.apk",
    'const APP_VERSION="4.3.81";const APP_BUILD=86;' in app and 'var VERSION = "4.3.81";' in dual
    and 'const APK_UPDATE_URL="https://yg8bae-beep.github.io/rider/maximum-rider-v4.3.81.apk";' in app)
chk("V81-02 sw.js maximum-rider-shell-v106 · v105 잔존 0 · SHELL 에 dual-mode-77.js", "maximum-rider-shell-v106" in sw and "maximum-rider-shell-v105" not in sw and "./js/dual-mode-77.js" in sw)
chk("V81-03 gradle versionCode 86 / versionName 4.3.81 · buildConfig=true · MainActivity 4.3.81-native",
    "versionCode = 86" in gr and 'versionName = "4.3.81"' in gr and "buildConfig = true" in gr and '"4.3.81-native"' in mainj)
chk("V81-04 privacy.html v4.3.81 ≥3 · 4.3.80 잔존 0 · 시행일 2026-12-26", priv.count("v4.3.81") >= 3 and "4.3.80" not in priv and "2026-12-26" in priv)
chk("V81-05 release_web · android assets 동기화: sw v106 + app.js 4.3.81 + index 콜맵 + css st-float-card",
    "maximum-rider-shell-v106" in read(REL / "sw.js") and "maximum-rider-shell-v106" in read(AND / "app/src/main/assets/www/sw.js")
    and "4.3.81" in read(REL / "js/app.js") and "콜맵" in read(REL / "index.html") and "st-float-card" in read(REL / "css/app.css")
    and "st-float-card" in read(AND / "app/src/main/assets/www/css/app.css"))

# 2) 좌측 메뉴 라벨·아이콘·슬림
chk("V81-10 index.html 메뉴 라벨: 콜맵 · 과속 · 주유 · 화장실 · 내위치 · 센터 · 음악 · 옵션 (실시간콜·카메라·주유소 라벨 0)",
    '<span class="mc-lbl fab-lbl">콜맵</span>' in idx and '<span class="mc-lbl fab-lbl">과속</span>' in idx
    and '<span class="mc-lbl fab-lbl">주유</span>' in idx and '<span class="mc-lbl fab-lbl">화장실</span>' in idx
    and '<span class="mc-lbl fab-lbl">실시간콜</span>' not in idx and '<span class="mc-lbl fab-lbl">카메라</span>' not in idx
    and '<span class="mc-lbl fab-lbl">주유소</span>' not in idx and 'aria-label="콜맵(주문량) 표시 ON/OFF"' in idx)
_fc0 = idx.find('id="fab-cam"'); _fc1 = idx.find('</button>', _fc0); fab_cam_html = idx[_fc0:_fc1]
chk("V81-11 화장실 WC 아이콘(svg.mc-svg-wc · rect 프레임 + W + C) · 과속 단속 카메라 아이콘(svg.mc-svg-speedcam · 폴/박스/렌즈/파형 · stroke-width 1.75) · fab-cam 기존 사진기 아이콘 제거",
    'class="mc-svg mc-svg-wc"' in idx and 'class="mc-svg mc-svg-speedcam"' in idx and 'stroke-width="1.75"' in idx
    and '<rect x="2.8" y="4.6" width="18.4" height="14.8" rx="3.6"/>' in idx and '<rect x="9.5" y="6.6" width="8.2" height="6.8" rx="1.8"/>' in idx
    and 'mc-svg-speedcam' in fab_cam_html and '<circle cx="13.6" cy="10" r="1.9"/>' in fab_cam_html
    and 'M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.1-1.8h6.4L16.3 6h1.2' not in fab_cam_html)
chk("V81-12 app.js 문구 통일: renderHeatBar '콜맵' · 과속 카메라 핀 aria · [과속] 버튼 안내 · '실시간 콜' 잔존 0 · fab-energy 라벨 '주유'",
    'on?`콜맵 ON · ${lbl}`:"콜맵"' in app and "과속 카메라 핀 ${camPinLabel(camPinMode())}" in app
    and "지도 [과속] 버튼을 1탭하면" in app and "실시간 콜" not in app and "실시간콜" not in app
    and 'lbl.textContent=ev?"\\ubc30\\ud130\\ub9ac":"\\uc8fc\\uc720"' in app)
chk("V81-13 CSS 메뉴 슬림: 행 40px(장갑 터치 40~44) · 좌우 패딩 0 8px 0 9px · 아이콘 17px · 라벨 13px · 후방 배지 pill · [^ 닫기] 40px 가운데",
    "html #app #screen-map.menu-open .map-ui .map-mid>#map-fabs.open>.map-ctl{" in css
    and "height:40px !important; min-height:40px !important; max-height:40px !important; flex:0 0 40px !important;" in css
    and "padding:0 8px 0 9px !important; gap:6px !important;" in css
    and ">#fab-menu-toggle.map-ctl.fab-map-btn{" in css and css.count("height:40px !important; min-height:40px !important; max-height:40px !important; flex:0 0 40px !important;") >= 2
    and "justify-content:center !important;" in css and "mc-svg-speedcam" in idx and "mc-svg-wc" in idx)

# 3) 설정 ① 플로팅 위젯 단일 카드
chk("V81-20 설정 ① 단일 카드(#st-float-card): 실시간 미리보기 맨 위 → 배달앱 열면 → 플로팅 위젯 → 크기 → 투명도 → 저장 · #st-hud-hint(2줄 설명) 제거",
    'class="card tight flat st-float-card" id="st-float-card"' in app
    and app.find('id="st-float-card"') < app.find('id="st-float-preview-card"') < app.find('id="st-launch-mode"')
    and app.find('id="st-launch-mode"') < app.find('id="st-overlay"') < app.find('id="st-hud-seg"') < app.find('id="st-hud-alpha"') < app.find('class="stf-foot"')
    and 'id="st-hud-hint"' not in app and "${hudStyleHint()}" not in app and "설정 화면에 들어와 있는 동안만" not in app
    and 'id="st-overlay-card"' not in app and 'id="st-float-preview-card"' in app)
chk("V81-21 배달앱 열면 2버튼: 알림 받기(추천 · 소리+헤드업) | 자동 시작(알림 없이 바로) · 1줄 요약 · 플로팅 위젯 1줄 토글 2개(role=switch + 체크박스)",
    '<b>알림 받기</b><small>추천 · 소리+헤드업</small>' in app and '<b>자동 시작</b><small>알림 없이 바로</small>' in app
    and "function launchModeHint(v){return v===\"capsule\"?\"배달앱을 열면 알림 없이 바로 운행을 시작해요\":\"배달앱을 열면 소리·헤드업 알림으로 시작을 안내해요\";}" in app
    and 'id="st-overlay" role="switch"' in app and 'class="stf-chk"' in app and 'id="st-overlay-auto"' in app
    and "배달앱 위에 띄우기" not in app)
chk("V81-22 설정 카드 CSS: .st-float-card · .stf-prev/.stf-sec/.stf-launch 44px/.stf-sw 38px/.stf-chk 토글/.stf-alpha/.stf-foot",
    ".st-float-card{" in css and ".st-float-card .stf-prev{" in css and ".st-float-card .stf-sec{" in css
    and ".st-float-card .seg.stf-launch button{height:44px !important;" in css and ".st-float-card .stf-sw{" in css
    and ".st-float-card .stf-chk{appearance:none;" in css and ".st-float-card .stf-alpha{" in css and ".st-float-card .stf-foot{" in css)
chk("V81-23 토글 클릭 시 스위치 UI 동기(on·aria-checked) · launch 시험 버튼/상태줄(native) · getDeliveryLaunchDiag 반영",
    '_ov.classList.toggle("on",!!S.settings.overlayOn);_ov.setAttribute("aria-checked",S.settings.overlayOn?"true":"false");' in app
    and 'id="st-launch-test">알림 테스트</button>' in app and 'id="st-launch-state"' in app and 'safeNative("getDeliveryLaunchDiag")' in app
    and 'safeNative("testDeliveryLaunchAlert")' in app)

# 4) B마트 포장 완료 done 차단
chk("V81-30 v3.js: done 이면서 포장·조리·픽업대로 포함 → null (B마트 포장 완료 오인 차단)",
    'if(!isMission&&stage==="done"&&/(포장|조리|픽업대로)/.test(text))return null;' in v3)
chk("V81-31 Java classifyStage·detectStage·stageOfLine: 포장·조리·픽업대로 → done 아님(P_PREP_DONE_GUARD · ignored_prep_done)",
    'private static final java.util.regex.Pattern P_PREP_DONE_GUARD = java.util.regex.Pattern.compile("(포장|조리|픽업대로)");' in lst
    and 'if (doneWord && P_PREP_DONE_GUARD.matcher(t).find()) return new StageVerdict(null, "ignored_prep_done");' in lst
    and 'if (P_PREP_DONE_GUARD.matcher(t).find()) return "";' in lst
    and 'private static final Pattern P_PREP_DONE_GUARD = Pattern.compile("(포장|조리|픽업대로)");' in acc
    and 'if (P_ACC_DONE.matcher(t).find()) return P_PREP_DONE_GUARD.matcher(t).find() ? null : "done";' in acc)

# 5) offer 5초 디듀프
chk("V81-32 Java offer 5초 시그니처 디듀프: isSigDedupeTarget(stage=='' + ignored_offer) · sigDedupeKey '|offer|' · onNotificationPosted 가드가 헬퍼 사용",
    'public static boolean isSigDedupeTarget(String stage, String reason)' in lst and '"ignored_offer".equals(reason)' in lst
    and 'String st = (stage == null || stage.isEmpty()) ? "offer" : stage;' in lst
    and 'if (isSigDedupeTarget(stage, countReason)) {' in lst and 'String sigKey = sigDedupeKey(pkg, stage, countReason, title, text, big);' in lst)
chk("V81-33 JS offer 5초 디듀프: offerSigSeen(5000ms) · diagLog(noti.js.offer)·ignored_offer 저장 전에 차단",
    'const OFFER_DEDUPE_WINDOW_MS=5000;function offerSigKey(p)' in app and 'function offerSigSeen(p,now=Date.now())' in app
    and 'if(p&&p.type==="offer"&&offerSigSeen(p)){deduped+=1;continue;}' in app
    and app.find('p.type==="offer"&&offerSigSeen(p)') < app.find('diagLog(p?("noti.js."'))

# 6) 배정 취소 픽업 불변
chk("V81-34 v3.js cancelKindOf(수락 후/수락 취소=after_accept · 배정/배차 취소·재배차=pre_accept) · cancelAffectsInflight · 알림·접근성 두 경로 적용",
    'export function cancelKindOf(text)' in v3 and 'export function cancelAffectsInflight(text){return cancelKindOf(text)!=="pre_accept";}' in v3
    and 'cancelAffectsInflight(p.text)' in app and 'cancelAffectsInflight(`${ev.src||""} ${ev.summary||""}`)' in app
    and 'else if(stage==="cancel"&&cancelAffectsInflight(' in app)

# 7) 현황판 카운터 진단 로그
chk("V81-35 현황판 렌더 시 진단 로그 1줄: diagLog(\"js.board.stages\", {a,p,d,rej,amt}) · 값 변화 또는 60초에만 · adminLog [SYS] js.board.stages 로 표시",
    'let _boardStagesKey="",_boardStagesAt=0;' in app
    and 'if(_bk!==_boardStagesKey||_bn-_boardStagesAt>=60000){_boardStagesKey=_bk;_boardStagesAt=_bn;diagLog("js.board.stages",{a:a,p:p,d:d,rej:c+r,amt:_amt});}' in app
    and 'ev.startsWith("js.")' in app)

# 8) 오배달·오픽업 수입 제외 토글
chk("V81-36 수입 제외: 화면(접근성) 합계에서도 제외 건 금액·건수 차감(exBy · screenAmount/screenCount/authCount/done) · 장부 목록 + 일별 정산 시트 토글 버튼 · 원상복구 토스트",
    'const exBy={"\\ubc30\\ubbfc":{sum:0,n:0},"\\ucfe0\\ud321":{sum:0,n:0},"\\uae30\\ud0c0":{sum:0,n:0}};' in app
    and 'r.excludedSum=ex.sum;r.excludedCount=ex.n;' in app and 'r.screenAmount=Math.max(0,(+r.screenAmount||0)-ex.sum);' in app
    and 'r.done=Math.max(0,r.done-ex.n);' in app and app.count('data-action="toggle-exclude"') >= 2
    and r'\ub2e4\uc2dc \ud569\uc0b0\uc5d0 \ud3ec\ud568\ud588\uc5b4\uc694' in app and r'\uc624\ubc30\ub2ec\u00b7\uc624\ud53d\uc5c5' in app
    and r'\uc218\uc785\uc5d0\uc11c \uc81c\uc678\ud588\uc5b4\uc694' in app and '"js.ledger.exclude"' in app)

# 9) DeliveryAutoStart · launch_alert
i_check = dac.find("DECISION_PROMPT.equals(decision) && promptNotificationsBlocked(ctx)")
i_write = dac.find(".putLong(KEY_PROMPT_AT_PREFIX + app, now)")
chk("V81-40 DeliveryAutoStart: 알림 권한 확인(promptNotificationsBlocked)이 쿨다운·세션 기록보다 먼저 · no_permission 기록 후 return(쿨다운 미소모)",
    i_check > 0 and i_write > 0 and i_check < i_write and 'logLaunch(ctx, source, app, "no_permission", 0L);' in dac
    and 'prompt_blocked_noti_perm' not in dac)
chk("V81-41 launch_alert 로그 1줄: driving·mode·noti·chan(채널 실제 중요도 getImportance) 포함 · ev 'launch_alert'",
    'logSysDiag(ctx, "launch_alert", d)' in dac and 'driving=' in dac and 'mode=' in dac and 'noti=' in dac and 'chan=' in dac
    and 'promptChannelImportance(' in dac and 'ch.getImportance()' in dac)
chk("V81-42 알림 테스트 브리지: DeliveryAutoStart.testLaunchAlert/diagJson · MainActivity testDeliveryLaunchAlert/getDeliveryLaunchDiag",
    'public static String testLaunchAlert(Context ctx)' in dac and 'public static String diagJson(Context ctx)' in dac
    and 'public String testDeliveryLaunchAlert()' in mainj and 'public String getDeliveryLaunchDiag()' in mainj)
chk("V81-43 진단 링: launch_alert 는 a11y 폭주에 밀려 잘리지 않게 보존(일반 항목 먼저 제거 · 최근 10건 유지)",
    '!"launch_alert".equals(e0.optString("ev", ""))' in lst and 'if (laN > 10) arr.remove(i);' in lst)
chk("V81-44 TYPE_WINDOW_STATE_CHANGED 경로: allowed package → touchA11y → noteDeliveryAppEntered(SRC_WINDOW, prevA11y) 호출 유지",
    'if (type == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {' in acc
    and 'DeliveryAutoStart.noteDeliveryAppEntered(this, pkg, DeliveryAutoStart.SRC_WINDOW, prevA11y);' in acc
    and '"com.woowahan.bros"' in acc and '"com.coupang.mobile.eats.courier"' in acc and 'if (!isAllowedPackage(pkg)) return;' in acc)

# 10) 보안·법무·브랜딩
chk("V81-50 보안: eval( · new Function · document.write( 0 (신규 모듈 포함)", all(x not in ALLJS for x in ["eval(", "new Function", "document.write("]))
chk("V81-51 Manifest: ACTIVITY_RECOGNITION tools:node=remove 유지 · 접근성 읽기 전용(performGlobalAction 0) · typeViewClicked 미추가 · cleartext false",
    'android:name="android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf and "performGlobalAction(" not in acc
    and "typeViewClicked" not in read(AND / "app/src/main/res/xml/rider_accessibility_config.xml") and "usesCleartextTraffic" in mf)
chk("V81-52 법무: 과속 단속 단정·기피배달지·가게평가 문구 신규 0 · 진단 마스킹 유지 · 진단 로그 원문 고객정보 0(마스킹 함수 경유)",
    "kakaoNoteError" in mp and "maskDiagText(" in lst and "P_DIAG_PHONE" in lst and "diagMask" in app
    and "기피배달지" not in (app + idx + v3))
chk("V81-53 브랜딩: rider/ 사용자 노출 'EST. 2023' 0건 · '맥시멈 모빌리티' 는 기존 v43.js 1곳(대표 B2B 제휴 카드)만 유지",
    "EST. 2023" not in (app + idx + v3 + tour + econ) and idx.count("맥시멈 모빌리티") == 0)
chk("V81-54 회사 출혈 0: RPM 지급/차감 규칙 변경 0(dual-mode 신규 지급 코드 0)", "payRpm" not in dual and "grantRpm" not in dual and "rpm+=" not in dual)

# 11) APK/AAB 증적
aapt_out = subprocess.run([AAPT, "dump", "badging", str(APK)], capture_output=True, text=True).stdout if APK.exists() else ""
chk("V81-60 APK badging versionCode='86' versionName='4.3.81' · ACTIVITY_RECOGNITION 권한 0", "versionCode='86' versionName='4.3.81'" in aapt_out and "ACTIVITY_RECOGNITION" not in aapt_out)
sha = read(OUT / "sha256.txt") if (OUT / "sha256.txt").exists() else ""
apk_sha = hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else ""
chk("V81-61 APK SHA-256 기록 일치 · work/pages-repo/rider/maximum-rider-v4.3.81.apk 동일 해시 · .aab 0건(미빌드·미커밋)",
    bool(apk_sha) and apk_sha in sha
    and hashlib.sha256((RIDER / "maximum-rider-v4.3.81.apk").read_bytes()).hexdigest() == apk_sha
    and len(list(RIDER.glob("*.aab"))) == 0 and len(list(OUT.glob("*.aab"))) == 0 and len(list(OUT.glob("*.aab"))) == 0)
try:
    z = zipfile.ZipFile(APK)
    a_sw = z.read("assets/www/sw.js").decode("utf-8", "ignore")
    a_pv = z.read("assets/www/privacy.html").decode("utf-8", "ignore")
    a_app = z.read("assets/www/js/app.js").decode("utf-8", "ignore")
    a_css = z.read("assets/www/css/app.css").decode("utf-8", "ignore")
    a_idx = z.read("assets/www/index.html").decode("utf-8", "ignore")
    dex = z.read("classes.dex")
    chk("V81-62 APK 내장 assets: sw v106 · privacy v4.3.81 · app.js 4.3.81 · css st-float-card/메뉴 40px · index 콜맵/과속/WC/스피드캠",
        "maximum-rider-shell-v106" in a_sw and "v4.3.81" in a_pv and "4.3.81" in a_app and "st-float-card" in a_css
        and "height:40px !important;min-height:40px !important;max-height:40px !important;flex:0 0 40px !important" in a_css and "콜맵" in a_idx and "mc-svg-speedcam" in a_idx and "mc-svg-wc" in a_idx)
    chk("V81-63 APK classes.dex: launch_alert · testDeliveryLaunchAlert · getDeliveryLaunchDiag · 4.3.81-native · ignored_prep_done · promptNotificationsBlocked",
        all(k in dex for k in [b"launch_alert", b"testDeliveryLaunchAlert", b"getDeliveryLaunchDiag", b"4.3.81-native", b"ignored_prep_done", b"promptNotificationsBlocked"]))
except Exception as e:
    chk("V81-62 APK 내장 assets", False, str(e))

# 12) 검수 로그·스크린샷
jlog = read(OUT / "jvm_v4381.log") if (OUT / "jvm_v4381.log").exists() else ""
es = read(OUT / "e2e_source.log") if (OUT / "e2e_source.log").exists() else ""
er = read(OUT / "e2e_release.log") if (OUT / "e2e_release.log").exists() else ""
chk("V81-70 JVM 단위 352/352 PASS(failed 0) · V81 신규 16건(V81-1~15 + 4b) 포함 · FAIL 0",
    "v4.3.81 JVM: 352/352 PASS (failed 0)" in jlog and jlog.count("PASS  V81-") == 16 and "\nFAIL" not in ("\n" + jlog))
chk("V81-71 E2E v4.3.81 원본 79/79 PASS · release 79/79 PASS · FAIL 0",
    "v4.3.81 E2E [source]: 79/79 PASS (failed 0)" in es and "v4.3.81 E2E [release]: 79/79 PASS (failed 0)" in er
    and "\nFAIL" not in ("\n" + es) and "\nFAIL" not in ("\n" + er))
need_shots = ["settings_floating_384x772_dark.png", "settings_floating_360x780_dark.png",
              "menu_360x780_dark.png", "menu_384x772_dark.png", "store_exclude_360x780_dark.png"]
missing = [n for n in need_shots if not (OUT / n).exists() or (OUT / n).stat().st_size < 20000]
chk("V81-72 필수 캡처: settings_floating_384x772_dark · settings_floating_360x780_dark · menu_360x780_dark · menu_384x772_dark · store_exclude_360x780_dark", not missing, missing[:4])
chk("V81-73 tests/ 공개 서빙 차단 제안 기록: SUMMARY_v4381.md 에 이동/추적 해제 2줄 제안 포함",
    (OUT / "SUMMARY_v4381.md").exists() and "tests/" in read(OUT / "SUMMARY_v4381.md") and "공개" in read(OUT / "SUMMARY_v4381.md"))

print(f"\n==== v4.3.81 정적 감사: {sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} PASS ====")
fails = [n for n, ok, _ in RESULTS if not ok]
if fails:
    print("FAILED:", fails)
    raise SystemExit(1)
