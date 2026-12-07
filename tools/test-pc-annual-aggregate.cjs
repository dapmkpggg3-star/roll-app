'use strict';
const {aggregateAnnualFromCalcResult,reflectProductionRecalc}=require('./pc-annual-aggregate.cjs');
const {fixture}=require('./test-pc-annual-sheet-export.cjs');
const {fixture:layoutFixture}=require('./test-pc-original-annual-template.cjs');
const {master}=require('./test-pc-rework-cost-master.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));

function selfTest(){
 const x=fixture();
 x.asOf='2027-11-26';
 x.actualEvents.push({...x.actualEvents[0],rollId:'E',cycleId:'c2',date:'2027-11-25'});
 const {template}=layoutFixture();
 const before=JSON.stringify({x,template});
 const annual=aggregateAnnualFromCalcResult(x);
 const key=annual.annual.detail.find(d=>d.kind==='rework-inbound'&&d.rollId==='D'&&d.status==='actual').key;
 const key2=annual.annual.detail.find(d=>d.kind==='rework-inbound'&&d.rollId==='E'&&d.status==='actual').key;
 const quantities=[
  {snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anon qty',eventKey:key,status:'actual',date:'2027-11-05',pieces:2,quantityVerified:true},
  {snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anon qty',eventKey:key2,status:'actual',date:'2027-11-25',pieces:2,quantityVerified:true}
 ];
 const full=aggregateAnnualFromCalcResult(x,{master:master(),quantities,template,edition:'forecast'});
 const nov=full.layout.writes.find(w=>w.address==='R14');
 const cost=full.costs.entries.filter(e=>e.stand==='8'&&e.status==='actual');

 const prev=fixture();
 const next=copy(prev);
 next.snapshotId='anon-next';next.sourceRevision='v2';next.asOf='2027-11-07';next.productionRevision='prod-2027-12-rev';
 next.changedMonth='2027-12';
 for(const c of next.circulations){c.snapshotId=next.snapshotId;c.sourceRevision=next.sourceRevision;}
 for(const e of next.actualEvents){e.snapshotId=next.snapshotId;e.sourceRevision=next.sourceRevision;}
 // Shift forecast first-use month after production-plan change (engine would emit this).
 const issue=next.circulations[0].result.stages[0].next.plannedIssues[0];
 issue.firstUseDate='2027-10-02';issue.plannedIssueMonth='2027-10';issue.exchangeDate='2027-10-01';
 const reflected=reflectProductionRecalc(prev,next,{changedMonth:'2027-12',archiveId:'submitted-v1',master:master()});
 const prevIssue=reflected.previous.annual.rows.find(r=>r.stand==='8').months.find(m=>m.month==='2027-09');
 const nextIssue=reflected.next.annual.rows.find(r=>r.stand==='8').months.find(m=>m.month==='2027-10');

 return [
  ['adapter + stand-year aggregate ok',annual.ok&&annual.annual.rows.length===16],
  ['same month/stand shows all roll numbers',nov&&nov.eventCount===2&&nov.value==='D\nE'],
  ['verified multi-roll quantity aggregates',full.counts.monthly.find(m=>m.stand==='8'&&m.kind==='rework-inbound'&&m.status==='actual'&&m.month==='2027-11').piecesForKnownEvents===4],
  ['rework cost uses inbound month and unit master',cost.length===2&&cost.every(e=>e.costMonth==='2027-11')&&cost.reduce((a,e)=>a+(e.amountYen||0),0)===4800],
  ['purchase accounting stays undetermined',full.costs.purchaseAccounting.status==='undetermined'&&full.editions.forecast.purchaseGuidance[0].accountingMonth===null],
  ['editions separated',full.editions.actual.detail.every(d=>!d.kind||d.status==='actual')&&full.editions.forecast.detail.some(d=>d.status==='forecast')],
  ['A3 landscape single-page contract',full.print.paper==='A3'&&full.print.orientation==='landscape'&&full.print.pagesWide===1&&full.report.sheets[0].print.includeCost===false],
  ['production recalc reflects new first-use month',reflected.ok&&prevIssue.forecastIssue===1&&nextIssue.forecastIssue===1&&reflected.fixedPreserved.sealed],
  ['fixed archive not overwritten by recalc',reflected.fixedPreserved.archive.annual.rows.find(r=>r.stand==='8').months.find(m=>m.month==='2027-09').forecastIssue===1],
  ['unknown without quantity not treated as zero',aggregateAnnualFromCalcResult(x,{master:master(),quantities:[]}).costs.entries.every(e=>e.amountYen===null)],
  ['no writes / no mutation',!full.writeAllowed&&!full.formalSubmissionReady&&before===JSON.stringify({x,template})]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
