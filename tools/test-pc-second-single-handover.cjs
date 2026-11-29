'use strict';
const {fixture:previous}=require('./test-pc-second-single-demand.cjs');
const {previewSecondSingleDemand}=require('./pc-second-single-demand.cjs');
const {previewSecondSingleHandover}=require('./pc-second-single-handover.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
function fixture(api){
 const {x,s}=previous(api),r=previewSecondSingleDemand(x,s,api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous second handover'},plans=[];
 const row={...x.workshopDays[0],...v,date:'2027-05-31'};
 s.workshopDays=[row];
 for(const a of r.allocations){
  const k=a.stands[0],m=r.first.checkpoint.groups.find(g=>g.stands.join(',')===k).members[0],old=m.roles.find(z=>z.status==='online'),next=m.roles.find(z=>z.status==='new-standby'),third=m.roles.find(z=>z.status==='rework-ready'),rw=m.disposition.rework,original=x.singleInputs.find(q=>q.stand===k),req=x.workshopOptions.find(q=>q.stand===k).request;
  const master={...v,stand:k,rollId:third.rollId,generation:'g2',identity:JSON.stringify([k,third.rollId,'g2']),oldIdentity:id(third),cycleId:rw.cycleId,expectedInboundDate:rw.expectedInboundDate,diameterMm:413,openingUsedTons:0,status:'forecast',actualReceipt:false};
  plans.push({...v,stand:k,forecastOnly:true,exchangeDate:a.date,fit:{...v,status:'compatible',size:'D10',oldIdentity:id(old),newIdentity:id(next),replacementDiameter:next.diameterMm},exitDiameter:{...original.diameter,rollId:old.rollId,generation:old.generation,identity:id(old),currentMm:old.diameterMm},diameterHistory:copy(original.diameterHistory),returnMaster:master,workshop:{...v,oldIdentity:id(old),targetIdentity:master.identity,receiptStatus:'forecast',sameDayCompletionPlanned:true,targetEmergencyEligible:true,safetyBlocked:false,completionBasis:'anon',nightBasis:'anon',day:copy(row),slot:{...req.slot,date:row.date,owner:{rollId:third.rollId,standKey:k},preparedTarget:third.rollId,preparedOn:rw.expectedInboundDate}},dispatch:{...v,identity:id(old),status:'planned',date:'2027-06-05',cycleId:'second-cycle-'+k,dispatchCapacityConfirmed:true,vendorAcceptanceConfirmed:true},deadline:{...v,oldIdentity:id(old),targetIdentity:master.identity,leadDays:20,leadBasis:'anonymous standard',needBasis:'anonymous following need',inboundRequiredBy:'2027-06-25',nextExchangeDeadline:'2027-06-20'}});
 }
 return {x,s,plans};
}
function selfTest(api){
 const {x,s,plans}=fixture(api),before=JSON.stringify({x,s,plans}),run=(p=plans,z=s)=>previewSecondSingleHandover(x,z,p,api),r=run(),mut=(fn)=>{const q=copy(plans);fn(q.find(a=>a.stand==='2'));return run(q);};
 const late=mut(q=>q.returnMaster.expectedInboundDate='2027-06-02'),wrong=mut(q=>q.returnMaster.generation='g1'),unsafe=mut(q=>q.workshop.safetyBlocked=true),badFit=mut(q=>q.fit.newIdentity='wrong'),wrongMm=mut(q=>q.returnMaster.diameterMm=412),missing=mut(q=>delete q.exitDiameter),duplicate=mut(q=>q.dispatch.cycleId='cycle-2'),tooLate=mut(q=>q.dispatch.date='2027-06-06'),forged=mut(q=>q.returnMaster.actualReceipt=true);
 const h=(o,k='2')=>o.held.some(q=>q.stand===k&&q.oldReserveRetained===true),own=(z,status)=>z.roles.find(q=>q.status===status);
 return {tests:[
 ['four second exchanges, 11200t at allocated stop not deadline',r.exchanges.length===4&&r.exchanges.every(q=>q.usedTons===11200&&q.date<q.priorRework.expectedInboundDate)],
 ['A/B/C exchange maintains old assembled emergency reserve',r.exchanges.every(q=>q.roles.length===3&&own(q,'online').rollId.endsWith('-2')&&own(q,'used-standby').rollId.endsWith('-1')&&own(q,'used-standby').chockAssembled&&own(q,'used-standby').emergencyEligible&&!own(q,'rework-in-progress')?.emergencyEligible)],
 ['four conditional returns and same-day workshop handover',r.handovers.length===4&&r.handovers.every(q=>q.date==='2027-05-31'&&q.returnChain.currentMm===413&&q.returnChain.steps[0].beforeMm===420&&q.returnChain.steps[0].expectedInboundDate==='2027-05-30'&&!q.actualReceipt&&!q.actualCompletion&&q.workDate===null)],
 ['three rolls remain, new generation spare, old B ready',r.handovers.every(q=>q.roles.length===3&&new Set(q.roles.map(z=>z.rollId)).size===3&&own(q,'new-standby').rollId.endsWith('-0')&&own(q,'new-standby').generation==='g2'&&own(q,'new-standby').emergencyEligible&&!own(q,'rework-ready').chockAssembled)],
 ['second dispositions derive diameter and 20 calendar days',r.dispositions.length===4&&r.dispositions.every(q=>q.rework?.dispatchDate==='2027-06-05'&&q.rework.expectedInboundDate==='2027-06-25'&&q.rework.forecastDiameterMm===413&&q.rework.actualInboundDate===null)],
 ['same deadline instructions without work time reservation',r.instructions.length===4&&r.instructions.every(q=>q.assemblyDeadline==='2027-05-31'&&q.workDate===null)&&r.demand.calendar.length===15&&r.demand.calendar.every(q=>q.area==='rolling')],
 ['late return or wrong generation retains used reserve',h(late)&&h(wrong)],
 ['unsafe or forged actual retains used reserve',h(unsafe)&&h(forged)],
 ['wrong diameter or missing exit diameter retains reserve',h(wrongMm)&&h(missing)],
 ['duplicate rework cycle or dispatch after deadline retains reserve',h(duplicate)&&h(tooLate)],
 ['incompatible replacement cannot exchange',!badFit.exchanges.some(q=>q.stand==='2')&&badFit.held.some(q=>q.stand==='2'&&q.requiredExchange)],
 ['all preview no mutation, no actual write, no full claim',JSON.stringify({x,s,plans})===before&&r.held.length===0&&!r.physicalExchangeComplete&&!r.continuationReady&&!r.periodComplete&&!r.operationAuthorized&&!r.writeAllowed]
 ],result:r};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
