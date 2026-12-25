#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.84 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)

  좌측 메뉴 WC 라벨 + 정식 남/녀 화장실 픽토그램(좌 남성 · 가운데 구분선 · 우 여성)
  시작 사운드 "두둥 소프트" — 스플래시 맨 처음 1회 · 설정 토글(기본 ON) · 네이티브 가드(무음/통화) 공유
  장부 [수익기록 | 차계부] 분리 — 각 탭 자기 패널 1개만 표시
  현황판 글씨 크기 (기본 | 크게 | 특대) — 360×780 · 384×772 겹침 0
  헤드업 배너 조건 경고 문구 · v4.3.83 회귀(플로팅 금액 잠금 · 5단계 · 수입 제외 · 플로팅 설정 1장)
  캡처: menu_384x772_dark.png · ledger_360x780_dark.png · ledger_384x772_dark.png · board_xlarge_360x780_dark.png
"""
import asyncio, functools, http.server, json, os, socketserver, threading, time
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
TAG = os.environ.get("E2E_TAG", "source")
OUT = Path("/workspace/scratch/v4384")
OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8884"))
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

def init_script(theme, fresh=False, extra_settings=None):
    now = int(time.time() * 1000)
    _st = {"uiSound": False, "signatureSoundOn": False, "devNoteSeen": 1, "theme": theme, "goalAmount": 150000, "goalCount": 15, "handSide": "left", "heatmapOn": False, "overlayOn": True}
    if extra_settings:
        for _k, _v in extra_settings.items():
            if _v is None: _st.pop(_k, None)
            else: _st[_k] = _v
    les = {
        "rider_profile_v1": {"id": "rider_test_4383", "name": "배부장", "bike": "스탠다드 125", "photo": ""},
        "rider_settings_v2": _st,
        "rider_rooms_v2": [], "rider_dev_note_seen_v1": "1", "mxm_fortune_seen_day": "2026-12-26", "rider_attendance_notice_day": "2026-12-26",
        "rider_bike_v1": {"totalKm": 1234}, "rider_chat_policy_agreed_v1": 1,
        "mr_mode_garage_v1": {"mode": "delivery"},
        "rider_econ_v1": {"v": 1, "max": 0, "rpm": 124850, "inventory": {}, "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none", "figurine": "fig_01_m_pulse_white"}, "statusText": "", "attendance": {"days": [], "lastDay": ""}, "ledger": []},
        "rider_ledger_v1": {"deliveries": [], "expenses": [], "missions": [], "historySums": {}},
    }
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(
        f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v, ensure_ascii=False), ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"

async def prep(b, w, h, theme, fresh=False, extra_settings=None, pre_js=None, allow_assets=False, wait_splash=True, wait_ready=True):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True,
                              accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()
    async def route_handler(r):
        u = r.request.url
        if "air-quality-api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps({"current": {"pm10": 95.0, "pm2_5": 40.0}})); return
        if "api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps(weather_payload())); return
        if u.endswith("/sw.js"):
            await r.continue_(); return
        if "/js/" in u or "/css/" in u or u.endswith("index.html") or u.endswith("/"):
            await r.continue_(); return
        if allow_assets and ("/assets/" in u or "/img/" in u or "/data/" in u or "/vendor/" in u):
            await r.continue_(); return
        await r.abort()
    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://overpass-api.de/**", "https://dapi.kakao.com/**",
              "https://*.tile.openstreetmap.org/**", "https://news.google.com/**", "https://nominatim.openstreetmap.org/**",
              "https://api.open-meteo.com/**", "https://air-quality-api.open-meteo.com/**"]:
        await ctx.route(u, route_handler)
    errs = []
    pg.on("pageerror", lambda e: errs.append("PE:" + str(e)))
    pg.on("console", lambda m: errs.append("CE:" + m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "Failed to load resource" not in m.text and "WebSocket connection to" not in m.text else None)
    if pre_js: await pg.add_init_script(pre_js)
    await pg.add_init_script(init_script(theme, fresh, extra_settings))
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    if not wait_ready:
        return ctx, pg, errs
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=20000)
    if not wait_splash:
        return ctx, pg, errs
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=25000)
    await pg.wait_for_timeout(700)
    await hide_modals(pg)
    await pg.evaluate("""()=>{const S=window.__rider.state; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:0,at:Date.now()}; S.driving=false; S.community.rooms=[]; S.community.loaded=true; S.community.loading=false; try{window.DualMode77.forceMode('delivery');}catch(e){} S.screen='map';}""")
    await pg.wait_for_timeout(500)
    return ctx, pg, errs

async def hide_modals(pg):
    try:
        await pg.evaluate("""()=>{['#dev-note-ok','#dev-note-x'].forEach(s=>{const b=document.querySelector(s); if(b&&b.offsetParent!==null) b.click();}); ['#fortune-modal','#attendance-modal','#notice-modal','#update-modal','#dev-note-modal','#intro-splash','#perm-banner'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}});}""")
        await pg.wait_for_timeout(120)
    except Exception:
        pass

async def shoot(pg, name):
    await hide_modals(pg)
    await pg.screenshot(path=str(OUT / name))

async def close_all_sheets(pg):
    await pg.evaluate("""()=>{try{window.__riderOnSheetClose=null;}catch(e){};document.querySelectorAll('.sheet-backdrop').forEach(e=>e.remove());document.body.classList.remove('sheet-open');}""")
    await pg.wait_for_timeout(150)

# ─────────────────────────── 1) 메뉴 UI ───────────────────────────
async def run_menu_ui(b, w, h, theme):
    tag = f"v4384_menu_{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\\\"map\\\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(300)
    closed = await pg.evaluate("""()=>{const t=document.querySelector('#fab-menu-toggle'); const cs=getComputedStyle(t); return {w:cs.width,h:cs.height};}""")
    await pg.evaluate("()=>document.querySelector('#fab-menu-toggle').click()")
    await pg.wait_for_timeout(420)
    menu = await pg.evaluate(r"""()=>{const R=(el)=>{const r=el.getBoundingClientRect();return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1)};};
      const host=document.querySelector('#map-fabs'); const items=[...host.children].filter(e=>e.classList.contains('map-ctl'));
      const icons={}; items.forEach(e=>{const sv=e.querySelector('svg'); icons[e.id]=sv?{cls:sv.getAttribute('class'),sw:sv.getAttribute('stroke-width'),paths:sv.querySelectorAll('path,circle,rect').length,html:sv.innerHTML.length}:null;});
      const labels=items.map(e=>{const l=e.querySelector('.mc-lbl'); return l?l.textContent.trim():'';});
      const subs=items.map(e=>{const s=e.querySelector('.mc-sub'); return s&&getComputedStyle(s).display!=='none'?s.textContent.trim():'';});
      return {vh:innerHeight, n:items.length, host:R(host), hostSh:host.scrollHeight, hostCh:host.clientHeight, hostSW:host.scrollWidth, hostCW:host.clientWidth,
        items:items.map(e=>({id:e.id, txt:e.innerText.replace(/\s+/g,' ').trim(), ...R(e)})), labels, subs, icons,
        allIn:items.every(e=>{const r=e.getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight+0.5;})};}""")
    labs = menu.get("labels"); subs = menu.get("subs"); items = menu.get("items") or []
    chk(f"[{tag}] 메뉴 9개 라벨: 내위치 · 주유 · WC · 과속 · 센터 · 콜맵 · 음악 · 옵션 · 닫기 (화장실·실시간콜·카메라·주유소 라벨 0)",
        labs == ["내위치", "주유", "WC", "과속", "센터", "콜맵", "음악", "옵션", "닫기"], labs)
    chk(f"[{tag}] 과속 작은 배지 '후방' 유지 → '과속 후방' 정렬 · 메뉴 항목 9개 모두 40px(장갑 터치 40~44) · 폭 동일",
        subs[3] == "후방" and all(it.get("h") == 40 for it in items) and len(set(it.get("w") for it in items)) == 1,
        {"subs": subs, "heights": [it.get("h") for it in items], "widths": [it.get("w") for it in items]})
    ic = menu.get("icons") or {}
    wc = await pg.evaluate(r"""()=>{const sv=document.querySelector('#fab-rest svg.mc-svg-wc'); if(!sv)return null;
      const cs=getComputedStyle(sv); const circles=[...sv.querySelectorAll('circle')].map(c=>({cx:+c.getAttribute('cx'),cy:+c.getAttribute('cy'),r:+c.getAttribute('r')}));
      const paths=[...sv.querySelectorAll('path')].map(p=>p.getAttribute('d')||'');
      const divider=paths.find(d=>/^M12 /.test(d)&&/v1\d/.test(d))||'';
      return {cls:sv.getAttribute('class'),sw:sv.getAttribute('stroke-width'),w:cs.width,h:cs.height,n:sv.querySelectorAll('path,circle,rect').length,
        circles, hasDivider:!!divider, rectCount:sv.querySelectorAll('rect').length, paths:paths.slice(0,8)};}""")
    wc_ok = bool(wc) and wc.get("sw") == "1.75" and wc.get("w") == "17px" and wc.get("h") == "17px" and wc.get("hasDivider") \
        and wc.get("rectCount") == 0 and len(wc.get("circles") or []) == 2 \
        and (wc["circles"][0]["cx"] < 12 and wc["circles"][1]["cx"] > 12)
    chk(f"[{tag}] 아이콘: WC=정식 남/녀 픽토그램(svg.mc-svg-wc · 남성 원 cx<12 · 여성 원 cx>12 · 가운데 세로 구분선 M12 v17 · 17px · 선 두께 1.75 · 글자 박스 rect 0) · 과속=단속 카메라(svg.mc-svg-speedcam)",
        wc_ok and (ic.get("fab-cam") or {}).get("cls", "").find("mc-svg-speedcam") >= 0 and (ic.get("fab-cam") or {}).get("sw") == "1.75"
        and (ic.get("fab-rest") or {}).get("cls", "").find("mc-svg-wc") >= 0,
        {"wc": wc, "cam": ic.get("fab-cam")})
    chk(f"[{tag}] WC 버튼 aria-label 에 화장실 포함 · 라벨 'WC' 2글자 정렬(메뉴 9개 40px 유지)",
        "화장실" in (await pg.evaluate("()=>document.querySelector('#fab-rest').getAttribute('aria-label')") or "")
        and (await pg.evaluate("()=>document.querySelector('#fab-rest .mc-lbl').textContent.trim()")) == "WC",
        await pg.evaluate("()=>document.querySelector('#fab-rest').getAttribute('aria-label')"))
    chk(f"[{tag}] 연 메뉴: 전부 화면 안 · 스크롤 넘침 0 · 항목 겹침 0 · 닫힌 상태 버튼 54×54 유지",
        menu.get("n") == 9 and menu.get("allIn") and menu.get("hostSh") <= menu.get("hostCh") + 1 and menu.get("hostSW") <= menu.get("hostCW") + 1
        and all(abs(items[i]["b"] - items[i + 1]["y"]) <= 0.6 for i in range(len(items) - 1))
        and closed.get("w") == "54px" and closed.get("h") == "54px",
        {"host": [menu.get("hostSh"), menu.get("hostCh"), menu.get("hostSW"), menu.get("hostCW")], "closed": closed})
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    if theme == "dark" and (w, h) in ((360, 780), (384, 772)):
        await shoot(pg, f"menu_{w}x{h}_{theme}.png")
    await ctx.close()

# ─────────────────────────── 2) 설정 ① 플로팅 위젯 ───────────────────────────
async def run_settings_float(b, w, h, theme):
    tag = f"v4384_float_{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(500)
    await hide_modals(pg)
    info = await pg.evaluate(r"""()=>{const R=(el)=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),b:Math.round(r.bottom)};};
      const q=(s)=>document.querySelector(s); const card=q('#st-float-card');
      const order=['#st-float-preview-card','#fp-stage','#st-launch-mode','#st-overlay','#st-overlay-auto','#st-hud-seg','#st-hud-alpha','.stf-foot'].map(s=>{const e=q(s); return e?Math.round(e.getBoundingClientRect().top):null;});
      const lb=[...document.querySelectorAll('#st-launch-mode button[data-launch-mode]')].map(b=>({m:b.dataset.launchMode,t:b.innerText.replace(/\s+/g,' ').trim(),ap:b.getAttribute('aria-pressed'),on:b.classList.contains('on')}));
      const hint=q('#st-launch-hint'); const hintR=hint?hint.getBoundingClientRect():null;
      return {card:R(card), order, tab:R(q('#tabbar')), vh:innerHeight, badge:(q('#fp-badge')||{}).textContent||'', lb,
        hintTxt:hint?hint.textContent.trim():null, hintH:hint?Math.round(hintR.height):null, hintOneLine:hint?hint.scrollHeight<=Math.round(hintR.height)+1:false,
        hudHint:!!q('#st-hud-hint'), txt:card?card.innerText.replace(/\s+/g,' | '):'',
        swRole:(q('#st-overlay')||{}).getAttribute?q('#st-overlay').getAttribute('role'):'', swChecked:(q('#st-overlay')||{}).getAttribute?q('#st-overlay').getAttribute('aria-checked'):'',
        chkAuto:!!(q('#st-overlay-auto')&&q('#st-overlay-auto').checked), segBtns:[...document.querySelectorAll('#st-hud-seg button')].map(b=>b.textContent.trim()),
        cap:(q('.stf-cap')||{}).textContent||'', cards:[...document.querySelectorAll('.st-group[data-st-group="1"] .card')].length};}""")
    order = info.get("order") or []
    chk(f"[{tag}] 단일 카드(카드 {info.get('cards')}장) · 맨 위 실시간 미리보기 → 배달앱 열면 → 플로팅 위젯 → 크기/투명도 → 저장 순서",
        info.get("cards") == 1 and all(x is not None for x in order) and order == sorted(order), order)
    chk(f"[{tag}] '소 — 속도와 금액만 담은…' 2줄 설명 제거(#st-hud-hint 없음) · 군더더기 문구 0 · 캡션 1줄('{info.get('cap')}')",
        info.get("hudHint") is False and "속도와 금액만 담은" not in (info.get("txt") or "") and "세부 옵션(후레쉬" not in (info.get("txt") or "")
        and "설정 화면에 들어와 있는 동안만" not in (info.get("txt") or "") and len(info.get("cap") or "") <= 30, {"hudHint": info.get("hudHint")})
    lb = info.get("lb") or []
    chk(f"[{tag}] 배달앱 열면 2버튼: 알림 받기(추천 · 소리+헤드업) | 자동 시작(알림 없이 바로) + 1줄 요약",
        len(lb) == 2 and lb[0].get("m") == "prompt" and "알림 받기" in lb[0].get("t", "") and "추천 · 소리+헤드업" in lb[0].get("t", "")
        and lb[1].get("m") == "capsule" and "자동 시작" in lb[1].get("t", "") and "알림 없이 바로" in lb[1].get("t", "")
        and lb[0].get("ap") == "true" and lb[1].get("ap") == "false"
        and info.get("hintH", 99) <= 22 and (info.get("hintTxt") or "").find("배달앱을 열면") >= 0, {"lb": lb, "hint": info.get("hintTxt"), "hintH": info.get("hintH")})
    chk(f"[{tag}] 플로팅 위젯 1줄 토글: '다른 앱 위에 표시'(role=switch · aria-checked={info.get('swChecked')}) + '운행 시작 시 자동 표시'(체크 {info.get('chkAuto')}) · 큰 노란 버튼 문구 제거",
        info.get("swRole") == "switch" and info.get("swChecked") == "true" and info.get("chkAuto") is True and "배달앱 위에 띄우기" not in (info.get("txt") or ""),
        {"role": info.get("swRole"), "checked": info.get("swChecked"), "auto": info.get("chkAuto")})
    chk(f"[{tag}] 크기 세그 소|중|대 · 배경 투명도 슬라이더 · 384×772(360×780) 한 화면에 전부(카드 bottom {info.get('card',{}).get('b')} < 탭바 top {info.get('tab',{}).get('y')})",
        info.get("segBtns") == ["소", "중", "대"] and (info.get("card") or {}).get("b", 9999) <= (info.get("tab") or {}).get("y", 0) - 4
        and (info.get("card") or {}).get("b", 9999) <= info.get("vh", 0), {"card": info.get("card"), "tab": info.get("tab")})
    if theme == "dark":
        await shoot(pg, f"settings_floating_{w}x{h}_{theme}.png")
        if (w, h) == (384, 772):
            await shoot(pg, "settings_floating_384x772_dark.png")
    # 조작 → 미리보기 즉시 반영
    inter = await pg.evaluate(r"""()=>{const q=(s)=>document.querySelector(s);
      const bLarge=[...document.querySelectorAll('#st-hud-seg button')].find(b=>b.textContent.trim()==='대'); if(bLarge)bLarge.click();
      const badgeAfterLarge=(q('#fp-badge')||{}).textContent||''; const stageTxt=(q('#fp-stage')||{}).innerText.replace(/\s+/g,' ').trim();
      const bSmall=[...document.querySelectorAll('#st-hud-seg button')].find(b=>b.textContent.trim()==='소'); if(bSmall)bSmall.click();
      const badgeAfterSmall=(q('#fp-badge')||{}).textContent||'';
      const al=q('#st-hud-alpha'); if(al){al.value='50'; al.dispatchEvent(new Event('input',{bubbles:true}));}
      const meta=(q('#fp-stage .fp-meta')||{}).innerText||''; const alv=(q('#st-hud-alpha-val')||{}).textContent||'';
      const c1=q('#st-launch-mode button[data-launch-mode="capsule"]'); if(c1)c1.click();
      const modeCapsule=window.__rider.state.settings.deliveryLaunchMode; const apCap=c1.getAttribute('aria-pressed');
      const hintAfterCap=(q('#st-launch-hint')||{}).textContent||'';
      const p1=q('#st-launch-mode button[data-launch-mode="prompt"]'); if(p1)p1.click();
      const hintAfter=(q('#st-launch-hint')||{}).textContent||'';
      const sw=q('#st-overlay'); if(sw)sw.click(); const offChecked=sw?sw.getAttribute('aria-checked'):''; if(sw)sw.click();
      return {badgeAfterLarge, badgeAfterSmall, stageTxt:stageTxt.slice(0,80), meta, alv, modeCapsule, apCap, hintAfterCap, hintAfter, offChecked};}""")
    chk(f"[{tag}] 크기 '대' → 배지 '대 · 확장 카드' · '소' → '소 · 초슬림 알약' · 투명도 50% → 미리보기 문구 '배경 50%'",
        "대" in (inter.get("badgeAfterLarge") or "") and "소" in (inter.get("badgeAfterSmall") or "")
        and "배경 50%" in (inter.get("meta") or "") and (inter.get("alv") or "") == "50%", inter)
    chk(f"[{tag}] 자동 시작 클릭 → deliveryLaunchMode=capsule · 1줄 요약 갱신 · 다른 앱 위에 표시 토글 클릭 → aria-checked off→on 복귀",
        inter.get("modeCapsule") == "capsule" and inter.get("apCap") == "true" and "알림 없이" in (inter.get("hintAfterCap") or "") and "알림 받기" not in (inter.get("hintAfterCap") or "") and "소리" in (inter.get("hintAfter") or "")
        and inter.get("offChecked") == "false", {"mode": inter.get("modeCapsule"), "off": inter.get("offChecked"), "hint": inter.get("hintAfter")})
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 3) 기능(카운터·오인차단·디듀프·로그) ───────────────────────────
async def run_v4382_func(b, theme):
    tag = f"v4384_func_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme)
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\\\"map\\\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(350)
    res = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, N=window.__riderNative, now=Date.now();
      const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
      const diag=()=>JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');
      S.ledger.deliveries=[]; S.ledger.missions=[]; S.ledger.inflight=null; S.ledger.offerAcceptClean80=true; S.accessToday=null; S.notiIngress={}; S.notiDedupe={}; S.offerDedupe={};
      localStorage.removeItem('rider_noti_log_v1');
      // (1) B마트 포장 완료 → done 아님
      N.onNotifications([{id:'bm1',at:now,pkg:'com.woowahan.bros',title:'배민',text:'B마트 포장이 완료되었어요 픽업대로 이동해주세요'}]);
      await wait(60);
      const bmatDel=S.ledger.deliveries.length;
      const bmatDiag=diag().filter(x=>x&&x.ev==='noti.js.done'&&String((x.d||{}).t||'').includes('B마트')).length;
      // 정상 배달 완료는 유지
      N.onNotifications([{id:'ok1',at:now+100,pkg:'com.woowahan.bros',title:'배민',text:'배달 완료 5,000원'}]);
      await wait(60);
      const okDel=S.ledger.deliveries.filter(d=>d.stage==='done').length;
      // (2) offer 같은 초 2회 중복 → 1회만(디듀프)
      N.onNotifications([{id:'of1',at:now+200,pkg:'com.woowahan.bros',title:'배민',text:'신규배달 새로운 배달이 배정되었습니다.'}]);
      N.onNotifications([{id:'of2',at:now+900,pkg:'com.woowahan.bros',title:'배민',text:'신규배달 새로운 배달이 배정되었습니다.'}]);
      await wait(80);
      const offerLog=diag().filter(x=>x&&x.ev==='noti.js.offer').length;
      const offerStore=(JSON.parse(localStorage.getItem('rider_noti_log_v1')||'[]')).filter(x=>x.verdict==='ignored_offer').length;
      // 5초 지난 offer 는 다시 카운트(디듀프 창 확인) — 저장된 시각을 6초 전으로 되돌림
      Object.keys(S.offerDedupe||{}).forEach(k=>{S.offerDedupe[k]=Date.now()-6000;});
      N.onNotifications([{id:'of3',at:now+6100,pkg:'com.woowahan.bros',title:'배민',text:'신규배달 새로운 배달이 배정되었습니다.'}]);
      await wait(80);
      const offerLogAfter=diag().filter(x=>x&&x.ev==='noti.js.offer').length;
      // (3) 배정 취소(수락 전)는 픽업 −1 금지 · 수락 후 취소만 −1
      const day=window.__rider.getState().today.date; S.ledger.inflight={day:day,n:2,doneSeen:1};
      N.onNotifications([{id:'cc1',at:now+300,pkg:'com.woowahan.bros',title:'배민',text:'배정 취소 되었습니다'}]);
      await wait(60); const afterPre=S.ledger.inflight.n;
      N.onNotifications([{id:'cc2',at:now+400,pkg:'com.woowahan.bros',title:'배민',text:'수락 후 취소 되었습니다'}]);
      await wait(60); const afterPost=S.ledger.inflight.n;
      const kinds=[A.cancelKindOf('배정 취소'),A.cancelKindOf('수락 후 취소'),A.cancelKindOf('수락 취소'),A.cancelKindOf('주문이 취소되었습니다')];
      // (4) 현황판 렌더 → js.board.stages 1줄
      try{A.renderMapOverlays();}catch(e){}
      await wait(120);
      const bd=diag().filter(x=>x&&x.ev==='js.board.stages').slice(-1)[0]||null;
      return {bmatDel, bmatDiag, okDel, offerLog, offerStore, offerLogAfter, afterPre, afterPost, kinds, bd};}
    """)
    chk(f"[{tag}] B마트 '포장이 완료되었어요 픽업대로 이동해주세요' → 배달 기록 0(done 오인 차단) · noti.js.done 로그 0",
        res.get("bmatDel") == 0 and res.get("bmatDiag") == 0, {"del": res.get("bmatDel"), "diagDone": res.get("bmatDiag")})
    chk(f"[{tag}] 정상 '배달 완료 5,000원' 은 그대로 done 1건 기록", res.get("okDel") == 1, res.get("okDel"))
    chk(f"[{tag}] offer 같은 초 2회 중복 → noti.js.offer 1줄 · ignored_offer 저장 1건 (5초 지난 같은 문구는 다시 카운트)",
        res.get("offerLog") == 1 and res.get("offerStore") == 1 and res.get("offerLogAfter") == 2,
        {"log": res.get("offerLog"), "store": res.get("offerStore"), "after": res.get("offerLogAfter")})
    chk(f"[{tag}] 배정 취소(수락 전) → 픽업 2 유지 · 수락 후 취소 → 픽업 1로 감소 · cancelKindOf 구분",
        res.get("afterPre") == 2 and res.get("afterPost") == 1 and res.get("kinds") == ["pre_accept", "after_accept", "after_accept", "cancel"],
        {"pre": res.get("afterPre"), "post": res.get("afterPost"), "kinds": res.get("kinds")})
    bd = res.get("bd") or {}
    chk(f"[{tag}] 현황판 렌더 시 진단 로그 1줄: js.board.stages {{a,p,d,rej,amt}} 기록",
        isinstance(bd.get("d"), dict) and all(k in bd.get("d", {}) for k in ("a", "p", "d", "rej", "amt")), bd)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 4) 수입 제외 토글(장부 목록 DOM) ───────────────────────────
