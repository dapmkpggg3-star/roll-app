'use strict';
const {previewPcPlanRevision}=require('./pc-plan-revision.cjs');
function selfTest(){
 const a={anonymousOnly:true,snapshotId:'s1',sourceRevision:'v1',asOf:'2026-05-20',startMonth:'2026-04',fiscalYear:2026,actualEvents:[],circulations:[]};
 const b={...a,snapshotId:'s2',sourceRevision:'v2',asOf:'2026-06-03'};
 const set=(s,day,actualEvents=[],generation='g0')=>({...s,actualEvents,circulations:[{snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,basis:'anon',result:{forecastOnly:true,writeAllowed:false,operationAuthorized:false,periodComplete:false,stages:[],plannedIssues:[{stand:'2',rollId:'D',generation,identity:JSON.stringify(['2','D',generation]),forecastOnly:true,actualIssue:false,actualIssueDate:null,exchangeDate:'2026-05-29',firstUseDate:day,plannedIssueMonth:day.slice(0,7),basis:'anon first use forecast'}]}}]});
 const prev=set(a,'2026-05-30'),next=set(b,'2026-06-02'),opts={changedMonth:'2026-05',archiveId:'archive'};
 const actual={stand:'2',rollId:'D',kind:'first-use',date:'2026-06-02',status:'actual',basis:'anon actual first use',snapshotId:b.snapshotId,sourceRevision:b.sourceRevision};
 const moved=previewPcPlanRevision(prev,next,opts),received=previewPcPlanRevision(prev,set(b,'2026-06-02',[actual]),opts);
 const cell=(r,m)=>r.nextPreview?.annual.ledger.months.find(x=>x.month===m);
 const orig=moved.archive?.annual.ledger.months.find(x=>x.month==='2026-05');
 const replay=previewPcPlanRevision(prev,set(b,'2026-06-02',[actual],'g1'),opts);
 return [
 ['forecast issue month follows revised first use',moved.eligibleForPreview&&cell(moved,'2026-05').forecastIssueKnown===null&&cell(moved,'2026-06').forecastIssueKnown===1],
 ['actual first use replaces forecast',received.eligibleForPreview&&cell(received,'2026-06').actualIssueKnown===1&&cell(received,'2026-06').forecastIssueKnown===null],
 ['old issue month preserved in archive candidate',orig?.forecastIssueKnown===1],
 ['first use counted once across generation',replay.eligibleForPreview&&replay.nextPreview.annual.ledger.entries.length===1&&cell(replay,'2026-06').actualIssueKnown===1],
 ['not accounting amount or order',moved.nextPreview.annual.ledger.entries.every(e=>e.accountingAmount===null)&&moved.nextPreview.annual.purchaseGuidance.length===0],
 ['preview no write',!moved.writeAllowed&&!moved.operationAuthorized&&!moved.archive.storageVerified]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
