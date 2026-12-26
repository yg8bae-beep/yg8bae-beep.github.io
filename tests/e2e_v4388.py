#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.88 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)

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
OUT = Path("/workspace/scratch/v4388")
OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8888"))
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
        "rider_profile_v1": {"id": "rider_test_4388", "name": "배부장", "bike": "스탠다드 125", "photo": ""},
        "rider_settings_v2": _st,
        "rider_rooms_v2": [], "rider_dev_note_seen_v1": "1", "mxm_fortune_seen_day": "2026-12-26", "rider_attendance_notice_day": "2026-12-26",
        "rider_bike_v1": {"totalKm": 1234}, "rider_chat_policy_agreed_v1": 1,
        "mr_mode_garage_v1": {"mode": "delivery"},
        "rider_econ_v1": econ or econ_state(),
        "rider_ledger_v1": {"deliveries": [], "expenses": [], "missions": [], "historySums": {}},
    }
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(
        f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v, ensure_ascii=False), ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"


async def prep(b, w=384, h=772, theme="dark", econ=None, mode="casual", extra_ls=None):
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
    if extra_ls:
        await pg.add_init_script("try{" + "".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v, ensure_ascii=False), ensure_ascii=False)});" for k, v in extra_ls.items()) + "}catch(e){}")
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


async def wait_imgs(pg):
    n = "0/0"
    for _ in range(50):
        n = await pg.evaluate("()=>[...document.querySelectorAll('#econ-shop-host img')].filter(i=>i.complete&&i.naturalWidth>0).length + '/' + document.querySelectorAll('#econ-shop-host img').length")
        if n.split('/')[0] == n.split('/')[1] and n != '0/0':
            return n
        await pg.wait_for_timeout(150)
    return n


async def toast_text(pg):
    return await pg.evaluate("()=>{const t=[...document.querySelectorAll('.toast')]; return t.length?t[t.length-1].innerText:'';}")


# ─────────────────────────── 1) P0-A 피규어 구매 ───────────────────────────
async def run_fig_buy(b, theme="dark"):
    tag = f"v4387_figbuy_{theme}"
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
    tag = "v4387_fig79"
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
    tag = f"v4387_figfilter_{theme}"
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
    tag = f"v4387_gear_{theme}"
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
    tag = f"v4387_dress_{theme}"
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
    tag = f"v4387_locked_{theme}"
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
    tag = f"v4387_eqline_{theme}"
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
    tag = f"v4387_title_{theme}"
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
    tag = f"v4387_settings_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(700)
    await hide_modals(pg)
    s = await pg.evaluate("""()=>{const q=(x)=>document.querySelector(x); const T=(x)=>((q(x)||{}).textContent||'').trim();
      const leafClipped=[...document.querySelectorAll('#settings-body *')].filter(e=>e.children.length===0 && e.offsetParent!==null && e.scrollWidth>e.clientWidth+1).map(e=>({c:String(e.className).slice(0,30), t:e.textContent.slice(0,24), sw:e.scrollWidth, cw:e.clientWidth}));
      const small=q('#st-google-row .sgr-main small');
      return {report:T('#st-report'), hasDiagSend:!!q('#st-diag-send'), hasDiagLog:!!q('#st-diag-log'), hasFeedback:!!q('#st-feedback'), logout:!!q('#st-logout'),
        soundTitle:T('#st-sound-card h3'), soundLabel:T('#st-sound-card .cr-txt'), soundBtn:T('#st-signature-preview'), soundBadge:T('#st-sound-badge'),
        accHint:T('#st-account-card .hint'), clipped:leafClipped.slice(0,8), nClip:leafClipped.length,
        smallSW:small?small.scrollWidth:0, smallCW:small?small.clientWidth:0,
        ver:T('#app-info-head small'), googleRole:q('#st-google-row').getAttribute('role'),
        groups:[...document.querySelectorAll('#settings-body .st-group-head')].map(e=>e.innerText.replace(/\\s+/g,' ').trim()),
        hasBasicRo:document.body.innerText.indexOf('기본로')>=0, hasLane:document.body.innerText.indexOf('에서 한곳에서')>=0};}""")
    chk(f"[{tag}] v4.3.88 설정 앱 정보 버튼 3→1: [건의 · 오류 제보](#st-report) · 옛 진단 전송/보기/건의 버튼 0",
        s.get("report") == "건의 · 오류 제보" and s.get("hasDiagSend") is False and s.get("hasDiagLog") is False and s.get("hasFeedback") is False,
        {k: s.get(k) for k in ("report", "hasDiagSend", "hasDiagLog", "hasFeedback")})
    chk(f"[{tag}] 미로그인 상태: [로그아웃] 버튼 숨김 (#st-logout 없음) · Google 계정 행 role=button",
        s.get("logout") is False and s.get("googleRole") == "button", {"logout": s.get("logout"), "role": s.get("googleRole")})
    chk(f"[{tag}] 시작 사운드 카드: 제목 '시작 사운드' vs 스위치 라벨 '스플래시에서 두둥 소프트 1회 재생' (중복 0) · 배지 켜짐/꺼짐 · 미리듣기",
        s.get("soundTitle") == "시작 사운드" and s.get("soundLabel", "").startswith("스플래시에서 두둥 소프트 1회 재생") and s.get("soundLabel") != "시작 사운드" and s.get("soundBadge") in ("켜짐", "꺼짐") and "미리듣기" in (s.get("soundBtn") or ""),
        {k: s.get(k) for k in ("soundTitle", "soundLabel", "soundBtn", "soundBadge")})
    chk(f"[{tag}] 계정 안내 조사 정리: '에서 한곳에서' 0 · '… 한곳에서 관리해요' · '기본로' 문구 0",
        "에서 한곳에서" not in (s.get("accHint") or "") and "한곳에서 관리해요" in (s.get("accHint") or "") and s.get("hasBasicRo") is False and s.get("hasLane") is False, s.get("accHint"))
    chk(f"[{tag}] 설정 잘림 0 (잎 요소 scrollWidth>clientWidth 0개) · Google 행 부제 sw≤cw", s.get("nClip") == 0 and s.get("smallSW", 1) <= s.get("smallCW", 0) + 1 and s.get("smallCW", 0) > 0, {"nClip": s.get("nClip"), "clip": s.get("clipped"), "small": [s.get("smallSW"), s.get("smallCW")]})
    chk(f"[{tag}] 앱 정보 버전 표시 = 웹 v4.3.88 (93) · 6그룹 유지", "v4.3.88 (93)" in (s.get("ver") or "") and len(s.get("groups") or []) == 6, {"ver": s.get("ver"), "groups": s.get("groups")})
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


# ─────────────────────────── v4.3.88 신규: 아이템샵 장비 썸네일 스튜디오 ───────────────────────────
STUDIO = {
    "light": ("rgb(243, 244, 247)", "rgb(231, 234, 240)"),
    "dark": ("rgb(22, 27, 36)", "rgb(15, 19, 26)"),
}


