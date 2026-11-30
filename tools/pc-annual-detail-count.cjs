'use strict';
// R14/R15/R16/R21: counted events, not occupied cells. Physical quantity
// requires explicit per-event evidence; missing coverage is never zero.
const {previewOriginalAnnualTemplate}=require('./pc-original-annual-template.cjs');
const str=x=>typeof x==='string'&&x.trim().length>0;
const copy=x=>JSON.parse(JSON.stringify(x));
const integer=x=>Number.isSafeInteger(x)&&x>0;
function previewAnnualDetailCounts(input={},template={},quantities=[]){
 const plan=previewOriginalAnnualTemplate(input,template);
 const out={manifest:null,details:[],monthly:[],annual:[],held:[...plan.held],formalSubmissionReady:false,operationAuthorized:false,writeAllowed:false,formulaChanges:[],costWrites:[]};
 if(!plan.report||!plan.layoutId||!Array.isArray(quantities))return out;
 const same=q=>q&&q.snapshotId===input.snapshotId&&q.sourceRevision===input.sourceRevision&&str(q.basis);
 const raw=plan.report.sheets[2].values.slice(1),read=plan.report.sheets[1].values.slice(1);
 const months=plan.report.sheets[0].values[2].slice(2),keys=new Map(),mapping=new Map();
 for(const g of plan.evidence)for(const e of g.entries)mapping.set(e.detailNo,{address:g.address,writable:plan.writes.some(w=>w.address===g.address)});
 for(const d of read){
  if(d[13]!=='集計採用'||!months.includes(d[6])||!['改削搬入','新品払出'].includes(d[3]))continue;
  const rs=raw.filter(r=>r[0]===d[0]&&r[16]==='集計採用');
  if(rs.length!==1){out.held.push({detailNo:d[0],reason:'集計根拠の一意性未確認'});continue;}
  const r=rs[0],key=r[1],kind=r[6],status=r[7],date=r[8];
  if(!str(key)||keys.has(key)||r[2]!==d[1].slice(1)||r[3]!==d[2]||date!==d[5]||!['actual','forecast'].includes(status)||kind!==(d[3]==='改削搬入'?'rework-inbound':'first-use')){out.held.push({detailNo:d[0],reason:'集計キー・区分競合'});continue;}
  const qs=quantities.filter(q=>q?.eventKey===key);
  const accepted=qs.length===1&&same(qs[0])&&qs[0].status===status&&qs[0].date===date&&integer(qs[0].pieces)&&qs[0].quantityVerified===true;
  const pieces=accepted?qs[0].pieces:null;
  const row={eventKey:key,detailNo:d[0],stand:r[2],rollId:r[3],cycleId:r[5],kind,status,date,month:d[6],pieces,quantityBasis:accepted?qs[0].basis:null,address:mapping.get(d[0])?.address??null,writeCandidate:mapping.get(d[0])?.writable===true};
  keys.set(key,row);out.details.push(row);
  if(pieces===null)out.held.push({eventKey:key,detailNo:d[0],reason:'イベント本数換算根拠未確認'});
 }
 for(const q of quantities)if(!keys.has(q?.eventKey))out.held.push({eventKey:q?.eventKey??null,reason:'年度内採用イベントに未対応の本数根拠'});
 const summarize=rows=>{
  const count=rows.length||null,known=rows.filter(r=>r.pieces!==null);
  const knownPieces=known.length?known.reduce((a,r)=>a+r.pieces,0):null;
  const total=rows.length&&known.length===rows.length&&Number.isSafeInteger(knownPieces)?knownPieces:null;
  return {eventCount:count,knownPieces:Number.isSafeInteger(knownPieces)?knownPieces:null,piecesForKnownEvents:total,unknownQuantityEvents:rows.length-known.length,detailNos:rows.map(r=>r.detailNo),coverageComplete:false};
 };
 for(let i=2;i<=17;i++)for(const kind of ['rework-inbound','first-use'])for(const status of ['actual','forecast']){
  const own=out.details.filter(r=>r.stand===String(i)&&r.kind===kind&&r.status===status);
  for(const month of months)out.monthly.push({stand:String(i),kind,status,month,...summarize(own.filter(r=>r.month===month))});
  out.annual.push({stand:String(i),kind,status,...summarize(own)});
 }
 // A manifest can be consumed by the existing copy writer without manual
 // retyping. No approved formula changes or purchase accounting assumptions.
 out.manifest={anonymousOnly:true,sheetName:template.sheetName,layoutId:plan.layoutId,fiscalYear:input.fiscalYear,expectedPrintRange:plan.expectedPrintRange,snapshotId:input.snapshotId,sourceRevision:input.sourceRevision,writes:copy(plan.writes),evidence:copy(plan.evidence),countReviews:copy(plan.countReviews),purchaseGuidance:copy(plan.purchaseGuidance),formalSubmissionReady:false,operationAuthorized:false,writeAllowed:false};
 out.purchaseGuidance=copy(plan.purchaseGuidance);
 out.scope='年度内採用イベントの既知件数・本数のみ。未成立の循環を0扱いしない。';
 return out;
}
module.exports={previewAnnualDetailCounts};
