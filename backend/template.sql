create table if not exists public.template_surat (
  id serial primary key,
  nama text not null unique,
  file text not null,
  kolom jsonb not null default '[]',
  diubah timestamptz not null default now()
);
alter table public.template_surat enable row level security;
