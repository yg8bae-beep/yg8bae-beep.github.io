/* v4.3.138 ─ 콜맵(콜 히트맵) 데이터 계층 + 헥사곤 순수 수학(외부 의존 0)
 *  · 집계 원칙: "1 실제 픽업 = +1" — 픽업 완료 알림 1건만 기록. 수락·완료·취소·거절·offer(제안)는 기록하지 않는다.
 *  · 동일 주문 중복 차단: 주문번호(있으면) 또는 같은 앱+같은 문구 단기 창(중복 알림) 1회만.
 *  · 시간 창: 저장은 ts 배열만. 2시간/24시간 건수를 매번 ts 에서 계산 → 30시간 전 데이터가 섞이지 않는다.
 *  · 저장 스키마 v2: {v:2, cells:{ "ix_iy": {b:[ts...], c:[ts...], at} }, seen:{key:ts} }
 *    (구 v1 누적 카운트는 알림 단계 합산으로 부풀려져 있었으므로 normalizeHeat 에서 폐기)
 *  · 헥사곤: Web Mercator 픽셀 공간 pointy-top 축좌표(q,r) · 동(洞) 단위 ≈ 1km 폭(z16 밴드 고정 · 528px) — z15 264px
 */
export const HEAT_CELL_M=200;
export const HEAT_TTL_MS=24*60*60*1000;
export const HEAT_RECENT_MS=2*60*60*1000;
export const HEAT_RADIUS_KM=[1,3,5];
export const HEAT_RADIUS_DEFAULT=3;
export const HEAT_FLOOR=5; /* 호환용(구 % 등급 분모) — v4.3.138 은 실제 건수 구간(bin)만 사용 */
export const HEAT_STORE_VERSION=2;
export const HEAT_MAX_TS_PER_CELL=240;
export const HEAT_DUP_WINDOW_MS=30*1000; /* 주문번호 없는 앱: 같은 문구 픽업 알림 재도착 차단 창 */
export const HEAT_FILTERS=[{key:"all",label:"전체"},{key:"baemin",label:"배민"},{key:"coupang",label:"쿠팡"}];
/* Okabe–Ito 색각이상 안전 5색 (파랑→하늘→노랑→주황→주홍) — 인접 deutan ΔE ≥ 16.9 */
export const HEAT_LEVEL_COLORS=["#0072B2","#56B4E9","#F0E442","#E69F00","#D55E00"];
export const HEAT_LEVEL_LABELS=["1단계","2단계","3단계","4단계","5단계"];
export const HEAT_PCT_STOPS=[0,25,50,75,100]; /* 호환용 */

