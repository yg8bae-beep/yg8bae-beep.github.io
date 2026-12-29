import{haversineKm,bearingDeg,clamp}from"./util.js";export const RULES={HARSH_DV_PER_SEC:22,HARSH_BRAKE_DV_PER_SEC:22,HARSH_ACCEL_MIN_SPEED:15,HARSH_START_FROM:4,HARSH_START_TO:30,HARSH_START_WINDOW_MS:1500,HARSH_BRAKE_MIN_PREV:15,HARSH_MAX_ACCURACY_M:25,HARSH_CONFIRM_SAMPLES:2,PHONE_USE_MIN_SPEED:10,CAMERA_ALERT_KM:0.5,EVENT_DEBOUNCE_MS:3000,PHONE_DEBOUNCE_MS:5000,MAX_ACCURACY_M:120,};export const PENALTY={harshStart:4,harshAccel:3,harshBrake:5,phoneUse:8};export const EVENT_LABEL={harshStart:"\uae09\ucd9c\ubc1c",harshAccel:"\uae09\uac00\uc18d",harshBrake:"\uae09\uc815\uac70",phoneUse:"\uc8fc\ud589 \uc911 \ud3f0 \uc870\uc791",};export function emptyCounts(){return{harshStart:0,harshAccel:0,harshBrake:0,phoneUse:0};}export function scoreOf(counts={}){const p=(counts.harshStart||0)*PENALTY.harshStart+(counts.harshAccel||0)*PENALTY.harshAccel+(counts.harshBrake||0)*PENALTY.harshBrake+(counts.phoneUse||0)*PENALTY.phoneUse;return clamp(100-p,0,100);}export function gradeOf(score){if(score>=90)return{label:"\uc6b0\uc218",tone:"good"};if(score>=75)return{label:"\uc591\ud638",tone:"ok"};if(score>=60)return{label:"\uc8fc\uc758",tone:"warn"};return{label:"\uc704\ud5d8",tone:"bad"};}export function emptyStats(){return{distanceKm:0,maxSpeed:0,score:100,counts:emptyCounts(),tripTimeSec:0};}export function createTripTracker({onEvent}={}){let prev=null;let distAnchor=null;/* v4.3.114: 거리 누적 앵커 */let active=false;let startedAt=null;let lastT=null;let distanceKm=0;let maxSpeed=0;let lastSpeed=0;const counts=emptyCounts();const lastEventAt={};const log=[];let lowSpeedAt=null;let harshCandidate=null;function emit(type,t,detail=""){const gap=type==="phoneUse"?RULES.PHONE_DEBOUNCE_MS:RULES.EVENT_DEBOUNCE_MS;if(lastEventAt[type]&&t-lastEventAt[type]<gap)return;lastEventAt[type]=t;counts[type]+=1;const ev={type,t,detail,label:EVENT_LABEL[type]};log.unshift(ev);if(log.length>30)log.pop();if(onEvent)onEvent(ev);}function start(t=Date.now()){active=true;startedAt=t;lastT=t;prev=null;distAnchor=null;lowSpeedAt=null;harshCandidate=null;return stats();}function addFix({lat,lng,speedKmh=null,accuracy=10,t=Date.now(),motion=null}){const speed=Math.max(0,Number(speedKmh)||0);const accNow=accuracy==null?10:Number(accuracy);const lowAcc=!(accNow<=RULES.HARSH_MAX_ACCURACY_M);const walking=motion==="walking";if(speed<=RULES.HARSH_START_FROM)lowSpeedAt=t;let dt=1;if(prev){dt=Math.max(0.2,(t-prev.t)/1000);const lowAccPrev=prev.lowAcc===true;const accOk=accuracy==null||accuracy<=RULES.MAX_ACCURACY_M;if(accOk){const d=haversineKm(prev.lat,prev.lng,lat,lng);const impliedKmh=(d/dt)*3600;if(impliedKmh<220){/* v4.3.114: 정지 지터 0.00 · 실제 이동만 — 앵커(마지막 누적 지점)에서 변위가 잡음 반경(1.5×정확도, 최소 6m)을 넘을 때만 직선 거리를 더하고 앵커를 옮긴다 */if(!distAnchor){distAnchor={lat,lng};}else{const seg=haversineKm(distAnchor.lat,distAnchor.lng,lat,lng);const _mv=speed>=5;/* v4.3.114:?제 속도(>=5km/h)면 잡음 폭 좁게(0.5x정확도, 최소 3m) */const thr=(_mv?Math.max(3,0.5*Math.min(accNow>0?accNow:10,60)):Math.max(6,1.5*Math.min(accNow>0?accNow:10,60)))/1000;if(seg>=thr){distanceKm+=seg;distAnchor={lat,lng};}}}}const dv=speed-prev.speed;const dvPerSec=dv/dt;if(!walking){if(lowAcc||lowAccPrev){harshCandidate=null;}else if(lowSpeedAt!=null&&(t-lowSpeedAt)<=RULES.HARSH_START_WINDOW_MS&&prev.speed<RULES.HARSH_START_TO&&speed>=RULES.HARSH_START_TO){emit("harshStart",t,`0 → ${Math.round(speed)}km/h`);lowSpeedAt=null;harshCandidate=null;}else if(dvPerSec>=RULES.HARSH_DV_PER_SEC&&speed>=RULES.HARSH_ACCEL_MIN_SPEED){if(harshCandidate&&harshCandidate.dir==="accel"){emit("harshAccel",t,`+${Math.round(dv)}km/h/초`);harshCandidate=null;}else harshCandidate={dir:"accel",at:t};}else if(prev.speed>=RULES.HARSH_BRAKE_MIN_PREV&&dvPerSec<=-RULES.HARSH_BRAKE_DV_PER_SEC){if(harshCandidate&&harshCandidate.dir==="brake"){emit("harshBrake",t,`${Math.round(dv)}km/h/초`);harshCandidate=null;}else harshCandidate={dir:"brake",at:t};}else{harshCandidate=null;}}}if(!walking&&speed>maxSpeed&&(accuracy==null||accuracy<=RULES.MAX_ACCURACY_M))maxSpeed=speed;lastSpeed=speed;lastT=t;prev={lat,lng,t,speed,lowAcc};return stats();}function registerTouch(t=Date.now(),motion=null){if(!active||lastSpeed<RULES.PHONE_USE_MIN_SPEED)return false;if(motion==="walking")return false;emit("phoneUse",t,`${Math.round(lastSpeed)}km/h로 주행 중`);return true;}function stop(t=Date.now()){active=false;if(t)lastT=t;return stats();}function stats(){const end=lastT||startedAt||Date.now();return{active,distanceKm,maxSpeed,score:scoreOf(counts),counts:{...counts},tripTimeSec:startedAt?Math.max(0,(end-startedAt)/1000):0,speed:lastSpeed,events:log.slice(),};}return{start,addFix,registerTouch,stop,stats,get active(){return active;}};}export function createSimDriver(route,speeds){let pos=[route[0][0],route[0][1]];let targetIdx=1;let step=0;function next(){const speedKmh=speeds[Math.min(step,speeds.length-1)];step+=1;let remaining=speedKmh/3600;let guard=0;while(remaining>0&&guard++<20){const target=route[targetIdx%route.length];const d=haversineKm(pos[0],pos[1],target[0],target[1]);if(d<=remaining){pos=[target[0],target[1]];remaining-=d;targetIdx=(targetIdx+1)%route.length;}else{const f=remaining/d;pos=[pos[0]+(target[0]-pos[0])*f,pos[1]+(target[1]-pos[1])*f];remaining=0;}}const target=route[targetIdx%route.length];const heading=bearingDeg(pos[0],pos[1],target[0],target[1]);const done=step>=speeds.length;return{lat:pos[0],lng:pos[1],speedKmh,heading,step,done};}return{next};}export function nearestCamera(lat,lng,cameras=[]){let best=null;for(const cam of cameras){const d=haversineKm(lat,lng,cam.lat,cam.lng);if(d<=RULES.CAMERA_ALERT_KM&&(!best||d<best.distKm))best={cam,distKm:d};}return best;}export const GPS_FILTER={GOOD_ACCURACY_M:50,LOW_IMPROVE_M:5,MAX_SPEED_KMH:200,SPIKE_MIN_M:100,FIRST_MAX_ACCURACY_M:2000,SPIKE_CONFIRM_MS:12000,};export function gpsAccuracyInfo(acc){const a=Number(acc);if(!Number.isFinite(a)||a<=0)return{level:"unknown",label:"GPS \ub300\uae30",low:false};const m=Math.round(a);if(m<=20)return{level:"high",label:`±${m}m`,low:false};if(m<=50)return{level:"ok",label:`±${m}m`,low:false};return{level:"low",label:`±${m}m`,low:true};}export function createGpsFilter(opts={}){const cfg={...GPS_FILTER,...opts};let cur=null;let spike=null;let accepted=0,rejected=0,lastReason="none";const distM=(a,b)=>haversineKm(a.lat,a.lng,b.lat,b.lng)*1000;function push(fix){const now=Number.isFinite(+fix?.at)?+fix.at:Date.now();const lat=+fix?.lat,lng=+fix?.lng;let acc=Number(fix?.accuracy);if(!Number.isFinite(acc)||acc<=0)acc=999;if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){rejected+=1;lastReason="invalid";return{accept:false,reason:"invalid",pos:cur?{...cur}:null};}const next={lat,lng,accuracy:acc,at:now};if(!cur){if(acc>cfg.FIRST_MAX_ACCURACY_M){rejected+=1;lastReason="first-too-poor";return{accept:false,reason:"first-too-poor",pos:null};}cur=next;accepted+=1;lastReason="first";spike=null;return{accept:true,reason:"first",pos:{...cur},snap:true};}const prev=cur;const dtSec=Math.max(1,(now-(prev.at||now))/1000);const d=distM(prev,next);/* v4.3.114: 정확도 50m 초과에서 고착(이후 모든 픽스 worse-accuracy 거부 → 주행 km 0) 제거 — 현재보다 30m 넘게 나쁜 픽스만 저정밀로 배제하고 그 외는 정상 변위·스파이크·스무딩 판정 */if(acc>cfg.GOOD_ACCURACY_M&&acc>prev.accuracy+30){rejected+=1;lastReason="low-accuracy";return{accept:false,reason:"low-accuracy",pos:{...prev}};}const allowed=Math.max(cfg.SPIKE_MIN_M,(cfg.MAX_SPEED_KMH/3.6)*dtSec+prev.accuracy+acc);if(d>allowed){if(spike&&distM(spike,next)<=Math.max(30,acc*2)&&now-spike.at<=cfg.SPIKE_CONFIRM_MS){cur=next;accepted+=1;lastReason="spike-confirmed";spike=null;return{accept:true,reason:"spike-confirmed",pos:{...cur},snap:true};}spike={lat,lng,accuracy:acc,at:now};rejected+=1;lastReason="spike-hold";return{accept:false,reason:"spike-hold",pos:{...prev}};}spike=null;let outLat=lat,outLng=lng,smoothed=false;if(d<Math.max(4,Math.min(prev.accuracy,acc)*1.2)){const alpha=clamp(0.35+d/Math.max(1,acc*3),0.35,1);if(alpha<0.999){outLat=prev.lat+(lat-prev.lat)*alpha;outLng=prev.lng+(lng-prev.lng)*alpha;smoothed=true;}}cur={lat:outLat,lng:outLng,accuracy:acc,at:now};accepted+=1;lastReason=smoothed?"smoothed":"good";return{accept:true,reason:lastReason,pos:{...cur},snap:!smoothed,smoothed};}return{push,reset(){cur=null;spike=null;},current(){return cur?{...cur}:null;},stats(){return{accepted,rejected,lastReason,accuracy:cur?cur.accuracy:null,good:!!(cur&&cur.accuracy<=cfg.GOOD_ACCURACY_M)};},cfg,};}

