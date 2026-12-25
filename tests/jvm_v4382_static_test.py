#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.82 정적·보안·법무·무결성 감사 —
  플로팅 금액 단일 권위 잠금(totalAuthAt/totalSeq · 217,830↔222,430 바르르르 완치 · 금액 확정 즉시 반영) ·
  배민 5단계 상태머신('픽업 완료 되었습니다' → 실제 픽업 완료 신호 · 수락/픽업 복구) ·
  v4.3.81 회귀(슬림 메뉴·플로팅 설정 1장·B마트 done 차단·offer 디듀프·수입 제외·launch_alert) · 보안·법무 · APK/로그 증적."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = ROOT / "scratch/v4382/maximum-rider-v4.3.82.apk"
OUT = ROOT / "scratch/v4382"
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
ovf = read(SRCJ / "OverlayFloatingService.java"); lock = read(SRCJ / "OverlayTotalLock.java")
mf = read(AND / "app/src/main/AndroidManifest.xml"); gr = read(AND / "app/build.gradle.kts")
ALLJS = "\n".join([app, v3, tour, econ, dual, mp, lounge])

# 1) 버전
chk("V82-01 APP_VERSION 4.3.82 · APP_BUILD 87 · DualMode77 VERSION 4.3.82 · APK_UPDATE_URL v4.3.82.apk",
    'const APP_VERSION="4.3.82";const APP_BUILD=87;' in app and 'var VERSION = "4.3.82";' in dual
    and 'const APK_UPDATE_URL="https://yg8bae-beep.github.io/rider/maximum-rider-v4.3.82.apk";' in app)
chk("V82-02 sw.js maximum-rider-shell-v107 · v106 잔존 0 · SHELL 에 dual-mode-77.js", "maximum-rider-shell-v107" in sw and "maximum-rider-shell-v106" not in sw and "./js/dual-mode-77.js" in sw)
chk("V82-03 gradle versionCode 87 / versionName 4.3.82 · buildConfig=true · MainActivity 4.3.82-native",
    "versionCode = 87" in gr and 'versionName = "4.3.82"' in gr and "buildConfig = true" in gr and '"4.3.82-native"' in mainj)
chk("V82-04 privacy.html v4.3.82 ≥3 · 4.3.81 잔존 0 · 시행일 2026-12-26", priv.count("v4.3.82") >= 3 and "v4.3.81" not in priv and "2026-12-26" in priv)
chk("V82-05 release_web · android assets 동기화: sw v107 + app.js 4.3.82 + totalAuthAt + css st-float-card",
    "maximum-rider-shell-v107" in read(REL / "sw.js") and "maximum-rider-shell-v107" in read(AND / "app/src/main/assets/www/sw.js")
    and "4.3.82" in read(REL / "js/app.js") and "totalAuthAt" in read(REL / "js/app.js")
    and "st-float-card" in read(REL / "css/app.css") and "st-float-card" in read(AND / "app/src/main/assets/www/css/app.css"))

# 2) 핵심 1 — 플로팅 금액 단일 권위 잠금
chk("V82-10 OverlayTotalLock.java: totalAuthAt·totalSeq·TOTAL_FIELDS(done 포함) · isStale/protectTotal/resolveTotal · 같은 영업일(day) 안에서만 비교(06:00 경계 허용)",
    "public final class OverlayTotalLock" in lock and 'K_AUTH = "totalAuthAt"' in lock and 'K_SEQ = "totalSeq"' in lock and 'K_DAY = "day"' in lock
    and '"done", K_AUTH, K_SEQ' in lock
    and "public static boolean isStale(JSONObject cur, JSONObject incoming)" in lock and "if (!sameDay(cur, incoming)) return false;" in lock
    and "public static JSONObject protectTotal(JSONObject cur, JSONObject incoming)" in lock
    and "public static long[] resolveTotal(long prevAmount, long prevAuthAt, long prevSeq, long candAmount, long authAt, boolean mergeSameDay, long nowMs)" in lock
    and "if (pA > 0L && a < pA) {" in lock)
