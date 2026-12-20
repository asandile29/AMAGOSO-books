# Amagoso Books — Application Audit

Date: 2026-12-20 · Branch: `feature/production-completion` · Baseline commit: `97916e4`

This audit covers the repository as found (committed code plus the uncommitted work-in-progress that was snapshotted in `97916e4`) and the live Supabase project `xxgmzeywptylbhvbzexe`.

## 1. How the live database was inspected

No database credentials or secret API key were available, only the public (publishable) key. The schema was therefore inspected through the Supabase REST API:

- **Tables**: existence checked per table name.
- **Columns**: confirmed by selecting candidate column names one at a time. PostgREST rejects unknown columns, so every column listed below is confirmed to exist. Columns with names outside the candidate list may also exist and would not have been found.
- **Enum values**: confirmed by filtering on candidate values. Postgres rejects invalid enum input with `22P02`.
- **Not inspectable without credentials**: exact types, constraints, indexes, RLS policies, functions, triggers and storage policies. These are listed as open items in §6.

### 1.1 Confirmed live schema

| Table | Confirmed columns | Rows (visible to anon) |
|---|---|---|
| `users` | id, email, first_name, last_name, phone, avatar_url, role, status, created_at, updated_at | 0 |
| `libraries` | id, name, email, phone, province, city, address, status, created_at, updated_at | 0 |
| `library_members` | id, library_id, user_id, role, status, created_at, updated_at | 0 |
| `languages` | id, name, code, is_active, created_at | 11 |
| `genres` | id, name, description, is_active, created_at | ≥1 |
| `books` | id, title, author_name, description, cover_url, book_file_path, isbn, publisher, publication_year, language_id, genre_id, status, is_featured, is_new, is_popular, created_at, updated_at, published_at | 0 |
| `books_public` (view) | as `books` minus book_file_path/updated_at | 0 |
| `plans` | id, name, description, type, price, currency, billing_interval, max_users, is_active, created_at, updated_at | 2 (Individual, Library — both R0.00) |
| `subscriptions` | id, user_id, library_id, plan_id, status, start_date, end_date, provider, created_at, updated_at | 0 |
| `payments` | id, user_id, library_id, subscription_id, amount, currency, status, provider, provider_payment_id, paid_at, created_at | 0 |
| `invoices` | id, user_id, library_id, subscription_id, amount, currency, status, invoice_number, paid_at, created_at | 0 |
| `collections` | id, name, description, cover_url, is_featured, is_active, created_at, updated_at | 0 |
| `collection_books` | id, collection_id, book_id, created_at | 0 |
| `book_licences` | id, book_id, status, start_date, created_at, updated_at (+ unknown) | 0 |
| `reading_progress` | id, user_id, book_id, progress_percentage, current_page, total_pages, last_read_at, created_at, updated_at | 0 |
| `bookmarks` | id, user_id, book_id, page_number, location, note, created_at | 0 |
| `reading_history` | id, user_id, book_id, started_at, ended_at, duration_seconds, completed, created_at | 0 |
| `audit_logs`, `support_tickets` | exist; columns not yet confirmed | 0 |

Tables that do **not** exist: `profiles`, `organisations`, `purchases`, `book_entitlements`, `notifications`.

Confirmed enum values:

| Column | Values |
|---|---|
| users.role | super_admin, amagoso_staff, library_admin, library_user, individual_user |
| users.status | active, suspended, inactive, pending |
| books.status | draft, published, archived |
| libraries.status | active, suspended, pending, inactive, rejected |
| library_members.role | library_admin, library_user |
| library_members.status | active, inactive, suspended, pending |
| subscriptions.status | active, cancelled, expired, past_due |
| payments.status | pending, successful, failed, refunded, cancelled |
| invoices.status | pending, paid, overdue, cancelled |
| plans.type | individual, library |
| plans.billing_interval | monthly, yearly |

Supabase Auth issues **ES256** JWTs and publishes JWKS/OIDC discovery at `/auth/v1`, so the API can verify tokens without holding a shared secret. Email sign-up is enabled. No storage buckets are visible to the public key.

