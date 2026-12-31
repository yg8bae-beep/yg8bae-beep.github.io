import{haversineKm,bearingDeg,clamp}from"./util.js";export const RULES={HARSH_DV_PER_SEC:22,HARSH_BRAKE_DV_PER_SEC:22,HARSH_ACCEL_MIN_SPEED:15,HARSH_START_FROM:4,HARSH_START_TO:30,HARSH_START_WINDOW_MS:1500,HARSH_BRAKE_MIN_PREV:15,HARSH_MAX_ACCURACY_M:25,HARSH_CONFIRM_SAMPLES:2,PHONE_USE_MIN_SPEED:10,CAMERA_ALERT_KM:0.5,EVENT_DEBOUNCE_MS:3000,PHONE_DEBOUNCE_MS:5000,MAX_ACCURACY_M:120,};export const PENALTY={harshStart:4,harshAccel:3,harshBrake:5,phoneUse:8};export const EVENT_LABEL={harshStart:"\uae09\ucd9c\ubc1c",harshAccel:"\uae09\uac00\uc18d",harshBrake:"\uae09\uc815\uac70",phoneUse:"\uc8fc\ud589 \uc911 \ud3f0 \uc870\uc791",};export function emptyCounts(){return{harshStart:0,harshAccel:0,harshBrake:0,phoneUse:0};}export function scoreOf(counts={}){const p=(counts.harshStart||0)*PENALTY.harshStart+(counts.harshAccel||0)*PENALTY.harshAccel+(counts.harshBrake||0)*PENALTY.harshBrake+(counts.phoneUse||0)*PENALTY.phoneUse;return clamp(100-p,0,100);}export function gradeOf(score){if(score>=90)return{label:"\uc6b0\uc218",tone:"good"};if(score>=75)return{label:"\uc591\ud638",tone:"ok"};if(score>=60)return{label:"\uc8fc\uc758",tone:"warn"};return{label:"\uc704\ud5d8",tone:"bad"};}export function emptyStats(){return{distanceKm:0,maxSpeed:0,score:100,counts:emptyCounts(),tripTimeSec:0};}export function createTripTracker({onEvent}={}){let prev=null;let distAnchor=null; let active=false;let startedAt=null;let lastT=null;let distanceKm=0;let maxSpeed=0;let lastSpeed=0;const counts=emptyCounts();const lastEventAt={};const log=[];let lowSpeedAt=null;let harshCandidate=null;function emit(type,t,detail=""){const gap=type==="phoneUse"?RULES.PHONE_DEBOUNCE_MS:RULES.EVENT_DEBOUNCE_MS;if(lastEventAt[type]&&t-lastEventAt[type]<gap)return;lastEventAt[type]=t;counts[type]+=1;const ev={type,t,detail,label:EVENT_LABEL[type]};log.unshift(ev);if(log.length>30)log.pop();if(onEvent)onEvent(ev);}function start(t=Date.now()){active=true;startedAt=t;lastT=t;prev=null;distAnchor=null;lowSpeedAt=null;harshCandidate=null;return stats();}function addFix({lat,lng,speedKmh=null,accuracy=10,t=Date.now(),motion=null}){const speed=Math.max(0,Number(speedKmh)||0);const accNow=accuracy==null?10:Number(accuracy);const lowAcc=!(accNow<=RULES.HARSH_MAX_ACCURACY_M);const walking=motion==="walking";if(speed<=RULES.HARSH_START_FROM)lowSpeedAt=t;let dt=1;if(prev){dt=Math.max(0.2,(t-prev.t)/1000);const lowAccPrev=prev.lowAcc===true;const accOk=accuracy==null||accuracy<=RULES.MAX_ACCURACY_M;if(accOk){const d=haversineKm(prev.lat,prev.lng,lat,lng);const impliedKmh=(d/dt)*3600;if(impliedKmh<220){ if(!distAnchor){distAnchor={lat,lng};}else{const seg=haversineKm(distAnchor.lat,distAnchor.lng,lat,lng);const _mv=speed>=5; const thr=(_mv?Math.max(3,0.5*Math.min(accNow>0?accNow:10,60)):Math.max(6,1.5*Math.min(accNow>0?accNow:10,60)))/1000;if(seg>=thr){distanceKm+=seg;distAnchor={lat,lng};}}}}const dv=speed-prev.speed;const dvPerSec=dv/dt;if(!walking){if(lowAcc||lowAccPrev){harshCandidate=null;}else if(lowSpeedAt!=null&&(t-lowSpeedAt)<=RULES.HARSH_START_WINDOW_MS&&prev.speed<RULES.HARSH_START_TO&&speed>=RULES.HARSH_START_TO){emit("harshStart",t,`0 → ${Math.round(speed)}km/h`);lowSpeedAt=null;harshCandidate=null;}else if(dvPerSec>=RULES.HARSH_DV_PER_SEC&&speed>=RULES.HARSH_ACCEL_MIN_SPEED){if(harshCandidate&&harshCandidate.dir==="accel"){emit("harshAccel",t,`+${Math.round(dv)}km/h/초`);harshCandidate=null;}else harshCandidate={dir:"accel",at:t};}else if(prev.speed>=RULES.HARSH_BRAKE_MIN_PREV&&dvPerSec<=-RULES.HARSH_BRAKE_DV_PER_SEC){if(harshCandidate&&harshCandidate.dir==="brake"){emit("harshBrake",t,`${Math.round(dv)}km/h/초`);harshCandidate=null;}else harshCandidate={dir:"brake",at:t};}else{harshCandidate=null;}}}if(!walking&&speed>maxSpeed&&(accuracy==null||accuracy<=RULES.MAX_ACCURACY_M))maxSpeed=speed;lastSpeed=speed;lastT=t;prev={lat,lng,t,speed,lowAcc};return stats();}function registerTouch(t=Date.now(),motion=null){if(!active||lastSpeed<RULES.PHONE_USE_MIN_SPEED)return false;if(motion==="walking")return false;emit("phoneUse",t,`${Math.round(lastSpeed)}km/h로 주행 중`);return true;}function stop(t=Date.now()){active=false;if(t)lastT=t;return stats();}function stats(){const end=lastT||startedAt||Date.now();return{active,distanceKm,maxSpeed,score:scoreOf(counts),counts:{...counts},tripTimeSec:startedAt?Math.max(0,(end-startedAt)/1000):0,speed:lastSpeed,events:log.slice(),};}return{start,addFix,registerTouch,stop,stats,get active(){return active;}};}export function createSimDriver(route,speeds){let pos=[route[0][0],route[0][1]];let targetIdx=1;let step=0;function next(){const speedKmh=speeds[Math.min(step,speeds.length-1)];step+=1;let remaining=speedKmh/3600;let guard=0;while(remaining>0&&guard++<20){const target=route[targetIdx%route.length];const d=haversineKm(pos[0],pos[1],target[0],target[1]);if(d<=remaining){pos=[target[0],target[1]];remaining-=d;targetIdx=(targetIdx+1)%route.length;}else{const f=remaining/d;pos=[pos[0]+(target[0]-pos[0])*f,pos[1]+(target[1]-pos[1])*f];remaining=0;}}const target=route[targetIdx%route.length];const heading=bearingDeg(pos[0],pos[1],target[0],target[1]);const done=step>=speeds.length;return{lat:pos[0],lng:pos[1],speedKmh,heading,step,done};}return{next};}export function nearestCamera(lat,lng,cameras=[]){let best=null;for(const cam of cameras){const d=haversineKm(lat,lng,cam.lat,cam.lng);if(d<=RULES.CAMERA_ALERT_KM&&(!best||d<best.distKm))best={cam,distKm:d};}return best;}export const GPS_FILTER={GOOD_ACCURACY_M:50,LOW_IMPROVE_M:5,MAX_SPEED_KMH:200,SPIKE_MIN_M:100,FIRST_MAX_ACCURACY_M:2000,SPIKE_CONFIRM_MS:12000,};export function gpsAccuracyInfo(acc){const a=Number(acc);if(!Number.isFinite(a)||a<=0)return{level:"unknown",label:"GPS \ub300\uae30",low:false};const m=Math.round(a);if(m<=20)return{level:"high",label:`±${m}m`,low:false};if(m<=50)return{level:"ok",label:`±${m}m`,low:false};return{level:"low",label:`±${m}m`,low:true};}export function createGpsFilter(opts={}){const cfg={...GPS_FILTER,...opts};let cur=null;let spike=null;let accepted=0,rejected=0,lastReason="none";const distM=(a,b)=>haversineKm(a.lat,a.lng,b.lat,b.lng)*1000;function push(fix){const now=Number.isFinite(+fix?.at)?+fix.at:Date.now();const lat=+fix?.lat,lng=+fix?.lng;let acc=Number(fix?.accuracy);if(!Number.isFinite(acc)||acc<=0)acc=999;if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){rejected+=1;lastReason="invalid";return{accept:false,reason:"invalid",pos:cur?{...cur}:null};}const next={lat,lng,accuracy:acc,at:now};if(!cur){if(acc>cfg.FIRST_MAX_ACCURACY_M){rejected+=1;lastReason="first-too-poor";return{accept:false,reason:"first-too-poor",pos:null};}cur=next;accepted+=1;lastReason="first";spike=null;return{accept:true,reason:"first",pos:{...cur},snap:true};}const prev=cur;const dtSec=Math.max(1,(now-(prev.at||now))/1000);const d=distM(prev,next); if(acc>cfg.GOOD_ACCURACY_M&&acc>prev.accuracy+30){rejected+=1;lastReason="low-accuracy";return{accept:false,reason:"low-accuracy",pos:{...prev}};}const allowed=Math.max(cfg.SPIKE_MIN_M,(cfg.MAX_SPEED_KMH/3.6)*dtSec+prev.accuracy+acc);if(d>allowed){if(spike&&distM(spike,next)<=Math.max(30,acc*2)&&now-spike.at<=cfg.SPIKE_CONFIRM_MS){cur=next;accepted+=1;lastReason="spike-confirmed";spike=null;return{accept:true,reason:"spike-confirmed",pos:{...cur},snap:true};}spike={lat,lng,accuracy:acc,at:now};rejected+=1;lastReason="spike-hold";return{accept:false,reason:"spike-hold",pos:{...prev}};}spike=null;let outLat=lat,outLng=lng,smoothed=false;if(d<Math.max(4,Math.min(prev.accuracy,acc)*1.2)){const alpha=clamp(0.35+d/Math.max(1,acc*3),0.35,1);if(alpha<0.999){outLat=prev.lat+(lat-prev.lat)*alpha;outLng=prev.lng+(lng-prev.lng)*alpha;smoothed=true;}}cur={lat:outLat,lng:outLng,accuracy:acc,at:now};accepted+=1;lastReason=smoothed?"smoothed":"good";return{accept:true,reason:lastReason,pos:{...cur},snap:!smoothed,smoothed};}return{push,reset(){cur=null;spike=null;},current(){return cur?{...cur}:null;},stats(){return{accepted,rejected,lastReason,accuracy:cur?cur.accuracy:null,good:!!(cur&&cur.accuracy<=cfg.GOOD_ACCURACY_M)};},cfg,};}



