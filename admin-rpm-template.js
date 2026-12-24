(function(){
'use strict';
const x=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Blok asli template dipakai sebagai cetakan; hanya teksnya yang diganti.
const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const all=(e,n)=>[...e.getElementsByTagNameNS(NS,n)];
const kids=(e,n)=>[...e.children].filter(c=>c.localName===n);
const textOf=e=>all(e,'t').map(t=>t.textContent).join('');
// Ganti isi satu paragraf dengan gaya run pertamanya.
function para(proto,text,plain){
 const p=proto.cloneNode(true),d=p.ownerDocument,run=all(p,'r').find(r=>all(r,'t').length),rPr=run&&kids(run,'rPr')[0];
 [...p.children].forEach(c=>{if(c.localName!=='pPr')c.remove()});
 const pPr=kids(p,'pPr')[0];
 if(plain&&pPr)kids(pPr,'numPr').forEach(n=>n.remove());
 const r=d.createElementNS(NS,'w:r'),t=d.createElementNS(NS,'w:t');
 if(rPr)r.append(rPr.cloneNode(true));
 t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=String(text??'');r.append(t);p.append(r);return p;
}
function cell(tc,lines,{head=false,numbered=false}={}){
 const ps=kids(tc,'p'),first=ps.find(textOf)||ps[0],item=ps.find((p,i)=>i>0&&textOf(p))||first;
 const out=(Array.isArray(lines)?lines:[lines]).map((l,i)=>head&&i===0?para(first,l):para(head?item:first,numbered?(i+1)+'. '+l:l,numbered));
 [...tc.children].forEach(c=>{if(c.localName!=='tcPr')c.remove()});tc.append(...out);
}
const cells=(tbl,r)=>kids(kids(tbl,'tr')[r],'tc');
function body(m,d,doc){
 const root=all(doc,'body')[0],src=[...root.children],sect=src.find(e=>e.localName==='sectPr');
 const out=[src[0],src[1]];
 const copy=i=>src[i].cloneNode(true);
 const gap=()=>out.push(copy(4));
 const block=(i,fn)=>{const e=copy(i);fn&&fn(e);out.push(e);return e};
 const box=(i,lines,opt)=>{block(i,t=>cell(cells(t,0)[0],lines,opt));gap()};
 const pairs=(i,values)=>{block(i,t=>values.forEach((v,r)=>cell(cells(t,r)[1],v??'')));gap()};
 // Tabel dengan baris kepala; baris isi diperbanyak dari baris kedua.
 const grid=(i,head,rows)=>{block(i,t=>{const trs=kids(t,'tr'),proto=trs[1].cloneNode(true);trs.slice(1).forEach(r=>r.remove());head&&kids(trs[0],'tc').forEach((c,n)=>cell(c,head[n]));rows.forEach(v=>{const tr=proto.cloneNode(true);kids(tr,'tc').forEach((c,n)=>cell(c,v[n]??''));t.append(tr)})});gap()};
 block(2);box(3,'1. Identitas');
 pairs(5,[m.mapel,m.fase,m.materi,m.pertemuan+' pertemuan × '+m.jp+' JP']);
 box(7,'2. Dimensi Profil Lulusan');box(9,d.dimensi||[],{numbered:true});
 box(11,'3. Tujuan Pembelajaran');box(13,d.tujuan);
 box(15,'4. Kerangka Pembelajaran');
 const k=d.kerangka||{};pairs(17,[k.praktik,k.lingkungan,k.kemitraan,k.digital]);
 block(19);
 const SET=[[20,22,24,42],[45,47,49,60],[63,65,67,109]];
 (d.pertemuan||[]).forEach((pt,n)=>{
  const [h,a,b,c]=SET[n%3];
  if(n)block(44);
  block(h,t=>{const ts=all(t,'t'),end=ts.findIndex(e=>e.textContent.includes('Tanggal'));ts.slice(0,end<0?ts.length:end).forEach((e,i)=>e.textContent=i?'':'Pertemuan '+(n+1)+': '+pt.judul+' ')});gap();
  const stage=(i,list)=>{block(i,t=>cell(cells(t,0)[1],list||[],{numbered:true}));gap()};
  stage(a,pt.memahami);stage(b,pt.mengaplikasi);
  out.push(para(src[26],'Lembar Aktivitas: '+(pt.lembar?.judul||'')),para(src[27],'Langkah-langkah aktivitas:'),...(pt.lembar?.langkah||[]).map(l=>para(src[28],l)));
  gap();out.push(para(src[37],'Rubrik Asesmen'));
  grid(38,(pt.rubrik||[]).map(r=>r.kategori),[(pt.rubrik||[]).map(r=>r.kriteria)]);
  box(40,['Tindak lanjut asesmen',...(pt.tindak_lanjut||[])],{head:true});
  stage(c,pt.merefleksi);
 });
 out.push(para(src[111],'C. Asesmen Pembelajaran'));
 grid(112,null,(d.asesmen||[]).map(r=>[r.jenis,r.teknik,r.instrumen]));
 root.replaceChildren(...out,sect);
}
async function zipLib(){
 if(window.JSZip)return;
 await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=ok;s.onerror=()=>no(Error('Pustaka Word gagal dimuat'));document.head.append(s)});
}
async function buildDocx(m,d){
 await zipLib();
 const res=await fetch('cq-rpm-template.docx?v=2');if(!res.ok)throw Error('Template belum diunggah (HTTP '+res.status+')');
 const zip=await window.JSZip.loadAsync(await res.arrayBuffer());
 const swap={'Nurul N':m.guru,'VI':m.kelas,'MATEMATIKA':m.mapel.toUpperCase(),'Semester 2':'Semester '+m.semester,'TA 2026/2027':'TA '+m.ta};
 let doc=(await zip.file('word/document.xml').async('string')).replace(/(<w:t(?: [^>]*)?>)([^<]*)(<\/w:t>)/g,(all,a,t,b)=>Object.hasOwn(swap,t.trim())?a+x(swap[t.trim()])+b:all);
 const xml=new DOMParser().parseFromString(doc,'application/xml');body(m,d,xml);
 zip.file('word/document.xml',new XMLSerializer().serializeToString(xml));
 const f=zip.file('word/footer1.xml');
 if(f){let first=true;zip.file('word/footer1.xml',(await f.async('string')).replace(/(<w:t(?: [^>]*)?>)([^<]*)(<\/w:t>)/g,(all,a,t,b)=>{if(!/RPP|Matematika|Fase|Tangram|Master/i.test(t))return all;const v=first?'RPP '+m.mapel+' '+m.fase+' – '+m.materi+' ':'';first=false;return a+x(v)+b}))}
 return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
const FIELDS=[['mapel','Mata pelajaran'],['kelas','Kelas (angka Romawi)','VI'],['fase','Fase / Kelas','Fase C / Kelas VI'],['materi','Materi'],['guru','Nama guru'],['semester','Semester','2'],['ta','Tahun ajaran','2026/2027'],['pertemuan','Jumlah pertemuan (1-3)','3'],['jp','JP per pertemuan','3']];
window.renderCqRpm=function(root){
 let data=null;
 root.innerHTML='<style>.cqr{max-width:900px;margin:auto;padding:16px}.cqr label{display:block;margin:6px 0;font-weight:700}.cqr input,.cqr textarea{width:100%;box-sizing:border-box;padding:8px;font:inherit;font-weight:400}.cqr button{padding:9px 14px;margin:4px 4px 4px 0}</style><div class="cqr"><button data-a="back">Beranda CQ AI</button><h2>RPM format sekolah</h2>'+FIELDS.map(f=>'<label>'+f[1]+'<input data-m="'+f[0]+'" value="'+x(f[2]||'')+'"></label>').join('')+'<label>Tujuan pembelajaran<textarea data-m="tp" rows="3"></textarea></label><button data-a="gen">Buat RPM</button><p data-a="msg" role="status"></p><div data-a="edit"></div><div data-a="after" hidden><label>Minta perubahan<textarea data-a="ask" rows="2" placeholder="Contoh: tambahkan ide game di pertemuan 2"></textarea></label><button data-a="revise">Ubah dengan AI</button><button data-a="word">Unduh Word</button></div></div>';
 const q=a=>root.querySelector('[data-a="'+a+'"]');
 const meta=()=>Object.fromEntries([...root.querySelectorAll('[data-m]')].map(e=>[e.dataset.m,e.value.trim()]));
 // Setiap isian teks bisa diedit langsung sebelum diunduh.
 const draw=()=>{
  q('edit').replaceChildren();
  const walk=(obj,path)=>Object.entries(obj).forEach(([k,v])=>{
   const name=path+' '+(Array.isArray(obj)?+k+1:k.replace(/_/g,' '));
   if(v&&typeof v==='object')return walk(v,name);
   const l=document.createElement('label'),t=document.createElement('textarea');l.textContent=name.trim();t.rows=2;t.dir='auto';t.value=v??'';t.oninput=()=>obj[k]=t.value;l.append(t);q('edit').append(l);
  });
  walk(data,'');q('after').hidden=false;
 };
 const ai=async(btn,extra)=>{
  const m=meta();if(!m.mapel||!m.materi||!m.tp){q('msg').textContent='Isi mata pelajaran, materi, dan tujuan pembelajaran.';return}
  btn.disabled=true;q('msg').textContent='Menyusun RPM, bisa sampai 2 menit…';
  try{
   const r=await fetch(SUPABASE_URL+'/functions/v1/cq-rpm',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+SUPABASE_PUBLISHABLE_KEY,'x-session-token':typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token')},body:JSON.stringify({meta:{...m,guru:undefined},...extra})});
   const j=await r.json().catch(()=>({}));if(!r.ok||!j.success)throw Error(j.error||'HTTP '+r.status);
   data=j.rpm;draw();q('msg').textContent='Selesai. Periksa dan edit, lalu unduh.';
  }catch(e){q('msg').textContent='Gagal: '+e.message}finally{btn.disabled=false}
 };
 q('gen').onclick=()=>ai(q('gen'),{});
 q('revise').onclick=()=>{const s=q('ask').value.trim();if(s)ai(q('revise'),{current:data,instruction:s})};
 q('word').onclick=async()=>{try{const m=meta(),a=document.createElement('a');a.href=URL.createObjectURL(await buildDocx(m,data));a.download='RPM-'+m.mapel+'-'+m.kelas+'.docx';a.click()}catch(e){q('msg').textContent='Gagal: '+e.message}};
 q('back').onclick=()=>window.renderAdminRpmAiLab(root);
};
window.cqRpmBuildDocx=buildDocx;
})();
