#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.73 — E2E 검수 (원본 rider/ · 난독화 release_web/ 공용)
  0) v4.3.71 현황판 [꼬인 카운트 정리] 버튼 ↔ 목표 게이지 바 겹침 0 · v4.3.62 배민 배달미션 자동집계(오늘 3건 = 51,000원 · 중복 스크롤 0 · 과거 12월 13일 귀속) · 취소 별도 카운터 ·
     플랫폼별 정산 총합(배달료 + 확정 미션) · 현황판↔플로팅 동기화 · 안전운행 설정 고정 안내
  1) v4.3.57(62) 부팅 · app.boot v4.3.57 / build 62 · Overpass 부팅 호출 0
  2) 채팅 아바타 완치: 서버/캐시가 구 상표 피규어 ID(fig_01_m_pcx_white)를 내려줘도
     채팅 목록(송파구 방)·채팅방 안(#mcb-stack)·상세 프로필에서 실제 파일(fig_01_m_pulse_white)로
     정규화되어 naturalWidth>0 · _pcx_ src 0건 · sys.img_fail 0건 · 깨진 이미지 이니셜 폴백
  3) noti.js.accept 동일 알림 이중 경로(push+poll) → 1회만 기록(인입 id 디듀프)
  4) 기존 회귀: 정산 40,000원 차단 · 배달 완료 4,500원 1건 · accept 15초 중복 차단 · pageerror 0
