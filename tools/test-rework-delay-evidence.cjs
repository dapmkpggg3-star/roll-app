'use strict';
const {resolveReworkDelay}=require('./rework-delay-evidence.cjs');
function selfTest(){
 const s={anonymousOnly:true,snapshotId:'v2-s',sourceRevision:'v2',asOf:'2026-05-01'};
 const p={snapshotId:s.snapshotId,sourceRevision:s.sourceRevision,identity:'["2","C","g0"]',cycleId:'c0',date:'2026-04-15'};
 const e={...p,dispatchDate:p.date,status:'forecast-delay',checkedOn:'2026-05-01',basis:'anon vendor update',days:7,expectedInboundDate:'2026-05-12'};
 const run=(x={},y={},z={})=>resolveReworkDelay({...s,...z},{...p,...x,delayEvidence:{...e,...y}},20);
 const ok=run(),before=JSON.stringify([s,p,e]),normal=resolveReworkDelay(s,p,20);
 const next={...p,cycleId:'c1',date:'2026-06-01'};
 return [
 ['standard without evidence',normal.expectedInboundDate==='2026-05-05'&&Object.keys(normal.fields).length===0],
 ['verified delay',ok.expectedInboundDate==='2026-05-12'&&ok.fields.delayDays===7&&ok.fields.standardInboundDate==='2026-05-05'],
 ['other individual held',run({}, {identity:'["2","B","g0"]'}).status==='held'],
 ['other generation held',run({}, {identity:'["2","C","g1"]'}).status==='held'],
 ['other cycle held',run({cycleId:'c1'}).status==='held'],
 ['other snapshot held',run({}, {snapshotId:'old'}).status==='held'],
 ['other revision held',run({}, {sourceRevision:'old'}).status==='held'],
 ['dispatch changed held',run({date:'2026-04-16'}).status==='held'],
 ['missing evidence basis held',run({}, {basis:''}).status==='held'],
 ['future check date held',run({}, {checkedOn:'2026-05-02'}).status==='held'],
 ['actual not forecast',run({}, {status:'actual'}).status==='held'],
 ['zero negative fraction rejected',[0,-7,7.5].every(days=>run({}, {days}).status==='held')],
 ['wrong date held',run({}, {expectedInboundDate:'2026-05-13'}).status==='held'],
 ['explicit null or undefined held',[null,undefined].every(delayEvidence=>resolveReworkDelay(s,{...p,delayEvidence},20).status==='held')],
 ['new cycle without delay uses standard',resolveReworkDelay(s,next,20).expectedInboundDate==='2026-06-21'],
 ['old evidence cannot leak',resolveReworkDelay(s,{...next,delayEvidence:e},20).status==='held'],
 ['new plan old evidence held',run({snapshotId:'v3-s',sourceRevision:'v3'},{},{snapshotId:'v3-s',sourceRevision:'v3'}).status==='held'],
 ['new plan explicitly reissued evidence accepted',run({snapshotId:'v3-s',sourceRevision:'v3'},{snapshotId:'v3-s',sourceRevision:'v3'},{snapshotId:'v3-s',sourceRevision:'v3'}).expectedInboundDate==='2026-05-12'],
 ['input unchanged',JSON.stringify([s,p,e])===before]
 ];
}
module.exports={selfTest};
if(require.main===module){const t=selfTest();for(const [n,ok] of t)console.log((ok?'PASS ':'FAIL ')+n);if(t.some(x=>!x[1]))process.exitCode=1;}
