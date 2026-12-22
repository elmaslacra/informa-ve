alter table public.reports
  add column integrity text not null default 'valid' check (integrity in ('valid','short_review')),
  add column closure_source text check (closure_source in ('autor','comunidad'));

alter policy reports_public_read on public.reports using (hidden_at is null and integrity = 'valid');
grant select (closure_source) on public.reports to anon, authenticated;

alter table informa_private.participation drop constraint participation_action_check,
  add constraint participation_action_check check (action in ('report','confirm','corroborate','author_close'));
create index arrakis_report_participants on informa_private.participation (report_id, action, created_at desc);
create index arrakis_active_location on public.reports (state, municipality, service, lat, lon)
  where status = 'activo';

create table informa_private.arrakis_policy (
  singleton boolean primary key default true check (singleton),
  max_reports int not null default 5 check (max_reports between 1 and 5),
  report_wait_seconds int not null default 60 check (report_wait_seconds between 0 and 3600),
  minimum_public_minutes int not null default 5 check (minimum_public_minutes between 1 and 120),
  minimum_actor_hours int not null default 24 check (minimum_actor_hours between 1 and 720),
  minimum_points int not null default 0 check (minimum_points between 0 and 20),
  trusted_points int not null default 3 check (trusted_points between 1 and 20),
  high_trust_points int not null default 8 check (high_trust_points between trusted_points and 20),
  vote_gap_seconds int not null default 30 check (vote_gap_seconds between 0 and 900),
  restriction_hours int not null default 24 check (restriction_hours between 1 and 720),
  anomaly_threshold int not null default 40 check (anomaly_threshold between 10 and 1000),
  protect_automatically boolean not null default false,
  protection_until timestamptz
);
insert into informa_private.arrakis_policy default values;

create table informa_private.arrakis_actors (
  actor text primary key check (actor ~ '^[0-9a-f]{64}$'),
  first_seen timestamptz not null default clock_timestamp(),
  trust_points int not null default 0 check (trust_points between 0 and 20),
  restricted_until timestamptz,
  blocked boolean not null default false
);
insert into informa_private.arrakis_actors (actor, first_seen)
  select actor, min(created_at) from informa_private.participation group by actor;

create table informa_private.arrakis_operators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true
);

create table informa_private.arrakis_audit (
  id bigint generated always as identity primary key,
  happened_at timestamptz not null default clock_timestamp(),
  operator_id uuid,
  event text not null,
  reference text,
  reason text,
  detail jsonb
);

create table informa_private.arrakis_signal (
  bucket timestamptz not null,
  kind text not null,
  hits int not null default 1,
  primary key (bucket, kind)
);

alter table informa_private.arrakis_policy enable row level security;
alter table informa_private.arrakis_actors enable row level security;
alter table informa_private.arrakis_operators enable row level security;
alter table informa_private.arrakis_audit enable row level security;
alter table informa_private.arrakis_signal enable row level security;

create table informa_private.arrakis_redeemed (
  digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null default (clock_timestamp() + interval '10 minutes')
);
create index arrakis_redemption_expiry on informa_private.arrakis_redeemed(expires_at);
alter table informa_private.arrakis_redeemed enable row level security;

