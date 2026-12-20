/* CQlass — Laporan Kesiswaan live, terpusat, read-only */
(function(){
'use strict';
if(window.__cqKesiswaanSuperReportV2)return;window.__cqKesiswaanSuperReportV2=true;
const API=(typeof SUPABASE_URL!=='undefined'?SUPABASE_URL:'https://lmglkxzemtvxcgktiord.supabase.co')+'/functions/v1/student-affairs-center';
const S={tab:'ringkasan',classId:'',from:'',to:'',data:null,loading:false,exporting:false,owner:'',request:0,dirty:false,page:0};
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const L=v=>String(v??'').trim().toLowerCase();
const token=()=>typeof getAuthToken==='function'?getAuthToken():(localStorage.getItem('cqlass_session_token')||'');
function role(){try{return L(currentUser?.role||currentUser?.primary_role||currentUser?.role_code)}catch{return''}}
function allowed(){return ['kesiswaan','kabid_kesiswaan','student_affair','pimpinan','kepsek','kepala_sekolah','admin','administrator'].includes(role().replace(/[ -]+/g,'_'))}
function today(){try{return typeof jakartaTodayISO==='function'?jakartaTodayISO():new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}catch{return new Date().toISOString().slice(0,10)}}
function defaultPeriod(){const e=today();return{from:e.slice(0,8)+'01',to:e}}
async function post(url,body){const r=await fetch(url,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','apikey':typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'?SUPABASE_PUBLISHABLE_KEY:'','Authorization':'Bearer '+(typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'?SUPABASE_PUBLISHABLE_KEY:''),'x-session-token':token()},body:JSON.stringify(body)});const raw=await r.text();let d={};try{d=raw?JSON.parse(raw):{}}catch{throw Error('Respons server tidak valid.')}if(!r.ok||d.success===false)throw Error(d.message||d.error||'Gagal memuat data.');return d}
function css(){if(document.getElementById('ksr2-css'))return;const x=document.createElement('style');x.id='ksr2-css';x.textContent=`
.ksr2{--navy:#374151;--line:#e0e3e7;--muted:#6b7280;color:#374151;font-family:Tahoma,Arial,sans-serif;max-width:1400px;margin:auto}.ksr2 *{box-sizing:border-box}.ksr2-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px}.ksr2 h1{margin:0;font-size:25px}.ksr2-sub{margin:5px 0 14px;color:var(--muted);font-size:12px}.ksr2-actions,.ksr2-tabs{display:flex;gap:8px;flex-wrap:wrap}.ksr2-btn,.ksr2-tab{border:1px solid var(--line);background:#fff;border-radius:10px;padding:9px 12px;font:inherit;font-weight:800;cursor:pointer}.ksr2-btn.primary,.ksr2-tab.active{background:var(--navy);border-color:var(--navy);color:#fff}.ksr2-filter{display:grid;grid-template-columns:1fr 1fr 1.4fr auto;align-items:end;gap:8px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px;margin:10px 0}.ksr2-filter input,.ksr2-filter select{width:100%;border:1px solid var(--line);border-radius:9px;padding:9px;font:inherit}.ksr2-tabs{flex-wrap:nowrap;overflow:auto;padding:2px 0 10px}.ksr2-tab{white-space:nowrap;border-radius:999px}.ksr2-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.ksr2-kpi,.ksr2-sec{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px}.ksr2-kpi span{display:block;color:var(--muted);font-size:11px;font-weight:800}.ksr2-kpi strong{display:block;font-size:25px;color:var(--navy);margin:5px 0}.ksr2-kpi small{color:var(--muted)}.ksr2-sec{margin-top:12px}.ksr2-sec h2{font-size:16px;margin:0 0 12px}.ksr2-table{overflow:auto;max-height:620px;border:1px solid var(--line);border-radius:10px}.ksr2 tbody tr:nth-child(even){background:#f8f9fa}.ksr2 tbody tr:hover{background:#f1f3f5}.ksr2-filter label{display:grid;gap:7px;font-size:12px;font-weight:700}.ksr2-pagination{display:flex;align-items:center;justify-content:flex-end;gap:12px;margin-top:14px;font-size:12px}.ksr2 button:disabled{opacity:.5;cursor:not-allowed}.ksr2-eyebrow{font-size:10px;letter-spacing:.08em;margin-bottom:8px;color:var(--muted)}.ksr2 table{border-collapse:collapse;width:100%;min-width:780px}.ksr2 th,.ksr2 td{padding:9px;border-bottom:1px solid #e8eef4;text-align:left;font-size:12px;vertical-align:top}.ksr2 th{background:#f6f9fc;color:#586d81;font-size:10px;text-transform:uppercase;letter-spacing:.02em;position:sticky;top:0}.ksr2-b{display:inline-block;padding:4px 8px;border-radius:999px;background:#e8eff7;font-size:11px;font-weight:800}.ksr2-b.red{background:#ffe5e7;color:#9b2730}.ksr2-b.green{background:#def4e8;color:#236d47}.ksr2-b.amber{background:#fff0cf;color:#875d05}.ksr2-empty{text-align:center;color:#708195;padding:30px}.ksr2-alert{padding:12px;border-radius:12px;background:#fff4e3;border:1px solid #f2d19c;color:#75500b}.ksr2-rowtitle{font-weight:800}.ksr2-note{color:var(--muted);font-size:11px}.ksr2-loading{padding:32px;text-align:center;background:#fff;border:1px solid var(--line);border-radius:14px}.ksr2-right{text-align:right!important}.ksr2-strong{font-weight:900}.ksr2-error{background:#fff0f1;color:#9b2730;border:1px solid #f1c3c7;border-radius:12px;padding:14px}.ksr2-print-title{display:none}@media(max-width:1000px){.ksr2-grid{grid-template-columns:repeat(2,1fr)}.ksr2-filter{grid-template-columns:1fr 1fr 1fr}}@media(max-width:620px){.ksr2-head{display:block}.ksr2-actions{margin-top:9px}.ksr2-grid,.ksr2-filter{grid-template-columns:1fr}}@media print{.ksr2-table{max-height:none;overflow:visible}.ksr2-pagination,#ksr2-status,.ksr2>.ksr2-note{display:none!important}body:has(.ksr2) .sidebar,body:has(.ksr2) .topbar,.ksr2-actions,.ksr2-filter,.ksr2-tabs{display:none!important}body:has(.ksr2) .layout{display:block!important}body:has(.ksr2) .content{padding:0!important}.ksr2-print-title{display:block}.ksr2-sec{break-inside:avoid}.ksr2 table{min-width:0}.ksr2 th,.ksr2 td{font-size:9px;padding:5px}}`;
document.head.appendChild(x)}
const tabs=[['ringkasan','Ringkasan'],['peringkat','Peringkat & Rekap'],['absensi','Absensi'],['detail-absensi','Detail Absensi'],['kedisiplinan','Kedisiplinan'],['reward','Reward'],['pemantauan','Pemantauan'],['catatan-siswa','Catatan Siswa'],['analitik','Analitik Kelas'],['pembinaan','Pembinaan & Kasus'],['tindaklanjut','Tindak Lanjut'],['layanan','Layanan Siswa'],['prestasi','Prestasi'],['uks','Jaga UKS'],['siswa','Profil Siswa']];
function K(label,value,note){return `<div class="ksr2-kpi"><span>${E(label)}</span><strong>${E(value)}</strong><small>${E(note||'')}</small></div>`}
function table(head,rows,min='780px'){return rows.length?`<div class="ksr2-table"><table style="min-width:${min}"><thead><tr>${head.map(x=>`<th>${E(x)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<div class="ksr2-empty">Belum ada data pada periode/filter ini.</div>'}
function dataRows(arr){return arr||[]}
function fmtDate(v){if(!v)return'—';const s=String(v).slice(0,10),p=s.split('-');return E(p.length===3?`${p[2]}/${p[1]}/${p[0]}`:s)}
function badge(v,kind=''){return `<span class="ksr2-b ${kind}">${E(v||'—')}</span>`}
function classAnalytics(){const d=S.data||{},ro=d.roster||[],att=d.attendance||[],rw=d.rewards||[],vi=d.violations||[],cs=d.cases||[],af=d.affairs||[],ac=d.achievements||[];const map=new Map();ro.forEach(s=>{const k=s.class_name||'Tanpa kelas';if(!map.has(k))map.set(k,{name:k,students:0,attendance:0,present:0,rewards:0,violations:0,cases:0,affairs:0,achievements:0});map.get(k).students++});function hit(arr,key){arr.forEach(x=>{const k=x.class_name||'Tanpa kelas';if(!map.has(k))map.set(k,{name:k,students:0,attendance:0,present:0,rewards:0,violations:0,cases:0,affairs:0,achievements:0});map.get(k)[key]++})}hit(rw,'rewards');hit(vi,'violations');hit(cs,'cases');hit(af,'affairs');hit(ac,'achievements');att.forEach(x=>{const k=x.class_name||'Tanpa kelas';if(!map.has(k))map.set(k,{name:k,students:0,attendance:0,present:0,rewards:0,violations:0,cases:0,affairs:0,achievements:0});const z=map.get(k);z.attendance++;if(/hadir|present/i.test(x.status))z.present++});const rows=[...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'id',{numeric:true}));return `<section class="ksr2-sec"><h2>Analitik Per Kelas</h2><div class="ksr2-note" style="margin-bottom:10px">Ringkasan lintas sumber CQlass untuk membantu Kabid menemukan kelas yang perlu dipantau lebih lanjut. Angka adalah jumlah catatan pada periode terpilih, bukan skor atau peringkat siswa.</div>${table(['Kelas','Siswa Aktif','Catatan Kehadiran','Hadir','Reward','Pelanggaran','Kasus','Layanan/Pembinaan','Prestasi'],rows.map(x=>`<tr><td class="ksr2-rowtitle">${E(x.name)}</td><td>${x.students}</td><td>${x.attendance}</td><td>${x.present}</td><td>${x.rewards}</td><td class="${x.violations?'ksr2-strong':''}">${x.violations}</td><td class="${x.cases?'ksr2-strong':''}">${x.cases}</td><td>${x.affairs}</td><td>${x.achievements}</td></tr>`),'980px')}</section>`}
function followups(){const d=S.data||{},rows=[];dataRows(d.cases).forEach(x=>rows.push({date:x.date,student_name:x.student_name,class_name:x.class_name,source:'Kasus',issue:x.main_problem||x.category||'Kasus siswa',follow_up:x.final_suggestion||x.follow_up||'',status:x.status||x.attention_level||'',urgent:!!x.urgent}));dataRows(d.affairs).filter(x=>x.follow_up||['pembinaan','kasus','kesehatan','perizinan','komunikasi_orangtua','catatan_siswa'].includes(L(x.record_type))).forEach(x=>rows.push({date:x.date,student_name:x.student_name,class_name:x.class_name,source:(x.record_type||'Kesiswaan').replaceAll('_',' '),issue:x.title||x.description||'Catatan Kesiswaan',follow_up:x.follow_up||'',status:x.status||'',urgent:/darurat|urgent|tinggi/i.test(String(x.priority||x.status||''))}));rows.sort((a,b)=>(Number(b.urgent)-Number(a.urgent))||String(b.date).localeCompare(String(a.date)));const open=rows.filter(x=>!/selesai|closed|done|tuntas/i.test(String(x.status))).length;return `<div class="ksr2-grid">${K('Perlu ditinjau',open,'kasus/catatan belum berstatus selesai')}${K('Total tindak lanjut',rows.length,'dalam periode terpilih')}${K('Prioritas tinggi',rows.filter(x=>x.urgent).length,'perlu perhatian segera')}${K('Sudah selesai',rows.length-open,'berstatus selesai/tuntas')}</div><section class="ksr2-sec"><h2>Daftar Tindak Lanjut Siswa</h2>${table(['Tanggal','Siswa','Kelas','Sumber','Masalah/Catatan','Tindak Lanjut','Status'],rows.map(x=>`<tr><td>${fmtDate(x.date)}</td><td class="ksr2-rowtitle">${E(x.student_name)}</td><td>${E(x.class_name)}</td><td>${badge(x.source,x.urgent?'red':'')}</td><td>${E(x.issue||'—')}</td><td>${E(x.follow_up||'Belum dicatat')}</td><td>${badge(x.status||'Belum ada status',x.urgent?'red':'')}</td></tr>`),'1100px')}</section>`}
function coaching(){const z=[];dataRows(S.data.affairs).filter(x=>['pembinaan','kasus','catatan_siswa','kedisiplinan'].includes(L(x.record_type))).forEach(x=>z.push({...x,_source:'Kesiswaan'}));dataRows(S.data.cases).forEach(x=>z.push({...x,_source:'Kasus Siswa',title:x.main_problem||x.category||'Kasus siswa',description:x.summary||'',follow_up:x.final_suggestion||'',priority:x.urgent?'darurat':x.attention_level}));z.sort((a,b)=>String(b.date).localeCompare(String(a.date)));return `<section class="ksr2-sec"><h2>Pembinaan, Kasus & Tindak Lanjut</h2>${table(['Tanggal','Siswa','Kelas','Jenis','Ringkasan','Tindak Lanjut','Status/Prioritas'],z.map(x=>`<tr><td>${fmtDate(x.date)}</td><td class="ksr2-rowtitle">${E(x.student_name)}</td><td>${E(x.class_name)}</td><td>${badge(x.record_type||x._source,x.urgent?'red':'')}</td><td><b>${E(x.title||'—')}</b><br><span class="ksr2-note">${E(x.description||'')}</span></td><td>${E(x.follow_up||'—')}</td><td>${badge(x.status||x.priority||'—',x.urgent?'red':'')}</td></tr>`),'1050px')}</section>`}
function services(){const rows=dataRows(S.data.affairs).filter(x=>['perizinan','kesehatan','komunikasi_orangtua'].includes(L(x.record_type))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));return `<section class="ksr2-sec"><h2>Perizinan, Kesehatan & Komunikasi Orang Tua</h2>${table(['Tanggal','Siswa','Kelas','Jenis Layanan','Laporan','Tindak Lanjut','Status'],rows.map(x=>`<tr><td>${fmtDate(x.date)}</td><td class="ksr2-rowtitle">${E(x.student_name)}</td><td>${E(x.class_name)}</td><td>${badge((x.record_type||'').replaceAll('_',' '))}</td><td><b>${E(x.title||'—')}</b><br><span class="ksr2-note">${E(x.description||'')}</span></td><td>${E(x.follow_up||'—')}</td><td>${badge(x.status||'—')}</td></tr>`),'1000px')}</section>`}
function achievements(){const rows=dataRows(S.data.achievements).sort((a,b)=>String(b.date).localeCompare(String(a.date)));return `<section class="ksr2-sec"><h2>Prestasi & Hasil Lomba</h2><div class="ksr2-note" style="margin-bottom:10px">Prestasi memakai satu database bersama Kesiswaan dan Kabid Kegiatan.</div>${table(['Tanggal','Siswa','Kelas','Prestasi/Lomba','Tingkat','Hasil','Penyelenggara','Status'],rows.map(x=>`<tr><td>${fmtDate(x.date)}</td><td class="ksr2-rowtitle">${E(x.student_name)}</td><td>${E(x.class_name)}</td><td><b>${E(x.achievement_name||'—')}</b><br><span class="ksr2-note">${E(x.competition_name||'')}</span></td><td>${E(x.level||'—')}</td><td>${badge(x.rank_title||'—','green')}</td><td>${E(x.organizer||'—')}</td><td>${badge(x.status||'—')}</td></tr>`),'1050px')}</section>`}
function uks(){const rows=dataRows(S.data.uks).sort((a,b)=>String(b.date).localeCompare(String(a.date)));return `<section class="ksr2-sec"><h2>Laporan Jaga UKS · Seluruh Sekolah</h2><div class="ksr2-note" style="margin-bottom:10px">Guru piket UKS cukup mengirim bukti jaga sesuai jadwal. Kabid Kesiswaan hanya memantau laporan yang masuk.</div>${table(['Tanggal','Guru Piket','Shift','Jadwal','Waktu Bukti','Status'],rows.map(x=>`<tr><td>${fmtDate(x.date)}</td><td class="ksr2-rowtitle">${E(x.teacher_name)}</td><td>Shift ${E(x.shift_no)}</td><td>${E(String(x.scheduled_start||'').slice(0,5))}–${E(String(x.scheduled_end||'').slice(0,5))}</td><td>${E(x.captured_at?new Date(x.captured_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}):'—')}</td><td>${badge('Terkirim','green')}</td></tr>`),'820px')}</section>`}
function studentProfiles(){const d=S.data,att=d.attendance||[],rw=d.rewards||[],vi=d.violations||[],cs=d.cases||[],af=d.affairs||[],ac=d.achievements||[];const rows=(d.roster||[]).map(s=>{const id=s.student_id;return{...s,a:att.filter(x=>x.student_id===id),r:rw.filter(x=>x.student_id===id).length,v:vi.filter(x=>x.student_id===id).length,c:cs.filter(x=>x.student_id===id).length,f:af.filter(x=>x.student_id===id).length,p:ac.filter(x=>x.student_id===id).length}});return `<section class="ksr2-sec"><h2>Profil Kesiswaan Per Siswa</h2>${table(['Siswa','Kelas','Kehadiran','Reward','Pelanggaran','Kasus','Catatan Kesiswaan','Prestasi'],rows.map(x=>{const hadir=x.a.filter(y=>/hadir|present/i.test(y.status)).length;return `<tr><td class="ksr2-rowtitle">${E(x.student_name)}<br><span class="ksr2-note">NIS ${E(x.nis||'—')} · NISN ${E(x.nisn||'—')}</span></td><td>${E(x.class_name)}</td><td>${hadir}/${x.a.length}</td><td>${x.r}</td><td class="${x.v?'ksr2-strong':''}">${x.v}</td><td>${x.c}</td><td>${x.f}</td><td>${x.p}</td></tr>`}),'1000px')}</section>`}
function coreTable(){
 const spec=window.CQKesiswaanReport.tables(S.data,{from:S.from,to:S.to,classId:S.classId}).find(x=>x.id===S.tab);
 if(!spec)return null;
 const size=100,pages=Math.max(1,Math.ceil(spec.rows.length/size));S.page=Math.min(S.page,pages-1);
 const rows=spec.rows.slice(S.page*size,(S.page+1)*size).map(row=>'<tr>'+row.map((v,i)=>{
  let value=v==null?'—':(spec.percent||[]).includes(i)?(100*v).toLocaleString('id-ID',{maximumFractionDigits:1})+'%':v;
  const kind=['Nihil','Lengkap','Sudah dilaporkan'].includes(v)?'green':String(v).startsWith('Belum')?'amber':'';
  return `<td class="${typeof v==='number'?'ksr2-right':''}">${kind?badge(value,kind):E(value)}</td>`;
 }).join('')+'</tr>');
 return `<section class="ksr2-sec"><div class="ksr2-head"><h2>${E(spec.name)}</h2><span class="ksr2-note">${spec.rows.length.toLocaleString('id-ID')} baris</span></div><p class="ksr2-note">${E(spec.note)}</p>${table(spec.headers,rows)}<div class="ksr2-pagination"><button class="ksr2-btn" data-page="-1" ${S.page===0?'disabled':''}>Sebelumnya</button><span>Halaman ${S.page+1} / ${pages}</span><button class="ksr2-btn" data-page="1" ${S.page+1>=pages?'disabled':''}>Berikutnya</button></div></section>`;
}
/* ---- Peringkat & Rekap: agregasi dari snapshot report_export lengkap dan terotorisasi ---- */
const RK={data:null,sub:'kehadiran',exporting:false};
const RKSUB=[['kehadiran','Kehadiran'],['pelanggaran','Pelanggaran'],['reward','Reward'],['telat','Keterlambatan'],['laporan','Laporan Guru']];
const N=v=>Number(v||0).toLocaleString('id-ID');
const PCT=(a,b)=>b?(100*a/b).toLocaleString('id-ID',{maximumFractionDigits:1})+'%':'—';
const RATIO=(a,b)=>b?a/b:null;
const nameOf=x=>String(x.kelas||x.jenis||x.nama||'');
const byDesc=(arr,f)=>(arr||[]).slice().sort((a,b)=>f(b)-f(a)||nameOf(a).localeCompare(nameOf(b),'id',{numeric:true}));
const sumOf=(arr,k)=>(arr||[]).reduce((s,x)=>s+Number(x[k]||0),0);
function rkRank(rows,render,head,min){return table(head,rows.map((x,i)=>'<tr><td class="ksr2-right">'+(i+1)+'</td>'+render(x)+'</tr>'),min||'720px')}
function td(v,right){return `<td${right?' class="ksr2-right"':''}>${E(v)}</td>`}
function groupDetails(rows,unit){
 const g=new Map();(rows||[]).forEach(x=>{if(!g.has(x.kelas))g.set(x.kelas,[]);g.get(x.kelas).push(x)});
 const list=[...g.entries()].map(([k,a])=>({k,a:a.slice().sort((p,q)=>q.n-p.n||p.jenis.localeCompare(q.jenis,'id')),t:sumOf(a,'n')})).sort((p,q)=>q.t-p.t||p.k.localeCompare(q.k,'id',{numeric:true}));
 if(!list.length)return '<div class="ksr2-empty">Belum ada data.</div>';
 return list.map(x=>`<details style="border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-bottom:8px;background:#fff"><summary style="cursor:pointer;font-weight:800">${E(x.k)} · ${N(x.t)} ${E(unit)} · ${x.a.length} jenis</summary>${rkRank(x.a,y=>td(y.jenis)+td(N(y.n),true)+td(PCT(y.n,x.t),true),['No','Jenis','Jumlah','% di kelas ini'],'520px')}</details>`).join('');
}
function rekapKehadiran(d){
 const rows=byDesc(d.kehadiran,x=>x.total?RATIO(x.hadir+x.terlambat,x.total):-1);
 const tot=sumOf(d.kehadiran,'total'),ok=sumOf(d.kehadiran,'hadir')+sumOf(d.kehadiran,'terlambat');
 const valid=rows.filter(x=>x.total>0),top=valid[0],low=valid[valid.length-1];
 return `<div class="ksr2-grid" style="margin-bottom:12px">${K('Catatan kehadiran',N(tot),'seluruh kelas')}${K('Persentase hadir',PCT(ok,tot),'hadir + terlambat')}${K('Kehadiran tertinggi',top?top.kelas:'—',top?PCT(top.hadir+top.terlambat,top.total):'')}${K('Kehadiran terendah',low?low.kelas:'—',low?PCT(low.hadir+low.terlambat,low.total):'')}</div>
 <section class="ksr2-sec"><h2>Kehadiran per Kelas</h2><p class="ksr2-note">Urut dari persentase hadir terbesar. Persentase hadir = (Hadir + Terlambat) / total catatan. Jumlah hari tercatat tiap kelas bisa berbeda; jumlah siswa memakai roster semester aktif. Bandingkan dengan hati-hati.</p>${rkRank(rows,x=>td(x.kelas)+td(N(x.siswa),true)+td(N(x.hari),true)+td(N(x.total),true)+td(N(x.hadir),true)+td(N(x.sakit),true)+td(N(x.izin),true)+td(N(x.terlambat),true)+td(N(x.alfa),true)+td(PCT(x.hadir+x.terlambat,x.total),true)+td(PCT(x.alfa,x.total),true)+td(PCT(x.sakit+x.izin+x.alfa,x.total),true),['No','Kelas','Siswa','Hari tercatat','Catatan','Hadir','Sakit','Izin','Terlambat','Alfa','% Hadir','% Alfa','% Tidak hadir'],'1000px')}</section>`;
}
function rekapPelanggaran(d){
 const kel=byDesc(d.pelanggaran_kelas,x=>x.total-x.telat),jen=d.pelanggaran_jenis||[],tot=sumOf(d.pelanggaran_kelas,'total'),tel=sumOf(d.pelanggaran_kelas,'telat');
 return `<div class="ksr2-grid" style="margin-bottom:12px">${K('Total catatan pelanggaran',N(tot),'termasuk Telat')}${K('Pelanggaran selain Telat',N(tot-tel),'')}${K('Jenis pelanggaran',N(jen.length),'yang pernah tercatat')}${K('Total poin',N(sumOf(d.pelanggaran_kelas,'poin')),'')}</div>
 <section class="ksr2-sec" style="margin-bottom:12px"><h2>Pelanggaran per Kelas</h2><p class="ksr2-note">Urut dari pelanggaran selain Telat terbanyak. Keterlambatan dipisah karena jumlahnya besar; rinciannya ada di tab Keterlambatan.</p>${rkRank(kel,x=>td(x.kelas)+td(N(x.total),true)+td(N(x.telat),true)+td(N(x.total-x.telat),true)+td(N(x.poin),true)+td(N(x.siswa),true),['No','Kelas','Total catatan','Telat','Selain Telat','Total poin','Siswa melanggar'],'700px')}</section>
 <section class="ksr2-sec" style="margin-bottom:12px"><h2>Jenis Pelanggaran Terbanyak</h2>${rkRank(jen,x=>td(x.jenis)+td(x.kategori)+td(N(x.n),true)+td(PCT(x.n,tot),true)+td(N(x.poin),true)+td(N(x.siswa),true),['No','Jenis pelanggaran','Kategori','Jumlah','% dari total','Total poin','Siswa'],'760px')}</section>
 <section class="ksr2-sec"><h2>Jenis Pelanggaran per Kelas</h2><p class="ksr2-note">Kelas diurut dari catatan terbanyak. Ketuk nama kelas untuk melihat rincian jenisnya.</p>${groupDetails(d.pelanggaran_kelas_jenis,'catatan')}</section>`;
}
function rekapReward(d){
 const kel=byDesc(d.reward_kelas,x=>x.total),jen=d.reward_jenis||[],tot=sumOf(d.reward_kelas,'total');
 return `<div class="ksr2-grid" style="margin-bottom:12px">${K('Total reward',N(tot),'')}${K('Total poin',N(sumOf(d.reward_kelas,'poin')),'')}${K('Jenis reward',N(jen.length),'yang pernah tercatat')}${K('Siswa penerima',N(sumOf(d.reward_kelas,'siswa_penerima')),'dari seluruh kelas')}</div>
 <section class="ksr2-sec" style="margin-bottom:12px"><h2>Reward per Kelas</h2><p class="ksr2-note">Urut dari reward terbanyak. Perbedaan antar kelas bisa besar karena kebiasaan input guru yang tidak merata, jadi jangan langsung dipakai untuk menilai kelas.</p>${rkRank(kel,x=>td(x.kelas)+td(N(x.siswa),true)+td(N(x.total),true)+td(N(x.poin),true)+td(N(x.siswa_penerima),true)+td(x.siswa?(x.total/x.siswa).toLocaleString('id-ID',{maximumFractionDigits:1}):'—',true),['No','Kelas','Siswa','Reward','Total poin','Siswa penerima','Rata-rata per siswa'],'700px')}</section>
 <section class="ksr2-sec" style="margin-bottom:12px"><h2>Jenis Reward Terbanyak</h2>${rkRank(jen,x=>td(x.jenis)+td(x.kategori)+td(N(x.n),true)+td(PCT(x.n,tot),true)+td(N(x.poin),true)+td(N(x.siswa),true),['No','Jenis reward','Kategori','Jumlah','% dari total','Total poin','Siswa'],'760px')}</section>
 <section class="ksr2-sec"><h2>Jenis Reward per Kelas</h2><p class="ksr2-note">Ketuk nama kelas untuk melihat seluruh jenis reward di kelas itu.</p>${groupDetails(d.reward_kelas_jenis,'reward')}</section>`;
}
function rekapTelat(d){
 const kel=byDesc(d.telat_kelas,x=>x.kejadian),tot=sumOf(d.telat_kelas,'kejadian'),sw=byDesc(d.telat_jam,x=>x.n),menit=d.telat_jam_menit||[],hari=d.telat_hari||[],r=d.telat_jam_ringkas||{};
 const stu=d.telat_siswa||[];
 return `<div class="ksr2-grid" style="margin-bottom:12px">${K('Kejadian terlambat',N(tot),N(stu.length)+' pasangan siswa–kelas')}${K('Jam tersering',sw[0]?sw[0].rentang:'—',sw[0]?N(sw[0].n)+' kejadian':'')}${K('Menit tersering',menit[0]?menit[0].jam:'—',menit[0]?N(menit[0].n)+' kejadian':'')}${K('Hari tersering',hari[0]?hari[0].hari:'—',hari[0]?N(hari[0].n)+' kejadian':'')}</div>
 <section class="ksr2-sec" style="margin-bottom:12px"><h2>Keterlambatan per Kelas</h2><p class="ksr2-note">Urut dari kejadian terbanyak (catatan pelanggaran jenis Telat).</p>${rkRank(kel,x=>td(x.kelas)+td(N(x.siswa_kelas),true)+td(N(x.siswa_telat),true)+td(N(x.kejadian),true)+td(x.siswa_telat?(x.kejadian/x.siswa_telat).toLocaleString('id-ID',{maximumFractionDigits:1}):'—',true)+td(PCT(x.siswa_telat,x.siswa_kelas),true),['No','Kelas','Siswa kelas','Siswa pernah telat','Kejadian','Rata-rata per siswa telat','% siswa pernah telat'],'760px')}</section>
 <section class="ksr2-sec" style="margin-bottom:12px"><h2>Jam Keterlambatan</h2><p class="ksr2-note">Jam diketahui pada ${N(r.jam_diketahui)} dari ${N(r.kejadian)} kejadian. Hanya jam eksplisit dalam catatan petugas dihitung; jam yang tidak dicatat tidak diperkirakan. Urut dari yang terbanyak.</p>${rkRank(sw,x=>td(x.rentang)+td(N(x.n),true)+td(PCT(x.n,r.jam_diketahui),true),['No','Rentang jam','Kejadian','% dari yang diketahui'],'480px')}
 <h2 style="margin-top:14px">Rentang 15 Menit Tersering</h2>${rkRank(menit,x=>td(x.jam)+td(N(x.n),true),['No','Jam','Kejadian'],'380px')}</section>
 <section class="ksr2-sec" style="margin-bottom:12px"><h2>Hari, Bulan, dan Alasan</h2><h3 style="margin:8px 0 4px">Per hari</h3>${rkRank(hari,x=>td(x.hari)+td(N(x.n),true),['No','Hari','Kejadian'],'380px')}<h3 style="margin:12px 0 4px">Per bulan</h3>${rkRank(d.telat_bulan||[],x=>td(x.bulan)+td(N(x.n),true),['No','Bulan','Kejadian'],'380px')}<h3 style="margin:12px 0 4px">Alasan terbanyak</h3>${rkRank(d.telat_alasan||[],x=>td(x.alasan)+td(N(x.n),true),['No','Alasan','Kejadian'],'380px')}</section>
 <section class="ksr2-sec"><h2>Siswa dengan Keterlambatan Terbanyak</h2><p class="ksr2-note">Menampilkan 50 teratas dari ${N(stu.length)} pasangan siswa–kelas. Daftar lengkap ada di Excel. Untuk keperluan internal Kesiswaan.</p>${rkRank(stu.slice(0,50),x=>td(x.nama)+td(x.kelas)+td(N(x.n),true),['No','Nama siswa','Kelas','Jumlah terlambat'],'520px')}</section>`;
}
function rekapLaporan(d){
 const kel=byDesc((d.laporan_kelas||[]).map(x=>({...x,total:x.catatan_walas+x.kasus+x.masalah_kelas+x.dukungan})),x=>x.total).filter(x=>x.total>0),jen=d.laporan_jenis||[];
 return `<div class="ksr2-grid" style="margin-bottom:12px">${K('Total laporan',N(sumOf(kel,'total')),'pada periode terpilih')}${K('Catatan walas',N(sumOf(kel,'catatan_walas')),'')}${K('Masalah kelas',N(sumOf(kel,'masalah_kelas')),'')}${K('Kasus & dukungan',N(sumOf(kel,'kasus')+sumOf(kel,'dukungan')),'')}</div>
 <section class="ksr2-sec" style="margin-bottom:12px"><h2>Laporan Guru dan Masalah Siswa per Kelas</h2><p class="ksr2-note">Urut dari laporan terbanyak. Kelas tanpa laporan tidak ditampilkan. Catatan walas berasal dari student_case_notes; jenis lain berasal dari catatan kesiswaan. Satu siswa dapat memiliki beberapa catatan. Dukungan adalah siswa yang didampingi (misalnya yatim atau dhuafa), bukan pelanggaran.</p>${rkRank(kel,x=>td(x.kelas)+td(N(x.catatan_walas),true)+td(N(x.kasus),true)+td(N(x.masalah_kelas),true)+td(N(x.dukungan),true)+td(N(x.total),true),['No','Kelas','Catatan walas','Kasus Kesiswaan','Masalah kelas','Dukungan siswa','Total'],'700px')}</section>
 <section class="ksr2-sec"><h2>Jenis Laporan Terbanyak</h2><p class="ksr2-note">Rincian setiap kasus tetap hanya di menu Kasus Siswa karena bersifat sensitif.</p>${rkRank(jen,x=>td(x.sumber)+td(x.jenis)+td(N(x.n),true),['No','Sumber','Jenis','Jumlah'],'560px')}</section>`;
}
function rekapBody(){
 if(!authorizedSnapshot())return '<div class="ksr2-empty">Muat ulang laporan untuk sesi dan filter saat ini.</div>';
 let d;try{d=window.CQKesiswaanRekap.aggregate(S.data,{from:S.from,to:S.to,classId:S.classId})}catch(e){return '<div class="ksr2-error">Rekap gagal dimuat. Periksa dependensi laporan.</div>'}
 RK.data=d;
 const nav=`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px">${RKSUB.map(([id,l])=>`<button type="button" class="ksr2-btn${RK.sub===id?' primary':''}" data-rk="${id}">${l}</button>`).join('')}<span style="flex:1"></span><button type="button" class="ksr2-btn" data-rk-xls ${RK.exporting?'disabled':''}>${RK.exporting?'Menyiapkan Excel…':'Download Rekap (Excel)'}</button></div>`;
 const view=RK.sub==='pelanggaran'?rekapPelanggaran(d):RK.sub==='reward'?rekapReward(d):RK.sub==='telat'?rekapTelat(d):RK.sub==='laporan'?rekapLaporan(d):rekapKehadiran(d);
 return nav+view;
}
function rekapClick(e){
 const s=e.target.closest('[data-rk]');if(s){RK.sub=s.dataset.rk;drawBody();return true}
 
 const x=e.target.closest('[data-rk-xls]');if(x){if(!x.disabled)rekapExcel();return true}
 return false;
}
async function rekapExcel(){
 if(!authorizedSnapshot()||RK.exporting||S.loading)return;const snapshot=S.data,owner=token(),from=S.from,to=S.to,host=document.getElementById('ksr2-body'),d=window.CQKesiswaanRekap.aggregate(snapshot,{from,to,classId:S.classId});RK.exporting=true;drawBody();controls();
 try{
  const X=await loadExcel(),wb=new X.Workbook(),F='Tahoma';
  const add=(name,title,head,rows,widths)=>{
   const ws=wb.addWorksheet(name,{views:[{state:'frozen',ySplit:4}]});
   ws.getCell('A1').value=title;ws.getCell('A1').font={name:F,bold:true,size:13};
   ws.getCell('A2').value='SD Islam Tahfizh Cahaya Qur’an · periode '+S.from+' s.d. '+S.to;ws.getCell('A2').font={name:F,italic:true,size:9,color:{argb:'FF595959'}};
   const h=ws.getRow(4);head.forEach((t,i)=>{const c=h.getCell(i+1);c.value=t;c.font={name:F,bold:true,color:{argb:'FFFFFFFF'},size:10};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1F4E78'}};c.alignment={horizontal:'center',vertical:'middle',wrapText:true}});h.height=30;
   rows.forEach((r,ri)=>{const row=ws.getRow(5+ri);r.forEach((v,i)=>{const c=row.getCell(i+1);c.value=v;c.font={name:F,size:10};c.border={top:{style:'thin',color:{argb:'FFBFBFBF'}},bottom:{style:'thin',color:{argb:'FFBFBFBF'}},left:{style:'thin',color:{argb:'FFBFBFBF'}},right:{style:'thin',color:{argb:'FFBFBFBF'}}};if(typeof v==='number'&&String(head[i]).startsWith('%'))c.numFmt='0.0%'})});
   widths.forEach((w,i)=>ws.getColumn(i+1).width=w);return ws;
  };
  const idx=a=>a.map((r,i)=>[i+1,...r]);
  const kh=byDesc(d.kehadiran,x=>x.total?RATIO(x.hadir+x.terlambat,x.total):-1);
  add('Kehadiran','Kehadiran per Kelas (persentase hadir terbesar)',['No','Kelas','Siswa','Hari tercatat','Catatan','Hadir','Sakit','Izin','Terlambat','Alfa','% Hadir','% Alfa','% Tidak hadir'],idx(kh.map(x=>[x.kelas,x.siswa,x.hari,x.total,x.hadir,x.sakit,x.izin,x.terlambat,x.alfa,RATIO(x.hadir+x.terlambat,x.total),RATIO(x.alfa,x.total),RATIO(x.sakit+x.izin+x.alfa,x.total)])),[6,13,8,10,10,9,9,9,10,8,10,10,12]);
  const pk=byDesc(d.pelanggaran_kelas,x=>x.total-x.telat);
  add('Pelanggaran per Kelas','Pelanggaran per Kelas (selain Telat terbanyak)',['No','Kelas','Total catatan','Telat','Selain Telat','Total poin','Siswa melanggar'],idx(pk.map(x=>[x.kelas,x.total,x.telat,x.total-x.telat,x.poin,x.siswa])),[6,13,14,9,13,11,15]);
  const pt=sumOf(d.pelanggaran_kelas,'total');
  add('Jenis Pelanggaran','Jenis Pelanggaran Terbanyak',['No','Jenis pelanggaran','Kategori','Jumlah','% dari total','Total poin','Siswa'],idx((d.pelanggaran_jenis||[]).map(x=>[x.jenis,x.kategori,x.n,RATIO(x.n,pt),x.poin,x.siswa])),[6,60,11,10,12,11,9]);
  const kj=(rows)=>{const g=new Map();(rows||[]).forEach(x=>g.set(x.kelas,(g.get(x.kelas)||0)+x.n));return (rows||[]).slice().sort((a,b)=>g.get(b.kelas)-g.get(a.kelas)||a.kelas.localeCompare(b.kelas,'id',{numeric:true})||b.n-a.n).map(x=>[x.kelas,x.jenis,x.n])};
  add('Kelas x Jenis Pelanggaran','Jenis Pelanggaran per Kelas (lengkap)',['Kelas','Jenis pelanggaran','Jumlah'],kj(d.pelanggaran_kelas_jenis),[13,66,10]);
  const rk=byDesc(d.reward_kelas,x=>x.total);
  add('Reward per Kelas','Reward per Kelas (terbanyak)',['No','Kelas','Siswa','Reward','Total poin','Siswa penerima','Rata-rata per siswa'],idx(rk.map(x=>[x.kelas,x.siswa,x.total,x.poin,x.siswa_penerima,x.siswa?x.total/x.siswa:0])),[6,13,9,10,11,15,18]);
  const rt=sumOf(d.reward_kelas,'total');
  add('Jenis Reward','Jenis Reward Terbanyak',['No','Jenis reward','Kategori','Jumlah','% dari total','Total poin','Siswa'],idx((d.reward_jenis||[]).map(x=>[x.jenis,x.kategori,x.n,RATIO(x.n,rt),x.poin,x.siswa])),[6,60,16,10,12,11,9]);
  add('Kelas x Jenis Reward','Jenis Reward per Kelas (lengkap)',['Kelas','Jenis reward','Jumlah'],kj(d.reward_kelas_jenis),[13,66,10]);
  const tk=byDesc(d.telat_kelas,x=>x.kejadian);
  add('Keterlambatan per Kelas','Keterlambatan per Kelas (terbanyak)',['No','Kelas','Siswa kelas','Siswa pernah telat','Kejadian','Rata-rata per siswa telat','% siswa pernah telat'],idx(tk.map(x=>[x.kelas,x.siswa_kelas,x.siswa_telat,x.kejadian,x.siswa_telat?x.kejadian/x.siswa_telat:0,RATIO(x.siswa_telat,x.siswa_kelas)])),[6,13,11,16,10,20,20]);
  const jr=d.telat_jam_ringkas||{};
  const wj=add('Jam Terlambat','Jam Keterlambatan (terbanyak)',['No','Rentang jam','Kejadian','% dari yang diketahui','Dari jam catatan petugas'],idx(byDesc(d.telat_jam,x=>x.n).map(x=>[x.rentang,x.n,RATIO(x.n,jr.jam_diketahui),x.dari_catatan])),[6,16,10,20,22]);
  let r0=5+(d.telat_jam||[]).length+2;
  const sub=(ws,title,head,rows)=>{ws.getCell(r0,1).value=title;ws.getCell(r0,1).font={name:F,bold:true};r0++;head.forEach((t,i)=>{const c=ws.getCell(r0,i+1);c.value=t;c.font={name:F,bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1F4E78'}}});r0++;rows.forEach(r=>{r.forEach((v,i)=>{const c=ws.getCell(r0,i+1);c.value=v;c.font={name:F,size:10}});r0++});r0++};
  sub(wj,'15 menit tersering',['No','Jam','Kejadian'],(d.telat_jam_menit||[]).map((x,i)=>[i+1,x.jam,x.n]));
  sub(wj,'Per hari',['No','Hari','Kejadian'],(d.telat_hari||[]).map((x,i)=>[i+1,x.hari,x.n]));
  sub(wj,'Per bulan',['No','Bulan','Kejadian'],(d.telat_bulan||[]).map((x,i)=>[i+1,x.bulan,x.n]));
  sub(wj,'Alasan terbanyak',['No','Alasan','Kejadian'],(d.telat_alasan||[]).map((x,i)=>[i+1,x.alasan,x.n]));
  wj.getCell(r0,1).value='Jam diketahui pada '+jr.jam_diketahui+' dari '+jr.kejadian+' kejadian ('+jr.jam_dari_catatan+' dari jam yang diketik petugas, jam yang tidak dicatat tidak diperkirakan).';wj.getCell(r0,1).font={name:F,italic:true,size:9};
  add('Siswa Sering Terlambat','Siswa dengan Keterlambatan Terbanyak (internal Kesiswaan)',['No','Nama siswa','Kelas','Jumlah terlambat'],idx((d.telat_siswa||[]).map(x=>[x.nama,x.kelas,x.n])),[6,40,11,16]);
  const lk=byDesc((d.laporan_kelas||[]).map(x=>({...x,total:x.catatan_walas+x.kasus+x.masalah_kelas+x.dukungan})),x=>x.total).filter(x=>x.total>0);
  const wl=add('Laporan Guru','Laporan Guru dan Masalah Siswa per Kelas (terbanyak)',['No','Kelas','Catatan walas','Kasus Kesiswaan','Masalah kelas','Dukungan siswa','Total'],idx(lk.map(x=>[x.kelas,x.catatan_walas,x.kasus,x.masalah_kelas,x.dukungan,x.total])),[6,13,14,16,14,15,10]);
  r0=5+lk.length+2;sub(wl,'Jenis laporan terbanyak',['No','Sumber','Jenis','Jumlah'],(d.laporan_jenis||[]).map((x,i)=>[i+1,x.sumber,x.jenis,x.n]));
  wl.getColumn(3).width=40;
  const buf=await wb.xlsx.writeBuffer();if(!authorizedSnapshot()||owner!==token()||snapshot!==S.data||!host?.isConnected)throw Error('Sesi atau filter berubah. Muat ulang laporan.');const blob=new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`Rekap_Kesiswaan_${S.from}_sd_${S.to}.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  message('Excel rekap berhasil dibuat (11 sheet, seluruh baris periode dan kelas terpilih).');
 }catch(e){message('Download rekap gagal. '+e.message,true)}
 finally{RK.exporting=false;controls();if(S.tab==='peringkat')drawBody()}
}
function authorizedSnapshot(){return !!S.data&&allowed()&&!!token()&&S.owner===token()&&!S.dirty}
function body(){
 if(!authorizedSnapshot())return '<div class="ksr2-empty">Pilih periode lalu tekan Tampilkan.</div>';
 if(S.tab==='peringkat')return rekapBody();
 const core=coreTable();if(core!==null)return core;
 if(S.tab==='analitik')return classAnalytics();if(S.tab==='pembinaan')return coaching();if(S.tab==='tindaklanjut')return followups();if(S.tab==='layanan')return services();if(S.tab==='prestasi')return achievements();if(S.tab==='uks')return uks();if(S.tab==='siswa')return studentProfiles();return '';
}
function drawBody(){const h=document.getElementById('ksr2-body');if(h)h.innerHTML=body()}
window.addEventListener('storage',()=>{if(S.owner!==token()||!allowed()){S.data=null;RK.data=null;drawBody();controls()}});
function message(value,error=false){const h=document.getElementById('ksr2-status');if(h){h.textContent=value;h.className=error?'ksr2-error':'ksr2-note'}}
function controls(){
 const download=document.getElementById('ksr2-excel');if(download){download.disabled=!authorizedSnapshot()||S.loading||S.exporting||RK.exporting||S.dirty;download.textContent=S.exporting?'Menyiapkan Excel…':'Download Excel'}
 const print=document.getElementById('ksr2-print');if(print)print.disabled=!authorizedSnapshot()||S.loading||S.exporting||RK.exporting||S.dirty;
 const apply=document.getElementById('ksr2-apply');if(apply)apply.disabled=S.loading||S.exporting||RK.exporting;
 document.querySelectorAll('.ksr2-tab').forEach(b=>b.disabled=S.loading);
}
function fillClasses(){const el=document.getElementById('ksr2-class');if(!el||!S.data)return;el.innerHTML='<option value="">Semua kelas</option>'+S.data.classes.slice().sort((a,b)=>a.name.localeCompare(b.name,'id',{numeric:true})).map(x=>`<option value="${E(x.id)}" ${S.classId===x.id?'selected':''}>${E(x.name)}</option>`).join('')}
async function fetchData(){
 if(S.loading||S.exporting||RK.exporting||!allowed()||!token())return;
 const from=document.getElementById('ksr2-from').value,to=document.getElementById('ksr2-to').value,classId=document.getElementById('ksr2-class').value;
 if(!from||!to||from>to||to>today()||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||(Date.parse(to)-Date.parse(from))/86400000>365){S.dirty=true;controls();message('Pilih rentang tanggal yang valid, maksimal 366 hari dan tidak melewati hari ini.',true);return}
 const request=++S.request,owner=token();S.owner=owner;S.loading=true;S.data=null;RK.data=null;controls();
 const host=document.getElementById('ksr2-body');host.innerHTML='<div class="ksr2-loading">Memuat seluruh data periode terpilih…</div>';message('');
 try{
  const data=await post(API,{action:'report_export',start_date:from,end_date:to,class_id:classId});
  if(request!==S.request||owner!==token()||!allowed()||!host.isConnected)return;
  if(!window.CQKesiswaanReport)throw Error('Modul laporan belum dimuat. Muat ulang halaman.');
  if(data.complete!==true)throw Error('Kelengkapan data belum dapat dipastikan. Silakan muat ulang.');
  S.data=data;S.from=from;S.to=to;S.classId=classId;S.page=0;
  S.dirty=document.getElementById('ksr2-from').value!==from||document.getElementById('ksr2-to').value!==to||document.getElementById('ksr2-class').value!==classId;
  if(!S.dirty)fillClasses();const printPeriod=document.querySelector('.ksr2-print-title p');if(printPeriod)printPeriod.textContent=from+' s.d. '+to;drawBody();
  message(`Data ditampilkan: ${fmtDate(from)}–${fmtDate(to)} · ${classId?data.classes.find(x=>x.id===classId)?.name||classId:'Semua kelas'}.`+(S.dirty?' Filter berubah; tekan Tampilkan.':''));
 }catch(e){if(request===S.request&&host.isConnected&&owner===token()&&allowed()){S.data=null;host.innerHTML='<div class="ksr2-empty">Data belum tersedia untuk diunduh.</div>';message('Laporan gagal dimuat. '+e.message,true)}}
 finally{if(request===S.request){S.loading=false;controls()}}
}
let excelPromise;
function loadExcel(){
 if(window.ExcelJS)return Promise.resolve(window.ExcelJS);
 if(!excelPromise)excelPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
  const timer=setTimeout(()=>fail(),30000);
  function fail(){clearTimeout(timer);script.remove();excelPromise=null;reject(Error('Pustaka Excel belum dapat dimuat. Periksa koneksi lalu coba lagi.'))}
  script.onerror=fail;script.onload=()=>{clearTimeout(timer);if(window.ExcelJS)resolve(window.ExcelJS);else fail()};document.head.appendChild(script);
 });
 return excelPromise;
}
async function downloadExcel(){
 if(!authorizedSnapshot()||S.loading||S.exporting||RK.exporting)return;
 const snapshot=S.data,filter={from:S.from,to:S.to,classId:S.classId},owner=token(),host=document.getElementById('ksr2-body');S.exporting=true;controls();
 try{
  const ExcelJS=await loadExcel(),wb=await window.CQKesiswaanReport.workbook(ExcelJS,snapshot,filter),buffer=await wb.xlsx.writeBuffer();
  if(!authorizedSnapshot()||owner!==token()||snapshot!==S.data||!host?.isConnected)throw Error('Sesi berubah. Silakan muat ulang laporan.');
  const blob=new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  const scope=filter.classId?snapshot.classes.find(x=>x.id===filter.classId)?.name||'Kelas':'Semua_Kelas';
  a.href=url;a.download=`Laporan_Kesiswaan_${scope.replace(/[^a-z0-9_-]/gi,'_')}_${filter.from}_sd_${filter.to}.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  message('Excel berhasil dibuat: 7 sheet, seluruh baris sesuai periode dan kelas yang ditampilkan.');
 }catch(e){message('Download gagal. '+e.message,true)}finally{S.exporting=false;controls()}
}
function printReport(){
 if(!authorizedSnapshot()||S.loading||S.exporting||RK.exporting)return;
 const spec=window.CQKesiswaanReport.tables(S.data,{from:S.from,to:S.to,classId:S.classId}).find(x=>x.id===S.tab),host=document.getElementById('ksr2-body');
 if(spec)host.innerHTML=`<section class="ksr2-sec"><h2>${E(spec.name)}</h2><p class="ksr2-note">${E(spec.note)}</p>${table(spec.headers,spec.rows.map(row=>'<tr>'+row.map((v,i)=>'<td>'+E(v==null?'—':(spec.percent||[]).includes(i)?(v*100).toFixed(1)+'%':v)+'</td>').join('')+'</tr>'))}</section>`;
 try{window.print()}finally{drawBody()}
}
function render(content=document.getElementById('content')){
 if(!content)return;if(!allowed()||!token()){S.data=null;RK.data=null;++S.request;content.innerHTML='<div class="ksr2-error">Anda tidak memiliki akses laporan ini.</div>';return}
 css();++S.request;S.loading=false;S.data=null;RK.data=null;S.owner=token();S.dirty=false;S.page=0;RK.sub='kehadiran';
 if(!S.from||S.to>today()){const p=defaultPeriod();S.from=p.from;S.to=p.to}
 content.innerHTML=`<div class="ksr2"><div class="ksr2-print-title"><h1>Laporan Kesiswaan Terpusat</h1><p>${E(S.from)} s.d. ${E(S.to)}</p></div><div class="ksr2-head"><div><div class="ksr2-eyebrow">SD ISLAM TAHFIZH CAHAYA QUR’AN</div><h1>Laporan Kesiswaan Terpusat</h1><div class="ksr2-sub">Pilih periode dan kelas, lalu unduh laporan ketika diperlukan. Jumlah siswa menggunakan roster semester aktif.</div></div><div class="ksr2-actions"><button class="ksr2-btn" id="ksr2-print" disabled>Cetak / PDF</button><button class="ksr2-btn primary" id="ksr2-excel" disabled>Download Excel</button></div></div><div class="ksr2-filter"><label>Dari tanggal<input id="ksr2-from" type="date" value="${E(S.from)}" max="${today()}"></label><label>Sampai tanggal<input id="ksr2-to" type="date" value="${E(S.to)}" max="${today()}"></label><label>Kelas<select id="ksr2-class"><option value="">Semua kelas</option></select></label><button class="ksr2-btn primary" id="ksr2-apply">Tampilkan</button></div><div id="ksr2-status" role="status" aria-live="polite"></div><p class="ksr2-note">Excel: Ringkasan, Absensi, Detail Absensi, Kedisiplinan, Reward, Pemantauan, dan Catatan Siswa. Seluruh baris ikut diunduh, termasuk yang tidak terlihat pada halaman tabel saat ini.</p><div class="ksr2-tabs">${tabs.map(x=>`<button class="ksr2-tab ${S.tab===x[0]?'active':''}" data-tab="${x[0]}">${E(x[1])}</button>`).join('')}</div><div id="ksr2-body"></div></div>`;
 // Fresh reads per entry prevent report data from crossing account/role transitions.
 S.classId='';
 ['ksr2-from','ksr2-to','ksr2-class'].forEach(id=>document.getElementById(id).onchange=()=>{S.dirty=true;RK.data=null;drawBody();controls();message('Filter berubah. Tekan Tampilkan untuk memperbarui laporan dan unduhan.')});
 document.getElementById('ksr2-apply').onclick=fetchData;
 document.getElementById('ksr2-excel').onclick=downloadExcel;
 document.getElementById('ksr2-print').onclick=printReport;
 content.querySelector('.ksr2-tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b||S.loading)return;S.tab=b.dataset.tab;S.page=0;content.querySelectorAll('.ksr2-tab').forEach(x=>x.classList.toggle('active',x===b));drawBody()};
 content.querySelector('#ksr2-body').onclick=e=>{if(rekapClick(e))return;const b=e.target.closest('[data-page]');if(b&&!b.disabled){S.page+=Number(b.dataset.page);drawBody()}};
 fetchData();
}
window.renderKesiswaanSuperReport=render;
})();
