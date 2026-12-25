'use strict';
const Roll65=(()=>{
 const $=id=>document.getElementById(id), esc=x=>escapeHtml(String(x??'')), fmt=format=>Number(format).toFixed(1);
 let filter=false, receipt=null, baseline=null, undo=null, busy=false;
 const key=r=>String(r.id), signature=r=>stableStringify(getRoleVerificationSnapshot(r));
 const group=(rows,r)=>stableStringify(getSortedVerificationSnapshots(rows.filter(x=>getStandKey(x.name)===getStandKey(r.name))));
 function phase(r){
  if([DISCARDED_STATUS,ORDERED_WAITING_STATUS,REWORK_READY_STATUS,REWORKING_STATUS,SPRAYING_STATUS].includes(r.status))return '';
  const h=normalizeRoleHistory(r).slice().sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  let start=-1,returned=false,checked=false;
  const cancelled=new Set(h.filter(e=>e.type==='undo65').map(e=>e.before));
  for(const e of h){
   if(e.type!=='status'||cancelled.has(e.at)||e.reason==='直前の変更を取り消し')continue;
   if(e.after===REWORKING_STATUS||(e.after===SPRAYING_STATUS&&(start<0||returned))){start=Date.parse(e.at);returned=false}
   if(start<0&&[REWORKING_STATUS,SPRAYING_STATUS].includes(e.before))start=Date.parse(e.at);
   if(start>=0&&/^新品予備|^オンライン/.test(e.after))returned=true;
  }
  if(!(start>=0&&returned))return '';
  checked=h.some(e=>Date.parse(e.at)>=start&&(['diameter','diameterCheck65'].includes(e.type)));
  return checked&&Number(r.currentDiameter)>0?'ok':[ONLINE_STATUS,NEW_INSTALLED_STATUS].includes(r.status)?'red':'amber';
 }
 const needs=r=>['red','amber'].includes(phase(r));
 function button(r){
  const s=phase(r);
  return '<button type="button" data-act="diam65" class="diam65 '+s+'" aria-label="'+esc(r.name)+' の径を確認">'+esc(formatCurrentDiameter(r.currentDiameter))+(s?'<small>'+(s==='ok'?'✓ 径確認済み':'⚠ 径を確認')+'</small>':'')+'</button>';
 }
 function compare(r,n,reason){
  const old=Number(r.currentDiameter), k=getStandKey(r.name), master=getStandMaster(k), cut=getCuttingMaster(k);
  if(!Number.isFinite(n)||n<=0||Math.abs(n*10-Math.round(n*10))>1e-7)return {error:'径を正の数で小数第1位まで入力してください'};
  if(+master?.newDiameter>0&&n>+master.newDiameter)return {error:'新品径 '+master.newDiameter+' mm を超えています。番号と桁を確認してください'};
  if(old===n)return {same:true};
  if(!reason)return {error:'径変更理由を選択してください'};
  const diff=+(old-n).toFixed(1);
  if(old>0&&reason==='改削'&&diff<0)return {error:'前回より '+fmt(-diff)+' mm 大きい値です。ロール番号と実測径を確認してください'};
  const warnings=[];
  if(n<=Number(master?.scrapDiameter))warnings.push('廃却径以下です。使用可否を確認してください');
  if(old>0&&reason==='改削'){
   const avg=cut?.active&&+cut.actualSampleCount>=3&&(+cut.recentAverageCutMm||+cut.actualAverageCutMm);
   const ref=avg||(cut?.active&&+cut.standardCutMm);
   if(ref>0&&diff>=ref*1.5)warnings.push('改削量 '+fmt(diff)+' mm は'+(avg?'同スタンド実績平均':'標準改削量')+' '+fmt(ref)+' mm の1.5倍以上です。実測値を再確認してください');
  }
  if(old>0&&reason!=='改削'&&diff<0)warnings.push('前回より径が増えます。訂正内容を確認してください');
  return {diff:old>0?diff:null,warning:warnings.join('　')};
 }
 function approve(r,n,reason){
  const c=compare(r,n,reason);
  if(c.error){alert(c.error);return false}
  return !c.warning||confirm(r.name+'　'+c.warning+'\nこの値を記録しますか？');
 }
 function life(r){
  const d=getRemainingDiameterInfo(r), p=getPurchasePlanningInfo(r.status===ONLINE_STATUS?r:{...r,useStartDate:''}),m=getCuttingMaster(getStandKey(r.name));
  const due=p?.purchaseDecisionDate;
  return '<div class="life65"><strong>寿命・購入の目安'+(needs(r)?'（前回登録径で試算）':'')+'</strong><div>廃却径　'+(d?'φ'+fmt(d.scrapDiameter):'未登録')+'　 残り改削　'+(d?.remainingCutCount!=null?Math.max(0,d.remainingCutCount)+'回':'未算出')+'</div><div>購入判断　'+(d?.isScrapArea?'廃却径以下・要確認':due?esc(due):'未算出')+'</div>'+(due?'<small>オンラインは使用開始日、予備は本日を起点に、使用月数と調達期間から試算</small>':'')+(m?.active&&+m.actualSampleCount>0?'<div>同スタンド実績 '+esc(m.actualSampleCount)+'件　平均 '+fmt(+m.recentAverageCutMm||+m.actualAverageCutMm)+' mm</div>':'')+'</div>';
 }
 function open(r){
  if(!r)return;
  const stored=getStoredRolesSnapshot(),original=signature(r), d=document.createElement('dialog');
  d.id='panel65';d.setAttribute('aria-label','改削後の径を確認');
  d.innerHTML='<button type="button" id="close65" aria-label="閉じる">×</button><h2>改削後の径を確認</h2><h3>'+esc(r.name)+'</h3><div class="prev65">前回登録径 <b>'+esc(formatCurrentDiameter(r.currentDiameter))+' mm</b></div><form><label for="mm65">今回の実測径（mm）</label><input id="mm65" type="text" inputmode="decimal" autocomplete="off" placeholder="実測値を入力"><div role="status" id="msg65"></div><fieldset><legend>理由</legend>'+['改削','計測修正','入力ミス修正'].map((v,i)=>'<label><input type="radio" name="reason" value="'+v+'" '+(!i?'checked':'')+'>'+v+'</label>').join('')+'</fieldset><button id="submit65" disabled>確認して保存</button><button id="same65" type="button">同じ径で確認済みにする</button></form>'+life(r);
  document.body.append(d);d.onclose=()=>d.remove();$('close65').onclick=()=>d.close();
  const f=d.querySelector('form'), input=$('mm65'),msg=$('msg65'),same=$('same65'),submit=$('submit65');
  function refresh(){
   const raw=input.value.trim().normalize('NFKC'), n=/^\d+(\.\d)?$/.test(raw)?Number(raw):NaN;
   const c=compare(r,n,f.elements.reason.value);
   same.hidden=!(+r.currentDiameter>0&&(!raw||c.same));
   submit.disabled=!raw||!!c.error||!!c.same;
   input.setAttribute('aria-invalid',String(!!raw&&!!c.error));
   msg.className=c.error?'err':c.warning?'warn':'';
   msg.textContent=!raw?'':c.error||c.warning||(c.same?'前回と同じ径です':c.diff==null?'初回登録':(f.elements.reason.value==='改削'?'改削量　':'前回との差（前回 − 今回）　')+fmt(c.diff)+' mm');
   return n;
  }
  function save(equal){
   const item=roles.find(x=>key(x)===key(r));
   if(!item||signature(item)!==original||getStoredRolesSnapshot()!==stored){alert('データが変わりました。再読込後に確認してください');return}
   const value=refresh(),reason=f.elements.reason.value;
   if(!getSelectedOperator()){d.close();warnIfOperatorMissing();return}
   if(equal?(same.hidden||!confirm(r.name+' の実測径が '+formatCurrentDiameter(r.currentDiameter)+' mm であることを確認しましたか？')):(submit.disabled||!approve(r,value,reason)))return;
   const before=item.currentDiameter,at=new Date().toISOString(),next=structuredClone(item);
   next.updatedAt=at;
   if(!equal)next.currentDiameter=value;
   addRoleHistoryEntry(next,equal?'diameterCheck65':'diameter',equal?'実測径確認（同径）':'現在径変更',formatCurrentDiameter(before),formatCurrentDiameter(next.currentDiameter),at,{force:true,reason:equal?'同径確認':reason});
   const prior=roles;roles=roles.map(x=>x===item?next:x);
   try{saveLocalRoles()}catch(e){roles=prior;alert('保存できませんでした。入力内容を控えてください');return}
   undo=null;d.close();renderRoles();
   if(!equal&&reason==='改削'&&+before>0)appendWorkHistoryEvent(buildWorkHistoryDiameterEvent(next,before,value,at)).then(ok=>{if(!ok)showToast('作業履歴への記録に失敗しました')});
   if(!equal&&reason==='入力ミス修正')invalidateLatestCuttingHistoryForInputCorrection(buildCuttingHistoryInputCorrectionInvalidationEvent(next,before,value,at)).then(ok=>{if(!ok)showToast('改削履歴の無効化に失敗しました')});
   syncRoles();
  }
  f.oninput=refresh;f.onsubmit=e=>{e.preventDefault();save(false)};same.onclick=()=>save(true);refresh();d.showModal();
 }
 async function loadReceipt(){
  try{
   const response=await Roll66.request(SHEETS_ENDPOINT+'?action=debug-last-save&t='+Date.now(),{cache:'no-store'});
   const data=await response.json(), info=normalizeGasSaveDebug(data.debug);
   if(data.success&&info&&info.writtenRoleCount>0&&Date.parse(info.savedAt)>(Date.parse(receipt)||0)){receipt=info.savedAt;draw()}
  }catch{/* A missing receipt must not prevent loading the ledger. */}
 }
 function seen(rows,posted=false){
  baseline=new Map(rows.map(r=>[key(r),signature(r)]));
  if(posted){
   const debug=normalizeGasSaveDebug(lastGasSaveDebug);
   receipt=debug?.writtenRoleCount===rows.length&&Date.parse(debug.savedAt)>0?debug.savedAt:null;
   if(undo&&group(rows,undo.before)===undo.after)undo.verified=true;
  }
  draw();
 }
 function draw(){
  if(!$('strip65'))return;
  const count=roles.filter(needs).length;
  $('filter65').textContent='径未確認 '+count;
  $('filter65').setAttribute('aria-pressed',String(filter));
  const n=baseline?roles.filter(r=>baseline.get(key(r))!==signature(r)).length+getDeletedRoleIds().length:null;
  const b=$('syncInfo65');
  b.textContent=(baseline?'台帳 '+baseline.size+'件':'台帳 未照合')+'　'+(n===null?'未送信 未確認':'未送信 '+n+'件')+(receipt?'　台帳書込 '+formatLastSyncAt(receipt).slice(5,16):'　台帳書込日時不明');
  if(Roll66.held)b.textContent='復元中・台帳との送受信停止';b.className=n||!baseline?'waiting':'';
  const u=$('undo65');
  u.hidden=!undo||Date.now()>undo.expires||undo.operator!==getSelectedOperator()?.id;
  if(!u.hidden){u.textContent='↶ '+undo.before.name+' の変更を戻す';u.disabled=!undo.verified||isSyncing||busy}
 }
 function remember(before,r,multi){
  undo=null;
  if(multi||before.status===r.status||[before.status,r.status].includes(ONLINE_STATUS)||before.name!==r.name||before.memo!==r.memo||normalizeCurrentDiameter(before.currentDiameter)!==normalizeCurrentDiameter(r.currentDiameter))return;
  undo={before,after:group(roles,r),at:r.updatedAt,status:r.status,operator:getSelectedOperator()?.id,expires:Date.now()+120000};
  setTimeout(draw,120100);
 }
 function reverse(ticket,local,remote){
  const b=ticket.before;
  if(ticket!==undo||!ticket.verified||Date.now()>ticket.expires||ticket.operator!==getSelectedOperator()?.id||group(remote,b)!==ticket.after||group(local,b)!==ticket.after||group(roles,b)!==ticket.after)
   throw Error('取り消しを中止しました。台帳の変更・担当者・期限を確認してください。');
  const r=local.find(x=>key(x)===key(b));
  const prev=structuredClone(b);
  if(Date.parse(r.updatedAt)>=Date.now())throw Error('端末の時刻を確認してください。取り消しは実行していません。');
  prev.history=r.history.slice();prev.updatedAt=new Date().toISOString();
  addRoleHistoryEntry(prev,'status','ステータス取消',r.status,b.status,prev.updatedAt,{reason:'直前の変更を取り消し'});
  addRoleHistoryEntry(prev,'undo65','取消対象の更新日時',ticket.at,prev.updatedAt,prev.updatedAt,{force:true});
  local[local.indexOf(r)]=prev;
 }
 async function revert(){
  if(!undo||!undo.verified||busy||isSyncing||warnIfOperatorMissing())return;
  const t=undo;
  if(!confirm(t.before.name+'　'+t.status+' → '+t.before.status+'\nこの編集で変わった日付なども戻し、取消履歴を残します。よろしいですか？'))return;
  busy=true;
  try{await syncRoles({undo65:t})}finally{busy=false;undo=null;draw()}
 }
 return {loadReceipt,open,button,needs,phase,approve,compare,seen,draw,reverse,revert,remember,get filter(){return filter},set filter(v){filter=v}};
})();