## 2. Findings

Severity: **C** = critical (security or data loss), **H** = high (feature broken), **M** = medium, **L** = low.

### 2.1 Security

| # | Sev | Finding |
|---|---|---|
| S1 | C | **Three competing auth systems.** (a) The .NET API issued its own HS256 JWTs from a local `AccountUser` table (`Security/JwtTokenFactory.cs`, `Services/IdentityServices.cs`). (b) The Next.js API routes had a fake login: any seeded email plus any password of 4+ characters. (c) The frontend store logged users in locally when the API failed (`authStore.ts`). |
| S2 | C | **Self-assigned roles.** .NET `RegisterAsync` accepted a client-supplied role and mapped `"ADMIN"` to `SUPER_ADMIN`. Anyone could register as a super admin. |
| S3 | C | **Book files are public.** PDFs are served from `frontend/public/book-pdfs/` with no entitlement check. The reader page links to them directly. |
| S4 | H | **Role checks trusted token claims** (`role`, `app_role`, `user_role`) rather than the database, and `UsersController` compared those against `UserRoles` constants in the wrong case. |
| S5 | H | `appsettings.json` committed a placeholder `Jwt:Key`. Fallback auth would start with a known signing key if the Supabase issuer were unset. |
| S6 | H | `DatabaseSeeder` called `EnsureCreatedAsync()` when `SeedOnStartup` was true. Against production this attempts schema creation and inserts demo users with known passwords. |
| S7 | M | The tenant user-creation endpoint returned generated passwords in the API response body. |
| S8 | M | ~7,900 build artifacts were tracked in git (bin/obj/node_modules/dist/SQLite db). Fixed in `97916e4`. |

### 2.2 Broken or incorrect against the live database

| # | Sev | Finding |
|---|---|---|
| D1 | H | EF `BooksPublicViewEntity` maps `language`/`genre` text columns. The live view has `language_id`/`genre_id`. Every catalogue query fails. |
| D2 | H | EF `UserEntity` maps `users.library_id`, which does not exist. Membership lives in `library_members`. |
| D3 | H | EF enum converters expect `disabled`, `annual`, `pending` (subscriptions). The live values are `suspended/inactive`, `yearly`, and no `pending`. Reading any such row throws. |
| D4 | H | EF maps `libraries.location`, `subscriptions.starts_at/ends_at`, `bookmarks.label`, `collection_books` composite key, `book_licences.library_id/ends_at`. None of these exist. |
| D5 | H | Live `books` has no price column, so individual purchases cannot be priced. No entitlement table exists. |
| D6 | M | `AccountUser`/`Organisation` tables exist only in the in-memory demo model, not in Supabase. |
| D7 | M | The Next.js catalogue query also used `language`/`genre`, so it silently fell back to hard-coded seed books. |

### 2.3 Architecture

| # | Sev | Finding |
|---|---|---|
| A1 | H | The frontend was half-migrated to Next.js (uncommitted). Every page returned HTTP 500 because React Router's `BrowserRouter` ran during SSR. The brief requires the Vite SPA plus the .NET API, so the Next.js layer is being retired (it stays in git history). |
| A2 | H | `InMemoryBookRepository`, `InMemoryLibraryRepository`, `BookService`, `SeedData` and the legacy `Book/Library/User` models are registered but unused, or serve stale data. |
| A3 | M | Business logic sits in controllers (`UsersController` role parsing). There is no DTO validation. |
| A4 | M | The exception middleware hides validation and not-found errors as 500s. |

### 2.4 Mock data and incomplete features

| Area | State found |
|---|---|
| Reader dashboard | Hard-coded seed `savedBooks`/`readingHistory`; no purchase, progress, bookmarks or settings. |
| Library user/admin dashboards | Static numbers and seed users; no member management, subscription or activity. |
| Admin dashboard | Static seed stats; no book CRUD, uploads, users, libraries, transactions or audit. |
| Super admin | Not distinct from staff; no staff, permissions, pricing or settings management. |
| Purchasing / payments | Not implemented anywhere. |
| Online reader | `<iframe>` of a public PDF; no access check, progress or bookmarks. |
| Password reset / change | Not implemented. |
| Contact form, newsletter | Not connected to anything. |
| Libraries page | Seed data. |

