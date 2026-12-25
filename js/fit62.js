window.FitPanel62=(()=>{
 const download=(name,blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
 document.body.insertAdjacentHTML('beforeend',"<style>\n#main-screen .stand61{flex-wrap:wrap}\n#main-screen .stand61 button[data-act=annualFit]{padding:2px 8px;font-size:14px;color:#075c54;background:#e0f4ef;border:1px solid #addbd4;border-radius:5px}\n\n#fit62{width:min(1480px,99vw);height:96vh;max-height:96vh;max-width:99vw;padding:0;border:0;border-radius:13px;background:#f0f5fa;color:#0d2b48;overflow:auto;font:15px/1.55 'Yu Gothic UI',sans-serif}\n#fit62::backdrop{background:#0b233fc9}\n#fit62 .bar,#fit62 .row62{display:flex;align-items:center;gap:10px;flex-wrap:wrap}\n#fit62 .bar{position:sticky;top:0;background:#0e2947;color:white;z-index:3;padding:12px 18px}\n#fit62 .bar b{margin-right:auto;font-size:19px}\n#fit62 section{margin:12px;padding:14px;background:white;border-radius:10px;border:1px solid #cedae6}\n#fit62 :is(input,button,select){font:inherit;min-height:34px;width:auto;border-radius:6px;padding:4px 8px;margin:0;border:1px solid #99b1c8;color:#123556;background:white}\n#fit62 input[type=number]{width:76px}#fit62 input[type=file]{max-width:235px;font-size:13px}#fit62 button{cursor:pointer;font-weight:650;background:#e8f3ff}\n#fit62 .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:9px;margin:12px 0}\n#fit62 .stats div{padding:12px;background:#eff6fb;border-radius:8px;border-left:4px solid #2366a0}\n#fit62 strong{display:block;font-size:23px}\n#fit62 .warn{color:#8a4c00;background:#fffae8;padding:8px;border-radius:5px}\n#fit62 .tbl{overflow:auto;max-height:52vh;margin-top:9px}\n#fit62 table{border-collapse:separate;border-spacing:0;font-size:14px;min-width:100%;width:auto;table-layout:auto}\n#fit62 :is(td,th){text-align:left;white-space:nowrap;padding:7px;border:0;border-bottom:1px solid #dae5f0;color:#112e48;background:white;max-width:none}\n#fit62 th{background:#e5eef8;position:sticky;top:0;z-index:1}\n#fit62 tr:hover td{background:#f3f9ff}#fit62 .long{white-space:normal;min-width:210px}\n#fit62 .bad{color:#ad3023;font-weight:bold}#fit62 .ok{color:#087365;font-weight:bold}#fit62 .wait{color:#955600;font-weight:bold}\n#fit62 summary{cursor:pointer;font-size:16px;font-weight:bold}\n#fit62 p{margin:7px 0}#fit62 .entry62 input{width:76px}#fit62 .entry62 td:last-child input{width:180px}#fit62 small{font-size:13px}\n@media(max-width:600px){#fit62 section{padding:8px;margin:6px}#fit62 .bar b{font-size:16px}#fit62 .stats{grid-template-columns:1fr 1fr}#fit62 .bar{position:static}}\n</style>\n<dialog id=\"fit62\">\n<div class=\"bar\"><b>予備適合　／　年間循環と現物の照合</b><button onclick=\"document.getElementById('mode62').scrollIntoView({block:'center'})\">判定一覧へ</button><button id=\"export62\">判定明細CSV</button><button onclick=\"document.getElementById('fit62').close()\">閉じる</button></div>\n<section><label><b>年間循環ファイル</b> <input id=\"plan62\" type=\"file\" accept=\".json\"></label> <span id=\"loaded62\">年計JSONを指定してください</span>\n<p class=\"warn\">#17 図面待ち。#17を含む経路は適合保留。データはこの画面でのみ使用し、台帳には書き込みません。</p>\n<div class=\"row62\" id=\"params62\">\n<label>改削日数 <select id=\"lag62\"><option value=\"-1\">超硬・個体別最長</option><option value=\"0\">標準</option><option value=\"7\">＋7日</option><option value=\"14\">＋14日</option></select></label>\n<select id=\"size62\" aria-label=\"サイズ\"><option>D10</option><option>D13</option></select>\n<select id=\"grade62\" aria-label=\"鋼種\"><option>SD295</option><option>SD345</option></select>\n<select id=\"side62\" aria-label=\"共通列\"><option>西</option><option>東</option></select>\n<label>必要直 <input id=\"need62\" type=\"number\" value=\"1\" min=\"1\" max=\"35\"></label>\n<label>t / 直 <input id=\"tons62\" type=\"number\" value=\"405\" min=\"1\" step=\"any\"></label>\n<button id=\"refresh62\">再計算</button></div>\n<p id=\"error62\" role=\"alert\" class=\"bad\"></p><div id=\"facts62\"></div>\n<small> 年間画面の条件を使用。各日を独立した折損想定で照合。必要直とt/直は照合用で、年計自体の生産量は変わりません。実際の連続投入・作業許可の判定には使えません。</small>\n</section>\n<section><b>01　#17st　新品予備が間に合わない期間</b>\n<p>外したロールを新品予備の組込まで保持。下表は改削の遅れを反映した3セット試算です。サイズ別の残量は年間計算からの推定で、溝別残直と区別します。</p>\n<div id=\"period62\" class=\"tbl\"></div>\n<details open><summary>17-91 組込と、緊急用に残す直数の比較</summary><small>2月納品予定。4セットは3/31組込を仮定。D10・D13それぞれの確保直数を変え、405t/直で交換日も引き直します。途中で遅れが出た行の中古依存日数は打切りまで。</small><div id=\"four62\" class=\"tbl\"></div></details>\n</section>\n<section><b>02　個体台帳と現物データ</b>\n<p>端末のロールを自動参照。違う日付の現物情報は引き継ぎません。必要な実測値は下の「現物入力」から登録できます。</p>\n<div class=\"row62\"><label>台帳基準日 <input id=\"asof62\" type=\"date\" readonly></label><label>現物照合表 <input id=\"input62\" type=\"file\" accept=\".csv\"></label><button id=\"save62\">現物照合表を保存</button></div>\n<p id=\"source62\"></p><small>取込はこの画面だけ。元の台帳には書き込みません。現物照合表の取込は入力済みの行を置き換えます。終了前に保存してください。</small><details><summary>個体別に台帳と年間計画を比較</summary><div class=\"tbl\" id=\"cards62\"></div></details>\n</section>\n<section><div class=\"row62\"><b>03　自動照合結果</b>\n<select id=\"mode62\"><option value=\"gap\">#17 中古・日別</option><option value=\"year\">年間の全交換</option><option value=\"prior\">12〜3月の引継ぎ</option></select>\n<select id=\"st62\"><option value=\"\">全スタンド</option></select><select id=\"state62\"><option value=\"\">全判定</option><option>条件外</option><option>保留</option><option>照合候補</option></select>\n<span id=\"num62\"></span></div>\n<p class=\"warn\">「条件外」は年計残量不足や日程不成立など。「保留」は根拠不足・登録条件の不一致。「照合候補」は入力条件内の候補です。現物と最新の操業条件を確認してください。</p>\n<div class=\"tbl\" id=\"result62\"></div></section>\n<section id=\"edit62\" hidden></section>\n</dialog>\n");
const Path33=(()=>{
const OK='成立候補',NO='不成立',UNK='情報不足';
const number=x=>typeof x==='number'&&Number.isFinite(x);
const merge=rs=>rs.some(r=>r===NO)?NO:rs.some(r=>r===UNK)?UNK:OK;
const same=(a,b)=>a==null||b==null?UNK:a===b?OK:NO;
const dist=(a,b,max)=>!number(a)||!number(b)?UNK:Math.abs(a-b)<=max?OK:NO;
const id=x=>`${x.roll}/${x.gen}/${x.no}`;
function edge(a,b,z,col,links){
 const k=a.st+'-'+b.st;let rs=[];
 const key=[z,id(a),id(b)].join('|');
 const matches=Array.isArray(links)?links.filter(v=>v.key===key):[]; const registered=matches.length===1?matches[0]:null;
 if(k==='12-13')rs.push(z==='D13'?dist(a.x,b.x,0):OK,registered?registered.allowed===true?OK:NO:UNK);
 else if(k==='13-14')rs.push(dist(a.x,b.x,47));
 else if(k==='14-15')rs.push(same(a.no,b.no),dist(a.x,b.x,0));
 else if(k==='15-16'){
  if(z==='D10')rs.push(OK);
  else if(z!=='D13'||!['西','東'].includes(a.side)||!['西','東'].includes(b.side))rs.push(UNK);
  else rs.push(same(a.side,b.side),same(a.side,col),same(b.side,col));
 }
 else if(k==='16-17')rs.push(dist(a.x,b.x,40),...(z==='D10'?[dist(a.other?.x,b.other?.x,40)]:[]));
 else rs.push(UNK);
 return merge(rs);
}
// Independent, source-backed registration. A candidate's self-declared pair label is not evidence.
function dualPair(c,st,q){
 if(!c.other||c.roll==null||c.gen==null||c.no==null||c.other.no==null)return UNK;
 const rows=(Array.isArray(q.dualPairs)?q.dualPairs:[]).filter(r=>r&&r.st===st&&r.roll===c.roll&&r.gen===c.gen&&r.size==='D10'&&r.west!=null&&r.east!=null&&typeof r.source==='string'&&r.source.trim());
 const related=rows.filter(r=>r.west===c.no||r.east===c.other.no);
 if(!related.length)return UNK;
 // Any duplicate or conflicting bidirectional registration in the relevant component is ambiguous.
 const west=new Set(related.map(r=>r.west)),east=new Set(related.map(r=>r.east));
 const connected=rows.filter(r=>west.has(r.west)||east.has(r.east));
 if(connected.some(r=>rows.filter(x=>x.west===r.west).length!==1||rows.filter(x=>x.east===r.east).length!==1))return UNK;
 return related.some(r=>r.west===c.no&&r.east===c.other.no)?OK:NO;
}
function validate(c,st,q){
 if(!c||c.st!==st)return NO;
 const v=q.online?.[st];let rs=[same(c.size,q.size),v?same(c.roll,v.roll):UNK,v?same(c.gen,v.gen):UNK];
 const dual=st>=16&&q.size==='D10';
 if(!dual)rs.push(same(c.side,q.side));
 else {rs.push(same(c.side,'西'),c.other?same(c.other.side,'東'):UNK,c.other?same(c.other.st,st):UNK,c.other?same(c.other.roll,c.roll):UNK,c.other?same(c.other.gen,c.gen):UNK,c.other?same(c.other.size,q.size):UNK,dualPair(c,st,q),c.other&&c.no===c.other.no?NO:OK);}
 for(const g of dual?[c,c.other]:[c]){
  if(!g){rs.push(UNK);continue;}
  rs.push(g.no==null?UNK:OK,g.available===true?OK:g.available===false?NO:UNK);
  rs.push(number(g.used)&&number(g.limit)?Number.isInteger(g.used)&&Number.isInteger(g.limit)&&g.used>=0&&g.limit>0&&g.used+q.need<=g.limit?OK:NO:UNK);
  rs.push(Array.isArray(g.grades)&&q.grade?g.grades.includes(q.grade)?OK:NO:UNK);
 }
 return merge(rs);
}
function solve(q){
 if(!['D10','D13'].includes(q.size)||!['西','東'].includes(q.side)||!Number.isInteger(q.need)||q.need<1)throw Error('サイズ・列・必要直数を確認');
 let groups=[],diag=[],complete=q.complete===true;for(let st=12;st<=17;st++){
  let all=(q.grooves||[]).filter(c=>c.st===st),found=[],seen=new Set();
  for(let c of all){let k=id(c)+'|'+(c.other?id(c.other):'');if(seen.has(k))return {status:UNK,count:0,unknown:0,rejected:0,diag:[],best:null,examples:[],truncated:false,reason:'個体・世代・溝の重複登録'};seen.add(k);let status=validate(c,st,q);if(status!==NO)found.push({c,status});}
  groups.push(found);diag.push({st,total:all.length,usable:found.filter(v=>v.status===OK).length,unknown:found.filter(v=>v.status===UNK).length});
 }
 let count=0,unknown=0,rejected=0,best=null,examples=[];
 const budget=200000;
 let knownNodes=0,diagNodes=0,knownTruncated=false,diagnosticTruncated=false;
  const edgeFor=(a,b)=>{const prev=q.transitionPrevious,paired=a.st===14&&b.st===15||q.size==='D13'&&a.st===12&&b.st===13;
   if(prev&&paired&&prev[a.st]&&prev[b.st]){const key=g=>[g.roll,g.gen,g.no,g.other?.no??''].join('|');if((key(a)!==prev[a.st])!==(key(b)!==prev[b.st]))return NO;}
   return edge(a,b,q.size,q.side,q.links);};
 function accept(path){count++;let min=Math.min(...path.flatMap(c=>[c,...(c.other?[c.other]:[])]).map(g=>g.limit-g.used));let changes=path.filter(c=>q.current?.[c.st]!==id(c)).length;let score=[changes,-min];let v={path:path.map(c=>({st:c.st,roll:c.roll,gen:c.gen,no:c.no,other:c.other?.no,remaining:Math.min(c.limit-c.used,c.other?c.other.limit-c.other.used:Infinity)})),min,changes};if(!best||score[0]<best.score[0]||score[0]===best.score[0]&&score[1]<best.score[1])best={...v,score};if(examples.length<10)examples.push(v);}
 // First pass visits only fully supported nodes and edges. Missing-data paths cannot consume this budget.
 function known(i,path){if(knownTruncated)return;if(i===groups.length){accept(path);return;}for(let {c,status:s} of groups[i]){if(s!==OK)continue;if(++knownNodes>budget){knownTruncated=true;return;}if(i&&edgeFor(path[i-1],c)!==OK)continue;known(i+1,[...path,c]);if(knownTruncated)return;}}
 // Second pass independently diagnoses incomplete paths, never adds them to valid candidates.
 function diagnose(i,path,status){if(diagnosticTruncated)return;if(i===groups.length){if(status===UNK)unknown++;return;}for(let {c,status:s} of groups[i]){if(++diagNodes>budget){diagnosticTruncated=true;return;}let e=i?edgeFor(path[i-1],c):OK;let next=merge([status,s,e]);if(next===NO){rejected++;continue;}diagnose(i+1,[...path,c],next);if(diagnosticTruncated)return;}}
 known(0,[]);diagnose(0,[],OK);
 const truncated=knownTruncated||diagnosticTruncated;
 return {status:count?OK:unknown||!complete||diag.some(d=>!d.total)||truncated?UNK:NO,count,unknown,rejected,diag,best,examples,truncated,knownTruncated,diagnosticTruncated,knownNodes:Math.min(knownNodes,budget),diagNodes:Math.min(diagNodes,budget)};
}
return {solve,edge,validate,dualPair,id,OK,NO,UNK};})();
function ensure53(ok,msg){if(!ok)throw Error(msg)}
function layout53(st){
 const p={12:'000111',13:'000000111',14:'00000111111',15:'00000111111',16:'111000',17:'11111000000'}[st];
 ensure53(p&&Number.isInteger(st),'対象は#12〜17です');
 return Array.from(p+p,(v,i)=>({no:i+1,z:v==='0'?'D10':'D13',b:i<p.length?'A':'B',n:p.length}))
}
const Fit62=(()=>{
const labels=['照合日','個体番号','改削世代','実測径mm','サイズ','鋼種','列','カリバ番号','累計直','上限直','累計t','WS位置mm','相手番号','使用可否','根拠'];
const exact=(v)=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const number=v=>/^\d+(\.\d+)?$/.test(String(v).trim())?Number(v):NaN;
const id=v=>String(v).normalize('NFKC').trim().replace(/^#/,'').replace(/[ー－−]/g,'-');
function csv(s){
 const rows=parseCsv(s.replace(/^\uFEFF/,'')).filter(r=>r.some(x=>x.trim())),h=rows.shift()||[];
 return {rows,h};
}
function inventory(s){
 const {rows,h}=csv(s);
 if(h[1]!=='スタンド番号'||h[2]!=='ステータス'||h[4]!=='最終更新日'||!rows.length)throw Error('v61のCSVエクスポートを指定してください');
 const stock=new Map();
 for(const r of rows){
  const key=id(r[1]);if(!/^\d+-\d+$/.test(key)||stock.has(key)||r.length!==h.length)throw Error('個体番号の形式・重複・列数を確認してください：'+key);
  stock.set(key,{status:r[2].trim(),update:r[4],active:r[7]?.trim().toLowerCase()==='true'});
 }
 return stock;
}
function facts(s){
 const {rows,h}=csv(s),seen=new Set();
 if(h.join('|')!==labels.join('|')||!rows.length)throw Error('「現物照合表」の列名を確認してください');
 return rows.map((r,i)=>{
  let [day,roll,g,d,size,grade,side,n,u,l,t,x,other,ok,source]=r.map(v=>v.trim());
  roll=id(roll);const st=Number(roll.split('-')[0]),key=[day,roll,g,Number(n)].join('/');
  if(r.length!==labels.length||!exact(day)||!/^\d+-\d+$/.test(roll)||!Number.isInteger(number(g))||!['D10','D13'].includes(size)||!['SD295','SD345'].includes(grade)||!['西','東'].includes(side)||!Number.isInteger(number(n))||+n<=0||seen.has(key))throw Error((i+2)+'行目：日付・個体・世代・サイズ・鋼種・列・溝番号・重複を確認');
  seen.add(key);
  return {day,st,roll,gen:+g,d:number(d),size,grades:[grade],side,no:+n,used:number(u),limit:number(l),t:number(t),x:number(x),mate:other.split('/').filter(Boolean).map(number),available:ok==='可'?true:ok==='不可'?false:null,source};
 });
}
const all=[8,9,10,11,12,13,14,15,16,17];
function required(e){return e.st>=12?all:e.group}
function check(P,e,q,inv,records,asof){
 let bad=[],hold=[],proof=[],choices={},pair=e.group,need=q.need;
 const finish=()=>({state:bad.length?'条件外':hold.length?'保留':'照合候補',why:[...new Set([...bad,...hold])].join(' ／ ')||'登録条件内・現場承認前',proof:proof.join(' ・ ')});
 if(!['D10','D13'].includes(q.size)||!['西','東'].includes(q.side)||!['SD295','SD345'].includes(q.grade)||!Number.isInteger(need)||need<1||need>35||!(q.tons>0&&Number.isFinite(q.tons)))throw Error('サイズ・鋼種・列・必要直・トン数を確認');
 if(required(e).includes(17))hold.push('#17 図面・WS原点未確認');
 if(pending62.length||isSyncing||!syncDiagnosticRemoteRoles)hold.push('台帳同期の確認待ち');
 if(P.errors)hold.push('年計の履歴矛盾');
 if(e.used){
  if(e.pair!=='保持候補')hold.push(e.pair);
  let t=e.bal?.[q.size==='D10'?0:1];
  if(!Number.isFinite(t))hold.push('残量不明');
  else if(t<q.tons*need)bad.push('年計残量 '+t+'t ＜ '+q.tons*need+'t');
 }else if(e.pair!=='日程上の候補'){
  (e.pair==='準備遅れ'||e.pair==='ペア日不一致'?bad:hold).push(e.pair);
 }
 if(e.first)hold.push('先行工程の要確認あり');
 if(!inv.size)hold.push('個体台帳なし');
 else if(asof!==e.day)hold.push('照合日と台帳基準日が異なる');
 if(!records.length)hold.push('実測・溝実績なし');
 if(!records.length&&(!inv.size||asof!==e.day))return finish();
 for(let st of required(e)){
  const x=e.line[st],pool=inv.get(x.roll),tag='#'+st+' ',limit=P.limits[st],candidate=pair.includes(st);
  if(candidate&&!e.used){
   const z=P.events.find(y=>y.day===e.day&&y.st===st);
   if(!z||z.id!==x.roll||z.gen!==x.gen||z.first||z.pair!=='日程上の候補')hold.push(tag+'個体計画要確認');
  }
  if(!pool)hold.push(tag+'台帳なし');
  else if(asof===e.day){
   if(!Number.isFinite(Date.parse(pool.update))||Date.parse(pool.update)>Date.parse(asof+'T23:59:59.999+09:00'))hold.push(tag+'台帳時刻不整合');
   const live=[...inv].filter(([key,v])=>key.startsWith(st+'-')&&v.status==='オンライン');
   const old=candidate?(e.used?e.old:P.events.find(z=>z.day===e.day&&z.st===st)?.old):x.roll;
   if(live.length!==1||live[0][0]!==old||!live[0][1].active)hold.push(tag+'オンライン番号・運用対象を確認');
   const expect=candidate?(e.used?'中古予備（バラシ前）':'新品予備（組込完了）'):'オンライン';
   if(!pool.active)hold.push(tag+'運用3セット対象外');
   if(pool.status!==expect)hold.push(tag+'必要状態 '+expect);
  }
  const raw=records.filter(r=>r.day===e.day&&r.roll===x.roll&&r.gen===x.gen);
  if(!raw.length){hold.push(tag+'世代別の現物資料なし');continue}
  if(new Set(raw.map(r=>r.d)).size!==1||!Number.isFinite(raw[0].d)){hold.push(tag+'実測径未確定');continue}
  if(pool&&(!pool.d||pool.d!==raw[0].d||pool.warning))hold.push(tag+'台帳径・溶射状態を確認');
  if(raw[0].d<=limit.min)bad.push(tag+'廃却径以下');
  if(raw[0].d>limit.max)hold.push(tag+'新径上限を再確認');
  if(candidate){
   const d=e.used?e.diam:P.events.find(z=>z.day===e.day&&z.st===st)?.diam;
   if(!Number.isFinite(d)||Math.abs(raw[0].d-d)>.050001)hold.push(tag+'計画径と実測径を照合');
  }
  const dual=q.size==='D10'&&st>=16;
  const matching=raw.filter(r=>r.size===q.size&&r.grades.includes(q.grade)&&(dual||st<8||r.side===q.side));
  let reasons=[];
  choices[st]=matching.filter(r=>{
   if(!r.source||r.available!==true||!Number.isInteger(r.limit)||r.limit<=0||!Number.isInteger(r.used)){reasons.push('出典・使用可否・直数');return false}
   const west=r.side==='西',ten=q.size==='D10';
   if(st>=12&&st<=15){
    const slot=layout53(st)[r.no-1];
    if(!slot||slot.z!==q.size||slot.b!==(west?'A':'B')){reasons.push('サイズと列の溝番号不一致');return false}
    if(st===12){
     const start=ten?(west?2*r.no-1:10+2*(r.no-7)):r.no+(west?3:6);
     if(!r.mate.includes(start)||(ten&&!r.mate.includes(start+1))){reasons.push('#13対応番号不一致');return false}
    }
    const pos=st===13?[65,95,125,155,185,215,270,320,370,415,445,475,505,535,565,620,670,720]:st>=14?[77,109,141,173,205,235,265,295,325,355,385,415,447,479,511,543,573,603,633,663,693,723]:null;
    if(pos&&pos[r.no-1]!==r.x){reasons.push('WS基準位置を再確認');return false}
   }
   if(st===16){
    const ws=[159,186,213,258.5,281,303.5,497,524,551,596.5,619,641.5];
    if(!(ten?[4,5,6]:[1,2,3]).includes(r.no-(west?0:6))||ws[r.no-1]!==r.x){reasons.push('列・番号・WS基準位置を再確認');return false}
    if(ten&&r.mate[0]!==r.no+(west?6:-6)){reasons.push('東西対応番号');return false}
   }
   if(st===17&&[8,19].includes(r.no)&&q.grade!=='SD345'){reasons.push('SD345専用');return false}
   if(st>=12&&!(r.x>0&&Number.isFinite(r.x))){reasons.push('WS位置なし');return false}
   if(r.used+need>Math.min(limit[q.size],r.limit)){reasons.push('残直不足');return false}
   if(st<=9&&(!Number.isFinite(r.t)||r.t+q.tons*need>limit.tons)){reasons.push('累計t未登録・上限超過');return false}
   return true
  }).map(r=>({...r,limit:Math.min(limit[q.size],r.limit)}));
  if(!choices[st].length)hold.push(tag+(reasons.length?[...new Set(reasons)].join('・'):'該当サイズ・鋼種・列の根拠なし'));
 }
 if(bad.length||hold.length)return finish();
 for(let st of required(e).filter(k=>k<=11)){
  if([7,9,11].includes(st))continue;
  const g=choices[st].find(c=>st<6||choices[st+1].some(d=>d.no===c.no));
  if(!g)hold.push('#'+st+'連動溝なし');
  else proof.push('#'+st+(st>=6?'・'+(st+1):'')+' 溝'+g.no);
 }
 if(e.st<12)return finish();
 const query={...q,online:e.line,grooves:[],links:[],dualPairs:[],complete:false};
 for(let st=12;st<=17;st++){
  let a=choices[st];
  if(st===12)for(let c of a)for(let d of choices[13])if(c.mate.includes(d.no)&&d.mate.includes(c.no)&&c.mate.length===(q.size==='D10'?2:1)&&new Set(c.mate).size===c.mate.length&&c.mate.every(n=>Number.isInteger(n)&&n>0)&&d.mate.length===1)query.links.push({key:[q.size,Path33.id(c),Path33.id(d)].join('|'),allowed:true,source:c.source});
  if(st>=16&&q.size==='D10'){
   for(let c of a.filter(g=>g.side==='西'&&g.mate.length===1)){
    let other=a.find(g=>g.side==='東'&&g.no===c.mate[0]&&g.mate.length===1&&g.mate[0]===c.no);
    if(other){query.grooves.push({...c,other});query.dualPairs.push({st,roll:c.roll,gen:c.gen,size:q.size,west:c.no,east:other.no,source:c.source})}
   }
   if(!query.grooves.some(g=>g.st===st))hold.push('#'+st+'東西ペアの番号・座標・残直');
  }else query.grooves.push(...a);
 }
 if(!query.links.length)hold.push('#12・13対応番号');
 if(!hold.length){
  const s=Path33.solve(query);
  if(s.truncated||!s.best)hold.push(s.truncated?'探索上限':'登録経路が不成立・列と中心差を確認');
  else for(let g of s.best.path)proof.push('#'+g.st+' 溝'+g.no+(g.other?'/'+g.other:'')+' 残'+g.remaining+'直');
 }
 return finish();
}
return {labels,required,inventory,facts,check,exact};
})();
const panel62=(()=>{
 let bundle=null,plan,items=[],list=[],stock=new Map(),facts=[],editing=null,chosen=null,dirty=false;
 const $=id=>document.getElementById(id+'62'),v=id=>$(id).value, E=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const tr=r=>r.map(x=>'<td>'+E(x)+'</td>').join('');
 const table=(head,rows,render=tr)=>'<table><thead><tr>'+head.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr>'+render(r,i)+'</tr>').join('')+'</tbody></table>';
 const save=(name,rows)=>download(name,new Blob(['\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const query=()=>({size:v('size'),side:v('side'),grade:v('grade'),need:+v('need'),tons:+v('tons')});
 const head=['日付','st','取外し／現在線','投入候補','世代','準備／保持開始','台帳状態','判定','理由・選択溝'];
 const cols=({e,z})=>[e.day,'#'+e.st,e.old,e.id,e.gen,e.ready,stock.get(e.id)?.status||'未照合',z.state,z.why+(z.proof?' ／ '+z.proof:'')];
 function redraw(){
  const q=query(),k=q.size==='D10'?0:1,need=q.need*q.tons;
  if(!(Number.isInteger(q.need)&&q.need>=1&&q.need<=35&&q.tons>0&&Number.isFinite(need)))throw Error('必要直は1〜35の整数、t/直は正数を入力してください');
  const run=e=>({e,z:Fit62.check(plan,e,q,stock,facts,v('asof'))}),gaps=plan.days.map(run);
  const annual=plan.events.filter(r=>r.day>=plan.annual),spans=gaps.filter(({e})=>e.from===e.day);
  const metric=(a,b)=>'<div>'+E(a)+'<strong>'+E(b)+'</strong></div>';
  $('facts').innerHTML='<div class="stats">'+metric('年計の交換台回',annual.length)+metric('#17 中古依存',gaps.length+'日')+metric(q.size+' 残量不足',gaps.filter(i=>i.e.bal?.[k]<need).length+'日')+metric('照合保留',gaps.filter(i=>i.z.state==='保留').length+'日')+metric('現物照合候補',gaps.filter(i=>i.z.state==='照合候補').length+'日')+'</div><small>年計容量 '+Math.round(plan.ratio*100)+'%　#4 '+plan.cap+'直　必要量 '+need+'t ／ 判定条件 '+q.size+' '+q.grade+' '+q.side+(q.size==='D10'?'（#16・17は東西同時）':'')+'</small>';
  if(v('st')&&v('st')!=='17')$('facts').querySelectorAll('.stats div:not(:first-child)').forEach(n=>n.remove());
  $('period').innerHTML=spans.length?table(['不足開始','最終日','日数','中古候補','世代','相手 #16','D10残t','D13残t','残量のみで比較'],spans.map(({e})=>[e.from,e.to,gaps.filter(x=>x.e.from===e.from).length,e.id,e.gen,e.line[16].roll,...(e.bal||['不明','不明']),e.bal?.[k]>=need?'数量内・適合別途':e.bal?'不足':'不明'])):'この条件で不足期間なし';
  $('four').innerHTML=plan.comparison.length?table(['各サイズ確保直','17-91組込仮定','成立 / 需要','中古依存日','最小余裕日','初回遅れ'],plan.comparison):'標準容量で月間連動時のみ比較可能です。';
  $('source').textContent='個体台帳 '+stock.size+'件 ／ 現物照合表 '+facts.length+'行';
  $('cards').innerHTML=stock.size?table(['台帳個体','台帳状態','運用対象','年計の初回候補日','年計の照合','中古保持想定日数'],[...stock].sort(([a],[b])=>a.localeCompare(b,'ja',{numeric:true})).map(([id,r])=>{
    const event=annual.find(x=>x.id===id&&x.day>=v('asof'));
    return [id,r.status,r.active?'対象':'対象外',event?.day||'—',event?run(event).z.state:'—',gaps.filter(x=>x.e.id===id&&x.e.day>=v('asof')).length];
  })):'台帳CSVを指定してください。';
  items=v('mode')==='gap'?gaps:(v('mode')==='year'?annual:plan.events.filter(r=>r.day<plan.annual)).map(run);
  list=items.filter(i=>(!v('st')||i.e.st===+v('st'))&&(!v('state')||i.z.state===v('state')));
  $('num').textContent=list.length+'件';
  $('result').innerHTML=table([...head,'照合表'],list,(i,j)=>{
   const a=cols(i);return tr(a.slice(0,7))+'<td class="'+({'条件外':'bad','保留':'wait','照合候補':'ok'})[a[7]]+'">'+a[7]+'</td><td class="long">'+E(a[8])+'</td><td><button data-i="'+j+'">現物入力</button></td>'
  });
  $('export').disabled=false;
  $('num').textContent+=' ／ '+(v('st')?'#'+v('st')+'st':'全台')+'　候補 '+list.filter(x=>x.z.state==='照合候補').length+'　保留 '+list.filter(x=>x.z.state==='保留').length+'　条件外 '+list.filter(x=>x.z.state==='条件外').length;

 }
 function update(calc=false){
  $('error').textContent='';$('edit').hidden=true;$('export').disabled=true;list=[];
  for(const name of ['facts','period','four','result','num','cards'])$(name).textContent='';
  try{
   stock=new Map();$('asof').value=getTodayDateString();
   for(const r of roles){
    const key=String(r.name).normalize('NFKC').trim().replace(/^#/,'');
    if(stock.has(key))throw Error('台帳に重複あり '+key);
    stock.set(key,{status:r.status,active:r.isActiveThreeSet===true,update:r.updatedAt,d:Number(r.currentDiameter),warning:!!getCoatingStatusDisplay(r)?.isWarning});
   }
   $('source').textContent='個体台帳 '+stock.size+'件 ／ 現物照合表 '+facts.length+'行';
   if(!bundle){$('cards').innerHTML='';return}
   if(calc){plan=bundle.find(p=>p.lag===+v('lag'))}if(!plan||+v('lag')!==plan.lag)throw Error('再計算してください');redraw()}catch(e){$('error').textContent=e.message}
 }
 const val=(x)=>Number.isNaN(x)?'':x;
 function row(r){return [r.day,r.roll,r.gen,val(r.d),r.size,r.grades[0],r.side,r.no,val(r.used),val(r.limit),val(r.t),val(r.x),r.mate.join('/'),r.available===true?'可':r.available===false?'不可':'',r.source]}
 function belongs(r,e){return r.day===e.day&&Fit62.required(e).some(k=>e.line[k].roll===r.roll&&e.line[k].gen===r.gen)}
 function form(e){
  editing=e;chosen=facts.filter(r=>belongs(r,e)).map(row);
  const q=query();
  for(const k of Fit62.required(e)){
   const x=e.line[k];
   for(let side of k>=16&&q.size==='D10'?['西','東']:[q.side]){
    if(!chosen.some(c=>c[1]===x.roll&&c[4]===q.size&&c[5]===q.grade&&c[6]===side))chosen.push([e.day,x.roll,x.gen,'',q.size,q.grade,side,'','',plan.limits[k][q.size],'','','','','']);
   }
  }
  $('edit').hidden=false;
  $('edit').innerHTML='<b>'+E(e.day)+'　'+E(e.id)+'　現物入力</b><p>世代0は計算開始時点。現物の刻印・改削履歴と世代を照合してください。上限直は基準値を仮入力。#2〜5は溝番号欄に1、#2〜9は累計t、#12以降はWS位置を入力。#12・13は対応番号を相互入力（D10の#12は2番号を / で区切る）。D10の#16・17は東西の相手番号を相互入力。全行に「可」または「不可」と根拠を記録。溝番号は必須。その他の未確認項目は空欄で保留。追加溝は保存CSVに行を追加してください。</p><div class="tbl entry62">'+table(Fit62.labels,chosen,c=>c.map((x,i)=>'<td>'+(i<3||[4,5,6].includes(i)?E(x):'<input aria-label="'+Fit62.labels[i]+'" data-j="'+i+'" value="'+E(x)+'">')+'</td>').join(''))+'</div><button id="blank62">この日の入力用CSV</button> <button id="apply62">この条件で再判定</button><span id="msg62" class="bad"></span>';
  $('blank').onclick=()=>save(e.day+'_'+e.id+'_入力用.csv',[Fit62.labels,...chosen]);
  $('apply').onclick=()=>{
   try{
    const rows=chosen.map(c=>c.slice());
    $('edit').querySelectorAll('tbody tr').forEach((tr,i)=>tr.querySelectorAll('input').forEach(n=>rows[i][+n.dataset.j]=n.value));
    const str=[Fit62.labels,...facts.filter(r=>!belongs(r,e)).map(row),...rows].map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\n');
    facts=Fit62.facts(str);dirty=true;update();$('result').scrollIntoView({block:'center'});
   }catch(err){$('msg').textContent=err.message}
  };
  $('edit').scrollIntoView({block:'center'});
 }
 function init(){
  for(let k=2;k<=17;k++)$('st').add(new Option('#'+k+'st',k));
  $('params').onchange=e=>update(e.target===$('lag'));$('refresh').onclick=()=>update(true);
  for(let n of ['mode','st','state','asof'])$(n).onchange=()=>{
   if(n==='mode'&&v('mode')==='gap')$('st').value='17';
   if(n==='st'&&v('st')!=='17'&&v('mode')==='gap')$('mode').value='year';
   $('period').closest('section').hidden=!!v('st')&&v('st')!=='17';update()
  };
  $('result').onclick=e=>{if(e.target.dataset.i!=null)form(list[+e.target.dataset.i].e)};

  $('plan').onchange=async()=>{
    const f=$('plan').files[0];if(!f)return;
    bundle=null;plan=null;$('loaded').textContent='未読込';update();
    try{
     if(f.size>5000000)throw Error('年計ファイルが大きすぎます');
     const o=JSON.parse(await f.text());
     if(o.version!==62||!Array.isArray(o.plans)||o.plans.length!==4)throw Error('v62用の年間循環JSONを指定してください');
     for(const lag of [-1,0,7,14]){
      const p=o.plans.find(x=>x.lag===lag);
      if(!p||p.type!=='RollPlan62'||!Fit62.exact(p.annual)||!Fit62.exact(p.end)||!Array.isArray(p.days)||p.days.length>600||!Array.isArray(p.events)||!p.events.length||p.events.length>3000||!Array.isArray(p.comparison))throw Error('年計の構成が異なります');
      for(let i=2;i<=17;i++)if(!['min','max','D10','D13'].every(k=>Number.isFinite(p.limits[i][k])))throw Error('年計の基準値が不足しています');
      for(const e of [...p.days,...p.events]){
       if(!Fit62.exact(e.day)||!Number.isInteger(e.st)||e.st<2||e.st>17||!Array.isArray(e.group)||!e.group.includes(e.st)||e.line[e.st].roll!==e.id||e.line[e.st].gen!==e.gen||!Fit62.required(e).every(k=>e.line[k]?.roll))throw Error('交換計画の個体情報を確認してください');
      }
     }
     bundle=o.plans;$('loaded').textContent=f.name+' ／ '+bundle[0].annual+'〜（終了境界 '+bundle[0].end+'）';update(true);
    }catch(err){$('plan').value='';$('error').textContent=err.message}
  };
  $('input').onchange=async()=>{
    const f=$('input').files[0];if(!f)return;
    if(facts.length&&!confirm('入力済みの現物照合表を置き換えますか？')){$('input').value='';return}
    try{if(f.size>5000000)throw Error('5MB以下のCSVを選択してください');facts=Fit62.facts(await f.text());dirty=false;update()}
    catch(err){$('input').value='';$('error').textContent=err.message;alert('読込失敗。前のデータを維持します。'+err.message)}
  };
  $('export').onclick=()=>{let q=query();save('予備適合_'+q.size+'.csv',[['改削条件','サイズ','鋼種','列','必要直','t/直','台帳基準日',...head],...list.map(i=>[plan.label,q.size,q.grade,q.side,q.need,q.tons,v('asof'),...cols(i)])])};
  $('save').onclick=()=>{save('現物照合表.csv',[Fit62.labels,...facts.map(row)]);dirty=false};
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 }

 return {init,records69(name,size,date){return dirty?[]:facts.filter(x=>x.day===date&&x.roll===String(name).replace(/^#/,'')&&x.size===size&&x.available===true&&Number.isFinite(x.used)&&x.limit>x.used)},open(k,size){
  $('st').value=k;$('mode').value=k==='17'?'gap':'year';$('state').value='';
  if(size)$('size').value=size;
  $('period').closest('section').hidden=k!=='17';
  $('fit').showModal();$('fit').scrollTop=0;update(true);
 },reset(){bundle=null;plan=null;stock.clear();facts=[];dirty=false;$('input').value=$('plan').value='';$('loaded').textContent='年計JSONを指定してください';$('fit').close();$('edit').innerHTML='';update()}};
})();
panel62.init();return panel62;
})();
