/* TERAKALA V9: V7 dispatcher with optional causal demand interface. Original dispatch logic preserved.
 * TERAKALA V7, screening model: causal heat dispatch with repeated pulses.
 * SI units inside, heat-bus demand is synthetic, not ceramic drying kinetics. */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.TERAKALA9_DISPATCH=m;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const K=3600000,TA=30,RHO=101325/(287.05*373.15),CP_AIR=1006,MU=2.18e-5,KA=.031,PR=.70,EPS=.4,AREA=.25,MASS=100,DEPTH=MASS/(1800*(1-EPS)*AREA),UA=.046/.05*(2*AREA+4*Math.sqrt(AREA)*DEPTH);
const defaults=Object.freeze({n:24,dt:20,cp:997,diameter:.0125,axialK:.35,coupling:.25,lossFactor:1.15,maxFlow:.02,cutoff:55,fanEfficiency:.4,pulseBudget:.50,captureFloor:.90,switchFrac:.60,days:2});
const modes=['direct','single','parallel','selective','adaptive'];
const labels={direct:'Langsung saja',single:'Langsung + bed tunggal',parallel:'Langsung + kartrid paralel',selective:'Langsung + kartrid selektif',adaptive:'Langsung + pemilih jalur adaptif'};
function schedule({pulse=1.5,hot=130,shift=0,demandScale=1,days=2,flow=.02,pulseFactors=[1,.65,1.15,.8],tempOffsets=[0,0,0,0],jitters=[0,0,0,0]}={}){
  const pulses=[],demands=[];
  for(let day=0;day<days;day++){
    for(let j=0;j<2;j++){
      const k=2*day+j,start=(day*24+(j?13:4)+shift+(jitters[k%jitters.length]||0))*3600;
      const T=hot+(tempOffsets[k%tempOffsets.length]||0),energy=pulse*pulseFactors[k%pulseFactors.length];
      const P=RHO*CP_AIR*flow*(T-TA),duration=energy*K/P;
      if(start<0||T<=TA||!Number.isFinite(duration)||duration<0)throw Error('Jadwal pulsa tidak valid');
      pulses.push({start,end:start+duration,hot:T,flow,energy});
    }
    for(const [a,b,P,phase] of [[8,10,.20,'A'],[10,13,.45,'B'],[13,15,.25,'C']])demands.push({start:(day*24+a)*3600,end:(day*24+b)*3600,power:1000*P*demandScale,phase});
  }
  return {duration:days*86400,pulses,demands};
}
function inputs(s,t){let q=0,f=0;
  for(const p of s.pulses)if(t>=p.start&&t<p.end){f+=p.flow;q+=RHO*CP_AIR*p.flow*(p.hot-TA)}
  let demand=0,phase='—';
  for(const d of s.demands)if(t>=d.start&&t<d.end){demand+=d.power;phase=d.phase}
  return {source:q,flow:f,hot:f?TA+q/(RHO*CP_AIR*f):TA,demand,phase};
}
function dp(flow,A,d){const u=flow/A;return DEPTH*(150*MU*(1-EPS)**2*u/(EPS**3*d*d)+1.75*RHO*(1-EPS)*u*u/(EPS**3*d));}
function solve(s,mode='adaptive',params={},trace=false,feedback=null){
  const p={...defaults,...params};
  if(!modes.includes(mode)||!Number.isInteger(p.n)||p.n<4||p.n>80||p.dt<=0||p.dt>60||p.cp<=0||p.maxFlow<=0||p.maxFlow>.08||p.cutoff<=TA||p.coupling<0||p.lossFactor<=0||p.diameter<=0||p.axialK<0||p.fanEfficiency<=0||p.fanEfficiency>1||p.pulseBudget<0||p.captureFloor<0||p.captureFloor>1||!Number.isFinite(s.duration)||s.duration<=0)throw Error('Parameter model tidak valid');
  const nb=mode==='direct'?0:mode==='single'?1:2,N=p.n,A=AREA/Math.max(1,nb),C=MASS*p.cp/(Math.max(1,nb)*N),dz=DEPTH/N,gAx=p.axialK*A/dz,gCross=nb===2?p.coupling/N:0,uCell=UA*(nb===2?p.lossFactor:1)/(Math.max(1,nb)*N);
  let T=Array.from({length:nb},()=>Array(N).fill(TA)),t=0,traceRows=[],lastTrace=-Infinity,surplusSeen=0,intervals=[];
  const energy=()=>T.reduce((z,b)=>z+b.reduce((a,v)=>a+C*(v-TA),0),0);
  let totals={source:0,demand:0,direct:0,storedDelivered:0,rejected:0,loss:0,unmet:0,fan:0,minTemp:TA,maxTemp:TA,maxStepResidual:0,maxDemandResidual:0};
  const selections={charge:{P:0,A:0,B:0,S:0},discharge:{P:0,A:0,B:0,S:0}},phases={A:{demand:0,served:0},B:{demand:0,served:0},C:{demand:0,served:0}};
  const boundaries=[0,s.duration,...s.pulses.flatMap(v=>[v.start,v.end]),...s.demands.flatMap(v=>[v.start,v.end])].filter(x=>x>=0&&x<=s.duration).sort((a,b)=>a-b);
  let boundaryIdx=1, nominalJ=0, withheldJ=0;
  function path(j,flow,tin,rev){
    const f=RHO*CP_AIR*flow,q=Array(N).fill(0),re=RHO*(flow/A)*p.diameter/MU,h=(2+1.1*re**.6*PR**(1/3))*KA/p.diameter;
    const decay=Math.exp(-h*(6*(1-EPS)/p.diameter)*A*dz/f);let a=tin;
    for(let k=0;k<N;k++){const i=rev?N-1-k:k,o=T[j][i]+(a-T[j][i])*decay;q[i]=f*(a-o);a=o}
    return {q,out:a,flow,fan:dp(flow,A,p.diameter)*flow/p.fanEfficiency};
  }
  function candidate(name,flow,tin,rev){
    const fs=nb===1?[flow]:name==='P'?[flow/2,flow/2]:name==='A'?[flow,0]:[0,flow],paths=fs.map((f,j)=>f>1e-12?path(j,f,tin,rev):null);
    const out=paths.reduce((sum,v)=>sum+(v?v.flow*v.out:0),0)/flow,fan=paths.reduce((sum,v)=>sum+(v?v.fan:0),0);
    return {name,paths,out,fan,charge:RHO*CP_AIR*flow*(tin-out),release:RHO*CP_AIR*flow*(out-TA)};
  }
  function candidates(flow,tin,rev){return (nb===1?['S']:['P','A','B']).map(k=>candidate(k,flow,tin,rev))}
  function chargeChoice(flow,tin){
    const a=candidates(flow,tin,false);
    if(nb===1||mode==='parallel')return a[0];
    const ca=a[1],cb=a[2],warm=T[1].reduce((s,v)=>s+v,0)>T[0].reduce((s,v)=>s+v,0)?cb:ca,other=warm===ca?cb:ca;
    const threshold=TA+p.switchFrac*(tin-TA);
    const preferred=ca.out>=threshold&&cb.out>=threshold?(ca.out<cb.out?ca:cb):warm.out<threshold?warm:other;
    if(mode==='selective')return preferred;
    // Causal progressive fill: initially concentrate the available heat. As the
    // observed surplus pulse grows, shift to parallel charging. Reject the
    // concentrated route if immediate heat capture falls below the preset floor.
    // No future pulse duration, future demand, or fitted forecast.
    return surplusSeen<p.pulseBudget*K&&preferred.charge>=p.captureFloor*a[0].charge?preferred:a[0];
  }
  function dischargeChoice(deficit){
    const a=candidates(p.maxFlow,TA,true);
    const allowed=(nb===1||mode==='parallel')?[a[0]]:mode==='selective'?a.slice(1):a;
    const good=allowed.filter(v=>v.out>=p.cutoff&&v.release>0).map(v=>({...v,duty:Math.min(1,deficit/v.release),served:Math.min(deficit,v.release)}));
    if(!good.length)return null;
    if(mode==='selective')return good.reduce((x,y)=>y.out>x.out?y:x);
    // Same delivered power first, then preserve higher grade heat: minimize fan and choose
    // cooler feasible outlet when served and fan are equal; ties favor parallel.
    return good.reduce((x,y)=>y.served>x.served+1e-8?y:Math.abs(y.served-x.served)<=1e-8&&(y.fan*y.duty<x.fan*x.duty-1e-8||Math.abs(y.fan*y.duty-x.fan*x.duty)<=1e-8&&y.out<x.out-1e-8)?y:x);
  }
  // exact changes at all input event boundaries; no use of future values in decisions.
  while(t<s.duration-1e-7){
    while(boundaryIdx<boundaries.length&&boundaries[boundaryIdx]<=t+1e-7)boundaryIdx++;
    const input=inputs(s,t+1e-6),stable=.70*C/(RHO*CP_AIR*Math.max(input.flow,p.maxFlow)+2*gAx+gCross+uCell+1e-12);
    const dt=Math.min(p.dt,s.duration-t,boundaries[boundaryIdx]-t||Infinity,stable);
    if(!(dt>0))throw Error('time step');
    // Feedback occurs before allocating current source or storage. No heat that
    // already entered the dryer is credited to the bed.
    const nominal=input.demand;
    if(feedback){
      const req=feedback.request(nominal,dt,t);
      if(!Number.isFinite(req)||req<0||req>nominal+1e-8)throw Error('feedback request outside envelope');
      input.demand=Math.min(nominal,req);
    }
    nominalJ+=nominal*dt;withheldJ+=(nominal-input.demand)*dt;
    const old=energy();
    const direct=input.hot>=p.cutoff?Math.min(input.source,input.demand):0;
    const deficit=input.demand-direct,surplus=input.source-direct;
    if(surplus<=1e-8||input.hot<p.cutoff)surplusSeen=0;
    let c=null,duty=0,rejected=surplus,delivered=0,fan=0;
    if(nb>0&&surplus>1e-8&&input.hot>=p.cutoff&&deficit<1e-8){
      let flow=surplus/(RHO*CP_AIR*(input.hot-TA));
      // Same physical cap for all storage configurations; excess source is rejected.
      flow=Math.min(flow,p.maxFlow);
      c=chargeChoice(flow,input.hot);duty=1;surplusSeen+=surplus*dt;rejected=surplus-c.charge;fan=c.fan;selections.charge[c.name]+=dt;
    }else if(nb>0&&deficit>1e-8){
      c=dischargeChoice(deficit);
      if(c){duty=c.duty;delivered=c.served;fan=c.fan*duty;selections.discharge[c.name]+=dt*duty;}
    }
    let loss=0;
    if(nb){
      const next=T.map(b=>b.slice());
      for(let j=0;j<nb;j++)for(let i=0;i<N;i++){
        const x=T[j][i],ql=uCell*(x-TA),ax=gAx*((i>0?T[j][i-1]-x:0)+(i<N-1?T[j][i+1]-x:0)),cross=nb===2?gCross*(T[1-j][i]-x):0;
        const q=c&&c.paths[j]?c.paths[j].q[i]*duty:0;
        next[j][i]=x+dt/C*(q+ax+cross-ql);loss+=ql;totals.maxTemp=Math.max(totals.maxTemp,next[j][i]);totals.minTemp=Math.min(totals.minTemp,next[j][i]);
      }
      T=next;
    }
    const unmet=deficit-delivered,served=direct+delivered;
    if(feedback)feedback.accept(served,dt,t,{nominal,requested:input.demand,storedKWh:energy()/K,sourceW:input.source,directW:direct,releaseW:delivered});
    const stepResidual=old+(input.source-direct-rejected-delivered-loss)*dt-energy();
    totals.maxStepResidual=Math.max(totals.maxStepResidual,Math.abs(stepResidual)/K);
    totals.maxDemandResidual=Math.max(totals.maxDemandResidual,Math.abs(input.demand-served-unmet)*dt/K);
    for(const [k,v] of Object.entries({source:input.source,demand:input.demand,direct,storedDelivered:delivered,rejected,loss,unmet,fan}))totals[k]+=v*dt;
    if(phases[input.phase]){phases[input.phase].demand+=input.demand*dt;phases[input.phase].served+=served*dt}
    if(trace&&(t-lastTrace>=300-1e-7||t===0||t+dt>=s.duration-1e-7)){
      traceRows.push({hour:t/3600,sourceKW:input.source/1000,demandKW:input.demand/1000,directKW:direct/1000,storeKW:delivered/1000,unmetKW:unmet/1000,storedKWh:energy()/K,phase:input.phase,action:c?((delivered>0?'release':'charge')+' '+c.name):direct>0?'direct':'idle'});lastTrace=t;
    }
    if(trace==="exact")intervals.push({start:t,dt,heatKW:served/1000,directKW:direct/1000,storedKW:delivered/1000,phase:input.phase});
    t+=dt;
  }
  const result={mode,label:labels[mode],...Object.fromEntries(['source','demand','direct','storedDelivered','rejected','loss','unmet','fan'].map(k=>[k,totals[k]/K])),remaining:energy()/K,minTemp:totals.minTemp,maxTemp:totals.maxTemp,maxStepResidual:totals.maxStepResidual,maxDemandResidual:totals.maxDemandResidual};
  result.served=result.direct+result.storedDelivered;result.coverage=result.demand?result.served/result.demand:0;
  result.residual=result.source-result.direct-result.storedDelivered-result.rejected-result.loss-result.remaining;
  result.demandResidual=result.demand-result.served-result.unmet;
  result.selections=Object.fromEntries(Object.entries(selections).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([a,b])=>[a,b/3600]))]));
  result.phases=Object.fromEntries(Object.entries(phases).map(([k,v])=>[k,{demand:v.demand/K,served:v.served/K}]));
  result.trace=traceRows;
  result.nominalDemand=nominalJ/K;result.withheld=withheldJ/K;
  if(trace==="exact")result.intervals=intervals;
  return result;
}
function compare(s,params={},trace=false){return modes.map(m=>solve(s,m,params,trace))}
function seedRand(seed){let v=seed>>>0;return ()=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return v/4294967296}}
return {defaults,modes,labels,schedule,inputs,solve,compare,seedRand,TA,DEPTH,UA};
});
