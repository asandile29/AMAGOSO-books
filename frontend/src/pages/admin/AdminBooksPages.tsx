import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BookOpen, FileUp, ImageUp, Plus, Search } from 'lucide-react'
import { adminApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { date, money } from '@/lib/format'
import { can } from '@/lib/roles'
import { useAuth } from '@/store/auth'
import { toast } from '@/store/toast'
import type { AdminBook, BookForm } from '@/lib/types'
import { BookCover } from '@/components/books'
import {
  AsyncView, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, ErrorState, Field, FormError, Input, PageHeader, Pagination, Select,
  SkeletonRows, Table, Td, Textarea,
} from '@/components/ui'

export function AdminBooksPage() {
  const { me } = useAuth()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const books = useAsync(() => adminApi.books({ search: query, status, page, pageSize: 25 }), [query, status, page])
  const canManage = can(me, 'books.manage')

  return (
    <div>
      <PageHeader title="Books" subtitle="Create, upload, publish and archive titles."
        actions={canManage ? <Link to="/dashboard/admin/books/new" className="btn-primary text-sm inline-flex items-center gap-2"><Plus size={16} /> New book</Link> : undefined} />
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()) }} className="flex flex-1 rounded-lg border border-brown-border bg-white overflow-hidden" role="search">
          <label htmlFor="book-search" className="sr-only">Search books</label>
          <input id="book-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Title, author or ISBN" className="flex-1 px-3 py-2 text-sm focus:outline-none" />
          <button className="px-3 text-brown-dark" aria-label="Search"><Search size={17} /></button>
        </form>
        <Select aria-label="Status" className="sm:w-48" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }}>
          <option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
        </Select>
      </div>
      <AsyncView state={books} isEmpty={(d) => d.items.length === 0}
        empty={<EmptyState title={query || status ? 'No books match' : 'No books yet'} icon={<BookOpen size={32} />} action={canManage && !query && !status ? <Link to="/dashboard/admin/books/new" className="btn-primary text-sm">Add the first book</Link> : undefined} />}>
        {(d) => (
          <>
            <Table head={['', 'Title', 'Language', 'Price', 'File', 'Status', 'Updated', '']}>
              {d.items.map((b) => (
                <tr key={b.id}>
                  <Td><div className="w-10 overflow-hidden rounded border border-brown-border/60"><BookCover title={b.title} coverUrl={b.coverUrl} /></div></Td>
                  <Td><p className="font-medium text-brown-dark">{b.title}</p><p className="text-xs text-charcoal-500">{b.authorName ?? '—'}</p></Td>
                  <Td>{b.language ?? '—'}</Td>
                  <Td>{b.price ? money(b.price, b.currency) : <span className="text-charcoal-400">Library only</span>}</Td>
                  <Td>{b.hasFile ? <Badge value="active" label="Uploaded" /> : <Badge value="pending" label="Missing" />}</Td>
                  <Td><Badge value={b.status} /></Td>
                  <Td>{date(b.updatedAt)}</Td>
                  <Td className="text-right"><Link to={`/dashboard/admin/books/${b.id}`} className="text-brown-rich text-sm">Open</Link></Td>
                </tr>
              ))}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
    </div>
  )
}

const emptyForm: BookForm = { title: '', authorName: '', description: '', isbn: '', publisher: '', publicationYear: null, languageId: null, genreId: null, price: null, isFeatured: false, isNew: false, isPopular: false, collectionIds: [] }

function toForm(b: AdminBook): BookForm {
  return {
    title: b.title, authorName: b.authorName ?? '', description: b.description ?? '', isbn: b.isbn ?? '', publisher: b.publisher ?? '',
    publicationYear: b.publicationYear ?? null, languageId: b.languageId ?? null, genreId: b.genreId ?? null, price: b.price ?? null,
    isFeatured: b.isFeatured, isNew: b.isNew, isPopular: b.isPopular, collectionIds: b.collectionIds,
  }
}

