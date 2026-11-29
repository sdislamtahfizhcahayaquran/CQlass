// Kabid Kegiatan: periode (tahun ajaran + semester), ASAS, agenda baru, PIC kategori.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const webcrypto=require('node:crypto').webcrypto;
const sha=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');

// Mock Supabase sederhana: filter eq/in/gte/lte/like + insert/update/upsert/delete.
function mockDb(tables){
 const writes=[];
 class Q{
  constructor(t){this.t=t;this.f=[];this.one=false;this.op='select';this.payload=null}
  select(){return this}order(){return this}limit(){return this}
  eq(k,v){this.f.push(r=>r[k]===v);return this}in(k,v){this.f.push(r=>v.includes(r[k]));return this}
  gte(k,v){this.f.push(r=>String(r[k])>=v);return this}lte(k,v){this.f.push(r=>String(r[k])<=v);return this}
  like(k,v){const p=v.replace(/%$/,'');this.f.push(r=>String(r[k]).startsWith(p));return this}
  ilike(k,v){this.f.push(r=>String(r[k]).toLowerCase()===String(v).toLowerCase());return this}
  maybeSingle(){this.one=true;return this}single(){this.one=true;return this}
  insert(p){this.op='insert';this.payload=p;return this}update(p){this.op='update';this.payload=p;return this}
  upsert(p){this.op='upsert';this.payload=p;return this}delete(){this.op='delete';return this}
  then(ok,bad){
   const rows=tables[this.t]||(tables[this.t]=[]);let data;
   if(this.op==='insert'||this.op==='upsert'){const list=(Array.isArray(this.payload)?this.payload:[this.payload]).map(x=>({id:x.id||('id'+Math.random().toString(16).slice(2)),...x}));rows.push(...list);writes.push([this.op,this.t,list]);data=list}
   else{data=rows.filter(r=>this.f.every(f=>f(r)));if(this.op==='update'){data.forEach(r=>Object.assign(r,this.payload));writes.push(['update',this.t,data])}if(this.op==='delete'){for(const r of data)rows.splice(rows.indexOf(r),1);writes.push(['delete',this.t,data])}}
   return Promise.resolve({data:this.one?data[0]||null:data,error:null}).then(ok,bad);
  }
 }
 return{writes,client:{from:t=>new Q(t),rpc:async()=>({data:{allowed:true},error:null}),storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:''}})})}}};
}
function load(name,tables){
 let handler;const db=mockDb(tables);
 const ctx={createClient:()=>db.client,Deno:{env:{get:()=> 'x'},serve:f=>handler=f},crypto:webcrypto,TextEncoder,Request,Response,console:{error(){},log(){}},Date,Map,Set,Uint8Array,atob,Intl};
 vm.createContext(ctx);vm.runInContext(stripTypeScriptTypes(fs.readFileSync(`supabase/functions/${name}/index.ts`,'utf8').replace(/^import .*\r?\n/m,'')),ctx);
 return{db,call:async body=>{const r=await handler(new Request('https://t',{method:'POST',headers:{'x-session-token':'tok'},body:JSON.stringify(body)}));return{status:r.status,...await r.json()}}};
}
// Dua tahun ajaran: 2025/2026 (arsip) dan 2026/2027 (Semester 1 aktif, Semester 2 persiapan).
function base(role='kabid_kegiatan'){
 return{
  user_sessions:[{token_hash:sha('tok'),user_account_id:'u',expires_at:'2099-01-01'}],
  user_accounts:[{id:'u',teacher_id:'t',username:'sahid',status:'AKTIF'},{id:'u2',teacher_id:'t2',username:'dila',status:'AKTIF'}],
  user_account_roles:[{user_account_id:'u',role_code:role,is_active:true}],
  user_roles:[{teacher_id:'t',role_code:role,is_active:true}],
  teachers:[{id:'t',full_name:'Sahid'},{id:'t2',full_name:'Dila'}],
  academic_years:[{id:'y0',name:'2025/2026',start_date:'2025-07-14',end_date:'2026-06-20',is_active:false},{id:'y1',name:'2026/2027',start_date:'2026-07-13',end_date:'2027-06-19',is_active:true}],
  semesters:[{academic_year_id:'y0',semester_no:1,start_date:'2025-07-14',is_active:false},{academic_year_id:'y0',semester_no:2,start_date:'2026-01-05',is_active:false},{academic_year_id:'y1',semester_no:1,start_date:'2026-07-13',end_date:'2026-12-26',is_active:true},{academic_year_id:'y1',semester_no:2,start_date:'2027-01-04',end_date:'2027-06-19',is_active:false}],
 };
}

