/** Renders the uploaded cover, or a generated one for titles without artwork. */
export default function BookCover({ book, className = '' }) {
  return (
    <div className={`cover-wrap ${className}`.trim()}>
      {book.cover ? (
        <img src={book.cover} alt={`${book.title} cover`} loading="lazy" />
      ) : (
        <div className="cover-gen" style={{ background: `linear-gradient(160deg, ${book.cover_color || '#7A4A1E'}, #1f1f1f)` }}>
          <div className="cg-brand">Amagoso Books</div>
          <div className="cg-title">{book.title}</div>
          <div className="cg-author">{book.author}</div>
        </div>
      )}
    </div>
  );
}
