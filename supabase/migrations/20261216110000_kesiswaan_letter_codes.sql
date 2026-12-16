-- Kode surat resmi (sheet "kodesurat") + nomor surat kembali ke 001 setiap tahun ajaran baru (1 Juli).
-- Format: 003.019/SK-P/KS/SDIT-CQ/XII/2026 = kode.urut/singkatan/penanda tangan/sekolah/bulan/tahun.
-- Surat yang sudah terbit tidak diubah nomornya.

create table if not exists public.kesiswaan_letter_codes (
  code text primary key check (code ~ '^[0-9]{3}$'),
  name text not null check (length(trim(name)) between 3 and 80),
  abbr text not null unique check (abbr ~ '^[A-Z][A-Z0-9-]{0,11}$'),
  signers text not null default 'KS/WK' check (signers in ('KS', 'WK', 'KS/WK')),
  note text not null default '',
  is_custom boolean not null default false,
  created_at timestamptz not null default now()
);
-- Nomor terakhir surat manual (di luar CQlass) per tahun ajaran, supaya nomor usulan melanjutkan yang sudah ada.
create table if not exists public.kesiswaan_letter_manual_last (
  code text not null references public.kesiswaan_letter_codes(code),
  academic_start integer not null,
  last_seq integer not null check (last_seq between 0 and 9999),
  primary key (code, academic_start)
);
alter table public.kesiswaan_letter_codes enable row level security;
alter table public.kesiswaan_letter_manual_last enable row level security;
revoke all on public.kesiswaan_letter_codes, public.kesiswaan_letter_manual_last from public, anon, authenticated;

insert into public.kesiswaan_letter_codes (code, name, abbr, signers, note) values
  ('001', 'Surat Edaran', 'SE', 'KS/WK', 'Pengumuman/ketentuan untuk semua wali murid'),
  ('002', 'Keterangan Siswa Aktif', 'SK-AKTIF', 'KS', 'Tunjangan, BPJS, administrasi orang tua'),
  ('003', 'Mutasi Keluar', 'SK-P', 'KS', 'Keterangan pindah/keluar'),
  ('004', 'Mutasi Masuk', 'SK-M', 'KS', 'Keterangan diterima: pindahan dan siswa baru'),
  ('005', 'Prestasi/Rapor', 'SRP', 'KS', 'Keterangan peringkat atau prestasi di rapor'),
  ('006', 'Kelakuan Baik', 'SKKB', 'KS/WK', 'Daftar sekolah/pesantren'),
  ('007', 'Pemanggilan Orang Tua/Wali', 'SPO', 'KS/WK', 'Termasuk pemanggilan karena keterlambatan'),
  ('008', 'Berita Acara', 'BA', 'WK', 'Hasil pertemuan, kejadian, kesepakatan'),
  ('009', 'Surat Undangan', 'SU', 'KS/WK', 'Rapat dan acara sekolah'),
  ('010', 'SK Tim', 'SK-T', 'KS', 'Keputusan pembentukan tim/panitia'),
  ('011', 'Keterangan Siswa (umum)', 'SK-S', 'KS/WK', 'Keterangan siswa selain jenis yang punya kode sendiri'),
  ('012', 'Surat Peringatan', 'SP', 'KS/WK', 'SP I, II, III; termasuk SP keterlambatan'),
  ('013', 'Dispensasi', 'DSP', 'KS', 'Lomba atau kegiatan di jam belajar'),
  ('014', 'Surat Teguran', 'STG', 'KS/WK', 'Teguran sebelum peringatan, misalnya ekskul'),
  ('015', 'Surat Permohonan', 'PERM', 'KS/WK', 'Permohonan ke lembaga/instansi lain'),
  ('016', 'Keterangan PIP', 'SK-PIP', 'KS', 'Syarat pencairan dana PIP'),
  ('017', 'Keterangan Nilai Rapor', 'SK-N', 'KS', 'Beasiswa, SPMB SMP/MTs'),
  ('018', 'Keterangan Tahfizh', 'SK-TH', 'KS', 'Capaian hafalan untuk daftar sekolah/lomba'),
  ('019', 'Keterangan Lulus', 'SKL', 'KS', 'Kelas 6 sebelum ijazah terbit'),
  ('020', 'Surat Rekomendasi', 'SR', 'KS', 'Rekomendasi sekolah lanjutan, lomba, beasiswa'),
  ('021', 'Surat Tugas', 'ST', 'KS', 'Guru pendamping lomba/kegiatan'),
  ('022', 'Keterangan Bahasa Inggris', 'SK-EN', 'KS', 'Visa dan sekolah luar negeri'),
  ('023', 'Surat Pernyataan', 'SPN', 'WK', 'Pernyataan/komitmen orang tua dan siswa'),
  ('024', 'Pengajuan Mutasi Dapodik', 'PMD', 'KS/WK', 'Pengajuan mutasi keluar ke operator sekolah (OPS)'),
  ('025', 'Izin Orang Tua', 'SIO', 'KS/WK', 'Persetujuan ikut outing, berenang, menginap'),
  ('026', 'Surat Pemberitahuan', 'SPB', 'KS/WK', 'Pemberitahuan untuk kelas/orang tua tertentu'),
  ('027', 'Surat Pengantar', 'SPG', 'KS/WK', 'Rujukan psikolog, puskesmas, dinas'),
  ('028', 'Surat Balasan', 'SB', 'KS/WK', 'Jawaban surat dari instansi/sekolah lain'),
  ('029', 'Pembinaan Khusus/Skorsing', 'SKR', 'KS', 'Belajar di rumah sementara'),
  ('030', 'Keterangan Kehilangan', 'SKH', 'KS', 'Rapor atau ijazah hilang/rusak'),
  ('031', 'Serah Terima', 'STR', 'KS/WK', 'Penyerahan dokumen atau barang siswa')
