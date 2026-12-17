-- Salinan migrasi yang sudah terpasang di database CQlass pada 3 Desember 2026 (disimpan di repo sebagai catatan).
create table if not exists public.staff_attendance_settings (
  id smallint primary key default 1 check (id = 1),
  school_lat double precision,
  school_lng double precision,
  radius_m integer not null default 75 check (radius_m between 10 and 1000),
  max_accuracy_m integer not null default 100 check (max_accuracy_m between 10 and 1000),
  rollout text not null default 'admin' check (rollout in ('admin', 'all')),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
insert into public.staff_attendance_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.staff_attendance_devices (
  id uuid primary key default gen_random_uuid(),
  user_account_id uuid not null references public.user_accounts(id) on delete cascade,
  device_hash text not null,
  user_agent text,
  status text not null default 'pending' check (status in ('approved', 'pending', 'revoked')),
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_account_id, device_hash)
);
create unique index if not exists staff_attendance_devices_one_approved
  on public.staff_attendance_devices (user_account_id) where status = 'approved';

create table if not exists public.staff_attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_account_id uuid not null references public.user_accounts(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  work_date date not null,
  kind text not null check (kind in ('masuk', 'pulang')),
  recorded_at timestamptz not null default now(),
  method text not null check (method in ('selfie', 'manual')),
  lat double precision,
  lng double precision,
  accuracy_m double precision,
  distance_m double precision,
  device_id uuid references public.staff_attendance_devices(id) on delete set null,
  photo_path text,
  manual_reason text,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  unique (user_account_id, work_date, kind),
  check (method <> 'manual' or length(trim(coalesce(manual_reason, ''))) >= 3),
  check (method <> 'selfie' or (photo_path is not null and lat is not null))
);
create index if not exists staff_attendance_records_date on public.staff_attendance_records (work_date);

alter table public.staff_attendance_settings enable row level security;
alter table public.staff_attendance_devices enable row level security;
alter table public.staff_attendance_records enable row level security;
revoke all on table public.staff_attendance_settings from anon, authenticated;
revoke all on table public.staff_attendance_devices from anon, authenticated;
revoke all on table public.staff_attendance_records from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('staff-attendance', 'staff-attendance', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;