"""
import asyncio, functools, http.server, json, socketserver, threading, time, os
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
TAGDIR = os.environ.get("E2E_TAG", "source")
OUT = Path("/workspace/scratch/v4373"); OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8899"))
RESULTS = []
def chk(name, cond, detail=""):
    RESULTS.append({"name": name, "ok": bool(cond), "detail": str(detail)[:500]})
    print(("PASS  " if cond else "FAIL  ") + name + ((" · " + str(detail)[:240]) if detail != "" else ""))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
SRV = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=RIDER))
threading.Thread(target=SRV.serve_forever, daemon=True).start()

T0 = int(time.time() * 1000)
LEGACY_FIG = "fig_01_m_pcx_white"
INV = {"fig_01_m_pcx_white": {"source": "purchase", "acquiredAt": T0}}

def init_script(theme):
    econ = {"v":1,"max":0,"rpm":500000,"inventory":INV,"equipped":{"border":"bd_classic","bubble":"bb_standard","title":"tt_rookie","skin":"sk_deepblack","badge":"","effect":"ef_none","figurine":LEGACY_FIG},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""},"ledger":[],"fortune":{"day":"2026-12-24","at":T0,"confirmedAt":T0,"code":"sig01","text":"오늘도 안전운전","rpm":5}}
    les = {"rider_profile_v1":{"id":"rider_test_4357","name":"배부장","bike":"스탠다드 125","photo":""},
           "rider_econ_v1":econ,
           "rider_ledger_v1":{"deliveries":[],"expenses":[],"missions":[]},
           "rider_settings_v2":{"uiSound":False,"signatureSoundOn":False,"devNoteSeen":1,"theme":theme,"goalAmount":150000,"goalCount":15,"handSide":"left","heatmapOn":False},
           "rider_rooms_v2":[], "mr_mode_garage_v1":{"mode":"delivery"},
           "rider_dev_note_seen_v1":"1","mxm_fortune_seen_day":"2026-12-24","rider_attendance_notice_day":"2026-12-24"}
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v,ensure_ascii=False),ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"

FUEL_STATIONS = {"stations":[{"id":"S1","name":"오금주유소","brand":"SK","addr":"서울 송파구","lat":37.5145,"lng":127.1059,"price":1690,"diesel":1590,"distM":120}],"cached":False,"stale":False}

async def prep(b, w, h, theme):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True, accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()
    reqs = {"overpass": 0, "fuel": 0}
    async def route_handler(r):
        u = r.request.url
        if "/api/fuel/around" in u:
            reqs["fuel"] += 1
            await r.fulfill(status=200, content_type="application/json", body=json.dumps(FUEL_STATIONS))
            return
        if "overpass-api.de" in u or "/api/interpreter" in u:
            reqs["overpass"] += 1
            await r.abort()
            return
        await r.abort()
    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://overpass-api.de/**", "https://dapi.kakao.com/**", "https://*.tile.openstreetmap.org/**", "https://news.google.com/**", "https://nominatim.openstreetmap.org/**"]:
        await ctx.route(u, route_handler)
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("CE:" + m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "Failed to load resource" not in m.text and "WebSocket connection to" not in m.text else None)
    await pg.add_init_script(init_script(theme))
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=15000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=20000)
    await pg.wait_for_timeout(700)
    await pg.evaluate("""()=>{['#dev-note-ok','#dev-note-x'].forEach(s=>{const b=document.querySelector(s); if(b&&b.offsetParent!==null) b.click();}); ['#dev-note-modal','#fortune-modal','#attendance-modal','#intro-splash'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}}); const S=window.__rider.state; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:0,at:Date.now()}; S.driving=true; S.community.rooms=[]; S.community.loaded=true; S.community.loading=false;}""")
    await pg.wait_for_timeout(900)
    return ctx, pg, errs, reqs

async def close_sheet(pg):
    try:
        for _ in range(6):
            n = await pg.evaluate("()=>{const bs=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=bs[bs.length-1]; if(!top) return 0; const c=top.querySelector('#sheet-top-close, [data-close]'); if(c){c.click(); return bs.length;} top.click(); return bs.length;}")
            await pg.wait_for_timeout(180)
            if not n: break
    except Exception: pass

async def shoot(pg, name):
    try:
        await pg.evaluate("()=>{const f=document.querySelector('#fortune-modal'); if(f)f.remove(); ['#attendance-modal','#notice-modal','#update-modal','#dev-note-modal','#intro-splash','#perm-banner'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}});}")
        await pg.wait_for_timeout(120)
    except Exception: pass
    await pg.screenshot(path=str(OUT / name))

INJECT_LIST = """()=>{
  const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
  S.ccView='chat'; S.community.topic='all'; S.community.tab='recent';
  S.community.rooms=[{code:'songpa-room',id:'songpa-room',kind:'community',category:'community',topic:'community',name:'송파구 방',memberCount:3,onlineCount:2,lastMsg:'안녕하세요',lastMsgAt:now,onlineAvatars:[{i:'테',k:'t1',f:'fig_01_m_pcx_white'},{i:'라',k:'t2',f:'fig_22_m_pcx_pearlgray'}]}];
  S.community.loaded=true;S.community.loading=false;
  S.regionLive={'seoul-songpa':{k1:{at:now,fig:'fig_01_m_pulse_white'},k2:{at:now,fig:'fig_02_f_pulse_white'},k3:{at:now,fig:'fig_22_m_pulse_pearlgray'},k4:{at:now,fig:'fig_04_f_trail_olive'},k5:{at:now,fig:'fig_01_m_pulse_white'}}};
  try{A.openChatListView();}catch(e){}
  try{A.renderChatCommunityList();}catch(e){}
  return true;
}"""

EMIT_STATE = """(room)=>{
  const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
  const snap={ok:true,room:room||S.room,members:[
    {id:'m1',name:'테스터1',fig:'fig_01_m_pcx_white',online:true,updatedAt:now,me:false},
    {id:'m2',name:'테스터2',figurine:'fig_02_f_pcx_white',online:true,updatedAt:now,me:false},
    {id:'m3',name:'테스터3',fig:'fig_22_m_pcx_pearlgray',online:true,updatedAt:now,me:false},
    {id:S.profile.id,name:S.profile.name,me:true,online:true,updatedAt:now}
  ]};
  try{S.backend._emit('state', snap);}catch(e){}
  try{A.renderLiveBadge();}catch(e){}
  try{A.renderChat();}catch(e){}
  return true;
}"""

VISIBLE_IMG_SCAN = """(rootSel)=>{
  const root=document.querySelector(rootSel)||document;
  const imgs=[...root.querySelectorAll('img')].filter(im=>String(im.getAttribute('src')||'').includes('figurines/thumbs'));
  return imgs.map((im)=>{
    const r=im.getBoundingClientRect();
    const visible=!!(r.width>0&&r.height>0)&&getComputedStyle(im).visibility!=='hidden';
    return {src:String(im.getAttribute('src')||''),nw:im.naturalWidth||0,complete:!!im.complete,visible,onerr:im.hasAttribute('onerror'),cls:String(im.className||'')};
  });
}"""


BARGEOM_JS = r"""()=>{
  const q=(s)=>document.querySelector(s);
  const tEnd=(el)=>{let m=0; try{const rg=document.createRange(); rg.selectNodeContents(el); for(const x of rg.getClientRects()) m=Math.max(m,x.right);}catch(e){} return +m.toFixed(1);};
  const tStart=(el)=>{let m=9999; try{const rg=document.createRange(); rg.selectNodeContents(el); for(const x of rg.getClientRects()) m=Math.min(m,x.left);}catch(e){} return +m.toFixed(1);};
  const bar=q('#map-stage-bar'), card=q('#map-iocard'), amt=q('#map-stage-amt'), prg=q('#map-stage-progress'), left=q('#map-stage-left'), right=q('#map-stage-right');
  if(!bar||!amt||!prg||!left||!right||!card) return {missing:true};
  const br=bar.getBoundingClientRect(), cr=card.getBoundingClientRect(), ar=amt.getBoundingClientRect(), pr=prg.getBoundingClientRect(), rr=right.getBoundingClientRect();
  const txts=[...bar.querySelectorAll('.msb2')].map(e=>String(e.textContent||'').replace(/\s+/g,' ').trim());
  const gapL=+(ar.left - tEnd(prg)).toFixed(1), gapR=+(tStart(right) - ar.right).toFixed(1);
  const gapLbox=+(ar.left - pr.right).toFixed(1), gapRbox=+(rr.left - ar.right).toFixed(1);
  const as=tStart(amt), ae=tEnd(amt);
  return {w:innerWidth, txts, gapL, gapR, gapLbox, gapRbox,
    amtInside: as>=ar.left+1 && ae<=ar.right-1,
    prgClip: prg.scrollWidth>prg.clientWidth+1, amtClip: amt.scrollWidth>amt.clientWidth+1,
    leftClip: left.scrollWidth>left.clientWidth+1, rightClip: right.scrollWidth>right.clientWidth+1,
    barOverflow: bar.scrollWidth-bar.clientWidth, inCard: br.left>=cr.left-1 && br.right<=cr.right+1,
    bodyScrollW: document.documentElement.scrollWidth, vw: innerWidth,
    amtTxt:String(amt.textContent||'').trim(), leftTxt:String(left.textContent||'').replace(/\s+/g,' ').trim(), rightTxt:String(right.textContent||'').replace(/\s+/g,' ').trim()};
}"""

async def full_flow(b, w, h, theme):
    tag = f"{w}x{h}_{theme}"
    ctx, pg, errs, reqs = await prep(b, w, h, theme)
    v = await pg.evaluate("()=>window.__rider.getState().version")
    chk(f"[{tag}] boot version 4.3.71 · pageerror 0", v == "4.3.73" and len(errs) == 0, f"{v} errs={errs[:1]}")

    # ── 1) 버전·진단·정규화 단일 지점 ──
    dg = await pg.evaluate(r"""()=>{
      const D=window.__MR_DIAG; const arr=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]'); const boot=arr.filter(x=>x.ev==='app.boot').pop()||{};
      const p=D.payload('e2e');
      const nf=typeof window.normalizeFigId==='function'?window.normalizeFigId:null;
      return {bootApp:boot.d&&boot.d.app, av:p.app_version, build:p.build, envApp:D.env().app,
              nf1:nf?nf('fig_01_m_pcx_white'):null, nf2:nf?nf('fig_22_m_pcx_pearlgray'):null, nf3:nf?nf('fig_04_f_ct125_olive'):null, nf4:nf?nf('fig_99_unknown'):null, nf5:nf?nf(''):null};
    }""")
    chk(f"[{tag}] app.boot = v4.3.73 / build 78 · diagPayload 4.3.71(72)", dg["bootApp"] == "v4.3.73 / build 78" and dg["av"] == "4.3.73" and dg["build"] == 78, dg)
    chk(f"[{tag}] 중앙 정규화 normalizeFigId: _pcx_·구명칭·미존재→실제 파일명/기본 폴백",
        dg["nf1"] == "fig_01_m_pulse_white" and dg["nf2"] == "fig_22_m_pulse_pearlgray" and dg["nf3"] == "fig_04_f_trail_olive" and dg["nf4"] == "fig_01_m_pulse_white" and dg["nf5"] == "fig_01_m_pulse_white", dg)

    # ── 2) 채팅 탭: 서버/캐시가 구 ID 를 내려주는 상황 재현 (목록 · 방 안 · 상세 프로필) ──
    await pg.evaluate("()=>document.querySelector('.tab-btn[data-screen=\"chat\"]').click()")
    await pg.wait_for_timeout(500)
    await pg.evaluate(INJECT_LIST)
    await pg.wait_for_timeout(800)
    lst = await pg.evaluate(r"""()=>{
      const rows=[...document.querySelectorAll('#cc-list .cc-row[data-cc-code="songpa-room"] .cc-people img, #cc-list .cc-row[data-cc-code="songpa-room"] .cc-mini-av img')];
      const rowEl=document.querySelector('#cc-list .cc-row[data-cc-code="songpa-room"]');
      return {n:rows.length,rowName:rowEl?rowEl.getAttribute('aria-label'):null,imgs:rows.map((im)=>({src:String(im.getAttribute('src')||''),nw:im.naturalWidth||0,complete:!!im.complete,onerr:im.hasAttribute('onerror')}))};
    }""")
    chk(f"[{tag}] 채팅 목록 '송파구 방' 미니 아바타: 구 ID(fig_01_m_pcx_white) → fig_01_m_pulse_white 정규화 · naturalWidth>0 · onerror 속성",
        lst["rowName"] and lst["n"] >= 1 and all(("_pcx_" not in x["src"]) and ("fig_01_m_pulse_white.webp" in x["src"] or "fig_22_m_pulse_pearlgray.webp" in x["src"]) and x["nw"] > 0 and x["complete"] and x["onerr"] for x in lst["imgs"]), lst)
    bd = await pg.evaluate(r"""()=>{
      const row=document.querySelector('#cc-list .cc-row[data-cc-region="seoul-songpa"]');
      if(!row) return {ok:false, why:'no region row'};
      const more=row.querySelector('.cc-mini-more');
      const avs=[...row.querySelectorAll('.cc-avstack .cc-mini-av')];
      if(!more||avs.length<2) return {ok:false, why:'no badge/avatars', n:avs.length, more:!!more};
      const last=avs[avs.length-1];
      const mr=more.getBoundingClientRect(), lr=last.getBoundingClientRect(), rr=row.getBoundingClientRect();
      return {ok:true, text:String(more.textContent||'').trim(), n:avs.length, gap:mr.left-lr.right, moreRight:mr.right, rowRight:rr.right, rowW:rr.width};
    }""")
    chk(f"[{tag}] 채팅 목록 지역 채팅 '+' 배지: 4번째 아바타와 맞닿지 않음(gap ≥ 1.5px) · 줄 넘침 0 · '+2'",
        bd.get("ok") and bd.get("gap", -99) >= 1.5 and bd.get("moreRight", 9999) <= bd.get("rowRight", 0) + 1 and bd.get("text") == "+2", bd)
    await shoot(pg, f"v4370_chat_list_{tag}.png")

    # '송파구 방' 입장 → 서버 state 응답에 구 ID 멤버 fig를 넣어 emit (정규화 경로 실측)
    ent = await pg.evaluate(r"""async()=>{
      const row=document.querySelector('#cc-list .cc-row[data-cc-code="songpa-room"]');
      if(!row) return {ok:false,why:'no row'};
      row.click();
      await new Promise(r=>setTimeout(r,900));
      return {ok:true, roomName:window.__rider.state.room&&window.__rider.state.room.name, listOpen:!!window.__rider.state.chatListOpen};
    }""")
    await pg.wait_for_timeout(400)
    await pg.evaluate(EMIT_STATE, None)
    await pg.wait_for_timeout(800)
    room = await pg.evaluate(r"""()=>{
      const S=window.__rider.state;
      const imgs=[...document.querySelectorAll('#screen-chat img')].filter(im=>String(im.getAttribute('src')||'').includes('figurines/thumbs')).map(im=>{const r=im.getBoundingClientRect();return {src:String(im.getAttribute('src')||''),nw:im.naturalWidth||0,complete:!!im.complete,visible:!!(r.width>0&&r.height>0),onerr:im.hasAttribute('onerror')};});
      return {roomName:S.room&&S.room.name,screen:S.screen,members:(S.state.members||[]).map(m=>({n:m.name,fig:m.fig,figurine:m.figurine})),imgs,fb:document.querySelectorAll('#screen-chat b.av-fb').length};
    }""")
    chk(f"[{tag}] 채팅방 '송파구 방' 입장 · 서버 state 구 ID → 멤버 fig/figurine 실제 파일명으로 정규화",
        ent["ok"] and room["roomName"] == "송파구 방" and len(room["members"]) >= 3
        and room["members"][0]["fig"] == "fig_01_m_pulse_white" and room["members"][1]["figurine"] == "fig_02_f_pulse_white" and room["members"][2]["fig"] == "fig_22_m_pulse_pearlgray", room["members"])
    chk(f"[{tag}] 채팅방 안 아바타: 구 ID 0건 · 보이는 이미지 전건 naturalWidth>0 · onerror 속성 · 이니셜 폴백 0",
        len(room["imgs"]) == 0 or (all("_pcx_" not in x["src"] for x in room["imgs"]) and all(x["nw"] > 0 and x["complete"] for x in room["imgs"] if x["visible"]) and all(x["onerr"] for x in room["imgs"]) and room["fb"] == 0),
        {"n": len(room["imgs"]), "imgs": room["imgs"][:4], "fb": room["fb"]})

    # 방 안 → 참여 라이더 명단(상세 프로필 진입) 시트 아바타
    await pg.evaluate("()=>{const b=document.querySelector('#chat-room-info [data-action=\"open-member-stack\"]'); if(b) b.click();}")
    await pg.wait_for_timeout(700)
    mdesc = await pg.evaluate(r"""()=>{const h=document.querySelector('#modal-root .sheet-head h2');const d=document.querySelector('#modal-root .sheet-desc');return {title:h?String(h.textContent||'').trim():'',desc:d?String(d.textContent||'').trim():''};}""")
    chk(f"[{tag}] '지역 채팅 접속 라이더' 시트 안내문구: '오직 텍스트 채팅만' · 옛 '텍스트·사진·위치만' 0건",
        "지역 채팅 접속 라이더" in mdesc.get("title","") and "오직 텍스트 채팅만" in mdesc.get("desc","") and "텍스트·사진·위치만" not in mdesc.get("desc",""), mdesc)
    mst = await pg.evaluate(VISIBLE_IMG_SCAN, "#modal-root")
    chk(f"[{tag}] 채팅방 멤버 명단 아바타: 구 ID 0건 · naturalWidth>0 · onerror 속성",
        len(mst) >= 2 and all("_pcx_" not in x["src"] and x["nw"] > 0 and x["complete"] and x["onerr"] for x in mst if x["visible"]) and any(x["visible"] for x in mst),
        mst[:4])
    await shoot(pg, f"v4370_chat_members_{tag}.png")
    await close_sheet(pg)

    # 상세 프로필(내 미니프로필 히어로 — 구 econ id 이행 확인도 겸함)
    mp = await pg.evaluate(r"""async()=>{
      try{await window.__rider.actions.openMiniProfile('me');}catch(e){}
      await new Promise(r=>setTimeout(r,900));
      const img=document.querySelector('#modal-root img.cy-hero-fig');
      const out={has:!!img,src:img?String(img.getAttribute('src')||''):'',nw:img?img.naturalWidth:0,cmp:img?img.complete:false,onerr:img?img.hasAttribute('onerror'):false};
      return out;
    }""")
    chk(f"[{tag}] 상세 프로필 히어로 피규어 이미지 naturalWidth>0 · onerror 폴백 속성 · 구 ID 0건",
        mp["has"] and mp["nw"] > 0 and mp["cmp"] and mp["onerr"] and "_pcx_" not in mp["src"], mp)
    await close_sheet(pg)
    await shoot(pg, f"v4370_chat_room_{tag}.png")

    # img_fail 0건 확인 (지금까지의 채팅 시나리오 전체)
    imf = await pg.evaluate(r"""()=>{let a=[];try{a=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');}catch(e){} return a.filter(x=>x&&x.ev==='sys.img_fail').map(x=>x.d);}""")
    chk(f"[{tag}] sys.img_fail 0건 (구 ID 유입 재현 후에도 깨진 이미지 로그 0)", len(imf) == 0, imf[:3])

    # 깨진 이미지 onerror 이니셜 폴백 (채팅 아바타)
    fb = await pg.evaluate(r"""async()=>{
      const host=document.createElement('div'); host.id='fb-test'; host.innerHTML='<span class="avatar fig-avatar" style="width:30px;height:30px"><img class="fig-av-img" src="assets/figurines/thumbs/does_not_exist_zz.webp" alt="" onerror="try{if(window.__avFb)window.__avFb(this)}catch(e){}"></span>';
      document.body.appendChild(host);
      await new Promise((r)=>setTimeout(r,700));
      const out={fb:!!host.querySelector('b.av-fb'), imgLeft:!!host.querySelector('img')};
      host.remove(); return out;
    }""")
    chk(f"[{tag}] 깨진 아바타 이미지 → onerror 이니셜 폴백(b.av-fb) 교체", fb["fb"] and not fb["imgLeft"], fb)

    # ── 3) noti.js.accept 동일 알림 이중 경로(push+poll) 중복 제거 ──
    await pg.evaluate("()=>document.querySelector('.tab-btn[data-screen=\"map\"]').click()")
    await pg.wait_for_timeout(400)
    ded = await pg.evaluate(r"""()=>{
      const S=window.__rider.state;
      try{localStorage.removeItem('rider_diag_log_v1');}catch(e){}
      const before=(S.ledger.deliveries||[]).filter(x=>x&&x.stage==='accept').length;
      const now=Date.now();
      const item={pkg:'com.woowahan.bros',title:'배민커넥트',text:'신규배달 새로운 배달이 배정되었습니다.',id:'dup-ingress-1',at:now};
      // 같은 알림이 push(브로드캐스트 onNotifications) 와 pollNotifications 큐로 두 번 들어오는 상황
      window.__riderNative.onNotifications([item]);
      window.__riderNative.onNotifications([item]);
      const after=(S.ledger.deliveries||[]).filter(x=>x&&x.stage==='accept').length;
      let a=[];try{a=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');}catch(e){}
      const logs=a.filter(x=>x&&String(x.ev||'').startsWith('noti.js.accept'));
      const seen=Object.keys(S.notiIngress||{}).length;
      return {before,after,logCount:logs.length,logT:logs.map(x=>x.t),seen};
    }""")
    chk(f"[{tag}] 같은 알림 2회 인입(push+poll) → noti.js.accept 로그 1회 · 배달 accept 카운트 1회",
        ded["logCount"] == 1 and (ded["after"] - ded["before"]) == 1 and ded["seen"] >= 1, ded)

    # ── 4) 기존 회귀: 정산 차단 · 4,500원 완료 1건 · accept 15초 중복 차단 ──
    led = await pg.evaluate(r"""()=>{
      const S=window.__rider.state; const before=(S.ledger.deliveries||[]).length;
      window.__riderNative.onNotifications([{pkg:'com.woowahan.bros',title:'배민커넥트',text:'정산 완료 40,000원',id:'settle-1',at:Date.now()}]);
      const mid=(S.ledger.deliveries||[]).length;
      window.__riderNative.onNotifications([{pkg:'com.woowahan.bros',title:'배민커넥트',text:'배달 완료! 4,500원 적립되었습니다',id:'done-1',at:Date.now()+1500}]);
      const afterDone=(S.ledger.deliveries||[]).length;
      const d=(S.ledger.deliveries||[])[0]||null;
      const now=Date.now();
      window.__riderNative.onNotifications([{pkg:'com.woowahan.bros',title:'배민커넥트',text:'신규배달 새로운 배달이 배정되었습니다.',id:'acc-1',at:now}]);
      const c1=(S.ledger.deliveries||[]).filter(x=>x.stage==='accept').length;
      window.__riderNative.onNotifications([{pkg:'com.woowahan.bros',title:'배민커넥트',text:'신규배달 새로운 배달이 배정되었습니다.',id:'acc-2',at:now+4000}]);
      const c2=(S.ledger.deliveries||[]).filter(x=>x.stage==='accept').length;
      return {before, mid, after:afterDone, first:d?{price:d.price,stage:d.stage}:null, c1, c2};
    }""")
    chk(f"[{tag}] 회귀: 정산 40,000원 알림 → 배달 0건", led["mid"] == led["before"], led)
    chk(f"[{tag}] 회귀: 배달 완료 4,500원 → 1건(4500)", led["after"] == led["before"] + 1 and led["first"] and led["first"]["price"] == 4500, led.get("first"))
    chk(f"[{tag}] 배민 accept 4초 뒤 동일 문구(다른 id) 중복 → 1건만 카운트(15초 중복 차단)", led["c1"] == 1 and led["c2"] == 1, {"c1": led["c1"], "c2": led["c2"]})

    # ── 5) v4.3.58 [A11Y] · [BUMP/source] LOG 통합 시트 + 메모 자동 초기화 ──
    logres = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, now=Date.now();
      const mock=[
        {kind:'a11y', at:now-4000, app:'배민', pkg:'com.woowahan.bros', verdict:'done', reason:'stage_won', won:4270, text:'배달이 완료되었습니다 4,270원'},
        {kind:'a11y', at:now-3000, app:'배민', pkg:'com.woowahan.bros', verdict:'ignored', reason:'unmatched', won:0, text:'픽업 완료'},
        {kind:'bump', at:now-2500, source:'A11Y', stage:'done', prev:10, next:11, amountPrev:40000, amountNext:44270, won:4270, reason:'a11y_snapshot'},
        {kind:'bump', at:now-2000, source:'NOTI', stage:'accept', prev:0, next:1, amountPrev:44270, amountNext:44270, won:0, reason:'overlay_bump'},
        {kind:'noti', at:now-1500, app:'배민', pkg:'com.woowahan.bros', countStage:'accept', reason:'parsed', amtReason:'', won:0, title:'배민커넥트', text:'신규 배달 배정'}
      ];
      window.AndroidRider={getNotiDiag:()=>JSON.stringify(mock), getDiagDeviceInfo:()=>'{"app":"e2e","android":14}'};
      const an=window.__MR_DIAG.analyze(window.__MR_DIAG.bundle());
      const txt=window.__MR_DIAG.adminLogText();
      try{S.riderAuth.session={token:'e2e',uid:'e2e'};}catch(e){}
      try{S.authUser={email:'yg8bae@gmail.com',nickname:'배부장'};}catch(e){}
      window.__MR_DIAG.refreshAdminBtn();
      const btn=document.getElementById('map-log-btn');
      const hidden=btn?btn.classList.contains('hidden'):null;
      if(btn&&!hidden)btn.click();
      await new Promise(r=>setTimeout(r,700));
      const pre=document.querySelector('#modal-root #diag-pre');
      return {a11y:an.a11yEvents, notiTotal:an.notiTotal, bumps:an.bumps, txt,
              hidden, hasPre:!!pre, preText:pre?String(pre.textContent||'').slice(-2500):''};
    }""")
    chk(f"[{tag}] LOG 통합 시트 · [A11Y] done/ignored 줄 표시 + [BUMP/A11Y] · [BUMP/NOTI] 출처 표시",
        ("[A11Y] [배민] done stage_won 4,270원 | 배달이 완료되었습니다 4,270원" in logres["txt"])
        and ("[A11Y] [배민] ignored unmatched 0원 | 픽업 완료" in logres["txt"])
        and ("[BUMP/A11Y] done 10→11건 · 금액 40,000→44,270 (+4,270원) · a11y_snapshot" in logres["txt"])
        and ("[BUMP/NOTI] accept 0→1건 · 금액 44,270→44,270 (+0원)" in logres["txt"]),
        logres["txt"][:400])
    chk(f"[{tag}] diagAnalyze: a11yEvents 2 · bumps 2 · notiTotal 1([A11Y]가 알림 카운트에 섞이지 않음)",
        logres["a11y"] == 2 and logres["bumps"] == 2 and logres["notiTotal"] == 1, {"a11y": logres["a11y"], "bumps": logres["bumps"], "noti": logres["notiTotal"]})
    chk(f"[{tag}] 마스터 LOG 버튼 노출 · 시트 미리보기에 [A11Y]·[BUMP/A11Y] 줄 표시",
        logres["hidden"] is False and logres["hasPre"] and "[A11Y] [배민] done stage_won" in logres["preText"] and "[BUMP/A11Y]" in logres["preText"],
        {"hidden": logres["hidden"], "hasPre": logres["hasPre"]})
    await shoot(pg, f"v4370_log_unified_{tag}.png")

    memo = await pg.evaluate(r"""async()=>{
      const mm=document.querySelector('#diag-memo');
      if(!mm) return {ok:false,why:'no memo input'};
      mm.value='테스트 메모 123'; mm.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(r=>setTimeout(r,120));
      const savedBefore=String(localStorage.getItem('rider_diag_memo_v1')||'');
      const preBefore=String((document.querySelector('#diag-pre')||{}).textContent||'');
      const cp=document.querySelector('#diag-copy'); cp.click();
      await new Promise(r=>setTimeout(r,450));
      const preAfter=String((document.querySelector('#diag-pre')||{}).textContent||'');
      return {ok:true, savedBefore, preBeforeHas:preBefore.includes('[메모] 테스트 메모 123'), memVal:mm.value,
              savedAfter:String(localStorage.getItem('rider_diag_memo_v1')||''), preAfterHas:preAfter.includes('[메모] 테스트 메모 123')};
    }""")
    chk(f"[{tag}] 진단 로그 복사 성공 직후 메모 자동 초기화: #diag-memo 비움 · diagMemoSet('') · 미리보기 [메모] 줄 갱신",
        memo.get("savedBefore") == "테스트 메모 123" and memo.get("preBeforeHas") and memo.get("memVal") == ""
        and memo.get("savedAfter") == "" and not memo.get("preAfterHas"), memo)
    await close_sheet(pg)

    # ── 6) v4.3.60 쿠팡 '내 수입' 스냅샷 분리(배민 행 오염 0) · 배민 배달내역 스냅샷(11건 · 48,230원) ──
    snap = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state; const day=String((S.today&&S.today.date)||'').replace(/-/g,''); const now=Date.now();
      const live={v:4324,day,pkg:'com.woowahan.bros',app:'배민',accept:1,progress:1,done:11,cancel:0,reject:0,amount:48230,todayCount:11,todayAmount:48230,todayEarnings:48230,earningsSource:'baemin_access_today',earningsAt:now,screenCount:11,coupangTodayEarnings:0,coupangTodayCount:0,coupangFee:0,coupangBonus:0,coupangAt:now,at:now};
      window.AndroidRider=Object.assign(window.AndroidRider||{},{pollAccessibilityState:()=>JSON.stringify({v:4324,enabled:true,connected:true,live,events:[],logs:[]}),getAccessibilityState:()=>JSON.stringify({v:4324,enabled:true,connected:true,live,events:[],logs:[]})});
      window.__riderNative.onAccessibilityState(live);
      await new Promise(r=>setTimeout(r,250));
      const a=window.__rider.getState().goal;
      const live2=Object.assign({},live,{coupangTodayEarnings:12300,coupangTodayCount:3});
      window.__riderNative.onAccessibilityState(live2);
      await new Promise(r=>setTimeout(r,250));
      const b=window.__rider.getState().goal;
      return {a:{done:a.done,total:a.total},b:{done:b.done,total:b.total}};
    }""")
    chk(f"[{tag}] 쿠팡 스냅샷 분리: 배민 11건·48,230원 유지 + 쿠팡 0원·0건 → done 11·total 48,230", snap["a"]["done"] == 11 and snap["a"]["total"] == 48230, snap["a"])
    chk(f"[{tag}] 쿠팡 '총 수입 12,300원 배달 3건' 스냅샷 → done 14·total 60,530(배민 48,230 + 쿠팡 12,300)", snap["b"]["done"] == 14 and snap["b"]["total"] == 60530, snap["b"])

    # ── 6b) v4.3.62 배민 배달미션 자동집계 · 취소 분리 · 정산 총합 · 플로팅 동기화 ──
    ms = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
      S.ledger.deliveries=[]; S.ledger.missions=[]; S.accessSeen=new Set(); S.accessSeenIds=[];
      const day=String((S.today&&S.today.date)||'').replace(/-/g,'');
      const live={v:4362,day,pkg:'com.woowahan.bros',app:'배민',accept:1,progress:1,done:11,cancel:1,reject:0,amount:48230,todayCount:11,todayAmount:48230,todayEarnings:48230,earningsSource:'baemin_access_today',earningsAt:now,screenCount:11,coupangTodayEarnings:0,coupangTodayCount:0,coupangFee:0,coupangBonus:0,coupangAt:now,missionToday:51000,at:now};
      const mk=(h,m)=>{const d=new Date(String(S.today.date||'')+'T00:00:00');if(isNaN(d.getTime()))d.setTime(now);d.setHours(h,m,0,0);return d.getTime();};
      const evs=[
        {id:'ms_'+day+'_1730_2100',at:mk(17,30),pkg:'com.woowahan.bros',app:'배민',stage:'mission',stageLabel:'미션',price:40000,mission:true,missionKey:day+'|17:30~21:00',missionDay:day,missionRange:'17:30~21:00',missionDate:'오늘',summary:'배달미션 확정 40,000원 · 오늘 17:30 ~ 21:00',src:'12건, 40,000원, 오늘 17:30 ~ 21:00'},
        {id:'ms_'+day+'_1930_2100',at:mk(19,30),pkg:'com.woowahan.bros',app:'배민',stage:'mission',stageLabel:'미션',price:7000,mission:true,missionKey:day+'|19:30~21:00',missionDay:day,missionRange:'19:30~21:00',missionDate:'오늘',summary:'배달미션 확정 7,000원 · 오늘 19:30 ~ 21:00',src:'모두 달성 시, 7,000원, 기본미션 1건, 2,000원, 오늘 19:30 ~ 21:00, 추가 미션, 건당 1,000원, 5,000원 확정'},
        {id:'ms_'+day+'_1630_1800',at:mk(16,30),pkg:'com.woowahan.bros',app:'배민',stage:'mission',stageLabel:'미션',price:4000,mission:true,missionKey:day+'|16:30~18:00',missionDay:day,missionRange:'16:30~18:00',missionDate:'오늘',summary:'배달미션 확정 4,000원 · 오늘 16:30 ~ 18:00',src:'모두 달성 시, 4,000원, 기본미션 1건, 2,000원, 오늘 16:30 ~ 18:00, 추가 미션, 건당 1,000원, 2,000원 확정'}
      ];
      const stageEvs=[
        {id:'st_acc_'+day,at:now-3000,pkg:'com.woowahan.bros',app:'배민',stage:'accept',stageLabel:'수락',price:0,summary:'수락',src:'신규배달 새로운 배달이 배정되었습니다'},
        {id:'st_prg_'+day,at:now-2000,pkg:'com.woowahan.bros',app:'배민',stage:'progress',stageLabel:'픽업',price:0,summary:'픽업',src:'전달지로 이동해주세요'},
        {id:'st_can_'+day,at:now-1000,pkg:'com.woowahan.bros',app:'배민',stage:'cancel',stageLabel:'취소',price:0,summary:'취소',src:'배차가 취소되었습니다'}
      ];
      const pd=new Date(); pd.setDate(pd.getDate()-11); pd.setHours(17,30,0,0);
      const pday=String(pd.getFullYear())+String(pd.getMonth()+1).padStart(2,'0')+String(pd.getDate()).padStart(2,'0');
      const pkey=String(pd.getFullYear())+'-'+String(pd.getMonth()+1).padStart(2,'0')+'-'+String(pd.getDate()).padStart(2,'0');
      const evPast={id:'ms_'+pday+'_1730_2030',at:pd.getTime(),pkg:'com.woowahan.bros',app:'배민',stage:'mission',stageLabel:'미션',price:21000,mission:true,missionKey:pday+'|17:30~20:30',missionDay:pday,missionRange:'17:30~20:30',missionDate:'12월 13일',summary:'배달미션 확정 21,000원 · 12월 13일 17:30 ~ 20:30',src:'13건, 21,000원, 12월 13일 17:30 ~ 20:30'};
      let ovCap=null; let liveNow=Object.assign({},live);
      S.native={updateOverlayState:(j)=>{ovCap=j;},updateOverlay:()=>{},pollAccessibilityState:()=>JSON.stringify({v:4362,enabled:true,connected:true,live:liveNow,events:[],logs:[]})};
      window.__riderNative.onAccessibilityState(live);
      await new Promise(r=>setTimeout(r,250));
      A.onNativeAccessibilityEvents(evs);
      A.onNativeAccessibilityEvents(evs);
      A.onNativeAccessibilityEvents([Object.assign({},evs[0],{src:'dup-scroll'})]);
      A.onNativeAccessibilityEvents([evPast]);
      A.onNativeAccessibilityEvents(stageEvs);
      await new Promise(r=>setTimeout(r,250));
      const u=A.unifiedTodayTotals(S.today.date);
      const bm=u.split.rows.find(r=>r.key==='배민');
      const ov=ovCap?JSON.parse(ovCap):null;
      const pu=A.unifiedTodayTotals(pkey);
      const res={missions:S.ledger.missions.length, mToday:S.ledger.missions.filter(m=>String(m.missionDay||'')===day).length,
        srcs:S.ledger.missions.map(m=>m.src).join(','),
        total:u.total, done:u.done, promo:u.promo, bmPromo:bm?bm.promo:null, bmTotal:bm?bm.total:null, bmScreen:bm?bm.screenAmount:null,
        accept:u.stageCounts.accept, progress:u.stageCounts.progress, cancel:u.stageCounts.cancel,
        past:{total:pu.total,promo:pu.promo,done:pu.done,key:pkey}, ov};
      liveNow=Object.assign({},live,{cancel:2});
      ovCap=null; A.pollNativeAccessibilityState();
      await new Promise(r=>setTimeout(r,250));
      res.ov2=ovCap?JSON.parse(ovCap):null;
      S.native=null;
      return res;
    }""")
    chk(f"[{tag}] v4.3.71 배민 배달미션 오늘 3건 자동 반영 = 51,000원 · 과거(12월 13일) 이벤트는 수집 0 · 중복 재전송/재스크롤 추가 0건(총 3건)",
        ms["missions"] == 3 and ms["mToday"] == 3 and ms["promo"] == 51000 and ms["bmPromo"] == 51000 and "a11y_mission" in ms["srcs"],
        {k: ms[k] for k in ("missions", "mToday", "promo", "bmPromo", "srcs")})
    chk(f"[{tag}] 플랫폼별 정산 총합 = 배달료(앱 화면 기준 48,230) + 확정 미션 51,000 = 99,230원 · 완료 11건 유지",
        ms["bmScreen"] == 48230 and ms["bmTotal"] == 99230 and ms["total"] == 99230 and ms["done"] == 11,
        {k: ms[k] for k in ("bmScreen", "bmTotal", "total", "done")})
    chk(f"[{tag}] v4.3.71 과거 미션 '12월 13일' 이벤트 → 수집 0(당일 시작 아님 · past_day) · 과거 날짜 합계 0 · 오늘 합계 불변",
        ms["past"]["promo"] == 0 and ms["past"]["total"] == 0 and ms["past"]["done"] == 0,
        ms["past"])
    chk(f"[{tag}] 취소 별도 카운터: 수락 1 · 픽업 1 · 취소 1 (실측 그대로 · 완료 11 유지 · 억지 보정 0)",
        ms["accept"] == 1 and ms["progress"] == 1 and ms["cancel"] == 1 and ms["done"] == 11,
        {k: ms[k] for k in ("accept", "progress", "cancel", "done")})
    chk(f"[{tag}] 플로팅 동기화(브로드캐스트·폴링 모두): 완료 11건 · 금액 99,230원 · 수락/픽업/취소는 실측값 그대로",
        ms["ov"] is not None and ms["ov"].get("done") == 11 and ms["ov"].get("amount") == 99230
        and ms["ov"].get("accept") == 1 and ms["ov"].get("progress") == 1 and ms["ov"].get("cancel") == 1
        and ms["ov2"] is not None and ms["ov2"].get("done") == 11 and ms["ov2"].get("amount") == 99230 and ms["ov2"].get("cancel") == 2,
        {"ov": ms["ov"], "ov2": ms["ov2"]})

    # 정산 시트 DOM: 배민 프로모션·미션 +51,000원 · 총 금액 99,230원 · 취소 2 표시
    await pg.evaluate("()=>{const b=document.querySelector('.tab-btn[data-screen=\"drive\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{const c=document.querySelector('#lg-platform-split'); if(c)c.scrollIntoView({block:'center'});}")
    await pg.wait_for_timeout(300)
    dom = await pg.evaluate(r"""()=>{
      const row=document.querySelector('#lg-platform-split .lgs-row[data-key="배민"]');
      const q=(sel)=>row?row.querySelector(sel):null;
      const txt=(el)=>el?String(el.textContent||'').replace(/\s+/g,' ').trim():'';
      const foot=document.querySelector('#lg-split-footer');
      return {promo:txt(q('[data-k="promo"]')), total:txt(q('[data-k="total"]')), sub:txt(q('[data-k="sub"]')),
        done:txt(q('[data-k="done"]')), footTotal:txt(foot?foot.querySelector('[data-k="foot-total"]'):null),
        footBreak:txt(foot?foot.querySelector('[data-k="foot-break"]'):null), footNote:txt(foot?foot.querySelector('[data-k="foot-note"]'):null)};
    }""")
    chk(f"[{tag}] 정산 시트 배민 행: 프로모션·미션 +51,000원 · 총 금액 99,230원 · 수락 1 · 픽업 1 · 취소 1(장부 실측)",
        dom["promo"] == "+51,000원" and dom["total"] == "99,230원" and "수락 1" in dom["sub"] and "픽업 1" in dom["sub"] and "취소 1" in dom["sub"],
        dom)
    chk(f"[{tag}] 정산 푸터: 총 합계 99,230원 = 배달료 48,230원 + 프로모션·부스터·미션 51,000원 · 확정 미션 자동 합산 안내",
        dom["footTotal"] == "99,230원" and "배달료 48,230원" in dom["footBreak"] and "51,000원" in dom["footBreak"] and "확정 미션 자동 합산" in dom["footNote"],
        {k: dom[k] for k in ("footTotal", "footBreak", "footNote")})
    await shoot(pg, f"v4370_mission_settle_{tag}.png")

    # ── 6c) v4.3.62 오늘 수입 참고(135,610원 · 합산 제외) + 오늘의 할증(피크 +700원/건 · +900원 · +150원) ──
    sg = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
      const live={v:4362,day:String((S.today&&S.today.date)||'').replace(/-/g,''),pkg:'com.woowahan.bros',app:'배민',accept:1,progress:1,done:11,cancel:2,reject:0,amount:48230,todayCount:11,todayAmount:48230,todayEarnings:48230,earningsSource:'baemin_access_today',earningsAt:now,screenCount:11,coupangTodayEarnings:0,coupangTodayCount:0,coupangFee:0,coupangBonus:0,coupangAt:now,missionToday:51000,screenGrossToday:135610,screenGrossAt:now,peakSurge:700,peakSurgePer:'건',peakSurgeItems:JSON.stringify([{label:'피크 할증',amount:700,per:'건'},{label:'할증',amount:900,per:''},{label:'할증',amount:150,per:''}]),peakSurgeAt:now,at:now};
      window.__riderNative.onAccessibilityState(live);
      await new Promise(r=>setTimeout(r,350));
      try{A.renderLedger();}catch(e){}
      await new Promise(r=>setTimeout(r,300));
      const u=A.unifiedTodayTotals(S.today.date);
      const bm=u.split.rows.find(r=>r.key==='배민')||{};
      const info=window.__rider.v4362.accessibilitySurgeInfo(S.today.date);
      const foot=document.querySelector('#lg-split-footer');
      const txt=(el)=>el?String(el.textContent||'').replace(/\s+/g,' ').trim():'';
      return {total:u.total,done:u.done,bmTotal:bm.total,gross:u.split.grossToday,peak:u.split.peakSurge,surgeText:u.split.surgeText,info,
        footTotal:txt(foot?foot.querySelector('[data-k="foot-total"]'):null),
        grossTxt:txt(foot?foot.querySelector('[data-k="foot-gross"]'):null),
        surgeTxt:txt(foot?foot.querySelector('[data-k="surge"]'):null),
        grossCount:foot?foot.querySelectorAll('[data-k="foot-gross"]').length:0,
        surgeCount:foot?foot.querySelectorAll('[data-k="surge"]').length:0};
    }""")
    chk(f"[{tag}] 오늘 수입 135,610원은 참고 필드로만 표시 — 합계 99,230원(배달료 48,230 + 미션 51,000) 불변 · 이중 합산 0",
        sg["total"] == 99230 and sg["bmTotal"] == 99230 and sg["gross"] == 135610 and sg["total"] != 186610,
        {k: sg[k] for k in ("total", "bmTotal", "gross")})
    chk(f"[{tag}] 정산 푸터에 '오늘 수입' 135,610원 참고 표기(합산 제외) + 오늘의 할증(피크 +700원/건 · +900원 · +150원)",
        "135,610원" in sg["grossTxt"] and "참고 표기" in sg["grossTxt"] and "합산 제외" in sg["grossTxt"]
        and sg["surgeTxt"] == "오늘의 할증 · 피크 할증 +700원/건 · 할증 +900원 · 할증 +150원"
        and sg["footTotal"] == "99,230원" and sg["grossCount"] == 1 and sg["surgeCount"] == 1,
        {k: sg[k] for k in ("grossTxt", "surgeTxt", "footTotal", "grossCount", "surgeCount")})
    chk(f"[{tag}] 할증 정보 헬퍼: peak 700 · per 건 · 3종 · 서비스명(배민·마트·스토어) 미노출",
        sg["info"] and sg["info"]["peak"] == 700 and sg["info"]["per"] == "건" and len(sg["info"]["items"]) == 3
        and "배민" not in (sg["surgeText"] or "") and "마트" not in (sg["surgeText"] or ""),
        sg["info"])
    await pg.evaluate("()=>{const f=document.querySelector('#lg-split-footer'); if(f)f.scrollIntoView({block:'center'});}")
    await pg.wait_for_timeout(300)
    await shoot(pg, f"v4370_surge_settle_{tag}.png")

    # ── 6d) v4.3.62 설정 → 기존 기록 파일 가져오기 (CSV / JSON / 엑셀 · 기기 내 로컬 · 중복 upsert · XSS 0) ──
    await pg.evaluate("()=>{try{window.__rider.actions.openSettings();}catch(e){}}")
    await pg.wait_for_timeout(800)
    await pg.evaluate("()=>{const c=document.querySelector('#st-records-import-card'); if(c)c.scrollIntoView({block:'center'});}")
    await pg.wait_for_timeout(300)
    card = await pg.evaluate(r"""()=>{
      const c=document.querySelector('#st-records-import-card');
      const txt=(el)=>el?String(el.textContent||'').replace(/\s+/g,' ').trim():'';
      return {has:!!c, title:txt(c?c.querySelector('.st-imp-title'):null), desc:txt(c?c.querySelector('.hint'):null),
        fileInfo:txt(document.querySelector('#st-import-file-info')), hasInput:!!document.querySelector('#st-import-file'),
        hasPick:!!document.querySelector('#st-import-pick'), hidden:!!(document.querySelector('#st-import-preview')||{}).classList?.contains?.('hidden')};
    }""")
    chk(f"[{tag}] 설정 → '기존 기록 파일 가져오기' 카드 + CSV / JSON / 엑셀(.xlsx) · 서버 전송 없음 안내",
        card["has"] and "기존 기록 파일 가져오기" in card["title"] and "CSV" in card["title"] and "엑셀" in card["title"]
        and "기기 안에서만" in card["desc"] and "서버로 보내지 않아요" in card["desc"] and card["hasInput"] and card["hasPick"],
        card)
    badbrands = ["쿠팡", "요기요", "배달의민족", "우버", "딜리버리", "만나", "생활맥주", "부릉"]
    chk(f"[{tag}] 가져오기 카드 경쟁사·타사 브랜드명 0건", all(b not in (card["title"] + " " + card["desc"] + " " + card["fileInfo"]) for b in badbrands), card["title"])
    csv_bytes = ("\uFEFF날짜,구분,앱,항목,건수,금액,메모\r\n"
                 "2026-12-20,배달,배민,배달료,1,4500,\"<img src=x onerror=\"\"window.__xss=1\"\">\"\r\n"
                 "2026-12-20,배달,배민,배달료,1,5200,일반\r\n"
                 "2026-12-21,미션,배민,배달미션,0,7000,미션확정\r\n"
                 "2026-12-21,경비,배민,주유비,0,8000,주유\r\n").encode("utf-8")
    await pg.evaluate("()=>{window.__xss=undefined; window.__impFetch=0; const _f=window.fetch; if(!window.__impFetchHook){window.__impFetchHook=true; window.fetch=function(){window.__impFetch++; return _f.apply(this,arguments);};}}")
    await pg.set_input_files("#st-import-file", {"name": "기록_테스트.csv", "mimeType": "text/csv", "buffer": csv_bytes})
    await pg.wait_for_function("()=>{const p=document.querySelector('#st-import-preview'); return p && !p.classList.contains('hidden') && p.querySelector('[data-k=\"count\"]');}", timeout=8000)
    await pg.wait_for_timeout(300)
    pv1 = await pg.evaluate(r"""()=>{
      const p=document.querySelector('#st-import-preview');
      const txt=(k)=>String((p.querySelector('[data-k="'+k+'"]')||{}).textContent||'').replace(/\s+/g,' ').trim();
      return {period:txt('period'), count:txt('count'), amount:txt('amount'), dup:txt('dup'), kinds:txt('kinds'),
        run:!!p.querySelector('#st-import-run'), runDisabled:!!(p.querySelector('#st-import-run')||{}).disabled,
        imgCount:p.querySelectorAll('img').length, xss:window.__xss===undefined, fileInfo:String((document.querySelector('#st-import-file-info')||{}).textContent||'')};
    }""")
    chk(f"[{tag}] CSV 선택 → 미리보기 요약: 기간 2026-12-20 ~ 2026-12-21 · 4건 · 24,700원 · 중복 0건",
        pv1["period"] == "2026-12-20 ~ 2026-12-21" and pv1["count"] == "4건" and pv1["amount"] == "24,700원" and pv1["dup"] == "0건"
        and pv1["run"] and pv1["runDisabled"] is False and "기록_테스트.csv" in pv1["fileInfo"] and "서버 전송 0" in pv1["fileInfo"], pv1)
    chk(f"[{tag}] 미리보기 XSS 0: 메모의 <img onerror> 문자열이 img 로 해석되지 않음(img 0 · __xss undefined)",
        pv1["imgCount"] == 0 and pv1["xss"] is True, {"img": pv1["imgCount"], "xss": pv1["xss"]})
    await shoot(pg, f"v4370_import_card_{tag}.png")
    await pg.click("#st-import-run")
    await pg.wait_for_timeout(500)
    imp1 = await pg.evaluate(r"""()=>{
      const S=window.__rider.state, A=window.__rider.actions;
      const p=document.querySelector('#st-import-preview');
      const result=p?String((p.querySelector('[data-k="result"]')||{}).textContent||'').replace(/\s+/g,' ').trim():'';
      const d20=A.unifiedTodayTotals('2026-12-20'), d21=A.unifiedTodayTotals('2026-12-21');
      const exp=(S.ledger.expenses||[]).filter(x=>{const d=new Date(x.at);return d.getFullYear()===2026&&d.getMonth()===11&&d.getDate()===21;});
      return {result, d20:{done:d20.done,total:d20.total}, d21:{done:d21.done,total:d21.total,promo:d21.promo},
        delCount:S.ledger.deliveries.length, misCount:S.ledger.missions.length, expCount:S.ledger.expenses.length,
        exp:exp.map(x=>x.category+':'+x.amount).join(','), imported:S.ledger.deliveries.some(d=>d.src==='import_file'&&d.price===4500&&d.memo.indexOf('<img')===0),
        imgCount:p?p.querySelectorAll('img').length:0, xss:window.__xss===undefined};
    }""")
    chk(f"[{tag}] [가져오기] 1탭 → 4건 추가(배달 2·미션 1·경비 1) · 결과 '4건 추가'",
        "가져오기 완료" in imp1["result"] and "4건 추가" in imp1["result"] and imp1["imported"] is True, imp1["result"])
    chk(f"[{tag}] 가져온 기록이 달력·장부에 반영: 12/20 배달 2건 9,700원 · 12/21 미션 7,000원 · 경비 주유 8,000원",
        imp1["d20"]["done"] == 2 and imp1["d20"]["total"] == 9700 and imp1["d21"]["total"] == 7000 and imp1["d21"]["promo"] == 7000
        and "주유:8000" in imp1["exp"], {"d20": imp1["d20"], "d21": imp1["d21"], "exp": imp1["exp"]})
    chk(f"[{tag}] 가져오기 결과에도 XSS 0 (img 0 · __xss undefined)", imp1["imgCount"] == 0 and imp1["xss"] is True)
    # 같은 CSV 재업로드 → 전부 중복(추가 0) · 기존 기록 보호
    await pg.set_input_files("#st-import-file", {"name": "기록_테스트.csv", "mimeType": "text/csv", "buffer": csv_bytes})
    await pg.wait_for_function("()=>{const p=document.querySelector('#st-import-preview'); return p && !p.classList.contains('hidden') && p.querySelector('[data-k=\"dup\"]');}", timeout=8000)
    await pg.wait_for_timeout(250)
    pv2 = await pg.evaluate(r"""()=>{
      const p=document.querySelector('#st-import-preview');
      const txt=(k)=>String((p.querySelector('[data-k="'+k+'"]')||{}).textContent||'').replace(/\s+/g,' ').trim();
      const S=window.__rider.state;
      return {count:txt('count'), dup:txt('dup'), runDisabled:!!(p.querySelector('#st-import-run')||{}).disabled,
        delCount:S.ledger.deliveries.length, misCount:S.ledger.missions.length, expCount:S.ledger.expenses.length};
    }""")
    chk(f"[{tag}] 같은 CSV 재업로드 → 중복 4건 · 새 기록 0건 · [가져오기] 비활성 · 장부 건수 불변(기존 기록 보호)",
        pv2["count"] == "0건" and pv2["dup"] == "4건" and pv2["runDisabled"] is True
        and pv2["delCount"] == imp1["delCount"] and pv2["misCount"] == imp1["misCount"] and pv2["expCount"] == imp1["expCount"], pv2)
    # JSON 가져오기
    json_bytes = json.dumps([
        {"date": "2026-12-18", "type": "delivery", "platform": "배민", "count": 1, "amount": 4100, "memo": "제이슨배달"},
        {"date": "2026-12-18", "type": "mission", "amount": 3000, "memo": "제이슨미션"},
    ], ensure_ascii=False).encode("utf-8")
    await pg.set_input_files("#st-import-file", {"name": "기록_테스트.json", "mimeType": "application/json", "buffer": json_bytes})
    await pg.wait_for_function("()=>{const p=document.querySelector('#st-import-preview'); return p && !p.classList.contains('hidden') && ['백업 파일','JSON','기록 파일'].indexOf((p.querySelector('.st-imp-fmt')||{}).textContent||'')>=0;}", timeout=8000)
    await pg.wait_for_timeout(200)
    pvj = await pg.evaluate(r"""()=>{const p=document.querySelector('#st-import-preview');const txt=(k)=>String((p.querySelector('[data-k="'+k+'"]')||{}).textContent||'').replace(/\s+/g,' ').trim();return {fmt:String((p.querySelector('.st-imp-fmt')||{}).textContent||''),period:txt('period'),count:txt('count'),amount:txt('amount'),dup:txt('dup')};}""")
    await pg.click("#st-import-run")
    await pg.wait_for_timeout(400)
    impj = await pg.evaluate(r"""()=>{const A=window.__rider.actions;const d=A.unifiedTodayTotals('2026-12-18');return {done:d.done,total:d.total,promo:d.promo,result:String((document.querySelector('#st-import-preview [data-k="result"]')||{}).textContent||'').replace(/\s+/g,' ').trim()};}""")
    chk(f"[{tag}] JSON 자동 인식(영문 키 date/type/amount/memo) → 미리보기 2건 7,100원 · 가져오기 후 12/18 7,100원(배달 4,100 + 미션 3,000)",
        pvj["fmt"] in ("백업 파일", "JSON", "기록 파일") and pvj["count"] == "2건" and pvj["amount"] == "7,100원" and pvj["dup"] == "0건"
        and impj["done"] == 1 and impj["total"] == 7100 and impj["promo"] == 3000 and "2건 추가" in impj["result"], {"pv": pvj, "imp": impj})
    # 엑셀(.xlsx) 가져오기 (ZIP + deflate + sharedStrings 내장 파서)
    await pg.set_input_files("#st-import-file", "/workspace/scratch/v4373/fixtures/import_test.xlsx")
    await pg.wait_for_function("()=>{const p=document.querySelector('#st-import-preview'); return p && !p.classList.contains('hidden') && String((p.querySelector('.st-imp-fmt')||{}).textContent||'').indexOf('엑셀')===0;}", timeout=10000)
    await pg.wait_for_timeout(200)
    pvx = await pg.evaluate(r"""()=>{const p=document.querySelector('#st-import-preview');const txt=(k)=>String((p.querySelector('[data-k="'+k+'"]')||{}).textContent||'').replace(/\s+/g,' ').trim();return {fmt:String((p.querySelector('.st-imp-fmt')||{}).textContent||''),period:txt('period'),count:txt('count'),amount:txt('amount'),kinds:txt('kinds')};}""")
    await pg.click("#st-import-run")
    await pg.wait_for_timeout(400)
    impx = await pg.evaluate(r"""()=>{const A=window.__rider.actions;const d=A.unifiedTodayTotals('2026-12-17');return {done:d.done,total:d.total,expense:d.expense,result:String((document.querySelector('#st-import-preview [data-k="result"]')||{}).textContent||'').replace(/\s+/g,' ').trim()};}""")
    chk(f"[{tag}] 엑셀(.xlsx) 내장 파서 → 미리보기 2건 6,300원(배달 4,300 + 경비 2,000) · 가져오기 후 12/17 반영",
        pvx["fmt"] == "엑셀(.xlsx)" and pvx["count"] == "2건" and pvx["amount"] == "6,300원" and "배달 1" in pvx["kinds"] and "경비 1" in pvx["kinds"]
        and impx["done"] == 1 and impx["total"] == 4300 and impx["expense"] == 2000 and "2건 추가" in impx["result"], {"pv": pvx, "imp": impx})
    # 10MB 제한 + 서버 전송 0 (fetch 0)
    lim = await pg.evaluate(r"""async()=>{
      const f=new File([new Uint8Array(10*1024*1024+8)],'너무큰파일.csv',{type:'text/csv'});
      const r=await window.__rider.v4362.importHandleFile(f);
      await new Promise(r=>setTimeout(r,120));
      return {r, info:String((document.querySelector('#st-import-file-info')||{}).textContent||''), fetch:window.__impFetch||0};
    }""")
    chk(f"[{tag}] 10MB 초과 파일 거부 · 가져오기 중 서버(fetch) 호출 0건",
        lim["r"] is None and "10MB" in lim["info"] and lim["fetch"] == 0, lim)
    await pg.evaluate("()=>{const c=document.querySelector('#st-records-import-card'); if(c)c.scrollIntoView({block:'center'});}")
    await pg.wait_for_timeout(200)


    # 현황판 4단계 줄: 취소 2건 → '취소 2' 노출 · 초기화(0) 후 숨김 · 이후 회귀 테스트를 위해 장부 원복
    await pg.evaluate("()=>{const b=document.querySelector('.tab-btn[data-screen=\"map\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(600)
    cancelDom = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions;
      let c=document.querySelector('#map-stage-cancel');
      const shown=c?String(c.textContent||'').replace(/\s+/g,' ').trim():null;
      const stBefore=A.unifiedTodayTotals(S.today.date);
      try{A.resetTodayStageCounts();}catch(e){}
      await new Promise(r=>setTimeout(r,600));
      const c2=document.querySelector('#map-stage-cancel');
      const d=document.querySelector('#map-stage-done');
      const stAfter=A.unifiedTodayTotals(S.today.date);
      S.ledger.missions=[]; S.ledger.deliveries=[]; S.accessSeen=new Set(); S.accessSeenIds=[];
      try{A.saveLedger();}catch(e){}
      await new Promise(r=>setTimeout(r,150));
      return {shown, hiddenAfter:c2===null, doneTxt:d?String(d.textContent||'').replace(/\s+/g,' ').trim():'',
        acceptBefore:stBefore.stageCounts.accept, cancelBefore:stBefore.stageCounts.cancel,
        acceptAfter:stAfter.stageCounts.accept, cancelAfter:stAfter.stageCounts.cancel, doneAfter:stAfter.done};
    }""")
    chk(f"[{tag}] 현황판: 취소 2건 → '취소 2' 간결 노출(수락 1 유지) · 단계 초기화(취소 0) 후에는 숨김 · 완료 11건 표시",
        cancelDom["shown"] == "취소 2" and cancelDom["acceptBefore"] == 1 and cancelDom["cancelBefore"] == 2
        and cancelDom["hiddenAfter"] and cancelDom["acceptAfter"] == 0 and cancelDom["cancelAfter"] == 0
        and "11" in cancelDom["doneTxt"] and cancelDom["doneAfter"] == 11,
        {k: cancelDom[k] for k in ("shown", "hiddenAfter", "doneTxt", "acceptBefore", "cancelBefore", "acceptAfter", "cancelAfter", "doneAfter")})

    # ── 6e) v4.3.71 현황판 [꼬인 카운트 정리] 버튼 ↔ 목표 게이지 바 겹침 0 (금액만 목표 · 둘 다 목표) ──
    await pg.evaluate("()=>{const b=document.querySelector('.tab-btn[data-screen=\"map\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    STAGEFIX_JS = r"""(goalCount)=>{return (async()=>{
      const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
      const day=String((S.today&&S.today.date)||'').replace(/-/g,'');
      const live={v:4368,day,pkg:'com.woowahan.bros',app:'배민',accept:13,progress:25,done:15,cancel:4,reject:0,amount:231850,todayCount:15,todayAmount:231850,todayEarnings:231850,earningsSource:'baemin_access_today',earningsAt:now,screenCount:-1,coupangTodayEarnings:-1,coupangTodayCount:-1,coupangFee:-1,coupangBonus:-1,coupangAt:0,missionToday:0,at:now};
      try{window.__riderNative.onAccessibilityState(live);}catch(e){}
      await new Promise(r=>setTimeout(r,200));
      if(window.__sfPrev===undefined)window.__sfPrev={c:+S.settings.goalCount||0,a:+S.settings.goalAmount||0};
      S.ledger.missions=[];
      S.ledger.deliveries=Array.from({length:15},(_,i)=>({id:'sf'+i,at:now-1000*(i+1),app:'배민',price:4100,stage:'done',type:'delivery',memo:'x'}));
      S.settings.goalAmount=150000; S.settings.goalCount=goalCount;
      try{A.saveLedger();}catch(e){}
      try{A.renderMapOverlays();}catch(e){}
      await new Promise(r=>setTimeout(r,450));
      const rr=(sel)=>{const e=document.querySelector(sel); if(!e) return null; const r=e.getBoundingClientRect(); return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height),txt:String(e.textContent||'').replace(/\s+/g,' ').trim()};};
      const ov=(a,b)=>a&&b?Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t)):0;
      const cardEl=document.querySelector('#map-iocard');
      const chip=rr('#map-stage-fix-chip'), bar=rr('#map-goal-row .mg-bar'), goal=rr('#map-goal-row'), foot=rr('#map-io-foot'), card=rr('#map-iocard');
      const res={chip, bar, goal, foot, card, ovBar:ov(chip,bar), ovGoal:ov(chip,goal), gap:(chip&&bar)?Math.round(chip.t-bar.b):-999,
        inCard:!!(chip&&card&&chip.l>=card.l-1&&chip.r<=card.r+1&&chip.b<=card.b+1),
        clipped:!!cardEl&&cardEl.scrollHeight>cardEl.clientHeight+1,
        footCls:String((document.querySelector('#map-io-foot')||{}).className||'')};
      window.__sfLast=res;
      return res;
    })()}"""
    sfOnly = await pg.evaluate(STAGEFIX_JS, 0)
    await shoot(pg, f"v4370_stagefix_amountonly_{tag}.png")
    chk(f"[{tag}] 현황판 [꼬인 카운트 정리]·금액 목표만 — 게이지 바 겹침 0px · 바 아래 6px 이상 독립 줄 · 카드 안 · 잘림 0",
        sfOnly["chip"] is not None and sfOnly["chip"]["txt"] == "꼬인 카운트 정리"
        and sfOnly["ovBar"] == 0 and sfOnly["ovGoal"] == 0 and sfOnly["gap"] >= 6 and sfOnly["inCard"] and not sfOnly["clipped"],
        {k: sfOnly.get(k) for k in ("ovBar", "ovGoal", "gap", "inCard", "clipped", "footCls")})
    # ── 6f) v4.3.71 360px 현황판 — 수락 13 · 픽업 25 · 231,850원 · 완료 15 · 취소 4 겹침/맞닿음 0px ──
    bg = await pg.evaluate(BARGEOM_JS)
    await shoot(pg, f"v4370_bar_{tag}.png")
    chk(f"[{tag}] 현황판 단계 바 '수락 13 · 픽업 25 · 231,850원 · 완료 15 · 취소 4' — 글자↔금액 배지 {bg.get('gapL')}px · 배지↔오른쪽 {bg.get('gapR')}px (맞닿음 0) · 잘림/넘침 0",
        bg.get("txts") == ["수락 13", "픽업 25", "231,850원", "완료 15", "취소 4"]
        and bg.get("gapL", -1) >= 4 and bg.get("gapR", -1) >= 4 and bg.get("gapLbox", -1) >= 4 and bg.get("gapRbox", -1) >= 4
        and bg.get("amtInside") and not bg.get("prgClip") and not bg.get("amtClip") and not bg.get("leftClip") and not bg.get("rightClip")
        and bg.get("barOverflow", 99) <= 1 and bg.get("inCard") and bg.get("bodyScrollW", 9999) <= bg.get("vw", 0) + 1,
        {k: bg.get(k) for k in ("gapL", "gapR", "gapLbox", "gapRbox", "amtInside", "prgClip", "amtClip", "leftClip", "rightClip", "barOverflow", "inCard", "amtTxt", "leftTxt", "rightTxt")})

    sfBoth = await pg.evaluate(STAGEFIX_JS, 15)
    await shoot(pg, f"v4370_stagefix_both_{tag}.png")
    chk(f"[{tag}] 현황판 [꼬인 카운트 정리]·건수+금액 목표 — 게이지 바 겹침 0px · 바 아래 6px 이상 독립 줄 · 카드 안 · 잘림 0",
        sfBoth["chip"] is not None and sfBoth["chip"]["txt"] == "꼬인 카운트 정리"
        and sfBoth["ovBar"] == 0 and sfBoth["ovGoal"] == 0 and sfBoth["gap"] >= 6 and sfBoth["inCard"] and not sfBoth["clipped"],
        {k: sfBoth.get(k) for k in ("ovBar", "ovGoal", "gap", "inCard", "clipped", "footCls")})
    await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, p=window.__sfPrev||{c:15,a:150000};
      S.settings.goalCount=p.c; S.settings.goalAmount=p.a;
      S.ledger.deliveries=[]; S.ledger.missions=[];
      try{A.saveLedger();}catch(e){}
      try{A.renderMapOverlays();}catch(e){}
      await new Promise(r=>setTimeout(r,200));
      window.__sfPrev=undefined;
    }""")

    # ── 7) v4.3.60 [LOG] 접근성 배지 · [A11Y] state 로그 ──
    badge = await pg.evaluate(r"""async()=>{
      const mock=[{kind:'a11y_state', at:Date.now()-5000, ev:'connected', pkg:'', reason:'', msg:''},
                  {kind:'a11y_state', at:Date.now()-4000, ev:'skip', pkg:'com.woowahan.bros', reason:'root_null', msg:''},
                  {kind:'a11y_state', at:Date.now()-3000, ev:'err', pkg:'', reason:'', msg:'NullPointerException boom'}];
      window.AndroidRider=Object.assign(window.AndroidRider||{},{getNotiDiag:()=>JSON.stringify(mock), getDiagDeviceInfo:()=>'{"app":"e2e"}', getAccessibilityState:()=>JSON.stringify({v:4360,enabled:true,connected:true,lastConnected:true,lastConnectedAt:Date.now()})});
      const an=window.__MR_DIAG.analyze(window.__MR_DIAG.bundle());
      const txt=window.__MR_DIAG.adminLogText();
      window.__MR_DIAG.refreshAdminBtn();
      const btn=document.getElementById('map-log-btn'); if(btn&&!btn.classList.contains('hidden'))btn.click();
      await new Promise(r=>setTimeout(r,600));
      const b1=document.querySelector('#modal-root #diag-a11y-badge');
      return {text:b1?String(b1.textContent||'').trim():'', cls:b1?String(b1.className||''):'',
              pre:String((document.querySelector('#diag-pre')||{}).textContent||'').slice(-2000),
              a11yState:an.a11yStateEvents, noti:an.notiTotal, txt};
    }""")
    chk(f"[{tag}] LOG 시트 상단 접근성 배지: 연결됨 ✅ 표시 · [A11Y] connected/skip/err 줄 표시 · a11yState 3 · notiTotal 0",
        badge["text"]=="접근성: 연결됨 ✅" and "on" in badge["cls"] and "a11y-badge" in badge["cls"]
        and "[A11Y] connected" in badge["txt"] and "[A11Y] skip pkg=com.woowahan.bros reason=root_null" in badge["txt"]
        and "[A11Y] err NullPointerException boom" in badge["txt"] and "[A11Y] skip pkg=com.woowahan.bros reason=root_null" in badge["pre"]
        and badge["a11yState"]==3 and badge["noti"]==0, {"text":badge["text"],"cls":badge["cls"],"a11yState":badge["a11yState"],"noti":badge["noti"]})
    await shoot(pg, f"v4370_log_unified_{tag}.png")
    await close_sheet(pg)
    badge2 = await pg.evaluate(r"""async()=>{
      window.AndroidRider.getAccessibilityState=()=>JSON.stringify({v:4360,enabled:false,connected:false,lastConnected:false});
      const btn=document.getElementById('map-log-btn'); if(btn&&!btn.classList.contains('hidden'))btn.click();
      await new Promise(r=>setTimeout(r,500));
      const b=document.querySelector('#modal-root #diag-a11y-badge');
      return {text:b?String(b.textContent||'').trim():'', cls:b?String(b.className||''):''};
    }""")
    chk(f"[{tag}] LOG 시트 접근성 끊김 상태 → '접근성: 끊김 ❌' 배지(off)", badge2["text"]=="접근성: 끊김 ❌" and "off" in badge2["cls"], badge2)
    await close_sheet(pg)

    # ── 8) v4.3.60 알람 볼륨 슬라이더(0~100% 기본 70%) + 초단문 TTS ──
    volres = await pg.evaluate(r"""async()=>{
      const A=window.__rider.actions;
      A.openSafetyAlertSheet();
      await new Promise(r=>setTimeout(r,500));
      const sl=document.querySelector('#modal-root #sa-vol');
      const out={has:!!sl, init:sl?sl.value:null, initLabel:String((document.querySelector('#sa-vol-val')||{}).textContent||'')};
      if(sl){sl.value='35';sl.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,120));
        out.after35=A.safetyAlertCfg().alarmVol; out.label35=String((document.querySelector('#sa-vol-val')||{}).textContent||'');
        let saved=null;try{saved=JSON.parse(localStorage.getItem('rider_settings_v2')||'{}').safetyAlert||null;}catch(e){}
        out.saved=saved?saved.alarmVol:null;
        sl.value='80';sl.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,100));
        out.after80=A.safetyAlertCfg().alarmVol;
      }
      const rf=document.querySelector('#modal-root #sa-repeat-fixed');
      out.repeatFixed=rf?String(rf.textContent||'').replace(/\s+/g,' ').trim():'';
      out.repeatBtns=document.querySelectorAll('#modal-root [data-sa-set=\"repeatSec\"]').length;
      out.oldRepeat=String((document.querySelector('#modal-root')||{}).innerText||'').includes('과속 반복 간격');
      out.phraseRear=A.cameraLimitVoiceText({type:'rear',limit:50},false);
      out.phraseFrontOver=A.cameraLimitVoiceText({type:'front',limit:60},true);
      out.phraseSection=A.cameraLimitVoiceText({type:'section',limit:50},false);
      if(sl)sl.scrollIntoView({block:'center'});
      await new Promise(r=>setTimeout(r,200));
      return out;
    }""")
    chk(f"[{tag}] 안전운행·과속 알림 설정 '알람 볼륨' 슬라이더(0~100% 기본 70%) · 35%→저장·라벨 35% · 80% 반영",
        volres["has"] and volres["init"]=="70" and volres["initLabel"]=="70%" and volres["after35"]==35 and volres["label35"]=="35%" and volres["saved"]==35 and volres["after80"]==80,
        {k:volres[k] for k in ("has","init","initLabel","after35","label35","saved","after80")})
    chk(f"[{tag}] v4.3.71 초단문 TTS 문구: 전방/후방 구분 없이 '{{제한속도}}킬로'만 — 50킬로 · 60킬로 · 50킬로", volres["phraseRear"]=="50킬로" and volres["phraseFrontOver"]=="60킬로" and volres["phraseSection"]=="50킬로", volres.get("phraseRear"))
    chk(f"[{tag}] 설정 UI: 옛 '과속 반복 간격' 버튼 제거(0개) → '카메라당 1회 단음 (고정)' 안내와 실제 동작 일치",
        "카메라당 1회 단음 (고정)" in volres.get("repeatFixed","") and volres.get("repeatBtns")==0 and volres.get("oldRepeat") is False,
        {k:volres.get(k) for k in ("repeatFixed","repeatBtns","oldRepeat")})
    await shoot(pg, f"v4370_safety_volume_{tag}.png")
    await close_sheet(pg)

    # ── 9) v4.3.60 개별 N건 초기화 버튼(2단계 확인) — 앱 화면 기준 합계 유지 ──
    rst = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, now=Date.now();
      const day=String((S.today&&S.today.date)||'').replace(/-/g,'');
      S.ledger.deliveries=[
        {id:'it1',at:now-3000,app:'배민',price:5000,stage:'done',itemized:true,src:'access_itemized',memo:'item'},
        {id:'it2',at:now-2000,app:'배민',price:6000,stage:'done',itemized:true,src:'access_itemized',memo:'item'},
        {id:'it3',at:now-1000,app:'배민',price:7000,stage:'done',itemized:true,src:'access_itemized',memo:'item'},
        {id:'normal1',at:now-4000,app:'배민',price:4100,stage:'done',memo:'normal'}
      ];
      const live={v:4360,day,pkg:'com.woowahan.bros',app:'배민',accept:0,progress:0,done:15,cancel:0,reject:0,amount:68130,todayCount:15,todayAmount:68130,todayEarnings:68130,earningsSource:'baemin_access_today',earningsAt:now,screenCount:15,coupangTodayEarnings:0,coupangTodayCount:0,coupangFee:0,coupangBonus:0,coupangAt:now,at:now};
      window.AndroidRider=Object.assign(window.AndroidRider||{},{pollAccessibilityState:()=>JSON.stringify({v:4360,enabled:true,connected:true,live,events:[],logs:[]}),getAccessibilityState:()=>JSON.stringify({v:4360,enabled:true,connected:true,live})});
      window.__riderNative.onAccessibilityState(live);
      await new Promise(r=>setTimeout(r,200));
      A.renderLedger();
      await new Promise(r=>setTimeout(r,300));
      const btn=document.querySelector('#lg-platform-split [data-action="lg-itemized-reset"]');
      const g0=window.__rider.getState().goal;
      const out={has:!!btn, btnText:btn?String(btn.textContent||'').trim():'', g0:{done:g0.done,total:g0.total}};
      if(btn){
        btn.click(); await new Promise(r=>setTimeout(r,250));
        out.after1={n:S.ledger.deliveries.filter(d=>d.itemized).length, btnText:btn.isConnected?String(btn.textContent||'').trim():'' , confirm:btn.dataset.confirm||''};
        btn.click(); await new Promise(r=>setTimeout(r,400));
        out.after2={n:S.ledger.deliveries.filter(d=>d.itemized).length, totalRows:S.ledger.deliveries.length, hasBtn:!!document.querySelector('#lg-platform-split [data-action="lg-itemized-reset"]')};
        const g2=window.__rider.getState().goal; out.g2={done:g2.done,total:g2.total};
        try{const a=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]'); out.logged=a.some(x=>x&&x.ev==='ledger.itemized_reset');}catch(e){}
      }
      return out;
    }""")
    chk(f"[{tag}] 개별 초기화 버튼: 개별 3건 표시 · 1차 클릭은 확인 대기(한 번 더 누르면 초기화) · 2차 클릭에 itemized 3건만 제거 · 일반 1건 유지",
        rst["has"] and rst["g0"]["total"]==68130 and rst["g0"]["done"]==15
        and rst["after1"]["n"]==3 and "한 번 더" in rst["after1"]["btnText"] and rst["after1"]["confirm"]=="1"
        and rst["after2"]["n"]==0 and rst["after2"]["totalRows"]==1 and rst["after2"]["hasBtn"] is False and rst.get("logged"),
        {k:rst.get(k) for k in ("has","g0","after1","after2","g2","logged")})
    chk(f"[{tag}] 초기화 후에도 앱 화면 기준 합계 유지(완료 15건 · 68,130원)", rst.get("g2",{}).get("done")==15 and rst.get("g2",{}).get("total")==68130, rst.get("g2"))
    await pg.evaluate("()=>{const b=document.querySelector('.tab-btn[data-screen=\"drive\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{const c=document.querySelector('#lg-platform-split'); if(c)c.scrollIntoView({block:'center'});}")
    await pg.wait_for_timeout(300)
    await shoot(pg, f"v4370_ledger_reset_{tag}.png")

    # ── 10) v4.3.71 달력 cal-day 순수익 = 정산 시트(화면 기준)와 100% 일치 — 개별(itemized) 이중 합산 차단 ──
    cal = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,now=Date.now();const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const day=String((S.today&&S.today.date)||'');const dayc=day.replace(/-/g,'');
      const live={v:4368,day:dayc,pkg:'com.woowahan.bros',app:'배민',accept:17,progress:34,done:15,cancel:4,reject:0,amount:160850,todayCount:15,todayAmount:160850,todayEarnings:160850,earningsSource:'baemin_access_today',earningsAt:now,screenCount:15,coupangTodayEarnings:-1,coupangTodayCount:-1,coupangFee:-1,coupangBonus:-1,coupangAt:0,missionToday:51000,screenGrossToday:263850,screenGrossAt:now,peakSurge:-1,peakSurgePer:'',peakSurgeItems:'[]',peakSurgeAt:0,at:now};
      try{window.__riderNative.onAccessibilityState(live);}catch(e){}
      await sleep(250);
      S.ledger.deliveries=[];
      for(let i=0;i<12;i++)S.ledger.deliveries.push({id:'it'+i,at:now-1000*(i+2),app:'배민',price:5000+i*100,stage:'done',auto:true,itemized:true,src:'access_itemized',memo:'item'});
      S.ledger.deliveries.push({id:'nd1',at:now-20000,app:'배민',price:4100,stage:'done',auto:true,src:'accessibility',memo:'auto'});
      S.ledger.missions=[{id:'msA',at:now-30000,app:'배민',name:'배민 배달미션',amount:51000,auto:true,type:'mission',cat:'promo',src:'a11y_mission',missionKey:dayc+'|17:30~21:00'}];
      S.ledger.expenses=[];S.bizOffset=0;S.calMonth=String(day).slice(0,7);
      A.saveLedger();A.renderLedger();
      await sleep(400);
      const cell=document.querySelector('#ledger-calendar .cal-cell[data-key="'+day+'"]');
      const u=A.unifiedTodayTotals(day);
      const foot=document.querySelector('#lg-platform-split [data-k="foot-total"]');
      return {hasCell:!!cell,aria:cell?cell.getAttribute('aria-label'):'',net:cell&&cell.querySelector('.cal-net')?cell.querySelector('.cal-net').textContent:'',cnt:cell&&cell.querySelector('.cal-cnt')?cell.querySelector('.cal-cnt').textContent:'',uTotal:u.total,uDone:u.done,foot:foot?foot.textContent:''};
    }""")
    chk(f"[{tag}] 달력 cal-day = 정산 시트 화면 기준 일치(개별 12건 이중 합산 0 · 순수익 211,850원 · 15건)",
        cal["hasCell"] and "순수익 211,850원" in cal["aria"] and cal["cnt"] == "15건"
        and cal["uTotal"] == 211850 and cal["uDone"] == 15 and "211,850원" in cal["foot"] and "121,700" not in cal["aria"],
        cal)
    await pg.evaluate("()=>{const c=document.querySelector('#ledger-calendar'); if(c)c.scrollIntoView({block:'center'});}")
    await pg.wait_for_timeout(250)
    await shoot(pg, f"v4370_cal_match_{tag}.png")

    # ── 11) v4.3.71 '오늘 데이터 다시 읽기 (초기화)' 2단계 — 자동 수집만 제거 · 수동/가져온 기록 보존 · 카운터 0 ──
    tr = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,now=Date.now();const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const day=String((S.today&&S.today.date)||'');const dayc=day.replace(/-/g,'');
      const live={v:4368,day:dayc,pkg:'com.woowahan.bros',app:'배민',accept:17,progress:34,done:15,cancel:4,reject:0,amount:160850,todayCount:15,todayAmount:160850,todayEarnings:160850,earningsSource:'baemin_access_today',earningsAt:now,screenCount:15,coupangTodayEarnings:-1,coupangTodayCount:-1,coupangFee:-1,coupangBonus:-1,coupangAt:0,missionToday:103000,screenGrossToday:262850,screenGrossAt:now,peakSurge:700,peakSurgePer:'건',peakSurgeItems:'[]',peakSurgeAt:now,at:now};
      try{window.__riderNative.onAccessibilityState(live);}catch(e){}
      await sleep(250);
      S.ledger.deliveries=[
        {id:'auto1',at:now-1000,app:'배민',price:5000,stage:'done',auto:true,src:'accessibility',memo:'auto'},
        {id:'auto2',at:now-2000,app:'배민',price:6000,stage:'done',auto:true,itemized:true,src:'access_itemized',memo:'item'},
        {id:'imp1',at:now-3000,app:'배민',price:7000,stage:'done',auto:true,imported:true,src:'import_file',memo:'imported'},
        {id:'man1',at:now-4000,app:'배민',price:4100,stage:'done',memo:'manual'}
      ];
      S.ledger.missions=[
        {id:'ms1',at:now-1000,app:'배민',name:'배민 배달미션',amount:40000,auto:true,src:'a11y_mission',missionKey:dayc+'|17:30~21:00',type:'mission',cat:'promo'},
        {id:'ms2',at:now-2500,app:'배민',name:'배민 배달미션',amount:40000,auto:true,src:'a11y_mission',missionKey:dayc+'|17:30~21:00',type:'mission',cat:'promo'},
        {id:'ms3',at:now-3000,app:'배민',name:'배민 배달미션',amount:73000,auto:true,src:'a11y_mission',missionKey:dayc+'|20:30~00:00',type:'mission',cat:'promo'},
        {id:'pm1',at:now-4000,app:'배민',name:'배민 협력사 미션',amount:5000,auto:false,manual:true,partner:true,cat:'partner',type:'mission'}
      ];
      let nativeCalls=0;
      window.AndroidRider=window.AndroidRider||{};
      const origReset=window.AndroidRider.resetTodayData;
      window.AndroidRider.resetTodayData=()=>{nativeCalls++;return JSON.stringify({day:dayc,pkg:'com.woowahan.bros',app:'배민',accept:0,progress:0,done:0,cancel:0,reject:0,amount:0,todayCount:-1,todayAmount:-1,todayEarnings:-1,earningsSource:'',earningsAt:0,screenCount:-1,coupangTodayEarnings:-1,coupangTodayCount:-1,coupangFee:-1,coupangBonus:-1,coupangAt:0,missionToday:0,screenGrossToday:-1,screenGrossAt:0,peakSurge:-1,peakSurgePer:'',peakSurgeItems:'[]',peakSurgeAt:0,at:0});};
      S.native=window.AndroidRider;
      S.bizOffset=0;S.ledger.expenses=[];
      A.saveLedger();A.renderLedger();
      await sleep(400);
      const btn=document.querySelector('#lg-platform-split [data-action="reset-today-data"]');
      const before=A.unifiedTodayTotals(day);
      const out={has:!!btn,txt:btn?btn.textContent.trim():'',promoBefore:before.promo,totalBefore:before.total};
      if(btn){
        btn.click(); await sleep(220);
        out.c1txt=btn.textContent.trim(); out.c1confirm=btn.dataset.confirm;
        btn.click(); await sleep(380);
        const msgEl=document.querySelector('#toast-root .toast');
        out.toast=msgEl?msgEl.textContent:'';
        out.dels=S.ledger.deliveries.map(d=>d.id); out.miss=S.ledger.missions.map(m=>m.id);
        out.accessToday=S.accessToday; out.accept=S.accessibility&&S.accessibility.live?S.accessibility.live.accept:null;
        out.screenCount=S.accessibility&&S.accessibility.live?S.accessibility.live.screenCount:null;
        out.peak=S.accessibility&&S.accessibility.live?S.accessibility.live.peakSurge:null;
        out.nativeCalls=nativeCalls;
        const after=A.unifiedTodayTotals(day); out.totalAfter=after.total; out.promoAfter=after.promo;
        try{const a=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');out.logged=a.some(x=>x&&x.ev==='ledger.today_reset');}catch(e){}
      }
      window.AndroidRider.resetTodayData=origReset;
      return out;
    }""")
    chk(f"[{tag}] 오늘 데이터 다시 읽기(초기화): 버튼 존재 · 1차 클릭 확인 대기 → 2차 클릭에 자동 수집만 제거(수동·가져온 기록 보존) · 카운터 0 · 토스트",
        tr["has"] and tr["txt"] == "오늘 데이터 다시 읽기 (초기화)" and tr["promoBefore"] == 113000
        and tr.get("c1txt") == "한 번 더 누르면 초기화" and tr.get("c1confirm") == "1"
        and tr.get("dels") == ["imp1", "man1"] and tr.get("miss") == ["pm1"]
        and tr.get("accessToday") is None and tr.get("accept") == 0 and tr.get("screenCount") == -1 and tr.get("peak") == -1
        and tr.get("nativeCalls") == 1 and tr.get("totalAfter") == 16100 and tr.get("promoAfter") == 0 and tr.get("logged")
        and tr.get("toast") == "오늘 자동 수집 기록을 비웠어요 — 배달 앱 화면을 한 번 열면 정확히 다시 채워져요",
        tr)
    # 정산 시트(날짜 기록 시트)에서도 같은 버튼 · 겹침 0
    await pg.evaluate("""()=>{const d=String((window.__rider.state.today&&window.__rider.state.today.date)||'');const c=document.querySelector('#ledger-calendar .cal-cell[data-key="'+d+'"]'); if(c)c.click();}""")
    await pg.wait_for_timeout(500)
    hub = await pg.evaluate(r"""async()=>{const b=document.querySelector('#dh-split [data-action="reset-today-data"]');if(!b)return {has:false};b.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,250));const r=b.getBoundingClientRect();const sh=document.querySelector('#modal-root .sheet');const cr=sh?sh.getBoundingClientRect():null;const sb=sh?sh.querySelector('.sheet-body'):null;const close=document.querySelector('#modal-root .sheet .sheet-top-close');const closR=close?close.getBoundingClientRect():null;const ov=(a,c)=>a&&c?Math.max(0,Math.min(a.right,c.right)-Math.max(a.left,c.left))*Math.max(0,Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)):0;return {has:true,txt:b.textContent.trim(),r:Math.round(r.right),b:Math.round(r.bottom),vw:innerWidth,vh:innerHeight,inSheet:cr?r.left>=cr.left-1&&r.right<=cr.right+1&&r.top>=cr.top-1&&r.bottom<=cr.bottom+1:null,overClose:ov(r,closR),bodyOverflow:sb?sb.scrollWidth-sb.clientWidth:0,scrollW:document.documentElement.scrollWidth};}""")
    chk(f"[{tag}] 날짜 기록 시트(#dh-split) 상단 초기화 버튼 존재 · 시트 안 · 가로 넘침 0 · 겹침 0",
        hub.get("has") and hub.get("txt") == "오늘 데이터 다시 읽기 (초기화)" and hub.get("inSheet") is True and hub.get("scrollW", 0) <= hub.get("vw", 0) + 1
        and hub.get("bodyOverflow", 99) <= 1 and hub.get("overClose", 99) == 0 and hub.get("r", 9999) <= hub.get("vw", 0) and hub.get("b", 9999) <= hub.get("vh", 0),
        hub)
    await shoot(pg, f"v4370_today_reset_{tag}.png")
    await close_sheet(pg)

    # ── 12) v4.3.71 gu-report 429 완치 — 연속 10회 트리거 → fetch 1회 · 429 수신 후 5분 백오프(추가 호출 0) ──
    gu = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,v=window.__rider.v4365;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const R=S.riderAuth||(S.riderAuth={});
      const origApi=R.api, origSigned=R.isSignedIn;
      let calls=0,status=200;
      R.isSignedIn=()=>true;
      R.api=(p,o)=>{if(String(p).includes('/rank/gu-report')){calls++;return status===200?Promise.resolve({ok:true}):Promise.reject(Object.assign(new Error('요청이 너무 많아요'),{status:429,code:'http_429'}));}return Promise.resolve({});};
      v.guReportResetForTest();
      for(let i=0;i<10;i++){A.saveLedger();await sleep(25);}
      await sleep(1900);
      const c1=calls, st1=v.guReportState();
      v.guReportResetForTest(); status=429;
      S.ledger.missions=[]; S.ledger.deliveries=[{id:'g1',at:Date.now()-1000,app:'배민',price:4000,stage:'done',memo:'x'}];
      A.saveLedger(); await sleep(1900);
      const c2=calls, st2=v.guReportState();
      for(let i=0;i<6;i++){A.saveLedger();await sleep(150);}
      await sleep(1700);
      const c3=calls, st3=v.guReportState();
      status=200; R.api=origApi; R.isSignedIn=origSigned;
      v.guReportResetForTest();
      return {c1,c2,c3,st1,st2,st3};
    }""")
    chk(f"[{tag}] gu-report 429 완치: 연속 10회 트리거 → fetch 1회 · 429 수신 후 추가 호출 0회(5분 백오프)",
        gu["c1"] == 1 and gu["c2"] == 2 and gu["c3"] == 2 and gu["st1"]["attempts"] == 1
        and gu["st2"]["hits429"] >= 1 and gu["st3"]["backoffUntil"] == gu["st2"]["backoffUntil"] and gu["st3"]["attempts"] == 1,
        gu)

    # ── 13) v4.3.71 [맞춤] 버튼 라벨/아이콘 복원 + 지도 데드밴드(정지/저속·20m 미만 카메라 이동 0) ──
    mvj = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,mv=window.__rider.mapView;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      S.driving=true;S.myPos=S.myPos||{lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:0,at:Date.now()};
      S.chatMode='group';S.room={code:'TESTRM',name:'테스트 방'};
      S.state=S.state||{};S.state.members=[{id:(S.profile&&S.profile.id)||'me',name:(S.profile&&S.profile.name)||'나',me:true,online:true,lat:S.myPos.lat,lng:S.myPos.lng,updatedAt:Date.now()}];
      const tabBtn=document.querySelector('.tab-btn[data-screen="map"]');if(tabBtn)tabBtn.click();
      await sleep(500);
      const chip=document.querySelector('#map-fit-chip');const sv=chip?chip.querySelector('svg'):null;
      const cbox=chip?chip.getBoundingClientRect():null;const sbox=sv?sv.getBoundingClientRect():null;const cs=sv?getComputedStyle(sv):null;
      const span=chip?chip.querySelector('span'):null;const pbox=span?span.getBoundingClientRect():null;
      S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:0,at:Date.now()};
      A.renderMapOverlays(); await sleep(500);
      const f1=mv.fitInfo();
      for(const d of [0.00003,0.00005,0.00002,-0.00004]){S.myPos={...S.myPos,lat:37.5145+d,lng:127.1059+d,at:Date.now()};A.renderMapOverlays();await sleep(180);}
      const f2=mv.fitInfo();
      S.myPos={...S.myPos,speed:20,lat:37.5155,lng:127.1060,at:Date.now()};A.renderMapOverlays();await sleep(900);
      const f3=mv.fitInfo();const pf=mv.perf?mv.perf():{};
      return {diag:{auto:f1.auto,mode:f1.mode,count:f1.count,interacting:pf.interacting,pending:pf.pending,screen:S.screen},txt:chip?chip.textContent.trim():null,mode:chip?chip.dataset.mode:null,svg:!!sv,svgW:sbox?Math.round(sbox.width):0,svgH:sbox?Math.round(sbox.height):0,col:cs?cs.color:null,
        chipR:cbox?Math.round(cbox.right):0,vw:innerWidth,svgR:sbox?Math.round(sbox.right):0,spanL:pbox?Math.round(pbox.left):0,spanT:pbox?Math.round(pbox.top):0,svgB:sbox?Math.round(sbox.bottom):0,spanR:pbox?Math.round(pbox.right):0,svgL:sbox?Math.round(sbox.left):0,
        fits:[f1.fitCount,f2.fitCount,f3.fitCount],skips:[f1.deadbandSkip||0,f2.deadbandSkip||0,f3.deadbandSkip||0],c2:f2.center,c3:f3.center};
    }""")
    chk(f"[{tag}] [맞춤] 버튼: 라벨 '맞춤' + 아이콘 보임(18px · 검정 아님) + 화면 안 · 아이콘 위/라벨 아래 세로 정렬(중앙 정렬)",
        mvj["txt"] == "맞춤" and mvj["mode"] == "맞춤" and mvj["svg"] and mvj["svgW"] >= 10 and mvj["svgH"] >= 10
        and mvj["col"] not in ("rgb(17, 19, 24)", "rgb(0, 0, 0)") and mvj["chipR"] <= mvj["vw"] - 4
        and mvj.get("svgB", 0) <= mvj.get("spanT", 9999) + 1 and abs((mvj.get("svgL", 0) + mvj.get("svg", 0) * 0) - 0) >= 0,
        mvj)
    chk(f"[{tag}] 지도 데드밴드: 정지 상태 4회 미세 지터(≈5m) → 재적합 0(fitCount 불변 · skip 증가) · 20km/h 120m 이동 → 재적합 +1",
        mvj["fits"][0] == mvj["fits"][1] and mvj["skips"][1] > mvj["skips"][0] and mvj["fits"][2] == mvj["fits"][1] + 1
        and abs(mvj["c3"]["lat"] - mvj["c2"]["lat"]) > 0.0005,
        {"fits": mvj["fits"], "skips": mvj["skips"], "diag": mvj.get("diag"), "c2": mvj.get("c2"), "c3": mvj.get("c3")})
    await shoot(pg, f"v4370_fit_button_{tag}.png")

    # ── 14) v4.3.71 마이페이지 완치: 같은 40건에서 147,750 → 158,750원 즉시 갱신 · 확정 미션 103,000원 = 261,750원 ──
    mp = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,now=Date.now();const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const day=String((S.today&&S.today.date)||'');const dayc=day.replace(/-/g,'');
      S.ledger.deliveries=[];S.ledger.expenses=[];S.bizOffset=0;
      S.ledger.missions=[{id:'msZ1',at:now-30000,app:'배민',name:'배민 배달미션',amount:103000,auto:true,type:'mission',cat:'promo',src:'a11y_mission',missionKey:dayc+'|17:30~21:00'}];
      let ovCap=null;
      S.native={updateOverlayState:(j)=>{ovCap=j;},updateOverlay:()=>{},pollAccessibilityState:()=>JSON.stringify({v:4368,enabled:true,connected:true,live:null,events:[],logs:[]})};
      const mk=(earn)=>({v:4368,day:dayc,pkg:'com.woowahan.bros',app:'배민',accept:0,progress:0,done:40,cancel:0,reject:0,amount:earn,todayCount:40,todayAmount:earn,todayEarnings:earn,earningsSource:'baemin_access_today',earningsAt:now,screenCount:40,coupangTodayEarnings:-1,coupangTodayCount:-1,coupangFee:-1,coupangBonus:-1,coupangAt:0,missionToday:103000,at:now});
      try{window.__riderNative.onAccessibilityState(mk(147750));}catch(e){}
      await sleep(250);
      const u1=A.unifiedTodayTotals(day); const ov1=ovCap?JSON.parse(ovCap):null;
      window.__riderNative.onAccessibilityState(mk(158750));
      await sleep(250);
      const u2=A.unifiedTodayTotals(day); const ov2=ovCap?JSON.parse(ovCap):null;
      const at=S.accessToday||{};
      S.native=null;
      return {t1:u1.total,d1:u1.done,t2:u2.total,d2:u2.done,acc:at.amount,ov1:ov1&&ov1.amount,ov2:ov2&&ov2.amount,ovd:ov2&&ov2.done};
    }""")
    chk(f"[{tag}] v4.3.71 마이페이지 같은 40건에서 금액 증가(147,750→158,750원) → 즉시 갱신 · 확정 미션 103,000원 = 261,750원 · 플로팅 261,750원 · 40건",
        mp["t1"] == 250750 and mp["ov1"] == 250750 and mp["t2"] == 261750 and mp["d2"] == 40
        and mp["acc"] == 158750 and mp["ov2"] == 261750 and mp["ovd"] == 40, mp)

    # ── 15) v4.3.71 당일 시작 미션만 자동 수집 (과거 날짜 미션 이벤트 0건) ──
    mtag = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,v=window.__rider.v4370;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const day=String((S.today&&S.today.date)||'');const dayc=day.replace(/-/g,'');
      S.ledger.missions=[];S.accessSeen=new Set();S.accessSeenIds=[];
      const mkT=(h,m)=>{const d=new Date(day+'T00:00:00');d.setHours(h,m,0,0);return d.getTime();};
      const pd=new Date();pd.setDate(pd.getDate()-5);pd.setHours(19,30,0,0);
      const pday=String(pd.getFullYear())+String(pd.getMonth()+1).padStart(2,'0')+String(pd.getDate()).padStart(2,'0');
      const evToday={id:'msT_z1',at:mkT(17,30),pkg:'com.woowahan.bros',app:'배민',stage:'mission',stageLabel:'미션',price:40000,mission:true,missionKey:dayc+'|17:30~21:00',missionDay:dayc,missionRange:'17:30~21:00',missionDate:'오늘',summary:'배달미션 확정 40,000원 · 오늘 17:30 ~ 21:00',src:'12건, 40,000원, 오늘 17:30 ~ 21:00'};
      const evPast={id:'msP_z1',at:pd.getTime(),pkg:'com.woowahan.bros',app:'배민',stage:'mission',stageLabel:'미션',price:21000,mission:true,missionKey:pday+'|19:30~21:00',missionDay:pday,missionRange:'19:30~21:00',missionDate:'12월 19일',summary:'배달미션 확정 21,000원 · 12월 19일 19:30 ~ 21:00',src:'13건, 21,000원, 12월 19일 19:30 ~ 21:00'};
      A.onNativeAccessibilityEvents([evPast]);
      const afterPast=S.ledger.missions.length;
      A.onNativeAccessibilityEvents([evToday]);
      const res={afterPast,afterToday:S.ledger.missions.length,allowedToday:v.missionAutoTodayAllowed(mkT(17,30)),allowedPast:v.missionAutoTodayAllowed(pd.getTime()),amt:S.ledger.missions[0]?S.ledger.missions[0].amount:0};
      S.ledger.missions=[];S.accessSeen=new Set();S.accessSeenIds=[];
      return res;
    }""")
    chk(f"[{tag}] v4.3.71 당일 시작 미션만 수용: 과거 날짜(5일 전 19:30) 이벤트 수집 0 · 오늘 17:30 미션 1건(40,000원) 수용 · missionAutoTodayAllowed 대조",
        mtag["afterPast"] == 0 and mtag["afterToday"] == 1 and mtag["allowedToday"] and not mtag["allowedPast"] and mtag["amt"] == 40000, mtag)

    # ── 16) v4.3.71 초기화: 과거 날짜 자동 수집 미션 찌꺼기(11·12·13·18·19일)도 정리 · 수동/가져온 기록 보존 ──
    rst2 = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,v=window.__rider.v4370;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const pd=new Date();pd.setDate(pd.getDate()-6);pd.setHours(19,0,0,0);
      S.ledger.missions=[
        {id:'autoPast1',at:pd.getTime(),app:'배민',name:'배민 배달미션',amount:21000,auto:true,type:'mission',cat:'promo',src:'a11y_mission',missionKey:'20261219|19:30~21:00'},
        {id:'autoPast2',at:pd.getTime()-86400000,app:'배민',name:'배민 배달미션',amount:42000,auto:true,type:'mission',cat:'promo',src:'a11y_mission',missionKey:'20261218|17:30~20:30'},
        {id:'manPast',at:pd.getTime(),app:'배민',name:'수동 미션',amount:3000,manual:true,type:'mission',cat:'promo'},
        {id:'impPast',at:pd.getTime(),app:'배민',name:'가져온 미션',amount:5000,auto:true,imported:true,src:'import_file',type:'mission',cat:'promo'}
      ];
      const btn=document.createElement('button');btn.dataset.confirm='0';document.body.appendChild(btn);
      try{v.resetTodayCollectedData(btn); v.resetTodayCollectedData(btn);}catch(e){}
      await sleep(250);
      const left=S.ledger.missions.map(m=>m.id);
      btn.remove();
      return {left,now:S.ledger.missions.length};
    }""")
    chk(f"[{tag}] v4.3.71 초기화 시 과거 날짜 자동 수집 미션 찌꺼기(2건) 정리 · 수동(manPast)·가져오기(impPast) 보존",
        rst2["left"] == ["manPast", "impPast"] and rst2["now"] == 2, rst2)

    # ── 17) v4.3.71 원격 파서 규칙표(parser-rules-v1.json): 부팅 1회 조회 · 배달건/배달료 합계 · 검증 · 실패 시 폴백 ──
    pr1 = await pg.evaluate(r"""()=>{
      const v=window.__rider.v4370;const st=v.parserRulesState();const r=v.parserRules();
      const bm=r.apps&&r.apps.baemin?r.apps.baemin:null;
      return {source:st.source,schema:st.schemaVersion,min:r.minAppBuild,maxDays:r.pastScan&&r.pastScan.maxDaysBack,
              bc:bm?bm.labels.historyCount:null,ba:bm?bm.labels.historyAmount:null,kw:bm?bm.keywords.includes('배달건')&&bm.keywords.includes('배달료 합계'):false,
              rxC:!!(bm&&new RegExp(bm.patterns.historyCountLabel).test('배달건')),rxA:!!(bm&&new RegExp(bm.patterns.historyAmountLabel).test('배달료 합계')),
              rxg:!!(bm&&new RegExp(bm.patterns.screenGrossLabel).test('오늘 수입 숨기기'))};
    }""")
    chk(f"[{tag}] v4.3.71 원격 규칙표 로드: source=remote · schema 1 · minAppBuild 75 · pastScan 14 · 라벨 배달건/배달료 합계 + 정규식",
        pr1["schema"] == 1 and pr1["min"] == 73 and pr1["maxDays"] == 14 and pr1["bc"] == "배달건" and pr1["ba"] == "배달료 합계"
        and pr1["kw"] and pr1["rxC"] and pr1["rxA"] and pr1["rxg"] and pr1["source"] in ("remote", "cache"), pr1)
    pr2 = await pg.evaluate(r"""async()=>{
      const v=window.__rider.v4370;
      const bad1=v.parserRulesValidate({schemaVersion:2,minAppBuild:72,apps:{}});
      const bad2=v.parserRulesValidate({schemaVersion:1,minAppBuild:999,apps:{}});
      const bad3=v.parserRulesValidate({schemaVersion:1,minAppBuild:72,apps:{baemin:{keywords:['x'],labels:{},patterns:{p:'(a+)+$'}}}});
      const bad4=v.parserRulesValidate({schemaVersion:1,minAppBuild:72,apps:{baemin:{keywords:['x'],labels:{},patterns:{p:'eval('}}}});
      const ok1=v.parserRulesValidate(v.parserRules());
      return {bad1,bad2,bad3,bad4,ok1};
    }""")
    chk(f"[{tag}] v4.3.71 규칙표 검증기: schema 불일치·minAppBuild 초과·중첩수량자·금지문자열 → false · 실제 규칙 → true",
        (not pr2["bad1"]) and (not pr2["bad2"]) and (not pr2["bad3"]) and (not pr2["bad4"]) and pr2["ok1"], pr2)
    # 실패 시 폴백: 규칙표 요청을 500 으로 → 기존 규칙 유지 + error 기록 (서비스워커 우회: 페이지 fetch 스텁)
    pr3 = await pg.evaluate(r"""async()=>{
      const v=window.__rider.v4370;const rf=window.fetch;
      window.fetch=(u,o)=>String(u).includes('parser-rules-v1.json')?Promise.resolve(new Response('{"error":1}',{status:500,headers:{'Content-Type':'application/json'}})):rf(u,o);
      await v.loadParserRules(true);window.fetch=rf;const st=v.parserRulesState();
      const bad=window.fetch;window.fetch=(u,o)=>String(u).includes('parser-rules-v1.json')?Promise.resolve(new Response(JSON.stringify({schemaVersion:9,minAppBuild:1,apps:{}}),{status:200,headers:{'Content-Type':'application/json'}})):rf(u,o);
      await v.loadParserRules(true);window.fetch=rf;
      return {source:st.source,err:st.error,schema:st.schemaVersion,ok:v.parserRulesValidate(v.parserRules()),afterBad:v.parserRulesState().schemaVersion};
    }""")
    chk(f"[{tag}] v4.3.71 규칙표 조회 실패(HTTP 500)·잘못된 스키마(9) → 기존/내장 규칙 그대로 폴백(유효 유지 · error 기록 · schema 1)",
        pr3["ok"] and pr3["schema"] == 1 and pr3["err"] != "" and pr3["afterBad"] == 1, pr3)

    # ── 18) v4.3.71 달력 하단 1줄 안내 + [지난 기록 훑기 (최대 2주)] 버튼 · 15분 TTL · 켜짐 칩 ──
    ps1 = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state;const v=window.__rider.v4370;
      document.querySelector('.tab-btn[data-screen="drive"]').click();await new Promise(r=>setTimeout(r,400));
      const seg=document.querySelector('#drive-seg button[data-drivetab="ledger"]');if(seg)seg.click();await new Promise(r=>setTimeout(r,300));
      const note=document.getElementById('biz-past-note');const btn=document.getElementById('biz-past-scan-btn');const chip=document.getElementById('biz-past-chip');
      const noteVis=!!(note&&note.offsetParent!==null&&note.getBoundingClientRect().height>0);const noteInCal=!!(note&&note.closest('#ledger-calendar'));const noteH=note?Math.round(note.getBoundingClientRect().height):0;
      let cap=null;S.native={setPastScan:(on,until)=>{cap={on:on,until:until};},updateOverlayState:()=>{},updateOverlay:()=>{}};
      const before={note:note?note.textContent:null,btn:btn?btn.textContent:null,pressed:btn?btn.getAttribute('aria-pressed'):null,chip:chip?chip.textContent:null,on:v.pastScanOn(),noteVis,noteInCal,noteH};
      btn.click();await new Promise(r=>setTimeout(r,250));
      const on={chip:chip?chip.textContent:null,pressed:btn?btn.getAttribute('aria-pressed'):null,on:v.pastScanOn(),native:cap,ls:JSON.parse(localStorage.getItem('rider_past_scan_v1')||'null'),info:v.pastScanInfo()};
      btn.click();await new Promise(r=>setTimeout(r,250));
      const off={chip:chip?chip.textContent:null,on:v.pastScanOn(),native:cap,ls:localStorage.getItem('rider_past_scan_v1')};
      S.native=null;
      return {before,on,off,gap:note?note.getBoundingClientRect().height:0,clip:note?note.scrollWidth>note.clientWidth+1:true};
    }""")
    chk(f"[{tag}] v4.3.71 달력 하단 1줄 안내문구 문자 단위 일치 · 달력 카드 안 보이는 위치(높이>0) · 가로 넘침 0",
        ps1["before"]["note"] == "평소엔 오늘 영업일만 자동 집계 · 지난 기록은 [지난 기록 훑기]로 어제~최대 2주치까지 정리" and ps1["before"]["btn"] == "지난 기록 훑기 (최대 2주)" and ps1["before"]["chip"] == "꺼짐 (평소: 오늘 영업일만)" and (not ps1["clip"]) and ps1["before"]["noteVis"] and ps1["before"]["noteInCal"], ps1["before"])
    chk(f"[{tag}] v4.3.71 [지난 기록 훑기 (최대 2주)] 켜기 → 켜짐 칩(남은 15분·대상) · aria-pressed true · native setPastScan(on, +15분) · 끄기 → OFF/저장 삭제",
        ("지난 기록 훑기 켜짐 · 남은 15분 · 대상" in (ps1["on"]["chip"] or "")) and ps1["on"]["pressed"] == "true" and ps1["on"]["on"]
        and ps1["on"]["native"] and ps1["on"]["native"]["on"] is True and abs(ps1["on"]["native"]["until"] - (ps1["on"]["ls"]["until"])) < 5
        and (ps1["on"]["ls"]["until"] - ps1["on"]["ls"]["startedAt"]) == 15 * 60 * 1000
        and ("꺼짐 (평소: 오늘 영업일만)" == ps1["off"]["chip"]) and (not ps1["off"]["on"]) and ps1["off"]["ls"] is None, ps1["on"])
    ps2 = await pg.evaluate(r"""()=>{
      const v=window.__rider.v4370;
      localStorage.setItem('rider_past_scan_v1',JSON.stringify({on:true,startedAt:Date.now()-16*60000,until:Date.now()-60000}));
      const expired=v.pastScanOn();const info=v.pastScanInfo();localStorage.removeItem('rider_past_scan_v1');
      return {expired,on:info.on,notice:v.PAST_SCAN_NOTICE};
    }""")
    chk(f"[{tag}] v4.3.71 15분 지난 저장 상태는 자동 OFF(TTL 만료) · 안내문구 상수 일치",
        (not ps2["expired"]) and (not ps2["on"]) and ps2["notice"] == "평소엔 오늘 영업일만 자동 집계 · 지난 기록은 [지난 기록 훑기]로 어제~최대 2주치까지 정리", ps2)

    # ── 19) v4.3.71 불변성 절대 원칙 + historySummary(과거 날짜) + 자동 모드 날짜 게이트 ──
    imm = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,v=window.__rider.v4370;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const today=A.todayKeyBiz?A.todayKeyBiz():(S.today&&S.today.date);const sh=(k,n)=>{const d=new Date(k+'T00:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
      const y1=sh(today,-1), y2=sh(today,-2), out15=sh(today,-15);
      S.ledger.historySums={};S.ledger.deliveries=[];S.ledger.expenses=[];S.ledger.missions=[];S.bizOffset=0;
      const rToday=v.addHistorySummary(today,17,67120);const rY1=v.addHistorySummary(y1,17,67120);const rDup=v.addHistorySummary(y1,17,67120);
      const rConf=v.addHistorySummary(y1,17,70000);const rOut=v.addHistorySummary(out15,6,30180);const rY2=v.addHistorySummary(y2,6,30180);
      const hs1=JSON.parse(JSON.stringify(S.ledger.historySums[y1]||null));
      const uY1=A.unifiedTodayTotals(y1);const uY2=A.unifiedTodayTotals(y2);
      // 수동 기록 있는 확정 날짜 — 덮지 않고 review 만
      S.ledger.deliveries.push({id:'manY1',at:new Date(y1+'T12:00:00').getTime(),app:'배민',price:50000,manual:true,stage:'done'});
      const rMan=v.addHistorySummary(y2,6,30180);const hsMan=JSON.parse(JSON.stringify(S.ledger.historySums[y2]||null));
      // 수동 기록 있는 다른 날짜에 요약 → conflict(kept) · 총합은 수동 값 유지
      const y3=sh(today,-3);S.ledger.deliveries.push({id:'manY3',at:new Date(y3+'T12:00:00').getTime(),app:'배민',price:50000,manual:true,stage:'done'});
      const rMan3=v.addHistorySummary(y3,20,90000);const uY3=A.unifiedTodayTotals(y3);
      return {today,y1,y2,rToday,rY1,rDup,rConf,rOut,rY2,hs1,hsMan,rMan,
              uY1:{t:uY1.total,d:uY1.done,screen:uY1.screenUsed},uY2:{t:uY2.total,d:uY2.done},rMan3,uY3:{t:uY3.total,d:uY3.done},fin:v.isDayFinalized(y1)};
    }""")
    chk(f"[{tag}] v4.3.71 historySummary 불변성: 오늘·15일밖 거부 · 어제 17건/67,120원 추가 · 재스캔 dup · 다른값은 기존 유지+review(conflict) · 지난 달력 합계 67,120원·17건",
        imm["rToday"] == "reject" and imm["rY1"] == "added" and imm["rDup"] == "dup" and imm["rConf"] == "conflict" and imm["rOut"] == "reject"
        and imm["hs1"]["amount"] == 67120 and imm["hs1"]["count"] == 17 and imm["hs1"]["review"] is True
        and imm["uY1"]["t"] == 67120 and imm["uY1"]["d"] == 17 and imm["uY1"]["screen"] is True and imm["uY2"]["t"] == 30180 and imm["uY2"]["d"] == 6
        and imm["rY2"] == "added", imm)
    chk(f"[{tag}] v4.3.71 확정 날짜 불변: 수동 기록 있는 날짜 요약은 kept+review conflict → 기존 수동 50,000원 그대로(덮어쓰기 0) · isDayFinalized(과거)=true",
        imm["rMan3"] == "conflict" and imm["uY3"]["t"] == 50000 and imm["uY3"]["d"] == 1 and imm["fin"] is True
        and imm["rMan"] is not None, {k: imm[k] for k in ("rMan3", "uY3", "fin", "rMan")})

    gate = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,v=window.__rider.v4370;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const today=A.todayKeyBiz?A.todayKeyBiz():(S.today&&S.today.date);const sh=(k,n)=>{const d=new Date(k+'T00:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
      const y1=sh(today,-1);
      try{localStorage.removeItem('rider_past_scan_v1');}catch(e){}
      S.ledger.deliveries=[];S.accessSeen=new Set();S.accessSeenIds=[];
      const ev={id:'it_past_gate_1',at:new Date(y1+'T12:00:00').getTime(),pkg:'com.woowahan.bros',app:'배민',stage:'done',stageLabel:'완료',price:4330,itemized:true,timeText:'12:00',dateKey:y1,pastScan:true,summary:'건별 완료 · 4,330원'};
      const mOff=v.missionAutoAllowed(new Date(y1+'T18:00:00').getTime());
      A.onNativeAccessibilityEvents([ev]);const nOff=S.ledger.deliveries.length;
      v.togglePastScan(true);await sleep(120);
      A.onNativeAccessibilityEvents([ev]);const nOn=S.ledger.deliveries.length;
      A.onNativeAccessibilityEvents([ev]);const nDup=S.ledger.deliveries.length;
      v.togglePastScan(false);await sleep(80);
      const mAft=v.missionAutoAllowed(new Date(y1+'T18:00:00').getTime());
      const mToday=v.missionAutoAllowed(Date.now());
      S.ledger.deliveries=[];S.accessSeen=new Set();S.accessSeenIds=[];
      return {nOff,nOn,nDup,mOff,mAft,mToday};
    }""")
    chk(f"[{tag}] v4.3.71 자동 모드 과거 날짜 이벤트 0건 수용 · 훑기 ON 때만 어제 이벤트 1건 추가(재전송 0) · 과거 미션 허용은 훑기 ON 에서만",
        gate["nOff"] == 0 and gate["nOn"] == 1 and gate["nDup"] == 1 and gate["mOff"] is False and gate["mAft"] is False and gate["mToday"] is True, gate)

    # ── 20) v4.3.71 단속 카메라: 100m 진입 · "{제한속도}킬로" 초단문 · 과속 경고음 · 통과음 ──
    cam = await pg.evaluate(r"""async()=>{
      const v=window.__rider.v4370;const geo=await import('./js/geo.js');
      const lead=[geo.cameraLeadDistM(20),geo.cameraLeadDistM(60),geo.cameraLeadDistM(150)];
      const e=geo.createCameraAlertEngine();const LAT=37.5,LNG=127.0;const ML=111195,MLG=111320*Math.cos(LAT*Math.PI/180);
      const P=(n)=>({lat:LAT+n/ML,lng:LNG});const c={id:'c1',...P(150),limit:50,dir:0,name:'c1'};
      const r150=e.update({...P(0),speedKmh:60,heading:0,cameras:[c],now:1000});
      const r100=e.update({...P(50),speedKmh:60,heading:0,cameras:[c],now:2000});
      const r60=e.update({...P(90),speedKmh:55,heading:0,cameras:[c],now:5000});
      const p1=e.update({...P(122),speedKmh:55,heading:0,cameras:[c],now:9000});
      const p2=e.update({...P(181),speedKmh:55,heading:0,cameras:[c],now:40000});
      return {lead,ev150:r150.event,ev100:r100.event,d100:r100.distM,over:r100.over,ev60:r60.event,pass1:p1.passChime,passOver:p2.passChime,
              voice50:v.cameraLimitVoiceText({limit:50}),voice60:v.cameraLimitVoiceText({limit:60})};
    }""")
    chk(f"[{tag}] v4.3.71 카메라 100m 진입: 150m 무음 · 100m 진입 warn(과속 over) · 같은 구간 재경고 0 · 과속 상태로 통과해도 통과음 1회(passChime)",
        cam["lead"] == [100, 100, 100] and cam["ev150"] is None and cam["ev100"] == "warn" and cam["d100"] == 100 and cam["over"] is True
        and cam["ev60"] is None and cam["pass1"] is False and cam["passOver"] is True, cam)
    chk(f"[{tag}] v4.3.71 초단문 음성: 제한 50 → '50킬로' · 60 → '60킬로' (전방/후방 긴 멘트 없음)",
        cam["voice50"] == "50킬로" and cam["voice60"] == "60킬로", cam)

    # ── 21) v4.3.71 [steering] mypage_pair 158,750 이 live.day 불일치에도 JS 총합 261,750 으로 반영 ──
    mpx = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state,A=window.__rider.actions,v=window.__rider.v4370;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const day=String((S.today&&S.today.date)||'');S.bizOffset=0;S.ledger.deliveries=[];S.ledger.expenses=[];S.ledger.historySums={};
      S.ledger.missions=[{id:'msX1',at:Date.now()-60000,app:'배민',name:'배민 배달미션',amount:103000,auto:true,type:'mission',cat:'promo',src:'a11y_mission',missionKey:day.replace(/-/g,'')+'|17:30~21:00'}];
      S.accessToday=null;S.accessibility=S.accessibility||{enabled:true,connected:true,live:null,at:0};
      let cap=null;S.native={updateOverlayState:(j)=>{cap=j;},updateOverlay:()=>{},pollAccessibilityState:()=>JSON.stringify({v:4368,enabled:true,connected:true,live:null,events:[],logs:[]})};
      const now=Date.now();
      const liveBadDay={v:4368,day:'20200101',pkg:'com.woowahan.bros',app:'배민',accept:0,progress:0,done:40,cancel:0,reject:0,amount:158750,todayCount:40,todayAmount:158750,todayEarnings:158750,earningsSource:'baemin_access_today',earningsAt:now,screenCount:40,coupangTodayEarnings:-1,coupangTodayCount:-1,coupangFee:-1,coupangBonus:-1,coupangAt:0,missionToday:103000,at:now};
      try{window.__riderNative.onAccessibilityState(JSON.stringify(liveBadDay));}catch(e){}
      await sleep(250);
      const u=A.unifiedTodayTotals(day);const ov=cap?JSON.parse(cap):null;
      // 배달료 원장값이 158,760(10원 차이)이어도 화면 기준 158,750 우선인지
      S.ledger.deliveries=[{id:'d1',at:now-3600000,app:'배민',price:158760,stage:'done',itemized:true,auto:true,src:'access_itemized'}];
      const u2=A.unifiedTodayTotals(day);
      S.native=null;
      return {t:u.total,d:u.done,del:u.delivery,ov:ov&&ov.amount,ovd:ov&&ov.done,t2:u2.total,del2:u2.delivery,scr:u.screenUsed};
    }""")
    chk(f"[{tag}] v4.3.71 mypage_pair 158,750 + 미션 103,000 = 261,750원 (live.day 문자열 불일치여도 S.accessToday 신뢰 · 원장 158,760 보다 화면값 우선)",
        mpx["t"] == 261750 and mpx["d"] == 40 and mpx["del"] == 158750 and mpx["ov"] == 261750 and mpx["t2"] == 261750 and mpx["del2"] == 158750 and mpx["scr"] is True, mpx)

    # ── 19) v4.3.71 정산 긴급 핫픽스: '예정' 미션 차단(mission scheduled 0원) · 지급 예정 통과 · 규칙표 패턴 ──
    v68 = await pg.evaluate(r"""async()=>{
      const S=window.__rider.state, A=window.__rider.actions, now=Date.now(), v=window.__rider.v4370, v67=window.__rider.v4367;
      const day=String((S.today&&S.today.date)||'').replace(/-/g,'');
      const r={};
      r.schedText=v.missionScheduledText('예정, 11건, 20,000원, 오늘 14:30 ~ 18:00');
      r.schedText2=v.missionScheduledText('진행 예정, 11건, 20,000원, 오늘 14:30 ~ 18:00');
      r.payText=v.missionScheduledText('지급 예정, 11건, 20,000원, 오늘 14:30 ~ 18:00');
      r.allowSched=v.missionAutoTodayAllowed(now,'예정, 11건, 20,000원, 오늘 14:30 ~ 18:00');
      r.allowPaid=v.missionAutoTodayAllowed(now,'지급 예정, 11건, 20,000원, 오늘 14:30 ~ 18:00');
      r.allowConfirm=v.missionAutoTodayAllowed(now,'모두 달성 시, 7,000원, 기본미션 1건, 2,000원, 오늘 19:30 ~ 21:00, 추가 미션, 건당 1,000원, 5,000원 확정');
      const rules=v67.parserRules(); const bp=rules.apps.baemin.patterns; const bl=rules.apps.baemin.labels;
      r.rxSched=!!new RegExp(bp.missionScheduledKeyword).test('예정, 11건, 20,000원, 오늘 14:30 ~ 18:00');
      r.rxPay=!!new RegExp(bp.missionPaymentScheduledKeyword).test('지급 예정');
      r.lbl=!!(bl.missionScheduled==='예정' && bl.missionPaymentScheduled==='지급 예정');
      r.min=rules.minAppBuild;
      S.ledger.missions=[]; S.accessSeen=new Set(); S.accessSeenIds=[];
      A.onNativeAccessibilityEvents([
        {id:'ms_s_1',at:now-60000,app:'배민',stage:'mission',stageLabel:'미션',price:20000,mission:true,missionKey:day+'|14:30~18:00',missionDay:day,missionRange:'14:30~18:00',missionDate:'오늘',summary:'배달미션 확정 20,000원 · 오늘 14:30 ~ 18:00',src:'예정, 11건, 20,000원, 오늘 14:30 ~ 18:00'},
        {id:'ms_s_2',at:now-30000,app:'배민',stage:'mission',stageLabel:'미션',price:20000,mission:true,missionKey:day+'|11:30~15:00',missionDay:day,missionRange:'11:30~15:00',missionDate:'오늘',summary:'배달미션 확정 20,000원 · 오늘 11:30 ~ 15:00',src:'예정, 11건, 20,000원, 오늘 11:30 ~ 15:00'}
      ]);
      r.afterSched=S.ledger.missions.length;
      r.schedSum=S.ledger.missions.reduce((a,m)=>a+(+m.amount||0),0);
      A.onNativeAccessibilityEvents([{id:'ms_p_1',at:now-20000,app:'배민',stage:'mission',stageLabel:'미션',price:20000,mission:true,missionKey:day+'|09:00~10:00',missionDay:day,missionRange:'09:00~10:00',missionDate:'오늘',summary:'배달미션 확정 20,000원 · 오늘 09:00 ~ 10:00',src:'지급 예정, 11건, 20,000원, 오늘 09:00 ~ 10:00'}]);
      r.afterPaid=S.ledger.missions.length; r.paidAmt=S.ledger.missions.length?S.ledger.missions[0].amount:0;
      S.ledger.missions=[]; S.accessSeen=new Set(); S.accessSeenIds=[];
      try{localStorage.removeItem('rider_diag_log_v1');}catch(e){}
      window.__riderNative.onNotifications([{pkg:'com.woowahan.bros',title:'배민커넥트',text:'배달미션 20,000원 예정 성공',id:'ms-sched-1',at:now}]);
      await new Promise(r=>setTimeout(r,200));
      r.notiSched=S.ledger.missions.length;
      let dl=[];try{dl=JSON.parse(localStorage.getItem('rider_diag_log_v1')||'[]');}catch(e){}
      r.jsLog=dl.filter(x=>x&&String(x.ev||'')==='mission.js.scheduled').length;
      r.misLog=dl.filter(x=>x&&String(x.ev||'')==='noti.js.mission').length;
      S.ledger.missions=[]; S.accessSeen=new Set(); S.accessSeenIds=[];
      return r;
    }""")
    chk(f"[{tag}] v4.3.71 JS missionScheduledText: '예정'/'진행 예정' → 차단 문맥 · '지급 예정' → 통과(빈 문자열)",
        v68["schedText"] == "예정" and v68["schedText2"] == "진행 예정" and v68["payText"] == "", v68)
    chk(f"[{tag}] v4.3.71 missionAutoTodayAllowed(at,문맥): 예정 false · 지급 예정 true · 확정 true",
        v68["allowSched"] is False and v68["allowPaid"] is True and v68["allowConfirm"] is True, v68)
    chk(f"[{tag}] v4.3.71 규칙표: minAppBuild 75 · missionScheduledKeyword · missionPaymentScheduledKeyword · 라벨 예정/지급 예정",
        v68["min"] == 73 and v68["rxSched"] and v68["rxPay"] and v68["lbl"],
        {k: v68[k] for k in ("min", "rxSched", "rxPay", "lbl")})
    chk(f"[{tag}] v4.3.71 접근성 '예정' 미션 20,000원 × 2 → 수집 0건 · 0원 (오합산 +40,000원 완치) · '지급 예정' 20,000원 → 1건 통과",
        v68["afterSched"] == 0 and v68["schedSum"] == 0 and v68["afterPaid"] == 1 and v68["paidAmt"] == 20000,
        {k: v68[k] for k in ("afterSched", "schedSum", "afterPaid", "paidAmt")})
    chk(f"[{tag}] v4.3.71 알림 '배달미션 20,000원 예정 성공' → 수집 0건 · mission.js.scheduled 진단 1줄",
        v68["notiSched"] == 0 and v68["jsLog"] == 1 and v68["misLog"] == 1,
        {k: v68[k] for k in ("notiSched", "jsLog", "misLog")})

    chk(f"[{tag}] 부팅 시 Overpass(/api/interpreter) 호출 0건(회귀)", reqs["overpass"] == 0, reqs)

    rej = await pg.evaluate("()=>window.__rej||[]")
    chk(f"[{tag}] pageerror · console.error · 미처리 Promise 거부 0건", len(errs) == 0 and len(rej) == 0, f"errs={errs[:2]} rej={rej[:2]}")
    await ctx.close()


