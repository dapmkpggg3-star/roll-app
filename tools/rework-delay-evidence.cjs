'use strict';
// Conditional forecast evidence, scoped to one physical generation, cycle and plan.
// A new plan must explicitly revalidate/reissue evidence; never infer no delay from bad evidence.
const str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const shift=(date,n)=>{const d=new Date(Date.parse(date+'T00:00:00Z')+n*86400000);return Number.isFinite(d.getTime())?d.toISOString().slice(0,10):null;};
function resolveReworkDelay(s={},dispatch={},leadDays){
 const hold=reason=>({status:'held',reason});
 if(!day(dispatch.date)||!Number.isSafeInteger(leadDays)||leadDays<=0)return hold('標準改削LT・搬出日未確認');
 const standardInboundDate=shift(dispatch.date,leadDays);
 if(!day(standardInboundDate))return hold('標準搬入予定日範囲外');
 if(!Object.hasOwn(dispatch,'delayEvidence'))return {status:'resolved',expectedInboundDate:standardInboundDate,fields:{}};
 const e=dispatch.delayEvidence;
 if(!e||typeof e!=='object'||Array.isArray(e)||s.anonymousOnly!==true||!str(s.snapshotId)||!str(s.sourceRevision)||!day(s.asOf)||dispatch.snapshotId!==s.snapshotId||dispatch.sourceRevision!==s.sourceRevision||e.snapshotId!==s.snapshotId||e.sourceRevision!==s.sourceRevision||!str(dispatch.identity)||e.identity!==dispatch.identity||!str(dispatch.cycleId)||e.cycleId!==dispatch.cycleId||e.dispatchDate!==dispatch.date||e.status!=='forecast-delay'||!day(e.checkedOn)||e.checkedOn>s.asOf||!str(e.basis)||!Number.isSafeInteger(e.days)||e.days<=0)return hold('遅延の個体・回次・版・根拠未確認');
 const expectedInboundDate=shift(standardInboundDate,e.days);
 if(!day(expectedInboundDate)||e.expectedInboundDate!==expectedInboundDate)return hold('遅延日数・搬入予定日不一致');
 return {status:'resolved',expectedInboundDate,fields:{delayDays:e.days,delayBasis:e.basis,standardInboundDate}};
}
module.exports={resolveReworkDelay};
