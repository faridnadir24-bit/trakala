/* Section navigation is local to the result page. It never overwrites shareable scenario hashes. */
(function(){
 'use strict';
 const nav=document.querySelector('.result-jump'),page=document.getElementById('page-simulasi');
 if(!nav||!page)return;
 const buttons=[...nav.querySelectorAll('[data-result-jump]')];
 const targets=buttons.map(b=>document.getElementById(b.dataset.resultJump));
 let ticking=false;
 function active(i){buttons.forEach((b,k)=>{if(k===i)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current')})}
 function reduced(){return matchMedia('(prefers-reduced-motion: reduce)').matches}
 function refresh(){
   ticking=false;if(page.hidden)return;
   const top=document.querySelector('.rail').getBoundingClientRect().height+nav.getBoundingClientRect().height+40;
   let index=0;for(let i=1;i<targets.length;i++)if(targets[i].getBoundingClientRect().top<=top)index=i;
   if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-5)index=targets.length-1;
   active(index);
 }
 function queue(){if(!ticking){ticking=true;requestAnimationFrame(refresh)}}
 buttons.forEach((b,i)=>b.addEventListener('click',()=>{
   const target=targets[i],h=target.querySelector('h2')||target;
   h.tabIndex=-1;h.focus({preventScroll:true});
   target.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});
   active(i);
 }));
 window.addEventListener('scroll',queue,{passive:true});
 window.addEventListener('resize',queue);
 document.addEventListener('terakala:page',queue);
 document.addEventListener('terakala:result',queue);
 queue();
})();
