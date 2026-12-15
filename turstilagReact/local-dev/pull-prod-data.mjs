// Copies the production data into the LOCAL database. Works on Mac, Linux and Windows.
// Production is only READ (pg_dump). Nothing is written there.
//
//   npm run local:data                      # fetches a new dump from production and loads it
//   npm run local:data -- --reuse           # loads the last dump again, without contacting production
//   npm run local:data -- --reuse <file>    # loads another dump file
//
// What happens:
//   1. Reads every table in the public schema from production (not admins, not users).
//   2. Runs new migrations locally (including ones not in production yet).
//   3. Empties the local tables, loads the data and creates a local admin user.
// The dump is saved in local-dev/data/ (ignored by git, it holds personal data).
import { execFileSync, execSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

const DB = 'supabase_db_turstilagReact'
const DEFAULT_DUMP = 'local-dev/data/prod-data.sql'
const PARTIAL_DUMP = 'local-dev/data/prod-data.partial.sql'

function fail(message) {
  console.error(`\nError: ${message}`)
  process.exit(1)
}

function run(command, message, env = process.env) {
  try {
    execSync(command, { stdio: 'inherit', env })
  } catch {
    fail(message)
  }
}

const psql = (args, options) =>
  execFileSync('docker', ['exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', ...args], options)

const args = process.argv.slice(2)
const reuse = args.some((arg) => /^--?reuse$/i.test(arg))
const unknown = args.filter((arg) => arg.startsWith('-') && !/^--?reuse$/i.test(arg))
const file = args.find((arg) => !arg.startsWith('-'))
if (unknown.length) fail(`Unknown option: ${unknown.join(', ')}`)
if (file && !reuse) fail('A dump file can only be given together with --reuse.')

const dumpPath = file ? resolve(file) : DEFAULT_DUMP
process.chdir(resolve(import.meta.dirname, '..'))

let running = ''
try {
  running = execFileSync('docker', ['ps', '--filter', `name=^${DB}$`, '--format', '{{.Names}}'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
} catch {
  fail('Docker is not running. Start Docker Desktop and run `npm run local` first.')
}
if (!running.trim()) fail('Local Supabase is not running. Run `npm run local` first.')

if (reuse) {
  if (!existsSync(dumpPath)) fail(`Could not find ${dumpPath}. Run without --reuse to fetch a new dump.`)
  console.log(`1/3 Using existing dump: ${dumpPath}`)
} else {
  const envFile = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : ''
  const password = envFile
    .match(/^SUPABASE_DB_PASSWORD=(.*)$/m)?.[1]
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2')
  if (!password) fail('Could not find SUPABASE_DB_PASSWORD in .env.local')

  console.log('1/3 Reading data from production (read only)...')
  mkdirSync('local-dev/data', { recursive: true })
  // A failed dump must not replace the last good one
  rmSync(PARTIAL_DUMP, { force: true })
  run(
    `npx supabase db dump --linked --data-only --schema public -x public.admins -f ${PARTIAL_DUMP}`,
    'Dump failed. Nothing was changed. Are you logged in (`npx supabase login`)?',
    { ...process.env, SUPABASE_DB_PASSWORD: password },
  )
  chmodSync(PARTIAL_DUMP, 0o600)
  renameSync(PARTIAL_DUMP, dumpPath)
}

console.log('2/3 Running new migrations locally...')
run('npx supabase migration up --local', 'Migrations failed. The data was not loaded.')

console.log('3/3 Emptying local tables and loading data...')
// Only our own tables: never admins, and never tables owned by an extension (PostGIS keeps
// spatial_ref_sys in public; emptying it breaks every ST_AsGeoJSON).
const truncate = `
DO $$ DECLARE t text; BEGIN
  SELECT string_agg(format('public.%I', c.relname), ', ') INTO t
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'admins'
    AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e');
  IF t IS NOT NULL THEN EXECUTE 'TRUNCATE ' || t || ' RESTART IDENTITY CASCADE'; END IF;
END $$;
`
const data = readFileSync(dumpPath, 'utf8')

// Tables that only exist in production (e.g. renamed by hand, with no migration) get a temporary
// text table that is dropped again afterwards, so their data doesn't stop the load.
const localTables = new Set(
  psql(['-tA', '-c', "select tablename from pg_tables where schemaname = 'public'"], { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean),
)
const extraTables = new Map()
for (const [, name, columns] of data.matchAll(/^INSERT INTO "public"\."([^"]+)" \(([^)]*)\)/gm)) {
  if (!localTables.has(name)) extraTables.set(name, columns)
}
let createExtra = ''
let dropExtra = ''
for (const [name, columns] of extraTables) {
  console.log(`   Skipping ${name} (only exists in production)`)
  const textColumns = columns.split(/,\s*/).map((column) => `${column} text`).join(', ')
  createExtra += `CREATE TABLE public."${name}" (${textColumns});\n`
  dropExtra += `DROP TABLE public."${name}";\n`
}

try {
  // All in one transaction: if anything goes wrong, the local database is left untouched
  psql(['-v', 'ON_ERROR_STOP=1', '-q', '-1', '-f', '-'], {
    input: `${truncate}\n${createExtra}${data}\n${dropExtra}`,
    stdio: ['pipe', 'ignore', 'inherit'],
  })
} catch {
  fail('Load failed. The data in the local database is unchanged.')
}

run('node local-dev/create-admin.mjs', 'Could not create the local admin user.')
console.log('Done. Images live in production storage and are not shown locally.')
