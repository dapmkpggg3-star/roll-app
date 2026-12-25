const valid68=new Set(['オンライン','中古予備（バラシ前）','改削行き（搬出可能）','改削中','ロール溶射中','新品予備（組替可能）','新品予備（組込完了）']);
const in68=r=>valid68.has(r.status)&&r.isActiveThreeSet===true;
const possible68=r=>['新品予備保管','新品予備（組替可能）','新品予備（組込完了）'].includes(r.status);
function assign68(rows,before,status,manual,next,override){
 const count=rows.filter(in68).length;
 if(!valid68.has(status))return [false,false];
 if(status==='オンライン')return [true,false];
 if(override)return [manual,manual&&next];
 if(next)return [true,true];
 if(before?.isActiveThreeSet&&valid68.has(before.status))return [true,false];
 const released=before?.history?.some(e=>e.type==='isActiveThreeSet'&&e.after==='対象外'&&e.label!=='状態による自動除外');
 const promote=(!before||before.status==='新品予備保管'||before.status==='発注済み（納入待ち）')&&status.startsWith('新品予備（')&&!released&&count===2&&!rows.some(r=>!in68(r)&&possible68(r))&&rows.filter(r=>r.status==='オンライン'&&in68(r)).length===1;
 return [promote,false]
}
function decide68(name,status,id,flag,next){
 const before=roles.find(x=>String(x.id)===String(id)),box=document.getElementById('role-is-active-three-set');
 const others=roles.filter(x=>x!==before&&getStandKey(x.name)===getStandKey(name));
 return assign68(others,before,status,flag,next,box.dataset.manual==='1')
}
function review68(k,all){
 const group=all.filter(in68),outside=all.filter(r=>!in68(r)&&possible68(r)),live=all.filter(r=>r.status==='オンライン');
 const conflict=live.length!==1||!in68(live[0])||new Set(all.map(r=>r.name)).size!==all.length||group.length>3||all.some(r=>r.nextAssemblyPlanned&&!in68(r))||group.filter(r=>r.nextAssemblyPlanned).length>1;
 const timeline=cacheCycle69()[+k]||[],first=timeline[0];
 let hold=first?(first.blocked?[first.text,first.warning].filter(Boolean).join(' / '):first.day+' '+first.warning):'';
 return {count:group.length,conflict,hold,summary:conflict?'指定を確認':group.length<3?'あと'+(3-group.length)+'セット':'3セット',members:group.map(r=>r.name).join('・'),options:outside.map(r=>r.name+'（'+r.status+'）').join('、')};
}
function panel68(k,all,esc){
 const a=review68(k,all),excluded=all.filter(r=>r.isActiveThreeSet&&!in68(r)).map(r=>r.name);
 return '<details class="rotation68" '+(a.count<3||a.conflict?'open':'')+'><summary>運用 '+esc(a.summary)+'　'+esc(a.members)+(a.hold?'　｜ 年間確認あり':'')+'</summary>'+
 (excluded.length?'自動除外　'+esc(excluded.join('・'))+'<br>':'')+(a.options?'後継候補（未指定）　'+esc(a.options)+'<br>':'')+
 importPanel68()+(plan68.length?'年間試算　'+esc(a.conflict?'指定矛盾のため保留':a.hold||'交換候補の対象外なし')+'<br>2027年1月〜2028年3月の仮予定と照合。日付は目安。即投入可否は「予備照合」で確認。'+timeline69(k,esc):'')+'</details>'
}
function start68(){
 const input=document.getElementById('role-is-active-three-set');
 document.getElementById('hint68').textContent='ステータス変更時に自動判定';input.dataset.manual='';document.getElementById('manual68').open=true;
}
window.addEventListener('DOMContentLoaded',()=>{
 const input=document.getElementById('role-is-active-three-set');
 input.addEventListener('change',()=>input.dataset.manual='1');
 document.getElementById('role-status').addEventListener('change',e=>{
 let [a,n]=decide68(document.getElementById('role-name').value,e.target.value,editingId,input.checked,document.getElementById('role-next-assembly-planned').checked);
 document.getElementById('hint68').textContent='保存時の判定　'+(a?'運用対象':'対象外')+(n?'・次回組込':'');
 });
})
window.addEventListener('DOMContentLoaded',()=>{
 const field=id=>document.getElementById(id),input=field('role-is-active-three-set');
 function refresh(){
  const [a,n]=decide68(field('role-name').value,field('role-status').value,editingId,input.checked,field('role-next-assembly-planned').checked);
  input.checked=a;field('role-next-assembly-planned').checked=n;
  field('hint68').textContent='保存時の判定　'+(a?'運用対象':'対象外')+(n?'・次回組込':'')
 }
 for(const id of ['role-status','role-is-active-three-set','role-next-assembly-planned'])field(id).addEventListener('change',refresh);
})
// Replay exchange demand, keeping projected availability separate from actual clearances.
function cycle69(rows,events=plan68){
 const sets={}, result={},units=[[2],[3],[4],[5],[6,7],[8,9],[10,11],[12,13],[14,15],[16],[17]];
 const days=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 const grind=[9,9,8,8,6,6,5,5,7,6,5,5,4,4,2.5,2.5],lt=k=>k<=9?20:k<=15?30:60;
 for(let k=2;k<=17;k++){
  const pool=rows.filter(r=>getStandKey(r.name)===String(k)),g=pool.filter(in68),on=g.filter(r=>r.status==='オンライン');
  let reason=pool.filter(r=>r.status==='オンライン').length!==1||on.length!==1?'オンライン確認':g.length!==3?'運用 '+g.length+'/3・後継確認':
    new Set(pool.map(r=>r.name)).size!==pool.length||pool.filter(r=>r.nextAssemblyPlanned).length>1||pool.some(r=>r.nextAssemblyPlanned&&!in68(r))?'重複・指定確認':'';
  sets[k]={on:on[0],q:g.filter(r=>r!==on[0]).map(r=>({...r,ready:'',turn:0})),reason};
  result[k]=[];
 }
 for(const keys of units){
  const byDate=new Map();
  for(const e of events)if(keys.includes(e[0])){if(!byDate.has(e[1]))byDate.set(e[1],[]);byDate.get(e[1]).push(e)}
  let stopped='',pending='';
  for(const d of [...byDate.keys()].sort()){
   const es=byDate.get(d),moves=[],holds=[],issues=[];
   for(const k of keys){
    let s=sets[k],match=es.filter(e=>e[0]===k),e=match[0];
    if(match.length!==1||s.reason){holds.push('#'+k+' '+(s.reason||'連動日・重複確認'));continue}
    if(!result[k].length&&s.on.name!==e[2]){holds.push('#'+k+' 起点違い '+s.on.name+' / '+e[2]);continue}
    let floor=k<=5?400:k<=9?320:292;
    let candidates=s.q.filter(x=>x.ready?x.ready<=d:x.status.startsWith('新品予備（')||(+k>=12&&x.status.startsWith('中古')));
    let chosen=s.q.find(x=>x.nextAssemblyPlanned)||candidates.find(x=>x.name===e[3])||candidates[0];
    if(!chosen||!candidates.includes(chosen)){holds.push('#'+k+' 戻り・組込可能日未確認');continue}
    if(!(Number(chosen.currentDiameter)>floor)){holds.push(chosen.name+' 径確認・代替必要');continue}
    if(!chosen.turn&&chosen.status!=='新品予備（組込完了）')issues.push(chosen.name+' 組込確認');
    if(!chosen.turn&&chosen.coatingStatus==='uncoated')issues.push(chosen.name+' 溶射確認');
    const other=s.q.find(x=>x!==chosen);
    const removed={...s.on,currentDiameter:Math.round((Number(s.on.currentDiameter)-grind[k-2])*10)/10,turn:1,nextAssemblyPlanned:false};
    moves.push({k,s,chosen,other,removed,floor})
   }
   if(!stopped&&holds.length)stopped=d+' '+holds.join(' / ');
   if(stopped){for(const k of keys)result[k].push({day:d,text:stopped.startsWith(d)?stopped:'前回保留のため未算定',blocked:true});continue}
   if(issues.length)pending=[...new Set([...pending.split('・').filter(Boolean),...issues])].join('・');
   const missing=moves.filter(m=>!m.other.ready&&!m.other.status.startsWith('新品予備（'));
   if(missing.length){
    const names=missing.map(m=>m.other.name).join('・');
    for(const {k,s,chosen} of moves)result[k].push({day:d,text:s.on.name+' → '+chosen.name+' 候補のみ・'+names+' の改削戻り／組込日未定。搬出保留',warning:pending||'適合未確認',blocked:true});
    stopped=d+' 第三候補未確認';continue
   }
   const release=moves.reduce((v,m)=>m.other.ready>v?m.other.ready:v,days(d,1));
   for(const {k,s,chosen,other,removed,floor} of moves){
    removed.ready=days(release,lt(k));
    let noReturn=!(removed.currentDiameter>floor);
    let detail=removed.name+' → '+chosen.name+'　'+(noReturn?'改削後径不足または不明・後継確認':'最短戻り '+removed.ready+' φ'+removed.currentDiameter);
    let extra=other.status.startsWith('中古')&&!other.turn?'・'+other.name+'の改削日未定':'';
    result[k].push({day:d,text:detail+extra,warning:pending||'組込・適合未確認',blocked:false});
    s.on={...chosen,nextAssemblyPlanned:false};s.q=[other,removed];
    if(noReturn)s.reason=removed.name+' 廃却径・後継確認'
   }
  }
 }
 return result
}
function timeline69(k,esc){
 const dates=cacheCycle69()[k]||[];
 return '<details><summary>年間循環　'+dates.length+'回の交換需要・条件付き試算</summary>'+dates.map(x=>'<p style="margin:5px 0;border-top:1px solid #b6c6cf">'+esc(x.day)+'　'+(x.blocked?'保留　':'仮　')+esc(x.text.replace(x.day+' ',''))+'<br>'+esc(x.warning||'')+'</p>').join('')+
 '<small>交換日は既存の仮予定。戻りは第三候補を確保できた場合の最短目安（翌日以降に搬出、20／30／60日）。組込・適合・休日は別確認。中古の再投入は#12以降だけ仮定。実投入の指示には使えません。</small></details>'
}
let lastSignature69='',lastCycle69;
function cacheCycle69(){
 const sig=JSON.stringify(roles.map(r=>[r.name,r.status,r.isActiveThreeSet,r.nextAssemblyPlanned,r.currentDiameter,r.coatingStatus]));
 if(lastSignature69!==sig){lastCycle69=cycle69(roles);lastSignature69=sig}
 return lastCycle69
}
let plan68=[];
function validate68(x){
 if(!Array.isArray(x)||!x.length||x.length>3000||!x.every(r=>Array.isArray(r)&&r.length===4&&Number.isInteger(r[0])&&r[0]>=2&&r[0]<=17&&typeof r[1]==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r[1])&&new Date(r[1]).toISOString().slice(0,10)===r[1]&&r.slice(2).every(y=>typeof y==='string'&&(new RegExp('^#後継候補-'+r[0]+'-[0-9]+$').test(y)||/^#\d+-\d+$/.test(y)&&y.split('-')[0]==='#'+r[0]))))throw Error('年間データの形式を確認してください');
 return x
}
function importPanel68(){return '<details><summary>年間試算　'+(plan68.length?plan68.length+'件・差し替え':'仮予定を取込')+'</summary>全スタンド共通・この端末に保存。交換日は固定、循環順と戻りを再計算。<input type="file" accept=".json" onchange="importDates68(this)"></details>'}
async function importDates68(el){
 try{if(!el.files.length)return;
 const data=validate68(JSON.parse(await el.files[0].text()));Roll66.storage.setItem('annualPlan68',JSON.stringify(data));plan68=data;lastSignature69='';renderRoles();showToast('年間試算 '+plan68.length+'件を反映')}
 catch{alert('年間試算を読めません。ファイルと端末容量を確認してください')}
}
try{plan68=validate68(JSON.parse(Roll66.storage.getItem('annualPlan68')))}catch{}
