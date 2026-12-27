/* ════════════ v4.3.62: 기존 기록 파일 가져오기 — 순수 로컬 파서 (서버 전송 0 · eval/new Function 0) ════════════
 *  · CSV/TSV/세미콜론 · JSON(배열·records·deliveries/missions/expenses·전체 백업) · 엑셀(.xlsx) 시트행
 *  · 헤더 자동 인식(한글/영문 다중 매칭): 날짜·시각·금액·건수·미션·경비·구분·플랫폼·메모·카테고리
 *  · 레코드 형식: {kind:"delivery"|"mission"|"expense", at, amount, count, platform, memo, category}
 *  · 중복 판정 키: kind|at|amount|memo(trim) — 기존 달력 기록은 덮어쓰지 않고 중복만 건너뛴다. */
export const IMPORT_MAX_BYTES = 10 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 60000;

function impStr(v){return v==null?"":String(v);}
function impTrim(v){return impStr(v).replace(/\u00a0/g," ").trim();}

export function importParseNumber(v){
  if(v==null) return 0;
  if(typeof v==="number") return isFinite(v)?Math.round(v):0;
  let s=impTrim(v).replace(/\uFFE6|\u20A9|원|KRW/gi,"").replace(/[, ]/g,"").replace(/^\+/,"");
  if(!s) return 0;
  const neg=/^\(.*\)$/.test(s)||s.startsWith("-");
  s=s.replace(/[()]/g,"").replace(/^-/,"");
  const n=parseFloat(s);
  if(!isFinite(n)) return 0;
  const out=Math.round(Math.abs(n));
  return neg?-out:out;
}

