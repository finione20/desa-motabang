create table if not exists public.konten (
  id serial primary key,
  jenis text not null,
  judul text not null,
  isi text not null default '',
  gambar text,
  tayang boolean not null default true,
  dibuat timestamptz not null default now()
);
alter table public.konten enable row level security;
alter table public.konten add column if not exists info text not null default '';
