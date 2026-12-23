/* CQ AI - tampilan tahap 1 (belum tersambung AI). Hanya untuk role guru dan walas. */
(function(){
'use strict';
const ROLES=['guru','walas'];
const role=()=>{try{return String(currentUser?.role||'').trim().toLowerCase()}catch(e){return ''}};
const CSS=`
#cqai{font-family:'Plus Jakarta Sans',Tahoma,sans-serif;color:#0F2318}
#cqai h1{margin:0 0 16px;font-size:28px;color:#17512F}
#cqai .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;margin-bottom:18px}
#cqai .card-ai{min-height:84px;border:2px solid transparent;border-radius:16px;font:inherit;font-weight:700;color:#0F2318;cursor:pointer;box-shadow:0 8px 20px rgba(23,81,47,.10)}
#cqai .card-ai.on{border-color:#17512F}
#cqai .card-ai:disabled{cursor:default;color:#5C6B61}
#cqai .cols{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start}
#cqai .box{background:#fff;border:1px solid #E6E0D2;border-radius:16px;overflow:hidden;min-width:0}
#cqai .box h2{margin:0;padding:12px 20px;background:#E3F0E4;color:#17512F;font-size:17px}
#cqai .in{padding:18px 20px;display:flex;flex-direction:column;gap:12px}
#cqai label{display:flex;flex-direction:column;gap:5px;font-weight:700;font-size:14px}
#cqai input,#cqai select,#cqai textarea{font:inherit;font-weight:400;padding:10px 12px;border:1px solid #C9CFC9;border-radius:8px;background:#fff;width:100%;box-sizing:border-box}
#cqai .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#cqai .go{min-height:48px;border:0;border-radius:12px;background:linear-gradient(135deg,#2C7A48,#124326);color:#fff;font:inherit;font-weight:700;cursor:pointer}
#cqai .draf{white-space:pre-wrap;line-height:1.7;outline:none;min-height:240px}
#cqai .note{font-size:13px;color:#5C6B61}`;
const opt=a=>a.map(x=>`<option>${x}</option>`).join('');
const field=(label,html)=>`<label>${label}${html}</label>`;
let mode='rpm';
function form(){
  let h=field('Kelas','<select id="ai-kelas">'+opt(['Kelas 1','Kelas 2','Kelas 3','Kelas 4','Kelas 5','Kelas 6'])+'</select>')
   +field('Mata Pelajaran','<input id="ai-mapel" placeholder="Contoh: Matematika">')
   +field('Bahasa','<select id="ai-bahasa">'+opt(['Indonesia','English','Arabic','Indo - English','Indo - Arabic'])+'</select>');
  if(mode==='rpm') h+=field('Topik','<input id="ai-topik">')+field('Tujuan Pembelajaran','<textarea id="ai-tp" rows="3"></textarea>');
  else h+=field('Jenis','<select id="ai-jenis">'+opt(['Ulangan TP','ASAS (semua TP)'])+'</select>')
   +field('Tujuan Pembelajaran (satu per baris)','<textarea id="ai-tp" rows="3"></textarea>')
   +'<div class="grid2">'+[['pg','Pilihan ganda',10],['pgk','Ganda kompleks',5],['isian','Isian',5],['esai','Esai',5]].map(x=>field(x[1],`<input type="number" min="0" id="ai-${x[0]}" value="${x[2]}">`)).join('')+'</div>'
   +field('Level kognitif','<select id="ai-level">'+opt(['Campuran LOTS dan HOTS','LOTS (C1-C3)','HOTS (C4-C6)'])+'</select>')
   +field('Pelaksanaan','<select id="ai-mode">'+opt(['Cetak','Ujian online'])+'</select>');
  return h+field('Diferensiasi (opsional)','<input id="ai-dif" placeholder="Tulis kriterianya">')+field('Ayat / Hadits','<textarea id="ai-dalil" rows="2" placeholder="Salin dalil yang sudah diperiksa"></textarea>');
}
function draft(){
  const v=id=>(document.getElementById('ai-'+id)?.value||'').trim()||'-';
  let t=(mode==='rpm'?'RENCANA PEMBELAJARAN MENDALAM':'KISI-KISI ASESMEN')+`\n\nKelas: ${v('kelas')}\nMata pelajaran: ${v('mapel')}\nBahasa: ${v('bahasa')}\n`;
  t+=mode==='rpm'?`Topik: ${v('topik')}\n\nTujuan Pembelajaran\n${v('tp')}\n\nKegiatan Awal\n\nKegiatan Inti (visual, audio, kinestetik)\n\nPenutup\n\nAsesmen\n`
    :`Jenis: ${v('jenis')}\nPelaksanaan: ${v('mode')}\n\nTujuan Pembelajaran\n${v('tp')}\n\nKomposisi: PG ${v('pg')}, ganda kompleks ${v('pgk')}, isian ${v('isian')}, esai ${v('esai')}\nLevel: ${v('level')}\n`;
  t+=`\nDiferensiasi: ${v('dif')}\n\n4 Pilar CQ\nQur'anic Foundation, Academic Excellence, Bilingual Education, Entrepreneur Leader\n\nAyat / Hadits\n${v('dalil')}`;
  document.getElementById('ai-draf').textContent=t;
}
function show(){
  if(!ROLES.includes(role()))return;
  const c=document.getElementById('content');if(!c)return;
  c.innerHTML=`<div id="cqai"><h1>CQ AI · Ruang Guru</h1><div class="cards">${[['rpm','Rencana Pembelajaran','#DCF0DA'],['slide','Slide (segera)','#D3E7FB'],['asesmen','Asesmen','#FBD9CA'],['game','Game Edukasi (segera)','#FBE7B5']].map(x=>`<button type="button" class="card-ai${mode===x[0]?' on':''}" data-mode="${x[0]}" style="background:linear-gradient(135deg,#fff,${x[2]})"${x[1].includes('segera')?' disabled':''}>${x[1]}</button>`).join('')}</div>
  <div class="cols"><section class="box" style="flex:1 1 300px"><h2>Pengaturan</h2><div class="in">${form()}<button type="button" class="go" id="ai-go">Buat Kerangka Draf</button><div class="note">AI belum tersambung. Tombol ini hanya menyusun kerangka dari isian di atas.</div></div></section>
  <section class="box" style="flex:2 1 380px"><h2>Pratinjau Draf</h2><div class="in"><div class="draf" id="ai-draf" contenteditable="true">Isi pengaturan, lalu tekan Buat Kerangka Draf.</div><button type="button" class="go" id="ai-copy">Salin Draf</button></div></section></div></div>`;
  c.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;show()});
  c.querySelector('#ai-go').onclick=draft;
  c.querySelector('#ai-copy').onclick=e=>navigator.clipboard.writeText(c.querySelector('#ai-draf').innerText).then(()=>e.target.textContent='Tersalin');
}
function mount(){
  const s=document.getElementById('sidebar');
  if(!s||!ROLES.includes(role())||document.getElementById('nav-cqai'))return;
  const d=document.createElement('div');d.id='nav-cqai';d.className='nav-item';d.textContent='CQ AI';
  d.onclick=()=>{if(!ROLES.includes(role()))return;try{activeModule='cq-ai'}catch(e){}s.querySelectorAll('.nav-item.active').forEach(x=>x.classList.remove('active'));d.classList.add('active');show()};
  try{if(activeModule==='cq-ai')d.classList.add('active')}catch(e){}
  s.appendChild(d);
}
function start(){
  const s=document.getElementById('sidebar');if(!s)return;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  new MutationObserver(mount).observe(s,{childList:true});mount();
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start();
})();
