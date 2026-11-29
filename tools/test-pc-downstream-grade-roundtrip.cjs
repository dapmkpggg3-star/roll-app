'use strict';
const {fixture:previous}=require('./test-pc-downstream-size-change.cjs');
const {previewSecondDownstreamCaliber}=require('./pc-second-downstream-caliber.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const {x,s}=previous(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous grade roundtrip'},ks=['12','13','14','15','16','17'];
 const m=x.pathline.masterRows.find(z=>z.rollId==='R17-1'),old=x.pathline.masterRows.find(z=>z.rollId==='R17-0');
 m.calibers=copy(old.calibers);m.totalCalibers=m.calibers.length;m.pairs=copy(old.pairs);
 for(const c of m.calibers){if(c.number===2)c.centerMm=120;if(c.number===6)c.centerMm=420;if([2,6].includes(c.number))c.grades=['SD345'];}
 m.pairs.find(q=>q.west===2).grades=['SD345'];
 x.pathline.usageRows=x.pathline.usageRows.filter(z=>z.rollId!==m.rollId);
 x.pathline.usageRows.push(...m.calibers.map(c=>({...v,stand:'17',rollId:m.rollId,generation:m.generation,number:c.number,runs:0,available:true})));
 x.pathline.exchangeSelections.find(z=>z.demandId==='g17').selection['17']=[1,5];
 for(const q of x.pathline.masterRows.filter(z=>z.rollId.endsWith('-1')&&z.stand!=='17')){
  q.calibers.filter(c=>c.size==='D10').forEach(c=>c.grades=['SD295','SD345']);q.pairs.filter(a=>a.size==='D10').forEach(a=>a.grades=['SD295','SD345']);
 }
 x.pathline.link1213Evidence.push(...x.pathline.link1213Evidence.filter(q=>q.size==='D10'&&JSON.parse(q.fromIdentity)[1]==='R12-1').map(q=>({...copy(q),grade:'SD345'})));
 s.sizeChange.selection['17']=[3];
 const normal={12:[1],13:[1],14:[1],15:[1],16:[1,5],17:[1,5]},special={...copy(normal),17:[2,6]},ids=copy(s.sizeChange.onlineIdentities);
 s.sizeChanges=[s.sizeChange,{...v,fromSize:'D13',toSize:'D10',grade:'SD295',resumeDate:'2027-04-19',noProductionConfirmed:true,selection:normal,onlineIdentities:ids}];delete s.sizeChange;
 s.gradeChanges=[{...v,size:'D10',fromGrade:'SD295',toGrade:'SD345',resumeDate:'2027-04-21',noProductionConfirmed:true,selection:special,onlineIdentities:ids},{...v,size:'D10',fromGrade:'SD345',toGrade:'SD295',resumeDate:'2027-04-23',noProductionConfirmed:true,selection:normal,onlineIdentities:ids}];
 s.throughDate='2027-04-23';for(let d='2027-04-18';d<=s.throughDate;d=api.addDays(d,1)){const stop=['2027-04-18','2027-04-20','2027-04-22'].includes(d);s.days.push({...s.days[0],date:d,size:'D10',grade:d==='2027-04-21'?'SD345':'SD295',productionAmount:stop?0:400,operatingHours:stop?0:5,shift1Team:stop?'':'A',shift3Team:''});}
 s.slots=[];const template=x.slots[0];
 for(const date of ['2027-04-14','2027-04-16','2027-04-18','2027-04-20','2027-04-22']){
  const z=previewSecondDownstreamCaliber(x,s,api),ds=z.demands.filter(d=>d.latestDate===date);
  s.slots.push({...template,...v,id:'roundtrip-'+date,date,reserved:[],eligibility:ds.map(d=>({...template.eligibility[0],...v,demandId:d.id,deadlineBasis:d.deadlineBasis,redPassIncluded:true,redPassBasis:'anonymous'}))});
 }
 return {x,s};
}
function selfTest(api){
 const {x,s}=fixture(api),before=JSON.stringify({x,s}),run=(a=x,b=s)=>previewSecondDownstreamCaliber(a,b,api),r=run(),mut=fn=>{const a=copy(x),b=copy(s);fn(a,b);return run(a,b);};
 const wrong=mut((a,b)=>b.gradeChanges[1].selection['17']=[2,6]),bad=mut((a,b)=>b.gradeChanges[0].selection['17']=[1,5]),missing=mut((a,b)=>b.gradeChanges.shift()),noSlot=mut((a,b)=>b.slots=b.slots.filter(z=>z.date!=='2027-04-20')),misId=mut((a,b)=>b.gradeChanges[0].onlineIdentities['17']='wrong'),dup=mut((a,b)=>b.sizeChanges.push(copy(b.sizeChanges[0]))),badShift=mut((a,b)=>b.days.find(d=>d.date==='2027-04-21').operatingHours=3);
 const u=(k,n)=>r.endingUsage.find(z=>z.rollId==='R'+k+'-1'&&z.number===n)?.runs;
 return {tests:[
 ['two size changes and two explicit grade changes',r.held.length===0&&r.sizeChanges.length===2&&r.gradeChanges.length===2&&r.endingSize==='D10'&&r.endingGrade==='SD295'],
 ['D10→D13→D10 both 360 min and prior D13 pair retained',r.sizeChanges.every(z=>z.allocation.minutes===360)&&r.events.length===1&&r.events[0].changes[0].join(',')==='12,13'],
 ['SD345 uses dedicated two grooves only, normal selection restored',r.gradeChanges[0].newSelection['17'].join(',')==='2,6'&&r.gradeChanges[1].newSelection['17'].join(',')==='1,5'&&r.gradeChanges.every(z=>z.allocation.minutes===30)],
 ['single operating run, 8 or 6 grooves according to size',r.production.length===6&&r.production.every(z=>z.operatingRuns===1&&z.consumption.length===(z.size==='D10'?8:6))],
 ['dedicated ledger one run, normal grooves four, D13 preserved',u('17',2)===1&&u('17',6)===1&&u('17',1)===4&&u('17',5)===4&&u('17',3)===2],
 ['SD295 cannot consume dedicated pair and SD345 cannot consume normal pair',wrong.gradeChanges.length===1&&wrong.held.length>0&&bad.gradeChanges.length===0&&bad.held.length>0],
 ['missing transition, stop, identity and ambiguous shift preserve prior prefix',[missing,noSlot,misId,badShift].every(z=>z.held.length>0&&z.gradeChanges.length===0&&z.production.every(d=>d.grade!=='SD345'))],
 ['duplicate transition rejected before any production',dup.production.length===0&&dup.held.length>0],
 ['11 initial plus five rolling intervals, no physical exchange or rework',r.calendar.length===16&&r.sizeChanges.every(z=>!z.rollChanged)&&r.gradeChanges.every(z=>!z.rollChanged)&&r.events.every(z=>!z.rollChanged&&!z.reworkGenerated)],
 ['no mutation or actual authority',JSON.stringify({x,s})===before&&!r.operationAuthorized&&!r.writeAllowed&&!r.periodComplete&&!r.actualCompletion]
 ],result:r};
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const {tests}=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
