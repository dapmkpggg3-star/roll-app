'use strict';
// Anonymous asymmetric return/assembly stage regression. Forecast only, not a full recurrence.
const {fixture}=require('./test-third-workshop-integration.cjs');
const {previewReturnHandover}=require('./return-handover-stage.cjs');
function selfTest(api){
 function make(){
  const x=fixture(api),plan=x.thirdWorkshop,roles=[],dispositions=[],priorCycles=[];
  for(const k of ['8','9']){
   const m=plan.returnMasters.find(z=>z.standKey===k),o=plan.workshopOptions.find(z=>z.stand===k);
   const [,oldRoll,oldGen]=JSON.parse(o.oldIdentity),[,targetRoll,targetGen]=JSON.parse(m.oldIdentity);
   roles.push({stand:k,rollId:oldRoll,generation:oldGen,status:'used-standby',chockAssembled:true,emergencyEligible:true,diameterMm:420},{stand:k,rollId:'anon-online-'+k,generation:'g1',status:'online',chockAssembled:true,emergencyEligible:true,diameterMm:420},{stand:k,rollId:targetRoll,generation:targetGen,status:'rework',chockAssembled:false,emergencyEligible:false,diameterMm:420});
   m.caliberLedger.totalCalibers=8;
   m.caliberLedger.calibers=Array.from({length:8},(_,i)=>({...m.caliberLedger.calibers[0],id:String(i+1),state:i?'unused':'active',tons:0}));
   dispositions.push({stand:k,status:'conditional-rework',identity:m.oldIdentity,rework:{receiptConfirmed:false,cycleId:m.cycleId,expectedInboundDate:m.expectedInboundDate,forecastDiameterMm:m.diameterMm}});
   priorCycles.push(m.cycleId);
  }
  return {x,plan,stage:{roles,event:{date:'2027-07-05',endMinute:720},group:{stands:['8','9'],size:'D10'},busy:[],priorCycles,dispositions}};
 }
 const tests=[];
 for(const k of ['8','9'])for(const mode of ['late','incomplete','broken','blocked','missing']){
  const {x,plan,stage}=make();
  if(mode==='late'){
   plan.returnMasters.find(m=>m.standKey===k).expectedInboundDate='2027-07-08';
   stage.dispositions.find(d=>d.stand===k).rework.expectedInboundDate='2027-07-08';
  }else if(mode==='broken')stage.roles.find(r=>r.stand===k&&r.status==='used-standby').condition='broken';
  else if(mode==='missing')plan.workshopOptions=plan.workshopOptions.filter(o=>o.stand!==k);
  else{
   const o=plan.workshopOptions.find(o=>o.stand===k);
   if(mode==='incomplete')o.sameDayCompletionPlanned=false;else o.safetyBlocked=true;
  }
  const before=JSON.stringify([x,plan,stage]),r=previewReturnHandover(x,stage,plan,api),healthy=k==='8'?'9':'8';
  const h=r.held.find(z=>z.stand===k),old=r.roles.find(z=>z.stand===k&&z.status==='used-standby');
  tests.push([k+' '+mode,!!(h&&h.oldReserveRetained===(mode!=='broken')&&h.oldPhysicalRetained===true&&old?.chockAssembled===true&&r.handovers.length===1&&r.handovers[0].stand===healthy&&r.dispositions.length===1&&r.dispositions[0].stand===healthy&&r.dispositions[0].rework&&!r.readyForNextRotation&&!r.actualAssembly&&!r.actualReceipt&&!r.operationAuthorized&&!r.writeAllowed&&JSON.stringify([x,plan,stage])===before)]);
 }
 return tests;
}
module.exports={selfTest};
if(require.main===module){
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});
 vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);
 const tests=selfTest(api);
 for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);
 if(tests.some(t=>!t[1]))process.exitCode=1;
}