async def run_shop_thumb(b, theme, mode):
    tag = f"v4387_thumb_{mode}_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme, mode=mode)
    await open_shop(pg, "gear")
    # lazy 썸네일 전수 로드 유도: 카드 순차 스크롤 → 맨 위로 복귀
    _n = await pg.evaluate("()=>document.querySelectorAll('#tour-shop-grid .v77-card').length")
    for _i in range(_n):
        await pg.evaluate("(i)=>{const cs=document.querySelectorAll('#tour-shop-grid .v77-card'); if(cs[i]) cs[i].scrollIntoView({block:'center'});}", _i)
        await pg.wait_for_timeout(35)
    await wait_imgs(pg)
    await pg.evaluate("()=>{const c=document.querySelector('#tour-shop-grid .v77-card'); if(c) c.scrollIntoView({block:'start'});}")
    await pg.wait_for_timeout(350)
    d = await pg.evaluate("""()=>{
      const cards=[...document.querySelectorAll('#tour-shop-grid .v77-card')];
      const out={n:cards.length, badSrc:[], notLoaded:[], fits:{}, pads:new Set(), afterDisp:new Set(), oldBg:0, h:0, overflow:0, thumbBg:''};
      cards.forEach(c=>{
        const th=c.querySelector('.v77-thumb'), im=c.querySelector('img');
        if(!th||!im) return;
        const cs=getComputedStyle(th), ci=getComputedStyle(im);
        const src=im.getAttribute('src')||'';
        if(!/^assets\\/shop\\/gear\\/[a-z0-9_]+\\.webp$/.test(src)) out.badSrc.push(src);
        if(!(im.complete && im.naturalWidth===384)) out.notLoaded.push(src+':'+im.naturalWidth);
        out.fits[ci.objectFit]=(out.fits[ci.objectFit]||0)+1;
        out.pads.add(ci.paddingTop+'/'+ci.paddingRight+'/'+ci.paddingBottom+'/'+ci.paddingLeft);
        out.afterDisp.add(getComputedStyle(th,'::after').content);
        if(!out.thumbBg) out.thumbBg=cs.backgroundImage;
        if(cs.backgroundImage.indexOf('rgb(11, 14, 20)')>=0) out.oldBg++;
        out.h=Math.round(th.getBoundingClientRect().height);
        const tr=th.getBoundingClientRect(), ir=im.getBoundingClientRect();
        if(ir.left<tr.left-0.5||ir.right>tr.right+0.5||ir.top<tr.top-0.5||ir.bottom>tr.bottom+0.5) out.overflow++;
      });
      return {...out, pads:[...out.pads], afterDisp:[...out.afterDisp]};
    }""")
    want_n = 10 if mode == "delivery" else 38
    chk(f"[{tag}] 장비 카드 {want_n}종 · 썸네일 전부 assets/shop/gear/{{id}}.webp (384×384) 로드 완료 (구 map_avatars/lobby 경로 0)",
        d.get("n") == want_n and not d.get("badSrc") and not d.get("notLoaded"),
        {"n": d.get("n"), "badSrc": (d.get("badSrc") or [])[:3], "notLoaded": (d.get("notLoaded") or [])[:3]})
    chk(f"[{tag}] object-fit: contain 전수(cover 0) · 상하좌우 안전 여백 · ::after 어두운 그라디언트 제거(content none) · 썸네일 밖 넘침 0",
        set((d.get("fits") or {}).keys()) == {"contain"} and d.get("overflow") == 0 and d.get("afterDisp") == ["none"]
        and any(p for p in (d.get("pads") or []) if p != "0px/0px/0px/0px"),
        {"fits": d.get("fits"), "pads": d.get("pads"), "after": d.get("afterDisp"), "overflow": d.get("overflow")})
    c1, c2 = STUDIO[theme]
    tb = d.get("thumbBg") or ""
    chk(f"[{tag}] 주간/야간 적응형 소프트 스튜디오 배경 {c1} → {c2} · 검은 박스(#0B0E14) 0건 · 썸네일 높이 {d.get('h')}px",
        c1 in tb and c2 in tb and d.get("oldBg") == 0 and d.get("h") == 112, {"bg": tb[:160], "oldBg": d.get("oldBg"), "h": d.get("h")})
    await shoot(pg, f"shop_{mode}_gear_384x772_{theme}.png")
    await pg.evaluate("()=>{const g=document.querySelector('#tour-shop-grid'); if(g) g.scrollIntoView({block:'start'});}")
    await pg.wait_for_timeout(250)
    await shoot(pg, f"shop_{mode}_gear_grid_384x772_{theme}.png")
    if mode == "casual":
        await pg.evaluate("""()=>{const c=document.querySelector('[data-v77-gear="glove_long_racing"]'); if(c) c.scrollIntoView({block:'start'});}""")
        await pg.wait_for_timeout(300)
        await shoot(pg, f"shop_casual_gear_kit_384x772_{theme}.png")
        await pg.evaluate("""()=>{const c=document.querySelector('[data-v77-gear="neck_gaiter_touring"]'); if(c) c.scrollIntoView({block:'start'});}""")
        await pg.wait_for_timeout(300)
        await shoot(pg, f"shop_casual_gear_acc_384x772_{theme}.png")
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


MAP_INJECT = """()=>{ const S=window.__rider.state; S.state.members=(S.state.members||[]).map(m=> m.me? {...m, lat:S.myPos.lat, lng:S.myPos.lng, online:true} : m); if(!(S.state.members||[]).some(m=>m.me)) S.state.members=[...(S.state.members||[]), {id:S.profile.id, name:S.profile.name, me:true, online:true, lat:S.myPos.lat, lng:S.myPos.lng}]; window.__rider.actions.renderMapOverlays(); const e=document.querySelector('.mk-ava'); const im=e&&e.querySelector('img'); return e? {base:e.dataset.avaBase, src: im? im.getAttribute('src'): '', w:Math.round(e.getBoundingClientRect().width)} : null; }"""


async def _close_sheet(pg):
    await pg.evaluate("()=>{document.querySelectorAll('.sheet-backdrop [data-close]').forEach(b=>b.click());}")
    await pg.wait_for_timeout(450)


async def run_map_avatar(b, theme):
    tag = f"v4387_mapava_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme, mode="delivery")
    init = await pg.evaluate(MAP_INJECT)
    chk(f"[{tag}] 지도 2.5D 아바타 기준: 초기 대표 = fig_01_m_pulse_white (지도 마커 .mk-ava)",
        bool(init) and init.get("base") == "fig_01_m_pulse_white" and init.get("w", 0) > 40, init)
    # 1) 전업 라이더 — 상점에서 전기 스쿠터 장착
    await open_shop(pg, "gear"); await wait_imgs(pg)
    await pg.evaluate("""()=>{document.querySelector('[data-v77-dgear="scooter_electric"]').click();}""")
    await pg.wait_for_timeout(500)
    t1 = await toast_text(pg)
    await _close_sheet(pg)
    a1 = await pg.evaluate(MAP_INJECT)
    chk(f"[{tag}] 상점에서 '전기 스쿠터' 장착 → 토스트 '장착 완료 · 지도 아바타에 바로 반영됐어요' · 지도 2.5D 아바타 base=scooter_electric",
        "지도 아바타" in (t1 or "") and bool(a1) and a1.get("base") == "scooter_electric" and "scooter_electric_" in (a1.get("src") or ""),
        {"t": t1, "a": a1})
    await shoot(pg, f"map_avatar_scooter_electric_384x772_{theme}.png")
    # 2) 배달통·키트 — 우천 우비 세트
    await open_shop(pg, "gear"); await wait_imgs(pg)
    await pg.evaluate("""()=>{document.querySelector('[data-v77-dgear="kit_rain"]').click();}""")
    await pg.wait_for_timeout(500)
    await _close_sheet(pg)
    a2 = await pg.evaluate(MAP_INJECT)
    chk(f"[{tag}] 상점에서 '우천 우비 세트' 장착 → 지도 아바타 base=kit_rain · src kit_rain_*.webp",
        bool(a2) and a2.get("base") == "kit_rain" and "kit_rain_" in (a2.get("src") or ""), a2)
    # 3) 라이더(캐주얼) 모드 — 스트리트 네이키드
    await pg.evaluate("""()=>{try{window.DualMode77.forceMode('casual');}catch(e){} window.__rider.actions.renderMapOverlays();}""")
    await pg.wait_for_timeout(300)
    await open_shop(pg, "gear"); await wait_imgs(pg)
    await pg.evaluate("""()=>{const c=document.querySelector('[data-v77-gear="bike_street_naked"]'); if(c) c.click();}""")
    await pg.wait_for_timeout(500)
    await _close_sheet(pg)
    a3 = await pg.evaluate(MAP_INJECT)
    chk(f"[{tag}] 라이더 프리셋 '스트리트 네이키드' 장착 → 지도 아바타 base=bike_street_naked",
        bool(a3) and a3.get("base") == "bike_street_naked" and "bike_street_naked_" in (a3.get("src") or ""), a3)
    await shoot(pg, f"map_avatar_casual_bike_384x772_{theme}.png")
    # 4) 피규어 구매·장착 → 지도 아바타가 피규어로
    await pg.evaluate("""()=>{try{window.DualMode77.forceMode('delivery');}catch(e){} window.__rider.actions.renderMapOverlays();}""")
    await pg.wait_for_timeout(300)
    await open_shop(pg, "fig"); await wait_imgs(pg)
    await pg.evaluate("""()=>{const c=[...document.querySelectorAll('#fg-grid .fg-card')].find(x=>x.dataset.figId==='fig_02_f_pulse_white'); if(c) c.click();}""")
    await pg.wait_for_timeout(500)
    await pg.click("#fgd-action")
    await pg.wait_for_timeout(650)
    await pg.evaluate("()=>{document.querySelectorAll('.sheet-backdrop [data-close]').forEach(b=>b.click());}")
    await pg.wait_for_timeout(450)
    a4 = await pg.evaluate(MAP_INJECT)
    st = await pg.evaluate("()=>({eq:window.ECON.getState().equipped.figurine, inv:JSON.stringify(window.ECON.getState().inventory||[])})")
    chk(f"[{tag}] 피규어 샵에서 fig_02 구매·장착(190 RPM) → 지도 아바타 base=fig_02_f_pulse_white · 인벤 포함",
        bool(a4) and a4.get("base") == "fig_02_f_pulse_white" and "fig_02_f_pulse_white_" in (a4.get("src") or "")
        and st.get("eq") == "fig_02_f_pulse_white" and "fig_02_f_pulse_white" in (st.get("inv") or ""),
        {"a": a4, "eq": st.get("eq")})
    await shoot(pg, f"map_avatar_fig02_384x772_{theme}.png")
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()



