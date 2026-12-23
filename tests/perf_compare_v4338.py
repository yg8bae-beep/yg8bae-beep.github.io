#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.38 지도 최적화 전/후 실측 비교 (v4.3.37 = 이전, v4.3.38 = 이후)
   · 같은 가짜 카카오 SDK 를 주입해 center_changed 120회 버스트 / 중복 30회 / 120프레임 드래그 루프를 동일 재생
   · 비교: setView 호출 수 · setCenter/setLevel 역호출 수 · mv.render 호출 수 · rAF 프레임 간격(ms/frame)
   결과: tests/perf_v4338_compare.json
"""
import asyncio, threading, functools, http.server, socketserver, json, os, time
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__))
OLD="/workspace/scratch/old_v4337_rider"
NEW=os.path.join(os.path.dirname(HERE),"rider")
UA="Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"

FAKE=("window.__RIDER_KAKAO_KEY__='TEST-KEY';"
 "(function(){var bus={};function LatLng(a,b){this.lat=a;this.lng=b;this.getLat=function(){return a;};this.getLng=function(){return b;};}"
 "function FMap(el,o){var self=this;this.el=el;this._c={lat:o.center.getLat(),lng:o.center.getLng()};this._l=o.level||5;this._sc=0;this._sl=0;window.__fk=this;var dd=document.createElement('div');dd.style.width='100%';dd.style.height='100%';el.appendChild(dd);"
 "this.setCenter=function(ll){self._sc++;self._c={lat:(ll.getLat?ll.getLat():ll.lat),lng:(ll.getLng?ll.getLng():ll.lng)};};"
 "this.setLevel=function(lv){self._sl++;self._l=lv;};"
 "this.getCenter=function(){return {getLat:function(){return self._c.lat;},getLng:function(){return self._c.lng;},lat:self._c.lat,lng:self._c.lng};};"
 "this.getLevel=function(){return self._l;};this.getProjection=function(){return {containerPointFromCoords:function(){return {x:0,y:0};}};};}"
 "window.kakao={maps:{Map:FMap,LatLng:LatLng,event:{addListener:function(m,n,fn){(bus[n]=bus[n]||[]).push(fn);},removeListener:function(){}},load:function(cb){cb();}}};"
 "window.__fkFire=function(n,ev){var a=bus[n]||[];for(var i=0;i<a.length;i++)a[i](ev);};})();")

SIM=r"""async ()=>{
  const mv=window.__rider.mapView; const LM=mv.map; const fk=window.__fk;
  let setView=0,setCenter=0,setLevel=0,render=0;
  const oSV=LM.setView.bind(LM); LM.setView=function(){setView++; return oSV.apply(LM,arguments);};
  const oSC=fk.setCenter.bind(fk); fk.setCenter=function(ll){setCenter++; return oSC(ll);};
  const oSL=fk.setLevel.bind(fk); fk.setLevel=function(lv){setLevel++; return oSL(lv);};
  const oR=mv.render; if(oR){ mv.render=function(){render++; return oR.apply(mv,arguments);}; }
  const pv0=mv.providerInfo();
  // (1) 120 center_changed burst (2초 드래그 @60fps 상당)
  setView=0;setCenter=0;setLevel=0;render=0;
  const t1=performance.now();
  for(let i=0;i<120;i++){ fk._c={lat:37.5145+(i+1)*0.00002,lng:127.1059+(i+1)*0.00002}; window.__fkFire('center_changed'); }
  const burstMs=performance.now()-t1;
  await new Promise(r=>setTimeout(r,160));
  const burst={centerEvents:120,setView,setCenter,setLevel,render,burstMs:Math.round(burstMs*100)/100,syncIn:(mv.providerInfo().kakao||{}).syncIn||0};
  // (2) 같은 중심·레벨 중복 이벤트 30회
  setView=0;setCenter=0;setLevel=0;render=0;
  for(let i=0;i<30;i++){ window.__fkFire('center_changed'); window.__fkFire('zoom_changed'); }
  await new Promise(r=>setTimeout(r,140));
  const dup={events:60,setView,setCenter,setLevel};
  // (3) 120프레임 드래그 루프 — 매 프레임 center_changed + 무거운 renderMapOverlays()
  setView=0;setCenter=0;setLevel=0;render=0;
  const gaps=[]; let last=performance.now(); let n=0;
  await new Promise((resolve)=>{ function step(t){ gaps.push(t-last); last=t;
      if(n<120){ fk._c={lat:37.52+n*0.00001,lng:127.11+n*0.00001}; window.__fkFire('center_changed'); try{ window.__rider.actions.renderMapOverlays(); }catch(e){} n++; requestAnimationFrame(step); }
      else resolve(); } requestAnimationFrame(step); });
  const during={renderCallsDuring:render,setView,setCenter,setLevel};
  await new Promise(r=>setTimeout(r,700));
  const after={renderCallsTotal:render};
  const g=gaps.slice(1); const avg=g.reduce((a,b)=>a+b,0)/g.length; const sorted=g.slice().sort((a,b)=>a-b); const p95=sorted[Math.floor(sorted.length*0.95)];
  return {provider:pv0.provider,mounted:!!pv0.kakao.mounted,burst,dup,during,after,gapAvgMs:Math.round(avg*100)/100,gapP95Ms:Math.round(p95*100)/100};
}"""

async def run_one(browser, root, port):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*a): pass
    socketserver.TCPServer.allow_reuse_address=True
    srv=socketserver.TCPServer(("127.0.0.1",port), functools.partial(Q, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    ctx=await browser.new_context(viewport={"width":360,"height":640},device_scale_factor=2,has_touch=True,is_mobile=True,user_agent=UA)
    page=await ctx.new_page(); errs=[]
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.add_init_script("try{localStorage.setItem('rider_profile_v1',JSON.stringify({id:'rider_perf',name:'검수라이더',bike:'PCX'}));localStorage.setItem('rider_settings_v1',JSON.stringify({theme:'dark'}));"+FAKE+"}catch(e){}")
    await page.goto(f"http://127.0.0.1:{port}/index.html",wait_until="domcontentloaded",timeout=40000)
    try: await page.wait_for_function("document.documentElement.dataset.ready==='1'",timeout=30000)
    except Exception: pass
    await page.wait_for_timeout(1200)
    res=await page.evaluate(SIM)
    res["errs"]=errs[:2]
    await ctx.close(); srv.shutdown()
    return res

async def main():
    out={"old_version":"4.3.37","new_version":"4.3.38","note":"동일 가짜 카카오 SDK·동일 시뮬레이션(Playwright headless Chromium 360x640)"}
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True,args=["--no-sandbox"])
        out["before"]=await run_one(b, OLD, 8831)
        out["after"]=await run_one(b, NEW, 8832)
        await b.close()
    with open(os.path.join(HERE,"perf_v4338_compare.json"),"w",encoding="utf-8") as f: json.dump(out,f,ensure_ascii=False,indent=1)
    print(json.dumps(out,ensure_ascii=False,indent=1))
asyncio.run(main())
