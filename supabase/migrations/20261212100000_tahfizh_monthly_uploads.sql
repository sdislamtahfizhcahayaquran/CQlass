-- Capaian tahfizh bulanan hasil upload Excel dari aplikasi tahfizh (sheet "Data Individu").
-- Diunggah Admin / Kabid Qur'an (bukan guru tahfizh/partner) di menu "Upload Data Tahfizh".
-- Rapor Semester memakai bulan terakhir dalam semester untuk Bintang Tahfizh (persen > 1 = di atas 100% target LP).
-- Terpisah dari tahfizh_monthly_progress (baseline laporan bulanan lama, format berbeda, dipakai dashboard).
create table if not exists public.tahfizh_monthly_uploads (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  semester_no smallint not null check (semester_no in (1,2)),
  month_no smallint not null check (month_no between 1 and 12),
  musyrif text,
  target_kelas numeric,
  target_lp numeric,
  target_bulan numeric,
  surah text,
  capaian_bulan numeric,
  total_capaian numeric,
  zona text,
  persen numeric,
  status text,
  juz text,
  kuadran text,
  source_file text,
  uploaded_by uuid,
  updated_at timestamptz not null default now(),
  unique (student_id, academic_year_id, month_no)
);
create index if not exists tahfizh_monthly_uploads_period_idx on public.tahfizh_monthly_uploads (academic_year_id, semester_no, month_no);
alter table public.tahfizh_monthly_uploads enable row level security;
-- Only Edge Functions (service role) read and write this table.
revoke all on public.tahfizh_monthly_uploads from anon, authenticated;
