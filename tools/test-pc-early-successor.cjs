'use strict';
const {previewEarlySuccessor}=require('./pc-early-successor.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const v={snapshotId:'anonymous',sourceRevision:'rev',basis:'anonymous'},asOf='2027-04-01',s={...v,anonymousOnly:true,asOf,throughDate:'2028-09-30',roster:[],history:[],timelines:[],procurementRecords:[]};
 for(let i=2;i<=17;i++){
  const stand=String(i);
  s.history.push({...v,stand,rollId:'history-'+i,cycleId:'historic',status:'actual',kind:'rework',before:430,after:423,inboundDate:'2027-03-01'});
  for(const [j,status] of ['online','new-standby','rework'].entries()){
   const rollId='R'+stand+'-'+j,generation='g1',identity=JSON.stringify([stand,rollId,generation]);
   s.roster.push({...v,stand,rollId,generation,status,diameterMm:420,diameter:{...v,stand,rollId,generation,identity,currentMm:420,limitMm:400,status:'actual',limitApproved:true,limitBasis:'anon',measuredDate:asOf}});
  }
 }
 const identity=JSON.stringify(['17','R17-0','g1']),period=(gen,diameterMm,useStart,useEnd,extra={})=>({...v,identity:JSON.stringify(['17','R17-0',gen]),diameterMm,useStart,useEnd,...extra});
 s.timelines.push({...v,identity,status:'forecast',productionBasis:'explicit anonymous scenario',circulationBasis:'explicit anonymous scenario',periods:[period('g1',420,asOf,'2027-04-15',{dispatchDate:'2027-04-20',inboundDate:'2027-06-19',nextGeneration:'g2',cycleId:'c1',forecastDiameterMm:413}),period('g2',413,'2027-07-01','2027-07-15',{dispatchDate:'2027-07-20',inboundDate:'2027-09-18',nextGeneration:'g3',cycleId:'c2',forecastDiameterMm:406}),period('g3',406,'2027-10-01','2027-12-01')]});
 s.procurementRecords.push({...v,demandKey:JSON.stringify(['successor','17','R17-0']),checkedOn:asOf,state:'not-ordered'});
 return s;
}
function selfTest(api){
 const s=fixture(),before=JSON.stringify(s),run=z=>previewEarlySuccessor(z,api),r=run(s),get=z=>z.rows.find(q=>q.rollId==='R17-0'),a=get(r),mut=f=>{const z=copy(s);f(z);return run(z);};
 const revision=get(mut(z=>{z.timelines[0].periods[2].useStart='2027-09-25';z.timelines[0].periods[2].useEnd='2027-11-25';}));
 const boundary=get(mut(z=>{z.roster.find(q=>q.rollId==='R17-0').diameter.limitMm=399;}));
 const missing=get(mut(z=>z.timelines[0].periods.pop()));
 const future=get(mut(z=>z.throughDate='2027-09-30'));
 const late=get(mut(z=>z.timelines[0].periods[0].inboundDate='2027-06-20'));
 const ordered=get(mut(z=>Object.assign(z.procurementRecords[0],{state:'ordered',orderDate:'2027-03-31',orderReference:'anon-order',confirmedDeliveryDate:'2027-11-01'})));
 const duplicate=get(mut(z=>z.procurementRecords.push({...copy(z.procurementRecords[0]),state:'ordered',orderDate:'2027-03-31',orderReference:'other'})));
 const early=get(mut(z=>{z.asOf='2027-02-01';z.roster.forEach(q=>q.diameter.measuredDate=z.asOf);z.history.forEach(q=>q.inboundDate='2027-01-01');z.timelines[0].periods[0].useStart=z.asOf;z.procurementRecords[0].checkedOn=z.asOf;}));
 const noHistory=get(mut(z=>z.history=z.history.filter(q=>q.stand!=='17')));
 const missingExit=get(mut(z=>delete z.timelines[0].periods[2].useEnd));
 const badRole=mut(z=>z.roster.pop());
 const over3=get(mut(z=>{z.roster.find(q=>q.rollId==='R17-0').diameter.limitMm=380;z.timelines=[];}));
 return [
 ['16 stands 48 opening identities, actual mean cut and life resolved',r.coveredStands.length===16&&r.openingIndividuals===48&&r.diameterResolvedCount===48],
 ['two cuts remain and early ideal deadline today',a.remainingReworks===2&&a.diameters.map(q=>q.mm).join(',')==='420,413,406'&&a.idealOrderBy==='2027-04-01'&&a.latestOrderBy==='2027-06-01'&&a.warnings.includes('理想発注期限当日')],
 ['monthly revision advances both deadlines and keeps original',revision.idealOrderBy==='2027-03-25'&&revision.latestOrderBy==='2027-05-25'&&a.idealOrderBy==='2027-04-01'],
 ['equality boundary stays review',boundary.boundaryReview&&boundary.finalUseDiameter===406&&boundary.warnings.some(q=>q.includes('境界'))],
 ['partial horizon or missing dates not fabricated',[missing,future,late].every(q=>q.idealOrderBy===null&&q.warnings.length>0)],
 ['ordered no duplicate and delivery warning',ordered.procurementState==='ordered'&&!ordered.newOrderSuggested&&ordered.warnings.includes('最終径使用開始までの後継確保遅延')&&!ordered.warnings.includes('理想発注期限当日')],
 ['predeadline warning from existing provisional thresholds',early.daysToIdeal===59&&early.warnings.includes('理想期限：発注準備確認')&&!early.warningSettingsApproved],
 ['duplicate record no new order',duplicate.procurementState==='unknown'&&!duplicate.newOrderSuggested],
 ['unknown cut not zero',noHistory.remainingReworks===null&&noHistory.idealOrderBy===null],
 ['known ideal with unknown exit retained',missingExit.idealOrderBy==='2027-04-01'&&missingExit.latestOrderBy===null&&missingExit.retirementMonth===null],
 ['missing three-set roster explicit coverage hold',badRole.coveredStands.length===15&&badRole.openingIndividuals===45&&badRole.held.some(q=>q.stand==='17')],
 ['more than two remaining not excluded from review',over3.remainingReworks===5&&over3.warnings.length>0],
 ['dates only explicit, no actual order/retirement/authority',r.datedGuidanceCount===1&&!r.periodComplete&&!r.actualOrderCreated&&!r.writeAllowed&&!r.operationAuthorized&&!a.actualRetired&&a.retirementDateUnconfirmed],
 ['input unchanged',JSON.stringify(s)===before]
 ];
}
module.exports={fixture,selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const tests=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
