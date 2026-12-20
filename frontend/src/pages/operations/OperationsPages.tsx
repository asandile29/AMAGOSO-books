import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, Building2, CalendarClock, ClipboardCheck, FileText, Inbox, Plus, Users, Wallet } from 'lucide-react'
import { billingApi, catalogueApi, operationsApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { date, dateTime, isoDay, money, titleCase } from '@/lib/format'
import { can, canAny, isSuperAdmin } from '@/lib/roles'
import { useAuth } from '@/store/auth'
import { toast } from '@/store/toast'
import type { AdminLibrary, Invoice, LibraryApplication, LibraryForm, OpsSubscription, PaymentQueueItem, Plan, Refund, Transaction } from '@/lib/types'
import {
  AsyncView, Badge, Button, Card, Checkbox, ConfirmDialog, DefinitionList, EmptyState, Field, FormError, Input, Modal, Notice, PageHeader, Pagination,
  SearchInput, Select, StatCard, Table, Tabs, Td, Textarea,
} from '@/components/ui'

const base = '/dashboard/operations'
const trimOrNull = (v: string | null | undefined) => (v ?? '').trim() || null

/** Runs an action, shows the server's message (or a fallback) and reports errors in a toast. */
async function act(fn: () => Promise<unknown>, success: string) {
  try {
    await fn()
    toast.success(success)
    return true
  } catch (e) {
    toast.error(toApiError(e).message)
    return false
  }
}

function useLibraryPlans() {
  return useAsync(() => catalogueApi.plans().then((p) => p.filter((x) => x.type === 'library')), [])
}

const interval = (p: { billingInterval: string }) => (p.billingInterval === 'yearly' ? 'year' : p.billingInterval === 'quarterly' ? 'quarter' : 'month')

// ================================================================ overview
export function OpsOverviewPage() {
  const { me } = useAuth()
  const state = useAsync(() => operationsApi.dashboard(), [])
  return (
    <div>
      <PageHeader eyebrow="Library operations" title={`Today${me?.firstName ? `, ${me.firstName}` : ''}`} subtitle="Libraries, subscriptions, billing and support — what needs attention first."
        actions={can(me, 'libraries.manage') && <Link to={`${base}/libraries?new=1`} className="btn-primary text-sm !py-2.5"><Plus size={16} /> Register a library</Link>} />
      <AsyncView state={state}>
        {(d) => (
          <div className="space-y-8">
            {(d.paymentsAwaitingVerification > 0 || d.pendingApplications > 0 || d.overdueInvoices > 0) && (
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard tone={d.pendingApplications ? 'attention' : 'default'} label="Applications to review" value={d.pendingApplications} icon={<ClipboardCheck size={18} />} to={`${base}/applications`} />
                <StatCard tone={d.paymentsAwaitingVerification ? 'attention' : 'default'} label="Payments to verify" value={d.paymentsAwaitingVerification} icon={<Wallet size={18} />} to={`${base}/payments`} />
                <StatCard tone={d.overdueInvoices ? 'attention' : 'default'} label="Overdue invoices" value={d.overdueInvoices} icon={<AlertTriangle size={18} />} to={`${base}/invoices?status=overdue`} />
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard tone="dark" label="Active libraries" value={d.activeLibraries} hint={`${d.totalLibraries} registered · ${d.pendingLibraries} pending`} icon={<Building2 size={18} />} to={`${base}/libraries`} />
              <StatCard label="Subscriptions" value={d.activeSubscriptions} hint={`${d.trialSubscriptions} on trial · ${d.overdueSubscriptions} overdue`} icon={<CalendarClock size={18} />} to={`${base}/subscriptions`} />
              <StatCard label="Outstanding" value={money(d.outstandingAmount)} hint={`${d.outstandingInvoices} unpaid invoices`} icon={<FileText size={18} />} to={`${base}/invoices`} />
              <StatCard label="Open tickets" value={d.openTickets} hint={`${d.activeMembers} of ${d.totalMembers} members active`} icon={<Inbox size={18} />} to="/dashboard/support-desk" />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Renewals due in 30 days" actions={<Link to={`${base}/subscriptions?filter=expiring`} className="text-sm text-gold-700">All</Link>}>
                {d.expiring.length === 0 ? <p className="text-sm text-charcoal-500">No subscriptions end in the next 30 days.</p> : (
                  <ul className="divide-y divide-sand/70">
                    {d.expiring.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0"><Link to={`${base}/libraries/${s.libraryId}`} className="font-medium text-brown-dark hover:underline">{s.libraryName}</Link><p className="text-xs text-charcoal-500">{s.planName} · ends {date(s.endDate)}</p></div>
                        <Badge value={(s.daysRemaining ?? 0) <= 7 ? 'overdue' : 'pending'} label={`${s.daysRemaining ?? 0} days`} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card title="Latest applications" actions={<Link to={`${base}/applications`} className="text-sm text-gold-700">All</Link>}>
                {d.recentApplications.length === 0 ? <p className="text-sm text-charcoal-500">No applications yet. They arrive from the public “For libraries” page.</p> : (
                  <ul className="divide-y divide-sand/70">
                    {d.recentApplications.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0"><p className="font-medium text-brown-dark truncate">{a.organisationName}</p><p className="text-xs text-charcoal-500">{a.contactPerson} · {date(a.createdAt)}</p></div>
                        <Badge value={a.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
            <p className="text-xs text-charcoal-400">Collected in the last 30 days: {money(d.revenue30d)}</p>
          </div>
        )}
      </AsyncView>
    </div>
  )
}

// ================================================================ applications
export function ApplicationsPage() {
  const [status, setStatus] = useState('submitted')
  const [page, setPage] = useState(1)
  const apps = useAsync(() => operationsApi.applications({ status: status === 'all' ? undefined : status, page }), [status, page])
  const [open, setOpen] = useState<LibraryApplication | null>(null)
  return (
    <div>
      <PageHeader eyebrow="Onboarding" title="Library applications" subtitle="Organisations that asked to join through the website. Approving one registers the library and invites its contact as librarian." />
      <Tabs value={status} onChange={(v) => { setPage(1); setStatus(v) }}
        options={[{ value: 'submitted', label: 'New' }, { value: 'under_review', label: 'Under review' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }, { value: 'all', label: 'All' }]} />
      <AsyncView state={apps} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="Nothing here" message="New applications appear when organisations apply on the website." icon={<ClipboardCheck size={30} />} />}>
        {(d) => (
          <>
            <Table head={['Organisation', 'Contact', 'Location', 'Readers', 'Received', 'Status', '']}>
              {d.items.map((a) => (
                <tr key={a.id}>
                  <Td><p className="font-medium text-brown-dark">{a.organisationName}</p><p className="text-xs text-charcoal-500">{a.organisationType ?? '—'}</p></Td>
                  <Td><p>{a.contactPerson}</p><p className="text-xs text-charcoal-500">{a.email}</p></Td>
                  <Td>{[a.city, a.province].filter(Boolean).join(', ') || '—'}</Td>
                  <Td>{a.estimatedMembers ?? '—'}</Td>
                  <Td>{date(a.createdAt)}</Td>
                  <Td><Badge value={a.status} /></Td>
                  <Td className="text-right"><Button size="sm" variant="secondary" onClick={() => setOpen(a)}>Review</Button></Td>
                </tr>
              ))}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
      {open && <ReviewApplicationModal app={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); apps.reload() }} />}
    </div>
  )
}

function ReviewApplicationModal({ app, onClose, onDone }: { app: LibraryApplication; onClose: () => void; onDone: () => void }) {
  const [notes, setNotes] = useState(app.reviewNotes ?? '')
  const [invite, setInvite] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const decided = app.status === 'approved' || app.status === 'rejected'
  const decide = async (decision: 'under_review' | 'approved' | 'rejected') => {
    if (decision === 'rejected' && notes.trim().length < 3) { setError('Add a short note explaining the rejection.'); return }
    setBusy(decision); setError(null)
    try {
      const res = await operationsApi.reviewApplication(app.id, { decision, notes: trimOrNull(notes), inviteContactAsAdmin: invite })
      toast.success(res.message || 'Application updated.')
      onDone()
    } catch (e) { setError(toApiError(e).message) } finally { setBusy(null) }
  }
  return (
    <Modal wide open onClose={onClose} title={app.organisationName}
      footer={decided ? <Button variant="ghost" onClick={onClose}>Close</Button> : <>
        {app.status === 'submitted' && <Button variant="ghost" loading={busy === 'under_review'} onClick={() => decide('under_review')}>Mark under review</Button>}
        <Button variant="danger" loading={busy === 'rejected'} onClick={() => decide('rejected')}>Reject</Button>
        <Button loading={busy === 'approved'} onClick={() => decide('approved')}>Approve & register</Button>
      </>}>
      <div className="space-y-5">
        <DefinitionList items={[
          { label: 'Contact', value: app.contactPerson }, { label: 'Email', value: app.email }, { label: 'Phone', value: app.phone },
          { label: 'Type', value: app.organisationType }, { label: 'Location', value: [app.address, app.city, app.province, app.country].filter(Boolean).join(', ') },
          { label: 'Estimated readers', value: app.estimatedMembers }, { label: 'Plan of interest', value: app.planName }, { label: 'Received', value: dateTime(app.createdAt) },
        ]} />
        {app.message && <div className="rounded-xl bg-parchment border border-sand p-4 text-sm text-charcoal-700 whitespace-pre-line">{app.message}</div>}
        {decided ? (
          <Notice tone={app.status === 'approved' ? 'success' : 'warn'}>
            {titleCase(app.status)} by {app.reviewedBy ?? 'staff'} on {date(app.reviewedAt)}.{app.reviewNotes ? ` ${app.reviewNotes}` : ''}
            {app.libraryId && <> <Link className="underline" to={`${base}/libraries/${app.libraryId}`}>Open the library</Link></>}
          </Notice>
        ) : (
          <>
            <Field label="Review notes" hint="Kept with the application and visible to operations staff.">{(id) => <Textarea id={id} rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
            <Checkbox label={`On approval, invite ${app.email} as the library's librarian`} checked={invite} onChange={setInvite} />
            <p className="text-xs text-charcoal-500">Approval registers the library as pending. Start a trial or issue an invoice from the library's page to give members access.</p>
          </>
        )}
        <FormError message={error} />
      </div>
    </Modal>
  )
}

// ================================================================ libraries
export function OpsLibrariesPage() {
  const { me } = useAuth()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const libraries = useAsync(() => operationsApi.libraries({ search: query, status, page }), [query, status, page])
  const [creating, setCreating] = useState(() => new URLSearchParams(window.location.search).get('new') === '1')
  const canManage = can(me, 'libraries.manage')
  return (
    <div>
      <PageHeader eyebrow="Customers" title="Libraries" subtitle="Every institution, its librarian, subscription and members."
        actions={canManage && <Button onClick={() => setCreating(true)}><Plus size={16} /> Register a library</Button>} />
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <SearchInput value={search} onChange={setSearch} onSubmit={() => { setPage(1); setQuery(search.trim()) }} placeholder="Library name, email or city" />
        <Select aria-label="Status" className="sm:w-48 !rounded-full" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }}>
          <option value="">All statuses</option>{['active', 'pending', 'suspended', 'inactive', 'rejected'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
      </div>
      <AsyncView state={libraries} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title={query || status ? 'No libraries match' : 'No libraries yet'} icon={<Building2 size={30} />} action={canManage && !query && !status ? <Button onClick={() => setCreating(true)}>Register the first library</Button> : undefined} />}>
        {(d) => (
          <>
            <Table head={['Library', 'Location', 'Members', 'Subscription', 'Status', '']}>
              {d.items.map((l) => (
                <tr key={l.id}>
                  <Td><Link to={`${base}/libraries/${l.id}`} className="font-medium text-brown-dark hover:underline">{l.name}</Link><p className="text-xs text-charcoal-500">{l.email ?? '—'}</p></Td>
                  <Td>{[l.city, l.province].filter(Boolean).join(', ') || '—'}</Td>
                  <Td>{l.memberCount}</Td>
                  <Td>{l.subscription ? <span className="text-sm">{l.subscription.planName} <Badge value={l.subscription.status} /><span className="block text-xs text-charcoal-500">until {date(l.subscription.endDate)}</span></span> : <span className="text-charcoal-400">None</span>}</Td>
                  <Td><Badge value={l.status} /></Td>
                  <Td className="text-right"><Link to={`${base}/libraries/${l.id}`} className="text-sm text-gold-700 hover:text-brown-dark">Open</Link></Td>
                </tr>
              ))}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
      <CreateLibraryModal open={creating} onClose={() => setCreating(false)} onCreated={libraries.reload} />
    </div>
  )
}

function LibraryFields({ form, set }: { form: Record<string, string>; set: (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <>
      <Field label="Library name">{(id) => <Input id={id} required minLength={2} maxLength={160} value={form.name} onChange={set('name')} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email">{(id) => <Input id={id} type="email" value={form.email} onChange={set('email')} />}</Field>
        <Field label="Phone">{(id) => <Input id={id} value={form.phone} onChange={set('phone')} />}</Field>
        <Field label="City">{(id) => <Input id={id} value={form.city} onChange={set('city')} />}</Field>
        <Field label="Province">{(id) => <Input id={id} value={form.province} onChange={set('province')} />}</Field>
      </div>
      <Field label="Address">{(id) => <Input id={id} value={form.address} onChange={set('address')} />}</Field>
    </>
  )
}

function CreateLibraryModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const blank = { name: '', email: '', phone: '', province: '', city: '', address: '', adminEmail: '', adminFirstName: '', adminLastName: '' }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setBusy(true); setError(null)
    try {
      const res = await operationsApi.createLibrary({ name: form.name.trim(), email: trimOrNull(form.email), phone: trimOrNull(form.phone), province: trimOrNull(form.province), city: trimOrNull(form.city), address: trimOrNull(form.address), adminEmail: trimOrNull(form.adminEmail), adminFirstName: trimOrNull(form.adminFirstName), adminLastName: trimOrNull(form.adminLastName) })
      toast.success(res.message || 'Library registered.')
      setForm(blank); onCreated(); onClose()
    } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal wide open={open} onClose={onClose} title="Register a library"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={form.name.trim().length < 2} onClick={save}>Register library</Button></>}>
      <div className="space-y-4">
        <LibraryFields form={form} set={set} />
        <div className="rounded-2xl border border-sand bg-parchment p-4 space-y-3">
          <p className="text-sm font-semibold text-brown-dark">Librarian (optional)</p>
          <p className="text-xs text-charcoal-500">They receive an invitation and become the library's librarian only once they accept it.</p>
          <Field label="Librarian email">{(id) => <Input id={id} type="email" value={form.adminEmail} onChange={set('adminEmail')} />}</Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="First name">{(id) => <Input id={id} value={form.adminFirstName} onChange={set('adminFirstName')} />}</Field>
            <Field label="Last name">{(id) => <Input id={id} value={form.adminLastName} onChange={set('adminLastName')} />}</Field>
          </div>
        </div>
        <FormError message={error} />
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- library detail
export function OpsLibraryDetailPage() {
  const { id = '' } = useParams()
  const { me } = useAuth()
  const state = useAsync(() => operationsApi.library(id), [id])
  const plans = useLibraryPlans()
  const [modal, setModal] = useState<null | 'edit' | 'invite' | 'trial' | 'invoice' | 'comp'>(null)
  const [statusTarget, setStatusTarget] = useState<string | null>(null)
  const [subAction, setSubAction] = useState<{ sub: OpsSubscription; status: 'suspended' | 'active' | 'cancelled' } | null>(null)
  const [paying, setPaying] = useState<Invoice | null>(null)
  const canManage = can(me, 'libraries.manage')
  const canSubs = can(me, 'subscriptions.manage')
  const canBill = can(me, 'billing.manage')

  return (
    <AsyncView state={state}>
      {(d) => {
        const l = d.library
        const current = d.subscriptions.find((s) => ['active', 'trial', 'past_due', 'suspended'].includes(s.status))
        return (
          <div>
            <p className="mb-3 text-sm"><Link to={`${base}/libraries`} className="text-gold-700 hover:text-brown-dark">← All libraries</Link></p>
            <PageHeader eyebrow={d.organisationType ?? 'Library'} title={l.name} subtitle={[l.city, l.province, d.country].filter(Boolean).join(', ') || undefined}
              actions={<div className="flex flex-wrap items-center gap-2"><Badge value={l.status} />
                {canManage && <Button size="sm" variant="secondary" onClick={() => setModal('edit')}>Edit details</Button>}
                {canManage && l.status !== 'active' && <Button size="sm" onClick={() => setStatusTarget('active')}>Activate</Button>}
                {canManage && l.status === 'active' && <Button size="sm" variant="danger" onClick={() => setStatusTarget('suspended')}>Suspend</Button>}
              </div>} />

            {!current && <Notice tone="warn">This library has no current subscription, so its members cannot read. {canSubs && 'Start a trial or '}{canBill && 'issue an invoice'} to give access.</Notice>}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
              <StatCard tone="dark" label="Members" value={l.memberCount} hint={current?.maxUsers ? `limit ${current.maxUsers}` : undefined} icon={<Users size={18} />} />
              <StatCard label="Readers (30 days)" value={d.usage.distinctReaders30d} hint={`${d.usage.readingSessions30d} sessions`} />
              <StatCard label="Minutes read" value={d.usage.minutesRead30d} hint="last 30 days" />
              <StatCard label="Subscription" value={current ? titleCase(current.status) : 'None'} hint={current ? `${current.planName} · until ${date(current.endDate)}` : undefined} />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Contact & librarians" actions={canManage && <Button size="sm" variant="secondary" onClick={() => setModal('invite')}>Invite librarian</Button>}>
                <DefinitionList items={[{ label: 'Contact person', value: d.contactPerson }, { label: 'Email', value: l.email }, { label: 'Phone', value: l.phone }, { label: 'Address', value: l.address }]} />
                <div className="mt-5 border-t border-sand pt-4">
                  {d.administrators.length === 0 ? <p className="text-sm text-charcoal-500">No librarian has accepted an invitation yet.</p> : (
                    <ul className="space-y-2 text-sm">{d.administrators.map((a) => <li key={a.membershipId} className="flex justify-between gap-2"><span className="text-brown-dark">{a.name}<span className="text-charcoal-500"> · {a.email}</span></span><Badge value={a.status} /></li>)}</ul>
                  )}
                  {d.pendingInvitations.length > 0 && (
                    <ul className="mt-4 space-y-2 text-sm">
                      {d.pendingInvitations.map((i) => (
                        <li key={i.id} className="flex items-center justify-between gap-2 rounded-xl bg-parchment px-3 py-2">
                          <span><span className="text-charcoal-700">{i.email}</span><span className="block text-xs text-charcoal-500">{i.role === 'library_admin' ? 'Librarian' : 'Member'} invite · sent {i.sendCount}× · expires {date(i.expiresAt)}</span></span>
                          {canManage && <Button size="sm" variant="ghost" onClick={() => act(() => operationsApi.resendInvitation(l.id, i.id), 'Invitation resent.').then((ok) => ok && state.reload())}>Resend</Button>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>

              <Card title="Subscriptions" actions={<div className="flex gap-2">
                {canSubs && d.subscriptions.length === 0 && <Button size="sm" variant="secondary" onClick={() => setModal('trial')}>Start trial</Button>}
                {isSuperAdmin(me) && <Button size="sm" variant="ghost" onClick={() => setModal('comp')}>Complimentary…</Button>}
              </div>}>
                {d.subscriptions.length === 0 ? <p className="text-sm text-charcoal-500">Never subscribed.</p> : (
                  <ul className="divide-y divide-sand/70">
                    {d.subscriptions.map((s) => (
                      <li key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                        <div><p className="text-sm text-brown-dark">{s.planName} <Badge value={s.status} /></p><p className="text-xs text-charcoal-500">{date(s.startDate)} – {date(s.endDate)} · {s.provider ?? '—'}{s.notes ? ` · ${s.notes}` : ''}</p></div>
                        {canSubs && (
                          <div className="flex gap-1">
                            {['active', 'trial', 'past_due'].includes(s.status) && <Button size="sm" variant="ghost" onClick={() => setSubAction({ sub: s, status: 'suspended' })}>Suspend</Button>}
                            {s.status === 'suspended' && <Button size="sm" variant="ghost" onClick={() => setSubAction({ sub: s, status: 'active' })}>Reinstate</Button>}
                            {!['cancelled', 'expired'].includes(s.status) && <Button size="sm" variant="ghost" onClick={() => setSubAction({ sub: s, status: 'cancelled' })}>Cancel</Button>}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title="Invoices" className="lg:col-span-2" actions={canBill && <Button size="sm" variant="secondary" onClick={() => setModal('invoice')}><Plus size={14} /> Issue invoice</Button>}>
                {d.invoices.length === 0 ? <p className="text-sm text-charcoal-500">No invoices yet.</p> : (
                  <InvoiceTable invoices={d.invoices} onRecord={canBill ? setPaying : undefined} onChanged={state.reload} />
                )}
              </Card>

              <Card title="Payments">
                {d.payments.length === 0 ? <p className="text-sm text-charcoal-500">No payments.</p> : (
                  <ul className="divide-y divide-sand/70 text-sm">{d.payments.map((p) => <li key={p.id} className="py-2.5 flex justify-between gap-2"><span><span className="font-mono text-xs">{p.reference}</span><span className="block text-xs text-charcoal-500">{p.provider} · {dateTime(p.createdAt)}</span></span><span className="text-right">{money(p.amount, p.currency)}<span className="block"><Badge value={p.status} /></span></span></li>)}</ul>
                )}
              </Card>
              <Card title="Support tickets">
                {d.tickets.length === 0 ? <p className="text-sm text-charcoal-500">No tickets from this library.</p> : (
                  <ul className="divide-y divide-sand/70 text-sm">{d.tickets.map((t) => <li key={t.id} className="py-2.5 flex justify-between gap-2"><Link to={`/dashboard/support/${t.id}`} className="text-brown-dark hover:underline">{t.ticketNumber} · {t.subject}</Link><Badge value={t.status} /></li>)}</ul>
                )}
              </Card>
            </div>

            {modal === 'edit' && <EditLibraryModal library={l} onClose={() => setModal(null)} onSaved={state.reload} />}
            {modal === 'invite' && <InviteLibrarianModal libraryId={l.id} onClose={() => setModal(null)} onDone={state.reload} />}
            {modal === 'trial' && <TrialModal libraryId={l.id} plans={plans.data ?? []} onClose={() => setModal(null)} onDone={state.reload} />}
            {modal === 'comp' && <ComplimentaryModal libraryId={l.id} plans={plans.data ?? []} onClose={() => setModal(null)} onDone={state.reload} />}
            {modal === 'invoice' && <IssueInvoiceModal library={l} plans={plans.data ?? []} onClose={() => setModal(null)} onDone={state.reload} />}
            {paying && <RecordPaymentModal invoice={paying} onClose={() => setPaying(null)} onDone={state.reload} />}
            {subAction && <SubscriptionStatusModal sub={subAction.sub} status={subAction.status} onClose={() => setSubAction(null)} onDone={state.reload} />}
            <ConfirmDialog open={!!statusTarget} onClose={() => setStatusTarget(null)} danger={statusTarget !== 'active'}
              title={statusTarget === 'active' ? `Activate ${l.name}?` : `Suspend ${l.name}?`} confirmLabel="Confirm"
              message={statusTarget === 'active' ? 'Members regain access if the library has a current subscription.' : 'Every member of this library loses library access immediately. Their personal accounts and purchases are not affected.'}
              onConfirm={async () => { try { await operationsApi.setLibraryStatus(l.id, statusTarget!) } catch (e) { throw toApiError(e) } toast.success('Library status updated.'); state.reload() }} />
          </div>
        )
      }}
    </AsyncView>
  )
}

function EditLibraryModal({ library, onClose, onSaved }: { library: AdminLibrary; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: library.name, email: library.email ?? '', phone: library.phone ?? '', province: library.province ?? '', city: library.city ?? '', address: library.address ?? '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setBusy(true); setError(null)
    const body: LibraryForm = { name: form.name.trim(), email: trimOrNull(form.email), phone: trimOrNull(form.phone), province: trimOrNull(form.province), city: trimOrNull(form.city), address: trimOrNull(form.address) }
    try { await operationsApi.updateLibrary(library.id, body); toast.success('Library saved.'); onSaved(); onClose() } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal wide open onClose={onClose} title="Edit library" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
      <div className="space-y-4"><LibraryFields form={form} set={set} /><FormError message={error} /></div>
    </Modal>
  )
}

function InviteLibrarianModal({ libraryId, onClose, onDone }: { libraryId: string; onClose: () => void; onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const send = async () => {
    setBusy(true); setError(null)
    try { const r = await operationsApi.inviteAdmin(libraryId, email.trim()); toast.success(r.message || 'Invitation sent.'); onDone(); onClose() } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title="Invite a librarian" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!email.includes('@')} onClick={send}>Send invitation</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-charcoal-500">The person sees the invitation when they sign in (or register with this email). They become librarian only after accepting.</p>
        <Field label="Email">{(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <FormError message={error} />
      </div>
    </Modal>
  )
}

function PlanSelect({ plans, value, onChange }: { plans: Plan[]; value: string; onChange: (v: string) => void }) {
  return (
    <Field label="Plan">{(id) => (
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select a plan…</option>
        {plans.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.id}>{p.name} — {p.price > 0 ? `${money(p.price, p.currency)} / ${interval(p)}` : 'price not set'}{p.maxUsers ? ` · ${p.maxUsers} members` : ''}</option>)}
      </Select>
    )}</Field>
  )
}

function TrialModal({ libraryId, plans, onClose, onDone }: { libraryId: string; plans: Plan[]; onClose: () => void; onDone: () => void }) {
  const [planId, setPlanId] = useState('')
  const [days, setDays] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const go = async () => {
    setBusy(true); setError(null)
    try { await operationsApi.startTrial(libraryId, { planId, days: days ? Number(days) : null, notes: trimOrNull(notes) }); toast.success('Trial started.'); onDone(); onClose() } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title="Start a trial" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!planId} onClick={go}>Start trial</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-charcoal-500">Trials are only for libraries that have never subscribed. Members can read during the trial; it ends automatically.</p>
        <PlanSelect plans={plans} value={planId} onChange={setPlanId} />
        <Field label="Length in days" hint="Leave empty to use the platform default.">{(id) => <Input id={id} type="number" min={1} max={90} value={days} onChange={(e) => setDays(e.target.value)} />}</Field>
        <Field label="Notes">{(id) => <Input id={id} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
        <FormError message={error} />
      </div>
    </Modal>
  )
}

function ComplimentaryModal({ libraryId, plans, onClose, onDone }: { libraryId: string; plans: Plan[]; onClose: () => void; onDone: () => void }) {
  const today = new Date()
  const [form, setForm] = useState({ planId: '', startDate: isoDay(today), endDate: isoDay(new Date(today.getFullYear(), today.getMonth() + 3, today.getDate())), reason: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const go = async () => {
    setBusy(true); setError(null)
    try { await operationsApi.complimentary(libraryId, form); toast.success('Complimentary subscription granted.'); onDone(); onClose() } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title="Complimentary subscription" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!form.planId || form.reason.trim().length < 3} onClick={go}>Grant</Button></>}>
      <div className="space-y-4">
        <Notice tone="warn">No payment is taken. Grants are recorded in the audit log with your reason.</Notice>
        <PlanSelect plans={plans} value={form.planId} onChange={(v) => setForm({ ...form, planId: v })} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start">{(id) => <Input id={id} type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />}</Field>
          <Field label="End">{(id) => <Input id={id} type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />}</Field>
        </div>
        <Field label="Reason">{(id) => <Textarea id={id} rows={2} maxLength={500} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />}</Field>
        <FormError message={error} />
      </div>
    </Modal>
  )
}

function SubscriptionStatusModal({ sub, status, onClose, onDone }: { sub: OpsSubscription; status: 'suspended' | 'active' | 'cancelled'; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const label = status === 'suspended' ? 'Suspend' : status === 'active' ? 'Reinstate' : 'Cancel'
  const go = async () => {
    setBusy(true); setError(null)
    try { await operationsApi.setSubscriptionStatus(sub.id, { status, reason: reason.trim() }); toast.success('Subscription updated.'); onDone(); onClose() } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={`${label} subscription`} footer={<><Button variant="ghost" onClick={onClose}>Back</Button><Button variant={status === 'active' ? 'primary' : 'danger'} loading={busy} disabled={reason.trim().length < 3} onClick={go}>{label}</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-charcoal-600">{sub.libraryName} · {sub.planName} · {date(sub.startDate)} – {date(sub.endDate)}</p>
        <p className="text-sm text-charcoal-500">{status === 'active' ? 'Reinstating restores access only within the period already paid; it never adds time.' : 'Members lose library access immediately. Nothing is deleted.'}</p>
        <Field label="Reason (recorded in the audit log)">{(id) => <Textarea id={id} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        <FormError message={error} />
      </div>
    </Modal>
  )
}

// ================================================================ subscriptions
export function OpsSubscriptionsPage() {
  const initial = new URLSearchParams(window.location.search).get('filter') ?? 'active'
  const [filter, setFilter] = useState(initial)
  const [page, setPage] = useState(1)
  const subs = useAsync(() => operationsApi.subscriptions({ filter, page }), [filter, page])
  const [action, setAction] = useState<{ sub: OpsSubscription; status: 'suspended' | 'active' | 'cancelled' } | null>(null)
  return (
    <div>
      <PageHeader eyebrow="Customers" title="Subscriptions" subtitle="Library plans by state. Renewals happen when an invoice is paid and verified." />
      <Tabs value={filter} onChange={(v) => { setPage(1); setFilter(v) }}
        options={[{ value: 'active', label: 'Active' }, { value: 'trial', label: 'Trials' }, { value: 'expiring', label: 'Ending in 30 days' }, { value: 'overdue', label: 'Overdue' }, { value: 'suspended', label: 'Suspended' }, { value: 'ended', label: 'Ended' }]} />
      <AsyncView state={subs} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No subscriptions in this view" icon={<CalendarClock size={30} />} />}>
        {(d) => (
          <>
            <Table head={['Library', 'Plan', 'Period', 'Remaining', 'Members', 'Status', '']}>
              {d.items.map((s) => (
                <tr key={s.id}>
                  <Td><Link to={`${base}/libraries/${s.libraryId}`} className="font-medium text-brown-dark hover:underline">{s.libraryName}</Link></Td>
                  <Td>{s.planName}<span className="block text-xs text-charcoal-500">{money(s.price, s.currency)} / {interval(s)}</span></Td>
                  <Td className="whitespace-nowrap">{date(s.startDate)} – {date(s.endDate)}</Td>
                  <Td>{s.daysRemaining === null || s.daysRemaining === undefined ? '—' : s.daysRemaining < 0 ? <span className="text-red-700">{-s.daysRemaining} days ago</span> : `${s.daysRemaining} days`}</Td>
                  <Td>{s.activeMembers}{s.maxUsers ? ` / ${s.maxUsers}` : ''}</Td>
                  <Td><Badge value={s.status} /></Td>
                  <Td className="text-right whitespace-nowrap">
                    {['active', 'trial', 'past_due'].includes(s.status) && <Button size="sm" variant="ghost" onClick={() => setAction({ sub: s, status: 'suspended' })}>Suspend</Button>}
                    {s.status === 'suspended' && <Button size="sm" variant="ghost" onClick={() => setAction({ sub: s, status: 'active' })}>Reinstate</Button>}
                  </Td>
                </tr>
              ))}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
      {action && <SubscriptionStatusModal sub={action.sub} status={action.status} onClose={() => setAction(null)} onDone={subs.reload} />}
    </div>
  )
}

// ================================================================ invoices
function InvoiceTable({ invoices, onRecord, onChanged, showLibrary }: { invoices: Invoice[]; onRecord?: (i: Invoice) => void; onChanged: () => void; showLibrary?: boolean }) {
  const [cancelling, setCancelling] = useState<Invoice | null>(null)
  const [reason, setReason] = useState('')
  return (
    <>
      <Table head={['Invoice', ...(showLibrary ? ['Billed to'] : []), 'For', 'Amount', 'Due', 'Status', '']}>
        {invoices.map((i) => (
          <tr key={i.id}>
            <Td className="font-mono text-xs whitespace-nowrap">{i.invoiceNumber}<span className="block font-sans text-charcoal-400">{date(i.createdAt)}</span></Td>
            {showLibrary && <Td>{i.libraryId ? <Link to={`${base}/libraries/${i.libraryId}`} className="text-brown-dark hover:underline">{i.libraryName}</Link> : i.userEmail ?? '—'}</Td>}
            <Td className="text-xs">{i.description ?? i.planName ?? '—'}{i.periodStart && <span className="block text-charcoal-400">{date(i.periodStart)} – {date(i.periodEnd)}</span>}</Td>
            <Td className="whitespace-nowrap">{money(i.amount, i.currency)}</Td>
            <Td className="whitespace-nowrap">{date(i.dueDate)}</Td>
            <Td><Badge value={i.isOverdue && i.status === 'pending' ? 'overdue' : i.status} />{i.paidAt && <span className="block text-xs text-charcoal-400">paid {date(i.paidAt)}</span>}</Td>
            <Td className="text-right whitespace-nowrap">
              {onRecord && ['pending', 'overdue'].includes(i.status) && <>
                <Button size="sm" variant="secondary" onClick={() => onRecord(i)}>Record EFT</Button>
                <Button size="sm" variant="ghost" onClick={() => { setReason(''); setCancelling(i) }}>Cancel</Button>
              </>}
            </Td>
          </tr>
        ))}
      </Table>
      <Modal open={!!cancelling} onClose={() => setCancelling(null)} title={`Cancel ${cancelling?.invoiceNumber ?? ''}?`}
        footer={<><Button variant="ghost" onClick={() => setCancelling(null)}>Back</Button><Button variant="danger" disabled={reason.trim().length < 3}
          onClick={async () => { if (await act(() => billingApi.cancelInvoice(cancelling!.id, reason.trim()), 'Invoice cancelled.')) { setCancelling(null); onChanged() } }}>Cancel invoice</Button></>}>
        <Field label="Reason">{(id) => <Textarea id={id} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
      </Modal>
    </>
  )
}

function IssueInvoiceModal({ library, plans, onClose, onDone }: { library?: AdminLibrary; plans: Plan[]; onClose: () => void; onDone: () => void }) {
  const libs = useAsync(() => (library ? Promise.resolve(null) : operationsApi.libraries({ pageSize: 100 })), [library?.id])
  const [form, setForm] = useState({ libraryId: library?.id ?? '', planId: '', periodStart: '', dueInDays: '14', notes: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const plan = plans.find((p) => p.id === form.planId)
  const go = async () => {
    setBusy(true); setError(null)
    try {
      const inv = await billingApi.createInvoice({ libraryId: form.libraryId, planId: form.planId, periodStart: form.periodStart || null, dueInDays: Number(form.dueInDays) || 14, notes: trimOrNull(form.notes) })
      toast.success(`Invoice ${inv.invoiceNumber} issued.`); onDone(); onClose()
    } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal wide open onClose={onClose} title="Issue an invoice" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!form.libraryId || !form.planId} onClick={go}>Issue invoice</Button></>}>
      <div className="space-y-4">
        {library ? <p className="text-sm text-charcoal-600">Billed to <strong>{library.name}</strong></p> : (
          <Field label="Library">{(id) => (
            <Select id={id} value={form.libraryId} onChange={(e) => setForm({ ...form, libraryId: e.target.value })}>
              <option value="">Select a library…</option>{libs.data?.items.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          )}</Field>
        )}
        <PlanSelect plans={plans} value={form.planId} onChange={(v) => setForm({ ...form, planId: v })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Period starts" hint="Empty: continues from the current subscription.">{(id) => <Input id={id} type="date" value={form.periodStart} onChange={(e) => setForm({ ...form, periodStart: e.target.value })} />}</Field>
          <Field label="Due in (days)">{(id) => <Input id={id} type="number" min={1} max={90} value={form.dueInDays} onChange={(e) => setForm({ ...form, dueInDays: e.target.value })} />}</Field>
        </div>
        <Field label="Notes">{(id) => <Input id={id} maxLength={1000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />}</Field>
        {plan && <Notice tone="info">Amount: <strong>{plan.price > 0 ? money(plan.price, plan.currency) : 'this plan has no price set'}</strong> for one {interval(plan)}. Invoice amounts always come from the plan.</Notice>}
        <FormError message={error} />
      </div>
    </Modal>
  )
}

function RecordPaymentModal({ invoice, onClose, onDone }: { invoice: Invoice; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ manualReference: '', paidOn: isoDay(new Date()), notes: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const go = async () => {
    setBusy(true); setError(null)
    try { const r = await billingApi.recordManualPayment({ invoiceId: invoice.id, manualReference: form.manualReference.trim(), paidOn: form.paidOn, notes: trimOrNull(form.notes) }); toast.success(r.message || 'Payment recorded for verification.'); onDone(); onClose() } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={`Record EFT for ${invoice.invoiceNumber}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={form.manualReference.trim().length < 3} onClick={go}>Record payment</Button></>}>
      <div className="space-y-4">
        <Notice tone="info">{money(invoice.amount, invoice.currency)} from {invoice.libraryName ?? invoice.userEmail}. A <strong>different colleague</strong> must verify this payment against the bank statement before the subscription is activated.</Notice>
        <Field label="Bank reference">{(id) => <Input id={id} maxLength={120} value={form.manualReference} onChange={(e) => setForm({ ...form, manualReference: e.target.value })} />}</Field>
        <Field label="Date received">{(id) => <Input id={id} type="date" value={form.paidOn} onChange={(e) => setForm({ ...form, paidOn: e.target.value })} />}</Field>
        <Field label="Notes">{(id) => <Input id={id} maxLength={1000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />}</Field>
        <FormError message={error} />
      </div>
    </Modal>
  )
}

export function OpsInvoicesPage() {
  const [status, setStatus] = useState(new URLSearchParams(window.location.search).get('status') ?? '')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const invoices = useAsync(() => billingApi.invoices({ status, search: query, page }), [status, query, page])
  const plans = useLibraryPlans()
  const [issuing, setIssuing] = useState(false)
  const [paying, setPaying] = useState<Invoice | null>(null)
  return (
    <div>
      <PageHeader eyebrow="Billing" title="Invoices" subtitle="Issued from plan prices. Libraries pay online, or by EFT recorded here and verified by a second person."
        actions={<Button onClick={() => setIssuing(true)}><Plus size={16} /> Issue invoice</Button>} />
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <SearchInput value={search} onChange={setSearch} onSubmit={() => { setPage(1); setQuery(search.trim()) }} placeholder="Invoice number or library" />
        <Select aria-label="Status" className="sm:w-48 !rounded-full" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }}>
          <option value="">All statuses</option>{['pending', 'overdue', 'paid', 'cancelled', 'refunded'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
      </div>
      <AsyncView state={invoices} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No invoices" icon={<FileText size={30} />} />}>
        {(d) => <><InvoiceTable invoices={d.items} showLibrary onRecord={setPaying} onChanged={invoices.reload} /><Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} /></>}
      </AsyncView>
      {issuing && <IssueInvoiceModal plans={plans.data ?? []} onClose={() => setIssuing(false)} onDone={invoices.reload} />}
      {paying && <RecordPaymentModal invoice={paying} onClose={() => setPaying(null)} onDone={invoices.reload} />}
    </div>
  )
}

// ================================================================ manual payment verification
export function OpsPaymentsPage() {
  const { me } = useAuth()
  const queue = useAsync(() => billingApi.pendingManualPayments(), [])
  const [deciding, setDeciding] = useState<{ item: PaymentQueueItem; decision: 'approve' | 'reject' } | null>(null)
  const [notes, setNotes] = useState('')
  const canVerify = can(me, 'payments.verify')
  return (
    <div>
      <PageHeader eyebrow="Billing" title="Manual payments" subtitle="EFT payments recorded by the team. Each one needs a second person to verify it before access is granted." />
      {!canVerify && <Notice tone="info">You can see the queue, but verifying needs the “Verify manual payments” permission.</Notice>}
      <AsyncView state={queue} empty={<EmptyState title="Nothing waiting for verification" message="Recorded EFT payments appear here until a colleague verifies them." icon={<Wallet size={30} />} />}>
        {(d) => (
          <Table head={['Received', 'Library', 'Invoice', 'Bank reference', 'Amount', 'Recorded by', '']}>
            {d.map((q) => (
              <tr key={q.payment.id}>
                <Td className="whitespace-nowrap">{date(q.payment.paidAt ?? q.payment.createdAt)}</Td>
                <Td>{q.payment.libraryName ?? q.payment.userEmail ?? '—'}</Td>
                <Td className="font-mono text-xs">{q.invoiceNumber ?? '—'}</Td>
                <Td className="font-mono text-xs">{q.manualReference}{q.notes && <span className="block font-sans text-charcoal-400">{q.notes}</span>}</Td>
                <Td className="whitespace-nowrap">{money(q.payment.amount, q.payment.currency)}</Td>
                <Td className="text-xs">{q.recordedBy ?? '—'}</Td>
                <Td className="text-right whitespace-nowrap">
                  {canVerify && (q.canVerify ? <>
                    <Button size="sm" onClick={() => { setNotes(''); setDeciding({ item: q, decision: 'approve' }) }}>Verify</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setNotes(''); setDeciding({ item: q, decision: 'reject' }) }}>Reject</Button>
                  </> : <span className="text-xs text-charcoal-400" title="Four-eyes rule">You recorded this — a colleague must verify</span>)}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>
      <Modal open={!!deciding} onClose={() => setDeciding(null)} title={deciding?.decision === 'approve' ? 'Verify payment' : 'Reject payment'}
        footer={<><Button variant="ghost" onClick={() => setDeciding(null)}>Back</Button><Button variant={deciding?.decision === 'approve' ? 'primary' : 'danger'} disabled={deciding?.decision === 'reject' && notes.trim().length < 3}
          onClick={async () => {
            if (await act(() => billingApi.verifyManualPayment(deciding!.item.payment.id, { decision: deciding!.decision, notes: trimOrNull(notes) }), deciding!.decision === 'approve' ? 'Payment verified — the subscription is active.' : 'Payment rejected.')) { setDeciding(null); queue.reload() }
          }}>{deciding?.decision === 'approve' ? 'I have matched it to the bank statement' : 'Reject'}</Button></>}>
        {deciding && <div className="space-y-4">
          <p className="text-sm text-charcoal-600">{money(deciding.item.payment.amount, deciding.item.payment.currency)} · reference <span className="font-mono">{deciding.item.manualReference}</span> · {deciding.item.payment.libraryName}</p>
          {deciding.decision === 'approve' && <p className="text-sm text-charcoal-500">Verifying marks the invoice paid and activates or extends the library's subscription.</p>}
          <Field label={deciding.decision === 'reject' ? 'Reason' : 'Notes (optional)'}>{(id) => <Textarea id={id} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
        </div>}
      </Modal>
    </div>
  )
}

// ================================================================ refunds
export function OpsRefundsPage() {
  const { me } = useAuth()
  const [status, setStatus] = useState('requested')
  const [page, setPage] = useState(1)
  const refunds = useAsync(() => billingApi.refunds({ status: status === 'all' ? undefined : status, page }), [status, page])
  const [requesting, setRequesting] = useState(false)
  const [deciding, setDeciding] = useState<{ refund: Refund; decision: 'approve' | 'reject' } | null>(null)
  const [processing, setProcessing] = useState<Refund | null>(null)
  const [text, setText] = useState('')
  const superAdmin = isSuperAdmin(me)
  return (
    <div>
      <PageHeader eyebrow="Billing" title="Refunds" subtitle="Requested by the team, approved by a super administrator, then recorded once the money is returned."
        actions={can(me, 'refunds.request') && <Button onClick={() => setRequesting(true)}><Plus size={16} /> Request a refund</Button>} />
      <Tabs value={status} onChange={(v) => { setPage(1); setStatus(v) }}
        options={[{ value: 'requested', label: 'Awaiting approval' }, { value: 'approved', label: 'Approved — to process' }, { value: 'processed', label: 'Processed' }, { value: 'rejected', label: 'Rejected' }, { value: 'all', label: 'All' }]} />
      <AsyncView state={refunds} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No refunds in this view" />}>
        {(d) => (
          <>
            <Table head={['Requested', 'Payment', 'Customer', 'Amount', 'Reason', 'Status', '']}>
              {d.items.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap">{date(r.createdAt)}<span className="block text-xs text-charcoal-400">{r.requestedBy}</span></Td>
                  <Td className="font-mono text-xs">{r.paymentReference}<span className="block font-sans text-charcoal-400">{money(r.paymentAmount, r.currency)} paid</span></Td>
                  <Td className="text-xs">{r.libraryName ?? r.customerEmail ?? '—'}</Td>
                  <Td className="whitespace-nowrap">{money(r.amount, r.currency)}</Td>
                  <Td className="text-xs max-w-xs">{r.reason}{r.decisionNotes && <span className="block text-charcoal-400">Decision: {r.decisionNotes}</span>}</Td>
                  <Td><Badge value={r.status} />{r.providerReference && <span className="block text-xs font-mono text-charcoal-400">{r.providerReference}</span>}</Td>
                  <Td className="text-right whitespace-nowrap">
                    {superAdmin && r.status === 'requested' && <>
                      <Button size="sm" onClick={() => { setText(''); setDeciding({ refund: r, decision: 'approve' }) }}>Approve</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setText(''); setDeciding({ refund: r, decision: 'reject' }) }}>Reject</Button>
                    </>}
                    {can(me, 'billing.manage') && r.status === 'approved' && <Button size="sm" variant="secondary" onClick={() => { setText(''); setProcessing(r) }}>Record processed</Button>}
                  </Td>
                </tr>
              ))}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
      {requesting && <RequestRefundModal onClose={() => setRequesting(false)} onDone={refunds.reload} />}
      <Modal open={!!deciding} onClose={() => setDeciding(null)} title={deciding?.decision === 'approve' ? 'Approve refund' : 'Reject refund'}
        footer={<><Button variant="ghost" onClick={() => setDeciding(null)}>Back</Button><Button variant={deciding?.decision === 'approve' ? 'primary' : 'danger'}
          onClick={async () => { if (await act(() => billingApi.decideRefund(deciding!.refund.id, { decision: deciding!.decision, notes: trimOrNull(text) }), `Refund ${deciding!.decision}d.`)) { setDeciding(null); refunds.reload() } }}>
          {deciding?.decision === 'approve' ? 'Approve' : 'Reject'}</Button></>}>
        {deciding && <div className="space-y-4">
          <p className="text-sm text-charcoal-600">{money(deciding.refund.amount, deciding.refund.currency)} of {money(deciding.refund.paymentAmount, deciding.refund.currency)} · requested by {deciding.refund.requestedBy}</p>
          <p className="text-sm text-charcoal-500">“{deciding.refund.reason}”</p>
          <Field label="Notes">{(id) => <Textarea id={id} rows={2} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        </div>}
      </Modal>
      <Modal open={!!processing} onClose={() => setProcessing(null)} title="Record refund as processed"
        footer={<><Button variant="ghost" onClick={() => setProcessing(null)}>Back</Button><Button disabled={text.trim().length < 3}
          onClick={async () => { if (await act(() => billingApi.processRefund(processing!.id, text.trim()), 'Refund recorded as processed.')) { setProcessing(null); refunds.reload() } }}>Record</Button></>}>
        <div className="space-y-4">
          <p className="text-sm text-charcoal-500">Do this only after the money has been returned through the payment provider or bank. A full refund of a book purchase removes the reader's access to that book.</p>
          <Field label="Provider or bank reference">{(id) => <Input id={id} maxLength={120} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        </div>
      </Modal>
    </div>
  )
}

function RequestRefundModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const payments = useAsync(() => (query ? billingApi.payments({ search: query, status: 'successful', pageSize: 10 }) : Promise.resolve(null)), [query])
  const [payment, setPayment] = useState<Transaction | null>(null)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { if (payment) setAmount(String(payment.amount)) }, [payment])
  const go = async () => {
    setBusy(true); setError(null)
    try { const r = await billingApi.requestRefund({ paymentId: payment!.id, amount: Number(amount), reason: reason.trim() }); toast.success(r.message || 'Refund requested.'); onDone(); onClose() } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal wide open onClose={onClose} title="Request a refund" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!payment || !(Number(amount) > 0) || reason.trim().length < 5} onClick={go}>Submit for approval</Button></>}>
      <div className="space-y-4">
        {!payment ? (
          <>
            <SearchInput id="refund-search" value={search} onChange={setSearch} onSubmit={() => setQuery(search.trim())} placeholder="Payment reference, email, book or library" />
            {payments.data && (payments.data.items.length === 0 ? <p className="text-sm text-charcoal-500">No successful payments match.</p> : (
              <ul className="divide-y divide-sand/70 rounded-xl border border-sand">
                {payments.data.items.map((p) => (
                  <li key={p.id}><button className="w-full text-left px-4 py-3 hover:bg-parchment flex justify-between gap-3" onClick={() => setPayment(p)}>
                    <span><span className="font-mono text-xs">{p.reference}</span><span className="block text-xs text-charcoal-500">{p.bookTitle ?? p.libraryName ?? p.purpose} · {p.userEmail} · {date(p.paidAt)}</span></span>
                    <span className="text-sm">{money(p.amount, p.currency)}</span>
                  </button></li>
                ))}
              </ul>
            ))}
          </>
        ) : (
          <>
            <div className="rounded-xl bg-parchment border border-sand p-4 text-sm flex justify-between gap-3">
              <span><span className="font-mono text-xs">{payment.reference}</span><span className="block text-charcoal-500">{payment.bookTitle ?? payment.libraryName} · {payment.userEmail}</span></span>
              <button className="text-gold-700 text-sm" onClick={() => setPayment(null)}>Change</button>
            </div>
            <Field label={`Amount (max ${money(payment.amount, payment.currency)})`}>{(id) => <Input id={id} type="number" min={0.01} step="0.01" max={payment.amount} value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
            <Field label="Reason">{(id) => <Textarea id={id} rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
          </>
        )}
        <FormError message={error} />
      </div>
    </Modal>
  )
}

// ================================================================ billing report
export function OpsBillingReportPage() {
  const { me } = useAuth()
  const report = useAsync(() => billingApi.report(), [])
  const [page, setPage] = useState(1)
  const payments = useAsync(() => billingApi.payments({ page, pageSize: 25 }), [page])
  return (
    <div>
      <PageHeader eyebrow="Billing" title="Billing report" subtitle="Collected, outstanding and refunded — from verified payments only." />
      <AsyncView state={report}>
        {(r) => {
          const max = Math.max(1, ...r.revenueByMonth.map((m) => m.bookSales + m.subscriptions))
          return (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard tone="dark" label="Collected (30 days)" value={money(r.collected30d)} hint={`${r.successfulPayments30d} payments · ${r.failedPayments30d} failed`} />
                <StatCard label="Collected this year" value={money(r.collectedYear)} />
                <StatCard tone={r.overdue > 0 ? 'attention' : 'default'} label="Outstanding" value={money(r.outstanding)} hint={`${money(r.overdue)} overdue`} />
                <StatCard label="Refunded" value={money(r.refunded)} />
              </div>
              <Card title="Revenue by month">
                {r.revenueByMonth.length === 0 ? <p className="text-sm text-charcoal-500">No revenue yet.</p> : (
                  <>
                    <div className="flex items-end gap-2 h-48" role="img" aria-label="Monthly revenue: subscriptions and book sales">
                      {r.revenueByMonth.map((m) => (
                        <div key={m.month} className="flex-1 flex flex-col justify-end items-center gap-px h-full" title={`${m.month}: subscriptions ${money(m.subscriptions)}, books ${money(m.bookSales)}`}>
                          <div className="w-full max-w-[42px] rounded-t bg-brown-dark" style={{ height: `${(m.subscriptions / max) * 100}%` }} />
                          <div className="w-full max-w-[42px] bg-copper-400" style={{ height: `${(m.bookSales / max) * 100}%` }} />
                          <span className="text-[10px] text-charcoal-400 mt-1">{m.month.slice(5)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex gap-4 text-xs text-charcoal-500"><span><span className="inline-block w-3 h-3 rounded-sm bg-brown-dark mr-1 align-middle" />Subscriptions</span><span><span className="inline-block w-3 h-3 rounded-sm bg-copper-400 mr-1 align-middle" />Book sales</span></div>
                  </>
                )}
              </Card>
              <div className="grid gap-6 lg:grid-cols-2">
                <StatusTable title="Invoices by status" rows={r.invoicesByStatus} />
                <StatusTable title="Payments by status" rows={r.paymentsByStatus} />
              </div>
            </div>
          )
        }}
      </AsyncView>
      {canAny(me, 'transactions.view', 'billing.manage') && (
        <Card title="All payments" className="mt-6">
          <AsyncView state={payments} isEmpty={(d) => d.items.length === 0} empty={<p className="text-sm text-charcoal-500">No payments yet.</p>}>
            {(d) => (
              <>
                <Table head={['Date', 'Reference', 'Type', 'Customer', 'Provider', 'Amount', 'Status']}>
                  {d.items.map((t) => (
                    <tr key={t.id}>
                      <Td className="whitespace-nowrap">{dateTime(t.createdAt)}</Td>
                      <Td className="font-mono text-xs">{t.reference ?? '—'}</Td>
                      <Td>{t.purpose === 'book_purchase' ? 'Book' : 'Subscription'}</Td>
                      <Td className="text-xs">{t.libraryName ?? t.userEmail ?? '—'}</Td>
                      <Td className="text-xs">{t.provider ?? '—'}</Td>
                      <Td className="whitespace-nowrap">{money(t.amount, t.currency)}</Td>
                      <Td><Badge value={t.status} /></Td>
                    </tr>
                  ))}
                </Table>
                <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
              </>
            )}
          </AsyncView>
        </Card>
      )}
    </div>
  )
}

function StatusTable({ title, rows }: { title: string; rows: { status: string; count: number; amount: number }[] }): ReactNode {
  return (
    <Card title={title}>
      {rows.length === 0 ? <p className="text-sm text-charcoal-500">Nothing yet.</p> : (
        <ul className="divide-y divide-sand/70 text-sm">{rows.map((r) => <li key={r.status} className="flex justify-between py-2.5"><Badge value={r.status} /><span className="text-charcoal-600">{r.count} · {money(r.amount)}</span></li>)}</ul>
      )}
    </Card>
  )
}