async def run_exclude_dom(b, theme):
    tag = f"v4384_exclude_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme)
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\\\"drive\\\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(350)
    setup = await pg.evaluate(r"""async()=>{const S=window.__rider.state, A=window.__rider.actions, now=Date.now(); const day=window.__rider.getState().today.date;
      S.ledger.deliveries=[{id:'x1',at:now,app:'배민',price:5000,stage:'done',auto:true,count:1,memo:'알림 자동 인지 · 완료'},
                            {id:'x2',at:now-1000,app:'배민',price:3000,stage:'done',auto:true,count:1,memo:'알림 자동 인지 · 완료'},
                            {id:'x3',at:now-2000,app:'배민',price:2000,stage:'done',auto:true,count:1,memo:'알림 자동 인지 · 완료'}];
      S.ledger.inflight={day:day,n:0,doneSeen:0};
      const live={v:4381,day:day.replace(/-/g,''),pkg:'com.woowahan.bros',app:'배민',accept:3,progress:0,done:3,cancel:0,reject:0,amount:10000,todayCount:3,todayAmount:10000,todayEarnings:10000,earningsSource:'baemin_access_today',earningsAt:now,screenCount:3,coupangTodayEarnings:0,coupangTodayCount:0,coupangFee:0,coupangBonus:0,coupangAt:now,at:now};
      window.__riderNative.onAccessibilityState(live); await new Promise(r=>setTimeout(r,150));
      try{A.renderLedger();}catch(e){}
      await new Promise(r=>setTimeout(r,200));
      const btn=document.querySelector('#ledger-list [data-action="toggle-exclude"]');
      const u0=A.unifiedTodayTotals(day);
      if(btn) btn.click();
      await new Promise(r=>setTimeout(r,250));
      const u1=A.unifiedTodayTotals(day);
      const row1=document.querySelector('#ledger-list .entry-item[data-entry-id="x1"]');
      const btn1=document.querySelector('#ledger-list .entry-item[data-entry-id="x1"] [data-action="toggle-exclude"]');
      const btn2=document.querySelector('#ledger-list .entry-item[data-entry-id="x1"] [data-action="toggle-exclude"]');
      if(btn2) btn2.click();
      await new Promise(r=>setTimeout(r,250));
      const u2=A.unifiedTodayTotals(day);
      return {hasBtn:!!btn, u0:{total:u0.total,done:u0.done,avg:u0.avg}, u1:{total:u1.total,done:u1.done,avg:u1.avg},
        rowExcluded:row1?row1.getAttribute('data-excluded'):null, btnTxt:btn1?btn1.textContent.trim():null, btnPressed:btn1?btn1.getAttribute('aria-pressed'):null,
        u2:{total:u2.total,done:u2.done,avg:u2.avg}, day:day};}
    """)
    chk(f"[{tag}] 장부 목록 '제외' 토글 존재 · 1클릭 → 제외됨(aria-pressed=true · data-excluded=1) · 총수입 10,000→5,000 · 건수 3→2 · 액면가 평균 3,333→2,500",
        setup.get("hasBtn") and setup.get("u0") == {"total": 10000, "done": 3, "avg": 3333}
        and setup.get("u1") == {"total": 5000, "done": 2, "avg": 2500}
        and setup.get("rowExcluded") == "1" and setup.get("btnTxt") == "제외됨" and setup.get("btnPressed") == "true", setup)
    chk(f"[{tag}] 다시 클릭(원상복구) → 총수입 10,000 · 건수 3 · 평균 3,333 복귀", setup.get("u2") == {"total": 10000, "done": 3, "avg": 3333}, setup.get("u2"))
    await shoot(pg, f"store_exclude_360x780_{theme}.png")
    chk(f"[{tag}] pageerror 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 5) v4.3.82 플로팅 금액 단일 권위 잠금 (217,830 ↔ 222,430 바르르르) ───────────────────────────
async def run_v4382_total_lock(b, theme):
    tag = f"v4384_total_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme)
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\\\\\\\"map\\\\\\\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(300)
    res = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, N=window.__riderNative, now=Date.now();
      const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
      const day=window.__rider.getState().today.date, dk=day.replace(/-/g,'');
      window.__ovPush=[]; S.native={updateOverlayState:(j)=>{window.__ovPush.push(j);},updateOverlay:()=>{},setOverlayLive:()=>{}};
      S.driving=false; S.ledger.deliveries=[]; S.ledger.missions=[]; S.ledger.inflight=null; S.accessToday=null;
      S._totalSeen=undefined; S._totalAuthAt=0; S._totalSeq=0; S._lastOverlayStateJson='';
      // 배달료(화면 스냅샷) + 확정 미션 94,000 = 총액
      S.ledger.missions=[{id:'m1',at:now-1000,app:'배민',name:'배민 배달미션',amount:94000,auto:true,type:'mission',missionKey:'mk1',count:0}];
      const liveOld={v:4382,day:dk,pkg:'com.woowahan.bros',app:'배민',accept:28,progress:0,done:28,cancel:0,reject:0,amount:123830,todayCount:28,todayAmount:123830,todayEarnings:123830,earningsSource:'baemin_access_today',earningsAt:now-300000,screenCount:28,at:now-300000};
      const liveNew={...liveOld,accept:29,done:29,amount:128430,todayCount:29,todayAmount:128430,todayEarnings:128430,earningsAt:now-5000,screenCount:29,at:now-5000};
      // 1) 구값 123,830 + 미션 94,000 = 217,830 (수정 전 화면)
      N.onAccessibilityState(liveOld); await wait(150);
      const t0=A.unifiedTodayTotals(day).total; const st0=A.overlayState();
      // 2) 최신 mypage_pair 확정(29건·128,430 → 222,430) → 즉시 반영
      N.onAccessibilityState(liveNew); await wait(180);
      const t1=A.unifiedTodayTotals(day).total; const st1=A.overlayState();
      // 3) 구 totalAuthAt 의 오래된 오버레이 상태(217,830)가 되돌아와도 무시 → 222,430 고정
      const staleJson=JSON.stringify({v:4324,day:dk,totalAuthAt:now-300000,totalSeq:1,speed:0,accept:28,progress:0,done:28,cancel:0,reject:0,amount:217830,todayAmount:217830,todayEarnings:123830,earningsSource:'baemin_access_today',earningsAt:now-300000,screenCount:28});
      N.onOverlayState(staleJson); await wait(100);
      N.onOverlayState(staleJson); await wait(100);
      const t2=A.unifiedTodayTotals(day).total; const st2=A.overlayState();
      // 4) 더 새로운 totalAuthAt 의 상태(222,430)는 수용
      const newJson=JSON.stringify({v:4324,day:dk,totalAuthAt:now+10,totalSeq:99,speed:0,accept:29,progress:0,done:29,cancel:0,reject:0,amount:222430,todayAmount:222430,todayEarnings:128430,earningsSource:'baemin_access_today',earningsAt:now-5000,screenCount:29});
      N.onOverlayState(newJson); await wait(100);
      const t3=A.unifiedTodayTotals(day).total;
      // 5) 1초 틱처럼 구값↔최신값 20회 교차 유입 → 항상 222,430 · 역행 0
      let minSeen=1e12,maxSeen=0;
      for(let i=0;i<20;i++){
        N.onOverlayState(staleJson); const a=A.unifiedTodayTotals(day).total; if(a<minSeen)minSeen=a; if(a>maxSeen)maxSeen=a;
        N.onOverlayState(newJson); const c=A.unifiedTodayTotals(day).total; if(c<minSeen)minSeen=c; if(c>maxSeen)maxSeen=c;
      }
      await wait(60);
      const st4=A.overlayState();
      // 6) pushOverlayState 강제 → 보내는 JSON 에 day·totalAuthAt·totalSeq 포함 · 금액 222,430
      A.pushOverlayState(true); await wait(60);
      const pushed=window.__ovPush.map(x=>JSON.parse(x)); const lastPush=pushed.length?pushed[pushed.length-1]:null;
      const diag=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');
      return {t0,t1,t2,t3,minSeen,maxSeen,
        st0:{amount:st0.amount,auth:+st0.totalAuthAt||0,seq:+st0.totalSeq||0,day:st0.day},
        st1:{amount:st1.amount,auth:+st1.totalAuthAt||0,day:st1.day},
        st2:{amount:st2.amount,auth:+st2.totalAuthAt||0}, st4:{amount:st4.amount,auth:+st4.totalAuthAt||0,seq:+st4.totalSeq||0},
        lastPush:lastPush?{amount:lastPush.amount,day:lastPush.day,auth:+lastPush.totalAuthAt||0,seq:+lastPush.totalSeq||0}:null,
        hasStaleDiag:diag.some(x=>x&&x.ev==='overlay.total_stale'), day, dk};}
    """)
    chk(f"[{tag}] 구값 123,830+미션 94,000=217,830 → mypage_pair 128,430 확정 즉시 222,430 · state JSON 에 day·totalAuthAt·totalSeq 포함",
        res.get("t0") == 217830 and res.get("t1") == 222430 and res.get("st0", {}).get("day") == res.get("dk")
        and res.get("st0", {}).get("auth", 0) > 0 and res.get("st1", {}).get("auth", 0) >= res.get("st0", {}).get("auth", 0)
        and res.get("st1", {}).get("day") == res.get("dk") and isinstance(res.get("st0", {}).get("seq"), int),
        {"t0": res.get("t0"), "t1": res.get("t1"), "st0": res.get("st0"), "st1": res.get("st1")})
    chk(f"[{tag}] 오래된 totalAuthAt 상태(217,830)가 되돌아와도 무시(overlay.total_stale) → 총액 222,430 고정 · 새 상태(222,430)는 수용",
        res.get("t2") == 222430 and res.get("t3") == 222430 and res.get("st2", {}).get("amount") == 222430 and res.get("hasStaleDiag") is True,
        {"t2": res.get("t2"), "t3": res.get("t3"), "st2": res.get("st2"), "diag": res.get("hasStaleDiag")})
    chk(f"[{tag}] 217,830↔222,430 교차 40회 유입 → min=max=222,430 (역행 0) · pushOverlayState JSON 222,430 + day/totalAuthAt/totalSeq",
        res.get("minSeen") == 222430 and res.get("maxSeen") == 222430 and res.get("st4", {}).get("amount") == 222430
        and (res.get("lastPush") or {}).get("amount") == 222430 and (res.get("lastPush") or {}).get("day") == res.get("dk")
        and int((res.get("lastPush") or {}).get("auth", 0)) > 0 and isinstance((res.get("lastPush") or {}).get("seq"), int),
        {"min": res.get("minSeen"), "max": res.get("maxSeen"), "st4": res.get("st4"), "lastPush": res.get("lastPush")})
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 6) v4.3.82 배민 5단계 상태머신 — 픽업 완료 되었습니다 ───────────────────────────
async def run_v4382_fivestage(b, theme):
    tag = f"v4384_five_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme)
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\\\\\\\"map\\\\\\\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(300)
    res = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
      const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
      const day=window.__rider.getState().today.date, dk=day.replace(/-/g,'');
      S.ledger.deliveries=[]; S.ledger.missions=[]; S.ledger.inflight=null; S.accessToday=null; S.accessSeen=new Set(); S.accessSeenIds=[]; S._totalSeen=undefined; S._totalAuthAt=0; S._totalSeq=0;
      localStorage.removeItem('rider_diag_log_v1');
      const baseLive=(n,done=28,earn=123830)=>({v:4382,day:dk,enabled:true,connected:true,live:{v:4382,day:dk,accept:n,progress:0,done:done,cancel:0,reject:0,amount:earn,todayCount:done,todayAmount:earn,todayEarnings:earn,earningsSource:'baemin_access_today',earningsAt:now-1000,screenCount:done,at:now-1000}});
      const ev=(id,at,five,src)=>({id,at,pkg:'com.woowahan.bros',app:'배민',stage:'progress',stageLabel:'픽업',price:0,summary:'픽업',fiveStage:five,src});
      const inv=()=>Math.max(0,Math.round(+((S.ledger.inflight||{}).n)||0));
      const uni=()=>A.unifiedTodayTotals(day).stageCounts;
      // (1) 수락을 놓친 상태(inflight 0)에서 3단계 '픽업 완료 되었습니다' → 현재 수행(픽업) 0 → +1 복구
      S.ledger.inflight={day,n:0,doneSeen:28};
      A.applyAccessibilityState({...baseLive(28),events:[ev('ax_p1_3',now,3,'픽업 완료 되었습니다')]}); await wait(200);
      const invA=inv(); const progA=uni().progress; const ledA=S.ledger.deliveries.filter(d=>d.stage==='progress').length;
      // (2) 같은 주문 4단계 '전달지로 이동해주세요' → 이미 1 → 중복 증가 0
      A.applyAccessibilityState({...baseLive(28),events:[ev('ax_p1_4',now,4,'전달지로 이동해주세요')]}); await wait(150);
      const invB=inv();
      // (3) 정상: 수락 이벤트 +1(2) → 3단계 픽업 신호 와도 중복 0 (2 유지)
      A.applyAccessibilityState({...baseLive(29),events:[{id:'ax_p2_a',at:now,pkg:'com.woowahan.bros',app:'배민',stage:'accept',stageLabel:'수락',price:0,summary:'수락',src:'픽업지로 이동해주세요'}]}); await wait(150);
      const invC=inv();
      A.applyAccessibilityState({...baseLive(29),events:[ev('ax_p2_3',now,3,'픽업 완료 되었습니다')]}); await wait(150);
      const invD=inv();
      // (4) 완료 29건(화면) → 현재 수행 1 감소
      A.applyAccessibilityState({...baseLive(29,29,128430),events:[]}); await wait(200);
      const invE=inv();
      // (5) 오래된(3분 전) 3단계 이벤트는 복구 0
      S.ledger.inflight={day,n:0,doneSeen:28};
      A.applyAccessibilityState({...baseLive(29),events:[ev('ax_p3_3',now-180000,3,'픽업 완료 되었습니다')]}); await wait(150);
      const invF=inv();
      // 진단 로그 확인
      const diag=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');
      const recN=diag.filter(x=>x&&x.ev==='js.inflight.pickup_recover').length;
      return {invA,progA,ledA,invB,invC,invD,invE,invF,recN};}
    """)
    chk(f"[{tag}] 픽업 완료 되었습니다(5단계 3) progress 이벤트 — 수락 놓침(inflight 0) → 현재 수행(픽업) +1 복구 · progress 항목 1건 · 복구 진단 로그",
        res.get("invA") == 1 and res.get("progA") == 1 and res.get("ledA") == 1 and res.get("recN", 0) >= 1, res)
    chk(f"[{tag}] 같은 주문 4단계(전달지로 이동) 는 중복 증가 0 · 정상 수락(+1=2) 뒤 3단계 와도 2 유지 · 완료 29건 → 1로 감소",
        res.get("invB") == 1 and res.get("invC") == 2 and res.get("invD") == 2 and res.get("invE") == 1,
        {k: res.get(k) for k in ("invB", "invC", "invD", "invE")})
    chk(f"[{tag}] 3분 지난 3단계 이벤트는 복구 0(오래된 이벤트 무시)", res.get("invF") == 0, res.get("invF"))
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

