// Applies supabase/migrations/*.sql and supabase/seed.sql to the Supabase Postgres database.
// Connection comes from frontend/.env.local (DATABASE_URL or ConnectionStrings__DefaultConnection).
// Run from frontend/:  npm run db:setup
import { readFileSync, readdirSync, existsSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import pg from 'pg'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')

function loadEnvFile(file) {
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!match || process.env[match[1]]) continue
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, '')
  }
}
loadEnvFile(join(here, '..', '.env.local'))

const connectionString = process.env.DATABASE_URL?.trim()
if (!connectionString) {
  console.error('DATABASE_URL is not set in frontend/.env.local.')
  console.error('Supabase dashboard → Connect → "Session pooler" URI, with your database password filled in.')
  process.exit(1)
}

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } })
await client.connect()
console.log('Connected to', new URL(connectionString).hostname)

const migrationsDir = join(root, 'supabase', 'migrations')
const files = [
  ...readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort().map((f) => join(migrationsDir, f)),
  join(root, 'supabase', 'seed.sql'),
]

try {
  for (const file of files) {
    process.stdout.write(`Applying ${file.slice(root.length + 1)} ... `)
    await client.query('begin')
    await client.query(readFileSync(file, 'utf8'))
    await client.query('commit')
    console.log('done')
  }
  const { rows } = await client.query(`select
    (select count(*) from public.books_public)::int as books,
    (select count(*) from public.libraries)::int as libraries,
    (select count(*) from public.users)::int as users`)
  console.log('Database ready:', rows[0])
} catch (error) {
  await client.query('rollback').catch(() => {})
  console.error('\nFAILED:', error.message)
  process.exitCode = 1
} finally {
  await client.end()
}