on conflict (code) do nothing;

insert into public.kesiswaan_letter_manual_last (code, academic_start, last_seq) values
  ('001', 2026, 14), ('002', 2026, 56), ('003', 2026, 19), ('004', 2026, 1), ('006', 2026, 2),
  ('012', 2026, 3), ('013', 2026, 2), ('014', 2026, 54), ('015', 2026, 1), ('024', 2026, 1)
on conflict do nothing;

create or replace function public.kesiswaan_letter_academic_start(p_date date)
returns integer language sql immutable set search_path = public as $$
  select extract(year from p_date)::int - case when extract(month from p_date) < 7 then 1 else 0 end;
$$;
create or replace function public.kesiswaan_letter_kind_code(p_kind text)
returns text language sql immutable set search_path = public as $$
  select case p_kind when 'edaran' then '001' when 'aktif' then '002' when 'pindah' then '003' when 'masuk' then '004'
    when 'prestasi' then '005' when 'kelakuan_baik' then '006' when 'pemanggilan' then '007' when 'berita_acara' then '008'
    when 'undangan' then '009' when 'sk_tim' then '010' when 'skkb' then '011' when 'peringatan' then '012'
    when 'dispensasi' then '013' when 'teguran_ekskul' then '014' when 'permohonan' then '015' when 'pip' then '016'
    when 'nilai' then '017' when 'tahfizh' then '018' when 'lulus' then '019' when 'rekomendasi' then '020'
    when 'tugas' then '021' when 'english' then '022' when 'pernyataan' then '023' when 'mutasi_ops' then '024' end;
$$;

alter table public.kesiswaan_letters
  add column if not exists code text references public.kesiswaan_letter_codes(code),
  add column if not exists academic_start integer,
  add column if not exists ops_status text check (ops_status in ('belum', 'diajukan', 'selesai')),
  add column if not exists ops_sent_at timestamptz,
  add column if not exists ops_done_at timestamptz;
update public.kesiswaan_letters set code = public.kesiswaan_letter_kind_code(kind),
  academic_start = public.kesiswaan_letter_academic_start(issued_on) where code is null;
alter table public.kesiswaan_letters alter column code set not null, alter column academic_start set not null;
alter table public.kesiswaan_letters drop constraint if exists kesiswaan_letters_kind_check;
alter table public.kesiswaan_letters drop constraint if exists kesiswaan_letters_kind_year_seq_key;
alter table public.kesiswaan_letters add constraint kesiswaan_letters_kind_check
  check (kind in ('umum', 'late_sp', 'late_spo') or public.kesiswaan_letter_kind_code(kind) is not null);
alter table public.kesiswaan_letters add constraint kesiswaan_letters_code_ta_seq_key unique (code, academic_start, seq);
create index if not exists kesiswaan_letters_ops_idx on public.kesiswaan_letters (created_at desc) where ops_status is not null;

