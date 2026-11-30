'use strict';
const {fixture:base}=require('./test-pc-downstream-physical-stop.cjs');
const {previewDownstreamWorkshopDeadline}=require('./pc-downstream-workshop-deadline.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
function fixture(api){
 const {x,prior,p,s}=base(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous deadline'};
 const m=prior.first.checkpoint.groups[0].members[0],target=m.roles.find(z=>z.status==='rework-ready'),old=m.roles.find(z=>z.status==='online'),newIdentity=JSON.stringify(['17',target.rollId,'g2']);
 m.disposition={identity:id(target),rework:{cycleId:'old-cycle',expectedInboundDate:'2027-04-23',forecastDiameterMm:413,receiptConfirmed:false}};
 const w={...v,anonymousOnly:true,members:[{...v,stand:'17',oldIdentity:id(old),targetIdentity:id(target),dispositionKind:'rework',inboundRequiredBy:'2027-07-15',nextExchangeDeadline:'2027-05-10',needBasis:'anonymous explicitly supplied future needs',receipt:{...v,kind:'forecast',actualReceipt:false,cycleId:'old-cycle',oldIdentity:id(target),newIdentity,generation:'g2',expectedInboundDate:'2027-04-23',diameterMm:413}}],workshopDays:[{...v,date:'2027-04-26',workshopWorking:true,dateRowVerified:true,sameDayHandover:true,safetyConfirmed:true,oldIdentity:id(old),targetIdentity:newIdentity,targetEmergencyFitConfirmed:true,beforeResumeConfirmed:true}]};
 return {x,prior,p,s,w};
}
function selfTest(api){
 const {x,prior,p,s,w}=fixture(api),before=JSON.stringify({x,prior,p,s,w}),run=(a=x,b=prior,c=p,d=s,e=w)=>previewDownstreamWorkshopDeadline(a,b,c,d,e,api),r=run(),mut=f=>{const a=copy(x),b=copy(prior),c=copy(p),d=copy(s),e=copy(w);f(a,b,c,d,e);return run(a,b,c,d,e);},row=r.instructions[0];
 const late=mut((a,b,c,d,e)=>{b.first.checkpoint.groups[0].members[0].disposition.rework.expectedInboundDate='2027-06-01';e.members[0].receipt.expectedInboundDate='2027-06-01';});
 const noBefore=mut((a,b,c,d,e)=>delete e.workshopDays[0].beforeResumeConfirmed);
 const wrong=mut((a,b,c,d,e)=>e.members[0].receipt.cycleId='wrong');
 const override=mut((a,b,c,d,e)=>e.members[0].leadOverride={snapshotId:a.snapshotId,sourceRevision:a.sourceRevision,basis:'anonymous',stand:'17',days:70});
 const buffer=mut((a,b,c,d,e)=>e.workshopBufferSettings={snapshotId:a.snapshotId,sourceRevision:a.sourceRevision,basis:'anonymous',unit:'calendar-days',byStand:{17:10}});
 const missing=mut((a,b,c,d,e)=>e.members[0].inboundRequiredBy=null);
 const badFit=mut((a,b,c,d,e)=>e.workshopDays[0].targetEmergencyFitConfirmed=false);
 return [
 ['actual 60-day lead and provisional 5-day buffer',row.leadDays===60&&row.preDispatchDays===5&&row.dispatchDeadline==='2027-05-16'&&row.normalAssemblyDeadline==='2027-05-10'],
 ['reserve risk tightens deadline before resume',row.assemblyDeadline==='2027-04-26'&&row.reserveRisk==='current-size-normal-capacity-zero'&&row.status==='conditional-mitigation-deadline'],
 ['no fixed work date or staffing reservation',row.workDate===null&&r.workshopReservations.length===0],
 ['late return fails but keeps required deadline',late.instructions[0].status==='held'&&late.instructions[0].assemblyDeadline==='2027-04-26'&&late.instructions[0].oldReserveRetained],
 ['same-day prior to resume evidence required',noBefore.instructions[0].status==='held'],
 ['wrong return cycle or target fit held',wrong.instructions[0].status==='held'&&badFit.instructions[0].status==='held'],
 ['individual lead override changes backward date',override.instructions[0].dispatchDeadline==='2027-05-06'],
 ['individual buffer override changes normal deadline',buffer.instructions[0].preDispatchDays===10&&buffer.instructions[0].normalAssemblyDeadline==='2027-05-06'],
 ['missing next need evidence held',missing.instructions[0].status==='held'],
 ['no actual receipt, handover, operation or accepted calendar change',!r.actualReceipt&&!r.actualHandover&&!r.continuationReady&&!r.operationAuthorized&&!r.writeAllowed&&JSON.stringify(r.calendar)===JSON.stringify(prior.calendar)],
 ['input unchanged',JSON.stringify({x,prior,p,s,w})===before]
 ];
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const tests=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
