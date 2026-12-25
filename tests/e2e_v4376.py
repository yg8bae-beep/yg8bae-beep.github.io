#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.76 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)

  ① 커뮤니티 게시판 3행 다이어트
     - 1행 [친구|채팅|게시판] + [ⓘ] + [≡] · 2행 언더라인 텍스트 탭 [모임 · 후기 · 정비 · 직거래 ↗]
     - 노란 경고 박스 삭제(ⓘ 시트로 이동) · 검색·필터 1행 · 우하단 골드 FAB
     - 당근식 2~3줄 카드(제목 + 메타 + 우측 배지 1개) · 참석 체크/지도 버튼 → 상세 시트 안
  ② 맥시멈장터 위치 단일화 + 직거래 ↗ 1탭 연결(동네 → 맥시멈장터)
  ③ 맥시멈장터 카드 버튼 2행 마감(찜 + 채팅 거래 / 수수료·가격 제안·신고) — 글자 잘림 0
     + 우하단 + 글쓰기 FAB 가 카드 버튼을 가리지 않음(360×780 기본 · 전 해상도 스크롤 끝)
  ④ 뉴스 티커 계절 폴백 — 12월 겨울에 '집중호우·폭염' 0 · 겨울 빙판·한파 안내 · 옛 캐시 여름 문구 필터
  ⑤ (#56221) 지도 [라이더|전업 라이더] 모드 바 대기·운행 모두 항상 숨김 · --tour-mid-pad 0px 상시
     + 모드 선택은 [운행 시작] 시트(모드 2버튼)와 내 차고에서만
  ⑥ 전 탭 360×640·360×780 라이트/다크 캡처 + scrollWidth <= clientWidth 자동 회귀
"""
import asyncio, functools, http.server, json, os, socketserver, threading, time
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
TAG = os.environ.get("E2E_TAG", "source")
OUT = Path("/workspace/scratch/v4376")
OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8876"))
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

def init_script(theme, with_news=True):
    now = int(time.time() * 1000)
    econ = {"v": 1, "max": 0, "rpm": 500000, "inventory": {}, "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none", "figurine": "fig_01_m_pulse_white"}, "statusText": "오늘도 안전운전", "attendance": {"days": [], "lastDay": ""}, "ledger": [], "fortune": {"day": "2026-12-25", "at": now, "confirmedAt": now, "code": "sig01", "text": "오늘도 안전운전", "rpm": 5}}
    news = {"at": now, "tabs": {"delivery": [
        {"id": "n1", "tab": "delivery", "source": "한국경제", "tag": "배달", "title": "배달플랫폼·라이더 업계, 내년 수수료·정산 제도 개편안 공개 예고 — 라이더들 결국 '천룡인 아파트 지도' 공개 예고하는 배달로봇과 보류 논란 이어져", "url": "https://www.hankyung.com/"},
        {"id": "n2", "tab": "delivery", "source": "국세청", "tag": "세무", "title": "종합소득세 신고 안내", "url": "https://www.hometax.go.kr"}
    ], "bike": [{"id": "n3", "tab": "bike", "source": "국토교통부", "tag": "정책", "title": "전기이륜차 보조금 안내", "url": "https://www.molit.go.kr"},
               # v4.3.76: 옛 캐시에 남아 있던 여름 폴백(집중호우·폭염) — 부팅 시 계절 필터로 제거돼야 함
               {"id": "police_campaign", "tab": "bike", "source": "경찰청", "tag": "안전", "title": "집중호우·폭염 이륜차 안전운행 캠페인 안내", "url": "https://www.police.go.kr"}]}}
    goods = [
        {"id": "g1", "category": "풀페이스/시스템 헬멧", "title": "홍진 HJC 풀페이스 헬멧 L", "desc": "3개월 사용 · 스크래치 거의 없음 · 오금역 직거래", "price": 65000, "photo": "", "ownerName": "라이더A", "ownerId": "other1", "at": now - 3600000, "bumpedAt": 0, "reports": 0, "status": "visible", "priceNegotiable": True, "directTrade": True, "tradeStatus": "selling"},
        {"id": "g2", "category": "배달통/탑박스", "title": "대용량 탑박스 100L", "desc": "내피 포함 · 상태 좋아요", "price": 40000, "photo": "", "ownerName": "라이더B", "ownerId": "other2", "at": now - 7200000, "bumpedAt": 0, "reports": 0, "status": "visible", "priceNegotiable": False, "directTrade": True, "tradeStatus": "selling"}
    ]
    les = {"rider_profile_v1": {"id": "rider_test_4375", "name": "배부장", "bike": "스탠다드 125", "photo": ""},
           "rider_econ_v1": econ,
           "rider_ledger_v1": {"deliveries": [{"id": "d1", "at": now - 3600000, "app": "배민", "price": 534310, "stage": "done", "auto": True, "count": 1}],
                               "expenses": [{"id": "e1", "at": now - 3600000, "category": "주유", "amount": 12500, "memo": "주유"}],
                               "missions": [], "historySums": {}},
           "rider_settings_v2": {"uiSound": False, "signatureSoundOn": False, "devNoteSeen": 1, "theme": theme, "goalAmount": 150000, "goalCount": 15, "handSide": "left", "heatmapOn": False},
           "rider_rooms_v2": [], "mr_mode_garage_v1": {"mode": "casual"},
           "rider_dev_note_seen_v1": "1", "mxm_fortune_seen_day": "2026-12-25", "rider_attendance_notice_day": "2026-12-25",
           "rider_hl_goods_v1": goods, "rider_bike_v1": {"totalKm": 1234}}
    if with_news:
        les["rider_news_cache_v2"] = news
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(
        f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v, ensure_ascii=False), ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"

async def prep(b, w, h, theme, with_news=True):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True,
                              accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()
    async def route_handler(r):
        u = r.request.url
        if "air-quality-api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps(air_payload())); return
        if "api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps(weather_payload())); return
        await r.abort()
    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://overpass-api.de/**", "https://dapi.kakao.com/**",
              "https://*.tile.openstreetmap.org/**", "https://news.google.com/**", "https://nominatim.openstreetmap.org/**",
              "https://api.open-meteo.com/**", "https://air-quality-api.open-meteo.com/**"]:
        await ctx.route(u, route_handler)
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("CE:" + m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "Failed to load resource" not in m.text and "WebSocket connection to" not in m.text else None)
    await pg.add_init_script(init_script(theme, with_news))
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=20000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=25000)
    await pg.wait_for_timeout(700)
    await pg.evaluate("""()=>{['#dev-note-ok','#dev-note-x'].forEach(s=>{const b=document.querySelector(s); if(b&&b.offsetParent!==null) b.click();}); ['#dev-note-modal','#fortune-modal','#attendance-modal','#intro-splash'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}}); const S=window.__rider.state; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:0,at:Date.now()}; S.driving=false; S.community.rooms=[]; S.community.loaded=true; S.community.loading=false;}""")
    await pg.wait_for_timeout(800)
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

async def tab_click(pg, screen):
    await pg.evaluate(f"()=>{{const b=document.querySelector('.tab-btn[data-screen=\\\"{screen}\\\"]'); if(b)b.click();}}")
    await pg.wait_for_timeout(350)

async def open_board(pg):
    await tab_click(pg, "chat")
    await pg.evaluate("()=>{const b=document.querySelector('#cc-view-seg [data-cc-view=\"board\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(450)

async def tab_audit(pg):
    """전 탭 360px 가로 넘침 0 자동 회귀 — 각 탭을 차례로 열고 screen.scrollWidth <= clientWidth 검사."""
    rows = []
    views = [("home", "map", None), ("community_board", "chat", "board"), ("drive_ledger", "drive", "ledger"),
             ("neighborhood_food", "neighborhood", "food"), ("neighborhood_center", "neighborhood", "center"), ("market", "neighborhood", "used"),
             ("settings", "settings", None)]
    for name, screen, sub in views:
        if screen == "settings":
            await pg.evaluate("()=>{try{window.__rider.actions.openSettings();}catch(e){}}")
            await pg.wait_for_timeout(400)
        else:
            await tab_click(pg, screen)
            if screen == "chat" and sub == "board":
                await open_board(pg)
            if screen == "drive" and sub:
                await pg.evaluate(f"()=>{{const b=document.querySelector('#drive-seg button[data-drivetab=\\\"{sub}\\\"]'); if(b)b.click();}}")
                await pg.wait_for_timeout(350)
            if screen == "neighborhood" and sub:
                await pg.evaluate(f"()=>{{const b=document.querySelector('#hl-seg button[data-hl-tab=\\\"{sub}\\\"]'); if(b)b.click();}}")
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
    chk(f"[{tag}] boot v4.3.76 · pageerror 0", v == "4.3.76" and len(errs) == 0, f"{v} errs={errs[:1]}")
    swv = await pg.evaluate("()=>fetch('./sw.js').then(r=>r.text()).then(t=>(t.match(/maximum-rider-shell-v\\d+/)||[])[0]||'')")
    chk(f"[{tag}] sw.js cache v101", swv == "maximum-rider-shell-v101", swv)

    rows = await tab_audit(pg)
    chk(f"[{tag}] 전 탭 360px 가로 넘침 0 (screen.scrollWidth <= clientWidth) — 홈·커뮤니티 게시판·장부·동네(맛집/정비센터/장터)·설정",
        all(r["ok"] for r in rows), [r for r in rows if not r["ok"]][:2])

    # ── ① 커뮤니티 게시판 3행 다이어트 ──
    await open_board(pg)
    cb = await pg.evaluate(r"""()=>{
      const q=s=>document.querySelector(s); const qa=s=>[...document.querySelectorAll(s)];
      const host=q('#community-home');
      const seg=q('#cc-view-seg'), info=q('#cc-info-btn'), tools=q('#cc-tools-btn');
      const cyOf=e=>{if(!e)return null; const r=e.getBoundingClientRect(); return Math.round((r.top+r.bottom)/2);};
      const headRow = seg && info && tools && Math.abs(cyOf(seg)-cyOf(info))<=2 && Math.abs(cyOf(seg)-cyOf(tools))<=2;
      const kids=[...host.children].map(e=>({cls:String(e.className),h:Math.round(e.getBoundingClientRect().height)}));
      const tabs=qa('.cm-tab').map(e=>{const cs=getComputedStyle(e); const r=e.getBoundingClientRect(); return {txt:e.textContent.replace(/\s+/g,' ').trim(),bg:cs.backgroundColor,br:cs.borderRadius,h:Math.round(r.height),on:e.classList.contains('on'),top:Math.round(r.top)};});
      const actTab=q('.cm-tab.on'); const actAfter=actTab?getComputedStyle(actTab,'::after'):null;
      const tr=q('.cm-tools-row'); const trr=tr?tr.getBoundingClientRect():null;
      const se=q('#cm-search'), sel=q('#cm-filter'); const sr=se?se.getBoundingClientRect():null, er=sel?sel.getBoundingClientRect():null;
      const cards=qa('#cm-list .cm-card').map(c=>{const r=c.getBoundingClientRect(); const ch=[...c.children].map(x=>({cls:x.className,h:Math.round(x.getBoundingClientRect().height)})); return {h:Math.round(r.height),badges:c.querySelectorAll('.cm-badge').length,btns:c.querySelectorAll('button').length,txt:c.textContent.replace(/\s+/g,' ').trim(),ch};});
      const fab=q('.cm-fab'); const fr=fab?fab.getBoundingClientRect():null;
      const listEl=q('#cm-list'); const lr=listEl?listEl.getBoundingClientRect():null;
      return {headRow, infoTxt:info?info.getAttribute('aria-label'):null, toolsAria:tools?tools.getAttribute('aria-label'):null,
        kids, tabs, actAfter:actAfter?{bg:actAfter.backgroundColor,h:actAfter.height,w:actAfter.width}:null,
        toolsSameRow: sr&&er ? Math.abs(sr.top-er.top)<=1 : false, toolsH: trr?Math.round(trr.height):null, searchH:sr?Math.round(sr.height):null, selTag:sel?sel.tagName:null, selOpts:sel?sel.options.length:0,
        notice: !!host.querySelector('.cm-notice'), oldHead: !!host.querySelector('.cm-board-head,.cm-board-tabs'), tradeTab: !!q('[data-cm-board="trade"]'),
        cards, fab: fr?{t:Math.round(fr.top),b:Math.round(fr.bottom),l:Math.round(fr.left),r:Math.round(fr.right),txt:fab.textContent.trim()}:null,
        listBottom: lr?Math.round(lr.bottom):null, hostOverflow: host.scrollWidth-host.clientWidth, docW:document.documentElement.scrollWidth, vw:innerWidth
      };
    }""")
    chk(f"[{tag}] ① 커뮤니티 1행: [친구|채팅|게시판] + [ⓘ] + [≡] 한 줄 · ⓘ=커뮤니티 이용규칙",
        cb["headRow"] and cb["infoTxt"] and "이용규칙" in cb["infoTxt"] and "도구" in (cb["toolsAria"] or ""),
        {k: cb[k] for k in ["headRow", "infoTxt", "toolsAria"]})
    chk(f"[{tag}] ① 커뮤니티 2행: 얇은 언더라인 텍스트 탭 [모임 · 후기 · 정비 · 직거래 ↗] (이중 알약 바 제거 · 직거래 게시판 0)",
        [t["txt"] for t in cb["tabs"]] == ["모임", "후기", "정비", "직거래 ↗"]
        and all(t["bg"] in ("rgba(0, 0, 0, 0)", "transparent") and t["br"] == "0px" for t in cb["tabs"])
        and cb["tabs"][0]["on"] and cb["actAfter"] and cb["actAfter"]["h"] == "2px"
        and cb["actAfter"]["bg"] in ("rgb(245, 184, 46)", "rgb(229, 185, 53)") and (not cb["tradeTab"]),
        {"tabs": [(t["txt"], t["bg"], t["br"]) for t in cb["tabs"]], "after": cb["actAfter"], "tradeTab": cb["tradeTab"]})
    chk(f"[{tag}] ① 노란 경고 박스 완전 삭제(c6 notice 0 · 옛 board-head/tabs 0) · 3행 구성 [탭·검색/필터·목록+FAB]",
        (not cb["notice"]) and (not cb["oldHead"]) and [k["cls"].split()[0] for k in cb["kids"]] == ["cm-tabs", "cm-tools-row", "cm-list", "cm-fab"],
        [k["cls"] for k in cb["kids"]])
    chk(f"[{tag}] ① 검색·필터 슬림 1행: 검색 input + 필터 select 같은 줄(높이 40) · 옵션 {cb['selOpts']}개",
        cb["toolsSameRow"] and cb["searchH"] == 40 and cb["selTag"] == "SELECT" and cb["selOpts"] == 6 and cb["toolsH"] <= 44,
        {k: cb[k] for k in ["toolsSameRow", "searchH", "selTag", "selOpts", "toolsH"]})
    c0 = cb["cards"][0] if cb["cards"] else None
    chk(f"[{tag}] ① 당근식 2~3줄 카드: 제목 + '오늘 HH:MM · 뚝섬유원지역 2번 출구 · 5/8명' + 가운데 점 메타 · 우측 배지 1개 · 카드 안 버튼 0",
        len(cb["cards"]) == 2 and c0 and c0["h"] <= 100 and c0["badges"] == 1 and c0["btns"] == 0
        and len(c0["ch"]) == 3 and "한강 야간 번개투어" in c0["txt"] and "모집중" in c0["txt"]
        and ("· 뚝섬유원지역 2번 출구 · 5/8명" in c0["txt"]) and ("한강라이더" in c0["txt"])
        and all(c["btns"] == 0 for c in cb["cards"]),
        {"n": len(cb["cards"]), "c0": c0})
    chk(f"[{tag}] ① + 글쓰기 골드 FAB 1개 우하단(카드 아래 · 화면 안) · 넘침 0",
        cb["fab"] and cb["fab"]["txt"] == "글쓰기" and cb["fab"]["r"] <= w - 10 and cb["fab"]["t"] >= (cb["listBottom"] or 0) - 1
        and cb["fab"]["b"] <= h - 68 and cb["hostOverflow"] <= 0 and cb["docW"] <= cb["vw"] + 1,
        {"fab": cb["fab"], "listBottom": cb["listBottom"], "hostOverflow": cb["hostOverflow"], "docW": cb["docW"]})
    await shoot(pg, f"{theme}_{w}x{h}_community_board.png")

    # 상세 시트(참석 체크 · 지도) + 참석 토글
    await pg.evaluate("()=>{document.querySelector('#cm-list .cm-card').click();}")
    await pg.wait_for_timeout(450)
    dt = await pg.evaluate(r"""()=>{const el=document.querySelector('.sheet-cm-detail'); if(!el) return {open:false}; return {open:true, txt:el.textContent.replace(/\s+/g,' ').trim(), btns:[...el.querySelectorAll('button')].map(b=>b.textContent.trim())};}""")
    chk(f"[{tag}] ① 카드 탭 → 상세 시트: 거대 버튼 이동(참석 체크 · 지도) + 신고/차단/운영정책",
        dt.get("open") and "참석 체크" in dt["btns"] and "지도" in dt["btns"] and "신고" in dt["btns"] and "차단" in dt["btns"] and "운영정책" in dt["btns"]
        and "정원 8명 · 참석 5명 · 3자리 남음" in dt["txt"], dt.get("btns"))
    jn = await pg.evaluate(r"""async()=>{const el=document.querySelector('.sheet-cm-detail'); const b=el.querySelector('[data-cm-join]'); b.click(); await new Promise(r=>setTimeout(r,150)); const sub=el.querySelector('.cm-detail-meet-sub'); const bb=el.querySelector('.cm-badge.jm'); const card=document.querySelector('#cm-list .cm-card'); return {btn:el.querySelector('[data-cm-join]').textContent.trim(), sub:sub?sub.textContent:null, badge:bb?bb.textContent:null, cardSub:card?card.querySelector('.cm-card-sub').textContent:null};}""")
    chk(f"[{tag}] ① 상세 시트 참석 체크 → 5→6명 · 2자리 남음 · 버튼 '참석 취소' · 카드 메타 6/8명 즉시 반영",
        jn["btn"] == "참석 취소" and jn["sub"] == "정원 8명 · 참석 6명 · 2자리 남음" and "6/8명" in (jn["cardSub"] or ""), jn)
    # 원복(참석 취소)
    await pg.evaluate("()=>{const el=document.querySelector('.sheet-cm-detail'); el.querySelector('[data-cm-join]').click();}")
    await pg.wait_for_timeout(120)
    await close_sheet(pg)

    # 탭 전환: 후기 · 정비
    await pg.evaluate("()=>{document.querySelector('[data-cm-board=\"review\"]').click();}")
    await pg.wait_for_timeout(200)
    rv = await pg.evaluate(r"""()=>{const c=document.querySelector('#cm-list .cm-card'); return c?{txt:c.textContent.replace(/\s+/g,' ').trim(), badges:c.querySelectorAll('.cm-badge').length, btns:c.querySelectorAll('button').length}:null;}""")
    await pg.evaluate("()=>{document.querySelector('[data-cm-board=\"qa\"]').click();}")
    await pg.wait_for_timeout(200)
    qa = await pg.evaluate(r"""()=>{const c=document.querySelector('#cm-list .cm-card'); return c?{txt:c.textContent.replace(/\s+/g,' ').trim(), badges:c.querySelectorAll('.cm-badge').length}:null;}""")
    chk(f"[{tag}] ① 탭 전환: 후기(도움 12) · 정비(답변 2) — 카드 1개씩 · 배지 1개",
        rv and "양평 카페 투어" in rv["txt"] and "도움 12" in rv["txt"] and rv["badges"] == 1 and rv["btns"] == 0
        and qa and "체인 소음" in qa["txt"] and "답변 2" in qa["txt"] and qa["badges"] == 1, {"rv": rv, "qa": qa})

    # 필터·검색
    await pg.evaluate("()=>{document.querySelector('[data-cm-board=\"meet\"]').click();}")
    await pg.wait_for_timeout(150)
    flt = await pg.evaluate(r"""async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms)); const sel=document.querySelector('#cm-filter'); sel.value='서울'; sel.dispatchEvent(new Event('change',{bubbles:true})); await sleep(150); const n1=document.querySelectorAll('#cm-list .cm-card').length; const t1=document.querySelector('#cm-list .cm-card')?.textContent||''; const s2=document.querySelector('#cm-filter'); s2.value='전체'; s2.dispatchEvent(new Event('change',{bubbles:true})); await sleep(150); const n2=document.querySelectorAll('#cm-list .cm-card').length; const inp=document.querySelector('#cm-search'); inp.value='남양주'; inp.dispatchEvent(new Event('input',{bubbles:true})); await sleep(150); const n3=document.querySelectorAll('#cm-list .cm-card').length; const t3=document.querySelector('#cm-list .cm-card')?.textContent||''; const inp2=document.querySelector('#cm-search'); inp2.value=''; inp2.dispatchEvent(new Event('input',{bubbles:true})); await sleep(150); const n4=document.querySelectorAll('#cm-list .cm-card').length; return {n1,t1,n2,n3,t3,n4};}""")
    chk(f"[{tag}] ① 필터 select(서울→1건) · 검색(남양주→1건) · 초기화(2건) 동작",
        flt["n1"] == 1 and "한강 야간" in flt["t1"] and flt["n2"] == 2 and flt["n3"] == 1 and "남양주" in flt["t3"] and flt["n4"] == 2, flt)

    # ⓘ 이용규칙 시트 (노란 경고 이동 + 동호회)
    await pg.evaluate("()=>{document.querySelector('#cc-info-btn').click();}")
    await pg.wait_for_timeout(400)
    po = await pg.evaluate(r"""()=>{const el=document.querySelector('.sheet-cm-policy'); if(!el) return {open:false}; const txt=el.textContent.replace(/\s+/g,' ').trim(); return {open:true, txt, hasClubs:!!el.querySelector('.cm-club-strip')||/동호회/.test(txt)};}""")
    await close_sheet(pg)
    chk(f"[{tag}] ① ⓘ 이용규칙 시트: '커뮤니티 이용규칙' · 지사·협력사 즉시 삭제 + 영구 정지 · 결제·수수료 0원 · 동호회 안내",
        po.get("open") and "커뮤니티 이용규칙" in po["txt"] and "지사·협력사 모집·홍보" in po["txt"] and "영구 정지" in po["txt"]
        and "결제·수수료 0원" in po["txt"] and "동호회" in po["txt"], po.get("txt", "")[:120])

    # FAB 글쓰기 시트
    await pg.evaluate("()=>{document.querySelector('.cm-fab').click();}")
    await pg.wait_for_timeout(400)
    ws = await pg.evaluate("()=>{const el=document.querySelector('.sheet-cm-write'); return el?{open:true, txt:el.textContent.replace(/\\s+/g,' ').slice(0,120)}:{open:false};}")
    await close_sheet(pg)
    chk(f"[{tag}] ① + 글쓰기 FAB → 글쓰기 시트 열림(모임 · 번개투어)", ws.get("open") and "글쓰기" in ws["txt"] and "모임" in ws["txt"], ws)

    # ② 직거래 ↗ → 동네 → 맥시멈장터 1탭 이동
    await pg.evaluate("()=>{document.querySelector('[data-cm-goto-market]').click();}")
    await pg.wait_for_timeout(500)
    gm = await pg.evaluate(r"""()=>{const sc=document.querySelector('#screen-neighborhood'); const pu=document.querySelector('#hl-panel-used'); const seg=document.querySelector('#hl-seg'); const host=document.querySelector('#community-home'); return {active:sc?sc.classList.contains('active'):null, tab:sc?sc.dataset.hlTabcur:null, usedVisible:pu?!pu.classList.contains('hidden'):null, onBtn:seg?[...seg.querySelectorAll('button')].filter(b=>b.classList.contains('on')).map(b=>b.textContent.trim()):null, commHidden:host?host.classList.contains('hidden'):null, marketTitle:document.querySelector('.hl-mkt-title')?document.querySelector('.hl-mkt-title').textContent:null};}""")
    chk(f"[{tag}] ② 게시판 '직거래 ↗' 탭 클릭 → 동네 → 맥시멈장터 1탭 즉시 이동(장터 탭 활성)",
        gm["active"] and gm["tab"] == "used" and gm["usedVisible"] and gm["onBtn"] == ["장터"] and gm["commHidden"] and gm["marketTitle"] == "맥시멈장터", gm)

    # ③ 맥시멈장터 카드 버튼 2행 마감 + FAB 비겹침
    mk = await pg.evaluate(r"""()=>{
      const q=s=>document.querySelector(s);
      const cards=[...document.querySelectorAll('#hl-used-list .hl-card')];
      const c0=cards[0]; const acts=c0.querySelector('.hl-actions2');
      const btns=[...acts.querySelectorAll('button')];
      const rects=btns.map(b=>{const r=b.getBoundingClientRect(); return {txt:b.textContent.trim(),t:Math.round(r.top),b:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right),clip:b.scrollWidth>b.clientWidth+1,sw:b.scrollWidth,cw:b.clientWidth};});
      const overlap=(a,b)=>!(a.r<=b.l||b.r<=a.l||a.b<=b.t||b.b<=a.t);
      let btnOverlap=0; for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){ if(overlap(rects[i],rects[j])) btnOverlap++; }
      const fab=q('#hl-goods-add'); const fr=fab.getBoundingClientRect();
      const tbar=q('#tabbar').getBoundingClientRect();
      const c0r=c0.getBoundingClientRect();
      const rows=[...new Set(rects.map(x=>x.t))].length;
      return {n:btns.length, texts:rects.map(x=>x.txt), clips:rects.filter(x=>x.clip), btnOverlap, rows,
        fab:{t:Math.round(fr.top),b:Math.round(fr.bottom),r:Math.round(fr.right),txt:fab.textContent.trim(),h:Math.round(fr.height)},
        tabbarTop:Math.round(tbar.top), c0Bottom:Math.round(c0r.bottom), padB:getComputedStyle(q('#screen-neighborhood')).paddingBottom,
        oldActions: document.querySelectorAll('#hl-used-list .hl-actions').length,
        shrink: [...document.querySelectorAll('#hl-used-list .hl-card')].map(c=>c.querySelectorAll('.hl-actions2 .hl-act-main button').length),
        panelOverflow: q('#hl-panel-used').scrollWidth-q('#hl-panel-used').clientWidth
      };
    }""")
    chk(f"[{tag}] ③ 장터 카드 2행 버튼: [찜 0][채팅 거래] / [수수료 0%][가격 제안][신고] · 잘림 0 · 겹침 0 · 옛 '채팅으로 거래하기' 0",
        mk["texts"] == ["찜 0", "채팅 거래", "가격 제안", "신고"] and len(mk["clips"]) == 0 and mk["btnOverlap"] == 0
        and mk["rows"] == 2 and mk["oldActions"] == 0 and all(x >= 2 for x in mk["shrink"]) and mk["panelOverflow"] <= 0,
        {k: mk[k] for k in ["texts", "clips", "btnOverlap", "rows", "oldActions", "shrink", "panelOverflow"]})
    # FAB ↔ 카드 1 액션 버튼 겹침 0 (모든 해상도) — 버튼 박스는 위 mk 에서 잰 btn rects
    btn_overlap_fab = await pg.evaluate(r"""()=>{const fab=document.querySelector('#hl-goods-add').getBoundingClientRect(); const btns=[...document.querySelectorAll('#hl-used-list .hl-card .hl-actions2 button')].filter(b=>{const r=b.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0;}); const ov=btns.filter(b=>{const r=b.getBoundingClientRect(); return !(r.right<=fab.left||fab.right<=r.left||r.bottom<=fab.top||fab.bottom<=r.top);}).map(b=>b.textContent.trim()); return {ov, fab:{t:Math.round(fab.top),b:Math.round(fab.bottom),l:Math.round(fab.left),r:Math.round(fab.right)}};}""")
    fab_clear_top = len(btn_overlap_fab["ov"]) == 0
    chk(f"[{tag}] ③ 장터 우하단 + 글쓰기 FAB(46px) — 360×780 기본 화면 카드 버튼 가림 0 · 화면/탭바 안 · 하단 여백 {mk['padB']}",
        mk["fab"]["txt"] == "글쓰기" and mk["fab"]["h"] == 46 and fab_clear_top and mk["fab"]["b"] <= mk["tabbarTop"] and mk["fab"]["r"] <= w
        and mk["padB"] == "104px", {"fab": mk["fab"], "c0Bottom": mk["c0Bottom"], "tabbarTop": mk["tabbarTop"], "padB": mk["padB"], "h": h, "overlapFab": btn_overlap_fab})
    # 스크롤 끝: 마지막 카드 버튼 ↔ FAB 겹침 0
    bot = await pg.evaluate(r"""async()=>{const sc=document.querySelector('#screen-neighborhood'); sc.scrollTop=sc.scrollHeight; await new Promise(r=>setTimeout(r,250)); const fab=document.querySelector('#hl-goods-add').getBoundingClientRect(); const cards=[...document.querySelectorAll('#hl-used-list .hl-card')]; const last=cards[cards.length-1]; const a=last.querySelector('.hl-actions2').getBoundingClientRect(); const ext=last.querySelector('.hl-external-links').getBoundingClientRect(); const ov=!(ext.bottom<=fab.top||ext.top>=fab.bottom); return {fab:{t:Math.round(fab.top),b:Math.round(fab.bottom)}, lastActs:{t:Math.round(a.top),b:Math.round(a.bottom)}, ext:{t:Math.round(ext.top),b:Math.round(ext.bottom)}, overlap:ov, fabVisible:fab.bottom<=document.querySelector('#tabbar').getBoundingClientRect().top && fab.top<innerHeight};}""")
    chk(f"[{tag}] ③ 장터 맨 아래 스크롤: 마지막 카드 버튼·외부링크 ↔ FAB 겹침 0 · FAB 탭바 위 표시",
        (not bot["overlap"]) and bot["fabVisible"] and bot["lastActs"]["b"] <= bot["fab"]["t"], bot)
    # 맨 위로 되돌린 뒤 캡처 (기본 화면 = 카드 버튼 2행 + 우하단 FAB)
    await pg.evaluate("()=>{const sc=document.querySelector('#screen-neighborhood'); sc.scrollTop=0;}")
    await pg.wait_for_timeout(250)
    await shoot(pg, f"{theme}_{w}x{h}_market.png")

    # ④ 옛 캐시의 여름 폴백(집중호우·폭염) 필터 — 뉴스 시트 이륜차 탭
    await tab_click(pg, "chat")
    await pg.evaluate("()=>{const b=document.querySelector('#chat-news-ticker'); if(b)b.click();}")
    await pg.wait_for_timeout(450)
    await pg.evaluate("()=>{const b=document.querySelector('[data-news-tab=\"bike\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(250)
    nw = await pg.evaluate(r"""()=>{const el=document.querySelector('.sheet-news'); const list=el?el.querySelector('#nw-list'):null; const txt=list?list.textContent.replace(/\s+/g,' '):''; return {open:!!el, txt:txt.slice(0,400), summer:/집중호우|폭염|장마/.test(txt), live:/전기이륜차 보조금/.test(txt)};}""")
    await close_sheet(pg)
    chk(f"[{tag}] ④ 옛 캐시 여름 폴백('집중호우·폭염') 제거 · 실시간 이륜차 기사는 유지",
        nw["open"] and (not nw["summer"]) and nw["live"], nw)

    # ⑤ (#56221) 지도 모드 바 상시 숨김 · --tour-mid-pad 0px
    mb = await pg.evaluate(r"""async()=>{
      const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const S=window.__rider.state, A=window.__rider.actions;
      A.switchScreen ? A.switchScreen('map') : document.querySelector('.tab-btn[data-screen="map"]').click();
      await sleep(250);
      const el=document.getElementById('tour-modebar'); const mid=document.querySelector('#screen-map .map-mid');
      const snap=()=>({hidden:el?el.classList.contains('hidden'):null, disp:el?getComputedStyle(el).display:null, h:el?Math.round(el.getBoundingClientRect().height):null,
        pad:getComputedStyle(document.documentElement).getPropertyValue('--tour-mid-pad').trim(), midPad:mid?getComputedStyle(mid).paddingTop:null});
      S.driving=true; try{window.__riderTour._refreshGarage();}catch(e){} await sleep(80); const drv=snap();
      await sleep(900); const drv2=snap();
      S.driving=false; try{window.__riderTour._refreshGarage();}catch(e){} await sleep(80); const idle=snap();
      await sleep(900); const idle2=snap();
      const btns=el?[...el.querySelectorAll('[data-tour-mode]')].map(b=>b.textContent.trim()):[];
      return {drv, drv2, idle, idle2, btns};
    }""")
    chk(f"[{tag}] ⑤ (#56221) 지도 [라이더|전업 라이더] 모드 바 — 대기·운행 모두 항상 숨김(display none · 높이 0) · --tour-mid-pad 0px 상시",
        mb["drv"]["hidden"] and mb["drv"]["disp"] == "none" and mb["drv"]["h"] == 0 and mb["drv"]["pad"] == "0px" and mb["drv"]["midPad"] == "0px"
        and mb["drv2"]["hidden"] and mb["idle"]["hidden"] and mb["idle"]["disp"] == "none" and mb["idle"]["h"] == 0
        and mb["idle"]["pad"] == "0px" and mb["idle"]["midPad"] == "0px" and mb["idle2"]["hidden"] and mb["idle2"]["pad"] == "0px",
        mb)
    # ⑤-b (#56240/#56247) 지도 아바타 = 장착 피규어 2.5D 스프라이트 우선 · 기본 스쿠터 덮어쓰기 0 · 2D 폴백 0
    av = await pg.evaluate(r"""async()=>{
      const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const S=window.__rider.state, A=window.__rider.actions;
      A.switchScreen ? A.switchScreen('map') : document.querySelector('.tab-btn[data-screen="map"]').click();
      await sleep(250);
      S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:6,heading:90,at:Date.now()};
      S.driving=true;
      try{window.__riderTour.setMode('casual');}catch(e){}
      try{A.renderMapOverlays();}catch(e){}
      await sleep(500);
      const snap=()=>{const el=document.querySelector('.mk-rider-me .ava-25d'); const img=el?el.querySelector('img'):null; return {has:!!el, base:el?el.dataset.avaBase:null, mode:el?el.dataset.avaMode:null, src:img?img.getAttribute('src'):null, loaded:img?(img.complete&&img.naturalWidth>0):null, twoD:!!document.querySelector('.mk-rider-me .mk.mk-me'), pulse:!!document.querySelector('.mk-rider-me .mk-me-pulse')};};
      const casual=snap();
      try{window.__riderTour.setMode('delivery');}catch(e){}
      await sleep(400); try{A.renderMapOverlays();}catch(e){} await sleep(500);
      const delivery=snap();
      try{window.__riderTour.setMode('casual');}catch(e){}
      await sleep(400); try{A.renderMapOverlays();}catch(e){} await sleep(400);
      const back=snap();
      // 미장착(피규어 없음) 상태 → 내 차고 차종 / 2.5D 기본 세트 확인
      const orig=window.ECON.getState; const ds=document.documentElement.dataset.econFigurine;
      document.documentElement.dataset.econFigurine=''; window.ECON.getState=()=>({equipped:{figurine:''}});
      const noneDel=window.__mxmAvatar.base('delivery'), noneCas=window.__mxmAvatar.base('casual');
      try{window.__riderTour.equipGarageItem('delivery','scooter_electric');}catch(e){}
      const garageDel=window.__mxmAvatar.base('delivery');
      const heads=window.__mxmAvatar.headTable||{};
      const keys=['fig_01_m_pulse_white','scooter_white','kit_touring_gt','scooter_electric'].map(k=>({k,inHead:!!heads[k]}));
      const probeUrls=await Promise.all(['assets/map_avatars/fig_01_m_pulse_white_side.webp','assets/map_avatars/fig_01_m_pulse_white_front.webp','assets/map_avatars/fig_01_m_pulse_white_rear.webp','assets/map_avatars/kit_touring_gt_side.webp'].map(u=>fetch(u).then(r=>r.status).catch(()=>0)));
      window.ECON.getState=orig; document.documentElement.dataset.econFigurine=ds;
      // 원복(내 차고 delivery 프리셋 scooter_white)
      try{window.__riderTour.equipGarageItem('delivery','scooter_white');}catch(e){}
      try{A.renderMapOverlays();}catch(e){}
      S.driving=false;
      return {casual,delivery,back,noneDel,noneCas,garageDel,heads:keys,probeUrls,figId:window.__mxmAvatar.equippedFigurineId(),headPx:window.__mxmAvatar.headPx()};
    }""")
    chk(f"[{tag}] ⑤-b (#56240) 지도 아바타 = 꾸미기·아이템샵 장착 피규어(fig_01…) 2.5D 스프라이트 — 라이더·전업 라이더 모드 모두 유지(기본 스쿠터 덮어쓰기 0)",
        av["casual"]["has"] and av["casual"]["base"] == "fig_01_m_pulse_white" and av["casual"]["src"] == "assets/map_avatars/fig_01_m_pulse_white_side.webp" and av["casual"]["loaded"]
        and av["delivery"]["has"] and av["delivery"]["base"] == "fig_01_m_pulse_white" and av["delivery"]["src"] == "assets/map_avatars/fig_01_m_pulse_white_side.webp" and av["delivery"]["loaded"]
        and av["back"]["base"] == "fig_01_m_pulse_white" and av["delivery"]["base"] != "scooter_white"
        and av["casual"]["mode"] == "casual" and av["delivery"]["mode"] == "delivery",
        {"casual": av["casual"], "delivery": av["delivery"], "back": av["back"]})
    chk(f"[{tag}] ⑤-b (#56247) 2.5D 전용: 지도 아바타 2D 폴백(mk-me·mk-me-pulse) 0 · 미장착→내 차고 차종/2.5D 기본(전업 scooter_white·라이더 kit_touring_gt) · 내 차고 선택 scooter_electric 반영 · 스프라이트 200",
        (not av["casual"]["twoD"]) and (not av["casual"]["pulse"]) and (not av["delivery"]["twoD"]) and (not av["delivery"]["pulse"])
        and av["noneDel"] == "scooter_white" and av["noneCas"] in ("kit_touring_gt", "bike_touring_gt") and av["garageDel"] == "scooter_electric"
        and all(x["inHead"] for x in av["heads"]) and all(st == 200 for st in av["probeUrls"]),
        {"noneDel": av["noneDel"], "noneCas": av["noneCas"], "garageDel": av["garageDel"], "heads": av["heads"], "probeUrls": av["probeUrls"]})
    # [운행 시작] 시트 — 모드 2버튼 + 내 차고 열기
    await pg.evaluate("()=>{const b=document.querySelector('#tab-drive'); if(b)b.click();}")
    await pg.wait_for_timeout(450)
    st = await pg.evaluate(r"""()=>{const el=document.querySelector('.sheet-start'); if(!el) return {open:false}; return {open:true, g:!!el.querySelector('#start-general-mode'), d:!!el.querySelector('#start-delivery-mode'), garage:!!el.querySelector('#start-open-garage'), txt:el.textContent.replace(/\s+/g,' ').slice(0,160)};}""")
    if st.get("open") and st.get("garage"):
        await pg.evaluate("()=>{document.querySelector('#start-open-garage').click();}")
        await pg.wait_for_timeout(450)
    ga = await pg.evaluate(r"""()=>{const el=document.querySelector('.sheet-tour-garage'); if(el) return {open:true, txt:el.textContent.replace(/\s+/g,' ').slice(0,120), hasMode:!!el.querySelector('#tour-go-settings')}; const el2=document.querySelector('.sheet-start'); return {open:false, startStill:!!el2};}""")
    await close_sheet(pg)
    chk(f"[{tag}] ⑤ [운행 시작] 시트에 모드 선택(라이더 · 전업 라이더) + 내 차고 열기 → 내 차고 시트(모드 설정) — 모드 전환은 여기서만",
        st.get("open") and st.get("g") and st.get("d") and st.get("garage") and ga.get("open") and ga.get("hasMode") and "내 차고" in ga.get("txt", ""),
        {"st": st, "ga": ga})

    chk(f"[{tag}] 종료 시 pageerror 0 · 미처리 promise rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

async def run_winter(b, w, h, theme):
    """④ 뉴스 티커 계절 폴백 — 뉴스 캐시 없이(실시간 API 차단) 겨울 폴백만으로 부팅."""
    tag = f"{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme, with_news=False)
    fn = await pg.evaluate(r"""()=>{
      const f=window.__mxmNewsFallback, s=window.__mxmNewsSeasonOf; if(!f||!s) return {missing:true};
      const dec=f(new Date(2026,11,25).getTime()).map(x=>x.id+'|'+x.title); const jun=f(new Date(2026,5,15).getTime()).map(x=>x.id+'|'+x.title);
      return {seasonDec:s(new Date(2026,11,25).getTime()), seasonJun:s(new Date(2026,5,15).getTime()), dec, jun};
    }""")
    dec_txt = " / ".join(fn.get("dec", [])) if fn else ""
    jun_txt = " / ".join(fn.get("jun", [])) if fn else ""
    chk(f"[{tag}] ④ 겨울(12월) 폴백: 계절=winter · '한파'/'빙판' 안내 포함 · '집중호우·폭염·장마' 0",
        fn and fn.get("seasonDec") == "winter" and ("한파" in dec_txt) and ("빙판" in dec_txt)
        and not any(x in dec_txt for x in ["집중호우", "폭염", "장마", "빗길"]), dec_txt[-160:])
    chk(f"[{tag}] ④ 여름(6월) 폴백: 계절=summer · '집중호우·폭염'·'장마철' 포함 · '빙판' 0 (계절 스위치 동작)",
        fn and fn.get("seasonJun") == "summer" and ("집중호우" in jun_txt) and ("장마철" in jun_txt) and ("빙판" not in jun_txt), jun_txt[-120:])
    await tab_click(pg, "chat")
    await pg.wait_for_timeout(500)
    tk = await pg.evaluate(r"""()=>{const tk=document.querySelector('#chat-news-ticker'), tr=document.querySelector('#chat-news-track'); return {kicker:document.querySelector('#chat-news-kicker')?.textContent, title:tr?tr.textContent.replace(/\s+/g,' ').trim():null, aria:tk?tk.getAttribute('aria-label'):null};}""")
    await pg.evaluate("()=>{const b=document.querySelector('#chat-news-ticker'); if(b)b.click();}")
    await pg.wait_for_timeout(450)
    await pg.evaluate("()=>{const b=document.querySelector('[data-news-tab=\"bike\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(300)
    bike = await pg.evaluate(r"""()=>{const el=document.querySelector('.sheet-news'); const list=el?el.querySelector('#nw-list'):null; const txt=list?list.textContent.replace(/\s+/g,' '):''; return {open:!!el, txt, winter:/겨울철 빙판|한파·대설/.test(txt), summer:/집중호우|폭염|장마|빗길/.test(txt), n:list?list.querySelectorAll('.nw-card').length:0};}""")
    chk(f"[{tag}] ④ 티커·뉴스 시트 이륜차 탭: 겨울 안내 노출 · 여름 문구 0",
        bike["open"] and bike["winter"] and (not bike["summer"]) and tk["title"], {"ticker": tk, "bike": bike["txt"][:200], "n": bike["n"]})
    # 겨울 안내 카드가 보이도록 시트 스크롤 후 캡처
    await pg.evaluate("""()=>{let el=document.querySelector('#nw-list'); while(el){ try{const cs=getComputedStyle(el); if(el.scrollHeight>el.clientHeight+4 && /(auto|scroll)/.test(cs.overflowY)) el.scrollTop=el.scrollHeight;}catch(e){} el=el.parentElement; }}""")
    await pg.wait_for_timeout(300)
    await shoot(pg, f"{theme}_{w}x{h}_news_winter.png")
    await close_sheet(pg)
    chk(f"[{tag}] ④ winter 종료 시 pageerror 0", len(errs) == 0, errs[:2])
    await ctx.close()


async def run_news376(b, w, h, theme):
    """v4.3.76 #56450 뉴스 티커 배지 좌측·› 우측 안 잘림 + #56462 2.5D 아바타 74px·이름표 5px 밀착."""
    tag = f"376_{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme, with_news=True)
    await tab_click(pg, "chat")
    await pg.wait_for_timeout(700)
    tk = await pg.evaluate(r"""()=>{
      const q=s=>document.querySelector(s);
      const r=e=>e?e.getBoundingClientRect():null;
      const tk=q('#chat-news-ticker'), kick=q('.cnt-kicker'), go=q('.cnt-go'), tr=q('#chat-news-track'), ico=q('.cnt-ico'), wrap=q('#chat-news-wrap');
      const T=r(tk), K=r(kick), G=r(go), R=r(tr), I=r(ico), W=r(wrap);
      const cs=getComputedStyle(tk);
      return {vw:innerWidth,
        tk:{l:+T.left.toFixed(1),r:+T.right.toFixed(1),w:+T.width.toFixed(1)},
        wrap:{l:+W.left.toFixed(1),r:+W.right.toFixed(1)},
        kick:{l:+K.left.toFixed(1),r:+K.right.toFixed(1),w:+K.width.toFixed(1),flex:getComputedStyle(kick).flex},
        go:{l:+G.left.toFixed(1),r:+G.right.toFixed(1),w:+G.width.toFixed(1),flex:getComputedStyle(go).flex},
        tr:{l:+R.left.toFixed(1),r:+R.right.toFixed(1),w:+R.width.toFixed(1),flex:getComputedStyle(tr).flex,minW:getComputedStyle(tr).minWidth,ov:getComputedStyle(tr).overflow},
        ico:{w:+I.width.toFixed(1)},
        jc:cs.justifyContent, disp:cs.display, ov:cs.overflow, gap:cs.gap, box:cs.boxSizing, maxW:cs.maxWidth,
        bodySW:document.documentElement.scrollWidth, txt:(q('.cnt-title')||{}).textContent ? q('.cnt-title').textContent.slice(0,20) : ''};
    }""")
    k = tk["kick"]; g = tk["go"]; t = tk["tk"]; vw = tk["vw"]
    chk(f"[{tag}] #56450 티커 배지 좌측 안 잘림(kicker.left >= ticker.left+8) · 화살표 우측 안 잘림(go.right <= ticker.right-8) · 티커가 화면(0..vw) 안",
        k["l"] >= t["l"] + 8 and g["r"] <= t["r"] - 8 and t["l"] >= 0 and t["r"] <= vw + 0.5 and tk["tr"]["w"] > 40 and tk["bodySW"] <= vw,
        tk)
    chk(f"[{tag}] #56450 티커 flex 고정: display:flex · justify-content:flex-start · gap 8px · overflow:hidden · max-width 100% · 배지/화살표 flex 0 0 auto · 가운데 트랙 flex 1 1 0 + min-width 0 + overflow hidden",
        tk["disp"] == "flex" and tk["jc"] in ("flex-start", "flow-start") and tk["gap"] == "8px" and tk["ov"] == "hidden" and tk["maxW"] == "100%"
        and k["flex"].startswith("0 0 auto") and g["flex"].startswith("0 0 auto") and tk["tr"]["flex"].startswith("1 1 0") and tk["tr"]["minW"] == "0px" and tk["tr"]["ov"] == "hidden",
        {"jc": tk["jc"], "gap": tk["gap"], "kflex": k["flex"], "gflex": g["flex"], "trflex": tk["tr"]["flex"]})
    await shoot(pg, f"{theme}_{w}x{h}_news_ticker376.png")
    # 아바타 74px + 이름표 밀착(4~6px)
    await pg.evaluate(r"""async()=>{
      const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const S=window.__rider.state, A=window.__rider.actions;
      A.switchScreen ? A.switchScreen('map') : document.querySelector('.tab-btn[data-screen=\"map\"]').click();
      await sleep(200);
      S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:6,heading:90,at:Date.now()};
      S.driving=true;
      try{window.__riderTour.setMode('casual');}catch(e){}
      try{A.renderMapOverlays();}catch(e){}
      await sleep(600);
    }""")
    av = await pg.evaluate(r"""()=>{
      const a=document.querySelector('.mk-rider-me .mk-ava'); if(!a) return {has:false};
      const r=a.getBoundingClientRect(), cs=getComputedStyle(a);
      const img=document.querySelector('.mk-ava-img'); const ir=img?img.getBoundingClientRect():null;
      const w=document.querySelector('.mk-rider-me .mk-me-wrap')||document.querySelector('.mk-me-wrap'); const np=(w||document).querySelector('.avatar-nameplate-layer');
      const head=parseFloat(getComputedStyle(w).getPropertyValue('--ava-head'));
      const nb=np?parseFloat(getComputedStyle(np).bottom):null;
      const ht=(window.__mxmAvatar&&window.__mxmAvatar.headTable)||{};
      return {has:true, w:+r.width.toFixed(2), h:+r.height.toFixed(2), iw:ir?+ir.width.toFixed(2):0,
        left:cs.left, top:cs.top, origin:cs.transformOrigin, head:+head.toFixed(1), nb:nb===null?null:+nb.toFixed(1),
        gap:(nb===null||isNaN(head))?null:+(nb-head).toFixed(2), headPx:window.__mxmAvatar?+window.__mxmAvatar.headPx().toFixed(1):null,
        halo:(()=>{const h=document.querySelector('.mk-ava-halo'); return h?+h.getBoundingClientRect().width.toFixed(1):0;})(),
        base:window.__mxmAvatar?window.__mxmAvatar.base('casual'):''};
    }""")
    chk(f"[{tag}] #56462 2.5D 아바타 74px(62→74) · img 74px · left -37px / top -67.0625px / transform-origin 37px 67.0625px(128/232 앵커 비율 유지)",
        av.get("has") and abs(av["w"] - 74) < 0.6 and abs(av["h"] - 74) < 0.6 and abs(av["iw"] - 74) < 0.6
        and av["left"] == "-37px" and abs(float(av["top"].replace("px", "")) + 67.0625) < 0.01 and ("37px 67.0625px" in av["origin"]), av)
    chk(f"[{tag}] #56462 이름표 밀착 4~6px 유지(--ava-head 74/62 환산 + 5px) · 헤일로 38px",
        av.get("gap") is not None and 4.0 <= av["gap"] <= 6.0 and av.get("halo") == 38.0 and abs(av.get("headPx", 0) - av.get("head", -1)) < 0.2,
        {"head": av.get("head"), "gap": av.get("gap"), "headPx": av.get("headPx"), "halo": av.get("halo"), "base": av.get("base")})
    await shoot(pg, f"{theme}_{w}x{h}_avatar376.png")
    chk(f"[{tag}] 376 종료 시 pageerror 0", len(errs) == 0, errs[:2])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        for w, h in [(360, 640), (360, 780)]:
            for theme in ["light", "dark"]:
                await run_combo(b, w, h, theme)
                await run_winter(b, w, h, theme)
                await run_news376(b, w, h, theme)
        await run_news376(b, 384, 772, "dark")
        await run_news376(b, 360, 780, "dark")
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"])
    (OUT / f"results_e2e_{TAG}.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== v4.3.76 E2E [{TAG}]: {passed}/{len(RESULTS)} PASS (failed {len(RESULTS) - passed}) ====")
    raise SystemExit(0 if passed == len(RESULTS) else 1)

if __name__ == "__main__":
    asyncio.run(main())
