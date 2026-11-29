'use strict';
const {fixture:initial}=require('./test-pc-shared-all16-real.cjs');
const {previewFirstSharedCheckpoint}=require('./pc-shared-first-checkpoint.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const x=initial(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous deadline'};
 x.workshopDeadlineMode=true;
 const row={...x.workshopDays[0],date:'2027-04-13'};
 x.workshopDays=[row];
 for(const w of x.workshopOptions){w.request.day={...row};Object.assign(w.request.slot,{date:row.date,startHour:8,endHour:16});}
 x.workshopDeadlineInputs=x.workshopOptions.map(w=>({...v,demandId:w.demandId,stand:w.stand,oldIdentity:w.request.oldIdentity,targetIdentity:w.request.targetIdentity,leadDays:api.provisionalReworkCalendarDays(w.stand),inboundRequiredBy:api.addDays('2027-05-10',api.provisionalReworkCalendarDays(w.stand)),nextExchangeDeadline:w.stand==='12'?'2027-05-05':'2027-05-20',leadBasis:'anonymous standard',needBasis:'anonymous need'}));
 return x;
}
function selfTest(api){
 const x=fixture(api),before=JSON.stringify(x),run=q=>previewFirstSharedCheckpoint(q,api),r=run(x),f=r.first.first,c=r.checkpoint;
 const legacy=copy(x);legacy.workshopDeadlineMode=false;const l=run(legacy);
 const unsafe=copy(x);unsafe.workshopOptions.find(w=>w.stand==='8').request.safetyBlocked=true;const s=run(unsafe);
 const missing=copy(x);missing.workshopDeadlineInputs=missing.workshopDeadlineInputs.filter(w=>w.stand!=='9');const m=run(missing);
 const bad=copy(x);bad.workshopDeadlineInputs.find(w=>w.stand==='6').sourceRevision='other';const b=run(bad);
 return [
 ['all sixteen deadline instructions and checkpoint',r.handoffCaptured&&f.workshopInstructions.length===16&&f.workshopInstructions.every(w=>w.status==='conditional-deadline'&&w.assemblyDeadline==='2027-05-05')],
 ['all same day internal candidates accepted, no fixed work order',f.allocations.length===16&&f.allocations.every(w=>w.status==='conditional-assembly'&&w.date==='2027-04-13'&&!w.actualCompletion)&&f.workshopInstructions.every(w=>w.workDate===null&&!w.actualCompletion)],
 ['no workshop time reservations in deadline checkpoint',c?.calendar.length===11&&c.calendar.every(w=>w.area==='rolling')],
 ['all five pairs and singles preserve physical three sets',f.projectedRoles.length===48&&Array.from({length:16},(_,i)=>String(i+2)).every(k=>{const a=f.projectedRoles.filter(q=>q.stand===k);return a.length===3&&a.filter(q=>q.status==='online').length===1&&a.filter(q=>q.status!=='online'&&q.chockAssembled&&q.emergencyEligible).length===1;})],
 ['15 rework and one retirement, no retirement dispatch',f.dispositions.filter(w=>w.rework).length===15&&f.dispositions.find(w=>w.stand==='12')?.kind==='successor-needed'&&f.workshopInstructions.find(w=>w.stand==='12')?.dispatchDeadline===null],
 ['legacy collision still held',!l.handoffCaptured&&l.held.some(w=>w.oldReserveRetained)],
 ['unsafe #8 retains used reserve, no checkpoint',!s.handoffCaptured&&s.held.some(w=>w.stand==='8'&&w.oldReserveRetained)&&s.first.first.projectedRoles.some(w=>w.stand==='8'&&w.status==='used-standby'&&w.chockAssembled&&w.emergencyEligible)],
 ['missing #9 deadline holds',!m.handoffCaptured&&m.held.some(w=>w.stand==='9'&&w.oldReserveRetained)],
 ['wrong version #6 deadline holds',!b.handoffCaptured&&b.held.some(w=>w.stand==='6'&&w.oldReserveRetained)],
 ['forecast only, no mutation, no full period claim',JSON.stringify(x)===before&&!r.continuationReady&&!r.periodComplete&&!r.writeAllowed&&!r.operationAuthorized&&c?.actualCompletion===false]
 ];
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const tests=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