create function public.arrakis_redeem_challenge(p_digest text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into informa_private.arrakis_redeemed(digest) values(p_digest)
    on conflict (digest) do update set expires_at=excluded.expires_at
    where arrakis_redeemed.expires_at < clock_timestamp();
  return found;
end;
$$;
revoke all on function public.arrakis_redeem_challenge(text) from public, anon, authenticated;
grant execute on function public.arrakis_redeem_challenge(text) to service_role;

create function public.arrakis_register_actor(p_actor text)
returns void language sql security definer set search_path = '' as $$
  insert into informa_private.arrakis_actors(actor) values (p_actor) on conflict do nothing;
$$;

create function informa_private.arrakis_check_participation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  settings informa_private.arrakis_policy;
  identity informa_private.arrakis_actors;
  incident public.reports;
  protected boolean;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.actor, 0));
  perform public.arrakis_register_actor(new.actor);
  select * into identity from informa_private.arrakis_actors where actor = new.actor;
  select * into settings from informa_private.arrakis_policy;
  select * into incident from public.reports where id = new.report_id;
  protected := coalesce(settings.protection_until > statement_timestamp(), false);

  if identity.blocked or identity.restricted_until > statement_timestamp() then
    raise sqlstate 'PT403' using message = 'participation_restricted';
  end if;

  if new.action = 'report' then
    if exists (
      select 1 from informa_private.participation p join public.reports r on r.id = p.report_id
      where p.actor = new.actor and p.action = 'report' and r.status = 'activo'
        and r.service = incident.service and (r.service <> 'otra' or r.hidden_at is not null)
    ) then raise sqlstate 'PT409' using message = 'active_category'; end if;

    if (select count(*) from informa_private.participation where actor = new.actor and action = 'report'
      and created_at > clock_timestamp() - interval '1 hour') >= settings.max_reports
      or (settings.report_wait_seconds > 0 and exists (select 1 from informa_private.participation where actor = new.actor and action = 'report'
        and created_at > clock_timestamp() - make_interval(secs => settings.report_wait_seconds * (case when protected then 2 else 1 end))))
    then raise sqlstate 'PT429' using message = 'report_rate'; end if;

    -- Serialize candidate reports from the same municipality and category before comparing points.
    perform pg_catalog.pg_advisory_xact_lock(73531, pg_catalog.hashtext(incident.state || '|' || incident.municipality || '|' || incident.service));
    if exists (
      select 1 from public.reports r
      where r.id <> incident.id and r.service = incident.service and r.status = 'activo'
        and r.state = incident.state and r.municipality = incident.municipality
        and r.hidden_at is null and lower(btrim(r.sector)) = lower(btrim(incident.sector))
        and abs(r.lat - incident.lat) <= 0.0011 and abs(r.lon - incident.lon) <= 0.0011
    ) then raise sqlstate 'PT409' using message = 'nearby_same_sector'; end if;

    if protected and identity.trust_points = 0 then
      update public.reports set hidden_at = coalesce(hidden_at, clock_timestamp()) where id = incident.id;
    end if;
  elsif new.action = 'confirm' then
    if identity.first_seen >= incident.created_at
      or identity.first_seen > statement_timestamp() - make_interval(hours => settings.minimum_actor_hours * (case when protected then 2 else 1 end))
      or identity.trust_points < settings.minimum_points
      or exists (select 1 from informa_private.participation where actor = new.actor and action = 'report' and report_id = new.report_id)
    then raise sqlstate 'PT403' using message = 'close_ineligible'; end if;

    if exists (select 1 from informa_private.participation where report_id = new.report_id and action = 'confirm'
      and created_at > clock_timestamp() - make_interval(secs => settings.vote_gap_seconds))
    then raise sqlstate 'PT429' using message = 'close_vote_spacing'; end if;
  end if;
  return new;
end;
$$;
create trigger arrakis_check_participation before insert on informa_private.participation
  for each row execute function informa_private.arrakis_check_participation();

create function informa_private.arrakis_classify_closure()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  minimum_minutes int;
  author_actor text;
begin
  if old.status <> 'activo' or new.status <> 'resuelto' or new.closed_at is null then return new; end if;
  new.closure_source := coalesce(new.closure_source, 'comunidad');
  select minimum_public_minutes into minimum_minutes from informa_private.arrakis_policy;
  if new.closed_at < new.created_at + make_interval(mins => minimum_minutes) then
    new.integrity := 'short_review';
    insert into informa_private.arrakis_audit(event, reference) values ('short_closure', new.id::text);
    if new.closure_source = 'autor' then
      select actor into author_actor from informa_private.participation where report_id = new.id and action = 'author_close';
      if 3 = (
        select count(*) from informa_private.participation p join public.reports r on r.id = p.report_id
        where p.actor = author_actor and p.action = 'author_close' and r.integrity = 'short_review'
          and r.closed_at > clock_timestamp() - interval '30 days'
      ) + 1 then
        insert into informa_private.arrakis_audit(event, reference) values ('review_repeated_author_closures', author_actor);
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger arrakis_classify_closure before update of status on public.reports
  for each row execute function informa_private.arrakis_classify_closure();

create function public.arrakis_resolve_own(
  p_actor text, p_report uuid, p_restoration_time timestamp without time zone
)
returns public.reports language plpgsql security definer set search_path = '' as $$
declare
  incident public.reports;
  observed timestamptz := p_restoration_time at time zone 'America/Caracas';
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor, 0));
  select * into incident from public.reports where id = p_report for update;
  if not found or incident.hidden_at is not null then raise sqlstate 'PT404'; end if;
  if not exists (select 1 from informa_private.participation where actor = p_actor and action = 'report' and report_id = p_report)
  then raise sqlstate 'PT403' using message = 'author_required'; end if;
  if incident.status = 'resuelto' then return incident; end if;
  if observed is not null and (incident.service <> 'luz' or not isfinite(observed) or observed > clock_timestamp()
    or observed < date_trunc('minute', coalesce(incident.outage_at, incident.created_at)))
  then raise sqlstate 'PT422'; end if;

  insert into informa_private.participation(actor, action, report_id, observed_at)
    values (p_actor, 'author_close', p_report, observed);
  update public.reports set status = 'resuelto', closed_at = clock_timestamp(),
    restored_at = observed, closure_source = 'autor', outage_corroborations = coalesce(outage_corroborations, 0)
    where id = p_report returning * into incident;
  return incident;
