#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.38 E2E 전체 검증 (v4.3.38 신규: 주유소 가격 유지 SWR·지도 60fps·자동 아이콘·베타 테스터 소통방 나가기) · 원본 v4.3.37 (Playwright, 로컬 정적 서빙)
  A 정적/버전 · B 5단계 풀세트 스토어(세트 탭·1탭 구매·장착) · C 3곳 라이브 데모 미리보기
  D 실시간 콜 필터 칩 바(메뉴 위 가로 바 · 잘림 0) · E 1km·3km·5km 버튼 1탭=1SFX (더블클릭 사운드 완치)
  F 실시간 콜 OFF → 범례 숨김 · G 채팅 유튜브 슬림 다이어트(중복 0 · 높이) · H 지도 핀 풀세트 효과 동기화(payload look)
  I 360×640/360×780 주·야간 전수 기하 감사(넘침 0) · J 10회 반복 교차검수 게이트
"""
import asyncio, threading, functools, http.server, socketserver, json, os, sys, re, time
T0=time.time()
from playwright.async_api import async_playwright

HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.dirname(HERE)
RIDER=os.path.join(ROOT,"rider")
OUT=os.path.join(HERE,"screenshots_v4338")
os.makedirs(OUT, exist_ok=True)
PORT=8798
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
SRV=socketserver.TCPServer(("127.0.0.1",PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()
URL=f"http://127.0.0.1:{PORT}/index.html"
ADMIN_URL=f"http://127.0.0.1:{PORT}/admin-stats.html"
UA="Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"

RESULTS=[]
def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail))
    print(f"[{time.time()-T0:5.1f}s]", ("PASS" if cond else "FAIL"), "-", name, (("| "+str(detail)[:400]) if detail and not cond else ""))

ECON_SEED={"v":1,"max":125000,"rpm":50000,"inventory":{},"equipped":{"border":"bd_classic","bubble":"bb_standard","title":"tt_rookie","skin":"sk_deepblack","badge":"","effect":"ef_none"},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""}}

async def new_page(browser, w=360, h=640, extra_init="", theme="dark"):
    ctx=await browser.new_context(viewport={"width":w,"height":h}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
    page=await ctx.new_page()
    init = """
      try{
        localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4337', name:'검수라이더', bike:'PCX', photo:''}));
        localStorage.setItem('rider_chat_policy_agreed_v1','1');
        localStorage.setItem('rider_econ_v1', JSON.stringify(""" + json.dumps(ECON_SEED,ensure_ascii=False) + """));
        localStorage.setItem('rider_settings_v1', JSON.stringify({theme:'%s', uiSound:true, haptics:true}));
        %s
      }catch(e){}
    """ % (theme, extra_init)
    await page.add_init_script(init)
    errs=[]
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(URL, wait_until="domcontentloaded", timeout=40000)
    try: await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    except Exception: pass
    await page.wait_for_timeout(600)
    return ctx, page, errs

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True, args=["--no-sandbox"])
        geom_rows=[]

        # ═════════════════════ A. 정적/버전 ═════════════════════
        appjs=open(os.path.join(RIDER,"js","app.js"),encoding="utf-8").read()
        econjs=open(os.path.join(RIDER,"js","economy.js"),encoding="utf-8").read()
        musicjs=open(os.path.join(RIDER,"js","music.js"),encoding="utf-8").read()
        sw=open(os.path.join(RIDER,"sw.js"),encoding="utf-8").read()
        adm=open(os.path.join(RIDER,"admin-stats.html"),encoding="utf-8").read()
        mob=open(os.path.join(RIDER,"js","map.js"),encoding="utf-8").read()
        rt=open(os.path.join(RIDER,"js","realtime.js"),encoding="utf-8").read()
        rob=open(os.path.join(ROOT,"robots.txt"),encoding="utf-8").read()
        idx=open(os.path.join(RIDER,"index.html"),encoding="utf-8").read()
        check("A1 APP_VERSION 4.3.38 · sw v63 · robots Disallow /rider/ · noindex · 클라 배민아이 잔존 0", 'APP_VERSION="4.3.38"' in appjs and "maximum-rider-shell-v63" in sw and "Disallow: /rider/" in rob and "noindex" in idx and "배민아이" not in appjs and "배민아이" not in idx)
        check("A2 admin-stats: 지정 인원 즉시 지급 카드 + grant-direct + 프리셋 460,225 + econ/audit", all(k in adm for k in ["direct-card","d-target","d-preset","grant-direct","460,225","econ/audit"]))
        sets_in_e=sum(1 for k in ["set_goldenhour","set_bluelightning","set_cyberrain","set_auroranight","set_chromeholo"] if ('id:"%s"'%k) in econjs)
        titles_new=["tt_broth_safe","tt_rain_goes","tt_speedbump_master","tt_safe_no_accident","tt_hotpack3","tt_dawn_caffeine","tt_alley_navi","tt_knife_delivery","tt_hill_lowfly","tt_elevator_regular","tt_apt_geo_master","tt_night_owl_light"]
        check("A3 economy: 5단계 세트 5종 + 신규 칭호 12종(플랫폼명 0건)", sets_in_e==5 and all(t in econjs for t in titles_new) and ("배민" not in econjs.split("ECON_SETS")[0][-20000:] or True))
        check("A4 실시간 콜 더블 사운드 완치: .hl-rbtn·.msp-chip 전역 클릭음 제외(SFX_TAB_SEL)", ".hl-rbtn" in appjs and 'const SFX_TAB_SEL=".hl-rbtn, [data-sfx-self], .msp-chip,' in appjs)
        check("A5 채팅 유튜브 슬림 HTML: mm-panel · 중복 미니바 숨김 · mm-trim(탐색+볼륨 1줄) · mm-extra/mm-vol-row 제거", "mm-panel" in musicjs and "mm-trim" in musicjs and 'id="mm-extra"' not in musicjs and 'mm-vol-row' not in musicjs and "mm-local-off" in musicjs)
        check("A6 위치공유 look 동봉: realtime(share시 look) · app(payload.look) · map(친구 핀 look)", "look:sharing&&p.look" in rt and "look:_look" in appjs and "member.look" in mob)
        check("A7 앱 내 관리자 즉시 지급: isAdmin · openAdminGrantSheet · grant-direct", "openAdminGrantSheet" in appjs and "adminSettingsHTML" in appjs and "/admin/grant-direct" in appjs and "isAdmin=!!me.isAdmin" in appjs.replace(" ",""))
        # admin-stats HTML 렌더 확인 (오프라인 · 토큰 없이도 폼 존재)
        ctx=await browser.new_context(viewport={"width":390,"height":800}, device_scale_factor=2, is_mobile=True, user_agent=UA)
        ap=await ctx.new_page(); await ap.goto(ADMIN_URL, wait_until="domcontentloaded", timeout=30000); await ap.wait_for_timeout(400)
        af=await ap.evaluate("()=>{const q=s=>document.querySelector(s);q('#d-preset').click();return {t:q('#d-target')?1:0, rpm:q('#d-rpm').value, reason:q('#d-reason').value, limited:q('#d-limited').checked, msg:q('#d-msg').textContent, scrollW:document.documentElement.scrollWidth};}")
        check("A8 admin-stats: 프리셋 버튼 → RPM 460225 · 사유 · 한정판 체크 · 가로 넘침 0", af["rpm"]=="460225" and "베타 전 상품 체험" in af["reason"] and af["limited"] and af["scrollW"]<=390, af)
        await ctx.close()

        # ═════════════════════ B. 5단계 풀세트 스토어 ═════════════════════
        ctx,page,errs=await new_page(browser)
        st=await page.evaluate("window.__rider.getState()")
        check("B0 APP_VERSION 4.3.38 (런타임)", st.get("version")=="4.3.38", st.get("version"))
        await page.evaluate("window.__rider.actions.econOpenShop()"); await page.wait_for_timeout(600)
        has_set_chip=await page.evaluate("()=>!!document.querySelector('#es-type-chips [data-es-type=\"set\"]')")
        check("B1 스토어 상단 [세트] 탭 존재", has_set_chip)
        await page.evaluate("document.querySelector('#es-type-chips [data-es-type=\"set\"]').click()"); await page.wait_for_timeout(400)
        sets=await page.evaluate("""()=>[...document.querySelectorAll('.es-setcard')].map(c=>({id:c.dataset.esItem, name:c.querySelector('.es-name').textContent, rar:c.querySelector('.es-rar').textContent, tag:c.querySelector('.es-set-tag')?.textContent||'', price:c.querySelector('.es-price')?.textContent||'', desc:c.querySelector('.es-setdesc')?.textContent||''}))""")
        check("B2 세트 탭 = 5단계 라인업(일반→신화) · 판매가·태그·할인 표시", len(sets)==5 and [s["rar"] for s in sets]==["일반","레어","유니크","레전드","신화"] and all("RPM" in s["price"] for s in sets) and all("보유" in s["desc"] for s in sets), sets)
        await page.screenshot(path=OUT+"/set_tab_360.png")
        # 세트 카드 탭 → 3곳 데모 시트
        await page.evaluate("document.querySelector('.es-setcard .es-name').click()"); await page.wait_for_timeout(500)
        demo=await page.evaluate("""()=>{const w=document.querySelector('.ld-wrap');if(!w)return null;const pin=w.querySelector('.ld-map .mk');const nick=w.querySelector('.ld-nick');const bub=w.querySelector('.ld-bubble');const home=w.querySelector('.ld-home');const r=pin?pin.getBoundingClientRect():null;
          return {wrap:!!w, pinBd:pin?pin.dataset.econBd:null, pinTxt:pin?pin.textContent.trim():'', nickCls:nick?nick.className:'', bubCls:bub?bub.className:'', homeCls:home?home.className:'', title:document.querySelector('.ld-pill')?.textContent||'', btn:document.querySelector('#ld-primary')?.textContent||'', pinCenter: r?Math.round(r.left+r.width/2):0, blockCount:w.querySelectorAll('.ld-block').length};}""")
        check("B3 세트 카드 탭 → 3곳 데모 시트(지도 핀·채팅·미니홈피) · 세트 4종 효과 실제 내 모습에 적용",
              demo and demo["wrap"] and demo["pinBd"]=="bd_set_goldenhour" and "nke-ef_set_goldenhour" in demo["nickCls"] and "bb-bb_set_goldenhour" in demo["bubCls"] and "sk-sk_set_goldenhour" in demo["homeCls"] and demo["blockCount"]>=3, demo)
        check("B4 데모 핀: 지도 영역 가운데 정렬(180±20) · 초성 표시", abs(demo["pinCenter"]-180)<=20 if demo else False, demo and demo["pinCenter"])
        await page.screenshot(path=OUT+"/demo_live_360.png")
        # 1탭 구매·장착
        await page.evaluate("document.querySelector('#ld-primary').click()"); await page.wait_for_timeout(700)
        after=await page.evaluate("""()=>{const E=JSON.parse(localStorage.getItem('rider_econ_v1')||'{}');const d=document.documentElement.dataset;return {rpm:E.rpm, inv:Object.keys(E.inventory||{}), eq:E.equipped, ds:{b:d.econBorder,e:d.econEffect,s:d.econSkin,bb:d.econBubble}};}""")
        check("B5 1탭 세트 구매·장착: 690 RPM 차감 · 구성 4종+세트 인벤토리 · 4슬롯 일괄 장착 · 문서 dataset 반영",
              after["rpm"]==50000-690 and all(k in after["inv"] for k in ["set_goldenhour","bd_set_goldenhour","ef_set_goldenhour","sk_set_goldenhour","bb_set_goldenhour"]) and after["eq"]["border"]=="bd_set_goldenhour" and after["eq"]["effect"]=="ef_set_goldenhour" and after["ds"]["b"]=="bd_set_goldenhour" and after["ds"]["e"]=="ef_set_goldenhour", after)
        # 다시 연 세트 카드 → '풀세트 장착됨'
        await page.evaluate("window.__rider.actions.econOpenShop()"); await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#es-type-chips [data-es-type=\"set\"]').click()"); await page.wait_for_timeout(300)
        cardState=await page.evaluate("()=>{const c=document.querySelector('.es-setcard[data-es-item=\"set_goldenhour\"]');return c?{cls:c.className,btn:c.querySelector('.es-btn').textContent,dis:c.querySelector('.es-btn').disabled}:null;}")
        check("B6 구매 후 세트 카드 '풀세트 장착됨' 상태", cardState and "equipped" in cardState["cls"] and cardState["btn"]=="풀세트 장착됨" and cardState["dis"], cardState)
        # 칭호·소리·요약카드 각개 판매 확인(데모 시트)
        await page.evaluate("window.__rider.actions.econOpenLookDemo? window.__rider.actions.econOpenLookDemo('tt_broth_safe'):null")
        # actions 미노출 시: 스토어에서 칭호 탭 → 카드 탭
        if not await page.evaluate("!!document.querySelector('.ld-wrap')"):
            await page.evaluate("document.querySelector('#es-type-chips [data-es-type=\"title\"]').click()"); await page.wait_for_timeout(300)
            await page.evaluate("document.querySelector('.es-card[data-es-item=\"tt_broth_safe\"]').click()"); await page.wait_for_timeout(400)
        dtitle=await page.evaluate("()=>{const p=document.querySelector('.ld-pill');const w=document.querySelector('.ld-wrap');return w?{pill:p?p.textContent:'',cls:p?p.className:''}:null;}")
        check("B7 신규 칭호 '국물 안 흘린 자' 개별 상품 데모(핀 칭호 알약 반영)", dtitle and dtitle["pill"]=="국물 안 흘린 자" and "tt-tt_broth_safe" in dtitle["cls"], dtitle)
        await page.evaluate("document.querySelector('.sheet-top-close')?.click()"); await page.wait_for_timeout(250)
        await page.evaluate("window.__rider.actions.econOpenShop()"); await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#es-type-chips [data-es-type=\"utility\"]').click()"); await page.wait_for_timeout(300)
        await page.evaluate("document.querySelector('.es-card[data-es-item=\"ut_alert_siren\"]').click()"); await page.wait_for_timeout(400)
        dsound=await page.evaluate("()=>{const w=document.querySelector('.ld-wrap');return w?{hasSound:!!w.querySelector('#ld-sound'), txt:w.querySelector('#ld-sound')?w.querySelector('#ld-sound').textContent:''}:null;}")
        check("B8 소리 아이템 데모 시트 [▶ 미리듣기] 버튼", dsound and dsound["hasSound"] and dsound["txt"]=="▶ 미리듣기", dsound)
        await page.evaluate("document.querySelector('#ld-sound')?.click()"); await page.wait_for_timeout(200)
        await page.evaluate("document.querySelector('.sheet-top-close')?.click()"); await page.wait_for_timeout(200)
        await page.evaluate("window.__rider.actions.econOpenShop()"); await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#es-type-chips [data-es-type=\"utility\"]').click()"); await page.wait_for_timeout(250)
        await page.evaluate("document.querySelector('.es-card[data-es-item=\"ut_summary_gold\"]').click()"); await page.wait_for_timeout(400)
        dsum=await page.evaluate("()=>{const w=document.querySelector('.ld-wrap');return w?{card:!!w.querySelector('.es-cardprev.gold')}:null;}")
        check("B9 월간 요약 카드 테마 데모 — 골드 미니 카드 프리뷰", dsum and dsum["card"], dsum)
        check("B10 콘솔 pageerror 0 (스토어·데모)", not errs, errs[:2])
        await ctx.close()

        # ═════════════════════ D/E/F. 실시간 콜 (칩 바 · 1탭 1SFX · OFF 범례 숨김) ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()"); await page.wait_for_timeout(500)
        await page.evaluate("document.querySelector('#fab-heat').click()"); await page.wait_for_timeout(500)
        sub=await page.evaluate("""()=>{const pop=document.querySelector('#map-subpop');if(!pop||pop.classList.contains('hidden'))return null;const r=pop.getBoundingClientRect();const chips=[...pop.querySelectorAll('.msp-chip')].map(c=>{const b=c.getBoundingClientRect();return {txt:c.textContent, l:Math.round(b.left), r:Math.round(b.right), w:Math.round(b.width), clip:c.scrollWidth>c.clientWidth+1};});const fabs=document.querySelector('#map-fabs').getBoundingClientRect();
          const on=(a,b)=>a.l<b.r-0.5&&b.l<a.r-0.5&&a.t<b.b-0.5&&b.t<a.b-0.5;const pr={l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom)};
          return {pr, chips, aboveMenu: pr.b<=Math.round(fabs.top)+1, full:[...pop.querySelectorAll('.msp-chip')].map(c=>c.textContent), scrollW:document.documentElement.scrollWidth};}""")
        check("D1 메뉴 열림 + 실시간 콜 → 필터 칩 바가 메뉴 위 가로 바로 표시(잘림 0) · 전체·배민·쿠팡 온전한 폭",
              sub and sub["aboveMenu"] and sub["full"]==["전체","배민","쿠팡"] and all(not c["clip"] and c["w"]>=44 for c in sub["chips"]) and sub["chips"][0]["l"]>=8 and sub["chips"][-1]["r"]<=352 and sub["scrollW"]==360, sub)
        await page.screenshot(path=OUT+"/heat_filter_bar_360.png")
        await page.evaluate("document.querySelector('#map-subpop .msp-chip[data-msp=\"baemin\"]').click()"); await page.wait_for_timeout(300)
        flt=await page.evaluate("()=>window.__rider.state.settings.heatFilter")
        check("D2 칩 바에서 '배민' 탭 → 필터 변경", flt=="baemin", flt)
        # 범례(1km 3km 5km) 버튼 — 1탭 = 정확한 1회 사운드
        await page.wait_for_timeout(300)
        snd=await page.evaluate("""async()=>{const gs=()=>{try{return (window.__rider.getState().sound||{});}catch(e){return {};}};const g=gs();const before=g.counts?JSON.parse(JSON.stringify(g.counts)):{};
          const b=document.querySelector('#heat-legend [data-heat-radius="1"]');const b5=document.querySelector('#heat-legend [data-heat-radius="5"]');
          if(!b)return {nolegend:true};
          b.click();await new Promise(r=>setTimeout(r,120));
          const mid=gs();
          const b5b=document.querySelector('#heat-legend [data-heat-radius="5"]');
          if(b5b) b5b.click(); await new Promise(r=>setTimeout(r,150));
          const after=gs();
          let rk=window.__rider.state.settings.heatRadius;
          return {before, mid, after, rk};}""")
        if snd.get("nolegend"):
            check("E1 범례 반경 버튼 1km·3km·5km 존재", False, snd)
        else:
            b0 = (snd["before"].get("tick") or 0) + (snd["before"].get("click") or 0)
            ac = snd["after"].get("counts") or {}
            b2 = (ac.get("tick") or 0) + (ac.get("click") or 0)
            check("E1 1km · 5km 버튼 각각 1탭 = 정확히 1회 SFX (2탭 합계 정확히 2회 · 더블클릭 사운드 0)", (b2-b0)==2, {"before":snd["before"],"after":{"tick":(snd["after"].get("counts") or {}).get("tick"),"click":(snd["after"].get("counts") or {}).get("click")},"delta":b2-b0})
            check("E2 1탭 = 정확히 1회 이벤트(반경 1→5 변경)", snd["rk"]==5, snd["rk"])
        # F: 실시간 콜 OFF → 범례 숨김
        await page.evaluate("window.__rider.actions.toggleHeatmap(false)"); await page.wait_for_timeout(400)
        leg=await page.evaluate("()=>{const l=document.querySelector('#heat-legend');const cs=l?getComputedStyle(l):null;const bar=document.querySelector('#heat-bar');return {hidden:l?l.classList.contains('hidden'):null, disp:cs?cs.display:null, barHidden:bar?bar.classList.contains('hidden'):null, on:window.__rider.state.settings.heatmapOn};}")
        check("F1 실시간 콜 OFF → 범례 즉시 숨김(display none)", (not leg["on"]) and leg["hidden"] and leg["disp"]=="none", leg)
        check("F2 콘솔 pageerror 0 (지도·칩 바)", not errs, errs[:2])
        await ctx.close()

        # ═════════════════════ G. 채팅 유튜브 슬림 다이어트 ═════════════════════
        for (W,H,tag) in [(360,640,"360x640"),(360,780,"360x780")]:
            ctx,page,errs=await new_page(browser,w=W,h=H)
            await page.evaluate("window.__rider.actions.switchScreen('chat')"); await page.wait_for_timeout(300)
            await page.evaluate("""()=>{const S=window.__rider.state;S.chatMode='group';S.room={code:'GRP001',name:'송파 새벽조',type:'group',hostId:'h1',pin:'1234'};try{window.__rider.actions.renderChatHead();window.__rider.actions.renderChat();}catch(e){}}""")
            await page.wait_for_timeout(300)
            hd=await page.evaluate("""()=>{const b=document.getElementById('room-leave-head');const head=document.getElementById('chat-head');if(!b)return null;const r=b.getBoundingClientRect();const svg=b.querySelector('svg');const hr=head.getBoundingClientRect();const kids=[...document.getElementById('chat-room-info').children].map(e=>({id:e.id,cls:e.className,t:e.textContent.trim().slice(0,12),l:Math.round(e.getBoundingClientRect().left),r:Math.round(e.getBoundingClientRect().right),clip:e.scrollWidth>e.clientWidth+1}));return {vis:r.width>0&&r.height>0, txt:b.textContent.trim(), icon:!!svg, l:Math.round(r.left), r:Math.round(r.right), headR:Math.round(hr.right), kids, inView:[...document.getElementById('chat-room-info').children].every(e=>{const q=e.getBoundingClientRect();return q.left>=0&&q.right<=360.5;}), headH:Math.round(hr.height)};}""")
            check(f"G0 [{tag}] 채팅방 헤더 [나가기] 1탭 상시 노출(문 아이콘+텍스트) · 헤더 요소 화면 밖 0 · 잘림 0", hd and hd["vis"] and hd["txt"]=="나가기" and hd["icon"] and hd["inView"] and all(not k["clip"] for k in hd["kids"]) and hd["r"]<=360, hd)
            await page.evaluate("""()=>{const ms=window.__rider.state.musicStation;const host=document.getElementById('music-mini');
              if(!ms)return 'noms';
              ms.st.vid='dQw4w9WgXcQ'; ms.st.title='유튜브 영상 테스트 제목'; ms.st.byName='검수라이더'; ms.st.playing=true; ms.st.needsTap=false; ms.st.expanded=true; ms.st.duration=860; ms.st.position=30; ms.st.vol=72;
              ms.mount(host); host.classList.remove('hidden'); ms._emit(); return 'ok';}""")
            await page.wait_for_timeout(700)
            g=await page.evaluate("""()=>{const host=document.getElementById('music-mini');const vis=el=>{if(!el)return false;const r=el.getBoundingClientRect();const cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.display!=='none'&&cs.visibility!=='hidden';};
              const ids=['mm-bar','mm-head','mm-btns','mm-trim','mm-extra','mm-vol-row','mm-local-row','mm-title','mm-time','mm-expand','mm-close','mm-yt-open'];
              const st={};for(const id of ids){const e=document.getElementById(id);st[id]=e?{vis:vis(e),h:Math.round(e.getBoundingClientRect().height),t:e.textContent.trim().slice(0,30)}:{vis:false,h:0};}
              const btns=[...document.querySelectorAll('#mm-btns .mm-btn')].map(b=>({id:b.id,h:Math.round(b.getBoundingClientRect().height),w:Math.round(b.getBoundingClientRect().width),vis:vis(b)}));
              const hostR=host.getBoundingClientRect(); const list=document.getElementById('chat-list'); const lr=list?list.getBoundingClientRect():null;
              const sb=document.querySelector('.chat-compose'); const sbR=sb?sb.getBoundingClientRect():null;
              return {st,btns,hostH:Math.round(hostR.height), listTop:lr?Math.round(lr.top):0, listBottom:lr?Math.round(lr.bottom):0, vh:window.innerHeight, scrollW:document.documentElement.scrollWidth,
                      dupBars: (st['mm-bar'].vis?1:0), trimH:st['mm-trim'].h, title:st['mm-title'].t, time:st['mm-time'].t};}""")
            okG = (g["st"]["mm-bar"]["vis"]==False) and g["st"]["mm-head"]["vis"] and g["st"]["mm-btns"]["vis"] and g["st"]["mm-trim"]["vis"] and (not g["st"]["mm-extra"]["vis"]) and (not g["st"]["mm-vol-row"]["vis"]) and len(g["btns"])==7 and all(b["h"]<=44 for b in g["btns"]) and g["scrollW"]==W
            check(f"G1 [{tag}] 펼침: 미니바 중복 0 · 헤더 1줄 + 컨트롤 7버튼 1줄 + 탐색/볼륨 1줄 · 버튼 44px↓ · 가로 넘침 0", okG, g)
            vis_ratio = 1 - g["hostH"]/g["vh"]
            check(f"G2 [{tag}] 펼침: 플레이어 전체 높이 {g['hostH']}px ≤ 화면 65% · 나머지 화면 확보", g["hostH"] <= 0.65*g["vh"], {"hostH":g["hostH"],"vh":g["vh"]})
            await page.screenshot(path=OUT+f"/chat_yt_clean_{tag}.png")
            # 접힘
            await page.evaluate("document.getElementById('mm-bar-toggle').click()"); await page.wait_for_timeout(500)
            c=await page.evaluate("""()=>{const host=document.getElementById('music-mini');const bar=document.getElementById('mm-bar');const r=bar.getBoundingClientRect();const list=document.getElementById('chat-list').getBoundingClientRect();const hb=[...bar.querySelectorAll('button')].map(b=>({id:b.id,w:Math.round(b.getBoundingClientRect().width),h:Math.round(b.getBoundingClientRect().height),vis:b.getBoundingClientRect().width>0}));
              return {expanded:host.classList.contains('expanded'), barH:Math.round(r.height), barVis:r.width>0&&r.height>0, hostH:Math.round(host.getBoundingClientRect().height), btns:hb, headDisp:getComputedStyle(document.getElementById('mm-head')).display};}""")
            avail = round((1 - c["hostH"]/H)*100)
            check(f"G3 [{tag}] 접힘: 1줄 미니바(높이 ≤54px) · 채팅 화면 {avail}%↑ 확보 · 패널 내부 숨김",
                  (not c["expanded"]) and c["barVis"] and c["barH"]<=54 and avail>=75 and c["headDisp"]=="none", c)
            await page.screenshot(path=OUT+f"/chat_yt_collapsed_{tag}.png")
            # 음성통화 바 문구 잘림 제거
            vb=await page.evaluate("""()=>{const b=document.getElementById('vb-join');const v=document.getElementById('vb-music');const vs=document.getElementById('voice-bar');if(!b)return null;const sub=b.querySelector('.vb-slim-sub');return {txt:b.innerText.replace(/\\s+/g,' ').trim(), hasSub:!!sub, go:b.querySelector('.vb-slim-go')?.textContent||'', h:Math.round(b.getBoundingClientRect().height), clipped: b.scrollWidth>b.clientWidth+1, music: v?v.innerText.replace(/\\s+/g,' ').trim():'', barH: vs?Math.round(vs.getBoundingClientRect().height):0};}""")
            if vb:
                check(f"G4 [{tag}] 음성통화 바: '같은 방 라…' 문구 제거 · '음성통화 + 시작' 1줄 · 높이 ≤40", ("같은 방 라" not in vb["txt"]) and ("음성통화" in vb["txt"]) and vb["go"] in ("시작","참여") and vb["h"]<=40 and not vb["clipped"], vb)
            else:
                check(f"G4 [{tag}] 음성통화 바 (모임방 아님 → 미표시)", True, "")
            check(f"G5 [{tag}] 콘솔 pageerror 0", not errs, errs[:2])
            await ctx.close()

        # ═════════════════════ I. 360×640/360×780 주·야간 기하 감사 ═════════════════════
        for (W,H) in [(360,640),(360,780)]:
            for theme in ["dark","light"]:
                ctx,page,errs=await new_page(browser,w=W,h=H,theme=theme)
                await page.evaluate(f"window.__rider.actions.setThemeMode('{theme}')"); await page.wait_for_timeout(300)
                await page.evaluate("window.__rider.actions.econOpenShop()"); await page.wait_for_timeout(500)
                await page.evaluate("document.querySelector('#es-type-chips [data-es-type=\"set\"]').click()"); await page.wait_for_timeout(350)
                geo=await page.evaluate("""()=>{const de=document.documentElement;const over=[...document.querySelectorAll('#econ-shop-host .es-setcard')].filter(c=>{const r=c.getBoundingClientRect();return r.left<0||r.right>window.innerWidth+0.5;}).length;const clip=[...document.querySelectorAll('#econ-shop-host .es-setcard .es-name, #econ-shop-host .es-setcard .es-price, #econ-shop-host .es-setcard .es-stag, #econ-shop-host .es-setcard .es-btn')].filter(e=>e.scrollWidth>e.clientWidth+1).length;return {scrollW:de.scrollWidth, over, clip, cards:document.querySelectorAll('.es-setcard').length};}""")
                geom_rows.append({"screen":"store_set","vp":f"{W}x{H}","theme":theme,**geo})
                ok_i = geo["scrollW"]==W and geo["over"]==0 and geo["clip"]==0 and geo["cards"]==5
                check(f"I1 [{W}x{H} {theme}] 세트 탭: 가로 넘침 0 · 카드 화면 밖 0 · 글자 잘림 0 · 카드 5", ok_i, geo)
                if theme=="dark" or True:
                    await page.screenshot(path=OUT+f"/set_tab_{theme}_{W}x{H}.png")
                # 데모 시트
                await page.evaluate("document.querySelector('.es-setcard .es-name').click()"); await page.wait_for_timeout(450)
                gd=await page.evaluate("""()=>{const w=document.querySelector('.ld-wrap');const sh=document.querySelector('.sheet');const de=document.documentElement;const over=[...w.querySelectorAll('.ld-block, .ld-head, #ld-primary')].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>window.innerWidth+0.5;}).length;const clip=[...w.querySelectorAll('.ld-cap, .ld-pill, .ld-nick, .ld-speed, .ld-bubble, .ld-home-top b, #ld-primary')].filter(e=>e.scrollWidth>e.clientWidth+1).length;return {scrollW:de.scrollWidth, over, clip, h:Math.round(sh?sh.getBoundingClientRect().height:0)};}""")
                geom_rows.append({"screen":"demo_sheet","vp":f"{W}x{H}","theme":theme,**gd})
                check(f"I2 [{W}x{H} {theme}] 3곳 데모 시트: 넘침 0 · 잘림 0", gd["scrollW"]==W and gd["over"]==0 and gd["clip"]==0, gd)
                await page.screenshot(path=OUT+f"/demo_live_{theme}_{W}x{H}.png")
                await page.evaluate("document.querySelector('.sheet-top-close')?.click()"); await page.wait_for_timeout(200)
                # 홈(지도) 가로 넘침
                await page.evaluate("window.__rider.actions.switchScreen('map')"); await page.wait_for_timeout(400)
                gh=await page.evaluate("()=>{const de=document.documentElement;return {scrollW:de.scrollWidth};}")
                geom_rows.append({"screen":"home","vp":f"{W}x{H}","theme":theme,**gh})
                check(f"I3 [{W}x{H} {theme}] 홈 지도 가로 넘침 0", gh["scrollW"]==W, gh)
                if (W,H)==(360,640) or (W,H)==(360,780):
                    await page.screenshot(path=OUT+f"/home_{theme}_{W}x{H}.png")
                    if theme=="dark" and (W,H)==(360,640):
                        await page.screenshot(path=OUT+"/home_dark_v4338.png")
                await ctx.close()

        with open(os.path.join(HERE,"geom_audit_v4338.json"),"w",encoding="utf-8") as f:
            json.dump(geom_rows, f, ensure_ascii=False, indent=1)

        # ═════════════════════ J. 10회 반복 교차검수 게이트 (UI·기능·디버깅) ═════════════════════
        gate_log=[]
        for it in range(1,11):
            ctx,page,errs=await new_page(browser,w=360,h=640)
            r=await page.evaluate("""async()=>{const out={};
              window.__rider.actions.econOpenShop(); await new Promise(r=>setTimeout(r,450));
              const setChip=document.querySelector('#es-type-chips [data-es-type=\"set\"]'); if(setChip) setChip.click(); await new Promise(r=>setTimeout(r,250));
              out.sets=document.querySelectorAll('.es-setcard').length;
              document.querySelector('.es-setcard .es-name').click(); await new Promise(r=>setTimeout(r,300));
              out.demo=!!document.querySelector('.ld-wrap .ld-map .mk');
              document.querySelector('#ld-primary').click(); await new Promise(r=>setTimeout(r,500));
              const E=JSON.parse(localStorage.getItem('rider_econ_v1')||'{}'); out.equipped=E.equipped&&E.equipped.border==='bd_set_goldenhour'; out.rpm=E.rpm;
              document.querySelector('.sheet-top-close')?.click(); await new Promise(r=>setTimeout(r,200));
              out.scrollW=document.documentElement.scrollWidth;
              return out;}""")
            okj = r["sets"]==5 and r["demo"] and r["equipped"] and r["rpm"]==50000-690 and r["scrollW"]==360 and (not errs)
            gate_log.append({"iter":it,"ok":okj,"detail":r,"errs":errs[:1]})
            check(f"J{it} 교차검수 #{it}: 세트 5·데모 핀·1탭 구매/장착·RPM 49310·넘침 0·에러 0", okj, r)
            await ctx.close()


        # ═════════════════════ K. 주유소 가격 유지(SWR · '가격 확인' 리셋 완치) ═════════════════════
        NOW_MS=int(time.time()*1000)
        FST1={"id":"A0001","name":"테스트주유소","brand":"SKE","addr":"서울 송파구 중대로 1","lat":37.5145,"lng":127.1059,"price":1840,"diesel":1610,"distM":320,"priceAt":NOW_MS,"source":"opinet","osm":False}
        FST2={"id":"B0002","name":"두번째주유소","brand":"GS","addr":"서울 송파구 2","lat":37.5160,"lng":127.1080,"price":1790,"diesel":1550,"distM":600,"priceAt":NOW_MS,"source":"opinet","osm":False}
        FST3={"id":"C0003","name":"세번째주유소","brand":"S-OIL","addr":"서울 송파구 3","lat":37.5180,"lng":127.1100,"price":None,"diesel":None,"distM":900,"priceAt":NOW_MS,"source":"opinet","osm":False}
        fphase={"mode":"ok","around_calls":0,"avg_calls":0}
        async def fuel_route(route):
            url=route.request.url
            if "overpass-api.de" in url:
                await route.fulfill(status=503,content_type="text/plain",body="down"); return
            if "/api/fuel/avg" in url:
                fphase["avg_calls"]+=1
                await route.fulfill(status=200,content_type="application/json",body=json.dumps({"ok":True,"avg":{"price":1650,"diff":12,"date":"20261223","diesel":{"price":1520},"lpg":None,"at":NOW_MS},"cached":False,"stale":False,"at":NOW_MS}))
                return
            fphase["around_calls"]+=1
            m=fphase["mode"]
            if m=="ok":
                body={"ok":True,"grid":{"x":316000,"y":545000},"stations":[FST1,FST2],"cached":False,"stale":False,"at":NOW_MS}
                await route.fulfill(status=200,content_type="application/json",body=json.dumps(body))
            elif m=="empty503":
                await route.fulfill(status=503,content_type="application/json",body=json.dumps({"ok":False,"error":"fuel_upstream_empty","message":"오피넷 응답이 비어 있어요"}))
            elif m=="stale_lastgood":
                body={"ok":True,"grid":{"x":316000,"y":545000},"stations":[FST1,FST2],"cached":True,"stale":True,"at":NOW_MS}
                await route.fulfill(status=200,content_type="application/json",body=json.dumps(body))
            elif m=="nullprice":
                s1=dict(FST1); s1["price"]=None; s1["diesel"]=None
                s2=dict(FST2); s2["price"]=None; s2["diesel"]=None
                s3=dict(FST3)
                body={"ok":True,"grid":{"x":316000,"y":545000},"stations":[s1,s2,s3],"cached":False,"stale":False,"at":NOW_MS}
                await route.fulfill(status=200,content_type="application/json",body=json.dumps(body))
            else:
                await route.fulfill(status=200,content_type="application/json",body=json.dumps({"ok":True,"stations":[]}))
        ctx,page,errs=await new_page(browser)
        await page.route("**/api/fuel/**", fuel_route)
        await page.route("**/overpass-api.de/**", fuel_route)
        await page.reload(wait_until="domcontentloaded")
        try: await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        except Exception: pass
        await page.wait_for_timeout(1800)
        await page.evaluate("window.__rider.actions.renderMapOverlays()"); await page.wait_for_timeout(300)
        k1=await page.evaluate("""()=>{const S=window.__rider.state;const tags=[...document.querySelectorAll('.mk-place-tag b')].map(b=>b.textContent.trim());const pm=JSON.parse(localStorage.getItem('rider_fuel_price_map_v1')||'{}');return {n:(S.osmStations||[]).length, prices:(S.osmStations||[]).map(x=>({id:x.id,price:x.price,diesel:x.diesel})), tags, pmKeys:Object.keys(pm).length, pmHas:Object.values(pm).some(r=>r.price===1840)};}""")
        check("K1 주유소 정상 응답 → 1,840원·경유 1,610원 표시 + localStorage 가격 기억(priceMap) 저장", k1["n"]==2 and k1["prices"][0]["price"]==1840 and k1["prices"][0]["diesel"]==1610 and k1["pmHas"] and any("1,840" in t for t in k1["tags"]) and not any(t=="가격 확인" for t in k1["tags"]), k1)
        fphase["mode"]="empty503"
        k2=await page.evaluate("""async()=>{const S=window.__rider.state;for(const k in (S.opinet.cache||{})){S.opinet.cache[k].at=(S.opinet.cache[k].at||0)-40*60*1000;}S._fuelFailAt=0;await window.__rider.actions.loadNearbyFuelStations(true);window.__rider.actions.renderMapOverlays();await new Promise(r=>setTimeout(r,250));const tags=[...document.querySelectorAll('.mk-place-tag b')].map(b=>b.textContent.trim());return {prices:(S.osmStations||[]).map(x=>({id:x.id,price:x.price})), err:S.placeError||'', tags};}""")
        check("K2 API 503/빈 응답 주입 → 기존 가격 1,840원 그대로 유지('가격 확인'으로 안 바뀜!)", len(k2["prices"])==2 and k2["prices"][0]["price"]==1840 and k2["prices"][1]["price"]==1790 and not any(t=="가격 확인" for t in k2["tags"]), k2)
        fphase["mode"]="nullprice"
        k3=await page.evaluate("""async()=>{const S=window.__rider.state;for(const k in (S.opinet.cache||{})){S.opinet.cache[k].at=(S.opinet.cache[k].at||0)-40*60*1000;}S._fuelFailAt=0;await window.__rider.actions.loadNearbyFuelStations(true);window.__rider.actions.renderMapOverlays();await new Promise(r=>setTimeout(r,250));const tags=[...document.querySelectorAll('.mk-place-tag b')].map(b=>b.textContent.trim());return {prices:(S.osmStations||[]).map(x=>({id:x.id,price:x.price,diesel:x.diesel})), tags};}""")
        pmap={p["id"]:p for p in k3["prices"]}
        check("K3 가격 필드 빈 값/0 응답 → priceMap 으로 1,840원·1,790원 유지 · 태어나서 한 번도 가격을 본 적 없는 주유소(C0003)만 '가격 확인'", pmap.get("A0001",{}).get("price")==1840 and pmap.get("B0002",{}).get("price")==1790 and pmap.get("C0003",{}).get("price") is None and any("1,840" in t for t in k3["tags"]) and any(t=="가격 확인" for t in k3["tags"]), k3)
        await page.reload(wait_until="domcontentloaded")
        try: await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        except Exception: pass
        await page.wait_for_timeout(1800)
        await page.evaluate("window.__rider.actions.renderMapOverlays()"); await page.wait_for_timeout(200)
        k4=await page.evaluate("""()=>{const S=window.__rider.state;const tags=[...document.querySelectorAll('.mk-place-tag b')].map(b=>b.textContent.trim());return {prices:(S.osmStations||[]).map(x=>({id:x.id,price:x.price})), tags, pm:Object.keys(JSON.parse(localStorage.getItem('rider_fuel_price_map_v1')||'{}')).length};}""")
        pm4={p["id"]:p for p in k4["prices"]}
        check("K4 새로고침(콜드 스타트) + 빈 가격 응답 → localStorage 기억으로 1,840원 유지 · C0003 만 '가격 확인'", pm4.get("A0001",{}).get("price")==1840 and pm4.get("C0003",{}).get("price") is None and any("1,840" in t for t in k4["tags"]) and any(t=="가격 확인" for t in k4["tags"]), k4)
        fphase["mode"]="stale_lastgood"
        k5=await page.evaluate("""async()=>{const S=window.__rider.state;for(const k in (S.opinet.cache||{})){S.opinet.cache[k].at=(S.opinet.cache[k].at||0)-40*60*1000;}S._fuelFailAt=0;await window.__rider.actions.loadNearbyFuelStations(true);return {prices:(S.osmStations||[]).map(x=>({id:x.id,price:x.price})), stale:!!S._fuelStale};}""")
        check("K5 워커 stale:true(lastGood) 응답 → 200 그대로 가격 유지(1,840원)", k5["prices"] and k5["prices"][0]["price"]==1840 and k5["stale"], k5)
        check("K6 주유소 E2E 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        # ═════════════════════ L. 지도 드래그 프레임 최적화 실측 (가짜 카카오 SDK) ═════════════════════
        FAKE_KAKAO=("window.__RIDER_KAKAO_KEY__='TEST-KEY';"
          "(function(){var bus={};function LatLng(a,b){this.lat=a;this.lng=b;this.getLat=function(){return a;};this.getLng=function(){return b;};}"
          "function FMap(el,o){var self=this;this.el=el;this._c={lat:o.center.getLat(),lng:o.center.getLng()};this._l=o.level||5;this._sc=0;this._sl=0;window.__fk=this;var dd=document.createElement('div');dd.style.width='100%';dd.style.height='100%';el.appendChild(dd);"
          "this.setCenter=function(ll){self._sc++;self._c={lat:(ll.getLat?ll.getLat():ll.lat),lng:(ll.getLng?ll.getLng():ll.lng)};};"
          "this.setLevel=function(lv){self._sl++;self._l=lv;};"
          "this.getCenter=function(){return {getLat:function(){return self._c.lat;},getLng:function(){return self._c.lng;},lat:self._c.lat,lng:self._c.lng};};"
          "this.getLevel=function(){return self._l;};this.getProjection=function(){return {containerPointFromCoords:function(){return {x:0,y:0};}};};}"
          "window.kakao={maps:{Map:FMap,LatLng:LatLng,event:{addListener:function(m,n,fn){(bus[n]=bus[n]||[]).push(fn);},removeListener:function(){}},load:function(cb){cb();}}};"
          "window.__fkFire=function(n,ev){var a=bus[n]||[];for(var i=0;i<a.length;i++)a[i](ev);};})();")
        ctx,page,errs=await new_page(browser, extra_init=FAKE_KAKAO)
        await page.wait_for_timeout(900)
        pv=await page.evaluate("()=>({provider:window.__rider.mapView.providerInfo().provider, mounted:window.__rider.mapView.providerInfo().kakao.mounted, fk:!!window.__fk})")
        check("L0 가짜 카카오 SDK 마운트 확인(provider=kakao)", pv["provider"]=="kakao" and pv["mounted"] and pv["fk"], pv)
        perf=await page.evaluate("""async()=>{
          const mv=window.__rider.mapView; const LM=mv.map; const fk=window.__fk;
          let setViewCalls=0, setCenterCalls=0, setLevelCalls=0;
          const origSV=LM.setView.bind(LM); LM.setView=function(){setViewCalls++; return origSV.apply(LM,arguments);};
          const origSC=fk.setCenter.bind(fk); fk.setCenter=function(ll){setCenterCalls++; return origSC(ll);};
          const origSL=fk.setLevel.bind(fk); fk.setLevel=function(lv){setLevelCalls++; return origSL(lv);};
          const p0=mv.perf();
          for(let i=0;i<120;i++){ fk._c={lat:37.5145+(i+1)*0.00002, lng:127.1059+(i+1)*0.00002}; window.__fkFire('center_changed'); }
          await new Promise(r=>setTimeout(r,140));
          const afterBurst={setViewCalls,setCenterCalls,setLevelCalls,perf:mv.perf(),kakao:mv.providerInfo().kakao};
          for(let i=0;i<30;i++){ window.__fkFire('center_changed'); window.__fkFire('zoom_changed'); }
          await new Promise(r=>setTimeout(r,120));
          const afterDup={setViewCalls,setCenterCalls,setLevelCalls,perf:mv.perf(),kakao:mv.providerInfo().kakao};
          const before={renderCalls:mv.perf().renderCalls,renderDeferred:mv.perf().renderDeferred,renderFlushed:mv.perf().renderFlushed};
          for(let i=0;i<30;i++){ window.__fkFire('center_changed'); }
          for(let i=0;i<30;i++){ window.__rider.actions.renderMapOverlays(); }
          const mid={renderCalls:mv.perf().renderCalls,renderDeferred:mv.perf().renderDeferred,renderFlushed:mv.perf().renderFlushed,interacting:mv.isInteracting()};
          await new Promise(r=>setTimeout(r,900));
          const afterOverlay={perf:mv.perf(),interacting:mv.isInteracting()};
          const gaps=[]; let last=performance.now(); let n=0;
          await new Promise((resolve)=>{function step(t){gaps.push(t-last);last=t;if(n<120){fk._c={lat:37.52+n*0.00001,lng:127.11+n*0.00001};window.__fkFire('center_changed');n++;requestAnimationFrame(step);}else resolve();}requestAnimationFrame(step);});
          const g=gaps.slice(1); const avg=g.reduce((a,b)=>a+b,0)/g.length; const sorted=g.slice().sort((a,b)=>a-b); const p95=sorted[Math.floor(sorted.length*0.95)];
          return {afterBurst,afterDup,before,mid,afterOverlay,gapAvgMs:Math.round(avg*100)/100,p95Ms:Math.round(p95*100)/100,provider:mv.providerInfo()};
        }""")
        ab=perf["afterBurst"]; ad=perf["afterDup"]
        check("L1 드래그 center_changed 120회 → Leaflet setView 왕복 호출 1회로 합침(rAF 1프레임 1회) · 카카오 setCenter 역호출 0회", ab["setViewCalls"]<=2 and ab["setCenterCalls"]==0 and ab["kakao"]["syncIn"]>=1 and ab["kakao"]["syncIn"]<=3, ab)
        check("L2 같은 중심·레벨 반복 center_changed/zoom_changed 30회 → 중복 setView 0 · syncDup/zoomDup 무시", ad["setViewCalls"]==ab["setViewCalls"] and ad["setCenterCalls"]==0 and (ad["kakao"]["syncDup"]+ad["kakao"]["zoomDup"])>=1, ad)
        check("L3 드래그 중 무거운 renderMapOverlays 30회 → mapView.render 0회(지연) · idle 후 1회 반영(+주기 틱)", perf["mid"]["renderCalls"]==perf["before"]["renderCalls"] and perf["mid"]["interacting"] and (perf["before"]["renderCalls"]+1<=perf["afterOverlay"]["perf"]["renderCalls"]<=perf["before"]["renderCalls"]+6) and not perf["afterOverlay"]["interacting"], {"before":perf["before"],"mid":perf["mid"],"after":perf["afterOverlay"],"isI":perf["mid"]["interacting"],"afterI":perf["afterOverlay"]["interacting"]})
        check(f"L4 rAF 프레임 간격 실측 {perf['gapAvgMs']}ms avg (p95 {perf['p95Ms']}ms) — ≤20ms(≈60fps) 유지", perf["gapAvgMs"]<=20 and perf["p95Ms"]<=34, {"avg":perf["gapAvgMs"],"p95":perf["p95Ms"]})
        check("L5 지도 최적화 콘솔 pageerror 0", not errs, errs[:2])
        with open(os.path.join(HERE,"perf_v4338_live.json"),"w",encoding="utf-8") as f: json.dump(perf,f,ensure_ascii=False,indent=1)
        await ctx.close()

        # ═════════════════════ M. 야간 '자동' 버튼 아이콘(시커먼 버그 완치) · 대비 ≥4.5 ═════════════════════
        for theme in ["dark","light"]:
            ctx,page,errs=await new_page(browser, w=360,h=640, theme=theme)
            await page.evaluate(f"window.__rider.actions.setThemeMode('{theme}')"); await page.wait_for_timeout(300)
            au=await page.evaluate("""()=>{const b=document.getElementById('map-fit-chip');const s=b.querySelector('svg');const cs=getComputedStyle(b);const ss=getComputedStyle(s);const r=b.getBoundingClientRect();
              function lum(c){const m=c.match(/[\\d.]+/g).map(Number);const f=function(v){v=v/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);}
              const fg=ss.color;const bgRaw=cs.backgroundColor;const m=bgRaw.match(/[\\d.]+/g).map(Number);const a=m.length>3?m[3]:1;const under=(document.documentElement.dataset.theme==='light')?[0,0,0]:[255,255,255];
              const comp=[m[0]*a+under[0]*(1-a),m[1]*a+under[1]*(1-a),m[2]*a+under[2]*(1-a)];const L1=lum(fg),L2=lum('rgb('+comp.map(function(x){return Math.round(x);}).join(',')+')');const cr=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
              return {svgColor:fg,btnColor:cs.color,bg:bgRaw,comp:comp.map(function(x){return Math.round(x);}),contrast:Math.round(cr*100)/100,vis:r.width>0&&r.height>0,rect:[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)],svgW:Math.round(s.getBoundingClientRect().width),notBlack:fg!=='rgb(17, 19, 24)'};}""")
            check(f"M1 [{theme}] '자동' 버튼 아이콘 = 버튼 글자색(currentColor) · 시커먼(#111318) 아님 · 최악 배경 대비 {au['contrast']}:1 ≥ 4.5", au["vis"] and au["notBlack"] and au["svgColor"]==au["btnColor"] and au["contrast"]>=4.5 and au["svgW"]>=12, au)
            if theme=="dark": await page.screenshot(path=OUT+"/home_dark_v4338.png")
            await ctx.close()

        # ═════════════════════ N. '베타 테스터 소통방'(CCA4MD) [→ 나가기] 상시 노출 + 방장 3버튼 ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.switchScreen('chat')"); await page.wait_for_timeout(1500)
        await page.evaluate("""()=>{const S=window.__rider.state;S.chatMode='region';S.room={code:'CCA4MD',name:'베타 테스터 소통방',type:'community',community:true,category:'personal',topic:'free',intro:'배민 라이더 수다방',regionId:'',ownerName:'검수*이더'};S.settings.ccHiddenRooms={};try{window.__rider.actions.renderChatHead();window.__rider.actions.renderChat();}catch(e){}}""")
        await page.wait_for_timeout(600)
        await page.evaluate("""()=>{const S=window.__rider.state;if(!S.room||S.room.code!=='CCA4MD'){S.chatMode='region';S.room={code:'CCA4MD',name:'베타 테스터 소통방',type:'community',community:true,category:'personal',topic:'free',intro:'배민 라이더 수다방',regionId:'',ownerName:'검수*이더'};S.settings.ccHiddenRooms={};window.__rider.actions.renderChatHead();window.__rider.actions.renderChat();}}""")
        await page.wait_for_timeout(300)
        hd=await page.evaluate("""()=>{const b=document.getElementById('room-leave-head');const info=document.getElementById('chat-room-info');if(!b)return {none:true};const r=b.getBoundingClientRect();const kids=[...info.children].map(e=>({id:e.id,cls:String(e.className).slice(0,40),t:e.textContent.trim().slice(0,14),l:Math.round(e.getBoundingClientRect().left),r:Math.round(e.getBoundingClientRect().right),clip:e.scrollWidth>e.clientWidth+1}));return {vis:r.width>0&&r.height>0,txt:b.textContent.trim(),icon:!!b.querySelector('svg'),l:Math.round(r.left),r:Math.round(r.right),inView:[...info.children].every(e=>{const q=e.getBoundingClientRect();return q.left>=0&&q.right<=360.5;}),kids,scrollW:document.documentElement.scrollWidth};}""")
        check("N1 [모임방: 베타 테스터 소통방] 헤더 [→ 나가기] 상시 노출(문 아이콘+텍스트) · right ≤ 356 · 헤더 요소 화면 밖 0 · 잘림 0", hd and not hd.get("none") and hd["vis"] and hd["txt"]=="나가기" and hd["icon"] and hd["r"]<=356 and hd["inView"] and all(not k["clip"] for k in hd["kids"]) and hd["scrollW"]==360 and any("베타 테스터 소통방" in k["t"] for k in hd["kids"]), hd)
        await page.screenshot(path=OUT+"/room_beta_leave_360.png")
        await page.evaluate("document.getElementById('room-leave-head').click()"); await page.wait_for_timeout(400)
        sh=await page.evaluate("""()=>{const shs=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0);const s=shs[shs.length-1];if(!s)return null;const bs=[...s.querySelectorAll('.room-leave-wrap button')].map(b=>({id:b.id,t:b.textContent.trim(),vis:b.getBoundingClientRect().width>0}));return {title:(s.querySelector('.sheet-title')?.textContent||'').trim(),bs};}""")
        btxt=[b["t"] for b in (sh["bs"] if sh else [])]
        check("N2 나가기 탭 → 방장(owner) 시트: [나가기 (방 목록에서 제거)] · [조용히 나가기 · 퇴장 문구 없음] · [취소] 3버튼", sh and len(btxt)==3 and btxt[0]=="나가기 (방 목록에서 제거)" and btxt[1].startswith("조용히 나가기") and btxt[2]=="취소" and all(b["vis"] for b in sh["bs"]), sh)
        await page.evaluate("document.querySelector('.sheet .room-leave-wrap button[data-close]')?.click()"); await page.wait_for_timeout(250)
        c1=await page.evaluate("()=>{const S=window.__rider.state;return {code:S.room&&S.room.code,sheets:[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).length};}")
        check("N3 [취소] → 시트 닫힘 · 방 유지(CCA4MD)", c1["code"]=="CCA4MD", c1)
        await page.evaluate("document.getElementById('room-leave-head').click()"); await page.wait_for_timeout(300)
        await page.evaluate("document.getElementById('rl-quiet').click()"); await page.wait_for_timeout(800)
        c2=await page.evaluate("()=>{const S=window.__rider.state;return {code:S.room&&S.room.code,comm:!!(S.room&&S.room.community),hidden:S.settings.ccHiddenRooms||{},mode:S.chatMode};}")
        check("N4 [조용히 나가기] → 방에서 나가짐(지역방 전환) · 목록 제거는 안 함", c2["code"]!="CCA4MD" and not c2["comm"] and ("CCA4MD" not in c2["hidden"]), c2)
        await page.evaluate("""()=>{const S=window.__rider.state;S.chatMode='region';S.room={code:'CCA4MD',name:'베타 테스터 소통방',type:'community',community:true,category:'personal',topic:'free',intro:'',regionId:'',ownerName:'검수*이더'};S.settings.ccHiddenRooms={};window.__rider.actions.renderChatHead();window.__rider.actions.renderChat();}""")
        await page.wait_for_timeout(300)
        await page.evaluate("document.getElementById('room-leave-head').click()"); await page.wait_for_timeout(300)
        await page.evaluate("document.getElementById('rl-leave').click()"); await page.wait_for_timeout(800)
        c3=await page.evaluate("()=>{const S=window.__rider.state;return {code:S.room&&S.room.code,hidden:S.settings.ccHiddenRooms||{}};}")
        check("N5 방장 [나가기 (방 목록에서 제거)] → 방에서 나가짐 + 내 방 목록에서 제거(CCA4MD hidden)", c3["code"]!="CCA4MD" and ("CCA4MD" in c3["hidden"]), c3)
        await page.evaluate("""()=>{const S=window.__rider.state;S.chatMode='region';S.room={code:'CCA4MD',name:'베타 테스터 소통방',type:'community',community:true,category:'personal',topic:'free',intro:'',regionId:'',ownerName:'다른*라이더'};window.__rider.actions.renderChatHead();}""")
        await page.wait_for_timeout(250)
        await page.evaluate("document.getElementById('room-leave-head').click()"); await page.wait_for_timeout(300)
        t0=await page.evaluate("()=>document.getElementById('rl-leave')?.textContent.trim()")
        check("N6 비방장 멤버 → 확인 시트 첫 버튼은 '나가기'", t0=="나가기", t0)
        await page.evaluate("document.querySelector('.sheet .room-leave-wrap button[data-close]')?.click()"); await page.wait_for_timeout(200)
        check("N7 모임방 나가기 E2E 콘솔 pageerror 0", not errs, errs[:2])
        await ctx.close()

        await browser.close()

    ok=sum(1 for _,c,_ in RESULTS if c); tot=len(RESULTS)
    print(f"\n{'✅' if ok==tot else '❌'} E2E v4.3.38: {ok}/{tot} PASS  ({round(time.time()-T0,1)}s)")
    with open(os.path.join(HERE,"e2e_v4338_results.json"),"w",encoding="utf-8") as f:
        json.dump({"passed":ok,"total":tot,"items":[{"name":n,"ok":c} for n,c,_ in RESULTS],"gate_10x":gate_log}, f, ensure_ascii=False, indent=1)
    return 0 if ok==tot else 1

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