export const CAM_ENGINE_V120_ORIGIN = "v4.3.119 geo.js sha256 11e58d5c1f7c87684e879921ccd13ab6f40ad4b44682d9dde317c3f69d45e94a";

export const CAM_ENGINE = {
  TRIGGER_M: 300, MIN_M: 80, MAX_M: 500, LEAD_PER_SEC: 13.5, LEAD_SEC_MIN: 12, LEAD_SEC_MAX: 15,
  CORRIDOR_M: 35, CORRIDOR_GROW: 0.12, CORRIDOR_MAX: 75, CONE_DEG: 60,
  REAR_CONE_DEG: 90,   /* v4.3.124: 후방 카메라 허용각 ±90° (기존 ±60°) */
  DIR_TOL_DEG: 45, OPPOSITE_DEG: 120, DEDUPE_M: 50,
  PASS_MIN_M: 12, PASS_MAX_M: 60, PASS_ANGLE_DEG: 100,
  PASS_RECEDE_STEPS: 2, PASS_RECEDE_M: 15,   /* v4.3.124: 접근 후 2회 연속 + 15m 이상 멀어져야 통과(진동 오판 0) */
  WARN_MIN_KMH: 20, WARN_MIN_RATIO: 0.6,     /* v4.3.124: warn(비과속) 최소 속도 = max(20, 제한×0.6) — 저속 warn 도배 차단 */
  MUTE_KMH: 8, REARM_M: 150, REARM_MS: 25000, STALE_MS: 20000,
  OVER_HOLD_MS: 2000, APPROACH_SLACK_M: 8, COOLDOWN_MS: 30000, RELEASE_M: 90,
  /* v4.3.125 C-07: 과속(over) 판정은 제한속도 + offset(경고 기준)으로 통일 — 빅알림/dataset.over 와 같은 식 */
  OVER_OFFSET: 0,
};

