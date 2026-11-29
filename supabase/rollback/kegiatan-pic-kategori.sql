-- Rollback: hapus tabel PIC (redeploy activity-report versi sebelumnya lebih dulu).
drop table if exists public.activity_category_pics;
