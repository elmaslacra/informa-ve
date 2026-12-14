alter table public.reports add column hidden_at timestamptz;
alter policy reports_public_read on public.reports using (hidden_at is null);

create table informa_private.moderation_log (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.reports(id),
  action text not null check (action in ('hide','restore','edit')),
  reason text not null check (char_length(btrim(reason)) between 1 and 300),
  changed_at timestamptz not null default clock_timestamp()
);
alter table informa_private.moderation_log enable row level security;

create function public.moderate_incidence(p_id uuid, p_action text, p_reason text, p_sector text, p_description text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_action = 'hide' then
    update public.reports set hidden_at = coalesce(hidden_at, clock_timestamp()) where id = p_id;
  elsif p_action = 'restore' then
    update public.reports set hidden_at = null where id = p_id;
  elsif p_action = 'edit' then
    update public.reports set sector = btrim(p_sector), description = nullif(btrim(p_description), '') where id = p_id;
  else
    raise sqlstate 'PT400' using message = 'Acción inválida';
  end if;
  if not found then
    raise sqlstate 'PT404' using message = 'Incidencia no encontrada';
  end if;
  insert into informa_private.moderation_log (report_id, action, reason)
    values (p_id, p_action, btrim(p_reason));
end;
$$;
revoke all on function public.moderate_incidence(uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.moderate_incidence(uuid,text,text,text,text) to service_role;
grant select on public.reports to service_role;

create function public.read_moderation_log()
returns table (report_id uuid, action text, reason text, changed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select report_id, action, reason, changed_at
    from informa_private.moderation_log order by id desc limit 50;
$$;
revoke all on function public.read_moderation_log() from public, anon, authenticated;
grant execute on function public.read_moderation_log() to service_role;

create or replace function public.confirm_restoration(p_actor text, p_report uuid)
returns public.reports
language plpgsql security definer set search_path = ''
as $$
declare
  result public.reports;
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