test('Nilai rapor ekskul: PTS & ASAS memakai pertemuan semester yang dipilih',async()=>{
 const t=base();
 Object.assign(t,{
  student_enrollments:[{student_id:'s',class_id:'c',academic_year_id:'y1',semester_no:1,is_active:true},{student_id:'s',class_id:'c',academic_year_id:'y1',semester_no:2,is_active:true}],
  classes:[{id:'c',name:'4A Banin',academic_year_id:'y1'}],students:[{id:'s',full_name:'Ali'}],
  extracurriculars:[{id:'x',name:'Futsal',is_active:true}],
  extracurricular_members:[{student_id:'s',extracurricular_id:'x',status:'AKTIF',academic_year_id:'y1'}],
  extracurricular_coach_assignments:[{id:'a',extracurricular_id:'x',coach_name:'Coach',is_active:true}],
  extracurricular_assignment_members:[{assignment_id:'a',student_id:'s',is_active:true}],
  extracurricular_period_targets:[{extracurricular_id:'x',academic_year_id:'y1',semester_no:1,pts_target_sessions:2,semester_target_sessions:2},{extracurricular_id:'x',academic_year_id:'y1',semester_no:2,pts_target_sessions:2,semester_target_sessions:2}],
  extracurricular_assessments:[{id:'g1',student_id:'s',extracurricular_id:'x',academic_year_id:'y1',semester_no:1,assessment_period:'SEMESTER',activity_grade:'A',skill_grade:'B',competition_grade:'B'}],
  extracurricular_external_students:[],extracurricular_external_assessments:[],school_activity_matrix_marks:[],pramuka_assessments:[{student_id:'s',academic_year_id:'y1',semester_no:1,grade:'A'}],
  // 4 sesi Semester 1 (PTS 1-2, ASAS 3-4) dan 1 sesi Semester 2.
  extracurricular_sessions:['2026-07-20','2026-08-01','2026-09-01','2026-10-01','2027-01-10'].map((d,i)=>({id:'ss'+i,assignment_id:'a',extracurricular_id:'x',session_date:d})),
 });
 t.extracurricular_session_students=t.extracurricular_sessions.map(s=>({session_id:s.id,student_id:'s',attendance_status:'Hadir'}));
 const {call}=load('activity-extracurricular-report-grades',t);
 const pts=await call({action:'list'});
 assert.equal(pts.success,true);assert.equal(pts.assessment_period,'PTS');assert.equal(pts.period.status,'active');assert.equal(pts.period_options.length,4);
 assert.equal(pts.rows[0].attendance_sessions_recorded,2);assert.equal(pts.rows[0].input_state,'not_started');
 const asas=await call({action:'list',assessment_period:'ASAS'});
 assert.equal(asas.assessment_period,'SEMESTER');assert.equal(asas.assessment_period_label,'ASAS');
 assert.equal(asas.rows[0].attendance_sessions_recorded,2);assert.equal(asas.rows[0].input_state,'complete');assert.equal(asas.rows[0].activity_grade,'A');
 assert.equal(asas.pramuka.filled,1);
 const sem2=await call({action:'list',academic_year_id:'y1',semester_no:2});
 assert.equal(sem2.period.status,'upcoming');assert.equal(sem2.period.session_from,'2027-01-04');assert.equal(sem2.rows[0].attendance_sessions_recorded,1);
 assert.equal((await call({action:'list',academic_year_id:'y9',semester_no:1})).status,404);
 assert.equal((await call({action:'list',assessment_period:'UAS'})).status,400);
});

