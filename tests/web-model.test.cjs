const test=require('node:test'),assert=require('node:assert/strict'),L=require('../public/assets/lab.js');
const reference=require('./reference.json');
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
test('all five reference strategies match original V8 full precision',()=>{
 const results=L.compare(L.reference);assert.equal(results.length,5);
 for(const r of results){const ref=reference.find(x=>x.strategy===r.config.strategy);near(r.heat.served,ref.served);near(r.free.evaporated,ref.free);near(r.guard.evaporated,ref.guard);near(r.free.maxGradient,ref.freeG);near(r.guard.maxGradient,ref.guardG);assert.ok(L.passed(r))}
});
test('reference default and tighter G match known reference values',()=>{
 const r=L.simulate(L.reference);near(r.free.evaporated,2.583,0.00051);near(r.guard.evaporated,1.719,0.00051);
 const tight=L.simulate({...L.reference,g:.04});near(tight.guard.evaporated,1.199,.00051);near(tight.free.evaporated,r.free.evaporated);assert.ok(L.passed(tight));
});
for(const preset of ['dry','humid','slow','lowheat','highheat'])test('preset '+preset+' is finite and conservative',()=>{
 const c=L.fromPreset(preset),r=L.simulate(c);assert.equal(L.findPreset(c),preset);assert.ok(L.passed(r));assert.ok(r.free.evaporated>=r.guard.evaporated-1e-8);assert.ok(r.guard.evaporated<=4+1e-8);assert.ok(r.guard.maxGradient<=c.g+1e-8);
});
for(const factor of Object.keys(L.factors))test('one-factor sensitivity '+factor,()=>{
 const rows=L.sensitivity(L.reference,factor);assert.ok(rows.length>=3);for(const r of rows){assert.equal(r.config[factor],r.value);for(const k of Object.keys(L.reference))if(k!==factor)assert.equal(r.config[k],L.reference[k]);assert.ok(L.passed(r))}
});
test('arbitrary used strategy and inputs compare with same current scenario',()=>{
 const c={...L.reference,strategy:'single',rh:84,k:.32,eta:60,g:.05,pulse:2.2,hot:150,shift:1,demand:1.15};const rs=L.compare(c);const singular=L.simulate(c);
 for(const r of rs){assert.ok(L.passed(r));for(const key of Object.keys(c))if(key!=='strategy')assert.equal(r.config[key],c[key])}
 near(rs.find(r=>r.config.strategy==='single').guard.evaporated,singular.guard.evaporated);
});
test('invalid and unbounded data rejected',()=>{
 for(const c of [{g:0},{rh:100},{k:Infinity},{strategy:'bad'},{pulse:99},{hot:80},{shift:-5},{eta:0}])assert.throws(()=>L.check(c));
});
test('download data uses active parameters and finite trace values',()=>{
 const r=L.simulate(L.reference),rows=L.traceRows(r);assert.ok(rows.length>500);assert.equal(rows[0].strategy,'adaptive');assert.ok(rows.every(x=>Number.isFinite(x.meanX)&&Number.isFinite(x.hour)));assert.ok(rows.some(x=>x.controller==='free'));assert.ok(rows.some(x=>x.controller==='guard'));const flat=L.flat(r);assert.ok(L.csv([flat]).includes('guardWaterKg'));assert.ok(L.csv(rows).includes('evapRateKgPerHour'));
});
test('guard constraint holds across documented extremes',()=>{
 for(const strategy of L.modes){const r=L.simulate({...L.reference,strategy,rh:95,eta:95,k:.02,g:.01,pulse:3,hot:170,shift:3,demand:1.25},false);assert.ok(L.passed(r));assert.ok(r.guard.maxGradient<=.01+1e-8)}
});
