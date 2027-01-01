import{haversineKm,bearingDeg,clamp}from"./util.js";export const RULES={HARSH_DV_PER_SEC:22,HARSH_BRAKE_DV_PER_SEC:22,HARSH_ACCEL_MIN_SPEED:15,HARSH_START_FROM:4,HARSH_START_TO:30,HARSH_START_WINDOW_MS:1500,HARSH_BRAKE_MIN_PREV:15,HARSH_MAX_ACCURACY_M:25,HARSH_CONFIRM_SAMPLES:2,PHONE_USE_MIN_SPEED:10,CAMERA_ALERT_KM:0.5,EVENT_DEBOUNCE_MS:3000,PHONE_DEBOUNCE_MS:5000,MAX_ACCURACY_M:120,TRIP_MAX_ACCURACY_M:25,TRIP_MOVE_MIN_KMH:6,TRIP_GATE_MIN_M:8,TRIP_GATE_ACC_K:0.8,TRIP_SUSTAIN_MIN_M:8,TRIP_SUSTAIN_ACC_K:0.4,TRIP_SUSTAIN_MIN_KMH:8,};export const PENALTY={harshStart:4,harshAccel:3,harshBrake:5,phoneUse:8};export const EVENT_LABEL={harshStart:"\uae09\ucd9c\ubc1c",harshAccel:"\uae09\uac00\uc18d",harshBrake:"\uae09\uc815\uac70",phoneUse:"\uc8fc\ud589 \uc911 \ud3f0 \uc870\uc791",};export function emptyCounts(){return{harshStart:0,harshAccel:0,harshBrake:0,phoneUse:0};}export function scoreOf(counts={}){const p=(counts.harshStart||0)*PENALTY.harshStart+(counts.harshAccel||0)*PENALTY.harshAccel+(counts.harshBrake||0)*PENALTY.harshBrake+(counts.phoneUse||0)*PENALTY.phoneUse;return clamp(100-p,0,100);}export function gradeOf(score){if(score>=90)return{label:"\uc6b0\uc218",tone:"good"};if(score>=75)return{label:"\uc591\ud638",tone:"ok"};if(score>=60)return{label:"\uc8fc\uc758",tone:"warn"};return{label:"\uc704\ud5d8",tone:"bad"};}export function emptyStats(){return{distanceKm:0,maxSpeed:0,score:100,counts:emptyCounts(),tripTimeSec:0};}export function createTripTracker({onEvent}={}){let prev=null;let distAnchor=null; let active=false;let startedAt=null;let lastT=null;let distanceKm=0;let maxSpeed=0;let lastSpeed=0;const counts=emptyCounts();const lastEventAt={};const log=[];const trail=[];let lowSpeedAt=null;let harshCandidate=null;function emit(type,t,detail=""){const gap=type==="phoneUse"?RULES.PHONE_DEBOUNCE_MS:RULES.EVENT_DEBOUNCE_MS;if(lastEventAt[type]&&t-lastEventAt[type]<gap)return;lastEventAt[type]=t;counts[type]+=1;const ev={type,t,detail,label:EVENT_LABEL[type]};log.unshift(ev);if(log.length>30)log.pop();if(onEvent)onEvent(ev);}function start(t=Date.now()){active=true;startedAt=t;lastT=t;prev=null;distAnchor=null;lowSpeedAt=null;harshCandidate=null;trail.length=0;return stats();}function resetDayStats(t=Date.now()){/* v4.3.130 TB-301: 06:00 영업일 롤오버 — 트립 통계만 새 영업일 기준으로 리셋(활성 유지) */distanceKm=0;maxSpeed=0;lastT=t;distAnchor=null;prev=null;lowSpeedAt=null;harshCandidate=null;trail.length=0;for(const k in counts)counts[k]=0;for(const k in lastEventAt)delete lastEventAt[k];log.length=0;}function addFix({lat,lng,speedKmh=null,accuracy=10,t=Date.now(),motion=null}){const speed=Math.max(0,Number(speedKmh)||0);const accNow=accuracy==null?10:Number(accuracy);const lowAcc=!(accNow<=RULES.HARSH_MAX_ACCURACY_M);const walking=motion==="walking";if(speed<=RULES.HARSH_START_FROM)lowSpeedAt=t;if(accNow<=RULES.TRIP_MAX_ACCURACY_M){trail.push({lat,lng,at:t});if(trail.length>3)trail.shift();}else{trail.length=0;}let dt=1;if(prev){dt=Math.max(0.2,(t-prev.t)/1000);const lowAccPrev=prev.lowAcc===true;const accOk=accuracy==null||accuracy<=RULES.MAX_ACCURACY_M;if(accOk){/* v4.3.130 TB-702: 거리 게이트 — accuracy<=25m · 정지(<=6km/h) 0 · 연속 2틱 이상 실제 전진 · distance>=max(8m, accuracy*0.8) */const d=haversineKm(prev.lat,prev.lng,lat,lng);const impliedKmh=(d/dt)*3600;const accG=Math.min(60,accNow>0?accNow:10);const _mv=speed>=RULES.TRIP_MOVE_MIN_KMH&&accNow<=RULES.TRIP_MAX_ACCURACY_M;if(!_mv){if(distAnchor){/* v4.3.132 G-09: 정지로 게이트가 닫히기 전까지 쌓인 구간(마지막 통과 이후~직전 fix)을 표시속도 적분으로 마감 */const _dtE=Math.max(0,Math.min(60,(prev.t-(distAnchor.at==null?prev.t:distAnchor.at))/1000));if(_dtE>=0.2){const _vE=(Math.max(0,+distAnchor.v||0)+Math.max(0,prev.speed||0))/2;distanceKm+=_vE*_dtE/3600;}}distAnchor=null;}else if(impliedKmh>=220){distAnchor=null;}else if(impliedKmh>=RULES.TRIP_MOVE_MIN_KMH&&trail.length===3){const spanM=haversineKm(trail[0].lat,trail[0].lng,lat,lng)*1000;const spanDt=Math.max(0.5,(t-trail[0].at)/1000);const spanKmh=(spanM/spanDt)*3600;if(spanM>=Math.max(RULES.TRIP_SUSTAIN_MIN_M,RULES.TRIP_SUSTAIN_ACC_K*accG)&&spanKmh>=RULES.TRIP_SUSTAIN_MIN_KMH){if(!distAnchor){distAnchor={lat,lng,at:prev.t,v:prev.speed};}else{const seg=haversineKm(distAnchor.lat,distAnchor.lng,lat,lng);const gateM=Math.max(RULES.TRIP_GATE_MIN_M,RULES.TRIP_GATE_ACC_K*accG);if(seg*1000>=gateM){/* v4.3.132 G-09: 위치 변위(seg) 대신 두 fix 구간 표시속도 적분으로 적립 — GPS 위치 노이즈가 거리를 부풀리는 양의 편향 제거(정지 0 유지: 게이트 통과 시에만 적립) */const _dtA=Math.max(0.2,Math.min(60,(t-(distAnchor.at==null?t:distAnchor.at))/1000));const _vAvg=(Math.max(0,+distAnchor.v||speed)+Math.max(0,speed))/2;distanceKm+=_vAvg*_dtA/3600;distAnchor={lat,lng,at:t,v:speed};}}}}}const dv=speed-prev.speed;const dvPerSec=dv/dt;if(!walking){if(lowAcc||lowAccPrev){harshCandidate=null;}else if(lowSpeedAt!=null&&(t-lowSpeedAt)<=RULES.HARSH_START_WINDOW_MS&&prev.speed<RULES.HARSH_START_TO&&speed>=RULES.HARSH_START_TO){emit("harshStart",t,`0 → ${Math.round(speed)}km/h`);lowSpeedAt=null;harshCandidate=null;}else if(dvPerSec>=RULES.HARSH_DV_PER_SEC&&speed>=RULES.HARSH_ACCEL_MIN_SPEED){if(harshCandidate&&harshCandidate.dir==="accel"){emit("harshAccel",t,`+${Math.round(dv)}km/h/초`);harshCandidate=null;}else harshCandidate={dir:"accel",at:t};}else if(prev.speed>=RULES.HARSH_BRAKE_MIN_PREV&&dvPerSec<=-RULES.HARSH_BRAKE_DV_PER_SEC){if(harshCandidate&&harshCandidate.dir==="brake"){emit("harshBrake",t,`${Math.round(dv)}km/h/초`);harshCandidate=null;}else harshCandidate={dir:"brake",at:t};}else{harshCandidate=null;}}}if(!walking&&speed>maxSpeed&&(accuracy==null||accuracy<=RULES.MAX_ACCURACY_M))maxSpeed=speed;lastSpeed=speed;lastT=t;prev={lat,lng,t,speed,lowAcc};return stats();}function registerTouch(t=Date.now(),motion=null){if(!active||lastSpeed<RULES.PHONE_USE_MIN_SPEED)return false;if(motion==="walking")return false;emit("phoneUse",t,`${Math.round(lastSpeed)}km/h로 주행 중`);return true;}function stop(t=Date.now()){active=false;if(t)lastT=t;return stats();}function stats(){const end=lastT||startedAt||Date.now();return{active,distanceKm,maxSpeed,score:scoreOf(counts),counts:{...counts},tripTimeSec:startedAt?Math.max(0,(end-startedAt)/1000):0,speed:lastSpeed,events:log.slice(),};}return{start,addFix,registerTouch,stop,stats,resetDayStats,get active(){return active;}};}export function createSimDriver(route,speeds){let pos=[route[0][0],route[0][1]];let targetIdx=1;let step=0;function next(){const speedKmh=speeds[Math.min(step,speeds.length-1)];step+=1;let remaining=speedKmh/3600;let guard=0;while(remaining>0&&guard++<20){const target=route[targetIdx%route.length];const d=haversineKm(pos[0],pos[1],target[0],target[1]);if(d<=remaining){pos=[target[0],target[1]];remaining-=d;targetIdx=(targetIdx+1)%route.length;}else{const f=remaining/d;pos=[pos[0]+(target[0]-pos[0])*f,pos[1]+(target[1]-pos[1])*f];remaining=0;}}const target=route[targetIdx%route.length];const heading=bearingDeg(pos[0],pos[1],target[0],target[1]);const done=step>=speeds.length;return{lat:pos[0],lng:pos[1],speedKmh,heading,step,done};}return{next};}export function nearestCamera(lat,lng,cameras=[]){let best=null;for(const cam of cameras){const d=haversineKm(lat,lng,cam.lat,cam.lng);if(d<=RULES.CAMERA_ALERT_KM&&(!best||d<best.distKm))best={cam,distKm:d};}return best;}export const GPS_FILTER={GOOD_ACCURACY_M:50,LOW_IMPROVE_M:5,MAX_SPEED_KMH:200,SPIKE_MIN_M:100,FIRST_MAX_ACCURACY_M:2000,SPIKE_CONFIRM_MS:12000,};export function gpsAccuracyInfo(acc){const a=Number(acc);if(!Number.isFinite(a)||a<=0)return{level:"unknown",label:"GPS \ub300\uae30",low:false};const m=Math.round(a);if(m<=20)return{level:"high",label:`±${m}m`,low:false};if(m<=50)return{level:"ok",label:`±${m}m`,low:false};return{level:"low",label:`±${m}m`,low:true};}/* ─────────────────────────────────────────────────────────────
   v4.3.130 TB-701/704/706 — 정지 GPS 클램프 (T맵/카카오급)
     · 데드밴드 3 km/h 미만 → 0
     · 위치 창(최근 3초) 변위가 max(12m, accuracy×0.6) 미만이면 정지로 판정 → 0
     · 정확도 60m 초과 → 0 · 가속 상한 +12 km/h/초 · 가속은 EMA(α=0.45), 감속은 즉시
   ───────────────────────────────────────────────────────────── */
