-- Jalankan sekali di Supabase SQL Editor
insert into public.konten (jenis, judul, info, isi)
select 'idm', '2026', 'Desa Mandiri', 'Layanan Dasar: 144/170
Sosial: 73/85
Ekonomi: 139/160
Lingkungan: 76/90
Aksesibilitas: 42/50
Tata Kelola Pemerintahan Desa: 63/80
Sumber: motabang.digitaldesa.id'
where not exists (select 1 from public.konten where jenis = 'idm' and judul = '2026');
