'use strict';
// Annual report aggregation from shared calc-result events.
// ChatGPT owns the circulation engine; this module only consumes accepted results.
const {acceptPcCalcResult}=require('./pc-calc-result-adapter.cjs');
const {previewPcStandYear}=require('./pc-stand-year-matrix.cjs');
const {buildPcAnnualSheets}=require('./pc-annual-sheet-export.cjs');
const {previewOriginalAnnualTemplate}=require('./pc-original-annual-template.cjs');
const {previewAnnualDetailCounts}=require('./pc-annual-detail-count.cjs');
const {applyReworkCostMaster}=require('./pc-rework-cost-master.cjs');
const {projectEditions,sealFixedSubmission}=require('./pc-annual-edition.cjs');
const {previewPcPlanRevision}=require('./pc-plan-revision.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const str=x=>typeof x==='string'&&x.trim().length>0;

function fillCostSheet(report,costs){
 if(!report?.sheets?.[4])return report;
 const sheet=report.sheets[4];
 const header=['st','改削単価（マスター）','購入単価','備考（購入計上月は未確定）'];
 const byStand=new Map((costs?.master?.rows||[]).map(r=>[r.stand,r]));
 const values=[header,...Array.from({length:16},(_,i)=>{
  const stand=String(i+2),row=byStand.get(stand);
  return ['#'+stand,row?.known?row.unitPriceYen:null,null,row?.known?row.basis:(row?'単価未確定':'マスター未登録')];
 })];
 const next=copy(report);
 next.sheets[4]={...next.sheets[4],values};
 return next;
}

function aggregateAnnualFromCalcResult(calcResult,{
 master=null,
 quantities=[],
 template=null,
 fixedSeal=null,
 edition='forecast'
}={}){
 const accepted=acceptPcCalcResult(calcResult);
 const base={
  ok:false,accepted,annual:null,report:null,layout:null,counts:null,costs:null,editions:null,
  held:[...accepted.held],complete:false,writeAllowed:false,operationAuthorized:false,
  formalSubmissionReady:false,print:{paper:'A3',orientation:'landscape',pagesWide:1,pagesTall:1,includeCost:false}
 };
 if(!accepted.ok)return base;

 const annual=previewPcStandYear(accepted.input);
 const held=[...base.held,...(annual.held||[])];
 let report=buildPcAnnualSheets(accepted.input);
 const costs=applyReworkCostMaster(annual,{master,quantities});
 held.push(...costs.held);
 report=fillCostSheet(report,costs);

 let layout=null,counts=null;
 if(template){
  layout=previewOriginalAnnualTemplate(accepted.input,template);
  held.push(...(layout.held||[]));
  counts=previewAnnualDetailCounts(accepted.input,template,quantities);
  held.push(...(counts.held||[]).filter(h=>!held.some(x=>x.reason===h.reason&&x.eventKey===h.eventKey&&x.detailNo===h.detailNo)));
 }

 const editions=projectEditions(annual,fixedSeal||undefined);
 const selected=editions[edition]||editions.forecast;

 return {
  ...base,ok:true,input:accepted.input,annual,selectedEdition:selected,editions,report,layout,counts,costs,held,
  rules:{
   reworkCostMonth:'inbound',
   newIssueMonth:'first-use-start',
   purchaseAccountingMonth:null,
   unknownNeverZero:true,
   multiRollSameCell:'display-all-identities; quantity from verified event evidence only',
   print:'A3 landscape single page; costs excluded from print area'
  }
 };
}

// Monthly production change → engine recalculates → this reflects the new result into reports
// without mutating a previously sealed fixed submission.
function reflectProductionRecalc(previousCalc,nextCalc,{
 changedMonth,
 archiveId,
 master=null,
 quantities=[],
 template=null,
 workshopBufferReset
}={}){
 const prev=acceptPcCalcResult(previousCalc);
 const next=acceptPcCalcResult(nextCalc);
 const out={
  ok:false,revision:null,previous:null,next:null,fixedPreserved:null,held:[],
  writeAllowed:false,operationAuthorized:false,complete:false
 };
 if(!prev.ok){out.held.push(...prev.held,{reason:'旧計算結果を受領できない'});return out;}
 if(!next.ok){out.held.push(...next.held,{reason:'再計算結果を受領できない'});return out;}
 if(!str(changedMonth)||!str(archiveId)){out.held.push({reason:'差替月・固定版アーカイブID未確認'});return out;}

 // Annotate production revision linkage for evidence only.
 if(next.input.productionRevision==null&&str(nextCalc.productionRevision))next.input.productionRevision=nextCalc.productionRevision;
 if(next.input.changedMonth==null)next.input.changedMonth=changedMonth;

 const revision=previewPcPlanRevision(prev.input,next.input,{changedMonth,archiveId,workshopBufferReset});
 out.revision=revision;
 out.held.push(...revision.held);
 out.previous=aggregateAnnualFromCalcResult(previousCalc,{master,quantities,template});
 out.next=aggregateAnnualFromCalcResult(nextCalc,{master,quantities,template});
 out.fixedPreserved=sealFixedSubmission(out.previous.annual,{
  archiveId,sealedAt:prev.input.asOf,basis:'production-recalc-archive',
  sourceRevision:prev.input.sourceRevision,snapshotId:prev.input.snapshotId
 });
 if(revision.eligibleForPreview&&out.next.ok){
  out.ok=true;
  // Ensure fixed archive is not the live next preview object.
  out.fixedUnchanged=JSON.stringify(out.fixedPreserved.archive.annual.months)===JSON.stringify(out.previous.annual.months);
 }
 return out;
}

module.exports={aggregateAnnualFromCalcResult,reflectProductionRecalc,fillCostSheet};
