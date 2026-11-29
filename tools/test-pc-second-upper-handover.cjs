'use strict';
const {fixture:previous}=require('./test-pc-second-upper-repeat.cjs');
const {previewSecondUpperRepeat}=require('./pc-second-upper-repeat.cjs');
const {previewSecondUpperHandover}=require('./pc-second-upper-handover.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
function fixture(api){
 const {x,s,p}=previous(api),r=previewSecondUpperRepeat(x,s,p,api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous second upper workshop'},plans=[];
 s.workshopDays=[];
 for(const z of r.rolls){
  let date=api.addDays(z.date,1);
  while([0,6].includes(new Date(date+'T00:00:00Z').getUTCDay()))date=api.addDays(date,1);
  const dispatchDate=api.addDays(date,5),lead=api.provisionalReworkCalendarDays(z.stands[0]),inbound=api.addDays(dispatchDate,lead),row={...x.workshopDays[0],...v,date,workshopWorking:true};
  s.workshopDays.push(row);
  const q={...v,stands:z.stands,exchangeDate:z.date,deadlineMode:true,members:[],returnMasters:[],workshopOptions:[],dispatchPlans:[],deadlineInputs:[]};
  for(const k of z.stands){
   const old=z.roles.find(a=>a.stand===k&&a.status==='used-standby'),target=z.roles.find(a=>a.stand===k&&a.status==='rework'),rw=z.priorReworks.find(a=>a.stand===k),original=p.pairs.find(a=>a.stands.join(',')===z.stands.join(',')).members.find(a=>a.stand===k),req=x.workshopOptions.find(a=>a.stand===k).request,u=copy(original.replacementUsage);
   u.rollId=target.rollId;u.generation='g2';u.identity=u.caliberLedger.identity=JSON.stringify([k,target.rollId,'g2']);
   const master={...u,...v,standKey:k,status:'forecast',actualReceipt:false,oldIdentity:id(target),cycleId:rw.cycleId,expectedInboundDate:rw.expectedInboundDate,diameterMm:413};
   q.returnMasters.push(master);
   q.members.push({...v,stand:k,onlineIdentity:id(old),diameter:copy(original.diameter),diameterHistory:copy(original.diameterHistory)});
   q.workshopOptions.push({...v,stand:k,oldIdentity:id(old),targetIdentity:master.identity,cycleId:rw.cycleId,receiptStatus:'forecast',sameDayCompletionPlanned:true,targetEmergencyEligible:true,safetyBlocked:false,completionBasis:'anonymous',nightBasis:'anonymous',day:copy(row),slot:{...req.slot,date,owner:{rollId:target.rollId,standKey:k},preparedTarget:target.rollId,preparedOn:rw.expectedInboundDate}});
   q.dispatchPlans.push({...v,stand:k,identity:id(old),status:'planned',date:dispatchDate,cycleId:'second-upper-'+k,priorCycleIds:[],dispatchCapacityConfirmed:true,vendorAcceptanceConfirmed:true});
   q.deadlineInputs.push({...v,stand:k,oldIdentity:id(old),targetIdentity:master.identity,leadDays:lead,leadBasis:'anonymous LT',needBasis:'anonymous next replacement need',inboundRequiredBy:inbound,nextExchangeDeadline:api.addDays(inbound,10)});
  }
  plans.push(q);
 }
 return {x,s,p,plans};
}
function selfTest(api){
 const {x,s,p,plans}=fixture(api),before=JSON.stringify({x,s,p,plans}),run=(q=plans,y=s)=>previewSecondUpperHandover(x,y,p,q,api),r=run(),mut=fn=>{const q=copy(plans);fn(q.find(z=>z.stands[0]==='8'));return run(q);};
 const wrong=mut(q=>q.returnMasters[0].diameterMm=412),forged=mut(q=>q.returnMasters[0].actualReceipt=true),unsafe=mut(q=>q.workshopOptions[0].safetyBlocked=true),dup=mut(q=>q.dispatchPlans[0].cycleId=q.dispatchPlans[1].cycleId),late=mut(q=>q.returnMasters[0].expectedInboundDate='2028-01-01'),missing=mut(q=>q.returnMasters.shift()),used=mut(q=>q.returnMasters[0].caliberLedger.calibers[0].state='used'),deadline=mut(q=>q.deadlineInputs[0].inboundRequiredBy='2027-10-29');
 const retain=z=>z.stages.find(a=>a.stands[0]==='8')?.roles.some(a=>a.stand==='8'&&a.status==='used-standby'&&a.chockAssembled&&a.emergencyEligible)&&!z.handovers.some(a=>a.stand==='8');
 return {tests:[
 ['six second handovers from three previewed exchange events',r.allSixSecondWorkshopForecast&&r.handovers.length===6&&r.stages.every(z=>z.complete)],
 ['420 to 413 initial-return lineage and new generation',r.handovers.every(h=>h.returnChain.currentMm===413&&h.returnChain.steps[0].beforeMm===420&&JSON.parse(h.targetIdentity)[2]==='g2'&&!h.actualCompletion&&!h.receiptConfirmed)],
 ['six old reserves released only after same day conditional handover',r.stages.every(z=>z.roles.length===6&&z.stands.every(k=>{const own=z.roles.filter(a=>a.stand===k);return own.length===3&&new Set(own.map(a=>a.rollId)).size===3&&own.filter(a=>a.status==='online').length===1&&own.filter(a=>a.status==='new-standby'&&a.chockAssembled&&a.emergencyEligible&&a.generation==='g2').length===1&&own.some(a=>a.status==='rework-ready'&&!a.chockAssembled);}))],
 ['second dispositions six, LT20/30 and forecast cost month',r.dispositions.length===6&&r.dispositions.every(d=>d.rework.leadDays===(+d.stand<=9?20:30)&&d.rework.expectedInboundDate===api.addDays(d.rework.dispatchDate,d.rework.leadDays)&&d.rework.plannedReworkCostMonth===d.rework.expectedInboundDate.slice(0,7)&&d.rework.forecastDiameterMm===413&&!d.rework.receiptConfirmed)],
 ['same pair date and deadline accepted; no workshop time reservation',r.instructions.length===6&&r.instructions.every(d=>d.status==='conditional-deadline'&&d.workDate===null&&d.preDispatchDays===5)&&r.calendar.length===43&&r.calendar.every(z=>z.area==='rolling')&&r.stages.every(z=>new Set(r.handovers.filter(h=>z.stands.includes(h.stand)).map(h=>h.date)).size===1)],
 ['return diameter, false actual, delayed and missing master preserve used spare',retain(wrong)&&retain(forged)&&retain(late)&&retain(missing)],
 ['unsafe assembly, reused groove and impossible deadline preserve used spare',retain(unsafe)&&retain(used)&&retain(deadline)],
 ['duplicate second cycle preserves used spare',retain(dup)],
 ['no mutation or actual authority',JSON.stringify({x,s,p,plans})===before&&!r.actualReceipt&&!r.actualAssembly&&!r.continuationReady&&!r.periodComplete&&!r.writeAllowed&&!r.operationAuthorized]
 ],result:r};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
