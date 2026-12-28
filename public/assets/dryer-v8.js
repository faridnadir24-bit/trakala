/* TERAKALA V8: one-way coupling to V7, reduced-order moisture screening.
 * Two dry-solid compartments, ideal ventilation and energy-limited evaporation.
 * Not calibrated, no crack probability, no natural-drying baseline.
 */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.TERAKALA8=m;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const defaults=Object.freeze({dryMass:20,surfaceFrac:.35,x0:.25,xEq:.04,xTarget:.05,xCritical:.15,kInt:.20,kExt:.06,eta:.70,Ta:30,Te:35,RHin:.75,RHcap:.80,P:101.325,airCap:.012,gCap:.06,mode:'guard'});
// saturation pressure kPa: standard Tetens approximation for moderate temperatures
function psat(T){return .61078*Math.exp(17.27*T/(T+237.3))}
function humidityRatio(T,rh,P=101.325){const pv=rh*psat(T);if(pv<0||pv>=P)throw Error('Invalid vapor pressure');return .62198*pv/(P-pv)}
function constants(p){
 const wi=humidityRatio(p.Ta,p.RHin,p.P),wo=humidityRatio(p.Te,p.RHcap,p.P),dw=Math.max(0,wo-wi);
 const sensible=Math.max(0,(1.006+1.86*wi)*(p.Te-p.Ta)); // kJ per kg dry air
 const latent=2501+1.86*p.Te-4.18*p.Ta; // vapor enthalpy at exit minus liquid at ambient, kJ/kg water
 return {wi,wo,dw,sensible,latent,cost:dw>1e-12?latent+sensible/dw:null}; // kJ/kg water
}
function check(p){
 for(const k of Object.keys(defaults))if(k!=='mode'&&!Number.isFinite(p[k]))throw Error(k);
 if(p.dryMass<=0||p.surfaceFrac<=0||p.surfaceFrac>=1||p.x0<p.xTarget||p.xTarget<p.xEq||p.xCritical<=p.xEq||p.kInt<0||p.kExt<0||p.eta<0||p.eta>1||p.Ta<0||p.Te<p.Ta||p.Te>80||p.RHin<0||p.RHin>1||p.RHcap<=0||p.RHcap>1||p.P<=0||p.airCap<0||p.gCap<0||!['free','guard'].includes(p.mode))throw Error('Parameter pengering tidak valid');
}
function solve(intervals,params={},trace=false){
 const p={...defaults,...params};check(p);
 const ms=p.dryMass*p.surfaceFrac,mc=p.dryMass-ms,initial=p.dryMass*p.x0,target=p.dryMass*p.xTarget,w=constants(p);
 let xs=p.x0,xc=p.x0,evaporated=0,heatBus=0,heatLoss=0,evergy=0,sensibleEnergy=0,unused=0,airMass=0,maxGrad=0,maxWetGrad=0,gradientHours=0,limitedHours=0,finishHour=null,last=-Infinity,traceRows=[];
 const startTime=intervals.length?intervals[0].start:0;
 for(const a of intervals){
  if(!Number.isFinite(a.dt)||a.dt<=0||!Number.isFinite(a.start)||!Number.isFinite(a.heatKW)||a.heatKW< -1e-9)throw Error('Interval invalid');
  const dt=a.dt/3600,Ein=Math.max(0,a.heatKW)*a.dt,Euse=Ein*p.eta; // kJ
  // Conservative, mass-conserving internal relaxation; exact for linear two-compartment exchange.
  const mean=(mc*xc+ms*xs)/p.dryMass,oldGrad=xc-xs,g=oldGrad*Math.exp(-p.kInt*dt);
  xc=mean+ms/p.dryMass*g;xs=mean-mc/p.dryMass*g;
  const water=mc*xc+ms*xs,moistureFactor=Math.max(0,Math.min(1,(xs-p.xEq)/(p.xCritical-p.xEq)));
  const kin=p.kExt*p.dryMass*moistureFactor*dt;
  const byEnergy=w.dw>1e-12?Euse/w.cost:0,byAir=p.airCap*a.dt*w.dw;
  const available=Math.max(0,ms*(xs-p.xEq)),toTarget=Math.max(0,water-target);
  const unconstrained=Math.min(kin,byEnergy,byAir,available,toTarget);
  const byGrad=p.mode==='guard'?Math.max(0,ms*(p.gCap-(xc-xs))):Infinity;
  const evap=Math.max(0,Math.min(unconstrained,byGrad));
  if(evap+1e-12<unconstrained)limitedHours+=dt;
  xs-=evap/ms;evaporated+=evap;
  const air=w.dw>1e-12?evap/w.dw:0,ql=evap*w.latent,qs=air*w.sensible;
  heatBus+=Ein;heatLoss+=Ein-Euse;evergy+=ql;sensibleEnergy+=qs;unused+=Math.max(0,Euse-ql-qs);airMass+=air;
  const grad=xc-xs,avg=(mc*xc+ms*xs)/p.dryMass;
  maxGrad=Math.max(maxGrad,grad);
  if(avg>=p.xCritical)maxWetGrad=Math.max(maxWetGrad,grad);
  if(grad>p.gCap+1e-10)gradientHours+=dt;
  if(finishHour===null&&avg<=p.xTarget+1e-10)finishHour=(a.start+a.dt-startTime)/3600;
  if(trace&&(a.start-last>=300-1e-6||last===-Infinity)){
   traceRows.push({h:(a.start+a.dt-startTime)/3600,core:xc,surface:xs,mean:avg,gradient:grad,evaporated,heatKW:a.heatKW,evapRate:evap/dt});last=a.start;
  }
 }
 const finalWater=mc*xc+ms*xs;
 return {mode:p.mode,params:p,waterInitial:initial,waterTarget:target,waterFinal:finalWater,evaporated,finalX:finalWater/p.dryMass,finalCore:xc,finalSurface:xs,targetReached:finalWater<=target+1e-8,finishHour,heatBusKWh:heatBus/3600,lossKWh:heatLoss/3600,latentKWh:evergy/3600,sensibleKWh:sensibleEnergy/3600,unusedKWh:unused/3600,airMass,humidityRatioIn:w.wi,humidityRatioMaxOut:w.wo,humidityRise:w.dw,energyPerKgKWh:w.cost===null?null:w.cost/3600,idealLatentBoundKg:heatBus/w.latent,massResidual:initial-finalWater-evaporated,energyResidual:(heatBus-heatLoss-evergy-sensibleEnergy-unused)/3600,maxGradient:maxGrad,maxWetGradient:maxWetGrad,gradientHours,limitedHours,trace:traceRows};
}
return {defaults,psat,humidityRatio,constants,solve};
});