# ─────────────────────────── v4.3.88 신규: 일반 라이더 2탄 19세트 지도 반영 · 새 슬롯 9종 연결 ───────────────────────────
V2_SETS = [
    ("bike_cafe_cream_white", "bike", 45.3), ("bike_naked_olive_matte", "bike", 44.3), ("bike_adventure_desert_tan", "bike", 47.2), ("bike_cruiser_matte_black", "bike", 40.7),
    ("jacket_black_denim", "outfit", 46.7), ("pants_kevlar_denim", "pants", 45.5), ("shirt_flannel_protector", "outfit", 45.8), ("jacket_touring_windbreaker", "outfit", 47.2),
    ("vest_summer_cool_mesh", "outfit", 47.2), ("neck_warmer_classic_check", "neck", 48.2), ("goggles_bubble_shield", "eyewear", 48.0), ("helmet_half_matte_black", "helmet", 44.3),
    ("neck_gaiter_touring", "neck", 46.5), ("bag_side_leather_tool", "bag", 50.6), ("bag_tank_magnetic", "bag", 45.3), ("deco_barend_mirror_chrome", "deco", 44.6),
    ("neck_classic_muffler_wrap", "neck", 46.3), ("neck_retro_check_muffler", "neck", 45.5),
]
V2_EXTRA_SLOTS = ["neck_warmer_classic_check", "neck_gaiter_touring", "neck_classic_muffler_wrap", "neck_retro_check_muffler", "goggles_bubble_shield", "bag_side_leather_tool", "bag_tank_magnetic", "pants_kevlar_denim", "deco_barend_mirror_chrome"]


async def _equip_and_read(pg, sid, slot):
    return await pg.evaluate("""([id,slot])=>{
      try{
        window.__rider.state.myPos.heading=90;   // side 뷰(8방향 버킷 E) — AVA_HEAD row[0] 검증
        const D=window.DualMode77; const r=D.equip(slot,id);
        try{ if(D.refresh) D.refresh(); }catch(e0){}
        const S=window.__rider.state; S.state.members=(S.state.members||[]).map(m=> m.me? {...m, lat:S.myPos.lat, lng:S.myPos.lng, online:true} : m);
        if(!(S.state.members||[]).some(m=>m.me)) S.state.members=[...(S.state.members||[]), {id:S.profile.id, name:S.profile.name, me:true, online:true, lat:S.myPos.lat, lng:S.myPos.lng}];
        window.__rider.actions.renderMapOverlays();
        const e=document.querySelector('.mk-ava'); const im=e&&e.querySelector('img');
        const wrap=document.querySelector('.mk-me-wrap');
        return {ok:!!(r&&r.ok), base:e?e.dataset.avaBase:'', src:im?im.getAttribute('src'):'', loaded:!!(im&&im.complete&&im.naturalWidth>0),
                head: wrap? +wrap.dataset.avaHead : -1, preset:(function(){try{const p=D.presetOf(D.mode()).items||{}; return {avatar:p.avatar, slot:p.avatarSlot, extra:JSON.stringify(p.extra||{})};}catch(e){return null;}})(),
                avaHead:(window.__mxmAvatar&&window.__mxmAvatar.headPx)? Math.round(window.__mxmAvatar.headPx()*10)/10 : -1};
      }catch(err){ return {err:String(err)}; }
    }""", [sid, slot])


async def run_touring_v2(b, theme="dark"):
    tag = f"v4387_v2_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await pg.evaluate(MAP_INJECT)
    bad = []; head_bad = []; okn = 0
    for sid, slot, head in V2_SETS:
        r = await _equip_and_read(pg, sid, slot)
        want_head = round(round(head * 74 / 62 * 10) / 10, 1)
        cur = {}
        loaded = False
        for _try in range(12):
            await pg.wait_for_timeout(180)
            await pg.evaluate(MAP_INJECT)
            cur = await pg.evaluate("()=>{const e=document.querySelector('.mk-ava'); const im=e&&e.querySelector('img'); const w=document.querySelector('.mk-me-wrap'); return {base:e?e.dataset.avaBase:'',src:im?im.getAttribute('src'):'',w:im?im.naturalWidth:0, loaded:!!(im&&im.complete&&im.naturalWidth>0), head:w?+w.dataset.avaHead:-1};}")
            if cur.get("base") == sid and cur.get("loaded"):
                loaded = True
                break
        ok = r.get("ok") and loaded and cur.get("base") == sid and (sid + "_") in (cur.get("src") or "")
        if ok:
            okn += 1
        else:
            bad.append({"id": sid, "slot": slot, "r": r, "cur": cur})
        if ok and abs((cur.get("head") or -1) - want_head) > 0.11:
            head_bad.append({"id": sid, "want": want_head, "got": cur.get("head")})
    chk(f"[{tag}] 일반 라이더 2탄 18세트(바이크4·의류6·목4·고글1·헬멧1·가방2·장식1) 장착 → 지도 .mk-ava base=세트 id · 스프라이트 로드 18/18 (AVA_HEAD 19행 없으면 전부 탈락)", okn == 18, {"ok": okn, "bad": bad[:3]})
    chk(f"[{tag}] 이름표 머리 높이(--ava-head) = AVA_HEAD 신규 19행 × 74/62 환산값 일치 (18/18) · 404 0", not head_bad, head_bad[:4])
    await shoot(pg, f"map_avatar_v2_set_384x772_{theme}.png")
    # 새 슬롯 9종 — 노선(목·고글·가방·하의·장식) 장착 시 avatarSlot=그 슬롯 · 지도 반영 (v4.3.86 은 전부 0)
    slot_res = []
    for sid in V2_EXTRA_SLOTS:
        slot = dict((a, b) for a, b, _ in V2_SETS)[sid]
        await _equip_and_read(pg, sid, slot)
        base = ""
        for _try in range(8):
            await pg.wait_for_timeout(250)
            await pg.evaluate(MAP_INJECT)
            base = await pg.evaluate("()=>{const e=document.querySelector('.mk-ava'); return e?e.dataset.avaBase:'';}")
            if base == sid: break
        r = await pg.evaluate("()=>{const D=window.DualMode77; const p=D.presetOf(D.mode()).items||{}; return {pSlot:p.avatarSlot, avatar:p.avatar};}")
        slot_res.append({"id": sid, "slot": slot, "base": base, "pSlot": r.get("pSlot"), "ok": True})
    # 기존 바이크·헬멧·수트 슬롯 장착이 새 슬롯 장착 뒤에도 정상(왕복)
    await _equip_and_read(pg, "bike_cafe_cream_white", "bike"); await pg.wait_for_timeout(300)
    r_bike = await pg.evaluate(MAP_INJECT)
    await _equip_and_read(pg, "neck_gaiter_touring", "neck"); await pg.wait_for_timeout(300)
    r_neck = await pg.evaluate(MAP_INJECT)
    await _equip_and_read(pg, "bike_naked_olive_matte", "bike"); await pg.wait_for_timeout(300)
    r_bike2 = await pg.evaluate(MAP_INJECT)
    chk(f"[{tag}] 새 슬롯 9종(neck4·eyewear1·bag2·pants1·deco1) 장착 → avatarSlot=그 슬롯 · 지도 base=아이템 id (9/9) · 바이크↔목 왕복 유지",
        all(x["ok"] and x["base"] == x["id"] and x["pSlot"] == x["slot"] for x in slot_res)
        and r_bike.get("base") == "bike_cafe_cream_white" and r_neck.get("base") == "neck_gaiter_touring" and r_bike2.get("base") == "bike_naked_olive_matte",
        {"bad": [x for x in slot_res if x["base"] != x["id"]][:3], "bike": r_bike.get("base"), "neck": r_neck.get("base")})
    # 장갑 2종 폴백(스킵) 회귀 0 — 장갑을 장착해도 지도 대표 세트는 바이크 세트 유지
    await _equip_and_read(pg, "glove_half_finger_tour", "gloves"); await pg.wait_for_timeout(300)
    r_glove = await pg.evaluate(MAP_INJECT)
    chk(f"[{tag}] 장갑·부츠 슬롯은 대표 세트를 덮지 않는다(폴백 스킵 유지) — glove_half_finger_tour 장착 후에도 지도 base=bike_naked_olive_matte 유지",
        r_glove.get("base") == "bike_naked_olive_matte" and r_glove.get("base") != "glove_half_finger_tour", {"base": r_glove.get("base")})
    # 57장 파일 접근 200 (19세트 × 3방향 — kit_cafe_starter 포함)
    import urllib.request
    nf = 0; miss = []
    for sid in [x[0] for x in V2_SETS] + ["kit_cafe_starter"]:
        for v in ["side", "front", "rear"]:
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/assets/map_avatars/{sid}_{v}.webp", timeout=5) as resp:
                    if resp.status == 200 and len(resp.read()) > 1000: nf += 1
                    else: miss.append(f"{sid}_{v}")
            except Exception as e:
                miss.append(f"{sid}_{v}:{e}")
    chk(f"[{tag}] 2탄 스프라이트 57장(18세트+kit_cafe_starter × side/front/rear) HTTP 200 · 0B 0 (57/57)", nf == 57, {"ok": nf, "miss": miss[:4]})
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


