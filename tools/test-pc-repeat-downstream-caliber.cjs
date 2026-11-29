'use strict';
const {fixture:previous}=require('./test-pc-second-downstream-caliber.cjs');
const {previewSecondDownstreamCaliber}=require('./pc-second-downstream-caliber.cjs');
const {previewLinked1217}=require('./linked-12-17-combinations.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const {x,s}=previous(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous repeat downstream'},m=x.pathline.masterRows.find(z=>z.rollId==='R17-1'),old=x.pathline.masterRows.find(z=>z.rollId==='R17-0');
 m.calibers=copy(old.calibers);m.totalCalibers=m.calibers.length;m.pairs=copy(old.pairs);
 for(const c of m.calibers)if(c.number===2)c.centerMm=120;else if(c.number===6)c.centerMm=420;
 x.pathline.usageRows=x.pathline.usageRows.filter(z=>z.rollId!==m.rollId);
 x.pathline.usageRows.push(...m.calibers.map(c=>({...v,stand:'17',rollId:m.rollId,generation:m.generation,number:c.number,runs:[1,5].includes(c.number)?1:0,available:true})));
 x.pathline.exchangeSelections.find(z=>z.demandId==='g17').selection['17']=[1,5];
 s.throughDate='2027-04-20';s.maxCaliberBatches=2;
 s.days.push({...s.days.at(-1),date:'2027-04-19',productionAmount:0,operatingHours:0,shift1Team:'',shift3Team:''},{...s.days.at(-1),date:'2027-04-20'});
 s.slots=[];
 const pre=previewSecondDownstreamCaliber(x,s,api),template=x.slots[0];
 const make=(date,ds)=>({...template,...v,id:'repeat-down-'+date,date,reserved:[],eligibility:ds.map(d=>({...template.eligibility[0],...v,demandId:d.id,deadlineBasis:d.deadlineBasis}))});
 s.slots.push(make('2027-04-17',pre.demands));
 const next=previewSecondDownstreamCaliber(x,s,api);
 s.slots.push(make('2027-04-19',next.demands.filter(d=>d.id.includes('@'))));
 return {x,s};
}
function selfTest(api){
 const {x,s}=fixture(api),before=JSON.stringify({x,s}),run=(a=x,b=s)=>previewSecondDownstreamCaliber(a,b,api),r=run(),mut=fn=>{const a=copy(x),b=copy(s);fn(a,b);return run(a,b);};
 const e=r.events[1],l=r.endingUsage;
 const missing=mut((a,b)=>b.slots.pop()),cap=mut((a,b)=>b.maxCaliberBatches=1),wrong=mut((a,b)=>{const m=a.pathline.masterRows.find(z=>z.rollId==='R17-1');m.calibers.find(c=>c.number===6).centerMm=441;});
 const edge=mut((a,b)=>{a.pathline.masterRows.find(z=>z.rollId==='R17-1').calibers.find(c=>c.number===6).centerMm=440;});
 const grade=mut((a,b)=>{const m=a.pathline.masterRows.find(z=>z.rollId==='R17-1');m.calibers.filter(c=>[2,6].includes(c.number)).forEach(c=>c.grades=['SD345']);m.pairs.find(p=>p.west===2).grades=['SD345'];});
 return {tests:[
 ['two successive batches with second #13 only',r.repeatedCaliberBatchesComplete&&r.events.length===2&&e.changes.map(z=>z.join(',')).join('|')==='13'],
 ['first batch #14/15 and #17',r.events[0].changes.map(z=>z.join(',')).sort().join('|')==='14,15|17'],
 ['D10 #12 remains same while #13 moves from 1 to 2',e.oldSelection['12'][0]===e.newSelection['12'][0]&&e.oldSelection['13'][0]===1&&e.newSelection['13'][0]===2],
 ['old #13 six runs preserved; new #13 one run; #12 seven',l.find(z=>z.rollId==='R13-1'&&z.number===1).runs===6&&l.find(z=>z.rollId==='R13-1'&&z.number===2).runs===1&&l.find(z=>z.rollId==='R12-1'&&z.number===1).runs===7],
 ['#13 standalone 180 minutes including red pass',r.allocations.find(z=>z.stands.join(',')==='13').minutes===180],
 ['14 prior and added intervals without overlap',r.calendar.length===14&&new Set(r.calendar.map(z=>z.id)).size===14],
 ['missing second stop retains first batch and demand',missing.events.length===1&&missing.held.some(z=>z.requiredExchange)&&missing.endingSelection['13'][0]===1],
 ['explicit repeat cap retains next need',cap.events.length===1&&cap.held.some(z=>z.requiredExchange)],
 ['east 40 accepted, 41 rejected or alternate path required',edge.repeatedCaliberBatchesComplete&&edge.events[0].checks.some(z=>z.segment==='16→17'&&z.column==='東'&&z.deltaMm===40)&&(!wrong.repeatedCaliberBatchesComplete||wrong.events[0].newSelection['16'].join(',')!=='1,5')],
 ['SD345 exclusive replacement unavailable to SD295',grade.held.length>0&&!grade.events.some(z=>z.newSelection['17'].join(',')==='2,6')],
 ['no mutation no actual authority',JSON.stringify({x,s})===before&&!r.operationAuthorized&&!r.writeAllowed&&!r.periodComplete]
 ],result:r,edge,wrong,grade};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
