# Test report

Date: 2026-12-20 · Branch: `feature/production-completion`

## What was run

| Check | Command | Result |
|---|---|---|
| Backend build | `dotnet build backend` | **Pass**: 0 errors |
| Backend tests | `dotnet test tests/AmagosoDL.Api.Tests` | **Pass**: 128 passed, 0 failed (includes 21 five-role tests in `PlatformRolesTests`) |
| Frontend type-check | `cd frontend && npx tsc --noEmit` | **Pass** |
| Frontend unit tests | `cd frontend && npm test` | **Pass**: 19 passed, 0 failed |
| Frontend production build | `cd frontend && npm run build` | **Pass** |
| Demo seed (local validation) | `node scripts/seed-demo.mjs --dry-run` | **Pass**: 20 books validated |
| Live smoke test (new API on :5080 behind Vite on :5174) | `curl` through the Vite proxy | `/api/health` 200; `/api/catalogue/books` 200 with 20 books (8 featured); `site-info`, `plans`, `genres`, `languages` 200; `/api/me` and `/api/operations/dashboard` 401 without a token; `POST /api/support/contact` with an empty body 400 `VALIDATION_FAILED` |
| Rendered pages | Headless Edge screenshots of `/`, `/browse`, `/libraries`, `/login` | All render with the new branding and live catalogue; no Supabase config warning |

Not exercised live: anything needing a signed-in user (no super admin exists yet), PayFast (no merchant credentials) and reading a demo book (its PDF is not uploaded yet, see below).

### Live demo catalogue

The 20 demo titles were inserted directly into `public.books` (additive, skipping existing titles; publisher `Amagoso Books (demo)`, no price, so library-only). Their PDFs could not be uploaded because Storage uploads need the Supabase secret key. Opening one shows "This book's file has not been uploaded yet". Once the secret key is available, `node scripts/seed-demo.mjs` attaches the PDFs to these rows (it now uploads to the `amagoso-books` bucket that the API and storage policies use).

### What the backend tests cover

The tests use an in-memory database and the real HTTP pipeline. JWTs are signed with a test key, and the production token-validation hook loads roles from the database.

- **Book access** (`BookAccessServiceTests`):
  - purchase grants access to that book only;
  - revoked or expired entitlements are denied;
  - unpublished books are denied, even when purchased;
  - inactive users are denied;
  - library members can read while the subscription is active, including on its end date;
  - expired, future or non-active subscriptions are denied;
  - suspended members are denied;
  - members of non-active libraries are denied;
  - another library's subscription grants nothing;
  - staff can preview drafts; suspended staff cannot.
- **Payments** (`PaymentServiceTests`):
  - the price comes from the server;
  - completion is idempotent, and a late "failed" replay cannot undo a success;
  - failed, cancelled or pending payments grant nothing;
  - amount and provider mismatches are rejected;
  - a purchase after revocation re-activates access;
  - payment status is visible only to the payer;
  - subscriptions activate for one interval, renew from the current end date, and stay inactive if payment fails.
- **PayFast**: PHP `urlencode` semantics and signature construction.
- **Security through HTTP** (`ApiSecurityTests`, `ContentRulesTests`, `DtoValidationTests`):
  - tokens with a foreign key or foreign issuer are rejected;
  - suspended or inactive accounts are rejected;
  - first sign-in always creates a reader, even when the token claims admin;
  - role claims inside the token are ignored;
  - every admin area returns 403 for readers, library members and library admins;
  - staff are limited to the permissions they were granted;
  - a super admin cannot change their own role;
  - a library admin sees and changes only their own library's members;
  - suspending a member removes their access immediately;
  - purchase → read works only after verified payment, and another user cannot complete or view the payment;
  - the private file path is never in the public catalogue;
  - client-supplied prices are ignored;
  - drafts are hidden from the public;
  - only real PDFs can be uploaded;
  - publishing requires complete metadata;
  - invalid input returns 400 with the API envelope.

