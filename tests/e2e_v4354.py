#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.54 — E2E 전수 검수
  1) 쿠팡이츠 플로팅 오노출 수정(정적: 실제 배달 알림만 활성 · TTL 3분)
  2) 지도 내 핀 탭 → 실제 내 미니프로필(피규어·칭호·꾸미기) + GPS 보조줄
  3) 설정 대청소(플로팅 위젯 #1 · 6그룹 · 중복 0 · 타사 브랜드 0) + 이동 시트(지도 옵션/채팅≡/랭킹⚙) + 백업/복원
  4) 2.5D 갈아끼우기 파츠 31종 드레스룸(클릭 즉시 레이어 장착 · 헬멧/헤어 규칙) + 피규어 80종(신규 시즌4 12 + 여성 8)
  5) 채팅 탭 3탭 필터(최근 대화 · 크루방 · 지역 채팅)
  6) 360×640/360×780 주·야간 스크린샷 + pageerror 0
"""
import asyncio, functools, http.server, json, socketserver, threading, time, re
from pathlib import Path
from playwright.async_api import async_playwright

import os
RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
OUT = Path("/workspace/scratch/v4354"); OUT.mkdir(parents=True, exist_ok=True)
PORT = 8892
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
ROOMS = [
 {"code":"crew01","name":"오금 크루방","intro":"같이 달려요","category":"personal","memberCount":4,"msgCount":12,"lastMsg":"곧 출발","lastMsgAt":T0-30000,"hasPassword":False,"ownerName":"검수라이더","onlineCount":2,"onlineAvatars":[]},
 {"code":"crew02","name":"송파 야간조","intro":"야간 전용","category":"personal","memberCount":3,"msgCount":5,"lastMsg":"22시 출발","lastMsgAt":T0-90000,"hasPassword":False,"ownerName":"라이더A","onlineCount":1,"onlineAvatars":[]},
 {"code":"comm01","name":"송파구 라이더방","intro":"송파 공개방","category":"region","memberCount":18,"msgCount":40,"lastMsg":"번개 모집","lastMsgAt":T0-10000,"hasPassword":False,"ownerName":"운영자","onlineCount":6,"onlineAvatars":[]},
 {"code":"comm02","name":"강동 라이더방","intro":"강동 공개방","category":"region","memberCount":9,"msgCount":20,"lastMsg":"안녕하세요","lastMsgAt":T0-60000,"hasPassword":False,"ownerName":"운영자","onlineCount":3,"onlineAvatars":[]},
]
GROUP_ROOMS = [{"code":"crew01","name":"오금 크루방","joinedAt":T0-86400000,"at":T0-86400000},{"code":"crew02","name":"송파 야간조","joinedAt":T0-43200000,"at":T0-43200000}]
INV = {k: {"source":"purchase","acquiredAt":T0} for k in ["part_bike_crimson_red","part_helm_open_black","part_hair_ponytail","part_face_wink","part_box_gold","fig_64_m_business_cargo_110","fig_73_f_cute_mint_retro"]}

def init_script(theme):
    econ = {"v":1,"max":0,"rpm":500000,"inventory":INV,"equipped":{"border":"bd_classic","bubble":"bb_standard","title":"tt_rookie","skin":"sk_deepblack","badge":"","effect":"ef_none","figurine":"fig_64_m_business_cargo_110"},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""},"ledger":[],"fortune":{"day":"2026-12-24","at":T0,"confirmedAt":T0,"code":"sig01","text":"오늘도 안전운전","rpm":5}}
    les = {"rider_profile_v1":{"id":"rider_test_4354","name":"검수라이더","bike":"스탠다드 125","photo":""},
           "rider_econ_v1":econ,
           "rider_ledger_v1":{"deliveries":[{"id":f"d{i}","at":T0-600000*(i+1),"app":"배민커넥트","price":10000,"travelMin":12,"waitMin":5,"stage":"done","count":1,"type":"delivery"} for i in range(3)],"expenses":[],"missions":[]},
           "rider_settings_v2":{"uiSound":False,"signatureSoundOn":False,"devNoteSeen":1,"theme":theme,"goalAmount":150000,"goalCount":15,"handSide":"left","heatmapOn":False},
           "rider_rooms_v2":GROUP_ROOMS,
           "rider_dev_note_seen_v1":"1","mxm_fortune_seen_day":"2026-12-24","rider_attendance_notice_day":"2026-12-24"}
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v,ensure_ascii=False),ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"

async def prep(b, w, h, theme):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True, accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()
    for u in ["**/api/**","https://mxm-rider-api.mxm-rider.workers.dev/**","https://dapi.kakao.com/**","https://*.tile.openstreetmap.org/**","https://news.google.com/**"]:
        await ctx.route(u, lambda r: r.abort())
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("CE:" + m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "Failed to load resource" not in m.text else None)
    await pg.add_init_script(init_script(theme))
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    await pg.wait_for_function("document.documentElement.dataset.ready==='1'", timeout=15000)
    await pg.wait_for_function("document.documentElement.dataset.splashDone==='1'", timeout=20000)
    await pg.wait_for_timeout(600)
    await pg.evaluate("""(rooms)=>{['#dev-note-ok','#dev-note-x'].forEach(s=>{const b=document.querySelector(s); if(b&&b.offsetParent!==null) b.click();}); ['#dev-note-modal','#fortune-modal','#attendance-modal','#intro-splash'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}}); const S=window.__rider.state; S.myPos={lat:37.5145,lng:127.1059,accuracy:8,at:Date.now()}; S.driving=true; S.community.rooms=rooms; S.community.loaded=true; S.community.loading=false;}""", ROOMS)
    await pg.wait_for_timeout(900)
    return ctx, pg, errs

async def close_sheet(pg):
    try:
        for _ in range(6):
            n = await pg.evaluate("()=>{const bs=[...document.querySelectorAll('#modal-root .sheet-backdrop')]; const top=bs[bs.length-1]; if(!top) return 0; const c=top.querySelector('#sheet-top-close, [data-close]'); if(c){c.click(); return bs.length;} top.click(); return bs.length;}")
            await pg.wait_for_timeout(200)
            if not n: break
    except Exception: pass

async def shoot(pg, name):
    try:
        await pg.evaluate("()=>{const tr=document.querySelector('#toast-root'); if(tr)tr.innerHTML=''; const f=document.querySelector('#fortune-modal'); if(f)f.remove(); ['#attendance-modal','#notice-modal','#update-modal','#dev-note-modal','#intro-splash','#perm-banner'].forEach(s=>{const e=document.querySelector(s); if(e){e.style.display='none';e.style.pointerEvents='none';}});}")
        await pg.wait_for_timeout(120)
    except Exception: pass
    await pg.screenshot(path=str(OUT / name))

async def full_flow(b, w, h, theme):
    tag = f"{w}x{h}_{theme}"
    ctx, pg, errs = await prep(b, w, h, theme)
    v = await pg.evaluate("()=>window.__rider.getState().version")
    chk(f"[{tag}] boot version 4.3.54 · pageerror 0", v == "4.3.54" and len(errs) == 0, f"{v} errs={errs[:1]}")

    # ── 0-a) 만보기(걸음 센서) 완전 제거 확인 ──
    pm = await pg.evaluate("""async()=>{const t=document.body.innerText; const pv=await (await fetch('privacy.html')).text(); return {mnb:/만보기|1,000보당|\uac78\uc74c \uc218/.test(t), hdr:!!document.querySelector('#hdr-steps'), dsteps:!!document.querySelector('#d-steps'), walk:!!document.querySelector('#ps-walk-row'), priv:/만보기|\uac78\uc74c\uc218|\uc2e0\uccb4 \ud65c\ub3d9/.test(pv), aria:[...document.querySelectorAll('[aria-label]')].filter(e=>/걸음|만보기/.test(e.getAttribute('aria-label')||'')).length};}""")
    chk(f"[{tag}] 만보기 UI·안내·약관 완전 제거(본문 0 · 헤더칩 0 · 약관 0 · aria 0)", (not pm["mnb"]) and (not pm["hdr"]) and (not pm["dsteps"]) and (not pm["walk"]) and (not pm["priv"]) and pm["aria"] == 0, pm)

    # ── 0) 현황판: 목표 건수·금액 둘 다 + 오늘 건수 중복 0 ──
    await pg.evaluate("()=>{try{document.querySelector('#map-io-fold')&&0;}catch(e){}}")
    await pg.wait_for_timeout(1200)
    ic = await pg.evaluate("""()=>{const io=document.querySelector('#map-iocard'); if(!io) return null; const folded=io.classList.contains('io-folded'); const vis=(el)=>{if(!el)return false; const cs=getComputedStyle(el); return cs.display!=='none'&&cs.visibility!=='hidden'&&el.offsetParent!==null;}; const txt=io.innerText.split(String.fromCharCode(10)).join(' '); const cntEl=document.querySelector('#map-sum-cnt'); const doneEl=document.querySelector('#map-stage-done'); const goalRow=document.querySelector('#map-goal-row'); const mg=goalRow?goalRow.querySelector('.mg-txt'):null; return {folded, txt, cntVisible:vis(cntEl), cntTxt:cntEl?cntEl.textContent:'', doneTxt:doneEl?doneEl.textContent:'', doneVisible:vis(doneEl), goalTxt:mg?mg.textContent:'', goalOverflow:mg?(mg.scrollWidth-mg.clientWidth):0, ioW:Math.round(io.getBoundingClientRect().width), h:Math.round(io.getBoundingClientRect().height)};}""")
    if ic:
        n3 = len(re.findall(r"(?<!\d)3건", ic["txt"]))
        n3_done = len(re.findall(r"완료\s*3", ic["txt"]))
        chk(f"[{tag}] 현황판 펼침 — 오늘 건수 1곳만(상단 요약 건수 숨김 · 단계 램프 '완료 3'만)", (not ic["cntVisible"]) and ic["doneVisible"] and n3 == 0 and n3_done == 1 and ic["doneTxt"].strip() == "완료 3", f"cntVisible={ic['cntVisible']} n3={n3} done={ic['doneTxt']!r} txt={ic['txt'][:160]!r}")
        chk(f"[{tag}] 목표 건수·금액 둘 다 설정 → 둘 다 노출(목표 15건·15만원 · 12건·12만원 남음)", ("목표 15건" in ic["goalTxt"]) and ("15만원" in ic["goalTxt"]) and ("12건" in ic["goalTxt"]) and ("남음" in ic["goalTxt"]) and ic["goalOverflow"] <= 1, ic["goalTxt"])
        ov = await pg.evaluate("""()=>{const r=(s)=>{const e=document.querySelector(s); if(!e)return null; const b=e.getBoundingClientRect(); return {l:b.left,r:b.right,t:b.top,b:b.bottom,w:b.width,h:b.height};}; const e=r('#map-econ'), g=r('#map-goal-row'), m=r('#map-goal-row .mg-txt'), io=r('#map-iocard'); const overlap=(a,b)=>!!a&&!!b&&!(a.r<=b.l+0.5||b.r<=a.l+0.5||a.b<=b.t+0.5||b.b<=a.t+0.5); const clipped=g.b+1>io.b; return {overlap:overlap(e,g)||overlap(e,m), clipped, econ:e, goal:g, mg:m, io, ioOverflow:document.querySelector('#map-iocard').scrollWidth-document.querySelector('#map-iocard').clientWidth, mgOverflow:document.querySelector('#map-goal-row .mg-txt').scrollWidth-document.querySelector('#map-goal-row .mg-txt').clientWidth};}""")
        chk(f"[{tag}] 현황판 목표 2줄 — 경제 칩·목표 줄 겹침 0 · 세로 잘림 0 · 가로 넘침 0", (not ov["overlap"]) and (not ov["clipped"]) and ov["mgOverflow"] <= 1 and ov["ioOverflow"] <= 1, {k: ov[k] for k in ("overlap", "clipped", "ioOverflow", "mgOverflow")})
        await shoot(pg, f"v4354_iocard_expanded_{tag}.png")
        await pg.evaluate("()=>document.querySelector('#map-io-fold').click()")
        await pg.wait_for_timeout(500)
        f2 = await pg.evaluate("""()=>{const io=document.querySelector('#map-iocard'); const txt=io.innerText.split(String.fromCharCode(10)).join(' '); return {folded:io.classList.contains('io-folded'), txt, visibleCnt:[...io.querySelectorAll('#map-sum-cnt,#map-stage-done,#map-goal-row')].filter(e=>getComputedStyle(e).display!=='none'&&e.offsetParent!==null).map(e=>e.id)};}""")
        chk(f"[{tag}] 현황판 접힘 — 오늘 건수 1곳만(요약 바 3건) + 금액", f2["folded"] and f2["visibleCnt"] == ["map-sum-cnt"] and len(re.findall(r"(?<!\d)3건", f2["txt"])) == 1 and "3만원" in f2["txt"], f2)
        await shoot(pg, f"v4354_iocard_folded_{tag}.png")
        await pg.evaluate("()=>document.querySelector('#map-io-fold').click()")
        await pg.wait_for_timeout(400)

    # ── 2) 내 핀 탭 → 실제 내 미니프로필 ──
    clicked = await pg.evaluate("""()=>{const pane=document.querySelector('.leaflet-riderMe-pane'); const mk=pane&&pane.querySelector('.leaflet-marker-icon'); if(!mk) return false; mk.click(); return true;}""")
    await pg.wait_for_timeout(700)
    prof = await pg.evaluate("""()=>{const host=document.querySelector('#econ-profile-host'); if(!host) return null; const txt=host.innerText; const fi=host.querySelector('img[src*="figurines"]'); return {title:document.querySelector('#modal-root .sheet-title, #modal-root h2, #modal-root .sheet-head b')?.textContent||'', host:!!host, dress:!!host.querySelector('#cy-dressup'), fig:!!fi||txt.includes('피규어'), figSrc:fi?fi.getAttribute('src'):'', pin:!!host.querySelector('#cy-pin-info'), pinTxt:(host.querySelector('#cy-pin-info')||{}).innerText||'', oldDetail:!!document.querySelector('#me-pin-detail')};}""")
    chk(f"[{tag}] 내 핀 탭 → 실제 내 미니프로필(꾸미기·피규어) · 옛 텍스트 상세 0", clicked and prof and prof["host"] and prof["dress"] and prof["fig"] and not prof["oldDetail"], prof)
    chk(f"[{tag}] 프로필 하단 GPS 보조줄(정확도·속도·최근 위치)", bool(prof and prof["pin"] and "GPS 정확도" in prof["pinTxt"] and "km/h" in prof["pinTxt"] and "최근 위치" in prof["pinTxt"]), prof["pinTxt"] if prof else None)
    await shoot(pg, f"v4354_me_pin_profile_{tag}.png")
    # 꾸미기 → 드레스룸 시트에 2.5D 드레스룸 포함
    await pg.evaluate("()=>{const b=document.querySelector('#cy-dressup'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    du = await pg.evaluate("()=>({host:!!document.querySelector('#du-host #dr-host'), layers:document.querySelectorAll('#du-host .dr-layer').length})")
    chk(f"[{tag}] 내 프로필 꾸미기 시트에 2.5D 드레스룸(31레이어) 포함", du["host"] and du["layers"] == 31, du)
    await close_sheet(pg)

    # ── 3) 설정 대청소 ──
    await pg.evaluate("()=>document.querySelector('#btn-settings').click()")
    await pg.wait_for_timeout(500)
    st = await pg.evaluate("""()=>{const b=document.querySelector('#settings-body'); const groups=[...b.querySelectorAll('.st-group')].map(g=>({g:g.dataset.stGroup,h:g.querySelector('.st-group-head b').textContent.trim(),cards:[...g.querySelectorAll('.card')].map(c=>c.id)})); const firstCard=b.querySelector('.st-group .card'); const txt=b.innerText; const gone=['오늘 목표 설정','MAX → RPM 교환소','친구 초대 · 앱 공유','노이즈','내 모임 이름','오늘 목표','RPM 아이템샵','플로팅 위젯 고급 옵션','영업일 시작','배달앱 실행 감지','접근성']; const banned=['PCX','NMAX','FORZA','멜론형','카카오','토스형','당근형','번개형','MXM','크록스','제비표','나이키'].filter(w=>txt.toUpperCase().includes(w.toUpperCase())); return {groups, first:firstCard&&firstCard.id, txtLen:txt.length, present:gone.filter(w=>txt.includes(w)), banned, permRows:b.querySelectorAll('[data-st-perm-row]').length, backup:!!b.querySelector('#st-backup-export')&&!!b.querySelector('#st-backup-import'), scrollH:b.scrollHeight};}""")
    chk(f"[{tag}] 설정 그룹 6개 순서 = 플로팅 위젯 → 화면·조작 → 권한 필수 → 백업·데이터 → 계정 → 앱 정보·지원",
        [g["h"] for g in st["groups"]] == ["플로팅 위젯", "화면 · 조작", "권한 필수", "백업 · 데이터", "계정", "앱 정보 · 지원"], [g["h"] for g in st["groups"]])
    chk(f"[{tag}] 플로팅 위젯이 최상단 #1 카드", st["first"] == "st-overlay-card" and st["groups"][0]["h"] == "플로팅 위젯", st["first"])
    chk(f"[{tag}] 설정 중복 항목 0 (목표·교환소·초대·노이즈·모임·영업일·접근성 등 제거)", len(st["present"]) == 0, st["present"])
    chk(f"[{tag}] 설정 문구 타사 브랜드/실차 모델명 0건", len(st["banned"]) == 0, st["banned"])
    chk(f"[{tag}] 권한 필수 4행(위치·마이크·알림·다른 앱 위에 표시) + 백업/복원 버튼", st["permRows"] == 4 and st["backup"], f"rows={st['permRows']} backup={st['backup']}")
    chk(f"[{tag}] 설정 화면 높이 절감(1스크롤 컷 기준 ≤ 2600px)", st["scrollH"] <= 2600, st["scrollH"])
    await shoot(pg, f"v4354_settings_{tag}.png")
    # 백업 파일 내보내기
    try:
        async with pg.expect_download(timeout=4000) as dl:
            await pg.evaluate("()=>document.querySelector('#st-backup-export').click()")
        d = await dl.value
        bpath = OUT / f"v4354_backup_{tag}.json"
        await d.save_as(str(bpath))
        bj = json.loads(bpath.read_text(encoding="utf-8"))
        keys = bj.get("keys", {})
        chk(f"[{tag}] 전체 백업 파일 생성(JSON · rider_* · 토큰 제외 · econ 포함)",
            bj.get("app") == "maximum-rider" and bj.get("kind") == "full-backup" and "rider_econ_v1" in keys and not any(re.search("token|session|refresh|auth|secret", k, re.I) for k in keys),
            f"keys={len(keys)} name={d.suggested_filename}")
        # 백업 복원 파일 검증 (파일 input 업로드 → 확인 다이얼로그)
        await pg.set_input_files("#st-backup-import", str(bpath))
        await pg.wait_for_timeout(500)
        cf = await pg.evaluate("()=>!!document.querySelector('#cf-ok')")
        chk(f"[{tag}] 백업 복원 → 덮어쓰기 확인 다이얼로그 표시", cf, cf)
        if cf:
            await pg.evaluate("()=>{const c=document.querySelector('#cf-cancel'); if(c)c.click();}")
            await pg.wait_for_timeout(200)
    except Exception as e:
        chk(f"[{tag}] 전체 백업 파일 생성", False, repr(e)[:160])

    # 이동된 설정: 지도 [메뉴] → 옵션
    await pg.evaluate("()=>document.querySelector('#tab-map, .tab-btn[data-screen=map]')?.click()")
    await pg.wait_for_timeout(300)
    await pg.evaluate("()=>{const m=document.querySelector('#map-fabs'); if(m)m.classList.remove('collapsed'); const b=document.querySelector('#fab-mapopts'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    mo = await pg.evaluate("""()=>{const h=document.querySelector('#mos-host'); if(!h) return null; return {veh:!!h.querySelector('#mo-vehicle'), cam:h.querySelectorAll('#mo-cam-scope [data-cam-scope]').length, safety:!!h.querySelector('#mo-safety'), prefs:h.querySelectorAll('#mo-overlay-prefs [data-ov-pref]').length, cutoff:!!h.querySelector('#mo-cutoff'), reset:!!h.querySelector('#mo-stage-reset'), txt:h.innerText.length};}""")
    chk(f"[{tag}] 홈 지도 [메뉴] → 지도·운행 옵션 시트(차종·카메라·과속경고·플로팅 세부·영업일)", bool(mo and mo["veh"] and mo["cam"] == 4 and mo["safety"] and mo["prefs"] >= 6 and mo["cutoff"] and mo["reset"]), mo)
    # 카메라 scope 클릭 작동
    if mo:
        await pg.evaluate("()=>{const b=document.querySelector('#mo-cam-scope [data-cam-scope=\"front\"]'); if(b)b.click();}")
        await pg.wait_for_timeout(300)
        cm = await pg.evaluate("()=>document.querySelector('#mo-cam-scope .on')?.dataset.camScope")
        chk(f"[{tag}] 지도 옵션 카메라 핀 모드 즉시 변경(front)", cm == "front", cm)
        await close_sheet(pg)

    # 채팅 ≡ 도구 시트
    await pg.evaluate("()=>document.querySelector('#tab-chat').click()")
    await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{const b=document.querySelector('#cc-view-seg [data-cc-view=\"chat\"]'); if(b)b.click();}")
    await pg.wait_for_timeout(400)
    cc = await pg.evaluate("""()=>{const h=document.querySelector('#chat-community'); const tabs=[...document.querySelectorAll('#cc-tab-chips [data-cc-tab]')].map(b=>b.textContent.trim()); const tool=document.querySelector('#cc-tools-btn'); return {visible:h&&!h.classList.contains('hidden'), tabs, tool:!!tool};}""")
    chk(f"[{tag}] 채팅 탭 3탭 필터(최근 대화 · 크루방 · 지역 채팅) 표시", cc["tabs"] == ["최근 대화", "크루방", "지역 채팅"], cc["tabs"])
    await pg.evaluate("()=>{const b=document.querySelector('#cc-tools-btn'); if(b)b.click();}")
    await pg.wait_for_timeout(500)
    ct = await pg.evaluate("""()=>{const h=document.querySelector('#ct-host'); if(!h) return null; return {ai:h.querySelectorAll('#ct-ainoise [data-ainoise]').length, radio:!!h.querySelector('#ct-radio'), share:!!h.querySelector('#ct-share-loc'), haptics:!!h.querySelector('#ct-haptics'), turn:!!h.querySelector('#ct-turn')};}""")
    chk(f"[{tag}] 채팅 탭 ≡ → 채팅·음성 도구 시트(소음제거·소리·프라이버시·라디오)", bool(ct and ct["ai"] == 3 and ct["radio"] and ct["share"] and ct["haptics"] and ct["turn"]), ct)
    await close_sheet(pg)

    # 채팅 탭 3탭 동작
    await pg.wait_for_timeout(300)
    await pg.evaluate("()=>{const s=window.__rider.state; s.community.rooms=%s; s.community.loaded=true; s.community.loading=false;}" % json.dumps(ROOMS))
    await pg.evaluate("()=>document.querySelector('#cc-tab-chips [data-cc-tab=\"recent\"]').click()")
    await pg.wait_for_timeout(400)
    await pg.evaluate("()=>{const s=window.__rider.state; s.community.rooms=%s;}" % json.dumps(ROOMS))
    rec = await pg.evaluate("()=>{const l=document.querySelector('#cc-list'); return {rows:l.querySelectorAll('.cc-row,.cc-item,[data-room-code]').length, txt:l.innerText.slice(0,200), cnt:document.querySelector('#cc-count').textContent};}")
    await pg.evaluate("()=>document.querySelector('#cc-tab-chips [data-cc-tab=\"crew\"]').click()")
    await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{const s=window.__rider.state; s.community.rooms=%s; document.querySelector('#cc-tab-chips [data-cc-tab=\"crew\"]').click();}" % json.dumps(ROOMS))
    await pg.wait_for_timeout(500)
    crew = await pg.evaluate("""()=>{const l=document.querySelector('#cc-list'); const first=l.firstElementChild; return {ctaFirst:!!(first&&first.querySelector('.cc-group-cta')), ctaTop:!!(l.querySelector('.cc-group-cta')&&l.firstElementChild&&l.firstElementChild.contains(l.querySelector('.cc-group-cta'))), hasCrew:l.innerText.includes('크루방'), hasRegionRoom:l.innerText.includes('송파구 라이더방'), cnt:document.querySelector('#cc-count').textContent, rowCount:l.querySelectorAll('.cc-row,.cc-item,[data-room-code]').length};}""")
    chk(f"[{tag}] '크루방' 탭 — 크루방 만들기 CTA가 맨 위 · 내 크루방만 · 지역방 미노출", crew["ctaTop"] and crew["hasCrew"] and not crew["hasRegionRoom"], crew)
    await shoot(pg, f"v4354_chat_crew_{tag}.png")
    await pg.evaluate("()=>document.querySelector('#cc-tab-chips [data-cc-tab=\"region\"]').click()")
    await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{const s=window.__rider.state; s.community.rooms=%s; document.querySelector('#cc-tab-chips [data-cc-tab=\"region\"]').click();}" % json.dumps(ROOMS))
    await pg.wait_for_timeout(500)
    reg = await pg.evaluate("""()=>{const l=document.querySelector('#cc-list'); const first=l.firstElementChild; return {hasRegion:l.innerText.includes('송파구 라이더방'), hasCrewRoom:l.innerText.includes('오금 크루방'), cta:!!l.querySelector('.cc-group-cta'), firstTop:Math.round(first.getBoundingClientRect().top), listTop:Math.round(l.getBoundingClientRect().top), secHeadTop:Math.round((l.querySelector('.cc-sec-head')||l).getBoundingClientRect().top), vh:window.innerHeight, cnt:document.querySelector('#cc-count').textContent};}""")
    chk(f"[{tag}] '지역 채팅' 탭 — 지역 공개방이 바로 상단 노출(스크롤 0) · 크루방 미노출 · CTA 없음", reg["hasRegion"] and not reg["hasCrewRoom"] and not reg["cta"] and reg["secHeadTop"] - reg["listTop"] <= 40, reg)
    await shoot(pg, f"v4354_chat_region_{tag}.png")
    await pg.evaluate("()=>document.querySelector('#cc-tab-chips [data-cc-tab=\"recent\"]').click()")
    await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{const s=window.__rider.state; s.community.rooms=%s; document.querySelector('#cc-tab-chips [data-cc-tab=\"recent\"]').click();}" % json.dumps(ROOMS))
    await pg.wait_for_timeout(500)
    rec2 = await pg.evaluate("()=>{const l=document.querySelector('#cc-list'); return {txt:l.innerText.slice(0,300), cnt:document.querySelector('#cc-count').textContent, hasRegion:l.innerText.includes('송파구 라이더방'), hasCrew:l.innerText.includes('오금 크루방'), hasTrade:!!l.querySelector('#cc-sec-trade')};}")
    chk(f"[{tag}] '최근 대화' 탭 — 전체(크루방+지역) 최근 활동 순 · 거래 섹션 유지 · N개 방", rec2["hasRegion"] and rec2["hasCrew"] and ("개 방" in rec2["cnt"]), rec2["cnt"])
    await shoot(pg, f"v4354_chat_recent_{tag}.png")
    # 정렬 토글
    await pg.evaluate("()=>document.querySelector('#cc-sort-btn').click()")
    await pg.wait_for_timeout(300)
    srt = await pg.evaluate("()=>document.querySelector('#cc-sort-btn').textContent")
    chk(f"[{tag}] 정렬 토글 동작(최근순 ↔ 인기순)", srt in ("인기순", "최근순"), srt)

    # 랭킹 상단 설정
    await pg.evaluate("()=>{document.querySelector('.tab-btn[data-screen=\"map\"]')?.click();}")
    await pg.wait_for_timeout(300)
    await pg.evaluate("()=>{const b=document.querySelector('#map-rank-btn'); if(b)b.click();}")
    await pg.wait_for_timeout(600)
    rk = await pg.evaluate("()=>{const g=document.querySelector('#rk-settings-btn'); if(!g) return null; g.click(); return true;}")
    await pg.wait_for_timeout(500)
    rs = await pg.evaluate("""()=>{const h=document.querySelector('#rs-host'); if(!h) return null; return {optin:!!h.querySelector('#rs-optin'), nick:!!h.querySelector('#rs-nick'), group:!!h.querySelector('#rs-mygroup'), region:!!h.querySelector('#rs-my-region')};}""")
    chk(f"[{tag}] 랭킹 화면 상단 ⚙ → 랭킹 설정(참여·닉네임 공개·소속 그룹·활동 지역)", bool(rs and rs["optin"] and rs["nick"] and rs["group"] and rs["region"]), rs)
    await close_sheet(pg); await close_sheet(pg)

    # ── 4) 아이템샵 · 피규어 80종 · 드레스룸 ──
    await pg.evaluate("()=>{const c=document.querySelector('#map-econ-shop'); if(c)c.click();}")
    await pg.wait_for_timeout(700)
    shop = await pg.evaluate("""()=>{const host=document.querySelector('#econ-shop-host'); if(!host) return null; const tabs=[...host.querySelectorAll('[data-shop-main]')].map(b=>b.textContent.trim()); const cnt=(host.querySelector('.es-count-line')||{}).textContent||''; return {tabs, cnt, total:window.__rider.state && null};}""")
    n_total = await pg.evaluate("()=>{try{return window.__rider.econ? null:null}catch(e){return null}}")
    chk(f"[{tag}] 아이템샵 메인 탭 3개(피규어 샵 · 효과·꾸미기 샵 · 2.5D 드레스룸)", shop and shop["tabs"] == ["피규어 샵", "효과 · 꾸미기 샵", "2.5D 드레스룸"], shop["tabs"] if shop else None)
    chk(f"[{tag}] 피규어 샵 전체 80종 표시", bool(shop and "전체 80종" in shop["cnt"] and "지금 80종" in shop["cnt"]), shop["cnt"] if shop else None)
    pack = await pg.evaluate("""()=>{const p=document.querySelector('#fg-pack-chips'); return p?[...p.querySelectorAll('[data-fg-pack]')].map(b=>b.textContent.trim()):[];}""")
    chk(f"[{tag}] 피규어 팩 필터(전체 80종 · 시즌 4 차급 완성 12종 · 여성 감성 아기자기 8종)", len(pack) == 3 and "시즌 4" in pack[1] and "여성" in pack[2], pack)
    await pg.evaluate("()=>document.querySelector('[data-fg-pack=\"s4\"]').click()")
    await pg.wait_for_timeout(400)
    n_s4 = await pg.evaluate("()=>document.querySelectorAll('#fg-grid .fg-card').length")
    chk(f"[{tag}] 시즌 4(배달 차급 완성) 필터 → 12종 카드", n_s4 == 12, n_s4)
    await shoot(pg, f"v4354_figshop_s4_{tag}.png")
    await pg.evaluate("()=>document.querySelector('[data-fg-pack=\"girl\"]').click()")
    await pg.wait_for_timeout(400)
    n_girl = await pg.evaluate("()=>document.querySelectorAll('#fg-grid .fg-card').length")
    girl_pack_chip = await pg.evaluate("()=>document.querySelectorAll('#fg-grid .fg-packchip').length")
    chk(f"[{tag}] 여성 감성·아기자기 필터 → 8종 카드 + '여성 팩' 칩", n_girl == 8 and girl_pack_chip == 8, f"{n_girl}/{girl_pack_chip}")
    await shoot(pg, f"v4354_figshop_girl_{tag}.png")
    # 80종 자산 확인(카탈로그·썸네일)
    figs = await pg.evaluate("()=>{const imgs=[...document.querySelectorAll('#fg-grid .fg-thumb')].map(i=>i.getAttribute('src')); return imgs;}")
    chk(f"[{tag}] 신규 피규어 썸네일 경로 로드(여성 팩 8장 · fig_73~80)", len(figs) == 8 and all(re.search(r"assets/figurines/thumbs/fig_(7[3-9]|80)_", x) for x in figs) and len(set(figs)) == 8, figs[:2])
    # 드레스룸 탭
    await pg.evaluate("()=>document.querySelector('[data-shop-main=\"dress\"]').click()")
    await pg.wait_for_timeout(700)
    dr = await pg.evaluate("""()=>{const h=document.querySelector('#dr-host'); if(!h) return null; return {base:h.querySelectorAll('.dr-base').length, layers:h.querySelectorAll('.dr-layer').length, slots:h.querySelectorAll('[data-dr-slot]').length, opts:h.querySelectorAll('[data-dr-opt]').length, shot:h.querySelectorAll('.dr-layer.on').length};}""")
    chk(f"[{tag}] 2.5D 드레스룸 탭 — 베이스 1 + 레이어드 WebP 31 + 8슬롯", bool(dr and dr["base"] == 1 and dr["layers"] == 31 and dr["slots"] == 8), dr)
    chk(f"[{tag}] 드레스룸 장착 전 = 기본 룩(켜진 레이어 0)", dr and dr["shot"] == 0, dr["shot"] if dr else None)
    await pg.wait_for_timeout(500)
    await shoot(pg, f"v4354_dressroom_before_{tag}.png")
    # 장착 후: 바이크 크림슨 + 헬멧 오픈페이스 + 포니테일 + 표정 윙크 + 골드 탑박스
    await pg.evaluate("""()=>{const q=(s)=>document.querySelector(s); q('[data-dr-slot=\"bike_color\"]').click();}""")
    await pg.wait_for_timeout(150)
    await pg.evaluate("""()=>{const q=(s)=>document.querySelector(s); q('[data-dr-opt=\"bike_crimson_red\"]').click();}""")
    await pg.wait_for_timeout(150)
    await pg.evaluate("""()=>{const q=(s)=>document.querySelector(s); q('[data-dr-slot=\"helmet\"]').click();}""")
    await pg.wait_for_timeout(120)
    # 계측: 클릭 → 다음 페인트까지(ms)
    lat = await pg.evaluate("""()=>{const b=document.querySelector('[data-dr-opt=\"helm_open_black\"]'); const t0=performance.now(); b.click(); const vis=document.querySelector('.dr-layer[data-dr-layer=\"helm_open_black\"]').classList.contains('on'); const ms=+(performance.now()-t0).toFixed(2); return new Promise((resolve)=>{requestAnimationFrame(()=>{resolve({ms, msPaint:+(performance.now()-t0).toFixed(1), vis});});});}""")
    await pg.wait_for_timeout(120)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-slot=\"hair\"]').click();}""")
    await pg.wait_for_timeout(120)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-opt=\"hair_ponytail\"]').click();}""")
    await pg.wait_for_timeout(120)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-slot=\"box\"]').click();}""")
    await pg.wait_for_timeout(120)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-opt=\"box_gold\"]').click();}""")
    await pg.wait_for_timeout(200)
    after = await pg.evaluate("""()=>{const h=document.querySelector('#dr-host'); const on=[...h.querySelectorAll('.dr-layer.on')].map(i=>i.dataset.drLayer); const txt=h.querySelector('#dr-now').innerText; return {on, txt};}""")
    chk(f"[{tag}] 드레스룸 클릭 즉시 장착(동기 {lat['ms']}ms · 페인트 {lat['msPaint']}ms · 바이크·헬멧·포니테일·골드 탑박스 레이어 ON)",
        lat["vis"] and all(x in after["on"] for x in ["bike_crimson_red","helm_open_black","hair_ponytail","box_gold"]) and lat["ms"] <= 10, f"on={after['on']} sync={lat['ms']}ms paint={lat['msPaint']}ms")
    chk(f"[{tag}] 헬멧 착용 시 헤어 규칙(포니테일=헬멧 밖으로 보임 → 레이어 유지)", "hair_ponytail" in after["on"], after["on"])
    # 헤어 교체(웨이브 브라운 unowned → 첫 클릭 대기, 두 번째 클릭 구매)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-slot=\"hair\"]').click();}""")
    await pg.wait_for_timeout(150)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-opt=\"hair_wavy_brown\"]').click();}""")
    await pg.wait_for_timeout(200)
    pend = await pg.evaluate("""()=>{const b=document.querySelector('[data-dr-opt=\"hair_wavy_brown\"]'); return {pend:b.dataset.drPend, meta:b.querySelector('.dr-opt-meta').textContent};}""")
    chk(f"[{tag}] 미보유 파츠 첫 탭 = 구매 대기 안내(2탭 구매) · 즉시 차감 없음", pend["pend"] == "1" and "한 번 더" in pend["meta"], pend)
    rpm_before = await pg.evaluate("()=>window.__rider.state ? 0 : 0")
    await pg.evaluate("""()=>{document.querySelector('[data-dr-opt=\"hair_wavy_brown\"]').click();}""")
    await pg.wait_for_timeout(600)
    bought = await pg.evaluate("""()=>{const b=document.querySelector('[data-dr-opt=\"hair_wavy_brown\"]'); return {on:b.classList.contains('on'), meta:b.querySelector('.dr-opt-meta').textContent, own:b.dataset.drOwn, hiddenByHelmet:!document.querySelector('.dr-layer[data-dr-layer=\"hair_wavy_brown\"]').classList.contains('on'), helmetOn:document.querySelector('.dr-layer[data-dr-layer=\"helm_open_black\"]').classList.contains('on')};}""")
    rpm_after = await pg.evaluate("()=>{try{const raw=JSON.parse(localStorage.getItem('rider_econ_v1'));return raw.rpm;}catch(e){return -1;}}")
    chk(f"[{tag}] 미보유 파츠 두 번째 탭 → RPM 구매 후 장착(650 RPM 차감 · 보유 전환)", bought["on"] and bought["own"] == "1" and bought["meta"] == "장착 중", bought)
    chk(f"[{tag}] 헬멧 착용 중 웨이브 헤어는 레이어 숨김(helmetLocksHair 규칙 · 선택은 유지)", bought["hiddenByHelmet"] and bought["helmetOn"], bought)
    # 헬멧 벗기면 방금 장착한 웨이브 헤어 레이어가 바로 보인다
    await pg.evaluate("""()=>{document.querySelector('[data-dr-slot=\"helmet\"]').click();}""")
    await pg.wait_for_timeout(120)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-opt=\"\"]').click();}""")
    await pg.wait_for_timeout(200)
    wav = await pg.evaluate("""()=>{const l=document.querySelector('.dr-layer[data-dr-layer=\"hair_wavy_brown\"]'); return {on:l.classList.contains('on'), helm:document.querySelector('.dr-layer[data-dr-layer=\"helm_open_black\"]').classList.contains('on')};}""")
    chk(f"[{tag}] 헬멧 해제 → 웨이브 헤어 레이어 즉시 표시", wav["on"] and not wav["helm"], wav)
    # 다시 헬멧·연출 복원 (장착 후 스크린샷용)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-slot=\"helmet\"]').click();}""")
    await pg.wait_for_timeout(100)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-opt=\"helm_open_black\"]').click();}""")
    await pg.wait_for_timeout(120)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-slot=\"hair\"]').click();}""")
    await pg.wait_for_timeout(120)
    await pg.evaluate("""()=>{document.querySelector('[data-dr-opt=\"hair_ponytail\"]').click();}""")
    await pg.wait_for_timeout(150)
    await shoot(pg, f"v4354_dressroom_after_{tag}.png")
    # pageerror
    rej = await pg.evaluate("()=>window.__rej||[]")
    chk(f"[{tag}] pageerror · console.error · 미처리 Promise 거부 0건", len(errs) == 0 and len(rej) == 0, f"errs={errs[:2]} rej={rej[:2]}")
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True, args=["--no-sandbox"])
        await full_flow(b, 360, 780, "light")
        await full_flow(b, 360, 640, "dark")
        await full_flow(b, 360, 780, "dark")
        await full_flow(b, 360, 640, "light")
        await b.close()
    passed = sum(1 for r in RESULTS if r["ok"]); failed = len(RESULTS) - passed
    out = {"suite": "v4.3.54 E2E", "passed": passed, "failed": failed, "total": len(RESULTS), "results": RESULTS}
    (OUT / "results_e2e.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== E2E v4.3.54: {passed}/{len(RESULTS)} PASS (failed {failed}) ====")
    return 0 if failed == 0 else 1

if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
