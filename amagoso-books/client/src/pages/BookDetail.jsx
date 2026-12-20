import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import BookCover from '../components/BookCover.jsx';
import BookCard from '../components/BookCard.jsx';
import Stars from '../components/Stars.jsx';
import Toast from '../components/Toast.jsx';

export default function BookDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, r] = await Promise.all([api(`/books/${slug}`), api(`/books/${slug}/reviews`)]);
      setState({ loading: false, data: d, error: null });
      setReviews(r.reviews);
      setRating(d.userReview?.rating || 0);
      setComment(d.userReview?.comment || '');
    } catch (error) {
      setState({ loading: false, data: null, error });
    }
  }, [slug]);

  useEffect(() => { setState((s) => ({ ...s, loading: true })); load(); }, [load]);

  if (state.loading) return <div className="page-loading">Loading book…</div>;
  if (state.error) return <div className="empty">{state.error.message} <br /><Link to="/catalog" className="btn btn-dark btn-sm" style={{ marginTop: 16 }}>Back to catalogue</Link></div>;

  const { book, breakdown, related, inLibrary } = state.data;
  const requireUser = () => {
    if (user) return true;
    navigate('/signin', { state: { from: `/books/${slug}` } });
    return false;
  };

  async function toggleLibrary() {
    if (!requireUser()) return;
    setBusy(true);
    try {
      if (inLibrary) {
        await api(`/library/${book.id}`, { method: 'DELETE' });
        setToast('Removed from your library');
      } else {
        await api(`/library/${book.id}`, { method: 'POST' });
        setToast('Added to your library');
      }
      await load();
    } catch (e) { setToast(e.message); } finally { setBusy(false); }
  }

  async function submitReview(e) {
    e.preventDefault();
    if (!requireUser()) return;
    if (!rating) { setToast('Pick a star rating first'); return; }
    setBusy(true);
    try {
      await api(`/books/${slug}/reviews`, { method: 'PUT', body: { rating, comment } });
      setToast('Thanks for your review!');
      await load();
    } catch (err) { setToast(err.message); } finally { setBusy(false); }
  }

  const details = [
    ['Book Title', book.title],
    ['Author', book.author],
    ['ISBN', book.isbn ? `${book.isbn} (ISBN13: ${book.isbn})` : '—'],
    ['Edition Language', book.language],
    ['Book Format', book.format],
    ['Date Published', book.published_date || '—'],
    ['Publisher', book.publisher],
  ];

  return (
    <>
      <div className="container detail">
        <div>
          <div className="your-review">Your review</div>
          <div className="review-row">
            <Stars value={rating} size="lg" interactive onChange={(n) => { if (requireUser()) setRating(n); }} />
            <span className="review-count">{book.review_count} Reviews</span>
          </div>
          <h1>{book.title}</h1>
          <p className="desc">{book.description}</p>

          <h3>Details</h3>
          <div className="details-table">
            <div className="labels">{details.map(([k]) => <span key={k}>{k}</span>)}</div>
            <div className="values">{details.map(([k, v]) => <span key={k}>{v}</span>)}</div>
          </div>
        </div>

        <aside className="detail-side">
          <BookCover book={book} />
          <div className="detail-actions">
            <Link to={`/read/${book.slug}`} className="btn btn-dark" onClick={(e) => { if (!user) { e.preventDefault(); requireUser(); } }}>
              {inLibrary?.current_chapter ? 'Continue' : 'Read'}
            </Link>
            <button className={`heart-btn${inLibrary ? ' on' : ''}`} onClick={toggleLibrary} disabled={busy} aria-pressed={!!inLibrary}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" /></svg>
              <span>{inLibrary ? <>In your<br />library</> : <>Add to<br />library</>}</span>
            </button>
          </div>
          <div className="muted sans" style={{ fontSize: 11, marginTop: 14 }}>{book.chapter_count} chapters · {book.pages} pages</div>
        </aside>
      </div>

      <div className="container reviews-split">
        <div>
          <h3>Customer Reviews</h3>
          <div className="rating-summary">
            <div>
              <div className="rating-big">{Number(book.avg_rating).toFixed(1)} <small>out of 5</small></div>
              <Stars value={Number(book.avg_rating)} />
            </div>
            <div className="bars">
              {breakdown.map((b) => (
                <div className="bar-row" key={b.stars}>
                  <span className="star-lbl">★ {b.stars}</span>
                  <div className="bar"><i style={{ width: `${b.percent}%` }} /></div>
                  <span>{b.percent}%</span>
                </div>
              ))}
            </div>
          </div>

          <form className="review-form" onSubmit={submitReview}>
            <div className="sans" style={{ fontSize: 13, fontWeight: 600 }}>{state.data.userReview ? 'Update your review' : 'Write a review'}</div>
            <Stars value={rating} interactive onChange={(n) => { if (requireUser()) setRating(n); }} />
            <textarea placeholder={user ? 'What did you think?' : 'Sign in to leave a review'} value={comment} onChange={(e) => setComment(e.target.value)} disabled={!user} />
            <div>
              <button className="btn btn-dark btn-sm" disabled={busy}>{user ? 'Submit review' : 'Sign in to review'}</button>
            </div>
          </form>

          {reviews.length > 0 && (
            <div className="review-list">
              {reviews.map((r) => (
                <div className="review-item" key={r.id}>
                  <header>
                    <span><b>{r.user_name}</b> · <Stars value={r.rating} size="sm" /></span>
                    <span className="muted">{new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleDateString()}</span>
                  </header>
                  {r.comment && <p>{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="author-box">
          {book.author_photo ? <img src={book.author_photo} alt={book.author} /> : <BookCover book={book} />}
          <div>
            <h4>ABOUT THE AUTHOR</h4>
            <p>{book.author_bio || `${book.author} is the author of ${book.title}.`}</p>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="container also-like" style={{ paddingBottom: 70 }}>
          <h2>You May Also Like</h2>
          <div className="book-grid five">
            {related.map((b) => <BookCard key={b.id} book={b} center />)}
          </div>
        </section>
      )}
      <Toast message={toast} onDone={() => setToast('')} />
    </>
  );
}
