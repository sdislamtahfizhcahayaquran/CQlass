-- Ranking akademik dua periode (PTS dan ASAS), semester aktif.
-- PTS  : nilai = Tugas 25% + TP 75% (Tugas dan TP yang sudah terisi).
-- ASAS : nilai = Tugas 10% + TP 30% + WWP 20% + ASAS 40% (rumus rapor; WWP dari walas, cadangan WWP lama mapel).
-- Nilai dibulatkan seperti nilai rapor: akhiran 4/9 naik 1, minimal 77, maksimal 96. Nilai sama = ranking sama.
-- Ranking dihitung untuk satu sekolah, satu angkatan, dan per kelas. Per siswa (jumlah semua mapel) hanya untuk siswa
-- yang semua mapelnya sudah bernilai; per mapel dihitung untuk setiap siswa yang mapelnya bernilai.
-- Fungsi academic_ranking_report_final (dipakai Academic Star di rapor) tidak diubah.
create or replace function public.academic_ranking_v3(p_period text default 'ASAS')
returns jsonb
language sql
stable
security definer
set search_path to 'public'
set enable_nestloop to 'off'
as $function$
with per as (
  select case when upper(coalesce(p_period,'ASAS'))='PTS' then 'PTS' else 'ASAS' end p
), y as (
  select id,name from academic_years where is_active=true order by created_at desc limit 1
), sm as (
  select semester_no from semesters where academic_year_id=(select id from y) and is_active=true limit 1
), cls as (
  select id,name,grade_level from classes where academic_year_id=(select id from y) and is_active=true and grade_level between 1 and 6
), enr as (
  select e.student_id,e.class_id,c.name class_name,c.grade_level,s.full_name student_name
  from student_enrollments e join cls c on c.id=e.class_id join students s on s.id=e.student_id
  where e.academic_year_id=(select id from y) and e.semester_no=(select semester_no from sm) and e.is_active=true and upper(coalesce(s.status,''))='AKTIF'
), sc as (
  select a.student_id,a.class_id,a.subject_id,a.assessment_type,a.learning_objective_id,a.score
  from academic_scores a join enr e on e.student_id=a.student_id and e.class_id=a.class_id
  where a.academic_year_id=(select id from y) and a.semester_no=(select semester_no from sm)
    and a.deleted_at is null and a.score is not null
    and (a.assessment_type in ('TP','ASAS','WWP') or a.assessment_type like 'TUGAS\_%')
), tpn as (
  select class_id,subject_id,count(distinct learning_objective_id) n from sc where assessment_type='TP' group by 1,2
), ss as (
  select student_id,class_id,subject_id,
    avg(score) filter(where assessment_type like 'TUGAS\_%') tugas,
    avg(score) filter(where assessment_type='TP') tp,
    count(distinct learning_objective_id) filter(where assessment_type='TP') tp_n,
    max(score) filter(where assessment_type='ASAS') asas,
    avg(score) filter(where assessment_type='WWP') wwp_lama
  from sc group by 1,2,3
), wwp as (
  select e.student_id,
    case when r.w ~ '^[0-9]+([.,][0-9]+)?$' then replace(r.w,',','.')::numeric end w
  from enr e
  left join lateral (
    select trim(x.data->>'wwp') w from semester_report_entries x
    where x.student_id=e.student_id and x.academic_year_id=(select id from y) and x.semester_no=(select semester_no from sm)
    order by x.updated_at desc limit 1
  ) r on true
), murni as (
  select s.student_id,s.class_id,s.subject_id,
    case when (select p from per)='PTS' then
      case when s.tugas is not null and s.tp_n>=1 then s.tugas*.25+s.tp*.75 end
    else
      case when s.tugas is not null and s.tp_n>0 and s.tp_n>=coalesce(t.n,0) and s.asas is not null
                and coalesce(w.w,s.wwp_lama) is not null
           then s.tugas*.10+s.tp*.30+coalesce(w.w,s.wwp_lama)*.20+s.asas*.40 end
    end m
  from ss s left join tpn t on t.class_id=s.class_id and t.subject_id=s.subject_id left join wwp w on w.student_id=s.student_id
), graded as (
  select student_id,class_id,subject_id,
    least(96,greatest(77,case when mod(round(m)::int,10) in (4,9) then round(m)::int+1 else round(m)::int end)) nilai
  from murni where m is not null
), exp as (
  select distinct e.grade_level,g.subject_id from graded g join enr e on e.student_id=g.student_id and e.class_id=g.class_id
), subj as (
  select e.student_id,e.class_id,e.class_name,e.grade_level,e.student_name,x.subject_id,sb.name subject_name,lower(trim(sb.name)) subject_key,g.nilai
  from enr e join exp x on x.grade_level=e.grade_level join subjects sb on sb.id=x.subject_id
  left join graded g on g.student_id=e.student_id and g.class_id=e.class_id and g.subject_id=x.subject_id
), mr as (
  select s.*,
    rank() over(partition by subject_key order by nilai desc)::int rs,
    rank() over(partition by grade_level,subject_id order by nilai desc)::int rg,
    rank() over(partition by class_id,subject_id order by nilai desc)::int rc
  from subj s where nilai is not null
), stu as (
  select student_id,class_id,class_name,grade_level,student_name,
    coalesce(sum(nilai),0)::int total,
    coalesce(round(avg(nilai)::numeric,2),0) average,
    count(nilai)::int subject_count,count(*)::int expected_subject_count,
    count(nilai)=count(*) and count(*)>0 complete,
    coalesce(jsonb_agg(subject_name order by subject_name) filter(where nilai is null),'[]'::jsonb) missing_subjects
  from subj group by 1,2,3,4,5
), rk as (
  select c.student_id,
    rank() over(order by c.average desc)::int school_rank,
    rank() over(partition by c.grade_level order by c.total desc)::int grade_rank,
    rank() over(partition by c.class_id order by c.total desc)::int class_rank,
    count(*) over()::int school_n,
    count(*) over(partition by c.grade_level)::int grade_n,
    count(*) over(partition by c.class_id)::int class_n
  from stu c where c.complete
), sj as (
  select student_id,jsonb_agg(jsonb_build_object('id',subject_id,'n',subject_name,'k',subject_key,'v',nilai,'rs',rs,'rg',rg,'rc',rc) order by subject_name) scores
  from mr group by 1
)
select jsonb_build_object(
  'success',true,
  'period',(select p from per),
  'academic_year',(select name from y),
  'semester_no',(select semester_no from sm),
  'ranking_basis',case when (select p from per)='PTS' then 'PTS_TUGAS_25_TP_75' else 'ASAS_TUGAS_10_TP_30_WWP_20_ASAS_40' end,
  'formula',case when (select p from per)='PTS' then 'Tugas 25% + TP 75%' else 'Tugas 10% + TP 30% + WWP 20% + ASAS 40%' end,
  'classes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'grade_level',grade_level) order by grade_level,name) from cls),'[]'::jsonb),
  'rows',coalesce((
    select jsonb_agg(jsonb_build_object(
      'student_id',s.student_id,'student_name',s.student_name,'class_id',s.class_id,'class_name',s.class_name,'grade_level',s.grade_level,
      'total',s.total,'average',s.average,'subject_count',s.subject_count,'expected_subject_count',s.expected_subject_count,
      'complete',s.complete,'missing_subjects',s.missing_subjects,
      'school_rank',k.school_rank,'grade_rank',k.grade_rank,'class_rank',k.class_rank,
      'school_n',k.school_n,'grade_n',k.grade_n,'class_n',k.class_n,
      'subject_scores',coalesce(j.scores,'[]'::jsonb)
    ) order by s.grade_level,s.class_name,s.student_name)
    from stu s left join rk k on k.student_id=s.student_id left join sj j on j.student_id=s.student_id
  ),'[]'::jsonb)
)
$function$;
revoke all on function public.academic_ranking_v3(text) from public, anon, authenticated;
grant execute on function public.academic_ranking_v3(text) to service_role;
