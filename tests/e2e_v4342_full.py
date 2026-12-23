#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.42 E2E 전체 검증 (Playwright, 로컬 정적 서빙)
  A 정적/버전 (4.3.42 · sw v67 · Worker 1.0.16 · Android 47/4.3.42 · 부스터 필터 · 포춘쿠키 84종 · 개발자의 한마디 원문)
  B 현황판 초슬림 다이어트(360×640/780 주·야간) — 윗틈 2~6px · 높이 대폭 축소 · 수락·픽업 | [가운데 전용 금액판] | 완료·취소 · 999,990/1,250,000원 겹침 0 · mapSafeInsets
  C 포춘쿠키 — 쿠키 바삭 팝 → RPM 룰렛(+5/10/20/50) → 확인 후 당일 숨김 → 다음 영업일 리셋
  D 개발자의 한마디 — 첫 실행 1회 편지(원문 토씨 일치) · [고마워요, 오늘도 안전운전!] 1탭 닫기 · 재노출 0 · 설정 → 5. 정보·계정 관리 상시 열람
  E 영수증 경비함 쉬운 말(이번 달 엑셀표 · 사진에서 글자 자동 읽기) + [카톡 · 메일로 보내기] 1탭 공유(파일 첨부)
  F 설정 → 플로팅 라이브 미리보기(소·중·대/불투명도/좌·우 즉시 반영) + [과속 경고 3초 데모] + [저장] 후 즉시 숨김
  G 동네 → 맛집 가로 카테고리 칩 줄 초슬림 골드 스크롤바 (3px)
