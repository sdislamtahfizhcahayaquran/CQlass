-- Nama penguji diisi di form (penguji bisa berbeda dari akun yang menginput)
alter table tahfizh_ukj_scores add column if not exists penguji_name text;