end;
$$;

-- Aggregated by hour. A report surge alone is not a trigger for emergency restrictions.
create function public.arrakis_signal(p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  hour_start timestamptz := date_trunc('hour', statement_timestamp());
begin
  if p_kind not in ('report_rate','active_category','nearby_same_sector','close_ineligible','close_vote_spacing',
    'participation_restricted','challenge_rejected','participation_rate','login_rejected','login_accepted','duplicate_confirmation') then return; end if;
  insert into informa_private.arrakis_signal(bucket,kind) values (hour_start,p_kind)
    on conflict (bucket,kind) do update set hits = arrakis_signal.hits + 1;
  if p_kind in ('close_ineligible','close_vote_spacing') then
    update informa_private.arrakis_policy p set protection_until = statement_timestamp() + interval '30 minutes'
      where p.protect_automatically and coalesce(p.protection_until, '-infinity') <= statement_timestamp()
        and (select coalesce(sum(hits),0) from informa_private.arrakis_signal
          where bucket = hour_start and kind in ('close_ineligible','close_vote_spacing')) >= p.anomaly_threshold
        and (select count(*) from informa_private.arrakis_signal
          where bucket = hour_start and kind in ('close_ineligible','close_vote_spacing')) = 2;
    if found then insert into informa_private.arrakis_audit(event) values ('automatic_protection'); end if;
  end if;
end;
$$;

create function informa_private.arrakis_operator(p_mfa boolean)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  operator_id uuid := auth.uid();
begin
  if operator_id is null
    or coalesce((auth.jwt()->>'iat')::bigint,0) < extract(epoch from (statement_timestamp()-interval '15 minutes'))
    or (p_mfa and coalesce(auth.jwt()->>'aal','') <> 'aal2')
    or not exists (select 1 from informa_private.arrakis_operators where user_id = operator_id and active)
    or not exists (select 1 from auth.sessions s where s.user_id = operator_id
          and s.id::text = auth.jwt()->>'session_id' and (s.not_after is null or s.not_after > now()))
  then raise sqlstate 'PT404'; end if;
  return operator_id;
end;
$$;

create function public.arrakis_operator_ready()
returns boolean language sql stable security definer set search_path = '' as $$
  select informa_private.arrakis_operator(false) is not null;
$$;

create table public.informa_domains (
  hostname text primary key,
  authorized boolean not null default true
);
insert into public.informa_domains(hostname) values ('informa-ve.vercel.app');
alter table public.informa_domains enable row level security;
revoke all on public.informa_domains from public, anon, authenticated;
grant select on public.informa_domains to anon, authenticated;
create policy informa_public_domains on public.informa_domains for select to anon, authenticated using (authorized);

create function public.arrakis_login_gate()
returns boolean language sql security definer set search_path = '' as $$
  insert into informa_private.arrakis_signal(bucket,kind)
    values (date_trunc('minute',statement_timestamp()), 'login_attempt')
    on conflict (bucket,kind) do update set hits=arrakis_signal.hits+1
    returning hits<=12;
$$;
revoke all on function public.arrakis_login_gate() from public, anon, authenticated;
grant execute on function public.arrakis_login_gate() to service_role;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('informa-complaints-private','informa-complaints-private',false,2097152,array['image/webp']);

create policy arrakis_private_complaint_images on storage.objects as restrictive
for all to anon, authenticated using (bucket_id <> 'informa-complaints-private')
with check (bucket_id <> 'informa-complaints-private');

create function public.arrakis_photo_access(p_report uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  perform informa_private.arrakis_operator(true);
  return exists (select 1 from public.reports r join storage.objects o
    on o.bucket_id='informa-complaints-private' and o.name=r.id::text || '.webp'
    where r.id=p_report and r.service='otra');
end;
$$;
revoke all on function public.arrakis_photo_access(uuid) from public, anon, authenticated, service_role;
grant execute on function public.arrakis_photo_access(uuid) to authenticated;

create function public.arrakis_overview(p_status text, p_service text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform informa_private.arrakis_operator(true);
  return jsonb_build_object(
    'policy', (select to_jsonb(p) - 'singleton' from informa_private.arrakis_policy p),
    'active', (select coalesce(jsonb_object_agg(service,total),'{}') from (
      select service, count(*) total from public.reports where status='activo' and hidden_at is null group by service) counts),
    'resolved', (select count(*) from public.reports where status='resuelto' and integrity='valid' and hidden_at is null),
    'review', (select count(*) from public.reports where integrity='short_review' or (status='activo' and hidden_at is not null)),
    'blocked', (select count(*) from informa_private.arrakis_actors where blocked),
    'restricted', (select count(*) from informa_private.arrakis_actors where not blocked and restricted_until > now()),
    'signals', (select coalesce(jsonb_agg(to_jsonb(s) order by bucket desc, kind),'[]') from (
      select * from informa_private.arrakis_signal where bucket >= now()-interval '48 hours' order by bucket desc limit 60) s),
    'reports', (select coalesce(jsonb_agg(to_jsonb(r) order by created_at desc),'[]') from (
      select id, sector, state, municipality, service, lat, lon, title, description, created_at, closed_at,
        closure_source, status, integrity, hidden_at, confirmation_count, outage_corroborations,
        service='otra' and exists (select 1 from storage.objects o
          where o.bucket_id='informa-complaints-private' and o.name=p.id::text || '.webp') as has_photo
      from public.reports p
      where (p_service is null or p_service=service)
        and (p_status is null or p_status=status or (p_status='revision' and (integrity='short_review' or hidden_at is not null)))
      order by created_at desc limit 100) r),
    'actors', (select coalesce(jsonb_agg(to_jsonb(a) order by first_seen desc),'[]') from (
      select actor, first_seen, trust_points, restricted_until, blocked,
        (select count(*) from informa_private.participation p where p.actor=a.actor) as participations,
        (select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc),'[]') from (
          select action, report_id, created_at from informa_private.participation
          where actor=a.actor order by created_at desc limit 15) p) as recent
      from informa_private.arrakis_actors a order by first_seen desc limit 50) a),
    'domains', (select coalesce(jsonb_agg(to_jsonb(d) order by hostname),'[]') from public.informa_domains d),
    'audit', (select coalesce(jsonb_agg(to_jsonb(a) order by id desc),'[]') from (
      select id, happened_at, event, reference, reason, detail from informa_private.arrakis_audit order by id desc limit 60) a)
  );
end;
$$;

create function public.arrakis_manage(p_action text, p_target text, p_reason text, p_value text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  operator_id uuid := informa_private.arrakis_operator(true);
  before_change jsonb;
  after_change jsonb;
  setting_value int;
begin
  if p_reason is null or length(btrim(p_reason)) not between 3 and 300 then raise sqlstate 'PT400'; end if;
  case
    when p_action in ('hide','restore','accept_short','reject') then
      select to_jsonb(r) into before_change from (
        select integrity, hidden_at, status from public.reports where id=p_target::uuid for update) r;
      if not found then raise sqlstate 'PT404'; end if;
      if p_action='restore' and before_change->>'status'='resuelto'
        and not exists (select 1 from public.reports where id=p_target::uuid and closed_at is not null)
      then raise sqlstate 'PT409'; end if;
      update public.reports set
        hidden_at = case when p_action in ('hide','reject') then coalesce(hidden_at,clock_timestamp())
          when p_action='restore' then null else hidden_at end,
        status = case when p_action='reject' then 'resuelto' else status end,
        integrity = case when p_action='accept_short' then 'valid' else integrity end
      where id=p_target::uuid
      returning jsonb_build_object('integrity',integrity,'hidden_at',hidden_at,'status',status) into after_change;
    when p_action in ('restrict','block','reinstate','trust') then
      select to_jsonb(a)-'actor' into before_change from informa_private.arrakis_actors a where actor=p_target for update;
      if not found then raise sqlstate 'PT404'; end if;
      update informa_private.arrakis_actors set
        restricted_until = case when p_action='restrict' then statement_timestamp() + make_interval(hours =>
          (select restriction_hours from informa_private.arrakis_policy))
          when p_action='reinstate' then null else restricted_until end,
        blocked = case when p_action='block' then true when p_action='reinstate' then false else blocked end,
        trust_points = case when p_action='trust' then p_value::int else trust_points end
      where actor=p_target returning to_jsonb(arrakis_actors)-'actor' into after_change;
    when p_action in ('protect','relax','automatic','setting') then
      select to_jsonb(p) into before_change from informa_private.arrakis_policy p for update;
      if p_action='setting' and p_target not in ('max_reports','report_wait_seconds','minimum_public_minutes',
        'minimum_actor_hours','minimum_points','trusted_points','high_trust_points','vote_gap_seconds','restriction_hours','anomaly_threshold')
      then raise sqlstate 'PT400'; end if;
      if p_action='setting' then setting_value := p_value::int; end if;
      update informa_private.arrakis_policy set
        max_reports = case when p_action='setting' and p_target='max_reports' then setting_value else max_reports end,
        report_wait_seconds = case when p_action='setting' and p_target='report_wait_seconds' then setting_value else report_wait_seconds end,
        minimum_public_minutes = case when p_action='setting' and p_target='minimum_public_minutes' then setting_value else minimum_public_minutes end,
        minimum_actor_hours = case when p_action='setting' and p_target='minimum_actor_hours' then setting_value else minimum_actor_hours end,
        minimum_points = case when p_action='setting' and p_target='minimum_points' then setting_value else minimum_points end,
        trusted_points = case when p_action='setting' and p_target='trusted_points' then setting_value else trusted_points end,
        high_trust_points = case when p_action='setting' and p_target='high_trust_points' then setting_value else high_trust_points end,
        vote_gap_seconds = case when p_action='setting' and p_target='vote_gap_seconds' then setting_value else vote_gap_seconds end,
        restriction_hours = case when p_action='setting' and p_target='restriction_hours' then setting_value else restriction_hours end,
        anomaly_threshold = case when p_action='setting' and p_target='anomaly_threshold' then setting_value else anomaly_threshold end,
        protect_automatically = case when p_action='automatic' then p_value::boolean else protect_automatically end,
        protection_until = case when p_action='protect' then statement_timestamp()+interval '30 minutes'
          when p_action='relax' then null else protection_until end
      returning to_jsonb(arrakis_policy) into after_change;
    when p_action='availability' then
      if p_target not in ('hosting','dns','supabase','cartografia','cantv','movistar','digitel','otra_red')
        or p_value not in ('accesible','no_accesible','anomalia') then raise sqlstate 'PT400'; end if;
      after_change := jsonb_build_object('result',p_value);
    when p_action in ('authorize_domain','retire_domain') then
      if p_target is null or char_length(p_target)>253
        or p_target !~ '^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$'
        or (p_target='informa-ve.vercel.app' and p_action='retire_domain') then raise sqlstate 'PT400'; end if;
      select to_jsonb(d) into before_change from public.informa_domains d where hostname=p_target for update;
      insert into public.informa_domains(hostname,authorized) values (p_target,p_action='authorize_domain')
        on conflict (hostname) do update set authorized=excluded.authorized
        returning to_jsonb(informa_domains) into after_change;
    else raise sqlstate 'PT400';
  end case;
  insert into informa_private.arrakis_audit(operator_id,event,reference,reason,detail)
    values (operator_id,p_action,nullif(p_target,''),btrim(p_reason),jsonb_build_object('before',before_change,'after',after_change));
end;
$$;

revoke all on function public.arrakis_register_actor(text), public.arrakis_signal(text),
  public.arrakis_resolve_own(text,uuid,timestamp) from public, anon, authenticated;
grant execute on function public.arrakis_register_actor(text), public.arrakis_signal(text),
  public.arrakis_resolve_own(text,uuid,timestamp) to service_role;
revoke all on function public.arrakis_operator_ready(), public.arrakis_overview(text,text),
  public.arrakis_manage(text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.arrakis_operator_ready(), public.arrakis_overview(text,text),
  public.arrakis_manage(text,text,text,text) to authenticated;
revoke all on function informa_private.arrakis_check_participation(), informa_private.arrakis_classify_closure(),
  informa_private.arrakis_operator(boolean) from public, anon, authenticated;

create or replace function public.submit_national_incidence(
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
  select * into result from public.reports where id = p_report;
  return result;
end;
$$;

create or replace function public.confirm_restoration(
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

  if exists (
    select 1 from informa_private.participation
      where actor = p_actor and action = 'confirm' and report_id = p_report
  ) then
    perform public.arrakis_signal('duplicate_confirmation');
    return result;
  end if;
  if result.status = 'resuelto' then return result; end if;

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

notify pgrst, 'reload schema';
