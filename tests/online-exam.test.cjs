// Ujian Online: route /admin-academic-period/online-exam dengan Supabase tiruan (in-memory). Tanpa request ke produksi.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const webcrypto=require('node:crypto').webcrypto;

function makeDb(){
 let seq=0;const uid=()=>`00000000-0000-4000-8000-${String(++seq).padStart(12,'0')}`;
 const T={
  user_sessions:[],user_accounts:[{id:'u1',teacher_id:'t1',username:'guru1',status:'active'},{id:'u2',teacher_id:'t2',username:'guru2',status:'active'}],
  academic_years:[{id:'y1',name:'2026/2027',is_active:true}],semesters:[{academic_year_id:'y1',semester_no:1,is_active:true}],
  teacher_subject_assignments:[{teacher_id:'t1',class_id:'c4',subject_id:'ipa',academic_year_id:'y1',semester_no:1,is_active:true},{teacher_id:'t1',class_id:'c5',subject_id:'ipa',academic_year_id:'y1',semester_no:1,is_active:true}],
  classes:[{id:'c4',name:'4A',grade_level:4},{id:'c5',name:'5A',grade_level:5},{id:'c6',name:'6A',grade_level:6}],
  subjects:[{id:'ipa',name:'IPAS'},{id:'mtk',name:'Matematika'}],
  students:[{id:'s1',nis:'262701',full_name:'Budi',status:'AKTIF'},{id:'s2',nis:'262702',full_name:'Ani',status:'AKTIF'},{id:'s3',nis:'262703',full_name:'Cici',status:'KELUAR'},{id:'s6',nis:'262799',full_name:'Dodi',status:'AKTIF'}],
  student_enrollments:[{student_id:'s1',class_id:'c4',academic_year_id:'y1',semester_no:1,is_active:true},{student_id:'s2',class_id:'c4',academic_year_id:'y1',semester_no:1,is_active:true},{student_id:'s3',class_id:'c4',academic_year_id:'y1',semester_no:1,is_active:true},{student_id:'s6',class_id:'c6',academic_year_id:'y1',semester_no:1,is_active:true}],
  online_exams:[],online_exam_questions:[],online_exam_attempts:[],online_exam_events:[]
 };
 const defaults={
  online_exams:()=>({id:uid(),status:'draft',token:null,created_at:new Date(Date.now()+seq).toISOString()}),
  online_exam_questions:()=>({id:uid()}),
  online_exam_attempts:()=>({id:uid(),status:'in_progress',started_at:new Date().toISOString(),answers:{},manual_scores:{},auto_scores:{},violation_count:0,violation_allowance:0,question_order:[],option_orders:{}}),
  online_exam_events:()=>({created_at:new Date().toISOString()})
 };
 function from(table){
  const f=[];let op='select',payload=null,head=null,orderBy=null,lim=null,ret=false;
  const q={
   select(){if(op!=='select')ret=true;return q},eq(k,v){f.push(r=>r[k]===v);return q},neq(k,v){f.push(r=>r[k]!==v);return q},in(k,v){f.push(r=>v.includes(r[k]));return q},
   order(k,o){orderBy={k,asc:o?.ascending!==false};return q},limit(n){lim=n;return q},
   insert(r){op='insert';payload=r;return q},update(r){op='update';payload=r;return q},delete(){op='delete';return q},
   maybeSingle(){return run('maybe')},single(){return run('single')},then(a,b){return run('many').then(a,b)}
  };
  async function run(mode){
   const rows=T[table];
   if(op==='insert'){
    const list=(Array.isArray(payload)?payload:[payload]).map(r=>({...defaults[table]?.(),...structuredClone(r)}));
    if(table==='online_exam_attempts'&&list.some(n=>rows.some(o=>o.exam_id===n.exam_id&&o.student_id===n.student_id)))return{error:{code:'23505'}};
    rows.push(...list);return{data:mode==='many'?list:list[0],error:null};
   }
   let hit=rows.filter(r=>f.every(fn=>fn(r)));
   if(op==='update'){
    if(table==='online_exams'&&payload.token&&payload.status!=='draft'){const clash=rows.some(o=>o.status==='published'&&o.token===payload.token&&!hit.includes(o));if(clash)return{error:{code:'23505'}}}
    hit.forEach(r=>Object.assign(r,structuredClone(payload)));
   }
   if(op==='delete'){T[table]=rows.filter(r=>!hit.includes(r));if(table==='online_exams'){const ids=hit.map(h=>h.id);T.online_exam_questions=T.online_exam_questions.filter(x=>!ids.includes(x.exam_id));T.online_exam_attempts=T.online_exam_attempts.filter(x=>!ids.includes(x.exam_id))}return{data:null,error:null}}
   if(orderBy)hit=[...hit].sort((a,b)=>(a[orderBy.k]>b[orderBy.k]?1:a[orderBy.k]<b[orderBy.k]?-1:0)*(orderBy.asc?1:-1));
   if(lim)hit=hit.slice(0,lim);
   const data=structuredClone(hit);
   if(mode==='single'){if(data.length!==1)return{data:null,error:{message:'single '+table+' '+data.length}};return{data:data[0],error:null}}
   if(mode==='maybe')return{data:data[0]||null,error:null};
   return{data,error:null};
  }
  return q;
 }
 async function rpc(name,args){
  assert.equal(name,'online_exam_record_violation');
  const a=T.online_exam_attempts.find(x=>x.id===args.p_attempt),e=T.online_exams.find(x=>x.id===a.exam_id);
  if(a.status!=='in_progress')return{data:[{out_status:a.status,out_count:a.violation_count,out_reached:false}],error:null};
  T.online_exam_events.push({attempt_id:a.id,kind:args.p_kind,detail:args.p_detail});
  const reached=a.violation_count+1>=e.max_violations+a.violation_allowance;a.violation_count++;
  if(reached&&e.violation_action==='lock'){a.status='locked';a.locked_reason='Batas pelanggaran tercapai'}
  return{data:[{out_status:a.status,out_count:a.violation_count,out_reached:reached}],error:null};
 }
 return{T,client:{from,rpc}};
}

