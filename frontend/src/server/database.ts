import { Pool } from 'pg'

type ResolvedDatabaseConfig = {
  source: string
  host: string
  port: number
  database: string
  user: string
  password: string
  ssl: boolean
}

declare global {
  // eslint-disable-next-line no-var
  var __amagosoPool: Pool | undefined
}

function parseNpgsqlConnectionString(input: string): ResolvedDatabaseConfig {
  const entries = input
    .split(';')
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => {
      const separator = segment.indexOf('=')
      if (separator < 0) {
        return null
      }

      const key = segment.slice(0, separator).trim().toLowerCase().replace(/[_\s]/g, '')
      const value = segment.slice(separator + 1).trim()
      return [key, value] as const
    })
    .filter((entry): entry is readonly [string, string] => entry !== null)

  const values = Object.fromEntries(entries)
  const host = values.host
  const user = values.username ?? values.user
  const password = values.password

  if (!host || !user || !password) {
    throw new Error('ConnectionStrings__DefaultConnection is missing host, username, or password.')
  }

  if (host.endsWith('.supabase.co') && host.startsWith('db.') && user.includes('@')) {
    throw new Error('Use the PostgreSQL database username from Supabase settings, not a Supabase login email address.')
  }

  return {
    source: 'ConnectionStrings__DefaultConnection',
    host,
    port: Number(values.port ?? '5432'),
    database: values.database ?? 'postgres',
    user,
    password,
    ssl: (values.sslmode ?? 'require').toLowerCase() !== 'disable',
  }
}

function parseDatabaseUrl(input: string): ResolvedDatabaseConfig {
  const url = new URL(input)
  if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
    throw new Error('DATABASE_URL must use a postgres or postgresql scheme.')
  }

  return {
    source: 'DATABASE_URL',
    host: url.hostname,
    port: Number(url.port || '5432'),
    database: url.pathname.replace(/^\//, '') || 'postgres',
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    ssl: (url.searchParams.get('sslmode') ?? 'require').toLowerCase() !== 'disable',
  }
}

function resolveDatabaseConfig(): ResolvedDatabaseConfig {
  const rawConnectionString = process.env.ConnectionStrings__DefaultConnection?.trim()
  if (rawConnectionString) {
    return parseNpgsqlConnectionString(rawConnectionString)
  }

  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (databaseUrl) {
    return parseDatabaseUrl(databaseUrl)
  }

  const host = process.env.SupabaseDatabase__Host?.trim()
  const user = process.env.SupabaseDatabase__Username?.trim()
  const password = process.env.SupabaseDatabase__Password?.trim()

  if (!host || !user || !password) {
    throw new Error('No PostgreSQL connection details were configured for the Next.js server.')
  }

  return {
    source: 'SupabaseDatabase',
    host,
    port: Number(process.env.SupabaseDatabase__Port || '6543'),
    database: process.env.SupabaseDatabase__Database || 'postgres',
    user,
    password,
    ssl: (process.env.SupabaseDatabase__SslMode ?? 'Require').toLowerCase() !== 'disable',
  }
}

export function getPool() {
  if (global.__amagosoPool) {
    return global.__amagosoPool
  }

  const config = resolveDatabaseConfig()
  const pool = new Pool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    ssl: config.ssl ? { rejectUnauthorized: false } : false,
    max: 10,
  })

  pool.on('error', (error) => {
    console.error(`PostgreSQL pool error from ${config.source}:`, error.message)
  })

  global.__amagosoPool = pool
  return pool
}

export async function pingDatabase() {
  const pool = getPool()
  await pool.query('select 1')
}
