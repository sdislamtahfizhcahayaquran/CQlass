import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
/* Rapor Kegiatan (matriks per kelas).
   2026-12-16: ceklis diganti nilai A/B/C/D per kegiatan (kolom grade).
   - participated tetap disimpan: A/B/C = ikut, D = tidak ikut. Rapor PTS membaca participated.
   - marks (boolean) tetap dikirim agar halaman versi lama yang masih terbuka tidak salah baca; nilai ada di grades. */
const url=Deno.env.get("SUPABASE_URL")!;
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")!;
const sb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, apikey, authorization, x-session-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
const reply=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:H});
const txt=(v:any)=>String(v??"").trim();
const low=(v:any)=>txt(v).toLowerCase();
const GRADES=["A","B","C","D"];
const gradeOf=(m:any)=>GRADES.includes(txt(m?.grade))?txt(m.grade):(m?.participated?"B":"D");
async function hash(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function auth(req:Request){
  const raw=txt(req.headers.get("x-session-token"));if(!raw)return null;
  const {data:s}=await sb.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash",await hash(raw)).maybeSingle();
  if(!s||s.revoked_at||!s.expires_at||new Date(s.expires_at).getTime()<=Date.now())return null;
  const {data:a}=await sb.from("user_accounts").select("id,teacher_id,username,status").eq("id",s.user_account_id).maybeSingle();if(!a)return null;
  const roles:string[]=[];
  const {data:ar}=await sb.from("user_account_roles").select("role_code,role,is_active").eq("user_account_id",a.id).eq("is_active",true);for(const r of ar||[])roles.push(low(r.role_code||r.role));
  if(a.teacher_id){const {data:tr}=await sb.from("user_roles").select("role_code,is_active").eq("teacher_id",a.teacher_id).eq("is_active",true);for(const r of tr||[])roles.push(low(r.role_code));}
  if(low(a.username)==="admin")roles.push("admin");
  return {...a,username:low(a.username),roles:[...new Set(roles)]};
}
async function period(){
  const {data:y}=await sb.from("academic_years").select("id,name").eq("is_active",true).order("created_at",{ascending:false}).limit(1).maybeSingle();if(!y)throw Error("academic_year_missing");
  const {data:s}=await sb.from("semesters").select("semester_no").eq("academic_year_id",y.id).eq("is_active",true).limit(1).maybeSingle();
  return{academic_year_id:y.id,academic_year:y.name,semester_no:Number(s?.semester_no||1)};
}
const isPramukaEditor=(a:any)=>["luthfi","aryobimo"].includes(low(a?.username));
const isManager=(a:any)=>a?.roles?.some((r:string)=>["akademik","pimpinan","kegiatan","kabid_kegiatan","admin"].includes(r));
async function homeroomClassIds(a:any,p:any){if(!a?.teacher_id)return[];const {data}=await sb.from("report_class_assignments").select("class_id").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("homeroom_teacher_id",a.teacher_id);return[...new Set((data||[]).map((x:any)=>x.class_id))]}
async function activeClasses(p:any){
  const {data:e,error}=await sb.from("student_enrollments").select("class_id").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("is_active",true);if(error)throw error;
  const ids=[...new Set((e||[]).map((x:any)=>x.class_id))];if(!ids.length)return[];
  const {data:c,error:ce}=await sb.from("classes").select("id,name,code,grade_level").in("id",ids).order("grade_level").order("name");if(ce)throw ce;return c||[];
}
async function permissions(a:any,p:any){
  const all=await activeClasses(p),home=await homeroomClassIds(a,p),homeSet=new Set(home),special=isPramukaEditor(a),manager=isManager(a);
  const visible=all.filter((c:any)=>special||manager||homeSet.has(c.id));
  return visible.map((c:any)=>({...c,can_edit_regular:homeSet.has(c.id),can_edit_pramuka:special,can_view:true}));
}
async function ensureView(a:any,p:any,classId:string){const ps=await permissions(a,p);const row=ps.find((x:any)=>x.id===classId);if(!row)throw Error("class_forbidden");return row}
function grade(pct:number|null){if(pct===null)return null;if(pct>=85)return"A";if(pct>=70)return"B";if(pct>=50)return"C";return"D"}
async function activities(){const {data,error}=await sb.from("school_activity_types").select("code,name,sort_order,is_active").eq("is_active",true).order("sort_order");if(error)throw error;return data||[]}
async function roster(p:any,classId:string){
  const {data:e,error}=await sb.from("student_enrollments").select("student_id").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("class_id",classId).eq("is_active",true);if(error)throw error;
  const ids=[...new Set((e||[]).map((x:any)=>x.student_id))];if(!ids.length)return[];
  const {data:s,error:se}=await sb.from("students").select("id,full_name,nis,nisn").in("id",ids);if(se)throw se;
  return(s||[]).map((x:any)=>({id:x.id,name:x.full_name||"-",nis:x.nis||x.nisn||""})).sort((a:any,b:any)=>a.name.localeCompare(b.name,"id"));
}
async function readMarks(p:any,classId:string){const {data,error}=await sb.from("school_activity_matrix_marks").select("student_id,activity_code,participated,grade,updated_at").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("class_id",classId);if(error)throw error;return data||[]}
async function matrixData(a:any,p:any,classId:string){
  const perm=await ensureView(a,p,classId),acts=await activities(),students=await roster(p,classId),marks=await readMarks(p,classId);
  const mm=new Map(marks.map((x:any)=>[`${x.student_id}:${x.activity_code}`,x]));
  const usedCodes=acts.map((x:any)=>x.code).filter((code:string)=>marks.some((m:any)=>m.activity_code===code&&m.participated===true));
  const rows=students.map((st:any)=>{const values:any={},grades:any={};let checked=0;for(const ac of acts){const m:any=mm.get(`${st.id}:${ac.code}`),v=Boolean(m?.participated);values[ac.code]=v;grades[ac.code]=m?gradeOf(m):"";if(v&&usedCodes.includes(ac.code))checked++;}const total=usedCodes.length,pct=total?Math.round(checked/total*100):null;return{...st,marks:values,grades,checked,total,percentage:pct,grade:grade(pct)}});
  const editableCodes:string[]=[];if(perm.can_edit_regular)for(const ac of acts)if(ac.code!=="PRAMUKA")editableCodes.push(ac.code);if(perm.can_edit_pramuka)editableCodes.push("PRAMUKA");
  return{class_id:classId,students:rows,activities:acts,used_activity_codes:usedCodes,editable_codes:[...new Set(editableCodes)],can_edit:editableCodes.length>0,range:{A:"85-100%",B:"70-84%",C:"50-69%",D:"<50%"}};
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:H});
  try{
    const a=await auth(req);if(!a)return reply({success:false,error:"session_invalid"},401);
    const b=await req.json().catch(()=>({}));const action=low(b.action),p=await period();
    if(action==="bootstrap"){const [classes,acts]=await Promise.all([permissions(a,p),activities()]);return reply({success:true,academic_year:p.academic_year,semester_no:p.semester_no,classes,activities:acts,pramuka_editor:isPramukaEditor(a),username:a.username,range:{A:"85-100%",B:"70-84%",C:"50-69%",D:"<50%"}})}
    if(action==="matrix_data")return reply({success:true,...await matrixData(a,p,txt(b.class_id))});
    if(action==="save_matrix"){
      const classId=txt(b.class_id),entries=Array.isArray(b.entries)?b.entries:[];if(!classId)return reply({success:false,error:"class_required"},400);
      const perm=await ensureView(a,p,classId),students=await roster(p,classId),allowedStudents=new Set(students.map((x:any)=>x.id)),acts=await activities(),validCodes=new Set(acts.map((x:any)=>x.code));
      const editableCodes=new Set<string>();if(perm.can_edit_regular)for(const ac of acts)if(ac.code!=="PRAMUKA")editableCodes.add(ac.code);if(perm.can_edit_pramuka)editableCodes.add("PRAMUKA");
      // Halaman versi lama hanya mengirim ceklis: ikut -> pertahankan A/B/C yang ada (atau B), tidak ikut -> D.
      const legacy=entries.some((x:any)=>x?.grade===undefined),old=new Map((legacy?await readMarks(p,classId):[]).map((m:any)=>[`${m.student_id}:${m.activity_code}`,gradeOf(m)]));
      const clean:any[]=[];for(const x of entries){const studentId=txt(x.student_id),code=txt(x.activity_code).toUpperCase();if(!allowedStudents.has(studentId)||!validCodes.has(code)||!editableCodes.has(code))continue;
        let g=txt(x.grade).toUpperCase();if(x.grade===undefined){const prev=txt(old.get(`${studentId}:${code}`));g=x.participated?(["A","B","C"].includes(prev)?prev:"B"):"D"}
        if(!GRADES.includes(g))continue;
        clean.push({academic_year_id:p.academic_year_id,semester_no:p.semester_no,class_id:classId,activity_code:code,student_id:studentId,grade:g,participated:g!=="D",updated_by_account_id:a.id,updated_at:new Date().toISOString()});}
      if(clean.length){const {error}=await sb.from("school_activity_matrix_marks").upsert(clean,{onConflict:"academic_year_id,semester_no,class_id,activity_code,student_id"});if(error)throw error;}
      return reply({success:true,...await matrixData(a,p,classId)});
    }
    return reply({success:false,error:"unknown_action"},400);
  }catch(e){console.error(e);return reply({success:false,error:txt((e as any)?.message)||"internal_error"},500)}
});
