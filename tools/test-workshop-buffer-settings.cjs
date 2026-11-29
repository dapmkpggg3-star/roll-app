'use strict';
const {previewWorkshopDeadline,resolveWorkshopBuffer}=require('./workshop-deadline.cjs');
const {deriveInitialDeadline}=require('./shared-workshop-handover.cjs');
function selfTest(){
 const v={snapshotId:'anon',sourceRevision:'v1',basis:'fixture'},cfg={...v,unit:'calendar-days',defaultDays:7,byStand:{'8':3}};
 const base={...v,stand:'8',asOf:'2027-04-01',inboundRequiredBy:'2027-05-10',nextExchangeDeadline:'2027-05-01',leadDays:20,leadBasis:'fixture',needBasis:'fixture',roles:[{rollId:'A',status:'used-standby',assembled:true,emergencyEligible:true},{rollId:'B',status:'online'},{rollId:'C',status:'unassembled-return',availableDate:'2027-03-30',receiptKind:'actual',receiptBasis:'fixture'}],verifiedWorkDays:[{date:'2027-04-05',workshopWorking:true,sameDayHandover:true,safetyConfirmed:true,basis:'fixture'}]};
 const go=(x={})=>previewWorkshopDeadline({...base,...x}),before=JSON.stringify([base,cfg]);
 const d=go(),common=go({stand:'9',workshopBufferSettings:cfg}),per=go({workshopBufferSettings:cfg}),explicit=go({workshopBufferSettings:cfg,preDispatchDays:2,bufferBasis:'per demand'}),zero=go({preDispatchDays:0,bufferBasis:'per demand'});
 const id=r=>JSON.stringify([r.stand,r.rollId,r.generation]),roll=(rollId,status)=>({stand:'8',rollId,generation:'g1',status,chockAssembled:status==='online',emergencyEligible:status==='online'});
 const old=roll('A','online'),next=roll('B','new-standby'),target=roll('C','unassembled-return'),demand={k:'8',old,next,target,a:{id:'g8',date:base.asOf},single:{life:{status:'rework-candidate'}}};
 const spec={...v,demandId:'g8',stand:'8',oldIdentity:id(old),targetIdentity:id(target),inboundRequiredBy:base.inboundRequiredBy,nextExchangeDeadline:base.nextExchangeDeadline,leadDays:20,leadBasis:'fixture',needBasis:'fixture'};
 const opt={...v,request:{receipt:{...v,date:'2027-03-30'},slot:{date:'2027-04-17'},dispatchPlan:{...v,identity:id(old),status:'planned',date:'2027-04-20',dispatchCapacityConfirmed:true,vendorAcceptanceConfirmed:true}}};
 const api={provisionalReworkCalendarDays:()=>20,addDays:(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)};
 const init=settings=>deriveInitialDeadline({...v,workshopBufferSettings:settings,workshopDeadlineInputs:[spec]},demand,[opt],api);
 return [
 ['default five days',d.status==='conditional-deadline'&&d.dispatchDeadline==='2027-04-20'&&d.assemblyDeadline==='2027-04-15'&&d.preDispatchDays===5&&d.bufferSource==='provisional-default'],
 ['common change',common.assemblyDeadline==='2027-04-13'&&common.bufferSource==='common-setting'],
 ['per stand change',per.assemblyDeadline==='2027-04-17'&&per.bufferSource==='stand-setting'],
 ['explicit demand priority',explicit.assemblyDeadline==='2027-04-18'&&explicit.bufferSource==='explicit-demand'],
 ['explicit zero retained',zero.assemblyDeadline==='2027-04-20'&&zero.preDispatchDays===0],
 ['incomplete explicit input held',go({preDispatchDays:5}).status==='held'&&go({bufferBasis:'x'}).status==='held'],
 ['bad values held',[-1,1.5,null,'5',Infinity].every(n=>go({preDispatchDays:n,bufferBasis:'x'}).status==='held')],
 ['stale config held',go({workshopBufferSettings:{...cfg,sourceRevision:'old'}}).status==='held'],
 ['unapproved unit held',go({workshopBufferSettings:{...cfg,unit:'business-days'}}).status==='held'],
 ['invalid stand map held',go({workshopBufferSettings:{...cfg,byStand:{'18':5}}}).status==='held'],
 ['earlier next exchange takes priority',go({nextExchangeDeadline:'2027-04-12'}).assemblyDeadline==='2027-04-12'],
 ['retirement has no dispatch buffer',go({dispositionKind:'retirement',workshopBufferSettings:null}).dispatchDeadline===null],
 ['default blocks too-late initial assembly',init(undefined).status==='held'],
 ['changed stand setting reaches initial dispatch filter',init(cfg).status==='conditional-deadline'&&init(cfg).candidates.length===1&&init(cfg).preDispatchDays===3],
 ['no actual date or authority',d.workDate===null&&!d.actualCompletion&&!d.operationAuthorized&&d.forecastOnly],
 ['input unchanged',JSON.stringify([base,cfg])===before]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