async function setup(){
 const db=makeDb();
 const src=fs.readFileSync('supabase/functions/admin-academic-period/online-exam.ts','utf8').replace(/^import .*;$/gm,'').replace(/export (async )?function/g,'$1function').replace(/export const/g,'const');
 const ctx={createClient:()=>db.client,Deno:{env:{get:()=>'mock'}},Response,Request,TextEncoder,URL,crypto:webcrypto,console:{error(...a){ctx.errors.push(a)},log(){}},errors:[]};
 vm.createContext(ctx);vm.runInContext(stripTypeScriptTypes(src),ctx);
 const hash=async s=>[...new Uint8Array(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(n=>n.toString(16).padStart(2,'0')).join('');
 db.T.user_sessions.push({token_hash:await hash('tok1'),user_account_id:'u1',expires_at:'2099-01-01T00:00:00Z',revoked_at:null},{token_hash:await hash('tok2'),user_account_id:'u2',expires_at:'2099-01-01T00:00:00Z',revoked_at:null});
 const call=async(b,token='tok1')=>{const r=await ctx.handleOnlineExam(new Request('https://x.invalid/admin-academic-period/online-exam',{method:'POST',headers:token?{'x-session-token':token}:{},body:JSON.stringify(b)}));return{status:r.status,body:await r.json()}};
 return{db,ctx,call};
}
const QUESTIONS=[
 {kind:'pg',prompt:'Hewan pemakan tumbuhan disebut?',options:['Karnivora','Herbivora','Omnivora','Insektivora'],answer_key:1,points:2},
 {kind:'bs',prompt:'Matahari adalah bintang.',answer_key:true,points:1},
 {kind:'isian',prompt:'Ibu kota Indonesia adalah ...',answer_key:'Jakarta|DKI Jakarta',points:1},
 {kind:'uraian',prompt:'Jelaskan proses fotosintesis!',answer_key:'Tumbuhan membuat makanan dengan bantuan cahaya.',points:4}
];
const EXAM={title:'PTS IPAS',subject_id:'ipa',class_ids:['c4'],duration_minutes:60,max_violations:3,violation_action:'lock',instructions:'Kerjakan sendiri.',show_score:true};

test('guru membuat ujian, siswa mengerjakan, pelanggaran mengunci, guru mengoreksi',async()=>{
 const{db,call}=await setup();
 assert.equal((await call({action:'bootstrap'},null)).status,401);
 const boot=await call({action:'bootstrap'});assert.equal(boot.status,200);assert.deepEqual(boot.body.assignments.map(a=>a.class_name+'/'+a.subject_name),['4A/IPAS','5A/IPAS']);
 assert.equal((await call({action:'save',exam:{...EXAM,class_ids:['c6']},questions:QUESTIONS})).status,400,'kelas di luar penugasan ditolak');
 assert.equal((await call({action:'save',exam:{...EXAM,subject_id:'mtk'},questions:QUESTIONS})).status,400,'mapel di luar penugasan ditolak');
 const bad=await call({action:'save',exam:EXAM,questions:[{kind:'pg',prompt:'x',options:['a','b'],answer_key:5}]});assert.equal(bad.status,400);assert.match(bad.body.error,/Soal 1/);
 const saved=await call({action:'save',exam:EXAM,questions:QUESTIONS});assert.equal(saved.status,200,JSON.stringify(saved.body));
 const examId=saved.body.exam.id;assert.equal(saved.body.questions.length,4);
 assert.deepEqual(saved.body.questions[2].answer_key,['Jakarta','DKI Jakarta']);
 assert.equal((await call({action:'get',id:examId},'tok2')).status,404,'guru lain tidak bisa membuka ujian ini');
 // belum dipublikasikan: token belum ada
 const pub=await call({action:'publish',id:examId});assert.equal(pub.status,200);const token=pub.body.exam.token;assert.match(token,/^[A-Z2-9]{6}$/);

 assert.equal((await call({action:'s_lookup',nis:'262701',token:'ZZZZZZ'},null)).status,404);
 assert.equal((await call({action:'s_lookup',nis:'262799',token},null)).status,403,'siswa kelas lain bukan peserta');
 assert.equal((await call({action:'s_lookup',nis:'262703',token},null)).status,404,'siswa keluar ditolak');
 const look=await call({action:'s_lookup',nis:' 262701 ',token:token.toLowerCase()},null);assert.equal(look.status,200);assert.equal(look.body.student.name,'Budi');assert.equal(look.body.exam.question_count,4);assert.equal(look.body.attempt_status,'none');

 const start=await call({action:'s_start',nis:'262701',token,device:'test'},null);assert.equal(start.status,200);
 const session=start.body.session;assert.match(session,/^[0-9a-f]{64}$/);
 const qs=start.body.questions;assert.equal(qs.length,4);
 for(const q of qs)assert.equal(q.answer_key,undefined,'kunci jawaban tidak dikirim ke siswa');
 assert.equal(JSON.stringify(start.body).includes('Herbivora')&&!JSON.stringify(start.body).includes('answer_key'),true);
 const att=db.T.online_exam_attempts[0];assert.ok(!JSON.stringify(att).includes(session),'token sesi disimpan sebagai hash');
 const byKind=k=>qs.find(q=>q.kind===k);
 const herb=byKind('pg').options.find(o=>o.text==='Herbivora').i;
 let r=await call({action:'s_save',session,answers:{[byKind('pg').id]:herb,[byKind('bs').id]:true,[byKind('isian').id]:'  jakarta. ','bukan-soal':'x'}},null);assert.equal(r.status,200);
 assert.equal(Object.keys(db.T.online_exam_attempts[0].answers).length,3,'jawaban soal asing diabaikan');

 r=await call({action:'s_violation',session,kind:'keluar_halaman'},null);assert.equal(r.body.state.violation_count,1);assert.equal(r.body.state.status,'in_progress');
 r=await call({action:'s_violation',session,kind:'keluar_layar_penuh'},null);assert.equal(r.body.state.status,'in_progress');
 // membuka ulang halaman = pelanggaran ke-3 -> terkunci; sesi lama tidak berlaku lagi
 const again=await call({action:'s_start',nis:'262701',token},null);assert.equal(again.status,200);assert.equal(again.body.state.status,'locked');assert.equal(again.body.state.violation_count,3);
 assert.equal((await call({action:'s_ping',session},null)).status,401,'sesi perangkat lama dicabut');
 const session2=again.body.session;
 assert.equal((await call({action:'s_submit',session:session2,answers:{}},null)).status,423,'terkunci tidak bisa mengumpulkan');
 r=await call({action:'s_save',session:session2,answers:{[byKind('uraian').id]:'curang'}},null);assert.equal(db.T.online_exam_attempts[0].answers[byKind('uraian').id],undefined,'jawaban tidak tersimpan saat terkunci');

 let mon=await call({action:'monitor',id:examId});assert.equal(mon.status,200);
 assert.deepEqual(mon.body.students.map(s=>s.name),['Ani','Budi'],'siswa keluar tidak tampil');
 const budi=mon.body.students.find(s=>s.name==='Budi');assert.equal(budi.attempt.status,'locked');
 assert.equal((await call({action:'unlock',attempt_id:budi.attempt.id},'tok2')).status,404,'guru lain tidak bisa membuka kunci');
 r=await call({action:'unlock',attempt_id:budi.attempt.id});assert.equal(r.body.attempt.status,'in_progress');
 r=await call({action:'s_ping',session:session2},null);assert.equal(r.body.state.status,'in_progress');assert.equal(r.body.state.violation_limit,4);
 r=await call({action:'s_submit',session:session2,answers:{[byKind('uraian').id]:'Tumbuhan memasak makanan memakai cahaya matahari.'}},null);
 assert.equal(r.status,200);assert.equal(r.body.state.status,'submitted');assert.equal(r.body.state.score,null,'nilai belum final sebelum uraian dikoreksi');
 assert.equal((await call({action:'s_start',nis:'262701',token},null)).status,409,'tidak bisa mengulang setelah selesai');
 assert.equal((await call({action:'s_violation',session:session2,kind:'keluar_halaman'},null)).body.state.violation_count,3+0,'pelanggaran setelah selesai diabaikan');

 const detail=await call({action:'attempt_detail',attempt_id:budi.attempt.id});assert.equal(detail.status,200);
 const a=detail.body.attempt;assert.equal(a.auto_scores[byKind('pg').id],2);assert.equal(a.auto_scores[byKind('bs').id],1);assert.equal(a.auto_scores[byKind('isian').id],1);assert.equal(a.auto_scores[byKind('uraian').id],null);
 assert.equal((await call({action:'grade_save',attempt_id:budi.attempt.id,scores:{[byKind('uraian').id]:9}})).status,400,'skor melebihi bobot ditolak');
 const g=await call({action:'grade_save',attempt_id:budi.attempt.id,scores:{[byKind('uraian').id]:3}});assert.equal(g.status,200);
 assert.equal(g.body.attempt.graded_complete,true);assert.equal(Number(g.body.attempt.score),87.5,'(2+1+1+3)/8 = 87,5');
 r=await call({action:'s_ping',session:session2},null);assert.equal(Number(r.body.state.score),87.5,'show_score aktif: siswa melihat nilai setelah dikoreksi');

 // edit kunci jawaban setelah ada hasil -> dinilai ulang otomatis, skor manual tetap
 const cur=(await call({action:'get',id:examId})).body.questions;const edited=cur.map(q=>q.kind==='bs'?{...q,answer_key:false}:q);
 assert.equal((await call({action:'save',exam:{...EXAM,id:examId},questions:edited})).status,200);
 assert.equal(Number(db.T.online_exam_attempts[0].score),75,'(2+0+1+3)/8 = 75');

 const close=await call({action:'close',id:examId});assert.equal(close.status,200);
 assert.equal((await call({action:'s_lookup',nis:'262702',token},null)).status,404,'ujian ditutup tidak bisa dimasuki');
 assert.equal((await call({action:'delete',id:examId})).status,409,'hapus ujian berhasil butuh konfirmasi');
 const dup=await call({action:'duplicate',id:examId});assert.equal(dup.status,200);assert.equal(dup.body.exam.status,'draft');assert.equal(db.T.online_exam_questions.filter(q=>q.exam_id===dup.body.exam.id).length,4);
 assert.equal((await call({action:'delete',id:examId,confirm_with_results:true})).status,200);
});

test('mode kumpulkan otomatis, batas waktu, dan reset peserta',async()=>{
 const{db,call}=await setup();
 const saved=await call({action:'save',exam:{...EXAM,max_violations:1,violation_action:'submit',show_score:false},questions:QUESTIONS.slice(0,2)});const id=saved.body.exam.id;
 const token=(await call({action:'publish',id})).body.exam.token;
 let s=await call({action:'s_start',nis:'262702',token},null);const session=s.body.session;
 let r=await call({action:'s_violation',session,kind:'keluar_halaman'},null);assert.equal(r.body.state.status,'submitted','pelanggaran pertama langsung mengumpulkan');assert.equal(r.body.state.score,null,'show_score mati');
 const mon=await call({action:'monitor',id});const ani=mon.body.students.find(x=>x.name==='Ani');assert.equal(ani.attempt.status,'submitted');
 assert.equal((await call({action:'reset',attempt_id:ani.attempt.id})).status,200);
 s=await call({action:'s_start',nis:'262702',token},null);assert.equal(s.status,200,'setelah direset siswa boleh mengulang');
 db.T.online_exam_attempts[0].deadline_at=new Date(Date.now()-5*60000).toISOString();
 r=await call({action:'s_save',session:s.body.session,answers:{}},null);assert.equal(r.body.state.status,'submitted','lewat waktu -> otomatis dikumpulkan');
 assert.equal(db.T.online_exam_attempts[0].submit_reason,'Waktu habis');
 // jadwal: belum mulai
 db.T.online_exams[0].starts_at=new Date(Date.now()+3600000).toISOString();
 const early=await call({action:'s_lookup',nis:'262701',token},null);assert.equal(early.status,403);assert.match(early.body.error,/belum dimulai/);
});

test('penilaian isian toleran huruf besar, spasi, titik, dan koma desimal',async()=>{
 const{ctx}=await setup();
 assert.equal(ctx.autoScore({kind:'isian',answer_key:['3.5'],points:1},'3,5'),1);
 assert.equal(ctx.autoScore({kind:'isian',answer_key:['Bung Karno'],points:2},'  bung   karno. '),2);
 assert.equal(ctx.autoScore({kind:'isian',answer_key:['Jakarta'],points:1},'Bandung'),0);
 assert.equal(ctx.autoScore({kind:'uraian',points:4},''),0,'uraian kosong = 0, tidak perlu dikoreksi');
 assert.equal(ctx.autoScore({kind:'uraian',points:4},'ada isi'),null);
 assert.equal(ctx.autoScore({kind:'pg',answer_key:2,points:1},null),0);
});

test('pecahan: bentuk setara hanya jika diizinkan per soal, level kognitif divalidasi, rekap per level',async()=>{
 const{ctx,call}=await setup();
 const q={kind:'isian',answer_key:['3/4'],points:2};
 assert.equal(ctx.autoScore(q,'[3/4]'),2,'notasi kurung siku dianggap sama');
 assert.equal(ctx.autoScore(q,'6/8'),0,'tanpa izin, 6/8 tidak sama dengan 3/4 (soal menyederhanakan)');
 const eq={...q,settings:{equivalent:true}};
 for(const v of['6/8','0,75','0.75',' 9 / 12 '])assert.equal(ctx.autoScore(eq,v),2,v);
 assert.equal(ctx.autoScore(eq,'2/3'),0);
 assert.equal(ctx.autoScore({kind:'isian',answer_key:['2[1/3]'],points:1,settings:{equivalent:true}},'7/3'),1,'pecahan campuran');
 assert.equal(ctx.parseNumber('2 1/3').toFixed(4),'2.3333');assert.equal(ctx.parseNumber('-1/2'),-0.5);assert.equal(ctx.parseNumber('abc'),null);assert.equal(ctx.parseNumber('1/0'),null);
 const bad=await call({action:'save',exam:EXAM,questions:[{...QUESTIONS[0],cognitive_level:'C9'}]});assert.equal(bad.status,400);assert.match(bad.body.error,/C1–C6/);
 const qs=[{...QUESTIONS[0],cognitive_level:'c2'},{...QUESTIONS[3],cognitive_level:'C5'},{kind:'isian',prompt:'[1/2] + [1/4] = …',answer_key:'3/4',settings:{equivalent:true},points:1,cognitive_level:'C3'}];
 const saved=await call({action:'save',exam:EXAM,questions:qs});assert.equal(saved.status,200,JSON.stringify(saved.body));
 assert.deepEqual(saved.body.questions.map(q=>q.cognitive_level),['C2','C5','C3']);assert.deepEqual(saved.body.questions[2].settings,{equivalent:true});assert.deepEqual(saved.body.questions[0].settings,{},'pengaturan setara hanya untuk isian');
 const id=saved.body.exam.id,token=(await call({action:'publish',id})).body.exam.token;
 const st=await call({action:'s_start',nis:'262701',token},null);const sq=st.body.questions,by=k=>sq.find(q=>q.kind===k);
 await call({action:'s_submit',session:st.body.session,answers:{[by('pg').id]:by('pg').options.find(o=>o.text==='Herbivora').i,[by('isian').id]:'0,75',[by('uraian').id]:'jawaban'}},null);
 const mon=await call({action:'monitor',id});const att=mon.body.students.find(s=>s.name==='Budi').attempt;
 await call({action:'grade_save',attempt_id:att.id,scores:{[by('uraian').id]:2}});
 const ls=(await call({action:'monitor',id})).body.level_stats;
 assert.deepEqual(ls.map(x=>[x.level,x.pct,x.hots]),[['C2',100,false],['C3',100,false],['C5',50,true]]);
});
