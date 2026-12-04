import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { handleInvoice, INVOICE_ACTIONS } from "./invoice.ts";

const url=Deno.env.get("SUPABASE_URL")!;
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")!;
const sb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, apikey, authorization, x-session-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate"};
const reply=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:H});
const txt=(v:any)=>String(v??"").trim();
const low=(v:any)=>txt(v).toLowerCase();
const validGrade=(v:any)=>["A","B","C","D"].includes(txt(v).toUpperCase())?txt(v).toUpperCase():"";
const schoolGrade=(pct:number|null)=>pct===null?"-":pct>=85?"A":pct>=70?"B":pct>=50?"C":"D";
// Periode nilai: PTS atau SAS (disimpan sebagai "SEMESTER", sama dengan portal pelatih & rapor IKM).
const periodCode=(v:any)=>["SAS","SEMESTER","PAS"].includes(txt(v).toUpperCase())?"SEMESTER":"PTS";
const periodLabel=(c:string)=>c==="SEMESTER"?"SAS":"PTS";
async function hash(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function auth(req:Request){const raw=txt(req.headers.get("x-session-token"));if(!raw)return null;const {data:s}=await sb.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash",await hash(raw)).maybeSingle();if(!s||s.revoked_at||!s.expires_at||new Date(s.expires_at).getTime()<=Date.now())return null;const {data:a}=await sb.from("user_accounts").select("id,teacher_id,username,status").eq("id",s.user_account_id).maybeSingle();if(!a)return null;const roles:string[]=[];const {data:ar}=await sb.from("user_account_roles").select("role_code,role,is_active").eq("user_account_id",a.id).eq("is_active",true);for(const r of ar||[])roles.push(low(r.role_code||r.role));if(a.teacher_id){const {data:tr}=await sb.from("user_roles").select("role_code,is_active").eq("teacher_id",a.teacher_id).eq("is_active",true);for(const r of tr||[])roles.push(low(r.role_code));}if(low(a.username)==="admin")roles.push("admin");return{...a,roles:[...new Set(roles)]}}
const canView=(a:any)=>a?.roles?.some((r:string)=>["kabid_kegiatan","kegiatan","pimpinan","admin"].includes(r));
const canEdit=(a:any)=>a?.roles?.some((r:string)=>["kabid_kegiatan","kegiatan","admin"].includes(r));
async function period(){const {data:y}=await sb.from("academic_years").select("id,name").eq("is_active",true).order("created_at",{ascending:false}).limit(1).maybeSingle();if(!y)throw Error("academic_year_missing");const {data:s}=await sb.from("semesters").select("semester_no").eq("academic_year_id",y.id).eq("is_active",true).limit(1).maybeSingle();return{academic_year_id:y.id,academic_year:y.name,semester_no:Number(s?.semester_no||1)}}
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

// ---- Batas waktu pengisian (tabel extracurricular_input_deadlines + extracurricular_deadline_exceptions) ----
async function deadlineInfo(p:any){
  const [dq,xq]=await Promise.all([
    sb.from("extracurricular_input_deadlines").select("assessment_period,opens_at,closes_at,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no),
    sb.from("extracurricular_deadline_exceptions").select("id,assessment_period,scope,assignment_id,until_at,reason,created_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).is("revoked_at",null).gt("until_at",new Date().toISOString()).order("until_at",{ascending:false})
  ]);
  if(dq.error)throw dq.error;if(xq.error)throw xq.error;
  const deadlines:any={PTS:null,SAS:null};for(const d of dq.data||[])deadlines[periodLabel(d.assessment_period)]={opens_at:d.opens_at,closes_at:d.closes_at,updated_at:d.updated_at};
  return{deadlines,exceptions:(xq.data||[]).map((x:any)=>({...x,period:periodLabel(x.assessment_period)}))};
}
// Sama dengan fungsi SQL ekskul_input_status_v1, dihitung di sini supaya tidak memanggil RPC per pelatih.
function accessFor(info:any,label:string,assignmentId:string|null){
  const d=info.deadlines[label],now=Date.now();
  if(!d||(!d.opens_at&&!d.closes_at))return{allowed:true,reason:"no_deadline"};
  if(d.opens_at&&now<Date.parse(d.opens_at))return{allowed:false,reason:"not_started",opens_at:d.opens_at,closes_at:d.closes_at};
  if(!d.closes_at||now<Date.parse(d.closes_at))return{allowed:true,reason:"open",opens_at:d.opens_at,closes_at:d.closes_at};
  const ex=info.exceptions.find((x:any)=>x.period===label&&(assignmentId?(x.scope==="assignment"&&x.assignment_id===assignmentId):x.scope==="external"));
  if(ex)return{allowed:true,reason:"exception",opens_at:d.opens_at,closes_at:d.closes_at,exception_until:ex.until_at,exception_id:ex.id};
  return{allowed:false,reason:"deadline_passed",opens_at:d.opens_at,closes_at:d.closes_at};
}
const isoOrNull=(v:any)=>{const s=txt(v);if(!s)return null;const t=Date.parse(s);if(!Number.isFinite(t))throw Error("invalid_datetime");return new Date(t).toISOString()};
async function saveDeadline(a:any,p:any,b:any){
  const code=periodCode(b.assessment_period),opens=isoOrNull(b.opens_at),closes=isoOrNull(b.closes_at);
  if(opens&&closes&&Date.parse(opens)>=Date.parse(closes))return reply({success:false,error:"Tanggal tutup harus setelah tanggal buka."},400);
  const {error}=await sb.from("extracurricular_input_deadlines").upsert({academic_year_id:p.academic_year_id,semester_no:p.semester_no,assessment_period:code,opens_at:opens,closes_at:closes,updated_by:a.id,updated_at:new Date().toISOString()},{onConflict:"academic_year_id,semester_no,assessment_period"});
  if(error)throw error;
  return reply({success:true,...await deadlineInfo(p)});
}
async function grantException(a:any,p:any,b:any){
  const code=periodCode(b.assessment_period),until=isoOrNull(b.until_at),aid=txt(b.assignment_id);
  if(!until||Date.parse(until)<=Date.now())return reply({success:false,error:"Isi batas akhir perpanjangan (harus setelah sekarang)."},400);
  const scope=aid?"assignment":"external";
  if(aid){const {data,error}=await sb.from("extracurricular_coach_assignments").select("id").eq("id",aid).maybeSingle();if(error)throw error;if(!data)return reply({success:false,error:"Pelatih/kelompok tidak ditemukan."},404)}
  const {error}=await sb.from("extracurricular_deadline_exceptions").insert({academic_year_id:p.academic_year_id,semester_no:p.semester_no,assessment_period:code,scope,assignment_id:aid||null,until_at:until,reason:txt(b.reason).slice(0,300)||null,created_by:a.id});
  if(error)throw error;
  return reply({success:true,...await deadlineInfo(p)});
}
async function revokeException(_a:any,p:any,b:any){
  const id=txt(b.id);if(!id)return reply({success:false,error:"exception_required"},400);
  const {error}=await sb.from("extracurricular_deadline_exceptions").update({revoked_at:new Date().toISOString()}).eq("id",id).eq("academic_year_id",p.academic_year_id);
  if(error)throw error;
  return reply({success:true,...await deadlineInfo(p)});
}

async function build(code:string){
  const p=await period();
  const [enQ,cQ,xQ,mQ,iaQ,eQ,eaQ,mkQ,caQ,amQ,tQ,sessQ]=await Promise.all([
    sb.from("student_enrollments").select("student_id,class_id").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("is_active",true),
    sb.from("classes").select("id,name,code,grade_level").eq("academic_year_id",p.academic_year_id).eq("is_active",true),
    sb.from("extracurriculars").select("id,name,code,is_active").eq("is_active",true).order("name"),
    sb.from("extracurricular_members").select("id,student_id,extracurricular_id,status").eq("academic_year_id",p.academic_year_id),
    sb.from("extracurricular_assessments").select("id,student_id,extracurricular_id,semester_no,activity_grade,skill_grade,competition_grade,final_score,final_rating,final_remarks,description,assessment_period,updated_at").eq("academic_year_id",p.academic_year_id).eq("assessment_period",code),
    sb.from("extracurricular_external_students").select("id,student_id,activity_name,institution_name,is_active,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("is_active",true),
    sb.from("extracurricular_external_assessments").select("id,external_student_id,student_id,activity_grade,skill_grade,competition_grade,competition_note,assessment_period,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("assessment_period",code),
    sb.from("school_activity_matrix_marks").select("class_id,student_id,activity_code,participated").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no),
    sb.from("extracurricular_coach_assignments").select("id,extracurricular_id,class_id,coach_name,assignment_label,is_active,sort_order").eq("is_active",true).order("sort_order"),
    sb.from("extracurricular_assignment_members").select("assignment_id,student_id,is_active").eq("is_active",true),
    sb.from("extracurricular_period_targets").select("extracurricular_id,pts_target_sessions,semester_target_sessions,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no),
    sb.from("extracurricular_sessions").select("id,assignment_id,extracurricular_id,session_date,created_at").order("session_date",{ascending:true})
  ]);
  for(const q of[enQ,cQ,xQ,mQ,iaQ,eQ,eaQ,mkQ,caQ,amQ,tQ,sessQ])if(q.error)throw q.error;
  const enr=enQ.data||[],classes=cQ.data||[],ex=xQ.data||[],members=mQ.data||[],intAssess=iaQ.data||[],external=eQ.data||[],extAssess=eaQ.data||[],marks=mkQ.data||[],coachAssignments=caQ.data||[],assignmentMembers=amQ.data||[];
  const sids=[...new Set(enr.map((x:any)=>x.student_id).filter(Boolean))] as string[];
  const students=await fetchInBatches("students","id,full_name,nis,nisn,status","id",sids,70);
  const sm=new Map(students.map((s:any)=>[s.id,s])),cm=new Map(classes.map((c:any)=>[c.id,c])),em=new Map(enr.map((e:any)=>[e.student_id,e.class_id])),xm=new Map(ex.map((x:any)=>[x.id,x]));
  const targetMap=new Map((tQ.data||[]).map((t:any)=>[t.extracurricular_id,t]));
  const targetFor=(exid:string)=>{const activity:any=xm.get(exid)||{},d=fallbackTarget(activity),t:any=targetMap.get(exid)||{};return{pts:Number(t.pts_target_sessions||d),semester:Number(t.semester_target_sessions||d)}};
  // Pertemuan yang dihitung: PTS = pertemuan 1..target PTS; SAS = pertemuan setelahnya sebanyak target semester (sama dengan portal pelatih).
  const windowFor=(exid:string)=>{const t=targetFor(exid);return code==="PTS"?{start:0,target:t.pts}:{start:t.pts,target:t.semester}};

  const coachAssignmentMap=new Map(coachAssignments.map((a:any)=>[a.id,a])),coachByStudentActivity=new Map<string,any>();
  for(const link of assignmentMembers){const a=coachAssignmentMap.get(link.assignment_id);if(!a)continue;const studentClass=em.get(link.student_id);if(a.class_id&&studentClass&&a.class_id!==studentClass)continue;const k=`${link.student_id}|${a.extracurricular_id}`;if(!coachByStudentActivity.has(k))coachByStudentActivity.set(k,a)}
  const activeMembers=members.filter((m:any)=>["aktif","active"].includes(low(m.status))&&em.has(m.student_id)),internalStudentIds=new Set(activeMembers.map((m:any)=>m.student_id));
  const iaMap=new Map<string,any>();for(const a of intAssess){if(a.semester_no!==null&&Number(a.semester_no)!==p.semester_no)continue;const k=`${a.student_id}|${a.extracurricular_id}`,old=iaMap.get(k);if(!old||String(a.updated_at||"")>String(old.updated_at||""))iaMap.set(k,a)}
  const eaMap=new Map<string,any>();for(const a of extAssess){const old=eaMap.get(a.external_student_id);if(!old||String(a.updated_at||"")>String(old.updated_at||""))eaMap.set(a.external_student_id,a)}

  const sessionsByAssignment=new Map<string,any[]>();for(const s of sessQ.data||[]){if(!sessionsByAssignment.has(s.assignment_id))sessionsByAssignment.set(s.assignment_id,[]);sessionsByAssignment.get(s.assignment_id)!.push(s)}
  const periodSessions=(aid:string)=>{const a:any=coachAssignmentMap.get(aid)||{},w=windowFor(a.extracurricular_id||'');return(sessionsByAssignment.get(aid)||[]).slice(w.start,w.start+w.target)};
  const periodSessionIds=[...new Set([...sessionsByAssignment.keys()].flatMap(aid=>periodSessions(aid).map((s:any)=>s.id)))];
  const attendanceDetails:any[]=[];
  if(periodSessionIds.length){for(let i=0;i<periodSessionIds.length;i+=70){const {data,error}=await sb.from("extracurricular_session_students").select("session_id,student_id,attendance_status").in("session_id",periodSessionIds.slice(i,i+70));if(error)throw error;attendanceDetails.push(...(data||[]))}}
  const attendanceMap=new Map<string,any>();for(const d of attendanceDetails)attendanceMap.set(`${d.session_id}|${d.student_id}`,d);

  const classUsed=new Map<string,Set<string>>(),studentMarks=new Map<string,Set<string>>();for(const m of marks){if(!m.participated)continue;if(!classUsed.has(m.class_id))classUsed.set(m.class_id,new Set());classUsed.get(m.class_id)!.add(txt(m.activity_code));const k=`${m.class_id}|${m.student_id}`;if(!studentMarks.has(k))studentMarks.set(k,new Set());studentMarks.get(k)!.add(txt(m.activity_code))}
  const schoolActivity=(classId:string,studentId:string)=>{const used=classUsed.get(classId)||new Set<string>(),got=studentMarks.get(`${classId}|${studentId}`)||new Set<string>();if(!used.size)return{grade:"-",percentage:null,checked:0,total:0};let checked=0;for(const c of used)if(got.has(c))checked++;const pct=Math.round(checked/used.size*100);return{grade:schoolGrade(pct),percentage:pct,checked,total:used.size}};

  const rows:any[]=[];
  for(const m of activeMembers){
    const st:any=sm.get(m.student_id)||{},classId:any=em.get(m.student_id),cl:any=cm.get(classId)||{},activity:any=xm.get(m.extracurricular_id)||{},a:any=iaMap.get(`${m.student_id}|${m.extracurricular_id}`)||{},sa=schoolActivity(classId,m.student_id),coach:any=coachByStudentActivity.get(`${m.student_id}|${m.extracurricular_id}`)||{},target=windowFor(m.extracurricular_id).target;
    const sessions=coach.id?periodSessions(coach.id):[];let attendanceRecorded=0,hadir=0,izin=0,sakit=0,alpa=0;
    for(const s of sessions){const d=attendanceMap.get(`${s.id}|${m.student_id}`);if(!d)continue;attendanceRecorded++;const z=txt(d.attendance_status).toUpperCase();if(z==='HADIR')hadir++;else if(z==='IZIN')izin++;else if(z==='SAKIT')sakit++;else if(z==='ALFA'||z==='ALPA')alpa++}
    const attendanceComplete=sessions.length>=target&&attendanceRecorded>=target,g1=attendanceComplete?validGrade(a.activity_grade):'',g2=validGrade(a.skill_grade),g3=validGrade(a.competition_grade),state=internalState(attendanceComplete,g1,g2,g3,attendanceRecorded,target,sessions.length);
    rows.push({source:"internal",student_id:m.student_id,student_name:st.full_name||"-",nis:st.nis||"",nisn:st.nisn||"",class_id:classId,class_name:cl.name||cl.code||"-",grade_level:Number(cl.grade_level)||null,activity_id:m.extracurricular_id,activity_name:activity.name||activity.code||"Ekskul",coach_name:txt(coach.coach_name)||"Pelatih belum ditentukan",group_label:txt(coach.assignment_label),coach_assignment_id:coach.id||null,activity_grade:g1||"-",skill_grade:g2||"-",competition_grade:g3||"-",school_activity_grade:sa.grade,school_activity_percentage:sa.percentage,final_score:a.final_score??null,final_rating:txt(a.final_rating),remarks:txt(a.final_remarks||a.description),competition_note:"",assessment_id:a.id||null,assessment_status:state.complete?"complete":"pending",input_state:state.state,status_detail:state.detail,missing_components:state.missing,manual_grades_entered:state.manualCount,attendance_target:target,attendance_sessions_recorded:sessions.length,attendance_records_recorded:attendanceRecorded,attendance_complete:attendanceComplete,attendance_hadir:hadir,attendance_izin:izin,attendance_sakit:sakit,attendance_alpa:alpa,updated_at:a.updated_at||null});
  }
  for(const e of external){
    if(!em.has(e.student_id)||internalStudentIds.has(e.student_id))continue;const st:any=sm.get(e.student_id)||{},classId:any=em.get(e.student_id),cl:any=cm.get(classId)||{},a:any=eaMap.get(e.id)||{},sa=schoolActivity(classId,e.student_id),g1=validGrade(a.activity_grade),g2=validGrade(a.skill_grade),g3=validGrade(a.competition_grade),state=externalState(g1,g2,g3);
    rows.push({source:"external",student_id:e.student_id,student_name:st.full_name||"-",nis:st.nis||"",nisn:st.nisn||"",class_id:classId,class_name:cl.name||cl.code||"-",grade_level:Number(cl.grade_level)||null,activity_id:e.id,activity_name:e.activity_name||"Ekskul Eksternal",institution_name:e.institution_name||"",coach_name:"Pelatih eksternal",group_label:"",coach_assignment_id:null,activity_grade:g1||"-",skill_grade:g2||"-",competition_grade:g3||"-",school_activity_grade:sa.grade,school_activity_percentage:sa.percentage,final_score:null,final_rating:"",remarks:"",competition_note:txt(a.competition_note),assessment_id:a.id||null,assessment_status:state.complete?"complete":"pending",input_state:state.state,status_detail:state.detail,missing_components:state.missing,manual_grades_entered:state.manualCount,attendance_target:null,attendance_sessions_recorded:null,attendance_records_recorded:null,attendance_complete:!!g1,updated_at:a.updated_at||null});
  }
  rows.sort((a,b)=>a.class_name.localeCompare(b.class_name,"id",{numeric:true})||a.coach_name.localeCompare(b.coach_name,"id")||a.activity_name.localeCompare(b.activity_name,"id")||a.student_name.localeCompare(b.student_name,"id"));
  const classesOut=[...new Map(rows.map(r=>[r.class_id,{id:r.class_id,name:r.class_name,grade_level:r.grade_level}])).values()].sort((a:any,b:any)=>a.name.localeCompare(b.name,"id",{numeric:true}));
  const activities={internal:[...new Map(rows.filter(r=>r.source==="internal").map(r=>[r.activity_id,{id:r.activity_id,name:r.activity_name}])).values()].sort((a:any,b:any)=>a.name.localeCompare(b.name,"id")),external:[...new Map(rows.filter(r=>r.source==="external").map(r=>[r.activity_name.toLowerCase(),{id:r.activity_name,name:r.activity_name}])).values()].sort((a:any,b:any)=>a.name.localeCompare(b.name,"id"))};
  const coaches=[...new Set(rows.map(r=>r.coach_name).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),"id"));
  const pending=rows.filter(r=>r.assessment_status==='pending');

  // Progres per pelatih/kelompok (internal) + satu baris portal eksternal, dengan status batas waktu masing-masing.
  const info=await deadlineInfo(p),label=periodLabel(code);
  const groups=new Map<string,any>();
  for(const r of rows){
    const k=r.source==="external"?"external":(r.coach_assignment_id||"no-coach|"+r.activity_id);
    if(!groups.has(k)){const a:any=r.coach_assignment_id?coachAssignmentMap.get(r.coach_assignment_id)||{}:{};groups.set(k,{key:k,source:r.source,assignment_id:r.coach_assignment_id,coach_name:r.source==="external"?"Portal ekskul eksternal":r.coach_name,activity_name:r.source==="external"?"Ekskul luar sekolah":r.activity_name,group_label:txt(a.assignment_label),total:0,complete:0,not_started:0,attendance_pending:0,grades_pending:0,last_input_at:null})}
    const g=groups.get(k);g.total++;if(r.assessment_status==="complete")g.complete++;else if(r.input_state==="not_started")g.not_started++;else if(r.input_state==="attendance_pending")g.attendance_pending++;else g.grades_pending++;
    if(r.updated_at&&(!g.last_input_at||r.updated_at>g.last_input_at))g.last_input_at=r.updated_at;
  }
  const rank:any={late:0,none:1,partial:2,done:3};
  const progress=[...groups.values()].map((g:any)=>{const access=accessFor(info,label,g.source==="external"?null:g.assignment_id);const missing=g.total-g.complete;const status=missing===0?"done":access.reason==="deadline_passed"?"late":g.not_started===g.total?"none":"partial";return{...g,missing,status,access}}).sort((a:any,b:any)=>rank[a.status]-rank[b.status]||b.missing-a.missing||a.coach_name.localeCompare(b.coach_name,"id"));

  return{academic_year:p.academic_year,semester_no:p.semester_no,assessment_period:label,assessment_period_code:code,generated_at:new Date().toISOString(),rows,classes:classesOut,activities,coaches,progress,deadline:info.deadlines[label],deadlines:info.deadlines,exceptions:info.exceptions,summary:{records:rows.length,internal:rows.filter(r=>r.source==="internal").length,external:rows.filter(r=>r.source==="external").length,complete:rows.filter(r=>r.assessment_status==="complete").length,pending:pending.length,attendance_pending:pending.filter(r=>r.input_state==='attendance_pending').length,grades_pending:pending.filter(r=>r.input_state==='grades_pending'||r.input_state==='partial').length,not_started:pending.filter(r=>r.input_state==='not_started').length}};
}
Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:H});if(req.method!=="POST")return reply({success:false,error:"method_not_allowed"},405);try{
  const a=await auth(req);if(!a)return reply({success:false,error:"session_invalid"},401);if(!canView(a))return reply({success:false,error:"forbidden"},403);
  const b=await req.json().catch(()=>({}));const action=low(b.action||"list");
  if(action==="list"||action==="bootstrap")return reply({success:true,can_edit:canEdit(a),...await build(periodCode(b.assessment_period))});
  const p=await period();
  if(action==="deadlines")return reply({success:true,can_edit:canEdit(a),academic_year:p.academic_year,semester_no:p.semester_no,...await deadlineInfo(p)});
  if(INVOICE_ACTIONS.includes(action)){if(!canEdit(a))return reply({success:false,error:"Hanya Kabid Kegiatan / Admin yang dapat membuat invoice."},403);return await handleInvoice(sb,a,p,action,b)}
  if(!["save_deadline","grant_exception","revoke_exception"].includes(action))return reply({success:false,error:"unknown_action"},400);
  if(!canEdit(a))return reply({success:false,error:"Hanya Kabid Kegiatan / Admin yang dapat mengubah batas waktu."},403);
  if(action==="save_deadline")return await saveDeadline(a,p,b);
  if(action==="grant_exception")return await grantException(a,p,b);
  return await revokeException(a,p,b);
}catch(e){console.error(e);const m=txt((e as any)?.message);return reply({success:false,error:m==="invalid_datetime"?"Format tanggal/jam tidak valid.":m||"internal_error"},m==="invalid_datetime"?400:500)}});
