import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import BookCover from '../components/BookCover.jsx';
import Toast from '../components/Toast.jsx';

const SORTS = [
  ['date_desc', 'Date, new to old'],
  ['date_asc', 'Date, old to new'],
  ['recent', 'Recently read'],
  ['title_asc', 'Title, A–Z'],
  ['title_desc', 'Title, Z–A'],
];

export default function Library() {
  const [sort, setSort] = useState('date_desc');
  const [books, setBooks] = useState(null);
  const [toast, setToast] = useState('');

  const load = useCallback(() => api(`/library?sort=${sort}`).then((d) => setBooks(d.books)), [sort]);
  useEffect(() => { load(); }, [load]);

  async function remove(book) {
    await api(`/library/${book.id}`, { method: 'DELETE' });
    setToast(`Removed “${book.title}”`);
    load();
  }

  return (
    <div className="container">
      <div className="library-head">
        <h1>My Books</h1>
        <div className="crumbs"><Link to="/">Home</Link> / <span>My Library</span> / Books</div>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort library">
          {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {!books ? (
        <div className="page-loading">Loading your library…</div>
      ) : books.length === 0 ? (
        <div className="empty">
          Your library is empty. <br />
          <Link to="/catalog" className="btn btn-dark btn-sm" style={{ marginTop: 16 }}>Browse the catalogue</Link>
        </div>
      ) : (
        <div className="lib-grid">
          {books.map((b) => {
            const started = b.current_chapter > 0;
            const pct = b.chapter_count ? Math.min(100, Math.round((b.current_chapter / b.chapter_count) * 100)) : 0;
            return (
              <div className="lib-card" key={b.id}>
                <Link to={`/books/${b.slug}`} style={{ width: '100%' }}><BookCover book={b} /></Link>
                <div className="title">{b.title}</div>
                {started && <div className="progress" title={`${pct}% read`}><i style={{ width: `${pct}%` }} /></div>}
                <Link to={`/read/${b.slug}`} className="btn btn-dark btn-sm">{started ? 'Continue' : 'Read'}</Link>
                <button className="remove" onClick={() => remove(b)}>Remove</button>
              </div>
            );
          })}
        </div>
      )}
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  );
}
