#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.45 — Playwright E2E (360x780 · 야간/주간 · 중복/문구/지도핀/날씨/포춘/채팅아바타/윙커사운드)"""
import asyncio, functools, http.server, json, socketserver, threading, sys, os
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = "/workspace/work/pages-repo/rider"
PORT = 8845
WS = Path("/workspace/scratch/v4345"); WS.mkdir(parents=True, exist_ok=True)
UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
SRV = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()

BASE_ECON = {"v":1,"max":0,"rpm":3,"inventory":{},"equipped":{"border":"bd_classic","bubble":"bb_standard","title":"tt_rookie","skin":"sk_deepblack","badge":"","effect":"ef_gold_shimmer"},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""},"ledger":[]}

def init_script(profile=True, fortune_seen=True, pending_ref=None, extra=""):
    seed = {"profile": profile, "econ": BASE_ECON, "fortune_seen": fortune_seen, "pending_ref": pending_ref, "extra": extra}
    return """
try{
  if(localStorage.getItem('rider_seeded_v4345')!=='1'){
    localStorage.setItem('rider_seeded_v4345','1');
    var S=%s;
    if(S.profile){
      localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4345', name:'검수라이더', bike:'PCX', photo:''}));
      localStorage.setItem('rider_chat_policy_agreed_v1','1');
      localStorage.setItem('rider_econ_v1', JSON.stringify(S.econ));
      localStorage.setItem('rider_settings_v1', JSON.stringify({theme:'dark', uiSound:true, haptics:false}));
      localStorage.setItem('rider_dev_note_seen_v1','1');
    }
    if(S.fortune_seen){ localStorage.setItem('mxm_fortune_seen_day','2026-12-23'); }
    if(S.pending_ref){ localStorage.setItem('mxm_pending_ref', S.pending_ref); }
    %s
  }
}catch(e){}
""" % (json.dumps(seed, ensure_ascii=False), extra)

RESULTS = []
def chk(name, cond, detail=""):
    RESULTS.append((name, bool(cond)))
    print(("PASS  " if cond else "FAIL  ") + name + (" · " + str(detail) if detail != "" else ""))

