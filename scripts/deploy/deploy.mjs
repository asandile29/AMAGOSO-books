#!/usr/bin/env node
/**
 * One-command deployment for Amagoso Books: Vercel (web) + Render (API) + Supabase auth URLs.
 *
 *   node scripts/deploy/deploy.mjs            # do everything that has a token
 *   node scripts/deploy/deploy.mjs --dry-run  # show what would change, change nothing
 *
 * Tokens (environment variables, never stored in the repo, never printed):
 *   VERCEL_TOKEN            https://vercel.com/account/tokens            (required for the web step)
 *   RENDER_API_KEY          https://dashboard.render.com/u/settings#api-keys (required for the API step)
 *   SUPABASE_ACCESS_TOKEN   https://supabase.com/dashboard/account/tokens (optional: sign-in redirect URLs)
 * Optional: VERCEL_TEAM_ID, RENDER_OWNER_ID, RENDER_REGION (default frankfurt),
 *           SUPABASE_SECRET_KEY, PAYFAST_MERCHANT_ID, PAYFAST_MERCHANT_KEY, PAYFAST_PASSPHRASE, PAYFAST_SANDBOX (default true)
 *
 * Secrets are read from this machine: frontend/.env.local (public Supabase URL + publishable key)
 * and the API's .NET user-secrets (database connection string). They are sent only to Render.
 *
 * Steps (each skipped when its token is missing):
 *  1. Vercel: find the project linked to this GitHub repo, set Root Directory = frontend,
 *     framework = Vite, Node 22.x, and the three VITE_* variables (public values only).
 *  2. Render: create (or update) the free Docker web service "amagoso-api" from backend/Dockerfile,
 *     with the database, Supabase, CORS and payment settings; then deploy it.
 *  3. Vercel again: point VITE_API_BASE_URL at the Render URL and start a production deployment.
 *  4. Supabase: add the live site to the allowed sign-in redirect URLs (keeps existing ones).
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const DRY = process.argv.includes('--dry-run')
const REPO_OWNER = 'asandile29'
const REPO_NAME = 'AMAGOSO-books'
const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`
const SERVICE_NAME = process.env.RENDER_SERVICE_NAME || 'amagoso-api'
const env = process.env

const log = (m) => console.log(m)
const step = (m) => console.log(`\n=== ${m}`)
const fail = (m) => { console.error(`\n✖ ${m}`); process.exit(1) }

// ------------------------------------------------------------------ local configuration
function readEnvFile(file) {
  if (!existsSync(file)) return {}
  const out = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  return out
}
const webEnv = readEnvFile(path.join(root, 'frontend/.env.local'))
const SUPABASE_URL = webEnv.VITE_SUPABASE_URL || webEnv.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_PUBLISHABLE_KEY = webEnv.VITE_SUPABASE_PUBLISHABLE_KEY || webEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const SUPABASE_REF = SUPABASE_URL?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]

function dbConnectionString() {
  if (env.DATABASE_CONNECTION_STRING) return env.DATABASE_CONNECTION_STRING
  try {
    const out = execFileSync('dotnet', ['user-secrets', 'list', '--project', path.join(root, 'backend')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const line = out.split(/\r?\n/).find((l) => l.startsWith('ConnectionStrings:DefaultConnection = '))
    return line?.slice('ConnectionStrings:DefaultConnection = '.length).trim() || null
  } catch { return null }
}

// ------------------------------------------------------------------ HTTP helper (never logs bodies)
async function api(base, token, method, url, body) {
  const res = await fetch(base + url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch { /* non-JSON */ }
  if (!res.ok) {
    const msg = json?.error?.message || json?.message || text.slice(0, 300)
    throw new Error(`${method} ${base}${url.split('?')[0]} -> ${res.status}: ${msg}`)
  }
  return json
}
const mutate = async (label, fn) => { if (DRY) { log(`  [dry-run] would ${label}`); return null } log(`  ${label}`); return fn() }

// ------------------------------------------------------------------ Vercel
const vercel = (method, url, body) => {
  const team = env.VERCEL_TEAM_ID ? `${url.includes('?') ? '&' : '?'}teamId=${env.VERCEL_TEAM_ID}` : ''
  return api('https://api.vercel.com', env.VERCEL_TOKEN, method, url + team, body)
}

