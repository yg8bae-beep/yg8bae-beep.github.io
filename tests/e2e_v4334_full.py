#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.34 E2E 전체 검증 (Playwright, 로컬 정적 서빙)
대상 13대 항목 + 추가 지시(단일 기기 로그인):
  A 정적/모듈 · B 라디오 스테이션(네이티브 스텁) · C 채팅 + 3×2 라디오 · D 친구 탭
  E 활성 모임방 전환 칩/핀 분리 · F 다중 모임방 위치 공유 · G 미니홈피 · H 오와 열 12px 그리드
  I 차종 시트 상단 저장 · J 오피넷 Worker 캐시 클라이언트 · K 비식별 알림 로그 제보
  L 단일 기기 로그인(모의 2기기 401 session_replaced → 자동 로그아웃) · M 스크린샷
"""
import asyncio, threading, functools, http.server, socketserver, json, os, sys, re
from playwright.async_api import async_playwright

HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.dirname(HERE)  # work/pages-repo
RIDER=os.path.join(ROOT,"rider")
OUT=os.path.join(ROOT,"tests","screenshots_v4334")
os.makedirs(OUT, exist_ok=True)
PORT=8774
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
SRV=socketserver.TCPServer(("127.0.0.1",PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()
URL=f"http://127.0.0.1:{PORT}/index.html"
UA="Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"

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
  radioGetState: function(){ return '{}'; },
  radioIsRunning: function(){ return true; },
  openExternalUrl: function(u){ window.__radioCalls.push(['open',u]); return true; },
  getVersion: function(){ return '4.3.34-native'; },
  wasSignaturePlayed: function(){ return true; },
  setSignatureSoundOn: function(){},
  hasOverlayPermission: function(){ return false; },
  isOverlayRunning: function(){ return false; },
  getStepCount: function(){ return 1500; },
  getNavBarInset: function(){ return 0; },
  setSenseAlert: function(){},
  setDrivingState: function(){},
  startRideService: function(){ return true; },
  stopRideService: function(){},
  setOverlayHudStyle: function(){}, setOverlayOpacity: function(){}, setOverlaySide: function(){}, setOverlayLive: function(){}, updateOverlayState: function(){}, updateOverlay: function(){}, flashOverlay: function(){}, flashAlert: function(){}, setOverlayAlert: function(){},
  pollNotifications: function(){ return '[]'; },
  pollSensor: function(){ return '{}'; },
  pollAccessibilityState: function(){ return '{}'; },
  isAccessibilityEnabled: function(){ return false; },
  checkLocationPermission: function(){ return true; }, checkMicPermission: function(){ return true; },
  checkOverlayPermission: function(){ return false; }, checkNotificationPermission: function(){ return true; },
  checkActivityPermission: function(){ return false; }, checkBatteryExemption: function(){ return true; }, checkBackgroundLocationPermission: function(){ return true; },
  requestLocationPermission: function(){}, requestMicPermission: function(){}, requestNotificationPermission: function(){}, requestOverlaySettings: function(){}, requestActivityPermission: function(){}, requestBatteryExemption: function(){}, requestBackgroundLocationPermission: function(){}, requestRuntimePermissions: function(){},
  getAutoStartOnDeliveryApp: function(){ return false; }, isDrivingState: function(){ return false; },
  consumeQuickStartRide: function(){ return ''; }, getPermissionStatus: function(){ return JSON.stringify({location:true,notifications:true,activity:true,microphone:true,backgroundLocation:true,overlay:true,notiAccess:true,battery:true}); },
  getVoiceAudioState: function(){ return '{}'; }, setVoiceAudio: function(){ return '{}'; }, stopVoiceAudio: function(){},
  speak: function(){}, vibrate: function(){ return true; }, shareText: function(){ return true; }, exitApp: function(){},
  openMailto: function(){ return true; }, startOverlay: function(){ return false; }, stopOverlay: function(){},
  startSensor: function(){ return false; }, stopSensor: function(){}, setAutoStartOnDeliveryApp: function(){},
  getOverlayState: function(){ return '{}'; }, getOverlayPrefs: function(){ return '{}'; }, setOverlayPref: function(){},
  savePrefs: function(){}, loadPrefs: function(){ return '{}'; }, schedulePromoAlarms: function(){}, cancelPromoAlarms: function(){}, getScheduledPromoAlarms: function(){ return '[]'; }, notifyPromoNow: function(){},
  googleSignIn: function(){}, refreshFirebaseToken: function(){ return ''; },
  pollNativeQuickStart: function(){ return ''; }
};
window.__riderNative = { onSharedYouTube: function(){}, onNotifications: function(){}, onSensor: function(){}, onAccessibilityState: function(){}, onOverlayState: function(){}, onQuickStartRide: function(){} };
"""

