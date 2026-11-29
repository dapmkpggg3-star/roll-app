'use strict';
// R23: deadline only; dates are conditional forecasts, never work orders.
const valid=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
// R23: provisional calendar-day design. Explicit per-demand evidence wins;
// a supplied configuration must match the forecast version. Missing fields
// in an explicit override are not silently repaired with the default.
function resolveWorkshopBuffer(s={}){
 const own=k=>Object.prototype.hasOwnProperty.call(s,k);
 const str=x=>typeof x==='string'&&x.trim().length>0;
 const days=x=>Number.isSafeInteger(x)&&x>=0&&x<=3650;
 const held=()=>({status:'held',reason:'組替から搬出までの余裕未確認'});
 const ok=(n,basis,source)=>({status:'resolved',preDispatchDays:n,bufferBasis:basis,bufferSource:source,bufferUnit:'calendar-days'});
 if(own('preDispatchDays')||own('bufferBasis')){
  return days(s.preDispatchDays)&&str(s.bufferBasis)?ok(s.preDispatchDays,s.bufferBasis,'explicit-demand'):held();
 }
 const cfg=s.workshopBufferSettings;
 if(cfg===undefined)return ok(5,'R23 本人承認の暫定初期値5日／暦日扱いは設計案','provisional-default');
 const stand=String(s.stand);
 if(!cfg||typeof cfg!=='object'||Array.isArray(cfg)||!str(s.snapshotId)||!str(s.sourceRevision)||cfg.snapshotId!==s.snapshotId||cfg.sourceRevision!==s.sourceRevision||!str(cfg.basis)||cfg.unit!=='calendar-days'||!/^([2-9]|1[0-7])$/.test(stand))return held();
 const overrides=cfg.byStand===undefined?{}:cfg.byStand;
 if(!overrides||typeof overrides!=='object'||Array.isArray(overrides)||Object.entries(overrides).some(([k,n])=>!/^([2-9]|1[0-7])$/.test(k)||!days(n))||(cfg.defaultDays!==undefined&&!days(cfg.defaultDays)))return held();
 if(Object.prototype.hasOwnProperty.call(overrides,stand))return ok(overrides[stand],cfg.basis,'stand-setting');
 if(cfg.defaultDays!==undefined)return ok(cfg.defaultDays,cfg.basis,'common-setting');
 return ok(5,'R23 本人承認の暫定初期値5日／暦日扱いは設計案','provisional-default');
}
function previewWorkshopDeadline(s={}){
 const out={forecastOnly:true,workDate:null,operationAuthorized:false,actualCompletion:false,assemblyDeadline:null,dispatchDeadline:null,oldReserveRetained:true,warnings:[]};
 const fail=x=>({...out,status:'held',warnings:[x]});
 const roles=s.roles;
 if(!Array.isArray(roles)||roles.length!==3||roles.some(r=>!r||typeof r.rollId!=='string'||!r.rollId.trim())||new Set(roles.map(r=>r.rollId)).size!==3)return fail('3セット個体未確認');
 const one=k=>roles.filter(r=>r.status===k);
 const old=one('used-standby'),online=one('online'),target=roles.filter(r=>['unassembled-return','new-unassembled','rework-in-progress'].includes(r.status));
 if(old.length!==1||online.length!==1||target.length!==1||old[0].assembled!==true||old[0].emergencyEligible!==true)return fail('組込予備・現況未確認');
 if(s.dispositionKind==='retirement'){
  if(!valid(s.asOf)||!valid(s.nextExchangeDeadline)||typeof s.needBasis!=='string'||!s.needBasis.trim())return fail('次回交換期限根拠未確認');
  out.assemblyDeadline=s.nextExchangeDeadline;
 }else{
 if(!valid(s.asOf)||!valid(s.inboundRequiredBy)||!Number.isInteger(s.leadDays)||s.leadDays<=0||typeof s.leadBasis!=='string'||!s.leadBasis.trim()||typeof s.needBasis!=='string'||!s.needBasis.trim())return fail('搬入必要日・LT根拠未確認');
 out.dispatchDeadline=shift(s.inboundRequiredBy,-s.leadDays);
 const buffer=resolveWorkshopBuffer(s);
 if(buffer.status!=='resolved')return fail(buffer.reason);
 const {status:bufferStatus,...bufferEvidence}=buffer;
 Object.assign(out,bufferEvidence);
 out.assemblyDeadline=shift(out.dispatchDeadline,-buffer.preDispatchDays);
 if(valid(s.nextExchangeDeadline)&&s.nextExchangeDeadline<out.assemblyDeadline)out.assemblyDeadline=s.nextExchangeDeadline;
 if(!valid(s.nextExchangeDeadline))return fail('次回交換期限未確認');
 }
 if(s.asOf>out.assemblyDeadline)return fail('組替期限超過');
 const t=target[0];
 if(!valid(t.availableDate)||!['actual','forecast'].includes(t.receiptKind)||typeof t.receiptBasis!=='string'||!t.receiptBasis.trim()||(t.receiptKind==='actual'&&t.availableDate>s.asOf)||(t.status==='rework-in-progress'&&t.receiptKind==='actual'))return fail('現物・搬入見込未確認');
 if(t.availableDate>out.assemblyDeadline)return fail('搬入遅延・組替期限内成立せず');
 const from=[s.asOf,t.availableDate].sort().pop();
 const candidates=Array.isArray(s.verifiedWorkDays)?s.verifiedWorkDays.filter(d=>valid(d.date)&&d.date>=from&&d.date<=out.assemblyDeadline&&d.sameDayHandover===true&&d.workshopWorking===true&&d.safetyConfirmed===true&&(d.date!==s.nextExchangeDeadline||d.beforeExchangeConfirmed===true)&&(d.date!==t.availableDate||d.afterReceiptConfirmed===true)&&typeof d.basis==='string'&&d.basis.trim()):[];
 if(!candidates.length)return fail('期限内の同日引継ぎ可能枠未確認');
 return {...out,status:'conditional-deadline',earliestPossibleDate:from,oldRollId:old[0].rollId,targetRollId:t.rollId,receiptKind:t.receiptKind,workDayCandidateCount:candidates.length};
}
module.exports={previewWorkshopDeadline,resolveWorkshopBuffer};
