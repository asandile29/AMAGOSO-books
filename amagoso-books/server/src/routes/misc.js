import { Router } from 'express';
import { db } from '../db.js';
import { HttpError, isEmail, str } from '../validate.js';

const router = Router();

router.post('/newsletter', (req, res) => {
  const email = str(req.body, 'email', { max: 254 }).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
  const info = db.prepare('INSERT OR IGNORE INTO subscribers (email) VALUES (?)').run(email);
  res.status(info.changes ? 201 : 200).json({
    ok: true,
    message: info.changes ? 'Thanks for subscribing! Watch your inbox for new releases.' : 'You are already subscribed.',
  });
});

router.post('/contact', (req, res) => {
  const name = str(req.body, 'name', { max: 120 });
  const email = str(req.body, 'email', { max: 254 });
  const organisation = str(req.body, 'organisation', { required: false, max: 200 });
  const subject = str(req.body, 'subject', { max: 200 });
  const message = str(req.body, 'message', { max: 5000, min: 10 });
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
  const info = db
    .prepare('INSERT INTO contact_messages (name, email, organisation, subject, message) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, organisation, subject, message);
  res.status(201).json({ ok: true, id: info.lastInsertRowid, message: 'Thank you. We will be in touch shortly.' });
});

export default router;
