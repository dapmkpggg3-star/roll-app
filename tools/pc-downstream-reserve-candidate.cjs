'use strict';
// Conditional PC preview from #178 exhaustion evidence. Never changes actual roles.
// A fitted replacement is not proof that the removed exhausted roll is emergency usable.
const {previewLinked1217}=require('./linked-12-17-combinations.cjs');
const {resolveOnlineCaliberMaster}=require('./individual-caliber-master.cjs');
const {broken}=require('./pc-reserve-review.cjs');
const {previewDownstreamPhysicalDemand}=require('./pc-downstream-physical-demand.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)), str=x=>typeof x==='string'&&x.trim().length>0;
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
const groups=['12,13','14,15','16','17'],ks=['12','13','14','15','16','17'];
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
function previewDownstreamReserveCandidate(x={},prior={},p={},api){
 const out={status:'held',held:[],replacementFit:false,projectedRoles:null,projectedOnline:null,selection:null,checks:[],forecastOnly:true,actualCompletion:false,physicalExchangeComplete:false,operationAuthorized:false,writeAllowed:false};
 const hold=reason=>({...out,held:[{reason,requiredExchange:true}]});
 const c=prior.first?.checkpoint, pd=prior.physicalDemand;
 const same=q=>q&&q.snapshotId===x.snapshotId&&q.sourceRevision===x.sourceRevision&&str(q.basis);
 if(x.anonymousOnly!==true||!same(p)||!c||c.snapshotId!==x.snapshotId||c.sourceRevision!==x.sourceRevision||prior.forecastOnly!==true||prior.writeAllowed!==false||prior.operationAuthorized!==false||pd?.status!=='local-capacity-exhausted'||pd.forecastOnly!==true||!Array.isArray(pd.demands)||pd.demands.length!==1)return hold('単一物理交換需要・初回引継ぎ未確認');
 const d=pd.demands[0],k=d.stands?.join(','),g=c.groups?.find(z=>z.stands?.join(',')===k);
 if(!groups.includes(k)||!g||!day(d.needByProductionDate)||d.needByProductionDate!==pd.date||d.requiredExchangeCandidate!==true||d.rollChangeConfirmed!==false||d.size!==prior.endingSize||d.grade!==prior.endingGrade||p.stands?.join(',')!==k||p.needByProductionDate!==d.needByProductionDate||!day(p.readyByDate)||p.readyByDate>=d.needByProductionDate||!Array.isArray(p.members)||p.members.length!==d.stands.length||!Array.isArray(g.members)||g.members.length!==d.stands.length||!Array.isArray(c.endingOnline)||!Array.isArray(prior.endingUsage)||!p.selection||Object.keys(p.selection).sort().join(',')!==ks.join(',')||ks.some(z=>!d.stands.includes(z)&&JSON.stringify(p.selection[z])!==JSON.stringify(prior.endingSelection?.[z])))return hold('需要・期限・対象外選択・予備計画不一致');
 const recheck=previewDownstreamPhysicalDemand({...x.pathline,size:d.size,grade:d.grade,onlineRows:c.endingOnline,usageRows:prior.endingUsage,selection:prior.endingSelection},api,d.needByProductionDate);
 if(recheck.status!=='local-capacity-exhausted'||recheck.demands.length!==1||JSON.stringify(recheck.demands[0])!==JSON.stringify(d))return hold('残直需要の再照合不成立');
 const online=copy(c.endingOnline),usage=copy(prior.endingUsage),roles=[],ready=[];
 for(const stand of d.stands){
  const own=g.members.find(m=>m.stand===stand),a=own?.roles,ms=p.members.filter(m=>m?.stand===stand),v=ms[0],oo=online.filter(r=>String(r.stand)===stand),identity=d.identities?.find(r=>r.stand===stand);
  if(!Array.isArray(a)||a.length!==3||new Set(a.map(r=>r.rollId)).size!==3||a.some(r=>!same(r)||String(r.stand)!==stand||!str(r.rollId)||!str(r.generation))||a.filter(r=>r.status==='online').length!==1||oo.length!==1||!identity||id(oo[0])!==id(identity)||ms.length!==1||!same(v))return hold('3セット・個体・版未確認 #'+stand);
  const old=a.find(r=>r.status==='online'),spare=a.find(r=>id(r)===v.replacementIdentity),third=a.find(r=>r!==old&&r!==spare);
  if(!spare||!third||id(old)!==id(oo[0])||v.onlineIdentity!==id(old)||broken(old)||broken(spare)||old.chockAssembled!==true||!['new-standby','used-standby'].includes(spare.status)||spare.chockAssembled!==true||spare.emergencyEligible!==true||spare.normalEligible!==true||third.chockAssembled!==false||third.emergencyEligible!==false||!same(v.compatibility)||v.compatibility.status!=='compatible'||v.compatibility.onlineIdentity!==id(old)||v.compatibility.replacementIdentity!==id(spare)||v.compatibility.size!==d.size||v.compatibility.grade!==d.grade||!Number.isFinite(spare.diameterMm)||v.compatibility.replacementDiameter!==spare.diameterMm||!day(own.workshop?.date)||own.workshop.date>p.readyByDate||v.assemblyReadyDate!==own.workshop.date)return hold('組込・径適合・準備期限未確認 #'+stand);
  const fresh={...copy(spare),status:'online',forecastOnly:true,actualCompletion:false};
  online[online.indexOf(oo[0])]=fresh;
  const source=(x.pathline?.usageRows||[]).filter(r=>id(r)===id(spare));
  const existing=usage.filter(r=>id(r)===id(spare));
  if(!existing.length)usage.push(...copy(source));
  const ctx={...x.pathline,onlineRows:online,usageRows:usage};
  const m=resolveOnlineCaliberMaster(ctx,stand);
  if(m.status!=='resolved'||m.calibers.some(z=>z.runs===null||z.available===null))return hold('新オンライン個体配置・残直未確認 #'+stand);
  // The old assembly is retained physically. Emergency usability is not inferred
  // from an exhausted roll or from its historical online flag.
  roles.push(fresh,{...copy(old),status:'used-standby',chockAssembled:true,emergencyEligible:null,emergencyReviewRequired:true,forecastOnly:true},copy(third));
  ready.push({stand,oldIdentity:id(old),replacementIdentity:id(spare),readyDate:own.workshop.date,totalCalibers:m.totalCalibers,sizeCounts:m.sizeCounts});
 }
 const ctx={...x.pathline,size:d.size,grade:d.grade,onlineRows:online,usageRows:usage,selection:copy(p.selection)};
 const fit=previewLinked1217(ctx,api);
 const candidate=fit.searchComplete&&fit.candidates.find(z=>z.changeCount===0&&z.remainingRuns>=1);
 if(!candidate)return hold('交換後全パスライン・対応・残直未成立');
 return {...out,status:'conditional-fit-emergency-review',replacementFit:true,projectedRoles:roles,projectedOnline:online,selection:copy(p.selection),checks:copy(candidate.checks),remainingRuns:candidate.remainingRuns,replacementEvidence:ready,retainedUsage:usage,held:[{reason:'旧オンライン中古予備の緊急使用適合・停止枠未確認',requiredExchange:true}],emergencyReserveVerified:false,workshopComplete:false};
}
module.exports={previewDownstreamReserveCandidate};
