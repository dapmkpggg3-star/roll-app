'use strict';
// R01/R11/R12/R13/R21/R23: conditional second exchange and return handover,
// #2-5 only. Never advance an actual role, receipt or issue.
const {previewSecondSingleDemand}=require('./pc-second-single-demand.cjs');
const {assessDiameterLife}=require('./annual-diameter-gate.cjs');
const {assessForecastDiameterChain}=require('./forecast-diameter-chain.cjs');
const {previewWorkshopDeadline}=require('./workshop-deadline.cjs');
const {resolveReworkDelay}=require('./rework-delay-evidence.cjs');
const {broken}=require('./pc-reserve-review.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
const str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
function previewSecondSingleHandover(x={},s={},plans=[],api){
 const demand=previewSecondSingleDemand(x,s,api),c=demand.first.checkpoint,held=copy(demand.held),exchanges=[],handovers=[],dispositions=[],instructions=[];
 const out={demand,held,exchanges,handovers,dispositions,instructions,forecastOnly:true,continuationReady:false,periodComplete:false,writeAllowed:false,operationAuthorized:false};
 const same=q=>q&&q.snapshotId===x.snapshotId&&q.sourceRevision===x.sourceRevision&&str(q.basis);
 if(!c||!c.deadlineMode||!Array.isArray(plans)){held.push({reason:'初回期限モード・後続計画未確認'});return out;}
 const find=(arr,k)=>{const a=arr.filter(q=>String(q?.stand)===k);return a.length===1?a[0]:null;};
 const priorCycles=c.groups.flatMap(g=>g.members.flatMap(m=>m.disposition.rework?[m.disposition.rework.cycleId]:[]));
 const proposedCycles=plans.map(q=>q?.dispatch?.cycleId).filter(str);
 for(const a of demand.allocations){
  const k=a.stands[0],g=c.groups.find(q=>q.stands.join(',')===k),m=g?.members[0],f=find(demand.forecasts,k),q=find(plans,k);
  const hold=(reason,extra={})=>held.push({stand:k,date:a.date,requiredExchange:true,reason,...extra});
  if(!m||!f||!same(q)||q.exchangeDate!==a.date||q.forecastOnly!==true){hold('第2交換個体・日付根拠未確認');continue;}
  const roles=copy(m.roles),old=roles.find(r=>r.status==='online'),next=roles.find(r=>r.status==='new-standby'),third=roles.find(r=>r!==old&&r!==next),d=m.disposition;
  const fit=q.fit;
  if(roles.length!==3||new Set(roles.map(r=>r.rollId)).size!==3||!old||!next||!third||[old,next].some(r=>broken(r)||!r.chockAssembled||!r.emergencyEligible)||broken(third)||third.chockAssembled||third.emergencyEligible||id(old)!==f.identity||id(next)!==f.reserveIdentity||!same(fit)||fit.status!=='compatible'||fit.size!==a.size||fit.oldIdentity!==id(old)||fit.newIdentity!==id(next)||!Number.isFinite(next.diameterMm)||next.diameterMm<=0||fit.replacementDiameter!==next.diameterMm||a.date<=m.workshop.date){hold('第2交換先・3セット・径適合未確認');continue;}
  const prior=x.singleInputs.find(r=>String(r.stand)===k),rw=d.rework;
  if(!rw||d.identity!==id(third)||d.actualDisposition!==false||rw.receiptConfirmed!==false||rw.actualInboundDate!==null||!day(rw.dispatchDate)||!day(rw.expectedInboundDate)||rw.dispatchDate>=rw.expectedInboundDate||third.status!=='rework-ready'){hold('第3個体の改削回次未確認');continue;}
  const group={...g.openingGroup,id:a.id,members:[{...g.openingGroup.members[0],rollId:old.rollId,generation:old.generation,openingUsedTons:f.openingTons,usageBasis:f.forecast.demand.deadlineBasis}]};
  const days=s.days.filter(r=>r.date>=demand.cursor&&r.date<=a.date),usage=api.deriveFirstMonthlyExchange({referenceDate:demand.cursor,throughDate:a.date,days,group});
  if(days.at(-1)?.productionAmount!==0||usage.status!=='not-due-in-window'||usage.usage.length!==1||usage.usage[0].rollId!==old.rollId){hold('第2候補日までの使用量再計算未成立',{usage});continue;}
  // The second exchange can precede the forecast return. Retain the old
  // assembled emergency reserve until the later conditional handover.
  Object.assign(old,{status:'used-standby',forecastOnly:true});
  Object.assign(next,{status:'online',forecastOnly:true});
  Object.assign(third,{status:a.date>=rw.dispatchDate?'rework-in-progress':'rework-ready',forecastOnly:true,actualReceipt:false});
  const ex={stand:k,date:a.date,oldIdentity:id(old),newIdentity:id(next),usedTons:usage.usage[0].tons,roles:copy(roles),forecastOnly:true,actualCompletion:false,emergencyReserveCount:1,priorRework:copy(rw)};
  exchanges.push(ex);
  const retain=reason=>hold(reason,{requiredExchange:false,requiredWorkshop:true,oldReserveRetained:true,roles:copy(ex.roles)});
  const m2=q.returnMaster,work=q.workshop,slot=work?.slot,row=work?.day,dispatch=q.dispatch,spec=q.deadline;
  if(!same(m2)||m2.status!=='forecast'||m2.actualReceipt!==false||m2.oldIdentity!==id(third)||m2.rollId!==third.rollId||!str(m2.generation)||m2.generation===third.generation||m2.identity!==JSON.stringify([k,third.rollId,m2.generation])||m2.cycleId!==rw.cycleId||m2.expectedInboundDate!==rw.expectedInboundDate||m2.openingUsedTons!==0||!same(work)||work.oldIdentity!==id(old)||work.targetIdentity!==m2.identity||work.receiptStatus!=='forecast'||work.sameDayCompletionPlanned!==true||work.targetEmergencyEligible!==true||work.safetyBlocked!==false||!str(work.completionBasis)||!str(work.nightBasis)||!day(slot?.date)||slot.date<=rw.expectedInboundDate||slot.date<=a.date||slot.date>s.throughDate||slot.workArea!=='workshop'||slot.owner?.rollId!==third.rollId||String(slot.owner?.standKey)!==k||slot.prepared!=='reworkInbound'||slot.preparedTarget!==third.rollId||slot.preparedOn!==rw.expectedInboundDate||!same(row)||row.date!==slot.date||row.dateRowVerified!==true||row.workshopWorking!==true||typeof row.nightOperating!=='boolean'||!api.physicalAssemblySlotReady(slot,row).ok){retain('改削戻り世代・現物見込み・同日工作根拠未確認');continue;}
  const verified=(s.workshopDays||[]).filter(r=>r.date===row.date);
  if(verified.length!==1||!same(verified[0])||verified[0].dateRowVerified!==true||verified[0].workshopWorking!==true||verified[0].nightOperating!==row.nightOperating||verified[0].productionAmount!==row.productionAmount){retain('工作日別根拠未確認');continue;}
  const step={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:m2.basis,status:'conditional-return',actualReceipt:false,stand:k,rollId:m2.rollId,generation:m2.generation,oldIdentity:m2.oldIdentity,newIdentity:m2.identity,cycleId:m2.cycleId,dispatchDate:rw.dispatchDate,expectedInboundDate:rw.expectedInboundDate,leadDays:rw.leadDays,forecastDiameterMm:m2.diameterMm,dispatchEvidence:x.workshopOptions.find(o=>String(o.stand)===k)?.request?.dispatchPlan};
  const chain=assessForecastDiameterChain({...x,forecastAsOf:slot.date,diameter:prior?.diameter,history:prior?.diameterHistory,steps:[step]});
  const life=assessDiameterLife({...x,diameter:q.exitDiameter,history:q.diameterHistory});
  if(chain.status==='held'||chain.identity!==m2.identity||chain.currentMm!==m2.diameterMm||life.identity!==id(old)||life.currentMm!==old.diameterMm||!['rework-candidate','final-use'].includes(life.status)){retain('改削径系譜・第2離脱径未確認');continue;}
  const retiring=life.status==='final-use',lead=api.provisionalReworkCalendarDays(k);
  if(!same(spec)||spec.oldIdentity!==id(old)||spec.targetIdentity!==m2.identity||(!retiring&&(!same(dispatch)||dispatch.identity!==id(old)||dispatch.status!=='planned'||!day(dispatch.date)||!str(dispatch.cycleId)||priorCycles.includes(dispatch.cycleId)||proposedCycles.filter(n=>n===dispatch.cycleId).length!==1||dispatch.dispatchCapacityConfirmed!==true||dispatch.vendorAcceptanceConfirmed!==true||spec.leadDays!==lead))){retain('第2搬出・期限・回次根拠未確認');continue;}
  const deadline=previewWorkshopDeadline({...spec,stand:k,asOf:a.date,dispositionKind:retiring?'retirement':'rework',roles:[{rollId:next.rollId,status:'online'},{rollId:old.rollId,status:'used-standby',assembled:true,emergencyEligible:true},{rollId:third.rollId,status:'rework-in-progress',availableDate:rw.expectedInboundDate,receiptKind:'forecast',receiptBasis:m2.basis}],verifiedWorkDays:[{date:slot.date,workshopWorking:true,sameDayHandover:true,safetyConfirmed:true,basis:work.basis}]});
  instructions.push({stand:k,...deadline});
  if(deadline.status!=='conditional-deadline'||slot.date>deadline.assemblyDeadline||slot.date>=spec.nextExchangeDeadline||(!retiring&&(dispatch.date>deadline.dispatchDeadline||dispatch.date<=slot.date||api.addDays(slot.date,deadline.preDispatchDays)>dispatch.date))){retain('第2工作期限内の引継ぎ未成立');continue;}
  let disposition;
  if(retiring){const leadMonths=api.defaultStandLeadTime(k).months;disposition={stand:k,identity:id(old),kind:'successor-needed',status:'successor-review',latestReadyBy:a.date,latestOrderBy:api.addMonths(a.date,-leadMonths),actualDisposition:false,actualOrderDate:null,actualReceiptDate:null,issueMonth:null,accountingMonth:null,life};}
  else{const timing=resolveReworkDelay(x,dispatch,lead);if(timing.status!=='resolved'){retain('第2改削搬入予定未確認');continue;}disposition={stand:k,identity:id(old),kind:'rework-candidate',status:'conditional-rework',actualDisposition:false,life,rework:{cycleId:dispatch.cycleId,dispatchDate:dispatch.date,leadDays:lead,expectedInboundDate:timing.expectedInboundDate,plannedReworkCostMonth:timing.expectedInboundDate.slice(0,7),forecastDiameterMm:life.nextDiameter,actualInboundDate:null,receiptConfirmed:false,...timing.fields}};}
  Object.assign(old,{status:retiring?'retirement-review':'rework-ready',chockAssembled:false,emergencyEligible:false});
  Object.assign(third,{generation:m2.generation,diameterMm:m2.diameterMm,status:'new-standby',chockAssembled:true,emergencyEligible:true,conditionalAssembly:true,actualReceipt:false,forecastOnly:true});
  handovers.push({stand:k,date:slot.date,roles:copy(roles),oldIdentity:id(old),targetIdentity:m2.identity,returnChain:chain,forecastOnly:true,actualCompletion:false,actualReceipt:false,emergencyReserveCount:1,workDate:null});
  dispositions.push(disposition);
 }
 return {...out,allFourSecondExchangeForecast:exchanges.length===4,allFourSecondWorkshopForecast:handovers.length===4,physicalExchangeComplete:false};
}
module.exports={previewSecondSingleHandover};
