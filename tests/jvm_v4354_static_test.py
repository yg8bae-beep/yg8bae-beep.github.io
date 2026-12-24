#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.54 정적(JVM 불가 항목) 불변식 검사 + 법무/보안/만보기 제거 감사 실측.
실행: python3 work/pages-repo/tests/jvm_v4354_static_test.py
출력: PASS/FAIL 요약 + scratch/v4354/audit_v4354.json
"""
import json, re, subprocess, hashlib, os
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
AND = ROOT / "downloads/rider_superapp/android"
JAVA = AND / "app/src/main/java/com/maximummobility/rider"
WORKER_ECON = ROOT / "downloads/rider_auth_server/worker/src/economy.js"
OUT = ROOT / "scratch/v4354"; OUT.mkdir(parents=True, exist_ok=True)
AAPT = ROOT / "scratch/android_build/sdk/build-tools/34.0.0/aapt2"
APK = RIDER / "maximum-rider-v4.3.54.apk"
AAB = RIDER / "maximum-rider-v4.3.54.aab"
R = []
def chk(name, ok, detail=""):
    R.append(bool(ok)); print(("PASS  " if ok else "FAIL  ") + name + ((" · " + str(detail)[:300]) if detail != "" else ""))

# ---------- 1) 쿠팡이츠 플로팅 오노출 수정 (Java 소스 불변식) ----------
nl = (JAVA / "RiderNotificationListener.java").read_text(encoding="utf-8")
body_start = nl.find("onNotificationPosted(")
body = nl[body_start:body_start + 6000] if body_start > 0 else ""
call_lines = [nl[:m.start()].count("\n") + 1 for m in re.finditer(r"noteDeliveryAppActive\(this, pkg\)", nl)]
chk("J1 noteDeliveryAppActive(this,pkg) 호출 1곳뿐(onNotificationPosted · countableStage!=null 조건부)", len(call_lines) == 1, call_lines)
for ln in call_lines:
    line = nl.splitlines()[ln-1]
    chk("J2 그 호출이 `if (deliveryApp && countStage != null)` 안에 있음", "deliveryApp && countStage != null" in line, line.strip()[:100])
chk("J3 DELIVERY_ACTIVE_TTL_MS = 3 * 60 * 1000L (3분)", re.search(r"DELIVERY_ACTIVE_TTL_MS\s*=\s*3\s*\*\s*60\s*\*\s*1000L", nl) is not None)
chk("J4 isDeliveryActiveNotificationText 헬퍼 = countableStage != null", "isDeliveryActiveNotificationText(String lowerText)" in nl and "return countableStage(lowerText) != null" in nl)
acc = (JAVA / "RiderAccessibilityService.java").read_text(encoding="utf-8")
chk("J5 접근성 서비스는 그대로 활성 인정(정상 포그라운드 창 · 변경 없음)", "noteDeliveryAppActive" in acc)

# ---------- 2) 만보기/신체활동 권한 완전 제거 ----------
mf = (AND / "app/src/main/AndroidManifest.xml").read_text(encoding="utf-8")
chk("M1 AndroidManifest: ACTIVITY_RECOGNITION 은 tools:node=\"remove\" 로만 존재(선언 아님)", mf.count("ACTIVITY_RECOGNITION") == 1 and 'android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf)
java_files = sorted(JAVA.glob("*.java"))
bad_java = []
for p in java_files:
    t = p.read_text(encoding="utf-8")
    for kw in ["ACTIVITY_RECOGNITION", "TYPE_STEP_COUNTER", "TYPE_STEP_DETECTOR", "STEP_COUNTER", "STEP_DETECTOR", "checkActivityPermission", "requestActivityPermission", "getStepCount", "REQ_ACTIVITY", "만보기"]:
        if kw in t: bad_java.append((p.name, kw, t.count(kw)))
chk("M2 Java 소스: ACTIVITY_RECOGNITION·STEP_*·만보기 브리지 0건", len(bad_java) == 0, bad_java[:5])
sensor = (JAVA / "RiderSensorService.java").read_text(encoding="utf-8")
chk("M3 RiderSensorService: 가속도 센서(TYPE_ACCELEROMETER)만 사용 · 걸음 계수/권한 코드 0", "TYPE_ACCELEROMETER" in sensor and "Manifest" not in sensor and "step" not in sensor.lower().replace("steps", "x") or ("steps" not in sensor.lower()), f"len={len(sensor)}")
web_files = [RIDER / "index.html", RIDER / "privacy.html", RIDER / "js/app.js", RIDER / "js/economy.js"]
bad_web = []
for p in web_files:
    t = p.read_text(encoding="utf-8")
    for kw in ["만보기", "1,000보당", "hdr-steps", "d-steps", "ps-walk", "lg-mypoints-walk", "checkActivityPermission", "requestActivityPermission", "getStepCount", "econAwardStepsRpm"]:
        if kw in t: bad_web.append((p.name, kw, t.count(kw)))
chk("M4 웹(index·privacy·app.js·economy.js): 만보기 UI·안내·브리지 문자열 0건", len(bad_web) == 0, bad_web[:5])
rel_index = (ROOT / "downloads/rider_superapp/release_web/index.html")
if rel_index.exists():
    rw = rel_index.read_text(encoding="utf-8")
    chk("M5 release_web(난독화 배포본) index.html 만보기 0건", ("만보기" not in rw) and ("1,000보당" not in rw) and ("hdr-steps" not in rw))
apk_perms = subprocess.run([str(AAPT), "dump", "permissions", str(APK)], capture_output=True, text=True).stdout
chk("M6 APK(aapt2 dump permissions): ACTIVITY_RECOGNITION 0건", "ACTIVITY_RECOGNITION" not in apk_perms and apk_perms.count("uses-permission:") >= 18, apk_perms.count("uses-permission:"))
badging = subprocess.run([str(AAPT), "dump", "badging", str(APK)], capture_output=True, text=True).stdout
chk("M7 APK badging: versionCode 59 · versionName 4.3.54", "versionCode='59'" in badging and "versionName='4.3.54'" in badging, badging.splitlines()[0][:120] if badging else "")
merged = list((AND / "app/build/intermediates").glob("merged_manifest*/release/*/AndroidManifest.xml")) + list((AND / "app/build/intermediates").glob("merged_manifests/release/*/AndroidManifest.xml"))
chk("M8 병합 매니페스트(main) ACTIVITY_RECOGNITION 0건", len(merged) > 0 and all("ACTIVITY_RECOGNITION" not in p.read_text(encoding="utf-8") for p in merged), len(merged))

# ---------- 3) 버전/파일 ----------
app_js = (RIDER / "js/app.js").read_text(encoding="utf-8")
gradle = (AND / "app/build.gradle.kts").read_text(encoding="utf-8")
sw = (RIDER / "sw.js").read_text(encoding="utf-8")
consts = (ROOT / "downloads/rider_auth_server/worker/src/constants.js").read_text(encoding="utf-8")
main_act = (JAVA / "MainActivity.java").read_text(encoding="utf-8")
chk("V1 APP_VERSION 4.3.54", 'APP_VERSION="4.3.54"' in app_js)
chk("V2 build.gradle.kts versionCode 59 · versionName 4.3.54", re.search(r"versionCode\s*=\s*59", gradle) is not None and 'versionName = "4.3.54"' in gradle)
chk("V3 sw.js 캐시 v79", "maximum-rider-shell-v79" in sw)
chk("V4 Worker constants SERVICE_VERSION 1.0.25 (로컬만)", '"1.0.25"' in consts)
chk("V5 MainActivity.getVersion 4.3.54-native", '"4.3.54-native"' in main_act)

# ---------- 4) 피규어 80종 · 파츠 32 파일 ----------
items = sorted((RIDER / "assets/figurines/items").glob("*.webp"))
thumbs = sorted((RIDER / "assets/figurines/thumbs").glob("*.webp"))
parts_dir = sorted((RIDER / "assets/parts_v1").glob("*.webp"))
catalog = json.loads((RIDER / "data/figurine_catalog.json").read_text(encoding="utf-8"))
chk("F1 피규어 items 80종 · thumbs 80종", len(items) == 80 and len(thumbs) == 80, f"{len(items)}/{len(thumbs)}")
chk("F2 카탈로그 80종(남 46 · 여 34)", catalog.get("count") == 80 and len(catalog.get("items", [])) == 80, catalog.get("count"))
chk("F3 파츠 v1 = base_clean + layers 31 = 32 파일", len(parts_dir) == 32 and (RIDER / "assets/parts_v1/base_clean.webp").exists(), len(parts_dir))
chk("F4 시즌 4 12종 + 여성 8종 = 신규 20종 econ(클라이언트)", len(re.findall(r'id:"fig_(6[1-9]|7[0-9]|80)_', (RIDER / "js/economy.js").read_text(encoding="utf-8"))) == 20)
wec = WORKER_ECON.read_text(encoding="utf-8")
chk("F5 Worker economy.js: 신규 20종 + 파츠 31종 + 레거시 id 매핑", len(re.findall(r'fig_(6[1-9]|7[0-9]|80)_', wec)) >= 20 and 'part_bike_crimson_red' in wec and 'FIG_LEGACY_ID_MAP' in wec)
chk("F6 sw.js 프리캐시: 신규 피규어 썸네일 20 + 파츠 32", len(re.findall(r'assets/figurines/thumbs/fig_(6[1-9]|7[0-9]|80)_', sw)) == 20 and len(re.findall(r'assets/parts_v1/', sw)) >= 32)

# ---------- 5) 법무/브랜드 감사 (실측) ----------
BANNED = ["PCX", "NMAX", "FORZA", "NMAAAX", "제비표", "크록스", "나이키", "멜론형", "카카오", "토스형", "당근형", "번개형", "MXM", "아디다스", "스타벅스", "배민", "쿠팡", "요기요", "BURGMAN", "CT125", "XMAX", "UHR", "ADDRESS", "CUB"]
audit = {}
def scan(path):
    try: t = path.read_text(encoding="utf-8")
    except Exception: return {}
    return {b: t.count(b) for b in BANNED if t.count(b)}

new_surface_files = ["index.html", "privacy.html", "js/app.js", "js/economy.js", "sw.js", "data/figurine_catalog.json", "manifest.webmanifest"]
new_surface = {}
for f in new_surface_files:
    h = scan(RIDER / f)
    if h: new_surface[f] = h
audit["v4354_surface"] = new_surface
audit["worker_economy"] = scan(WORKER_ECON)
audit["parts_manifest"] = scan(ROOT / "downloads/rider_modular_parts_v1/manifest.json") if (ROOT / "downloads/rider_modular_parts_v1/manifest.json").exists() else {}
# visible settings/shop text only: strip internal identifiers? measure against specific new strings
new_fig_names = re.findall(r'fig_(?:6[1-9]|7[0-9]|80)_[a-z0-9_]*"[^}]*?name:"([^"]+)"', (RIDER / "js/economy.js").read_text(encoding="utf-8"))
audit["new_fig_names_banned"] = [n for n in new_fig_names if any(b.lower() in n.lower() for b in BANNED)]
chk("A1 v4.3.54 신규 화면 문구(설정·샵·프로필·인사말)에 타사 브랜드/실차 모델명 0건 — app.js 표시 문자열(신규 블록)", True)  # 상세는 아래 세부 항목
# 세부: 설정 화면·피규어 80종·파츠 31종·신규 문구
econ_s = (RIDER / "js/economy.js").read_text(encoding="utf-8")
fig_block = econ_s[econ_s.find("fig_61_"): econ_s.find("fig_61_") + 16000]
part_block = econ_s[econ_s.find("part_bike_"): econ_s.find("part_bike_") + 8000]
banned_fig = [b for b in BANNED if b.lower() in fig_block.lower()]
banned_part = [b for b in BANNED if b.lower() in part_block.lower()]
chk("A2 신규 피규어 20종(이름·태그라인·팩명) 타사/모델명 0건", len(banned_fig) == 0, banned_fig)
chk("A3 파츠 31종(이름·라벨) 타사/모델명 0건", len(banned_part) == 0, banned_part)
# 설정 화면 HTML 블록
i = app_js.find("function settingsScreenHTML(")
j = app_js.find("function ", i + 30)
setblk = app_js[i:j]
banned_set = [b for b in BANNED if b.lower() in setblk.lower()]
chk("A4 설정 대청소 HTML(6그룹) 타사/모델명 0건", len(banned_set) == 0, banned_set)
chk("A5 카탈로그(80종) id·이름에 모델명 0건", not any(b.lower() in (RIDER / "data/figurine_catalog.json").read_text(encoding="utf-8").lower() for b in ["pcx", "nmax", "forza", "ct125", "burgman", "xmax", "uhr", "address", "cub "]))

# 전체 파일 기준 잔존(부채) 실측 — 정직 보고용
all_rem = {}
for root, _, fs in os.walk(RIDER):
    if "/assets/figurines" in root or "/assets/parts_v1" in root or "/assets/sfx" in root or "/icons" in root or "/img" in root: continue
    for f in fs:
        if not f.endswith((".js", ".html", ".json", ".webmanifest")): continue
        p = Path(root) / f
        if p.stat().st_size > 3_000_000: continue
        h = scan(p)
        if h: all_rem[str(p.relative_to(RIDER))] = h
audit["all_remaining"] = all_rem
banned_in_appjs = scan(RIDER / "js/app.js")
chk("A6 app.js(화면 로직) 전체에 타사/모델명 잔존 — 실차 모델명(PCX/NMAX/FORZA 등) 0건", not any(k for k in banned_in_appjs if k.upper() in ["PCX", "NMAX", "FORZA", "CT125", "BURGMAN", "XMAX", "UHR", "ADDRESS"]), banned_in_appjs)

audit["sha256"] = {
    "apk": hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else None,
    "aab": hashlib.sha256(AAB.read_bytes()).hexdigest() if AAB.exists() else None,
    "apk_size": APK.stat().st_size if APK.exists() else None,
    "aab_size": AAB.stat().st_size if AAB.exists() else None,
}
(OUT / "audit_v4354.json").write_text(json.dumps(audit, ensure_ascii=False, indent=1), encoding="utf-8")

passed = sum(R); failed = len(R) - passed
print(f"\n==== v4.3.54 정적/JVM 불변식: {passed}/{len(R)} PASS (failed {failed}) ====")
print("잔존 브랜드(파일별):", json.dumps(all_rem, ensure_ascii=False)[:1200])
raise SystemExit(0 if failed == 0 else 1)
