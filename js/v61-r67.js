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
   <strong>${icon('mark')}ロール管理 <small>v68</small></strong>
   <nav>${btn('list',icon('list')+'<span class="desk">ロールステータス</span><span class="phone">一覧</span>')}${btn('board',icon('board')+'組替指示')}${btn('issues',icon('alert')+'要対応<b id="count61"></b>')}${btn('more',icon('more')+'その他')}</nav>
   <div id="who61"></div>${btn('sync','<span id="saved61"></span>'+icon('cloud')+'<span id="sync61" aria-live="polite">同期未確認</span>','state61')}
   </div><div class="ui61" id="strip65"><span id="syncInfo65" role="status"></span><button id="daily68" data-act="archive66" type="button" hidden></button><button data-act="retry" type="button">↻ 同期</button><button id="filter65" data-act="filter65" type="button">径未確認</button><button id="undo65" type="button" data-act="undo65" hidden></button></div><div id="notice61" class="ui61" hidden></div>`);
  $('who61').append($('operator-select').parentElement);
  const content=main.querySelector('.content'), toolbar=content.querySelector('.search-bar');
  toolbar.insertAdjacentHTML('beforebegin', `<div class="ui61" id="tools61">
   <select id="jump61" aria-label="スタンド選択"><option value="">スタンド選択</option>${STAND_RISK_STANDS.map(k=>'<option value="'+k+'">#'+k+'st</option>').join('')}</select>
   <label><input type="checkbox" id="only61"> 要対応の台のみ</label><button type="button" class="phone" data-act="tools" aria-label="検索とサイズ指定"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>検索</button>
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
  extra.insertAdjacentHTML('afterbegin','<div class="ui61" id="options61">'+btn('archive66','バックアップと復元')+btn('export','CSVエクスポート')+btn('retry','スプレッドシートと同期')+btn('settings','管理者設定・取込・復元')+btn('list','一覧に戻る')+'</div>');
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
  main.classList.add('ready61');setTimeout(Backup67.refresh,0);
  if(Roll66.held){status('同期停止');document.getElementById('strip65').insertAdjacentHTML('afterend','<button type="button" class="ui61" id="held66" data-act="archive66">復元コピーを表示中　同期停止中 ｜ 保存・終了</button>')}
  nav();
 }
 function nav(){
  if(!$('bar61'))return;
  const main=$('main-screen');
  main.classList.toggle('issues63',mode==='issues'&&!isWorkshopBoardOpen);
  main.classList.toggle('more61',mode==='more');
  for(const b of $('bar61').querySelectorAll('nav button')) b.setAttribute('aria-pressed',String(b.dataset.act===(isWorkshopBoardOpen?'board':mode==='more'?'more':mode==='issues'?'issues':'list')));
 }
 function resetChecks(){checks.clear();renderRoles()}
 function fingerprint(k){
  return JSON.stringify([getSelectedOperator()?.id,activeSize,getTodayDateString(),roles.filter(x=>stand(x)===k).slice().sort(compareRolesByStandRole)]);
 }
 function canCheck(r){if(!in68(r))return false;
  if(Roll65.needs(r))return false;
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
  if(Roll66.blocked()){label='復元中・同期停止';kind='error'}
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
  if(type===SPRAYING_STATUS)return [type,'spray',4.5];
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
  if(r.status===SPRAYING_STATUS)fit='組替不可';
  else if(+k===17&&canCheck(r))fit='図面待ち・保留';
  else if(ok)fit='✓ 適合確認済み '+activeSize;
  else if(r.status===NEW_READY_STATUS)fit='未組込';
  else if(r.status===NEW_INSTALLED_STATUS||isUsedSpareStatus(r.status))fit=isUsedSpareStatus(r.status)&&+k<12?'中古投入対象外':'適合未確認';
  const number=String(r.name).replace(/^#?/,'#');
  const details=getRoleInfoHtml(r, formatUpdatedAt(r.updatedAt));
  return `<article id="role-${esc(id)}" data-id="${esc(id)}" class="roll61 ${tone} ${opened?'expanded':''}">
    <div class="headline"><span class="tag61">● ${esc(label)}</span><strong>${esc(number)}</strong>${Roll65.button(r)}
    <button type="button" data-act="expand" aria-label="${esc(number)}の詳細" aria-expanded="${opened}" class="phone">${icon('down')}</button></div>
    <div class="flags61">${fit?btn('detail',fit,ok?'good':''):''}${getRemainingDiameterHtml(r)}${getReworkJudgmentHtml(r)}
    ${coating?.isWarning?'<em>溶射搬出必要</em>':''}${progress.isIncomplete?'<em>作業依頼中</em>':''}${late?'<em>仮搬入超過</em>':''}${soon?'<em>組替期限注意</em>':''}</div>
    <div class="info61">${details}</div>
    ${r.status===REWORK_READY_STATUS?'<details class="work61" '+(opened?'open':'')+'><summary>作業依頼進捗</summary>'+getWorkProgressHtml(r)+btn('request',esc(WORK_REQUEST_ACTION_LABEL))+'</details>':''}
    <footer>${btn('edit',icon('edit')+'<span class="desk">編集</span><span class="phone">ステータス変更</span>','primary')}${btn('history',icon('clock')+'履歴')}<button type="button" data-act="detail" aria-label="その他の操作">${icon('more')}</button></footer>
   </article>`;
 }
 let lane63='all',stand63='';
 const levels63=['緊急','期限超過','期限接近','確認'];
 function issues63(){
  const items=[],today=getTodayDateString(),near=addDaysToDateString(today,3);
  function add(r,k,p,why,action,due='',source='',label=''){
   if(due&&due<today)p=Math.min(1,p);
   else if(due&&due<=near)p=Math.min(2,p);
   items.push({r,k,p,why,action,due,source,label:label||(r?('#'+String(r.name).replace(/^#/,'')):'#'+k+'st')});
  }
  const groups=new Map();
  for(const r of roles){
   const k=stand(r);
   if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(r);
   const sent=getRoleDispatchDate(r),back=getRoleArrivalDate(r),s=r.status;
   const task=(...a)=>add(r,k,...a);
   if(Roll65.needs(r))task(Roll65.phase(r)==='red'?1:2,'改削後の径未確認','径を押して実測値を確認し、登録または同径確認','',r.status===ONLINE_STATUS?'速やかに':r.status===NEW_INSTALLED_STATUS?'使用前':'組込前','');
   if(s===SPRAYING_STATUS&&sent&&back&&back>=sent&&back<today)
    task(1,'搬入日経過・ロール溶射中のまま','溶射完了と受入状況を確認し、現物に合わせて状態を更新',back,'搬入日（実績/確定）');
   if(s===REWORKING_STATUS){
    if(sent&&(!back||back<sent)){
     const d=getTemporaryInboundPlanDate(sent);
     if(d&&d<today)task(1,'仮搬入日超過・'+(!back?'搬入日未登録':'搬入日が搬出日より前'),'業者に納期を確認し、確定日または搬入実績を記録',d,'仮搬入日');
    }else if(!sent&&!back){
     const stamp=getRoleStatusChangedTimestamp(r,s);
     if(stamp!==null&&getDateDiffDays(formatUseStartDateDate(new Date(stamp)),today)>REWORKING_CONFIRM_THRESHOLD_DAYS)
       task(3,'搬出日なし・状態変更または更新から'+REWORKING_CONFIRM_THRESHOLD_DAYS+'日超','搬出実績と搬入予定を確認して登録');
    }
   }
   if(s===REWORK_READY_STATUS){
    if(sent&&sent<=today)task(2,'搬出予定を迎えても改削行きのまま','引き取り実績を確認。搬出済みなら改削中に更新',sent,'搬出予定日');
    else if(!sent&&!getWorkProgressState(r).hasWorkRequest&&!r.requestSent)task(3,'改削依頼の着手記録なし','改削依頼書の作成と引き取り日の調整');
   }
   if(getCoatingStatusDisplay(r)?.isWarning)task(3,'溶射なし','溶射の搬出手配を確認し、処理済みなら溶射状態を更新');
   if(s===ORDERED_WAITING_STATUS){
    const d=getRoleOrderExpectedDeliveryDate(r);
    if(d&&d<=near)task(2,'納入待ち','業者に納入日を確認。受入済みなら状態を更新',d,'納入予定日');
   }
   if(s===NEW_READY_STATUS||isUsedSpareStatus(s)){
    const d=normalizeAssemblyInstructionDueDateInput(r.assemblyInstructionDue);
    if(d&&d<=near)task(2,'組替指示期限','組替対象と工作の作業枠を確認し、指示を出す',d,'組替指示期限');
   }
  }
  for(const c of getAssemblyCandidateItems(roles)){
   const info=getWorkshopBoardCandidateDetails(c);
   if(!info.assemblyInstructionDue&&info.assemblyTargetDate&&info.assemblyTargetDate<=near)
    add(c.newReadyRoles.length===1?c.newReadyRoles[0]:null,c.standKey,2,'指示期限未登録・推定使用終了日の'+ASSEMBLY_TARGET_LEAD_DAYS+'日前','組替指示で対象と期限を確定',info.assemblyTargetDate,'組替目安');
  }
  for(const {role:r,remainingCutCount:n} of getDangerRollItems(roles)){
   const k=stand(r),online=r.status===ONLINE_STATUS;
   add(r,k,n<=0?0:3,'残り改削 '+n+'回'+(online&&!groups.get(k).some(ready)?'・予備適合未確認':''),
    n<=0?(online?'実測径と交換予定を確認し、適合予備を確保':'実測径と廃却基準を照合し、使用可否を確認'):'次回改削後の径と後継ロールの手配状況を確認','',online&&n<=0?'今すぐ確認':'次回改削前');
  }
  for(const [k,rows] of groups){
   if(!STAND_RISK_STANDS.includes(k))continue;
   const live=rows.filter(r=>r.status===ONLINE_STATUS);
   const rotation=review68(k,rows);
   if(rotation.conflict||rotation.count!==3)add(null,k,2,'運用 '+rotation.summary,rotation.options?'後継候補を確認　'+rotation.options:'組替対象を確認');
   if(rotation.hold&&rotation.count===3&&cacheCycle69()[k]?.[0]?.blocked)add(null,k,3,'年間試算・交換保留',rotation.hold);
   const usable=rows.filter(r=>r.isActiveThreeSet&&canCheck(r)),online=live[0];
   if(live.length!==1||!online.isActiveThreeSet){
    add(live.length===1?online:null,k,0,live.length>1?'オンライン重複 '+live.map(x=>x.name).join(' / '):online?'オンラインが運用3セット対象外':'オンライン未登録','実機の個体番号と台帳の運用対象を照合','','今すぐ確認');
    continue;
   }
   if(usable.some(ready))continue;
   if(!usable.length){
    const pool=rows.filter(r=>r.isActiveThreeSet&&r.status!==ONLINE_STATUS&&[NEW_READY_STATUS,NEW_INSTALLED_STATUS,USED_STANDBY_STATUS].includes(r.status));
    add(pool.length===1?pool[0]:null,k,3,'適合確認できる組込予備なし','組込・溶射・実測径を確認し、予備の確保手順を決める','','次回操業前',pool.map(x=>'#'+String(x.name).replace(/^#/,'')).join(' / '));
   }else if(k==='17'||activeSize){
    if(k!=='17'&&items.some(x=>x.r===online&&x.why.includes('予備適合未確認')))continue;
    add(usable.length===1?usable[0]:null,k,3,k==='17'?'図面待ち・適合保留':activeSize+' 予備適合未確認',k==='17'?'図面入手後に東側WS位置と残直を照合':'組込状態・使用溝・残直と連動条件を確認','','投入前',usable.map(x=>'#'+String(x.name).replace(/^#/,'')).join(' / '));
   }
  }
  for(const x of getCuttingAnomalyItems()){
   if(!groups.has(x.standKey)||x.judgmentKey==='pending')continue;
   add(null,x.standKey,x.judgmentKey==='abnormal'?0:3,getStandRiskReasonFromCuttingAnomaly(x.judgmentKey)+(x.anomalyReason?'・'+x.anomalyReason:''),'改削マスターの判定と実測値を照合','','次回改削前');
  }
  const backupWarning=Backup67.issue();
  if(backupWarning)add(null,"backup",1,backupWarning,"端末のJSONを保存し、ドライブの当日分と定期実行を確認","","本日中","自動バックアップ");
  return items.sort((a,b)=>a.p-b.p||(a.due||'9999').localeCompare(b.due||'9999')||Number(a.k)-Number(b.k)||a.label.localeCompare(b.label,'ja',{numeric:true}));
 }
 function showIssues63(tasks){
  const today=getTodayDateString();
  const selected=tasks.filter(x=>(lane63==='all'||String(x.p)===lane63)&&(!stand63||x.k===stand63));
  const totals=['すべて',...levels63].map((label,i)=>{
   const key=i?String(i-1):'all';
   return '<button type="button" data-act="lane" data-lane="'+key+'" aria-pressed="'+(lane63===key)+'">'+label+' <b>'+tasks.filter(t=>(!i||t.p===i-1)&&(!stand63||stand63===t.k)).length+'</b></button>'
  }).join('');
  const pending=getCuttingAnomalyItems().filter(x=>x.judgmentKey==='pending'&&(!stand63||stand63===x.standKey));
  const note=pending.length?'<details style="padding:16px"><summary style="cursor:pointer">参考　改削実績の判定保留 '+pending.length+'台（要対応の件数外）</summary>'+pending.map(x=>'<p>#'+esc(x.standKey)+'st　'+esc(x.anomalyReason||'実績を確認')+'</p>').join('')+'</details>':'';
  const warning=!standMasterRows.length||!cuttingMasterRows.length?'<p role="alert" style="color:#9e1d2b">マスター未取得のため、残り改削回数の判定が不完全です。</p>':'';
  const rows=selected.map(x=>{
   const days=x.due?getDateDiffDays(today,x.due):null;
   const when=x.due?x.due.replaceAll('-','/')+'　'+(days===0?'本日':days<0?-days+'日超過':'あと'+days+'日'):(x.source||'期限未登録');
   return '<div class="line63" data-k="'+esc(x.k)+'" data-id="'+esc(x.r?.id??'')+'"><span class="tag63 p'+x.p+'">'+levels63[x.p]+'</span><div><b>'+esc(x.label)+'</b><small>'+esc(x.k==='backup'?'台帳':x.r?.status||'スタンド全体')+'</small></div><div class="when63"><b>'+esc(when)+'</b><small>'+esc(x.due?x.source:x.source?'日付未登録':'')+'</small></div><div class="action63">'+esc(x.action)+'<small>'+esc(x.why)+'</small></div>'+(x.k==='backup'?btn('archive66','保存状況'):x.why==='改削後の径未確認'?btn('diam65','径を確認'):btn('target63',x.r?'カードへ':'一覧へ'))+'</div>'
  }).join('');
  $('stands61').innerHTML='<section id="tasks63"><div class="top63"><h2>要対応　'+selected.length+'件</h2><span>'+today.replaceAll('-','/')+' 時点</span><select id="stand63" aria-label="対象スタンド"><option value="">全スタンド</option>'+STAND_RISK_STANDS.map(k=>'<option value="'+k+'" '+(stand63===k?'selected':'')+'>#'+k+'st</option>').join('')+'</select>'+btn('list','ロール一覧に戻る')+'</div><div class="lanes63">'+totals+'</div>'+warning+'<p>1件は1つの確認事項です。進行中の依頼は、別の確認事項がある場合だけ表示します。期限接近は本日から3日先まで。仮搬入日は搬出日から'+TEMP_INBOUND_PLAN_DAYS+'日後の目安です。</p><div class="line63 header63"><span>優先度</span><span>対象</span><span>いつまでに</span><span>対応内容と理由</span><span>確認先</span></div>'+(rows||'<p class="empty63">該当する確認事項はありません。</p>')+note+'</section>';
  $('stand63').onchange=e=>{stand63=e.target.value;renderRoles()};
 }

 function draw(visible){
  if(!$('stands61'))return false;Roll65.draw();
  $('jump61').value=watchStandFilter||'';
  const tasks=issues63(),groups=new Map(),urgent=new Set(tasks.filter(t=>t.p===0).map(t=>t.k));
  const needs=new Set(tasks.map(t=>t.k));
  $('count61').textContent=tasks.length||'';
  $('stats61').innerHTML=levels63.slice(0,3).map((l,i)=>'<span>'+l+' <b>'+tasks.filter(t=>t.p===i).length+'</b></span>').join('');
  if(mode==='issues'&&!isWorkshopBoardOpen){showIssues63(tasks);nav();Backup67.markRendered?.(tasks.find(t=>t.k==='backup')?.why||'');return true}
  for(const r of visible){
   if(Roll65.filter&&!Roll65.needs(r))continue;
   const k=stand(r);
   if($('only61').checked&&!needs.has(k))continue;
   if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(r);
  }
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
    ${urgent.has(k)?'<em>緊急</em>':''}
    ${btn('standBoard','組替指示へ →','desk')}${btn('fold',icon('down'),'phone')}</div>
    ${panel68(k,all,esc)}<div class="grid61">${rows.map(card).join('')}</div></section>`
  }).join('')||'<p>該当するロールがありません。 '+btn('reset','条件を解除')+'</p>';
  $('role-count').textContent=(($('only61').checked||watchStandFilter||memoOnlyFilter||statusFilter!=='all'||searchQuery)?'表示 '+total+' / '+roles.length+'件　':'')+(watchStandFilter||memoOnlyFilter||statusFilter!=='all'||searchQuery?'絞り込み中　':'');
  if($('role-count').textContent)$('role-count').insertAdjacentHTML('beforeend',btn('reset','解除'));
  nav();Backup67.markRendered?.(tasks.find(t=>t.k==='backup')?.why||'');return true;
 }
 function detail(r){
  const d=$('detail61'),k=stand(r);
  openCheck=fingerprint(k);
  d.dataset.id=String(r.id);
  const can=canCheck(r)&&+k!==17;
  d.innerHTML='<h2>'+esc(r.name)+'　'+esc(r.status)+'</h2><div class="info61">'+getRoleInfoHtml(r,formatUpdatedAt(r.updatedAt))+'</div>'+
    (r.status===SPRAYING_STATUS?'<p>溶射中は予備に数えません。完了と受入を確認後、編集から新品予備（組替可能）に変更してください。</p>':'')+
    (+k===17?'<p>図面・東側WS基準の照合待ち。即投入判定は保留です。</p>':'')+
    (can?'<hr><h3>投入条件の現場確認</h3><p>この画面の確認用です。台帳には保存しません。担当・サイズ・個体情報の変更や再読込で解除します。</p>'+
      (ready(r)?btn('undo','確認を解除'):!activeSize||!getSelectedOperator()?'<p>上部で担当者とサイズを選択してください。</p>'+btn('selectFit','担当者・サイズへ'):
       '<strong>'+esc(getSelectedOperator().name)+'　'+activeSize+'</strong>'+['チョック組込・現物状態を確認','対象サイズ・残カリバ・必要直数を確認','東西列・連動位置・パスラインを確認'].map(t=>'<label><input type="checkbox"> '+t+'</label>').join('')+btn('verify','全条件を確認済みにする','primary')):'')+
       '<hr>'+btn('close','閉じる')+btn('delete','この個体を削除','del61');
  d.showModal();
 }
 function resetList(){Roll65.filter=false;
  $('only61').checked=false;
  resetStatusFilter();memoOnlyFilter=false;$('memo-only-filter').checked=false;clearSearch();
 }
 function home(page=''){
  setWorkshopBoardOpen(false);mode=page;
  $('only61').checked=false;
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
   if(window.innerWidth<=720 && e.target.closest('.headline') && !e.target.closest('button'))e.target.closest('.headline').querySelector('[data-act=expand]').click();
   return;
  }
  const action=b.dataset.act,d=$('detail61'),section=b.closest('[data-k]'),key=section?.dataset.k;
  const id=b.closest('[data-id]')?.dataset.id,r=roles.find(x=>String(x.id)===id);
  if(action==='archive66'||(Roll66.blocked()&&['retry','sync'].includes(action))){archiveMenu66();return}
  switch(action){
   case 'reset':resetList();break;
   case 'diam65':Roll65.open(r);break;
   case 'undo65':Roll65.revert();break;
   case 'filter65':{const active=!Roll65.filter;folded.clear();home();watchStandFilter='';setSummaryFilter('all');Roll65.filter=active;renderRoles();nav();break}
   case 'list':home();break;
   case 'more':home(mode==='more'?'':'more');break;
   case 'issues':Backup67.refresh();lane63='all';stand63='';home('issues');break;
   case 'lane':lane63=b.dataset.lane;renderRoles();break;
   case 'target63':{Roll65.filter=false;
    mode='';$('only61').checked=false;folded.delete(key);
    if(r)expanded.add(id);
    setSummaryFilter('all');watchStandFilter=key;renderRoles();nav();
    const dest=r?$('role-'+id):Array.from($('stands61').children).find(n=>n.dataset.k===key);
    if(dest){dest.scrollIntoView({block:'center'});dest.classList.add('focus63')}
    break;
   }
   case 'standBoard':
   case 'board':
    if(mode==='issues'){mode='';renderRoles()}mode='';workshopBoardSelectedOnly=false;workshopBoardStandFilter=key||'all';selectedWorkshopCandidateKey='';
    setWorkshopBoardOpen(true);nav();window.scrollTo(0,0);
    if(key&&workshopBoardStandFilter!==key){
     setWorkshopBoardOpen(false);
     showToast('#'+key+'st の組替候補はありません');
    }
    break;
   case 'annualFit':window.FitPanel62?.open(key,activeSize);break;
   case 'sync':
    d.removeAttribute('data-id');
    d.innerHTML='<h2>端末と台帳</h2><p>'+esc(saved?'端末保存済み　':'')+esc(syncLabel)+'</p><p>'+esc($('sync-message').textContent)+'</p><p>'+esc($('last-sync-time').textContent)+'</p>'+pendingView()+btn('archive66','バックアップと復元')+btn('export','CSVエクスポート')+btn('retry','スプレッドシートと同期','primary')+btn('close','閉じる');d.showModal();break;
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
 return {canCheck,showRow,boot,draw,ready,local,fail,message,status,nav,clear(){Roll65.filter=false;mode='';lane63='all';stand63='';pending62=[];window.FitPanel62?.reset();if(!$('bar61'))return;checks.clear();expanded.clear();folded.clear();activeSize='';saved=false;status('同期未確認');$('notice61').hidden=true;$('size61').value='';$('detail61').close()}};
})();
