// UI Kabid Kegiatan: menu tunggal, periode, Rapor PTS/ASAS, pengaturan, agenda baru; Pimpinan & PIC tetap.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');

const OPTIONS=[
 {academic_year_id:'y0',academic_year:'2025/2026',semester_no:2,status:'archive',is_active:false,start_date:'2026-01-05',end_date:'2026-06-20'},
 {academic_year_id:'y1',academic_year:'2026/2027',semester_no:1,status:'active',is_active:true,start_date:'2026-07-13',end_date:'2026-12-26'},
 {academic_year_id:'y1',academic_year:'2026/2027',semester_no:2,status:'upcoming',is_active:false,start_date:'2027-01-04',end_date:'2027-06-19'}
];
function app(role='kegiatan',username='sahid'){
 const dom=new JSDOM('<div id="sidebar"></div><div id="content"></div>',{runScripts:'outside-only',url:'https://example.invalid/CQlass/'}),w=dom.window;
 const calls=[];let intervals=0;
 const toasts=[];
 Object.assign(w,{SUPABASE_URL:'https://sb.test',SUPABASE_PUBLISHABLE_KEY:'pk',currentUser:{role,username},getAuthToken:()=>'tok',showToast:(m,b)=>toasts.push([m,b]),escapeHtml:v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),MODULE_GROUPS:[{id:'info',roles:['walas','kegiatan','pimpinan'],items:[{id:'ekskul',roles:['walas','kegiatan','pimpinan']}]}],DASHBOARD_MODULE:{id:'dashboard',label:'Dashboard',roles:['walas'],render(){}},activeModule:'dashboard'});
 w.setInterval=()=>{intervals++;return 0};
 w.eval(`var renderSidebar=function(){document.getElementById('sidebar').innerHTML='<div class="legacy">legacy</div>'};var setActiveModule=function(id){activeModule=id;document.getElementById('content').innerHTML='legacy:'+id};var enterApp=function(){};`);
 const reply=(fn,b)=>{
  const per=OPTIONS.find(o=>o.academic_year_id===(b.academic_year_id||'y1')&&o.semester_no===(b.semester_no||1));
  const meta={period:per,period_options:OPTIONS};
  if(fn==='activity-report'){
   if(b.action==='period_options')return{success:true,...meta};
   if(b.action==='my_access')return{success:true,pic_categories:username==='dila'?['PEKAN_BAHASA']:[]};
   if(b.action==='bootstrap')return{success:true,...meta,can_create:per.status!=='archive'&&role==='kegiatan',events:per.semester_no===1?[{id:'e1',category:'MD',title:'Market Day 5A',planned_date:'2026-09-01',status:'TERLAKSANA',scope_label:'Kelas 5A',permission:{view:true,edit:true}}]:[]};
   if(b.action==='scope_options')return{success:true,scope_options:['Kelas 5A','Banin']};
   if(b.action==='create_event')return{success:true,event:{id:'new'}};
   if(b.action==='detail')return{success:true,can_plan:true,event:{id:b.event_id,category:'MD',title:'Market Day 5A',planned_date:'2026-09-01',status:'TERJADWAL',permission:{edit:true}},attendance:{},photos:[],participants:[],scope_options:['Kelas 5A'],roster:[]};
   if(b.action==='pic_list')return{success:true,can_edit:true,categories:['MD','PEKAN_BAHASA'],assignments:{MD:[],PEKAN_BAHASA:['u2']},people:[{user_account_id:'u2',username:'dila',name:'Dila'}]};
   if(b.action==='pic_save')return{success:true,categories:['MD','PEKAN_BAHASA'],assignments:{MD:b.user_account_ids,PEKAN_BAHASA:['u2']},people:[{user_account_id:'u2',username:'dila',name:'Dila'}]};
  }
  if(fn==='activity-extracurricular'){
   if(b.action==='attendance_live')return{success:true,...meta,rows:[{assignment_id:'a',extracurricular_name:'Futsal',assignment_label:'Kelas 4',coach_name:'Coach',scheduled:true,status:'belum',expected_students:10,attendance_records:0,attendance_summary:{}}]};
   if(b.action==='attendance_gaps')return{success:true,...meta,rows:[{extracurricular_name:'Futsal',session_date:'2026-09-02',missing_count:1,missing_students:[{name:'Ali'}]}]};
   if(b.action==='summary')return{success:true,...meta,summary:{internal:1,external:0,none:0,unknown:0}};
   if(b.action==='bootstrap')return{success:true,...meta,can_edit:per.status!=='archive',rows:[],summary:{},extracurriculars:[],assignments:[]};
  }
  if(fn==='activity-extracurricular-report-grades'){const asas=b.assessment_period==='SEMESTER';return{success:true,...meta,assessment_period:asas?'SEMESTER':'PTS',rows:[{source:'internal',student_name:'Ali',class_name:'4A',activity_name:'Futsal',coach_name:'Coach',activity_grade:asas?'A':'-',skill_grade:'B',competition_grade:'B',input_state:asas?'complete':'attendance_pending',status_detail:'x',attendance_target:8,attendance_records_recorded:3},{source:'external',external_student_id:'xs',student_name:'Budi',class_name:'4A',activity_name:'Renang',coach_name:'Pelatih eksternal',activity_grade:'-',skill_grade:'-',competition_grade:'-',input_state:'not_started'}],pramuka:{filled:1,total:2,classes:[{class_name:'4A',filled:1,total:2}]}}}
  if(fn==='activity-external-assessment-admin')return{success:true};
  if(fn==='activity-extracurricular-settings'){if(b.action==='save')return{success:true,message:'Target diperbarui.',rows:[]};return{success:true,...meta,can_edit:per.status!=='archive',rows:[{extracurricular_id:'x',name:'Futsal',pts_target_sessions:8,semester_target_sessions:8,total_target_sessions:16,groups:[{label:'Kelas 4',pts_recorded:3,semester_recorded:0}]}]}}
  return{success:true};
 };
 w.fetch=async(url,opts)=>{const fn=String(url).split('/functions/v1/')[1];const b=JSON.parse(opts.body);calls.push({fn,...b});const d=reply(fn,b);return{ok:true,status:200,text:async()=>JSON.stringify(d),json:async()=>d}};
 for(const f of ['kegiatan-report.js','kegiatan-exkul-capacity.js'])w.eval(fs.readFileSync(f,'utf8'));
 if(['kegiatan','kabid_kegiatan'].includes(role))w.eval(fs.readFileSync('kegiatan-workspace.js','utf8'));
 return{w,doc:w.document,calls,toasts,intervals:()=>intervals,flush:()=>new Promise(r=>setTimeout(r,30))};
}

