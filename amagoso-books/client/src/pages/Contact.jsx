import { useState } from 'react';
import { api } from '../lib/api.js';

const EMPTY = { name: '', email: '', organisation: '', subject: '', message: '' };

export default function Contact() {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setStatus(null);
    try {
      const d = await api('/contact', { method: 'POST', body: form });
      setStatus({ ok: true, text: d.message });
      setForm(EMPTY);
    } catch (err) { setStatus({ ok: false, text: err.message }); } finally { setBusy(false); }
  }

  return (
    <div className="container contact">
      <div className="contact-intro">
        <h1>Let’s talk about your library</h1>
        <p>At Amagoso Books, we are committed to understanding your needs and bringing your ideas to life. We will use the information you provide to contact you, learn more about your project, and discuss how we can assist you with our digital library and literary solutions.</p>
        <ul className="contact-list">
          <li><b>Individuals</b> — reading subscriptions and personal libraries.</li>
          <li><b>Schools</b> — classroom sets, mother-tongue readers and teacher resources.</li>
          <li><b>Libraries</b> — member management tools and institutional access.</li>
          <li><b>Authors &amp; publishers</b> — bring your Indigenous-language titles to Amagoso Books.</li>
        </ul>
      </div>

      <form className="form" onSubmit={submit}>
        <div className="form-row">
          <div className="field"><label htmlFor="c-name">Full name</label><input id="c-name" required value={form.name} onChange={set('name')} /></div>
          <div className="field"><label htmlFor="c-email">Email</label><input id="c-email" type="email" required value={form.email} onChange={set('email')} /></div>
        </div>
        <div className="form-row">
          <div className="field"><label htmlFor="c-org">School / library / organisation (optional)</label><input id="c-org" value={form.organisation} onChange={set('organisation')} /></div>
          <div className="field">
            <label htmlFor="c-subject">I’m interested in</label>
            <select id="c-subject" required value={form.subject} onChange={set('subject')}>
              <option value="">Select…</option>
              <option>Individual subscription</option>
              <option>School subscription</option>
              <option>Library subscription</option>
              <option>Publishing with Amagoso Books</option>
              <option>Something else</option>
            </select>
          </div>
        </div>
        <div className="field"><label htmlFor="c-msg">Message</label><textarea id="c-msg" required minLength={10} value={form.message} onChange={set('message')} placeholder="Tell us a little about what you need." /></div>
        <div>
          <button className="btn btn-dark" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
          {status && <div className={status.ok ? 'success-text' : 'error-text'}>{status.text}</div>}
        </div>
      </form>
    </div>
  );
}
