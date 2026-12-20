import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { HttpError, int } from '../validate.js';

const router = Router();
router.use(requireAuth);

const LIB_SELECT = `
  SELECT b.*, l.current_chapter, l.added_at, l.last_read_at,
    (SELECT COUNT(*) FROM chapters c WHERE c.book_id = b.id) AS chapter_count,
    COALESCE((SELECT ROUND(AVG(rating),1) FROM reviews r WHERE r.book_id = b.id), 0) AS avg_rating
  FROM library l JOIN books b ON b.id = l.book_id
  WHERE l.user_id = ?
`;

const SORTS = {
  date_desc: 'l.added_at DESC, l.id DESC',
  date_asc: 'l.added_at ASC, l.id ASC',
  title_asc: 'b.title COLLATE NOCASE ASC',
  title_desc: 'b.title COLLATE NOCASE DESC',
  recent: 'l.last_read_at DESC NULLS LAST, l.added_at DESC',
};

router.get('/', (req, res) => {
  const sort = SORTS[req.query.sort] || SORTS.date_desc;
  const books = db.prepare(`${LIB_SELECT} ORDER BY ${sort}`).all(req.user.id);
  res.json({ books });
});

router.post('/:bookId', (req, res) => {
  const bookId = Number(req.params.bookId);
  const book = db.prepare('SELECT id FROM books WHERE id = ?').get(bookId);
  if (!book) throw new HttpError(404, 'Book not found.');
  db.prepare('INSERT OR IGNORE INTO library (user_id, book_id) VALUES (?, ?)').run(req.user.id, bookId);
  const entry = db.prepare('SELECT * FROM library WHERE user_id = ? AND book_id = ?').get(req.user.id, bookId);
  res.status(201).json({ entry });
});

router.patch('/:bookId/progress', (req, res) => {
  const bookId = Number(req.params.bookId);
  const chapter = int(req.body, 'chapter', { min: 0, max: 10000 });
  db.prepare('INSERT OR IGNORE INTO library (user_id, book_id) VALUES (?, ?)').run(req.user.id, bookId);
  db.prepare(
    `UPDATE library SET current_chapter = ?, last_read_at = datetime('now') WHERE user_id = ? AND book_id = ?`,
  ).run(chapter, req.user.id, bookId);
  const entry = db.prepare('SELECT * FROM library WHERE user_id = ? AND book_id = ?').get(req.user.id, bookId);
  res.json({ entry });
});

router.delete('/:bookId', (req, res) => {
  db.prepare('DELETE FROM library WHERE user_id = ? AND book_id = ?').run(req.user.id, Number(req.params.bookId));
  res.json({ ok: true });
});

export default router;
