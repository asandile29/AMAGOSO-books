import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';

export default function SignIn() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await login(email, password);
      navigate(location.state?.from || '/library', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="auth">
      <div className="auth-art">
        <blockquote>“There is no friend as loyal as a book.”<cite>Ernest Hemingway</cite></blockquote>
      </div>
      <div className="auth-form">
        <form className="auth-card form" onSubmit={submit}>
          <div>
            <h1>Welcome back</h1>
            <p className="lead">Sign in to open your library and pick up where you left off.</p>
          </div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          {error && <div className="error-text">{error}</div>}
          <button className="btn btn-dark btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</button>
          <div className="alt">New to Amagoso Books? <Link to="/register">Join our community</Link></div>
          <div className="demo-box">
            <b>Demo accounts</b><br />
            Reader: <code>jane@example.com</code> / <code>Reader12345!</code><br />
            Admin: <code>admin@amagoso.co.za</code> / <code>Admin12345!</code>
          </div>
        </form>
      </div>
    </div>
  );
}
