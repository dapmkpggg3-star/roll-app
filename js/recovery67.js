const Roll66=(()=>{
 const raw=window.localStorage,K='roll66.isolated',lockName='roll66.sync',start=raw.getItem(K);
 let snapshot=start,changing=false;
 const held=start!==null;
 const stale=()=>changing||raw.getItem(K)!==snapshot;
 const blocked=()=>held||stale();
 const checkLive=()=>{if(stale())throw Error('別の画面で変更されました。再読み込みしてください。')};
 const read=()=>JSON.parse(snapshot).values;
 const storage={
  getItem(k){checkLive();if(!held||k==='isLoggedIn')return raw.getItem(k);return read()[k]??null},
  setItem(k,v){write(k,String(v))},removeItem(k){write(k,null)},
  keys(){checkLive();return held?Object.keys(read()):Object.keys(raw)}
 };
 function write(k,v){
  checkLive();
  if(!held||k==='isLoggedIn')return v===null?raw.removeItem(k):raw.setItem(k,v);
  const obj=JSON.parse(snapshot);
  if(v===null)delete obj.values[k];else obj.values[k]=v;
  const next=JSON.stringify(obj);raw.setItem(K,next);snapshot=next;
 }
 async function request(...args){
  const send=()=>{if(blocked())throw Error('復元中は台帳との通信を停止します');return window.fetch(...args)};
  if(blocked())throw Error('同期停止中');
  return navigator.locks?navigator.locks.request(lockName,{mode:'shared'},send):send()
 }
 function signature(){return JSON.stringify([storage.getItem('roles'),storage.getItem('deletedRoleIds'),JSON.stringify(roles)])}
 async function switchMode(data,expected){
  if(!navigator.locks)throw Error('この環境では安全に切り替えられません。対応ブラウザで開いてください。');
  await navigator.locks.request(lockName,{ifAvailable:true},lock=>{
   if(!lock||isSyncing)throw Error('通信中です。完了後に再度お試しください。');
   checkLive();
   if(signature()!==expected)throw Error('端末データが変わりました。再度差分を確認してください。');
   if(data){
    if(held)throw Error('先に通常画面に戻ってください');
    const d=parseFile(JSON.stringify(data));
    const next=JSON.stringify({token:crypto.randomUUID(),created:d.created,values:{roles:JSON.stringify(d.rows),deletedRoleIds:JSON.stringify(d.deleted)}});
    raw.setItem(K,next);
    if(raw.getItem(K)!==next)throw Error('復元内容の照合失敗。再読込してください。');
   }else{
    if(!held)throw Error('復元中ではありません');
    raw.removeItem(K)
   }
   changing=true;location.reload()
  })
 }
 function staleView(){
  if(!changing&&stale()){
   document.body.inert=true;
   const d=document.createElement('dialog');d.textContent='別の画面で復元状態が変わりました。再読み込みしてください。';
   const b=document.createElement('button');b.textContent='再読み込み';b.onclick=()=>location.reload();d.append(b);document.body.append(d);d.showModal()
  }
 }
 if(held)window.addEventListener('load',()=>{
  if(document.getElementById('held66')||raw.getItem('isLoggedIn')!=='true')return;
  const b=document.createElement('button');b.type='button';b.textContent='復元画面が開かない場合は元に戻す';
  b.style.cssText='position:fixed;bottom:10px;left:10px;z-index:999999;padding:14px;background:#ffdf9a';
  b.onclick=()=>{if(!stale()&&confirm('復元コピーを消去し元の端末データに戻りますか？')){raw.removeItem(K);changing=true;location.reload()}};
  document.body.append(b)
 });
 window.addEventListener('storage',e=>{if(e.key===K||e.key===null)staleView()});
 window.addEventListener('pageshow',staleView);
 return {held,storage,blocked,request,signature,switchMode}
})();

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
const diff=(a,b)=>{
 const index=x=>new Map((x?.rows||[]).map(r=>[String(r.id),r])),src=index(a),dest=index(b),lines=[];
 for(const [id,r] of dest){
  const old=src.get(id);
  if(!old){lines.push([r.name,'追加',r.status]);continue}
  const fields=[...new Set([...Object.keys(old),...Object.keys(r)])].filter(k=>JSON.stringify(old[k])!==JSON.stringify(r[k]));
  if(!fields.length)continue;
  const label={status:'状態',currentDiameter:'径',memo:'メモ',history:'履歴',workProgress:'作業進捗',updatedAt:'更新日時',name:'番号',isActiveThreeSet:'運用枠',nextAssemblyPlanned:'次回組込',useStartDate:'使用開始',useEndDate:'使用終了',assemblyInstructionDue:'組替期限'};
  const details=fields.map(k=>(label[k]||k)+(['status','currentDiameter','name','assemblyInstructionDue'].includes(k)?' '+(old[k]||'空欄')+' → '+(r[k]||'空欄'):'')).join('、');
  lines.push([r.name,Date.parse(old.updatedAt)>Date.parse(r.updatedAt)?'旧版へ戻る':'変更',details]);
 }
 for(const [id,r] of src)if(!dest.has(id))lines.push([r.name,'除外','復元ファイルにない個体']);
 if(JSON.stringify(a?.deleted||[])!==JSON.stringify(b.deleted))lines.push(['削除待ち','変更',(a?.deleted||[]).join('・')+' → '+(b.deleted.join('・')||'なし')]);
 return lines;
};
function archiveMenu66(){
 const dialog=document.getElementById('archive66');
 if(dialog.open)return;
 const held=Roll66.held;
 dialog.innerHTML='<h2>バックアップと復元</h2><p id="cloud67" role="status" style="white-space:pre-line;line-height:1.65;background:#eff6ff;color:#153650;padding:12px;border-radius:10px"></p><p id="summary66"></p><button id="save66">JSONを保存</button>'+
 (held?'<p>復元中は台帳との送受信を停止しています。変更を残す場合は先にJSONを保存してください。</p><button id="exit66">復元を終了し元のデータに戻る</button>':
 '<p>信頼できる端末バックアップ（JSON）を選択してください。現在のデータを残して、復元したコピーを開きます。Google台帳には送信しません。</p><input type="file" id="file66" accept=".json"><button id="latest66">端末の自動控えを確認</button><small>自動控えはロール一覧のみ。削除待ちIDは引き継ぎません。</small>')+
 '<p role="status" id="note66"></p><section id="review66" hidden><div id="changes66"></div><label><input type="checkbox" id="ok66"> 差分を確認しました</label><button id="apply66" disabled>同期を停止して復元</button></section><button id="cancel66">閉じる</button>';
 const $=id=>dialog.querySelector('#'+id),note=s=>$('note66').textContent=s;
 const warn=e=>note(e.name==='QuotaExceededError'?'容量不足で復元できません。元のデータは保持しています。':e instanceof SyntaxError?'ファイルを読み取れません。':e.message);
 $('summary66').textContent=(held?'復元中・同期停止中　':'現在の端末　')+roles.length+'件 ／ 履歴 '+roles.reduce((s,r)=>s+r.history.length,0)+'件';
 $('cancel66').onclick=()=>dialog.close();
 $('save66').onclick=()=>{try{
  const json=RollArchive.pack(roles,JSON.parse(Roll66.storage.getItem('deletedRoleIds')||'[]'));parseFile(json);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.download=(held?'restored-':'roll-')+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);note('ダウンロード先を確認してください。')
 }catch(e){warn(e)}};
 $('cloud67').textContent=Backup67.describe();Backup67.refresh();dialog.showModal();
 if(held){
  $('exit66').onclick=()=>{const sig=Roll66.signature();if(confirm('復元コピーとその編集を消去し、元の端末データで通常の同期に戻りますか？'))Roll66.switchMode(null,sig).catch(warn)};return
 }
 let generation=0;
 async function stage(load,auto){
  const n=++generation;$('review66').hidden=true;$('ok66').checked=false;$('apply66').disabled=true;note('照合中');
  try{
   const text=await load();if(n!==generation||!dialog.open)return;
   const d=parseFile(text),sig=Roll66.signature();
   const changes=diff({rows:roles,deleted:JSON.parse(Roll66.storage.getItem('deletedRoleIds')||'[]')},d);
   note((auto?'自動控え':new Date(d.created).toLocaleString('ja-JP'))+' ／ '+d.count+'件・履歴'+d.events+'件・削除待ち'+d.deletedCount+'件 ／ 差分'+changes.length+'件・除外'+changes.filter(x=>x[1]==='除外').length+'件');
   if(!changes.length)return;
   const box=$('changes66');box.replaceChildren();
   for(const row of changes){const p=document.createElement('p');p.textContent=row.join('　');box.append(p)}
   $('review66').hidden=false;
   $('ok66').onchange=()=>$('apply66').disabled=!$('ok66').checked;
   $('apply66').onclick=async()=>{if(!$('ok66').checked||n!==generation)return;
    $('apply66').disabled=true;try{await Roll66.switchMode(d,sig)}catch(e){warn(e);$('review66').hidden=true}}
  }catch(e){if(n===generation)warn(e)}
 }
 dialog.onclose=()=>{generation++};
 $('file66').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)stage(()=>{if(f.size>15728640)throw Error('15MB以下のファイルを選択してください');return f.text()})};
 $('latest66').onclick=()=>stage(()=>{const s=Roll66.storage.getItem('roles_backup_latest');if(!s)throw Error('自動控えがありません');return RollArchive.pack(JSON.parse(s),[])},true)
}

