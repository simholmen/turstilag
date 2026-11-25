// Creates (or updates) an admin user in the LOCAL Supabase.
//   node local-dev/create-admin.mjs [email] [password]
// Default: admin@lokal.test / lokal123
import { execSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

// Address and secret key of the running local Supabase, read from the CLI rather than kept in the
// code (GitHub's push protection blocks any Supabase secret key, even the local default)
const status = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split(/\r?\n/)
    .map((line) => line.match(/^(\w+)="?(.*?)"?$/))
    .filter(Boolean)
    .map(([, key, value]) => [key, value]),
)
const LOCAL_URL = status.API_URL
const LOCAL_SECRET = status.SECRET_KEY || status.SERVICE_ROLE_KEY
if (!LOCAL_URL?.startsWith('http://127.0.0.1') || !LOCAL_SECRET) {
  throw new Error('Local Supabase is not running. Run `npm run local` first.')
}

const [email = 'admin@lokal.test', password = 'lokal123'] = process.argv.slice(2)

const supabase = createClient(LOCAL_URL, LOCAL_SECRET, { auth: { persistSession: false } })

const { data: list, error: listError } = await supabase.auth.admin.listUsers()
if (listError) throw listError
let user = list.users.find((u) => u.email === email)

if (user) {
  const { error } = await supabase.auth.admin.updateUserById(user.id, { password })
  if (error) throw error
} else {
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  user = data.user
}

const { error: adminError } = await supabase.from('admins').upsert({ user_id: user.id })
if (adminError) throw adminError

console.log(`Local admin ready: ${email} / ${password}`)
