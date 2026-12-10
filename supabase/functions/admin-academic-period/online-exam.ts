// CQlass — Ujian Online (route /admin-academic-period/online-exam).
// Guru (sesi login CQlass + penugasan mapel semester aktif) membuat soal, mengatur ujian, memantau, dan mengoreksi.
// Siswa (ujian.html) masuk dengan NIS + token ujian; setiap percobaan memegang token sesi acak yang di-hash di server.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.55.0';
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-session-token','Access-Control-Allow-Methods':'POST,OPTIONS'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const text=(v:unknown)=>String(v??'').trim(),low=(v:unknown)=>text(v).toLowerCase();
function key(){const packed=Deno.env.get('SUPABASE_SECRET_KEYS');if(packed){try{const k=JSON.parse(packed).default;if(k)return k}catch{}}return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||Deno.env.get('SUPABASE_SECRET_KEY')!}
const db=createClient(Deno.env.get('SUPABASE_URL')!,key(),{auth:{persistSession:false}});
async function rows(q:any){const r=await q;if(r.error)throw r.error;return r.data}
function fail(message:string,status=400):never{const e:any=new Error('VALIDATION:'+message);e.status=status;throw e}
const INACTIVE=['inactive','nonaktif','disabled','blocked','blokir'];
const LEFT=['nonaktif','inactive','disabled','blokir','blocked','keluar','lulus','mutasi'];
const KINDS=new Set(['pg','bs','isian','uraian']);
const GRACE_MS=90_000;
const TOKEN_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LEVELS=['C1','C2','C3','C4','C5','C6'];