### Defects found and fixed by these tests

1. **`/api/health/system` was readable by anyone.** A class-level `[AllowAnonymous]` overrode the super-admin policy. Fixed and covered by a test.
2. **Every endpoint with a request body returned HTTP 500.** Validation attributes on record DTOs targeted properties instead of constructor parameters. Fixed, with a reflection test guarding all DTOs.

## Role-by-role status

Legend:
- **Built + tested**: implemented, with automated tests at the service and HTTP level.
- **Built**: implemented and compiled, but not exercised end to end against the live project.
- **Blocked**: needs a credential listed below.

### Individual reader

| Feature | Status |
|---|---|
| Register, sign in, sign out, reset password, change password | Built: Supabase Auth. Needs a live run (O4). |
| Browse, search, filter and sort the catalogue; book details | Built + tested (API) |
| Buy a book (server-verified payment, entitlement) | Built + tested (dev gateway). Live PayFast: **blocked (O3)**. |
| My Library, purchases, history, bookmarks, notifications | Built + tested (API) |
| Protected reader (signed URL, progress, bookmarks) | Built + tested up to the signed URL. Real file delivery: **blocked (O2)**. |
| Profile update | Built |

### Library administrator and members

| Feature | Status |
|---|---|
| Overview, profile, reports, reading activity | Built |
| Member list, search, suspend/activate, remove (account kept) | Built + tested, including isolation |
| Invite members by email | Built. Sending the email: **blocked (O2)**. |
| Subscription status, plans, payment | Built. Online payment needs plan prices and PayFast (O3). |
| Members read the whole published catalogue while subscribed | Built + tested |

### Amagoso staff

| Feature | Status |
|---|---|
| Books: create, edit, publish, archive (permission-scoped) | Built + tested (policies and publish rules) |
| Upload PDF and cover | Built + tested (validation). Storage writes: **blocked (O2)**. |
| Languages, genres, collections | Built |
| Libraries: create, status, record subscription, assign admin | Built. Inviting the admin: **blocked (O2)**. |
| Users: list, suspend, reactivate | Built + tested (policies). Supabase ban sync: **blocked (O2)**. |
| Transactions, reports, audit log | Built + tested (policies) |

### Super administrator

| Feature | Status |
|---|---|
| Create staff, change roles, set permissions | Built + tested (policies and self-role guard). Inviting new staff: **blocked (O2)**. |
| Plans and pricing | Built |
| Platform settings (allow-listed keys) | Built |
| System health | Built + tested (super admin only) |

## Not done, and why

| Item | Reason |
|---|---|
| Migration applied to the live database | Needs the DB connection string (O1), or for someone to run it in the SQL Editor (see DEPLOYMENT §1.1). |
| Inspection of existing RLS policies and triggers | Needs O1. The probe above shows no anonymous data exposure, but it cannot list policies. |
| Live end-to-end tests (browser through API through Supabase) | Needs O1–O4. No Playwright suite was added, because it could not be run here. |
| Live PayFast sandbox payment | Needs PayFast sandbox credentials (O3). |
| EPUB reading | Uploads are restricted to PDF, so every published book can be read. EPUB needs a separate reader. |

## Credentials needed to finish verification

| # | What | Where it goes |
|---|---|---|
| O1 | Database connection string (session pooler) | API host env / `dotnet user-secrets`, never in git |
| O2 | Supabase secret key | API host env / `dotnet user-secrets`, never in the web app |
| O3 | PayFast merchant ID, key and passphrase (sandbox first) | API host env |
| O4 | One test account per role | Created through the app once O1 and O2 are set |

## Data notes for the owner

- The live `languages` table spells Xitsonga as **"itsonga"**. The app displays whatever is stored. Fix it from **Admin → Languages** once deployed. It was left unchanged here, because existing production data was not to be modified.
- Both live plans are priced at 0, so libraries cannot pay online until a super admin sets real prices.
