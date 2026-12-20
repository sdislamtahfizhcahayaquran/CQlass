/* CQlass — Admin sidebar clean */
(function(){
'use strict';
if(window.__cqAdminSidebarClean)return;
function role(){try{return String(currentUser?.role||'').toLowerCase()}catch(_){return''}}
function isAdmin(){return role()==='admin'}
function style(){
  if(document.getElementById('cq-admin-side-css'))return;
  const el=document.createElement('style');el.id='cq-admin-side-css';
  el.textContent=`.cq-admin-side{padding:16px 12px 24px;display:flex;flex-direction:column;gap:2px}.cq-admin-nav{width:100%;min-height:40px;height:auto;border:0;border-radius:11px;background:transparent;color:#2c4a48;padding:0 12px;display:flex;align-items:center;gap:11px;font:600 13.5px/1.2 'Plus Jakarta Sans',Inter,system-ui,sans-serif;text-align:left;cursor:pointer;transition:background .12s,color .12s}.cq-admin-nav:hover{background:#eaf5f3;color:#0b5e5a}.cq-admin-nav.active{background:#0a6e6e;color:#fff;box-shadow:0 6px 14px rgba(10,110,110,.2)}.cq-admin-nav svg{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;opacity:.9}.cq-admin-nav span{flex:1;min-width:0;white-space:normal;line-height:1.25;padding:9px 0}.cq-admin-nav.home{min-height:44px;font-weight:700;margin-bottom:4px}.cq-admin-section{margin:14px 12px 4px;font-size:10px;font-weight:800;letter-spacing:.11em;color:#7a918f;text-transform:uppercase}.cq-admin-ext{font-size:10px;font-weight:700;color:#8aa09e;flex:none}.cq-admin-nav.active .cq-admin-ext{color:#cdeee8}.cq-admin-more{width:100%;margin:14px 0 2px;border:0;background:transparent;display:flex;align-items:center;gap:8px;padding:6px 12px;cursor:pointer;text-align:left;font:inherit;color:#7a918f}.cq-admin-more span{font-size:10px;font-weight:800;letter-spacing:.11em;text-transform:uppercase}.cq-admin-more small{flex:1;font-size:10.5px;color:#9aaeac;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cq-admin-more svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;transition:transform .15s}.cq-admin-more.open svg{transform:rotate(180deg)}.cq-admin-more:hover{color:#0a6e6e}.cq-admin-more-items[hidden]{display:none}#cq-admin-tabs{padding:0 0 14px}.cq-admin-tabs-in{max-width:1180px;margin:0 auto;display:flex;gap:6px;padding:5px;background:#fff;border:1px solid #dbe8e6;border-radius:14px;width:max-content;max-width:100%;overflow-x:auto}#cq-admin-tabs button{flex:none;border:0;background:transparent;border-radius:10px;padding:0 16px;min-height:38px;font:700 13px/1 'Plus Jakarta Sans',Inter,system-ui,sans-serif;color:#5f7775;cursor:pointer;white-space:nowrap}#cq-admin-tabs button:hover{color:#0a6e6e;background:#f1f8f7}#cq-admin-tabs button.on{background:#0a6e6e;color:#fff}
body.cq-admin-ui #sidebar,body.cq-admin-ui .sidebar{background-image:linear-gradient(180deg,#ffffff 0%,#f1faf7 100%)!important;background-size:100% 100%!important}`;
  document.head.appendChild(el)
}
const I={
  dashboard:'<svg viewBox="0 0 24 24"><path d="M4 13h7V4H4zM13 20h7v-9h-7zM4 20h7v-5H4zM13 9h7V4h-7z"/></svg>',
  cal:'<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/></svg>',
  master:'<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v12c0 1.7 3.1 3 7 3s7-1.3 7-3V5"/></svg>',
  tp:'<svg viewBox="0 0 24 24"><path d="M5 4h14v16H5zM8 8h8M8 12h5"/></svg>',
  schedule:'<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M7 3v4M17 3v4M3.5 9.5h17"/></svg>',
  users:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6"/></svg>',
  roles:'<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-4 2.5-6 5-6s5 2 5 6M14 15c3 0 5 1.6 5 5"/><path d="M19 3v4M17 5h4"/></svg>',
  students:'<svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM8 9h8M8 13h5"/></svg>',
  uks:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
  halaqah:'<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-4 2-6 5-6s5 2 5 6M14 15c3 0 5 1.6 5 5"/></svg>',
  lock:'<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2.5"/></svg>',
  period:'<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M7 3v4M17 3v4M3.5 9.5h17M8 13h3M13 13h3M8 16h3"/></svg>',
  partner:'<svg viewBox="0 0 24 24"><path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M2 20c0-3.3 2.7-6 6-6 1.5 0 2.9.6 4 1.5 1.1-.9 2.5-1.5 4-1.5 3.3 0 6 2.7 6 6"/></svg>',
  ball:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6c3.6 3.6 9.2 3.6 12.8 0M5.6 18.4c3.6-3.6 9.2-3.6 12.8 0"/></svg>',
  task:'<svg viewBox="0 0 24 24"><path d="M9 5h10M9 12h10M9 19h10"/><path d="m4 5 1 1 2-2M4 12l1 1 2-2M4 19l1 1 2-2"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/></svg>',
  report:'<svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z"/><path d="M15 3v4h4M9 11h6M9 15h6M9 19h4"/></svg>'
};
/* Menu gabungan: satu tombol di sidebar, beberapa tab di atas halaman. */
const TABS={
 'academic-period':[['academic-period','Tahun Ajaran','openCleanAdminAcademicPeriod()'],['data-master','Kalender Akademik','openCleanAdminMaster()'],['report-period','Tanggal Rapor','openCleanAdminReportPeriod()']],
 'users':[['users','Guru & Pengguna','openCleanAdminUsers()'],['roles','Daftar Role','openCleanAdminRoles()']],
 'penugasan':[['penugasan','Penugasan Guru','openCleanAdminAssignments()'],['partner-kelas','Partner Kelas','openCleanAdminClassPartners()']],
 'rapor-readiness':[['rapor-readiness','Progres Rapor','openCleanAdminRaporReadiness()'],['rapor-detail','Nilai per Kelas','openCleanAdminRaporDetail()']],
 'ekskul':[['ekskul','Data Ekskul','openCleanAdminExtracurricular()'],['raw-ekskul','Impor Excel','cqAdminOpenRawEkskul()']]
};
window.cqAdminOpenRawEkskul=function(){if(typeof window.openCleanAdminRawEkskul==='function')window.openCleanAdminRawEkskul();set('raw-ekskul')};
function navOf(id){for(const[k,list]of Object.entries(TABS))if(list.some(t=>t[0]===id))return k;return id}
/* Bar tab ditaruh di dalam #content (bukan di sampingnya: .layout berupa flex baris).
   Halaman menulis ulang #content, jadi observer memasangnya kembali di paling atas. */
let tabEl=null,tabObs=null;
function keepTabs(c){if(tabObs)return;tabObs=new MutationObserver(()=>{if(tabEl&&c.firstChild!==tabEl)c.insertBefore(tabEl,c.firstChild)});tabObs.observe(c,{childList:true})}
function tabBar(id){const c=document.getElementById('content');let bar=tabEl;const key=navOf(id),list=TABS[key];
 if(!list||!c||!isAdmin()){if(bar)bar.remove();tabEl=null;return}
 if(!bar){bar=document.createElement('div');bar.id='cq-admin-tabs';bar.setAttribute('role','tablist')}
 tabEl=bar;keepTabs(c);
 if(c.firstChild!==bar)c.insertBefore(bar,c.firstChild);
 bar.innerHTML=`<div class="cq-admin-tabs-in">${list.map(([t,l,oc])=>`<button type="button" role="tab" aria-selected="${t===id}" class="${t===id?'on':''}" onclick="${oc}">${l}</button>`).join('')}</div>`}
function button(id,l,i,oc,ext){const domId=id==='roles'?' id="cq-role-manager-menu"':'';return `<button${domId} class="cq-admin-nav${id==='dashboard'?' home':''}${navOf(window.__cqAdminActive)===id?' active':''}" data-admin-nav="${id}" onclick="${oc}" title="${l}">${i}<span>${l}</span>${ext?'<small class="cq-admin-ext">↗</small>':''}</button>`}
function moreOpen(){try{return localStorage.getItem('cq_admin_more')==='1'}catch(_){return false}}
window.cqAdminToggleMore=function(){const open=!moreOpen();try{localStorage.setItem('cq_admin_more',open?'1':'0')}catch(_){}draw()};
function draw(active){
  try{document.body.classList.toggle('cq-admin-ui',isAdmin())}catch(_){}
  if(!isAdmin())return false;style();
  if(active)window.__cqAdminActive=active;
  if(!window.__cqAdminActive)window.__cqAdminActive='dashboard';
  tabBar(window.__cqAdminActive);
  const s=document.getElementById('sidebar');if(!s)return false;
  s.innerHTML=`<nav class="cq-admin-side" aria-label="Menu Admin">
    ${button('dashboard','Beranda',I.dashboard,'openCleanAdminDashboard()')}
    <div class="cq-admin-section">Periode</div>
    ${button('academic-period','Periode & Kalender',I.period,'openCleanAdminAcademicPeriod()')}
    ${button('input-access','Kunci Input',I.lock,'openCleanAdminInputAccess()')}
    <div class="cq-admin-section">Data</div>
    ${button('students','Data Siswa',I.students,'openCleanAdminStudents()')}
    ${button('users','Guru & Pengguna',I.users,'openCleanAdminUsers()')}
    ${button('master-tp','Master TP',I.tp,'openCleanAdminMasterTP()')}
    <div class="cq-admin-section">Penugasan</div>
    ${button('penugasan','Penugasan Guru',I.task,'openCleanAdminAssignments()')}
    ${button('edit-jadwal','Jadwal Mengajar',I.schedule,'openCleanAdminSchedule()')}
    ${button('saturday-agenda','Kegiatan Sabtu',I.schedule,'openCleanAdminSaturdayAgenda()')}
    ${button('halaqah','Pembagian Halaqah',I.halaqah,'openCleanAdminHalaqahRoute()')}
    <div class="cq-admin-section">Laporan</div>
    ${button('rapor-readiness','Progres Rapor',I.report,'openCleanAdminRaporReadiness()')}
    ${button('ranking','Ranking Nilai',I.star,'openCleanAdminRanking()')}
    ${button('laporan-cs','Laporan & Masukan',I.task,'openCleanAdminCsReports()')}
    ${(()=>{const ids=['ekskul','raw-ekskul','uks','kegiatan-khusus'];const open=moreOpen()||ids.includes(window.__cqAdminActive);return `<button type="button" class="cq-admin-more${open?' open':''}" onclick="cqAdminToggleMore()"><span>Lainnya</span><small>${open?'Tutup':'Ekskul, UKS, Kegiatan Khusus'}</small><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button><div class="cq-admin-more-items"${open?'':' hidden'}>${button('ekskul','Data Ekskul',I.ball,'openCleanAdminExtracurricular()')}${button('uks','Jadwal UKS',I.uks,'openCleanAdminUks()')}${button('kegiatan-khusus','Kegiatan Khusus',I.star,'openCleanAdminSpecialActivity()')}</div>`})()}  </nav>`;
  return true
}
function set(id){if(id==='penugasan-jadwal')id='penugasan';try{if(id!=='rapor-readiness'&&activeModule==='rapor-progress')activeModule='admin-'+id}catch(_){}window.__cqAdminActive=id;tabBar(id);const s=document.getElementById('sidebar');if(!s||!s.querySelector('.cq-admin-side')){draw(id);return}const nav=navOf(id);s.querySelectorAll('.cq-admin-nav').forEach(function(b){b.classList.toggle('active',b.dataset.adminNav===nav)})}
window.openCleanAdminPlanning=function(){if(!isAdmin())return;return window.openCleanAdminAssignments()};
window.openCleanAdminExtracurricular=function(){
  if(!isAdmin())return;set('ekskul');
  try{if(typeof activeModule!=='undefined')activeModule='kegiatan-ekskul'}catch(_){}
  const c=document.getElementById('content');if(!c)return;
  if(typeof window.renderKegiatanEkskul==='function')return window.renderKegiatanEkskul(c);
  c.innerHTML='<div class="card">Data Ekskul belum dapat dimuat. Silakan muat ulang halaman.</div>';
};
window.openCleanAdminDashboard=function(){
  if(!isAdmin())return;
  set('dashboard');
  try{if(typeof activeModule!=='undefined')activeModule='dashboard'}catch(_){}
  const c=document.getElementById('content');
  if(typeof window.renderAdminDashboard==='function')return window.renderAdminDashboard(c);
  if(c)c.innerHTML='<div class="card"><span class="spinner"></span> Memuat Dashboard Admin...</div>';
  let n=0;const t=setInterval(()=>{n++;if(typeof window.renderAdminDashboard==='function'){clearInterval(t);window.renderAdminDashboard(c)}else if(n>=30){clearInterval(t);if(c)c.innerHTML='<div class="card">Dashboard Admin belum dapat dimuat. Muat ulang halaman.</div>'}},100);
};
window.openCleanAdminMaster=function(){if(!isAdmin())return;set('data-master');window.renderAdminMasterData?.(document.getElementById('content'))};
window.openAdminDataMaster=window.openCleanAdminMaster;
window.openCleanAdminMasterTP=function(){if(!isAdmin())return;set('master-tp');try{if(typeof activeModule!=='undefined')activeModule='master-tp'}catch(_){}const c=document.getElementById('content');if(!c)return;dsCss();
 c.innerHTML='<div class="cq-ds"><div class="cq-ds-head"><div class="cq-ds-title">Master TP</div></div><div id="cq-admin-tp-upload"></div><iframe class="cq-ds-frame tp" src="master-tp.html?embed=1&v=20261202" title="Master Tujuan Pembelajaran"></iframe></div>';
 const f=c.querySelector('iframe');
 if(typeof window.cqTpUploadPanel==='function')window.cqTpUploadPanel(c.querySelector('#cq-admin-tp-upload'),{onDone:()=>{try{f.contentWindow.location.reload()}catch(_){}}});f.addEventListener('load',()=>{try{const d=f.contentDocument;const x=d.createElement('style');x.textContent='.top,a.back{display:none!important}body{background:#fff!important}.wrap{padding:14px}';d.head.appendChild(x)}catch(_){}})};
window.openCleanAdminSaturdayAgenda=function(){if(!isAdmin())return;set('saturday-agenda');if(window.openAdminTimesheetMaster)return window.openAdminTimesheetMaster();const script=document.createElement('script');script.src='admin-timesheet-master.js?v=20261220-admin';script.onload=()=>{if(isAdmin())window.openAdminTimesheetMaster?.()};script.onerror=()=>{document.getElementById('content').textContent='Gagal memuat pengaturan Sabtu.'};document.head.appendChild(script)};
window.openCleanAdminSchedule=function(){if(!isAdmin())return;set('edit-jadwal');window.renderAdminScheduleEditor?.(document.getElementById('content'))};
window.openCleanAdminUsers=function(){if(!isAdmin())return;set('users');window.renderAdminUsers?.(document.getElementById('content'))};
window.openCleanAdminRoles=function(){
  if(!isAdmin())return;
  set('roles');
  const c=document.getElementById('content');
  if(typeof window.renderRoleManager==='function')return window.renderRoleManager(c);
  if(c)c.innerHTML='<div class="card">Memuat Kelola Role...</div>';
  setTimeout(()=>{if(typeof window.renderRoleManager==='function')window.renderRoleManager(c);else if(c)c.innerHTML='<div class="card">Kelola Role belum dapat dimuat. Muat ulang halaman.</div>'},250)
};
window.openCleanAdminAcademicPeriod=function(){if(!isAdmin())return;set('academic-period');const c=document.getElementById('content');if(typeof window.renderAdminAcademicPeriod==='function')return window.renderAdminAcademicPeriod(c);if(c)c.innerHTML='<div class="card">Memuat Tahun Ajaran & Hari Efektif...</div>';setTimeout(()=>window.renderAdminAcademicPeriod?.(c),250)};
window.openCleanAdminReportPeriod=function(){
  if(!isAdmin())return;
  set('report-period');
  const c=document.getElementById('content');
  const open=()=>{
    try{
      if(typeof window.renderAdminReportPeriod==='function')return window.renderAdminReportPeriod(c);
      if(typeof MODULE_GROUPS!=='undefined'&&Array.isArray(MODULE_GROUPS)){
        for(const g of MODULE_GROUPS){
          const item=Array.isArray(g?.items)?g.items.find(x=>x&&x.id==='pengaturan-rapor'):null;
          if(item&&typeof item.render==='function')return item.render(c);
        }
      }
    }catch(_){ }
    return false;
  };
  if(open()!==false)return;
  if(c)c.innerHTML='<div class="card"><span class="spinner"></span> Memuat Pengaturan Rapor...</div>';
  if(!document.querySelector('script[data-cq-report-period-direct]')){
    const s=document.createElement('script');s.src='report-period-control.js?v=20261207-admin1';s.dataset.cqReportPeriodDirect='1';document.head.appendChild(s);
  }
  let n=0;const t=setInterval(()=>{n++;if(open()!==false||n>=20){clearInterval(t);if(n>=20&&c)c.innerHTML='<div class="card">Pengaturan Rapor belum dapat dimuat. Silakan muat ulang halaman.</div>'}},100)
};
window.openCleanAdminRaporDetail=function(){if(!isAdmin())return;set('rapor-detail');const c=document.getElementById('content');if(typeof window.renderAdminRaporReadiness==='function')return window.renderAdminRaporReadiness(c);if(c)c.innerHTML='<div class="card">Memuat nilai per kelas...</div>';setTimeout(()=>window.renderAdminRaporReadiness?.(c),200)};
window.openCleanAdminRaporReadiness=function(){if(!isAdmin())return;set('rapor-readiness');const c=document.getElementById('content');if(typeof window.renderAcademicRaporProgress==='function'){try{activeModule='rapor-progress'}catch(_){}return window.renderAcademicRaporProgress(c)}if(typeof window.renderAdminRaporReadiness==='function')return window.renderAdminRaporReadiness(c);if(c)c.innerHTML='<div class="card">Memuat Laporan Nilai Rapor...</div>';setTimeout(()=>window.renderAdminRaporReadiness?.(c),200)};
window.openCleanAdminRanking=function(){if(!isAdmin())return;set('ranking');try{if(typeof activeModule!=='undefined')activeModule='academic-ranking-report'}catch(_){}const c=document.getElementById('content');if(!c)return;if(typeof window.renderAcademicRankingReport==='function')return window.renderAcademicRankingReport(c);c.innerHTML='<div class="card">Memuat Ranking Nilai...</div>';let n=0;const t=setInterval(()=>{n++;if(typeof window.renderAcademicRankingReport==='function'){clearInterval(t);window.renderAcademicRankingReport(c)}else if(n>=40){clearInterval(t);c.innerHTML='<div class="card">Modul Ranking belum dapat dimuat. Muat ulang halaman.</div>'}},150)};
window.openCleanAdminCsReports=function(){if(!isAdmin())return;set('laporan-cs');try{if(typeof activeModule!=='undefined')activeModule='laporan-cs'}catch(_){}const c=document.getElementById('content');if(typeof window.renderCsReportRecap==='function')return window.renderCsReportRecap(c);if(c)c.innerHTML='<div class="card">Memuat Rekap Laporan & Masukan...</div>';setTimeout(()=>window.renderCsReportRecap?.(c),300)};
window.openCleanAdminInputAccess=function(){if(!isAdmin())return;set('input-access');const c=document.getElementById('content');if(typeof window.renderInputAccessControlAdmin==='function')return window.renderInputAccessControlAdmin(c);if(c)c.innerHTML='<div class="card">Memuat Periode & Kunci Penginputan...</div>';setTimeout(()=>window.renderInputAccessControlAdmin?.(c),250)};
function dsCss(){if(!document.getElementById('cq-ds-css')){const st=document.createElement('style');st.id='cq-ds-css';st.textContent=`.cq-ds{max-width:1180px;margin:0 auto}.cq-ds-title{font-size:clamp(21px,2.3vw,25px);font-weight:800;color:#123634}.cq-ds-sub{font-size:12.5px;color:#5f7775;margin-top:4px}.cq-ds-tabs{display:flex;gap:6px;padding:6px;margin:14px 0 16px;background:#fff;border:1px solid #dbe8e6;border-radius:14px;width:max-content;max-width:100%}.cq-ds-tabs button{border:0;background:transparent;border-radius:10px;padding:0 18px;min-height:40px;font:inherit;font-size:13px!important;font-weight:700;color:#5f7775;cursor:pointer}.cq-ds-tabs button.on{background:#0a6e6e;color:#fff}.cq-ds-frame.tp{margin-top:14px}.cq-ds-frame{width:100%;height:calc(100vh - 230px);min-height:560px;border:1px solid #dbe8e6;border-radius:16px;background:#fff}.cq-ds .asp-head{display:none}`;document.head.appendChild(st)}}
/* Data Siswa: satu halaman (daftar, tambah/edit siswa, upload Excel, biodata) dari admin-student-profiles.js */
function studentsPage(){if(!isAdmin())return;set('students');try{if(typeof activeModule!=='undefined')activeModule='students'}catch(_){}const c=document.getElementById('content');if(!c)return;
 if(typeof window.renderAdminStudentProfiles==='function')return window.renderAdminStudentProfiles(c);
 c.innerHTML='<div class="card">Memuat Data Siswa...</div>';
 let n=0;const t=setInterval(()=>{n++;if(typeof window.renderAdminStudentProfiles==='function'){clearInterval(t);window.renderAdminStudentProfiles(c)}else if(n>=30){clearInterval(t);c.innerHTML='<div class="card">Data Siswa belum dapat dimuat. Muat ulang halaman.</div>'}},100)}
window.openCleanAdminStudents=function(){studentsPage()};
window.openCleanAdminBiodata=function(){studentsPage()};
window.openCleanAdminUks=function(){if(!isAdmin())return;set('uks');window.renderAdminUksSchedule?.(document.getElementById('content'))};
window.openCleanAdminSpecialActivity=function(){if(!isAdmin())return;set('kegiatan-khusus');const c=document.getElementById('content');if(typeof window.renderAdminSpecialActivity==='function')return window.renderAdminSpecialActivity(c);if(c)c.innerHTML='<div class="card">Memuat Kegiatan Khusus...</div>';setTimeout(()=>window.renderAdminSpecialActivity?.(c),250)};
window.openCleanAdminHalaqahRoute=function(){if(!isAdmin())return;set('halaqah');if(window.openCleanAdminHalaqah)return window.openCleanAdminHalaqah();const c=document.getElementById('content');if(c)c.innerHTML='<div class="card">Memuat Pembagian Halaqah...</div>'};
window.openCleanAdminClassPartners=function(){if(!isAdmin())return;set('partner-kelas');const c=document.getElementById('content');if(typeof window.renderAdminClassPartners==='function')return window.renderAdminClassPartners(c);if(c)c.innerHTML='<div class="card">Memuat Partner Kelas...</div>';setTimeout(()=>window.renderAdminClassPartners?.(c),200)};
window.openCleanAdminAssignments=function(){if(!isAdmin())return;set('penugasan');const c=document.getElementById('content');if(typeof window.renderAdminAssignments==='function')return window.renderAdminAssignments(c);if(c)c.innerHTML='<div class="card">Memuat Penugasan...</div>';setTimeout(()=>window.renderAdminAssignments?.(c),200)};
window.__cqRenderAdminSidebar=function(){return isAdmin()?draw():false}
function takeAdminOwnership(){
  if(!isAdmin())return false;
  draw(window.__cqAdminActive||'dashboard');
  if((!window.__cqAdminActive||window.__cqAdminActive==='dashboard')&&typeof window.renderAdminDashboard==='function'){
    try{window.renderAdminDashboard(document.getElementById('content'))}catch(_){}
  }
  return true;
}
/* Penjaga Beranda: dashboard umum aplikasi (#rd-root) bisa termuat belakangan, misalnya setelah login,
   dan menimpa Beranda admin. Jika itu terjadi saat admin berada di Beranda, tampilkan kembali Beranda admin. */
function guardAdminHome(){
  const c=document.getElementById('content');if(!c||c.__cqAdminHomeGuard)return;c.__cqAdminHomeGuard=true;
  let busy=false;
  new MutationObserver(function(){
    if(busy||!isAdmin()||typeof window.renderAdminDashboard!=='function')return;
    if((window.__cqAdminActive||'dashboard')!=='dashboard')return;
    if(!c.querySelector('#rd-root')||c.querySelector('.adh'))return;
    busy=true;
    try{if(!document.querySelector('#sidebar .cq-admin-side'))draw('dashboard');window.renderAdminDashboard(c)}catch(_){}
    setTimeout(function(){busy=false},0);
  }).observe(c,{childList:true});
}
function boot(){guardAdminHome();takeAdminOwnership()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0),{once:true});
else setTimeout(boot,0);
setTimeout(takeAdminOwnership,250);

window.__cqAdminSidebarClean=true
})();
[['admin-assignments.js?v=20261207-admin1','cq-admin-assignments'],['admin-uks-schedule.js?v=20261207-admin1','cq-admin-uks'],['admin-schedule-editor.js?v=20261220-acl','cq-admin-schedule'],['admin-halaqah.js?v=20261207-admin1','cq-admin-halaqah'],['input-access-control.js?v=20261216-ringan1','cq-input-access'],['input-access-layout-fix.js?v=20261117-layout2','cq-input-access-layout-fix'],['report-period-control.js?v=20261207-admin1','cq-report-period-direct']].forEach(([src,key])=>{if(document.querySelector(`script[data-${key}]`))return;const s=document.createElement('script');s.src=src;s.setAttribute(`data-${key}`,'1');document.head.appendChild(s)});
