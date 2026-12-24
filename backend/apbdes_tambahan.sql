-- Aman: hanya membuat tabel BARU. Tabel dan data lama tidak diubah. Boleh dijalankan ulang.
create table if not exists public.apbdes_perubahan (
  tahun int primary key, data jsonb not null,
  final boolean not null default false, diubah timestamptz not null default now());
create table if not exists public.apbdes_riwayat (
  id bigint generated always as identity primary key,
  tahun int not null, jenis text not null, data jsonb not null,
  waktu timestamptz not null);
create index if not exists apbdes_riwayat_cari on public.apbdes_riwayat (tahun, jenis, id desc);
alter table public.apbdes_perubahan enable row level security;
alter table public.apbdes_riwayat enable row level security;
