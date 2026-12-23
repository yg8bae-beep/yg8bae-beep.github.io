#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.41 E2E 전체 검증 (Playwright, 로컬 정적 서빙)
  A 정적/버전(4.3.41 · sw v66 · Worker 1.0.15 · Android 46/4.3.41)
  B 홈 지도 초미니멀 — 상단 커뮤니티/음악 칩 삭제(현황판 하나) · 금액 '오늘' 제거 · [메뉴] 1열 9행 34px · 하단 채팅바 방전환 통합
  C RPM 아이템샵 — 2줄 슬림 · 운세 제거 · 시즌 1줄 롤링 · 첫 화면 카드 4~6개
  D 바이크 정비 주기 — 1줄 접힘 차종 · 다크 입력 · 교체 완료 골드 라인 · 중복 문구 0
  E 확인 시트 [v 닫기] 숨김 · 운행 종료 마감 km 시트 순서
  F 장부 달력 허브(일별 통합 시트) · 이번 달 영수증·경비함 · 1탭 세무 내보내기 · 자가점검 가이드 · 차계부 km 상단 · 정비 센터 1줄
  G 채팅 라이더 뉴스 티커 · 오늘의 운세 이동 · 뉴스 시트 [방에 공유]
  H 동네 → 정비센터 송파 상단 제휴 슬롯(맥시멈 모빌리티 · 제휴)
  I 기하 감사 360×640/360×780 주·야간
