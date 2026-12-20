const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const crypto=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8');

function setup(roles=['walas']){
  const per={academic_year_id:'year',semester_no:1};
  const own={id:'own',teacher_id:'walas1',class_id:'class1',subject_id:'math',is_active:true,...per};
  const other={id:'other',teacher_id:'teacher2',class_id:'class1',subject_id:'sains',is_active:true,...per};
  const outside={id:'outside',teacher_id:'teacher2',class_id:'class2',subject_id:'sains',is_active:true,...per};
  const ownOutside={id:'ownOutside',teacher_id:'walas1',class_id:'class2',subject_id:'math',is_active:true,...per};
  const db={
    user_sessions:[{id:'session',token_hash:crypto.createHash('sha256').update('test').digest('hex'),user_account_id:'account',expires_at:'2099-01-01',last_used_at:new Date().toISOString(),revoked_at:null}],
    user_accounts:[{id:'account',teacher_id:'walas1',status:'active'}],
    user_roles:roles.map(role_code=>({teacher_id:'walas1',role_code,is_active:true})),
    school_units:[{id:'unit',code:'SD'}],
    academic_years:[{id:'year',name:'2026/2027',school_unit_id:'unit',is_active:true}],
    semesters:[{...per,is_active:true},{...per,semester_no:2,is_active:false}],
    report_class_assignments:[{class_id:'class1',homeroom_teacher_id:'walas1',...per},{class_id:'class2',homeroom_teacher_id:'teacher2',...per}],
    teacher_subject_assignments:[own,other,outside,ownOutside],
    classes:[{id:'class1',name:'5A',grade_level:5},{id:'class2',name:'5B',grade_level:5}],
    subjects:[{id:'math',name:'Math'},{id:'sains',name:'Sains'}],
    teachers:[{id:'walas1',full_name:'Walas'},{id:'teacher2',full_name:'Guru'}],
    student_enrollments:[{student_id:'student1',class_id:'class1',...per},{student_id:'student2',class_id:'class2',...per}],
    students:[{id:'student1',full_name:'Dummy 1',status:'active'},{id:'student2',full_name:'Dummy 2',status:'active'}],
    learning_objectives:[{id:'o1',code:'TP asli',description:'Materi tes',grade_level:5,subject_id:'sains',is_active:true,...per}],
    academic_scores:[{student_id:'student1',class_id:'class1',subject_id:'sains',learning_objective_id:'o1',assessment_type:'TP',score:91,deleted_at:null,...per}],
    semester_report_entries:[{student_id:'student1',data:{wwp:88},...per}]
  };
  const calls=[];let writes=0;
  const sb={from(table){
    const filters=[];calls.push({table,filters});
    const q={};let single=false;
    q.select=()=>q;
    q.order=()=>q;
    q.eq=(k,v)=>{filters.push(row=>row[k]===v);return q};
    q.is=q.eq;
    q.in=(k,v)=>{filters.push(row=>v.includes(row[k]));return q};
    q.single=q.maybeSingle=()=>{single=true;return q};
    q.then=(ok,err)=>{const rows=(db[table]||[]).filter(row=>filters.every(fn=>fn(row)));return Promise.resolve({data:single?(rows[0]||null):rows,error:null}).then(ok,err)};
    for(const k of ['insert','update','upsert','delete'])q[k]=()=>{writes++;throw Error('unexpected DB write')};
    return q;
  }};
  let handler;
  const ctx={createClient:()=>sb,Deno:{env:{get:()=> 'mock'},serve:f=>handler=f},Response,Request,TextEncoder,crypto:crypto.webcrypto,console};
  vm.createContext(ctx);vm.runInContext(stripTypeScriptTypes(read('supabase/functions/academic-scores/index.ts').replace(/^import .*;$/gm,'')),ctx);
  return {calls,db,get writes(){return writes},async call(action,body={}){
    const r=await handler(new Request('https://example.invalid',{method:'POST',headers:{'x-session-token':'test'},body:JSON.stringify({action,academic_year:'2026/2027',semester_no:1,...body})}));
    return {status:r.status,...await r.json()};
  }};
}

test('Walas hanya melihat penugasan di kelas sendiri, semuanya read-only',async()=>{
  const rt=setup(); const out=await rt.call('homeroom_bootstrap');
  assert.equal(out.status,200,JSON.stringify(out));
  assert.deepEqual(out.assignments.map(a=>a.id).sort(),['other','own']);
  assert(out.assignments.every(a=>a.can_edit===false));assert.equal(rt.writes,0);
});

test('Load Leger: skor per TP dan WWP tetap asli; kelas luar ditolak',async()=>{
  const rt=setup();
  const l=await rt.call('homeroom_load',{assignment_id:'other'});
  assert.equal(l.status,200,JSON.stringify(l)); assert.equal(l.can_edit,false);
  assert.equal(l.students.length,1);assert.equal(l.students[0].tp[0].score,91);
  assert.equal(l.students[0].components.WWP.score,88);
  for(const assignment_id of ['outside','ownOutside'])assert.equal((await rt.call('homeroom_load',{assignment_id})).status,403);
  assert.equal(rt.writes,0);
});

