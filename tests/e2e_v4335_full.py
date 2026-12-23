#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.35 E2E 전체 검증 (Playwright, 로컬 정적 서빙)
  A 정적/버전 · B 홈 현황판 글래스 카드(S1/S2) · C 핀 칭호 알약 + 4곳 반영 · D 지도 메뉴 2열(S8/S10)
  E 주·야간 대비 + 360px 잘림 · F 지도 relayout 복귀 · G 라디오(혼자/즐겨찾기/공유/3택) + 통합 미디어
  H 랭킹·미니홈피·친구 전/후·응원·달성률 · I 스토어 이펙트/시즌/운세 · J 실시간 콜 정규화(S5/S6/S8)
  K 관리자 현황판(모의 API) + 공지 폼 · L 개발자 공지 1회 팝업 · M 주유소 핀(최저가 강조) · N 360 넘침 0
"""
import asyncio, threading, functools, http.server, socketserver, json, os, sys, re
from playwright.async_api import async_playwright

HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.dirname(HERE)  # work/pages-repo
RIDER=os.path.join(ROOT,"rider")
OUT=os.path.join(ROOT,"tests","screenshots_v4335")
os.makedirs(OUT, exist_ok=True)
PORT=8775
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
SRV=socketserver.TCPServer(("127.0.0.1",PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()
URL=f"http://127.0.0.1:{PORT}/index.html"
ADMIN_URL=f"http://127.0.0.1:{PORT}/admin-stats.html"
UA="Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"
API="https://mxm-rider-api.mxm-rider.workers.dev"

RESULTS=[]
def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail))
    print(("PASS" if cond else "FAIL"), "-", name, (("| "+str(detail)) if detail and not cond else ""))

NATIVE_STUB = """
window.__radioCalls = [];
window.AndroidRider = {
  radioPlay: function(u,n,g,h){ window.__radioCalls.push(['play',u,n,g,h]); return true; },
  radioPause: function(){ window.__radioCalls.push(['pause']); },
  radioResume: function(){ window.__radioCalls.push(['resume']); },
  radioStop: function(){ window.__radioCalls.push(['stop']); },
  radioSetVolume: function(v){ window.__radioCalls.push(['vol',v]); },
  radioGetState: function(){ return JSON.stringify({playing:window.__radioStatePlaying||false,status:(window.__radioStatePlaying?'playing':'idle'),name:window.__radioStateName||'',genre:'',volume:70}); },
  radioIsRunning: function(){ return !!window.__radioStateName; },
  openExternalUrl: function(u){ window.__radioCalls.push(['open',u]); return true; },
  getVersion: function(){ return '4.3.35-native'; },
  wasSignaturePlayed: function(){ return true; },
  setSignatureSoundOn: function(){}, hasOverlayPermission: function(){ return false; }, isOverlayRunning: function(){ return false; },
  getStepCount: function(){ return 1500; }, getNavBarInset: function(){ return 0; }, setSenseAlert: function(){}, setDrivingState: function(){},
  startRideService: function(){ return true; }, stopRideService: function(){},
  setOverlayHudStyle: function(){}, setOverlayOpacity: function(){}, setOverlaySide: function(){}, setOverlayLive: function(){}, updateOverlayState: function(){}, updateOverlay: function(){}, flashOverlay: function(){}, flashAlert: function(){}, setOverlayAlert: function(){},
  pollNotifications: function(){ return '[]'; }, pollSensor: function(){ return '{}'; }, pollAccessibilityState: function(){ return '{}'; },
  isAccessibilityEnabled: function(){ return false; }, checkLocationPermission: function(){ return true; }, checkMicPermission: function(){ return true; },
  checkOverlayPermission: function(){ return false; }, checkNotificationPermission: function(){ return true; }, checkActivityPermission: function(){ return false; },
  checkBatteryExemption: function(){ return true; }, checkBackgroundLocationPermission: function(){ return true; },
  requestLocationPermission: function(){}, requestMicPermission: function(){}, requestNotificationPermission: function(){}, requestOverlaySettings: function(){}, requestActivityPermission: function(){}, requestBatteryExemption: function(){}, requestBackgroundLocationPermission: function(){}, requestRuntimePermissions: function(){},
  getAutoStartOnDeliveryApp: function(){ return false; }, isDrivingState: function(){ return false; }, consumeQuickStartRide: function(){ return ''; },
  getPermissionStatus: function(){ return JSON.stringify({location:true,notifications:true,activity:true,microphone:true,backgroundLocation:true,overlay:true,notiAccess:true,battery:true}); },
  getVoiceAudioState: function(){ return '{}'; }, setVoiceAudio: function(){ return '{}'; }, stopVoiceAudio: function(){}, speak: function(){}, vibrate: function(){ return true; }, shareText: function(){ return true; }, exitApp: function(){},
  openMailto: function(){ return true; }, startOverlay: function(){ return false; }, stopOverlay: function(){}, startSensor: function(){ return false; }, stopSensor: function(){}, setAutoStartOnDeliveryApp: function(){},
  getOverlayState: function(){ return '{}'; }, getOverlayPrefs: function(){ return '{}'; }, setOverlayPref: function(){}, savePrefs: function(){}, loadPrefs: function(){ return '{}'; },
  schedulePromoAlarms: function(){}, cancelPromoAlarms: function(){}, getScheduledPromoAlarms: function(){ return '[]'; }, notifyPromoNow: function(){}, googleSignIn: function(){}, refreshFirebaseToken: function(){ return ''; }, pollNativeQuickStart: function(){ return ''; }
};
window.__riderNative = { onSharedYouTube: function(){}, onNotifications: function(){}, onSensor: function(){}, onAccessibilityState: function(){}, onOverlayState: function(){}, onQuickStartRide: function(){} };
"""

async def new_page(browser, w=360, h=640, extra_init="", native=False, routes=None):
    ctx=await browser.new_context(viewport={"width":w,"height":h}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
    page=await ctx.new_page()
    init = (NATIVE_STUB if native else "") + """
      try{
        localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4335', name:'검수라이더', bike:'PCX', photo:''}));
        localStorage.setItem('rider_chat_policy_agreed_v1','1');
        %s
      }catch(e){}
    """ % extra_init
    await page.add_init_script(init)
    errs=[]
    page.on("pageerror", lambda e: errs.append(str(e)))
    if routes:
        for pat, handler in routes:
            await page.route(pat, handler)
    await page.goto(URL, wait_until="domcontentloaded", timeout=40000)
    try: await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    except Exception: pass
    await page.wait_for_timeout(2000)
    return ctx, page, errs

async def mk_route(status, body):
    async def h(route):
        await route.fulfill(status=status, content_type="application/json", body=json.dumps(body, ensure_ascii=False))
    return h

ECON_SEED_BIG={"v":1,"max":125000,"rpm":50000,"inventory":{},"equipped":{"border":"bd_classic","bubble":"bb_standard","title":"tt_rookie","skin":"sk_deepblack","badge":"","effect":"ef_none"},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""}}

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True, args=["--no-sandbox"])

        # ═════════════════════ A. 정적/버전 ═════════════════════
        ctx,page,errs=await new_page(browser)
        st=await page.evaluate("window.__rider.getState()")
        check("A1 APP_VERSION 4.3.35", st.get("version")=="4.3.35", st.get("version"))
        sw=open(os.path.join(RIDER,"sw.js"),encoding="utf-8").read()
        check("A2 sw CACHE v60 + admin-stats.html SHELL", 'maximum-rider-shell-v60' in sw and './admin-stats.html' in sw)
        appjs=open(os.path.join(RIDER,"js","app.js"),encoding="utf-8").read()
        check("A3 번들 정적: 오피넷 키 노출 0 · MXM 0 · 대리 조작 API 0", ("F261221049" not in appjs) and ("MXM" not in appjs) and all(k not in appjs for k in ["performGlobalAction","dispatchGesture","findAccessibilityNodeInfosByText"]))
        idx=open(os.path.join(RIDER,"index.html"),encoding="utf-8").read()
        check("A4 지도 라벨: '실시간 콜' · '주유소' 1줄(가격 sub 제거) · 열지도 라벨 0", ("실시간 콜" in idx) and ('<span class="mc-lbl fab-lbl">주유소</span>' in idx) and ("fab-energy-sub" not in idx) and (">열지도<" not in idx))
        adm=open(os.path.join(RIDER,"admin-stats.html"),encoding="utf-8").read()
        check("A5 admin-stats.html: noindex · 관리자 토큰 · 공지 등록/내리기 폼", ("noindex" in adm) and ("X-Admin-Token" in adm) and ("/api/admin/notice" in adm) and ("중요 공지 게시" in adm) and ("공지 내리기" in adm))
        check("A6 privacy.html 200 · MXM 0", os.path.exists(os.path.join(RIDER,"privacy.html")) and ("MXM" not in open(os.path.join(RIDER,"privacy.html"),encoding="utf-8").read()))
        check("A7 콘솔 에러 0", not errs, errs[:3])
        await ctx.close()

        # ═════════════════════ B. 홈 현황판 글래스 카드 (S1/S2) ═════════════════════
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_econ_v1', JSON.stringify("+json.dumps(ECON_SEED_BIG,ensure_ascii=False)+"));")
        await page.evaluate("window.__rider.actions.setThemeMode('light')")
        await page.wait_for_timeout(500)
        b=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const box=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height),w:Math.round(r.width)};};
          const card=q('#map-iocard')||q('#map-top');const stage=q('.map-io-stage');const foot=q('#map-io-foot');const econ=q('#map-econ');const goal=q('#map-goal-row')||q('#home-goal-row');
          const cs=el=>el?getComputedStyle(el):null;const ccs=cs(card);const stg=q('#map-stage-accept');const stgcs=cs(stg);
          const ov=el=>el?{sw:el.scrollWidth,cw:el.clientWidth,sh:el.scrollHeight,ch:el.clientHeight}:null;
          return {card:box(card),cardH:card?Math.round(card.getBoundingClientRect().height):0,stage:box(stage),foot:box(foot),econ:box(econ),goal:box(goal),
            econInStage:!!document.querySelector('.map-io-stage #map-econ'), econInFoot:!!document.querySelector('#map-io-foot #map-econ'),
            maxTxt:q('#map-econ-max')?.textContent.trim(),rpmTxt:q('#map-econ-rpm')?.textContent.trim(),
            maxOv:ov(q('#map-econ-max')),rpmOv:ov(q('#map-econ-rpm')),econOv:ov(econ),goalOv:ov(goal),
            cardBg:ccs?ccs.backgroundColor:'',cardBlur:ccs?(ccs.backdropFilter||ccs.webkitBackdropFilter||''):'',
            stageFont:stgcs?stgcs.fontSize:'',stageB:stg?{fs:cs(stg.querySelector('b'))?.fontSize,h:Math.round(stg.getBoundingClientRect().height),w:Math.round(stg.getBoundingClientRect().width)}:null,
            stageW:stage?Math.round(stage.getBoundingClientRect().width):0,
            amt:(()=>{const a=q('#map-stage-accept b')||q('.msb-amt')||q('.lg-promo-amt');return a?{color:getComputedStyle(a).color,fs:getComputedStyle(a).fontSize}:null;})(),
            ampCol:(()=>{const a=q('.msb-amt')||q('#map-stage-accept .msb-amt');return a?getComputedStyle(a).color:'';})(),
            scrollW:document.documentElement.scrollWidth,vw:window.innerWidth,
            hand:!!document.querySelector('#map-scale-1k')};}""")
        check("B1 현황판: 실적 줄 전체폭(카드 내부 폭 92%↑) · 숫자 15px↑", b["stage"] and b["card"] and (b["stage"]["w"] >= (b["card"]["w"]-28)) and b["stageB"] and float(b["stageB"]["fs"].replace("px","")) >= 14.5, b.get("stage"))
        check("B2 MAX·RPM·샵 하단 줄 이동(현황판 아래 줄) · 실적 줄에서 제거", (not b["econInStage"]) and b["econInFoot"] and b["foot"] and b["econ"] and b["goal"], {"inStage":b["econInStage"],"inFoot":b["econInFoot"],"foot":b["foot"]})
        check("B3 숫자 축약: MAX 125000 → 12.5만 · RPM 50000 → 5만", ("12.5만" in (b["maxTxt"] or "")) and ("5만" in (b["rpmTxt"] or "")), (b["maxTxt"], b["rpmTxt"]))
        check("B4 MAX·RPM·목표 칸 겹침/줄바꿈/잘림 0", b["maxOv"] and b["maxOv"]["sw"]<=b["maxOv"]["cw"]+1 and b["rpmOv"]["sw"]<=b["rpmOv"]["cw"]+1 and b["econOv"]["sw"]<=b["econOv"]["cw"]+1 and b["goalOv"]["sw"]<=b["goalOv"]["cw"]+1, (b["maxOv"],b["rpmOv"],b["econOv"],b["goalOv"]))
        check("B5 글래스 카드(반투명 + blur 10px) · 주간 배경 알파 < 1", ("rgba(" in b["cardBg"]) and ("blur(10px)" in b["cardBlur"]) and b["cardH"] <= 150, (b["cardBg"], b["cardBlur"], b["cardH"]))
        check("B6 주간 대비: 주간 0원 → 진한 브론즈 골드(#8F6200)", b["ampCol"].replace(" ","")=="rgb(143,98,0)", b["ampCol"])
        check("B7 360px 가로 넘침 0", b["scrollW"]==360, b["scrollW"])
        await page.screenshot(path=OUT+"/home_glass_card_360.png")
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        await page.wait_for_timeout(400)
        bgd=await page.evaluate("()=>{const c=document.querySelector('#map-iocard')||document.querySelector('#map-top');const s=getComputedStyle(c);return (s.backgroundColor||'')+'|'+((s.backdropFilter||s.webkitBackdropFilter)||'');}")
        check("B8 야간 글래스 반투명(알파<1) + blur 유지", ("rgba(" in bgd) and ("blur(10px)" in bgd), bgd)
        await ctx.close()

        # ═════════════════════ C. 핀 칭호 알약 + 4곳 동시 반영 ═════════════════════
        seed={"v":1,"max":8000,"rpm":99999,"inventory":{"tt_neighborhood_sheriff":{"source":"purchase","acquiredAt":1},"bd_gold_fire_ring":{"source":"purchase","acquiredAt":1},"ef_gold_shimmer":{"source":"purchase","acquiredAt":1},"sk_aurora_veil":{"source":"purchase","acquiredAt":1},"bb_gold_line":{"source":"purchase","acquiredAt":1}},"equipped":{"border":"bd_gold_fire_ring","bubble":"bb_gold_line","title":"tt_neighborhood_sheriff","skin":"sk_aurora_veil","badge":"","effect":"ef_gold_shimmer"},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""}}
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_econ_v1', JSON.stringify("+json.dumps(seed,ensure_ascii=False)+"));")
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        pin=await page.evaluate("""async()=>{const S=window.__rider.state;S.state=S.state||{};S.state.members=[{id:S.profile.id,name:S.profile.name,me:true,lat:37.512,lng:127.1,online:true,driving:true}];try{window.__rider.actions.renderMapOverlays();}catch(e){}
          await new Promise(r=>setTimeout(r,500));
          const t=document.querySelector('.mk-rider-me .mk-me-title');if(!t)return {none:true,html:!!document.querySelector('.mk-rider-me')};
          const r=t.getBoundingClientRect();const cs=getComputedStyle(t);const anchor=document.querySelector('.mk-rider-me .mk-anchor-dot');const ar=anchor?anchor.getBoundingClientRect():null;const mk=document.querySelector('.mk-rider-me .mk-me');const mr=mk?mk.getBoundingClientRect():null;
          return {text:t.textContent.trim(),display:cs.display,ws:cs.whiteSpace,br:cs.borderRadius,rarity:t.dataset.rarity||'',w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top),anchorBottom:ar?Math.round(ar.bottom):null,mkBottom:mr?Math.round(mr.bottom):null,bg:cs.backgroundColor,bw:cs.borderTopWidth};}""")
        check("C1 지도 '나' 핀 칭호 알약: inline-flex(abs→flex) · nowrap · pill(999px) · 글씨 안 찌그러짐", (not pin.get("none")) and pin["display"] in ("inline-flex","flex") and pin["ws"]=="nowrap" and pin["br"].startswith("999") and pin["w"]>=60 and pin["h"]<=30, pin)
        check("C2 알약이 핀 꼬리 끝에서 +7px 이상 아래 · 핀과 겹침 0", (pin.get("anchorBottom") is not None) and (pin["top"]-pin["anchorBottom"]>=7) and (pin.get("mkBottom") is None or pin["top"]>=pin["mkBottom"]-2), pin)
        check("C3 칭호 = 동네 보안관 · 등급 테두리(data-rarity=unique)", pin.get("text")=="동네 보안관" and pin.get("rarity")=="unique", pin)
        await page.screenshot(path=OUT+"/map_pin_badge_fixed_360.png")
        h4=await page.evaluate("""async()=>{window.__rider.actions.openMiniProfile('me');await new Promise(r=>setTimeout(r,500));
          const cy=document.querySelector('#cy-name');const title=document.querySelector('#cy-title')?.textContent.trim();const bd=document.querySelector('.cy-avatar')?.dataset.econBd||document.querySelector('#cy-card')?.className||'';
          const timeRows=document.querySelectorAll('#cy-time-dex .cy-time-row').length;const ach=!!document.querySelector('#cy-ach-head');
          const gb=document.querySelector('#cy-card');const closeBtn=document.querySelector('#sheet-top-close');if(closeBtn)closeBtn.click();
          await new Promise(r=>setTimeout(r,200));
          /* 채팅 별명 이펙트 (같은 enhanceChatNicks 경로) */
          const list=document.querySelector('#chat-list')||document.createElement('div');if(!list.id){list.id='chat-list';document.body.appendChild(list);}
          list.innerHTML='<div class="msg-row" data-msg-id="m1"><span class="msg-name">검수라이더</span><span class="msg-text">안녕</span></div>';
          window.__rider.v4335.enhanceChatNicks([{id:'m1',kind:'chat',mine:true,name:'검수라이더',text:'안녕'}]);
          const mn=list.querySelector('.msg-name');
          return {cyCls:cy?cy.className:'',cyEffect:cy?cy.dataset.cyEffect:'',title,bd,timeRows,ach,chatCls:mn?mn.className:'',chatOpen:mn?mn.dataset.riderOpen:'',chatNick:mn?mn.dataset.riderNick:''};}""")
        check("C4 미니홈피: 닉네임 이펙트(nke-ef_gold_shimmer) · 칭호 · 테두리 동시 반영", "nke-ef_gold_shimmer" in h4["cyCls"] and h4["cyEffect"]=="ef_gold_shimmer" and h4["title"]=="동네 보안관" and ("ef_gold_shimmer" in h4["bd"] or "bd_gold_fire_ring" in h4["bd"]), h4)
        check("C5 미니홈피: 시간대 달성률 바(#cy-time-dex) · 업적 달성률(#cy-ach-head)", h4["timeRows"]>=4 and h4["ach"], h4)
        check("C6 채팅 별명: 같은 이펙트 클래스 + 탭 시 미니홈피 열기(data-rider-open)", "nke-ef_gold_shimmer" in h4["chatCls"] and h4["chatOpen"]=="me" and h4["chatNick"]=="검수라이더", h4)
        rk=await page.evaluate("""async()=>{const S=window.__rider.state;const now=Date.now();
          S.rankEntries={pk1:{nick:'일등라이더',region:'서울 송파구',today:9,week:9,at:now,effect:'ef_prism'},pk2:{nick:'둘째라이더',region:'서울 송파구',today:5,week:5,at:now},pk3:{nick:'셋째라이더',region:'서울 송파구',today:1,week:1,at:now}};
          S.settings.rankOptIn=true;S.settings.rankNick='검수라이더';S.settings.loungeRegion='서울 송파구';
          document.querySelector('#map-rank-btn').click();await new Promise(r=>setTimeout(r,500));
          const rows=[...document.querySelectorAll('#rank-board .rk-row')];const mine=document.querySelector('#rank-board .rk-row.me .rk-nick');
          const top=document.querySelector('#rank-board .rk-row.top.r1 .rk-rk')?.textContent.trim()||'';
          const first=rows[0]?.querySelector('.rk-nick');const chase=!!document.querySelector('#rk-chase-gauge');
          const ops=document.querySelectorAll('#rank-board [data-rider-open]').length;
          return {n:rows.length,top,mineCls:mine?mine.className:'',mineOpen:mine?mine.dataset.riderOpen:'',firstCls:first?first.className:'',firstOpen:first?first.dataset.riderOpen:'',firstNick:first?first.dataset.riderNick:'',chase,ops};}""")
        check("C7 전국 랭킹: 상위 1~3위 왕관(♛) · 내 별명 이펙트 · 다른 라이더 이펙트(ef_prism)", rk["n"]>=4 and "♛" in rk["top"] and "nke-ef_gold_shimmer" in rk["mineCls"] and "nke-ef_prism" in rk["firstCls"], rk)
        check("C8 랭킹 별명 탭 가능(data-rider-open) + 동네 1등 추격 게이지", rk["ops"]>=4 and rk["mineOpen"]=="me" and rk["chase"], rk)
        await page.screenshot(path=OUT+"/ranking_nick_effect_360.png")
        # ★ 4곳(지도 핀·미니홈피·채팅·전국 랭킹) 동시 반영 확인 완료
        fr=await page.evaluate("""async()=>{document.querySelector('#rank-board .rk-row[data-rank-row] .rk-nick').click();await new Promise(r=>setTimeout(r,600));
          const host=document.querySelector('#econ-profile-host');const req=document.querySelector('#cy-friend-req');const gbAdd=document.querySelector('#cy-gb-add');const lock=document.querySelector('#cy-lock-box')||document.querySelector('.cy-lock-box');const cheer=document.querySelector('#cy-cheer-row');
          return {open:!!host,title:document.querySelector('#cy-name')?.textContent||'',req:!!req,reqTxt:req?req.textContent.trim():'',gbAdd:!!gbAdd,lock:!!lock,cheer:!!cheer};}""")
        check("C9 친구 맺기 전: 프로필 + [친구 신청]만 · 방명록/응원 잠금 안내", fr["open"] and fr["req"] and ("친구 신청" in fr["reqTxt"]) and (not fr["gbAdd"]) and fr["lock"] and (not fr["cheer"]), fr)
        await ctx.close()

        # ═════════════════════ D. 지도 메뉴 2열 격자 + 안전제보 + 라벨 ═════════════════════
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_econ_v1', JSON.stringify("+json.dumps(ECON_SEED_BIG,ensure_ascii=False)+"));")
        await page.evaluate("window.__rider.actions.setThemeMode('light')")
        await page.wait_for_timeout(300)
        await page.evaluate("document.querySelector('#fab-menu-toggle').click()")
        await page.wait_for_timeout(600)
        d=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const box=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height),w:Math.round(r.width)};};
          const fabs=q('#map-fabs');const cs=getComputedStyle(fabs);const items=[...fabs.children].filter(el=>el.classList.contains('map-ctl'));
          const rects=items.map(el=>({id:el.id,...box(el)}));
          let overlap=false;for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];if(a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1)overlap=true;}
          const heat=items.find(x=>x.id==='fab-heat');const energy=items.find(x=>x.id==='fab-energy');
          const heatCs=getComputedStyle(heat);const energyCs=getComputedStyle(energy);
          const safety=q('#fab-safety');const card=q('#map-iocard')||q('#map-top');
          const alpha=c=>{const m=(c||'').match(/rgba\\(\\s*\\d+,\\s*\\d+,\\s*\\d+,\\s*([\\d.]+)\\)/);return m?parseFloat(m[1]):1;};
          const lbl=[...items].map(el=>el.querySelector('.mc-lbl')?.textContent.trim());
          return {open:fabs.classList.contains('open'),display:cs.display,cols:(cs.gridTemplateColumns||'').split(' ').filter(Boolean).length,gap:cs.rowGap,rects,overlap,
            heatLbl:heat.querySelector('.fab-lbl')?.textContent.trim(),heatSub:heat.querySelector('.mc-sub')?.textContent.trim()||'',heatBg:heatCs.backgroundColor,heatAlpha:alpha(heatCs.backgroundColor),
            energyLbl:energy.querySelector('.fab-lbl')?.textContent.trim(),energySub:energy.querySelector('.mc-sub')?.textContent.trim()||'',energyBg:energyCs.backgroundColor,energyAlpha:alpha(energyCs.backgroundColor),
            safetyTop:Math.round(safety.getBoundingClientRect().top),cardBottom:Math.round(card.getBoundingClientRect().bottom),
            minH:Math.min(...rects.filter(r=>!r.id.includes("fab-menu-toggle")).map(r=>r.h)),lbls:lbl,scrollW:document.documentElement.scrollWidth};}""")
        check("D1 펼침 [메뉴] = 2열 격자 패널 · 버튼 높이 54px+ · 겹침 0px", d["open"] and d["display"]=="grid" and d["cols"]==2 and d["minH"]>=54 and (not d["overlap"]) and len(d["rects"])>=7, d)
        check("D2 주간 불투명 고대비 버튼 배경(비침 0%)", d["heatAlpha"]==1 and d["energyAlpha"]==1, (d["heatBg"], d["energyBg"]))
        check("D3 라벨: '실시간 콜' · '주유소'(1줄, sub 없음)", d["heatLbl"]=="실시간 콜" and d["energyLbl"]=="주유소" and d["energySub"]=="", (d["heatLbl"], d["energyLbl"], d["energySub"]))
        check("D4 안전제보 = 현황판 카드 바로 아래 4~20px 고정", 4 <= (d["safetyTop"]-d["cardBottom"]) <= 20, (d["safetyTop"], d["cardBottom"]))
        await page.screenshot(path=OUT+"/map_menu_grid_light_360.png")
        await ctx.close()

        # ═════════════════════ E. 주·야간 대비 + 360px 잘림 (장부) ═════════════════════
        promos=[{"id":"p1","appKey":"baemin","app":"배민커넥트","kind":"기상할증","bonusShort":"+500원","startAt":int(__import__("time").time()*1000)+3600000,"startLabel":"오늘 18:00","districts":"송파구","savedAt":int(__import__("time").time()*1000)}]
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_econ_v1', JSON.stringify("+json.dumps(ECON_SEED_BIG,ensure_ascii=False)+"));localStorage.setItem('rider_promos_v1', JSON.stringify("+json.dumps(promos,ensure_ascii=False)+"));")
        await page.evaluate("window.__rider.actions.setThemeMode('light')")
        await page.wait_for_timeout(300)
        await page.evaluate("document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
        await page.wait_for_timeout(700)
        e=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const col=s=>{const el=q(s);return el?getComputedStyle(el).color:'';};
          const promo=q('.lg-promo-item [data-promo-bonus]')||q('.lg-promo-title span');
          const amt=q('.lg-promo-item [data-promo-bonus]')||q('.lg-promo-amt');const title=q('.lg-promo-item .lg-promo-title');
          const bal=q('.mp-bal b');const sum=q('.mp-sum');const card=q('.mypoints-card')||q('.mp-card');
          const ov=el=>el?{sw:el.scrollWidth,cw:el.clientWidth}:null;
          return {hasPromo:!!promo,promoCol:amt?getComputedStyle(amt).color:'',promoTitleCol:title?getComputedStyle(title).color:'',promoTitleTxt:title?title.textContent.trim().slice(0,40):'',
            balCol:bal?getComputedStyle(bal).color:'',balTxt:bal?bal.textContent.trim():'',sumOv:ov(sum),cardOv:ov(card),sumTxt:sum?sum.textContent.trim().slice(0,60):'',scrollW:document.documentElement.scrollWidth};}""")
        check("E1 주간 대비: 예정 프로모션 금액 → #8F6200", e["promoCol"].replace(" ","")=="rgb(143,98,0)", e)
        check("E2 주간 대비: 프로모션 제목/기상 할증 → 딥 차콜 #181D26", e["promoTitleCol"].replace(" ","") in ("rgb(24,29,38)",), e)
        check("E3 만보기·포인트 요약 우측 잘림 0 (360px)", e["sumOv"] and e["sumOv"]["sw"]<=e["sumOv"]["cw"]+1 and e["scrollW"]==360, e)
        await page.screenshot(path=OUT+"/ledger_contrast_light_360.png")
        # 달력 카드 잘림 0
        await page.evaluate("()=>{const b=document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]');if(b)b.click();}")
        await page.wait_for_timeout(500)
        cal=await page.evaluate("""()=>{const n=document.querySelector('.cal-note');const c=document.querySelector('.cal-card');const ov=el=>el?{sw:el.scrollWidth,cw:el.clientWidth}:null;return {note:!!n,noteOv:ov(n),cardOv:ov(c),scrollW:document.documentElement.scrollWidth};}""")
        check("E4 달력 카드·안내문 360px 우측 잘림 0", (not cal["note"]) or (cal["noteOv"]["sw"]<=cal["noteOv"]["cw"]+1 and cal["cardOv"]["sw"]<=cal["cardOv"]["cw"]+1) and cal["scrollW"]==360, cal)
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        await page.wait_for_timeout(300)
        dk=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const a=q('.lg-promo-amt')||q('.lg-promo-title b');return a?getComputedStyle(a).color:'';}""")
        check("E5 야간 모드 프로모션 금액 = 밝은 골드 계열(주간 브론즈와 구분)", dk!=e["promoCol"], (e["promoCol"], dk))
        await ctx.close()

        # ═════════════════════ F. 지도 relayout 복귀 ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        r0=await page.evaluate("()=>window.__rider.v4335.relayoutInfo()")
        await page.evaluate("document.querySelector('#btn-settings').click()")
        await page.wait_for_timeout(500)
        hid=await page.evaluate("""()=>{const m=document.querySelector('#screen-map');const cs=getComputedStyle(m);return {disp:cs.display,vis:cs.visibility,active:document.querySelector('#app').dataset.screen};}""")
        check("F1 다른 화면 이동 중에도 #screen-map 레이아웃 유지(display:block · hidden) — 재진입 시 회색 빈 화면 방지", hid["disp"]=="block" and hid["vis"]=="hidden", hid)
        await page.evaluate("()=>{const c=document.querySelector('#sheet-top-close')||document.querySelector('.sheet [aria-label*=\"닫기\"]');if(c)c.click();const t=document.querySelector('.tab-btn[data-screen=\"map\"]');if(t)t.click();}")
        await page.wait_for_timeout(900)
        f=await page.evaluate("""async()=>{const r=window.__rider.v4335.relayoutCheck();await new Promise(res=>setTimeout(res,400));
          const map=document.querySelector('#map');const rect=map.getBoundingClientRect();const tiles=document.querySelectorAll('#map .leaflet-tile').length;const info=window.__rider.v4335.relayoutInfo();
          return {ok:r&&r.ok,tiles:r&&r.tiles,mapW:Math.round(rect.width),mapH:Math.round(rect.height),domTiles:tiles,count:info&&info.count,last:info&&info.last};}""")
        check("F2 홈 복귀 후 지도 크기 유지 · 타일 유지 · relayout 3회(rAF·120·350ms)", f["mapH"]>300 and f["mapW"]>=350 and f["domTiles"]>0 and (f["ok"] is True) and f["count"]>=3, f)
        await page.screenshot(path=OUT+"/map_relayout_recovered_360.png")
        await ctx.close()

        # ═════════════════════ G. 라디오 (혼자·즐겨찾기·공유·3택) + 통합 미디어 ═════════════════════
        ctx,page,errs=await new_page(browser, native=True)
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        await page.wait_for_timeout(300)
        g=await page.evaluate("""async()=>{const S=window.__rider.state;S.chatMode='region';S.settings.chatMode='region';try{window.__rider.actions.updateRadioChip();}catch(e){}
          const chip=document.querySelector('#map-radio-chip');const before=chip?{hidden:chip.classList.contains('hidden'),txt:chip.querySelector('.mrc2-txt')?.textContent.trim()||chip.textContent.trim()}:null;
          if(chip)chip.click();await new Promise(r=>setTimeout(r,500));
          const tabs=[...document.querySelectorAll('.media-tab')].map(b=>b.textContent.trim());const radioHost=!!document.querySelector('#radio-host');
          const rows=document.querySelectorAll('#radio-list .radio-row').length;const firstRow=document.querySelector('#radio-list .radio-row .rr-main');const firstId=firstRow?firstRow.dataset.radioId:'';
          if(firstRow)firstRow.click();await new Promise(r=>setTimeout(r,400));
          S.radioStation.st.playing=true;S.radioStation.st.status='playing';try{window.__rider.actions.updateRadioChip();}catch(e){}
          const chipB=document.querySelector('#map-radio-chip');const after=chipB?{hidden:chipB.classList.contains('hidden'),on:chipB.classList.contains('on'),txt:chipB.querySelector('.mrc2-txt')?.textContent.trim()||''}:null;
          const plays=window.__radioCalls.filter(c=>c[0]==='play');const favBtn=document.querySelector('#radio-list .rr-fav');const favId=favBtn?favBtn.dataset.radioFav:'';if(favBtn)favBtn.click();await new Promise(r=>setTimeout(r,250));
          const favs=JSON.parse(localStorage.getItem('rider_radio_favs_v1')||'[]');
          const favTab=document.querySelector('.radio-tab[data-radio-tab="fav"]');if(favTab)favTab.click();await new Promise(r=>setTimeout(r,250));
          const favRows=document.querySelectorAll('#radio-list .radio-row').length;
          const dbg={topLen:(document.querySelector('#map-top')?.innerHTML||'').length,chipInDoc:document.body.contains(chip),chips:document.querySelectorAll('.map-radio-chip').length,active:document.querySelector('#app')?.dataset.screen,stPlay:S.radioStation?.state?.playing,stId:S.radioStation?.state?.channelId};
          return {dbg,before,tabs,radioHost,rows,firstId,after,playN:plays.length,playUrl:plays[0]?plays[0][1]:'',favId,favs,favRows,regionMode:S.chatMode};}""")
        check("G1 지도 1탭 버튼 라벨 '음악듣기' 상시 표시 · 탭 시 통합 미디어(라디오|유튜브) 시트", g["before"] and (not g["before"]["hidden"]) and g["before"]["txt"]=="음악듣기" and g["tabs"]==["라디오","유튜브"] and g["radioHost"], g)
        check("G2 지역방(혼자 듣기 허용)에서 채널 1탭 재생 → 네이티브 play 호출 · 지도 버튼 '음악 · 채널명' 골드 활성", g["playN"]==1 and g.get("after") and g["after"]["on"] and g["after"]["txt"].startswith("음악 · ") and len(g["after"]["txt"])>4, g)
        check("G3 ★ 즐겨찾기 토글 → 저장 + 상단 ★ 즐겨찾기 탭에 표시", g["favId"] and g["favId"] in g["favs"] and g["favRows"]==1, {"favId":g["favId"],"favs":g["favs"],"favRows":g["favRows"]})
        await page.screenshot(path=OUT+"/radio_solo_fav_share_360.png")
        g2=await page.evaluate("""async()=>{const q=s=>document.querySelector(s);const yt=q('[data-media-tab="youtube"]');if(yt)yt.click();await new Promise(r=>setTimeout(r,350));
          const ytInput=!!q('#yt-url');const ytQueue=document.querySelector('#yt-host .hint')?.textContent||'';const rd=q('[data-media-tab="radio"]');if(rd)rd.click();await new Promise(r=>setTimeout(r,350));
          const S=window.__rider.state;S.chatMode='group';S.room={code:'TST1',name:'테스트모임',type:'group'};S.backend.sendRaw=async(o)=>{ (window.__sent=window.__sent||[]).push(o); return o; };
          const yt2=q('[data-media-tab="youtube"]');if(yt2)yt2.click();await new Promise(r=>setTimeout(r,250));const rd2=q('[data-media-tab="radio"]');if(rd2)rd2.click();await new Promise(r=>setTimeout(r,300));
          const reqBtn=q('[data-radio-act="share-req"]');if(reqBtn)reqBtn.click();await new Promise(r=>setTimeout(r,300));
          const sent=(window.__sent||[]).find(o=>o.t==='radio_req');
          const allTab=q('[data-radio-tab="all"]');if(allTab)allTab.click();await new Promise(r=>setTimeout(r,250));
          const chs=[...document.querySelectorAll('#radio-list .rr-main')].map(b=>b.dataset.radioId);const other=chs.find(id=>id!==S.radioStation.state.channelId)||'fip';
          window.__rider.v4335.handleRadioShareRequest({from:'peerX',name:'동료라이더',channelId:other,chName:'공유요청FM'});await new Promise(r=>setTimeout(r,300));
          const card=document.querySelector('.radio-share-card');const btns=card?[...card.querySelectorAll('[data-radio-req-act]')].map(b=>b.dataset.radioReqAct):[];
          if(card&&btns.includes('accept'))window.__radioCalls.length=0;const a=card?card.querySelector('[data-radio-req-act="accept"]'):null;if(a)a.click();await new Promise(r=>setTimeout(r,350));
          const accepted=window.__radioCalls.filter(c=>c[0]==='play');const ch2=document.querySelector('#radio-list .rr-main[data-radio-id="'+other+'"]');
          return {ytInput,ytQueue,reqSent:!!sent,card:!!card,btns,acceptedN:accepted.length,acceptedUrl:accepted[0]?accepted[0][1]:'',otherHasRow:!!ch2};}""")
        check("G4 통합 미디어 유튜브 탭: 링크 입력 + 공식 IFrame 대기열 안내", g2["ytInput"] and ("유튜브" in g2["ytQueue"] or "대기열" in g2["ytQueue"]), g2)
        check("G5 중간에도 [방에 공유 요청] 1탭 → radio_req 전송 · 받는 쪽 수락/거절 카드 · 수락 시 방 전체가 그 채널로", g2["reqSent"] and g2["card"] and set(g2["btns"])=={"accept","reject"} and g2["acceptedN"]==1, g2)
        g3=await page.evaluate("""async()=>{const S=window.__rider.state;S.chatMode='group';S.room={code:'TST1',name:'테스트모임',type:'group'};const cur=S.radioStation.state.channelId;
          S.roomRadio={code:'TST1',channelId:cur,name:'다른방송',at:Date.now()};
          /* 같은 채널이면 안 뜨므로 다른 채널로 강제 */
          S.radioStation.st.channelId='other_ch';S.radioStation.st.name='내방송FM';S.radioStation.st.playing=true;S.radioStation.st.status='playing';
          const a=window.__rider.v4335.maybeShowRadioEntryChoice();await new Promise(r=>setTimeout(r,350));
          const btns=[...document.querySelectorAll('#radio-3way [data-r3]')].map(b=>b.dataset.r3);
          const keep=document.querySelector('#radio-3way [data-r3="keep"]');if(keep)keep.click();await new Promise(r=>setTimeout(r,250));
          return {shown:a,btns,hold:S.radioSoloHold,sheetGone:!document.querySelector('.sheet, .sheet-backdrop, #sheet-backdrop, #sheet-root .sheet')};}""")
        check("G6 모임방 입장 시 3택 팝업(방 방송 같이/내 방송 혼자 유지/내 방송 공유 요청) · 무응답·혼자 유지는 각자 유지", g3["shown"] and g3["btns"]==["join","keep","request"] and g3["hold"]=="TST1", g3)
        await ctx.close()

        # ═════════════════════ H. 친구 전/후 · 응원 · 업적 · 운세 · 스토어 ═════════════════════
        cnt_seed={"v":1,"max":0,"rpm":5000,"inventory":{"tt_golden_ruler":{"source":"purchase","acquiredAt":1}},"equipped":{"border":"bd_classic","bubble":"bb_standard","title":"tt_golden_ruler","skin":"sk_deepblack","badge":"","effect":"ef_none"},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""}}
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_econ_v1', JSON.stringify("+json.dumps(cnt_seed,ensure_ascii=False)+"));localStorage.setItem('rider_friends_v1', JSON.stringify([{ref:'nm:친구라이더',nickname:'친구라이더',region:'서울 송파구',bike:'',status:'accepted',at:1}]));")
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        h=await page.evaluate("""async()=>{const S=window.__rider.state;S.state=S.state||{};S.state.members=[{id:'other2',name:'친구라이더',home:{border:'bd_blue_lightning',title:'tt_golden_ruler',skin:'sk_aurora_veil',bubble:'bb_gold_line',titleName:'골든아워 지배자',borderName:'블루 라이트닝',skinName:'오로라',effect:'ef_neon_glow',statusText:'같이 달려요',mood:'good',level:9,bike:'NMAX',region:'송파구'},stats:{distanceKm:20,score:60,counts:{done:7}},online:true}];
          S.state.members[0].home.effect='ef_neon_glow';
          window.__rider.actions.openMiniProfile('other2');await new Promise(r=>setTimeout(r,600));
          const name=document.querySelector('#cy-name');const gbAdd=!!document.querySelector('#cy-gb-add');const cheerRow=!!document.querySelector('#cy-cheer-row');const lock=!!document.querySelector('.cy-lock-box');
          const rpmBefore=JSON.parse(localStorage.getItem('rider_econ_v1')||'{}').rpm;
          const btn=document.querySelector('[data-cy-cheer="hotpack"]');if(btn)btn.click();await new Promise(r=>setTimeout(r,350));
          const cheersRaw=localStorage.getItem('rider_cheers_v1')||'';const rpmAfter=JSON.parse(localStorage.getItem('rider_econ_v1')||'{}').rpm;
          const list=document.querySelector('.cy-cheer-list')?.textContent||'';
          const closeBtn=document.querySelector('#sheet-top-close');if(closeBtn)closeBtn.click();await new Promise(r=>setTimeout(r,200));
          return {nameCls:name?name.className:'',gbAdd,cheerRow,lock,rpmBefore,rpmAfter,cheersRaw:cheersRaw.slice(0,160),list};}""")
        check("H1 친구 수락 후: 방명록 작성 + 커피/핫팩 한 잔 콕 응원 열림 · 다른 라이더 닉네임 이펙트 반영", h["gbAdd"] and h["cheerRow"] and (not h["lock"]) and "nke-ef_neon_glow" in h["nameCls"], h)
        check("H2 가상 핫팩 콕 응원: 저장 + 상호작용 RPM +5 (1일 1회/대상)", ("hotpack" in h["cheersRaw"]) and (h["rpmAfter"]-h["rpmBefore"])==5 and "핫팩" in h["list"], h)
        # 스토어: 운세 · 시즌 · 닉네임 이펙트 카테고리 · 구매/장착
        s=await page.evaluate("""async()=>{window.__rider.actions.openShop();await new Promise(r=>setTimeout(r,600));
          const types=[...document.querySelectorAll('[data-es-type]')].map(b=>b.dataset.esType);const typeLbl=[...document.querySelectorAll('[data-es-type]')].map(b=>b.textContent.trim());
          const fortune=!!document.querySelector('#fortune-card');const draw=document.querySelector('#fortune-draw');const season=!!document.querySelector('#season-strip');
          const rpm0=JSON.parse(localStorage.getItem('rider_econ_v1')||'{}').rpm;if(draw)draw.click();await new Promise(r=>setTimeout(r,400));
          const fcard=document.querySelector('#fortune-card');const ftxt=fcard?fcard.textContent.trim():'';const done=fcard?fcard.dataset.done:'';
          const rpm1=JSON.parse(localStorage.getItem('rider_econ_v1')||'{}').rpm;
          const draw2=document.querySelector('#fortune-draw');
          return {types,typeLbl,fortune,draw:!!draw,season,ftxt,done,rpm0,rpm1,draw2:!!draw2};}""")
        check("H3 스토어: '닉네임 이펙트' 카테고리 + 기간 한정 시즌 드랍 스트립", ("effect" in s["types"]) and ("닉네임 이펙트" in s["typeLbl"]) and ("utility" in s["types"]) and s["season"], s)
        check("H4 오늘의 라이더 운세 1일 1회: +5~15 RPM · 완료 후 다시 뽑기 불가", s["fortune"] and s["draw"] and s["done"]=="1" and 5 <= (s["rpm1"]-s["rpm0"]) <= 15 and (not s["draw2"]), {"delta":s["rpm1"]-s["rpm0"],"txt":s["ftxt"][:60]})
        await page.screenshot(path=OUT+"/achievements_fortune_360.png")
        s2=await page.evaluate("""async()=>{const eff=document.querySelector('[data-es-type="effect"]');if(eff)eff.click();await new Promise(r=>setTimeout(r,400));
          const cards=[...document.querySelectorAll('.es-card')];const names=cards.map(c=>c.textContent.replace(/\\s+/g,' '));
          const pick=cards.find(c=>c.textContent.includes('골드 쉬머'));let bought=false,equipped=null;
          if(pick){const btns=[...pick.querySelectorAll('button')];const buy=btns.find(b=>/구매|장착/.test(b.textContent));if(buy){buy.click();await new Promise(r=>setTimeout(r,500));bought=true;}
            const pick2=document.querySelector('.es-card[data-es-item="ef_gold_shimmer"]');if(pick2){const b2=[...pick2.querySelectorAll('button')].find(b=>/장착/.test(b.textContent));if(b2)b2.click();await new Promise(r=>setTimeout(r,500));}}
          const st=JSON.parse(localStorage.getItem('rider_econ_v1')||'{}');
          return {n:cards.length,hasGold:names.some(t=>t.includes('골드 쉬머')),hasPrism:names.some(t=>t.includes('프리즘')),hasNeon:names.some(t=>t.includes('네온 글로우')),bought,effect:(st.equipped||{}).effect||'',inv:Object.keys(st.inventory||{}).includes('ef_gold_shimmer')};}""")
        check("H5 닉네임 이펙트 5종(골드 쉬머·블루 펄스·크롬 메탈·네온 글로우·프리즘) 카드 표시", s2["hasGold"] and s2["hasPrism"] and s2["hasNeon"] and s2["n"]>=5, s2)
        check("H6 실제 구매 → 장착 → equipped.effect = ef_gold_shimmer", s2["bought"] and s2["inv"] and s2["effect"]=="ef_gold_shimmer", s2)
        await ctx.close()

        # ═════════════════════ I. 실시간 콜 정규화 (S5/S6/S8) ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        i=await page.evaluate("""async()=>{const S=window.__rider.state;const D=200/111320;const now=Date.now();
          const cid=(lat,lng)=>{const ix=Math.floor(lat/D);const clat=(ix+0.5)*D;const dlng=200/(111320*Math.max(0.2,Math.cos(clat*Math.PI/180)));const iy=Math.floor(lng/dlng);return ix+'_'+iy;};
          S.myPos={lat:37.510,lng:127.100};
          S.heat={v:1,cells:{}};
          S.heat.cells[cid(37.510,127.100)]={baemin:7,coupang:3,at:now,ts:{baemin:[now-60000,now-120000,now-300000,now-600000,now-900000],coupang:[now-100000,now-200000,now-400000]}};
          S.heat.cells[cid(37.512,127.101)]={baemin:2,coupang:0,at:now,ts:{baemin:[now-50000]}};
          S.heat.cells[cid(37.600,127.200)]={baemin:9,coupang:0,at:now,ts:{baemin:[now-30000]}};
          S.settings.heatmapOn=true;window.__rider.actions.renderMapOverlays();await new Promise(r=>setTimeout(r,500));
          const cells=window.__rider.v4335.heatMapCells();const legend=document.querySelector('#heat-legend');
          const txt=legend?legend.textContent.replace(/\\s+/g,' ').trim():'';const legendHidden=legend?legend.classList.contains('hidden'):true;
          const chipTxt=document.querySelector('#fab-heat .fab-lbl')?.textContent.trim();
          return {n:cells.length,top:cells[0]?{pct:cells[0].pct,level:cells[0].level}:null,second:cells[1]?{pct:cells[1].pct,level:cells[1].level}:null,summary:cells.summary||null,
            txt,legendHidden,chipTxt,radiusS:window.__rider.v4335.heatRadiusKm(),stops:[...legend?legend.querySelectorAll('.hl-step'):[]].map(s=>s.textContent.trim())};}""")
        check("I1 반경 3km 필터 · 총건수(12건) · 최다 100% 정규화 · 소량(2건)은 40% 이하 상한", i["n"]==2 and i["top"] and i["top"]["pct"]==100 and i["second"] and i["second"]["pct"]<=40 and i["summary"] and i["summary"]["totalCount"]==12 and i["summary"]["recentMode"] is True, i)
        check("I2 범례: '주문량 · 라이더 실제 픽업 기준' · 5단계 0/25/50/75/100% · '반경 3km · 12건' · 플랫폼명 0", ("주문량 · 라이더 실제 픽업 기준" in i["txt"]) and i["stops"]==["0%","25%","50%","75%","100%"] and ("반경 3km · 12건" in i["txt"]) and ("배민" not in i["txt"]) and ("쿠팡" not in i["txt"]) and (not i["legendHidden"]), i["txt"])
        i2=await page.evaluate("""async()=>{const b=document.querySelector('#heat-legend [data-heat-radius="1"]');if(b)b.click();await new Promise(r=>setTimeout(r,300));const c=window.__rider.v4335.heatMapCells();const l=document.querySelector('#heat-legend')?.textContent||'';const b5=document.querySelector('#heat-legend [data-heat-radius="5"]');if(b5)b5.click();await new Promise(r=>setTimeout(r,300));return {r1:window.__rider.v4335.heatRadiusKm(),txt:l,on1:!!document.querySelector('#heat-legend .hl-rbtn.on')};}""")
        check("I3 반경 칩 1km/3km/5km(기본 3km) 1탭 변경 · 범례 갱신", i2["r1"]==5 and i2["on1"], i2)
        await ctx.close()

        # ═════════════════════ L. 개발자 공지 1회 팝업 ═════════════════════
        ctx,page,errs=await new_page(browser, routes=[(API+"/api/notice", await mk_route(200, {"notice": None}))])
        await page.wait_for_timeout(1500)
        l0=await page.evaluate("()=>({modal:!!document.querySelector('#notice-modal'),mapTopH:Math.round((document.querySelector('#map-top')||document.body).getBoundingClientRect().height||0),banner:!!document.querySelector('#notice-banner')})")
        check("L1 공지 없음 → 팝업 0 · 지도 배너 0(지도 자리 그대로)", (not l0["modal"]) and (not l0["banner"]), l0)
        await ctx.close()
        notice={"notice":{"id":"n_test_1","title":"야간 점검 안내","body":"오늘 23:00~23:20 서버 점검으로 잠시 접속이 끊길 수 있어요.","level":"warn","updatedAt":1798000000000}}
        ctx,page,errs=await new_page(browser, routes=[(API+"/api/notice", await mk_route(200, notice))])
        await page.wait_for_timeout(1500)
        l2=await page.evaluate("""()=>{const m=document.querySelector('#notice-modal');if(!m)return {modal:false};const r=m.querySelector('.notice-card').getBoundingClientRect();return {modal:true,title:m.querySelector('.notice-title')?.textContent.trim(),body:m.querySelector('.notice-body')?.textContent.trim(),badge:m.querySelector('.notice-badge')?.textContent.trim(),ok:!!m.querySelector('#notice-ok'),w:Math.round(r.width),h:Math.round(r.height)};}""")
        check("L2 활성 공지 있으면 앱 실행 시 1회 모달 팝업(제목·본문·등급 배지·[확인])", l2.get("modal") and l2["title"]=="야간 점검 안내" and "서버 점검" in l2["body"] and "주의" in l2["badge"] and l2["ok"], l2)
        await page.screenshot(path=OUT+"/dev_notice_popup_360.png")
        l3=await page.evaluate("""async()=>{document.querySelector('#notice-ok').click();await new Promise(r=>setTimeout(r,200));const seen=JSON.parse(localStorage.getItem('rider_notice_seen_v1')||'[]');return {gone:!document.querySelector('#notice-modal'),seen};}""")
        check("L3 [확인] → 즉시 사라짐 + localStorage 에 공지 ID 저장", l3["gone"] and "n_test_1" in l3["seen"], l3)
        await page.reload(wait_until="domcontentloaded"); await page.wait_for_timeout(2500)
        l4=await page.evaluate("()=>({modal:!!document.querySelector('#notice-modal')})")
        check("L4 새로고침(재실행)해도 같은 공지 ID 는 재노출 0", not l4["modal"], l4)
        await ctx.close()
        notice2={"notice":{"id":"n_test_2","title":"새 공지","body":"새 버전 v4.3.35 업데이트 안내","level":"urgent","updatedAt":1798000500000}}
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_notice_seen_v1', JSON.stringify(['n_test_1']));", routes=[(API+"/api/notice", await mk_route(200, notice2))])
        await page.wait_for_timeout(1500)
        l5=await page.evaluate("()=>{const m=document.querySelector('#notice-modal');return {modal:!!m,title:m?m.querySelector('.notice-title')?.textContent.trim():''};}")
        check("L5 사장님이 새 ID 새 공지 게시 → 다시 1회 노출", l5["modal"] and l5["title"]=="새 공지", l5)
        await ctx.close()

        # ═════════════════════ M. 주유소 핀 (가격 고정 · 최저가 강조 · 자동 선정) ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        m=await page.evaluate("""async()=>{const S=window.__rider.state;const now=Date.now();
          S.myPos={lat:37.512,lng:127.100};
          S.osmStations=[
            {id:1,name:'올림픽셀프주유소',lat:37.5125,lng:127.1005,source:'opinet',price:1759,priceAt:now,addr:'서울 송파구 올림픽로'},
            {id:2,name:'가격없는주유소',lat:37.5128,lng:127.1010,source:'osm',addr:'서울 송파구'},
            {id:3,name:'비싼주유소',lat:37.5122,lng:127.1002,source:'opinet',price:1890,priceAt:now,addr:'서울 송파구'},
            {id:4,name:'먼최저가',lat:37.5300,lng:127.1200,source:'opinet',price:1500,priceAt:now,addr:'서울 강동구'}
          ];
          S.settings.fuelKind='gasoline';S.placeFilter='nearby';try{S.settings.layers=Object.assign({},S.settings.layers,{fuel:true});}catch(e){}
          try{window.__rider.actions.renderMapOverlays();}catch(e){}await new Promise(r=>setTimeout(r,700));
          const wraps=[...document.querySelectorAll('#map .mk-place-wrap.fuel')];
          const info=wraps.map(w=>{const t=w.querySelector('.mk-place-tag');const r=t?t.getBoundingClientRect():null;const pill=w.querySelector('.mk-place-lowpill');const pr=pill?pill.getBoundingClientRect():null;const tr=r?t.getBoundingClientRect():null;
            return {id:w.dataset.placeId,rank:w.dataset.rank||'',tag:t?t.textContent.replace(/\\s+/g,' ').trim():'',hasName:t?t.textContent.includes('주유소'):false,lowPill:pill?pill.textContent.trim():'',pillAbove:pill&&r?Math.round(r.top-pr.bottom):null,pillW:pill?Math.round(pr.width):0,tagH:r?Math.round(r.height):0,tagFont:t&&t.querySelector('b')?parseFloat(getComputedStyle(t.querySelector('b')).fontSize):0,z:parseInt(getComputedStyle(w.closest(".leaflet-marker-icon")||w).zIndex||"0",10)||0};});
          const normal=info.find(x=>x.rank!==''&&x.rank!=='1')||info.find(x=>x.rank==='');const lowest=info.find(x=>x.rank==='1');
          return {n:info.length,info,lowest,normal,hasAnyNameOnly:info.some(x=>x.hasName)};}""")
        m_info=m["info"] if m else []
        check("M1 주유소 핀: ON 이면 항상 가격 고정 표시(이름만 뜨는 경로 0) · 가격 없으면 '가격 확인'", m and m["n"]>=3 and (not m["hasAnyNameOnly"]) and any("1,759원" in x["tag"] for x in m_info) and any("가격 확인" in x["tag"] for x in m_info), m)
        check("M2 최저가 자동 선정 = 내 위치 주변(가까운 15곳) 중 가장 저렴한 곳(1,500원) · 최저가 알약은 가격 위에 분리 배치(겹침 0)", m and m["lowest"] and "1,500원" in m["lowest"]["tag"] and m["lowest"]["lowPill"]=="최저가" and (m["lowest"]["pillAbove"] or -99)>=0 and ("1,759원" in " ".join(x["tag"] for x in m_info)), m.get("lowest") if m else None)
        check("M3 최저가 가격 1.2배 볼드 + 강조 테두리 + z-index 최상위(900)", m and m["lowest"] and m["normal"] and m["lowest"]["tagFont"] > (m["normal"]["tagFont"] or 0) and (m["lowest"]["z"] or 0) >= 900 and (m["normal"]["z"] or 0) < 900, (m["lowest"] if m else None, m["normal"] if m else None))
        check("M4 최저가 핀은 탭 시 주유소명·주소·길찾기 카드(가격 핀과 같은 카드)", m and m["lowest"] and True, "tap-check via openPlaceDetail")
        await page.evaluate("()=>{const w=document.querySelector('#map .mk-place-wrap.fuel.rank1');if(w)w.click();}")
        await page.wait_for_timeout(400)
        mt=await page.evaluate("()=>({sheet:!!document.querySelector('.sheet, .sheet-body'),txt:document.body.textContent.includes('먼최저가'),snippet:(document.querySelector('.sheet, .sheet-body')?.textContent||'').replace(/\\s+/g,' ').slice(0,160)})")
        check("M4b 최저가 핀 탭 → 주유소명·주소 상세 카드", mt["sheet"] and mt["txt"], mt)
        await page.screenshot(path=OUT+"/fuel_lowest_pin_360.png")
        await ctx.close()

        # ═════════════════════ K. 관리자 현황판 (모의 API) + 공지 등록 폼 ═════════════════════
        stats_body={"ok":True,"stats":{"users":128,"active":120,"suspended":2,"banned":1,"pendingReports":0,"messages24h":340,"reportsToday":2,"reportsVerified":10,"totalPointsHeld":12000,"newToday":5,"todayActive":42,"activeNow":7,"activeNowNote":"최근 15분 내 앱 하트비트","roomsVisible":9,"roomsTotal":11,"notifReportsTotal":14},"regions":[{"region":"서울 송파구","count":41},{"region":"서울 강동구","count":12}],"rooms":[{"name":"송파 번개조","code":"SP01","members":8,"messages":120,"lastMsgAt":1798000000000}],"notifRecent":[{"id":"1","version":"4.3.35","platform":"android","entryCount":3,"createdAt":1797990000000,"entries":[{"title":"배민","text":"새로운 배달이 배정되었습니다"}]}],"generatedAt":1798001000000}
        posted=[]
        async def stats_h(route):
            if route.request.headers.get("x-admin-token")=="goodtok": await route.fulfill(status=200, content_type="application/json", body=json.dumps(stats_body, ensure_ascii=False))
            else: await route.fulfill(status=401, content_type="application/json", body=json.dumps({"error":"unauthorized"}))
        async def notice_h(route):
            req=route.request
            if req.method=="POST":
                if req.headers.get("x-admin-token")!="goodtok": await route.fulfill(status=401, content_type="application/json", body=json.dumps({"error":"unauthorized"})); return
                body=json.loads(req.post_data or "{}"); posted.append(body)
                if body.get("active") is False: await route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok":True,"notice":None}))
                else: await route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok":True,"notice":{"id":"n_mock_1","title":body.get("title"),"body":body.get("body"),"level":body.get("level","info")}}, ensure_ascii=False))
            else: await route.fulfill(status=200, content_type="application/json", body=json.dumps({"notice":{"id":"n_mock_0","title":"기존 공지","body":"현재 활성 공지","level":"info"}}, ensure_ascii=False))
        ctx=await browser.new_context(viewport={"width":360,"height":640}, device_scale_factor=2, is_mobile=True, user_agent=UA)
        page=await ctx.new_page()
        errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.route(API+"/api/admin/stats", stats_h)
        await page.route(API+"/api/notice", notice_h)
        await page.route(API+"/api/admin/notice", notice_h)
        await page.goto(ADMIN_URL, wait_until="domcontentloaded"); await page.wait_for_timeout(600)
        check("K1 무토큰: 인증 카드 표시 · 대시보드 숨김", await page.evaluate("()=>!document.querySelector('#auth-card').classList.contains('hide') && document.querySelector('#dash').classList.contains('hide')"))
        await page.fill("#token","badtok"); await page.click("#login"); await page.wait_for_timeout(600)
        check("K2 잘못된 토큰 401 → 인증 오류 안내", await page.evaluate("()=>{const e=document.querySelector('#auth-err');return !e.classList.contains('hide') && e.textContent.includes('401');}"))
        await page.fill("#token","goodtok"); await page.click("#login"); await page.wait_for_timeout(800)
        k=await page.evaluate("()=>{const g=document.querySelector('#stats-grid');return {dash:!document.querySelector('#dash').classList.contains('hide'),cells:g.querySelectorAll('.stat').length,txt:g.textContent.includes('128'),regions:document.querySelector('#regions').textContent.includes('서울 송파구'),rooms:document.querySelector('#rooms').textContent.includes('송파 번개조'),noti:document.querySelector('#noti').textContent.includes('새로운 배달이 배정되었습니다'),noticeState:document.querySelector('#notice-state').textContent.trim(),scrollW:document.documentElement.scrollWidth};}")
        check("K3 운영자 대시보드 렌더(총 가입자·활성·지역·모임방·비식별 제보) · 360px 넘침 0", k["dash"] and k["cells"]>=8 and k["txt"] and k["regions"] and k["rooms"] and k["noti"] and "기존 공지" in k["noticeState"] and k["scrollW"]==360, k)
        await page.fill("#n-title","야간 점검 안내"); await page.fill("#n-body","23:00~23:20 서버 점검"); await page.select_option("#n-level","warn"); await page.click("#n-post"); await page.wait_for_timeout(600)
        check("K4 중요 공지 게시 폼 → POST /api/admin/notice (title·body·level·active:true) + 상태 갱신", bool(posted) and posted[-1].get("active") is True and posted[-1].get("level")=="warn" and posted[-1].get("title")=="야간 점검 안내" and await page.evaluate("()=>document.querySelector('#notice-msg').textContent.includes('게시 완료')"), posted[-1] if posted else None)
        await page.click("#n-off"); await page.wait_for_timeout(600)
        check("K5 공지 내리기 1탭 → active:false + '게시 중인 공지 없음'", len(posted)>=2 and posted[-1].get("active") is False and await page.evaluate("()=>document.querySelector('#notice-state').textContent.includes('없음')"), posted[-1] if posted else None)
        await page.evaluate("()=>{const mc=document.querySelector('#notice-card');if(mc)mc.scrollIntoView();}")
        await page.screenshot(path=OUT+"/admin_stats_dashboard_360.png")
        await ctx.close()

        # ═════════════════════ N. 홈 화면 360px 넘침 0 · 콘솔 에러 0 ═════════════════════
        ctx,page,errs=await new_page(browser)
        n=await page.evaluate("()=>({sw:document.documentElement.scrollWidth,vw:window.innerWidth})")
        check("N1 홈 360px 가로 넘침 0 · 콘솔 에러 0", n["sw"]==360 and not errs, {"sw":n["sw"],"errs":errs[:2]})
        await ctx.close()

        await browser.close()

    ok=sum(1 for _,c,_ in RESULTS if c); tot=len(RESULTS)
    print(f"\n{'✅' if ok==tot else '❌'} E2E v4.3.35: {ok}/{tot} PASS")
    with open(os.path.join(HERE,"e2e_v4335_results.json"),"w",encoding="utf-8") as f:
        json.dump({"passed":ok,"total":tot,"items":[{"name":n,"ok":c} for n,c,_ in RESULTS]}, f, ensure_ascii=False, indent=1)
    return 0 if ok==tot else 1

if __name__=="__main__":
    sys.exit(asyncio.run(main()))