export const GEO_STILL = {DEAD_KMH:3.0,SOFT_KMH:6.0,ACC_MAX_M:60,MOVE_MIN_M:8,MOVE_ACC_K:0.8,ACCEL_KMH_S:12,EMA_A:0.45,WIN_MS:3000,WIN_MIN_M:10,WIN_ACC_K:0.45,LONG_WIN_MS:10000,LONG_MIN_M:22,LONG_ACC_K:0.6,GAP_MS:6000};
export function stillClampKmh(v){const n=Math.max(0,Number(v)||0);return n<GEO_STILL.DEAD_KMH?0:n;}
export function clampStationarySpeed(st,fix){
  const f=fix||{};
  const now=Number.isFinite(+f.at)?+f.at:Date.now();
  let v=Math.max(0,Number(f.rawKmh)||0);
  const prev=Math.max(0,Number(f.prevKmh)||0);
  const dt=Math.max(0.2,Number(f.dtSec)||1);
  const accRaw=Number(f.accM);
  const acc=(Number.isFinite(accRaw)&&accRaw>0)?accRaw:99;
  const movedM=Math.max(0,Number(f.movedM)||0);
  const lat=+f.lat,lng=+f.lng;
  const hasPos=Number.isFinite(lat)&&Number.isFinite(lng);
  let hasWin=false,winM=movedM,hasLong=false,longM=0,gapResume=false;
  if(hasPos){
    if(st.hist.length&&now-st.hist[st.hist.length-1].at>GEO_STILL.GAP_MS){st.hist.length=0;st.ema=0;gapResume=true;}  /* v4.3.132 G-07: 6초 넘는 공백(터널 등) 뒤 재개 표시 */
    st.hist.push({lat,lng,at:now});
    while(st.hist.length>1&&now-st.hist[0].at>Math.max(GEO_STILL.WIN_MS+600,GEO_STILL.LONG_WIN_MS+1200))st.hist.shift();
    if(st.hist.length>1){
      let ref=null,gap=1e9,refL=null,gapL=1e9;
      for(const h of st.hist){
        if(h.at===now)continue;
        const age=now-h.at;
        if(age>=GEO_STILL.WIN_MS-600&&age<=GEO_STILL.WIN_MS+600){const g=Math.abs(age-GEO_STILL.WIN_MS);if(g<gap){gap=g;ref=h;}}
        if(age>=GEO_STILL.LONG_WIN_MS-1200&&age<=GEO_STILL.LONG_WIN_MS+1200){const g2=Math.abs(age-GEO_STILL.LONG_WIN_MS);if(g2<gapL){gapL=g2;refL=h;}}
      }
      if(!ref){const h0=st.hist[0];if(h0&&h0.at!==now&&now-h0.at>=1200&&now-h0.at<=GEO_STILL.WIN_MS+600)ref=h0;}
      if(ref){winM=haversineKm(ref.lat,ref.lng,lat,lng)*1000;hasWin=true;}
      if(refL){longM=haversineKm(refL.lat,refL.lng,lat,lng)*1000;hasLong=true;}
    }
  }
  if(st.hist&&hasPos&&st.hist.length===1){
    /* v4.3.132 G-07: 공백(>6초) 후 첫 fix 는 도플러(raw)가 3km/h 이상이면 3초 창을 기다리지 않고 그 값을 쓴다(0 km/h 재시작 방지) */
    if(gapResume&&!(acc>GEO_STILL.ACC_MAX_M)&&v>=GEO_STILL.DEAD_KMH){st.ema=v;return v;}
    st.ema=0;return 0;
  }
  if(acc>GEO_STILL.ACC_MAX_M){st.ema=0;return 0;}
  if(v<GEO_STILL.DEAD_KMH){st.ema=0;return 0;}
  const needWin=Math.max(GEO_STILL.WIN_MIN_M,acc*GEO_STILL.WIN_ACC_K);
  const needLong=Math.max(GEO_STILL.LONG_MIN_M,acc*GEO_STILL.LONG_ACC_K);
  const needMove=Math.max(GEO_STILL.MOVE_MIN_M,acc*GEO_STILL.MOVE_ACC_K);
  const confirmed=hasWin?(winM>=needWin):(movedM>=needMove);
  /* v4.3.132 G-10: 3초 창이 모자라도 10초 창 변위가 max(22m, 0.6×acc) 이상이면 저속 실이동으로 인정(정지 드리프트는 이 문턱을 넘지 못해 0 유지) */
  const confirmedLong=hasLong&&longM>=needLong;
  if(!confirmed&&!confirmedLong){st.ema=0;return 0;}
  const cap=prev+GEO_STILL.ACCEL_KMH_S*dt;
  if(v>cap)v=cap;
  if(v<=prev){st.ema=v;return v;}
  st.ema=st.ema*GEO_STILL.EMA_A+v*(1-GEO_STILL.EMA_A);
  if(st.ema>v)st.ema=v;
  if(st.ema<prev)st.ema=prev;
  return st.ema;
}
export function createStationaryClamp(){const st={ema:0,hist:[]};return{push(fix){return clampStationarySpeed(st,fix);},reset(){st.ema=0;st.hist.length=0;},get ema(){return st.ema;}};}

