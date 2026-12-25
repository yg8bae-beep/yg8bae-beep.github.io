#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.85 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)

  P0-A  피규어 구매 불가 완치 — fig_02 구매·RPM 차감·인벤·장착(프리셋/대표 아바타) · 79종 전수 구매
  P1-A  피규어 등급 필터 일반 12 / 고급 6 / 에픽 6 분리 · 카드 tier-advanced/tier-epic 색 · 희귀도 정렬
  P1-B  라이더 장비 38종 무료 표기(◆ 가격 0) · 장착 0원 유지
  P1-C  드레스룸 [저장] 정직 토스트 · [아이템샵 둘러보기] 루프 안내
  P1-D  잠긴 칭호 버튼 = 해금 조건 요약 + 탭 토스트 · 잘림 0
  P1-E  피규어 샵 #fg-eqline → 장착창(로비) 이동
  P1-F  설정 진단 로그 버튼 2종 라벨 구분 · 실패 토스트 raw 코드 숨김
  P2    아이템샵 제목 3중 제거 · 전업 4탭 여백 · '기본으로' · '한곳에서' · 시작 사운드 라벨 · 미로그인 로그아웃 숨김 · 백업 파일명 KST · 설정 잘림 0
  캡처: shop_fig_buy_384x772_dark.png · shop_fig_filter_384x772_dark.png · settings_fixed_384x772_dark.png
