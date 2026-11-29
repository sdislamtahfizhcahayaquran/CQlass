import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
/* Laporan Kegiatan sekolah (Market Day, Native, Jumsih, Pekan Bahasa, Tasmi', dll).
   2026-11-30:
   - Mengikuti periode (academic_year_id + semester_no; default periode aktif). Periode arsip hanya dibaca.
   - Kabid Kegiatan dapat menambah agenda baru dan mengubah rencana (judul/tanggal/sasaran/PIC).
   - PIC per jenis kegiatan diatur dari tabel activity_category_pics (bukan username di kode). */
const sb=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const CORS={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type,apikey,authorization,x-session-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json; charset=utf-8"};
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:CORS});
const tx=(v:any)=>String(v??"").trim(), lo=(v:any)=>tx(v).toLowerCase(), now=()=>new Date().toISOString();
const CATEGORIES=["MD","NATIVE","JUMSIH","EKSKUL","JUMAT_BERBAGI","PEKAN_BAHASA","TASMI","BUNDAKU_GURUKU","LAINNYA"];
const CODE:Record<string,string>={MD:"MD",NATIVE:"NT",JUMSIH:"JS",EKSKUL:"EK",JUMAT_BERBAGI:"JB",PEKAN_BAHASA:"PB",TASMI:"TS",BUNDAKU_GURUKU:"BG",LAINNYA:"LN"};
const LEGACY_PICS:Record<string,string[]>={dila:["PEKAN_BAHASA"],saad:["PEKAN_BAHASA"],fatih:["TASMI"]};
const isDate=(v:any)=>/^\d{4}-\d{2}-\d{2}$/.test(tx(v));
async function sha(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,"0")).join("")}
async function picCategories(a:any){const {data,error}=await sb.from("activity_category_pics").select("category").eq("user_account_id",a.id);if(error)return LEGACY_PICS[lo(a.username)]||[];return [...new Set((data||[]).map((x:any)=>tx(x.category)).filter(Boolean))]}
async function auth(req:Request){const raw=tx(req.headers.get("x-session-token"));if(!raw)return null;const {data:s}=await sb.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash",await sha(raw)).maybeSingle();if(!s||s.revoked_at||!s.expires_at||new Date(s.expires_at)<=new Date())return null;const {data:a}=await sb.from("user_accounts").select("id,teacher_id,username,status").eq("id",s.user_account_id).maybeSingle();if(!a||["nonaktif","inactive","disabled","blocked","blokir"].includes(lo(a.status)))return null;const roles:string[]=[];if(a.teacher_id){const [{data:r1},{data:r2}]=await Promise.all([sb.from("user_roles").select("role_code").eq("teacher_id",a.teacher_id).eq("is_active",true),sb.from("user_account_roles").select("role_code,role").eq("user_account_id",a.id).eq("is_active",true)]);for(const r of r1||[])roles.push(lo(r.role_code));for(const r of r2||[])roles.push(lo(r.role_code||r.role))}const base={...a,username:lo(a.username),roles};return{...base,pics:await picCategories(base)}}
function role(a:any,r:string){return(a.roles||[]).some((x:string)=>x===r||x===`kabid_${r}`)}
const isKabid=(a:any)=>role(a,"kegiatan");
function perm(a:any,e:any){if(isKabid(a))return{view:true,edit:true};if(role(a,"pimpinan"))return{view:true,edit:false};if((a.pics||[]).includes(e.category))return{view:true,edit:true};if(e.category==="TASMI"&&role(a,"tahfizh"))return{view:true,edit:true};return{view:false,edit:false}}

/* ---------- Periode (sama di semua fungsi Kegiatan) ---------- */
function addDays(d:string,n:number){const x=new Date(d+"T00:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
async function periodCatalog(){
  const [yq,sq]=await Promise.all([sb.from("academic_years").select("id,name,start_date,end_date,is_active"),sb.from("semesters").select("academic_year_id,semester_no,start_date,end_date,is_active")]);
  if(yq.error)throw yq.error;if(sq.error)throw sq.error;
  const years=new Map((yq.data||[]).map((y:any)=>[y.id,y]));
  const list:any[]=(sq.data||[]).filter((s:any)=>years.has(s.academic_year_id)&&[1,2].includes(Number(s.semester_no))).map((s:any)=>{const y:any=years.get(s.academic_year_id),no=Number(s.semester_no);return{academic_year_id:y.id,academic_year:tx(y.name),semester_no:no,start_date:s.start_date||(no===1?y.start_date:null)||null,end_date:s.end_date||(no===2?y.end_date:null)||null,is_active:!!(y.is_active&&s.is_active)}});
  list.sort((a,b)=>a.academic_year.localeCompare(b.academic_year)||a.semester_no-b.semester_no);
  const actives=list.filter(x=>x.is_active),active=actives.length===1?actives[0]:null,ai=active?list.indexOf(active):-1;
  list.forEach((p,i)=>{const next=list[i+1];p.from=i===0?null:p.start_date;p.to=next?.start_date?addDays(next.start_date,-1):null;p.status=p.is_active?"active":ai>=0&&i<ai?"archive":"upcoming"});
  return{list,active};
}
const optionsOf=(c:any)=>c.list.map((x:any)=>({academic_year_id:x.academic_year_id,academic_year:x.academic_year,semester_no:x.semester_no,start_date:x.start_date,end_date:x.end_date,status:x.status,is_active:x.is_active}));
async function resolvePeriod(b:any){
  const c=await periodCatalog();if(!c.active)throw new Error("academic_year_missing");
  const yid=tx(b?.academic_year_id),no=Number(b?.semester_no||0);let p=c.active;
  if(yid||no){p=c.list.find((x:any)=>x.academic_year_id===(yid||c.active.academic_year_id)&&x.semester_no===(no||c.active.semester_no));if(!p)throw new Error("period_not_found")}
  return{...p,options:optionsOf(c)};
}
async function eventPeriod(e:any){const c=await periodCatalog();const p=c.list.find((x:any)=>x.academic_year_id===e.academic_year_id&&x.semester_no===Number(e.semester_no))||c.active;if(!p)throw new Error("academic_year_missing");return p}
const periodInfo=(p:any)=>({academic_year_id:p.academic_year_id,academic_year:p.academic_year,semester_no:p.semester_no,start_date:p.start_date,end_date:p.end_date,status:p.status,is_active:p.is_active});

function scopeMatch(scope:string,name:string){const s=lo(scope).replace(/\bkelas\b/g,"").replace(/\s+/g," ").trim(),c=lo(name).trim();if(!s)return false;if(s==="semua")return true;if(["banin","banat"].includes(s))return c.endsWith(" "+s);const g=s.includes("banin")?"banin":s.includes("banat")?"banat":"";const b=s.replace(/\bbanin\b|\bbanat\b/g,"").trim().replace(/\s+/g,"");const cp=c.split(" ")[0];if(/^\d[a-b]?$/i.test(b)){const ok=/^\d$/.test(b)?cp.startsWith(b):cp===b;return ok&&(!g||c.endsWith(" "+g))}return c.includes(s)}
/* Kelas mengikuti periode: periode aktif = kelas aktif; periode lain = kelas tahun ajaran tersebut. */
async function classList(p:any){let q=sb.from("classes").select("id,name");q=p&&p.is_active===false?q.eq("academic_year_id",p.academic_year_id):q.eq("is_active",true);const {data,error}=await q.order("name");if(error)throw error;return data||[]}
async function classRows(scope:string,p:any){return(await classList(p)).filter((c:any)=>scopeMatch(scope,c.name))}
async function attendance(e:any,p:any){const date=tx(e.attendance_date||e.actual_date||e.planned_date),cs=await classRows(e.scope_label||"",p);if(!date||!cs.length)return{available:false,date,total:0,present:0,classes:cs.map((c:any)=>c.name)};const {data:ss}=await sb.from("morning_talk_sessions").select("id").eq("attendance_date",date).in("class_id",cs.map((c:any)=>c.id));if(!(ss||[]).length)return{available:false,date,total:0,present:0,classes:cs.map((c:any)=>c.name)};const {data:aa}=await sb.from("morning_talk_attendance").select("status").in("session_id",ss!.map((x:any)=>x.id));const rows=aa||[],present=rows.filter((x:any)=>["hadir","present"].includes(lo(x.status))).length;return{available:rows.length>0,date,total:rows.length,present,absent:rows.length-present,classes:cs.map((c:any)=>c.name)}}
async function roster(e:any,p:any){const cs=await classRows(e.scope_label||"",p);if(!cs.length)return[];const cm=new Map(cs.map((c:any)=>[c.id,c.name]));const {data:en}=await sb.from("student_enrollments").select("student_id,class_id").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("is_active",true).in("class_id",cs.map((c:any)=>c.id));const ids=[...new Set((en||[]).map((x:any)=>x.student_id))];if(!ids.length)return[];const {data:st}=await sb.from("students").select("id,full_name,nis,nisn").in("id",ids);const sm=new Map((st||[]).map((x:any)=>[x.id,x]));return(en||[]).map((x:any)=>({id:x.student_id,name:sm.get(x.student_id)?.full_name||"-",nis:sm.get(x.student_id)?.nis||sm.get(x.student_id)?.nisn||"",class_name:cm.get(x.class_id)||""})).sort((a:any,b:any)=>a.class_name.localeCompare(b.class_name,"id")||a.name.localeCompare(b.name,"id"))}

async function scopeOptions(p:any){
 const names=(await classList(p)).map((c:any)=>tx(c.name));
 const candidates=["Semua Kelas","Banin","Banat",...[1,2,3,4,5,6].flatMap(n=>[`Kelas ${n}`,`Kelas ${n} Banin`,`Kelas ${n} Banat`]),...names.map((n:string)=>`Kelas ${n}`)];
 return [...new Set(candidates)].filter(s=>s==="Semua Kelas"||names.some((n:string)=>scopeMatch(s,n)));
}
async function validateScope(value:any,e:any,p:any){
 const scope=tx(value);
 if(scope===tx(e?.scope_label))return scope;
 if(!(await scopeOptions(p)).includes(scope))throw new Error("invalid_scope");
 return scope;
}

async function getEvent(id:string){const {data}=await sb.from("activity_events").select("*").eq("id",id).maybeSingle();return data}
async function photos(id:string){const {data:r}=await sb.from("activity_event_photos").select("id,storage_path,created_at").eq("event_id",id).order("created_at");const out=[];for(const x of r||[]){const {data:u}=await sb.storage.from("activity-photos").createSignedUrl(x.storage_path,3600);out.push({id:x.id,url:u?.signedUrl||"",created_at:x.created_at})}return out}
function b64(v:string){const clean=v.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/,"");const bin=atob(clean),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out}
const archived=(p:any)=>p?.status==="archive";

/* ---------- Agenda baru & rencana (khusus Kabid Kegiatan) ---------- */
async function planPatch(b:any,e:any,p:any){
 const patch:any={};
 if(Object.prototype.hasOwnProperty.call(b,"category")){const c=tx(b.category).toUpperCase();if(!CATEGORIES.includes(c))throw new Error("invalid_category");patch.category=c}
 if(Object.prototype.hasOwnProperty.call(b,"title")){const t=tx(b.title);if(t.length<3||t.length>160)throw new Error("invalid_title");patch.title=t}
 if(Object.prototype.hasOwnProperty.call(b,"planned_date")){const d=tx(b.planned_date);if(!isDate(d))throw new Error("invalid_date");if((p.from&&d<p.from)||(p.to&&d>p.to))throw new Error("date_outside_period");patch.planned_date=d}
 if(Object.prototype.hasOwnProperty.call(b,"scope_label"))patch.scope_label=tx(b.scope_label)?await validateScope(b.scope_label,e,p):null;
 if(Object.prototype.hasOwnProperty.call(b,"pic_text")){if(typeof b.pic_text!=="string"||b.pic_text.length>300)throw new Error("invalid_pic");patch.pic_text=tx(b.pic_text)||null}
 if(Object.prototype.hasOwnProperty.call(b,"schedule_note")){if(tx(b.schedule_note).length>300)throw new Error("invalid_note");patch.schedule_note=tx(b.schedule_note)||null}
 return patch;
}
async function nextCode(date:string,category:string){const prefix=`ACT-${date.replaceAll("-","")}-${CODE[category]||"LN"}-`;const {data,error}=await sb.from("activity_events").select("event_code").like("event_code",prefix+"%");if(error)throw error;let n=0;for(const r of data||[]){const k=Number(String(r.event_code).slice(prefix.length));if(Number.isFinite(k)&&k>n)n=k}return prefix+String(n+1).padStart(2,"0")}
async function createEvent(a:any,p:any,b:any){
 if(archived(p))return json({success:false,error:"period_archived"},409);
 for(const k of["category","title","planned_date"])if(!tx(b[k]))return json({success:false,error:k==="planned_date"?"invalid_date":k==="title"?"invalid_title":"invalid_category"},400);
 const patch=await planPatch(b,null,p);
 for(let attempt=0;attempt<3;attempt++){
  const row={...patch,academic_year_id:p.academic_year_id,semester_no:p.semester_no,event_code:await nextCode(patch.planned_date,patch.category),status:"TERJADWAL",updated_by_account_id:a.id,updated_at:now()};
  const {data,error}=await sb.from("activity_events").insert(row).select("*").single();
  if(!error)return json({success:true,event:{...data,permission:perm(a,data)}});
  if(error.code!=="23505")throw error;
 }
 return json({success:false,error:"event_code_conflict"},409);
}
async function updatePlan(a:any,b:any){
 const e=await getEvent(tx(b.event_id));if(!e)return json({success:false,error:"event_not_found"},404);
 const p=await eventPeriod(e);if(archived(p))return json({success:false,error:"period_archived"},409);
 const patch=await planPatch(b,e,p);if(!Object.keys(patch).length)return json({success:false,error:"nothing_to_update"},400);
 const {data,error}=await sb.from("activity_events").update({...patch,updated_by_account_id:a.id,updated_at:now()}).eq("id",e.id).select("*").single();if(error)throw error;
 return json({success:true,event:{...data,permission:perm(a,data)}});
}

/* ---------- PIC per jenis kegiatan ---------- */
async function picList(){
 const [pq,aq]=await Promise.all([sb.from("activity_category_pics").select("category,user_account_id"),sb.from("user_accounts").select("id,username,teacher_id,status")]);
 if(pq.error)throw pq.error;if(aq.error)throw aq.error;
 const accounts=(aq.data||[]).filter((x:any)=>x.teacher_id&&!["nonaktif","inactive","disabled","blocked","blokir"].includes(lo(x.status)));
 const tids=[...new Set(accounts.map((x:any)=>x.teacher_id))];let names=new Map<string,string>();
 for(let i=0;i<tids.length;i+=70){const {data,error}=await sb.from("teachers").select("id,full_name").in("id",tids.slice(i,i+70));if(error)throw error;for(const t of data||[])names.set(t.id,tx(t.full_name))}
 const people=accounts.map((x:any)=>({user_account_id:x.id,username:lo(x.username),name:names.get(x.teacher_id)||x.username})).sort((a:any,b:any)=>a.name.localeCompare(b.name,"id"));
 const byCat:Record<string,string[]>={};for(const c of CATEGORIES)byCat[c]=[];for(const r of pq.data||[])if(byCat[r.category])byCat[r.category].push(r.user_account_id);
 return{categories:CATEGORIES,assignments:byCat,people};
}
async function picSave(a:any,b:any){
 const c=tx(b.category).toUpperCase();if(!CATEGORIES.includes(c))return json({success:false,error:"invalid_category"},400);
 if(!Array.isArray(b.user_account_ids)||b.user_account_ids.length>20)return json({success:false,error:"invalid_pic_list"},400);
 const ids=[...new Set(b.user_account_ids.map((x:any)=>tx(x)).filter(Boolean))] as string[];
 if(ids.length){const {data,error}=await sb.from("user_accounts").select("id").in("id",ids);if(error)throw error;if((data||[]).length!==ids.length)return json({success:false,error:"invalid_pic_list"},400)}
 const {data:old,error:re}=await sb.from("activity_category_pics").select("id,user_account_id").eq("category",c);if(re)throw re;
 const keep=new Set(ids),have=new Set((old||[]).map((x:any)=>x.user_account_id));
 const del=(old||[]).filter((x:any)=>!keep.has(x.user_account_id)).map((x:any)=>x.id);
 if(del.length){const {error}=await sb.from("activity_category_pics").delete().in("id",del);if(error)throw error}
 const add=ids.filter(id=>!have.has(id)).map(id=>({category:c,user_account_id:id,created_by_account_id:a.id}));
 if(add.length){const {error}=await sb.from("activity_category_pics").insert(add);if(error)throw error}
 return json({success:true,...await picList()});
}

Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:CORS});try{const a=await auth(req);if(!a)return json({success:false,error:"session_invalid"},401);const b=await req.json().catch(()=>({})),action=lo(b.action);
if(action==="period_options"){const c=await periodCatalog();return json({success:true,period:c.active?periodInfo(c.active):null,period_options:optionsOf(c)})}
if(action==="my_access")return json({success:true,is_kabid:isKabid(a),is_pimpinan:role(a,"pimpinan"),pic_categories:a.pics||[],tahfizh:role(a,"tahfizh")});
if(action==="bootstrap"){const p=await resolvePeriod(b);const {data:r}=await sb.from("activity_events").select("*").eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).order("planned_date");const events=(r||[]).map((e:any)=>({...e,permission:perm(a,e)})).filter((e:any)=>e.permission.view).map((e:any)=>archived(p)?{...e,permission:{...e.permission,edit:false}}:e);return json({success:true,period:periodInfo(p),period_options:p.options,can_create:isKabid(a)&&!archived(p),events,account:{username:a.username,roles:a.roles,pic_categories:a.pics||[]}})}
if(action==="scope_options"){if(!isKabid(a))return json({success:false,error:"forbidden"},403);const p=await resolvePeriod(b);return json({success:true,scope_options:await scopeOptions(p),categories:CATEGORIES})}
if(action==="create_event"){if(!isKabid(a))return json({success:false,error:"forbidden"},403);return await createEvent(a,await resolvePeriod(b),b)}
if(action==="update_plan"){if(!isKabid(a))return json({success:false,error:"forbidden"},403);return await updatePlan(a,b)}
if(action==="pic_list"){if(!isKabid(a)&&!role(a,"pimpinan"))return json({success:false,error:"forbidden"},403);return json({success:true,can_edit:isKabid(a),...await picList()})}
if(action==="pic_save"){if(!isKabid(a))return json({success:false,error:"forbidden"},403);return await picSave(a,b)}
if(action==="detail"){const e=await getEvent(tx(b.event_id));if(!e)return json({success:false,error:"event_not_found"},404);let q=perm(a,e);if(!q.view)return json({success:false,error:"forbidden"},403);const p=await eventPeriod(e);if(archived(p))q={...q,edit:false};const [{data:pr},at,ph]=await Promise.all([sb.from("activity_event_participants").select("*").eq("event_id",e.id).order("class_snapshot").order("name_snapshot"),attendance(e,p),photos(e.id)]);return json({success:true,period:periodInfo(p),can_plan:isKabid(a)&&!archived(p),event:{...e,permission:q},attendance:at,photos:ph,participants:pr||[],scope_options:e.category==="PEKAN_BAHASA"||isKabid(a)?await scopeOptions(p):[],roster:e.category==="PEKAN_BAHASA"?await roster(e,p):[]})}
if(action==="preview_scope"){
 const e=await getEvent(tx(b.event_id));
 if(!e)return json({success:false,error:"event_not_found"},404);
 if(e.category!=="PEKAN_BAHASA"||!perm(a,e).edit)return json({success:false,error:"forbidden"},403);
 const p=await eventPeriod(e);
 const scope=await validateScope(b.scope_label,e,p);
 const draft={...e,scope_label:scope,attendance_date:tx(b.attendance_date)||e.attendance_date||e.actual_date||e.planned_date};
 return json({success:true,attendance:await attendance(draft,p),roster:await roster(draft,p)});
}
if(action==="save_event"){const e=await getEvent(tx(b.event_id));if(!e)return json({success:false,error:"event_not_found"},404);const q=perm(a,e);if(!q.edit)return json({success:false,error:"forbidden"},403);const p=await eventPeriod(e);if(archived(p))return json({success:false,error:"period_archived"},409);const status=tx(b.status).toUpperCase();if(!["TERJADWAL","TERLAKSANA","DITUNDA","DIJADWALKAN_ULANG","BATAL"].includes(status))return json({success:false,error:"invalid_status"},400);const m=b.manual_participant_count===""||b.manual_participant_count==null?null:Number(b.manual_participant_count);if(m!==null&&(!Number.isInteger(m)||m<0))return json({success:false,error:"invalid_participant_count"},400);const patch:any={status,actual_date:tx(b.actual_date)||null,attendance_date:tx(b.attendance_date)||tx(b.actual_date)||e.planned_date,notes:tx(b.notes)||null,manual_participant_count:m,updated_by_account_id:a.id,updated_at:now()};if(e.category==="PEKAN_BAHASA"){
 if(Object.prototype.hasOwnProperty.call(b,"scope_label"))patch.scope_label=await validateScope(b.scope_label,e,p);
 if(Object.prototype.hasOwnProperty.call(b,"pic_text")){
  if(typeof b.pic_text!=="string"||b.pic_text.length>300)return json({success:false,error:"invalid_pic"},400);
  patch.pic_text=tx(b.pic_text)||null;
 }
}if(!e.report_filled_at){patch.report_filled_at=now();patch.report_filled_by_account_id=a.id}const {data,error}=await sb.from("activity_events").update(patch).eq("id",e.id).select("*").single();if(error)throw error;return json({success:true,event:data,attendance:await attendance(data,p)})}
if(action==="save_language_participants"){const e=await getEvent(tx(b.event_id));if(!e)return json({success:false,error:"event_not_found"},404);const q=perm(a,e);if(e.category!=="PEKAN_BAHASA"||!q.edit)return json({success:false,error:"forbidden"},403);const p=await eventPeriod(e);if(archived(p))return json({success:false,error:"period_archived"},409);const rr=await roster(e,p);if(!rr.length)return json({success:false,error:"participant_roster_unavailable"},409);if(!Array.isArray(b.participants))return json({success:false,error:"invalid_participants"},400);const rm=new Map(rr.map((x:any)=>[x.id,x])),u=new Map();for(const x of(Array.isArray(b.participants)?b.participants:[])){const sid=tx(x.student_id),base=rm.get(sid);if(!base)continue;const place=x.placement==null||x.placement===""?null:Number(x.placement);u.set(sid,{event_id:e.id,student_id:sid,name_snapshot:base.name,class_snapshot:base.class_name,performance_category:tx(x.performance_category)||null,is_winner:place!==null,placement:place&&place>0?place:null,notes:tx(x.notes)||null,created_by_account_id:a.id,updated_at:now()})}const {data:existing,error:readError}=await sb.from("activity_event_participants").select("id,student_id").eq("event_id",e.id);if(readError)throw readError;
const saved=existing||[],byStudent=new Map(saved.filter((x:any)=>x.student_id).map((x:any)=>[String(x.student_id),x]));
const newRows=[...u.values()].filter((x:any)=>!byStudent.has(String(x.student_id)));
if(newRows.length){const {error:insertError}=await sb.from("activity_event_participants").insert(newRows);if(insertError)throw insertError}
for(const x of u.values()){const old=byStudent.get(String(x.student_id));if(!old)continue;const {error:updateError}=await sb.from("activity_event_participants").update({performance_category:x.performance_category,is_winner:x.is_winner,placement:x.placement,notes:x.notes,name_snapshot:x.name_snapshot,class_snapshot:x.class_snapshot,updated_at:now()}).eq("id",old.id).eq("event_id",e.id);if(updateError)throw updateError}
const obsolete=saved.filter((x:any)=>!x.student_id||!u.has(String(x.student_id))).map((x:any)=>x.id);
if(obsolete.length){const {error:deleteError}=await sb.from("activity_event_participants").delete().eq("event_id",e.id).in("id",obsolete);if(deleteError)throw deleteError}if(!e.report_filled_at)await sb.from("activity_events").update({report_filled_at:now(),report_filled_by_account_id:a.id,updated_by_account_id:a.id,updated_at:now()}).eq("id",e.id);return json({success:true,saved:u.size})}
if(action==="upload_photo"){const e=await getEvent(tx(b.event_id));if(!e)return json({success:false,error:"event_not_found"},404);const q=perm(a,e);if(!q.edit)return json({success:false,error:"forbidden"},403);const p=await eventPeriod(e);if(archived(p))return json({success:false,error:"period_archived"},409);const {count}=await sb.from("activity_event_photos").select("id",{count:"exact",head:true}).eq("event_id",e.id);if(Number(count||0)>=10)return json({success:false,error:"photo_limit"},400);const mime=lo(b.mime_type||"image/jpeg");if(!["image/jpeg","image/webp"].includes(mime))return json({success:false,error:"invalid_image_type"},400);const bytes=b64(tx(b.base64));if(bytes.byteLength>2097152)return json({success:false,error:"image_too_large"},400);const id=crypto.randomUUID(),ext=mime==="image/webp"?"webp":"jpg",path=`${p.academic_year.replace("/","-")}/${e.event_code}/${id}.${ext}`;const {error:up}=await sb.storage.from("activity-photos").upload(path,bytes,{contentType:mime,upsert:false,cacheControl:"86400"});if(up)throw up;const {error:db}=await sb.from("activity_event_photos").insert({id,event_id:e.id,storage_path:path,uploaded_by_account_id:a.id});if(db){await sb.storage.from("activity-photos").remove([path]);throw db}if(!e.report_filled_at)await sb.from("activity_events").update({report_filled_at:now(),report_filled_by_account_id:a.id,updated_by_account_id:a.id,updated_at:now()}).eq("id",e.id);return json({success:true})}
return json({success:false,error:"unknown_action"},400)}catch(err){console.error(err);const m=tx((err as any)?.message);const bad=["invalid_scope","invalid_category","invalid_title","invalid_date","date_outside_period","invalid_pic","invalid_note"];return json({success:false,error:m||"internal_error"},bad.includes(m)?400:m==="period_not_found"?404:500)}});