const M_PER_DEG_LAT=111320;const D_LAT=HEAT_CELL_M/M_PER_DEG_LAT;
export function heatAppKey(app){const s=String(app||"");if(s.includes("배민"))return"baemin";if(s.includes("쿠팡"))return"coupang";return null;}
function dLngAt(lat){const cos=Math.max(0.2,Math.cos((lat*Math.PI)/180));return HEAT_CELL_M/(M_PER_DEG_LAT*cos);}
export function heatCellId(lat,lng){const la=Number(lat),ln=Number(lng);if(!isFinite(la)||!isFinite(ln))return null;const ix=Math.floor(la/D_LAT);const centerLat=(ix+0.5)*D_LAT;const dLng=dLngAt(centerLat);const iy=Math.floor(ln/dLng);return{id:`${ix}_${iy}`,ix,iy};}
export function heatCellCenter(ix,iy){const lat=(Number(ix)+0.5)*D_LAT;const lng=(Number(iy)+0.5)*dLngAt(lat);return{lat,lng};}
export function emptyHeat(){return{v:HEAT_STORE_VERSION,cells:{},seen:{}};}
/* 구 버전(v1) 저장소는 폐기한다 — 이전 카운트는 수락·픽업·완료·취소 알림이 모두 +1 된 값이라 '실제 픽업'으로 쓸 수 없다. */
export function normalizeHeat(store){
  if(!store||typeof store!=="object")return emptyHeat();
  if(store.v!==HEAT_STORE_VERSION||!store.cells||typeof store.cells!=="object")return emptyHeat();
  if(!store.seen||typeof store.seen!=="object")store.seen={};
  return store;
}
function havKm(a,b,c,d){const R=6371;const tr=(x)=>(x*Math.PI)/180;const dLa=tr(c-a),dLo=tr(d-b);const q=Math.sin(dLa/2)**2+Math.cos(tr(a))*Math.cos(tr(c))*Math.sin(dLo/2)**2;return 2*R*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));}
export function heatDistanceKm(anchor,cell){if(!anchor||!cell)return Infinity;return havKm(+anchor.lat,+anchor.lng,+cell.lat,+cell.lng);}
function cleanKey(v){return String(v==null?"":v).replace(/\s+/g,"").slice(0,90);}
/* 실제 픽업 1건 기록. 반환: {cellId,key,count,dup?} | null */
export function recordCallHeat(store,{lat,lng,app,now=Date.now(),orderKey="",sig="",windowMs=HEAT_DUP_WINDOW_MS}={}){
  const key=heatAppKey(app);const cell=heatCellId(lat,lng);if(!key||!cell)return null;
  const s=normalizeHeat(store);const t=+now||Date.now();
  const ord=cleanKey(orderKey);const sg=cleanKey(sig);
  if(ord){
    const ok=`o|${key}|${ord}`;const prev=+s.seen[ok]||0;
    if(prev&&Math.abs(t-prev)<=HEAT_TTL_MS)return{dup:true,reason:"order",cellId:cell.id,key};
    s.seen[ok]=t;
  }else if(sg){
    const sk=`s|${key}|${sg}`;const prev=+s.seen[sk]||0;
    if(prev&&Math.abs(t-prev)<=Math.max(1000,Number(windowMs)||HEAT_DUP_WINDOW_MS))return{dup:true,reason:"same-text",cellId:cell.id,key};
    s.seen[sk]=t;
  }
  const c=s.cells[cell.id]||(s.cells[cell.id]={b:[],c:[],at:0});
  const arr=key==="baemin"?(Array.isArray(c.b)?c.b:(c.b=[])):(Array.isArray(c.c)?c.c:(c.c=[]));
  arr.push(t);
  if(arr.length>HEAT_MAX_TS_PER_CELL){arr.sort((a,b)=>a-b);arr.splice(0,arr.length-HEAT_MAX_TS_PER_CELL);}
  c.at=Math.max(+c.at||0,t);
  const other=key==="baemin"?(Array.isArray(c.c)?c.c:[]):(Array.isArray(c.b)?c.b:[]);
  return{cellId:cell.id,key,count:arr.length,total:arr.length+other.length};
}
/* 만료(ttl 초과) 타임스탬프·중복기록·빈 셀을 실제로 제거한다(저장소 자체 정리) */
export function pruneCallHeat(store,now=Date.now(),ttl=HEAT_TTL_MS){
  const s=normalizeHeat(store);const cut=now-ttl;const cells=s.cells;
  for(const id of Object.keys(cells)){
    const c=cells[id];
    if(!c||typeof c!=="object"){delete cells[id];continue;}
    const b=Array.isArray(c.b)?c.b.filter((t)=>+t>=cut):[];const k=Array.isArray(c.c)?c.c.filter((t)=>+t>=cut):[];
    c.b=b;c.c=k;
    if(!b.length&&!k.length){delete cells[id];continue;}
    c.at=Math.max(b.length?b[b.length-1]:0,k.length?k[k.length-1]:0);
  }
  for(const sk of Object.keys(s.seen||{})){if(now-(+s.seen[sk]||0)>ttl)delete s.seen[sk];}
  return s;
}
function countSince(arr,cut){let n=0;if(!Array.isArray(arr))return 0;for(const t of arr){if(+t>=cut)n+=1;}return n;}
function maxOf(arr){let m=0;if(!Array.isArray(arr))return 0;for(const t of arr){if(+t>m)m=+t;}return m;}
export function heatCount(store,filter="all",now=Date.now(),ttl=HEAT_TTL_MS){
  const s=normalizeHeat(store);const cut=now-ttl;let n=0;
  for(const c of Object.values(s.cells||{})){
    const b=countSince(c&&c.b,cut),k=countSince(c&&c.c,cut);
    n+=filter==="baemin"?b:filter==="coupang"?k:b+k;
  }
  return n;
}
/* 24시간(ttl) 창 안의 ts 만 센다. recent = 최근 2시간. at = 창 안 마지막 픽업 시각. */
export function heatCellsFor(store,filter="all",now=Date.now(),ttl=HEAT_TTL_MS){
  const s=normalizeHeat(store);const out=[];const cut=now-ttl;const rcut=now-HEAT_RECENT_MS;
  for(const[id,c]of Object.entries(s.cells||{})){
    if(!c||typeof c!=="object")continue;
    const b=countSince(c.b,cut),k=countSince(c.c,cut);
    const count=filter==="baemin"?b:filter==="coupang"?k:b+k;if(!count)continue;
    const parts=String(id).split("_");const ix=Number(parts[0]),iy=Number(parts[1]);if(!isFinite(ix)||!isFinite(iy))continue;
    const p=heatCellCenter(ix,iy);
    const recent=filter==="baemin"?countSince(c.b,rcut):filter==="coupang"?countSince(c.c,rcut):(countSince(c.b,rcut)+countSince(c.c,rcut));
    const at=filter==="baemin"?maxOf(c.b):filter==="coupang"?maxOf(c.c):Math.max(maxOf(c.b),maxOf(c.c));
    out.push({id,lat:p.lat,lng:p.lng,baemin:b,coupang:k,count,recent,at});
  }
  return out.sort((a,b)=>b.count-a.count);
}
export function heatCellsForMap(store,filter="all",now=Date.now(),ttl=HEAT_TTL_MS,opts={}){
  const anchor=(opts&&opts.anchor)||null;const radiusKm=Number(opts&&opts.radiusKm)||0;
  const all=heatCellsFor(store,filter,now,ttl);
  const useRadius=!!(anchor&&radiusKm>0);
  const cells=useRadius?all.filter((c)=>heatDistanceKm(anchor,c)<=radiusKm):all;
  const label=filter==="baemin"?"배민":filter==="coupang"?"쿠팡":"전체";
  const totalCount=cells.reduce((a,c)=>a+c.count,0);
  const totalRecent=cells.reduce((a,c)=>a+c.recent,0);
  const maxCount=cells.reduce((m,c)=>Math.max(m,c.count),0);
  const out=cells.map((c)=>({...c,label}));
  out.summary={cells:out.length,totalCount,totalRecent,maxCount,filter,label,radiusKm:useRadius?radiusKm:0,radiusActive:useRadius,anchor:anchor?{lat:+anchor.lat,lng:+anchor.lng}:null};
  return out;
}
/* 실제 건수 구간(5단) — 최대값을 5등분(올림), 분모 최소값(옛 floor=5) 같은 왜곡 없음 */
export function heatBins(maxCount){
  const m=Math.max(0,Math.floor(+maxCount||0));
  const step=Math.max(1,Math.ceil(m/5));
  return{step,bins:[step,step*2,step*3,step*4]};
}
export function heatLevelForCount(count,step){
  const s=Math.max(1,Math.floor(+step||1));const n=Math.max(1,Math.floor(+count||1));
  return Math.max(0,Math.min(4,Math.floor((n-1)/s)));
}
export function heatBinLabels(step){
  const s=Math.max(1,Math.floor(+step||1));
  if(s<=1)return["1","2","3","4","5+"];
  return[`1–${s}`,`${s+1}–${s*2}`,`${s*2+1}–${s*3}`,`${s*3+1}–${s*4}`,`${s*4+1}+`];
}
/* 호환 함수(구 원형 마커용) — v4.3.138 렌더는 헥사곤만 사용 */
export function heatIntensity(count,max){const m=Math.max(1,+max||1);return Math.max(0.2,Math.min(1,Math.log1p(+count||0)/Math.log1p(m)));}
export function heatLevelOf(pct){const p=Math.max(0,Math.min(100,+pct||0));return Math.min(4,Math.floor(p/20));}
export function heatColor(t){const x=Math.max(0,Math.min(1,+t||0));return HEAT_LEVEL_COLORS[Math.min(4,Math.floor(x*5))];}

