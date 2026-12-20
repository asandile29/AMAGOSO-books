import { Router } from 'express';
import { db } from '../db.js';
import { CATEGORIES, LANGUAGES, SORT_OPTIONS } from '../constants.js';
import { requireAuth } from '../auth.js';
import { HttpError, int, str } from '../validate.js';

const router = Router();

const BOOK_SELECT = `
  SELECT b.*,
    COALESCE(ROUND(AVG(r.rating), 1), 0) AS avg_rating,
    COUNT(r.id) AS review_count
  FROM books b
  LEFT JOIN reviews r ON r.book_id = b.id
`;

function listParam(q, key, allowed) {
  const raw = q[key];
  if (!raw) return [];
  const values = (Array.isArray(raw) ? raw : String(raw).split(',')).map((v) => v.trim()).filter(Boolean);
  return allowed ? values.filter((v) => allowed.includes(v)) : values;
}

/** GET /api/books/meta — filter facets with counts */
router.get('/meta', (_req, res) => {
  const count = (col) =>
    db.prepare(`SELECT ${col} AS value, COUNT(*) AS count FROM books GROUP BY ${col}`).all();
  const by = (rows) => Object.fromEntries(rows.map((r) => [r.value, r.count]));
  const cat = by(count('category'));
  const lang = by(count('language'));
  const publishers = count('publisher').sort((a, b) => b.count - a.count);
  res.json({
    categories: CATEGORIES.map((value) => ({ value, count: cat[value] || 0 })),
    languages: LANGUAGES.map((value) => ({ value, count: lang[value] || 0 })),
    publishers,
    sorts: Object.keys(SORT_OPTIONS),
  });
});

/** GET /api/books/featured — home page collections */
router.get('/featured', (_req, res) => {
  const run = (where) => db.prepare(`${BOOK_SELECT} WHERE ${where} GROUP BY b.id ORDER BY b.id`).all();
  res.json({
    bestsellers: run('b.is_bestseller = 1'),
    janesPicks: run("b.curated_pick = 'jane'"),
    sarahsPicks: run("b.curated_pick = 'sarah'"),
    newest: db.prepare(`${BOOK_SELECT} GROUP BY b.id ORDER BY b.created_at DESC, b.id DESC LIMIT 8`).all(),
  });
});

