/* TERAKALA V10: finite-scenario conservative reference governor.
   Hypothetical plant and controller are separated. No measured parameter,
   crack threshold or guarantee over a continuous uncertainty interval. */
(function(root,factory){
 const m=typeof module==='object'&&module.exports?factory(require('./dispatch_v9'),require('./closed_loop')):factory(root.TERAKALA9_DISPATCH,root.TERAKALA9);
 if(typeof module==='object'&&module.exports)module.exports=m;else root.TERAKALA10=m;
})(typeof globalThis!=='undefined'?globalThis:this,(H,V)=>{
'use strict';
const nominal={kInt:.20,RHin:.75,eta:.70};
const bounds={kInt:[.08,.50],RHin:[.55,.90],eta:[.50,.85]};
const grid=(k,r,e)=>k.flatMap(kInt=>r.flatMap(RHin=>e.map(eta=>({kInt,RHin,eta}))));
const corners=grid(bounds.kInt,bounds.RHin,bounds.eta);
const hypotheses=[nominal,...corners]; // 9 fixed candidates; not tuned on test outcomes.
const policies=['static','cutoff','nominal','ensemble'];
function solve({schedule=V.schedule(),mode='single',thermal={},moisture={},actual={},policy='nominal',staticFactor=1,trace=false}={}){
 if(!policies.includes(policy)||!Number.isFinite(staticFactor)||staticFactor<0||staticFactor>1)throw Error('Invalid controller');
 if(!['kInt','RHin','eta'].every(k=>actual[k]===undefined||Number.isFinite(actual[k])))throw Error('Invalid plant parameters');
 // Only three uncertainties; other assumptions remain identical.
 const {kInt,RHin,eta}=Object.assign({},nominal,actual);
 const pActual={...moisture,kInt,RHin,eta,mode:'free'};
 const pShared={...moisture,mode:'guard'};
 const plant=V.createDryer(pActual,'fixed',trace);
 const models=(policy==='ensemble'?hypotheses:policy==='nominal'?[nominal]:[]).map(p=>V.createDryer({...pShared,...p},'feedback',false));
 let prev=0;
 const adapter={
  request(n,dt,t){
   const stop=policy==='cutoff'&&plant.result().targetReached;
   plant.request(n,dt,t);
   // Heat only; no true plant water/gradient enters the model-based request.
   const req=models.length?Math.min(...models.map(m=>m.request(n,dt,t))):(stop?0:n*staticFactor);
   prev=req;return req;
  },
  accept(w,dt,t,info){
   if(w>prev+1e-7)throw Error('Delivery exceeding request');
   plant.accept(w,dt,t,info);
   models.forEach(m=>m.accept(w,dt,t,info));
  }
 };
 const d=H.solve(schedule,mode,thermal,false,adapter),a=plant.result(),m=models.map(x=>x.result());
 const gcap=a.params.gCap,modelMaxG=m.length?Math.max(...m.map(x=>x.maxGradient)):null;
 const {trace:_,...dispatch}=d;
 return {...dispatch,policy,staticFactor,actual:{kInt,RHin,eta},gcap,actualEvap:a.evaporated,actualG:a.maxGradient,violation:a.maxGradient>gcap+1e-8,
  actualTarget:a.targetReached,finishHour:a.finishHour,waterTarget:a.waterInitial-a.waterTarget,actualUnused:a.unusedKWh,actualLoss:a.lossKWh,
  actualLatent:a.latentKWh,actualSensible:a.sensibleKWh,actualFinal:a.finalX,modelMaxG,modelWaterRange:m.length?[Math.min(...m.map(x=>x.evaporated)),Math.max(...m.map(x=>x.evaporated))]:null,
  massResidual:a.massResidual,plantEnergyResidual:a.energyResidual,totalResidual:d.source-d.rejected-d.loss-d.remaining-a.lossKWh-a.latentKWh-a.sensibleKWh-a.unusedKWh,
  trace:a.trace};
}
return {solve,grid,nominal,bounds,hypotheses,policies,schedule:V.schedule,aligned:V.aligned};
});