async function findVercelProject() {
  const { projects } = await vercel('GET', '/v9/projects?limit=100')
  const linked = projects.filter((p) => p.link?.type === 'github' && p.link?.org?.toLowerCase() === REPO_OWNER.toLowerCase() && p.link?.repo?.toLowerCase() === REPO_NAME.toLowerCase())
  if (linked.length === 0) fail(`No Vercel project is linked to ${REPO_URL}. Import the repo once at https://vercel.com/new, then rerun.`)
  if (linked.length > 1) log(`  Note: ${linked.length} projects are linked to this repo; using "${linked[0].name}".`)
  return vercel('GET', `/v9/projects/${linked[0].id}`)
}

function productionUrl(project) {
  const alias = project.targets?.production?.alias?.find((a) => !a.includes('-git-')) || project.alias?.[0]?.domain
  return `https://${alias || `${project.name}.vercel.app`}`
}

async function configureVercel(project, apiUrl) {
  await mutate(`set Root Directory=frontend, framework=Vite, Node 22.x on "${project.name}"`, () =>
    vercel('PATCH', `/v9/projects/${project.id}`, {
      rootDirectory: 'frontend', framework: 'vite', nodeVersion: '22.x',
      buildCommand: null, installCommand: null, outputDirectory: null,
    }))
  const vars = { VITE_SUPABASE_URL: SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY }
  if (apiUrl) vars.VITE_API_BASE_URL = apiUrl
  for (const [key, value] of Object.entries(vars)) {
    if (!value) { log(`  ! ${key} has no value locally; skipped`); continue }
    await mutate(`set ${key} (production + preview)`, () =>
      vercel('POST', `/v10/projects/${project.id}/env?upsert=true`, { key, value, type: 'plain', target: ['production', 'preview'] }))
  }
}

async function deployVercel(project) {
  if (!project.link?.repoId) { log('  ! Project has no GitHub repo id; push to main to deploy instead.'); return }
  const d = await mutate('start a production deployment of main', () =>
    vercel('POST', '/v13/deployments?forceNew=1', {
      name: project.name, project: project.id, target: 'production',
      gitSource: { type: 'github', repoId: project.link.repoId, ref: 'main' },
    }))
  if (d) log(`  Deployment: https://${d.url}  (status: ${d.readyState ?? d.status})`)
}

// ------------------------------------------------------------------ Render
const render = (method, url, body) => api('https://api.render.com/v1', env.RENDER_API_KEY, method, url, body)

async function renderOwnerId() {
  if (env.RENDER_OWNER_ID) return env.RENDER_OWNER_ID
  const owners = await render('GET', '/owners?limit=20')
  const list = owners.map((o) => o.owner ?? o)
  if (list.length === 0) fail('Render returned no workspaces for this API key.')
  return list[0].id
}

function apiEnvVars(frontendUrl, apiUrl, connection) {
  const vars = {
    ASPNETCORE_ENVIRONMENT: 'Production',
    ConnectionStrings__DefaultConnection: connection,
    Supabase__Url: SUPABASE_URL,
    SupabaseAuth__Issuer: `${SUPABASE_URL}/auth/v1`,
    Supabase__PublishableKey: SUPABASE_PUBLISHABLE_KEY,
    Supabase__SiteUrl: frontendUrl,
    Cors__AllowedOrigins__0: frontendUrl,
    Payments__Provider: 'PayFast',
    Payments__FrontendBaseUrl: frontendUrl,
    Payments__PayFast__Sandbox: env.PAYFAST_SANDBOX ?? 'true',
  }
  if (apiUrl) vars.Payments__ApiBaseUrl = apiUrl
  if (env.SUPABASE_SECRET_KEY) vars.Supabase__SecretKey = env.SUPABASE_SECRET_KEY
  if (env.PAYFAST_MERCHANT_ID) vars.Payments__PayFast__MerchantId = env.PAYFAST_MERCHANT_ID
  if (env.PAYFAST_MERCHANT_KEY) vars.Payments__PayFast__MerchantKey = env.PAYFAST_MERCHANT_KEY
  if (env.PAYFAST_PASSPHRASE) vars.Payments__PayFast__Passphrase = env.PAYFAST_PASSPHRASE
  return Object.entries(vars).filter(([, v]) => v).map(([key, value]) => ({ key, value }))
}

