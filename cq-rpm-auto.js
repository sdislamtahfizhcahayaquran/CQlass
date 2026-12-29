(function(){
'use strict';
const base=window.renderCqRpm;if(!base)return;
const ROMAN=['','I','II','III','IV','V','VI'];
window.renderCqRpm=function(root){
 base(root);
 const first=root.querySelector('[data-m="mapel"]')?.closest('label');if(!first)return;
 const box=document.createElement('div');
 box.innerHTML='<label>Kelas<select data-x="k"><option value="">Pilih kelas</option>'+[1,2,3,4,5,6].map(n=>'<option value="'+n+'">Kelas '+n+'</option>').join('')+'</select></label><label>Mata pelajaran (dari LP)<select data-x="m"></select></label><label>Pekan dan materi<select data-x="w"></select></label><div data-x="r"></div><p data-x="note" role="status"></p><input type="hidden" data-m="tanggal">';
 box.querySelectorAll('select').forEach(s=>s.style.cssText='width:100%;padding:8px;font:inherit');
 first.before(box);
 const q=n=>box.querySelector('[data-x="'+n+'"]');
 const set=(n,v)=>{const e=root.querySelector('[data-m="'+n+'"]');if(e)e.value=v};
 let data={};
 const options=(sel,placeholder,list)=>{sel.replaceChildren(new Option(placeholder,''),...list.map(([t,v])=>new Option(t,v)))};
 const BULAN=['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'],HARI=['Senin','Selasa','Rabu','Kamis'];
 let jadwal={};
 // Senin pada pekan LP, misalnya "29 Maret - 2 April 2027".
 const senin=t=>{const a=t.toLowerCase().match(/(\d+)\s*([a-z]*)\s*[-–]\s*\d+\s*([a-z]+)\s*(\d{4})/);if(!a)return null;const d=new Date(+a[4],BULAN.indexOf(a[2]||a[3]),+a[1]);d.setDate(d.getDate()-(d.getDay()+6)%7);return d};
 const jadwalkan=()=>{
  set('tanggal','');if(q('w').value==='')return;
  const k=q('k').value,mapel=q('m').value,mulai=senin(data[k][mapel][+q('w').value][0]);
  const pilih=[...q('r').querySelectorAll('input:checked')].map(e=>({nama:e.value,sesi:jadwal[e.value][mapel]}));
  if(!pilih.length||!mulai){q('note').textContent='Jadwal tidak tersedia. Isi pertemuan dan JP sendiri.';return}
  const n=Math.min(3,pilih[0].sesi.length);
  const tanggal=Array.from({length:n},(_,i)=>pilih.filter(p=>p.sesi[i]).map(p=>{const d=new Date(mulai);d.setDate(d.getDate()+p.sesi[i][0]);return p.nama+': '+HARI[p.sesi[i][0]]+', '+d.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}).join(' · '));
  set('pertemuan',n);set('jp',pilih[0].sesi[0][1]);set('tanggal',tanggal.join('|'));
  const beda=pilih.some(p=>p.sesi.length!==pilih[0].sesi.length||p.sesi.some((s,i)=>s[1]!==pilih[0].sesi[i]?.[1]));
  q('note').textContent=tanggal.join(' | ')+(pilih[0].sesi.length>3?' — Jadwal punya '+pilih[0].sesi.length+' pertemuan, RPM memuat 3. Periksa.':'')+(beda?' — Jumlah pertemuan atau JP rombel berbeda. Periksa.':'')+' Hari libur belum dikurangi otomatis.';
 };
 const rombel=()=>{const k=q('k').value,m=q('m').value;q('r').replaceChildren(...Object.keys(jadwal).filter(n=>k&&n.startsWith(k)&&jadwal[n][m]).sort().map(n=>{const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=n;c.checked=true;c.style.width='auto';c.onchange=jadwalkan;l.append(c,' Kelas '+n);l.style.fontWeight='400';return l}))};
 q('k').onchange=()=>{q('r').replaceChildren();options(q('m'),'Pilih mapel',Object.keys(data[q('k').value]||{}).map(m=>[m,m]));options(q('w'),'Pilih pekan',[])};
 q('m').onchange=()=>(rombel(),options(q('w'),'Pilih pekan',((data[q('k').value]||{})[q('m').value]||[]).map((r,i)=>[r[0]+' · '+r[1],i])));
 q('w').onchange=()=>{
  if(q('w').value==='')return;
  const k=+q('k').value,r=data[k][q('m').value][+q('w').value];
  set('mapel',q('m').value);set('kelas',ROMAN[k]);set('fase','Fase '+'AABBCC'[k-1]+' / Kelas '+ROMAN[k]);set('materi',r[1]);set('tp',r[2]);set('semester','2');set('ta','2026/2027');
  q('note').textContent=r[2]?'Materi dan tujuan pembelajaran sudah terisi.':'Materi ini belum ada di ATP. Isi tujuan pembelajaran sendiri.';
  const info=q('note').textContent;jadwalkan();q('note').textContent=info+' '+q('note').textContent;
 };
 options(q('m'),'Pilih mapel',[]);options(q('w'),'Pilih pekan',[]);
 fetch('cq-rpm-jadwal.json?v=1').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{jadwal=d}).catch(()=>{q('note').textContent='Data jadwal belum bisa dimuat.'});
 fetch('cq-rpm-data.json?v=1').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{data=d}).catch(()=>{q('note').textContent='Data LP belum bisa dimuat. Isi manual dulu.'});
};
})();
