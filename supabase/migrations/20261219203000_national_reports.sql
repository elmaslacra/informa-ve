alter table public.reports
  add column state text not null default 'Carabobo'
  check (char_length(btrim(state)) between 1 and 100);

grant select (state) on public.reports to anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_national_incidence(p_actor text, p_report uuid, p_service text, p_municipality text, p_sector text, p_lat double precision, p_lon double precision, p_description text, p_state text)
 RETURNS public.reports
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  result public.reports;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor, 0));

  select r.* into result
    from public.reports r
    join informa_private.participation p on p.report_id = r.id
    where r.id = p_report and p.actor = p_actor and p.action = 'report';
  if found then
    return result;
  end if;

  if (select count(*) from informa_private.participation
      where actor = p_actor and action = 'report'
        and created_at > clock_timestamp() - interval '1 hour') >= 5 then
    raise sqlstate 'PT429' using message = 'Límite de publicaciones alcanzado.';
  end if;

  insert into public.reports (id, service, municipality, sector, lat, lon, description, state)
    values (p_report, p_service, p_municipality, btrim(p_sector),
            round(p_lat::numeric, 3), round(p_lon::numeric, 3),
            nullif(btrim(p_description), ''), p_state)
    returning * into result;
  insert into informa_private.participation (actor, action, report_id)
    values (p_actor, 'report', result.id);
  return result;
end;
$function$
;

revoke all on function public.submit_national_incidence(text, uuid, text, text, text, double precision, double precision, text, text) from public, anon, authenticated;
grant execute on function public.submit_national_incidence(text, uuid, text, text, text, double precision, double precision, text, text) to service_role;