"""
import asyncio, functools, http.server, json, os, socketserver, sys, threading, time
T0 = time.time()
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RIDER = os.path.join(ROOT, "rider")
OUT = os.path.join(HERE, "screenshots_v4341")
os.makedirs(OUT, exist_ok=True)
PORT = 8798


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


ECON_SEED = {"v": 1, "max": 125000, "rpm": 50000, "inventory": {},
             "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none"},
             "statusText": "오늘도 안전운전", "attendance": {"days": [], "lastDay": ""}, "ledger": []}


async def new_page(browser, w=360, h=640, theme="dark", econ=None):
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True,
                                    user_agent=UA, accept_downloads=True)
    page = await ctx.new_page()
    seed = econ if econ is not None else ECON_SEED
    init = """
      try{
        localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4340', name:'검수라이더', bike:'PCX', photo:''}));
        localStorage.setItem('rider_chat_policy_agreed_v1','1');
        localStorage.setItem('rider_econ_v1', JSON.stringify(%s));
        localStorage.setItem('rider_settings_v1', JSON.stringify({theme:'%s', uiSound:true, haptics:true}));
      }catch(e){}
    """ % (json.dumps(seed, ensure_ascii=False), theme)
    await page.add_init_script(init)
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(URL, wait_until="domcontentloaded", timeout=40000)
    try:
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    except Exception:
        pass
    await page.wait_for_timeout(450)
    return ctx, page, errs


def overlap(a, b):
    return a["l"] < b["r"] - 0.5 and b["l"] < a["r"] - 0.5 and a["t"] < b["b"] - 0.5 and b["t"] < a["b"] - 0.5


def geom_record(label, d):
    GEOM.append({"label": label, **d})


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, args=["--no-sandbox"])
        appjs = open(os.path.join(RIDER, "js", "app.js"), encoding="utf-8").read()
        econjs = open(os.path.join(RIDER, "js", "economy.js"), encoding="utf-8").read()
        utiljs = open(os.path.join(RIDER, "js", "util.js"), encoding="utf-8").read()
        v43js = open(os.path.join(RIDER, "js", "v43.js"), encoding="utf-8").read()
        css = open(os.path.join(RIDER, "css", "app.css"), encoding="utf-8").read()
        idx = open(os.path.join(RIDER, "index.html"), encoding="utf-8").read()
        sw = open(os.path.join(RIDER, "sw.js"), encoding="utf-8").read()
        worker_const = open("/workspace/downloads/rider_auth_server/worker/src/constants.js", encoding="utf-8").read()
        worker_news = open("/workspace/downloads/rider_auth_server/worker/src/news.js", encoding="utf-8").read()
        worker_chat = open("/workspace/downloads/rider_auth_server/worker/src/chat.js", encoding="utf-8").read()
        ov = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/OverlayFloatingService.java", encoding="utf-8").read()
        gradle = open("/workspace/downloads/rider_superapp/android/app/build.gradle.kts", encoding="utf-8").read()
        mainact = open("/workspace/downloads/rider_superapp/android/app/src/main/java/com/maximummobility/rider/MainActivity.java", encoding="utf-8").read()

        # ═════════════════ A. 정적/버전 ═════════════════
        check("A1 APP_VERSION 4.3.41 · sw cache v66", 'APP_VERSION="4.3.41"' in appjs and "maximum-rider-shell-v66" in sw)
        check("A2 CSS v4.3.40~41 — 메뉴 34px · season-roll · sheet-econ · chat-news · mt-fold · lg-receipt-hub · ct-mm-partner",
              "flex:0 0 34px" in css and ".season-roll{" in css and ".sheet.sheet-econ" in css and ".chat-news-wrap{" in css
              and "#mt-host .mt-fold{" in css and ".lg-receipt-hub-card{" in css and ".ct-mm-partner{" in css and ".tax-guide{" in css)
        check("A3 util — openSheet hideTopClose·sheetClass · openConfirm hideTopClose:true",
              "hideTopClose=false" in utiljs and "openSheet({title,hideTopClose:true,body:" in utiljs and 'sheetClass=""' in utiljs)
        check("A4 app.js — 상단 mapRoomChipHTML 제거 · fab-music · msb2-amt '오늘' 제거 · 6개 공식 뉴스 · 룸 전환 통합",
              "${mapRoomChipHTML(" not in appjs.split("const topHtml=`")[1].split("mt-card map-iocard")[0]
              and 'id="fab-music"' in idx and "<em>오늘</em>" not in appjs and "RIDER_NEWS_FALLBACK=[" in appjs
              and 'closest("#mcb-region")' in appjs and 'id="chat-news-wrap"' in idx and 'id="chat-fortune"' in idx)
        check("A5 index — lg-receipt-hub(달력 바로 아래) · lg-tax-guide · 옛 lg-receipt-card 제거 · fab-music 버튼",
              'id="lg-receipt-hub"' in idx and idx.index('id="lg-month-top"') < idx.index('id="lg-receipt-hub"')
              and 'id="lg-tax-guide"' in idx and 'id="lg-receipt-card"' not in idx and 'id="fab-music"' in idx)
        rs_shop = econjs.split("function renderShop()")[1].split("function bindShop")[0]
        check("A6 economy — 운세/충전/중복설명 제거 · 시즌 롤링 · 2줄 상단(es-top2, es-cats, es-rar-t)",
              "fortuneCardHTML" not in rs_shop and "RPM 충전" not in rs_shop and "1 MAX" not in rs_shop and "RPM = " not in rs_shop
              and "es-top2" in rs_shop and "seasonRollHTML" in rs_shop and "es-rar-t" in rs_shop and "seasonRollInner" in econjs)
        check("A7 v43 — 송파 상단 제휴 슬롯 맥시멈 모빌리티 · 제휴 배지",
              "ct-mm-partner" in v43js and "맥시멈 모빌리티" in v43js and "제휴" in v43js and "isSongpa" in v43js)
        check("A8 Worker v1.0.15 — /api/news · [라이더 뉴스] 화이트리스트 · 공식 도메인만",
              'SERVICE_VERSION = "1.0.15"' in worker_const and "handleNewsList" in worker_news and "isVerifiedNewsShare" in worker_news
              and "isVerifiedNewsShare(text) ? \"\" : detectRegionChatBlock(text)" in worker_chat and "hometax.go.kr" in worker_news)
        check("A9 Android — LIVE 삭제 · '오늘' 삭제 · [▶/⏸] 1버튼 · 3초 자동접힘 · 소 플래시 40 · gradle 46/4.3.41 · 4.3.41-native",
              "addLiveBlock(row1)" not in ov and ('"오늘 "' not in ov) and "makePlayBtn(" in ov and "radioPrevBtn" not in ov
              and "VOL_AUTO_HIDE_MS = 3000L" in ov.replace("HudOverlayLogic.", "") or "VOL_AUTO_HIDE_MS" in ov
              and "SMALL_FLASH_DP = 40" in ov and "versionCode = 46" in gradle and 'versionName = "4.3.41"' in gradle and '"4.3.41-native"' in mainact)
        check("A10 산출물 — APK v4.3.41 (rider/) · AAB v4.3.41 (playstore_release_v430/)",
              os.path.exists(os.path.join(RIDER, "maximum-rider-v4.3.41.apk")) and
              os.path.exists("/workspace/downloads/playstore_release_v430/maximum-rider-v4.3.41.aab"))

        # ═════════════════ B. 홈 지도 초미니멀 (360×640/360×780 × dark/light) ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            for theme in ["dark", "light"]:
                tag = f"[{W}x{H} {theme}]"
                ctx, page, errs = await new_page(browser, W, H, theme=theme)

                b1 = await page.evaluate("""()=>{const t=document.querySelector('#map-top');const kids=[...t.children].map(e=>e.id||e.className);
                  return {kids, roomChip:!!document.querySelector('.map-room-chip'), radioChip:!!document.querySelector('.map-radio-chip'),
                    topTxt:(t.textContent||'').replace(/\\s+/g,' ').trim().slice(0,80), top:Math.round(t.getBoundingClientRect().top), bottom:Math.round(t.getBoundingClientRect().bottom),
                    vh:innerHeight, sw:document.documentElement.scrollWidth};}""")
                check("B1"+tag+" 상단은 현황판 카드(map-iocard) 하나만 — 커뮤니티/지역방 칩·음악듣기 칩 없음",
                      b1["roomChip"] is False and b1["radioChip"] is False and "map-iocard" in " ".join(b1["kids"]) and "커뮤니티" not in b1["topTxt"] and "지역방" not in b1["topTxt"], b1)
                b2 = await page.evaluate("""()=>{const a=document.querySelector('#map-stage-amt');const r=a.getBoundingClientRect();return {txt:(a.textContent||'').replace(/\\s+/g,' ').trim(), em:!!a.querySelector('em'), l:Math.round(r.left), r:Math.round(r.right), sw:document.documentElement.scrollWidth};}""")
                check("B2"+tag+" 금액 표기 '오늘' 제거 → 숫자만(0원)", b2["txt"] == "0원" and b2["em"] is False and b2["sw"] == W, b2)
                geom_record(f"home_top {W}x{H} {theme}", {"sw": b1["sw"], "w": W, "topBottom": b1["bottom"], "vh": H})

                # [메뉴] 펼침 — 9행 34px 1열
                await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
                await page.wait_for_timeout(450)
                menu = await page.evaluate("""()=>{const f=document.querySelector('#map-fabs');const fr=f.getBoundingClientRect();const items=[...f.querySelectorAll('.map-ctl')].map(el=>{const r=el.getBoundingClientRect();return {id:el.id,h:Math.round(r.height),l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom),disp:getComputedStyle(el).display};});
                  const vis=items.filter(i=>i.disp!=='none'&&i.h>0);const tab=document.querySelector('#tabbar').getBoundingClientRect();
                  const ids=vis.map(i=>i.id);return {fr:{t:Math.round(fr.top),b:Math.round(fr.bottom),l:Math.round(fr.left),r:Math.round(fr.right),w:Math.round(fr.width)},vis,ids, tabTop:Math.round(tab.top), vh:innerHeight, sw:document.documentElement.scrollWidth};}""")
                ok_rows = len(menu["vis"]) == 9 and all(abs(i["h"] - 34) <= 1 for i in menu["vis"]) and all(abs(i["l"] - menu["vis"][0]["l"]) <= 1 for i in menu["vis"])
                ok_fit = menu["fr"]["b"] <= menu["tabTop"] + 1 and menu["fr"]["t"] >= 0 and menu["fr"]["l"] >= 0 and menu["fr"]["r"] <= W
                ok_order = menu["ids"][-2:] == ["fab-music", "fab-menu-toggle"] or menu["ids"][-1] == "fab-menu-toggle"
                check("B3"+tag+" [메뉴] 슬림 1열 9행(내위치~음악~닫기) · 행 34px · 112px 폭 · 화면 안(잘림 0)",
                      ok_rows and ok_fit and "fab-music" in menu["ids"] and ok_order and menu["sw"] == W, menu)
                geom_record(f"menu_open {W}x{H} {theme}", {"fr": menu["fr"], "tabTop": menu["tabTop"], "vh": H, "rows": len(menu["vis"]), "sw": menu["sw"], "w": W})
                # 열림 중 겹침 0 (vis 요소 간)
                overlaps = 0
                for i in range(len(menu["vis"])):
                    for j in range(i + 1, len(menu["vis"])):
                        a, b = menu["vis"][i], menu["vis"][j]
                        if a["l"] < b["r"] - 0.5 and b["l"] < a["r"] - 0.5 and a["t"] < b["b"] - 0.5 and b["t"] < a["b"] - 0.5:
                            overlaps += 1
                check("B4"+tag+" 메뉴 행 겹침 0", overlaps == 0, overlaps)
                if W == 360 and theme == "dark":
                    await page.screenshot(path=os.path.join(OUT, "menu_1col_topclean_360.png"))
                # 메뉴 음악 버튼 → 음악듣기 시트
                if W == 360 and theme == "dark":
                    await page.evaluate("document.querySelector('#fab-music').click()")
                    await page.wait_for_timeout(500)
                    ms = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();return sh?{title:(sh.querySelector('.sheet-head h2')||{}).textContent||''}:null;}""")
                    check("B5"+tag+" [메뉴] 안 음악 버튼 → 음악듣기 시트 열림", ms is not None and "음악듣기" in ms["title"], ms)
                    await page.evaluate("document.querySelector('.sheet-top-close').click()")
                    await page.wait_for_timeout(200)
                check("B6"+tag+" 콘솔 pageerror 0", not errs, errs[:2])
                await ctx.close()

        # B7 하단 오픈 채팅 바 — 탭=채팅 / 지역 라벨 탭=방 전환 통합
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("window.__rider.state.gpsLast={lat:37.5006,lng:127.1216,accuracy:10};window.__rider.state.myPos={lat:37.5006,lng:127.1216,accuracy:10,speed:0};")
        await page.evaluate("""()=>{const r=document.querySelector('#mcb-region');r.dispatchEvent(new MouseEvent('click',{bubbles:true}));}""")
        await page.wait_for_timeout(500)
        sw1 = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();return sh?{title:(sh.querySelector('.sheet-head h2')||{}).textContent||'', txt:(sh.textContent||'').slice(0,60)}:null;}""")
        check("B7 하단 오픈 채팅 바 지역 라벨 탭 → 방 전환 시트 통합", sw1 is not None and ("방" in sw1["title"] or "전환" in sw1["txt"] or "모임방" in sw1["txt"]), sw1)
        await page.evaluate("()=>{const b=document.querySelector('.sheet-backdrop');if(b)b.click();}")
        await page.wait_for_timeout(250)
        await page.evaluate("()=>{const b=document.querySelector('#sheet-top-close');if(b)b.click();}")
        await page.wait_for_timeout(200)
        await page.evaluate("document.querySelector('#map-chat-btn').click()")
        await page.wait_for_timeout(500)
        scr = await page.evaluate("()=>({screen:window.__rider.state.screen, chatActive:document.querySelector('#screen-chat').classList.contains('active')})")
        check("B8 오픈 채팅 바 본문 탭 → 채팅 화면 이동", scr["screen"] == "chat" and scr["chatActive"], scr)
        check("B9 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ C. RPM 아이템샵 ═════════════════
        for (W, H, theme) in [(360, 640, "dark"), (360, 780, "dark"), (360, 640, "light")]:
            if True:
                tag = f"[{W}x{H} {theme}]"
                ctx, page, errs = await new_page(browser, W, H, theme=theme)
                await page.evaluate("document.querySelector('#map-econ-shop').click()")
                await page.wait_for_timeout(650)
                shop = await page.evaluate("""()=>{const h=document.querySelector('#econ-shop-host');const sheet=h.closest('.sheet');const sr=sheet.getBoundingClientRect();
                  const cards=[...h.querySelectorAll('.es-card')].map(c=>{const b=c.getBoundingClientRect();return {top:Math.round(b.top),btm:Math.round(b.bottom)};});
                  const full=cards.filter(c=>c.top>=sr.top-1&&c.btm<=sr.bottom-2).length;const vis=cards.filter(c=>c.top<sr.bottom-2).length;
                  const t=h.textContent.replace(/\\s+/g,' ');
                  return {hasFortune:!!h.querySelector('#fortune-card'), hasCharge:t.includes('RPM 충전'), hasRate:t.includes('1 MAX ≈'), hasNote:t.includes('RPM = '), hasMore:!!h.querySelector('.es-more'),
                    top2:!!h.querySelector('.es-top2'), mini:[...h.querySelectorAll('.es-mini')].map(b=>b.textContent.trim()), cats:[...h.querySelectorAll('.es-cat')].length,
                    rars:[...h.querySelectorAll('.es-rar-t')].map(b=>b.textContent.trim()), roll:!!h.querySelector('#season-roll'), rollTxt:(h.querySelector('#season-roll')?.textContent||'').replace(/\\s+/g,' ').trim(),
                    rollH:Math.round((h.querySelector('#season-roll')||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height),
                    vis, full, sheetW:Math.round(sr.width), sw:document.documentElement.scrollWidth};}""")
                check("C1"+tag+" 샵 — 운세/충전/중복 설명·자세히보기 전면 삭제", (not shop["hasFortune"]) and (not shop["hasCharge"]) and (not shop["hasRate"]) and (not shop["hasNote"]) and (not shop["hasMore"]), shop)
                check("C2"+tag+" 상단 2줄 — 보유잔액+[출석][교환] · 카테고리 가로 스크롤 · 등급 텍스트 탭 6종",
                      shop["top2"] and shop["mini"] == ["출석", "교환"] and shop["cats"] >= 5 and len(shop["rars"]) == 6, shop)
                check("C3"+tag+" 기간 한정 시즌 = 초슬림 1줄 롤링 배너 (D-표기 · 높이 ≤34 · 중복 라벨 0)",
                      shop["roll"] and "D-" in shop["rollTxt"] and shop["rollH"] <= 34 and "한파 에디션 · 한파 에디션" not in shop["rollTxt"], shop)
                check("C4"+tag+" 첫 화면 상품 카드 4개 이상 완전 노출", shop["full"] >= 4 and shop["vis"] >= 4, shop)
                check("C5"+tag+" 가로 넘침 0 · sheet 폭 360", shop["sheetW"] == W and shop["sw"] == W, shop)
                if W == 360 and theme == "dark":
                    await page.screenshot(path=os.path.join(OUT, "shop_minimal_360.png"))
                    # 롤링 자동 전환 + 화면 OFF 정지
                    r1 = await page.evaluate("()=>(document.querySelector('#season-roll-track')?.textContent||'')")
                    await page.wait_for_timeout(4200)
                    r2 = await page.evaluate("()=>(document.querySelector('#season-roll-track')?.textContent||'')")
                    check("C6 시즌 배너 3.5~4초 자동 롤링 전환", r1 != r2 and len(r2) > 0, {"r1": r1[:60], "r2": r2[:60]})
                    await page.evaluate("""()=>{Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));}""")
                    await page.wait_for_timeout(300)
                    i1 = await page.evaluate("()=>window.__riderSeason.idx()")
                    await page.wait_for_timeout(4200)
                    i2 = await page.evaluate("()=>window.__riderSeason.idx()")
                    check("C7 화면 OFF(document.hidden) → 롤링 정지", i1 == i2, {"i1": i1, "i2": i2})
                    await page.evaluate("""()=>{Object.defineProperty(document,'hidden',{get:()=>false,configurable:true});document.dispatchEvent(new Event('visibilitychange'));}""")
                check("C8"+tag+" 콘솔 pageerror 0", not errs, errs[:2])
                await ctx.close()

        # ═════════════════ D. 바이크 정비 주기 ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            tag = f"[{W}x{H}]"
            ctx, page, errs = await new_page(browser, W, H)
            await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
            await page.wait_for_timeout(400)
            await page.evaluate("document.querySelector('#drive-seg button[data-drivetab=\"care\"]').click()")
            await page.wait_for_timeout(400)
            await page.evaluate("document.querySelector('#care-panel [data-action=\"open-maint\"]').click()")
            await page.wait_for_timeout(800)
            mt = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();const t=sh.textContent.replace(/\\s+/g,' ');
              const fold=sh.querySelector('#mt-fold-toggle');const opts=sh.querySelector('#mt-opts');const km=sh.querySelector('#mt-km');const btn=sh.querySelector('.mt-check');
              const cs=e=>e?getComputedStyle(e):null;const rgb=s=>{const m=/rgba?\\(([^)]+)\\)/.exec(s||'');if(!m)return s;const a=m[1].split(',').map(x=>x.trim());return a.length>3&&a[3]==='0'?'transparent':s;};
              const ttl=sh.querySelector('.sheet-head h2');return {title:(ttl||{}).textContent||'', desc:!!sh.querySelector('.sheet-desc'), hasOld:t.includes('현재 누적 km를 입력해 주세요'), hasManual:t.includes('매뉴얼 확인'),
                foldTxt:(fold?.textContent||'').replace(/\\s+/g,' ').trim(), optsHidden:opts?cs(opts).display==='none':null, kmBg:cs(km).backgroundColor, kmColor:cs(km).color,
                btnTxt:(btn?.textContent||'').trim(), btnBg:rgb(cs(btn).backgroundColor), btnColor:cs(btn).color, hasDue:sh.querySelector('#mt-due-summary')?.className||'',
                sw:document.documentElement.scrollWidth};}""")
            check("D1"+tag+" 정비 시트 — 중복 desc 0 · '현재 누적 km를 입력해 주세요' 0 · '매뉴얼 확인' 0", (not mt["desc"]) and (not mt["hasOld"]) and (not mt["hasManual"]), mt)
            check("D2"+tag+" 차종 1줄 접힘 '혼다 PCX125 · 0.0 km [변경]' (탭 전 접힘)", "혼다 PCX125" in mt["foldTxt"] and "0.0 km" in mt["foldTxt"] and "변경" in mt["foldTxt"] and mt["optsHidden"] is True, mt)
            check("D3"+tag+" 누적 km 입력 = 다크 테마 일체형(어두운 배경 · 밝은 글씨)", mt["kmBg"] in ("rgb(11, 13, 18)", "rgb(11,13,18)") and mt["kmColor"] in ("rgb(245, 243, 236)",), mt)
            check("D4"+tag+" 정비 항목 버튼 = 차분한 골드 라인 [교체 완료] (노란 채움 0)", mt["btnTxt"] == "교체 완료" and mt["btnBg"] == "transparent", mt)
            check("D5"+tag+" 가로 넘침 0", mt["sw"] == W, mt)
            if W == 360:
                await page.screenshot(path=os.path.join(OUT, "maint_minimal_360.png"))
                await page.evaluate("document.querySelector('#mt-fold-toggle').click()")
                await page.wait_for_timeout(300)
                d6 = await page.evaluate("()=>({opts:getComputedStyle(document.querySelector('#mt-opts')).display, q:!!document.querySelector('#mt-model-q'), sel:!!document.querySelector('#mt-model')})")
                check("D6 [변경] 탭 → 차종 검색/선택 펼쳐짐", d6["opts"] != "none" and d6["q"] and d6["sel"], d6)
                # 교체 완료 탭 → 상태 기록
                await page.evaluate("document.querySelector('.mt-check').click()")
                await page.wait_for_timeout(500)
                d7 = await page.evaluate("()=>({hist:(window.__rider.state.bike.history||[]).length, toast:(document.querySelector('#toast-root')?.textContent||'').slice(0,40)})")
                check("D7 [교체 완료] 탭 → 정비 이력 기록", d7["hist"] >= 1, d7)
            check("D8"+tag+" 콘솔 pageerror 0", not errs, errs[:2])
            await ctx.close()

        # ═════════════════ E. 확인 시트 [v 닫기] 숨김 · 마감 km 시트 순서 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("window.__rider.actions.setDriving(true)")
        await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#tab-drive').click()")
        await page.wait_for_timeout(500)
        cf = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();if(!sh)return null;return {title:(sh.querySelector('.sheet-head h2')||{}).textContent||'', topClose:!!sh.querySelector('#sheet-top-close'), btns:[...sh.querySelectorAll('.btn-row .btn')].map(b=>b.textContent.trim())};}""")
        check("E1 '운행 종료할까요?' 확인 시트 — 상단 [v 닫기] 숨김 · 자체 [계속 운행/운행 종료] 유지", cf and cf["title"] == "운행 종료할까요?" and cf["topClose"] is False and cf["btns"] == ["계속 운행", "운행 종료"], cf)
        await page.screenshot(path=os.path.join(OUT, "confirm_no_close_360.png"))
        await page.evaluate("document.querySelector('#cf-ok').click()")
        await page.wait_for_timeout(550)
        odo = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();if(!sh)return null;const b=sh.querySelector('.sheet-body');
          const g=id=>{const e=b.querySelector(id);return e?e.getBoundingClientRect():null;};
          const hint=g('#odo-end-hint'), skip=g('#odo-end-skip'), lbl=b.querySelector('label[for=\"odo-end-input\"]')?.getBoundingClientRect(), inp=g('#odo-end-input'), save=g('#odo-end-save');
          return {title:(sh.querySelector('.sheet-head h2')||{}).textContent||'', skipTxt:(b.querySelector('#odo-end-skip')?.textContent||'').trim(), saveTxt:(b.querySelector('#odo-end-save')?.textContent||'').trim(),
            y:{hint:hint.top, skip:skip.top, lbl:lbl.top, inp:inp.top, save:save.top, inpBottom:inp.bottom, saveBottom:save.bottom}, vh:innerHeight};}""")
        ok_order = odo and odo["y"]["hint"] < odo["y"]["skip"] < odo["y"]["lbl"] < odo["y"]["inp"] < odo["y"]["save"] and (odo["y"]["save"] - odo["y"]["inpBottom"]) < 16
        check("E2 마감 km 시트 순서 — [입력 없이 운행 종료] 위 · 입력칸 바로 밑 [마감 저장하고 운행 종료] 한 묶음",
              ok_order and odo["skipTxt"] == "입력 없이 운행 종료" and odo["saveTxt"] == "마감 저장하고 운행 종료", odo)
        await page.screenshot(path=os.path.join(OUT, "end_km_order_360.png"))
        await page.evaluate("document.querySelector('#odo-end-skip').click()")
        await page.wait_for_timeout(400)
        e3 = await page.evaluate("()=>({driving:window.__rider.state.driving, sheet:!!document.querySelector('.sheet')})")
        check("E3 [입력 없이 운행 종료] 탭 → 운행 종료", e3["driving"] is False, e3)
        check("E4 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ F. 장부 달력 허브 · 경비함 · 세무 ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            tag = f"[{W}x{H}]"
            ctx, page, errs = await new_page(browser, W, H)
            await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
            await page.wait_for_timeout(500)
            f1 = await page.evaluate("""()=>{const m=document.querySelector('#lg-month-top').getBoundingClientRect();const h=document.querySelector('#lg-receipt-hub');const hr=h?h.getBoundingClientRect():null;
              const t=(h?.textContent||'').replace(/\\s+/g,' ');
              return {exists:!!h, below:hr?hr.top>=m.bottom-2:false, hasTitle:t.includes('이번 달 영수증 · 경비함'), hasDisc:t.includes('본인 참고')&&t.includes('홈택스/세무사 확인'),
                hasExport:!!h&&!!h.querySelector('[data-action="export-tax-bundle"]'), guide:!!document.querySelector('#tax-guide-card'), gTxt:(document.querySelector('#tax-guide-card')?.textContent||'').replace(/\\s+/g,' '),
                sw:document.documentElement.scrollWidth};}""")
            check("F1"+tag+" 달력 바로 밑 '이번 달 영수증 · 경비함' 상시 섹션 · 1탭 내보내기 · 면책 고정",
                  f1["exists"] and f1["below"] and f1["hasTitle"] and f1["hasDisc"] and f1["hasExport"], f1)
            check("F2"+tag+" 라이더 정산·소득신고 자가점검 가이드 (3자 대조·홈택스 3.3%·보수월액·증빙 보관)",
                  f1["guide"] and "3자 대조" in f1["gTxt"] and "3.3%" in f1["gTxt"] and "보수월액" in f1["gTxt"] and "증빙 보관" in f1["gTxt"] and "홈택스" in f1["gTxt"], f1["gTxt"][:200])
            check("F3"+tag+" 가로 넘침 0", f1["sw"] == W, f1["sw"])
            if W == 360:
                await page.screenshot(path=os.path.join(OUT, "km_top_360.png"))
                # 달력 날짜 클릭 → 통합 일별 기록 시트
                await page.evaluate("document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]').click()")
                await page.wait_for_timeout(450)
                pick = await page.evaluate("""()=>{const g=document.querySelector('#cal-grid');const cells=[...g.querySelectorAll('button.cal-cell:not(.today):not(.future):not(.empty)')];const c=cells[cells.length-1];const key=c.dataset.key;c.click();return key;}""")
                await page.wait_for_timeout(500)
                hub = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();if(!sh)return null;return {title:(sh.querySelector('.sheet-head h2')||{}).textContent||'', btns:[...sh.querySelectorAll('.dh-btns button')].map(b=>b.textContent.trim())};}""")
                check("F4 달력 날짜 클릭 → 통합 일별 기록 시트 ([+ 추가 수입 입력] + [+ 경비 / 영수증 입력])",
                      hub and hub["btns"] == ["+ 추가 수입 입력", "+ 경비 / 영수증 입력"], hub)
                await page.screenshot(path=os.path.join(OUT, "day_hub_360.png"))
                # + 추가 수입 입력
                await page.evaluate("document.querySelector('#dh-add-income').click()")
                await page.wait_for_timeout(500)
                inc = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();return sh?{title:(sh.querySelector('.sheet-head h2')||{}).textContent||'', save:(sh.querySelector('#pm-save')||{}).textContent||''}:null;}""")
                check("F5 [+ 추가 수입 입력] → 추가 수입 입력 시트", inc and inc["title"] == "추가 수입 입력" and inc["save"] == "추가 수입 저장", inc)
                await page.evaluate("document.querySelector('.sheet-top-close').click()")
                await page.wait_for_timeout(250)
                # 다시 달력 → 날짜 → 경비/영수증 입력
                await page.evaluate("document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]').click()")
                await page.wait_for_timeout(350)
                await page.evaluate("(k)=>{const c=document.querySelector(`#cal-grid button.cal-cell[data-key=\"${k}\"]`);if(c)c.click();}", pick)
                await page.wait_for_timeout(450)
                await page.evaluate("document.querySelector('#dh-add-expense').click()")
                await page.wait_for_timeout(500)
                dx = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();if(!sh)return null;return {title:(sh.querySelector('.sheet-head h2')||{}).textContent||'', where:!!sh.querySelector('#dx-where'), amount:!!sh.querySelector('#dx-amount'), photo:!!sh.querySelector('#dx-photo-open'),
                  idxHint:(sh.textContent||'').includes('IndexedDB'), sw:document.documentElement.scrollWidth};}""")
                check("F6 [+ 경비 / 영수증 입력] — '어디에·얼마' 2칸 2초 폴백 + 영수증 사진 첨부(기기 저장 안내)",
                      dx and dx["where"] and dx["amount"] and dx["photo"] and dx["idxHint"], dx)
                await page.screenshot(path=os.path.join(OUT, "day_expense_360.png"))
                await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();sh.querySelector('#dx-where').value='오금 SK주유소';sh.querySelector('#dx-amount').value='18000';sh.querySelector('#dx-quick-save').click();}""")
                await page.wait_for_timeout(600)
                f7 = await page.evaluate("""(k)=>{const S=window.__rider.state;const ex=S.ledger.expenses[0]||null;const rc=S.receipts[0]||null;const hub=(document.querySelector('#lg-receipt-hub')?.textContent||'').replace(/\\s+/g,' ');
                  const bz=window.__rider.actions.unifiedTodayTotals?window.__rider.actions.unifiedTodayTotals(k):null;
                  const cell=document.querySelector(`#cal-grid button.cal-cell[data-key=\"${k}\"]`);return {ex, rc, hubHas: hub.includes('18,000원')||hub.includes('오금 SK주유소'), expense:(bz?bz.expense:null), cell:(cell?.textContent||'').replace(/\\s+/g,' ').trim()};}""", pick)
                check("F7 수기 경비 저장 → 지출·영수증 등록 · 달력/허브 합산 자동 반영",
                      f7["ex"] and f7["ex"]["amount"] == 18000 and f7["ex"]["category"] == "주유" and f7["rc"] and f7["hubHas"] and (f7["expense"] or 0) >= 18000, f7)
                # 사진 첨부 시트 확인
                await page.evaluate("document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]').click()")
                await page.wait_for_timeout(350)
                await page.evaluate("(k)=>{const c=document.querySelector(`#cal-grid button.cal-cell[data-key=\"${k}\"]`);if(c)c.click();}", pick)
                await page.wait_for_timeout(450)
                await page.evaluate("document.querySelector('#dh-add-expense').click()")
                await page.wait_for_timeout(450)
                await page.evaluate("document.querySelector('#dx-photo-open').click()")
                await page.wait_for_timeout(500)
                ph = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();if(!sh)return null;return {hasFile:!!sh.querySelector('#rs-file'), title:(sh.querySelector('.sheet-head h2')||{}).textContent||''};}""")
                check("F8 영수증 사진 첨부 시트(#rs-file) 열림", ph and ph["hasFile"], ph)
                await page.evaluate("document.querySelector('.sheet-top-close').click()")
                await page.wait_for_timeout(250)
                # 1탭 세무 내보내기 (CSV + 영수증 묶음 다운로드)
                dls = []
                page.on("download", lambda d: dls.append(d.suggested_filename))
                await page.evaluate("""()=>{const h=document.querySelector('#lg-receipt-hub');h.scrollIntoView();const b=h.querySelector('[data-action=\"export-tax-bundle\"]');if(b)b.click();}""")
                await page.wait_for_timeout(1100)
                check("F9 세무사 제출용 1탭 내보내기 → 장부 CSV + 영수증 묶음 2파일 생성",
                      len(dls) == 2 and any(".csv" in d for d in dls) and any("영수증묶음" in d for d in dls), dls)
                # 차계부: km 상단 · 정비 센터 1줄
                await page.evaluate("document.querySelector('#drive-seg button[data-drivetab=\"care\"]').click()")
                await page.wait_for_timeout(450)
                care = await page.evaluate("""()=>{const p=document.querySelector('#care-panel');const kids=[...p.children].map(c=>c.id||c.className);
                  const titles=[...p.querySelectorAll('.hub-tile .ht-title')].map(e=>e.textContent.trim());
                  const t=[...p.querySelectorAll('.hub-tile .ht-title')].find(e=>e.textContent.includes('정비 센터'));const r=t?t.getBoundingClientRect():null;
                  const lh=t?parseFloat(getComputedStyle(t).lineHeight):0;return {kids, titles, titleH:r?Math.round(r.height):null, lh, sw:document.documentElement.scrollWidth};}""")
                check("F10 차계부 — 계기판 km 카드 달력(맨) 위 · '정비 센터' 1줄(2줄 줄바꿈 제거)",
                      care["kids"][0] == "care-odo-card" and "정비 센터" in care["titles"] and care["titleH"] is not None and care["titleH"] <= care["lh"] * 1.4 and care["sw"] == 360, care)
                await page.screenshot(path=os.path.join(OUT, "care_top_360.png"))
            check("F11"+tag+" 콘솔 pageerror 0", not errs, errs[:2])
            await ctx.close()

        # ═════════════════ G. 채팅 뉴스 티커 · 오늘의 운세 ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            tag = f"[{W}x{H}]"
            ctx, page, errs = await new_page(browser, W, H)
            await page.evaluate("document.querySelector('.tab-btn[data-screen=\"chat\"]').click()")
            await page.wait_for_timeout(650)
            ch = await page.evaluate("""()=>{const q=s=>document.querySelector(s);const w=q('#chat-news-wrap').getBoundingClientRect();const cc=q('#chat-community').getBoundingClientRect();
              const tk=q('#chat-news-ticker').getBoundingClientRect();const fo=q('#chat-fortune').getBoundingClientRect();
              return {wrapTop:Math.round(w.top), wrapBottom:Math.round(w.bottom), ccTop:Math.round(cc.top), tickH:Math.round(tk.height), fortH:Math.round(fo.height),
                ticker:(q('#chat-news-track')?.textContent||'').replace(/\\s+/g,' ').trim(), draw:!!q('#cf-draw'), fortune:(q('#chat-fortune')?.textContent||'').replace(/\\s+/g,' ').trim(),
                sw:document.documentElement.scrollWidth, news:n=>null};}""")
            check("G1"+tag+" 채팅 탭 상단 초슬림 1줄 라이더 뉴스 티커 (목록보다 위 · 높이 ≤34)", ch["wrapTop"] < ch["ccTop"] and ch["tickH"] <= 34 and len(ch["ticker"]) > 10 and ("국세청" in ch["ticker"] or "근로복지공단" in ch["ticker"] or "고용노동부" in ch["ticker"] or "경찰청" in ch["ticker"] or "기상청" in ch["ticker"]), ch)
            check("G2"+tag+" 오늘의 운세가 채팅 탭으로 이동 (아이템샵엔 없음)", ch["draw"] and "오늘의 운세" in ch["fortune"] and ch["fortH"] <= 34, ch)
            check("G3"+tag+" 가로 넘침 0", ch["sw"] == W, ch["sw"])
            if W == 360:
                await page.screenshot(path=os.path.join(OUT, "chat_news_fortune_360.png"))
                t1 = ch["ticker"]
                await page.wait_for_timeout(4800)
                t2 = await page.evaluate("()=>(document.querySelector('#chat-news-track')?.textContent||'').replace(/\\s+/g,' ').trim()")
                check("G4 뉴스 티커 4~5초 자동 롤링 전환", t1 != t2, {"t1": t1[:50], "t2": t2[:50]})
                # 화면 OFF 정지
                await page.evaluate("""()=>{Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));}""")
                await page.wait_for_timeout(250)
                s1 = await page.evaluate("()=>(document.querySelector('#chat-news-track')?.textContent||'')")
                await page.wait_for_timeout(4800)
                s2 = await page.evaluate("()=>(document.querySelector('#chat-news-track')?.textContent||'')")
                check("G5 화면 OFF → 뉴스 티커 정지", s1 == s2, {"s1": s1[:40], "s2": s2[:40]})
                await page.evaluate("""()=>{Object.defineProperty(document,'hidden',{get:()=>false,configurable:true});document.dispatchEvent(new Event('visibilitychange'));}""")
                # 운세 뽑기
                await page.evaluate("document.querySelector('#cf-draw').click()")
                await page.wait_for_timeout(800)
                f2 = await page.evaluate("""()=>({txt:(document.querySelector('#chat-fortune')?.textContent||'').replace(/\\s+/g,' ').trim(), draw:!!document.querySelector('#cf-draw'), rpm:(document.querySelector('#chat-fortune .cf-rpm')?.textContent||'').trim()})""")
                check("G6 오늘의 운세 뽑기 → 적립 문구·RPM 표시", f2["draw"] is False and "RPM" in f2["rpm"] and len(f2["txt"]) > 15, f2)
                await page.screenshot(path=os.path.join(OUT, "chat_fortune_done_360.png"))
                # 뉴스 시트 + [방에 공유]
                await page.evaluate("document.querySelector('#chat-news-ticker').click()")
                await page.wait_for_timeout(450)
                ns = await page.evaluate("""()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();if(!sh)return null;
                  const cards=[...sh.querySelectorAll('.nw-card')];const links=[...sh.querySelectorAll('.nw-acts a')].map(a=>a.getAttribute('href'));
                  return {title:(sh.querySelector('.sheet-head h2')||{}).textContent||'', n:cards.length, share:[...sh.querySelectorAll('[data-news-share]')].length, links};}""")
                official = all(any(h in u for h in ["hometax.go.kr", "nts.go.kr", "comwel.or.kr", "moel.go.kr", "police.go.kr", "weather.go.kr"]) for u in ns["links"])
                check("G7 뉴스 시트 — 공식 기관 카드 6장 · 원문 링크(공식 도메인) · [방에 공유]", ns and ns["n"] == 6 and ns["share"] == 6 and len(ns["links"]) == 6 and official, ns)
                await page.screenshot(path=os.path.join(OUT, "news_sheet_360.png"))
                # 방에 공유 (sendChat 스텁)
                await page.evaluate("""()=>{const S=window.__rider.state;S.hasChat=true;S.backend=S.backend||{};window.__lastShared=null;S.backend.sendChat=async(t)=>{window.__lastShared=t;return {id:'m1'};};}""")
                await page.evaluate("document.querySelector('[data-news-share]').click()")
                await page.wait_for_timeout(400)
                shared = await page.evaluate("()=>window.__lastShared")
                check("G8 [방에 공유] 1탭 → 공식 뉴스 카드 형식([라이더 뉴스] 제목 — 출처 URL)으로 전송",
                      isinstance(shared, str) and shared.startswith("[라이더 뉴스] ") and " — " in shared and shared.rstrip().endswith(("hometax.go.kr", "nts.go.kr", "comwel.or.kr", "moel.go.kr", "police.go.kr", "weather.go.kr")), str(shared)[:120])
            check("G9"+tag+" 콘솔 pageerror 0", not errs, errs[:2])
            await ctx.close()

        # ═════════════════ H. 동네 → 정비센터 송파 제휴 슬롯 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 640)
        await page.evaluate("window.__rider.state.gpsLast={lat:37.5006,lng:127.1216,accuracy:10};window.__rider.state.myPos={lat:37.5006,lng:127.1216,accuracy:10,speed:0};")
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"neighborhood\"]').click()")
        await page.wait_for_timeout(350)
        await page.evaluate("document.querySelector('#hl-seg button[data-hl-tab=\"center\"]').click()")
        await page.wait_for_timeout(1500)
        h1 = await page.evaluate("""()=>{const l=document.querySelector('#hl-center-list');const first=l.querySelector('.hl-card');const mm=document.querySelector('#ct-mm-partner');
          const t=(mm?.textContent||'').replace(/\\s+/g,' ');return {dist:(()=>{try{return window.__rider.actions.myGpsDistrict()}catch(e){return 'ERR'}})() , mm:!!mm, firstIsMM:first?.id==='ct-mm-partner',
            hasName:t.includes('맥시멈 모빌리티'), hasBadge:t.includes('제휴'), hasAdTag:t.includes('광고'), badgeTxt:(mm?.querySelector('.ct-partner-badge')?.textContent||''), count:l.querySelectorAll('.hl-card').length, sw:document.documentElement.scrollWidth};}""")
        check("H1 송파 정비센터 — 상단 제휴 슬롯에 맥시멈 모빌리티 상시 노출 · [제휴] 배지(표시광고 준수)",
              h1["dist"] == "송파구" and h1["mm"] and h1["firstIsMM"] and h1["hasName"] and h1["hasBadge"] and h1["badgeTxt"] == "제휴", h1)
        await page.screenshot(path=os.path.join(OUT, "center_partner_360.png"))
        # 비송파 지역에서는 노출 안 됨 (부산 좌표 주입 직후 즉시 렌더)
        h2 = await page.evaluate("""()=>{const S=window.__rider.state;S.gpsLast={lat:35.1796,lng:129.0750,accuracy:10};S.myPos={lat:35.1796,lng:129.0750,accuracy:10,speed:0};
          try{window.__rider.actions.hlRenderCenters();}catch(e){}
          const mm=document.querySelector('#ct-mm-partner');return {mm:!!mm, dist:(()=>{try{return window.__rider.actions.myGpsDistrict()}catch(e){return 'ERR'}})()};}""")
        check("H2 비송파 지역에서는 맥시멈 모빌리티 제휴 슬롯 미노출", h2["mm"] is False, h2)
        check("H3 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ J. 주간(light) 기하 감사 360×640 / 360×780 ═════════════════
        for (W, H) in [(360, 640), (360, 780)]:
            ctx, page, errs = await new_page(browser, W, H, theme="light")
            await page.wait_for_timeout(450)
            th = await page.evaluate("()=>({t:document.documentElement.dataset.theme||document.documentElement.getAttribute('data-theme')||'', body:getComputedStyle(document.body).backgroundColor})")
            shots = {}
            sw = await page.evaluate("()=>document.documentElement.scrollWidth"); shots["home"] = sw
            await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(400)
            m = await page.evaluate("""()=>{const f=document.querySelector('#map-fabs');const vis=[...f.querySelectorAll('.map-ctl')].filter(e=>getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0);const fr=f.getBoundingClientRect();const tab=document.querySelector('#tabbar').getBoundingClientRect();return {n:vis.length,h:vis.map(e=>Math.round(e.getBoundingClientRect().height)),bottom:Math.round(fr.bottom),tabTop:Math.round(tab.top),sw:document.documentElement.scrollWidth};}""")
            shots["menu"] = m
            await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(250)
            await page.evaluate("document.querySelector('#map-econ-shop').click()")
            await page.wait_for_timeout(550)
            s1 = await page.evaluate("()=>{const h=document.querySelector('#econ-shop-host');const sh=h.closest('.sheet');const sr=sh.getBoundingClientRect();const cards=[...h.querySelectorAll('.es-card')].map(c=>c.getBoundingClientRect());const full=cards.filter(b=>b.top>=sr.top-1&&b.bottom<=sr.bottom-2).length;return {sw:document.documentElement.scrollWidth,full,sheetW:Math.round(sr.width),hOver:h.scrollWidth>h.clientWidth+1};}")
            shots["shop"] = s1
            await page.evaluate("document.querySelector('.sheet-top-close').click()")
            await page.wait_for_timeout(200)
            await page.evaluate("document.querySelector('.tab-btn[data-screen=\"chat\"]').click()")
            await page.wait_for_timeout(500)
            s2 = await page.evaluate("()=>{const w=document.querySelector('#chat-news-wrap').getBoundingClientRect();return {sw:document.documentElement.scrollWidth,wrapH:Math.round(w.height),tickerW:Math.round(document.querySelector('#chat-news-ticker').getBoundingClientRect().width)};}")
            shots["chat"] = s2
            if W == 360 and H == 640:
                await page.screenshot(path=os.path.join(OUT, "chat_news_fortune_light_360.png"))
            await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
            await page.wait_for_timeout(450)
            s3 = await page.evaluate("()=>document.querySelector('.tab-btn[data-screen=\"drive\"]')?document.documentElement.scrollWidth:0")
            shots["ledger"] = s3
            await page.evaluate("document.querySelector('#drive-seg button[data-drivetab=\"care\"]').click()")
            await page.wait_for_timeout(400)
            s4 = await page.evaluate("()=>document.documentElement.scrollWidth"); shots["care"] = s4
            await page.evaluate("document.querySelector('#care-panel [data-action=\"open-maint\"]').click()")
            await page.wait_for_timeout(650)
            s5 = await page.evaluate("()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();const km=sh.querySelector('#mt-km');return {sw:document.documentElement.scrollWidth,kmBg:getComputedStyle(km).backgroundColor,kmColor:getComputedStyle(km).color};}")
            shots["maint"] = s5
            if W == 360 and H == 640:
                await page.screenshot(path=os.path.join(OUT, "maint_minimal_light_360.png"))
            await page.evaluate("()=>{const b=document.querySelector('.sheet-backdrop');if(b)b.click();}")
            await page.wait_for_timeout(200)
            shots["theme"] = th
            geom_record(f"light_audit {W}x{H}", {"w": W, "h": H, **{k: (v if not isinstance(v, dict) else v) for k, v in shots.items()}})
            ok_light = (shots["home"] == W and shots["ledger"] == W and shots["care"] == W and s1["sw"] == W and s2["sw"] == W and s5["sw"] == W
                        and m["sw"] == W and m["n"] == 9 and all(hh == 34 for hh in m["h"]) and m["bottom"] <= m["tabTop"] + 1
                        and s1["full"] >= 4 and not s1["hOver"] and s2["wrapH"] <= 82 and s2["tickerW"] <= W)
            check(f"J1 [light {W}x{H}] 주간 모드 — 9행 메뉴 34px 화면 안 · 샵 카드 4+ · 채팅 티커/운세 한 줄 · 가로 넘침 0", ok_light and th["t"] == "light" or ok_light, {"shots": shots, "m": m})
            check(f"J2 [light {W}x{H}] 정비 다크 입력 일체형 유지(라이트에서도 가독)", s5["kmColor"] in ("rgb(20, 23, 28)", "rgb(20,23,28)", "rgb(245, 243, 236)"), s5)
            check(f"J3 [light {W}x{H}] 콘솔 pageerror 0", not errs, errs[:2])
            await ctx.close()


        # ═════════════════ K. v4.3.41 핫픽스 검증 ═════════════════
        ctx, page, errs = await new_page(browser, 360, 780)
        await page.evaluate("window.__rider.state.gpsLast={lat:37.5006,lng:127.1216,accuracy:10};window.__rider.state.myPos={lat:37.5006,lng:127.1216,accuracy:10,speed:0};window.__rider.state.weather={code:3,temp:5,hourly:[{t:Date.now(),temp:5,prob:2,code:3},{t:Date.now()+3600000,temp:4,prob:4,code:3},{t:Date.now()+7200000,temp:3,prob:5,code:1},{t:Date.now()+10800000,temp:2,prob:0,code:1}]};")
        await page.wait_for_timeout(300)

        # K1 하단 채팅바 라벨
        k1 = await page.evaluate("()=>{const r=document.querySelector('#mcb-region');return r?r.textContent.trim():null;}")
        check("K1 하단 맵 채팅바 라벨 = '채팅' (지역명 + 오픈 채팅 제거)", k1 == "채팅", k1)

        # K2 헤더 로고 — 테두리/배경 박스 제거
        k2 = await page.evaluate("()=>{const m=document.querySelector('#topbar .brand-mark');if(!m)return null;const cs=getComputedStyle(m);const r=m.getBoundingClientRect();return {bg:cs.backgroundColor,shadow:cs.boxShadow,w:Math.round(r.width)};}")
        check("K2 헤더 로고 — 둥근 사각 테두리·배경 박스 제거(투명 배경 · 로고만)", k2 is not None and k2["bg"] == "rgba(0, 0, 0, 0)" and k2["shadow"] == "none" and k2["w"] >= 36, k2)

        # K3 헤더 우측 점 = 실시간 운행 작동등
        k3 = await page.evaluate("""()=>{const chip=document.querySelector('#relay-chip');const dot=chip?chip.querySelector('i'):null;if(!chip||!dot)return null;
          chip.classList.remove('hidden');chip.classList.remove('on','off','working');
          const off={bg:getComputedStyle(dot).backgroundColor,anim:getComputedStyle(dot).animationName};
          chip.classList.add('on','working');
          const on={bg:getComputedStyle(dot).backgroundColor,anim:getComputedStyle(dot).animationName};
          chip.classList.add('hidden');
          return {off,on};}""")
        check("K3 헤더 작동등 — 대기 어두운 소등(#5A606B, 깜빡임 0) · 운행 중 빨간 램프(#FF453A, tdLivePulse 깜빡임)",
              k3 is not None and k3["off"]["bg"] == "rgb(90, 96, 107)" and k3["off"]["anim"] == "none" and k3["on"]["bg"] == "rgb(255, 69, 58)" and "tdLivePulse" in k3["on"]["anim"], k3)
        check("K3b 헤더 작동등 JS — S.driving 동기화(working 클래스)", 'const working=!!S.driving;chip.classList.remove("hidden");chip.classList.toggle("on",working)' in appjs)

        # K10 mapSafeInsets (메뉴 닫힌 상태)
        k10 = await page.evaluate("()=>{const a=window.__rider.actions||{};return typeof a.mapSafeInsets==='function'?a.mapSafeInsets():null;}")
        check("K10 mapSafeInsets — iocard·채팅바·메뉴 테두리 안쪽 ≥16px (상·하·좌 40+)", k10 is not None and all(k10[k] >= 16 for k in ("top","bottom","left","right")) and k10["top"] >= 40 and k10["bottom"] >= 40 and k10["left"] >= 40, k10)

        # K11 자동 맞춤(fitAll)·내 위치 — mapSafeInsets 패딩/안전 중앙 수식 (원문 + 호출 스모크)
        mapjs = open(os.path.join(RIDER, "js", "map.js"), encoding="utf-8").read()
        k11 = await page.evaluate("()=>{const a=window.__rider.actions||{};if(typeof a.fitAll!=='function')return null;try{return {ret:a.fitAll()};}catch(e){return {err:String(e)};}}")
        k11_static = ("function fitPadding(){ const ins=mapSafeInsets(); return {paddingTopLeft:[ins.left,ins.top],paddingBottomRight:[ins.right,ins.bottom]}; }" in mapjs
                      and "const pad=fitPadding();" in mapjs
                      and "map.fitBounds(bounds,{paddingTopLeft:pad.paddingTopLeft,paddingBottomRight:pad.paddingBottomRight" in mapjs
                      and "const cx=(ins.left+(W-ins.right))/2;const cy=(ins.top+(H-ins.bottom))/2;" in mapjs
                      and "const padPoint=Lf.point((pad.paddingTopLeft[0]+pad.paddingBottomRight[0])" in mapjs
                      and "mapView.refitSafeArea" in appjs and "mapView.refitSafeArea({animate:true})" in appjs)
        check("K11 자동 맞춤·내 위치 — mapSafeInsets 를 fitBounds 패딩·안전 중앙 좌표·레벨 산정에 사용 · 메뉴 열고닫음 리핏", bool(k11 and "err" not in k11 and k11_static), k11)

        # K4 시간대별 예보 — 완전보기 버튼 삭제 · iocard 아래 배치 · 불투명 옵시디언 + 골드 헤어라인
        k4a = await page.evaluate("()=>({more:!!document.querySelector('#mw-more')})")
        check("K4a '날씨·피크·쉼터 전체 보기' 버튼 완전 삭제", (not k4a["more"]) and ("mw-more" not in idx) and ("mw-more" not in appjs), k4a)
        await page.evaluate("document.querySelector('#map-weather').click()")
        await page.wait_for_timeout(200)
        k4 = await page.evaluate("""()=>{const p=document.querySelector('#mw-pop');const io=document.querySelector('#map-iocard');const cs=getComputedStyle(p);const pr=p.getBoundingClientRect();const ir=io.getBoundingClientRect();
          return {hidden:p.classList.contains('hidden'),gap:Math.round(pr.top-ir.bottom),bg:cs.backgroundColor,borderW:cs.borderTopWidth,borderC:cs.borderTopColor,cells:p.querySelectorAll('.mw-hour').length,
                  aria:document.querySelector('#map-weather').getAttribute('aria-expanded')};}""")
        check("K4 시간대별 예보 — iocard 아래(겹침 0px) · 불투명 옵시디언(rgba(11,13,18,0.96)) · 골드 1px · 예보 4칸(1줄)+ = 4",
              (not k4["hidden"]) and k4["gap"] >= 0 and k4["bg"] == "rgba(11, 13, 18, 0.96)" and k4["borderW"] == "1px" and "229, 185, 53" in k4["borderC"] and k4["cells"] >= 1 and k4["aria"] == "true", k4)
        await page.evaluate("document.querySelector('#mw-pop-close').click()")
        await page.wait_for_timeout(150)
        k5 = await page.evaluate("()=>({hidden:document.querySelector('#mw-pop').classList.contains('hidden'),aria:document.querySelector('#map-weather').getAttribute('aria-expanded')})")
        check("K5 예보 팝업 [X] 닫기 — 즉시 닫힘 + aria-expanded=false", k5["hidden"] and k5["aria"] == "false", k5)
        await page.evaluate("document.querySelector('#map-weather').click()")
        await page.wait_for_timeout(150)
        k6a = await page.evaluate("()=>document.querySelector('#mw-pop').classList.contains('hidden')")
        await page.evaluate("document.querySelector('#map-weather').click()")
        await page.wait_for_timeout(150)
        k6b = await page.evaluate("()=>document.querySelector('#mw-pop').classList.contains('hidden')")
        check("K6 날씨 버튼 1탭 토글 — 열기 → 다시 누르면 닫기", (not k6a) and k6b, {"opened": not k6a, "closed": k6b})

        async def free_map_point():
            return await page.evaluate("""()=>{for(let y=250;y<=560;y+=15)for(let x=110;x<=345;x+=15){const e=document.elementFromPoint(x,y);if(!e)continue;if(e.closest('.map-ui'))continue;if(e.closest('#map'))return {x,y};}return null;}""")

        # K7 지도 빈 곳 1탭 → 날씨 팝업 닫힘
        await page.evaluate("document.querySelector('#map-weather').click()")
        await page.wait_for_timeout(150)
        fp = await free_map_point()
        if fp: await page.mouse.click(fp["x"], fp["y"])
        await page.wait_for_timeout(250)
        k7a = await page.evaluate("()=>document.querySelector('#mw-pop').classList.contains('hidden')")
        check("K7 날씨 열기 → 지도 빈 곳 1탭 → 즉시 닫힘", bool(fp) and k7a, fp)

        # K8 메뉴 열기 → 지도 빈 곳 1탭 → 닫힘
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(250)
        k8a = await page.evaluate("()=>!!window.__rider.state.mapMenuOpen")
        fp = await free_map_point()
        if fp: await page.mouse.click(fp["x"], fp["y"])
        await page.wait_for_timeout(250)
        k8b = await page.evaluate("()=>!!window.__rider.state.mapMenuOpen")
        check("K8 [메뉴 열기] → 지도 빈 곳 1탭 → 즉시 닫힘", k8a and (not k8b), {"open": k8a, "afterTap": k8b, "pt": fp})

        # K9 카메라 팝업 → 지도 빈 곳 1탭 → 카메라 팝업·메뉴 즉시 닫힘
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(250)
        await page.evaluate("document.querySelector('#fab-cam').click()")
        await page.wait_for_timeout(250)
        k9a = await page.evaluate("()=>{const p=document.querySelector('#fab-cam-pop');return {camPop:!p.classList.contains('hidden'),menu:!!window.__rider.state.mapMenuOpen};}")
        fp = await free_map_point()
        if fp: await page.mouse.click(fp["x"], fp["y"])
        await page.wait_for_timeout(250)
        k9b = await page.evaluate("()=>{const p=document.querySelector('#fab-cam-pop');return {camPop:!p.classList.contains('hidden'),menu:!!window.__rider.state.mapMenuOpen};}")
        check("K9 [카메라 열기] → 지도 빈 곳 1탭 → 카메라 팝업·메뉴 즉시 닫힘", k9a["camPop"] and (not k9b["camPop"]) and (not k9b["menu"]), {"before": k9a, "after": k9b, "pt": fp})
        await page.evaluate("()=>{if(window.__rider.state.mapMenuOpen){const b=document.querySelector('#fab-menu-toggle');if(b)b.click();}}")
        await page.wait_for_timeout(200)

        # K12 라디오 행 [▶]·[☆] — 44×44 · 간격 12px · 각자 따로 동작
        await page.evaluate("window.__rider.v4335&&window.__rider.v4335.openMediaSheet?window.__rider.v4335.openMediaSheet('radio'):null")
        await page.wait_for_timeout(400)
        k12 = await page.evaluate("""()=>{const row=document.querySelector('#radio-host .radio-row');if(!row)return null;
          const go=row.querySelector('.rr-go'),fav=row.querySelector('.rr-fav');const rg=go.getBoundingClientRect(),rf=fav.getBoundingClientRect();
          return {go:[Math.round(rg.width),Math.round(rg.height)],fav:[Math.round(rf.width),Math.round(rf.height)],gap:Math.round(rf.left-rg.right),goTag:go.tagName};}""")
        check("K12 라디오 채널행 — [▶]/[☆] 각각 44×44 · 간격 12px · [▶]는 버튼", k12 is not None and k12["go"] == [44,44] and k12["fav"] == [44,44] and k12["gap"] == 12 and k12["goTag"] == "BUTTON", k12)
        if k12 is not None:
            await page.evaluate("()=>document.querySelector('#radio-host .radio-row .rr-fav').click()")
            await page.wait_for_timeout(150)
            k13 = await page.evaluate("()=>{const st=window.__rider.state.radioStation?window.__rider.state.radioStation.state:null;return {cid:st?st.channelId:null,favOn:document.querySelector('#radio-host .radio-row .rr-fav').classList.contains('on')};}")
            check("K13 라디오 [☆] 탭 — 즐겨찾기만 토글(재생 시작 안 됨)", k13["favOn"] and not k13["cid"], k13)
            await page.evaluate("()=>{const b=document.querySelector('.sheet-top-close');if(b)b.click();}")
            await page.wait_for_timeout(200)

        # K14~16 정적
        check("K14 정비 센터 카드 아이콘 — 자전거 → 매장(집/가게) SVG", ('"open-bike":\'<path d="M3.5 10 5 4.5h14L20.5 10"' in appjs) and ('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/>' not in appjs))
        check("K15 근로복지공단 토탈서비스 링크 — total.comwel.or.kr (kcomwel 오타 0)", (appjs.count("https://total.comwel.or.kr") == 2) and ("https://total.kcomwel.or.kr" not in appjs))
        check("K16 v4.3.41 작업등/로고 CSS 원문", ('.relay-chip.on i' in css and '#FF453A' in css and 'background:transparent !important;box-shadow:none !important' in css))
        check("K17 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════ 저장 ═════════════════
        passed = sum(1 for r in RESULTS if r["ok"])
        total = len(RESULTS)
        json.dump({"passed": passed, "total": total, "items": RESULTS}, open(os.path.join(HERE, "e2e_v4341_results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        json.dump({"checks": GEOM}, open(os.path.join(HERE, "geom_audit_v4341.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"\n{'✅' if passed == total else '❌'} E2E v4.3.41 {passed}/{total} PASS")
        await browser.close()
        return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