test('Target pertemuan: periode arsip hanya dibaca, Semester 2 bisa disiapkan',async()=>{
 const t=base();Object.assign(t,{extracurriculars:[{id:'x',name:'Futsal',is_active:true}],extracurricular_period_targets:[],extracurricular_coach_assignments:[],extracurricular_sessions:[]});
 const {call,db}=load('activity-extracurricular-settings',t);
 const arsip=await call({action:'list',academic_year_id:'y0',semester_no:2});assert.equal(arsip.can_edit,false);assert.equal(arsip.period.status,'archive');
 assert.equal((await call({action:'save',academic_year_id:'y0',semester_no:2,extracurricular_id:'x',pts_target_sessions:8,semester_target_sessions:8})).status,409);
 const sem2=await call({action:'save',academic_year_id:'y1',semester_no:2,extracurricular_id:'x',pts_target_sessions:6,semester_target_sessions:7});
 assert.equal(sem2.success,true);assert.equal(sem2.rows[0].pts_target_sessions,6);assert.equal(db.writes.at(-1)[2][0].semester_no,2);
});

test('Data ekskul: arsip read-only, absensi kosong dihitung per semester',async()=>{
 const t=base();Object.assign(t,{student_enrollments:[],extracurriculars:[{id:'x',name:'Futsal',is_active:true}],extracurricular_coach_assignments:[{id:'a',extracurricular_id:'x',is_active:true}],extracurricular_members:[],extracurricular_external_students:[],extracurricular_nonparticipants:[],extracurricular_assignment_members:[{assignment_id:'a',student_id:'s',is_active:true}],students:[{id:'s',full_name:'Ali'}],
  extracurricular_sessions:[{id:'o',assignment_id:'a',extracurricular_id:'x',session_date:'2026-01-10'},{id:'n',assignment_id:'a',extracurricular_id:'x',session_date:'2026-08-10'}],extracurricular_session_students:[]});
 const {call}=load('activity-extracurricular',t);
 const gaps=await call({action:'attendance_gaps'});assert.deepEqual(gaps.rows.map(x=>x.session_id),['n']);assert.equal(gaps.period.semester_no,1);
 const old=await call({action:'attendance_gaps',academic_year_id:'y0',semester_no:2});assert.deepEqual(old.rows.map(x=>x.session_id),['o']);
 const list=await call({action:'summary',academic_year_id:'y0',semester_no:1});assert.equal(list.can_edit,false);
 assert.equal((await call({action:'save_entry',academic_year_id:'y0',semester_no:1,student_id:'s',target_kind:'none'})).status,409);
});

