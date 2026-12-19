import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'amagoso-')), 'test.db');
process.env.JWT_SECRET = 'test-secret';

const { createApp } = await import('../src/app.js');
const { seed } = await import('../src/seed.js');

let server;
let base;
before(async () => {
  seed({ force: true });
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const api = async (p, opts = {}) => {
  const res = await fetch(base + p, {
    ...opts,
    headers: { 'content-type': 'application/json', ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};

test('catalogue lists seeded books with filters', async () => {
  const all = await api('/api/books?limit=60');
  assert.equal(all.status, 200);
  assert.ok(all.body.total >= 30);
  const zulu = await api('/api/books?language=isiZulu');
  assert.ok(zulu.body.books.every((b) => b.language === 'isiZulu'));
  const search = await api('/api/books?search=gatsby');
  assert.equal(search.body.books[0].slug, 'the-great-gatsby');
});

test('featured collections are populated', async () => {
  const { body } = await api('/api/books/featured');
  assert.equal(body.bestsellers.length, 4);
  assert.equal(body.janesPicks.length, 5);
  assert.equal(body.sarahsPicks.length, 5);
});

test('book detail includes breakdown and related', async () => {
  const { status, body } = await api('/api/books/the-christmas-killer');
  assert.equal(status, 200);
  assert.equal(body.book.author, 'Alex Pine');
  assert.equal(body.breakdown.length, 5);
  assert.ok(body.related.length > 0);
});

test('auth, library, reviews and reader flow', async () => {
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Test Reader', email: 'test@example.com', password: 'Password123!' },
  });
  assert.equal(reg.status, 201);
  const auth = { authorization: `Bearer ${reg.body.token}` };

  const chaptersAnon = await api('/api/books/the-wisdom-of-our-ancestors/chapters');
  assert.equal(chaptersAnon.status, 401);
  const chapters = await api('/api/books/the-wisdom-of-our-ancestors/chapters', { headers: auth });
  assert.equal(chapters.status, 200);
  assert.equal(chapters.body.chapters.length, 4);

  const bookId = chapters.body.book.id;
  const add = await api(`/api/library/${bookId}`, { method: 'POST', headers: auth });
  assert.equal(add.status, 201);
  const prog = await api(`/api/library/${bookId}/progress`, { method: 'PATCH', headers: auth, body: { chapter: 2 } });
  assert.equal(prog.body.entry.current_chapter, 2);
  const lib = await api('/api/library', { headers: auth });
  assert.equal(lib.body.books.length, 1);

  const review = await api('/api/books/the-wisdom-of-our-ancestors/reviews', {
    method: 'PUT', headers: auth, body: { rating: 5, comment: 'Wonderful.' },
  });
  assert.equal(review.status, 200);
  assert.equal(review.body.review.rating, 5);

  const bad = await api('/api/auth/login', { method: 'POST', body: { email: 'test@example.com', password: 'wrong' } });
  assert.equal(bad.status, 401);
});

test('admin routes are protected and can create books', async () => {
  const anon = await api('/api/admin/stats');
  assert.equal(anon.status, 401);
  const login = await api('/api/auth/login', { method: 'POST', body: { email: 'admin@amagoso.co.za', password: 'Admin12345!' } });
  const auth = { authorization: `Bearer ${login.body.token}` };
  const stats = await api('/api/admin/stats', { headers: auth });
  assert.equal(stats.status, 200);
  const created = await api('/api/admin/books', {
    method: 'POST', headers: auth,
    body: { title: 'New Title', author: 'Someone', language: 'English', category: 'Literature', publisher: 'Amagoso Books', chapters: [{ title: 'One', content: 'Text' }] },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.book.slug, 'new-title');
});

test('newsletter and contact', async () => {
  const sub = await api('/api/newsletter', { method: 'POST', body: { email: 'reader@example.com' } });
  assert.equal(sub.status, 201);
  const dup = await api('/api/newsletter', { method: 'POST', body: { email: 'reader@example.com' } });
  assert.equal(dup.status, 200);
  const contact = await api('/api/contact', {
    method: 'POST', body: { name: 'A', email: 'a@b.co', subject: 'Hello', message: 'This is a long enough message.' },
  });
  assert.equal(contact.status, 201);
});