async def run_boot(b, theme):
    tag = f"v4384_boot_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme)
    v = await pg.evaluate("()=>window.__rider.getState().version")
    swv = await pg.evaluate("()=>fetch('./sw.js').then(r=>r.text()).then(t=>(t.match(/maximum-rider-shell-v\\d+/)||[])[0]||'')")
    info = await pg.evaluate("""async()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){} await new Promise(r=>setTimeout(r,300));
      const small=(document.querySelector('#app-info-head small')||{}).textContent||''; return {small};}""")
    chk(f"[{tag}] boot v4.3.84 · sw.js maximum-rider-shell-v109 · 설정 앱 정보 '웹 v4.3.84 (89)' · pageerror 0",
        v == "4.3.84" and swv == "maximum-rider-shell-v109" and ("웹 v4.3.84 (89)" in (info.get("small") or "")) and len(errs) == 0, {"v": v, "sw": swv, "small": info.get("small")})
    await ctx.close()


# ─────────────────────────── 7) v4.3.83 시작 사운드 "두둥 소프트" ───────────────────────────
async def run_v4384_sound(b):
    tag = "v4384_sound"
    # (a) 설정 ON(기본) · 브라우저: 스플래시 시작(로고 뜨는 순간)에 1회 트리거 · 스플래시 종료 후 재트리거 0
    ctx, pg, errs = await prep(b, 360, 780, "dark", extra_settings={"uiSound": True, "signatureSoundOn": True}, allow_assets=True, wait_ready=False)
    await pg.wait_for_function("document.documentElement.dataset.sigStartAt", timeout=8000)
    at_start = await pg.evaluate("()=>({splashDone:document.documentElement.dataset.splashDone||'', startAt:+document.documentElement.dataset.sigStartAt||0, splashShown:!document.getElementById('intro-splash').classList.contains('hidden')})")
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=25000)
    await pg.wait_for_timeout(900)
    after = await pg.evaluate("()=>{const st=window.__rider.actions.signatureSoundState(); return {st, startAt:+document.documentElement.dataset.sigStartAt||0};}")
    st = after.get("st") or {}
    chk(f"[{tag}] 시작 사운드: 스플래시가 아직 떠 있을 때(로고 첫 순간 · splashDone 아님) 트리거 1회 · 스플래시 종료 뒤 재트리거 0(startAt 불변)",
        at_start.get("splashDone") != "1" and at_start.get("startAt", 0) > 0 and at_start.get("splashShown") is True
        and after.get("startAt") == at_start.get("startAt") and st.get("startAt") == at_start.get("startAt"),
        {"at_start": at_start, "after": after.get("startAt"), "st": st})
    chk(f"[{tag}] 음원 = 두둥 소프트(signature_dudung_soft.mp3) · playedThisPage true · exists true",
        str(st.get("src", "")).endswith("assets/sfx/signature_dudung_soft.mp3") and st.get("playedThisPage") is True and st.get("exists") is True, st)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

    # (a2) 음원 파일 실제 서빙(200 · 36,332B) · 옛 pcx 음원은 0 · sw v109
    ctx, pg, errs = await prep(b, 360, 780, "dark", allow_assets=True)
    files = await pg.evaluate(r"""async()=>{const a=await fetch('assets/sfx/signature_dudung_soft.mp3'); const ab=await a.arrayBuffer();
      const o=await fetch('assets/sfx/signature_pcx_smooth.mp3'); return {ok:a.ok,size:ab.byteLength,oldStatus:o.status,cache:(await (await fetch('./sw.js')).text()).match(/maximum-rider-shell-v\d+/)[0]};}""")
    chk(f"[{tag}] assets/sfx/signature_dudung_soft.mp3 200 · 36,332B · 옛 signature_pcx_smooth.mp3 없음 · sw v109",
        files.get("ok") is True and files.get("size") == 36332 and files.get("oldStatus") == 404 and files.get("cache") == "maximum-rider-shell-v109", files)
    await ctx.close()

    # (b) 설정 OFF → 재생 0 (sigStartAt 없음 · startAt 0)
    ctx, pg, errs = await prep(b, 360, 780, "dark", extra_settings={"uiSound": True, "signatureSoundOn": False}, allow_assets=True)
    off = await pg.evaluate("()=>{const st=window.__rider.actions.signatureSoundState(); return {ds:document.documentElement.dataset.sigStartAt||'', st};}")
    chk(f"[{tag}] 설정 OFF(signatureSoundOn=false) → 시작 사운드 재생 0(sigStartAt 없음 · startAt 0 · playedThisPage false)",
        (off.get("ds") or "") == "" and (off.get("st") or {}).get("startAt", 0) == 0 and (off.get("st") or {}).get("playedThisPage") is False, off)
    await ctx.close()

    # (c) 네이티브(APK)가 이미 재생한 경우 → 웹 중복 재생 0 (wasSignaturePlayed / __nativeSigPlayed)
    pre_native_played = "window.__nativeSigPlayed=true;"
    ctx, pg, errs = await prep(b, 360, 780, "dark", extra_settings={"uiSound": True, "signatureSoundOn": True}, allow_assets=True, pre_js=pre_native_played)
    np_ = await pg.evaluate("()=>{const st=window.__rider.actions.signatureSoundState(); return {ds:document.documentElement.dataset.sigStartAt||'', st};}")
    chk(f"[{tag}] 네이티브가 먼저 재생(__nativeSigPlayed) → 웹은 재생 0(중복 0 · sigStartAt 없음 · startAt 0)",
        (np_.get("ds") or "") == "" and (np_.get("st") or {}).get("startAt", 0) == 0, np_)
    await ctx.close()

    # (d) 네이티브 가드 공유: 무음/진동·통화 중(startSoundAllowed=false) → 웹도 재생 0
    pre_guard = "window.AndroidRider={wasSignaturePlayed:function(){return false;},startSoundAllowed:function(){return false;},playSignatureSound:function(){return false;},setSignatureSoundOn:function(){},setOverlayHudStyle:function(){},getOverlaySide:function(){return 'left';},pollNotifications:function(){return '';}};"
    ctx, pg, errs = await prep(b, 360, 780, "dark", extra_settings={"uiSound": True, "signatureSoundOn": True}, allow_assets=True, pre_js=pre_guard)
    gd = await pg.evaluate("()=>{const st=window.__rider.actions.signatureSoundState(); return {ds:document.documentElement.dataset.sigStartAt||'', st};}")
    chk(f"[{tag}] 무음/진동·통화 중(startSoundAllowed=false) → 웹 폴백도 자동 음소거(재생 0 · sigStartAt 없음)",
        (gd.get("ds") or "") == "" and (gd.get("st") or {}).get("startAt", 0) == 0, gd)
    await ctx.close()

    # (e) 설정 화면 토글 '시작 사운드' (기본 ON · localStorage 저장) + 미리듣기
    ctx, pg, errs = await prep(b, 360, 780, "dark", extra_settings={"uiSound": True, "signatureSoundOn": None})
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(400)
    t1 = await pg.evaluate(r"""()=>{const q=(s)=>document.querySelector(s); const chk=q('#st-signature-on'); const card=q('#st-sound-card');
      const before={hasCard:!!card, hasToggle:!!chk, checked:chk?chk.checked:null, badge:(q('#st-sound-badge')||{}).textContent||'',
        label:(q('#st-sound-card .cr-txt')||{}).textContent||'', btn:(q('#st-signature-preview')||{}).textContent||'',
        oldText:document.body.innerText.indexOf('시그니처 사운드')>=0||document.body.innerText.indexOf('앱 시작 사운드')>=0};
      if(chk){chk.click();}
      const afterOff={checked:chk?chk.checked:null, saved:JSON.parse(localStorage.getItem('rider_settings_v2')||'{}').signatureSoundOn, badge:(q('#st-sound-badge')||{}).textContent||''};
      if(chk){chk.click();}
      const afterOn={checked:chk?chk.checked:null, saved:JSON.parse(localStorage.getItem('rider_settings_v2')||'{}').signatureSoundOn, badge:(q('#st-sound-badge')||{}).textContent||''};
      return {before, afterOff, afterOn};}""")
    b_ = t1.get("before") or {}
    chk(f"[{tag}] 설정 → 화면·조작 '시작 사운드' 카드: 토글 기본 ON(checked) · 배지 '켜짐' · 라벨 '시작 사운드' · 미리듣기 버튼 · 옛 '시그니처/앱 시작 사운드' 문구 0",
        b_.get("hasCard") and b_.get("hasToggle") and b_.get("checked") is True and b_.get("badge") == "켜짐"
        and "시작 사운드" in (b_.get("label") or "") and "시작 사운드 미리듣기" in (b_.get("btn") or "") and b_.get("oldText") is False, b_)
    chk(f"[{tag}] 토글 OFF → localStorage signatureSoundOn=false · 배지 '꺼짐' / ON → true · '켜짐'",
        t1.get("afterOff") == {"checked": False, "saved": False, "badge": "꺼짐"} and t1.get("afterOn") == {"checked": True, "saved": True, "badge": "켜짐"}, t1)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 8) v4.3.83 장부 [수익기록 | 차계부] 분리 ───────────────────────────