create or replace function public.kesiswaan_letter_code_label(p_code text, p_seq integer, p_date date, p_signer text)
returns text language sql stable set search_path = public as $$
  select c.code || '.' || lpad(p_seq::text, greatest(3, length(p_seq::text)), '0') || '/' || c.abbr || '/' || p_signer || '/SDIT-CQ/'
    || (array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'])[extract(month from p_date)::int]
    || '/' || extract(year from p_date)::int
  from public.kesiswaan_letter_codes c where c.code = p_code;
$$;
create or replace function public.kesiswaan_letter_next_seq(p_code text, p_start integer)
returns integer language sql stable set search_path = public as $$
  select coalesce((select max(seq) from public.kesiswaan_letters where code = p_code and academic_start = p_start),
                  (select last_seq from public.kesiswaan_letter_manual_last where code = p_code and academic_start = p_start), 0) + 1;
$$;

-- Parameter baru memakai nilai bawaan agar halaman lama yang masih terbuka tetap bisa menerbitkan surat.
drop function if exists public.kesiswaan_letter_next(text, text, date);
create function public.kesiswaan_letter_next(p_token text, p_kind text, p_date date, p_code text default null, p_signer text default 'KS')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_date date := coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date);
  v_code text := coalesce(public.kesiswaan_letter_kind_code(p_kind), p_code);
  v_next integer;
begin
  perform public.kesiswaan_reminder_auth(p_token);
  if not exists (select 1 from public.kesiswaan_letter_codes where code = v_code) then raise exception 'Kode surat tidak dikenal.'; end if;
  v_next := public.kesiswaan_letter_next_seq(v_code, public.kesiswaan_letter_academic_start(v_date));
  return jsonb_build_object('success', true, 'next', v_next, 'code', v_code,
    'label', public.kesiswaan_letter_code_label(v_code, v_next, v_date, p_signer));
end;
$$;

drop function if exists public.kesiswaan_letter_issue(text, text, date, jsonb, integer);
create function public.kesiswaan_letter_issue(p_token text, p_kind text, p_date date, p_items jsonb, p_start integer default null,
  p_code text default null, p_signer text default 'KS')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_account uuid := public.kesiswaan_reminder_auth(p_token);
  v_code text := coalesce(public.kesiswaan_letter_kind_code(p_kind), case when p_kind = 'umum' then p_code end);
  v_ta integer;
  v_seq integer;
  v_ops integer;
  v_item jsonb;
  v_out jsonb := '[]'::jsonb;
  v_row public.kesiswaan_letters;
  v_pair public.kesiswaan_letters;
begin
  if v_code is null or not exists (select 1 from public.kesiswaan_letter_codes where code = v_code) then raise exception 'Jenis surat tidak dikenal.'; end if;
  if not exists (select 1 from public.kesiswaan_letter_codes where code = v_code and p_signer = any(string_to_array(signers, '/'))) then
    raise exception 'Surat ini tidak bisa ditandatangani oleh %.', coalesce(p_signer, '-');
  end if;
  if p_date is null then raise exception 'Tanggal surat wajib diisi.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 60 then
    raise exception 'Pilih 1 sampai 60 siswa.';
  end if;
  if p_start is not null and p_start not between 1 and 9999 then raise exception 'Nomor urut harus 1 sampai 9999.'; end if;
  v_ta := public.kesiswaan_letter_academic_start(p_date);
  -- Satu kunci untuk semua kode: surat pindah mengambil nomor di dua kode sekaligus.
  perform pg_advisory_xact_lock(hashtext('kesiswaan_letters'));
  v_seq := coalesce(p_start, public.kesiswaan_letter_next_seq(v_code, v_ta));
  if exists (select 1 from public.kesiswaan_letters where code = v_code and academic_start = v_ta
             and seq between v_seq and v_seq + jsonb_array_length(p_items) - 1) then
    raise exception 'Nomor % sudah terpakai. Nomor berikutnya yang kosong: %.', v_seq, public.kesiswaan_letter_next_seq(v_code, v_ta);
  end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.kesiswaan_letters (kind, year, seq, number_label, student_id, issued_on, payload, issued_by, code, academic_start, ops_status)
    values (p_kind, extract(year from p_date)::int, v_seq, public.kesiswaan_letter_code_label(v_code, v_seq, p_date, p_signer),
            nullif(v_item ->> 'student_id', '')::uuid, p_date, coalesce(v_item -> 'payload', '{}'::jsonb), v_account, v_code, v_ta,
            case when p_kind = 'pindah' then 'belum' end)
    returning * into v_row;
    v_out := v_out || jsonb_build_object('id', v_row.id, 'number_label', v_row.number_label, 'student_id', v_row.student_id,
      'kind', v_row.kind, 'issued_on', v_row.issued_on, 'payload', v_row.payload, 'ops_status', v_row.ops_status);
    v_seq := v_seq + 1;
    -- Surat pindah selalu berpasangan dengan pengajuan mutasi keluar Dapodik ke OPS.
    if p_kind = 'pindah' then
      v_ops := public.kesiswaan_letter_next_seq('024', v_ta);
      insert into public.kesiswaan_letters (kind, year, seq, number_label, student_id, issued_on, payload, issued_by, code, academic_start)
      values ('mutasi_ops', extract(year from p_date)::int, v_ops, public.kesiswaan_letter_code_label('024', v_ops, p_date, p_signer),
              v_row.student_id, p_date, v_row.payload || jsonb_build_object('pindah_label', v_row.number_label, 'pindah_id', v_row.id), v_account, '024', v_ta)
      returning * into v_pair;
      v_out := v_out || jsonb_build_object('id', v_pair.id, 'number_label', v_pair.number_label, 'student_id', v_pair.student_id,
        'kind', v_pair.kind, 'issued_on', v_pair.issued_on, 'payload', v_pair.payload);
    end if;
  end loop;
  return jsonb_build_object('success', true, 'letters', v_out);
