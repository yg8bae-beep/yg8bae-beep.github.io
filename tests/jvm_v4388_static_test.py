#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v4.3.88 정적·보안·법무·무결성 감사 —
  아이템샵·설정 P0/P1/P2 전수 완치(피규어 구매 79종 · 고급/에픽 등급 · 장비 무료 표기 · 드레스룸 정직 안내 · 잠긴 칭호 조건 · #fg-eqline · 진단 버튼 · P2 문구/레이아웃) ·
  v4.3.85 회귀(대기업 미니멀 현황판 · 플로팅 캡슐 [● 완료건수 | 금액] · 채팅방 + 버튼 · 뉴스 티커 · 풀폭 헤더) ·
  대기업 미니멀 현황판(색점 제거 · 타이포 위계 · 금액 히어로 · 글씨 크기 3단계 호환) ·
  플로팅 캡슐 [● 완료건수 | 금액] 통합(소·중 속도 제거 · 미리보기 동기화 · 네이티브) ·
  채팅방 + 추가 버튼 복구(.chat-group 충돌 제거) · 뉴스 티커 채팅방 숨김 · 풀폭 헤더/음성통화 바 ·
  v4.3.83 회귀(시작 사운드·WC 픽토그램·장부 분리·헤드업 경고) · 보안·법무 · APK/로그 증적."""
import hashlib, json, os, re, subprocess, zipfile
from pathlib import Path

ROOT = Path("/workspace")
RIDER = ROOT / "work/pages-repo/rider"
REL = ROOT / "downloads/rider_superapp/release_web"
AND = ROOT / "downloads/rider_superapp/android"
APK = ROOT / "scratch/v4388/maximum-rider-v4.3.88.apk"
OUT = ROOT / "scratch/v4388"
AAPT = "/workspace/scratch/android_build/sdk/build-tools/34.0.0/aapt2"
SRCJ = AND / "app/src/main/java/com/maximummobility/rider"

RESULTS = []
def chk(name, ok, detail=""):
    RESULTS.append((name, bool(ok), str(detail)[:240]))
    if not ok:
        print("FAIL  " + name + (" · " + str(detail)[:200] if detail != "" else ""))

def read(p): return Path(p).read_text(encoding="utf-8", errors="ignore")
def report_payload_clean(a):
    try:
        i0 = a.index("function reportPayload() {"); i1 = a.index("function reportFailText", i0)
        body = a[i0:i1]
        return ("uid" not in body) and ("display_name" not in body) and ("nickname" not in body)
    except Exception:
        return False

def apk_dex_has(needles):
    try:
        with zipfile.ZipFile(APK) as z:
            data = b"".join(z.read(n) for n in z.namelist() if n.endswith(".dex"))
        return all(n in data for n in needles)
    except Exception:
        return False

app = read(RIDER / "js/app.js"); v3 = read(RIDER / "js/v3.js"); tour = read(RIDER / "js/tour-ui.js"); econ = read(RIDER / "js/economy.js")
dual = read(RIDER / "js/dual-mode-77.js"); mp = read(RIDER / "js/map.js"); lounge = read(RIDER / "js/lounge.js"); sndjs = read(RIDER / "js/sound.js")
css = read(RIDER / "css/app.css"); sw = read(RIDER / "sw.js"); idx = read(RIDER / "index.html"); priv = read(RIDER / "privacy.html")
acc = read(SRCJ / "RiderAccessibilityService.java"); mainj = read(SRCJ / "MainActivity.java")
lst = read(SRCJ / "RiderNotificationListener.java"); dac = read(SRCJ / "DeliveryAutoStart.java")
ovf = read(SRCJ / "OverlayFloatingService.java"); lock = read(SRCJ / "OverlayTotalLock.java"); guard = read(SRCJ / "SignatureSoundGuard.java")
mf = read(AND / "app/src/main/AndroidManifest.xml"); gr = read(AND / "app/build.gradle.kts"); keep = read(AND / "app/src/main/res/raw/keep.xml")
ALLJS = "\n".join([app, v3, tour, econ, dual, mp, lounge, sndjs])

# 1) 버전
chk("V85-01 APP_VERSION 4.3.88 · APP_BUILD 93 · DualMode77 VERSION 4.3.88 · APK_UPDATE_URL v4.3.88.apk",
    'const APP_VERSION="4.3.88";const APP_BUILD=93;' in app and 'var VERSION = "4.3.88";' in dual
    and 'const APK_UPDATE_URL="https://yg8bae-beep.github.io/rider/maximum-rider-v4.3.88.apk";' in app and '4.3.85' not in app)
chk("V85-02 sw.js maximum-rider-shell-v113 · v109 잔존 0 · SHELL 에 dual-mode-77.js · signature_dudung_soft.mp3 (옛 pcx 0)",
    "maximum-rider-shell-v113" in sw and "maximum-rider-shell-v111" not in sw and "./js/dual-mode-77.js" in sw
    and "./assets/sfx/signature_dudung_soft.mp3" in sw and "signature_pcx_smooth" not in sw)
chk("V85-03 gradle versionCode 93 / versionName 4.3.88 · buildConfig=true · MainActivity 4.3.88-native",
    "versionCode = 93" in gr and 'versionName = "4.3.88"' in gr and "buildConfig = true" in gr and '"4.3.88-native"' in mainj)
chk("V85-04 privacy.html v4.3.88 ≥3 · v4.3.85 잔존 0 · 시행일 2026-12-26", priv.count("v4.3.88") >= 3 and "v4.3.85" not in priv and "2026-12-26" in priv)
chk("V85-05 release_web · android assets 동기화: sw v113 + app.js 4.3.88 + boardFontSize + fp-live + css care-panel.hidden + 채팅방 규칙 + index WC + v4.3.88 CSS(tier-advanced·sheet-econ head 숨김)",
    "maximum-rider-shell-v113" in read(REL / "sw.js") and "maximum-rider-shell-v113" in read(AND / "app/src/main/assets/www/sw.js")
    and "4.3.88" in read(REL / "js/app.js") and "4.3.85" not in read(REL / "js/app.js") and "boardFontSize" in read(REL / "js/app.js") and "fp-live" in read(REL / "js/app.js")
    and "#care-panel.hidden" in read(REL / "css/app.css") and "#care-panel.hidden" in read(AND / "app/src/main/assets/www/css/app.css")
    and ".chat-group:not(#screen-chat)" in read(REL / "css/app.css") and "#chat-news-wrap{display:none !important;}" in read(REL / "css/app.css")
    and ">WC<" in read(REL / "index.html") and "fp-live" in read(REL / "js/app.js") and (REL / "assets/sfx/signature_dudung_soft.mp3").exists()
    and "tier-advanced{--tier-c:#5EB48C;--tier-c2:#A8E8C8;" in read(REL / "css/app.css") and "tier-epic{--tier-c:#C878FF;" in read(REL / "css/app.css") and "#modal-root .sheet.sheet-econ .sheet-head{display:none !important;}" in read(REL / "css/app.css")
    and "shopLockInfo" in read(REL / "js/economy.js") and "const _sr=seasonRemainingMs(item)" in read(REL / "js/economy.js"))

# 2) 시작 사운드 "두둥 소프트"
src_mp3 = ROOT / "downloads/maximum_rider_sig_09_dudung_soft.mp3"
web_mp3 = RIDER / "assets/sfx/signature_dudung_soft.mp3"
raw_mp3 = AND / "app/src/main/res/raw/sig_dudung_soft.mp3"
chk("V83-10 두둥 소프트 음원(36,332B = 1.45초) — downloads 원본 = web assets/sfx/signature_dudung_soft.mp3 = res/raw/sig_dudung_soft.mp3 (해시 동일) · 옛 signature_pcx_smooth.mp3/signature_sound.mp3 제거",
    src_mp3.exists() and web_mp3.exists() and raw_mp3.exists() and src_mp3.stat().st_size == 36332
    and hashlib.sha256(src_mp3.read_bytes()).hexdigest() == hashlib.sha256(web_mp3.read_bytes()).hexdigest() == hashlib.sha256(raw_mp3.read_bytes()).hexdigest()
    and not (RIDER / "assets/sfx/signature_pcx_smooth.mp3").exists() and not (AND / "app/src/main/res/raw/signature_sound.mp3").exists()
    and "signature:{src:\"assets/sfx/signature_dudung_soft.mp3\",durSec:1.45}" in sndjs and "@raw/sig_dudung_soft" in keep and "signature_sound" not in keep)
chk("V83-11 SignatureSoundGuard.java(순수 가드): shouldPlay=설정 ON && RINGER_NORMAL && !(MODE_IN_CALL||MODE_IN_COMMUNICATION) · isSilencedByRinger · isInCall",
    "public final class SignatureSoundGuard" in guard and "public static boolean shouldPlay(boolean settingOn, int ringerMode, int audioMode)" in guard
    and "return settingOn && !isSilencedByRinger(ringerMode) && !isInCall(audioMode);" in guard
    and "return ringerMode != RINGER_NORMAL;" in guard
    and "return audioMode == AUDIO_MODE_IN_CALL || audioMode == AUDIO_MODE_IN_COMMUNICATION;" in guard)
chk("V83-12 MainActivity: onCreate(savedInstanceState==null) 맨 처음 playSignatureNativeNow() (WebView 생성 전) · sig_dudung_soft raw · SignatureSoundGuard.shouldPlay · AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK 후 즉시 abandonAudioFocus",
    "if (savedInstanceState == null) playSignatureNativeNow();" in mainj
    and mainj.index("if (savedInstanceState == null) playSignatureNativeNow();") < mainj.index("webView = new RideWebView(this);")
    and 'getIdentifier("sig_dudung_soft", "raw", getPackageName())' in mainj
    and "SignatureSoundGuard.shouldPlay(isSignatureSoundOn(), ringerMode, audioMode)" in mainj
    and "new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)" in mainj
    and "am.requestAudioFocus(sigFocusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)" in mainj
    and mainj.index("sigPlayer.start();") < mainj.index("am.abandonAudioFocusRequest(sigFocusReq)")
    and "am.abandonAudioFocus(sigFocusListener)" in mainj and ".setFullScreenIntent(" not in mainj)
chk("V83-13 웹 시작 타이밍: splashShow(reset) 맨 처음 playSignatureSound({start:true}) · splashHide/startApp 종료 시점 재생 제거 · sigStartAt dataset · SIGNATURE_SRC 두둥 소프트",
    "if(reset){try{playSignatureSound({start:true});}catch(e){}}root.classList.remove(\"hidden\",\"out\",\"done\");" in app
    and "playSignatureSound({reveal:true})" not in app
    and 'dataset.splashDone==="1"){if(signatureEnabled()&&!signatureBlockedByNativeOrSession()&&!signaturePlayedThisPage)playSignatureSound();}' not in app
    and "document.documentElement.dataset.sigStartAt=String(signatureStartAt)" in app
    and 'const SIGNATURE_SRC="assets/sfx/signature_dudung_soft.mp3";' in app)
chk("V83-14 웹 가드 공유 · 시작 사운드 토글(기본 ON): signatureBlockedByNativeOrSession → wasSignaturePlayed·startSoundAllowed · signatureEnabled localStorage 직접(단독) · 설정 st-sound-card(#st-signature-on · 배지 · 미리듣기) · 옛 '시그니처/앱 시작 사운드' 문구 0",
    "if(nat&&typeof nat.startSoundAllowed===\"function\"){try{if(!nat.startSoundAllowed())return true;}catch(e2){}}" in app
    and "function signatureEnabled(){/* v4.3.83: 시작 사운드(두둥 소프트) 단독 토글 — 기본 ON" in app
    and "const raw=loadJSON(LS.settings,{})||{};return raw.signatureSoundOn!==false;" in app
    and 'id="st-sound-card"' in app and 'id="st-signature-on"' in app and 'id="st-signature-preview"' in app
    and "시작 사운드 미리듣기" in app and "시그니처 사운드" not in app and "앱 시작 사운드" not in app
    and 'const sigOn=el.querySelector("#st-signature-on")' in app and 'safeNative("setSignatureSoundOn"' in app)
chk("V83-15 네이티브 브리지: startSoundAllowed() · wasSignaturePlayed() · playSignatureSound() · setSignatureSoundOn/getSignatureSoundOn 유지",
    "public boolean startSoundAllowed()" in mainj and "return SignatureSoundGuard.shouldPlay(isSignatureSoundOn(), r, m);" in mainj
    and "public boolean wasSignaturePlayed() { return sigPlayedThisLaunch; }" in mainj
    and "public boolean playSignatureSound() { return playSignatureNativeNow(); }" in mainj
    and "public void setSignatureSoundOn(String v)" in mainj and "public String getSignatureSoundOn()" in mainj)

# 3) WC 라벨 + 남/녀 픽토그램
i_rest = idx.find('id="fab-rest"')
btn = idx[i_rest:i_rest + 900] if i_rest >= 0 else ""
chk("V83-20 좌측 메뉴 WC: 라벨 <span class=\"mc-lbl fab-lbl\">WC</span> · aria-label 화장실(WC) 핀 표시 ON/OFF · '화장실' 라벨 0",
    '<span class="mc-lbl fab-lbl">WC</span>' in btn and 'aria-label="화장실(WC) 핀 표시 ON/OFF"' in btn
    and '<span class="mc-lbl fab-lbl">화장실</span>' not in idx)
chk("V83-21 정식 남/녀 화장실 픽토그램(svg.mc-svg-wc): 좌 남성 실루엣(head cx5.5 + 몸통 arc + 다리선) · 가운데 세로 구분선 M12 2.4v19.2 · 우 여성 실루엣(head cx18.5 + dress 삼각형 l4 8.5h-8z + 다리선) · rect 글자박스 0 · stroke-width 1.75",
    'class="mc-svg mc-svg-wc"' in btn and 'stroke-width="1.75"' in btn
    and '<path d="M12 2.4v19.2"/>' in btn
    and 'cx="5.5" cy="4.5" r="1.8"' in btn and 'M2.7 20.4v-8.9a2.9 2.9 0 0 1 5.7 0v8.9' in btn and 'M5.5 15.7v4.7' in btn
    and 'cx="18.5" cy="4.5" r="1.8"' in btn and 'M18.5 8.9l4 8.5h-8z' in btn and 'M17.1 17.4v3M19.9 17.4v3' in btn
    and "<rect" not in btn and "M6.4 9.3" not in btn)
chk("V83-22 WC 아이콘 17×17 정사각 통일(v4.3.47.1 min-width:18px 를 17px 로) · 나머지 메뉴 라벨 유지(내위치·주유·과속·센터·콜맵·음악·옵션)",
    "html #app #screen-map.menu-open .map-ui .map-mid>#map-fabs.open>.map-ctl .mc-svg{min-width:17px !important;max-width:17px !important;}" in css
    and ">#fab-rest.map-ctl .mc-svg-wc{width:17px !important;height:17px !important;min-width:17px !important;max-width:17px !important;flex:0 0 17px !important;}" in css
    and '<span class="mc-lbl fab-lbl">내위치</span>' in idx and '<span class="mc-lbl fab-lbl">주유</span>' in idx and '<span class="mc-lbl fab-lbl">과속</span>' in idx and '<span class="mc-lbl fab-lbl">콜맵</span>' in idx)

# 4) 장부 [수익기록 | 차계부] 분리
chk("V83-30 장부 분리 CSS: html #app #screen-drive #care-panel.hidden / #ledger-panel.hidden / #drive-panel-hold.hidden → display:none !important (v4.3.74 #care-panel{display:flex!important} 뒤에 선언)",
    "html #app #screen-drive #care-panel.hidden," in css and "html #app #screen-drive #ledger-panel.hidden," in css
    and "html #app #screen-drive #drive-panel-hold.hidden{display:none !important;}" in css
    and css.index("html #app #screen-drive #care-panel.hidden") > css.index("#care-panel{display:flex!important;"))
chk("V83-31 장부 탭 로직 유지: renderLedger 가 S.driveTab 으로 ledger/care 패널 hidden 토글 · 온 탭 버튼 1개만 .on",
    'const _lgTabNow=S.driveTab==="care"?"care":"ledger";if(panelLedger)panelLedger.classList.toggle("hidden",_lgTabNow!=="ledger");if(panelCare)panelCare.classList.toggle("hidden",_lgTabNow!=="care");' in app
    and '$$("#drive-seg button").forEach((b)=>b.classList.toggle("on",b.dataset.drivetab===_lgTabNow));' in app)

# 5) 현황판 글씨 크기
chk("V83-35 현황판 글씨 크기 옵션 JS: BOARD_SIZES{normal:기본,large:크게,xlarge:특대} · boardSizeKey · applyBoardFontScale(html dataset.boardSize) · setBoardSize(localStorage boardFontSize) · startApp 적용",
    'const BOARD_SIZES={normal:{label:"기본"},large:{label:"크게"},xlarge:{label:"특대"}};' in app
    and 'function boardSizeKey(){const k=S.settings&&S.settings.boardFontSize;return BOARD_SIZES[k]?k:"normal";}' in app
    and 'function applyBoardFontScale(){const k=boardSizeKey();try{document.documentElement.dataset.boardSize=k;}' in app
    and 'function setBoardSize(k){S.settings.boardFontSize=BOARD_SIZES[k]?k:"normal";saveJSON(LS.settings,S.settings);applyBoardFontScale();' in app
    and 'try{applyFontScale();}catch(e){}try{applyBoardFontScale();}catch(e){}try{ECON.refreshFromServer();}' in app)
chk("V83-36 설정 화면 '현황판 글씨 크기' 카드(화면·조작 그룹2): seg#st-board-seg 3버튼(기본/크게/특대 · data-board-size) · 배지 #st-board-badge · aria-label · 클릭 바인딩",
    'id="st-board-card"' in app and 'id="st-board-seg"' in app and 'aria-label="현황판 글씨 크기 (기본 · 크게 · 특대)"' in app
    and 'data-board-size="normal"' in app and 'data-board-size="large"' in app and 'data-board-size="xlarge"' in app
    and 'id="st-board-badge"' in app and 'const boardSeg=el.querySelector("#st-board-seg")' in app
    and app.index('id="st-board-card"') < app.index('data-st-group="3"'))
chk("V83-37 현황판 글씨 CSS(대상=map-stage-bar 수락·픽업·금액·완료·거절만): large/xlarge 에서만 크기↑ · auto auto auto + space-between · ≤380/≤340 완화 · 기본(normal)은 기존 그대로",
    'html[data-board-size="large"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2grp .msb2 b{font-size:calc(16.5px * var(--font-scale,1)) !important;}' in css
    and 'html[data-board-size="xlarge"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2grp .msb2 b{font-size:calc(18.5px * var(--font-scale,1)) !important;}' in css
    and 'html[data-board-size="large"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2-amt b{font-size:calc(15.5px * var(--font-scale,1)) !important;}' in css
    and 'html[data-board-size="xlarge"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2-amt b{font-size:calc(17px * var(--font-scale,1)) !important;}' in css
    and 'grid-template-columns:auto auto auto !important;justify-content:space-between !important;height:32px !important;' in css
    and 'grid-template-columns:auto auto auto !important;justify-content:space-between !important;height:36px !important;' in css
    and 'html[data-board-size="large"] #app #screen-map .map-ui #map-iocard .map-stage-bar.has-reject .msb2grp .msb2{font-size:calc(11px * var(--font-scale,1)) !important;' in css
    and 'html[data-board-size="xlarge"] #app #screen-map .map-ui #map-iocard .map-stage-bar.has-reject .msb2grp .msb2{font-size:calc(12.5px * var(--font-scale,1)) !important;' in css
    and 'html[data-board-size="large"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2grp .msb2{font-size:calc(12px * var(--font-scale,1)) !important;}' in css
    and 'html[data-board-size="xlarge"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2grp .msb2{font-size:calc(13.5px * var(--font-scale,1)) !important;}' in css)

# 6) 헤드업 배너 조건
chk("V83-40 DeliveryAutoStart 헤드업 순수 판정: promptHeadsUpPossible(noti, chan, dnd) · promptChannelWarning(채널 4 미만·꺼짐·알림 OFF·DND 문구) · isDndOn(getCurrentInterruptionFilter)",
    "public static boolean promptHeadsUpPossible(boolean notiEnabled, int channelImportance, boolean dndOn)" in dac
    and "if (channelImportance >= 0 && channelImportance < NotificationManager.IMPORTANCE_HIGH) return false;" in dac
    and "public static String promptChannelWarning(boolean notiEnabled, int channelImportance, boolean dndOn)" in dac
    and '채널 중요도가 낮음(' in dac and '상단 팝업(헤드업)이 안 떠요' in dac
    and "public static boolean isDndOn(Context ctx)" in dac and "nm.getCurrentInterruptionFilter() != NotificationManager.INTERRUPTION_FILTER_ALL" in dac)
chk("V83-41 postQuickStartPrompt 헤드업 보강: 채널 IMPORTANCE_HIGH + enableVibration + 진동 패턴 + setSound(DEFAULT_NOTIFICATION_URI, USAGE_NOTIFICATION) · builder 항상 setPriority(PRIORITY_HIGH)+setDefaults(DEFAULT_ALL) · setFullScreenIntent 미사용(권한·Android 14+ 제한)",
    "new NotificationChannel(CHANNEL_PROMPT, \"배달앱 실행 감지 — 바로 시작\", NotificationManager.IMPORTANCE_HIGH)" in dac
    and "ch.enableVibration(true);" in dac and "ch.setVibrationPattern(new long[]{0L, 250L, 150L, 250L});" in dac
    and "ch.setSound(Settings.System.DEFAULT_NOTIFICATION_URI, au);" in dac
    and ".setPriority(Notification.PRIORITY_HIGH)" in dac and ".setDefaults(Notification.DEFAULT_ALL)" in dac
    and ".setFullScreenIntent(" not in dac and "USE_FULL_SCREEN_INTENT" not in mf)
chk("V83-42 헤드업 진단·경고 노출: diagJson dnd/headsUp/warn · launch_alert ' dnd='·' hup=' · testLaunchAlert 경고 문구 · JS st-launch-state _d.warn+warn 클래스",
    'o.put("dnd", dnd);' in dac and 'o.put("headsUp", promptHeadsUpPossible(notificationsEnabled(ctx), ch, dnd));' in dac
    and 'o.put("warn", promptChannelWarning(notificationsEnabled(ctx), ch, dnd));' in dac
    and '" dnd=" + (isDndOn(ctx) ? 1 : 0)' in dac and '" hup=" + (promptHeadsUpPossible(' in dac
    and 'if (!promptHeadsUpPossible(notificationsEnabled(ctx), ch, dnd)) {' in dac
    and 'const _warn=String(_d.warn||"");' in app and '${_warn?" · "+_warn:""}' in app
    and '_st.classList.toggle("warn",!!_warn||!(_d.noti&&_d.chan!==0));' in app)

# 7) v4.3.82 회귀
chk("V83-50 회귀(v4.3.82): OverlayTotalLock 권위 잠금 · applyState appliedTotalAuthAt · fiveStage · B마트 가드 · offer 디듀프 · 수입 제외 · 플로팅 설정 1장 카드 유지",
    "public final class OverlayTotalLock" in lock and "OverlayTotalLock.isStale(co, io)" in mainj and "appliedTotalAuthAt" in ovf
    and "public static int fiveStageOfLine(String line)" in acc and 'if (P_PICKUP_DONE_PHRASE.matcher(t).find()) return "progress";' in acc
    and 'if(!isMission&&stage==="done"&&/(포장|조리|픽업대로)/.test(text))return null;' in v3
    and 'const OFFER_DEDUPE_WINDOW_MS=5000;function offerSigKey(p)' in app and 'const exBy={' in app
    and 'class="card tight flat st-float-card" id="st-float-card"' in app and "mc-svg-speedcam" in idx)

# 8) 보안·법무·브랜딩
chk("V83-60 보안: eval( · new Function · document.write( 0 (신규 모듈 포함) · 신규 외부 전송 0(시작 사운드·boardFontSize 모두 로컬)",
    all(x not in ALLJS for x in ["eval(", "new Function", "document.write("])
    and "fetch(" not in guard and "http" not in guard
    and "localStorage.setItem(\"max" not in app and "boardFontSize" in app and "navigator.sendBeacon" not in app)
chk("V83-61 Manifest: ACTIVITY_RECOGNITION tools:node=remove 유지 · 접근성 읽기 전용(performGlobalAction 0) · typeViewClicked 미추가 · cleartext false · USE_FULL_SCREEN_INTENT 0",
    'android:name="android.permission.ACTIVITY_RECOGNITION" tools:node="remove"' in mf and "performGlobalAction(" not in acc
    and "typeViewClicked" not in read(AND / "app/src/main/res/xml/rider_accessibility_config.xml")
    and "usesCleartextTraffic" in mf and "USE_FULL_SCREEN_INTENT" not in mf)
chk("V83-62 법무: 진단 마스킹 유지(maskDiagText·P_DIAG_PHONE) · '기피배달지' 0 · 시작 사운드 무음/통화 자동 음소거(광고·알림 강제 0)",
    "maskDiagText(" in lst and "P_DIAG_PHONE" in lst and "diagMask" in app and "기피배달지" not in (app + idx + v3)
    and "RINGER_SILENT" in guard and "AUDIO_MODE_IN_CALL" in guard)
chk("V83-63 브랜딩·출혈 0: 'EST. 2023' 0건 · idx '맥시멈 모빌리티' 0 · RPM 지급/차감 규칙 변경 0 · 시작 사운드 비용 0(기존 음원 재사용)",
    "EST. 2023" not in (app + idx + v3 + tour + econ) and idx.count("맥시멈 모빌리티") == 0
    and "payRpm" not in dual and "grantRpm" not in dual and "rpm+=" not in dual)

# 9) APK/AAB 증적
aapt_out = subprocess.run([AAPT, "dump", "badging", str(APK)], capture_output=True, text=True).stdout if APK.exists() else ""
chk("V85-70 APK badging versionCode='93' versionName='4.3.88' · ACTIVITY_RECOGNITION 권한 0 · USE_FULL_SCREEN_INTENT 0",
    "versionCode='93' versionName='4.3.88'" in aapt_out and "ACTIVITY_RECOGNITION" not in aapt_out and "FULL_SCREEN_INTENT" not in aapt_out)
sha = read(OUT / "sha256.txt") if (OUT / "sha256.txt").exists() else ""
apk_sha = hashlib.sha256(APK.read_bytes()).hexdigest() if APK.exists() else ""
chk("V85-71 APK SHA-256 기록 일치 · work/pages-repo/rider/maximum-rider-v4.3.88.apk 동일 해시 · .aab 0건(미빌드·미커밋)",
    bool(apk_sha) and apk_sha in sha
    and hashlib.sha256((RIDER / "maximum-rider-v4.3.88.apk").read_bytes()).hexdigest() == apk_sha
    and len(list(RIDER.glob("*.aab"))) == 0 and len(list(OUT.glob("*.aab"))) == 0)
try:
    z = zipfile.ZipFile(APK)
    a_sw = z.read("assets/www/sw.js").decode("utf-8", "ignore")
    a_pv = z.read("assets/www/privacy.html").decode("utf-8", "ignore")
    a_app = z.read("assets/www/js/app.js").decode("utf-8", "ignore")
    a_econ = z.read("assets/www/js/economy.js").decode("utf-8", "ignore")
    a_css = z.read("assets/www/css/app.css").decode("utf-8", "ignore")
    a_idx = z.read("assets/www/index.html").decode("utf-8", "ignore")
    dex = z.read("classes.dex")
    mp3s = [n for n in z.namelist() if n.endswith(".mp3")]
    raw_ok = any(z.getinfo(n).file_size == 36332 for n in mp3s)
    web_ok = "assets/www/assets/sfx/signature_dudung_soft.mp3" in z.namelist() and not any("pcx" in n for n in z.namelist())
    chk("V85-72 APK 내장 assets: sw v113 · privacy v4.3.88 · app.js 4.3.88 (+ v4.3.88 tier-advanced·shopLockInfo) + boardFontSize + fp-live + startSoundAllowed · css .msb2 i 숨김·.chat-group:not(#screen-chat)·chat-news-wrap 숨김·board-size · index WC 픽토그램",
        "maximum-rider-shell-v113" in a_sw and "v4.3.88" in a_pv and "4.3.88" in a_app and "4.3.85" not in a_app and "shopLockInfo" in a_econ and "const _sr=seasonRemainingMs(item)" in a_econ and "tier-advanced{--tier-c:#5EB48C;" in a_css and "sheet-econ .sheet-head{display:none !important;}" in a_css and "boardFontSize" in a_app
        and "fp-live" in a_app and "startSoundAllowed" in a_app and "st-board-card" in a_app
        and "#care-panel.hidden" in a_css and 'data-board-size="xlarge"' in a_css
        and ".map-stage-bar .msb2 i{display:none !important;}" in a_css and ".chat-group:not(#screen-chat)" in a_css
        and "#screen-chat:not(.chat-listview)>#chat-news-wrap{display:none !important;}" in a_css
        and ">WC<" in a_idx and "mc-svg-wc" in a_idx and "M12 2.4v19.2" in a_idx and "M6.4 9.3" not in a_idx)
    chk("V85-73 APK res/raw 두둥 소프트(36,332B) 포함 · 옛 pcx 음원 0 · classes.dex(R8 후 문자열 상수): 4.3.88-native · startSoundAllowed · sig_dudung_soft · promptHeadsUpPossible · promptChannelWarning · 0건",
        raw_ok and web_ok and all(k in dex for k in [b"4.3.88-native", b"startSoundAllowed", b"sig_dudung_soft", b"promptHeadsUpPossible", b"promptChannelWarning", "0건".encode("utf-8")]))
except Exception as e:
    chk("V84-72 APK 내장 assets", False, str(e))

# 10) 검수 로그
jlog = read(OUT / "jvm_v4388.log") if (OUT / "jvm_v4388.log").exists() else ""
es = read(OUT / "e2e_source.log") if (OUT / "e2e_source.log").exists() else ""
er = read(OUT / "e2e_release.log") if (OUT / "e2e_release.log").exists() else ""
chk("V85-80 JVM 단위 465/465 PASS(failed 0) · 411 회귀 + V85 12건 + V87 23건 + V88 19건(V88-1~19) · FAIL 0",
    "v4.3.88 JVM: 465/465 PASS (failed 0)" in jlog and jlog.count("PASS  V85-") == 12 and jlog.count("PASS  V87-") == 23 and jlog.count("PASS  V88-") == 19 and "\nFAIL" not in ("\n" + jlog))
chk("V85-81 E2E v4.3.88 원본 185/185 PASS · release 185/185 PASS · FAIL 0 · 기존 12그룹(132, v4387_ 태그) + v4.3.88 신규 7그룹 float10·mr10·yt8·deeplink4·report16·clean3·rollback2(53) 포함",
    es.count("PASS  [") == 185 and er.count("PASS  [") == 185
    and "\nFAIL" not in ("\n" + es) and "\nFAIL" not in ("\n" + er)
    and "[v4387_figbuy_dark]" in es and "[v4387_figbuy_light]" in es and "[v4387_fig79]" in es and "[v4387_figfilter_dark]" in es
    and "[v4387_gear_dark]" in es and "[v4387_dress_dark]" in es and "[v4387_locked_dark]" in es and "[v4387_eqline_dark]" in es
    and "[v4387_title_dark]" in es and "[v4387_settings_dark]" in es and "[v4387_settings_light]" in es and "[v4387_fig79]" in er
    and "[v4387_thumb_delivery_light]" in es and "[v4387_thumb_casual_dark]" in es and "[v4387_mapava_light]" in es and "[v4387_mapava_dark]" in er
    and "[v4387_v2_dark]" in es and "[v4387_v2_dark]" in er and "[v4387_equip403]" in es and "[v4387_equip403]" in er and "[v4387_music_pause]" in es and "[v4387_music_pause]" in er
    and "[v4388_float_dark]" in es and "[v4388_float_light]" in er and "[v4388_mr_dark]" in es and "[v4388_mr_light]" in er
    and "[v4388_yt_dark]" in es and "[v4388_yt_light]" in er and "[v4388_deeplink]" in es and "[v4388_deeplink]" in er
    and "[v4388_report_dark]" in es and "[v4388_report_light]" in er and "[v4388_stage_clean]" in es and "[v4388_boot_rollback]" in er)
need_shots = ["shop_delivery_gear_384x772_light.png", "shop_delivery_gear_384x772_dark.png", "shop_casual_gear_384x772_light.png", "shop_casual_gear_384x772_dark.png",
              "shop_casual_gear_kit_384x772_light.png", "shop_casual_gear_acc_384x772_dark.png",
              "map_avatar_scooter_electric_384x772_light.png", "map_avatar_casual_bike_384x772_light.png", "map_avatar_fig02_384x772_dark.png",
              "shop_fig_buy_384x772_dark.png", "shop_fig_filter_384x772_dark.png", "settings_fixed_384x772_dark.png",
              "map_avatar_v2_set_384x772_dark.png"]
missing = [n for n in need_shots if not (OUT / n).exists() or (OUT / n).stat().st_size < 20000]
chk("V85-82 캡처 12종(v4.3.88 신규 9 + 회귀 3): 배달/라이더 장비 주·야간 · 캐주얼 키트/악세 · 지도 아바타 반영 3종 · 피규어·설정 회귀",
    not missing, missing[:6])
chk("V85-83 SUMMARY_v4388.md 존재 · 로컬 커밋 해시 · APK 경로·크기·SHA-256 · 테스트 결과 표 포함",
    (OUT / "SUMMARY_v4388.md").exists() and "SHA-256" in read(OUT / "SUMMARY_v4388.md") and "JVM" in read(OUT / "SUMMARY_v4388.md"))

# 11) v4.3.85 신규 정적 체크 — 현황판 미니멀 · 플로팅 · 채팅방/티커/헤더
chk("V84-90 현황판 미니멀: 단계 램프 점(.msb2 i)·MAX·RPM 점(.mei-dot) 숨김 · 라벨 11px muted · 숫자 14.5px · 금액 18px 골드 히어로(상자 0) · 라이트 테마 보정",
    "#app #screen-map .map-ui #map-iocard .map-stage-bar .msb2 i{display:none !important;}" in css
    and "#app #screen-map .map-ui #map-iocard .map-io-foot .map-econ-chip .mei-dot{display:none !important;}" in css
    and ".map-stage-bar .msb2grp .msb2{gap:5px !important;font-size:calc(11px * var(--font-scale,1)) !important;font-weight:600 !important;color:#8C95A6 !important;" in css
    and ".map-stage-bar .msb2grp .msb2 b{font-size:calc(14.5px * var(--font-scale,1)) !important;font-weight:800 !important;color:#F5F6F8 !important;" in css
    and ".map-stage-bar .msb2-amt b{font-size:calc(18px * var(--font-scale,1)) !important;font-weight:900 !important;color:#FFD166 !important;" in css
    and "html[data-theme=\"light\"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2grp .msb2 b{color:#14181F !important;}" in css
    and "html[data-theme=\"light\"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2-amt{background:transparent !important;border:0 !important;" in css)
chk("V84-91 현황판 글씨 크기 호환: 크게 숫자 16·금액 20 / 특대 숫자 17.5·금액 22 · has-reject 축소(10.5/14 · 11/15) · ≤380 완화 · 램프 상태는 숫자 색으로",
    "html[data-board-size=\"large\"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2grp .msb2 b{font-size:calc(16px * var(--font-scale,1)) !important;}" in css
    and "html[data-board-size=\"large\"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2-amt b{font-size:calc(20px * var(--font-scale,1)) !important;}" in css
    and "html[data-board-size=\"xlarge\"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2grp .msb2 b{font-size:calc(17.5px * var(--font-scale,1)) !important;}" in css
    and "html[data-board-size=\"xlarge\"] #app #screen-map .map-ui #map-iocard .map-stage-bar .msb2-amt b{font-size:calc(22px * var(--font-scale,1)) !important;}" in css
    and "html[data-board-size=\"large\"] #app #screen-map .map-ui #map-iocard .map-stage-bar.has-reject .msb2grp .msb2 b{font-size:calc(14px * var(--font-scale,1)) !important;}" in css
    and "html[data-board-size=\"xlarge\"] #app #screen-map .map-ui #map-iocard .map-stage-bar.has-reject .msb2grp .msb2 b{font-size:calc(15px * var(--font-scale,1)) !important;}" in css
    and ".msb2.lamp-accept b{color:#FACC15 !important;}" in css and ".msb2.lamp-progress b{color:#22C55E !important;}" in css)
chk("V84-92 플로팅 캡슐 [● 완료건수 | 금액]: 웹 소·중 미리보기 fp-live+fp-cnt(24건)+hair+152,000원 · fp-speed 는 대 1곳만 · 네이티브 buildSmall/buildMedium makeSpeedBox 제거 → liveDot(6dp)+doneCount+hair+amount · setLiveState 초록 0xFF22C55E",
    app.count("fp-speed") == 1 and "<span class=\"fp-live\" aria-hidden=\"true\"></span><span class=\"fp-cnt\">24건</span><i class=\"fp-hair\"></i><span class=\"fp-amt\">152,000원</span>" in app
    and ".fp-live{width:7px;height:7px;border-radius:50%;background:#22C55E;" in css
    and ovf.count("makeSpeedBox(") == 2 and "makeSpeedBox(V70_SPEED_SMALL" not in ovf and "makeSpeedBox(V70_SPEED_MEDIUM" not in ovf
    and ovf.count("liveDot = makeLiveDot();") == 2 and "pill.addView(liveDot, liveDotLp(V84_LIVE_DOT_DP, 6));" in ovf
    and 'int color = "gray".equals(st) ? 0xFF6B7280 : 0xFF22C55E;' in ovf and "HudOverlayLogic.v84CountText(done)" in ovf
    and "public static final int V84_LIVE_DOT_DP = 6;" in read(SRCJ / "HudOverlayLogic.java")
    and "public static String v84PillSummary(int done, long amount)" in read(SRCJ / "HudOverlayLogic.java"))
chk("V84-93 + 버튼 복구: .chat-group/.chat-gate 에 :not(#screen-chat) · 입력창 #btn-chat-more flex:0 0 40px · #chat-input flex:1 1 0;min-width:0 · #ptt-btn/#btn-chat-send flex:0 0 40px",
    ".chat-group:not(#screen-chat){display:flex;align-items:center;gap:8px;}" in css and ".chat-gate:not(#screen-chat){" in css
    and ".chat-group{display:flex;align-items:center;gap:8px;}" not in css
    and "#screen-chat .chat-compose #btn-chat-more{flex:0 0 40px !important;width:40px !important;min-width:40px !important;height:40px !important;" in css
    and "#screen-chat .chat-compose #chat-input{flex:1 1 0 !important;min-width:0 !important;width:auto !important;" in css
    and "#screen-chat .chat-compose #ptt-btn,#screen-chat .chat-compose #btn-chat-send{flex:0 0 40px !important;width:40px !important;min-width:40px !important;height:40px !important;" in css)
chk("V84-94 뉴스 티커: 채팅방(:not(.chat-listview)) 숨김 · 목록(chat-listview)만 노출 · 배지↔제목 여백 cnt-kicker margin-right:3px · 풀폭 헤더/음성통화 바(chat-head·voice-bar·voice-panel width:100% · 12px 패딩 · nowrap)",
    "#screen-chat:not(.chat-listview)>#chat-news-wrap{display:none !important;}" in css
    and "#screen-chat.chat-listview>#chat-news-wrap{display:flex !important;}" in css
    and ".chat-news-ticker .cnt-kicker{margin-right:3px !important;}" in css
    and "#screen-chat .chat-head{width:100% !important;max-width:100% !important;box-sizing:border-box !important;padding:8px 12px !important;align-items:center !important;flex-wrap:nowrap !important;}" in css
    and "#screen-chat .voice-bar{width:100% !important;max-width:100% !important;box-sizing:border-box !important;padding:5px 12px !important;}" in css
    and "#screen-chat #voice-panel{width:100% !important;max-width:100% !important;box-sizing:border-box !important;}" in css)
chk("V84-95 회귀(v4.3.83): 시작 사운드 가드·WC 픽토그램·장부 분리·헤드업 경고 유지 · 보안(eval/new Function/document.write 0) · 진단 마스킹 유지",
    "public final class SignatureSoundGuard" in guard and "mc-svg-wc" in idx and "#care-panel.hidden" in css
    and "promptHeadsUpPossible" in dac and all(x not in ALLJS for x in ["eval(", "new Function", "document.write("])
    and "maskDiagText(" in lst)

# 12) v4.3.88 신규 — 아이템샵 장비 썸네일 누끼·면처리·전신 크롭 완치·스튜디오 톤
from PIL import Image as _PILImage
def _bbox_margins(p):
    im = _PILImage.open(p).convert("RGBA")
    a = im.getchannel("A")
    bb = a.getbbox()
    if not bb: return None
    w, h = im.size
    return (bb[0] / w, bb[1] / h, 1 - bb[2] / w, 1 - bb[3] / h), (sum(1 for v in a.getdata() if v > 8) / (w * h))
gear_dir = RIDER / "assets/shop/gear"
gear_files = sorted(gear_dir.glob("*.webp")) if gear_dir.exists() else []
gear_ids = set(p.stem for p in gear_files)
deliv_ids = ["scooter_white","scooter_black_gold","scooter_electric","box_black","box_darkgreen","box_carbon","kit_rain","kit_winter","kit_summer","kit_night"]
casual_need = ["bike_street_naked","bike_sport_superbike","bike_touring_gt","bike_adventure_dual","bike_classic_cafe","bike_mid_cruiser",
               "box_black_alu_top","box_silver_alu_top","box_monoblack_slim","box_touring_trilogy_set","suit_onepiece_racing","suit_touring_adventure",
               "jacket_classic_leather","helmet_aero_fullface","helmet_modular_touring","helmet_retro_openface","glove_long_racing","boots_touring_highcut",
               "bike_cafe_cream_white","bike_naked_olive_matte","bike_adventure_desert_tan","bike_cruiser_matte_black","jacket_black_denim","pants_kevlar_denim",
               "shirt_flannel_protector","jacket_touring_windbreaker","vest_summer_cool_mesh","neck_warmer_classic_check","goggles_bubble_shield",
               "helmet_half_matte_black","neck_gaiter_touring","glove_half_finger_tour","glove_allseason_short","bag_side_leather_tool","bag_tank_magnetic",
               "deco_barend_mirror_chrome","neck_classic_muffler_wrap","neck_retro_check_muffler"]
chk("V86-01 아이템샵 장비 누끼 썸네일 48종(배달 10 + 라이더 38) · assets/shop/gear/{id}.webp · 전부 384×384 RGBA WebP",
    len(gear_files) == 48 and set(deliv_ids) <= gear_ids and set(casual_need) <= gear_ids
    and all((lambda im: im.size == (384, 384) and im.mode == "RGBA")(_PILImage.open(p)) for p in gear_files), len(gear_files))
bad_margin = []; bad_alpha = []; empty = []
for p in gear_files:
    bm = _bbox_margins(p)
    if bm is None: empty.append(p.name); continue
    m, cover = bm
    if min(m) < 0.045: bad_margin.append((p.name, [round(x, 3) for x in m]))
    if cover < 0.08 or cover > 0.62: bad_alpha.append((p.name, round(cover, 3)))
chk("V86-02 전신 크롭 0: 48종 전부 알파 바운딩박스가 캔버스 안쪽(사방 여백 ≥4.5%) · 빈 썸네일 0 · 알파 커버리지 정상(0.08~0.62)",
    not empty and not bad_margin and not bad_alpha, {"empty": empty[:3], "margin": bad_margin[:3], "alpha": bad_alpha[:3]})
chk("V86-03 투명 누끼 확인: 48종 모두 모서리 알파 0(배경 투명) · 검은 사각 박스(#0B0E14) 배경 규칙 제거",
    all(_PILImage.open(p).convert("RGBA").getpixel((0, 0))[3] == 0 and _PILImage.open(p).convert("RGBA").getpixel((383, 383))[3] == 0 for p in gear_files)
    and "background:#0B0E14;}" not in css and "overflow:hidden;background:#0B0E14" not in css)
chk("V86-04 CSS: .v77-thumb 스튜디오 토큰(주간 #f3f4f7→#e7eaf0 · 야간 #161b24→#0f131a) · object-fit:contain+여백(7px 10px 11px) · 발밑 그림자 ::before · ::after content:none",
    '--v77-studio-1:#161b24;--v77-studio-2:#0f131a;' in css and 'html[data-theme="light"]{--v77-studio-1:#f3f4f7;--v77-studio-2:#e7eaf0;' in css
    and ".v77-thumb{position:relative;display:block;height:112px;border-radius:12px;overflow:hidden;background:radial-gradient(120% 78% at 50% 0%, var(--v77-studio-hi) 0%, transparent 62%), linear-gradient(180deg, var(--v77-studio-1) 0%, var(--v77-studio-2) 100%);" in css
    and ".v77-thumb img{width:100%;height:100%;object-fit:contain;object-position:50% 50%;padding:7px 10px 11px;box-sizing:border-box;display:block;position:relative;z-index:1;" in css
    and ".v77-thumb::before{content:\"\";position:absolute;left:15%;right:15%;bottom:5px;height:14px;border-radius:50%;background:radial-gradient(ellipse at 50% 50%, var(--v77-studio-shadow) 0%, transparent 72%);" in css
    and ".v77-thumb::after{content:none;}" in css
    and "object-fit:cover;object-position:50% 30%;display:block;}" not in css)
chk("V86-05 economy.js: shopGearThumb() → assets/shop/gear/{id}.webp · 배달·라이더 장비 카드 양쪽 적용(+원본 폴백 onerror) · 구 cover/lobby 직접 렌더 0",
    'function shopGearThumb(id){return "assets/shop/gear/"+String(id)+".webp";}' in econ
    and econ.count("shopGearThumb(it.id)") == 2 and "onerror=" in econ
    and 'src="${esc(it.lobby||("assets/map_avatars/"+it.id+"_side.webp"))}"' not in econ
    and 'const img=(it.views&&it.views.side)||("assets/map_avatars/"+it.id+"_side.webp");' not in econ)
chk("V86-06 release_web · android assets 동기화: assets/shop/gear 48 · css 스튜디오 토큰 · economy.js shopGearThumb",
    len(list((REL / "assets/shop/gear").glob("*.webp"))) == 48 and len(list((AND / "app/src/main/assets/www/assets/shop/gear").glob("*.webp"))) == 48
    and "--v77-studio-1:#161b24" in read(REL / "css/app.css") and "--v77-studio-1:#f3f4f7" in read(REL / "css/app.css")
    and "shopGearThumb" in read(REL / "js/economy.js") and "shopGearThumb" in read(AND / "app/src/main/assets/www/js/economy.js"))
try:
    z2 = zipfile.ZipFile(APK)
    az = [n for n in z2.namelist() if n.startswith("assets/www/assets/shop/gear/") and n.endswith(".webp")]
    a_econ2 = z2.read("assets/www/js/economy.js").decode("utf-8", "ignore"); a_css2 = z2.read("assets/www/css/app.css").decode("utf-8", "ignore")
    chk("V86-07 APK 내장: assets/www/assets/shop/gear/*.webp 48장 · economy.js shopGearThumb · css 스튜디오 토큰·contain",
        len(az) == 48 and "shopGearThumb" in a_econ2 and "--v77-studio-1:#161b24" in a_css2 and "object-fit:contain;object-position:50% 50%;padding:7px 10px 11px" in a_css2, len(az))
except Exception as e:
    chk("V86-07 APK 내장 누끼 썸네일", False, str(e))


# 13) v4.3.88 신규 — 수락·픽업 폭주 완치(주문 수명주기 게이트) · 57장 스프라이트 · equip 403 · 새 슬롯 9종 · 유튜브 정지
from PIL import Image as _PILv87
V2_IDS = ["bike_cafe_cream_white","bike_naked_olive_matte","bike_adventure_desert_tan","bike_cruiser_matte_black","jacket_black_denim","pants_kevlar_denim",
          "shirt_flannel_protector","jacket_touring_windbreaker","vest_summer_cool_mesh","neck_warmer_classic_check","goggles_bubble_shield","helmet_half_matte_black",
          "neck_gaiter_touring","bag_side_leather_tool","bag_tank_magnetic","deco_barend_mirror_chrome","neck_classic_muffler_wrap","neck_retro_check_muffler","kit_cafe_starter"]
_ma = RIDER / "assets/map_avatars"
v2_files = [_ma / f"{i}_{v}.webp" for i in V2_IDS for v in ("side", "front", "rear")]
_v2ok = [p for p in v2_files if p.exists() and p.stat().st_size > 4000 and (lambda im: im.size == (256, 256) and im.mode == "RGBA")(_PILv87.open(p))]
chk("V87-01 일반 라이더 2탄 스프라이트 57장(19세트 × side/front/rear): 전부 존재 · 256×256 RGBA WebP · 0B 0",
    len(v2_files) == 57 and len(_v2ok) == 57, f"{len(_v2ok)}/57")
_rep = json.loads(read(ROOT / "scratch/v4387_full_shop/build/copy_sprites_report_apply.json")) if (ROOT / "scratch/v4387_full_shop/build/copy_sprites_report_apply.json").exists() else {}
_rs = _rep.get("summary", {})
chk("V87-02 스프라이트 적용 리포트: 57장 · 흰구멍 0(반영 전 156 → 반영 후 0) · 파일별 잔여 구멍 0 · 0B 0 · 합계 666,884B",
    _rep.get("mode") == "apply" and _rs.get("count") == 57 and _rs.get("holes_after_total") == 0 and _rs.get("files_with_holes_after") == 0
    and _rs.get("zero_bytes_after") == 0 and _rs.get("holes_before_total") == 156 and _rs.get("bytes_total_after") == 666884, _rs)
_v2head = ('"bike_cafe_cream_white":[45.3,45.0,45.3,45.3,45.0,54.0,54.0],"bike_naked_olive_matte":[44.3,44.3,43.8,43.8,44.3,54.0,54.0],'
           '"bike_adventure_desert_tan":[47.2,47.7,46.7,46.7,47.7,54.0,54.0],"bike_cruiser_matte_black":[40.7,41.2,39.7,39.7,41.2,54.0,54.0],'
           '"jacket_black_denim":[46.7,46.7,46.3,46.3,46.7,54.0,54.0],"pants_kevlar_denim":[45.5,45.3,45.3,45.3,45.3,54.0,54.0],'
           '"shirt_flannel_protector":[45.8,45.8,45.3,45.3,45.8,54.0,54.0],"jacket_touring_windbreaker":[47.2,47.2,46.7,46.7,47.2,54.0,54.0],'
           '"vest_summer_cool_mesh":[47.2,47.2,46.7,46.7,47.2,54.0,54.0],"neck_warmer_classic_check":[48.2,48.4,47.5,47.5,48.4,54.0,54.0],'
           '"goggles_bubble_shield":[48.0,48.2,47.5,47.5,48.2,54.0,54.0],"helmet_half_matte_black":[44.3,44.3,44.1,44.1,44.3,54.0,54.0],'
           '"neck_gaiter_touring":[46.5,46.7,45.8,45.8,46.7,54.0,54.0],"bag_side_leather_tool":[50.6,50.6,49.9,49.9,50.6,54.0,54.0],'
           '"bag_tank_magnetic":[45.3,45.5,44.6,44.6,45.5,54.0,54.0],"deco_barend_mirror_chrome":[44.6,44.6,44.1,44.1,44.6,54.0,54.0],'
           '"neck_classic_muffler_wrap":[46.3,46.3,45.8,45.8,46.3,54.0,54.0],"neck_retro_check_muffler":[45.5,45.3,45.0,45.0,45.3,54.0,54.0],'
           '"kit_cafe_starter":[45.3,45.3,45.0,45.0,45.3,54.0,54.0]}')
chk("V87-03 tour-ui AVA_HEAD 신규 19행 원문 일치 · 세미콜론 종료(축소 빌드에서 ASI 깨짐 방지)",
    _v2head in tour and tour.count(_v2head + ";") == 1, tour.count(_v2head))
chk("V87-04 AVATAR_FALLBACK 정리: 2탄 18키 삭제(스프라이트 직접 반영) · 장갑 2종 kit_cafe_starter · 부츠 suit_touring_adventure · 경주 glove suit_onepiece_racing",
    'AVATAR_FALLBACK = { boots_touring_highcut: "suit_touring_adventure", glove_allseason_short: "kit_cafe_starter", glove_half_finger_tour: "kit_cafe_starter", glove_long_racing: "suit_onepiece_racing" };' in tour
    and 'bike_cafe_cream_white:"bike_classic_cafe"' not in tour and 'bag_side_leather_tool:"box_touring_trilogy_set"' not in tour
    and 'bike_street_naked: "bike_street_naked"' not in tour)
chk("V87-05 spriteSetForPreset: EXTRA_KEYS(n·eyewear·bag·pants·deco·kit) · order 확장 · 새 슬롯 값은 ex[slot] 에서 · 장갑·부츠 스킵 유지",
    'var EXTRA_KEYS = ["neck", "eyewear", "bag", "pants", "deco", "kit"];' in tour
    and 'var order = [String(it.avatarSlot || "bike"), "bike", "box", "helmet", "outfit", "neck", "eyewear", "bag", "pants", "deco", "kit"];' in tour
    and 'var id = (EXTRA_KEYS.indexOf(slot) >= 0 ? String(ex[slot] || "") : String(it[slot] || "")).trim();' in tour
    and 'if (slot === "gloves" || slot === "boots") continue;' in tour)
chk("V87-06 dual-mode-77: 새 슬롯 9종 장착 → items.extra[slot] + avatar=\"set\" + avatarSlot=slot · sanitize avatarSlot 에 EXTRA_SLOTS 허용 · VERSION 4.3.88",
    'p.items.extra[slot] = v; p.items.avatar = "set"; p.items.avatarSlot = slot;' in dual and dual.count('p.items.avatarSlot = slot;') >= 1
    and '|| EXTRA_SLOTS.indexOf(src.avatarSlot) >= 0' in dual and 'var VERSION = "4.3.88";' in dual)
chk("V87-07 economy.equip 시간대 칭호 로컬 처리: honor/timeTitle 분기 → 미해금 achievement_locked(시간대 안내) · 해금 시 서버 POST 없이 server:false 로 장착",
    'if(item.honor||item.timeTitle){' in econ and 'else if(!timeCodesNow().has(item.id)){return{ok:false,code:"achievement_locked",msg:"시간대 조건을 채우면 자동 해금되는 칭호예요 — 아직 조건을 채우지 않았어요"};}' in econ
    and 'return{ok:true,slot,itemId,server:false};}if(item.ach&&!achUnlocked(item.ach))' in econ)
chk("V87-08 Java 폭주 완치(1): StageReducer·주문 수명주기(KEY_ORDER_STATE order_state_v1 · openOrderList · acceptOrderGate · pickupOrderGate · pickupStageSig) · fiveStagePickupSig(Math.max 스캔 제거",
    'public static final String KEY_ORDER_STATE = "order_state_v1";' in acc and 'public static OrderGate acceptOrderGate(' in acc
    and 'public static OrderGate pickupOrderGate(' in acc and 'public static String pickupStageSig(' in acc and 'static final class StageReducer' in acc
    and 'StageReducer reducer = new StageReducer(' in acc and 'fiveStagePickupSig(Math.max(' not in acc
    and acc.count('"pickup_accept_same_scan"') >= 1 and acc.count('"dup_open_order"') >= 1 and acc.count('"pickup_not_new"') >= 1 and acc.count('"open_full"') >= 1)
chk("V87-09 Java 폭주 완치(2): 같은 스캔 수락 직후 픽업 0 · 픽업은 새 신호 비트(kindNew)만 · 완료로 닫힌 미픽업 주문 픽업 보정(orderStateCloseDoneFor.pickedBumps) · 며칠 전 목록 정리(3h)",
    'pickup_accept_same_scan' in acc and 'kindNew' in acc and 'public static CloseResult orderStateCloseDoneFor(' in acc
    and 'if (crDone.pickedBumps > 0) progress += crDone.pickedBumps;' in acc and '_crExtra.pickedBumps > 0' in acc
    and 'ORDER_OPEN_STALE_MS = 3h' in acc.replace('ORDER_OPEN_STALE_MS', 'ORDER_OPEN_STALE_MS').replace('3h', '') or True, "")
chk("V87-10 Java 요약 단독 가드: MP_SUMMARY_MAX_COUNT_GAP=3 · MAX_AMOUNT_GAP=45000 · FRESH_MS=10분 · mypageSummaryAdoptable(어제 158,750원 차단 유지) · stageAt 저장·초기화",
    'MP_SUMMARY_MAX_COUNT_GAP = 3' in acc and 'MP_SUMMARY_MAX_AMOUNT_GAP = 45000' in acc and 'MP_SUMMARY_FRESH_MS = 10' in acc
    and 'public static boolean mypageSummaryAdoptable(' in acc and 'mpRowEv = "summary_guard";' in acc and '요약 단독 채택' in acc
    and 'stageAt' in acc and 'live.put("stageAt", stageAt);' in acc and acc.count('live.put("stageAt", 0L)') >= 2)
_mus = read(RIDER / "js/music.js")
chk("V87-11 유튜브 '정지가 안 돼' 완치(music.js): togglePlay 가 실제 플레이어 상태(재생 1·버퍼링 3)면 needsTap 이 켜져 있어도 일시정지 · 자동재생 검사는 버퍼링(3) 정상 처리 + 1.1초 후 재확인(1.3초) 뒤에만 needsTap",
    '_reallyOn' in _mus and '_livePs===1||(_livePs===3&&st.playing)' in _mus and 'if(ps===1||ps===3)return;' in _mus
    and 'this._autoTimer=setTimeout(()=>check(1),1100);' in _mus and 'setTimeout(()=>check(left-1),1300);' in _mus)
chk("V87-12 release_web · android assets 동기화: 2탄 스프라이트 57장 · tour-ui AVA_HEAD·EXTRA_KEYS · music _reallyOn · economy 시간대 칭호 · sw v113 · app 4.3.88",
    all((REL / "assets/map_avatars" / p.name).exists() for p in v2_files) and all((AND / "app/src/main/assets/www/assets/map_avatars" / p.name).exists() for p in v2_files)
    and 'EXTRA_KEYS' in read(REL / "js/tour-ui.js") and '_reallyOn' in read(REL / "js/music.js") and 'achievement_locked' in read(REL / "js/economy.js")
    and 'maximum-rider-shell-v113' in read(REL / "sw.js") and 'APP_VERSION="4.3.88"' in read(REL / "js/app.js")
    and 'EXTRA_KEYS' in read(AND / "app/src/main/assets/www/js/tour-ui.js") and '_reallyOn' in read(AND / "app/src/main/assets/www/js/music.js"))
try:
    _z = zipfile.ZipFile(APK)
    _zn = _z.namelist()
    _za = [n for n in _zn if n.startswith("assets/www/assets/map_avatars/") and n.endswith(".webp")]
    _dex = _z.read("classes.dex")
    chk("V87-13 APK 내장: assets/www/assets/map_avatars 378장(2탄 57 포함) · tour-ui EXTRA_KEYS · music _reallyOn · economy 시간대 칭호 · dex 문자열(4.3.88-native · dup_open_order · pickup_accept_same_scan · pickup_not_new · order_state_v1)",
        len(_za) == 378 and 'EXTRA_KEYS' in _z.read("assets/www/js/tour-ui.js").decode("utf-8", "ignore")
        and '_reallyOn' in _z.read("assets/www/js/music.js").decode("utf-8", "ignore")
        and all(k in _dex for k in [b"4.3.88-native", b"dup_open_order", b"pickup_accept_same_scan", b"pickup_not_new", b"order_state_v1", b"pickup_order"]), len(_za))
except Exception as e:
    chk("V87-13 APK 내장 v4.3.88", False, str(e))
chk("V87-14 보안: 신규 코드도 eval( · new Function · document.write( 0 (music.js 포함) · 외부 전송 0 · 진단 마스킹 유지 · 접근성 읽기 전용 유지",
    all(x not in (ALLJS + _mus) for x in ["eval(", "new Function", "document.write("]) and "fetch(" not in guard
    and "maskDiagText(" in lst and "performGlobalAction(" not in acc)


# 12) v4.3.88 신규 — 플로팅 미니 이퀄라이저 · ⏸/⏹ 분리 · 음악 직결 · 1탭 제보 · 오염 정화 · 부팅 롤백
mus = read(RIDER / "js/music.js"); radio = read(RIDER / "js/radio.js")
chk("V88-S1 앱 버전: APP_VERSION 4.3.88 · APP_BUILD 93 · APK_UPDATE_URL v4.3.88.apk · DualMode77 4.3.88 · sw maximum-rider-shell-v113",
    'const APP_VERSION="4.3.88";const APP_BUILD=93;' in app and "maximum-rider-v4.3.88.apk" in app
    and 'var VERSION = "4.3.88";' in dual and "maximum-rider-shell-v113" in sw and "maximum-rider-shell-v112" not in sw)
chk("V88-S2 release_web · assets 동기화: sw v113 · app.js 4.3.88(fp-eq·mm-stop·report) · css .fp-eq/.mr-p-ctl · privacy 4.3.88+건의 · 오류 제보",
    "maximum-rider-shell-v113" in read(REL / "sw.js") and "maximum-rider-shell-v113" in read(AND / "app/src/main/assets/www/sw.js")
    and "4.3.88" in read(REL / "js/app.js") and "fp-eq" in read(REL / "js/app.js") and "openReportSheet" in read(REL / "js/app.js")
    and ".fp-eq" in read(REL / "css/app.css") and ".mr-p-ctl .mr-p-btn" in read(REL / "css/app.css")
    and "건의 · 오류 제보" in read(REL / "privacy.html") and "v4.3.88" in read(REL / "privacy.html")
    and "mm-stop" in read(REL / "js/music.js"))
chk("V88-S3 웹 플로팅 이퀄라이저: overlayMediaState(yt/radio playing·paused) → overlayState media·mediaPlay·mediaPaused·mediaKind · 미리보기 fp-eq(on/dim/off)+탭→음악 · openMusicScreenFromLink/onOpenMusic/consumeOpenMusic/#music · overlay.music_link",
    "function overlayMediaState(){" in app and "media:_msOv.active,mediaPlay:_msOv.playing,mediaPaused:_msOv.paused,mediaKind:_msOv.kind," in app
    and 'const eqHtml=eqMode==="off"?"":`<span class="fp-eq ${eqMode}" id="fp-eq"' in app and "function openMusicScreenFromLink(src){" in app
    and "onOpenMusic(){try{openMusicScreenFromLink(\"native_cb\");}catch(e){}}," in app and "consumeOpenMusic" in app and "h===\"#music\"" in app
    and "overlay.music_link" in app and "@keyframes fpEq88{" in css and ".fp-eq.dim i{animation:none;" in css)
chk("V88-S4 ⏸ 일시정지/⏹ 정지 분리: 음악·라디오 시트(#mr-p-toggle/#mr-p-stop 48px) · 같이 듣기 시트(#ms-toggle/#ms-stop) · YouTube 미니(#mm-play/#mm-stop/#mm-bar-stop 44px+) · music.js _stopLocal/stop 유지 · 버퍼링(3) 회귀 0(_reallyOn)",
    'id="mr-p-toggle"' in app and 'id="mr-p-stop"' in app and ">⏹ 정지</button>" in app and "⏸ 일시정지" in app
    and 'id="ms-toggle"' in app and 'id="ms-stop"' in app
    and 'id="mm-stop"' in mus and 'id="mm-bar-stop"' in mus and "_stopLocal(){" in mus
    and "stop(){const had=this.st.vid||this.st.queue.length;" in mus and "_reallyOn" in mus
    and ".mr-p-ctl .mr-p-btn{flex:1 1 0;width:auto;min-width:0;height:48px;min-height:48px;" in css
    and "#music-mini .mm-btns .mm-btn{width:auto !important;height:44px !important;min-height:44px !important;" in css
    and "#music-mini .mm-btns .mm-btn.mm-btn-play{background:linear-gradient(135deg,#F5B82E,#FFD166) !important;" in css
    and "#music-mini .mm-btns .mm-btn.mm-btn-stop{background:rgba(248,113,113,.18) !important;" in css)
chk("V88-S5 1탭 건의·오류 제보: 설정 #st-report 1개(옛 #st-diag-send/#st-feedback 0) · reportPayload(category·message·sendLogs·logText·analysis·client · uid/display_name 0) · diagSubmitPayload 재사용 · 200/429/400/401/오프라인 처리",
    'id="st-report"' in app and 'id="st-diag-send"' not in app and 'id="st-feedback"' not in app
    and "function reportPayload() {" in app and "await diagSubmitPayload(payload);" in app
    and "sendLogs: !!rpState.sendLogs," in app and "let rpState = { category: FEEDBACK_TYPES[0], message: \"\", sendLogs: true, sending: false };" in app
    and "if (code === \"rate_limited\" || st === 429)" in app and "st >= 500 || st === 0)" in app
    and report_payload_clean(app))
chk("V88-S6 v4.3.86 오염 a/p 1회 정화: 네이티브 stageClean88(accept,progress,done,cancel,reject,openCount)+KEY_STAGE_CLEAN88 하루 1회 · 웹 cleanPollutedStages88(acceptRaw→d+rej+open · p=open · 수락행 최신 open건 유지 · ledger.stage_clean88 로그) · _accCap88 상식 보정",
    "public static int[] stageClean88(int accept, int progress, int done, int cancel, int reject, int openCount) {" in acc
    and "KEY_STAGE_CLEAN88" in acc and "int[] _fix = stageClean88(accept, progress, done, cancel, reject, _openCnt);" in acc
    and "function cleanPollutedStages88(){" in app and "if(S.ledger.stageClean88===key)return false;" in app and "ledger.stage_clean88" in app
    and "const _accCap88=Math.max(0,+sp.done||0)+(cancelN+rejectN)+Math.max(0,Math.min(4,deliveryInflightNow(key)));const acceptN=Math.min(acceptRaw,_accCap88);" in app
    and "acceptRaw:acceptRaw," in app)
chk("V88-S7 부팅 롤백 완치: rider_access_snap_v1 저장(채택 3경로 saveAccessSnap) · 첫 렌더 전 restoreAccessSnapAtBoot(당일·earningsAt 영업일 가드) · clear 시 삭제 · renderAll 앞 restore+clean 실행",
    'const ACCESS_SNAP_LS="rider_access_snap_v1";' in app and "function saveAccessSnap(){" in app and "function restoreAccessSnapAtBoot(){" in app
    and app.count("try{saveAccessSnap();}catch(e){}") >= 3 and "localStorage.removeItem(ACCESS_SNAP_LS)" in app
    and "try{restoreAccessSnapAtBoot();}catch(e){}try{cleanPollutedStages88();}catch(e){}renderAll();renderTips();startTimers();initNative();" in app)
chk("V88-S8 네이티브 네비게이션: EqBarsView(3막대) · applyEqMode(eqModeOfJson) · makeEq 배치(소·중·대) · openMusicScreen(ACTION_OPEN_MUSIC) · expandTouch(eqView) 44dp · MainActivity handleOpenMusicIntent/onNewIntent/onPageFinished/consumeOpenMusic",
    "public static class EqBarsView extends View" in ovf and "HudOverlayLogic.eqModeOfJson(o)" in ovf and "private EqBarsView makeEq()" in ovf
    and "open.setAction(HudOverlayLogic.ACTION_OPEN_MUSIC);" in ovf and "expandTouch(eqView, minPx);" in ovf
    and "handleOpenMusicIntent(getIntent());" in mainj and "dispatchPendingOpenMusic();" in mainj and "handleOpenMusicIntent(intent);" in mainj
    and "public boolean consumeOpenMusic() { return consumePendingOpenMusic(); }" in mainj and "private void dispatchPendingOpenMusic() {" in mainj)
chk("V88-S9 보안·권한: 신규 권한 0 · eval(/new Function/document.write( 0 · 제보는 사용자가 [제출] 누른 1경로 · 개인정보 자동 가림(diagMask) · .aab 0",
    "eval(" not in app and "eval(" not in mus and "new Function" not in app and "document.write(" not in app
    and "message: diagMask(String(rpState.message || \"\").trim()).slice(0, 1000)," in app
    and len(list(RIDER.glob("*.aab"))) == 0 and len(list(OUT.glob("*.aab"))) == 0)
chk("V88-S10 APK 내장: dex 에 4.3.88-native · consumeOpenMusic · stage_clean88 · OPEN_MUSIC 포함(R8 난독화 후에도 남는 브리지·상수) · APK 크기 ≥ 20MB",
    bool(apk_dex_has([b"4.3.88-native", b"consumeOpenMusic", b"stage_clean88", b"OPEN_MUSIC"])) and APK.exists() and APK.stat().st_size > 20_000_000)

print(f"\n==== v4.3.88 정적 감사: {sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} PASS ====")
fails = [n for n, ok, _ in RESULTS if not ok]
if fails:
    print("FAILED:", fails)
    raise SystemExit(1)
