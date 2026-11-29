'use strict';
const {previewPcPlanRevision}=require('./pc-plan-revision.cjs');
function selfTest(){
 const a={anonymousOnly:true,snapshotId:'s1',sourceRevision:'v1',asOf:'2026-05-20',startMonth:'2026-04',fiscalYear:2026,actualEvents:[],circulations:[]};
 const b={...a,snapshotId:'s2',sourceRevision:'v2',asOf:'2026-06-03'};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const row={stand:'2',identity:'["2","C","g0"]',status:'conditional-rework',rework:{cycleId:'c0',dispatchDate:'2026-05-03',leadDays:20,expectedInboundDate:'2026-05-30',plannedReworkCostMonth:'2026-05',forecastDiameterMm:413,receiptConfirmed:false,actualInboundDate:null,basis:'anon',delayDays:7,delayBasis:'anon vendor update'}};
 const set=(s,ds,actualEvents=[])=>({...s,actualEvents,circulations:[{snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,basis:'anon',result:{forecastOnly:true,writeAllowed:false,operationAuthorized:false,periodComplete:false,stages:[],dispositions:ds}}]});
 const prev=set(a,[row]),opts={changedMonth:'2026-05',archiveId:'archive'};
 const actual={stand:'2',rollId:'C',kind:'rework-inbound',cycleId:'c0',date:'2026-06-02',status:'actual',basis:'anon confirmed receipt',snapshotId:b.snapshotId,sourceRevision:b.sourceRevision};
 const run=(ds,acts=[])=>previewPcPlanRevision(prev,set(b,ds,acts),opts);
 const normal=clone(row);delete normal.rework.delayDays;delete normal.rework.delayBasis;normal.rework.expectedInboundDate='2026-05-23';
 const changed=clone(row);changed.rework.delayDays=10;changed.rework.expectedInboundDate='2026-06-02';changed.rework.plannedReworkCostMonth='2026-06';changed.rework.delayBasis='anon updated evidence';
 const other=clone(row);other.rework.cycleId='c1';
 const gen=clone(row);gen.identity='["2","C","g1"]';
 const moved=run([row],[actual]),ok=run([row]),before=JSON.stringify(prev);
 const month=(r,m)=>r.nextPreview?.annual.ledger.months.find(x=>x.month===m);
 const oldMonth=(r,m)=>r.archive.annual.ledger.months.find(x=>x.month===m);
 const entry=r=>r.nextPreview?.annual.ledger.entries[0];
 return [
 ['same delayed event preserved',ok.eligibleForPreview&&entry(ok)?.date==='2026-05-30'],
 ['fresh later forecast same event',run([changed]).eligibleForPreview],
 ['silent standard LT reset held',!run([normal]).eligibleForPreview],
 ['missing open event held',!run([]).eligibleForPreview],
 ['different cycle held',!run([other]).eligibleForPreview],
 ['different generation held',!run([gen]).eligibleForPreview],
 ['actual June replaces forecast May',moved.eligibleForPreview&&month(moved,'2026-05').forecastReworkKnown===null&&month(moved,'2026-06').actualReworkKnown===1&&moved.nextPreview.annual.ledger.entries.length===1],
 ['actual closes event even if forecast removed',run([],[actual]).eligibleForPreview],
 ['old May forecast archive unchanged',oldMonth(moved,'2026-05').forecastReworkKnown===1&&moved.archive.input.circulations[0].result.dispositions[0].rework.expectedInboundDate==='2026-05-30'],
 ['wrong actual cycle does not close',!run([],[{...actual,cycleId:'c1'}]).eligibleForPreview],
 ['forecast diameter not changed by same forecast timing',entry(run([changed]))?.evidence[0].forecastDiameterMm===413],
 ['input and write protection',JSON.stringify(prev)===before&&!moved.writeAllowed&&!moved.archive.storageVerified]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
