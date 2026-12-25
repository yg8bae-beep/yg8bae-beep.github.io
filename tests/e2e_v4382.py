#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.82 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)

  좌측 펼침 메뉴 콜맵 · 과속(과속 카메라 아이콘) · 화장실(WC 아이콘) · 주유 · 40px 슬림
  설정 ① 플로팅 위젯 단일 카드(실시간 미리보기 맨 위 · 알림 받기/자동 시작 · 1줄 토글 · 크기/투명도 · 384×772 한 화면)
  B마트 포장 완료 → done 차단 · offer 5초 시그니처 디듀프 · 배정 취소 픽업 불변 · 현황판 카운터 진단 로그 · 수입 제외 토글
  캡처: settings_floating_384x772_dark.png · menu_360x780_dark.png · store_exclude_360x780_dark.png
"""
import asyncio, functools, http.server, json, os, socketserver, threading, time
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
TAG = os.environ.get("E2E_TAG", "source")
OUT = Path("/workspace/scratch/v4382")
OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8882"))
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
        "rider_profile_v1": {"id": "rider_test_4382", "name": "배부장", "bike": "스탠다드 125", "photo": ""},
        "rider_settings_v2": {"uiSound": False, "signatureSoundOn": False, "devNoteSeen": 1, "theme": theme, "goalAmount": 150000, "goalCount": 15, "handSide": "left", "heatmapOn": False, "overlayOn": True},
        "rider_rooms_v2": [], "rider_dev_note_seen_v1": "1", "mxm_fortune_seen_day": "2026-12-26", "rider_attendance_notice_day": "2026-12-26",
        "rider_bike_v1": {"totalKm": 1234}, "rider_chat_policy_agreed_v1": 1,
        "mr_mode_garage_v1": {"mode": "delivery"},
        "rider_econ_v1": {"v": 1, "max": 0, "rpm": 124850, "inventory": {}, "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack", "badge": "", "effect": "ef_none", "figurine": "fig_01_m_pulse_white"}, "statusText": "", "attendance": {"days": [], "lastDay": ""}, "ledger": []},
        "rider_ledger_v1": {"deliveries": [], "expenses": [], "missions": [], "historySums": {}},
    }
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
        if u.endswith("/sw.js"):
            await r.continue_(); return
        if "/js/" in u or "/css/" in u or u.endswith("index.html") or u.endswith("/"):
            await r.continue_(); return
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
    tag = f"v4382_menu_{w}x{h}_{theme}"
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
    chk(f"[{tag}] 메뉴 9개 라벨: 내위치 · 주유 · 화장실 · 과속 · 센터 · 콜맵 · 음악 · 옵션 · 닫기 (실시간콜·카메라·주유소 0)",
        labs == ["내위치", "주유", "화장실", "과속", "센터", "콜맵", "음악", "옵션", "닫기"], labs)
    chk(f"[{tag}] 과속 작은 배지 '후방' 유지 → '과속 후방' 정렬 · 메뉴 항목 9개 모두 40px(장갑 터치 40~44) · 폭 동일",
        subs[3] == "후방" and all(it.get("h") == 40 for it in items) and len(set(it.get("w") for it in items)) == 1,
        {"subs": subs, "heights": [it.get("h") for it in items], "widths": [it.get("w") for it in items]})
    ic = menu.get("icons") or {}
    chk(f"[{tag}] 아이콘: 화장실=WC(svg.mc-svg-wc rect+W+C) · 과속=과속 단속 카메라(svg.mc-svg-speedcam · 폴/박스+렌즈+파형) · 선 두께 1.7~1.75",
        (ic.get("fab-rest") or {}).get("cls", "").find("mc-svg-wc") >= 0 and (ic.get("fab-cam") or {}).get("cls", "").find("mc-svg-speedcam") >= 0
        and (ic.get("fab-rest") or {}).get("sw") in ("1.7", "1.75") and (ic.get("fab-cam") or {}).get("sw") in ("1.7", "1.75")
        and (ic.get("fab-rest") or {}).get("paths", 0) >= 3 and (ic.get("fab-cam") or {}).get("paths", 0) >= 6,
        {"rest": ic.get("fab-rest"), "cam": ic.get("fab-cam")})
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
    tag = f"v4382_float_{w}x{h}_{theme}"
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
    tag = f"v4382_func_{theme}"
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
    tag = f"v4382_exclude_{theme}"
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
    tag = f"v4382_total_{theme}"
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
    tag = f"v4382_five_{theme}"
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
    tag = f"v4382_boot_{theme}"
    ctx, pg, errs = await prep(b, 360, 780, theme)
    v = await pg.evaluate("()=>window.__rider.getState().version")
    swv = await pg.evaluate("()=>fetch('./sw.js').then(r=>r.text()).then(t=>(t.match(/maximum-rider-shell-v\\d+/)||[])[0]||'')")
    info = await pg.evaluate("""async()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){} await new Promise(r=>setTimeout(r,300));
      const small=(document.querySelector('#app-info-head small')||{}).textContent||''; return {small};}""")
    chk(f"[{tag}] boot v4.3.82 · sw.js maximum-rider-shell-v107 · 설정 앱 정보 '웹 v4.3.82 (87)' · pageerror 0",
        v == "4.3.82" and swv == "maximum-rider-shell-v107" and ("웹 v4.3.82 (87)" in (info.get("small") or "")) and len(errs) == 0, {"v": v, "sw": swv, "small": info.get("small")})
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
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"])
    (OUT / f"results_e2e_{TAG}.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== v4.3.82 E2E [{TAG}]: {passed}/{len(RESULTS)} PASS (failed {len(RESULTS) - passed}) ====")
    raise SystemExit(0 if passed == len(RESULTS) else 1)

if __name__ == "__main__":
    asyncio.run(main())
