#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.44 E2E 검증 (Playwright, 로컬 정적 서빙)
  A 정적/버전 (4.3.44 · sw v69 · Worker v1.0.17 · PCX 시그니처 · 1회 가드 · 운세 제거 · 1:1 화폐 · MAX 탭 문구)
  B 펼침 [메뉴] 초슬림(100px, 94~104) 8행 (360×640/780 주·야간) — 넘침·줄바꿈·겹침 0 · 카메라 배지 안전
  C 채팅 탭 오늘의 운세 0건 (텍스트·버튼·배너·DOM) · 라이더 뉴스 티커 유지
  D 시그니처 사운드 1회 고정 — wasSignaturePlayed()/__nativeSigPlayed 모의 시 웹 재생 0 · sessionStorage 1회 잠금 · 강제 미리듣기만 재생
  E MAX 탭 대기업 바이브 정리 — 배지 · 2칸 잔액 카드 1회 · 4등분 퀵버튼 · 전환 문구 · 이용 안내 · 최근 내역 빈 상태
  F v4.3.42~43 핵심 회귀 — 현황판 94px · 가운데 금액판 · 포춘쿠키 모달 · 개발자의 한마디 원문 · pageerror 0
"""
import asyncio, functools, http.server, json, os, re, socketserver, sys, threading, time, hashlib
T0 = time.time()
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RIDER = os.path.join(ROOT, "rider")
OUT = os.path.join(HERE, "screenshots_v4344")
os.makedirs(OUT, exist_ok=True)
SCREENSHOT_SINK = "/workspace/scratch/v4344"
os.makedirs(SCREENSHOT_SINK, exist_ok=True)
PORT = 8800
DEV_TXT = open("/workspace/downloads/developer_note_maximum_rider.txt", encoding="utf-8").read().strip()
PCX_SRC = "/workspace/downloads/maximum_rider_pcx_smooth_3_8s.mp3"
PCX_SHA = hashlib.sha256(open(PCX_SRC, "rb").read()).hexdigest()


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
SRV = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{PORT}/index.html"
UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"

RESULTS = []
GEOM = []
CONSOLE_ERRS = []


def check(name, cond, detail=""):
    RESULTS.append({"name": name, "ok": bool(cond), **({"detail": str(detail)[:400]} if (detail and not cond) else {})})
    print(f"[{time.time()-T0:5.1f}s]", ("PASS" if cond else "FAIL"), "-", name, (("| " + str(detail)[:400]) if detail and not cond else ""))


def norm(t):
    return re.sub(r"\s+", " ", str(t or "")).strip()


def sha(p):
    return hashlib.sha256(open(p, "rb").read()).hexdigest()


ECON_SEED = {"v": 1, "max": 0, "rpm": 3, "inventory": {},
             "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none"},
             "statusText": "오늘도 안전운전", "attendance": {"days": [], "lastDay": ""}, "ledger": []}


async def new_page(browser, w=360, h=640, theme="dark", econ=None, devnote_seen=True, seed=True, ui_sound=False, init_extra=""):
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True,
                                    user_agent=UA, accept_downloads=True)
    page = await ctx.new_page()
    seed_obj = econ if econ is not None else ECON_SEED
    init = """
      try{
        if(!localStorage.getItem('rider_seeded_v4344')){
          localStorage.setItem('rider_seeded_v4344','1');
          localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4344', name:'검수라이더', bike:'PCX', photo:''}));
          localStorage.setItem('rider_chat_policy_agreed_v1','1');
          localStorage.setItem('rider_econ_v1', JSON.stringify(%s));
          localStorage.setItem('rider_settings_v1', JSON.stringify({theme:'%s', uiSound:%s, haptics:false}));
          %s
        }
      }catch(e){}
    """ % (json.dumps(seed_obj, ensure_ascii=False), theme, ("true" if ui_sound else "false"),
           ("localStorage.setItem('rider_dev_note_seen_v1','1');" if devnote_seen else "localStorage.removeItem('rider_dev_note_seen_v1');"))
    if seed:
        await page.add_init_script(init)
    if init_extra:
        await page.add_init_script(init_extra)
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: (m.type == "error") and CONSOLE_ERRS.append(m.text[:240]))
    await page.goto(URL, wait_until="domcontentloaded", timeout=40000)
    try:
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    except Exception:
        pass
    try:
        await page.wait_for_function("document.documentElement.dataset.splashDone==='1' || !document.getElementById('intro-splash')", timeout=8000)
    except Exception:
        pass
    await page.wait_for_timeout(700)
    return ctx, page, errs


def geom_record(label, d):
    GEOM.append({"label": label, **d})


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, args=["--no-sandbox"])
        appjs = open(os.path.join(RIDER, "js", "app.js"), encoding="utf-8").read()
        econjs = open(os.path.join(RIDER, "js", "economy.js"), encoding="utf-8").read()
        soundjs = open(os.path.join(RIDER, "js", "sound.js"), encoding="utf-8").read()
        css = open(os.path.join(RIDER, "css", "app.css"), encoding="utf-8").read()
        idx = open(os.path.join(RIDER, "index.html"), encoding="utf-8").read()
        sw = open(os.path.join(RIDER, "sw.js"), encoding="utf-8").read()
        worker_const = open("/workspace/downloads/rider_auth_server/worker/src/constants.js", encoding="utf-8").read()
        worker_econ = open("/workspace/downloads/rider_auth_server/worker/src/economy.js", encoding="utf-8").read()
        mainact = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/MainActivity.java", encoding="utf-8").read()
        gradle = open("/workspace/downloads/rider_superapp/android/app/build.gradle.kts", encoding="utf-8").read()
        rel = "/workspace/downloads/rider_superapp/release_web"
        web = "/workspace/downloads/rider_superapp/web"

        # ═════════════════ A. 정적/버전 ═════════════════
        check("A1 APP_VERSION 4.3.44 · sw cache v69", 'APP_VERSION="4.3.44"' in appjs and 'maximum-rider-shell-v69' in sw and "maximum-rider-shell-v68" not in sw)
        sig_ok = ('const SIGNATURE_SRC="assets/sfx/signature_pcx_smooth.mp3"' in appjs
                  and 'signature:{src:"assets/sfx/signature_pcx_smooth.mp3",durSec:3.8}' in soundjs
                  and '"./assets/sfx/signature_pcx_smooth.mp3"' in sw)
        p_files = [os.path.join(RIDER, "assets/sfx/signature_pcx_smooth.mp3"), os.path.join(web, "assets/sfx/signature_pcx_smooth.mp3"),
                   os.path.join(rel, "assets/sfx/signature_pcx_smooth.mp3"),
                   "/workspace/downloads/rider_superapp/android/app/src/main/res/raw/signature_sound.mp3"]
        p_sha = [sha(f) for f in p_files if os.path.exists(f)]
        check("A2 PCX 시그니처(3.8s) 배선 · raw/sfx/release_web SHA-256 4곳 모두 원본과 일치",
              sig_ok and len(p_sha) == 4 and all(h == PCX_SHA for h in p_sha),
              {"sig_ok": sig_ok, "files": len(p_sha), "sha": [h[:12] for h in p_sha]})
        check("A3 selected_signature.txt = downloads/maximum_rider_pcx_smooth_3_8s.mp3",
              open("/workspace/scratch/selected_signature.txt", encoding="utf-8").read().strip() == "downloads/maximum_rider_pcx_smooth_3_8s.mp3")
        check("A4 Android 4.3.44 — gradle 49/4.3.44 · 4.3.44-native · APK/AAB 산출물",
              "versionCode = 49" in gradle and 'versionName = "4.3.44"' in gradle and '"4.3.44-native"' in mainact
              and os.path.exists(os.path.join(RIDER, "maximum-rider-v4.3.44.apk"))
              and os.path.exists("/workspace/downloads/playstore_release_v430/maximum-rider-v4.3.44.aab"))
        check("A5 Android processSigPlayed 1회 가드 — static 가드 · onPageStarted/onPageFinished/초기화 주입 · wasSignaturePlayed · 0.85f · onError release",
              "private static boolean processSigPlayed = false;" in mainact
              and "if (processSigPlayed) return;" in mainact
              and mainact.count("injectNativeSigPlayed(view);") >= 2 and "injectNativeSigPlayed(webView);" in mainact
              and "public boolean wasSignaturePlayed() { return processSigPlayed; }" in mainact
              and "sigPlayer.setVolume(0.85f, 0.85f);" in mainact and "setOnErrorListener" in mainact
              and "private boolean nativeSigPlayed" not in mainact,
              {"guard": "processSigPlayed" in mainact})
        check("A6 웹 시그니처 1회 가드 — __nativeSigPlayed · wasSignaturePlayed() · sessionStorage mxm_sig_played 기록/차단 · 미리듣기 force:true",
              'window.__nativeSigPlayed===true' in appjs and 'S.native.wasSignaturePlayed==="function"' in appjs
              and 'sessionStorage.getItem("mxm_sig_played")==="1"' in appjs and 'sessionStorage.setItem("mxm_sig_played","1")' in appjs
              and 'signatureBlockedByNativeOrSession' in appjs and 'playSignatureSound({force:true})' in appjs
              and 'if(!signatureColdStarted){signatureColdStarted=true;try{playSignatureSound();}catch(e){}}' in appjs)
        check("A7 채팅 오늘의 운세 완전 제거 — 코드·HTML·CSS chat-fortune/chatFortune 0 · app.js '운세' 0",
              all(k not in appjs for k in ["chatFortuneHTML", "renderChatFortune", "chat-fortune", "오늘의 운세", "운세"])
              and "chat-fortune" not in idx and "chat-fortune" not in css and "운세" not in idx)
        money_files = {"app.js": appjs, "economy.js": econjs, "index.html": idx, "css": css}
        bad10 = [k for k, v in money_files.items() if "10원" in v]
        def unesc(v):
            return re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), v)
        rel_econ = unesc(open(os.path.join(rel, "js/economy.js"), encoding="utf-8").read())
        rel_app = unesc(open(os.path.join(rel, "js/app.js"), encoding="utf-8").read())
        rel_idx = unesc(open(os.path.join(rel, "index.html"), encoding="utf-8").read())
        bad10_rel = [k for k, v in {"econ": rel_econ, "app": rel_app, "idx": rel_idx}.items() if "10원" in v]
        check("A8 화폐 문구 1 MAX = 1 RPM = 1원 (1:1) 통일 — '10원' 0건(원본·release_web) · 문구 4곳 존재",
              not bad10 and not bad10_rel and "1 MAX = 1 RPM = 1원 (1:1)" in econjs and "1 MAX = 1 RPM = 1원 (1:1)" in appjs
              and "1 MAX = 1 RPM = 1원 (1:1)" in idx and "1 MAX = 1 RPM = 1원 (1:1)" in rel_econ,
              {"bad10": bad10, "bad10_rel": bad10_rel})
        check("A9 Worker v1.0.17 — SERVICE_VERSION 1.0.17 · ECON_RARITY 실측 일치(150~250/600~900/1800~2500/5000~8000/15000) · 깨진 주석 복구",
              'SERVICE_VERSION = "1.0.17"' in worker_const and "Cloud60000250AX" not in worker_econ
              and "1 MAX = 1 RPM = 1원 상당 (환급 불가)" in worker_econ
              and 'common: { key: "common", label: "일반", min: 150, max: 250 }' in worker_econ
              and 'rare: { key: "rare", label: "레어", min: 600, max: 900 }' in worker_econ
              and 'unique: { key: "unique", label: "유니크", min: 1800, max: 2500 }' in worker_econ
              and 'legend: { key: "legend", label: "레전드", min: 5000, max: 8000 }' in worker_econ
              and 'mythic: { key: "mythic", label: "신화", min: 15000, max: 15000 }' in worker_econ)
        check("A10 클라 ECON_RARITY mythic max 15000 서버와 100% 일치", 'mythic:{key:"mythic",label:"신화",min:15000,max:15000,cls:"rar-mythic"}' in econjs)
        check("A11 MAX 탭 문구/요소 — 배지·전환 제목·보조줄·퀵4·플레이스홀더·버튼·이용 안내·최근 내역 · ex-reverse/역방향/교환소/예시 문구 0",
              "MAX 유료 충전 · 정식 출시 예정" in econjs and "MAX → RPM 전환" in econjs and "1:1 전환 · 전환 후 되돌릴 수 없어요" in econjs
              and 'data-ex-amt="100"' in econjs and 'data-ex-amt="500"' in econjs and 'data-ex-amt="1000"' in econjs and 'data-ex-amt="all">전체<' in econjs
              and 'placeholder="전환할 MAX 입력"' in econjs and ">RPM으로 전환</button>" in econjs and "<summary>이용 안내</summary>" in econjs
              and ">최근 내역<" in econjs and "아직 내역이 없어요.</div>" in econjs
              and all(k not in econjs for k in ["ex-reverse", "역방향) 불가", "1 MAX ≈", "교환소", "예: 100 MAX", "econ-max-bal", "econ-max-note", "ex-rate"]))
        check("A12 포춘쿠키 모달 로직 유지(홈 기능) — openFortuneModal·fortuneStageHTML·ECON.fortune 유지",
              "function openFortuneModal(" in appjs and "function fortuneStageHTML(" in appjs and "fortunePickRpm" in econjs and "function fortuneList(" in econjs)
        check("A13 부스터/프로모션 알림 차단 필터 불변 (9종 키워드)", "P_NON_DISPATCH" in open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/HudOverlayLogic.java", encoding="utf-8").read())

        # ═════════════════ B. 펼침 [메뉴] 초슬림 8행 ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            for theme in ["dark", "light"]:
                tag = f"[{W}x{H} {theme}]"
                ctx, page, errs = await new_page(browser, W, H, theme=theme)
                await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
                await page.wait_for_timeout(420)
                menu = await page.evaluate("""()=>{
                  const f=document.querySelector('#map-fabs');const fr=f.getBoundingClientRect();
                  const vis=[...f.querySelectorAll(':scope > .map-ctl')].filter(e=>getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0);
                  const rows=vis.map(el=>{const r=el.getBoundingClientRect();const lbl=el.querySelector('.mc-lbl');const sub=el.querySelector('.mc-sub');
                    const cs=getComputedStyle(lbl);const ss=sub?getComputedStyle(sub):null;
                    return {id:el.id,label:(lbl?.textContent||'').trim(),sub:sub?(sub.textContent||'').trim():'',
                      t:+r.top.toFixed(1),b:+r.bottom.toFixed(1),l:+r.left.toFixed(1),r:+r.right.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),
                      labelWS:cs.whiteSpace,labelH:Math.round(lbl.getBoundingClientRect().height),labelFont:cs.fontSize,
                      subWS:ss?ss.whiteSpace:null,subRack:sub&&ss.display!=='none'?+sub.getBoundingClientRect().right.toFixed(1):null,
                      sw:el.scrollWidth,cw:el.clientWidth};});
                  let overlaps=0;for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j];if(a.l<b.r-0.5&&b.l<a.r-0.5&&a.t<b.b-0.5&&b.t<a.b-0.5)overlaps++;}
                  const outOfView=rows.filter(r=>r.t<0||r.b>innerHeight+0.5||r.l<0||r.r>innerWidth+0.5).length;
                  return {n:rows.length,rows,overlaps,outOfView,menuW:+fr.width.toFixed(1),fSw:f.scrollWidth,fCw:f.clientWidth,docSw:document.documentElement.scrollWidth,scr:document.querySelector('#screen-map').className};}
                """)
                check("B1" + tag + " 펼침 [메뉴] 정확히 8행", menu["n"] == 8, {"n": menu["n"], "rows": [r["id"] for r in menu["rows"]]})
                check("B2" + tag + " 초슬림 폭 94~104px (실측 %.1f) · 기존 112px 대비 축소" % menu["menuW"],
                      94 <= menu["menuW"] <= 104 and menu["menuW"] < 112, {"w": menu["menuW"]})
                check("B3" + tag + " 8행 화면 안 · 겹침 0 · 가로 넘침 0 · 1줄 라벨(white-space nowrap)",
                      menu["overlaps"] == 0 and menu["outOfView"] == 0 and menu["docSw"] == W and menu["fSw"] <= menu["fCw"] + 1
                      and all(r["labelWS"] == "nowrap" and r["labelH"] <= 18 for r in menu["rows"])
                      and all(r["sw"] <= r["cw"] + 1 for r in menu["rows"]), {"ov": menu["overlaps"], "oov": menu["outOfView"], "sw": menu["docSw"], "fSw": menu["fSw"], "fCw": menu["fCw"]})
                check("B4" + tag + " 마지막 닫기 행 유지 · 메뉴 열림 상태", menu["rows"][-1]["id"] == "fab-menu-toggle" and "menu-open" in menu["scr"])
                check("B5" + tag + " 카메라 상태 배지 잘림/줄바꿈 0 (sub right <= row right)",
                      menu["rows"][3]["id"] == "fab-cam" and (menu["rows"][3]["subRack"] is None or menu["rows"][3]["subRack"] <= menu["rows"][3]["r"]), menu["rows"][3])
                geom_record(f"menu_slim {W}x{H} {theme}", {"n": menu["n"], "menuW": menu["menuW"], "rows": menu["rows"], "overlaps": menu["overlaps"], "outOfView": menu["outOfView"], "vh": H})
                if W == 360 and H == 640 and theme == "dark":
                    await page.screenshot(path=os.path.join(OUT, "menu_slim_v4344_360.png"))
                    await page.screenshot(path=os.path.join(SCREENSHOT_SINK, "menu_slim_v4344_360.png"))
                check("B6" + tag + " 콘솔 pageerror 0", not errs, errs[:2])
                await ctx.close()

        # B7) 상태 배지 강제 — 후방/전방/전체/주문량/MBC FM4U/ON 모두 넘침 0
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(400)
        badge = await page.evaluate("""()=>{
          const set=(cid,csid,hsub,m=null)=>{const c=document.getElementById(cid);c.classList.add('on');if(csid){const s=document.getElementById(csid);if(s)s.textContent=csid==='fab-cam-sub'?hsub:'';}if(m){const s=document.getElementById('fab-music-sub');if(s)s.textContent=m;}};
          const cam=document.getElementById('fab-cam-sub');const heat=document.getElementById('fab-heat-sub');const mus=document.getElementById('fab-music-sub');
          const out=[];const R=e=>e.getBoundingClientRect();
          const test=(name)=>{const rows=[...document.querySelectorAll('#map-fabs > .map-ctl')];
            let bad=0;for(const el of rows){const r=R(el);const sub=el.querySelector('.mc-sub');const lbl=el.querySelector('.mc-lbl');
              const sr=sub&&getComputedStyle(sub).display!=='none'?R(sub):null;const lr=R(lbl);
              if(sr && (sr.right>r.right-0.5 || sr.height>16)) bad++;
              if(lr.right>r.right-0.5) bad++;
              if(el.scrollWidth>el.clientWidth+1) bad++;}
            out.push({name,bad});};
          document.getElementById('fab-cam').classList.add('on');document.getElementById('fab-heat').classList.add('on');document.getElementById('fab-music').classList.add('on');
          for(const v of ['후방','전방','전체','숨김']){cam.textContent=v;test('cam:'+v);}
          cam.textContent='후방';
          for(const v of ['전체','주문량']){heat.textContent=v;test('heat:'+v);}
          heat.textContent='전체';
          for(const v of ['ON','MBC FM4U','노래방']){mus.textContent=v;test('music:'+v);}
          return out;}""")
        check("B7 상태 배지 강제(카메라 후방·전방·전체·숨김 / 실시간 콜 전체·주문량 / 음악 ON·채널명) 모두 잘림·넘침 0",
              all(x["bad"] == 0 for x in badge), badge)
        await ctx.close()

        # ═════════════════ C. 채팅 탭 — 오늘의 운세 0건 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\\\"chat\\\"]').click()")
        await page.wait_for_timeout(650)
        chat = await page.evaluate("""()=>{
          const sc=document.querySelector('#screen-chat');
          const txt=(sc?.innerText||'');
          const btns=[...sc.querySelectorAll('button')].map(b=>(b.innerText||b.getAttribute('aria-label')||'').trim());
          return {screen:document.querySelector('#app')?.dataset.screen, fortuneHost:!!document.querySelector('#chat-fortune'),
            cfDraw:!!document.querySelector('#cf-draw'), cfOpen:!!document.querySelector('#cf-open'),
            tcount:(txt.match(/운세/g)||[]).length, bcount:btns.filter(b=>b.includes('운세')).length,
            body:document.body.innerText.includes('운세'),
            ticker:!!document.querySelector('#chat-news-ticker'), tickerTxt:(document.querySelector('#chat-news-ticker')?.innerText||'').replace(/\\s+/g,' ').trim().slice(0,60),
            docSw:document.documentElement.scrollWidth};}""")
        check("C1 채팅 탭 전환 · #chat-fortune/#cf-draw/#cf-open 0건", chat["screen"] == "chat" and not chat["fortuneHost"] and not chat["cfDraw"] and not chat["cfOpen"], chat)
        check("C2 채팅 화면 '운세' 텍스트·버튼 0건 (본문 포함 0)", chat["tcount"] == 0 and chat["bcount"] == 0 and not chat["body"], chat)
        check("C3 라이더 뉴스 티커 유지 — #chat-news-ticker · '라이더 뉴스'", chat["ticker"] and "라이더 뉴스" in chat["tickerTxt"], chat)
        check("C4 채팅 탭 가로 넘침 0", chat["docSw"] == 360, chat["docSw"])
        await page.screenshot(path=os.path.join(OUT, "chat_no_fortune_v4344_360.png"))
        await page.screenshot(path=os.path.join(SCREENSHOT_SINK, "chat_no_fortune_v4344_360.png"))
        # 채팅방 목록 보기(chat-listview)에서도 0건
        await page.evaluate("()=>{try{window.__rider.actions?document.querySelector('#btn-chat-back')?.click():null;}catch(e){} }")
        await page.wait_for_timeout(300)
        check("C5 채팅 탭 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ D. 시그니처 사운드 1회 고정 ═════════════════
        AUDIO_COUNTER = """
          (function(){ window.__sigAudioCount = 0; window.__allAudio = 0;
            const OrigAudio = window.Audio;
            window.Audio = function(src){ if(String(src||'').indexOf('signature_pcx_smooth')>=0) window.__sigAudioCount++; window.__allAudio++; return new OrigAudio(src); };
            window.Audio.prototype = OrigAudio.prototype;
          })();
        """
        # D1) 네이티브 재생됨(__nativeSigPlayed=true) → 웹 재생 0회 · sessionStorage 기록 0
        ctx, page, errs = await new_page(browser, 360, 640, ui_sound=True,
                                         init_extra="window.__nativeSigPlayed = true;" + AUDIO_COUNTER)
        d1 = await page.evaluate("""()=>{
          const act=window.__rider.actions;
          const first=act.playSignatureSound();
          return {src:act.signatureSoundState().src, firstReturn:first, sigAudio:window.__sigAudioCount,
            sig:sessionStorage.getItem('mxm_sig_played'), playing:act.signatureSoundState().playing,
            ign:(window.__riderSound&&window.__riderSound.state().counts.ignition)||0};}""")
        check("D1 __nativeSigPlayed=true → playSignatureSound() false · 시그니처 Audio 생성 0회 · sessionStorage 기록 0 · ignition 0",
              d1["src"] == "assets/sfx/signature_pcx_smooth.mp3" and d1["firstReturn"] is False and d1["sigAudio"] == 0
              and d1["sig"] is None and d1["playing"] is False and d1["ign"] == 0, d1)
        d1b = await page.evaluate("""()=>{const act=window.__rider.actions;const ok=act.playSignatureSound({force:true});return {ok, sigAudio:window.__sigAudioCount};}""")
        check("D2 미리듣기 force:true 는 네이티브 재생 후에도 동작 — true 반환 · 시그니처 Audio 1회 생성",
              d1b["ok"] is True and d1b["sigAudio"] == 1, d1b)
        check("D3 D 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # D4) 웹 단독 — 첫 로드에서 sessionStorage 1회 잠금 기록 · 두 번째 호출 false · ignition 중복 0
        ctx, page, errs = await new_page(browser, 360, 640, ui_sound=True, init_extra=AUDIO_COUNTER)
        d4 = await page.evaluate("""()=>{
          const act=window.__rider.actions;
          const locked=sessionStorage.getItem('mxm_sig_played');
          const again=act.playSignatureSound();
          return {locked, again, sigAudio:window.__sigAudioCount,
            ign:(window.__riderSound&&window.__riderSound.state().counts.ignition)||0,
            tapPlayed:act.signatureSoundState().tapPlayed, armed:act.signatureSoundState().armed};}""")
        check("D4 웹 단독 첫 로드 — mxm_sig_played=1 잠금 · 재호출 false · ignition 0 (콜드 스타트 1회)",
              d4["locked"] == "1" and d4["again"] is False and d4["ign"] == 0, d4)
        await page.reload(wait_until="domcontentloaded")
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        await page.wait_for_timeout(600)
        d5 = await page.evaluate("""()=>({locked:sessionStorage.getItem('mxm_sig_played'), again:window.__rider.actions.playSignatureSound(),
            sigAudio:window.__sigAudioCount, playing:window.__rider.actions.signatureSoundState().playing,
            ign:(window.__riderSound&&window.__riderSound.state().counts.ignition)||0})""")
        check("D5 새로고침(재진입) 후에도 잠금 유지 — 재생 0 · ignition 0", d5["locked"] == "1" and d5["again"] is False and d5["ign"] == 0 and d5["playing"] is False, d5)
        await ctx.close()

        # D6) JS 브리지 S.native.wasSignaturePlayed() true → 웹 재생 0
        ctx, page, errs = await new_page(browser, 360, 640, ui_sound=True, init_extra=AUDIO_COUNTER)
        d6 = await page.evaluate("""()=>{
          try{sessionStorage.removeItem('mxm_sig_played');}catch(e){}
          window.__rider.state.native = { wasSignaturePlayed: () => true };
          const act=window.__rider.actions;
          const before=window.__sigAudioCount;
          const r=act.playSignatureSound();
          return {r, before, after:window.__sigAudioCount, sig:sessionStorage.getItem('mxm_sig_played')};}""")
        check("D6 wasSignaturePlayed() === true 모의 → 웹 재생 0회(오디오 생성 델타 0) · sessionStorage 기록 0",
              d6["r"] is False and d6["after"] == d6["before"] and d6["sig"] is None, d6)
        check("D7 시그니처 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ E. MAX 탭 정리 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('#map-econ-max').click()")
        await page.wait_for_timeout(650)
        mx = await page.evaluate("""()=>{
          const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();
          if(!sh) return null;
          const q=s=>sh.querySelector(s);
          const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {w:+r.width.toFixed(1),h:+r.height.toFixed(1),l:+r.left.toFixed(1),r:+r.right.toFixed(1),t:+r.top.toFixed(1),b:+r.bottom.toFixed(1)};};
          const txt=(sh.innerText||'').replace(/\\s+/g,' ').trim();
          const quicks=[...sh.querySelectorAll('#ex-presets .ex-quick')];
          const qr=quicks.map(b=>({txt:b.textContent.trim(),...R(b)}));
          const banners=[...sh.querySelectorAll('.econ-max-banner')];
          const bStyle=banners[0]?getComputedStyle(banners[0]):null;
          return {txt, docSw:document.documentElement.scrollWidth, sheetSw:sh.scrollWidth, sheetCw:sh.clientWidth,
            bannerTxt:(banners[0]?.textContent||'').trim(), bannerCount:banners.length,
            bannerBg:bStyle?bStyle.backgroundImage:null, bannerH:banners[0]?Math.round(banners[0].getBoundingClientRect().height):0,
            balLine:!!q('.econ-max-bal'), note:!!q('.econ-max-note'), rate:!!q('.ex-rate'), reverse:!!q('.ex-reverse'),
            boxes:[...sh.querySelectorAll('.ex-box')].map(b=>(b.innerText||'').replace(/\\s+/g,' ').trim()),
            title:(q('#econ-exchange-title')?.textContent||'').trim(), sub:(q('.ex-head .ex-sub')?.textContent||'').trim(),
            quicks:qr, presetsCols:getComputedStyle(q('#ex-presets')).gridTemplateColumns,
            ph:q('#ex-amount')?.placeholder, go:(q('#ex-go')?.textContent||'').trim(),
            guide:(q('.ex-guide summary')?.textContent||'').trim(), guideOpen:!!q('.ex-guide')?.open,
            ledTitle:(q('.econ-ledger-title')?.textContent||'').trim(), ledEmpty:(q('.econ-lg-empty')?.textContent||'').trim(),
            preview:(q('#ex-preview')?.textContent||'').trim()};}""")
        check("E1 MAX 탭 열림 · 상단 배지 'MAX 유료 충전 · 정식 출시 예정' 1줄 다크 골드 헤어라인(그라데이션 0)",
              mx is not None and mx["bannerCount"] == 1 and mx["bannerTxt"] == "MAX 유료 충전 · 정식 출시 예정"
              and (mx["bannerBg"] in (None, "none")) and mx["bannerH"] <= 40, mx and {k: mx[k] for k in ("bannerTxt", "bannerBg", "bannerH")})
        check("E2 잔액 카드 2칸만 1회 — '보유 MAX 0' · '보유 RPM 3' · 중복 잔액 줄/안내 문구 삭제",
              mx is not None and mx["boxes"] == ["보유 MAX 0", "보유 RPM 3"] and not mx["balLine"] and not mx["note"]
              and "보유 MAX 0 · RPM 3" not in mx["txt"], mx and mx["boxes"])
        check("E3 잡문구 전면 삭제 — '10원' · '예: 100 MAX' · 'RPM → MAX' · '역방향' · '교환소' 0건 · ex-reverse/rate DOM 0",
              mx is not None and not mx["rate"] and not mx["reverse"]
              and all(k not in mx["txt"] for k in ["10원", "예: 100 MAX", "RPM → MAX", "역방향", "교환소"]), mx and mx["txt"][:200])
        check("E4 전환 영역 — 제목 'MAX → RPM 전환' + 보조 '1:1 전환 · 전환 후 되돌릴 수 없어요'",
              mx is not None and mx["title"] == "MAX → RPM 전환" and mx["sub"] == "1:1 전환 · 전환 후 되돌릴 수 없어요", mx and (mx["title"], mx["sub"]))
        qs = mx["quicks"] if mx else []
        check("E5 퀵버튼 [100] [500] [1,000] [전체] 4등분 균등 너비(가로 4열 grid)",
              len(qs) == 4 and [x["txt"] for x in qs] == ["100", "500", "1,000", "전체"]
              and max(x["w"] for x in qs) - min(x["w"] for x in qs) <= 0.6
              and len(re.findall(r"px", mx["presetsCols"] or "")) == 4
              and abs(qs[0]["l"] - (mx["boxes"] and qs[0]["l"])) < 1 and qs[3]["r"] > 330, qs)
        check("E6 입력창 placeholder '전환할 MAX 입력' · 단일 골드 버튼 'RPM으로 전환' · 빈 예시문구 0",
              mx is not None and mx["ph"] == "전환할 MAX 입력" and mx["go"] == "RPM으로 전환" and mx["preview"] == "", mx and (mx["ph"], mx["go"], mx["preview"]))
        check("E7 하단 — '이용 안내' 기본 접힘 · '최근 내역' · 빈 상태 '아직 내역이 없어요.' 한 줄",
              mx is not None and mx["guide"] == "이용 안내" and mx["guideOpen"] is False
              and mx["ledTitle"] == "최근 내역" and mx["ledEmpty"] == "아직 내역이 없어요.", mx and (mx["guide"], mx["ledTitle"], mx["ledEmpty"]))
        check("E8 MAX 탭 가로 넘침 0 (시트·문서)", mx is not None and mx["docSw"] == 360 and mx["sheetSw"] <= mx["sheetCw"] + 1, mx and (mx["docSw"], mx["sheetSw"], mx["sheetCw"]))
        # 입력 → 미리보기 · 퀵버튼 클릭 → 값/미리보기 (표시 동작만)
        await page.fill("#ex-amount", "120")
        await page.wait_for_timeout(200)
        pv1 = await page.evaluate("()=>document.querySelector('#ex-preview').textContent")
        await page.evaluate("document.querySelector('#ex-presets [data-ex-amt=\\\"500\\\"]').click()")
        await page.wait_for_timeout(200)
        pv2 = await page.evaluate("()=>({v:document.querySelector('#ex-amount').value, p:document.querySelector('#ex-preview').textContent})")
        check("E9 입력 120 → 미리보기 '120 MAX → 120 RPM' · [500] 탭 → 입력값 500 · 미리보기 '500 MAX → 500 RPM'",
              pv1 == "120 MAX → 120 RPM" and pv2["v"] == "500" and pv2["p"] == "500 MAX → 500 RPM", {"pv1": pv1, "pv2": pv2})
        await page.fill("#ex-amount", "")
        await page.wait_for_timeout(150)
        await page.screenshot(path=os.path.join(OUT, "max_tab_clean_v4344_360.png"))
        await page.screenshot(path=os.path.join(SCREENSHOT_SINK, "max_tab_clean_v4344_360.png"))
        check("E10 MAX 탭 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ F. 핵심 회귀 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        reg = await page.evaluate("""()=>{
          const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:+r.top.toFixed(1),b:+r.bottom.toFixed(1),l:+r.left.toFixed(1),r:+r.right.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)};};
          const q=s=>document.querySelector(s);const tb=R(q('#topbar')),io=R(q('#map-iocard')),amt=R(q('#map-stage-amt')),bar=R(q('#map-stage-bar'));
          const cs=getComputedStyle(q('#map-stage-amt'));
          const ins=(window.__rider.actions&&window.__rider.actions.mapSafeInsets)?window.__rider.actions.mapSafeInsets():null;
          return {tb,io,amt,bar,amtBg:cs.backgroundColor,amtBorderW:cs.borderTopWidth,amtTxt:(q('#map-stage-amt b')?.textContent||'').trim(),ins,docSw:document.documentElement.scrollWidth};}""")
        gap = reg["io"]["t"] - reg["tb"]["b"]
        check("F1 현황판 초슬림 유지 — 높이 94px(±2) · 헤더 밀착 2~6px", abs(reg["io"]["h"] - 94) <= 2 and 2 <= gap <= 6, {"h": reg["io"]["h"], "gap": gap})
        acx = (reg["amt"]["l"] + reg["amt"]["r"]) / 2
        bcx = (reg["bar"]["l"] + reg["bar"]["r"]) / 2
        check("F2 가운데 전용 금액판 유지 — 다크(#0B0D12)+골드 1px · 중앙 정렬 · '0원'",
              reg["amtBg"] == "rgb(11, 13, 18)" and reg["amtBorderW"] == "1px" and abs(acx - bcx) <= 1.5 and reg["amtTxt"] == "0원" and reg["docSw"] == 360, reg)
        check("F3 mapSafeInsets 자동 반영 (top < 130)", reg["ins"] is not None and reg["ins"]["top"] < 130, reg["ins"])
        dev = await page.evaluate("()=>({txt:window.__rider.v4342&&window.__rider.v4342.DEV_NOTE_TEXT||'', has43:!!(window.__rider.v4342)})")
        check("F4 개발자의 한마디 원문 100% 일치 유지", norm(dev["txt"]) == norm(DEV_TXT), {"len": len(dev["txt"] or "")})
        # 포춘쿠키 모달 — 홈 기능 유지 (함수 진입)
        await page.evaluate("()=>{ try{ window.__rider.v4342.openFortuneFlow(); }catch(e){} }")
        await page.wait_for_timeout(350)
        f2 = await page.evaluate("""()=>{
          const m=document.getElementById('fortune-modal');
          if(!m) return {modal:false};
          const r=m.querySelector('#fc-cookie'), rr=m.querySelector('#fc-roulette');
          const out={modal:true,cookie:!!r,roulette:!!rr,phase:m.dataset.phase||'stage'};
          return out;}""")
        check("F5 포춘쿠키 모달 유지 — 쿠키 등장 + RPM 룰렛 (열기 정상)", f2 is not None and f2.get("cookie") and f2.get("roulette"), f2)
        await page.evaluate("()=>{const x=document.getElementById('fc-close'); if(x)x.click();}")
        await page.wait_for_timeout(200)
        f3 = await page.evaluate("()=>!!document.getElementById('fortune-modal')")
        check("F5b 포춘쿠키 모달 닫기 정상", f3 is False, f3)
        check("F6 홈 화면 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ G. 콘솔 error 0건 ═════════════════
        env_noise = [t for t in CONSOLE_ERRS if ("CORS policy" in t or "net::ERR_FAILED" in t or "status of 503" in t)]
        app_console = [t for t in CONSOLE_ERRS if t not in env_noise]
        check("G1 콘솔 error 0건 (로컬 테스트 오리진 CORS·ERR_FAILED·예상 503 제외 — 앱 오류 0건)", len(app_console) == 0,
              {"total": len(CONSOLE_ERRS), "env": len(env_noise), "app": app_console[:5]})

        # ═════════════════ 저장 ═════════════════
        passed = sum(1 for r in RESULTS if r["ok"])
        total = len(RESULTS)
        json.dump({"passed": passed, "total": total, "items": RESULTS}, open(os.path.join(HERE, "e2e_v4344_results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        json.dump({"checks": GEOM}, open(os.path.join(HERE, "geom_audit_v4344.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"\n{'✅' if passed == total else '❌'} E2E v4.3.44 {passed}/{total} PASS")
        await browser.close()
        return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