async def run_v4384_ledger(b, w, h, theme):
    tag = f"v4384_ledger_{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    await pg.evaluate("()=>{const b=document.querySelector('#tabbar [data-screen=\"drive\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(500)
    await hide_modals(pg)
    def_js = r"""()=>{const q=(s)=>document.querySelector(s); const vis=(el)=>{if(!el)return false; const cs=getComputedStyle(el); const r=el.getBoundingClientRect(); return cs.display!=='none' && cs.visibility!=='hidden' && r.height>0;};
      const led=q('#ledger-panel'), care=q('#care-panel'), seg=q('#drive-seg');
      const onTab=[...seg.querySelectorAll('button')].filter(b=>b.classList.contains('on')).map(b=>b.textContent.trim());
      const careText=care?care.innerText.replace(/\s+/g,' ').trim():'';
      return {ledVis:vis(led), careVis:vis(care), ledDisp:led?getComputedStyle(led).display:'', careDisp:care?getComputedStyle(care).display:'',
        onTab, careTextHead:careText.slice(0,60), ledBottom:led?Math.round(led.getBoundingClientRect().bottom):0,
        careTop:care&&care.getBoundingClientRect().height>0?Math.round(care.getBoundingClientRect().top):null,
        hasCareMonth:!!q('#lg-care-month-sum') && vis(q('#lg-care-month-sum'))};}"""
    a = await pg.evaluate(def_js)
    chk(f"[{tag}] 수익기록 탭: #ledger-panel 표시 · #care-panel 숨김(display none · 높이 0) — 수익기록 아래 차계부 중복 부착 0",
        a.get("ledVis") is True and a.get("careVis") is False and a.get("careDisp") == "none" and a.get("onTab") == ["수익기록"] and a.get("hasCareMonth") is False, a)
    if theme == "dark":
        await shoot(pg, f"ledger_{w}x{h}_{theme}.png")
    await pg.evaluate("()=>document.querySelector('#drive-seg [data-drivetab=\"care\"]').click()")
    await pg.wait_for_timeout(450)
    c1 = await pg.evaluate(def_js)
    chk(f"[{tag}] 차계부 탭 클릭: #care-panel 표시 · #ledger-panel 숨김(display none) · on 탭 ['차계부']",
        c1.get("careVis") is True and c1.get("ledVis") is False and c1.get("ledDisp") == "none" and c1.get("onTab") == ["차계부"], c1)
    if theme == "dark":
        await shoot(pg, f"ledger_care_{w}x{h}_{theme}.png")
    await pg.evaluate("()=>document.querySelector('#drive-seg [data-drivetab=\"ledger\"]').click()")
    await pg.wait_for_timeout(450)
    c2 = await pg.evaluate(def_js)
    chk(f"[{tag}] 다시 수익기록 탭: ledger 표시 · care 숨김 · 탭 왕복 3회에도 패널 1개만",
        c2.get("ledVis") is True and c2.get("careVis") is False and c2.get("onTab") == ["수익기록"], c2)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 9) v4.3.83 현황판 글씨 크기 (기본 | 크게 | 특대) ───────────────────────────
BOARD_SETUP_JS = r"""()=>{
  const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
  const day=window.__rider.getState().today.date, dk=day.replace(/-/g,'');
  S.ledger.deliveries=[]; S.ledger.missions=[]; S.ledger.inflight={day,n:25,doneSeen:0};
  S.ledger.missions=[{id:'m1',at:now-1000,app:'배민',name:'배민 배달미션',amount:31850,auto:true,type:'mission',missionKey:'mk1',count:0}];
  const cx=window.__CX||0;
  const live={v:4382,day:dk,enabled:true,connected:true,live:{v:4382,day:dk,accept:13,progress:0,done:15,cancel:cx,reject:0,amount:200000,todayCount:15,todayAmount:200000,todayEarnings:200000,earningsSource:'baemin_access_today',earningsAt:now-1000,screenCount:15,at:now-1000}};
  try{A.applyAccessibilityState(live);}catch(e){}
  try{A.renderMapOverlays();}catch(e){}
  return true;
}"""
BOARD_MEASURE_JS = r"""()=>{
  const R=(el)=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1)};};
  const q=(s)=>document.querySelector(s);
  const bar=q('#map-stage-bar'); const L=q('#map-stage-left'); const A=q('#map-stage-amt'); const Rr=q('#map-stage-right');
  const fs=(el)=>el?parseFloat(getComputedStyle(el).fontSize):0;
  const lbl=bar?bar.querySelector('.msb2grp .msb2'):null; const num=bar?bar.querySelector('.msb2grp .msb2 b'):null; const amt=q('#map-stage-amt b');
  const lR=R(L), aR=R(A), rR=R(Rr), bR=R(bar);
  return {dataset:document.documentElement.dataset.boardSize||'', fsLbl:fs(lbl), fsNum:fs(num), fsAmt:fs(amt), barH:bR?bR.h:0, barW:bR?bR.w:0,
    overlapLA:(lR&&aR)?+(lR.r-aR.x).toFixed(1):null, overlapAR:(aR&&rR)?+(aR.r-rR.x).toFixed(1):null,
    barSW:bar?bar.scrollWidth:0, barCW:bar?bar.clientWidth:0, hasReject:bar?bar.classList.contains('has-reject'):false,
    txt:(bar?bar.innerText.replace(/\s+/g,' ').trim():'')};}"""

async def run_v4384_board(b, w, h, theme):
    tag = f"v4384_board_{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(450)
    ui = await pg.evaluate(r"""()=>{const q=(s)=>document.querySelector(s); const seg=q('#st-board-seg');
      return {hasCard:!!q('#st-board-card'), btns:seg?[...seg.querySelectorAll('[data-board-size]')].map(b=>b.textContent.trim()):[],
        on:seg?[...seg.querySelectorAll('[data-board-size].on')].map(b=>b.dataset.boardSize):[], badge:(q('#st-board-badge')||{}).textContent||'',
        group2:!!q('.st-group[data-st-group="2"] #st-board-card'), aria:seg?seg.getAttribute('aria-label'):''};}""")
    chk(f"[{tag}] 설정 → 화면·조작 '현황판 글씨 크기' 카드: 3단계 슬림 세그 [기본 · 크게 · 특대] · 기본 선택 · 배지 '기본'",
        ui.get("hasCard") and ui.get("btns") == ["기본", "크게", "특대"] and ui.get("on") == ["normal"] and ui.get("badge") == "기본" and ui.get("group2") is True, ui)
    await pg.evaluate("()=>{window.__CX=0;}")
    await pg.evaluate(BOARD_SETUP_JS)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('map');}catch(e){}; try{window.__rider.actions.renderMapOverlays();}catch(e){}}")
    await pg.wait_for_timeout(450)
    await hide_modals(pg)
    m = {}
    for k in ("normal", "large", "xlarge"):
        if k != "normal":
            await pg.evaluate(f"()=>document.querySelector('#st-board-seg [data-board-size=\"{k}\"]').click()")
            await pg.wait_for_timeout(350)
            await hide_modals(pg)
        await pg.evaluate(BOARD_SETUP_JS)
        await pg.wait_for_timeout(150)
        m[k] = await pg.evaluate(BOARD_MEASURE_JS)
        m[k]["saved"] = await pg.evaluate("()=>JSON.parse(localStorage.getItem('rider_settings_v2')||'{}').boardFontSize||''")
        if theme == "dark":
            await shoot(pg, f"board_{k}_{w}x{h}_{theme}.png")
    n, lg, xl = m["normal"], m["large"], m["xlarge"]
    chk(f"[{tag}] '크게' 클릭 → html[data-board-size=large] · localStorage boardFontSize=large · 현황판 글씨 커짐(라벨 {n.get('fsLbl')}→{lg.get('fsLbl')} · 숫자 {n.get('fsNum')}→{lg.get('fsNum')} · 금액 {n.get('fsAmt')}→{lg.get('fsAmt')})",
        lg.get("dataset") == "large" and lg.get("saved") == "large" and lg.get("fsLbl", 0) > n.get("fsLbl", 0) and lg.get("fsNum", 0) > n.get("fsNum", 0) and lg.get("fsAmt", 0) > n.get("fsAmt", 0), {"normal": n, "large": lg})
    chk(f"[{tag}] '특대' 클릭 → html[data-board-size=xlarge] · localStorage boardFontSize=xlarge · 크게보다 더 큼(라벨 {xl.get('fsLbl')} · 숫자 {xl.get('fsNum')} · 금액 {xl.get('fsAmt')})",
        xl.get("dataset") == "xlarge" and xl.get("saved") == "xlarge" and xl.get("fsLbl", 0) > lg.get("fsLbl", 0) and xl.get("fsNum", 0) > lg.get("fsNum", 0) and xl.get("fsAmt", 0) > lg.get("fsAmt", 0), {"large": lg, "xlarge": xl})
    chk(f"[{tag}] 겹침 0 · 넘침 0: 크게(좌↔금액 {lg.get('overlapLA')} · 금액↔우 {lg.get('overlapAR')}) · 특대(좌↔금액 {xl.get('overlapLA')} · 금액↔우 {xl.get('overlapAR')}) · 바 높이 {lg.get('barH')}/{xl.get('barH')}",
        lg.get("overlapLA", 1) < 0 and lg.get("overlapAR", 1) < 0 and xl.get("overlapLA", 1) < 0 and xl.get("overlapAR", 1) < 0
        and lg.get("barSW", 0) <= lg.get("barCW", 0) + 1 and xl.get("barSW", 0) <= xl.get("barCW", 0) + 1
        and xl.get("barH", 0) > lg.get("barH", 0) > n.get("barH", 0),
        {"normal": n, "large": lg, "xlarge": xl})
    await pg.evaluate("()=>{window.__CX=4;}")
    await pg.evaluate(BOARD_SETUP_JS)
    await pg.wait_for_timeout(200)
    rx = await pg.evaluate(BOARD_MEASURE_JS)
    chk(f"[{tag}] 거절/취소 카운트 있는 상태(has-reject) 특대도 겹침 0(좌↔금액 {rx.get('overlapLA')} · 금액↔우 {rx.get('overlapAR')}) · 넘침 0",
        rx.get("hasReject") is True and rx.get("overlapLA", 1) < 0 and rx.get("overlapAR", 1) < 0 and rx.get("barSW", 0) <= rx.get("barCW", 0) + 1, rx)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

