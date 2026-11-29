'use strict';
// R02/R03/R04/R05/R18/R19/R20: bounded next downstream caliber demand,
// from the actual first checkpoint. Explicit size/grade transitions; no physical roll
// exchange or actual operation authorization.
const {previewFirstSharedCheckpoint}=require('./pc-shared-first-checkpoint.cjs');
const {previewLinked1217}=require('./linked-12-17-combinations.cjs');
const {resolveOnlineCaliberMaster}=require('./individual-caliber-master.cjs');
const {previewSharedLineCapacity}=require('./shared-line-capacity.cjs');
const {reserveRecurrenceBatch}=require('./shared-recurrence-capacity.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),str=x=>typeof x==='string'&&x.trim().length>0,stands=['12','13','14','15','16','17'];
const id=(r,n)=>JSON.stringify([String(r.stand),r.rollId,r.generation,n]);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
function previewSecondDownstreamCaliber(x={},s={},api){
 const first=previewFirstSharedCheckpoint(x,api),c=first.checkpoint,held=[],production=[],events=[],demands=[],allocations=[],sizeChanges=[],gradeChanges=[];
 const base={first,held,production,events,demands,allocations,sizeChanges,gradeChanges,calendar:copy(c?.calendar||[]),forecastOnly:true,actualCompletion:false,continuationReady:false,periodComplete:false,operationAuthorized:false,writeAllowed:false};
 const same=q=>q&&q.snapshotId===x.snapshotId&&q.sourceRevision===x.sourceRevision&&str(q.basis);
 const fail=(reason,extra={})=>{held.push({reason,...extra});return {...base,endingUsage:usage,endingSelection:selection,endingSize:path?.size??null,endingGrade:path?.grade??null};};
 let usage=copy(c?.endingUsage||[]),selection=copy(c?.endingSelection||{}),lastProduction=c?.sourceThroughDate,path=copy(x.pathline??null);
 if(!c||!same(s)||s.anonymousOnly!==true||s.sourceThroughDate!==c.sourceThroughDate||!day(s.throughDate)||!Array.isArray(s.days)||!Array.isArray(s.slots))return fail('初回・後続版・期間未確認');
 const cursor=api.addDays(c.sourceThroughDate,1),max=s.maxCaliberBatches===undefined?1:s.maxCaliberBatches;
 if(!Number.isSafeInteger(max)||max<1||max>1000)return fail('反復上限未確認');
 if(!s.days.length||s.days.some((d,i)=>!same(d)||d.date!==api.addDays(cursor,i)||d.dateRowVerified!==true||d.recordKind!=='plan'||!Number.isFinite(d.productionAmount)||d.productionAmount<0)||s.days.at(-1).date!==s.throughDate)return fail('後続日別計画欠損・重複');
 const sizePlans=s.sizeChanges===undefined?(s.sizeChange===undefined?[]:[s.sizeChange]):s.sizeChanges,gradePlans=s.gradeChanges===undefined?[]:s.gradeChanges;
 if(s.sizeChanges!==undefined&&s.sizeChange!==undefined||!Array.isArray(sizePlans)||!Array.isArray(gradePlans)||[...sizePlans,...gradePlans].some(q=>!same(q)||!day(q.resumeDate))||new Set([...sizePlans,...gradePlans].map(q=>q.resumeDate)).size!==sizePlans.length+gradePlans.length)return fail('サイズ・鋼種変更指示の重複・版未確認');
 const identities=req=>req?.onlineIdentities&&stands.every(k=>{const o=c.endingOnline.find(z=>z.stand===k);return o&&req.onlineIdentities[k]===JSON.stringify([k,o.rollId,o.generation]);});
 const ctx=()=>({...path,onlineRows:c.endingOnline,usageRows:usage,selection});
 const search=()=>previewLinked1217(ctx(),api);
 
 if(stands.some(k=>{const m=resolveOnlineCaliberMaster(ctx(),k);return m.status!=='resolved'||m.calibers.some(z=>z.runs===null||z.available===null);}))return fail('全個体世代別の直数・使用可否未確認');
 for(const d of s.days){
  if(d.productionAmount===0){if(d.productionByTeam&&['A','B'].some(k=>d.productionByTeam[k]!=null&&d.productionByTeam[k]!==0))return fail('停止日の班別生産量矛盾',{date:d.date});continue;}
  if(d.shiftEvidenceVerified!==true||[d.shift1Team,d.shift3Team].filter(z=>z==='A'||z==='B').length!==1||!Number.isFinite(d.operatingHours)||d.operatingHours<=0||d.operatingHours>24||d.operatingHours>=2&&d.operatingHours<4)return fail('単一勤・使用時間未確認',{date:d.date});
  if(d.size===path.size&&d.grade!==path.grade){
   const req=gradePlans.find(q=>q.resumeDate===d.date);
   if(!same(req)||path.size!=='D10'||!['SD295','SD345'].includes(d.grade)||req.size!==path.size||req.fromGrade!==path.grade||req.toGrade!==d.grade||req.noProductionConfirmed!==true||!identities(req)||!req.selection||Object.keys(req.selection).sort().join(',')!==stands.join(',')||stands.some(k=>k!=='17'&&JSON.stringify(req.selection[k])!==JSON.stringify(selection[k]))||JSON.stringify(req.selection['17'])===JSON.stringify(selection['17']))return fail('鋼種替・#17専用選択根拠未確認',{date:d.date,requiredExchange:true});
   const nextPath={...path,grade:d.grade},nextSelection=copy(req.selection);
   const trial=previewLinked1217({...nextPath,onlineRows:c.endingOnline,usageRows:usage,selection:nextSelection},api),fit=trial.searchComplete&&trial.candidates.find(z=>z.changeCount===0&&z.remainingRuns>=1);
   if(!fit)return fail('鋼種替後の全パスライン・鋼種・残直未成立',{date:d.date,requiredExchange:true,issues:trial.issues});
   const earliest=api.addDays(lastProduction,1),latest=api.addDays(d.date,-1),demand={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:req.basis,id:'down-grade-'+d.date,stands:['17'],workType:'caliberChange',size:'D10',requiredExchange:true,earliestDate:earliest,latestDate:latest,latestMinute:1440,deadlineBasis:'grade-change:'+path.grade+'>'+d.grade+':'+d.date};
   demands.push(demand);
   const stop=s.days.filter(z=>z.date>=earliest&&z.date<=latest);
   if(!stop.length||stop.some(z=>z.productionAmount!==0||z.productionByTeam&&['A','B'].some(k=>z.productionByTeam[k]!=null&&z.productionByTeam[k]!==0)))return fail('鋼種替連続停止未確認',{date:d.date,requiredExchange:true});
   const slots=s.slots.filter(t=>same(t)&&t.date>=earliest&&t.date<=latest&&stop.some(z=>z.date===t.date));
   const plan=previewSharedLineCapacity({...s,asOf:cursor,slots,demands:[demand]},api),a=plan.allocations[0];
   if(plan.unresolved.length||plan.allocations.length!==1)return fail('鋼種替#17停止枠未成立',{date:d.date,requiredExchange:true,plan});
   const cal=reserveRecurrenceBatch({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,calendarVerified:true,calendarBasis:'grade change and prior rolling intervals',existing:base.calendar,candidates:[{snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:a.slotBasis,id:JSON.stringify(['down-grade',a.id,a.slotId]),area:'rolling',date:a.date,startMinute:a.startMinute,endMinute:a.endMinute}]});
   if(!cal.accepted)return fail('鋼種替共通枠競合',{date:d.date,requiredExchange:true,details:cal.held});
   gradeChanges.push({date:a.date,resumeDate:d.date,fromGrade:path.grade,toGrade:d.grade,oldSelection:copy(selection),newSelection:nextSelection,checks:copy(fit.checks),allocation:copy(a),forecastOnly:true,actualCompletion:false,rollChanged:false});
   allocations.push(copy(a));base.calendar=cal.calendar;path=nextPath;selection=nextSelection;
  }
  if(d.size!==path.size||d.grade!==path.grade){
   const req=sizePlans.find(q=>q.resumeDate===d.date);
   if(!same(req)||req.fromSize!==path.size||req.toSize!==d.size||!['D10','D13'].includes(d.size)||req.fromSize===req.toSize||req.grade!==path.grade||d.grade!==path.grade||req.resumeDate!==d.date||req.noProductionConfirmed!==true||!req.selection||Object.keys(req.selection).sort().join(',')!==stands.join(',')||!req.onlineIdentities||stands.some(k=>{const o=c.endingOnline.find(z=>z.stand===k);return !o||req.onlineIdentities[k]!==JSON.stringify([k,o.rollId,o.generation]);}))return fail('サイズ・鋼種変更の別工程が必要',{date:d.date,requiredExchange:null});
   const earliest=api.addDays(lastProduction,1),latest=api.addDays(d.date,-1);
   const demand={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:req.basis,id:'down-size-'+d.date,stands:stands.slice(),workType:'sizeChange',size:d.size,requiredExchange:true,earliestDate:earliest,latestDate:latest,latestMinute:1440,deadlineBasis:'size-change:'+path.size+'>'+d.size+':'+d.date};
   demands.push(demand);
   const stop=s.days.filter(z=>z.date>=earliest&&z.date<=latest);
   if(!stop.length||stop.some(z=>z.productionAmount!==0||z.productionByTeam&&['A','B'].some(k=>z.productionByTeam[k]!=null&&z.productionByTeam[k]!==0)))return fail('サイズ替連続停止未確認',{date:d.date,requiredExchange:true});
   const nextPath={...path,size:d.size},nextSelection=copy(req.selection);
   const trial=previewLinked1217({...nextPath,onlineRows:c.endingOnline,usageRows:usage,selection:nextSelection},api),fit=trial.searchComplete&&trial.candidates.find(z=>z.changeCount===0&&z.remainingRuns>=1);
   if(!fit)return fail('サイズ替後の個体・全パスライン・残直未成立',{date:d.date,requiredExchange:true,issues:trial.issues});
   const slots=s.slots.filter(t=>same(t)&&t.date>=earliest&&t.date<=latest&&stop.some(z=>z.date===t.date)&&t.eligibility?.some(e=>e.demandId===demand.id&&typeof e.redPassIncluded==='boolean'&&str(e.redPassBasis)));
   const plan=previewSharedLineCapacity({...s,asOf:cursor,slots,demands:[demand]},api),a=plan.allocations[0];
   if(plan.unresolved.length||plan.allocations.length!==1)return fail('サイズ替停止枠・赤通し根拠未成立',{date:d.date,requiredExchange:true,plan});
   const cal=reserveRecurrenceBatch({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,calendarVerified:true,calendarBasis:'size change and prior rolling intervals',existing:base.calendar,candidates:[{snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:a.slotBasis,id:JSON.stringify(['down-size',a.id,a.slotId]),area:'rolling',date:a.date,startMinute:a.startMinute,endMinute:a.endMinute}]});
   if(!cal.accepted)return fail('サイズ替共通枠競合',{date:d.date,requiredExchange:true,details:cal.held});
   sizeChanges.push({date:a.date,resumeDate:d.date,fromSize:path.size,toSize:d.size,oldSelection:copy(selection),newSelection:nextSelection,checks:copy(fit.checks),allocation:copy(a),forecastOnly:true,actualCompletion:false,rollChanged:false});
   allocations.push(copy(a));base.calendar=cal.calendar;path=nextPath;selection=nextSelection;
  }
  if(d.shiftEvidenceVerified!==true||[d.shift1Team,d.shift3Team].filter(z=>z==='A'||z==='B').length!==1||!Number.isFinite(d.operatingHours)||d.operatingHours<=0||d.operatingHours>24||d.operatingHours>=2&&d.operatingHours<4)return fail('単一勤・使用時間未確認',{date:d.date});
  const runs=d.operatingHours>=4?1:0,q=search();
  if(!q.searchComplete)return fail('パスライン・対応・残直根拠不完全',{date:d.date,issues:q.issues});
  let chosen=q.candidates.find(z=>z.changeCount===0&&z.remainingRuns>=1);
  if(!chosen){
   if(events.length>=max)return fail('次の交換需要は保持・反復次工程',{date:d.date,requiredExchange:true});
   const candidate=q.preferred;
   if(!candidate)return fail('適合カリバなし。サイズ別残量・物理交換要確認',{date:d.date,requiredExchange:true,rollChangeConfirmed:false});
   const earliest=api.addDays(lastProduction,1),latest=api.addDays(d.date,-1);
   const deadlineBasis='downstream-next:'+d.date+':'+JSON.stringify(selection);
   const batch=[];
   for(const ks of candidate.changes)batch.push({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:s.basis,id:'down-next-'+ks.join('-')+(events.length?'@'+d.date:''),stands:ks,workType:'caliberChange',size:path.size,requiredExchange:true,earliestDate:earliest,latestDate:latest,latestMinute:1440,deadlineBasis});
   // Conservative: only the uninterrupted stopped interval after the final
   // consumed production day; no unproved early switch or mid-shift changes.
   const slots=s.slots.filter(t=>same(t)&&t.date>=earliest&&t.date<=latest&&s.days.some(z=>z.date===t.date&&z.productionAmount===0&&(!z.productionByTeam||['A','B'].every(k=>z.productionByTeam[k]==null||z.productionByTeam[k]===0))));
   demands.push(...batch);
   const plan=previewSharedLineCapacity({...s,asOf:cursor,slots,demands:batch},api);
   if(plan.unresolved.length||plan.allocations.length!==batch.length)return fail('期限内停止枠・交換適合根拠未成立',{date:d.date,requiredExchange:true,plan});
   const cal=reserveRecurrenceBatch({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,calendarVerified:true,calendarBasis:'first plus next downstream stops',existing:base.calendar,candidates:plan.allocations.map(a=>({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:a.slotBasis,id:JSON.stringify(['down-next',a.id,a.slotId]),area:'rolling',date:a.date,startMinute:a.startMinute,endMinute:a.endMinute}))});
   if(!cal.accepted)return fail('共通枠競合',{date:d.date,requiredExchange:true,details:cal.held});
   const old=copy(selection);selection=copy(candidate.selection);
   const replay=search();chosen=replay.searchComplete&&replay.candidates.find(z=>z.changeCount===0&&z.remainingRuns>=1);
   if(!chosen){selection=old;return fail('交換後の全パスライン再照合未成立',{date:d.date,requiredExchange:true});}
   allocations.push(...copy(plan.allocations));base.calendar=cal.calendar;
   events.push({date:d.date,oldSelection:old,newSelection:copy(selection),changes:copy(candidate.changes),checks:copy(chosen.checks),allocations:copy(plan.allocations),forecastOnly:true,actualCompletion:false,rollChanged:false,reworkGenerated:false});
  }
  const updates=new Map();
  for(const a of chosen.detail){const k=id(a,a.number),rows=usage.filter(z=>id(z,z.number)===k);if(rows.length!==1||updates.has(k)||rows[0].runs!==a.runs||rows[0].available!==true||a.runs+runs>a.limit)return fail('個体別直数・上限不一致',{date:d.date,requiredExchange:true});updates.set(k,{...a,before:a.runs,after:a.runs+runs});}
  if(updates.size!==(path.size==='D10'?8:6))return fail('東西使用本数不一致',{date:d.date});
  usage=usage.map(z=>updates.has(id(z,z.number))?{...z,runs:updates.get(id(z,z.number)).after}:z);
  production.push({date:d.date,size:path.size,grade:path.grade,operatingRuns:runs,consumption:[...updates.values()],selection:copy(selection),forecastOnly:true});
  lastProduction=d.date;
 }
 if(sizePlans.length!==sizeChanges.length||gradePlans.length!==gradeChanges.length)return fail('指定サイズ・鋼種替の再開予定未確認',{requiredExchange:true});
 return {...base,endingUsage:usage,endingSelection:selection,endingSize:path.size,endingGrade:path.grade,cursor,oneNextCaliberBatchComplete:events.length===1&&held.length===0,repeatedCaliberBatchesComplete:events.length>1&&held.length===0};
}
module.exports={previewSecondDownstreamCaliber};
