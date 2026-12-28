/* Guided demo, baseline comparison, KPI deltas, scenario bookmarks & share links. */
(function(){
 'use strict';
 const L=window.TERAKALA_LAB,UI=window.TERAKALA_UI,Links=window.TERAKALA_LINK;
 const theme=getComputedStyle(document.documentElement),color=name=>theme.getPropertyValue('--data-'+name).trim();
 if(!UI)return;
 const $=id=>document.getElementById(id),qa=(selector,root=document)=>Array.from(root.querySelectorAll(selector)),set=(id,value)=>{const el=$(id);if(el)el.textContent=value};
 const fmt=(v,n=3)=>Number.isFinite(v)?v.toLocaleString('id-ID',{minimumFractionDigits:n,maximumFractionDigits:n}):'—';
 const element=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};

 let step=0,demoConfig={...L.reference},demoResult=null,demoRevision=0,rankRevision=-1,rankPending=-1,resizeTimer=null,calculationPending=false,demoHoverHour=null,autoPlaying=false,autoTimer=null;
 const demoStage=$('page-demo'),canvas=$('demo-heat-chart'),demoTip=$('demo-heat-tooltip');
 const autoBtn=$('demo-auto-toggle'),autoLabel=$('demo-auto-label'),autoIcon=$('demo-auto-icon'),autoInterval=$('demo-auto-interval'),autoLoop=$('demo-auto-loop');
 const playPath='M4 2.5v11l9-5.5L4 2.5Z',pausePath='M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z';

 function clearAutoClasses(){qa('[data-demo-step]').forEach(b=>{b.classList.remove('auto-running');b.style.removeProperty('--demo-dur')})}
 function stopDemoAuto(silent=true){
   autoPlaying=false;clearTimeout(autoTimer);autoTimer=null;clearAutoClasses();
   if(autoBtn){autoBtn.setAttribute('aria-pressed','false');autoLabel.textContent='Putar otomatis'}
   if(autoIcon){const p=autoIcon.querySelector('path');if(p)p.setAttribute('d',playPath)}
   if(!silent)UI.toast('Putar otomatis dijeda.');
 }
 function scheduleDemoTick(){
   clearTimeout(autoTimer);clearAutoClasses();
   if(!autoPlaying||UI.getPage()!=='demo')return;
   const sec=Number(autoInterval?.value)||8;
   const activeBtn=qa('[data-demo-step]')[step];
   if(activeBtn){activeBtn.style.setProperty('--demo-dur',sec+'s');void activeBtn.offsetWidth;activeBtn.classList.add('auto-running')}
   autoTimer=setTimeout(()=>{
     if(!autoPlaying||UI.getPage()!=='demo')return;
     if(step<2)setStep(step+1,false);
     else if(autoLoop&&autoLoop.checked)setStep(0,false);
     else{stopDemoAuto(true);UI.toast('Demonstrasi selesai.');return}
     scheduleDemoTick();
   },sec*1000);
 }
 function startDemoAuto(){
   if(UI.getPage()!=='demo')return;
   autoPlaying=true;
   if(autoBtn){autoBtn.setAttribute('aria-pressed','true');autoLabel.textContent='Jeda'}
   if(autoIcon){const p=autoIcon.querySelector('path');if(p)p.setAttribute('d',pausePath)}
   scheduleDemoTick();
 }
 if(autoBtn)autoBtn.addEventListener('click',()=>{if(autoPlaying)stopDemoAuto(true);else startDemoAuto()});
 if(autoInterval)autoInterval.addEventListener('change',()=>{if(autoPlaying)scheduleDemoTick()});

 // Live Stage 01 animation: moving chart playhead + pulsing kiln & cartridge visuals
 let liveHour=4.2,livePlaying=true,liveRaf=null,liveLast=0,focusSeries=null,maxDemoStored=1.5;
 const simToggle=$('demo-sim-toggle'),scrub=$('demo-hour-scrub'),cardKiln=$('demo-card-kiln'),cardBed=$('demo-card-bed');
 const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

 function sampleTrace(trace,h){
   if(!trace||!trace.length)return null;
   let best=trace[0],min=Math.abs(trace[0].hour-h);
   for(let i=1;i<trace.length;i++){const d=Math.abs(trace[i].hour-h);if(d<min){min=d;best=trace[i]}}
   return best;
 }
 function updateLiveVisuals(pt,hour){
   if(!pt)return;
   const src=pt.sourceKW,dem=pt.demandKW,del=pt.directKW+pt.storeKW,sto=pt.storedKWh;
   set('demo-live-source',fmt(src,2)+' kW');
   set('demo-live-demand',fmt(dem,2)+' kW');
   set('demo-live-heat',fmt(del,2)+' kW');
   set('demo-kiln-badge',fmt(src,2)+' kW');
   set('demo-bed-badge',fmt(sto,2)+' kWh');
   set('demo-scrub-readout','Jam '+fmt(hour,1)+' / 48');
   if(scrub&&document.activeElement!==scrub){scrub.value=String(hour);const p=(hour/48)*100;scrub.style.setProperty('--pct',Math.max(0,Math.min(100,p))+'%')}
   const glow=$('demo-kiln-glow');if(glow)glow.style.opacity=src>0.01?String(Math.min(1,0.35+src/2.2)):'0';
   const fill=$('demo-charge-fill');if(fill)fill.style.width=Math.max(0,Math.min(100,sto/maxDemoStored*100))+'%';
   const isCharge=pt.action&&pt.action.startsWith('charge');
   const isRelease=pt.storeKW>1e-5;
   const isDirect=pt.directKW>1e-5;
   if(cardKiln)cardKiln.classList.toggle('is-hot',src>0.01);
   if(cardBed)cardBed.classList.toggle('is-charged',sto>0.05||isRelease);
   set('demo-kiln-state',src>0.01?'Aktif mengirim panas':'Menunggu pulsa');
   set('demo-bed-state',isCharge?'Sedang mengisi panas':isRelease?'Melepas panas ke bus':sto>0.05?'Menyimpan panas':'Kosong');
   const cond=$('demo-conduit');
   if(cond){
     cond.classList.toggle('charging',isCharge||isDirect);
     cond.classList.toggle('releasing',!isCharge&&!isDirect&&isRelease);
     set('demo-conduit-label',isCharge?'Isi':isDirect?'Langsung':isRelease?'Lepas':'Siaga');
   }
   const phase=isCharge?'Mengisi media keramik':isDirect&&isRelease?'Saluran langsung & pelepasan':isDirect?'Penyaluran langsung':isRelease?'Melepas panas tersimpan':'Fase siaga';
   set('demo-phase-caption','Jam '+fmt(hour,1)+' · '+phase);
 }
 function syncSimBtn(){
   if(!simToggle)return;
   simToggle.setAttribute('aria-pressed',String(livePlaying));
   simToggle.textContent=livePlaying?'Jeda grafik':'Putar grafik';
 }
 function stopLiveChart(){livePlaying=false;if(liveRaf){cancelAnimationFrame(liveRaf);liveRaf=null}syncSimBtn()}
 function tickLive(ts){
   if(!livePlaying||UI.getPage()!=='demo'||step!==0){liveRaf=null;return}
   if(!liveLast)liveLast=ts;
   const dt=Math.min(0.1,(ts-liveLast)/1000);liveLast=ts;
   liveHour=(liveHour+dt*4.2)%48;
   drawDemoHeat();
   liveRaf=requestAnimationFrame(tickLive);
 }
 function startLiveChart(){
   if(reducedMotion()){liveHour=14;drawDemoHeat();return}
   livePlaying=true;liveLast=0;syncSimBtn();
   if(!liveRaf)liveRaf=requestAnimationFrame(tickLive);
 }
 if(simToggle)simToggle.addEventListener('click',()=>{if(livePlaying)stopLiveChart();else startLiveChart()});
 if(scrub)scrub.addEventListener('input',()=>{
   stopLiveChart();liveHour=Number(scrub.value);
   scrub.style.setProperty('--pct',(liveHour/48*100)+'%');
   drawDemoHeat();
 });
 function toggleFocusSeries(key){
   focusSeries=focusSeries===key?null:key;
   qa('[data-demo-focus]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.demoFocus===focusSeries)));
   if(cardKiln)cardKiln.classList.toggle('is-selected',focusSeries==='source');
   if(cardBed)cardBed.classList.toggle('is-selected',focusSeries==='heat');
   drawDemoHeat();
 }
 qa('[data-demo-focus]').forEach(b=>b.addEventListener('click',()=>toggleFocusSeries(b.dataset.demoFocus)));
 if(cardKiln){
   cardKiln.addEventListener('click',()=>toggleFocusSeries('source'));
   cardKiln.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleFocusSeries('source')}});
 }
 if(cardBed){
   cardBed.addEventListener('click',()=>toggleFocusSeries('heat'));
   cardBed.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleFocusSeries('heat')}});
 }

 function hideDemoTip(){if(demoTip)demoTip.hidden=true;if(demoHoverHour!==null){demoHoverHour=null;drawDemoHeat()}}
 function drawDemoHeat(){
   if(UI.getPage()!=='demo'||step!==0)return;
   const r=UI.getReference(),rect=canvas.getBoundingClientRect();if(!r||rect.width<20||rect.height<20)return;
   const w=rect.width,h=rect.height,dpr=Math.min(2,window.devicePixelRatio||1);
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   const g=canvas.getContext('2d');if(!g)return;g.scale(dpr,dpr);
   const trace=r.heat.trace;
   maxDemoStored=Math.max(0.5,...trace.map(t=>t.storedKWh));
   const max=Math.max(.1,...trace.map(t=>Math.max(t.sourceKW,t.demandKW,t.directKW+t.storeKW)))*1.08;
   const pad={l:47,r:14,t:28,b:38},pw=w-pad.l-pad.r,ph=h-pad.t-pad.b,x=t=>pad.l+t/48*pw,y=v=>pad.t+(1-v/max)*ph;
   g.font='700 11px Manrope,system-ui,sans-serif';g.fillStyle=color('axis');g.fillText('kW',pad.l,14);
   g.font='11px Manrope,system-ui,sans-serif';
   for(let i=0;i<=4;i++){let val=max*i/4,yy=y(val);g.strokeStyle=color('grid');g.lineWidth=1;g.beginPath();g.moveTo(pad.l,yy);g.lineTo(w-pad.r,yy);g.stroke();g.textAlign='right';g.fillText(fmt(val,1),pad.l-7,yy+4)}
   g.textAlign='center';const inc=w<480?12:8;for(let t=0;t<=48;t+=inc){g.fillText(t,x(t),h-16)}g.fillText('Waktu (jam)',pad.l+pw/2,h-2);

   const activeHour=demoHoverHour!==null?demoHoverHour:liveHour;
   const lines=[
     {id:'source',label:'Pasokan',key:t=>t.sourceKW,c:color('free'),dash:[],fill:'18'},
     {id:'demand',label:'Kebutuhan',key:t=>t.demandKW,c:color('demand'),dash:[5,3],fill:''},
     {id:'heat',label:'Tersalur',key:t=>t.directKW+t.storeKW,c:color('heat'),dash:[],fill:'28'}
   ];
   g.lineJoin='round';g.lineCap='round';
   // Draw full subtle background ghost lines so judges see total shape
   lines.forEach(({id,key,c,dash})=>{
     g.save();g.globalAlpha=focusSeries&&focusSeries!==id?0.08:0.22;
     g.strokeStyle=c;g.lineWidth=1.5;g.setLineDash(dash);g.beginPath();
     trace.forEach((t,i)=>i?g.lineTo(x(t.hour),y(key(t))):g.moveTo(x(t.hour),y(key(t))));
     g.stroke();g.restore();
   });
   // Draw bright revealed lines up to activeHour
   const sub=trace.filter(t=>t.hour<=activeHour+0.08);
   lines.forEach(({id,key,c,dash,fill})=>{
     const dimmed=focusSeries&&focusSeries!==id;
     g.save();g.globalAlpha=dimmed?0.2:1;
     if(fill&&sub.length>1){g.fillStyle=c+fill;g.beginPath();g.moveTo(x(sub[0].hour),h-pad.b);sub.forEach(t=>g.lineTo(x(t.hour),y(key(t))));g.lineTo(x(sub[sub.length-1].hour),h-pad.b);g.closePath();g.fill()}
     if(sub.length>1){g.strokeStyle=c;g.lineWidth=focusSeries===id?3.2:(dash.length?2.1:2.6);g.setLineDash(dash);g.beginPath();sub.forEach((t,i)=>i?g.lineTo(x(t.hour),y(key(t))):g.moveTo(x(t.hour),y(key(t))));g.stroke()}
     g.restore();
   });
   // Moving playhead & glowing sample dots
   const pt=sampleTrace(trace,activeHour);
   if(pt){
     const hx=x(pt.hour);
     g.strokeStyle='rgba(27,27,25,0.45)';g.lineWidth=1.2;g.setLineDash([3,3]);g.beginPath();g.moveTo(hx,pad.t);g.lineTo(hx,h-pad.b);g.stroke();g.setLineDash([]);
     lines.forEach(({id,key,c})=>{
       if(focusSeries&&focusSeries!==id)return;
       const yy=y(key(pt));
       g.beginPath();g.arc(hx,yy,7,0,Math.PI*2);g.fillStyle=c+'28';g.fill();
       g.beginPath();g.arc(hx,yy,4.4,0,Math.PI*2);g.fillStyle=c;g.fill();g.strokeStyle='#fff';g.lineWidth=1.8;g.stroke();
     });
     updateLiveVisuals(pt,pt.hour);
     if(demoHoverHour!==null&&demoTip){
       demoTip.replaceChildren(element('strong','','Jam '+fmt(pt.hour,1)));
       lines.forEach(({label,key,c})=>{
         const rDiv=element('div','tt-row'),lbl=element('span','tt-label'),dot=element('span','tt-dot');
         dot.style.background=c;lbl.append(dot,document.createTextNode(label));
         rDiv.append(lbl,element('span','',fmt(key(pt),3)+' kW'));demoTip.append(rDiv);
       });
       demoTip.style.left=(hx>w*0.58?Math.max(8,hx-176):Math.min(w-176,hx+14))+'px';
       demoTip.style.top='18px';demoTip.hidden=false;
     }
   }
 }
 canvas.addEventListener('pointermove',e=>{
   const rect=canvas.getBoundingClientRect();if(rect.width<=61)return;
   const hr=(e.clientX-rect.left-47)/(rect.width-61)*48;
   if(hr<0||hr>48){hideDemoTip();return}
   demoHoverHour=Math.round(hr*2)/2;drawDemoHeat();
 });
 canvas.addEventListener('pointerleave',hideDemoTip);
 canvas.addEventListener('click',e=>{
   const rect=canvas.getBoundingClientRect();if(rect.width<=61)return;
   const hr=Math.max(0,Math.min(48,(e.clientX-rect.left-47)/(rect.width-61)*48));
   stopLiveChart();liveHour=Math.round(hr*2)/2;drawDemoHeat();
 });

 function renderDemoInputs(){
   $('demo-rh').value=String(demoConfig.rh);
   qa('[data-demo-g]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.demoG)===demoConfig.g)));
 }
 function renderDemoResult(r){
   const f=r.free,g=r.guard,frac=g.evaporated/4*100;
   set('demo-water-free',fmt(f.evaporated)+' kg');set('demo-water-guard',fmt(g.evaporated)+' kg');
   $('demo-water-free-bar').style.width=Math.max(0,Math.min(100,f.evaporated/4*100))+'%';
   $('demo-water-guard-bar').style.width=Math.max(0,Math.min(100,frac))+'%';
   set('demo-coverage',fmt(frac,1)+'% dari target');set('demo-g-free',fmt(f.maxGradient));set('demo-g-guard',fmt(g.maxGradient));set('demo-g-cap',fmt(r.config.g));
   const loss=Math.max(0,f.evaporated-g.evaporated);
   set('demo-interpretation','Pada skenario ini pembatas mengurangi penguapan sebesar '+fmt(loss)+' kg. '+(g.targetReached?'Target numerik tercapai.':'Masih kurang '+fmt(Math.max(0,4-g.evaporated))+' kg dari target numerik.')+' Ini tidak membuktikan kondisi retak produk.');
   set('demo-run-status',L.passed(r)?'Hasil diperbarui · neraca konsisten':'Periksa residu model');
   $('demo-stage-1').setAttribute('aria-busy','false');
 }
 function calculateDemo(){
   const rev=++demoRevision,c={...demoConfig};demoResult=null;rankRevision=-1;rankPending=-1;calculationPending=true;
   $('demo-stage-1').setAttribute('aria-busy','true');set('demo-run-status','Menghitung skenario…');$('demo-next').disabled=true;
   setTimeout(()=>{if(rev!==demoRevision)return;try{demoResult=L.simulate(c,false);renderDemoResult(demoResult)}catch(e){demoResult=null;set('demo-run-status','Gagal: '+e.message);$('demo-stage-1').setAttribute('aria-busy','false')}finally{calculationPending=false;$('demo-next').disabled=false;if(step===2&&!$('demo-stage-2').hidden)calculateRank()}},0);
 }
 function calculateRank(){
   if(rankRevision===demoRevision||rankPending===demoRevision)return;
   const rev=demoRevision,c={...demoConfig};rankPending=rev;
   set('demo-rank-config','RH '+fmt(c.rh,0)+'% · G '+fmt(c.g,2)+' kg/kg · parameter lain tetap pada acuan');
   set('demo-rank-note','Menghitung lima strategi…');$('demo-rank-list').replaceChildren();$('demo-stage-2').setAttribute('aria-busy','true');
   setTimeout(()=>{if(rev!==demoRevision)return;
     try{
       const rows=L.compare(c).sort((a,b)=>b.guard.evaporated-a.guard.evaporated);
       const max=Math.max(...rows.map(x=>x.guard.evaporated)),winners=rows.filter(x=>Math.abs(x.guard.evaporated-max)<1e-6).map(x=>L.labels[x.config.strategy]);
       for(const r of rows){
         const row=element('div','demo-rank-row'),label=element('div','demo-rank-label'),name=element('strong','',L.labels[r.config.strategy]);
         row.setAttribute('role','listitem');if(r.config.strategy==='adaptive')name.classList.add('adaptive-name');label.append(name);
         if(r.config.strategy==='adaptive')label.append(element('small','','Strategi acuan'));
         const bar=element('div','demo-rank-track'),fill=element('span','demo-rank-fill');fill.style.width=Math.min(100,Math.max(0,r.guard.evaporated/4*100))+'%';bar.append(fill);
         const value=element('strong','demo-rank-value',fmt(r.guard.evaporated));
         const b=element('button','btn subtle','Buka');b.type='button';b.setAttribute('aria-label','Buka '+L.labels[r.config.strategy]+' di simulator');b.addEventListener('click',()=>UI.openScenario(r.config));
         if(Math.abs(r.guard.evaporated-max)<1e-6)row.classList.add('highest');
         row.append(label,bar,value,b);$('demo-rank-list').append(row);
       }
       set('demo-rank-note','Penguapan terbesar pada asumsi ini: '+winners.join(', ')+' ('+fmt(max)+' kg). Perbandingan ini tidak menyatakan superioritas umum atau kualitas keramik yang telah teruji.');
       rankRevision=rev;
     }catch(e){set('demo-rank-note','Perbandingan gagal: '+e.message)}finally{rankPending=-1;$('demo-stage-2').setAttribute('aria-busy','false')}
   },0);
 }
 function setStep(n,scroll=false){
   step=Math.min(2,Math.max(0,n));hideDemoTip();
   for(let i=0;i<3;i++)$('demo-stage-'+i).hidden=i!==step;
   qa('[data-demo-step]').forEach((b,i)=>{if(i===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
   $('demo-prev').disabled=step===0;$('demo-next').disabled=calculationPending;
   set('demo-next',step===2?'Buka simulator':'Lanjut');set('demo-step-status','Tahap '+(step+1)+' dari 3');
   if(step===0){const r=UI.getReference();if(r){set('demo-source-total',fmt(r.heat.source));set('demo-heat-total',fmt(r.heat.served));requestAnimationFrame(drawDemoHeat);if(!reducedMotion()&&UI.getPage()==='demo')startLiveChart()}}
   else{stopLiveChart()}
   if(step===1){renderDemoInputs();if(demoResult)renderDemoResult(demoResult);else if(!calculationPending)calculateDemo()}
   if(step===2)calculateRank();
   if(scroll){const top=demoStage.querySelector('.demo-steps');top.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});const heading=$('demo-stage-'+step).querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}}
 }
 qa('[data-demo-step]').forEach(b=>b.addEventListener('click',()=>{stopDemoAuto(true);setStep(Number(b.dataset.demoStep),true)}));
 $('demo-prev').addEventListener('click',()=>{stopDemoAuto(true);setStep(step-1,true)});
 $('demo-next').addEventListener('click',()=>{stopDemoAuto(true);step===2?UI.openScenario(demoConfig):setStep(step+1,true)});
 $('demo-rh').addEventListener('change',()=>{stopDemoAuto(true);demoConfig=L.check({...demoConfig,rh:Number($('demo-rh').value)});renderDemoInputs();calculateDemo()});
 qa('[data-demo-g]').forEach(b=>b.addEventListener('click',()=>{stopDemoAuto(true);demoConfig=L.check({...demoConfig,g:Number(b.dataset.demoG)});renderDemoInputs();calculateDemo()}));
 $('demo-reset').addEventListener('click',()=>{stopDemoAuto(true);demoConfig={...L.reference};renderDemoInputs();calculateDemo()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopDemoAuto(true);stopLiveChart()}});
 document.addEventListener('keydown',e=>{
   if(UI.getPage()!=='demo')return;
   const tag=e.target?.tagName;
   if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA'||tag==='BUTTON'||tag==='A')return;
   if(e.code==='Space'){e.preventDefault();if(autoPlaying)stopDemoAuto(true);else startDemoAuto()}
   else if(e.key==='ArrowRight'&&step<2){stopDemoAuto(true);setStep(step+1,false)}
   else if(e.key==='ArrowLeft'&&step>0){stopDemoAuto(true);setStep(step-1,false)}
 });
 window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(drawDemoHeat,80)});

 // Baseline comparison + inline KPI delta badges
 let pinned=null;
 function updateDeltaPill(id,active,base,label,invertGood=false){
   const pill=$(id);if(!pill)return;
   const d=active-base;
   if(Math.abs(d)<0.0005){pill.hidden=true;return}
   pill.hidden=false;
   pill.textContent=(d>0?'+':'−')+fmt(Math.abs(d))+' vs '+label;
   const isGood=invertGood?d<0:d>0;
   pill.className='kpi-delta '+(isGood?'up':'down');
 }
 function snapshot(r){
   return {
     config:{...r.config},
     heat:{served:r.heat.served},
     free:{evaporated:r.free.evaporated},
     guard:{evaporated:r.guard.evaporated,maxGradient:r.guard.maxGradient,unusedKWh:r.guard.unusedKWh}
   };
 }
 function renderBaseline(r){
   const ref=pinned||UI.getReference();if(!r||!ref)return;
   const label=pinned?'Awal':'Acuan';
   const changed=Object.keys(L.reference).filter(k=>ref.config[k]!==r.config[k]);
   const names={strategy:'Strategi',rh:'RH',k:'Relaksasi',g:'Batas gradien',hot:'Suhu',eta:'Efisiensi',pulse:'Energi pulsa',shift:'Geser pulsa',demand:'Skala kebutuhan'};
   const units={rh:'%',k:' jam⁻¹',g:' kg/kg',hot:' °C',eta:'%',pulse:' kWh',shift:' jam',demand:'×'};
   const displayValue=(key,c)=>key==='strategy'?L.labels[c.strategy]:c[key].toLocaleString('id-ID')+units[key];
   const diffSummary=changed.map(k=>names[k]+' dari '+displayValue(k,ref.config)+' menjadi '+displayValue(k,r.config));
   set('compare-column',label);
   set('compare-help',pinned?'Kolom Awal menyimpan hasil pilihanmu sampai halaman dimuat ulang. Tautan hanya memuat hasil aktif.':'Gunakan acuan penelitian atau simpan hasil aktif sebagai pembanding.');
   set('pin-result',pinned?'Ganti pembanding':'Jadikan pembanding');
   $('clear-pinned').hidden=!pinned;
   set('baseline-ref-config',label+' · '+UI.describe(ref.config));
   set('baseline-active-config','Aktif · '+UI.describe(r.config));
   set('pin-message',changed.length?diffSummary.join('. ')+'.':'Kedua skenario identik. Ubah parameter untuk melihat selisih.');
   const specs=[['Panas bus (kWh)',x=>x.heat.served],['Air keluar dengan G (kg)',x=>x.guard.evaporated],['Puncak G dibatasi (kg/kg)',x=>x.guard.maxGradient],['Panas tak terpakai (kWh)',x=>x.guard.unusedKWh]];
   $('baseline-body').replaceChildren(...specs.map(([name,get])=>{
     const baseline=get(ref),active=get(r),d=active-baseline,tr=element('tr'),th=element('th','',name);th.scope='row';
     tr.append(th,element('td','',fmt(baseline)),element('td','baseline-current',fmt(active)));
     tr.append(element('td','delta',Math.abs(d)<.0005?'0,000':(d>0?'+':'−')+fmt(Math.abs(d))));
     return tr;
   }));
   // Inline KPI delta badges (compare against pinned or reference)
   const freeBase=ref.free?ref.free.evaporated:UI.getReference().free.evaporated;
   updateDeltaPill('delta-free',r.free.evaporated,freeBase,ref.free?label:'Acuan');
   updateDeltaPill('delta-guard',r.guard.evaporated,ref.guard.evaporated,label);
   updateDeltaPill('delta-g',r.guard.maxGradient,ref.guard.maxGradient,label,true);
   updateDeltaPill('delta-heat',r.heat.served,ref.heat.served,label);
 }
 function showComparison(){$('result-baseline').scrollIntoView({block:'start',behavior:'instant'})}
 $('pin-result').addEventListener('click',()=>{
   const current=UI.getResult();if(!current)return;
   pinned=snapshot(current);renderBaseline(current);showComparison();UI.toast('Hasil aktif disimpan sebagai pembanding.');
 });
 $('clear-pinned').addEventListener('click',()=>{
   pinned=null;renderBaseline(UI.getResult());$('pin-result').focus({preventScroll:true});showComparison();UI.toast('Pembanding kembali ke acuan penelitian.');
 });

 // Saved Scenarios (localStorage bookmarks, max 8)
 const STORE_KEY='terakala_saved_scenarios_v1',MAX_BOOKMARKS=8;
 function loadBookmarks(){
   try{
     const raw=localStorage.getItem(STORE_KEY);if(!raw)return [];
     const arr=JSON.parse(raw);if(!Array.isArray(arr))return [];
     return arr.filter(x=>x&&typeof x.name==='string'&&x.config).slice(0,MAX_BOOKMARKS);
   }catch{return []}
 }
 function saveBookmarks(list){try{localStorage.setItem(STORE_KEY,JSON.stringify(list))}catch{}}
 function renderBookmarks(){
   const ul=$('bookmark-list'),count=$('bookmark-count');if(!ul)return;
   const list=loadBookmarks();
   if(count)count.textContent=list.length+' / '+MAX_BOOKMARKS;
   if(!list.length){
     const li=element('li','bookmark-empty','Belum ada skenario tersimpan. Simpan konfigurasi favoritmu untuk dibuka ulang kapan saja.');
     ul.replaceChildren(li);return;
   }
   ul.replaceChildren(...list.map((item,idx)=>{
     const li=element('li','bookmark-item'),meta=element('div','bookmark-meta');
     meta.append(element('strong','',item.name),element('span','',L.labels[item.config.strategy]+' · RH '+item.config.rh+'% · G '+fmt(item.config.g,2)+' · air '+fmt(item.guardKg)+' kg'));
     const btns=element('div','bookmark-btns');
     const loadBtn=element('button','btn subtle','Muat');loadBtn.type='button';
     loadBtn.addEventListener('click',()=>{try{UI.openScenario(L.check(item.config));UI.toast('Skenario dimuat: '+item.name)}catch(e){UI.toast('Gagal memuat: '+e.message)}});
     const pinBtn=element('button','btn outline','Bandingkan');pinBtn.type='button';
     pinBtn.addEventListener('click',()=>{try{const sim=L.simulate(L.check(item.config),false);pinned=snapshot(sim);renderBaseline(UI.getResult());UI.toast('Pembanding disetel: '+item.name)}catch(e){UI.toast('Gagal membandingkan: '+e.message)}});
     const delBtn=element('button','btn outline','Hapus');delBtn.type='button';delBtn.setAttribute('aria-label','Hapus skenario '+item.name);
     delBtn.addEventListener('click',()=>{const next=loadBookmarks();next.splice(idx,1);saveBookmarks(next);renderBookmarks();UI.toast('Skenario dihapus.')});
     btns.append(loadBtn,pinBtn,delBtn);li.append(meta,btns);return li;
   }));
 }
 const saveBm=$('save-bookmark'),bmInput=$('bookmark-name');
 if(saveBm&&bmInput){
   saveBm.addEventListener('click',()=>{
     const current=UI.getResult();if(!current)return;
     const list=loadBookmarks();
     if(list.length>=MAX_BOOKMARKS){UI.toast('Maksimal '+MAX_BOOKMARKS+' skenario tersimpan. Hapus salah satu dulu.');return}
     const name=bmInput.value.trim()||(L.labels[current.config.strategy]+' RH '+current.config.rh+'% G '+fmt(current.config.g,2));
     list.unshift({name,config:{...current.config},guardKg:current.guard.evaporated});
     saveBookmarks(list);bmInput.value='';renderBookmarks();UI.toast('Tersimpan: '+name);
   });
 }

 // Share dialog
 const share=$('share-dialog'),shareUrl=$('share-url'),openShare=$('share-scenario');
 openShare.addEventListener('click',()=>{
   const r=UI.getResult();if(!r)return;
   const url=new URL(location.href);url.hash=Links.encode(r.config);shareUrl.value=url.href;
   set('share-status',url.protocol==='file:'?'Tautan ini masih lokal; gunakan domain Vercel agar dapat dibuka pengunjung lain.':'');
   if(!share.open)share.showModal();shareUrl.focus();shareUrl.select();
 });
 $('share-close').addEventListener('click',()=>share.close());
 share.addEventListener('close',()=>openShare.focus());
 $('share-copy').addEventListener('click',async()=>{
   const val=shareUrl.value;try{if(!navigator.clipboard||!navigator.clipboard.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(val);set('share-status','Tautan disalin.')}
   catch(e){shareUrl.focus();shareUrl.select();set('share-status','Tautan dipilih. Salin manual menggunakan Ctrl+C atau tekan lama pada HP.')}
 });

 document.addEventListener('terakala:page',e=>{if(e.detail==='demo')setStep(step);else{stopDemoAuto(true);stopLiveChart();hideDemoTip()}if(e.detail!=='simulasi'&&share.open)share.close()});
 document.addEventListener('terakala:result',e=>renderBaseline(e.detail));
 renderBaseline(UI.getResult());renderDemoInputs();renderBookmarks();if(UI.getPage()==='demo')setStep(0);
})();