"""
import asyncio, functools, http.server, json, os, socketserver, threading, time
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
TAG = os.environ.get("E2E_TAG", "source")
OUT = Path("/workspace/scratch/v4385")
OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8885"))
RESULTS = []


def chk(name, cond, detail=""):
    RESULTS.append({"name": name, "ok": bool(cond), "detail": str(detail)[:900]})
    print(("PASS  " if cond else "FAIL  ") + name + ((" · " + str(detail)[:300]) if detail != "" else ""))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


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


def econ_state(rpm=124850):
    return {"v": 1, "max": 0, "rpm": rpm, "inventory": {},
            "equipped": {"border": "bd_classic", "bubble": "bb_standard", "title": "tt_rookie", "skin": "sk_deepblack",
                         "badge": "", "effect": "ef_none", "figurine": "fig_01_m_pulse_white"},
            "statusText": "", "attendance": {"days": [], "lastDay": ""}, "ledger": []}


def init_script(theme, econ=None):
    _st = {"uiSound": False, "signatureSoundOn": False, "devNoteSeen": 1, "theme": theme,
           "goalAmount": 150000, "goalCount": 15, "handSide": "left", "heatmapOn": False, "overlayOn": True}
    les = {
        "rider_profile_v1": {"id": "rider_test_4385", "name": "배부장", "bike": "스탠다드 125", "photo": ""},
        "rider_settings_v2": _st,
        "rider_rooms_v2": [], "rider_dev_note_seen_v1": "1", "mxm_fortune_seen_day": "2026-12-26", "rider_attendance_notice_day": "2026-12-26",
        "rider_bike_v1": {"totalKm": 1234}, "rider_chat_policy_agreed_v1": 1,
        "mr_mode_garage_v1": {"mode": "delivery"},
        "rider_econ_v1": econ or econ_state(),
        "rider_ledger_v1": {"deliveries": [], "expenses": [], "missions": [], "historySums": {}},
    }
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(
        f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v, ensure_ascii=False), ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"


async def prep(b, w=384, h=772, theme="dark", econ=None, mode="casual"):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True,
                              accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()

    async def route_handler(r):
        u = r.request.url
        if "air-quality-api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps({"current": {"pm10": 55.0, "pm2_5": 20.0}})); return
        if "api.open-meteo.com" in u:
            await r.fulfill(status=200, content_type="application/json", body=json.dumps(weather_payload())); return
        if u.endswith("/sw.js"):
            await r.continue_(); return
        if "/js/" in u or "/css/" in u or u.endswith("index.html") or u.endswith("/") or u.endswith("manifest.webmanifest"):
            await r.continue_(); return
        if "/assets/" in u or "/img/" in u or "/data/" in u or "/vendor/" in u or "/icons/" in u:
            await r.continue_(); return
        await r.abort()

    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://overpass-api.de/**", "https://dapi.kakao.com/**",
              "https://*.tile.openstreetmap.org/**", "https://news.google.com/**", "https://nominatim.openstreetmap.org/**",
              "https://api.open-meteo.com/**", "https://air-quality-api.open-meteo.com/**"]:
        await ctx.route(u, route_handler)
    errs = []
    pg.on("pageerror", lambda e: errs.append("PE:" + str(e)))
    pg.on("console", lambda m: errs.append("CE:" + m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "Failed to load resource" not in m.text and "WebSocket connection to" not in m.text else None)
    await pg.add_init_script(init_script(theme, econ))
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=20000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=25000)
    await pg.wait_for_timeout(700)
    await hide_modals(pg)
    await pg.evaluate("""(mode)=>{const S=window.__rider.state; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:0,at:Date.now()}; S.driving=false; S.community.rooms=[]; S.community.loaded=true; S.community.loading=false; try{window.DualMode77.forceMode(mode);}catch(e){} S.screen='map';}""", mode)
    await pg.wait_for_timeout(500)
    return ctx, pg, errs


async def hide_modals(pg):
    try:
        await pg.evaluate("""()=>{['#dev-note-ok','#dev-note-x'].forEach(s=>{const b=document.querySelector(s); if(b&&b.offsetParent!==null) b.click();}); ['#fortune-modal','#attendance-modal','#notice-modal','#update-modal','#dev-note-modal','#intro-splash','#perm-banner'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.pointerEvents='none';}});}""")
        await pg.wait_for_timeout(120)
    except Exception:
        pass


async def shoot(pg, name):
    await hide_modals(pg)
    await pg.screenshot(path=str(OUT / name))


async def open_shop(pg, main=None):
    await pg.evaluate("()=>{try{window.ECON.openShop();}catch(e){}}")
    await pg.wait_for_timeout(500)
    if main:
        await pg.evaluate("(m)=>{const b=document.querySelector('#es-maintab-'+m); if(b) b.click();}", main)
        await pg.wait_for_timeout(450)


async def toast_text(pg):
    return await pg.evaluate("()=>{const t=[...document.querySelectorAll('.toast')]; return t.length?t[t.length-1].innerText:'';}")


# ─────────────────────────── 1) P0-A 피규어 구매 ───────────────────────────
async def run_fig_buy(b, theme="dark"):
    tag = f"v4385_figbuy_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await open_shop(pg, "fig")
    cards = await pg.evaluate("()=>({n:document.querySelectorAll('#fg-grid .fg-card').length, eq:window.ECON.actions.econFigEquippedId()})")
    chk(f"[{tag}] 피규어 샵 80종 렌더 · 현재 대표 fig_01", cards.get("n") == 80 and cards.get("eq") == "fig_01_m_pulse_white", cards)
    # fig_02 카드 → 상세
    await pg.evaluate("()=>{const c=[...document.querySelectorAll('#fg-grid .fg-card')].find(x=>x.dataset.figId==='fig_02_f_pulse_white'); if(c) c.click();}")
    await pg.wait_for_timeout(600)
    d = await pg.evaluate("""()=>{const b=document.querySelector('#fgd-action'); const st=window.ECON.getState();
      return {sheet:!!document.querySelector('#fg-detail'), act:b?b.dataset.fgdAction:'', btn:b?b.textContent.trim():'', rpm:st.rpm, inv:JSON.stringify(st.inventory||[]).length};}""")
    chk(f"[{tag}] fig_02 상세: [구매 · 장착 (190 RPM)] 버튼 · act=buy · RPM 124,850 (차감 전)", d.get("sheet") and d.get("act") == "buy" and "190 RPM" in (d.get("btn") or "") and d.get("rpm") == 124850, d)
    await pg.click("#fgd-action")
    await pg.wait_for_timeout(650)
    a = await pg.evaluate("""()=>{const st=window.ECON.getState(); const D=window.DualMode77; const pf=D.presetOf(D.mode()).items||{};
      const hero=(document.querySelector('.v77-stageinfo .name b')||{}).textContent||'';
      return {rpm:st.rpm, inv:JSON.stringify(st.inventory||[]), eq:st.equipped.figurine, ds:document.documentElement.dataset.econFigurine,
        presetFig:pf.figurine, avatar:pf.avatar, hero, toast:(document.querySelector('.toast')||{}).innerText||'',
        sheetOpen:!!document.querySelector('#fg-detail'), eqlineName:(document.querySelector('#fg-eq-name')||{}).textContent||''};}""")
    chk(f"[{tag}] fig_02 구매 후 RPM 124,850 → 124,660 (190 차감)", a.get("rpm") == 124660, a.get("rpm"))
    chk(f"[{tag}] fig_02 인벤 추가 · E.equipped.figurine=fig_02 · dataset.econFigurine=fig_02", "fig_02_f_pulse_white" in (a.get("inv") or "") and a.get("eq") == "fig_02_f_pulse_white" and a.get("ds") == "fig_02_f_pulse_white", {k: a.get(k) for k in ("inv", "eq", "ds")})
    chk(f"[{tag}] fig_02 장착 완료: DualMode77 프리셋 figurine=fig_02 · avatar=fig · 상단 스테이지 이름 갱신 · eqline 갱신",
        a.get("presetFig") == "fig_02_f_pulse_white" and a.get("avatar") == "fig" and "미소 라이더" in (a.get("hero") or "") and "미소 라이더" in (a.get("eqlineName") or ""),
        {k: a.get(k) for k in ("presetFig", "avatar", "hero", "eqlineName")})
    chk(f"[{tag}] 구매 완료 토스트('… 구매 완료 · 바로 장착됐어요') · 상세 시트 닫힘", "구매 완료" in (a.get("toast") or "") and a.get("sheetOpen") is False, a.get("toast"))
    if theme == "dark":
        await shoot(pg, "shop_fig_buy_384x772_dark.png")
    # 카드 표시: fig_02 → 장착 중 · 보유
    c2 = await pg.evaluate("""()=>{const c=[...document.querySelectorAll('#fg-grid .fg-card')].find(x=>x.dataset.figId==='fig_02_f_pulse_white');
      return {cls:c?c.className:'', chip:(c&&c.querySelector('.fg-chip')||{}).textContent||''};}""")
    chk(f"[{tag}] fig_02 카드 '장착 중' 칩 · equipped/owned 클래스", "equipped" in (c2.get("cls") or "") and (c2.get("chip") or "") == "장착 중", c2)
    if theme == "dark":
        await pg.evaluate("()=>{const c=[...document.querySelectorAll('#fg-grid .fg-card')].find(x=>x.dataset.figId==='fig_02_f_pulse_white'); if(c) c.scrollIntoView({block:'center'});}")
        await pg.wait_for_timeout(250)
        await shoot(pg, "shop_fig_buy_equipped_384x772_dark.png")
    # 연속 2번째(다른 등급 fig_41 epic 1,250) 구매 — 에픽 카드도 구매 경로 정상
    await pg.evaluate("()=>{const c=[...document.querySelectorAll('#fg-grid .fg-card')].find(x=>x.dataset.figId==='fig_41_m_epic_neon'); if(c) c.click();}")
    await pg.wait_for_timeout(500)
    await pg.click("#fgd-action")
    await pg.wait_for_timeout(600)
    b2 = await pg.evaluate("()=>{const st=window.ECON.getState(); return {rpm:st.rpm, eq:st.equipped.figurine, ds:document.documentElement.dataset.econFigurine};}")
    chk(f"[{tag}] 에픽 fig_41(1,250 RPM) 구매: 124,660 → 123,410 · 장착 fig_41", b2.get("rpm") == 123410 and b2.get("eq") == "fig_41_m_epic_neon" and b2.get("ds") == "fig_41_m_epic_neon", b2)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


async def run_fig_all79(b):
    tag = "v4385_fig79"
    ctx, pg, errs = await prep(b, 384, 772, "dark", econ=econ_state(rpm=999999999))
    res = await pg.evaluate("""async()=>{
      const ids = window.ECON.actions.econFigAll().filter(x=>!x.default).map(x=>x.id);
      let ok=0, fail=[]; const spent0=window.ECON.getState().rpm;
      for(const id of ids){ const r = await window.ECON.actions.econPurchase(id); if(r&&r.ok) ok++; else fail.push(id+':'+(r&&r.code)); }
      const st=window.ECON.getState(); const inv=JSON.stringify(st.inventory||[]);
      const missing = ids.filter(id=>inv.indexOf(id)<0);
      return {total:ids.length, ok, fail:fail.slice(0,5), missing:missing.slice(0,5), rpm:st.rpm, spent:spent0-st.rpm, eq:st.equipped.figurine};}""")
    chk(f"[{tag}] 피규어 기본 1종 제외 79종 전수 구매 성공 (ok=79 · 실패 0)", res.get("total") == 79 and res.get("ok") == 79 and not res.get("fail"), res)
    chk(f"[{tag}] 79종 전부 인벤 포함 · RPM 정확히 차감 · 마지막 구매 피규어 장착", res.get("missing") == [] and res.get("spent", 0) > 0 and res.get("rpm") == 999999999 - res.get("spent", 0) and bool(res.get("eq")), {k: res.get(k) for k in ("missing", "spent", "rpm", "eq")})
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── 2) P1-A 등급 필터 ───────────────────────────
async def run_fig_filter(b, theme="dark"):
    tag = f"v4385_figfilter_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await open_shop(pg, "fig")
    counts = {}
    for key in ["all", "common", "advanced", "epic"]:
        await pg.evaluate("(k)=>{const b=document.querySelector('#fg-filter-chips [data-fg-filter=\"'+k+'\"]'); if(b) b.click();}", key)
        await pg.wait_for_timeout(220)
        r = await pg.evaluate("""()=>{const c=[...document.querySelectorAll('#fg-grid .fg-card')]; return {n:c.length, rar:[...new Set(c.map(x=>x.dataset.figRarity))], cls:c.slice(0,1).map(x=>x.className)};}""")
        counts[key] = r
    chk(f"[{tag}] 등급 필터: 전체 80 · 일반 12 · 고급 6 · 에픽 6 (서로 다른 목록)", counts["all"].get("n") == 80 and counts["common"].get("n") == 12 and counts["advanced"].get("n") == 6 and counts["epic"].get("n") == 6, {k: v.get("n") for k, v in counts.items()})
    chk(f"[{tag}] 고급 카드 = rar-advanced tier-advanced · 에픽 카드 = rar-epic tier-epic · 일반 = tier-common",
        counts["advanced"].get("rar") == ["advanced"] and counts["epic"].get("rar") == ["epic"] and counts["common"].get("rar") == ["common"]
        and "tier-advanced" in counts["advanced"]["cls"][0] and "tier-epic" in counts["epic"]["cls"][0] and "tier-common" in counts["common"]["cls"][0],
        {k: counts[k].get("cls") for k in ("common", "advanced", "epic")})
    # 카드 테두리 색·티어 변수 구분
    col = await pg.evaluate("""()=>{const pick=(k)=>{const b=document.querySelector('#fg-filter-chips [data-fg-filter="'+k+'"]'); b&&b.click(); const c=document.querySelector('#fg-grid .fg-card'); if(!c) return null; const cs=getComputedStyle(c); return {bc:cs.borderTopColor, tierC:cs.getPropertyValue('--tier-c').trim(), bg:cs.getPropertyValue('--tier-c2').trim()};};
      const out={}; for(const k of ['common','advanced','epic']){ out[k]=pick(k); } out._last=document.querySelector('#fg-grid .fg-card'); return out;}""")
    co = col.get("common") or {}; ad = col.get("advanced") or {}; ep = col.get("epic") or {}
    chk(f"[{tag}] 카드 테두리·티어 색 구분: 일반 #9AA3AF / 고급 #5EB48C / 에픽 #C878FF (borderColor·--tier-c 모두 다름)",
        co.get("tierC") == "#9AA3AF" and ad.get("tierC") == "#5EB48C" and ep.get("tierC") == "#C878FF" and co.get("bc") != ad.get("bc") and ad.get("bc") != ep.get("bc"),
        {"common": co, "advanced": ad, "epic": ep})
    # 희귀도 정렬 (rarity_desc 고정) — 등급 순서 단조 비증가
    await pg.evaluate("()=>{const b=document.querySelector('#fg-filter-chips [data-fg-filter=\"all\"]'); b&&b.click();}")
    await pg.wait_for_timeout(300)
    srt = await pg.evaluate("""()=>{const order=['common','advanced','rare','epic','unique','master','legend','grand','mythic','imperial','eternal','maximum_black'];
      const r=[...document.querySelectorAll('#fg-grid .fg-card')].map(c=>order.indexOf(c.dataset.figRarity));
      let ok=true; for(let i=1;i<r.length;i++) if(r[i]>r[i-1]) ok=false;
      const first=[...document.querySelectorAll('#fg-grid .fg-card')].slice(0,6).map(c=>c.dataset.figRarity);
      const advIdx=r.indexOf(order.indexOf('advanced')), rareIdx=r.indexOf(order.indexOf('rare')), epicIdx=r.indexOf(order.indexOf('epic'));
      return {ok, first, advIdx, rareIdx, epicIdx};}""")
    chk(f"[{tag}] 희귀도 높은 순 정렬: 등급 인덱스 단조 비증가 (에픽>레어>고급>일반 순서 · advanced 가 rare 보다 뒤)", srt.get("ok") and srt.get("advIdx", 0) > srt.get("rareIdx", 0) > srt.get("epicIdx", 0) > 0, srt)
    if theme == "dark":
        await pg.evaluate("()=>{const b=document.querySelector('#fg-filter-chips [data-fg-filter=\"advanced\"]'); b&&b.click();}")
        await pg.wait_for_timeout(350)
        await pg.evaluate("()=>{const c=document.querySelector('#fg-filter-chips'); if(c) c.scrollIntoView({block:'start'});}")
        await pg.wait_for_timeout(350)
        await shoot(pg, "shop_fig_filter_384x772_dark.png")
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── 3) P1-B 라이더 장비 무료 표기 ───────────────────────────
async def run_gear_free(b, theme="dark"):
    tag = f"v4385_gear_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme, mode="casual")
    await open_shop(pg, "gear")
    g = await pg.evaluate("""()=>{const cards=[...document.querySelectorAll('#tour-shop-grid .v77-card')];
      const prices=cards.map(c=>(c.querySelector('.v77-price')||{}).textContent.trim());
      const txt=document.querySelector('#tour-shop-grid').innerText;
      return {n:cards.length, prices:[...new Set(prices)], diamond:txt.indexOf('◆')>=0, rpmTxt:/[0-9,]+\\s*RPM/.test(txt),
        onCount:prices.filter(p=>p==='장착 중').length, listhead:(document.querySelector('.v77-listhead')||{}).innerText||''};}""")
    chk(f"[{tag}] 라이더 장비 38종 카드 가격 표기 = 무료/장착 중 (◆ RPM 가격 0건)", g.get("n") == 38 and set(g.get("prices") or []) <= {"무료", "장착 중"} and g.get("diamond") is False and g.get("rpmTxt") is False, g)
    chk(f"[{tag}] 라인업 안내 '무료 기본 제공(장착 0 RPM)' 표기", "무료 기본 제공" in (g.get("listhead") or ""), g.get("listhead"))
    # 장착 → RPM 차감 0 유지
    r = await pg.evaluate("""()=>{const c=[...document.querySelectorAll('#tour-shop-grid .v77-card')].find(x=>!x.classList.contains('on')); const id=c?c.dataset.tourPick:''; const before=window.ECON.getState().rpm; if(c) c.click(); return {id, before};}""")
    await pg.wait_for_timeout(500)
    r2 = await pg.evaluate("""()=>{const D=window.DualMode77; return {rpm:window.ECON.getState().rpm, bike:D.presetOf('casual').items.bike, toast:(document.querySelector('.toast')||{}).innerText||''};}""")
    chk(f"[{tag}] 장비 장착 동작 유지 · RPM 차감 0 (무료 정책과 표기 일치)", r2.get("rpm") == r.get("before") and r2.get("bike") == r.get("id") and "장착" in (r2.get("toast") or ""), {"id": r.get("id"), "after": r2, "before": r.get("before")})
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── 4) P1-C 드레스룸 정직 안내 ───────────────────────────
async def run_dressroom(b, theme="dark"):
    tag = f"v4385_dress_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme, mode="delivery")
    await open_shop(pg, "dress")
    await pg.wait_for_timeout(500)
    d = await pg.evaluate("""()=>{const tabs=[...document.querySelectorAll('#es-maintabs .es-maintab')].map(b=>({t:b.textContent.trim(), fs:parseFloat(getComputedStyle(b).fontSize), sw:b.scrollWidth, cw:b.clientWidth}));
      return {tabs, hint:(document.querySelector('.dr2-hint')||{}).textContent||'', empty:(document.querySelector('.dr2-empty')||{}).innerText||'',
        btn:(document.querySelector('[data-dr2-goshop]')||{}).textContent||'', cls:document.querySelector('#es-maintabs').className};}""")
    chk(f"[{tag}] 전업 4탭: 4개 모두 12px · scrollWidth≤clientWidth(빽빽함 해소) · es-maintabs-4 클래스",
        len(d.get("tabs") or []) == 4 and all(t.get("fs") == 12 and t.get("sw") <= t.get("cw") + 1 for t in d.get("tabs") or []) and "es-maintabs-4" in (d.get("cls") or ""),
        d.get("tabs"))
    chk(f"[{tag}] 드레스룸 안내문 정직: '지도·채팅·프로필에 반영' 주장 제거 · '다음 업데이트' 안내 · 버튼 '아이템샵 둘러보기'",
        "반영돼요" not in (d.get("hint") or "") and "다음 업데이트" in (d.get("hint") or "") and "다음 업데이트" in (d.get("empty") or "") and (d.get("btn") or "") == "아이템샵 둘러보기", {"hint": d.get("hint"), "empty": d.get("empty"), "btn": d.get("btn")})
    await pg.click("#dr2-save")
    await pg.wait_for_timeout(350)
    t1 = await toast_text(pg)
    chk(f"[{tag}] [저장] 토스트: 거짓 '지도·채팅·프로필에 반영됐어요' 0 · '다음 업데이트' 정직 안내", "반영됐어요" not in t1 and "다음 업데이트" in t1, t1)
    await pg.evaluate("()=>{const b=document.querySelector('[data-dr2-goshop]'); if(b) b.click();}")
    await pg.wait_for_timeout(500)
    t2 = await toast_text(pg)
    chk(f"[{tag}] [아이템샵 둘러보기] 탭: 루프 대신 '2.5D 파츠 159종 판매는 다음 업데이트' 안내 토스트", "2.5D 파츠 159종" in t2 and "다음 업데이트" in t2, t2)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── 5) P1-D 잠긴 칭호 조건 ───────────────────────────
async def run_locked_title(b, theme="dark"):
    tag = f"v4385_locked_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme, mode="casual")
    await open_shop(pg, "deco")
    await pg.evaluate("()=>{const b=document.querySelector('#es-type-chips [data-es-type=\"title\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(450)
    d = await pg.evaluate("""()=>{const btns=[...document.querySelectorAll('#es-grid .es-btn, #es-grid-ach .es-btn')];
      const locked=btns.filter(b=>b.dataset.esAction==='locked');
      const over=locked.filter(b=>b.scrollWidth>b.clientWidth+1);
      const labels=locked.map(b=>b.textContent.trim());
      const byId={}; locked.forEach(b=>byId[b.dataset.esItem]=b.textContent.trim());
      return {nLocked:locked.length, anyOneWord:labels.filter(t=>t==='잠김').length, over:over.length, disabled:locked.filter(b=>b.disabled).length,
        hasCondition:labels.filter(t=>/해금|시 해금/.test(t)).length,
        sample:{tt_max_emperor:byId.tt_max_emperor, tt_h_ten:byId.tt_h_ten, tt_dawn_king:byId.tt_dawn_king, tt_weekend_warrior:byId.tt_weekend_warrior, tt_allday_iron:byId.tt_allday_iron, bdg_att30:byId.bdg_att30},
        bodyJamgim:document.body.innerText.indexOf('잠김')>=0};}""")
    s = d.get("sample") or {}
    chk(f"[{tag}] 잠긴 칭호 버튼 {d.get('nLocked')}개 전부 해금 조건 요약 표기 ('잠김' 단어 라벨 0 · 잘림 0)",
        d.get("nLocked", 0) >= 20 and d.get("anyOneWord") == 0 and d.get("over") == 0 and d.get("hasCondition") == d.get("nLocked"), d)
    chk(f"[{tag}] 조건 샘플: 맥시멈 엠퍼러='365일 출석·운행 달성 시 해금' · 열 번째 도착='누적 배달 10건 달성 시 해금' · 새벽 첫콜='5~8시 운행 시 해금' · 주말 '주말 운행 5회 시 해금' · 올데이 '4대 시간대 운행 시 해금'",
        s.get("tt_max_emperor") == "365일 출석·운행 달성 시 해금" and s.get("tt_h_ten") == "누적 배달 10건 달성 시 해금" and s.get("tt_dawn_king") == "5~8시 운행 시 해금"
        and s.get("tt_weekend_warrior") == "주말 운행 5회 시 해금" and s.get("tt_allday_iron") == "4대 시간대 운행 시 해금", s)
    # 탭 → 상세 조건 토스트
    await pg.evaluate("()=>{const b=[...document.querySelectorAll('#es-grid .es-btn, #es-grid-ach .es-btn')].find(x=>x.dataset.esItem==='tt_h_ten'); if(b) b.click();}")
    await pg.wait_for_timeout(350)
    t = await toast_text(pg)
    chk(f"[{tag}] 잠긴 버튼 탭 → 조건 토스트('열 번째 도착 잠김 — 누적 배달 10건 달성 시 해금돼요 (현재 0/10건)')", "잠김 —" in t and "누적 배달 10건 달성 시 해금돼요" in t and "현재" in t, t)
    # 카드 상세(버튼 밖) → 구매 라벨 대신 조건
    await pg.evaluate("()=>{const c=document.querySelector('.es-card[data-es-item=\"tt_h_ten\"]'); if(c) c.click();}")
    await pg.wait_for_timeout(500)
    det = await pg.evaluate("()=>{const p=document.querySelector('#id-primary'); return {open:!!document.querySelector('.id-wrap'), btn:p?p.textContent.trim():'', dis:p?p.disabled:null};}")
    chk(f"[{tag}] 잠긴 칭호 상세 시트: 버튼 라벨도 조건 요약(구매·장착 문구 0) · disabled 유지", det.get("open") and det.get("btn") == "누적 배달 10건 달성 시 해금" and det.get("dis") is True, det)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── 6) P1-E #fg-eqline ───────────────────────────
async def run_eqline(b, theme="dark"):
    tag = f"v4385_eqline_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await open_shop(pg, "fig")
    e0 = await pg.evaluate("""()=>{const el=document.querySelector('#fg-eqline'); const cs=getComputedStyle(el); return {role:el.getAttribute('role'), tab:el.getAttribute('tabindex'), cur:cs.cursor, sheets:document.querySelectorAll('.sheet-backdrop').length};}""")
    chk(f"[{tag}] #fg-eqline: role=button · tabindex=0 · cursor:pointer", e0.get("role") == "button" and e0.get("tab") == "0" and e0.get("cur") == "pointer", e0)
    await pg.click("#fg-eqline")
    await pg.wait_for_timeout(900)
    e1 = await pg.evaluate("""()=>{const s=[...document.querySelectorAll('.sheet-backdrop')].map(x=>(x.querySelector('.sheet')||{}).className||'');
      return {sheets:s, lobby:!!document.querySelector('.v77-lobby'), heroBtn:!!document.querySelector('#v77-eq-hero-btn')};}""")
    chk(f"[{tag}] #fg-eqline 탭 → 장착창(게임 로비) 열림 (sheet-v77-equip · v77-lobby · 대표 아바타 버튼)", any("sheet-v77-equip" in x for x in (e1.get("sheets") or [])) and e1.get("lobby") and e1.get("heroBtn"), e1)
    if e1.get("heroBtn"):
        await pg.click("#v77-eq-hero-btn")
        await pg.wait_for_timeout(500)
        pk = await pg.evaluate("()=>{const p=document.querySelector('.v77-picker[data-v77-slot=\"figurine\"]'); return {open:!!p, rows:document.querySelectorAll('[data-v77-fig]').length, title:(document.querySelector('.sheet-backdrop:last-child h2')||{}).textContent||''};}")
        chk(f"[{tag}] 장착창 '대표 아바타' 버튼 → 보유 피규어 피커 열림", pk.get("open") and pk.get("rows", 0) >= 1, pk)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── 7) 아이템샵 제목 중복 ───────────────────────────
async def run_shop_title(b, theme="dark"):
    tag = f"v4385_title_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await open_shop(pg, None)
    d = await pg.evaluate("""()=>{const sh=document.querySelector('.sheet-econ'); const head=sh?sh.querySelector('.sheet-head'):null;
      const vis=head?getComputedStyle(head).display!=='none':false;
      const tabs=[...document.querySelectorAll('#econ-tabs .econ-tab')].map(b=>b.textContent.trim());
      const h=(document.querySelector('.v77-title b')||{}).textContent||'';
      const small=(document.querySelector('.v77-title small')||{}).textContent||'';
      const heads=[...document.querySelectorAll('.sheet-econ h1,.sheet-econ h2,.sheet-econ h3,.sheet-econ .v77-title b,.sheet-econ .econ-tab')].filter(e=>e.offsetParent!==null).map(e=>e.textContent.trim());
      return {vis, tabs, h, small, heads, aria:sh?sh.getAttribute('aria-label'):''};}""")
    chk(f"[{tag}] 아이템샵 제목 단일: 시트 머리 숨김 · 탭 [RPM | MAX] · 헤더 'MAXIMUM RIDER / 아이템샵' 한 곳만",
        d.get("vis") is False and d.get("tabs") == ["RPM", "MAX"] and d.get("h") == "아이템샵" and d.get("small") == "MAXIMUM RIDER"
        and (d.get("heads") or []).count("아이템샵") == 1, d)
    chk(f"[{tag}] 시트 aria-label='아이템샵' 유지(접근성)", d.get("aria") == "아이템샵", d.get("aria"))
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── 8) 설정 화면 전수 ───────────────────────────
async def run_settings(b, theme="dark"):
    tag = f"v4385_settings_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(700)
    await hide_modals(pg)
    s = await pg.evaluate("""()=>{const q=(x)=>document.querySelector(x); const T=(x)=>((q(x)||{}).textContent||'').trim();
      const leafClipped=[...document.querySelectorAll('#settings-body *')].filter(e=>e.children.length===0 && e.offsetParent!==null && e.scrollWidth>e.clientWidth+1).map(e=>({c:String(e.className).slice(0,30), t:e.textContent.slice(0,24), sw:e.scrollWidth, cw:e.clientWidth}));
      const small=q('#st-google-row .sgr-main small');
      return {send:T('#st-diag-send'), log:T('#st-diag-log'), logout:!!q('#st-logout'),
        soundTitle:T('#st-sound-card h3'), soundLabel:T('#st-sound-card .cr-txt'), soundBtn:T('#st-signature-preview'), soundBadge:T('#st-sound-badge'),
        accHint:T('#st-account-card .hint'), clipped:leafClipped.slice(0,8), nClip:leafClipped.length,
        smallSW:small?small.scrollWidth:0, smallCW:small?small.clientWidth:0,
        ver:T('#app-info-head small'), googleRole:q('#st-google-row').getAttribute('role'),
        groups:[...document.querySelectorAll('#settings-body .st-group-head')].map(e=>e.innerText.replace(/\\s+/g,' ').trim()),
        hasBasicRo:document.body.innerText.indexOf('기본로')>=0, hasLane:document.body.innerText.indexOf('에서 한곳에서')>=0};}""")
    chk(f"[{tag}] 진단 로그 버튼 2종 라벨 구분: '진단 로그 서버로 바로 전송' / '진단 로그 보기 · 복사 · 메일' (동일 라벨 0)",
        s.get("send") == "진단 로그 서버로 바로 전송" and s.get("log") == "진단 로그 보기 · 복사 · 메일", {"send": s.get("send"), "log": s.get("log")})
    chk(f"[{tag}] 미로그인 상태: [로그아웃] 버튼 숨김 (#st-logout 없음) · Google 계정 행 role=button",
        s.get("logout") is False and s.get("googleRole") == "button", {"logout": s.get("logout"), "role": s.get("googleRole")})
    chk(f"[{tag}] 시작 사운드 카드: 제목 '시작 사운드' vs 스위치 라벨 '스플래시에서 두둥 소프트 1회 재생' (중복 0) · 배지 켜짐/꺼짐 · 미리듣기",
        s.get("soundTitle") == "시작 사운드" and s.get("soundLabel", "").startswith("스플래시에서 두둥 소프트 1회 재생") and s.get("soundLabel") != "시작 사운드" and s.get("soundBadge") in ("켜짐", "꺼짐") and "미리듣기" in (s.get("soundBtn") or ""),
        {k: s.get(k) for k in ("soundTitle", "soundLabel", "soundBtn", "soundBadge")})
    chk(f"[{tag}] 계정 안내 조사 정리: '에서 한곳에서' 0 · '… 한곳에서 관리해요' · '기본로' 문구 0",
        "에서 한곳에서" not in (s.get("accHint") or "") and "한곳에서 관리해요" in (s.get("accHint") or "") and s.get("hasBasicRo") is False and s.get("hasLane") is False, s.get("accHint"))
    chk(f"[{tag}] 설정 잘림 0 (잎 요소 scrollWidth>clientWidth 0개) · Google 행 부제 sw≤cw", s.get("nClip") == 0 and s.get("smallSW", 1) <= s.get("smallCW", 0) + 1 and s.get("smallCW", 0) > 0, {"nClip": s.get("nClip"), "clip": s.get("clipped"), "small": [s.get("smallSW"), s.get("smallCW")]})
    chk(f"[{tag}] 앱 정보 버전 표시 = 웹 v4.3.85 (90) · 6그룹 유지", "v4.3.85 (90)" in (s.get("ver") or "") and len(s.get("groups") or []) == 6, {"ver": s.get("ver"), "groups": s.get("groups")})
    # Google 행 클릭 → 로그인 경로 안내 토스트
    await hide_modals(pg)
    await pg.evaluate("()=>{document.querySelector('#st-google-row').click();}")
    await pg.wait_for_timeout(250)
    t_g = await toast_text(pg)
    chk(f"[{tag}] Google 계정 행 탭 → 로그인 경로 안내 토스트(첫 화면 / 채팅 → 친구 → 내 프로필)", "Google 로그인은" in t_g and "내 프로필" in t_g, t_g)
    # 현황판 글씨 기본 → '기본으로'
    await pg.evaluate("()=>{const b=document.querySelector('#st-board-seg [data-board-size=\"normal\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(250)
    t_b = await toast_text(pg)
    chk(f"[{tag}] 현황판 글씨 '기본' 탭 토스트 = '현황판 글씨 크기 기본으로 바꿨어요' ('기본로' 0)", "기본으로 바꿨어요" in t_b and "기본로" not in t_b, t_b)
    # 진단 로그 시트 제목
    await pg.evaluate("()=>{document.querySelector('#st-diag-log').click();}")
    await pg.wait_for_timeout(500)
    ds = await pg.evaluate("()=>{const sh=document.querySelector('.sheet-backdrop:last-child'); return {title:(sh.querySelector('h2')||{}).textContent||'', save:(sh.querySelector('#diag-send')||{}).textContent||'', copy:(sh.querySelector('#diag-copy')||{}).textContent||''};}")
    chk(f"[{tag}] '진단 로그 보기 · 복사 · 메일' → 시트 제목 '진단 로그 보기 · 복사' (버튼명과 구분) · 복사/보내기 버튼 존재", ds.get("title") == "진단 로그 보기 · 복사" and "복사" in (ds.get("copy") or "") and bool(ds.get("save")), ds)
    await pg.evaluate("()=>{document.querySelectorAll('.sheet-backdrop [data-close]').forEach(b=>b.click());}")
    await pg.wait_for_timeout(300)
    # 진단 서버 전송 실패 토스트 — raw 코드 숨김
    await pg.evaluate("()=>{document.querySelector('#st-diag-send').click();}")
    t_d = ""
    for _ in range(25):
        await pg.wait_for_timeout(200)
        tt = await pg.evaluate("()=>[...document.querySelectorAll('.toast')].map(x=>x.innerText).join(' | ')")
        if tt and "실패" in tt:
            t_d = tt; break
    chk(f"[{tag}] 진단 전송 실패 토스트: '서버 전송에 실패했어요 — …' · raw 코드 '(err)'/'(http_…)' 0 · '준비 중' 0", "서버 전송에 실패했어요" in t_d and "(err" not in t_d and "http_" not in t_d and "준비 중" not in t_d, t_d)
    await pg.evaluate("()=>{document.querySelectorAll('.sheet-backdrop [data-close]').forEach(b=>b.click());}")
    await pg.wait_for_timeout(300)
    # 백업 파일명 KST 날짜
    async with pg.expect_download(timeout=8000) as dl:
        await pg.evaluate("()=>{document.querySelector('#st-backup-export').click();}")
    down = await dl.value
    kst = time.strftime("%Y-%m-%d", time.gmtime(time.time() + 9 * 3600))
    chk(f"[{tag}] 백업 파일명 KST 날짜: maximum-rider-backup-{kst}.json", down.suggested_filename == f"maximum-rider-backup-{kst}.json", down.suggested_filename)
    # 캡처: 하단(앱 정보·지원·계정)으로 스크롤해 중복 제거된 버튼·버전 보이게
    await pg.evaluate("()=>{const b=document.querySelector('#app-info-card'); if(b) b.scrollIntoView({block:'center'});}")
    await pg.wait_for_timeout(400)
    if theme == "dark":
        await shoot(pg, "settings_fixed_384x772_dark.png")
    # 로그인 상태 시뮬레이션 → 로그아웃 버튼 노출
    await pg.evaluate("""()=>{const S=window.__rider.state; try{S.riderAuth.session={token:'t'};}catch(e){} S.authUser={email:'tester@example.com'}; window.__rider.actions.switchScreen('map'); window.__rider.actions.switchScreen('settings');}""")
    await pg.wait_for_timeout(600)
    lg = await pg.evaluate("()=>{const b=document.querySelector('#st-logout'); return {has:!!b, txt:b?b.textContent.trim():''};}")
    chk(f"[{tag}] 로그인 상태(세션 토큰 있음)에서는 [로그아웃] 버튼 노출", lg.get("has") and lg.get("txt") == "로그아웃", lg)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


async def main():
    only = os.environ.get("E2E_ONLY", "")
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        if only in ("", "figbuy"):
            for theme in ["dark", "light"]:
                await run_fig_buy(b, theme)
        if only in ("", "fig79"):
            await run_fig_all79(b)
        if only in ("", "filter"):
            for theme in ["dark", "light"]:
                await run_fig_filter(b, theme)
        if only in ("", "gear"):
            for theme in ["dark", "light"]:
                await run_gear_free(b, theme)
        if only in ("", "dress"):
            for theme in ["dark", "light"]:
                await run_dressroom(b, theme)
        if only in ("", "locked"):
            for theme in ["dark", "light"]:
                await run_locked_title(b, theme)
        if only in ("", "eqline"):
            await run_eqline(b, "dark")
        if only in ("", "title"):
            await run_shop_title(b, "dark")
        if only in ("", "settings"):
            for theme in ["dark", "light"]:
                await run_settings(b, theme)
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"])
    (OUT / f"results_e2e_{TAG}.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== v4.3.85 E2E [{TAG}]: {passed}/{len(RESULTS)} PASS (failed {len(RESULTS) - passed}) ====")
    raise SystemExit(0 if passed == len(RESULTS) else 1)


if __name__ == "__main__":
    asyncio.run(main())