test('Kabid Kegiatan: satu menu rapi, dashboard lengkap + tambahan, tanpa timer',async()=>{
 const a=app();await a.flush();await a.flush();
 const items=[...a.doc.querySelectorAll('#sidebar [data-kgw-route]')].map(x=>x.textContent.trim());
 assert.deepEqual(items,['Dashboard','Laporan Kegiatan','Data Ekskul','Absensi Ekskul','Rapor Ekskul','Pengaturan']);
 assert.equal(a.doc.querySelector('#sidebar .legacy'),null);
 assert.equal(a.doc.querySelector('#sidebar').innerHTML.includes('🎯'),false);
 assert.match(a.doc.getElementById('content').textContent,/Dashboard Kabid Kegiatan/);
 assert.match(a.doc.getElementById('content').textContent,/Capaian Per Jenis Kegiatan/);
 assert.ok(a.doc.querySelector('#kgw-period-select'),'pemilih periode tampil');
 assert.match(a.doc.getElementById('content').textContent,/Kelengkapan Nilai Rapor Ekskul/);
 assert.equal(a.intervals(),0,'tidak ada setInterval');
 assert.equal(a.w.MODULE_GROUPS.find(g=>g.id==='info').roles.includes('kegiatan'),false);
});

test('Periode: pilih Semester 2 → semua permintaan membawa periode; arsip hanya lihat',async()=>{
 const a=app();await a.flush();await a.flush();
 const sel=a.doc.querySelector('#kgw-period-select');sel.value='y1|2';sel.dispatchEvent(new a.w.Event('change'));await a.flush();await a.flush();
 const boot=a.calls.filter(c=>c.fn==='activity-report'&&c.action==='bootstrap').at(-1);
 assert.equal(boot.academic_year_id,'y1');assert.equal(boot.semester_no,2);
 a.w.setActiveModule('kegiatan-rinci');await a.flush();
 assert.match(a.doc.getElementById('content').textContent,/Belum ada agenda pada periode ini/);
 assert.ok(a.doc.querySelector('[onclick="kv2NewEvent()"]'),'tombol Tambah Kegiatan');await a.w.kv2NewEvent();await a.flush();
 a.doc.getElementById('kv2-n-title').value='Pekan Bahasa Kelas 4';a.doc.getElementById('kv2-n-date').value='2027-01-15';a.doc.getElementById('kv2-n-cat').value='PEKAN_BAHASA';
 await a.w.kv2CreateEvent();await a.flush();
 const made=a.calls.find(c=>c.action==='create_event');assert.equal(made.semester_no,2);assert.equal(made.category,'PEKAN_BAHASA');assert.equal(made.title,'Pekan Bahasa Kelas 4');
 // arsip: tidak ada tombol tambah, target & nilai eksternal terkunci
 const sel2=a.doc.querySelector('#kgw-period-select');sel2.value='y0|2';sel2.dispatchEvent(new a.w.Event('change'));await a.flush();await a.flush();
 assert.equal(a.w.cqKegiatanPeriod.readonly(),true);assert.equal(a.doc.querySelector('[onclick="kv2NewEvent()"]'),null);assert.match(a.doc.querySelector('.kgw-chip').textContent,/Arsip/);
 a.w.setActiveModule('kegiatan-pengaturan');await a.flush();assert.equal(a.doc.getElementById('kgw-t-p-x').disabled,true);
 a.w.setActiveModule('kegiatan-rapor');await a.flush();assert.equal(a.doc.querySelector('[onclick="kgwExtEdit(\'xs\')"]'),null);
});

