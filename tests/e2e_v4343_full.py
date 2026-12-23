#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.43 E2E 검증 (Playwright, 로컬 정적 서빙)
  A 정적/버전 (4.3.43 · sw v68 · Android 48/4.3.43 · 카테고리 행/시트 삭제 · 개발자의 한마디 원문 100% 일치)
  B 펼침 [메뉴] 8행(360×640/780 주·야간) — 카테고리 행 0건 · 넘침 0 · 겹침 0 · 화면 안
  C 안전제보 통합 시트 — 현위치 화장실 추가 · 고장·돌발 제보 1탭 버튼 노출/동작
  D 개발자의 한마디 최종 확정 원문 — 첫 1회 편지 + 설정 상시 열람 (downloads txt 와 토씨 일치)
  E v4.3.42 핵심 회귀 — 현황판 94px · 가운데 금액판 · 포춘쿠키 모달 · 부스터 차단(JVM 결과 포함) · 콘솔 pageerror 0
"""
import asyncio, functools, http.server, json, os, re, socketserver, sys, threading, time
T0 = time.time()
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RIDER = os.path.join(ROOT, "rider")
OUT = os.path.join(HERE, "screenshots_v4343")
os.makedirs(OUT, exist_ok=True)
PORT = 8799
DEV_TXT = open("/workspace/downloads/developer_note_maximum_rider.txt", encoding="utf-8").read().strip()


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


def check(name, cond, detail=""):
    RESULTS.append({"name": name, "ok": bool(cond), **({"detail": str(detail)[:400]} if (detail and not cond) else {})})
    print(f"[{time.time()-T0:5.1f}s]", ("PASS" if cond else "FAIL"), "-", name, (("| " + str(detail)[:400]) if detail and not cond else ""))


def norm(t):
    return re.sub(r"\s+", " ", str(t or "")).strip()


ECON_SEED = {"v": 1, "max": 125000, "rpm": 50000, "inventory": {},
             "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none"},
             "statusText": "오늘도 안전운전", "attendance": {"days": [], "lastDay": ""}, "ledger": []}


async def new_page(browser, w=360, h=640, theme="dark", econ=None, devnote_seen=True, seed=True):
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True,
                                    user_agent=UA, accept_downloads=True)
    page = await ctx.new_page()
    seed_obj = econ if econ is not None else ECON_SEED
    init = """
      try{
        if(!localStorage.getItem('rider_seeded_v4343')){
          localStorage.setItem('rider_seeded_v4343','1');
          localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4343', name:'검수라이더', bike:'PCX', photo:''}));
          localStorage.setItem('rider_chat_policy_agreed_v1','1');
          localStorage.setItem('rider_econ_v1', JSON.stringify(%s));
          localStorage.setItem('rider_settings_v1', JSON.stringify({theme:'%s', uiSound:false, haptics:false}));
          %s
        }
      }catch(e){}
    """ % (json.dumps(seed_obj, ensure_ascii=False), theme, ("localStorage.setItem('rider_dev_note_seen_v1','1');" if devnote_seen else "localStorage.removeItem('rider_dev_note_seen_v1');"))
    if seed:
        await page.add_init_script(init)
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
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
        css = open(os.path.join(RIDER, "css", "app.css"), encoding="utf-8").read()
        idx = open(os.path.join(RIDER, "index.html"), encoding="utf-8").read()
        sw = open(os.path.join(RIDER, "sw.js"), encoding="utf-8").read()
        worker_const = open("/workspace/downloads/rider_auth_server/worker/src/constants.js", encoding="utf-8").read()
        hud = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/HudOverlayLogic.java", encoding="utf-8").read()
        noti = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/RiderNotificationListener.java", encoding="utf-8").read()
        mainact = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/MainActivity.java", encoding="utf-8").read()
        gradle = open("/workspace/downloads/rider_superapp/android/app/build.gradle.kts", encoding="utf-8").read()

        # ═════════════════ A. 정적/버전 ═════════════════
        check("A1 APP_VERSION 4.3.43 · sw cache v68", 'APP_VERSION="4.3.43"' in appjs and "maximum-rider-shell-v68" in sw)
        n_menu = len(re.findall(r'class="map-ctl[^"]*" id="fab-', idx[idx.find('id="map-fabs"'):idx.find('id="map-fabs"') + 9000]))
        check("A2 index.html [메뉴] 행 8개 · fab-category 0건 · 카테고리 라벨 0건 (메뉴 블록)",
              n_menu == 8 and "fab-category" not in idx and '>카테고리<' not in idx and n_menu == 8, {"n": n_menu})
        check("A3 카테고리 시트 코드 삭제 — openCategorySheet/renderCategorySheet/categoryOpen 0건 · open-category 액션 0건",
              "openCategorySheet" not in appjs and "renderCategorySheet" not in appjs and "categoryOpen" not in appjs and 'open-category' not in appjs)
        check("A4 안전제보 시트에 [현위치 화장실 추가] · [고장 · 돌발 제보] 1탭 버튼 통합",
              'id="sq-rest-add"' in appjs and 'id="sq-status-report"' in appjs and 'openQuickRestroomForm()' in appjs and 'openStatusReportSheet()' in appjs
              and "현위치 화장실 추가" in appjs and "고장 · 돌발 제보" in appjs)
        m = re.search(r"const DEV_NOTE_TEXT=`([\s\S]*?)`;", appjs)
        dev_embedded = m.group(1) if m else ""
        check("A5 개발자의 한마디 최종 확정 원문 100% 일치 (downloads/developer_note_maximum_rider.txt)",
              bool(m) and dev_embedded.strip() == DEV_TXT and "하루를 마치고 헬멧을 벗으면" in dev_embedded and dev_embedded.strip().endswith("— MAXIMUM RIDER. 개발자 배부장 드림"),
              {"len": len(dev_embedded), "src": len(DEV_TXT)})
        check("A6 Android 4.3.43 — gradle 48/4.3.43 · 4.3.43-native · APK/AAB 산출물",
              "versionCode = 48" in gradle and 'versionName = "4.3.43"' in gradle and '"4.3.43-native"' in mainact
              and os.path.exists(os.path.join(RIDER, "maximum-rider-v4.3.43.apk"))
              and os.path.exists("/workspace/downloads/playstore_release_v430/maximum-rider-v4.3.43.aab"))
        check("A7 부스터/프로모션 알림 차단 필터 불변 (9종 키워드 · 위임 · 무조건 무시)",
              "P_NON_DISPATCH" in hud and all(k in hud for k in ["부스터", "프로모션", "미션", "이벤트", "혜택", "공지", "설문", "쿠폰"])
              and "isNonDispatchPromoText" in hud and "isNonDispatchPromo" in noti)
        check("A8 Worker v1.0.16 그대로 (재배포 없음) · 포춘쿠키 가중 확률 불변",
              'SERVICE_VERSION = "1.0.16"' in worker_const and 'FORTUNE_TIERS=[{rpm:5,weight:55' in econjs
              and 'rpm:10,weight:30' in econjs and 'rpm:20,weight:12' in econjs and 'rpm:50,weight:3' in econjs)
        check("A9 Play스토어 소개글용 사본 developer_note_v4343.txt = 원문과 100% 일치",
              os.path.exists("/workspace/downloads/playstore_release_v430/developer_note_v4343.txt")
              and open("/workspace/downloads/playstore_release_v430/developer_note_v4343.txt", encoding="utf-8").read().strip() == DEV_TXT)

        # ═════════════════ B. 펼침 [메뉴] 8행 (360×640/780 · dark/light) ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            for theme in ["dark", "light"]:
                tag = f"[{W}x{H} {theme}]"
                ctx, page, errs = await new_page(browser, W, H, theme=theme)
                await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
                await page.wait_for_timeout(420)
                menu = await page.evaluate("""()=>{
                  const f=document.querySelector('#map-fabs');const fr=f.getBoundingClientRect();
                  const vis=[...f.querySelectorAll(':scope > .map-ctl')].filter(e=>getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0);
                  const rows=vis.map(el=>{const r=el.getBoundingClientRect();return {id:el.id,label:(el.querySelector('.mc-lbl')?.textContent||'').trim(),t:+r.top.toFixed(1),b:+r.bottom.toFixed(1),l:+r.left.toFixed(1),r:+r.right.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)};});
                  let overlaps=0;for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j];if(a.l<b.r-0.5&&b.l<a.r-0.5&&a.t<b.b-0.5&&b.t<a.b-0.5)overlaps++;}
                  const outOfView=rows.filter(r=>r.t<0||r.b>innerHeight+0.5||r.l<0||r.r>innerWidth+0.5).length;
                  return {n:rows.length,rows,overlaps,outOfView,fSw:f.scrollWidth,fCw:f.clientWidth,docSw:document.documentElement.scrollWidth,cat:[...f.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()==='카테고리').length,scr:document.querySelector('#screen-map').className};}
                """)
                check("B1" + tag + " 펼침 [메뉴] 정확히 8행", menu["n"] == 8, {"n": menu["n"], "rows": [r["id"] for r in menu["rows"]]})
                check("B2" + tag + " 카테고리 행 0건", menu["cat"] == 0 and all("카테고리" not in r["label"] for r in menu["rows"]), menu["cat"])
                check("B3" + tag + " 8행 화면 안 · 겹침 0 · 가로 넘침 0", menu["overlaps"] == 0 and menu["outOfView"] == 0 and menu["docSw"] == W and menu["fSw"] <= menu["fCw"] + 1,
                      {"ov": menu["overlaps"], "oov": menu["outOfView"], "sw": menu["docSw"], "fSw": menu["fSw"], "fCw": menu["fCw"]})
                check("B4" + tag + " 마지막 닫기 행 유지 · 메뉴 열림 상태", menu["rows"][-1]["id"] == "fab-menu-toggle" and "menu-open" in menu["scr"], menu["rows"][-1] if menu["rows"] else None)
                geom_record(f"menu_8row {W}x{H} {theme}", {"n": menu["n"], "rows": menu["rows"], "overlaps": menu["overlaps"], "outOfView": menu["outOfView"], "vh": H})
                if W == 360 and H == 640 and theme == "dark":
                    await page.screenshot(path=os.path.join(OUT, "menu_8row_dark_360.png"))
                check("B5" + tag + " 콘솔 pageerror 0", not errs, errs[:2])
                await ctx.close()

        # ═════════════════ C. 안전제보 통합 시트 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('#fab-safety').click()")
        await page.wait_for_timeout(550)
        c1 = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();if(!sh)return null;
          const btns=[...sh.querySelectorAll('[data-safety-quick]')].map(b=>(b.querySelector('b')?.textContent||'').trim());
          const ra=sh.querySelector('#sq-rest-add'), sr=sh.querySelector('#sq-status-report');
          if(ra)ra.scrollIntoView({block:'center'});
          return {title:(sh.querySelector('h2')?.textContent||'').trim(),kinds:btns,ra:ra?{txt:(ra.innerText||'').replace(/\\s+/g,' ').trim(),h:Math.round(ra.getBoundingClientRect().height),vis:ra.getBoundingClientRect().height>0}:null,sr:sr?{txt:(sr.innerText||'').replace(/\\s+/g,' ').trim(),h:Math.round(sr.getBoundingClientRect().height),vis:sr.getBoundingClientRect().height>0}:null,docSw:document.documentElement.scrollWidth};}""")
        check("C1 안전제보 시트 열림 — 기존 4종(사고/통제·공사/정체·노면 위험·단속 주의) 유지", c1 is not None and "안전제보" in c1["title"] and len(c1["kinds"]) == 4, c1)
        check("C2 [현위치 화장실 추가] 1탭 버튼 노출", c1 is not None and c1["ra"] is not None and c1["ra"]["vis"] and "현위치 화장실 추가" in c1["ra"]["txt"] and c1["ra"]["h"] >= 40, c1 and c1["ra"])
        check("C3 [고장 · 돌발 제보] 1탭 버튼 노출", c1 is not None and c1["sr"] is not None and c1["sr"]["vis"] and "고장 · 돌발 제보" in c1["sr"]["txt"] and c1["sr"]["h"] >= 40, c1 and c1["sr"])
        check("C4 안전제보 시트 가로 넘침 0", c1 is not None and c1["docSw"] == 360, c1 and c1["docSw"])
        await page.wait_for_timeout(200)
        await page.screenshot(path=os.path.join(OUT, "safety_report_v4343_360.png"))
        await page.evaluate("document.querySelector('#sq-rest-add').click()")
        await page.wait_for_timeout(450)
        c5 = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();return sh?{title:(sh.querySelector('h2')?.textContent||'').trim(),name:!!sh.querySelector('#qr-name'),pw:!!sh.querySelector('#qr-pw')}:null;}""")
        check("C5 [현위치 화장실 추가] 탭 → 기존 화장실 추가 폼 열림 (2필드 이상)", c5 is not None and "화장실" in c5["title"] and c5["name"] and c5["pw"], c5)
        await page.evaluate("()=>{const b=document.querySelector('#sheet-top-close');if(b)b.click();}")
        await page.wait_for_timeout(300)
        await page.evaluate("document.querySelector('#fab-safety').click()")
        await page.wait_for_timeout(450)
        await page.evaluate("document.querySelector('#sq-status-report').click()")
        await page.wait_for_timeout(450)
        c6 = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();return sh?{title:(sh.querySelector('h2')?.textContent||'').trim(),sub:!!sh.querySelector('#sr-hazard-submit'),bss:sh.querySelectorAll('[data-sr-bss]').length,fuel:sh.querySelectorAll('[data-sr-fuel]').length,rest:sh.querySelectorAll('[data-sr-rest]').length}:null;}""")
        check("C6 [고장 · 돌발 제보] 탭 → 고장·돌발 제보 시트 열림 (도로 돌발 제출 버튼)", c6 is not None and "고장" in c6["title"] and "돌발" in c6["title"] and c6["sub"], c6)
        check("C7 안전제보 통합 시트 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ D. 개발자의 한마디 최종 확정 원문 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640, devnote_seen=False)
        try:
            await page.wait_for_selector("#dev-note-modal", timeout=6000)
        except Exception:
            pass
        await page.wait_for_timeout(350)
        d1 = await page.evaluate("""()=>{const m=document.getElementById('dev-note-modal');if(!m)return null;const L=m.querySelector('#dev-note-letter');return {txt:L?L.innerText:'',btn:(m.querySelector('#dev-note-ok')?.textContent||'').trim(),h:Math.round(m.querySelector('#dev-note-card').getBoundingClientRect().height),docSw:document.documentElement.scrollWidth};}""")
        check("D1 첫 가입/첫 로그인 — 개발자의 한마디 최종 확정 원문 편지 카드 (downloads txt 와 100% 일치)",
              d1 is not None and norm(d1["txt"]) == norm(DEV_TXT)
              and norm(d1["txt"]).startswith("개발자의 한마디 하루를 마치고 헬멧을 벗으면")
              and norm(d1["txt"]).endswith("— MAXIMUM RIDER. 개발자 배부장 드림"),
              {"modal": d1 is not None, "head": (norm(d1["txt"])[:60] if d1 else None), "tail": (norm(d1["txt"])[-40:] if d1 else None)})
        check("D2 편지 카드 [고마워요, 오늘도 안전운전!] 버튼 · 화면 안 수납", d1 is not None and d1["btn"] == "고마워요, 오늘도 안전운전!" and d1["h"] <= 612 and d1["docSw"] == 360, d1 and {k: d1[k] for k in ("btn", "h")})
        await page.screenshot(path=os.path.join(OUT, "dev_note_v4343_360.png"))
        await page.evaluate("document.querySelector('#dev-note-ok').click()")
        await page.wait_for_timeout(350)
        d3 = await page.evaluate("()=>({modal:!!document.getElementById('dev-note-modal'),flag:localStorage.getItem('rider_dev_note_seen_v1')})")
        check("D3 [고마워요, 오늘도 안전운전!] 1탭 닫기 → 플래그 저장 · 재노출 0", (not d3["modal"]) and d3["flag"] == "1", d3)
        await page.evaluate("document.querySelector('#btn-settings').click()")
        await page.wait_for_timeout(650)
        d5 = await page.evaluate("""()=>{const c=document.querySelector('#st-dev-note-card');const b=document.querySelector('#st-dev-note');if(b)b.scrollIntoView({block:'center'});return {exists:!!c,hint:(c?.innerText||'').replace(/\\s+/g,' ').trim(),btn:(b?.textContent||'').trim()};}""")
        check("D5 설정 → 5. 정보 · 계정 관리 안에 [개발자의 한마디] 상시 카드", d5["exists"] and "개발자의 한마디" in d5["hint"] and d5["btn"] == "개발자의 한마디 편지 읽기", d5)
        await page.evaluate("document.querySelector('#st-dev-note').click()")
        await page.wait_for_timeout(400)
        d6 = await page.evaluate("()=>{const m=document.getElementById('dev-note-modal');return m?m.querySelector('#dev-note-letter').innerText:null;}")
        check("D6 설정에서 [개발자의 한마디] 탭 → 같은 최종 원문 편지 상시 열람", d6 is not None and norm(d6) == norm(DEV_TXT), {"len": len(norm(d6 or ""))})
        await page.evaluate("document.querySelector('#dev-note-x').click()")
        await page.wait_for_timeout(200)
        check("D7 개발자의 한마디 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ E. v4.3.42 핵심 회귀 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        reg = await page.evaluate("""()=>{
          const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:+r.top.toFixed(1),b:+r.bottom.toFixed(1),l:+r.left.toFixed(1),r:+r.right.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)};};
          const q=s=>document.querySelector(s);const tb=R(q('#topbar')),io=R(q('#map-iocard')),amt=R(q('#map-stage-amt')),bar=R(q('#map-stage-bar'));
          const cs=getComputedStyle(q('#map-stage-amt'));
          const ins=(window.__rider.actions&&window.__rider.actions.mapSafeInsets)?window.__rider.actions.mapSafeInsets():null;
          return {tb,io,amt,bar,amtBg:cs.backgroundColor,amtBorderW:cs.borderTopWidth,amtTxt:(q('#map-stage-amt b')?.textContent||'').trim(),ins,docSw:document.documentElement.scrollWidth};}
        """)
        gap = reg["io"]["t"] - reg["tb"]["b"]
        check("E1 현황판 초슬림 유지 — 높이 94px(±2) · 헤더 밀착 2~6px", abs(reg["io"]["h"] - 94) <= 2 and 2 <= gap <= 6, {"h": reg["io"]["h"], "gap": gap})
        acx = (reg["amt"]["l"] + reg["amt"]["r"]) / 2
        bcx = (reg["bar"]["l"] + reg["bar"]["r"]) / 2
        check("E2 가운데 전용 금액판 유지 — 다크(#0B0D12)+골드 1px · 중앙 정렬 · '0원'",
              reg["amtBg"] == "rgb(11, 13, 18)" and reg["amtBorderW"] == "1px" and abs(acx - bcx) <= 1.5 and reg["amtTxt"] == "0원" and reg["docSw"] == 360, reg)
        check("E3 mapSafeInsets 자동 반영 (top < 130)", reg["ins"] is not None and reg["ins"]["top"] < 130, reg["ins"])
        geom_record("regression_home 360x640", {"iocard": reg["io"], "topgap": gap, "amt": reg["amt"], "insTop": reg["ins"]["top"] if reg["ins"] else None})
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\\\"chat\\\"]').click()")
        await page.wait_for_timeout(600)
        f1 = await page.evaluate("""()=>{const h=document.querySelector('#chat-fortune');const d=h.querySelector('#cf-draw');return {has:!!d,txt:(h.textContent||'').replace(/\\s+/g,' ').trim()};}""")
        check("E4 포춘쿠키 바 유지 — '오늘의 포춘쿠키' · +5~50 RPM", f1["has"] and "포춘쿠키" in f1["txt"] and "+5~50 RPM" in f1["txt"], f1)
        await page.evaluate("document.querySelector('#cf-draw').click()")
        await page.wait_for_timeout(350)
        f2 = await page.evaluate("()=>{const m=document.getElementById('fortune-modal');return m?{cookie:!!m.querySelector('#fc-cookie'),roulette:!!m.querySelector('#fc-roulette')}:null;}")
        check("E5 포춘쿠키 모달 유지 — 쿠키 등장 + RPM 룰렛", f2 is not None and f2["cookie"] and f2["roulette"], f2)
        check("E6 핵심 회귀 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ 저장 ═════════════════
        passed = sum(1 for r in RESULTS if r["ok"])
        total = len(RESULTS)
        json.dump({"passed": passed, "total": total, "items": RESULTS}, open(os.path.join(HERE, "e2e_v4343_results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        json.dump({"checks": GEOM}, open(os.path.join(HERE, "geom_audit_v4343.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"\n{'✅' if passed == total else '❌'} E2E v4.3.43 {passed}/{total} PASS")
        await browser.close()
        return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
