'use strict';
// Pure transformation. Input is the A:P value matrix with header, dates as Excel serials or ISO.
// The caller supplies the original read time. Never issue network or storage requests here.
function rollSnapshot67(matrix, stamp){
 const fail=(ok,m)=>{if(!ok)throw new Error(m)};
 const headers='ID,スタンド番号,ステータス,メモ,最終更新日,作業依頼済み,作業依頼進捗,履歴,現在径,使用開始日,溶射状態,納入予定日,組替指示期限,使用終了日,運用3セット対象,次回組み込み予定';
 fail(matrix[0].slice(0,16).join(',')===headers,'列の変更');
 const flag=x=>{fail([true,false,'TRUE','FALSE','true','false',0,1,'',null,undefined].includes(x),'真偽値不正');return x===1||String(x).toLowerCase()==='true'};
 const date=(v,full=false)=>{
  if(v==null||v==='')return '';
  const n=typeof v==='number'?Math.round((v-25569)*86400000)-(full?32400000:0):Date.parse(String(v).replace(/^(\d{4})\/(\d+)\/(\d+)$/,(_,y,m,d)=>y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0')));
  fail(Number.isFinite(n),'日付不正');
  return full?new Date(n).toISOString():new Date(n).toISOString().slice(0,10)
 };
 const rows=matrix.slice(1).filter(x=>x.some(v=>v!==''&&v!=null)).map(x=>{
  const history=JSON.parse(x[7]||'[]'),workProgress=JSON.parse(x[6]||'{}');
  fail(Array.isArray(history)&&workProgress&&typeof workProgress==='object'&&!Array.isArray(workProgress),'履歴形式不正');
  const phase=history.filter(e=>e.type==='rollPhase64').pop();
  const spray=phase&&x[2]==='改削中'&&phase.after==='ロール溶射中'&&!history.some(e=>e.type==='status'&&Date.parse(e.at)>Date.parse(phase.at));
  const r={id:x[0],name:x[1],status:spray?'ロール溶射中':x[2],memo:String(x[3]??''),updatedAt:date(x[4],true),requestSent:flag(x[5])||!!workProgress.vendorSentAt,workProgress,history:history.filter(e=>e.type!=='rollPhase64'),currentDiameter:x[8]??'',useStartDate:date(x[9]),coatingStatus:x[10]||'',orderExpectedDeliveryDate:date(x[11]),assemblyInstructionDue:typeof x[12]==='number'?date(x[12]):String(x[12]??''),useEndDate:date(x[13]),isActiveThreeSet:flag(x[14]),nextAssemblyPlanned:flag(x[15])};
  fail(/^\d+$/.test(r.id)&&/^#?(?:[2-9]|1[0-7])-\d+$/.test(r.name)&&r.updatedAt&&r.status,'個体不正');
  fail(r.currentDiameter===''||Number(r.currentDiameter)>0,'径不正');return r
 });
 fail(rows.length>0&&new Set(rows.map(r=>String(r.id))).size===rows.length&&new Set(rows.map(r=>r.name)).size===rows.length,'空または重複');
 return {format:'roll-v65-local-1',created:date(stamp,true),count:rows.length,events:rows.reduce((n,r)=>n+r.history.length,0),deletedCount:0,rows,deleted:[]}
}
// Inclusive rolling 30 JST dates. Month-end snapshots additionally survive until their anniversary.
function expires67(day,today){
 const d=new Date(day+'T00:00:00Z'),n=new Date(today+'T00:00:00Z');
 if(!Number.isFinite(+d)||!Number.isFinite(+n)||d.toISOString().slice(0,10)!==day||n.toISOString().slice(0,10)!==today||d>=n)return false;
 const last=new Date(+d+86400000).getUTCDate()===1;
 return last?n>=new Date(Date.UTC(d.getUTCFullYear()+1,d.getUTCMonth()+1,0)):n-d>=30*86400000
}
'use strict';
const RollArchive=(()=>{
 const format='roll-v65-local-1';
 function validate(data){
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  check(data?.format===format && Number.isFinite(Date.parse(data.created)), '対象形式または保存日時が不正です');
  const {rows,deleted}=data;
  check(Array.isArray(rows)&&rows.length>0&&rows.length===data.count,'保存件数に不一致があります');
  check(Array.isArray(deleted)&&deleted.length===data.deletedCount,'削除待ち件数に不一致があります');
  const ids=new Set(),names=new Set();let events=0;
  for(const r of rows){
   check(r&&String(r.id??'').trim()&&typeof r.name==='string'&&r.name.trim()&&typeof r.status==='string'&&r.status.trim(),'ID・名称・状態が不足しています');
   check(!ids.has(String(r.id))&&!names.has(r.name.trim()),'重複するIDまたはロール名があります');
   ids.add(String(r.id));names.add(r.name.trim());
   check(Object.hasOwn(r,'currentDiameter')&&((r.currentDiameter===''||r.currentDiameter===null)||(['string','number'].includes(typeof r.currentDiameter)&&Number.isFinite(+r.currentDiameter)&&+r.currentDiameter>0)),'現在径を確認してください');
   check(Array.isArray(r.history)&&r.history.every(e=>e&&typeof e==='object'&&typeof e.type==='string'&&Number.isFinite(Date.parse(e.at))),'履歴が不足または不正です');
   events+=r.history.length;
  }
  check(events===data.events,'履歴件数が不一致です');
  check(deleted.every(id=>['string','number'].includes(typeof id)&&String(id).trim()&&!ids.has(String(id)))&&new Set(deleted.map(String)).size===deleted.length,'削除待ちのIDに矛盾があります');
  return data;
 }
 function pack(rows,deleted){
  return JSON.stringify(validate({format,created:new Date().toISOString(),count:rows.length,events:rows.reduce((s,r)=>s+(r?.history?.length||0),0),deletedCount:deleted.length,rows,deleted}),null,2);
 }
 function preview(source){return validate(JSON.parse(source))}
 return {pack,preview};
})();
const statuses=['オンライン','新品予備（組込完了）','新品予備（組替可能）','新品予備保管','改削行き（搬出可能）','改削中','中古予備（バラシ前）','廃却待ち（ラック保管）','ロール溶射中','発注済み（納入待ち）','廃棄'];
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
function parseFile(str){
 const d=RollArchive.preview(str), online=new Set(),names=new Set();
 const inspect=(v,depth=0)=>{
  check(depth<24,'階層が深すぎます');
  if(v&&typeof v==='object')for(const [key,child] of Object.entries(v)){
   check(!['__proto__','constructor','prototype'].includes(key)&&!key.includes('<'),'未対応の項目です');
   inspect(child,depth+1)
  }
  if(typeof v==='string')check(!/<[a-z!/?]/i.test(v),'HTMLを含む項目は読み込めません')
 };
 inspect(d);
 check(d.deleted.every(id=>/^\d+$/.test(id)),'削除待ちIDが不正です');
 for(const r of d.rows){
  check(r.memo==null||typeof r.memo==='string','メモの形式が不正です');
  check(["number","string"].includes(typeof r.id)&&/^\d+$/.test(r.id)&&/^#?(?:[2-9]|1[0-7])-\d+$/.test(r.name),'個体番号またはIDが不正です');
  const name=r.name.replace(/^#/,'');check(!names.has(name),'ロール番号が重複しています');names.add(name);
  check(statuses.includes(r.status),'未対応のステータスです');
  check(typeof r.updatedAt==='string'&&Number.isFinite(Date.parse(r.updatedAt)),'更新日時が不正です');
  check(r.workProgress&&typeof r.workProgress==='object'&&!Array.isArray(r.workProgress),'作業進捗がありません');
  check(typeof r.isActiveThreeSet==='boolean'&&typeof r.nextAssemblyPlanned==='boolean'&&(!r.nextAssemblyPlanned||r.isActiveThreeSet),'運用枠を確認してください');
  if(r.status==='オンライン'){const stand=name.split('-')[0];check(!online.has(stand),'オンラインが重複しています');online.add(stand)}
 }
 return d
}
if(typeof module!=="undefined")module.exports={rollSnapshot67,expires67,parseFile};
