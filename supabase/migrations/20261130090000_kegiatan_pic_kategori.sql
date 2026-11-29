-- Kabid Kegiatan: PIC per jenis kegiatan diatur sendiri dari CQlass (menggantikan username yang ditulis di kode).
-- Hanya diakses Edge Function activity-report (service role); RLS aktif tanpa policy publik.
create table if not exists public.activity_category_pics(
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('MD','NATIVE','JUMSIH','EKSKUL','JUMAT_BERBAGI','PEKAN_BAHASA','TASMI','BUNDAKU_GURUKU','LAINNYA')),
  user_account_id uuid not null references public.user_accounts(id) on delete cascade,
  created_by_account_id uuid references public.user_accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(category,user_account_id)
);
alter table public.activity_category_pics enable row level security;
-- Nilai awal = aturan lama: dila & saad (Pekan Bahasa), fatih (Tasmi').
insert into public.activity_category_pics(category,user_account_id)
select x.category,u.id from (values('PEKAN_BAHASA','dila'),('PEKAN_BAHASA','saad'),('TASMI','fatih')) as x(category,username)
join public.user_accounts u on lower(u.username)=x.username
on conflict (category,user_account_id) do nothing;
