#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.39 E2E 전체 검증 (Playwright, 로컬 정적 서빙)
  A 정적/버전(4.3.39 · sw v64)
  B 지도 [메뉴] 슬림 1열 세로 스택 (360×640/360×780 주·야간 · 38px 행 · 112px 폭 · 겹침/잘림 0)
  C 상단 현황판 넉넉한 여백 + 5칸 대칭 [수락|픽업|오늘 금액|완료|취소] · 왼쪽 정렬선 · 긴 금액 잘림 0
  D 가운데 오늘 금액 칸 탭 → 장부(수익기록) 이동 · 장부 중복 [수락픽업완료취소]·[오늘 순수익] 카드 숨김
  E [메뉴] 10초 자동 접힘 · 탭 이동 시 닫힘
  F 카메라 3버튼 가로 팝업 · G 센터 가로 칩 바 · H 실시간 콜 필터 칩 바
  I 토스트 화면 정가운데 · '방 방에' 중복 제거
  J SFX: sfx() 80ms dedupe · 전역 클릭음 1탭=1소리(메뉴/내부/카메라/탭/설정) · 스크롤 중 0소리(달력·내 포인트)
  K 친구 초대 +600 RPM · 최대 5명(3,000 RPM) · 5회 후 보상 안내 숨김/초대 버튼 유지 · P→RPM·'원 상당' 제거
  L 장부 달력 날짜 → 일별 내역 [+ 추가 수입 입력] → 추가 수입 입력/저장 → 그 날짜 총수입·달력 반영
