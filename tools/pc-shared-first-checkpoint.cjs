'use strict';
// R01/R11/R14/R15/R23/R24: read-only evidence transfer, not a new actual state.
// Do not restart independent single-group simulations or infer usage at a later cursor.
const {previewPcSharedCirculation}=require('./pc-shared-circulation.cjs');
const {previewAllocatedPathline}=require('./allocated-pathline-replay.cjs');
const {reserveRecurrenceBatch}=require('./shared-recurrence-capacity.cjs');
const {broken}=require('./pc-reserve-review.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const str=x=>typeof x==='string'&&x.trim().length>0;
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
const stands=Array.from({length:16},(_,i)=>String(i+2));
function previewFirstSharedCheckpoint(s={},api){
 const first=previewPcSharedCirculation(s,api),held=copy(first.held||[]);
 const base={first,held,checkpoint:null,handoffCaptured:false,continuationReady:false,periodComplete:false,forecastOnly:true,operationAuthorized:false,writeAllowed:false};
 const fail=reason=>{held.push({reason});return base;};
 const f=first.first;
 if(s.anonymousOnly!==true||!f||f.workshopComplete!==true||f.pathlineComplete!==true||held.length||first.coverage.some(c=>c.state!=='初回処遇の予測あり'))return fail('全16初回成立未確認・後続への状態引継ぎ保留');
 const p=previewAllocatedPathline(s,api);
 if(p.allocationComplete!==true||p.pathlineComplete!==true||p.unresolved.length||p.allocations.length!==11||new Set(p.allocations.map(a=>a.id)).size!==11||p.allocations.some(a=>a.workType!=='rollChange'||a.status==='held-replay'||!str(a.slotBasis)))return fail('共通圧延予約根拠未確認');
 if(f.projectedRoles.length!==48||f.allocations.length!==16||f.dispositions.length!==16)return fail('全16個体・工作・処遇数未確認');
 const groups=[];
 for(const a of p.allocations){
  const g=s.groups.find(g=>g.id===a.id);
  if(!g||a.stands.join(',')!==g.stands.join(','))return fail('需要対応未確認');
  const members=[];
  for(const k of a.stands){
   const roles=f.projectedRoles.filter(r=>String(r.stand)===k),online=roles.filter(r=>r.status==='online'),reserve=roles.filter(r=>r.status!=='online'&&r.chockAssembled===true&&r.emergencyEligible===true&&!broken(r));
   const ws=f.allocations.filter(r=>String(r.stand)===k&&r.demandId===a.id&&r.status==='conditional-assembly'&&r.actualCompletion===false);
   const ds=f.dispositions.filter(r=>String(r.stand)===k&&r.demandId===a.id&&r.actualDisposition===false);
   if(roles.length!==3||new Set(roles.map(r=>r.rollId)).size!==3||roles.some(r=>!str(r.rollId)||!str(r.generation)||r.snapshotId!==s.snapshotId||r.sourceRevision!==s.sourceRevision)||online.length!==1||broken(online[0])||reserve.length!==1||ws.length!==1||ds.length!==1||!roles.some(r=>id(r)===ws[0].oldIdentity)||id(reserve[0])!==ws[0].targetIdentity||ds[0].identity!==ws[0].oldIdentity)return fail('個体・組込済予備・処遇対応未確認:'+k);
   members.push({stand:k,roles:copy(roles),workshop:copy(ws[0]),disposition:copy(ds[0])});
  }
  groups.push({demandId:a.id,stands:copy(a.stands),exchange:copy(a),members,openingGroup:copy(g),usageReplay:copy(p.replays.filter(r=>r.id===a.id)),pairReplay:copy(p.upstreamPairReplays.filter(r=>r.id===a.id)),pathlineEvents:copy(p.pathlineEvents.filter(r=>r.id===a.id))});
 }
 if(new Set(groups.flatMap(g=>g.stands)).size!==stands.length||stands.some(k=>!groups.some(g=>g.stands.includes(k))))return fail('全16対象不一致');
 const v={snapshotId:s.snapshotId,sourceRevision:s.sourceRevision};
 // Preserve pre-existing stop intervals and legacy workshop reservations.
 // Deadline mode does not allocate workshop staffing or timestamps.
 const oldRolling=s.slots.flatMap(t=>(t.reserved||[]).map((r,i)=>({...v,basis:r.basis,id:JSON.stringify(['prior-rolling',t.id,i]),area:'rolling',date:t.date,startMinute:r.startMinute,endMinute:r.endMinute})));
 const oldWorkshop=f.deadlineMode?[]:(s.workshopReserved||[]).map(r=>({...v,basis:r.basis,id:JSON.stringify(['prior-workshop',r.id]),area:'workshop',date:r.date,startMinute:r.startHour*60,endMinute:r.endHour*60}));
 const candidates=[...p.allocations.map(a=>({...v,basis:a.slotBasis,id:JSON.stringify(['rolling',a.id,a.slotId]),area:'rolling',date:a.date,startMinute:a.startMinute,endMinute:a.endMinute})),...(f.deadlineMode?[]:f.allocations.map(a=>({...v,basis:a.basis,id:JSON.stringify(['workshop',a.demandId,a.stand]),area:'workshop',date:a.date,startMinute:a.startHour*60,endMinute:a.endHour*60})))];
 const cal=reserveRecurrenceBatch({...v,calendarVerified:true,calendarBasis:'first-stage verified intervals',existing:[...oldRolling,...oldWorkshop],candidates});
 if(!cal.accepted){held.push(...cal.held);return fail('共有予約引継ぎ保留');}
 return {...base,handoffCaptured:true,checkpoint:{...v,forecastOnly:true,actualCompletion:false,groups,calendar:cal.calendar,dayUsage:copy(p.sharedPlan.dayUsage),endingOnline:copy(p.endingOnline),endingUsage:copy(p.endingUsage),endingSelection:copy(p.endingSelection),workshopInstructions:copy(f.workshopInstructions),sourceAsOf:s.asOf,sourceThroughDate:s.throughDate,deadlineMode:f.deadlineMode,sourceInputs:copy({groups:s.groups,singleInputs:s.singleInputs,pairedInputs:s.pairedInputs,workshopOptions:s.workshopOptions}),pending:['common recurrence cursor and per-generation usage/diameter evidence','successor admission','full horizon replay']},scope:'first shared evidence checkpoint; not executable recurrence state'};
}
module.exports={previewFirstSharedCheckpoint};
