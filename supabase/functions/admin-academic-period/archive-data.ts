// CQlass: archive export, read-only, limited to Admin/Pimpinan and a validated SD period.
const PAGE=250;
type Spec={title:string,table:string,fields:string,order:string[],scope?:"classDate"|"teacherDate"|"classRange"|"session",date?:string,end?:string};
const spec=(title:string,table:string,fields:string,order=["id"],extra:Partial<Spec>={}):Spec=>({title,table,fields,order,...extra});
export const CATALOG:Record<string,Spec[]>={
 akademik:[
  spec("Daftar Siswa","student_enrollments","student_id,class_id,is_active",["student_id","class_id"]),
  spec("TP","learning_objectives","id,subject_id,grade_level,code,description,sort_order,kktp,is_active"),
  spec("Nilai","academic_scores","id,student_id,class_id,subject_id,teacher_id,learning_objective_id,assessment_type,score,deleted_at"),
  spec("Isi Rapor Semester","semester_report_entries","student_id,class_id,data,version,updated_at",["student_id"]),
  spec("Riwayat Nilai","academic_score_history_report","id,class_name,student_name,nis,teacher_name,subject_name,component,event_type,changed_at,old_score,new_score,deleted_at"),
  spec("Kategori Vocabulary","bilingual_vocabulary_categories","class_id,category_no,category_name,target_count",["class_id","category_no"]),
  spec("Vocabulary","bilingual_vocabulary_progress","class_id,student_id,category_no,mastered_count,updated_at",["class_id","student_id","category_no"]),
  spec("Log PjBL","pjbl_logs","id,class_id,week_no,logged_at,planned_activity,actual_activity,obstacle,suggestion,recorded_by_name,weekly_score,photo_path"),
  spec("Nilai PjBL","pjbl_weekly_scores","class_id,student_id,week_no,score,recorded_at,recorded_by_name",["class_id","student_id","week_no"]),
  spec("Badal Mapel","teacher_substitution_assignments","id,class_id,subject_id,work_date,original_teacher_id,substitute_teacher_id,start_time,end_time,reason,status"),
  spec("RPP","rpp_submissions","id,teacher_id,class_id,subject_id,original_filename,storage_bucket,storage_path,mime_type,file_size,uploaded_at,upload_status,content_status",["id"],{scope:"classDate",date:"uploaded_at"}),
  spec("Target LP","school_lp_targets","id,grade_level,subject_id,week_no,period_label,period_start,period_end,target_type,target_text,require_rpp,is_active"),
  spec("Timeline PjBL","pjbl_timeline","id,grade_level,week_no,date_text,project_name,phase,activity,is_school_agenda")
 ],
 kesiswaan:[
  spec("Daftar Siswa","student_enrollments","student_id,class_id,is_active",["student_id","class_id"]),
  spec("Absensi Arsip","morning_talk_attendance_history","id,student_id,class_id,attendance_date,status,source_name,source_class_name",["id"],{scope:"classDate",date:"attendance_date"}),
  spec("Sesi Absensi","morning_talk_sessions","id,class_id,attendance_date",["id"],{scope:"classDate",date:"attendance_date"}),
  spec("Absensi Harian","morning_talk_attendance","id,session_id,student_id,status,note",["id"],{scope:"session"}),
  spec("Reward","student_rewards","id,student_id,class_id,reward_date,category,reward_name,points,note,is_verified,is_deleted",["id"],{scope:"classDate",date:"reward_date"}),
  spec("Pelanggaran dan Terlambat","discipline_incidents","id,student_id,class_id,incident_date,category,violation_name,points,note,recorded_by_name,is_deleted",["id"],{scope:"classDate",date:"incident_date"}),
  spec("Masalah Siswa","student_case_notes","id,student_id,class_id,incident_date,category,attention_level,main_problem,summary,final_suggestion,status,student_affairs_follow_up,is_deleted",["id"],{scope:"classDate",date:"incident_date"}),
  spec("Catatan Kesiswaan","student_affairs_records","id,student_id,class_id,record_type,record_date,title,description,follow_up,status,is_deleted",["id"],{scope:"classDate",date:"record_date"}),
  spec("Prestasi","student_achievements","id,student_id,class_id,achievement_date,achievement_name,competition_name,level,rank_title,category,status,is_deleted",["id"],{scope:"classDate",date:"achievement_date"}),
  spec("Finalisasi Kehadiran","attendance_report_finalization","id,class_id,student_id,period_start,period_end,present_count,late_count,sick_count,excused_count,unexcused_count,validation_status,note,validated_at"),
  spec("Sumber Kehadiran","attendance_report_source_selection","id,class_id,period_start,period_end,source_mode,selected_at")
 ],
 quran:[
  spec("Daftar Siswa","student_enrollments","student_id,class_id,is_active",["student_id","class_id"]),
  spec("Capaian Bulanan","tahfizh_monthly_uploads","id,student_id,class_id,month_no,musyrif,target_kelas,target_lp,target_bulan,surah,capaian_bulan,total_capaian,persen,status,juz,kuadran"),
  spec("Laporan Bulanan","tahfizh_monthly_reports","id,student_id,class_id,period_start,period_end,target_bulan,pencapaian_akhir,juz,tilawah_bbq",["id"],{scope:"classRange",date:"period_start",end:"period_end"}),
  spec("Peserta UKJ","tahfizh_ukj_participants","id,student_id,class_id,exam_type,juz,status,attempts,note"),
  spec("Nilai UKJ","tahfizh_ukj_scores","id,student_id,class_id,exam_type,juz,tanggal,penguji_name,predikat,keputusan_penguji,catatan"),
  spec("Badal Tahfizh","tahfizh_substitution_assignments","id,class_id,work_date,original_teacher_id,substitute_name,substitute_type,start_time,end_time,reason,status"),
  spec("Progres Tahfizh","tahfizh_student_progress","id,student_id,class_id,period_type,target_lp,surah_awal,bt,bp,surat_akhir,juz,kuadran,tilawah,hal,ukj,keterangan"),
  spec("Progres Bulanan","tahfizh_monthly_progress","id,student_id,class_id,report_month,target_lp,surah_awal,bt,bp,surat_akhir,juz,kuadran,tilawah,hal,ukj,keterangan,teacher_name"),
  spec("Laporan PTS","tahfizh_pts_reports","id,student_id,class_id,period_type,guru_halaqah,materi_hafalan,lp_tahfizh,realisasi_saat_ini,prestasi_tahfizh,jumlah_surat,jumlah_baris,jumlah_ayat,jumlah_baris_lp,persentase,mengikuti_kenaikan_juz"),
  spec("Tindak Lanjut","tahfizh_student_followups","id,student_id,status,issue,action_plan,kabid_note,followup_date"),
  spec("Permintaan UKJ","tahfizh_ukj_requests","id,student_id,class_id,request_status,requested_at,scheduled_date,teacher_note,kabid_note,completed_at")
 ],
 kegiatan:[
  spec("Daftar Siswa","student_enrollments","student_id,class_id,is_active",["student_id","class_id"]),
  spec("Nilai Ekskul","extracurricular_assessments","id,student_id,extracurricular_id,assessment_period,activity_grade,skill_grade,competition_grade,final_score,final_rating,final_remarks"),
  spec("Ekskul Eksternal","extracurricular_external_students","id,student_id,activity_name,institution_name,is_active"),
  spec("Nilai Ekskul Eksternal","extracurricular_external_assessments","id,student_id,external_student_id,assessment_period,activity_grade,skill_grade,competition_grade"),
  spec("Kegiatan Sekolah","school_activity_matrix_marks","class_id,student_id,activity_code,participated,grade,updated_at",["class_id","student_id","activity_code"]),
  spec("Agenda Kegiatan","activity_events","id,category,planned_date,actual_date,scope_label,status,report_filled_at"),
  spec("Market Day","market_day_reports","id,class_id,data,status,version,updated_at"),
  spec("Nilai Pramuka","pramuka_assessments","id,student_id,class_id,grade,version,updated_at"),
  spec("Sesi Kegiatan","school_activity_sessions","id,activity_code,class_id,session_date,notes"),
  spec("Kalender Kegiatan","school_calendar_events","id,start_date,end_date,title,category,affects_school_day,school_day_override,notes,is_active"),
  spec("Invoice Ekskul","extracurricular_invoices","id,invoice_no,extracurricular_id,extracurricular_name,date_from,date_to,total,snapshot,status,created_at,voided_at"),
  spec("Siswa Tidak Ikut Ekskul","extracurricular_nonparticipants","id,student_id,notes,updated_at"),
  spec("Status Ekskul","extracurricular_status_overrides","id,student_id,status,activity_name,notes,updated_at"),
  spec("Data Impor Ekskul","extracurricular_raw_entries","id,extracurricular_name,coach_name,group_label,student_name,class_name,status,issue_detail,matched_extracurricular_id,matched_student_id,processed_at")
 ],
 hrd:[
  spec("Jam Mengajar","teacher_timesheet_teaching_entries","teacher_id,work_date,jp",["id"],{scope:"teacherDate",date:"work_date"}),
  spec("Timesheet Aktivitas","teacher_timesheet_activities","id,teacher_id,work_date,start_time,end_time,activity,note",["id"],{scope:"teacherDate",date:"work_date"}),
  spec("Badal Mapel","teacher_substitution_assignments","id,work_date,class_id,subject_id,original_teacher_id,substitute_teacher_id,start_time,end_time,reason,status"),
  spec("Badal Tahfizh","tahfizh_substitution_assignments","id,work_date,class_id,original_teacher_id,substitute_name,start_time,end_time,reason,status"),
  spec("Promo Socmed","employee_promotion_reports","id,teacher_id,activity_date,title,description,created_at",["id"],{scope:"teacherDate",date:"activity_date"}),
  spec("Jaga UKS","uks_duty_reports","id,teacher_id,duty_date,shift_no,scheduled_start,scheduled_end,captured_at",["id"],{scope:"teacherDate",date:"duty_date"})
 ]
};
const T=(x:unknown)=>String(x??"").trim();
const validDay=(x:string)=>/^\d{4}-\d{2}-\d{2}$/.test(x);
const fail=(error:string,status=400)=>({success:false,error,status});
async function rows(q:any){const {data,error}=await q;if(error)throw Error(error.message||"archive_query_failed");return data||[]}
export function canArchive(user:any){return !!user&&Array.isArray(user.roles)&&user.roles.some((x:string)=>["admin","pimpinan"].includes(x))}
export function listCatalog(){return Object.entries(CATALOG).map(([key,datasets])=>({key,datasets:datasets.map((d,i)=>({index:i,title:d.title}))}))}
async function all(q:any){const result=[];for(let from=0;;from+=PAGE){const part=await rows(q.range(from,from+PAGE-1));result.push(...part);if(part.length<PAGE)return result}}
export async function archivePeriods(db:any){
 const u=(await rows(db.from("school_units").select("id").eq("code","SD").limit(1)))[0];if(!u)throw Error("school_unit_missing");
 const years=await rows(db.from("academic_years").select("id,name,is_active").eq("school_unit_id",u.id).order("name",{ascending:false}));
 if(!years.length)return [];
 const sem=await rows(db.from("semesters").select("academic_year_id,semester_no,start_date,end_date,is_active").in("academic_year_id",years.map((y:any)=>y.id)).order("semester_no"));
 const activeYear=years.find((y:any)=>y.is_active),activeSem=sem.find((s:any)=>s.academic_year_id===activeYear?.id&&s.is_active);
 if(!activeYear||!activeSem)throw Error("active_period_missing");
 return years.flatMap((y:any)=>sem.filter((s:any)=>s.academic_year_id===y.id&&[1,2].includes(Number(s.semester_no))).map((s:any)=>({academic_year_id:y.id,academic_year:y.name,semester_no:Number(s.semester_no),start_date:s.start_date,end_date:s.end_date,active:y.id===activeYear.id&&s.is_active===true,archived:y.name<activeYear.name||y.name===activeYear.name&&Number(s.semester_no)<Number(activeSem.semester_no),school_unit_id:u.id}))).filter((p:any)=>p.active||p.archived)
}
async function maps(db:any,data:any[]){
 const lookups=[["student_id","students","full_name","Nama Siswa"],["class_id","classes","name","Kelas"],["subject_id","subjects","name","Mapel"],["teacher_id","teachers","full_name","Nama Guru"],["original_teacher_id","teachers","full_name","Guru Asal"],["substitute_teacher_id","teachers","full_name","Guru Badal"],["extracurricular_id","extracurriculars","name","Ekskul"]];
 const out:Record<string,Record<string,string>>={};
 await Promise.all(lookups.map(async ([key,table,label,header])=>{
  const ids=[...new Set(data.map(x=>x[key]).filter(Boolean))];
  if(!ids.length)return;
  const found:any[]=[];for(let i=0;i<ids.length;i+=100)found.push(...await rows(db.from(table).select("id,"+label).in("id",ids.slice(i,i+100))));
  out[key]=Object.fromEntries(found.map((x:any)=>[x.id,x[label]]));
 }));
 return {lookups,out}
}
export async function archivePage(db:any,b:any,user:any){
 if(!canArchive(user))return fail("forbidden",403);
 const category=T(b.category),index=Number(b.dataset),page=Number(b.page??0);
 if(!Object.hasOwn(CATALOG,category)||!Number.isInteger(index)||!CATALOG[category][index]||!Number.isInteger(page)||page<0)return fail("invalid_archive_filter");
 const p=(await archivePeriods(db)).find((x:any)=>x.academic_year_id===T(b.academic_year_id)&&x.semester_no===Number(b.semester_no));
 if(!p)return fail("period_not_available",404);
 const d=CATALOG[category][index];
 let query=db.from(d.table).select(d.fields);
 if(!d.scope)query=query.eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no);
 else{
  const end=T(p.end_date),start=T(p.start_date);if(!validDay(start)||!validDay(end)||end<start)return fail("archive_period_dates_missing",409);
  if(d.scope==="teacherDate"){
   const teachers=await all(db.from("teachers").select("id").eq("school_unit_id",p.school_unit_id).order("id"));if(!teachers.length)return {success:true,period:p,headers:d.fields.split(","),rows:[],has_more:false};
   query=query.in("teacher_id",teachers.map((x:any)=>x.id));
  }else{
   const classes=await all(db.from("classes").select("id").eq("academic_year_id",p.academic_year_id).eq("school_unit_id",p.school_unit_id).order("id"));if(!classes.length)return {success:true,period:p,headers:d.fields.split(","),rows:[],has_more:false};
   if(d.scope==="session"){
    // Page attendance by a bounded list of sessions; no arbitrary session ID supplied by client.
    const session=Number(b.session??0);if(!Number.isInteger(session)||session<0)return fail("invalid_archive_filter");
    const batch=100;
    const sessions=await rows(db.from("morning_talk_sessions").select("id").in("class_id",classes.map((c:any)=>c.id)).gte("attendance_date",start).lte("attendance_date",end).order("id").range(session*batch,session*batch+batch-1));
    if(!sessions.length)return {success:true,period:p,headers:d.fields.split(","),rows:[],has_more:false};
    query=query.in("session_id",sessions.map((x:any)=>x.id));
    const data=await rows(query.order("id").range(page*PAGE,page*PAGE+PAGE-1));
    const m=await maps(db,data);
    const keys=d.fields.split(","),names=m.lookups.filter(([k])=>keys.includes(k));
    return {success:true,period:p,headers:[...keys,...names.map(x=>x[3])],rows:data.map((x:any)=>[...keys.map(k=>x[k]??null),...names.map(([k])=>m.out[k]?.[x[k]]??null)]),has_more:data.length===PAGE||sessions.length===batch,next_page:data.length===PAGE?page+1:0,next_session:data.length===PAGE?session:session+1};
   }
   query=query.in("class_id",classes.map((x:any)=>x.id));
  }
  const date=d.date!;
  if(date==="uploaded_at")query=query.gte(date,start+"T00:00:00+07:00").lt(date,new Date(Date.parse(end+"T00:00:00Z")+86400000).toISOString().slice(0,10)+"T00:00:00+07:00");
  else query=query.gte(date,start).lte(d.end||date,end);
 }
 for(const col of d.order)query=query.order(col);
 const data=await rows(query.range(page*PAGE,page*PAGE+PAGE-1)),m=await maps(db,data);
 const keys=d.fields.split(","),names=m.lookups.filter(([k])=>keys.includes(k));
 return {success:true,period:p,headers:[...keys,...names.map(x=>x[3])],rows:data.map((x:any)=>[...keys.map(k=>x[k]??null),...names.map(([k])=>m.out[k]?.[x[k]]??null)]),has_more:data.length===PAGE,next_page:page+1,next_session:0};
}
