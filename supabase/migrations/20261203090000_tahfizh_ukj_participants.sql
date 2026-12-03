-- CQlass: Daftar peserta UKJ / Komprehensif + tracking status (Kabid Qur'an)
-- Menggantikan "data UKJ.xlsx": siapa yang akan ujian, juz berapa, dan hasil terakhirnya.

create table if not exists tahfizh_ukj_participants (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  semester_no smallint not null check (semester_no in (1, 2)),
  student_id uuid not null references students(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  exam_type text not null default 'ukj' check (exam_type in ('ukj', 'komprehensif')),
  juz text not null,
  status text not null default 'menunggu' check (status in ('menunggu', 'lulus', 'mengulang', 'tidak_lulus')),
  latest_score_id uuid references tahfizh_ukj_scores(id) on delete set null,
  attempts smallint not null default 0,
  note text,
  registered_by_account_id uuid references user_accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_tahfizh_ukj_participants_student_juz
  on tahfizh_ukj_participants(academic_year_id, semester_no, student_id, exam_type, juz);
create index if not exists idx_tahfizh_ukj_participants_period
  on tahfizh_ukj_participants(academic_year_id, semester_no, status);

-- Nilai ujian ikut dicatat periodenya agar rekap per semester tepat
alter table tahfizh_ukj_scores add column if not exists academic_year_id uuid references academic_years(id) on delete set null;
alter table tahfizh_ukj_scores add column if not exists semester_no smallint;
create index if not exists idx_tahfizh_ukj_scores_period on tahfizh_ukj_scores(academic_year_id, semester_no);

-- Isi periode nilai lama berdasarkan tahun ajaran yang memuat tanggal ujiannya
update tahfizh_ukj_scores s
   set academic_year_id = y.id,
       semester_no = case when extract(month from s.tanggal) between 7 and 12 then 1 else 2 end
  from academic_years y
 where s.academic_year_id is null
   and y.is_active;

-- RLS: akses hanya lewat service role di edge function
alter table tahfizh_ukj_participants enable row level security;
