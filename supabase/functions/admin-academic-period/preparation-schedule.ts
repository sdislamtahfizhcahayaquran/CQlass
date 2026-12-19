// Staged schedule only. Admin authorization is performed by the parent endpoint.
const T=(v:any)=>String(v??"").trim();
const N=(v:any)=>T(v).toLowerCase().replace(/\s+/g," ");
const DAYS:Record<string,number>={senin:1,selasa:2,rabu:3,kamis:4,jumat:5,sabtu:6};
const time=(v:any)=>{const m=T(v).match(/^([01]\d|2[0-3]):([0-5]\d)$/);return m?m[0]:null};
const overlaps=(a:any,b:any)=>a.start_time<b.end_time&&b.start_time<a.end_time;
async function read(q:any){const r=await q;if(r.error)throw r.error;return r.data||[]}
export function parsePreparationRows(rows:any[],kind:string,classes:any[],teachers:any[],subjects:any[]){
 const out:any[]=[],errors:string[]=[];
 const lookup=(xs:any[],v:any,field:string)=>{const hits=xs.filter(x=>N(x[field])===N(v));return hits.length===1?hits[0]:null};
 if(!Array.isArray(rows)||!rows.length||rows.length>3000)return {rows:out,errors:["Isi 1–3000 baris jadwal."]};
 for(const [i,x] of rows.entries()){
  if(!x||typeof x!=="object"){errors.push("Baris "+(i+2)+": format baris tidak valid.");continue}
  const n=i+2,day=DAYS[N(x.hari)],start=time(x.mulai),end=time(x.selesai),cl=lookup(classes,x.kelas,"name");
  if(!Number.isInteger(day)||!start||!end||end<=start||!cl){errors.push("Baris "+n+": hari, jam, atau kelas tidak valid.");continue}
  if(kind==="kbm"){
   const teacher=lookup(teachers,x.guru,"full_name"),subject=lookup(subjects.filter(z=>Number(z.grade_level)===Number(cl.grade_level)),x.mapel,"name");
   if(!teacher||!subject){errors.push("Baris "+n+": nama guru atau mapel tidak cocok dengan master (sesuai kelas).");continue}
   out.push({class_id:cl.id,class_name:cl.name,day_of_week:day,start_time:start,end_time:end,teacher_id:teacher.id,teacher_name_raw:teacher.full_name,subject_id:subject.id,subject_name_raw:subject.name,activity_type:"teaching",slot_label:start+"–"+end});
  }else{
   const session=Number(x.sesi);
   if(!Number.isInteger(session)||session<1||session>30){errors.push("Baris "+n+": sesi Tahfizh harus 1–30.");continue}
   out.push({class_id:cl.id,class_name:cl.name,day_of_week:day,start_time:start,end_time:end,session_no:session,team_name:T(x.tim)||null});
  }
 }
 for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++){
  const a=out[i],b=out[j];if(a.day_of_week!==b.day_of_week)continue;
  if(kind==="tahfizh"&&a.class_id===b.class_id&&a.session_no===b.session_no&&N(a.team_name)===N(b.team_name)){errors.push("Sesi Tahfizh ganda: "+a.class_name+" sesi "+a.session_no);continue}
  if(!overlaps(a,b))continue;
  if(kind==="kbm"&&(a.class_id===b.class_id||a.teacher_id===b.teacher_id))errors.push("Bentrok "+a.class_name+" / "+b.class_name+" ("+a.start_time+"–"+b.end_time+").");
  if(kind==="tahfizh"&&a.class_id===b.class_id&&N(a.team_name)===N(b.team_name))errors.push("Bentrok Tahfizh "+a.class_name+" / "+(a.team_name||"tanpa tim"));
 }
 return {rows:out,errors:[...new Set(errors)].slice(0,100)};
}
export async function preparationSchedule(sb:any,unitId:string,b:any){
 const yearId=T(b.academic_year_id),sem=Number(b.semester_no),kind=T(b.kind);
 if(sem!==2||!["kbm","tahfizh"].includes(kind)||!yearId)throw Error("period_invalid");
 const ys=await read(sb.from("academic_years").select("id,name").eq("id",yearId).eq("school_unit_id",unitId).eq("is_active",true));
 const ss=await read(sb.from("semesters").select("semester_no,is_active").eq("academic_year_id",yearId));
 if(ys.length!==1||!ss.some((x:any)=>x.semester_no===1&&x.is_active)||!ss.some((x:any)=>x.semester_no===2&&!x.is_active))throw Error("target_semester_active_or_invalid");
 const table=kind==="kbm"?"class_schedule_entries":"tahfizh_kbm_schedules";
 const [classes,teachers,subjects,current]=await Promise.all([
  read(sb.from("classes").select("id,name,grade_level").eq("academic_year_id",yearId).eq("school_unit_id",unitId).eq("is_active",true)),
  read(sb.from("teachers").select("id,full_name,status").eq("school_unit_id",unitId).eq("status","AKTIF")),
  read(sb.from("subjects").select("id,name,grade_level").eq("school_unit_id",unitId).eq("is_active",true)),
  (async()=>{let q=sb.from(table).select("id",{count:"exact",head:true}).eq("academic_year_id",yearId).eq("school_unit_id",unitId).eq("semester_no",2).eq("is_active",true);if(kind==="kbm")q=q.eq("activity_type","teaching");const r=await q;if(r.error)throw r.error;return r.count||0})()
 ]);
 const base={success:true,academic_year:ys[0].name,semester_no:2,current_count:current,classes,teachers,subjects};
 if(b.action==="preparation_schedule_status")return base;
 const result=parsePreparationRows(b.rows,kind,classes,teachers,subjects);
 const missing=classes.filter((c:any)=>!result.rows.some((x:any)=>x.class_id===c.id)).map((c:any)=>c.name);
 const warnings=missing.length?["Belum ada jadwal untuk: "+missing.join(", ")]:[];
 if(kind==="kbm"){
  const as=await read(sb.from("teacher_subject_assignments").select("class_id,subject_id,teacher_id").eq("academic_year_id",yearId).eq("semester_no",2).eq("is_active",true).limit(3000));
  const unmatched=result.rows.filter(x=>!as.some((a:any)=>a.class_id===x.class_id&&a.subject_id===x.subject_id&&a.teacher_id===x.teacher_id));
  if(unmatched.length)warnings.push(unmatched.length+" slot belum cocok dengan penugasan guru Semester 2. Sesuaikan penugasan sebelum aktivasi.");
 }
 if(b.action==="preparation_schedule_preview")return {...base,...result,warnings,missing};
 if(result.errors.length)throw Error("jadwal_tidak_valid");
 if(missing.length)throw Error("jadwal_belum_lengkap");
 if(current&&!b.replace_existing)throw Error("target_schedule_not_empty");
 // Recheck the inactive target inside the transaction. No changes to active semester.
 const q=await sb.rpc("cq_apply_inactive_schedule_v1",{p_unit:unitId,p_year:yearId,p_kind:kind,p_rows:result.rows,p_expected_count:Number(b.expected_count),p_replace:b.replace_existing===true});
 if(q.error)throw q.error;
 return {...base,inserted:q.data,warnings};
}
