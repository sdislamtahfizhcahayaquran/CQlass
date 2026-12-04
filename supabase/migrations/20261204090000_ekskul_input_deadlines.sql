-- Batas waktu pengisian nilai ekskul per periode (PTS / SAS) dan pengecualian per pelatih.
-- Diatur Kabid Kegiatan lewat activity-extracurricular-report-grades; dicek saat simpan oleh
-- extracurricular-public (pelatih internal) dan extracurricular-external-pts (portal eksternal).
-- assessment_period memakai kode yang sama dengan tabel nilai: 'PTS' dan 'SEMESTER' (= SAS).

create table if not exists public.extracurricular_input_deadlines (
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  semester_no smallint not null check (semester_no in (1,2)),
  assessment_period text not null check (assessment_period in ('PTS','SEMESTER')),
  opens_at timestamptz,
  closes_at timestamptz,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (academic_year_id, semester_no, assessment_period),
  check (opens_at is null or closes_at is null or opens_at < closes_at)
);

create table if not exists public.extracurricular_deadline_exceptions (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  semester_no smallint not null check (semester_no in (1,2)),
  assessment_period text not null check (assessment_period in ('PTS','SEMESTER')),
  scope text not null check (scope in ('assignment','external')),
  assignment_id uuid references public.extracurricular_coach_assignments(id) on delete cascade,
  until_at timestamptz not null,
  reason text,
  created_by uuid,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  check ((scope = 'assignment') = (assignment_id is not null))
);
create index if not exists extracurricular_deadline_exceptions_lookup
  on public.extracurricular_deadline_exceptions (academic_year_id, semester_no, assessment_period, scope, assignment_id);

alter table public.extracurricular_input_deadlines enable row level security;
alter table public.extracurricular_deadline_exceptions enable row level security;
revoke all on public.extracurricular_input_deadlines from anon, authenticated;
revoke all on public.extracurricular_deadline_exceptions from anon, authenticated;

-- Status buka/tutup untuk satu pelatih (internal: p_assignment diisi) atau portal eksternal (p_assignment null).
create or replace function public.ekskul_input_status_v1(
  p_year uuid, p_semester smallint, p_period text, p_assignment uuid default null
) returns jsonb
language plpgsql stable
set search_path to 'public'
as $$
declare
  v_period text := case upper(coalesce(p_period,'')) when 'PTS' then 'PTS' when 'SAS' then 'SEMESTER' when 'SEMESTER' then 'SEMESTER' when 'PAS' then 'SEMESTER' else null end;
  v_now timestamptz := now();
  d public.extracurricular_input_deadlines%rowtype;
  v_until timestamptz;
begin
  if v_period is null then
    return jsonb_build_object('allowed',true,'reason','unknown_period');
  end if;
  select * into d from public.extracurricular_input_deadlines
   where academic_year_id = p_year and semester_no = p_semester and assessment_period = v_period;
  if not found or (d.opens_at is null and d.closes_at is null) then
    return jsonb_build_object('allowed',true,'reason','no_deadline','assessment_period',v_period);
  end if;
  if d.opens_at is not null and v_now < d.opens_at then
    return jsonb_build_object('allowed',false,'reason','not_started','assessment_period',v_period,'opens_at',d.opens_at,'closes_at',d.closes_at);
  end if;
  if d.closes_at is null or v_now < d.closes_at then
    return jsonb_build_object('allowed',true,'reason','open','assessment_period',v_period,'opens_at',d.opens_at,'closes_at',d.closes_at);
  end if;
  select max(until_at) into v_until from public.extracurricular_deadline_exceptions e
   where e.academic_year_id = p_year and e.semester_no = p_semester and e.assessment_period = v_period
     and e.revoked_at is null and e.until_at > v_now
     and ((p_assignment is not null and e.scope = 'assignment' and e.assignment_id = p_assignment)
       or (p_assignment is null and e.scope = 'external'));
  if v_until is not null then
    return jsonb_build_object('allowed',true,'reason','exception','assessment_period',v_period,'opens_at',d.opens_at,'closes_at',d.closes_at,'exception_until',v_until);
  end if;
  return jsonb_build_object('allowed',false,'reason','deadline_passed','assessment_period',v_period,'opens_at',d.opens_at,'closes_at',d.closes_at);
end;
$$;
revoke all on function public.ekskul_input_status_v1(uuid, smallint, text, uuid) from public, anon, authenticated;
grant execute on function public.ekskul_input_status_v1(uuid, smallint, text, uuid) to service_role;