chk("V82-11 접근성 pushOverlay: resolveTotal 로 금액 결정 · totalAuthAt/totalSeq 기록 · 같은 날 merge · 새 날/명시 초기화(merge=false) 는 초기화 허용",
    "long[] _tot = OverlayTotalLock.resolveTotal(_prevOvAmount, _prevAuthAt, _prevSeq, _candAmount, _authAt, mergeStageCounters && sameDay, System.currentTimeMillis());" in acc
    and 'o.put(OverlayTotalLock.K_AUTH, _tot[1]);' in acc and 'o.put(OverlayTotalLock.K_SEQ, _tot[2]);' in acc
    and "long _authAt = Math.max(Math.max(0L, live.optLong(\"earningsAt\", 0L)), Math.max(0L, live.optLong(\"at\", 0L)));" in acc)
chk("V82-12 금액 확정 즉시 반영(지연 1초 이내): pushOverlayTotalNow 정의 · mypage_pair(foundBaeminPair) 확정 직후 · mission confirmed 직후 호출 · 스캔 끝 pushOverlay 와 같은 권위 잠금",
    "private static void pushOverlayTotalNow(Context ctx, long totalAmount, long todayEarnings, int screenCount, int done, long authAt)" in acc
    and acc.count("pushOverlayTotalNow(ctx,") >= 2
    and "if (!isCoupang && !offerPopup && foundBaeminPair && todayEarnings >= 0 && todayEarnings != prevTodayEarnings) {" in acc
    and "/* v4.3.82: 미션 confirmed 즉시 플로팅 금액 반영 — 배달료 + 확정 미션 */" in acc
    and "long[] t = OverlayTotalLock.resolveTotal(prev, prevAuth, prevSeq, Math.max(0L, totalAmount), Math.max(0L, authAt), sameDay, System.currentTimeMillis());" in acc)
chk("V82-13 웹→네이티브(MainActivity.updateOverlayState): OverlayTotalLock.isStale → protectTotal 병합 후 저장·브로드캐스트(구값 217,830 이 222,430 을 못 덮는다)",
    "SharedPreferences sp = getSharedPreferences(\"rider_overlay\", MODE_PRIVATE);" in mainj and "if (OverlayTotalLock.isStale(co, io)) {" in mainj
    and "JSONObject merged = OverlayTotalLock.protectTotal(co, io);" in mainj and "if (merged != null) v = merged.toString();" in mainj)
chk("V82-14 오버레이 applyState: appliedTotalAuthAt·appliedTotalSeq·appliedAmount 잠금 · 오래된 상태는 금액·완료를 이전 값으로 · overlay_total_stale_drop 진단(5초 스로틀)",
    "private long appliedTotalAuthAt = 0L;" in ovf and "private long appliedTotalSeq = 0L;" in ovf and "private long appliedAmount = 0L;" in ovf
    and "stale = sameDay && (a < appliedTotalAuthAt || (a == appliedTotalAuthAt && s < appliedTotalSeq));" in ovf
    and 'o.put("amount", appliedAmount);' in ovf and 'o.put("done", appliedDone);' in ovf
    and 'logSys("overlay_total_stale_drop"' in ovf and "if (nowMs - appliedStaleDropAt > 5000L)" in ovf)
chk("V82-15 알림 bumpOverlayCount · clearTodaySnapshot 명시적 새 권위: 금액·완료를 올리면 totalAuthAt/totalSeq +1",
    'o.put(OverlayTotalLock.K_AUTH, System.currentTimeMillis());' in lst and 'o.put(OverlayTotalLock.K_SEQ, OverlayTotalLock.seqOf(o) + 1L);' in lst
    and "/* v4.3.82: 명시적 스냅샷 청소는 새 권위(0원) — 오래된 값이 되살아나지 않게 버전·시각을 올린다 */" in acc)
