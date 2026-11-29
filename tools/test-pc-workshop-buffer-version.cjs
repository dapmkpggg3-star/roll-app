'use strict';
const {previewPcPlanRevision}=require('./pc-plan-revision.cjs');
function selfTest(){
 const old={anonymousOnly:true,snapshotId:'anon-v1',sourceRevision:'v1',asOf:'2027-04-01',startMonth:'2027-04',fiscalYear:2027,actualEvents:[],circulations:[]};
 const clone=x=>JSON.parse(JSON.stringify(x)),next={...clone(old),snapshotId:'anon-v2',sourceRevision:'v2'};
 const cfg=(s,n,byStand={})=>({snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,basis:'anon setting',unit:'calendar-days',defaultDays:n,byStand});
 old.workshopBufferSettings=cfg(old,5);next.workshopBufferSettings=cfg(next,7,{'8':3});
 const opts={changedMonth:'2027-04',archiveId:'anon-archive'},before=JSON.stringify([old,next]);
 const r=previewPcPlanRevision(old,next,opts),o=r.archive.workshopBufferVersion,n=r.nextPreview?.workshopBufferVersion;
 const run=fn=>{const a=clone(old),b=clone(next);fn(a,b);return previewPcPlanRevision(a,b,opts);};
 const row=(v,k)=>v.rows.find(x=>x.stand===k);
 const stale=run((a,b)=>b.workshopBufferSettings=clone(a.workshopBufferSettings)),bad=run((a,b)=>b.workshopBufferSettings.byStand['8']=-1),missing=run((a,b)=>{delete b.workshopBufferSettings;});
 const oldBad=run(a=>a.workshopBufferSettings.unit='business-days');
 return [
 ['sixteen stand settings per revision',o.rows.length===16&&n?.rows.length===16],
 ['old default preserved',row(o,'8').preDispatchDays===5],
 ['new common and stand setting distinct',row(n,'8').preDispatchDays===3&&row(n,'9').preDispatchDays===7],
 ['archive version provenance',o.sourceRevision==='v1'&&n.sourceRevision==='v2'&&o.settings.snapshotId==='anon-v1'],
 ['stale version blocks candidate',!stale.eligibleForPreview&&stale.nextPreview===null&&stale.held.some(h=>h.reason==='新版工作準備余裕設定未確認')],
 ['bad setting blocks candidate',!bad.eligibleForPreview&&bad.nextPreview===null],
 ['old invalid setting flagged',!oldBad.eligibleForPreview&&oldBad.held.some(h=>h.reason==='旧版工作準備余裕設定未確認')],
 ['absent setting resolves provisional default',missing.nextPreview?.workshopBufferVersion.rows.every(x=>x.preDispatchDays===5&&x.bufferSource==='provisional-default')],
 ['no storage or recalculation claim',!r.archive.storageVerified&&r.nextPreview.workshopBufferAppliedToCirculationVerified===false&&!r.writeAllowed&&!r.operationAuthorized],
 ['archive detached and input unchanged',o.settings!==old.workshopBufferSettings&&JSON.stringify([old,next])===before]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
