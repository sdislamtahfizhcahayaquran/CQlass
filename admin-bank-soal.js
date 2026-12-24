(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const frac=h=>h.replace(/\{(\w+)\/(\w+)\}/g,'<span class="fr"><span>$1</span><span>$2</span></span>');
const CSS='body{font-family:Tahoma,sans-serif;font-size:11pt;color:#000}h2,h3{text-align:center;margin:4pt}table{border-collapse:collapse;width:100%;margin:8pt 0}td,th{border:1px solid #000;padding:4pt;vertical-align:top}th{background:#d9eaf7}[dir=auto]{unicode-bidi:plaintext}.fr{display:inline-block;text-align:center;vertical-align:middle}.fr span{display:block;padding:0 3px}.fr span+span{border-top:1px solid}:lang(ar),.ar{font-family:"LPMQ Isep Misbah",Amiri,"Traditional Arabic",serif;font-size:18pt;line-height:2.2}';
// Teks Arab diberi font mushaf dan ukuran lebih besar.
const rich=t=>frac(esc(t)).replace(/[\u0600-\u06FF][\u0600-\u06FF\s]*/g,'<span class="ar" lang="ar">$&</span>');
async function api(body){
 const r=await fetch(SUPABASE_URL+'/functions/v1/cq-bank-soal',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+SUPABASE_PUBLISHABLE_KEY,'x-session-token':typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token')},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok||!d.success)throw Error(d.error||'HTTP '+r.status);return d;
}
const FIELDS=[['mapel','Mata pelajaran'],['kelas','Kelas/fase'],['jenjang','Jenjang','SD'],['kurikulum','Kurikulum','Merdeka'],['semester','Semester/tahun','Ganjil / 2026-2027'],['waktu','Alokasi waktu','60 menit'],['penyusun','Penyusun'],['jumlah','Jumlah soal per bentuk','PG 10, PGK 5, ISIAN 5, URAIAN 5']];
const COLS=[['tp','Tujuan Pembelajaran'],['materi','Materi Pokok'],['indikator','Indikator soal'],['level','Level'],['bentuk','Bentuk'],['skor','Skor']];
window.renderCqBankSoal=function(root){
 if(!root||typeof currentUser==='undefined'||String(currentUser?.role).toLowerCase()!=='admin')return;
 let id=null,items=[],dirty=false;
 const discard=()=>!dirty||confirm('Perubahan belum disimpan. Lanjutkan dan buang perubahan?');
 root.innerHTML='<style>.cqb{max-width:1100px;margin:auto;padding:16px}.cqb label{display:block;margin:6px 0;font-weight:700}.cqb input,.cqb select,.cqb textarea{width:100%;box-sizing:border-box;padding:8px;font:inherit;font-weight:400}.cqb button{padding:9px 14px;margin:4px 4px 4px 0}.cqb .q{border:1px solid #cbd8d0;border-radius:10px;padding:12px;margin:10px 0;background:#fff;color:#000}</style><div class="cqb"><button data-a="back">Kembali ke CQ AI</button><h2>Kisi-Kisi dan Bank Soal</h2><label>Buka yang tersimpan<select data-a="saved"><option value="">Baru</option></select></label>'
 +FIELDS.map(([k,l,v])=>'<label>'+l+'<input data-m="'+k+'" value="'+esc(v||'')+'"></label>').join('')
 +'<label>Bahasa<select data-m="bahasa"><option>Indonesia</option><option>English</option><option>Arab</option><option>Indonesia + English</option><option>Indonesia + Arab</option></select></label><label>Tujuan pembelajaran dan materi (satu per baris)<textarea data-m="tp" rows="5"></textarea></label><button data-a="gen">Buat kisi-kisi dan soal</button><p data-a="msg" role="status"></p><div data-a="list"></div><div data-a="tools" hidden><button data-a="save">Simpan ke bank soal</button><button data-a="kisi-word">Kisi-kisi Word</button><button data-a="kisi-pdf">Kisi-kisi PDF</button><button data-a="soal-word">Soal Word</button><button data-a="soal-pdf">Soal PDF</button><button data-a="kunci-pdf">Kunci PDF</button></div></div>';
 const page=root.querySelector('.cqb');
 const q=a=>page.querySelector('[data-a="'+a+'"]');
 const msg=t=>q('msg').textContent=t;
 const meta=()=>Object.fromEntries([...page.querySelectorAll('[data-m]')].map(e=>[e.dataset.m,e.value]));
 page.addEventListener('input',e=>{if(!e.target.matches('[data-a="saved"]'))dirty=true});
 const check=rows=>{
  if(!Array.isArray(rows)||!rows.length||rows.length>60||rows.some(x=>!x||typeof x.soal!=='string'||(x.opsi!=null&&!Array.isArray(x.opsi))))throw Error('Periksa format soal dan jumlahnya (1–60).');
  return rows;
 };
 const draw=()=>{
  q('list').innerHTML=items.map((x,i)=>'<div class="q"><b>Soal '+(i+1)+'</b>'+[...COLS,['soal','Soal'],['opsi','Pilihan (satu per baris)'],['kunci','Kunci']].map(([k,l])=>'<label>'+l+'<textarea dir="auto" data-i="'+i+'" data-k="'+k+'" rows="'+(k==='soal'||k==='opsi'?4:1)+'">'+esc(k==='opsi'?(x.opsi||[]).join('\n'):x[k])+'</textarea></label>').join('')+'<label><input type="checkbox" style="width:auto" data-ok="'+i+'"'+(x.disetujui?' checked':'')+'> Disetujui guru</label><button data-del="'+i+'">Hapus soal</button></div>').join('');
  q('tools').hidden=!items.length;
 };
 q('list').oninput=e=>{const t=e.target,x=items[t.dataset.i??t.dataset.ok];if(!x)return;if(t.dataset.ok!==undefined)x.disetujui=t.checked;else {x.disetujui=false;q('list').querySelector('[data-ok="'+t.dataset.i+'"]').checked=false;x[t.dataset.k]=t.dataset.k==='opsi'?t.value.split('\n').filter(Boolean):t.value}};
 q('list').onclick=e=>{const i=e.target.dataset.del;if(i!==undefined){dirty=true;items.splice(+i,1);draw()}};
 const run=async(btn,text,fn)=>{page.inert=true;msg(text);try{await fn()}catch(e){msg('Gagal: '+e.message)}finally{page.inert=false;q('saved').value=id??''}};
 q('gen').onclick=()=>{if(!meta().mapel.trim()||!meta().tp.trim())return msg('Isi mata pelajaran dan tujuan pembelajaran.');if(items.length&&!confirm('Ganti soal yang tampil dengan yang baru?'))return;run(q('gen'),'Menyusun soal, bisa sampai 2 menit…',async()=>{items=check((await api({action:'generate',meta:meta()})).items);id=null;dirty=true;items.forEach(x=>x.disetujui=false);draw();msg(items.length+' soal dibuat. Periksa sebelum disimpan.')})};
 q('save').onclick=()=>run(q('save'),'Menyimpan…',async()=>{check(items);
 const m=meta();
 if(!m.mapel.trim()||!m.tp.trim()||items.some(x=>!x.soal.trim()))throw Error('Lengkapi mapel, TP, dan teks soal.');
 id=(await api({action:'save',id,meta:m,items})).id;
 dirty=false;
 upsert(id,m,new Date().toISOString());msg('Tersimpan.')});
 q('saved').onchange=()=>{if(!discard()){q('saved').value=id??'';return}
 if(!q('saved').value){id=null;items=[];dirty=false;page.querySelectorAll('[data-m]').forEach(e=>e.value=e.tagName==='SELECT'?e.options[0].value:e.defaultValue);draw();msg('');return}run(q('saved'),'Memuat…',async()=>{const s=(await api({action:'get',id:q('saved').value})).set;items=check(s.items);id=s.id;dirty=false;page.querySelectorAll('[data-m]').forEach(e=>e.value=s.meta[e.dataset.m]??'');draw();msg('')})};
 q('back').onclick=()=>discard()&&window.renderAdminRpmAiLab(root);
 function doc(kind){
  const m=meta(),kop='<h2>SD ISLAM TAHFIZH CAHAYA QUR’AN</h2><p style="text-align:center">Jl. H. Dimun, Gg Merah Delima, Kp. Sidamukti 01/01, Sukmajaya – Depok, Jawa Barat</p><hr>';
  const info='<table>'+[...FIELDS.slice(0,7)].map(([k,l])=>'<tr><th>'+l+'</th><td>'+esc(m[k])+'</td></tr>').join('')+'</table>';
  let body;
  if(kind==='kisi')body='<h3>KISI-KISI '+esc(m.mapel)+'</h3>'+info+'<table><tr><th>No</th>'+COLS.map(c=>'<th>'+c[1]+'</th>').join('')+'<th>Kunci</th></tr>'+items.map((x,i)=>'<tr><td>'+(i+1)+'</td>'+[...COLS,['kunci']].map(([k])=>'<td dir="auto">'+rich(x[k])+'</td>').join('')+'</tr>').join('')+'</table>';
  else if(kind==='kunci')body='<h3>KUNCI JAWABAN '+esc(m.mapel)+'</h3><table><tr><th>No</th><th>Kunci</th><th>Skor</th></tr>'+items.map((x,i)=>'<tr><td>'+(i+1)+'</td><td dir="auto">'+rich(x.kunci)+'</td><td>'+esc(x.skor)+'</td></tr>').join('')+'</table>';
  else body='<h3>'+esc(m.mapel)+' - Kelas '+esc(m.kelas)+'</h3><p>Nama: ........................ &nbsp; Waktu: '+esc(m.waktu)+'</p>'+items.map((x,i)=>'<div dir="auto"><p><b>'+(i+1)+'.</b> '+rich(x.soal)+'</p>'+(x.opsi||[]).map((o,n)=>'<p style="margin-left:18pt">'+'ABCD'[n]+'. '+rich(o)+'</p>').join('')+'</div>').join('');
  return '<!doctype html><meta charset="utf-8"><style>@page{size:A4'+(kind==='kisi'?' landscape':'')+';margin:1.5cm}'+CSS+'</style>'+kop+body;
 }
 for(const kind of ['kisi','soal','kunci'])for(const type of ['word','pdf']){
  const b=q(kind+'-'+type);if(!b)continue;
  b.onclick=()=>{
   if(type==='pdf'){const w=window.open('','_blank');if(!w)return msg('Izinkan pop-up untuk membuat PDF.');w.document.write(doc(kind));w.document.close();setTimeout(()=>{w.focus();w.print()},500);return}
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',doc(kind)],{type:'application/msword'}));a.download=kind+'-'+meta().mapel+'.doc';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
 }
 function upsert(key,m,date){
  const field=q('saved'),label=[m.mapel,m.kelas,date.slice(0,10)].join(' · ');
  const existing=Array.from(field.options).find(o=>o.value===String(key));
  if(existing)existing.text=label;else field.add(new Option(label,key));
 }
 api({action:'list'}).then(d=>d.sets.forEach(s=>upsert(s.id,s.meta,s.updated_at))).catch(e=>msg('Daftar gagal dimuat: '+e.message));
};
// Tab Asesmen di CQ AI membuka halaman ini.
const base=window.renderAdminRpmAiLab;
window.renderAdminRpmAiLab=function(root){base(root);const b=root?.querySelector('[data-view="assessment"]');if(b)b.onclick=()=>window.renderCqBankSoal(root)};
})();