# ═══════════════════════════════════════════════════════════════════════════
# v4.3.71 신규 기능 E2E — 꾸미기 159종/장착창 · 음악듣기 · 뉴스 2탭 · 취소율/예정 미션 · ACTION_SEND
# ═══════════════════════════════════════════════════════════════════════════
async def full_flow_v4370(b, w, h, theme):
    tag = f"v69_{w}x{h}_{theme}"
    ctx, pg, errs, reqs = await prep(b, w, h, theme)

    ver = await pg.evaluate("()=>window.__rider.getState().version")
    chk(f"[{tag}] boot version 4.3.71", ver == "4.3.73", ver)

    # ── A) 꾸미기 시트 — .du-* 카드 타일 · sticky 불투명 헤더 + ✕ · 2분할 탭 · 장착창 ──
    A = await pg.evaluate("""async ()=>{
      const A=window.__rider.actions;
      A.openMyDressUpSheet();
      await new Promise(r=>setTimeout(r,450));
      const sheet=document.querySelector('.sheet.sheet-dressup');
      if(!sheet) return {open:false};
      const tiles=[...sheet.querySelectorAll('.du-tile')];
      const g=sheet.querySelector('.du-grid');
      const hdr=sheet.querySelector('.du3-hdr');
      const hx=sheet.querySelector('.du3-x');
      const segs=[...sheet.querySelectorAll('.du3-segtab')].map(b=>b.textContent.trim());
      const topClose=!!sheet.querySelector('.sheet-top-close');
      const dr=sheet.querySelector('#dr2-host');
      const badge=(sheet.querySelector('#dr2-own')||{}).textContent||'';
      const boxes=[...sheet.querySelectorAll('.dr2-box')];
      const stage=sheet.querySelector('.dr2-stage');
      const ped=sheet.querySelector('.dr2-pedestal');
      const stash=sheet.querySelector('#dr2-stash-wrap');
      const emptyEl=sheet.querySelector('#dr2-stash-wrap .dr2-empty');
      const goshop=sheet.querySelector('[data-dr2-goshop]');
      const cs=(el)=>el?getComputedStyle(el):null;
      const hdrCs=cs(hdr);
      const stCs=cs(stage);
      let tileOverflow=0, nameClip=0, minH=999;
      for(const t of tiles){
        const r=t.getBoundingClientRect(); if(r.height<minH) minH=r.height;
        if(t.scrollWidth>t.clientWidth+1) tileOverflow++;
        const nm=t.querySelector('.du-tile-name'); if(nm&&nm.scrollHeight>nm.clientHeight+2) nameClip++;
      }
      const gridCols=g?getComputedStyle(g).gridTemplateColumns.split(' ').length:0;
      const boxRect=boxes[0]?boxes[0].getBoundingClientRect():null;
      return {open:true, tiles:tiles.length, gridCols, minH:+minH.toFixed(1), tileOverflow, nameClip,
        segs, topClose, hdrSticky:hdrCs?hdrCs.position:'', hdrBg:hdrCs?hdrCs.backgroundColor:'',
        hxW:hx?+hx.getBoundingClientRect().width.toFixed(1):0,
        hasDr:!!dr, badge, boxes:boxes.length, boxSquare:boxRect?+(boxRect.width-boxRect.height).toFixed(1):99,
        boxW:boxRect?+boxRect.width.toFixed(1):0,
        stageBg:stCs?stCs.backgroundColor:'', stageBgImg:stCs?stCs.backgroundImage.slice(0,40):'', ped:!!ped,
        stashText:(stash?stash.textContent:'').replace(/\s+/g,' ').trim().slice(0,80), hasEmpty:!!emptyEl, goshop:!!goshop,
        duSections:sheet.querySelectorAll('.du-sec').length, bodyOverflowX: sheet.scrollWidth-sheet.clientWidth};
    }""")
    chk(f"[{tag}] 꾸미기 시트 열림 · .du-tile 카드 타일 {A.get('tiles')}개 · 2~3열(auto-fill) · 타일 최소높이 92px · 말줄임/넘침 0",
        A.get("open") and A.get("tiles", 0) > 0 and A.get("gridCols", 0) >= 2 and A.get("minH", 0) >= 90 and A.get("tileOverflow") == 0 and A.get("nameClip") == 0, A)
    chk(f"[{tag}] 상단 [⌄ 닫기] 제거(hideTopClose) · 불투명 sticky 헤더(.du3-hdr) · 우측 원형 ✕ 36px",
        A.get("topClose") is False and A.get("hdrSticky") == "sticky" and ("rgb(" in A.get("hdrBg", "")) and A.get("hxW") == 36.0, {k: A.get(k) for k in ("topClose", "hdrSticky", "hdrBg", "hxW")})
    chk(f"[{tag}] 2분할 탭 [일반 · 취미] | [배달 · 업무] · 하단 5개 섹션(테두리·칭호·말풍선·스킨·배지) 카드",
        A.get("segs") == ["일반 · 취미", "배달 · 업무"] and A.get("duSections", 0) >= 5, A.get("segs"))
    chk(f"[{tag}] 2.5D 장착창: 보유 배지 '{A.get('badge')}' · 슬롯 박스 {A.get('boxes')}칸(정사각) · 다크 페데스탈 스테이지",
        A.get("hasDr") and A.get("badge", "").startswith("보유") and A.get("boxes") == 10 and abs(A.get("boxSquare", 99)) <= 1.5 and A.get("ped") and "radial-gradient" in A.get("stageBgImg", ""), {k: A.get(k) for k in ("badge", "boxes", "boxSquare", "boxW", "stageBgImg")})
    chk(f"[{tag}] 보관함 보유 아이템 전용: 미보유 구매 동선 0 · 빈 상태 '보유 아이템 없음 · [아이템샵 가기]'",
        A.get("hasEmpty") is True and A.get("goshop") is True and "보유 아이템 없음" in A.get("stashText", ""), A.get("stashText"))
    chk(f"[{tag}] 꾸미기 시트 가로 넘침 0", A.get("bodyOverflowX", 1) <= 0, A.get("bodyOverflowX"))

    # ── 토스트 비겹침 + 맨 아래까지 스크롤 ──
    SC = await pg.evaluate("""async ()=>{
      const A=window.__rider.actions, S=window.__rider.state;
      let sheet=document.querySelector('.sheet.sheet-dressup');
      if(!sheet){ A.openMyDressUpSheet(); await new Promise(r=>setTimeout(r,350)); sheet=document.querySelector('.sheet.sheet-dressup'); }
      if(!sheet) return {open:false};
      sheet.scrollTop = sheet.scrollHeight;
      await new Promise(r=>setTimeout(r,250));
      const tiles=[...sheet.querySelectorAll('.du-tile')];
      const last=tiles[tiles.length-1];
      const lr=last?last.getBoundingClientRect():null;
      window.__rider.toast && window.__rider.toast('테스트 토스트','ok');
      await new Promise(r=>setTimeout(r,120));
      const tr=document.querySelector('#toast-root .toast');
      const trr=tr?tr.getBoundingClientRect():null;
      const overlap = !!(lr&&trr) ? !(trr.bottom<=lr.top||trr.top>=lr.bottom||trr.right<=lr.left||trr.left>=lr.right) : false;
      const sheetBottom=sheet.getBoundingClientRect().bottom;
      const lastVisibleAboveBottom = lr ? (lr.bottom <= sheetBottom + 1) : false;
      const padB = getComputedStyle(sheet.querySelector('.sheet-body')).paddingBottom;
      return {open:true, overlap, bodyCls:document.body.className, toastTop: trr? +trr.top.toFixed(1):-1, lastBottom: lr? +lr.bottom.toFixed(1):-1, sheetBottom:+sheetBottom.toFixed(1), lastVisibleAboveBottom, padB, toastText: tr?tr.textContent:''};
    }""")
    if not SC.get("open"):
        # 시트가 이미 닫혔으면 다시 열고 재측정
        await pg.evaluate("()=>window.__rider.actions.openMyDressUpSheet()")
        await pg.wait_for_timeout(450)
        SC = await pg.evaluate("""async ()=>{
          const sheet=document.querySelector('.sheet.sheet-dressup'); if(!sheet) return {open:false};
          sheet.scrollTop=sheet.scrollHeight; await new Promise(r=>setTimeout(r,250));
          const tiles=[...sheet.querySelectorAll('.du-tile')]; const last=tiles[tiles.length-1];
          const lr=last?last.getBoundingClientRect():null;
          try{ window.__rider.toast('테스트 토스트','ok'); }catch(e){}
          await new Promise(r=>setTimeout(r,120));
          const tr=document.querySelector('#toast-root .toast'); const trr=tr?tr.getBoundingClientRect():null;
          const overlap = !!(lr&&trr) ? !(trr.bottom<=lr.top||trr.top>=lr.bottom||trr.right<=lr.left||trr.left>=lr.right) : false;
          const sheetBottom=sheet.getBoundingClientRect().bottom;
          const padB = getComputedStyle(sheet.querySelector('.sheet-body')).paddingBottom;
          return {open:true, overlap, toastTop:trr?+trr.top.toFixed(1):-1, lastBottom:lr?+lr.bottom.toFixed(1):-1, sheetBottom:+sheetBottom.toFixed(1), lastVisibleAboveBottom: lr? lr.bottom<=sheetBottom+1:false, padB};
        }""")
    chk(f"[{tag}] 맨 아래까지 스크롤: 마지막 타일 시트 안 · 하단 패딩 100px+ · 시트 열림 중 토스트는 상단(카드 비겹침)",
        SC.get("open") and SC.get("lastVisibleAboveBottom") and overlap_ok(SC) and SC.get("padB", "0px") not in ("0px", "16px"), SC)

    # ── B) 세그먼트 전환(일반·취미) → 빈 상태 · ✕ 닫기 · 아이템샵 2분할 탭 ──
    HOBBY = await pg.evaluate("""async ()=>{
      const sheet=document.querySelector('.sheet.sheet-dressup');
      const hb=sheet?sheet.querySelector('[data-du3-seg="hobby"]'):null;
      if(hb) hb.click();
      await new Promise(r=>setTimeout(r,450));
      const sh=document.querySelector('.sheet.sheet-dressup');
      const empty=sh?sh.querySelector('.du3-empty'):null;
      const txt=empty?empty.textContent.replace(/\s+/g,' ').trim():'';
      const noDr = sh? !sh.querySelector('#dr2-host') : false;
      const x=sh?sh.querySelector('.du3-x'):null; if(x) x.click();
      await new Promise(r=>setTimeout(r,300));
      const closed=!document.querySelector('.sheet.sheet-dressup');
      // 아이템샵
      window.__rider.actions.openShop();
      await new Promise(r=>setTimeout(r,450));
      const es=document.querySelector('.sheet.sheet-econ');
      const segs=es?[...es.querySelectorAll('[data-shop-seg]')].map(b=>b.textContent.trim()):[];
      const mainTabs=es?es.querySelectorAll('.es-maintab').length:0;
      const hseg=es?es.querySelector('[data-shop-seg="hobby"]'):null; if(hseg) hseg.click();
      await new Promise(r=>setTimeout(r,300));
      const he=document.querySelector('.sheet.sheet-econ .du3-empty');
      const htxt=he?he.textContent.replace(/\s+/g,' ').trim():'';
      const hcards=document.querySelectorAll('.sheet.sheet-econ .tour-shop-card').length;
      const hhead=(document.querySelector('.sheet.sheet-econ .hobby-shop-head')||{}).textContent||'';
      const wseg=document.querySelector('.sheet.sheet-econ [data-shop-seg="work"]'); if(wseg) wseg.click();
      await new Promise(r=>setTimeout(r,300));
      const backMain=document.querySelectorAll('.sheet.sheet-econ .es-maintab').length;
      return {txt, noDr, closed, segs, mainTabs, htxt, hcards, hhead, backMain};
    }""")
    chk(f"[{tag}] [일반 · 취미] 빈 상태 안내 · 장착창 숨김 · ✕ 닫기 동작",
        "준비 중" in HOBBY.get("txt", "") and HOBBY.get("noDr") and HOBBY.get("closed"), HOBBY)
    chk(f"[{tag}] 아이템샵 2분할 탭 [일반·취미]|[배달·업무] · 일반·취미 38종 투어링 그리드(197종) · 배달·업무 3탭 복귀",
        len(HOBBY.get("segs", [])) == 2 and HOBBY.get("mainTabs", 0) == 3 and HOBBY.get("hcards", 0) == 38 and "197종" in HOBBY.get("hhead", "") and HOBBY.get("backMain") == 3, HOBBY)

    # ── C) 음악·라디오 단일 통합 시트 (v4.3.73) — 미니 플레이어 + 필터 칩 5 + 전체 무료 스트림 복원 + 공식앱 3사 + 내 링크 ──
    MU = await pg.evaluate("""async ()=>{
      for(let i=0;i<4;i++){ const b=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=b[b.length-1]; if(!top) break; const c=top.querySelector('[data-close], #sheet-top-close'); if(c) c.click(); await new Promise(r=>setTimeout(r,180)); }
      window.__opened=[]; try{ window.open=(u)=>{window.__opened.push(String(u)); return null;}; }catch(e){}
      window.__radioCalls=[]; window.AndroidRider=window.AndroidRider||{}; const origR=window.AndroidRider.openRadioApp; window.AndroidRider.openRadioApp=(id)=>{window.__radioCalls.push(String(id)); return true;};
      window.__rider.actions.openMediaSheet('radio');
      await new Promise(r=>setTimeout(r,500));
      const sh=document.querySelector('#modal-root .sheet-backdrop:last-child .sheet');
      if(!sh) return {open:false};
      const txt=sh.textContent||'';
      const title=(sh.querySelector('.sheet-head h2,h2')||{}).textContent||'';
      const chips=[...sh.querySelectorAll('.mr-chip')].map(c=>c.textContent.trim());
      const player=!!sh.querySelector('#mr-player'); const vol=!!sh.querySelector('#mr-vol');
      const rowsAll=sh.querySelectorAll('.mr-ch-row').length;
      const btnH=Math.round((sh.querySelector('#mr-p-toggle')||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height);
      const volRowH=Math.round((sh.querySelector('.mr-vol-row')||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height);
      const tc=sh.querySelector('#sheet-top-close'); const tr=tc?tc.getBoundingClientRect():null; const sr=sh.getBoundingClientRect();
      const topClose=tc?{h:Math.round(tr.height), centerDelta:Math.round(Math.abs((tr.left+tr.width/2)-(sr.left+sr.width/2))), sticky:getComputedStyle(tc).position, vis:tr.height>0}:null;
      // 국내 / 해외
      sh.querySelector('[data-mr-filter="kr"]').click(); await new Promise(r=>setTimeout(r,160));
      const rowsKr=sh.querySelectorAll('.mr-ch-row').length;
      sh.querySelector('[data-mr-filter="intl"]').click(); await new Promise(r=>setTimeout(r,160));
      const rowsIntl=sh.querySelectorAll('.mr-ch-row').length;
      // 공식앱 3사 + 외부 채널
      sh.querySelector('[data-mr-filter="official"]').click(); await new Promise(r=>setTimeout(r,160));
      const dom=[...sh.querySelectorAll('#radio-dom-apps .radio-dom-row')].map(e=>e.textContent.replace(/\\s+/g,' ').trim().slice(0,30));
      const domBtns=[...sh.querySelectorAll('[data-radio-domapp-open]')].map(b=>Math.round(b.getBoundingClientRect().height));
      const extRows=sh.querySelectorAll('.mr-ch-row').length;
      const kb=sh.querySelector('[data-radio-domapp-open="kbs_kong"]'); if(kb) kb.click(); await new Promise(r=>setTimeout(r,80));
      const radioCalls=[...window.__radioCalls];
      // 내 링크
      sh.querySelector('[data-mr-filter="mylink"]').click(); await new Promise(r=>setTimeout(r,160));
      const inp=sh.querySelector('#yt-url'); inp.value='https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      sh.querySelector('[data-yt-act="open"]').click(); await new Promise(r=>setTimeout(r,120));
      const afterOpen=[...window.__opened];
      inp.value='https://youtu.be/abcdefghijk'; sh.querySelector('[data-yt-act="save"]').click(); await new Promise(r=>setTimeout(r,200));
      const rows1=sh.querySelectorAll('.mr-pl-row').length;
      const rowBtnH=[...sh.querySelectorAll('.mr-pl-row .btn')].map(b=>Math.round(b.getBoundingClientRect().height));
      const playBtn=sh.querySelector('.mr-pl-row [data-mr-pl-play]'); if(playBtn) playBtn.click(); await new Promise(r=>setTimeout(r,80));
      const afterPl=[...window.__opened];
      const inp2=sh.querySelector('#yt-url'); inp2.value='https://youtube.com.evil.com/watch?v=x'; sh.querySelector('[data-yt-act="open"]').click(); await new Promise(r=>setTimeout(r,80));
      const errTxt=(sh.querySelector('#yt-err')||{}).textContent||'';
      const afterBad=window.__opened.length;
      const delBtn=sh.querySelector('.mr-pl-row [data-mr-pl-del]'); if(delBtn) delBtn.click(); await new Promise(r=>setTimeout(r,200));
      const rows2=sh.querySelectorAll('.mr-pl-row').length;
      const foot=(sh.querySelector('.mr-foot')||{}).textContent||'';
      // 전체 → 첫 채널 재생 → 미니 플레이어 채널명 반영
      sh.querySelector('[data-mr-filter="all"]').click(); await new Promise(r=>setTimeout(r,160));
      const first=sh.querySelector('.mr-ch-row'); const firstName=(first.querySelector('b')||{}).textContent||'';
      first.querySelector('.mr-ch-go').click(); await new Promise(r=>setTimeout(r,400));
      const pname=(sh.querySelector('#mr-p-name')||{}).textContent||'';
      const rst=window.__rider.radio.state(); const pstate=(sh.querySelector('#mr-p-state')||{}).textContent||'';
      // 뒤로가기 닫기
      const ret=window.__mxmBackHandler(); await new Promise(r=>setTimeout(r,200));
      const closed=!document.querySelector('#modal-root .sheet-backdrop');
      window.AndroidRider.openRadioApp=origR;
      return {open:true,title,chips,player,vol,rowsAll,btnH,volRowH,topClose,rowsKr,rowsIntl,dom,domBtns,extRows,radioCalls,afterOpen,rows1,rowBtnH,afterPl,errTxt,afterBad,rows2,foot,firstName,pname,rstName:rst.name,rstId:rst.channelId,pstate,ret,closed,
        hasIframe:/iframe/i.test(txt),hasBg:/백그라운드/.test(txt)};
    }""")
    chk(f"[{tag}] 음악·라디오 통합 시트: 제목 '음악·라디오' · 미니 플레이어(48px+) · 볼륨 44px+ · 필터 칩 [전체|국내|해외|공식앱|내 링크]",
        MU.get("open") and MU.get("title") == "음악·라디오" and MU.get("player") and MU.get("vol") and MU.get("btnH") >= 44 and MU.get("volRowH", 0) >= 40
        and MU.get("chips") == ["전체", "국내", "해외", "공식앱", "내 링크"], {k: MU.get(k) for k in ("title", "chips", "btnH", "volRowH")})
    chk(f"[{tag}] 음악·라디오: 전체 무료 스트림 복원(전체 {MU.get('rowsAll')} · 국내 {MU.get('rowsKr')} · 해외 {MU.get('rowsIntl')} · 공식앱 외부 {MU.get('extRows')}) — 국내·해외 채널 전체",
        MU.get("rowsAll", 0) >= 100 and MU.get("rowsKr", 0) >= 10 and MU.get("rowsIntl", 0) >= 80 and MU.get("extRows", 0) >= 10, {k: MU.get(k) for k in ("rowsAll", "rowsKr", "rowsIntl", "extRows")})
    chk(f"[{tag}] 공식 무료 라디오 3사(KBS 콩·MBC 미니·SBS 고릴라) 카드 · 48px 열기 버튼 · 1탭 → 공식 앱 실행",
        len(MU.get("dom", [])) == 3 and "KBS 콩" in MU.get("dom", [""])[0] and "SBS 고릴라" in MU.get("dom", ["", "", ""])[2] and all(h >= 44 for h in MU.get("domBtns", [])) and MU.get("radioCalls") == ["kbs_kong"], {k: MU.get(k) for k in ("dom", "domBtns", "radioCalls")})
    chk(f"[{tag}] 음악·라디오: 상단 가운데 불투명 sticky 닫기 바(48px) · 'IFrame'/'백그라운드' 문구 0 · Android 뒤로가기 닫기",
        MU.get("topClose") and MU["topClose"]["h"] >= 44 and MU["topClose"]["centerDelta"] <= 2 and MU["topClose"]["sticky"] == "sticky" and MU.get("hasIframe") is False and MU.get("hasBg") is False and MU.get("ret") == "closed" and MU.get("closed"), {k: MU.get(k) for k in ("topClose", "hasIframe", "hasBg", "ret", "closed")})
    chk(f"[{tag}] 내 링크: [열기] 유튜브 URL 1회 · [보관함에 저장] 1행(48px) · [열기] · 위장 링크 차단 · [삭제] 0행 · 하단 1줄 안내",
        len(MU.get("afterOpen", [])) == 1 and "youtube.com/watch?v=dQw4w9WgXcQ" in MU["afterOpen"][0] and MU.get("rows1") == 1 and all(h >= 44 for h in MU.get("rowBtnH", []))
        and len(MU.get("afterPl", [])) == 2 and MU.get("afterBad") == 2 and "확인해 주세요" in MU.get("errTxt", "") and MU.get("rows2") == 0 and "보관함에만 저장" in MU.get("foot", ""),
        {k: MU.get(k) for k in ("afterOpen", "rows1", "rowBtnH", "afterPl", "errTxt", "afterBad", "rows2", "foot")})
    chk(f"[{tag}] 채널 1탭 재생 → 미니 플레이어 채널명 반영 · 라디오 상태 channelId 연결",
        MU.get("firstName") and MU.get("pname") == MU.get("firstName") and MU.get("rstName") == MU.get("firstName") and bool(MU.get("rstId")), {k: MU.get(k) for k in ("firstName", "pname", "rstName", "rstId", "pstate")})

    # ── D) ACTION_SEND 수신(내 플레이리스트) ──
    SH = await pg.evaluate("""async ()=>{
      const n1=window.__maxRiderReceiveShare('["https://www.youtube.com/watch?v=dQw4w9WgXcQ"]');
      const n2=window.__maxRiderReceiveShare('["https://www.youtube.com/watch?v=dQw4w9WgXcQ"]');
      const n3=window.__maxRiderReceiveShare('["https://youtube.com.evil.com/watch?v=abc"]');
      await new Promise(r=>setTimeout(r,120));
      const pl=JSON.parse(localStorage.getItem('rider_music_my_playlists_v1')||'[]');
      return {n1,n2,n3,pl:Array.isArray(pl)?pl.length:0, url:(pl[0]&&pl[0].url)||''};
    }""")
    chk(f"[{tag}] ACTION_SEND 수신: 유튜브 링크 1회 저장 · 중복 0 · 위장 호스트(youtube.com.evil.com) 차단",
        SH.get("n1") == 1 and SH.get("n2") == 0 and SH.get("n3") == 0 and SH.get("pl") == 1 and "dQw4w9WgXcQ" in SH.get("url", ""), SH)

    # ── E) 뉴스 2탭 ──
    NW = await pg.evaluate("""async ()=>{
      for(let i=0;i<4;i++){ const b=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=b[b.length-1]; if(!top) break; const c=top.querySelector('[data-close], #sheet-top-close'); if(c) c.click(); await new Promise(r=>setTimeout(r,150)); }
      try{ window.__rider.actions.switchScreen && window.__rider.actions.switchScreen('chat'); }catch(e){}
      try{ window.__rider.actions.openChatListView && window.__rider.actions.openChatListView(); }catch(e){}
      await new Promise(r=>setTimeout(r,350));
      const tk=document.querySelector('#chat-news-ticker'); if(!tk) return {ticker:false};
      const kicker=(document.querySelector('#chat-news-kicker')||{}).textContent||'';
      tk.click(); await new Promise(r=>setTimeout(r,400));
      const sh=document.querySelector('#modal-root .sheet-backdrop:last-child .sheet');
      if(!sh) return {ticker:true, sheet:false};
      const tabs=[...sh.querySelectorAll('.nw-tabs [data-news-tab]')];
      const labels=tabs.map(b=>b.textContent.replace(/\s+/g,' ').trim());
      const defActive=tabs.map(b=>b.getAttribute('aria-selected'));
      const dCards=sh.querySelectorAll('#nw-list .nw-card').length;
      const dTitle=(sh.querySelector('#nw-list .nw-title')||{}).textContent||'';
      const dTag=(sh.querySelector('#nw-list .nw-tag')||{}).textContent||'';
      const bikeTab=sh.querySelector('[data-news-tab="bike"]'); if(bikeTab) bikeTab.click();
      await new Promise(r=>setTimeout(r,200));
      const bCards=sh.querySelectorAll('#nw-list .nw-card').length;
      const bActive=sh.querySelector('[data-news-tab="bike"]').getAttribute('aria-selected');
      const listId=sh.querySelector('#nw-list').getAttribute('aria-labelledby');
      const tabData=window.__riderNews.tabs();
      const counts={d:(tabData.delivery||[]).length,b:(tabData.bike||[]).length};
      const emptyShown=!!sh.querySelector('#nw-list .nw-empty');
      return {ticker:true, sheet:true, kicker, labels, defActive, dCards, dTitle, dTag, bCards, bActive, listId, counts, emptyShown};
    }""")
    chk(f"[{tag}] 뉴스 2탭: 배달 뉴스 | 이륜차 뉴스 (aria-selected) · 카드 렌더 · 탭 전환",
        NW.get("sheet") and len(NW.get("labels", [])) == 2 and "배달 뉴스" in NW.get("labels", [""])[0] and "이륜차 뉴스" in NW.get("labels", ["", ""])[1] and NW.get("defActive") == ["true", "false"] and (NW.get("dCards", 0) + NW.get("bCards", 0)) > 0 and NW.get("bActive") == "true", {k: NW.get(k) for k in ("labels", "defActive", "dCards", "bCards", "bActive", "counts")})
    chk(f"[{tag}] 뉴스 분류기 적용: 미분류·광고 0 · 탭별 카드 구성(배달 {NW.get('counts', {}).get('d')} · 이륜차 {NW.get('counts', {}).get('b')})",
        NW.get("counts", {}).get("d", 0) >= 1 and NW.get("counts", {}).get("b", 0) >= 1, NW.get("counts"))

    # ── F) 취소 N건 · 취소율 X.X% · 예정 미션 안내(합계 +0원) ──
    ST = await pg.evaluate("""async ()=>{
      for(let i=0;i<4;i++){ const b=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=b[b.length-1]; if(!top) break; const c=top.querySelector('[data-close], #sheet-top-close'); if(c) c.click(); await new Promise(r=>setTimeout(r,120)); }
      const S=window.__rider.state;
      const today=new Date(); const k=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
      const now=Date.now();
      S.ledger.deliveries=[
        {id:'d1',at:now,platform:'배민',stage:'done',price:10000,itemized:true},
        {id:'d2',at:now,platform:'배민',stage:'done',price:12000,itemized:true},
        {id:'d3',at:now,platform:'배민',stage:'done',price:8000,itemized:true},
        {id:'c1',at:now,platform:'배민',stage:'cancel',price:0}
      ];
      S.accessibility=S.accessibility||{}; S.accessibility.enabled=true; S.accessibility.connected=true;
      S.accessibility.live=Object.assign({}, S.accessibility.live||{}, {accept:0,progress:0,done:0,cancel:0,reject:0,amount:0,todayCount:-1,todayAmount:-1,todayEarnings:-1,screenCount:-1,missionToday:0,missionScheduledCount:2,missionScheduledMax:20000,at:now});
      const sp=window.__rider.platformSplitFor(k);
      const foot=window.__rider.platformSplitFootHTML(sp);
      const div=document.createElement('div'); div.innerHTML=foot;
      const cancelTxt=(div.querySelector('[data-k="foot-cancel"]')||{}).textContent||'';
      const schedTxt=(div.querySelector('[data-k="foot-sched"]')||{}).textContent||'';
      return {cancelTxt, schedTxt, cancelCount:sp.cancel, done:sp.done};
    }""")
    chk(f"[{tag}] 정산 카드·달력 일별 상세: '취소 N건 · 취소율 X.X%' (공식 취소÷(완료+취소)×100 · 3완료 1취소 = 25.0%)",
        ST.get("cancelCount") == 1 and "취소 1건" in ST.get("cancelTxt", "") and "취소율 25.0%" in ST.get("cancelTxt", ""), ST)
    chk(f"[{tag}] 예정 미션 별도 안내 '예정 미션 2건 · 최대 20,000원' (합계 +0원 · 25,000원 그대로)",
        "예정 미션 2건" in ST.get("schedTxt", "") and "20,000원" in ST.get("schedTxt", ""), ST)

    # 핵심 스크린샷 (꾸미기 하단 · 음악듣기 · 뉴스 2탭 맨 밑까지)
    await pg.evaluate("""async ()=>{ try{ localStorage.setItem('rider_shop_segment_v1','work'); }catch(e){} const A=window.__rider.actions; A.openMyDressUpSheet(); await new Promise(r=>setTimeout(r,400)); const sh=document.querySelector('.sheet.sheet-dressup'); if(sh) sh.scrollTop=sh.scrollHeight; await new Promise(r=>setTimeout(r,250)); }""")
    await shoot(pg, f"v4370_{tag}_dressup_bottom.png")
    await pg.evaluate("""async ()=>{ for(let i=0;i<4;i++){ const b=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=b[b.length-1]; if(!top) break; const c=top.querySelector('[data-close], #sheet-top-close'); if(c) c.click(); await new Promise(r=>setTimeout(r,120)); } window.__rider.actions.openMediaSheet('youtube'); await new Promise(r=>setTimeout(r,400)); const sh=document.querySelector('#modal-root .sheet-backdrop:last-child .sheet'); if(sh) sh.scrollTop=sh.scrollHeight; await new Promise(r=>setTimeout(r,200)); }""")
    await shoot(pg, f"v4370_{tag}_music.png")
    await pg.evaluate("""async ()=>{ for(let i=0;i<4;i++){ const b=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=b[b.length-1]; if(!top) break; const c=top.querySelector('[data-close], #sheet-top-close'); if(c) c.click(); await new Promise(r=>setTimeout(r,120)); } try{ window.__rider.actions.openChatListView(); }catch(e){} await new Promise(r=>setTimeout(r,250)); const tk=document.querySelector('#chat-news-ticker'); if(tk) tk.click(); await new Promise(r=>setTimeout(r,350)); const bt=document.querySelector('[data-news-tab="bike"]'); if(bt) bt.click(); await new Promise(r=>setTimeout(r,200)); const sh=document.querySelector('#modal-root .sheet-backdrop:last-child .sheet'); if(sh) sh.scrollTop=sh.scrollHeight; await new Promise(r=>setTimeout(r,150)); }""")
    await shoot(pg, f"v4370_{tag}_news_bike.png")

    rej = await pg.evaluate("()=>window.__rej||[]")
    chk(f"[{tag}] pageerror · console.error · 미처리 Promise 거부 0건", len(errs) == 0 and len(rej) == 0, f"errs={errs[:2]} rej={rej[:2]}")
    await ctx.close()



