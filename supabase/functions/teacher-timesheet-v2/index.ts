import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

const CORS={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,x-client-info,apikey,content-type,x-session-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json; charset=utf-8"};
const URL=Deno.env.get("SUPABASE_URL")!;
const T=(v:any)=>String(v??"").trim();
const L=(v:any)=>T(v).toLowerCase();
const J=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...CORS,"Cache-Control":"no-store"}});
function secret(){const p=Deno.env.get("SUPABASE_SECRET_KEYS");if(p){try{const x=JSON.parse(p);if(x?.default)return String(x.default)}catch{}}return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")||""}
const sb=createClient(URL,secret(),{auth:{persistSession:false,autoRefreshToken:false}});
async function hash(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
const mins=(v:any)=>{const s=T(v);if(!/^\d{2}:\d{2}/.test(s))return null;const[h,m]=s.slice(0,5).split(":").map(Number);return h*60+m};
const overlap=(s1:any,e1:any,s2:any,e2:any)=>{const a=mins(s1),b=mins(e1),c=mins(s2),d=mins(e2);return a!==null&&b!==null&&c!==null&&d!==null&&a<d&&c<b};
const jpFromTimes=(a:any,b:any)=>{const x=mins(a),y=mins(b);if(x===null||y===null||y<=x)return 0;return Math.round(((y-x)/25)*2)/2};
const dow=(date:string)=>{const x=new Date(`${date}T12:00:00Z`).getUTCDay();return x===0?7:x};
async function account(req:Request){const tok=T(req.headers.get("x-session-token"));if(!tok)return null;const{data:s}=await sb.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash",await hash(tok)).maybeSingle();if(!s||s.revoked_at||!s.expires_at||Date.parse(s.expires_at)<=Date.now())return null;const{data:a}=await sb.from("user_accounts").select("id,teacher_id,status,username").eq("id",s.user_account_id).maybeSingle();if(!a||["nonaktif","inactive","disabled","blocked"].includes(L(a.status)))return null;const{data:r,error:re}=await sb.from("user_account_roles").select("role_code,role,is_active").eq("user_account_id",a.id).eq("is_active",true);if(re)throw re;const legacy=a.teacher_id?await sb.from("user_roles").select("role_code,is_active").eq("teacher_id",a.teacher_id).eq("is_active",true):{data:[],error:null};if(legacy.error)throw legacy.error;return{...a,roles:[...new Set([...(r||[]),...(legacy.data||[])].map((x:any)=>L(x.role_code||x.role)).filter(Boolean))]}}
async function legacy(req:Request,body:any){const r=await fetch(`${URL}/functions/v1/teacher-timesheet`,{method:"POST",headers:{"Content-Type":"application/json","apikey":req.headers.get("apikey")||"","Authorization":req.headers.get("Authorization")||"","x-session-token":req.headers.get("x-session-token")||""},body:JSON.stringify(body)});const txt=await r.text();let data:any=null;try{data=txt?JSON.parse(txt):null}catch{}return{r,txt,data}}
async function proxy(req:Request,body:any){const x=await legacy(req,body);return new Response(x.txt,{status:x.r.status,headers:{...CORS,"Cache-Control":"no-store"}})}
function monthBounds(month:string){if(!/^\d{4}-\d{2}$/.test(month))return null;const[y,m]=month.split("-").map(Number);return{start:`${month}-01`,end:new Date(Date.UTC(y,m,0)).toISOString().slice(0,10)}}
async function bootstrapWithTahfizhBadal(req:Request,body:any){
  const x=await legacy(req,body);
  if(!x.r.ok||!x.data||x.data.success===false)return new Response(x.txt,{status:x.r.status,headers:{...CORS,"Cache-Control":"no-store"}});
  const data=x.data,teacherId=T(data.teacher?.id),yearId=T(data.context?.academic_year_id),month=T(data.month||body.month),semesterNo=Number(data.context?.semester_no);
  const range=monthBounds(month);
  const mq=await sb.from("non_teaching_activity_master").select("id,code,name,category,counts_as_work,requires_note,sort_order,is_active").eq("is_active",true).order("sort_order").order("name");
  if(!mq.error)data.activity_master=mq.data||[];
  else console.error("timesheet activity master",mq.error);
  if(!teacherId||!yearId||!range)return J(data,x.r.status);
  if(![1,2].includes(semesterNo))throw Error("active_semester_not_found");
  const q=await sb.from("tahfizh_substitution_assignments").select("id,work_date,class_id,substitute_teacher_id,start_time,end_time,reason,status,substitute_name,substitute_type").eq("academic_year_id",yearId).eq("semester_no",semesterNo).eq("substitute_teacher_id",teacherId).eq("status","active").gte("work_date",range.start).lte("work_date",range.end).order("work_date").order("start_time");
  if(q.error){console.error("timesheet tahfizh badal",q.error);return J(data,x.r.status)}
  const rows=q.data||[],classIds=[...new Set(rows.map((r:any)=>T(r.class_id)).filter(Boolean))];
  const cq=classIds.length?await sb.from("classes").select("id,name").in("id",classIds):{data:[],error:null};
  if((cq as any).error)console.error("timesheet tahfizh classes",(cq as any).error);
  const cm=new Map((((cq as any).data)||[]).map((c:any)=>[T(c.id),T(c.name)]));
  const profileQueries=await Promise.all([
    sb.from("tahfizh_teacher_assignments").select("id").eq("teacher_id",teacherId).eq("academic_year_id",yearId).eq("semester_no",semesterNo).eq("is_active",true).limit(1),
    sb.from("partner_tahfizh_halaqah_roster").select("id").eq("partner_teacher_id",teacherId).eq("academic_year_id",yearId).eq("semester_no",semesterNo).eq("is_active",true).limit(1)
  ]);
  for(const result of profileQueries)if(result.error)throw result.error;
  const fridayManual=profileQueries.some(result=>(result.data||[]).length>0);
  const current=(Array.isArray(data.teaching)?data.teaching:[]).filter((row:any)=>!(fridayManual&&[5,6].includes(dow(row.work_date))&&row.source==="jadwal"));
  const existing=new Set(current.map((r:any)=>T(r.id)));
  for(const r of rows){
    const id=`badal-tahfizh:${r.id}`;
    if(existing.has(id))continue;
    current.push({id,work_date:r.work_date,start_time:r.start_time,end_time:r.end_time,subject_id:null,subject_name:"Tahfizh",class_id:r.class_id,class_name:cm.get(T(r.class_id))||"",jp:jpFromTimes(r.start_time,r.end_time),source:"badal",badal_scope:"tahfizh",note:T(r.reason)?`Badal Tahfizh · ${T(r.reason)}`:"Badal Tahfizh",substitution_id:r.id});
  }
  current.sort((a:any,b:any)=>String((a.work_date||"")+(a.start_time||"")).localeCompare(String((b.work_date||"")+(b.start_time||""))));
  data.teaching=current;
  // Saturday self-entry begins 17 Oct 2026; preserve earlier HRD attendance and certificate records.
  if(Array.isArray(data.saturdays))data.saturdays=data.saturdays.filter((s:any)=>T(s.event_date)<"2026-10-17");
  const satRows=Array.isArray(data.saturdays)?data.saturdays:[];
  if(satRows.length){
    const ids=satRows.map((s:any)=>T(s.id)).filter(Boolean);
    const oq=await sb.from("teacher_timesheet_activities").select("id,source,source_ref,start_time,end_time,activity,note").eq("teacher_id",teacherId).in("source_ref",ids).in("source",["saturday_override","saturday_certificate"]);
    const sq=await sb.from("teacher_saturday_schedule").select("id,activity_master_id,saturday_activity_master(id,code,name,requires_certificate)").in("id",ids);
    const bySchedule=new Map<string,any[]>();
    for(const r of oq.data||[]){const k=T(r.source_ref),a=bySchedule.get(k)||[];a.push(r);bySchedule.set(k,a)}
    const sm=new Map((sq.data||[]).map((s:any)=>{const m=Array.isArray(s.saturday_activity_master)?s.saturday_activity_master[0]:s.saturday_activity_master;return[T(s.id),m||null]}));
    const activityIds=(oq.data||[]).map((r:any)=>T(r.id)).filter(Boolean);
    const cq=activityIds.length?await sb.from("teacher_timesheet_activity_certificates").select("id,timesheet_activity_id,file_path,original_name,mime_type,file_size,created_at,updated_at").eq("teacher_id",teacherId).in("timesheet_activity_id",activityIds):{data:[],error:null};
    const cm=new Map((cq.data||[]).map((r:any)=>[T(r.timesheet_activity_id),r]));
    const out:any[]=[];
    for(const s of satRows){
      const sid=T(s.id),acts=bySchedule.get(sid)||[],o=acts.find((x:any)=>x.source==="saturday_override")||acts[0],m=sm.get(sid);
      let certificate:any=null;
      const cr=acts.map((x:any)=>cm.get(T(x.id))).find(Boolean);
      if(cr){
        const su=await sb.storage.from("teacher-certificates").createSignedUrl(T(cr.file_path),21600);
        certificate={...cr,url:su.error?"":T(su.data?.signedUrl)};
      }
      out.push({...s,requires_certificate:!!(m as any)?.requires_certificate,activity_name:(m as any)?.name||s.activity_name||"Kegiatan Sabtu",...(o?{start_time:o.start_time||s.start_time,end_time:o.end_time||s.end_time,activity_name:o.activity||((m as any)?.name||s.activity_name),note:o.note??s.note,override_id:o.id}:{}),certificate,editable:true});
    }
    data.saturdays=out;
  }
  return J(data,x.r.status);
}
async function validateFreeSlot(req:Request,body:any){
  const me=await account(req);if(!me)return null;
  const teacherId=T(body.teacher_id||me.teacher_id),date=T(body.work_date),start=T(body.start_time),end=T(body.end_time);
  if(!teacherId||(!mayTarget(me,teacherId)&&!(me.roles||[]).some((r:string)=>["kegiatan","kabid_kegiatan"].includes(L(r)))))throw Error("forbidden");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||mins(start)===null||mins(end)===null)throw Error("invalid_input");
  const dayNo=dow(date),sm=Number(mins(start)),em=Number(mins(end));
  if(dayNo===7||em<=sm||sm<(dayNo===6?450:420)||em>(dayNo===6?720:960))throw Error("outside_work_hours");
  const{data:teacher}=await sb.from("teachers").select("school_unit_id").eq("id",teacherId).maybeSingle();
  let yq=sb.from("academic_years").select("id,start_date,end_date").eq("is_active",true).limit(1);if(teacher?.school_unit_id)yq=yq.eq("school_unit_id",teacher.school_unit_id);const{data:years}=await yq;const year=years?.[0];if(!year)throw Error("active_academic_year_not_found");if((year.start_date&&date<year.start_date)||(year.end_date&&date>year.end_date))throw Error("date_outside_active_period");
  const{data:sem}=await sb.from("semesters").select("semester_no").eq("academic_year_id",year.id).eq("is_active",true).maybeSingle();const semesterNo=Number(sem?.semester_no),day=dow(date);if(![1,2].includes(semesterNo))throw Error("active_semester_not_found");
  const assignmentResults=await Promise.all([
    sb.from("teacher_subject_assignments").select("class_id").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("teacher_id",teacherId).eq("is_active",true),
    sb.from("report_class_assignments").select("class_id,homeroom_teacher_id,partner_teacher_id").eq("academic_year_id",year.id).eq("semester_no",semesterNo).or(`homeroom_teacher_id.eq.${teacherId},partner_teacher_id.eq.${teacherId}`),
    sb.from("tahfizh_teacher_assignments").select("class_id,team_name").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("teacher_id",teacherId).eq("is_active",true),
    sb.from("partner_tahfizh_halaqah_roster").select("class_id").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("partner_teacher_id",teacherId).eq("is_active",true),
    sb.from("class_partner_assignments").select("class_id").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("teacher_id",teacherId).eq("is_active",true)
  ]);
  for(const result of assignmentResults)if(result.error)throw result.error;
  const[{data:asg},{data:hom},{data:tahAsg},{data:partnerRows},{data:classPartners}]=assignmentResults;
  // Tahfizh hanya ditentukan dari assignment Tahfizh yang eksplisit.
  // class_partner_assignments adalah partner kelas umum dan tidak boleh
  // mengubah profil guru menjadi Tahfizh.
  const isTahfizh=(tahAsg||[]).length>0||(partnerRows||[]).length>0;
  const classIds=[...new Set([
    ...(asg||[]).map((x:any)=>T(x.class_id)),
    ...(hom||[]).map((x:any)=>T(x.class_id)),
    ...(tahAsg||[]).map((x:any)=>T(x.class_id)),
    ...(partnerRows||[]).map((x:any)=>T(x.class_id)),
    ...(classPartners||[]).map((x:any)=>T(x.class_id))
  ].filter(Boolean))];
  const ownQ=sb.from("class_schedule_entries").select("start_time,end_time,subject_name_raw,class_id").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("teacher_id",teacherId).eq("day_of_week",day).eq("is_active",true).eq("activity_type","teaching").not("start_time","is",null).not("end_time","is",null);
  const tahClassIds=[...new Set([...(tahAsg||[]),...(partnerRows||[])].map((x:any)=>T(x.class_id)).filter(Boolean))];
  const tahQ=tahClassIds.length?sb.from("tahfizh_kbm_schedules").select("start_time,end_time").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("day_of_week",day).eq("is_active",true).in("class_id",tahClassIds):Promise.resolve({data:[],error:null});
  const routineQ=classIds.length?sb.from("class_schedule_entries").select("start_time,end_time,activity_type,subject_name_raw").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("day_of_week",day).eq("is_active",true).in("activity_type",["break","school_routine"]).in("class_id",classIds).not("start_time","is",null).not("end_time","is",null):Promise.resolve({data:[],error:null});
  const workQ=sb.from("teacher_work_schedule_templates").select("start_time,end_time,activity_name,activity_code").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("day_of_week",day).eq("is_active",true).or(`applies_to_all.eq.true,teacher_id.eq.${teacherId}`);
  const uksQ=isTahfizh?Promise.resolve({data:[],error:null}):sb.from("uks_duty_schedule").select("start_time,end_time,shift_no").eq("teacher_id",teacherId).eq("weekday",day).eq("is_active",true);
  const manualQ=sb.from("teacher_timesheet_activities").select("id,start_time,end_time,activity").eq("teacher_id",teacherId).eq("work_date",date);
  const badalQ=sb.from("teacher_substitution_assignments").select("start_time,end_time,reason").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("work_date",date).eq("substitute_teacher_id",teacherId).eq("status","active");
  const tahBadalQ=sb.from("tahfizh_substitution_assignments").select("start_time,end_time,reason").eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("work_date",date).eq("substitute_teacher_id",teacherId).eq("status","active");
  const [ownR,tahR,routineR,workR,uksR,manualR,badalR,tahBadalR]=await Promise.all([ownQ,tahQ,routineQ,workQ,uksQ,manualQ,badalQ,tahBadalQ]);
  for(const result of [ownR,tahR,routineR,workR,uksR,manualR,badalR,tahBadalR])if(result.error)throw result.error;
  const fridayManual=isTahfizh&&[5,6].includes(day);
  if(T(body.action)==="save_activity"&&T(body.activity)&&(!isTahfizh||![5,6].includes(day)))throw Error("typed_activity_not_allowed");
  const recurringR=isTahfizh&&T(body.action)==="save_activity"?await sb.from("teacher_recurring_activities").select("id,days_of_week,start_time,end_time,activity_name").eq("teacher_id",teacherId).eq("academic_year_id",year.id).eq("semester_no",semesterNo).eq("is_active",true):{data:[],error:null};
  if(recurringR.error)throw recurringR.error;
  const conflicts:any[]=[];
  for(const x of recurringR.data||[])if((x.days_of_week||[]).map(Number).includes(day)&&overlap(start,end,x.start_time,x.end_time))conflicts.push({label:T(x.activity_name)||"Pola mingguan",start:x.start_time,end:x.end_time});
  for(const x of (fridayManual?[]:ownR.data||[]))if(overlap(start,end,x.start_time,x.end_time))conflicts.push({label:T(x.subject_name_raw)||"Jadwal mengajar",start:x.start_time,end:x.end_time});
  for(const x of (fridayManual?[]:tahR.data||[]))if(overlap(start,end,x.start_time,x.end_time))conflicts.push({label:"KBM Tahfizh",start:x.start_time,end:x.end_time});
  for(const x of (fridayManual?[]:routineR.data||[]))if(overlap(start,end,x.start_time,x.end_time))conflicts.push({label:T(x.subject_name_raw)||"Rutinitas sekolah",start:x.start_time,end:x.end_time});
  for(const x of (fridayManual?[]:workR.data||[])){
    if(x.activity_code==="administration_eduhub"&&!isTahfizh)continue;
    const ws=x.activity_code==="administration_eduhub"&&isTahfizh?"14:50:00":x.start_time;
    const we=x.activity_code==="administration_eduhub"&&isTahfizh?"16:00:00":x.end_time;
    if(!(day===6&&["saturday_work","saturday_role_work"].includes(T(x.activity_code)))&&overlap(start,end,ws,we))conflicts.push({label:x.activity_code==="administration_eduhub"?"Administrasi Eduhub":T(x.activity_name)||"Jadwal kerja rutin",start:ws,end:we});
  }
  for(const x of (fridayManual?[]:uksR.data||[]))if(overlap(start,end,x.start_time,x.end_time))conflicts.push({label:`Jaga UKS shift ${Number(x.shift_no)||""}`.trim(),start:x.start_time,end:x.end_time});
  for(const x of manualR.data||[])if(T(x.id)!==T(body.id)&&overlap(start,end,x.start_time,x.end_time))conflicts.push({label:T(x.activity)||"Timesheet yang sudah diisi",start:x.start_time,end:x.end_time});
  for(const x of badalR.data||[])if(overlap(start,end,x.start_time,x.end_time))conflicts.push({label:"Badal guru umum",start:x.start_time,end:x.end_time});
  for(const x of tahBadalR.data||[])if(overlap(start,end,x.start_time,x.end_time))conflicts.push({label:"Badal Tahfizh",start:x.start_time,end:x.end_time});
  if(!conflicts.length)return null;
  const c=conflicts[0],range=[T(c.start).slice(0,5),T(c.end).slice(0,5)].filter(Boolean).join("–");
  return `Jam ini bukan Timesheet karena bertabrakan dengan ${c.label}${range?` (${range})`:""}. Pilih waktu di luar mengajar dan rutinitas sekolah.`;
}

const REVIEW_ROLES=new Set(["admin","hrd","akademik","kabid_akademik","pimpinan"]);
function mayTarget(me:any,target:string){return !!target&&(T(me.teacher_id)===target||(me.roles||[]).some((r:string)=>REVIEW_ROLES.has(L(r))))}
function mayWriteOwn(me:any,target:string){return !!target&&T(me.teacher_id)===target&&!(me.roles||[]).some((r:string)=>["admin","administrator","hrd"].includes(L(r)))}
async function updateActivity(req:Request,b:any){
  const me=await account(req);if(!me)return J({success:false,error:"session_expired"},401);
  const id=T(b.id),date=T(b.work_date),start=T(b.start_time),end=T(b.end_time),activity=T(b.activity),note=T(b.note);
  if(!id||!/^\d{4}-\d{2}-\d{2}$/.test(date)||mins(start)===null||mins(end)===null||Number(mins(end))<=Number(mins(start))||!activity)return J({success:false,error:"invalid_input"},400);
  const{data:row}=await sb.from("teacher_timesheet_activities").select("id,teacher_id,source").eq("id",id).maybeSingle();
  if(!row||!mayWriteOwn(me,T(row.teacher_id)))return J({success:false,error:"forbidden"},403);
  if(row.source!=="manual")return J({success:false,error:"auto_locked"},403);
  const d=dow(date),sm=Number(mins(start)),em=Number(mins(end)),minStart=d===6?450:420,maxEnd=d===6?720:960;
  if(d===7||sm<minStart||em>maxEnd)return J({success:false,error:"outside_work_hours"},400);
  const conflict=await validateFreeSlot(req,{...b,teacher_id:row.teacher_id,id});if(conflict)return J({success:false,error:conflict},400);
  const{error}=await sb.from("teacher_timesheet_activities").update({work_date:date,start_time:start,end_time:end,activity,note:note||null,updated_at:new Date().toISOString()}).eq("id",id).eq("teacher_id",row.teacher_id);
  if(error)throw error;return J({success:true});
}
async function saveSaturdayOverride(req:Request,b:any){
  const me=await account(req);if(!me)return J({success:false,error:"session_expired"},401);
  const scheduleId=T(b.saturday_schedule_id),teacherId=T(b.teacher_id||me.teacher_id),date=T(b.work_date),start=T(b.start_time),end=T(b.end_time),activity=T(b.activity),note=T(b.note);
  if(!scheduleId||!teacherId||!mayWriteOwn(me,teacherId)||dow(date)!==6||mins(start)===null||mins(end)===null||Number(mins(start))<450||Number(mins(end))>720||Number(mins(end))<=Number(mins(start))||!activity)return J({success:false,error:"invalid_input"},400);
  const{data:existingRows}=await sb.from("teacher_timesheet_activities").select("id,source").eq("teacher_id",teacherId).eq("source_ref",scheduleId).in("source",["saturday_override","saturday_certificate"]).order("created_at",{ascending:true}).limit(1);
  const existing=existingRows?.[0]||null;
  const payload={teacher_id:teacherId,work_date:date,start_time:start,end_time:end,activity,note:note||null,source:"saturday_override",source_ref:scheduleId,created_by_account_id:me.id,updated_at:new Date().toISOString()};
  if(existing?.id){const{error}=await sb.from("teacher_timesheet_activities").update(payload).eq("id",existing.id);if(error)throw error;return J({success:true,id:existing.id})}
  const{data,error}=await sb.from("teacher_timesheet_activities").insert(payload).select("id").single();if(error)throw error;return J({success:true,id:data.id});
}

const CERT_BUCKET="teacher-certificates";
const CERT_MIME=new Set(["application/pdf","image/jpeg","image/png","image/webp"]);
function certExt(m:string){if(m==="application/pdf")return"pdf";if(m==="image/png")return"png";if(m==="image/webp")return"webp";return"jpg"}
async function uploadCertificate(req:Request,b:any){
  const me=await account(req);if(!me)return J({success:false,error:"session_expired"},401);
  const scheduleId=T(b.saturday_schedule_id),teacherId=T(b.teacher_id||me.teacher_id),fileName=T(b.file_name),mime=T(b.mime_type),base64=T(b.base64);
  if(!scheduleId||!teacherId||!mayWriteOwn(me,teacherId)||!fileName||!CERT_MIME.has(mime)||!base64)return J({success:false,error:"invalid_input"},400);
  let bytes:Uint8Array;try{const raw=atob(base64);bytes=Uint8Array.from(raw,(x)=>x.charCodeAt(0))}catch{return J({success:false,error:"invalid_file"},400)}
  if(bytes.byteLength>8*1024*1024)return J({success:false,error:"file_too_large"},400);
  const{data:schedule,error:se}=await sb.from("teacher_saturday_schedule").select("id,event_date,start_time,end_time,activity_name,note,is_active,activity_master_id,saturday_activity_master(id,name,requires_certificate)").eq("id",scheduleId).eq("is_active",true).maybeSingle();
  if(se)throw se;if(!schedule)return J({success:false,error:"saturday_schedule_not_found"},404);
  const m=Array.isArray((schedule as any).saturday_activity_master)?(schedule as any).saturday_activity_master[0]:(schedule as any).saturday_activity_master;
  const{data:parts,error:pe}=await sb.from("teacher_saturday_participants").select("teacher_id,is_assigned").eq("saturday_schedule_id",scheduleId).eq("teacher_id",teacherId);
  if(pe)throw pe;if((parts||[]).some((p:any)=>p.is_assigned===false))return J({success:false,error:"forbidden"},403);
  const aq=await sb.from("teacher_timesheet_activities").select("id,source").eq("teacher_id",teacherId).eq("source_ref",scheduleId).in("source",["saturday_override","saturday_certificate"]).order("created_at",{ascending:true}).limit(1);
  if(aq.error)throw aq.error;
  let activity=aq.data?.[0]||null;
  if(!activity){
    const payload={teacher_id:teacherId,work_date:schedule.event_date,start_time:schedule.start_time,end_time:schedule.end_time,activity:m?.name||schedule.activity_name||"Kegiatan Sabtu",note:schedule.note||null,source:"saturday_certificate",source_ref:scheduleId,created_by_account_id:me.id,updated_at:new Date().toISOString()};
    const ins=await sb.from("teacher_timesheet_activities").insert(payload).select("id,source").single();if(ins.error)throw ins.error;activity=ins.data;
  }
  const path=`${teacherId}/${schedule.event_date}/${scheduleId}.${certExt(mime)}`;
  const{data:old}=await sb.from("teacher_timesheet_activity_certificates").select("id,file_path").eq("teacher_id",teacherId).eq("timesheet_activity_id",activity.id).maybeSingle();
  const up=await sb.storage.from(CERT_BUCKET).upload(path,bytes,{contentType:mime,upsert:true});if(up.error)throw up.error;
  if(old?.file_path&&T(old.file_path)!==path)await sb.storage.from(CERT_BUCKET).remove([T(old.file_path)]);
  const row={teacher_id:teacherId,timesheet_activity_id:activity.id,file_path:path,original_name:fileName,mime_type:mime,file_size:bytes.byteLength,uploaded_by_account_id:me.id,updated_at:new Date().toISOString()};
  const uq=await sb.from("teacher_timesheet_activity_certificates").upsert(row,{onConflict:"teacher_id,timesheet_activity_id"}).select("id,file_path,original_name,mime_type,file_size,created_at,updated_at").single();if(uq.error)throw uq.error;
  const su=await sb.storage.from(CERT_BUCKET).createSignedUrl(path,21600);
  return J({success:true,certificate:{...uq.data,url:su.error?"":T(su.data?.signedUrl)},required:!!m?.requires_certificate});
}

Deno.serve(async(req)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:CORS});if(req.method!=="POST")return J({success:false,error:"method_not_allowed"},405);const body=await req.json().catch(()=>({}));const action=T(body.action);if(["save_activity","delete_activity","update_activity","save_saturday_override","upload_certificate"].includes(action)){try{const me=await account(req);if(!me)return J({success:false,error:"session_expired"},401);if(!mayWriteOwn(me,T(body.teacher_id||me.teacher_id)))return J({success:false,error:"forbidden"},403)}catch(e){return J({success:false,error:"forbidden"},403)}}if(action==="bootstrap"){try{return await bootstrapWithTahfizhBadal(req,body)}catch(e){console.error("timesheet bootstrap v2",e);return J({success:false,error:"Timesheet belum dapat dimuat. Coba muat ulang."},400)}}if(action==="update_activity"){try{return await updateActivity(req,body)}catch(e){console.error("update activity",e);return J({success:false,error:"update_failed"},400)}}if(action==="save_saturday_override"){try{return await saveSaturdayOverride(req,body)}catch(e){console.error("saturday override",e);return J({success:false,error:"update_failed"},400)}}if(action==="upload_certificate"){try{return await uploadCertificate(req,body)}catch(e){console.error("upload certificate",e);return J({success:false,error:"certificate_upload_failed"},400)}}if(action==="save_activity"){try{const conflict=await validateFreeSlot(req,body);if(conflict)return J({success:false,error:conflict},400)}catch(e){console.error("free-slot validation",e);return J({success:false,error:"Jadwal Timesheet belum dapat divalidasi. Coba muat ulang Timesheet."},400)}}if(action==="save_activity"&&T(body.activity)){
  const me=await account(req);if(!me)return J({success:false,error:"session_expired"},401);
  const activity=T(body.activity);if(activity.length>500)return J({success:false,error:"activity_too_long"},400);
  const teacherId=T(body.teacher_id||me.teacher_id);
  if(!mayWriteOwn(me,teacherId))return J({success:false,error:"forbidden"},403);
  const {data,error}=await sb.from("teacher_timesheet_activities").insert({teacher_id:teacherId,work_date:T(body.work_date),start_time:T(body.start_time),end_time:T(body.end_time),activity,note:T(body.note)||null,source:"manual",source_ref:null,created_by_account_id:me.id,updated_at:new Date().toISOString()}).select("*").single();
  if(error)return J({success:false,error:"save_failed"},400);return J({success:true,row:data});
}return proxy(req,body)});
