'use strict';
const {filterAnnualByEdition,sealFixedSubmission,projectEditions}=require('./pc-annual-edition.cjs');
const {previewPcStandYear}=require('./pc-stand-year-matrix.cjs');
const {fixture}=require('./test-pc-annual-sheet-export.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));

function selfTest(){
 const x=fixture(),annual=previewPcStandYear(x),before=JSON.stringify(x);
 const actual=filterAnnualByEdition(annual,'actual');
 const forecast=filterAnnualByEdition(annual,'forecast');
 const cell=(view,stand,month)=>view.rows.find(r=>r.stand===stand).months.find(m=>m.month===month);
 const sealed=sealFixedSubmission(annual,{archiveId:'fix-1',sealedAt:'2027-11-06',basis:'anon seal',sourceRevision:'v1',snapshotId:'anon'});
 const editions=projectEditions(annual,{archiveId:'fix-1',sealedAt:'2027-11-06',basis:'anon seal',sourceRevision:'v1',snapshotId:'anon'});
 const mutated=copy(sealed.archive.annual);mutated.rows[0].months[0].actualRework=99;
 return [
  ['actual edition keeps November rework only',cell(actual,'8','2027-11').actualRework===1&&cell(actual,'8','2027-09').forecastIssue===null&&actual.detail.every(d=>!d.kind||d.status==='actual')],
  ['forecast edition keeps first-use and purchase guidance',cell(forecast,'8','2027-09').forecastIssue===1&&forecast.purchaseGuidance.length===1&&forecast.purchaseGuidance[0].accountingMonth===null],
  ['actual excludes purchase guidance',actual.purchaseGuidance.length===0],
  ['fixed seal is archival and not formally approved',sealed.sealed&&sealed.archive.mutable===false&&!sealed.formalSubmissionReady&&!sealed.writeAllowed],
  ['edition separation flags',editions.separation.actualExcludesForecast&&editions.separation.fixedImmutable],
  ['archive is a deep copy',mutated.rows[0].months[0].actualRework===99&&sealed.archive.annual.rows[0].months[0].actualRework!==99],
  ['no input mutation',before===JSON.stringify(x)]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