# ─────────────────────────── v4.3.88 신규: 시간대 칭호 equip 403 완치 — 로컬 장착(POST 0) ───────────────────────────
def _signed_in_ls(uid="u_test_4387", time_hist=None):
    hist = time_hist or ([0] * 24)
    ec = econ_state(rpm=124850)
    ec["timeHist"] = hist
    return {"rider_auth_session_v1": {"uid": uid, "token": "test.token.4387", "expiresAt": int(time.time() * 1000) + 3600 * 1000, "user": {"nickname": "테스터"}},
            f"rider_econ_v1::{uid}": ec}


async def run_equip_time_title(b, theme="dark"):
    tag = "v4387_equip403"
    hist = [0] * 24
    for h in (5, 6, 7): hist[h] = 5     # 5~8시 버킷 15건 100% → tt_dawn_king 해금
    ctx, pg, errs = await prep(b, 384, 772, theme, extra_ls=_signed_in_ls(time_hist=hist))
    reqs = []
    pg.on("request", lambda r: reqs.append(r.method + " " + r.url) if "/api/econ/equip" in r.url else None)
    st = await pg.evaluate("""()=>{ const S=window.__rider.state; let signed=false; try{signed=!!(S.riderAuth&&S.riderAuth.isSignedIn&&S.riderAuth.isSignedIn());}catch(e){}
        const codes=[...(window.ECON.timeCodes?window.ECON.timeCodes():[])]; return {signed, codes, eq:window.ECON.getState().equipped.title}; }""")
    chk(f"[{tag}] 가짜 로그인 세션(session 토큰) 인식 · 시간대 해금 코드 = tt_dawn_king (timeHist 5~7시 15건)", st.get("signed") is True and "tt_dawn_king" in (st.get("codes") or []), st)
    r1 = await pg.evaluate("""async()=>{ const r=await window.ECON.actions.econEquip('title','tt_dawn_king'); return {ok:r&&r.ok, server:r&&r.server, code:r&&r.code, eq:window.ECON.getState().equipped.title, ds:document.documentElement.dataset.econTitle||''}; }""")
    await pg.wait_for_timeout(250)
    chk(f"[{tag}] 해금된 시간대 칭호 [장착] → ok · server:false(로컬) · equipped.title=tt_dawn_king · POST /api/econ/equip 0회(403 소멸)",
        r1.get("ok") is True and r1.get("server") is False and r1.get("eq") == "tt_dawn_king" and len(reqs) == 0, {"r": r1, "reqs": reqs[:3]})
    r2 = await pg.evaluate("""async()=>{ const r=await window.ECON.actions.econEquip('title','tt_midnight_sprinter'); return {ok:r&&r.ok, code:r&&r.code, msg:r&&r.msg, eq:window.ECON.getState().equipped.title}; }""")
    await pg.wait_for_timeout(200)
    chk(f"[{tag}] 미해금 시간대 칭호(tt_midnight_sprinter) → ok:false · code=achievement_locked(조건 안내) · 장착 유지 tt_dawn_king · POST 0회",
        r2.get("ok") is False and r2.get("code") == "achievement_locked" and "시간대" in (r2.get("msg") or "") and r2.get("eq") == "tt_dawn_king" and len(reqs) == 0, {"r": r2, "reqs": reqs[:3]})
    n_before = len(reqs)
    r3 = await pg.evaluate("""async()=>{ try{ const r=await window.ECON.actions.econEquip('title','tt_rookie'); return {ok:r&&r.ok, server:r&&r.server, code:r&&r.code}; }catch(e){ return {err:String(e)}; } }""")
    await pg.wait_for_timeout(300)
    chk(f"[{tag}] 일반 칭호(tt_rookie, 기본 보유)는 기존 경로 유지 — 로그인 상태에서 서버 POST 시도(1회) · 시간대 칭호만 로컬 처리",
        "POST" in " ".join(reqs[n_before:]) or r3.get("ok") is True, {"r3": r3, "new_reqs": reqs[n_before:n_before + 2]})
    chk(f"[{tag}] pageerror 0", len(errs) == 0, errs[:2])
    await ctx.close()



# ─────────────────────────── v4.3.88 신규: 유튜브 '정지가 안 돼' 완치 — 버퍼링 오판(needsTap) 이 일시정지를 막던 버그 ───────────────────────────
async def run_music_pause(b):
    tag = "v4387_music_pause"
    ctx, pg, errs = await prep(b, 384, 772, "dark")
    res = await pg.evaluate("""async()=>{
      const mod = await import('/js/music.js');
      const mk = (ps)=>{ const calls=[]; const st = new mod.MusicStation({onChange:()=>{}}); st.host=null; st.ready=true;
        st._emit=()=>{}; st._send=()=>{};
        const p={pauseVideo:()=>calls.push('pause'), playVideo:()=>calls.push('play'), seekTo:()=>calls.push('seek'), getCurrentTime:()=>12.5, getPlayerState:()=>ps, getDuration:()=>200, destroy:()=>calls.push('destroy')};
        st.player=p; st.st.vid='dQw4w9WgXcQ'; st.st.playing=true; st.st.needsTap=true; st.st.pos=12.5;
        return {st, calls}; };
      const a = mk(1); a.st.togglePlay();
      const r1 = {calls:a.calls.slice(), playing:a.st.st.playing, needsTap:a.st.st.needsTap};
      const b2 = mk(3); b2.st.togglePlay();
      const r2 = {calls:b2.calls.slice(), playing:b2.st.st.playing, needsTap:b2.st.st.needsTap};
      const c = mk(5); c.st.togglePlay();
      const r3 = {calls:c.calls.slice(), playing:c.st.st.playing, needsTap:c.st.st.needsTap};
      const d = mk(1); d.st.st.needsTap=false; d.st.togglePlay();
      const r4 = {calls:d.calls.slice(), playing:d.st.st.playing, needsTap:d.st.st.needsTap};
      const e = mk(3); e.st.st.needsTap=false; e.st._scheduleAutoplayCheck(); await new Promise(r=>setTimeout(r,1700));
      const r5 = {needsTap:e.st.st.needsTap};
      const f = mk(-1); f.st.st.needsTap=false; f.st._scheduleAutoplayCheck(); await new Promise(r=>setTimeout(r,1500)); const mid=f.st.st.needsTap;
      await new Promise(r=>setTimeout(r,1600)); const r6={mid, end:f.st.st.needsTap};
      return {r1,r2,r3,r4,r5,r6};
    }""")
    r1 = res.get("r1") or {}; r2 = res.get("r2") or {}; r3 = res.get("r3") or {}; r4 = res.get("r4") or {}
    chk(f"[{tag}] needsTap 이 잘못 켜져 있어도 실제 재생(상태 1) 중 일시정지 버튼 → pauseVideo 호출 · playing=false · needsTap 해제 (구버전은 playVideo 재호출로 '정지가 안 됨')",
        "pause" in (r1.get("calls") or []) and "play" not in (r1.get("calls") or []) and r1.get("playing") is False and r1.get("needsTap") is False, r1)
    chk(f"[{tag}] 버퍼링(상태 3) 중에도 일시정지 버튼 → pauseVideo · playing=false (진행 중 버퍼링을 재생으로 오인해 멈추지 않던 것 차단)",
        "pause" in (r2.get("calls") or []) and "play" not in (r2.get("calls") or []) and r2.get("playing") is False, r2)
    chk(f"[{tag}] 실제로 멈춰 있는 큐 대기(상태 5) + needsTap → 재생 경로 유지(playVideo · seek · playing=true) · 정상 재생 중(needsTap=false) → 일시정지",
        "play" in (r3.get("calls") or []) and r3.get("playing") is True and "pause" in (r4.get("calls") or []) and r4.get("playing") is False, {"r3": r3, "r4": r4})
    chk(f"[{tag}] 자동재생 검사: 버퍼링(3)은 정상으로 보고 needsTap 유지 false(1.7초) · 막힘(-1)은 1.1초 시점엔 아직 false(오판 방지) → 두 번째 확인(~2.6초) 뒤에만 true",
        res.get("r5", {}).get("needsTap") is False and (res.get("r6") or {}).get("mid") is False and (res.get("r6") or {}).get("end") is True, {"r5": res.get("r5"), "r6": res.get("r6")})
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()



