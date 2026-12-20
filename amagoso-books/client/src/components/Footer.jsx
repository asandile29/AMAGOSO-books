import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';

const Icon = {
  facebook: <svg viewBox="0 0 24 24"><path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.6 1.6-1.6h1.7V4.3c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.4V14h2.8v8h3.3z"/></svg>,
  youtube: <svg viewBox="0 0 24 24"><path d="M23 7.2c-.3-1-1-1.8-2-2C19.2 4.7 12 4.7 12 4.7s-7.2 0-9 .5c-1 .3-1.8 1-2 2C.5 9 .5 12 .5 12s0 3 .5 4.8c.3 1 1 1.8 2 2 1.8.5 9 .5 9 .5s7.2 0 9-.5c1-.3 1.8-1 2-2 .5-1.8.5-4.8.5-4.8s0-3-.5-4.8zM9.7 15.3V8.7l6 3.3-6 3.3z"/></svg>,
  twitter: <svg viewBox="0 0 24 24"><path d="M22 5.9c-.7.3-1.5.5-2.4.6.9-.5 1.5-1.3 1.8-2.3-.8.5-1.7.8-2.6 1-1.6-1.7-4.3-1.7-5.8 0-1 1-1.4 2.5-1.1 3.9C8.6 8.9 5.6 7.4 3.6 5c-1.1 1.9-.5 4.3 1.3 5.5-.7 0-1.3-.2-1.9-.5 0 2 1.4 3.7 3.3 4.1-.6.2-1.2.2-1.9.1.5 1.7 2.1 2.8 3.8 2.9-1.7 1.3-3.8 1.9-6 1.7 1.9 1.2 4.1 1.8 6.3 1.8 7.6 0 11.9-6.4 11.7-12.2.9-.6 1.5-1.3 2.1-2.1z"/></svg>,
  linkedin: <svg viewBox="0 0 24 24"><path d="M6.5 21H2.9V9h3.6v12zM4.7 7.4C3.5 7.4 2.6 6.5 2.6 5.3s.9-2.1 2.1-2.1 2.1.9 2.1 2.1-.9 2.1-2.1 2.1zM21.4 21h-3.6v-5.8c0-1.4 0-3.2-1.9-3.2s-2.2 1.5-2.2 3.1V21H10V9h3.4v1.6c.5-.9 1.7-1.9 3.4-1.9 3.7 0 4.4 2.4 4.4 5.6V21z"/></svg>,
  instagram: <svg viewBox="0 0 24 24"><path d="M12 7.3A4.7 4.7 0 1 0 12 16.7 4.7 4.7 0 0 0 12 7.3zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm6-7.9a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM21.1 8.2c-.1-1.5-.4-2.8-1.5-3.9S17.3 2.9 15.8 2.8C14.3 2.7 9.7 2.7 8.2 2.8 6.7 2.9 5.4 3.2 4.3 4.3S2.9 6.7 2.8 8.2c-.1 1.5-.1 6.1 0 7.6.1 1.5.4 2.8 1.5 3.9s2.4 1.4 3.9 1.5c1.5.1 6.1.1 7.6 0 1.5-.1 2.8-.4 3.9-1.5s1.4-2.4 1.5-3.9c.1-1.5.1-6.1 0-7.6zm-2 9.3a3 3 0 0 1-1.7 1.7c-1.2.5-4 .4-5.4.4s-4.2.1-5.4-.4a3 3 0 0 1-1.7-1.7c-.5-1.2-.4-4-.4-5.4s-.1-4.2.4-5.4a3 3 0 0 1 1.7-1.7c1.2-.5 4-.4 5.4-.4s4.2-.1 5.4.4a3 3 0 0 1 1.7 1.7c.5 1.2.4 4 .4 5.4s.1 4.2-.4 5.4z"/></svg>,
};

export default function Footer() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function subscribe(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const d = await api('/newsletter', { method: 'POST', body: { email } });
      setMsg({ ok: true, text: d.message });
      setEmail('');
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally { setBusy(false); }
  }

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-inner">
          <div>
            <div className="footer-logo"><img src="/images/logo-brown.png" alt="Amagoso Books" /></div>
            <div className="follow">Follow Us</div>
            <div className="socials">
              <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook">{Icon.facebook}</a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube" className="hot">{Icon.youtube}</a>
              <a href="https://x.com" target="_blank" rel="noreferrer" aria-label="Twitter">{Icon.twitter}</a>
              <a href="https://linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn">{Icon.linkedin}</a>
              <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram">{Icon.instagram}</a>
            </div>
          </div>
          <div className="newsletter">
            <h4>Don’t miss the newest books</h4>
            <div className="tag">Subscribe to our newsletter for newest books updates!</div>
            <form onSubmit={subscribe}>
              <input type="email" required placeholder="Type your email here" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" />
              <button className="btn btn-gold" disabled={busy}>{busy ? 'Subscribing…' : 'Subscribe'}</button>
            </form>
            {msg && <div className={msg.ok ? 'success-text' : 'error-text'}>{msg.text}</div>}
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Amagoso Books — Stories Rooted in Us.</span>
          <span>
            <Link to="/about">About</Link> · <Link to="/contact">Contact</Link> · <Link to="/catalog">Catalogue</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
