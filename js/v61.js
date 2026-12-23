// The roll list uses the same records and handlers as the management panels.
// A fit check is transient and specific to this operator, size and stand snapshot.
window.Roll61 = (() => {
 const $ = id => document.getElementById(id);
 const esc = v => escapeHtml(String(v ?? ''));
 const checks = new Map(), expanded = new Set(), folded = new Set();
 let activeSize = '', saved = false, mode = '', syncLabel='同期未確認', syncKind='', openCheck;
 const stand = r => getStandKey(r.name) || '?';
 const artwork = {
  mark:'M5 3h14a3 3 0 0 1 0 6H5a3 3 0 0 1 0-6ZM5 9h14a3 3 0 0 1 0 6H5a3 3 0 0 1 0-6ZM5 15h14a3 3 0 0 1 0 6H5a3 3 0 0 1 0-6ZM6 6h.5M18 12h.5M6 18h.5',
  edit:'m4 16 12-12a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  clock:'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l4 2',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
  board:'M8 5H4v16h16V5h-4M8 3h8v4H8zM8 12h8M8 16h6',
  alert:'M11 4 2 20h20L13 4q-1-2-2 0ZM12 9v5M12 17h.1',
  more:'M4 12h.5M12 12h.5M20 12h.5',down:'m6 9 6 6 6-6',
  cloud:'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 0 9ZM9 12l2 2 4-4'
 };
 const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==='more'?3.5:2)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+artwork[name]+'"/></svg>';
 const btn = (a,label,cls='') => '<button type="button" class="'+cls+'" data-act="'+a+'">'+label+'</button>';
 function boot(){
  const main=$('main-screen');
  if(!main || $('bar61'))return;
  if(!document.querySelector('link[href*="v61.css"]')?.sheet)return;
  window.addEventListener('storage',ev=>{
   if(ev.key==='roles'||ev.key===null){checks.clear();renderRoles();saved=false;message('別の画面で端末データが変わりました。編集中の内容を控え、再読込してください。',true)}
  });
  window.addEventListener('offline',()=>status('オフライン','error'));
  window.addEventListener('online',()=>status('同期未確認'));
  let lastDate=getTodayDateString();
  setInterval(()=>{if(lastDate!==getTodayDateString()){lastDate=getTodayDateString();resetChecks()}},60000);
  main.insertAdjacentHTML('afterbegin', `<div class="ui61" id="bar61">
   <strong>${icon('mark')}ロール管理 <small>v62</small></strong>
   <nav>${btn('list',icon('list')+'<span class="desk">ロールステータス</span><span class="phone">一覧</span>')}${btn('board',icon('board')+'組替指示')}${btn('issues',icon('alert')+'要対応<b id="count61"></b>')}${btn('more',icon('more')+'その他')}</nav>
   <div id="who61"></div>${btn('sync','<span id="saved61"></span>'+icon('cloud')+'<span id="sync61" aria-live="polite">同期未確認</span>','state61')}
   </div><div id="notice61" class="ui61" hidden></div>`);
  $('who61').append($('operator-select').parentElement);
  const content=main.querySelector('.content'), toolbar=content.querySelector('.search-bar');
  toolbar.insertAdjacentHTML('beforebegin', `<div class="ui61" id="tools61">
   <select id="jump61" aria-label="スタンド選択"><option value="">スタンド選択</option>${STAND_RISK_STANDS.map(k=>'<option value="'+k+'">#'+k+'st</option>').join('')}</select>
   <label><input type="checkbox" id="only61"> 要対応のみ</label><button type="button" class="phone" data-act="tools" aria-label="検索とサイズ指定"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>検索</button>
   <select id="size61" aria-label="適合確認の対象サイズ"><option value="">サイズ指定</option><option>D10</option><option>D13</option></select>
   ${btn('filter','絞り込み')}${btn('new','＋ 新規')}<div id="stats61"></div></div>`);
  $('tools61').prepend($('role-search'));
  $('role-search').placeholder='ロール番号・メモを検索';
  $('last-sync-time').insertAdjacentHTML('afterend','<div id="stands61" class="ui61"></div>');
  const extra=document.createElement('div');extra.id='extra61';content.prepend(extra);
  for(const el of [...content.children]){
   if(el===extra || el.id==='workshop-board'||el.id==='tools61')continue;
   if(el===toolbar)break;
   extra.append(el);
  }
  extra.prepend(main.querySelector('.header'));
  extra.insertAdjacentHTML('afterbegin','<div class="ui61" id="options61">'+btn('export','CSVエクスポート')+btn('retry','スプレッドシートと同期')+btn('settings','管理者設定・取込・復元')+btn('list','一覧に戻る')+'</div>');
  main.insertAdjacentHTML('beforeend','<dialog id="detail61" class="ui61"></dialog>');
  main.querySelector('.table-container').id='old61';
  $('jump61').onchange=e=>{watchStandFilter=e.target.value||null;renderRoles();window.scrollTo(0,0)};
  $('only61').onchange=()=>{renderRoles();window.scrollTo(0,0)};
  $('size61').onchange=e=>{activeSize=e.target.value;resetChecks()};
  $('operator-select').addEventListener('change',resetChecks);
  main.addEventListener('click',click);
  main.addEventListener('change',e=>{
   if(e.target.id==='status-filter'||e.target.id==='memo-only-filter') $('tools61').classList.add('unfold');
  });
  main.classList.add('ready61');
  nav();
 }
 function nav(){
  if(!$('bar61'))return;
  const main=$('main-screen');
  main.classList.toggle('more61',mode==='more');
  for(const b of $('bar61').querySelectorAll('nav button')) b.setAttribute('aria-pressed',String(b.dataset.act===(isWorkshopBoardOpen?'board':mode==='more'?'more':$('only61').checked?'issues':'list')));
 }
 function resetChecks(){checks.clear();renderRoles()}
 function fingerprint(k){
  return JSON.stringify([getSelectedOperator()?.id,activeSize,getTodayDateString(),roles.filter(x=>stand(x)===k).slice().sort(compareRolesByStandRole)]);
 }
 function canCheck(r){
  const k=stand(r);
  return STAND_RISK_STANDS.includes(k) && (r.status===NEW_INSTALLED_STATUS || (+k>=12 && isUsedSpareStatus(r.status))) &&
    !getCoatingStatusDisplay(r)?.isWarning && Number(r.currentDiameter)>0 &&
    Number(r.currentDiameter)>Number(getRemainingDiameterInfo(r)?.scrapDiameter || REWORK_JUDGMENT_SCRAP_DIAMETERS[k] || 0) &&
    window.RollOnlineSafety.diagnoseStandOnlineState(roles,k).onlineRoleIsActiveThreeSet;
 }
 function ready(r){
  const prior=checks.get(String(r.id));
  if(prior&&prior!==fingerprint(stand(r)))checks.delete(String(r.id));
  if(+stand(r)===17)return false;
  return !!prior && !!activeSize && canCheck(r) && prior===fingerprint(stand(r));
 }
 function status(label,kind=''){
  syncLabel=label;syncKind=kind;
  if(!$('bar61'))return;
  $('saved61').textContent=saved?'✓ 端末保存済み':'';
  $('sync61').textContent=label;
  $('sync61').parentElement.dataset.state=kind;
 }
 function local(){saved=true;status('未同期','pending')}
 function fail(){saved=false;status('保存失敗','error')}
 function message(m,error){
  if(!$('bar61')||m.startsWith('担当者'))return;
  const networkError=m==='Failed to fetch'||m.includes('オフライン');
  if(m==='Failed to fetch')m='通信できませんでした。接続と同期状況を確認してください。';
  if(error){
   if(syncLabel!=='保存失敗')status(m.includes('保留')?'読込保留':networkError?'通信失敗':'要確認','error');
   $('notice61').hidden=false;$('notice61').textContent=m;
   $('notice61').append(document.createTextNode(' '));
   $('notice61').insertAdjacentHTML('beforeend',btn('sync',pending62.length?'差分を確認':'同期状況を確認'));
  }else if(m.includes('同期しました') || m.includes('読み込みました')){
   $('notice61').hidden=true;
   if(m.includes('同期しました')) status('同期完了 '+new Date().toTimeString().slice(0,5),'done');
   else status('台帳読込済み','done');
  }
 }
 function meta(r){
  const type=r.status;
  const names={[NEW_READY_STATUS]:'組替可能',[NEW_INSTALLED_STATUS]:'新品予備・組込完了',[USED_STANDBY_STATUS]:'中古予備',[REWORK_READY_STATUS]:'改削行き'};
  const rank=[ONLINE_STATUS,NEW_INSTALLED_STATUS,USED_STANDBY_STATUS,NEW_READY_STATUS,REWORKING_STATUS,REWORK_READY_STATUS].indexOf(type);
  return [names[type]||type,['on','installed','used','work','work','work'][rank]||'other',rank<0?9:rank];
 }
 function deadlines(r){
  const today=getTodayDateString(), due=normalizeAssemblyInstructionDueDateInput(r.assemblyInstructionDue);
  const dispatch=getRoleDispatchDate(r),arrival=getRoleArrivalDate(r);
  const late=r.status===REWORKING_STATUS && dispatch && (!arrival||arrival<dispatch) && getTemporaryInboundPlanDate(dispatch)<today;
  const soon=r.status===NEW_READY_STATUS && due && due<=addDaysToDateString(today,3);
  return [soon,late];
 }
 function card(r){
  const [label,tone]=meta(r),id=String(r.id), k=stand(r), opened=expanded.has(id);
  const coating=getCoatingStatusDisplay(r), progress=getWorkProgressState(r);
  const [soon,late]=deadlines(r), ok=ready(r);
  let fit='';
  if(+k===17&&canCheck(r))fit='図面待ち・保留';
  else if(ok)fit='✓ 適合確認済み '+activeSize;
  else if(r.status===NEW_READY_STATUS)fit='未組込';
  else if(r.status===NEW_INSTALLED_STATUS||isUsedSpareStatus(r.status))fit=isUsedSpareStatus(r.status)&&+k<12?'中古投入対象外':'適合未確認';
  const number=String(r.name).replace(/^#?/,'#');
  const details=getRoleInfoHtml(r, formatUpdatedAt(r.updatedAt));
  return `<article id="role-${esc(id)}" data-id="${esc(id)}" class="roll61 ${tone} ${opened?'expanded':''}">
    <div class="headline"><span class="tag61">● ${esc(label)}</span><strong>${esc(number)}</strong><b>${esc(formatCurrentDiameter(r.currentDiameter))}</b>
    <button type="button" data-act="expand" aria-label="${esc(number)}の詳細" aria-expanded="${opened}" class="phone">${icon('down')}</button></div>
    <div class="flags61">${fit?btn('detail',fit,ok?'good':''):''}${getRemainingDiameterHtml(r)}${getReworkJudgmentHtml(r)}
    ${coating?.isWarning?'<em>溶射搬出必要</em>':''}${progress.isIncomplete?'<em>作業依頼中</em>':''}${late?'<em>仮搬入超過</em>':''}${soon?'<em>組替期限注意</em>':''}</div>
    <div class="info61">${details}</div>
    ${r.status===REWORK_READY_STATUS?'<details class="work61" '+(opened?'open':'')+'><summary>作業依頼進捗</summary>'+getWorkProgressHtml(r)+btn('request',esc(WORK_REQUEST_ACTION_LABEL))+'</details>':''}
    <footer>${btn('edit',icon('edit')+'<span class="desk">編集</span><span class="phone">ステータス変更</span>','primary')}${btn('history',icon('clock')+'履歴')}<button type="button" data-act="detail" aria-label="その他の操作">${icon('more')}</button></footer>
   </article>`;
 }
 function draw(visible){
  if(!$('stands61'))return false;
  $('jump61').value=watchStandFilter||'';
  const groups=new Map(),risks=getStandRiskMapItems(), urgent=new Set(),needs=new Set();
  let soon=0, late=0;
  for(const r of roles){
   const k=stand(r),[due,delay]=deadlines(r);
   if(due)soon++;if(delay)late++;
   if(due||delay||getCoatingStatusDisplay(r)?.isWarning||getWorkProgressState(r).isIncomplete)needs.add(k);
  }
  for(const item of risks){
   if(!roles.some(r=>stand(r)===item.standKey))continue;
   if(item.risk.key==='danger'||!window.RollOnlineSafety.diagnoseStandOnlineState(roles,item.standKey).onlineRoleIsActiveThreeSet){urgent.add(item.standKey);needs.add(item.standKey)}
   if(['danger','action','warning'].includes(item.risk.key) && !item.reasons.every(t=>t==='オンラインあり、確認済み予備1セット'))needs.add(item.standKey);
   if(activeSize && item.summary.needsFitCheck && !item.summary.checkedCount)needs.add(item.standKey);
  }
  for(const r of visible){
   const k=stand(r);
   if($('only61').checked&&!needs.has(k))continue;
   if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(r);
  }
  $('count61').textContent=needs.size||'';
  $('stats61').innerHTML='<span title="危険判定のスタンド数">緊急 <b>'+urgent.size+'</b></span><span title="3日以内と超過分">期限接近 <b>'+soon+'</b></span><span title="仮搬入予定超過">搬入遅れ <b>'+late+'</b></span>';
  let total=0;
  $('stands61').innerHTML=[...groups].map(([k,rows])=>{
   total+=rows.length;
   if(sortOption==='name')rows.sort((a,b)=>meta(a)[2]-meta(b)[2]);
   const all=roles.filter(r=>stand(r)===k), count=all.filter(ready).length;
   const diag=window.RollOnlineSafety.diagnoseStandOnlineState(roles,k);
   const online=diag.onlineCount;
   const state=online!==1?(online?'オンライン重複':'オンラインなし'):diag.threeSetOnlineState==='outside'?'オンラインが運用対象外':count?'✓ '+activeSize+' 即投入可能 '+count+'セット':all.some(canCheck)?'適合未確認・即投入判定保留':'即投入可能な予備なし';
   const collapsed=folded.has(k);
   return `<section data-k="${esc(k)}" class="group61 ${collapsed?'folded':''}">
    <div class="stand61">${btn('fold','#'+esc(k)+'st')}<span class="${count?'good':online===1&&all.some(canCheck)?'hold':'alarm'}">${esc(state)}</span>
    ${btn('annualFit','予備照合')}
    ${urgent.has(k)?'<em>要対応</em>':''}
    ${btn('standBoard','組替指示へ →','desk')}${btn('fold',icon('down'),'phone')}</div>
    <div class="grid61">${rows.map(card).join('')}</div></section>`
  }).join('')||'<p>該当するロールがありません。 '+btn('reset','条件を解除')+'</p>';
  $('role-count').textContent=(($('only61').checked||watchStandFilter||memoOnlyFilter||statusFilter!=='all'||searchQuery)?'表示 '+total+' / '+roles.length+'件　':'')+(watchStandFilter||memoOnlyFilter||statusFilter!=='all'||searchQuery?'絞り込み中　':'');
  if($('role-count').textContent)$('role-count').insertAdjacentHTML('beforeend',btn('reset','解除'));
  nav();return true;
 }
 function detail(r){
  const d=$('detail61'),k=stand(r);
  openCheck=fingerprint(k);
  d.dataset.id=String(r.id);
  const can=canCheck(r)&&+k!==17;
  d.innerHTML='<h2>'+esc(r.name)+'　'+esc(r.status)+'</h2><div class="info61">'+getRoleInfoHtml(r,formatUpdatedAt(r.updatedAt))+'</div>'+
    (+k===17?'<p>図面・東側WS基準の照合待ち。即投入判定は保留です。</p>':'')+
    (can?'<hr><h3>投入条件の現場確認</h3><p>この画面の確認用です。台帳には保存しません。担当・サイズ・個体情報の変更や再読込で解除します。</p>'+
      (ready(r)?btn('undo','確認を解除'):!activeSize||!getSelectedOperator()?'<p>上部で担当者とサイズを選択してください。</p>'+btn('selectFit','担当者・サイズへ'):
       '<strong>'+esc(getSelectedOperator().name)+'　'+activeSize+'</strong>'+['チョック組込・現物状態を確認','対象サイズ・残カリバ・必要直数を確認','東西列・連動位置・パスラインを確認'].map(t=>'<label><input type="checkbox"> '+t+'</label>').join('')+btn('verify','全条件を確認済みにする','primary')):'')+
       '<hr>'+btn('close','閉じる')+btn('delete','この個体を削除','del61');
  d.showModal();
 }
 function resetList(){
  $('only61').checked=false;
  resetStatusFilter();memoOnlyFilter=false;$('memo-only-filter').checked=false;clearSearch();
 }
 function home(page=''){
  setWorkshopBoardOpen(false);mode=page;
  $('only61').checked=page==='issues';
  if(page==='issues'){setSummaryFilter('all')}
  else if(page==='')resetList();
  else renderRoles();
  nav();window.scrollTo(0,0);
 }
 function pendingView(){
  const labels={name:'個体番号',status:'ステータス',memo:'メモ',currentDiameter:'現在径',updatedAt:'更新日時',history:'履歴',workProgress:'作業進捗',coatingStatus:'溶射',useStartDate:'使用開始日',useEndDate:'使用終了日',orderExpectedDeliveryDate:'納入予定日',assemblyInstructionDue:'組替指示期限',isActiveThreeSet:'運用3セット',nextAssemblyPlanned:'次回組込',requestSent:'作業依頼',dispatchDate:'搬出日'};
  const show=(k,v)=>esc(v==null||v===''?'—':k==='updatedAt'&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}):typeof v==='object'?JSON.stringify(v):typeof v==='boolean'?v?'あり':'なし':v);
  if(!pending62.length)return '';
  return '<h3>読込保留 '+pending62.length+'件（取得時点）</h3>'+pending62.map(({local,remote})=>{
   const title='<b>'+esc(local.name)+'　'+(remote?'端末が新しい':'同じIDが台帳にありません')+'</b>';
   const a=normalizeRole(local),b=remote?normalizeRole(remote):{};
   const rows=Object.keys(labels).filter(k=>k==='updatedAt'||k==='status'||JSON.stringify(a[k]??'')!==JSON.stringify(b[k]??''));
   return title+'<div style="overflow:auto;max-height:38vh"><table style="width:100%;table-layout:fixed;overflow-wrap:anywhere;font-size:13px"><thead><tr><th>項目</th><th>端末</th><th>台帳</th></tr></thead><tbody>'+rows.map(k=>'<tr><th>'+labels[k]+'</th><td>'+show(k,a[k])+'</td><td>'+show(k,b[k])+'</td></tr>').join('')+'</tbody></table></div>'
  }).join('')+'<p>現物と照合してください。閉じても同期されません。</p>';
 }
 function click(e){
  const b=e.target.closest('[data-act]');
  if(!b){
   if(window.innerWidth<=720 && e.target.closest('.headline') && !e.target.closest('button'))e.target.closest('.headline').querySelector('button').click();
   return;
  }
  const action=b.dataset.act,d=$('detail61'),section=b.closest('[data-k]'),key=section?.dataset.k;
  const id=b.closest('[data-id]')?.dataset.id,r=roles.find(x=>String(x.id)===id);
  switch(action){
   case 'reset':resetList();break;
   case 'list':home();break;
   case 'more':home(mode==='more'?'':'more');break;
   case 'issues':home('issues');break;
   case 'standBoard':
   case 'board':
    mode='';workshopBoardSelectedOnly=false;workshopBoardStandFilter=key||'all';selectedWorkshopCandidateKey='';
    setWorkshopBoardOpen(true);nav();window.scrollTo(0,0);
    if(key&&workshopBoardStandFilter!==key){
     setWorkshopBoardOpen(false);
     showToast('#'+key+'st の組替候補はありません');
    }
    break;
   case 'annualFit':window.FitPanel62?.open(key,activeSize);break;
   case 'sync':
    d.removeAttribute('data-id');
    d.innerHTML='<h2>端末と台帳</h2><p>'+esc(saved?'端末保存済み　':'')+esc(syncLabel)+'</p><p>'+esc($('sync-message').textContent)+'</p><p>'+esc($('last-sync-time').textContent)+'</p>'+pendingView()+btn('export','CSVエクスポート')+btn('retry','スプレッドシートと同期','primary')+btn('close','閉じる');d.showModal();break;
   case 'retry':if(pending62.length&&!confirm('端末側の新しい情報を含めて台帳と同期します。差分と現物を確認しましたか？'))break;d.close();if(!isSyncing)syncRoles();break;
   case 'export':exportCsv();break;
   case 'settings':case 'new':
    if(action==='new'&&editingId!==null){showToast('編集中の内容を先に保存またはキャンセルしてください');$('role-form').scrollIntoView();return}
    if(action==='new'&&!$('role-form').classList.contains('is-collapsed')){setRoleFormOpen(false);break}
    mode='';nav();setRoleFormOpen(true);$(action==='new'?'role-form':'adminModeBtn').scrollIntoView({block:'center'});break;
   case 'tools':$('tools61').classList.toggle('unfold');break;
   case 'filter':$('main-screen').classList.toggle('filter61');break;
   case 'fold':folded.has(key)?folded.delete(key):folded.add(key);section.classList.toggle('folded',folded.has(key));break;
   case 'expand':expanded.has(id)?expanded.delete(id):expanded.add(id);b.closest('article').classList.toggle('expanded',expanded.has(id));b.setAttribute('aria-expanded',String(expanded.has(id)));break;
   case 'edit':if(r){mode='';nav();editRole(id);$('role-form').scrollIntoView({block:'start'})}break;
   case 'history':if(r)showHistory(id);break;
   case 'request':if(r)requestWork(id);break;
   case 'selectFit':d.close();$('tools61').classList.add('unfold');window.scrollTo(0,0);(getSelectedOperator()?$('size61'):$('operator-select')).focus();break;
   case 'close':d.close();break;
   case 'detail':if(r)detail(r);break;
   case 'delete':if(r){d.close();deleteRole(id)}break;
   case 'undo':checks.delete(id);d.close();renderRoles();break;
   case 'verify':
    if(!r||!canCheck(r)||!activeSize||!getSelectedOperator()||openCheck!==fingerprint(stand(r))){d.close();alert('条件変更のため再確認してください');return}
    if(d.querySelectorAll('input:checked').length!==3){alert('未確認の項目があります');return}
    checks.set(id,openCheck);d.close();renderRoles();break;
  }
 }
 function showRow(id){
   if(!$('bar61'))return;
   const r=roles.find(x=>String(x.id)===String(id));
   if(!r)return;
   folded.delete(stand(r));expanded.add(String(id));
   if(!$('role-'+id)){$('only61').checked=false;setSummaryFilter('all')}
   else {$('role-'+id).closest('.group61')?.classList.remove('folded');$('role-'+id).classList.add('expanded');$('role-'+id).querySelector('[data-act=expand]')?.setAttribute('aria-expanded','true')}
 }
 return {canCheck,showRow,boot,draw,ready,local,fail,message,status,nav,clear(){pending62=[];window.FitPanel62?.reset();if(!$('bar61'))return;checks.clear();expanded.clear();folded.clear();activeSize='';saved=false;status('同期未確認');$('notice61').hidden=true;$('size61').value='';$('detail61').close()}};
})();
