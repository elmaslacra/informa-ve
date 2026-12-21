alter table public.reports
  add column outage_at timestamptz,
  add column restored_at timestamptz,
  add column outage_corroborations integer,
  add constraint reports_outage_corroborations_check check (outage_corroborations >= 0);
alter table public.reports alter column outage_corroborations set default 0;

alter table informa_private.participation
  add column observed_at timestamptz,
  drop constraint participation_action_check,
  add constraint participation_action_check check (action in ('report', 'confirm', 'corroborate'));

create index participation_restoration_times_idx
  on informa_private.participation (report_id) where action = 'confirm' and observed_at is not null;
create index reports_public_history_idx
  on public.reports (closed_at desc nulls last, id desc) where hidden_at is null and status = 'resuelto';

create function public.submit_national_incidence(
  p_actor text, p_report uuid, p_service text, p_municipality text, p_sector text,
  p_lat double precision, p_lon double precision, p_description text, p_state text,
  p_title text, p_outage_time timestamp without time zone
)
returns public.reports
language plpgsql security definer set search_path = '' as $$
declare
  result public.reports;
  outage_time timestamptz := p_outage_time at time zone 'America/Caracas';
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor, 0));

  select r.* into result
    from public.reports r
    join informa_private.participation p on p.report_id = r.id
    where r.id = p_report and p.actor = p_actor and p.action = 'report';
  if found then
    return result;
  end if;

  if outage_time is not null and (p_service <> 'luz' or not isfinite(outage_time) or outage_time > clock_timestamp()) then
    raise sqlstate 'PT422' using message = 'Hora de corte inválida.';
  end if;

  if (select count(*) from informa_private.participation
      where actor = p_actor and action = 'report'
        and created_at > clock_timestamp() - interval '1 hour') >= 5 then
    raise sqlstate 'PT429' using message = 'Límite de publicaciones alcanzado.';
  end if;

  insert into public.reports (id, service, municipality, sector, lat, lon, description, state, title, hidden_at, outage_at)
    values (p_report, p_service, p_municipality, btrim(p_sector),
            round(p_lat::numeric, 3), round(p_lon::numeric, 3),
            nullif(btrim(p_description), ''), p_state,
            case when p_service = 'otra' then btrim(p_title) end,
            case when p_service = 'otra' then clock_timestamp() end,
            outage_time)
    returning * into result;
  insert into informa_private.participation (actor, action, report_id)
    values (p_actor, 'report', result.id);
  return result;
end;
$$;

create or replace function public.submit_national_incidence(
  p_actor text, p_report uuid, p_service text, p_municipality text, p_sector text,
  p_lat double precision, p_lon double precision, p_description text, p_state text, p_title text
)
returns public.reports
language sql security definer set search_path = '' as $$
  select public.submit_national_incidence(
    p_actor, p_report, p_service, p_municipality, p_sector,
    p_lat, p_lon, p_description, p_state, p_title, null::timestamp
  );
$$;

create function public.corroborate_outage(p_actor text, p_report uuid)
returns public.reports
language plpgsql security definer set search_path = '' as $$
declare
  result public.reports;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor, 0));
  select * into result from public.reports where id = p_report for update;
  if not found or result.hidden_at is not null then
    raise sqlstate 'PT404' using message = 'Incidencia no encontrada.';
  end if;

  if exists (
    select 1 from informa_private.participation
      where actor = p_actor and action = 'corroborate' and report_id = p_report
  ) then
    return result;
  end if;

  if result.service <> 'luz' or result.status <> 'activo' or exists (
    select 1 from informa_private.participation
      where actor = p_actor and action = 'report' and report_id = p_report
  ) then
    raise sqlstate 'PT409' using message = 'El corte debe estar abierto y haber sido reportado por otro navegador.';
  end if;

  if (select count(*) from informa_private.participation
      where actor = p_actor and action = 'corroborate'
        and created_at > clock_timestamp() - interval '1 hour') >= 20 then
    raise sqlstate 'PT429' using message = 'Límite de corroboraciones alcanzado.';
  end if;

  insert into informa_private.participation (actor, action, report_id)
    values (p_actor, 'corroborate', p_report);
  update public.reports
    set outage_corroborations = coalesce(outage_corroborations, 0) + 1
    where id = p_report returning * into result;
  return result;
end;
$$;

create function public.confirm_restoration(
  p_actor text, p_report uuid, p_restoration_time timestamp without time zone
)
returns public.reports
language plpgsql security definer set search_path = '' as $$
declare
  result public.reports;
  observed_time timestamptz := p_restoration_time at time zone 'America/Caracas';
  estimated_restoration timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor, 0));
  select * into result from public.reports where id = p_report for update;
  if not found or result.hidden_at is not null then
    raise sqlstate 'PT404' using message = 'Incidencia no encontrada.';
  end if;

  if result.status = 'resuelto' or exists (
    select 1 from informa_private.participation
      where actor = p_actor and action = 'confirm' and report_id = p_report
  ) then
    return result;
  end if;

  if observed_time is not null and (
    result.service <> 'luz' or not isfinite(observed_time) or observed_time > clock_timestamp()
    or observed_time < date_trunc('minute', coalesce(result.outage_at, result.created_at))
  ) then
    raise sqlstate 'PT422' using message = 'Hora de restablecimiento inválida.';
  end if;

  if (select count(*) from informa_private.participation
      where actor = p_actor and action = 'confirm'
        and created_at > clock_timestamp() - interval '1 hour') >= 20 then
    raise sqlstate 'PT429' using message = 'Límite de confirmaciones alcanzado.';
  end if;

  insert into informa_private.participation (actor, action, report_id, observed_at)
    values (p_actor, 'confirm', p_report, observed_time);
  if result.confirmation_count = 2 then
    select percentile_disc(0.5) within group (order by observed_at) into estimated_restoration
      from informa_private.participation
      where report_id = p_report and action = 'confirm' and observed_at is not null;
  end if;

  update public.reports
    set confirmation_count = confirmation_count + 1,
        status = case when confirmation_count = 2 then 'resuelto' else status end,
        closed_at = case when confirmation_count = 2 then clock_timestamp() else closed_at end,
        outage_corroborations = case
          when confirmation_count = 2 then coalesce(outage_corroborations, 0) else outage_corroborations end,
        restored_at = estimated_restoration
    where id = p_report returning * into result;
  return result;
end;
$$;

create or replace function public.confirm_restoration(p_actor text, p_report uuid)
returns public.reports
language sql security definer set search_path = '' as $$
  select public.confirm_restoration(p_actor, p_report, null::timestamp);
$$;

revoke all on function public.submit_national_incidence(text, uuid, text, text, text, double precision, double precision, text, text, text, timestamp) from public, anon, authenticated;
revoke all on function public.corroborate_outage(text, uuid) from public, anon, authenticated;
revoke all on function public.confirm_restoration(text, uuid, timestamp) from public, anon, authenticated;
grant execute on function public.submit_national_incidence(text, uuid, text, text, text, double precision, double precision, text, text, text, timestamp) to service_role;
grant execute on function public.corroborate_outage(text, uuid) to service_role;
grant execute on function public.confirm_restoration(text, uuid, timestamp) to service_role;

notify pgrst, 'reload schema';
