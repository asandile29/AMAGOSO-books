import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Inbox, LifeBuoy, Lock, Plus } from 'lucide-react'
import { supportApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { dateTime, titleCase } from '@/lib/format'
import { canAny } from '@/lib/roles'
import { useAuth } from '@/store/auth'
import { toast } from '@/store/toast'
import type { Ticket, TicketCategory, TicketDetail, TicketStatus } from '@/lib/types'
import {
  AsyncView, Badge, Button, Card, Checkbox, DefinitionList, EmptyState, Field, FormError, Input, Modal, Notice, PageHeader, Pagination, SearchInput,
  Select, Table, Tabs, Td, Textarea,
} from '@/components/ui'

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  general: 'General question',
  library_account: 'Library account',
  subscription: 'Subscription',
  billing: 'Billing',
  billing_dispute: 'Billing dispute',
  book_content: 'Book content',
  reading: 'Reading a book',
  technical: 'Technical problem',
}
export const STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  WAITING_FOR_LIBRARY: 'Waiting for you',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
}
const TEAM_LABELS: Record<string, string> = { general: 'General', library_operations: 'Library operations', content: 'Content', technical: 'Technical', billing: 'Billing' }

const statusBadge = (s: TicketStatus) => <Badge value={s} label={STATUS_LABELS[s] ?? titleCase(s)} />

