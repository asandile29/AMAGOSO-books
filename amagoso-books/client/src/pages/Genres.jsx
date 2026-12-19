import { Link } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';

const COLORS = ['#7A4A1E', '#2F5D50', '#8B2E3C', '#1F4E79', '#C8552B', '#5B4B8A', '#0F6E56'];
const BLURBS = {
  Literature: 'Novels, short stories and poetry from South Africa and the world.',
  'Economics & Business': 'Money, markets and small business, in plain language.',
  Biography: 'Lives that shaped our communities.',
  "Children's Books": 'Folktales and first readers in every language.',
  'Life Skills': 'Growing up, growing wiser.',
  'History & Heritage': 'Where we come from, and why it matters.',
  'Educational Resources': 'Readers, handbooks and lesson plans for the classroom.',
};

export default function Genres() {
  const { data } = useFetch('/books/meta');
  return (
    <div className="container">
      <div className="page-head">
        <h1>Genres</h1>
        <p>Browse the catalogue by category. Every genre includes titles across our seven languages.</p>
      </div>
      <div className="tiles">
        {(data?.categories ?? []).map((c, i) => (
          <Link key={c.value} to={`/catalog?category=${encodeURIComponent(c.value)}`} className="tile" style={{ background: COLORS[i % COLORS.length] }}>
            <div>
              <h3>{c.value}</h3>
              <div style={{ fontSize: 14, opacity: 0.9, marginTop: 6 }}>{BLURBS[c.value]}</div>
            </div>
            <div className="n">{c.count} title{c.count === 1 ? '' : 's'}</div>
            <div className="glyph">{c.value[0]}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
