# Old prototype — not deployed

This folder is the earlier Express + SQLite prototype. The live app is `frontend/` (React + Vite) and `backend/` (.NET 8 API) on Supabase.

`vercel.json` here only exists because the Vercel project's Root Directory still points at this folder: it builds `../frontend` instead of this prototype. Set Vercel's Root Directory to `frontend` and this file (and folder) can be removed.

The root `package.json` here no longer lists the prototype's workspaces, so a plain `npm install` in this folder installs nothing (the prototype's `better-sqlite3` can't compile on Vercel's Node version). To run the old prototype locally, run `npm install` inside `server/` and `client/` separately.
