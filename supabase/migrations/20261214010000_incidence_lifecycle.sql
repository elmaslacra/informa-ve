begin;

alter table public.reports
  add column closed_at timestamptz,
  add column confirmation_count smallint not null default 0,
  add constraint reports_confirmation_count_check
    check (confirmation_count between 0 and 3),
  add constraint reports_closed_at_check
    check (closed_at is null or (status = 'resuelto' and closed_at >= created_at));

create schema if not exists informa_private;
revoke all on schema informa_private from public, anon, authenticated;

create table informa_private.participation (
  actor text not null check (actor ~ '^[0-9a-f]{64}$'),
  action text not null check (action in ('report', 'confirm')),
  report_id uuid not null references public.reports(id),
  created_at timestamptz not null default clock_timestamp(),
  primary key (actor, action, report_id)
);

alter table informa_private.participation enable row level security;
create index participation_rate_idx
  on informa_private.participation (actor, action, created_at desc);

create function public.submit_incidence(
  p_actor text, p_report uuid, p_service text, p_municipality text,
  p_sector text, p_lat double precision, p_lon double precision, p_description text
)
returns public.reports
language plpgsql security definer set search_path = ''
as $$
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

  insert into public.reports (id, service, municipality, sector, lat, lon, description)
    values (p_report, p_service, p_municipality, btrim(p_sector),
            round(p_lat::numeric, 3), round(p_lon::numeric, 3),
            nullif(btrim(p_description), ''))
    returning * into result;
  insert into informa_private.participation (actor, action, report_id)
    values (p_actor, 'report', result.id);
  return result;
end;
$$;

create function public.confirm_restoration(p_actor text, p_report uuid)
returns public.reports
language plpgsql security definer set search_path = ''
as $$
declare
  result public.reports;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor, 0));
  select * into result from public.reports where id = p_report for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Incidencia no encontrada.';
  end if;

  if result.status = 'resuelto' or exists (
    select 1 from informa_private.participation
      where actor = p_actor and action = 'confirm' and report_id = p_report
  ) then
    return result;
  end if;

  if (select count(*) from informa_private.participation
      where actor = p_actor and action = 'confirm'
        and created_at > clock_timestamp() - interval '1 hour') >= 20 then
    raise sqlstate 'PT429' using message = 'Límite de confirmaciones alcanzado.';
  end if;

  insert into informa_private.participation (actor, action, report_id)
    values (p_actor, 'confirm', p_report);
  update public.reports
    set confirmation_count = confirmation_count + 1,
        status = case when confirmation_count = 2 then 'resuelto' else status end,
        closed_at = case when confirmation_count = 2 then clock_timestamp() else closed_at end
    where id = p_report returning * into result;
  return result;
end;
$$;

revoke insert, update, delete, truncate on public.reports from public, anon, authenticated;
revoke all on function public.submit_incidence(text, uuid, text, text, text, double precision, double precision, text)
  from public, anon, authenticated;
revoke all on function public.confirm_restoration(text, uuid) from public, anon, authenticated;
grant execute on function public.submit_incidence(text, uuid, text, text, text, double precision, double precision, text)
  to service_role;
grant execute on function public.confirm_restoration(text, uuid) to service_role;

commit;
