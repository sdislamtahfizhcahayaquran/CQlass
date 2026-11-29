import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

/* Nilai Rapor Ekskul untuk Kabid Kegiatan / Pimpinan / Admin (baca saja).
   - Mengikuti periode: academic_year_id + semester_no (default periode aktif).
   - assessment_period: "PTS" (default) atau "SEMESTER" (= ASAS / Akhir Semester).
   - Sesi absensi dihitung hanya di dalam rentang tanggal semester yang dipilih;
     PTS = pertemuan 1..target PTS, ASAS = pertemuan berikutnya sebanyak target semester
     (sama dengan portal pelatih extracurricular-public). */
const url=Deno.env.get("SUPABASE_URL")!;
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")!;
const sb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, apikey, authorization, x-session-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate"};
const reply=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:H});
const txt=(v:any)=>String(v??"").trim();
const low=(v:any)=>txt(v).toLowerCase();
const validGrade=(v:any)=>["A","B","C","D"].includes(txt(v).toUpperCase())?txt(v).toUpperCase():"";
const schoolGrade=(pct:number|null)=>pct===null?"-":pct>=85?"A":pct>=70?"B":pct>=50?"C":"D";
const assessmentPeriod=(v:any)=>{const p=txt(v).toUpperCase();if(!p||p==="PTS")return "PTS";if(["SEMESTER","ASAS","PAS","AKHIR SEMESTER"].includes(p))return "SEMESTER";return ""};
async function hash(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function auth(req:Request){const raw=txt(req.headers.get("x-session-token"));if(!raw)return null;const {data:s}=await sb.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash",await hash(raw)).maybeSingle();if(!s||s.revoked_at||!s.expires_at||new Date(s.expires_at).getTime()<=Date.now())return null;const {data:a}=await sb.from("user_accounts").select("id,teacher_id,username,status").eq("id",s.user_account_id).maybeSingle();if(!a)return null;const roles:string[]=[];const {data:ar}=await sb.from("user_account_roles").select("role_code,role,is_active").eq("user_account_id",a.id).eq("is_active",true);for(const r of ar||[])roles.push(low(r.role_code||r.role));if(a.teacher_id){const {data:tr}=await sb.from("user_roles").select("role_code,is_active").eq("teacher_id",a.teacher_id).eq("is_active",true);for(const r of tr||[])roles.push(low(r.role_code));}if(low(a.username)==="admin")roles.push("admin");return{...a,roles:[...new Set(roles)]}}
const canView=(a:any)=>a?.roles?.some((r:string)=>["kabid_kegiatan","kegiatan","pimpinan","admin"].includes(r));

/* ---------- Periode (sama di semua fungsi Kegiatan) ---------- */
function addDays(d:string,n:number){const x=new Date(d+"T00:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
async function periodCatalog(){
  const [yq,sq]=await Promise.all([sb.from("academic_years").select("id,name,start_date,end_date,is_active"),sb.from("semesters").select("academic_year_id,semester_no,start_date,end_date,is_active")]);
  if(yq.error)throw yq.error;if(sq.error)throw sq.error;
  const years=new Map((yq.data||[]).map((y:any)=>[y.id,y]));
  const list:any[]=(sq.data||[]).filter((s:any)=>years.has(s.academic_year_id)&&[1,2].includes(Number(s.semester_no))).map((s:any)=>{const y:any=years.get(s.academic_year_id),no=Number(s.semester_no);return{academic_year_id:y.id,academic_year:txt(y.name),semester_no:no,start_date:s.start_date||(no===1?y.start_date:null)||null,end_date:s.end_date||(no===2?y.end_date:null)||null,is_active:!!(y.is_active&&s.is_active)}});
  list.sort((a,b)=>a.academic_year.localeCompare(b.academic_year)||a.semester_no-b.semester_no);
  const actives=list.filter(x=>x.is_active),active=actives.length===1?actives[0]:null,ai=active?list.indexOf(active):-1;
  list.forEach((p,i)=>{const next=list[i+1];p.from=i===0?null:p.start_date;p.to=next?.start_date?addDays(next.start_date,-1):null;p.status=p.is_active?"active":ai>=0&&i<ai?"archive":"upcoming"});
  return{list,active};
}
async function resolvePeriod(b:any){
  const c=await periodCatalog();if(!c.active)throw Error("active_semester_not_found");
  const yid=txt(b?.academic_year_id),no=Number(b?.semester_no||0);let p=c.active;
  if(yid||no){p=c.list.find(x=>x.academic_year_id===(yid||c.active.academic_year_id)&&x.semester_no===(no||c.active.semester_no));if(!p)throw Error("period_not_found")}
  return{...p,options:c.list.map((x:any)=>({academic_year_id:x.academic_year_id,academic_year:x.academic_year,semester_no:x.semester_no,start_date:x.start_date,end_date:x.end_date,status:x.status,is_active:x.is_active}))};
}
const periodInfo=(p:any)=>({academic_year_id:p.academic_year_id,academic_year:p.academic_year,semester_no:p.semester_no,start_date:p.start_date,end_date:p.end_date,status:p.status,is_active:p.is_active,session_from:p.from,session_to:p.to});
function sessionsInPeriod(q:any,p:any){if(p.from)q=q.gte("session_date",p.from);if(p.to)q=q.lte("session_date",p.to);return q}

async function fetchInBatches(table:string,select:string,column:string,ids:string[],batch=70){const out:any[]=[];const uniq=[...new Set(ids.filter(Boolean))];for(let i=0;i<uniq.length;i+=batch){const {data,error}=await sb.from(table).select(select).in(column,uniq.slice(i,i+batch));if(error)throw error;out.push(...(data||[]));}return out}
function fallbackTarget(ex:any){const n=low(ex?.name),z=low(`${ex?.name||''} ${ex?.code||''}`);if(n==='cinema')return 7;if(n==='karate')return 6;if(z.includes('tahfizh after school')||z.includes('tahfiz after school')||(` ${z} `).includes(' taz '))return 12;return 8}
function internalState(attendanceComplete:boolean,g1:string,g2:string,g3:string,attendanceRecorded:number,target:number,sessionCount:number){
  const missing:string[]=[];
  if(!attendanceComplete)missing.push(`Absensi ${attendanceRecorded}/${target}${sessionCount<target?` (sesi ${sessionCount}/${target})`:''}`);
  if(!g2)missing.push('Kemampuan');
  if(!g3)missing.push('Prestasi');
  const manualCount=(g2?1:0)+(g3?1:0),complete=attendanceComplete&&!!g1&&!!g2&&!!g3;
  let state='partial';
  if(complete)state='complete';
  else if(manualCount===0&&!g1)state='not_started';
  else if(manualCount===2&&!attendanceComplete)state='attendance_pending';
  else if(attendanceComplete&&manualCount<2)state='grades_pending';
  return{missing,state,complete,manualCount,detail:complete?'Lengkap':state==='attendance_pending'?`Nilai sudah · absensi ${attendanceRecorded}/${target}`:missing.join(' · ')};
}
function externalState(g1:string,g2:string,g3:string){const missing:string[]=[];if(!g1)missing.push('Kehadiran');if(!g2)missing.push('Kemampuan');if(!g3)missing.push('Prestasi');const count=(g1?1:0)+(g2?1:0)+(g3?1:0),complete=count===3;return{missing,state:complete?'complete':count===0?'not_started':'grades_pending',complete,manualCount:count,detail:complete?'Lengkap':missing.join(' · ')}}

async function enrollments(p:any){
  let q=sb.from("student_enrollments").select("student_id,class_id,is_active").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no);
  if(p.is_active)q=q.eq("is_active",true);
  const {data,error}=await q;if(error)throw error;
  const best=new Map<string,any>();for(const e of data||[]){const o=best.get(e.student_id);if(!o||(!o.is_active&&e.is_active))best.set(e.student_id,e)}
  return [...best.values()];
}

async function build(p:any,mode:string){
  const enr=await enrollments(p);
  const [cQ,xQ,mQ,iaQ,eQ,eaQ,mkQ,caQ,amQ,tQ,sessQ,prQ]=await Promise.all([
    sb.from("classes").select("id,name,code,grade_level").eq("academic_year_id",p.academic_year_id),
    sb.from("extracurriculars").select("id,name,code,is_active").order("name"),
    sb.from("extracurricular_members").select("id,student_id,extracurricular_id,status").eq("academic_year_id",p.academic_year_id),
    sb.from("extracurricular_assessments").select("id,student_id,extracurricular_id,semester_no,activity_grade,skill_grade,competition_grade,final_score,final_rating,final_remarks,description,assessment_period,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("assessment_period",mode),
    sb.from("extracurricular_external_students").select("id,student_id,activity_name,institution_name,is_active,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("is_active",true),
    sb.from("extracurricular_external_assessments").select("id,external_student_id,student_id,activity_grade,skill_grade,competition_grade,competition_note,assessment_period,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("assessment_period",mode),
    sb.from("school_activity_matrix_marks").select("class_id,student_id,activity_code,participated").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no),
    sb.from("extracurricular_coach_assignments").select("id,extracurricular_id,class_id,coach_name,assignment_label,is_active,sort_order").eq("is_active",true).order("sort_order"),
    sb.from("extracurricular_assignment_members").select("assignment_id,student_id,is_active").eq("is_active",true),
    sb.from("extracurricular_period_targets").select("extracurricular_id,pts_target_sessions,semester_target_sessions,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no),
    sessionsInPeriod(sb.from("extracurricular_sessions").select("id,assignment_id,extracurricular_id,session_date,created_at"),p).order("session_date",{ascending:true}),
    sb.from("pramuka_assessments").select("student_id,grade").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no)
  ]);
  for(const q of[cQ,xQ,mQ,iaQ,eQ,eaQ,mkQ,caQ,amQ,tQ,sessQ])if(q.error)throw q.error;
  const classes=cQ.data||[],ex=xQ.data||[],members=mQ.data||[],intAssess=iaQ.data||[],external=eQ.data||[],extAssess=eaQ.data||[],marks=mkQ.data||[],coachAssignments=caQ.data||[],assignmentMembers=amQ.data||[];
  const sids=[...new Set(enr.map((x:any)=>x.student_id).filter(Boolean))] as string[];
  const students=await fetchInBatches("students","id,full_name,nis,nisn,status","id",sids,70);
  const sm=new Map(students.map((s:any)=>[s.id,s])),cm=new Map(classes.map((c:any)=>[c.id,c])),em=new Map(enr.map((e:any)=>[e.student_id,e.class_id])),xm=new Map(ex.map((x:any)=>[x.id,x]));
  const targetMap=new Map((tQ.data||[]).map((t:any)=>[t.extracurricular_id,t]));
  const targetFor=(exid:string)=>{const activity:any=xm.get(exid)||{},d=fallbackTarget(activity),t:any=targetMap.get(exid)||{};return{pts:Number(t.pts_target_sessions||d),semester:Number(t.semester_target_sessions||d)}};
  const sliceFor=(ss:any[],t:any)=>mode==="PTS"?ss.slice(0,t.pts):ss.slice(t.pts,t.pts+t.semester);
  const targetOf=(t:any)=>mode==="PTS"?t.pts:t.semester;

  const coachAssignmentMap=new Map(coachAssignments.map((a:any)=>[a.id,a])),coachByStudentActivity=new Map<string,any>();
  for(const link of assignmentMembers){const a:any=coachAssignmentMap.get(link.assignment_id);if(!a)continue;const studentClass=em.get(link.student_id);if(a.class_id&&studentClass&&a.class_id!==studentClass)continue;const k=`${link.student_id}|${a.extracurricular_id}`;if(!coachByStudentActivity.has(k))coachByStudentActivity.set(k,a)}
  const activeMembers=members.filter((m:any)=>["aktif","active"].includes(low(m.status))&&em.has(m.student_id)),internalStudentIds=new Set(activeMembers.map((m:any)=>m.student_id));
  const iaMap=new Map<string,any>();for(const a of intAssess){const k=`${a.student_id}|${a.extracurricular_id}`,old=iaMap.get(k);if(!old||String(a.updated_at||"")>String(old.updated_at||""))iaMap.set(k,a)}
  const eaMap=new Map<string,any>();for(const a of extAssess){const old=eaMap.get(a.external_student_id);if(!old||String(a.updated_at||"")>String(old.updated_at||""))eaMap.set(a.external_student_id,a)}

  const sessionsByAssignment=new Map<string,any[]>();for(const s of sessQ.data||[]){if(!sessionsByAssignment.has(s.assignment_id))sessionsByAssignment.set(s.assignment_id,[]);sessionsByAssignment.get(s.assignment_id)!.push(s)}
  const periodSessionIds=[...new Set([...sessionsByAssignment.entries()].flatMap(([aid,ss])=>{const a:any=coachAssignmentMap.get(aid)||{};return sliceFor(ss,targetFor(a.extracurricular_id||'')).map((s:any)=>s.id)}))];
  const attendanceDetails=periodSessionIds.length?await fetchInBatches("extracurricular_session_students","session_id,student_id,attendance_status","session_id",periodSessionIds,70):[];
  const attendanceMap=new Map<string,any>();for(const d of attendanceDetails)attendanceMap.set(`${d.session_id}|${d.student_id}`,d);

  const classUsed=new Map<string,Set<string>>(),studentMarks=new Map<string,Set<string>>();for(const m of marks){if(!m.participated)continue;if(!classUsed.has(m.class_id))classUsed.set(m.class_id,new Set());classUsed.get(m.class_id)!.add(txt(m.activity_code));const k=`${m.class_id}|${m.student_id}`;if(!studentMarks.has(k))studentMarks.set(k,new Set());studentMarks.get(k)!.add(txt(m.activity_code))}
  const schoolActivity=(classId:string,studentId:string)=>{const used=classUsed.get(classId)||new Set<string>(),got=studentMarks.get(`${classId}|${studentId}`)||new Set<string>();if(!used.size)return{grade:"-",percentage:null,checked:0,total:0};let checked=0;for(const code of used)if(got.has(code))checked++;const pct=Math.round(checked/used.size*100);return{grade:schoolGrade(pct),percentage:pct,checked,total:used.size}};

  const rows:any[]=[];
  for(const m of activeMembers){
    const st:any=sm.get(m.student_id)||{},classId:any=em.get(m.student_id),cl:any=cm.get(classId)||{},activity:any=xm.get(m.extracurricular_id)||{},a:any=iaMap.get(`${m.student_id}|${m.extracurricular_id}`)||{},sa=schoolActivity(classId,m.student_id),coach:any=coachByStudentActivity.get(`${m.student_id}|${m.extracurricular_id}`)||{},t=targetFor(m.extracurricular_id),target=targetOf(t);
    const sessions=sliceFor(sessionsByAssignment.get(coach.id)||[],t);let attendanceRecorded=0,hadir=0,izin=0,sakit=0,alpa=0;
    for(const s of sessions){const d=attendanceMap.get(`${s.id}|${m.student_id}`);if(!d)continue;attendanceRecorded++;const z=txt(d.attendance_status).toUpperCase();if(z==='HADIR')hadir++;else if(z==='IZIN')izin++;else if(z==='SAKIT')sakit++;else if(z==='ALFA'||z==='ALPA')alpa++}
    const attendanceComplete=sessions.length>=target&&attendanceRecorded>=target,g1=attendanceComplete?validGrade(a.activity_grade):'',g2=validGrade(a.skill_grade),g3=validGrade(a.competition_grade),state=internalState(attendanceComplete,g1,g2,g3,attendanceRecorded,target,sessions.length);
    rows.push({source:"internal",student_id:m.student_id,student_name:st.full_name||"-",nis:st.nis||"",nisn:st.nisn||"",class_id:classId,class_name:cl.name||cl.code||"-",grade_level:Number(cl.grade_level)||null,activity_id:m.extracurricular_id,activity_name:activity.name||activity.code||"Ekskul",coach_name:txt(coach.coach_name)||"Pelatih belum ditentukan",group_label:txt(coach.assignment_label),coach_assignment_id:coach.id||null,activity_grade:g1||"-",skill_grade:g2||"-",competition_grade:g3||"-",school_activity_grade:sa.grade,school_activity_percentage:sa.percentage,final_score:a.final_score??null,final_rating:txt(a.final_rating),remarks:txt(a.final_remarks||a.description),competition_note:"",assessment_id:a.id||null,assessment_status:state.complete?"complete":"pending",input_state:state.state,status_detail:state.detail,missing_components:state.missing,manual_grades_entered:state.manualCount,attendance_target:target,attendance_sessions_recorded:sessions.length,attendance_records_recorded:attendanceRecorded,attendance_complete:attendanceComplete,attendance_hadir:hadir,attendance_izin:izin,attendance_sakit:sakit,attendance_alpa:alpa,updated_at:a.updated_at||null});
  }
  for(const e of external){
    if(!em.has(e.student_id)||internalStudentIds.has(e.student_id))continue;const st:any=sm.get(e.student_id)||{},classId:any=em.get(e.student_id),cl:any=cm.get(classId)||{},a:any=eaMap.get(e.id)||{},sa=schoolActivity(classId,e.student_id),g1=validGrade(a.activity_grade),g2=validGrade(a.skill_grade),g3=validGrade(a.competition_grade),state=externalState(g1,g2,g3);
    rows.push({source:"external",external_student_id:e.id,student_id:e.student_id,student_name:st.full_name||"-",nis:st.nis||"",nisn:st.nisn||"",class_id:classId,class_name:cl.name||cl.code||"-",grade_level:Number(cl.grade_level)||null,activity_id:e.id,activity_name:e.activity_name||"Ekskul Eksternal",institution_name:e.institution_name||"",coach_name:"Pelatih eksternal",group_label:"",coach_assignment_id:null,activity_grade:g1||"-",skill_grade:g2||"-",competition_grade:g3||"-",school_activity_grade:sa.grade,school_activity_percentage:sa.percentage,final_score:null,final_rating:"",remarks:"",competition_note:txt(a.competition_note),assessment_id:a.id||null,assessment_status:state.complete?"complete":"pending",input_state:state.state,status_detail:state.detail,missing_components:state.missing,manual_grades_entered:state.manualCount,attendance_target:null,attendance_sessions_recorded:null,attendance_records_recorded:null,attendance_complete:!!g1,updated_at:a.updated_at||null});
  }
  rows.sort((a,b)=>a.class_name.localeCompare(b.class_name,"id",{numeric:true})||a.coach_name.localeCompare(b.coach_name,"id")||a.activity_name.localeCompare(b.activity_name,"id")||a.student_name.localeCompare(b.student_name,"id"));
  const classesOut=[...new Map(rows.map(r=>[r.class_id,{id:r.class_id,name:r.class_name,grade_level:r.grade_level}])).values()].sort((a:any,b:any)=>a.name.localeCompare(b.name,"id",{numeric:true}));
  const activities={internal:[...new Map(rows.filter(r=>r.source==="internal").map(r=>[r.activity_id,{id:r.activity_id,name:r.activity_name}])).values()].sort((a:any,b:any)=>a.name.localeCompare(b.name,"id")),external:[...new Map(rows.filter(r=>r.source==="external").map(r=>[r.activity_name.toLowerCase(),{id:r.activity_name,name:r.activity_name}])).values()].sort((a:any,b:any)=>a.name.localeCompare(b.name,"id"))};
  const coaches=[...new Set(rows.map(r=>r.coach_name).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),"id"));
  const pending=rows.filter(r=>r.assessment_status==='pending');
  // Nilai Pramuka (diisi Pembina Pramuka) per kelas — hanya untuk pemantauan kelengkapan.
  let pramuka:any=null;
  if(!prQ.error){const filled=new Set((prQ.data||[]).filter((x:any)=>validGrade(x.grade)).map((x:any)=>x.student_id));const per=new Map<string,any>();for(const e of enr){const c:any=cm.get(e.class_id)||{};const k=e.class_id;if(!per.has(k))per.set(k,{class_id:k,class_name:c.name||c.code||"-",total:0,filled:0});const r=per.get(k);r.total++;if(filled.has(e.student_id))r.filled++}const classesP=[...per.values()].sort((a:any,b:any)=>a.class_name.localeCompare(b.class_name,"id",{numeric:true}));pramuka={total:classesP.reduce((n,x)=>n+x.total,0),filled:classesP.reduce((n,x)=>n+x.filled,0),classes:classesP}}
  return{academic_year:p.academic_year,semester_no:p.semester_no,assessment_period:mode,assessment_period_label:mode==="PTS"?"PTS":"ASAS",period:periodInfo(p),period_options:p.options,generated_at:new Date().toISOString(),rows,classes:classesOut,activities,coaches,pramuka,summary:{records:rows.length,internal:rows.filter(r=>r.source==="internal").length,external:rows.filter(r=>r.source==="external").length,complete:rows.filter(r=>r.assessment_status==="complete").length,pending:pending.length,attendance_pending:pending.filter(r=>r.input_state==='attendance_pending').length,grades_pending:pending.filter(r=>r.input_state==='grades_pending'||r.input_state==='partial').length,not_started:pending.filter(r=>r.input_state==='not_started').length}};
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:H});
  if(req.method!=="POST")return reply({success:false,error:"method_not_allowed"},405);
  try{
    const a=await auth(req);if(!a)return reply({success:false,error:"session_invalid"},401);if(!canView(a))return reply({success:false,error:"forbidden"},403);
    const b=await req.json().catch(()=>({}));const action=low(b.action||"list");
    if(action!=="list"&&action!=="bootstrap")return reply({success:false,error:"unknown_action"},400);
    const mode=assessmentPeriod(b.assessment_period);if(!mode)return reply({success:false,error:"invalid_assessment_period"},400);
    let p:any;try{p=await resolvePeriod(b)}catch(e){const m=txt((e as any)?.message);if(m==="period_not_found")return reply({success:false,error:m},404);throw e}
    return reply({success:true,...await build(p,mode)});
  }catch(e){console.error(e);return reply({success:false,error:txt((e as any)?.message)||"internal_error"},500)}
});
