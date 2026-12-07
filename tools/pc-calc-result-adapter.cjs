'use strict';
// Common intake for ChatGPT circulation-engine results.
// Does not recompute cycles; only validates/normalizes for annual aggregation.
const str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const month=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x);
const copy=x=>JSON.parse(JSON.stringify(x));
const ENGINE_CONTRACT={
 kind:'pc-circulation-calc-result',
 required:[
  'anonymousOnly=true',
  'snapshotId / sourceRevision / asOf / startMonth / fiscalYear',
  'circulations[].result with forecastOnly=true, writeAllowed=false, operationAuthorized=false',
  'actualEvents[] with status=actual| omitted empty',
  'dispositions / plannedIssues already resolved by the engine (adapter never invents them)'
 ],
 accounting:{
  reworkCostMonth:'inbound month (plannedReworkCostMonth / actual inbound)',
  newIssueMonth:'first-use start month',
  purchaseAccountingMonth:'always undetermined (null) in this adapter'
 }
};

function acceptPcCalcResult(raw={}){
 const held=[],base={ok:false,input:null,held,contract:ENGINE_CONTRACT,forecastOnly:true,writeAllowed:false,operationAuthorized:false,complete:false};
 if(raw==null||typeof raw!=='object')return {...base,held:[{reason:'計算結果オブジェクト未確認'}]};
 if(raw.anonymousOnly!==true)held.push({reason:'匿名計算結果以外は受領しない'});
 if(!str(raw.snapshotId)||!str(raw.sourceRevision))held.push({reason:'snapshotId / sourceRevision 未確認'});
 if(!day(raw.asOf))held.push({reason:'基準日 asOf 未確認'});
 if(!month(raw.startMonth))held.push({reason:'集計開始月 startMonth 未確認'});
 if(!Number.isInteger(raw.fiscalYear)||raw.fiscalYear<2000||raw.fiscalYear>9997)held.push({reason:'年度 fiscalYear 未確認'});
 if(!Array.isArray(raw.circulations))held.push({reason:'circulations 配列未確認'});
 if(!Array.isArray(raw.actualEvents))held.push({reason:'actualEvents 配列未確認'});
 if(raw.inflightReworks!==undefined&&!Array.isArray(raw.inflightReworks))held.push({reason:'inflightReworks 形式未確認'});
 if(raw.procurementRecords!==undefined&&!Array.isArray(raw.procurementRecords))held.push({reason:'procurementRecords 形式未確認'});
 if(raw.writeAllowed===true||raw.operationAuthorized===true)held.push({reason:'計算結果に書込・操業許可が付与されている'});

 const circulations=[];
 for(const [i,c] of (Array.isArray(raw.circulations)?raw.circulations:[]).entries()){
  const root=c?.result;
  if(!c||c.snapshotId!==raw.snapshotId||c.sourceRevision!==raw.sourceRevision||!str(c.basis)){
   held.push({source:'circulation-'+i,reason:'循環出力の版・出典未確認'});continue;
  }
  if(!root||root.forecastOnly!==true||root.writeAllowed!==false||root.operationAuthorized!==false||!Array.isArray(root.stages)){
   held.push({source:'circulation-'+i,reason:'循環エンジン出力契約不一致（forecastOnly/書込禁止/stages）'});continue;
  }
  circulations.push(copy(c));
 }

 const actualEvents=[];
 for(const [i,e] of (Array.isArray(raw.actualEvents)?raw.actualEvents:[]).entries()){
  if(!e||e.status!=='actual'||e.snapshotId!==raw.snapshotId||e.sourceRevision!==raw.sourceRevision||!str(e.basis)||!day(e.date)||e.date>raw.asOf){
   held.push({source:'actual-'+i,reason:'実績イベントの出典・日付未確認'});continue;
  }
  if(!['rework-inbound','first-use'].includes(e.kind)||!str(e.rollId)||!/^([2-9]|1[0-7])$/.test(String(e.stand))||(e.kind==='rework-inbound'&&!str(e.cycleId))){
   held.push({source:'actual-'+i,reason:'実績イベント区分・個体未確認'});continue;
  }
  actualEvents.push(copy(e));
 }

 if(held.length)return {...base,held};
 const input={
  anonymousOnly:true,
  snapshotId:raw.snapshotId,
  sourceRevision:raw.sourceRevision,
  asOf:raw.asOf,
  startMonth:raw.startMonth,
  fiscalYear:raw.fiscalYear,
  circulations,
  actualEvents,
  basis:str(raw.basis)?raw.basis:'engine-calc-result',
  productionRevision:str(raw.productionRevision)?raw.productionRevision:null,
  changedMonth:month(raw.changedMonth)?raw.changedMonth:null
 };
 if(Array.isArray(raw.inflightReworks))input.inflightReworks=copy(raw.inflightReworks);
 if(Array.isArray(raw.procurementRecords))input.procurementRecords=copy(raw.procurementRecords);
 if(raw.workshopBufferSettings!==undefined)input.workshopBufferSettings=copy(raw.workshopBufferSettings);
 return {...base,ok:true,input,engineKind:raw.engineKind??null,engineRevision:raw.engineRevision??null};
}

module.exports={acceptPcCalcResult,ENGINE_CONTRACT};