async def run_v4384_board_persist(b, theme):
    tag = f"v4384_board_persist_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme, extra_settings={"boardFontSize": "xlarge"})
    r = await pg.evaluate("()=>({ds:document.documentElement.dataset.boardSize||'', saved:(window.__rider.state.settings||{}).boardFontSize||''})")
    chk(f"[{tag}] 저장된 boardFontSize=xlarge 로 부팅 → html[data-board-size=xlarge] 즉시 적용",
        r.get("ds") == "xlarge" and r.get("saved") == "xlarge" and len(errs) == 0, r)
    await ctx.close()

# ─────────────────────────── 10) v4.3.83 헤드업 배너 조건 경고 ───────────────────────────
async def run_v4384_headsup(b, theme):
    tag = f"v4384_headsup_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(400)
    def mock(diag):
        return """()=>{const o=Object.assign({getOverlaySide:()=>'left',getSignatureSoundOn:()=>'1',wasSignaturePlayed:()=>false,startSoundAllowed:()=>true}, window.AndroidRider||{});
          const D=%s; o.getDeliveryLaunchDiag=()=>JSON.stringify(D); o.testDeliveryLaunchAlert=()=>JSON.stringify({ok:true,msg:'테스트 알림을 보냈어요 · '+(D.warn||'')});
          window.AndroidRider=o; window.__rider.state.native=o; try{window.__rider.actions.switchScreen('settings');}catch(e){} }""" % json.dumps(diag, ensure_ascii=False)
    await pg.evaluate(mock({"noti": True, "chan": 2, "mode": "prompt", "driving": False, "dnd": False, "headsUp": False, "warn": "채널 중요도가 낮음(2) — 상단 팝업(헤드업)이 안 떠요 · 기기 설정에서 알림을 '높음'으로 바꿔 주세요"}))
    await pg.wait_for_timeout(350)
    low = await pg.evaluate("()=>{const e=document.querySelector('#st-launch-state'); return {txt:e?e.textContent:'' , warn:e?e.classList.contains('warn'):false};}")
    chk(f"[{tag}] 채널 중요도 2(<4) → 설정 상태줄에 경고 문구('채널 중요도가 낮음') 노출 + warn 클래스",
        "채널 중요도가 낮음" in (low.get("txt") or "") and "헤드업" in (low.get("txt") or "") and low.get("warn") is True, low)
    await pg.evaluate(mock({"noti": True, "chan": 4, "mode": "prompt", "driving": False, "dnd": False, "headsUp": True, "warn": ""}))
    await pg.wait_for_timeout(350)
    hi = await pg.evaluate("()=>{const e=document.querySelector('#st-launch-state'); return {txt:e?e.textContent:'' , warn:e?e.classList.contains('warn'):false};}")
    chk(f"[{tag}] 채널 중요도 4(높음) · DND 아님 → '높음(소리·헤드업)' 표시 · warn 없음",
        "높음(소리·헤드업)" in (hi.get("txt") or "") and "채널 중요도가 낮음" not in (hi.get("txt") or "") and hi.get("warn") is False, hi)
    await pg.evaluate(mock({"noti": True, "chan": 4, "mode": "prompt", "driving": False, "dnd": True, "headsUp": False, "warn": "방해 금지 모드가 켜져 있어 상단 팝업이 안 떠요"}))
    await pg.wait_for_timeout(350)
    dnd = await pg.evaluate("()=>{const e=document.querySelector('#st-launch-state'); return {txt:e?e.textContent:'' , warn:e?e.classList.contains('warn'):false};}")
    chk(f"[{tag}] 방해 금지(DND) 켜짐 → '방해 금지 모드' 경고 문구 + warn 클래스",
        "방해 금지 모드" in (dnd.get("txt") or "") and dnd.get("warn") is True, dnd)
    await pg.evaluate(mock({"noti": True, "chan": 2, "mode": "prompt", "driving": False, "dnd": False, "headsUp": False, "warn": "채널 중요도가 낮음(2) — 상단 팝업(헤드업)이 안 떠요 · 기기 설정에서 알림을 '높음'으로 바꿔 주세요"}))
    await pg.wait_for_timeout(250)
    await pg.evaluate("()=>{const b=document.querySelector('#st-launch-test'); if(b) b.click();}")
    await pg.wait_for_timeout(350)
    toast = await pg.evaluate("()=>{const t=document.querySelector('#toast-root .toast'); return t?t.textContent:'';}")
    chk(f"[{tag}] 알림 테스트 결과 메시지에 '상단 팝업(헤드업)' 경고 포함",
        "헤드업" in (toast or "") and "채널 중요도가 낮음" in (toast or ""), toast)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── 11) v4.3.84 대기업 미니멀 현황판 (색점 제거 · 금액 히어로) ───────────────────────────