export function AdminBookEditorPage() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const navigate = useNavigate()
  const { me } = useAuth()
  const canManage = can(me, 'books.manage')
  const canPublish = can(me, 'books.publish')

  const book = useAsync(() => (isNew ? Promise.resolve(null) : adminApi.book(id!)), [id])
  const languages = useAsync(() => adminApi.languages(), [])
  const genres = useAsync(() => adminApi.genres(), [])
  const collections = useAsync(() => adminApi.collections(), [])

  const [form, setForm] = useState<BookForm>(emptyForm)
  const [current, setCurrent] = useState<AdminBook | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState<'file' | 'cover' | null>(null)
  const [statusChange, setStatusChange] = useState<AdminBook['status'] | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const coverInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (book.data) { setCurrent(book.data); setForm(toForm(book.data)) }
  }, [book.data])

  const set = <K extends keyof BookForm>(k: K, v: BookForm[K]) => setForm((f) => ({ ...f, [k]: v }))

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const body: BookForm = {
      ...form,
      authorName: form.authorName?.trim() || null, description: form.description?.trim() || null, isbn: form.isbn?.trim() || null,
      publisher: form.publisher?.trim() || null, price: form.price && form.price > 0 ? form.price : null,
    }
    try {
      if (isNew) {
        const created = await adminApi.createBook(body)
        toast.success('Draft created. Upload the cover and book file next.')
        navigate(`/dashboard/admin/books/${created.id}`, { replace: true })
      } else {
        const updated = await adminApi.updateBook(id!, body)
        setCurrent(updated)
        toast.success('Book saved.')
      }
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const upload = async (kind: 'file' | 'cover', file: File | undefined) => {
    if (!file || !current) return
    setUploading(kind)
    try {
      const updated = kind === 'file' ? await adminApi.uploadBookFile(current.id, file) : await adminApi.uploadCover(current.id, file)
      setCurrent(updated)
      toast.success(kind === 'file' ? 'Book file uploaded to private storage.' : 'Cover uploaded.')
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setUploading(null)
      if (fileInput.current) fileInput.current.value = ''
      if (coverInput.current) coverInput.current.value = ''
    }
  }

  if (!isNew && book.loading && !book.data) return <SkeletonRows rows={8} />
  if (book.error) return <ErrorState error={book.error} onRetry={book.reload} />

  const missing = current ? [
    !current.authorName && 'author', !current.description && 'description', !current.languageId && 'language', !current.genreId && 'genre',
    !current.coverUrl && 'cover', !current.hasFile && 'book file',
  ].filter(Boolean) as string[] : []

  return (
    <div>
      <PageHeader title={isNew ? 'New book' : current?.title ?? 'Book'} subtitle={isNew ? 'Books start as drafts. Readers only see published books.' : undefined}
        actions={current && (
          <div className="flex items-center gap-2">
            <Badge value={current.status} />
            {canPublish && current.status !== 'published' && <Button size="sm" onClick={() => setStatusChange('published')} disabled={missing.length > 0} title={missing.length ? `Missing: ${missing.join(', ')}` : undefined}>Publish</Button>}
            {canPublish && current.status === 'published' && <Button size="sm" variant="secondary" onClick={() => setStatusChange('archived')}>Archive</Button>}
            {canPublish && current.status === 'archived' && <Button size="sm" variant="ghost" onClick={() => setStatusChange('draft')}>Move to draft</Button>}
          </div>
        )} />

      {current && missing.length > 0 && current.status !== 'published' && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Before publishing, add: {missing.join(', ')}.</div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card>
          <form onSubmit={save} className="space-y-4">
            <fieldset disabled={!canManage} className="space-y-4">
              <Field label="Title">{(fid) => <Input id={fid} required maxLength={250} value={form.title} onChange={(e) => set('title', e.target.value)} />}</Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Author">{(fid) => <Input id={fid} maxLength={200} value={form.authorName ?? ''} onChange={(e) => set('authorName', e.target.value)} />}</Field>
                <Field label="Publisher">{(fid) => <Input id={fid} maxLength={200} value={form.publisher ?? ''} onChange={(e) => set('publisher', e.target.value)} />}</Field>
                <Field label="Language">{(fid) => (
                  <Select id={fid} value={form.languageId ?? ''} onChange={(e) => set('languageId', e.target.value || null)}>
                    <option value="">Select…</option>{languages.data?.map((l) => <option key={l.id} value={l.id}>{l.name}{l.isActive ? '' : ' (inactive)'}</option>)}
                  </Select>
                )}</Field>
                <Field label="Genre">{(fid) => (
                  <Select id={fid} value={form.genreId ?? ''} onChange={(e) => set('genreId', e.target.value || null)}>
                    <option value="">Select…</option>{genres.data?.map((g) => <option key={g.id} value={g.id}>{g.name}{g.isActive ? '' : ' (inactive)'}</option>)}
                  </Select>
                )}</Field>
                <Field label="ISBN">{(fid) => <Input id={fid} maxLength={20} value={form.isbn ?? ''} onChange={(e) => set('isbn', e.target.value)} />}</Field>
                <Field label="Publication year">{(fid) => <Input id={fid} type="number" min={1000} max={2100} value={form.publicationYear ?? ''} onChange={(e) => set('publicationYear', e.target.value ? Number(e.target.value) : null)} />}</Field>
                <Field label="Price (ZAR)" hint="Leave empty if the book is only available through library subscriptions.">{(fid) => <Input id={fid} type="number" min={0} step="0.01" value={form.price ?? ''} onChange={(e) => set('price', e.target.value ? Number(e.target.value) : null)} />}</Field>
              </div>
              <Field label="Description">{(fid) => <Textarea id={fid} rows={6} maxLength={5000} value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} />}</Field>
              <div className="flex flex-wrap gap-5">
                <Checkbox label="Featured" checked={form.isFeatured} onChange={(v) => set('isFeatured', v)} />
                <Checkbox label="New" checked={form.isNew} onChange={(v) => set('isNew', v)} />
                <Checkbox label="Popular" checked={form.isPopular} onChange={(v) => set('isPopular', v)} />
              </div>
              {(collections.data?.length ?? 0) > 0 && (
                <div>
                  <p className="text-sm font-medium text-charcoal-700 mb-2">Collections</p>
                  <div className="flex flex-wrap gap-4">
                    {collections.data!.map((c) => (
                      <Checkbox key={c.id} label={c.name} checked={form.collectionIds?.includes(c.id) ?? false}
                        onChange={(v) => set('collectionIds', v ? [...(form.collectionIds ?? []), c.id] : (form.collectionIds ?? []).filter((x) => x !== c.id))} />
                    ))}
                  </div>
                </div>
              )}
            </fieldset>
            <FormError message={error} />
            {canManage && <Button type="submit" loading={saving}>{isNew ? 'Create draft' : 'Save changes'}</Button>}
          </form>
        </Card>

        <div className="space-y-6">
          <Card title="Cover">
            <div className="w-40 mx-auto overflow-hidden rounded-lg border border-brown-border/60"><BookCover title={form.title || 'Untitled'} author={form.authorName} coverUrl={current?.coverUrl} /></div>
            {current ? (
              canManage && <>
                <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload('cover', e.target.files?.[0])} />
                <Button variant="secondary" size="sm" className="w-full mt-4" loading={uploading === 'cover'} onClick={() => coverInput.current?.click()}><ImageUp size={15} /> {current.coverUrl ? 'Replace cover' : 'Upload cover'}</Button>
                <p className="text-xs text-charcoal-400 mt-2 text-center">JPG, PNG or WebP · up to 5 MB</p>
              </>
            ) : <p className="text-xs text-charcoal-400 mt-3 text-center">Save the draft first to upload a cover.</p>}
          </Card>
          <Card title="Book file">
            <p className="text-sm text-charcoal-600">{current?.hasFile ? 'A PDF is stored in private storage. Readers receive short-lived links only after the access check.' : 'No file uploaded yet.'}</p>
            {current ? (
              canManage && <>
                <input ref={fileInput} type="file" accept="application/pdf" className="hidden" onChange={(e) => upload('file', e.target.files?.[0])} />
                <Button variant="secondary" size="sm" className="w-full mt-4" loading={uploading === 'file'} onClick={() => fileInput.current?.click()}><FileUp size={15} /> {current.hasFile ? 'Replace PDF' : 'Upload PDF'}</Button>
                <p className="text-xs text-charcoal-400 mt-2 text-center">PDF · up to 100 MB</p>
              </>
            ) : <p className="text-xs text-charcoal-400 mt-3">Save the draft first to upload the file.</p>}
            {current?.hasFile && <Link to={`/read/${current.id}`} className="block text-center text-sm text-brown-rich mt-3">Preview as staff</Link>}
          </Card>
          {current && <Card title="Details"><dl className="text-sm space-y-1.5 text-charcoal-600"><div>Created {date(current.createdAt)}</div><div>Updated {date(current.updatedAt)}</div>{current.publishedAt && <div>Published {date(current.publishedAt)}</div>}</dl></Card>}
        </div>
      </div>

      <ConfirmDialog open={!!statusChange} onClose={() => setStatusChange(null)}
        title={statusChange === 'published' ? 'Publish this book?' : statusChange === 'archived' ? 'Archive this book?' : 'Move back to draft?'}
        confirmLabel={statusChange === 'published' ? 'Publish' : statusChange === 'archived' ? 'Archive' : 'Move to draft'}
        danger={statusChange === 'archived'}
        message={statusChange === 'published'
          ? 'It becomes visible in the catalogue. Buyers and library members can read it.'
          : statusChange === 'archived'
            ? 'It is removed from the catalogue and nobody can open it — including people who bought it — until it is published again.'
            : 'It stays hidden from readers until published.'}
        onConfirm={async () => {
          try {
            const updated = await adminApi.setBookStatus(current!.id, statusChange!)
            setCurrent(updated)
            toast.success(`Book ${statusChange === 'published' ? 'published' : statusChange === 'archived' ? 'archived' : 'moved to draft'}.`)
          } catch (e) { throw toApiError(e) }
        }} />
    </div>
  )
}
