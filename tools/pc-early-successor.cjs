'use strict';
// R12/R14/R21: look ahead from the opening three-set roster, not from a
// completed workshop handover. Explicit forecast use windows are required.
const {assessDiameterLife}=require('./annual-diameter-gate.cjs');
const {finalState}=require('../test/fixtures/annual-projection/tonnage-circulation.cjs');
const {orderDeadline,thresholds,deadlineLevel,procurementState}=require('./pc-purchase-warning.cjs');
const str=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const id=r=>JSON.stringify([String(r.stand),r.rollId,r.generation]);
const copy=x=>JSON.parse(JSON.stringify(x)),fixed=x=>Math.round(x*1e6)/1e6;
const stands=Array.from({length:16},(_,i)=>String(i+2));
function previewEarlySuccessor(s={},api){
 const rows=[],held=[],out={rows,held,forecastOnly:true,periodComplete:false,writeAllowed:false,operationAuthorized:false,actualOrderCreated:false};
 const same=x=>x&&x.snapshotId===s.snapshotId&&x.sourceRevision===s.sourceRevision&&str(x.basis);
 if(s.anonymousOnly!==true||!day(s.asOf)||!str(s.snapshotId)||!str(s.sourceRevision)||!day(s.throughDate)||s.throughDate<s.asOf||!Array.isArray(s.roster)||!Array.isArray(s.history)||!Array.isArray(s.timelines)||!Array.isArray(s.procurementRecords)||typeof api?.provisionalReworkCalendarDays!=='function')return {...out,held:[{reason:'起点・期間・入力根拠未確認'}]};
 const covered=[];
 for(const stand of stands){
  const own=s.roster.filter(r=>String(r?.stand)===stand);
  if(own.length!==3||new Set(own.map(r=>r.rollId)).size!==3||own.some(r=>!same(r)||!str(r.rollId)||!str(r.generation))||own.filter(r=>r.status==='online').length!==1){held.push({stand,reason:'3セット起点未確認'});continue;}
  covered.push(stand);
  for(const role of own){
   const identity=id(role),key=JSON.stringify(['successor',stand,role.rollId]),row={stand,rollId:role.rollId,identity,demandKey:key,openingStatus:role.status,remainingReworks:null,diameters:[],finalUseStart:null,onlineExit:null,retirementMonth:null,idealOrderBy:null,latestOrderBy:null,warnings:[],forecastOnly:true,actualRetired:false,accountingMonth:null};
   rows.push(row);
   const hold=reason=>{row.warnings.push(reason);held.push({stand,identity,reason});};
   if(!role.diameter||role.diameter.identity!==identity||role.diameter.currentMm!==role.diameterMm){hold('起点個体径未確認');continue;}
   const life=assessDiameterLife({...s,diameter:role.diameter});row.life=life;
   if(life.status==='held'){hold(life.reason);continue;}
   row.remainingReworks=life.remainingReworks;row.nextDiameter=life.nextDiameter;
   const cut=life.cut.value,limit=life.limitMm;
   if(life.remainingReworks>1000){hold('残回数範囲外');continue;}
   for(let i=0;i<=life.remainingReworks;i++){const mm=fixed(life.currentMm-i*cut);row.diameters.push({reworksAhead:i,mm,nextMm:fixed(mm-cut),state:finalState(mm,limit,cut)});}
   const last=row.diameters.at(-1);
   row.finalUseDiameter=last.mm;row.boundaryReview=last.state==='boundary';
   if(row.boundaryReview)row.warnings.push('廃却径同値・境界要確認（購入は安全側検討）');
   const ts=s.timelines.filter(t=>t?.identity===identity),t=ts[0];
   if(ts.length!==1||!same(t)||t.status!=='forecast'||!str(t.productionBasis)||!str(t.circulationBasis)||!Array.isArray(t.periods)||!t.periods.length||t.periods.length>row.diameters.length){hold('将来使用・改削循環日付未確認');continue;}
   if(!['online','new-standby','used-standby','unassembled-return'].includes(role.status)){hold('進行中改削・現物の次世代起点未確認');continue;}
   const lead=api.provisionalReworkCalendarDays(stand),ov=t.reworkLeadOverride;
   if(ov!==undefined&&(!same(ov)||String(ov.stand)!==stand||!Number.isSafeInteger(ov.days)||ov.days<=0)){hold('改削LT根拠未確認');continue;}
   const lt=ov?.days??lead,generations=new Set([role.generation]),cycles=new Set(s.history.filter(h=>String(h?.stand)===stand&&h.rollId===role.rollId).map(h=>h.cycleId));
   let gen=role.generation,previousInbound=null,valid=true;
   for(let i=0;i<t.periods.length;i++){
    const p=t.periods[i],d=row.diameters[i];
    if(!same(p)||p.identity!==JSON.stringify([stand,role.rollId,gen])||p.diameterMm!==d.mm||!day(p.useStart)||p.useStart>s.throughDate||(i===0&&role.status!=='online'&&p.useStart<s.asOf)||(i===0&&role.status==='online'&&p.useStart>s.asOf)||previousInbound&&p.useStart<previousInbound||p.useEnd!=null&&(!day(p.useEnd)||p.useEnd<p.useStart||p.useEnd<s.asOf||p.useEnd>s.throughDate)){valid=false;break;}
    if(i<row.diameters.length-1){
     if(i===t.periods.length-1&&p.dispatchDate==null&&p.inboundDate==null)break;
     if(d.state!=='rework'||!day(p.useEnd)||!day(p.dispatchDate)||p.dispatchDate<=p.useEnd||!day(p.inboundDate)||p.inboundDate>s.throughDate||!Number.isSafeInteger(lt)||lt<=0||(Date.parse(p.inboundDate)-Date.parse(p.dispatchDate))/86400000!==lt||!str(p.nextGeneration)||generations.has(p.nextGeneration)||!str(p.cycleId)||cycles.has(p.cycleId)||p.forecastDiameterMm!==d.nextMm){valid=false;break;}
     generations.add(p.nextGeneration);cycles.add(p.cycleId);gen=p.nextGeneration;previousInbound=p.inboundDate;
    }else if(p.dispatchDate!=null||p.inboundDate!=null||p.nextGeneration!=null){valid=false;break;}
   }
   if(!valid){hold('将来径・回次・LT・使用日付の不整合');continue;}
   // No same-stand simultaneous use. Only explicit periods are compared.
   const overlap=t.periods.some(p=>s.timelines.some(u=>u!==t&&same(u)&&Array.isArray(u.periods)&&u.periods.some(v=>{try{return JSON.parse(v.identity)[0]===stand&&day(p.useEnd)&&day(v.useStart)&&day(v.useEnd)&&p.useStart<v.useEnd&&v.useStart<p.useEnd;}catch{return false;}})));
   if(overlap){hold('同一スタンド将来使用期間の競合');continue;}
   if(t.periods.length!==row.diameters.length){hold('最終径到達までの循環予測未完・期間外の可能性');continue;}
   const final=t.periods.at(-1);
   if(last.state!=='final'&&last.state!=='boundary'){hold('最終径判定未成立');continue;}
   const pl=t.purchaseLead??{unit:'months',value:6,basis:'R12 provisional'};
   if(!str(pl.basis)||t.purchaseLead!==undefined&&(!same(pl)||String(pl.stand)!==stand)){hold('購入LT根拠未確認');continue;}
   const ideal=orderDeadline(final.useStart,pl),latest=final.useEnd?orderDeadline(final.useEnd,pl):null;
   if(!ideal||final.useEnd&&!latest){hold('購入LT・期限計算未成立');continue;}
   Object.assign(row,{finalIdentity:final.identity,finalUseStart:final.useStart,onlineExit:final.useEnd??null,retirementMonth:final.useEnd?.slice(0,7)??null,retirementDateUnconfirmed:true,idealOrderBy:ideal,latestOrderBy:latest,lead:copy(pl),timelineEvidence:copy(t.periods),productionBasis:t.productionBasis,circulationBasis:t.circulationBasis});
   if(!latest)hold('離脱・廃却月未確認。理想発注期限のみ先行表示');
   const records=s.procurementRecords.filter(r=>r?.demandKey===key);
   // Same existing procurement validation/thresholds; early rows are advisory.
   const proc=records.every(same)?procurementState(records,s.asOf):{state:'発注状況未確認',problem:'購買記録版未確認'};
   const verifiedOrder=proc.state.startsWith('発注済み')||proc.state==='搬入済み';
   row.procurementState=proc.state==='未発注'?'not-ordered':proc.state==='搬入済み'?'received':verifiedOrder?'ordered':'unknown';
   row.procurementEvidence=proc;
   row.newOrderSuggested=row.procurementState==='not-ordered';
   if(row.procurementState==='unknown')row.warnings.push('購買履歴照合必要・重複発注防止');
   if(proc.problem)row.warnings.push(proc.problem);
   if(verifiedOrder){
    row.orderReference=proc.orderReference;
    if(proc.state==='発注済み・納期未回答')row.warnings.push('発注済み・納期未確認');
    const delivery=proc.actualArrivalDate??proc.confirmedDeliveryDate??proc.estimatedDeliveryDate;
    if(day(delivery)&&delivery>final.useStart)row.warnings.push('最終径使用開始までの後継確保遅延');
    if(day(delivery)&&final.useEnd&&delivery>final.useEnd)row.warnings.push('離脱期限超過見込み');
    if(proc.state==='搬入済み')row.warnings.push('現物組込・適合は別途確認');
   }
   row.daysToIdeal=(Date.parse(ideal)-Date.parse(s.asOf))/86400000;
   row.daysToLatest=latest?(Date.parse(latest)-Date.parse(s.asOf))/86400000:null;
   const warn=thresholds(s.warningSettings,stand);
   row.warningDays=warn.days;row.warningSettingsApproved=false;
   if(!warn.days)row.warnings.push('警告設定未確認');
   if(!verifiedOrder){
    if(row.daysToIdeal<=0)row.warnings.push(row.daysToIdeal===0?'理想発注期限当日':'理想発注期限超過');
    else if(warn.days&&row.daysToIdeal<=warn.days[0])row.warnings.push('理想期限：'+deadlineLevel(row.daysToIdeal,warn.days));
    if(row.daysToLatest!==null&&row.daysToLatest<=0)row.warnings.push(row.daysToLatest===0?'最遅発注期限当日':'最遅発注期限超過');
   }
  }
 }
 return {...out,coveredStands:covered,openingIndividuals:rows.length,diameterResolvedCount:rows.filter(r=>r.remainingReworks!==null).length,datedGuidanceCount:rows.filter(r=>r.idealOrderBy).length,unmatchedProcurementRecords:s.procurementRecords.filter(r=>!rows.some(z=>z.demandKey===r.demandKey)).map(copy)};
}
module.exports={previewEarlySuccessor};
