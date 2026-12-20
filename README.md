# Amagoso Books

A digital library for African literature in South Africa's languages. Readers buy individual books. Libraries subscribe so their members can read the whole published catalogue. Amagoso staff manage content, libraries and payments.

## Stack

| Layer | Technology |
|---|---|
| Web app | React 18, Vite, TypeScript, Tailwind CSS, Zustand, React Router, Axios, Framer Motion, pdf.js |
| API | ASP.NET Core 8, EF Core 8 (Npgsql) |
| Data, auth, files | Supabase: Postgres, Auth, Storage (private `amagoso-books`, public `book-covers`) |
| Payments | PayFast, behind a gateway abstraction, with server-side ITN verification |

## How it fits together

```
Browser (SPA) ──sign-in only──▶ Supabase Auth (publishable key)
     │
     └── Bearer access token ──▶ .NET API ──▶ Supabase Postgres (RLS stays on)
                                   │      └─▶ Supabase Storage (secret key, signed URLs)
                                   └─ PayFast ITN ◀── PayFast
```

- **One identity source.** Supabase Auth issues the tokens. The API verifies them against the project's JWKS and reads the user's role from `public.users`. The API never trusts roles sent by the client.
- **One access rule.** `backend/Services/BookAccessService.cs` decides who may read a book: an active account and a published book, plus either a verified purchase or an active membership of a subscribed, active library. Staff can preview.
- **Protected files.** Book PDFs live in a private bucket. Readers get a link that expires after five minutes, and only after the access check.
- **Payments.** Access is granted only after the gateway notification is verified (signature, merchant, source IP, amount, server validation). Completion is idempotent.

## Roles

| Role | Can |
|---|---|
| Reader (`INDIVIDUAL_USER`) | Browse, buy and read books; progress, bookmarks, history |
| Library member | Read the whole published catalogue while their library's subscription is active |
| Library admin (`LIBRARY_ADMIN`) | Manage their own library's members, invitations, subscription and reports |
| Amagoso staff (`AMAGOSO_STAFF`) | Content, catalogue, libraries, users, transactions and reports, each gated by a permission |
| Super admin (`SUPER_ADMIN`) | Everything, plus staff, roles, permissions, plans and pricing, settings and system health |

## Repository layout

```
backend/                 ASP.NET Core API (Controllers, Services, Auth, Integrations, Domain, Data)
tests/AmagosoDL.Api.Tests  xUnit tests: access rules, payments, PayFast, HTTP security
frontend/                React + Vite SPA (src/pages, src/components, src/lib, src/store)
supabase/migrations/     Additive SQL migrations for the live project
supabase/demo-content/   Demo catalogue (metadata + placeholder PDFs, uploaded privately by the seed)
scripts/seed-demo.mjs    Additive demo-data seed (needs the secret key)
docs/                    AUDIT.md, DEPLOYMENT.md, TEST-REPORT.md
AmagosoBooks.sln         Solution (API + tests)
```

## Run locally

Prerequisites: .NET 8 SDK and Node 20 or later.

```bash
# API: secrets via user-secrets, never in files (see backend/.env.example for every name)
cd backend
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "<Supabase session pooler connection string>"
dotnet user-secrets set "Supabase:SecretKey" "<Supabase secret key>"
dotnet user-secrets set "Payments:Provider" "Dev"     # test checkout page; Development only
dotnet run                                             # http://localhost:5000  (Swagger: /swagger)

# Web app
cd frontend
cp .env.example .env.local    # set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev                   # http://localhost:5173  (/api is proxied to :5000)
```

Before first use, apply `supabase/migrations/20261220000100_commerce_access.sql`. To create the first super admin, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#4-first-time-setup).

## Tests

```bash
dotnet test AmagosoBooks.sln          # API: 99 tests
cd frontend && npm test               # web: 16 tests
cd frontend && npm run build          # type-check + production build
```

Results and the per-role status are in [docs/TEST-REPORT.md](docs/TEST-REPORT.md).

## Security rules

- The Supabase **secret** key, the database connection string and PayFast credentials are server-side only. Store them in host environment variables or `dotnet user-secrets`, never in git or in `VITE_*` variables.
- Public registration always creates a reader. Administrative roles are granted only by a super admin, or by staff for library administrators.
- Every role and library check runs on the server. The web app's route guards only shape the interface.
- Migrations are additive. The API never calls `EnsureCreated` or `Migrate`, and never disables RLS.
