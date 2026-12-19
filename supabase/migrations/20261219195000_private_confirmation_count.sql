revoke select on public.reports from public, anon, authenticated;
revoke select (confirmation_count) on public.reports from public, anon, authenticated;
grant select (id, sector, municipality, service, lat, lon, description, created_at, status, closed_at)
  on public.reports to anon, authenticated;
grant select (confirmation_count) on public.reports to service_role;
