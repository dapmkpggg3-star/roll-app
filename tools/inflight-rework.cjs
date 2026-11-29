'use strict';
// Anonymous, read-only projection of an already dispatched physical cycle.
const {broken}=require('./pc-reserve-review.cjs');
const {resolveReworkDelay}=require('./rework-delay-evidence.cjs');
const {previewWorkshopDeadline}=require('./workshop-deadline.cjs');
const str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const same=(s,x)=>x&&x.snapshotId===s.snapshotId&&x.sourceRevision===s.sourceRevision&&str(x.basis);
function previewInflightRework(s={},r={}){
 const base={status:'held',event:null,dispatchFact:null,workshop:null,receiptConfirmed:false,assemblyConfirmed:false,emergencyReserveAdded:0,forecastOnly:true,writeAllowed:false,operationAuthorized:false,warnings:[]};
 const hold=(reason,extra={})=>({...base,...extra,status:'held',warnings:[...(extra.warnings||[]),reason]});
 const k=String(r?.stand),d=r?.dispatch;
 if(s.anonymousOnly!==true||!day(s.asOf)||!str(s.snapshotId)||!str(s.sourceRevision)||!/^([2-9]|1[0-7])$/.test(k)||!str(r?.rollId)||!str(r.generation)||!str(r.cycleId)||!same(s,d)||d.status!=='actual'||d.type!=='dispatch'||d.identity!==JSON.stringify([k,r.rollId,r.generation])||d.cycleId!==r.cycleId||!day(d.date)||d.date>s.asOf)return hold('実搬出・個体・回次未確認');
 const fact={stand:k,rollId:r.rollId,generation:r.generation,cycleId:r.cycleId,date:d.date,basis:d.basis};
 const extra={dispatchFact:fact,requiredExchangeDate:same(s,r.workshop)&&day(r.workshop.nextExchangeDeadline)?r.workshop.nextExchangeDeadline:null};
 const matches=(s.actualEvents||[]).filter(e=>String(e?.stand)===k&&e.rollId===r.rollId&&e.cycleId===r.cycleId&&e.kind==='rework-inbound');
 if(matches.length){
  if(matches.some(e=>!same(s,e)||e.status!=='actual'||!day(e.date)||e.date<=d.date||e.date>s.asOf)||new Set(matches.map(e=>e.date)).size!==1)return hold('実搬入根拠競合',{...extra,receiptConflict:true});
  return {...base,...extra,status:'receipt-recorded',receiptConfirmed:true,actualInboundDate:matches[0].date};
 }
 const defaultLead=Number(k)<=9?20:Number(k)<=15?30:60;
 const lead=r.leadDays===undefined?defaultLead:r.leadDays;
 if(r.leadDays!==undefined&&(!Number.isSafeInteger(lead)||lead<=0||!str(r.leadBasis)))return hold('改削LT根拠未確認',extra);
 const timing=resolveReworkDelay(s,{...d,...(Object.hasOwn(r,'delayEvidence')?{delayEvidence:r.delayEvidence}:{})},lead);
 if(timing.status!=='resolved')return hold(timing.reason,extra);
 const date=timing.expectedInboundDate,overdue=s.asOf>date;
 const event={snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,stand:k,rollId:r.rollId,generation:r.generation,cycleId:r.cycleId,kind:'rework-inbound',status:'forecast',date,basis:d.basis,source:'actual-dispatch-inflight',dispatchDate:d.date,dispatchStatus:'actual',...timing.fields};
 const roles=r.roles;
 const old=Array.isArray(roles)?roles.filter(x=>x?.status==='used-standby'):[];
 const online=Array.isArray(roles)?roles.filter(x=>x?.status==='online'):[];
 const target=Array.isArray(roles)?roles.filter(x=>x?.status==='rework-in-progress'):[];
 const validRoles=Array.isArray(roles)&&roles.length===3&&roles.every(x=>str(x?.rollId)&&str(x.generation)&&same(s,x))&&new Set(roles.map(x=>x.rollId)).size===3&&old.length===1&&online.length===1&&target.length===1&&old[0].assembled===true&&old[0].emergencyEligible===true&&!broken(old[0])&&online[0].assembled===true&&!broken(online[0])&&target[0].rollId===r.rollId&&target[0].generation===r.generation&&target[0].assembled===false;
 const result={...extra,event,overdue,oldReserveRetained:validRoles,requiredExchangeDate:extra.requiredExchangeDate};
 if(!validRoles)return hold('現況3セット・中古予備の保持根拠未確認',result);
 if(overdue)return hold('搬入予定超過・実搬入未確認',result);
 const w=r.workshop;
 if(!w||!same(s,w))return hold('工作期限根拠未確認',result);
 const workshop=previewWorkshopDeadline({...w,stand:k,asOf:s.asOf,snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,workshopBufferSettings:s.workshopBufferSettings,roles:roles.map(x=>x===target[0]?{...x,availableDate:date,receiptKind:'forecast',receiptBasis:timing.fields.delayBasis||d.basis}:x)});
 return {...base,...result,status:workshop.status==='conditional-deadline'?'awaiting-receipt':'held',workshop,warnings:workshop.warnings||[]};
}
module.exports={previewInflightRework};