export function createGpsFilter(opts={}){const cfg={...GPS_FILTER,...opts};let cur=null;let spike=null;let accepted=0,rejected=0,lastReason="none";const distM=(a,b)=>haversineKm(a.lat,a.lng,b.lat,b.lng)*1000;function push(fix){const now=Number.isFinite(+fix?.at)?+fix.at:Date.now();const lat=+fix?.lat,lng=+fix?.lng;let acc=Number(fix?.accuracy);if(!Number.isFinite(acc)||acc<=0)acc=999;if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){rejected+=1;lastReason="invalid";return{accept:false,reason:"invalid",pos:cur?{...cur}:null};}const next={lat,lng,accuracy:acc,at:now};if(!cur){if(acc>cfg.FIRST_MAX_ACCURACY_M){rejected+=1;lastReason="first-too-poor";return{accept:false,reason:"first-too-poor",pos:null};}cur=next;accepted+=1;lastReason="first";spike=null;return{accept:true,reason:"first",pos:{...cur},snap:true};}const prev=cur;const dtSec=Math.max(1,(now-(prev.at||now))/1000);const d=distM(prev,next); if(acc>cfg.GOOD_ACCURACY_M){/* v4.3.130 TB-703: 직전 정확도와 무관하게 50m 초과 fix 거부(에코 네트워크 좌표 유입 차단) */rejected+=1;lastReason="low-accuracy";return{accept:false,reason:"low-accuracy",pos:{...prev}};}const allowed=Math.max(cfg.SPIKE_MIN_M,(cfg.MAX_SPEED_KMH/3.6)*dtSec+prev.accuracy+acc);if(d>allowed){if(spike&&distM(spike,next)<=Math.max(30,acc*2)&&now-spike.at<=cfg.SPIKE_CONFIRM_MS){cur=next;accepted+=1;lastReason="spike-confirmed";spike=null;return{accept:true,reason:"spike-confirmed",pos:{...cur},snap:true};}spike={lat,lng,accuracy:acc,at:now};rejected+=1;lastReason="spike-hold";return{accept:false,reason:"spike-hold",pos:{...prev}};}spike=null;let outLat=lat,outLng=lng,smoothed=false;if(d<Math.max(4,Math.min(prev.accuracy,acc)*1.2)){const alpha=clamp(0.35+d/Math.max(1,acc*3),0.35,1);if(alpha<0.999){outLat=prev.lat+(lat-prev.lat)*alpha;outLng=prev.lng+(lng-prev.lng)*alpha;smoothed=true;}}cur={lat:outLat,lng:outLng,accuracy:acc,at:now};accepted+=1;lastReason=smoothed?"smoothed":"good";return{accept:true,reason:lastReason,pos:{...cur},snap:!smoothed,smoothed};}return{push,reset(){cur=null;spike=null;},current(){return cur?{...cur}:null;},stats(){return{accepted,rejected,lastReason,accuracy:cur?cur.accuracy:null,good:!!(cur&&cur.accuracy<=cfg.GOOD_ACCURACY_M)};},cfg,};}



