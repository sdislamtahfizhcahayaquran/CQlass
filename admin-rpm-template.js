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
  block(h,t=>{const ts=all(t,'t'),end=ts.findIndex(e=>e.textContent.includes('Tanggal'));ts.slice(0,end<0?ts.length:end).forEach((e,i)=>e.textContent=i?'':'Pertemuan '+(n+1)+': '+pt.judul+' ');const tg=String(m.tanggal||'').split('|')[n];if(tg&&end>=0)ts.slice(end).forEach((e,i)=>e.textContent=i?'':'Tanggal: '+tg)});gap();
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
// Rubrik selalu 4 tingkat; bila AI menyusun per aspek, deskripsinya digabung per tingkat.
const LEVELS=['Baik Sekali','Baik','Cukup','Perlu Bimbingan'];
function fixRubric(d){(d.pertemuan||[]).forEach(p=>{
 const r=[].concat(p.rubrik||[]);if(LEVELS.every((l,i)=>r[i]?.kategori===l))return;
 const out=LEVELS.map(()=>[]);
 r.forEach(a=>{const t=String(a.kriteria||''),hit=[...t.matchAll(/(Baik Sekali|Perlu Bimbingan|Cukup|Baik)\s*:/g)];
  if(!hit.length){const i=LEVELS.indexOf(a.kategori);if(i>=0)out[i].push(t);return}
  hit.forEach((h,n)=>out[LEVELS.indexOf(h[1])].push(a.kategori+': '+t.slice(h.index+h[0].length,hit[n+1]?.index).trim().replace(/[;,.]+$/,'')))});
 p.rubrik=LEVELS.map((l,i)=>({kategori:l,kriteria:out[i].join('; ')}));
})}
// Sampul dijadikan satu gambar utuh supaya tidak bergeser di aplikasi apa pun.
async function coverImage(m){
 const img=new Image();img.src='cq-rpm-cover.jpg?v=1';
 await img.decode().catch(()=>{throw Error('Gambar sampul belum diunggah')});
 const c=document.createElement('canvas'),W=c.width=img.naturalWidth,H=c.height=img.naturalHeight,g=c.getContext('2d');
 g.drawImage(img,0,0);g.fillStyle='#000';g.textAlign='right';
 const write=(t,y,size,right)=>{let px=W*size;do{g.font='bold '+px+'px Poppins,Tahoma,sans-serif';px-=1}while(g.measureText(t).width>W*.7&&px>12);g.fillText(t,W*right,H*y)};
 write('Semester '+m.semester,.538,.05,.962);write('TA '+m.ta,.585,.05,.962);
 write(m.guru,.755,.042,.936);write(m.kelas,.802,.042,.936);write(String(m.mapel).toUpperCase(),.849,.042,.936);
 return new Promise(ok=>c.toBlob(ok,'image/jpeg',.92));
}
async function addCover(zip,xml,m){
 zip.file('word/media/cqcover.jpg',await coverImage(m));
 const rp='word/_rels/document.xml.rels';
 zip.file(rp,(await zip.file(rp).async('string')).replace('</Relationships>','<Relationship Id="rIdCqCover" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/cqcover.jpg"/></Relationships>'));
 const ct='[Content_Types].xml';let t=await zip.file(ct).async('string');
 if(!/Extension="jpg"/i.test(t))zip.file(ct,t.replace('</Types>','<Default Extension="jpg" ContentType="image/jpeg"/></Types>'));
 const A='http://schemas.openxmlformats.org/drawingml/2006/main',PIC='http://schemas.openxmlformats.org/drawingml/2006/picture',cx=7560310,cy=10692130;
 const frag='<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="'+A+'" xmlns:pic="'+PIC+'"><w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="251700000" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:wrapNone/><wp:docPr id="9001" name="Sampul"/><a:graphic><a:graphicData uri="'+PIC+'"><pic:pic><pic:nvPicPr><pic:cNvPr id="9001" name="Sampul"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdCqCover"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>';
 const b=xml.getElementsByTagNameNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main','body')[0];
 const node=xml.importNode(new DOMParser().parseFromString(frag,'application/xml').documentElement,true);
 b.replaceChild(node,b.children[0]);b.children[1].remove();
}
async function buildDocx(m,d){
 await zipLib();
 const res=await fetch('cq-rpm-template.docx?v=2');if(!res.ok)throw Error('Template belum diunggah (HTTP '+res.status+')');
 const zip=await window.JSZip.loadAsync(await res.arrayBuffer());
 const swap={'Nurul N':m.guru,'VI':m.kelas,'MATEMATIKA':m.mapel.toUpperCase(),'Semester 2':'Semester '+m.semester,'TA 2026/2027':'TA '+m.ta};
 let doc=(await zip.file('word/document.xml').async('string')).replace(/(<w:t(?: [^>]*)?>)([^<]*)(<\/w:t>)/g,(all,a,t,b)=>Object.hasOwn(swap,t.trim())?a+x(swap[t.trim()])+b:all);
 const xml=new DOMParser().parseFromString(doc,'application/xml');body(m,d,xml);await addCover(zip,xml,m);
 zip.file('word/document.xml',new XMLSerializer().serializeToString(xml));
 const f=zip.file('word/footer1.xml');
 if(f){let first=true;zip.file('word/footer1.xml',(await f.async('string')).replace(/(<w:t(?: [^>]*)?>)([^<]*)(<\/w:t>)/g,(all,a,t,b)=>{if(!/RPP|Matematika|Fase|Tangram|Master/i.test(t))return all;const v=first?'RPP '+m.mapel+' '+m.fase+' – '+m.materi+' ':'';first=false;return a+x(v)+b}))}
 return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
const PCSS='.pv{background:#fff;color:#000;border:1px solid #bbb;padding:14px;font:13px/1.45 Tahoma,Arial,sans-serif;margin:8px 0;overflow-wrap:anywhere}.pv .cv{width:100%;display:block;margin-bottom:14px;min-height:40px}.pv .bar{color:#fff;font-weight:700;padding:6px 8px;margin:12px 0 6px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pv table{width:100%;border-collapse:collapse;margin:6px 0;table-layout:fixed}.pv td,.pv th{border:1px solid #8ea9c8;padding:5px;vertical-align:top;text-align:left}.pv th,.pv td.lb{font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pv .st{width:30%;text-align:center}.pv .st small{display:block;font-size:10px;font-weight:400}.pv ol,.pv ul{margin:0;padding-left:18px}.pv .or{color:#c55a11;font-weight:700;margin:8px 0 2px}.pv [contenteditable]:focus{outline:2px solid #e6a100;background:#fffbe8;color:#000}.pv .bar [contenteditable]{display:inline}.pv table{font-size:12px}.pv .st b{font-size:11px}.pv [contenteditable]{display:block;min-height:1.4em}.pv li [contenteditable]{display:inline-block;min-width:80%}';
function previewHtml(m,d){
 const ed=(v,p)=>'<span contenteditable="true" data-p="'+p+'">'+x(v)+'</span>';
 const items=(a,p,tag='ol')=>'<'+tag+'>'+[].concat(a||[]).map((v,i)=>'<li>'+ed(v,p+'.'+i)+'</li>').join('')+'</'+tag+'>';
 const bar=(t,c)=>'<div class="bar" style="background:#'+c+'">'+t+'</div>';
 const kv=rows=>'<table>'+rows.map(r=>'<tr><td class="lb" style="width:36%;background:#e7e0f1">'+r[0]+'</td><td>'+r[1]+'</td></tr>').join('')+'</table>';
 const k=d.kerangka||{},COL=[['2e75b6','deeaf6'],['548235','e2f0d9'],['c55a11','fbe5d6']];
 let h='<img class="cv" alt="Sampul RPM">'+bar('A. Identitas dan Rancangan Umum','1f4e79')+bar('1. Identitas','6b4c9a')+kv([['Mata Pelajaran',x(m.mapel)],['Fase / Kelas',x(m.fase)],['Materi',x(m.materi)],['Alokasi Waktu',x(m.pertemuan+' pertemuan × '+m.jp+' JP')]])
 +bar('2. Dimensi Profil Lulusan','6b4c9a')+items(d.dimensi,'dimensi')+bar('3. Tujuan Pembelajaran','6b4c9a')+ed(d.tujuan,'tujuan')
 +bar('4. Kerangka Pembelajaran','6b4c9a')+kv([['Praktik Pedagogis','praktik'],['Lingkungan Pembelajaran','lingkungan'],['Kemitraan Pembelajaran','kemitraan'],['Pemanfaatan Digital','digital']].map(r=>[r[0],ed(k[r[1]],'kerangka.'+r[1])]))
 +bar('B. Langkah-Langkah Pembelajaran','1f4e79');
 d.kerangka=k;
 [].concat(d.pertemuan||[]).forEach((pt,i)=>{
  const [c,f]=COL[i%3],p='pertemuan.'+i;pt.lembar=pt.lembar||{};
  const stage=(n,note,key)=>'<table><tr><td class="st" style="background:#'+f+';color:#'+c+'"><b>'+n+'</b><small>'+note+'</small></td><td>'+items(pt[key],p+'.'+key)+'</td></tr></table>';
  h+=bar('Pertemuan '+(i+1)+': '+ed(pt.judul,p+'.judul')+(String(m.tanggal||'').split('|')[i]?'<br><small>Tanggal: '+x(String(m.tanggal).split('|')[i])+'</small>':''),c)+stage('Memahami','Berkesadaran, Bermakna, Menggembirakan','memahami')+stage('Mengaplikasi','Bermakna, Menggembirakan','mengaplikasi')
  +'<div class="or">Lembar Aktivitas: '+ed(pt.lembar.judul,p+'.lembar.judul')+'</div>'+items(pt.lembar.langkah,p+'.lembar.langkah','ul')
  +'<div class="or">Rubrik Asesmen</div><table><tr>'+[].concat(pt.rubrik||[]).map(r=>'<th style="background:#deeaf6">'+x(r.kategori)+'</th>').join('')+'</tr><tr>'+[].concat(pt.rubrik||[]).map((r,j)=>'<td>'+ed(r.kriteria,p+'.rubrik.'+j+'.kriteria')+'</td>').join('')+'</tr></table>'
  +'<table><tr><td><b>Tindak lanjut asesmen</b>'+items(pt.tindak_lanjut,p+'.tindak_lanjut','ul')+'</td></tr></table>'+stage('Merefleksi','Berkesadaran, Bermakna','merefleksi');
 });
 h+=bar('C. Asesmen Pembelajaran','1f4e79')+'<table><tr><th>Jenis Asesmen</th><th>Teknik</th><th>Instrumen / Kegiatan</th></tr>'+[].concat(d.asesmen||[]).map((r,i)=>'<tr>'+['jenis','teknik','instrumen'].map(n=>'<td>'+ed(r[n],'asesmen.'+i+'.'+n)+'</td>').join('')+'</tr>').join('')+'</table>';
 return '<style>'+PCSS+'</style><div class="pv">'+h+'</div>';
}
const FIELDS=[['mapel','Mata pelajaran'],['kelas','Kelas (angka Romawi)','VI'],['fase','Fase / Kelas','Fase C / Kelas VI'],['materi','Materi'],['guru','Nama guru'],['semester','Semester','2'],['ta','Tahun ajaran','2026/2027'],['pertemuan','Jumlah pertemuan (1-3)','3'],['jp','JP per pertemuan','3']];
window.renderCqRpm=function(root){
 let data=null;
 root.innerHTML='<style>.cqr{max-width:900px;margin:auto;padding:16px}.cqr label{display:block;margin:6px 0;font-weight:700}.cqr input,.cqr textarea{width:100%;box-sizing:border-box;padding:8px;font:inherit;font-weight:400}.cqr button{padding:9px 14px;margin:4px 4px 4px 0}</style><div class="cqr"><button data-a="back">Beranda CQ AI</button><h2>RPM format sekolah</h2>'+FIELDS.map(f=>'<label>'+f[1]+'<input data-m="'+f[0]+'" value="'+x(f[2]||'')+'"></label>').join('')+'<label>Tujuan pembelajaran<textarea data-m="tp" rows="3"></textarea></label><label>Mau RPM yang seperti apa? (opsional)<textarea data-m="permintaan" rows="3" placeholder="Contoh: banyak game, belajar di luar kelas"></textarea></label><button data-a="gen">Buat RPM</button><p data-a="msg" role="status"></p><div data-a="edit"></div><div data-a="after" hidden><label>Mau diganti atau ditambah apa?<textarea data-a="ask" rows="2" placeholder="Contoh: tambahkan ide game di pertemuan 2"></textarea></label><button data-a="revise">Ubah dengan AI</button><button data-a="word">Simpan Word</button><button data-a="pdf">Simpan PDF</button></div></div>';
 const q=a=>root.querySelector('[data-a="'+a+'"]');
 const meta=()=>Object.fromEntries([...root.querySelectorAll('[data-m]')].map(e=>[e.dataset.m,e.value.trim()]));
 // Pratinjau seperti halaman template; teks diketik langsung di tempatnya.
 let coverUrl='';
 const draw=async()=>{
  const m=meta();q('edit').innerHTML=previewHtml(m,data);q('after').hidden=false;
  q('edit').oninput=e=>{const path=e.target.dataset.p;if(!path)return;const k=path.split('.'),last=k.pop();k.reduce((o,i)=>o[i],data)[last]=e.target.innerText.trim()};
  try{URL.revokeObjectURL(coverUrl);coverUrl=URL.createObjectURL(await coverImage(m));const c=q('edit').querySelector('.cv');if(c)c.src=coverUrl}catch(e){q('msg').textContent=e.message}
 };
 const ai=async(btn,extra)=>{
  const m=meta();if(!m.mapel||!m.materi||!m.tp){q('msg').textContent='Isi mata pelajaran, materi, dan tujuan pembelajaran.';return}
  btn.disabled=true;q('msg').textContent='Menyusun RPM, bisa sampai 2 menit…';
  try{
   const r=await fetch(SUPABASE_URL+'/functions/v1/cq-rpm',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+SUPABASE_PUBLISHABLE_KEY,'x-session-token':typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token')},body:JSON.stringify({meta:{...m,guru:undefined},...extra})});
   const j=await r.json().catch(()=>({}));if(!r.ok||!j.success)throw Error(j.error||'HTTP '+r.status);
   data=j.rpm;fixRubric(data);draw();q('msg').textContent='Selesai. Periksa dan edit, lalu unduh.';
  }catch(e){q('msg').textContent='Gagal: '+e.message}finally{btn.disabled=false}
 };
 q('gen').onclick=()=>ai(q('gen'),{});
 q('revise').onclick=()=>{const s=q('ask').value.trim();if(s)ai(q('revise'),{current:data,instruction:s})};
 q('word').onclick=async()=>{try{const m=meta(),a=document.createElement('a');a.href=URL.createObjectURL(await buildDocx(m,data));a.download=['RPM',m.mapel,'Kelas-'+m.kelas,m.materi].join('_').replace(/[\\/:*?"<>|]+/g,'').replace(/\s+/g,'-')+'.docx';a.click()}catch(e){q('msg').textContent='Gagal: '+e.message}};
 q('pdf').onclick=()=>{const w=window.open('','_blank');if(!w){q('msg').textContent='Izinkan pop-up untuk menyimpan PDF.';return}const m=meta(),name=['RPM',m.mapel,'Kelas-'+m.kelas,m.materi].join('_').replace(/\s+/g,'-');w.document.write('<!doctype html><meta charset="utf-8"><title>'+x(name)+'</title><style>@page{size:A4;margin:12mm}body{margin:0}.pv{border:0!important;padding:0!important}.pv .cv{break-after:page;margin:0;max-height:270mm;object-fit:contain}.pv table,.pv .bar{break-inside:avoid}</style>'+q('edit').innerHTML.replace(/ contenteditable="true"/g,''));w.document.close();const img=w.document.querySelector('.cv'),go=()=>setTimeout(()=>{w.focus();w.print()},300);img&&!img.complete?img.onload=go:go()};
 q('back').onclick=()=>window.renderAdminRpmAiLab(root);
};
window.cqRpmBuildDocx=buildDocx;window.cqRpmPreview=previewHtml;window.cqRpmFixRubric=fixRubric;
})();