function angDiff(a, b) {
  const d = Math.abs((((+a || 0) - (+b || 0)) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}

export function cameraLeadDistM(speedKmh, cfg = CAM_ENGINE) {
  const trig = +cfg.TRIGGER_M;
  return Math.max(10, Math.min(500, trig > 0 ? trig : 100));
}

/* v4.3.126 TW-01: 단속 방위 판독 — bearing(선택 필드, 단속 대상 차량의 진행 방위 도) 우선, 없으면 종전 dir.
   데이터에 방향이 없으면(현 45,961대 전부 null) null → 종전처럼 cone/corridor 판정만. */
export function camEnforceBearingOf(cam) {
  if (!cam) return null;
  const raw = (cam.bearing != null && cam.bearing !== "") ? cam.bearing : cam.dir;
  if (raw == null || raw === "" || !isFinite(+raw)) return null;
  return (((+raw) % 360) + 360) % 360;
}

export function cameraVectorCheck(lat, lng, headingDeg, cam, cfg = CAM_ENGINE) {
  if (!cam || cam.lat == null || cam.lng == null) return { ok: false, reason: "no_coord" };
  /* v4.3.126 TW-01: twoWay = 진짜 양방향 단속(이름 양방향/전후방)만 true.
     isRear(cone ±90°) 는 후방(type rear) 또는 twoWay 만. */
  const twoWay = cam.twoWay === true;
  const isRear = !!cam && (cam.type === "rear" || twoWay);
  const coneDeg = isRear ? Math.max(cfg.CONE_DEG, cfg.REAR_CONE_DEG || 90) : cfg.CONE_DEG;
  const dM = haversineKm(lat, lng, cam.lat, cam.lng) * 1000;
  const brg = bearingDeg(lat, lng, cam.lat, cam.lng);
  const ang = angDiff(brg, headingDeg);
  const along = dM * Math.cos((ang * Math.PI) / 180);
  const lateral = Math.abs(dM * Math.sin((ang * Math.PI) / 180));
  /* v4.3.125 C-05: 후방(±90°) 도 측방 한계는 도로 corridor(35~75m) 그대로 — 측방 250m 평행도로·옆 골목 오탐 차단 */
  let latLimit = Math.min(cfg.CORRIDOR_MAX, cfg.CORRIDOR_M + cfg.CORRIDOR_GROW * Math.min(dM, 600));
  if (along <= 0) return { ok: false, reason: "behind", dM, along, lateral, ang, latLimit };
  if (lateral > latLimit) return { ok: false, reason: "lateral", dM, along, lateral, ang, latLimit };
  if (ang > coneDeg) return { ok: false, reason: "cone", dM, along, lateral, ang, latLimit };
  /* v4.3.126 TW-01 방향 필터:
     · twoWay === true (진짜 양방향 단속) → 방향 제한 없음 (양쪽 진행 방향 모두 경보)
     · 단방향 카메라(twoWay !== true) 에 bearing/dir 이 있으면 정방향(±DIR_TOL_DEG)만 경보.
       종전 후방 분기(eff = min(dirDiff, 180-dirDiff) > REAR_CONE_DEG)는 eff 가 항상 0~90 이라 절대 거절할 수 없는
       무력 코드였음 → 단방향은 정방향만으로 교정.
     · bearing/dir 없음(현 데이터 전부) → 종전처럼 cone/corridor 판정만 (방향 미상은 양쪽 경보 유지, 안전 우선). */
  const enforceBearing = camEnforceBearingOf(cam);
  if (!twoWay && enforceBearing != null) {
    const dirDiff = angDiff(enforceBearing, headingDeg);
    if (dirDiff > cfg.DIR_TOL_DEG) {
      return { ok: false, reason: dirDiff >= cfg.OPPOSITE_DEG ? "opposite" : "dir_mismatch", dM, along, lateral, ang, dirDiff, enforceBearing, latLimit, coneDeg };
    }
  }
  return { ok: true, dM, along, lateral, ang, latLimit, coneDeg, enforceBearing, twoWay };
}

/* v4.3.125 C-03: GPS 속도 스파이크(예: 129km/h) 클램프.
   - 직전 속도 대비 maxAcc*dt+5 km/h 이상 급증하면 스파이크로 의심
   - 상한 = min(직전속도 + maxAcc*dt, max(이동거리 기반 속도, 직전속도 - maxAcc*dt))
   - 정상 주행(이동거리 기반 = 직전속도 부근)은 그대로 통과, 스파이크만 실제 이동속도로 되돌린다. */
export function clampSpeedSpike(rawKmh, prevKmh, dtSec, dM, opts = {}) {
  const raw = Math.max(0, +rawKmh || 0);
  const prev = Math.max(0, +prevKmh || 0);
  const dt = Math.max(0.5, +dtSec || 0.5);
  const maxAcc = opts.maxAcc == null ? 10 : +opts.maxAcc;
  const spikeMin = opts.spikeMinKmh == null ? 60 : +opts.spikeMinKmh;
  const out = { v: raw, clamped: false, implied: null, cap: null };
  /* 60km/h 미만 또는 완만한 가속(초당 15km/h + 10 여유 이내)은 스파이크가 아니다 — 정상 가속/저속 출발 보존 */
  if (raw < spikeMin || !(raw - prev > 15 * dt + 10)) return out;
  let implied = null;
  if (dM != null && isFinite(+dM) && +dM >= 0) implied = (+dM / dt) * 3.6;
  out.implied = implied == null ? null : Math.round(implied * 10) / 10;
  let cap = prev + maxAcc * dt;
  if (implied != null) cap = Math.min(cap, Math.max(implied, prev - maxAcc * dt));
  cap = Math.max(0, cap);
  out.cap = Math.round(cap * 10) / 10;
  if (raw > cap) { out.v = out.cap; out.clamped = true; }
  return out;
}

export function createCameraAlertEngine(custom = {}) {
  const cfg = { ...CAM_ENGINE, ...(custom || {}) };
  const st = new Map();
  let warnedAny = 0;

  const keyOf = (cam) => cam.id || `cam_${cam.lat}_${cam.lng}`;
  function stateOf(cam) {
    const id = keyOf(cam);
    let s = st.get(id);
    if (!s) {
      s = { id, lat: cam.lat, lng: cam.lng, limit: cam.limit > 0 ? cam.limit : 0, lastD: null, minD: Infinity,
            lastSeen: 0, passed: false, passedAt: 0, over: false, overSince: 0, warned: false, rearmedAt: 0 };
      st.set(id, s);
    }
    return s;
  }
  function prune(now) {
    for (const [id, s] of st) {
      const idle = now - (s.lastSeen || 0);
      if (idle > cfg.STALE_MS * 4) { st.delete(id); continue; }
      /* v4.3.124: passed 자동 해제는 제거 — 쿨다운(COOLDOWN_MS) 중 재경보 방지. 재무장은 다시 추적 범위에 들어왔을 때 track 루프가 판단 */
    }
  }
  function dedupe(cands) {
    const sorted = cands.slice().sort((a, b) => a.dM - b.dM);
    const out = [];
    for (const c of sorted) {
      if (out.some((o) => haversineKm(o.cam.lat, o.cam.lng, c.cam.lat, c.cam.lng) * 1000 <= cfg.DEDUPE_M)) continue;
      out.push(c);
    }
    return out;
  }
  function reset() { st.clear(); warnedAny = 0; }

  function update({ lat, lng, speedKmh = 0, heading = null, cameras = [], now = Date.now() } = {}) {
    const speed = Math.max(0, +speedKmh || 0);
    const lead = cameraLeadDistM(speed, cfg);
    const res = { level: null, cam: null, distM: 0, limit: 0, speed, over: false, leadM: lead, event: null,
                  merged: 0, passChime: false, centerExpand: false, overMs: 0, session: st.size > 0,
                  approach: false, rearmed: false, seen: 0 };
    if (lat == null || lng == null || heading == null || !isFinite(+heading)) return res;
    const hd = (((+heading) % 360) + 360) % 360;
    prune(now);

     
    const track = [];
    const trackR = Math.max(lead, cfg.REARM_M) + 80;
    for (const cam of cameras || []) {
      if (!cam || cam.lat == null || cam.lng == null) continue;
      const dM = haversineKm(lat, lng, cam.lat, cam.lng) * 1000;
      if (dM > trackR) continue;
      track.push({ cam, dM });
    }
    /* v4.3.124 — 후보 판정을 먼저 계산: 벡터(방향·차로)를 통과한 카메라만 "진짜 접근"으로 인정 */
    const cands = [];
    for (const t of track) {
      const s = stateOf(t.cam);
      const v = cameraVectorCheck(lat, lng, hd, t.cam, cfg);
      if (v.ok) s.hadVectorOk = now;
      if (t.dM > lead || !v.ok) continue;
      const prevD = s.prevD != null && now - (s.prevSeen || 0) <= cfg.STALE_MS ? s.prevD : null;
      const approach = prevD == null ? true : t.dM <= prevD + cfg.APPROACH_SLACK_M;
      cands.push({ cam: t.cam, dM: t.dM, approach, ang: v.ang, lateral: v.lateral });
    }
    let passChime = false, rearmed = false;
    const passIds = [], rearmedIds = [];
    for (const t of track) {
      const s = stateOf(t.cam);
      /* v4.3.124 — cam.pass 오판정(218m 경보 직후 같은 초 pass → 2초 뒤 재발화) 차단:
         · 같은 카메라 쿨다운(COOLDOWN_MS) 중에는 재무장·재경보 금지
         · 통과는 "최근 벡터 통과(같은 도로)" + PASS_MAX_M 이내 접근 + 2회 연속·15m 이상 멀어짐일 때만 */
      if (s.passed) {
        const cooled = now - (s.passedAt || 0) >= cfg.COOLDOWN_MS;
        if (cooled && t.dM >= cfg.REARM_M) {
          s.passed = false; s.minD = Infinity; s.warned = false; s.rearmedAt = now; s.recedeCount = 0; s.recedeFrom = null;
          rearmed = true; rearmedIds.push(s.id);
        }
      }
      if (!s.passed) {
        /* v4.3.125 C-06: 정지·저속(MUTE_KMH 이하) 중 GPS 드리프트는 "통과"로 세지 않는다 (통과 차임 + 30초 무음 오판정 차단) */
        if (speed > cfg.MUTE_KMH) {
          if (s.lastD != null && t.dM > s.lastD + 0.5) {
            if (s.recedeFrom == null) s.recedeFrom = s.lastD;
            s.recedeCount = (s.recedeCount || 0) + 1;
          } else { s.recedeCount = 0; s.recedeFrom = null; }
          const vecFresh = s.hadVectorOk && now - s.hadVectorOk <= cfg.STALE_MS;
          if (vecFresh && (s.recedeCount || 0) >= cfg.PASS_RECEDE_STEPS && s.recedeFrom != null && s.recedeFrom <= cfg.PASS_MAX_M
              && s.minD <= cfg.PASS_MAX_M && t.dM - s.recedeFrom >= cfg.PASS_RECEDE_M) {
            s.passed = true; s.passedAt = now; passChime = true; passIds.push(s.id);
          }
        } else { s.recedeCount = 0; s.recedeFrom = null; }
      }
      s.minD = Math.min(s.minD, t.dM);
      s.lastD = t.dM; s.lastSeen = now; if (t.cam.limit > 0) s.limit = t.cam.limit;
    }

    for (const t of track) {
      const s = stateOf(t.cam);
      s.prevD = t.dM; s.prevSeen = now;
    }
    /* 쿨다운 중(통과 직후) 카메라는 후보에서 제외 — 같은 카메라 재경보 금지 */
    const merged = dedupe(cands.filter((c) => c.approach && !(st.get(keyOf(c.cam)) || {}).passed));
    res.merged = merged.length;
    res.seen = cands.length;
    res.passChime = passChime;
    res.passIds = passIds;
    res.rearmedIds = rearmedIds;
    res.rearmed = rearmed;

    const hit = merged[0] || null;
    if (!hit) { res.session = st.size > 0; return res; }

    const s = stateOf(hit.cam);
    /* v4.3.125 C-11: 제한속도 미상(limit 0)은 50으로 지어내지 않는다 — over 판정 없이 warn 만.
       v4.3.125 C-07: over 기준은 제한속도 + offset(기본 3) — 빅알림·dataset.over 와 같은 식. */
    const lim = hit.cam.limit > 0 ? hit.cam.limit : 0;
    const limKnown = lim > 0;
    const over = limKnown && speed > lim + (+cfg.OVER_OFFSET || 0);
    if (over && !s.over) { s.over = true; s.overSince = now; }
    if (!over) { s.over = false; s.overSince = 0; }

    res.cam = hit.cam; res.distM = Math.round(hit.dM); res.limit = lim; res.over = over;
    res.overMs = s.over ? now - (s.overSince || now) : 0;
    res.centerExpand = over && res.overMs >= cfg.OVER_HOLD_MS;
    res.approach = true;
    res.session = true;

    if (speed <= cfg.MUTE_KMH) {           
      res.level = null;
      return res;
    }
    if (over) {
      res.level = "over";
    } else {
      /* v4.3.124 — 저속 warn 도배 차단: 비과속 안내는 제한속도의 60%(최소 20km/h) 이상 접근할 때만 */
      const warnMin = limKnown ? Math.min(lim, Math.max(+cfg.WARN_MIN_KMH || 20, Math.round(lim * (+cfg.WARN_MIN_RATIO || 0.6)))) : 20;
      if (speed < warnMin) { res.level = null; res.warnSkipped = "slow"; return res; }
      res.level = "warn";
    }
    if (s.rearmedAt && now - s.rearmedAt <= 1500) res.event = "rearm";
    if (!s.warned) { s.warned = true; warnedAny += 1; if (!res.event) res.event = "warn"; }
    return res;
  }

  return {
    cfg, update, reset, leadDistM: (s) => cameraLeadDistM(s, cfg),
    state: (id) => (id ? (st.get(id) ? { ...st.get(id) } : null) : [...st.values()].map((s) => ({ ...s }))),
    stats: () => ({ tracked: st.size, warned: warnedAny }),
  };
}
