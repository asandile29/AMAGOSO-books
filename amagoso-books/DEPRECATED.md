# Vercel build shim — not an app

The old Express + SQLite prototype that used to live here has moved to `legacy/prototype/`. The live app is `frontend/` (React + Vite) and `backend/` (.NET 8 API) on Supabase.

The Vercel project's Root Directory still points at `amagoso-books/server`, so that folder holds a build shim: its `package.json` has no dependencies; `npm run build` installs and builds `../../frontend` and copies the result to `server/dist/`. Once Vercel's Root Directory is set to `frontend` (the deploy script does this), this folder can be deleted.

To run the old prototype locally, run `npm install` inside `legacy/prototype/server` and `legacy/prototype/client`.
