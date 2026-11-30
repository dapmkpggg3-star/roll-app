'use strict';
// R11/R13/R18/R20: forecast return is not actual receipt or assembly.
// Bounded single-stand mitigation. All ledgers remain immutable.
const {previewDownstreamWorkshopDeadline}=require('./pc-downstream-workshop-deadline.cjs');
const {resolveOnlineCaliberMaster}=require('./individual-caliber-master.cjs');
const {previewLinked1217}=require('./linked-12-17-combinations.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),str=x=>typeof x==='string'&&x.trim().length>0;
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
function previewDownstreamReturnFit(x={},prior={},p={},s={},w={},q={},api){
 const deadline=previewDownstreamWorkshopDeadline(x,prior,p,s,w,api),stop=deadline.stop;
 const out={deadline,held:[],conditionalReturn:null,conditionalHandover:null,roles:copy(stop.whatIf?.roles||[]),historyUsage:copy(stop.fit?.retainedUsage||[]),forecastOnly:true,actualReceipt:false,actualAssembly:false,actualCompletion:false,continuationReady:false,operationAuthorized:false,writeAllowed:false};
 const fail=reason=>({...out,held:[{reason,requiredWorkshop:true}],oldReserveRetained:true});
 const same=z=>z&&z.snapshotId===x.snapshotId&&z.sourceRevision===x.sourceRevision&&str(z.basis);
 if(!same(q)||q.anonymousOnly!==true||deadline.conditionalDeadlineCount!==1||deadline.instructions.length!==1||!stop.whatIf||!['16','17'].includes(deadline.instructions[0].stand))return fail('単独交換・組替期限・戻り配置根拠未確認');
 const d=deadline.instructions[0],k=d.stand,receipt=w.members.find(z=>z.stand===k)?.receipt,old=out.roles.find(z=>z.status==='used-standby'),online=out.roles.find(z=>z.status==='online'),target=out.roles.find(z=>id(z)===d.targetIdentity);
 if(!receipt||!old||!online||!target||q.stand!==k||q.cycleId!==receipt.cycleId||q.oldIdentity!==id(target)||q.newIdentity!==receipt.newIdentity||q.diameterMm!==receipt.diameterMm||q.actualReceipt!==false||q.receiptDate!==receipt.expectedInboundDate||q.receiptDate!==d.receiptDate||!same(q.master)||id(q.master)!==q.newIdentity||q.master.confirmed!==true||!Array.isArray(q.usageRows)||!Array.isArray(q.master.calibers)||!Array.isArray(q.master.pairs)||q.usageRows.length!==q.master.totalCalibers)return fail('新世代・回次・予測径・全カリバ台帳未確認');
 if(q.master.calibers.some(c=>!c||!Number.isFinite(c.centerMm)||c.centerMm<0||c.positionVerified!==true||!str(c.datumId)||!str(c.positionBasis))||q.usageRows.some(u=>!same(u)||id(u)!==q.newIdentity||u.runs!==0||typeof u.available!=='boolean'))return fail('配置寸法・初期0直・使用可否未確認');
 if(x.pathline.masterRows.some(z=>id(z)===q.newIdentity)||out.historyUsage.some(z=>id(z)===q.newIdentity)||x.pathline.usageRows.some(z=>id(z)===q.newIdentity))return fail('既存世代重複・リセット禁止');
 const fresh={...copy(target),generation:receipt.generation,diameterMm:receipt.diameterMm,status:'online',forecastOnly:true,actualReceipt:false};
 const onlineRows=stop.fit.projectedOnline.map(z=>String(z.stand)===k?fresh:copy(z));
 const usageRows=[...out.historyUsage,...copy(q.usageRows)];
 const ctx={...x.pathline,onlineRows,masterRows:[...x.pathline.masterRows,copy(q.master)],usageRows,size:prior.endingSize,grade:prior.endingGrade,selection:q.selection};
 const master=resolveOnlineCaliberMaster(ctx,k);
 if(master.status!=='resolved'||master.calibers.some(c=>c.runs!==0||typeof c.available!=='boolean'))return fail('全新世代カリバの初期台帳未成立');
 if(!q.selection||Object.keys(q.selection).sort().join(',')!=='12,13,14,15,16,17'||Object.keys(q.selection).some(z=>z!==k&&JSON.stringify(q.selection[z])!==JSON.stringify(stop.fit.selection[z])))return fail('緊急交換時の対象外選択変更禁止');
 const fit=previewLinked1217(ctx,api),candidate=fit.searchComplete&&fit.candidates.find(z=>z.changeCount===0&&z.remainingRuns>=1);
 if(!candidate)return fail('戻り新世代の対象サイズ鋼種・全パスライン適合未成立');
 const projected=out.roles.map(z=>id(z)===id(target)?{...copy(fresh),status:'new-standby',chockAssembled:true,emergencyEligible:true,conditionalAssembly:true,actualAssembly:false}:id(z)===id(old)?{...copy(z),status:'disposition-review',chockAssembled:false,emergencyEligible:false,conditionalDisassembly:true,actualDisassembly:false}:copy(z));
 const ret={stand:k,oldIdentity:id(target),newIdentity:id(fresh),cycleId:q.cycleId,diameterMm:fresh.diameterMm,expectedInboundDate:q.receiptDate,totalCalibers:master.totalCalibers,sizeCounts:master.sizeCounts,receiptConfirmed:false,forecastOnly:true};
 return {...out,conditionalReturn:ret,conditionalHandover:{stand:k,completionDeadline:d.assemblyDeadline,workDate:null,oldIdentity:id(old),newIdentity:id(fresh),projectedRoles:projected,emergencyCount:1,size:ctx.size,grade:ctx.grade,checks:copy(candidate.checks),remainingRuns:candidate.remainingRuns,conditionalOnly:true,actualCompletion:false},conditionalUsage:usageRows,oldReserveRetained:true,held:[{reason:'現物入庫・同日組替実績・旧個体の処遇未確認。条件付き予測のみ',requiredWorkshop:true}]};
}
module.exports={previewDownstreamReturnFit};