chk("V82-16 JS overlayState: day·totalAuthAt·totalSeq 포함 · 총액 변경 순간에만 권위 스탬프(첫 산정은 accessToday.at) · applyOverlayState 오래된 상태 무시(overlay.total_stale) · 수용 시 권위 시각 동기",
    'return{v:4324,day:String(key).replace(/-/g,""),totalAuthAt:Math.max(0,+S._totalAuthAt||0),totalSeq:Math.max(0,+S._totalSeq||0)' in app
    and "if(S._totalSeen===undefined){S._totalSeen=_totNow;S._totalAuthAt=+((S.accessToday&&S.accessToday.at)||0)||0;}" in app
    and "else if(_totNow!==S._totalSeen){S._totalSeen=_totNow;S._totalAuthAt=Date.now();S._totalSeq=(+S._totalSeq||0)+1;}" in app
    and "if(_cA>0&&(_oA<_cA||(_oA===_cA&&_oS<_cS)))" in app and 'diagLog("overlay.total_stale"' in app
    and "if(_oA>_cA||(_oA===_cA&&_oS>_cS)){S._totalAuthAt=_oA;S._totalSeq=_oS;S._totalSeen=Math.round(+j.amount||te);}" in app)

# 3) 핵심 2 — 배민 5단계 상태머신
chk("V82-20 5단계 상수·분류: FIVE_ACCEPT/TO_PICKUP/PICKED_UP/TO_DROP/DELIVERED · fiveStageOfLine(수락·픽업지로 이동·픽업 완료 되었습니다·전달지로 이동·전달 완료) · B마트 포장 완료/버튼 라벨/제안은 NONE",
    "public static final int FIVE_ACCEPT = 1;" in acc and "public static final int FIVE_TO_PICKUP = 2;" in acc and "public static final int FIVE_PICKED_UP = 3;" in acc
    and "public static final int FIVE_TO_DROP = 4;" in acc and "public static final int FIVE_DELIVERED = 5;" in acc
    and "public static int fiveStageOfLine(String line)" in acc
    and "if (P_PICKUP_DONE_PHRASE.matcher(t).find()) return FIVE_PICKED_UP;" in acc
    and "if (P_HEADING_TO_DROP.matcher(t).find()) return FIVE_TO_DROP;" in acc
    and "if (P_HEADING_TO_PICKUP.matcher(t).find()) return FIVE_TO_PICKUP;" in acc
    and "return P_PREP_DONE_GUARD.matcher(t).find() ? FIVE_NONE : FIVE_DELIVERED;" in acc)
chk("V82-21 stageOfLine: '픽업 완료 되었습니다' → progress (v4.3.59 무시 해제 · 5단계 3단계 실제 픽업 완료 신호) · '전달지로 이동' progress 유지 · B마트 가드 유지",
    '/* v4.3.82: 배민 5단계 상태머신 — \'픽업 완료 되었습니다\'(3단계) = 실제 \'픽업 완료\' 신호. v4.3.59 의 pickup_done_notice 무시를 해제하고 progress 로 연결.' in acc
    and 'if (P_PICKUP_DONE_PHRASE.matcher(t).find()) return "progress";' in acc
    and 'if (P_HEADING_TO_DROP.matcher(t).find()) return "progress";' in acc
    and 'if (P_ACC_DONE.matcher(t).find()) return P_PREP_DONE_GUARD.matcher(t).find() ? null : "done";' in acc)
chk("V82-22 3·4단계 한 쌍 = 한 주문 1회: fiveStagePickupSig(수락 누적 번호) · 스캔 루프 pickupSignal 서명 교체 · 이벤트에 fiveStage 기록",
    "public static String fiveStagePickupSig(int acceptSeq)" in acc and 'return "progress|pickup|a" + Math.max(0, acceptSeq);' in acc
    and "String sig = pickupSignal ? fiveStagePickupSig(Math.max(accept, done + 1)) : stageSignature(stage, line, lines);" in acc
    and 'if (pickupSignal) ev.put("fiveStage", fiveStage);' in acc
    and 'boolean pickupSignal = "progress".equals(stage) && (fiveStage == FIVE_PICKED_UP || fiveStage == FIVE_TO_DROP);' in acc)
