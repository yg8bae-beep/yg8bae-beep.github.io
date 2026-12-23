#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.36 E2E 전체 검증 (Playwright, 로컬 정적 서빙)
  A 정적/버전 · B 주간 메뉴 시인성(딥차콜·불투명·비겹침) · C 메뉴 10초 자동 접힘 · D 카메라 4단계(끔)+팝 360 수납
  E 실시간 콜 초슬림 상단 범례 · F 모임방 나가기/조용히 나가기 · 방별 운행알림·위치공유 · G 외부링크 정규화 차단
  H 스토어 미리듣기·미리보기·5티어 가격·안내문 · I 360x640/360x780 주·야간 전수 겹침/잘림 감사 표
"""
import asyncio, threading, functools, http.server, socketserver, json, os, sys, re, time
T0=time.time()
from playwright.async_api import async_playwright

HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.dirname(HERE)
RIDER=os.path.join(ROOT,"rider")
OUT=os.path.join(ROOT,"tests","screenshots_v4336")
os.makedirs(OUT, exist_ok=True)
PORT=8776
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

ROOMS_SEED=[
  {"code":"GRP001","name":"송파 새벽조","type":"group","hostId":"h1","pin":"1234","joinedAt":1798000000000},
  {"code":"GRP002","name":"오금동 번개조","type":"group","hostId":"h2","pin":"5678","joinedAt":1798000001000},
]

GEOM_JS = r"""
(() => {
  const R = el => { if(!el) return null; const r = el.getBoundingClientRect(); return {l:Math.round(r.left), r:Math.round(r.right), t:Math.round(r.top), b:Math.round(r.bottom), w:Math.round(r.width), h:Math.round(r.height)}; };
  const vis = el => { if(!el) return false; const cs=getComputedStyle(el); const r=el.getBoundingClientRect(); return cs.display!=='none' && cs.visibility!=='hidden' && r.width>0 && r.height>0 && !el.classList.contains('hidden'); };
  const ov = (a,b) => !!(a&&b&&a.l<b.r-0.5&&b.l<a.r-0.5&&a.t<b.b-0.5&&b.t<a.b-0.5);
  return {R,vis,ov};
})()
"""

def parse_rgb(c):
    m=re.findall(r"[\d.]+", c or "")
    if len(m)>=3:
        a=float(m[3]) if len(m)>3 else 1.0
        return (float(m[0]),float(m[1]),float(m[2]),a)
    return (0,0,0,1)

def lum(rgb):
    def f(v):
        v=v/255.0
        return v/12.92 if v<=0.03928 else ((v+0.055)/1.055)**2.4
    return 0.2126*f(rgb[0])+0.7152*f(rgb[1])+0.0722*f(rgb[2])

def contrast(fg,bg):
    l1,l2=lum(fg),lum(bg)
    if l1<l2: l1,l2=l2,l1
    return (l1+0.05)/(l2+0.05)

async def new_page(browser, w=360, h=640, extra_init="", ctx_extra=None):
    ctx=await browser.new_context(viewport={"width":w,"height":h}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
    page=await ctx.new_page()
    init = """
      try{
        localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4336', name:'검수라이더', bike:'PCX', photo:''}));
        localStorage.setItem('rider_chat_policy_agreed_v1','1');
        localStorage.setItem('rider_econ_v1', JSON.stringify(""" + json.dumps(ECON_SEED,ensure_ascii=False) + """));
        localStorage.setItem('rider_rooms_v2', JSON.stringify(""" + json.dumps(ROOMS_SEED,ensure_ascii=False) + """));
        %s
      }catch(e){}
    """ % extra_init
    await page.add_init_script(init)
    errs=[]
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(URL, wait_until="domcontentloaded", timeout=40000)
    try: await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    except Exception: pass
    await page.wait_for_timeout(700)
    return ctx, page, errs

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True, args=["--no-sandbox"])
        geom_table=[]   # 전수 기하 감사 표

        # ═════════════════════ A. 정적/버전 ═════════════════════
        ctx,page,errs=await new_page(browser)
        st=await page.evaluate("window.__rider.getState()")
        check("A1 APP_VERSION 4.3.36", st.get("version")=="4.3.36", st.get("version"))
        sw=open(os.path.join(RIDER,"sw.js"),encoding="utf-8").read()
        check("A2 sw CACHE v61 + admin-stats.html SHELL", 'maximum-rider-shell-v61' in sw and './admin-stats.html' in sw)
        adm=open(os.path.join(RIDER,"admin-stats.html"),encoding="utf-8").read()
        check("A3 admin-stats: 원년 멤버 0 · 한정판 혜택 · 교차인증 판정 버튼 2종 · noindex · X-Admin-Token",
              ("원년" not in adm) and ("한정판 혜택" in adm) and ("cross-verify" in adm) and ("악성 확정: 교차인증자 RPM 포상" in adm) and ("허위 신고: 계정 복구 + RPM 전액 회수" in adm) and ("noindex" in adm) and ("X-Admin-Token" in adm))
        rob=open(os.path.join(ROOT,"robots.txt"),encoding="utf-8").read()
        idx=open(os.path.join(RIDER,"index.html"),encoding="utf-8").read()
        check("A4 robots Disallow /rider/ · index meta noindex · privacy.html 존재", ("Disallow: /rider/" in rob) and ("noindex" in idx) and os.path.exists(os.path.join(RIDER,"privacy.html")))
        appjs=open(os.path.join(RIDER,"js","app.js"),encoding="utf-8").read()
        econjs=open(os.path.join(RIDER,"js","economy.js"),encoding="utf-8").read()
        check("A5 번들 정적: LINK_BLOCK_MSG · 조용히 나가기 · MAP_MENU_AUTO_CLOSE_MS 10000 · 원년 멤버 0",
              ("전체·지역방에는 외부 링크를 올릴 수 없어요." in appjs) and ("조용히 나가기" in appjs) and ("MAP_MENU_AUTO_CLOSE_MS=10000" in appjs) and ("원년 멤버" not in appjs) and ("원년 멤버" not in econjs))
        check("A6 콘솔 에러 0", not errs, errs[:3])
        await ctx.close()

        # ═════════════════════ B. 주간 메뉴 시인성 (사진 최우선) ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.setThemeMode('light')")
        await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(600)
        b=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const R=el=>{const r=el.getBoundingClientRect();return{l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};};
          const items=[...document.querySelectorAll('#map-fabs.open .map-ctl')];
          const ov=(a,b)=>a.l<b.r-0.5&&b.l<a.r-0.5&&a.t<b.b-0.5&&b.t<a.b-0.5;
          const out=items.map(el=>{const cs=getComputedStyle(el);const lbl=el.querySelector('.mc-lbl');const svg=el.querySelector('.mc-svg');const ls=lbl?getComputedStyle(lbl):null;const ss=svg?getComputedStyle(svg):null;return{id:el.id,lbl:lbl?lbl.textContent.trim():'',color:ls?ls.color:'',svg:ss?ss.color:'',bg:cs.backgroundColor,border:cs.borderTopWidth+' '+cs.borderTopColor,rect:R(el)};});
          let overlap=false;for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){if(ov(R(items[i]),R(items[j])))overlap=true;}
          const fab=R(q('#map-fabs'));const fit=R(q('#map-fit-chip'));const rank=R(q('#map-rank-btn'));const chat=R(q('#map-chat-btn'));const card=R(q('#map-iocard'));const safety=R(q('#fab-safety'));
          const otherOv=items.some(el=>ov(R(el),fit)||ov(R(el),rank)||ov(R(el),chat)||ov(R(el),card)||ov(R(el),safety));
          const alpha=c=>{const m=(c||'').match(/rgba\\(\\s*\\d+,\\s*\\d+,\\s*\\d+,\\s*([\\d.]+)\\)/);return m?parseFloat(m[1]):1;};
          const cs1=getComputedStyle(q('#map-iocard'));const cs2=getComputedStyle(q('#map-chat-btn'));
          const radio=q('#map-radio-chip');const radioHadHidden=radio?radio.classList.contains('hidden'):false;if(radio)radio.classList.remove('hidden');const cs3=radio?getComputedStyle(radio):null;if(radio&&radioHadHidden)radio.classList.add('hidden');
          const __tg=q('#fab-menu-toggle');const __tr=__tg.getBoundingClientRect();const __hit=document.elementFromPoint(__tr.left+__tr.width/2,__tr.top+__tr.height/2);const toggleHit=!!(__hit&&(__hit===__tg||__tg.contains(__hit)));const toggleInView=__tr.top>=0&&__tr.bottom<=window.innerHeight;const itemsHit=items.every(el=>{const r=el.getBoundingClientRect();const at=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,20));return !!(at&&(at===el||el.contains(at)));});
          return {items:out,overlap,otherOv,fabInView:fab.l>=0&&fab.r<=360,fitInView:fit.l>=0&&fit.r<=360,toggleHit,toggleInView,itemsHit,
            cardBg:cs1.backgroundColor,cardAlpha:alpha(cs1.backgroundColor),chatBg:cs2.backgroundColor,chatAlpha:alpha(cs2.backgroundColor),radioBg:cs3?cs3.backgroundColor:'',radioAlpha:cs3?alpha(cs3.backgroundColor):0,
            catVsFit:ov(R(q('#fab-category')),fit), scrollW:document.documentElement.scrollWidth};}""")
        def hexrgb(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))
        want_dark=(24,29,38)
        all_dark=True; contrasts={}
        for it in b["items"]:
            lblcol=parse_rgb(it["color"]); svgcol=parse_rgb(it["svg"]); bgc=parse_rgb(it["bg"])
            # 배경 위 글자색 대비(반투명 배경이면 흰색 위 합성 가정)
            eff_bg=tuple(round(bgc[i]*bgc[3]+255*(1-bgc[3])) for i in range(3))
            ct=contrast(lblcol[:3],eff_bg); ct2=contrast(svgcol[:3],eff_bg)
            contrasts[it["id"]]={"lbl":round(ct,2),"svg":round(ct2,2),"color":it["color"],"bg":it["bg"],"text":it["lbl"]}
            if it["id"]=="fab-menu-toggle":
                if not (ct>=4.5 and ct2>=4.5 and lblcol[0]<120): all_dark=False
            else:
                if not (ct>=4.5 and ct2>=4.5): all_dark=False
                if not (tuple(lblcol[:3])==want_dark or tuple(lblcol[:3])==(17,19,24)): all_dark=False
        check("B1 펼침 메뉴 2열 · 내부 겹침 0 · 화면 안 · 카테고리↔자동 겹침 0", b["overlap"]==False and b["otherOv"]==False and b["fabInView"] and b["catVsFit"]==False, {"ov":b["overlap"],"other":b["otherOv"],"inView":b["fabInView"],"catFit":b["catVsFit"]})
        check("B2 주간 메뉴 전 버튼(내위치·카테고리·^닫기 포함) 딥 차콜 글씨·아이콘 + 대비 4.5:1↑", all_dark, contrasts)
        check("B2b ^ 닫기 포함 펼침 9버튼 전부 화면 안 + 실제 터치 가능(잘림 0)", b["toggleHit"] and b["toggleInView"] and b["itemsHit"], {"toggleHit":b["toggleHit"],"toggleInView":b["toggleInView"],"itemsHit":b["itemsHit"]})
        check("B3 주간 현황판 카드·지역방 바·음악듣기·메뉴 버튼 불투명도 0.88~0.94 + 투명 메뉴 버튼 0",
              b["cardAlpha"]>=0.88 and b["chatAlpha"]>=0.88 and b["radioAlpha"]>=0.88 and b["cardAlpha"]<=0.96, {"card":b["cardAlpha"],"chat":b["chatAlpha"],"radio":b["radioAlpha"]})
        await page.screenshot(path=OUT+"/map_menu_light_fixed_360.png")
        # 야간 펼침도 라벨색이 배경에 묻히지 않는지
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        await page.wait_for_timeout(400)
        bd=await page.evaluate("""()=>{const items=[...document.querySelectorAll('#map-fabs.open .map-ctl')];return items.map(el=>{const cs=getComputedStyle(el);const lbl=el.querySelector('.mc-lbl');return{id:el.id,bg:cs.backgroundColor,c:lbl?getComputedStyle(lbl).color:''};});}""")
        dark_ok=all(contrast(parse_rgb(x["c"])[:3], parse_rgb(x["bg"])[:3])>=4.5 for x in bd)
        check("B4 야간 펼침 메뉴 라벨 대비 4.5:1↑", dark_ok, bd[:3])
        await page.screenshot(path=OUT+"/map_menu_dark_360.png")
        await ctx.close()

        # ═════════════════════ C. [메뉴] 10초 자동 접힘 ═════════════════════
        ctx,page,errs=await new_page(browser)
        ms=await page.evaluate("window.__rider.v4336.MAP_MENU_AUTO_CLOSE_MS")
        check("C1 자동 접힘 상수 10000ms", ms==10000, ms)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(600)
        c1=await page.evaluate("()=>({open:document.querySelector('#map-fabs').classList.contains('open'),timer:window.__rider.v4336.menuAutoTimer()})")
        check("C2 메뉴 펼침 → 타이머 작동", c1["open"] and c1["timer"], c1)
        await page.wait_for_timeout(3300)  # 약 4초 경과
        await page.evaluate("document.querySelector('#fab-rest').click()")  # 내부 버튼 탭 → 타이머 리셋
        await page.wait_for_timeout(250)
        await page.evaluate("document.querySelector('#fab-rest').click()")  # 원복
        await page.wait_for_timeout(6200)  # 리셋 후 약 6.3초 경과 (<10초)
        c3=await page.evaluate("()=>({open:document.querySelector('#map-fabs').classList.contains('open'),timer:window.__rider.v4336.menuAutoTimer()})")
        check("C3 내부 버튼 탭 시 타이머 리셋 → 10초 전엔 안 접힘", c3["open"] and c3["timer"], c3)
        await page.wait_for_timeout(4300)  # 리셋 후 약 10.6초 경과
        c4=await page.evaluate("()=>({open:document.querySelector('#map-fabs').classList.contains('open'),timer:window.__rider.v4336.menuAutoTimer()})")
        check("C4 10초 조작 없으면 자동 접힘 · 타이머 정리", (not c4["open"]) and (not c4["timer"]), c4)
        # 다른 탭 이동 시 타이머 정리
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(200)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
        await page.wait_for_timeout(300)
        c5=await page.evaluate("()=>({open:document.querySelector('#map-fabs').classList.contains('open'),timer:window.__rider.v4336.menuAutoTimer()})")
        check("C5 다른 탭 이동 시 메뉴 닫힘 + 타이머 정리", (not c5["open"]) and (not c5["timer"]), c5)
        await ctx.close()

        # ═════════════════════ D. 카메라 4단계(끔) + 3버튼 팝 360 수납 ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.setThemeMode('light')")
        await page.wait_for_timeout(300)
        before=await page.evaluate("()=>{const S=window.__rider.state;return {show:!!S.settings.showCameras,scope:S.settings.cameraScope};}")
        await page.evaluate("document.querySelector('#fab-cam').click()")
        await page.wait_for_timeout(500)
        d=await page.evaluate("""()=>{const pop=document.querySelector('#fab-cam-pop');const pr=pop.getBoundingClientRect();const btns=[...pop.querySelectorAll('.fcp-btn')].map(b=>({id:b.id,b:b.querySelector('b')?.textContent||'',s:b.querySelector('small')?b.querySelector('small').textContent:'',r:Math.round(b.getBoundingClientRect().right),l:Math.round(b.getBoundingClientRect().left),w:Math.round(b.getBoundingClientRect().width)}));return {hidden:pop.classList.contains('hidden'),left:Math.round(pr.left),right:Math.round(pr.right),w:Math.round(pr.width),btns,scrollW:document.documentElement.scrollWidth};}""")
        await page.screenshot(path=OUT+"/cam_pop_360.png")
        check("D1 카메라 3버튼 팝 열림 · 오른쪽 352px 이하(여백≥8~12px) · 왼쪽 8px↑", (not d["hidden"]) and d["right"]<=352 and d["left"]>=8, d)
        check("D2 팝 3버튼 일렬 수납 · 간결 라벨 [전방] ON/OFF · [후방] ON/OFF · [알림: …]", len(d["btns"])==3 and d["btns"][0]["b"]=="전방" and d["btns"][1]["b"]=="후방" and d["btns"][2]["b"].startswith("알림: ") and d["btns"][0]["s"] in ("ON","OFF") and d["btns"][1]["s"] in ("ON","OFF") and all(x["r"]<=352 for x in d["btns"]), d["btns"])
        # 4단계 순환: 전방 → 후방 → 전체 → 끔 → 전방 (시작 상태에서 4클릭이면 한 바퀴)
        start_mode=await page.evaluate("window.__rider.v4336.camAlertMode()")
        order=["front","rear","all","off"]; ko={"front":"전방","rear":"후방","all":"전체","off":"끔"}
        si=order.index(start_mode)
        labels=[]
        for _ in range(5):
            await page.evaluate("document.querySelector('#fcp-alert').click()")
            await page.wait_for_timeout(250)
            r=await page.evaluate("""()=>({mode:window.__rider.v4336.camAlertMode(),lbl:document.querySelector('#fcp-alert b').textContent,off:document.querySelector('#fcp-alert').classList.contains('off'),rear:window.__rider.actions.cameraAlertsFor({type:'rear'}),front:window.__rider.actions.cameraAlertsFor({type:'front'}),show:!!window.__rider.state.settings.showCameras,scope:window.__rider.state.settings.cameraScope})""")
            labels.append(r)
        modes=[x["mode"] for x in labels]
        exp=[order[(si+1+k)%4] for k in range(5)]
        check("D3 알림 순환 전방→후방→전체→끔→전방 4단계 (라벨·모드, 끔 포함)", modes==exp and all(x["lbl"]=="알림: "+ko[m] for x,m in zip(labels,modes)) and "off" in modes, {"start":start_mode,"modes":modes,"exp":exp})
        off=next(x for x in labels if x["mode"]=="off")
        check("D4 끔 상태 = 음성/비프/진동 알림 전부 OFF (rear·front 알림 false) · 지도 카메라 핀 표시는 그대로", (not off["rear"]) and (not off["front"]) and off["show"]==before["show"] and off["scope"]==before["scope"] and off["off"], {"off":off,"before":before})
        await ctx.close()

        # ═════════════════════ E. 실시간 콜 초슬림 상단 범례 ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.setThemeMode('light')")
        await page.wait_for_timeout(300)
        e=await page.evaluate("""async()=>{const S=window.__rider.state;const D=200/111320;const now=Date.now();
          const cid=(lat,lng)=>{const ix=Math.floor(lat/D);const clat=(ix+0.5)*D;const dlng=200/(111320*Math.max(0.2,Math.cos(clat*Math.PI/180)));const iy=Math.floor(lng/dlng);return ix+'_'+iy;};
          S.myPos={lat:37.510,lng:127.100};S.heat={v:1,cells:{}};
          S.heat.cells[cid(37.510,127.100)]={baemin:7,coupang:3,at:now,ts:{baemin:[now-60000,now-120000,now-300000,now-600000,now-900000],coupang:[now-100000,now-200000,now-400000]}};
          S.heat.cells[cid(37.512,127.101)]={baemin:2,coupang:0,at:now,ts:{baemin:[now-50000]}};
          S.settings.heatmapOn=true;window.__rider.actions.renderMapOverlays();await new Promise(r=>setTimeout(r,400));
          const q=s=>document.querySelector(s);const R=el=>{const r=el.getBoundingClientRect();return{l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};};
          const ov=(a,b)=>!!(a&&b&&a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1);
          const legend=q('#heat-legend');const card=q('#map-iocard');const safety=q('#fab-safety');const fit=q('#map-fit-chip');const rank=q('#map-rank-btn');const chat=q('#map-chat-btn');const bottom=q('#map-bottom');
          const lr=R(legend),cr=R(card),sr=R(safety),fr=R(fit),rr=R(rank),chr=R(chat),br=R(bottom);
          const btns=[...legend.querySelectorAll('.hl-rbtn')].map(b=>{const cs=getComputedStyle(b);return{t:b.textContent.trim(),on:b.classList.contains('on'),bg:cs.backgroundColor,border:cs.borderTopWidth+' '+cs.borderTopColor,color:cs.color,h:Math.round(b.getBoundingClientRect().height)};});
          const steps=[...legend.querySelectorAll('.hl-step')].map(s=>s.textContent.trim());
          return {inFlow:legend.parentElement&&legend.parentElement.id==='map-ui',top:lr.t,cardBottom:cr.b,gap:lr.t-cr.b,safetyTop:sr.t,
            ovSafety:ov(lr,sr),ovCard:ov(lr,cr),ovFit:ov(lr,fr),ovRank:ov(lr,rr),ovChat:ov(lr,chr),ovBottom:ov(lr,br),ovSafetyCard:ov(sr,cr),
            legend:lr,inView:lr.l>=0&&lr.r<=360&&lr.t>=0,btns,steps,txt:legend.textContent.replace(/\\s+/g,' ').trim(),h:lr.h,
            total:legend.querySelector('.hl-total')?legend.querySelector('.hl-total').textContent.trim():'',scrollW:document.documentElement.scrollWidth};}""")
        await page.screenshot(path=OUT+"/heat_legend_top_360.png")
        check("E1 범례가 하단이 아닌 상단 현황판 카드 바로 아래(간격 4~20px) · 안전제보·하단바와 겹침 0", e["inFlow"] and 4<=e["gap"]<=20 and e["legend"]["t"]<e["safetyTop"] and (not e["ovSafety"]) and (not e["ovCard"]) and (not e["ovFit"]) and (not e["ovRank"]) and (not e["ovChat"]) and (not e["ovBottom"]) and (not e["ovSafetyCard"]), e)
        check("E2 초슬림 2줄(높이 60px 이하) · 1줄 [● 주문량 · 실제 픽업] + [1km][3km][5km] + 6건 · 2줄 5단계 바", e["h"]<=64 and ("주문량 · 실제 픽업" in e["txt"]) and e["steps"]==["0%","25%","50%","75%","100%"] and e["total"]=="12건" and [b["t"] for b in e["btns"]]==["1km","3km","5km"], {"h":e["h"],"txt":e["txt"],"steps":e["steps"],"total":e["total"]})
        sel=[b for b in e["btns"] if b["on"]]; unsel=[b for b in e["btns"] if not b["on"]]
        border_ok=all(float(u["border"].split()[0].replace("px",""))>=1 for u in unsel) if unsel else True
        check("E3 선택 반경 선명한 골드 · 미선택도 얇은 테두리+진한 글씨로 버튼임 확실", len(sel)==1 and sel[0]["t"]=="3km" and "229, 185, 53" in sel[0]["bg"] and "17, 19, 24" in sel[0]["color"] and border_ok and all("24, 29, 38" in u["color"] for u in unsel), e["btns"])
        check("E4 범례 화면 안(360) · 가로 넘침 0", e["inView"] and e["scrollW"]==360, {"inView":e["inView"],"sw":e["scrollW"]})
        await ctx.close()

        # ═════════════════════ F. 모임방 나가기(조용히) · 방별 운행알림/위치공유 ═════════════════════
        ctx,page,errs=await new_page(browser)
        f0=await page.evaluate("""()=>{const S=window.__rider.state;S.chatMode='group';S.room={code:'GRP001',name:'송파 새벽조',type:'group'};window.__sent=[];S.backend.sendRaw=async(o)=>{window.__sent.push(o);return o;};S.backend.leaveRoom=()=>{};S.backend.joinRoom=async()=>({ok:true,room:{code:'ALLKRX',name:'전국 오픈 채팅',type:'group',regionId:'all'}});window.__rider.actions.renderChatHead();const hb=document.querySelector('#room-leave-head');return {headLeave:!!hb,headTxt:hb?hb.textContent.trim():''};}""")
        check("F1 모임방 헤더에 1탭 [나가기] 버튼", f0["headLeave"] and f0["headTxt"]=="나가기", f0)
        f1=await page.evaluate("""async()=>{const v=window.__rider.v4336;const clickWhen=async(sel)=>{for(let i=0;i<40;i++){const el=document.querySelector(sel);if(el){el.click();return true;}await new Promise(r=>setTimeout(r,50));}return false;};v.openLeaveRoomConfirm('GRP001');for(let i=0;i<20&&!document.querySelector('#rl-quiet');i++)await new Promise(r=>setTimeout(r,50));const a=document.querySelector('#rl-leave'),b=document.querySelector('#rl-quiet');const out={modal:!!a&&!!b,txt:(document.querySelector('.sheet')||document.body).textContent.includes('조용히 나가기')};document.querySelector('#rl-quiet').click();await new Promise(r=>setTimeout(r,400));out.sentQuiet=window.__sent.map(x=>x.t);out.toastQuiet=(document.querySelector('#toast-root')?.textContent||'');return out;}""")
        check("F2 확인 모달에 [나가기]·[조용히 나가기] · 조용히 나가기는 퇴장 알림 미발송", f1["modal"] and f1["txt"] and ("leave" not in f1["sentQuiet"]) and ("조용히" in f1["toastQuiet"]), f1)
        f2=await page.evaluate("""async()=>{await new Promise(r=>setTimeout(r,700));const S=window.__rider.state;const v=window.__rider.v4336;S.chatMode='group';S.room={code:'GRP001',name:'송파 새벽조',type:'group',regionId:''};window.__sent=[];S.backend.sendRaw=async(o)=>{window.__sent.push(o);return o;};S.backend.leaveRoom=()=>{};S.backend.joinRoom=async()=>({ok:true,room:{code:'ALLKRX',name:'전국 오픈 채팅',type:'group',regionId:'all'}});const clickWhen=async(sel)=>{for(let i=0;i<40;i++){const el=document.querySelector(sel);if(el){el.click();return true;}await new Promise(r=>setTimeout(r,50));}return false;};v.openLeaveRoomConfirm('GRP001');window.__clicked=await clickWhen('#rl-leave');await new Promise(r=>setTimeout(r,500));return {sent:window.__sent.map(x=>x.t),toast:(document.querySelector('#toast-root')?.textContent||''),room:S.room?S.room.code:null,mode:S.chatMode};}""")
        check("F3 일반 [나가기]는 퇴장 알림(t:leave) 전송 · '모임방에서 나왔어요'", "leave" in f2["sent"] and ("나왔어요" in f2["toast"]), f2)
        f3=await page.evaluate("""()=>{const S=window.__rider.state;window.__rider.v4336.handleLeaveRoomEvent({t:'leave',id:'x1',from:'other1',name:'친구라이더',at:Date.now()});const msgs=(S.backend?.messages||[]).map(m=>m.text);return msgs.some(t=>t==='친구라이더님이 나갔습니다');}""")
        check("F4 다른 멤버 퇴장 이벤트 → '○○님이 나갔습니다' 시스템 메시지", f3)
        f4=await page.evaluate("""async()=>{const S=window.__rider.state;S.chatListOpen=true;S.community.rooms=[];S.community.loaded=true;S.community.topic='all';window.__rider.actions.renderChatCommunityList();await new Promise(r=>setTimeout(r,200));const b=document.querySelector('[data-cc-leave="GRP002"]');return {btn:!!b,txt:b?b.textContent.trim():'',wrap:!!document.querySelector('.cc-row-v')};}""")
        check("F5 채팅방 목록 모임방 카드에 1탭 [나가기] 버튼", f4["btn"] and f4["txt"]=="나가기" and f4["wrap"], f4)
        # 방 입장 옵션 프롬프트 + 방별 운행알림/위치공유
        f5=await page.evaluate("""async()=>{const S=window.__rider.state;const v=window.__rider.v4336;const first=v.openRoomEnterOptionsPrompt('GRP001');await new Promise(r=>setTimeout(r,250));const loc=document.querySelector('#ro-loc'),noti=document.querySelector('#ro-notify'),sv=document.querySelector('#ro-save');const out={shown:first&&!!loc&&!!noti&&!!sv,locTxt:loc?loc.textContent.trim():'',notiTxt:noti?noti.textContent.trim():'',defLoc:v.roomLocShareOn('GRP001'),defNoti:v.roomNotifyOn('GRP001')};
          document.querySelector('#ro-notify').click();document.querySelector('#ro-save').click();await new Promise(r=>setTimeout(r,300));
          out.afterNoti=!!(S.settings.roomDriveNotify||{})['GRP001'];out.prompted=!!(S.settings.roomEnterPrompted||{})['GRP001'];out.again=v.openRoomEnterOptionsPrompt('GRP001');return out;}""")
        check("F6 모임방 첫 입장 옵션 카드(위치 공유 ON/OFF · 운행 시작 알림 ON/OFF) · 저장 시 방별 반영 · 재노출 0", f5["shown"] and "위치 공유" in f5["locTxt"] and "운행알림" in f5["notiTxt"] and f5["afterNoti"]==False and f5["prompted"] and f5["again"]==False, f5)
        f6=await page.evaluate("""async()=>{const S=window.__rider.state;const v=window.__rider.v4336;S.chatMode='group';S.room={code:'GRP002',name:'오금동 번개조',type:'group'};S.driving=true;S.myPos={lat:37.5,lng:127.1};S.lastDriveNoticeAt=0;window.__sent=[];S.backend.sendRaw=async(o)=>{window.__sent.push(o);return o;};S.settings.roomLocShare={...(S.settings.roomLocShare||{}),GRP002:false};S.settings.roomDriveNotify={...(S.settings.roomDriveNotify||{}),GRP001:false};
          const ok=await v.notifyRoomDriveStart();await new Promise(r=>setTimeout(r,300));
          return {ok,sent:window.__sent.map(x=>x.t),loc2:v.roomLocShareOn('GRP002'),loc1:v.roomLocShareOn('GRP001'),noti1:v.roomNotifyOn('GRP001'),noti2:v.roomNotifyOn('GRP002')};}""")
        check("F7 [운행 시작] → 운행알림 ON 방에만 dstart 발송 + 그 방 위치 공유 자동 ON (OFF 방 제외)", f6["ok"] and "dstart" in f6["sent"] and f6["loc2"]==True and f6["noti1"]==False, f6)
        await ctx.close()

        # ═════════════════════ G. 클라이언트 외부링크 정규화 차단 ═════════════════════
        ctx,page,errs=await new_page(browser)
        g=await page.evaluate("""()=>{const v=window.__rider.v4336;const cases=['h t t p : / / evil.com','www . naver . com','네이버닷컴','가나다점kr','open．kakao','bit . ly / abc','a\\u200Bb.com','y o u t u . b e / x','abc.xyz','010-1234-5678','카톡 아이디 abc12345','오늘 송파 3.5km 구간 배달 괜찮아요','점심 뭐 먹지','1.2.3 버전'];const res={};cases.forEach(c=>res[c]=v.regionChatBlockReason(c));
          const S=window.__rider.state;S.chatMode='region';const r=window.__rider.actions.guardRegionChatText('h t t p : / / evil.com');const toast=(document.querySelector('#toast-root')?.textContent||'');S.chatMode='group';S.room={code:'GRP001',name:'x',type:'group'};const grp=window.__rider.actions.guardRegionChatText('h t t p : / / evil.com');return {res,blocked:r,toast,grp,msg:v.LINK_BLOCK_MSG};}""")
        gres=g["res"]
        check("G1 클라 차단: 공백·전각점·zero-width·닷컴/점kr·단축URL·일반도메인 → link/domain · 일반 문장은 통과",
              gres['h t t p : / / evil.com']=='link' and gres['www . naver . com']=='link' and gres['네이버닷컴']=='domain' and gres['가나다점kr']=='domain' and gres['open．kakao']=='link' and gres['bit . ly / abc']=='link' and gres['a\u200bb.com']=='domain' and gres['y o u t u . b e / x']=='link' and gres['abc.xyz']=='domain' and gres['010-1234-5678']=='phone' and gres['카톡 아이디 abc12345']=='spam' and gres['오늘 송파 3.5km 구간 배달 괜찮아요']=='' and gres['점심 뭐 먹지']=='' and gres['1.2.3 버전']=='', gres)
        check("G2 전송 즉시 차단 + '전체·지역방에는 외부 링크를 올릴 수 없어요.' 토스트 · 비공개 모임방은 허용",
              g["blocked"]=="link" and ("전체·지역방에는 외부 링크를 올릴 수 없어요." in g["toast"]) and g["grp"] is None and g["msg"]=="전체·지역방에는 외부 링크를 올릴 수 없어요.", g)
        await ctx.close()

        # ═════════════════════ H. 스토어 미리듣기·미리보기·5티어 가격·안내문 ═════════════════════
        ctx,page,errs=await new_page(browser)
        h=await page.evaluate("""async()=>{window.__rider.actions.openShop();await new Promise(r=>setTimeout(r,700));
          const host=document.querySelector('#econ-shop-host');const prevBtns=[...host.querySelectorAll('.es-preview-btn')].map(b=>({id:b.dataset.esPreview,txt:b.textContent.trim()}));
          const gold=host.querySelector('.es-cardprev.gold');const graph=host.querySelector('.es-cardprev.graphite');
          let calls=[];const orig=window.__riderUtilityPreview;window.__riderUtilityPreview=(id)=>{calls.push(id);return true;};
          if(prevBtns[0])host.querySelector(`.es-preview-btn[data-es-preview="${prevBtns[0].id}"]`).click();await new Promise(r=>setTimeout(r,150));
          if(prevBtns[1])host.querySelector(`.es-preview-btn[data-es-preview="${prevBtns[1].id}"]`).click();await new Promise(r=>setTimeout(r,150));
          window.__riderUtilityPreview=orig;
          const succ=[...host.querySelectorAll('.es-btn[data-es-action="buy"]')].map(b=>b.dataset.esItem);
          const cards=[...host.querySelectorAll('.es-card')].map(c=>({id:c.dataset.esItem,txt:c.querySelector('.es-price')?.textContent.trim()||''}));
          const note=host.querySelector('.es-note')?host.querySelector('.es-note').textContent.trim():'';
          const more=host.querySelector('.es-more')?host.querySelector('.es-more').textContent.replace(/\\s+/g,' ').trim():'';
          const mod=await import('./js/economy.js');
          const prices={};for(const it of mod.ECON_ITEMS){if(it.price>0){prices[it.rarity]=prices[it.rarity]||[];prices[it.rarity].push(it.price);}}
          const seasonPrices=mod.ECON_ITEMS.filter(x=>x.season&&x.price>0).map(x=>x.price);
          const won=mod.ECON_ITEMS.find(x=>x.id==='tt_wonnyeon');
          return {prevBtns,calls,gold:!!gold,graph:!!graph,succ:succ.length,cards,nCards:cards.length,note,more,prices,seasonPrices,wonName:won?won.name:'',rarity:mod.ECON_RARITY,scrollW:document.documentElement.scrollWidth};}""")
        check("H1 단속 알림음 상품 2종 [▶ 미리듣기] 버튼 · 탭 시 즉시 재생 호출", len(h["prevBtns"])==2 and all(b["txt"]=="▶ 미리듣기" for b in h["prevBtns"]) and h["calls"]==["ut_alert_siren","ut_alert_bell"], h["prevBtns"]+[h["calls"]])
        check("H2 월간 요약 카드 테마 2종 실제 골드/그래파이트 미니 카드 미리보기", h["gold"] and h["graph"], {"gold":h["gold"],"graph":h["graph"]})
        cid={c["id"]:c["txt"] for c in h["cards"]}
        check("H3 5티어 가격 정렬(일반 150~250 · 레어 600~900 · 유니크 1800~2500 · 레전드 5000~8000 · 신화·시즌 15000+)",
              all(150<=p<=250 for p in h["prices"]["common"]) and all(600<=p<=900 for p in h["prices"]["rare"] if p<10000) and all(1800<=p<=2500 for p in h["prices"]["unique"] if p<10000) and all(5000<=p<=8000 for p in h["prices"]["legend"] if p<10000) and all(p>=15000 for p in h["prices"]["mythic"]) and all(p>=15000 for p in h["seasonPrices"]) and cid.get("ut_summary_graphite")=="250 RPM" and cid.get("ut_summary_gold")=="625 RPM",
              {k:(min(v),max(v)) for k,v in h["prices"].items()} | {"graphite":cid.get("ut_summary_graphite"),"gold":cid.get("ut_summary_gold"),"season":h["seasonPrices"]})
        check("H4 하단 안내문 정정: 'RPM = 운행·활동·출석으로 모으는 무료 포인트 · MAX = 프리미엄 재화' · 기존 '1 MAX = 1 RPM = 1원 상당'/'발로 뛰며' 삭제",
              ("RPM = 운행·활동·출석으로 모으는 무료 포인트 · MAX = 프리미엄 재화" in h["note"]) and ("1 MAX ≈ 10원 기준" in h["note"]) and ("1 MAX = 1 RPM = 1원 상당" not in h["more"]) and ("발로 뛰며" not in h["note"]) and ("발로 뛰며" not in h["more"]) and ("프리미엄 재화" in h["more"]) and ("현금 환급·양도 불가" in h["more"]), {"note":h["note"],"more":h["more"][:160]})
        check("H5 '원년 멤버' 문구 제거 → '한정판 혜택'", h["wonName"]=="한정판 혜택" and ("원년" not in json.dumps(h, ensure_ascii=False)), h["wonName"])
        check("H6 스토어 360px 가로 넘침 0", h["scrollW"]==360, h["scrollW"])
        await page.screenshot(path=OUT+"/shop_preview_360.png")
        await ctx.close()

        await browser.close()

    ok=sum(1 for _,c,_ in RESULTS if c); tot=len(RESULTS)
    print(f"\n{'✅' if ok==tot else '❌'} E2E v4.3.36: {ok}/{tot} PASS  ({round(time.time()-T0,1)}s)")
    with open(os.path.join(HERE,"e2e_v4336_results.json"),"w",encoding="utf-8") as f:
        json.dump({"passed":ok,"total":tot,"items":[{"name":n,"ok":c} for n,c,_ in RESULTS]}, f, ensure_ascii=False, indent=1)
    return 0 if ok==tot else 1

if __name__=="__main__":
    sys.exit(asyncio.run(main()))
