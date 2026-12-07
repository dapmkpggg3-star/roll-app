'use strict';
const {resolveReworkCostMaster,applyReworkCostMaster}=require('./pc-rework-cost-master.cjs');
const {previewPcStandYear}=require('./pc-stand-year-matrix.cjs');
const {fixture}=require('./test-pc-annual-sheet-export.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));

function master(partial={}){
 const rows=Array.from({length:16},(_,i)=>({stand:String(i+2),unitPriceYen:i===6?1200:null,currency:'JPY',effectiveFrom:'2027-04',basis:'anon unit price'}));
 // stand 8 (index 6) has known price; others intentionally null (unknown, not zero)
 return {anonymousOnly:true,snapshotId:'anon',sourceRevision:'v1',basis:'anon cost master',rows,...partial};
}

function selfTest(){
 const x=fixture(),annual=previewPcStandYear(x),before=JSON.stringify({x,m:master()});
 const m=resolveReworkCostMaster(master());
 const key=annual.detail.find(d=>d.kind==='rework-inbound'&&d.status==='actual').key;
 const q=[{snapshotId:'anon',sourceRevision:'v1',basis:'anon qty',eventKey:key,status:'actual',date:'2027-11-05',pieces:2,quantityVerified:true}];
 const cost=applyReworkCostMaster(annual,{master:master(),quantities:q});
 const noQty=applyReworkCostMaster(annual,{master:master(),quantities:[]});
 const noMaster=applyReworkCostMaster(annual,{master:null,quantities:q});
 const entry=cost.entries.find(e=>e.eventKey===key);
 return [
  ['stand 8 unit price known, others unknown not zero',m.byStand.get('8').unitPriceYen===1200&&m.byStand.get('8').known===true&&m.byStand.get('2').unitPriceYen===null&&m.byStand.get('2').known===false&&!m.held.length],
  ['inbound month cost with verified pieces',entry.costMonth==='2027-11'&&entry.amountYen===2400&&entry.rule.includes('搬入月')],
  ['missing quantity held, amount null',noQty.entries.find(e=>e.eventKey===key).amountYen===null&&noQty.held.some(h=>/本数換算/.test(h.reason))],
  ['missing master held',noMaster.held.some(h=>/単価マスター/.test(h.reason))],
  ['purchase accounting undetermined',cost.purchaseAccounting.status==='undetermined'&&cost.purchaseAccounting.amountYen===null],
  ['costs excluded from A3 print',cost.print.includeCost===false&&cost.print.paper==='A3'],
  ['no mutation',before===JSON.stringify({x,m:master()})&&!cost.writeAllowed]
 ];
}
module.exports={selfTest,master};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
