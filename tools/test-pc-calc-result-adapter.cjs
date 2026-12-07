'use strict';
const {acceptPcCalcResult,ENGINE_CONTRACT}=require('./pc-calc-result-adapter.cjs');
const {fixture}=require('./test-pc-annual-sheet-export.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));

function selfTest(){
 const x=fixture(),before=JSON.stringify(x);
 const ok=acceptPcCalcResult(x);
 const badAnon=acceptPcCalcResult({...x,anonymousOnly:false});
 const badWrite=acceptPcCalcResult({...x,writeAllowed:true});
 const badCirc=(()=>{const y=copy(x);y.circulations[0].result.writeAllowed=true;return acceptPcCalcResult(y);})();
 const badActual=(()=>{const y=copy(x);y.actualEvents[0].date='2099-01-01';return acceptPcCalcResult(y);})();
 return [
  ['accepts anonymous engine-shaped fixture',ok.ok===true&&ok.input.fiscalYear===2027&&ok.input.circulations.length===1],
  ['contract documents accounting months',ENGINE_CONTRACT.accounting.purchaseAccountingMonth.includes('undetermined')],
  ['rejects non-anonymous',!badAnon.ok&&badAnon.held.some(h=>h.reason.includes('匿名'))],
  ['rejects write permission on payload',!badWrite.ok],
  ['rejects circulation writeAllowed',!badCirc.ok&&badCirc.held.some(h=>/循環エンジン出力契約/.test(h.reason))],
  ['rejects future actual beyond asOf',!badActual.ok],
  ['no mutation',before===JSON.stringify(x)&&!ok.writeAllowed&&!ok.operationAuthorized]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
