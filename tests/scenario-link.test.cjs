const test=require('node:test'),assert=require('node:assert/strict'),L=require('../public/assets/lab.js'),Link=require('../public/assets/scenario-link.js');
test('reference canonical link has all nine fields and round trips',()=>{
 const hash=Link.encode(L.reference),parsed=Link.parse(hash);assert.equal(parsed.page,'simulasi');assert.equal(parsed.error,null);assert.deepEqual(parsed.config,L.reference);assert.equal(new URLSearchParams(hash.split('?')[1]).size,9);assert.equal(Link.encode(parsed.config),hash);
});
test('all strategies and decimal parameter values round trip without drift',()=>{
 for(const strategy of L.modes){const c=L.check({...L.reference,strategy,rh:84.5,eta:62.5,k:.327,g:.0523,pulse:2.2,hot:145,shift:1.25,demand:1.15});assert.deepEqual(Link.parse(Link.encode(c)).config,c)}
});
test('shared scenario recalculates the same scientific result',()=>{
 const c=L.check({...L.reference,strategy:'single',rh:90,g:.04});const decoded=Link.parse(Link.encode(c));assert.equal(decoded.error,null);assert.deepEqual(L.flat(L.simulate(decoded.config)),L.flat(L.simulate(c)));
});
test('reject missing duplicated and unknown parameters',()=>{
 const h=Link.encode(L.reference);for(const value of [h.replace('&rh=75',''),h+'&rh=75',h+'&unknown=1',h.replace('rh=75','rh=')]){let r=Link.parse(value);assert.equal(r.config,null);assert.ok(r.error)}
});
test('reject malformed out-of-range and injected values',()=>{
 const h=Link.encode(L.reference);for(const value of [h.replace('rh=75','rh=NaN'),h.replace('rh=75','rh=100'),h.replace('rh=75','rh=%3Cscript%3E'),h.replace('strategy=adaptive','strategy=unknown'),h.replace('g=0.06','g=0'),h.replace('g=0.06','g=Infinity'),h+'&'+('x'.repeat(520))]){let r=Link.parse(value);assert.equal(r.config,null);assert.ok(r.error)}
});
test('legacy and other safe page routes preserve normal navigation',()=>{
 assert.deepEqual(Link.parse('#simulator'),{page:'simulasi',config:null,error:null});assert.equal(Link.parse('#simulasi').config,null);assert.equal(Link.parse('#demo').page,'demo');assert.equal(Link.parse('#invalid').page,'beranda');assert.equal(Link.parse('#evidensi?x=1').config,null);assert.deepEqual(Link.parse(Link.encode(L.reference).replace('#simulasi','#simulator')).config,L.reference);
});
