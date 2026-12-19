# Test report

Date: 2026-12-20 · Branch: `feature/production-completion`

## What was run

| Check | Command | Result |
|---|---|---|
| Backend build | `dotnet build backend/AmagosoDL.Api.csproj` | **Pass**: 0 warnings, 0 errors |
| Backend tests | `dotnet test AmagosoBooks.sln` | **Pass**: 99 passed, 0 failed |
| Frontend type-check and build | `cd frontend && npm run build` | **Pass** |
| Frontend unit tests | `cd frontend && npm test` | **Pass**: 16 passed, 0 failed |
| Demo seed (local validation) | `node scripts/seed-demo.mjs --dry-run` | **Pass**: 20 books validated |
| Live anonymous-access probe | PostgREST with the publishable key, row counts only | Only `plans`, `languages` and `genres` return rows. Every other table returns 0 rows: either RLS-protected or empty (can't tell which without DB access). |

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
