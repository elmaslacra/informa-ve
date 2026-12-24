-- Limit public readers while preserving all existing moderation filters.
create policy reports_public_active_only
  on public.reports
  as restrictive
  for select
  to anon, authenticated
  using (status = 'activo');
