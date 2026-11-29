'use strict';
// Continue from #171, never restart the first physical exchange.
// Explicit group cursor, shared rolling reservations, and source identities.
const {previewSecondUpperCaliber}=require('./pc-second-upper-caliber.cjs');
const {previewUpperSequence}=require('./repeated-upper-caliber.cjs');
const {inspectUpperLedger}=require('./caliber-lifetime-policy.cjs');
const {reserveRecurrenceBatch}=require('./shared-recurrence-capacity.cjs');
const {assessDiameterLife}=require('./annual-diameter-gate.cjs');
const {broken}=require('./pc-reserve-review.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]),str=x=>typeof x==='string'&&x.trim().length>0;
function previewSecondUpperRepeat(x={},s={},p={},api){
 const initial=previewSecondUpperCaliber(x,s,api),c=initial.single.first.checkpoint,held=copy(initial.held),stages=[],events=[],rolls=[];
 let calendar=copy(initial.calendar);
 const out={initial,held,stages,events,rolls,forecastOnly:true,continuationReady:false,periodComplete:false,writeAllowed:false,operationAuthorized:false};
 const same=q=>q&&q.snapshotId===x.snapshotId&&q.sourceRevision===x.sourceRevision&&str(q.basis);
 if(!c||!initial.allThreeNextCalibers||!same(p)||p.anonymousOnly!==true||!Array.isArray(p.slots)||!Array.isArray(p.selections)||!Array.isArray(p.pairs)||p.throughDate!==s.throughDate||!Array.isArray(s.days)){held.push({reason:'初回後続・共通予定版未確認'});return {...out,calendar};}
 // Fixed deterministic pair order for this bounded preview, not global optimization.
 // Every accepted interval consumes the same day capacity and calendar.
 for(const e of initial.events){
  const k=e.stands.join(','),g=c.groups.find(q=>q.stands.join(',')===k),a=e.allocation,cursor=api.addDays(a.date,1),matches=p.pairs.filter(q=>q?.stands?.join(',')===k),q=matches[0],members=[],replacementUsage=[];
  const hold=(reason,extra={})=>held.push({stands:e.stands,reason,requiredExchange:true,...extra});
  if(!g||matches.length!==1||!same(q)||!Array.isArray(q.members)||q.members.length!==2||!same(q.compatibility)){hold('後続ペア・適合根拠未確認');continue;}
  const ready=g.members.map(m=>m.workshop.date).sort().at(-1);
  let valid=true;
  for(const m of g.members){
   const own=copy(m.roles),old=own.find(r=>r.status==='online'),spare=own.find(r=>r.status==='new-standby'),third=own.find(r=>r.status==='rework-ready'),z=q.members.filter(r=>String(r?.stand)===m.stand),v=z[0],u=v?.replacementUsage,d=m.disposition?.rework,life=assessDiameterLife({...x,diameter:v?.diameter,history:v?.diameterHistory});
   if(own.length!==3||!old||!spare||!third||own.some(broken)||!old.chockAssembled||!old.emergencyEligible||!spare.chockAssembled||!spare.emergencyEligible||third.chockAssembled||third.emergencyEligible||!d||m.disposition.identity!==id(third)||d.receiptConfirmed!==false||!str(d.cycleId)||z.length!==1||!same(v)||v.onlineIdentity!==id(old)||v.replacementIdentity!==id(spare)||life.identity!==id(old)||life.currentMm!==old.diameterMm||!['rework-candidate','final-use'].includes(life.status)||!same(u)||u.identity!==id(spare)||u.caliberLedger?.identity!==id(spare)||inspectUpperLedger(x,u,e.postChangeGroup.size,api).status!=='verified-ledger'||u.caliberLedger.calibers.some(r=>!['active','unused','unavailable'].includes(r.state)||r.tons!==0&&r.tons!==null||r.runs!==0&&r.runs!==null)){valid=false;break;}
   // No receipt or new generation inferred here; third set stays in pending rework.
   third.status='rework';third.forecastOnly=true;third.actualReceipt=false;spare.conditionalAssembly=true;spare.forecastOnly=true;old.forecastOnly=true;
   members.push({stand:m.stand,roles:own,diameter:v.diameter,diameterHistory:v.diameterHistory});replacementUsage.push(copy(u));
  }
  if(!valid){hold('第2ロール替の個体・世代・径・新品カリバ台帳未確認');continue;}
  const days=s.days.filter(d=>d.date>=cursor).map(d=>({...d,reservedExchangeCount:Number.isInteger(d.reservedExchangeCount)?d.reservedExchangeCount+calendar.filter(z=>z.area==='rolling'&&z.date===d.date).length:d.reservedExchangeCount}));
  const slots=p.slots.filter(t=>same(t)&&t.date>=cursor&&t.date>ready&&Array.isArray(t.reserved)&&Array.isArray(t.eligibility)).map(t=>({...t,reserved:[...t.reserved,...calendar.filter(z=>z.area==='rolling'&&z.date===t.date&&z.startMinute<t.endMinute&&t.startMinute<z.endMinute).map(z=>({startMinute:Math.max(z.startMinute,t.startMinute),endMinute:Math.min(z.endMinute,t.endMinute),basis:z.basis}))]}));
  const ctx={...q,stand:e.stands[0],asOf:cursor,size:e.postChangeGroup.size,members,replacementUsage,assemblies:[]};
  const w={...s,asOf:cursor,days,slots,groups:[copy(e.postChangeGroup)],pairedInputs:[ctx],upperCaliberSelections:p.selections,setupNightHistory:[...(x.setupNightHistory||[]),...x.days,...s.days.filter(d=>d.date<cursor)],workshopDeadlineMode:true};
  const r=previewUpperSequence(w,api);
  const candidates=r.events.map(z=>({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:z.slotBasis,id:JSON.stringify(['upper-repeat',z.eventId]),area:'rolling',date:z.date,startMinute:z.startMinute,endMinute:z.endMinute}));
  if(candidates.length){
   const gate=reserveRecurrenceBatch({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,calendarVerified:true,calendarBasis:'shared initial and recurrence reservations',existing:calendar,candidates});
   if(!gate.accepted){hold('共通予約競合',{details:gate.held});continue;}calendar=gate.calendar;
  }
  stages.push({stands:e.stands,cursor,result:r});events.push(...r.events.map(z=>({...z,forecastOnly:true,actualCompletion:false})));
  held.push(...r.unresolved);
  const re=r.events.find(z=>z.rollChanged),h=r.rollHandoverCandidates[0];
  if(re&&h)rolls.push({stands:e.stands,date:re.date,event:copy(re),roles:copy(h.projectedRoles),emergencyReserveByStand:copy(h.emergencyReserveByStand),priorReworks:g.members.map(m=>({stand:m.stand,...copy(m.disposition.rework)})),forecastOnly:true,actualCompletion:false,receiptAdvanced:false,workshopVerified:false});
 }
 return {...out,calendar,allThreeSecondRollForecast:rolls.length===3&&held.length===0,secondWorkshopComplete:false,scope:'three upper pairs, bounded through second physical exchange; no receipt/assembly advancement'};
}
module.exports={previewSecondUpperRepeat};
