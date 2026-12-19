import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import Toast from '../components/Toast.jsx';

const CATEGORIES = ['Literature', 'Economics & Business', 'Biography', "Children's Books", 'Life Skills', 'History & Heritage', 'Educational Resources'];
const LANGUAGES = ['isiZulu', 'isiXhosa', 'Sesotho', 'Afrikaans', 'English', 'Setswana', 'isiNdebele'];
const EMPTY = {
  title: '', author: '', description: '', isbn: '', language: 'English', category: 'Literature', publisher: 'Amagoso Books',
  format: 'eBook', pages: '', published_date: '', cover: '', cover_color: '#7A4A1E', author_bio: '', is_bestseller: false, curated_pick: '',
  chapters: [{ title: 'Chapter One', content: '' }],
};

function BookForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const setChapter = (i, k) => (e) => setForm((f) => ({ ...f, chapters: f.chapters.map((c, j) => (j === i ? { ...c, [k]: e.target.value } : c)) }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const body = { ...form, pages: form.pages ? Number(form.pages) : 0, curated_pick: form.curated_pick || null, cover: form.cover || null };
      if (form.id) await api(`/admin/books/${form.id}`, { method: 'PUT', body });
      else await api('/admin/books', { method: 'POST', body });
      onSaved();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <form className="admin-form form" onSubmit={submit}>
      <h3>{form.id ? `Edit “${form.title}”` : 'Add a book'}</h3>
      <div className="form-row">
        <div className="field"><label>Title</label><input required value={form.title} onChange={set('title')} /></div>
        <div className="field"><label>Author</label><input required value={form.author} onChange={set('author')} /></div>
      </div>
      <div className="field"><label>Description</label><textarea value={form.description} onChange={set('description')} style={{ minHeight: 80 }} /></div>
      <div className="form-row">
        <div className="field"><label>Category</label><select value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="field"><label>Language</label><select value={form.language} onChange={set('language')}>{LANGUAGES.map((c) => <option key={c}>{c}</option>)}</select></div>
      </div>
      <div className="form-row">
        <div className="field"><label>Publisher</label><input required value={form.publisher} onChange={set('publisher')} /></div>
        <div className="field"><label>ISBN</label><input value={form.isbn || ''} onChange={set('isbn')} /></div>
      </div>
      <div className="form-row">
        <div className="field"><label>Format</label><input value={form.format || ''} onChange={set('format')} /></div>
        <div className="field"><label>Pages</label><input type="number" min="0" value={form.pages ?? ''} onChange={set('pages')} /></div>
      </div>
      <div className="form-row">
        <div className="field"><label>Date published</label><input value={form.published_date || ''} onChange={set('published_date')} placeholder="e.g. March 21st 2025" /></div>
        <div className="field"><label>Cover image URL (blank = generated cover)</label><input value={form.cover || ''} onChange={set('cover')} /></div>
      </div>
      <div className="form-row">
        <div className="field"><label>Generated cover colour</label><input type="color" value={form.cover_color || '#7A4A1E'} onChange={set('cover_color')} /></div>
        <div className="field">
          <label>Curated pick</label>
          <select value={form.curated_pick || ''} onChange={set('curated_pick')}>
            <option value="">None</option><option value="jane">Jane's Picks</option><option value="sarah">Sarah's Picks</option>
          </select>
        </div>
      </div>
      <div className="field"><label>About the author</label><textarea value={form.author_bio || ''} onChange={set('author_bio')} style={{ minHeight: 60 }} /></div>
      <label className="check"><input type="checkbox" checked={!!form.is_bestseller} onChange={set('is_bestseller')} /> Show in Best Sellers carousel</label>

      <div className="sans" style={{ fontSize: 13, fontWeight: 600 }}>Chapters (reader content)</div>
      {form.chapters.map((c, i) => (
        <div className="chapter-edit" key={i}>
          <input placeholder="Chapter title" value={c.title} onChange={setChapter(i, 'title')} />
          <textarea placeholder="Chapter text (blank line between paragraphs)" value={c.content} onChange={setChapter(i, 'content')} style={{ minHeight: 100 }} />
          <div><button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm((f) => ({ ...f, chapters: f.chapters.filter((_, j) => j !== i) }))}>Remove chapter</button></div>
        </div>
      ))}
      <div><button type="button" className="btn btn-outline btn-sm" onClick={() => setForm((f) => ({ ...f, chapters: [...f.chapters, { title: `Chapter ${f.chapters.length + 1}`, content: '' }] }))}>+ Add chapter</button></div>

      {error && <div className="error-text">{error}</div>}
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-dark btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save book'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('books');
  const [stats, setStats] = useState(null);
  const [books, setBooks] = useState([]);
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    const s = await api('/admin/stats');
    setStats(s);
    if (tab === 'books') setBooks((await api('/books?limit=60&sort=title_asc')).books);
    if (tab === 'messages') setRows((await api('/admin/messages')).messages);
    if (tab === 'subscribers') setRows((await api('/admin/subscribers')).subscribers);
    if (tab === 'users') setRows((await api('/admin/users')).users);
  }, [tab]);
  useEffect(() => { load().catch((e) => setToast(e.message)); }, [load]);

  async function edit(book) {
    const chapters = (await api(`/books/${book.slug}/chapters`)).chapters.map((c) => ({ title: c.title, content: c.content }));
    setEditing({ ...EMPTY, ...book, is_bestseller: !!book.is_bestseller, curated_pick: book.curated_pick || '', chapters });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function remove(book) {
    if (!window.confirm(`Delete “${book.title}”? This cannot be undone.`)) return;
    await api(`/admin/books/${book.id}`, { method: 'DELETE' });
    setToast('Book deleted');
    load();
  }

  return (
    <div className="container admin">
      <h1>Admin dashboard</h1>
      {stats && (
        <div className="stat-row">
          {[['Books', stats.books], ['Readers', stats.users], ['Reviews', stats.reviews], ['Library saves', stats.libraryEntries], ['Subscribers', stats.subscribers], ['Messages', stats.messages]].map(([l, v]) => (
            <div className="stat" key={l}><b>{v}</b><span>{l}</span></div>
          ))}
        </div>
      )}
      <div className="tabs">
        {['books', 'messages', 'subscribers', 'users'].map((t) => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => { setTab(t); setEditing(null); }}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>

      {tab === 'books' && (
        <>
          {editing ? (
            <BookForm initial={editing} onSaved={() => { setEditing(null); setToast('Saved'); load(); }} onCancel={() => setEditing(null)} />
          ) : (
            <div style={{ marginBottom: 20 }}><button className="btn btn-dark btn-sm" onClick={() => setEditing(EMPTY)}>+ Add book</button></div>
          )}
          <table className="table">
            <thead><tr><th>Title</th><th>Author</th><th>Language</th><th>Category</th><th>Publisher</th><th>Rating</th><th /></tr></thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td>{b.title}{b.is_bestseller ? ' ★' : ''}{b.curated_pick ? ` · ${b.curated_pick}` : ''}</td>
                  <td>{b.author}</td><td>{b.language}</td><td>{b.category}</td><td>{b.publisher}</td>
                  <td>{b.avg_rating} ({b.review_count})</td>
                  <td className="actions"><button onClick={() => edit(b)}>Edit</button><button onClick={() => remove(b)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {tab === 'messages' && (
        <table className="table">
          <thead><tr><th>When</th><th>From</th><th>Subject</th><th>Message</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}><td>{m.created_at}</td><td>{m.name}<br /><span className="muted">{m.email}</span>{m.organisation && <><br /><span className="muted">{m.organisation}</span></>}</td><td>{m.subject}</td><td>{m.message}</td></tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="muted">No messages yet.</td></tr>}
          </tbody>
        </table>
      )}
      {tab === 'subscribers' && (
        <table className="table">
          <thead><tr><th>Email</th><th>Subscribed</th></tr></thead>
          <tbody>{rows.map((s) => <tr key={s.id}><td>{s.email}</td><td>{s.created_at}</td></tr>)}{!rows.length && <tr><td colSpan={2} className="muted">No subscribers yet.</td></tr>}</tbody>
        </table>
      )}
      {tab === 'users' && (
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Type</th><th>Role</th><th>Joined</th></tr></thead>
          <tbody>{rows.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.account_type}</td><td>{u.role}</td><td>{u.created_at}</td></tr>)}</tbody>
        </table>
      )}
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  );
}