test('Rapor Ekskul: PTS lalu ASAS, status per pelatih, isi nilai eksternal, Pramuka',async()=>{
 const a=app();await a.flush();
 a.w.setActiveModule('kegiatan-rapor');await a.flush();
 let txt=a.doc.getElementById('content').textContent;
 assert.match(txt,/Status per Pelatih — PTS/);assert.match(txt,/Absensi kurang/);assert.match(txt,/Nilai Pramuka/);
 assert.ok(a.calls.some(c=>c.fn==='activity-extracurricular-report-grades'&&c.assessment_period==='PTS'));
 a.w.kgwRapMode('SEMESTER');await a.flush();
 txt=a.doc.getElementById('content').textContent;assert.match(txt,/Status per Pelatih — ASAS/);
 assert.ok(a.calls.some(c=>c.fn==='activity-extracurricular-report-grades'&&c.assessment_period==='SEMESTER'));
 assert.ok(a.doc.querySelector('[onclick="kgwExtEdit(\'xs\')"]'),'tombol Isi Nilai eksternal');a.w.kgwExtEdit('xs');
 for(const [id,v] of [['a','A'],['s','B'],['c','C']])a.doc.getElementById('kgw-x-'+id).value=v;
 a.doc.getElementById('kgw-x-save').click();await a.flush();
 const save=a.calls.find(c=>c.fn==='activity-external-assessment-admin');assert.equal(save.assessment_period,'SEMESTER');assert.equal(save.activity_grade,'A');
});

test('Absensi & Pengaturan: data periode, target per semester, PIC tanpa kode',async()=>{
 const a=app();await a.flush();
 a.w.setActiveModule('kegiatan-absensi');await a.flush();
 assert.match(a.doc.getElementById('content').textContent,/Belum diisi/);assert.match(a.doc.getElementById('content').textContent,/Ali/);
 a.w.setActiveModule('kegiatan-pengaturan');await a.flush();
 assert.ok(a.doc.getElementById('kgw-t-p-x'));a.doc.getElementById('kgw-t-p-x').value='6';
 await a.w.kgwTgtSave('x',a.doc.createElement('button'));
 assert.equal(a.calls.find(c=>c.fn==='activity-extracurricular-settings'&&c.action==='save').pts_target_sessions,6);
 a.w.kgwSetTab('pic');await a.flush();
 assert.match(a.doc.getElementById('content').textContent,/Dila/);
 a.w.kgwPicEdit('MD');a.doc.querySelector('#kgw-pic-list input').checked=true;a.doc.getElementById('kgw-pic-save').click();await a.flush();
 assert.deepEqual(a.calls.find(c=>c.action==='pic_save').user_account_ids,['u2']);
});

test('Pimpinan tidak berubah: tanpa periode Kabid, judul lama; PIC dari server',async()=>{
 const p=app('pimpinan','kepsek');await p.flush();
 p.w.renderKegiatanRinci(p.doc.getElementById('content'));await p.flush();
 assert.match(p.doc.getElementById('content').textContent,/Laporan Rinci Kegiatan/);
 const boot=p.calls.find(c=>c.action==='bootstrap');assert.equal(boot.academic_year_id,undefined);
 assert.equal(p.calls.some(c=>c.action==='my_access'),false);
 const g=app('guru','dila');g.w.renderSidebar();await g.flush();await g.flush();
 assert.ok(g.calls.some(c=>c.action==='my_access'));
 const grp=g.w.MODULE_GROUPS.find(x=>x.id==='kegiatan-v2');assert.equal(grp?.items[0].label,'Pekan Bahasa');
 const other=app('guru','budi');other.w.renderSidebar();await other.flush();await other.flush();
 assert.equal(other.w.MODULE_GROUPS.some(x=>x.id==='kegiatan-v2'),false);
});

test('Absensi: klik kelompok membuka rekap siapa saja yang hadir',async()=>{
 const a=app();await a.flush();
 const orig=a.w.fetch;a.w.fetch=async(url,opts)=>{const b=JSON.parse(opts.body);if(b.action==='attendance_recap'){a.calls.push({fn:'activity-extracurricular',...b});const d={success:true,period_options:OPTIONS,assignment:{extracurricular_name:'Futsal',label:'Kelas 4',coach_name:'Coach'},sessions:[{id:'n1',session_date:'2026-08-01'}],students:[{student_id:'s1',name:'Ali',class_name:'4A',active:true,marks:{n1:'Hadir'},notes:{},hadir:1,izin:0,sakit:0,alfa:0,percentage:100}]};return{ok:true,status:200,text:async()=>JSON.stringify(d)}}return orig(url,opts)};
 a.w.setActiveModule('kegiatan-absensi');await a.flush();
 a.w.kgwRecapOpen('a');await a.flush();await a.flush();
 const txt=a.doc.getElementById('content').textContent;assert.match(txt,/Rekap Kehadiran Siswa/);assert.match(txt,/Ali/);assert.match(txt,/100%/);
 assert.equal(a.calls.find(c=>c.action==='attendance_recap').assignment_id,'a');
});