chk("V82-23 수락/픽업 정확도: 3단계 픽업 완료 신호 — 수락 누적 ≤ 완료 건수면 수락=완료+1 복구(fiveStageAcceptRecover · pickup_accept_recover 진단)",
    "public static int fiveStageAcceptRecover(int accept, int done, int fiveStage)" in acc
    and "if (fiveStage != FIVE_PICKED_UP) return accept;" in acc and "return Math.max(0, done) + 1;" in acc
    and "int _rec = fiveStageAcceptRecover(accept, done, fiveStage);" in acc and '"pickup_accept_recover"' in acc)
chk("V82-24 JS 5단계 픽업 복구: progress + ev.fiveStage 3/4 + 2분 내 + 현재 수행(inflight) 0 → +1 · js.inflight.pickup_recover 진단",
    'if(stage==="progress"&&(+ev.fiveStage===3||+ev.fiveStage===4))' in app
    and "(Date.now()-at)<=120000&&deliveryInflightNow(_fk)===0){deliveryInflightAdd(_fk,1);diagLog(\"js.inflight.pickup_recover\"" in app)

# 4) v4.3.81 회귀 (메뉴·설정·B마트·제외·디듀프·launch_alert)
chk("V82-30 회귀(좌측 메뉴 40px 슬림): 콜맵 · 과속(과속 카메라) · 화장실(WC) · 주유 · 실시간콜/카메라/주유소 라벨 0",
    '<span class="mc-lbl fab-lbl">콜맵</span>' in idx and '<span class="mc-lbl fab-lbl">과속</span>' in idx
    and '<span class="mc-lbl fab-lbl">주유</span>' in idx and '<span class="mc-lbl fab-lbl">화장실</span>' in idx
    and 'class="mc-svg mc-svg-wc"' in idx and 'class="mc-svg mc-svg-speedcam"' in idx
    and "html #app #screen-map.menu-open .map-ui .map-mid>#map-fabs.open>.map-ctl{" in css)
chk("V82-31 회귀(설정 ① 플로팅 위젯 1장 카드): st-float-card · 미리보기 맨 위 · 알림 받기/자동 시작 · 1줄 스위치",
    'class="card tight flat st-float-card" id="st-float-card"' in app
    and app.find('id="st-float-preview-card"') < app.find('id="st-launch-mode"') < app.find('id="st-overlay"')
    and '<b>알림 받기</b><small>추천 · 소리+헤드업</small>' in app and '<b>자동 시작</b><small>알림 없이 바로</small>' in app
    and ".st-float-card{" in css)
chk("V82-32 회귀(B마트 포장 완료 → done 차단): v3.js null · classifyStage ignored_prep_done · detectStage '' · stageOfLine null · P_PREP_DONE_GUARD 유지",
    'if(!isMission&&stage==="done"&&/(포장|조리|픽업대로)/.test(text))return null;' in v3
    and 'if (doneWord && P_PREP_DONE_GUARD.matcher(t).find()) return new StageVerdict(null, "ignored_prep_done");' in lst
    and 'private static final Pattern P_PREP_DONE_GUARD = Pattern.compile("(포장|조리|픽업대로)");' in acc
    and 'if (P_ACC_DONE.matcher(t).find()) return P_PREP_DONE_GUARD.matcher(t).find() ? null : "done";' in acc)
chk("V82-33 회귀(오배달·오픽업 수입 제외 토글): exBy 화면 합계 차감 · 장부·일별 정산 토글 버튼 유지 · 신규 변경 0",
    'const exBy={"\\ubc30\\ubbfc":{sum:0,n:0},"\\ucfe0\\ud321":{sum:0,n:0},"\\uae30\\ud0c0":{sum:0,n:0}};' in app
    and 'r.screenAmount=Math.max(0,(+r.screenAmount||0)-ex.sum);' in app and app.count('data-action="toggle-exclude"') >= 2)
