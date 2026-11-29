'use strict';
const {fixture:first}=require('./test-pc-shared-deadline-checkpoint.cjs');
const {previewSecondSingleDemand}=require('./pc-second-single-demand.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const x=first(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous next online opening'},cursor=api.addDays(x.throughDate,1),throughDate='2027-05-31',stops=['2027-05-10','2027-05-11','2027-05-12','2027-05-13'];
 const s={...v,anonymousOnly:true,sourceThroughDate:x.throughDate,throughDate,days:[],slots:[],openings:[]};
 for(let d=cursor;d<=throughDate;d=api.addDays(d,1))s.days.push({...x.days[0],...v,date:d,recordKind:'plan',productionAmount:stops.includes(d)?0:400,shift1Team:stops.includes(d)?'':'A',operatingHours:stops.includes(d)?0:5,exchangeCapacity:1,reservedExchangeCount:0});
 for(const k of ['2','3','4','5']){
  const g=x.groups.find(g=>g.stands.join(',')===k),q=x.singleInputs.find(q=>q.stand===k),r=q.roles.find(r=>r.status==='new-standby'),slot=x.slots.find(t=>t.eligibility.some(e=>e.demandId===g.id));
  s.openings.push({...v,stand:k,identity:JSON.stringify([k,r.rollId,r.generation]),atExchangeDate:slot.date,tons:0,forecastOnly:true});
 }
 const pre=previewSecondSingleDemand(x,s,api);
 const template=x.slots.find(t=>t.eligibility.some(e=>e.demandId==='g2'));
 for(const date of stops)s.slots.push({...template,...v,id:'second-stop-'+date,date,eligibility:pre.demands.map(d=>({...template.eligibility[0],...v,demandId:d.id,deadlineBasis:d.deadlineBasis}))});
 return {x,s};
}
function selfTest(api){
 const {x,s}=fixture(api),before=JSON.stringify({x,s}),run=(q=s)=>previewSecondSingleDemand(x,q,api),r=run();
 const gap=copy(s);gap.days.splice(1,1);
 const wrong=copy(s);wrong.openings[0].identity='wrong-generation';
 const noSlots=copy(s);noSlots.slots=[];
 const occupied=copy(s);occupied.days.forEach(d=>{if(occupied.slots.some(t=>t.date===d.date))d.reservedExchangeCount=1;});
 const high=copy(s);high.openings[0].tons=14000;
 const overlap=copy(s);overlap.days.push(copy(overlap.days[0]));
 const f=k=>r.forecasts.find(q=>q.stand===k);
 return {tests:[
 ['four demands and four nonoverlapping stop proposals',r.demands.length===4&&r.allocations.length===4&&new Set(r.allocations.map(a=>a.date)).size===4&&r.held.length===0],
 ['first identity and next cursor separate',r.cursor==='2027-04-13'&&r.forecasts.every(q=>q.identity.endsWith('-1","g1"]')&&q.firstExchangeDate<q.cursor&&q.openingTons===400)],
 ['real limits and cumulative consumption, no double count',f('2')?.forecast.triggers[0].limit===14000&&f('3')?.forecast.triggers[0].limit===12000&&f('4')?.forecast.triggers[0].limit===15000&&f('5')?.forecast.triggers[0].limit===12500],
 ['prior eleven reservations preserved plus four future',r.firstCalendarCount===11&&r.calendar.length===15&&JSON.stringify(r.calendar.slice(0,11))===JSON.stringify(r.first.checkpoint.calendar)],
 ['missing day blocks rather than zero fill',run(gap).allocations.length===0&&run(gap).held.length>0],
 ['wrong identity excludes stand 2',!run(wrong).allocations.some(a=>a.stands.includes('2'))&&run(wrong).held.some(h=>h.stand==='2')],
 ['missing stops preserves required demand',run(noSlots).held.filter(h=>h.requiredExchange).length===4],
 ['already consumed daily capacity retains demands',run(occupied).allocations.length===0&&run(occupied).held.filter(h=>h.requiredExchange).length===4],
 ['prior-window threshold holds rather than double consumes',run(high).held.some(h=>h.stand==='2'&&h.requiredExchange===true)],
 ['duplicate future day blocks',run(overlap).allocations.length===0],
 ['no mutation or physical authorization',JSON.stringify({x,s})===before&&!r.physicalExchangeComplete&&!r.continuationReady&&!r.periodComplete&&!r.writeAllowed&&!r.operationAuthorized]
 ],result:r};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