export const CAM_ENGINE_V120_ORIGIN = "v4.3.119 geo.js sha256 11e58d5c1f7c87684e879921ccd13ab6f40ad4b44682d9dde317c3f69d45e94a";

export const CAM_ROAD = {
  /* v4.3.129 P0 — Geo Rule V2 (빅테크 벤치마킹: 진행 방향·도로 프레임·횡거리·2틱 확인) */
  DIR_TOL_DEG: 35, DIR_TOL_ACC_BONUS_DEG: 5, LATERAL_MAX_M: 18,
  GPS_LAT_K: 0.5, GPS_LAT_MIN_M: 3, GPS_LAT_MAX_M: 6,
  DEFAULT_HALF_WIDTH_M: 9, AHEAD_SLACK_M: 2,
  NULL_CONE_DEG: 40, NULL_LATERAL_M: 18,
  CONFIRM_TICKS: 2, EXIT_HEADING_DEG: 55, MISS_EXIT_TICKS: 2,
  PASS_DWELL_MS: 1500, PASS_AHEAD_M: -5, PASS_DROP_M: 12, PASS_MAX_AHEAD_M: 60,
  OVER_RELEASE_HOLD_MS: 1500, OVER_RELEASE_MARGIN_KMH: 2,
  VOICE_MIN_KMH: 15,
};

