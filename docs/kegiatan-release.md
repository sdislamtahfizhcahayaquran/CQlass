# Kabid Kegiatan — rilis 30 November 2026

Perubahan hanya untuk role Kabid Kegiatan (tampilan Pimpinan, Admin, Walas, dan guru lain tetap). Data lama tidak diubah.

## Yang berubah

- **Satu ruang kerja** `kegiatan-workspace.js` menggantikan 8 file tambalan (role-polish, dashboard-live, rapor-route, sidebar-clean, live-report, live-report-coaches-only, exkul-attendance-live, exkul-settings). Tidak ada lagi `setInterval`/pengawas halaman untuk role ini.
- **Menu**: Dashboard · Laporan Kegiatan · Data Ekskul · Absensi Ekskul · Rapor Ekskul · Pengaturan (ikon SVG).
- **Periode**: setiap halaman Kabid Kegiatan punya pemilih Tahun Ajaran + Semester. Default periode aktif; periode lalu = arsip (hanya lihat); periode berikutnya = persiapan (boleh menyiapkan agenda dan target).
  Pertemuan ekskul dihitung per rentang tanggal semester: mulai tanggal awal semester sampai sehari sebelum semester berikutnya (semester paling awal tanpa batas bawah).
- **Rapor Ekskul**: tab Nilai PTS dan Nilai ASAS (disimpan sebagai `SEMESTER`, sudah dibaca rapor semester), status per pelatih, filter, unduh CSV, isi nilai eksternal oleh Kabid, kelengkapan Nilai Pramuka.
- **Laporan Kegiatan**: Kabid dapat menambah agenda, mengubah rencana (nama, jenis, tanggal, sasaran, PIC) dan menduplikat agenda.
- **Pengaturan**: target pertemuan PTS/ASAS per semester; PIC tiap jenis kegiatan (tabel `activity_category_pics`, menggantikan username di kode).
- **Web ekskul eksternal** (`ekskul-eksternal-pts.html`): pilihan PTS / ASAS (`?periode=asas` membuka ASAS), semester mengikuti semester aktif Admin, tetap mengikuti buka/tutup input Admin.
- **Portal pelatih** (`extracurricular-public`): nilai Semester 2 tidak lagi ikut menghitung pertemuan Semester 1.

## Edge Function

`activity-extracurricular-report-grades`, `activity-extracurricular-settings`, `activity-extracurricular`, `activity-report`, `activity-external-assessment-admin`, `extracurricular-external-pts`, `extracurricular-public`.
Semua menerima `academic_year_id` + `semester_no` opsional; tanpa parameter = periode aktif (klien lama tetap berjalan).

## Migrasi

`supabase/migrations/20261130090000_kegiatan_pic_kategori.sql` (tabel PIC, diisi aturan lama: dila & saad = Pekan Bahasa, fatih = Tasmi'). Rollback: `supabase/rollback/kegiatan-pic-kategori.sql`.

## Uji

`node tests/kegiatan-period.test.cjs` dan `node tests/kegiatan-workspace-ui.test.cjs` (fungsi dan UI dengan data tiruan), plus seluruh tes lama.