/** GET /api/books — catalogue with filters, search, sort, pagination */
router.get('/', (req, res) => {
  const q = req.query;
  const where = [];
  const params = [];

  const categories = listParam(q, 'category', CATEGORIES);
  const languages = listParam(q, 'language', LANGUAGES);
  const publishers = listParam(q, 'publisher');
  const search = q.search ? String(q.search).trim() : '';

  if (categories.length) {
    where.push(`b.category IN (${categories.map(() => '?').join(',')})`);
    params.push(...categories);
  }
  if (languages.length) {
    where.push(`b.language IN (${languages.map(() => '?').join(',')})`);
    params.push(...languages);
  }
  if (publishers.length) {
    where.push(`b.publisher IN (${publishers.map(() => '?').join(',')})`);
    params.push(...publishers);
  }
  if (search) {
    where.push('(b.title LIKE ? OR b.author LIKE ? OR b.description LIKE ? OR b.isbn LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (q.pick === 'jane' || q.pick === 'sarah') {
    where.push('b.curated_pick = ?');
    params.push(q.pick);
  }
  if (q.bestseller === '1') where.push('b.is_bestseller = 1');

  const sort = SORT_OPTIONS[q.sort] || SORT_OPTIONS.newest;
  const limit = Math.min(Math.max(Number(q.limit) || 24, 1), 60);
  const page = Math.max(Number(q.page) || 1, 1);
  const offset = (page - 1) * limit;
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = db.prepare(`SELECT COUNT(*) AS c FROM books b ${whereSql}`).get(...params).c;
  const books = db
    .prepare(`${BOOK_SELECT} ${whereSql} GROUP BY b.id ORDER BY ${sort} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);

  res.json({ books, total, page, limit, pages: Math.max(Math.ceil(total / limit), 1) });
});

function getBookOr404(slug) {
  const book = db.prepare(`${BOOK_SELECT} WHERE b.slug = ? GROUP BY b.id`).get(slug);
  if (!book) throw new HttpError(404, 'Book not found.');
  return book;
}

/** GET /api/books/:slug — details, rating breakdown, related */
router.get('/:slug', (req, res) => {
  const book = getBookOr404(req.params.slug);
  const breakdownRows = db
    .prepare('SELECT rating, COUNT(*) AS c FROM reviews WHERE book_id = ? GROUP BY rating')
    .all(book.id);
  const breakdown = [5, 4, 3, 2, 1].map((stars) => {
    const row = breakdownRows.find((r) => r.rating === stars);
    const count = row ? row.c : 0;
    return { stars, count, percent: book.review_count ? Math.round((count / book.review_count) * 100) : 0 };
  });
  const related = db
    .prepare(
      `${BOOK_SELECT} WHERE b.id != ? AND (b.category = ? OR b.language = ?) GROUP BY b.id ORDER BY RANDOM() LIMIT 5`,
    )
    .all(book.id, book.category, book.language);
  const chapterCount = db.prepare('SELECT COUNT(*) AS c FROM chapters WHERE book_id = ?').get(book.id).c;

  let userReview = null;
  let inLibrary = null;
  if (req.user) {
    userReview = db
      .prepare('SELECT * FROM reviews WHERE book_id = ? AND user_id = ?')
      .get(book.id, req.user.id) || null;
    inLibrary = db
      .prepare('SELECT * FROM library WHERE book_id = ? AND user_id = ?')
      .get(book.id, req.user.id) || null;
  }
  res.json({ book: { ...book, chapter_count: chapterCount }, breakdown, related, userReview, inLibrary });
});

/** GET /api/books/:slug/reviews */
router.get('/:slug/reviews', (req, res) => {
  const book = getBookOr404(req.params.slug);
  const reviews = db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS user_name, r.user_id
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.book_id = ? ORDER BY r.created_at DESC LIMIT 50`,
    )
    .all(book.id);
  res.json({ reviews });
});

/** PUT /api/books/:slug/reviews — create or update the signed-in user's review */
router.put('/:slug/reviews', requireAuth, (req, res) => {
  const book = getBookOr404(req.params.slug);
  const rating = int(req.body, 'rating', { min: 1, max: 5 });
  const comment = str(req.body, 'comment', { required: false, max: 2000 }) || '';
  db.prepare(
    `INSERT INTO reviews (book_id, user_id, rating, comment) VALUES (?, ?, ?, ?)
     ON CONFLICT(book_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = datetime('now')`,
  ).run(book.id, req.user.id, rating, comment);
  const review = db.prepare('SELECT * FROM reviews WHERE book_id = ? AND user_id = ?').get(book.id, req.user.id);
  const stats = db
    .prepare('SELECT COALESCE(ROUND(AVG(rating),1),0) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE book_id = ?')
    .get(book.id);
  res.json({ review, ...stats });
});

router.delete('/:slug/reviews', requireAuth, (req, res) => {
  const book = getBookOr404(req.params.slug);
  db.prepare('DELETE FROM reviews WHERE book_id = ? AND user_id = ?').run(book.id, req.user.id);
  res.json({ ok: true });
});

/** GET /api/books/:slug/chapters — full text for the reader (sign-in required) */
router.get('/:slug/chapters', requireAuth, (req, res) => {
  const book = getBookOr404(req.params.slug);
  const chapters = db
    .prepare('SELECT number, title, content FROM chapters WHERE book_id = ? ORDER BY number')
    .all(book.id);
  const entry = db.prepare('SELECT * FROM library WHERE book_id = ? AND user_id = ?').get(book.id, req.user.id);
  res.json({ book, chapters, progress: entry ? entry.current_chapter : 0 });
});

export default router;
