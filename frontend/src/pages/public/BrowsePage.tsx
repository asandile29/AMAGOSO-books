import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal } from 'lucide-react'
import { catalogueApi } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { BookGrid } from '@/components/books'
import { AsyncView, EmptyState, Pagination, Select } from '@/components/ui'

export default function BrowsePage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const languageId = params.get('language') ?? ''
  const genreId = params.get('genre') ?? ''
  const collectionId = params.get('collection') ?? ''
  const featured = params.get('featured') === '1'
  const sort = (params.get('sort') ?? '') as '' | 'title' | 'year' | 'price'
  const page = Number(params.get('page') ?? '1') || 1
  const [draft, setDraft] = useState(q)
  useEffect(() => setDraft(q), [q])

  const languages = useAsync(() => catalogueApi.languages(), [])
  const genres = useAsync(() => catalogueApi.genres(), [])
  const books = useAsync(
    () => catalogueApi.books({ search: q, languageId, genreId, collectionId, featured: featured || undefined, sort, page, pageSize: 24 }),
    [q, languageId, genreId, collectionId, featured, sort, page],
  )

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const hasFilters = Boolean(q || languageId || genreId || collectionId || featured)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-3xl text-brown-dark">Browse the catalogue</h1>
      <p className="text-charcoal-500 mt-1 mb-6">African literature across South Africa's languages.</p>

      <div className="rounded-2xl border border-brown-border/60 bg-brown-warm p-4 mb-8 grid gap-3 md:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr]">
        <form role="search" onSubmit={(e) => { e.preventDefault(); update({ q: draft.trim() || null }) }} className="flex rounded-lg border border-brown-border bg-white overflow-hidden">
          <label htmlFor="browse-search" className="sr-only">Search</label>
          <input id="browse-search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Title, author, ISBN…" className="flex-1 px-3 py-2.5 text-sm focus:outline-none" />
          <button type="submit" className="px-3 text-brown-dark" aria-label="Search"><Search size={18} /></button>
        </form>
        <Select aria-label="Language" value={languageId} onChange={(e) => update({ language: e.target.value || null })}>
          <option value="">All languages</option>
          {languages.data?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </Select>
        <Select aria-label="Genre" value={genreId} onChange={(e) => update({ genre: e.target.value || null })}>
          <option value="">All genres</option>
          {genres.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </Select>
        <Select aria-label="Sort by" value={sort} onChange={(e) => update({ sort: e.target.value || null })}>
          <option value="">Newest first</option>
          <option value="title">Title A–Z</option>
          <option value="year">Publication year</option>
          <option value="price">Price</option>
        </Select>
      </div>

      {hasFilters && (
        <div className="flex items-center gap-3 mb-5 text-sm text-charcoal-500">
          <SlidersHorizontal size={15} />
          <span>{books.data ? `${books.data.totalCount} result${books.data.totalCount === 1 ? '' : 's'}` : 'Searching…'}</span>
          <button className="text-brown-rich underline" onClick={() => setParams(new URLSearchParams())}>Clear filters</button>
        </div>
      )}

      <AsyncView state={books} isEmpty={(d) => d.items.length === 0}
        empty={<EmptyState title={hasFilters ? 'No books match your search' : 'No books published yet'} message={hasFilters ? 'Try a different word, language or genre.' : 'Our team is preparing the catalogue.'} />}>
        {(d) => (
          <>
            <BookGrid books={d.items} />
            <Pagination page={d.page} totalPages={d.totalPages} onChange={(p) => { update({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
          </>
        )}
      </AsyncView>
    </div>
  )
}
