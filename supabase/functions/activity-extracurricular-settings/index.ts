import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

/* Target pertemuan ekskul per periode (PTS + ASAS).
   - Mengikuti periode: academic_year_id + semester_no (default periode aktif).
   - Kabid Kegiatan boleh mengubah target periode aktif dan periode berikutnya (persiapan);
     periode arsip hanya dapat dilihat. */
const url=Deno.env.get("SUPABASE_URL")!;
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")!;
const sb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, apikey, authorization, x-session-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate"};
const reply=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:H});
const txt=(v:any)=>String(v??"").trim();
const low=(v:any)=>txt(v).toLowerCase();
async function hash(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function auth(req:Request){
  const raw=txt(req.headers.get("x-session-token"));if(!raw)return null;
  const {data:s}=await sb.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash",await hash(raw)).maybeSingle();
  if(!s||s.revoked_at||!s.expires_at||new Date(s.expires_at).getTime()<=Date.now())return null;
  const {data:a}=await sb.from("user_accounts").select("id,teacher_id,username,status").eq("id",s.user_account_id).maybeSingle();if(!a)return null;
  const roles:string[]=[];
  const {data:ar}=await sb.from("user_account_roles").select("role_code,role,is_active").eq("user_account_id",a.id).eq("is_active",true);
  for(const r of ar||[])roles.push(low(r.role_code||r.role));
  if(a.teacher_id){const {data:tr}=await sb.from("user_roles").select("role_code,is_active").eq("teacher_id",a.teacher_id).eq("is_active",true);for(const r of tr||[])roles.push(low(r.role_code));}
  if(low(a.username)==="admin")roles.push("admin");
  return{...a,roles:[...new Set(roles)]};
}
const canView=(a:any)=>a?.roles?.some((r:string)=>["kabid_kegiatan","kegiatan","pimpinan","admin"].includes(r));
const canEdit=(a:any)=>a?.roles?.some((r:string)=>["kabid_kegiatan","kegiatan"].includes(r));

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

function fallbackTarget(ex:any){const n=low(ex?.name),z=low(`${ex?.name||''} ${ex?.code||''}`);if(n==='cinema')return 7;if(n==='karate')return 6;if(z.includes('tahfizh after school')||z.includes('tahfiz after school')||(` ${z} `).includes(' taz '))return 12;return 8}
async function build(p:any){
  const [eq,tq,aq,sq]=await Promise.all([
    sb.from("extracurriculars").select("id,name,code,day_text,time_text,is_active").eq("is_active",true).order("name"),
    sb.from("extracurricular_period_targets").select("id,extracurricular_id,pts_target_sessions,semester_target_sessions,updated_at,notes").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no),
    sb.from("extracurricular_coach_assignments").select("id,extracurricular_id,coach_name,assignment_label,class_id,is_active,sort_order").eq("is_active",true).order("sort_order"),
    sessionsInPeriod(sb.from("extracurricular_sessions").select("id,assignment_id,extracurricular_id,session_date,created_at"),p).order("session_date",{ascending:true})
  ]);
  for(const q of[eq,tq,aq,sq])if(q.error)throw q.error;
  const tm=new Map((tq.data||[]).map((x:any)=>[x.extracurricular_id,x]));
  const sessionsByAssignment=new Map<string,any[]>();
  for(const s of sq.data||[]){if(!sessionsByAssignment.has(s.assignment_id))sessionsByAssignment.set(s.assignment_id,[]);sessionsByAssignment.get(s.assignment_id)!.push(s)}
  const assignmentsByEx=new Map<string,any[]>();
  for(const a of aq.data||[]){if(!assignmentsByEx.has(a.extracurricular_id))assignmentsByEx.set(a.extracurricular_id,[]);assignmentsByEx.get(a.extracurricular_id)!.push(a)}
  const rows=(eq.data||[]).map((e:any)=>{
    const t:any=tm.get(e.id)||{},d=fallbackTarget(e),pts=Number(t.pts_target_sessions||d),sem=Number(t.semester_target_sessions||d);
    const groups=(assignmentsByEx.get(e.id)||[]).map((a:any)=>{const ss=sessionsByAssignment.get(a.id)||[],total=ss.length;return{id:a.id,coach_name:a.coach_name||'',label:a.assignment_label||'',total_sessions:total,pts_recorded:Math.min(total,pts),semester_recorded:Math.min(Math.max(total-pts,0),sem),latest_session:ss.length?ss[ss.length-1].session_date:null}});
    const totals=groups.map((g:any)=>g.total_sessions);
    return{extracurricular_id:e.id,name:e.name,code:e.code||'',day_text:e.day_text||'',time_text:e.time_text||'',pts_target_sessions:pts,semester_target_sessions:sem,total_target_sessions:pts+sem,config_id:t.id||null,config_updated_at:t.updated_at||null,is_default:!t.id,notes:t.notes||'',groups,group_count:groups.length,actual_min_sessions:totals.length?Math.min(...totals):0,actual_max_sessions:totals.length?Math.max(...totals):0};
  });
  return{academic_year_id:p.academic_year_id,academic_year:p.academic_year,semester_no:p.semester_no,period:periodInfo(p),period_options:p.options,rows};
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:H});
  if(req.method!=="POST")return reply({success:false,error:"method_not_allowed"},405);
  try{
    const a=await auth(req);if(!a)return reply({success:false,error:"session_invalid"},401);if(!canView(a))return reply({success:false,error:"forbidden"},403);
    const b=await req.json().catch(()=>({})),action=low(b.action||"list");
    let p:any;try{p=await resolvePeriod(b)}catch(e){const m=txt((e as any)?.message);if(m==="period_not_found")return reply({success:false,error:m},404);throw e}
    const editable=canEdit(a)&&p.status!=="archive";
    if(["list","bootstrap"].includes(action))return reply({success:true,can_edit:editable,...(await build(p))});
    if(action==="save"){
      if(!canEdit(a))return reply({success:false,error:"readonly"},403);
      if(p.status==="archive")return reply({success:false,error:"period_archived"},409);
      const exid=txt(b.extracurricular_id),pts=Number(b.pts_target_sessions),sem=Number(b.semester_target_sessions);
      if(!exid||!Number.isInteger(pts)||!Number.isInteger(sem)||pts<1||pts>60||sem<1||sem>60)return reply({success:false,error:"invalid_target"},400);
      const {data:ex}=await sb.from("extracurriculars").select("id,name").eq("id",exid).eq("is_active",true).maybeSingle();if(!ex)return reply({success:false,error:"extracurricular_not_found"},404);
      const {error}=await sb.from("extracurricular_period_targets").upsert({extracurricular_id:exid,academic_year_id:p.academic_year_id,semester_no:p.semester_no,pts_target_sessions:pts,semester_target_sessions:sem,updated_by_account_id:a.id,notes:txt(b.notes)||null,updated_at:new Date().toISOString()},{onConflict:"extracurricular_id,academic_year_id,semester_no"});
      if(error)throw error;
      return reply({success:true,message:`Target ${ex.name} diperbarui. Nilai kehadiran dihitung ulang otomatis.`,can_edit:true,...(await build(p))});
    }
    return reply({success:false,error:"unknown_action"},400);
  }catch(e){console.error(e);return reply({success:false,error:txt((e as any)?.message)||"internal_error"},500)}
});
