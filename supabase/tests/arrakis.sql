-- Run only against the isolated database. The test data is rolled back.
begin;
set local plpgsql.check_asserts=on;
do $$
declare
  owner_actor text := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  fresh text := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  voter1 text := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  voter2 text := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  voter3 text := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  other text := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  first_id uuid := gen_random_uuid();
  short_id uuid := gen_random_uuid();
  later_id uuid := gen_random_uuid();
  protected_id uuid := gen_random_uuid();
  third_short_id uuid := gen_random_uuid();
  result public.reports;
begin
  update informa_private.arrakis_policy set report_wait_seconds=0, vote_gap_seconds=0;
  insert into informa_private.arrakis_actors(actor,first_seen)
    values (owner_actor,now()-interval '10 days'),(voter1,now()-interval '10 days'),
      (voter2,now()-interval '10 days'),(voter3,now()-interval '10 days'),(other,now()-interval '10 days')
    on conflict (actor) do update set first_seen=excluded.first_seen,blocked=false,restricted_until=null;
  result:=public.submit_national_incidence(owner_actor,first_id,'luz','Libertador','[ARRAKIS SQL] Sur',10.48,-66.90,'','Distrito Capital',null,null);
  assert result.status='activo';
  assert public.arrakis_redeem_challenge(owner_actor);
  assert not public.arrakis_redeem_challenge(owner_actor);
  assert (public.submit_national_incidence(owner_actor,first_id,'luz','Libertador','[ARRAKIS SQL] Sur',10.48,-66.90,'','Distrito Capital',null,null)).id=first_id;
  begin
    perform public.submit_national_incidence(owner_actor,gen_random_uuid(),'luz','Chacao','[ARRAKIS SQL] Otro sector',10.49,-66.85,'','Miranda',null,null);
    raise exception 'Se aceptó una segunda incidencia activa';
  exception when sqlstate 'PT409' then assert sqlerrm='active_category'; end;
  begin
    perform public.submit_national_incidence(other,gen_random_uuid(),'luz','Libertador','[ARRAKIS SQL] Sur',10.48,-66.90,'','Distrito Capital',null,null);
    raise exception 'Se aceptó un reporte cercano duplicado';
  exception when sqlstate 'PT409' then assert sqlerrm='nearby_same_sector'; end;

  update public.reports set created_at=now()-interval '7 hours' where id=first_id;
  perform public.arrakis_register_actor(fresh);
  begin
    perform public.confirm_restoration(fresh,first_id,null);
    raise exception 'Se aceptó un identificador nuevo';
  exception when sqlstate 'PT403' then assert sqlerrm='close_ineligible'; end;
  begin
    perform public.arrakis_resolve_own(other,first_id,null);
    raise exception 'Un navegador ajeno usó el cierre del autor';
  exception when sqlstate 'PT403' then assert sqlerrm='author_required'; end;
  result:=public.corroborate_outage(other,first_id);
  assert result.outage_corroborations=1;
  result:=public.confirm_restoration(voter1,first_id,null);
  assert result.confirmation_count=1 and result.status='activo';
  result:=public.confirm_restoration(voter1,first_id,null);
  assert result.confirmation_count=1;
  result:=public.confirm_restoration(voter2,first_id,null);
  assert result.confirmation_count=2 and result.status='activo';
  result:=public.confirm_restoration(voter3,first_id,null);
  assert result.confirmation_count=3 and result.status='resuelto' and result.closure_source='comunidad' and result.integrity='valid';

  perform public.submit_national_incidence(owner_actor,short_id,'luz','Libertador','[ARRAKIS SQL] Sur',10.48,-66.90,'','Distrito Capital',null,null);
  result:=public.arrakis_resolve_own(owner_actor,short_id,null);
  assert result.status='resuelto' and result.closure_source='autor' and result.integrity='short_review';
  assert result.confirmation_count=0;
  assert exists(select 1 from informa_private.arrakis_audit where event='short_closure' and reference=short_id::text);
  assert exists(select 1 from public.reports where id=short_id and integrity='short_review');

  perform public.submit_national_incidence(owner_actor,later_id,'agua','Libertador','[ARRAKIS SQL] Norte',10.49,-66.91,'','Distrito Capital',null,null);
  update informa_private.arrakis_actors set restricted_until=now()+interval '1 hour' where actor=owner_actor;
  begin
    perform public.arrakis_resolve_own(owner_actor,later_id,null);
    raise exception 'Se ignoró la restricción';
  exception when sqlstate 'PT403' then assert sqlerrm='participation_restricted'; end;
  update informa_private.arrakis_actors set restricted_until=null,blocked=true where actor=owner_actor;
  begin
    perform public.submit_national_incidence(owner_actor,gen_random_uuid(),'gas','Libertador','[ARRAKIS SQL] Norte',10.49,-66.91,'','Distrito Capital',null,null);
    raise exception 'Se ignoró el bloqueo';
  exception when sqlstate 'PT403' then assert sqlerrm='participation_restricted'; end;
  update informa_private.arrakis_actors set blocked=false where actor=owner_actor;
  perform public.arrakis_resolve_own(owner_actor,later_id,null);
  perform public.submit_national_incidence(owner_actor,third_short_id,'gas','Libertador','[ARRAKIS SQL] Sur',10.48,-66.90,'','Distrito Capital',null,null);
  perform public.arrakis_resolve_own(owner_actor,third_short_id,null);
  assert exists (select 1 from informa_private.arrakis_audit where event='review_repeated_author_closures' and reference=owner_actor);
  assert not (select blocked from informa_private.arrakis_actors where actor=owner_actor);
  perform public.submit_national_incidence(fresh,gen_random_uuid(),'agua','Libertador','[ARRAKIS SQL] Visible',10.50,-66.90,'','Distrito Capital',null,null);
  update informa_private.arrakis_policy set protection_until=now()+interval '30 minutes';
  result:=public.submit_national_incidence(other,protected_id,'gas','Libertador','[ARRAKIS SQL] Protegida',10.49,-66.91,'','Distrito Capital',null,null);
  assert result.hidden_at is not null;
