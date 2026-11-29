'use strict';
const {previewPcPlanRevision}=require('./pc-plan-revision.cjs');
function selfTest(){
 const a={anonymousOnly:true,snapshotId:'s1',sourceRevision:'v1',asOf:'2027-04-01',startMonth:'2027-04',fiscalYear:2027,actualEvents:[],circulations:[]};
 const clone=x=>JSON.parse(JSON.stringify(x)),b={...clone(a),snapshotId:'s2',sourceRevision:'v2'};
 const cfg=(s,n,byStand)=>({snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,basis:'anon',unit:'calendar-days',defaultDays:n,byStand});
 a.workshopBufferSettings=cfg(a,7,{'8':3});b.workshopBufferSettings=cfg(b,7,{'8':3});
 const opts={changedMonth:'2027-04',archiveId:'archive'},before=JSON.stringify([a,b]);
 const decision=fields=>({action:'reset-omitted-settings',fromSnapshotId:a.snapshotId,fromRevision:a.sourceRevision,toSnapshotId:b.snapshotId,toRevision:b.sourceRevision,basis:'anonymous reset selection',fields});
 const run=(fn,extra={})=>{const x=clone(a),y=clone(b);fn?.(x,y);return previewPcPlanRevision(x,y,{...opts,...extra});};
 const absent=(x,y)=>delete y.workshopBufferSettings,partial=(x,y)=>delete y.workshopBufferSettings.byStand['8'];
 const r=run(absent),p=run(partial),reset=run(absent,{workshopBufferReset:decision(['settings'])}),pr=run(partial,{workshopBufferReset:decision(['stand:8'])});
 const stale=run(absent,{workshopBufferReset:{...decision(['settings']),toRevision:'old'}}),wrong=run(partial,{workshopBufferReset:decision(['settings'])});
 return [
 ['missing saved config held',!r.eligibleForPreview&&r.nextPreview===null&&r.held.some(h=>h.fields?.includes('settings'))],
 ['missing per stand override held',!p.eligibleForPreview&&p.held.some(h=>h.fields?.includes('stand:8'))],
 ['missing default held',!run((x,y)=>delete y.workshopBufferSettings.defaultDays).eligibleForPreview],
 ['explicit whole reset accepted for preview',reset.eligibleForPreview&&reset.nextPreview.workshopBufferVersion.rows.every(t=>t.preDispatchDays===5)&&reset.nextPreview.workshopBufferResetEvidence.allowed],
 ['explicit partial reset accepted for preview',pr.eligibleForPreview&&pr.nextPreview.workshopBufferVersion.rows.every(t=>t.preDispatchDays===7)],
 ['wrong revision rejected',!stale.eligibleForPreview],
 ['wrong scope rejected',!wrong.eligibleForPreview],
 ['duplicate field rejected',!run(absent,{workshopBufferReset:decision(['settings','settings'])}).eligibleForPreview],
 ['unchanged explicit settings accepted',run().eligibleForPreview],
 ['explicit value change accepted',run((x,y)=>y.workshopBufferSettings.defaultDays=6).eligibleForPreview],
 ['legacy both absent uses provisional default',run((x,y)=>{delete x.workshopBufferSettings;delete y.workshopBufferSettings;}).nextPreview?.workshopBufferVersion.rows.every(t=>t.preDispatchDays===5)],
 ['invalid settings cannot be reset into validity',!run((x,y)=>y.workshopBufferSettings=null,{workshopBufferReset:decision(['settings'])}).eligibleForPreview],
 ['archive retains old values',r.archive.workshopBufferVersion.rows.find(t=>t.stand==='8').preDispatchDays===3&&r.archive.workshopBufferVersion.rows.find(t=>t.stand==='9').preDispatchDays===7],
 ['no write or adoption',!reset.writeAllowed&&!reset.operationAuthorized&&!reset.archive.storageVerified&&!reset.nextPreview.workshopBufferAppliedToCirculationVerified],
 ['inputs unchanged',JSON.stringify([a,b])===before]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
