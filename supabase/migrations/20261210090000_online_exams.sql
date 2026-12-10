-- Ujian Online (CBT) untuk Guru Mapel.
-- Guru membuat soal & ujian lewat CQlass (/admin-academic-period/online-exam, sesi login guru).
-- Siswa mengerjakan di ujian.html dengan NIS + token ujian (tanpa akun); semua akses lewat edge function (service role).
-- Tabel dikunci dari anon/authenticated.

create table if not exists public.online_exams (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  subject_id uuid not null references public.subjects(id),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  semester_no smallint not null check (semester_no in (1,2)),
  class_ids uuid[] not null default '{}',
  title text not null check (char_length(title) between 1 and 200),
  instructions text not null default '',
  duration_minutes integer not null default 60 check (duration_minutes between 5 and 300),
  starts_at timestamptz,
  ends_at timestamptz,
  token text,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  shuffle_questions boolean not null default true,
  shuffle_options boolean not null default true,
  max_violations integer not null default 3 check (max_violations between 1 and 20),
  violation_action text not null default 'lock' check (violation_action in ('lock','submit')),
  show_score boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or starts_at < ends_at)
);
create unique index if not exists online_exams_open_token
  on public.online_exams (token) where status = 'published' and token is not null;
create index if not exists online_exams_teacher on public.online_exams (teacher_id, created_at desc);

create table if not exists public.online_exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.online_exams(id) on delete cascade,
  position integer not null,
  kind text not null check (kind in ('pg','bs','isian','uraian')),
  prompt text not null check (char_length(prompt) between 1 and 5000),
  image_url text,
  options jsonb not null default '[]'::jsonb,
  answer_key jsonb,
  points numeric(6,2) not null default 1 check (points > 0 and points <= 100),
  cognitive_level text check (cognitive_level in ('C1','C2','C3','C4','C5','C6')),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
-- level kognitif (Taksonomi Bloom; C4–C6 = HOTS) dan pengaturan per soal (mis. isian menerima bentuk setara)
alter table public.online_exam_questions add column if not exists cognitive_level text check (cognitive_level in ('C1','C2','C3','C4','C5','C6'));
alter table public.online_exam_questions add column if not exists settings jsonb not null default '{}'::jsonb;
create index if not exists online_exam_questions_exam on public.online_exam_questions (exam_id, position);

create table if not exists public.online_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.online_exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid references public.classes(id),
  session_hash text,
  status text not null default 'in_progress' check (status in ('in_progress','locked','submitted')),
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  submit_reason text,
  last_seen_at timestamptz,
  question_order jsonb not null default '[]'::jsonb,
  option_orders jsonb not null default '{}'::jsonb,
  answers jsonb not null default '{}'::jsonb,
  violation_count integer not null default 0,
  violation_allowance integer not null default 0,
  locked_reason text,
  auto_scores jsonb not null default '{}'::jsonb,
  manual_scores jsonb not null default '{}'::jsonb,
  score numeric(6,2),
  graded_complete boolean not null default false,
  device_info text,
  updated_at timestamptz not null default now(),
  unique (exam_id, student_id)
);
create index if not exists online_exam_attempts_session on public.online_exam_attempts (session_hash);

create table if not exists public.online_exam_events (
  id bigint generated always as identity primary key,
  attempt_id uuid not null references public.online_exam_attempts(id) on delete cascade,
  kind text not null,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists online_exam_events_attempt on public.online_exam_events (attempt_id, created_at);

alter table public.online_exams enable row level security;
alter table public.online_exam_questions enable row level security;
alter table public.online_exam_attempts enable row level security;
alter table public.online_exam_events enable row level security;
revoke all on public.online_exams from anon, authenticated;
revoke all on public.online_exam_questions from anon, authenticated;
revoke all on public.online_exam_attempts from anon, authenticated;
revoke all on public.online_exam_events from anon, authenticated;

-- Pelanggaran dicatat secara atomik agar dua laporan bersamaan tidak saling menimpa.
create or replace function public.online_exam_record_violation(p_attempt uuid, p_kind text, p_detail text)
returns table(out_status text, out_count integer, out_reached boolean)
language plpgsql security definer set search_path = public as $$
declare a record; e record; v_limit integer; v_reached boolean;
begin
  select * into a from online_exam_attempts where id = p_attempt for update;
  if not found then raise exception 'attempt_not_found'; end if;
  if a.status <> 'in_progress' then
    return query select a.status, a.violation_count, false; return;
  end if;
  select * into e from online_exams where id = a.exam_id;
  insert into online_exam_events(attempt_id, kind, detail) values (p_attempt, left(p_kind,40), left(coalesce(p_detail,''),300));
  v_limit := e.max_violations + a.violation_allowance;
  v_reached := a.violation_count + 1 >= v_limit;
  update online_exam_attempts set
    violation_count = a.violation_count + 1,
    status = case when v_reached and e.violation_action = 'lock' then 'locked' else status end,
    locked_reason = case when v_reached and e.violation_action = 'lock' then 'Batas pelanggaran tercapai' else locked_reason end,
    updated_at = now(), last_seen_at = now()
  where id = p_attempt;
  return query select (select x.status from online_exam_attempts x where x.id = p_attempt), a.violation_count + 1, v_reached;
end $$;
revoke all on function public.online_exam_record_violation(uuid, text, text) from public, anon, authenticated;
