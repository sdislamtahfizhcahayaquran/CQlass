-- Pindahkan WWP yang terlanjur diisi guru per mapel ke WWP walas (Input Rapor Semester).
-- Hanya untuk siswa yang WWP walasnya masih kosong; nilai walas yang sudah ada tidak diubah.
-- Bila satu siswa punya WWP berbeda di beberapa mapel, dipakai rata-ratanya (2 desimal).
-- version dinaikkan agar walas yang sedang membuka halaman diminta muat ulang, bukan menimpa.
with w as (
  select academic_year_id, semester_no, student_id,
         (array_agg(class_id order by updated_at desc))[1] as class_id,
         round(avg(score)::numeric, 2) as wwp
  from academic_scores
  where assessment_type = 'WWP' and deleted_at is null and score is not null
  group by 1, 2, 3
),
upd as (
  update semester_report_entries e
     set data = e.data || jsonb_build_object('wwp', w.wwp),
         version = e.version + 1,
         updated_at = now()
    from w
   where e.academic_year_id = w.academic_year_id
     and e.semester_no = w.semester_no
     and e.student_id = w.student_id
     and coalesce(e.data->>'wwp', '') = ''
  returning e.student_id
)
insert into semester_report_entries (student_id, class_id, academic_year_id, semester_no, data, version, updated_by, updated_at)
select w.student_id, w.class_id, w.academic_year_id, w.semester_no,
       jsonb_build_object('wwp', w.wwp), 1,
       (select e2.updated_by from semester_report_entries e2
         where e2.class_id = w.class_id and e2.academic_year_id = w.academic_year_id and e2.semester_no = w.semester_no
         order by e2.updated_at desc limit 1),
       now()
  from w
 where not exists (select 1 from semester_report_entries e
                    where e.academic_year_id = w.academic_year_id and e.semester_no = w.semester_no and e.student_id = w.student_id)
   and exists (select 1 from semester_report_entries e2
                where e2.class_id = w.class_id and e2.academic_year_id = w.academic_year_id and e2.semester_no = w.semester_no);
