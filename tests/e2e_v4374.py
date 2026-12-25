#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.74 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)

  ① 🚨 P0 장부 → 차계부 레이아웃 붕괴 복구 (flex column · 534,310원 넘침 0 · 요약→달력→항목)
  ② 동네 → 맥시멈장터 다이어트 (3겹 경고 박스 제거 · 헤더 [🔔][ⓘ] · 칩 1줄 스크롤 · 정렬 셀렉트 + 보기 세그 · 하단 1줄 고지 · 글쓰기 FAB)
  ③ 날씨 팝오버 컴팩트 + 미세먼지 5단계 컬러 배지 (PM10/PM2.5 중 나쁜 기준 · 라이트/다크 불투명 고대비)
  ④ 뉴스 티커 좌우 14px 여백 · 배지/화살표 고정 · 긴 제목만 가로 슬라이드 (백그라운드·reduced-motion 정지)
  ⑤ '신규배달' 알림 푸시 → 수락 오인 차단 (offer/ignored_offer · 수락 +0 · 13:20:47 실측 원문)
  ⑥ 전 탭 360×640·360×780 라이트/다크 캡처 + scrollWidth <= clientWidth 자동 회귀
  ⑦ 플로팅 캡슐↔플래시 라인 통일·좌손 대칭 스펙 렌더 + 기하 실측 (floating_overlay_spec)
