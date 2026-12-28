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

 // Live Stage 01 telemetry engine: progressive reveal chart (NO spoilers ahead!),
 // 3-station animated loop, speed/window controls, anomaly surge test & real event log.
 let liveHour=4.2,livePlaying=true,liveRaf=null,liveLast=0,focusSeries=null,maxDemoStored=1.5;
 let liveSpeed=2,liveWindow=48,surgeActive=false,liveSimCache=null,demoEvents=[],logFilter='all',lastLogKey='';
 const simToggle=$('demo-sim-toggle'),scrub=$('demo-hour-scrub'),cardKiln=$('demo-card-kiln'),cardBed=$('demo-card-bed'),cardDryer=$('demo-card-dryer');
 const surgeBtn=$('demo-surge-btn'),restartBtn=$('demo-restart-btn'),logList=$('demo-log-list');
 const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const RING_C=219.91;

 function getLiveSim(){
   if(liveSimCache)return liveSimCache;
   const cfg=surgeActive?L.check({...L.reference,rh:90,g:0.04,pulse:2.4}):L.reference;
   liveSimCache=surgeActive?L.simulate(cfg,true):UI.getReference();
   if(!liveSimCache)return null;
   buildDemoEvents(liveSimCache);
   return liveSimCache;
 }
 function buildDemoEvents(sim){
   const ev=[];let prevSrc=false,prevCharge=false,prevRel=false,prevCap=false;
   const ht=sim.heat.trace,dt=sim.guard.trace;
   ev.push({hour:0,cat:'kendali',tag:surgeActive?'UJI ANOMALI':'MULAI',msg:surgeActive?'Lonjakan diaktifkan: RH 90%, G maks 0,04 kg/kg, pulsa 2,4 kWh.':'Simulasi acuan dimulai (RH 75%, G maks 0,06 kg/kg).'});
   for(const t of ht){
     const onSrc=t.sourceKW>0.01,onCharge=t.action.startsWith('charge'),onRel=t.storeKW>0.01;
     if(onSrc&&!prevSrc)ev.push({hour:t.hour,cat:'pasokan',tag:'PASOKAN',msg:`Pulsa panas tungku aktif (${fmt(t.sourceKW,2)} kW).`});
     if(onCharge&&!prevCharge)ev.push({hour:t.hour,cat:'kartrid',tag:'KARTRID',msg:`Kartrid mulai menyimpan panas (${fmt(t.storedKWh,2)} kWh).`});
     if(onRel&&!prevRel)ev.push({hour:t.hour,cat:'kartrid',tag:'PELEPASAN',msg:`Kartrid melepas panas ke pengering (${fmt(t.storeKW,2)} kW).`});
     prevSrc=onSrc;prevCharge=onCharge;prevRel=onRel;
   }
   for(const d of dt){
     const hitCap=d.gradient>=sim.config.g-0.0005;
     if(hitCap&&!prevCap)ev.push({hour:d.h,cat:surgeActive?'anomali':'kendali',tag:'PEMBATAS G',msg:`Gradien menyentuh batas ${fmt(sim.config.g,2)} kg/kg — laju dibatasi.`});
     prevCap=hitCap;
   }
   demoEvents=ev.sort((a,b)=>a.hour-b.hour);
   lastLogKey='';
 }
 function renderEventLog(hour){
   if(!logList)return;
   const filtered=demoEvents.filter(e=>e.hour<=hour+0.05&&(logFilter==='all'||e.cat===logFilter||(logFilter==='kendali'&&e.cat==='anomali')));
   const key=filtered.length+'|'+logFilter+'|'+(surgeActive?'1':'0');
   if(key===lastLogKey)return;
   lastLogKey=key;
   if(!filtered.length){logList.replaceChildren(element('li','demo-log-empty','Belum ada peristiwa pada kategori ini.'));return}
   logList.replaceChildren(...filtered.slice(-10).reverse().map(e=>{
     const li=element('li','demo-log-item cat-'+e.cat);
     const tag=element('div','demo-log-tag');
     tag.append(element('span','demo-log-time','J'+fmt(e.hour,1)),document.createTextNode('· '+e.tag));
     li.append(tag,element('div','demo-log-msg',e.msg));
     return li;
   }));
 }
 function sampleTrace(trace,h){
   if(!trace||!trace.length)return null;
   let best=trace[0],min=Math.abs(trace[0].hour-h);
   for(let i=1;i<trace.length;i++){const d=Math.abs(trace[i].hour-h);if(d<min){min=d;best=trace[i]}}
   return best;
 }
 function sampleDryer(trace,h){
   if(!trace||!trace.length||h<=0.01)return {evaporated:0,gradient:0};
   let best=trace[0],min=Math.abs(trace[0].h-h);
   for(let i=1;i<trace.length;i++){const d=Math.abs(trace[i].h-h);if(d<min){min=d;best=trace[i]}}
   return best;
 }
 function updateLiveVisuals(sim,pt,hour){
   if(!pt||!sim)return;
   const src=pt.sourceKW,dem=pt.demandKW,del=pt.directKW+pt.storeKW,sto=pt.storedKWh;
   const dp=sampleDryer(sim.guard.trace,hour);
   set('demo-source-total',fmt(sim.heat.source));
   set('demo-heat-total',fmt(sim.heat.served));
   set('demo-active-mode',surgeActive?'Anomali · RH 90%':'Acuan · RH 75%');
   set('demo-active-sub',surgeActive?'G 0,04 kg/kg · Pulsa 2,4 kWh':'G 0,06 kg/kg · Pulsa 1,5 kWh');
   set('demo-live-source',fmt(src,2)+' kW');
   set('demo-live-demand',fmt(dem,2)+' kW');
   set('demo-live-heat',fmt(del,2)+' kW');
   set('demo-kiln-badge',fmt(src,2)+' kW');
   set('demo-bed-badge',fmt(sto,2)+' kWh');
   set('demo-clock-chip','JAM '+fmt(hour,1).padStart(4,'0')+' / 48,0');
   set('demo-scrub-readout','Jam '+fmt(hour,1)+' / 48');
   set('demo-window-end',liveWindow+' jam');
   if(scrub&&document.activeElement!==scrub){scrub.value=String(hour);scrub.style.setProperty('--pct',Math.max(0,Math.min(100,(hour/48)*100))+'%')}

   // Kiln glow & conduit 1
   const glow=$('demo-kiln-glow');if(glow)glow.style.opacity=src>0.01?String(Math.min(1,0.35+src/2.4)):'0';
   const fill=$('demo-charge-fill');if(fill)fill.style.width=Math.max(0,Math.min(100,sto/maxDemoStored*100))+'%';
   const isCharge=pt.action&&pt.action.startsWith('charge');
   const isRelease=pt.storeKW>1e-5;
   const isDirect=pt.directKW>1e-5;
   if(cardKiln)cardKiln.classList.toggle('is-hot',src>0.01);
   if(cardBed)cardBed.classList.toggle('is-charged',sto>0.05||isRelease);
   set('demo-kiln-state',src>0.01?'Aktif mengirim panas':'Menunggu pulsa');
   set('demo-bed-state',isCharge?'Sedang mengisi panas':isRelease?'Melepas panas':sto>0.05?'Menyimpan panas':'Kosong');
   const c1=$('demo-conduit');
   if(c1){
     c1.classList.toggle('charging',isCharge||isDirect);
     c1.classList.toggle('releasing',!isCharge&&!isDirect&&isRelease);
     set('demo-conduit-label',isCharge?'Isi':isDirect?'Langsung':'Siaga');
   }
   const c2=$('demo-conduit-out');
   if(c2){
     c2.classList.toggle('releasing',del>1e-5);
     set('demo-conduit-out-label',del>1e-5?fmt(del,2)+' kW':'Siaga');
   }
   // Station 3: Dryer ring & gradient warning
   const evap=dp.evaporated||0,grad=dp.gradient||0,pct=Math.min(100,evap/4*100);
   const ring=$('demo-dryer-ring');if(ring)ring.setAttribute('stroke-dashoffset',String(RING_C*(1-pct/100)));
   set('demo-dryer-pct',Math.round(pct)+'%');
   set('demo-dryer-water',fmt(evap,2)+' kg');
   set('demo-dryer-g',fmt(grad,3));
   const hitCap=grad>=sim.config.g-0.0005;
   if(cardDryer)cardDryer.classList.toggle('is-warn',hitCap);
   set('demo-dryer-state',hitCap?'Batas G aktif!':del>1e-5?'Mengeringkan':'Menunggu panas');

   const phase=isCharge?'Mengisi media keramik':isDirect&&isRelease?'Saluran langsung & pelepasan':isDirect?'Penyaluran langsung':isRelease?'Melepas panas tersimpan':'Fase siaga';
   set('demo-phase-caption',phase);
   const pill=$('demo-live-pill'),pillText=$('demo-live-pill-text');
   if(pill&&pillText){
     pill.classList.toggle('paused',!livePlaying);
     pill.classList.toggle('alert',livePlaying&&(surgeActive||hitCap));
     pillText.textContent=!livePlaying?'DIJEDA':(hitCap?'PEMBATAS G AKTIF':surgeActive?'MODE ANOMALI':'SIMULASI BERJALAN');
   }
   renderEventLog(hour);
 }
 function syncSimBtn(){
   if(!simToggle)return;
   simToggle.setAttribute('aria-pressed',String(livePlaying));
   simToggle.textContent=livePlaying?'Jeda':'Putar';
 }
 function stopLiveChart(){livePlaying=false;if(liveRaf){cancelAnimationFrame(liveRaf);liveRaf=null}syncSimBtn();if(UI.getPage()==='demo'&&step===0)drawDemoHeat()}
 function tickLive(ts){
   if(!livePlaying||UI.getPage()!=='demo'||step!==0){liveRaf=null;return}
   if(!liveLast)liveLast=ts;
   const dt=Math.min(0.1,(ts-liveLast)/1000);liveLast=ts;
   liveHour=(liveHour+dt*(liveSpeed*1.6))%48;
   drawDemoHeat();
   liveRaf=requestAnimationFrame(tickLive);
 }
 function startLiveChart(){
   if(reducedMotion()){liveHour=14;drawDemoHeat();return}
   livePlaying=true;liveLast=0;syncSimBtn();
   if(!liveRaf)liveRaf=requestAnimationFrame(tickLive);
 }
 if(simToggle)simToggle.addEventListener('click',()=>{if(livePlaying)stopLiveChart();else startLiveChart()});
 if(restartBtn)restartBtn.addEventListener('click',()=>{liveHour=0.2;lastLogKey='';startLiveChart()});
 if(surgeBtn)surgeBtn.addEventListener('click',()=>{
   surgeActive=!surgeActive;surgeBtn.setAttribute('aria-pressed',String(surgeActive));
   surgeBtn.textContent=surgeActive?'Kembali acuan':'Uji anomali';
   liveSimCache=null;lastLogKey='';drawDemoHeat();
   UI.toast(surgeActive?'Uji anomali aktif: RH 90%, G 0,04 kg/kg, pulsa 2,4 kWh.':'Kembali ke skenario acuan.');
 });
 qa('[data-demo-speed]').forEach(b=>b.addEventListener('click',()=>{
   liveSpeed=Number(b.dataset.demoSpeed)||2;
   qa('[data-demo-speed]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 }));
 qa('[data-demo-window]').forEach(b=>b.addEventListener('click',()=>{
   liveWindow=Number(b.dataset.demoWindow)||48;
   qa('[data-demo-window]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
   drawDemoHeat();
 }));
 qa('[data-log-filter]').forEach(b=>b.addEventListener('click',()=>{
   logFilter=b.dataset.logFilter||'all';
   qa('[data-log-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
   lastLogKey='';renderEventLog(liveHour);
 }));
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
   if(cardDryer)cardDryer.classList.toggle('is-selected',focusSeries==='demand');
   drawDemoHeat();
 }
 qa('[data-demo-focus]').forEach(b=>b.addEventListener('click',()=>toggleFocusSeries(b.dataset.demoFocus)));
 for(const [card,key] of [[cardKiln,'source'],[cardBed,'heat'],[cardDryer,'demand']]){
   if(!card)continue;
   card.addEventListener('click',()=>toggleFocusSeries(key));
   card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleFocusSeries(key)}});
 }

 function getChartBounds(){
   const active=demoHoverHour!==null?demoHoverHour:liveHour;
   const tMax=liveWindow;
   const start=tMax===48?0:Math.max(0,Math.min(48-tMax,active-tMax*0.75));
   return {start,end:start+tMax,span:tMax,active};
 }
 function hideDemoTip(){if(demoTip)demoTip.hidden=true;if(demoHoverHour!==null){demoHoverHour=null;drawDemoHeat()}}
 function drawDemoHeat(){
   if(UI.getPage()!=='demo'||step!==0)return;
   const r=getLiveSim(),rect=canvas.getBoundingClientRect();if(!r||rect.width<20||rect.height<20)return;
   const w=rect.width,h=rect.height,dpr=Math.min(2,window.devicePixelRatio||1);
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   const g=canvas.getContext('2d');if(!g)return;g.scale(dpr,dpr);
   const trace=r.heat.trace;
   maxDemoStored=Math.max(0.5,...trace.map(t=>t.storedKWh));
   const max=Math.max(.1,...trace.map(t=>Math.max(t.sourceKW,t.demandKW,t.directKW+t.storeKW)))*1.1;
   const {start,end,span,active:activeHour}=getChartBounds();
   const pad={l:47,r:14,t:28,b:38},pw=w-pad.l-pad.r,ph=h-pad.t-pad.b,x=t=>pad.l+(t-start)/span*pw,y=v=>pad.t+(1-v/max)*ph;
   g.font='700 11px Manrope,system-ui,sans-serif';g.fillStyle=color('axis');g.fillText('kW',pad.l,14);
   g.font='11px Manrope,system-ui,sans-serif';
   for(let i=0;i<=4;i++){let val=max*i/4,yy=y(val);g.strokeStyle=color('grid');g.lineWidth=1;g.beginPath();g.moveTo(pad.l,yy);g.lineTo(w-pad.r,yy);g.stroke();g.textAlign='right';g.fillText(fmt(val,1),pad.l-7,yy+4)}
   g.textAlign='center';
   const inc=span<=12?2:span<=24?4:(w<480?12:8);
   const firstTick=Math.ceil(start/inc)*inc;
   for(let t=firstTick;t<=end+0.01;t+=inc){g.fillText(String(Math.round(t)),x(t),h-16)}
   g.fillText('Waktu (jam)',pad.l+pw/2,h-2);

   const lines=[
     {id:'source',label:'Pasokan',key:t=>t.sourceKW,c:color('free'),dash:[],fill:'22'},
     {id:'demand',label:'Kebutuhan',key:t=>t.demandKW,c:color('demand'),dash:[5,3],fill:''},
     {id:'heat',label:'Tersalur',key:t=>t.directKW+t.storeKW,c:color('heat'),dash:[],fill:'2c'}
   ];
   // STRICT progressive reveal: ZERO curves drawn ahead of activeHour!
   const sub=trace.filter(t=>t.hour>=start-0.08&&t.hour<=activeHour+0.08);
   g.lineJoin='round';g.lineCap='round';
   g.save();g.beginPath();g.rect(pad.l,pad.t,pw,ph+1);g.clip();
   lines.forEach(({id,key,c,dash,fill})=>{
     const dimmed=focusSeries&&focusSeries!==id;
     g.save();g.globalAlpha=dimmed?0.18:1;
     if(fill&&sub.length>1){
       const grad=g.createLinearGradient(0,pad.t,0,h-pad.b);
       grad.addColorStop(0,c+fill);grad.addColorStop(1,c+'04');
       g.fillStyle=grad;g.beginPath();
       g.moveTo(x(sub[0].hour),h-pad.b);sub.forEach(t=>g.lineTo(x(t.hour),y(key(t))));
       g.lineTo(x(sub[sub.length-1].hour),h-pad.b);g.closePath();g.fill();
     }
     if(sub.length>1){
       g.strokeStyle=c;g.lineWidth=focusSeries===id?3.2:(dash.length?2.1:2.6);g.setLineDash(dash);
       g.beginPath();sub.forEach((t,i)=>i?g.lineTo(x(t.hour),y(key(t))):g.moveTo(x(t.hour),y(key(t))));g.stroke();
     }
     g.restore();
   });
   g.restore();

   // Moving playhead & glowing active dots
   const pt=sampleTrace(trace,activeHour);
   if(pt){
     const hx=x(pt.hour);
     if(hx>=pad.l-2&&hx<=w-pad.r+2){
       g.strokeStyle='rgba(27,27,25,0.45)';g.lineWidth=1.2;g.setLineDash([3,3]);g.beginPath();g.moveTo(hx,pad.t);g.lineTo(hx,h-pad.b);g.stroke();g.setLineDash([]);
       lines.forEach(({id,key,c})=>{
         if(focusSeries&&focusSeries!==id)return;
         const yy=y(key(pt));
         g.beginPath();g.arc(hx,yy,7.5,0,Math.PI*2);g.fillStyle=c+'30';g.fill();
         g.beginPath();g.arc(hx,yy,4.5,0,Math.PI*2);g.fillStyle=c;g.fill();g.strokeStyle='#fff';g.lineWidth=1.8;g.stroke();
       });
     }
     updateLiveVisuals(r,pt,pt.hour);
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
   const {start,span}=getChartBounds();
   const hr=start+(e.clientX-rect.left-47)/(rect.width-61)*span;
   if(hr<0||hr>48){hideDemoTip();return}
   demoHoverHour=Math.round(hr*2)/2;drawDemoHeat();
 });
 canvas.addEventListener('pointerleave',hideDemoTip);
 canvas.addEventListener('click',e=>{
   const rect=canvas.getBoundingClientRect();if(rect.width<=61)return;
   const {start,span}=getChartBounds();
   const hr=Math.max(0,Math.min(48,start+(e.clientX-rect.left-47)/(rect.width-61)*span));
   stopLiveChart();liveHour=Math.round(hr*2)/2;drawDemoHeat();
 });

 // Stage 02 live progressive drying chart (NO spoilers ahead of playhead!)
 let s2Hour=16,s2Playing=true,s2Raf=null,s2Last=0,s2Chart='gradient';
 const s2Canvas=$('demo-dryer-chart'),s2Toggle=$('demo-s2-toggle'),s2Scrub=$('demo-s2-scrub'),s2Restart=$('demo-s2-restart'),s2Extreme=$('demo-s2-extreme');
 function stopS2(){s2Playing=false;if(s2Raf){cancelAnimationFrame(s2Raf);s2Raf=null}if(s2Toggle){s2Toggle.setAttribute('aria-pressed','false');s2Toggle.textContent='Putar'}const p=$('demo-s2-pill'),pt=$('demo-s2-pill-text');if(p&&pt){p.classList.add('paused');pt.textContent='DIJEDA'}}
 function startS2(){if(reducedMotion()){s2Hour=24;drawS2Chart();return}s2Playing=true;s2Last=0;if(s2Toggle){s2Toggle.setAttribute('aria-pressed','true');s2Toggle.textContent='Jeda'}if(!s2Raf)s2Raf=requestAnimationFrame(tickS2)}
 function tickS2(ts){if(!s2Playing||UI.getPage()!=='demo'||step!==1){s2Raf=null;return}if(!s2Last)s2Last=ts;const dt=Math.min(0.1,(ts-s2Last)/1000);s2Last=ts;s2Hour=(s2Hour+dt*3.4)%48;drawS2Chart();s2Raf=requestAnimationFrame(tickS2)}
 function drawS2Chart(){
   if(UI.getPage()!=='demo'||step!==1||!s2Canvas||!demoResult)return;
   const rect=s2Canvas.getBoundingClientRect();if(rect.width<20||rect.height<20)return;
   const w=rect.width,h=rect.height,dpr=Math.min(2,window.devicePixelRatio||1);
   s2Canvas.width=Math.round(w*dpr);s2Canvas.height=Math.round(h*dpr);
   const g=s2Canvas.getContext('2d');if(!g)return;g.scale(dpr,dpr);
   const fT=demoResult.free.trace,gT=demoResult.guard.trace;
   const pad={l:47,r:14,t:24,b:34},pw=w-pad.l-pad.r,ph=h-pad.t-pad.b,x=t=>pad.l+t/48*pw;
   const key=s2Chart==='water'?'evaporated':s2Chart==='mean'?'mean':'gradient';
   const unit=s2Chart==='water'?'kg':'kg/kg';
   const max=s2Chart==='water'?4.2:s2Chart==='mean'?0.28:Math.max(0.08,demoResult.config.g,...fT.map(v=>v.gradient))*1.12;
   const y=v=>pad.t+(1-v/max)*ph;
   g.font='700 11px Manrope,system-ui,sans-serif';g.fillStyle=color('axis');g.fillText(unit,pad.l,13);
   g.font='11px Manrope,system-ui,sans-serif';
   for(let i=0;i<=4;i++){const val=max*i/4,yy=y(val);g.strokeStyle=color('grid');g.lineWidth=1;g.beginPath();g.moveTo(pad.l,yy);g.lineTo(w-pad.r,yy);g.stroke();g.textAlign='right';g.fillText(fmt(val,s2Chart==='water'?1:2),pad.l-7,yy+4)}
   g.textAlign='center';const inc=w<460?12:8;for(let t=0;t<=48;t+=inc)g.fillText(t,x(t),h-14);g.fillText('Waktu (jam)',pad.l+pw/2,h-2);
   // Cap / target reference line
   const refVal=s2Chart==='gradient'?demoResult.config.g:s2Chart==='water'?4:demoResult.guard.params.xTarget;
   const ry=y(refVal);
   g.strokeStyle=color('target');g.lineWidth=1.1;g.setLineDash([4,4]);g.beginPath();g.moveTo(pad.l,ry);g.lineTo(w-pad.r,ry);g.stroke();g.setLineDash([]);
   g.fillStyle=color('target');g.textAlign='right';g.font='700 10px Manrope,system-ui,sans-serif';
   g.fillText((s2Chart==='gradient'?'Batas G ':'Target ')+fmt(refVal,s2Chart==='water'?0:2),w-pad.r-2,Math.max(pad.t+11,ry-5));
   // Progressive reveal: ONLY draw up to s2Hour
   const subF=fT.filter(v=>v.h<=s2Hour+0.08),subG=gT.filter(v=>v.h<=s2Hour+0.08);
   g.lineJoin='round';g.lineCap='round';
   for(const [arr,col,dash] of [[subF,color('free'),[5,3]],[subG,color('guard'),[]]]){
     if(!dash.length&&arr.length>1){const grad=g.createLinearGradient(0,pad.t,0,h-pad.b);grad.addColorStop(0,col+'26');grad.addColorStop(1,col+'03');g.fillStyle=grad;g.beginPath();g.moveTo(x(arr[0].h),h-pad.b);arr.forEach(v=>g.lineTo(x(v.h),y(v[key])));g.lineTo(x(arr[arr.length-1].h),h-pad.b);g.closePath();g.fill()}
     if(arr.length>1){g.strokeStyle=col;g.lineWidth=dash.length?2.1:2.6;g.setLineDash(dash);g.beginPath();arr.forEach((v,i)=>i?g.lineTo(x(v.h),y(v[key])):g.moveTo(x(v.h),y(v[key])));g.stroke();g.setLineDash([])}
   }
   const pF=sampleDryer(fT,s2Hour),pG=sampleDryer(gT,s2Hour);
   const hx=x(s2Hour);
   g.strokeStyle='rgba(27,27,25,0.4)';g.lineWidth=1.1;g.setLineDash([3,3]);g.beginPath();g.moveTo(hx,pad.t);g.lineTo(hx,h-pad.b);g.stroke();g.setLineDash([]);
   for(const [pt,col] of [[pF,color('free')],[pG,color('guard')]]){
     const val=pt[key]??0,yy=y(val);
     g.beginPath();g.arc(hx,yy,6.5,0,Math.PI*2);g.fillStyle=col+'2c';g.fill();
     g.beginPath();g.arc(hx,yy,4,0,Math.PI*2);g.fillStyle=col;g.fill();g.strokeStyle='#fff';g.lineWidth=1.6;g.stroke();
   }
   set('demo-s2-clock','JAM '+fmt(s2Hour,1).padStart(4,'0')+' / 48,0');
   set('demo-s2-scrub-lbl','Jam '+fmt(s2Hour,1)+' / 48');
   set('demo-s2-live-free',fmt(pF[key]??0,s2Chart==='water'?2:3)+' '+unit);
   set('demo-s2-live-guard',fmt(pG[key]??0,s2Chart==='water'?2:3)+' '+unit);
   const hit=(pG.gradient||0)>=demoResult.config.g-0.0005;
   const pill=$('demo-s2-pill'),ptxt=$('demo-s2-pill-text');
   if(pill&&ptxt){pill.classList.toggle('paused',!s2Playing);pill.classList.toggle('alert',s2Playing&&hit);ptxt.textContent=!s2Playing?'DIJEDA':hit?'PEMBATAS G AKTIF':'KENDALI BERJALAN'}
   set('demo-s2-phase',hit?'Laju ditahan agar G ≤ '+fmt(demoResult.config.g,2):'Penguapan berjalan normal');
   if(s2Scrub&&document.activeElement!==s2Scrub){s2Scrub.value=String(s2Hour);s2Scrub.style.setProperty('--pct',(s2Hour/48*100)+'%')}
 }
 if(s2Toggle)s2Toggle.addEventListener('click',()=>{if(s2Playing)stopS2();else startS2()});
 if(s2Restart)s2Restart.addEventListener('click',()=>{s2Hour=0.2;startS2()});
 if(s2Extreme)s2Extreme.addEventListener('click',()=>{stopDemoAuto(true);const isExt=demoConfig.rh===90&&Math.abs(demoConfig.g-0.04)<1e-6;demoConfig=isExt?{...L.reference}:L.check({...L.reference,rh:90,g:0.04});s2Extreme.setAttribute('aria-pressed',String(!isExt));renderDemoInputs();calculateDemo()});
 if(s2Scrub)s2Scrub.addEventListener('input',()=>{stopS2();s2Hour=Number(s2Scrub.value);s2Scrub.style.setProperty('--pct',(s2Hour/48*100)+'%');drawS2Chart()});
 if(s2Canvas)s2Canvas.addEventListener('click',e=>{const rect=s2Canvas.getBoundingClientRect();if(rect.width<=61)return;stopS2();s2Hour=Math.max(0,Math.min(48,(e.clientX-rect.left-47)/(rect.width-61)*48));drawS2Chart()});
 qa('[data-s2-chart]').forEach(b=>b.addEventListener('click',()=>{s2Chart=b.dataset.s2Chart;qa('[data-s2-chart]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));drawS2Chart()}));

 // Stage 03 live 5-strategy comparison race (NO spoilers ahead of playhead!)
 let s3Hour=18,s3Playing=true,s3Raf=null,s3Last=0,s3Rows=[],s3Focus=null;
 const s3Colors={adaptive:'#116b65',selective:'#2b5074',parallel:'#8c3422',single:'#9b7347',direct:'#606b74'};
 const s3Canvas=$('demo-rank-chart'),s3Toggle=$('demo-s3-toggle'),s3Scrub=$('demo-s3-scrub'),s3Restart=$('demo-s3-restart');
 function stopS3(){s3Playing=false;if(s3Raf){cancelAnimationFrame(s3Raf);s3Raf=null}if(s3Toggle){s3Toggle.setAttribute('aria-pressed','false');s3Toggle.textContent='Putar'}const p=$('demo-s3-pill'),pt=$('demo-s3-pill-text');if(p&&pt){p.classList.add('paused');pt.textContent='DIJEDA'}}
 function startS3(){if(reducedMotion()){s3Hour=48;drawS3Chart();return}s3Playing=true;s3Last=0;if(s3Toggle){s3Toggle.setAttribute('aria-pressed','true');s3Toggle.textContent='Jeda'}if(!s3Raf)s3Raf=requestAnimationFrame(tickS3)}
 function tickS3(ts){if(!s3Playing||UI.getPage()!=='demo'||step!==2){s3Raf=null;return}if(!s3Last)s3Last=ts;const dt=Math.min(0.1,(ts-s3Last)/1000);s3Last=ts;s3Hour=(s3Hour+dt*4.0)%48;drawS3Chart();s3Raf=requestAnimationFrame(tickS3)}
 function drawS3Chart(){
   if(UI.getPage()!=='demo'||step!==2||!s3Canvas||!s3Rows.length)return;
   const rect=s3Canvas.getBoundingClientRect();if(rect.width<20||rect.height<20)return;
   const w=rect.width,h=rect.height,dpr=Math.min(2,window.devicePixelRatio||1);
   s3Canvas.width=Math.round(w*dpr);s3Canvas.height=Math.round(h*dpr);
   const g=s3Canvas.getContext('2d');if(!g)return;g.scale(dpr,dpr);
   const pad={l:47,r:14,t:24,b:34},pw=w-pad.l-pad.r,ph=h-pad.t-pad.b,x=t=>pad.l+t/48*pw;
   const max=Math.max(2.0,...s3Rows.map(r=>r.guard.evaporated))*1.18,y=v=>pad.t+(1-v/max)*ph;
   g.font='700 11px Manrope,system-ui,sans-serif';g.fillStyle=color('axis');g.fillText('kg air keluar',pad.l,13);
   g.font='11px Manrope,system-ui,sans-serif';
   for(let i=0;i<=4;i++){const val=max*i/4,yy=y(val);g.strokeStyle=color('grid');g.lineWidth=1;g.beginPath();g.moveTo(pad.l,yy);g.lineTo(w-pad.r,yy);g.stroke();g.textAlign='right';g.fillText(fmt(val,1),pad.l-7,yy+4)}
   g.textAlign='center';const inc=w<460?12:8;for(let t=0;t<=48;t+=inc)g.fillText(t,x(t),h-14);g.fillText('Waktu (jam)',pad.l+pw/2,h-2);
   g.lineJoin='round';g.lineCap='round';
   let leadName='—',leadVal=-1;
   for(const r of s3Rows){
     const k=r.config.strategy,col=s3Colors[k]||color('guard');
     const sub=r.guard.trace.filter(v=>v.h<=s3Hour+0.08);
     const dimmed=s3Focus&&s3Focus!==k;
     g.save();g.globalAlpha=dimmed?0.15:1;
     if(sub.length>1){g.strokeStyle=col;g.lineWidth=s3Focus===k?3.2:(k==='adaptive'?2.8:2.0);g.beginPath();sub.forEach((v,i)=>i?g.lineTo(x(v.h),y(v.evaporated)):g.moveTo(x(v.h),y(v.evaporated)));g.stroke()}
     const pt=sampleDryer(r.guard.trace,s3Hour);
     if(pt&&pt.evaporated>leadVal){leadVal=pt.evaporated;leadName=L.labels[k]}
     if(pt){const yy=y(pt.evaporated||0),hx=x(s3Hour);g.beginPath();g.arc(hx,yy,4.2,0,Math.PI*2);g.fillStyle=col;g.fill();g.strokeStyle='#fff';g.lineWidth=1.5;g.stroke()}
     g.restore();
   }
   const hx=x(s3Hour);g.strokeStyle='rgba(27,27,25,0.35)';g.lineWidth=1.1;g.setLineDash([3,3]);g.beginPath();g.moveTo(hx,pad.t);g.lineTo(hx,h-pad.b);g.stroke();g.setLineDash([]);
   set('demo-s3-clock','JAM '+fmt(s3Hour,1).padStart(4,'0')+' / 48,0');
   set('demo-s3-scrub-lbl','Jam '+fmt(s3Hour,1)+' / 48');
   set('demo-s3-leader','Pemimpin: '+leadName+' ('+fmt(Math.max(0,leadVal),2)+' kg)');
   const p=$('demo-s3-pill'),ptxt=$('demo-s3-pill-text');if(p&&ptxt){p.classList.toggle('paused',!s3Playing);ptxt.textContent=s3Playing?'BALAPAN BERJALAN':'DIJEDA'}
   if(s3Scrub&&document.activeElement!==s3Scrub){s3Scrub.value=String(s3Hour);s3Scrub.style.setProperty('--pct',(s3Hour/48*100)+'%')}
 }
 if(s3Toggle)s3Toggle.addEventListener('click',()=>{if(s3Playing)stopS3();else startS3()});
 if(s3Restart)s3Restart.addEventListener('click',()=>{s3Hour=0.2;startS3()});
 if(s3Scrub)s3Scrub.addEventListener('input',()=>{stopS3();s3Hour=Number(s3Scrub.value);s3Scrub.style.setProperty('--pct',(s3Hour/48*100)+'%');drawS3Chart()});
 if(s3Canvas)s3Canvas.addEventListener('click',e=>{const rect=s3Canvas.getBoundingClientRect();if(rect.width<=61)return;stopS3();s3Hour=Math.max(0,Math.min(48,(e.clientX-rect.left-47)/(rect.width-61)*48));drawS3Chart()});
 qa('[data-s3-rh]').forEach(b=>b.addEventListener('click',()=>{
   stopDemoAuto(true);const rh=Number(b.dataset.s3Rh);
   demoConfig=L.check({...demoConfig,rh});
   qa('[data-s3-rh]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
   renderDemoInputs();calculateDemo();
 }));

 function renderDemoInputs(){
   $('demo-rh').value=String(demoConfig.rh);
   qa('[data-demo-g]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.demoG)===demoConfig.g)));
   qa('[data-s3-rh]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.s3Rh)===demoConfig.rh)));
   if(s2Extreme)s2Extreme.setAttribute('aria-pressed',String(demoConfig.rh===90&&Math.abs(demoConfig.g-0.04)<1e-6));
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
   if(step===1)requestAnimationFrame(drawS2Chart);
 }
 function calculateDemo(){
   const rev=++demoRevision,c={...demoConfig};demoResult=null;rankRevision=-1;rankPending=-1;calculationPending=true;
   $('demo-stage-1').setAttribute('aria-busy','true');set('demo-run-status','Menghitung skenario…');$('demo-next').disabled=true;
   setTimeout(()=>{if(rev!==demoRevision)return;try{demoResult=L.simulate(c,true);renderDemoResult(demoResult)}catch(e){demoResult=null;set('demo-run-status','Gagal: '+e.message);$('demo-stage-1').setAttribute('aria-busy','false')}finally{calculationPending=false;$('demo-next').disabled=false;if(step===2&&!$('demo-stage-2').hidden)calculateRank()}},0);
 }
 function calculateRank(){
   if(rankRevision===demoRevision||rankPending===demoRevision)return;
   const rev=demoRevision,c={...demoConfig};rankPending=rev;
   set('demo-rank-config','RH '+fmt(c.rh,0)+'% · G '+fmt(c.g,2)+' kg/kg · parameter lain tetap pada acuan');
   set('demo-rank-note','Menghitung lima strategi…');$('demo-rank-list').replaceChildren();$('demo-stage-2').setAttribute('aria-busy','true');
   setTimeout(()=>{if(rev!==demoRevision)return;
     try{
       const rows=L.modes.map(strategy=>L.simulate({...c,strategy},true)).sort((a,b)=>b.guard.evaporated-a.guard.evaporated);
       s3Rows=rows;
       const lg=$('demo-s3-legend');
       if(lg)lg.replaceChildren(...rows.map(r=>{
         const k=r.config.strategy,b=element('button','legend-btn');b.type='button';b.setAttribute('aria-pressed',String(s3Focus===k));
         const dot=element('i');dot.style.background=s3Colors[k]||color('guard');
         b.append(dot,document.createTextNode(L.labels[k]));
         b.addEventListener('click',()=>{s3Focus=s3Focus===k?null:k;qa('#demo-s3-legend .legend-btn').forEach(x=>x.setAttribute('aria-pressed',String(x===b&&s3Focus===k)));drawS3Chart()});
         return b;
       }));
       const max=Math.max(...rows.map(x=>x.guard.evaporated)),winners=rows.filter(x=>Math.abs(x.guard.evaporated-max)<1e-6).map(x=>L.labels[x.config.strategy]);
       for(const r of rows){
         const row=element('div','demo-rank-row'),label=element('div','demo-rank-label'),name=element('strong','',L.labels[r.config.strategy]);
         row.setAttribute('role','listitem');if(r.config.strategy==='adaptive')name.classList.add('adaptive-name');label.append(name);
         if(r.config.strategy==='adaptive')label.append(element('small','','Strategi acuan'));
         const bar=element('div','demo-rank-track'),fill=element('span','demo-rank-fill');fill.style.width=Math.min(100,Math.max(0,r.guard.evaporated/4*100))+'%';fill.style.background=s3Colors[r.config.strategy]||color('guard');bar.append(fill);
         const value=element('strong','demo-rank-value',fmt(r.guard.evaporated));
         const b=element('button','btn subtle','Buka');b.type='button';b.setAttribute('aria-label','Buka '+L.labels[r.config.strategy]+' di simulator');b.addEventListener('click',()=>UI.openScenario(r.config));
         if(Math.abs(r.guard.evaporated-max)<1e-6)row.classList.add('highest');
         row.append(label,bar,value,b);$('demo-rank-list').append(row);
       }
       set('demo-rank-note','Penguapan terbesar pada asumsi ini: '+winners.join(', ')+' ('+fmt(max)+' kg). Perbandingan ini tidak menyatakan superioritas umum atau kualitas keramik yang telah teruji.');
       rankRevision=rev;
       if(step===2){requestAnimationFrame(drawS3Chart);if(!reducedMotion()&&UI.getPage()==='demo')startS3()}
     }catch(e){set('demo-rank-note','Perbandingan gagal: '+e.message)}finally{rankPending=-1;$('demo-stage-2').setAttribute('aria-busy','false')}
   },0);
 }
 function setStep(n,scroll=false){
   step=Math.min(2,Math.max(0,n));hideDemoTip();
   for(let i=0;i<3;i++)$('demo-stage-'+i).hidden=i!==step;
   qa('[data-demo-step]').forEach((b,i)=>{if(i===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
   $('demo-prev').disabled=step===0;$('demo-next').disabled=calculationPending;
   set('demo-next',step===2?'Buka simulator':'Lanjut');set('demo-step-status','Tahap '+(step+1)+' dari 3');
   if(step===0){const r=UI.getReference();if(r){set('demo-source-total',fmt(r.heat.source));set('demo-heat-total',fmt(r.heat.served));requestAnimationFrame(drawDemoHeat);if(!reducedMotion()&&UI.getPage()==='demo')startLiveChart()}}else{stopLiveChart()}
   if(step===1){renderDemoInputs();if(demoResult){renderDemoResult(demoResult);if(!reducedMotion()&&UI.getPage()==='demo')startS2()}else if(!calculationPending){calculateDemo();if(!reducedMotion()&&UI.getPage()==='demo')startS2()}}else{stopS2()}
   if(step===2){calculateRank();if(rankRevision===demoRevision&&!reducedMotion()&&UI.getPage()==='demo'){requestAnimationFrame(drawS3Chart);startS3()}}else{stopS3()}
   if(scroll){const top=demoStage.querySelector('.demo-steps');top.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});const heading=$('demo-stage-'+step).querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}}
 }
 qa('[data-demo-step]').forEach(b=>b.addEventListener('click',()=>{stopDemoAuto(true);setStep(Number(b.dataset.demoStep),true)}));
 $('demo-prev').addEventListener('click',()=>{stopDemoAuto(true);setStep(step-1,true)});
 $('demo-next').addEventListener('click',()=>{stopDemoAuto(true);step===2?UI.openScenario(demoConfig):setStep(step+1,true)});
 $('demo-rh').addEventListener('change',()=>{stopDemoAuto(true);demoConfig=L.check({...demoConfig,rh:Number($('demo-rh').value)});renderDemoInputs();calculateDemo()});
 qa('[data-demo-g]').forEach(b=>b.addEventListener('click',()=>{stopDemoAuto(true);demoConfig=L.check({...demoConfig,g:Number(b.dataset.demoG)});renderDemoInputs();calculateDemo()}));
 $('demo-reset').addEventListener('click',()=>{stopDemoAuto(true);demoConfig={...L.reference};renderDemoInputs();calculateDemo()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopDemoAuto(true);stopLiveChart();stopS2();stopS3()}});
 document.addEventListener('keydown',e=>{
   if(UI.getPage()!=='demo')return;
   const tag=e.target?.tagName;
   if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA'||tag==='BUTTON'||tag==='A')return;
   if(e.code==='Space'){e.preventDefault();if(autoPlaying)stopDemoAuto(true);else startDemoAuto()}
   else if(e.key==='ArrowRight'&&step<2){stopDemoAuto(true);setStep(step+1,false)}
   else if(e.key==='ArrowLeft'&&step>0){stopDemoAuto(true);setStep(step-1,false)}
 });
 window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{drawDemoHeat();drawS2Chart();drawS3Chart()},80)});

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

 document.addEventListener('terakala:page',e=>{if(e.detail==='demo')setStep(step);else{stopDemoAuto(true);stopLiveChart();stopS2();stopS3();hideDemoTip()}if(e.detail!=='simulasi'&&share.open)share.close()});
 document.addEventListener('terakala:result',e=>renderBaseline(e.detail));
 renderBaseline(UI.getResult());renderDemoInputs();renderBookmarks();if(UI.getPage()==='demo')setStep(0);
})();
