# Deploying Amagoso Books

Three parts make up the system:

| Part | Folder | Runs on |
|---|---|---|
| Web app (React + Vite SPA) | `frontend/` | Any static host (Vercel, Netlify, Azure Static Web Apps, S3 + CloudFront) |
| API (ASP.NET Core 8) | `backend/` | Any .NET 8 host (Azure App Service, Render, Fly.io, a container) |
| Database, Auth and Storage | `supabase/` | Supabase project `xxgmzeywptylbhvbzexe` |

The browser talks to Supabase **only for sign-in**, using the publishable key. All data goes through the API, which verifies the Supabase access token and authorises every request on the server.

---

## 1. Supabase

### 1.1 Apply the migration (once)

The migration only adds things. It drops nothing and changes no existing column. It is safe to re-run.

1. Supabase dashboard → **SQL Editor** → New query.
2. Paste the contents of `supabase/migrations/20261220000100_commerce_access.sql` and run it.
3. Check the results:
   - **Table Editor** shows `book_entitlements`, `library_invitations`, `notifications`, `staff_permissions` and `platform_settings`.
   - **Storage** shows `amagoso-books` (private) and `book-covers` (public).

> Do **not** run `supabase/migrations/0001_schema.sql`, `supabase/seed.sql` or `supabase/setup.sql` if they are on your machine. They are left over from an earlier attempt, target a schema that does not match the live database, and are not tracked in git.

### 1.2 Auth settings

**Authentication → URL Configuration**

- **Site URL**: the web app's public URL, e.g. `https://books.amagoso.co.za`.
- **Redirect URLs**: add
  - `https://<web-app>/reset-password` (password reset and staff/member invitations)
  - `https://<web-app>/login` (email confirmation)
  - the `http://localhost:5173/...` equivalents for development.

**Authentication → Providers → Email**: keep email confirmation on for production.

### 1.3 Keys

**Project Settings → API Keys**

- **Publishable key**: goes in the web app (`VITE_SUPABASE_PUBLISHABLE_KEY`). It is safe to expose.
- **Secret key**: goes in the API only (`Supabase__SecretKey`). Never put it in the web app, in git, or in chat.

### 1.4 Database connection string (API)

**Connect → Session pooler.** Copy the .NET/Npgsql connection string, or the `postgresql://` URI. It goes in `ConnectionStrings__DefaultConnection`, or `DATABASE_URL` for the URI.

The API connects as the database owner and enforces authorisation itself. RLS stays enabled on every table, and the API never disables it.

---

## 2. API (`backend/`)

### 2.1 Configuration

Set these as environment variables on the host. Names are in `backend/.env.example`. For local development, use `dotnet user-secrets` instead.

| Variable | Example / notes |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `ConnectionStrings__DefaultConnection` | Session-pooler connection string (secret) |
| `SupabaseAuth__Issuer` | `https://xxgmzeywptylbhvbzexe.supabase.co/auth/v1` |
| `Supabase__Url` | `https://xxgmzeywptylbhvbzexe.supabase.co` |
| `Supabase__SecretKey` | Supabase secret key (secret) |
| `Supabase__SiteUrl` | Web app URL (used in invitation links) |
| `Payments__Provider` | `PayFast` (`Dev` is refused outside Development) |
| `Payments__FrontendBaseUrl` | Web app URL (PayFast return/cancel pages) |
| `Payments__ApiBaseUrl` | Public API URL (PayFast ITN: `{ApiBaseUrl}/api/payments/payfast/notify`) |
| `Payments__PayFast__Sandbox` | `true` for testing, `false` for live |
| `Payments__PayFast__MerchantId` / `MerchantKey` / `Passphrase` | From the PayFast dashboard (secret) |
| `Cors__AllowedOrigins__0` | Web app origin, e.g. `https://books.amagoso.co.za` |

Local development example:

```bash
cd backend
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "<session pooler connection string>"
dotnet user-secrets set "Supabase:SecretKey" "<secret key>"
# Optional for local testing without PayFast: test checkout page, Development only
dotnet user-secrets set "Payments:Provider" "Dev"
dotnet run            # http://localhost:5000, Swagger at /swagger
```

### 2.2 Build and publish

```bash
dotnet test AmagosoBooks.sln              # from the repo root
dotnet publish backend/AmagosoDL.Api.csproj -c Release -o out
```

Run the output with `dotnet AmagosoDL.Api.dll`. The API serves HTTP and expects the host or proxy to terminate TLS. It honours `X-Forwarded-For` and `X-Forwarded-Proto`.

### 2.3 Health checks

- `GET /api/health`: liveness.
- `GET /api/health/ready`: database reachable (returns 503 otherwise).
- `GET /api/health/system`: super admin only. Shows a configuration summary and never secrets.

### 2.4 PayFast

- In the PayFast dashboard, set the same **passphrase** as `Payments__PayFast__Passphrase`.
- The notify URL is sent with each payment, so no dashboard setting is needed. It must be publicly reachable over HTTPS.
- Access is granted only after the ITN is verified: signature, merchant ID, PayFast source IP, amount, and server-side validation. The browser's return to `/checkout/result` grants nothing.
- Plans priced at 0 cannot be bought online. A super admin sets prices under **Plans & pricing**.

