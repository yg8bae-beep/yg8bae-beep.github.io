/* ═══════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.109 — 칭호 북(Title Book) · 배지 도감(Badge Book)
 *  · 순수 뷰 헬퍼 — 상태/모델은 economy.js 가 넘겨준다(vm).
 *  · 한 화면에서 탭 전환 [칭호 북 | 배지 도감], 칭호마다 획득 조건 + 진행도.
 *  · 본인: 보유 칭호를 눌러 대표 칭호로 장착 · 미보유는 조건 안내.
 *  · 타인: 그 사람이 보유한 칭호만 보유 표시(대표 칭호 강조), 진행도는 비공개.
 * ═══════════════════════════════════════════════════════════════════════════ */
import{esc,fmtInt}from"./util.js";
import{hvHeroTeaserHTML,hvSecretSectionHTML,hvInviteSectionHTML,hvShareRowHTML}from"./hidden_viral_v43110.js";

export const TB_RAR_LABEL={common:"일반",advanced:"고급",rare:"레어",epic:"에픽",unique:"유니크",legend:"레전드",mythic:"신화",master:"마스터",grand:"그랜드",imperial:"임페리얼",eternal:"이터널",maximum_black:"맥시멈 블랙"};
export function tbRarLabel(r){const k=String(r==null?"":r).toLowerCase();return TB_RAR_LABEL[k]||"일반";}

export const TB_CATS=[
  {key:"all",label:"전체"},
  {key:"distance",label:"거리"},
  {key:"ride",label:"운행"},
  {key:"time",label:"시간대"},
  {key:"weather",label:"날씨"},
  {key:"stamp",label:"스탬프"},
  {key:"activity",label:"활동"},
  {key:"achieve",label:"업적"},
  {key:"shop",label:"상점"},
  {key:"basic",label:"기본"}
];
const TB_CAT_LABEL={};for(const c of TB_CATS)TB_CAT_LABEL[c.key]=c.label;
export function tbCatLabel(k){return TB_CAT_LABEL[k]||k||"";}

const TB_HONOR_CAT={totalKm:"distance",totalAllKm:"distance",maxDayKm:"distance",safekm:"distance",deliveries:"ride",attendance:"ride",streak:"ride",weekend:"ride",tripTimeHours:"ride",maxSpeed:"ride",time0:"time",time1:"time",time2:"time",time3:"time",time4:"time",time5:"time",time6:"time"};
export function tbCatOf(it){
  if(!it)return "basic";
  if(it.honor){const k=String(it.honor.kind||"");if(TB_HONOR_CAT[k])return TB_HONOR_CAT[k];if(/^stamp/.test(k))return "stamp";if(/Rides$/.test(k))return "weather";return "activity";}
  if(it.timeTitle)return "time";
  if(it.ach||it.grantOnly)return "achieve";
  if(it.default)return "basic";
  return "shop";
}

const TB_TIME_BUCKET_TEXT=["새벽(05~08시)","아침(08~11시)","점심(11~14시)","오후(14~17시)","황혼(17~20시)","저녁(20~22시)","심야(22~05시)"];
export function tbBadgeCond(b){
  const k=String((b&&b.kind)||"");const n=fmtInt((b&&b.need)||0);const u=(b&&b.unit)||"";
  if(k==="deliveries")return `누적 배달 완료 ${n}${u}`;
  if(k==="safekm")return `무과속 주행 ${n}${u}`;
  if(k==="streak")return `연속 출근 ${n}${u}`;
  if(k==="weekend")return `주말 운행 ${n}${u}`;
  if(k==="allday")return `하루 전 시간대 운행 ${n}${u}`;
  if(k==="community")return `커뮤니티 기여(제보·후기·응원) ${n}${u}`;
  if(/^time[0-6]$/.test(k))return `${TB_TIME_BUCKET_TEXT[+k.slice(4)]||k} 배달 완료 ${n}${u}`;
  return `${(b&&b.catLabel)||"배지"} ${n}${u}`;
}

function tbChip(attr,key,label,on,extra){
  return `<button class="tb-chip${on?" on":""}" type="button" ${attr}="${esc(key)}" aria-pressed="${on?"true":"false"}"${extra||""}>${esc(label)}</button>`;
}

