-- Rapor Kegiatan: ceklis menjadi nilai A/B/C/D. Ceklis lama -> B, tanpa ceklis -> D.
-- participated tidak diubah (A/B/C = ikut, D = tidak ikut) sehingga hitungan rapor PTS tetap sama.
alter table public.school_activity_matrix_marks add column if not exists grade text
  constraint school_activity_matrix_marks_grade_check check (grade in ('A','B','C','D'));
update public.school_activity_matrix_marks set grade = case when participated then 'B' else 'D' end where grade is null;