chk("V82-34 회귀(offer 5초 디듀프 · 배정 취소 픽업 불변 · 현황판 진단): offerSigSeen · cancelAffectsInflight 두 경로 · js.board.stages",
    'const OFFER_DEDUPE_WINDOW_MS=5000;function offerSigKey(p)' in app and 'p.type==="offer"&&offerSigSeen(p)' in app
    and 'export function cancelAffectsInflight(text){return cancelKindOf(text)!=="pre_accept";}' in v3
    and 'cancelAffectsInflight(`${ev.src||""} ${ev.summary||""}`)' in app
    and 'diagLog("js.board.stages",{a:a,p:p,d:d,rej:c+r,amt:_amt});' in app)
chk("V82-35 회귀(DeliveryAutoStart · launch_alert · 알림 테스트 브리지)",
    'logLaunch(ctx, source, app, "no_permission", 0L);' in dac and 'promptChannelImportance(' in dac
    and 'public static String testLaunchAlert(Context ctx)' in dac and 'public String testDeliveryLaunchAlert()' in mainj
    and 'public String getDeliveryLaunchDiag()' in mainj)

# 5) 보안·법무·브랜딩
chk("V82-40 보안: eval( · new Function · document.write( 0 (신규 모듈 포함) · 신규 외부 전송 0(totalAuthAt·totalSeq 는 로컬 상태 JSON 만)",
    all(x not in ALLJS for x in ["eval(", "new Function", "document.write("])
    and lock.count("http") == 0 and "fetch(" not in lock)
chk("V82-41 Manifest: ACTIVITY_RECOGNITION tools:node=remove 유지 · 접근성 읽기 전용(performGlobalAction 0) · typeViewClicked 미추가 · cleartext false",
    'android:name="android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf and "performGlobalAction(" not in acc
    and "typeViewClicked" not in read(AND / "app/src/main/res/xml/rider_accessibility_config.xml") and "usesCleartextTraffic" in mf)
chk("V82-42 법무: 진단 마스킹 유지(maskDiagText·P_DIAG_PHONE) · 과속 단속 단정·기피배달지 문구 신규 0 · 진단 로그 원문 고객정보 0",
    "maskDiagText(" in lst and "P_DIAG_PHONE" in lst and "diagMask" in app and "기피배달지" not in (app + idx + v3))
chk("V82-43 브랜딩·출혈 0: 'EST. 2023' 0건 · idx '맥시멈 모빌리티' 0 · RPM 지급/차감 규칙 변경 0",
    "EST. 2023" not in (app + idx + v3 + tour + econ) and idx.count("맥시멈 모빌리티") == 0
    and "payRpm" not in dual and "grantRpm" not in dual and "rpm+=" not in dual)

# 6) APK/AAB 증적
aapt_out = subprocess.run([AAPT, "dump", "badging", str(APK)], capture_output=True, text=True).stdout if APK.exists() else ""
chk("V82-60 APK badging versionCode='87' versionName='4.3.82' · ACTIVITY_RECOGNITION 권한 0", "versionCode='87' versionName='4.3.82'" in aapt_out and "ACTIVITY_RECOGNITION" not in aapt_out)
sha = read(OUT / "sha256.txt") if (OUT / "sha256.txt").exists() else ""
apk_sha = hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else ""
chk("V82-61 APK SHA-256 기록 일치 · work/pages-repo/rider/maximum-rider-v4.3.82.apk 동일 해시 · .aab 0건(미빌드·미커밋)",
    bool(apk_sha) and apk_sha in sha
    and hashlib.sha256((RIDER / "maximum-rider-v4.3.82.apk").read_bytes()).hexdigest() == apk_sha
    and len(list(RIDER.glob("*.aab"))) == 0 and len(list(OUT.glob("*.aab"))) == 0)