export function importParseDateValue(v, timeV){
  try{
    if(v==null) return 0;
    let s=impTrim(v);
    if(!s) return 0;
    /* epoch ms (JSON 숫자/문자열) */
    if(/^\d{13}$/.test(s)){ const t=Number(s); return t>1e12?t:0; }
    let hh=null, mi=null, ss=0;
    /* 엑셀 시리얼(정수부 날짜 + 소수부 시각) */
    if(/^\d{5}(\.\d+)?$/.test(s)){
      const n=Number(s);
      if(n>=20000&&n<80000){
        const days=Math.floor(n); const frac=n-days;
        const d=new Date(Date.UTC(1899,11,30)+days*86400000);
        let H=12,M=0;
        if(frac>0.001){ const mins=Math.round(frac*24*60); H=Math.floor(mins/60); M=mins%60; }
        return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),H,M,0).getTime();
      }
    }
    /* 시각 분리: 같은 값 안의 HH:MM(:SS) / HH시 MM분 / YYYYMMDDHHMM */
    let datePart=s, timePart=impTrim(timeV);
    const compact=s.match(/^(\d{4})(\d{2})(\d{2})(?:\s*(\d{2})(\d{2}))?$/);
    let y=null,mo=null,da=null;
    if(compact){ y=+compact[1]; mo=+compact[2]; da=+compact[3]; if(compact[4]!=null){ hh=+compact[4]; mi=+compact[5]; } }
    if(y==null){
      const tm=s.match(/(?:^|\s|T)(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if(tm){ hh=+tm[1]; mi=+tm[2]; ss=+(tm[3]||0); datePart=s.slice(0,tm.index).trim(); if(!datePart) datePart=s.slice(tm.index+tm[0].length).trim(); }
      else {
        const tk=s.match(/(\d{1,2})\s*시\s*(\d{1,2})?\s*분?/);
        if(tk){ hh=+tk[1]; mi=+(tk[2]||0); datePart=s.replace(tk[0],"").trim(); }
      }
    }
    if(y==null){
      const kr=datePart.match(/(?:(\d{4})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일?/);
      if(kr){ y=kr[1]?+kr[1]:null; mo=+kr[2]; da=+kr[3]; }
    }
    if(y==null){
      const iso=datePart.match(/(\d{4})\s*[-.\/]\s*(\d{1,2})\s*[-.\/]\s*(\d{1,2})/);
      if(iso){ y=+iso[1]; mo=+iso[2]; da=+iso[3]; }
    }
    if(y==null){
      const md=datePart.match(/^(\d{1,2})\s*[-.\/]\s*(\d{1,2})\.?$/);
      if(md){ mo=+md[1]; da=+md[2]; y=new Date().getFullYear(); }
    }
    if(y==null||mo==null||da==null) return 0;
    if(hh==null&&timePart){
      const tm2=timePart.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if(tm2){ hh=+tm2[1]; mi=+tm2[2]; ss=+(tm2[3]||0); }
      else { const tk2=timePart.match(/(\d{1,2})\s*시\s*(\d{1,2})?\s*분?/); if(tk2){ hh=+tk2[1]; mi=+(tk2[2]||0); } else { const tc=timePart.match(/^(\d{1,2})(\d{2})$/); if(tc&&+tc[1]<=23&&+tc[2]<=59){ hh=+tc[1]; mi=+tc[2]; } } }
    }
    if(mo<1||mo>12||da<1||da>31) return 0;
    if(hh==null) hh=12; /* 시각 미상 → 같은 영업일(06시 컷오프) 안의 정오로 귀속 */
    if(mi==null) mi=0;
    if(hh<0||hh>23||mi<0||mi>59) { hh=12; mi=0; }
    let d=new Date(y,mo-1,da,hh,mi,ss||0,0);
    if(d.getMonth()!==mo-1||d.getDate()!==da) return 0;
    if(y===new Date().getFullYear() && !/\d{4}/.test(datePart) && d.getTime()>Date.now()+86400000){
      d=new Date(y-1,mo-1,da,hh,mi,ss||0,0);
    }
    return d.getTime();
  }catch(e){ return 0; }
}

/* 헤더 셀(원문) → 컬럼 키. 우선순위 규칙 순서대로 첫 매칭을 쓰고, 이미 배정된 키/컬럼은 건너뛴다. */
const IMPORT_COL_RULES=[
  ["date",/(날짜|일자|일시|거래일|운행일|배달일|사용일|기준일|datetime|^date$|^at$|^day$)/i],
  ["time",/(시각|^시간$|^time$|hour)/i],
  ["mission",/(미션|프로모션|보너스|인센티브|추가\s*수당|mission|promo|bonus)/i],
  ["expense",/(경비|지출|사용액|유류|주유|정비|식대|expense|cost)/i],
  ["amount",/(금액|수입|배달료|수익|매출|정산\s*금액|수령액|지급액|합계|총액|amount|^price$|^amt$|total)/i],
  ["count",/(건수|수량|count|qty|quantity)/i],
  ["platform",/(플랫폼|^앱$|^앱\s*명$|^app$|platform)/i],
  ["kind",/(구분|종류|유형|분류|type|category)/i],
  ["category",/(카테고리|경비\s*항목|항목\s*구분|분류\s*명)/i],
  ["memo",/(메모|비고|상호|가맹점|적요|memo|note|description|desc)/i],
  ["memo",/(내용|항목|품목|이름|name|item)/i],
  ["count2",/(^건$)/i],
];

export function importDetectColumns(header){
  const cols={date:-1,time:-1,amount:-1,count:-1,kind:-1,platform:-1,category:-1,memo:-1,mission:-1,expense:-1};
  const used={};
  const hdr=(header||[]).map((h)=>impTrim(h));
  for(const [key,re] of IMPORT_COL_RULES){
    if(used[key]) continue;
    for(let i=0;i<hdr.length;i++){
      if(cols[key]>=0&&key!=="memo") break;
      if(used["_c"+i]&&key!=="memo") continue;
      if(re.test(hdr[i])){
        const k=key==="count2"?"count":key;
        if(cols[k]>=0&&k!=="memo") continue;
        if(k==="memo"&&cols.memo>=0&&hdr[i].length<=hdr[cols.memo].length&&!/메모|비고|memo|note|상호|가맹점|적요|desc/i.test(hdr[i])) continue;
        cols[k]=i;
        if(k!=="memo") used["_c"+i]=true;
        break;
      }
    }
  }
  return cols;
}

/* 구분·메모 텍스트로 레코드 종류 판별 (경비 → 미션 → 배달) */
export function importKindFromText(text){
  const t=impStr(text);
  if(/(경비|지출|유류|주유|정비|식대|결제|구매|expense|cost)/i.test(t)) return "expense";
  if(/(미션|프로모션|보너스|인센티브|추가\s*수당|mission|promo|bonus)/i.test(t)) return "mission";
  return "delivery";
}

export function importRecordsFromTable(header, rows){
  const cols=importDetectColumns(header);
  const records=[]; let skipped=0;
  const hasAmt=cols.amount>=0||cols.mission>=0||cols.expense>=0;
  if(!hasAmt){ let _cr=null; try{_cr=importColumnReport(header,rows,cols,(rows||[]).length,(rows||[]).length);}catch(e){} return {records, skipped:(rows||[]).length, cols, colReport:_cr}; }
  /* v4.3.95: 행 상한을 CSV·XLSX·JSON 공통 적용 — 초과 시 에러(부분 반영 금지) */
  if((rows||[]).length>IMPORT_MAX_ROWS){ const err=new Error("행이 너무 많아요 — 최대 60,000행까지 가져올 수 있어요"); err.code="too_many_rows"; throw err; }
  for(const row of (rows||[])){
    if(!row||!row.length) { continue; }
    const cell=(k)=>{const i=cols[k]; return i>=0&&i<row.length?impTrim(row[i]):"";};
    const main=importParseNumber(cell("amount"));
    const mis=cols.mission>=0?importParseNumber(cell("mission")):0;
    const exp=cols.expense>=0?importParseNumber(cell("expense")):0;
    if(main<=0&&mis<=0&&exp<=0) { skipped++; continue; }
    const at=importParseDateValue(cell("date"), cell("time"));
    if(!at) { skipped++; continue; }
    const kindTxt=cell("kind")+" "+cell("category")+" "+cell("memo");
    let kind=importKindFromText(kindTxt);
    let amount=main;
    if(exp>0&&(kind==="expense"||main<=0)) { kind="expense"; amount=exp; }
    else if(mis>0&&(kind==="mission"||main<=0)) { kind="mission"; amount=mis; }
    else if(main<=0){ amount=Math.max(mis,exp); }
    if(amount<=0) { skipped++; continue; }
    const cnt=Math.max(1, Math.round(importParseNumber(cell("count"))||1));
    const rec={kind, at, amount:Math.abs(amount), count:kind==="delivery"?cnt:1, platform:cell("platform").slice(0,20), memo:cell("memo").slice(0,120), category:kind==="expense"?(cell("category")||"").slice(0,20):""};
    records.push(rec);
  }
  let colReport=null; try{colReport=importColumnReport(header,rows,cols,skipped,(rows||[]).length);}catch(e){}
  return {records, skipped, cols, colReport};
}

/* ── CSV/TSV/세미콜론 파서 (따옴표·따옴표 안 줄바꿈·"" 이스케이프 지원) ── */
export function importParseDelimited(text){
  let src=impStr(text);
  if(src.charCodeAt(0)===0xFEFF) src=src.slice(1);
  /* 구분자 자동: 첫 비어있지 않은 줄에서 따옴표 밖 개수 최대 */
  let line0=""; for(const ln of src.split(/\r\n|\n|\r/)){ if(ln.trim()){ line0=ln; break; } }
  let inQ=false, cComma=0, cTab=0, cSemi=0;
  for(let i=0;i<line0.length;i++){ const ch=line0[i]; if(ch==='"') inQ=!inQ; else if(!inQ){ if(ch===",")cComma++; else if(ch==="\t")cTab++; else if(ch===";")cSemi++; } }
  const delim=(cTab>cComma&&cTab>=cSemi)?"\t":(cSemi>cComma?";":",");
  const rows=[]; let row=[]; let cur=""; let q=false;
  for(let i=0;i<src.length;i++){
    const ch=src[i];
    if(q){
      if(ch==='"'){ if(src[i+1]==='"'){ cur+='"'; i++; } else q=false; }
      else if(cur.length<4000) cur+=ch;
    } else {
      if(ch==='"'){ q=true; }
      else if(ch===delim){ row.push(cur.length>4000?cur.slice(0,4000):cur); cur=""; }
      else if(ch==="\r"||ch==="\n"){
        if(ch==="\r"&&src[i+1]==="\n") i++;
        row.push(cur.length>4000?cur.slice(0,4000):cur); cur="";
        if(row.some((x)=>impTrim(x).length>0)) rows.push(row);
        row=[];
        if(rows.length>IMPORT_MAX_ROWS) break;
      } else if(cur.length<4000) cur+=ch;
    }
  }
  if(cur.length>0||row.length>0){ row.push(cur.length>4000?cur.slice(0,4000):cur); if(row.some((x)=>impTrim(x).length>0)) rows.push(row); }
  if(!rows.length) return {header:[], rows:[], delimiter:delim};
  const header=rows[0].map((h)=>impTrim(h));
  return {header, rows:rows.slice(1), delimiter:delim};
}

export function importParseCsvToRecords(text){
  const t=importParseDelimited(text);
  const r=importRecordsFromTable(t.header,t.rows);
  return {records:r.records, skipped:r.skipped, cols:r.cols, header:t.header, colReport:r.colReport||null};
}

export function importRowsFromObjects(arr){
  if(!Array.isArray(arr)||!arr.length) return {header:[], rows:[]};
  const header=[]; const seen={};
  for(const o of arr){ if(!o||typeof o!=="object") continue; for(const k of Object.keys(o)){ if(!seen[k]){ seen[k]=1; header.push(k); } } }
  const rows=arr.filter((o)=>o&&typeof o==="object").map((o)=>header.map((k)=>o[k]==null?"":String(o[k])));
  return {header, rows};
}

export function importRecordsFromLedger(led){
  const records=[]; let skipped=0;
  if(!led||typeof led!=="object") return {records, skipped:0};
  const add=(kind,at,amount,count,platform,memo,category)=>{
    if(!at||!(amount>0)){ skipped++; return; }
    records.push({kind, at, amount:Math.abs(Math.round(amount)), count:Math.max(1,Math.round(count||1)), platform:impStr(platform), memo:impStr(memo), category:impStr(category)});
  };
  for(const d of (Array.isArray(led.deliveries)?led.deliveries:[])){
    if(!d||typeof d!=="object"||d.excluded) continue;
    const st=d.stage; if(st&&st!=="done") continue;
    add("delivery", importParseDateValue(d.at), importParseNumber(d.price!=null?d.price:d.amount), d.count||1, d.app||d.platform||"", d.memo||d.name||"", "");
  }
  for(const m of (Array.isArray(led.missions)?led.missions:[])){
    if(!m||typeof m!=="object") continue;
    add("mission", importParseDateValue(m.at), importParseNumber(m.amount!=null?m.amount:m.price), 1, m.app||m.platform||"", m.name||m.memo||"", "");
  }
  for(const x of (Array.isArray(led.expenses)?led.expenses:[])){
    if(!x||typeof x!=="object") continue;
    add("expense", importParseDateValue(x.at), importParseNumber(x.amount), 1, x.app||x.platform||"", x.memo||x.name||"", x.category||"");
  }
  return {records, skipped};
}

export function importRecordsFromJsonText(text){
  let j=null;
  try{ j=JSON.parse(impStr(text)); }catch(e){ return {records:[], skipped:0, format:"invalid", error:"JSON 형식이 아니에요"}; }
  /* 맥시멈 라이더 전체 백업(JSON) → 장부 레코드만 추출 */
  if(j&&typeof j==="object"&&!Array.isArray(j)&&j.app==="maximum-rider"&&j.kind==="full-backup"&&j.keys&&typeof j.keys==="object"){
    try{ const led=JSON.parse(impStr(j.keys["rider_ledger_v1"]||"{}")); const r=importRecordsFromLedger(led); return {records:r.records, skipped:r.skipped, format:"backup"}; }
    catch(e){ return {records:[], skipped:0, format:"backup", error:"백업 파일의 장부를 읽지 못했어요"}; }
  }
  if(Array.isArray(j)){
    const objs=j.filter((x)=>x&&typeof x==="object"&&!Array.isArray(x));
    if(objs.length===j.length&&objs.length>0){
      /* 장부 항목 형태(price/stage/type/category 등) 객체 배열이면 구조화로 처리 */
      const hasStruct=objs.some((o)=>o.stage!=null||o.price!=null||o.travelMin!=null);
      if(hasStruct){
        const dl=[], ms=[], ex=[];
        for(const o of objs){
          if(o.type==="mission"||(o.cat==="promo"&&o.amount!=null&&o.price==null)) ms.push(o);
          else if(o.type==="expense"||(o.category!=null&&o.price==null&&o.stage==null)) ex.push(o);
          else dl.push(o);
        }
        const r=importRecordsFromLedger({deliveries:dl, missions:ms, expenses:ex}); return {records:r.records, skipped:r.skipped, format:"ledger_array"};
      }
      const t=importRowsFromObjects(objs); const r=importRecordsFromTable(t.header,t.rows); return {records:r.records, skipped:r.skipped, format:"array", cols:r.cols, header:t.header, colReport:r.colReport||null};
    }
    if(Array.isArray(j[0])){ const header=j[0].map((h)=>impTrim(h)); const r=importRecordsFromTable(header,j.slice(1)); return {records:r.records, skipped:r.skipped, format:"table", cols:r.cols, header, colReport:r.colReport||null}; }
    return {records:[], skipped:0, format:"array"};
  }
  if(j&&typeof j==="object"){
    if(Array.isArray(j.deliveries)||Array.isArray(j.missions)||Array.isArray(j.expenses)){ const r=importRecordsFromLedger(j); return {records:r.records, skipped:r.skipped, format:"ledger"}; }
    if(Array.isArray(j.records)){ const t=importRowsFromObjects(j.records); const r=importRecordsFromTable(t.header,t.rows); return {records:r.records, skipped:r.skipped, format:"records"}; }
    if(Array.isArray(j.rows)){
      if(j.rows.length&&Array.isArray(j.rows[0])){ const header=j.rows[0].map((h)=>impTrim(h)); const r=importRecordsFromTable(header,j.rows.slice(1)); return {records:r.records, skipped:r.skipped, format:"table"}; }
      const t=importRowsFromObjects(j.rows); const r=importRecordsFromTable(t.header,t.rows); return {records:r.records, skipped:r.skipped, format:"table"};
    }
    const t=importRowsFromObjects([j]); const r=importRecordsFromTable(t.header,t.rows); return {records:r.records, skipped:r.skipped, format:"object"};
  }
  return {records:[], skipped:0, format:"unknown"};
}

export function importRecordKey(rec){
  if(!rec) return "";
  const memo=impTrim(rec.memo).replace(/\s+/g," ");
  return `${rec.kind||"delivery"}|${+rec.at||0}|${Math.abs(+rec.amount||0)}|${memo}`;
}

export function importExistingKeys(ledger){
  const set=new Set();
  if(!ledger||typeof ledger!=="object") return set;
  for(const d of (Array.isArray(ledger.deliveries)?ledger.deliveries:[])){
    if(!d||typeof d!=="object") continue;
    set.add(importRecordKey({kind:"delivery", at:+d.at||0, amount:+d.price||0, memo:d.memo||d.name||""}));
  }
  for(const m of (Array.isArray(ledger.missions)?ledger.missions:[])){
    if(!m||typeof m!=="object") continue;
    set.add(importRecordKey({kind:"mission", at:+m.at||0, amount:+(m.amount||0), memo:m.name||m.memo||""}));
  }
  for(const x of (Array.isArray(ledger.expenses)?ledger.expenses:[])){
    if(!x||typeof x!=="object") continue;
    set.add(importRecordKey({kind:"expense", at:+x.at||0, amount:+x.amount||0, memo:x.memo||x.name||""}));
  }
  return set;
}

/* 미리보기 요약: 기간·총 건수·총 금액·중복 건수·종류별 + 새로 추가될 레코드 목록 */
export function importPreviewSummary(records, ledger){
  const existing=importExistingKeys(ledger);
  const seen=new Set();
  const newRecords=[]; let dup=0;
  let minAt=0, maxAt=0, totalAmount=0, delivery=0, mission=0, expense=0;
  for(const r of (records||[])){
    if(!r) continue;
    const key=importRecordKey(r);
    if(existing.has(key)||seen.has(key)){ dup++; continue; }
    seen.add(key); newRecords.push(r);
    totalAmount+=+r.amount||0;
    if(r.kind==="mission") mission++; else if(r.kind==="expense") expense++; else delivery++;
    if(!minAt||r.at<minAt) minAt=r.at;
    if(!maxAt||r.at>maxAt) maxAt=r.at;
  }
  const ymd=(t)=>{ const d=new Date(t); const p=(n)=>String(n).padStart(2,"0"); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`; };
  return {newRecords, dupCount:dup, count:newRecords.length, totalCount:(records||[]).length, totalAmount,
          delivery, mission, expense, minAt, maxAt, from:minAt?ymd(minAt):"", to:maxAt?ymd(maxAt):""};
}

/* 레코드 → 장부 항목(기존 달력 기록은 건드리지 않음 · 호출자가 id/uid 부여) */
export function importBuildLedgerEntry(rec, mkId){
  const at=+rec.at||Date.now();
  const memo=impTrim(rec.memo);
  const id=typeof mkId==="function"?mkId(rec.kind||"delivery"):"imp";
  if(rec.kind==="mission"){
    return {kind:"mission", entry:{id, at, app:rec.platform||"기타", name:memo||"가져온 미션", amount:Math.abs(+rec.amount||0), auto:true, type:"mission", cat:"promo", count:0, imported:true, src:"import_file", memo:memo||"가져온 미션"}};
  }
  if(rec.kind==="expense"){
    return {kind:"expense", entry:{id, at, category:rec.category||"기타", amount:Math.abs(+rec.amount||0), memo:memo||"가져온 경비", imported:true, src:"import_file"}};
  }
  return {kind:"delivery", entry:{id, at, app:rec.platform||"기타", price:Math.abs(+rec.amount||0), travelMin:0, waitMin:0, memo:memo||"가져온 기록", auto:true, amountUnknown:false, type:"delivery", stage:"done", stageLabel:"완료", count:Math.max(1,Math.round(+rec.count||1)), imported:true, src:"import_file"}};
}

/* ════════════ v4.3.99: 가져오기 인식 실패 1탭 제보용 안전 요약 ════════════
 *  · 원본 값·금액·개인정보 절대 미포함 — 헤더명 + 값 형식 패턴 + 실패 건수만.
 *  · 형식 패턴 = 실제 값을 보지 않고 '어떤 모양인지'만 분류한 토큰(날짜 모양·숫자 모양·글자 수 등). */
export function importValuePattern(v){
  const s=impTrim(v);
  if(!s) return "empty";
  if(/^\d{4}[-./]\s?\d{1,2}[-./]\s?\d{1,2}/.test(s)) return "date:YYYY-MM-DD";
  if(/^\d{1,2}[-./]\d{1,2}/.test(s)) return "date:MM-DD";
  if(/^\d{1,2}:\d{2}/.test(s)) return "time:HH:MM";
  if(/^\d{5}(\.\d+)?$/.test(s)) return "number:excel-serial";
  if(/^0\d{1,3}[-. ]?\d{3,4}[-. ]?\d{4}$/.test(s)) return "phone-like";
  if(/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(s)) return "email-like";
  if(/^[-+]?[\d,]+(\.\d+)?$/.test(s)) return /,/.test(s)?(/\.\d+$/.test(s)?"number:#,##0.00":"number:#,##0"):(/\.\d+$/.test(s)?"number:0.00":"number:int");
  if(/^[-+]?[\d,]+(\.\d+)?\s*(원|건|개|km|분|초|%|RPM|MAX)$/.test(s)) return "number+unit";
  if(/^[가-힣\s·]{1,12}$/.test(s)) return "text:ko-short";
  if(/^[가-힣\s·]{13,}$/.test(s)) return "text:ko-long";
  if(/^[A-Za-z\s._-]{1,20}$/.test(s)) return "text:latin";
  if(/\d/.test(s)&&/[가-힣A-Za-z]/.test(s)) return "text:mixed";
  return "text:other";
}
export function importColumnReport(header, rows, cols, skipped, totalRows){
  const hdr=(Array.isArray(header)?header:[]).map((h)=>impTrim(h).slice(0,24)).filter(Boolean).slice(0,16);
  const used=new Set();
  try{ Object.keys(cols||{}).forEach((k)=>{ const i=cols[k]; if(typeof i==="number"&&i>=0) used.add(i); }); }catch(e){}
  const rs=Array.isArray(rows)?rows:[];
  const unrecognized=[];
  for(let i=0;i<hdr.length;i+=1){
    if(used.has(i)) continue;
    const counts={};
    let n=0;
    for(const row of rs){
      if(!row||i>=row.length) continue;
      const pat=importValuePattern(row[i]);
      if(pat==="empty") continue;
      counts[pat]=(counts[pat]||0)+1; n+=1;
      if(n>=24) break;
    }
    let pat="empty";
    if(n>0){ pat=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0]; }
    unrecognized.push({name:hdr[i],pattern:pat});
    if(unrecognized.length>=10) break;
  }
  return {headerCount:hdr.length,recognizedCols:used.size,unrecognized,skipped:Math.max(0,Math.round(+skipped||0)),totalRows:Math.max(0,Math.round(+totalRows||0)),parsedCount:Math.max(0,(+totalRows||0)-(+skipped||0))};
}
