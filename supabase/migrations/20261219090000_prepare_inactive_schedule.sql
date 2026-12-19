-- Only for preparation of inactive Semester 2. Nothing is activated here.
create or replace function public.cq_apply_inactive_schedule_v1(
 p_unit uuid,p_year uuid,p_kind text,p_rows jsonb,p_expected_count int,p_replace boolean
) returns int language plpgsql security invoker set search_path=public,pg_temp as $$
declare n int; written int;
begin
 perform 1 from school_units where id=p_unit for update;
 if not found then raise exception 'school_unit_missing'; end if;
 perform 1 from academic_years where id=p_year and school_unit_id=p_unit and is_active for update;
 if not found then raise exception 'period_invalid'; end if;
 perform 1 from semesters where academic_year_id=p_year and semester_no=1 and is_active for update;
 if not found then raise exception 'period_changed'; end if;
 perform 1 from semesters where academic_year_id=p_year and semester_no=2 and not is_active for update;
 if not found then raise exception 'target_semester_active_or_invalid'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 3000 then
   raise exception 'invalid_rows';
 end if;
 if p_kind='kbm' then
   select count(*) into n from class_schedule_entries where school_unit_id=p_unit and academic_year_id=p_year and semester_no=2 and is_active and activity_type='teaching';
   if n is distinct from p_expected_count or (n>0 and p_replace is distinct from true) then raise exception 'target_schedule_changed'; end if;
   update class_schedule_entries set is_active=false,updated_at=now()
    where school_unit_id=p_unit and academic_year_id=p_year and semester_no=2 and is_active and activity_type='teaching';
   insert into class_schedule_entries(school_unit_id,academic_year_id,semester_no,class_id,day_of_week,start_time,end_time,subject_id,subject_name_raw,teacher_id,teacher_name_raw,activity_type,slot_label,is_active)
   select p_unit,p_year,2,r.class_id,r.day_of_week,r.start_time,r.end_time,r.subject_id,r.subject_name_raw,r.teacher_id,r.teacher_name_raw,'teaching',r.slot_label,true
   from jsonb_to_recordset(p_rows) as r(class_id uuid,day_of_week int,start_time time,end_time time,subject_id uuid,subject_name_raw text,teacher_id uuid,teacher_name_raw text,slot_label text);
 elsif p_kind='tahfizh' then
   select count(*) into n from tahfizh_kbm_schedules where school_unit_id=p_unit and academic_year_id=p_year and semester_no=2 and is_active;
   if n is distinct from p_expected_count or (n>0 and p_replace is distinct from true) then raise exception 'target_schedule_changed'; end if;
   update tahfizh_kbm_schedules set is_active=false where school_unit_id=p_unit and academic_year_id=p_year and semester_no=2 and is_active;
   insert into tahfizh_kbm_schedules(school_unit_id,academic_year_id,semester_no,day_of_week,session_no,start_time,end_time,class_id,team_name,is_active)
   select p_unit,p_year,2,r.day_of_week,r.session_no,r.start_time,r.end_time,r.class_id,r.team_name,true
   from jsonb_to_recordset(p_rows) as r(class_id uuid,day_of_week int,session_no int,start_time time,end_time time,team_name text);
 else raise exception 'invalid_kind';
 end if;
 get diagnostics written = row_count;
 return written;
end;
$$;
revoke all on function public.cq_apply_inactive_schedule_v1(uuid,uuid,text,jsonb,int,boolean) from public,anon,authenticated;
grant execute on function public.cq_apply_inactive_schedule_v1(uuid,uuid,text,jsonb,int,boolean) to service_role;
