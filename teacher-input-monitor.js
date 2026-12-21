/* CQlass — pusat monitoring input guru (read-only, scoped RPC). */
(function monitorModule(){
'use strict';
if(window.__cqInputMonitorV1)return;
window.__cqInputMonitorV1=true;
const roles=new Set(['admin','pimpinan','akademik','kabid_akademik','kesiswaan','kabid_kesiswaan','quran','kabid_quran','kegiatan','kabid_kegiatan','hrd']);
const personalRoles=new Set(['guru','walas','pembina_pramuka','pengabdian']);
const allowed=()=>roles.has(role())||personalRoles.has(role());
const role=()=>{try{return String(currentUser?.role||'').trim().toLowerCase().replace(/[\s-]+/g,'_')}catch(_){return ''}};
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const n=v=>Number(v||0).toLocaleString('id-ID');
const dt=v=>v?new Date(v).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const date=v=>{const a=String(v||'').split('-');return a.length===3?a.reverse().join('/'):v||'—'};
const hasCreation=r=>/created_at/.test(r.date_basis||'');
const status=r=>r.status==='ok'?(Number(r.count)>0?'Tercatat':'Tidak ada baris pada rentang'):r.status==='no_timestamp'?'Tanggal input tidak tersedia':r.status==='no_identity'?'Identitas akun penginput belum tercatat':r.status==='unavailable'?'Sumber belum tersedia':'Gagal membaca sumber';
const style=()=>{if(document.getElementById('cq-im-style'))return;const s=document.createElement('style');s.id='cq-im-style';s.textContent='.cq-im{display:grid;gap:14px;max-width:1400px;margin:0 auto}.cq-im .im-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.cq-im .im-metric{padding:16px;border:1px solid #dde6e5;border-radius:12px;background:#fff}.cq-im .im-metric b{display:block;font-size:25px;color:#0a6e6e}.cq-im .im-label{font-size:12px;color:#596c68;display:block;margin-bottom:5px}.cq-im .im-filters{display:flex;flex-wrap:wrap;align-items:end;gap:10px}.cq-im input,.cq-im select{max-width:100%;border:1px solid #cddbd8;border-radius:8px;padding:9px;font:inherit;background:#fff}.cq-im .im-scroll{overflow:auto;border:1px solid #e1e8e7;border-radius:10px;background:white;max-height:65vh}.cq-im table{border-collapse:collapse;width:100%;min-width:820px;font-size:13px}.cq-im th,.cq-im td{padding:10px 12px;text-align:left;border-bottom:1px solid #e8efed;vertical-align:top}.cq-im th{position:sticky;top:0;background:#f3f8f7;z-index:1}.cq-im .im-small{font-size:12px;color:#5a6f69}.cq-im .im-status{font-size:11px;font-weight:700;display:inline-block;border-radius:8px;padding:5px 8px;background:#e6f5ef;color:#176550}.cq-im .im-warn{background:#fff4de;color:#795414}.cq-im .im-fail{background:#fff0ed;color:#a52c21}.cq-im .im-group td{background:#eff6f4;color:#20594f;font-weight:800}.cq-im .im-actions{display:flex;flex-wrap:wrap;gap:8px}.cq-im .im-nav{font-size:12px}.cq-im .im-error{color:#a52c21}#cq-im-button{white-space:nowrap;font-size:11px;padding:8px 10px;border:1px solid #94b9ac;border-radius:8px;background:#eff8f5;color:#0a5952;cursor:pointer;font-weight:700}@media(max-width:700px){.cq-im .im-grid{grid-template-columns:1fr}.cq-im .im-filters>*{flex:1 1 135px}#cq-im-button{font-size:10px;padding:6px}}';document.head.appendChild(s)};
async function request(from,to,source){
 const token=getAuthToken(); if(!token)throw Error('Sesi CQlass tidak ditemukan. Silakan masuk kembali.');
 const res=await fetch(`${SUPABASE_URL}/rest/v1/rpc/cq_input_monitor_v1`,{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':'Bearer '+SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({p_token:token,p_from:from,p_to:to,p_source:source||null}),cache:'no-store'});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data?.success||!Array.isArray(data.rows))throw Error('Data belum dapat diverifikasi. '+(res.status===401||res.status===403?'Akses tidak diizinkan atau sesi sudah berakhir.':`Coba kembali (HTTP ${res.status}).`));
 return data;
}
const excelDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?new Date(v+'T00:00:00Z'):String(v||'');
async function excel(btn,name,title,headers,rows,note){
 if(btn.disabled)return;
 const old=btn.textContent;btn.disabled=true;btn.textContent='Menyiapkan Excel…';
 try{
  if(!window.CQ_LEGGER?.download)throw Error('Pustaka ekspor belum dimuat. Muat ulang halaman.');
  await window.CQ_LEGGER.download(name,[],async wb=>{
   wb.creator='CQlass — SD Islam Tahfizh Cahaya Qur’an';
   const ws=wb.addWorksheet('Rekapan',{views:[{state:'frozen',ySplit:4}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});
   ws.columns=headers.map(h=>({width:/Sumber|Guru|Identitas|Status|Asal/.test(h)?34:/Tanggal|Perubahan/.test(h)?24:Math.max(17,h.length+2)}));
   ws.mergeCells(1,1,1,headers.length);ws.getCell(1,1).value=title;ws.getCell(1,1).font={bold:true,size:15,color:{argb:'FFFFFFFF'}};ws.getCell(1,1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF176550'}};ws.getRow(1).height=26;
   ws.mergeCells(2,1,2,headers.length);ws.getCell(2,1).value=note;ws.getCell(2,1).alignment={wrapText:true,vertical:'middle'};ws.getRow(2).height=44;
   ws.getRow(4).values=headers;ws.getRow(4).height=34;
   rows.forEach(values=>ws.addRow(values.map(v=>v??'')));
   ws.eachRow((row,i)=>{if(i<4)return;row.eachCell({includeEmpty:true},cell=>{cell.font={name:'Tahoma',size:10,bold:i===4,color:{argb:i===4?'FFFFFFFF':'FF263C36'}};cell.alignment={wrapText:true,vertical:'middle'};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:i===4?'FF176550':i%2?'FFFFFFFF':'FFEAF4F0'}};if(cell.value instanceof Date)cell.numFmt='dd/mm/yyyy';if(typeof cell.value==='number')cell.numFmt='0';});if(i>4)row.height=30;});
   ws.autoFilter={from:{row:4,column:1},to:{row:Math.max(4,4+rows.length),column:headers.length}};
  });
 }catch(e){alert('Excel belum berhasil diunduh: '+(e.message||e));}
 finally{btn.disabled=false;btn.textContent=old}
}
function renderSchedule(root,row){
 const mount=root.querySelector('#im-pjbl-schedule');if(!mount)return;
 if(row.schedule_status==='error'){mount.hidden=false;mount.innerHTML='<div class="im-error">Jadwal PjBL belum berhasil dibaca.</div>';return}
 if(!Array.isArray(row.schedule))return;mount.hidden=false;
 const all=row.schedule,yes=x=>x?'Ada':'Belum ada',status=x=>!x.has_log?'Belum ada log':!x.has_activity?'Log belum berisi aktivitas':!x.has_photo?'Belum ada referensi foto':'Log, aktivitas, referensi foto ada';
 mount.innerHTML=`<div class="card-title">Pembanding jadwal PjBL · Tahun ajaran aktif</div><p class="im-small">Seluruh pekan pada timeline aktif, bukan filter tanggal input di atas. Agenda sekolah, Outing, dan kegiatan lain tidak otomatis merupakan kewajiban input. Referensi foto bukan bukti file foto valid.</p><div class="im-grid">${[['Slot jadwal',all.length],['Log tersedia',all.filter(x=>x.has_log).length],['Slot belum ada log',all.filter(x=>!x.has_log).length]].map(([label,value])=>`<div class="im-metric"><span class="im-label">${E(label)}</span><b>${n(value)}</b></div>`).join('')}</div><div class="im-filters" style="margin:10px 0"><label><span class="im-label">Tampilkan</span><select id="im-schedule-filter"><option value="">Semua jadwal</option><option value="missing">Belum ada log</option><option value="incomplete">Log tanpa aktivitas/foto</option><option value="present">Log, aktivitas, referensi foto ada</option></select></label><label><span class="im-label">Cari kelas atau pekan</span><input id="im-schedule-search" placeholder="Cari…"></label><button class="btn btn-secondary" id="im-schedule-excel">Unduh Excel jadwal</button></div><div id="im-schedule-output"></div>`;
 const filter=mount.querySelector('#im-schedule-filter'),search=mount.querySelector('#im-schedule-search'),out=mount.querySelector('#im-schedule-output'),exp=mount.querySelector('#im-schedule-excel');
 const chosen=()=>all.filter(x=>(!filter.value||(filter.value==='missing'?!x.has_log:filter.value==='incomplete'?x.has_log&&(!x.has_activity||!x.has_photo):x.has_log&&x.has_activity&&x.has_photo))&&[x.kelas,x.week_no,x.date_text,x.phase].some(v=>String(v||'').toLowerCase().includes(search.value.trim().toLowerCase())));
 const headers=['Tahun ajaran','Semester','Kelas','Pekan','Tanggal jadwal','Fase','Agenda sekolah','Log','Aktivitas','Referensi foto','Status data'];
 const vals=x=>[x.tahun,x.semester_no,x.kelas,x.week_no,x.date_text,x.phase,x.is_school_agenda?'Ya':'Tidak',yes(x.has_log),yes(x.has_activity),yes(x.has_photo),status(x)];
 const render=()=>{const rr=chosen();out.innerHTML=`<div class="im-small">${n(rr.length)} slot</div><div class="im-scroll"><table><thead><tr>${headers.map(h=>'<th>'+E(h)+'</th>').join('')}</tr></thead><tbody>${rr.map(x=>'<tr>'+vals(x).map(v=>'<td>'+E(v)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="11">Tidak ada hasil.</td></tr>'}</tbody></table></div>`};
 filter.onchange=search.oninput=render;render();exp.onclick=()=>excel(exp,'Jadwal_vs_Log_PjBL.xlsx','PjBL · Jadwal vs log',headers,chosen().map(vals),'Tahun ajaran aktif; jadwal tidak otomatis berarti wajib mengisi. Referensi foto bukan verifikasi file foto. Tanggal adalah jadwal kegiatan, bukan waktu input.');
}
function render(content){
 if(!allowed())return;
 style();
 const personal=personalRoles.has(role())&&!roles.has(role());let title=personal?'Rekapan Saya':'Monitoring Input Guru';
 const now=day(),year=Number(now.slice(0,4)),month=Number(now.slice(5,7)),from=`${year}-${month>=7?'07':'01'}-01`;
 content.innerHTML='<div class="cq-im"><div><div class="page-title">'+title+'</div><div class="page-sub">Rekap baca-saja dari database CQlass. Tanggal adalah pencatatan/perubahan database dalam WIB, bukan tanggal pelaksanaan kegiatan.</div></div><div class="card im-filters"><label><span class="im-label">Dari tanggal</span><input id="im-from" type="date"></label><label><span class="im-label">Sampai tanggal</span><input id="im-to" type="date"></label><label><span class="im-label">Bidang</span><select id="im-domain"><option value="">Semua bidang</option></select></label><button class="btn" id="im-load">Muat ulang</button><button class="btn btn-secondary" id="im-export" disabled>Unduh Excel (.xlsx)</button></div><div class="im-grid" id="im-metrics"></div><div class="card im-small">Jumlah adalah baris yang masih tersimpan dan terakhir dibuat/diubah pada rentang terpilih. Baris baru merupakan bagian dari jumlah tersebut, bukan tambahan. Data impor dapat memiliki waktu migrasi. Angka nol bukan bukti guru lalai; target dan percobaan gagal tidak otomatis diketahui. Untuk Rekapan Saya, data hanya dihitung jika kolom akun penginput yang dipakai cocok dengan akun Anda; sumber tanpa identitas ditandai terpisah.</div><div id="im-summary"><div class="card">Memuat data...</div></div><div id="im-detail"></div></div>';
 const root=content.querySelector('.cq-im'),$=id=>root.querySelector('#'+id),f=$('im-from'),t=$('im-to'),dom=$('im-domain'),load=$('im-load'),summary=$('im-summary'),details=$('im-detail'),exp=$('im-export');
 f.value=from;t.value=now;t.max=now;
 let records=[],range=null,seq=0,detailSeq=0;
 const valid=()=>root.isConnected&&allowed();
 const chosen=()=>records.filter(x=>!dom.value||x.bidang===dom.value);
 function table(){
  if(!valid())return;
  const rr=chosen(),ok=rr.filter(r=>r.status==='ok');
  $('im-metrics').innerHTML=[['Sumber terverifikasi',ok.length+' / '+rr.length],['Sumber dengan data',ok.filter(r=>Number(r.count)>0).length],['Belum dapat diverifikasi',rr.length-ok.length]].map(([a,b])=>`<div class="im-metric"><span class="im-label">${E(a)}</span><b>${E(b)}</b></div>`).join('');
  let last='';
  summary.innerHTML=rr.length?`<div class="im-small" style="margin-bottom:8px">Periode ${E(date(range.from))} – ${E(date(range.to))} · diperiksa ${E(dt(range.checked_at))} WIB</div><div class="im-scroll"><table><thead><tr><th>Sumber data</th><th>Baris tercatat</th><th>Baris baru*</th><th>Perubahan terakhir (WIB)</th><th>Identitas tercatat</th><th>Status</th><th>Rekap tanggal</th></tr></thead><tbody>${rr.map((r,i)=>{let group='';if(last!==r.bidang){last=r.bidang;group=`<tr class="im-group"><td colspan="7">${E(last)}</td></tr>`}const ok=r.status==='ok';return group+`<tr><td><b>${E(r.label)}</b></td><td>${ok?n(r.count):'—'}</td><td>${ok&&hasCreation(r)?n(r.new_count):'—'}</td><td>${ok?E(dt(r.last_update)):'—'}</td><td>${ok&&r.known_actor!=null?`${n(r.known_actor)} / ${n(r.count)}<br><span class="im-small">${E(r.actor_basis)}</span>`:"—"}</td><td><span class="im-status ${ok?(Number(r.count)?'':'im-warn'):'im-fail'}">${E(status(r))}</span></td><td>${ok?`<button class="btn btn-sm btn-secondary" data-detail="${i}">Lihat rekap</button>`:'—'}</td></tr>`}).join('')}</tbody></table></div><div class="im-small" style="margin-top:8px">* Berdasarkan waktu pembuatan baris yang tersedia; bukan jumlah transaksi input maupun semua riwayat perubahan.</div>`:'<div class="card">Tidak ada sumber untuk bidang ini.</div>';
  for(const b of summary.querySelectorAll('[data-detail]'))b.onclick=()=>openDetail(rr[Number(b.dataset.detail)]);
 }
 async function openDetail(r){
  const id=++detailSeq;const ref=range;
  if(!ref||!valid())return;
  details.innerHTML='<div class="card">Memuat rekap tanggal...</div>';details.scrollIntoView({block:'start',behavior:'smooth'});
  try{const d=await request(ref.from,ref.to,r.source);if(id!==detailSeq||!valid())return;const row=d.rows.find(x=>x.source===r.source);
   if(row?.status!=='ok'||!Array.isArray(row.details))throw Error('Detail tidak dapat diverifikasi.');
   const entries=row.details.slice(0,10000);
   details.innerHTML=`<div class="card"><div class="card-title">${E(r.label)} · Rekap per tanggal</div><div class="im-small">Identitas: ${E(row.actor_basis)}. Satu baris rekap dapat berisi banyak record. ${row.truncated?'Hasil dibatasi 10.000 kelompok; persempit tanggal.':''}</div><div class="im-filters" style="margin:12px 0"><label><span class="im-label">Cari kelas, guru, atau asal</span><input id="im-search" placeholder="Cari..."></label><button class="btn btn-secondary" id="im-detail-xlsx">Unduh Excel detail</button><button class="btn btn-secondary" id="im-hide">Tutup</button></div><div id="im-detail-table"></div></div><div class="card" id="im-pjbl-schedule" hidden></div>`;
   const search=$('im-search'),out=$('im-detail-table');const filtered=()=>entries.filter(v=>[v.tanggal,v.kelas,v.guru_terkait,v.asal].some(x=>String(x||'').toLowerCase().includes(search.value.trim().toLowerCase())));
   function detailTable(){const rr=filtered();out.innerHTML=`<div class="im-small">${n(rr.length)} kelompok ditemukan${rr.length>500?' · tampil 500, Excel memuat seluruh hasil filter':''}</div><div class="im-scroll"><table><thead><tr><th>Tanggal input/perubahan</th><th>Kelas</th><th>Guru / pencatat terkait</th><th>Asal data</th><th>Jumlah baris</th><th>Baris baru pada rentang</th><th>Perubahan terakhir (WIB)</th></tr></thead><tbody>${rr.slice(0,500).map(v=>`<tr><td>${E(date(v.tanggal))}</td><td>${E(v.kelas)}</td><td>${E(v.guru_terkait)}</td><td>${E(v.asal)}</td><td>${n(v.jumlah)}</td><td>${hasCreation(row)?n(v.dibuat):'—'}</td><td>${E(dt(v.perubahan_terakhir))}</td></tr>`).join('')||'<tr><td colspan="7">Tidak ada baris pada rentang ini.</td></tr>'}</tbody></table></div>`}
   search.oninput=detailTable;detailTable();if(r.source==='pjbl_logs'&&d.scope==='management')renderSchedule(details,row);
   $('im-hide').onclick=()=>{detailSeq++;details.innerHTML=''};
   $('im-detail-xlsx').onclick=()=>excel($('im-detail-xlsx'),`Monitoring_${r.source}_${ref.from}_${ref.to}.xlsx`,r.label+' · Rekap tanggal',['Tanggal input/perubahan','Kelas',row.actor_basis,'Asal','Jumlah','Baris baru pada rentang','Perubahan terakhir WIB'],filtered().map(v=>[excelDate(v.tanggal),v.kelas,v.guru_terkait,v.asal,v.jumlah,hasCreation(row)?v.dibuat:'',dt(v.perubahan_terakhir)]),`Periode ${ref.from} – ${ref.to} | Tanggal input/perubahan WIB, bukan tanggal kegiatan. ${row.truncated?'Terbatas 10.000 kelompok.':''}`);
  }catch(e){if(id===detailSeq&&valid())details.innerHTML=`<div class="card im-error">${E(e.message)}</div>`}
 }
 async function reload(){
  const id=++seq;++detailSeq;details.innerHTML='';exp.disabled=true;records=[];range=null;$('im-metrics').innerHTML='';summary.innerHTML='<div class="card">Membaca database, mohon tunggu...</div>';
  if(!f.value||!t.value||f.value>t.value||(new Date(t.value)-new Date(f.value))/86400000>366){summary.innerHTML='<div class="card im-error">Pilih rentang tanggal valid, maksimal 367 hari.</div>';return}
  load.disabled=true;
  try{const d=await request(f.value,t.value,null);if(id!==seq||!valid())return;records=d.rows;range=d;title=d.scope==='personal'?'Rekapan Saya':'Monitoring Input Guru';root.querySelector('.page-title').textContent=title;const prev=dom.value;dom.innerHTML='<option value="">Semua bidang</option>'+[...new Set(records.map(x=>x.bidang))].map(b=>`<option value="${E(b)}">${E(b)}</option>`).join('');if([...dom.options].some(x=>x.value===prev))dom.value=prev;table();exp.disabled=false}
  catch(e){if(id===seq&&valid())summary.innerHTML=`<div class="card im-error">${E(e.message)} Tidak ada angka nol pengganti.</div>`}
  finally{if(id===seq&&valid())load.disabled=false}
 }
 dom.onchange=()=>{++detailSeq;details.innerHTML='';if(range)table()};
 exp.onclick=()=>{if(!range)return;excel(exp,`Monitoring_Input_${range.from}_${range.to}.xlsx`,title,['Bidang','Sumber','Baris tercatat','Baris baru','Perubahan terakhir WIB','Identitas tercatat','Dasar identitas','Status'],chosen().map(r=>[r.bidang,r.label,r.status==='ok'?r.count:'',r.status==='ok'&&hasCreation(r)?r.new_count:'',dt(r.last_update),r.status==='ok'?r.known_actor??'':'',r.actor_basis||'',status(r)]),`Periode ${range.from} – ${range.to} | Tanggal input/perubahan WIB. Identitas guru terkait belum tentu penginput. Nol bukan bukti belum mengisi.`)};
 load.onclick=reload;reload();
}
window.renderCqInputMonitor=render;
function install(){
 const app=document.getElementById('app-screen'),bar=app?.querySelector('.topbar-right');if(!bar)return;
 let b=document.getElementById('cq-im-button');const show=allowed();
 if(!show){if(b)b.remove();return;}
 if(b){b.textContent=personalRoles.has(role())&&!roles.has(role())?'Rekapan Saya':'Monitoring Input';return;}
 b=document.createElement('button');b.type='button';b.id='cq-im-button';b.textContent=personalRoles.has(role())&&!roles.has(role())?'Rekapan Saya':'Monitoring Input';b.title='Rekap input — baca-saja';
 b.onclick=()=>{if(!allowed())return;try{activeModule='cq-input-monitor'}catch(_){};const content=document.getElementById('content');if(content)render(content)};
 bar.insertBefore(b,bar.querySelector('.account-btn')||null);
}
function boot(){style();install();const sidebar=document.getElementById('sidebar'),app=document.getElementById('app-screen');if(sidebar)new MutationObserver(install).observe(sidebar,{childList:true});if(app)new MutationObserver(install).observe(app,{attributes:true,attributeFilter:['style','class']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