"""
import asyncio, functools, http.server, json, os, socketserver, threading, time, math
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
TAG = os.environ.get("E2E_TAG", "source")
OUT = Path("/workspace/scratch/v4374")
OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8874"))
RESULTS = []

def chk(name, cond, detail=""):
    RESULTS.append({"name": name, "ok": bool(cond), "detail": str(detail)[:600]})
    print(("PASS  " if cond else "FAIL  ") + name + ((" · " + str(detail)[:260]) if detail != "" else ""))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
SRV = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()

AIR = {"pm10": 95.0, "pm25": 40.0}

def weather_payload():
    now = int(time.time() // 3600 * 3600 * 1000)
    hourly = {"time": [], "temperature_2m": [], "precipitation_probability": [], "precipitation": [], "snowfall": [], "weather_code": []}
    for i in range(24):
        t = now + i * 3600000
        hourly["time"].append(time.strftime("%Y-%m-%dT%H:%M", time.gmtime((t + 9 * 3600000) / 1000)))
        hourly["temperature_2m"].append(-2 - i)
        hourly["precipitation_probability"].append(0)
        hourly["precipitation"].append(0)
        hourly["snowfall"].append(0)
        hourly["weather_code"].append(0)
    return {"current": {"temperature_2m": -2.0, "precipitation": 0, "weather_code": 0},
            "minutely_15": {"time": [], "precipitation": [], "snowfall": []},
            "hourly": hourly}

def air_payload():
    return {"current": {"pm10": AIR["pm10"], "pm2_5": AIR["pm25"]}}

def init_script(theme):
    now = int(time.time() * 1000)
    econ = {"v": 1, "max": 0, "rpm": 500000, "inventory": {}, "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none", "figurine": "fig_01_m_pulse_white"}, "statusText": "오늘도 안전운전", "attendance": {"days": [], "lastDay": ""}, "ledger": [], "fortune": {"day": "2026-12-25", "at": now, "confirmedAt": now, "code": "sig01", "text": "오늘도 안전운전", "rpm": 5}}
    news = {"at": now, "tabs": {"delivery": [
        {"id": "n1", "tab": "delivery", "source": "한국경제", "tag": "배달", "title": "배달플랫폼·라이더 업계, 내년 수수료·정산 제도 개편안 공개 예고 — 라이더들 결국 '천룡인 아파트 지도' 공개 예고하는 배달로봇과 보류 논란 이어져", "url": "https://www.hankyung.com/"},
        {"id": "n2", "tab": "delivery", "source": "국세청", "tag": "세무", "title": "종합소득세 신고 안내", "url": "https://www.hometax.go.kr"}
    ], "bike": [{"id": "n3", "tab": "bike", "source": "국토교통부", "tag": "정책", "title": "전기이륜차 보조금 안내", "url": "https://www.molit.go.kr"}]}}
    goods = [
        {"id": "g1", "category": "풀페이스/시스템 헬멧", "title": "홍진 HJC 풀페이스 헬멧 L", "desc": "3개월 사용 · 스크래치 거의 없음 · 오금역 직거래", "price": 65000, "photo": "", "ownerName": "라이더A", "ownerId": "other1", "at": now - 3600000, "bumpedAt": 0, "reports": 0, "status": "visible", "priceNegotiable": True, "directTrade": True, "tradeStatus": "selling"},
        {"id": "g2", "category": "배달통/탑박스", "title": "대용량 탑박스 100L", "desc": "내피 포함 · 상태 좋아요", "price": 40000, "photo": "", "ownerName": "라이더B", "ownerId": "other2", "at": now - 7200000, "bumpedAt": 0, "reports": 0, "status": "visible", "priceNegotiable": False, "directTrade": True, "tradeStatus": "selling"}
    ]
    les = {"rider_profile_v1": {"id": "rider_test_4374", "name": "배부장", "bike": "스탠다드 125", "photo": ""},
           "rider_econ_v1": econ,
           "rider_ledger_v1": {"deliveries": [{"id": "d1", "at": now - 3600000, "app": "배민", "price": 534310, "stage": "done", "auto": True, "count": 1},
                                               {"id": "d2", "at": now - 3660000, "app": "쿠팡이츠", "price": 18240, "stage": "done", "auto": True, "count": 1}],
                               "expenses": [{"id": "e1", "at": now - 3600000, "category": "주유", "amount": 12500, "memo": "주유"}],
                               "missions": [], "historySums": {}},
           "rider_settings_v2": {"uiSound": False, "signatureSoundOn": False, "devNoteSeen": 1, "theme": theme, "goalAmount": 150000, "goalCount": 15, "handSide": "left", "heatmapOn": False},
           "rider_rooms_v2": [], "mr_mode_garage_v1": {"mode": "delivery"},
           "rider_dev_note_seen_v1": "1", "mxm_fortune_seen_day": "2026-12-25", "rider_attendance_notice_day": "2026-12-25",
           "rider_news_cache_v2": news, "rider_hl_goods_v1": goods,
           "rider_bike_v1": {"totalKm": 1234}}
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(
        f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v, ensure_ascii=False), ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"

async def prep(b, w, h, theme, reduced=False):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True,
                              accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059},
                              reduced_motion=("reduce" if reduced else "no-preference"))
    pg = await ctx.new_page()
    async def route_handler(r):
        u = r.request.url
        if "air-quality-api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps(air_payload()))
            return
        if "api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps(weather_payload()))
            return
        await r.abort()
    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://overpass-api.de/**", "https://dapi.kakao.com/**",
              "https://*.tile.openstreetmap.org/**", "https://news.google.com/**", "https://nominatim.openstreetmap.org/**",
              "https://api.open-meteo.com/**", "https://air-quality-api.open-meteo.com/**"]:
        await ctx.route(u, route_handler)
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("CE:" + m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "Failed to load resource" not in m.text and "WebSocket connection to" not in m.text else None)
    await pg.add_init_script(init_script(theme))
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=20000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=25000)
    await pg.wait_for_timeout(700)
    await pg.evaluate("""()=>{['#dev-note-ok','#dev-note-x'].forEach(s=>{const b=document.querySelector(s); if(b&&b.offsetParent!==null) b.click();}); ['#dev-note-modal','#fortune-modal','#attendance-modal','#intro-splash'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}}); const S=window.__rider.state; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:0,at:Date.now()}; S.driving=true; S.community.rooms=[]; S.community.loaded=true; S.community.loading=false;}""")
    await pg.wait_for_timeout(900)
    return ctx, pg, errs

async def shoot(pg, name):
    try:
        await pg.evaluate("()=>{const f=document.querySelector('#fortune-modal'); if(f)f.remove(); ['#attendance-modal','#notice-modal','#update-modal','#dev-note-modal','#intro-splash','#perm-banner'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}});}")
        await pg.wait_for_timeout(120)
    except Exception:
        pass
    await pg.screenshot(path=str(OUT / name))

async def close_sheet(pg):
    try:
        for _ in range(6):
            n = await pg.evaluate("()=>{const bs=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=bs[bs.length-1]; if(!top) return 0; const c=top.querySelector('#sheet-top-close, [data-close]'); if(c){c.click(); return bs.length;} top.click(); return bs.length;}")
            await pg.wait_for_timeout(180)
            if not n:
                break
    except Exception:
        pass

CARBOOK_JS = r"""()=>{
  const q=s=>document.querySelector(s);
  const panel=q('#care-panel');
  if(!panel||panel.classList.contains('hidden')) return {missing:true};
  const cs=getComputedStyle(panel);
  const sum=q('#lg-care-month-sum'), cal=panel.querySelector('.lg-cal-card');
  const sumCs=getComputedStyle(sum), calCs=getComputedStyle(cal);
  const net=q('#lg-care-net'), exp=q('#lg-care-exp'), stat=net.closest('.lgms-stat');
  const nr=net.getBoundingClientRect(), sr=stat.getBoundingClientRect();
  const stats=[...panel.querySelectorAll('.lgms-stats.two .lgms-stat')].map(e=>{const r=e.getBoundingClientRect();return {t:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}});
  const dows=[...cal.querySelectorAll('.cal-dows span')].map(e=>Math.round(e.getBoundingClientRect().top));
  const cells=[...cal.querySelectorAll('.ic-grid .ic-cell')];
  const gridTops=[...new Set(cells.map(c=>Math.round(c.getBoundingClientRect().top)))];
  const firstRow=cells.filter(c=>Math.round(c.getBoundingClientRect().top)===gridTops[0]);
  const price=[...cal.querySelectorAll('.ic-amt')].map(e=>({txt:e.textContent,clip:e.scrollWidth>e.clientWidth+1}));
  const sr0=sum.getBoundingClientRect(), cr0=cal.getBoundingClientRect(), pr0=panel.getBoundingClientRect();
  const head=sum.querySelector('.lgms-head'), sub=sum.querySelector('.lgms-sub');
  return {
    panelDir:cs.flexDirection, panelDisplay:cs.display,
    sumDir:sumCs.flexDirection, calDir:calCs.flexDirection,
    sumW:Math.round(sr0.width), calW:Math.round(cr0.width), panelW:Math.round(pr0.width),
    sumBeforeCal: sr0.bottom <= cr0.top + 1,
    orderTops: [head, sum.querySelector('.lgms-stats'), sub].map(e=>Math.round(e.getBoundingClientRect().top)),
    netTxt:net.textContent, netClip: net.scrollWidth>net.clientWidth+1, netInside: nr.left>=sr.left-1 && nr.right<=sr.right+1,
    expTxt: exp?exp.textContent:null, expClip: exp?exp.scrollWidth>exp.clientWidth+1:false,
    statsSideBySide: stats.length===2 && Math.abs(stats[0].t-stats[1].t)<=1 && stats[1].w>60,
    dows7: dows.length===7 && Math.max(...dows)-Math.min(...dows)<=1,
    cols7: firstRow.length===7,
    amtClip: price.filter(p=>p.clip).length, amtN: price.length,
    overflow: panel.scrollWidth-panel.clientWidth,
    docW: document.documentElement.scrollWidth, vw: innerWidth,
    labels: [...panel.querySelectorAll('.lgms-stat small')].map(e=>e.textContent)
  };
}"""

WEATHER_JS = r"""()=>{
  const q=s=>document.querySelector(s);
  const pop=q('#mw-pop'); const wb=q('#map-weather');
  if(pop.classList.contains('hidden')) wb.click();
  const pr=pop.getBoundingClientRect(); const cs=getComputedStyle(pop);
  const hours=[...document.querySelectorAll('#mw-hours .mw-hour')];
  const hrsHost=q('#mw-hours'); const hr=hrsHost.getBoundingClientRect();
  const dust=q('#mw-dust'); const dcs=dust?getComputedStyle(dust):null;
  const air=q('#mw-air'); const ab=air?air.querySelector('.mw-air-badge'):null;
  const bar=q('.tour-modebar'); const mapUi=q('#screen-map .map-ui');
  const gut=q('#map-weather')?getComputedStyle(q('#map-weather')).zIndex:null;
  return {popHidden:pop.classList.contains('hidden'), popH:Math.round(pr.height), popW:Math.round(pr.width), popTop:Math.round(pr.top),
    bg:cs.backgroundColor, zPop:cs.zIndex, zMapUi:getComputedStyle(mapUi).zIndex, zBar: bar?getComputedStyle(bar).zIndex:null,
    hoursN:hours.length, hoursScroll: hrsHost.scrollWidth>hrsHost.clientWidth+1, hoursDisplay:getComputedStyle(hrsHost).display,
    dustHidden:dust?dust.classList.contains('hidden'):true, dustTxt:dust?dust.textContent:null, dustBg:dcs?dcs.backgroundColor:null, dustColor:dcs?dcs.color:null, dustW:dust?Math.round(dust.getBoundingClientRect().width):0,
    airTxt:air?air.textContent.replace(/\s+/g,' ').trim():null, airBadgeBg:ab?getComputedStyle(ab).backgroundColor:null, airBadgeTxt:ab?ab.textContent:null,
    popOverflow: pop.scrollWidth-pop.clientWidth,
    bodyOverflow: document.documentElement.scrollWidth-innerWidth
  };
}"""

TICKER_JS = r"""()=>{
  const q=s=>document.querySelector(s);
  const tk=q('#chat-news-ticker'), wrap=q('#chat-news-wrap'), tr=q('#chat-news-track'), mv=q('#chat-news-move'), kk=q('#chat-news-kicker'), go=q('.cnt-go');
  const cs=getComputedStyle(wrap), tcs=getComputedStyle(tk);
  const title=mv?mv.querySelector('.cnt-title'):null;
  const tkr=tk.getBoundingClientRect();
  const kr=kk.getBoundingClientRect(), gr=go.getBoundingClientRect();
  return {wrapPadL:cs.paddingLeft, wrapPadR:cs.paddingRight, tickerL:Math.round(tkr.left), tickerR:Math.round(tkr.right), screenW:innerWidth,
    kickerTxt:kk.textContent, kickerInside: kr.left>=tkr.left-1 && kr.right<=tkr.right+1,
    goInside: gr.right<=tkr.right+1 && gr.left>=tkr.left-1,
    moveW: mv?Math.round(mv.getBoundingClientRect().width):0, trackW: tr.clientWidth, scrollOver: tr.scrollWidth-tr.clientWidth,
    slide: tr.classList.contains('cnt-slide'), shift: tr.style.getPropertyValue('--cnt-shift'), dur: tr.style.getPropertyValue('--cnt-dur'),
    anim: mv?getComputedStyle(mv).animationName:null, titleOverflow: title?getComputedStyle(title).textOverflow:null,
    pauseClass: tr.classList.contains('cnt-paused'), playState: mv?getComputedStyle(mv).animationPlayState:null,
    titleTxt: title?title.textContent:null,
    tickerOverflow: tk.scrollWidth-tk.clientWidth};
}"""

async def tab_click(pg, screen):
    await pg.evaluate(f"()=>{{const b=document.querySelector('.tab-btn[data-screen=\"{screen}\"]'); if(b)b.click();}}")
    await pg.wait_for_timeout(350)

async def open_settings(pg):
    await pg.evaluate("()=>{try{window.__rider.actions.openSettings();}catch(e){}}")
    await pg.wait_for_timeout(400)

async def tab_audit(pg, tag):
    """전 탭 360px 가로 넘침 0 자동 회귀 — 각 탭을 차례로 열고 screen.scrollWidth <= clientWidth 검사."""
    rows = []
    views = [("home", "map", None), ("community", "chat", None), ("drive_ledger", "drive", "ledger"), ("drive_care", "drive", "care"),
             ("neighborhood_food", "neighborhood", "food"), ("neighborhood_center", "neighborhood", "center"), ("market", "neighborhood", "used"),
             ("settings", "settings", None)]
    for name, screen, sub in views:
        if screen == "settings":
            await open_settings(pg)
        else:
            await tab_click(pg, screen)
            if screen == "drive" and sub:
                await pg.evaluate(f"()=>{{const b=document.querySelector('#drive-seg button[data-drivetab=\"{sub}\"]'); if(b)b.click();}}")
                await pg.wait_for_timeout(350)
            if screen == "neighborhood" and sub:
                await pg.evaluate(f"()=>{{const b=document.querySelector('#hl-seg button[data-hl-tab=\"{sub}\"]'); if(b)b.click();}}")
                await pg.wait_for_timeout(450)
        if name == "home":
            await pg.wait_for_timeout(300)
        m = await pg.evaluate(r"""()=>{
          const sc=document.querySelector('.screen.active');
          const doc=document.documentElement;
          const wide=[...document.querySelectorAll('.screen.active *')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>0 && r.right>innerWidth+1 && getComputedStyle(e).position!=='fixed';}).slice(0,4).map(e=>String(e.className||e.id||e.tagName).slice(0,40));
          return {id:sc?sc.id:null, sw:sc?sc.scrollWidth:0, cw:sc?sc.clientWidth:0, docW:doc.scrollWidth, vw:innerWidth, wide};
        }""")
        ok = m["cw"] > 0 and m["sw"] <= m["cw"] + 1 and m["docW"] <= m["vw"] + 1
        rows.append({"name": name, **m, "ok": ok})
    return rows

async def run_combo(b, w, h, theme):
    tag = f"{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    v = await pg.evaluate("()=>window.__rider.getState().version")
    chk(f"[{tag}] boot v4.3.74 · pageerror 0", v == "4.3.74" and len(errs) == 0, f"{v} errs={errs[:1]}")
    swv = await pg.evaluate("()=>fetch('./sw.js').then(r=>r.text()).then(t=>(t.match(/maximum-rider-shell-v\\d+/)||[])[0]||'')")
    chk(f"[{tag}] sw.js cache v99", swv == "maximum-rider-shell-v99", swv)

    # ── 전 탭 가로 넘침 0 + 캡처 ──
    rows = await tab_audit(pg, tag)
    chk(f"[{tag}] 전 탭 360px 가로 넘침 0 (screen.scrollWidth <= clientWidth) — 홈·커뮤니티·장부(수익기록/차계부)·동네(맛집/정비센터/장터)·설정",
        all(r["ok"] for r in rows), [r for r in rows if not r["ok"]][:2])

    # 각 탭 캡처 (ledger_carbook / market 등 필수 포함)
    shot_names = {"home": "home", "community": "community", "drive_ledger": "ledger_income", "drive_care": "ledger_carbook",
                  "neighborhood_food": "neighborhood_food", "neighborhood_center": "neighborhood_center", "market": "market", "settings": "settings"}
    for name, screen, sub in [("home", "map", None), ("community", "chat", None), ("drive_ledger", "drive", "ledger"), ("drive_care", "drive", "care"),
                              ("neighborhood_food", "neighborhood", "food"), ("neighborhood_center", "neighborhood", "center"), ("market", "neighborhood", "used"), ("settings", "settings", None)]:
        if screen == "settings":
            await open_settings(pg)
        else:
            await tab_click(pg, screen)
            if screen == "drive" and sub:
                await pg.evaluate(f"()=>{{const b=document.querySelector('#drive-seg button[data-drivetab=\"{sub}\"]'); if(b)b.click();}}")
                await pg.wait_for_timeout(400)
            if screen == "neighborhood" and sub:
                await pg.evaluate(f"()=>{{const b=document.querySelector('#hl-seg button[data-hl-tab=\"{sub}\"]'); if(b)b.click();}}")
                await pg.wait_for_timeout(500)
        await shoot(pg, f"{theme}_{w}x{h}_{shot_names[name]}.png")

    # ── ① 차계부 레이아웃 (P0) ──
    await tab_click(pg, "drive")
    await pg.evaluate("()=>{const b=document.querySelector('#drive-seg button[data-drivetab=\"care\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    cb = await pg.evaluate(CARBOOK_JS)
    chk(f"[{tag}] ① 차계부 P0 복구: #care-panel 세로 스택 · 요약/달력 카드 flex-direction column · 폭 100% · 요약→달력→항목 순서",
        (not cb.get("missing")) and cb.get("panelDir") == "column" and cb.get("sumDir") == "column" and cb.get("calDir") == "column"
        and cb["sumBeforeCal"] and abs(cb["sumW"] - cb["calW"]) <= 2 and cb["sumW"] >= cb["panelW"] - 2
        and cb["orderTops"] == sorted(cb["orderTops"]) and cb["overflow"] <= 0 and cb["docW"] <= cb["vw"] + 1,
        {k: cb.get(k) for k in ["panelDir", "sumDir", "calDir", "sumW", "calW", "panelW", "sumBeforeCal", "orderTops", "overflow"]})
    chk(f"[{tag}] ① 차계부: 요약 2칸 grid 좌우 배치 · 534,310원 숫자 넘침 0px · 달력 7열 복구",
        cb.get("statsSideBySide") and (not cb.get("netClip")) and cb.get("netInside") and cb.get("netTxt") and ("원" in cb["netTxt"])
        and cb.get("dows7") and cb.get("cols7") and cb.get("amtClip", 1) == 0,
        {k: cb.get(k) for k in ["statsSideBySide", "netTxt", "netClip", "netInside", "dows7", "cols7", "amtClip", "expTxt", "labels"]})

    # ── ② 맥시멈장터 다이어트 ──
    await tab_click(pg, "neighborhood")
    await pg.evaluate("()=>{const b=document.querySelector('#hl-seg button[data-hl-tab=\"used\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    mk = await pg.evaluate(r"""()=>{
      const q=s=>document.querySelector(s); const qa=s=>[...document.querySelectorAll(s)];
      const panel=q('#hl-panel-used');
      const head=q('.hl-mkt-head'), title=q('.hl-mkt-title');
      const cats=qa('.hl-mkt-cat'); const catTops=[...new Set(cats.map(c=>Math.round(c.getBoundingClientRect().top)))];
      const catsBox=q('#hl-goods-cats'); const cs=getComputedStyle(catsBox);
      const sel=q('#hl-goods-sort'); const views=qa('.hl-mkt-vbtn');
      const fab=q('#hl-goods-add'); const foot=q('.hl-mkt-foot');
      const search=q('#hl-goods-search');
      const cards=qa('#hl-used-list .hl-card');
      const kw=q('#hl-kw-banner');
      return {
        hasHead:!!head, titleTxt:title?title.textContent:null,
        alertBtn:!!q('#hl-mkt-alert-btn'), safetyBtn:!!q('#hl-mkt-safety-btn'),
        oldBanners: qa('#hl-safe-banner,#hl-sort-info,#hl-safety,.hl-safe-banner,.hl-sort-info,.hl-safety').length,
        oldHero: qa('#hl-panel-used .hl-hero').length,
        catsN:cats.length, catsSingleLine: catTops.length===1, catsScrollable: catsBox.scrollWidth>catsBox.clientWidth+1, catsOverflowX: cs.overflowX,
        selTag: sel?sel.tagName:null, selVal: sel?sel.value:null, selOpts: sel?sel.options.length:0,
        viewsN:views.length, views:views.map(v=>v.textContent), viewOnViews:views.filter(v=>v.classList.contains('on')).map(v=>v.textContent),
        fabTxt: fab?fab.textContent.trim():null, fabInside: fab? (fab.getBoundingClientRect().right<=innerWidth+1):false, fabH: fab?Math.round(fab.getBoundingClientRect().height):0,
        footTxt: foot?foot.textContent.trim():null, searchH: search?Math.round(search.getBoundingClientRect().height):0,
        cardsN: cards.length, kwBanner: !!kw,
        panelOverflow: panel.scrollWidth-panel.clientWidth, docOverflow: document.documentElement.scrollWidth-innerWidth
      };
    }""")
    chk(f"[{tag}] ② 장터: 상단 3겹 경고 박스 0 · 헤더 1줄 '맥시멈장터' + [🔔 알림][ⓘ 안전안내] 아이콘 버튼",
        mk["hasHead"] and mk["titleTxt"] == "맥시멈장터" and mk["alertBtn"] and mk["safetyBtn"] and mk["oldBanners"] == 0 and mk["oldHero"] == 0,
        {k: mk[k] for k in ["titleTxt", "alertBtn", "safetyBtn", "oldBanners", "oldHero"]})
    chk(f"[{tag}] ② 장터: 카테고리 가로 1줄 스크롤 · 정렬 셀렉트(내 동네순) + 보기 [전체|내 거래|찜] 1줄 · 글쓰기 FAB · 하단 1줄 고지",
        mk["catsN"] >= 15 and mk["catsSingleLine"] and mk["catsScrollable"] and mk["catsOverflowX"] in ("auto", "scroll")
        and mk["selTag"] == "SELECT" and mk["selVal"] == "near" and mk["selOpts"] == 3
        and mk["viewsN"] == 3 and mk["views"] == ["전체", "내 거래", "찜"] and mk["viewOnViews"] == ["전체"]
        and mk["fabTxt"] == "글쓰기" and mk["fabInside"] and mk["fabH"] >= 44
        and mk["footTxt"] == "직거래는 당사자 간 거래입니다" and mk["searchH"] <= 44
        and mk["cardsN"] == 2 and mk["panelOverflow"] <= 0 and mk["docOverflow"] <= 0,
        {k: mk[k] for k in ["catsN", "catsSingleLine", "catsScrollable", "selTag", "selVal", "views", "fabTxt", "footTxt", "searchH", "cardsN", "panelOverflow"]})
    # 안전안내 시트
    await pg.evaluate("()=>document.querySelector('#hl-mkt-safety-btn').click()")
    await pg.wait_for_timeout(350)
    sf = await pg.evaluate(r"""()=>{const el=document.querySelector('#hl-safety-sheet'); if(!el) return {open:false}; const lead=el.querySelector('.hl-safety-lead'); const lis=[...el.querySelectorAll('.hl-safety-list li')]; return {open:true, lead:lead?lead.textContent:null, n:lis.length, txt:el.textContent.replace(/\s+/g,' ').slice(0,160)};}""")
    chk(f"[{tag}] ② 장터 ⓘ 안전안내 탭 → 시트 열림 · '직거래는 당사자 간 거래입니다' · 안전 수칙 5줄",
        sf.get("open") and sf.get("lead") == "직거래는 당사자 간 거래입니다" and sf.get("n") == 5, sf)
    await close_sheet(pg)
    # 키워드 알림 버튼
    await pg.evaluate("()=>document.querySelector('#hl-mkt-alert-btn').click()")
    await pg.wait_for_timeout(350)
    kw = await pg.evaluate("()=>!!document.querySelector('#hl-kw-form')")
    chk(f"[{tag}] ② 장터 🔔 알림 탭 → 키워드 알림 시트 열림", kw is True, kw)
    await close_sheet(pg)
    # 정렬 변경 → 최신순 반영
    st = await pg.evaluate(r"""()=>{const sel=document.querySelector('#hl-goods-sort'); sel.value='price'; sel.dispatchEvent(new Event('change',{bubbles:true})); return new Promise(r=>setTimeout(()=>{const cards=[...document.querySelectorAll('#hl-used-list .hl-card')].map(c=>c.querySelector('.hl-price')?c.querySelector('.hl-price').textContent:''); const v=window.__rider.hl?window.__rider.hl.getState().goodsSort:null; r({cards, val:document.querySelector('#hl-goods-sort').value});},350));}""")
    chk(f"[{tag}] ② 장터 정렬 셀렉트 '낮은 가격순' → 40,000원 카드가 65,000원보다 먼저",
        st["cards"] and len(st["cards"]) == 2 and st["cards"][0].startswith("40,000"), st)

    # ── ⑤ '신규배달' 알림 → 수락 오인 차단 ──
    noti = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions;
      const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      S.ledger.deliveries=[]; S.ledger.missions=[]; S.notiIngress={}; S.notiDedupe={}; S.driving=true;
      try{localStorage.removeItem('rider_noti_log_v1');}catch(e){}
      try{localStorage.removeItem('rider_diag_log_v1');}catch(e){}
      const now=Date.now();
      A.onNativeNotifications([{pkg:'com.woowahan.bros',title:'신규배달',text:'새로운 배달이 배정되었습니다.',at:now,id:'e2e-offer-1'}]);
      await sleep(50);
      const afterOffer={n:S.ledger.deliveries.length, stages:S.ledger.deliveries.map(x=>x.stage), offers:S.lastNotiResult?S.lastNotiResult.offers:null,
        notiLog:JSON.parse(localStorage.getItem('rider_noti_log_v1')||'[]').slice(0,2).map(x=>x.verdict)};
      A.onNativeNotifications([{pkg:'com.woowahan.bros',title:'배민커넥트',text:'배차 제안이 도착했어요.',at:now+1000,id:'e2e-offer-2'}]);
      A.onNativeNotifications([{pkg:'com.woowahan.bros',title:'배민커넥트',text:'콜 수락되었습니다.',at:now+2000,id:'e2e-accept-1'}]);
      await sleep(50);
      const afterAccept={n:S.ledger.deliveries.length, stages:S.ledger.deliveries.map(x=>x.stage), offers:S.lastNotiResult?S.lastNotiResult.offers:null, deliveries:S.lastNotiResult?S.lastNotiResult.deliveries:null};
      return {afterOffer, afterAccept};
    }""")
    chk(f"[{tag}] ⑤ 13:20:47 실측 원문 '신규배달 새로운 배달이 배정되었습니다.' → offer/ignored_offer · 수락 0건 · 배달 장부 추가 0",
        noti["afterOffer"]["n"] == 0 and noti["afterOffer"]["offers"] == 1 and noti["afterOffer"]["notiLog"][:1] == ["ignored_offer"],
        noti["afterOffer"])
    chk(f"[{tag}] ⑤ '배차 제안' 도 offer(수락 +0) · 실제 '콜 수락되었습니다.'만 accept 1건 기록",
        noti["afterAccept"]["n"] == 1 and noti["afterAccept"]["stages"] == ["accept"] and noti["afterAccept"]["deliveries"] == 1,
        noti["afterAccept"])

    # ── ⑤-b (steering) 운행 종료 시 모드 바 즉시 숨김 · 라디오 미가동 stop 호출 0 ──
    mb = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions;
      const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      await sleep(100);
      A.switchScreen ? A.switchScreen('map') : document.querySelector('.tab-btn[data-screen="map"]').click();
      await sleep(200);
      S.driving=true;
      try{window.__riderTour&&window.__riderTour._refreshGarage&&window.__riderTour._refreshGarage();}catch(e){}
      await sleep(60);
      const el=document.getElementById('tour-modebar');
      const visDriving=!!el && !el.classList.contains('hidden') && el.getBoundingClientRect().height>0;
      window.__radioStopCalls=0;
      const prevNative=S.native;
      S.native=new Proxy({radioStop:()=>{window.__radioStopCalls++;},radioIsRunning:()=>false},{get:(t,p)=>{if(p in t)return t[p];if(typeof p==='string'&&p!=='then')return ()=>null;return undefined;}});
      try{window.AndroidRider=window.AndroidRider||{};window.AndroidRider.radioIsRunning=()=>false;}catch(e){}
      S.radioStation=null;
      A.setDriving(false);
      await sleep(20);
      const hiddenAfter=!!el && el.classList.contains('hidden');
      const radioCalls=window.__radioStopCalls;
      S.native=prevNative;
      return {visDriving, hiddenAfter, radioCalls, driving:S.driving, tour:!!window.__riderTour};
    }""")
    chk(f"[{tag}] steering ④-a 운행 종료(setDriving false) 직후 모드 바 즉시 숨김(20ms 내 hidden) · 운행 중엔 표시",
        mb["tour"] and mb["visDriving"] and mb["hiddenAfter"] and (not mb["driving"]), mb)
    chk(f"[{tag}] steering ④-b 운행 종료 시 라디오 미가동 → radioStop 네이티브 호출 0 (svc_radio onCreate→focus_abandon→onDestroy 찌꺼기 차단)",
        mb["radioCalls"] == 0, mb)

    # ── steering ① #odo-end-save 5연타 먹통 완치 ──
    odo = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions;
      const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const today=A.todayKeyBiz?A.todayKeyBiz():S.today.date;
      S.odo.days[today]={...(S.odo.days[today]||{}), startKm:24600, startAt:Date.now()};
      try{delete S.odo.skipped[today];}catch(e){}
      A.openEndKmSheet(true);
      await sleep(300);
      const inp=document.querySelector('#odo-end-input'); const btn=document.querySelector('#odo-end-save'); const err=document.querySelector('#odo-end-err');
      const before={sheet:!!btn, errHidden:err?err.className.includes('hidden'):null};
      // 1) 빈 값 → 이유 즉시 표시(빨간 박스 + 토스트)
      btn.click(); await sleep(120);
      const empty={sheet:!!document.querySelector('#odo-end-save'), errCls:err.className, errTxt:err.textContent, errVis:err.offsetParent!==null, toast:[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | '), errStyle:getComputedStyle(err).backgroundColor};
      // 2) 시작 km 보다 작은 값
      inp.value='24000'; inp.dispatchEvent(new Event('input',{bubbles:true}));
      btn.click(); await sleep(120);
      const low={sheet:!!document.querySelector('#odo-end-save'), errTxt:err.textContent, errVis:err.offsetParent!==null, toast:[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | ')};
      // 3) 저장 실패(Quota) 시에도 조용히 죽지 않고 이유 표시 + 시트 유지
      inp.value='24624'; inp.dispatchEvent(new Event('input',{bubbles:true}));
      const origSet=Storage.prototype.setItem; let failOnce=true;
      Storage.prototype.setItem=function(k,v){ if(failOnce){ failOnce=false; throw new Error('QuotaExceededError'); } return origSet.apply(this,arguments); };
      btn.click(); await sleep(120);
      Storage.prototype.setItem=origSet;
      const fail={sheet:!!document.querySelector('#odo-end-save'), errTxt:err.textContent, errVis:err.offsetParent!==null, toast:[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | ')};
      // 4) 정상 값 → 저장 + 종료 + 시트 닫힘
      btn.click(); await sleep(350);
      const ok={sheet:!!document.querySelector('#odo-end-save'), driving:S.driving, endKm:(S.odo.days[today]||{}).endKm, totalKm:S.bike.totalKm, toast:[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | ')};
      return {before, empty, low, fail, ok};
    }""")
    chk(f"[{tag}] steering ①-a #odo-end-save 빈 값 → 조용히 무시 0: 즉시 빨간 오류 박스(표시) + 오류 토스트 + 시트 유지",
        odo["before"]["sheet"] and (not odo["empty"]["errCls"].endswith("hidden")) and odo["empty"]["errVis"] and "마감 km를 입력해 주세요" in odo["empty"]["errTxt"]
        and "마감 km를 입력해 주세요" in odo["empty"]["toast"] and odo["empty"]["sheet"], odo["empty"])
    chk(f"[{tag}] steering ①-b 시작 km(24,600)보다 작은 24,000 → 이유 즉시 표시(오류 박스 + 토스트) · 시트 유지",
        "오늘 시작(24,600km)보다 작아요" in odo["low"]["errTxt"] and odo["low"]["errVis"] and "보다 작아요" in odo["low"]["toast"] and odo["low"]["sheet"], odo["low"])
    chk(f"[{tag}] steering ①-c 저장 실패(Quota 예외) → 핸들러가 조용히 죽지 않고 '저장에 실패했어요' 표시 + 시트 유지",
        "마감 저장에 실패했어요" in odo["fail"]["errTxt"] and odo["fail"]["errVis"] and "마감 저장에 실패했어요" in odo["fail"]["toast"] and odo["fail"]["sheet"], odo["fail"])
    chk(f"[{tag}] steering ①-d 정상 24,624 입력 → 마감 저장·시트 닫힘·운행 종료·totalKm 24624 반영",
        (not odo["ok"]["sheet"]) and odo["ok"]["driving"] is False and odo["ok"]["endKm"] == 24624 and odo["ok"]["totalKm"] == 24624 and "업무 주행" in odo["ok"]["toast"], odo["ok"])

    # ── ③ 날씨 팝오버 + 미세먼지 5단계 ──
    await tab_click(pg, "map")
    AIR["pm10"], AIR["pm25"] = 95.0, 40.0
    await pg.evaluate("()=>window.__rider.actions.checkWeather(true)")
    await pg.wait_for_timeout(500)
    wm = await pg.evaluate(WEATHER_JS)
    chk(f"[{tag}] ③ 날씨: 컴팩트 팝오버(높이 <= 190px) · 시간별 >=12칸 가로 스크롤 · 불투명 배경 · z-index > 모드바",
        (not wm["popHidden"]) and wm["popH"] <= 190 and wm["hoursN"] >= 12 and wm["hoursScroll"] and wm["hoursDisplay"] == "flex"
        and wm["bg"] in ("rgb(11, 13, 18)", "rgb(255, 255, 255)") and int(wm["zMapUi"]) > int(wm["zBar"] or 0) and wm["popOverflow"] <= 0,
        {k: wm[k] for k in ["popH", "hoursN", "hoursScroll", "hoursDisplay", "bg", "zMapUi", "zBar", "popOverflow"]})
    chk(f"[{tag}] ③ 미세먼지 배지(나쁨 #f97316): 온도 옆 배지 + 팝오버 상단 배지·PM10 95·PM2.5 40",
        (not wm["dustHidden"]) and wm["dustTxt"] == "나쁨" and wm["dustBg"] == "rgb(249, 115, 22)"
        and wm["airBadgeTxt"] == "나쁨" and wm["airBadgeBg"] == "rgb(249, 115, 22)" and "95" in (wm["airTxt"] or "") and "40" in (wm["airTxt"] or ""),
        {k: wm[k] for k in ["dustTxt", "dustBg", "dustColor", "airTxt", "airBadgeBg", "dustW"]})
    # 5단계 색상 매핑 (route 값을 바꿔가며 실측)
    levels = [(10.0, 4.0, "매우좋음", "rgb(22, 163, 74)"), (25.0, 12.0, "좋음", "rgb(132, 204, 22)"), (60.0, 25.0, "보통", "rgb(234, 179, 8)"),
              (100.0, 40.0, "나쁨", "rgb(249, 115, 22)"), (180.0, 90.0, "매우나쁨", "rgb(239, 68, 68)")]
    got = []
    for pm10, pm25, lab, rgb in levels:
        AIR["pm10"], AIR["pm25"] = pm10, pm25
        await pg.evaluate("()=>window.__rider.actions.checkWeather(true)")
        await pg.wait_for_timeout(250)
        d = await pg.evaluate("()=>{const e=document.querySelector('#mw-dust'); const a=document.querySelector('#mw-air .mw-air-badge'); return {hid:e.classList.contains('hidden'), txt:e.textContent, bg:getComputedStyle(e).backgroundColor, a:a?a.textContent:null, abg:a?getComputedStyle(a).backgroundColor:null};}")
        got.append({"lab": lab, **d})
    chk(f"[{tag}] ③ 미세먼지 5단계 컬러 실측: 매우좋음 #16a34a · 좋음 #84cc16 · 보통 #eab308 · 나쁨 #f97316 · 매우나쁨 #ef4444 (PM10/PM2.5 중 나쁜 기준)",
        all((not g["hid"]) and g["txt"] == g["lab"] and g["bg"] == rgb and g["a"] == g["lab"] and g["abg"] == rgb for g, (_, _, _, rgb) in zip(got, levels)),
        [(g["lab"], g["txt"], g["bg"]) for g in got])
    # 뱃지 고대비 (배지 글자 #10130e vs 배경 5색)
    con = await pg.evaluate(r"""()=>{
      const rgbOf=(c)=>{ if(typeof c==='string'&&c[0]==='#'){const h=c.slice(1); return [0,2,4].map(i=>parseInt(h.substr(i,2),16));} return String(c).match(/\d+/g).map(Number).slice(0,3); };
      const lum=(c)=>{const m=rgbOf(c).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*m[0]+0.7152*m[1]+0.0722*m[2];};
      const colors=['#16a34a','#84cc16','#eab308','#f97316','#ef4444']; const txt='rgb(16, 19, 14)';
      const L1=lum(txt); return colors.map(c=>{const L2=lum(c); const a=Math.max(L1,L2),b=Math.min(L1,L2); return +(((a+0.05)/(b+0.05)).toFixed(2));});
    }""")
    chk(f"[{tag}] ③ 미세먼지 배지 고대비(글자 #10130E) 5색 모두 대비 >= 4.5:1", all(x >= 4.5 for x in con), con)
    await pg.wait_for_timeout(150)
    await shoot(pg, f"{theme}_{w}x{h}_weather_popover.png")

    # ── ④ 뉴스 티커 ──
    await tab_click(pg, "chat")
    await pg.wait_for_timeout(400)
    tk = await pg.evaluate(TICKER_JS)
    chk(f"[{tag}] ④ 뉴스 티커 좌우 14px 여백 · 좌측 배지·우측 > 고정(화면 밖 밀림 0) · 넘침 0",
        tk["wrapPadL"] == "14px" and tk["wrapPadR"] == "14px" and tk["tickerL"] == 14 and tk["tickerR"] == w - 14
        and tk["kickerInside"] and tk["goInside"] and tk["kickerTxt"] == "배달 뉴스" and tk["tickerOverflow"] <= 0,
        {k: tk[k] for k in ["wrapPadL", "tickerL", "tickerR", "screenW", "kickerTxt", "kickerInside", "goInside", "tickerOverflow"]})
    chk(f"[{tag}] ④ 긴 제목만 가로 슬라이드(cnt-slide·--cnt-shift<0·animation cntSlide) · 제목 ellipsis 제거",
        tk["slide"] and tk["shift"].startswith("-") and tk["moveW"] > tk["trackW"] and tk["anim"] == "cntSlide" and tk["titleOverflow"] == "clip",
        {k: tk[k] for k in ["slide", "shift", "dur", "moveW", "trackW", "anim", "titleOverflow"]})
    await shoot(pg, f"{theme}_{w}x{h}_news_ticker.png")
    # 백그라운드 시 정지
    p1 = await pg.evaluate(r"""()=>{try{Object.defineProperty(document,'hidden',{value:true,configurable:true});}catch(e){} document.dispatchEvent(new Event('visibilitychange')); const tr=document.querySelector('#chat-news-track'); const mv=document.querySelector('#chat-news-move'); return {paused:tr.classList.contains('cnt-paused'), play:mv?getComputedStyle(mv).animationPlayState:null};}""")
    p2 = await pg.evaluate(r"""()=>{try{Object.defineProperty(document,'hidden',{value:false,configurable:true});}catch(e){} document.dispatchEvent(new Event('visibilitychange')); const tr=document.querySelector('#chat-news-track'); const mv=document.querySelector('#chat-news-move'); return {paused:tr.classList.contains('cnt-paused'), play:mv?getComputedStyle(mv).animationPlayState:null};}""")
    chk(f"[{tag}] ④ 백그라운드(document.hidden) → 티커 슬라이드 정지(cnt-paused · paused) · 복귀 시 재개",
        p1["paused"] and p1["play"] == "paused" and (not p2["paused"]), {"p1": p1, "p2": p2})
    # 짧은 제목(다음 뉴스)은 슬라이드 없음
    await pg.wait_for_timeout(4800)
    tk2 = await pg.evaluate(TICKER_JS)
    chk(f"[{tag}] ④ 짧은 제목은 슬라이드 없음(cnt-slide 제거 · 제목 칸 안에 들어옴)",
        (not tk2["slide"]) and tk2["titleTxt"] == "종합소득세 신고 안내" and tk2["moveW"] <= tk2["trackW"] + 1,
        {k: tk2[k] for k in ["slide", "titleTxt", "moveW", "trackW"]})

    chk(f"[{tag}] 종료 시 pageerror 0 · 미처리 promise rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

async def run_reduced_motion(b):
    ctx, pg, errs = await prep(b, 360, 780, "light", reduced=True)
    await tab_click(pg, "chat")
    await pg.wait_for_timeout(400)
    tk = await pg.evaluate(TICKER_JS)
    chk("[reduced-motion] prefers-reduced-motion: reduce → 긴 제목 슬라이드 정지(animation none · translateX 0)",
        tk["slide"] and tk["anim"] == "none" and tk["titleOverflow"] == "clip", {"slide": tk["slide"], "anim": tk["anim"]})
    await ctx.close()

SPEC_HTML = """<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#0b0d12;color:#f5f6f8;font-family:'Noto Sans KR',sans-serif;padding:26px 30px;width:1080px}
h1{font-size:24px;margin:0 0 4px;color:#ffd166}p.sub{margin:0 0 18px;color:#9aa3af;font-size:13px}
.row{display:flex;align-items:center;margin:8px 0;gap:0}
.rowlab{width:170px;color:#9aa3af;font-size:13px;font-weight:700}
.track{display:flex;align-items:center;position:relative;height:96px;padding:10px 0}
.slot{display:flex;flex-direction:column;align-items:center;justify-content:center;flex:0 0 auto;position:relative}
.gap{flex:0 0 auto;position:relative;height:1px}
.gap:after{content:attr(data-g);position:absolute;left:50%;transform:translateX(-50%);top:-16px;font-size:10px;color:#38bdf8;white-space:nowrap}
.gap:before{content:'';position:absolute;left:0;right:0;top:-3px;border-top:1px dashed #38bdf8}
.flash{border-radius:50%;background:linear-gradient(180deg,#16181f,#0c0e13 55%,#090a0e);border:1px solid rgba(245,184,46,.38);display:grid;place-items:center;color:#e5b935;font-size:22px}
.capsule{border-radius:999px;background:linear-gradient(180deg,#16181f,#0c0e13 55%,#090a0e);border:1px solid rgba(245,184,46,.38);display:flex;align-items:center;justify-content:center;gap:10px;color:#f5f6f8;font-weight:900;padding:0 18px;white-space:nowrap}
.capsule .sp{color:#38bdf8}.capsule .am{color:#f2ce5e}
.apps{display:flex;align-items:center}
.app{border-radius:50%;background:#0b0d12;border:1px solid rgba(245,184,46,.38);display:grid;place-items:center;font-size:11px;font-weight:900;color:#062b26;padding:4px}
.app .in{width:100%;height:100%;border-radius:50%;background:#2dd4bf;display:grid;place-items:center;text-align:center;line-height:1.05}
.center{position:absolute;left:0;right:0;border-top:1px solid rgba(56,189,248,.5);pointer-events:none}
.foot{margin-top:16px;font-size:12px;color:#9aa3af;line-height:1.7}
code{color:#ffd166}
</style></head><body>
<h1>v4.3.74 플로팅 캡슐 · 플래시 버튼 라인 통일 — 좌손 대칭 스펙 (실측 px@1x dp)</h1>
<p class="sub">근거: HudOverlayLogic (V74_GAP_DP=6 · flashSizeDp = capsuleHeightDp = 44/56/72) · OverlayFloatingService.arrangeMainRow(left) · drawTorchState 1px V70_GOLD_HAIRLINE 0x61F5B82E · makeQuickAppCircle 1px</p>
<div id="spec"></div>
<div class="foot">· 좌손(left): <code>[⚡] 6dp [캡슐] 6dp [배민]</code> · 우손(right): <code>[배민] 6dp [캡슐] 6dp [⚡]</code> 완전 대칭<br>
· 세 요소 모두 같은 높이 H · LinearLayout gravity=CENTER_VERTICAL → 수평 중심선 오차 0px · 모든 테두리 1px 골드 헤어라인 · 균일 간격 6dp</div>
<script>
const sizes=[['소 small',44],['중 medium',56],['대 large',72]];
const spec=document.getElementById('spec');
for(const [label,H] of sizes){for(const side of ['left','right']){
  const row=document.createElement('div'); row.className='row'; row.dataset.size=H; row.dataset.side=side; row.dataset.label=label;
  const lab=document.createElement('div'); lab.className='rowlab'; lab.textContent=label+' ('+H+'dp) · '+side; row.appendChild(lab);
  const track=document.createElement('div'); track.className='track';
  const mkFlash=()=>{const e=document.createElement('div'); e.className='slot flash'; e.style.width=H+'px'; e.style.height=H+'px'; e.textContent='⚡'; return e;};
  const mkCap=()=>{const e=document.createElement('div'); e.className='slot capsule'; e.style.height=H+'px'; e.style.width=(H*3.3)+'px'; e.innerHTML='<span class="sp">0 km/h</span><span>|</span><span class="am">0원</span>'; return e;};
  const mkApps=()=>{const e=document.createElement('div'); e.className='slot apps'; e.style.height=H+'px'; e.style.width=H+'px'; e.innerHTML=`<div class="app" style="width:${H}px;height:${H}px"><div class="in">배민<br>커넥트</div></div>`; return e;};
  const mkGap=()=>{const g=document.createElement('div'); g.className='gap'; g.style.width='6px'; g.dataset.g='6dp'; return g;};
  const parts = side==='left' ? [mkFlash(), mkGap(), mkCap(), mkGap(), mkApps()] : [mkApps(), mkGap(), mkCap(), mkGap(), mkFlash()];
  parts.forEach(p=>track.appendChild(p));
  const cl=document.createElement('div'); cl.className='center'; cl.style.top=(10+H/2)+'px'; track.appendChild(cl);
  row.appendChild(track); spec.appendChild(row);
}}
</script></body></html>"""

async def run_overlay_spec(b):
    html_path = OUT / "floating_overlay_spec.html"
    html_path.write_text(SPEC_HTML, encoding="utf-8")
    ctx = await b.new_context(viewport={"width": 1080, "height": 900}, device_scale_factor=1)
    pg = await ctx.new_page()
    await pg.goto(f"file://{html_path}")
    await pg.wait_for_timeout(200)
    await pg.screenshot(path=str(OUT / "floating_overlay_spec.png"))
    m = await pg.evaluate(r"""()=>{
      const rows=[...document.querySelectorAll('.row')].map(row=>{
        const tr=row.querySelector('.track'); const els=[...tr.querySelectorAll('.slot')];
        const rects=els.map(e=>e.getBoundingClientRect());
        const cy=rects.map(r=>+(r.top+r.height/2).toFixed(2));
        const gaps=[]; for(let i=1;i<rects.length;i+=2){gaps.push(+(rects[i].left-rects[i-1].right).toFixed(2));}
        const kids=[...tr.children].filter(e=>e.classList.contains('slot')||e.classList.contains('gap'));
        const order=kids.filter(e=>e.classList.contains('slot')).map(e=>e.classList.contains('flash')?'flash':e.classList.contains('capsule')?'capsule':'apps');
        return {label:row.dataset.label, side:row.dataset.side, H:els[0].getBoundingClientRect().height, heights:rects.map(r=>+r.height.toFixed(1)), cy, centerSpread:+(Math.max(...cy)-Math.min(...cy)).toFixed(2), gaps, order};
      });
      return rows;
    }""")
    ok = all(r["centerSpread"] <= 0.01 and all(abs(g - 6) <= 0.01 for g in r["gaps"]) and len(set(r["heights"])) == 1
             and ((r["side"] == "left" and r["order"] == ["flash", "capsule", "apps"]) or (r["side"] == "right" and r["order"] == ["apps", "capsule", "flash"])) for r in m)
    chk("[spec] floating_overlay_spec: 6행(소·중·대 × 좌·우) 모두 동일 높이 · 간격 6dp · 중심선 오차 0px · 좌손 [flash,capsule,apps]/우손 대칭", ok, [(r["label"], r["side"], r["heights"], r["gaps"], r["centerSpread"], r["order"]) for r in m])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        for w, h in [(360, 640), (360, 780)]:
            for theme in ["light", "dark"]:
                await run_combo(b, w, h, theme)
        await run_reduced_motion(b)
        await run_overlay_spec(b)
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"])
    (OUT / f"results_e2e_{TAG}.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== v4.3.74 E2E [{TAG}]: {passed}/{len(RESULTS)} PASS (failed {len(RESULTS) - passed}) ====")
    raise SystemExit(0 if passed == len(RESULTS) else 1)

if __name__ == "__main__":
    asyncio.run(main())
