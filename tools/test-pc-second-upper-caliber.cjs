'use strict';
const {fixture:previous}=require('./test-pc-second-single-demand.cjs');
const {previewSecondSingleDemand}=require('./pc-second-single-demand.cjs');
const {previewSecondUpperCaliber}=require('./pc-second-upper-caliber.cjs');
const {deriveUpperGroup}=require('./caliber-lifetime-policy.cjs');
const {carryUsage}=require('./repeated-upper-caliber.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const {x,s}=previous(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous upper caliber'},stopByPair={'6,7':'2027-04-28','8,9':'2027-04-25','10,11':'2027-04-19'},counts={'6':6,'8':8,'10':14};
 // Explicit field-count test for #8/9; other counts are anonymous.
 for(const q of x.pairedInputs.filter(q=>['6','8','10'].includes(q.stand))){
  const n=counts[q.stand];
  for(const m of q.replacementUsage){const row=m.caliberLedger.calibers[1];m.caliberLedger.totalCalibers=n;m.caliberLedger.calibers=[m.caliberLedger.calibers[0],...Array.from({length:n-1},(_,i)=>({...row,id:String(i+2)}))];}
 }
 for(const d of s.days){if(Object.values(stopByPair).includes(d.date)){Object.assign(d,{productionAmount:0,operatingHours:0,shift1Team:'',shift3Team:'',nightProductionAmount:0});}else{Object.assign(d,{shift1Team:'',shift3Team:d.productionAmount?'B':'',nightProductionAmount:d.productionAmount});}}
 const pre=previewSecondSingleDemand(x,s,api);
 // Refresh single eligibility for the changed verified calendar.
 for(const slot of s.slots)slot.eligibility=pre.demands.map(d=>({...slot.eligibility[0],demandId:d.id,deadlineBasis:d.deadlineBasis}));
 const c=pre.first.checkpoint,cursor=api.addDays(x.throughDate,1),template=x.slots.find(t=>t.eligibility.some(e=>e.demandId==='g2'));
 s.upperCaliberSelections=[];
 for(const g of c.groups.filter(g=>Object.hasOwn(stopByPair,g.stands.join(',')))){
  const r=g.pairReplay[0],start=api.addDays(g.exchange.date,1),prefix=x.days.filter(d=>d.date>=start),opening=carryUsage(x,{...g.openingGroup,members:r.replacementUsage},r.endingUsage,prefix,api),f=api.deriveFirstMonthlyExchange({referenceDate:cursor,throughDate:s.throughDate,days:s.days,group:opening.group});
  const date=stopByPair[g.stands.join(',')],slot={...template,...v,id:'next-caliber-'+g.stands.join('-'),date,eligibility:[{...template.eligibility[0],...v,demandId:g.demandId,deadlineBasis:f.demand.deadlineBasis}]};
  s.slots.push(slot);
  s.upperCaliberSelections.push({...v,demandId:g.demandId,date,startMinute:slot.startMinute,endMinute:slot.startMinute+api.monthlyExchangeEffort('caliberChange',g.stands,'D10').minutes,size:'D10',pairFitConfirmed:true,fitBasis:'anonymous fit',members:opening.group.members.map(m=>({...v,standKey:m.standKey,identity:m.caliberLedger.identity,oldId:'1',nextId:'2'}))});
 }
 return {x,s};
}
function selfTest(api){
 const {x,s}=fixture(api),before=JSON.stringify({x,s}),run=(a=x,b=s)=>previewSecondUpperCaliber(a,b,api),r=run(),mut=(fn)=>{const a=copy(x),b=copy(s);fn(a,b);return run(a,b);};
 const e=k=>r.events.find(q=>q.stands[0]===k),l=k=>r.prefixes.find(q=>q.stands[0]===k)?.lifetime;
 const used=mut((a,b)=>b.upperCaliberSelections.find(q=>q.demandId==='paired-8-9').members[0].nextId='1');
 const missing=mut((a,b)=>b.upperCaliberSelections=b.upperCaliberSelections.filter(q=>q.demandId!=='paired-8-9'));
 const wrong=mut((a,b)=>b.upperCaliberSelections.find(q=>q.demandId==='paired-10-11').members[0].identity='wrong');
 const setup=mut((a,b)=>b.days.find(d=>d.date==='2027-04-27').nightProductionAmount=null);
 const unavailable=mut((a,b)=>{const m=a.pairedInputs.find(q=>q.stand==='8').replacementUsage[0];m.caliberLedger.calibers[7].state='unavailable';});
 const collision=mut((a,b)=>b.days.find(d=>d.date==='2027-04-25').reservedExchangeCount=1);
 const absent=(z,k)=>!z.events.some(q=>q.stands.includes(k));
 return {tests:[
 ['three next caliber exchanges, not physical roll changes',r.allThreeNextCalibers&&r.events.every(q=>!q.rollChanged&&!q.reworkGenerated&&q.allocation.workType==='caliberChange')],
 ['three pairs continue new identities and first usage',r.prefixes.length===3&&r.prefixes.every(q=>q.group.members.every(m=>m.rollId.endsWith('-1')&&m.generation==='g1'))&&l('8').every(q=>q.remainingNormalTons===41720)],
 ['8/9 eight calibers, 5265 each 42120 individually',l('8').every(q=>q.totalCalibers===8&&q.nominalRollTons===42120&&q.limit.tons===5265)],
 ['6/7 per caliber 6075; 10/11 8 runs',l('6').every(q=>q.limit.tons===6075)&&l('10').every(q=>q.limit.runs===8)],
 ['old caliber preserved as used; next unused becomes active',r.events.every(q=>q.postChangeGroup.members.every(m=>m.caliberLedger.calibers[0].state==='used'&&m.caliberLedger.calibers[1].state==='active'))],
 ['no residual reuse, 8/9 seven remaining after first change',e('8')?.postChangeLifetime.every(q=>q.remainingNormalTons===36855&&q.usedResidualExcludedTons>0&&q.reuseAllowed===false)],
 ['6st setup previous operating night',e('6')?.setupInstruction?.date==='2027-04-27'],
 ['first 11 plus singles 4 plus upper 3 common reservations',r.calendar.length===18&&JSON.stringify(r.calendar.slice(0,15))===JSON.stringify(r.single.calendar)],
 ['used selection, missing selection and identity mismatch held',absent(used,'8')&&absent(missing,'8')&&absent(wrong,'10')],
 ['missing setup evidence or occupied day preserves demand',absent(setup,'6')&&absent(collision,'8')&&collision.held.some(q=>q.stands?.includes('8')&&q.requiredExchange)],
 ['unavailable groove lowers nominal individual life only',unavailable.prefixes.find(q=>q.stands[0]==='8')?.lifetime[0].nominalRollTons===36855&&unavailable.prefixes.find(q=>q.stands[0]==='8')?.lifetime[1].nominalRollTons===42120],
 ['input unchanged; followup demands retained; no authority',JSON.stringify({x,s})===before&&r.events.every(q=>q.followup&&!q.actualCompletion)&&!r.continuationReady&&!r.periodComplete&&!r.operationAuthorized&&!r.writeAllowed]
 ],result:r};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
