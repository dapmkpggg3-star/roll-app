'use strict';
// Conditional stop and one-shift what-if. A usable new online roll does not
// prove the removed roll is an emergency reserve. Never advance actual state.
const {previewDownstreamReserveCandidate}=require('./pc-downstream-reserve-candidate.cjs');
const {previewSharedLineCapacity}=require('./shared-line-capacity.cjs');
const {reserveRecurrenceBatch}=require('./shared-recurrence-capacity.cjs');
const {previewLinked1217}=require('./linked-12-17-combinations.cjs');
const {previewDownstreamPhysicalDemand}=require('./pc-downstream-physical-demand.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation,r.number]);
function previewDownstreamPhysicalStop(x={},prior={},p={},s={},api){
 const fit=previewDownstreamReserveCandidate(x,prior,p,api),held=[],out={fit,held,calendar:copy(prior.calendar||[]),conditionalCalendar:null,allocation:null,whatIf:null,reserveReview:[],forecastOnly:true,actualCompletion:false,physicalExchangeComplete:false,continuationReady:false,periodComplete:false,operationAuthorized:false,writeAllowed:false};
 const fail=reason=>{held.push({reason,requiredExchange:true});return out;};
 const same=q=>q&&q.snapshotId===x.snapshotId&&q.sourceRevision===x.sourceRevision&&str(q.basis);
 if(!fit.replacementFit||!same(s)||s.anonymousOnly!==true||!Array.isArray(s.days)||!Array.isArray(s.slots)||!Array.isArray(prior.calendar)||!Array.isArray(prior.production)||!prior.production.length||typeof api?.addDays!=='function')return fail('予備適合・停止枠・前回操業根拠未確認');
 const d=prior.physicalDemand.demands[0],last=prior.production.at(-1),resume=d.needByProductionDate;
 if(!day(last.date)||last.date>=resume||last.size!==d.size||last.grade!==d.grade||last.forecastOnly!==true||!prior.production.every((z,i)=>day(z.date)&&(!i||z.date>prior.production[i-1].date))||s.lastProductionDate!==last.date||s.resumeDate!==resume)return fail('前回操業・交換期限未確認');
 const earliest=api.addDays(last.date,1),latest=api.addDays(resume,-1);
 if(!day(earliest)||!day(latest)||earliest>latest||s.days.length<2||s.days.some((z,i)=>!same(z)||z.date!==api.addDays(earliest,i)||z.dateRowVerified!==true||z.recordKind!=='plan'||!Number.isFinite(z.productionAmount)||z.productionAmount<0)||s.days.at(-1).date!==resume)return fail('停止・再開日の連続日別予定未確認');
 const stops=s.days.slice(0,-1),r=s.days.at(-1);
 if(stops.some(z=>z.productionAmount!==0||z.productionByTeam&&['A','B'].some(k=>z.productionByTeam[k]!=null&&z.productionByTeam[k]!==0))||r.productionAmount<=0||r.size!==d.size||r.grade!==d.grade||r.shiftEvidenceVerified!==true||[r.shift1Team,r.shift3Team].filter(z=>z==='A'||z==='B').length!==1||!Number.isFinite(r.operatingHours)||r.operatingHours<4||r.operatingHours>24)return fail('連続停止・再開単一勤未確認');
 // Retain a physically assembled used reserve even when its current size is
 // exhausted. A zero local upper bound is not an all-size or actual inventory zero.
 const verified=previewDownstreamPhysicalDemand({...x.pathline,size:d.size,grade:d.grade,onlineRows:prior.first.checkpoint.endingOnline,usageRows:prior.endingUsage},api,resume);
 if(verified.status!=='local-capacity-exhausted')return fail('旧個体残直再照合未成立');
 for(const e of fit.replacementEvidence){
  const old=fit.projectedRoles.find(z=>z.stand===e.stand&&z.status==='used-standby');
  const rows=verified.rows.filter(z=>z.stand===e.stand&&z.rollId===old?.rollId&&z.generation===old?.generation);
  const cur=rows.find(z=>z.size===d.size&&z.grade===d.grade);
  if(!old||old.chockAssembled!==true||rows.length!==4||!cur)return fail('旧組込中古予備の残直根拠未確認');
  out.reserveReview.push({stand:e.stand,rollId:old.rollId,generation:old.generation,assembledCount:1,currentSize:d.size,currentGrade:d.grade,currentSizeEligibleCount:cur.operatingRunsUpperBound===0?0:null,allSizeEmergencyCount:null,otherSizeGradeUpperBounds:rows.filter(z=>z!==cur).map(z=>({size:z.size,grade:z.grade,upperBound:z.operatingRunsUpperBound})),emergencyExceptionConfirmed:false,forecastOnly:true});
 }
 const demand={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:s.basis,id:'down-physical-'+d.stands.join('-')+'@'+resume,stands:d.stands,workType:'rollChange',size:d.size,requiredExchange:true,earliestDate:[earliest,p.readyByDate].sort().at(-1),latestDate:latest,latestMinute:1440,deadlineBasis:'down-physical:'+resume+':'+d.stands.join(',')};
 // Existing allocator's reserveReady means incoming standby preparation;
 // it does not establish the outgoing emergency reserve.
 const slots=s.slots.filter(t=>same(t)&&stops.some(z=>z.date===t.date)&&Array.isArray(t.reserved)&&Array.isArray(t.eligibility)).map(t=>{
  const busy=prior.calendar.filter(z=>z.area==='rolling'&&z.date===t.date&&z.startMinute<t.endMinute&&t.startMinute<z.endMinute).map(z=>({startMinute:Math.max(z.startMinute,t.startMinute),endMinute:Math.min(z.endMinute,t.endMinute),basis:z.basis}));
  return {...t,reserved:[...t.reserved,...busy]};
 });
 out.demand=demand;
 const plan=previewSharedLineCapacity({...s,asOf:earliest,days:stops,slots,demands:[demand]},api);
 if(plan.unresolved.length||plan.allocations.length!==1)return fail('期限内停止枠・準備・交換時間未成立');
 const a=plan.allocations[0],gate=reserveRecurrenceBatch({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,calendarVerified:s.calendarVerified===true,calendarBasis:s.basis,existing:prior.calendar,candidates:[{snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:a.slotBasis,id:JSON.stringify(['down-physical',a.id,a.slotId]),area:'rolling',date:a.date,startMinute:a.startMinute,endMinute:a.endMinute}]});
 if(!gate.accepted)return fail('共通停止枠競合・根拠未確認');
 out.allocation={...a,conditionalOnly:true};out.conditionalCalendar=gate.calendar;
 const ctx={...x.pathline,size:d.size,grade:d.grade,onlineRows:fit.projectedOnline,usageRows:fit.retainedUsage,selection:fit.selection};
 const replay=previewLinked1217(ctx,api),chosen=replay.searchComplete&&replay.candidates.find(z=>z.changeCount===0&&z.remainingRuns>=1);
 if(!chosen)return fail('仮交換後パスライン・残直未成立');
 const updates=new Map();
 for(const z of chosen.detail){
  const k=id(z),rows=fit.retainedUsage.filter(u=>id(u)===k);
  if(rows.length!==1||updates.has(k)||rows[0].runs!==z.runs||rows[0].available!==true||z.runs+1>z.limit)return fail('仮再開の個体・直数上限未成立');
  updates.set(k,{...z,before:z.runs,after:z.runs+1});
 }
 if(updates.size!==(d.size==='D10'?8:6))return fail('仮再開の使用本数不一致');
 // Deliberately NOT the accepted calendar or ending usage: R01/R11 unresolved.
 out.whatIf={date:resume,operatingRuns:1,consumption:[...updates.values()],usage:fit.retainedUsage.map(z=>updates.has(id(z))?{...z,runs:updates.get(id(z)).after}:copy(z)),roles:copy(fit.projectedRoles),selection:copy(fit.selection),counterfactual:true,actualCompletion:false};
 return fail('交換後の緊急使用可能予備が未成立・仮再開は採用不可');
}
module.exports={previewDownstreamPhysicalStop};