test('Laporan kegiatan: periode, agenda baru, rencana, PIC dari tabel',async()=>{
 const t=base();Object.assign(t,{activity_category_pics:[{id:'p1',category:'PEKAN_BAHASA',user_account_id:'u2'}],classes:[{id:'c',name:'4A Banin',is_active:true,academic_year_id:'y1'}],
  activity_events:[{id:'e0',academic_year_id:'y0',semester_no:2,category:'MD',title:'Lama',planned_date:'2026-02-01',status:'TERLAKSANA',event_code:'ACT-20260201-MD-01'},{id:'e1',academic_year_id:'y1',semester_no:1,category:'MD',title:'Market Day',planned_date:'2026-09-01',status:'TERJADWAL',event_code:'ACT-20260901-MD-01'}]});
 const {call}=load('activity-report',t);
 const cur=await call({action:'bootstrap'});assert.deepEqual(cur.events.map(e=>e.id),['e1']);assert.equal(cur.can_create,true);
 const old=await call({action:'bootstrap',academic_year_id:'y0',semester_no:2});assert.deepEqual(old.events.map(e=>e.id),['e0']);assert.equal(old.events[0].permission.edit,false);assert.equal(old.can_create,false);
 assert.equal((await call({action:'save_event',event_id:'e0',status:'BATAL'})).status,409);
 const made=await call({action:'create_event',academic_year_id:'y1',semester_no:2,category:'PEKAN_BAHASA',title:'Pekan Bahasa Kelas 4',planned_date:'2027-01-15',scope_label:'Kelas 4A Banin',pic_text:'Ust. A'});
 assert.equal(made.success,true);assert.equal(made.event.event_code,'ACT-20270115-PB-01');assert.equal(made.event.semester_no,2);assert.equal(made.event.status,'TERJADWAL');
 assert.equal((await call({action:'create_event',academic_year_id:'y1',semester_no:2,category:'MD',title:'Salah tanggal',planned_date:'2026-09-02'})).error,'date_outside_period');
 assert.equal((await call({action:'create_event',category:'XX',title:'Salah',planned_date:'2026-09-02'})).status,400);
 const moved=await call({action:'update_plan',event_id:'e1',title:'Market Day Kelas 4A',planned_date:'2026-09-08'});assert.equal(moved.event.title,'Market Day Kelas 4A');
 const pics=await call({action:'pic_list'});assert.deepEqual(pics.assignments.PEKAN_BAHASA,['u2']);
 const saved=await call({action:'pic_save',category:'TASMI',user_account_ids:['u2']});assert.deepEqual(saved.assignments.TASMI,['u2']);
 assert.equal((await call({action:'pic_save',category:'TASMI',user_account_ids:['nope']})).status,400);
 // PIC (bukan Kabid) melihat kategorinya saja dan tidak bisa membuat agenda.
 t.user_account_roles=[];t.user_roles=[];t.user_sessions[0].user_account_id='u2';
 const pic=await call({action:'bootstrap',academic_year_id:'y1',semester_no:2});assert.deepEqual(pic.events.map(e=>e.category),['PEKAN_BAHASA']);assert.equal(pic.can_create,false);
 const acc=await call({action:'my_access'});assert.deepEqual([...acc.pic_categories].sort(),['PEKAN_BAHASA','TASMI']);
 assert.equal((await call({action:'create_event',category:'MD',title:'X',planned_date:'2026-09-02'})).status,403);
});

test('Portal pelatih: nilai Semester 2 tidak ikut menghitung pertemuan Semester 1',async()=>{
 const t=base();Object.assign(t,{extracurricular_coach_assignments:[{id:'a',extracurricular_id:'x',is_active:true,coach_name:'C'}],extracurriculars:[{id:'x',name:'Futsal'}],extracurricular_assignment_members:[{assignment_id:'a',student_id:'s',is_active:true}],extracurricular_members:[{student_id:'s',extracurricular_id:'x',academic_year_id:'y1',status:'AKTIF'}],students:[{id:'s',full_name:'Ali'}],extracurricular_assessments:[],
  extracurricular_period_targets:[{extracurricular_id:'x',academic_year_id:'y1',semester_no:2,pts_target_sessions:1,semester_target_sessions:1},{extracurricular_id:'x',academic_year_id:'y1',semester_no:1,pts_target_sessions:1,semester_target_sessions:1}],
  extracurricular_sessions:[{id:'s1',assignment_id:'a',session_date:'2026-08-01'},{id:'s2',assignment_id:'a',session_date:'2026-09-01'},{id:'s3',assignment_id:'a',session_date:'2027-01-11'}]});
 t.extracurricular_session_students=[{session_id:'s1',student_id:'s',attendance_status:'Hadir'},{session_id:'s2',student_id:'s',attendance_status:'Hadir'},{session_id:'s3',student_id:'s',attendance_status:'Izin'}];
 const {call}=load('extracurricular-public',t);
 const s1=await call({action:'load_assessments',assignment_id:'a',semester_no:1,assessment_period:'SEMESTER'});assert.equal(s1.period_sessions,1);assert.equal(s1.rows[0].hadir,1);
 const s2=await call({action:'load_assessments',assignment_id:'a',semester_no:2,assessment_period:'PTS'});assert.equal(s2.period_sessions,1);assert.equal(s2.rows[0].izin,1);assert.equal(s2.rows[0].hadir,0);
});