const Backup67=(()=>{
 let state=null,offline=false,running=false,lastRenderedWarning='';
 function dayAt(ms){return new Date(ms+9*3600000).toISOString().slice(0,10)}
 function problem(data,now=Date.now()){
  if(!data)return '';
  if(!data.ok)return 'Googleドライブへの保存・照合に失敗';
  const deadline=dayAt(now-23.5*3600000);
  return data.day<deadline?'予定時刻を過ぎても完了記録がありません':''
 }
 function describe(){
  if(Roll66.held)return '復元中のため自動保存の確認を停止しています。';
  const msg=problem(state);
  const stamp=state?.savedAt?new Date(Date.parse(state.savedAt)+32400000).toISOString().slice(0,16).replace('T',' ').replaceAll('-','/'):'';
  return (stamp?'最終保存（照合済み）\n'+stamp+' JST':'自動保存　'+(offline||state?'日時未確認':'照合中…'))+
   (msg?'\n'+msg:'')+(offline?'　通信または応答を確認できず、最新状況は未確認です。':'')+
   '\n毎日21時30分ごろ（日本時間）\n保管期間　通常30日／月末1年\n台帳に未同期の編集は含みません。'
 }
 async function refresh(){
  if(running||Roll66.blocked()||Roll66.storage.getItem('isLoggedIn')!=='true')return;
  running=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  try{
   const res=await Roll66.request('https://script.google.com/macros/s/AKfycbzhkC6DNS26AA0HccekNqwelSW9I47RWpl8LAd-PcJZnbGo6cUNgd4rJUzKgR8Jr8K9bw/exec?t='+Math.floor(Date.now()/300000),{cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit',signal:controller.signal});
   if(!res.ok)throw Error();
   const d=await res.json();
   if(typeof d.ok!=='boolean'||typeof d.savedAt!=='string'||new Date(d.savedAt).toISOString()!==d.savedAt||Date.parse(d.savedAt)>Date.now()+60000||(state&&d.savedAt<state.savedAt))throw Error();
   state={day:dayAt(Date.parse(d.savedAt)),savedAt:d.savedAt,ok:d.ok};offline=false;
  }catch{offline=true}finally{
   clearTimeout(timeout);running=false;
   if(!Roll66.blocked()){
    const b=document.getElementById('daily68');
    if(b){
     const warn=problem(state);
     b.hidden=false;
     b.textContent='自動保存 '+(offline?'未確認':warn?'要確認':new Date(Date.parse(state.savedAt)+32400000).toISOString().slice(5,16).replace('T',' ').replace('-','/'));
     b.title=describe();
     b.style.color=(offline||warn)?'#924000':'#075d50';
     b.style.background=(offline||warn)?'#fff3da':'#edf9f5';
    }
    const el=document.getElementById('cloud67');if(el)el.textContent=describe();
    const main=document.getElementById('main-screen');
    if(lastRenderedWarning!==problem(state)&&document.getElementById('stands61')&&main&&main.style.display!=='none')renderRoles()
   }
  }
 }
 window.addEventListener('online',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 setInterval(()=>{if(!document.hidden)refresh()},900000);
 return {problem,refresh,describe,issue:()=>Roll66.held?'':problem(state),markRendered:warning=>{lastRenderedWarning=warning}}
})();