BOARD_V84_SETUP_JS = r"""()=>{
  const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
  const day=window.__rider.getState().today.date, dk=day.replace(/-/g,'');
  S.ledger.deliveries=[]; S.ledger.missions=[]; S.ledger.inflight={day,n:0,doneSeen:0};
  S.ledger.missions=[{id:'m1',at:now-1000,app:'배민',name:'배민 배달미션',amount:31850,auto:true,type:'mission',missionKey:'mk1',count:0}];
  const cx=window.__CX||0;
  const live={v:4382,day:dk,enabled:true,connected:true,live:{v:4382,day:dk,accept:16,progress:0,done:33,cancel:0,reject:cx,amount:211280,todayCount:33,todayAmount:211280,todayEarnings:211280,earningsSource:'baemin_access_today',earningsAt:now-1000,screenCount:33,at:now-1000}};
  try{A.applyAccessibilityState(live);}catch(e){}
  try{const l=live.live; A.applyAccessibilityState({...live, live:{...l}});}catch(e){}
  const df=(S.ledger.inflight&&S.ledger.inflight.day)||day;
  S.ledger.inflight={day:df,n:9,doneSeen:33};
  try{A.renderMapOverlays();}catch(e){}
  return A.unifiedTodayTotals(day);
}"""
BOARD_V84_MEASURE_JS = r"""()=>{
  const R=(el)=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1)};};
  const q=(s)=>document.querySelector(s);
  const bar=q('#map-stage-bar'); const L=q('#map-stage-left'); const A=q('#map-stage-amt'); const Rr=q('#map-stage-right');
  const fs=(el)=>el?parseFloat(getComputedStyle(el).fontSize):0;
  const col=(el)=>el?getComputedStyle(el).color:'';
  const lbl=bar?bar.querySelector('.msb2grp .msb2'):null; const num=bar?bar.querySelector('#map-stage-done b'):null; const amt=q('#map-stage-amt b');
  const lR=R(L), aR=R(A), rR=R(Rr), bR=R(bar);
  const dots=[...bar.querySelectorAll('.msb2 i')].filter(e=>getComputedStyle(e).display!=='none').length;
  const econDots=[...document.querySelectorAll('#map-iocard .map-econ-chip .mei-dot')].filter(e=>getComputedStyle(e).display!=='none').length;
  const amtBox=(()=>{const cs=A?getComputedStyle(A):null; return cs?{bg:cs.backgroundColor,bw:cs.borderTopWidth,b:cs.boxShadow}:null;})();
  return {dataset:document.documentElement.dataset.boardSize||'', fsLbl:fs(lbl), fsNum:fs(num), fsAmt:fs(amt), colLbl:col(lbl), colNum:col(num), colAmt:col(amt),
    barH:bR?bR.h:0, barW:bR?bR.w:0, overlapLA:(lR&&aR)?+(lR.r-aR.x).toFixed(1):null, overlapAR:(aR&&rR)?+(aR.r-rR.x).toFixed(1):null,
    barSW:bar?bar.scrollWidth:0, barCW:bar?bar.clientWidth:0, hasReject:bar?bar.classList.contains('has-reject'):false,
    dots, econDots, amtBox, txt:(bar?bar.innerText.replace(/\s+/g,' ').trim():'')};}"""