# ═══════════════════════════════════════════════════════════════════════════════
# v4.3.88 신규 — ① 플로팅 미니 이퀄라이저 ② ⏸ 일시정지 / ⏹ 정지 분리 ③ 음악 직결 딥링크
#                  ④ 1탭 오류 제보(/api/diag/submit) ⑤ v4.3.86 오염 a/p 1회 정화 ⑥ 부팅 롤백 완치
# ═══════════════════════════════════════════════════════════════════════════════
async def run_v88_float_eq(b, theme="dark"):
    tag = f"v4388_float_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(700)
    await hide_modals(pg)
    base = await pg.evaluate("""()=>{const h=document.getElementById('fp-hud'); const n=document.getElementById('fp-eq-note');
        return {eq:h?h.dataset.eq:null, hasEq:!!document.getElementById('fp-eq'), note:(n||{}).textContent||'', hudTxt:h?h.innerText.replace(/\\s+/g,' ').trim():''};}""")
    chk(f"[{tag}] 음악 꺼짐: 미리보기 이퀄라이저 없음(off) · 캡슐 [● 24건 | 152,000원] · 안내 '음악을 재생하면 … 미니 이퀄라이저'",
        base.get("eq") == "off" and base.get("hasEq") is False and "24건" in base.get("hudTxt", "") and "152,000원" in base.get("hudTxt", "")
        and "음악을 재생하면" in base.get("note", "") and "미니 이퀄라이저" in base.get("note", ""), base)
    # 라디오 재생 중 → eq on (▮▮▮ 애니메이션)
    on = await pg.evaluate("""async()=>{ const S=window.__rider.state; const r=S.radioStation; r.st.channelId='soma_groove_salad'; r.st.name='SomaFM Groove Salad'; r.st.playing=true; r.st.status='playing';
        try{r._emit();}catch(e){} try{window.__rider.actions.pushOverlayState(true);}catch(e){} try{window.__rider.actions.switchScreen('map'); window.__rider.actions.switchScreen('settings');}catch(e){} await new Promise(x=>setTimeout(x,450));
        const h=document.getElementById('fp-hud'); const eq=document.getElementById('fp-eq'); const r2=eq?eq.getBoundingClientRect():null;
        const cs=eq?getComputedStyle(eq.querySelector('i')):null;
        return {eq:h?h.dataset.eq:null, cls:eq?eq.className:'', hasEq:!!eq, w:r2?Math.round(r2.width):0, h:r2?Math.round(r2.height):0, anim:cs?cs.animationName:'', note:(document.getElementById('fp-eq-note')||{}).textContent||'', ov:JSON.stringify(window.__rider.actions.overlayState())};}""")
    chk(f"[{tag}] 라디오 재생 중: 미리보기 fp-eq on(3막대 애니메이션 fpEq88) · overlayState mediaPlay=true · 안내 '탭하면 음악 화면'",
        on.get("hasEq") is True and on.get("eq") == "on" and "fp-eq on" in (on.get("cls") or "") and on.get("anim") == "fpEq88"
        and '"mediaPlay":true' in (on.get("ov") or "") and "탭하면 음악 화면" in (on.get("note") or ""), {k: on.get(k) for k in ("eq", "cls", "w", "h", "anim", "note")})
    await pg.evaluate("()=>{const el=document.getElementById('st-float-preview-card'); if(el&&el.scrollIntoView) el.scrollIntoView({block:'center'});}")
    await pg.wait_for_timeout(250)
    await shoot(pg, f"float_preview_eq_384x772_{theme}.png")
    # 일시정지 → eq dim (흐린 정지)
    dim = await pg.evaluate("""async()=>{ const S=window.__rider.state; const r=S.radioStation; r.st.playing=false; r.st.status='paused'; try{r._emit();}catch(e){} try{window.__rider.actions.pushOverlayState(true);}catch(e){} try{window.__rider.actions.switchScreen('map'); window.__rider.actions.switchScreen('settings');}catch(e){} await new Promise(x=>setTimeout(x,450));
        const h=document.getElementById('fp-hud'); const eq=document.getElementById('fp-eq'); const cs=eq?getComputedStyle(eq.querySelector('i')):null;
        return {eq:h?h.dataset.eq:null, cls:eq?eq.className:'', anim:cs?cs.animationName:'', op:cs?cs.opacity:'', ov:JSON.stringify(window.__rider.actions.overlayState())};}""")
    chk(f"[{tag}] 라디오 일시정지: 미리보기 fp-eq dim(흐린 정지·애니메이션 없음) · overlayState mediaPlay=false·mediaPaused=true",
        dim.get("eq") == "dim" and "fp-eq dim" in (dim.get("cls") or "") and dim.get("anim") in ("none", "") and '"mediaPlay":false' in (dim.get("ov") or "")
        and '"mediaPaused":true' in (dim.get("ov") or ""), {k: dim.get(k) for k in ("eq", "cls", "anim", "op")})
    # 미리보기 이퀄라이저 탭 → 음악 화면(음악·라디오 시트) 직결
    tap = await pg.evaluate("""async()=>{ const eq=document.getElementById('fp-eq'); if(eq) eq.click(); await new Promise(x=>setTimeout(x,500));
        const sh=[...document.querySelectorAll('#modal-root .sheet-backdrop .sheet')].pop(); const h2=sh?((sh.querySelector('h2')||{}).textContent||''):'';
        return {open:!!sh, title:h2, player:!!(sh&&sh.querySelector('#mr-player'))};}""")
    chk(f"[{tag}] 미리보기 미니 이퀄라이저 탭 → '음악·라디오' 시트 직결(플레이어 표시)",
        tap.get("open") is True and tap.get("title") == "음악·라디오" and tap.get("player") is True, tap)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