test('Nilai eksternal: Kabid mengisi ASAS, portal publik menyimpan periode yang dipilih',async()=>{
 const t=base();Object.assign(t,{school_units:[{id:'su',code:'SD'}],classes:[{id:'c',name:'4A',academic_year_id:'y1',is_active:true}],student_enrollments:[{id:'en',student_id:'s',class_id:'c',academic_year_id:'y1',semester_no:1,is_active:true}],students:[{id:'s',full_name:'Ali',status:'AKTIF'}],extracurricular_members:[],
  extracurricular_external_students:[{id:'xs',student_id:'s',academic_year_id:'y1',semester_no:1,activity_name:'Renang',is_active:true}],extracurricular_external_assessments:[],extracurricular_nonparticipants:[],extracurricular_status_overrides:[]});
 t.academic_years[1].school_unit_id='su';
 const admin=load('activity-external-assessment-admin',t);
 const r=await admin.call({action:'save',assessment_period:'ASAS',external_student_id:'xs',activity_grade:'A',skill_grade:'B',competition_grade:'C'});
 assert.equal(r.success,true);assert.equal(t.extracurricular_external_assessments[0].assessment_period,'SEMESTER');
 const portal=load('extracurricular-external-pts',t);
 const boot=await portal.call({action:'bootstrap',assessment_period:'SEMESTER'});assert.equal(boot.assessment_period,'SEMESTER');assert.equal(boot.assessment_periods.length,2);
 const saved=await portal.call({action:'save',assessment_period:'PTS',class_id:'c',student_id:'s',activity_name:'Renang',activity_grade:'B',skill_grade:'B',competition_grade:'B'});
 assert.equal(saved.success,true);assert.match(saved.message,/PTS/);assert.deepEqual(t.extracurricular_external_assessments.map(x=>x.assessment_period).sort(),['PTS','SEMESTER']);
});

test('Rekap kehadiran per siswa: siapa hadir di tiap pertemuan semester terpilih',async()=>{
 const t=base();Object.assign(t,{extracurricular_coach_assignments:[{id:'a',extracurricular_id:'x',coach_name:'Coach',assignment_label:'Kelas 4'}],extracurriculars:[{id:'x',name:'Futsal'}],
  extracurricular_assignment_members:[{assignment_id:'a',student_id:'s1',is_active:true},{assignment_id:'a',student_id:'s2',is_active:true}],
  extracurricular_sessions:[{id:'o',assignment_id:'a',session_date:'2026-02-01'},{id:'n1',assignment_id:'a',session_date:'2026-08-01',material:'Passing'},{id:'n2',assignment_id:'a',session_date:'2026-08-08'}],
  extracurricular_session_students:[{session_id:'n1',student_id:'s1',attendance_status:'Hadir'},{session_id:'n2',student_id:'s1',attendance_status:'Izin',student_note:'Lomba'},{session_id:'n1',student_id:'s2',attendance_status:'Alfa'},{session_id:'o',student_id:'s2',attendance_status:'Hadir'}],
  students:[{id:'s1',full_name:'Ali'},{id:'s2',full_name:'Budi'}],student_enrollments:[{student_id:'s1',class_id:'c',academic_year_id:'y1',semester_no:1,is_active:true}],classes:[{id:'c',name:'4A'}]});
 const {call}=load('activity-extracurricular',t);
 const r=await call({action:'attendance_recap',assignment_id:'a'});
 assert.equal(r.success,true);assert.deepEqual(r.sessions.map(x=>x.id),['n1','n2']);
 const ali=r.students.find(x=>x.name==='Ali'),budi=r.students.find(x=>x.name==='Budi');
 assert.equal(ali.class_name,'4A');assert.equal(ali.marks.n2,'Izin');assert.equal(ali.notes.n2,'Lomba');assert.equal(ali.percentage,50);
 assert.equal(budi.alfa,1);assert.equal(budi.hadir,0);
 assert.equal((await call({action:'attendance_recap'})).status,400);
});
