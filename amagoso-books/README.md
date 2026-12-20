# Amagoso Books — Stories Rooted in Us

Full-stack digital library for South African Indigenous literature, built from the Amagoso Books design.

- **Client:** React 18 + Vite + React Router (`client/`)
- **API:** Node 22 + Express + SQLite via better-sqlite3, JWT auth (`server/`)
- **Database:** created and seeded automatically on first start (`server/data/amagoso.db`)

## Quick start

```bash
npm install          # installs both workspaces
npm run dev          # API on http://localhost:4000, web on http://localhost:5173
```

Production build (API serves the built client from one port):

```bash
npm run build
npm start            # http://localhost:4000
```

Copy `.env.example` to `.env` and set `JWT_SECRET` before deploying.

## Demo accounts

| Role   | Email                 | Password      |
|--------|-----------------------|---------------|
| Reader | jane@example.com      | Reader12345!  |
| Admin  | admin@amagoso.co.za   | Admin12345!   |

Reset the seed data at any time with `npm run seed -- --force`.

## Pages

| Route            | Page                                                                 |
|------------------|----------------------------------------------------------------------|
| `/`              | Home: hero, best-seller carousel, Who We Are, quote, Jane's & Sarah's picks |
| `/catalog`       | Catalogue with category / language / publisher filters, search, sort, pagination |
| `/genres`, `/languages` | Browse tiles that link into the filtered catalogue            |
| `/books/:slug`   | Book details, star rating + reviews, rating breakdown, author, "You May Also Like", add to library |
| `/library`       | My Books: sort, Read / Continue with progress, remove                 |
| `/read/:slug`    | Reader with page thumbnails, Exit, prev/next, keyboard paging, saved progress |
| `/about`, `/contact` | About Us and contact form (messages stored for admin)            |
| `/signin`, `/register` | Auth (individual, school or library accounts)                  |
| `/admin`         | Admin dashboard: stats, book CRUD with chapters, messages, subscribers, users |

## API

All routes are under `/api`. Auth is a JWT sent as an httpOnly cookie and also returned for `Authorization: Bearer`.

| Method | Route | Notes |
|--------|-------|-------|
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | |
| GET / PATCH | `/auth/me` | |
| GET | `/books` | `category`, `language`, `publisher` (comma lists), `search`, `sort`, `pick`, `page`, `limit` |
| GET | `/books/meta` | filter facets with counts |
| GET | `/books/featured` | bestsellers, Jane's/Sarah's picks, newest |
| GET | `/books/:slug` | details, rating breakdown, related, user's review and library state |
| GET / PUT / DELETE | `/books/:slug/reviews` | one review per user, upserted |
| GET | `/books/:slug/chapters` | reader content (sign-in required) |
| GET | `/library` | `sort=date_desc|date_asc|recent|title_asc|title_desc` |
| POST / DELETE | `/library/:bookId` | |
| PATCH | `/library/:bookId/progress` | `{ chapter }` |
| POST | `/newsletter`, `/contact` | |
| GET | `/admin/stats`, `/admin/messages`, `/admin/subscribers`, `/admin/users` | admin only |
| POST / PUT / DELETE | `/admin/books[/:id]` | admin only; accepts `chapters: [{title, content}]` |

## Tests

```bash
npm test             # API integration tests (node:test against a temp SQLite db)
```