---

## 3. Web app (`frontend/`)

### 3.1 Configuration

Build-time variables. They are public, so put no secrets here:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://xxgmzeywptylbhvbzexe.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `VITE_API_BASE_URL` | Public API origin, e.g. `https://api.books.amagoso.co.za`. Leave empty if the host proxies `/api` to the API. |

### 3.1a Local development against a different API port

`vite.config.ts` proxies `/api` to `http://localhost:5000` by default. Set `API_PROXY_TARGET` to point it elsewhere, for example:

```bash
API_PROXY_TARGET=http://localhost:5080 npx vite --port 5174
```

The web app reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. `NEXT_PUBLIC_*` names are not read. Only `VITE_*` variables reach the browser, and anything with that prefix is public. Keep `DATABASE_URL` and secret keys out of `frontend/.env*` entirely: the frontend never needs them, and a mistaken `VITE_` rename would ship them to every visitor.

### 3.2 Build

```bash
cd frontend
npm ci
npm test
npm run build        # output in frontend/dist
```

Configure the static host to serve `index.html` for unknown paths, because the SPA uses client-side routing. On Vercel, add a rewrite of `/(.*)` to `/index.html`.

---

## 4. First-time setup

1. **First super administrator.** For security, no screen can grant an administrative role to yourself.
   1. Register normally in the web app.
   2. Confirm your email and sign in once. This creates your profile as a reader.
   3. In the Supabase SQL Editor, run (replacing the email):
      ```sql
      update public.users set role = 'super_admin' where email = 'you@example.com';
      ```
   4. Sign out and back in. Everyone else gets roles from the dashboard:
      - **Staff & roles** for staff and super admins.
      - **Libraries → Manage** for library administrators.
2. **Prices.** Under **Plans & pricing**, set the library plan prices (they are 0 until set). Set book prices per book.
3. **Demo catalogue** (optional, additive):
   ```bash
   SUPABASE_URL=https://xxgmzeywptylbhvbzexe.supabase.co SUPABASE_SECRET_KEY=<secret> node scripts/seed-demo.mjs --dry-run
   SUPABASE_URL=... SUPABASE_SECRET_KEY=... DEMO_BOOK_PRICE=49 node scripts/seed-demo.mjs
   ```
   - Adds 20 demo titles, skipping titles that already exist.
   - Uploads their placeholder PDFs to the private bucket.
   - Uses the covers in `frontend/public/demo-covers`.
   - Demo books are attributed to "Amagoso Books (demo)". Archive them before going live with real titles.

---

## 5. Rollback

- **Web app and API:** redeploy the previous build. There is no schema coupling beyond the additive migration.
- **Migration:** it only adds objects. Leaving them in place is harmless to older builds, so rolling back does not require removing them. If you must remove them, do it deliberately after a backup. No down-migration is provided, so that data in `book_entitlements` and `payments` cannot be dropped by accident.

## Two-step verification (authenticator app) for staff roles

Every role except readers (super admin, Amagoso staff, library operations admin, librarian) must sign in with an authenticator app (TOTP).

- **API:** every staff policy and every plain `[Authorize]` endpoint requires the Supabase JWT claim `aal: "aal2"` for these roles. A session without it gets `403` with code `MFA_REQUIRED`. `GET /api/me` is exempt so the app can learn the role.
- **App:** after the password step, these users go to `/verify`. The first time, they scan a QR code to set up the app; after that, they enter the 6-digit code.
- **Supabase:** TOTP MFA must stay enabled under Authentication → Multi-Factor.
- **Lost phone:** a super administrator (or the database owner) removes the user's factor in Supabase (Authentication → Users → the user → MFA factors, or `auth.mfa_factors`). The user then sets up a new app at their next sign-in.

## One-command deployment (Vercel + Render + Supabase)

`scripts/deploy/deploy.mjs` configures everything through the providers' APIs:

1. **Vercel:** Root Directory `frontend`, Vite, Node 22.x, and the `VITE_*` variables. Only public values go here.
2. **Render:** creates or updates the free Docker web service `amagoso-api` from `backend/Dockerfile`. It sets the database connection, Supabase, CORS and payment settings, then deploys.
3. **Vercel:** points `VITE_API_BASE_URL` at the Render URL and starts a production deployment.
4. **Supabase (optional):** sets the Site URL and adds the live site to the allowed sign-in redirect URLs. Existing URLs are kept.

Create the tokens once. Keep them in your terminal session only; never commit them.

```powershell
$env:VERCEL_TOKEN = "<from https://vercel.com/account/tokens>"
$env:RENDER_API_KEY = "<from Render → Account settings → API keys>"
$env:SUPABASE_ACCESS_TOKEN = "<optional, from https://supabase.com/dashboard/account/tokens>"
node scripts/deploy/deploy.mjs --dry-run   # preview
node scripts/deploy/deploy.mjs             # apply
```

The script reads the public Supabase values from `frontend/.env.local` and the database connection string from the API's .NET user-secrets. It sends secrets only to Render and never prints them.

Optional variables are `SUPABASE_SECRET_KEY` and the `PAYFAST_*` values. Render needs its GitHub app to have access to the repository; it asks for this once when you connect GitHub to Render.
