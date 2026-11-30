'use strict';
// Anonymous PC-side evidence only. No replacement, work allocation, or rework commitment.
const {resolveOnlineCaliberMaster}=require('./individual-caliber-master.cjs');
const {previewSecondDownstreamCaliber}=require('./pc-second-downstream-caliber.cjs');
const stands=['12','13','14','15','16','17'];
const groups=[['12','13'],['14','15'],['16'],['17']];
const sizes=['D10','D13'],grades=['SD295','SD345'];
function previewDownstreamPhysicalDemand(ctx,api,date){
 const result={date,rows:[],demands:[],forecastOnly:true,actualCompletion:false,operationAuthorized:false,writeAllowed:false,physicalExchangeComplete:false};
 const hold=reason=>({...result,status:'held',reason,demands:[]});
 if(ctx?.anonymousOnly!==true||!sizes.includes(ctx.size)||!grades.includes(ctx.grade)||typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||typeof api?.monthlyUsageThreshold!=='function')return hold('対象・基準・日付未確認');
 for(const k of stands){
  const m=resolveOnlineCaliberMaster(ctx,k);
  if(m.status!=='resolved'||m.calibers.some(c=>c.runs===null||c.available===null))return hold('個体世代別配置・使用量未確認 #'+k);
  for(const size of sizes){
   const limit=api.monthlyUsageThreshold(k,size)?.runs;
   if(!Number.isSafeInteger(limit)||limit<=0)return hold('直数上限未確認 #'+k+' '+size);
   for(const grade of grades){
    const cs=m.calibers.filter(c=>c.size===size&&c.grades.includes(grade));
    const rem=c=>c.available===true?Math.max(0,limit-c.runs):0;
    const gross=cs.reduce((v,c)=>v+rem(c),0);
    const west=cs.filter(c=>c.column==='西').reduce((v,c)=>v+rem(c),0);
    const east=cs.filter(c=>c.column==='東').reduce((v,c)=>v+rem(c),0);
    let upper=gross;
    if(size==='D10'&&['16','17'].includes(k)){
     // Upper bound only: unmatched east/west cannot add two operating runs.
     // A positive bound does not prove a corresponding pair or passline exists.
     upper=Math.min(west,east);
    }
    result.rows.push({stand:k,rollId:m.rollId,generation:m.generation,size,grade,limit,totalCalibers:m.totalCalibers,sizeCalibers:m.sizeCounts[size].total,gradeCalibers:cs.length,grossGrooveRuns:gross,westGrooveRuns:west,eastGrooveRuns:east,operatingRunsUpperBound:upper,masterBasis:m.masterBasis,detail:cs.map(c=>({number:c.number,column:c.column,runs:c.runs,available:c.available,remaining:rem(c),basis:c.usageBasis}))});
   }
  }
 }
 const current=result.rows.filter(r=>r.size===ctx.size&&r.grade===ctx.grade);
 for(const ks of groups){
  const exhausted=current.filter(r=>ks.includes(r.stand)&&r.operatingRunsUpperBound===0);
  if(!exhausted.length)continue;
  // Only a size/grade-specific necessary condition; not a scrap or general lifetime decision.
  result.demands.push({stands:ks.slice(),needByProductionDate:date,size:ctx.size,grade:ctx.grade,blockingStands:exhausted.map(r=>r.stand),identities:current.filter(r=>ks.includes(r.stand)).map(r=>({stand:r.stand,rollId:r.rollId,generation:r.generation})),reason:'no-local-operating-run-capacity',requiredExchangeCandidate:true,rollChangeConfirmed:false,reworkGenerated:false});
 }
 return {...result,status:result.demands.length?'local-capacity-exhausted':'positive-upper-bound-not-proof',scope:'local upper bounds only; pair and pathline, standby, slot, rework, and other sizes remain separate'};
}
function previewSecondDownstreamPhysicalDemand(x,s,api){
 const prior=previewSecondDownstreamCaliber(x,s,api);
 const failure=prior.held?.find(h=>h.reason==='適合カリバなし。サイズ別残量・物理交換要確認');
 if(!failure||!prior.first?.checkpoint)return {...prior,physicalDemand:null};
 const c=prior.first.checkpoint;
 const ctx={...x.pathline,onlineRows:c.endingOnline,usageRows:prior.endingUsage,selection:prior.endingSelection,size:prior.endingSize,grade:prior.endingGrade};
 return {...prior,physicalDemand:previewDownstreamPhysicalDemand(ctx,api,failure.date)};
}
module.exports={previewDownstreamPhysicalDemand,previewSecondDownstreamPhysicalDemand};
