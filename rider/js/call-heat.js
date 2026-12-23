export const HEAT_CELL_M=200;
export const HEAT_TTL_MS=24*60*60*1000;
export const HEAT_RECENT_MS=2*60*60*1000;
export const HEAT_RADIUS_KM=[1,3,5];
export const HEAT_RADIUS_DEFAULT=3;
export const HEAT_FLOOR=5;
export const HEAT_FILTERS=[{key:"all",label:"전체"},{key:"baemin",label:"배민"},{key:"coupang",label:"쿠팡"}];
export const HEAT_LEVEL_COLORS=["#3B82F6","#38BDF8","#E5B935","#FB923C","#DC2626"];
export const HEAT_LEVEL_LABELS=["낮음","보통","활성","높음","최다 핫존"];
export const HEAT_PCT_STOPS=[0,25,50,75,100];
const M_PER_DEG_LAT=111320;const D_LAT=HEAT_CELL_M/M_PER_DEG_LAT;
export function heatAppKey(app){const s=String(app||"");if(s.includes("배민"))return"baemin";if(s.includes("쿠팡"))return"coupang";return null;}
function dLngAt(lat){const cos=Math.max(0.2,Math.cos((lat*Math.PI)/180));return HEAT_CELL_M/(M_PER_DEG_LAT*cos);}
export function heatCellId(lat,lng){const la=Number(lat),ln=Number(lng);if(!isFinite(la)||!isFinite(ln))return null;const ix=Math.floor(la/D_LAT);const centerLat=(ix+0.5)*D_LAT;const dLng=dLngAt(centerLat);const iy=Math.floor(ln/dLng);return{id:`${ix}_${iy}`,ix,iy};}
export function heatCellCenter(ix,iy){const lat=(Number(ix)+0.5)*D_LAT;const lng=(Number(iy)+0.5)*dLngAt(lat);return{lat,lng};}
export function emptyHeat(){return{v:1,cells:{}};}
function havKm(a,b,c,d){const R=6371;const tr=(x)=>(x*Math.PI)/180;const dLa=tr(c-a),dLo=tr(d-b);const q=Math.sin(dLa/2)**2+Math.cos(tr(a))*Math.cos(tr(c))*Math.sin(dLo/2)**2;return 2*R*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));}
export function heatDistanceKm(anchor,cell){if(!anchor||!cell)return Infinity;return havKm(+anchor.lat,+anchor.lng,+cell.lat,+cell.lng);}
export function recordCallHeat(store,{lat,lng,app,now=Date.now()}={}){
  const key=heatAppKey(app);const cell=heatCellId(lat,lng);if(!key||!cell)return null;
  const s=store&&typeof store==="object"?store:emptyHeat();if(s.v!==1)s.v=1;if(!s.cells||typeof s.cells!=="object")s.cells={};
  const c=s.cells[cell.id]||{baemin:0,coupang:0,at:0};
  c[key]=(+c[key]||0)+1;c.at=Math.max(+c.at||0,+now||Date.now());
  /* v4.3.35: 최근 2시간 실시간 가중 정규화용 타임스탬프(앱별 · 셀당 최대 120개) */
  if(!c.ts||typeof c.ts!=="object")c.ts={};
  const arr=Array.isArray(c.ts[key])?c.ts[key]:[];
  arr.push(+now||Date.now());if(arr.length>120)arr.splice(0,arr.length-120);c.ts[key]=arr;
  if(!Array.isArray(c.ts[key]))c.ts[key]=arr;
  s.cells[cell.id]=c;return{cellId:cell.id,key,count:c[key]};
}
export function pruneCallHeat(store,now=Date.now(),ttl=HEAT_TTL_MS){const s=store&&typeof store==="object"?store:emptyHeat();const cells=s.cells||(s.cells={});for(const[id,c]of Object.entries(cells)){const total=(+c.baemin||0)+(+c.coupang||0);if(!total||now-(+c.at||0)>ttl)delete cells[id];}return s;}
export function heatCount(store,filter="all",now=Date.now(),ttl=HEAT_TTL_MS){let n=0;for(const c of Object.values((store&&store.cells)||{})){if(now-(+c.at||0)>ttl)continue;n+=filter==="baemin"?(+c.baemin||0):filter==="coupang"?(+c.coupang||0):((+c.baemin||0)+(+c.coupang||0));}return n;}
function recentOf(c,filter,now){try{const ts=c&&c.ts||{};const cut=now-HEAT_RECENT_MS;let n=0;const keys=filter==="baemin"?["baemin"]:filter==="coupang"?["coupang"]:["baemin","coupang"];for(const k of keys){const arr=Array.isArray(ts[k])?ts[k]:[];for(const t of arr){if(+t>=cut)n+=1;}}return n;}catch(e){return 0;}}
export function heatCellsFor(store,filter="all",now=Date.now(),ttl=HEAT_TTL_MS){const out=[];for(const[id,c]of Object.entries((store&&store.cells)||{})){if(now-(+c.at||0)>ttl)continue;const b=+c.baemin||0,k=+c.coupang||0;const count=filter==="baemin"?b:filter==="coupang"?k:b+k;if(!count)continue;const parts=String(id).split("_");const ix=Number(parts[0]),iy=Number(parts[1]);if(!isFinite(ix)||!isFinite(iy))continue;const p=heatCellCenter(ix,iy);out.push({id,lat:p.lat,lng:p.lng,baemin:b,coupang:k,count,at:+c.at||0,recent:recentOf(c,filter,now)});}return out.sort((a,b)=>b.count-a.count);}
export function heatIntensity(count,max){const m=Math.max(1,+max||1);return Math.max(0.2,Math.min(1,Math.log1p(+count||0)/Math.log1p(m)));}
export function heatLevelOf(pct){const p=Math.max(0,Math.min(100,+pct||0));if(p<20)return 0;if(p<40)return 1;if(p<60)return 2;if(p<80)return 3;return 4;}
export function heatColor(t){const x=Math.max(0,Math.min(1,+t||0));return HEAT_LEVEL_COLORS[heatLevelOf(x*100)];}
/* v4.3.35: 반경(1/3/5km) 실시간 정규화 — 최근 2시간 가중 + 오늘 누적, 최소 기준선 floor, 픽업 1~2건은 40% 이하 상한 */
export function heatCellsForMap(store,filter="all",now=Date.now(),ttl=HEAT_TTL_MS,opts={}){
  const anchor=opts&&opts.anchor||null;const radiusKm=Number(opts&&opts.radiusKm)||0;const floor=Math.max(1,Number(opts&&opts.floor)||HEAT_FLOOR);
  const all=heatCellsFor(store,filter,now,ttl);
  const cells=(anchor&&radiusKm>0)?all.filter((c)=>heatDistanceKm(anchor,c)<=radiusKm):all;
  const label=filter==="baemin"?"배민":filter==="coupang"?"쿠팡":"전체";
  const anyRecent=cells.some((c)=>c.recent>0);
  const scoreOf=(c)=>anyRecent?(c.recent*2+c.count):c.count;
  const maxRaw=cells.reduce((m,c)=>Math.max(m,scoreOf(c)),0);
  const baseline=Math.max(maxRaw,floor);
  const totalCount=cells.reduce((a,c)=>a+c.count,0);
  const totalRecent=cells.reduce((a,c)=>a+c.recent,0);
  const maxCount=cells.reduce((m,c)=>Math.max(m,c.count),0);
  const out=cells.map((c)=>{
    const score=scoreOf(c);
    let pct=Math.max(0,Math.min(100,Math.round((score/baseline)*100)));
    if(c.count<=2)pct=Math.min(pct,40);
    const level=heatLevelOf(pct);
    return{...c,score,pct,level,intensity:Math.max(0.12,pct/100),color:HEAT_LEVEL_COLORS[level],levelLabel:HEAT_LEVEL_LABELS[level],label,recentMode:anyRecent,radiusKm,floor:baseline,totalCount,totalRecent,maxCount};
  }).sort((a,b)=>b.pct-a.pct);
  out.summary={cells:out.length,totalCount,totalRecent,maxCount,baseline,recentMode:anyRecent,radiusKm,anchor:anchor?{lat:+anchor.lat,lng:+anchor.lng}:null};
  return out;
}
