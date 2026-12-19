import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { adminApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { toast } from '@/store/toast'
import type { Collection, Lookup } from '@/lib/types'
import { AsyncView, Badge, Button, Checkbox, EmptyState, Field, FormError, Input, Modal, PageHeader, Table, Td, Textarea } from '@/components/ui'

type LookupKind = 'language' | 'genre'

function LookupEditor({ kind, open, item, onClose, onSaved }: { kind: LookupKind; open: boolean; item: Lookup | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', code: '', description: '', isActive: true })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (open) { setForm({ name: item?.name ?? '', code: item?.code ?? '', description: item?.description ?? '', isActive: item?.isActive ?? true }); setError(null) }
  }, [open, item])

  const save = async () => {
    setBusy(true)
    setError(null)
    const body = { name: form.name.trim(), code: form.code.trim() || null, description: form.description.trim() || null, isActive: form.isActive }
    try {
      if (kind === 'language') await adminApi.saveLanguage(item?.id ?? null, body)
      else await adminApi.saveGenre(item?.id ?? null, body)
      toast.success(`${kind === 'language' ? 'Language' : 'Genre'} saved.`)
      onSaved()
      onClose()
    } catch (e) {
      setError(toApiError(e).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`${item ? 'Edit' : 'Add'} ${kind}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!form.name.trim()} onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Name">{(id) => <Input id={id} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
        <Field label="Code" hint={kind === 'language' ? 'e.g. zu, xh, af' : 'Optional short code'}>{(id) => <Input id={id} maxLength={10} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />}</Field>
        <Field label="Description">{(id) => <Textarea id={id} rows={3} maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
        <Checkbox label="Active (shown to readers)" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
        <FormError message={error} />
      </div>
    </Modal>
  )
}

function LookupPage({ kind }: { kind: LookupKind }) {
  const state = useAsync(() => (kind === 'language' ? adminApi.languages() : adminApi.genres()), [kind])
  const [editing, setEditing] = useState<Lookup | null>(null)
  const [open, setOpen] = useState(false)
  const title = kind === 'language' ? 'Languages' : 'Genres'
  return (
    <div>
      <PageHeader title={title} subtitle="Inactive entries stay on existing books but are hidden from catalogue filters."
        actions={<Button onClick={() => { setEditing(null); setOpen(true) }}><Plus size={16} /> Add {kind}</Button>} />
      <AsyncView state={state} empty={<EmptyState title={`No ${title.toLowerCase()} yet`} action={<Button onClick={() => { setEditing(null); setOpen(true) }}>Add {kind}</Button>} />}>
        {(d) => (
          <Table head={['Name', 'Code', 'Books', 'Status', '']}>
            {d.map((l) => (
              <tr key={l.id}>
                <Td className="font-medium text-brown-dark">{l.name}</Td>
                <Td>{l.code ?? '—'}</Td>
                <Td>{l.bookCount}</Td>
                <Td><Badge value={l.isActive ? 'active' : 'inactive'} /></Td>
                <Td className="text-right"><Button size="sm" variant="ghost" onClick={() => { setEditing(l); setOpen(true) }}>Edit</Button></Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>
      <LookupEditor kind={kind} open={open} item={editing} onClose={() => setOpen(false)} onSaved={state.reload} />
    </div>
  )
}

export const LanguagesAdminPage = () => <LookupPage kind="language" />
export const GenresAdminPage = () => <LookupPage kind="genre" />

export function CollectionsAdminPage() {
  const state = useAsync(() => adminApi.collections(), [])
  const books = useAsync(() => adminApi.books({ status: 'published', pageSize: 200 }), [])
  const [editing, setEditing] = useState<Collection | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', isFeatured: false, isActive: true, bookIds: [] as string[] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState('')

  const openEditor = async (c: Collection | null) => {
    setEditing(c)
    setError(null)
    setFilter('')
    setForm({ name: c?.name ?? '', description: c?.description ?? '', isFeatured: c?.isFeatured ?? false, isActive: c?.isActive ?? true, bookIds: [] })
    setOpen(true)
    if (c) {
      try { const ids = await adminApi.collectionBooks(c.id); setForm((f) => ({ ...f, bookIds: ids })) } catch (e) { setError(toApiError(e).message) }
    }
  }

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await adminApi.saveCollection(editing?.id ?? null, { name: form.name.trim(), description: form.description.trim() || null, isFeatured: form.isFeatured, isActive: form.isActive, bookIds: form.bookIds })
      toast.success('Collection saved.')
      state.reload()
      setOpen(false)
    } catch (e) {
      setError(toApiError(e).message)
    } finally {
      setBusy(false)
    }
  }

  const visibleBooks = (books.data?.items ?? []).filter((b) => !filter || b.title.toLowerCase().includes(filter.toLowerCase()))

  return (
    <div>
      <PageHeader title="Collections" subtitle="Curated groups of books shown in the catalogue." actions={<Button onClick={() => openEditor(null)}><Plus size={16} /> New collection</Button>} />
      <AsyncView state={state} empty={<EmptyState title="No collections yet" action={<Button onClick={() => openEditor(null)}>Create a collection</Button>} />}>
        {(d) => (
          <Table head={['Name', 'Books', 'Featured', 'Status', '']}>
            {d.map((c) => (
              <tr key={c.id}>
                <Td className="font-medium text-brown-dark">{c.name}</Td>
                <Td>{c.bookCount}</Td>
                <Td>{c.isFeatured ? 'Yes' : '—'}</Td>
                <Td><Badge value={c.isActive ? 'active' : 'inactive'} /></Td>
                <Td className="text-right"><Button size="sm" variant="ghost" onClick={() => openEditor(c)}>Edit</Button></Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>
      <Modal wide open={open} onClose={() => setOpen(false)} title={editing ? 'Edit collection' : 'New collection'}
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} disabled={!form.name.trim()} onClick={save}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Name">{(id) => <Input id={id} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
          <Field label="Description">{(id) => <Textarea id={id} rows={2} maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
          <div className="flex gap-5">
            <Checkbox label="Featured" checked={form.isFeatured} onChange={(v) => setForm({ ...form, isFeatured: v })} />
            <Checkbox label="Active" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
          </div>
          <div>
            <p className="text-sm font-medium text-charcoal-700 mb-2">Books ({form.bookIds.length} selected)</p>
            <Input placeholder="Filter published books" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter books" />
            <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-brown-border/60 p-3 space-y-2">
              {visibleBooks.length === 0 ? <p className="text-sm text-charcoal-400">No published books.</p> : visibleBooks.map((b) => (
                <div key={b.id}><Checkbox label={b.title} checked={form.bookIds.includes(b.id)} onChange={(v) => setForm({ ...form, bookIds: v ? [...form.bookIds, b.id] : form.bookIds.filter((x) => x !== b.id) })} /></div>
              ))}
            </div>
          </div>
          <FormError message={error} />
        </div>
      </Modal>
    </div>
  )
}
