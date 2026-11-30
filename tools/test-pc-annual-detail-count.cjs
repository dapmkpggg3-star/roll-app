'use strict';
const {fixture,revisedFixture}=require('./test-pc-original-annual-template.cjs');
const {previewAnnualDetailCounts}=require('./pc-annual-detail-count.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function selfTest(){
 const {x,template}=fixture();x.asOf='2027-11-26';x.actualEvents.push({...x.actualEvents[0],rollId:'E',cycleId:'c2',date:'2027-11-25'});
 const before=JSON.stringify({x,template});
 const run=(q=[],input=x,t=template)=>previewAnnualDetailCounts(input,t,q);
 const initial=run(),two=initial.details.filter(d=>d.kind==='rework-inbound'),q=two.map(d=>({snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous quantity only',eventKey:d.eventKey,status:d.status,date:d.date,pieces:2,quantityVerified:true}));
 const r=run(q),get=(z,month='2027-11',status='actual')=>z.monthly.find(m=>m.stand==='8'&&m.kind==='rework-inbound'&&m.status===status&&m.month===month);
 const partial=run(q.slice(0,1)),conflict=run([...q,{...q[0],pieces:3}]),wrong=run(q.map(v=>({...v,date:'2027-10-31'}))),stale=run(q.map(v=>({...v,sourceRevision:'old'})));
 const rep=copy(x);rep.actualEvents.push(copy(rep.actualEvents[0]));
 const moved=copy(x);moved.actualEvents[1].date='2027-12-01';moved.asOf='2027-12-02';
 const changed=run(q,moved),block=run(q,x,{...template,cells:{...template.cells,R14:'existing'}}),v=revisedFixture();v.x=copy(x);const rev=run(q,v.x,v.template);
 const future=copy(x);future.actualEvents.push({...x.actualEvents[0],rollId:'Z',cycleId:'c9',date:'2028-04-01'});future.asOf='2028-04-02';
 const invalid=run(q,x,{...template,cells:{...template.cells,C14:'#9'}});
 return [
 ['two accepted reworks, one cell, unknown quantity',get(initial).eventCount===2&&get(initial).piecesForKnownEvents===null&&get(initial).unknownQuantityEvents===2],
 ['two events x verified anonymous two = four',get(r).piecesForKnownEvents===4&&get(r).knownPieces===4&&get(r).eventCount===2],
 ['partial quantity never promoted to total',get(partial).knownPieces===2&&get(partial).piecesForKnownEvents===null&&get(partial).unknownQuantityEvents===1],
 ['conflicting duplicate quantities held',get(conflict).piecesForKnownEvents===null&&get(conflict).unknownQuantityEvents===1],
 ['stale revision or wrong date held',[wrong,stale].every(z=>get(z).unknownQuantityEvents===2)],
 ['duplicate event deduplicated by actual ledger',get(run(q,rep)).eventCount===2&&get(run(q,rep)).piecesForKnownEvents===4],
 ['superseded October forecast not counted',get(r,'2027-10','forecast').eventCount===null],
 ['no event stays null, not zero',get(r,'2027-04').piecesForKnownEvents===null&&get(r,'2027-04').eventCount===null],
 ['month revision moves event and old quantity evidence held',get(changed).eventCount===1&&get(changed,'2027-12').eventCount===1&&get(changed,'2027-12').piecesForKnownEvents===null],
 ['annual totals from identities, never occupancy',r.annual.find(z=>z.stand==='8'&&z.kind==='rework-inbound'&&z.status==='actual').piecesForKnownEvents===4],
 ['full 16 x 12 x 2 kinds x 2 statuses, no completeness claims',r.monthly.length===768&&r.annual.length===64&&r.monthly.every(m=>!m.coverageComplete)],
 ['manifest automatically generated with two evidence refs',r.manifest.writes.find(w=>w.address==='R14').eventCount===2&&r.manifest.evidence.find(e=>e.address==='R14').entries.length===2],
 ['existing value protected; counting separate',!block.manifest.writes.some(w=>w.address==='R14')&&get(block).piecesForKnownEvents===4],
 ['revision row follows verified layout',rev.manifest.layoutId==='annual-revision-47'&&rev.manifest.writes.some(w=>w.address==='R15')],
 ['outside fiscal year excluded',!run(q,future).details.some(d=>d.rollId==='Z')],
 ['purchase deadline separate and no cost guesses',r.purchaseGuidance.length===1&&r.purchaseGuidance[0].accountingMonth===null&&r.manifest.purchaseGuidance[0].accountingStatus==='要確認'&&!r.formulaChanges.length&&!r.costWrites.length],
 ['invalid layout no manifest',invalid.manifest===null],
 ['no actual write or authorization, input unchanged',!r.formalSubmissionReady&&!r.writeAllowed&&!r.operationAuthorized&&before===JSON.stringify({x,template})]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(z=>!z[1]))process.exitCode=1;}
