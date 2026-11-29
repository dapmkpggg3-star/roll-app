'use strict';
const {fixture:previous}=require('./test-pc-shared-deadline-checkpoint.cjs');
const {previewSecondDownstreamCaliber}=require('./pc-second-downstream-caliber.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const x=previous(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous downstream next'},cursor=api.addDays(x.throughDate,1);
 const s={...v,anonymousOnly:true,sourceThroughDate:x.throughDate,throughDate:'2027-04-18',days:[],slots:[]};
 for(let d=cursor;d<=s.throughDate;d=api.addDays(d,1)){const stop=d==='2027-04-17';s.days.push({...x.days.at(-1),...v,date:d,recordKind:'plan',size:'D10',grade:'SD295',productionAmount:stop?0:400,operatingHours:stop?0:5,shift1Team:stop?'':'A',shift3Team:'',shiftEvidenceVerified:true,exchangeCapacity:2,reservedExchangeCount:0});}
 const pre=previewSecondDownstreamCaliber(x,s,api);
 const template=x.slots[0];s.slots=[{...template,...v,id:'downstream-next-stop',date:'2027-04-17',reserved:[],eligibility:pre.demands.map(d=>({...template.eligibility[0],...v,demandId:d.id,deadlineBasis:d.deadlineBasis}))}];
 return {x,s};
}
function selfTest(api){
 const {x,s}=fixture(api),before=JSON.stringify({x,s}),run=(a=x,b=s)=>previewSecondDownstreamCaliber(a,b,api),r=run(),mut=fn=>{const a=copy(x),b=copy(s);fn(a,b);return run(a,b);};
 const missing=mut((a,b)=>b.slots=[]),gap=mut((a,b)=>b.days.splice(1,1)),occupied=mut((a,b)=>b.days.find(d=>d.date==='2027-04-17').reservedExchangeCount=2),size=mut((a,b)=>b.days[0].size='D13'),grade=mut((a,b)=>b.days[0].grade='SD345'),noNext=mut((a,b)=>a.pathline.usageRows.filter(z=>z.rollId==='R14-1'&&z.number===2).forEach(z=>z.available=false)),extended=mut((a,b)=>{b.throughDate='2027-04-19';b.days.push({...b.days.at(-1),date:b.throughDate});});
 const event=r.events[0],initial=r.first.checkpoint;
 return {tests:[
 ['next #14/15 paired caliber batch allocated and replayed',r.oneNextCaliberBatchComplete&&event.changes.map(z=>z.join(',')).join('|')==='14,15'&&r.allocations[0].date==='2027-04-17'],
 ['initial exact online identities retained, 17 six groove master',initial.endingOnline.find(z=>z.stand==='17').rollId==='R17-1'&&r.production.every(z=>z.consumption.filter(a=>a.stand==='17').every(a=>a.rollId==='R17-1'))],
 ['D10 8 groove increments per one operating run',r.production.length===5&&r.production.every(z=>z.operatingRuns===1&&z.consumption.length===8&&z.consumption.every(a=>a.after===a.before+1))],
 ['no reset of previous 14/15 cumulative usage',r.endingUsage.find(z=>z.rollId==='R14-1'&&z.number===1).runs===5&&r.endingUsage.find(z=>z.rollId==='R14-1'&&z.number===2).runs===1],
 ['nonexchanged identities and selections stay unchanged',event.oldSelection['13'][0]===event.newSelection['13'][0]&&event.newSelection['14'][0]===2&&event.newSelection['15'][0]===2&&JSON.stringify(event.newSelection['17'])===JSON.stringify(event.oldSelection['17'])],
 ['full path checks incl separate east and west',event.checks.filter(z=>z.segment==='16→17').length===2&&event.checks.every(z=>z.deltaMm==null||z.deltaMm<=(z.limitMm??47))],
 ['preserve prior 11 reservations and one added',r.calendar.length===12&&JSON.stringify(r.calendar.slice(0,11))===JSON.stringify(initial.calendar)],
 ['missing or occupied slot retains need without selection change',missing.held.some(z=>z.requiredExchange)&&occupied.held.some(z=>z.requiredExchange)&&missing.events.length===0&&occupied.events.length===0],
 ['missing date, size or grade change held',gap.production.length===0&&size.production.length===0&&grade.production.length===0],
 ['unavailable alternative or next exhausted pair preserves next need',noNext.held.length>0&&extended.held.some(z=>z.requiredExchange)&&!extended.events.some(z=>z.rollChanged)],
 ['no mutation or actual authority',JSON.stringify({x,s})===before&&!r.actualCompletion&&!r.continuationReady&&!r.periodComplete&&!r.operationAuthorized&&!r.writeAllowed]
 ],result:r};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
