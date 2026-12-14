create table public.reports (
  id uuid primary key default gen_random_uuid(),
  sector text not null check (char_length(btrim(sector)) between 1 and 100),
  municipality text not null check (char_length(btrim(municipality)) between 1 and 100),
  service text not null check (service in ('luz', 'agua', 'aseo')),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  description text check (char_length(description) <= 500),
  created_at timestamptz not null default now(),
  status text not null default 'activo' check (status in ('activo', 'resuelto'))
);
alter table public.reports enable row level security;
revoke all on public.reports from public, anon, authenticated;
grant select on public.reports to anon, authenticated;
create policy reports_public_read on public.reports for select to anon, authenticated using (true);
