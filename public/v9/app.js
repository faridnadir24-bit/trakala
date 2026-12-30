'use strict';
const V=globalThis.TERAKALA9,$=id=>document.getElementById(id);
const num=(x,n=3)=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:n,maximumFractionDigits:n}).format(x);
let current;
const fields={days:[2,' hari'],mass:[20,' kg'],rh:[75,'%'],eff:[70,'%']};
for(const [id,[_,unit]] of Object.entries(fields))$(id).addEventListener('input',()=>$(id+'-out').textContent=$(id).value+unit);
function chart(canvas,series,days,max,target){
 const rect=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.max(200,rect.width),h=rect.height;
 const ctx=canvas.getContext('2d');canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
 const l=49,r=w-11,t=10,b=h-27,x=a=>l+(r-l)*a/(24*days),y=a=>b-(b-t)*a/max;
 ctx.font='11px system-ui';ctx.lineWidth=1;ctx.strokeStyle='#e4ddd3';ctx.fillStyle='#68645f';
 for(let j=0;j<=4;j++){let val=max*j/4;ctx.beginPath();ctx.moveTo(l,y(val));ctx.lineTo(r,y(val));ctx.stroke();ctx.textAlign='right';ctx.fillText(num(val,max<.3?2:1),l-6,y(val)+4)}
 for(let j=0;j<=days;j++){let val=j*24;ctx.textAlign=j===0?'left':j===days?'right':'center';ctx.fillText(val+'j',x(val),h-7)}
 if(target!==undefined){ctx.strokeStyle='#9c8875';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(l,y(target));ctx.lineTo(r,y(target));ctx.stroke();ctx.setLineDash([])}
 for(const a of series){ctx.strokeStyle=a.color;ctx.lineWidth=2;ctx.setLineDash(a.dash||[]);ctx.beginPath();a.data.forEach((p,i)=>{const xx=x(p.h),yy=y(p[a.key]);if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy)});ctx.stroke();ctx.setLineDash([]);}
}
function redraw(){if(!current)return;const {a,b,days}=current;
 chart($('water-chart'),[{data:a.trace,key:'mean',color:'#52646e'},{data:b.trace,key:'mean',color:'#a84d32'}],days,.28,.05);
 chart($('heat-chart'),[{data:b.trace,key:'nominalKW',color:'#96938e'},{data:b.trace,key:'requestKW',color:'#52646e',dash:[6,3]},{data:b.trace,key:'heatKW',color:'#a84d32'}],days,Math.max(.5,...b.trace.map(v=>v.nominalKW)));
}
function render(a,b,days){
 current={a,b,days}; $('scenario').textContent=a.label+' · '+(days*24)+' jam';
 $('targetBadge').textContent=b.targetReached?'Target model tercapai':'Target belum tercapai';
 $('targetBadge').classList.toggle('ok',b.targetReached);
 for (const [p,v] of [['fixed',a],['feedback',b]]){
  $(p+'-water').textContent=num(v.evaporated)+' kg';
  $(p+'-target').textContent='dari '+num(v.waterInitial-v.waterTarget,2)+' kg target air';
 }
 const delta=b.served-a.served;$('heat-delta').textContent=(delta>0?'+':'')+num(delta)+' kWh';
 $('heat-note').textContent='Panas terkirim, bukan penghematan terukur';
 $('water-summary').textContent='Kadar air akhir tetap '+num(a.finalX,4)+'; umpan balik '+num(b.finalX,4)+'. Target 0,05. '+(b.targetReached?'Waktu mencapai target model '+num(b.finishHour,1)+' jam.':'Target umpan balik belum tercapai.');
 const vals=[
 ['Energi sumber (kWh)','source'],['Permintaan nominal (kWh)','nominalDemand'],['Permintaan aktual (kWh)','demand'],['Tidak diminta (kWh)','withheld'],['Panas ke pengering (kWh)','served'],['Panas tidak termanfaatkan di pengering (kWh)','unusedKWh'],['Panas masih tersimpan (kWh)','remaining'],['Panas ditolak (kWh)','rejected'],['Rugi penyimpanan (kWh)','loss'],['Rugi penyaluran pengering (kWh)','lossKWh'],['Penguapan + pemanasan udara (kWh)','usefulKWh'],['Energi ideal-minimum untuk target* (kWh)','minGrossKWh'],['Kadar air akhir (kg/kg)','finalX',4],['Gradien maksimum (kg/kg)','maxGradient',4],['Target model',null],['|Residu total| (kWh)','totalResidual','exp']];
 $('compare').replaceChildren(...vals.map(([label,k,precision])=>{let tr=document.createElement('tr');for(const val of [label,...[a,b].map(v=>!k?(v.targetReached?'Tercapai':'Belum tercapai'):v[k]===null?'Tidak terdefinisi':precision==='exp'?Math.abs(v[k]).toExponential(2):num(v[k],precision||3))]){let td=document.createElement('td');td.textContent=val;tr.append(td)}return tr}));
 redraw();
}
async function run(){const btn=$('run');btn.disabled=true;$('status').textContent='Mengintegrasikan model…';await new Promise(r=>setTimeout(r,30));try{const days=+$('days').value,mode=$('mode').value,moisture={dryMass:+$('mass').value,RHin:+$('rh').value/100,eta:+$('eff').value/100};let schedule=V.schedule({days,pulse:$('preset').value==='zero'?0:1.5});if($('preset').value==='aligned')schedule=V.aligned(schedule);const a=V.solve(schedule,mode,'fixed',{},moisture,true),b=V.solve(schedule,mode,'feedback',{},moisture,true);render(a,b,days);$('status').textContent='Selesai · '+num(a.steps+b.steps,0)+' langkah kedua kebijakan';}catch(e){$('status').textContent='Perhitungan gagal: '+e.message;console.error(e)}finally{btn.disabled=false}}
$('controls').addEventListener('submit',e=>{e.preventDefault();run()});$('reset').addEventListener('click',()=>{$('preset').value='reference';$('mode').value='single';for(const [id,[v,u]] of Object.entries(fields)){$(id).value=v;$(id+'-out').textContent=v+u}run()});
new ResizeObserver(redraw).observe($('water-chart'));run();
fetch('summary.json').then(r=>{if(!r.ok)throw Error('summary');return r.json()}).then(s=>{
 $('research-count').textContent=num(s.totalRuns,0)+' simulasi skenario; '+s.regressionChecks+' pemeriksaan kesesuaian historis.';
 const p=s.historicalCompare.single;$('research-pairs').textContent='Pada 78 profil, umpan balik bed tunggal: '+p.waterAhead+' lebih banyak air keluar, '+p.waterTie+' setara, '+p.waterBehind+' lebih sedikit (toleransi 10⁻⁶ kg).';
 $('research-horizon').textContent='Uji durasi 2–6 hari: '+s.horizonSuccesses+' dari '+s.horizonRuns+' skenario mencapai target model.';
 $('research-regression').textContent='Selisih regresi maksimum: '+s.maxFixedV8Regression.toExponential(2)+' dalam satuan masing-masing besaran.';
}).catch(()=>{$('research-count').textContent='Ringkasan tidak tersedia; gunakan paket reproduksi.'});
