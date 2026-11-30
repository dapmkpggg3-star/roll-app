'use strict';
// R11/R12/R23: conditional deadline mitigation, NOT a completed handover.
// A normal-limit reserve shortage must not be erased by a predicted arrival.
const {previewDownstreamPhysicalStop}=require('./pc-downstream-physical-stop.cjs');
const {resolveWorkshopBuffer}=require('./workshop-deadline.cjs');
const {broken}=require('./pc-reserve-review.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
function previewDownstreamWorkshopDeadline(x={},prior={},p={},s={},w={},api){
 const stop=previewDownstreamPhysicalStop(x,prior,p,s,api),held=[],instructions=[];
 const out={stop,held,instructions,forecastOnly:true,actualCompletion:false,actualReceipt:false,continuationReady:false,physicalExchangeComplete:false,operationAuthorized:false,writeAllowed:false};
 const same=q=>q&&q.snapshotId===x.snapshotId&&q.sourceRevision===x.sourceRevision&&str(q.basis);
 const fail=reason=>{held.push({reason,requiredWorkshop:true});return out;};
 if(!stop.whatIf||!stop.allocation||!same(w)||w.anonymousOnly!==true||!Array.isArray(w.members)||!Array.isArray(w.workshopDays)||typeof api?.provisionalReworkCalendarDays!=='function')return fail('仮交換・工作期限根拠未確認');
 const a=stop.allocation,ks=a.stands,resume=stop.whatIf.date;
 if(w.members.length!==ks.length||new Set(w.members.map(q=>q?.stand)).size!==ks.length||w.workshopDays.some(q=>!same(q)||!day(q.date)||w.workshopDays.filter(z=>z.date===q.date).length!==1))return fail('対象・工作日重複または版未確認');
 for(const k of ks){
  const own=stop.whatIf.roles.filter(r=>String(r.stand)===k),old=own.find(r=>r.status==='used-standby'),online=own.find(r=>r.status==='online'),target=own.find(r=>r!==old&&r!==online),v=w.members.find(q=>q.stand===k);
  const row={stand:k,workDate:null,actualCompletion:false,oldReserveRetained:true,forecastOnly:true,status:'held',assemblyDeadline:null,dispatchDeadline:null,receiptDate:null,warnings:[]};
  instructions.push(row);
  const hold=r=>{row.warnings.push(r);held.push({stand:k,reason:r,requiredWorkshop:true});};
  if(own.length!==3||!old||!online||!target||broken(target)||old.chockAssembled!==true||target.chockAssembled!==false||!same(v)||v.oldIdentity!==id(old)||v.targetIdentity!==id(target)||v.dispositionKind!=='rework'||!day(v.inboundRequiredBy)||!day(v.nextExchangeDeadline)||v.nextExchangeDeadline<=a.date||!str(v.needBasis)){hold('3セット・対象・次回需要根拠未確認');continue;}
  row.oldIdentity=id(old);row.targetIdentity=id(target);
  const buffer=resolveWorkshopBuffer({...v,workshopBufferSettings:w.workshopBufferSettings});
  const ov=v.leadOverride;
  if(ov!==undefined&&(!same(ov)||String(ov.stand)!==k||!Number.isSafeInteger(ov.days)||ov.days<=0)){hold('改削LT上書き根拠未確認');continue;}
  const lead=ov===undefined?api.provisionalReworkCalendarDays(k):ov.days;
  if(buffer.status!=='resolved'||!Number.isSafeInteger(lead)||lead<=0){hold('改削LT・準備余裕未確認');continue;}
  const {status:bs,...be}=buffer;
  Object.assign(row,be,{leadDays:lead,leadBasis:ov?.basis??'R12 provisional',inboundRequiredBy:v.inboundRequiredBy,nextExchangeDeadline:v.nextExchangeDeadline,needBasis:v.needBasis});
  row.dispatchDeadline=api.addDays(v.inboundRequiredBy,-lead);
  row.normalAssemblyDeadline=[api.addDays(row.dispatchDeadline,-buffer.preDispatchDays),v.nextExchangeDeadline].sort()[0];
  // If the outgoing reserve is not proven usable, normal dispatch timing is not enough.
  row.reserveRisk=stop.reserveReview.find(r=>r.stand===k)?.currentSizeEligibleCount===0?'current-size-normal-capacity-zero':'emergency-eligibility-unconfirmed';
  row.assemblyDeadline=[row.normalAssemblyDeadline,resume].sort()[0];
  if(!day(row.dispatchDeadline)||!day(row.assemblyDeadline)||row.assemblyDeadline<a.date){hold('組替期限超過');continue;}
  const g=prior.first.checkpoint.groups.find(q=>q.stands.join(',')===ks.join(','));
  const prev=g?.members.find(q=>q.stand===k)?.disposition,receipt=v.receipt;
  if(!same(receipt)||receipt.kind!=='forecast'||receipt.actualReceipt!==false||prev?.identity!==id(target)||!prev?.rework||prev.rework.receiptConfirmed!==false||receipt.cycleId!==prev.rework.cycleId||receipt.oldIdentity!==id(target)||receipt.expectedInboundDate!==prev.rework.expectedInboundDate||!day(receipt.expectedInboundDate)||!str(receipt.generation)||receipt.generation===target.generation||receipt.newIdentity!==JSON.stringify([k,target.rollId,receipt.generation])||!Number.isFinite(receipt.diameterMm)||receipt.diameterMm!==prev.rework.forecastDiameterMm){hold('第3セット改削戻り・世代・径根拠未確認');continue;}
  row.receiptDate=receipt.expectedInboundDate;
  if(row.receiptDate>row.assemblyDeadline){hold('改削戻りが予備不足解消期限に間に合わない');continue;}
  const days=w.workshopDays.filter(q=>q.date>=a.date&&q.date>=row.receiptDate&&q.date<=row.assemblyDeadline&&q.workshopWorking===true&&q.dateRowVerified===true&&q.sameDayHandover===true&&q.safetyConfirmed===true&&q.targetIdentity===receipt.newIdentity&&q.oldIdentity===id(old)&&q.targetEmergencyFitConfirmed===true&&(q.date!==a.date||q.afterExchangeConfirmed===true)&&(q.date!==row.receiptDate||q.afterReceiptConfirmed===true)&&(q.date!==resume||q.beforeResumeConfirmed===true)&&(q.date!==v.nextExchangeDeadline||q.beforeNextExchangeConfirmed===true)&&![0,6].includes(new Date(q.date+'T00:00:00Z').getUTCDay()));
  row.workDayCandidateCount=days.length;
  if(!days.length){hold('期限内の同日組替・再開前の予備確保根拠なし');continue;}
  row.status='conditional-mitigation-deadline';row.earliestPossibleDate=days.map(q=>q.date).sort()[0];row.targetNewIdentity=receipt.newIdentity;
  row.warnings.push('改削戻り・新個体全配置・パスライン・同日組替実績未確認。操業再開は保留');
 }
 // Even a feasible mitigation date does not change the actual/accepted calendar.
 return {...out,conditionalDeadlineCount:instructions.filter(q=>q.status==='conditional-mitigation-deadline').length,calendar:copy(stop.calendar),actualHandover:false,workshopReservations:[]};
}
module.exports={previewDownstreamWorkshopDeadline};