/* ════════ v4.3.47: 과속카메라 프로급 5중 오탐 차단 엔진 (순수 로직 · Node 단위 테스트 가능) ════════
 *  ① 동적 알림 거리: 속도 × 12~15초 (최소 80m ~ 최대 500m)
 *  ② 벡터 복도: 내 진행 직선 기준 좌우 <= 35m · 전방 원뿔 ±50° (v4.3.90 도심 GPS ±20~30m 대응 — 반대차선은 cam.dir 로 계속 차단)
 *  ③ 설치 방향 일치: cam.dir 이 있으면 ±45° 일치만 · 반대 차로 >=120° 무음
 *  ④ 동일 지점 중복 통합: 40~60m 안의 카메라는 1회 알림으로 병합
 *  ⑤ 통과 1회 세션 + 저속 뮤트(<=8km/h): 구간을 벗어날 때까지 재경고 금지 · 통과 순간 통과음 1회
 *  ⑥ 지속 과속(2초↑) 판정 → UI 중앙 확대용 centerExpand */
export const CAM_ENGINE = { TRIGGER_M: 100, MIN_M: 80, MAX_M: 500, LEAD_PER_SEC: 13.5, LEAD_SEC_MIN: 12, LEAD_SEC_MAX: 15, CORRIDOR_M: 35, CONE_DEG: 50, DIR_TOL_DEG: 45, OPPOSITE_DEG: 120, DEDUPE_M: 50, PASS_MIN_M: 15, PASS_MAX_M: 45, PASS_ANGLE_DEG: 100, COOLDOWN_MS: 30000, MUTE_KMH: 8, OVER_HOLD_MS: 2000, RELEASE_M: 90 };
function _angDiff(a, b) { const d = Math.abs((((+a || 0) - (+b || 0)) % 360) + 360) % 360; return d > 180 ? 360 - d : d; }
/* v4.3.67 (사용자 04:51·04:53): 단속 카메라 경고는 카메라 100m 전부터 — 속도와 무관하게 100m 진입에서 1회 */
export function cameraLeadDistM(speedKmh, cfg = CAM_ENGINE) {
  const trig = +cfg.TRIGGER_M;
  return Math.max(10, Math.min(500, trig > 0 ? trig : 100));
}
export function cameraVectorCheck(lat, lng, headingDeg, cam, cfg = CAM_ENGINE) {
  if (!cam || cam.lat == null || cam.lng == null) return { ok: false, reason: "no_coord" };
  const dM = haversineKm(lat, lng, cam.lat, cam.lng) * 1000;
  const brg = bearingDeg(lat, lng, cam.lat, cam.lng);
  const ang = _angDiff(brg, headingDeg);
  const along = dM * Math.cos((ang * Math.PI) / 180);
  const lateral = Math.abs(dM * Math.sin((ang * Math.PI) / 180));
  if (along <= 0) return { ok: false, reason: "behind", dM, along, lateral, ang };
  if (lateral > cfg.CORRIDOR_M) return { ok: false, reason: "lateral", dM, along, lateral, ang };
  if (ang > cfg.CONE_DEG) return { ok: false, reason: "cone", dM, along, lateral, ang };
  if (cam.dir != null && isFinite(+cam.dir)) {
    const dirDiff = _angDiff(cam.dir, headingDeg);
    if (dirDiff >= cfg.OPPOSITE_DEG) return { ok: false, reason: "opposite", dM, along, lateral, ang, dirDiff };
    if (dirDiff > cfg.DIR_TOL_DEG) return { ok: false, reason: "dir_mismatch", dM, along, lateral, ang, dirDiff };
  }
  return { ok: true, dM, along, lateral, ang };
}
export function createCameraAlertEngine(custom = {}) {
  const cfg = { ...CAM_ENGINE, ...(custom || {}) };
  let session = null; /* {id, lat, lng, limit, warnedAt, over, overSince, passed, merged} */
  let lastPassAt = 0;
  function reset() { session = null; lastPassAt = 0; }
  function dedupe(cands) {
    const sorted = cands.slice().sort((a, b) => a.dM - b.dM);
    const out = [];
    for (const c of sorted) {
      if (out.some((o) => haversineKm(o.cam.lat, o.cam.lng, c.cam.lat, c.cam.lng) * 1000 <= cfg.DEDUPE_M)) continue;
      out.push(c);
    }
    return out;
  }
  function state() { return session ? { ...session } : null; }
  function update({ lat, lng, speedKmh = 0, heading = null, cameras = [], now = Date.now() } = {}) {
    const speed = Math.max(0, +speedKmh || 0);
    const res = { level: null, cam: null, distM: 0, limit: 0, speed, over: false, leadM: cameraLeadDistM(speed, cfg), event: null, merged: 0, passChime: false, centerExpand: false, overMs: 0, session: !!session };
    if (lat == null || lng == null || heading == null || !isFinite(+heading)) { return res; }
    const hd = (((+heading) % 360) + 360) % 360;
    const lead = res.leadM;
    /* 1) 기존 세션: 통과/이탈 판정 */
    if (session) {
      const s = session;
      const dM = haversineKm(lat, lng, s.lat, s.lng) * 1000;
      const brg = bearingDeg(lat, lng, s.lat, s.lng);
      const ang = _angDiff(brg, hd);
      const lateral = Math.abs(dM * Math.sin((ang * Math.PI) / 180));
      const behind = dM * Math.cos((ang * Math.PI) / 180) <= 0;
      if (!s.passed && behind && ang >= cfg.PASS_ANGLE_DEG && dM >= cfg.PASS_MIN_M && dM <= cfg.PASS_MAX_M && (now - lastPassAt) > cfg.COOLDOWN_MS) {
        s.passed = true; lastPassAt = now; res.passChime = true; res.event = "pass";
      }
      /* 세션 해제: 통과 후 충분히 멀어졌거나, 이미 지나쳤는데 통과음 조건을 벗어난 경우 · 옆으로 크게 벗어난 경우만 */
      const releasePassed = s.passed && (dM > 70 || lateral > 70);
      const releaseMissed = !s.passed && behind && dM > cfg.PASS_MAX_M;
      const releaseSide = lateral > 120 && dM > cfg.PASS_MAX_M;
      if (releasePassed || releaseMissed || releaseSide) {
        session = null;
        res.session = false;
        if (s.passed) return res;
      }
    }
    /* 2) 저속 뮤트(<= 8km/h): 신호 대기·서행 중 무음. 단 세션은 유지해 재경고 반복 차단 */
    if (speed <= cfg.MUTE_KMH) { res.event = res.passChime ? "pass" : null; res.session = !!session; return res; }
    /* 3) 후보 벡터 필터 */
    const cands = [];
    for (const cam of cameras || []) {
      if (!cam) continue;
      const v = cameraVectorCheck(lat, lng, hd, cam, cfg);
      if (!v.ok) continue;
      if (v.dM > lead) continue;
      cands.push({ cam, dM: v.dM });
    }
    const merged = dedupe(cands);
    const hit = merged[0] || null;
    if (session && hit && haversineKm(session.lat, session.lng, hit.cam.lat, hit.cam.lng) * 1000 <= cfg.DEDUPE_M) {
      /* 같은 지점(중복 기둥 포함) 세션 유지 */
      const lim = hit.cam.limit || 50;
      const over = speed > lim;
      if (over && !session.over) { session.over = true; session.overSince = now; }
      if (!over) { session.over = false; session.overSince = 0; }
      session.over && (res.overMs = now - (session.overSince || now));
      res.level = over ? "over" : "warn"; res.cam = hit.cam; res.distM = Math.round(hit.dM); res.limit = lim; res.over = over; res.overMs = session.over ? now - (session.overSince || now) : 0; res.centerExpand = over && res.overMs >= cfg.OVER_HOLD_MS; res.merged = cands.length; res.session = true;
      return res;
    }
    if (!hit) { res.session = !!session; return res; }
    if (!session) {
      const lim = hit.cam.limit || 50;
      const over = speed > lim;
      session = { id: hit.cam.id || `cam_${hit.cam.lat}_${hit.cam.lng}`, lat: hit.cam.lat, lng: hit.cam.lng, limit: lim, warnedAt: now, over, overSince: over ? now : 0, passed: false, merged: merged.length };
      res.level = over ? "over" : "warn"; res.cam = hit.cam; res.distM = Math.round(hit.dM); res.limit = lim; res.over = over; res.event = "warn"; res.merged = cands.length; res.session = true; res.centerExpand = false; res.overMs = 0;
      return res;
    }
    /* 다른 카메라가 더 가까워졌을 때는 같은 구간 안 중복만 통합하고 새 세션으로 교체 금지 */
    res.session = true;
    return res;
  }
  return { cfg, update, reset, state, leadDistM: (s) => cameraLeadDistM(s, cfg) };
}
