'use strict';
const {previewInflightRework}=require('./inflight-rework.cjs');
const {previewPcCirculationEvents}=require('./pc-circulation-event-bridge.cjs');
const {previewPcPlanRevision}=require('./pc-plan-revision.cjs');
function selfTest(){
 const clone=x=>JSON.parse(JSON.stringify(x));
 const base={anonymousOnly:true,snapshotId:'s1',sourceRevision:'v1',asOf:'2026-05-13',startMonth:'2026-04',fiscalYear:2026,actualEvents:[],circulations:[]};
 const make=s=>{const tag={snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,basis:'anon'},identity='["2","C","g0"]',cycleId='c0';return {stand:'2',rollId:'C',generation:'g0',cycleId,dispatch:{...tag,type:'dispatch',status:'actual',identity,cycleId,date:'2026-04-15'},roles:[{...tag,rollId:'A',generation:'g0',status:'online',assembled:true},{...tag,rollId:'B',generation:'g0',status:'used-standby',assembled:true,emergencyEligible:true},{...tag,rollId:'C',generation:'g0',status:'rework-in-progress',assembled:false}],workshop:{...tag,nextExchangeDeadline:'2026-05-27',inboundRequiredBy:'2026-07-17',leadDays:20,leadBasis:'anon',needBasis:'anon',verifiedWorkDays:[]}};};
 const row=make(base),run=(rows,actualEvents=[])=>previewPcCirculationEvents({...base,inflightReworks:rows,actualEvents});
 const receipt=date=>({snapshotId:base.snapshotId,sourceRevision:base.sourceRevision,stand:'2',rollId:'C',cycleId:'c0',kind:'rework-inbound',status:'actual',date,basis:'anon receipt'});
 const bad=run([row],[receipt('2026-04-14')]),sameDay=run([row],[receipt('2026-04-15')]),good=run([row],[receipt('2026-05-12'),receipt('2026-05-12')]),conflict=run([row],[receipt('2026-05-11'),receipt('2026-05-12')]);
 const dup=run([row,clone(row)]),other=clone(row);other.dispatch.date='2026-04-16';const conflictingDispatch=run([row,other]);
 const broken=['condition','ledgerStatus','spareKind'].map((k,i)=>{const q=clone(row);q.roles[1][k]=i?'折損':'broken';return previewInflightRework(base,q)});
 const oldOnline=clone(row);oldOnline.roles[0].ledgerStatus='折損';
 const revised={...base,snapshotId:'s2',sourceRevision:'v2',asOf:'2026-05-14'};
 const n={...revised,inflightReworks:[make(revised)],actualEvents:[{...receipt('2026-04-14'),snapshotId:'s2',sourceRevision:'v2'}]};
 const rev=previewPcPlanRevision({...base,inflightReworks:[row]},n,{changedMonth:'2026-05',archiveId:'archive'});
 const demand=run([row]).held.find(h=>h.requiredExchange===true);
 return [
 ['reverse actual excluded and retained as evidence',bad.ledger.entries.length===0&&bad.held.some(h=>h.dispatchConflict&&h.conflictingEvents.length===1)],
 ['same day follows existing strict chronology guard',sameDay.ledger.entries.length===0],
 ['valid repeated receipt counted once',good.ledger.entries.length===1&&good.ledger.entries[0].status==='actual'],
 ['conflicting actual dates held',conflict.ledger.entries.length===0&&conflict.held.some(h=>h.dispatchConflict)],
 ['duplicate forecast counted once',dup.ledger.entries.length===1],
 ['conflicting dispatch dates held',conflictingDispatch.ledger.entries.length===0&&conflictingDispatch.held.some(h=>h.dispatchConflict)],
 ['all three broken encodings excluded',broken.every(r=>r.oldReserveRetained===false&&r.status==='held'&&!r.assemblyConfirmed)],
 ['broken online held',previewInflightRework(base,oldOnline).oldReserveRetained===false],
 ['receipt not assembly',good.inflight[0].receiptConfirmed===true&&!good.inflight[0].assemblyConfirmed&&good.inflight[0].emergencyReserveAdded===0],
 ['required exchange retained on overdue',demand?.requiredExchangeDate==='2026-05-27'&&demand.exchangeStatus==='交換需要あり・未成立'],
 ['revision with conflict held',!rev.eligibleForPreview&&rev.held.some(h=>h.reason.includes('実搬出・搬入の競合'))],
 ['no write',!good.writeAllowed&&!good.operationAuthorized]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
