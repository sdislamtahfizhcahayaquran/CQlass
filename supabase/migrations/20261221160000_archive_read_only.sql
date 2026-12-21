-- Archive guard for CQlass records. No copying/deleting of data.
-- Past means strictly before the school unit's active year and semester.
-- Future setup is not an archive. Active inputs and prepare_semester remain available.
begin;

create or replace function public.cq_archive_past_period_v1(p_year uuid,p_sem integer)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce(exists(
  select 1 from public.academic_years y
  join public.academic_years ay on ay.school_unit_id=y.school_unit_id and ay.is_active
  join public.semesters asem on asem.academic_year_id=ay.id and asem.is_active
  where y.id=p_year and p_sem in (1,2)
    and (y.name<ay.name or (y.name=ay.name and p_sem<asem.semester_no))
 ),false)
$$;

create or replace function public.cq_archive_is_locked_v1(r jsonb,scope text,date_key text)
returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
declare unit_id uuid; year_id uuid; sem integer; d date; parent jsonb;
begin
 if scope='period' then
  year_id:=nullif(r->>'academic_year_id','')::uuid;
  sem:=nullif(r->>'semester_no','')::integer;
  return public.cq_archive_past_period_v1(year_id,sem);
 elsif scope='session' then
  select to_jsonb(s) into parent from public.morning_talk_sessions s where s.id=(r->>'session_id')::uuid;
  return public.cq_archive_is_locked_v1(parent,'class_date','attendance_date');
 elsif scope='event' then
  select to_jsonb(e) into parent from public.activity_events e where e.id=(r->>'event_id')::uuid;
  return public.cq_archive_is_locked_v1(parent,'period','');
 elsif scope='class_date' then
  select c.school_unit_id into unit_id from public.classes c where c.id=nullif(r->>'class_id','')::uuid;
 elsif scope='teacher_date' then
  select t.school_unit_id into unit_id from public.teachers t where t.id=nullif(r->>'teacher_id','')::uuid;
 else
  raise exception 'invalid_archive_guard';
 end if;
 if unit_id is null or nullif(r->>date_key,'') is null then return false; end if;
 -- Date-only values and timestamptz uploads both use WIB.
 if length(r->>date_key)=10 then d:=(r->>date_key)::date;
 else d:=((r->>date_key)::timestamptz at time zone 'Asia/Jakarta')::date;end if;
 return exists(select 1 from public.academic_years y
  join public.semesters s on s.academic_year_id=y.id
  where y.school_unit_id=unit_id and d between s.start_date and s.end_date
    and public.cq_archive_past_period_v1(y.id,s.semester_no));
end
$$;

create or replace function public.cq_archive_guard_v1()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 -- Check OLD and NEW independently, preventing deletion or relabelling to the active semester.
 if tg_op<>'INSERT' then
  if public.cq_archive_is_locked_v1(to_jsonb(old),tg_argv[0],coalesce(tg_argv[1],'')) then
   raise exception 'archive_read_only' using errcode='P0001';
  end if;
 end if;
 if tg_op<>'DELETE' then
  if public.cq_archive_is_locked_v1(to_jsonb(new),tg_argv[0],coalesce(tg_argv[1],'')) then
   raise exception 'archive_read_only' using errcode='P0001';
  end if;
 end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end
$$;
revoke all on function public.cq_archive_past_period_v1(uuid,integer) from public,anon,authenticated;
revoke all on function public.cq_archive_is_locked_v1(jsonb,text,text) from public,anon,authenticated;
revoke all on function public.cq_archive_guard_v1() from public,anon,authenticated;

-- Attach only to expressly period-scoped data and date-based records used in the archive.
-- Schema mismatches abort deployment rather than silently misclassify records.
do $$
declare t text; r record;
begin
 foreach t in array array[
  'academic_scores','learning_objectives','student_enrollments','semester_report_entries',
  'bilingual_vocabulary_categories','bilingual_vocabulary_progress','pjbl_logs','pjbl_weekly_scores',
  'teacher_substitution_assignments','tahfizh_substitution_assignments','tahfizh_monthly_uploads',
  'tahfizh_ukj_participants','tahfizh_ukj_scores','extracurricular_assessments',
  'extracurricular_external_students','extracurricular_external_assessments',
  'school_activity_matrix_marks','activity_events','school_lp_targets','tahfizh_monthly_progress',
  'attendance_report_finalization','attendance_report_source_selection','market_day_reports','pjbl_timeline',
  'pramuka_assessments','tahfizh_pts_reports','tahfizh_student_followups','tahfizh_student_progress','tahfizh_ukj_requests',
  'extracurricular_invoices','extracurricular_nonparticipants','extracurricular_raw_entries','extracurricular_status_overrides',
  'school_activity_sessions','school_calendar_events','class_effective_days','report_config'
 ] loop
  if not exists(select 1 from information_schema.columns where table_schema='public' and table_name=t and column_name='academic_year_id')
    or not exists(select 1 from information_schema.columns where table_schema='public' and table_name=t and column_name='semester_no')
  then raise exception 'archive_period_schema_missing: %',t; end if;
  execute format('drop trigger if exists cq_archive_read_only on public.%I',t);
  execute format('create trigger cq_archive_read_only before insert or update or delete on public.%I for each row execute function public.cq_archive_guard_v1(%L,%L)',t,'period','');
 end loop;
 for r in select * from (values
  ('morning_talk_sessions','class_date','attendance_date'),
  ('morning_talk_attendance_history','class_date','attendance_date'),
  ('morning_talk_attendance','session',''),
  ('discipline_incidents','class_date','incident_date'),
  ('student_rewards','class_date','reward_date'),
  ('student_case_notes','class_date','incident_date'),
  ('student_affairs_records','class_date','record_date'),
  ('student_achievements','class_date','achievement_date'),
  ('tahfizh_monthly_reports','class_date','period_start'),
  ('rpp_submissions','class_date','uploaded_at'),
  ('teacher_timesheet_teaching_entries','teacher_date','work_date'),
  ('teacher_timesheet_activities','teacher_date','work_date'),
  ('employee_promotion_reports','teacher_date','activity_date'),
  ('uks_duty_reports','teacher_date','duty_date'),
  ('activity_event_participants','event',''),
  ('activity_event_photos','event','')
 ) as x(tab,scope,date_key) loop
  if to_regclass('public.'||r.tab) is null then raise exception 'archive_date_schema_missing: %',r.tab;end if;
  if r.date_key<>'' and not exists(select 1 from information_schema.columns where table_schema='public' and table_name=r.tab and column_name=r.date_key)
  then raise exception 'archive_date_field_missing: %',r.tab;end if;
  execute format('drop trigger if exists cq_archive_read_only on public.%I',r.tab);
  execute format('create trigger cq_archive_read_only before insert or update or delete on public.%I for each row execute function public.cq_archive_guard_v1(%L,%L)',r.tab,r.scope,r.date_key);
 end loop;
end
$$;
commit;
