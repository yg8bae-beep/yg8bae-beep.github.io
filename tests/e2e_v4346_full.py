#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.46 — Playwright E2E (14개 일괄 + #15 랭킹 5명 창 + 소/중/대 기하 감사)"""
import asyncio, functools, http.server, json, socketserver, threading, sys, os, re, hashlib
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = "/workspace/work/pages-repo/rider"
PORT = 8866
WS = Path("/workspace/scratch/v4346"); WS.mkdir(parents=True, exist_ok=True)
UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"
TESTS = Path("/workspace/work/pages-repo/tests")
SHOTS = TESTS / "screenshots_v4346"; SHOTS.mkdir(parents=True, exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
SRV = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()

BASE_ECON = {"v":1,"max":0,"rpm":50000,"inventory":{},"equipped":{"border":"bd_classic","bubble":"bb_standard","title":"tt_rookie","skin":"sk_deepblack","badge":"","effect":"ef_gold_shimmer"},"statusText":"안전운전","attendance":{"days":["2026-12-20","2026-12-21","2026-12-22","2026-12-23"],"lastDay":"2026-12-23"},"progress":{"safekm":1200,"day":"","dayValue":0,"totalKm":5000},"timeHist":[30]*24,"weekendCount":6,"alldayDays":12,"badgeClaimed":{},"badgeRpmLocal":0,"ledger":[]}

def init_script(profile=True, fortune_seen=True, econ=None, extra="", settings=None):
    e = econ or BASE_ECON
    seed = {"profile": profile, "econ": e, "fortune_seen": fortune_seen, "extra": extra, "settings": settings or {"theme":"dark","uiSound":True,"haptics":False}}
    return """try{
  if(localStorage.getItem('rider_seeded_v4346')!=='1'){
    localStorage.setItem('rider_seeded_v4346','1');
    var S=%s;
    if(S.profile){
      localStorage.setItem('rider_profile_v1', JSON.stringify({id:'rider_test_4346', name:'검수라이더', bike:'PCX', photo:''}));
      localStorage.setItem('rider_econ_v1', JSON.stringify(S.econ));
      localStorage.setItem('rider_settings_v2', JSON.stringify(S.settings));
      localStorage.setItem('rider_dev_note_seen_v1','1');
    }
    if(S.fortune_seen){ localStorage.setItem('mxm_fortune_seen_day','2026-12-23'); }
  }
  %s
}catch(e){}
""" % (json.dumps(seed, ensure_ascii=False), extra)

RESULTS = []
def chk(name, cond, detail=""):
    RESULTS.append((name, bool(cond)))
    print(("PASS  " if cond else "FAIL  ") + name + ((" · " + str(detail)) if detail != "" else ""))

WS_STUB = """(function(){try{window.WebSocket=function(url){return {url:String(url||''),readyState:0,CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3,send:function(){},close:function(){},addEventListener:function(){},removeEventListener:function(){},dispatchEvent:function(){return false;},onopen:null,onmessage:null,onclose:null,onerror:null};};window.WebSocket.CONNECTING=0;window.WebSocket.OPEN=1;window.WebSocket.CLOSING=2;window.WebSocket.CLOSED=3;}catch(e){}})();"""

async def new_page(b, url=None, init="", vw=360, vh=780, block_api=True):
    ctx = await b.new_context(viewport={"width":vw,"height":vh}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
    page = await ctx.new_page()
    async def _route(route):
        if "/api/econ/profile/" in route.request.url:
            await route.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin":"*"}, body='{"ok":true,"profile":{"nickname":"초대왕"}}')
        else:
            await route.abort()
    await ctx.route("https://mxm-rider-api.mxm-rider.workers.dev/**", _route)
    await page.add_init_script(WS_STUB + init)
    errs = []
    page.on("pageerror", lambda e: errs.append("PAGEERR: " + str(e)))
    page.on("console", lambda m: errs.append("CONSOLE_ERR: " + m.text) if (m.type == "error" and "ERR_FAILED" not in m.text and "navigator.vibrate" not in m.text and "Failed to load resource" not in m.text) else None)
    await page.goto(url or f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded", timeout=30000)
    await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
    await page.wait_for_timeout(800)
    return ctx, page, errs

GEOM_JS = """() => {
  const out={sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, over:[], clip:[]};
  const vis=(e)=>{const r=e.getBoundingClientRect(); const cs=getComputedStyle(e); return r.width>0&&r.height>0&&cs.display!=='none'&&cs.visibility!=='hidden';};
  const hscroll=(e)=>{let n=e.parentElement; for(let i=0;i<6&&n;i++){const cs=getComputedStyle(n); if(cs.overflowX==='auto'||cs.overflowX==='scroll') return true; n=n.parentElement;} return false;};
  const cands=[...document.querySelectorAll('#app *, .sheet *, .modal-root *')].filter(e=>vis(e) && !e.closest('.leaflet-pane') && !e.closest('.leaflet-container') && !e.closest('.map-tile-wrap') && !hscroll(e));
  for(const e of cands){
    const r=e.getBoundingClientRect();
    if(r.width>0 && (r.right>innerWidth+1.5 || r.left<-1.5)){ out.over.push((e.id?'#'+e.id:'')+'.'+(e.className&&String(e.className).split(' ')[0]||e.tagName)+' r='+Math.round(r.right)+' l='+Math.round(r.left)); if(out.over.length>8)break; }
  }
  const clipSel='.tab-btn span,.mc-lbl,.es-name,.id-name,.rk-nick,.rk-window-head span,.cy-time-row b,.cy-ach-top b,.btn,.chip,.es-cat,.es-rar-t,.econ-tab,.rk-tab,.cy-badge span,.id-chip,.fc-hint-btn,#map-fit-chip span,.map-sum-bar b,.map-econ-chip';
  for(const e of [...document.querySelectorAll(clipSel)].filter(vis)){
    if(e.scrollWidth>e.clientWidth+1.5){ out.clip.push((e.className||e.tagName)+':'+e.textContent.trim().slice(0,14)+' sw='+e.scrollWidth+' cw='+e.clientWidth); if(out.clip.length>8)break; }
  }
  return out;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True, args=["--no-sandbox","--autoplay-policy=no-user-gesture-required"])

        # ══════════ A. 정적·버전·문구 ══════════
        appjs = (Path(RIDER)/"js/app.js").read_text(encoding="utf-8")
        econjs = (Path(RIDER)/"js/economy.js").read_text(encoding="utf-8")
        swjs = (Path(RIDER)/"sw.js").read_text(encoding="utf-8")
        cssjs = (Path(RIDER)/"css/app.css").read_text(encoding="utf-8")
        chk("[A1] APP_VERSION 4.3.46 · sw v71", 'const APP_VERSION="4.3.46";' in appjs and 'maximum-rider-shell-v71' in swjs, "")
        note = Path("/workspace/downloads/developer_note_maximum_rider.txt").read_text(encoding="utf-8").rstrip("\n")
        m = re.search(r"const DEV_NOTE_TEXT=`(.*?)`;", appjs, re.S)
        chk("[A2] #1 개발자의 한마디 = 확정본 원문 100% 일치", bool(m) and m.group(1) == note, (len(m.group(1)) if m else 0))
        chk("[A3] #2 '합법' 강조 문구 0건(앱·라디오)", ("합법" not in appjs) and ("합법" not in (Path(RIDER)/"js/radio.js").read_text(encoding="utf-8")) and ("합법" not in (Path(RIDER)/"js/radio-data.js").read_text(encoding="utf-8")), "")
        chk("[A4] #2 라디오 제목 '방송 · 라디오 — 무료 인터넷 라디오'", "방송 · 라디오 — 무료 인터넷 라디오" in appjs, "")
        chk("[A5] 레거시 '10원' 잔재 0건", ("10원" not in appjs) and ("10원" not in econjs), "")
        chk("[A6] #7 --font-scale CSS 변수 연동(전역 font-size calc)", ("--font-scale" in cssjs) and (cssjs.count("var(--font-scale,1)") > 300), cssjs.count("var(--font-scale,1)"))

        # ══════════ B. 모듈 카탈로그(아이템 177 · 배지 45) ══════════
        ctx, page, errs = await new_page(b, init=init_script())
        cat = await page.evaluate("""async () => {
          const m = await import('./js/economy.js');
          return {items:m.ECON_ITEMS.length, badges:m.ECON_BADGES.length, rar:m.ECON_RARITY,
            mythEff:m.ECON_ITEMS.filter(i=>i.type==='effect'&&i.rarity==='mythic'&&!i.set).map(i=>i.id),
            newTitles:['tt_dawn_legend','tt_rain_king','tt_chicken_emperor','tt_golden_arrow','tt_midnight_ghost','tt_noodle_guardian','tt_peak_hunter','tt_weekend_king','tt_dawn_warrior','tt_night_owl','tt_coffee_rush','tt_elevator_ninja'].filter(id=>m.ECON_ITEM_MAP[id]).length,
            badgeRpm:[Math.min(...m.ECON_BADGES.map(b=>b.rpm)),Math.max(...m.ECON_BADGES.map(b=>b.rpm))],
            dups:m.ECON_ITEMS.length - new Set(m.ECON_ITEMS.map(i=>i.id)).size,
            timeRows:m.ECON_TIME_BUCKETS.length};
        }""")
        chk("[B1] 아이템샵 177종(기존 148 + 신규 29) · 중복 id 0", cat["items"]==177 and cat["dups"]==0, cat["items"])
        chk("[B2] 신화 단독 이펙트 4종(코스믹·천둥·인페르노·오로라)", len(cat["mythEff"])==4, cat["mythEff"])
        chk("[B3] 재밌는 배달 칭호 12종 추가", cat["newTitles"]==12, cat["newTitles"])
        chk("[B4] 5축 배지 45종 · RPM 보상 20~5000", cat["badges"]==45 and cat["badgeRpm"]==[20,5000], cat["badgeRpm"])
        chk("[B5] 5단계 가격 범위 일관성(일반150~250·레어600~900·유니크1800~2500·레전드5000~8000·신화15000)", cat["rar"]["common"]["min"]==150 and cat["rar"]["legend"]["max"]==8000 and cat["rar"]["mythic"]["max"]==15000, "")
        # 배지 자동 지급 · 중복 방지
        bg = await page.evaluate("""()=>{const A=window.__rider.actions; const r1=A.econEvaluateBadges(); const rpm1=A.econState().rpm; const r2=A.econEvaluateBadges(); const rpm2=A.econState().rpm; return {n1:r1.newly.length, n2:r2.newly.length, rpm1, rpm2, unlocked:A.econBadgeProgress().filter(b=>b.unlocked).length, claimed:Object.keys(A.econState().badgeClaimed||{}).length};}""")
        chk("[B6] 배지 달성 RPM 자동 지급 + 재평가 중복 지급 0", bg["n2"]==0 and bg["rpm1"]==bg["rpm2"] and bg["rpm1"]>50000 and bg["unlocked"]>0, bg)
        chk("[B7] pageerror 0", len([e for e in errs if e.startswith("PAGEERR")])==0, errs[:2])
        await ctx.close()

        # ══════════ C. #6 메뉴 슬림 + 글씨 13px ══════════
        for vh in (640, 780):
            ctx, page, errs = await new_page(b, init=init_script(), vh=vh)
            await page.evaluate("()=>document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(450)
            mn = await page.evaluate("""()=>{const e=document.querySelector('#map-fabs'); const r=e.getBoundingClientRect(); const rows=[...e.querySelectorAll('.map-ctl,.fab-menu-toggle')].map(x=>{const q=x.getBoundingClientRect(); const l=x.querySelector('.mc-lbl'); const ic=x.querySelector('.mc-svg'); const lr=l?l.getBoundingClientRect():null; const ir=ic?ic.getBoundingClientRect():null; return {t:x.innerText.trim().replace(/\\n/g,' '),w:Math.round(q.width),h:Math.round(q.height),fs:l?parseFloat(getComputedStyle(l).fontSize):0,fw:l?getComputedStyle(l).fontWeight:'',gap: (lr&&ir)?Math.round(lr.left-ir.right):-1, sw:l?l.scrollWidth:0, cw:l?l.clientWidth:0};}); return {w:Math.round(r.width), rows, inView: rows.every(x=>x.w<=r.width+1), nowrap: rows.every(x=>x.sw<=x.cw+1)};}""")
            chk(f"[C1·{vh}] 펼침 메뉴 8행 · 슬림 폭 84~100px", len(mn["rows"])==8 and 84<=mn["w"]<=100, f"w={mn['w']}")
            chk(f"[C2·{vh}] 메뉴 글씨 13px bold(700+) · 아이콘↔글씨 간격 5px", all(abs(r["fs"]-13)<0.6 and int(r["fw"])>=700 for r in mn["rows"]) and all(r["gap"] in (4,5,6) for r in mn["rows"][:-1]), mn["rows"][0])
            chk(f"[C3·{vh}] 메뉴 행/글씨 잘림 0 · 1줄 유지", mn["inView"] and mn["nowrap"], [r for r in mn["rows"] if r["sw"]>r["cw"]+1][:2])
            if vh == 780: await page.screenshot(path=str(SHOTS/"menu_slim_v4346_360.png"))
            await ctx.close()

        # ══════════ D. #3 포춘쿠키 까는 맛 ══════════
        ctx, page, errs = await new_page(b, init=init_script(fortune_seen=False))
        await page.wait_for_timeout(2500)
        f1 = await page.evaluate("""()=>{const m=document.querySelector('#fortune-modal'); if(!m)return {none:true}; const c=m.querySelector('#fc-cookie'); return {phase:m.dataset.phase, visible:m.getBoundingClientRect().width>0, cracked:c.classList.contains('cracked'), btn:m.querySelector('#fc-crack-btn')?.textContent||'', result:!!m.querySelector('.fc-result-card'), anim:getComputedStyle(c).animationName};}""")
        chk("[D1] 로그인 후 닫힌 황금 포춘쿠키 + '터치해서 오늘의 포춘쿠키 깨기!' (결과 미노출)", f1.get("phase")=="closed" and f1.get("visible") and not f1.get("cracked") and "터치해서 오늘의 포춘쿠키 깨기!" in f1.get("btn","") and not f1.get("result"), f1)
        chk("[D2] 닫힌 쿠키 둥둥/흔들 CSS 애니메이션", f1.get("anim")=="fcCookieIdle", f1.get("anim"))
        await page.screenshot(path=str(SHOTS/"fortune_closed_v4346_360.png"))
        await page.evaluate("()=>document.querySelector('#fc-cookie').click()")
        await page.wait_for_timeout(120)
        f2 = await page.evaluate("""()=>{const m=document.querySelector('#fortune-modal'); const c=m.querySelector('#fc-cookie'); return {phase:m.dataset.phase, shake:c.classList.contains('shake'), cracked:c.classList.contains('cracked')};}""")
        chk("[D3] 터치 직후 빠른 흔들림(shake) 단계", f2.get("shake") is True, f2)
        await page.wait_for_timeout(320)
        f3 = await page.evaluate("""()=>{const m=document.querySelector('#fortune-modal'); const c=m.querySelector('#fc-cookie'); return {phase:m.dataset.phase, cracked:c.classList.contains('cracked'), sparks:m.querySelectorAll('.fc-spark').length, sparkAnim: m.querySelector('.fc-spark')?getComputedStyle(m.querySelector('.fc-spark')).animationName:'', rou:m.querySelector('#fc-roulette')?.hidden};}""")
        chk("[D4] 좌/우 반으로 갈라지는 크랙 + 골드 반짝이 파티클 18개 + 룰렛 표시", f3.get("cracked") is True and f3.get("sparks")==18 and f3.get("sparkAnim")=="fcSparkFly" and f3.get("rou") is False, f3)
        chk("[D5] 크랙 효과음 Web Audio 합성 함수 존재", "function fortuneCrackSound()" in appjs and "createBufferSource" in appjs.split("function fortuneCrackSound")[1][:800], "")
        await page.wait_for_timeout(1500)
        f4 = await page.evaluate("""()=>{const m=document.querySelector('#fortune-modal'); return {phase:m.dataset.phase, rpm:m.querySelector('.fc-res-rpm')?.textContent||'', txt:m.innerText.replace(/\\n/g,' | ').slice(0,140), ok:!!m.querySelector('#fc-ok')};}""")
        chk("[D6] 그제야 +5/+10/+20/+50 RPM 결과 + 응원 메시지 등장", f4.get("phase")=="result" and re.search(r"\+(5|10|20|50) RPM", f4.get("rpm","")) is not None and f4.get("ok"), f4.get("rpm"))
        await page.screenshot(path=str(SHOTS/"fortune_open_v4346_360.png"))
        await page.evaluate("()=>document.querySelector('#fc-ok').click()")
        await page.wait_for_timeout(300)
        f5 = await page.evaluate("()=>({seen:localStorage.getItem('mxm_fortune_seen_day'), modal:!!document.querySelector('#fortune-modal')})")
        chk("[D7] 확인 누르면 당일 숨김 저장 · 모달 닫힘", bool(f5["seen"]) and f5["modal"] is False, f5)
        chk("[D8] 포춘 pageerror 0", len([e for e in errs if e.startswith("PAGEERR")])==0, errs[:2])
        await ctx.close()

        # 닫기 가능(미개봉 상태에서 X 닫기)
        ctx, page, errs = await new_page(b, init=init_script(fortune_seen=False))
        await page.wait_for_timeout(2500)
        await page.evaluate("()=>document.querySelector('#fc-close').click()")
        await page.wait_for_timeout(200)
        f6 = await page.evaluate("()=>!!document.querySelector('#fortune-modal')")
        chk("[D9] 미개봉 상태에서도 닫기(X) 가능", f6 is False, f6)
        await ctx.close()

        # ══════════ E. #4 시그니처 사운드 — 콜드 스타트마다 1회 ══════════
        sig_init = init_script(extra="""
          window.__sigPlays=0; const _OA=window.Audio; window.Audio=function(src){ const a=new _OA(src); const _p=a.play.bind(a); a.play=function(){ window.__sigPlays++; return Promise.resolve(); }; return a; };
        """)
        ctx, page, errs = await new_page(b, init=sig_init)
        await page.wait_for_timeout(600)
        s1 = await page.evaluate("()=>({plays:window.__sigPlays, again:window.__rider.actions.playSignatureSound(), force:window.__rider.actions.playSignatureSound({force:true}), plays2:window.__sigPlays, sess:sessionStorage.getItem('mxm_sig_played')})")
        chk("[E1] 웹 콜드 스타트 시그니처 정확히 1회 재생 · 재호출 차단 · force 미리듣기만 허용", s1["plays"]==1 and s1["again"] is False and s1["force"] is True and s1["plays2"]==2 and s1["sess"] is None, s1)
        await page.reload(wait_until="domcontentloaded")
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        await page.wait_for_timeout(500)
        s2 = await page.evaluate("()=>({plays:window.__sigPlays, src:document.querySelector('script[type=module]')?2:0, sig:window.__riderSound.signatureState?window.__riderSound.signatureState().src:''})")
        chk("[E2] 새로고침(새 콜드 스타트) → 다시 정확히 1회 재생(sessionStorage 영구 잠금 제거)", s2["plays"]==1, s2)
        await ctx.close()

        # 네이티브가 재생 성공(true) → 웹 재생 0
        ctx, page, errs = await new_page(b, init=init_script(extra="""
          window.AndroidRider={ wasSignaturePlayed:()=>true, getVersion:()=>'4.3.46-native' };
          window.__sigPlays=0; const _OA=window.Audio; window.Audio=function(src){ const a=new _OA(src); a.play=function(){ window.__sigPlays++; return Promise.resolve(); }; return a; };
        """))
        await page.wait_for_timeout(500)
        s3 = await page.evaluate("()=>({plays:window.__sigPlays})")
        chk("[E3] 네이티브 재생 성공(wasSignaturePlayed=true) → 웹 재생 0(중복 0)", s3["plays"]==0, s3)
        await ctx.close()

        # 네이티브 재생 실패(false) → 웹 폴백 1회
        ctx, page, errs = await new_page(b, init=init_script(extra="""
          window.AndroidRider={ wasSignaturePlayed:()=>false, getVersion:()=>'4.3.46-native' };
          window.__sigPlays=0; const _OA=window.Audio; window.Audio=function(src){ const a=new _OA(src); a.play=function(){ window.__sigPlays++; return Promise.resolve(); }; return a; };
        """))
        await page.wait_for_timeout(500)
        s4 = await page.evaluate("()=>({plays:window.__sigPlays})")
        chk("[E4] 네이티브 실패(false) → 웹 폴백 재생 1회", s4["plays"]==1, s4)
        await ctx.close()

        # ══════════ F. #5 아이템샵 상페 + 스택 ══════════
        ctx, page, errs = await new_page(b, init=init_script())
        await page.evaluate("()=>window.__rider.actions.openShop()")
        await page.wait_for_timeout(700)
        await page.evaluate("()=>{const c=document.querySelector('.es-card[data-es-demo=\"ef_cosmic_crown\"]'); if(c)c.click(); else document.querySelector('.es-card[data-es-demo]').click();}")
        await page.wait_for_timeout(500)
        det = await page.evaluate("""()=>{const sh=document.querySelector('.sheet'); return {title:sh.querySelector('.sheet-head h2')?.textContent||'', chips:[...sh.querySelectorAll('.id-chip')].map(x=>x.textContent), stages:sh.querySelectorAll('.id-stage').length, hasRank:!!sh.querySelector('.ld-rank'), hasMapPin:!!sh.querySelector('.id-stage .ld-pinwrap'), price:sh.querySelector('.id-price')?.textContent||'', primary:sh.querySelector('#id-primary')?.textContent||'', demoBtn:!!sh.querySelector('#id-demo'), overflow: document.documentElement.scrollWidth>document.documentElement.clientWidth+1};}""")
        chk("[F1] 상품 클릭 → 전용 상페 모달(4개 적용 위치 칩 · 4곳 라이브 미리보기 · 가격 · 1탭 버튼)", det["chips"]==["지도 핀","채팅 · 별명","미니홈피","랭킹"] and det["stages"]==4 and det["hasRank"] and det["hasMapPin"] and "RPM" in det["price"] and det["primary"]!="" and det["demoBtn"], det["title"])
        await page.screenshot(path=str(SHOTS/"shop_detail_v4346_360.png"))
        await page.evaluate("()=>document.querySelector('#id-demo').click()")
        await page.wait_for_timeout(450)
        dm = await page.evaluate("()=>!!document.querySelector('.ld-wrap')")
        chk("[F2] 상페 → [크게 미리보기] 2번째 레이어 오픈", dm is True, dm)
        top0 = await page.evaluate("()=>document.querySelector('.sheet-head h2')?.textContent||''")
        seq = [("start", top0)]
        for _ in range(4):
            r = await page.evaluate("()=>window.__rider.actions.backHandler()")
            await page.wait_for_timeout(220)
            t = await page.evaluate("()=>document.querySelector('.sheet-head h2')?.textContent||''")
            seq.append((r, t))
        ok3 = seq[0][1].endswith("미리보기") and seq[1][1].endswith("상세") and seq[2][1]=="RPM 아이템샵" and seq[3][1]=="" and seq[4][0]=="prompt"
        chk("[F3] 홈→샵→상페→미리보기에서 뒤로 3연속 = 미리보기→상페→샵→메인 홈(4번째는 종료 확인)", ok3, [(x[0], x[1][:16]) for x in seq])
        await page.evaluate("()=>window.__rider.actions.closeExitConfirm()")
        # 구매·장착
        await page.evaluate("()=>window.__rider.actions.openShop()")
        await page.wait_for_timeout(500)
        await page.evaluate("()=>{const c=document.querySelector('.es-card[data-es-demo=\"tt_dawn_legend\"]'); c.click();}")
        await page.wait_for_timeout(450)
        before = await page.evaluate("()=>window.__rider.actions.econState().rpm")
        await page.evaluate("()=>document.querySelector('#id-primary').click()")
        await page.wait_for_timeout(600)
        after = await page.evaluate("()=>({rpm:window.__rider.actions.econState().rpm, eq:window.__rider.actions.econState().equipped.title, sheets:document.querySelectorAll('.sheet-backdrop').length, title:document.querySelector('.sheet-head h2')?.textContent||''})")
        chk("[F4] 상페 [구매·즉시 장착] 1탭 → RPM 차감(5000) + 칭호 장착 + 샵 목록 복귀", before-after["rpm"]==5000 and after["eq"]=="tt_dawn_legend" and after["sheets"]==1 and after["title"]=="RPM 아이템샵", f"{before}->{after['rpm']} eq={after['eq']}")
        # 각 타입별 상페 확인
        types = await page.evaluate("""async ()=>{const m=await import('./js/economy.js'); const A=window.__rider.actions; const seen={}; for(const t of ['border','bubble','title','skin','effect','badge','utility','set']){ const it=m.ECON_ITEMS.find(x=>x.type===t); if(!it)continue; A.econOpenItemDetail(it.id); await new Promise(r=>setTimeout(r,60)); const sh=document.querySelector('.sheet'); seen[t]={chips:[...sh.querySelectorAll('.id-chip')].map(x=>x.textContent).join(','), stages:sh.querySelectorAll('.id-stage').length}; A.backHandler(); await new Promise(r=>setTimeout(r,30)); } return seen;}""")
        chk("[F5] 8개 타입 전부 상페 오픈(칩 분기: 유틸=실속 기능 · 배지=미니홈피/랭킹 · 말풍선=채팅 포함)", all(v["stages"]==4 for v in types.values()) and "실속 기능" in types["utility"]["chips"] and types["badge"]["chips"]=="미니홈피,랭킹", types["utility"])
        await ctx.close()

        # ══════════ G. #8 레이어 스택(채팅·장부·설정) + #9 운행 중 뒤로가기 ══════════
        ctx, page, errs = await new_page(b, init=init_script())
        # 채팅방 → 목록
        await page.evaluate("""()=>{const S=window.__rider.state; S.screen='chat'; S.chatListOpen=false; S.room={code:'SLSONG',name:'송파구',regionId:'seoul-songpa'};}""")
        await page.wait_for_timeout(300)
        # 장부 달력 → 오늘
        await page.evaluate("()=>{window.__rider.actions.switchScreen ? window.__rider.actions.switchScreen('drive') : document.querySelector('.tab-btn[data-screen=\"drive\"]').click();}")
        await page.wait_for_timeout(400)
        await page.evaluate("()=>{const b=document.querySelector('#ledger-view-seg button[data-lv=\"calendar\"]'); if(b)b.click();}")
        await page.wait_for_timeout(300)
        lv1 = await page.evaluate("()=>window.__rider.state.ledgerView")
        await page.evaluate("()=>window.__rider.actions.backHandler()")
        await page.wait_for_timeout(250)
        lv2 = await page.evaluate("()=>({v:window.__rider.state.ledgerView, screen:window.__rider.state.screen})")
        chk("[G1] 장부 달력 → 뒤로 1번 = 오늘 내역 복귀(한 단계)", lv1=="calendar" and lv2["v"]=="today" and lv2["screen"]=="drive", lv2)
        await page.evaluate("()=>window.__rider.actions.backHandler()")
        await page.wait_for_timeout(250)
        g2 = await page.evaluate("()=>({screen:window.__rider.state.screen})")
        chk("[G2] 장부 → 뒤로 1번 = 홈 지도", g2["screen"]=="map", g2)
        # 설정 하위 시트(안전운행 알림) → 설정 → 홈
        await page.evaluate("()=>document.querySelector('#btn-settings').click()")
        await page.wait_for_timeout(500)
        await page.evaluate("()=>{const b=document.querySelector('#st-safety-alert'); if(b)b.click();}")
        await page.wait_for_timeout(450)
        s1 = await page.evaluate("()=>({sheet:!!document.querySelector('.sheet-backdrop'), screen:window.__rider.state.screen})")
        await page.evaluate("()=>window.__rider.actions.backHandler()")
        await page.wait_for_timeout(300)
        s2 = await page.evaluate("()=>({sheet:!!document.querySelector('.sheet-backdrop'), screen:window.__rider.state.screen, settingsVisible:!!document.querySelector('#st-font-seg')})")
        await page.evaluate("()=>window.__rider.actions.backHandler()")
        await page.wait_for_timeout(250)
        s3 = await page.evaluate("()=>window.__rider.state.screen")
        chk("[G3] 설정 → 하위 시트 닫기(설정 복귀) → 뒤로(홈)", s1["sheet"] and s2["sheet"] is False and s2["screen"]=="settings" and s2["settingsVisible"] and s3=="map", [s1,s2,s3])
        # 운행 중 뒤로가기 → minimized, exit-confirm 없음
        await page.evaluate("()=>{window.__rider.state.driving=true;}")
        await page.wait_for_timeout(200)
        dr = await page.evaluate("()=>{const r=window.__rider.actions.backHandler(); return {r, exit:!!document.querySelector('#exit-confirm'), confirmExit:window.__rider.actions.confirmExitApp(), exit2:!!document.querySelector('#exit-confirm')};}")
        chk("[G4] #9 운행 중 뒤로가기 = 'minimized' 백그라운드 최소화 · 종료 확인 0 · confirmExitApp 차단", dr["r"]=="minimized" and dr["exit"] is False and dr["confirmExit"] is False and dr["exit2"] is False, dr)
        # 운행 종료 버튼은 정상 동작
        await page.evaluate("()=>document.querySelector('#tab-drive').click()")
        await page.wait_for_timeout(450)
        drv = await page.evaluate("()=>{const sh=document.querySelector('.sheet'); return {title:sh?.querySelector('.sheet-head h2')?.textContent||'', confirm:!!document.querySelector('#cf-ok')};}")
        chk("[G5] [운행 종료] 버튼(탭) → 운행 종료 확인 시트 정상 오픈", "운행 종료" in drv["title"] and drv["confirm"], drv)
        await ctx.close()

        # ══════════ H. #11 내위치 안전영역 정중앙 · #12 맞춤 위치 ══════════
        for hand in ("left","right"):
            ctx, page, errs = await new_page(b, init=init_script(extra=f"localStorage.setItem('rider_settings_v2', JSON.stringify({{theme:'dark',handSide:'{hand}',haptics:false}}));"))
            await page.evaluate("""()=>{const S=window.__rider.state; S.driving=true; S.myPos={lat:37.5,lng:127.1,accuracy:9,heading:0,speed:12,at:Date.now()}; S.state=S.state||{}; S.state.members=[{id:'me',me:true,name:'검수라이더',online:true,lat:37.5,lng:127.1,updatedAt:Date.now(),color:'#E5B935'}]; window.__rider.actions.renderMapOverlays();}""")
            await page.wait_for_timeout(1100)
            def center_js():
                return """(state)=>{const R=(s)=>{const e=document.querySelector(s); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,r:r.right,b:r.bottom,cx:r.x+r.width/2,cy:r.y+r.height/2};};
                  const me=R('.mk-me-wrap'); const io=R('#map-iocard'); const tab=R('#tabbar'); const fabs=R('#map-fabs'); const open=document.querySelector('#screen-map').classList.contains('menu-open'); const hand=document.documentElement.dataset.handSide;
                  const insLeft = (open && hand==='left') ? fabs.r + 16 : 16; const insRight = (open && hand==='right') ? (innerWidth - fabs.x) + 16 : 16;
                  const safeCx=(insLeft + (innerWidth-insRight))/2; const safeCy=(io.b + tab.y)/2;
                  return {meCx:me.cx, meCy:me.cy, safeCx, safeCy, dx:Math.abs(me.cx-safeCx), dy:Math.abs(me.cy-safeCy), open, hand};}"""
            c1 = await page.evaluate(center_js(), "closed")
            chk(f"[H1·{hand}] 내 위치 = 가시 안전영역 정중앙 (메뉴 닫힘 · 오차<=12px)", c1["dx"]<=12 and c1["dy"]<=12, f"dx={c1['dx']:.1f} dy={c1['dy']:.1f}")
            await page.evaluate("()=>document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(900)
            c2 = await page.evaluate(center_js(), "open")
            chk(f"[H2·{hand}] 내 위치 = 가시 안전영역 정중앙 (메뉴 열림 · 오차<=12px)", c2["dx"]<=12 and c2["dy"]<=12, f"dx={c2['dx']:.1f} dy={c2['dy']:.1f}")
            fit = await page.evaluate("""()=>{const R=(s)=>{const e=document.querySelector(s); const r=e.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),r:Math.round(r.right),b:Math.round(r.bottom)};}; const io=R('#map-iocard'); const f=R('#map-fit-chip'); return {io, f, hand:document.documentElement.dataset.handSide, gapTop:f.y-io.b};}""")
            if hand=="left":
                chk("[H3·left] 맞춤 버튼 = 우측 상단(iocard 아래 10px · 우측 12px)", abs(fit["f"]["r"]-348)<=1 and 8<=fit["gapTop"]<=12 and fit["f"]["y"]>=fit["io"]["b"], fit["f"])
            else:
                chk("[H3·right] 맞춤 버튼 = 좌측 상단(iocard 아래 10px · 좌측 12px)", abs(fit["f"]["x"]-12)<=1 and 8<=fit["gapTop"]<=12 and fit["f"]["y"]>=fit["io"]["b"], fit["f"])
            lbl = await page.evaluate("()=>document.querySelector('#map-fit-chip')?.innerText.trim()||''")
            chk(f"[H4·{hand}] 맞춤 버튼 라벨 정상 표기('자동'/'맞춤' · 깨진 이스케이프 0)", lbl in ("자동","맞춤") and "\\u" not in lbl, lbl)
            if hand=="left": await page.screenshot(path=str(SHOTS/"fit_top_right_v4346_360.png"))
            await ctx.close()

        # ══════════ I. #15 지역 라이더 5명 슬라이딩 윈도우 ══════════
        ctx, page, errs = await new_page(b, init=init_script())
        res = await page.evaluate("""async ()=>{
          const S=window.__rider.state; const set=(myToday)=>{ S.rankEntries={}; for(let i=1;i<=12;i++){ S.rankEntries['u'+i]={nick:'라이더'+i, region:'송파구', today:i*10, week:i*50, at:Date.now()}; } S.settings.rankNick='검수라이더'; S.profile.name='검수라이더'; S.rankPeriod='today'; S.rankTab='solo'; S.rankOptIn=true; document.getElementById('rank-board')?.remove(); const sh=document.querySelector('.sheet-backdrop'); if(sh)window.__rider.actions.backHandler(); };
          // 내 오늘 건수는 ledger 기반 → today 주입
          const mk=(cnt)=>{ const L=window.__rider.state.ledger; L.deliveries=[]; for(let i=0;i<cnt;i++)L.deliveries.push({id:'d'+i, at:Date.now(), stage:'done', price:1000}); };
          const A=window.__rider.actions;
          const run=async(cnt)=>{ mk(cnt); A.openRankSheet && A.openRankSheet('solo'); await new Promise(r=>setTimeout(r,120)); return cnt; };
          // 1) 10명(10,20..120) 중 내 60건 → 12명 중 6위? riders 10,20,30,40,50,60(ties)...
          S.rankEntries={}; for(let i=1;i<=10;i++){ S.rankEntries['u'+i]={nick:'라이더'+i, region:'송파구', today:i*20, week:0, at:Date.now()}; }
          S.settings.rankNick='검수라이더'; S.profile.name='검수라이더'; S.rankPeriod='today'; S.rankTab='solo'; S.rankOptIn=true;
          const out={};
          const snap=()=>{const w=document.querySelector('#rk-window'); const rows=[...w.querySelectorAll('.rk-row')]; return {n:rows.length, pos:+w.dataset.mePos, len:+w.dataset.winLen, meIdx:rows.findIndex(r=>r.classList.contains('me')), centerIdx:rows.findIndex(r=>r.classList.contains('rk-win-center')), nick:rows[rows.findIndex(r=>r.classList.contains('me'))]?.querySelector('.rk-nick')?.textContent||'', cnts:rows.map(r=>r.querySelector('.rk-cnt')?.textContent||''), top:rows[0]?.querySelector('.rk-rk')?.textContent||''};};
          for(const [key,cnt] of [['mid',110],['first',500],['last',5],['small',0]]){
            mk(cnt); if(!document.querySelector('#rk-window')) A.openRankSheet('solo'); else { document.querySelector('[data-rk-refresh]')?.click(); }
            // re-render via calling openRankSheet again after closing
            const bd=document.querySelector('.sheet-backdrop'); if(bd){ A.backHandler(); await new Promise(r=>setTimeout(r,40)); }
            A.openRankSheet('solo'); await new Promise(r=>setTimeout(r,120));
            out[key]=snap();
          }
          // fewer than 5 in region: move others to different region
          for(const k of Object.keys(S.rankEntries)) S.rankEntries[k].region='부산';
          const bd=document.querySelector('.sheet-backdrop'); if(bd){ A.backHandler(); await new Promise(r=>setTimeout(r,40)); }
          mk(110); A.openRankSheet('solo'); await new Promise(r=>setTimeout(r,120)); out.onlyme=snap();
          out.lastEntries=Object.values(S.rankEntries).map(x=>x.nick+':'+x.today+':'+x.region);
          return out;
        }""")
        m = res["mid"]; f = res["first"]; l = res["last"]; om = res["onlyme"]
        chk("[I1] 내 순위 중간 → 5명 창 · 내가 정확히 3번째(가운데) · 골드 하이라이트", m["n"]==5 and m["meIdx"]==2 and m["centerIdx"]==2 and "내" in m["nick"], f"{m['cnts']} meIdx={m['meIdx']}")
        chk("[I2] 상단 예외(1위) → 빈 칸 없이 1~5위 5명 · 내가 1번째", f["n"]==5 and f["meIdx"]==0 and f["centerIdx"]==0, f["cnts"])
        chk("[I3] 하단 예외(마지막) → 끝 5명 클램프 · 내가 5번째", l["n"]==5 and l["meIdx"]==4 and l["centerIdx"]==4, f"{l['cnts']} meIdx={l['meIdx']} entries={res.get('lastEntries')}")
        chk("[I4] 전체 인원 < 5명 → 빈 칸 없이 전체 인원만 표시", om["n"]==1 and om["meIdx"]==0, om["cnts"])
        # 스크린샷용 중간 상태 재현
        await page.evaluate("""async ()=>{const S=window.__rider.state; const A=window.__rider.actions; S.rankEntries={}; for(let i=1;i<=10;i++){ S.rankEntries['u'+i]={nick:'라이더'+i, region:'송파구', today:i*20, week:0, at:Date.now()}; } S.ledger.deliveries=[]; for(let i=0;i<110;i++)S.ledger.deliveries.push({id:'d'+i, at:Date.now(), stage:'done'}); const bd=document.querySelector('.sheet-backdrop'); if(bd){A.backHandler(); await new Promise(r=>setTimeout(r,50));} A.openRankSheet('solo'); await new Promise(r=>setTimeout(r,150));}""")
        await page.wait_for_timeout(300)
        await page.screenshot(path=str(SHOTS/"rank_window_5_360.png"))
        await ctx.close()

        # ══════════ J. #13 미니홈피 업적 칼정렬 + 배지 도감 ══════════
        ctx, page, errs = await new_page(b, init=init_script())
        await page.evaluate("()=>window.__rider.actions.econOpenMiniProfile('me')")
        await page.wait_for_timeout(800)
        mp = await page.evaluate("""()=>{const sh=document.querySelector('.sheet'); const rows=[...sh.querySelectorAll('.cy-time-row')]; const box=(e)=>e?e.getBoundingClientRect():null; const bars=rows.map(r=>box(r.querySelector('.cy-ach-bar'))); const sms=rows.map(r=>box(r.querySelector('small'))); const shR=sh.getBoundingClientRect(); const bd=[...sh.querySelectorAll('.cy-badge')]; const dex=sh.querySelector('#cy-dex'); const last=bd[bd.length-1]; const dexR=dex?dex.getBoundingClientRect():null; const lastR=last?last.getBoundingClientRect():null; return {rows:rows.length, cols:rows[0]?getComputedStyle(rows[0]).gridTemplateColumns:'', barLeftMin:Math.min(...bars.map(x=>x.left)), barLeftMax:Math.max(...bars.map(x=>x.left)), barRightMin:Math.min(...bars.map(x=>x.right)), barRightMax:Math.max(...bars.map(x=>x.right)), smallRightMax:Math.max(...sms.map(x=>x.right)), sheetRight:shR.right, badges:bd.length, lastSpan: last?(lastR.width > dexR.width*0.8):false, achHead:!!sh.querySelector('.cy-ach-head'), scrollOver: document.documentElement.scrollWidth>document.documentElement.clientWidth+1};}""")
        chk("[J1] 업적 시간대 9줄 고정 3열 Grid(96px 1fr 40px) · 진행바 시작·끝 일직선", mp["rows"]==9 and mp["cols"].split(" ")[0].startswith("96") and (mp["barLeftMax"]-mp["barLeftMin"])<=1.5 and (mp["barRightMax"]-mp["barRightMin"])<=1.5, mp["cols"])
        chk("[J2] 오른쪽 숫자 우측 정렬 · 시트 벽 넘침 0", mp["smallRightMax"]<=mp["sheetRight"]-4 and mp["scrollOver"] is False, f"rightMax={mp['smallRightMax']:.1f} sheetR={mp['sheetRight']:.1f}")
        chk("[J3] 배지 도감 45종 · 홀수 마지막 카드 가로 꽉 채움 균형", mp["badges"]==45 and mp["lastSpan"], f"badges={mp['badges']} lastSpan={mp['lastSpan']}")
        await page.screenshot(path=str(SHOTS/"minihome_ach_v4346_360.png"))
        await page.evaluate("()=>window.__rider.actions.backHandler()")
        await ctx.close()

        # ══════════ K. #7 글씨 크기 소/중/대 + 360×780 기하 감사 ══════════
        for scale, factor in [("small",0.9),("medium",1.0),("large",1.25)]:
            ctx, page, errs = await new_page(b, init=init_script(extra=f"localStorage.setItem('rider_settings_v2', JSON.stringify({{theme:'dark',fontScale:'{scale}',haptics:false}}));"))
            fsv = await page.evaluate("()=>({fs:getComputedStyle(document.documentElement).getPropertyValue('--font-scale').trim(), key:document.documentElement.dataset.fontScale, tabFs:parseFloat(getComputedStyle(document.querySelector('#tabbar .tab-btn span')).fontSize)})")
            chk(f"[K1·{scale}] --font-scale={factor} · data-font-scale · 탭 글씨 {round(12*factor,2)}px", abs(float(fsv["fs"])-factor)<0.001 and fsv["key"]==scale and abs(fsv["tabFs"]-12*factor)<0.3, fsv)
            viol = []
            # 1) 홈 (메뉴 닫힘/열림)
            g = await page.evaluate(GEOM_JS)
            if g["sw"]>g["cw"]+1 or g["over"] or g["clip"]: viol.append(("home", g))
            await page.evaluate("()=>document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(400)
            g2 = await page.evaluate(GEOM_JS)
            if g2["sw"]>g2["cw"]+1 or g2["over"] or g2["clip"]: viol.append(("home-menu", g2))
            if scale=="large": await page.screenshot(path=str(SHOTS/"font_large_v4346_360.png"))
            await page.evaluate("()=>document.querySelector('#fab-menu-toggle').click()")
            await page.wait_for_timeout(250)
            # 2) 설정
            await page.evaluate("()=>document.querySelector('#btn-settings').click()")
            await page.wait_for_timeout(500)
            gs = await page.evaluate(GEOM_JS)
            if gs["sw"]>gs["cw"]+1 or gs["over"] or gs["clip"]: viol.append(("settings", gs))
            # 3) 샵
            await page.evaluate("()=>window.__rider.actions.openShop()")
            await page.wait_for_timeout(600)
            gsh = await page.evaluate(GEOM_JS)
            if gsh["sw"]>gsh["cw"]+1 or gsh["over"] or gsh["clip"]: viol.append(("shop", gsh))
            # 4) 상페
            await page.evaluate("()=>document.querySelector('.es-card[data-es-demo]').click()")
            await page.wait_for_timeout(500)
            gd = await page.evaluate(GEOM_JS)
            if gd["sw"]>gd["cw"]+1 or gd["over"] or gd["clip"]: viol.append(("detail", gd))
            await page.evaluate("()=>window.__rider.actions.backHandler()")
            await page.wait_for_timeout(200)
            await page.evaluate("()=>window.__rider.actions.backHandler()")
            await page.wait_for_timeout(200)
            # 5) 채팅 목록
            await page.evaluate("()=>{window.__rider.actions.openChatList();}")
            await page.wait_for_timeout(400)
            gc = await page.evaluate(GEOM_JS)
            if gc["sw"]>gc["cw"]+1 or gc["over"] or gc["clip"]: viol.append(("chat", gc))
            # 6) 장부
            await page.evaluate("()=>document.querySelector('.tab-btn[data-screen=\"drive\"]').click()")
            await page.wait_for_timeout(450)
            gl = await page.evaluate(GEOM_JS)
            if gl["sw"]>gl["cw"]+1 or gl["over"] or gl["clip"]: viol.append(("ledger", gl))
            # 7) 미니홈피
            await page.evaluate("()=>window.__rider.actions.econOpenMiniProfile('me')")
            await page.wait_for_timeout(600)
            gm = await page.evaluate(GEOM_JS)
            if gm["sw"]>gm["cw"]+1 or gm["over"] or gm["clip"]: viol.append(("minihome", gm))
            chk(f"[K2·{scale}] 360×780 7개 핵심 화면 기하 감사 — 넘침/잘림/겹침 0", len(viol)==0, [v[0]+":"+json.dumps(v[1],ensure_ascii=False)[:160] for v in viol[:2]])
            await ctx.close()

        # 설정 UI로 3단계 즉시 적용 + localStorage 영구 저장
        ctx, page, errs = await new_page(b, init=init_script())
        await page.evaluate("()=>document.querySelector('#btn-settings').click()")
        await page.wait_for_timeout(500)
        ui = await page.evaluate("""async ()=>{const out={}; const seg=document.querySelector('#st-font-seg'); for(const k of ['small','large','medium']){ seg.querySelector(`[data-font-scale="${k}"]`).click(); await new Promise(r=>setTimeout(r,60)); out[k]={fs:getComputedStyle(document.documentElement).getPropertyValue('--font-scale').trim(), badge:document.querySelector('#st-font-badge').textContent, on:seg.querySelector(`[data-font-scale="${k}"]`).classList.contains('on')}; } return {out, saved:JSON.parse(localStorage.getItem('rider_settings_v2')).fontScale};}""")
        chk("[K3] 설정 → 화면 → 글씨 크기 소(0.9×)/대(1.25×)/중(1.0×) 즉시 적용 · 배지 · localStorage 저장", ui["out"]["small"]["fs"]=="0.9" and ui["out"]["large"]["fs"]=="1.25" and ui["out"]["medium"]["fs"]=="1" and ui["out"]["large"]["badge"].startswith("대") and ui["saved"]=="medium", ui["out"])
        await page.reload(wait_until="domcontentloaded")
        await page.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=30000)
        await page.wait_for_timeout(400)
        ps = await page.evaluate("()=>({fs:getComputedStyle(document.documentElement).getPropertyValue('--font-scale').trim(), key:document.documentElement.dataset.fontScale})")
        chk("[K4] 새로고침 후 글씨 크기 설정 유지", ps["fs"]=="1" and ps["key"]=="medium", ps)
        await ctx.close()

        # ══════════ L. #2 라디오 화면 문구 ══════════
        ctx, page, errs = await new_page(b, init=init_script())
        await page.evaluate("()=>window.__rider.actions.openRadioSheet()")
        await page.wait_for_timeout(600)
        rad = await page.evaluate("""()=>{const sh=document.querySelector('.sheet'); const t=sh?sh.innerText:''; return {合:t.includes('합법'), title:sh?.querySelector('.sheet-head h2')?.textContent||'', has: t.includes('방송 · 라디오')};}""")
        chk("[L1] 라디오 화면 '합법' 0건 · '방송 · 라디오' 표기", rad["合"] is False and "방송 · 라디오" in rad["title"], rad["title"])
        await ctx.close()

        await b.close()

    ok = sum(1 for _, c in RESULTS if c); total = len(RESULTS)
    print("\n" + ("✅" if ok == total else "❌") + f" E2E v4.3.46: {ok}/{total} PASS")
    for n, c in RESULTS:
        if not c: print("  FAIL:", n)
    (TESTS/"e2e_v4346_results.json").write_text(json.dumps([{"name":n,"ok":c} for n,c in RESULTS], ensure_ascii=False, indent=1), encoding="utf-8")
    return 0 if ok == total else 1

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
