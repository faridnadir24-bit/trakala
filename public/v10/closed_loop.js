/* TERAKALA V9 — causal thermo-moisture demand, not a physical controller or
 * field-calibrated dryer. Energy rejected before routing can stay in storage.
 * All units: power W, interval seconds, energy J (dispatch) / kJ (dryer).
 */
(function(root,factory){
  const m=typeof module==='object'&&module.exports
    ?factory(require('./dispatch_v9'),require('./dryer'))
    :factory(root.TERAKALA9_DISPATCH,root.TERAKALA8);
  if(typeof module==='object'&&module.exports)module.exports=m;else root.TERAKALA9=m;
})(typeof globalThis!=='undefined'?globalThis:this,(H,D)=>{
'use strict';
const EPS=1e-9;
function validate(p){
  // Reuse V8's original validation without any simulated interval.
  D.solve([],p);
}
function createDryer(params={},policy='feedback',trace=false){
  if(!['fixed','feedback'].includes(policy))throw Error('policy invalid');
  const p={...D.defaults,...params};validate(p);
  const w=D.constants(p),ms=p.dryMass*p.surfaceFrac,mc=p.dryMass-ms;
  const initial=p.dryMass*p.x0,target=p.dryMass*p.xTarget;
  let xs=p.x0,xc=p.x0,evap=0,heat=0,loss=0,latent=0,sensible=0,unused=0,
    maxG=0,finish=null,last=-Infinity,steps=0,rows=[];
  let staged=null;
  function request(nominalW,seconds,t){
    if(!Number.isFinite(nominalW)||nominalW<0||!Number.isFinite(seconds)||seconds<=0||staged)throw Error('invalid dryer request');
    const dt=seconds/3600,mean=(mc*xc+ms*xs)/p.dryMass,
      g=(xc-xs)*Math.exp(-p.kInt*dt);
    const nextC=mean+ms/p.dryMass*g,nextS=mean-mc/p.dryMass*g;
    const moistureFactor=Math.max(0,Math.min(1,(nextS-p.xEq)/(p.xCritical-p.xEq)));
    const kinetic=p.kExt*p.dryMass*moistureFactor*dt,
      byAir=p.airCap*seconds*w.dw,available=Math.max(0,ms*(nextS-p.xEq)),
      toTarget=Math.max(0,mc*nextC+ms*nextS-target),
      byGrad=p.mode==='guard'?Math.max(0,ms*(p.gCap-(nextC-nextS))):Infinity;
    const cap=Math.max(0,Math.min(kinetic,byAir,available,toTarget,byGrad));
    const admissible=(p.eta>0&&w.cost!==null)?cap*w.cost*1000/(p.eta*seconds):0;
    const requested=policy==='feedback'?Math.min(nominalW,admissible):nominalW;
    staged={seconds,t,nextC,nextS,cap,requested};return requested;
  }
  function accept(servedW,seconds,t,info={}){
    if(!staged||staged.seconds!==seconds||staged.t!==t||!Number.isFinite(servedW)||servedW< -EPS||servedW>staged.requested+1e-7)throw Error('invalid dryer delivery');
    // Same mass/energy law as V8, evaluated at each dispatch step.
    xc=staged.nextC;xs=staged.nextS;
    const ein=Math.max(0,servedW)*seconds/1000,use=ein*p.eta;
    const byEnergy=w.dw>1e-12?use/w.cost:0;
    const dm=Math.max(0,Math.min(staged.cap,byEnergy));
    xs-=dm/ms;evap+=dm;heat+=ein;loss+=ein-use;
    const ql=dm*w.latent,qs=w.dw>1e-12?dm/w.dw*w.sensible:0;
    latent+=ql;sensible+=qs;unused+=Math.max(0,use-ql-qs);
    maxG=Math.max(maxG,xc-xs);steps++;
    if(finish===null&&(mc*xc+ms*xs)<=target+1e-10)finish=(t+seconds)/3600;
    if(trace&&(t-last>=300-1e-6||last===-Infinity)){
      rows.push({h:(t+seconds)/3600,core:xc,surface:xs,mean:(mc*xc+ms*xs)/p.dryMass,gradient:xc-xs,evaporated:evap,heatKW:servedW/1000,requestKW:staged.requested/1000,nominalKW:(info.nominal??0)/1000,storedKWh:info.storedKWh??0,sourceKW:(info.sourceW??0)/1000});
      last=t;
    }
    staged=null;
  }
  function result(){
    if(staged)throw Error('uncommitted request');
    const waterFinal=mc*xc+ms*xs;
    return {policy,params:p,waterInitial:initial,waterTarget:target,waterFinal,evaporated:evap,
      finalX:waterFinal/p.dryMass,finalCore:xc,finalSurface:xs,targetReached:waterFinal<=target+1e-8,
      finishHour:finish,energyPerKgKWh:w.cost===null?null:w.cost/3600,
      minGrossKWh:w.cost===null||p.eta===0?null:(initial-target)*w.cost/(3600*p.eta),
      heatBusKWh:heat/3600,lossKWh:loss/3600,latentKWh:latent/3600,sensibleKWh:sensible/3600,unusedKWh:unused/3600,
      massResidual:initial-waterFinal-evap,energyResidual:(heat-loss-latent-sensible-unused)/3600,
      maxGradient:maxG,steps,trace:rows};
  }
  return {request,accept,result};
}
function solve(schedule,mode='single',policy='feedback',thermal={},moisture={},trace=false){
  const d=createDryer(moisture,policy,trace);
  const r=H.solve(schedule,mode,thermal,trace,d);
  const q=d.result();
  const {trace:ignored,intervals:ignored2,...dispatch}=r;
  return {mode,policy,...dispatch,...q,dispatchResidual:r.residual,dispatchMassEnergyMismatch:r.served-q.heatBusKWh,
    nominalCoverage:r.nominalDemand?r.served/r.nominalDemand:0,
    usefulKWh:q.latentKWh+q.sensibleKWh,
    totalResidual:r.source-r.rejected-r.loss-r.remaining-q.lossKWh-q.latentKWh-q.sensibleKWh-q.unusedKWh,
    withheldResidual:r.nominalDemand-r.demand-r.withheld};
}
function aligned(schedule,hot=130){
  // Synthetic counterfactual: identical source budget at nominal schedule.
  const baseline=H.solve(schedule,'direct',{},false),rho=101325/(287.05*373.15);
  const ratio=baseline.nominalDemand?baseline.source/baseline.nominalDemand:0;
  return {...schedule,pulses:schedule.demands.map(d=>({start:d.start,end:d.end,hot,
    flow:ratio*d.power/(rho*1006*(hot-H.TA)),energy:ratio*d.power*(d.end-d.start)/3600000}))};
}
return {solve,createDryer,aligned,schedule:H.schedule,defaults:D.defaults,thermalDefaults:H.defaults,modes:H.modes};
});