end;
$$;

create or replace function public.kesiswaan_letter_list(p_token text, p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.kesiswaan_reminder_auth(p_token);
  return jsonb_build_object('success', true, 'letters', coalesce((
    select jsonb_agg(jsonb_build_object('id', l.id, 'kind', l.kind, 'code', l.code, 'number_label', l.number_label, 'student_id', l.student_id,
      'issued_on', l.issued_on, 'payload', l.payload, 'printed_at', l.printed_at, 'created_at', l.created_at,
      'ops_status', l.ops_status, 'ops_sent_at', l.ops_sent_at, 'ops_done_at', l.ops_done_at)
      order by l.created_at desc, l.seq desc)
    from (
      select * from public.kesiswaan_letters where ops_status in ('belum', 'diajukan')
      union
      (select * from public.kesiswaan_letters order by created_at desc limit least(greatest(coalesce(p_limit, 100), 1), 500))
    ) l), '[]'::jsonb));
end;
$$;

-- Status pengajuan mutasi keluar ke OPS.
create or replace function public.kesiswaan_letter_ops(p_token text, p_id uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.kesiswaan_reminder_auth(p_token);
  if p_status is null or p_status not in ('belum', 'diajukan', 'selesai') then raise exception 'Status tidak dikenal.'; end if;
  update public.kesiswaan_letters set ops_status = p_status,
    ops_sent_at = case when p_status = 'belum' then null else coalesce(ops_sent_at, now()) end,
    ops_done_at = case when p_status = 'selesai' then now() end
  where id = p_id and kind = 'pindah';
  if not found then raise exception 'Surat pindah tidak ditemukan.'; end if;
  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.kesiswaan_letter_codes(p_token text, p_date date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_ta integer := public.kesiswaan_letter_academic_start(coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date));
begin
  perform public.kesiswaan_reminder_auth(p_token);
  return jsonb_build_object('success', true, 'academic_year', v_ta || '/' || (v_ta + 1), 'codes', (
    select jsonb_agg(jsonb_build_object('code', c.code, 'name', c.name, 'abbr', c.abbr, 'signers', c.signers, 'note', c.note,
      'is_custom', c.is_custom, 'next', public.kesiswaan_letter_next_seq(c.code, v_ta)) order by c.code)
    from public.kesiswaan_letter_codes c));
end;
$$;

create or replace function public.kesiswaan_letter_code_add(p_token text, p_name text, p_abbr text, p_signers text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_abbr text := upper(regexp_replace(coalesce(p_abbr, ''), '\s+', '', 'g'));
begin
  perform public.kesiswaan_reminder_auth(p_token);
  perform pg_advisory_xact_lock(hashtext('kesiswaan_letter_codes'));
  if length(trim(coalesce(p_name, ''))) not between 3 and 80 then raise exception 'Nama surat 3 sampai 80 huruf.'; end if;
  if v_abbr !~ '^[A-Z][A-Z0-9-]{0,11}$' then raise exception 'Singkatan hanya huruf, angka, dan tanda hubung (maksimal 12).'; end if;
  if p_signers is null or p_signers not in ('KS', 'WK', 'KS/WK') then raise exception 'Pilih penanda tangan.'; end if;
  if exists (select 1 from public.kesiswaan_letter_codes where abbr = v_abbr) then raise exception 'Singkatan % sudah dipakai.', v_abbr; end if;
  select lpad((max(code::int) + 1)::text, 3, '0') into v_code from public.kesiswaan_letter_codes;
  insert into public.kesiswaan_letter_codes (code, name, abbr, signers, note, is_custom)
  values (v_code, trim(p_name), v_abbr, p_signers, left(trim(coalesce(p_note, '')), 160), true);
  return jsonb_build_object('success', true, 'code', v_code);
end;
$$;

-- SP dan pemanggilan keterlambatan ikut memakai kode 012/007 dan urutan yang sama, jadi tidak ada nomor kembar.
create or replace function public.kesiswaan_late_letter_number()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_code text := case when new.kind = 'spo' then '007' else '012' end;
  v_ta integer := public.kesiswaan_letter_academic_start(new.issued_on);
  v_seq integer;
  v_label text;
begin
  perform pg_advisory_xact_lock(hashtext('kesiswaan_letters'));
  v_seq := public.kesiswaan_letter_next_seq(v_code, v_ta);
  v_label := public.kesiswaan_letter_code_label(v_code, v_seq, new.issued_on, 'WK');
  new.payload := new.payload || jsonb_build_object('number_label', v_label);
  insert into public.kesiswaan_letters (kind, year, seq, number_label, student_id, issued_on, payload, issued_by, code, academic_start)
  values (case when new.kind = 'spo' then 'late_spo' else 'late_sp' end, extract(year from new.issued_on)::int, v_seq, v_label, new.student_id,
          new.issued_on, jsonb_build_object('nama', new.payload ->> 'student_name', 'kelas', new.payload ->> 'class_name', 'late_number', new.number),
          new.issued_by, v_code, v_ta);
  return new;
end;
$$;
drop trigger if exists kesiswaan_late_letter_number on public.kesiswaan_late_letters;
create trigger kesiswaan_late_letter_number before insert on public.kesiswaan_late_letters
  for each row execute function public.kesiswaan_late_letter_number();

create or replace function public.kesiswaan_late_letter_labels(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.kesiswaan_reminder_auth(p_token);
  return jsonb_build_object('success', true, 'labels', coalesce((select jsonb_object_agg(number, payload ->> 'number_label')
    from public.kesiswaan_late_letters where payload ? 'number_label'), '{}'::jsonb));
end;
$$;

revoke all on function public.kesiswaan_letter_academic_start(date) from public, anon, authenticated;
revoke all on function public.kesiswaan_letter_kind_code(text) from public, anon, authenticated;
revoke all on function public.kesiswaan_letter_code_label(text, integer, date, text) from public, anon, authenticated;
revoke all on function public.kesiswaan_letter_next_seq(text, integer) from public, anon, authenticated;
revoke all on function public.kesiswaan_late_letter_number() from public, anon, authenticated;
revoke all on function public.kesiswaan_letter_next(text, text, date, text, text) from public;
revoke all on function public.kesiswaan_letter_issue(text, text, date, jsonb, integer, text, text) from public;
revoke all on function public.kesiswaan_letter_ops(text, uuid, text) from public;
revoke all on function public.kesiswaan_letter_codes(text, date) from public;
revoke all on function public.kesiswaan_letter_code_add(text, text, text, text, text) from public;
revoke all on function public.kesiswaan_late_letter_labels(text) from public;
grant execute on function public.kesiswaan_letter_next(text, text, date, text, text) to anon, authenticated;
grant execute on function public.kesiswaan_letter_issue(text, text, date, jsonb, integer, text, text) to anon, authenticated;
grant execute on function public.kesiswaan_letter_ops(text, uuid, text) to anon, authenticated;
grant execute on function public.kesiswaan_letter_codes(text, date) to anon, authenticated;
grant execute on function public.kesiswaan_letter_code_add(text, text, text, text, text) to anon, authenticated;
grant execute on function public.kesiswaan_late_letter_labels(text) to anon, authenticated;
