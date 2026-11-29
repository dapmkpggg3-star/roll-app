'use strict';
// Anonymous second-demand preview for #2-5 only. Recompute the first checkpoint;
// never promote a forecast assembly or an unmeasured diameter to an actual.
const {previewFirstSharedCheckpoint}=require('./pc-shared-first-checkpoint.cjs');
const {previewSharedLineCapacity}=require('./shared-line-capacity.cjs');
const {reserveRecurrenceBatch}=require('./shared-recurrence-capacity.cjs');
const {broken}=require('./pc-reserve-review.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
const stands=['2','3','4','5'];
function previewSecondSingleDemand(firstInput={},s={},api){
 const first=previewFirstSharedCheckpoint(firstInput,api),c=first.checkpoint,held=[],forecasts=[],demands=[];
 const base={first,held,forecasts,demands,allocations:[],calendar:c?copy(c.calendar):[],forecastOnly:true,continuationReady:false,periodComplete:false,writeAllowed:false,operationAuthorized:false,scope:'second demand and shared stop proposals #2-5 only'};
 const fail=(reason,stand=null,extra={})=>{held.push({stand,reason,...extra});};
 const same=x=>x&&x.snapshotId===firstInput.snapshotId&&x.sourceRevision===firstInput.sourceRevision&&str(x.basis);
 if(!first.handoffCaptured||!same(s)||s.anonymousOnly!==true||s.sourceThroughDate!==c.sourceThroughDate||!day(s.throughDate)||s.throughDate<=c.sourceThroughDate||!Array.isArray(s.days)||!Array.isArray(s.slots)||!Array.isArray(s.openings)){fail('初回証拠・後続版・期間未確認');return base;}
 const cursor=api.addDays(c.sourceThroughDate,1);
 // Original days and future days are distinct. No future actual or duplicate dates.
 const future=s.days;
 if(future.some((d,i)=>!same(d)||d.date!==api.addDays(cursor,i)||d.dateRowVerified!==true||d.recordKind!=='plan')||future.at(-1)?.date!==s.throughDate){fail('後続日別予定欠損・重複・版不一致');return base;}
 const days=[...firstInput.days,...future];
 for(const k of stands){
  const g=c.groups.find(q=>q.stands.length===1&&q.stands[0]===k),m=g?.members[0],ex=g?.exchange;
  const o=s.openings.filter(q=>String(q?.stand)===k),e=o[0],online=m?.roles.find(r=>r.status==='online'),reserve=m?.roles.find(r=>r.status==='new-standby');
  if(!g||!m||!online||!reserve||broken(online)||broken(reserve)||!reserve.chockAssembled||!reserve.emergencyEligible||o.length!==1||!same(e)||e.identity!==id(online)||e.atExchangeDate!==ex.date||!Number.isFinite(e.tons)||e.tons<0||e.forecastOnly!==true){fail('次オンラインの交換時使用量・予備・個体世代未確認',k);continue;}
  const start=api.addDays(ex.date,1),exchangeRow=firstInput.days.find(d=>d.date===ex.date);
  if(exchangeRow?.productionAmount!==0||start>cursor){fail('初回交換日の使用量・基準日時未確認',k);continue;}
  const group={...g.openingGroup,id:'second-'+g.demandId,basis:e.basis,members:[{...g.openingGroup.members[0],rollId:online.rollId,generation:online.generation,openingUsedTons:e.tons,usageBasis:e.basis}]};
  const prefix=days.filter(d=>d.date>=start&&d.date<cursor);
  const opening=prefix.length?api.deriveFirstMonthlyExchange({referenceDate:start,throughDate:c.sourceThroughDate,days:prefix,group}):null;
  if(opening&&opening.status!=='not-due-in-window'){fail('初回期間中に次回需要または欠損あり',k,{requiredExchange:opening.requiredExchange,forecast:opening});continue;}
  const tons=opening?opening.usage[0].tons:e.tons;
  const next={...group,members:[{...group.members[0],openingUsedTons:tons}]};
  const f=api.deriveFirstMonthlyExchange({referenceDate:cursor,throughDate:s.throughDate,days:future,group:next});
  forecasts.push({stand:k,identity:id(online),reserveIdentity:id(reserve),firstExchangeDate:ex.date,firstUsageStart:start,cursor,openingTons:tons,forecast:f,workshopCandidateDate:m.workshop.date,forecastOnly:true});
  if(f.status==='unresolved'){fail(f.reason,k,{requiredExchange:f.requiredExchange,forecast:f});continue;}
  if(!f.demand)continue;
  // Only an explicitly evidenced candidate after the conditional handover.
  const earliest=[f.demand.earliestDate,api.addDays(m.workshop.date,1)].sort().pop();
  demands.push({...f.demand,snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,basis:e.basis,requiredExchange:true,earliestDate:earliest});
 }
 // Only future verified full-day stops. No historical interval can be reallocated.
 const slots=s.slots.filter(t=>same(t)&&t.date>=cursor&&future.some(d=>d.date===t.date&&d.productionAmount===0&&(!d.productionByTeam||['A','B'].every(k=>d.productionByTeam[k]==null||d.productionByTeam[k]===0))));
 const plan=previewSharedLineCapacity({...s,asOf:cursor,days:future,slots,demands},api);
 for(const h of plan.unresolved)fail(h.reason,h.stands?.[0],h);
 if(!plan.allocations.length)return {...base,cursor,plan};
 const candidates=plan.allocations.map(a=>({snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,basis:a.slotBasis,id:JSON.stringify(['second-rolling',a.id,a.slotId]),area:'rolling',date:a.date,startMinute:a.startMinute,endMinute:a.endMinute}));
 const cal=reserveRecurrenceBatch({snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,calendarVerified:true,calendarBasis:'verified first and second proposal intervals',existing:c.calendar,candidates});
 if(!cal.accepted){held.push(...cal.held);return {...base,cursor,plan};}
 return {...base,cursor,plan,allocations:copy(plan.allocations),calendar:cal.calendar,firstCalendarCount:c.calendar.length,allFourDemandPreview:forecasts.length===4&&held.length===0,physicalExchangeComplete:false};
}
module.exports={previewSecondSingleDemand};
