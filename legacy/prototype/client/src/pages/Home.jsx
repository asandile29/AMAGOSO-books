import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';
import BookCard from '../components/BookCard.jsx';

function Carousel({ books }) {
  const perPage = 4;
  const pages = Math.max(Math.ceil(books.length / perPage), 1);
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (pages < 2) return undefined;
    const t = setInterval(() => setPage((p) => (p + 1) % pages), 6000);
    return () => clearInterval(t);
  }, [pages]);
  const slice = books.slice(page * perPage, page * perPage + perPage);
  return (
    <div className="carousel">
      <div className="carousel-track">
        {slice.map((b) => <BookCard key={b.id} book={b} />)}
      </div>
      <div className="dots" role="tablist">
        {Array.from({ length: Math.max(pages, 3) }).map((_, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={i === page}
            aria-label={`Show set ${i + 1}`}
            className={i === page ? 'active' : ''}
            onClick={() => setPage(i % pages)}
          />
        ))}
      </div>
    </div>
  );
}

function Picks({ title, blurb, books, pick }) {
  return (
    <div className="picks">
      <h3>{title}</h3>
      <p className="blurb">{blurb}</p>
      <div className="book-grid five">
        {books.map((b) => <BookCard key={b.id} book={b} center />)}
      </div>
      <div style={{ textAlign: 'center', marginTop: 34 }}>
        <Link to={`/catalog?pick=${pick}`} className="btn btn-outline btn-sm">See all picks</Link>
      </div>
    </div>
  );
}

export default function Home() {
  const { data, loading } = useFetch('/books/featured');
  const bestsellers = data?.bestsellers ?? [];
  const newest = data?.newest ?? [];

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">Discover Your Next Favorite Book</div>
          <h1>Uncover New Books, Explore Endless Literary Adventures.</h1>
          <p>From timeless novels to the latest thrillers, find books you'll love to read and share.</p>
          <div>
            <Link to="/register" className="btn btn-peach btn-lg">Join Our Community</Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <img className="shelf" src="/images/hero-shelf.jpg" alt="" />
          <img className="hand" src="/images/hero-hand-books.png" alt="" />
        </div>
      </section>

      <section className="section band">
        <div className="container">
          <h2 className="section-title">Best Sellers Loved by Thousands of Readers</h2>
          <p className="section-sub">Browse our most popular picks — from timeless classics to trending new releases that readers can't put down.</p>
          {loading ? (
            <div className="carousel-track">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ aspectRatio: '2/3' }} />)}</div>
          ) : (
            <Carousel books={[...bestsellers, ...newest.filter((n) => !bestsellers.some((b) => b.id === n.id))].slice(0, 12)} />
          )}
        </div>
      </section>

      <section className="section who">
        <div className="container">
          <h2 className="section-title" style={{ fontSize: 32, marginBottom: 36 }}>Who We Are</h2>
          <p>Welcome to Amagoso Books, your digital home for South African Indigenous literature and the stories that connect us to our roots. We’re passionate about celebrating our heritage, preserving our languages, and making meaningful stories accessible to readers everywhere.</p>
          <p>Whether you’re an individual reader, a school, or a library, we’re here to make discovering and enjoying books easier. Through technology and a shared love for literature, we bring our stories closer to today’s readers and future generations.<br />Amagoso Books — Stories Rooted in Us.</p>

          <div className="quote">
            <div className="rule" /><div className="mark">“</div><div className="rule" />
          </div>
          <div className="quote-body">
            “There is no friend as loyal as a book.”
            <cite>-Ernest Hemingway</cite>
          </div>
          <div className="quote">
            <div className="rule" /><div className="mark" style={{ lineHeight: 1 }}>”</div><div className="rule" />
          </div>

          <div className="about-split">
            <img src="/images/bookshop.jpg" alt="A reader leafing through books on a table" />
            <div>
              <h2>Amagoso Books</h2>
              <p>At Amagoso Books, we believe that stories have the power to bring people together, preserve our heritage, and inspire generations. Through our digital library, we celebrate South African Indigenous literature and create opportunities for readers to explore the richness of our languages, cultures, and traditions.</p>
              <p>Our mission extends beyond providing access to books. We aim to nurture a love for reading, encourage lifelong learning, and strengthen connections between communities and their cultural roots.</p>
              <p>Inspired by the enduring power of storytelling, Amagoso Books is committed to making literature more accessible and keeping our stories alive for generations to come.<br />Amagoso Books — Stories Rooted in Us.</p>
              <Link to="/about" className="btn btn-peach" style={{ marginTop: 20, textTransform: 'uppercase', fontSize: 12 }}>Learn more</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 20 }}>
        <div className="container">
          <h2 className="section-title" style={{ fontSize: 32 }}>What We Recommend</h2>
          {data && (
            <>
              <Picks
                title="Jane's Picks"
                pick="jane"
                blurb="For the lover of thought-provoking fiction and timeless classics. Jane's picks are sure to challenge your mind and stir your emotions."
                books={data.janesPicks}
              />
              <Picks
                title="Sarah's Picks"
                pick="sarah"
                blurb="For the adventure-seeker and mystery enthusiast. Sarah's selections will keep you on the edge of your seat with thrilling plots and unexpected twists."
                books={data.sarahsPicks}
              />
            </>
          )}
        </div>
      </section>
    </>
  );
}
