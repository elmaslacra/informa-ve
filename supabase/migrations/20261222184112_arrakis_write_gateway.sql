-- Older protected previews share the beta service credential. Retire their write RPC entry points
-- so the only reachable citizen-write path is the new server gateway.
create function public.arrakis_write(p_operation text, p_values jsonb)
returns public.reports language plpgsql security definer set search_path = '' as $$
declare
  actor text := p_values->>'p_actor';
  report_id uuid := (p_values->>'p_report')::uuid;
begin
  case p_operation
    when 'submit_national_incidence' then
      return public.submit_national_incidence(actor, report_id, p_values->>'p_service',
        p_values->>'p_municipality', p_values->>'p_sector',
        (p_values->>'p_lat')::double precision, (p_values->>'p_lon')::double precision,
        p_values->>'p_description', p_values->>'p_state', p_values->>'p_title',
        (p_values->>'p_outage_time')::timestamp);
    when 'confirm_restoration' then
      return public.confirm_restoration(actor, report_id, (p_values->>'p_restoration_time')::timestamp);
    when 'arrakis_resolve_own' then
      return public.arrakis_resolve_own(actor, report_id, (p_values->>'p_restoration_time')::timestamp);
    when 'corroborate_outage' then
      return public.corroborate_outage(actor, report_id);
    else raise sqlstate 'PT400';
  end case;
end;
$$;

revoke all on function public.arrakis_write(text,jsonb) from public, anon, authenticated;
grant execute on function public.arrakis_write(text,jsonb) to service_role;
revoke execute on function public.submit_incidence(text,uuid,text,text,text,double precision,double precision,text),
  public.submit_national_incidence(text,uuid,text,text,text,double precision,double precision,text,text),
  public.submit_national_incidence(text,uuid,text,text,text,double precision,double precision,text,text,text),
  public.submit_national_incidence(text,uuid,text,text,text,double precision,double precision,text,text,text,timestamp),
  public.confirm_restoration(text,uuid), public.confirm_restoration(text,uuid,timestamp),
  public.corroborate_outage(text,uuid), public.arrakis_resolve_own(text,uuid,timestamp)
  from public, anon, authenticated, service_role;
notify pgrst, 'reload schema';
