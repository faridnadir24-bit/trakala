(function(){
'use strict';
const E=window.TerakalaEconomics, $=id=>document.getElementById(id);
const fields=Object.keys(E.defaults).filter(k=>k!=='days'); const multipliers={discount:100,maintenanceRate:100,utilization:100,fanKW:1000};
const presets={base:{},light:{capex:4000000,cycleDays:6,utilization:.8},high:{capex:10000000,cycleDays:14,utilization:.6}};
const currency=n=>n===null?'Tidak tersedia':new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
function setPreset(name){const p={...E.defaults,...presets[name]};fields.forEach(k=>{$(k).value=+(p[k]*(multipliers[k]||1)).toFixed(4)});render()}
function render(){try{
 const p={};for(const id of fields){if($(id).value==='')throw Error('Isi semua asumsi.');p[id]=Number($(id).value)/(multipliers[id]||1)}
 const x=E.calculate(p);
 $('error').textContent='';$('threshold').textContent=currency(x.threshold);$('batches').textContent=x.batches; $('fanCost').textContent=currency(x.fanCost);$('npv').textContent=currency(x.npv);
 $('payback').textContent=x.simplePayback===null?'Tidak tercapai':x.simplePayback>p.years?'Melebihi umur alat':x.simplePayback.toLocaleString('id-ID',{maximumFractionDigits:2})+' tahun';
 $('status').textContent=x.batches===0?'Tidak ada batch efektif.':x.breakEven?'Melampaui ambang skenario — belum validasi.':'Manfaat belum menutup biaya pada skenario ini.';
 $('status').className='status '+(x.breakEven?'good':'bad');
 $('thresholdLabel').textContent=currency(x.threshold);$('benefitLabel').textContent=currency(x.benefit);
 const scale=Math.max(x.threshold||0,x.benefit,1);$('thresholdBar').style.width=((x.threshold||0)/scale*100)+'%';$('benefitBar').style.width=(x.benefit/scale*100)+'%';
 $('margin').textContent=x.minimumMargin===null?'Naikkan utilisasi atau kapasitas sebelum menilai ambang.':'Dengan biaya baseline terhindar yang diinput, margin tambahan minimal '+currency(x.minimumMargin)+' per batch.';
 }catch(e){ $('error').textContent=e.message;['threshold','batches','fanCost','npv','payback','thresholdLabel','benefitLabel'].forEach(id=>$(id).textContent='—');$('status').textContent='Periksa input.';$('status').className='status bad';$('margin').textContent='';$('thresholdBar').style.width='0';$('benefitBar').style.width='0';}}
 $('preset').addEventListener('change',e=>setPreset(e.target.value));
 $('reset').addEventListener('click',()=>{$('preset').value='base';setPreset('base')});
 $('controls').addEventListener('submit',e=>{e.preventDefault();render()});
 fields.forEach(id=>$(id).addEventListener('input',render));
 setPreset('base');
})();
