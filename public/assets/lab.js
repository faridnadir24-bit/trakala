/* Presentation layer only. V7 dispatch and V8 dryer remain unmodified. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./dispatch-v7.js'),require('./dryer-v8.js'));
  else root.TERAKALA_LAB=factory(root.TERAKALA7,root.TERAKALA8);
})(typeof globalThis!=='undefined'?globalThis:this,function(H,D){
  'use strict';
  const modes=Object.freeze([...H.modes]), labels=Object.freeze({direct:'Langsung',single:'Bed tunggal',parallel:'Paralel',selective:'Selektif',adaptive:'Adaptif'});
  const reference=Object.freeze({strategy:'adaptive',rh:75,k:.2,eta:70,g:.06,pulse:1.5,hot:130,shift:0,demand:1});
  const presets=Object.freeze({
    reference:{title:'Acuan penelitian',values:{}},
    dry:{title:'Udara lebih kering',values:{rh:55}},
    humid:{title:'Udara lembap',values:{rh:90}},
    slow:{title:'Migrasi air lambat',values:{k:.08}},
    lowheat:{title:'Panas terbatas',values:{pulse:.5,hot:90}},
    highheat:{title:'Pulsa panas tinggi',values:{pulse:3,hot:170}},
    custom:{title:'Kustom',values:{}}
  });
  const bounds={rh:[50,95],eta:[30,95],k:[.02,1],g:[.01,.2],pulse:[.5,3],hot:[90,170],shift:[-3,3],demand:[.75,1.25]};
  const factors={rh:{label:'RH masuk (%)',values:[55,75,90]},k:{label:'Relaksasi (jam⁻¹)',values:[.08,.2,.5]},eta:{label:'Efisiensi bus (%)',values:[50,70,85]},g:{label:'Batas G (kg/kg)',values:[.04,.06,.09]},pulse:{label:'Energi pulsa (kWh)',values:[.5,1.5,3]}};
  const cache=new Map();
  function check(config={}){
    const c={...reference,...config};
    if(!modes.includes(c.strategy))throw new Error('Strategi panas tidak valid.');
    for(const [key,[lo,hi]] of Object.entries(bounds)){
      if(!Number.isFinite(c[key])||c[key]<lo-1e-10||c[key]>hi+1e-10)throw new Error('Parameter '+key+' di luar rentang '+lo+'–'+hi);
    }
    return c;
  }
  function fromPreset(id,strategy='adaptive'){
    if(!(id in presets))throw new Error('Prasetel tidak tersedia.');
    return check({...presets[id].values,strategy});
  }
  function findPreset(config){
    const c=check(config);
    for(const id of Object.keys(presets)){
      if(id==='custom')continue;
      const p=fromPreset(id,c.strategy);
      if(Object.keys(bounds).every(k=>Math.abs(p[k]-c[k])<1e-10))return id;
    }
    return 'custom';
  }
  function heat(c){
    const key=[c.strategy,c.pulse,c.hot,c.shift,c.demand].join('|');
    if(cache.has(key)){const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;}
    const s=H.schedule({pulse:c.pulse,hot:c.hot,shift:c.shift,demandScale:c.demand});
    const h=H.solve(s,c.strategy,{},'exact');
    cache.set(key,h);
    if(cache.size>12)cache.delete(cache.keys().next().value);
    return h;
  }
  function simulate(config,trace=true){
    const c=check(config),h=heat(c),p={RHin:c.rh/100,kInt:c.k,eta:c.eta/100,gCap:c.g};
    const free=D.solve(h.intervals,{...p,mode:'free'},trace),guard=D.solve(h.intervals,{...p,mode:'guard'},trace);
    return {config:c,heat:h,free,guard};
  }
  function compare(config){
    const c=check(config);
    return modes.map(strategy=>simulate({...c,strategy},false));
  }
  function sensitivity(config,key){
    if(!(key in factors))throw new Error('Faktor tidak tersedia.');
    const c=check(config),values=[...new Set([...factors[key].values,c[key]])].sort((a,b)=>a-b);
    return values.map(value=>({value,...simulate({...c,[key]:value},false)}));
  }
  function residuals(result){
    const {heat:h,free,guard}=result;
    return {storageEnergy:h.residual,demand:h.demandResidual,freeMass:free.massResidual,guardMass:guard.massResidual,freeEnergy:free.energyResidual,guardEnergy:guard.energyResidual,guardExceeded:guard.maxGradient-result.config.g};
  }
  function passed(result,tol=1e-8){
    const r=residuals(result);
    const {guardExceeded,...other}=r;
    return Object.values(other).every(v=>Number.isFinite(v)&&Math.abs(v)<tol)&&guardExceeded<=tol;
  }
  function flat(result){
    const c=result.config,h=result.heat,f=result.free,g=result.guard;
    return {...c,sourceKWh:h.source,demandKWh:h.demand,busKWh:h.served,coveragePct:h.coverage*100,unmetKWh:h.unmet,fanModelKWh:h.fan,
      freeWaterKg:f.evaporated,guardWaterKg:g.evaporated,freeFinalKg:f.waterFinal,guardFinalKg:g.waterFinal,freeFinalX:f.finalX,guardFinalX:g.finalX,
      freeMaxGradient:f.maxGradient,guardMaxGradient:g.maxGradient,freeGradientHours:f.gradientHours,guardGradientHours:g.gradientHours,guardLimitedHours:g.limitedHours,
      freeLatentKWh:f.latentKWh,guardLatentKWh:g.latentKWh,freeSensibleKWh:f.sensibleKWh,guardSensibleKWh:g.sensibleKWh,freeLossKWh:f.lossKWh,guardLossKWh:g.lossKWh,
      freeUnusedKWh:f.unusedKWh,guardUnusedKWh:g.unusedKWh,freeTargetReached:f.targetReached,guardTargetReached:g.targetReached,
      ...residuals(result)};
  }
  function traceRows(result){
    const r=result,rows=[];
    for(const d of [r.free,r.guard]){
      if(!d.trace.length)throw new Error('Jejak waktu belum dihitung');
      for(const t of d.trace)rows.push({...r.config,controller:d.mode,hour:t.h,coreX:t.core,surfaceX:t.surface,meanX:t.mean,gradient:t.gradient,evaporatedKg:t.evaporated,heatKW:t.heatKW,evapRateKgPerHour:t.evapRate});
    }
    return rows;
  }
  function csv(rows){
    if(!rows.length)throw new Error('Tidak ada data untuk diekspor');
    const keys=Object.keys(rows[0]);
    const cell=v=>{if(v===null||v===undefined)return '';const s=String(v);return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
    return [keys.map(cell).join(','),...rows.map(r=>keys.map(k=>cell(r[k])).join(','))].join('\r\n')+'\r\n';
  }
  return {modes,labels,reference,presets,factors,check,fromPreset,findPreset,simulate,compare,sensitivity,residuals,passed,flat,traceRows,csv};
});
