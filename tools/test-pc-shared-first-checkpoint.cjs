'use strict';
const {fixture,makeCases}=require('./test-pc-shared-all16-real.cjs');
const {previewFirstSharedCheckpoint}=require('./pc-shared-first-checkpoint.cjs');
function selfTest(api){
 const {x,cases}=makeCases(api),before=JSON.stringify(x),r=previewFirstSharedCheckpoint(x,api),c=r.checkpoint;
 const short=previewFirstSharedCheckpoint(cases.short,api),clash=previewFirstSharedCheckpoint(cases.clash,api);
 const rows=c?.groups.flatMap(g=>g.members)||[];
 return [
 ['real all16 initial output captured',r.handoffCaptured&&c.groups.length===11&&rows.length===16],
 ['48 roles and 16 dispositions retained',rows.reduce((n,m)=>n+m.roles.length,0)===48&&rows.filter(m=>m.disposition.rework).length===15&&rows.filter(m=>m.disposition.kind==='successor-needed').length===1],
 ['common 11 rolling and 16 legacy workshop reservations retained',c?.calendar.filter(q=>q.area==='rolling').length===11&&c.calendar.filter(q=>q.area==='workshop').length===16],
 ['upstream and downstream replay evidence preserved',c?.groups.filter(g=>g.pairReplay.length).length===3&&c.groups.filter(g=>g.pathlineEvents.length).length===4],
 ['missing slot preserves held demand without checkpoint',!short.handoffCaptured&&!short.checkpoint&&short.held.some(h=>h.stand==='5'&&h.requiredExchange)],
 ['workshop conflict preserves old reserve without checkpoint',!clash.handoffCaptured&&!clash.checkpoint&&clash.held.some(h=>h.stand==='2'&&h.oldReserveRetained)],
 ['version mismatch fails closed',!previewFirstSharedCheckpoint({...x,sourceRevision:'other'},api).handoffCaptured],
 ['no executable state or authorization',!r.continuationReady&&!r.periodComplete&&!r.operationAuthorized&&!r.writeAllowed&&c?.actualCompletion===false],
 ['input untouched and independent copy',JSON.stringify(x)===before&&c?.groups[0].openingGroup!==x.groups[0]],
 ['#12 successor not silently admitted',rows.some(m=>m.stand==='12'&&m.disposition.kind==='successor-needed'&&m.roles.some(q=>q.status==='retirement-review'))]
 ];
}
module.exports={selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const tests=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
