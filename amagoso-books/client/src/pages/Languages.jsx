import { Link } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';

const INFO = {
  isiZulu: { greeting: 'Sawubona', color: '#C8552B' },
  isiXhosa: { greeting: 'Molo', color: '#2F5D50' },
  Sesotho: { greeting: 'Dumela', color: '#1F4E79' },
  Afrikaans: { greeting: 'Hallo', color: '#5B4B8A' },
  English: { greeting: 'Hello', color: '#7A4A1E' },
  Setswana: { greeting: 'Dumela', color: '#8B2E3C' },
  isiNdebele: { greeting: 'Lotjhani', color: '#B8860B' },
};

export default function Languages() {
  const { data } = useFetch('/books/meta');
  return (
    <div className="container">
      <div className="page-head">
        <h1>Languages</h1>
        <p>Stories in the languages we speak at home. Choose a language to see every title we publish in it.</p>
      </div>
      <div className="tiles">
        {(data?.languages ?? []).map((l) => (
          <Link key={l.value} to={`/catalog?language=${encodeURIComponent(l.value)}`} className="tile" style={{ background: INFO[l.value]?.color || '#333' }}>
            <div>
              <div className="sans" style={{ fontSize: 12, opacity: 0.85, letterSpacing: '0.1em', textTransform: 'uppercase' }}>{INFO[l.value]?.greeting}</div>
              <h3>{l.value}</h3>
            </div>
            <div className="n">{l.count} title{l.count === 1 ? '' : 's'}</div>
            <div className="glyph">{INFO[l.value]?.greeting?.[0]}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