export const CAM_ENGINE = {
  TRIGGER_M: 300, MIN_M: 80, MAX_M: 500, LEAD_PER_SEC: 13.5, LEAD_SEC_MIN: 12, LEAD_SEC_MAX: 15,
  CORRIDOR_M: 35, CORRIDOR_GROW: 0.12, CORRIDOR_MAX: 75, CONE_DEG: 60,
  REAR_CONE_DEG: 90,   /* v4.3.124: 후방 카메라 허용각 ±90° (V2 에서는 NULL_CONE_DEG 로 대체) */
  OPPOSITE_DEG: 120, DEDUPE_M: 50,
  PASS_MIN_M: 12, PASS_MAX_M: 60, PASS_ANGLE_DEG: 100,
  PASS_RECEDE_STEPS: 2, PASS_RECEDE_M: 15,   /* v4.3.124: 접근 후 2회 연속 + 15m 이상 멀어져야 통과 */
  WARN_MIN_KMH: 20, WARN_MIN_RATIO: 0.6,     /* v4.3.124: warn(비과속) 최소 속도 = max(20, 제한×0.6) */
  MUTE_KMH: 8, REARM_M: 150, REARM_MS: 25000, STALE_MS: 20000,
  OVER_HOLD_MS: 2000, APPROACH_SLACK_M: 8, COOLDOWN_MS: 30000, RELEASE_M: 90,
  OVER_OFFSET: 0,
  /* v4.3.129 P0 — Geo Rule V2 상수 (CAM_ROAD) + 엔진 히스테리시스 */
  ...CAM_ROAD,
  STAGE_PRESET: "normal",     /* short | normal | long | off — app.js 가 camAlertPreset() 로 동기화 */
  STAGE_PRESET_TABLE: true,
};

/* ─────────────────────────────────────────────────────────────
   v4.3.129 — 제한속도별 안내 거리 단계표 (§2-2, 빅테크 3사 공통 방향)
   짧게 / 보통(추천) / 길게 · 제한속도 미상(0)은 50으로 지어내지 않는다
   ───────────────────────────────────────────────────────────── */
export const CAM_STAGE_TABLE = {
  30:  { short: [100], normal: [200, 80],        long: [300, 150, 60] },
  50:  { short: [150], normal: [300, 100],       long: [500, 250, 100] },       /* 40~50 시내 */
  60:  { short: [150], normal: [300, 100],       long: [500, 300, 100] },
  80:  { short: [250], normal: [500, 200, 80],   long: [800, 500, 200, 100] },  /* 70~80 간선 */
  100: { short: [500], normal: [1000, 500, 200], long: [1500, 1000, 500, 200] },/* 90~100 고속 */
  110: { short: [500], normal: [1000, 500, 200], long: [1500, 1000, 500, 200] },/* 110+ */
  0:   { short: [100], normal: [300, 100],       long: [500, 300, 100] },        /* 제한속도 미상 */
};
export function camStageRowForLimit(limit) {
  const L = +limit || 0;
  if (L <= 0) return CAM_STAGE_TABLE[0];
  if (L <= 30) return CAM_STAGE_TABLE[30];
  if (L <= 50) return CAM_STAGE_TABLE[50];
  if (L <= 60) return CAM_STAGE_TABLE[60];
  if (L <= 80) return CAM_STAGE_TABLE[80];
  if (L <= 100) return CAM_STAGE_TABLE[100];
  return CAM_STAGE_TABLE[110];
}
export function camStagesForLimit(limit, preset = "normal", speedKmh = 0) {
  const p = (preset === "off") ? "off" : (preset === "short" ? "short" : (preset === "long" ? "long" : "normal"));
  if (p === "off") return [];
  const row = camStageRowForLimit(limit) || CAM_STAGE_TABLE[0];
  const arr = (row[p] || row.normal).slice();
  /* 시간 상한: 1단계가 너무 멀지 않게 lead1 ≤ max(200, v_kmh×25m/s) */
  if (arr.length && +speedKmh > 0) {
    const cap = Math.max(200, (+speedKmh) * 25);
    if (arr[0] > cap) arr[0] = Math.max(100, Math.round(cap / 10) * 10);
  }
  return arr;
}

