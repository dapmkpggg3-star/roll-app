'use strict';
// Original-layout adapter: read-only proposal for a NEW copy, not a workbook writer.
// Map counted event identities, never cell occupancy, and do not equate order
// deadlines with purchase accounting dates.
const {buildPcAnnualSheets}=require('./pc-annual-sheet-export.cjs');
const str=x=>typeof x==='string'&&x.trim().length>0;
const copy=x=>JSON.parse(JSON.stringify(x));
const months=['4','5','6','7','8','9','10','11','12','1','2','3'];
const cols=['D','F','H','J','L','N','P','R','T','V','X','Z'];
// Two distinct layouts; never infer from file name or shift by a guessed row.
const layouts=[
 {id:'annual-plan-49',monthRow:4,noRow:6,firstRollRow:8,purchaseRow:30,issueRow:42,issueLast:48,printRange:'A1:AC49'},
 {id:'annual-revision-47',monthRow:5,noRow:7,firstRollRow:9,purchaseRow:33,issueRow:41,issueLast:46,printRange:'B1:AI47'}
];
function resolveLayout(c){
 const found=layouts.filter(l=>cols.every((k,i)=>String(c[k+l.monthRow]??'').replace(/\s/g,'')===months[i]+'月'&&c[k+l.noRow]==='No.')&&Array.from({length:16},(_,i)=>c['C'+(l.firstRollRow+i)]==='#'+(i+2)).every(Boolean)&&c['B'+l.purchaseRow]==='購入'&&c['B'+l.issueRow]==='払出');
 return found.length===1?found[0]:null;
}
function previewOriginalAnnualTemplate(input={},template={}){
 const out={writes:[],evidence:[],purchaseGuidance:[],held:[],countReviews:[],forecastOnly:true,writeAllowed:false,operationAuthorized:false,formalSubmissionReady:false,scope:'original layout candidate; no workbook edits'};
 const fail=reason=>({...out,held:[{reason}]});
 if(input.anonymousOnly!==true||template.anonymousOnly!==true||!str(template.basis)||!str(template.sheetName)||!template.cells||!template.formulas||!Number.isInteger(input.fiscalYear))return fail('匿名原様式・年度未確認');
 const c=template.cells,f=template.formulas;
 const layout=resolveLayout(c);
 if(!layout||template.printRange!=null&&template.printRange!==layout.printRange)return fail('原様式の月・改削・購入・払出位置または印刷範囲未確認');
 const report=buildPcAnnualSheets(input),annual=report.sheets[0].values,detail=report.sheets[1].values.slice(1);
 if(annual.length!==51)return fail('年度集計未成立');
 const hold=(reason,extra={})=>out.held.push({reason,...extra});
 const counts=new Map();
 const getIssueRow=stand=>{const found=Array.from({length:layout.issueLast-layout.issueRow+1},(_,i)=>layout.issueRow+i).filter(r=>c['C'+r]==='#'+stand);return found.length===1?found[0]:null;};
 for(const d of detail){
  if(d[13]!=='集計採用'&&d[13]!=='発注期限目安')continue;
  const [detailNo,label,roll,kind,status,date,month]=d,stand=label.slice(1),mi=annual[2].indexOf(month)-2;
  if(kind==='後継発注期限'){out.purchaseGuidance.push({stand,roll,detailNo,orderDeadline:date,month,inFiscalYear:mi>=0&&mi<=11,accountingMonth:null,accountingStatus:'要確認',reason:'購入欄の会計月未確認・発注期限は別紙'});continue;}
  if(mi<0||mi>11)continue;
  if(!str(roll)||/^[=+\-@]/.test(roll)||/[\r\n]/.test(roll)||!['実績','予測'].includes(status)){hold('ロール番号・実績予測区分未確認',{detailNo});continue;}
  const row=kind==='改削搬入'?Number(stand)+layout.firstRollRow-2:kind==='新品払出'?getIssueRow(stand):null;
  if(!row){hold('原帳票の払出行割当未確認',{stand,month,detailNo});continue;}
  const address=cols[mi]+row;
  if(!counts.has(address))counts.set(address,{address,kind,stand,month,entries:[]});
  counts.get(address).entries.push({detailNo,roll,status,date});
 }
 for(const g of counts.values()){
  const v=g.entries.map(e=>e.roll+(e.status==='予測'?'（予）':'')).join('\n');
  out.evidence.push({...copy(g),eventCount:g.entries.length,value:v});
  // Existing cells/formulas are never overwritten, even on a copied template,
  // unless separately reviewed. Empty or absent is the only writable state.
  if(f[g.address]!=null||c[g.address]!=null&&c[g.address]!==''){hold('既存セル保持・差替承認必要',{address:g.address,stand:g.stand,month:g.month});continue;}
  out.writes.push({address:g.address,value:v,detailNos:g.entries.map(e=>e.detailNo),eventCount:g.entries.length,forecastOnly:true});
  if(g.entries.length>1)out.countReviews.push({address:g.address,eventCount:g.entries.length,occupiedCells:1,reason:'同月複数回。COUNTAによる本数換算では不足。根拠明細の件数・本数換算確認が必要'});
 }
 for(const [address,formula] of Object.entries(f))if(typeof formula==='string'&&/COUNTA\s*\(|COUNT\s*\(/i.test(formula)&&/\*\s*2\b/.test(formula))out.countReviews.push({address,reason:'セル数×2の既存式。本数換算と複数回集計は別途照合。自動変更なし'});
 out.held.push(...report.sheets[3].values.slice(1).map(v=>({stand:v[0],reason:v[2],source:v[1]})));
 out.held.push({reason:'購入欄の会計月・単価・運賃・元帳票実ファイルの最終照合未確認'});
 return {...out,report,templateBasis:template.basis,layoutId:layout.id,expectedPrintRange:layout.printRange,printPreservationRequired:true,originalFormulaChanges:[],costWrites:[],purchaseCellWrites:[]};
}
module.exports={previewOriginalAnnualTemplate,resolveLayout};
