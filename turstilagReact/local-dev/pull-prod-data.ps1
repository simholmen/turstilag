# Copies the production data into the LOCAL database.
# Production is only READ (pg_dump). Nothing is written there.
#
#   npm run local:data              # fetches a new dump from production and loads it
#   npm run local:data -- -Reuse    # loads the last dump again, without contacting production
#
# What happens:
#   1. Reads every table in the public schema from production (not admins, not users).
#   2. Runs new migrations locally (including ones not in production yet).
#   3. Empties the local tables, loads the data and creates a local admin user.
# The dump is saved in local-dev/data/ (ignored by git, it holds personal data).
param([switch]$Reuse, [string]$DumpPath = 'local-dev/data/prod-data.sql')

$ErrorActionPreference = 'Stop'
# Windows PowerShell 5 otherwise sends ASCII to docker, and æøå turn into '?'
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
[Console]::OutputEncoding = $OutputEncoding
Set-Location (Join-Path $PSScriptRoot '..')

$db = 'supabase_db_turstilagReact'
New-Item -ItemType Directory -Force local-dev/data | Out-Null

if (-not (docker ps --filter "name=^$db$" --format '{{.Names}}')) {
  throw 'Local Supabase is not running. Run `npm run local` first.'
}

if ($Reuse) {
  if (-not (Test-Path $DumpPath)) { throw "Could not find $DumpPath. Run without -Reuse to fetch a new dump." }
  Write-Host "1/3 Using existing dump: $DumpPath"
} else {
  $password = (Get-Content .env.local | Where-Object { $_ -match '^SUPABASE_DB_PASSWORD=' }) -replace '^SUPABASE_DB_PASSWORD=', '' -replace '"', ''
  if (-not $password) { throw 'Could not find SUPABASE_DB_PASSWORD in .env.local' }
  $env:SUPABASE_DB_PASSWORD = $password.Trim()

  Write-Host '1/3 Reading data from production (read only)...'
  npx supabase db dump --linked --data-only --schema public -x public.admins -f $DumpPath
  if ($LASTEXITCODE -ne 0) { throw 'Dump failed' }
}

Write-Host '2/3 Running new migrations locally...'
npx supabase migration up --local
if ($LASTEXITCODE -ne 0) { throw 'migration up failed' }

Write-Host '3/3 Emptying local tables and loading data...'
# All in one transaction: if anything goes wrong, the local database is left untouched.
# Only our own tables: never admins, and never tables owned by an extension (PostGIS keeps
# spatial_ref_sys in public; emptying it breaks every ST_AsGeoJSON).
$truncate = @'
DO $$ DECLARE t text; BEGIN
  SELECT string_agg(format('public.%I', c.relname), ', ') INTO t
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'admins'
    AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e');
  IF t IS NOT NULL THEN EXECUTE 'TRUNCATE ' || t || ' RESTART IDENTITY CASCADE'; END IF;
END $$;
'@
$data = Get-Content $DumpPath -Raw -Encoding UTF8

# Tables that only exist in production (e.g. renamed by hand, with no migration) get a temporary
# text table that is dropped again afterwards, so their data doesn't stop the load.
$localTables = docker exec $db psql -U postgres -d postgres -tA -c "select tablename from pg_tables where schemaname = 'public'"
$extraTables = @{}
foreach ($m in [regex]::Matches($data, '(?m)^INSERT INTO "public"\."([^"]+)" \(([^)]*)\)')) {
  $name = $m.Groups[1].Value
  if ($localTables -notcontains $name -and -not $extraTables.ContainsKey($name)) { $extraTables[$name] = $m.Groups[2].Value }
}
$createExtra = ''; $dropExtra = ''
foreach ($name in $extraTables.Keys) {
  Write-Host "   Skipping $name (only exists in production)"
  $columns = ($extraTables[$name] -split ',\s*' | ForEach-Object { "$_ text" }) -join ', '
  $createExtra += "CREATE TABLE public.""$name"" ($columns);`n"
  $dropExtra += "DROP TABLE public.""$name"";`n"
}

($truncate + "`n" + $createExtra + $data + "`n" + $dropExtra) |
  docker exec -i $db psql -v ON_ERROR_STOP=1 -q -1 -U postgres -d postgres
if ($LASTEXITCODE -ne 0) { throw 'Load failed (local database is unchanged)' }

node local-dev/create-admin.mjs
if ($LASTEXITCODE -ne 0) { throw 'Could not create local admin' }
Write-Host 'Done. Images live in production storage and are not shown locally.'