## 3. Target architecture

```
Browser (Vite React SPA)
  ├─ Supabase Auth (publishable key): sign-in, sign-up, session refresh, password reset/change
  └─ .NET API  (Authorization: Bearer <Supabase access token>)
        ├─ JWT verified against Supabase JWKS (ES256), issuer + audience checked
        ├─ Role/status loaded from public.users per request (never from the token or client)
        ├─ EF Core → Supabase Postgres (mapped to the live schema)
        ├─ BookAccessService: the single entitlement rule (§5)
        ├─ Supabase Storage (secret key, server only): private book files via short-lived signed URLs; public covers
        └─ Payment gateway abstraction: PayFast (ITN verified server-side); Dev gateway in Development only
```

## 4. Role-by-role checklist

Status per feature is tracked in [`TEST-REPORT.md`](TEST-REPORT.md).

**Individual reader**: register · sign in/out · reset/change password · browse/search/filter catalogue · book details · purchase (server-verified) · My Library / Purchased · protected reader with signed URL · progress save/resume · bookmarks · history · profile update.

**Library administrator** (own library only): overview · library profile view/update · members list/search · invite member · activate/deactivate · remove membership (account kept) · subscription status/expiry/limit/payments · reading activity · reports · own account.

**Library member**: reads any published book while membership is active and the library subscription is active.

**Amagoso staff** (permission-scoped): books CRUD, upload file and cover, draft/publish/unpublish/archive, replace files · genres · languages · collections · libraries (approve, status) · users (view, suspend/reactivate non-staff) · transactions · reports · audit log.

**Super admin**: everything staff can do · create staff · assign roles/permissions · suspend staff · plans and pricing · platform settings · system health.

## 5. Book access rule

A user may open a book's content only when **all** of these hold:

1. The user's `users.status` is `active`.
2. The book's `status` is `published`.
3. **Either** an active, unexpired, unrevoked `book_entitlements` row exists for the user and book, **or** the user has an `active` `library_members` row for a library whose status is `active` and which has a subscription with `status = active` and `end_date` null or in the future.

Staff and super admins may preview any book, including drafts. The rule lives in one class (`Services/BookAccessService.cs`) and is covered by unit tests.

The live `book_licences` table does not link books to libraries (no `library_id`), so for now a library subscription covers the whole published catalogue. Per-library licensing can layer onto the same service once that table's full structure is confirmed.

## 6. Database changes required (additive only)

Migration `supabase/migrations/20261220000100_commerce_access.sql`, written to be safe to re-run with no drops or destructive alters:

- `books.price numeric(10,2)` (null = not for individual sale), `books.currency`.
- `payments`: add `purpose`, `book_id`, `reference` (unique merchant reference), `failure_reason`, `updated_at`; unique index on `(provider, provider_payment_id)` for idempotent webhooks.
- New tables: `book_entitlements` (unique user+book), `library_invitations`, `notifications`, `staff_permissions`, `platform_settings`.
- Storage buckets: `amagoso-books` (private book files) and `book-covers` (public read; JPG, PNG or WebP, with no SVG because it can carry script).
- RLS enabled on every new table, with own-row read policies. Writes go through the API (service connection) only.
- No changes to existing RLS policies, which could not be inspected (open item O1).

## 7. Open items needing project credentials

| # | Needed for | What is needed |
|---|---|---|
| O1 | Full schema, RLS, triggers inspection; applying the migration | Database connection string (Supabase → Connect → Session pooler) |
| O2 | Signed URLs, file uploads, staff/member invitations (Auth admin API) | Supabase **secret** API key, stored server-side only (user-secrets or host env) |
| O3 | Real payments | PayFast merchant ID, merchant key and passphrase (sandbox values work for testing) |
| O4 | End-to-end tests against real auth | The above, plus a test user per role |