"""
import asyncio, threading, functools, http.server, socketserver, json, os, sys, re, time
T0 = time.time()
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RIDER = os.path.join(ROOT, "rider")
OUT = os.path.join(HERE, "screenshots_v4339")
os.makedirs(OUT, exist_ok=True)
PORT = 8799


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
SRV = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{PORT}/index.html"
UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"

RESULTS = []


def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail))
    print(f"[{time.time()-T0:5.1f}s]", ("PASS" if cond else "FAIL"), "-", name, (("| " + str(detail)[:420]) if detail and not cond else ""))


ECON_SEED = {"v": 1, "max": 125000, "rpm": 50000, "inventory": {},
             "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none"},
             "statusText": "오늘도 안전운전", "attendance": {"days": [], "lastDay": ""}, "ledger": []}


async def new_page(browser, w=360, h=640, extra_init="", theme="dark", econ=None):
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
    page = await ctx.new_page()
    seed = econ if econ is not None else ECON_SEED
    init = """
      try{
        localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4339', name:'검수라이더', bike:'PCX', photo:''}));
        localStorage.setItem('rider_chat_policy_agreed_v1','1');
        localStorage.setItem('rider_econ_v1', JSON.stringify(%s));
        localStorage.setItem('rider_settings_v1', JSON.stringify({theme:'%s', uiSound:true, haptics:true}));
        %s
      }catch(e){}
    """ % (json.dumps(seed, ensure_ascii=False), theme, extra_init)
    await page.add_init_script(init)
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(URL, wait_until="domcontentloaded", timeout=40000)
    try:
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    except Exception:
        pass
    await page.wait_for_timeout(650)
    return ctx, page, errs


async def sound_total(page):
    return await page.evaluate("()=>{const s=window.__rider.getState().sound||{};const c=s.counts||{};let n=0;for(const k in c)n+=c[k]||0;return n;}")


async def sound_delta(page, action):
    b = await sound_total(page)
    await action()
    await page.wait_for_timeout(140)
    a = await sound_total(page)
    return a - b


def overlap(a, b):
    return a["l"] < b["r"] - 0.5 and b["l"] < a["r"] - 0.5 and a["t"] < b["b"] - 0.5 and b["t"] < a["b"] - 0.5


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, args=["--no-sandbox"])
        appjs = open(os.path.join(RIDER, "js", "app.js"), encoding="utf-8").read()
        utiljs = open(os.path.join(RIDER, "js", "util.js"), encoding="utf-8").read()
        econjs = open(os.path.join(RIDER, "js", "economy.js"), encoding="utf-8").read()
        sw = open(os.path.join(RIDER, "sw.js"), encoding="utf-8").read()
        css = open(os.path.join(RIDER, "css", "app.css"), encoding="utf-8").read()
        idx = open(os.path.join(RIDER, "index.html"), encoding="utf-8").read()

        # ═════════════════ A. 정적/버전 ═════════════════
        check("A1 APP_VERSION 4.3.39 · sw cache v64", 'APP_VERSION="4.3.39"' in appjs and "maximum-rider-shell-v64" in sw)
        check("A2 CSS: 메뉴 1열(112px·38px)·5칸 대칭(minmax 104px 2.2fr)·토스트 중앙·장부 중복 블록/오늘 순수익 숨김",
              "width:112px !important" in css and "grid-template-columns:1fr 1fr minmax(104px,2.2fr) 1fr 1fr !important" in css
              and "translate(-50%,-50%) !important" in css and ".lg-stage-bar" in css and ".ledger-hero" in css)
        check("A3 유틸: toast 위치 계산 제거(--toast-top) · app: sfx 80ms dedupe · 클릭 전용 + 8px 스크롤 가드",
              "--toast-top" not in utiljs and "_sfxFam" in appjs and "_btnSfxMoved" in appjs and "8)" not in appjs.split("_btnSfxMoved")[0][-20:] if False else ("--toast-top" not in utiljs and "_sfxFam" in appjs and "_btnSfxMoved" in appjs and ">8" in appjs))
        check("A4 '방 방에' 중복 제거 · +600 RPM · 최대 5명 · 광고 RPM · 원 상당 제거 · 초대 5회 상한 상수",
              "방$" in appjs and "+600 RPM" in appjs and "INVITE_REWARD_CAP=5" in appjs and "REFERRAL_POINTS=600" in appjs
              and "원 상당" not in idx and "원 상당" not in appjs and "광고 보고 RPM 받기 · 1회 +10 RPM" in idx and "referralRpm:600" in econjs)
        check("A5 장부 달력 일별 [+ 추가 수입 입력] 버튼 + 추가 수입 입력/저장 시트",
              'id="biz-add-income"' in idx and 'data-action="add-income-day"' in idx and 'title:cur?"추가 수입 수정":"추가 수입 입력"' in appjs and 'id="pm-save">${cur ? "수정 저장" : "추가 수입 저장"}' in appjs)

        # ═════════════════ B. 메뉴 1열 세로 스택 기하 (360×640/360×780 × dark/light) ═════════════════
        menu_geom = []
        for (W, H) in [(360, 640), (360, 780)]:
            for theme in ["dark", "light"]:
                ctx, page, errs = await new_page(browser, W, H, theme=theme)
                await page.evaluate(f"window.__rider.actions.setThemeMode('{theme}')")
                await page.wait_for_timeout(250)
                await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
                await page.wait_for_timeout(450)
                g = await page.evaluate("""()=>{
                  const q=s=>document.querySelector(s);const R=el=>{const r=el.getBoundingClientRect();return{l:Math.round(r.left*10)/10,t:Math.round(r.top*10)/10,r:Math.round(r.right*10)/10,b:Math.round(r.bottom*10)/10,w:Math.round(r.width*10)/10,h:Math.round(r.height*10)/10};};
                  const items=[...document.querySelectorAll('#map-fabs.open .map-ctl')];
                  const rects=items.map(R);
                  const rows=items.map(el=>{const lbl=el.querySelector('.mc-lbl');const svg=[...el.querySelectorAll('.mc-svg')].find(x=>x.getBoundingClientRect().width>0)||el.querySelector('.mc-svg');const lr=lbl.getBoundingClientRect();const sr=svg.getBoundingClientRect();const er=el.getBoundingClientRect();
                    return {id:el.id,txt:lbl.textContent.trim(),h:Math.round(er.height*10)/10,w:Math.round(er.width*10)/10,l:Math.round(er.left*10)/10,t:Math.round(er.top*10)/10,svgCy:Math.round((sr.top+sr.height/2)*10)/10,lblCy:Math.round((lr.top+lr.height/2)*10)/10,svgL:Math.round(sr.left),lblL:Math.round(lr.left),
                      clip:(lbl.scrollWidth>lbl.clientWidth+1)||(el.scrollWidth>el.clientWidth+1)};});
                  const fab=R(q('#map-fabs'));const card=R(q('#map-iocard'));const tab=R(q('#tabbar'));const top=R(q('#topbar'));const safety=R(q('#fab-safety'));
                  const ov=(a,b)=>a.l<b.r-0.5&&b.l<a.r-0.5&&a.t<b.b-0.5&&b.t<a.b-0.5;
                  let inOv=false;for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)if(ov(rects[i],rects[j]))inOv=true;
                  const other=rects.some(r=>ov(r,card)||ov(r,tab)||ov(r,top)||(safety.w>0&&ov(r,safety)));
                  const singleCol=rows.every((r,i)=>i===0||rows[i-1].t<r.t)&&rows.every(r=>Math.abs(r.l-rows[0].l)<1);
                  const hOk=rows.every(r=>r.h>=37.5&&r.h<=42.5), wOk=rows.every(r=>r.w>=107&&r.w<=124);
                  const iconRow=rows.every(r=>Math.abs(r.svgCy-r.lblCy)<=3.5&&r.svgL<r.lblL);
                  const clip=rows.some(r=>r.clip);
                  const safetyHidden=(safety.w===0||getComputedStyle(q('#fab-safety')).display==='none');
                  return {fab, card, tab, top, safety, safetyHidden, rows, singleCol, hOk, wOk, iconRow, clip, inOv, other, scrollW:document.documentElement.scrollWidth, ids:rows.map(r=>r.id), txts:rows.map(r=>r.txt)};
                }""")
                menu_geom.append({"vp": f"{W}x{H}", "theme": theme, "fab": g["fab"], "rows": g["rows"]})
                okB = (g["ids"] == ["fab-me", "fab-energy", "fab-rest", "fab-cam", "fab-center", "fab-heat", "fab-category", "fab-menu-toggle"]
                       and g["txts"] == ["내위치", "주유소", "화장실", "카메라", "센터", "실시간 콜", "카테고리", "닫기"]
                       and g["singleCol"] and g["hOk"] and g["wOk"] and g["iconRow"] and not g["clip"] and not g["inOv"] and not g["other"]
                       and g["fab"]["w"] <= 124 and g["fab"]["l"] >= 8 and g["fab"]["r"] <= W * 0.36 and g["fab"]["b"] <= g["tab"]["t"] - 4 and g["fab"]["t"] >= g["card"]["b"] and g["scrollW"] == W)
                why = {"ids": g["ids"] == ["fab-me", "fab-energy", "fab-rest", "fab-cam", "fab-center", "fab-heat", "fab-category", "fab-menu-toggle"], "txts": g["txts"] == ["내위치", "주유소", "화장실", "카메라", "센터", "실시간 콜", "카테고리", "닫기"], "singleCol": g["singleCol"], "hOk": g["hOk"], "wOk": g["wOk"], "iconRow": g["iconRow"], "clip0": not g["clip"], "inOv0": not g["inOv"], "other0": not g["other"], "w": g["fab"]["w"] <= 124, "l": g["fab"]["l"] >= 8, "r": g["fab"]["r"] <= W * 0.36, "b": g["fab"]["b"] <= g["tab"]["t"] - 4, "t": g["fab"]["t"] >= g["card"]["b"], "scrollW": g["scrollW"] == W}
                if not okB: print("   WHY", {k: v for k, v in why.items() if not v}, "fab", g["fab"], "tabT", g["tab"]["t"], "cardB", g["card"]["b"], "scrollW", g["scrollW"])
                check(f"B1 [{W}x{H} {theme}] 메뉴 1열 8행(내위치~닫기) · 38px · 112px · 아이콘+라벨 같은 줄 · 겹침/잘림 0 · 화면 안", okB, g)
                if H == 640:
                    check(f"B2 [{W}x{H} {theme}] 짧은 화면: 메뉴 열림 동안 안전제보 숨김(겹침 0) · 메뉴 하단 ≤ 탭바",
                          g["safetyHidden"] and g["fab"]["b"] <= g["tab"]["t"] - 4, {"safetyHidden": g["safetyHidden"], "fabB": g["fab"]["b"], "tabT": g["tab"]["t"]})
                else:
                    check(f"B2 [{W}x{H} {theme}] 긴 화면: 안전제보 유지 + 메뉴가 그 아래(겹침 0)", (not g["safetyHidden"]) and g["safety"]["b"] <= g["fab"]["t"] + 0.5, {"safety": g["safety"], "fabT": g["fab"]["t"]})
                if H == 640:
                    await page.screenshot(path=OUT + f"/menu_1col_{theme}_360.png")
                await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
                await page.wait_for_timeout(250)
                await page.screenshot(path=OUT + f"/home_top_{theme}_{W}x{H}.png")
                check(f"B3 [{W}x{H} {theme}] 콘솔 pageerror 0", not errs, errs[:2])
                await ctx.close()
        with open(os.path.join(HERE, "geom_audit_v4339.json"), "w", encoding="utf-8") as f:
            json.dump(menu_geom, f, ensure_ascii=False, indent=1)

        # ═════════════════ C. 현황판: 여백 + 5칸 대칭 + 왼쪽 정렬선 + 긴 금액 ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            for theme in ["dark", "light"]:
                ctx, page, errs = await new_page(browser, W, H, theme=theme)
                await page.evaluate(f"window.__rider.actions.setThemeMode('{theme}')")
                await page.wait_for_timeout(250)
                d = await page.evaluate("""()=>{
                  const q=s=>document.querySelector(s);const cs=getComputedStyle(q('#map-iocard'));
                  const card=q('#map-iocard').getBoundingClientRect();
                  const L=el=>{const r=el.getBoundingClientRect();return{l:Math.round(r.left*10)/10,t:Math.round(r.top*10)/10,r:Math.round(r.right*10)/10,b:Math.round(r.bottom*10)/10,w:Math.round(r.width*10)/10,h:Math.round(r.height*10)/10};};
                  const date=L(q('#map-sum-date'));
                  const firstDot=L(q('#map-stage-bar .msb2:first-child i'));
                  const econDot=L(q('#map-econ-max .mei-dot'));
                  const goalBar=L(q('.map-goal-row .mg-bar'));
                  const cell=[...q('#map-stage-bar').children].filter(e=>e.classList.contains('msb2'));
                  const cellR=cell.map(L);
                  const amt=q('#map-stage-amt');
                  const out={pad:[parseFloat(cs.paddingLeft),parseFloat(cs.paddingRight),parseFloat(cs.paddingTop),parseFloat(cs.paddingBottom)],
                    card:L(q('#map-iocard')), date, firstDot, econDot, goalBar,
                    cells:cell.map(e=>({id:e.id,txt:e.textContent.replace(/\\s+/g,' ').trim()})), cellR,
                    amtRole:amt?amt.getAttribute('role'):null, amtTab:amt?amt.getAttribute('tabindex'):null, amtAria:amt?amt.getAttribute('aria-label'):null, amtAction:amt?amt.getAttribute('data-action'):null,
                    topAmt:!!q('#map-sum-amt'), topTxt:q('#map-sum-bar').textContent.replace(/\\s+/g,' ').trim(), scrollW:document.documentElement.scrollWidth};
                  return out;
                }""")
                pad_ok = (16 <= d["pad"][0] <= 18 and 16 <= d["pad"][1] <= 18 and 13 <= d["pad"][2] <= 14 and 13 <= d["pad"][3] <= 14)
                lefts = [d["date"]["l"], d["firstDot"]["l"], d["econDot"]["l"], d["goalBar"]["l"]]
                align_ok = max(lefts) - min(lefts) <= 1.0 and abs(lefts[0] - (d["card"]["l"] + 1 + d["pad"][0])) <= 1.0
                cells_ok = ([c["id"] for c in d["cells"]] == ["map-stage-accept", "map-stage-progress", "map-stage-amt", "map-stage-done", "map-stage-cancel"]
                            and ["수락 0" in d["cells"][0]["txt"], "픽업 0" in d["cells"][1]["txt"], "오늘" in d["cells"][2]["txt"] and "원" in d["cells"][2]["txt"], "완료 0" in d["cells"][3]["txt"], "취소 0" in d["cells"][4]["txt"]] == [True] * 5)
                c = d["cellR"]
                cx = [round((r["l"] + r["r"]) / 2, 1) for r in c]
                sym_ok = abs(cx[2] - 180) <= 3 and abs(cx[1] + cx[3] - 2 * cx[2]) <= 4 and abs(c[0]["l"] - (d["card"]["l"] + 1 + d["pad"][0])) <= 1 and abs(c[4]["r"] - (d["card"]["r"] - 1 - d["pad"][1])) <= 1
                amt_ok = (d["amtRole"] == "button" and d["amtTab"] == "0" and d["amtAria"] == "오늘 수익 · 운행 장부 열기" and d["amtAction"] == "open-ledger" and (not d["topAmt"]))
                check(f"C1 [{W}x{H} {theme}] 현황판 카드 여백 좌우16~18·상하13~14 · 전 줄 왼쪽 정렬선 일치", pad_ok and align_ok, {"pad": d["pad"], "lefts": lefts, "card": d["card"]})
                check(f"C2 [{W}x{H} {theme}] 중간 줄 5칸 대칭 [수락|픽업|오늘 금액|완료|취소] · 가운데 골드 금액 + 탭 가능", cells_ok and sym_ok and amt_ok, {"cells": d["cells"], "cx": cx})
                check(f"C3 [{W}x{H} {theme}] 상단 줄 중복 '0원' 제거 · 가로 넘침 0", (not d["topAmt"]) and ("원" not in d["topTxt"]) and d["scrollW"] == W, {"topTxt": d["topTxt"]})
                # 긴 금액 주입: 999,990원 / 1,250,000원 잘림 0
                longok = True
                detail = {}
                for txt in ["999,990원", "1,250,000원"]:
                    r = await page.evaluate("""(txt)=>{const b=document.querySelector('#map-stage-amt b');const amt=document.querySelector('#map-stage-amt');const done=document.querySelector('#map-stage-done');b.textContent=txt;const br=b.getBoundingClientRect();const ar=amt.getBoundingClientRect();const dr=done.getBoundingClientRect();return {bw:b.scrollWidth,cw:b.clientWidth,aw:amt.scrollWidth,acw:amt.clientWidth,bL:br.left,bR:br.right,aL:ar.left,aR:ar.right,doneL:dr.left,clip:b.scrollWidth>b.clientWidth+1||amt.scrollWidth>amt.clientWidth+1,ov:br.right>dr.left+0.5};}""", txt)
                    detail[txt] = r
                    if r["clip"] or r["ov"]:
                        longok = False
                check(f"C4 [{W}x{H} {theme}] '999,990원'·'1,250,000원' 주입 → 금액 칸 잘림 0 · 옆 칸 침범 0", longok, detail)
                if theme == "dark" and W == 360 and H == 640:
                    await page.screenshot(path=OUT + "/home_top_dark_360.png")
                check(f"C5 [{W}x{H} {theme}] 콘솔 pageerror 0", not errs, errs[:2])
                await ctx.close()

        # ═════════════════ D. 가운데 금액 탭 → 장부(수익기록) · 장부 다이어트 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('#map-stage-amt').click()")
        await page.wait_for_timeout(900)
        dv = await page.evaluate("""()=>{const q=s=>document.querySelector(s);const cs=el=>el?getComputedStyle(el):null;
          return {screen:window.__rider.state.screen, driveTab:window.__rider.state.driveTab, ledgerVisible:!q('#ledger-panel').classList.contains('hidden'),
            ledgerOn:!!q('#drive-seg button[data-drivetab="ledger"].on'), stageDisp:cs(q('#lg-stage-bar'))?cs(q('#lg-stage-bar')).display:null,
            heroDisp:cs(q('.ledger-hero'))?cs(q('.ledger-hero')).display:null, partnerBtnDisp:cs(q('#lg-partner-btn'))?cs(q('#lg-partner-btn')).display:null,
            addBtn:!!q('#biz-add-income'), addTxt:q('#biz-add-income')?q('#biz-add-income').textContent.trim():''};}""")
        check("D1 가운데 금액 칸 탭 → 장부 탭 수익기록 화면 이동", dv["screen"] == "drive" and dv["driveTab"] == "ledger" and dv["ledgerVisible"] and dv["ledgerOn"], dv)
        check("D2 장부 화면: 중복 [수락·픽업·완료·취소] 바 숨김 · '오늘 순수익' 노란 카드 숨김 · 중복 협력사 미션 버튼 숨김",
              dv["stageDisp"] == "none" and dv["heroDisp"] == "none" and dv["partnerBtnDisp"] == "none", dv)
        check("D3 장부 일별 내역에 [+ 추가 수입 입력] 버튼 존재", dv["addBtn"] and "추가 수입 입력" in dv["addTxt"], dv)
        await page.screenshot(path=OUT + "/ledger_slim_dark_360.png")
        check("D4 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ E. [메뉴] 10초 자동 접힘 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        ms = await page.evaluate("window.__rider.v4336.MAP_MENU_AUTO_CLOSE_MS")
        check("E1 자동 접힘 상수 10000ms", ms == 10000, ms)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(600)
        c1 = await page.evaluate("()=>({open:document.querySelector('#map-fabs').classList.contains('open'),timer:window.__rider.v4336.menuAutoTimer()})")
        check("E2 메뉴 펼침 → 타이머 작동", c1["open"] and c1["timer"], c1)
        await page.wait_for_timeout(3300)
        await page.evaluate("document.querySelector('#fab-rest').click()")
        await page.wait_for_timeout(250)
        await page.evaluate("document.querySelector('#fab-rest').click()")
        await page.wait_for_timeout(6200)
        c3 = await page.evaluate("()=>({open:document.querySelector('#map-fabs').classList.contains('open'),timer:window.__rider.v4336.menuAutoTimer()})")
        check("E3 내부 버튼 탭 시 타이머 리셋 → 10초 전엔 안 접힘", c3["open"] and c3["timer"], c3)
        await page.wait_for_timeout(4300)
        c4 = await page.evaluate("()=>({open:document.querySelector('#map-fabs').classList.contains('open'),timer:window.__rider.v4336.menuAutoTimer()})")
        check("E4 10초 조작 없으면 자동 접힘 · 타이머 정리", (not c4["open"]) and (not c4["timer"]), c4)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(200)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"chat\"]').click()")
        await page.wait_for_timeout(300)
        c5 = await page.evaluate("()=>({open:document.querySelector('#map-fabs').classList.contains('open'),timer:window.__rider.v4336.menuAutoTimer()})")
        check("E5 다른 탭 이동 시 메뉴 닫힘 + 타이머 정리", (not c5["open"]) and (not c5["timer"]), c5)
        check("E6 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ F. 카메라 3버튼 가로 팝업 ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            ctx, page, errs = await new_page(browser, W, H)
            await page.evaluate("window.__rider.actions.setThemeMode('light')")
            await page.wait_for_timeout(250)
            await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(400)
            await page.evaluate("document.querySelector('#fab-cam').click()")
            await page.wait_for_timeout(450)
            d = await page.evaluate("""()=>{const pop=document.querySelector('#fab-cam-pop');const pr=pop.getBoundingClientRect();const fabs=document.querySelector('#map-fabs').getBoundingClientRect();
              const btns=[...pop.querySelectorAll('.fcp-btn')].map(b=>{const r=b.getBoundingClientRect();return {id:b.id,b:b.querySelector('b')?.textContent||'',s:b.querySelector('small')?b.querySelector('small').textContent:'',t:Math.round(r.top),l:Math.round(r.left),r:Math.round(r.right),w:Math.round(r.width)};});
              return {hidden:pop.classList.contains('hidden'),left:Math.round(pr.left),right:Math.round(pr.right),top:Math.round(pr.top),bottom:Math.round(pr.bottom),w:Math.round(pr.width),btns,scrollW:document.documentElement.scrollWidth,menuRight:Math.round(fabs.right),menuOpen:document.querySelector('#map-fabs').classList.contains('open'),menuBottom:Math.round(fabs.bottom),tabTop:Math.round(document.querySelector('#tabbar').getBoundingClientRect().top)};}""")
            same_row = len(set(b["t"] for b in d["btns"])) == 1
            check(f"F1 [{W}x{H}] 메뉴 열고 카메라 탭 → 3버튼 가로 팝업(전방·후방·알림) · 오른쪽 ≤352 · 메뉴와 겹침 0 · 한 줄",
                  (not d["hidden"]) and len(d["btns"]) == 3 and d["btns"][0]["b"] == "전방" and d["btns"][1]["b"] == "후방" and d["btns"][2]["b"].startswith("알림: ")
                  and d["left"] >= d["menuRight"] + 4 and d["right"] <= 352 and same_row and d["scrollW"] == W and d["menuBottom"] <= d["tabTop"], d)
            start = await page.evaluate("window.__rider.v4336.camAlertMode()")
            await page.evaluate("document.querySelector('#fcp-alert').click()")
            await page.wait_for_timeout(250)
            after = await page.evaluate("()=>({mode:window.__rider.v4336.camAlertMode(),lbl:document.querySelector('#fcp-alert b').textContent})")
            check(f"F2 [{W}x{H}] 알림 버튼 1탭 → 다음 단계 순환(라벨 갱신)", after["mode"] != start and after["lbl"].startswith("알림: "), {"start": start, "after": after})
            await page.screenshot(path=OUT + f"/cam_pop_{W}x{H}.png")
            check(f"F3 [{W}x{H}] 콘솔 pageerror 0", not errs, errs[:2])
            await ctx.close()

        # ═════════════════ G. 센터 가로 칩 바 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 780)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#fab-center').click()")
        await page.wait_for_timeout(2600)
        g780 = await page.evaluate("""()=>{const q=s=>document.querySelector(s);const rec=q('#center-rec');const R=el=>{const r=el.getBoundingClientRect();return{l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),h:Math.round(r.height)};};
          const fab=R(q('#map-fabs'));const hidden=rec.classList.contains('hidden')||getComputedStyle(rec).display==='none';
          return {hidden,txt:rec.textContent.trim().slice(0,50),rec:R(rec),fab,tabTop:Math.round(q('#tabbar').getBoundingClientRect().top),scrollW:document.documentElement.scrollWidth,clip:rec.scrollWidth>rec.clientWidth+1};}""")
        check("G1 [360x780] 메뉴 열고 센터 탭 → 가장 가까운 정비센터 가로 칩 바 표시 · 메뉴 위(겹침 0) · 한 줄 · 잘림 0",
              (not g780["hidden"]) and "가장 가까운 정비센터" in g780["txt"] and g780["rec"]["b"] <= g780["fab"]["t"] and g780["rec"]["h"] <= 40
              and g780["fab"]["b"] <= g780["tabTop"] and (not g780["clip"]) and g780["scrollW"] == 360, g780)
        await page.screenshot(path=OUT + "/center_bar_780.png")
        await page.evaluate("document.querySelector('#center-rec').click()")
        await page.wait_for_timeout(500)
        sh = await page.evaluate("()=>{const s=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0);return s.length?{title:(s[s.length-1].querySelector('.sheet-title')?.textContent||'').trim(),txt:s[s.length-1].textContent.slice(0,80)}:null;}")
        check("G2 센터 칩 바 탭 → 정비센터 상세 시트 열림", sh is not None, sh)
        await ctx.close()

        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#fab-center').click()")
        await page.wait_for_timeout(2600)
        g640 = await page.evaluate("""()=>{const q=s=>document.querySelector(s);const rec=q('#center-rec');const disp=getComputedStyle(rec).display;const fab=q('#map-fabs').getBoundingClientRect();return {disp,fabBottom:Math.round(fab.bottom),tabTop:Math.round(q('#tabbar').getBoundingClientRect().top),menuOpen:q('#map-fabs').classList.contains('open')};}""")
        check("G3 [360x640] 메뉴 열림 중 센터 칩 바는 겹치지 않게 숨김 · 메뉴 하단 ≤ 탭바", g640["disp"] == "none" and g640["fabBottom"] <= g640["tabTop"] - 4, g640)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(500)
        g640b = await page.evaluate("""()=>{const rec=document.querySelector('#center-rec');const r=rec.getBoundingClientRect();return {hidden:rec.classList.contains('hidden')||getComputedStyle(rec).display==='none',txt:rec.textContent.trim().slice(0,40),h:Math.round(r.height),t:Math.round(r.top),b:Math.round(r.bottom),clip:rec.scrollWidth>rec.clientWidth+1};}""")
        check("G4 [360x640] 메뉴 닫으면 센터 가로 칩 바 복귀 · 한 줄 · 잘림 0", (not g640b["hidden"]) and "가장 가까운 정비센터" in g640b["txt"] and g640b["h"] <= 40 and (not g640b["clip"]), g640b)
        await page.screenshot(path=OUT + "/center_bar_640.png")
        check("G5 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ H. 실시간 콜 필터 칩 바 ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            for theme in ["dark", "light"]:
                ctx, page, errs = await new_page(browser, W, H, theme=theme)
                await page.evaluate(f"window.__rider.actions.setThemeMode('{theme}')")
                await page.wait_for_timeout(200)
                await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
                await page.wait_for_timeout(400)
                await page.evaluate("document.querySelector('#fab-heat').click()")
                await page.wait_for_timeout(500)
                h = await page.evaluate("""()=>{const q=s=>document.querySelector(s);const pop=q('#map-subpop');const pr=pop.getBoundingClientRect();const fab=q('#map-fabs').getBoundingClientRect();const leg=q('#heat-legend');
                  const chips=[...pop.querySelectorAll('.msp-chip')].map(c=>{const b=c.getBoundingClientRect();return {t:c.textContent.trim(),l:Math.round(b.left),r:Math.round(b.right),w:Math.round(b.width),clip:c.scrollWidth>c.clientWidth+1};});
                  return {hidden:pop.classList.contains('hidden'),top:Math.round(pr.top),bottom:Math.round(pr.bottom),chips,above:Math.round(pr.bottom)<=Math.round(fab.top)+1,fabBottom:Math.round(fab.bottom),tabTop:Math.round(q('#tabbar').getBoundingClientRect().top),
                    legDisp:leg?getComputedStyle(leg).display:null,scrollW:document.documentElement.scrollWidth};}""")
                check(f"H1 [{W}x{H} {theme}] 메뉴 열고 실시간 콜 탭 → 필터 칩 바(전체·배민·쿠팡) 메뉴 위 · 잘림 0 · 메뉴 하단 ≤ 탭바",
                      (not h["hidden"]) and [c["t"] for c in h["chips"]] == ["전체", "배민", "쿠팡"] and h["above"] and all((not c["clip"]) and c["w"] >= 44 for c in h["chips"])
                      and h["chips"][0]["l"] >= 8 and h["chips"][-1]["r"] <= W - 8 and h["fabBottom"] <= h["tabTop"] and h["scrollW"] == W, h)
                if H == 640:
                    check(f"H2 [{W}x{H} {theme}] 메뉴 열림 중 범례(1/3/5km)는 겹치지 않게 숨김(닫으면 복귀)", h["legDisp"] == "none", {"legDisp": h["legDisp"]})
                await page.evaluate("document.querySelector('#map-subpop .msp-chip[data-msp=\"baemin\"]').click()")
                await page.wait_for_timeout(300)
                flt = await page.evaluate("window.__rider.state.settings.heatFilter")
                check(f"H3 [{W}x{H} {theme}] 칩 '배민' 탭 → 필터 변경", flt == "baemin", flt)
                await page.screenshot(path=OUT + f"/heat_bar_{theme}_{W}x{H}.png")
                await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
                await page.wait_for_timeout(350)
                leg2 = await page.evaluate("()=>{const l=document.querySelector('#heat-legend');return l?{disp:getComputedStyle(l).display,hidden:l.classList.contains('hidden')}:null;}")
                check(f"H4 [{W}x{H} {theme}] 메뉴 닫으면 실시간 콜 범례 복귀", leg2 and leg2["disp"] != "none" and not leg2["hidden"], leg2)
                check(f"H5 [{W}x{H} {theme}] 콘솔 pageerror 0", not errs, errs[:2])
                await ctx.close()

        # ═════════════════ I. 토스트 화면 정가운데 + '방 방에' 중복 제거 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("""()=>{const a=window.__rider.actions;return typeof a.enterCommunityRoom;}""")
        await page.evaluate("""async()=>{const a=window.__rider.actions;await a.enterCommunityRoom({code:'TEST39',name:'베타 테스터 소통방',ownerName:'검수*이더'},{silent:false});}""")
        await page.wait_for_timeout(350)
        t1 = await page.evaluate("""()=>{const r=document.querySelector('#toast-root');const el=r.querySelector('.toast');if(!el)return null;const b=el.getBoundingClientRect();const tb=document.querySelector('#topbar').getBoundingClientRect();const tab=document.querySelector('#tabbar').getBoundingClientRect();const cs=getComputedStyle(el);const rc=getComputedStyle(r);
          return {txt:el.textContent,cx:Math.round((b.left+b.right)/2),cy:Math.round((b.top+b.bottom)/2),vw:innerWidth,vh:innerHeight,top:Math.round(b.top),bottom:Math.round(b.bottom),topbarB:Math.round(tb.bottom),tabT:Math.round(tab.top),pe:rc.pointerEvents,radius:cs.borderRadius,border:cs.borderTopColor};}""")
        check("I1 방 입장 토스트 = '베타 테스터 소통방에 입장했어요' ('방 방에' 중복 0)", t1 and t1["txt"] == "베타 테스터 소통방에 입장했어요", t1)
        check("I2 토스트가 화면 정가운데(180,320 ±3) · 상단 헤더/하단 입력창 안 가림 · pointer-events none",
              t1 and abs(t1["cx"] - 180) <= 3 and abs(t1["cy"] - 320) <= 3 and t1["top"] > t1["topbarB"] and t1["bottom"] < t1["tabT"] and t1["pe"] == "none", t1)
        await page.screenshot(path=OUT + "/toast_center_360.png")
        await page.wait_for_timeout(2400)
        await page.evaluate("""async()=>{const a=window.__rider.actions;await a.enterCommunityRoom({code:'TEST40',name:'송파 라이더',ownerName:'검수*이더'},{silent:false});}""")
        await page.wait_for_timeout(300)
        t2 = await page.evaluate("()=>{const el=document.querySelector('#toast-root .toast');return el?el.textContent:null;}")
        check("I3 '방'으로 끝나지 않는 방 이름은 '송파 라이더 방에 입장했어요'", t2 == "송파 라이더 방에 입장했어요", t2)
        check("I4 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ J. SFX: 1탭=1소리 · 스크롤 0소리 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        # J1 메뉴 열기/닫기 (열기 → 닫기 각각 1)
        d_open = await sound_delta(page, lambda: page.evaluate("document.querySelector('#fab-menu-toggle').click()"))
        await page.wait_for_timeout(200)
        d_close = await sound_delta(page, lambda: page.evaluate("document.querySelector('#fab-menu-toggle').click()"))
        await page.wait_for_timeout(200)
        check("J1 [메뉴] 열기 1탭=1소리 · ^ 닫기 1탭=1소리 (더블 0)", d_open == 1 and d_close == 1, {"open": d_open, "close": d_close})
        # J2 메뉴 내부 버튼 (화장실 토글) — 켜고 끄기 각 1
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(200)
        d_rest1 = await sound_delta(page, lambda: page.evaluate("document.querySelector('#fab-rest').click()"))
        await page.wait_for_timeout(200)
        d_rest2 = await sound_delta(page, lambda: page.evaluate("document.querySelector('#fab-rest').click()"))
        await page.wait_for_timeout(200)
        check("J2 메뉴 내부 버튼(화장실) 1탭=1소리 (ON/OFF 각 1)", d_rest1 == 1 and d_rest2 == 1, {"on": d_rest1, "off": d_rest2})
        # J3 카메라 버튼 → 팝업, 카메라 팝 3버튼 각 1
        d_cam = await sound_delta(page, lambda: page.evaluate("document.querySelector('#fab-cam').click()"))
        await page.wait_for_timeout(250)
        d_fcp1 = await sound_delta(page, lambda: page.evaluate("document.querySelector('#fcp-front').click()"))
        await page.wait_for_timeout(160)
        d_fcp2 = await sound_delta(page, lambda: page.evaluate("document.querySelector('#fcp-rear').click()"))
        await page.wait_for_timeout(160)
        d_fcp3 = await sound_delta(page, lambda: page.evaluate("document.querySelector('#fcp-alert').click()"))
        await page.wait_for_timeout(160)
        check("J3 카메라 버튼 1탭=1소리 · 카메라 3버튼(전방/후방/알림) 각 1탭=1소리", d_cam == 1 and d_fcp1 == 1 and d_fcp2 == 1 and d_fcp3 == 1, {"cam": d_cam, "front": d_fcp1, "rear": d_fcp2, "alert": d_fcp3})
        # 메뉴 닫고 탭 바
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(250)
        d_tab = await sound_delta(page, lambda: page.evaluate("document.querySelector('.tab-btn[data-screen=\"chat\"]').click()"))
        await page.wait_for_timeout(250)
        d_tab2 = await sound_delta(page, lambda: page.evaluate("document.querySelector('.tab-btn[data-screen=\"map\"]').click()"))
        await page.wait_for_timeout(250)
        check("J4 탭 바 1탭=1소리 (채팅 탭·홈 탭)", d_tab == 1 and d_tab2 == 1, {"chat": d_tab, "map": d_tab2})
        # 설정 토글
        await page.evaluate("document.querySelector('#btn-settings').click()")
        await page.wait_for_timeout(400)
        sw = await page.evaluate("()=>{const s=[...document.querySelectorAll('#screen-settings [role=\"switch\"], #screen-settings input[type=\"checkbox\"]')].filter(e=>e.getBoundingClientRect().width>0);return s.length;}")
        d_set = None
        if sw > 0:
            d_set = await sound_delta(page, lambda: page.evaluate("()=>{const s=[...document.querySelectorAll('#screen-settings [role=\"switch\"], #screen-settings input[type=\"checkbox\"]')].filter(e=>e.getBoundingClientRect().width>0);s[0].click();}"))
        check("J5 설정 토글 1탭=1소리", d_set == 1, {"switches": sw, "delta": d_set})
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"map\"]').click()")
        await page.wait_for_timeout(300)
        check("J6 SFX 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # J7/J8 장부 달력 스크롤 중 SFX 0 · 1탭 1소리
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
        await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]').click()")
        await page.wait_for_timeout(400)

        async def cal_cell():
            c = await page.evaluate("()=>{const g=document.querySelector('#cal-grid');if(!g)return null;const c=g.querySelector('button.cal-cell:not(.empty):not(.future)')||g.querySelector('button.cal-cell');if(!c)return null;c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect();return {n:g.querySelectorAll('button.cal-cell').length,l:r.left,t:r.top,w:r.width,h:r.height,key:c.dataset.key};}")
            await page.wait_for_timeout(350)
            return c

        cal = await cal_cell()
        check("J7 장부 달력 셀 렌더", cal is not None and cal["n"] > 10, cal)
        if cal:
            cx, cy = cal["l"] + cal["w"] / 2, cal["t"] + cal["h"] / 2

            async def scroll_gesture():
                await page.evaluate("""({x,y})=>{const el=document.elementFromPoint(x,y);if(!el)return;
                  el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:x,clientY:y,pointerId:11,button:0}));
                  el.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:y+14,pointerId:11}));
                  el.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:y+24,pointerId:11}));
                  el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:x,clientY:y+24,pointerId:11,button:0}));
                  el.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,clientX:x,clientY:y+24,pointerId:11}));}""", {"x": cx, "y": cy})
            d_scroll = await sound_delta(page, scroll_gesture)
            check("J8 장부 달력 스크롤(포인터 24px 이동·pointercancel) 중 SFX 0회", d_scroll == 0, d_scroll)
            # 스크롤 직후 브라우저가 click 을 늦게 보내는 경우에도 >8px 이동이면 0소리
            j_still = await page.evaluate("()=>({view:window.__rider.state.ledgerView})")
            check("J8b 스크롤 제스처 중 달력 날짜가 열리지 않음", j_still["view"] == "calendar", j_still)

            async def drag_click():
                await page.evaluate("""({x,y})=>{const el=document.elementFromPoint(x,y);if(!el)return;
                  el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:x,clientY:y,pointerId:12,button:0}));
                  el.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:y+20,pointerId:12}));
                  el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:x,clientY:y+20,pointerId:12,button:0}));
                  el.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:x,clientY:y+20}));}""", {"x": cx, "y": cy})
            d_drag = await sound_delta(page, drag_click)
            check("J8c 8px 초과 드래그 뒤 click 이 와도 SFX 0회 (스크롤 오발동 차단)", d_drag == 0, d_drag)

            # 다시 달력으로 → 진짜 1탭 (pointerdown/up 같은 자리 + click)
            await page.wait_for_timeout(300)
            await page.evaluate("document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]').click()")
            await page.wait_for_timeout(350)
            cal2 = await cal_cell()
            if cal2:
                x2, y2 = cal2["l"] + cal2["w"] / 2, cal2["t"] + cal2["h"] / 2

                async def real_tap():
                    await page.evaluate("""({x,y})=>{const el=document.elementFromPoint(x,y);if(!el)return;
                      el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:x,clientY:y,pointerId:13,button:0}));
                      el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:x,clientY:y,pointerId:13,button:0}));
                      el.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:x,clientY:y}));}""", {"x": x2, "y": y2})
                d_tap = await sound_delta(page, real_tap)
                check("J9 장부 달력 1탭(같은 자리) → 정확히 1소리", d_tap == 1, d_tap)
                await page.wait_for_timeout(400)
                j = await page.evaluate("()=>({view:window.__rider.state.ledgerView,bizOffset:window.__rider.state.bizOffset})")
                check("J10 달력 셀 1탭 → 해당 날짜 일별 내역으로 이동(ledgerView today · bizOffset 변경)", j["view"] == "today" and j["bizOffset"] != 0, j)
        await page.screenshot(path=OUT + "/calendar_360.png")
        check("J11 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ K. 내 포인트: 초대 5회 상한·+600 RPM·P→RPM·원 상당 제거 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
        await page.wait_for_timeout(500)
        await page.evaluate("document.querySelector('#lg-mypoints-card').scrollIntoView()")
        await page.wait_for_timeout(250)
        k1 = await page.evaluate("""()=>{const q=s=>document.querySelector(s);const c=q('#lg-mypoints-card');const t=c.textContent.replace(/\\s+/g,' ');
          return {shareBtn:q('#lg-invite-share').textContent.trim(), fine:q('#lg-invite-fine').textContent.replace(/\\s+/g,' ').trim(), copyBtn:q('#lg-invite-copy').textContent.trim(),
            adBtn:q('#lg-ad-reward').textContent.trim(), hasWon:!!q('#lg-mypoints-won'), bal:q('#lg-mypoints-card .mp-bal').textContent.replace(/\\s+/g,' ').trim(), txt:t.slice(0,260), scrollW:document.documentElement.scrollWidth};}""")
        check("K1 초대 버튼 '친구 초대하고 +600 RPM 받기' · 안내 '서로 +600 RPM!' + 최대 5명(3,000 RPM) · 초대 링크 복사 유지",
              k1["shareBtn"] == "친구 초대하고 +600 RPM 받기" and "서로 +600 RPM!" in k1["fine"] and "최대 5명" in k1["fine"] and "3,000 RPM" in k1["fine"] and k1["copyBtn"] == "초대 링크 복사", k1)
        check("K2 광고 버튼 '광고 보고 RPM 받기 · 1회 +10 RPM' · '원 상당' 문구 0 · 내 포인트 단위 RPM",
              k1["adBtn"] == "광고 보고 RPM 받기 · 1회 +10 RPM" and "원 상당" not in k1["txt"] and "[object" not in k1["txt"] and ("RPM" in k1["bal"]), k1)
        check("K3 내 포인트 카드 가로 넘침 0", k1["scrollW"] == 360, k1["scrollW"])
        await page.screenshot(path=OUT + "/mypoints_invite_360.png")
        check("K4 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # K5~ 5회 보상 완료 상태(원장에 referral_reward 5건) → 보상 안내 숨김, 초대 버튼/링크 복사는 유지
        econ5 = dict(ECON_SEED)
        econ5["ledger"] = [{"currency": "RPM", "delta": 600, "kind": "referral_reward", "memo": "친구 초대 보상 (추천인 · 피추천인 첫 활동 완료)", "at": 1798000000000 + i} for i in range(5)]
        ctx, page, errs = await new_page(browser, 360, 640, econ=econ5)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
        await page.wait_for_timeout(500)
        k5 = await page.evaluate("""()=>{const q=s=>document.querySelector(s);return {shareBtn:q('#lg-invite-share').textContent.trim(), fine:q('#lg-invite-fine').textContent.replace(/\\s+/g,' ').trim(), copyBtn:q('#lg-invite-copy').textContent.trim(), cnt:window.__rider.actions.inviteRewardCount?window.__rider.actions.inviteRewardCount():null};}""")
        check("K5 초대 보상 5회 완료 → 버튼 '친구 초대하기' · 보상 안내(+600 RPM/서로 +600 RPM) 완전 숨김 · 링크 복사 유지",
              k5["shareBtn"] == "친구 초대하기" and ("+600 RPM" not in k5["fine"]) and ("RPM" not in k5["fine"]) and k5["copyBtn"] == "초대 링크 복사", k5)
        # 초대 링크 복사/공유 텍스트에서도 보상 문구 제거
        txt5 = await page.evaluate("()=>{try{return window.__rider.actions.referralInviteText?window.__rider.actions.referralInviteText():null;}catch(e){return null;}}")
        check("K6 5회 완료 후 초대 공유 문구에도 혜택(+600 RPM) 제거", (txt5 is None) or ("600" not in txt5 and "혜택" not in txt5), txt5)
        await page.screenshot(path=OUT + "/mypoints_invite_capped_360.png")
        check("K7 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ L. 장부 달력 날짜 → 일별 내역 [+ 추가 수입 입력] → 저장 → 반영 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
        await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]').click()")
        await page.wait_for_timeout(400)
        # 지난 날짜 셀 하나 선택 (오늘 제외, has 없는 셀)
        pick = await page.evaluate("""()=>{const g=document.querySelector('#cal-grid');const cells=[...g.querySelectorAll('button.cal-cell:not(.today):not(.future):not(.empty)')];const c=cells[cells.length-1];const r=c.getBoundingClientRect();return {key:c.dataset.key,l:r.left+r.width/2,t:r.top+r.height/2};}""")
        await page.evaluate("(k)=>{const c=document.querySelector(`#cal-grid button.cal-cell[data-key=\"${k}\"]`);if(c)c.click();}", pick["key"])
        await page.wait_for_timeout(500)
        d1 = await page.evaluate("""()=>{const b=document.querySelector('#biz-add-income');const r=b?b.getBoundingClientRect():null;return {has:!!b,txt:b?b.textContent.trim():'',visible:r?r.width>0&&r.height>0:false,bizKey:window.__rider.state.bizOffset,label:(document.querySelector('#biz-day-label')||{}).textContent||''};}""")
        check("L1 달력 날짜 선택 → 일별 내역에 [+ 추가 수입 입력] 버튼 노출", d1["has"] and d1["visible"] and "추가 수입 입력" in d1["txt"], d1)
        await page.evaluate("document.querySelector('#biz-add-income').click()")
        await page.wait_for_timeout(450)
        sheet = await page.evaluate("""()=>{const s=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0);const sh=s[s.length-1];if(!sh)return null;return {title:(sh.querySelector('.sheet-head h2')||{}).textContent||'',save:(sh.querySelector('#pm-save')||{}).textContent||'',desc:(sh.querySelector('.sheet-desc')||{}).textContent||''};}""")
        check("L2 버튼 탭 → '추가 수입 입력' 시트(저장 버튼 '추가 수입 저장')", sheet and sheet["title"] == "추가 수입 입력" and sheet["save"] == "추가 수입 저장", sheet)
        await page.screenshot(path=OUT + "/add_income_sheet_360.png")
        # 금액 25,000 입력 후 저장
        await page.evaluate("""()=>{const s=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();const inp=s.querySelector('#pm-amount');inp.value='25000';s.querySelector('#pm-memo').value='테스트 추가 수입';s.querySelector('#pm-save').click();}""")
        await page.wait_for_timeout(600)
        after = await page.evaluate("""(key)=>{const S=window.__rider.state;const t=window.__rider.actions.unifiedTodayTotals?window.__rider.actions.unifiedTodayTotals(key):null;return {missionCount:S.ledger.missions.length,last:S.ledger.missions[0]||null,key,total:t?t.total:null,bizOffset:S.bizOffset};}""", pick["key"])
        m = after["last"] or {}
        check("L3 저장 → 해당 날짜 추가 수입 25,000원 기록 · 총수입/일별 합계에 반영", after["missionCount"] >= 1 and m.get("amount") == 25000 and (after["total"] or 0) >= 25000, after)
        # 달력 금액에도 반영되는지
        await page.evaluate("document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]').click()")
        await page.wait_for_timeout(350)
        calamt = await page.evaluate("(key)=>{const c=document.querySelector(`#cal-grid button.cal-cell[data-key=\"${key}\"]`);return c?c.textContent.replace(/\\s+/g,' ').trim():null;}", after["key"])
        check("L4 달력 해당 날짜 셀에 금액 반영(25,000)", calamt is not None and "25,000" in calamt, calamt)
        await page.screenshot(path=OUT + "/calendar_after_income_360.png")
        check("L5 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        await browser.close()

    ok = sum(1 for _, c, _ in RESULTS if c)
    tot = len(RESULTS)
    print(f"\n{'✅' if ok == tot else '❌'} E2E v4.3.39: {ok}/{tot} PASS  ({round(time.time()-T0,1)}s)")
    with open(os.path.join(HERE, "e2e_v4339_results.json"), "w", encoding="utf-8") as f:
        json.dump({"passed": ok, "total": tot, "items": [{"name": n, "ok": c} for n, c, _ in RESULTS]}, f, ensure_ascii=False, indent=1)
    return 0 if ok == tot else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
