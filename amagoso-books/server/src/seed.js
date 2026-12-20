import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db } from './db.js';
import { BOOKS } from './data/books.js';
import { WISDOM_CHAPTERS, previewChapters } from './data/chapters.js';
import { slugify } from './validate.js';

const DEMO_USERS = [
  { name: 'Amagoso Admin', email: 'admin@amagoso.co.za', password: 'Admin12345!', role: 'admin', account_type: 'individual' },
  { name: 'Jane Mars', email: 'jane@example.com', password: 'Reader12345!', role: 'reader', account_type: 'individual' },
  { name: 'Sarah Nkosi', email: 'sarah@example.com', password: 'Reader12345!', role: 'reader', account_type: 'individual' },
  { name: 'Kevin Smith', email: 'kevin@example.com', password: 'Reader12345!', role: 'reader', account_type: 'school' },
  { name: 'Thabo Molefe', email: 'thabo@example.com', password: 'Reader12345!', role: 'reader', account_type: 'library' },
];

const COMMENTS = [
  'Beautifully written. I could not put it down.',
  'A thoughtful read that stayed with me for days.',
  'Loved the voice and the setting. Highly recommended.',
  'Good, but slower than I expected in the middle.',
  'An important story told with care.',
  'Perfect for our book club. Lots to discuss.',
  'The ending surprised me in the best way.',
  'Great for learners. We use it in class.',
];

// Deterministic pseudo-random so seeds are reproducible.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function seed({ force = false } = {}) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM books').get().c;
  if (count && !force) return false;

  const run = db.transaction(() => {
    if (force) {
      for (const t of ['library', 'reviews', 'chapters', 'books', 'users', 'subscribers', 'contact_messages']) {
        db.prepare(`DELETE FROM ${t}`).run();
      }
    }

    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password_hash, role, account_type) VALUES (?, ?, ?, ?, ?)',
    );
    const userIds = DEMO_USERS.map((u) =>
      Number(insertUser.run(u.name, u.email, bcrypt.hashSync(u.password, 10), u.role, u.account_type).lastInsertRowid),
    );

    const insertBook = db.prepare(`
      INSERT INTO books (slug, title, author, description, isbn, language, category, publisher, format, pages,
        published_date, cover, cover_color, author_bio, author_photo, is_bestseller, curated_pick, created_at)
      VALUES (@slug, @title, @author, @description, @isbn, @language, @category, @publisher, @format, @pages,
        @published_date, @cover, @cover_color, @author_bio, @author_photo, @is_bestseller, @curated_pick, @created_at)
    `);
    const insertChapter = db.prepare('INSERT INTO chapters (book_id, number, title, content) VALUES (?, ?, ?, ?)');
    const insertReview = db.prepare(
      'INSERT INTO reviews (book_id, user_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)',
    );

    const random = rng(42);
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();

    BOOKS.forEach((b, i) => {
      const createdAt = new Date(now - (BOOKS.length - i) * 3 * day).toISOString().replace('T', ' ').slice(0, 19);
      const info = insertBook.run({
        slug: slugify(b.title),
        title: b.title,
        author: b.author,
        description: b.description || '',
        isbn: b.isbn || null,
        language: b.language,
        category: b.category,
        publisher: b.publisher,
        format: b.format || 'eBook',
        pages: b.pages || 0,
        published_date: b.published_date || null,
        cover: b.cover || null,
        cover_color: b.cover_color || null,
        author_bio: b.author_bio || null,
        author_photo: b.author_photo || null,
        is_bestseller: b.is_bestseller ? 1 : 0,
        curated_pick: b.curated_pick || null,
        created_at: createdAt,
      });
      const bookId = Number(info.lastInsertRowid);
      const chapters = b.chapters === 'wisdom' ? WISDOM_CHAPTERS : previewChapters(b);
      chapters.forEach((c, n) => insertChapter.run(bookId, n + 1, c.title, c.content));

      // Reviews from the demo readers (skip admin).
      const reviewers = userIds.slice(1).filter(() => random() > 0.35);
      reviewers.forEach((uid, k) => {
        const rating = random() > 0.2 ? 4 + Math.round(random()) : 2 + Math.round(random());
        const when = new Date(now - Math.floor(random() * 120) * day).toISOString().replace('T', ' ').slice(0, 19);
        insertReview.run(bookId, uid, rating, COMMENTS[(i + k) % COMMENTS.length], when);
      });
    });

    // A starter library for Jane so "My Library" has content on first login.
    const jane = userIds[1];
    const starter = ['stay-with-me', 'open-water', 'homegoing', 'dream-count', 'milk-and-honey', 'white-teeth', 'barren-lives', 'the-wisdom-of-our-ancestors'];
    const addLib = db.prepare(
      'INSERT OR IGNORE INTO library (user_id, book_id, current_chapter, last_read_at) VALUES (?, (SELECT id FROM books WHERE slug = ?), ?, ?)',
    );
    starter.forEach((slug, i) => {
      const progress = i % 2 === 0 ? 0 : 1 + (i % 3);
      addLib.run(jane, slug, progress, progress ? new Date(now - i * day).toISOString() : null);
    });
  });

  run();
  return true;
}

export function seedIfEmpty() {
  if (seed()) console.log('Database seeded with demo catalogue and users.');
}

const invokedDirectly = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (invokedDirectly) {
  const force = process.argv.includes('--force');
  const did = seed({ force });
  console.log(did ? `Seeded${force ? ' (reset)' : ''}.` : 'Database already has data. Use --force to reset.');
}
