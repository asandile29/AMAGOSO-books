import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';
import { qs } from '../lib/api.js';
import BookCard from '../components/BookCard.jsx';
import Chevron from '../components/Chevron.jsx';

const SORT_LABELS = {
  newest: 'Newest',
  oldest: 'Oldest',
  title_asc: 'Title A–Z',
  title_desc: 'Title Z–A',
  rating: 'Top rated',
  popular: 'Most reviewed',
};

function FilterGroup({ title, options, selected, onToggle, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="filter-group">
      <button className={`filter-head${open ? '' : ' collapsed'}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>{title}</span>
        <Chevron />
      </button>
      {open && (
        <div className="filter-body">
          {options.map((o) => (
            <label key={o.value} className="check">
              <input type="checkbox" checked={selected.includes(o.value)} onChange={() => onToggle(o.value)} />
              <span>{o.value}</span>
              <span className="count">{o.count}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const getList = (k) => (params.get(k) ? params.get(k).split(',').filter(Boolean) : []);
  const categories = getList('category');
  const languages = getList('language');
  const publishers = getList('publisher');
  const search = params.get('search') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page')) || 1;
  const pick = params.get('pick') || '';
  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => { setSearchInput(search); }, [search]);
  // Debounce typing into the URL.
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== search) update({ search: searchInput, page: 1 });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => {
      const val = Array.isArray(v) ? v.join(',') : v;
      if (val === '' || val === null || val === undefined || (k === 'page' && Number(val) === 1)) next.delete(k);
      else next.set(k, String(val));
    });
    setParams(next, { replace: true });
  }
  const toggle = (key, list) => (value) =>
    update({ [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value], page: 1 });

  const { data: meta } = useFetch('/books/meta');
  const query = useMemo(
    () => qs({ category: categories, language: languages, publisher: publishers, search, sort, page, pick, limit: 24 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params.toString()],
  );
  const { data, loading, error } = useFetch(`/books${query}`);

  const activeChips = [
    ...categories.map((v) => ({ k: 'category', v, list: categories })),
    ...languages.map((v) => ({ k: 'language', v, list: languages })),
    ...publishers.map((v) => ({ k: 'publisher', v, list: publishers })),
  ];

  return (
    <div className="container catalog">
      <aside className="filters">
        <h2>Filter books</h2>
        {meta ? (
          <>
            <FilterGroup title="Categories" options={meta.categories} selected={categories} onToggle={toggle('category', categories)} />
            <FilterGroup title="Language" options={meta.languages} selected={languages} onToggle={toggle('language', languages)} />
            <FilterGroup title="Publisher" options={meta.publishers} selected={publishers} onToggle={toggle('publisher', publishers)} />
          </>
        ) : (
          <div className="skeleton" style={{ height: 400 }} />
        )}
      </aside>

      <section className="catalog-main">
        <h2>Our Catalogue</h2>
        <div className="search-bar">
          <input
            type="search"
            placeholder="Stories Rooted in African Heritage"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search the catalogue"
          />
          <label className="sort">
            Sort By
            <select value={sort} onChange={(e) => update({ sort: e.target.value, page: 1 })} aria-label="Sort by">
              {Object.entries(SORT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>

        <div className="result-meta">
          <span>{data ? `${data.total} book${data.total === 1 ? '' : 's'}` : 'Loading…'}{pick && ` · ${pick === 'jane' ? "Jane's" : "Sarah's"} Picks`}</span>
          {(activeChips.length > 0 || pick) && (
            <div className="chips">
              {activeChips.map((c) => (
                <button key={c.k + c.v} className="chip" onClick={() => toggle(c.k, c.list)(c.v)} aria-label={`Remove ${c.v}`}>{c.v} ✕</button>
              ))}
              {pick && <button className="chip" onClick={() => update({ pick: '' })}>Picks ✕</button>}
              <button className="chip" onClick={() => setParams({}, { replace: true })}>Clear all</button>
            </div>
          )}
        </div>

        {error && <div className="error-text">{error.message}</div>}
        {loading && !data ? (
          <div className="book-grid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton" style={{ aspectRatio: '2/3' }} />)}</div>
        ) : data?.books.length ? (
          <div className="book-grid">
            {data.books.map((b) => <BookCard key={b.id} book={b} showMeta />)}
          </div>
        ) : (
          <div className="empty">No books match these filters yet. Try clearing a filter or searching for another title.</div>
        )}

        {data && data.pages > 1 && (
          <nav className="pagination" aria-label="Pagination">
            <button disabled={page <= 1} onClick={() => update({ page: page - 1 })}>‹</button>
            {Array.from({ length: data.pages }).map((_, i) => (
              <button key={i} className={i + 1 === page ? 'active' : ''} onClick={() => update({ page: i + 1 })}>{i + 1}</button>
            ))}
            <button disabled={page >= data.pages} onClick={() => update({ page: page + 1 })}>›</button>
          </nav>
        )}
      </section>
    </div>
  );
}
