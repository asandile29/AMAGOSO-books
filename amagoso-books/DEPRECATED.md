# Old prototype — not deployed

This folder is the earlier Express + SQLite prototype. The live app is `frontend/` (React + Vite) and `backend/` (.NET 8 API) on Supabase.

`vercel.json` here only exists because the Vercel project's Root Directory still points at this folder: it builds `../frontend` instead of this prototype. Set Vercel's Root Directory to `frontend` and this file (and folder) can be removed.
