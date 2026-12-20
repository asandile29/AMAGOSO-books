import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';

export default function Reader() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [index, setIndex] = useState(0);
  const saveTimer = useRef(null);

  useEffect(() => {
    api(`/books/${slug}/chapters`)
      .then((d) => {
        setData(d);
        // progress is the number of chapters completed; resume on the next one.
        setIndex(Math.min(d.progress, Math.max(d.chapters.length - 1, 0)));
      })
      .catch(setError);
  }, [slug]);

  // Persist progress (debounced) whenever the reader moves.
  useEffect(() => {
    if (!data) return undefined;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api(`/library/${data.book.id}/progress`, { method: 'PATCH', body: { chapter: index } }).catch(() => {});
    }, 500);
    return () => clearTimeout(saveTimer.current);
  }, [index, data]);

  useEffect(() => {
    const onKey = (e) => {
      if (!data) return;
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, data.chapters.length - 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [index]);

  if (error) return <div className="empty">{error.message}</div>;
  if (!data) return <div className="page-loading">Opening book…</div>;

  const { book, chapters } = data;
  const chapter = chapters[index];
  const total = chapters.length;
  const isLast = index === total - 1;

  async function finish() {
    await api(`/library/${book.id}/progress`, { method: 'PATCH', body: { chapter: total } }).catch(() => {});
    navigate('/library');
  }

  return (
    <div className="container reader">
      <aside className="reader-thumbs" aria-label="Pages">
        {chapters.map((c, i) => (
          <button key={c.number} className={`thumb${i === index ? ' active' : ''}`} onClick={() => setIndex(i)} aria-current={i === index}>
            <div className="t-title">{c.title}</div>
            {c.content.split('\n').filter(Boolean).slice(0, 3).map((p, k) => (
              <div key={k} style={{ display: 'grid', gap: 3, marginTop: 4 }}>
                {Array.from({ length: Math.min(6, Math.ceil(p.length / 60)) }).map((_, j) => (
                  <div className="t-line" key={j} style={{ width: j === Math.min(6, Math.ceil(p.length / 60)) - 1 ? '60%' : '100%' }} />
                ))}
              </div>
            ))}
            <span className="t-num">{i + 1}</span>
          </button>
        ))}
      </aside>

      <article className="reader-body">
        <div className="reader-top">
          <h1>{book.title}</h1>
          <Link to={`/books/${book.slug}`} className="btn btn-outline btn-sm">Exit</Link>
        </div>
        <div className="muted sans" style={{ fontSize: 12, marginBottom: 20 }}>{chapter.title} · by {book.author}</div>
        <div className="reader-text">
          {chapter.content.split('\n').filter((p) => p.trim()).map((p, i) => <p key={i}>{p}</p>)}
        </div>
        <div className="reader-page-label">Page {index + 1}/{total}</div>
        <div className="reader-nav">
          <button className="btn btn-outline btn-sm" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>‹ Previous</button>
          <span className="sans muted" style={{ fontSize: 12 }}>Use ← → keys to turn pages</span>
          {isLast ? (
            <button className="btn btn-dark btn-sm" onClick={finish}>Finish book</button>
          ) : (
            <button className="btn btn-dark btn-sm" onClick={() => setIndex((i) => i + 1)}>Next ›</button>
          )}
        </div>
        {isLast && (
          <div className="reader-finished">
            You’ve reached the end of this edition. <Link to={`/books/${book.slug}`} style={{ textDecoration: 'underline' }}>Leave a review</Link> or head back to <Link to="/library" style={{ textDecoration: 'underline' }}>My Library</Link>.
          </div>
        )}
      </article>
    </div>
  );
}