// ---------------------------------------------------------------- my tickets (every signed-in user)
export function MyTicketsPage() {
  const [page, setPage] = useState(1)
  const tickets = useAsync(() => supportApi.mine(page), [page])
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()
  return (
    <div>
      <PageHeader eyebrow="Help & support" title="Your support requests" subtitle="Ask Amagoso about your account, a book, payments or your library. We reply here and notify you."
        actions={<Button onClick={() => setCreating(true)}><Plus size={16} /> New request</Button>} />
      <AsyncView state={tickets} isEmpty={(d) => d.items.length === 0}
        empty={<EmptyState title="No requests yet" message="If something isn't working, open a request and our team will pick it up." icon={<LifeBuoy size={30} />} action={<Button onClick={() => setCreating(true)}>Open a request</Button>} />}>
        {(d) => (
          <>
            <Table head={['Request', 'Topic', 'Last update', 'Status']}>
              {d.items.map((t) => (
                <tr key={t.id}>
                  <Td><Link to={`/dashboard/support/${t.id}`} className="font-medium text-brown-dark hover:underline">{t.subject}</Link><span className="block font-mono text-xs text-charcoal-400">{t.ticketNumber}</span></Td>
                  <Td>{CATEGORY_LABELS[t.category as TicketCategory] ?? titleCase(t.category)}</Td>
                  <Td className="whitespace-nowrap">{dateTime(t.updatedAt)}</Td>
                  <Td>{statusBadge(t.status)}</Td>
                </tr>
              ))}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
      {creating && <NewTicketModal onClose={() => setCreating(false)} onCreated={(t) => navigate(`/dashboard/support/${t.id}`)} />}
    </div>
  )
}

function NewTicketModal({ onClose, onCreated }: { onClose: () => void; onCreated: (t: Ticket) => void }) {
  const [form, setForm] = useState({ subject: '', description: '', category: 'general' as TicketCategory })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true); setError(null)
    try { const t = await supportApi.create({ subject: form.subject.trim(), description: form.description.trim(), category: form.category }); toast.success(`Request ${t.ticketNumber} created.`); onCreated(t) } catch (err) { setError(toApiError(err).message) } finally { setBusy(false) }
  }
  const valid = form.subject.trim().length >= 3 && form.description.trim().length >= 10
  return (
    <Modal wide open onClose={onClose} title="New support request" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!valid} onClick={() => submit()}>Send request</Button></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Topic">{(id) => (
          <Select id={id} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as TicketCategory })}>
            {(Object.keys(CATEGORY_LABELS) as TicketCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </Select>
        )}</Field>
        <Field label="Subject">{(id) => <Input id={id} maxLength={160} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />}</Field>
        <Field label="What happened?" hint="Include the book title, invoice number or payment reference if it's relevant. Never share your password.">{(id) => <Textarea id={id} rows={6} maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
        <FormError message={error} />
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------- ticket thread (requester and agents)
export function TicketPage() {
  const { id = '' } = useParams()
  const { me } = useAuth()
  const state = useAsync(() => supportApi.ticket(id), [id])
  const [body, setBody] = useState('')
  const [internal, setInternal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isAgent = canAny(me, 'support.manage', 'support.content')

  const send = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const updated = await supportApi.reply(id, { body: body.trim(), isInternal: internal })
      state.setData(() => updated)
      setBody(''); setInternal(false)
      toast.success(internal ? 'Internal note added.' : 'Reply sent.')
    } catch (err) { setError(toApiError(err).message) } finally { setBusy(false) }
  }

  return (
    <AsyncView state={state}>
      {(d) => (
        <div>
          <p className="mb-3 text-sm"><Link to={d.canManage ? '/dashboard/support-desk' : '/dashboard/support'} className="text-gold-700 hover:text-brown-dark">← {d.canManage ? 'Support desk' : 'Your requests'}</Link></p>
          <PageHeader eyebrow={d.ticket.ticketNumber} title={d.ticket.subject} actions={statusBadge(d.ticket.status)} />
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-4">
              <article className="rounded-2xl border border-sand bg-white p-5 shadow-soft">
                <p className="text-xs text-charcoal-400 mb-2">{d.ticket.requesterName} · {dateTime(d.ticket.createdAt)}</p>
                <p className="text-sm text-charcoal-800 whitespace-pre-line">{d.description}</p>
              </article>
              {d.messages.map((m) => (
                <article key={m.id} className={`rounded-2xl border p-5 ${m.isInternal ? 'border-amber-200 bg-amber-50' : m.fromAmagoso ? 'border-copper-200 bg-copper-50/60 ml-0 sm:ml-8' : 'border-sand bg-white mr-0 sm:mr-8'}`}>
                  <p className="text-xs text-charcoal-500 mb-2 flex items-center gap-2">
                    {m.isInternal && <span className="inline-flex items-center gap-1 font-semibold text-amber-800"><Lock size={12} /> Internal note</span>}
                    <span className="font-semibold text-brown-dark">{m.authorName}</span>{m.fromAmagoso && !m.isInternal && <span>· Amagoso</span>}<span>· {dateTime(m.createdAt)}</span>
                  </p>
                  <p className="text-sm text-charcoal-800 whitespace-pre-line">{m.body}</p>
                </article>
              ))}
              {d.resolutionNotes && <Notice tone="success"><strong>Resolution:</strong> {d.resolutionNotes}</Notice>}
              {d.ticket.status !== 'CLOSED' ? (
                <Card>
                  <form onSubmit={send} className="space-y-3">
                    <Field label={internal ? 'Internal note (only Amagoso staff can see this)' : 'Reply'}>{(fid) => <Textarea id={fid} rows={4} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />}</Field>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {isAgent && d.canManage ? <Checkbox label="Internal note" checked={internal} onChange={setInternal} /> : <span className="text-xs text-charcoal-400">{d.ticket.status === 'RESOLVED' ? 'Replying reopens this request.' : ''}</span>}
                      <Button type="submit" loading={busy} disabled={!body.trim()}>{internal ? 'Add note' : 'Send reply'}</Button>
                    </div>
                    <FormError message={error} />
                  </form>
                </Card>
              ) : <p className="text-sm text-charcoal-500">This request is closed. Open a new one if you need more help.</p>}
            </div>
            <aside className="space-y-4">
              <Card title="Details">
                <DefinitionList items={[
                  { label: 'Topic', value: CATEGORY_LABELS[d.ticket.category as TicketCategory] ?? d.ticket.category },
                  { label: 'Priority', value: titleCase(d.ticket.priority) },
                  { label: 'Team', value: TEAM_LABELS[d.ticket.team] ?? d.ticket.team },
                  { label: 'Assigned to', value: d.ticket.assignedToName ?? 'Not yet assigned' },
                  { label: 'Library', value: d.ticket.libraryName },
                  { label: 'Opened', value: dateTime(d.ticket.createdAt) },
                ]} />
              </Card>
              {d.canManage && <ManageTicket detail={d} onChanged={(t) => state.setData(() => t)} />}
            </aside>
          </div>
        </div>
      )}
    </AsyncView>
  )
}

