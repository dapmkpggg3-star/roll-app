'use strict';
const {previewPcCirculationEvents}=require('./pc-circulation-event-bridge.cjs');
function selfTest(){
 const tag={snapshotId:'s2',sourceRevision:'v2'};
 const s={...tag,anonymousOnly:true,asOf:'2026-05-01',startMonth:'2026-04',fiscalYear:2026,actualEvents:[]};
 const dates=['2026-05-12','2026-06-06','2026-07-03','2026-08-14','2026-10-03','2026-11-23','2027-01-15','2027-03-06','2027-04-25','2027-06-15','2027-08-06','2027-09-26'];
 const shift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
 const rows=dates.map((date,i)=>({stand:'2',identity:JSON.stringify(['2',['C','B','A'][i%3],'g'+i]),status:'conditional-rework',rework:{receiptConfirmed:false,actualInboundDate:null,dispatchDate:i===0?'2026-04-15':shift(date,-20),expectedInboundDate:date,leadDays:20,plannedReworkCostMonth:date.slice(0,7),cycleId:'c'+i,basis:'anon',...(i===0?{delayDays:7,delayBasis:'anon delayed delivery'}:{})}}));
 const run=(ds,actualEvents=[])=>previewPcCirculationEvents({...s,actualEvents,circulations:[{...tag,basis:'anon',result:{forecastOnly:true,writeAllowed:false,operationAuthorized:false,periodComplete:false,stages:[],dispositions:ds}}]});
 const clone=x=>JSON.parse(JSON.stringify(x));
 const change=(patch,remove=[])=>{const t=clone(rows);Object.assign(t[0].rework,patch);for(const k of remove)delete t[0].rework[k];return t;};
 const count=r=>r.ledger.entries.length;
 const total=r=>r.ledger.months.reduce((a,m)=>a+(m.forecastReworkKnown??0),0);
 const ok=run(rows),before=JSON.stringify(rows);
 const bad=run(change({},['delayDays','delayBasis']));
 const outside=clone(rows);Object.assign(outside[11].rework,{expectedInboundDate:'2027-10-03',plannedReworkCostMonth:'2027-10',delayDays:7,delayBasis:'anon'});
 const o=run(outside),moved=run(change({expectedInboundDate:'2026-06-02',plannedReworkCostMonth:'2026-06',delayDays:28}));
 const actual=run(rows,[{...tag,stand:'2',rollId:'C',kind:'rework-inbound',cycleId:'c0',status:'actual',date:'2026-05-01',basis:'anon actual'}]);
 const e=ok.ledger.entries.find(e=>e.cycleId==='c0');
 return [
 ['12 unique forecast events',count(ok)===12&&total(ok)===12],
 ['normal LT unchanged',count(run(change({expectedInboundDate:'2026-05-05'},['delayDays','delayBasis'])))===12],
 ['delay evidence survives ledger',e?.evidence[0].delayDays===7&&e.evidence[0].leadDays===20&&e.evidence[0].standardInboundDate==='2026-05-05'],
 ['missing evidence held with identity',count(bad)===11&&bad.held.some(h=>h.rollId==='C'&&h.cycleId==='c0'&&h.expectedInboundDate==='2026-05-12')],
 ['partial delay evidence held',count(run(change({},['delayBasis'])))===11],
 ['mismatched delay held',count(run(change({delayDays:6})))===11],
 ['negative delay held',count(run(change({delayDays:-7})))===11],
 ['zero or fractional delay held',count(run(change({delayDays:0})))===11&&count(run(change({delayDays:7.5})))===11],
 ['blank delay basis held',count(run(change({delayBasis:' '})))===11],
 ['actual receipt cannot become forecast',count(run(change({receiptConfirmed:true})))===11],
 ['outside horizon retained but not counted',count(o)===12&&total(o)===11&&o.ledger.outside.some(e=>e.cycleId==='c11'&&e.date==='2027-10-03')],
 ['cross-month shift counted once',count(moved)===12&&total(moved)===12&&moved.ledger.months.find(m=>m.month==='2026-05').forecastReworkKnown===null&&moved.ledger.months.find(m=>m.month==='2026-06').forecastReworkKnown===2],
 ['duplicate forecast does not double count',count(run([...rows,rows[0]]))===12],
 ['actual overrides forecast without double count',count(actual)===12&&total(actual)===11&&actual.ledger.entries.find(e=>e.cycleId==='c0').status==='actual'],
 ['no writes and no input mutation',!ok.writeAllowed&&!ok.operationAuthorized&&JSON.stringify(rows)===before]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
