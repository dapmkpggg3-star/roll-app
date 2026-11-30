'use strict';
const {previewDownstreamReserveCandidate}=require('./pc-downstream-reserve-candidate.cjs');
const {previewDownstreamPhysicalDemand}=require('./pc-downstream-physical-demand.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
function fixture(api){
 const v={snapshotId:'fixture',sourceRevision:'rev',basis:'anonymous'},ks=['12','13','14','15','16','17'];
 const path={...v,anonymousOnly:true,size:'D10',grade:'SD295',onlineRows:[],masterRows:[],usageRows:[],selection:{12:[1],13:[1],14:[1],15:[1],16:[1,5],17:[1,5]},link1213Evidence:[]};
 const g=(number,column,size,centerMm)=>({number,column,size,centerMm,grades:['SD295'],basis:'anon',datumId:'common',positionVerified:true,positionBasis:'anon'});
 const pair=(west,east)=>({west,east,size:'D10',grades:['SD295'],confirmed:true,basis:'anon'});
 const role=(stand,i,status)=>({...v,stand,rollId:'R'+stand+'-'+i,generation:'g1',status,diameterMm:420,chockAssembled:status!=='rework-ready',emergencyEligible:status!=='rework-ready',normalEligible:status==='new-standby'});
 for(const k of ks){
  const old=role(k,1,'online');path.onlineRows.push(old);
  const common=[g(1,'西','D10',100),g(2,'西','D10',120),g(3,'西','D13',130),g(4,'西','D13',140),g(5,'東','D10',400),g(6,'東','D10',420),g(7,'東','D13',430),g(8,'東','D13',440)];
  const calibers=k==='12'?[g(1,'西','D10',110),g(2,'西','D13',130),g(3,'西','D13',140),g(4,'東','D10',410),g(5,'東','D13',430),g(6,'東','D13',440)]:common;
  const add=(r,cs,ps)=>{path.masterRows.push({...v,stand:k,rollId:r.rollId,generation:r.generation,totalCalibers:cs.length,calibers:cs,pairs:ps,confirmed:true});path.usageRows.push(...cs.map(c=>({...v,stand:k,rollId:r.rollId,generation:r.generation,number:c.number,runs:r.rollId==='R17-1'&&c.size==='D10'?api.monthlyUsageThreshold(k,'D10').runs:0,available:true})));};
  add(old,calibers,['16','17'].includes(k)?[pair(1,5),pair(2,6)]:[]);
  if(k==='17')add(role(k,2,'new-standby'),[g(1,'西','D10',100),g(2,'西','D13',130),g(3,'西','D13',140),g(4,'東','D10',400),g(5,'東','D13',430),g(6,'東','D13',440)],[pair(1,4)]);
 }
 for(const [a,b] of [[1,[1,2]],[4,[5,6]]])path.link1213Evidence.push({...v,confirmed:true,size:'D10',grade:'SD295',fromIdentity:JSON.stringify(['12','R12-1','g1',a]),toIdentities:b.map(n=>JSON.stringify(['13','R13-1','g1',n]))});
 const old=path.onlineRows.find(r=>r.stand==='17'),spare=role('17',2,'new-standby'),third=role('17',0,'rework-ready'),date='2027-04-26';
 const checkpoint={...v,endingOnline:copy(path.onlineRows),groups:[{stands:['17'],members:[{stand:'17',roles:[old,spare,third],workshop:{date:'2027-04-23'}}]}]};
 const prior={first:{checkpoint},endingSize:'D10',endingGrade:'SD295',endingUsage:copy(path.usageRows.filter(z=>z.rollId!=='R17-2')),endingSelection:copy(path.selection),physicalDemand:previewDownstreamPhysicalDemand(path,api,date),forecastOnly:true,writeAllowed:false,operationAuthorized:false};
 const x={...v,anonymousOnly:true,pathline:path};
 const p={...v,stands:['17'],needByProductionDate:date,readyByDate:'2027-04-25',selection:{...copy(path.selection),17:[1,4]},members:[{...v,stand:'17',onlineIdentity:id(old),replacementIdentity:id(spare),assemblyReadyDate:'2027-04-23',compatibility:{...v,status:'compatible',onlineIdentity:id(old),replacementIdentity:id(spare),size:'D10',grade:'SD295',replacementDiameter:420}}]};
 return {x,prior,p};
}
function selfTest(api){
 const {x,prior,p}=fixture(api),before=JSON.stringify({x,prior,p}),run=(a=x,b=prior,c=p)=>previewDownstreamReserveCandidate(a,b,c,api),r=run(),mut=f=>{const a=copy(x),b=copy(prior),c=copy(p);f(a,b,c);return run(a,b,c);};
 const pos=mut(a=>a.pathline.masterRows.find(z=>z.rollId==='R17-2').calibers.find(z=>z.number===4).centerMm+=41);
 const edge=mut(a=>a.pathline.masterRows.find(z=>z.rollId==='R17-2').calibers.find(z=>z.number===4).centerMm+=40);
 const noMaster=mut(a=>a.pathline.masterRows=a.pathline.masterRows.filter(z=>z.rollId!=='R17-2'));
 const noAssembly=mut((a,b)=>b.first.checkpoint.groups[0].members[0].roles.find(z=>z.status==='new-standby').chockAssembled=false);
 const late=mut((a,b,c)=>c.readyByDate='2027-04-22');
 const wrong=mut((a,b,c)=>c.members[0].compatibility.replacementDiameter=419);
 const noUsage=mut(a=>a.pathline.usageRows=a.pathline.usageRows.filter(z=>!(z.rollId==='R17-2'&&z.number===4)));
 const unknownNormal=mut((a,b)=>delete b.first.checkpoint.groups[0].members[0].roles.find(z=>z.status==='new-standby').normalEligible);
 const stale=mut((a,b)=>b.endingUsage.filter(z=>z.rollId==='R17-1').forEach(z=>z.runs=0));
 const change=mut((a,b,c)=>c.selection['14']=[2]);
 return [
 ['exhaustion candidate connects to real fit search',r.replacementFit&&r.remainingRuns>=1&&r.checks.filter(z=>z.segment==='16→17').length===2],
 ['eight-to-six master and new east number',r.replacementEvidence?.[0].totalCalibers===6&&r.selection['17'].join(',')==='1,4'&&r.projectedOnline.find(z=>z.stand==='17').rollId==='R17-2'],
 ['old ledger retained, new ledger separately present',r.retainedUsage?.filter(z=>z.rollId==='R17-1').length===8&&r.retainedUsage?.filter(z=>z.rollId==='R17-2').length===6],
 ['40mm accepted, 41mm held',edge.replacementFit&&!pos.replacementFit],
 ['missing new individual master or usage held',!noMaster.replacementFit&&!noUsage.replacementFit],
 ['unassembled, late or wrong diameter held',!noAssembly.replacementFit&&!late.replacementFit&&!wrong.replacementFit],
 ['unverified normal eligibility and stale exhaustion held',!unknownNormal.replacementFit&&!stale.replacementFit],
 ['nonexchange selection held',!change.replacementFit],
 ['three roles, old physically assembled, not asserted emergency eligible',r.projectedRoles?.length===3&&r.projectedRoles.find(z=>z.status==='used-standby').chockAssembled===true&&r.projectedRoles.find(z=>z.status==='used-standby').emergencyEligible===null],
 ['fit not physical exchange or actual authority',!r.physicalExchangeComplete&&!r.emergencyReserveVerified&&!r.operationAuthorized&&!r.writeAllowed&&r.held.length>0],
 ['input immutable',JSON.stringify({x,prior,p})===before]
 ];
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const tests=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