/* ───────────────────── 헥사곤 (순수 클라이언트 · Web Mercator 픽셀 공간 · pointy-top) ───────────────────── */
/* v4.3.138 사용자 확정(2027-01-02): 섹터를 동(洞) 단위 ≈ 1km 폭으로 — "섹터 더 넓게 잡아 너무 작아" → "동단위 정도 크기로".
   · 밴드 줌을 z16 하나로 고정해 지상 격자 경계가 줌과 무관하게 안정(같은 동 = 같은 헥사 · z15에서도 같은 격자).
   · HEX_WIDTH_PX(z16 픽셀) 528px × 1.895m/px(위도 37.5°) ≈ 1,000m — 한반도 위도 33~38°에서 약 0.99~1.05km.
   · z15 = 264px(화면에 동 3~5개), z16 = 528px, z17 = 1,056px. */
export const HEX_WIDTH_PX=528;
export const HEX_WORLD_M=1000;         /* 지상 폭 목표 ≈ 1km (동 단위 900m~1.1km) */
export const HEX_MAX_BAND_ZOOM=16;     /* 그리드 기준 밴드(고정) — 줌이 바뀌어도 같은 지상 헥사 격자 */
export function hexBandZoom(z){return HEX_MAX_BAND_ZOOM;}
export function hexAxialRound(q,r){let x=q,zz=r,y=-x-zz;let rx=Math.round(x),ry=Math.round(y),rz=Math.round(zz);const dx=Math.abs(rx-x),dy=Math.abs(ry-y),dz=Math.abs(rz-zz);if(dx>dy&&dx>dz)rx=-ry-rz;else if(dy>dz)ry=-rx-rz;else rz=-rx-ry;return{q:rx,r:rz};}
export function hexOfPixel(px,py,R){const q=((Math.sqrt(3)/3)*px-(1/3)*py)/R;const r=((2/3)*py)/R;return hexAxialRound(q,r);}
export function hexCenterPx(q,r,R){return{x:R*Math.sqrt(3)*(q+r/2),y:R*1.5*r};}
export function hexCornerOffsets(R){const a=[];for(let i=0;i<6;i+=1){const ang=(-90+60*i)*Math.PI/180;a.push({x:R*Math.cos(ang),y:R*Math.sin(ang)});}return a;}
/* 현재 줌 z 에서 육각 외접반지름. 밴드가 z16 고정이므로 z15=0.5배(264px) · z16=528px · z17=2배(1,056px) · z18=4배(2,112px). */
export function hexRadiusForZoom(z){const zz=Number(z);const band=HEX_MAX_BAND_ZOOM;const k=Math.max(0.125,Math.min(4,Math.pow(2,(isFinite(zz)?zz:15)-band)));return{band,k,R:(HEX_WIDTH_PX/Math.sqrt(3))*k,hexW:HEX_WIDTH_PX*k};}
export function hexAggregate(cells,projectFn,R){
  const agg=new Map();
  for(const c of cells||[]){
    if(!c||c.lat==null||c.lng==null)continue;
    let p=null;try{p=projectFn(+c.lat,+c.lng);}catch(e){p=null;}
    if(!p||!isFinite(p.x)||!isFinite(p.y))continue;
    const h=hexOfPixel(p.x,p.y,R);const key=h.q+","+h.r;
    let a=agg.get(key);
    if(!a){a={key,q:h.q,r:h.r,count:0,baemin:0,coupang:0,recent:0,at:0,cells:[]};agg.set(key,a);}
    a.count+=+c.count||0;a.baemin+=+c.baemin||0;a.coupang+=+c.coupang||0;a.recent+=+c.recent||0;
    if((+c.at||0)>a.at)a.at=+c.at;
    if(c.id!=null)a.cells.push(String(c.id));
  }
  return agg;
}
/* 사용자 원칙 "너무 거슬리지 않게": 채우기 투명도 20~30% · 1px 은은한 외곽선 · 작고 선명한 숫자(14~16px) + 얇은 헤일로 */
export const HEX_PALETTES={
  dark:{
    fill:["#0072B2","#56B4E9","#F0E442","#E69F00","#D55E00"],
    fillAlpha:[0.22,0.24,0.25,0.27,0.30],
    stroke:["rgba(150,212,255,.52)","rgba(170,228,255,.52)","rgba(255,244,160,.52)","rgba(255,206,140,.54)","rgba(255,170,120,.58)"],
    strokeW:1,
    text:"#FFFFFF",
    halo:"rgba(6,10,18,.72)",
    haloK:0.17,
    swatchStroke:["rgba(150,212,255,.9)","rgba(170,228,255,.9)","rgba(255,244,160,.9)","rgba(255,206,140,.9)","rgba(255,170,120,.92)"]
  },
  light:{
    fill:["#0072B2","#56B4E9","#F0E442","#E69F00","#D55E00"],
    fillAlpha:[0.20,0.21,0.24,0.25,0.28],
    stroke:["rgba(0,72,120,.55)","rgba(20,110,150,.55)","rgba(110,92,0,.55)","rgba(120,72,0,.55)","rgba(120,44,0,.58)"],
    strokeW:1,
    text:"#0B1220",
    halo:"rgba(255,255,255,.86)",
    haloK:0.2,
    swatchStroke:["rgba(0,72,120,.9)","rgba(20,110,150,.9)","rgba(110,92,0,.9)","rgba(120,72,0,.9)","rgba(120,44,0,.92)"]
  }
};
