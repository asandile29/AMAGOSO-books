import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';

const LINKS = [
  ['/', 'Home'],
  ['/catalog', 'Catalog'],
  ['/genres', 'Genres'],
  ['/languages', 'Languages'],
  ['/library', 'My Library'],
  ['/contact', 'Contact Us'],
  ['/about', 'About'],
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onClick = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(false); };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const initials = user ? user.name.split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase() : '';

  return (
    <header className={`nav${open ? ' open' : ''}`}>
      <div className="container nav-inner">
        <Link to="/" className="nav-logo" aria-label="Amagoso Books home">
          <img src="/images/logo-white.png" alt="Amagoso Books" />
        </Link>
        <ul className="nav-links">
          {LINKS.map(([to, label]) => (
            <li key={to}>
              <NavLink to={to} end={to === '/'} onClick={() => setOpen(false)}>{label}</NavLink>
            </li>
          ))}
        </ul>
        <div className="nav-actions">
          {user ? (
            <div className="nav-user" ref={menuRef}>
              <button className="nav-user-btn" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>
                <span className="avatar">{initials}</span>
                <span className="sans">{user.name.split(' ')[0]}</span>
              </button>
              {menu && (
                <div className="nav-menu" role="menu">
                  <Link to="/library" onClick={() => setMenu(false)}>My Library</Link>
                  {user.role === 'admin' && <Link to="/admin" onClick={() => setMenu(false)}>Admin dashboard</Link>}
                  <button onClick={async () => { setMenu(false); await logout(); navigate('/'); }}>Sign out</button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/signin" className="btn btn-sm" style={{ background: '#fff', color: '#111' }}>Sign In</Link>
          )}
          <button className="nav-burger" aria-label="Toggle menu" onClick={() => setOpen((o) => !o)}>
            <span /><span /><span />
          </button>
        </div>
      </div>
    </header>
  );
}
