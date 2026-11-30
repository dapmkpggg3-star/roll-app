'use strict';
const {fixture:base}=require('./test-pc-downstream-reserve-candidate.cjs');
const {previewDownstreamPhysicalStop}=require('./pc-downstream-physical-stop.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(api){
 const {x,prior,p}=base(api),v={snapshotId:x.snapshotId,sourceRevision:x.sourceRevision,basis:'anonymous stop'},date='2027-04-25',resume='2027-04-26';
 prior.production=[{date:'2027-04-24',size:'D10',grade:'SD295',operatingRuns:1,forecastOnly:true}];
 prior.calendar=[{...v,id:'previous',area:'rolling',date:'2027-04-24',startMinute:100,endMinute:200}];
 const d={...v,date,dateRowVerified:true,recordKind:'plan',size:'D10',grade:'SD295',productionAmount:0,exchangeCapacity:2,reservedExchangeCount:0,capacityBasis:'anonymous'};
 const s={...v,anonymousOnly:true,calendarVerified:true,lastProductionDate:'2027-04-24',resumeDate:resume,days:[d,{...d,date:resume,productionAmount:400,shiftEvidenceVerified:true,shift1Team:'A',shift3Team:'',operatingHours:5}],slots:[{...v,id:'stop',date,startMinute:480,endMinute:900,team:'常昼',lineStopped:true,stopTimeVerified:true,afterRegularDay:false,nightOnlyStop:false,reserved:[],eligibility:[{...v,demandId:'down-physical-17@'+resume,deadlineBasis:'down-physical:'+resume+':17',preparationReady:true,reserveReady:true,pairReady:true,additionalReady:true,safetyBlocked:false,workAllowed:true}]}]};
 return {x,prior,p,s};
}
function selfTest(api){
 const {x,prior,p,s}=fixture(api),before=JSON.stringify({x,prior,p,s}),run=(a=x,b=prior,c=p,d=s)=>previewDownstreamPhysicalStop(a,b,c,d,api),r=run(),mut=f=>{const a=copy(x),b=copy(prior),c=copy(p),d=copy(s);f(a,b,c,d);return run(a,b,c,d);};
 const short=mut((a,b,c,d)=>d.slots[0].endMinute=839);
 const busy=mut((a,b)=>b.calendar.push({...b.calendar[0],id:'busy',date:'2027-04-25',startMinute:600,endMinute:700}));
 const noStop=mut((a,b,c,d)=>d.days[0].productionAmount=400);
 const missing=mut((a,b,c,d)=>d.days.shift());
 const unclear=mut((a,b,c,d)=>d.days[1].operatingHours=3);
 const badCalendar=mut((a,b,c,d)=>d.calendarVerified=false);
 const staleRows=mut((a,b)=>b.physicalDemand.rows.filter(z=>z.stand==='17').forEach(z=>z.operatingRunsUpperBound=999));
 const beforeOld=prior.endingUsage.filter(z=>z.rollId==='R17-1');
 const u=r.whatIf?.usage||[];
 return [
 ['360 min physical slot before next production',r.allocation?.date==='2027-04-25'&&r.allocation.minutes===360&&r.allocation.endMinute===840],
 ['one more conditional interval only; accepted calendar unchanged',r.conditionalCalendar?.length===2&&JSON.stringify(r.calendar)===JSON.stringify(prior.calendar)],
 ['one shift eight grooves, new 17 two grooves incremented',r.whatIf?.operatingRuns===1&&r.whatIf.consumption.length===8&&r.whatIf.consumption.filter(z=>z.stand==='17').every(z=>z.rollId==='R17-2'&&z.before===0&&z.after===1)],
 ['old ledger preserved without reset',JSON.stringify(u.filter(z=>z.rollId==='R17-1'))===JSON.stringify(beforeOld)],
 ['three roles and assembled used reserve retained',r.whatIf?.roles.length===3&&r.whatIf.roles.find(z=>z.status==='used-standby').chockAssembled===true],
 ['current size zero distinct from all-size unknown',r.reserveReview[0]?.currentSizeEligibleCount===0&&r.reserveReview[0].assembledCount===1&&r.reserveReview[0].allSizeEmergencyCount===null&&r.reserveReview[0].otherSizeGradeUpperBounds.some(z=>z.size==='D13'&&z.upperBound>0)],
 ['stale reserve summary cannot override recomputed exhaustion',staleRows.reserveReview[0]?.currentSizeEligibleCount===0],
 ['short or occupied slot held without counterfactual replay',!short.whatIf&&!busy.whatIf],
 ['production on stop, missing day, ambiguous shift held',[noStop,missing,unclear].every(z=>!z.whatIf&&!z.allocation)],
 ['unverified calendar held',!badCalendar.whatIf&&!badCalendar.allocation],
 ['counterfactual only, no continuity or authority',r.whatIf.counterfactual&&r.held.length>0&&!r.physicalExchangeComplete&&!r.continuationReady&&!r.writeAllowed&&!r.operationAuthorized],
 ['input unchanged',JSON.stringify({x,prior,p,s})===before]
 ];
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const tests=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
