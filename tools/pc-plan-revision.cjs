'use strict';
// Anonymous, read-only revision gate; never overwrites the previous snapshot.
// The storage adapter must persist archive and version identity before adoption.
const {previewInflightRework}=require('./inflight-rework.cjs');
const {previewPcStandYear}=require('./pc-stand-year-matrix.cjs');
const {previewPcPurchaseWarnings}=require('./pc-purchase-warning.cjs');
const {resolveWorkshopBuffer}=require('./workshop-deadline.cjs');
const str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const month=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x);
const copy=x=>JSON.parse(JSON.stringify(x));
const canon=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canon).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}';
const actualKey=e=>JSON.stringify([String(e.stand),e.rollId,e.kind,e.kind==='rework-inbound'?e.cycleId:null]);
function fact(e){const {snapshotId,sourceRevision,...rest}=e;return {...rest,stand:String(rest.stand)};}
function valid(i){return i?.anonymousOnly===true&&day(i.asOf)&&str(i.snapshotId)&&str(i.sourceRevision)&&month(i.startMonth)&&Number.isInteger(i.fiscalYear)&&i.fiscalYear>=2000&&i.fiscalYear<=9997&&Array.isArray(i.actualEvents)&&Array.isArray(i.circulations)&&(i.procurementRecords==null||Array.isArray(i.procurementRecords));}
function actualGroups(i,held,label){
 const m=new Map();
 for(const e of i.actualEvents){
  if(!e||e.status!=='actual'||e.snapshotId!==i.snapshotId||e.sourceRevision!==i.sourceRevision||!/^([2-9]|1[0-7])$/.test(String(e.stand))||!str(e.rollId)||!['rework-inbound','first-use'].includes(e.kind)||(e.kind==='rework-inbound'&&!str(e.cycleId))||!day(e.date)||e.date>i.asOf||!str(e.basis)){held.push({reason:label+'実績入力未確認'});continue;}
  const k=actualKey(e);if(!m.has(k))m.set(k,[]);m.get(k).push(e);
 }
 for(const [k,es] of m)if(new Set(es.map(e=>e.date)).size!==1)held.push({reason:label+'実績日付競合',key:k});
 return m;
}
function orders(i,held,label){
 const m=new Map();
 for(const r of i.procurementRecords||[]){
  if(!r||!str(r.demandKey)){held.push({reason:label+'購買需要対応未確認'});continue;}
  if(!['ordered','received','not-ordered'].includes(r.state)){held.push({reason:label+'購買状態未確認',key:r.demandKey});continue;}
  if(r.state==='not-ordered'){
   if(r.orderDate!=null||r.actualArrivalDate!=null||r.orderReference!=null)held.push({reason:label+'未発注記録と発注実績競合',key:r.demandKey});
   continue;
  }
  if(!day(r.orderDate)||r.orderDate>i.asOf||!str(r.orderReference)||!day(r.checkedOn)||r.checkedOn>i.asOf||r.orderDate>r.checkedOn||!str(r.basis)||(r.state==='received'&&(!day(r.actualArrivalDate)||r.actualArrivalDate<r.orderDate||r.actualArrivalDate>r.checkedOn))||(r.state==='ordered'&&r.actualArrivalDate!=null)){held.push({reason:label+'購買実績未確認',key:r.demandKey});continue;}
  if(m.has(r.demandKey)){held.push({reason:label+'同一需要購買実績複数・照合必要',key:r.demandKey});continue;}
  m.set(r.demandKey,r);
 }
 return m;
}
// Persistable settings evidence is separate from calculated events and actuals.
function previewWorkshopBufferVersion(input){
 const rows=Array.from({length:16},(_,i)=>{
  const stand=String(i+2),r=resolveWorkshopBuffer({stand,snapshotId:input.snapshotId,sourceRevision:input.sourceRevision,workshopBufferSettings:input.workshopBufferSettings});
  return {stand,...r};
 });
 return {snapshotId:input.snapshotId,sourceRevision:input.sourceRevision,settings:input.workshopBufferSettings===undefined?null:copy(input.workshopBufferSettings),rows,valid:rows.every(r=>r.status==='resolved'),forecastOnly:true};
}
// Missing saved fields are not a user's reset decision. A reset is a version-bound
// preview instruction only; it is not permission to persist or apply the result.
function bufferResetEvidence(previous,next,decision){
 const a=previous.workshopBufferSettings,b=next.workshopBufferSettings;
 const omitted=[];
 if(a&&typeof a==='object'){
  if(b===undefined)omitted.push('settings');
  else if(b&&typeof b==='object'){
   if(a.defaultDays!==undefined&&b.defaultDays===undefined)omitted.push('defaultDays');
   for(const k of Object.keys(a.byStand||{}))if(!Object.hasOwn(b.byStand||{},k))omitted.push('stand:'+k);
  }
 }
 const allowed=decision&&decision.action==='reset-omitted-settings'&&decision.fromSnapshotId===previous.snapshotId&&decision.fromRevision===previous.sourceRevision&&decision.toSnapshotId===next.snapshotId&&decision.toRevision===next.sourceRevision&&str(decision.basis)&&Array.isArray(decision.fields)&&decision.fields.every(str)&&canon([...decision.fields].sort())===canon([...omitted].sort())&&omitted.length>0;
 return {omitted,allowed:!!allowed,decision:allowed?copy(decision):null};
}
function previewPcPlanRevision(previous,next,{changedMonth,archiveId,workshopBufferReset}={}){
 const out={eligibleForPreview:false,held:[],archive:null,nextPreview:null,previousPreview:null,complete:false,writeAllowed:false,operationAuthorized:false};
 if(!valid(previous)||!valid(next)||!str(archiveId)||!month(changedMonth)){out.held.push({reason:'計画版・差替月・保護対象未確認'});return out;}
 const held=out.held;
 const oldBuffer=previewWorkshopBufferVersion(previous),newBuffer=previewWorkshopBufferVersion(next);
 if(!oldBuffer.valid)held.push({reason:'旧版工作準備余裕設定未確認'});
 if(!newBuffer.valid)held.push({reason:'新版工作準備余裕設定未確認'});
 const reset=bufferResetEvidence(previous,next,workshopBufferReset);
 if(reset.omitted.length&&!reset.allowed)held.push({reason:'旧工作準備余裕設定の欠損・明示リセット要確認',fields:reset.omitted});
 if(workshopBufferReset!==undefined&&!reset.allowed)held.push({reason:'工作準備余裕リセット根拠未確認'});
 if(previous.snapshotId===next.snapshotId||previous.sourceRevision===next.sourceRevision||next.asOf<previous.asOf||previous.startMonth!==next.startMonth||previous.fiscalYear!==next.fiscalYear)held.push({reason:'新旧版識別・年度・基準日不整合'});
 if(changedMonth<previous.asOf.slice(0,7))held.push({reason:'過去月差替は自動適用せず要確認'});
 const oldActual=actualGroups(previous,held,'旧版'),newActual=actualGroups(next,held,'新版');
 for(const [key,es] of oldActual){
  const ns=newActual.get(key)||[];
  if(es.some(e=>!ns.some(n=>canon(fact(n))===canon(fact(e)))))held.push({reason:'確定実績の削除・変更を検出',key});
 }
 for(const [key,es] of newActual){
  const old=oldActual.get(key)||[];
  for(const e of es)if(!old.some(n=>canon(fact(n))===canon(fact(e)))&&e.date<=previous.asOf)held.push({reason:'過去実績追加・訂正は別途承認',key});
 }
 // Actual dispatch facts are separate from return forecasts and survive receipt.
 const dispatches=(input,label)=>{
  const map=new Map();
  if(input.inflightReworks!==undefined&&!Array.isArray(input.inflightReworks)){held.push({reason:label+'既搬出入力形式未確認'});return map;}
  for(const r of input.inflightReworks||[]){
   const f=previewInflightRework(input,r).dispatchFact;
   if(!f){held.push({reason:label+'実搬出根拠未確認'});continue;}
   const key=JSON.stringify([f.stand,f.rollId,f.cycleId]);
   if(map.has(key)){held.push({reason:label+'実搬出回次重複',key});continue;}
   map.set(key,f);
  }
  return map;
 };
 const oldDispatch=dispatches(previous,'旧版'),newDispatch=dispatches(next,'新版');
 for(const [key,f] of oldDispatch)if(!newDispatch.has(key)||canon(newDispatch.get(key))!==canon(f))held.push({reason:'確定搬出実績の消失・変更',key});
 for(const [key,f] of newDispatch)if(!oldDispatch.has(key)&&f.date<=previous.asOf)held.push({reason:'過去搬出実績追加・訂正は別途承認',key});
 const oldOrders=orders(previous,held,'旧版'),newOrders=orders(next,held,'新版');
 for(const [key,a] of oldOrders){
  const b=newOrders.get(key);
  if(!b||b.orderDate!==a.orderDate||b.orderReference!==a.orderReference||b.checkedOn<a.checkedOn||(a.state==='received'&&(b.state!=='received'||b.actualArrivalDate!==a.actualArrivalDate)))held.push({reason:'発注・搬入実績の削除・変更を検出',key});
 }
 for(const [key,b] of newOrders)if(!oldOrders.has(key)&&b.orderDate<=previous.asOf)held.push({reason:'過去発注追加・訂正は別途承認',key});
 const prior=previewPcStandYear(previous),candidate=previewPcStandYear(next),oldWarning=previewPcPurchaseWarnings(previous),newWarning=previewPcPurchaseWarnings(next);
 if(candidate.held?.some(h=>h.dispatchConflict===true))held.push({reason:'実搬出・搬入の競合を含む新版は差替保留'});
 // A disappeared open requirement is not presumed cancelled by a new forecast.
 for(const a of oldWarning.rows){
  const b=newWarning.rows.find(x=>x.demandKey===a.demandKey);
  if(!b&&a.state!=='搬入済み')held.push({reason:'旧購入需要消失・取消根拠要確認',key:a.demandKey});
 }
 for(const e of prior.ledger?.entries||[]){
  if(e.status!=='actual')continue;
  const n=candidate.ledger?.entries.find(x=>x.key===e.key);
  if(!n||n.status!=='actual'||n.date!==e.date)held.push({reason:'新版集計から確定実績消失',key:e.key});
 }
 // A delayed open return must not silently disappear or revert to standard LT.
 // A confirmed actual closes the same event. A different forecast needs fresh
 // evidence for the same physical generation and unchanged dispatch.
 for(const e of prior.ledger?.entries||[]){
  if(e.kind!=='rework-inbound'||e.status!=='forecast')continue;
  const old=(e.evidence||[]).filter(q=>q.status==='forecast'&&Number.isSafeInteger(q.delayDays)&&q.delayDays>0);
  if(!old.length)continue;
  const n=candidate.ledger?.entries.find(x=>x.key===e.key);
  if(n?.status==='actual')continue;
  const fresh=(n?.evidence||[]).filter(q=>q.status==='forecast'&&Number.isSafeInteger(q.delayDays)&&q.delayDays>0&&str(q.delayBasis));
  if(n?.status!=='forecast'||!fresh.length||old.some(q=>!str(q.generation)||!day(q.dispatchDate))||fresh.some(q=>!old.some(o=>o.generation===q.generation&&o.dispatchDate===q.dispatchDate))||old.some(o=>!fresh.some(q=>o.generation===q.generation&&o.dispatchDate===q.dispatchDate))){
   held.push({reason:'未搬入遅延根拠の消失・個体回次照合必要',key:e.key,previousForecastDate:e.date});
  }
 }
 out.archive={archiveId,sourceRevision:previous.sourceRevision,snapshotId:previous.snapshotId,input:copy(previous),annual:copy(prior),purchaseWarnings:copy(oldWarning),workshopBufferVersion:copy(oldBuffer),storageVerified:false};
 out.previousPreview=copy(prior);
 if(held.length)return out;
 out.eligibleForPreview=true;out.nextPreview={annual:candidate,purchaseWarnings:newWarning,sourceRevision:next.sourceRevision,snapshotId:next.snapshotId,changedMonth,workshopBufferVersion:copy(newBuffer),workshopBufferResetEvidence:copy(reset),workshopBufferAppliedToCirculationVerified:false};
 return out;
}
module.exports={previewPcPlanRevision,previewWorkshopBufferVersion};
