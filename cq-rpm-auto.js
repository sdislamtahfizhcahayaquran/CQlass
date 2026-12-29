(function(){
'use strict';
const base=window.renderCqRpm;if(!base)return;
const ROMAN=['','I','II','III','IV','V','VI'];
window.renderCqRpm=function(root){
 base(root);
 const first=root.querySelector('[data-m="mapel"]')?.closest('label');if(!first)return;
 const box=document.createElement('div');
 box.innerHTML='<label>Kelas<select data-x="k"><option value="">Pilih kelas</option>'+[1,2,3,4,5,6].map(n=>'<option value="'+n+'">Kelas '+n+'</option>').join('')+'</select></label><label>Mata pelajaran (dari LP)<select data-x="m"></select></label><label>Pekan dan materi<select data-x="w"></select></label><p data-x="note" role="status"></p>';
 box.querySelectorAll('select').forEach(s=>s.style.cssText='width:100%;padding:8px;font:inherit');
 first.before(box);
 const q=n=>box.querySelector('[data-x="'+n+'"]');
 const set=(n,v)=>{const e=root.querySelector('[data-m="'+n+'"]');if(e)e.value=v};
 let data={};
 const options=(sel,placeholder,list)=>{sel.replaceChildren(new Option(placeholder,''),...list.map(([t,v])=>new Option(t,v)))};
 q('k').onchange=()=>{options(q('m'),'Pilih mapel',Object.keys(data[q('k').value]||{}).map(m=>[m,m]));options(q('w'),'Pilih pekan',[])};
 q('m').onchange=()=>options(q('w'),'Pilih pekan',((data[q('k').value]||{})[q('m').value]||[]).map((r,i)=>[r[0]+' · '+r[1],i]));
 q('w').onchange=()=>{
  if(q('w').value==='')return;
  const k=+q('k').value,r=data[k][q('m').value][+q('w').value];
  set('mapel',q('m').value);set('kelas',ROMAN[k]);set('fase','Fase '+'AABBCC'[k-1]+' / Kelas '+ROMAN[k]);set('materi',r[1]);set('tp',r[2]);set('semester','2');set('ta','2026/2027');
  q('note').textContent=r[2]?'Materi dan tujuan pembelajaran sudah terisi.':'Materi ini belum ada di ATP. Isi tujuan pembelajaran sendiri.';
 };
 options(q('m'),'Pilih mapel',[]);options(q('w'),'Pilih pekan',[]);
 fetch('cq-rpm-data.json?v=1').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{data=d}).catch(()=>{q('note').textContent='Data LP belum bisa dimuat. Isi manual dulu.'});
};
})();
