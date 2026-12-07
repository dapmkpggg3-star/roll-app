'use strict';
// Stand-specific rework unit-price master. Missing prices stay unresolved (never 0).
// Rework cost month = inbound month; purchase accounting month remains undetermined.
const str=x=>typeof x==='string'&&x.trim().length>0;
const month=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x);
const money=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const copy=x=>JSON.parse(JSON.stringify(x));

function resolveReworkCostMaster(master={}){
 const out={rows:[],byStand:new Map(),held:[],complete:false,writeAllowed:false,operationAuthorized:false};
 if(master.anonymousOnly!==true||!str(master.snapshotId)||!str(master.sourceRevision)||!str(master.basis)||!Array.isArray(master.rows)){
  return {...out,held:[{reason:'改削費単価マスター未確認'}]};
 }
 const seen=new Set();
 for(const r of master.rows){
  const stand=String(r?.stand??'');
  if(!/^([2-9]|1[0-7])$/.test(stand)||seen.has(stand)){out.held.push({stand,reason:'スタンド単価行の重複または未確定'});continue;}
  if(!month(r.effectiveFrom)||!str(r.basis)){out.held.push({stand,reason:'単価適用開始月・根拠未確認'});continue;}
  // Explicit null unitPrice means unknown — do not coerce to 0.
  if(r.unitPriceYen!==null&&!money(r.unitPriceYen)){out.held.push({stand,reason:'改削単価の数値未確認'});continue;}
  if(r.currency!=null&&r.currency!=='JPY'){out.held.push({stand,reason:'通貨単位未対応'});continue;}
  seen.add(stand);
  const row={stand,unitPriceYen:r.unitPriceYen,currency:r.currency??'JPY',effectiveFrom:r.effectiveFrom,basis:r.basis,known:r.unitPriceYen!==null};
  out.rows.push(row);out.byStand.set(stand,row);
 }
 for(let i=2;i<=17;i++)if(!out.byStand.has(String(i)))out.held.push({stand:String(i),reason:'スタンド改削単価未登録'});
 return {...out,snapshotId:master.snapshotId,sourceRevision:master.sourceRevision,basis:master.basis};
}

function applyReworkCostMaster(annual,{master,quantities=[]}={}){
 const base={entries:[],monthly:[],annual:[],held:[],purchaseAccounting:null,complete:false,writeAllowed:false,operationAuthorized:false,includeCostOnPrint:false};
 if(!annual||!Array.isArray(annual.detail))return {...base,held:[{reason:'年間集計結果未確認'}]};
 const resolved=resolveReworkCostMaster(master||{});
 const held=[...resolved.held],entries=[],qtyByKey=new Map();
 for(const q of quantities){
  if(!q||!str(q.eventKey)){held.push({reason:'本数根拠キー未確認'});continue;}
  if(qtyByKey.has(q.eventKey)){held.push({eventKey:q.eventKey,reason:'本数根拠の重複'});continue;}
  qtyByKey.set(q.eventKey,q);
 }
 for(const d of annual.detail){
  if(d.kind!=='rework-inbound')continue;
  const price=resolved.byStand.get(String(d.stand));
  const q=qtyByKey.get(d.key);
  const pieces=q&&q.quantityVerified===true&&Number.isSafeInteger(q.pieces)&&q.pieces>0&&q.status===d.status&&q.date===d.date?q.pieces:null;
  if(pieces===null)held.push({eventKey:d.key,stand:d.stand,reason:'改削費計算の本数換算根拠未確認'});
  if(!price||!price.known)held.push({eventKey:d.key,stand:d.stand,reason:'改削費単価未確定'});
  // Cost month is always the inbound month already carried on the event.
  const costMonth=d.month||(d.date?d.date.slice(0,7):null);
  const amount=(pieces!==null&&price?.known===true)?pieces*price.unitPriceYen:null;
  entries.push({
   eventKey:d.key,stand:d.stand,rollId:d.rollId,cycleId:d.cycleId,status:d.status,date:d.date,
   costMonth,rule:'R21: 改削費は搬入月に計上',
   unitPriceYen:price?.known?price.unitPriceYen:null,pieces,amountYen:amount,
   unitPriceBasis:price?.basis??null,quantityBasis:q?.basis??null,
   inFiscalYear:d.inFiscalYear===true
  });
 }
 const months=[...new Set(entries.map(e=>e.costMonth).filter(Boolean))].sort();
 for(const m of months)for(const status of ['actual','forecast']){
  const rows=entries.filter(e=>e.costMonth===m&&e.status===status&&e.inFiscalYear);
  const known=rows.filter(e=>e.amountYen!==null);
  base.monthly.push({
   month:m,status,eventCount:rows.length||null,
   knownAmountYen:known.length?known.reduce((a,e)=>a+e.amountYen,0):null,
   amountYen:rows.length&&known.length===rows.length?known.reduce((a,e)=>a+e.amountYen,0):null,
   unknownEvents:rows.length-known.length
  });
 }
 for(let i=2;i<=17;i++)for(const status of ['actual','forecast']){
  const rows=entries.filter(e=>e.stand===String(i)&&e.status===status&&e.inFiscalYear);
  const known=rows.filter(e=>e.amountYen!==null);
  base.annual.push({
   stand:String(i),status,eventCount:rows.length||null,
   knownAmountYen:known.length?known.reduce((a,e)=>a+e.amountYen,0):null,
   amountYen:rows.length&&known.length===rows.length?known.reduce((a,e)=>a+e.amountYen,0):null,
   unknownEvents:rows.length-known.length
  });
 }
 // Purchase costs are intentionally excluded — accounting month undetermined.
 return {
  ...base,entries,held,master:resolved,
  purchaseAccounting:{status:'undetermined',reason:'購入の会計計上月は未確定として扱う',amountYen:null},
  print:{paper:'A3',orientation:'landscape',pagesWide:1,pagesTall:1,includeCost:false}
 };
}

module.exports={resolveReworkCostMaster,applyReworkCostMaster};