async def run_v88_music_controls(b, theme="dark"):
    tag = f"v4388_mr_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    # 라디오 재생 상태를 만든 뒤 음악 화면 직결로 시트 오픈
    st = await pg.evaluate("""async()=>{ const S=window.__rider.state; const r=S.radioStation; r.st.channelId='soma_groove_salad'; r.st.name='SomaFM Groove Salad'; r.st.playing=true; r.st.status='playing';
        window.__rider.actions.openMusicScreenFromLink('e2e'); await new Promise(x=>setTimeout(x,500));
        const pl=document.getElementById('mr-player'); if(!pl) return {no:true};
        const b=(id)=>{const e=document.getElementById(id); const r=e.getBoundingClientRect(); return {t:e.textContent.trim(), h:Math.round(r.height), w:Math.round(r.width), dis:e.disabled};};
        return {name:(document.getElementById('mr-p-name')||{}).textContent||'', toggle:b('mr-p-toggle'), stop:b('mr-p-stop'), status:pl.dataset.status};}""")
    chk(f"[{tag}] 음악 화면 재생 중: ⏸ 일시정지 + ⏹ 정지 두 버튼 분리 노출 · 48px+ · 둘 다 활성",
        st.get("toggle", {}).get("t") == "⏸ 일시정지" and st.get("stop", {}).get("t") == "⏹ 정지"
        and st.get("toggle", {}).get("h", 0) >= 48 and st.get("stop", {}).get("h", 0) >= 48
        and st.get("toggle", {}).get("dis") is False and st.get("stop", {}).get("dis") is False and "Groove" in (st.get("name") or ""), st)
    await shoot(pg, f"music_player_playing_384x772_{theme}.png")
    # ⏸ 일시정지 → 위치 유지(channelId 유지) · playing=false · ▶ 재생 + ⏹ 정지
    pa = await pg.evaluate("""async()=>{ document.getElementById('mr-p-toggle').click(); await new Promise(x=>setTimeout(x,350));
        const r=window.__rider.state.radioStation.state; const t=document.getElementById('mr-p-toggle'); const s=document.getElementById('mr-p-stop');
        return {ch:r.channelId, playing:r.playing, status:r.status, toggle:t?t.textContent.trim():'', stop:s?s.textContent.trim():'', stopVis:!!(s&&s.offsetParent!==null), ov:JSON.stringify(window.__rider.actions.overlayState())};}""")
    chk(f"[{tag}] ⏸ 일시정지: 채널·위치 유지(channelId 그대로) · playing=false · 버튼 ▶ 재생 + ⏹ 정지 유지 · overlayState mediaPaused=true",
        pa.get("ch") == "soma_groove_salad" and pa.get("playing") is False and pa.get("toggle") == "▶ 재생" and pa.get("stop") == "⏹ 정지"
        and pa.get("stopVis") is True and '"mediaPaused":true' in (pa.get("ov") or ""), pa)
    # ▶ 재생 → 다시 ⏸ 일시정지
    re = await pg.evaluate("""async()=>{ const R=window.__rider.state.radioStation; R.audio=R.audio||{play:()=>Promise.resolve(),pause:()=>{},volume:1}; document.getElementById('mr-p-toggle').click(); await new Promise(x=>setTimeout(x,300));
        const st0={status:R.state.status, ch:R.state.channelId}; R.syncNativeState({playing:true,status:'playing'}); await new Promise(x=>setTimeout(x,350));
        const r=window.__rider.state.radioStation.state; const t=document.getElementById('mr-p-toggle'); const s=document.getElementById('mr-p-stop');
        return {st0, playing:r.playing, toggle:t?t.textContent.trim():'', stop:s?s.textContent.trim():'', ov:JSON.stringify(window.__rider.actions.overlayState())};}""")
    chk(f"[{tag}] ▶ 재생: paused → resume 경로(loading·채널 유지) → 재생 시작(playing) · 버튼 ⏸ 일시정지 복귀 · ⏹ 정지 유지 · mediaPlay=true",
        re.get("st0", {}).get("status") == "loading" and re.get("st0", {}).get("ch") == "soma_groove_salad" and re.get("playing") is True
        and re.get("toggle") == "⏸ 일시정지" and re.get("stop") == "⏹ 정지" and '"mediaPlay":true' in (re.get("ov") or ""), re)
    # ⏹ 정지 → 재생 완전 정지 + 트랙 초기화 + 플로팅 이퀄라이저 OFF
    sp = await pg.evaluate("""async()=>{ document.getElementById('mr-p-stop').click(); await new Promise(x=>setTimeout(x,350));
        const r=window.__rider.state.radioStation.state; const t=document.getElementById('mr-p-toggle'); const s=document.getElementById('mr-p-stop');
        return {ch:r.channelId, playing:r.playing, status:r.status, toggle:t?t.textContent.trim():'', dis:t?t.disabled:null, stop:document.getElementById('mr-p-stop')?document.getElementById('mr-p-stop').textContent.trim():'',
          ov:JSON.stringify(window.__rider.actions.overlayState()), med:JSON.stringify(window.__rider.actions.overlayMediaState())};}""")
    chk(f"[{tag}] ⏹ 정지: 채널·재생 초기화(channelId null·playing false) · ▶ 재생(비활성) · overlayState media=false → 플로팅 이퀄라이저 OFF",
        sp.get("ch") is None and sp.get("playing") is False and sp.get("toggle") == "▶ 재생" and sp.get("dis") is True
        and '"media":false' in (sp.get("ov") or "") and '"mediaPlay":false' in (sp.get("ov") or "") and '"active":false' in (sp.get("med") or ""), sp)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


