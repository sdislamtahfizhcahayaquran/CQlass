-- Rollback 20261217090000_staff_attendance_phone. Menghapus data izin dan hari libur khusus karyawan.
begin;
drop table if exists public.staff_attendance_leaves;
drop table if exists public.staff_attendance_day_overrides;
alter table public.staff_attendance_records drop column if exists note;
alter table public.staff_attendance_settings
  drop column if exists location_name,
  drop column if exists work_hours,
  drop column if exists late_tolerance_min,
  drop column if exists open_from,
  drop column if exists excluded_account_ids,
  drop column if exists active_since;
commit;
