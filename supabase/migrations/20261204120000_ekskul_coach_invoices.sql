-- Invoice pembayaran pelatih ekskul (otomatis dari sesi + absensi + materi).
-- Tarif & rekening diisi Kabid Kegiatan per kelompok pelatih; invoice yang diterbitkan disimpan sebagai snapshot.
-- Diakses hanya lewat edge function activity-extracurricular-report-grades (service role).

create table if not exists public.extracurricular_coach_payment_profiles (
  assignment_id uuid primary key references public.extracurricular_coach_assignments(id) on delete cascade,
  payee_name text,
  rate_type text not null default 'per_session' check (rate_type in ('per_session','flat')),
  rate_amount numeric(14,2) not null default 0 check (rate_amount >= 0),
  bank_name text,
  account_number text,
  account_holder text,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.extracurricular_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  invoice_year integer not null,
  seq integer not null,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  semester_no smallint,
  extracurricular_id uuid references public.extracurriculars(id) on delete set null,
  extracurricular_name text not null,
  date_from date not null,
  date_to date not null,
  total numeric(14,2) not null default 0,
  snapshot jsonb not null,
  status text not null default 'issued' check (status in ('issued','void')),
  created_by uuid,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid,
  unique (invoice_year, seq),
  check (date_from <= date_to)
);
create index if not exists extracurricular_invoices_ex_dates on public.extracurricular_invoices (extracurricular_id, date_from, date_to);

alter table public.extracurricular_coach_payment_profiles enable row level security;
alter table public.extracurricular_invoices enable row level security;
revoke all on public.extracurricular_coach_payment_profiles from anon, authenticated;
revoke all on public.extracurricular_invoices from anon, authenticated;
