'use strict';
const {previewDownstreamPhysicalDemand}=require('./pc-downstream-physical-demand.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function selfTest(api){
 const v={snapshotId:'fixture',sourceRevision:'fixture-rev',basis:'anonymous'},ks=['12','13','14','15','16','17'];
 const ctx={...v,anonymousOnly:true,size:'D10',grade:'SD295',onlineRows:[],masterRows:[],usageRows:[]};
 for(const stand of ks){
  const id={stand,rollId:'R'+stand,generation:'g1'};
  const calibers=[{number:1,size:'D10',column:'西',grades:['SD295']},{number:2,size:'D10',column:'東',grades:['SD295']},{number:3,size:'D13',column:'西',grades:['SD295']},{number:4,size:'D13',column:'東',grades:['SD295']},{number:5,size:'D10',column:'西',grades:['SD345']},{number:6,size:'D10',column:'東',grades:['SD345']}].map(c=>({...c,basis:'anonymous layout'}));
  ctx.onlineRows.push({...v,...id,status:'online'});
  ctx.masterRows.push({...v,...id,confirmed:true,totalCalibers:6,calibers});
  ctx.usageRows.push(...calibers.map(c=>({...v,...id,number:c.number,runs:0,available:true})));
 }
 const date='2027-04-24',before=JSON.stringify(ctx),run=x=>previewDownstreamPhysicalDemand(x,api,date),mut=f=>{const x=copy(ctx);f(x);return run(x);};
 const row=(r,k,size,grade)=>r.rows.find(z=>z.stand===k&&z.size===size&&z.grade===grade);
 const base=run(ctx), exhaust=(x,k,n)=>x.usageRows.find(z=>z.stand===k&&z.number===n).runs=api.monthlyUsageThreshold(k,'D10').runs;
 const pair=mut(x=>{exhaust(x,'12',1);exhaust(x,'12',2);});
 const two=mut(x=>exhaust(x,'17',1));
 const four=mut(x=>{exhaust(x,'14',1);exhaust(x,'14',2);exhaust(x,'16',1);});
 const missing=mut(x=>x.usageRows.pop());
 const wrongGen=mut(x=>x.onlineRows.find(z=>z.stand==='17').generation='g2');
 const defect=mut(x=>{x.usageRows.find(z=>z.stand==='17'&&z.number===1).available=false;});
 const variable=mut(x=>{const m=x.masterRows.find(z=>z.stand==='17');m.calibers.push({number:7,size:'D13',column:'西',grades:['SD295'],basis:'anonymous extra'});m.totalCalibers++;x.usageRows.push({...v,stand:'17',rollId:'R17',generation:'g1',number:7,runs:0,available:true});});
 const other=mut(x=>{x.grade='SD345';exhaust(x,'17',1);});
 return [
 ['all six individual size/grade ledgers',base.rows.length===24&&base.demands.length===0],
 ['12/13 physical group even in D10',pair.demands.length===1&&pair.demands[0].stands.join(',')==='12,13'&&pair.demands[0].blockingStands.join(',')==='12'],
 ['17 one lane exhausted, not sum of both',two.demands.length===1&&two.demands[0].stands[0]==='17'&&row(two,'17','D10','SD295').grossGrooveRuns>0&&row(two,'17','D10','SD295').operatingRunsUpperBound===0],
 ['D13 and dedicated grade remaining independently',row(two,'17','D13','SD295').operatingRunsUpperBound>0&&row(two,'17','D10','SD345').operatingRunsUpperBound>0],
 ['14/15 group and 16 single',four.demands.length===2&&four.demands[0].stands.join(',')==='14,15'&&four.demands[1].stands.join(',')==='16'],
 ['missing or wrong generation held',missing.status==='held'&&missing.demands.length===0&&wrongGen.status==='held'],
 ['defect excluded',defect.demands.length===1&&defect.demands[0].stands[0]==='17'],
 ['individual count and size split not fixed',row(variable,'17','D13','SD295').totalCalibers===7&&row(variable,'17','D13','SD295').sizeCalibers===3],
 ['normal exhaustion not dedicated exhaustion',!other.demands.some(d=>d.stands.includes('17'))],
 ['invalid date held',previewDownstreamPhysicalDemand(ctx,api,'2027-02-30').status==='held'],
 ['no mutation or operational permission',JSON.stringify(ctx)===before&&!two.writeAllowed&&!two.operationAuthorized&&!two.physicalExchangeComplete&&!two.demands[0].reworkGenerated]
 ];
}
module.exports={selfTest};
if(require.main===module){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),api=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/operating-plan.js'),'utf8'),api);const tests=selfTest(api);for(const [n,ok] of tests)console.log((ok?'PASS ':'FAIL ')+n);if(tests.some(q=>!q[1]))process.exitCode=1;}
