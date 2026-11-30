'use strict';
const {fixture:base}=require('./test-pc-downstream-workshop-deadline.cjs');
const {previewDownstreamReturnFit}=require('./pc-downstream-return-fit.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const {x,prior,p,s,w}=base(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous return'},r=w.members[0].receipt;
 // Explicit fictional return layout, not copied implicitly by the production code.
 const g=(number,column,size,centerMm)=>({number,column,size,centerMm,grades:['SD295'],basis:'anon',datumId:'common',positionVerified:true,positionBasis:'anon'});
 const master={...v,stand:'17',rollId:'R17-0',generation:'g2',confirmed:true,totalCalibers:8,calibers:[g(1,'西','D10',100),g(2,'西','D10',120),g(3,'西','D13',130),g(4,'西','D13',140),g(5,'東','D10',400),g(6,'東','D10',420),g(7,'東','D13',430),g(8,'東','D13',440)],pairs:[{west:1,east:5,size:'D10',grades:['SD295'],confirmed:true,basis:'anon'},{west:2,east:6,size:'D10',grades:['SD295'],confirmed:true,basis:'anon'}]};
 const q={...v,anonymousOnly:true,stand:'17',cycleId:r.cycleId,oldIdentity:r.oldIdentity,newIdentity:r.newIdentity,diameterMm:r.diameterMm,receiptDate:r.expectedInboundDate,actualReceipt:false,master,usageRows:master.calibers.map(c=>({...v,stand:'17',rollId:master.rollId,generation:master.generation,number:c.number,runs:0,available:true})),selection:{...copy(p.selection),17:[1,5]}};
 // Historical generation is separately retained even when incomplete for future reuse.
 prior.endingUsage.push({...v,stand:'17',rollId:'R17-0',generation:'g1',number:1,runs:6,available:true});
 return {x,prior,p,s,w,q};
}
function selfTest(api){
 const {x,prior,p,s,w,q}=fixture(api),before=JSON.stringify({x,prior,p,s,w,q}),run=(a=x,b=prior,c=p,d=s,e=w,f=q)=>previewDownstreamReturnFit(a,b,c,d,e,f,api),r=run(),mut=f=>{const z=copy({x,prior,p,s,w,q});f(z);return run(z.x,z.prior,z.p,z.s,z.w,z.q);};
 const missing=mut(z=>z.q.usageRows.pop()),nonzero=mut(z=>z.q.usageRows[0].runs=1),wrong=mut(z=>z.q.cycleId='wrong'),wrongDiameter=mut(z=>z.q.diameterMm=414),off=mut(z=>z.q.master.calibers[4].centerMm=441),edge=mut(z=>z.q.master.calibers[4].centerMm=440),duplicate=mut(z=>z.x.pathline.masterRows.push(copy(z.q.master))),badGrade=mut(z=>z.q.master.calibers[4].grades=['SD345']),noPos=mut(z=>delete z.q.master.calibers[7].positionBasis),noWork=mut(z=>z.w.workshopDays=[]),other=mut(z=>z.q.selection['14']=[2]);
 const h=r.conditionalHandover,u=r.conditionalUsage||[];
 return [
 ['exact return cycle and new generation, eight explicit grooves',r.conditionalReturn?.newIdentity===q.newIdentity&&r.conditionalReturn.totalCalibers===8&&r.conditionalReturn.diameterMm===413],
 ['all eight new rows zero, old generation history unchanged',u.filter(z=>z.rollId==='R17-0'&&z.generation==='g2').length===8&&u.filter(z=>z.rollId==='R17-0'&&z.generation==='g2').every(z=>z.runs===0)&&u.find(z=>z.rollId==='R17-0'&&z.generation==='g1').runs===6],
 ['conditional 3 roles and one fitted assembled reserve',h?.projectedRoles.length===3&&h.emergencyCount===1&&h.projectedRoles.some(z=>z.rollId==='R17-0'&&z.generation==='g2'&&z.status==='new-standby')&&h.projectedRoles.some(z=>z.rollId==='R17-1'&&z.status==='disposition-review'&&!z.chockAssembled)],
 ['old assembly preserved in unaccepted roles',r.roles.some(z=>z.rollId==='R17-1'&&z.status==='used-standby'&&z.chockAssembled)&&r.oldReserveRetained],
 ['east 40 inclusive, 41 rejected',!!edge.conditionalHandover&&!off.conditionalHandover],
 ['missing/nonzero ledger, unknown position, existing generation held',[missing,nonzero,noPos,duplicate].every(z=>!z.conditionalHandover&&z.oldReserveRetained)],
 ['wrong cycle or diameter and dedicated grade mismatch held',[wrong,wrongDiameter,badGrade].every(z=>!z.conditionalHandover)],
 ['missing same-day option or nonexchange change held',!noWork.conditionalHandover&&!other.conditionalHandover],
 ['deadline only, no actual receipt/assembly/permission',h?.workDate===null&&h.completionDeadline==='2027-04-26'&&!r.actualReceipt&&!r.actualAssembly&&!r.continuationReady&&!r.operationAuthorized&&!r.writeAllowed],
 ['input immutable',JSON.stringify({x,prior,p,s,w,q})===before]
 ];
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const tests=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
