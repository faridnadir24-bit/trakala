const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'../public/assets/identity-v84.css'),'utf8');
const token=name=>{const m=css.match(new RegExp('--'+name+':(#[0-9a-fA-F]{6})[;}]'));assert.ok(m,name);return m[1]};
const luminance=hex=>{const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]};
const ratio=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
test('V8.5 key text/action combinations meet 4.5:1 contrast',()=>{
 for(const [a,b] of [[token('ink'),'#ffffff'],[token('muted'),'#ffffff'],[token('muted'),token('bg')],['#ffffff',token('brand')],['#ffffff',token('action')],['#ffffff',token('action-hover')],[token('glaze'),token('glaze-soft')],[token('action-hover'),token('action-soft')],['#cedae0',token('brand')],['#a9e4d9',token('brand')]])assert.ok(ratio(a,b)>=4.5,a+' / '+b+': '+ratio(a,b).toFixed(2));
});
test('main plotted series have at least 3:1 contrast against white',()=>{
 for(const role of ['free','guard','heat','demand','target'])assert.ok(ratio(token('data-'+role),'#ffffff')>=3,role);
 assert.equal(token('data-guard'),token('glaze'));assert.equal(token('data-free'),token('action'));
});
