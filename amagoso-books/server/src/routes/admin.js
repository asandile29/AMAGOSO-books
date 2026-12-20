import { Router } from 'express';
import { db } from '../db.js';
import { requireAdmin } from '../auth.js';
import { CATEGORIES, LANGUAGES } from '../constants.js';
import { HttpError, int, str, slugify } from '../validate.js';

const router = Router();
router.use(requireAdmin);

router.get('/stats', (_req, res) => {
  const one = (sql) => db.prepare(sql).get().c;
  res.json({
    books: one('SELECT COUNT(*) AS c FROM books'),
    users: one('SELECT COUNT(*) AS c FROM users'),
    reviews: one('SELECT COUNT(*) AS c FROM reviews'),
    subscribers: one('SELECT COUNT(*) AS c FROM subscribers'),
    messages: one('SELECT COUNT(*) AS c FROM contact_messages'),
    libraryEntries: one('SELECT COUNT(*) AS c FROM library'),
  });
});

router.get('/messages', (_req, res) => {
  res.json({ messages: db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all() });
});

router.get('/subscribers', (_req, res) => {
  res.json({ subscribers: db.prepare('SELECT * FROM subscribers ORDER BY created_at DESC').all() });
});

router.get('/users', (_req, res) => {
  res.json({
    users: db.prepare('SELECT id, name, email, role, account_type, created_at FROM users ORDER BY created_at DESC').all(),
  });
});

function bookPayload(body, { partial = false } = {}) {
  const r = { required: !partial };
  const data = {
    title: str(body, 'title', { ...r, max: 200 }),
    author: str(body, 'author', { ...r, max: 200 }),
    description: str(body, 'description', { required: false, max: 5000 }),
    isbn: str(body, 'isbn', { required: false, max: 40 }),
    language: str(body, 'language', { ...r, max: 40 }),
    category: str(body, 'category', { ...r, max: 60 }),
    publisher: str(body, 'publisher', { ...r, max: 120 }),
    format: str(body, 'format', { required: false, max: 60 }),
    pages: int(body, 'pages', { required: false, min: 0, max: 100000 }),
    published_date: str(body, 'published_date', { required: false, max: 40 }),
    cover: str(body, 'cover', { required: false, max: 500 }),
    cover_color: str(body, 'cover_color', { required: false, max: 20 }),
    author_bio: str(body, 'author_bio', { required: false, max: 3000 }),
    author_photo: str(body, 'author_photo', { required: false, max: 500 }),
    is_bestseller: body.is_bestseller === undefined ? null : body.is_bestseller ? 1 : 0,
    curated_pick: body.curated_pick === undefined ? undefined : body.curated_pick || null,
  };
  if (data.language && !LANGUAGES.includes(data.language)) throw new HttpError(400, 'Unknown language.');
  if (data.category && !CATEGORIES.includes(data.category)) throw new HttpError(400, 'Unknown category.');
  if (data.curated_pick && !['jane', 'sarah'].includes(data.curated_pick)) throw new HttpError(400, 'Invalid pick.');
  return data;
}

router.post('/books', (req, res) => {
  const data = bookPayload(req.body);
  let slug = slugify(data.title);
  let n = 1;
  while (db.prepare('SELECT 1 FROM books WHERE slug = ?').get(slug)) slug = `${slugify(data.title)}-${++n}`;
  const info = db
    .prepare(
      `INSERT INTO books (slug, title, author, description, isbn, language, category, publisher, format, pages, published_date, cover, cover_color, author_bio, author_photo, is_bestseller, curated_pick)
       VALUES (@slug, @title, @author, @description, @isbn, @language, @category, @publisher, @format, @pages, @published_date, @cover, @cover_color, @author_bio, @author_photo, @is_bestseller, @curated_pick)`,
    )
    .run({
      ...data,
      slug,
      description: data.description || '',
      format: data.format || 'eBook',
      pages: data.pages || 0,
      is_bestseller: data.is_bestseller || 0,
      curated_pick: data.curated_pick ?? null,
    });
  const chapters = Array.isArray(req.body.chapters) ? req.body.chapters : [];
  const insert = db.prepare('INSERT INTO chapters (book_id, number, title, content) VALUES (?, ?, ?, ?)');
  chapters.forEach((c, i) => insert.run(info.lastInsertRowid, i + 1, String(c.title || `Chapter ${i + 1}`), String(c.content || '')));
  res.status(201).json({ book: db.prepare('SELECT * FROM books WHERE id = ?').get(info.lastInsertRowid) });
});

router.put('/books/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!db.prepare('SELECT 1 FROM books WHERE id = ?').get(id)) throw new HttpError(404, 'Book not found.');
  const data = bookPayload(req.body, { partial: true });
  const sets = [];
  const params = [];
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || v === null) continue;
    sets.push(`${k} = ?`);
    params.push(v);
  }
  if (req.body.curated_pick === null || req.body.curated_pick === '') {
    sets.push('curated_pick = NULL');
  }
  if (sets.length) db.prepare(`UPDATE books SET ${sets.join(', ')} WHERE id = ?`).run(...params, id);
  if (Array.isArray(req.body.chapters)) {
    db.prepare('DELETE FROM chapters WHERE book_id = ?').run(id);
    const insert = db.prepare('INSERT INTO chapters (book_id, number, title, content) VALUES (?, ?, ?, ?)');
    req.body.chapters.forEach((c, i) => insert.run(id, i + 1, String(c.title || `Chapter ${i + 1}`), String(c.content || '')));
  }
  res.json({ book: db.prepare('SELECT * FROM books WHERE id = ?').get(id) });
});

router.delete('/books/:id', (req, res) => {
  const info = db.prepare('DELETE FROM books WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) throw new HttpError(404, 'Book not found.');
  res.json({ ok: true });
});

export default router;