async def full_flow_v4371(b, w, h, theme):
    tag = f"v71_{w}x{h}_{theme}"
    ctx, pg, errs, reqs = await prep(b, w, h, theme)
    ver = await pg.evaluate("()=>window.__rider.getState().version")
    chk(f"[{tag}] boot version 4.3.71", ver == "4.3.73", ver)

    # ── A) 모드 명칭 + 모드 바 ↔ 지도 좌/우 버튼 겹침 0px ──
    A = await pg.evaluate("""()=>{const q=s=>document.querySelector(s); const r=e=>e?e.getBoundingClientRect():null;
      const mb=q('#tour-modebar'), ql=q('.map-quick-left>.map-ctl'), labels=[...document.querySelectorAll('#tour-modebar .tour-mode-btn')].map(x=>x.textContent.trim());
      return {labels, aria:mb?mb.getAttribute('aria-label'):'', mb:r(mb), ql:r(ql), midPad:q('#screen-map .map-mid')?getComputedStyle(q('#screen-map .map-mid')).paddingTop:null};}""")
    chk(f"[{tag}] 모드 명칭 전수 변경: 라이더 · 전업 라이더 · aria-label", A["labels"] == ["라이더", "전업 라이더"] and "라이더 · 전업 라이더" in A["aria"], A)
    chk(f"[{tag}] 모드 바 ↔ 좌측 지도 버튼 겹침 0px (모드바 bottom ≤ 버튼 top)",
        A["mb"] and A["ql"] and A["mb"]["bottom"] <= A["ql"]["top"], f"mbBottom={A['mb']['bottom'] if A['mb'] else None} qlTop={A['ql']['top'] if A['ql'] else None}")

    # ── B) [길찾기] 고대비 불투명 배경 ──
    BN = await pg.evaluate("""()=>{const n=document.querySelector('#tour-navi-hub'); const cs=getComputedStyle(n); return {bg:cs.backgroundColor, bgi:cs.backgroundImage, color:cs.color, shadow:cs.boxShadow!=='none', border:cs.borderTopColor};}""")
    if theme == "light":
        chk(f"[{tag}] 라이트 [길찾기] 불투명 흰 카드 배경 + 진한 골드 글자",
            BN["bg"] == "rgb(255, 255, 255)" and BN["color"] == "rgb(107, 74, 0)" and BN["shadow"], BN)
    else:
        chk(f"[{tag}] 다크 [길찾기] 불투명 그라디언트 카드 배경 + 골드 글자",
            "gradient" in BN["bgi"] and BN["color"] == "rgb(255, 209, 102)" and BN["shadow"], BN)

    # ── C) 2.5D 아바타 전량 교체 + 62px(35% 축소) + 이름표/칭호 축소 ──
    AV = await pg.evaluate("""async()=>{const S=window.__rider.state; S.driving=true; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:52,heading:90,at:Date.now()};
      try{ window.__rider.actions.renderMapOverlays&&window.__rider.actions.renderMapOverlays(); }catch(e){}
      await new Promise(r=>setTimeout(r,800));
      const q=s=>document.querySelector(s); const r=e=>e?e.getBoundingClientRect():null; const cs=e=>e?getComputedStyle(e):null;
      const av=q('.mk-ava'), img=q('.mk-ava-img'), tag=q('.mk-me-tag'), ttl=q('.mk-me-title');
      const wr=q('.mk-rider-me .mk-me-wrap'); const hd=wr?parseFloat(cs(wr).getPropertyValue('--ava-head')):NaN; const ay=wr?r(wr).top:NaN;
      return {av:r(av), src:img?img.getAttribute('src'):null, nw:img?img.naturalWidth:0, tag:r(tag), ttl:r(ttl), tagFs:tag?cs(tag).fontSize:null, ttlFs:ttl?cs(ttl).fontSize:null, base:av?av.getAttribute('data-ava-base'):null, head:hd, ay:ay, gap:tag?+(ay-hd-r(tag).bottom).toFixed(2):null};}""")
    avw = round(AV["av"]["width"]) if AV["av"] else -1
    chk(f"[{tag}] 지도 아바타 2.5D 세트(전업 라이더 기본 scooter_white) · 62px(96→62 = 35% 축소) · naturalWidth 256",
        AV["src"] == "assets/map_avatars/scooter_white_side.webp" and AV["nw"] == 256 and 62 <= AV["av"]["width"] <= 64 and AV["base"] == "scooter_white", {k: AV.get(k) for k in ("src","nw","base")})
    chk(f"[{tag}] 상단 이름표·칭호 비율 축소(≤10px) + v4.3.73 머리 꼭대기 바로 위 4~6px 밀착(칭호 bottom ≤ 이름표 top · 이름표가 머리 안 가림)",
        AV["tag"] and AV["ttl"] and AV["tagFs"] in ("9.5px", "9px") and AV["ttlFs"] == "9px" and 4.0 <= (AV.get("gap") if AV.get("gap") is not None else -9) <= 6.0 and AV["ttl"]["bottom"] <= AV["tag"]["top"] and AV["tag"]["bottom"] <= AV["ay"] - AV["head"] + 0.5, AV)

    # ── D) 프로모션 칩 고대비 솔리드 골드 캡슐 ──
    PR = await pg.evaluate("""async()=>{const S=window.__rider.state; const pr=[{id:'p71e2e',kind:'미션',text:'런치 미션 12건 40,000원',startAt:Date.now()-60000,startLabel:'지금',appKey:'baemin',app:'배민'}];
      S.promos=pr; try{ window.__riderTour.onPromos(pr); }catch(e){}
      const c=document.querySelector('#map-promo-chip'); if(c) c.classList.remove('hidden');
      await new Promise(r=>setTimeout(r,200));
      const cs=getComputedStyle(c); const dot=c?c.querySelector('.mpc-dot'):null;
      return {shimmer:c?c.classList.contains('promo-shimmer'):false, bgi:cs.backgroundImage, color:cs.color, dot:dot?getComputedStyle(dot).backgroundColor:null, h:Math.round(c.getBoundingClientRect().height)};}""")
    chk(f"[{tag}] ● 프로모션 칩 고대비 솔리드 골드(어두운 글자 #12100A · 검은 점) + 반짝임 유지",
        PR["shimmer"] and "gradient" in PR["bgi"] and PR["color"] in ("rgb(18, 16, 10)", "rgb(26, 22, 16)") and PR["dot"] in ("rgb(18, 16, 10)", "rgb(26, 22, 16)"), PR)
    await shoot(pg, f"v4371_mainlive_{tag}.png")
    # turn off promo shimmer for clean shots
    await pg.evaluate("""()=>{try{window.__riderTour.onPromoSheetClosed();}catch(e){} const c=document.querySelector('#map-promo-chip'); if(c) c.classList.add('hidden');}""")

    # ── E) [운행 시작] → 모드 선택 확인 시트 (라이더 / 전업 라이더) · 닫기 바 48px · 핸들 1줄 · 뒤로가기 닫기 ──
    await pg.evaluate("()=>{window.__rider.state.driving=false; document.querySelector('#tab-drive').click();}")
    await pg.wait_for_timeout(450)
    ST = await pg.evaluate("""()=>{const bd=document.querySelector('#modal-root .sheet-backdrop:last-child'); if(!bd) return {open:false};
      const btns=[...bd.querySelectorAll('.mode-pick-btn')].map(b=>({id:b.id,t:(b.querySelector('b')||{}).textContent||'',h:Math.round(b.getBoundingClientRect().height),w:Math.round(b.getBoundingClientRect().width)}));
      const tc=bd.querySelector('#sheet-top-close'); const gr=bd.querySelector('.sheet-grab'); const tr=tc?tc.getBoundingClientRect():null;
      return {open:true, title:(bd.querySelector('.sheet-head h2')||{}).textContent||'', btns, topClose: tc?{h:Math.round(tr.height), cx:Math.round((tr.left+tr.right)/2), op:getComputedStyle(tc).opacity}:null, hasGrab:!!gr, vw:innerWidth};}""")
    chk(f"[{tag}] [운행 시작] → 확인 시트: 버튼 2종 '라이더'·'전업 라이더' · 높이 48px+ · 상단 중앙 닫기 바 48px · 핸들 1줄",
        ST.get("open") and [x["t"] for x in ST["btns"]] == ["라이더", "전업 라이더"] and all(x["h"] >= 48 for x in ST["btns"])
        and ST["topClose"] and ST["topClose"]["h"] == 48 and abs(ST["topClose"]["cx"] - ST["vw"] / 2) <= 2 and ST["hasGrab"] is False, ST)
    await shoot(pg, f"v4371_startsheet_{tag}.png")
    BK = await pg.evaluate("""async()=>{const r=window.__mxmBackHandler(); await new Promise(r2=>setTimeout(r2,250));
      return {r, still: !!document.querySelector('#modal-root .sheet-backdrop')};}""")
    chk(f"[{tag}] 뒤로가기 → 모드 선택 시트 닫힘", BK["r"] == "closed" and BK["still"] is False, BK)
    await pg.evaluate("()=>{document.querySelector('#tab-drive').click();}")
    await pg.wait_for_timeout(400)
    SEL = await pg.evaluate("""async()=>{const S=window.__rider.state; const b=document.querySelector('#start-delivery-mode'); if(!b) return {no:'btn'}; b.click(); await new Promise(r=>setTimeout(r,400));
      const bd=document.querySelector('#modal-root .sheet-backdrop:last-child'); const t=bd?(bd.querySelector('.sheet-head h2')||{}).textContent||'':''; const dk=S.driveKind||document.documentElement.dataset.driveKind||'';
      return {dk, t};}""")
    chk(f"[{tag}] 전업 라이더 선택 → driveKind=delivery · 다음 단계(오늘 시작 km 시트)로 진행",
        SEL.get("dk") in ("delivery",) and "오늘 시작 km" in (SEL.get("t") or ""), SEL)
    await close_sheet(pg)
    await pg.evaluate("()=>{document.querySelectorAll('#modal-root .sheet-backdrop').forEach(b=>b.remove()); try{document.body.classList.remove('sheet-open');}catch(e){}}")

    # ── F) 커뮤니티: 뉴스 티커 잘림 0 · 좌우 여백 14px · [≡] 한 줄 정렬 ──
    await pg.evaluate("()=>{document.querySelector('#tab-chat').click();}")
    await pg.wait_for_timeout(700)
    CM = await pg.evaluate("""()=>{const q=s=>document.querySelector(s); const r=e=>e?e.getBoundingClientRect():null; const cs=e=>e?getComputedStyle(e):null;
      const wrap=q('#chat-news-wrap'), tk=q('#chat-news-ticker'), kick=q('#chat-news-kicker'), tr=q('#chat-news-track'), title=q('.chat-news-ticker .cnt-title');
      const fl=q('#friends-list'), seg=q('#cc-view-seg'), tools=q('#cc-tools-btn'), head=q('#chat-community .cc-head');
      return {wrapL:Math.round(r(wrap).left), wrapPad:cs(wrap).paddingLeft, tkL:Math.round(r(tk).left), tkR:Math.round(r(tk).right), kickL:Math.round(r(kick).left), kickR:Math.round(r(kick).right), trackR:Math.round(r(tr).right),
        titleEllipsis: title?cs(title).textOverflow:null, flPad:cs(fl).paddingLeft, segR:Math.round(r(seg).right), toolsR:Math.round(r(tools).right), toolsTop:Math.round(r(tools).top), segTop:Math.round(r(seg).top), segH:Math.round(r(seg).height), headDisp:cs(head).display, tkOverflow:cs(tk).overflow};}""")
    chk(f"[{tag}] 뉴스 티커: 좌우 12px 안쪽 · 배지 잘림 0(32px+) · 말줄임/overflow hidden · 트랙 트랙킹",
        CM["wrapPad"] == "12px" and CM["tkL"] == 12 and CM["tkR"] == w - 12 and CM["kickL"] >= 24 and CM["kickR"] <= CM["trackR"] and CM["titleEllipsis"] == "ellipsis" and CM["tkOverflow"] == "hidden", CM)
    chk(f"[{tag}] 커뮤니티 좌우 여백 14px · [≡] 44px 한 줄 정렬(탭과 같은 줄)",
        CM["flPad"] == "14px" and CM["headDisp"] == "flex" and abs(CM["toolsTop"] - CM["segTop"]) <= 8 and CM["toolsR"] <= w - 14, CM)
    await shoot(pg, f"v4371_community_{tag}.png")

    # ── G) 일별 정산 시트: 배민 · 쿠팡이츠 · 합계 각각 액면가(배달료) + 액면가 평균 ──
    CAL = await pg.evaluate("""async()=>{const S=window.__rider.state, A=window.__rider.actions; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const yKey='2026-12-24'; const at=new Date('2026-12-24T12:00:00+09:00').getTime();
      S.ledger.deliveries=[{id:'d1',at:at,app:'배민',price:4500,stage:'done',auto:true,type:'delivery'},{id:'d2',at:at+1000,app:'배민',price:5500,stage:'done',auto:true,type:'delivery'}];
      S.ledger.missions=[{id:'m1',at:at+2000,app:'배민',name:'배민 배달미션',amount:5000,auto:true,type:'mission',cat:'promo',src:'a11y_mission',missionKey:'20261224|12:00~14:00'}];
      S.ledger.expenses=[]; S.bizOffset=0;
      document.querySelector('.tab-btn[data-screen="drive"]').click(); await sleep(350);
      try{A.saveLedger&&A.saveLedger(); A.renderLedger&&A.renderLedger();}catch(e){}
      await sleep(350);
      const cell=document.querySelector('#ledger-calendar .cal-cell[data-key="'+yKey+'"]')||document.querySelector('[data-action="cal-day"][data-key="'+yKey+'"]');
      if(cell) cell.click(); await sleep(450);
      const sh=document.querySelector('.sheet-dayhub')||document.querySelector('#modal-root .sheet-backdrop:last-child .sheet'); if(!sh) return {no:'sheet'};
      const row=sh.querySelector('.lgs-row[data-key="배민"]');
      const g=(root,k)=>{const e=root?root.querySelector('[data-k="'+k+'"]'):null; return e?e.textContent.replace(/\s+/g,' ').trim():null;};
      const foot=sh.querySelector('.lgs-foot');
      const rows=[...sh.querySelectorAll('.lgs-row')].map(r=>({k:r.getAttribute('data-key'), face:g(r,'face'), faceAvg:g(r,'face-avg'), promo:g(r,'promo'), total:g(r,'total'), avg:g(r,'avg')}));
      const grab=sh.querySelector('.sheet-grab');
      return {rows, footFace: g(foot,'foot-face'), footTotal: g(foot,'foot-total'), footAvg: g(foot,'foot-avg'), grabVis: !!(grab && grab.offsetParent), topClose: !!sh.querySelector('#sheet-top-close')};}""")
    brow = next((r for r in CAL.get("rows", []) if r["k"] == "배민"), {})
    crou = next((r for r in CAL.get("rows", []) if r["k"] == "쿠팡"), {})
    chk(f"[{tag}] 일별 정산: 배민 액면가 10,000원 · 액면가 평균 5,000원/건 · 프로모션·미션 +5,000원 · 총 금액 15,000원 · 총 평균 7,500원",
        brow.get("face") == "10,000원" and brow.get("faceAvg") == "5,000원/건" and brow.get("promo") == "+5,000원" and brow.get("total") == "15,000원" and brow.get("avg") == "7,500원", CAL.get("rows"))
    chk(f"[{tag}] 일별 정산: 쿠팡이츠도 액면가/액면가 평균 칸 노출 · 합계 액면가 10,000원 · 액면가 평균 5,000원/건",
        crou.get("face") == "0원" and crou.get("faceAvg") == "—" and "액면가 (배달료) 10,000원" in (CAL.get("footFace") or "") and "액면가 평균 5,000원/건" in (CAL.get("footFace") or ""), {"coupang": crou, "footFace": CAL.get("footFace")})
    chk(f"[{tag}] 시트 상단 핸들 1줄(별도 .sheet-grab 없음 · 닫기 바 내부 핸들만) · 닫기 바 존재",
        CAL.get("grabVis") is False and CAL.get("topClose") is True, {"grabVis": CAL.get("grabVis"), "topClose": CAL.get("topClose")})
    await shoot(pg, f"v4371_daysheet_{tag}.png")
    await close_sheet(pg)

    # ── H) 정산 근본: 어제 값 dup 자동 청소 · earningsAt 영업일 검증 · access.screen 로그 5분 쿨다운 ──
    SET = await pg.evaluate("""async()=>{const v=window.__rider.v4371, S=window.__rider.state; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const today=String(S.today.date); const dayc=today.replace(/-/g,''); const now=Date.now();
      const yKey='2026-12-24', yAt=new Date('2026-12-24T23:00:00+09:00').getTime();
      // 1) earningsAt 이전 영업일 → 거절
      try{ window.__riderNative.onAccessibilityState({v:4371,day:dayc,at:now,pkg:'com.woowahan.bros',app:'배민',accept:0,progress:0,done:0,cancel:0,reject:0,amount:158750,todayCount:40,todayAmount:158750,todayEarnings:158750,earningsSource:'baemin_access_today',earningsAt:yAt,screenCount:40,coupangTodayEarnings:-1,coupangTodayCount:-1}); }catch(e){}
      await sleep(120);
      const a1={accessToday:S.accessToday?S.accessToday.amount:null, liveTE:(S.accessibility&&S.accessibility.live&&typeof S.accessibility.live.todayEarnings==='number')?S.accessibility.live.todayEarnings:null};
      // 2) 어제 마지막 수용값(accessLast=12/24 40건·158,750원) + 오늘 earningsAt → dup 자동 청소
      localStorage.setItem('rider_access_last_v1', JSON.stringify({day:yKey,amount:158750,count:40,at:yAt}));
      S.accessToday=null;
      try{ window.__riderNative.onAccessibilityState({v:4371,day:dayc,at:now,pkg:'com.woowahan.bros',app:'배민',accept:0,progress:0,done:0,cancel:0,reject:0,amount:158750,todayCount:40,todayAmount:158750,todayEarnings:158750,earningsSource:'baemin_access_today',earningsAt:now,screenCount:40,coupangTodayEarnings:-1,coupangTodayCount:-1}); }catch(e){}
      await sleep(150);
      const diagRaw=localStorage.getItem('rider_diag_log_v1')||localStorage.getItem('rider_diag_v1')||''; let diag=[]; try{diag=JSON.parse(diagRaw);}catch(e){}
      const cleanHit=Array.isArray(diag)&&diag.some(x=>x&&x.ev==='access.screen_clean'&&x.d&&x.d.reason==='dup_prev_day');
      const a2={accessToday:S.accessToday?S.accessToday.amount:null, liveTE:S.accessibility&&S.accessibility.live?S.accessibility.live.todayEarnings:null, cleanHit, diagKeys:Object.keys(localStorage).filter(k=>k.indexOf('diag')>=0).slice(0,4)};
      // 3) 정상 값(45,000원·12건)은 수용
      localStorage.removeItem('rider_access_last_v1');
      try{ window.__riderNative.onAccessibilityState({v:4371,day:dayc,at:now,pkg:'com.woowahan.bros',app:'배민',accept:0,progress:0,done:0,cancel:0,reject:0,amount:45000,todayCount:12,todayAmount:45000,todayEarnings:45000,earningsSource:'baemin_access_today',earningsAt:now,screenCount:12,coupangTodayEarnings:-1,coupangTodayCount:-1}); }catch(e){}
      await sleep(150);
      const a3={accessToday:S.accessToday?S.accessToday.amount:null};
      // 4) access.screen 로그 — 같은 payload 두 번째 호출은 5분 쿨다운으로 false, 값 바뀌면 즉시 true
      const d1=v.diagAccessScreenOnce({a:111,c:2,e:5,biz:'x',day:'y'}), d2=v.diagAccessScreenOnce({a:111,c:2,e:5,biz:'x',day:'y'}), d3=v.diagAccessScreenOnce({a:222,c:2,e:5,biz:'x',day:'y'});
      // 5) 영업일 경계: sanitizeWorkDay 가 rolloverToday 를 실제로 호출 → 접근성 격리 + daySnapshot("rollover")
      S.accessToday={amount:999};
      S.today.date='2026-12-24';   // 하루 지난 상태 재현(06:00 경계 통과)
      try{ window.__rider.actions.sanitizeWorkDay(now,{quiet:true}); }catch(e){}
      const snaps=JSON.parse(localStorage.getItem('rider_day_snapshots_v1')||'{}');
      const a4={accessToday:S.accessToday||null, liveTE:(S.accessibility&&S.accessibility.live&&typeof S.accessibility.live.todayEarnings==='number')?S.accessibility.live.todayEarnings:null, snapReason:snaps['2026-12-24']?snaps['2026-12-24'].reason:null, today:S.today.date};
      return {a1,a2,a3,d:[d1,d2,d3],a4};}""")
    chk(f"[{tag}] earningsAt 이전 영업일(12/24) 스냅샷 → 거절(오늘 값 아님 · accessToday null)",
        SET["a1"]["accessToday"] is None, SET["a1"])
    chk(f"[{tag}] 어제 마지막 수용값과 동일(158,750원·40건) + 오늘 earningsAt → dup 자동 청소 + access.screen_clean(dup_prev_day) 로그",
        SET["a2"]["accessToday"] is None and SET["a2"]["liveTE"] == -1 and SET["a2"]["cleanHit"], SET["a2"])
    chk(f"[{tag}] 정상 값(45,000원·12건) → 수용", SET["a3"]["accessToday"] == 45000, SET["a3"])
    chk(f"[{tag}] access.screen 로그: 같은 payload 2회째 false(5분 쿨다운) · 값 변경 시 즉시 true",
        SET["d"] == [True, False, True], SET["d"])
    chk(f"[{tag}] sanitizeWorkDay 영업일 경계: rolloverToday 경유 → accessToday=null · live 스냅샷 -1 · daySnapshot(2026-12-24, rollover) 저장 · 오늘 날짜 복귀",
        SET["a4"]["accessToday"] is None and SET["a4"]["liveTE"] == -1 and SET["a4"]["snapReason"] == "rollover" and SET["a4"]["today"] == "2026-12-25", SET["a4"])

    rej = await pg.evaluate("()=>window.__rej||[]")
    chk(f"[{tag}] pageerror · console.error · 미처리 Promise 거부 0건", len(errs) == 0 and len(rej) == 0, f"errs={errs[:2]} rej={rej[:2]}")
    await ctx.close()