function tbTitleCard(x,isMe){
  const cls=`tb-card${x.owned?" on":""}${x.equipped?" rep":""}`;
  const flag=x.equipped?`<span class="tb-flag rep">♛ 대표</span>`:(x.owned?`<span class="tb-flag on">보유</span>`:`<span class="tb-flag">미보유</span>`);
  const act=isMe?(x.owned?(x.equipped?"none":"equip"):"locked"):"info";
  const prog=x.prog?`<span class="tb-prog"><span class="tb-bar" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,Number(x.pct)||0))}%"></i></span><em>${esc(x.prog)}</em></span>`:"";
  const actRow=(isMe&&x.owned&&!x.equipped)?`<span class="tb-act">대표 칭호로 장착 ›</span>`:(isMe&&!x.owned?`<span class="tb-act tb-act-lock">해금 조건 보기 ›</span>`:"");
  return `<button class="${cls}" type="button" data-tb-item="${esc(x.id)}" data-tb-act="${act}" aria-label="${esc(x.name)} · ${x.equipped?"대표 칭호":(x.owned?"보유":"미보유")} · ${esc(x.cond)}">
    <span class="tb-card-top"><b class="tb-name">${esc(x.name)}</b><span class="tb-rar" data-rar="${esc(x.rarity)}">${esc(x.rar)}</span>${flag}</span>
    <span class="tb-cond">${esc(x.cond)}</span>
    ${prog}
    ${actRow}
  </button>`;
}

function tbBadgeCard(b,isMe){
  const cls=`tb-card tb-bcard${b.unlocked?" on":""}`;
  const flag=b.unlocked?`<span class="tb-flag on">획득</span>`:`<span class="tb-flag">미획득</span>`;
  const rpm=b.rpm?`<span class="tb-rpm">+${fmtInt(b.rpm)} RPM</span>`:"";
  const prog=(isMe&&b.known)?`<span class="tb-prog"><span class="tb-bar" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,Number(b.pct)||0))}%"></i></span><em>${fmtInt(b.progress||0)} / ${fmtInt(b.need||1)}${esc(b.unit||"")}</em></span>`:(b.unlocked?`<span class="tb-act tb-act-done">달성 완료</span>`:"");
  return `<div class="${cls}" data-tb-badge="${esc(b.code)}" data-badge-code="${esc(b.code)}" role="listitem">
    <span class="tb-card-top"><b class="tb-name">${esc(b.name)}</b>${rpm}${flag}</span>
    <span class="tb-cond">${esc(tbBadgeCond(b))}</span>
    ${prog}
  </div>`;
}

