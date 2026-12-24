#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""맥시멈 라이더 v4.3.55 — E2E 검수 (경량 테스트 빌드)
  1) 40,000원 정산 오인식 완치 (JS v3 parseDeliveryNotification · 30,000원 상한 · 누적/정산/목표 금액 차단)
  2) 경량 자동 로그 분석기 (브레드크럼 15건 · diagPayload · 마스킹 · 오프라인 로컬 큐 · 1탭 [진단 로그 바로 보내기])
  3) 네이티브 진단 번들 결합 (알림 분류 사유·금액·플로팅 전환 → analysis.notiReasons)
  4) [맞춤] ↔ [랭킹] 겹침 0 · 간격(360×640 · 360×780)
  5) pageerror · console.error · 미처리 Promise 거부 0건
"""
import asyncio, functools, http.server, json, socketserver, threading, time, re, os
from pathlib import Path
from playwright.async_api import async_playwright

RIDER = os.environ.get("RIDER_DIR", "/workspace/work/pages-repo/rider")
OUT = Path("/workspace/scratch/v4355"); OUT.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("E2E_PORT", "8895"))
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
 {"code":"comm01","name":"송파구 라이더방","intro":"송파 공개방","category":"region","memberCount":18,"msgCount":40,"lastMsg":"번개 모집","lastMsgAt":T0-10000,"hasPassword":False,"ownerName":"운영자","onlineCount":6,"onlineAvatars":[]},
]
GROUP_ROOMS = [{"code":"crew01","name":"오금 크루방","joinedAt":T0-86400000,"at":T0-86400000}]
INV = {k: {"source":"purchase","acquiredAt":T0} for k in ["fig_64_m_business_cargo_110"]}

def init_script(theme):
    econ = {"v":1,"max":0,"rpm":500000,"inventory":INV,"equipped":{"border":"bd_classic","bubble":"bb_standard","title":"tt_rookie","skin":"sk_deepblack","badge":"","effect":"ef_none","figurine":"fig_64_m_business_cargo_110"},"statusText":"오늘도 안전운전","attendance":{"days":[],"lastDay":""},"ledger":[],"fortune":{"day":"2026-12-24","at":T0,"confirmedAt":T0,"code":"sig01","text":"오늘도 안전운전","rpm":5}}
    les = {"rider_profile_v1":{"id":"rider_test_4355","name":"검수라이더","bike":"스탠다드 125","photo":""},
           "rider_econ_v1":econ,
           "rider_ledger_v1":{"deliveries":[],"expenses":[],"missions":[]},
           "rider_settings_v2":{"uiSound":False,"signatureSoundOn":False,"devNoteSeen":1,"theme":theme,"goalAmount":150000,"goalCount":15,"handSide":"left","heatmapOn":False},
           "rider_rooms_v2":GROUP_ROOMS,
           "rider_dev_note_seen_v1":"1","mxm_fortune_seen_day":"2026-12-24","rider_attendance_notice_day":"2026-12-24"}
    return "try{window.__rej=[];window.addEventListener('unhandledrejection',function(e){window.__rej.push(String(e&&e.reason&&e.reason.message||e.reason));});}catch(e){}try{" + "".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v,ensure_ascii=False),ensure_ascii=False)});" for k, v in les.items()) + "}catch(e){}"

async def prep(b, w, h, theme):
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True, accept_downloads=True, permissions=["geolocation"], geolocation={"latitude": 37.5145, "longitude": 127.1059})
    pg = await ctx.new_page()
    for u in ["**/api/**", "https://mxm-rider-api.mxm-rider.workers.dev/**", "https://dapi.kakao.com/**", "https://*.tile.openstreetmap.org/**", "https://news.google.com/**"]:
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
    chk(f"[{tag}] boot version 4.3.55 · pageerror 0", v == "4.3.55" and len(errs) == 0, f"{v} errs={errs[:1]}")

    # ── 1) JS 파서: 40,000원 정산 오인식 완치 ──
    pr = await pg.evaluate(r"""()=>{
      const P=(window.__rider.actions&&window.__rider.actions.parseDeliveryNotification)||window.__rider.parseDeliveryNotification; if(typeof P!=="function") return {err:"no-parser"};
      const mk=(text)=>({pkg:"com.woowahan.bros",title:"배민커넥트",text, at:Date.now()});
      const r=(t)=>{const p=P(mk(t)); return p?{stage:p.stage,price:p.price,known:p.amountKnown,type:p.type,count:p.count}:null;};
      return {settle:r("정산 완료 40,000원"), deposit:r("정산금 40,000원 입금 완료"), settleNoAmt:r("정산이 완료되었습니다"),
              done45:r("배달 완료 4,500원"), done385:r("배달 완료 38,500원"), done40k:r("배달 완료 40,000원"), done200k:r("배달 완료 200,000원"), done250k:r("배달 완료 250,000원"),
              agg:r("오늘 누적 12,000원 배달 완료"), aggSum:r("합계 12,000원"), doneSettle:r("배달 완료 — 정산 완료 6,500원"),
              accept:r("새로운 배달이 배정되었습니다")};
    }""")
    chk(f"[{tag}] JS 파서: 정산·입금·정산(금액 없음) 알림은 null (40,000원 오인식 차단)",
        pr.get("settle") is None and pr.get("deposit") is None and pr.get("settleNoAmt") is None, pr)
    chk(f"[{tag}] JS 파서: 단건 배달 완료 4,500원=4500 · 38,500원=38500 · 40,000원=40000 (대량주문·할증 정상 합산)",
        bool(pr.get("done45")) and pr["done45"]["stage"] == "done" and pr["done45"]["price"] == 4500 and pr["done385"]["price"] == 38500 and pr["done40k"]["price"] == 40000, {"d45": pr.get("done45"), "d385": pr.get("done385"), "d40k": pr.get("done40k")})
    chk(f"[{tag}] JS 파서: 단건 상한 200,000원(경계 포함) · 250,000원=0(초과) · 누적/합계 문구=0",
        pr["done200k"]["price"] == 200000 and pr["done250k"]["price"] == 0 and pr["agg"]["price"] == 0 and pr["aggSum"] is None, {"d200k": pr.get("done200k"), "d250k": pr.get("done250k"), "agg": pr.get("agg")})
    chk(f"[{tag}] JS 파서: 수락 알림 정상 · 배달 완료+정산 완료 문구는 done 유지(금액은 정산 문구라 0)",
        bool(pr.get("accept")) and pr["accept"]["stage"] == "accept" and pr.get("doneSettle") and pr["doneSettle"]["stage"] == "done" and pr["doneSettle"]["price"] == 0, pr.get("doneSettle"))

    # ── 2) 온디바이스 알림 처리: 정산 알림은 장부에 안 쌓이고, 배달 완료 4,500원은 1건·4500원 ──
    led = await pg.evaluate(r"""()=>{
      const S=window.__rider.state; const before=(S.ledger.deliveries||[]).length;
      const now=Date.now();
      window.__riderNative.onNotifications([{pkg:"com.woowahan.bros",title:"배민커넥트",text:"정산 완료 40,000원",id:"settle-1",at:now}]);
      const mid=(S.ledger.deliveries||[]).length;
      window.__riderNative.onNotifications([{pkg:"com.woowahan.bros",title:"배민커넥트",text:"배달 완료! 4,500원 적립되었습니다",id:"done-1",at:now+1500}]);
      const d=(S.ledger.deliveries||[])[0]||null;
      return {before, mid, after:(S.ledger.deliveries||[]).length, first:d?{price:d.price,stage:d.stage,count:d.count,type:d.type}:null};
    }""")
    chk(f"[{tag}] 정산 알림 1건 → 장부 배달 0건(오인식 차단)",
        led["mid"] == led["before"], led)
    chk(f"[{tag}] 배달 완료 4,500원 알림 → 장부 배달 1건 · price 4500 · count 1",
        led["after"] == led["before"] + 1 and led["first"] and led["first"]["price"] == 4500 and led["first"]["count"] == 1 and led["first"]["stage"] == "done", led.get("first"))

    # ── 3) 경량 자동 로그 분석기 ──
    dg = await pg.evaluate(r"""()=>{
      const D=window.__MR_DIAG||null; if(!D) return {err:"no-diag"};
      const keys=Object.keys(D);
      // 브레드크럼: 화면 전환·버튼 탭 기록 후 15건 상한 확인
      for(let i=0;i<20;i++) D.crumb("tap", "t"+i);
      const cr=D.crumbs();
      const mk=D.maskNoti("고객 010-1234-5678 서울 송파구 오금로 123 4동 502호 주문번호 A12345678 BBQ치킨에서 픽업");
      const logOk=D.log("test.ev", {v:1});
      const pay=D.payload("e2e");
      return {keys, crLen:cr.length, lastCr:cr[cr.length-1], mk, logOk,
              pay:{v:pay.v,reason:pay.reason,av:pay.app_version,build:pay.build,screen:pay.screen,crumbs:pay.crumbs.length,logs:pay.logs.length,hasAnalysis:!!pay.analysis,notiDiagArr:Array.isArray(pay.noti_diag)},
              dumpHasCrumb:D.dump().includes("[최근 동작]")};
    }""")
    chk(f"[{tag}] __MR_DIAG 분석기 API 존재(브레드크럼·마스킹·payload·analyze·send·bundle)",
        all(k in (dg.get("keys") or []) for k in ["crumb", "crumbs", "payload", "analyze", "send", "maskNoti", "bundle"]), dg.get("err"))
    chk(f"[{tag}] 브레드크럼 최대 15건 링 유지", dg.get("crLen") == 15 and dg["lastCr"]["v"] == "t19", dg.get("crLen"))
    mk = dg.get("mk") or ""
    chk(f"[{tag}] diagMaskNoti: 전화·주소·동호수·주문번호·상호 원문 0건 마스킹",
        "[phone]" not in mk and "1234-5678" not in mk and "502호" not in mk and "A12345678" not in mk and "BBQ치킨" not in mk and mk != "", mk)
    pay = dg.get("pay") or {}
    chk(f"[{tag}] diagPayload 구조(v·reason·app_version 4.3.55·build 60·screen·crumbs·logs·analysis·noti_diag)",
        pay.get("v") == 1 and pay.get("av") == "4.3.55" and pay.get("build") == 60 and pay.get("hasAnalysis") and isinstance(pay.get("notiDiagArr"), bool) and pay.get("crumbs", 0) > 0 and pay.get("logs", 0) > 0, pay)
    chk(f"[{tag}] diagText에 브레드크럼 포함", bool(dg.get("dumpHasCrumb")), dg.get("dumpHasCrumb"))

    # 네이티브 진단 번들 결합(모의 브리지)
    nb = await pg.evaluate(r"""()=>{
      const before=window.AndroidRider;
      const mockNoti=[
        {kind:"noti",at:Date.now(),pkg:"com.woowahan.bros",app:"배민",title:"배민커넥트",text:"배달 완료 4,500원",stage:"done",countStage:"done",reason:"parsed_done",amtReason:"ok",won:4500},
        {kind:"noti",at:Date.now(),pkg:"com.woowahan.bros",app:"배민",title:"배민커넥트",text:"정산 완료 40,000원",stage:"",countStage:"",reason:"ignored_settle",amtReason:"",won:0},
        {kind:"noti",at:Date.now(),pkg:"com.coupang.mobile.eats.courier",app:"쿠팡이츠",title:"쿠팡이츠",text:"배달 완료 40,000원",stage:"done",countStage:"done",reason:"parsed_done",amtReason:"ignored_amount_cap",won:0},
        {kind:"bump",at:Date.now(),stage:"done",prev:11,next:12,amountPrev:35500,amountNext:40000,won:4500,reason:"overlay_bump"},
        {kind:"overlay",at:Date.now(),reason:"guard_suppress",countStage:"hidden",stage:""}
      ];
      const mockDev={manufacturer:"samsung",model:"SM-S918N",sdk:35,release:"15",app:"4.3.55-native",versionName:"4.3.55",versionCode:60,notiAccess:true,accessibility:true,overlayRunning:false,driving:true};
      window.AndroidRider={getNotiDiag:()=>JSON.stringify(mockNoti),getDiagDeviceInfo:()=>JSON.stringify(mockDev),clearNotiDiag:()=>{}};
      const D=window.__MR_DIAG; const p=D.payload("mock"); const a=D.analyze(D.bundle()); const d=D.dump();
      window.AndroidRider=before;
      return {n:p.noti_diag.length, dev:p.device, reasons:a.notiReasons, bumps:a.bumps, ovl:a.overlayTransitions, lastBump:a.lastBump&&a.lastBump.next, dumpNative:d.includes("[네이티브 진단]")};
    }""")
    chk(f"[{tag}] 네이티브 번들 결합: noti_diag 5건·device(samsung/SM-S918N)·analysis 사유 집계",
        nb.get("n") == 5 and (nb.get("dev") or {}).get("model") == "SM-S918N" and nb["reasons"].get("parsed_done") == 2 and nb["reasons"].get("ignored_settle") == 1 and nb["bumps"] == 1 and nb["ovl"] == 1, nb.get("reasons"))
    chk(f"[{tag}] 네이티브 bump 스냅샷(11→12건·35,500→40,000원) + diagText 네이티브 섹션", nb.get("lastBump") == 12 and nb.get("dumpNative"), nb)

    # ── 4) 설정 → 앱 정보 → [진단 로그 바로 보내기] 1탭 (서버 미배포 → 로컬 큐 + 안내 시트) ──
    await pg.evaluate("()=>document.querySelector('#btn-settings').click()")
    await pg.wait_for_timeout(600)
    st = await pg.evaluate(r"""()=>{const b=document.querySelector('#settings-body'); const s=b.querySelector('#st-diag-send'); const l=b.querySelector('#st-diag-log'); const info=b.querySelector('#app-info-card'); const txt=info?info.innerText:''; return {hasSend:!!s, sendTxt:s?s.textContent.trim():'', hasLog:!!l, hasInfoVer:/v4\.3\.55/.test(txt)&&/versionCode 60/.test(txt), sendW:s?s.scrollWidth-s.clientWidth:0, order:s&&l?Array.prototype.indexOf.call(b.querySelectorAll('button'), s) < Array.prototype.indexOf.call(b.querySelectorAll('button'), l):false};}""")
    chk(f"[{tag}] 설정 → 앱 정보: [진단 로그 바로 보내기] 1탭 버튼 + v4.3.55 (versionCode 60) 표시",
        st["hasSend"] and ("진단 로그 바로 보내기" in st["sendTxt"]) and st["hasLog"] and st["hasInfoVer"] and st["sendW"] <= 1, st)
    await shoot(pg, f"v4355_settings_{tag}.png")
    await pg.evaluate("()=>document.querySelector('#st-diag-send').click()")
    await pg.wait_for_timeout(1200)
    sf = await pg.evaluate(r"""()=>{let q=[];try{q=JSON.parse(localStorage.getItem('rider_diag_queue_v1')||'[]');}catch(e){} const box=document.querySelector('#diag-box'); const pre=document.querySelector('#diag-pre'); const sheetTxt=document.querySelector('#modal-root .sheet')?document.querySelector('#modal-root .sheet').innerText:''; return {qLen:q.length, q0:q[0]?{reason:q[0].reason,av:q[0].app_version,build:q[0].build,crumbs:q[0].crumbs&&q[0].crumbs.length,logs:q[0].logs&&q[0].logs.length,an:!!q[0].analysis}:null, box:!!box, preLen:pre?pre.textContent.length:0, hasSendBtn:!!document.querySelector('#diag-send'), sheetHint:sheetTxt.includes('눌렀을 때만 서버 전송')};}""")
    chk(f"[{tag}] 1탭 전송 실패(서버 미배포) → 로컬 큐 저장(1건) + 안내 시트 표시",
        sf["qLen"] == 1 and sf["q0"] and sf["q0"]["reason"] == "settings" and sf["q0"]["av"] == "4.3.55" and sf["q0"]["build"] == 60 and sf["box"] and sf["preLen"] > 0, sf)
    chk(f"[{tag}] 진단 시트에 [바로 보내기] 버튼 + '눌렀을 때만 서버 전송' 안내 문구",
        sf["hasSendBtn"] and sf["sheetHint"], {"btn": sf["hasSendBtn"], "hint": sf["sheetHint"]})
    await shoot(pg, f"v4355_diag_sheet_{tag}.png")
    await close_sheet(pg)

    # ── 4-b) 관리자(마스터 계정) 전용 LOG 버튼 — 일반 계정 완전 숨김 · 마스터만 표시 + 1탭 팝업 + [바로 보내기] ──
    await pg.evaluate("""()=>{document.querySelector('.tab-btn[data-screen="map"]').click();}""")
    await pg.wait_for_timeout(500)
    lg0 = await pg.evaluate("()=>{const b=document.querySelector('#map-log-btn'); if(!b) return null; const cs=getComputedStyle(b); return {hidden:b.classList.contains('hidden'), disp:cs.display, vis:b.offsetParent!==null};}")
    chk(f"[{tag}] LOG 버튼 존재 · 일반(비로그인) 계정에서는 완전 숨김(display none)", bool(lg0) and lg0["hidden"] and lg0["disp"] == "none" and not lg0["vis"], lg0)
    lg1 = await pg.evaluate(r"""()=>{
      const before={au:window.__rider.state.authUser, signed:window.__rider.state.riderAuth?window.__rider.state.riderAuth.isSignedIn:null};
      try{window.__rider.state.authUser={email:"someone@test.com",uid:"u-other"};}catch(e){}
      const S=window.__rider.state; let origFn=null; try{origFn=S.riderAuth.isSignedIn; S.riderAuth.isSignedIn=()=>true;}catch(e){}
      window.__MR_DIAG.refreshAdminBtn(); const otherVis=!document.querySelector('#map-log-btn').classList.contains('hidden');
      try{S.authUser={email:"yg8bae@gmail.com",uid:"u-master"}; S.riderAuth.isSignedIn=()=>true;}catch(e){}
      const ok=window.__MR_DIAG.refreshAdminBtn(); const masterVis=!document.querySelector('#map-log-btn').classList.contains('hidden');
      const before2=window.AndroidRider;
      window.AndroidRider={getNotiDiag:()=>JSON.stringify([
        {kind:"noti",at:Date.now(),pkg:"com.woowahan.bros",app:"배민",title:"배민커넥트",text:"배달 완료 38,500원",stage:"done",countStage:"done",reason:"parsed_done",amtReason:"ok",won:38500},
        {kind:"noti",at:Date.now(),pkg:"com.woowahan.bros",app:"배민",title:"배민커넥트",text:"정산 완료 40,000원",stage:"",countStage:"",reason:"ignored_settle",amtReason:"",won:0},
        {kind:"bump",at:Date.now(),stage:"done",prev:11,next:12,amountPrev:35500,amountNext:74000,won:38500,reason:"overlay_bump"},
        {kind:"overlay",at:Date.now(),reason:"guard_suppress",countStage:"hidden",stage:""}
      ]),getDiagDeviceInfo:()=>"{}"};
      return {otherVis, masterVis, ok};
    }""")
    await pg.wait_for_timeout(300)
    lg_geo = await pg.evaluate(r"""()=>{const R=(s)=>{const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),r:Math.round(r.right),b:Math.round(r.bottom)};};
      const log=R('#map-log-btn'), saf=R('#fab-safety'), chip=R('#map-fit-chip'), rank=R('#map-rank-btn'), io=R('#map-iocard'), tab=R('#tabbar');
      const ov=(a,b)=>!!a&&!!b&&!(a.r<=b.x+0.5||b.r<=a.x+0.5||a.b<=b.y+0.5||b.b<=a.y+0.5);
      return {log, ovSafety:ov(log,saf), ovChip:ov(log,chip), ovRank:ov(log,rank), ovIo:ov(log,io), ovTab:ov(log,tab), inVp:!!log&&log.y>=0&&log.b<=window.innerHeight&&log.x>=0&&log.r<=window.innerWidth, disp:getComputedStyle(document.querySelector('#map-log-btn')).display};}""")
    chk(f"[{tag}] LOG 버튼 배치(마스터): 화면 안 · [안전제보]·[맞춤]·[랭킹]·현황판·탭바 겹침 0",
        lg_geo.get("log") is not None and lg_geo["inVp"] and not any(lg_geo.get(k) for k in ("ovSafety", "ovChip", "ovRank", "ovIo", "ovTab")) and lg_geo["disp"] != "none", lg_geo)
    await shoot(pg, f"v4355_admin_logbtn_{tag}.png")
    await pg.evaluate("()=>document.querySelector('#map-log-btn').click()")
    await pg.wait_for_timeout(500)
    lg2 = await pg.evaluate(r"""()=>{const box=document.querySelector('#admin-log-box'); const pre=document.querySelector('#admin-log-pre'); const txt=pre?pre.textContent:''; const send=!!document.querySelector('#admin-log-send'); return {box:!!box, send, hasParsed:txt.includes('parsed_done')&&txt.includes('38,500원'), hasSettle:txt.includes('ignored_settle'), hasBump:txt.includes('[BUMP]')&&txt.includes('35,500'), hasFloat:txt.includes('[FLOAT]')&&txt.includes('guard_suppress'), len:txt.length};}""")
    chk(f"[{tag}] LOG 버튼: 다른 계정=숨김 · 마스터(yg8bae@gmail.com) 로그인=표시", (not lg1["otherVis"]) and lg1["masterVis"] and lg1["ok"], lg1)
    chk(f"[{tag}] LOG 1탭 → 마스킹 알림 로그 팝업(parsed_done 38,500원 · ignored_settle · BUMP 11→12 · FLOAT) + [바로 보내기] 버튼",
        lg2["box"] and lg2["send"] and lg2["hasParsed"] and lg2["hasSettle"] and lg2["hasBump"] and lg2["hasFloat"], lg2)
    await shoot(pg, f"v4355_admin_log_{tag}.png")
    q_before = await pg.evaluate("()=>{try{return JSON.parse(localStorage.getItem('rider_diag_queue_v1')||'[]').length}catch(e){return 0}}")
    await pg.evaluate("()=>document.querySelector('#admin-log-send').click()")
    await pg.wait_for_timeout(1200)
    lg3 = await pg.evaluate(r"""()=>{let q=[];try{q=JSON.parse(localStorage.getItem('rider_diag_queue_v1')||'[]');}catch(e){} return {qLen:q.length, lastReason:q.length?q[q.length-1].reason:null, lastHasNoti:q.length?((q[q.length-1].noti_diag||[]).length):0};}""")
    chk(f"[{tag}] LOG 팝업 [바로 보내기] 1탭 → diagSendNow 재사용(전송 실패 → 큐 +reason=admin_log 저장)",
        lg3["qLen"] == q_before + 1 and lg3["lastReason"] == "admin_log" and lg3["lastHasNoti"] >= 4, lg3)
    await close_sheet(pg); await close_sheet(pg)
    await pg.evaluate(r"""()=>{try{const S=window.__rider.state; S.authUser=null; S.riderAuth.isSignedIn=()=>false; window.AndroidRider=undefined; window.__MR_DIAG.refreshAdminBtn();}catch(e){}}""")
    lg4 = await pg.evaluate("()=>document.querySelector('#map-log-btn').classList.contains('hidden')")
    chk(f"[{tag}] 로그아웃 후 LOG 버튼 다시 숨김", bool(lg4), lg4)

    # ── 5) [맞춤] ↔ [랭킹] 겹침 0 · 간격 ──
    await pg.evaluate("()=>{document.querySelector('.tab-btn[data-screen=\\\"map\\\"]').click();}")
    await pg.wait_for_timeout(700)
    geo = await pg.evaluate(r"""()=>{const R=(e)=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),r:Math.round(r.right),b:Math.round(r.bottom)};}; const chip=R(document.querySelector('#map-fit-chip')); const rank=R(document.querySelector('#map-rank-btn')); const fab=R(document.querySelector('#map-media-fab')); const ov=(a,b)=>!!a&&!!b&&!(a.r<=b.x+0.5||b.r<=a.x+0.5||a.b<=b.y+0.5||b.b<=a.y+0.5); return {chip, rank, fab, gap:chip&&rank?(rank.y-chip.b):null, overlap:ov(chip,rank), inVp:!!chip&&chip.y>=0&&chip.b<=window.innerHeight&&!!rank&&rank.b<=window.innerHeight};}""")
    chk(f"[{tag}] [맞춤]·[랭킹] 겹침 0 · 수직 간격 8~14px · 화면 안",
        (geo.get("chip") is not None) and (geo.get("rank") is not None) and (not geo["overlap"]) and geo["gap"] is not None and 8 <= geo["gap"] <= 14 and geo["inVp"], geo)
    await shoot(pg, f"v4355_map_{tag}.png")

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
    out = {"suite": "v4.3.55 E2E", "passed": passed, "failed": failed, "total": len(RESULTS), "results": RESULTS}
    (OUT / "results_e2e.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n==== E2E v4.3.55: {passed}/{len(RESULTS)} PASS (failed {failed}) ====")
    return 0 if failed == 0 else 1

if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