async def new_page(b, url=None, init=""):
    ctx = await b.new_context(viewport={"width":360,"height":780}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
    page = await ctx.new_page()
    async def _wd_route(route):
        if "/api/econ/profile/" in route.request.url:
            await route.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin":"*"}, body='{"ok":true,"profile":{"nickname":"초대왕"}}')
        else:
            await route.abort()
    await ctx.route("https://mxm-rider-api.mxm-rider.workers.dev/**", _wd_route)
    await page.add_init_script(init)
    errs = []
    page.on("pageerror", lambda e: errs.append("PAGEERR: " + str(e)))
    page.on("console", lambda m: errs.append("CONSOLE_ERR: " + m.text) if m.type == "error" else None)
    await page.goto(url or f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded", timeout=30000)
    await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    await page.wait_for_timeout(800)
    return ctx, page, errs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True, args=["--no-sandbox","--autoplay-policy=no-user-gesture-required"])

        # ── A. 친구 초대: 중복 카드 삭제 · 문구 · ?ref= readonly 잠금 ──
        ctx, page, errs = await new_page(b, f"http://127.0.0.1:{PORT}/index.html?ref=RIDERTESTREF123", init_script(pending_ref="RIDERTESTREF123"))
        await page.evaluate("()=>{try{navigator.clipboard.writeText=async(t)=>{window.__copied=t;};}catch(e){}}")
        await page.evaluate("()=>window.__rider.actions.openChatList()")
        await page.wait_for_timeout(400)
        await page.evaluate("()=>document.querySelector('#cc-invite-hub').click()")
        await page.wait_for_timeout(500)
        inv = await page.evaluate("""()=>{
          const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop();
          if(!sh) return null;
          const inp=sh.querySelector('#invh-ref-code');
          const t=sh.innerText||'';
          return {cards:sh.querySelectorAll('.card').length, txt:t,
            value:inp?inp.value:null, readonly:inp?inp.readOnly:null, ariaRO:inp?inp.getAttribute('aria-readonly'):null,
            badge:sh.querySelector('#invh-ref-auto')?.textContent||'',
            dup:t.includes('맥시멈 라이더 앱 공유')||t.includes('카톡으로 보내기')||t.includes('맥시멈 라이더 앱 추천 공유'),
            cap:t.includes('최대 5명'), want:t.includes('초대한 친구가 첫 배달 완료 후 운행을 종료하면 서로 +600 RPM!')&&t.includes('인원 제한 없음')};
        }""")
        chk("[초대] 시트 열림·카드 2개만(중복 앱공유 카드 삭제)", inv and inv["cards"]==2 and not inv["dup"], f"cards={inv and inv['cards']} dup={inv and inv['dup']}")
        chk("[초대] '첫 배달 완료 후 운행 종료' · '인원 제한 없음' 문구 · '최대 5명' 0건", inv and inv["want"] and not inv["cap"], "")
        chk("[초대] ?ref= 자동 입력 · readonly · aria-readonly · 배지", inv and inv["value"]=="RIDERTESTREF123" and inv["readonly"] is True and inv["ariaRO"]=="true" and inv["badge"].startswith("초대 링크로 자동 연결됨"), f"{inv and inv['value']} ro={inv and inv['readonly']} badge={inv and inv['badge']}")
        await page.screenshot(path=str(WS/"invite_clean_v4345_360.png"))
        # 초대 링크 복사 → 고유 uid 바인딩 확인
        await page.evaluate("()=>{const sh=[...document.querySelectorAll('.sheet')].filter(x=>x.getBoundingClientRect().width>0).pop(); const b=[...sh.querySelectorAll('button')].find(x=>/초대 링크 복사/.test(x.innerText||'')); if(b)b.click();}")
        await page.wait_for_timeout(400)
        copied = await page.evaluate("()=>window.__copied||''")
        chk("[초대] 초대 링크 = ?invite=<uid>&ref=<uid> 강제 바인딩", "invite=rider_test_4345" in copied and "ref=rider_test_4345" in copied, copied[:90])
        chk("[초대] pageerror 0", len([e for e in errs if e.startswith("PAGEERR")])==0, errs[:2])
        await ctx.close()

        # ── B. 하루 1회 포춘쿠키 자동 팝업 ──
        ctx, page, errs = await new_page(b, init=init_script(fortune_seen=False))
        await page.wait_for_timeout(2400)
        f1 = await page.evaluate("""()=>{const m=document.querySelector('#fortune-modal'); const vis=!!m&&!m.classList.contains('hidden')&&m.getBoundingClientRect().width>0; return {vis, seen:localStorage.getItem('mxm_fortune_seen_day'), txt:(m?.innerText||'').slice(0,160)};}""")
        chk("[포춘] 하루 첫 진입 자동 팝업 1회", f1["vis"], f1["txt"][:60])
        await page.screenshot(path=str(WS/"fortune_daily_v4345_360.png"))
        # 닫기 → 당일 재표시 0
        await page.evaluate("()=>{const m=document.querySelector('#fortune-modal'); const btns=[...m.querySelectorAll('button')]; (btns.find(x=>/확인|닫기|오늘의 운세 보기|뽑기/.test(x.innerText||''))||btns[btns.length-1])?.click();}")
        await page.wait_for_timeout(400)
        seen = await page.evaluate("()=>localStorage.getItem('mxm_fortune_seen_day')")
        await page.reload(wait_until="domcontentloaded")
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        await page.wait_for_timeout(2200)
        f2 = await page.evaluate("()=>{const m=document.querySelector('#fortune-modal'); return !m||m.classList.contains('hidden')||m.getBoundingClientRect().width===0;}")
        chk("[포춘] 닫으면 mxm_fortune_seen_day 저장 · 같은 날 재표시 0", bool(seen) and f2, f"seen={seen}")
        chatFort = await page.evaluate("()=>{window.__rider.actions.openChatList(); return new Promise(r=>setTimeout(()=>r((document.body.innerText.match(/오늘의 운세/g)||[]).length),300));}")
        chk("[포춘] 채팅 화면 '오늘의 운세' 상시 버튼 0건", chatFort == 0, chatFort)
        await ctx.close()

        # ── C. 채팅방 목록: 온라인 N명 · 총 M명 + 겹침 미니 아바타(컬러/이니셜만) ──
        ctx, page, errs = await new_page(b, init=init_script())
        await page.evaluate("""()=>{
          try{
            const S=window.__rider.state;
            S.regionLive = { 'seoul-songpa': { 'k1': Date.now(), 'k2': Date.now(), 'k3': Date.now() } };
            S.community = S.community||{}; S.community.rooms=[{code:'C123456',name:'송파 수다방',intro:'수다',topic:'free',category:'community',memberCount:12,msgCount:34,lastMsg:'안녕하세요',lastMsgAt:Date.now(),hasPassword:false,ownerName:'라이더',onlineCount:3,onlineAvatars:[{i:'김',k:'aa11bb'},{i:'이',k:'cc22dd'},{i:'박',k:'ee33ff'}]}];
            window.__rider.actions.openChatList();
          }catch(e){console.error(e);}
        }""")
        await page.wait_for_timeout(700)
        cl = await page.evaluate("""()=>{
          const rows=[...document.querySelectorAll('.cc-row')];
          return rows.map(r=>({txt:(r.innerText||'').replace(/\\n/g,' | ').slice(0,140), people:r.querySelectorAll('.cc-people').length, avs:r.querySelectorAll('.cc-mini-av').length, bgAvs:[...r.querySelectorAll('.cc-mini-av')].filter(a=>getComputedStyle(a).backgroundImage!=='none').length}));
        }""")
        community = [r for r in cl if "송파 수다방" in r["txt"]]
        region = [r for r in cl if "송파구" in r["txt"]]
        chk("[채팅목록] 커뮤니티 카드 '온라인 3명 · 총 12명' + 미니 아바타 3", bool(community) and "온라인 3명 · 총 12명" in community[0]["txt"] and community[0]["avs"]==3, community[0]["txt"] if community else "none")
        chk("[채팅목록] 공개방 아바타 실사진 0건(이니셜/컬러만)", bool(community) and community[0]["bgAvs"]==0, community[0]["bgAvs"] if community else "none")
        chk("[채팅목록] 지역방 카드 '온라인 3명' 이상 표시", bool(region) and "온라인" in region[0]["txt"], region[0]["txt"] if region else "none")
        await page.screenshot(path=str(WS/"chat_list_avatars_v4345_360.png"))
        chk("[채팅목록] 하단 탭 채팅 아이콘 꼬리 오른쪽 반전(scale -1 1)", await page.evaluate("()=>!!document.querySelector('#tab-chat svg g[transform=\"translate(24 0) scale(-1 1)\"]')"), True)
        await ctx.close()

        # ── D. 지도 홈: 중복 채팅 제거 · 포디움 랭킹 · 날씨 현위치 기준 · 지도 핀 별명 ──
        ctx, page, errs = await new_page(b, init=init_script())
        d = await page.evaluate("""()=>{
          const out={};
          out.chatBar = !!document.querySelector('#map-chat-btn');
          out.rankBtn = document.querySelector('#map-rank-btn svg')?.innerHTML||'';
          out.lgRank = document.querySelector('#lg-rank-btn svg')?.innerHTML||'';
          return out;
        }""")
        chk("[지도] 운행 시작 위 중복 채팅 바 제거(하단 탭 1곳)", d["chatBar"] is False, d["chatBar"])
        chk("[랭킹] 지도·장부 포디움(3단 시상대) 라인 SVG", "M3.5 20.5h17" in d["rankBtn"] and "M3.5 20.5h17" in d["lgRank"], "podium")
        # 날씨 팝업
        await page.evaluate("()=>document.querySelector('#map-weather')?.click()")
        await page.wait_for_timeout(300)
        wz = await page.evaluate("""()=>{const src=document.querySelector('#mw-pop-src'); const b=document.querySelector('#map-weather'); return {src:src?src.textContent:'', aria:b?b.getAttribute('aria-label'):'', title:b?b.title:'', vis:!document.querySelector('#mw-pop').classList.contains('hidden')};}""")
        chk("[날씨] 팝업 상단 '현위치 기준 · <지역>' 표기", wz["vis"] and wz["src"].startswith("현위치 기준 · ") and "현위치 기준" in wz["aria"] and "현위치 기준" in wz["title"], wz["src"])
        await page.evaluate("()=>document.querySelector('#map-weather')?.click()")
        # 지도 핀 별명 (내 핀 + 친구 핀)
        pin = await page.evaluate("""()=>{
          try{
            const S=window.__rider.state;
            const now=Date.now();
            S.room={code:'TESTROOM',name:'테스트방'}; S.chatMode='group';
            S.myPos={lat:37.5000,lng:127.1000,accuracy:10,heading:0,speed:12,at:now};
            const arr=(S.state&&Array.isArray(S.state.members))?S.state.members:(S.state.members=[]);
            arr.splice(0, arr.length,
              {id:'me_1',me:true,name:'배부장',online:true,lat:37.5,lng:127.1,updatedAt:now,color:'#E5B935'},
              {id:'f_1',name:'라이더킹',online:true,lat:37.5006,lng:127.1006,updatedAt:now,color:'#38BDF8',look:{border:'bd_classic',effect:'ef_gold_shimmer',title:'tt_rookie',bubble:'bb_standard'}}
            );
            window.__rider.actions.renderMapOverlays();
            return 'ok';
          }catch(e){return 'err:'+e.message;}
        }""")
        pins = await page.evaluate("""()=>{
          const meNick=document.querySelector('.mk-me-wrap .mk-me-nick');
          const meTag=document.querySelector('.mk-me-wrap .mk-me-tag');
          const meTitle=document.querySelector('.mk-me-wrap .mk-me-title');
          const fName=document.querySelector('.mk-friend-wrap .mk-name');
          const fTitle=document.querySelector('.mk-friend-wrap .mk-friend-title');
          const box=(e)=>e?e.getBoundingClientRect().toJSON():null;
          return {meNick:meNick?meNick.textContent:null, meEffect:meNick?meNick.className:null, meTag:box(meTag), meTitle:box(meTitle),
            fName:fName?fName.textContent:null, fTitle:fTitle?fTitle.textContent:null, fNameBox:box(fName), fTitleBox:box(fTitle)};
        }""")
        chk("[지도핀] 내 핀 닉네임 '배부장' + 닉네임 이펙트 반영", pins["meNick"]=="배부장" and "nke-ef_gold_shimmer" in (pins["meEffect"] or ""), f"{pins['meNick']} {pins['meEffect']}")
        chk("[지도핀] 친구 핀 별명 '라이더킹' + 칭호 2단(겹침 0)", pins["fName"]=="라이더킹" and pins["fTitle"] and pins["fTitleBox"]["bottom"] <= pins["fNameBox"]["top"]+1, f"{pins['fName']} titleBottom={pins['fTitleBox'] and round(pins['fTitleBox']['bottom'],1)} nameTop={pins['fNameBox'] and round(pins['fNameBox']['top'],1)}")
        chk("[지도핀] 내 닉네임 알약·칭호 알약 2단(겹침 0)", pins["meTag"] and pins["meTitle"] and pins["meTitle"]["bottom"] <= pins["meTag"]["top"]+1, f"titleBottom={pins['meTitle'] and round(pins['meTitle']['bottom'],1)} tagTop={pins['meTag'] and round(pins['meTag']['top'],1)}")
        joined = str(pins["meNick"] or "") + " " + str(pins["fName"] or "")
        chk("[지도핀] 실명·이메일·전화·실사진 미노출(별명만)", all(k not in joined for k in ["@","010","rider_test"]), joined)
        await page.screenshot(path=str(WS/"map_pins_v4345_360.png"))
        await ctx.close()

        # ── E. 윙커 사운드: 원본 복사·선로딩·똑/딱 분기 ──
        ctx, page, errs = await new_page(b, init=init_script())
        snd = await page.evaluate("""async ()=>{
          try{
            window.__riderSound.unlock && window.__riderSound.unlock();
            window.__riderSound.warm && window.__riderSound.warm();
            await new Promise(r=>setTimeout(r,1500));
            window.__riderSfx('tap');
            const tap=window.__riderSound.state();
            await new Promise(r=>setTimeout(r,80));
            window.__riderSfx('cancel');
            const cx=window.__riderSound.state();
            window.__riderSfx('share');
            const sh=window.__riderSound.state();
            return {tapKind:tap.lastKind, tapFam:tap.lastFamily, cancelKind:cx.lastKind, cancelFam:cx.lastFamily, shareFam:sh.lastFamily, wr:tap.winkerReady, wb:tap.winkerBuffers};
          }catch(e){return {err:String(e)};}
        }""")
        chk("[윙커] 원본 선로딩(winkerReady·ddok/ddak 버퍼)", snd.get("wr") is True and snd.get("wb",{}).get("ddok") and snd.get("wb",{}).get("ddak"), snd)
        chk("[윙커] 열기=똑(tap→winker-ddok) · 닫기=딱(cancel→winker-ddak) · 공유=똑", snd.get("tapFam")=="winker-ddok" and snd.get("cancelFam")=="winker-ddak" and snd.get("shareFam")=="winker-ddok", f"{snd.get('tapFam')}/{snd.get('cancelFam')}/{snd.get('shareFam')}")
        # 파일 SHA-256 동일
        import hashlib
        pairs = [("/workspace/downloads/winker_single_ddok_open.mp3","/workspace/work/pages-repo/rider/assets/sfx/winker_ddok.mp3"),
                 ("/workspace/downloads/winker_single_ddak_close.mp3","/workspace/work/pages-repo/rider/assets/sfx/winker_ddak.mp3")]
        same = all(os.path.exists(a) and os.path.exists(c) and hashlib.sha256(open(a,'rb').read()).hexdigest()==hashlib.sha256(open(c,'rb').read()).hexdigest() for a,c in pairs)
        chk("[윙커] 원본 파일 무손실 복사(SHA-256 동일)", same, "")
        # 라디오 볼륨 터치 CSS
        await page.evaluate("()=>window.__rider.actions.openRadioSheet()")
        await page.wait_for_timeout(500)
        vol = await page.evaluate("""()=>{const el=document.querySelector('#radio-vol'); if(!el)return {ok:false}; const cs=getComputedStyle(el); const r=el.getBoundingClientRect(); return {ok:cs.touchAction==='none' && r.height>=44, touch:cs.touchAction, h:r.height};}""")
        chk("[라디오 볼륨] 슬라이더 touch-action:none · 터치 높이 >=44px", vol.get("ok") is True, vol)
        await page.screenshot(path=str(WS/"radio_volume_v4345_360.png"))
        await ctx.close()

        # ── F. 주간/야간 360x640 · 360x780 기하(오버플로·가로 스크롤 0) ──
        for h, theme in [(640,"dark"),(780,"dark"),(780,"light")]:
            ctx2 = await b.new_context(viewport={"width":360,"height":h}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
            pg = await ctx2.new_page()
            await pg.add_init_script(init_script(extra="localStorage.setItem('rider_theme_v1','%s');"%theme))
            await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded", timeout=30000)
            await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
            await pg.wait_for_timeout(700)
            g = await pg.evaluate("()=>({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, tab:!!document.querySelector('#tab-chat')})")
            chk(f"[기하] {h}px {theme} — 가로 스크롤 0(무넘침)", g["sw"] <= g["cw"]+1 and g["tab"], f"scrollW={g['sw']} clientW={g['cw']}")
            await ctx2.close()

        await b.close()

    ok = sum(1 for _, c in RESULTS if c); total = len(RESULTS)
    print("\n" + ("✅" if ok == total else "❌") + f" E2E v4.3.45: {ok}/{total} PASS")
    for n, c in RESULTS:
        if not c: print("  FAIL:", n)
    return 0 if ok == total else 1

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