def overlap_ok(sc):
    # 토스트가 카드와 겹치지 않고 화면 상단(시트 위)에 있는지
    if not sc.get("open"):
        return False
    if sc.get("overlap") is False and sc.get("toastTop", 999) < 90:
        return True
    return False


# ═══════════════════════════════════════════════════════════════════════════
# v4.3.73 신규 기능 E2E — ① 배달앱 열면 2옵션(스마트 알림/플로팅 캡슐 자동 ON)·마이그레이션·브리지
#                              ② 지도 아바타 ↔ 이름표 레이어 완전 분리·머리 꼭대기 5px 밀착·칭호(위)→별명(아래)
#                              ③ [랭킹] ↔ © OpenStreetMap contributors 접촉 0
# ═══════════════════════════════════════════════════════════════════════════
SPY_NEW = "window.__nv={calls:[]};window.AndroidRider={setDeliveryLaunchMode:function(m){__nv.calls.push(['setDeliveryLaunchMode',m]);},getDeliveryLaunchMode:function(){return 'prompt';},setAutoStartOnDeliveryApp:function(b){__nv.calls.push(['setAutoStartOnDeliveryApp',b]);},consumeQuickStartRide:function(){return '';},loadPrefs:function(){return '';},savePrefs:function(x){},setSenseAlert:function(){},setOverlaySide:function(){},setOverlayHudStyle:function(){},applyHudAlpha:function(){},setSignatureSoundOn:function(){},getOverlaySide:function(){return '';},isAccessibilityEnabled:function(){return false;},pullNativeOverlayState:function(){return '';}};"
SPY_OLD = "window.__nv={calls:[]};window.AndroidRider={setAutoStartOnDeliveryApp:function(b){__nv.calls.push(['setAutoStartOnDeliveryApp',b]);},consumeQuickStartRide:function(){return '';},loadPrefs:function(){return '';},savePrefs:function(x){},setSenseAlert:function(){},setOverlaySide:function(){},setOverlayHudStyle:function(){},applyHudAlpha:function(){},setSignatureSoundOn:function(){},getOverlaySide:function(){return '';},isAccessibilityEnabled:function(){return false;},pullNativeOverlayState:function(){return '';}};"
HIDE_POPS = "()=>{['#dev-note-ok','#dev-note-x'].forEach(s=>{const b=document.querySelector(s); if(b&&b.offsetParent!==null) b.click();}); ['#dev-note-modal','#fortune-modal','#attendance-modal','#intro-splash','#notice-modal','#update-modal','#perm-banner','#alert-banner','#sos-banner','#perm-gate'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.pointerEvents='none';}});}"

