#!/usr/bin/env node
/**
 * Adds the Amagoso demo catalogue to a Supabase project. ADDITIVE ONLY:
 *   - never deletes rows; books whose title already exists are skipped, except that a demo book
 *     (publisher "Amagoso Books (demo)") that has no file yet gets its PDF attached
 *   - missing genres are inserted; languages are matched, never created
 *   - book PDFs go to the PRIVATE book-files bucket (BOOK_FILES_BUCKET, default "amagoso-books"); covers are served by the web app (/demo-covers)
 *
 * Requires the migration supabase/migrations/20261220000100_commerce_access.sql to be applied.
 *
 * Usage (secrets via environment only — never pass them on the command line or commit them):
 *   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=... node scripts/seed-demo.mjs [--dry-run]
 * Optional:
 *   DEMO_BOOK_PRICE=49.00   price (ZAR) for demo books so purchase can be tested; default: no price
 *                           (library-only). Amagoso staff can set real prices in the admin dashboard.
 */
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dryRun = process.argv.includes('--dry-run')
const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '')
const key = process.env.SUPABASE_SECRET_KEY || ''
const bucket = process.env.BOOK_FILES_BUCKET || 'amagoso-books'
const price = process.env.DEMO_BOOK_PRICE ? Number(process.env.DEMO_BOOK_PRICE) : null

if (price !== null && (!Number.isFinite(price) || price <= 0)) fail('DEMO_BOOK_PRICE must be a positive number.')

function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}

const books = JSON.parse(await readFile(path.join(root, 'supabase/demo-content/books.json'), 'utf8'))

// Validate local content first.
for (const b of books) {
  const pdf = await readFile(path.join(root, 'supabase/demo-content', b.file)).catch(() => null)
  if (!pdf) fail(`Missing PDF for ${b.slug}: supabase/demo-content/${b.file}`)
  if (pdf.subarray(0, 4).toString() !== '%PDF') fail(`${b.file} is not a PDF`)
  const cover = await readFile(path.join(root, 'frontend/public', b.cover)).catch(() => null)
  if (!cover) fail(`Missing cover for ${b.slug}: frontend/public${b.cover}`)
}
console.log(`✓ ${books.length} demo books validated locally`)

if (!url || !key) {
  if (dryRun) { console.log('Dry run without SUPABASE_URL/SUPABASE_SECRET_KEY: local validation only.'); process.exit(0) }
  fail('Set SUPABASE_URL and SUPABASE_SECRET_KEY (server secret key) in the environment.')
}

const headers = { apikey: key, Authorization: `Bearer ${key}` }

async function rest(method, pathAndQuery, body, extra = {}) {
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    method,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${pathAndQuery} → ${res.status}: ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}

async function upload(bucket, objectPath, bytes, contentType) {
  const res = await fetch(`${url}/storage/v1/object/${bucket}/${objectPath}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': contentType, 'x-upsert': 'false' },
    body: bytes,
  })
  if (!res.ok) throw new Error(`upload ${bucket}/${objectPath} → ${res.status}: ${(await res.text()).slice(0, 300)}`)
}

// The migration must be applied (books.price / currency exist).
try {
  await rest('GET', 'books?select=id,price,currency&limit=1')
} catch (e) {
  fail(`The commerce migration does not appear to be applied (${e.message}).`)
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '')
const languages = await rest('GET', 'languages?select=id,name,code')
const LANGUAGE_CODES = { isiZulu: "zu", isiXhosa: "xh", Sesotho: "st", Setswana: "tn", Sepedi: "nso", siSwati: "ss", Tshivenda: "ve", Xitsonga: "ts", isiNdebele: "nr", Afrikaans: "af", English: "en" }
const findLanguage = (name) => {
  const byCode = languages.find((l) => l.code && l.code === LANGUAGE_CODES[name])
  if (byCode) return byCode
  const n = norm(name)
  return languages.find((l) => norm(l.name) === n)
    ?? languages.find((l) => norm(l.name).includes(n.replace(/^(isi|se|si|tshi|xi)/, '')) || n.includes(norm(l.name)))
}

// Demo genres mapped onto the genres that already exist in the live database (avoids near-duplicates).
const GENRE_ALIASES = {
  'Folk Tales': 'Folklore',
  Children: "Children's Literature",
  Heritage: 'Traditional Stories',
  Philosophy: 'Non-fiction',
  Business: 'Non-fiction',
}
const genreName = (g) => GENRE_ALIASES[g] ?? g

let genres = await rest('GET', 'genres?select=id,name')
const wantedGenres = [...new Set(books.map((b) => genreName(b.genre)))]
for (const g of wantedGenres) {
  if (genres.some((x) => norm(x.name) === norm(g))) continue
  console.log(`${dryRun ? '[dry-run] would add' : '+ adding'} genre: ${g}`)
  if (!dryRun) genres = genres.concat(await rest('POST', 'genres', { name: g, is_active: true }, { Prefer: 'return=representation' }))
}

let added = 0
let skipped = 0
let attached = 0
for (const b of books) {
  const existing = await rest('GET', `books?select=id,book_file_path,publisher&title=eq.${encodeURIComponent(b.title)}&limit=1`)
  if (existing.length) {
    const e = existing[0]
    // Demo rows inserted without a file (e.g. before a secret key was available): attach the PDF only.
    if (e.publisher === 'Amagoso Books (demo)' && !e.book_file_path) {
      const p = `books/${e.id}/${randomUUID()}.pdf`
      if (dryRun) { console.log(`[dry-run] would attach PDF: ${b.title}`); attached++; continue }
      const bytes = await readFile(path.join(root, 'supabase/demo-content', b.file))
      await upload(bucket, p, bytes, 'application/pdf')
      await rest('PATCH', `books?id=eq.${e.id}&book_file_path=eq.`, { book_file_path: p, file_format: 'pdf', file_size_bytes: bytes.length }, { Prefer: 'return=minimal' })
      attached++
      console.log(`+ attached PDF: ${b.title}`)
      continue
    }
    skipped++; console.log(`= exists, skipped: ${b.title}`); continue
  }

  const language = findLanguage(b.language)
  const genre = genres.find((x) => norm(x.name) === norm(genreName(b.genre)))
  const publishable = Boolean(language && genre)
  if (!language) console.warn(`! no matching language for "${b.language}" — ${b.title} will be a draft`)

  const id = randomUUID()
  const filePath = `books/${id}/${randomUUID()}.pdf`
  const row = {
    id,
    title: b.title,
    author_name: b.author,
    description: b.description,
    cover_url: b.cover,
    book_file_path: filePath,
    publisher: 'Amagoso Books (demo)',
    publication_year: b.publicationYear,
    language_id: language?.id ?? null,
    genre_id: genre?.id ?? null,
    status: publishable ? 'published' : 'draft',
    is_featured: Boolean(b.featured),
    is_new: false,
    is_popular: false,
    price,
    currency: 'ZAR',
    file_format: 'pdf',
    published_at: publishable ? new Date().toISOString() : null,
  }

  if (dryRun) { console.log(`[dry-run] would add (${row.status}): ${b.title}`); added++; continue }

  await upload(bucket, filePath, await readFile(path.join(root, 'supabase/demo-content', b.file)), 'application/pdf')
  await rest('POST', 'books', row, { Prefer: 'return=minimal' })
  added++
  console.log(`+ added (${row.status}): ${b.title}`)
}

console.log(`\nDone. ${dryRun ? 'Would add' : 'Added'} ${added}, attached ${attached} PDFs, skipped ${skipped} existing.`)