export function tbTitleBookHTML(vm){
  vm=vm||{};
  const isMe=!!vm.isMe;
  const tab=vm.tab==="badge"?"badge":"title";
  const items=Array.isArray(vm.items)?vm.items:[];
  const total=Number(vm.totalCount)||items.length;
  const ownedCount=Number(vm.ownedCount)||0;
  const badgeTotal=Number(vm.badgeTotal)||0;
  const badgeOwned=Number(vm.badgeOwnedCount)||0;
  const pct=total?Math.round(ownedCount/total*100):0;
  const eq=items.find((x)=>x.equipped)||items.find((x)=>x.id===vm.equippedId)||null;
  const status=vm.status==="owned"?"owned":(vm.status==="locked"?"locked":"all");
  const cat=TB_CAT_LABEL[vm.cat]?vm.cat:"all";
  const head=`
  <div class="tb-hero">
    <div class="tb-hero-main">
      <div class="tb-hero-k">${isMe?"MAXIMUM RIDER · MY TITLES":esc(vm.ownerName||"라이더")+" · TITLE BOOK"}</div>
      <div class="tb-hero-n"><b>${fmtInt(ownedCount)}</b><span>/ ${fmtInt(total)} 칭호 보유</span></div>
      <div class="tb-hero-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
      ${hvHeroTeaserHTML()}
    </div>
    <div class="tb-hero-pct"><b>${pct}%</b><small>수집률</small></div>
  </div>
  ${tab==="title"&&eq?`<div class="tb-rep" data-tb-rep="1"><span class="tb-rep-k">♛ 대표 칭호</span><b class="tb-rep-name">${esc(eq.name)}</b><span class="tb-rep-meta">${esc(eq.rar)} · ${esc(tbCatLabel(eq.cat))}</span></div>`:""}
  <div class="tb-tabs" role="tablist" aria-label="칭호 북 · 배지 도감">
    <button class="tb-tab${tab==="title"?" on":""}" type="button" role="tab" aria-selected="${tab==="title"}" data-tb-tab="title">♛ 칭호 북<em>${fmtInt(ownedCount)}</em></button>
    <button class="tb-tab${tab==="badge"?" on":""}" type="button" role="tab" aria-selected="${tab==="badge"}" data-tb-tab="badge">✦ 배지 도감<em>${fmtInt(badgeOwned)}</em></button>
  </div>`;

  if(tab==="badge"){
    const badges=Array.isArray(vm.badges)?vm.badges:[];
    const bcats=Array.isArray(vm.badgeCats)&&vm.badgeCats.length?vm.badgeCats:[];
    const bcat=String(vm.badgeCat||"all");
    const list=badges.filter((b)=>bcat==="all"||b.cat===bcat);
    const sections=bcats.map((c)=>{
      const all=badges.filter((b)=>b.cat===c.key);
      const rows=all.filter((b)=>bcat==="all"||b.cat===bcat);
      if(!rows.length)return "";
      const on=all.filter((b)=>b.unlocked).length;
      return `<section class="tb-sec" data-tb-sec="${esc(c.key)}"><div class="tb-sec-head"><b>${esc(c.label)}</b><span>보유 ${on} / ${all.length}</span></div><div class="tb-list" role="list">${rows.map((b)=>tbBadgeCard(b,isMe)).join("")}</div></section>`;
    }).join("");
    const knownNote=isMe?"":(vm.badgeKnown?"":"보유 배지 목록은 최신 버전을 쓰는 라이더부터 표시돼요.");
    return `<div class="tb-host tb-badgehost" data-tb-tabview="badge">${head}
      <div class="tb-subline"><span>배지 <b>${fmtInt(badgeOwned)}</b> / ${fmtInt(badgeTotal)}</span><span>달성 시 RPM 보상은 1회 지급</span></div>
      <div class="tb-filrow"><span class="tb-fillbl">분류</span><div class="tb-chips tb-chips-scroll" role="group" aria-label="배지 분류">
        ${tbChip("data-tb-bcat","all","전체",bcat==="all")}${bcats.map((c)=>tbChip("data-tb-bcat",c.key,c.label,bcat===c.key)).join("")}
      </div></div>
      ${knownNote?`<div class="tb-note">${esc(knownNote)}</div>`:""}
      ${list.length?sections:`<div class="tb-empty">조건에 맞는 배지가 없어요</div>`}
    </div>`;
  }

  const filtered=items.filter((x)=>(status==="all"||(status==="owned"?x.owned:!x.owned))&&(cat==="all"||x.cat===cat));
  const sortKey=(a,b)=>{
    if((b.equipped?1:0)!==(a.equipped?1:0))return (b.equipped?1:0)-(a.equipped?1:0);
    if(status==="owned"){const r=(b.rarRank||0)-(a.rarRank||0);if(r)return r;}
    const k=(a.sortKey||0)-(b.sortKey||0);if(k)return k;
    return String(a.name||"").localeCompare(String(b.name||""),"ko");
  };
  let body="";
  if(status==="owned"){
    const rows=filtered.slice().sort((a,b)=>(b.equipped?1:0)-(a.equipped?1:0)||((b.rarRank||0)-(a.rarRank||0))||((a.sortKey||0)-(b.sortKey||0))||String(a.name||"").localeCompare(String(b.name||""),"ko"));
    body=`<section class="tb-sec" data-tb-sec="owned"><div class="tb-sec-head"><b>${isMe?"보유 칭호":"보유 칭호"}</b><span>${rows.length}종${isMe?" · 눌러서 대표로 장착":""}</span></div><div class="tb-list" role="list">${rows.map((x)=>tbTitleCard(x,isMe)).join("")}</div></section>`;
  } else {
    const cats=TB_CATS.filter((c)=>c.key!=="all"&&(cat==="all"||c.key===cat));
    body=cats.map((c)=>{
      const rows=filtered.filter((x)=>x.cat===c.key).sort(sortKey);
      if(!rows.length)return "";
      const all=items.filter((x)=>x.cat===c.key);
      const on=all.filter((x)=>x.owned).length;
      return `<section class="tb-sec" data-tb-sec="${esc(c.key)}"><div class="tb-sec-head"><b>${esc(c.label)}</b><span>보유 ${on} / ${all.length}</span></div><div class="tb-list" role="list">${rows.map((x)=>tbTitleCard(x,isMe)).join("")}</div></section>`;
    }).join("");
  }
  const ownedN=ownedCount,lockedN=Math.max(0,total-ownedN);
  return `<div class="tb-host tb-titlehost" data-tb-tabview="title">${head}
    ${hvShareRowHTML(isMe)}
    ${hvSecretSectionHTML({isMe,ownerName:vm.ownerName})}
    ${hvInviteSectionHTML({isMe})}
    <div class="tb-filrow"><span class="tb-fillbl">보유</span><div class="tb-chips tb-chips-scroll" role="group" aria-label="보유 상태">
      ${tbChip("data-tb-status","all",`전체 ${fmtInt(total)}`,status==="all")}
      ${tbChip("data-tb-status","owned",`보유 ${fmtInt(ownedN)}`,status==="owned")}
      ${tbChip("data-tb-status","locked",`미보유 ${fmtInt(lockedN)}`,status==="locked")}
    </div></div>
    <div class="tb-filrow"><span class="tb-fillbl">분류</span><div class="tb-chips tb-chips-scroll tb-cats" role="group" aria-label="칭호 분류">
      ${TB_CATS.map((c)=>tbChip("data-tb-cat",c.key,c.label,cat===c.key)).join("")}
    </div></div>
    ${body||`<div class="tb-empty">조건에 맞는 칭호가 없어요</div>`}
  </div>`;
}
