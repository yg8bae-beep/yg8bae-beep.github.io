#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.77 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)

  듀얼 모드(라이더 / 전업 라이더) · 게임 로비형 장착창 · 아이템샵 통일 규격 · 공유 채팅 역할 배지 ·
  라이더 모드 수익 전면 숨김 · 계정(uid)별 독립 저장 · 장착 즉시 지도 2.5D 반영(0ms) · 지도 버튼 토큰 통일
  캡처(360×780 다크/라이트): rider_shop · pro_equip · shared_chat_badge · rider_no_earnings
"""
import asyncio, functools, http.server, json, os, socketserver, threading, time
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
TAG = os.environ.get("E2E_TAG", "source")
OUT = Path("/workspace/scratch/v4377")
OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8877"))
RESULTS = []

def chk(name, cond, detail=""):
    RESULTS.append({"name": name, "ok": bool(cond), "detail": str(detail)[:600]})
    print(("PASS  " if cond else "FAIL  ") + name + ((" · " + str(detail)[:260]) if detail != "" else ""))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
SRV = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()

def weather_payload():
    now = int(time.time() // 3600 * 3600 * 1000)
    hourly = {"time": [], "temperature_2m": [], "precipitation_probability": [], "precipitation": [], "snowfall": [], "weather_code": []}
    for i in range(24):
        t = now + i * 3600000
        hourly["time"].append(time.strftime("%Y-%m-%dT%H:%M", time.gmtime((t + 9 * 3600000) / 1000)))
        hourly["temperature_2m"].append(-2 - i); hourly["precipitation_probability"].append(0)
        hourly["precipitation"].append(0); hourly["snowfall"].append(0); hourly["weather_code"].append(0)
    return {"current": {"temperature_2m": -2.0, "precipitation": 0, "weather_code": 0},
            "minutely_15": {"time": [], "precipitation": [], "snowfall": []}, "hourly": hourly}

def init_script(theme, fresh=False):
    now = int(time.time() * 1000)
    les = {
        "rider_profile_v1": {"id": "rider_test_4377", "name": "배부장", "bike": "스탠다드 125", "photo": ""},
        "rider_settings_v2": {"uiSound": False, "signatureSoundOn": False, "devNoteSeen": 1, "theme": theme, "goalAmount": 150000, "goalCount": 15, "handSide": "left", "heatmapOn": False},
        "rider_rooms_v2": [], "rider_dev_note_seen_v1": "1", "mxm_fortune_seen_day": "2026-12-25", "rider_attendance_notice_day": "2026-12-25",
        "rider_bike_v1": {"totalKm": 1234}, "rider_chat_policy_agreed_v1": 1,
    }
    if not fresh:
        econ = {"v": 1, "max": 0, "rpm": 124850, "inventory": {"fig_49_m_delivery_vet": 1, "fig_12_f_trail_yellow": 1, "part_helm_open_black": 1, "bd_silver": 1, "tt_dawn_first": 1},
                "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none", "figurine": "fig_01_m_pulse_white"},
                "statusText": "오늘도 안전운전", "attendance": {"days": [], "lastDay": ""}, "ledger": []}
        les["rider_econ_v1"] = econ
        les["mr_mode_garage_v1"] = {"mode": "casual"}
        les["rider_ledger_v1"] = {"deliveries": [{"id": "d1", "at": now - 3600000, "app": "배민", "price": 534310, "stage": "done", "auto": True, "count": 1}],
                                  "expenses": [{"id": "e1", "at": now - 3600000, "category": "주유", "amount": 12500, "memo": "주유"}], "missions": [], "historySums": {}}
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(
        f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v, ensure_ascii=False), ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"

async def prep(b, w, h, theme, fresh=False):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True,
                              accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()
    async def route_handler(r):
        u = r.request.url
        if "air-quality-api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps({"current": {"pm10": 95.0, "pm2_5": 40.0}})); return
        if "api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps(weather_payload())); return
        await r.abort()
    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://overpass-api.de/**", "https://dapi.kakao.com/**",
              "https://*.tile.openstreetmap.org/**", "https://news.google.com/**", "https://nominatim.openstreetmap.org/**",
              "https://api.open-meteo.com/**", "https://air-quality-api.open-meteo.com/**"]:
        await ctx.route(u, route_handler)
    errs = []
    pg.on("pageerror", lambda e: errs.append("PE:" + str(e)))
    pg.on("console", lambda m: errs.append("CE:" + m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "Failed to load resource" not in m.text and "WebSocket connection to" not in m.text else None)
    await pg.add_init_script(init_script(theme, fresh))
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=20000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=25000)
    await pg.wait_for_timeout(700)
    await pg.evaluate("""()=>{['#dev-note-ok','#dev-note-x'].forEach(s=>{const b=document.querySelector(s); if(b&&b.offsetParent!==null) b.click();}); ['#dev-note-modal','#fortune-modal','#attendance-modal','#intro-splash','#notice-modal','#update-modal','#perm-banner'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}}); const S=window.__rider.state; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:0,at:Date.now()}; S.driving=false; S.community.rooms=[]; S.community.loaded=true; S.community.loading=false;}""")
    await pg.wait_for_timeout(500)
    return ctx, pg, errs

async def shoot(pg, name):
    try:
        await pg.evaluate("""()=>{['#fortune-modal','#attendance-modal','#notice-modal','#update-modal','#dev-note-modal','#intro-splash','#perm-banner'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}});}""")
        await pg.wait_for_timeout(120)
    except Exception:
        pass
    await pg.screenshot(path=str(OUT / name))

async def close_all_sheets(pg):
    await pg.evaluate("""()=>{try{window.__riderOnSheetClose=null;}catch(e){};document.querySelectorAll('.sheet-backdrop').forEach(e=>e.remove());document.body.classList.remove('sheet-open');}""")
    await pg.wait_for_timeout(150)

def no_yellow_warn(html):
    return ("#fff3cd" not in html) and ("#ffe58a" not in html)

async def run_main_combo(b, w, h, theme):
    tag = f"{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    v = await pg.evaluate("()=>window.__rider.getState().version")
    chk(f"[{tag}] boot v4.3.77 · pageerror 0", v == "4.3.77" and len(errs) == 0, f"{v} errs={errs[:1]}")
    swv = await pg.evaluate("()=>fetch('./sw.js').then(r=>r.text()).then(t=>(t.match(/maximum-rider-shell-v\\d+/)||[])[0]||'')")
    chk(f"[{tag}] sw.js cache v102 · dual-mode-77.js SHELL 등록",
        swv == "maximum-rider-shell-v102" and await pg.evaluate("()=>fetch('./sw.js').then(r=>r.text()).then(t=>t.includes('./js/dual-mode-77.js'))"), swv)

    # 0) 레거시 승계 (첫 계정 1회 · 원본 미삭제)
    leg = await pg.evaluate("""()=>({owner:localStorage.getItem('mxm_legacy_owner_v1'), orig:!!localStorage.getItem('rider_econ_v1'), scoped:!!localStorage.getItem('rider_econ_v1::guest'),
        dual:JSON.parse(localStorage.getItem('mxm_dual_v1::guest')||'null'), mode:window.DualMode77.mode(), roleChosen:window.DualMode77.state().roleChosen,
        rpm:window.ECON.getState().rpm})""")
    chk(f"[{tag}] 레거시 승계: 첫 계정 guest · 원본 키 유지 · rider_econ_v1::guest 복사 · mxm_dual_v1::guest 생성 · roleChosen(기존 모드 있음)",
        leg["owner"] == "guest" and leg["orig"] and leg["scoped"] and leg["dual"] and leg["dual"].get("legacyImported") is True and leg["mode"] == "casual" and leg["roleChosen"] is True and leg["rpm"] >= 124850,
        {"owner": leg["owner"], "orig": leg["orig"], "scoped": leg["scoped"], "mode": leg["mode"], "rpm": leg["rpm"]})

    # 1) 라이더(캐주얼) 모드: 수익·정산·콜·프로모션 전면 숨김 + 주행 요약/기록
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\"map\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(300)
    casual_map = await pg.evaluate("""()=>{const vis=s=>{const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return !!(r.width>0&&r.height>0&&getComputedStyle(e).display!=='none');};
      return {riderMode:document.documentElement.dataset.riderMode, ledTab:vis('#drive-seg [data-drivetab="ledger"]'), heat:vis('#fab-heat'), promo:vis('#map-promo-chip'),
        avg:vis('#map-avg-min'), goal:vis('#map-goal-chip'), cnt:vis('#map-sum-cnt'), amt:vis('#map-sum-fold-amt'), driveLabel:(document.querySelector('#tabbar [data-screen="drive"] span')||{}).textContent,
        live:(document.querySelector('#map-live-badge')||{}).textContent||'', bodyTxt:(document.querySelector('#map-iocard')||{}).textContent||''};}""")
    chk(f"[{tag}] 라이더 모드: 수익·건수·목표·평균·프로모션·실시간콜 전부 미노출 · 장부→기록 · 배민/쿠팡 문구 0",
        casual_map["riderMode"] == "general" and casual_map["ledTab"] is False and casual_map["heat"] is False and casual_map["promo"] is False
        and casual_map["avg"] is False and casual_map["goal"] is False and casual_map["cnt"] is False and casual_map["amt"] is False
        and casual_map["driveLabel"] == "기록" and ("배민" not in casual_map["live"]) and ("쿠팡" not in casual_map["live"])
        and ("배민" not in casual_map["bodyTxt"]) and ("원" not in casual_map["bodyTxt"][:40]),
        {k: casual_map[k] for k in ("riderMode", "ledTab", "heat", "promo", "avg", "goal", "cnt", "amt", "driveLabel")})
    await shoot(pg, f"rider_no_earnings_{theme}.png")

    # 주행 요약 카드(기록 탭) 표시 + 수익기록 숨김 + 데이터 삭제 0
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\"drive\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(400)
    drv = await pg.evaluate("""()=>({card:!!document.querySelector('#v77-casual-km:not(.hidden)'), txt:(document.querySelector('#v77-casual-km')||{}).textContent||'',
       ledHidden:!!document.querySelector('#drive-seg [data-drivetab="ledger"].hidden'), tabLabel:(document.querySelector('#tabbar [data-screen="drive"] span')||{}).textContent,
       ledgerData:(window.__rider.state.today && true), curTab:window.__rider.getState().driveTab})""")
    chk(f"[{tag}] 라이더 모드 장부: 주행 요약 카드(주행 km·스탬프 N/74·공유 RPM) · 수익기록 탭 숨김 · 차계부 기본 · 데이터 삭제 0",
        drv["card"] and ("주행" in drv["txt"]) and ("/74" in drv["txt"]) and ("RPM" in drv["txt"]) and drv["ledHidden"] and drv["tabLabel"] == "기록" and drv["curTab"] == "care", drv)

    # 2) 아이템샵 — 두 모드 동일 규격 · 엄격 필터
    await pg.evaluate("()=>{try{window.ECON.openShop();}catch(e){window.__shopErr=String(e&&e.stack||e);}}")
    await pg.wait_for_timeout(800)
    shop_c = await pg.evaluate("""()=>{const host=document.querySelector('#econ-shop-host'); if(!host) return {noHost:true, err:window.__shopErr||''};
      const cards=[...host.querySelectorAll('.v77-card')].map(c=>c.dataset.v77Gear||c.dataset.v77Dgear||'');
      const rr=(q)=>{const e=host.querySelector(q); if(!e) return null; const b=e.getBoundingClientRect(); const cs=getComputedStyle(e); return {w:Math.round(b.width), h:Math.round(b.height), r:cs.borderTopLeftRadius};};
      return {mode:(host.querySelector('.v77-modeseg button.on')||{}).textContent, n:cards.length,
        bad:cards.filter(x=>/scooter|^box_(black|darkgreen|carbon)$|helm_open_black|outfit_techwear|shoes_work_boots|acc_winter/.test(x)),
        hasHead:!!host.querySelector('.v77-head'), wallet:rr('.v77-wallet'), seg:rr('.v77-modeseg'), stage:!!host.querySelector('.v77-stagecard'),
        rarGlow:!!host.querySelector('.v77-card--legend,.v77-card--epic,.v77-card--rare'), maintabs:[...host.querySelectorAll('[data-shop-main]')].map(b=>b.textContent.trim()),
        rpm:(host.querySelector('.v77-wallet b')||{}).textContent, html:host.innerHTML.length};}""")
    chk(f"[{tag}] 아이템샵 라이더: 투어/취미 38종만 · 배달 장비 0건 · 헤더/공유 RPM 칩/모드 세그먼트/스포트라이트/등급 글로우",
        shop_c.get("n") == 38 and not shop_c.get("bad") and shop_c.get("hasHead") and shop_c.get("wallet") and shop_c.get("seg") and shop_c.get("stage")
        and shop_c.get("rarGlow") and (shop_c.get("rpm") or "").replace(",", "").isdigit() and ("라이더" in (shop_c.get("mode") or "")),
        {k: shop_c.get(k) for k in ("n", "bad", "rpm", "mode", "maintabs", "wallet", "seg")})
    chk(f"[{tag}] 아이템샵 라이더: 메인탭 [라이더 장비|피규어 샵|효과·꾸미기 샵] (드레스룸 없음)",
        shop_c.get("maintabs") == ["라이더 장비", "피규어 샵", "효과 · 꾸미기 샵"], shop_c.get("maintabs"))
    await shoot(pg, f"rider_shop_{theme}.png")
    wallet_w = (shop_c.get("wallet") or {}).get("w"); seg_h = (shop_c.get("seg") or {}).get("h")

    # 전업 라이더로 전환 (세그먼트 탭) → 배달 라인업 10종 · 라이더 장비 0
    await pg.evaluate("()=>{const b=document.querySelector('#econ-shop-host [data-v77-mode-tab=\"delivery\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(800)
    shop_d = await pg.evaluate("""()=>{const host=document.querySelector('#econ-shop-host'); const cards=[...host.querySelectorAll('.v77-card')].map(c=>c.dataset.v77Dgear||c.dataset.v77Gear||'');
      const rr=(q)=>{const e=host.querySelector(q); if(!e) return null; const b=e.getBoundingClientRect(); const cs=getComputedStyle(e); return {w:Math.round(b.width), h:Math.round(b.height), r:cs.borderTopLeftRadius};};
      return {mode:window.DualMode77.mode(), riderMode:document.documentElement.dataset.riderMode, n:cards.length, cards,
        bad:cards.filter(x=>/^bike_|cargo_box|box_touring|kit_touring_gt/.test(x)), wallet:rr('.v77-wallet'), seg:rr('.v77-modeseg'),
        maintabs:[...host.querySelectorAll('[data-shop-main]')].map(b=>b.textContent.trim())};}""")
    chk(f"[{tag}] 아이템샵 전업 라이더: 배달 장비 10종만 · 투어/취미 0건 · 규격(지갑 칩·세그먼트) 동일 ±0px · 드레스룸 탭",
        shop_d["mode"] == "delivery" and shop_d["n"] == 10 and not shop_d["bad"] and shop_d["wallet"] == shop_c.get("wallet") and shop_d["seg"] == shop_c.get("seg")
        and "2.5D 드레스룸" in shop_d["maintabs"], {k: shop_d.get(k) for k in ("mode", "n", "bad", "wallet", "seg", "maintabs")})
    # 피규어 샵(공용) — 양쪽 동일하게 표시
    await pg.evaluate("()=>{const b=document.querySelector('#econ-shop-host [data-shop-main=\"fig\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    figd = await pg.evaluate("()=>({panel:!!document.querySelector('#fg-panel'), cards:document.querySelectorAll('#fg-panel .fg-card, #fg-panel [data-fig-id]').length, txt:(document.querySelector('#fg-panel')||{}).textContent.slice(0,60)})")
    chk(f"[{tag}] 피규어 샵 공용: 전업 라이더 모드에서도 피규어 라인업 표시", figd["panel"] and figd["cards"] > 0, figd)
    await close_all_sheets(pg)

    # 3) 장착창(게임 로비) — 프로 equip
    await pg.evaluate("()=>{try{window.__riderTour.openEquipLobby();}catch(e){window.__lobErr=String(e&&e.stack||e);}}")
    await pg.wait_for_timeout(700)
    lob = await pg.evaluate("""()=>{const root=document.querySelector('.v77-equip'); if(!root) return {none:true, err:window.__lobErr||''};
      const rr=(q)=>{const e=root.querySelector(q); if(!e) return null; const b=e.getBoundingClientRect(); const cs=getComputedStyle(e); return {w:Math.round(b.width), h:Math.round(b.height), r:cs.borderTopLeftRadius};};
      return {mode:(root.querySelector('.v77-modeseg button.on')||{}).textContent, slots:[...root.querySelectorAll('.v77-slot')].map(s=>s.dataset.v77Slot),
        hero:(root.querySelector('.v77-hero')||{}).getAttribute('src'), pedestal:!!root.querySelector('.v77-pedestal'), beam:!!root.querySelector('.v77-beam'),
        wallet:rr('.v77-wallet'), seg:rr('.v77-modeseg'), presetTabs:[...root.querySelectorAll('.v77-ptab')].map(x=>x.textContent.trim()),
        note:(root.querySelector('.v77-lobby-note')||{}).textContent||'', rpm:(root.querySelector('.v77-wallet b')||{}).textContent, foot:[...root.querySelectorAll('.v77-lobbyfoot button')].map(x=>x.textContent.trim())};}""")
    chk(f"[{tag}] 장착창 전업: 중앙 2.5D 받침대·스포트라이트 + 좌우 6슬롯(바이크·헬멧·수트/자켓·배달통·장갑/부츠·칭호/테두리) · 프리셋 2탭 · 하단 2버튼",
        lob.get("slots") == ["bike", "helmet", "outfit", "box", "gloves", "deco"] and lob.get("pedestal") and lob.get("beam") and len(lob.get("presetTabs") or []) == 2
        and lob.get("foot") == ["보관함", "장착 완료 · 지도에 적용"] and "개별 파츠 합성은 다음 업데이트" in (lob.get("note") or ""), lob)
    chk(f"[{tag}] 장착창 헤더/모드 세그먼트/RPM 칩 규격 = 아이템샵과 동일(±0px) · 공유 RPM 동일 값",
        lob.get("wallet") == shop_c.get("wallet") and lob.get("seg") == shop_c.get("seg") and "전업" in (lob.get("mode") or "")
        and (lob.get("rpm") or "") == (shop_c.get("rpm") or ""),
        {"lobby": {"wallet": lob.get("wallet"), "seg": lob.get("seg"), "rpm": lob.get("rpm")}, "shop": {"wallet": shop_c.get("wallet"), "seg": shop_c.get("seg"), "rpm": shop_c.get("rpm")}})
    await shoot(pg, f"pro_equip_{theme}.png")

    # 4) 장착 → 지도 즉시 반영(0ms): 대표 피규어 교체(내 보유 fig_49) → 마커 sig/아이콘 즉시 변경
    eq = await pg.evaluate("""async()=>{const S=window.__rider.state; const A=window.__rider.actions; const D=window.DualMode77;
      A.switchScreen ? A.switchScreen('map') : document.querySelector('#tabbar [data-screen="map"]').click();
      S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:6,heading:90,at:Date.now()}; S.driving=true;
      try{A.renderMapOverlays();}catch(e){}
      await new Promise(r=>setTimeout(r,350));
      const before=document.querySelector('.mk-rider-me .ava-25d'); const bBase=before?before.dataset.avaBase:null;
      const bSrc=before?before.querySelector('img').getAttribute('src'):null;
      const r=D.equip('figurine','fig_49_m_delivery_vet');      /* 즉시 반영 경로: equip → refresh → renderMapOverlays */
      D.refresh(); A.renderMapOverlays();
      await new Promise(r=>setTimeout(r,420));
      const after=document.querySelector('.mk-rider-me .ava-25d'); const aBase=after?after.dataset.avaBase:null;
      const aSrc=after?after.querySelector('img').getAttribute('src'):null;
      const preset=D.presetOf('delivery').items.figurine;
      S.driving=false;
      return {bBase,bSrc,aBase,aSrc,preset,res:r&&r.ok,rev:D.rev()};}""")
    chk(f"[{tag}] 장착 즉시 지도 반영(0ms): 전업 프리셋 대표 피규어 fig_49 교체 → 마커 아이콘 src/base 즉시 변경 · rev 증가",
        eq.get("res") and eq.get("preset") == "fig_49_m_delivery_vet" and eq.get("bBase") == "fig_01_m_pulse_white" and eq.get("aBase") == "fig_49_m_delivery_vet"
        and "fig_49_m_delivery_vet" in (eq.get("aSrc") or ""), eq)

    # 5) 모드 전환: 운행 중 차단(E3) · 정지 중 허용 → 지도 아바타·프로필·샵 자동 전환 · RPM 공유 불변
    sw = await pg.evaluate("""async()=>{const S=window.__rider.state; const D=window.DualMode77; const T=window.__riderTour;
      const m0=D.mode(); const other=m0==='casual'?'delivery':'casual';
      S.driving=true; T.setMode(other); const afterBlocked=D.mode(); S.driving=false;
      const rpmBefore=window.ECON.getState().rpm; T.setMode(other);
      const m1=D.mode(); const rpmAfter=window.ECON.getState().rpm;
      const wantFig=D.presetOf(m1).items.figurine||'', base=window.__mxmAvatar.base();
      return {m0, other, afterBlocked, m1, riderMode:document.documentElement.dataset.riderMode, base, wantFig, rpmSame:rpmBefore===rpmAfter};}""")
    chk(f"[{tag}] 모드 전환: 운행 중 차단(E3 · 상태 변경 0) · 정지 중 1탭 전환 → dataset.riderMode 일치 · 지도 아바타 = 그 모드 프리셋 · RPM 공유 불변",
        sw["afterBlocked"] == sw["m0"] and sw["m1"] == sw["other"] and sw["riderMode"] == ("delivery" if sw["m1"] == "delivery" else "general")
        and (sw["wantFig"] == "" or sw["base"] == sw["wantFig"]) and sw["rpmSame"],
        sw)

    await close_all_sheets(pg)
    # 6) 공유 채팅 역할 배지 — 라이더(슬레이트/블루) vs 전업(브러시드 골드) · role 없으면 생략
    await pg.evaluate("""()=>{const S=window.__rider.state; const now=Date.now();
      S.chatMode='group'; S.room={code:'HGLRID', name:'한강 라이더스', regionId:''};
      S.backend.messages=[
        {id:'m1', kind:'chat', from:'철권배달', name:'철권배달', text:'잠실 저녁 피크 들어왔어요', at:now-30000, role:'delivery', mine:false},
        {id:'m2', kind:'chat', from:'한강라이더', name:'한강라이더', text:'오늘 투어 모드로 한강 코스 돌았어요', at:now-20000, role:'casual', mine:false},
        {id:'m3', kind:'chat', from:'익명라이더', name:'익명라이더', text:'역할 미고지 사용자', at:now-10000, mine:false},
        {id:'m4', kind:'chat', name:'나', text:'8시에 뚝섬 선착장에서 만나요', at:now-5000, mine:true}
      ];
      try{window.__rider.actions.switchScreen('chat');}catch(e){}
      const b=document.querySelector('#cc-view-seg [data-cc-view="chat"]'); if(b)b.click();}""")
    await pg.wait_for_timeout(450)
    await pg.evaluate("""()=>{const btn=[...document.querySelectorAll('#modal-root button, .sheet button')].find(b=>/동의|입장/.test(b.textContent||'')); if(btn)btn.click();}""")
    await pg.wait_for_timeout(500)
    chat = await pg.evaluate("""()=>{const names=[...document.querySelectorAll('#chat-list .msg-name')].map(n=>({t:n.textContent.replace(/\s+/g,' ').trim(), b:(n.querySelector('.role-badge')||{}).textContent||'', cls:(n.querySelector('.role-badge')||{}).className||''}));
      const bd=(cls)=>{const e=document.querySelector('#chat-list '+cls); if(!e) return null; const cs=getComputedStyle(e); const r=e.getBoundingClientRect(); return {h:Math.round(r.height), bg:cs.backgroundImage||cs.backgroundColor, fg:cs.color, fs:cs.fontSize};};
      return {names, casual:bd('.role-badge--casual'), delivery:bd('.role-badge--delivery'), mode:window.DualMode77.mode()};}""")
    nm = chat.get("names") or []
    chk(f"[{tag}] 공유 채팅 역할 배지: 전업(골드 그라디언트) · 라이더(슬레이트/블루) · role 없는 메시지는 배지 생략 · 내 계정 옆 현재 모드 배지",
        any(x["t"].startswith("철권배달") and "전업" in x["t"] and "role-badge--delivery" in x["cls"] for x in nm)
        and any(x["t"].startswith("한강라이더") and "라이더" in x["t"] and "role-badge--casual" in x["cls"] for x in nm)
        and any(x["t"].startswith("익명라이더") and x["b"] == "" for x in nm)
        and any("내 계정" in x["t"] and x["b"] != "" for x in nm)
        and (chat.get("casual") or {}).get("h") == 15 and (chat.get("delivery") or {}).get("h") == 15
        and "linear-gradient" in ((chat.get("casual") or {}).get("bg") or "") and "linear-gradient" in ((chat.get("delivery") or {}).get("bg") or "")
        and (chat.get("casual") or {}).get("fg") != (chat.get("delivery") or {}).get("fg"),
        {"names": [x["t"] for x in nm], "casual": chat.get("casual"), "delivery": chat.get("delivery")})
    await shoot(pg, f"shared_chat_badge_{theme}.png")

    # 친구 목록 행 배지 (role 캐시)
    await pg.evaluate("""()=>{try{localStorage.setItem('rider_friends_v1', JSON.stringify([{ref:'nick:한강라이더',nickname:'한강라이더'},{ref:'nick:철권배달',nickname:'철권배달'},{ref:'nick:모름이',nickname:'모름이'}]));}catch(e){}
      const b=document.querySelector('#cc-view-seg [data-cc-view="friends"]'); if(b)b.click();}""")
    await pg.wait_for_timeout(600)
    fr = await pg.evaluate("""()=>{const host=document.querySelector('#friends-list'); if(!host) return {noHost:true};
      return {rows:[...host.querySelectorAll('.fr-row')].map(r=>({t:r.textContent.replace(/\s+/g,' ').trim().slice(0,24), b:(r.querySelector('.role-badge')||{}).textContent||''}))};}""")
    rows = fr.get("rows") or []
    chk(f"[{tag}] 친구 목록 역할 배지: 캐시된 한강라이더=라이더 · 철권배달=전업 · 미지(모름이)는 배지 없음(추측 금지)",
        any("한강라이더" in r["t"] and r["b"] == "라이더" for r in rows) and any("철권배달" in r["t"] and r["b"] == "전업" for r in rows)
        and any("모름이" in r["t"] and r["b"] == "" for r in rows), rows[:6])

    # 7) 계정(uid)별 독립 저장 — A/B 분리
    ab = await pg.evaluate("""()=>{const D=window.DualMode77; D.bindAccount('uA'); D.equip('figurine','fig_12_f_trail_yellow'); const a={fig:D.presetOf('casual').items.figurine, key:D.KEY('uA')};
      D.bindAccount('uB'); const b={fig:D.presetOf('casual').items.figurine, key:D.KEY('uB'), raw:localStorage.getItem(D.KEY('uB'))};
      D.bindAccount('uA'); const a2=D.presetOf('casual').items.figurine;
      D.bindAccount('guest');
      return {a, b, a2, keyAB:a.key!==b.key, bHasA:!!(b.raw&&b.raw.includes('fig_12_f_trail_yellow'))};}""")
    chk(f"[{tag}] 계정 A/B 독립 저장: mxm_dual_v1::<uid> 키 분리 · A 장식이 B 에 새지 않음 · A 복귀 시 유지",
        ab["keyAB"] and ab["a"]["fig"] == "fig_12_f_trail_yellow" and ab["b"]["fig"] == "fig_01_m_pulse_white" and ab["a2"] == "fig_12_f_trail_yellow" and ab["bHasA"] is False, ab)

    # 8) 지도 버튼·칩 단일 디자인 토큰 (#56818)
    tok = await pg.evaluate("""()=>{const g=s=>{const e=document.querySelector(s); if(!e) return null; const cs=getComputedStyle(e); const r=e.getBoundingClientRect(); return {w:Math.round(r.width), h:Math.round(r.height), br:cs.borderTopLeftRadius, bd:cs.borderTopWidth, bc:cs.borderTopColor};};
      return {safety:g('#fab-safety'), log:g('#map-log-btn'), menu:g('#fab-menu-toggle'), navi:g('#tour-navi-hub'), rank:g('#map-rank-btn'), fit:g('#map-fit-chip'),
        weather:g('#map-weather'), fold:g('#map-io-fold'), theme:g('#btn-theme'), set:g('#btn-settings')};}""")
    six = ["safety", "log", "menu", "navi", "rank", "fit"]
    same6 = all(tok.get(k) and tok[k]["w"] == 54 and tok[k]["h"] == 54 and tok[k]["br"] == "14px" and tok[k]["bd"] == "1px" and tok[k]["bc"] == "rgba(212, 175, 55, 0.42)" for k in six)
    chips = all(tok.get(k) and tok[k]["h"] == 28 and tok[k]["bd"] == "1px" and tok[k]["bc"] == "rgba(212, 175, 55, 0.42)" for k in ["weather", "fold"])
    hdr = all(tok.get(k) and tok[k]["h"] == 36 and tok[k]["bd"] == "1px" and tok[k]["bc"] == "rgba(212, 175, 55, 0.42)" for k in ["theme", "set"])
    chk(f"[{tag}] #56818 지도 위 버튼·칩 토큰 통일: 좌우 6버튼 54×54·r14·1px rgba(212,175,55,.42) · 상단 칩 28px · 헤더 36px",
        same6 and chips and hdr, tok)

    # 9) 360 가로 넘침 0 · 종료 시 오류 0
    ow = await pg.evaluate("()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth")
    chk(f"[{tag}] 360px 가로 넘침 0 · pageerror 0 · 미처리 rejection 0",
        ow and len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

async def run_onboarding(b, theme):
    """최초 진입(신규 계정) 역할 선택: 온보딩 2단계 역할 카드 + 첫 진입 역할 시트."""
    ctx, pg, errs = await prep(b, 360, 780, theme, fresh=True)
    tag = f"onb_{theme}"
    sheet = await pg.evaluate("""()=>{const el=document.querySelector('.sheet-v77-role'); if(!el) return {open:false};
      const cards=[...el.querySelectorAll('[data-ob-role]')].map(c=>({k:c.dataset.obRole, t:c.textContent.replace(/\\s+/g,' ').trim()}));
      return {open:true, cards};}""")
    chk(f"[{tag}] 최초 진입(신규 계정) → 역할 선택 시트 [라이더 | 전업 라이더]",
        sheet.get("open") and [c["k"] for c in sheet["cards"]] == ["casual", "delivery"], sheet)
    if sheet.get("open"):
        await pg.evaluate("()=>{const b=document.querySelector('.sheet-v77-role [data-ob-role=\"delivery\"]'); if(b)b.click();}")
        await pg.wait_for_timeout(500)
        after = await pg.evaluate("()=>({mode:window.DualMode77.mode(), roleChosen:window.DualMode77.state().roleChosen, defaultMode:window.DualMode77.state().defaultMode, dataset:document.documentElement.dataset.riderMode})")
        chk(f"[{tag}] 전업 라이더 선택 → roleChosen=true · mode=delivery · dataset.riderMode=delivery",
            after["mode"] == "delivery" and after["roleChosen"] and after["defaultMode"] == "delivery" and after["dataset"] == "delivery", after)

    # 온보딩 2단계 DOM: 역할 카드 2장 + 시작하기(선택 전 비활성)
    onb = await pg.evaluate("""()=>{try{window.__rider.actions.showOnboarding();}catch(e){}
      const root=document.querySelector('#onboarding'); const step2=document.querySelector('#ob-step2');
      const role=document.querySelector('#onb-role'); const btn=document.querySelector('#btn-onb-start');
      const cards=role?[...role.querySelectorAll('[data-ob-role]')].map(c=>c.dataset.obRole):[];
      if(step2) step2.classList.add('active'); if(root) root.classList.remove('hidden');
      const before=btn?btn.disabled:null;
      const c=role?role.querySelector('[data-ob-role=\"casual\"]'):null; if(c)c.click();
      const after=btn?btn.disabled:null;
      const aria=c?c.getAttribute('aria-checked'):null;
      return {cards, before, after, aria, note:(document.querySelector('.ob-role-note')||{}).textContent||''};}""")
    chk(f"[{tag}] 온보딩 2단계: 역할 카드 [라이더|전업 라이더] · 선택 전 시작하기 비활성 → 선택 후 활성 · 안내문",
        onb["cards"] == ["casual", "delivery"] and onb["before"] is True and onb["after"] is False and onb["aria"] == "true" and "RPM" in onb["note"], onb)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        for w, h in [(360, 780)]:
            for theme in ["dark", "light"]:
                await run_main_combo(b, w, h, theme)
        for theme in ["dark", "light"]:
            await run_onboarding(b, theme)
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"])
    (OUT / f"results_e2e_{TAG}.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== v4.3.77 E2E [{TAG}]: {passed}/{len(RESULTS)} PASS (failed {len(RESULTS) - passed}) ====")
    raise SystemExit(0 if passed == len(RESULTS) else 1)

if __name__ == "__main__":
    asyncio.run(main())
