'use strict';
// Anonymous return-handover stage boundary tests, real ledger and calendar API.
// Does not substitute a completed full-horizon replay.
const {fixture}=require('./test-third-workshop-integration.cjs');
const {previewReturnHandover}=require('./return-handover-stage.cjs');
const {inspectUpperLedger,deriveUpperGroup}=require('./caliber-lifetime-policy.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function selfTest(api){
 const x=fixture(api),plan=x.thirdWorkshop,roles=[],dispositions=[],priorCycles=[],tests=[];
 for(const k of ['8','9']){
  const m=plan.returnMasters.find(z=>z.standKey===k),o=plan.workshopOptions.find(z=>z.stand===k);
  const [,oldRoll,oldGen]=JSON.parse(o.oldIdentity),[,targetRoll,targetGen]=JSON.parse(m.oldIdentity);
  roles.push({stand:k,rollId:oldRoll,generation:oldGen,status:'used-standby',chockAssembled:true,emergencyEligible:true},{stand:k,rollId:'anon-online-'+k,generation:'g1',status:'online',chockAssembled:true,emergencyEligible:true},{stand:k,rollId:targetRoll,generation:targetGen,status:'rework',chockAssembled:false,emergencyEligible:false});
  m.caliberLedger.totalCalibers=8;m.caliberLedger.calibers=Array.from({length:8},(_,i)=>({...m.caliberLedger.calibers[0],id:String(i+1),state:i?'unused':'active',tons:0}));
  dispositions.push({stand:k,status:'conditional-rework',identity:m.oldIdentity,rework:{receiptConfirmed:false,cycleId:m.cycleId,expectedInboundDate:m.expectedInboundDate,forecastDiameterMm:m.diameterMm}});
  priorCycles.push(m.cycleId);
  const a=inspectUpperLedger(x,m,'D10',api);
  tests.push([k+' eight grooves 42120t individually',a.status==='verified-ledger'&&a.totalCalibers===8&&a.nominalRollTons===42120&&a.remainingNormalTons===42120]);
  const u=copy(m);u.caliberLedger.calibers[0].tons=1000;u.openingUsedTons=1000;u.caliberLedger.calibers[1].state='used';u.caliberLedger.calibers[1].tons=2000;u.caliberLedger.calibers[2].state='unavailable';
  const z=inspectUpperLedger(x,u,'D10',api);
  tests.push([k+' used groove residual excluded and unavailable groove removed',z.usableCount===7&&z.nominalRollTons===36855&&z.remainingNormalTons===30590&&z.usedResidualExcludedTons===3265]);
 }
 const stage={roles,event:{date:'2027-07-05',endMinute:720},group:{stands:['8','9'],size:'D10'},busy:[],priorCycles,dispositions};
 const before=JSON.stringify([x,stage,plan]);
 for(const mode of ['late','incomplete','blocked','missing']){
  const q=copy(plan),st=copy(stage);
  if(mode==='late')for(const m of q.returnMasters){m.expectedInboundDate='2027-07-08';st.dispositions.find(d=>d.stand===m.standKey).rework.expectedInboundDate=m.expectedInboundDate;}
  if(mode==='incomplete')q.workshopOptions.forEach(o=>o.sameDayCompletionPlanned=false);
  if(mode==='blocked')q.workshopOptions.forEach(o=>o.safetyBlocked=true);
  if(mode==='missing')q.workshopOptions=[];
  const r=previewReturnHandover(x,st,q,api);
  tests.push([mode+' reaches post-return hold with two forecast returns',r.returns.length===2&&r.returns.every(z=>z.actualReceipt===false&&z.emergencyEligible===false)&&r.held.length===2&&r.held.every(h=>h.reason.includes('現物見込み後')&&h.oldReserveRetained===true)]);
  tests.push([mode+' retains both old assembled reserves, no future assembly or next rotation',JSON.stringify(r.roles)===JSON.stringify(roles)&&r.handovers.length===0&&r.allocations.length===0&&r.dispositions.length===0&&!r.readyForNextRotation&&!r.actualAssembly&&!r.operationAuthorized&&!r.writeAllowed]);
 }
 const group={stands:['8','9'],size:'D10',members:plan.returnMasters};
 const g=deriveUpperGroup(x,group,api);
 tests.push(['Eight groove pair retains per-stand capacities not summed',g.status==='derived'&&g.workType==='caliberChange'&&g.ledgers.length===2&&g.ledgers.every(l=>l.nominalRollTons===42120)]);
 tests.push(['Fixture inputs unchanged',JSON.stringify([x,stage,plan])===before]);
 return tests;
}
module.exports={selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const t=selfTest(api);for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
