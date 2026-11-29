'use strict';
// R04/R05/R06/R09/R10: first subsequent upper caliber exchange after
// the shared initial physical exchange; not a second physical roll change.
const {previewSecondSingleDemand}=require('./pc-second-single-demand.cjs');
const {deriveUpperGroup}=require('./caliber-lifetime-policy.cjs');
const {carryUsage}=require('./repeated-upper-caliber.cjs');
const {previewUsageSharedBridge}=require('./usage-shared-bridge.cjs');
const {reserveRecurrenceBatch}=require('./shared-recurrence-capacity.cjs');
const {broken}=require('./pc-reserve-review.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
const str=x=>typeof x==='string'&&x.trim().length>0;
const pairs=['6,7','8,9','10,11'];
function previewSecondUpperCaliber(x={},s={},api){
 const single=previewSecondSingleDemand(x,s,api),c=single.first.checkpoint,held=copy(single.held),groups=[],prefixes=[],events=[];
 const out={single,held,prefixes,events,calendar:copy(single.calendar),forecastOnly:true,continuationReady:false,periodComplete:false,writeAllowed:false,operationAuthorized:false};
 const same=q=>q&&q.snapshotId===x.snapshotId&&q.sourceRevision===x.sourceRevision&&str(q.basis);
 if(!c||!single.cursor||!Array.isArray(s.upperCaliberSelections)||single.forecasts.length!==4||single.held.length){held.push({reason:'初回・単独交換・後続共通枠未確認'});return out;}
 for(const pair of pairs){
  const g=c.groups.find(g=>g.stands.join(',')===pair),r=g?.pairReplay?.[0],hold=reason=>held.push({stands:pair.split(','),reason});
  if(!g||g.pairReplay.length!==1||r.status!=='conditional-upstream-pair-preview'||!Array.isArray(r.replacementUsage)||!Array.isArray(r.endingUsage)||r.followup?.status!=='not-due-in-window'||x.days.find(d=>d.date===g.exchange.date)?.productionAmount!==0){hold('初回交換後の全カリバ使用量未確認');continue;}
  if(g.members.some(m=>{const online=m.roles.find(q=>q.status==='online'),spare=m.roles.find(q=>q.status==='new-standby'),u=r.replacementUsage.find(q=>String(q.standKey)===m.stand);return !online||!spare||broken(online)||broken(spare)||!spare.chockAssembled||!spare.emergencyEligible||!u||u.identity!==id(online)||u.caliberLedger?.identity!==id(online);})){hold('初回交換後の個体・世代・予備未確認');continue;}
  const start=api.addDays(g.exchange.date,1),prefix=x.days.filter(d=>d.date>=start&&d.date<single.cursor);
  if(start>=single.cursor||prefix.length===0){hold('初回交換翌日からの使用量根拠不足');continue;}
  const opening={...g.openingGroup,members:r.replacementUsage},f=api.deriveFirstMonthlyExchange({referenceDate:start,throughDate:c.sourceThroughDate,days:prefix,group:deriveUpperGroup(x,opening,api).group});
  if(f.status!=='not-due-in-window'||JSON.stringify(f.usage)!==JSON.stringify(r.endingUsage)){hold('初回後続使用量の再照合不成立');continue;}
  const d=carryUsage(x,opening,f.usage,prefix,api);
  if(!d){hold('個体別カリバ台帳の残量引継ぎ未確認');continue;}
  prefixes.push({stands:g.stands,firstExchangeDate:g.exchange.date,cursor:single.cursor,group:copy(d.group),lifetime:copy(d.ledgers)});
  if(d.workType!=='caliberChange'){hold('次は物理ロール替。別の個体・径照合が必要');continue;}
  groups.push(d.group);
 }
 // Use the same calendar and consume the single allocations before the upper preview.
 const prior=single.allocations;
 const days=s.days.map(d=>({...d,reservedExchangeCount:Number.isInteger(d.reservedExchangeCount)?d.reservedExchangeCount+prior.filter(a=>a.date===d.date).length:d.reservedExchangeCount}));
 const slots=s.slots.filter(t=>same(t)&&t.date>=single.cursor).map(t=>({...t,reserved:[...(t.reserved||[]),...prior.filter(a=>a.date===t.date&&a.startMinute<t.endMinute&&t.startMinute<a.endMinute).map(a=>({startMinute:Math.max(a.startMinute,t.startMinute),endMinute:Math.min(a.endMinute,t.endMinute),basis:a.slotBasis}))]}));
 const w={...s,asOf:single.cursor,days,slots,groups,pairedInputs:[],setupNightHistory:[...(x.setupNightHistory||[]),...x.days],upperCaliberSelections:s.upperCaliberSelections};
 const r=previewUsageSharedBridge(w,api);
 held.push(...r.unresolved);
 for(const a of r.allocations){
  const u=r.upstreamPairReplays.find(q=>q.id===a.id),g=groups.find(q=>q.id===a.id);
  if(u?.status!=='conditional-upstream-caliber-preview'||!g||a.status==='held-replay')continue;
  events.push({allocation:copy(a),stands:g.stands,changes:copy(u.changes),openingUsage:copy(u.openingUsage),postChangeGroup:copy(u.postChangeGroup),postChangeLifetime:copy(u.postChangeLifetime),followup:copy(u.followup),setupInstruction:u.setupInstruction,rollChanged:false,reworkGenerated:false,forecastOnly:true,actualCompletion:false});
 }
 const candidates=events.map(e=>({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:e.allocation.slotBasis,id:JSON.stringify(['second-upper-caliber',e.allocation.id,e.allocation.slotId]),area:'rolling',date:e.allocation.date,startMinute:e.allocation.startMinute,endMinute:e.allocation.endMinute}));
 const cal=reserveRecurrenceBatch({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,calendarVerified:true,calendarBasis:'first and second common stop intervals',existing:single.calendar,candidates});
 if(!cal.accepted){held.push(...cal.held);return {...out,events:[],preview:r};}
 return {...out,calendar:cal.calendar,preview:r,allThreeNextCalibers:events.length===3&&held.length===0,secondPhysicalRollChangeComplete:false};
}
module.exports={previewSecondUpperCaliber};
