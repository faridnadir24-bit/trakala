(function(){
'use strict';
const L=window.TERAKALA_LAB,Links=window.TERAKALA_LINK,$=id=>document.getElementById(id),q=(s,el=document)=>el.querySelector(s),qa=(s,el=document)=>[...el.querySelectorAll(s)];
const format=(v,n=3)=>Number.isFinite(v)?v.toLocaleString('id-ID',{minimumFractionDigits:n,maximumFractionDigits:n}):'—';
const sci=v=>Number.isFinite(v)?v.toExponential(2):'—';
const theme=getComputedStyle(document.documentElement),color=name=>theme.getPropertyValue('--data-'+name).trim();
const colors={free:color('free'),guard:color('guard'),core:color('heat'),surface:color('free'),source:color('free'),demand:color('demand'),heat:color('heat'),stored:color('stored'),loss:color('loss'),latent:color('guard'),sensible:color('heat'),unused:color('unused'),target:color('target'),axis:color('axis'),grid:color('grid')};
const pages={beranda:'Beranda',demo:'Demo juri',simulasi:'Simulasi',perbandingan:'Perbandingan',sensitivitas:'Sensitivitas',rancangan:'Rancangan',evidensi:'Evidensi'};
const numFields=['rh','eta','k','g','pulse','hot','shift','demand'];
let referenceResult=null,pendingRun=null,result=null,comparison=null,sense=null,chartType='mean',page='beranda',busy=false,revision=0,compareRevision=-1,senseRevision=-1,senseFactor='',timer=null,dirtyForm=false,toastTimer=null,autoTimer=null,hoverHour=null,previewCache={};
const clocks={trace:{slider:'hour',button:'trace-play',timer:null},flow:{slider:'flow-hour',button:'flow-play',timer:null}};
const chartCanvas=$('trace-chart'),chartTip=$('trace-tooltip');

function set(id,v){const n=$(id);if(n)n.textContent=v}
function el(tag,cls,txt){let x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x}
function replace(id,...nodes){$(id).replaceChildren(...nodes)}
function describe(c){return `${L.labels[c.strategy]} · RH ${format(c.rh,0)}% · k ${format(c.k,2)} jam⁻¹ · η ${format(c.eta,0)}% · G ${format(c.g,2)} · pulsa ${format(c.pulse,1)} kWh · ${format(c.hot,0)} °C · geser ${format(c.shift,0)} jam · kebutuhan ×${format(c.demand,2)}`}
function formConfig(){const c={strategy:$('strategy').value};for(const id of numFields)c[id]=Number($(id).value);return L.check(c)}
function paintSlider(s){if(!s)return;const lo=Number(s.min)||0,hi=Number(s.max)||100,v=Number(s.value);const p=hi>lo?((v-lo)/(hi-lo))*100:0;s.style.setProperty('--pct',Math.max(0,Math.min(100,p))+'%')}
function syncSliders(){for(const id of numFields){const s=q(`[data-slider-for="${id}"]`);if(s&&$(id).value!==''){s.value=$(id).value;paintSlider(s)}}paintSlider($('hour'));paintSlider($('flow-hour'))}
function fillForm(c){for(const [k,v] of Object.entries(c))$(k).value=String(v);$('preset').value=L.findPreset(c);syncSliders()}
function status(message,error=false){set('form-status',message);$('form-status').classList.toggle('error',error)}
function scenarioState(value){
  $('pending-note').hidden=value!=='dirty';
  $('pin-result').disabled=value!=='active';
  const label=$('scenario-state');label.className='state-label'+(value==='dirty'?' dirty':value==='busy'?' busy':'');
  label.textContent=value==='dirty'?'Belum dihitung':value==='busy'?'Menghitung…':'Skenario aktif';
}
function queueAutoRun(delay=150){
  clearTimeout(autoTimer);
  autoTimer=setTimeout(()=>{
    if(!$('scenario-form').checkValidity())return;
    try{scheduleRun(formConfig())}catch{}
  },delay);
}
function dirty(allowAuto=false){
  dirtyForm=true;syncSliders();
  try{$('preset').value=L.findPreset(formConfig())}catch{}
  scenarioState('dirty');
  status('Parameter berubah. Klik Hitung simulasi untuk memperbarui hasil.');
  if(allowAuto||($('auto-run')&&$('auto-run').checked))queueAutoRun(150);
}
function controls(open,focus=false){
  const form=$('scenario-form'),b=$('toggle-controls');
  form.classList.toggle('open',open);
  b.setAttribute('aria-expanded',String(open));
  b.textContent=open?'Tutup parameter':'Ubah parameter';
  if(open&&focus){
    form.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
    $('preset').focus({preventScroll:true});
  }
}
function editParameters(){
  if(matchMedia('(max-width:900px)').matches){controls(true,true);return}
  $('scenario-form').scrollIntoView({block:'start'});
  $('preset').focus({preventScroll:true});
}
$('adjust-parameters').addEventListener('click',editParameters);
$('resume-edit').addEventListener('click',editParameters);

function toast(msg){const t=$('toast');clearTimeout(toastTimer);t.textContent=msg;t.hidden=false;toastTimer=setTimeout(()=>{t.hidden=true},3800)}
function stopClock(name){const c=clocks[name];if(c.timer!==null){clearInterval(c.timer);c.timer=null}const b=$(c.button);b.setAttribute('aria-pressed','false');b.textContent='Putar'}
function renderClock(name){paintSlider($(clocks[name].slider));if(name==='flow')renderFlow();else{drawTrace();renderTraceReadouts()}}
function setClock(name,value){const c=clocks[name];$(c.slider).value=String(Math.max(0,Math.min(48,Math.round(value*2)/2)));renderClock(name)}
function stepClock(name,step){stopClock(name);setClock(name,Number($(clocks[name].slider).value)+step)}
function playClock(name){
  const c=clocks[name];if(c.timer!==null){stopClock(name);return}
  if(Number($(c.slider).value)>=48)setClock(name,0);
  const b=$(c.button);b.textContent='Jeda';b.setAttribute('aria-pressed','true');
  c.timer=setInterval(()=>{const value=Number($(c.slider).value);if(value>=48){stopClock(name);return}setClock(name,value+.5);if(value+.5>=48)stopClock(name)},230);
}

function renderFlow(){
  if(!result)return;
  const h=Number($('flow-hour').value),t=nearest(result.heat.trace,h,'hour'),g=tracePoint(result.guard,h);
  if(!t||!g)return;
  const delivery=t.directKW+t.storeKW,source=t.sourceKW>1e-8,charge=t.action.startsWith('charge'),release=t.storeKW>1e-8,direct=t.directKW>1e-8;
  set('flow-hour-label',format(h,1));
  set('flow-source',format(t.sourceKW));
  set('flow-stored',format(t.storedKWh));
  set('flow-delivery',format(delivery));
  set('flow-direct',format(t.directKW));
  set('flow-direct-route',format(t.directKW)+' kW');
  set('flow-release',format(t.storeKW));
  set('flow-demand',format(t.demandKW));
  set('flow-gradient',format(g.gradient));
  set('flow-scenario',describe(result.config));

  for(const [id,active] of [['node-source',source],['node-storage',charge||release],['node-dryer',delivery>1e-8],['arrow-source',charge],['arrow-storage',release],['flow-bypass',direct]]){
    const node=$(id);if(node)node.classList.toggle('active',active);
  }

  // Update SVG ceramic cartridge fill bar proportionally to peak stored energy in this run
  const bedRect=$('bed-level-rect');
  if(bedRect){
    const maxStored=Math.max(0.5,...result.heat.trace.map(v=>v.storedKWh));
    const ratio=Math.max(0,Math.min(1,t.storedKWh/maxStored));
    const hPx=ratio*44;
    bedRect.setAttribute('y',String(176-hPx));
    bedRect.setAttribute('height',String(hPx));
  }

  const code=t.action.split(' ')[1],zone={A:'bed A',B:'bed B',P:'bed paralel',S:'bed tunggal'}[code]||'media';
  const act=direct&&release?'Saluran langsung dan pelepasan':direct?'Saluran langsung':charge?'Pengisian '+zone:release?'Pelepasan '+zone:'Tidak ada pengisian atau pelepasan aktif';
  set('flow-action',act);
  set('flow-explain',t.unmetKW>1e-8?'Kebutuhan tidak terpenuhi '+format(t.unmetKW)+' kW pada sampel ini.':'Sampel yang ditampilkan adalah hasil komputasi.');
}

function showPage(id,focus=true){
  if(id==='simulator')id='simulasi';
  if(!pages[id])id='beranda';
  if(id!=='simulasi'){stopClock('trace');hideTooltip()}
  if(id!=='rancangan')stopClock('flow');
  page=id;
  for(const k of Object.keys(pages))$('page-'+k).hidden=k!==id;
  qa('.nav a').forEach(a=>{if(a.dataset.page===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  if(id==='demo')$('header-demo').setAttribute('aria-current','page');else $('header-demo').removeAttribute('aria-current');
  set('breadcrumb','Laboratorium / '+pages[id]);
  document.title='TERAKALA — '+pages[id];
  if(focus){window.scrollTo({top:0,behavior:'instant'});$('main').focus({preventScroll:true})}
  if(result){
    if(id==='simulasi')requestAnimationFrame(()=>drawTrace());
    if(id==='perbandingan')ensureComparison();
    if(id==='sensitivitas')ensureSensitivity();
    if(id==='rancangan')renderFlow();
  }
  document.dispatchEvent(new CustomEvent('terakala:page',{detail:id}));
}
function navigate(id){if(location.hash.slice(1)===id)showPage(id);else location.hash=id}
function busyState(value){busy=value;for(const id of ['run-model','reset-model','run-sensitivity','share-scenario'])$(id).disabled=value}
function scheduleRun(c,after){
  clearTimeout(autoTimer);
  if(busy){pendingRun={c,after};return}
  busyState(true);scenarioState('busy');status('Menghitung model V7 dan V8…');stopClock('trace');stopClock('flow');
  requestAnimationFrame(()=>setTimeout(()=>{
    try{
      applyResult(L.simulate(c,true));dirtyForm=false;scenarioState('active');
      status('Simulasi selesai. Neraca massa dan energi diperiksa.');
      if(page==='simulasi'&&!pendingRun&&location.hash.includes('?'))history.replaceState(null,'',Links.encode(result.config));
      if(after)after();
    }catch(err){
      dirtyForm=true;scenarioState('dirty');status(err.message,true);toast(err.message);
    }finally{
      busyState(false);
      if(pendingRun){const next=pendingRun;pendingRun=null;fillForm(next.c);scheduleRun(next.c,next.after)}
    }
  },0));
}
function applyResult(r){
  result=r;revision++;comparison=null;sense=null;compareRevision=-1;senseRevision=-1;
  renderResult();
  if(page==='perbandingan')ensureComparison();
  if(page==='sensitivitas')ensureSensitivity();
  document.dispatchEvent(new CustomEvent('terakala:result',{detail:r}));
}
function barLine(label,value,scale,kind,unit=''){
  const row=el('div','bar-line'),name=el('span','',label),track=el('div','bar-track'),fill=el('span','bar-fill '+kind);
  fill.style.width=(Math.min(1,Math.max(0,value/scale))*100)+'%';
  track.append(fill);row.append(name,track,el('span','bar-value',format(value,3)+(unit?' '+unit:'')));
  return row;
}
function keyItem(label,color,dash=false){
  const s=el('span'),i=el('i');i.style.setProperty('--key-color',color);
  if(dash)i.classList.add('legend-dashed');else i.style.background=color;
  s.append(i,document.createTextNode(label));return s;
}
function row(cells){
  const tr=el('tr');
  cells.forEach((value,i)=>{
    const td=i===0?el('th'):el('td');
    if(i===0)td.scope='row';
    if(value instanceof Node)td.append(value);else td.textContent=value;
    tr.append(td);
  });
  return tr;
}
function renderResult(){
  const {config:c,heat:h,free:f,guard:g}=result;
  set('active-strategy',L.labels[c.strategy]);
  set('active-scenario',describe(c).split(' · ').slice(1).join(' · '));
  set('metric-free',format(f.evaporated));set('metric-guard',format(g.evaporated));set('metric-g',format(g.maxGradient));set('metric-heat',format(h.served));
  const tag=$('target-status');tag.textContent=g.targetReached?'Target model tercapai':'Belum mencapai target';tag.className='tag '+(g.targetReached?'success':'');
  replace('target-bars',barLine('Tanpa pembatas',f.evaporated,4,'free'),barLine('Dengan pembatas',g.evaporated,4,'guard'));
  const diff=f.evaporated-g.evaporated;
  set('result-note',g.targetReached?'Target penguapan model tercapai pada mode dengan pembatas. Ini tidak membuktikan produk nyata sudah kering.':`Pembatas mengurangi penguapan sebesar ${format(Math.max(0,diff))} kg pada skenario ini; masih kurang ${format(Math.max(0,4-g.evaporated))} kg dari target. Batas G merupakan asumsi model, bukan ambang retak.`);
  const ok=L.passed(result),b=$('balance-status');b.className='tag '+(ok?'success':'error');b.textContent=ok?'Neraca konsisten':'Periksa residu';
  const erows=[['Panas bus (kWh)','heatBusKWh'],['Air keluar (kg)','evaporated'],['Air akhir (kg)','waterFinal'],['Kadar air akhir (kg/kg)','finalX'],['Puncak G (kg/kg)','maxGradient'],['Jam G melampaui batas','gradientHours'],['Durasi terbatasi (jam)','limitedHours'],['Entalpi penguapan (kWh)','latentKWh'],['Pemanasan udara (kWh)','sensibleKWh'],['Rugi asumsi (kWh)','lossKWh'],['Panas tidak terpakai (kWh)','unusedKWh']];
  replace('result-table',...erows.map(([lab,k])=>row([lab,format(f[k]),format(g[k])])));
  const r=L.residuals(result);
  set('residual',`Residu penyimpanan: ${sci(r.storageEnergy)} kWh\nResidu kebutuhan bus: ${sci(r.demand)} kWh\nResidu massa tanpa/dengan G: ${sci(r.freeMass)} / ${sci(r.guardMass)} kg\nResidu energi tanpa/dengan G: ${sci(r.freeEnergy)} / ${sci(r.guardEnergy)} kWh\nToleransi pemeriksaan web: 1e-8. Ini bukan validasi empiris.`);
  set('target-percentage',format(g.evaporated/4*100,1)+'%');
  renderEnergy();renderTraceReadouts();renderFlow();
  if(page==='simulasi')requestAnimationFrame(drawTrace);
}
function renderEnergy(){
  const container=$('energy-flow');container.replaceChildren();
  for(const r of [result.free,result.guard]){
    const parts=[['Penguapan',r.latentKWh,colors.latent],['Pemanasan udara',r.sensibleKWh,colors.sensible],['Rugi asumsi',r.lossKWh,colors.loss],['Tidak terpakai',r.unusedKWh,colors.unused]];
    const header=el('div','energy-label');header.append(el('span','',r.mode==='free'?'Tanpa pembatas':'Dengan pembatas'),el('b','',format(r.heatBusKWh)+' kWh'));
    const stack=el('div','energy-stack');stack.setAttribute('role','img');stack.setAttribute('aria-label',parts.map(([label,kWh])=>label+' '+format(kWh)+' kWh').join('; '));
    const den=r.heatBusKWh||1;
    for(const [label,value,col] of parts){const s=el('span');s.style.width=(Math.max(0,value)/den*100)+'%';s.style.background=col;s.title=label+': '+format(value)+' kWh';stack.append(s)}
    const list=el('div','energy-key');for(const [label,value,col] of parts)list.append(keyItem(label+' '+format(value)+' kWh',col));
    container.append(header,stack,list);
  }
}
function nearest(trace,h,key='h'){if(!trace.length)return null;let lo=0,hi=trace.length-1;while(lo<hi){const mid=Math.floor((lo+hi)/2);if(trace[mid][key]<h)lo=mid+1;else hi=mid}if(lo>0&&Math.abs(trace[lo-1][key]-h)<Math.abs(trace[lo][key]-h))lo--;return trace[lo]}
function tracePoint(r,h){if(h===0)return {h:0,mean:r.params.x0,core:r.params.x0,surface:r.params.x0,gradient:0,evaporated:0};return nearest(r.trace,h)}
function renderTraceReadouts(){
  if(!result)return;
  const h=Number($('hour').value),g=tracePoint(result.guard,h),f=tracePoint(result.free,h),t=nearest(result.heat.trace,h,'hour');
  set('hour-label',format(h,1)+' jam');
  let list;
  if(chartType==='heat')list=[['Pasokan (kW)',t.sourceKW],['Kebutuhan (kW)',t.demandKW],['Tersalur (kW)',t.directKW+t.storeKW]];
  else if(chartType==='compartments')list=[['Inti (kg/kg)',g.core],['Permukaan (kg/kg)',g.surface],['G (kg/kg)',g.gradient]];
  else if(chartType==='gradient')list=[['Tanpa G',f.gradient],['Dengan G',g.gradient],['Batas asumsi',result.config.g]];
  else list=[['Tanpa pembatas',f.mean],['Dengan pembatas',g.mean],['Target (kg/kg)',result.guard.params.xTarget]];
  replace('trace-readouts',...list.map(([s,v],i)=>{
    const kinds=chartType==='heat'?['free','demand','heat']:chartType==='compartments'?['heat','free','target']:['free','guard','target'];
    const d=el('div','readout readout-'+kinds[i]);d.append(el('span','',s),el('strong','',format(v,3)));return d;
  }));
}
function chartData(){
  const r=result,f=r.free,g=r.guard;
  const points=(o,k,initial)=>[[0,initial],...o.trace.map(v=>[v.h,v[k]])];
  if(chartType==='gradient')return {unit:'kg/kg',max:Math.max(.075,r.config.g,...f.trace.map(v=>v.gradient))*1.1,target:r.config.g,lines:[{label:'Tanpa pembatas',c:colors.free,points:points(f,'gradient',0),dash:[5,3]},{label:'Dengan pembatas',c:colors.guard,points:points(g,'gradient',0)}],note:'G adalah beda kadar air inti–permukaan. Garis putus-putus horizontal: batas asumsi, bukan ambang retak.'};
  if(chartType==='compartments')return {unit:'kg/kg',max:.28,target:g.params.xTarget,lines:[{label:'Inti (dengan G)',c:colors.core,points:points(g,'core',g.params.x0)},{label:'Permukaan (dengan G)',c:colors.surface,points:points(g,'surface',g.params.x0),dash:[5,3]}],note:'Kurva inti dan permukaan adalah dua kompartemen numerik mode dengan pembatas.'};
  if(chartType==='heat')return {unit:'kW',max:Math.max(.5,...r.heat.trace.map(v=>Math.max(v.sourceKW,v.demandKW,v.directKW+v.storeKW)))*1.12,target:null,lines:[{label:'Pasokan tersedia',c:colors.source,points:r.heat.trace.map(t=>[t.hour,t.sourceKW])},{label:'Kebutuhan bus',c:colors.demand,points:r.heat.trace.map(t=>[t.hour,t.demandKW]),dash:[5,3]},{label:'Panas tersalur',c:colors.heat,points:r.heat.trace.map(t=>[t.hour,t.directKW+t.storeKW])}],note:'Sampel daya V7 setiap sekitar lima menit. Kebutuhan bus merupakan profil hipotetis, bukan kebutuhan pengering hasil pengukuran.'};
  return {unit:'kg/kg',max:.28,target:g.params.xTarget,lines:[{label:'Tanpa pembatas',c:colors.free,points:points(f,'mean',f.params.x0),dash:[5,3]},{label:'Dengan pembatas',c:colors.guard,points:points(g,'mean',g.params.x0)}],note:'Kadar air rata-rata basis kering. Garis horizontal putus-putus menunjukkan target model 0,05 kg/kg.'};
}
function hideTooltip(){if(chartTip)chartTip.hidden=true;if(hoverHour!==null){hoverHour=null;if(page==='simulasi')drawTrace()}}
function drawTrace(){
  if(!result||page!=='simulasi')return;
  const c=chartCanvas,rect=c.getBoundingClientRect();if(rect.width<10)return;
  const w=rect.width,h=rect.height,d=Math.min(window.devicePixelRatio||1,2);
  c.width=Math.floor(w*d);c.height=Math.floor(h*d);
  const g=c.getContext('2d');if(!g)return;g.setTransform(d,0,0,d,0,0);
  const data=chartData(),left=49,right=14,top=30,bottom=36,pw=w-left-right,ph=h-top-bottom,px=v=>left+v/48*pw,py=v=>top+(1-v/data.max)*ph;
  g.font='700 11px Manrope,system-ui,sans-serif';g.lineWidth=1;g.fillStyle=colors.axis;g.textAlign='left';g.fillText(data.unit,left,15);
  g.font='11px Manrope,system-ui,sans-serif';
  for(let i=0;i<=4;i++){const v=data.max*i/4,y=py(v);g.strokeStyle=colors.grid;g.beginPath();g.moveTo(left,y);g.lineTo(w-right,y);g.stroke();g.fillStyle=colors.axis;g.textAlign='right';g.fillText(format(v,data.unit==='kW'?1:2),left-8,y+4)}
  const ticks=w<420?12:8;g.textAlign='center';g.fillStyle=colors.axis;for(let t=0;t<=48;t+=ticks)g.fillText(t,px(t),h-16);g.fillText('Waktu (jam)',left+pw/2,h-2);
  if(data.target!==null){const ty=py(data.target);g.strokeStyle=colors.target;g.lineWidth=1.1;g.setLineDash([4,4]);g.beginPath();g.moveTo(left,ty);g.lineTo(w-right,ty);g.stroke();g.setLineDash([]);g.fillStyle=colors.target;g.textAlign='right';g.font='700 10px Manrope,system-ui,sans-serif';g.fillText((chartType==='gradient'?'Batas ':'Target ')+format(data.target,2),w-right-2,Math.max(top+11,ty-5))}
  g.lineJoin='round';g.lineCap='round';
  // Subtle area gradient under primary solid curve
  const primary=data.lines.find(l=>!l.dash?.length)||data.lines[0];
  if(primary&&primary.points.length>1){
    const grad=g.createLinearGradient(0,top,0,h-bottom);
    grad.addColorStop(0,primary.c+'22');grad.addColorStop(1,primary.c+'02');
    g.fillStyle=grad;g.beginPath();
    primary.points.forEach(([x,y],i)=>{if(i)g.lineTo(px(x),py(y));else g.moveTo(px(x),py(y))});
    g.lineTo(px(primary.points[primary.points.length-1][0]),h-bottom);
    g.lineTo(px(primary.points[0][0]),h-bottom);g.closePath();g.fill();
  }
  for(const line of data.lines){g.strokeStyle=line.c;g.lineWidth=line.dash?.length?2.0:2.5;g.setLineDash(line.dash||[]);g.beginPath();line.points.forEach(([x,y],i)=>{if(i)g.lineTo(px(x),py(y));else g.moveTo(px(x),py(y))});g.stroke();g.setLineDash([])}
  // Pinned inspection marker
  const hour=Number($('hour').value);
  g.strokeStyle=colors.target;g.lineWidth=1.1;g.setLineDash([3,3]);g.beginPath();g.moveTo(px(hour),top);g.lineTo(px(hour),h-bottom);g.stroke();g.setLineDash([]);
  for(const line of data.lines){
    const point=line.points.reduce((a,b)=>Math.abs(a[0]-hour)<=Math.abs(b[0]-hour)?a:b);
    g.beginPath();g.arc(px(point[0]),py(point[1]),4.2,0,Math.PI*2);g.fillStyle=line.c;g.fill();g.strokeStyle='#ffffff';g.lineWidth=1.6;g.stroke();
  }
  // Hover crosshair & dynamic tooltip
  if(hoverHour!==null&&chartTip){
    const hx=px(hoverHour);
    g.strokeStyle='rgba(23,45,56,0.35)';g.lineWidth=1;g.beginPath();g.moveTo(hx,top);g.lineTo(hx,h-bottom);g.stroke();
    chartTip.replaceChildren(el('strong','','Jam '+format(hoverHour,1)));
    for(const line of data.lines){
      const pt=line.points.reduce((a,b)=>Math.abs(a[0]-hoverHour)<=Math.abs(b[0]-hoverHour)?a:b);
      g.beginPath();g.arc(px(pt[0]),py(pt[1]),5.5,0,Math.PI*2);g.fillStyle=line.c;g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();
      const rDiv=el('div','tt-row'),lbl=el('span','tt-label'),dot=el('span','tt-dot');
      dot.style.background=line.c;lbl.append(dot,document.createTextNode(line.label.replace(' (dengan G)','')));
      rDiv.append(lbl,el('span','',format(pt[1],3)));chartTip.append(rDiv);
    }
    const tipX=hx>w*0.58?Math.max(8,hx-176):Math.min(w-176,hx+14);
    chartTip.style.left=tipX+'px';chartTip.style.top='18px';chartTip.hidden=false;
  }
  const legend=data.lines.map(l=>keyItem(l.label,l.c,Boolean(l.dash?.length)));
  if(data.target!==null)legend.push(keyItem(chartType==='gradient'?'Batas asumsi':'Target model',colors.target,true));
  replace('chart-legend',...legend);set('chart-caption',data.note);
}

chartCanvas.addEventListener('pointermove',e=>{
  if(!result||page!=='simulasi')return;
  const rect=chartCanvas.getBoundingClientRect();if(rect.width<=63)return;
  const hr=(e.clientX-rect.left-49)/(rect.width-63)*48;
  if(hr<0||hr>48){hideTooltip();return}
  hoverHour=Math.round(hr*2)/2;drawTrace();
});
chartCanvas.addEventListener('pointerleave',hideTooltip);
chartCanvas.addEventListener('click',e=>{
  const rect=chartCanvas.getBoundingClientRect();if(rect.width<=63)return;
  stopClock('trace');setClock('trace',(e.clientX-rect.left-49)/(rect.width-63)*48);
});

function comparePair(label,entries,scale,dec=3){
  const item=el('div','compare-item'),title=el('span','compare-name',label),pair=el('div','compare-pair');
  for(const x of entries){
    const line=el('div','compare-bar'),track=el('div','bar-track'),fill=el('span','bar-fill '+x.kind);
    fill.style.width=(Math.min(1,Math.max(0,x.value/scale))*100)+'%';
    track.append(fill);line.append(track,el('b','bar-value',format(x.value,dec)));pair.append(line);
  }
  item.append(title,pair);return item;
}
function ensureComparison(){
  if(!result)return;
  if(comparison&&compareRevision===revision){renderComparison();return}
  set('comparison-scenario',describe(result.config));set('comparison-insight','Menghitung lima strategi…');
  $('comparison-bars').replaceChildren();$('comparison-table').replaceChildren();
  const rev=revision;
  setTimeout(()=>{if(rev!==revision)return;try{comparison=L.compare(result.config);compareRevision=revision;renderComparison()}catch(e){set('comparison-insight','Gagal: '+e.message)}},0);
}
function renderComparison(){
  if(!comparison)return;
  set('comparison-scenario',describe(result.config));
  const metric=$('compare-metric').value;
  const spec={
    evaporated:{title:'Air keluar (kg)',k:'evaporated',dual:true,cap:4,n:3},
    gradient:{title:'Gradien puncak (kg/kg)',k:'maxGradient',dual:true,cap:result.config.g,n:3},
    heat:{title:'Panas sampai ke bus (kWh)',k:'served',dual:false,cap:0,n:3},
    coverage:{title:'Pemenuhan kebutuhan bus (%)',k:'coverage',dual:false,cap:100,n:1}
  }[metric];
  let vals=comparison.map(r=>spec.dual?[{kind:'free',value:r.free[spec.k]},{kind:'guard',value:r.guard[spec.k]}]:[{kind:'heat',value:r.heat[spec.k]*(metric==='coverage'?100:1)}]);
  const max=Math.max(spec.cap,1e-9,...vals.flat().map(v=>v.value));
  set('compare-title',spec.title);
  replace('compare-legend',...(spec.dual?[keyItem('Tanpa pembatas',colors.free),keyItem('Dengan pembatas',colors.guard)]:[keyItem('Alokasi V7',colors.heat)]));
  replace('comparison-bars',...comparison.map((r,i)=>comparePair(L.labels[r.config.strategy],vals[i],max,spec.n)));
  const scored=comparison.map((r,i)=>({r,value:spec.dual?vals[i][1].value:vals[i][0].value}));
  const best=metric==='gradient'?Math.min(...scored.map(x=>x.value)):Math.max(...scored.map(x=>x.value));
  let winners=scored.filter(x=>Math.abs(x.value-best)<1e-6).map(x=>L.labels[x.r.config.strategy]);
  const qualifier=metric==='gradient'?'G terkecil':metric==='evaporated'?'Penguapan terbesar dengan pembatas':'Nilai terbesar';
  set('comparison-insight',`${qualifier}: ${winners.join(', ')} (${format(best,spec.n)}). Ini berlaku hanya pada asumsi skenario aktif dan bukan rekomendasi operasi maupun bukti algoritma unggul secara universal.`);
  replace('comparison-table',...comparison.map(r=>{
    const b=el('button','tablebutton','Buka');b.type='button';b.setAttribute('aria-label','Buka strategi '+L.labels[r.config.strategy]);
    b.addEventListener('click',()=>{fillForm(r.config);navigate('simulasi');scheduleRun(r.config)});
    const tr=row([L.labels[r.config.strategy],format(r.heat.served),format(r.heat.coverage*100,1),format(r.free.evaporated),format(r.guard.evaporated),format(r.free.maxGradient),format(r.guard.maxGradient),format(r.guard.unusedKWh),b]);
    if(r.config.strategy===result.config.strategy)tr.classList.add('active-row');
    return tr;
  }));
}
function ensureSensitivity(force=false){
  if(!result)return;
  const factor=$('sensitivity-factor').value;set('sensitivity-scenario',describe(result.config));
  if(!force&&sense&&senseRevision===revision&&senseFactor===factor){renderSensitivity();return}
  set('sensitivity-insight','Menghitung perubahan satu faktor…');$('sensitivity-bars').replaceChildren();$('sensitivity-table').replaceChildren();
  const rev=revision;
  setTimeout(()=>{if(rev!==revision||factor!==$('sensitivity-factor').value)return;try{sense=L.sensitivity(result.config,factor);senseRevision=rev;senseFactor=factor;renderSensitivity()}catch(e){set('sensitivity-insight','Gagal: '+e.message)}},0);
}
function renderSensitivity(){
  if(!sense)return;
  const factor=senseFactor,spec=L.factors[factor],digits=factor==='rh'||factor==='eta'?0:2,scale=Math.max(4,...sense.map(x=>Math.max(x.free.evaporated,x.guard.evaporated)));
  set('sensitivity-header',spec.label);
  replace('sensitivity-bars',...sense.map(r=>comparePair(format(r.value,digits)+(Math.abs(r.value-result.config[factor])<1e-10?' (aktif)':''),[{kind:'free',value:r.free.evaporated},{kind:'guard',value:r.guard.evaporated}],scale)));
  replace('sensitivity-table',...sense.map(r=>row([format(r.value,digits),format(r.free.evaporated),format(r.guard.evaporated),format(r.free.maxGradient),format(r.guard.maxGradient),format(r.guard.unusedKWh)])));
  const low=Math.min(...sense.map(x=>x.guard.evaporated)),high=Math.max(...sense.map(x=>x.guard.evaporated));
  set('sensitivity-insight',`Pada nilai ${spec.label} yang diuji, air keluar dengan pembatas berada pada rentang ${format(low)}–${format(high)} kg. Ini adalah rentang skenario deterministik, bukan interval kepercayaan.`);
}
function saveCSV(name,rows){
  try{
    const blob=new Blob(['\uFEFF',L.csv(rows)],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.style.display='none';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('CSV disiapkan: '+name);
  }catch(e){status(e.message,true);toast('Gagal menyiapkan CSV: '+e.message)}
}

// Form, sliders & controls wiring
$('scenario-form').addEventListener('submit',e=>{
  e.preventDefault();if(!$('scenario-form').reportValidity())return;
  try{
    scheduleRun(formConfig(),()=>{
      if(window.matchMedia('(max-width:900px)').matches){
        controls(false);$('active-strategy').tabIndex=-1;$('active-strategy').focus({preventScroll:true});
        $('result-overview').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
        toast('Hasil simulasi diperbarui.');
      }
    });
  }catch(err){status(err.message,true)}
});
for(const k of ['strategy',...numFields])$(k).addEventListener('input',()=>dirty(false));
qa('[data-slider-for]').forEach(slider=>{
  slider.addEventListener('input',()=>{
    const target=$(slider.dataset.sliderFor);
    if(target){target.value=slider.value;dirty(true)}
  });
});
$('preset').addEventListener('change',()=>{
  if($('preset').value==='custom')return;
  const c=L.fromPreset($('preset').value,$('strategy').value);fillForm(c);scheduleRun(c);
});
$('reset-model').addEventListener('click',()=>{fillForm(L.reference);scheduleRun(L.reference)});
$('toggle-controls').addEventListener('click',()=>{controls(!$('scenario-form').classList.contains('open'),true)});
$('scenario-form').addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true;controls(true)},true);

// Home previews & interactive 3-RH mini comparison cards
let previewResult;
function getPreview(preset){
  if(preset==='reference'&&referenceResult)return referenceResult;
  if(!previewCache[preset])previewCache[preset]=L.simulate(L.fromPreset(preset),false);
  return previewCache[preset];
}
function renderHomeRhBars(activePreset){
  const strip=$('home-rh-bars');if(!strip)return;
  const items=[['dry','RH 55%','Lebih kering'],['reference','RH 75%','Acuan'],['humid','RH 90%','Lebih lembap']];
  strip.replaceChildren(...items.map(([id,title,sub])=>{
    const r=getPreview(id);
    const btn=el('button','rh-mini-card');btn.type='button';btn.setAttribute('aria-pressed',String(id===activePreset));
    const head=el('div','rh-mini-head');head.append(el('strong','',title),el('span','',sub));
    const bars=el('div','rh-mini-bars');
    for(const [kind,val] of [['free',r.free.evaporated],['guard',r.guard.evaporated]]){
      const rowEl=el('div','rh-mini-row'),track=el('div','rh-mini-track'),fill=el('span','rh-mini-fill '+kind);
      fill.style.width=(Math.min(1,Math.max(0,val/4))*100)+'%';
      track.append(fill);rowEl.append(track,el('span','',format(val,2)+' kg'));bars.append(rowEl);
    }
    btn.append(head,bars);
    btn.addEventListener('click',()=>showPreview(id));
    return btn;
  }));
}
function showPreview(preset){
  const next=getPreview(preset),reach=100*next.guard.evaporated/4;
  set('home-preset',L.presets[preset].title);
  set('home-heat',format(next.heat.served));
  set('home-free',format(next.free.evaporated));
  set('home-guard',format(next.guard.evaporated));
  set('home-target',format(reach,1)+'%');
  q('.gauge').style.setProperty('--reach',Math.max(0,Math.min(100,reach))+'%');
  qa('[data-preview]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.preview===preset)));
  set('open-preview','Lihat hasil RH '+next.config.rh+'%');
  renderHomeRhBars(preset);
  previewResult=next;
}
qa('[data-preview]').forEach(b=>b.addEventListener('click',()=>{
  try{showPreview(b.dataset.preview)}catch(e){toast('Pratinjau gagal dimuat. '+e.message)}
}));
function openPreview(){if(!previewResult)return;controls(false);window.TERAKALA_UI.openScenario(previewResult.config)}
$('open-reference').addEventListener('click',openPreview);
$('open-preview').addEventListener('click',openPreview);

qa('[data-chart]').forEach(b=>{b.addEventListener('click',()=>{
  chartType=b.dataset.chart;
  qa('[data-chart]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b))});
  drawTrace();renderTraceReadouts();
})});
$('hour').addEventListener('input',()=>{stopClock('trace');paintSlider($('hour'));drawTrace();renderTraceReadouts()});
$('flow-hour').addEventListener('input',()=>{stopClock('flow');paintSlider($('flow-hour'));renderFlow()});
$('trace-play').addEventListener('click',()=>playClock('trace'));
$('flow-play').addEventListener('click',()=>playClock('flow'));
$('trace-back').addEventListener('click',()=>stepClock('trace',-1));
$('trace-forward').addEventListener('click',()=>stepClock('trace',1));
$('flow-back').addEventListener('click',()=>stepClock('flow',-1));
$('flow-forward').addEventListener('click',()=>stepClock('flow',1));
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopClock('trace');stopClock('flow')}});

window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(drawTrace,80)});
$('compare-metric').addEventListener('change',()=>{if(comparison)renderComparison();else ensureComparison()});
$('sensitivity-factor').addEventListener('change',()=>ensureSensitivity(true));
$('run-sensitivity').addEventListener('click',()=>ensureSensitivity(true));
$('export-summary').addEventListener('click',()=>{if(result)saveCSV('TERAKALA_ringkasan.csv',[L.flat(result)])});
$('export-trace').addEventListener('click',()=>{if(result)saveCSV('TERAKALA_jejak_pengeringan.csv',L.traceRows(result))});
$('export-comparison').addEventListener('click',()=>{if(comparison&&compareRevision===revision)saveCSV('TERAKALA_perbandingan.csv',comparison.map(L.flat));else ensureComparison()});
$('export-sensitivity').addEventListener('click',()=>{if(sense&&senseRevision===revision&&senseFactor===$('sensitivity-factor').value)saveCSV('TERAKALA_sensitivitas.csv',sense.map(r=>({factor:senseFactor,value:r.value,...L.flat(r)})));else ensureSensitivity()});

function routeFromHash(focus=true){
  const id=location.hash.slice(1);if(id==='main'){$('main').focus({preventScroll:true});return}
  const route=Links.parse(location.hash);showPage(route.page,focus);
  if(route.error){
    history.replaceState(null,'','#simulasi');fillForm(L.reference);
    scheduleRun(L.reference,()=>{status('Tautan tidak valid. Menampilkan skenario acuan.',true);toast('Tautan tidak valid. Skenario acuan digunakan.')});
  }else if(route.config){fillForm(route.config);scheduleRun(route.config)}
}
window.addEventListener('hashchange',()=>routeFromHash(true));
window.TERAKALA_UI=Object.freeze({
  getResult:()=>result,
  getReference:()=>referenceResult,
  getPage:()=>page,
  openScenario(config){const hash=Links.encode(config);if(location.hash===hash)routeFromHash(true);else location.hash=hash},
  describe,toast
});
q('.skip').addEventListener('click',e=>{e.preventDefault();$('main').focus({preventScroll:true});$('main').scrollIntoView({behavior:'instant',block:'start'})});

try{
  const r=L.simulate(L.reference,true);referenceResult=r;
  showPreview('reference');fillForm(L.reference);applyResult(r);routeFromHash(false);
  if(!busy)status('Skenario acuan berhasil dihitung.');
}catch(e){status('Gagal memuat model: '+e.message,true);console.error(e)}
})();
