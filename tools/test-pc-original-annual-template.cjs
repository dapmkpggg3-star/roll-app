'use strict';
const {fixture:base}=require('./test-pc-annual-sheet-export.cjs');
const {previewOriginalAnnualTemplate}=require('./pc-original-annual-template.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const x=base(),cells={B30:'購入',B42:'払出',C42:'#8'},formulas={AB14:'=COUNTA(D14,F14,H14,J14,L14,N14,P14,R14,T14,V14,X14,Z14)*2',R24:'=COUNTA(R8:R23)*2'};
 ['D','F','H','J','L','N','P','R','T','V','X','Z'].forEach((k,i)=>{cells[k+'4']=[4,5,6,7,8,9,10,11,12,1,2,3][i]+' 月';cells[k+'6']='No.'});
 for(let i=2;i<=17;i++)cells['C'+(i+6)]='#'+i;
 return {x,template:{anonymousOnly:true,basis:'anonymous layout fixture',sheetName:'anonymous',cells,formulas}};
}
function revisedFixture(){
 const {x,template}=fixture(),cells={B33:'購入',B41:'払出',C41:'#8'},formulas={AB15:'=COUNTA(D15,F15,H15,J15,L15,N15,P15,R15,T15,V15,X15,Z15)*2',R25:'=COUNTA(R9:R24)*2'};
 ['D','F','H','J','L','N','P','R','T','V','X','Z'].forEach((k,i)=>{cells[k+'5']=[4,5,6,7,8,9,10,11,12,1,2,3][i]+' 月';cells[k+'7']='No.';});
 for(let i=2;i<=17;i++)cells['C'+(i+7)]='#'+i;
 return {x,template:{...template,cells,formulas,printRange:'B1:AI47'}};
}
function selfTest(){
 const {x,template}=fixture();x.asOf='2027-11-26';x.actualEvents.push({...x.actualEvents[0],rollId:'E',cycleId:'c2',date:'2027-11-25'});
 const before=JSON.stringify({x,template}),r=previewOriginalAnnualTemplate(x,template),mut=f=>{const z=copy({x,template});f(z);return previewOriginalAnnualTemplate(z.x,z.template);};
 const bad=mut(z=>z.template.cells.C14='#9'),existing=mut(z=>z.template.cells.R14='old'),formula=mut(z=>z.template.formulas.R14='=1'),unassigned=mut(z=>delete z.template.cells.C42);
 const v=revisedFixture();v.x.asOf=x.asOf;v.x.actualEvents=copy(x.actualEvents);const rev=previewOriginalAnnualTemplate(v.x,v.template),wrongPrint=previewOriginalAnnualTemplate(v.x,{...v.template,printRange:'A1:AC49'});
 const earlier=mut(({x})=>{const p=x.circulations[0].result.stages[0].stage.dispositions[1].procurement;p.latestOrderBy='2027-03-05';p.latestArrivalBy='2027-09-01';});
 return [
 ['prior fiscal deadline stays in guidance without a purchase write',earlier.purchaseGuidance.length===1&&earlier.purchaseGuidance[0].orderDeadline==='2027-03-05'&&earlier.purchaseGuidance[0].inFiscalYear===false&&earlier.purchaseGuidance[0].accountingMonth===null&&earlier.purchaseCellWrites.length===0],
 ['revision maps #8 to R15, not R14',rev.layoutId==='annual-revision-47'&&rev.writes.some(q=>q.address==='R15'&&q.eventCount===2)&&!rev.writes.some(q=>q.address==='R14')],
 ['revision issue row 41, not 42',rev.writes.some(q=>q.address==='N41'&&q.value==='D（予）')&&!rev.writes.some(q=>q.address==='N42')],
 ['print range mismatch blocks output',wrongPrint.writes.length===0&&wrongPrint.held.length===1],
 ['original plan profile retained',r.layoutId==='annual-plan-49'&&r.expectedPrintRange==='A1:AC49'],
 ['November #8 rework maps to R14, two distinct events',r.writes.some(z=>z.address==='R14'&&z.eventCount===2&&z.value==='D\nE')],
 ['actual supersedes prior forecast',r.evidence.find(z=>z.address==='R14')?.entries.every(z=>z.status==='実績')],
 ['September first-use maps to assigned N42, forecast marked',r.writes.some(z=>z.address==='N42'&&z.value==='D（予）')],
 ['purchase deadline kept separate, not accounting month',r.purchaseGuidance.length===1&&r.purchaseGuidance[0].accountingMonth===null&&r.purchaseCellWrites.length===0],
 ['multiple same-month count explicitly flagged',r.countReviews.some(z=>z.address==='R14'&&z.eventCount===2)&&r.countReviews.some(z=>z.address==='AB14')],
 ['formula and occupied cells protected',[existing,formula].every(z=>!z.writes.some(q=>q.address==='R14')&&z.held.some(q=>q.address==='R14'))],
 ['missing issue row held rather than invented',unassigned.held.some(z=>z.reason.includes('払出行'))&&!unassigned.writes.some(z=>z.address==='N42')],
 ['layout mismatch held',bad.writes.length===0&&bad.held[0].reason.includes('原様式')],
 ['no cost or formula changes and no formal approval',r.costWrites.length===0&&r.originalFormulaChanges.length===0&&!r.writeAllowed&&!r.formalSubmissionReady],
 ['inputs unchanged',JSON.stringify({x,template})===before]
 ];
}
module.exports={fixture,revisedFixture,selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(z=>!z[1]))process.exitCode=1;}
