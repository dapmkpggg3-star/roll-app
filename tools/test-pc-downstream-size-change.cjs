'use strict';
const {fixture:previous}=require('./test-pc-second-downstream-caliber.cjs');
const {previewSecondDownstreamCaliber}=require('./pc-second-downstream-caliber.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const {x,s}=previous(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous D13 size and repeat'},ks=['12','13','14','15','16','17'];
 const ms=Object.fromEntries(ks.map(k=>[k,x.pathline.masterRows.find(m=>m.rollId==='R'+k+'-1')]));
 const identity=(k,n)=>JSON.stringify([k,ms[k].rollId,ms[k].generation,n]);
 const gro=(k)=>ms[k].calibers.filter(c=>c.size==='D13');
 const groups=(a,b)=>a.column===b.column;
 for(const c of gro('12')){
  const mate=gro('13').find(z=>z.centerMm===c.centerMm&&z.column===c.column);
  x.pathline.link1213Evidence.push({...v,confirmed:true,size:'D13',grade:'SD295',fromIdentity:identity('12',c.number),toIdentities:[identity('13',mate.number)]});
 }
 x.pathline.approachEvidence=[];x.pathline.foldEvidence=[];
 for(const [a,b,arr] of [['13','14',x.pathline.approachEvidence],['15','16',x.pathline.foldEvidence]])for(const m of gro(a))for(const n of gro(b))if(groups(m,n))arr.push({...v,confirmed:true,size:'D13',grade:'SD295',fromIdentity:identity(a,m.number),toIdentity:identity(b,n.number)});
 const sel=Object.fromEntries(ks.map(k=>[k,[gro(k).find(c=>c.column==='西').number]]));
 for(const k of ['12','13'])x.pathline.usageRows.find(u=>u.rollId===ms[k].rollId&&u.number===sel[k][0]).runs=api.monthlyUsageThreshold(k,'D13').runs-1;
 s.throughDate='2027-04-17';s.maxCaliberBatches=2;s.days=s.days.slice(0,5);
 for(const d of s.days){
  const stop=['2027-04-14','2027-04-16'].includes(d.date),d13=d.date>='2027-04-15';Object.assign(d,{size:d13?'D13':'D10',productionAmount:stop?0:400,operatingHours:stop?0:5,shift1Team:stop?'':'A',shift3Team:'',exchangeCapacity:2,reservedExchangeCount:0});
 }
 s.sizeChange={...v,fromSize:'D10',toSize:'D13',grade:'SD295',resumeDate:'2027-04-15',noProductionConfirmed:true,selection:sel,onlineIdentities:Object.fromEntries(ks.map(k=>[k,JSON.stringify([k,ms[k].rollId,ms[k].generation])]))};
 s.slots=[];
 const template=x.slots[0],slot=(date,ds)=>({...template,...v,id:'d13-stop-'+date,date,reserved:[],eligibility:ds.map(d=>({...template.eligibility[0],...v,demandId:d.id,deadlineBasis:d.deadlineBasis,redPassIncluded:true,redPassBasis:'anonymous included'}))});
 const pre=previewSecondDownstreamCaliber(x,s,api);s.slots.push(slot('2027-04-14',pre.demands));
 const next=previewSecondDownstreamCaliber(x,s,api);s.slots.push(slot('2027-04-16',next.demands.filter(d=>d.workType==='caliberChange')));
 return {x,s};
}
function selfTest(api){
 const {x,s}=fixture(api),before=JSON.stringify({x,s}),run=(a=x,b=s)=>previewSecondDownstreamCaliber(a,b,api),r=run(),mut=fn=>{const a=copy(x),b=copy(s);fn(a,b);return run(a,b);},e=r.events[0],l=r.endingUsage;
 const bad=mut((a,b)=>b.sizeChange.selection['13']=[4]),missing=mut((a,b)=>delete b.sizeChange),noFold=mut((a,b)=>a.pathline.foldEvidence=[]),badPos=mut((a,b)=>a.pathline.masterRows.find(m=>m.rollId==='R13-1').calibers.find(c=>c.number===4).centerMm+=1),red=mut((a,b)=>b.slots[0].eligibility[0].redPassIncluded=false),noRed=mut((a,b)=>delete b.slots[0].eligibility[0].redPassBasis),occupied=mut((a,b)=>{b.slots[0].endMinute=800;}),wrongId=mut((a,b)=>b.sizeChange.onlineIdentities['12']='wrong');
 const nr=k=>api.monthlyUsageThreshold(k,'D13').runs;
 return {tests:[
 ['D10→D13 explicit full stop and included red pass 360 minutes',r.held.length===0&&r.sizeChanges.length===1&&r.sizeChanges[0].allocation.minutes===360&&r.sizeChanges[0].date==='2027-04-14'],
 ['D13 pair #12 and #13 only on next stop',r.events.length===1&&e.changes.map(z=>z.join(',')).join('|')==='12,13'&&e.allocations[0].minutes===240&&e.allocations[0].date==='2027-04-16'],
 ['D13 one run increments six individual grooves, no second column',r.production.filter(z=>z.size==='D13').length===2&&r.production.filter(z=>z.size==='D13').every(z=>z.operatingRuns===1&&z.consumption.length===6&&z.consumption.every(a=>a.after===a.before+1)&&z.selection['16'].length===1&&z.selection['17'].length===1)],
 ['D10 prior usage retained, D13 old/new accumulated',l.find(z=>z.rollId==='R12-1'&&z.number===1).runs===2&&l.find(z=>z.rollId==='R13-1'&&z.number===1).runs===2&&['12','13'].every(k=>l.find(z=>z.rollId==='R'+k+'-1'&&z.number===e.oldSelection[k][0]).runs===nr(k)&&l.find(z=>z.rollId==='R'+k+'-1'&&z.number===e.newSelection[k][0]).runs===1)],
 ['paired matching center, fold evidence, single 16→17 check',e.checks[0].rule==='中心完全一致・1対1'&&e.checks[0].deltaMm===0&&e.checks.some(z=>z.rule==='D13同列・個体別対応')&&e.checks.filter(z=>z.segment==='16→17').length===1],
 ['size change without red pass included uses 390 minutes',red.sizeChanges[0]?.allocation.minutes===390&&red.held.length===0],
 ['invalid alignment, unknown fold or mismatched linked selection held',bad.sizeChanges.length===0&&badPos.sizeChanges.length===0&&noFold.sizeChanges.length===0],
 ['missing instruction, red evidence, insufficient time or wrong identity held', [missing,noRed,occupied,wrongId].every(z=>z.sizeChanges.length===0&&z.held.length>0&&z.production.length===1)],
 ['11 initial and 2 new rolling intervals retained, no role change',r.calendar.length===13&&r.sizeChanges.every(z=>!z.rollChanged)&&r.events.every(z=>!z.rollChanged&&!z.reworkGenerated)],
 ['no mutation and no actual approval',JSON.stringify({x,s})===before&&!r.operationAuthorized&&!r.writeAllowed&&!r.periodComplete]
 ],result:r,red};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
