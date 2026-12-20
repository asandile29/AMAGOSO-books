import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', accountType: 'individual' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await register(form);
      navigate('/library', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="auth">
      <div className="auth-art">
        <blockquote>Stories Rooted in Us.<cite>Amagoso Books</cite></blockquote>
      </div>
      <div className="auth-form">
        <form className="auth-card form" onSubmit={submit}>
          <div>
            <h1>Join Our Community</h1>
            <p className="lead">Create a free account to build your library, track your reading and review books.</p>
          </div>
          <div className="field"><label htmlFor="name">Full name</label><input id="name" required value={form.name} onChange={set('name')} autoComplete="name" /></div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" required value={form.email} onChange={set('email')} autoComplete="email" /></div>
          <div className="field"><label htmlFor="password">Password (8+ characters)</label><input id="password" type="password" required minLength={8} value={form.password} onChange={set('password')} autoComplete="new-password" /></div>
          <div className="field">
            <label htmlFor="type">I am joining as</label>
            <select id="type" value={form.accountType} onChange={set('accountType')}>
              <option value="individual">An individual reader</option>
              <option value="school">A school</option>
              <option value="library">A library</option>
            </select>
          </div>
          {error && <div className="error-text">{error}</div>}
          <button className="btn btn-peach btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          <div className="alt">Already a member? <Link to="/signin">Sign in</Link></div>
        </form>
      </div>
    </div>
  );
}