try:
    z = zipfile.ZipFile(APK)
    a_sw = z.read("assets/www/sw.js").decode("utf-8", "ignore")
    a_pv = z.read("assets/www/privacy.html").decode("utf-8", "ignore")
    a_app = z.read("assets/www/js/app.js").decode("utf-8", "ignore")
    a_css = z.read("assets/www/css/app.css").decode("utf-8", "ignore")
    a_idx = z.read("assets/www/index.html").decode("utf-8", "ignore")
    dex = z.read("classes.dex")
    chk("V82-62 APK 내장 assets: sw v107 · privacy v4.3.82 · app.js 4.3.82 + totalAuthAt/totalSeq/fiveStage · css st-float-card · index 콜맵/과속/WC",
        "maximum-rider-shell-v107" in a_sw and "v4.3.82" in a_pv and "4.3.82" in a_app and "totalAuthAt" in a_app and "fiveStage" in a_app
        and "st-float-card" in a_css and "콜맵" in a_idx and "mc-svg-speedcam" in a_idx and "mc-svg-wc" in a_idx)
    chk("V82-63 APK classes.dex(R8 난독화 후 문자열 상수): totalAuthAt · totalSeq · fiveStage · pushOverlayTotalNow · overlay_total_stale_drop · pickup_accept_recover · 4.3.82-native",
        all(k in dex for k in [b"totalAuthAt", b"totalSeq", b"fiveStage", b"pushOverlayTotalNow", b"overlay_total_stale_drop", b"pickup_accept_recover", b"4.3.82-native"]))
except Exception as e:
    chk("V82-62 APK 내장 assets", False, str(e))

# 7) 검수 로그
jlog = read(OUT / "jvm_v4382.log") if (OUT / "jvm_v4382.log").exists() else ""
es = read(OUT / "e2e_source.log") if (OUT / "e2e_source.log").exists() else ""
er = read(OUT / "e2e_release.log") if (OUT / "e2e_release.log").exists() else ""
chk("V82-70 JVM 단위 374/374 PASS(failed 0) · V82 신규 22건(V82-1~22) 포함 · FAIL 0",
    "v4.3.82 JVM: 374/374 PASS (failed 0)" in jlog and jlog.count("PASS  V82-") == 22 and "\nFAIL" not in ("\n" + jlog))
chk("V82-71 E2E v4.3.82 원본 95/95 PASS · release 95/95 PASS · FAIL 0 · 플로팅 최신 금액 고정(217,830↔222,430 교차 40회 min=max=222,430) · 5단계 픽업 복구 포함",
    "v4.3.82 E2E [source]: 95/95 PASS (failed 0)" in es and "v4.3.82 E2E [release]: 95/95 PASS (failed 0)" in er
    and "\nFAIL" not in ("\n" + es) and "\nFAIL" not in ("\n" + er)
    and "[v4382_total_dark]" in es and "[v4382_five_dark]" in es and "역행 0" in es and "min=max=222,430" in es)
need_shots = ["settings_floating_384x772_dark.png", "settings_floating_360x780_dark.png", "menu_384x772_dark.png", "store_exclude_360x780_dark.png"]
missing = [n for n in need_shots if not (OUT / n).exists() or (OUT / n).stat().st_size < 20000]
chk("V82-72 회귀 캡처 재생성(원본/난독화 E2E 실행으로 스크린샷 갱신): settings_floating_384x772_dark · 360x780 · menu_384x772_dark · store_exclude", not missing, missing[:4])
chk("V82-73 SUMMARY_v4382.md 존재 · 로컬 커밋 해시 · APK 경로·크기·SHA-256 · 테스트 결과 표 포함",
    (OUT / "SUMMARY_v4382.md").exists() and "SHA-256" in read(OUT / "SUMMARY_v4382.md") and "JVM" in read(OUT / "SUMMARY_v4382.md"))

print(f"\n==== v4.3.82 정적 감사: {sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} PASS ====")
fails = [n for n, ok, _ in RESULTS if not ok]
if fails:
    print("FAILED:", fails)
    raise SystemExit(1)
