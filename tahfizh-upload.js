/* CQlass — Upload Data Tahfizh bulanan (hanya Admin dan Kabid Qur'an; bukan guru tahfizh/partner).
   Guru tahfizh memakai aplikasi lain; rekap Excel-nya (sheet "Data Individu") diunggah di sini setiap bulan.
   Excel dibaca di browser, nama siswa dicocokkan per rombel, lalu hanya student_id yang dikirim ke server.
   % bulan terakhir dipakai Bintang Tahfizh di Rapor Semester (di atas 100% target LP = dapat bintang). */
(function(){
'use strict';
const ROLES=['admin','kabid_quran'],MOD='tahfizh-upload';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v||'').trim().toLowerCase().replace(/[\s-]+/g,'_');
const BULAN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
function user(){try{return typeof currentUser!=='undefined'?currentUser:null}catch(_){return null}}
function hasRole(){const u=user();return!!u&&[u.role,...(Array.isArray(u.roles)?u.roles:[])].map(norm).some(r=>ROLES.includes(r))}
async function api(action,payload={}){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),60000);try{const r=await fetch(`${SUPABASE_URL}/functions/v1/admin-academic-period/tahfizh-monthly`,{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+SUPABASE_PUBLISHABLE_KEY,'x-session-token':getAuthToken()},body:JSON.stringify({action,...payload}),signal:ctl.signal});const j=await r.json().catch(()=>({}));if(!r.ok||!j.success){const e=Error(j.error||'Gagal memproses data tahfizh.');e.status=r.status;throw e}return j}finally{clearTimeout(timer)}}
function loadXLSX(){return new Promise((ok,no)=>{if(window.XLSX)return ok();const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';s.onload=ok;s.onerror=()=>no(Error('Library Excel gagal dimuat. Periksa koneksi internet.'));document.head.appendChild(s)})}

/* ---------- Membaca Excel ---------- */
const hnorm=v=>String(v??'').replace(/\s+/g,' ').trim().toLowerCase();
const MONTH_OF={jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,ags:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
const num=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(String(v).replace(',','.'));return Number.isFinite(n)?n:null};
const txt=v=>{const s=String(v??'').trim();return s&&!/^data tidak ditemukan$/i.test(s)?s:''};
// rows = sheet_to_json(header:1). Hasil: {months:[{month_no,label,count}], records:[{jenjang,rombel,nama,musyrif,target_kelas,target_lp,m:{bulan:{...}}}]}
function parseRows(rows){
 const h=rows.findIndex(r=>Array.isArray(r)&&r.some(c=>hnorm(c)==='nama siswa'));if(h<0)throw Error('Kolom "Nama Siswa" tidak ditemukan. Pastikan sheet "Data Individu" dari rekap tahfizh.');
 const head=rows[h].map(hnorm),col=n=>head.indexOf(n);const C={jenjang:col('jenjang'),rombel:col('rombel'),nama:col('nama siswa'),musyrif:col('musyrif'),tk:col('target kelas'),lp:col('target lp')};
 if(C.rombel<0)throw Error('Kolom "Rombel" tidak ditemukan.');
 const blocks=[];head.forEach((c,i)=>{const m=c.match(/^%\s*pencapaian\s+([a-z]+)/);if(!m)return;const mo=MONTH_OF[m[1].slice(0,3)];if(!mo)return;const ok=head[i-5]&&head[i-5].startsWith('target');blocks.push({month_no:mo,p:i,ok})});
 if(!blocks.length)throw Error('Kolom "% Pencapaian <bulan>/LP" tidak ditemukan.');
 const records=[];for(const r of rows.slice(h+1)){if(!Array.isArray(r))continue;const nama=txt(r[C.nama]);if(!nama)continue;
  const rec={jenjang:C.jenjang>=0?txt(r[C.jenjang]):'',rombel:txt(r[C.rombel]),nama,musyrif:C.musyrif>=0?txt(r[C.musyrif]):'',target_kelas:C.tk>=0?num(r[C.tk]):null,target_lp:C.lp>=0?num(r[C.lp]):null,m:{}};
  for(const b of blocks){const g=k=>b.ok?r[b.p+k]:undefined;rec.m[b.month_no]={persen:num(r[b.p]),target_bulan:num(g(-5)),surah:txt(g(-4)),capaian_bulan:num(g(-3)),total_capaian:num(g(-2)),zona:txt(g(-1)),status:txt(g(1)),juz:txt(g(2)),kuadran:txt(g(3))}}
  records.push(rec)}
 const sd=records.filter(x=>!x.jenjang||/^sd$/i.test(x.jenjang));
 const months=blocks.map(b=>({month_no:b.month_no,label:BULAN[b.month_no-1],count:sd.filter(x=>{const v=x.m[b.month_no];return v&&v.persen!==null&&(v.persen>0||v.surah)}).length})).filter(m=>m.count>0);
 return{months,records:sd,skipped:records.length-sd.length}}
function parseWorkbook(wb){const XL=window.XLSX;const names=wb.SheetNames||[];const pick=names.find(n=>hnorm(n)==='data individu')||names.find(n=>{const r=XL.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',raw:true});return r.slice(0,15).some(x=>x.some(c=>hnorm(c)==='nama siswa'))&&r.slice(0,15).some(x=>x.some(c=>/^%\s*pencapaian/.test(hnorm(c))))});
 if(!pick)throw Error('Sheet "Data Individu" tidak ditemukan di file ini.');return parseRows(XL.utils.sheet_to_json(wb.Sheets[pick],{header:1,defval:'',raw:true}))}

/* ---------- Mencocokkan nama ---------- */
// "Banin 2A" / "2A Banin" -> "2a|banin"; "Banat 6" -> "6|banat".
function classKey(s){const t=String(s||'').toLowerCase(),g=(t.match(/banin|banat/)||[''])[0],c=(t.match(/\b(\d+[a-z]?)\b/)||['',''])[1];return g&&c?c+'|'+g:''}
const MUH=new Set(['m','muh','moh','muhamad','muhammmad','mohammad','mohamad','muhammed']);
function nameKey(s){let t=String(s||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[`'’‘]/g,'').replace(/[^a-z\s.]/g,' ').replace(/\./g,'. ');
 const w=t.split(/\s+/).map(x=>x.replace(/\.$/,'')).filter(Boolean).map(x=>MUH.has(x)?'muhammad':x);return w.join(' ')}
const compact=s=>nameKey(s).replace(/\s+/g,'');
const noBin=s=>nameKey(s).replace(/\s+(bin|binti)\s+.*$/,'').replace(/\s+/g,'');
function dice(a,b){if(a===b)return 1;if(a.length<2||b.length<2)return 0;const m=new Map();for(let i=0;i<a.length-1;i++){const g=a.slice(i,i+2);m.set(g,(m.get(g)||0)+1)}let n=0;for(let i=0;i<b.length-1;i++){const g=b.slice(i,i+2),c=m.get(g);if(c){n++;m.set(g,c-1)}}return 2*n/(a.length+b.length-2)}
// records x classes(roster) -> [{rec, class, student_id, how:'exact'|'mirip'|'none'|'kelas'}]
function matchRecords(records,classes){
 const byKey=new Map(classes.map(c=>[classKey(c.name),c]));const used=new Set();
 const out=records.map(rec=>({rec,cls:byKey.get(classKey(rec.rombel))||null,student_id:'',how:'none',score:0}));
 for(const o of out){if(!o.cls){o.how='kelas';continue}const k=compact(o.rec.nama);const hit=o.cls.students.filter(s=>!used.has(s.id)&&compact(s.name)===k);if(hit.length===1){o.student_id=hit[0].id;o.how='exact';used.add(hit[0].id)}}
 for(const o of out){if(!o.cls||o.how!=='none')continue;const k=compact(o.rec.nama),kb=noBin(o.rec.nama);
  const cand=o.cls.students.filter(s=>!used.has(s.id)).map(s=>{const sk=compact(s.name);return{s,v:Math.max(dice(k,sk),kb!==k&&kb===sk?0.95:0)}}).sort((a,b)=>b.v-a.v);
  if(cand[0]&&cand[0].v>=0.8&&(!cand[1]||cand[0].v-cand[1].v>=0.05)){o.student_id=cand[0].s.id;o.how='mirip';o.score=cand[0].v;used.add(cand[0].s.id)}}
 // Satu nama Excel tersisa dan satu siswa CQlass tersisa di rombel yang sama: pasangkan sebagai "mirip" (tetap dicek).
 // Sisa di rombel yang sama: pasangkan yang paling mirip (>=0.6), atau satu-satunya sisa.
 for(const c of classes){const left=out.filter(o=>o.cls===c&&o.how==='none'),free=c.students.filter(s=>!used.has(s.id));if(!left.length||!free.length)continue;
  const pairs=[];for(const o of left)for(const st of free)pairs.push({o,st,v:dice(compact(o.rec.nama),compact(st.name))});pairs.sort((x,y)=>y.v-x.v);
  for(const p of pairs){if(p.o.how!=='none'||used.has(p.st.id))continue;if(p.v<0.6&&!(left.length===1&&free.length===1))continue;p.o.student_id=p.st.id;p.o.how='mirip';p.o.score=p.v;used.add(p.st.id)}}
 return out}
window.cqTahfizhUpload={parseRows,classKey,nameKey,matchRecords};

/* ---------- Sidebar ---------- */
function isActive(){try{return activeModule===MOD}catch(_){return false}}
function ensureMenu(){const sb=document.getElementById('sidebar');if(!sb)return;const old=sb.querySelector('[data-cq-tahfizh-upload]');
 if(!hasRole()){if(old)old.remove();return}
 if(old){old.classList.toggle('active',isActive());return}
 const item=document.createElement('div');item.className='nav-item'+(isActive()?' active':'');item.dataset.cqTahfizhUpload='1';item.innerHTML='<span>Upload Data Tahfizh</span>';item.onclick=open;sb.appendChild(item)}
function open(){try{activeModule=MOD}catch(_){}try{if(typeof renderSidebar==='function')renderSidebar()}catch(_){}ensureMenu();const c=document.getElementById('content');if(c)render(c)}
window.openTahfizhUpload=open;
(function watch(){const sb=document.getElementById('sidebar');if(!sb){document.addEventListener('DOMContentLoaded',watch,{once:true});return}
 let busy=false;new MutationObserver(()=>{if(busy)return;busy=true;try{ensureMenu()}finally{busy=false}}).observe(sb,{childList:true});ensureMenu()})();

/* ---------- Halaman ---------- */
const ICON_UP='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 20h16"/></svg>';
const fmtDate=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})};
const pct=v=>v===null||v===undefined?'-':Math.round(v*100)+'%';
async function render(content){
 if(!hasRole()){content.textContent="Akses khusus Admin dan Kabid Qur'an.";return}
 const mount=String(Date.now())+Math.random();content.dataset.tuMount=mount;const alive=()=>content.isConnected&&content.dataset.tuMount===mount&&isActive();
 content.innerHTML='<div class="card"><span class="spinner"></span> Memuat…</div>';
 let boot;try{boot=await api('bootstrap');if(!alive())return}catch(e){if(alive())content.innerHTML=`<div class="card">${esc(e.message)}</div>`;return}
 let file='',parsed=null,month=0,matches=[],choice=new Map(),showAll=false,busy=false,message='',error='';
 function rematch(){matches=parsed?matchRecords(parsed.records,boot.classes):[];choice=new Map(matches.map((m,i)=>[i,m.student_id]))}
 const rowsToSave=()=>matches.map((m,i)=>({m,sid:choice.get(i)||''})).filter(x=>x.sid&&x.m.rec.m[month]);
 function draw(){if(!alive())return;
  const months=boot.months||[];const sel=parsed?rowsToSave():[];const dupe=new Set(),seen=new Set();for(const x of sel){if(seen.has(x.sid))dupe.add(x.sid);seen.add(x.sid)}
  const cnt=k=>matches.filter(m=>m.how===k).length;const taken=new Set(sel.map(x=>x.sid));
  const sdClasses=boot.classes.filter(c=>c.students.length);const missing=sdClasses.flatMap(c=>c.students.filter(s=>!taken.has(s.id)).map(s=>({c:c.name,n:s.name})));
  const over=sel.filter(x=>(x.m.rec.m[month].persen||0)>1).length;
  const list=matches.map((m,i)=>({m,i})).filter(({m})=>showAll||m.how!=='exact');
  const opt=(m,i)=>{const cur=choice.get(i)||'';const studs=m.cls?m.cls.students:[];return`<select data-i="${i}" aria-label="Siswa CQlass untuk ${esc(m.rec.nama)}"><option value="">— Lewati —</option>${studs.map(s=>`<option value="${esc(s.id)}" ${s.id===cur?'selected':''}>${esc(s.name)}${taken.has(s.id)&&s.id!==cur?' (sudah dipakai)':''}</option>`).join('')}</select>`};
  const badge={exact:'<span class="tu-b ok">Cocok</span>',mirip:'<span class="tu-b warn">Mirip, cek</span>',none:'<span class="tu-b bad">Tidak cocok</span>',kelas:'<span class="tu-b bad">Rombel tidak dikenal</span>'};
  content.innerHTML=`<div id="cq-tu"><style>
#cq-tu{font-family:Tahoma,sans-serif;color:#193b40;max-width:1000px}#cq-tu *{box-sizing:border-box}
#cq-tu .card{padding:20px;border:1px solid #dcebe8;border-radius:16px;background:#fff;margin-bottom:16px;box-shadow:0 4px 18px #163d3910}
#cq-tu .tu-title{font-size:22px;font-weight:800;color:#0d7377;margin-bottom:4px}#cq-tu .tu-sub{font-size:13px;color:#5f756d;margin-bottom:16px;line-height:1.5}
#cq-tu h3{margin:0 0 10px;font-size:15px;color:#0d7377}#cq-tu .tu-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
#cq-tu .tu-chip{display:inline-block;background:#edf8f6;color:#28595b;padding:7px 12px;border-radius:20px;font-size:13px}
#cq-tu .tu-stat{flex:1 1 150px;border:1px solid #dcebe8;border-radius:12px;padding:10px 14px}#cq-tu .tu-stat b{display:block;font-size:22px}#cq-tu .tu-stat span{font-size:12px;color:#5f756d}
#cq-tu .tu-file{display:inline-flex;align-items:center;gap:8px;cursor:pointer}#cq-tu .tu-file input{position:absolute;width:1px;height:1px;opacity:0}
#cq-tu select{font:inherit;border:1px solid #cededa;border-radius:8px;padding:6px 8px;background:#fbfdfd;color:#193b40;max-width:100%}
#cq-tu .tu-wrap{overflow:auto;max-height:60vh;border:1px solid #ccdfd9;border-radius:10px}
#cq-tu table{border-collapse:separate;border-spacing:0;width:100%;font-size:13px}#cq-tu th,#cq-tu td{border-bottom:1px solid #dce8e3;padding:7px 10px;text-align:left;background:#fff;vertical-align:middle}
#cq-tu thead th{position:sticky;top:0;z-index:2;background:#e7f2ed;font-size:12px}#cq-tu td.c,#cq-tu th.c{text-align:center}
#cq-tu .tu-b{display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;white-space:nowrap}#cq-tu .tu-b.ok{background:#e3f5ea;color:#1d6b3c}#cq-tu .tu-b.warn{background:#fff4d6;color:#8a5a00}#cq-tu .tu-b.bad{background:#fde8e6;color:#9b2c22}
#cq-tu .tu-msg{font-size:13px;color:#305877}#cq-tu .tu-err{color:#9b2c22;font-size:13px}#cq-tu .tu-muted{font-size:12px;color:#5f756d}
#cq-tu details summary{cursor:pointer;font-size:13px;color:#0d7377;font-weight:600}#cq-tu .tu-actions{position:sticky;bottom:0;z-index:3}
</style>
<div class="tu-title">Upload Data Tahfizh</div><div class="tu-sub">${esc(boot.academic_year)} · Unggah rekap tahfizh bulanan dari aplikasi tahfizh (file Excel, sheet <b>Data Individu</b>). Hanya siswa SD yang diambil. % pencapaian bulan terakhir dipakai untuk <b>Bintang Tahfizh</b> di Rapor Semester: di atas 100% target LP mendapat bintang.</div>
<div class="card"><h3>Data yang sudah diunggah</h3>${months.length?`<div class="tu-row">${months.map(m=>`<span class="tu-chip"><b>${esc(BULAN[m.month_no-1])}</b> · ${m.students} siswa · ${m.over100} di atas 100% · ${esc(fmtDate(m.updated_at))}${m.source_file?` · ${esc(m.source_file)}`:''}</span>`).join('')}</div>`:'<div class="tu-muted">Belum ada data. Unggah file pertama di bawah.</div>'}</div>
<div class="card"><h3>Unggah file baru</h3><div class="tu-row"><label class="btn btn-primary tu-file">${ICON_UP}<span>Pilih file Excel</span><input type="file" id="tu-file" accept=".xlsx,.xls"></label>${file?`<span class="tu-chip">${esc(file)}</span>`:''}
${parsed?`<label class="tu-muted">Bulan <select id="tu-month">${parsed.months.map(m=>`<option value="${m.month_no}" ${m.month_no===month?'selected':''}>${esc(m.label)} (${m.count} siswa)</option>`).join('')}</select></label>`:''}</div>
${error?`<p class="tu-err">${esc(error)}</p>`:''}${parsed&&!parsed.months.length?'<p class="tu-err">Tidak ada data % pencapaian siswa SD di file ini.</p>':''}</div>
${parsed&&month?`<div class="card"><h3>Hasil pencocokan nama · ${esc(BULAN[month-1])}</h3>
<div class="tu-row" style="margin-bottom:12px"><div class="tu-stat"><b>${cnt('exact')}</b><span>Nama cocok</span></div><div class="tu-stat"><b>${cnt('mirip')}</b><span>Mirip, perlu dicek</span></div><div class="tu-stat"><b>${cnt('none')+cnt('kelas')}</b><span>Tidak cocok (pilih manual)</span></div><div class="tu-stat"><b>${missing.length}</b><span>Siswa CQlass tanpa data</span></div><div class="tu-stat"><b>${over}</b><span>Calon Bintang Tahfizh (&gt;100%)</span></div></div>
<label class="tu-muted"><input type="checkbox" id="tu-all" ${showAll?'checked':''}> Tampilkan semua baris (termasuk yang sudah cocok)</label>
${list.length?`<div class="tu-wrap" style="margin-top:8px"><table><thead><tr><th>Status</th><th>Rombel</th><th>Nama di Excel</th><th class="c">% ${esc(BULAN[month-1])}</th><th>Siswa CQlass</th></tr></thead><tbody>${list.map(({m,i})=>{const v=m.rec.m[month];const sid=choice.get(i)||'';return`<tr><td>${badge[m.how]}${sid&&dupe.has(sid)?' <span class="tu-b bad">Dobel</span>':''}</td><td>${esc(m.rec.rombel)}</td><td>${esc(m.rec.nama)}</td><td class="c">${esc(pct(v&&v.persen))}</td><td>${m.cls?opt(m,i):'<span class="tu-muted">Kelas tidak ditemukan</span>'}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="tu-msg">Semua nama cocok.</p>'}
${missing.length?`<details style="margin-top:12px"><summary>${missing.length} siswa CQlass belum mendapat data dari file ini</summary><div class="tu-muted" style="margin-top:6px;line-height:1.6">${missing.map(x=>`${esc(x.c)}: ${esc(x.n)}`).join('<br>')}</div></details>`:''}</div>
<div class="card tu-actions"><div class="tu-row"><button type="button" class="btn btn-primary" id="tu-save" ${busy||!sel.length||dupe.size?'disabled':''}>${busy?'Menyimpan…':`Simpan ${sel.length} siswa`}</button><span class="tu-msg" role="status" aria-live="polite">${esc(dupe.size?'Ada siswa CQlass yang dipilih dua kali. Perbaiki baris bertanda Dobel.':message||`Data ${BULAN[month-1]} yang sudah ada akan diganti dengan isi file ini.`)}</span></div></div>`:message?`<div class="card"><span class="tu-msg">${esc(message)}</span></div>`:''}
</div>`;bind()}
 function bind(){const q=x=>content.querySelector(x);
  q('#tu-file').onchange=async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;error='';message='';parsed=null;file=f.name;draw();
   try{await loadXLSX();const buf=await f.arrayBuffer();parsed=parseWorkbook(window.XLSX.read(buf,{type:'array'}));month=parsed.months.length?parsed.months[parsed.months.length-1].month_no:0;rematch()}catch(err){error=err.message;parsed=null}draw()};
  const ms=q('#tu-month');if(ms)ms.onchange=()=>{month=Number(ms.value);message='';draw()};
  const all=q('#tu-all');if(all)all.onchange=()=>{showAll=all.checked;draw()};
  content.querySelectorAll('select[data-i]').forEach(s=>s.onchange=()=>{choice.set(Number(s.dataset.i),s.value);message='';draw()});
  const sv=q('#tu-save');if(sv)sv.onclick=save}
 async function save(){if(busy)return;const sel=rowsToSave();if(!sel.length)return;busy=true;draw();
  try{const rows=sel.map(({m,sid})=>{const v=m.rec.m[month];return{student_id:sid,musyrif:m.rec.musyrif,target_kelas:m.rec.target_kelas,target_lp:m.rec.target_lp,target_bulan:v.target_bulan,surah:v.surah,capaian_bulan:v.capaian_bulan,total_capaian:v.total_capaian,zona:v.zona,persen:v.persen,status:v.status,juz:v.juz,kuadran:v.kuadran}});
   const r=await api('save',{academic_year_id:boot.academic_year_id,month_no:month,source_file:file,rows});if(!alive())return;boot.months=r.months||boot.months;message=`Tersimpan: ${r.saved} siswa untuk bulan ${BULAN[month-1]}. Bintang Tahfizh di Rapor Semester sudah memakai data ini.`;parsed=null;matches=[];file=''}
  catch(e){message=e.name==='AbortError'?'Waktu tunggu habis. Muat ulang untuk memeriksa hasil sebelum mencoba lagi.':e.message}
  finally{busy=false;if(alive())draw()}}
 draw();
}
window.renderTahfizhUpload=render;
})();