async def run_v4384_board_minimal(b, w, h, theme):
    tag = f"v4384_boardmin_{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('map');}catch(e){};}")
    await pg.evaluate("()=>{window.__CX=0;}")
    await pg.wait_for_timeout(200)
    await pg.evaluate(BOARD_V84_SETUP_JS)
    await pg.wait_for_timeout(2100)   # v4.3.84: 완료 증가 직후 파란 점멸(1.8초)이 끝난 차분한 기본 숫자색 측정
    m = {}
    for k in ("normal", "large", "xlarge"):
        if k != "normal":
            await pg.evaluate(f"()=>{{const S=window.__rider.state; S.settings.boardFontSize='{k}'; document.documentElement.dataset.boardSize='{k}'; try{{window.__rider.actions.renderMapOverlays();}}catch(e){{}};}}")
            await pg.evaluate(BOARD_V84_SETUP_JS)
            await pg.wait_for_timeout(200)
        await hide_modals(pg)
        m[k] = await pg.evaluate(BOARD_V84_MEASURE_JS)
    n, lg, xl = m["normal"], m["large"], m["xlarge"]
    chk(f"[{tag}] 색점 0: 단계 램프 점(.msb2 i) + MAX·RPM 점(.mei-dot) 전부 숨김 (기본 {n.get('dots')}/{n.get('econDots')} · 크게 {lg.get('dots')}/{lg.get('econDots')} · 특대 {xl.get('dots')}/{xl.get('econDots')})",
        n.get("dots") == 0 and n.get("econDots") == 0 and lg.get("dots") == 0 and lg.get("econDots") == 0 and xl.get("dots") == 0 and xl.get("econDots") == 0, {"n": [n.get("dots"), n.get("econDots")]})
    exp_num = "rgb(245, 246, 248)" if theme == "dark" else "rgb(20, 24, 31)"
    chk(f"[{tag}] 미니멀 타이포 위계(기본): 라벨 {n.get('fsLbl')}px muted({n.get('colLbl')}) < 숫자 {n.get('fsNum')}px({n.get('colNum')}) < 금액 {n.get('fsAmt')}px 히어로 · 금액 상자(bg/border) 없음",
        n.get("fsAmt", 0) > n.get("fsNum", 0) > n.get("fsLbl", 0) and n.get("colLbl") == "rgb(140, 149, 166)" and n.get("colNum") == exp_num
        and (n.get("amtBox") or {}).get("bg") == "rgba(0, 0, 0, 0)" and (n.get("amtBox") or {}).get("bw") == "0px", n)
    exp_amt = "rgb(255, 209, 102)" if theme == "dark" else "rgb(138, 98, 0)"
    chk(f"[{tag}] 금액 골드 히어로 색상({exp_amt}) · 텍스트 '243,130원' · 수락 16 · 픽업 9 · 완료 33",
        n.get("colAmt") == exp_amt and "243,130원" in (n.get("txt") or "") and "수락 16" in (n.get("txt") or "") and "픽업 9" in (n.get("txt") or "") and "완료 33" in (n.get("txt") or ""), {"txt": n.get("txt"), "colAmt": n.get("colAmt")})
    chk(f"[{tag}] 글씨 크기 3단계 100% 호환: 크게(라벨 {lg.get('fsLbl')}·숫자 {lg.get('fsNum')}·금액 {lg.get('fsAmt')}) · 특대(라벨 {xl.get('fsLbl')}·숫자 {xl.get('fsNum')}·금액 {xl.get('fsAmt')}) · 바 높이 {n.get('barH')}→{lg.get('barH')}→{xl.get('barH')}",
        lg.get("fsLbl", 0) > n.get("fsLbl", 0) and xl.get("fsLbl", 0) > lg.get("fsLbl", 0)
        and lg.get("fsNum", 0) > n.get("fsNum", 0) and xl.get("fsNum", 0) > lg.get("fsNum", 0)
        and lg.get("fsAmt", 0) > n.get("fsAmt", 0) and xl.get("fsAmt", 0) > lg.get("fsAmt", 0)
        and xl.get("barH", 0) > lg.get("barH", 0) > n.get("barH", 0), {"n": n, "lg": lg, "xl": xl})
    chk(f"[{tag}] 겹침 0 · 넘침 0: 기본(좌↔금액 {n.get('overlapLA')} · 금액↔우 {n.get('overlapAR')}) · 크게({lg.get('overlapLA')} · {lg.get('overlapAR')}) · 특대({xl.get('overlapLA')} · {xl.get('overlapAR')}) · scrollWidth≤clientWidth",
        n.get("overlapLA", 1) < 0 and n.get("overlapAR", 1) < 0 and lg.get("overlapLA", 1) < 0 and lg.get("overlapAR", 1) < 0
        and xl.get("overlapLA", 1) < 0 and xl.get("overlapAR", 1) < 0
        and n.get("barSW", 0) <= n.get("barCW", 0) + 1 and lg.get("barSW", 0) <= lg.get("barCW", 0) + 1 and xl.get("barSW", 0) <= xl.get("barCW", 0) + 1,
        {"n": [n.get("overlapLA"), n.get("overlapAR"), n.get("barSW"), n.get("barCW")], "xl": [xl.get("overlapLA"), xl.get("overlapAR"), xl.get("barSW"), xl.get("barCW")]})
    # 거절 3건 상태(has-reject) — 특대
    await pg.evaluate("()=>{window.__CX=3;}")
    await pg.evaluate("()=>{const S=window.__rider.state; S.settings.boardFontSize='xlarge'; document.documentElement.dataset.boardSize='xlarge';}")
    await pg.evaluate(BOARD_V84_SETUP_JS)
    await pg.wait_for_timeout(250)
    rx = await pg.evaluate(BOARD_V84_MEASURE_JS)
    chk(f"[{tag}] 거절 3건(has-reject) 특대도 겹침 0(좌↔금액 {rx.get('overlapLA')} · 금액↔우 {rx.get('overlapAR')}) · 넘침 0 · 거절 3 표시",
        rx.get("hasReject") is True and rx.get("overlapLA", 1) < 0 and rx.get("overlapAR", 1) < 0 and rx.get("barSW", 0) <= rx.get("barCW", 0) + 1 and "거절 3" in (rx.get("txt") or ""), rx)
    if theme == "dark" and (w, h) == (384, 772):
        await pg.evaluate("()=>{const S=window.__rider.state; S.settings.boardFontSize='normal'; document.documentElement.dataset.boardSize='normal';}")
        await pg.evaluate("()=>{window.__CX=0;}")
        await pg.evaluate(BOARD_V84_SETUP_JS)
        await pg.wait_for_timeout(1200)
        await hide_modals(pg)
        await shoot(pg, "board_minimal_384x772_dark.png")
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 12) v4.3.84 플로팅 [● 완료건수 | 금액] 미리보기 ───────────────────────────
FLOAT_V84_JS = r"""()=>{
  const q=(s)=>document.querySelector(s); const hud=q('#fp-hud');
  const txt=(el)=>el?el.innerText.replace(/\s+/g,' ').trim():'';
  const has=(s)=>!!(hud&&hud.querySelector(s));
  return {hud:!!hud, live:has('.fp-live'), cnt:txt(hud&&hud.querySelector('.fp-cnt')), amt:txt(hud&&hud.querySelector('.fp-amt')), speed:has('.fp-speed'),
    hair:has('.fp-hair'), txt:txt(hud), html:(hud?hud.innerHTML:'').slice(0,500), badge:txt(q('#fp-badge'))};}"""

async def run_v4384_float_preview(b):
    tag = "v4384_floatprev_384x772_dark"
    ctx, pg, errs = await prep(b, 384, 772, "dark")
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(600)
    await hide_modals(pg)
    await pg.wait_for_timeout(200)
    m = await pg.evaluate(FLOAT_V84_JS)
    chk(f"[{tag}] 미리보기(중): [●] 24건 | 152,000원 — 초록 점(.fp-live) + 완료건수 24건 + 구분선 + 금액 152,000원 · 속도(km/h) 0",
        m.get("hud") and m.get("live") and m.get("cnt") == "24건" and m.get("amt") == "152,000원" and m.get("hair") and m.get("speed") is False and "km/h" not in (m.get("txt") or ""), m)
    inter = await pg.evaluate(r"""()=>{const q=(s)=>document.querySelector(s);
      const bLarge=[...document.querySelectorAll('#st-hud-seg button')].find(b=>b.textContent.trim()==='대'); if(bLarge)bLarge.click();
      const large={speed:!!(q('#fp-hud')&&q('#fp-hud').querySelector('.fp-speed')), cnt:!!(q('#fp-hud')&&q('#fp-hud').querySelector('.fp-cnt')), txt:(q('#fp-hud')||{}).innerText||''};
      const bSmall=[...document.querySelectorAll('#st-hud-seg button')].find(b=>b.textContent.trim()==='소'); if(bSmall)bSmall.click();
      const hud=q('#fp-hud'); const small={speed:!!(hud&&hud.querySelector('.fp-speed')), live:!!(hud&&hud.querySelector('.fp-live')), cnt:(hud&&hud.querySelector('.fp-cnt')?hud.querySelector('.fp-cnt').textContent:''), amt:(hud&&hud.querySelector('.fp-amt')?hud.querySelector('.fp-amt').textContent:''), txt:(hud?hud.innerText.replace(/\s+/g,' ').trim():'')};
      const bMed=[...document.querySelectorAll('#st-hud-seg button')].find(b=>b.textContent.trim()==='중'); if(bMed)bMed.click();
      return {large, small};}""")
    sm = inter.get("small") or {}
    chk(f"[{tag}] 크기 전환: 소 — 속도 없음 · [●] 24건 | 152,000원 / 대 — 확장 카드는 속도(large) 유지",
        sm.get("speed") is False and sm.get("live") is True and sm.get("cnt") == "24건" and sm.get("amt") == "152,000원" and "km/h" not in (sm.get("txt") or "")
        and (inter.get("large") or {}).get("speed") is True, inter)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 13) v4.3.84 채팅방 [+ 복구 · 뉴스 숨김 · 풀폭 헤더/음성통화 바] ───────────────────────────
