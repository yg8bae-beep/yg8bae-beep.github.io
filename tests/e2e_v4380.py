#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.80 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)

  듀얼 모드(라이더 / 전업 라이더) · 게임 로비형 장착창 · 아이템샵 통일 규격 · 공유 채팅 역할 배지 ·
  라이더 모드 수익 전면 숨김 · 계정(uid)별 독립 저장 · 장착 즉시 지도 2.5D 반영(0ms) · 지도 버튼 토큰 통일
  캡처(360×780 다크/라이트): rider_shop · pro_equip · shared_chat_badge · rider_no_earnings
"""
import asyncio, functools, http.server, json, os, socketserver, threading, time
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
TAG = os.environ.get("E2E_TAG", "source")
OUT = Path("/workspace/scratch/v4380")
OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8880"))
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

def shot_gap(png_bytes, lx, rx, ty, by, scale=2):
    """스크린샷에서 두 슬롯 사이 간격(lx..rx) 안의 밝은 스프라이트 픽셀을 찾아 좌/우 여유(css px)를 잰다."""
    import io
    import numpy as np
    from PIL import Image
    im = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    a = np.array(im).astype(int)
    x0, x1 = int(round(lx * scale)), int(round(rx * scale))
    y0, y1 = int(round(ty * scale)), int(round(by * scale))
    reg = a[y0:y1, x0:x1].mean(-1)
    ys, xs = np.where(reg > 140)
    if len(xs) == 0:
        return None
    return {"left": round(float(xs.min()) / scale, 1), "right": round(float((x1 - x0 - 1) - xs.max()) / scale, 1)}

def no_yellow_warn(html):
    return ("#fff3cd" not in html) and ("#ffe58a" not in html)

async def run_main_combo(b, w, h, theme):
    tag = f"{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    v = await pg.evaluate("()=>window.__rider.getState().version")
    chk(f"[{tag}] boot v4.3.80 · pageerror 0", v == "4.3.80" and len(errs) == 0, f"{v} errs={errs[:1]}")
    swv = await pg.evaluate("()=>fetch('./sw.js').then(r=>r.text()).then(t=>(t.match(/maximum-rider-shell-v\\d+/)||[])[0]||'')")
    chk(f"[{tag}] sw.js cache v105 · dual-mode-77.js SHELL 등록",
        swv == "maximum-rider-shell-v105" and await pg.evaluate("()=>fetch('./sw.js').then(r=>r.text()).then(t=>t.includes('./js/dual-mode-77.js'))"), swv)

    # 0-a) v4.3.78: 웹/APK 버전 분리 표시 · 진단 헤더 · APK 업데이트 필요 배너
    ver = await pg.evaluate("""async()=>{const A=window.__rider.actions;
      try{A.switchScreen('settings');}catch(e){}
      await new Promise(r=>setTimeout(r,350));
      const small=(document.querySelector('#app-info-head small')||{}).textContent||'';
      try{A.switchScreen('map');}catch(e){}
      const ap=window.__mxmApk?{label:window.__mxmApk.label(),needs:window.__mxmApk.needsUpdate(),url:window.__mxmApk.url}:null;
      return {small, ap};}""")
    chk(f"[{tag}] v4.3.78 설정 앱 정보: '웹 v4.3.80 (85) · APK 웹 전용' 분리 표시 · 웹(브라우저)에선 APK 배너 없음",
        ("웹 v4.3.80 (85)" in (ver.get("small") or "")) and ("APK 웹 전용" in (ver.get("small") or ""))
        and ver.get("ap", {}).get("label") == "웹 전용" and ver.get("ap", {}).get("needs") is False
        and await pg.evaluate("()=>!document.getElementById('apk-update-banner')"), ver)
    diagv = await pg.evaluate("""()=>{const A=window.__rider.actions; let txt='';
      try{A.switchScreen('settings');}catch(e){}
      return new Promise(async (res)=>{await new Promise(r=>setTimeout(r,250));
        const b=document.querySelector('#st-diag-log'); if(b) b.click();
        await new Promise(r=>setTimeout(r,350));
        txt=(document.querySelector('.sheet-body, .sheet')||{}).textContent||'';
                const k=txt.indexOf('웹 v4.3.80 (85)'); const head=k>=0?txt.slice(k, k+34):'';
        res({head:head, hasWeb:k>=0, hasApkNone:txt.includes('APK none')});});}""")
    chk(f"[{tag}] v4.3.78 진단 로그 헤더: '웹 v4.3.80 (85) · APK none' 웹/APK 분리 표기",
        diagv.get("hasWeb") and diagv.get("hasApkNone"), diagv)
    await close_all_sheets(pg)
    banner = await pg.evaluate("""async()=>{const out={};
      /* ① 구 APK 83 설치 상태(웹 4.3.80) → 배너 표시 · 탭 → 4.3.80 APK 링크 */
      window.AndroidRider={getNativeVersion:()=>"4.3.78", getNativeBuild:()=>83, openExternalUrl:(u)=>{window.__opened=u; return true;}};
      out.need82=window.__mxmApk.needsUpdate(); out.lbl82=window.__mxmApk.label();
      const old=document.getElementById('apk-update-banner'); if(old) old.remove();
      window.__mxmApk.init(); await new Promise(r=>setTimeout(r,60));
      const b=document.getElementById('apk-update-banner');
      out.shown=!!b; out.txt=b?b.textContent.replace(/\s+/g,' ').trim():''; out.role=b?b.getAttribute('role'):'';
      if(b){b.click(); await new Promise(r=>setTimeout(r,40));}
      out.opened=window.__opened||''; if(b) b.remove();
      /* ② 최신 APK 84 → 배너 없음 */
      window.AndroidRider={getNativeVersion:()=>"4.3.80", getNativeBuild:()=>85, openExternalUrl:()=>true};
      out.need83=window.__mxmApk.needsUpdate(); window.__mxmApk.init(); await new Promise(r=>setTimeout(r,40));
      out.shown83=!!document.getElementById('apk-update-banner');
      /* ③ getNativeBuild 없는 구브릿지(getVersion 만) → 버전 문자열 비교로 감지 */
      window.AndroidRider={getVersion:()=>"4.3.78-native"};
      out.needLegacy=window.__mxmApk.needsUpdate(); out.lblLegacy=window.__mxmApk.label();
      try{delete window.AndroidRider;}catch(e){}
      return out;}""")
    chk(f"[{tag}] v4.3.80 APK 업데이트 배너: 설치본 83 < 웹 84 → '새 APK 업데이트가 필요해요 (현재 설치본 v4.3.78 (83) / 최신 v4.3.80 (85))' · 탭 → maximum-rider-v4.3.80.apk · 설치본 84 이면 배너 0 · 구브릿지(getVersion only)도 감지",
        banner.get("need82") is True and banner.get("lbl82") == "v4.3.78 (83)" and banner.get("shown") is True
        and "새 APK 업데이트가 필요해요" in (banner.get("txt") or "") and "v4.3.78 (83)" in (banner.get("txt") or "") and "v4.3.80 (85)" in (banner.get("txt") or "")
        and banner.get("role") == "button" and banner.get("opened") == "https://yg8bae-beep.github.io/rider/maximum-rider-v4.3.80.apk"
        and banner.get("need83") is False and banner.get("shown83") is False
        and banner.get("needLegacy") is True and banner.get("lblLegacy") == "v4.3.78 (build 미상)", banner)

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

    # 3-a) v4.3.78: 장착창 하단 좌우 슬롯(수트/자켓 · 칭호·테두리) ±8px 간격 여유 — 중앙 2.5D 아바타 모서리와 겹침 0
    gap = await pg.evaluate("""()=>{const root=document.querySelector('.v77-equip');
      const rr=(e)=>{const b=e.getBoundingClientRect(); return {x:Math.round(b.x),y:Math.round(b.y),r:Math.round(b.right),b:Math.round(b.bottom),w:Math.round(b.width),h:Math.round(b.height)};};
      const sl={}; root.querySelectorAll('.v77-slot').forEach(s=>{sl[s.dataset.v77Slot]=rr(s);});
      const hero=root.querySelector('.v77-hero'); const hb=root.querySelector('.v77-hero-btn');
      return {outfit:sl.outfit, deco:sl.deco, bike:sl.bike, box:sl.box, hero:rr(hero), kind:hb.dataset.heroKind};}""")
    shot_png = await pg.screenshot()
    gaps = shot_gap(shot_png, gap["outfit"]["r"], gap["deco"]["x"], gap["outfit"]["y"], gap["outfit"]["b"], scale=2)
    chk(f"[{tag}] v4.3.78 장착창 간격: 하단 슬롯(수트/자켓·칭호/테두리) ±8px 바깥 이동(24/238) · 중앙 2.5D 아바타(150px)와 실제 픽셀 여유 좌우 ≥8px",
        gap["outfit"]["x"] == 24 and gap["outfit"]["r"] == 122 and gap["deco"]["x"] == 238 and gap["deco"]["r"] == 336
        and gap["hero"]["w"] == 150 and gaps is not None and gaps["left"] >= 8 and gaps["right"] >= 8,
        {"gaps": gaps, "outfit": gap["outfit"], "deco": gap["deco"], "hero": gap["hero"]})
    await close_all_sheets(pg)

    # 3-b) v4.3.78: 아이템 적용(1) — 아이템샵 카드 장착 → 프리셋 저장 → 장착창 중앙 2.5D 즉시 갱신
    shop_equip = await pg.evaluate("""async()=>{const D=window.DualMode77, A=window.__rider.actions;
      try{A.switchScreen('map');}catch(e){}
      try{window.ECON.openShop();}catch(e){}
      await new Promise(r=>setTimeout(r,450));
      const dg=document.querySelector('[data-v77-dgear]'); const shopCard=!!dg;
      let equipOk=false;
      if(dg){ dg.click(); await new Promise(r=>setTimeout(r,350)); }
      const it=D.presetOf('delivery').items;
      let cardBike=null;
      try{const c=[...document.querySelectorAll('[data-v77-dgear]')].map(x=>x.dataset.v77Dgear); cardBike=c[0]||null;}catch(e){}
      return {shopCard, cardBike, bike:it.bike, avatar:it.avatar, avatarSlot:it.avatarSlot};}""")
    chk(f"[{tag}] v4.3.78 아이템샵 전업 장비 카드 1탭 장착 → 프리셋 저장(avatar=set · avatarSlot) → 지도/장착창 반영",
        shop_equip.get("shopCard") and shop_equip.get("bike") == shop_equip.get("cardBike") and shop_equip.get("avatar") == "set" and shop_equip.get("avatarSlot") == "bike",
        shop_equip)
    await close_all_sheets(pg)
    await pg.evaluate("()=>{try{window.__riderTour.openEquipLobby();}catch(e){}}")
    await pg.wait_for_timeout(650)
    shop_lob = await pg.evaluate("""()=>{const root=document.querySelector('.v77-equip'); const hero=root.querySelector('.v77-hero'); const hb=root.querySelector('.v77-hero-btn');
      return {src:hero.getAttribute('src'), kind:hb.dataset.heroKind, base:window.__mxmAvatar.base(), want:(window.DualMode77.presetOf(window.DualMode77.mode()).items||{}).bike||''};}""")
    chk(f"[{tag}] v4.3.78 장착창 중앙 2.5D 즉시 갱신: 세트 hero = assets/map_avatars/<장착 바이크>_side.webp · data-hero-kind=set · 지도 base 동일",
        shop_lob.get("kind") == "set" and shop_lob.get("src") == ("assets/map_avatars/" + shop_lob.get("base") + "_side.webp") and shop_lob.get("base") == shop_lob.get("want"),
        shop_lob)
    await close_all_sheets(pg)

    # 3-c) v4.3.78: 아이템 적용(2) — fig_* 우선순위 버그 완치: 피규어가 있어도 바이크·배달통·헬멧·수트 교체가 지도에 즉시 반영
    prio = await pg.evaluate("""async()=>{const D=window.DualMode77, S=window.__rider.state, A=window.__rider.actions;
      D.forceMode('casual');
      try{A.switchScreen('map');}catch(e){}
      S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:6,heading:90,at:Date.now()}; S.driving=true;
      const out={};
      D.equip('figurine','fig_01_m_pulse_white'); D.refresh(); A.renderMapOverlays(); await new Promise(r=>setTimeout(r,250));
      out.figBase=window.__mxmAvatar.base();
      const seq=[['bike','bike_adventure_dual'],['box','box_black_alu_top'],['helmet','helmet_aero_fullface'],['outfit','suit_onepiece_racing'],['bike','bike_street_naked'],['figurine','fig_12_f_trail_yellow']];
      out.steps=[];
      for(const [slot,id] of seq){
        const r=D.equip(slot,id); D.refresh(); A.renderMapOverlays();
        await new Promise(r2=>setTimeout(r2,260));
        const mk=document.querySelector('.mk-rider-me .ava-25d');
        const img=mk?mk.querySelector('img'):null;
        out.steps.push({slot,id,ok:!!(r&&r.ok),avatar:D.presetOf('casual').items.avatar,aslot:D.presetOf('casual').items.avatarSlot,
          base:window.__mxmAvatar.base(), mkBase:mk?mk.dataset.avaBase:null, src:img?img.getAttribute('src'):null, preset:D.presetOf('casual').items[slot]});
      }
      /* 전업 모드: 스쿠터·배달통 교체 반영 */
      D.forceMode('delivery'); D.equip('figurine','fig_49_m_delivery_vet'); D.refresh(); A.renderMapOverlays(); await new Promise(r=>setTimeout(r,250));
      out.dFig=window.__mxmAvatar.base();
      const ds=[['bike','scooter_black_gold'],['box','box_carbon']]; out.dSteps=[];
      for(const [slot,id] of ds){ const r=D.equip(slot,id); D.refresh(); A.renderMapOverlays(); await new Promise(r2=>setTimeout(r2,260));
        out.dSteps.push({slot,id,base:window.__mxmAvatar.base(), avatar:D.presetOf('delivery').items.avatar}); }
      D.forceMode('casual'); S.driving=false;
      return out;}""")
    st = prio.get("steps") or []
    exp = ["bike_adventure_dual", "box_black_alu_top", "helmet_aero_fullface", "suit_onepiece_racing", "bike_street_naked", "fig_12_f_trail_yellow"]
    ok_steps = len(st) == 6 and all(s0.get("base") == e and s0.get("mkBase") == e and e in (s0.get("src") or "") for s0, e in zip(st, exp))
    ok_kinds = (st[0].get("avatar") == "set" and st[0].get("aslot") == "bike" and st[1].get("aslot") == "box" and st[2].get("aslot") == "helmet" and st[3].get("aslot") == "outfit"
                and st[5].get("avatar") == "fig")
    dst = prio.get("dSteps") or []
    ok_d = len(dst) == 2 and dst[0].get("base") == "scooter_black_gold" and dst[1].get("base") == "box_carbon"
    chk(f"[{tag}] v4.3.78 fig_* 고정 버그 완치: 피규어 장착 중에도 바이크→배달통→헬멧→수트→바이크 교체마다 마커 data-ava-base/img src 즉시 변경 · 피규어 재선택 시 fig 복귀 · 전업 스쿠터/배달통 반영",
        prio.get("figBase") == "fig_01_m_pulse_white" and ok_steps and ok_kinds and prio.get("dFig") == "fig_49_m_delivery_vet" and ok_d,
        {"figBase": prio.get("figBase"), "steps": [(x.get("slot"), x.get("base"), x.get("mkBase")) for x in st], "dSteps": [(x.get("slot"), x.get("base")) for x in dst]})

    # 3-d) v4.3.78: 장착창 슬롯 클릭 → 피커 → 교체 → '장착 완료 · 지도에 적용' 버튼 → 마커 즉시 반영
    ui = await pg.evaluate("""async()=>{const D=window.DualMode77, S=window.__rider.state, A=window.__rider.actions;
      D.equip('figurine','fig_01_m_pulse_white'); D.forceMode('casual');
      try{A.switchScreen('map');}catch(e){}
      S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:6,heading:90,at:Date.now()}; S.driving=true;
      try{A.renderMapOverlays();}catch(e){}
      await new Promise(r=>setTimeout(r,220));
      try{window.__riderTour.openEquipLobby();}catch(e){}
      await new Promise(r=>setTimeout(r,500));
      const slot=document.querySelector('.v77-slot[data-v77-slot="bike"]'); if(slot) slot.click();
      await new Promise(r=>setTimeout(r,450));
      const picks=[...document.querySelectorAll('.v77-picker [data-v77-pick]')].map(b=>b.dataset.v77Pick);
      const target=document.querySelector('.v77-picker [data-v77-pick="bike_classic_cafe"]'); if(target) target.click();
      await new Promise(r=>setTimeout(r,550));
      const hero=(document.querySelector('.v77-hero')||{}).getAttribute('src')||'';
      const rev0=D.rev();
      const done=document.querySelector('#v77-eq-done'); if(done) done.click();
      await new Promise(r=>setTimeout(r,450));
      const mk=document.querySelector('.mk-rider-me .ava-25d');
      const out={picks:picks.length, hasTarget:picks.indexOf('bike_classic_cafe')>=0, bike:D.presetOf('casual').items.bike, hero, base:window.__mxmAvatar.base(),
        revUp:D.rev()>rev0, mkBase:mk?mk.dataset.avaBase:null, driving:!!S.driving};
      /* 원복: 이후 v4.3.77 회귀 검사(전업 프리셋 fig_01 → fig_49)를 위해 프리셋을 기본값으로 되돌린다 */
      D.equip('bike','kit_touring_gt'); D.equip('figurine','fig_01_m_pulse_white');
      D.forceMode('delivery'); D.equip('bike','scooter_white'); D.equip('box','box_matte_black_100l'); D.equip('figurine','fig_01_m_pulse_white');
      D.refresh(); try{A.renderMapOverlays();}catch(e){}
      S.driving=false;
      await new Promise(r=>setTimeout(r,200));
      window.__rider.state.screen && null;
      return out;}""")
    chk(f"[{tag}] v4.3.78 장착창 UI: 슬롯 '바이크' 클릭 → 피커에서 bike_classic_cafe 선택 → 중앙 hero 즉시 교체 → '장착 완료 · 지도에 적용' → 마커 반영 · rev 증가",
        ui.get("picks", 0) > 0 and ui.get("hasTarget") and ui.get("bike") == "bike_classic_cafe"
        and "bike_classic_cafe_side.webp" in (ui.get("hero") or "") and ui.get("base") == "bike_classic_cafe"
        and ui.get("revUp") and ui.get("mkBase") == "bike_classic_cafe",
        ui)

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

    # ── v4.3.80: P0-2 · P1-1~4 · DELIVERY_FIG · AVATAR_FALLBACK ─────────────────────────────
    # 8-a) P1-1 장착창 피커 '장갑/부츠' 칸: 부츠는 boots, 장갑은 gloves 슬롯에 저장(이전엔 전부 gloves 덮어쓰기)
    boots = await pg.evaluate("""async()=>{const D=window.DualMode77, S=window.__rider.state, A=window.__rider.actions;
      D.forceMode('casual');
      try{A.switchScreen('map');}catch(e){}
      D.equip('gloves','glove_allseason_short'); D.equip('boots','boots_touring_highcut'); D.refresh();
      window.__riderTour.openEquipLobby(); await new Promise(r=>setTimeout(r,520));
      const slot=document.querySelector('.v77-slot[data-v77-slot="gloves"]'); if(slot) slot.click();
      await new Promise(r=>setTimeout(r,450));
      const picks=[...document.querySelectorAll('.v77-picker [data-v77-pick]')].map(b=>({id:b.dataset.v77Pick, slot:b.dataset.v77PickSlot}));
      const target=document.querySelector('.v77-picker [data-v77-pick="boots_touring_highcut"]');
      if(target) target.click();
      await new Promise(r=>setTimeout(r,560));
      const it=D.presetOf('casual').items;
      const out={picks:picks, boots:it.boots, gloves:it.gloves,
        bootPick:(picks.find(x=>x.id==='boots_touring_highcut')||{}).slot||'', glovePick:(picks.find(x=>x.id==='glove_half_finger_tour')||{}).slot||''};
      try{window.__riderOnSheetClose=null;document.querySelectorAll('.sheet-backdrop').forEach(e=>e.remove());document.body.classList.remove('sheet-open');}catch(e){}
      return out;}""")
    chk(f"[{tag}] v4.3.80 P1-1 장착창 피커 부츠→boots 슬롯: 후보 슬롯 boots/gloves 분리 · 부츠 선택 시 preset.boots 저장 · 장갑 값 유지",
        boots.get("bootPick") == "boots" and boots.get("glovePick") == "gloves"
        and boots.get("boots") == "boots_touring_highcut" and boots.get("gloves") == "glove_allseason_short", boots)
    await close_all_sheets(pg)

    # 8-b) P1-2 샵 '장착됨' = 실제 프리셋 기준(레거시 rider_touring_equipped_v1 무시) + 투어링 보조 슬롯 9종 저장·표시
    shop_p = await pg.evaluate("""async()=>{const D=window.DualMode77, A=window.__rider.actions;
      D.forceMode('casual');
      try{localStorage.setItem('rider_touring_equipped_v1::guest', JSON.stringify({bike:'bike_street_naked'}));}catch(e){}
      try{localStorage.removeItem('rider_touring_equipped_v1');}catch(e){}
      D.equip('bike','bike_touring_gt');
      const ex1={neck:D.equip('neck','neck_gaiter_touring'), bag:D.equip('bag','bag_tank_magnetic'), pants:D.equip('pants','pants_kevlar_denim'), eyewear:D.equip('eyewear','goggles_bubble_shield'), deco:D.equip('deco','deco_barend_mirror_chrome')};
      D.refresh();
      try{window.ECON.openShop();}catch(e){}
      await new Promise(r=>setTimeout(r,500));
      const host=document.querySelector('#econ-shop-host');
      const cards=[...host.querySelectorAll('[data-tour-pick]')].map(b=>({id:b.dataset.tourPick, on:b.getAttribute('aria-pressed'), txt:(b.querySelector('.v77-buy,.tsc-go')||{}).textContent||''}));
      const onIds=cards.filter(c=>c.on==='true').map(c=>c.id);
      const card=document.querySelector('#econ-shop-host [data-tour-pick="neck_warmer_classic_check"]'); if(card) card.click();
      await new Promise(r=>setTimeout(r,400));
      const it=D.presetOf('casual').items;
      const legacy=localStorage.getItem('rider_touring_equipped_v1::guest')||'';
      return {n:cards.length, onIds, bikeOn:(cards.find(c=>c.id==='bike_touring_gt')||{}).on, legBikeOn:(cards.find(c=>c.id==='bike_street_naked')||{}).on,
        exOk: Object.keys(ex1).every(k=>ex1[k]&&ex1[k].ok), extra:it.extra, neckNow:it.extra&&it.extra.neck, legacyHasNeck:legacy.includes('neck_warmer_classic_check'), legacyHasGaiter:legacy.includes('neck_gaiter_touring')};}""")
    on_ids = shop_p.get("onIds") or []
    chk(f"[{tag}] v4.3.80 P1-2 샵 장착됨=프리셋 기준(레거시 bike_street_naked 무시) · 보조 슬롯 9종(목4·가방2·하의·고글·장식) 저장·표시 · 레거시 키 미기록",
        shop_p.get("bikeOn") == "true" and shop_p.get("legBikeOn") == "false"
        and all(x in on_ids for x in ["neck_gaiter_touring", "bag_tank_magnetic", "pants_kevlar_denim", "goggles_bubble_shield", "deco_barend_mirror_chrome"])
        and shop_p.get("exOk") and (shop_p.get("extra") or {}).get("bag") == "bag_tank_magnetic" and (shop_p.get("extra") or {}).get("neck") == "neck_warmer_classic_check"
        and shop_p.get("legacyHasNeck") is False and shop_p.get("legacyHasGaiter") is False,
        {"onIds": on_ids, "extra": shop_p.get("extra"), "bikeOn": shop_p.get("bikeOn"), "legBikeOn": shop_p.get("legBikeOn")})
    await close_all_sheets(pg)
    await pg.evaluate("""()=>{const D=window.DualMode77; D.equip('neck',''); D.equip('bag',''); D.equip('pants',''); D.equip('eyewear',''); D.equip('deco',''); D.equip('bike','kit_touring_gt'); D.equip('gloves','glove_half_finger_tour'); D.refresh();}""")

    # 8-c) P0-2 로그인 mock 상태 ECON.equip → 서버 POST → DualMode 프리셋·dataset.econ*·지도 아바타 즉시 동기화
    signed = await pg.evaluate("""async()=>{const D=window.DualMode77, S=window.__rider.state, A=window.__rider.actions, E=window.ECON;
      const now=Date.now();
      const st={max:0,rpm:124850,inventory:[{itemId:'fig_12_f_trail_yellow',source:'purchase',acquiredAt:now},{itemId:'fig_49_m_delivery_vet',source:'purchase',acquiredAt:now},{itemId:'tt_dawn_first',source:'purchase',acquiredAt:now}],equipped:{border:'bd_classic',bubble:'bb_standard',title:'tt_rookie',skin:'sk_deepblack',badge:'',effect:'ef_none',figurine:'fig_01_m_pulse_white'},achievements:[],attendanceDays:1,streakDays:0,reviews:0,safekm:0,xp:0,level:1,levelTitle:'',totalKm:0,statusText:'',ledger:[]};
      const calls=[];
      S.riderAuth={isSignedIn:()=>true,uid:'u_e2e_4379',api:async(path,opts)=>{calls.push({path:path,method:(opts&&opts.method)||'GET',body:(opts&&opts.body)||null});
        if(path==='/econ/equip'){const b=(opts&&opts.body)||{}; st.equipped={...st.equipped,[b.slot]:b.itemId}; return {ok:true,state:JSON.parse(JSON.stringify(st))};}
        return {ok:true,state:JSON.parse(JSON.stringify(st))};}};
      E.applyServerState(JSON.parse(JSON.stringify(st)));
      D.bindAccount('u_e2e_4379'); D.forceMode('casual');
      try{A.switchScreen('map');}catch(e){}
      S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:6,heading:90,at:Date.now()}; S.driving=true;
      D.equip('figurine','fig_12_f_trail_yellow'); D.refresh(); A.renderMapOverlays();
      await new Promise(r=>setTimeout(r,260));
      const before={preset:D.presetOf('casual').items.figurine, base:window.__mxmAvatar.base(), dataset:document.documentElement.dataset.econFigurine};
      const r=await E.actions.econEquip('figurine','fig_49_m_delivery_vet');
      D.refresh(); A.renderMapOverlays();
      await new Promise(r2=>setTimeout(r2,320));
      const mk=document.querySelector('.mk-rider-me .ava-25d');
      const after={ok:!!(r&&r.ok), preset:D.presetOf('casual').items.figurine, avatar:D.presetOf('casual').items.avatar, base:window.__mxmAvatar.base(),
        dataset:document.documentElement.dataset.econFigurine, mkBase:mk?mk.dataset.avaBase:null, mkSrc:mk&&mk.querySelector('img')?mk.querySelector('img').getAttribute('src'):null,
        ecEq:E.getState().equipped.figurine, post:calls.filter(c=>c.path==='/econ/equip').length, serverEq:calls.filter(c=>c.path==='/econ/equip').map(c=>c.body&&c.body.itemId)};
      /* 로그인 mock 해제 · 게스트 복귀 */
      S.riderAuth=null; S.driving=false; D.bindAccount('guest'); try{E.reloadAccount();}catch(e){}
      D.forceMode('casual'); D.refresh();
      return {before:before, after:after};}""")
    sb = signed.get("before") or {}; sa = signed.get("after") or {}
    chk(f"[{tag}] v4.3.80 P0-2 로그인 mock ECON.equip(figurine) → POST /econ/equip → DualMode 프리셋·avatar·dataset.econFigurine·지도 마커 즉시 동기화",
        sb.get("preset") == "fig_12_f_trail_yellow" and sb.get("base") == "fig_12_f_trail_yellow"
        and sa.get("ok") and sa.get("post") == 1 and sa.get("preset") == "fig_49_m_delivery_vet" and sa.get("avatar") == "fig"
        and sa.get("base") == "fig_49_m_delivery_vet" and sa.get("dataset") == "fig_49_m_delivery_vet"
        and sa.get("mkBase") == "fig_49_m_delivery_vet" and "fig_49_m_delivery_vet" in (sa.get("mkSrc") or "")
        and sa.get("ecEq") == "fig_49_m_delivery_vet", signed)

    # 8-d) P1-3 모드 전환 setMode → ECON.equipped(칭호·테두리) + dataset.econ* 즉시 새 모드 프리셋으로 전환
    modesync = await pg.evaluate("""async()=>{const D=window.DualMode77, T=window.__riderTour, E=window.ECON, S=window.__rider.state;
      S.driving=false; D.forceMode('casual');
      D.equip('title','tt_rookie','casual'); D.equip('border','bd_silver','casual'); D.equip('effect','ef_none','casual');
      D.equip('title','tt_dawn_first','delivery'); D.equip('border','bd_classic','delivery');
      E.applyModePreset('casual');
      const c0={mode:D.mode(), title:E.getState().equipped.title, border:E.getState().equipped.border, dTitle:document.documentElement.dataset.econTitle, dBorder:document.documentElement.dataset.econBorder};
      T.setMode('delivery');
      const c1={mode:D.mode(), title:E.getState().equipped.title, border:E.getState().equipped.border, dTitle:document.documentElement.dataset.econTitle, dBorder:document.documentElement.dataset.econBorder,
        fig:E.getState().equipped.figurine, presetFig:D.presetOf('delivery').items.figurine};
      T.setMode('casual');
      const c2={mode:D.mode(), title:E.getState().equipped.title, border:E.getState().equipped.border, dTitle:document.documentElement.dataset.econTitle, dBorder:document.documentElement.dataset.econBorder};
      return {c0:c0, c1:c1, c2:c2};}""")
    m0 = modesync.get("c0") or {}; m1 = modesync.get("c1") or {}; m2 = modesync.get("c2") or {}
    chk(f"[{tag}] v4.3.80 P1-3 setMode 시 ECON.equipped 전환: 라이더(tt_rookie·bd_silver) ↔ 전업(tt_dawn_first·bd_classic) + dataset.econTitle/econBorder 즉시 일치",
        m0.get("title") == "tt_rookie" and m0.get("border") == "bd_silver" and m0.get("dTitle") == "tt_rookie" and m0.get("dBorder") == "bd_silver"
        and m1.get("mode") == "delivery" and m1.get("title") == "tt_dawn_first" and m1.get("border") == "bd_classic" and m1.get("dTitle") == "tt_dawn_first" and m1.get("dBorder") == "bd_classic"
        and m1.get("fig") == m1.get("presetFig")
        and m2.get("mode") == "casual" and m2.get("title") == "tt_rookie" and m2.get("border") == "bd_silver" and m2.get("dTitle") == "tt_rookie", modesync)
    await pg.evaluate("""()=>{const D=window.DualMode77; D.equip('title','tt_rookie','delivery'); D.equip('border','bd_classic','casual'); D.equip('border','bd_classic','delivery'); D.forceMode('casual'); D.refresh();}""")

    # 8-e) 누락 스프라이트 4종 폴백 + 유령 키 kit_cafe_starter 정리 + 장갑 장착 시 바이크 세트 유지
    fb = await pg.evaluate("""()=>{const D=window.DualMode77, T=window.__riderTour, H=window.__mxmAvatar.headTable;
      D.forceMode('casual');
      D.equip('bike','bike_street_naked'); D.equip('gloves','glove_long_racing'); D.refresh();
      const f=T.AVATAR_FALLBACK||{};
      const four=['glove_long_racing','glove_half_finger_tour','glove_allseason_short','boots_touring_highcut'].map(k=>[k, f[k]||'', H[f[k]]?1:0]);
      const out={ghost:Object.prototype.hasOwnProperty.call(f,'kit_cafe_starter'), four:four, base:window.__mxmAvatar.base(), aslot:D.presetOf('casual').items.avatarSlot};
      D.equip('bike','kit_touring_gt'); D.equip('gloves','glove_half_finger_tour'); D.refresh();
      return out;}""")
    four = fb.get("four") or []
    chk(f"[{tag}] v4.3.80 AVATAR_FALLBACK: 유령 키 kit_cafe_starter 제거 · 장갑3·부츠1 폴백 = 실존 세트 · 장갑 장착 시 폴백 세트가 아니라 장착 바이크(bike_street_naked) 유지",
        fb.get("ghost") is False and len(four) == 4 and all(x[1] != "" and x[2] == 1 for x in four)
        and fb.get("aslot") == "gloves" and fb.get("base") == "bike_street_naked", fb)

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

    # v4.3.80: DELIVERY_FIG(fig_49) 기본값 안전화 — 미보유 신규 상태에서도 전업 기본 피규어가 fig_01 로 강등되지 않는다
    df = await pg.evaluate("""()=>{const D=window.DualMode77; D.forceMode('delivery');
      const before=D.presetOf('delivery').items.figurine;
      const r=D.equip('bike','scooter_black_gold');
      const after=D.presetOf('delivery').items.figurine;
      return {before:before, after:after, ok:!!(r&&r.ok), owned:(window.ECON.getState().ownedItems||[]).indexOf('fig_49_m_delivery_vet')>=0};}""")
    chk(f"[{tag}] v4.3.80 DELIVERY_FIG 안전화: 전업 기본 피규어 fig_49 유지(미보유 상태에서도 fig_01 강등 0) · 결제/보유 규칙 불변(owned=false)",
        df.get("before") == "fig_49_m_delivery_vet" and df.get("after") == "fig_49_m_delivery_vet" and df.get("ok") and df.get("owned") is False, df)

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

async def run_guest_preempt(b, theme):
    """v4.3.80 P1-4: 인증 세션이 남아 있으면 부팅 직후 guest 가 레거시 소유권을 선점하지 않고, 실제 uid 확정 후 승계한다."""
    tag = f"preempt_{theme}"
    ctx = await b.new_context(viewport={"width": 360, "height": 780}, device_scale_factor=2, has_touch=True, is_mobile=True,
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
    init = """try{
      localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_preempt',name:'배부장',bike:'',photo:''}));
      localStorage.setItem('rider_settings_v2', JSON.stringify({uiSound:false,signatureSoundOn:false,devNoteSeen:1,theme:'dark',goalAmount:150000,goalCount:15,handSide:'left',heatmapOn:false}));
      localStorage.setItem('rider_econ_v1', JSON.stringify({v:1,max:0,rpm:77777,inventory:{},equipped:{border:'bd_classic',bubble:'bb_standard',title:'tt_rookie',skin:'sk_deepblack',badge:'',effect:'ef_none',figurine:'fig_01_m_pulse_white'},attendance:{days:[],lastDay:''},ledger:[]}));
      localStorage.setItem('mr_mode_garage_v1', JSON.stringify({mode:'casual',presets:{hobby:{id:'hobby',label:'취미용',items:{bike:'bike_street_naked'}}}}));
      localStorage.setItem('rider_touring_equipped_v1', JSON.stringify({bike:'bike_street_naked'}));
      localStorage.setItem('rider_auth_session_v1', JSON.stringify({token:'tok_e2e_4379', uid:'u_auth_4379', nickname:'배부장', expiresAt: Date.now()+3600000}));
    }catch(e){}"""
    await pg.add_init_script(init)
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=20000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=25000)
    await pg.wait_for_timeout(900)
    res = await pg.evaluate("""()=>{const o=localStorage.getItem('mxm_legacy_owner_v1')||''; const du=JSON.parse(localStorage.getItem('mxm_dual_v1::u_auth_4379')||'null'); const dg=JSON.parse(localStorage.getItem('mxm_dual_v1::guest')||'null');
      return {owner:o, uid:DualMode77.uid(), mode:DualMode77.mode(), uLegacy:!!(du&&du.legacyImported), uBike:du&&du.presets&&du.presets.casual&&du.presets.casual.items?du.presets.casual.items.bike:'',
        gLegacy:!!(dg&&dg.legacyImported), gKey:!!dg, uEcon:!!localStorage.getItem('rider_econ_v1::u_auth_4379'),
        auth:(window.__rider&&window.__rider.state&&window.__rider.state.riderAuth&&typeof window.__rider.state.riderAuth.isSignedIn==='function')?window.__rider.state.riderAuth.isSignedIn():null};}""")
    chk(f"[{tag}] v4.3.80 P1-4 guest 선점 0건: 인증 세션 존재 시 LEGACY_OWNER !== guest · 실제 uid(u_auth_4379)가 승계 · 프리셋 bike_street_naked 보존 · guest legacyImported=false",
        res.get("owner") != "guest" and res.get("owner") == "u_auth_4379" and res.get("uLegacy") is True and res.get("uBike") == "bike_street_naked"
        and res.get("gLegacy") is False and res.get("uEcon") is True, res)
    await ctx.close()


# ═══════════════════════════════════════════════════════════════════════════════════════════════
# v4.3.80 — 수락/픽업 분리 · 5,350원 순간 튐 차단 · 요약→목록 역방향 20초 매칭 · 닫기 버튼/시간 컴팩트
# ═══════════════════════════════════════════════════════════════════════════════════════════════
async def run_v4380_counters(b, theme):
    tag = f"v4380_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme)
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\\\"map\\\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(400)
    # ── A) 4대 카운터 정의 + 현재 수행(픽업) 증감 + 수락 하한 보정 없음 ──
    res = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
      const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
      const ev=(id,stage)=>window.__riderNative.onNativeResumeSync(null,{v:4380,enabled:true,connected:true,live:null,events:[{id:id,at:now+1,pkg:'com.woowahan.bros',app:'배민',stage:stage,stageLabel:stage,price:0,summary:stage,todayCount:-1,todayAmount:-1,src:'test '+stage}],logs:[]});
      const st=()=>window.__rider.getState().stages;
      // 깨끗한 오늘 상태
      S.ledger.deliveries=[]; S.ledger.missions=[]; S.ledger.inflight=null; S.ledger.offerAcceptClean80=true; S.accessToday=null;
      const live1={v:4380,day:'20261225',pkg:'com.woowahan.bros',app:'배민',accept:3,progress:17,done:21,cancel:1,reject:2,amount:86000,todayCount:21,todayAmount:86000,todayEarnings:86000,earningsSource:'baemin_access_today',earningsAt:now,screenCount:21,coupangTodayEarnings:0,coupangTodayCount:0,coupangFee:0,coupangBonus:0,coupangAt:now,at:now};
      window.__riderNative.onAccessibilityState(live1); await wait(120);
      const a=st();
      ev('e80_a1','accept'); await wait(40); ev('e80_a2','accept'); await wait(60);
      const b1=st();
      ev('e80_c1','cancel'); await wait(60);
      const c1=st();
      // 완료 1건 늘어남 (마이페이지 화면 21→22 · 86,000→91,350) → 수행 중 1 감소
      const live2={...live1, screenCount:22, done:22, todayCount:22, todayEarnings:91350, amount:91350, todayAmount:91350, at:now+200};
      window.__riderNative.onAccessibilityState(live2); await wait(120);
      const d1=st();
      // ② live.todayEarnings=-1 순간 미확인에도 오늘 화면 요약(91,350) 유지 — 건별 합산 폴백 0
      window.__riderNative.onAccessibilityState({...live2, todayEarnings:-1, screenCount:-1, amount:0, todayCount:-1, todayAmount:-1, at:now+300}); await wait(120);
      const totMiss=window.__rider.getState().goal.total;
      // ③ itemized 중복 가산 3중 차단
      const it=(id,extra)=>window.__riderNative.onNativeResumeSync(null,{v:4380,enabled:true,connected:true,live:null,events:[Object.assign({id:id,at:now+400,pkg:'com.woowahan.bros',app:'배민',stage:'done',stageLabel:'완료',price:5350,summary:'건별 완료 · 5,350원',itemized:true,dateKey:'2026-12-25',timeText:'22:11',src:'샤크로플, 5,350원'},extra||{})],logs:[]});
      it('it80_1',{at:now+400}); await wait(50); it('it80_2',{at:now+400}); await wait(50);
      it('it80_3',{at:now+500,rowKey:'배민|20261225|sig_x|5350',timeText:'22:15'}); await wait(50);
      it('it80_4',{at:now+600,rowKey:'배민|20261225|sig_x|5350',timeText:'22:12'}); await wait(80);
      const items=S.ledger.deliveries.filter(d=>d.itemized).length;
      const totAfterItems=window.__rider.getState().goal.total;
      const inflight={...(S.ledger.inflight||{})};
      return {a,b1,c1,d1, totMiss, items, totAfterItems, inflight,
        itemKeys:S.ledger.deliveries.filter(d=>d.itemized).map(d=>String(d.itemTimeKey||'')+'/'+String(d.itemRowKey||''))};}
    """)
    a = res.get("a") or {}; b1 = res.get("b1") or {}; c1 = res.get("c1") or {}; d1 = res.get("d1") or {}
    chk(f"[{tag}] v4.3.80 카운터 분리 A: live accept=3·done=21 → 수락 3(하한 보정 21 금지) · 픽업 0(진행 17은 누적이라 미사용) · 완료 21 · 거절 3(취소 1+배차거절 2)",
        a.get("accept") == 3 and a.get("done") == 21 and a.get("progress") == 0 and a.get("cancel") == 1 and a.get("reject") == 2 and a.get("rejected") == 3,
        {"stages": a})
    chk(f"[{tag}] v4.3.80 카운터 B: 수락 화면 이벤트 2건 → 픽업(현재 수행 중) 2 · 수락 = max(ledger 2, live 3) = 3 누적 유지",
        b1.get("progress") == 2 and b1.get("accept") == 3 and b1.get("rejected") == 3, {"stages": b1})
    chk(f"[{tag}] v4.3.80 카운터 C: 수락 후 취소 1건 → 픽업 1 감소(1) · 거절 = 취소(1)+거절(2) = 3 불변",
        c1.get("progress") == 1 and c1.get("cancel") == 1 and c1.get("rejected") == 3, {"stages": c1})
    chk(f"[{tag}] v4.3.80 카운터 D: 완료 21→22건(화면) → 픽업 1→0 (완료 시 감소) · 완료 22 · 거절 3 유지",
        d1.get("progress") == 0 and d1.get("done") == 22 and d1.get("rejected") == 3, {"stages": d1, "inflight": res.get("inflight")})
    chk(f"[{tag}] v4.3.80 튐 차단 ①: live.todayEarnings=-1 순간에도 오늘 화면 요약(91,350원) 유지 — 건별 합산 폴백 0",
        res.get("totMiss") == 91350, res.get("totMiss"))
    chk(f"[{tag}] v4.3.80 튐 차단 ②: 동일 주문·시각·금액 itemized 4건(완전 동일 2 + 같은 rowKey 2) → 2건만 기록(itemTimeKey·rowKey 중복 차단) · 화면 권위 합계 91,350원 불변",
        res.get("items") == 2 and res.get("totAfterItems") == 91350, {"items": res.get("items"), "total": res.get("totAfterItems"), "keys": res.get("itemKeys")})

    # ── B) 표시(맵 단계 바·장부·설정·플로팅 상태 JSON): 수락/픽업/완료/거절 4개만 ──
    disp = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
      const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
      window.__ovCap=null; S.native=Object.assign(S.native||{},{updateOverlayState:(j)=>{window.__ovCap=j;},updateOverlay:()=>{}});
      S.ledger.inflight={day:window.__rider.getState().today.date,n:2,doneSeen:22};
      const live={v:4380,day:'20261225',pkg:'com.woowahan.bros',app:'배민',accept:5,progress:20,done:21,cancel:2,reject:1,amount:86000,todayCount:21,todayAmount:86000,todayEarnings:86000,earningsSource:'baemin_access_today',earningsAt:now,screenCount:21,coupangTodayEarnings:0,coupangTodayCount:0,coupangFee:0,coupangBonus:0,coupangAt:now,at:now};
      window.__riderNative.onAccessibilityState(live); await wait(80);
      // syncInflightDone 으로 n 이 줄었을 수 있음(22=22 → 델타 0) → n 유지 확인 후 다시 고정
      const keep=S.ledger.inflight.n;
      try{A.renderMapOverlays();}catch(e){}
      await wait(150);
      const q=(s)=>document.querySelector(s);
      const txt=(s)=>{const e=q(s); return e?e.innerText.replace(/\s+/g,' ').trim():null;};
      const out={keep, accept:txt('#map-stage-accept'), progress:txt('#map-stage-progress'), done:txt('#map-stage-done'), reject:txt('#map-stage-reject'),
        cancelChip:!!q('#map-stage-cancel'), fixChip:!!q('#map-stage-fix-chip'),
        barTxt:txt('#map-stage-bar'), aria:q('#map-stage-bar')?q('#map-stage-bar').getAttribute('aria-label'):null};
      // 장부 단계 바
      try{A.switchScreen('drive');}catch(e){}
      await wait(250);
      try{A.renderLedger();}catch(e){}
      await wait(200);
      out.lgAccept=(q('#lg-st-accept')||{}).textContent; out.lgProg=(q('#lg-st-progress')||{}).textContent; out.lgDone=(q('#lg-st-done')||{}).textContent; out.lgCancel=(q('#lg-st-cancel')||{}).textContent;
      out.lgCancelLbl=((q('#lg-stage-bar .lg-st.s-cancel')||{}).innerText||'').replace(/\s+/g,' ').trim();
      out.lgStages=(q('#lg-stage-bar')||{}).dataset?q('#lg-stage-bar').dataset.stages:null;
      // 지도 옵션 시트 — 카운터 정의 안내 + 초기화 버튼
      try{A.switchScreen('map');}catch(e){}
      await wait(250);
      const fm=q('#fab-mapopts'); if(fm) fm.click();
      await wait(450);
      out.settings=((q('#mo-stage-defs')||{}).innerText||'').replace(/\s+/g,' ').trim();
      out.resetBtn=((q('#mo-stage-reset')||{}).textContent||'').trim();
      try{window.__riderOnSheetClose=null; document.querySelectorAll('.sheet-backdrop').forEach(e=>e.remove()); document.body.classList.remove('sheet-open');}catch(e){}
      await wait(200);
      let ov=null; try{const src=window.__ovCap||S._lastOverlayStateJson; ov=JSON.parse(src||'null');}catch(e){}
      out.ov=ov?{accept:ov.accept,progress:ov.progress,done:ov.done,cancel:ov.cancel,reject:ov.reject,rejected:ov.rejected}:null;
      try{delete S.native;}catch(e){}
      return out;}
    """)
    chk(f"[{tag}] v4.3.80 맵 단계 바: 수락 5 · 픽업 2(현재 수행) · 완료 21 · 거절 3(취소2+거절1) — 별도 '취소' 칩·'꼬인 카운트' 칩 없음",
        disp.get("accept") == "수락 5" and disp.get("progress") == "픽업 2" and disp.get("done") == "완료 21"
        and (disp.get("reject") or "").replace(" ","") == "거절3" and disp.get("cancelChip") is False and disp.get("fixChip") is False,
        {k: disp.get(k) for k in ("accept","progress","done","reject","cancelChip","fixChip","barTxt")})
    chk(f"[{tag}] v4.3.80 장부 단계 바: 수락 5 · 픽업 2 · 완료 21 · 거절 3 (라벨 '거절', data-stages 는 내부 취소/거절 분리 유지)",
        disp.get("lgAccept") == "5" and disp.get("lgProg") == "2" and disp.get("lgDone") == "21" and disp.get("lgCancel") == "3"
        and "거절" in (disp.get("lgCancelLbl") or "") and (disp.get("lgStages") or "").startswith("5,2,21,"),
        {k: disp.get(k) for k in ("lgAccept","lgProg","lgDone","lgCancel","lgCancelLbl","lgStages")})
    chk(f"[{tag}] v4.3.80 지도 옵션 시트 카운터 안내: '수락 5 · 픽업 2 · 완료 21 · 거절 3' + 4대 정의 설명 · 초기화 버튼 문구에 '취소' 없음",
        "수락 5 · 픽업 2 · 완료 21 · 거절 3" in (disp.get("settings") or "") and "수락=직접 누른 누적" in (disp.get("settings") or "")
        and "픽업=지금 수행 중" in (disp.get("settings") or "") and "거절=수락 후 취소+배차 거절" in (disp.get("settings") or "")
        and "오늘 단계 카운트 초기화" in (disp.get("resetBtn") or "") and "취소" not in (disp.get("resetBtn") or ""),
        {"settings": (disp.get("settings") or "")[:160], "reset": disp.get("resetBtn")})
    chk(f"[{tag}] v4.3.80 네이티브 플로팅 전달 JSON: progress=2(현재 수행) · rejected=3 · cancel/reject 내부값 유지",
        (disp.get("ov") or {}).get("progress") == 2 and (disp.get("ov") or {}).get("rejected") == 3 and (disp.get("ov") or {}).get("done") == 21,
        disp.get("ov"))
    chk(f"[{tag}] v4.3.80 pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

async def run_v4380_cleanup(b):
    """v4.3.80 1회 정리: 구버전(v4.3.74 이전) '신규배달 …배정되었습니다' 오퍼 푸시를 수락으로 오인한 기록은 부팅 시 제외, 실제 접근성 수락은 유지."""
    tag = "v4380_cleanup"
    ctx = await b.new_context(viewport={"width": 360, "height": 780}, device_scale_factor=2, has_touch=True, is_mobile=True,
                              accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()
    async def route_handler(r):
        await r.abort()
    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://overpass-api.de/**", "https://dapi.kakao.com/**",
              "https://*.tile.openstreetmap.org/**", "https://news.google.com/**", "https://nominatim.openstreetmap.org/**",
              "https://api.open-meteo.com/**", "https://air-quality-api.open-meteo.com/**"]:
        await ctx.route(u, route_handler)
    now = int(time.time() * 1000)
    deliveries = []
    for i in range(5):
        deliveries.append({"id": f"stale{i}", "at": now - 60000 * (i + 1), "app": "배민", "price": 0, "stage": "accept", "auto": True, "type": "delivery",
                           "memo": "접근성 자동 인지 · 수락", "notiText": "신규배달 새로운 배달이 배정되었습니다.", "count": 0, "src": "notification"})
    deliveries.append({"id": "realacc1", "at": now - 30000, "app": "배민", "price": 0, "stage": "accept", "auto": True, "type": "delivery", "src": "accessibility",
                       "memo": "접근성 자동 인지 · 수락", "notiText": "[접근성] 수락", "count": 0})
    deliveries.append({"id": "doneA", "at": now - 3600000, "app": "배민", "price": 4270, "stage": "done", "auto": True, "type": "delivery", "count": 1})
    ledger = {"deliveries": deliveries, "expenses": [], "missions": [], "historySums": {}, "inflight": None, "offerAcceptClean80": False}
    init = ("try{localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_clean80',name:'배부장',bike:'',photo:''}));"
            "localStorage.setItem('rider_settings_v2', JSON.stringify({uiSound:false,signatureSoundOn:false,devNoteSeen:1,theme:'dark',goalAmount:150000,goalCount:15,handSide:'left',heatmapOn:false}));"
            "localStorage.setItem('rider_econ_v1', JSON.stringify({v:1,max:0,rpm:1000,inventory:{},equipped:{border:'bd_classic',bubble:'bb_standard',title:'tt_rookie',skin:'sk_deepblack',badge:'',effect:'ef_none',figurine:'fig_01_m_pulse_white'},attendance:{days:[],lastDay:''},ledger:[]}));"
            "localStorage.setItem('mr_mode_garage_v1', JSON.stringify({mode:'delivery'}));"
            f"localStorage.setItem('rider_ledger_v1', JSON.stringify({json.dumps(ledger, ensure_ascii=False)}));"
            "}catch(e){}")
    await pg.add_init_script(init)
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=20000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=25000)
    await pg.wait_for_timeout(900)
    res = await pg.evaluate("""()=>{const S=window.__rider.state; const del=S.ledger.deliveries||[];
      return {flag:!!S.ledger.offerAcceptClean80, excluded:del.filter(d=>d.excluded&&d.excludeReason==='v4380_offer_push_stale').length,
        real:del.filter(d=>d.id==='realacc1'&&!d.excluded).length, accept:window.__rider.getState().stages.accept, saved:(JSON.parse(localStorage.getItem('rider_ledger_v1')).offerAcceptClean80===true)};}""")
    chk(f"[{tag}] v4.3.80 1회 정리: 오퍼 푸시 오인 accept 5건 제외 · 실제 접근성 수락 1건 유지 → 수락 1(17 아님) · 정리 플래그 저장",
        res.get("flag") and res.get("excluded") == 5 and res.get("real") == 1 and res.get("accept") == 1 and res.get("saved"), res)
    await ctx.close()

async def run_v4380_ui(b, w, h, theme):
    """v4.3.80 UI: 좌측 메뉴 [^ 닫기] 행 기하 · 상단 14h 15m 잘림 0."""
    tag = f"v4380_ui_{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\\\"map\\\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(400)
    await pg.evaluate("()=>{try{window.DualMode77.forceMode('delivery');}catch(e){} const S=window.__rider.state; S.today.tripTimeSec=14*3600+15*60; try{window.__rider.actions.renderMapOverlays();}catch(e){}}")
    await pg.wait_for_timeout(1400)
    # 닫힌 상태(기본 54×54) 유지 + 연 상태 측정
    closed = await pg.evaluate("""()=>{const t=document.querySelector('#fab-menu-toggle'); if(!t) return null; const cs=getComputedStyle(t); return {w:cs.width,h:cs.height};}""")
    top = await pg.evaluate(r"""()=>{const c=document.querySelector('#map-promo-chip'); if(c){c.classList.remove('hidden');} const n=document.querySelector('#map-promo-count'); if(n)n.textContent='2';
      const R=(el)=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1)};};
      const q=(s)=>document.querySelector(s); const work=q('#map-work-time'); const bar=q('#map-sum-bar');
      return {workTxt:work?work.innerText.replace(/\s+/g,' ').trim():null, dataT:work?work.getAttribute('data-t'):null, workSW:work?work.scrollWidth:null, workCW:work?work.clientWidth:null,
        work:R(work), bar:R(bar), barSW:bar?bar.scrollWidth:null, barCW:bar?bar.clientWidth:null, promo:R(q('#map-promo-chip')), weather:R(q('#map-weather')), date:R(q('#map-sum-date'))};}""")
    chk(f"[{tag}] v4.3.80 상단 운행시간: '{top.get('workTxt')}' 분까지 안 잘림(내부 넘침 0 · 바 넘침 0) · 프로모션 칩과 겹침 0 · data-t='14시간 15분'",
        top.get("workTxt") == "14h 15m" and top.get("dataT") == "14시간 15분" and top.get("workSW") == top.get("workCW")
        and top.get("barSW") <= top.get("barCW", 0) + 1 and (top.get("work") or {}).get("r", 999) <= (top.get("bar") or {}).get("r", 0)
        and (top.get("promo") or {}).get("x", 0) >= (top.get("bar") or {}).get("r", 0) - 1,
        {k: top.get(k) for k in ("workTxt","workSW","workCW","work","bar","barSW","barCW","promo")})
    await pg.evaluate("()=>document.querySelector('#fab-menu-toggle').click()")
    await pg.wait_for_timeout(450)
    menu = await pg.evaluate(r"""()=>{const R=(el)=>{const r=el.getBoundingClientRect();const cs=getComputedStyle(el);return {x:+r.x.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1),br:cs.borderRadius,bw:cs.borderTopWidth,bc:cs.borderTopColor,blw:cs.borderLeftWidth,shadow:cs.boxShadow,bg:cs.backgroundColor};};
      const host=document.querySelector('#map-fabs'); const items=[...host.children].filter(e=>e.classList.contains('map-ctl'));
      const tg=document.querySelector('#fab-menu-toggle'); const first=items[0];
      return {vh:innerHeight, hostCh:host.clientHeight, hostSh:host.scrollHeight, n:items.length, first:R(first), toggle:R(tg), txt:tg.innerText.replace(/\s+/g,' ').trim(), cls:host.className,
        allIn:items.every(e=>{const r=e.getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight+0.5;})};}""")
    f0 = menu.get("first") or {}; tg = menu.get("toggle") or {}
    chk(f"[{tag}] v4.3.80 [^ 닫기] 행: 위 항목과 같은 폭({tg.get('w')}px)·같은 x({tg.get('x')})·오른쪽 끝 일치 · 높이 {tg.get('h')}px(44~48 터치) · radius {tg.get('br')} · 위 헤어라인만(좌 테두리 {tg.get('blw')}) · 그림자 0",
        abs(tg.get("w", 0) - f0.get("w", -1)) <= 1 and abs(tg.get("x", 0) - f0.get("x", -1)) <= 1 and abs(tg.get("r", 0) - f0.get("r", -1)) <= 1
        and 44 <= tg.get("h", 0) <= 48 and tg.get("br") == "0px 0px 13px 13px" and tg.get("bw") == "1px" and tg.get("blw") == "0px"
        and tg.get("shadow") == "none" and menu.get("txt") == "닫기",
        {"first": f0, "toggle": tg, "txt": menu.get("txt")})
    chk(f"[{tag}] v4.3.80 연 메뉴: 항목 {menu.get('n')}개 전부 화면 안 · 스크롤 넘침 0 · 닫힌 상태 버튼은 54×54 유지",
        menu.get("n") == 9 and menu.get("allIn") and menu.get("hostSh") <= menu.get("hostCh") + 1 and closed and closed.get("w") == "54px" and closed.get("h") == "54px",
        {"n": menu.get("n"), "allIn": menu.get("allIn"), "host": [menu.get("hostSh"), menu.get("hostCh")], "closed": closed})
    chk(f"[{tag}] v4.3.80 pageerror 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

async def main():
    only = os.environ.get("E2E_ONLY", "")
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        if only in ("", "main"):
            for w, h in [(360, 780)]:
                for theme in ["dark", "light"]:
                    await run_main_combo(b, w, h, theme)
        if only in ("", "onb"):
            for theme in ["dark", "light"]:
                await run_onboarding(b, theme)
        if only in ("", "preempt"):
            await run_guest_preempt(b, "dark")
        if only in ("", "v4380"):
            for theme in ["dark", "light"]:
                await run_v4380_counters(b, theme)
            await run_v4380_cleanup(b)
        if only in ("", "ui"):
            for w, h in [(360, 780), (360, 640), (384, 772)]:
                for theme in ["dark", "light"]:
                    await run_v4380_ui(b, w, h, theme)
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"])
    (OUT / f"results_e2e_{TAG}.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== v4.3.80 E2E [{TAG}]: {passed}/{len(RESULTS)} PASS (failed {len(RESULTS) - passed}) ====")
    raise SystemExit(0 if passed == len(RESULTS) else 1)

if __name__ == "__main__":
    asyncio.run(main())