async function deployRender(frontendUrl) {
  const connection = dbConnectionString()
  if (!connection) fail('No database connection string: set it with `dotnet user-secrets set ConnectionStrings:DefaultConnection "<pooler string>" --project backend` or DATABASE_CONNECTION_STRING.')
  const ownerId = await renderOwnerId()
  const existing = (await render('GET', `/services?name=${encodeURIComponent(SERVICE_NAME)}&ownerId=${ownerId}&limit=20`))
    .map((s) => s.service ?? s).find((s) => s.name === SERVICE_NAME)

  let service = existing
  if (!service) {
    const created = await mutate(`create free Docker web service "${SERVICE_NAME}" from ${REPO_URL} (branch main, backend/Dockerfile)`, () =>
      render('POST', '/services', {
        type: 'web_service', name: SERVICE_NAME, ownerId, repo: REPO_URL, branch: 'main', autoDeploy: 'yes', rootDir: 'backend',
        envVars: apiEnvVars(frontendUrl, null, connection),
        serviceDetails: {
          runtime: 'docker', plan: 'free', region: env.RENDER_REGION || 'frankfurt', healthCheckPath: '/api/health',
          envSpecificDetails: { dockerContext: '.', dockerfilePath: './Dockerfile' },
        },
      }))
    if (!created) return `https://${SERVICE_NAME}.onrender.com`
    service = created.service ?? created
  } else {
    log(`  Found existing service "${SERVICE_NAME}" (${service.id}).`)
  }
  const apiUrl = service.serviceDetails?.url || `https://${SERVICE_NAME}.onrender.com`
  // Second pass sets everything, including the API's own public URL (needed for payment callbacks).
  await mutate(`set ${apiEnvVars(frontendUrl, apiUrl, connection).length} environment variables (values hidden)`, () =>
    render('PUT', `/services/${service.id}/env-vars`, apiEnvVars(frontendUrl, apiUrl, connection)))
  await mutate('deploy the latest main', () => render('POST', `/services/${service.id}/deploys`, { clearCache: 'do_not_clear' }))
  log(`  API: ${apiUrl}  (free plan: first request after ~15 min idle takes 30-60 s)`)
  return apiUrl
}

// ------------------------------------------------------------------ Supabase auth URLs
async function configureSupabaseAuth(frontendUrl) {
  if (!SUPABASE_REF) { log('  ! Could not read the Supabase project ref; skipped'); return }
  const sb = (method, body) => api('https://api.supabase.com', env.SUPABASE_ACCESS_TOKEN, method, `/v1/projects/${SUPABASE_REF}/config/auth`, body)
  const current = await sb('GET')
  const allow = new Set(String(current.uri_allow_list || '').split(',').map((s) => s.trim()).filter(Boolean))
  for (const u of [`${frontendUrl}/**`, 'http://localhost:5173/**', 'http://localhost:5174/**']) allow.add(u)
  await mutate(`set Site URL to ${frontendUrl} and allow ${allow.size} redirect URL(s)`, () =>
    sb('PATCH', { site_url: frontendUrl, uri_allow_list: [...allow].join(',') }))
}

// ------------------------------------------------------------------ run
if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) fail('frontend/.env.local must contain VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.')
if (!env.VERCEL_TOKEN && !env.RENDER_API_KEY) fail('Set VERCEL_TOKEN and/or RENDER_API_KEY (see the top of this file).')
if (DRY) log('Dry run: nothing will be changed.')

let project = null
let frontendUrl = env.FRONTEND_URL || null
if (env.VERCEL_TOKEN) {
  step('Vercel: project settings')
  project = await findVercelProject()
  frontendUrl ||= productionUrl(project)
  log(`  Project "${project.name}", live URL ${frontendUrl}, Root Directory now: ${project.rootDirectory ?? '(repo root)'}`)
  await configureVercel(project, env.API_URL || null)
}
if (!frontendUrl) fail('Set FRONTEND_URL (e.g. https://amagoso-books.vercel.app) when running without VERCEL_TOKEN.')

let apiUrl = env.API_URL || null
if (env.RENDER_API_KEY) {
  step('Render: API service')
  apiUrl = await deployRender(frontendUrl)
} else log('\n(RENDER_API_KEY not set: API step skipped)')

if (project) {
  step('Vercel: connect to the API and deploy')
  if (apiUrl) await configureVercel(project, apiUrl)
  await deployVercel(project)
}

if (env.SUPABASE_ACCESS_TOKEN) {
  step('Supabase: sign-in redirect URLs')
  await configureSupabaseAuth(frontendUrl)
} else log('\n(SUPABASE_ACCESS_TOKEN not set: add the live URL under Supabase → Authentication → URL Configuration yourself)')

log('\nDone.')
