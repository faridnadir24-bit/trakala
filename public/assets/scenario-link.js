/* Strict, shareable serialization of existing model inputs. No model changes. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./lab.js'));
 else root.TERAKALA_LINK=factory(root.TERAKALA_LAB);
})(typeof globalThis!=='undefined'?globalThis:this,function(L){
 'use strict';
 const fields=Object.freeze(['strategy','rh','eta','k','g','pulse','hot','shift','demand']);
 const pages=Object.freeze(['beranda','demo','simulasi','perbandingan','sensitivitas','rancangan','evidensi']);
 function encode(config){
   const c=L.check(config),p=new URLSearchParams();fields.forEach(k=>p.set(k,String(c[k])));
   return '#simulasi?'+p.toString();
 }
 function parse(hash){
   let input=String(hash||'').replace(/^#/,'');const split=input.indexOf('?');
   let page=split<0?input:input.slice(0,split);
   if(page==='simulator')page='simulasi';
   if(!pages.includes(page))return {page:'beranda',config:null,error:null};
   if(split<0)return {page,config:null,error:null};
   if(page!=='simulasi')return {page,config:null,error:null};
   try {
     const raw=input.slice(split+1);if(raw.length>512)throw new Error('Format tautan terlalu panjang.');
     const p=new URLSearchParams(raw),c={};
     for(const [key] of p)if(!fields.includes(key))throw new Error('Parameter tidak dikenal.');
     for(const k of fields){
       const vals=p.getAll(k);if(vals.length!==1||!vals[0].trim())throw new Error('Parameter tidak lengkap atau ganda: '+k);
       const v=vals[0];if(k==='strategy')c[k]=v;else{
         if(!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(v))throw new Error('Nilai parameter tidak valid: '+k);
         c[k]=Number(v);
       }
     }
     return {page,config:L.check(c),error:null};
   }catch(e){return {page,config:null,error:e.message};}
 }
 return {fields,pages,encode,parse};
});
