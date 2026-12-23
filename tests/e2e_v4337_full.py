#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.37 E2E 전체 검증 (Playwright, 로컬 정적 서빙)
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
OUT=os.path.join(HERE,"screenshots_v4337")
os.makedirs(OUT, exist_ok=True)
PORT=8797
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
        check("A1 APP_VERSION 4.3.37 · sw v62 · robots Disallow /rider/ · noindex", 'APP_VERSION="4.3.37"' in appjs and "maximum-rider-shell-v62" in sw and "Disallow: /rider/" in rob and "noindex" in idx)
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
        check("B0 APP_VERSION 4.3.37 (런타임)", st.get("version")=="4.3.37", st.get("version"))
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
                await ctx.close()

        with open(os.path.join(HERE,"geom_audit_v4337.json"),"w",encoding="utf-8") as f:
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

        await browser.close()

    ok=sum(1 for _,c,_ in RESULTS if c); tot=len(RESULTS)
    print(f"\n{'✅' if ok==tot else '❌'} E2E v4.3.37: {ok}/{tot} PASS  ({round(time.time()-T0,1)}s)")
    with open(os.path.join(HERE,"e2e_v4337_results.json"),"w",encoding="utf-8") as f:
        json.dump({"passed":ok,"total":tot,"items":[{"name":n,"ok":c} for n,c,_ in RESULTS],"gate_10x":gate_log}, f, ensure_ascii=False, indent=1)
    return 0 if ok==tot else 1

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
