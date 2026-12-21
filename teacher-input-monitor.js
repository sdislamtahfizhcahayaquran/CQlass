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
const day=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const n=v=>Number(v||0).toLocaleString('id-ID');
const dt=v=>v?new Date(v).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const date=v=>{const a=String(v||'').split('-');return a.length===3?a.reverse().join('/'):v||'—'};
const hasCreation=r=>/created_at/.test(r.date_basis||'');
const status=r=>r.status==='ok'?(Number(r.count)>0?'Tercatat':'Tidak ada baris pada rentang'):r.status==='no_timestamp'?'Tanggal input tidak tersedia':r.status==='no_identity'?'Identitas akun penginput belum tercatat':r.status==='unavailable'?'Sumber belum tersedia':'Gagal membaca sumber';
const style=()=>{if(document.getElementById('cq-im-style'))return;const s=document.createElement('style');s.id='cq-im-style';s.textContent='.cq-im{display:grid;gap:14px;max-width:1400px;margin:0 auto}.cq-im .im-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.cq-im .im-metric{padding:16px;border:1px solid #dde6e5;border-radius:12px;background:#fff}.cq-im .im-metric b{display:block;font-size:25px;color:#0a6e6e}.cq-im .im-label{font-size:12px;color:#596c68;display:block;margin-bottom:5px}.cq-im .im-filters{display:flex;flex-wrap:wrap;align-items:end;gap:10px}.cq-im input,.cq-im select{max-width:100%;border:1px solid #cddbd8;border-radius:8px;padding:9px;font:inherit;background:#fff}.cq-im .im-scroll{overflow:auto;border:1px solid #e1e8e7;border-radius:10px;background:white;max-height:65vh}.cq-im table{border-collapse:collapse;width:100%;min-width:820px;font-size:13px}.cq-im th,.cq-im td{padding:10px 12px;text-align:left;border-bottom:1px solid #e8efed;vertical-align:top}.cq-im th{position:sticky;top:0;background:#f3f8f7;z-index:1}.cq-im .im-small{font-size:12px;color:#5a6f69}.cq-im .im-status{font-size:11px;font-weight:700;display:inline-block;border-radius:8px;padding:5px 8px;background:#e6f5ef;color:#176550}.cq-im .im-warn{background:#fff4de;color:#795414}.cq-im .im-fail{background:#fff0ed;color:#a52c21}.cq-im .im-group td{background:#eff6f4;color:#20594f;font-weight:800}.cq-im .im-actions{display:flex;flex-wrap:wrap;gap:8px}.cq-im .im-nav{font-size:12px}.cq-im .im-error{color:#a52c21}#cq-im-button{white-space:nowrap;font-size:11px;padding:8px 10px;border:1px solid #94b9ac;border-radius:8px;background:#eff8f5;color:#0a5952;cursor:pointer;font-weight:700}@media(max-width:700px){.cq-im .im-grid{grid-template-columns:1fr}.cq-im .im-filters>*{flex:1 1 135px}#cq-im-button{font-size:10px;padding:6px}}';s.textContent+=".cq-im .im-charts{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}.cq-im .im-chart-card{background:#fff;border:1px solid #dce8e3;border-radius:12px;padding:15px;min-width:0}.cq-im .im-chart-title{font-size:14px;font-weight:750;color:#20493e;margin-bottom:4px}.cq-im .im-chart-note{font-size:11px;color:#526b63;margin-bottom:12px}.cq-im .im-bars{display:grid;gap:9px;max-height:340px;overflow:auto}.cq-im .im-bar-row{display:grid;grid-template-columns:minmax(84px,1.1fr) minmax(50px,1.8fr) auto;align-items:center;gap:8px;font-size:12px}.cq-im .im-bar-label{overflow-wrap:anywhere;line-height:1.25}.cq-im .im-track{height:12px;border-radius:4px;background:#e8f0ed;overflow:hidden}.cq-im .im-fill{height:100%;border-radius:4px;background:#438779}.cq-im .im-bar-value{font-variant-numeric:tabular-nums;font-weight:700;min-width:34px;text-align:right}.cq-im .im-empty{padding:12px;color:#596c68;font-size:12px;background:#f8faf9;border-radius:8px}.cq-im .im-section{display:grid;gap:12px}.cq-im .im-view{display:flex;gap:5px;flex-wrap:wrap}.cq-im .im-view button{border:1px solid #cddbd8;color:#20594f;background:#fff;border-radius:7px;padding:7px 11px;font-size:12px;cursor:pointer}.cq-im .im-view button[aria-pressed=true]{background:#176550;color:#fff;border-color:#176550}.cq-im [hidden]{display:none!important}.cq-im .im-pending{color:#795414;font-weight:600}.cq-im .im-status-key{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;margin:8px 0}.cq-im .im-status-key span{display:flex;gap:5px;align-items:center}.cq-im .im-dot{width:10px;height:10px;display:inline-block;border-radius:2px}.cq-im .im-segment{display:flex;height:18px;border-radius:6px;overflow:hidden;background:#e8f0ed}.cq-im .im-segment span{display:block;height:100%}.cq-im .im-chip{border:1px solid #d5e3df;border-radius:8px;padding:10px;flex:1}.cq-im .im-chart-controls{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}@media(max-width:720px){.cq-im .im-charts{grid-template-columns:1fr}.cq-im .im-bar-row{grid-template-columns:minmax(84px,1fr) minmax(40px,1.2fr) auto}}";document.head.appendChild(s)};
const count=v=>Math.max(0,Number(v)||0);
const total=(rows,key)=>rows.reduce((s,r)=>s+count(r[key]),0);
function groupCounts(rows,label,key){const m=new Map();for(const r of rows){const k=String(label(r)||'Tidak tersedia');m.set(k,(m.get(k)||0)+count(r[key]));}return [...m].map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label,'id'));}
function periodKey(value,mode){const s=String(value||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;if(mode==='month')return s.slice(0,7);if(mode==='week'){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);}return s;}
function trendCounts(rows,mode,from,to,fill){const m=new Map();if(fill){for(let d=new Date(from+'T00:00:00Z');d<=new Date(to+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1)){const k=periodKey(d.toISOString().slice(0,10),mode);if(k)m.set(k,0);}}for(const r of rows){const k=periodKey(r.tanggal,mode);if(k)m.set(k,(m.get(k)||0)+count(r.jumlah));}return [...m].sort(([a],[b])=>a.localeCompare(b)).map(([key,value])=>({key,label:mode==='month'?key.slice(5)+'/'+key.slice(0,4):date(key),value}));}
function statusCounts(rows){return [{label:'Ada data tersimpan',value:rows.filter(r=>r.status==='ok'&&count(r.count)>0).length,color:'#438779'},{label:'Nol pada periode',value:rows.filter(r=>r.status==='ok'&&!count(r.count)).length,color:'#c98931'},{label:'Belum terverifikasi',value:rows.filter(r=>r.status!=='ok').length,color:'#a1a9a7'}];}
function bars(title,note,rows,empty='Tidak ada data yang dapat ditampilkan.'){const max=Math.max(1,...rows.map(r=>r.value));return `<section class="im-chart-card"><div class="im-chart-title">${E(title)}</div><div class="im-chart-note">${E(note)}</div>${rows.length?`<div class="im-bars" role="list" aria-label="${E(title)}">${rows.map(r=>`<div class="im-bar-row" role="listitem" aria-label="${E(r.label)}: ${n(r.value)}"><span class="im-bar-label">${E(r.label)}</span><div class="im-track" aria-hidden="true"><div class="im-fill" style="width:${r.value/max*100}%"></div></div><span class="im-bar-value">${n(r.value)}</span></div>`).join('')}</div>`:`<div class="im-empty">${E(empty)}</div>`}</section>`;}
function statusChart(rows){const parts=statusCounts(rows),sum=rows.length;return `<section class="im-chart-card"><div class="im-chart-title">Status sumber data</div><div class="im-chart-note">Jumlah sumber, bukan persentase ketercapaian tugas.</div>${sum?`<div class="im-segment" aria-hidden="true">${parts.map(p=>`<span style="width:${p.value/sum*100}%;background:${p.color}"></span>`).join('')}</div><div class="im-status-key">${parts.map(p=>`<span><i class="im-dot" style="background:${p.color}"></i>${E(p.label)}: <b>${n(p.value)}</b></span>`).join('')}</div>`:'<div class="im-empty">Tidak ada sumber untuk filter ini.</div>'}</section>`;}
function setView(root,mode){for(const b of root.querySelectorAll('[data-im-view]'))b.setAttribute('aria-pressed',String(b.dataset.imView===mode));for(const p of root.querySelectorAll('[data-im-panel]'))p.hidden=mode!=='both'&&p.dataset.imPanel!==mode;}
function viewButtons(){return '<div class="im-view" role="group" aria-label="Tampilan rekapan"><button type="button" data-im-view="both" aria-pressed="true">Grafik &amp; tabel</button><button type="button" data-im-view="chart" aria-pressed="false">Grafik</button><button type="button" data-im-view="table" aria-pressed="false">Tabel</button></div>';}
function options(values,all){return '<option value="">'+E(all)+'</option>'+[...new Set(values.map(v=>String(v??'')))].filter(Boolean).sort((a,b)=>a.localeCompare(b,'id')).map(v=>`<option value="${E(v)}">${E(v)}</option>`).join('');}
async function request(from,to,source){
 const token=getAuthToken(); if(!token)throw Error('Sesi CQlass tidak ditemukan. Silakan masuk kembali.');
 const res=await fetch(`${SUPABASE_URL}/rest/v1/rpc/cq_input_monitor_v1`,{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':'Bearer '+SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({p_token:token,p_from:from,p_to:to,p_source:source||null}),cache:'no-store'});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data?.success||!Array.isArray(data.rows))throw Error('Data belum dapat diverifikasi. '+(res.status===401||res.status===403?'Akses tidak diizinkan atau sesi sudah berakhir.':`Coba kembali (HTTP ${res.status}).`));
 return data;
}
const excelDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?new Date(v+'T00:00:00Z'):String(v||'');
async function excel(btn,name,title,headers,rows,note,sheets=[]){
 if(btn.disabled)return;
 const old=btn.textContent;btn.disabled=true;btn.textContent='Menyiapkan Excel…';
 try{
  if(!window.CQ_LEGGER?.download)throw Error('Pustaka ekspor belum dimuat. Muat ulang halaman.');
  await window.CQ_LEGGER.download(name,[],async wb=>{
   wb.creator='CQlass — SD Islam Tahfizh Cahaya Qur’an';
   function addSheet(sheetName,sheetTitle,headers,rows){
   const ws=wb.addWorksheet(sheetName,{views:[{state:'frozen',ySplit:4}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});
   ws.columns=headers.map(h=>({width:/Sumber|Guru|Identitas|Status|Asal/.test(h)?34:/Tanggal|Perubahan/.test(h)?24:Math.max(17,h.length+2)}));
   ws.mergeCells(1,1,1,headers.length);ws.getCell(1,1).value=sheetTitle;ws.getCell(1,1).font={bold:true,size:15,color:{argb:'FFFFFFFF'}};ws.getCell(1,1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF176550'}};ws.getRow(1).height=26;
   ws.mergeCells(2,1,2,headers.length);ws.getCell(2,1).value=note;ws.getCell(2,1).alignment={wrapText:true,vertical:'middle'};ws.getRow(2).height=44;
   ws.getRow(4).values=headers;ws.getRow(4).height=34;
   rows.forEach(values=>ws.addRow(values.map(v=>v??'')));
   ws.eachRow((row,i)=>{if(i<4)return;row.eachCell({includeEmpty:true},cell=>{cell.font={name:'Tahoma',size:10,bold:i===4,color:{argb:i===4?'FFFFFFFF':'FF263C36'}};cell.alignment={wrapText:true,vertical:'middle'};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:i===4?'FF176550':i%2?'FFFFFFFF':'FFEAF4F0'}};if(cell.value instanceof Date)cell.numFmt='dd/mm/yyyy';if(typeof cell.value==='number')cell.numFmt='0';});if(i>4)row.height=30;});
   ws.autoFilter={from:{row:4,column:1},to:{row:Math.max(4,4+rows.length),column:headers.length}};
   }
   addSheet('Rekapan',title,headers,rows);for(const spec of sheets)addSheet(spec.name,spec.name+' · '+title,spec.headers,spec.rows);
  });
 }catch(e){alert('Excel belum berhasil diunduh: '+(e.message||e));}
 finally{btn.disabled=false;btn.textContent=old}
}
function renderSchedule(root,row){
 const mount=root.querySelector('#im-pjbl-schedule');if(!mount)return;
 if(row.schedule_status==='error'){mount.hidden=false;mount.innerHTML='<div class="im-error">Jadwal PjBL belum berhasil dibaca.</div>';return}
 if(!Array.isArray(row.schedule))return;mount.hidden=false;
 const all=row.schedule,yes=x=>x?'Ada':'Belum ada',status=x=>!x.has_log?'Belum ada log':!x.has_activity?'Log belum berisi aktivitas':!x.has_photo?'Belum ada referensi foto':'Log, aktivitas, referensi foto ada';
 mount.innerHTML=`<div class="card-title">Pembanding jadwal PjBL · Tahun ajaran aktif</div><p class="im-small">Seluruh pekan pada timeline aktif, bukan filter tanggal input di atas. Agenda sekolah, Outing, dan kegiatan lain tidak otomatis merupakan kewajiban input. Referensi foto bukan bukti file foto valid.</p><div class="im-grid">${[['Slot jadwal',all.length],['Log tersedia',all.filter(x=>x.has_log).length],['Slot belum ada log',all.filter(x=>!x.has_log).length]].map(([label,value])=>`<div class="im-metric"><span class="im-label">${E(label)}</span><b>${n(value)}</b></div>`).join('')}</div><div class="im-filters" style="margin:10px 0"><label><span class="im-label">Tampilkan</span><select id="im-schedule-filter"><option value="">Semua jadwal</option><option value="missing">Belum ada log</option><option value="incomplete">Log tanpa aktivitas/foto</option><option value="present">Log, aktivitas, referensi foto ada</option></select></label><label><span class="im-label">Cari kelas atau pekan</span><input id="im-schedule-search" placeholder="Cari…"></label><button class="btn btn-secondary" id="im-schedule-excel">Unduh Excel jadwal</button></div><div class="im-charts" id="im-schedule-graphs" data-im-panel="chart"></div><div id="im-schedule-output" data-im-panel="table"></div>`;
 const filter=mount.querySelector('#im-schedule-filter'),search=mount.querySelector('#im-schedule-search'),out=mount.querySelector('#im-schedule-output'),exp=mount.querySelector('#im-schedule-excel'),sg=mount.querySelector('#im-schedule-graphs');
 const chosen=()=>all.filter(x=>(!filter.value||(filter.value==='missing'?!x.has_log:filter.value==='incomplete'?x.has_log&&(!x.has_activity||!x.has_photo):x.has_log&&x.has_activity&&x.has_photo))&&[x.kelas,x.week_no,x.date_text,x.phase].some(v=>String(v||'').toLowerCase().includes(search.value.trim().toLowerCase())));
 const headers=['Tahun ajaran','Semester','Kelas','Pekan','Tanggal jadwal','Fase','Agenda sekolah','Log','Aktivitas','Referensi foto','Status data'];
 const vals=x=>[x.tahun,x.semester_no,x.kelas,x.week_no,x.date_text,x.phase,x.is_school_agenda?'Ya':'Tidak',yes(x.has_log),yes(x.has_activity),yes(x.has_photo),status(x)];
 const render=()=>{const rr=chosen();const slotStatus=[{label:'Belum ada log',value:rr.filter(x=>!x.has_log).length},{label:'Log tanpa aktivitas/foto',value:rr.filter(x=>x.has_log&&(!x.has_activity||!x.has_photo)).length},{label:'Log, aktivitas, referensi foto ada',value:rr.filter(x=>x.has_log&&x.has_activity&&x.has_photo).length}];sg.innerHTML=bars('Status slot jadwal','Slot sesuai filter jadwal (bukan bukti kewajiban input).',slotStatus)+bars('Slot log tersimpan per kelas','Jumlah slot jadwal dengan log sesuai filter.',groupCounts(rr.filter(x=>x.has_log).map(x=>({...x,jumlah:1})),x=>x.kelas,'jumlah'));out.innerHTML=`<div class="im-small">${n(rr.length)} slot</div><div class="im-scroll"><table><thead><tr>${headers.map(h=>'<th>'+E(h)+'</th>').join('')}</tr></thead><tbody>${rr.map(x=>'<tr>'+vals(x).map(v=>'<td>'+E(v)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="11">Tidak ada hasil.</td></tr>'}</tbody></table></div>`};
 filter.onchange=search.oninput=render;render();exp.onclick=()=>{const rr=chosen();excel(exp,'Jadwal_vs_Log_PjBL.xlsx','PjBL · Jadwal vs log',headers,rr.map(vals),'Tahun ajaran aktif; jadwal tidak otomatis berarti wajib mengisi. Referensi foto bukan verifikasi file foto. Tanggal adalah jadwal kegiatan, bukan waktu input.',[{name:'Status jadwal',headers:['Status','Jumlah slot'],rows:groupCounts(rr.map(x=>({...x,jumlah:1})),status,'jumlah').map(x=>[x.label,x.value])},{name:'Log per kelas',headers:['Kelas','Jumlah slot dengan log'],rows:groupCounts(rr.filter(x=>x.has_log).map(x=>({...x,jumlah:1})),x=>x.kelas,'jumlah').map(x=>[x.label,x.value])}]);};
}
function render(content){
 if(!allowed())return;
 style();
 const personal=personalRoles.has(role())&&!roles.has(role());let title=personal?'Rekapan Saya':'Monitoring Input Guru';
 const now=day(),year=Number(now.slice(0,4)),month=Number(now.slice(5,7)),from=`${year}-${month>=7?'07':'01'}-01`;
 content.innerHTML=`<div class="cq-im"><div><div class="page-title">${E(title)}</div><div class="page-sub">Rekap jumlah baris tersimpan berdasarkan tanggal pencatatan/perubahan database (WIB).</div></div>
 <div class="card"><div class="im-filters"><label><span class="im-label">Periode cepat</span><select id="im-preset"><option value="semester">Semester berjalan</option><option value="today">Hari ini</option><option value="7">7 hari terakhir</option><option value="30">30 hari terakhir</option><option value="month">Bulan ini</option><option value="custom">Tanggal pilihan</option></select></label><label><span class="im-label">Dari tanggal</span><input id="im-from" type="date"></label><label><span class="im-label">Sampai tanggal</span><input id="im-to" type="date"></label><button class="btn" id="im-load">Terapkan periode</button></div><div class="im-small" id="im-applied" aria-live="polite"></div></div>
 <div class="card im-filters"><label><span class="im-label">Bidang</span><select id="im-domain"><option value="">Semua bidang</option></select></label><label><span class="im-label">Jenis input</span><select id="im-source"><option value="">Semua jenis input</option></select></label><label><span class="im-label">Status</span><select id="im-status-filter"><option value="">Semua status</option><option value="data">Ada data</option><option value="zero">Nol data pada periode</option><option value="unknown">Belum terverifikasi</option></select></label><button class="btn btn-secondary" id="im-open" disabled>Lihat detail input</button><button class="btn btn-secondary" id="im-export" disabled>Unduh Excel (.xlsx)</button></div>
 <div class="im-grid" id="im-metrics"></div><div class="im-chart-controls">${viewButtons()}</div>
 <div class="im-charts" id="im-graphs" data-im-panel="chart"></div><div id="im-summary" data-im-panel="table"></div>
 <div class="im-small">Jumlah mencakup baris yang masih tersimpan dan terakhir dibuat/diubah dalam periode. Baris baru merupakan bagian dari jumlah tersebut. Satu aktivitas dapat memiliki baris di lebih dari satu sumber; jumlah gabungan bukan jumlah kegiatan unik. Nol data bukan bukti guru lalai. Rekapan Saya hanya membaca sumber yang identitas akunnya dapat dikaitkan dengan pengguna. Tanggal pelaksanaan kegiatan dapat berbeda dari tanggal input.</div>
 <div id="im-detail" class="im-section"></div></div>`;
 const root=content.querySelector('.cq-im'),$=id=>root.querySelector('#'+id),f=$('im-from'),t=$('im-to'),preset=$('im-preset'),dom=$('im-domain'),src=$('im-source'),sf=$('im-status-filter'),load=$('im-load'),summary=$('im-summary'),details=$('im-detail'),exp=$('im-export'),graphs=$('im-graphs'),open=$('im-open'),applied=$('im-applied');
 f.value=from;t.value=now;f.max=t.max=now;
 let records=[],range=null,seq=0,detailSeq=0,view='both';
 const valid=()=>root.isConnected&&allowed();
 const chosen=()=>records.filter(x=>(!dom.value||x.bidang===dom.value)&&(!src.value||x.source===src.value)&&(!sf.value||(sf.value==='unknown'?x.status!=='ok':sf.value==='data'?x.status==='ok'&&count(x.count)>0:x.status==='ok'&&!count(x.count))));
 const summaryHeaders=['Bidang','Sumber','Baris tercatat','Baris baru','Perubahan terakhir WIB','Identitas tercatat','Dasar identitas','Status'];
 const summaryValues=r=>[r.bidang,r.label,r.status==='ok'?count(r.count):'',r.status==='ok'&&hasCreation(r)?count(r.new_count):'',dt(r.last_update),r.status==='ok'?r.known_actor??'':'',r.actor_basis||'',status(r)];
 function graphGroups(rr){const ok=rr.filter(x=>x.status==='ok');return groupCounts(ok,r=>dom.value||src.value?r.label:r.bidang,'count');}
 function syncSource(){const prev=src.value,rr=records.filter(x=>!dom.value||x.bidang===dom.value);src.innerHTML='<option value="">Semua jenis input</option>'+rr.map(x=>`<option value="${E(x.source)}">${E(x.label)}</option>`).join('');if(rr.some(x=>x.source===prev))src.value=prev;}
 function table(){
  if(!valid()||!range)return;
  const rr=chosen(),ok=rr.filter(r=>r.status==='ok'),g=graphGroups(rr);
  $('im-metrics').innerHTML=[['Jumlah baris tersimpan',n(total(ok,'count'))],['Sumber terverifikasi',ok.length+' / '+rr.length],['Sumber dengan data',ok.filter(r=>count(r.count)>0).length]].map(([a,b])=>`<div class="im-metric"><span class="im-label">${E(a)}</span><b>${E(b)}</b></div>`).join('');
  graphs.innerHTML=bars(dom.value||src.value?'Jumlah baris per jenis input':'Jumlah baris per bidang','Hanya sumber terverifikasi; sumber tidak terbaca tidak dihitung sebagai nol.',g)+statusChart(rr);
  let last='';
  summary.innerHTML=rr.length?`<div class="im-scroll"><table><thead><tr><th>Sumber data</th><th>Baris tercatat</th><th>Baris baru*</th><th>Perubahan terakhir (WIB)</th><th>Identitas tercatat</th><th>Status</th><th>Rekap tanggal</th></tr></thead><tbody>${rr.map((r,i)=>{let group='';if(last!==r.bidang){last=r.bidang;group=`<tr class="im-group"><td colspan="7">${E(last)}</td></tr>`}const ok=r.status==='ok';return group+`<tr><td><b>${E(r.label)}</b></td><td>${ok?n(r.count):'—'}</td><td>${ok&&hasCreation(r)?n(r.new_count):'—'}</td><td>${ok?E(dt(r.last_update)):'—'}</td><td>${ok&&r.known_actor!=null?`${n(r.known_actor)} / ${n(r.count)}<br><span class="im-small">${E(r.actor_basis)}</span>`:"—"}</td><td><span class="im-status ${ok?(count(r.count)?'':'im-warn'):'im-fail'}">${E(status(r))}</span></td><td>${ok?`<button class="btn btn-sm btn-secondary" data-detail="${i}">Lihat rekap</button>`:'—'}</td></tr>`}).join('')}</tbody></table></div><div class="im-small" style="margin-top:8px">* Berdasarkan tanggal pembuatan baris yang tersedia, bukan jumlah transaksi input.</div>`:'<div class="card">Tidak ada sumber untuk filter ini.</div>';
  for(const b of summary.querySelectorAll('[data-detail]'))b.onclick=()=>openDetail(rr[Number(b.dataset.detail)]);
  open.disabled=!(src.value&&ok.some(x=>x.source===src.value));
  exp.disabled=!rr.length;
  setView(root,view);
 }
 async function openDetail(r){
  const id=++detailSeq,ref=range;if(!ref||!valid()||!r)return;
  details.innerHTML='<div class="card">Memuat rekap tanggal...</div>';details.scrollIntoView({block:'start',behavior:'smooth'});
  try{
   const d=await request(ref.from,ref.to,r.source);if(id!==detailSeq||!valid())return;const row=d.rows.find(x=>x.source===r.source);
   if(row?.status!=='ok'||!Array.isArray(row.details))throw Error('Detail tidak dapat diverifikasi.');
   const entries=row.details.slice(0,10000);
   details.innerHTML=`<div class="card"><div class="card-title">${E(r.label)} · ${E(date(ref.from))} – ${E(date(ref.to))}</div><div class="im-small">Identitas: ${E(row.actor_basis)}. ${row.truncated?'Hasil terbatas pada 10.000 kelompok; grafik dan Excel bersifat parsial. Persempit periode.':''}</div>
   <div class="im-filters" style="margin:12px 0"><label><span class="im-label">Kelas</span><select id="im-class">${options(entries.map(x=>x.kelas),'Semua kelas')}</select></label><label><span class="im-label">Guru / pencatat terkait</span><select id="im-teacher">${options(entries.map(x=>x.guru_terkait),'Semua guru terkait')}</select></label><label><span class="im-label">Cari</span><input id="im-search" placeholder="Tanggal, kelas, guru, asal"></label><label><span class="im-label">Kelompok grafik</span><select id="im-groupby"><option value="day">Harian</option><option value="week">Mingguan</option><option value="month">Bulanan</option></select></label><button class="btn btn-secondary" id="im-detail-xlsx">Unduh Excel detail</button><button class="btn btn-secondary" id="im-hide">Tutup</button></div>
   <div class="im-small" id="im-detail-count" aria-live="polite"></div><div class="im-charts" id="im-detail-graphs" data-im-panel="chart"></div><div id="im-detail-table" data-im-panel="table"></div></div><div class="card" id="im-pjbl-schedule" hidden></div>`;
   const search=$('im-search'),cl=$('im-class'),teacher=$('im-teacher'),group=$('im-groupby'),out=$('im-detail-table'),dg=$('im-detail-graphs'),de=$('im-detail-xlsx');
   if((new Date(ref.to)-new Date(ref.from))/86400000>60)group.value='week';
   const filtered=()=>entries.filter(v=>(!cl.value||v.kelas===cl.value)&&(!teacher.value||v.guru_terkait===teacher.value)&&[v.tanggal,v.kelas,v.guru_terkait,v.asal].some(x=>String(x||'').toLowerCase().includes(search.value.trim().toLowerCase())));
   const groupingName=()=>group.value==='week'?'minggu (mulai Senin)':group.value==='month'?'bulan':'tanggal';
   const trends=rr=>trendCounts(rr,group.value,ref.from,ref.to,!row.truncated);
   function detailTable(){const rr=filtered();$('im-detail-count').textContent=n(total(rr,'jumlah'))+' baris tersimpan · '+n(rr.length)+' kelompok'+(row.truncated?' · hasil parsial':'')+(rr.length>500?' · tabel tampil 500, Excel memuat seluruh kelompok hasil filter':'');
    dg.innerHTML=bars('Tren per '+groupingName(),'Tanggal pencatatan/perubahan WIB; '+(row.truncated?'hasil parsial, hanya kelompok tersedia.':'nol berarti tidak ada baris tersimpan pada filter.'),trends(rr))+bars('Jumlah per kelas','Kelas yang tercatat dalam metadata sumber ini.',groupCounts(rr,v=>v.kelas,'jumlah'))+bars('Jumlah per guru / pencatat terkait','Dasar identitas: '+String(row.actor_basis||'tidak tersedia'),groupCounts(rr,v=>v.guru_terkait,'jumlah'));
    out.innerHTML=`<div class="im-scroll"><table><thead><tr><th>Tanggal input/perubahan</th><th>Kelas</th><th>Guru / pencatat terkait</th><th>Asal data</th><th>Jumlah baris</th><th>Baris baru pada rentang</th><th>Perubahan terakhir (WIB)</th></tr></thead><tbody>${rr.slice(0,500).map(v=>`<tr><td>${E(date(v.tanggal))}</td><td>${E(v.kelas)}</td><td>${E(v.guru_terkait)}</td><td>${E(v.asal)}</td><td>${n(v.jumlah)}</td><td>${hasCreation(row)?n(v.dibuat):'—'}</td><td>${E(dt(v.perubahan_terakhir))}</td></tr>`).join('')||'<tr><td colspan="7">Tidak ada baris pada rentang ini.</td></tr>'}</tbody></table></div>`;de.disabled=false;setView(root,view);
   }
   search.oninput=cl.onchange=teacher.onchange=group.onchange=detailTable;detailTable();if(r.source==='pjbl_logs'&&d.scope==='management'){renderSchedule(details,row);setView(root,view)}
   $('im-hide').onclick=()=>{detailSeq++;details.innerHTML=''};
   de.onclick=()=>{const rr=filtered();excel(de,`Monitoring_${r.source}_${ref.from}_${ref.to}.xlsx`,r.label+' · Rekap tanggal',['Tanggal input/perubahan','Kelas',row.actor_basis||'Guru terkait','Asal','Jumlah','Baris baru pada rentang','Perubahan terakhir WIB'],rr.map(v=>[excelDate(v.tanggal),v.kelas,v.guru_terkait,v.asal,count(v.jumlah),hasCreation(row)?count(v.dibuat):'',dt(v.perubahan_terakhir)]),`Periode ${ref.from} – ${ref.to} | Kelas: ${cl.value||'Semua'} | Guru: ${teacher.value||'Semua'} | Pencarian: ${search.value||'—'}. Tanggal input/perubahan WIB. ${row.truncated?'Hasil parsial (10.000 kelompok).':''}`,[{name:'Tren',headers:['Periode ('+groupingName()+')','Jumlah baris'],rows:trends(rr).map(v=>[group.value==='month'?v.key:excelDate(v.key),v.value])},{name:'Per kelas',headers:['Kelas','Jumlah baris'],rows:groupCounts(rr,v=>v.kelas,'jumlah').map(v=>[v.label,v.value])},{name:'Per guru terkait',headers:['Guru / pencatat terkait','Jumlah baris'],rows:groupCounts(rr,v=>v.guru_terkait,'jumlah').map(v=>[v.label,v.value])}]);};
  }catch(e){if(id===detailSeq&&valid())details.innerHTML=`<div class="card im-error">${E(e.message)}</div>`}
 }
 function clearResults(message){++detailSeq;details.innerHTML='';exp.disabled=open.disabled=true;records=[];range=null;$('im-metrics').innerHTML='';graphs.innerHTML='';summary.innerHTML='';applied.textContent=message;applied.classList.add('im-pending');}
 function pending(){++seq;clearResults('Tanggal pilihan belum diterapkan. Klik Terapkan periode.');load.disabled=false;}
 async function reload(){
  const id=++seq;clearResults('Membaca database, mohon tunggu...');
  if(!f.value||!t.value||f.value>t.value||t.value>now||(new Date(t.value)-new Date(f.value))/86400000>366){applied.textContent='Pilih tanggal valid, maksimal 367 hari dan tidak melebihi hari ini.';load.disabled=false;return}
  load.disabled=true;
  try{const d=await request(f.value,t.value,null);if(id!==seq||!valid())return;records=d.rows;range=d;title=d.scope==='personal'?'Rekapan Saya':'Monitoring Input Guru';root.querySelector('.page-title').textContent=title;const prev=dom.value;dom.innerHTML=options(records.map(x=>x.bidang),'Semua bidang');if([...dom.options].some(x=>x.value===prev))dom.value=prev;syncSource();applied.textContent='Periode aktif: '+date(range.from)+' – '+date(range.to)+' · diperiksa '+dt(range.checked_at)+' WIB';applied.classList.remove('im-pending');table()}
  catch(e){if(id===seq&&valid()){applied.textContent=e.message+' Tidak ada angka nol pengganti.';applied.classList.add('im-pending')}}
  finally{if(id===seq&&valid())load.disabled=false}
 }
 preset.onchange=()=>{if(preset.value==='custom'){pending();return}t.value=now;if(preset.value==='semester')f.value=from;else if(preset.value==='month')f.value=now.slice(0,7)+'-01';else if(preset.value==='today')f.value=now;else{const d=new Date(now+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-Number(preset.value)+1);f.value=d.toISOString().slice(0,10)}reload()};
 f.onchange=t.onchange=()=>{preset.value='custom';pending()};
 const filterChanged=()=>{++detailSeq;details.innerHTML='';if(range)table()};
 dom.onchange=()=>{syncSource();filterChanged()};src.onchange=sf.onchange=filterChanged;
 for(const b of root.querySelectorAll('[data-im-view]'))b.onclick=()=>{view=b.dataset.imView;setView(root,view)};
 open.onclick=()=>openDetail(chosen().find(x=>x.source===src.value&&x.status==='ok'));
 exp.onclick=()=>{if(!range)return;const rr=chosen();excel(exp,`Monitoring_Input_${range.from}_${range.to}.xlsx`,title,summaryHeaders,rr.map(summaryValues),`Periode ${range.from} – ${range.to} | Bidang: ${dom.value||'Semua'} | Jenis: ${src.selectedOptions[0]?.textContent||'Semua'} | Status: ${sf.selectedOptions[0]?.textContent||'Semua'}. Tanggal input/perubahan WIB. Nol bukan bukti belum mengisi.`,[{name:'Data grafik',headers:[dom.value||src.value?'Jenis input':'Bidang','Jumlah baris'],rows:graphGroups(rr).map(v=>[v.label,v.value])},{name:'Status sumber',headers:['Status','Jumlah sumber'],rows:statusCounts(rr).map(v=>[v.label,v.value])}])};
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

