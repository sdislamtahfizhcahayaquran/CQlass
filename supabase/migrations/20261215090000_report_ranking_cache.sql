-- Cache peringkat akademik (academic_ranking_report_final ~5 detik) untuk report-preview-v2.
-- Hanya dibaca/ditulis oleh Edge Function dengan service key; tidak ada akses langsung dari aplikasi.
create table if not exists public.report_ranking_cache(
  key text primary key,
  data jsonb not null,
  computed_at timestamptz not null default now()
);
alter table public.report_ranking_cache enable row level security;
revoke all on public.report_ranking_cache from anon, authenticated;
