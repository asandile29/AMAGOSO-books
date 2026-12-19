import { Link } from 'react-router-dom';
import BookCover from './BookCover.jsx';
import Stars from './Stars.jsx';

export default function BookCard({ book, center = false, showMeta = false }) {
  return (
    <Link to={`/books/${book.slug}`} className={`book-card${center ? ' center' : ''}`}>
      <BookCover book={book} />
      <div>
        <div className="title">{book.title}</div>
        {!center && <div className="author">{book.author}</div>}
        {showMeta && (
          <div className="meta">
            <Stars value={Number(book.avg_rating) || 0} size="sm" />
            <span>{book.review_count ? `(${book.review_count})` : 'No reviews yet'}</span>
            <span>· {book.language}</span>
          </div>
        )}
      </div>
    </Link>
  );
}
