'use strict';
const {fixture:previous}=require('./test-pc-second-upper-caliber.cjs');
const {previewSecondUpperCaliber}=require('./pc-second-upper-caliber.cjs');
const {previewSecondSingleDemand}=require('./pc-second-single-demand.cjs');
const {previewSecondUpperRepeat}=require('./pc-second-upper-repeat.cjs');
const {deriveUpperGroup}=require('./caliber-lifetime-policy.cjs');
const {carryUsage}=require('./repeated-upper-caliber.cjs');
const copy=x=>JSON.parse(JSON.stringify(x)),id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
function fixture(api){
 const {x,s}=previous(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous repeated upper'},template=copy(s.slots.find(t=>t.id.startsWith('next-caliber'))),stop=new Set(s.slots.map(t=>t.date));
 for(let d='2027-04-29',i=0;d<='2028-02-29';d=api.addDays(d,1),i++){
  const production=i%2===0&&!stop.has(d)?400:0,old=s.days.find(r=>r.date===d);
  const row={...(old||s.days[0]),date:d,productionAmount:production,shift1Team:'',shift3Team:production?'B':'',operatingHours:production?5:0,nightProductionAmount:production,exchangeCapacity:1,reservedExchangeCount:0};
  if(old)Object.assign(old,row);else s.days.push(row);
 }
 s.throughDate='2028-02-29';
 const single=previewSecondSingleDemand(x,s,api);
 for(const slot of s.slots.filter(t=>!t.id.startsWith('next-caliber')))slot.eligibility=single.demands.map(d=>({...slot.eligibility[0],demandId:d.id,deadlineBasis:d.deadlineBasis}));
 const first=previewSecondUpperCaliber(x,s,api);
 const p={...v,anonymousOnly:true,throughDate:s.throughDate,slots:[],selections:[],pairs:[]},used=new Set(first.calendar.map(z=>z.date));
 for(const e of first.events){
  const g=first.single.first.checkpoint.groups.find(q=>q.stands.join(',')===e.stands.join(',')),oldInput=x.pairedInputs.find(q=>q.stand===e.stands[0]),members=[],oldIds={},newIds={},diameters={};
  for(const m of g.members){
   const old=m.roles.find(z=>z.status==='online'),spare=m.roles.find(z=>z.status==='new-standby'),orig=oldInput.members.find(z=>z.stand===m.stand),u=copy(e.postChangeGroup.members.find(z=>z.standKey===m.stand));
   u.rollId=spare.rollId;u.generation=spare.generation;u.identity=u.caliberLedger.identity=id(spare);u.caliberLedger.calibers=u.caliberLedger.calibers.map((z,i)=>({...z,state:i===0?'active':'unused',tons:z.tons===null?null:0,runs:z.runs===null?null:0}));u.openingUsedTons=u.caliberLedger.calibers[0].tons;u.activeCalibers=u.caliberLedger.calibers[0].runs===null?[]:[{id:'1',runs:0}];
   members.push({...v,stand:m.stand,onlineIdentity:id(old),replacementIdentity:id(spare),diameter:{...orig.diameter,rollId:old.rollId,generation:old.generation,identity:id(old),currentMm:old.diameterMm},diameterHistory:copy(orig.diameterHistory),replacementUsage:u});oldIds[m.stand]=id(old);newIds[m.stand]=id(spare);diameters[m.stand]=spare.diameterMm;
  }
  const compatibility={...v,size:'D10',status:'compatible',lineFitConfirmed:true,oldIdentities:oldIds,replacementIdentities:newIds,replacementDiameters:diameters};
  p.pairs.push({...v,stands:e.stands,compatibility,members,anonymousOnly:true});
  let group=copy(e.postChangeGroup),cursor=api.addDays(e.allocation.date,1);
  for(let step=0;step<30;step++){
   const d=deriveUpperGroup(x,group,api);if(d.status!=='derived')throw Error(d.reason);group=d.group;
   const f=api.deriveFirstMonthlyExchange({referenceDate:cursor,throughDate:s.throughDate,days:s.days.filter(z=>z.date>=cursor),group});
   if(!f.demand)break;
   const row=s.days.filter(z=>z.date>=cursor&&z.date<f.demand.latestDate&&z.productionAmount===0&&!used.has(z.date)).at(-1);if(!row)throw Error('fixture lacks stop '+group.id+' '+f.demand.latestDate);
   used.add(row.date);const date=row.date,minutes=api.monthlyExchangeEffort(f.demand.workType,group.stands,'D10').minutes;
   p.slots.push({...template,...v,id:'repeat-'+group.id+'-'+date,date,reserved:[],eligibility:[{...template.eligibility[0],...v,demandId:group.id,deadlineBasis:f.demand.deadlineBasis,compatibilityBasis:compatibility.basis}]});
   if(f.demand.workType==='rollChange')break;
   const sel={...v,demandId:group.id,date,startMinute:template.startMinute,endMinute:template.startMinute+minutes,size:'D10',pairFitConfirmed:true,fitBasis:'anonymous fit',members:[]};
   const prod=s.days.filter(z=>z.date>=cursor&&z.date<=date),prefix=api.deriveFirstMonthlyExchange({referenceDate:cursor,throughDate:date,days:prod,group}),u=prefix.usage||f.usage;
   const carried=carryUsage(x,group,u,prod,api);if(!carried)throw Error('fixture prefix');
   group=carried.group;
   for(const m of group.members){const old=m.caliberLedger.calibers.find(z=>z.state==='active'),next=m.caliberLedger.calibers.find(z=>z.state==='unused');sel.members.push({...v,standKey:m.standKey,identity:m.caliberLedger.identity,oldId:old.id,nextId:next.id});old.state='used';next.state='active';m.openingUsedTons=next.tons;m.activeCalibers=next.runs===null?[]:[{id:next.id,runs:next.runs}];}
   p.selections.push(sel);cursor=api.addDays(date,1);
  }
 }
 return {x,s,p};
}
function selfTest(api){
 const {x,s,p}=fixture(api),before=JSON.stringify({x,s,p}),run=(q=p)=>previewSecondUpperRepeat(x,s,q,api),r=run(),mut=fn=>{const q=copy(p);fn(q);return run(q);},by=k=>r.rolls.find(z=>z.stands[0]===k),count=k=>r.events.filter(z=>z.stands[0]===k&&!z.rollChanged).length;
 const missing=mut(q=>q.selections=q.selections.filter(z=>!(z.demandId==='paired-8-9'&&z.members[0].oldId==='3'))),bad=mut(q=>q.pairs.find(z=>z.stands[0]==='8').members[0].replacementUsage.caliberLedger.calibers[0].state='used'),fit=mut(q=>q.pairs.find(z=>z.stands[0]==='10').compatibility.lineFitConfirmed=false);
 return {tests:[
 ['all three pairs reach second physical exchange',r.allThreeSecondRollForecast&&r.rolls.length===3],
 ['remaining caliber changes 4/6/12 after #171, then one roll each',count('6')===4&&count('8')===6&&count('10')===12&&r.events.filter(z=>z.rollChanged).length===3],
 ['8/9 individually eight grooves used, not pair sum',by('8')?.event.oldLifetime.every(z=>z.totalCalibers===8&&z.unusedCount===0&&z.usedIds.length===7&&z.nominalRollTons===42120)],
 ['no roll until unused grooves exhausted',r.rolls.every(z=>z.event.oldLifetime.every(l=>l.unusedCount===0))],
 ['six rolls and one assembled used spare each pair',r.rolls.every(z=>z.roles.length===6&&z.stands.every(k=>z.roles.filter(a=>a.stand===k&&a.status==='used-standby'&&a.chockAssembled&&a.emergencyEligible).length===1))],
 ['third set stays pending rework, not actual arrival',r.rolls.every(z=>!z.receiptAdvanced&&z.roles.filter(a=>a.status==='rework').every(a=>!a.chockAssembled&&!a.emergencyEligible&&a.actualReceipt===false))],
 ['18 prior reservations preserved, 25 more unique',r.calendar.length===43&&JSON.stringify(r.calendar.slice(0,18))===JSON.stringify(r.initial.calendar)&&new Set(r.calendar.map(z=>z.date)).size===43],
 ['missing intermediate selection stops that pair',!missing.rolls.some(z=>z.stands.includes('8'))&&missing.held.some(z=>z.stands?.includes('8'))],
 ['invalid replacement ledger blocks that pair',!bad.rolls.some(z=>z.stands.includes('8'))],
 ['incompatible pair prevents roll change',!fit.rolls.some(z=>z.stands.includes('10'))&&fit.held.some(z=>z.stands?.includes('10'))],
 ['no input mutation and no full period/actual authority',JSON.stringify({x,s,p})===before&&!r.periodComplete&&!r.continuationReady&&!r.operationAuthorized&&!r.writeAllowed&&!r.secondWorkshopComplete]
 ],result:r};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