test('Leger Kelas: izin dari penetapan wali kelas (bukan user_roles), periode tanpa penetapan ditolak',async()=>{
  // Walas dikenali login dari penetapan kelas; user_roles bisa hanya berisi guru.
  const rt=setup(['guru']);
  const boot=await rt.call('homeroom_bootstrap');
  assert.equal(boot.status,200,JSON.stringify(boot));
  assert.deepEqual(boot.assignments.map(a=>a.id).sort(),['other','own']);
  assert(boot.assignments.every(a=>a.can_edit===false));
  const loaded=await rt.call('homeroom_load',{assignment_id:'other'});
  assert.equal(loaded.status,200);
  assert.equal(loaded.can_edit,false);
  assert.equal(loaded.students[0].tp[0].score,91);
  assert.equal((await rt.call('homeroom_load',{assignment_id:'outside'})).status,403);
  assert.equal((await rt.call('homeroom_load',{assignment_id:'ownOutside'})).status,403);
  assert.equal((await rt.call('save_tp',{assignment_id:'other',learning_objective_id:'o1',scores:[{student_id:'student1',score:100}]})).status,403);
  // Semester tanpa penetapan wali kelas: ditolak dengan pesan jelas.
  const sem2=await setup().call('homeroom_bootstrap',{semester_no:2});
  assert.equal(sem2.status,403);assert.equal(sem2.error,'not_homeroom');
  assert.equal(rt.writes,0);
});

test('Guru tanpa penetapan wali kelas dan role walas yang kedaluwarsa tetap ditolak',async()=>{
  for(const roles of [['guru'],['walas']]){
    const rt=setup(roles);
    rt.db.report_class_assignments=rt.db.report_class_assignments.filter(a=>a.homeroom_teacher_id!=='walas1');
    for(const action of ['homeroom_bootstrap','homeroom_load']){
      const out=await rt.call(action,{assignment_id:'own'});
      assert.equal(out.status,403);
      assert.equal(out.error,'not_homeroom');
    }
    assert.equal((await rt.call('load',{assignment_id:'own'})).status,200);
    assert.equal(rt.writes,0);
  }
});

test('Input Nilai lama: bootstrap/load masih scope pengampu, save TP mapel guru lain ditolak',async()=>{
  const rt=setup();
  const boot=await rt.call('bootstrap');
  assert.equal(boot.status,200,JSON.stringify(boot));assert.deepEqual(boot.assignments.map(a=>a.id).sort(),['own','ownOutside']);
  assert(boot.assignments.every(a=>a.can_edit===true));
  const l=await rt.call('load',{assignment_id:'own'});
  assert.equal(l.status,200,JSON.stringify(l));assert.equal(l.can_edit,true);
  assert.equal((await rt.call('load',{assignment_id:'other'})).status,403);
  assert.equal((await rt.call('save_tp',{assignment_id:'other',learning_objective_id:'o1',scores:[{student_id:'student1',score:100}]})).status,403);
  assert.equal((await rt.call('save_component',{assignment_id:'other',assessment_type:'ASAS',scores:[{student_id:'student1',score:100}]})).status,403);
  assert.equal(rt.calls.filter(c=>c.table==='report_class_assignments').length,0,'jalur lama tidak bergantung pada tabel walas');
  assert.equal(rt.writes,0);
});

test('Nilai Leger memakai CQ_SCORE dan status TP belum lengkap benar',()=>{
  const w={};const ctx={window:w,document:{}};
  vm.runInNewContext(read('cq-scoring.js'),ctx);
  vm.runInNewContext(read('walas-class-leger.js').replace('window.renderWalasClassLeger = render;','window.testEvalStudent = evalStudent; window.renderWalasClassLeger = render;'),ctx);
  const student=(tp)=>({components:{TUGAS_1:{score:80},WWP:{score:90},ASAS:{score:80}},tp:tp.map(score=>({score}))});
  const result=w.testEvalStudent(student([80,90]));assert.equal(result.murni,83.5);assert.equal(result.rapor,85);assert.equal(result.lengkap,true);
  assert.equal(w.testEvalStudent(student([null,90])).lengkap,false);
  assert.equal(w.testEvalStudent(student([])).kosong,1);
});

test('Menu Leger berada di struktur sidebar Walas, bukan pengganti Input Nilai',()=>{
  const sidebar=read('teacher-walas-sidebar-clean.js');
  assert.match(sidebar,/id:'leger-kelas',label:'Leger Kelas',roles:\['walas'\]/);
  assert.match(sidebar,/leger:'Input Nilai'/);
  assert.match(read('index.html'),/walas-class-leger\.js\?v=/);
});