async function sha(s:string){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return[...new Uint8Array(d)].map(n=>n.toString(16).padStart(2,'0')).join('')}
function randomHex(n:number){const b=new Uint8Array(n);crypto.getRandomValues(b);return[...b].map(x=>x.toString(16).padStart(2,'0')).join('')}
function randomToken(){const b=new Uint8Array(6);crypto.getRandomValues(b);return[...b].map(x=>TOKEN_CHARS[x%TOKEN_CHARS.length]).join('')}
function shuffle<T>(arr:T[]){const a=[...arr];for(let i=a.length-1;i>0;i--){const r=new Uint32Array(1);crypto.getRandomValues(r);const j=r[0]%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const round2=(n:number)=>Math.round(n*100)/100;

async function account(req:Request){const token=text(req.headers.get('x-session-token'));if(!token)return null;const hash=await sha(token);const session=await rows(db.from('user_sessions').select('user_account_id,expires_at,revoked_at').eq('token_hash',hash).maybeSingle());if(!session||session.revoked_at||!session.expires_at||Date.parse(session.expires_at)<=Date.now())return null;const a=await rows(db.from('user_accounts').select('id,teacher_id,username,status').eq('id',session.user_account_id).maybeSingle());if(!a||INACTIVE.includes(low(a.status)))return null;return a}
async function activePeriod(){const year=await rows(db.from('academic_years').select('id,name').eq('is_active',true).single());const sem=await rows(db.from('semesters').select('semester_no').eq('academic_year_id',year.id).eq('is_active',true).single());return{year,semester_no:Number(sem.semester_no)}}

// ---------- Penilaian ----------
export function normalizeShort(v:unknown){return low(v).replace(/\s+/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/[.!?;:]+$/,'').trim()}
// Bilangan bulat, desimal (koma/titik), pecahan 3/4 atau [3/4], pecahan campuran 2 1/3 atau 2[1/3].
export function parseNumber(v:unknown):number|null{
 const s=low(v).replace(/[\[\]]/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/\s+/g,' ').trim();if(!s)return null;
 let m=s.match(/^(-?)(\d+) (\d+) ?\/ ?(\d+)$/);if(m){const d=+m[4];if(!d)return null;return(m[1]?-1:1)*(+m[2]+ +m[3]/d)}
 m=s.match(/^(-?\d+(?:\.\d+)?) ?\/ ?(\d+(?:\.\d+)?)$/);if(m)return +m[2]?+m[1]/+m[2]:null;
 if(/^-?\d+(?:\.\d+)?$/.test(s))return +s;return null;
}
export function autoScore(q:any,answer:unknown):number|null{
 const pts=Number(q.points)||0;
 if(q.kind==='uraian')return(answer===undefined||answer===null||text(answer)==='')?0:null;
 if(answer===undefined||answer===null||answer==='')return 0;
 if(q.kind==='pg')return Number(answer)===Number(q.answer_key)?pts:0;
 if(q.kind==='bs')return(answer===true||answer==='true')===(q.answer_key===true)?pts:0;
 if(q.kind==='isian'){const raw=Array.isArray(q.answer_key)?q.answer_key:[q.answer_key];const keys=raw.map(normalizeShort).filter(Boolean);const a=normalizeShort(answer);if(keys.includes(a)||keys.includes(a.replace(/[\[\]]/g,'')))return pts;
  if(q.settings?.equivalent){const n=parseNumber(answer);if(n!==null&&raw.some((k:unknown)=>{const kn=parseNumber(k);return kn!==null&&Math.abs(kn-n)<1e-9}))return pts}return 0}
 return 0;
}
export function scoreAttempt(questions:any[],answers:any,manual:any){
 const auto:Record<string,number|null>={};let total=0,earned=0,complete=true;
 for(const q of questions){const pts=Number(q.points)||0;total+=pts;const a=autoScore(q,answers?.[q.id]);auto[q.id]=a;const m=manual?.[q.id];
  if(m!==undefined&&m!==null&&Number.isFinite(Number(m)))earned+=Math.min(pts,Math.max(0,Number(m)));
  else if(a===null)complete=false;else earned+=a}
 return{auto_scores:auto,score:total?round2(earned/total*100):0,graded_complete:complete};
}

// ---------- Validasi soal ----------
export function cleanQuestion(q:any,i:number){
 const n=i+1,kind=text(q?.kind);if(!KINDS.has(kind))fail(`Soal ${n}: jenis soal tidak dikenal.`);
 const prompt=text(q?.prompt);if(!prompt)fail(`Soal ${n}: pertanyaan masih kosong.`);if(prompt.length>5000)fail(`Soal ${n}: pertanyaan terlalu panjang.`);
 let image_url=text(q?.image_url)||null;if(image_url){try{const u=new URL(image_url);if(u.protocol!=='https:'&&u.protocol!=='http:')throw 0;image_url=u.href}catch{fail(`Soal ${n}: link gambar harus diawali http/https.`)}}
 const points=Number(q?.points??1);if(!Number.isFinite(points)||points<=0||points>100)fail(`Soal ${n}: skor harus lebih dari 0 dan paling besar 100.`);
 let options:string[]=[],answer_key:any=null;
 if(kind==='pg'){options=(Array.isArray(q.options)?q.options:[]).map(text);if(options.length<2||options.length>6)fail(`Soal ${n}: pilihan ganda butuh 2–6 pilihan.`);if(options.some(o=>!o||o.length>1000))fail(`Soal ${n}: ada pilihan jawaban yang kosong.`);const k=Number(q.answer_key);if(!Number.isInteger(k)||k<0||k>=options.length)fail(`Soal ${n}: pilih kunci jawaban.`);answer_key=k}
 else if(kind==='bs'){if(q.answer_key!==true&&q.answer_key!==false)fail(`Soal ${n}: pilih kunci Benar atau Salah.`);answer_key=q.answer_key}
 else if(kind==='isian'){const keys=(Array.isArray(q.answer_key)?q.answer_key:String(q.answer_key??'').split('|')).map(text).filter(Boolean);if(!keys.length||keys.length>10)fail(`Soal ${n}: isi kunci jawaban (boleh lebih dari satu, pisahkan dengan |).`);if(keys.some((k:string)=>k.length>300))fail(`Soal ${n}: kunci jawaban terlalu panjang.`);answer_key=keys}
 else{const k=text(q.answer_key);if(k.length>5000)fail(`Soal ${n}: pedoman jawaban terlalu panjang.`);answer_key=k||null}
 const lv=text(q?.cognitive_level).toUpperCase();if(lv&&!LEVELS.includes(lv))fail(`Soal ${n}: level kognitif harus C1–C6.`);
 const settings=kind==='isian'&&q?.settings?.equivalent===true?{equivalent:true}:{};
 const id=text(q?.id);return{id:/^[0-9a-f-]{36}$/i.test(id)?id:null,kind,prompt,image_url,options,answer_key,points:round2(points),position:n,cognitive_level:lv||null,settings};
}
function parseTime(v:unknown,label:string){const s=text(v);if(!s)return null;const d=new Date(s);if(!Number.isFinite(d.getTime()))fail(`${label} tidak valid.`);return d.toISOString()}

// ---------- Guru ----------
async function teacherScope(user:any){
 const p=await activePeriod();
 const asg=await rows(db.from('teacher_subject_assignments').select('class_id,subject_id').eq('teacher_id',user.teacher_id).eq('academic_year_id',p.year.id).eq('semester_no',p.semester_no).eq('is_active',true));
 const classIds=[...new Set((asg||[]).map((a:any)=>a.class_id))],subjectIds=[...new Set((asg||[]).map((a:any)=>a.subject_id))];
 const classes=classIds.length?await rows(db.from('classes').select('id,name,grade_level').in('id',classIds)):[];
 const subjects=subjectIds.length?await rows(db.from('subjects').select('id,name').in('id',subjectIds)):[];
 const cn=new Map(classes.map((c:any)=>[c.id,c])),sn=new Map(subjects.map((s:any)=>[s.id,s.name]));
 const assignments=(asg||[]).filter((a:any)=>cn.has(a.class_id)&&sn.has(a.subject_id)).map((a:any)=>({class_id:a.class_id,class_name:(cn.get(a.class_id) as any).name,grade_level:(cn.get(a.class_id) as any).grade_level,subject_id:a.subject_id,subject_name:sn.get(a.subject_id)}))
  .sort((a:any,b:any)=>(a.grade_level-b.grade_level)||a.class_name.localeCompare(b.class_name,'id')||a.subject_name.localeCompare(b.subject_name,'id'));
 return{period:p,assignments};
}
async function ownExam(user:any,id:unknown){const exam=await rows(db.from('online_exams').select('*').eq('id',text(id)).maybeSingle());if(!exam||exam.teacher_id!==user.teacher_id)fail('Ujian tidak ditemukan atau bukan milik Anda.',404);return exam}
async function examQuestions(examId:string){return await rows(db.from('online_exam_questions').select('*').eq('exam_id',examId).order('position'))||[]}
async function finalize(attempt:any,questions:any[],reason:string){
 if(attempt.status==='submitted')return attempt;
 const s=scoreAttempt(questions,attempt.answers,attempt.manual_scores);
 const r=await rows(db.from('online_exam_attempts').update({status:'submitted',submitted_at:new Date().toISOString(),submit_reason:reason,...s,updated_at:new Date().toISOString()}).eq('id',attempt.id).neq('status','submitted').select().maybeSingle());
 if(r)await db.from('online_exam_events').insert({attempt_id:attempt.id,kind:'selesai',detail:reason});
 return r||{...attempt,status:'submitted'};
}
async function regradeAll(examId:string,questions:any[]){
 const atts=await rows(db.from('online_exam_attempts').select('id,answers,manual_scores,status').eq('exam_id',examId))||[];
 const ids=new Set(questions.map(q=>q.id));
 for(const a of atts){const manual=Object.fromEntries(Object.entries(a.manual_scores||{}).filter(([k])=>ids.has(k)));const s=scoreAttempt(questions,a.answers,manual);await rows(db.from('online_exam_attempts').update({...s,manual_scores:manual,updated_at:new Date().toISOString()}).eq('id',a.id))}
}
async function roster(exam:any){
 const en=exam.class_ids?.length?await rows(db.from('student_enrollments').select('student_id,class_id').in('class_id',exam.class_ids).eq('academic_year_id',exam.academic_year_id).eq('semester_no',exam.semester_no).eq('is_active',true)):[];
 const byStudent=new Map((en||[]).map((e:any)=>[e.student_id,e.class_id]));const ids=[...byStudent.keys()];
 const st=ids.length?await rows(db.from('students').select('id,nis,full_name,status').in('id',ids)):[];
 return(st||[]).filter((s:any)=>!LEFT.includes(low(s.status))).map((s:any)=>({id:s.id,nis:text(s.nis),name:text(s.full_name),class_id:byStudent.get(s.id)}));
}
export function levelStats(qs:any[],atts:any[]){
 const out:Record<string,{level:string,questions:number,max:number,got:number}>={};
 for(const q of qs){const l=q.cognitive_level||'-';out[l]??={level:l,questions:0,max:0,got:0};out[l].questions++}
 for(const a of atts)for(const q of qs){const l=q.cognitive_level||'-',pts=Number(q.points)||0,m=a.manual_scores?.[q.id],au=a.auto_scores?.[q.id];out[l].max+=pts;out[l].got+=Math.min(pts,Math.max(0,Number(m!==undefined&&m!==null?m:au)||0))}
 const order=[...LEVELS,'-'];return Object.values(out).sort((x,y)=>order.indexOf(x.level)-order.indexOf(y.level)).map(x=>({...x,got:round2(x.got),pct:x.max?round2(x.got/x.max*100):null,hots:['C4','C5','C6'].includes(x.level)}));
}
function examView(e:any){const{token,...rest}=e;return{...rest,token}}

async function teacher(req:Request,b:any){
 const user=await account(req);if(!user)return reply({success:false,error:'Sesi login tidak valid. Silakan masuk ulang.'},401);
 if(!user.teacher_id)return reply({success:false,error:'Akun ini tidak terhubung ke data guru.'},403);
 const action=text(b.action);
 if(action==='bootstrap'){const s=await teacherScope(user);return reply({success:true,period:{academic_year:s.period.year.name,semester_no:s.period.semester_no},assignments:s.assignments})}
 if(action==='list'){
  const exams=await rows(db.from('online_exams').select('*').eq('teacher_id',user.teacher_id).order('created_at',{ascending:false}).limit(200))||[];
  const ids=exams.map((e:any)=>e.id);
  const qs=ids.length?await rows(db.from('online_exam_questions').select('exam_id').in('exam_id',ids)):[];
  const at=ids.length?await rows(db.from('online_exam_attempts').select('exam_id,status,graded_complete').in('exam_id',ids)):[];
  const subj=[...new Set(exams.map((e:any)=>e.subject_id))];const sn=new Map((subj.length?await rows(db.from('subjects').select('id,name').in('id',subj)):[]).map((s:any)=>[s.id,s.name]));
  const cl=[...new Set(exams.flatMap((e:any)=>e.class_ids||[]))];const cn=new Map((cl.length?await rows(db.from('classes').select('id,name').in('id',cl)):[]).map((c:any)=>[c.id,c.name]));
  return reply({success:true,exams:exams.map((e:any)=>({...examView(e),subject_name:sn.get(e.subject_id)||'',class_names:(e.class_ids||[]).map((c:string)=>cn.get(c)||'').filter(Boolean),question_count:qs.filter((q:any)=>q.exam_id===e.id).length,attempts:at.filter((a:any)=>a.exam_id===e.id).length,submitted:at.filter((a:any)=>a.exam_id===e.id&&a.status==='submitted').length,need_grading:at.filter((a:any)=>a.exam_id===e.id&&a.status==='submitted'&&!a.graded_complete).length}))});
 }
 if(action==='get'){const exam=await ownExam(user,b.id);const qs=await examQuestions(exam.id);const n=(await rows(db.from('online_exam_attempts').select('id',{count:'exact',head:false}).eq('exam_id',exam.id))||[]).length;return reply({success:true,exam:examView(exam),questions:qs,attempt_count:n})}
 if(action==='save'){
  const e=b.exam||{},qsIn=Array.isArray(b.questions)?b.questions:[];
  if(qsIn.length>200)fail('Maksimal 200 soal dalam satu ujian.');
  const scope=await teacherScope(user);
  const title=text(e.title);if(!title)fail('Judul ujian wajib diisi.');if(title.length>200)fail('Judul ujian terlalu panjang.');
  const subject_id=text(e.subject_id);const classIds=[...new Set((Array.isArray(e.class_ids)?e.class_ids:[]).map(text).filter(Boolean))];
  let existing:any=null;if(e.id)existing=await ownExam(user,e.id);
  const allowed=new Set(scope.assignments.filter((a:any)=>a.subject_id===subject_id).map((a:any)=>a.class_id));
  const keepOld=existing&&existing.subject_id===subject_id?new Set(existing.class_ids||[]):new Set();
  if(!subject_id||(!allowed.size&&!keepOld.size))fail('Pilih mata pelajaran yang Anda ajar.');
  if(!classIds.length)fail('Pilih minimal satu kelas peserta.');
  if(classIds.some(c=>!allowed.has(c)&&!keepOld.has(c)))fail('Ada kelas yang bukan penugasan Anda untuk mapel ini.');
  const duration=Number(e.duration_minutes);if(!Number.isInteger(duration)||duration<5||duration>300)fail('Durasi ujian 5–300 menit.');
  const maxV=Number(e.max_violations);if(!Number.isInteger(maxV)||maxV<1||maxV>20)fail('Batas pelanggaran 1–20 kali.');
  const starts_at=parseTime(e.starts_at,'Waktu mulai'),ends_at=parseTime(e.ends_at,'Waktu selesai');if(starts_at&&ends_at&&starts_at>=ends_at)fail('Waktu selesai harus setelah waktu mulai.');
  const questions=qsIn.map(cleanQuestion);
  const record:any={title,instructions:text(e.instructions).slice(0,5000),subject_id,class_ids:classIds,duration_minutes:duration,starts_at,ends_at,shuffle_questions:e.shuffle_questions!==false,shuffle_options:e.shuffle_options!==false,max_violations:maxV,violation_action:e.violation_action==='submit'?'submit':'lock',show_score:e.show_score===true,updated_at:new Date().toISOString()};
  let exam:any;
  if(existing){exam=await rows(db.from('online_exams').update(record).eq('id',existing.id).select().single())}
  else exam=await rows(db.from('online_exams').insert({...record,teacher_id:user.teacher_id,academic_year_id:scope.period.year.id,semester_no:scope.period.semester_no}).select().single());
  const old=await examQuestions(exam.id);const oldIds=new Set(old.map((q:any)=>q.id));
  const keep=new Set(questions.filter(q=>q.id&&oldIds.has(q.id)).map(q=>q.id));
  const drop=old.filter((q:any)=>!keep.has(q.id)).map((q:any)=>q.id);if(drop.length)await rows(db.from('online_exam_questions').delete().in('id',drop));
  for(const q of questions){const{id,...data}=q;if(id&&keep.has(id))await rows(db.from('online_exam_questions').update(data).eq('id',id));else await rows(db.from('online_exam_questions').insert({...data,exam_id:exam.id}))}
  const saved=await examQuestions(exam.id);await regradeAll(exam.id,saved);
  return reply({success:true,exam:examView(exam),questions:saved});
 }
 if(action==='publish'){
  const exam=await ownExam(user,b.id);const qs=await examQuestions(exam.id);if(!qs.length)fail('Tambahkan soal terlebih dahulu.');if(!exam.class_ids?.length)fail('Pilih kelas peserta terlebih dahulu.');
  for(let i=0;i<8;i++){const token=exam.token&&i===0?exam.token:randomToken();const r=await db.from('online_exams').update({status:'published',token,updated_at:new Date().toISOString()}).eq('id',exam.id).select().single();if(!r.error)return reply({success:true,exam:examView(r.data)});if(r.error.code!=='23505')throw r.error}
  fail('Gagal membuat token unik. Coba lagi.',500);
 }
 if(action==='new_token'){
  const exam=await ownExam(user,b.id);
  for(let i=0;i<8;i++){const r=await db.from('online_exams').update({token:randomToken(),updated_at:new Date().toISOString()}).eq('id',exam.id).select().single();if(!r.error)return reply({success:true,exam:examView(r.data)});if(r.error.code!=='23505')throw r.error}
  fail('Gagal membuat token unik. Coba lagi.',500);
 }
 if(action==='close'){
  const exam=await ownExam(user,b.id);const qs=await examQuestions(exam.id);
  const open=await rows(db.from('online_exam_attempts').select('*').eq('exam_id',exam.id).neq('status','submitted'))||[];
  for(const a of open)await finalize(a,qs,'Ujian ditutup guru');
  const r=await rows(db.from('online_exams').update({status:'closed',updated_at:new Date().toISOString()}).eq('id',exam.id).select().single());
  return reply({success:true,exam:examView(r),finalized:open.length});
 }
 if(action==='duplicate'){
  const exam=await ownExam(user,b.id);const qs=await examQuestions(exam.id);const scope=await teacherScope(user);
  const{id,token,status,created_at,updated_at,...rest}=exam;
  const copy=await rows(db.from('online_exams').insert({...rest,title:(exam.title+' (salinan)').slice(0,200),status:'draft',token:null,academic_year_id:scope.period.year.id,semester_no:scope.period.semester_no}).select().single());
  if(qs.length)await rows(db.from('online_exam_questions').insert(qs.map(({id,exam_id,created_at,...q}:any)=>({...q,exam_id:copy.id}))));
  return reply({success:true,exam:examView(copy)});
 }
 if(action==='delete'){
  const exam=await ownExam(user,b.id);const n=(await rows(db.from('online_exam_attempts').select('id').eq('exam_id',exam.id).limit(1))||[]).length;
  if(n&&b.confirm_with_results!==true)fail('Ujian ini sudah dikerjakan siswa. Hapus juga semua hasilnya?',409);
  await rows(db.from('online_exams').delete().eq('id',exam.id));return reply({success:true});
 }
 if(action==='monitor'){
  const exam=await ownExam(user,b.id);const qs=await examQuestions(exam.id);
  let atts=await rows(db.from('online_exam_attempts').select('id,student_id,status,started_at,deadline_at,submitted_at,submit_reason,last_seen_at,answers,violation_count,violation_allowance,locked_reason,score,graded_complete,auto_scores,manual_scores').eq('exam_id',exam.id))||[];
  const now=Date.now();
  for(const a of atts)if(a.status!=='submitted'&&Date.parse(a.deadline_at)+GRACE_MS<now){const full=await rows(db.from('online_exam_attempts').select('*').eq('id',a.id).single());const f=await finalize(full,qs,'Waktu habis');Object.assign(a,{status:f.status,submitted_at:f.submitted_at,submit_reason:f.submit_reason,score:f.score,graded_complete:f.graded_complete})}
  const students=await roster(exam);const cl=exam.class_ids?.length?await rows(db.from('classes').select('id,name').in('id',exam.class_ids)):[];const cn=new Map(cl.map((c:any)=>[c.id,c.name]));
  const byS=new Map(atts.map((a:any)=>[a.student_id,a]));
  const list=students.map((s:any)=>{const a:any=byS.get(s.id);return{student_id:s.id,nis:s.nis,name:s.name,class_name:cn.get(s.class_id)||'',attempt:a?{id:a.id,status:a.status,started_at:a.started_at,deadline_at:a.deadline_at,submitted_at:a.submitted_at,submit_reason:a.submit_reason,last_seen_at:a.last_seen_at,answered:Object.values(a.answers||{}).filter((v:any)=>v!==null&&v!==''&&v!==undefined).length,violation_count:a.violation_count,violation_limit:exam.max_violations+a.violation_allowance,locked_reason:a.locked_reason,score:a.score,graded_complete:a.graded_complete}:null}})
   .sort((x:any,y:any)=>x.class_name.localeCompare(y.class_name,'id')||x.name.localeCompare(y.name,'id'));
  const level_stats=levelStats(qs,atts.filter((a:any)=>a.status==='submitted'&&a.graded_complete&&byS.has(a.student_id)&&students.some((s:any)=>s.id===a.student_id)));
  return reply({success:true,exam:examView(exam),level_stats,question_count:qs.length,has_manual:qs.some((q:any)=>q.kind==='uraian'||q.kind==='isian'),students:list,server_now:new Date().toISOString()});
 }
 if(['unlock','force_submit','reset','extend','events','attempt_detail','grade_save'].includes(action)){
  const att=await rows(db.from('online_exam_attempts').select('*').eq('id',text(b.attempt_id)).maybeSingle());if(!att)fail('Data peserta tidak ditemukan.',404);
  const exam=await ownExam(user,att.exam_id);const qs=await examQuestions(exam.id);
  if(action==='unlock'){if(att.status!=='locked')fail('Peserta ini tidak sedang terkunci.');const allowance=Math.max(att.violation_allowance,att.violation_count-exam.max_violations+1);const r=await rows(db.from('online_exam_attempts').update({status:'in_progress',locked_reason:null,violation_allowance:allowance,updated_at:new Date().toISOString()}).eq('id',att.id).select().single());await db.from('online_exam_events').insert({attempt_id:att.id,kind:'dibuka_guru',detail:'Kunci dibuka guru'});return reply({success:true,attempt:{id:r.id,status:r.status}})}
  if(action==='force_submit'){const r=await finalize(att,qs,'Dikumpulkan oleh guru');return reply({success:true,attempt:{id:r.id,status:r.status}})}
  if(action==='reset'){await rows(db.from('online_exam_attempts').delete().eq('id',att.id));return reply({success:true})}
  if(action==='extend'){const m=Number(b.minutes);if(!Number.isInteger(m)||m<1||m>120)fail('Tambahan waktu 1–120 menit.');const base=Math.max(Date.parse(att.deadline_at),Date.now());const r=await rows(db.from('online_exam_attempts').update({deadline_at:new Date(base+m*60000).toISOString(),updated_at:new Date().toISOString()}).eq('id',att.id).select().single());await db.from('online_exam_events').insert({attempt_id:att.id,kind:'tambah_waktu',detail:`+${m} menit`});return reply({success:true,attempt:{id:r.id,deadline_at:r.deadline_at}})}
  if(action==='events'){const ev=await rows(db.from('online_exam_events').select('kind,detail,created_at').eq('attempt_id',att.id).order('created_at').limit(300));return reply({success:true,events:ev})}
  const st=await rows(db.from('students').select('nis,full_name').eq('id',att.student_id).maybeSingle());
  if(action==='attempt_detail')return reply({success:true,attempt:{id:att.id,status:att.status,answers:att.answers,auto_scores:att.auto_scores,manual_scores:att.manual_scores,score:att.score,graded_complete:att.graded_complete,submitted_at:att.submitted_at,violation_count:att.violation_count},student:{nis:st?.nis,name:st?.full_name},questions:qs});
  // grade_save
  const scores=b.scores&&typeof b.scores==='object'?b.scores:{};const manual={...(att.manual_scores||{})};const byId=new Map(qs.map((q:any)=>[q.id,q]));
  for(const[qid,v]of Object.entries(scores)){const q:any=byId.get(qid);if(!q)fail('Soal tidak ditemukan.');if(v===null||v===''){delete manual[qid];continue}const n=Number(v);if(!Number.isFinite(n)||n<0||n>Number(q.points))fail(`Skor soal no. ${q.position} harus 0–${Number(q.points)}.`);manual[qid]=round2(n)}
  const s=scoreAttempt(qs,att.answers,manual);
  const r=await rows(db.from('online_exam_attempts').update({manual_scores:manual,...s,updated_at:new Date().toISOString()}).eq('id',att.id).select('id,score,graded_complete,manual_scores,auto_scores').single());
  return reply({success:true,attempt:r});
 }
 return reply({success:false,error:'Aksi tidak dikenal.'},400);
}

// ---------- Siswa ----------
async function findExamForStudent(b:any){
 const token=text(b.token).toUpperCase().replace(/\s+/g,''),nis=text(b.nis).replace(/\s+/g,'');
 if(!token||!nis)fail('Isi NIS dan token ujian.');
 if(!/^[A-Z0-9]{4,12}$/.test(token))fail('Token ujian tidak ditemukan. Periksa kembali.');
 const exam=await rows(db.from('online_exams').select('*').eq('token',token).eq('status','published').maybeSingle());
 if(!exam)fail('Token ujian tidak ditemukan atau ujian belum dibuka. Periksa kembali.',404);
 const now=Date.now();
 if(exam.starts_at&&now<Date.parse(exam.starts_at))fail('Ujian belum dimulai. Tunggu arahan guru.',403);
 if(exam.ends_at&&now>Date.parse(exam.ends_at))fail('Waktu ujian sudah berakhir.',403);
 const cand=await rows(db.from('students').select('id,nis,full_name,status').eq('nis',nis))||[];
 const active=cand.filter((s:any)=>!LEFT.includes(low(s.status)));
 if(!active.length)fail('NIS tidak terdaftar. Periksa kembali NIS kamu.',404);
 const en=await rows(db.from('student_enrollments').select('student_id,class_id').in('student_id',active.map((s:any)=>s.id)).in('class_id',exam.class_ids||[]).eq('academic_year_id',exam.academic_year_id).eq('semester_no',exam.semester_no).eq('is_active',true))||[];
 if(!en.length)fail('Kamu tidak terdaftar sebagai peserta ujian ini.',403);
 const student=active.find((s:any)=>s.id===en[0].student_id);
 const cls=await rows(db.from('classes').select('name').eq('id',en[0].class_id).maybeSingle());
 const subj=await rows(db.from('subjects').select('name').eq('id',exam.subject_id).maybeSingle());
 return{exam,student,class_id:en[0].class_id,class_name:cls?.name||'',subject_name:subj?.name||''};
}
function studentQuestions(qs:any[],att:any){
 const byId=new Map(qs.map((q:any)=>[q.id,q]));const order=(att.question_order||[]).filter((id:string)=>byId.has(id));for(const q of qs)if(!order.includes(q.id))order.push(q.id);
 return order.map((id:string)=>{const q:any=byId.get(id);const oo=att.option_orders?.[id];const idx=q.kind==='pg'?(Array.isArray(oo)&&oo.length===q.options.length?oo:q.options.map((_:any,i:number)=>i)):[];
  return{id:q.id,kind:q.kind,prompt:q.prompt,image_url:q.image_url,points:Number(q.points),options:idx.map((i:number)=>({i,text:q.options[i]}))}});
}
async function attemptState(att:any,exam:any){
 return{status:att.status,deadline_at:att.deadline_at,server_now:new Date().toISOString(),violation_count:att.violation_count,violation_limit:exam.max_violations+att.violation_allowance,violation_action:exam.violation_action,locked_reason:att.locked_reason,score:exam.show_score&&att.status==='submitted'&&att.graded_complete?att.score:null,show_score:exam.show_score,graded_complete:att.graded_complete};
}
async function bySession(b:any){
 const s=text(b.session);if(!/^[0-9a-f]{64}$/.test(s))fail('Sesi ujian tidak valid. Masuk ulang dengan NIS dan token.',401);
 const att=await rows(db.from('online_exam_attempts').select('*').eq('session_hash',await sha(s)).maybeSingle());
 if(!att)fail('Sesi ujian sudah tidak berlaku (mungkin dibuka di perangkat lain). Masuk ulang dengan NIS dan token.',401);
 const exam=await rows(db.from('online_exams').select('*').eq('id',att.exam_id).single());const qs=await examQuestions(exam.id);
 let cur=att;if(cur.status!=='submitted'){
  if(exam.status==='closed')cur=await finalize(cur,qs,'Ujian ditutup guru');
  else if(Date.now()>Date.parse(cur.deadline_at)+GRACE_MS)cur=await finalize(cur,qs,'Waktu habis');
 }
 return{att:cur,exam,qs};
}
function cleanAnswers(raw:any,qs:any[]){
 const out:Record<string,unknown>={};if(!raw||typeof raw!=='object')return out;const byId=new Map(qs.map((q:any)=>[q.id,q]));
 for(const[id,v]of Object.entries(raw)){const q:any=byId.get(id);if(!q)continue;
  if(v===null||v===''){out[id]=null;continue}
  if(q.kind==='pg'){const n=Number(v);if(Number.isInteger(n)&&n>=0&&n<q.options.length)out[id]=n}
  else if(q.kind==='bs'){if(v===true||v===false)out[id]=v}
  else if(q.kind==='isian')out[id]=String(v).slice(0,500);
  else out[id]=String(v).slice(0,10000);
 }
 return out;
}

async function student(b:any){
 const action=text(b.action);
 if(action==='s_lookup'){
  const f=await findExamForStudent(b);const att=await rows(db.from('online_exam_attempts').select('status').eq('exam_id',f.exam.id).eq('student_id',f.student.id).maybeSingle());
  const n=(await rows(db.from('online_exam_questions').select('id').eq('exam_id',f.exam.id))||[]).length;
  return reply({success:true,student:{name:f.student.full_name,class_name:f.class_name},exam:{title:f.exam.title,subject_name:f.subject_name,duration_minutes:f.exam.duration_minutes,question_count:n,instructions:f.exam.instructions,max_violations:f.exam.max_violations,violation_action:f.exam.violation_action,ends_at:f.exam.ends_at},attempt_status:att?.status||'none'});
 }
 if(action==='s_start'){
  const f=await findExamForStudent(b);const qs=await examQuestions(f.exam.id);if(!qs.length)fail('Soal ujian belum tersedia.');
  let att=await rows(db.from('online_exam_attempts').select('*').eq('exam_id',f.exam.id).eq('student_id',f.student.id).maybeSingle());
  if(att?.status==='submitted')fail('Kamu sudah menyelesaikan ujian ini.',409);
  const session=randomHex(32),session_hash=await sha(session),device=text(b.device).slice(0,300);
  if(!att){
   const dur=Date.now()+f.exam.duration_minutes*60000;const deadline=f.exam.ends_at?Math.min(dur,Date.parse(f.exam.ends_at)):dur;
   const order=f.exam.shuffle_questions?shuffle(qs.map((q:any)=>q.id)):qs.map((q:any)=>q.id);
   const option_orders:Record<string,number[]>={};for(const q of qs)if(q.kind==='pg'){const idx=q.options.map((_:any,i:number)=>i);option_orders[q.id]=f.exam.shuffle_options?shuffle(idx):idx}
   const r=await db.from('online_exam_attempts').insert({exam_id:f.exam.id,student_id:f.student.id,class_id:f.class_id,session_hash,deadline_at:new Date(deadline).toISOString(),question_order:order,option_orders,device_info:device,last_seen_at:new Date().toISOString()}).select().single();
   if(r.error?.code==='23505')fail('Ujian sedang dibuka. Coba lagi.',409);if(r.error)throw r.error;att=r.data;
   await db.from('online_exam_events').insert({attempt_id:att.id,kind:'mulai',detail:device});
  }else{
   att=await rows(db.from('online_exam_attempts').update({session_hash,device_info:device,last_seen_at:new Date().toISOString()}).eq('id',att.id).select().single());
   if(att.status==='in_progress'){const v=await rows(db.rpc('online_exam_record_violation',{p_attempt:att.id,p_kind:'buka_ulang',p_detail:'Halaman ujian dibuka ulang'}));const row=v?.[0];att=await rows(db.from('online_exam_attempts').select('*').eq('id',att.id).single());if(row?.out_reached&&f.exam.violation_action==='submit')att=await finalize(att,qs,'Batas pelanggaran tercapai')}
   else await db.from('online_exam_events').insert({attempt_id:att.id,kind:'buka_ulang',detail:'Dibuka saat terkunci'});
  }
  if(att.status!=='submitted'&&Date.now()>Date.parse(att.deadline_at)+GRACE_MS)att=await finalize(att,qs,'Waktu habis');
  return reply({success:true,session,student:{name:f.student.full_name,class_name:f.class_name},exam:{title:f.exam.title,subject_name:f.subject_name},questions:studentQuestions(qs,att),answers:att.answers||{},state:await attemptState(att,f.exam)});
 }
 const{att,exam,qs}=await bySession(b);
 if(action==='s_ping'){await db.from('online_exam_attempts').update({last_seen_at:new Date().toISOString()}).eq('id',att.id);return reply({success:true,state:await attemptState(att,exam)})}
 if(action==='s_save'||action==='s_submit'){
  let cur=att;
  if(cur.status==='in_progress'){const merged={...(cur.answers||{}),...cleanAnswers(b.answers,qs)};cur=await rows(db.from('online_exam_attempts').update({answers:merged,last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',cur.id).eq('status','in_progress').select().maybeSingle())||await rows(db.from('online_exam_attempts').select('*').eq('id',att.id).single())}
  if(action==='s_submit'){if(cur.status==='locked')fail('Ujian terkunci. Panggil guru untuk membuka.',423);cur=await finalize(cur,qs,'Dikumpulkan siswa')}
  return reply({success:true,state:await attemptState(cur,exam)});
 }
 if(action==='s_violation'){
  if(att.status!=='in_progress')return reply({success:true,state:await attemptState(att,exam)});
  const kind=text(b.kind).replace(/[^a-z_]/g,'').slice(0,40)||'keluar_halaman';
  const v=await rows(db.rpc('online_exam_record_violation',{p_attempt:att.id,p_kind:kind,p_detail:text(b.detail).slice(0,300)}));
  let cur=await rows(db.from('online_exam_attempts').select('*').eq('id',att.id).single());
  if(v?.[0]?.out_reached&&exam.violation_action==='submit')cur=await finalize(cur,qs,'Batas pelanggaran tercapai');
  return reply({success:true,state:await attemptState(cur,exam)});
 }
 return reply({success:false,error:'Aksi tidak dikenal.'},400);
}

export async function handleOnlineExam(req:Request){
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return reply({success:false,error:'method_not_allowed'},405);
 try{const b=await req.json().catch(()=>({}));return text(b.action).startsWith('s_')?await student(b):await teacher(req,b)}
 catch(e){const msg=text((e as any)?.message);if(msg.startsWith('VALIDATION:'))return reply({success:false,error:msg.slice(11)},(e as any).status||400);console.error('online-exam',e);return reply({success:false,error:'Terjadi gangguan server. Coba lagi sebentar.'},500)}
}
