'use strict';
// R01/R11/R12/R13/R21/R23: connect #172 second exchanges to conditional
// return, same-day assembly and second disposition, without actual writes.
const {previewSecondUpperRepeat}=require('./pc-second-upper-repeat.cjs');
const {previewReturnHandover}=require('./return-handover-stage.cjs');
const {assessForecastDiameterChain}=require('./forecast-diameter-chain.cjs');
const {forecastDisposition}=require('./third-upper-rotation.cjs');
const {broken}=require('./pc-reserve-review.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]),str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
function previewSecondUpperHandover(x={},s={},p={},plans=[],api){
 const repeat=previewSecondUpperRepeat(x,s,p,api),checkpoint=repeat.initial.single.first.checkpoint,held=copy(repeat.held),stages=[],handovers=[],dispositions=[],instructions=[],returns=[];
 const out={repeat,held,stages,handovers,dispositions,instructions,returns,calendar:copy(repeat.calendar),forecastOnly:true,actualReceipt:false,actualAssembly:false,continuationReady:false,periodComplete:false,operationAuthorized:false,writeAllowed:false};
 const same=q=>q&&q.snapshotId===x.snapshotId&&q.sourceRevision===x.sourceRevision&&str(q.basis);
 if(!checkpoint||!Array.isArray(plans)||!Array.isArray(s.workshopDays)){held.push({reason:'第2交換・工作予定未確認'});return out;}
 const prior=checkpoint.groups.flatMap(g=>g.members.flatMap(m=>m.disposition?.rework?[m.disposition.rework.cycleId]:[]));
 const proposed=plans.flatMap(q=>Array.isArray(q?.dispatchPlans)?q.dispatchPlans.map(d=>d?.cycleId).filter(str):[]);
 const context={...x,throughDate:s.throughDate,workshopDays:s.workshopDays,workshopBufferSettings:s.workshopBufferSettings??x.workshopBufferSettings};
 const find=(a,k)=>{const z=Array.isArray(a)?a.filter(q=>String(q?.standKey??q?.stand)===k):[];return z.length===1?z[0]:null;};
 for(const r of repeat.rolls){
  const k=r.stands.join(','),g=checkpoint.groups.find(g=>g.stands.join(',')===k),pp=plans.filter(q=>q?.stands?.join(',')===k),q=pp[0],event=r.event;
  const retain=(stand,reason)=>held.push({stand,stands:r.stands,reason,requiredWorkshop:true,oldReserveRetained:r.roles.some(z=>z.stand===stand&&z.status==='used-standby'&&!broken(z)&&z.chockAssembled&&z.emergencyEligible)});
  if(pp.length!==1||!same(q)||q.exchangeDate!==event.date||q.deadlineMode!==true){for(const stand of r.stands)retain(stand,'第2工作計画・版・期限モード未確認');stages.push({stands:r.stands,roles:copy(r.roles),complete:false});continue;}
  const ds=[],valid=[],evidence=[];
  for(const stand of r.stands){
   const own=r.roles.filter(z=>z.stand===stand),old=own.find(z=>z.status==='used-standby'),target=own.find(z=>z.status==='rework'),orig=x.pairedInputs.find(z=>String(z.stand)===r.stands[0])?.members.find(z=>z.stand===stand),initial=g?.members.find(z=>z.stand===stand)?.disposition,rw=initial?.rework,m=find(q.returnMasters,stand),v=find(q.members,stand),dispatch=find(q.dispatchPlans,stand),spec=find(q.deadlineInputs,stand);
   if(!old||!target||!orig||!rw||!same(m)||m.actualReceipt!==false||m.oldIdentity!==id(target)||m.rollId!==target.rollId||m.cycleId!==rw.cycleId||m.expectedInboundDate!==rw.expectedInboundDate||!day(m.expectedInboundDate)||!same(v)||v.onlineIdentity!==id(old)||!same(spec)||!same(dispatch)||!str(dispatch.cycleId)||proposed.filter(z=>z===dispatch.cycleId).length!==1||prior.includes(dispatch.cycleId)){retain(stand,'戻り個体・世代・回次・版未確認');continue;}
   const step={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:m.basis,status:'conditional-return',actualReceipt:false,stand,rollId:m.rollId,generation:m.generation,oldIdentity:m.oldIdentity,newIdentity:m.identity,cycleId:m.cycleId,dispatchDate:rw.dispatchDate,expectedInboundDate:rw.expectedInboundDate,leadDays:rw.leadDays,forecastDiameterMm:m.diameterMm,dispatchEvidence:x.workshopOptions.find(z=>z.stand===stand)?.request?.dispatchPlan};
   const chain=assessForecastDiameterChain({...x,diameter:orig.diameter,history:orig.diameterHistory,forecastAsOf:[m.expectedInboundDate,event.date].sort().at(-1),steps:[step]});
   if(chain.status==='held'||chain.identity!==m.identity||chain.currentMm!==m.diameterMm){retain(stand,'初回実測からの改削予測径系譜未成立');continue;}
   // Reject invalid next disposition before the reusable handover mutates roles.
   // This is only a provisional proof; the stage independently checks the selected day.
   const work=(q.workshopOptions||[]).filter(z=>String(z?.stand)===stand&&day(z.slot?.date)).sort((a,b)=>a.slot.date.localeCompare(b.slot.date))[0];
   if(!work){retain(stand,'同日引継ぎ候補未確認');continue;}
   const d=forecastDisposition(context,old,v,event,{status:'conditional-on-future-receipt',oldIdentity:id(old),date:work.slot.date},dispatch,prior,api);
   if(!d.rework||d.rework.expectedInboundDate>spec.inboundRequiredBy){retain(stand,'第2改削処遇・搬入必要日未成立');continue;}
   ds.push({...copy(initial),rework:{...copy(rw),forecastDiameterMm:chain.currentMm}});
   evidence.push({stand,chain});valid.push(stand);
  }
  const filter=a=>Array.isArray(a)?a.filter(z=>valid.includes(String(z?.standKey??z?.stand))):[];
  const safe={...q,returnMasters:filter(q.returnMasters),members:filter(q.members),dispatchPlans:filter(q.dispatchPlans),deadlineInputs:filter(q.deadlineInputs),workshopOptions:filter(q.workshopOptions)};
  const stage=previewReturnHandover(context,{roles:r.roles,event,group:event.newGroup,busy:[],priorCycles:prior,dispositions:ds},safe,api);
  // If a downstream gate rejects a disposition after assembly, roll back that
  // member only, retaining the old assembled emergency reserve.
  const accepted=stage.handovers.filter(h=>stage.dispositions.some(d=>d.stand===h.stand&&d.rework)&&!stage.held.some(z=>z.stand===h.stand));
  const ok=new Set(accepted.map(z=>z.stand));
  const roles=r.stands.flatMap(k=>(ok.has(k)?stage.roles:r.roles).filter(z=>z.stand===k).map(z=>({...z,forecastOnly:true})));
  held.push(...stage.held.filter(z=>!z.stand||valid.includes(z.stand)));
  for(const h of stage.handovers.filter(z=>!ok.has(z.stand)))retain(h.stand,'第2処遇未成立・組替予測取消');
  handovers.push(...accepted.map(h=>({...h,workDate:null,returnChain:evidence.find(z=>z.stand===h.stand)?.chain})));
  dispositions.push(...stage.dispositions.filter(d=>ok.has(d.stand)));
  instructions.push(...stage.workshopInstructions);
  returns.push(...stage.returns.filter(z=>valid.includes(z.stand)));
  stages.push({stands:r.stands,roles,complete:ok.size===2,group:copy(event.newGroup),priorCycles:[...prior,...stage.dispositions.filter(z=>ok.has(z.stand)&&z.rework).map(z=>z.rework.cycleId)]});
 }
 return {...out,allSixSecondWorkshopForecast:handovers.length===6&&held.length===0,scope:'second upper workshop conditional forecast only; no successor admission or next roll execution'};
}
module.exports={previewSecondUpperHandover};