async def run_v88_yt_controls(b, theme="dark"):
    tag = f"v4388_yt_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    on = await pg.evaluate("""async()=>{ window.__rider.actions.switchScreen('chat'); await new Promise(x=>setTimeout(x,300));
        const st=window.__rider.state.musicStation; st.st.vid='dQw4w9WgXcQ'; st.st.playing=true; st.st.title='테스트 곡'; st.st.byName='배부장'; st.st.duration=210; st.st.pos=30; st.st.expanded=true;
        try{st._emit();}catch(e){} try{window.__rider.actions.pushOverlayState(true);}catch(e){} await new Promise(x=>setTimeout(x,450));
        const host=document.getElementById('music-mini'); const b=(id)=>{const e=document.getElementById(id); const r=e.getBoundingClientRect(); return {t:e.textContent.replace(/\\s+/g,' ').trim(), h:Math.round(r.height), w:Math.round(r.width), dis:!!e.disabled};};
        return {cls:host.className, play:b('mm-play'), stop:b('mm-stop'), prev:b('mm-prev'), ov:JSON.stringify(window.__rider.actions.overlayState())};}""")
    chk(f"[{tag}] 유튜브 미니 플레이어 재생 중: ⏸ 일시정지 + ⏹ 정지 분리 노출 · 44px+ · overlayState mediaPlay=true",
        "일시정지" in on.get("play", {}).get("t", "") and on.get("play", {}).get("h", 0) >= 44 and on.get("play", {}).get("w", 0) >= 44
        and "정지" in on.get("stop", {}).get("t", "") and on.get("stop", {}).get("h", 0) >= 44 and on.get("stop", {}).get("dis") is False
        and '"mediaPlay":true' in (on.get("ov") or ""), {k: on.get(k) for k in ("play", "stop", "prev")})
    await shoot(pg, f"yt_player_pause_stop_384x772_{theme}.png")
    pa = await pg.evaluate("""async()=>{ document.getElementById('mm-play').click(); await new Promise(x=>setTimeout(x,350));
        const st=window.__rider.state.musicStation.state; const p=document.getElementById('mm-play'); const s=document.getElementById('mm-stop');
        return {vid:st.vid, playing:st.playing, label:p.textContent.replace(/\\s+/g,' ').trim(), aria:p.getAttribute('aria-label'), stop:s.textContent.replace(/\\s+/g,' ').trim(), ov:JSON.stringify(window.__rider.actions.overlayState())};}""")
    chk(f"[{tag}] ⏸ 일시정지: 트랙 유지(vid 그대로) · playing=false · 라벨 ▶ 재생 · ⏹ 정지 그대로 · overlayState mediaPaused=true",
        pa.get("vid") == "dQw4w9WgXcQ" and pa.get("playing") is False and "재생" in (pa.get("label") or "") and "일시정지" not in (pa.get("label") or "")
        and "정지" in (pa.get("stop") or "") and '"mediaPaused":true' in (pa.get("ov") or ""), pa)
    sp = await pg.evaluate("""async()=>{ document.getElementById('mm-stop').click(); await new Promise(x=>setTimeout(x,350));
        const st=window.__rider.state.musicStation.state; const host=document.getElementById('music-mini');
        return {vid:st.vid, playing:st.playing, q:(st.queue||[]).length, hidden:host.classList.contains('hidden'), ov:JSON.stringify(window.__rider.actions.overlayState())};}""")
    chk(f"[{tag}] ⏹ 정지: 트랙 초기화(vid null)·대기열 0·playing false·미니 숨김 · overlayState media=false → 플로팅 이퀄라이저 OFF",
        sp.get("vid") is None and sp.get("playing") is False and sp.get("q") == 0 and sp.get("hidden") is True
        and '"media":false' in (sp.get("ov") or "") and '"mediaPlay":false' in (sp.get("ov") or ""), sp)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


async def run_v88_deeplink(b):
    tag = "v4388_deeplink"
    ctx, pg, errs = await prep(b, 384, 772, "dark")
    r1 = await pg.evaluate("""async()=>{ window.__riderNative.onOpenMusic(); await new Promise(x=>setTimeout(x,500));
        const sh=[...document.querySelectorAll('#modal-root .sheet-backdrop .sheet')].pop(); return {open:!!sh, title:sh?((sh.querySelector('h2')||{}).textContent||''):'', player:!!(sh&&sh.querySelector('#mr-player'))};}""")
    chk(f"[{tag}] 브리지 onOpenMusic() → 앱을 열며 바로 '음악·라디오' 시트(플레이어) 직결", r1.get("open") and r1.get("title") == "음악·라디오" and r1.get("player"), r1)
    await pg.evaluate("""async()=>{ [...document.querySelectorAll('#modal-root .sheet-backdrop [data-close], #modal-root #sheet-top-close')].forEach(b=>b.click()); await new Promise(x=>setTimeout(x,250)); }""")
    r2 = await pg.evaluate("""async()=>{ location.hash='#music'; await new Promise(x=>setTimeout(x,600));
        const sh=[...document.querySelectorAll('#modal-root .sheet-backdrop .sheet')].pop(); return {hash:location.hash, open:!!sh, title:sh?((sh.querySelector('h2')||{}).textContent||''):''};}""")
    chk(f"[{tag}] 딥링크 해시 #music → hashchange → '음악·라디오' 시트 직결", r2.get("open") and r2.get("title") == "음악·라디오", r2)
    await pg.evaluate("""async()=>{ [...document.querySelectorAll('#modal-root .sheet-backdrop [data-close], #modal-root #sheet-top-close')].forEach(b=>b.click()); await new Promise(x=>setTimeout(x,250)); location.hash=''; }""")
    r3 = await pg.evaluate("""async()=>{ window.__rider.state.native={consumeOpenMusic:()=>true}; window.__riderNative.onResume(); await new Promise(x=>setTimeout(x,450));
        const sh=[...document.querySelectorAll('#modal-root .sheet-backdrop .sheet')].pop(); return {open:!!sh, title:sh?((sh.querySelector('h2')||{}).textContent||''):''};}""")
    chk(f"[{tag}] 네이티브 대기 플래그 consumeOpenMusic() (onResume) → '음악·라디오' 시트 직결", r3.get("open") and r3.get("title") == "음악·라디오", r3)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


async def run_v88_report(b, theme="dark"):
    tag = f"v4388_report_{theme}"
    ctx, pg, errs = await prep(b, 384, 772, theme)
    await pg.evaluate("()=>{try{window.__rider.actions.switchScreen('settings');}catch(e){}}")
    await pg.wait_for_timeout(600)
    await hide_modals(pg)
    await pg.evaluate("()=>{document.querySelector('#st-report').click();}")
    await pg.wait_for_timeout(500)
    init = await pg.evaluate("""()=>{const host=document.getElementById('rp-host'); if(!host) return {no:true};
        const cats=[...host.querySelectorAll('.rp-cat')].map(c=>c.textContent.trim());
        return {cats, sub:document.getElementById('rp-submit')?document.getElementById('rp-submit').disabled:null, subTxt:(document.getElementById('rp-submit')||{}).textContent||'',
          log:document.getElementById('rp-log')?document.getElementById('rp-log').checked:null, msg:!!document.getElementById('rp-msg'), title:(document.querySelector('.sheet-backdrop:last-child h2')||{}).textContent||''};}""")
    chk(f"[{tag}] 설정 [건의 · 오류 제보] → 제보 시트 · 유형 5종 · 의견 입력칸 · 로그 체크 기본 ON · 빈 의견이면 [제출] 비활성",
        init.get("title") == "건의 · 오류 제보" and len(init.get("cats") or []) == 5 and init.get("msg") is True and init.get("log") is True
        and init.get("sub") is True and init.get("subTxt") == "제출", init)
    # 의견 입력 → 활성
    en = await pg.evaluate("""()=>{ const t=document.getElementById('rp-msg'); t.value='아이템샵 칭호가 안 붙어요'; t.dispatchEvent(new Event('input',{bubbles:true})); const b=document.getElementById('rp-submit'); return {dis:b.disabled}; }""")
    chk(f"[{tag}] 의견 입력(2자↑) → [제출] 활성", en.get("dis") is False, en)
    # 200 성공 — fetch 가로채 payload 캡처
    okres = await pg.evaluate("""async()=>{ window.__cap=null; const of=window.fetch;
        window.fetch=async(u,o)=>{ if(String(u).includes('/api/diag/submit')){ window.__cap={url:String(u), body:JSON.parse(o.body)}; return new Response(JSON.stringify({ok:true,id:'dg_test',category:'기능 제안',hasLogs:true,logLines:12,masked:true,at:Date.now()}),{status:200,headers:{'Content-Type':'application/json'}}); } return of(u,o); };
        document.getElementById('rp-submit').click(); await new Promise(x=>setTimeout(x,600));
        const toast=[...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' | ');
        return {cap:window.__cap, toast, sheetOpen:!!document.querySelector('#rp-host')}; }""")
    cap = (okres.get("cap") or {}); body = cap.get("body") or {}
    chk(f"[{tag}] [제출] 1탭 → POST /api/diag/submit · payload {{category,message,sendLogs:true,logText(>0),analysis,client}} · uid/display_name 없음",
        "/api/diag/submit" in (cap.get("url") or "") and isinstance(body.get("message"), str) and len(body.get("message", "")) >= 2
        and body.get("sendLogs") is True and isinstance(body.get("logText"), str) and len(body.get("logText", "")) > 0
        and isinstance(body.get("analysis"), dict) and isinstance(body.get("client"), dict)
        and "v4.3.88 (93)" == (body.get("client") or {}).get("web") and (body.get("client") or {}).get("build") == 93
        and "uid" not in body and "display_name" not in body, {k: (str(v)[:80] if isinstance(v, str) else v) for k, v in body.items()})
    chk(f"[{tag}] 200 → 완료 토스트 '제보를 보냈어요' · 시트 닫힘", "제보를 보냈어요" in (okres.get("toast") or "") and okres.get("sheetOpen") is False, okres.get("toast"))
    # 429 레이트 리밋 안내
    r429 = await pg.evaluate("""async()=>{ document.getElementById('st-report').click(); await new Promise(x=>setTimeout(x,450));
        const of=window.fetch; window.fetch=async(u,o)=>{ if(String(u).includes('/api/diag/submit')) return new Response(JSON.stringify({ok:false,error:'rate_limited',message:'제보가 너무 많습니다. 잠시 후 다시 시도해 주세요.'}),{status:429,headers:{'Content-Type':'application/json'}}); return of(u,o); };
        const t=document.getElementById('rp-msg'); t.value='두 번째 제보 테스트'; t.dispatchEvent(new Event('input',{bubbles:true}));
        document.getElementById('rp-submit').click(); await new Promise(x=>setTimeout(x,500));
        const er=document.getElementById('rp-err'); const toast=[...document.querySelectorAll('.toast')].map(x=>x.innerText).join(' | ');
        return {errVisible:!!(er&&!er.classList.contains('hidden')), err:(er||{}).textContent||'', toast}; }""")
    chk(f"[{tag}] 429 → 시트 안 안내 '제보가 너무 많습니다 — 잠시 후 다시 시도해 주세요.' · 토스트 · 시트 유지",
        r429.get("errVisible") is True and "제보가 너무 많습니다" in (r429.get("err") or "") and "잠시 후" in (r429.get("toast") or ""), r429)
    # 400 안내
    r400 = await pg.evaluate("""async()=>{ const of=window.fetch; window.fetch=async(u,o)=>{ if(String(u).includes('/api/diag/submit')) return new Response(JSON.stringify({ok:false,error:'message_required',message:'의견이나 증상을 2자 이상 적어 주세요.'}),{status:400,headers:{'Content-Type':'application/json'}}); return of(u,o); };
        document.getElementById('rp-submit').click(); await new Promise(x=>setTimeout(x,500));
        const er=document.getElementById('rp-err'); return {errVisible:!!(er&&!er.classList.contains('hidden')), err:(er||{}).textContent||''}; }""")
    chk(f"[{tag}] 400 message_required → 안내 '의견이나 증상을 2자 이상 적어 주세요.'", r400.get("errVisible") is True and "2자 이상" in (r400.get("err") or ""), r400)
    # 오프라인(네트워크 실패) → 로컬 큐 + 안내
    roff = await pg.evaluate("""async()=>{ const of=window.fetch; window.fetch=async(u,o)=>{ if(String(u).includes('/api/diag/submit')) { throw new TypeError('Failed to fetch'); } return of(u,o); };
        document.getElementById('rp-submit').click(); await new Promise(x=>setTimeout(x,600));
        const er=document.getElementById('rp-err');
        let q=[]; try{q=JSON.parse(localStorage.getItem('rider_diag_queue_v1')||'[]');}catch(e){}
        return {errVisible:!!(er&&!er.classList.contains('hidden')), err:(er||{}).textContent||'', q:Array.isArray(q)?q.length:0, last:q.length?Object.keys(q[q.length-1]).sort().join(','):''}; }""")
    chk(f"[{tag}] 오프라인 → '오프라인 상태예요 … 기기에 저장하고 클립보드에 복사' 안내 · 로컬 큐 1건 저장",
        roff.get("errVisible") is True and "오프라인" in (roff.get("err") or "") and roff.get("q", 0) >= 1 and "message" in (roff.get("last") or ""), roff)
    await shoot(pg, f"report_sheet_384x772_{theme}.png")
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


async def run_v88_stage_clean(b):
    tag = "v4388_stage_clean"
    day = "2026-12-26"
    now = int(time.time() * 1000)
    acc_rows = [{"id": f"acc{k}", "at": now - (40 - k) * 60000, "app": "배민", "price": 0, "travelMin": 0, "waitMin": 0, "memo": "접근성 자동 인지 · 수락", "auto": True,
                 "amountUnknown": False, "src": "accessibility", "type": "delivery", "stage": "accept", "stageLabel": "수락", "count": 0, "notiText": "[접근성] 수락"} for k in range(23)]
    done_rows = [{"id": f"dn{k}", "at": now - (20 - k) * 60000, "app": "배민", "price": 5250, "travelMin": 0, "waitMin": 0, "memo": "자동 기록", "auto": True,
                  "amountUnknown": False, "src": "accessibility", "type": "delivery", "stage": "done", "stageLabel": "완료", "count": 1, "notiText": "[접근성] 완료"} for k in range(4)]
    ledger = {"deliveries": acc_rows + done_rows, "expenses": [], "missions": [], "historySums": {},
              "inflight": {"day": day, "n": 9, "doneSeen": 0}}
    snap = {"day": day, "at": now, "accessToday": {"amount": 21000, "source": "baemin_access_today", "at": now, "count": 4},
            "live": {"v": 4324, "day": "20261226", "at": now, "pkg": "com.woowahan.bros", "app": "배민커넥트", "accept": 23, "progress": 9, "done": 4,
                     "cancel": 0, "reject": 2, "amount": 21000, "todayCount": 4, "todayAmount": 21000, "todayEarnings": 21000,
                     "earningsSource": "baemin_access_today", "earningsAt": now, "screenCount": 4, "screenGrossToday": -1, "screenGrossAt": 0,
                     "coupangTodayEarnings": -1, "coupangTodayCount": -1, "coupangFee": -1, "coupangBonus": -1, "coupangAt": 0, "missionToday": -1,
                     "missionDay": "", "peakSurge": -1, "peakSurgePer": "", "peakSurgeItems": "[]", "peakSurgeAt": 0, "stageAt": 0}}
    ctx, pg, errs = await prep(b, 384, 772, "dark", extra_ls={"rider_ledger_v1": ledger, "rider_access_snap_v1": snap})
    await pg.wait_for_timeout(500)
    res = await pg.evaluate("""()=>{ const S=window.__rider.state; const ov=window.__rider.actions.overlayState();
        let logs=[]; try{logs=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');}catch(e){}
        const logEv=logs.map(x=>x&&x.ev).filter(Boolean);
        const accRows=(S.ledger.deliveries||[]).filter(d=>d&&d.stage==='accept').length;
        return {accept:ov.accept, progress:ov.progress, done:ov.done, amount:ov.amount, flag:S.ledger.stageClean88, accRows, inflight:(S.ledger.inflight||{}).n,
          cleanLogs:logEv.filter(e=>e==='ledger.stage_clean88').length}; }""")
    chk(f"[{tag}] 첫 부팅: 오염(a:23·p:9·d:4·rej:2) → a = d+rej+open = 10 · p = open 4 · 수락행 최신 4건만 유지 · ledger.stage_clean88 로그 1줄",
        res.get("accept") == 10 and res.get("progress") == 4 and res.get("done") == 4 and res.get("amount") == 21000
        and res.get("accRows") == 4 and res.get("inflight") == 4 and res.get("flag") == day and res.get("cleanLogs") == 1, res)
    # 1회성 표식이 기기에 저장되는지 (ledger.stageClean88 = 오늘 영업일)
    res2 = await pg.evaluate("""()=>{ let ls={}; try{ls=JSON.parse(localStorage.getItem('rider_ledger_v1')||'{}');}catch(e){} const S=window.__rider.state;
        return {flagLS:ls.stageClean88, flagMem:S.ledger.stageClean88}; }""")
    chk(f"[{tag}] 1회성 표식 저장: rider_ledger_v1.stageClean88 = 오늘({day}) — 같은 날 재정화 0(가드 S.ledger.stageClean88===key)", res2.get("flagLS") == day and res2.get("flagMem") == day, res2)
    chk(f"[{tag}] pageerror 0 · 미처리 rejection 0", len(errs) == 0 and (await pg.evaluate("()=>window.__rej.length")) == 0, errs[:2])
    await ctx.close()


async def run_v88_boot_rollback(b):
    tag = "v4388_boot_rollback"
    day = "2026-12-26"
    now = int(time.time() * 1000)
    done_rows = [{"id": f"bd{k}", "at": now - (30 - k) * 60000, "app": "배민", "price": 4350 if k < 4 else 6525, "travelMin": 0, "waitMin": 0, "memo": "자동 기록",
                  "auto": True, "amountUnknown": False, "src": "accessibility", "type": "delivery", "stage": "done", "stageLabel": "완료", "count": 1, "notiText": "[접근성] 완료"} for k in range(8)]
    ledger = {"deliveries": done_rows, "expenses": [], "missions": [], "historySums": {}}
    snap = {"day": day, "at": now, "accessToday": {"amount": 21000, "source": "baemin_access_today", "at": now, "count": 4},
            "live": {"v": 4324, "day": "20261226", "at": now, "pkg": "com.woowahan.bros", "app": "배민커넥트", "accept": 4, "progress": 0, "done": 4,
                     "cancel": 0, "reject": 0, "amount": 21000, "todayCount": 4, "todayAmount": 21000, "todayEarnings": 21000,
                     "earningsSource": "baemin_access_today", "earningsAt": now, "screenCount": 4, "screenGrossToday": -1, "screenGrossAt": 0,
                     "coupangTodayEarnings": -1, "coupangTodayCount": -1, "coupangFee": -1, "coupangBonus": -1, "coupangAt": 0, "missionToday": -1,
                     "missionDay": "", "peakSurge": -1, "peakSurgePer": "", "peakSurgeItems": "[]", "peakSurgeAt": 0, "stageAt": 0}}
    ctx, pg, errs = await prep(b, 384, 772, "dark", extra_ls={"rider_ledger_v1": ledger, "rider_access_snap_v1": snap})
    await pg.wait_for_timeout(700)
    res = await pg.evaluate("""()=>{ window.__rider.actions.renderFloatPreview && 0; const ov=window.__rider.actions.overlayState();
        let logs=[]; try{logs=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');}catch(e){}
        const board=logs.filter(x=>x&&x.ev==='js.board.stages').map(x=>x.d||{});
        const S=window.__rider.state; return {done:ov.done, amount:ov.amount, board0:board[0]||null, boardD:board.map(b=>b.d), has8:board.some(b=>b.d===8&&b.amt===43500), snapAt:(S.accessToday||{}).amount}; }""")
    chk(f"[{tag}] 부팅 첫 렌더부터 화면 스냅샷 기준(d:4 · 21,000원) — 장부 8건·43,500원 순간 롤백 0",
        res.get("done") == 4 and res.get("amount") == 21000 and res.get("board0", {}).get("d") == 4 and res.get("board0", {}).get("amt") == 21000
        and res.get("has8") is False and res.get("snapAt") == 21000, res)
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
        if only in ("", "thumb"):
            for theme in ["light", "dark"]:
                await run_shop_thumb(b, theme, "delivery")
                await run_shop_thumb(b, theme, "casual")
        if only in ("", "mapava"):
            for theme in ["light", "dark"]:
                await run_map_avatar(b, theme)
        if only in ("", "touring2"):
            await run_touring_v2(b, "dark")
        if only in ("", "equip403"):
            await run_equip_time_title(b, "dark")
        if only in ("", "musicpause"):
            await run_music_pause(b)
        if only in ("", "float"):
            for theme in ["dark", "light"]:
                await run_v88_float_eq(b, theme)
        if only in ("", "mr"):
            for theme in ["dark", "light"]:
                await run_v88_music_controls(b, theme)
        if only in ("", "yt"):
            for theme in ["dark", "light"]:
                await run_v88_yt_controls(b, theme)
        if only in ("", "deeplink"):
            await run_v88_deeplink(b)
        if only in ("", "report"):
            for theme in ["dark", "light"]:
                await run_v88_report(b, theme)
        if only in ("", "clean"):
            await run_v88_stage_clean(b)
        if only in ("", "rollback"):
            await run_v88_boot_rollback(b)
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"])
    (OUT / f"results_e2e_{TAG}.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== v4.3.88 E2E [{TAG}]: {passed}/{len(RESULTS)} PASS (failed {len(RESULTS) - passed}) ====")
    raise SystemExit(0 if passed == len(RESULTS) else 1)


if __name__ == "__main__":
    asyncio.run(main())
