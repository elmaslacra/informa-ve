#!/usr/bin/env bash
# Requires PostgreSQL 17 tools, age, age-keygen and Node.js. Uses only synthetic data.
set -euo pipefail
cd "$(dirname "$0")/.."
trial="$(mktemp -d)"
cleanup() {
  pg_ctl -D "$trial/db" -m fast stop >/dev/null 2>&1 || true
  rm -rf -- "$trial"
}
trap cleanup EXIT
export PGHOST=127.0.0.1 PGPORT="${ARRAKIS_TEST_PORT:-46671}" PGUSER=isolated
[[ "$PGPORT" =~ ^[0-9]{1,5}$ ]] || exit 1
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGDATABASE
initdb -D "$trial/db" --username="$PGUSER" --auth=trust --encoding=UTF8 --no-locale >/dev/null
pg_ctl -D "$trial/db" -l "$trial/pg.log" -o "-h 127.0.0.1 -p $PGPORT -c unix_socket_directories=''" -w start >/dev/null ||
  { cat "$trial/pg.log" >&2; exit 1; }
createdb arrakis_source
createdb arrakis_restore_trial
cat > "$trial/dependencies.sql" <<'SQL'
create schema auth;
create table auth.users(id uuid primary key,aud text,role text,created_at timestamptz,updated_at timestamptz);
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz,updated_at timestamptz,not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key,bucket_id text,name text);
alter table storage.objects enable row level security;
SQL
psql -X -v ON_ERROR_STOP=1 -d arrakis_source -q -c 'create role anon; create role authenticated; create role service_role;'
for db in arrakis_source arrakis_restore_trial; do
  psql -X -v ON_ERROR_STOP=1 -q -d "$db" -f "$trial/dependencies.sql"
done
psql -X -v ON_ERROR_STOP=1 -q -d arrakis_source -f supabase/bootstrap/reports_baseline.sql
for migration in supabase/migrations/*.sql; do
  psql -X -v ON_ERROR_STOP=1 -q -d arrakis_source -f "$migration"
done
psql -X -v ON_ERROR_STOP=1 -q -d arrakis_source <<'SQL'
insert into public.reports(sector,municipality,service,lat,lon,state)
  values('[SIMULACRO] Sector demo','Libertador','luz',10.48,-66.90,'Distrito Capital');
insert into informa_private.arrakis_audit(event,reason) values ('simulacro','Dato sintético de recuperación');
insert into informa_private.arrakis_redeemed(digest) values(repeat('e',64));
insert into auth.users(id) values ('774b2fa2-3ceb-475a-80f3-0faa27b78fac');
insert into informa_private.arrakis_operators(user_id) values ('774b2fa2-3ceb-475a-80f3-0faa27b78fac');
SQL
mkdir "$trial/backup" "$trial/scratch"
age-keygen -o "$trial/identity.txt" 2>/dev/null
age-keygen -y "$trial/identity.txt" > "$trial/recipients.txt"
printf '[arrakis_trial]\nhost=127.0.0.1\nport=%s\ndbname=arrakis_source\nuser=isolated\n' "$PGPORT" > "$trial/services.conf"
touch "$trial/pass"
chmod 600 "$trial/pass"
PGSERVICE=arrakis_trial PGSERVICEFILE="$trial/services.conf" PGPASSFILE="$trial/pass" \
  node scripts/arrakis-backup.mjs backup "$trial/backup" "$trial/recipients.txt"
archives=("$trial/backup/"*.dump.age)
archive="${archives[0]}"
node scripts/arrakis-backup.mjs verify "$archive" "$trial/identity.txt" "$trial/scratch"
node scripts/arrakis-backup.mjs restore-local "$archive" "$trial/identity.txt" "$trial/scratch" arrakis_restore_trial "$PGPORT" isolated
psql -X -v ON_ERROR_STOP=1 -q -d arrakis_restore_trial <<'SQL'
do $$ begin
  assert exists(select from public.reports where sector='[SIMULACRO] Sector demo');
  assert exists(select from informa_private.arrakis_audit where event='simulacro');
  assert not exists(select from informa_private.arrakis_operators);
  assert not exists(select from informa_private.arrakis_redeemed);
  assert not has_table_privilege('anon','public.reports','insert');
  assert not has_function_privilege('anon','public.arrakis_write(text,jsonb)','execute');
  assert not has_function_privilege('service_role','public.confirm_restoration(text,uuid,timestamp)','execute');
end $$;
SQL
psql -X -v ON_ERROR_STOP=1 -q -d arrakis_restore_trial -f supabase/tests/arrakis.sql
if node scripts/arrakis-backup.mjs restore-local "$archive" "$trial/identity.txt" "$trial/scratch" arrakis_restore_trial "$PGPORT" isolated; then
  exit 1
fi
cp "$archive" "$trial/truncated.age"
truncate -s -1 "$trial/truncated.age"
if node scripts/arrakis-backup.mjs verify "$trial/truncated.age" "$trial/identity.txt" "$trial/scratch"; then
  exit 1
fi
printf 'Ensayo local completado\n'