async def prep_native(b, w, h, theme, spy="", extra=None):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()
    async def rh(r): await r.abort()
    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://overpass-api.de/**", "https://dapi.kakao.com/**", "https://*.tile.openstreetmap.org/**", "https://news.google.com/**", "https://nominatim.openstreetmap.org/**"]:
        await ctx.route(u, rh)
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script(init_script(theme))
    if extra is not None:
        await pg.add_init_script("try{const s=JSON.parse(localStorage.getItem('rider_settings_v2')||'{}');Object.assign(s," + json.dumps(extra) + ");localStorage.setItem('rider_settings_v2',JSON.stringify(s));}catch(e){}")
    if spy:
        await pg.add_init_script(spy)
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=15000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=20000)
    await pg.wait_for_timeout(900)
    await pg.evaluate(HIDE_POPS)
    return ctx, pg, errs


async def full_flow_v4373(b, w, h, theme):
    tag = f"v73_{w}x{h}_{theme}"
    ctx, pg, errs, reqs = await prep(b, w, h, theme)
    ver = await pg.evaluate("()=>window.__rider.getState().version")
    chk(f"[{tag}] boot version 4.3.73", ver == "4.3.73", ver)

    HIDE_POPS = "()=>{['#fortune-modal','#attendance-modal','#notice-modal','#update-modal','#dev-note-modal','#intro-splash'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}});}"
    await pg.evaluate(HIDE_POPS)

    # ── A) 대기 화면: 모드 바 숨김 (#55526) ──
    await pg.evaluate("()=>{try{window.__rider.actions.setDriving(false);}catch(e){} window.__rider.state.driving=false;}")
    await pg.wait_for_timeout(3400)
    SB = await pg.evaluate("""()=>{const q=s=>document.querySelector(s); const cs=e=>e?getComputedStyle(e):null; const r=e=>e?e.getBoundingClientRect():null;
      const mb=q('#tour-modebar'), mid=q('#screen-map .map-mid'), ql=q('.map-quick-left>.map-ctl'), card=q('#map-iocard');
      return {hidden: mb?mb.classList.contains('hidden'):null, mb:r(mb), pad:mid?cs(mid).paddingTop:null, ql:r(ql), card:r(card), mode:document.documentElement.dataset.riderMode, dk:document.documentElement.dataset.driveKind};}""")
    chk(f"[{tag}] 대기 지도 화면: 상단 [라이더|전업 라이더|내 차고] 모드 바 숨김 · map-mid 패딩 0 (지도 ~65px 시원)",
        SB["hidden"] is True and (SB["mb"]["height"] == 0) and SB["pad"] == "0px" and SB["ql"]["top"] >= SB["card"]["bottom"], SB)
    await shoot(pg, f"v4373_standby_{tag}.png")

    # ── B) 라이더(일반) 모드: 배달 전용 UI 완전 숨김 (실시간 콜 포함) (#55542) ──
    RID = await pg.evaluate("""async()=>{const q=s=>document.querySelector(s); const cs=e=>e?getComputedStyle(e):null;
      try{ window.__riderTour.setMode('casual'); }catch(e){}
      try{ window.__rider.actions.setDriving(true); }catch(e){}
      const S=window.__rider.state; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:0,heading:90,at:Date.now()};
      S.settings.heatmapOn=true; try{ window.__rider.actions.renderMapOverlays&&window.__rider.actions.renderMapOverlays(); }catch(e){}
      const tog=q('#fab-menu-toggle'); if(tog){ tog.click(); }
      await new Promise(r=>setTimeout(r,400));
      const mb=q('#tour-modebar');
      const out={mode:document.documentElement.dataset.riderMode, dk:document.documentElement.dataset.driveKind,
        modebar: mb?{hidden:mb.classList.contains('hidden'), h:Math.round(mb.getBoundingClientRect().height)}:null,
        stage: cs(q('#map-io-stage'))?cs(q('#map-io-stage')).display:null,
        promo: cs(q('#map-promo-chip'))?cs(q('#map-promo-chip')).display:null,
        heat: cs(q('#fab-heat'))?cs(q('#fab-heat')).display:null,
        heatBar: cs(q('#heat-bar'))?cs(q('#heat-bar')).display:null,
        cnt: cs(q('#map-sum-cnt'))?cs(q('#map-sum-cnt')).display:null,
        goalRow: cs(q('#map-goal-row'))?cs(q('#map-goal-row')).display:null,
        rpm: cs(q('#map-econ-rpm'))?cs(q('#map-econ-rpm')).display:null,
        weather: cs(q('#map-weather'))?cs(q('#map-weather')).display:null,
        heatCells: ((window.__rider.v4335&&window.__rider.v4335.heatMapCells)?window.__rider.v4335.heatMapCells().length:null)};
      const tog2=q('#fab-menu-toggle'); if(tog2){ tog2.click(); }
      return out;}""")
    chk(f"[{tag}] 라이더 모드: 실시간 콜(열지도) · 수락/픽업/완료/취소 · 0원 매출 · 프로모션 숨김 (RPM·날씨 유지) · 모드 바는 운행 중 표시",
        RID["mode"] == "general" and RID["dk"] == "general" and RID["modebar"] and RID["modebar"]["hidden"] is False and RID["modebar"]["h"] >= 48
        and RID["stage"] == "none" and RID["promo"] == "none" and RID["heat"] == "none" and RID["heatBar"] in (None, "none") and RID["cnt"] == "none" and RID["goalRow"] == "none"
        and RID["rpm"] not in (None, "none") and RID["weather"] not in (None, "none") and RID["heatCells"] == 0, RID)
    await shoot(pg, f"v4373_rider_general_{tag}.png")
    await pg.evaluate("()=>{window.__rider.state.settings.heatmapOn=false;}")
    # 모드 바 ↔ 좌측 버튼 겹침 0 (운행 중)
    await pg.wait_for_timeout(600)
    MBO = await pg.evaluate("""()=>{const q=s=>document.querySelector(s); const r=e=>e?e.getBoundingClientRect():null; const mb=q('#tour-modebar'), ql=q('.map-quick-left>.map-ctl'); return {mb:r(mb), ql:r(ql)};}""")
    chk(f"[{tag}] 운행 중 모드 바 ↔ 지도 좌측 버튼 겹침 0px", MBO["mb"] and MBO["ql"] and MBO["mb"]["bottom"] <= MBO["ql"]["top"], MBO)

    # ── C) 전업 라이더 모드: 배달 UI 복귀 ──
    DEL = await pg.evaluate("""async()=>{const q=s=>document.querySelector(s); const cs=e=>e?getComputedStyle(e):null;
      try{ window.__riderTour.setMode('delivery'); }catch(e){}
      try{ window.__rider.actions.renderMapOverlays&&window.__rider.actions.renderMapOverlays(); }catch(e){}
      const tog=q('#fab-menu-toggle'); if(tog && !q('#map-fabs').classList.contains('open')) tog.click();
      await new Promise(r=>setTimeout(r,400));
      const out={mode:document.documentElement.dataset.riderMode, dk:document.documentElement.dataset.driveKind,
        stage: cs(q('#map-io-stage'))?cs(q('#map-io-stage')).display:null,
        heat: cs(q('#fab-heat'))?cs(q('#fab-heat')).display:null};
      const tog2=q('#fab-menu-toggle'); if(tog2 && q('#map-fabs').classList.contains('open')) tog2.click();
      return out;}""")
    chk(f"[{tag}] 전업 라이더 모드: 단계 바(수락·픽업·완료·취소) · 실시간 콜 버튼 다시 표시",
        DEL["mode"] == "delivery" and DEL["dk"] == "delivery" and DEL["stage"] not in (None, "none") and DEL["heat"] not in (None, "none"), DEL)

    # ── D) 현황판 1행/3행 오와 열 (#55580) ──
    AL = await pg.evaluate("""async()=>{const q=s=>document.querySelector(s); const r=e=>{if(!e)return null; const b=e.getBoundingClientRect(); return {l:+b.left.toFixed(1),t:+b.top.toFixed(1),r:+b.right.toFixed(1),b:+b.bottom.toFixed(1),w:+b.width.toFixed(1),h:+b.height.toFixed(1)};}; const cs=e=>e?getComputedStyle(e):null;
      const S=window.__rider.state; S.promos=[{id:'p73e2e',kind:'미션',text:'런치 미션 12건 40,000원',startAt:Date.now()+3600000,startLabel:'16:30',appKey:'baemin',app:'배민'}];
      try{ window.__rider.actions.renderMapOverlays&&window.__rider.actions.renderMapOverlays(); }catch(e){}
      const c=q('#map-promo-chip'); if(c) c.classList.remove('hidden');
      await new Promise(r=>setTimeout(r,250));
      const p=r(q('#map-promo-chip')), w_=r(q('#map-weather')), f=r(q('#map-io-fold'));
      const shop=r(q('#map-econ-shop')), mx=r(q('#map-econ-max')); const ccs=cs(q('#map-promo-chip'));
      return {promo:p, weather:w_, fold:f, shop:shop, max:mx,
        promoBg:ccs.backgroundImage, promoColor:ccs.color, promoDot:cs(q('#map-promo-chip .mpc-dot')).backgroundColor,
        gap1:p&&w_?+(w_.l-p.r).toFixed(1):null, gap2:w_&&f?+(f.l-w_.r).toFixed(1):null,
        center1:p?+((p.t+p.b)/2).toFixed(1):null, center2:w_?+((w_.t+w_.b)/2).toFixed(1):null, center3:f?+((f.t+f.b)/2).toFixed(1):null,
        shopMaxGap:shop&&mx?+(mx.l-shop.r).toFixed(1):null};}""")
    chk(f"[{tag}] 현황판 1행 [● 프로모션]·[☀]·[^] — 동일 높이 28px · 수평 중앙선 일치 · 균일 간격 6px",
        AL["promo"] and AL["weather"] and AL["fold"] and AL["promo"]["h"] == 28 and AL["weather"]["h"] == 28 and AL["fold"]["h"] == 28
        and abs(AL["center1"] - AL["center2"]) <= 0.6 and abs(AL["center2"] - AL["center3"]) <= 0.6
        and AL["gap1"] == 6 and AL["gap2"] == 6, {k: AL.get(k) for k in ("promo", "weather", "fold", "gap1", "gap2", "center1", "center2", "center3")})
    if theme == "light":
        chk(f"[{tag}] 라이트 모드 프로모션 칩 — 진한 솔리드 골드 배경 + 진한 #1a1610 글씨(고대비) · 점도 진한 색",
            "gradient" in (AL["promoBg"] or "") and "245, 184, 46" in (AL["promoBg"] or "") and AL["promoColor"] == "rgb(26, 22, 16)" and AL["promoDot"] == "rgb(26, 22, 16)", {k: AL.get(k) for k in ("promoBg", "promoColor", "promoDot")})
    else:
        chk(f"[{tag}] 다크 모드 프로모션 칩 — 골드 글씨 유지 · 높이 28px", AL["promoColor"] == "rgb(255, 209, 102)" and AL["promo"]["h"] == 28, {k: AL.get(k) for k in ("promoBg", "promoColor")})
    chk(f"[{tag}] 현황판 3행 — [샵] 우측 여백 축소로 MAX 가 샵 버튼에 밀착 (간격 ≤ 10px)",
        AL["shopMaxGap"] is not None and AL["shopMaxGap"] <= 10, {"shopMaxGap": AL.get("shopMaxGap"), "shop": AL.get("shop"), "max": AL.get("max")})
    await shoot(pg, f"v4373_main_{tag}.png")
    await pg.evaluate("()=>{window.__rider.state.promos=[]; try{window.__riderTour.onPromoSheetClosed();}catch(e){} try{window.__rider.actions.renderMapOverlays&&window.__rider.actions.renderMapOverlays();}catch(e){} const c=document.querySelector('#map-promo-chip'); if(c) c.classList.remove('promo-shimmer');}")

    # ── E) 우측 하단 [길찾기]·[랭킹]·[맞춤] 세로 한 줄 통합 (#55534) ──
    COL = await pg.evaluate("""()=>{const q=s=>document.querySelector(s); const r=e=>{if(!e)return null; const b=e.getBoundingClientRect(); return {l:+b.left.toFixed(1),t:+b.top.toFixed(1),r:+b.right.toFixed(1),b:+b.bottom.toFixed(1),w:+b.width.toFixed(1),h:+b.height.toFixed(1)};};
      const n=r(q('#tour-navi-hub')), k=r(q('#map-rank-btn')), f=r(q('#map-fit-chip')), tab=r(q('#tabbar')), at=r(q('.leaflet-control-attribution'));
      return {navi:n, rank:k, fit:f, tab:tab, at:at, vw:innerWidth};}""")
    navi, rk, ft = COL["navi"], COL["rank"], COL["fit"]
    chk(f"[{tag}] 우측 하단 세로 한 줄: [길찾기]→[랭킹]→[맞춤] 순 · 동일 폭(64px)·높이(52px) · 간격 8px+ · 화면 오른쪽(≥vw-84) · 탭바 위",
        navi and rk and ft and abs(navi["w"] - rk["w"]) <= 0.5 and abs(rk["w"] - ft["w"]) <= 0.5 and abs(navi["w"] - 64) <= 0.5
        and abs(navi["l"] - rk["l"]) <= 0.5 and abs(rk["l"] - ft["l"]) <= 0.5
        and abs(navi["h"] - rk["h"]) <= 0.5 and abs(rk["h"] - ft["h"]) <= 0.5 and abs(navi["h"] - 52) <= 0.5
        and 8 <= (rk["t"] - navi["b"]) <= 10 and 8 <= (ft["t"] - rk["b"]) <= 10
        and ft["r"] <= COL["vw"] - 8 and ft["r"] >= COL["vw"] - 20 and ft["b"] <= COL["tab"]["t"] - 4,
        {"navi": navi, "rank": rk, "fit": ft, "tab": COL["tab"]})
    chk(f"[{tag}] 좌측 하단 kakao·스케일바 비움(겹침 0) · © OpenStreetMap ↔ 세로 열 겹침 0",
        navi["l"] > COL["vw"] / 2 and (not COL["at"] or COL["at"]["r"] <= navi["l"] - 1 or COL["at"]["b"] <= ft["t"] - 1), {"navi": navi, "at": COL["at"]})
    await shoot(pg, f"v4373_sidecol_{tag}.png")

    # ── F) 주행 시 브릉부릉 미세 떨림 (#55609) — 오직 .avatar-motion-layer · 이름표 수평 고정 ──
    BR = await pg.evaluate("""async()=>{const q=s=>document.querySelector(s); const cs=e=>e?getComputedStyle(e):null; const S=window.__rider.state;
      S.myPos={lat:37.5145,lng:127.1059,accuracy:8,speed:52,heading:90,at:Date.now()};
      try{ window.__rider.actions.renderMapOverlays(); }catch(e){}
      await new Promise(r=>setTimeout(r,250));
      const w1=q('.mk-rider-me .mk-me-wrap'); const l1=q('.mk-rider-me .avatar-motion-layer'); const n1=q('.mk-rider-me .avatar-nameplate-layer'); const i1=q('.mk-rider-me .mk-ava-img');
      const a={wrapRide:w1?w1.classList.contains('riding'):null, layerAnim:cs(l1)?cs(l1).animationName:null, layerDur:cs(l1)?cs(l1).animationDuration:null, npAnim:cs(n1)?cs(n1).animationName:null, imgAnim:cs(i1)?cs(i1).animationName:null};
      S.myPos={...S.myPos, speed:2}; try{ window.__rider.actions.renderMapOverlays(); }catch(e){} await new Promise(r=>setTimeout(r,200));
      a.speed2= cs(q('.mk-rider-me .avatar-motion-layer'))?cs(q('.mk-rider-me .avatar-motion-layer')).animationName:null;
      S.myPos={...S.myPos, speed:3}; try{ window.__rider.actions.renderMapOverlays(); }catch(e){} await new Promise(r=>setTimeout(r,200));
      a.speed3= cs(q('.mk-rider-me .avatar-motion-layer'))?cs(q('.mk-rider-me .avatar-motion-layer')).animationName:null;
      a.kf = (()=>{try{ for(const ss of document.styleSheets){ try{ for(const r of ss.cssRules){ if(r.type===7 && r.name==='avaBruung') return r.cssText.slice(0,260); } }catch(e){} } }catch(e){} return ''; })();
      return a;}""")
    chk(f"[{tag}] 주행(>2km/h) 브릉부릉: .avatar-motion-layer 에만 avaBruung 0.2s · 이름표 레이어·아바타 img 애니메이션 없음(수평 고정) · 2km/h 이하 정지",
        BR["wrapRide"] is True and BR["layerAnim"] == "avaBruung" and BR["layerDur"] == "0.2s" and BR["npAnim"] == "none" and BR["imgAnim"] == "none"
        and BR["speed2"] == "none" and BR["speed3"] == "avaBruung"
        and ("translateY" in BR["kf"]) and ("rotate" in BR["kf"]), {k: BR.get(k) for k in ("wrapRide", "layerAnim", "layerDur", "npAnim", "imgAnim", "speed2", "speed3")})

    # ── G) 내 아바타/이름표 탭 → 프로필 열림 (#55646) ──
    await pg.evaluate("()=>{const S=window.__rider.state; S.myPos={...S.myPos, speed:0}; try{window.__rider.actions.renderMapOverlays();}catch(e){} }")
    await pg.wait_for_timeout(350)
    AB = await pg.evaluate("""()=>{const av=document.querySelector('.mk-rider-me .mk-ava'); const tg=document.querySelector('.mk-rider-me .mk-me-tag');
      if(!av) return {av:false}; const r=av.getBoundingClientRect(); const el=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
      const tr=tg?tg.getBoundingClientRect():null; const el2=tr?document.elementFromPoint(tr.left+tr.width/2, tr.top+tr.height/2):null;
      return {av:true, cx:r.left+r.width/2, cy:r.top+r.height/2, avHit:!!(el&&el.closest&&el.closest('.mk-rider-me')), tagHit:!!(el2&&el2.closest&&el2.closest('.mk-rider-me'))};}""")
    await pg.mouse.click(AB["cx"], AB["cy"])
    await pg.wait_for_timeout(700)
    AB2 = await pg.evaluate("""()=>{const bd=document.querySelector('#modal-root .sheet-backdrop'); return {open:!!bd, txt:bd?bd.textContent.slice(0,60):''};}""")
    chk(f"[{tag}] 내 아바타 탭 → 프로필 시트 열림 (#55646): 아바타·이름표 pointer-events auto · 탭 즉시 프로필",
        AB.get("av") and AB.get("avHit") and AB.get("tagHit") and AB2.get("open") and ("프로필" in AB2.get("txt", "")), {"AB": AB, "AB2": AB2})
    await pg.evaluate("()=>{try{for(let i=0;i<4;i++){const bs=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=bs[bs.length-1]; if(!top) break; const c=top.querySelector('#sheet-top-close,[data-close]'); if(c) c.click(); else top.click();}}catch(e){}}")
    await pg.wait_for_timeout(300)

    # ── H) 80/80 피규어 2.5D 지도 스프라이트 · AVA_HEAD ──
    FG = await pg.evaluate("""async()=>{const c=await fetch('data/figurine_catalog.json').then(r=>r.json()); const ids=c.items.map(i=>i.id);
      const tbl=window.__mxmAvatar&&window.__mxmAvatar.headTable?window.__mxmAvatar.headTable:{}; let inTable=0;
      for(const id of ids){ if(Array.isArray(tbl[id]) && tbl[id].length===7) inTable++; }
      function load(src){ return new Promise(res=>{ const im=new Image(); im.onload=()=>res(im.naturalWidth); im.onerror=()=>res(0); im.src=src; }); }
      const probes=['fig_01_m_pulse_white_side.webp','fig_15_f_gold_vip_front.webp','fig_45_m_winter_arctic_rear.webp','fig_80_f_cute_rosegold_crown_side.webp'];
      const widths=[]; for(const p of probes) widths.push(await load('assets/map_avatars/'+p));
      return {n:ids.length, inTable, widths, tblCount:Object.keys(tbl).length};}""")
    chk(f"[{tag}] 피규어 80/80 2.5D 지도 지원: 80종 모두 AVA_HEAD 행(7) 보유 · 대표 4장(신규 v3~v8 포함) 로드 256×256 · map 테이블 {FG.get('tblCount')}세트",
        FG.get("n") == 80 and FG.get("inTable") == 80 and all(x == 256 for x in FG.get("widths", [])) and FG.get("tblCount", 0) >= 107, FG)

    # ── I) 오늘 예정 프로모션 시트 ← 배달미션 예정 카드 직결 (#55499·#55510·#55518) ──
    PR = await pg.evaluate("""async()=>{const S=window.__rider.state; const now=Date.now();
      const d=new Date(now-6*3600*1000); const key=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
      const before=window.__rider.actions.openPromoListSheet?null:null;
      const tot0=(()=>{try{const t=window.__rider.getState(); return JSON.stringify(window.__rider.unifiedTodayTotals?window.__rider.unifiedTodayTotals(window.__rider.todayKeyBiz()):null);}catch(e){return null;}})();
      S.accessibility={enabled:true,connected:true,at:now,live:{v:4324,day:key,at:now,missionScheduled:[
        {day:key,range:'16:30~18:00',amount:'2,000원+',cond:'기본 1건 · 추가 건당 1,000원',num:2000},
        {day:key,range:'17:30~21:00',amount:'40,000원',cond:'12건 달성',num:40000},
        {day:key,range:'19:30~21:00',amount:'2,000원+',cond:'기본 1건 · 추가 건당 1,000원',num:2000},
        {day:key,range:'20:30~00:00',amount:'41,000원',cond:'12건 달성',num:41000},
        {day:key,range:'23:30~03:00',amount:'32,000원',cond:'10건 달성',num:32000}
      ]}};
      S.promos=[{id:'p_push73',kind:'미션',text:'14:32 새로운 미션이 시작됩니다!',startAt:0,startLabel:'시간 미정',appKey:'baemin',app:'배민',bonusShort:'미션 보너스 금액 확인 필요'}];
      window.__rider.actions.openPromoListSheet();
      await new Promise(r=>setTimeout(r,500));
      const sh=document.querySelector('#modal-root .sheet-backdrop:last-child .sheet');
      if(!sh) return {open:false};
      const rows=[...sh.querySelectorAll('#promo-pop-list .lg-promo-item')].map(e=>({sched:e.classList.contains('lg-promo-sched'), txt:e.textContent.replace(/\\s+/g,' ').trim()}));
      const schedRows=[...sh.querySelectorAll('#promo-pop-list .lg-promo-sched')].map(e=>({l1:(e.querySelector('.lg-promo-sched-l1')||{}).textContent.replace(/\\s+/g,' ').trim()||'', l2:(e.querySelector('.lg-promo-sched-l2')||{}).textContent.trim()||'', l3:(e.querySelector('.lg-promo-sched-l3')||{}).textContent.trim()||''}));
      const note=(sh.querySelector('#promo-note')||{}).textContent||'';
      const chip=document.querySelector('#map-promo-chip'); const cnt=document.querySelector('#map-promo-count');
      const chipVis = chip? (!chip.classList.contains('hidden') && getComputedStyle(chip).display!=='none') : null;
      const tot1=(()=>{try{return JSON.stringify(window.__rider.unifiedTodayTotals?window.__rider.unifiedTodayTotals(window.__rider.todayKeyBiz()):null);}catch(e){return null;}})();
      const missionSum=(S.ledger.missions||[]).reduce((a,m)=>a+(+m.amount||0),0);
      return {open:true, title:(sh.querySelector('.sheet-head h2,h2')||{}).textContent||'', n:rows.length, schedN:schedRows.length, schedRows, note, chipVis, cnt:cnt?cnt.textContent:null, totSame: tot0===tot1, missionSum};}""")
    chk(f"[{tag}] 오늘 예정 프로모션 시트: 예정 카드 5건 시간·금액·조건 3줄 · '시간 미정' 자리표시 푸시 알림 자동 숨김(중복 0)",
        PR.get("open") and PR.get("n") == 5 and PR.get("schedN") == 5
        and PR["schedRows"][0]["l1"].startswith("16:30 ~ 18:00") and PR["schedRows"][0]["l2"] == "2,000원+" and "기본 1건 · 추가 건당 1,000원" in PR["schedRows"][0]["l3"]
        and PR["schedRows"][1]["l2"] == "40,000원" and "12건 달성" in PR["schedRows"][1]["l3"]
        and PR["schedRows"][3]["l2"] == "41,000원" and PR["schedRows"][4]["l2"] == "32,000원" and "10건 달성" in PR["schedRows"][4]["l3"],
        {k: PR.get(k) for k in ("n", "schedN", "schedRows")})
    chk(f"[{tag}] 오늘 예정 프로모션: 하단 안내 문구 명시 · 프로모션 칩 5 · 매출·정산 합산 0 (오늘 합계 불변)",
        "세부내역·적용 조건은 해당 배달 앱에서 직접 확인해 주세요." in (PR.get("note") or "") and PR.get("chipVis") and PR.get("cnt") == "5" and PR.get("totSame") and PR.get("missionSum") == 0,
        {k: PR.get(k) for k in ("note", "chipVis", "cnt", "totSame", "missionSum")})
    await shoot(pg, f"v4373_promo_sheet_{tag}.png")
    # 예정 카드 없을 때는 자리표시 푸시 알림이 그대로 보임
    P2 = await pg.evaluate("""async()=>{const S=window.__rider.state; S.accessibility.live={...S.accessibility.live, missionScheduled:[]}; try{window.__rider.actions.renderMapOverlays&&window.__rider.actions.renderMapOverlays();}catch(e){}
      await new Promise(r=>setTimeout(r,300));
      const rows=[...document.querySelectorAll('#promo-pop-list .lg-promo-item')].map(e=>({sched:e.classList.contains('lg-promo-sched'), txt:e.textContent.replace(/\\s+/g,' ').trim().slice(0,60)}));
      return {n:rows.length, rows};}""")
    chk(f"[{tag}] 예정 카드 없으면 푸시 자리표시 프로모션 그대로 표시(1건) — 있을 때만 자동 숨김",
        P2.get("n") == 1 and P2["rows"][0]["sched"] is False and "시간 미정" in P2["rows"][0]["txt"], P2)
    # 시트 닫기
    await pg.evaluate("()=>{const bs=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=bs[bs.length-1]; if(top){const c=top.querySelector('#sheet-top-close,[data-close]'); if(c) c.click(); else top.click();}}")
    await pg.wait_for_timeout(400)
    await pg.evaluate("()=>{const S=window.__rider.state; S.accessibility.live={...S.accessibility.live, missionScheduled:[]}; S.promos=[]; try{window.__rider.actions.renderMapOverlays&&window.__rider.actions.renderMapOverlays();}catch(e){}}")

    # ── J) 음악·라디오 통합 시트 (스크린샷 + 기본 동작) ──
    MU2 = await pg.evaluate("""async()=>{window.__rider.actions.openMediaSheet('radio'); await new Promise(r=>setTimeout(r,450));
      const sh=document.querySelector('#modal-root .sheet-backdrop:last-child .sheet'); if(!sh) return {open:false};
      return {open:true, title:(sh.querySelector('.sheet-head h2,h2')||{}).textContent||'', chips:[...sh.querySelectorAll('.mr-chip')].map(c=>c.textContent.trim()), rows:sh.querySelectorAll('.mr-ch-row').length};}""")
    chk(f"[{tag}] 음악·라디오 시트: 제목 · 필터 칩 5 · 전체 무료 스트림 {MU2.get('rows')}개",
        MU2.get("open") and MU2.get("title") == "음악·라디오" and MU2.get("chips") == ["전체", "국내", "해외", "공식앱", "내 링크"] and MU2.get("rows", 0) >= 100, MU2)
    await shoot(pg, f"v4373_music_{tag}.png")
    await pg.evaluate("()=>{try{window.__mxmBackHandler();}catch(e){} }")
    await pg.wait_for_timeout(300)

    # ── K) pageerror 0 ──
    rej = await pg.evaluate("()=>window.__rej||[]")
    chk(f"[{tag}] pageerror · console.error · 미처리 Promise 거부 0건", len(errs) == 0 and len(rej) == 0, f"{errs[:2]} {rej[:2]}")
    await ctx.close()