function angDiff(a, b) {
  const d = Math.abs((((+a || 0) - (+b || 0)) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}
const _CAM_RAD = Math.PI / 180;
const _wrap180 = (d) => { d = ((d + 180) % 360 + 360) % 360 - 180; return d; };
const _angDiff180 = (a, b) => Math.abs(_wrap180((+a || 0) - (+b || 0)));
const _M_LAT = 110540;
const _M_LNG = (lat) => 111320 * Math.cos(lat * _CAM_RAD);

export function cameraLeadDistM(speedKmh, cfg = CAM_ENGINE, cam = null) {
  if (cam && cfg && cfg.STAGE_PRESET_TABLE !== false) {
    const stg = camStagesForLimit(cam.limit, cfg.STAGE_PRESET || "normal", speedKmh);
    if (stg.length) return stg[0];
    if ((cfg.STAGE_PRESET || "normal") === "off") return 10;
  }
  const trig = +cfg.TRIGGER_M;
  return Math.max(10, Math.min(1500, trig > 0 ? trig : 100));
}

/* v4.3.126 TW-01: 단속 방위 판독 — bearing(선택 필드, 단속 대상 차량의 진행 방위 도) 우선, 없으면 종전 dir. */
export function camEnforceBearingOf(cam) {
  if (!cam) return null;
  const raw = (cam.bearing != null && cam.bearing !== "") ? cam.bearing : cam.dir;
  if (raw == null || raw === "" || !isFinite(+raw)) return null;
  return (((+raw) % 360) + 360) % 360;
}

/* ─────────────────────────────────────────────────────────────
   Geo Rule V2 — 방향·차로 판정 (v4.3.129 P0)
   cam: { lat, lng, type, limit, bearing, axis, anchorLat, anchorLng, halfWidthM, twoWay }
   반환: { ok, reason, dM, aheadM, lateral, W, dir, dirDiff, dirMode }
   ───────────────────────────────────────────────────────────── */
export function cameraVectorCheckV2(lat, lng, headingDeg, cam, accuracyM = 15, cfg = CAM_ROAD) {
  if (!cam || cam.lat == null || cam.lng == null) return { ok: false, reason: "no_coord" };
  if (headingDeg == null || !isFinite(+headingDeg)) return { ok: false, reason: "no_heading" };
  const C = cfg || CAM_ROAD;
  const dM = haversineKm(lat, lng, cam.lat, cam.lng) * 1000;

  const b = camEnforceBearingOf(cam);  /* 단속 대상 차량 진행 방위 | null */
  const axis = (cam.axis != null && isFinite(+cam.axis))
    ? ((((+cam.axis % 180) + 180) % 180)) : null;   /* 도로 축 0~179 | null */
  const twoWay = cam.twoWay === true;
  const accBonus = (+accuracyM >= 30) ? C.DIR_TOL_ACC_BONUS_DEG : 0;
  const gpsPad = Math.max(C.GPS_LAT_MIN_M, Math.min(C.GPS_LAT_MAX_M, C.GPS_LAT_K * (+accuracyM || 15)));

  /* ① 도로 프레임 (R1·R2·R4): bearing 또는 axis 가 있을 때 */
  if (b != null || axis != null) {
    const base = (b != null) ? b : axis;
    const dirs = (b != null && !twoWay) ? [base] : [base, (base + 180) % 360];
    let dir = dirs[0], bestDiff = 999;
    for (const c of dirs) { const dd = _angDiff180(headingDeg, c); if (dd < bestDiff) { bestDiff = dd; dir = c; } }
    if (bestDiff > C.DIR_TOL_DEG + accBonus) {
      return { ok: false, reason: bestDiff >= 120 ? "opposite" : "dir_mismatch",
               dM, dirDiff: bestDiff, dir, dirMode: b != null ? "bearing" : "axis" };
    }
    const hasAnchor = cam.anchorLat != null && isFinite(+cam.anchorLat)
                   && cam.anchorLng != null && isFinite(+cam.anchorLng);
    const sLat = hasAnchor ? +cam.anchorLat : cam.lat;
    const sLng = hasAnchor ? +cam.anchorLng : cam.lng;
    const ux = Math.sin(dir * _CAM_RAD), uy = Math.cos(dir * _CAM_RAD);  /* east, north */
    const nx = uy, ny = -ux;                                              /* right normal */
    const pE = (lng - sLng) * _M_LNG(sLat);                               /* S → P (m) */
    const pN = (lat - sLat) * _M_LAT;
    const aheadM = -(pE * ux + pN * uy);                                  /* + = 카메라가 앞 */
    const lateral = Math.abs(pE * nx + pN * ny);                          /* 중심선 기준 횡거리 */
    const hw = (cam.halfWidthM > 0 && isFinite(+cam.halfWidthM)) ? +cam.halfWidthM : C.DEFAULT_HALF_WIDTH_M;
    const W = Math.min(C.LATERAL_MAX_M, hw + gpsPad);
    const baseRes = { dM, aheadM, lateral, W, latLimit: W, dir, dirDiff: bestDiff,
                      dirMode: b != null ? "bearing" : "axis", twoWay, coneDeg: C.DIR_TOL_DEG + accBonus };
    if (aheadM < -C.AHEAD_SLACK_M) return { ok: false, reason: "behind", ...baseRes };
    if (lateral > W) return { ok: false, reason: "lateral", ...baseRes };
    return { ok: true, ...baseRes };
  }

  /* ② R3 fallback: bearing·axis 모두 null (현행 데이터 대다수) — 좁힌 안전 fallback */
  const brg = bearingDeg(lat, lng, cam.lat, cam.lng);
  const ang = angDiff(brg, headingDeg);
  const aheadM = dM * Math.cos(ang * _CAM_RAD);
  const lateral = Math.abs(dM * Math.sin(ang * _CAM_RAD));
  const W = C.NULL_LATERAL_M;
  const baseRes = { dM, aheadM, lateral, W, latLimit: W, ang, coneDeg: C.NULL_CONE_DEG, dir: null, dirMode: "none" };
  if (aheadM <= 0) return { ok: false, reason: "behind", ...baseRes };
  if (lateral > W) return { ok: false, reason: "lateral", ...baseRes };
  if (ang > C.NULL_CONE_DEG) return { ok: false, reason: "cone", ...baseRes };
  return { ok: true, ...baseRes };
}

/* 기존 이름 호환 — 이제 V2 로직 그대로 (구 corridor 35~75m · cone 60/90° 폐기) */
export function cameraVectorCheck(lat, lng, headingDeg, cam, accuracyM = 15, cfg = CAM_ENGINE) {
  const C = { ...CAM_ROAD, ...(cfg || {}) };
  return cameraVectorCheckV2(lat, lng, headingDeg, cam, accuracyM, C);
}

/* v4.3.125 C-03: GPS 속도 스파이크(예: 129km/h) 클램프. (변경 없음) */
export function clampSpeedSpike(rawKmh, prevKmh, dtSec, dM, opts = {}) {
  const raw = Math.max(0, +rawKmh || 0);
  const prev = Math.max(0, +prevKmh || 0);
  const dt = Math.max(0.5, +dtSec || 0.5);
  const maxAcc = opts.maxAcc == null ? 10 : +opts.maxAcc;
  const spikeMin = opts.spikeMinKmh == null ? 60 : +opts.spikeMinKmh;
  const out = { v: raw, clamped: false, implied: null, cap: null };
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

/* ─────────────────────────────────────────────────────────────
   v4.3.129 P0 — 카메라 경보 엔진 (V2 판정 + 2틱 확인 + 통과/해제 히스테리시스 + 과속 히스테리시스)
   ───────────────────────────────────────────────────────────── */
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
            lastSeen: 0, passed: false, passedAt: 0, over: false, overSince: 0, overUnderSince: 0,
            warned: false, warnedAt: 0, rearmedAt: 0, releaseAt: 0,
            okStreak: 0, missStreak: 0, turnTicks: 0, minAhead: Infinity, prevAhead: null, recedeCount: 0,
            warnHeading: null, warnDir: null, startEvent: false, overBeepN: 0 };
      st.set(id, s);
    }
    return s;
  }
  function prune(now) {
    for (const [id, s] of st) {
      const idle = now - (s.lastSeen || 0);
      if (idle > cfg.STALE_MS * 4) st.delete(id);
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
  function leadFor(cam, speed) {
    const l = cameraLeadDistM(speed, cfg, cam);
    const stg = camStagesForLimit(cam && cam.limit, cfg.STAGE_PRESET || "normal", speed);
    if (!stg.length && (cfg.STAGE_PRESET || "normal") === "off") return 0;
    return l;
  }

  function update({ lat, lng, speedKmh = 0, heading = null, cameras = [], now = Date.now(), accuracy = 15 } = {}) {
    const speed = Math.max(0, +speedKmh || 0);
    const lead = cameraLeadDistM(speed, cfg);
    const res = { level: null, cam: null, distM: 0, aheadM: null, limit: 0, speed, over: false, leadM: lead, event: null,
                  merged: 0, passChime: false, centerExpand: false, overMs: 0, session: st.size > 0,
                  approach: false, rearmed: false, seen: 0, passIds: [], rearmedIds: [], confirmed: false };
    if (lat == null || lng == null || heading == null || !isFinite(+heading)) return res;
    const hd = (((+heading) % 360) + 360) % 360;
    const accM = (isFinite(+accuracy) && +accuracy > 0) ? +accuracy : 15;
    prune(now);

    const track = [];
    const trackR = 1660;   /* 가장 긴 1단계(1500m) + 여유 */
    for (const cam of cameras || []) {
      if (!cam || cam.lat == null || cam.lng == null) continue;
      const dM = haversineKm(lat, lng, cam.lat, cam.lng) * 1000;
      if (dM > trackR) continue;
      track.push({ cam, dM });
    }

    let passChime = false, rearmed = false;
    const passIds = [], rearmedIds = [];
    const cands = [];

    for (const t of track) {
      const cam = t.cam;
      const s = stateOf(cam);
      const v = cameraVectorCheckV2(lat, lng, hd, cam, accM, cfg);
      s.lastV = v;
      /* 1) 2틱 연속 확인 스트릭 */
      if (v.ok) { s.okStreak = (s.okStreak || 0) + 1; s.missStreak = 0; s.hadVectorOk = now; }
      else {
        s.okStreak = 0;
        if (s.warned && (v.reason === "dir_mismatch" || v.reason === "opposite" || v.reason === "lateral")) s.missStreak = (s.missStreak || 0) + 1;
        else s.missStreak = 0;
      }
      /* 2) 경보 중 진행 방향이 55° 이상 꺾임 → 2틱 뒤 해제 */
      if (s.warned && s.warnHeading != null) {
        const turn = angDiff(hd, s.warnHeading);
        if (turn >= (+cfg.EXIT_HEADING_DEG || 55)) s.turnTicks = (s.turnTicks || 0) + 1; else s.turnTicks = 0;
      } else s.turnTicks = 0;

      if (s.warned && ((s.missStreak || 0) >= (+cfg.MISS_EXIT_TICKS || 2) || (s.turnTicks || 0) >= (+cfg.MISS_EXIT_TICKS || 2))) {
        /* 꺾음·이탈 해제 — 통과 아님, 통과음 없음 */
        s.warned = false; s.warnedAt = 0; s.releaseAt = now; s.startEvent = false;
        s.missStreak = 0; s.turnTicks = 0; s.recedeCount = 0; s.minAhead = Infinity; s.overBeepN = 0;
      }

      const aheadM = (v.aheadM != null && isFinite(+v.aheadM)) ? +v.aheadM : t.dM;
      const camLead = leadFor(cam, speed);

      /* 3) 통과 판정 (실제로 카메라를 지나갔을 때만 · 0초 통과 방지 3중 장치) */
      if (!s.passed) {
        if (speed > cfg.MUTE_KMH && s.warned && s.warnedAt) {
          const dwell = now - s.warnedAt;
          if (s.prevAhead != null && aheadM < s.prevAhead - 0.3) s.recedeCount = (s.recedeCount || 0) + 1;
          else s.recedeCount = 0;
          const badDir = (v.reason === "dir_mismatch" || v.reason === "opposite" || v.reason === "lateral");
          if (!badDir && dwell >= (+cfg.PASS_DWELL_MS || 1500) && s.minAhead <= (+cfg.PASS_MAX_AHEAD_M || 60)
              && aheadM <= (+cfg.PASS_AHEAD_M || -5) && (s.minAhead - aheadM) >= (+cfg.PASS_DROP_M || 12)
              && (s.recedeCount || 0) >= 2) {
            s.passed = true; s.passedAt = now; s.warned = false; s.warnedAt = 0; s.startEvent = false; s.overBeepN = 0;
            passChime = true; passIds.push(s.id);
          }
        } else if (speed <= cfg.MUTE_KMH) { s.recedeCount = 0; }
      }
      /* 4) 재무장: 통과 30초 뒤 + 150m 밖 */
      if (s.passed) {
        const cooled = now - (s.passedAt || 0) >= cfg.COOLDOWN_MS;
        if (cooled && t.dM >= cfg.REARM_M) {
          s.passed = false; s.minD = Infinity; s.warned = false; s.warnedAt = 0; s.rearmedAt = now;
          s.recedeCount = 0; s.okStreak = 0; s.missStreak = 0; s.turnTicks = 0;
          s.over = false; s.overSince = 0; s.overUnderSince = 0; s.minAhead = Infinity; s.overBeepN = 0;
          rearmed = true; rearmedIds.push(s.id);
        }
      }
      if (t.dM < s.minD) s.minD = t.dM;
      if (s.warned) s.minAhead = Math.min(s.minAhead, aheadM);

      /* 5) 경보 시작 / 유지 */
      const inCooldown = now < (s.releaseAt || 0) + 5000;
      const canStart = !s.warned && !s.passed && v.ok && !inCooldown && (s.okStreak || 0) >= (+cfg.CONFIRM_TICKS || 2)
                       && aheadM <= camLead && aheadM >= -(+cfg.AHEAD_SLACK_M || 2);
      const keep = s.warned && v.ok && !inCooldown && aheadM <= camLead + 50;
      if (canStart || keep) {
        const approach = s.prevAhead == null ? true : (aheadM <= s.prevAhead + (+cfg.APPROACH_SLACK_M || 8));
        if (canStart && approach) {
          s.warned = true; s.warnedAt = now; s.startEvent = true; s.minAhead = aheadM; s.recedeCount = 0;
          s.warnHeading = hd; s.warnDir = (v.dir != null) ? v.dir : null; s.overBeepN = 0;
        }
        if (s.warned) cands.push({ cam, dM: t.dM, aheadM, approach, lateral: v.lateral, ang: v.ang, s });
      }
      s.prevAhead = aheadM;
      s.prevD = t.dM; s.prevSeen = now; s.lastSeen = now;
      if (cam.limit > 0) s.limit = cam.limit;
    }

    res.passChime = passChime;
    res.passIds = passIds;
    res.rearmedIds = rearmedIds;
    res.rearmed = rearmed;

    const merged = dedupe(cands.filter((c) => c.s && c.s.warned && !c.s.passed));
    res.merged = merged.length;
    res.seen = cands.length;

    const hit = merged[0] || null;
    if (!hit) { res.session = st.size > 0; return res; }

    const s = hit.s;
    const lim = hit.cam.limit > 0 ? hit.cam.limit : 0;
    const limKnown = lim > 0;
    const offset = +cfg.OVER_OFFSET || 0;
    /* 6) 과속 판정 + 해제 히스테리시스: v ≤ L+offset−2 가 1.5초 지속해야 해제 */
    const overNow = limKnown && speed > lim + offset;
    if (overNow) {
      if (!s.over) { s.over = true; s.overSince = now; }
      s.overUnderSince = 0;
    } else if (s.over) {
      const relLimit = lim + offset - (cfg.OVER_RELEASE_MARGIN_KMH == null ? 2 : +cfg.OVER_RELEASE_MARGIN_KMH);
      if (speed <= relLimit) {
        if (!s.overUnderSince) s.overUnderSince = now;
        if (now - s.overUnderSince >= (+cfg.OVER_RELEASE_HOLD_MS || 1500)) { s.over = false; s.overSince = 0; s.overUnderSince = 0; s.overBeepN = 0; }
      } else s.overUnderSince = 0;
    } else { s.overSince = 0; s.overUnderSince = 0; }
    const over = !!s.over;

    res.cam = hit.cam;
    res.aheadM = hit.aheadM;
    res.distM = Math.round(Math.max(0, hit.aheadM));
    res.limit = lim;
    res.over = over;
    res.leadM = leadFor(hit.cam, speed);
    res.overMs = over ? now - (s.overSince || now) : 0;
    res.centerExpand = over && res.overMs >= cfg.OVER_HOLD_MS;
    res.approach = true;
    res.session = true;
    res.confirmed = true;

    if (speed <= cfg.MUTE_KMH) { res.level = null; return res; }
    if (over) {
      res.level = "over";
    } else {
      const warnMin = limKnown ? Math.min(lim, Math.max(+cfg.WARN_MIN_KMH || 20, Math.round(lim * (+cfg.WARN_MIN_RATIO || 0.6)))) : 20;
      if (speed < warnMin) { res.level = null; res.warnSkipped = "slow"; return res; }
      res.level = "warn";
    }
    if (s.rearmedAt && now - s.rearmedAt <= 1500) res.event = "rearm";
    if (s.startEvent) { s.startEvent = false; s.warned = true; warnedAny += 1; if (!res.event) res.event = "warn"; }
    return res;
  }

  return {
    cfg, update, reset, leadDistM: (s, cam) => cameraLeadDistM(s, cfg, cam),
    state: (id) => (id ? (st.get(id) ? { ...st.get(id) } : null) : [...st.values()].map((s) => ({ ...s }))),
    stats: () => ({ tracked: st.size, warned: warnedAny }),
  };
}