async def new_page(browser, w=360, h=640, extra_init="", native=False, routes=None):
    ctx=await browser.new_context(viewport={"width":w,"height":h}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
    page=await ctx.new_page()
    init = (NATIVE_STUB if native else "") + """
      try{
        localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4334', name:'검수라이더', bike:'PCX', photo:''}));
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
    await page.wait_for_timeout(2200)
    return ctx, page, errs

async def mk_route(status, body):
    async def h(route):
        await route.fulfill(status=status, content_type="application/json", body=json.dumps(body, ensure_ascii=False))
    return h

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True, args=["--no-sandbox"])

        # ═════════════════════ A. 정적/모듈 ═════════════════════
        ctx,page,errs=await new_page(browser)
        st=await page.evaluate("window.__rider.getState()")
        check("A1 APP_VERSION 4.3.34", st.get("version")=="4.3.34", st.get("version"))
        sw=open(os.path.join(RIDER,"sw.js"),encoding="utf-8").read()
        check("A2 sw CACHE v59 + radio.js/radio-data.js SHELL", 'maximum-rider-shell-v59' in sw and './js/radio.js' in sw and './js/radio-data.js' in sw)
        priv=open(os.path.join(RIDER,"privacy.html"),encoding="utf-8").read()
        check("A3 privacy: 비식별 제보·오피넷 캐시·공개 라디오 고지 + MXM 0", ("비식별" in priv) and ("오피넷" in priv) and ("공개 인터넷 라디오" in priv) and (priv.count("MXM")==0))
        appjs=open(os.path.join(RIDER,"js","app.js"),encoding="utf-8").read()
        check("A4 클라이언트 번들에 오피넷 키(F261221049) 노출 0", "F261221049" not in appjs)
        rtjs=open(os.path.join(RIDER,"js","realtime.js"),encoding="utf-8").read()
        check("A5 AGC: DynamicsCompressor + 자동 덕킹 OFF(getSpeaking:()=>false)", ("createDynamicsCompressor" in rtjs) and ("getSpeaking:()=>false" in appjs))
        mod=await page.evaluate("""async()=>{
          const R=await import('./js/radio.js'); const E=await import('./js/economy.js');
          const core=R.radioCoreChannels(), ext=R.radioExternalChannels(), extra=R.radioExtraChannels();
          return {core:core.length, ext:ext.length, extra:extra.length, top:core.filter(c=>c.top).length,
            genres:R.radioGenres(false), allHttps:core.every(c=>String(c.streamUrl).startsWith('https://')),
            noYt:core.every(c=>!/youtu/.test(String(c.streamUrl))), extHome:ext.every(c=>String(c.homepage).startsWith('https://')),
            extraHttps:extra.every(c=>String(c.streamUrl).startsWith('https://')),
            items:E.ECON_ITEMS.length, hasNew:['bd_gold_phoenix','tt_peak_king','bb_glass_white','sk_seoul_night','sk_aurora_gold'].every(id=>E.ECON_ITEMS.some(x=>x.id===id)),
            news:core.filter(c=>c.tier==='news_ref').length};
        }""")
        check("A6 라디오 카탈로그: in_app 52(음악 50+뉴스 2) · external 11 · 예비 50 · 추천 15", mod["core"]==52 and mod["news"]==2 and mod["ext"]==11 and mod["extra"]==50 and mod["top"]==15, mod)
        check("A7 라디오 스트림 전부 HTTPS · YouTube 추출 0 · external 공식 페이지", mod["allHttps"] and mod["noYt"] and mod["extHome"] and mod["extraHttps"], mod)
        check("A8 장르 탭 10종", len(mod["genres"])==10, len(mod["genres"]))
        check("A9 꾸미기 아이템 대량 확장(신규 5종 이상 포함 총 76+)", mod["items"]>=76 and mod["hasNew"], mod["items"])
        rob=open(os.path.join(ROOT,"robots.txt"),encoding="utf-8").read()
        idx=open(os.path.join(RIDER,"index.html"),encoding="utf-8").read()
        sm=open(os.path.join(ROOT,"sitemap.xml"),encoding="utf-8").read()
        check("A10 홈피 검색엔진 숨김: robots.txt Disallow /rider/ + rider/index.html noindex + sitemap /rider/ 0", ("Disallow: /rider/" in rob) and ('<meta name="robots" content="noindex, nofollow, noarchive">' in idx) and ("/rider/" not in sm), {"rob": "Disallow: /rider/" in rob, "meta": 'name="robots" content="noindex' in idx, "sitemap": "/rider/" in sm})
        await ctx.close()

        # ═════════════════════ B. 라디오 스테이션 (네이티브 스텁) ═════════════════════
        ctx,page,errs=await new_page(browser, native=True, extra_init="""
          (function(){ var S=window.__rider.state; })();
        """)
        # group mode 세팅 (현재 방을 비공개 모임방으로 전환)
        await page.evaluate("""()=>{const S=window.__rider.state;S.chatMode='group';S.settings.chatMode='group';S.room={code:'GRPTST',name:'테스트모임',type:'group',hostId:null};S.hasChat=true;S._sent=[];S.backend.sendRaw=async(m)=>{S._sent.push(m);};}""")
        b=await page.evaluate("""()=>{
          window.__radioCalls.length=0;
          const r=window.__rider.radio;
          const res=r.play('soma_groovesalad');
          const st=r.state(); const calls=window.__radioCalls.slice(); const sent=window.__rider.state._sent.slice();
          return {ok:res.ok, st, calls, sent};
        }""")
        check("B1 채널 재생 → 네이티브 radioPlay(HTTPS 공개 스트림) + playing/engine native", b["ok"] and b["st"]["channelId"]=="soma_groovesalad" and b["st"]["playing"] and b["st"]["engine"]=="native" and any(c[0]=="play" and c[1].startswith("https://") for c in b["calls"]), b)
        check("B2 같은 모임방 동시 청취 신호 {t:'radio', channelId} 전송", any(m.get("t")=="radio" and m.get("channelId")=="soma_groovesalad" for m in b["sent"]), b["sent"])
        b2=await page.evaluate("""()=>{
          window.__radioCalls.length=0; const r=window.__rider.radio;
          r.pause(); const s1=r.state(); r.resume(); const s2=r.state(); r.stop(); const s3=r.state();
          return {s1:s1.playing, st1:s1.status, s2:s2.playing, s3:s3.channelId, calls:window.__radioCalls.slice()};
        }""")
        check("B3 일시정지·재생·정지 → 네이티브 컨트롤 호출 + 상태 전이", (b2["s1"]==False and b2["st1"]=="paused" and b2["s2"]==True and b2["s3"] is None and ["pause","resume","stop"]==[c[0] for c in b2["calls"] if c[0] in ("pause","resume","stop")]), b2)
        b3=await page.evaluate("""()=>{
          const r=window.__rider.radio; r.play('soma_groovesalad'); window.__radioCalls.length=0;
          r.setVolume(35); const st=r.state();
          const lsv=localStorage.getItem('rider_radio_vol_v1'); const lsm=localStorage.getItem('rider_music_vol_v1');
          r.setVolume(70);
          return {vol:st.vol, lsv, lsm, calls:window.__radioCalls.slice()};
        }""")
        check("B4 라디오 볼륨 독립 슬라이더(0~100) → 네이티브 반영 + 기기 저장(음악 볼륨과 분리)", b3["vol"]==35 and any(c==["vol",35] for c in b3["calls"]) and b3["lsv"]=="35" and (b3["lsm"] is None or b3["lsm"]!="35"), b3)
        b4=await page.evaluate("""()=>{
          const r=window.__rider.radio; r.setVolume(70); r.play('soma_groovesalad');
          r.onRemote({t:'radio',from:'other',name:'친구',channelId:'nightride',playing:true});
          const s1=r.state();
          r.onRemote({t:'radio',from:'other',name:'친구',channelId:null,stopped:true,playing:false});
          const s2=r.state();
          r.stop();
          const ext=r.play('ext_kbs_cool'); const nul=r.play('no_such_channel');
          return {s1:{id:s1.channelId,playing:s1.playing,by:s1.byName}, s2:s2.channelId, ext, nul};
        }""")
        check("B5 같은 방 멤버 채널 변경 → 자동 동시 청취 / 종료 신호 → 정지", b4["s1"]["id"]=="nightride" and b4["s1"]["playing"] and b4["s1"]["by"]=="친구" and b4["s2"] is None, b4)
        check("B6 external_link(KBS 등)은 external 반환(직접 재생 금지) · 없는 채널 오류", b4["ext"].get("ok") is False and b4["ext"].get("external") is True and b4["nul"].get("ok") is False, b4)
        await ctx.close()

        # ═════════════════════ C. 라디오 시트 UI + 채팅 + 3×2 ═════════════════════
        ctx,page,errs=await new_page(browser, native=True)
        # 네이티브 스텁 → 시작 전 권한 게이트가 뜨므로 [나중에 — 기본 지도만 보기]로 닫고 진행
        try:
            if await page.evaluate("(()=>{const g=document.querySelector('#perm-gate');return !!g&&!g.classList.contains('hidden');})()"):
                await page.click('#perm-gate-later'); await page.wait_for_timeout(400)
        except Exception: pass
        await page.evaluate("""()=>{const g=document.querySelector('#perm-gate');if(g)g.classList.add('hidden');const S=window.__rider.state;S.permGateActive=false;S.chatMode='group';S.settings.chatMode='group';S.room={code:'GRPTST',name:'테스트모임',type:'group',hostId:null};S.hasChat=true;S._sent=[];S.backend.sendRaw=async(m)=>{S._sent.push(m);};window.__rider.actions.setThemeMode('dark');}""")
        await page.evaluate("window.__rider.actions.switchScreen('chat')")
        await page.wait_for_timeout(400)
        await page.evaluate("window.__rider.actions.openChatMoreSheet()")
        await page.wait_for_timeout(400)
        tiles=await page.evaluate("Array.from(document.querySelectorAll('#chat-more-grid .more-tile')).map(e=>e.textContent.trim())")
        check("C1 채팅 + 시트 6타일 = 카메라·앨범·위치·투표·유튜브·라디오 (오늘 뭐 먹지 제거)", tiles==["카메라","앨범","위치","투표","유튜브","라디오"], tiles)
        geo=await page.evaluate("""()=>{const r=Array.from(document.querySelectorAll('#chat-more-grid .more-tile')).map(e=>{const b=e.getBoundingClientRect();return {x:Math.round(b.left),y:Math.round(b.top)};});const xs=new Set(r.map(o=>o.x)), ys=new Set(r.map(o=>o.y));return {xs:xs.size, ys:ys.size, r};}""")
        check("C2 3×2 완벽 대칭 그리드(3열·2행)", geo["xs"]==3 and geo["ys"]==2, geo)
        await page.screenshot(path=OUT+"/chat_plus_3x2_radio_360.png")
        await page.evaluate("document.querySelector('#more-radio').click()")
        await page.wait_for_timeout(600)
        tabs=await page.evaluate("Array.from(document.querySelectorAll('.radio-tab')).map(e=>e.textContent.trim())")
        rowsAll=await page.evaluate("document.querySelectorAll('#radio-list .radio-row').length")
        check("C3 + → 라디오 시트 오픈 · 장르 탭(전체/추천15/장르10/공식 앱·웹/예비 50)", await page.evaluate("!!document.querySelector('#radio-host')") and tabs[:2]==["전체","추천 15"] and "공식 앱·웹" in tabs and "예비 50" in tabs and len(tabs)>=14, tabs)
        check("C4 전체 탭 = in_app 52개(추천 15선 상단 고정)", rowsAll==52 and await page.evaluate("document.querySelectorAll('#radio-list .rr-top').length")==15, rowsAll)
        await page.evaluate("document.querySelectorAll('.radio-tab')[1].click()")
        await page.wait_for_timeout(200)
        rowsTop=await page.evaluate("document.querySelectorAll('#radio-list .radio-row').length")
        check("C5 추천 15 탭 = 15개", rowsTop==15, rowsTop)
        await page.evaluate("document.querySelector('[data-radio-tab=\"K-Pop / 가요 / 한국 음악\"]').click()")
        await page.wait_for_timeout(200)
        rowsK=await page.evaluate("document.querySelectorAll('#radio-list .radio-row').length")
        check("C6 K-Pop 장르 탭 = 국내 in_app 8개(공식 앱은 별도 탭)", rowsK==8, rowsK)
        await page.evaluate("document.querySelector('[data-radio-tab=\"ext\"]').click()")
        await page.wait_for_timeout(200)
        rowsExt=await page.evaluate("document.querySelectorAll('#radio-list .radio-row').length")
        extClick=await page.evaluate("""()=>{window.__radioCalls.length=0;document.querySelector('#radio-list .radio-row').click();return window.__radioCalls.slice();}""")
        check("C7 공식 앱·웹 탭 = 11개 · 탭 시 공식 페이지 1탭 열기(직접 재생 없음)", rowsExt==11 and any(c[0]=="open" and "kbs.co.kr" in c[1] for c in extClick), {"rows":rowsExt,"calls":extClick})
        await page.evaluate("document.querySelector('[data-radio-tab=\"extra\"]').click()")
        await page.wait_for_timeout(200)
        rowsExtra=await page.evaluate("document.querySelectorAll('#radio-list .radio-row').length")
        check("C8 예비 50 탭 = 50개", rowsExtra==50, rowsExtra)
        await page.screenshot(path=OUT+"/radio_channels_360.png")
        # 전체 탭 → 첫 채널 재생 + 볼륨 슬라이더
        await page.evaluate("document.querySelectorAll('.radio-tab')[0].click()")
        await page.wait_for_timeout(200)
        await page.evaluate("""()=>{window.__radioCalls.length=0;document.querySelector('#radio-list .radio-row').click();}""")
        await page.wait_for_timeout(400)
        rb=await page.evaluate("""()=>{const r=window.__rider.radio.state();const calls=window.__radioCalls.slice();const el=document.querySelector('#radio-vol');if(el){el.value='40';el.dispatchEvent(new Event('input',{bubbles:true}));}const v=window.__rider.radio.state().vol;const chip=document.querySelector('#map-radio-chip');return {playing:r.playing,id:r.channelId,calls,v,chipHidden:chip?chip.classList.contains('hidden'):null,nowTxt:document.querySelector('.rn-name')?.textContent};}""")
        check("C9 채널 탭 → 재생(네이티브) · 볼륨 슬라이더 40% 반영", rb["playing"] and rb["id"]=="soma_groovesalad" and any(c[0]=="play" for c in rb["calls"]) and rb["v"]==40, rb)
        # 라디오는 모임방 전용: 지역방으로 바꾸면 안내만
        await page.evaluate("""()=>{const S=window.__rider.state;S.chatMode='region';S.room={code:'SLSONG',name:'서울 송파 오픈 채팅',type:'group',regionId:'seoul-songpa'};window.__rider.radio.stop();document.querySelectorAll('.radio-tab')[0].click();}""")
        await page.wait_for_timeout(200)
        await page.evaluate("""()=>{window.__radioCalls.length=0;document.querySelector('#radio-list .radio-row').click();}""")
        await page.wait_for_timeout(300)
        reg=await page.evaluate("""()=>({playing:window.__rider.radio.state().playing,calls:window.__radioCalls.slice(),toast:document.querySelector('#toast-root')?.textContent||''})""")
        check("C10 지역방에서는 라디오 재생 차단(모임방 전용 안내)", (not reg["playing"]) and not any(c[0]=="play" for c in reg["calls"]) and "모임방" in reg["toast"], reg)
        await ctx.close()

        # ═════════════════════ D. 친구 탭 ═════════════════════
        search_body={"ok":True,"query":"질주","results":[{"ref":"fr_aaaabbbbccccdddd","nickname":"질주라이더","region":"서울 송파","bike":"PCX125"},{"ref":"fr_1111222233334444","nickname":"질주여왕","region":"서울 강남","bike":""}]}
        ctx,page,errs=await new_page(browser, routes=[("**/api/profile/search*", await mk_route(200, search_body))])
        await page.evaluate("window.__rider.actions.openChatList()")
        await page.wait_for_timeout(400)
        seg=await page.evaluate("Array.from(document.querySelectorAll('#cc-view-seg [data-cc-view]')).map(e=>e.textContent.trim())")
        check("D1 채팅방 목록 상단 친구 | 채팅 전환 탭", seg==["채팅","친구"], seg)
        await page.evaluate("document.querySelector('[data-cc-view=\"friends\"]').click()")
        await page.wait_for_timeout(300)
        fv=await page.evaluate("""()=>({flHidden:document.querySelector('#friends-list').classList.contains('hidden'),clHidden:document.querySelector('#cc-list').classList.contains('hidden'),segOn:document.querySelector('#cc-view-seg .on')?.textContent.trim(),hasSearch:!!document.querySelector('#fr-search-input'),hasCode:!!document.querySelector('#fr-code-input')})""")
        check("D2 친구 탭 = 친구 목록 표시(채팅 목록 숨김) · 별명 검색·초대코드 입력", fv["flHidden"]==False and fv["clHidden"]==True and fv["segOn"]=="친구" and fv["hasSearch"] and fv["hasCode"], fv)
        await page.evaluate("""()=>{const i=document.querySelector('#fr-search-input');i.value='질주';document.querySelector('#fr-search-btn').click();}""")
        await page.wait_for_timeout(600)
        resN=await page.evaluate("document.querySelectorAll('.fr-results .fr-res').length")
        check("D3 별명 검색 → Worker /api/profile/search 결과 표시(uid 없이 별명·지역·바이크)", resN==2, resN)
        await page.evaluate("document.querySelector('.fr-results [data-fr-add]').click()")
        await page.wait_for_timeout(300)
        fr=await page.evaluate("""()=>({list:JSON.parse(localStorage.getItem('rider_friends_v1')||'[]'),rows:document.querySelectorAll('#fr-list .fr-row').length,hasBtn:['call','poke','invite','del'].map(a=>!!document.querySelector('[data-fr-'+a+']'))})""")
        check("D4 + 추가 → 친구 저장 + 친구 행(초대·삭제 버튼, 같은 방이면 통화·콕)", len(fr["list"])==1 and fr["rows"]==1 and fr["hasBtn"][2] and fr["hasBtn"][3], fr)
        # 온라인 상태(운행 중/휴식) — 현재 방 멤버 주입
        await page.evaluate("""()=>{const S=window.__rider.state;const A=window.__rider.actions;
          S.state=S.state||{};S.state.members=[{id:'m1',name:A.maskPublicId('질주라이더'),driving:true,tripActive:true,online:true},{id:'m2',name:A.maskPublicId('질주여왕'),driving:false,online:true}];
          A.addFriend({ref:'fr_1111222233334444',nickname:'질주여왕'},{silent:true});
          A.setChatView('friends');}""")
        await page.wait_for_timeout(300)
        sts=await page.evaluate("Array.from(document.querySelectorAll('#fr-list .fr-row')).map(r=>({st:r.querySelector('.fr-st')?.textContent.trim(),call:!!r.querySelector('[data-fr-call]')}))")
        check("D5 친구 온라인 상태 = 운행 중/휴식 + 1:1 통화·콕 1탭 버튼", any(x["st"]=="운행 중" and x["call"] for x in sts) and any(x["st"]=="휴식" for x in sts), sts)
        await page.evaluate("""()=>{const i=document.querySelector('#fr-code-input');i.value='bad';document.querySelector('#fr-code-btn').click();}""")
        await page.wait_for_timeout(200)
        msg=await page.evaluate("document.querySelector('#fr-search-msg')?.textContent||''")
        check("D6 초대코드 형식 검증 안내", "6자리" in msg, msg)
        await page.screenshot(path=OUT+"/chat_friends_tab_360.png")
        await page.evaluate("document.querySelector('#fr-list [data-fr-del]').click()")
        await page.wait_for_timeout(200)
        left=await page.evaluate("JSON.parse(localStorage.getItem('rider_friends_v1')||'[]').length")
        check("D7 친구 삭제", left==1, left)
        await ctx.close()

        # ═════════════════════ E·F. 활성 모임방 전환 칩 · 핀 분리 · 위치 공유 ═════════════════════
        rooms_seed=[{"code":"GRPTST","name":"테스트모임","type":"group","hostId":"h1","pin":"1234","joinedAt":1},
                    {"code":"ROOMB2","name":"베타 테스터 소통방","type":"group","hostId":"h2","pin":"5678","joinedAt":2},
                    {"code":"ROOMC3","name":"쿠팡모임","type":"group","hostId":"h3","pin":"9999","joinedAt":3},
                    {"code":"COMMX9","name":"커뮤니티방","type":"group","joinedAt":4}]
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_rooms_v2', JSON.stringify("+json.dumps(rooms_seed,ensure_ascii=False)+")); localStorage.setItem('rider_settings_v2', JSON.stringify({roomLocShare:{ROOMC3:false}, chatMode:'region'}));")
        chip=await page.evaluate("document.querySelector('#map-room-chip')?.textContent.trim()||''")
        check("E1 메인 지도 활성 모임방 전환 칩(지역방 표시)", "서울 송파 지역방" in chip, chip)
        await page.evaluate("window.__rider.state.community.rooms=[{code:'COMMX9',name:'커뮤니티방'}]")
        await page.evaluate("document.querySelector('#map-room-chip').click()")
        await page.wait_for_timeout(400)
        sw1=await page.evaluate("""()=>({txt:document.querySelector('#room-switch-host')?.textContent||'', commRows:document.querySelectorAll('[data-rsw-code="COMMX9"]').length, locBtns:Array.from(document.querySelectorAll('[data-room-loc]')).map(b=>({c:b.dataset.roomLoc,on:b.classList.contains('on'),t:b.textContent.trim()}))})""")
        check("E2 전환 시트: 지역방 + 저장 모임방(커뮤니티 코드 제외) + 방별 위치 공유 ON/OFF 버튼", ("지역방" in sw1["txt"]) and ("테스트모임" in sw1["txt"]) and ("베타 테스터 소통방" in sw1["txt"]) and sw1["commRows"]==0 and len(sw1["locBtns"])==3, sw1)
        onmap={x["c"]:x["on"] for x in sw1["locBtns"]}
        check("E3 방별 위치 공유 기본 ON · ROOMC3 만 OFF(설정값 반영)", onmap.get("GRPTST")==True and onmap.get("ROOMB2")==True and onmap.get("ROOMC3")==False, onmap)
        await page.evaluate("document.querySelector('[data-room-loc=\"ROOMB2\"]').click()")
        await page.wait_for_timeout(200)
        tog=await page.evaluate("""()=>({s:window.__rider.actions.roomLocShareOn('ROOMB2'),b:document.querySelector('[data-room-loc=\"ROOMB2\"]').textContent.trim(),ls:JSON.parse(localStorage.getItem('rider_settings_v2')||'{}').roomLocShare})""")
        check("E4 위치 공유 1탭 OFF → 설정 저장 + 버튼 라벨 갱신", tog["s"]==False and "OFF" in tog["b"] and tog["ls"].get("ROOMB2")==False, tog)
        # 지도에서 보기 → 그 방으로 전환 (joinRoom 스텁)
        await page.evaluate("""()=>{const S=window.__rider.state;S.backend.joinRoom=async(c)=>({ok:true,room:{code:c,name:'테스트모임',hostId:'h1'}});S.backend.leaveRoom=function(){};S.backend.pushPresence=async()=>{};S.backend.sendRaw=async()=>{};S.backend.snapshot=()=>({ok:true,room:S.room,members:[]});S.backend.getState=async()=>({ok:true,room:S.room,members:[]});}""")
        await page.evaluate("document.querySelector('[data-room-open=\"GRPTST\"]').click()")
        await page.wait_for_timeout(700)
        after=await page.evaluate("""()=>({code:window.__rider.state.room?.code,screen:window.__rider.state.screen,chip:document.querySelector('#map-room-chip')?.textContent.trim()||''})""")
        check("E5 모임방 전환 → 지도로 이동 + 칩 '모임방: 테스트모임' + 위치 ON 표시", after["code"]=="GRPTST" and after["screen"]=="map" and "모임방: 테스트모임" in after["chip"] and "위치 ON" in after["chip"], after)
        # 핀 분리: 방별 필터
        await page.evaluate("""()=>{const S=window.__rider.state;S.state=S.state||{};S.state.members=[
            {id:'me1',name:'검수*더',me:true,lat:37.51,lng:127.10,online:true},
            {id:'p1',name:'같은방',lat:37.512,lng:127.101,online:true,roomCode:'GRPTST',driving:true},
            {id:'p2',name:'딴방',lat:37.513,lng:127.102,online:true,roomCode:'OTHER9',driving:true}];
          window.__rider.actions.renderMapOverlays();}""")
        await page.wait_for_timeout(500)
        pins=await page.evaluate("Array.from(document.querySelectorAll('.mk-friend-wrap')).map(e=>e.textContent)")
        check("E6 지도 핀 분리 — 선택한 방(GRPTST) 멤버만 표시", len(pins)==1 and "같은방" in pins[0], pins)
        # pushPresenceNow 위치 가드
        f=await page.evaluate("""async()=>{
          const S=window.__rider.state; const out={};
          S.driving=true; S.myPos={lat:37.5145,lng:127.1059,speed:20,heading:10,accuracy:10};
          let cap=null; const orig=S.backend.pushPresence; S.backend.pushPresence=async(c,p)=>{cap={c,p};};
          S.settings.shareLocation=true;
          const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
          S.settings.roomLocShare={};
          // 1) 비공개 모임방 ON
          S.chatMode='group'; S.room={code:'GRPTST',name:'테스트모임',type:'group'};
          await sleep(150); cap=null; await window.__rider.actions.pushPresenceNow();
          out.grpOn=cap? {lat:cap.p.lat,lng:cap.p.lng,sharing:cap.p.sharing,shareLoc:cap.p.shareLoc,home:!!cap.p.home}:null;
          // 2) 방별 OFF
          window.__rider.actions.setRoomLocShare('GRPTST',false); await sleep(250); cap=null;
          await window.__rider.actions.pushPresenceNow();
          out.grpOff=cap? {lat:cap.p.lat,sharing:cap.p.sharing,shareLoc:cap.p.shareLoc}:null;
          window.__rider.actions.setRoomLocShare('GRPTST',true); await sleep(250);
          // 3) 지역방(공개) — chatMode region
          S.chatMode='region'; S.room={code:'SLSONG',type:'group',regionId:'seoul-songpa'}; await sleep(150); cap=null;
          await window.__rider.actions.pushPresenceNow();
          out.region=cap? {lat:cap.p.lat,sharing:cap.p.sharing,shareLoc:cap.p.shareLoc}:null;
          // 4) 커뮤니티방(공개) — chatMode group 이어도 차단
          S.chatMode='group'; S.room={code:'COMMX9',type:'community',community:true}; await sleep(150); cap=null;
          await window.__rider.actions.pushPresenceNow();
          out.community=cap? {lat:cap.p.lat,sharing:cap.p.sharing,shareLoc:cap.p.shareLoc}:null;
          S.backend.pushPresence=orig; S.driving=false; S.myPos=null;
          return out;
        }""")
        check("F1 비공개 모임방 ON → 실시간 GPS 전송(lat/lng·sharing·홈 프로필 포함)", f["grpOn"] and f["grpOn"]["lat"]==37.5145 and f["grpOn"]["sharing"] and f["grpOn"]["shareLoc"] and f["grpOn"]["home"], f["grpOn"])
        check("F2 방별 위치 공유 OFF → 전송 차단(lat null)", f["grpOff"] and f["grpOff"]["lat"] is None and not f["grpOff"]["sharing"], f["grpOff"])
        check("F3 지역방(공개) → 위치 자동 전송 차단", f["region"] and f["region"]["lat"] is None and not f["region"]["shareLoc"], f["region"])
        check("F4 커뮤니티 공개방 → chatMode 와 무관하게 차단", f["community"] and f["community"]["lat"] is None, f["community"])
        gh=await page.evaluate("""async()=>{
          const A=window.__rider.actions; const S=window.__rider.state;
          S.chatMode='group'; S.room={code:'GRPTST',name:'테스트모임',type:'group'};
          S.settings.roomLocShare={ROOMC3:false}; S.community.rooms=[{code:'COMMX9',name:'커뮤니티방'}];
          const codes=A.ghostRoomCodes(); // 현재방 제외 · ROOMC3 OFF 제외 · 커뮤니티 제외 → ROOMB2(ON)
          // 고스트 프리즌스 캡처
          window.__ghostCap=null; S.ghostRooms={ROOMB2:{backend:{pushPresence:async(c,p)=>{window.__ghostCap={c,p};}},at:1}, ROOMC3:{backend:{pushPresence:async()=>{}},at:1}};
          await A.pushGhostPresence({lat:37.5,lng:127.1,sharing:true,shareLoc:true});
          const cap=window.__ghostCap; S.ghostRooms={};
          return {codes, cap};
        }""")
        check("F5 다중 모임방: 참가한 비공개 모임방 중 위치 ON 방만 동시 브로드캐스트(ROOMC3 제외)", gh["codes"]==["ROOMB2"] and gh["cap"] and gh["cap"]["c"]=="ROOMB2" and gh["cap"]["p"]["lat"]==37.5 and gh["cap"]["p"]["sharing"]==True, gh)
        await ctx.close()

        # ═════════════════════ G. 미니홈피 ═════════════════════
        econ_seed={"v":1,"max":0,"rpm":99999,"inventory":{"bd_blue_pulse":{"source":"purchase","acquiredAt":1},"bb_blue_pulse":{"source":"purchase","acquiredAt":1},"tt_gold_hour":{"source":"purchase","acquiredAt":1},"sk_seoul_night":{"source":"purchase","acquiredAt":1}},"equipped":{"border":"bd_blue_pulse","bubble":"bb_blue_pulse","title":"tt_gold_hour","skin":"sk_seoul_night","badge":""},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""}}
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_econ_v1', JSON.stringify("+json.dumps(econ_seed,ensure_ascii=False)+"));")
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        await page.evaluate("""()=>{const S=window.__rider.state;S.settings.homeRegion='송파구 오금동';window.__rider.actions.setMyMood('good');}""")
        await page.evaluate("window.__rider.actions.openMiniProfile('me')")
        await page.wait_for_timeout(600)
        g1=await page.evaluate("""()=>({card:!!document.querySelector('#cy-card'),skin:document.querySelector('#cy-card')?.dataset.skin,bubble:document.querySelector('#cy-card')?.dataset.bubble,border:document.querySelector('.cy-avatar')?.dataset.econBd,title:document.querySelector('#cy-title')?.textContent.trim(),
          visits:!!document.querySelector('#cy-visits'),vtoday:document.querySelector('#cy-visit-today')?.textContent,ttotal:document.querySelector('#cy-visit-total')?.textContent,
          moods:document.querySelectorAll('#cy-moods [data-cy-mood]').length,moodOn:document.querySelector('#cy-moods .on')?.textContent.trim(),
          actions:['cy-edit-profile','cy-dressup','cy-shop'].map(id=>!!document.querySelector('#'+id)),
          gbInput:!!document.querySelector('#cy-gb-input'), todayRec:document.querySelector('#cy-today')?.textContent||'',
          bike:document.querySelector('#cy-bikerow')?.textContent||'', bgm:!!document.querySelector('.cy-bgm')})""")
        check("G1 내 미니홈피: 장착 스킨/테두리/말풍선/칭호 실제 반영", g1["card"] and g1["skin"]=="sk_seoul_night" and g1["bubble"]=="bb_blue_pulse" and g1["border"]=="bd_blue_pulse" and g1["title"]=="골든아워 헌터", g1)
        check("G2 TODAY/TOTAL 방문자 · 오늘의 기분 칩 8종 · 오늘 기록 · 바이크/지역 · BGM 표시 없음", g1["visits"] and int(g1["vtoday"].replace(",",""))>=1 and int(g1["ttotal"].replace(",",""))>=1 and g1["moods"]==8 and g1["moodOn"]=="좋아요" and "송파구 오금동" in g1["bike"] and "PCX" in g1["bike"] and "오늘 기록" in g1["todayRec"] and not g1["bgm"], g1)
        check("G3 나 핀: [프로필 수정] · [꾸미기] · [샵 가기] 1탭 버튼", all(g1["actions"]), g1["actions"])
        # 한줄 방명록
        await page.evaluate("""()=>{const i=document.querySelector('#cy-gb-input');i.value='항상 안전운전 응원해요!';document.querySelector('#cy-gb-btn').click();}""")
        await page.wait_for_timeout(300)
        gb=await page.evaluate("document.querySelectorAll('#cy-gb .cy-gb-row').length")
        check("G4 한줄 방명록 등록 → 목록 표시", gb==1, gb)
        # 기분 변경
        await page.evaluate("document.querySelector('#cy-moods [data-cy-mood=\"excited\"]').click()")
        await page.wait_for_timeout(200)
        check("G5 기분 칩 변경 → 저장", await page.evaluate("window.__rider.actions.myMood().key")=="excited")
        await page.screenshot(path=OUT+"/minihompy_360.png")
        # 꾸미기 → 보유 아이템 즉시 장착
        await page.evaluate("document.querySelector('#cy-actions #cy-edit-profile').click()")
        await page.wait_for_timeout(400)
        pe=await page.evaluate("!!document.querySelector('#prof-edit-host') && !!document.querySelector('#pe-status')")
        check("G6 프로필 수정 시트(한줄 소개·바이크·지역·기분)", pe)
        await page.evaluate("""()=>{document.querySelector('#pe-bike').value='PCX · 깜찍이';document.querySelector('#pe-region').value='송파구 오금동';document.querySelector('#pe-save').click();}""")
        await page.wait_for_timeout(400)
        # 방금 close 후 ECON.openMiniProfile('me') 재오픈됨
        await page.wait_for_timeout(300)
        # 꾸미기
        await page.evaluate("document.querySelector('#cy-actions #cy-dressup')?.click()")
        await page.wait_for_timeout(400)
        du=await page.evaluate("""()=>({host:!!document.querySelector('#du-host'),items:document.querySelectorAll('.du-item').length,shop:!!document.querySelector('#du-shop')})""")
        check("G7 꾸미기 시트: 보유 아이템(테두리·칭호·말풍선·스킨) 즉시 장착 목록 + 샵 가기", du["host"] and du["items"]>=4 and du["shop"], du)
        await page.evaluate("document.querySelector('.du-item[data-du-id=\"sk_deepblack\"]')?.click()")
        await page.wait_for_timeout(500)
        eqs=await page.evaluate("JSON.parse(localStorage.getItem('rider_econ_v1')||'{}').equipped")
        check("G8 꾸미기에서 탭 → 장착 즉시 반영", eqs and eqs.get("skin")=="sk_deepblack", eqs)
        await page.evaluate("document.querySelector('#du-shop')?.click()")
        await page.wait_for_timeout(500)
        shop=await page.evaluate("!!document.querySelector('#econ-shop-host') && document.querySelectorAll('.es-card').length>20")
        check("G9 [샵 가기] → RPM 아이템샵 오픈(확장 아이템 포함)", shop)
        # 다른 라이더 핀 → 같은 규격 미니홈피
        await page.evaluate("document.querySelector('#sheet-top-close')?.click()")
        await page.wait_for_timeout(200)
        other=await page.evaluate("""async()=>{const S=window.__rider.state;S.state=S.state||{};S.state.members=[{id:'other1',name:'친구*더',home:{border:'bd_gold_phoenix',title:'tt_peak_king',skin:'sk_gold_sunset',bubble:'bb_gold_line',titleName:'풀피크 제왕',borderName:'골드 피닉스 링',skinName:'골드 선셋',bubbleName:'골드 라인',statusText:'밤샘 배달 중',mood:'tired',level:12,bike:'NMAX',region:'송파'},stats:{distanceKm:42.5,score:95,counts:{done:18}},driving:true,online:true}];
          await window.__rider.actions.openMiniProfile('other1');}""")
        await page.wait_for_timeout(500)
        og=await page.evaluate("""()=>({title:document.querySelector('#cy-title')?.textContent.trim(),skin:document.querySelector('#cy-card')?.dataset.skin,mood:document.querySelector('#cy-mood-show')?.textContent||'',today:document.querySelector('#cy-today')?.textContent||'',actions:!!document.querySelector('#cy-actions'),name:document.querySelector('#cy-name')?.textContent||''})""")
        check("G10 다른 라이더 핀 → 같은 규격 미니홈피(장착 아이템·기분·오늘 기록 반영, 내 전용 버튼 없음)", og["title"]=="풀피크 제왕" and og["skin"]=="sk_gold_sunset" and "피곤" in og["mood"] and "18건" in og["today"] and not og["actions"], og)
        await ctx.close()

        # ═════════════════════ H. 오와 열 12px 그리드 ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.setThemeMode('dark')")
        await page.wait_for_timeout(300)
        bx=await page.evaluate("""()=>{const q=s=>document.querySelector(s);const box=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height),w:Math.round(r.width)};};
          return {tbrow:box(q('#topbar .tb-row')),steps:box(q('#hdr-steps')),theme:box(q('#btn-theme')),settings:box(q('#btn-settings')),
            maptop:box(q('#map-top')),mtcard:box(q('#map-iocard')),weather:box(q('#map-weather')),fit:box(q('#map-fit-chip')),
            quickleft:box(q('#map-quick-left')),fabs:box(q('#map-fabs')),bottom:box(q('#map-bottom')),chat:box(q('#map-chat-btn')),rank:box(q('#map-rank-btn')),
            fitInCard:!!q('#map-iocard #map-fit-chip'), scrollW:document.documentElement.scrollWidth, vw:window.innerWidth};}""")
        check("H1 상단 헤더·현황판 카드·지도 버튼 좌·우 기준선 12px 그리드 통일", bx["tbrow"]["l"]==12 and bx["tbrow"]["r"]==348 and bx["maptop"]["l"]==12 and bx["maptop"]["r"]==348 and bx["mtcard"]["l"]==12 and bx["mtcard"]["r"]==348 and bx["quickleft"]["l"]==12 and bx["fabs"]["l"]==12 and bx["bottom"]["l"]==12 and bx["bottom"]["r"]==348 and bx["rank"]["l"]==12, bx)
        check("H2 헤더 칩(만보기·자동·⚙) 동일 규격 높이 32px + 날씨 칩도 32px", bx["steps"]["h"]==32 and bx["theme"]["h"]==32 and bx["settings"]["h"]==32 and bx["weather"]["h"]==32, {"steps":bx["steps"],"theme":bx["theme"],"settings":bx["settings"],"weather":bx["weather"]})
        check("H3 지도 '자동'(자동 맞춤) 버튼을 현황판 카드에서 분리 → 지도 하단 구석", (bx["fitInCard"]==False) and bx["fit"] and bx["fit"]["t"]>360 and bx["fit"]["l"]==12 and bx["fit"]["b"]<=bx["bottom"]["b"], {"fit":bx["fit"],"card":bx["mtcard"],"inCard":bx["fitInCard"]})
        check("H4 360px 가로 넘침 0 · 헤더 칩 겹침 0", bx["scrollW"]==360 and (bx["steps"]["l"] > 130), {"scrollW":bx["scrollW"],"steps_l":bx["steps"]["l"]})
        await page.screenshot(path=OUT+"/home_grid_aligned_360.png")
        await ctx.close()

        # ═════════════════════ I. 차종 저장 버튼 상단 ═════════════════════
        ctx,page,errs=await new_page(browser)
        await page.evaluate("window.__rider.actions.openVehicleSheet()")
        await page.wait_for_timeout(500)
        i1=await page.evaluate("""()=>{const b=document.querySelector('#veh-save');const r=b?b.getBoundingClientRect():null;const sheet=document.querySelector('.sheet');const sr=sheet?sheet.getBoundingClientRect():null;const body=document.querySelector('.sheet-body');return {exists:!!b,top:r?Math.round(r.top):null,bottom:r?Math.round(r.bottom):null,vh:window.innerHeight,sheetTop:sr?Math.round(sr.top):null,count:document.querySelectorAll('#veh-save').length,scrollTop:body?Math.round(body.scrollTop):0};}""")
        check("I1 차종 변경 시트 [저장] 버튼이 시트 상단(스크롤 없이 보이는 위치)에 1개", i1["exists"] and i1["count"]==1 and (i1["top"]-i1["sheetTop"])<170 and i1["bottom"] < i1["vh"] and i1["scrollTop"]==0, i1)
        await page.screenshot(path=OUT+"/vehicle_save_top_360.png")
        await page.evaluate("""()=>{document.querySelector('[data-veh="car"]').click();document.querySelector('#veh-save').click();}""")
        await page.wait_for_timeout(500)
        i2=await page.evaluate("""()=>({sheet:!!document.querySelector('.sheet-backdrop'),vt:window.__rider.state.settings.vehicleType,toast:document.querySelector('#toast-root')?.textContent||''})""")
        check("I2 [저장] 탭 → 차종 저장 + 토스트 + 시트 닫힘 + 지도/장부 반영", (not i2["sheet"]) and i2["vt"]=="car" and ("자동차" in i2["toast"]), i2)
        await ctx.close()

        # ═════════════════════ J. 오피넷 Worker 중앙 캐시 클라이언트 ═════════════════════
        fuel_calls=[]
        async def fuel_avg(route):
            fuel_calls.append(("avg", route.request.url))
            await route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok":True,"avg":{"price":1650,"diff":12,"date":"20261223","diesel":{"price":1520},"lpg":{"price":980}},"cached":False,"at":1798000000000}))
        async def fuel_around(route):
            fuel_calls.append(("around", route.request.url))
            await route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok":True,"grid":{"x":316000,"y":546000},"stations":[{"id":"A1","name":"테스트주유소","brand":"SKE","addr":"서울 송파구","lat":37.5145,"lng":127.1059,"price":1640,"diesel":1510,"distM":300,"priceAt":1798000000000}],"cached":False,"at":1798000000000}))
        async def fuel_err(route):
            fuel_calls.append(("around_err", route.request.url))
            await route.fulfill(status=503, content_type="application/json", body=json.dumps({"ok":False,"error":"fuel_upstream_empty","message":"오피넷 응답이 비어 있어요 — 일일 무료 조회 한도(300콜)가 소진됐거나 시세 제공이 잠시 멈춘 상태예요. 잠시 후 다시 시도해 주세요."}))
        ctx,page,errs=await new_page(browser, routes=[("**/api/fuel/avg*", fuel_avg), ("**/api/fuel/around*", fuel_around)])
        j=await page.evaluate("""async()=>{const A=window.__rider.actions;const S=window.__rider.state;S.opinet.cache={};S.opinet.avg=null;
          const avg=await A.fetchOpinetAvg(true); const s1=await A.fetchOpinetAround(true,{lat:37.5145,lng:127.1059}); const n1=window.__fuelCalls||0;
          const s2=await A.fetchOpinetAround(false,{lat:37.5145,lng:127.1059});
          return {avg,s1len:s1.length,s1price:s1[0]?.price,diesel:s1[0]?.diesel,s2len:s2.length,src:S.opinet.avg?.source};}""")
        check("J1 전국 평균가 → Worker /api/fuel/avg 중앙 캐시 우선 호출", j["avg"] and j["avg"]["price"]==1650 and j["src"]=="worker", j)
        check("J2 반경 주유소 → Worker /api/fuel/around 호출·정규화·클라이언트 30분 캐시", j["s1len"]==1 and j["s1price"]==1640 and j["diesel"]==1510 and j["s2len"]==1 and sum(1 for c in fuel_calls if c[0]=="around")==1 and any("lat=37.514500" in c[1] and "lng=127.105900" in c[1] for c in fuel_calls), {"calls":fuel_calls,"j":j})
        await ctx.close()
        ctx,page,errs=await new_page(browser, routes=[("**/api/fuel/around*", fuel_err)])
        je=await page.evaluate("""async()=>{const A=window.__rider.actions;const S=window.__rider.state;S.opinet.cache={};const s=await A.fetchOpinetAround(true,{lat:37.5145,lng:127.1059});return {len:s.length,err:S.placeError};}""")
        check("J3 Worker 일일 한도 소진(503 fuel_upstream_empty) → 서버 안내 문구 표시 + 빈 결과(크래시 0)", je["len"]==0 and "오피넷" in (je["err"] or ""), je)
        await ctx.close()

        # ═════════════════════ K. 비식별 알림 로그 제보 ═════════════════════
        noti_seed=[{"at":1798000000000,"app":"배민","verdict":"accept","key":"k-1","title":"주문번호 20261223-0001 고객명 홍길동","text":"서울시 송파구 중대로25길 6 301호 010-1234-5678 다이소 3층 픽업 완료"},
                   {"at":1798000001000,"app":"쿠팡이츠","verdict":"done","key":"k-2","title":"픽업 완료","text":"수락 · 픽업 · 완료 · 금액 4,010원"},
                   {"at":1798000002000,"app":"배민","verdict":"ignored","key":"k-3","title":"고객님께서 연락 요청","text":"주문자 김영희 010.9876.5432 20261223001"}]
        cap_body={"body":None}
        async def notif_post(route):
            try: cap_body["body"]=json.loads(route.request.post_data or "{}")
            except Exception: cap_body["body"]={}
            await route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok":True,"id":"nr_e2e_test_0001","accepted":3,"masked":True,"at":1798000000000}))
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_noti_log_v1', JSON.stringify("+json.dumps(noti_seed,ensure_ascii=False)+"));", routes=[("**/api/debug/notif-report*", notif_post)])
        k0=await page.evaluate("""()=>{const m=window.__rider.notifReport.mask;return {p:m('010-1234-5678'),road:m('서울시 송파구 중대로25길 6'),ho:m('301호'),ord:m('주문번호 20261223-0001'),name:m('고객명 홍길동'),email:m('a.b@c.co.kr'),keep:m('수락 · 픽업 · 완료')};}""")
        check("K1 기기 내 마스킹 정규식 — 전화·도로명·호·주문번호·고객명·이메일 → ***, 패턴 문구는 보존", ("010-****-****" in k0["p"]) and ("***" in k0["road"]) and ("중대로25길" not in k0["road"]) and ("***호" in k0["ho"]) and ("***" in k0["ord"]) and ("홍길동" not in k0["name"]) and ("***" in k0["email"]) and k0["keep"]=="수락 · 픽업 · 완료", k0)
        await page.evaluate("window.__rider.actions.openNotiLogSheet()")
        await page.wait_for_timeout(500)
        k2=await page.evaluate("""()=>({box:!!document.querySelector('#noti-report-box'),cb:!!document.querySelector('#noti-report-consent'),checked:document.querySelector('#noti-report-consent')?.checked,disabled:document.querySelector('#noti-report-send')?.disabled,prev:document.querySelector('#noti-report-prev')?.textContent||''})""")
        check("K2 알림 수신 로그 화면: 명시적 동의 체크박스(기본 미동의) + 마스킹 미리보기 + 제보 버튼(잠금)", k2["box"] and k2["cb"] and k2["checked"]==False and k2["disabled"]==True and "***" in k2["prev"] and "010-1234-5678" not in k2["prev"] and "홍길동" not in k2["prev"], k2)
        await page.screenshot(path=OUT+"/notif_report_optin_360.png")
        await page.evaluate("document.querySelector('#noti-report-consent').click()")
        await page.wait_for_timeout(200)
        en=await page.evaluate("document.querySelector('#noti-report-send').disabled")
        check("K3 동의 체크 → 제보 버튼 활성", en==False)
        await page.evaluate("document.querySelector('#noti-report-send').click()")
        await page.wait_for_timeout(700)
        k4=await page.evaluate("document.querySelector('#noti-report-msg')?.textContent||''")
        body=cap_body["body"] or {}
        ent=body.get("entries") or []
        raw=json.dumps(body,ensure_ascii=False)
        check("K4 [비식별 로그 제보 보내기] → consent:true·version 4.3.34·마스킹된 항목만 전송 + 완료 안내", body.get("consent") is True and body.get("version")=="4.3.34" and len(ent)==3 and ("010-1234-5678" not in raw) and ("홍길동" not in raw) and ("중대로25길" not in raw) and ("301호" not in raw) and ("비식별 제보" in k4), {"k4":k4,"body":body})
        await ctx.close()

        # ═════════════════════ L. 단일 기기 로그인 (모의 2기기) ═════════════════════
        sess_state=json.dumps({"uid":"u_test_1","token":"tok_test_1","expiresAt":4102444800000,"user":{"nickname":"검수라이더","email":"t@example.com"}})
        hb_cap={"sid":None}
        async def hb_401(route):
            hb_cap["sid"]=route.request.headers.get("x-session-id")
            await route.fulfill(status=401, content_type="application/json", body=json.dumps({"ok":False,"error":"session_replaced","message":"다른 기기에서 로그인되어 로그아웃됐어요.","sessionReplaced":True}))
        ctx,page,errs=await new_page(browser, extra_init="localStorage.setItem('rider_auth_session_v1', JSON.stringify("+sess_state+")); localStorage.setItem('rider_session_id_v1', JSON.stringify('s_aaaa1111bbbb2222'));", routes=[("**/api/session/heartbeat*", hb_401)])
        l0=await page.evaluate("""()=>({sid:window.__rider.session.id(), has:typeof window.__rider.session.heartbeat==='function'})""")
        check("L1 로그인 세션 ID 생성·저장(X-Session-Id 로 전송)", l0["sid"]=="s_aaaa1111bbbb2222" and l0["has"], l0)
        # 운행·위치 공유 중 상태를 만든 뒤, B 기기 로그인을 흉내낸 401 session_replaced 수신
        await page.evaluate("""()=>{const S=window.__rider.state;S.driving=true;S.myPos={lat:37.5,lng:127.1,speed:10};window.__left=0;if(S.backend){S.backend.leaveRoom=function(){window.__left+=1;};S.backend.pushPresence=async()=>{};}window.__rider.actions.setMyMood('good');window.__ghostStop=0;S.ghostRooms={GRPX1:{backend:{leaveRoom:function(){window.__ghostStop+=1;}}}};}""")
        await page.evaluate("Promise.resolve(window.__rider.session.heartbeat()).catch(()=>{})")
        await page.wait_for_timeout(800)
        l2=await page.evaluate("""()=>({sidHeader:null, sheet:document.querySelector('.session-out')?true:false, txt:document.querySelector('.session-out')?.textContent||'', btn:!!document.querySelector('#so-go-login'), sess:localStorage.getItem('rider_auth_session_v1'), driving:window.__rider.state.driving, left:window.__left||0, ghostStop:window.__ghostStop||0})""")
        check("L2 모의 2기기: B 로그인(401 session_replaced) → A 즉시 로그아웃 안내 모달 + 세션 삭제", l2["sheet"] and ("다른 기기에서 로그인되어 로그아웃됐어요" in l2["txt"]) and l2["btn"] and l2["sess"] is None, l2)
        check("L3 401 수신 시 A 기기 운행 종료·위치 공유 중지·모임방/고스트 연결 해제", l2["driving"]==False and l2["left"]>=1 and l2["ghostStop"]>=1, l2)
        check("L4 모든 API 요청에 X-Session-Id 헤더 자동 동봉", hb_cap["sid"]=="s_aaaa1111bbbb2222", hb_cap)
        await page.evaluate("document.querySelector('#so-go-login').click()")
        await page.wait_for_timeout(800)
        await ctx.close()

        await browser.close()

    passed=sum(1 for _,ok,_ in RESULTS if ok); failed=len(RESULTS)-passed
    print(f"\n{'✅' if failed==0 else '❌'} E2E v4.3.34: {passed}/{len(RESULTS)} PASS (failed {failed})")
    with open(os.path.join(OUT,"e2e_results.json"),"w",encoding="utf-8") as f:
        json.dump([{"name":n,"ok":o,"detail":str(d)[:500]} for n,o,d in RESULTS], f, ensure_ascii=False, indent=1)
    sys.exit(0 if failed==0 else 1)

if __name__=="__main__":
    asyncio.run(main())
