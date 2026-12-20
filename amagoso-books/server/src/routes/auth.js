import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { signToken, setAuthCookie, clearAuthCookie, publicUser, requireAuth } from '../auth.js';
import { HttpError, isEmail, str } from '../validate.js';

const router = Router();
const ACCOUNT_TYPES = ['individual', 'school', 'library'];

router.post('/register', (req, res) => {
  const name = str(req.body, 'name', { max: 120 });
  const email = str(req.body, 'email', { max: 254 }).toLowerCase();
  const password = str(req.body, 'password', { min: 8, max: 200 });
  const accountType = str(req.body, 'accountType', { required: false }) || 'individual';
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (!ACCOUNT_TYPES.includes(accountType)) throw new HttpError(400, 'Invalid account type.');

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) throw new HttpError(409, 'An account with this email already exists.');

  const password_hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, account_type) VALUES (?, ?, ?, ?)')
    .run(name, email, password_hash, accountType);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  const token = signToken(user);
  setAuthCookie(res, token);
  res.status(201).json({ user: publicUser(user), token });
});

router.post('/login', (req, res) => {
  const email = str(req.body, 'email', { max: 254 }).toLowerCase();
  const password = str(req.body, 'password', { max: 200 });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    throw new HttpError(401, 'Incorrect email or password.');
  }
  const token = signToken(user);
  setAuthCookie(res, token);
  res.json({ user: publicUser(user), token });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  res.json({ user: req.user || null });
});

router.patch('/me', requireAuth, (req, res) => {
  const name = str(req.body, 'name', { max: 120 });
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
});

export default router;
