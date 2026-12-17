-- Absensi karyawan lewat HP: aturan jam kerja, hari libur khusus karyawan, dan izin/sakit.
-- Melanjutkan migrasi 20261203070035_staff_attendance (tabel inti sudah ada, masih kosong).
-- Hanya menambah kolom/tabel baru; tidak mengubah tabel role lain.

alter table public.staff_attendance_settings
  add column if not exists location_name text,
  add column if not exists work_hours jsonb not null default '{
    "1":{"on":true,"in":"07:00","out":"16:00"},
    "2":{"on":true,"in":"07:00","out":"16:00"},
    "3":{"on":true,"in":"07:00","out":"16:00"},
    "4":{"on":true,"in":"07:00","out":"16:00"},
    "5":{"on":true,"in":"07:00","out":"16:00"},
    "6":{"on":false,"in":"07:30","out":"12:00"},
    "7":{"on":false,"in":"07:00","out":"12:00"}
  }'::jsonb,
  add column if not exists late_tolerance_min integer not null default 0 check (late_tolerance_min between 0 and 120),
  add column if not exists open_from time not null default '05:00',
  add column if not exists excluded_account_ids uuid[] not null default '{}',
  add column if not exists active_since date;

-- Catatan bila karyawan pulang sebelum jam pulang.
alter table public.staff_attendance_records
  add column if not exists note text;

-- Hari libur / hari masuk khusus karyawan (mengalahkan kalender akademik dan jam kerja mingguan).
create table if not exists public.staff_attendance_day_overrides (
  work_date date primary key,
  is_workday boolean not null,
  title text,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

-- Izin, sakit, cuti, dan dinas luar yang diajukan karyawan dari HP.
create table if not exists public.staff_attendance_leaves (
  id uuid primary key default gen_random_uuid(),
  user_account_id uuid not null references public.user_accounts(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  kind text not null check (kind in ('izin', 'sakit', 'cuti', 'dinas')),
  note text,
  attachment_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  decided_by uuid,
  decided_at timestamptz,
  decision_note text,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (end_date - start_date <= 60)
);
create index if not exists staff_attendance_leaves_account_dates
  on public.staff_attendance_leaves (user_account_id, start_date, end_date);
create index if not exists staff_attendance_leaves_status
  on public.staff_attendance_leaves (status, created_at desc);
create index if not exists staff_attendance_devices_status
  on public.staff_attendance_devices (status, created_at desc);

alter table public.staff_attendance_day_overrides enable row level security;
alter table public.staff_attendance_leaves enable row level security;
revoke all on table public.staff_attendance_day_overrides from anon, authenticated;
revoke all on table public.staff_attendance_leaves from anon, authenticated;
