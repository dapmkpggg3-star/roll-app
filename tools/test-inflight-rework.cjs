'use strict';
const {previewInflightRework}=require('./inflight-rework.cjs');
const {previewPcPlanRevision}=require('./pc-plan-revision.cjs');
function selfTest(){
 const clone=x=>JSON.parse(JSON.stringify(x));
 const base={anonymousOnly:true,snapshotId:'s1',sourceRevision:'v1',asOf:'2026-05-06',startMonth:'2026-04',fiscalYear:2026,actualEvents:[],circulations:[]};
 const make=(s,delayed=true)=>{
 const tag={snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,basis:'anon'};
 const identity='["2","C","g0"]',cycleId='c0',date='2026-04-15';
 const r={stand:'2',rollId:'C',generation:'g0',cycleId,dispatch:{...tag,type:'dispatch',status:'actual',identity,cycleId,date},roles:[{...tag,rollId:'A',generation:'g0',status:'online',assembled:true},{...tag,rollId:'B',generation:'g0',status:'used-standby',assembled:true,emergencyEligible:true},{...tag,rollId:'C',generation:'g0',status:'rework-in-progress',assembled:false}],workshop:{...tag,inboundRequiredBy:'2026-07-17',nextExchangeDeadline:'2026-05-27',leadDays:20,leadBasis:'anon',needBasis:'anon',verifiedWorkDays:[{date:'2026-05-12',sameDayHandover:true,workshopWorking:true,safetyConfirmed:true,afterReceiptConfirmed:true,basis:'anon'}]}};
 if(delayed)r.delayEvidence={...tag,identity,cycleId,dispatchDate:date,status:'forecast-delay',checkedOn:'2026-05-01',days:7,expectedInboundDate:'2026-05-12'};
 return r;};
 const row=make(base),ok=previewInflightRework(base,row),before=JSON.stringify(row);
 const late=previewInflightRework({...base,asOf:'2026-05-13'},row);
 const afterOriginal=previewInflightRework(base,make(base,false));
 const missing=previewInflightRework(base,{...row,delayEvidence:{...row.delayEvidence,cycleId:'wrong'}});
 const lateTarget=clone(row);lateTarget.delayEvidence.days=71;lateTarget.delayEvidence.expectedInboundDate='2026-07-15';
 const lateNeed=previewInflightRework(base,lateTarget);
 const prev={...base,asOf:'2026-04-30',inflightReworks:[make({...base,asOf:'2026-04-30'},false)]};
 const newBase={...base,snapshotId:'s2',sourceRevision:'v2'},next={...newBase,inflightReworks:[make(newBase)]},opts={changedMonth:'2026-05',archiveId:'archive'};
 const revise=(n)=>previewPcPlanRevision(prev,n,opts),v=revise(next);
 const actual={snapshotId:newBase.snapshotId,sourceRevision:newBase.sourceRevision,stand:'2',rollId:'C',cycleId:'c0',kind:'rework-inbound',status:'actual',date:'2026-05-12',basis:'anon confirmed'};
 const done=revise({...next,asOf:'2026-05-13',actualEvents:[actual]});
 const changed=clone(next);changed.inflightReworks[0].dispatch.date='2026-04-16';changed.inflightReworks[0].delayEvidence.dispatchDate='2026-04-16';changed.inflightReworks[0].delayEvidence.expectedInboundDate='2026-05-13';
 return [
 ['actual dispatch preserved',ok.dispatchFact.date==='2026-04-15'],
 ['delay forecast only',ok.event.date==='2026-05-12'&&!ok.receiptConfirmed&&!ok.assemblyConfirmed&&ok.emergencyReserveAdded===0],
 ['old spare retained and deadline fixed',ok.oldReserveRetained&&ok.workshop.assemblyDeadline==='2026-05-27'&&ok.workshop.workDate===null&&!ok.workshop.actualCompletion],
 ['original date passed not receipt',!afterOriginal.receiptConfirmed&&afterOriginal.overdue&&afterOriginal.status==='held'],
 ['revised date passed not receipt',late.overdue&&!late.receiptConfirmed&&late.status==='held'&&late.event.date==='2026-05-12'&&late.oldReserveRetained],
 ['wrong evidence held',missing.status==='held'&&!missing.event&&missing.dispatchFact.date==='2026-04-15'],
 ['late target holds same deadline',lateNeed.workshop.status==='held'&&lateNeed.workshop.assemblyDeadline==='2026-05-27'&&lateNeed.oldReserveRetained],
 ['old plan remains standard',v.eligibleForPreview&&v.archive.annual.ledger.entries[0].date==='2026-05-05'&&v.nextPreview.annual.ledger.entries[0].date==='2026-05-12'],
 ['actual replaces forecast',done.eligibleForPreview&&done.nextPreview.annual.ledger.entries.length===1&&done.nextPreview.annual.ledger.entries[0].status==='actual'],
 ['dispatch date edit held',!revise(changed).eligibleForPreview],
 ['dispatch deletion held',!revise({...next,inflightReworks:[]}).eligibleForPreview],
 ['inputs unchanged and no write',JSON.stringify(row)===before&&!ok.writeAllowed&&!ok.operationAuthorized]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
