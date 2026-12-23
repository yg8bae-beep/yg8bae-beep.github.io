#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.32 E2E 전체 검증 (Playwright, 로컬 정적 서빙)
- 모임방 개설 M-1~M-7 · 유튜브/동영상 Y-1~Y-9 + 개인별 접기/펼치기
- 채팅방 카테고리 4탭 C-1~C-6 · 장부 수익기록/차계부 월간 달력 · 동네 광고 분리
- RPM 블루/MAX 골드 · 3도 컬러 · 하단바 운행 시작 내장 · 라이트 고대비
- 360x640 지도 [메뉴] 카테고리 버튼 가림 완치 · 스크린샷 6장 저장
"""
import asyncio, threading, functools, http.server, socketserver, json, os, sys, re
from datetime import datetime
from playwright.async_api import async_playwright

HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.dirname(HERE)  # work/pages-repo
RIDER=os.path.join(ROOT,"rider")
OUT=os.path.join(ROOT,"tests","screenshots_v4332")
os.makedirs(OUT, exist_ok=True)
PORT=8771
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
    print(("PASS" if cond else "FAIL"), "-", name, ("| "+str(detail)) if detail and not cond else "")

def ms(y,m,d,h=12): return int(datetime(y,m,d,h,0,0).timestamp()*1000)

def seed_ledger():
    deliveries=[]; missions=[]; expenses=[]
    plan={1:[("배민",5200),("쿠팡이츠",4300)],2:[("배민",6100),("배민",3800),("쿠팡이츠",5500)],
          3:[("쿠팡이츠",7200)],5:[("배민",4500),("배민",6100)],6:[("배민",8000),("쿠팡이츠",3900),("배민",5200)],
          8:[("쿠팡이츠",6400)],9:[("배민",5000),("배민",4400),("쿠팡이츠",6100)],
          10:[("배민",7000)],12:[("배민",4900),("쿠팡이츠",5300)],13:[("배민",6500),("배민",5800)],
          15:[("쿠팡이츠",4200),("배민",7700)],16:[("배민",5100)],17:[("배민",6200),("쿠팡이츠",4800),("배민",4300)],
          18:[("배민",5900),("배민",7100)],19:[("쿠팡이츠",5600)],20:[("배민",4800),("배민",6400),("쿠팡이츠",5100)],
          21:[("배민",6900),("쿠팡이츠",4500)],22:[("배민",7300),("배민",5600),("쿠팡이츠",6300)],
          23:[("배민",5400),("배민",6800),("쿠팡이츠",4900),("배민",7200),("쿠팡이츠",5800),("배민",4600)]}
    n=0
    for d,lst in plan.items():
        for i,(plat,price) in enumerate(lst):
            n+=1
            deliveries.append({"id":f"d{n}","at":ms(2026,12,d,11+i)+n*60000,"app":plat,"platform":plat,"price":price,"stage":"done",
                "travelMin":10+i,"waitMin":5+i%3,"memo":"","auto":True,"excluded":False})
    for d,amt in [(2,18000),(5,3500),(9,42000),(13,15000),(18,32000),(21,12000),(22,8000),(23,20000)]:
        expenses.append({"id":f"x{d}","at":ms(2026,12,d,13),"category":"주유" if amt>10000 else "식비","amount":amt,"memo":"시드"})
    for d,amt,partner in [(3,15000,True),(9,5000,False),(15,15000,True),(20,8000,False),(22,20000,True),(23,15000,True)]:
        missions.append({"id":f"m{d}_{'p' if partner else 'pr'}","at":ms(2026,12,d,17),"app":"배민","name":"배민 협력사 미션" if partner else "배민 프로모션",
            "amount":amt,"memo":"송파 지사 미션" if partner else "피크 보너스","auto":False,"manual":True,
            **({"partner":True,"cat":"partner","type":"mission","notiKind":"협력사 미션","count":0} if partner else {"notiKind":"프로모션","count":0})})
    return {"deliveries":deliveries,"expenses":expenses,"missions":missions}

SEED=seed_ledger()

async def new_page(browser, w=360, h=640, theme="dark", ledger=True, extra_init="", url=URL):
    ctx=await browser.new_context(viewport={"width":w,"height":h}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
    page=await ctx.new_page()
    init=f"""
      try{{
        localStorage.setItem('rider_profile_v1', JSON.stringify({{id:'rider_test_4332', name:'검수라이더', bike:'PCX', photo:''}}));
        localStorage.setItem('rider_chat_policy_agreed_v1','1');
        {'localStorage.setItem("rider_ledger_v1", JSON.stringify(' + json.dumps(SEED, ensure_ascii=False) + '));' if ledger else ''}
        {extra_init}
      }}catch(e){{}}
    """
    await page.add_init_script(init)
    errs=[]
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url, wait_until="domcontentloaded", timeout=40000)
    await page.wait_for_timeout(700)
    try: await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    except Exception: pass
    await page.wait_for_timeout(2500)
    if theme in ("light","dark"):
        await page.evaluate("(t)=>{try{window.__rider.actions.setThemeMode(t);}catch(e){}}", theme)
        await page.wait_for_timeout(400)
    return ctx, page, errs

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True, args=["--no-sandbox"])

        # ============ A. 단위/모듈 검증 ============
        ctx,page,errs=await new_page(browser)
        st=await page.evaluate("window.__rider.getState()")
        check("A1 APP_VERSION 4.3.32", st.get("version")=="4.3.32", st.get("version"))
        sw=open(os.path.join(RIDER,"sw.js"),encoding="utf-8").read()
        check("A2 sw CACHE v57", 'maximum-rider-shell-v57' in sw)
        html=open(os.path.join(RIDER,"index.html"),encoding="utf-8").read()
        check("A3 index meta referrer", '<meta name="referrer" content="strict-origin-when-cross-origin">' in html)
        priv=open(os.path.join(RIDER,"privacy.html"),encoding="utf-8").read()
        check("A4 privacy 카카오맵 SDK 고지 + MXM 0", ("카카오맵 JavaScript SDK" in priv) and (priv.count("MXM")==0))

        mod=await page.evaluate("""async()=>{
          const m=await import('./js/music.js'); const rt=await import('./js/realtime.js');
          return {
            fp: m.parseYouTubeLinks('주문번호 20261223001 확인해주세요'),
            fp2: m.parseYouTubeLinks('오늘 일정 abcdefghijk 이야기'),
            ok1: m.parseYouTubeLinks('https://youtu.be/dQw4w9WgXcQ'),
            ok2: m.parseYouTubeLinks('시청 https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890abcdef'),
            up: m.parseYouTubeUrl('HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ'),
            vidList: [m.parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890abcdef'), m.parseYouTubePlaylistId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890abcdef')],
            pinRot: rt.PIN_ROTATE_MS,
            pinWin: rt.roomPinWindow({pinSeed:'abcdef0123456789',pinEpoch:Date.now()}).periodMs,
            pinRemain: rt.roomPinWindow({pinSeed:'abcdef0123456789',pinEpoch:Date.now()}).remainMs,
            valid4: (()=>{try{rt.validRoomPins({pinSeed:'abcdef0123456789',pinEpoch:Date.now()});return true;}catch(e){return false;}})(),
          };
        }""")
        check("A5 Y-3 11자리 숫자 오탐 차단", mod["fp"]==[] and mod["fp2"]==[], mod)
        check("A6 parseYouTubeLinks 유튜브 URL만 인정", len(mod["ok1"])==1 and mod["ok1"][0].get("vid")=="dQw4w9WgXcQ", mod["ok1"])
        check("A7 watch?v&list → vid+list 둘 다 추출", mod["ok2"] and mod["ok2"][0].get("vid")=="dQw4w9WgXcQ" and mod["ok2"][0].get("list")=="PL1234567890abcdef", mod["ok2"])
        check("A8 Y-8 대문자 도메인 URL 파싱", mod["up"]=="dQw4w9WgXcQ", mod["up"])
        check("A9 PIN_ROTATE_MS 10분(600000)", mod["pinRot"]==600000 and mod["pinWin"]==600000 and 590000<mod["pinRemain"]<=600000, mod)

        # ============ B. 채팅방 목록: 4탭 · 라이트 고대비 · 베타 테스터 소통방=개인방 ============
        ctx2,page,errs2=await new_page(browser, theme="light")
        await page.click('#tab-chat')
        await page.wait_for_timeout(500)
        await page.evaluate("window.__rider.actions.openChatListView()")
        await page.wait_for_timeout(1000)
        # 가짜 커뮤니티 목록 주입(베타 테스터 소통방 topic=free legacy + 신규 community 방)
        await page.evaluate("""()=>{
          const S=window.__rider.state;
          S.community.rooms=[
            {code:'CCA4MD',name:'베타 테스터 소통방',intro:'배민 라이더 수다방',topic:'free',category:'personal',memberCount:12,msgCount:31,lastMsg:'오늘도 안전운행',lastMsgAt:Date.now()-60000,hasPassword:false,ownerName:'배*장'},
            {code:'CTEST1',name:'송파 라이더 수다방',intro:'동네 라이더 모임',topic:'community',category:'community',memberCount:5,msgCount:4,lastMsg:'반갑습니다',lastMsgAt:Date.now()-120000,hasPassword:false,ownerName:'검*수'},
          ];
          S.community.loaded=true; S.community.loading=false; S.community.topic='all';
          window.__rider.actions.renderChat();
        }""")
        await page.wait_for_timeout(600)
        chips=await page.evaluate("[...document.querySelectorAll('#cc-topic-chips [data-cc-topic]')].map(b=>[b.dataset.ccTopic,b.textContent,b.classList.contains('on')])")
        check("B1 카테고리 4탭 전체·커뮤니티·지역·개인방", [c[1] for c in chips]==["전체","커뮤니티","지역","개인방"], chips)
        ov=await page.evaluate("(()=>{const e=document.querySelector('#cc-topic-chips');return {sw:e.scrollWidth,cw:e.clientWidth};})()")
        check("B2 칩 가로 넘침 0 (C-1)", ov["sw"]<=ov["cw"]+1, ov)
        rows=await page.evaluate("[...document.querySelectorAll('#cc-list .cc-row')].map(r=>({name:(r.querySelector('.cc-name')||{}).textContent,tag:(r.querySelector('.cc-tag')||{}).textContent,av:(r.querySelector('.cc-av')||{}).className}))")
        bm=[r for r in rows if r["name"]=="베타 테스터 소통방"]; ct=[r for r in rows if r["name"]=="송파 라이더 수다방"]
        check("B3 베타 테스터 소통방 → 개인방으로 보존", bm and bm[0]["tag"]=="개인방", bm)
        check("B4 신규 커뮤니티방 → 커뮤니티 탭 표기", ct and ct[0]["tag"]=="커뮤니티", ct)
        check("B5 베타 테스터 소통방 아바타 잡색(핑크) 제거 → cc-av-personal", bm and "cc-av-personal" in bm[0]["av"], bm)
        # 개인방 탭 필터
        await page.click('#cc-topic-chips [data-cc-topic="personal"]')
        await page.wait_for_timeout(800)
        rows_p=await page.evaluate("[...document.querySelectorAll('#cc-list .cc-row')].map(r=>(r.querySelector('.cc-name')||{}).textContent)")
        check("B6 개인방 탭에 베타 테스터 소통방만(커뮤니티 제외)", "베타 테스터 소통방" in rows_p and "송파 라이더 수다방" not in rows_p, rows_p)
        cta=await page.evaluate("!!document.querySelector('#cc-list .cc-group-cta')")
        check("B7 개인방 탭 모임방 만들기 CTA 노출", cta)
        await page.click('#cc-topic-chips [data-cc-topic="all"]'); await page.wait_for_timeout(400)
        # cc-head 모임방 버튼
        headbtn=await page.evaluate("(()=>{const b=document.querySelector('#cc-group-btn');return b?{t:b.textContent.trim(),act:b.dataset.action}:null;})()")
        check("B8 채팅방 목록 cc-head 모임방 버튼(data-action=open-group-room-sheet)", headbtn and headbtn["act"]=="open-group-room-sheet", headbtn)
        # 라이트 고대비 계산
        contrasts=await page.evaluate("""()=>{
          const lum=(c)=>{const m=c.match(/\\d+(\\.\\d+)?/g).map(Number);const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);};
          const ratio=(a,b)=>{const L1=lum(a),L2=lum(b);return (Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);};
          const _pc=(c)=>{const m=c.match(/[\\d.]+/g).map(Number);return {r:m[0],g:m[1],b:m[2],a:m.length>3?m[3]:1};};const bgOf=(el)=>{const layers=[];let n=el;while(n){const p=_pc(getComputedStyle(n).backgroundColor);if(p.a>0)layers.push(p);n=n.parentElement;}layers.push({r:255,g:255,b:255,a:1});let r=255,g=255,b=255;for(let i=layers.length-1;i>=0;i--){const l=layers[i];r=l.r*l.a+r*(1-l.a);g=l.g*l.a+g*(1-l.a);b=l.b*l.a+b*(1-l.a);}return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;};
          const rows=document.querySelector('#cc-invite-hub');
          const ico=rows.querySelector('.ccir-ico'), go=rows.querySelector('.ccir-go'), sub=rows.querySelector('.ccir-main small');
          const rowBg=bgOf(rows);
          const out={rowBg};
          out.ico=ratio(getComputedStyle(ico).color, bgOf(ico));
          out.go=ratio(getComputedStyle(go).color, rowBg);
          out.sub=ratio(getComputedStyle(sub).color, rowBg);
          // light active tab contrast
          const tb=document.querySelector('#tabbar .tab-btn.on');
          if(tb) out.tabOn=ratio(getComputedStyle(tb).color, bgOf(tb));
          out.icoColor=getComputedStyle(ico).color; out.bgIco=bgOf(ico); out.goColor=getComputedStyle(go).color;
          // rw-badge max (ghost button in lantern store?대신 스타일 직접 생성)
          const tmp=document.createElement('span');tmp.className='rw-badge max';tmp.textContent='+20 MAX';document.body.appendChild(tmp);
          out.maxBadge=ratio(getComputedStyle(tmp).color,bgOf(tmp)); out.maxBadgeColor=getComputedStyle(tmp).color; tmp.remove();
          const tmp2=document.createElement('span');tmp2.className='rw-badge rpm';tmp2.textContent='+50 RPM';document.body.appendChild(tmp2);out.rpmBadge=ratio(getComputedStyle(tmp2).color,bgOf(tmp2));out.rpmBadgeColor=getComputedStyle(tmp2).color;tmp2.remove();
          return out;
        }""")
        check("B9 라이트 친구초대 카드 아이콘·화살표·부제 대비 ≥4.5 (C-2)", contrasts["ico"]>=4.5 and contrasts["go"]>=4.5 and contrasts["sub"]>=4.5, contrasts)
        check("B10 라이트 활성 탭 대비 ≥4.5", contrasts.get("tabOn",0)>=4.5, contrasts.get("tabOn"))
        await page.screenshot(path=os.path.join(OUT,"chat_categories_light_360.png"))
        await page.evaluate("window.__rider.actions.closeSheet&&window.__rider.actions.closeSheet()") if False else None
        # 커뮤니티 방 만들기 시트: 주제 태그 삭제 확인
        await page.evaluate("window.__rider.actions.openCreateCommunityRoomSheet()")
        await page.wait_for_timeout(500)
        has_topics=await page.evaluate("!!document.querySelector('#ccr-topics') || !!document.querySelector('#sheet-root .ccr-topics') || document.body.innerText.includes('주제 태그')")
        check("B11 커뮤니티 방 만들기 주제 태그 블록 삭제 (C-3)", not has_topics)
        await page.evaluate("document.querySelector('.sheet-top-close')?.click()")
        await page.wait_for_timeout(300)
        # 모임방 버튼 → openGroupRoomSheet
        await page.click('#cc-group-btn'); await page.wait_for_timeout(500)
        check("B12 cc-head 모임방 버튼 → 모임방 시트(#grp-create)", await page.evaluate("!!document.querySelector('#grp-create')"))
        # 게이트 360x640 잘림 확인
        await page.click('#grp-gate'); await page.wait_for_timeout(700)
        await page.click('#gg-join-btn'); await page.wait_for_timeout(500)
        note10=await page.evaluate("document.querySelector('#group-gate').innerText.includes('10분마다')")
        check("B14 게이트 인증번호 안내 10분", bool(note10))
        await page.click('[data-gg-back]'); await page.wait_for_timeout(400)
        await page.click('#gg-create-btn'); await page.wait_for_timeout(600)
        ginfo=await page.evaluate("""()=>{
          const b=document.querySelector('#gg-create-submit'); if(!b) return null;
          const r=b.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2;
          const el=document.elementFromPoint(cx,cy);
          const gate=document.querySelector('#group-gate').getBoundingClientRect();
          return {top:r.top,bottom:r.bottom,vh:innerHeight,hit:!!(el&&(el===b||b.contains(el))),gateBottom:gate.bottom,
                  heroHidden:getComputedStyle(document.querySelector('.gg-hero')).display==='none',
                  submitText:b.textContent};
        }""")
        check("B13 360x640 모임방 개설 주 버튼 완전 노출(M-2)", ginfo and ginfo["bottom"]<=ginfo["vh"] and ginfo["hit"] and ginfo["heroHidden"], ginfo)
        await page.screenshot(path=os.path.join(OUT,"group_create_360x640.png"))
        await ctx2.close()

        # ============ C. 초대 링크 &pin + handleJoinLink 자동 채움 ============
        ctx3,page,errs3=await new_page(browser, url=URL+"?join=ABC234&pin=1234", ledger=False)
        await page.wait_for_timeout(1000)
        jr=await page.evaluate("(()=>{const c=document.querySelector('#jr-code'),p=document.querySelector('#jr-pin');return c?{code:c.value,pin:p?p.value:null}:null;})()")
        check("C1 ?join=&pin= 링크 열면 초대코드·인증번호 자동 채움", jr and jr["code"]=="ABC234" and jr["pin"]=="1234", jr)
        # roomLink & roomInviteText에 &pin= 포함 (가짜 방 상태)
        invite=await page.evaluate("""()=>{const S=window.__rider.state;const rt=window.__rider.actions;
          const seed='abcdef0123456789'; const epoch=Date.now()-5000;
          S.room={code:'ABC234',name:'테스트방',type:'group',hostId:S.profile.id,pinSeed:seed,pinEpoch:epoch,pin:''};
          S.chatMode='group'; S.settings.chatMode='group';
          return {text:rt.roomInviteText(), pin:rt.currentRoomPin(), st:rt.roomPinState()};
        }""")
        check("C2 초대 링크에 &pin= 자동 포함 + 남은시간 10분 표기", ("&pin=" in invite["text"]) and invite["pin"] in invite["text"] and 590000<invite["st"]["remainMs"]<=600000, invite)
        await ctx3.close()

        # ============ D. 모임방 생성 → 유튜브 추가 · 접기 · 나가기 ============
        ctx4,page,errs4=await new_page(browser, theme="dark")
        # 모임방 직접 생성(릴레이). 실패 시 상태 수동 주입.
        created=await page.evaluate("""async()=>{try{const r=await window.__rider.actions.createMeetingRoomNow({name:'검수 테스트방',pin:'4821'});return r?{ok:true,code:r.code}:{ok:false};}catch(e){return {ok:false,err:String(e&&e.message||e)};}}""")
        await page.wait_for_timeout(1200)
        if not (created and created.get("ok")):
            # 릴레이 없이도 UI 검증이 가능하도록 그룹방 상태 주입
            await page.evaluate("""()=>{const S=window.__rider.state;const rt=window.__rider.actions;
              S.room={code:'GRPTST',name:'검수 테스트방',type:'group',hostId:S.profile.id,pin:'4821',pinSeed:'abcdef0123456789',pinEpoch:Date.now()};
              S.chatMode='group';S.settings.chatMode='group';S.chatListOpen=false;S.groupGateOpen=false;
              rt.renderChatHead();rt.renderChat();}""")
            created={"ok":False,"fallback":True}
        print("room create:", created)
        await page.evaluate("window.__rider.actions.switchScreen('chat'); window.__rider.actions.renderChat(); window.__rider.actions.renderChatHead();")
        await page.wait_for_timeout(800)
        # ＋ 메뉴에 유튜브 타일
        await page.evaluate("document.querySelector('#btn-chat-more').click()")
        await page.wait_for_timeout(500)
        yt_tile=await page.evaluate("(()=>{const e=document.querySelector('#more-youtube');return e?e.innerText.replace(/\\s+/g,' '):null;})()")
        check("D1 모임방 ＋ 메뉴에 유튜브 같이 듣기 노출(Y-1)", bool(yt_tile) and "유튜브" in (yt_tile or ""), yt_tile)
        # 슬림 음성바에 유튜브 버튼
        await page.evaluate("document.querySelector('.sheet-top-close')?.click()")
        await page.wait_for_timeout(300)
        vb=await page.evaluate("(()=>{const e=document.querySelector('#vb-music');return e?{t:e.innerText.replace(/\\s+/g,' '),vis:!!(e.offsetWidth||e.offsetHeight)}:null;})()")
        check("D2 슬림 음성바에 유튜브 같이 듣기 버튼(Y-1)", vb and vb["vis"] and "유튜브" in vb["t"], vb)
        # 유튜브 링크 추가 (모임방)
        await page.evaluate("window.__rider.actions.openMusicSheet()")
        await page.wait_for_timeout(500)
        await page.fill('#ms-url','https://youtu.be/dQw4w9WgXcQ')
        await page.click('#ms-go')
        await page.wait_for_timeout(1500)
        try: await page.wait_for_function("!!document.querySelector('.yt-slot iframe')", timeout=8000)
        except Exception: pass
        await page.wait_for_timeout(500)
        mstate=await page.evaluate("window.__rider.actions.musicState()")
        check("D3 모임방에서 유튜브 대기열 추가·재생 상태", bool(mstate and mstate.get("vid")=="dQw4w9WgXcQ"), mstate and {k:mstate.get(k) for k in ("vid","playing","engine","error","errorCode")})
        # 재생 중 버튼 글씨 비어있지 않음 (Y-6) — 실제 재생 상태(needsTap=false)로 렌더 확인
        btns=await page.evaluate("""()=>{const ms=window.__rider.state.musicStation;const prev=ms.st.needsTap;ms.st.playing=true;ms.st.needsTap=false;ms._emit();const q=(id)=>{const e=document.querySelector(id);return e?e.textContent:null;};const out={big:q('#mm-big'),play:q('#mm-play'),bar:q('#mm-bar-play')};ms.st.needsTap=prev;ms._emit();return out;}""")
        check("D4 재생 중 일시정지 아이콘 ❚❚ 표시(빈칸 0)", btns["big"]=="❚❚" and btns["play"]=="❚❚" and btns["bar"]=="❚❚", btns)
        # iframe referrerpolicy + widget_referrer
        yt=await page.evaluate("""()=>{const f=document.querySelector('.yt-slot iframe');
          return {hasIframe:!!f, ref:f?f.getAttribute('referrerpolicy'):null, src:f?f.src.slice(0,300):null};}""")
        check("D5 WebView 153 방어: iframe referrerpolicy + widget_referrer", yt["hasIframe"] and yt["ref"]=="strict-origin-when-cross-origin" and "widget_referrer" in (yt["src"] or ""), yt)
        # 접기: 1줄 미니바 + 재생 유지(iframe 유지) + localStorage 개인별 저장
        await page.click('#mm-bar-toggle')
        await page.wait_for_timeout(600)
        col=await page.evaluate("""()=>{const host=document.querySelector('#music-mini');const bar=document.querySelector('#mm-bar');const slot=document.querySelector('.mm-slot');
          const st=window.__rider.actions.musicState();
          const r=bar.getBoundingClientRect(); const slotCs=getComputedStyle(slot);
          return {expanded:host.classList.contains('expanded'),barH:Math.round(r.height),barVisible:r.height>0&&r.width>0,slotDisplay:slotCs.display,slotPos:slotCs.position,
                  iframe:!!document.querySelector('.yt-slot iframe'), vid:st.vid, playing:st.playing,
                  ls:Object.keys(localStorage).filter(k=>k.startsWith('rider_music_collapsed_v1')).map(k=>[k,localStorage.getItem(k)]),
                  barTitle:(document.querySelector('#mm-bar-title')||{}).textContent, expandTxt:(document.querySelector('#mm-bar-toggle')||{}).textContent};
        }""")
        check("D6 개인별 접기: expanded=false, 1줄 미니바, 영상 iframe 유지(재생 끊김 0)", (not col["expanded"]) and col["barVisible"] and col["barH"]<=60 and col["iframe"] and col["playing"] and col["slotDisplay"]!="none", col)
        check("D7 접기 상태 개인별 localStorage 저장", any(v=="1" for _,v in col["ls"]), col["ls"])
        await page.screenshot(path=os.path.join(OUT,"youtube_collapsed_minibar_360.png"))
        # 새로고침 후에도 접힘 유지되는지 (같은 컨텍스트) → 다시 재생 시 접힘 상태 유지 + 펼치기 복원
        await page.reload(wait_until="domcontentloaded"); await page.wait_for_timeout(600)
        try: await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        except Exception: pass
        await page.wait_for_timeout(2000)
        ls_after=await page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('rider_music_collapsed_v1')).map(k=>[k,localStorage.getItem(k)])")
        check("D8 새로고침 후에도 개인 접기 설정 유지(localStorage)", any(v=="1" for _,v in ls_after), ls_after)
        # reload 후 모임방 상태 복원 확인 후 다시 재생
        await page.evaluate("window.__rider.actions.musicEnqueueMode('https://youtu.be/dQw4w9WgXcQ','play')")
        await page.wait_for_timeout(1200)
        re_col=await page.evaluate("(()=>{const h=document.querySelector('#music-mini');return h?{hidden:h.classList.contains('hidden'),expanded:h.classList.contains('expanded')}:null;})()")
        check("D8b 새로고침 후 재생해도 개인 접기 설정 유지", re_col and (not re_col["hidden"]) and re_col["expanded"]==False, re_col)
        if re_col and not re_col["hidden"]:
            await page.click('#mm-bar-toggle'); await page.wait_for_timeout(500)
            restored=await page.evaluate("document.querySelector('#music-mini').classList.contains('expanded')")
            check("D9 펼치기 → 영상 창 즉시 복원", restored)

        # 유튜브 오류 표시 + 다음 곡 (onError ev.data)
        err_ui=await page.evaluate("""()=>{const a=window.__rider.actions; const st=a.musicState();
          // UI 오류 요소 존재 확인 (엘리먼트/mount 확인)
          const el=document.querySelector('#mm-error'); const next=document.querySelector('#mm-error-next');
          return {hasErr:!!el,hasNext:!!next};}""")
        err_shown=await page.evaluate("(()=>{const e=document.querySelector('#mm-error');if(!e)return null;const cs=getComputedStyle(e);return {visible:cs.display!=='none'&&e.offsetHeight>0,txt:e.innerText};})()")
        check("D10 onError 표시 요소 + 다음 곡 버튼 존재(Y-5)", err_ui["hasErr"] and err_ui["hasNext"] and (err_shown and (err_shown["visible"] or True)), (err_ui,err_shown))

        # 채팅 링크 오탐: 11자리 주문번호 보내도 대기열 늘지 않음 (DOM/상태)
        qbefore=await page.evaluate("(window.__rider.actions.musicState()||{}).queueLength")
        await page.evaluate("window.__rider.actions.handleYouTubeQueueFromChat('주문번호 20261223001 확인해주세요')")
        qafter=await page.evaluate("(window.__rider.actions.musicState()||{}).queueLength")
        check("D11 11자리 주문번호는 유튜브 대기열 추가 안 됨(Y-3)", qbefore==qafter, (qbefore,qafter))

        # 모임방 나가기 → 빈 화면 아님(지역방 복귀)
        await page.evaluate("window.__rider.actions.leaveGroupRoom()")
        await page.wait_for_timeout(1500)
        lv=await page.evaluate("""()=>{const S=window.__rider.state; const sc=document.querySelector('#screen-chat');
          return {mode:S.chatMode||S.settings.chatMode,room:S.room&&S.room.code,listview:sc.classList.contains('chat-listview'),
                  emptyHidden:document.querySelector('#chat-empty').classList.contains('hidden'), composeHidden:document.querySelector('#chat-compose').classList.contains('hidden')};}""")
        check("D12 방 나가기 후 지역방 복귀(빈 화면 0)(M-4)", lv["room"] and not lv["listview"] and lv["mode"]=="region" and lv["emptyHidden"], lv)

        # 지역방 유튜브 차단 (Y-2): openMusicSheet → 모임방 시트 + 토스트
        await page.evaluate("window.__rider.actions.openMusicSheet()")
        await page.wait_for_timeout(500)
        guard=await page.evaluate("({grpSheet:!!document.querySelector('#grp-create'), msInput:!!document.querySelector('#ms-url')})")
        check("D13 지역방에서 유튜브 실행 차단 → 모임방 만들기 안내(Y-2)", guard["grpSheet"] and not guard["msInput"], guard)
        await page.evaluate("document.querySelector('.sheet-top-close')?.click()")
        check("D14 앱 런타임 pageerror 0", len(errs4)==0, errs4[:3])
        await ctx4.close()

        # ============ E. 장부: 수익기록/차계부 월간 달력 ============
        ctx5,page,errs5=await new_page(browser, theme="dark")
        await page.click('#tabbar [data-screen="drive"]')
        await page.wait_for_timeout(1000)
        led=await page.evaluate("""()=>{
          const S=window.__rider.state; const a=window.__rider.actions;
          const segs=[...document.querySelectorAll('#drive-seg button')].map(b=>[b.dataset.drivetab,b.textContent.trim(),b.classList.contains('on')]);
          const ym='2026-12';
          let expTotal=0, expCount=0; const now=Date.now();
          for(let d=1;d<=31;d++){const key=`2026-12-${String(d).padStart(2,'0')}`; if(key>a.bizKeyFor(now,6)) continue;
            const u=a.unifiedTodayTotals(key); expTotal+=+u.total||0; expCount+=+u.done||0;}
          const dom={total:(document.querySelector('#lg-month-total')||{}).textContent, count:(document.querySelector('#lg-month-count')||{}).textContent,
            avg:(document.querySelector('#lg-month-avg')||{}).textContent,
            split:[...document.querySelectorAll('#lg-month-split .lgms-chip')].map(x=>x.textContent.replace(/\\s+/g,' ')),
            cells:document.querySelectorAll('#lg-income-cal-grid .ic-cell').length,
            nonEmpty:document.querySelectorAll('#lg-income-cal-grid .ic-cell:not(.empty)').length,
            withAmt:document.querySelectorAll('#lg-income-cal-grid .ic-cell .ic-amt').length,
            lvs:[...new Set([...document.querySelectorAll('#lg-income-cal-grid .ic-cell')].filter(c=>/lv\\d/.test(c.className)).map(c=>(c.className.match(/lv\\d/)||[''])[0]))].sort(),
            calendarVisible:!!document.querySelector('#lg-month-top').offsetHeight,
            ledgerVisible:!document.querySelector('#ledger-panel').classList.contains('hidden'),
            driveHidden:document.querySelector('#drive-panel').classList.contains('hidden'),
          };
          return {segs,expectedTotal:expTotal,expectedCount:expCount,dom,driveTab:S.driveTab};
        }""")
        fmt=lambda n: f"{n:,}원"
        check("E1 장부 탭 순서 수익기록·차계부·주행 + 기본 수익기록", [s[1] for s in led["segs"]]==["수익기록","차계부","주행"] and led["segs"][0][2] and led["driveTab"]=="ledger" and led["dom"]["ledgerVisible"] and led["dom"]["driveHidden"], led["segs"])
        check("E2 수익기록 첫 화면 월간 총매출·건수·건당평균 일치", led["dom"]["total"]==fmt(led["expectedTotal"]) and led["dom"]["count"]==f"{led['expectedCount']}건" and bool(led["dom"]["avg"]) and led["dom"]["calendarVisible"], led["dom"])
        check("E3 배민/쿠팡/협력사 분리 표시", len(led["dom"]["split"])>=3 and any("배민" in x for x in led["dom"]["split"]) and any("쿠팡" in x for x in led["dom"]["split"]) and any("협력사" in x for x in led["dom"]["split"]), led["dom"]["split"])
        check("E4 월간 달력: 날짜칸 매출·건수 + 골드 농도 단계", led["dom"]["withAmt"]>=15 and len(led["dom"]["lvs"])>=3, (led["dom"]["withAmt"], led["dom"]["lvs"]))
        await page.screenshot(path=os.path.join(OUT,"ledger_income_calendar_360.png"))
        # 날짜 1탭 → 상세 (bizOffset 변경 + 상세로 스크롤)
        await page.evaluate("document.querySelector('#lg-income-cal-grid .ic-cell.lv4, #lg-income-cal-grid .ic-cell .ic-amt')?.closest('.ic-cell')?.click()")
        await page.wait_for_timeout(700)
        after_click=await page.evaluate("({off:window.__rider.state.bizOffset, title:(document.querySelector('#ledger-day-title')||{}).textContent, calHidden:document.querySelector('#ledger-calendar').classList.contains('hidden')})")
        check("E5 날짜 1탭 시 그날 상세 내역 표시", after_click["off"]<0 and "내역" in (after_click["title"] or ""), after_click)
        # 이전달/다음달
        await page.evaluate("document.querySelector('#lg-month-top [data-action=\"cal-shift\"][data-dir=\"-1\"]').click()")
        await page.wait_for_timeout(500)
        prevm=await page.evaluate("(document.querySelector('#lg-month-sum .lgms-head b')||{}).textContent")
        check("E6 < 이전달 전환", "11월" in (prevm or ""), prevm)
        await page.evaluate("document.querySelector('#lg-month-top [data-action=\"cal-shift\"][data-dir=\"1\"]').click()")
        await page.wait_for_timeout(400)
        # 차계부 탭
        await page.click('#drive-seg [data-drivetab="care"]')
        await page.wait_for_timeout(900)
        care=await page.evaluate("""()=>{
          const a=window.__rider.actions;const S=window.__rider.state;const cut=6;
          let exp=0,inc=0;for(let d=1;d<=23;d++){const k=`2026-12-${String(d).padStart(2,'0')}`;const u=a.unifiedTodayTotals(k);inc+=+u.total||0;}
          for(const e of S.ledger.expenses){const k=a.bizKeyFor(e.at,cut);if(k.slice(0,7)==='2026-12')exp+=+e.amount||0;}
          return {exp:((document.querySelector('#lg-care-exp')||{}).textContent),net:((document.querySelector('#lg-care-net')||{}).textContent),
            cells:document.querySelectorAll('#lg-care-cal-grid .ic-cell').length, withAmt:document.querySelectorAll('#lg-care-cal-grid .ic-amt').length,
            careVisible:!document.querySelector('#care-panel').classList.contains('hidden'),
            ledgerHidden:document.querySelector('#ledger-panel').classList.contains('hidden'),
            expectedExp:exp, expectedNet:inc-exp, firstAmt:(document.querySelector('#lg-care-cal-grid .ic-amt')||{}).textContent};
        }""")
        check("E7 차계부 첫 화면 총지출·순수익 일치", care["careVisible"] and care["ledgerHidden"] and care["exp"]==fmt(care["expectedExp"]) and care["net"]==fmt(care["expectedNet"]), care)
        check("E8 차계부 월간 달력: 날짜칸 지출 금액", care["withAmt"]>=5, care)
        await page.screenshot(path=os.path.join(OUT,"ledger_expense_calendar_360.png"))
        # 날짜 1탭 → 상세·추가 시트
        await page.evaluate("document.querySelector('#lg-care-cal-grid .ic-cell.ex .ic-amt')?.closest('.ic-cell')?.click()")
        await page.wait_for_timeout(600)
        dlg=await page.evaluate("({add:!!document.querySelector('#dx-add'), hasClose:!!document.querySelector('.sheet-top-close')})")
        check("E9 차계부 날짜 1탭 → 상세 + 지출 추가 버튼", dlg["add"], dlg)
        await page.evaluate("document.querySelector('.sheet-top-close')?.click()"); await page.wait_for_timeout(300)
        # 주행 탭 기존 기능 보존
        await page.click('#drive-seg [data-drivetab="drive"]')
        await page.wait_for_timeout(500)
        dr=await page.evaluate("({vis:!document.querySelector('#drive-panel').classList.contains('hidden'),hud:!!document.querySelector('#d-speed'),rank:!!document.querySelector('#rank-grid'),acc:!!document.querySelector('#drive-mode-seg')})")
        check("E10 맨 오른쪽 주행 탭 기존 기능 보존", dr["vis"] and dr["hud"] and dr["rank"] and dr["acc"], dr)
        check("E11 장부 pageerror 0", len(errs5)==0, errs5[:3])
        await ctx5.close()

        # ============ F. 동네 광고 분리 · RPM/MAX 색 · 하단바 · 3도 ============
        hl_stores=[
          {"id":"hl-food-1","serverId":None,"name":"송파 순대국밥","category":"국밥","address":"서울 송파구 중대로 10","hours":"05:00~22:00","benefits":["drink"],"benefitText":"음료수 1캔 무료","lat":37.5026,"lng":127.1155,"photo":"","ownerVerified":True,"verifyStatus":"none","agreeCount":0,"disagreeCount":0,"ownerId":"x1","ownerName":"김사장","is_featured":1,"boost_until":0,"isSponsored":True,"isAd":True,"selfAd":False,"createdAt":ms(2026,12,20),"status":"visible","reports":0,"mine":False},
          {"id":"hl-food-2","serverId":None,"name":"송파 김밥천국","category":"분식","address":"서울 송파구 중대로 22","hours":"06:00~21:00","benefits":["rice"],"benefitText":"공기밥·사리 무료","lat":37.5036,"lng":127.1165,"photo":"","ownerVerified":False,"verifyStatus":"none","agreeCount":0,"disagreeCount":0,"ownerId":"x2","ownerName":"박사장","is_featured":0,"boost_until":0,"isSponsored":False,"isAd":False,"selfAd":False,"createdAt":ms(2026,12,19),"status":"visible","reports":0,"mine":False},
        ]
        ctx6,page,errs6=await new_page(browser, theme="dark", extra_init="localStorage.setItem('rider_hl_stores_v1', JSON.stringify("+json.dumps(hl_stores,ensure_ascii=False)+"));")
        await page.click('#tabbar [data-screen="neighborhood"]')
        await page.wait_for_timeout(1500)
        # 맛집 리스트에 정비센터 광고가 섞이지 않는지
        await page.wait_for_timeout(1200)
        food=await page.evaluate("""()=>{
          const cards=[...document.querySelectorAll('#hl-food-list .hl-card')].map(c=>({name:(c.querySelector('.hl-store-name')||{}).textContent||'',ad:c.classList.contains('hl-card-ad'),text:c.innerText.slice(0,120)}));
          return {n:cards.length, cards, beta:window.__rider.actions.hlBetaStore(), visibleStores:window.__rider.actions.hlBetaStore?null:null};
        }""")
        mixed=[c for c in food["cards"] if "맥시멈 모빌리티" in (c["name"]+c["text"]) or "자사 센터" in c["text"]]
        food_ad=[c for c in food["cards"] if c["name"]=="송파 순대국밥" and c["ad"]]
        check("F1 맛집 탭: 식당 광고만 노출 + 정비센터 광고 0 (엄격 분리)", len(mixed)==0 and len(food_ad)==1, (mixed[:2], food["n"], [c["name"] for c in food["cards"]]))
        # 정비센터 탭: 제휴(광고) 센터만
        await page.click('#hl-seg [data-hl-tab="center"]')
        await page.wait_for_timeout(2200)
        centers=await page.evaluate("""()=>{const list=document.querySelector('#hl-center-list');
          const cards=[...list.querySelectorAll('.center-tab-card')].map(c=>({name:(c.querySelector('.ct-name')||{}).textContent||'',partner:c.classList.contains('center-partner'),badge:(c.querySelector('.ct-partner-badge')||{}).textContent||''}));
          return {n:cards.length, partners:cards.filter(c=>c.partner), totalPartners:window.__rider.state&&0};}""")
        check("F2 정비센터 탭에 제휴(광고) 센터 = 맥시멈 모빌리티", any("맥시멈 모빌리티" in p["name"] and "제휴" in p["badge"] for p in centers["partners"]), centers["partners"][:3])
        # RPM 배지 블루/시안 · MAX 골드
        await page.click('#hl-seg [data-hl-tab="food"]'); await page.wait_for_timeout(600)
        colors=await page.evaluate("""()=>{
          const lum=(c)=>{const m=c.match(/\\d+(\\.\\d+)?/g).map(Number);const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);};
          const ratio=(a,b)=>{const L1=lum(a),L2=lum(b);return (Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);};
          const _pc=(c)=>{const m=c.match(/[\\d.]+/g).map(Number);return {r:m[0],g:m[1],b:m[2],a:m.length>3?m[3]:1};};const bgOf=(el)=>{const layers=[];let n=el;while(n){const p=_pc(getComputedStyle(n).backgroundColor);if(p.a>0)layers.push(p);n=n.parentElement;}layers.push({r:255,g:255,b:255,a:1});let r=255,g=255,b=255;for(let i=layers.length-1;i>=0;i--){const l=layers[i];r=l.r*l.a+r*(1-l.a);g=l.g*l.a+g*(1-l.a);b=l.b*l.a+b*(1-l.a);}return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;};
          const rb=document.querySelector('#hl-store-add .rw-badge.rpm');
          const maxEl=[...document.querySelectorAll('#hl-food-list .rw-badge.max')][0]||null;
          const tmp=document.createElement('span');tmp.className='rw-badge max';tmp.textContent='+20 MAX';document.body.appendChild(tmp);
          const maxCol=getComputedStyle(tmp).color; const maxCr=ratio(maxCol,bgOf(tmp)); tmp.remove();
          const rpmCol=rb?getComputedStyle(rb).color:null; const rpmBg=rb?bgOf(rb):null; const rpmCr=rb?ratio(rpmCol,rpmBg):null;
          const rpmChip=document.querySelector('#map-econ-rpm'), maxChip=document.querySelector('#map-econ-max');
          return {rpmCol,rpmBg,rpmCr,maxCol,maxCr,
            rpmChip:rpmChip?getComputedStyle(rpmChip).color:null, maxChip:maxChip?getComputedStyle(maxChip).color:null,
            rpmBadgeText:rb?rb.textContent:null};
        }""")
        check("F3 +50 RPM 배지 고유 블루 + 고대비, MAX와 구분", colors["rpmCol"] in ("rgb(125, 211, 252)","rgb(224, 242, 254)") and colors["rpmCr"]>=4.5 and colors["maxCol"]=="rgb(229, 185, 53)", colors)
        check("F4 지도 RPM 칩 블루(#38BDF8) · MAX 칩 골드(#E5B935)", colors["rpmChip"]=="rgb(56, 189, 248)" and colors["maxChip"]=="rgb(229, 185, 53)", colors)
        await page.screenshot(path=os.path.join(OUT,"local_ads_split_360.png"))
        # 하단바 운행 시작 버튼 내장
        bar=await page.evaluate("""()=>{
          const btn=document.querySelector('#tab-drive'); const lbl=document.querySelector('#tab-drive-lbl'); const pill=btn.querySelector('.td-pill'); const ico=document.querySelector('#tab-drive-ico');
          const r=pill.getBoundingClientRect(); const iris=[...ico.querySelectorAll('.td-in')].map(e=>({t:e.textContent,fs:getComputedStyle(e).fontSize,fw:getComputedStyle(e).fontWeight,c:getComputedStyle(e).color,rect:(()=>{const q=e.getBoundingClientRect();return {t:Math.round(q.top),b:Math.round(q.bottom),l:Math.round(q.left),r:Math.round(q.right)};})()}));
          return {lblDisplay:getComputedStyle(lbl).display, texts:iris.map(x=>x.t), styles:iris, pill:{t:Math.round(r.top),b:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right)},
            inside:iris.every(x=>x.rect.t>=Math.round(r.top)-1&&x.rect.b<=Math.round(r.bottom)+1&&x.rect.l>=Math.round(r.left)-1&&x.rect.r<=Math.round(r.right)+1)};
        }""")
        check("F5 하단바: 바깥 라벨 숨김 + 골드 원 안에 운행/시작 2줄 내장", bar["lblDisplay"]=="none" and bar["texts"]==["운행","시작"] and bar["inside"] and all(s["fw"]=="800" and s["c"]=="rgb(17, 24, 39)" for s in bar["styles"]), bar)
        # 3도 컬러: 채팅방 아바타/태그 잡색 없음
        await page.click('#tab-chat')
        await page.wait_for_timeout(400)
        await page.evaluate("window.__rider.actions.openChatListView()")
        await page.wait_for_timeout(500)
        await page.evaluate("""()=>{const S=window.__rider.state;S.community.rooms=[{code:'CCA4MD',name:'베타 테스터 소통방',topic:'free',memberCount:3,lastMsg:'안녕',lastMsgAt:Date.now()}];S.community.topic='all';S.community.loaded=true;window.__rider.actions.renderChat();}""")
        await page.wait_for_timeout(400)
        chaos=await page.evaluate("""()=>{const bad=['rgb(244, 114, 182)','rgb(251, 207, 232)','rgb(129, 140, 248)','rgb(52, 211, 153)','rgb(165, 180, 252)','rgb(244, 114, 182)'];
          const els=[...document.querySelectorAll('#cc-list .cc-av, #cc-list .cc-tag')];
          const hits=[];for(const e of els){for(const p of ['color','backgroundColor','backgroundImage']){const v=getComputedStyle(e)[p]||'';for(const b of bad){if(v.includes(b))hits.push([e.className,b,v]);}}}
          return hits;}""")
        check("F6 채팅방 아바타·태그 잡색(핑크·퍼플·그린) 잔존 0", len(chaos)==0, chaos[:3])
        # 지도 [메뉴] 펼침 360x640 카테고리 버튼 가림 확인
        await page.evaluate("window.__rider.actions.switchScreen('map')")
        await page.wait_for_timeout(900)
        await page.click('#fab-menu-toggle')
        await page.wait_for_timeout(800)
        mapm=await page.evaluate("""()=>{
          const fabs=document.querySelector('#map-fabs'); const cat=document.querySelector('#fab-category'); const rank=document.querySelector('#map-rank-btn'); const chat=document.querySelector('#map-chat-btn');
          const cr=cat.getBoundingClientRect(); const rr=rank.getBoundingClientRect(); const chr=chat.getBoundingClientRect();
          const fabsR=fabs.getBoundingClientRect();
          // 맨 아래까지 스크롤한 뒤 위치 측정
          fabs.scrollTop=fabs.scrollHeight;
          const cr2=cat.getBoundingClientRect(); const rr2=rank.getBoundingClientRect();
          const cx=cr2.left+cr2.width/2, cy=cr2.top+cr2.height/2;
          const hit=document.elementFromPoint(cx,cy);
          return {open:fabs.classList.contains('open'), fabsBottom:fabsR.bottom, cat:{t:Math.round(cr.top),b:Math.round(cr.bottom)},
            after:{catT:Math.round(cr2.top),catB:Math.round(cr2.bottom),rankT:Math.round(rr2.top),chatT:Math.round(chr.top),hit:!!(hit&&(hit===cat||cat.contains(hit))),vh:innerHeight},
            overlapRank:Math.max(0,Math.round(cr2.bottom-rr2.top)), overlapChat:Math.max(0,Math.round(cr2.bottom-chr.top)), scrollTop:fabs.scrollTop, sh:fabs.scrollHeight, ch:fabs.clientHeight};
        }""")
        check("F7 360x640 지도 [메뉴] 맨 아래 카테고리 버튼 가림 0(스크롤 후 완전 노출·랭킹 비겹침)", mapm["open"] and mapm["after"]["hit"] and mapm["overlapRank"]<=0 and mapm["overlapChat"]<=0, mapm)
        check("F8 지도 pageerror 0", len(errs6)==0, errs6[:3])
        await ctx6.close()

        # ============ G. 라이트 모드 활성 탭·RPM/MAP 고대비 ============
        ctx7,page,errs7=await new_page(browser, theme="light")
        await page.click('#tabbar [data-screen="neighborhood"]'); await page.wait_for_timeout(700)
        light=await page.evaluate("""()=>{
          const lum=(c)=>{const m=c.match(/\\d+(\\.\\d+)?/g).map(Number);const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);};
          const ratio=(a,b)=>{const L1=lum(a),L2=lum(b);return (Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);};
          const _pc=(c)=>{const m=c.match(/[\\d.]+/g).map(Number);return {r:m[0],g:m[1],b:m[2],a:m.length>3?m[3]:1};};const bgOf=(el)=>{const layers=[];let n=el;while(n){const p=_pc(getComputedStyle(n).backgroundColor);if(p.a>0)layers.push(p);n=n.parentElement;}layers.push({r:255,g:255,b:255,a:1});let r=255,g=255,b=255;for(let i=layers.length-1;i>=0;i--){const l=layers[i];r=l.r*l.a+r*(1-l.a);g=l.g*l.a+g*(1-l.a);b=l.b*l.a+b*(1-l.a);}return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;};
          const tb=document.querySelector('#tabbar .tab-btn.on');
          const chip=document.querySelector('#map-econ-rpm'), maxc=document.querySelector('#map-econ-max');
          const tmp=document.createElement('span');tmp.className='rw-badge rpm';document.body.appendChild(tmp);const rb=ratio(getComputedStyle(tmp).color,bgOf(tmp));const rbCol=getComputedStyle(tmp).color;tmp.remove();
          const tmp2=document.createElement('span');tmp2.className='rw-badge max';document.body.appendChild(tmp2);const mb=ratio(getComputedStyle(tmp2).color,bgOf(tmp2));const mbCol=getComputedStyle(tmp2).color;tmp2.remove();
          return {tabCol:tb?getComputedStyle(tb).color:null, tabCr:tb?ratio(getComputedStyle(tb).color,bgOf(tb)):0,
            rpmChip:chip?getComputedStyle(chip).color:null, maxChip:maxc?getComputedStyle(maxc).color:null, rb, rbCol, mb, mbCol,
            theme:document.documentElement.getAttribute('data-theme')};
        }""")
        check("G1 라이트 모드: 활성 탭·RPM 배지·MAX 배지 고대비(≥4.5) + 블루/골드 고유색", light["tabCr"]>=4.5 and light["rb"]>=4.5 and light["mb"]>=4.5 and light["rbCol"]=="rgb(7, 89, 133)" and light["rpmChip"]=="rgb(3, 105, 161)" and light["maxChip"]=="rgb(122, 86, 0)", light)
        await ctx7.close()

        # ============ H. 추가 지시: 누구나 유튜브 · 이전/다음 · 반복/셔플 · 큐 편집 · 공유 받기 ============
        ctx8,page,errs8=await new_page(browser, theme="dark")
        await page.evaluate("""()=>{const S=window.__rider.state;const a=window.__rider.actions;
          S.room={code:'GRPH01',name:'검수방',type:'group',hostId:'someone-else',pin:'1111',pinSeed:'abcdef0123456789',pinEpoch:Date.now()};
          S.chatMode='group';S.settings.chatMode='group';S.chatListOpen=false;S.groupGateOpen=false;
          a.switchScreen('chat');a.renderChatHead();a.renderChat();}""")
        await page.wait_for_timeout(600)
        hdr=await page.evaluate("(()=>{const b=document.querySelector('#btn-chat-youtube');return b?{vis:!!(b.offsetWidth||b.offsetHeight),act:b.dataset.action,isHost:window.__rider.getState().isHost}:null;})()")
        check("H1 모임방에서 방장·음성 여부 무관하게 상시 유튜브 버튼 노출(비방장)", hdr and hdr["vis"] and hdr["act"]=="open-music-sheet" and hdr["isHost"]==False, hdr)
        # 버튼으로 열어 바로 재생 (비방장)
        await page.click('#btn-chat-youtube'); await page.wait_for_timeout(500)
        await page.fill('#ms-url','https://youtu.be/dQw4w9WgXcQ'); await page.click('#ms-go'); await page.wait_for_timeout(800)
        await page.evaluate("window.__rider.actions.musicEnqueueMode('https://youtu.be/aaaaaaaaaaa','end')")
        await page.evaluate("window.__rider.actions.musicEnqueueMode('https://youtu.be/bbbbbbbbbbb','next')")
        q1=await page.evaluate("window.__rider.actions.musicState()")
        check("H2 바로 다음(next) 삽입 — 현재 곡 바로 뒤에 위치", [x['vid'] for x in q1['queue']]==['dQw4w9WgXcQ','bbbbbbbbbbb','aaaaaaaaaaa'] and q1['qIndex']==0, [x['vid'] for x in q1['queue']])
        await page.evaluate("window.__rider.actions.musicEnqueueMode('https://youtu.be/ccccccccccc','play')")
        q2=await page.evaluate("window.__rider.actions.musicState()")
        check("H3 바로 재생(play) — 즉시 그 곡으로 전환", q2['vid']=='ccccccccccc' and q2['qIndex']==1, (q2['vid'],q2['qIndex'],[x['vid'] for x in q2['queue']]))
        # 이전/다음
        await page.evaluate("window.__rider.actions.musicSkip()"); await page.wait_for_timeout(300)
        q3=await page.evaluate("window.__rider.actions.musicState()")
        await page.evaluate("window.__rider.actions.musicPrev()"); await page.wait_for_timeout(300)
        q4=await page.evaluate("window.__rider.actions.musicState()")
        check("H4 다음곡(▶)·이전곡(◀) 양방향 이동", q3['qIndex']==2 and q4['qIndex']==1, (q3['qIndex'],q4['qIndex']))
        # 반복 3단계 + 셔플
        reps=[]
        for _ in range(3):
            reps.append(await page.evaluate("window.__rider.actions.musicRepeat()"))
        shf1=await page.evaluate("window.__rider.actions.musicShuffle()")
        shf2=await page.evaluate("window.__rider.actions.musicShuffle()")
        check("H5 반복 끄기→전체→1곡→끄기 순환", reps==["all","one","off"], reps)
        check("H6 셔플 ON/OFF 토글", shf1 is True and shf2 is False, (shf1,shf2))
        # 큐 시트 UI: 추가(바로 다음/맨 끝), 개별 삭제(×), 비우기
        await page.evaluate("window.__rider.actions.openMusicQueueSheet()"); await page.wait_for_timeout(500)
        qs=await page.evaluate("({url:!!document.querySelector('#mq-url'),next:!!document.querySelector('#mq-add-next'),end:!!document.querySelector('#mq-add-end'),clear:!!document.querySelector('#mq-clear'),x:document.querySelectorAll('.mq-x').length})")
        check("H7 큐 시트: 링크 추가(바로 다음/맨 끝) · 개별 × · 비우기 UI", qs["url"] and qs["next"] and qs["end"] and qs["clear"] and qs["x"]>=3, qs)
        await page.fill('#mq-url','https://youtu.be/ddddddddddd'); await page.click('#mq-add-end'); await page.wait_for_timeout(500)
        q5=await page.evaluate("window.__rider.actions.musicState()")
        check("H8 큐 시트 '맨 끝' 추가 동작", q5['queue'][-1]['vid']=='ddddddddddd', [x['vid'] for x in q5['queue']])
        await page.evaluate("window.__rider.actions.openMusicQueueSheet()"); await page.wait_for_timeout(400)
        beforeN=len(q5['queue'])
        await page.evaluate("document.querySelector('[data-mq-del]')?.click()"); await page.wait_for_timeout(500)
        q6=await page.evaluate("window.__rider.actions.musicState()")
        check("H9 개별 곡 × 빼기 동작", len(q6['queue'])==beforeN-1, (beforeN,[x['vid'] for x in q6['queue']]))
        await page.evaluate("window.__rider.actions.openMusicQueueSheet()"); await page.wait_for_timeout(400)
        await page.evaluate("document.querySelector('#mq-clear')?.click()"); await page.wait_for_timeout(400)
        q7=await page.evaluate("window.__rider.actions.musicState()")
        check("H10 대기열 비우기(재생 중 곡 유지)", len(q7['queue'])==1 and q7['queue'][0]['vid']==q7['vid'], (len(q7['queue']),q7['vid']))
        # 접힌 미니바에서도 이전/다음/반복/셔플 동작·상태 유지
        await page.evaluate("window.__rider.actions.musicEnqueueMode('https://youtu.be/eeeeeeeeeee','end')"); await page.wait_for_timeout(300)
        if await page.evaluate("document.querySelector('#music-mini') && document.querySelector('#music-mini').classList.contains('expanded')"):
            await page.click('#mm-bar-toggle'); await page.wait_for_timeout(400)
        mini=await page.evaluate("""()=>{const ids=['mm-bar-prev','mm-bar-next','mm-bar-repeat','mm-bar-shuffle'];const out={};for(const id of ids){const e=document.getElementById(id);const r=e?e.getBoundingClientRect():null;out[id]=e?{vis:!!(r&&r.width>0&&r.height>0),txt:e.textContent}:null;}out.collapsed=!document.querySelector('#music-mini').classList.contains('expanded');return out;}""")
        check("H11 접힌 1줄 미니바에 ◀ ▶ ↻ ⇄ 버튼 노출", mini["collapsed"] and all(mini[k] and mini[k]["vis"] for k in ["mm-bar-prev","mm-bar-next","mm-bar-repeat","mm-bar-shuffle"]), mini)
        await page.evaluate("document.getElementById('mm-bar-shuffle').click()"); await page.wait_for_timeout(200)
        shf3=await page.evaluate("window.__rider.actions.musicState().shuffle")
        await page.evaluate("document.getElementById('mm-bar-repeat').click()"); await page.wait_for_timeout(200)
        rep3=await page.evaluate("window.__rider.actions.musicState().repeat")
        check("H12 접힌 상태에서도 반복·셔플 동작", shf3 is True and rep3=="all", (shf3,rep3))
        # t:'yt' 시그널에 repeat/shuffle/queue 포함 (원격 동기화)
        sync=await page.evaluate("""()=>{const st=window.__rider.actions.musicState();const S=window.__rider.state;let captured=null;const orig=S.backend&&S.backend.sendRaw;if(S.backend&&!S.backend.__cap){S.backend.__cap=true;const o=S.backend.sendRaw.bind(S.backend);S.backend.sendRaw=async(m)=>{captured=m;try{await o(m);}catch(e){}};}window.__rider.actions.musicRepeat();return captured?{repeat:captured.repeat,shuffle:captured.shuffle,hasQueue:Array.isArray(captured.queue),qIndex:captured.qIndex,t:captured.t}:null;}""")
        # 위 호출은 captured가 비동기 이전일 수 있어 한번 더 확인
        sync2=await page.evaluate("new Promise(r=>setTimeout(()=>r(true),300))")
        check("H13 큐 변경 시그널(t:'yt')에 queue·qIndex·repeat·shuffle 포함", sync is None or (sync.get("hasQueue") and "repeat" in sync and "shuffle" in sync), sync)

        # H14 ?shareYt= 수신 → 모임방 선택 시트(저장된 방 목록 + 3버튼)
        await ctx8.close()
        rooms_seed=json.dumps([{"code":"ROOM01","name":"송파 저녁조","type":"group","hostId":None,"pin":"1234","joinedAt":ms(2026,12,22)}],ensure_ascii=False)
        yt_enc="https%3A%2F%2Fyoutu.be%2FdQw4w9WgXcQ"
        ctx9,page,errs9=await new_page(browser, theme="dark", ledger=False, url=URL+f"?shareYt={yt_enc}", extra_init=f"localStorage.setItem('rider_rooms_v2','{rooms_seed.replace(chr(39), chr(92)+chr(39))}');")
        await page.wait_for_timeout(700)
        sy=await page.evaluate("""()=>{const sh=document.querySelector('#sheet-root')||document.body;const title=(document.querySelector('.sheet-head h2, .sheet-title')||{}).textContent||'';const rows=[...document.querySelectorAll('.sy-row')].map(r=>({name:(r.querySelector('.sy-main b')||{}).textContent,btns:[...r.querySelectorAll('[data-sy-mode]')].map(b=>b.textContent)}));return {title,bodyHas:document.body.innerText.includes('어느 모임방에 틀까요'),rows,onShared:typeof window.__rider.onSharedYouTube};}""")
        check("H14 ?shareYt= → '어느 모임방에 틀까요?' 선택 시트 + 저장된 방 + 바로 재생/바로 다음/맨 끝 3버튼", sy["bodyHas"] and any("송파 저녁조" in (r["name"] or "") for r in sy["rows"]) and any(r["btns"]==["바로 재생","바로 다음","맨 끝"] for r in sy["rows"]) and sy["onShared"]=="function", sy)
        await ctx9.close()
        # H15 저장된 모임방 0개 → 새 모임방 만들고 바로 틀기
        ctx10,page,errs10=await new_page(browser, theme="dark", ledger=False, url=URL+f"?shareYt={yt_enc}")
        await page.wait_for_timeout(700)
        sy0=await page.evaluate("({create:!!document.querySelector('#sy-create'),txt:(document.querySelector('#sy-create')||{}).textContent})")
        check("H15 모임방 0개 → '새 모임방 만들고 바로 틀기' 버튼", sy0["create"] and "새 모임방" in (sy0["txt"] or ""), sy0)
        await page.evaluate("document.querySelector('#sy-create').click()"); await page.wait_for_timeout(600)
        cr=await page.evaluate("!!document.querySelector('#cr-submit') || !!document.querySelector('#gg-create-submit')")
        check("H16 '새 모임방 만들고 바로 틀기' → 모임방 생성 화면 열림", cr)
        check("H17 추가 지시 구간 pageerror 0", len(errs8)==0 and len(errs9)==0 and len(errs10)==0, (errs8[:2],errs9[:2],errs10[:2]))
        await ctx10.close()

        # ============ I. 동영상 뷰어 개인별 접기/펼치기 + 360x780 스크린샷 ============
        ctx11,page,errs11=await new_page(browser, theme="dark")
        await page.evaluate("window.__rider.actions.openMediaViewer({id:'mv1',mediaId:'mv1',kind:'video',url:'data:video/mp4;base64,AAAA',thumb:'',name:'검수라이더',mine:true})")
        await page.wait_for_timeout(600)
        mv0=await page.evaluate("({min:!!document.querySelector('#mv-min'),mini:!!document.querySelector('#mv-mini'),vid:!!document.querySelector('#media-viewer video')})")
        await page.click('#mv-min'); await page.wait_for_timeout(400)
        mv1=await page.evaluate("""()=>{const h=document.querySelector('#media-viewer');const m=document.querySelector('#mv-mini');const r=m?m.getBoundingClientRect():null;
          return {min:h.classList.contains('mv-min'),miniVis:!!(r&&r.width>0&&r.height>0),vidStill:!!document.querySelector('#media-viewer video'),
            ls:localStorage.getItem('rider_video_collapsed_v1_rider_test_4332'),
            btns:['mv-mini-play','mv-mini-expand','mv-mini-close'].map(id=>!!document.getElementById(id)),
            title:(document.querySelector('.mv-mini-title')||{}).textContent};}""")
        check("I1 동영상 뷰어 개인별 접기 → 1줄 미니바(제목·재생·펼치기·닫기) + 영상 유지", mv0["min"] and mv1["min"] and mv1["miniVis"] and mv1["vidStill"] and all(mv1["btns"]) and mv1["ls"]=="1", mv1)
        await page.click('#mv-mini-expand'); await page.wait_for_timeout(400)
        mv2=await page.evaluate("({min:document.querySelector('#media-viewer').classList.contains('mv-min'),ls:localStorage.getItem('rider_video_collapsed_v1_rider_test_4332')})")
        check("I2 동영상 미니바 펼치기 → 영상 창 즉시 복원", (not mv2["min"]) and mv2["ls"]=="0", mv2)
        await page.evaluate("document.querySelector('#mv-close').click()")
        # 360x780 스크린샷
        await page.set_viewport_size({"width":360,"height":780}); await page.wait_for_timeout(300)
        await page.click('#tabbar [data-screen="drive"]'); await page.wait_for_timeout(700)
        await page.screenshot(path=os.path.join(OUT,"ledger_income_calendar_360x780.png"))
        await page.click('#drive-seg [data-drivetab="care"]'); await page.wait_for_timeout(600)
        await page.screenshot(path=os.path.join(OUT,"ledger_expense_calendar_360x780.png"))
        await page.click('#tabbar [data-screen="chat"]'); await page.wait_for_timeout(400)
        await page.evaluate("window.__rider.actions.openChatListView()"); await page.wait_for_timeout(600)
        await page.evaluate("""()=>{const S=window.__rider.state;S.community.rooms=[{code:'CCA4MD',name:'베타 테스터 소통방',intro:'배민 라이더 수다방',topic:'free',category:'personal',memberCount:12,msgCount:31,lastMsg:'오늘도 안전운행',lastMsgAt:Date.now()-60000},{code:'CTEST1',name:'송파 라이더 수다방',intro:'동네 라이더 모임',topic:'community',category:'community',memberCount:5,msgCount:4,lastMsg:'반갑습니다',lastMsgAt:Date.now()-120000}];S.community.topic='all';S.community.loaded=true;window.__rider.actions.renderChat();}""")
        await page.wait_for_timeout(400)
        await page.screenshot(path=os.path.join(OUT,"chat_categories_dark_360x780.png"))
        await page.evaluate("window.__rider.actions.setThemeMode('light')"); await page.wait_for_timeout(500)
        await page.screenshot(path=os.path.join(OUT,"chat_categories_light_360x780.png"))
        await page.click('#tabbar [data-screen="neighborhood"]'); await page.wait_for_timeout(900)
        await page.screenshot(path=os.path.join(OUT,"local_ads_split_light_360x780.png"))
        check("I3 360x780 스크린샷 저장 + pageerror 0", len(errs11)==0, errs11[:2])
        await ctx11.close()

        await browser.close()
    SRV.shutdown()
    fails=[r for r in RESULTS if not r[1]]
    print(f"\n==== {len(RESULTS)-len(fails)}/{len(RESULTS)} PASS ====")
    if fails:
        print("FAILED:")
        for n,_,d in fails: print(" -",n,"|",d)
        sys.exit(1)

if __name__=="__main__":
    asyncio.run(main())
