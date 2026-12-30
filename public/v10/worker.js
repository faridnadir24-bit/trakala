importScripts('dispatch_v9.js','dryer.js','closed_loop.js','robust.js');
self.onmessage=({data})=>{try{let s=TERAKALA10.schedule({days:data.days,pulse:data.preset==='zero'?0:1.5});if(data.preset==='aligned')s=TERAKALA10.aligned(s);
 const rows=TERAKALA10.policies.map(policy=>{const r=TERAKALA10.solve({schedule:s,policy,actual:data.actual});return r});self.postMessage({rows,data});}catch(e){self.postMessage({error:e.message})}};
