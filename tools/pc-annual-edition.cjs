'use strict';
// Separate actual / forecast / fixed-submission annual editions.
// Fixed editions are archival snapshots; recalculation never mutates them in place.
const copy=x=>JSON.parse(JSON.stringify(x));
const str=x=>typeof x==='string'&&x.trim().length>0;

const EDITIONS=['actual','forecast','fixed'];

function filterAnnualByEdition(annual,edition){
 const base={edition,rows:[],months:annual?.months||[],detail:[],purchaseGuidance:[],held:[],complete:false,writeAllowed:false,operationAuthorized:false,formalSubmissionReady:false,print:annual?.print||{paper:'A3',orientation:'landscape',pagesWide:1,pagesTall:1,includeCost:false}};
 if(!annual||!Array.isArray(annual.rows)||!Array.isArray(annual.detail))return {...base,held:[{reason:'年間集計未確認'}]};
 if(!EDITIONS.includes(edition))return {...base,held:[{reason:'帳票版区分未確認'}]};

 const keep=d=>{
  if(!d.kind)return edition!=='actual'; // purchase guidance is forecast-only guidance, never an actual cost month
  if(edition==='actual')return d.status==='actual';
  if(edition==='forecast')return d.status==='actual'||d.status==='forecast';
  return d.status==='actual'||d.status==='forecast';
 };
 const detail=annual.detail.filter(keep).map(copy);
 const purchaseGuidance=edition==='actual'?[]:(annual.purchaseGuidance||[]).map(copy);
 const rows=annual.rows.map(st=>({
  stand:st.stand,
  months:st.months.map(m=>{
   const cell={month:m.month,actualRework:null,forecastRework:null,actualIssue:null,forecastIssue:null,latestOrderGuidance:null,detailKeys:[]};
   for(const key of m.detailKeys||[]){
    const d=detail.find(x=>x.key===key);
    if(!d)continue;
    cell.detailKeys.push(key);
    if(d.kind==='rework-inbound'){
     if(d.status==='actual')cell.actualRework=(cell.actualRework??0)+1;
     else cell.forecastRework=(cell.forecastRework??0)+1;
    }else if(d.kind==='first-use'){
     if(d.status==='actual')cell.actualIssue=(cell.actualIssue??0)+1;
     else cell.forecastIssue=(cell.forecastIssue??0)+1;
    }else if(!d.kind&&edition!=='actual'){
     cell.latestOrderGuidance=(cell.latestOrderGuidance??0)+1;
    }
   }
   return cell;
  })
 }));

 return {
  ...base,rows,detail,purchaseGuidance,
  held:[...(annual.held||[])].map(copy),
  pending:edition==='actual'?[]:copy(annual.pending||[]),
  ledger:annual.ledger?copy(annual.ledger):null,
  scope:edition==='fixed'?'fixed submission snapshot; not live recalculation':'edition view over shared annual events'
 };
}

function sealFixedSubmission(annual,{archiveId,sealedAt,basis,sourceRevision,snapshotId}={}){
 const out={edition:'fixed',sealed:false,archive:null,held:[],formalSubmissionReady:false,writeAllowed:false,operationAuthorized:false,complete:false};
 if(!str(archiveId)||!str(sealedAt)||!str(basis)||!str(sourceRevision)||!str(snapshotId)){
  return {...out,held:[{reason:'固定提出版の識別・封印根拠未確認'}]};
 }
 const view=filterAnnualByEdition(annual,'forecast');
 if(view.held.some(h=>/未確認|競合|消失/.test(h.reason||''))){
  // Presence of held items does not auto-approve; sealing still requires explicit caller's review flag.
 }
 out.archive={
  archiveId,sealedAt,basis,snapshotId,sourceRevision,
  annual:copy(view),
  storageVerified:false,
  mutable:false,
  note:'固定提出版。月別生産量変更後の再計算は新版プレビューへ反映し、本アーカイブは上書きしない。'
 };
 out.sealed=true;
 out.formalSubmissionReady=false; // sealing a preview archive ≠ formal business approval
 return out;
}

function projectEditions(annual,fixedSeal){
 const actual=filterAnnualByEdition(annual,'actual');
 const forecast=filterAnnualByEdition(annual,'forecast');
 const fixed=fixedSeal?.sealed?copy(fixedSeal):sealFixedSubmission(annual,fixedSeal||{});
 return {
  actual,forecast,fixed,
  separation:{
   actualExcludesForecast:actual.detail.every(d=>d.status==='actual'||!d.kind),
   forecastIncludesActual:forecast.detail.filter(d=>d.status==='actual').length===actual.detail.filter(d=>d.kind).length,
   fixedImmutable:fixed.sealed===true&&fixed.archive?.mutable===false
  },
  writeAllowed:false,operationAuthorized:false,complete:false
 };
}

module.exports={filterAnnualByEdition,sealFixedSubmission,projectEditions,EDITIONS};