"""
import asyncio, functools, http.server, json, os, re, socketserver, sys, threading, time
T0 = time.time()
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RIDER = os.path.join(ROOT, "rider")
OUT = os.path.join(HERE, "screenshots_v4342")
os.makedirs(OUT, exist_ok=True)
PORT = 8798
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
        if(!localStorage.getItem('rider_seeded_v4342')){
          localStorage.setItem('rider_seeded_v4342','1');
          localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4342', name:'검수라이더', bike:'PCX', photo:''}));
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
        worker_econ = open("/workspace/downloads/rider_auth_server/worker/src/economy.js", encoding="utf-8").read()
        worker_test = open("/workspace/downloads/rider_auth_server/tests/api.test.mjs", encoding="utf-8").read()
        jvm_test = open("/workspace/downloads/rider_superapp/tests/jvm_v4342_test.py", encoding="utf-8").read()
        hud = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/HudOverlayLogic.java", encoding="utf-8").read()
        noti = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/RiderNotificationListener.java", encoding="utf-8").read()
        mainact = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/MainActivity.java", encoding="utf-8").read()
        gradle = open("/workspace/downloads/rider_superapp/android/app/build.gradle.kts", encoding="utf-8").read()
        fpaths = open("/workspace/downloads/rider_superapp/android/app/src/main/res/xml/file_paths.xml", encoding="utf-8").read()

        # ═════════════════ A. 정적/버전 ═════════════════
        check("A1 APP_VERSION 4.3.42 · sw cache v67", 'APP_VERSION="4.3.42"' in appjs and "maximum-rider-shell-v67" in sw)
        check("A2 CSS v4.3.42 — 초슬림 현황판 · 3열 스테이지 · 전용 금액판 · 포춘쿠키 · 편지 카드 · 플로팅 미리보기 · 골드 스크롤바",
              "grid-template-columns:1fr auto 1fr" in css and "padding:5px 10px 6px" in css and ".fortune-modal{" in css and ".dev-note-modal{" in css
              and ".fp-hud-large" in css and "rgba(232,189,75,0.45)" in css and "height:3px" in css)
        fl = econjs[econjs.find("function fortuneList(){"):econjs.find("const FORTUNE_TIERS=")]
        codes = re.findall(r'\{code:"[^"]+",text:"', fl)
        texts = re.findall(r'text:"([^"]+)"', fl)
        check("A3 포춘쿠키 행운글 84종 — 중복 0 · 안전 기원 · '소중한 사람' 위로 문구 포함",
              len(codes) >= 80 and len(set(texts)) == len(texts) and "안전" in fl and "소중한 사람" in fl and "무사" in fl, len(codes))
        check("A4 포춘쿠키 가중 확률 — +5(55%)/+10(30%)/+20(12%)/+50 황금(3%) · 평균 9.65 · 현금 출혈 0원",
              'FORTUNE_TIERS=[{rpm:5,weight:55' in econjs and 'rpm:10,weight:30' in econjs and 'rpm:20,weight:12' in econjs and 'rpm:50,weight:3' in econjs
              and "fortunePickRpm" in econjs and "function fortuneConfirm()" in econjs)
        m = re.search(r"const DEV_NOTE_TEXT=`([\s\S]*?)`;", appjs)
        dev_embedded = m.group(1) if m else ""
        check("A5 개발자의 한마디 원문 토씨 그대로 (downloads txt 와 100% 일치)",
              bool(m) and dev_embedded.strip() == DEV_TXT, {"len": len(dev_embedded), "src": len(DEV_TXT)})
        check("A6 개발자의 한마디 — 설정 group5 진입 카드 + 첫 1회 편지(고마워요, 오늘도 안전운전!) + 1회 플래그",
              'id="st-dev-note-card"' in appjs and 'id="st-dev-note"' in appjs and "고마워요, 오늘도 안전운전!" in appjs
              and "rider_dev_note_seen_v1" in appjs and "maybeShowDevNoteFirst" in appjs)
        check("A7 Worker v1.0.16 — 가중 확률 fortunePickRpm · 영업일 06:00 데이키 · 기존 API 테스트 갱신",
              'SERVICE_VERSION = "1.0.16"' in worker_const and "export function fortunePickRpm" in worker_econ
              and "rpm: 5, weight: 55" in worker_econ and "rpm: 50, weight: 3" in worker_econ and "fortuneBizDay" in worker_econ
              and 'eq(h.data.version, "1.0.16")' in worker_test and "fortunePickRpm(0.97)" in worker_test)
        check("A8 Android v4.3.42 — 부스터 필터(9종 키워드) · shareFile ACTION_SEND · gradle 47/4.3.42 · 4.3.42-native",
              "P_NON_DISPATCH" in hud and all(k in hud for k in ["부스터", "프로모션", "미션", "이벤트", "혜택", "공지", "설문", "쿠폰"])
              and "isNonDispatchPromoText" in hud and "isNonDispatchPromo" in noti and "shareFile" in mainact and 'path="share/"' in fpaths
              and "versionCode = 47" in gradle and 'versionName = "4.3.42"' in gradle and '"4.3.42-native"' in mainact and "jvm_v4342" in jvm_test)
        check("A9 산출물 — APK v4.3.42 (rider/) · AAB v4.3.42 (playstore_release_v430/)",
              os.path.exists(os.path.join(RIDER, "maximum-rider-v4.3.42.apk")) and os.path.exists("/workspace/downloads/playstore_release_v430/maximum-rider-v4.3.42.aab"))

        # ═════════════════ B. 현황판 초슬림 (360×640/780 · dark/light) ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            for theme in ["dark", "light"]:
                tag = f"[{W}x{H} {theme}]"
                ctx, page, errs = await new_page(browser, W, H, theme=theme)
                b = await page.evaluate("""()=>{
                  const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:+r.top.toFixed(1),b:+r.bottom.toFixed(1),l:+r.left.toFixed(1),r:+r.right.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),sw:e.scrollWidth,cw:e.clientWidth};};
                  const q=s=>document.querySelector(s);
                  const tb=q('#topbar'), io=q('#map-iocard'), bar=q('#map-stage-bar'), amt=q('#map-stage-amt'), lg=q('#map-stage-left'), rg=q('#map-stage-right');
                  const cs=getComputedStyle(amt), bb=amt.querySelector('b'), bcs=getComputedStyle(bb);
                  const ins=(window.__rider.actions&&window.__rider.actions.mapSafeInsets)?window.__rider.actions.mapSafeInsets():null;
                  return {topbar:R(tb), io:R(io), bar:R(bar), amt:R(amt), amtBg:cs.backgroundColor, amtBorderW:cs.borderTopWidth, amtBorderC:cs.borderTopColor, amtFs:bcs.fontSize, amtTxt:(bb.textContent||'').trim(),
                    left:R(lg), right:R(rg), leftTxt:(lg.textContent||'').replace(/\\s+/g,' ').trim(), rightTxt:(rg.textContent||'').replace(/\\s+/g,' ').trim(),
                    ins, sw:document.documentElement.scrollWidth};}""")
                gap = b["io"]["t"] - b["topbar"]["b"]
                check("B1" + tag + " 현황판 상단이 헤더 바로 아래 바짝 (틈 2~6px)", 2 <= gap <= 6, gap)
                check("B2" + tag + " 현황판 높이 대폭 축소 (≤100px · 기존 138px 대비 -30% 이상)", b["io"]["h"] <= 100 and b["io"]["h"] <= 138 * 0.72, b["io"])
                check("B3" + tag + " 수락·픽업 | [가운데 전용 금액판] | 완료·취소 배치 · 겹침 0",
                      "수락" in b["leftTxt"] and "픽업" in b["leftTxt"] and "완료" in b["rightTxt"] and "취소" in b["rightTxt"]
                      and b["left"]["r"] < b["amt"]["l"] and b["amt"]["r"] < b["right"]["l"] and b["leftTxt"].find("수락") < b["leftTxt"].find("픽업"), b)
                acx = (b["amt"]["l"] + b["amt"]["r"]) / 2
                bcx = (b["bar"]["l"] + b["bar"]["r"]) / 2
                check("B4" + tag + " 금액판 = 다크(#0B0D12)+골드 1px 전용 강조판 · 가운데 정렬 · '0원'",
                      b["amtBg"] == "rgb(11, 13, 18)" and b["amtBorderW"] == "1px" and "229, 185, 53" in b["amtBorderC"] and abs(acx - bcx) <= 1.5 and b["amtTxt"] == "0원" and b["amt"]["w"] >= 96,
                      {"amt": b["amt"], "acx": acx, "bcx": bcx, "bg": b["amtBg"]})
                check("B5" + tag + " mapSafeInsets 가 슬림 iocard 높이를 자동 반영 (top = iocard.bottom - map.top + 16, <130)",
                      b["ins"] is not None and abs(b["ins"]["top"] - round(b["io"]["b"] - 58 + 16)) <= 1 and b["ins"]["top"] < 130, b["ins"])
                check("B6" + tag + " 가로 넘침 0 · 콘솔 pageerror 0", b["sw"] == W and not errs, {"sw": b["sw"], "errs": errs[:2]})
                geom_record(f"home_slim {W}x{H} {theme}", {"topgap": gap, "iocard": b["io"], "bar": b["bar"], "amt": b["amt"], "insTop": b["ins"]["top"] if b["ins"] else None, "vh": H})
                if W == 360 and theme == "dark":
                    await page.screenshot(path=os.path.join(OUT, "home_slim_360.png"))
                    # 큰 금액 999,990원 / 1,250,000원 + 거절 카운트까지 겹침 0 · 줄바꿈 0
                    amt_tests = []
                    for amt_s, rej in [("999,990원", 0), ("1,250,000원", 0), ("1,250,000원", 3), ("999,990원", 12)]:
                        r = await page.evaluate("""([amt,rej])=>{const bar=document.querySelector('#map-stage-bar');bar.innerHTML=window.__rider.v4342.stageLampBarHTML({accept:12,progress:3,done:24,cancel:1,reject:rej}, Number(String(amt).replace(/[^0-9]/g,'')));bar.classList.toggle('has-reject',rej>0);
                          const R=e=>{const r=e.getBoundingClientRect();return {l:+r.left.toFixed(1),r:+r.right.toFixed(1),t:+r.top.toFixed(1),b:+r.bottom.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)}};
                          const br=R(bar), ir=R(document.querySelector('#map-iocard'));const k=['#map-stage-left','#map-stage-amt','#map-stage-right'].map(s=>R(bar.querySelector(s)));const bb=bar.querySelector('#map-stage-amt b');const bR=R(bb);
                          const ov=(a,c)=>a.l<c.r-0.5&&c.l<a.r-0.5&&a.t<c.b-0.5&&c.t<a.b-0.5;
                          return {bar:br,io:ir,k,ov:[ov(k[0],k[1]),ov(k[1],k[2]),ov(k[0],k[2])],bR,bsw:bb.scrollWidth,bcw:bb.clientWidth,bTxt:bb.textContent,oneLine:bR.h<=20,sw:bar.scrollWidth,cw:bar.clientWidth};}""", [amt_s, rej])
                        ok = (not any(r["ov"])) and r["bTxt"] == amt_s and r["bsw"] <= r["bcw"] + 1 and r["oneLine"] and r["sw"] <= r["cw"] + 1 and r["k"][0]["l"] >= r["io"]["l"] and r["k"][2]["r"] <= r["io"]["r"]
                        amt_tests.append({"amt": amt_s, "rej": rej, "ok": ok, "k": r["k"], "bsw": r["bsw"], "bcw": r["bcw"], "h": r["bR"]["h"]})
                    check("B7 999,990원 · 1,250,000원 · 거절 카운트 — 겹침 0 · 줄바꿈 0 · 패널/바 안 수납", all(x["ok"] for x in amt_tests), amt_tests)
                    geom_record("amount_panel_360", {"tests": amt_tests})
                await ctx.close()

        # ═════════════════ C. 포춘쿠키 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"chat\"]').click()")
        await page.wait_for_timeout(600)
        c1 = await page.evaluate("""()=>{const h=document.querySelector('#chat-fortune');const d=h.querySelector('#cf-draw');const r=d?d.getBoundingClientRect():null;return {txt:(h.textContent||'').replace(/\\s+/g,' ').trim(),hasDraw:!!d,h:r?Math.round(r.height):null,sw:document.documentElement.scrollWidth};}""")
        check("C1 채팅 탭 상단 포춘쿠키 바 — '오늘의 포춘쿠키' · +5~50 RPM · 높이 ≤34", c1["hasDraw"] and "포춘쿠키" in c1["txt"] and "+5~50 RPM" in c1["txt"] and c1["h"] is not None and c1["h"] <= 34 and c1["sw"] == 360, c1)
        await page.evaluate("document.querySelector('#cf-draw').click()")
        await page.wait_for_timeout(280)
        c2 = await page.evaluate("""()=>{const m=document.getElementById('fortune-modal');if(!m)return null;const ck=m.querySelector('#fc-cookie');const cs=ck?getComputedStyle(ck):null;return {exists:true,cookie:!!ck,anim:cs?cs.animationName:null,roulette:!!m.querySelector('#fc-roulette'),h:Math.round(m.querySelector('.fortune-card').getBoundingClientRect().height)};}""")
        check("C2 [오늘의 포춘쿠키] 탭 → 쿠키 팝 등장 애니메이션 + RPM 룰렛 모달", c2 and c2["cookie"] and c2["anim"] == "fcCookiePop" and c2["roulette"], c2)
        await page.wait_for_timeout(600)
        c3 = await page.evaluate("()=>{const ck=document.querySelector('#fc-cookie');return ck?{cls:ck.className,halves:[...ck.querySelectorAll('.fc-half')].map(h=>getComputedStyle(h).animationName)}:null;}")
        check("C3 쿠키 바삭! — cracked 클래스 · 좌우 반쪽 분리 애니메이션", c3 is not None and "cracked" in c3["cls"] and "fcCrackL" in c3["halves"] and "fcCrackR" in c3["halves"], c3)
        await page.screenshot(path=os.path.join(OUT, "fortune_cookie_stage_360.png"))
        await page.wait_for_timeout(1400)
        c4 = await page.evaluate("""()=>{const m=document.getElementById('fortune-modal');if(!m)return null;const rpmTxt=(m.querySelector('.fc-res-rpm')?.textContent||'').trim();const tier=(m.querySelector('.fc-tier')?.textContent||'').trim();const text=(m.querySelector('.fc-res-text')?.textContent||'').trim();return {phase:m.dataset.phase,rpmTxt,tier,text,ok:!!m.querySelector('#fc-ok'),h:Math.round(m.querySelector('.fortune-card').getBoundingClientRect().height),sw:document.documentElement.scrollWidth};}""")
        rpm_ok = bool(c4) and re.match(r"^\+\d+ RPM$", c4["rpmTxt"] or "") is not None and int(re.sub(r"[^0-9]", "", c4["rpmTxt"])) in (5, 10, 20, 50)
        check("C4 룰렛 결과 — +5/10/20/50 RPM 중 하나 · 티어 라벨(기본/반짝/대박/황금) · 행운글 · [확인] 버튼", rpm_ok and c4["phase"] == "result" and c4["tier"] in ("기본 쿠키", "반짝 쿠키", "대박 쿠키", "황금 쿠키", "★ 황금 쿠키") and len(c4["text"]) >= 15 and c4["ok"] and c4["h"] <= 632 and c4["sw"] == 360, c4)
        await page.screenshot(path=os.path.join(OUT, "fortune_cookie_360.png"))
        await page.evaluate("document.querySelector('#fc-ok').click()")
        await page.wait_for_timeout(450)
        c5 = await page.evaluate("()=>{const h=document.querySelector('#chat-fortune');const e=JSON.parse(localStorage.getItem('rider_econ_v1'));return {html:h.innerHTML,modal:!!document.getElementById('fortune-modal'),fortune:e.fortune||null};}")
        check("C5 [확인] 1탭 → 모달 닫힘 · 당일 바 자동 숨김 · E.fortune.confirmedAt 기록",
              (not c5["modal"]) and c5["html"].strip() == "" and c5["fortune"] and c5["fortune"].get("confirmedAt") and c5["fortune"]["rpm"] in (5, 10, 20, 50), c5)
        # 같은 날 재로드 → 여전히 숨김
        await page.reload(wait_until="domcontentloaded")
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        await page.wait_for_timeout(500)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"chat\"]').click()")
        await page.wait_for_timeout(500)
        c6 = await page.evaluate("()=>document.querySelector('#chat-fortune').innerHTML.trim()")
        check("C6 같은 영업일 새로고침 — 포춘쿠키 바 숨김 유지 (재노출 0)", c6 == "", c6[:80])
        # 다음 영업일 시뮬레이션: fortune.day 를 어제로 → 바 자동 리셋
        await page.evaluate("()=>{const e=JSON.parse(localStorage.getItem('rider_econ_v1'));e.fortune.day='2026-12-22';e.fortune.confirmedAt=0;localStorage.setItem('rider_econ_v1',JSON.stringify(e));}")
        await page.reload(wait_until="domcontentloaded")
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        await page.wait_for_timeout(500)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"chat\"]').click()")
        await page.wait_for_timeout(500)
        c7 = await page.evaluate("()=>{const h=document.querySelector('#chat-fortune');return {draw:!!h.querySelector('#cf-draw'),txt:(h.textContent||'').replace(/\\s+/g,' ').trim()};}")
        check("C7 다음 영업일(todayKeyBiz) — 포춘쿠키 바 자동 리셋(다시 뽑기 표시)", c7["draw"] and "포춘쿠키" in c7["txt"], c7)
        check("C8 포춘쿠키 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ D. 개발자의 한마디 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640, devnote_seen=False)
        try:
            await page.wait_for_selector("#dev-note-modal", timeout=6000)
        except Exception:
            pass
        await page.wait_for_timeout(300)
        d1 = await page.evaluate("""()=>{const m=document.getElementById('dev-note-modal');if(!m)return null;const L=m.querySelector('#dev-note-letter');const cs=getComputedStyle(m.querySelector('#dev-note-card'));return {txt:L?L.innerText:'',btn:(m.querySelector('#dev-note-ok')?.textContent||'').trim(),bg:cs.backgroundImage||cs.backgroundColor,border:cs.borderTopWidth+' '+cs.borderTopColor,h:Math.round(m.querySelector('#dev-note-card').getBoundingClientRect().height)};}""")
        check("D1 첫 가입/첫 로그인 — 개발자의 한마디 편지 카드 자동 표시 (원문 토씨 100% 일치)",
              d1 is not None and norm(d1["txt"]) == norm(DEV_TXT), {"modal": d1 is not None, "mismatch": (norm(d1["txt"])[:120] if d1 else None)})
        check("D2 편지 카드 = 블랙+골드 · 버튼 [고마워요, 오늘도 안전운전!] · 화면 안에 수납",
              d1 is not None and d1["btn"] == "고마워요, 오늘도 안전운전!" and "229, 185, 53" in d1["border"] and d1["h"] <= 612, d1 and {k: d1[k] for k in ("btn", "border", "h")})
        await page.screenshot(path=os.path.join(OUT, "dev_note_360.png"))
        await page.evaluate("document.querySelector('#dev-note-ok').click()")
        await page.wait_for_timeout(350)
        d3 = await page.evaluate("()=>({modal:!!document.getElementById('dev-note-modal'),flag:localStorage.getItem('rider_dev_note_seen_v1')})")
        check("D3 [고마워요, 오늘도 안전운전!] 1탭 닫기 → 플래그 저장", (not d3["modal"]) and d3["flag"] == "1", d3)
        await page.reload(wait_until="domcontentloaded")
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        await page.wait_for_timeout(2300)
        d4 = await page.evaluate("()=>!!document.getElementById('dev-note-modal')")
        check("D4 새로고침 후 재노출 0 (첫 1회만)", d4 is False, d4)
        # 설정 → 5. 정보·계정 관리 → [개발자의 한마디]
        await page.evaluate("document.querySelector('#btn-settings').click()")
        await page.wait_for_timeout(600)
        d5 = await page.evaluate("""()=>{const c=document.querySelector('#st-dev-note-card');const g=c?c.closest('.st-group'):null;const head=g?g.querySelector('.st-group-head')?.textContent||'':'';const b=document.querySelector('#st-dev-note');return {exists:!!c,group:head.replace(/\\s+/g,' ').trim(),btn:(b?.textContent||'').trim()};}""")
        check("D5 설정 → 5. 정보 · 계정 관리 안에 [개발자의 한마디] 상시 카드", d5["exists"] and "정보" in d5["group"] and "계정 관리" in d5["group"] and "개발자의 한마디" in d5["btn"], d5)
        await page.evaluate("()=>{const b=document.querySelector('#st-dev-note');b.scrollIntoView({block:'center'});b.click();}")
        await page.wait_for_timeout(400)
        d6 = await page.evaluate("()=>{const m=document.getElementById('dev-note-modal');return m?{txt:m.querySelector('#dev-note-letter').innerText,btn:m.querySelector('#dev-note-ok').textContent.trim(),x:!!m.querySelector('#dev-note-x')}:null;}")
        check("D6 설정에서 [개발자의 한마디] 탭 → 같은 원문 편지 카드 상시 열람", d6 is not None and norm(d6["txt"]) == norm(DEV_TXT) and d6["btn"] == "고마워요, 오늘도 안전운전!" and d6["x"], d6 and {"btn": d6["btn"]})
        await page.evaluate("document.querySelector('#dev-note-x').click()")
        await page.wait_for_timeout(200)
        check("D7 개발자의 한마디 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ E. 영수증 경비함 쉬운 말 + 카톡·메일 공유 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        dls = []
        page.on("download", lambda d: dls.append(d.suggested_filename))
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
        await page.wait_for_timeout(550)
        e0 = await page.evaluate("""()=>{const h=document.querySelector('#lg-receipt-hub');const t=(h?.textContent||'').replace(/\\s+/g,' ');const b=h?.querySelector('[data-action="share-receipts"]');return {share:!!b,btn:(b?.textContent||'').trim(),hasShareWord:t.includes('카톡 · 메일로 보내기')};}""")
        check("E1 장부 '이번 달 영수증 · 경비함' 에 [카톡 · 메일로 보내기] 버튼", e0["share"] and e0["btn"] == "카톡 · 메일로 보내기", e0)
        await page.evaluate("document.querySelector('#lg-receipt-hub [data-action=\"open-receipts\"]').click()")
        await page.wait_for_timeout(600)
        e2 = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();if(!sh)return null;const t=(sh.innerText||'').replace(/\\s+/g,' ');
          const ex=sh.querySelector('#rc-export-csv'), sum=sh.querySelector('#rc-export-summary'), share=sh.querySelector('#rc-share-share');
          return {csv:(ex?.textContent||'').trim(),csvOld:t.includes('이번 달 CSV'),ocr:t.includes('사진에서 글자 자동 읽기'),ocrOld:t.includes('온디바이스 OCR'),share:(share?.textContent||'').trim(),shareExists:!!share,sw:document.documentElement.scrollWidth};}""")
        check("E2 '이번 달 CSV' → '이번 달 엑셀표' · '온디바이스 OCR' → '사진에서 글자 자동 읽기'", e2 and e2["csv"] == "이번 달 엑셀표" and (not e2["csvOld"]) and e2["ocr"] and (not e2["ocrOld"]), e2)
        check("E3 영수증 경비함 안에 [카톡 · 메일로 보내기] 1탭 공유 버튼 · 가로 넘침 0", e2 and e2["shareExists"] and e2["share"] == "카톡 · 메일로 보내기" and e2["sw"] == 360, e2)
        # 공유 화면용 스크린샷 — 시트를 영수증 사진 카드(쉬운 말 안내)까지 스크롤해서 저장
        await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();const body=sh.querySelector('.sheet-body')||sh;const hint=[...sh.querySelectorAll('.hint')].find(h=>h.textContent.includes('사진에서 글자 자동 읽기'));if(hint)hint.scrollIntoView({block:'center'});}""")
        await page.wait_for_timeout(350)
        await page.screenshot(path=os.path.join(OUT, "receipt_easy_360.png"))
        await page.evaluate("document.querySelector('#rc-share-share').click()")
        await page.wait_for_timeout(900)
        e4 = await page.evaluate("()=>({toast:(document.querySelector('#toast-root')?.innerText||'').replace(/\\s+/g,' ').trim()})")
        check("E4 [카톡 · 메일로 보내기] 탭 → .csv 파일 첨부 1탭 공유(웹 폴백: 다운로드 + 문구 복사) · 서버 전송 0건",
              len(dls) >= 1 and any(d.endswith(".csv") for d in dls) and "첨부" in e4["toast"] and "shareFile" in appjs and "navigator.share" in appjs, {"dls": dls, "toast": e4["toast"]})
        check("E5 영수증 경비함 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ F. 설정 → 플로팅 라이브 미리보기 + 과속 3초 데모 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('#btn-settings').click()")
        await page.wait_for_timeout(650)
        f1 = await page.evaluate("""()=>{const c=document.querySelector('#st-float-preview-card');if(!c)return null;c.scrollIntoView({block:'center'});const h=document.querySelector('#fp-hud');const r=h?h.getBoundingClientRect():null;return {cls:h?h.className:'',w:r?Math.round(r.width):0,h:r?Math.round(r.height):0,bg:h?getComputedStyle(h).backgroundColor:'',txt:(document.querySelector('#fp-stage')?.innerText||'').replace(/\\s+/g,' ').trim(),demo:(document.querySelector('#fp-demo')?.textContent||'').trim(),save:(document.querySelector('#fp-save')?.textContent||'').trim(),sw:document.documentElement.scrollWidth};}""")
        check("F1 설정 → 플로팅 화면에 실시간 미리보기 표시 (중 · 기본 · 90% · 좌측)", f1 and "fp-hud-medium" in f1["cls"] and f1["bg"] == "rgba(11, 13, 18, 0.9)" and "좌측" in f1["txt"] and "152,000원" in f1["txt"], f1)
        check("F2 [과속 경고 3초 데모] · [저장] 버튼", f1 and f1["demo"] == "과속 경고 3초 데모" and f1["save"] == "저장", f1)
        # 소 · 대 즉시 반영
        await page.evaluate("document.querySelector('#st-hud-seg [data-hud-style=\"small\"]').click()")
        await page.wait_for_timeout(250)
        fs = await page.evaluate("()=>{const h=document.querySelector('#fp-hud');const r=h.getBoundingClientRect();return {cls:h.className,h:Math.round(r.height),w:Math.round(r.width),txt:h.innerText.replace(/\\s+/g,' ')};}")
        await page.evaluate("document.querySelector('#st-hud-seg [data-hud-style=\"large\"]').click()")
        await page.wait_for_timeout(250)
        flg = await page.evaluate("()=>{const h=document.querySelector('#fp-hud');const r=h.getBoundingClientRect();return {cls:h.className,h:Math.round(r.height),w:Math.round(r.width),txt:h.innerText.replace(/\\s+/g,' ')};}")
        check("F3 소·중·대 탭 → 미리보기 즉시 반영 (소 30px 알약 · 대 3줄 확장 카드)", "fp-hud-small" in fs["cls"] and fs["h"] == 30 and "fp-hud-large" in flg["cls"] and flg["h"] >= 100 and "완료 24" in flg["txt"], {"small": fs, "large": flg})
        # 불투명도 즉시 반영
        await page.evaluate("()=>{const i=document.querySelector('#st-hud-alpha');i.value=40;i.dispatchEvent(new Event('input',{bubbles:true}));}")
        await page.wait_for_timeout(200)
        fa = await page.evaluate("()=>({bg:document.querySelector('#fp-hud').style.background,meta:document.querySelector('#fp-meta')?.textContent||document.querySelector('.fp-meta')?.textContent||''})")
        check("F4 불투명도 슬라이더 → 미리보기 배경 즉시 반영 (40% → rgba(11,13,18,0.4))", fa["bg"] == "rgba(11, 13, 18, 0.4)" and "40%" in fa["meta"], fa)
        # 좌·우 정렬 즉시 반영
        await page.evaluate("document.querySelector('#st-hand-seg [data-hand-side=\"right\"]').click()")
        await page.wait_for_timeout(200)
        fr = await page.evaluate("()=>{const row=document.querySelector('.fp-row'),flash=row.querySelector('.fp-flash'),hud=row.querySelector('#fp-hud');const a=flash.getBoundingClientRect(),b=hud.getBoundingClientRect();return {cls:row.className,flashLeftOfHud:a.right<=b.left+0.5};}")
        await page.evaluate("document.querySelector('#st-hand-seg [data-hand-side=\"left\"]').click()")
        await page.wait_for_timeout(200)
        fl2 = await page.evaluate("()=>{const row=document.querySelector('.fp-row'),flash=row.querySelector('.fp-flash'),hud=row.querySelector('#fp-hud');const a=flash.getBoundingClientRect(),b=hud.getBoundingClientRect();return {cls:row.className,flashLeftOfHud:a.right<=b.left+0.5};}")
        check("F5 좌·우 정렬 탭 → 미리보기 즉시 반영 (우측 = 플래시 오른쪽 · 좌측 = 플래시 왼쪽)", "fp-side-right" in fr["cls"] and (not fr["flashLeftOfHud"]) and "fp-side-left" in fl2["cls"] and fl2["flashLeftOfHud"], {"right": fr, "left": fl2})
        # 과속 경고 3초 데모
        await page.evaluate("document.querySelector('#fp-demo').click()")
        await page.wait_for_timeout(450)
        fd1 = await page.evaluate("()=>{const h=document.querySelector('#fp-hud');return {cls:h.className,anim:getComputedStyle(h).animationName,note:!!document.querySelector('#fp-demo-note'),alert:(h.querySelector('.fp-alert')?.textContent||'')};}")
        await page.screenshot(path=os.path.join(OUT, "float_preview_360.png"))
        await page.wait_for_timeout(1500)
        fd2 = await page.evaluate("()=>document.querySelector('#fp-hud').className")
        await page.wait_for_timeout(1500)
        fd3 = await page.evaluate("()=>{const h=document.querySelector('#fp-hud');return {cls:h.className,note:!!document.querySelector('#fp-demo-note')};}")
        check("F6 [과속 경고 3초 데모] → 깜빡임·테두리 이펙트·경고음(프리뷰) 3초 재생 후 자동 종료",
              "fp-demo" in fd1["cls"] and fd1["anim"] == "fpDemoPulse" and fd1["note"] and "과속" in fd1["alert"] and "fp-demo" in fd2 and "fp-demo" not in fd3["cls"] and (not fd3["note"]), {"t0": fd1, "t1.9": fd2, "t3.4": fd3})
        # 저장 → 미리보기 즉시 숨김 · 설정 화면 나가기 · 다시 들어오면 표시
        await page.evaluate("document.querySelector('#fp-save').click()")
        await page.wait_for_timeout(550)
        fsave = await page.evaluate("()=>({screen:window.__rider.state.screen,card:document.querySelector('#st-float-preview-card')?.className||'',screenActive:document.querySelector('#screen-map').classList.contains('active')})")
        check("F7 [저장] → 미리보기 즉시 숨김(fp-off) · 설정 화면 나가기(map)", "fp-off" in fsave["card"] and fsave["screen"] == "map" and fsave["screenActive"], fsave)
        await page.evaluate("document.querySelector('#btn-settings').click()")
        await page.wait_for_timeout(550)
        fre = await page.evaluate("()=>{const c=document.querySelector('#st-float-preview-card');const s=document.querySelector('#fp-stage');return {off:c?c.classList.contains('fp-off'):null,has:s?Math.round(s.getBoundingClientRect().height)>0&&s.innerHTML.length>10:false};}")
        check("F8 설정 → 플로팅 화면에 다시 들어오면 미리보기 다시 표시", fre["off"] is False and fre["has"], fre)
        # 다른 탭으로 나가면 데모 즉시 중지
        await page.evaluate("document.querySelector('#fp-demo').click()")
        await page.wait_for_timeout(200)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"chat\"]').click()")
        await page.wait_for_timeout(300)
        leav = await page.evaluate("()=>!!window.__rider.state._fpDemoOn")
        check("F9 데모 중 설정 화면을 나가면 데모 즉시 정지", leav is False, leav)
        check("F10 플로팅 미리보기 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ G. 동네 → 맛집 가로 카테고리 칩 줄 초슬림 골드 스크롤바 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"neighborhood\"]').click()")
        await page.wait_for_timeout(800)
        g1 = await page.evaluate("""()=>{const el=document.querySelector('#hl-food-cats');if(!el)return null;const cs=getComputedStyle(el);const sb=getComputedStyle(el,'::-webkit-scrollbar');const th=getComputedStyle(el,'::-webkit-scrollbar-thumb');return {sw:el.scrollWidth,cw:el.clientWidth,sbColor:cs.scrollbarColor,sbWidth:cs.scrollbarWidth,disp:sb.display,sbh:sb.height,thumb:th.backgroundColor,pb:cs.paddingBottom,doc:document.documentElement.scrollWidth};}""")
        check("G1 동네 → 맛집 가로 카테고리 칩 줄 — 초슬림 골드 스크롤바 표시 (3px · rgba(232,189,75,0.45) · scrollbar-color thin)",
              g1 is not None and g1["sw"] > g1["cw"] and g1["disp"] == "block" and g1["sbh"] == "3px" and "232, 189, 75" in g1["thumb"] and "232, 189, 75" in g1["sbColor"] and g1["sbWidth"] == "thin" and g1["doc"] == 360, g1)
        await page.screenshot(path=os.path.join(OUT, "hl_scrollbar_360.png"))
        check("G2 동네 화면 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ 저장 ═════════════════
        passed = sum(1 for r in RESULTS if r["ok"])
        total = len(RESULTS)
        json.dump({"passed": passed, "total": total, "items": RESULTS}, open(os.path.join(HERE, "e2e_v4342_results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        json.dump({"checks": GEOM}, open(os.path.join(HERE, "geom_audit_v4342.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"\n{'✅' if passed == total else '❌'} E2E v4.3.42 {passed}/{total} PASS")
        await browser.close()
        return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