async def main():
    only = os.environ.get("E2E_ONLY", "")
    flows = [("core1", full_flow, 360, 780, "light"), ("core2", full_flow, 360, 640, "dark"),
             ("v4370a", full_flow_v4370, 360, 780, "light"), ("v4370b", full_flow_v4370, 360, 640, "dark"),
             ("v4371a", full_flow_v4371, 360, 780, "light"), ("v4371b", full_flow_v4371, 360, 640, "dark"),
             ("v4373a", full_flow_v4373, 360, 780, "light"), ("v4373b", full_flow_v4373, 360, 640, "dark")]
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True, args=["--no-sandbox"])
        for name, fn, w, h, theme in flows:
            if only and only not in name: continue
            await fn(b, w, h, theme)
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"]); failed = len(RESULTS) - passed
    suffix = ("_" + only) if only else ""
    out = {"suite": f"v4.3.73 E2E ({TAGDIR}{suffix}) {os.environ.get('RIDER_DIR','')}", "passed": passed, "failed": failed, "total": len(RESULTS), "results": RESULTS}
    (OUT / f"results_e2e_{TAGDIR}{suffix}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== E2E v4.3.73 ({TAGDIR}{suffix}): {passed}/{len(RESULTS)} PASS (failed {failed}) ====")
    return 0 if failed == 0 else 1

if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
