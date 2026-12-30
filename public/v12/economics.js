/* TERAKALA V12: screening economics; hypothetical inputs, not measured costs. */
(function(root,factory){const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.TerakalaEconomics=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const defaults={capex:6000000, years:5, discount:0.10, maintenanceRate:0.05, days:365, cycleDays:10, utilization:0.80, fanKW:0.078, fanHours:42, tariff:1750, otherVariable:10000, avoidedCost:0, incrementMargin:50000};
function calculate(overrides={}){
 const p={...defaults,...overrides};
 for(const k of Object.keys(defaults)) if(!Number.isFinite(p[k])||p[k]<0)throw new RangeError('Nilai tidak valid: '+k);
 if(!(p.years>0&&Number.isInteger(p.years)&&p.days>0&&p.cycleDays>0&&p.utilization<=1&&p.discount<=1&&p.maintenanceRate<=1&&p.fanHours<=24*p.cycleDays))throw new RangeError('Satuan/rentang input tidak valid');
 const n=Math.floor(Math.floor(p.days/p.cycleDays)*p.utilization);
 const r=p.discount, L=p.years, pvFactor=r===0?L:(1-(1+r)**(-L))/r, crf=1/pvFactor;
 const annualizedCapital=p.capex*crf, annualMaintenance=p.capex*p.maintenanceRate;
 const fanKWh=p.fanKW*p.fanHours, fanCost=fanKWh*p.tariff, variable=fanCost+p.otherVariable;
 const annualFixed=annualizedCapital+annualMaintenance, threshold=n>0?annualFixed/n+variable:null;
 const benefit=p.avoidedCost+p.incrementMargin, netAnnual=n*(benefit-variable)-annualMaintenance;
 const npv=netAnnual*pvFactor-p.capex;
 const simplePayback=netAnnual>0?p.capex/netAnnual:null;
 return {params:p,batches:n,pvFactor,crf,annualizedCapital,annualMaintenance,fanKWh,fanCost,variable,annualFixed,threshold,benefit,netAnnual,npv,simplePayback,
 minimumMargin:threshold===null?null:Math.max(0,threshold-p.avoidedCost),
 breakEven:n>0&&npv>=-1e-7};
}
return {defaults,calculate};
});