end
$$;

do $$
begin
  assert not has_table_privilege('anon','public.reports','insert');
  assert not has_table_privilege('authenticated','public.reports','update');
  assert not has_function_privilege('anon','public.arrakis_manage(text,text,text,text)','execute');
  assert not has_function_privilege('authenticated','public.arrakis_resolve_own(text,uuid,timestamp)','execute');
  assert not has_column_privilege('anon','public.reports','confirmation_count','select');
  assert not has_schema_privilege('anon','informa_private','usage');
end $$;

set local role anon;
do $$
begin
  assert not exists(select 1 from public.reports where status='resuelto');
  assert exists(select 1 from public.reports where sector='[ARRAKIS SQL] Visible' and status='activo');
  assert not exists(select 1 from public.reports where sector='[ARRAKIS SQL] Protegida');
end $$;
reset role;

set local role authenticated;
do $$
begin
  assert not exists(select 1 from public.reports where status='resuelto');
  assert exists(select 1 from public.reports where sector='[ARRAKIS SQL] Visible' and status='activo');
  begin
    perform public.arrakis_overview(null,null);
    raise exception 'Sesión sin autorización obtuvo el panel';
  exception when sqlstate 'PT404' then null;
  end;
  begin
    perform public.arrakis_manage('protect','','[ARRAKIS SQL] Denegada',null);
    raise exception 'Sesión sin autorización cambió la configuración';
  exception when sqlstate 'PT404' then null;
  end;
end $$;
reset role;
-- Simulated claims supplied internally by PostgreSQL for a temporary test session.
do $$
declare
  operator_id uuid := gen_random_uuid();
  session_id uuid := gen_random_uuid();
  summary jsonb;
begin
  insert into auth.users(id,aud,role,created_at,updated_at)
    values(operator_id,'authenticated','authenticated',now(),now());
  insert into auth.sessions(id,user_id,created_at,updated_at) values(session_id,operator_id,now(),now());
  insert into informa_private.arrakis_operators(user_id) values(operator_id);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',operator_id,'session_id',session_id,'aal','aal1','iat',extract(epoch from now())::bigint)::text,true);
  assert public.arrakis_operator_ready();
  begin
    perform public.arrakis_overview(null,null);
    raise exception 'Se concedió el panel con una sola verificación';
  exception when sqlstate 'PT404' then null;
  end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',operator_id,'session_id',session_id,'aal','aal2','iat',extract(epoch from now())::bigint)::text,true);
  summary:=public.arrakis_overview('resuelto',null);
  assert jsonb_typeof(summary->'reports')='array';
  assert exists(select 1 from jsonb_array_elements(summary->'reports') as r
    where r->>'sector'='[ARRAKIS SQL] Sur' and r->>'closure_source'='comunidad' and r->>'closed_at' is not null);
  assert jsonb_typeof(summary->'domains')='array';
  perform public.arrakis_manage('setting','minimum_public_minutes','Prueba reversible de auditoría','6');
  assert (select minimum_public_minutes from informa_private.arrakis_policy)=6;
  assert exists (select 1 from informa_private.arrakis_audit a
    where a.event='setting' and a.operator_id=auth.uid() and a.reason='Prueba reversible de auditoría');
  assert not public.arrakis_photo_access(gen_random_uuid());
  update informa_private.arrakis_operators set active=false where user_id=auth.uid();
  begin
    perform public.arrakis_overview(null,null);
    raise exception 'Autorización revocada siguió vigente';
  exception when sqlstate 'PT404' then null;
  end;
end $$;

select 'AAL2, auditoría, publicación, cierres, duplicados, revisión, sanciones, protección y permisos verificados' as result;
rollback;
