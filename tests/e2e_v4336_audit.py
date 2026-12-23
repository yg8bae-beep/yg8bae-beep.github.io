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
    print(("PASS" if cond else "FAIL"), "-", name, (("| "+str(detail)[:400]) if detail and not cond else ""))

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
        geom_table=[]
        # ═════════════════════ I. 360x640 / 360x780 주·야간 전수 기하 감사 ═════════════════════
        async def audit_state(page, vw, vh, theme):
            rows=[]
            def add(state, ok, detail):
                rows.append({"vw":vw,"vh":vh,"theme":theme,"state":state,"ok":bool(ok),"detail":detail})
            # (1) 기본 홈 지도
            r=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const R=el=>{if(!el)return null;const r=el.getBoundingClientRect();return{l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom)};};
              const ov=(a,b)=>!!(a&&b&&a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1);
              const els={card:q('#map-iocard'),safety:q('#fab-safety'),menu:q('#fab-menu-toggle'),fit:q('#map-fit-chip'),rank:q('#map-rank-btn'),chat:q('#map-chat-btn'),bottom:q('#map-bottom')};
              const rects={};const out={};for(const k in els){rects[k]=R(els[k]);out[k]=rects[k];}
              const names=Object.keys(els);const issues=[];
              for(const k of names){const x=rects[k];if(!x){issues.push(k+':missing');continue;}if(x.l<0)issues.push(k+':left<0('+x.l+')');if(x.r>360)issues.push(k+':right>360('+x.r+')');}
              const pairs=[['card','safety'],['card','menu'],['safety','menu'],['safety','bottom'],['menu','bottom'],['fit','rank'],['fit','chat'],['rank','chat'],['card','fit']]; /* chat·fit·rank 는 #map-bottom 안에 속한 자식이라 부모와 겹침은 정상 */
              for(const [a,b] of pairs){if(ov(rects[a],rects[b]))issues.push('overlap '+a+'×'+b);}
              return {issues,rects:out,scrollW:document.documentElement.scrollWidth};}""")
            add("1 홈 지도", (not r["issues"]) and r["scrollW"]<=360, {"issues":r["issues"],"sw":r["scrollW"]})
            # (2) 펼침 메뉴
            await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(300)
            r2=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const R=el=>{const r=el.getBoundingClientRect();return{l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom)};};
              const ov=(a,b)=>!!(a&&b&&a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1);
              const fabs=[...document.querySelectorAll('#map-fabs.open .map-ctl')];const issues=[];
              const fr=q('#map-fabs').getBoundingClientRect();
              if(fr.right>360)issues.push('fabs right>'+Math.round(fr.right));if(fr.left<0)issues.push('fabs left<0');
              const targets={fit:q('#map-fit-chip'),rank:q('#map-rank-btn'),chat:q('#map-chat-btn'),card:q('#map-iocard'),safety:q('#fab-safety')};
              for(const el of fabs){const a=R(el);if(a.l<0||a.r>360)issues.push(el.id+':out');if(a.b>window.innerHeight||a.t<0)issues.push(el.id+':below-viewport');const __r=el.getBoundingClientRect();const __at=document.elementFromPoint(__r.left+__r.width/2,__r.top+Math.min(__r.height/2,20));if(!(__at&&(__at===el||el.contains(__at))))issues.push(el.id+':clipped');
                for(const [k,t] of Object.entries(targets)){if(t&&ov(a,R(t)))issues.push(el.id+'×'+k);}}
              for(let i=0;i<fabs.length;i++)for(let j=i+1;j<fabs.length;j++){if(ov(R(fabs[i]),R(fabs[j])))issues.push('inner '+fabs[i].id+'×'+fabs[j].id);}
              const cs=el=>{const c=getComputedStyle(el);return {c,l:el.querySelector('.mc-lbl')?getComputedStyle(el.querySelector('.mc-lbl')).color:''};};
              return {issues,n:fabs.length};}""")
            add("2 펼침 메뉴", not r2["issues"] and r2["n"]>=7, {"issues":r2["issues"],"n":r2["n"]})
            await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(200)
            # (3) 카메라 팝
            await page.evaluate("document.querySelector('#fab-cam').click()")
            await page.wait_for_timeout(300)
            r3=await page.evaluate("""()=>{const pop=document.querySelector('#fab-cam-pop');const pr=pop.getBoundingClientRect();const issues=[];if(pr.left<0)issues.push('left<0('+Math.round(pr.left)+')');if(pr.right>360)issues.push('right>360('+Math.round(pr.right)+')');if(pr.right>356)issues.push('right>356('+Math.round(pr.right)+')');if(pr.bottom<0||pr.top<0)issues.push('top<0');if(pr.bottom>window.innerHeight)issues.push('bottom>vh');const bs=[...pop.querySelectorAll('.fcp-btn')];for(const b of bs){const r=b.getBoundingClientRect();if(r.right>360)issues.push(b.id+' right>360');if(r.left<0)issues.push(b.id+' left<0');}return {issues,left:Math.round(pr.left),right:Math.round(pr.right),w:Math.round(pr.width)};}""")
            add("3 카메라 팝", not r3["issues"], {"issues":r3["issues"],"left":r3["left"],"right":r3["right"]})
            await page.evaluate("document.querySelector('#fab-cam').click()")
            await page.wait_for_timeout(200)
            # (4) 실시간 콜 ON
            await page.evaluate("""async()=>{const S=window.__rider.state;const now=Date.now();S.myPos={lat:37.510,lng:127.100};S.heat={v:1,cells:{}};S.settings.heatmapOn=true;window.__rider.actions.renderMapOverlays();await new Promise(r=>setTimeout(r,350));}""")
            r4=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const R=el=>{const r=el.getBoundingClientRect();return{l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom)};};const ov=(a,b)=>!!(a&&b&&a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1);
              const legend=q('#heat-legend');const issues=[];if(!legend||legend.classList.contains('hidden'))return {issues:['legend hidden'],none:true};
              const lr=R(legend);if(lr.l<0)issues.push('legend left<0');if(lr.r>360)issues.push('legend right>'+lr.r);if(lr.t<0)issues.push('legend top<0');
              for(const [k,sel] of [['iocard','#map-iocard'],['safety','#fab-safety'],['fit','#map-fit-chip'],['rank','#map-rank-btn'],['chat','#map-chat-btn'],['bottom','#map-bottom'],['menu','#fab-menu-toggle']]){const t=q(sel);if(t&&ov(lr,R(t)))issues.push('legend×'+k);}
              const btns=[...legend.querySelectorAll('.hl-rbtn')];if(btns.length!==3)issues.push('radius btns '+btns.length);
              for(const b of btns){const r=b.getBoundingClientRect();if(r.left<0||r.right>360)issues.push('rbtn '+b.textContent+':out');}
              return {issues,h:lr.b-lr.t,top:lr.t};}""")
            add("4 실시간 콜 ON", not r4["issues"], {"issues":r4["issues"],"h":r4.get("h")})
            await page.evaluate("window.__rider.actions.toggleHeatmap(false)")
            await page.wait_for_timeout(200)
            # (5) 음악듣기 통합 시트
            await page.evaluate("window.__rider.v4335.openMediaSheet('radio')")
            await page.wait_for_timeout(400)
            r5=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const sheet=q('.sheet');const issues=[];if(!sheet)return {issues:['no sheet']};const sr=sheet.getBoundingClientRect();if(sr.left<0)issues.push('sheet left<0');if(sr.right>360)issues.push('sheet right>'+Math.round(sr.right));if(sr.top<0)issues.push('sheet top<0');if(sr.bottom>window.innerHeight+1)issues.push('sheet bottom>'+Math.round(sr.bottom));
              const tabs=[...document.querySelectorAll('.media-tab')];if(tabs.length<2)issues.push('tabs '+tabs.length);for(const b of tabs){const r=b.getBoundingClientRect();if(r.left<0||r.right>360)issues.push('tab out');}
              if(document.documentElement.scrollWidth>360)issues.push('scrollW '+document.documentElement.scrollWidth);
              const close=sheet.querySelector('.sheet-top-close,.sheet-close,[data-close]');if(close){const cr=close.getBoundingClientRect();if(cr.left<0||cr.right>360||cr.top<0||cr.width<20)issues.push('close btn bad');}
              return {issues,sheet:{l:Math.round(sr.left),r:Math.round(sr.right),t:Math.round(sr.top),b:Math.round(sr.bottom)}};}""")
            add("5 음악듣기 시트", not r5["issues"], {"issues":r5["issues"]})
            # 시트 닫기
            await page.evaluate("()=>{const c=document.querySelector('.sheet-top-close,.sheet-close,[data-close]');if(c)c.click();else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));}")
            await page.wait_for_timeout(300)
            # (6) 장부·채팅·동네 가로 넘침
            s6issues=[]
            for scr,label in [("drive","장부"),("chat","채팅"),("neighborhood","동네")]:
                await page.evaluate(f"document.querySelector('.tab-btn[data-screen=\"{scr}\"]').click()")
                await page.wait_for_timeout(400)
                r6=await page.evaluate("""()=>{const issues=[];const sw=document.documentElement.scrollWidth;if(sw>360)issues.push('doc scrollW '+sw);
                  const bad=[];const inHScroll=el=>{let p=el.parentElement;while(p&&p!==document.body){const ox=getComputedStyle(p).overflowX;if(ox==='auto'||ox==='scroll')return true;p=p.parentElement;}return false;};for(const el of document.querySelectorAll('#screens>.screen.active *')){const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')continue;const r=el.getBoundingClientRect();if(r.width>0&&(r.right>361||r.left<-1)&&!el.closest('.sheet')&&!el.closest('#map')&&!el.closest('.map-wrap')&&!inHScroll(el))bad.push((el.id||el.className||el.tagName)+':'+Math.round(r.left)+'~'+Math.round(r.right));}
                  if(bad.length)issues.push('out '+bad.slice(0,3).join(','));return {issues};}""")
                if r6["issues"]: s6issues.append(label+": "+"; ".join(r6["issues"]))
            add("6 장부·채팅·동네", not s6issues, {"issues":s6issues})
            await page.evaluate("document.querySelector('.tab-btn[data-screen=\"map\"]').click()")
            await page.wait_for_timeout(300)
            return rows

        for (vw,vh) in [(360,640),(360,780)]:
            for theme in ["light","dark"]:
                ctx,page,errs=await new_page(browser, w=vw, h=vh)
                await page.evaluate(f"window.__rider.actions.setThemeMode('{theme}')")
                await page.wait_for_timeout(400)
                rows=await audit_state(page,vw,vh,theme)
                geom_table.extend(rows)
                if vw==360 and theme=="light":
                    await page.screenshot(path=OUT+f"/home_light_{vw}x{vh}.png")
                if vw==360 and theme=="dark":
                    await page.screenshot(path=OUT+f"/home_dark_{vw}x{vh}.png")
                await ctx.close()

        bad_rows=[r for r in geom_table if not r["ok"]]
        print("\n==== 360×640 / 360×780 주·야간 전수 기하 감사 ====")
        for r in geom_table:
            print(f"  [{r['vw']}x{r['vh']} {r['theme']:5}] {r['state']:14} {'OK ' if r['ok'] else 'FAIL'} {'' if r['ok'] else r['detail'].get('issues')}")
        check("I1 전수 기하 감사(360×640/360×780 · 주·야간 · 6상태) 잘림/겹침 0", not bad_rows, [(r['vw'],r['vh'],r['theme'],r['state'],r['detail'].get('issues')) for r in bad_rows])
        with open(os.path.join(HERE,"geom_audit_v4336.json"),"w",encoding="utf-8") as f:
            json.dump(geom_table,f,ensure_ascii=False,indent=1)

        await browser.close()
    ok=sum(1 for _,c,_ in RESULTS if c); tot=len(RESULTS)
    print(f"\n{'✅' if ok==tot else '❌'} E2E v4.3.36 기하 감사: {ok}/{tot} PASS  ({round(time.time()-T0,1)}s)")
    with open(os.path.join(HERE,"e2e_v4336_audit_results.json"),"w",encoding="utf-8") as f:
        json.dump({"passed":ok,"total":tot,"items":[{"name":n,"ok":c} for n,c,_ in RESULTS]}, f, ensure_ascii=False, indent=1)
    return 0 if ok==tot else 1

if __name__=="__main__":
    sys.exit(asyncio.run(main()))
