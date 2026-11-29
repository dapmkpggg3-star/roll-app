'use strict';
const {fixture}=require('./test-third-workshop-integration.cjs');
const {previewReturnHandover}=require('./return-handover-stage.cjs');
function selfTest(api){
 function make(){
  const x=fixture(api),plan=x.thirdWorkshop,roles=[],dispositions=[],priorCycles=[];
  plan.deadlineMode=true;plan.deadlineInputs=[];
  for(const k of ['8','9']){
   const m=plan.returnMasters.find(z=>z.standKey===k),o=plan.workshopOptions.find(z=>z.stand===k);
   const [,oldRoll,oldGen]=JSON.parse(o.oldIdentity),[,targetRoll,targetGen]=JSON.parse(m.oldIdentity);
   roles.push({stand:k,rollId:oldRoll,generation:oldGen,status:'used-standby',chockAssembled:true,emergencyEligible:true,diameterMm:420},{stand:k,rollId:'anon-online-'+k,generation:'g1',status:'online',chockAssembled:true,emergencyEligible:true,diameterMm:420},{stand:k,rollId:targetRoll,generation:targetGen,status:'rework',chockAssembled:false,emergencyEligible:false,diameterMm:420});
   m.caliberLedger.totalCalibers=8;
   m.caliberLedger.calibers=Array.from({length:8},(_,i)=>({...m.caliberLedger.calibers[0],id:String(i+1),state:i?'unused':'active',tons:0}));
   dispositions.push({stand:k,status:'conditional-rework',identity:m.oldIdentity,rework:{receiptConfirmed:false,cycleId:m.cycleId,expectedInboundDate:m.expectedInboundDate,forecastDiameterMm:m.diameterMm}});
   priorCycles.push(m.cycleId);
   plan.deadlineInputs.push({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anon',stand:k,oldIdentity:o.oldIdentity,targetIdentity:m.identity,inboundRequiredBy:'2027-08-04',nextExchangeDeadline:'2027-07-20',leadDays:20,leadBasis:'anon',needBasis:'anon'});
  }
  return {x,plan,stage:{roles,event:{date:'2027-07-05',endMinute:720},group:{stands:['8','9'],size:'D10'},busy:[],priorCycles,dispositions}};
 }
 const run=fn=>{const a=make();fn?.(a);const before=JSON.stringify(a),r=previewReturnHandover(a.x,a.stage,a.plan,api);return {r,unchanged:JSON.stringify(a)===before};};
 const cfg=(x,n,byStand={})=>({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anon setting',unit:'calendar-days',defaultDays:n,byStand});
 const base=run(),same=run(({x,plan})=>{const a=plan.workshopOptions[0],b=plan.workshopOptions[1];b.slot.date=a.slot.date;b.day.date=a.day.date;});
 const mixed=run(({x})=>{x.workshopBufferSettings=cfg(x,5,{'9':9});});
 const override=run(({x,plan})=>{x.workshopBufferSettings=cfg(x,9);Object.assign(plan.deadlineInputs[1],{preDispatchDays:5,bufferBasis:'explicit'});});
 const bad=run(({x})=>{x.workshopBufferSettings={...cfg(x,5),sourceRevision:'old'};});
 const incomplete=run(({plan})=>{plan.deadlineInputs[0].preDispatchDays=5;});
 const early=run(({plan})=>{plan.dispatchPlans[1].date='2027-07-11';});
 const all=[base,same,mixed,override,bad,incomplete,early],instr=(r,k)=>r.workshopInstructions.find(i=>i.stand===k),old=(r,k)=>r.roles.find(t=>t.stand===k&&t.status==='used-standby');
 return [
 ['default five days both later members',base.r.readyForNextRotation===true&&base.r.workshopInstructions.every(i=>i.preDispatchDays===5&&i.assemblyDeadline==='2027-07-10'&&i.dispatchDeadline==='2027-07-15')],
 ['same-day workshop not exclusive',same.r.readyForNextRotation===true&&same.r.handovers[0].date===same.r.handovers[1].date],
 ['stand override holds later candidate',mixed.r.handovers.length===1&&mixed.r.handovers[0].stand==='8'&&instr(mixed.r,'9')?.preDispatchDays===9&&instr(mixed.r,'9')?.assemblyDeadline==='2027-07-06'&&!mixed.r.readyForNextRotation],
 ['held side retains usable old reserve',old(mixed.r,'9')?.emergencyEligible===true&&old(mixed.r,'9')?.chockAssembled===true],
 ['explicit demand overrides common value',override.r.readyForNextRotation===true&&instr(override.r,'9')?.bufferSource==='explicit-demand'],
 ['stale settings hold both',bad.r.handovers.length===0&&bad.r.held.length===2],
 ['incomplete explicit setting holds only affected side',incomplete.r.handovers.length===1&&incomplete.r.handovers[0].stand==='9'&&!incomplete.r.readyForNextRotation],
 ['earlier dispatch candidate still respects buffer',early.r.handovers.length===1&&early.r.handovers[0].stand==='8'&&!early.r.readyForNextRotation],
 ['all retain three physical sets per stand',all.every(({r})=>r.roles.length===6&&['8','9'].every(k=>new Set(r.roles.filter(t=>t.stand===k).map(t=>t.rollId)).size===3))],
 ['no actual completion or authority',all.every(({r})=>!r.actualReceipt&&!r.actualAssembly&&!r.operationAuthorized&&!r.writeAllowed&&r.forecastOnly)],
 ['inputs unchanged',all.every(a=>a.unchanged)]
 ];
}
module.exports={selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const t=selfTest(api);for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