CHAT_ROOM_V84_JS = r"""()=>{
  const R=window.__rider, S=R.state;
  S.backend=S.backend||{};
  S.backend.messages=[{id:'m1',from:'other',name:'배부장',text:'v4.3.84 확인하자',at:Date.now()-60000},{id:'m2',from:'me',name:'배부장',text:'메뉴 사라짐',at:Date.now()-30000}];
  S.room={code:'TEST84',name:'맥시멈',type:'group',hostId:'me',pin:'1234'};
  S.chatMode='group'; S.settings.chatMode='group'; S.chatListOpen=false;
  const sc=document.querySelector('#screen-chat'); if(sc) sc.classList.remove('chat-listview');
  try{R.actions.switchScreen('chat');}catch(e){}
  try{R.actions.renderChatHead();}catch(e){}
  try{R.actions.renderChat();}catch(e){}
  return true;
}"""
CHAT_ROOM_V84_MEASURE = r"""()=>{
  const R=(s)=>{const el=document.querySelector(s); if(!el) return null; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1),disp:cs.display,vis:cs.visibility};};
  const q=(s)=>document.querySelector(s);
  const sc=q('#screen-chat');
  const tops=(sel)=>[...document.querySelectorAll(sel)].map(e=>Math.round(e.getBoundingClientRect().top));
  const bc=q('#chat-back-list')?R('#chat-back-list'):null;
  return {cls:sc?sc.className:'', name:(q('#room-name')||{}).textContent||'', chatNews:R('#chat-news-wrap'), ticker:R('#chat-news-ticker'),
    head:R('#chat-head'), back:R('#chat-back-list'), info:R('#chat-room-info'), inv:H('#room-invite-btn'), menu:H('#room-menu-btn'),
    voice:R('#voice-bar'), vjoin:R('#vb-join'), vgo:H('.vb2-go'), vtxt:H('.vb2-txt'),
    compose:R('#chat-compose'), plus:R('#btn-chat-more'), input:R('#chat-input'), ptt:R('#ptt-btn'), send:R('#btn-chat-send'),
    headTops:tops('#chat-head .chat-back-btn, #chat-head .chat-room-info, #room-invite-btn, #room-menu-btn'),
    voiceTops:[...document.querySelectorAll('#voice-bar .vb2-ico, #voice-bar .vb2-txt, #voice-bar .vb2-go')].map(e=>{const r=e.getBoundingClientRect(); return Math.round(r.top + r.height/2);}),
    scSW:sc?sc.scrollWidth:0, scCW:sc?sc.clientWidth:0, newsDisplay:q('#chat-news-wrap')?getComputedStyle(q('#chat-news-wrap')).display:'',
    plusAria:q('#btn-chat-more')?(q('#btn-chat-more').getAttribute('aria-label')||''):''};
  function H(s){const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {x:+r.x.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),r:+r.right.toFixed(1),t:+r.top.toFixed(1)};}
}"""

async def run_v4384_chat_room(b, w, h, theme):
    tag = f"v4384_chatroom_{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    await pg.evaluate(CHAT_ROOM_V84_JS)
    await pg.wait_for_timeout(280)
    await hide_modals(pg)
    await pg.wait_for_timeout(120)
    m = await pg.evaluate(CHAT_ROOM_V84_MEASURE)
    # room name may fall back to region if auto-join timer fires — re-set and re-measure the essentials once
    if m.get("name") != "맥시멈":
        await pg.evaluate(CHAT_ROOM_V84_JS)
        await pg.wait_for_timeout(180)
        m = await pg.evaluate(CHAT_ROOM_V84_MEASURE)
    plus, inp, ptt, send, head, voice, news = m.get("plus"), m.get("input"), m.get("ptt"), m.get("send"), m.get("head"), m.get("voice"), m.get("chatNews")
    chk(f"[{tag}] 뉴스 티커 채팅방 안에서는 완전 숨김: #chat-news-wrap display={m.get('newsDisplay')} · rect {news}",
        m.get("newsDisplay") == "none" and (news or {}).get("w", 0) == 0 and "chat-group" in (m.get("cls") or ""), {"disp": m.get("newsDisplay"), "news": news})
    chk(f"[{tag}] 헤더 풀폭 한 줄: x={head and head.get('x')} · w={head and head.get('w')} (화면 {w}) · 뒤로/이름/+초대/≡ 같은 줄(top {m.get('headTops')})",
        head and head.get("x") == 0 and abs((head.get("w") or 0) - w) <= 1 and len(m.get("headTops") or []) >= 3 and (max(m.get("headTops")) - min(m.get("headTops"))) <= 4, {"head": head, "tops": m.get("headTops")})
    chk(f"[{tag}] 음성통화 바 풀폭 한 줄: x={voice and voice.get('x')} · w={voice and voice.get('w')} · 아이콘/라벨/시작 중심선 같은 줄(centerY {m.get('voiceTops')})",
        voice and voice.get("x") == 0 and abs((voice.get("w") or 0) - w) <= 1 and len(m.get("voiceTops") or []) == 3 and (max(m.get("voiceTops")) - min(m.get("voiceTops"))) <= 4, {"voice": voice, "tops": m.get("voiceTops")})
    chk(f"[{tag}] 왼쪽 + 추가 버튼 복구: display={plus and plus.get('disp')} · x={plus and plus.get('x')} · w={plus and plus.get('w')} · 화면 안(x≥6, right≤{w}-6) · aria '{m.get('plusAria')}'",
        plus and plus.get("disp") != "none" and plus.get("x", -1) >= 6 and plus.get("r", 9999) <= w - 6 and plus.get("w") == 40 and plus.get("h") == 40 and "첨부" in (m.get("plusAria") or ""), plus)
    chk(f"[{tag}] 입력창 flex(1 1 0 · min-width 0): x={inp and inp.get('x')} · w={inp and inp.get('w')} · + 버튼 오른쪽에서 시작 · 마이크/전송 앞에서 끝남",
        inp and inp.get("x", 0) >= (plus or {}).get("r", 0) and inp.get("r", 9999) <= (ptt or {}).get("x", 0) + 1 and inp.get("w", 0) >= 120, {"inp": inp, "plus": plus, "ptt": ptt})
    chk(f"[{tag}] 우측 마이크·전송 40×40 고정 · 화면 밖으로 안 밀림: 마이크 x={ptt and ptt.get('x')} w={ptt and ptt.get('w')} · 전송 x={send and send.get('x')} w={send and send.get('w')} · right {send and send.get('r')} ≤ {w}",
        ptt and ptt.get("w") == 40 and ptt.get("h") == 40 and send and send.get("w") == 40 and send.get("h") == 40
        and (send.get("r") or 9999) <= w - 6 and (ptt.get("x") or 0) >= 0 and (send.get("x") or 0) >= (ptt.get("r") or 0) - 1,
        {"ptt": ptt, "send": send})
    chk(f"[{tag}] 가로 넘침 0: #screen-chat scrollWidth {m.get('scSW')} ≤ clientWidth {m.get('scCW')}+1 · 입력 줄 넘침 0",
        m.get("scSW", 0) <= m.get("scCW", 0) + 1 and (inp or {}).get("w", 0) > 100, {"sw": m.get("scSW"), "cw": m.get("scCW")})
    if theme == "dark" and (w, h) == (384, 772):
        await shoot(pg, "chat_room_384x772_dark.png")
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

# ─────────────────────────── 14) v4.3.84 채팅 목록 뉴스 티커(여기만 노출 · 배지↔제목 여백 +3px) ───────────────────────────
CHAT_LIST_V84_MEASURE = r"""()=>{
  const R=(s)=>{const el=document.querySelector(s); if(!el) return null; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1),disp:cs.display};};
  const q=(s)=>document.querySelector(s);
  const k=q('#chat-news-kicker'), t=q('#chat-news-track');
  const gap=(k&&t)?+(t.getBoundingClientRect().x - k.getBoundingClientRect().right).toFixed(1):null;
  return {cls:q('#screen-chat')?q('#screen-chat').className:'', chatNews:R('#chat-news-wrap'), ticker:R('#chat-news-ticker'), kicker:R('#chat-news-kicker'), track:R('#chat-news-track'),
    kickerText:k?k.textContent.trim():'', gap, title:(q('#chat-news-move .cnt-title')||{}).textContent||'', listVisible:!!q('#cc-list') && (q('#cc-list').getBoundingClientRect().height>0)};}"""

async def run_v4384_chat_list(b, theme):
    tag = f"v4384_chatlist_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('chat');}catch(e){}; try{window.__rider.actions.openChatListView();}catch(e){}}")
    await pg.wait_for_timeout(500)
    await hide_modals(pg)
    await pg.wait_for_timeout(150)
    m = await pg.evaluate(CHAT_LIST_V84_MEASURE)
    news, tick = m.get("chatNews"), m.get("ticker")
    chk(f"[{tag}] 채팅 목록에서는 뉴스 티커 노출: #chat-news-wrap display={news and news.get('disp')} · w={news and news.get('w')} · y={news and news.get('y')} · 목록(chat-listview) 위",
        m.get("cls", "").find("chat-listview") >= 0 and news and news.get("disp") == "flex" and (news.get("w") or 0) >= 380 and news.get("h", 0) >= 34, {"news": news, "cls": m.get("cls")})
    chk(f"[{tag}] 티커 안쪽 수납(좌우 12px) · 배지 '{m.get('kickerText')}' · 제목 '{str(m.get('title'))[:24]}' · 배지↔제목 좌측 여백 {m.get('gap')}px (8+3=11)",
        tick and tick.get("x", -1) >= 10 and tick.get("r", 9999) <= 384 - 10 and m.get("kickerText") in ("배달 뉴스", "이륜차 뉴스") and m.get("gap") is not None and m.get("gap", 0) >= 10 and m.get("gap", 0) <= 14, {"tick": tick, "gap": m.get("gap"), "kicker": m.get("kickerText")})
    if theme == "dark":
        await shoot(pg, "chat_list_384x772_dark.png")
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()

async def main():
    only = os.environ.get("E2E_ONLY", "")
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        if only in ("", "boot"):
            for theme in ["dark", "light"]:
                await run_boot(b, theme)
        if only in ("", "menu"):
            for w, h in [(360, 640), (360, 780), (384, 772)]:
                for theme in ["dark", "light"]:
                    await run_menu_ui(b, w, h, theme)
        if only in ("", "float"):
            for w, h in [(384, 772), (360, 780)]:
                for theme in ["dark", "light"]:
                    await run_settings_float(b, w, h, theme)
        if only in ("", "func"):
            for theme in ["dark", "light"]:
                await run_v4382_func(b, theme)
        if only in ("", "exclude"):
            await run_exclude_dom(b, "dark")
        if only in ("", "total"):
            for theme in ["dark", "light"]:
                await run_v4382_total_lock(b, theme)
        if only in ("", "five"):
            for theme in ["dark", "light"]:
                await run_v4382_fivestage(b, theme)
        if only in ("", "sound"):
            await run_v4384_sound(b)
        if only in ("", "ledger"):
            for w, h in [(360, 780), (384, 772)]:
                for theme in ["dark", "light"]:
                    await run_v4384_ledger(b, w, h, theme)
        if only in ("", "board"):
            for w, h in [(360, 780), (384, 772)]:
                for theme in ["dark", "light"]:
                    await run_v4384_board(b, w, h, theme)
            await run_v4384_board_persist(b, "dark")
        if only in ("", "headsup"):
            for theme in ["dark", "light"]:
                await run_v4384_headsup(b, theme)
        if only in ("", "boardmin"):
            for w, h in [(360, 780), (384, 772)]:
                for theme in ["dark", "light"]:
                    await run_v4384_board_minimal(b, w, h, theme)
        if only in ("", "floatprev"):
            await run_v4384_float_preview(b)
        if only in ("", "chatroom"):
            for w, h in [(360, 640), (360, 780), (384, 772)]:
                for theme in ["dark", "light"]:
                    await run_v4384_chat_room(b, w, h, theme)
        if only in ("", "chatlist"):
            for theme in ["dark", "light"]:
                await run_v4384_chat_list(b, theme)
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"])
    (OUT / f"results_e2e_{TAG}.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== v4.3.84 E2E [{TAG}]: {passed}/{len(RESULTS)} PASS (failed {len(RESULTS) - passed}) ====")
    raise SystemExit(0 if passed == len(RESULTS) else 1)

if __name__ == "__main__":
    asyncio.run(main())
