const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../public/v10');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html');const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
const defaults={days:'2',k:'0.20',rh:'75',eta:'70',preset:'reference'};
const elements=new Map(ids.map(id=>[id,{id,textContent:'',innerHTML:'',value:defaults[id]||'',disabled:false,listeners:{},classList:{toggle(){}},addEventListener(type,cb){this.listeners[type]=cb},replaceChildren(...x){this.children=x}}]));
const el=id=>{assert(elements.has(id),'Missing id '+id);return elements.get(id)};
el('controls').reset=()=>Object.keys(defaults).forEach(id=>el(id).value=defaults[id]);
function runWorker(data){let output;const c=vm.createContext({console});c.self=c;c.postMessage=x=>output=x;c.importScripts=(...a)=>a.forEach(fn=>vm.runInContext(read(fn),c,{filename:fn}));vm.runInContext(read('worker.js'),c);c.onmessage({data});assert(output&&!output.error,JSON.stringify(output));return output}
class Worker{postMessage(data){this.onmessage({data:runWorker(data)})}terminate(){}}
const ctx=vm.createContext({Worker,console,Intl,document:{getElementById:el,createElement:()=>({className:'',innerHTML:''})},fetch:async f=>({ok:true,json:async()=>JSON.parse(read(f))})});
vm.runInContext(read('app.js'),ctx);
assert.equal(el('ensemble-water').textContent,'0,873 kg');assert.equal(el('ensemble-g').textContent,'0,041');assert.equal(el('bars').children.length,4);
function submit(){el('controls').listeners.submit({preventDefault(){}})}
el('preset').value='zero';submit();assert.equal(el('ensemble-water').textContent,'0,000 kg');
el('reset').listeners.click();assert.equal(el('ensemble-water').textContent,'0,873 kg');
el('k').value='.04';submit();assert.match(el('range-note').textContent,/luar rentang/);
el('reset').listeners.click();el('days').value='6';submit();assert.equal(el('ensemble-water').textContent,'2,478 kg');
el('reset').listeners.click();el('preset').value='aligned';submit();assert.match(el('status').textContent,/Selesai/);
setImmediate(()=>{assert.match(el('research-count').textContent,/496/);assert.equal((el('stats').innerHTML.match(/<tr>/g)||[]).length,6);assert.match(el('economics').textContent,/37.113/);for(const name of ['TERAKALA_Research_V9.zip','TERAKALA_Research_V10.zip'])assert.equal(fs.readFileSync(path.join(root,'../reproduksi',name)).subarray(0,2).toString(),'PK');console.log('PASS: HTML ID, browser-style Worker via VM, default/zero/reset/outside/6 days/aligned, summary, economics, archive signatures. No visual or real-browser verification.');});
