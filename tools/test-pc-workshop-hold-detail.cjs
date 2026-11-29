'use strict';
const {previewPcCirculationEvents}=require('./pc-circulation-event-bridge.cjs');
function selfTest(){
 const v={snapshotId:'anon',sourceRevision:'v1',basis:'anonymous'},safe={forecastOnly:true,writeAllowed:false,operationAuthorized:false};
 const date='2027-08-17';
 const make=()=>({...v,anonymousOnly:true,asOf:'2027-04-01',startMonth:'2027-04',actualEvents:[],circulations:[{...v,result:{...safe,stages:[],held:[{reason:'共通工作枠競合・組替保留',exchangeDate:date,requiredExchange:null,requiredWorkshop:true,details:[{reason:'工作予約と引継ぎの対応未確認'}],workshopDetails:[{stand:'8',reason:'折損個体・緊急予備またはオンライン未成立',oldReserveRetained:false,oldPhysicalRetained:true},{stand:'9',reason:'現物見込み後の同日組替・共通枠未成立',oldReserveRetained:true,oldPhysicalRetained:true}]}]}}]});
 const x=make(),before=JSON.stringify(x),r=previewPcCirculationEvents(x),a=r.held.find(h=>h.stand==='8'),b=r.held.find(h=>h.stand==='9');
 const run=fn=>{const z=make();fn(z);return previewPcCirculationEvents(z);};
 const explicit=run(z=>z.circulations[0].result.held[0].workshopDetails[0].exchangeDate='2027-08-18');
 const absent=run(z=>delete z.circulations[0].result.held[0].workshopDetails);
 const invalid=run(z=>z.circulations[0].result.writeAllowed=true);
 return [
 ['parent workshop hold retained',r.held.some(h=>h.requiredWorkshop===true&&h.requiredExchange===null&&h.exchangeDate===date)],
 ['shared allocator detail retained',r.held.some(h=>h.reason==='工作予約と引継ぎの対応未確認'&&h.exchangeDate===date)],
 ['failed side detail retained',a?.reason.includes('折損')&&a.exchangeDate===date&&a.forecastOnly===true],
 ['physical and usable retained flags distinct',a?.oldPhysicalRetained===true&&a.oldReserveRetained===false&&a.spareStatus.includes('使用可能予備の保持未成立')],
 ['healthy old standby detail retained',b?.oldReserveRetained===true&&b.oldPhysicalRetained===true&&b.exchangeDate===date],
 ['child date takes precedence',explicit.held.find(h=>h.stand==='8')?.exchangeDate==='2027-08-18'],
 ['missing details not fabricated',!absent.held.some(h=>h.stand==='8'||h.stand==='9')],
 ['unsafe root not interpreted',!invalid.held.some(h=>h.stand==='8'||h.stand==='9')],
 ['no events or actual authorization',r.events.length===0&&r.ledger.entries.length===0&&!r.complete&&!r.operationAuthorized&&!r.writeAllowed],
 ['input unchanged',JSON.stringify(x)===before]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