function ManageTicket({ detail, onChanged }: { detail: TicketDetail; onChanged: (t: TicketDetail) => void }) {
  const t = detail.ticket
  const [form, setForm] = useState({ status: t.status, priority: t.priority, team: t.team, assignedTo: t.assignedToId ?? '', escalated: t.escalated, resolutionNotes: detail.resolutionNotes ?? '' })
  useEffect(() => setForm({ status: t.status, priority: t.priority, team: t.team, assignedTo: t.assignedToId ?? '', escalated: t.escalated, resolutionNotes: detail.resolutionNotes ?? '' }), [t, detail.resolutionNotes])
  const assignees = useAsync(() => supportApi.assignees(form.team), [form.team])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const needsNotes = form.status === 'RESOLVED' && form.status !== t.status && !form.resolutionNotes.trim()
  const save = async () => {
    setBusy(true); setError(null)
    try {
      const updated = await supportApi.update(t.id, {
        status: form.status, priority: form.priority, team: form.team, escalated: form.escalated,
        ...(form.assignedTo ? { assignedTo: form.assignedTo } : t.assignedToId ? { unassign: true } : {}),
        resolutionNotes: form.resolutionNotes.trim() || null,
      })
      onChanged(updated); toast.success('Ticket updated.')
    } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Card title="Manage">
      <div className="space-y-3">
        <Field label="Status">{(id) => <Select id={id} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TicketStatus })}>{(Object.keys(STATUS_LABELS) as TicketStatus[]).map((s) => <option key={s} value={s}>{s === 'WAITING_FOR_LIBRARY' ? 'Waiting for customer' : STATUS_LABELS[s]}</option>)}</Select>}</Field>
        <Field label="Priority">{(id) => <Select id={id} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{['low', 'medium', 'high', 'urgent'].map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}</Select>}</Field>
        <Field label="Team">{(id) => <Select id={id} value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value, assignedTo: '' })}>{Object.entries(TEAM_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
        <Field label="Assigned to">{(id) => <Select id={id} value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}><option value="">Unassigned</option>{assignees.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>}</Field>
        <Checkbox label="Escalated to a super administrator" checked={form.escalated} onChange={(v) => setForm({ ...form, escalated: v })} />
        <Field label="Resolution notes" hint="Required before resolving. Shown to the requester.">{(id) => <Textarea id={id} rows={3} maxLength={2000} value={form.resolutionNotes} onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })} />}</Field>
        <FormError message={error ?? (needsNotes ? 'Add resolution notes to resolve this ticket.' : null)} />
        <Button className="w-full" loading={busy} disabled={needsNotes} onClick={save}>Save changes</Button>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- support desk (agents)
export function SupportDeskPage() {
  const [status, setStatus] = useState('active')
  const [team, setTeam] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [mine, setMine] = useState(false)
  const queue = useAsync(() => supportApi.queue({ status: status === 'all' ? undefined : status, team, search: query, mine: mine || undefined, page }), [status, team, query, mine, page])
  const items = (d: { items: Ticket[] }) => d.items
  return (
    <div>
      <PageHeader eyebrow="Support" title="Support desk" subtitle="Tickets routed to your team. Internal notes are never shown to customers." />
      <Tabs value={status} onChange={(v) => { setPage(1); setStatus(v) }}
        options={[{ value: 'active', label: 'Needs work' }, { value: 'OPEN', label: 'Open' }, { value: 'IN_PROGRESS', label: 'In progress' }, { value: 'WAITING_FOR_LIBRARY', label: 'Waiting for customer' }, { value: 'RESOLVED', label: 'Resolved' }, { value: 'CLOSED', label: 'Closed' }, { value: 'all', label: 'All' }]} />
      <div className="flex flex-col lg:flex-row gap-3 mb-5">
        <SearchInput value={search} onChange={setSearch} onSubmit={() => { setPage(1); setQuery(search.trim()) }} placeholder="Ticket number, subject or requester" />
        <Select aria-label="Team" className="lg:w-56 !rounded-full" value={team} onChange={(e) => { setPage(1); setTeam(e.target.value) }}>
          <option value="">All my teams</option>{Object.entries(TEAM_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <div className="flex items-center px-2"><Checkbox label="Assigned to me" checked={mine} onChange={(v) => { setPage(1); setMine(v) }} /></div>
      </div>
      <AsyncView state={queue} isEmpty={(d) => items(d).length === 0} empty={<EmptyState title="Queue is clear" icon={<Inbox size={30} />} />}>
        {(d) => (
          <>
            <Table head={['Ticket', 'Requester', 'Team', 'Priority', 'Assigned', 'Updated', 'Status']}>
              {items(d).map((t) => (
                <tr key={t.id}>
                  <Td><Link to={`/dashboard/support/${t.id}`} className="font-medium text-brown-dark hover:underline">{t.subject}</Link><span className="block font-mono text-xs text-charcoal-400">{t.ticketNumber}{t.escalated && <span className="ml-2 font-sans text-red-700">escalated</span>}</span></Td>
                  <Td className="text-xs">{t.requesterName}{t.libraryName && <span className="block text-charcoal-400">{t.libraryName}</span>}{t.source === 'contact_form' && <span className="block text-charcoal-400">via contact form</span>}</Td>
                  <Td className="text-xs">{TEAM_LABELS[t.team] ?? t.team}</Td>
                  <Td><Badge value={t.priority} /></Td>
                  <Td className="text-xs">{t.assignedToName ?? '—'}</Td>
                  <Td className="whitespace-nowrap text-xs">{dateTime(t.updatedAt)}</Td>
                  <Td>{statusBadge(t.status)}</Td>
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
