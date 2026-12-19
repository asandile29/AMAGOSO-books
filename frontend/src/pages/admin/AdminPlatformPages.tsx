import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Building2, CreditCard, Plus, Search, Users } from 'lucide-react'
import { adminApi, catalogueApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { date, dateTime, isoDay, money, titleCase } from '@/lib/format'
import { can, isSuperAdmin, ROLE_LABELS } from '@/lib/roles'
import { useAuth } from '@/store/auth'
import { toast } from '@/store/toast'
import type { AdminLibrary, AdminUser, ApiRole } from '@/lib/types'
import {
  AsyncView, Badge, Button, Card, ConfirmDialog, EmptyState, Field, FormError, Input, Modal, PageHeader, Pagination, Select, StatCard, Table, Td,
} from '@/components/ui'

function SearchBar({ value, onChange, onSubmit, placeholder }: { value: string; onChange: (v: string) => void; onSubmit: () => void; placeholder: string }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit() }} className="flex flex-1 rounded-lg border border-brown-border bg-white overflow-hidden" role="search">
      <label className="sr-only" htmlFor="admin-search">Search</label>
      <input id="admin-search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="flex-1 px-3 py-2 text-sm focus:outline-none" />
      <button className="px-3 text-brown-dark" aria-label="Search"><Search size={17} /></button>
    </form>
  )
}

// ---------------------------------------------------------------- overview
export function AdminOverviewPage() {
  const { me } = useAuth()
  const showReports = can(me, 'reports.view')
  const report = useAsync(() => (showReports ? adminApi.reports() : Promise.resolve(null)), [showReports])
  const links = [
    can(me, 'books.manage') && { to: '/dashboard/admin/books/new', label: 'Add a book' },
    can(me, 'libraries.manage') && { to: '/dashboard/admin/libraries', label: 'Manage libraries' },
    can(me, 'users.manage') && { to: '/dashboard/admin/users', label: 'Manage users' },
    can(me, 'transactions.view') && { to: '/dashboard/admin/transactions', label: 'View transactions' },
  ].filter(Boolean) as { to: string; label: string }[]

  return (
    <div>
      <PageHeader title="Administration" subtitle={`Signed in as ${me ? ROLE_LABELS[me.role] : ''}`} />
      {showReports && (
        <AsyncView state={report}>
          {(r) => r && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
              <StatCard label="Published books" value={r.publishedBooks} hint={`${r.draftBooks} drafts`} icon={<BookOpen size={18} />} />
              <StatCard label="Active libraries" value={r.activeLibraries} hint={`${r.activeSubscriptions} active subscriptions`} icon={<Building2 size={18} />} />
              <StatCard label="Users" value={r.totalUsers} hint={`${r.individualUsers} individual readers`} icon={<Users size={18} />} />
              <StatCard label="Revenue (30 days)" value={money(r.revenue30d)} hint={`${r.booksSold30d} books sold`} icon={<CreditCard size={18} />} />
            </div>
          )}
        </AsyncView>
      )}
      {links.length > 0 && (
        <Card title="Quick actions">
          <div className="flex flex-wrap gap-3">{links.map((l) => <Link key={l.to} to={l.to} className="btn-secondary text-sm">{l.label}</Link>)}</div>
        </Card>
      )}
      {!showReports && links.length === 0 && <EmptyState title="No permissions assigned" message="Ask a super administrator to grant you permissions." />}
    </div>
  )
}

// ---------------------------------------------------------------- libraries
export function AdminLibrariesPage() {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const libraries = useAsync(() => adminApi.libraries({ search: query, status, page, pageSize: 25 }), [query, status, page])
  const [creating, setCreating] = useState(false)
  const [managing, setManaging] = useState<AdminLibrary | null>(null)

  return (
    <div>
      <PageHeader title="Libraries" subtitle="Institutions, their administrators and subscriptions." actions={<Button onClick={() => setCreating(true)}><Plus size={16} /> New library</Button>} />
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <SearchBar value={search} onChange={setSearch} onSubmit={() => { setPage(1); setQuery(search.trim()) }} placeholder="Library name, email or city" />
        <Select aria-label="Status" className="sm:w-48" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }}>
          <option value="">All statuses</option>{['active', 'pending', 'suspended', 'inactive', 'rejected'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
      </div>
      <AsyncView state={libraries} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No libraries" action={<Button onClick={() => setCreating(true)}>Create a library</Button>} />}>
        {(d) => (
          <>
            <Table head={['Library', 'Location', 'Members', 'Subscription', 'Status', '']}>
              {d.items.map((l) => (
                <tr key={l.id}>
                  <Td><p className="font-medium text-brown-dark">{l.name}</p><p className="text-xs text-charcoal-500">{l.email ?? '—'}</p></Td>
                  <Td>{[l.city, l.province].filter(Boolean).join(', ') || '—'}</Td>
                  <Td>{l.memberCount}</Td>
                  <Td>{l.subscription ? <span className="text-sm">{l.subscription.planName} · until {date(l.subscription.endDate)}</span> : <span className="text-charcoal-400">None</span>}</Td>
                  <Td><Badge value={l.status} /></Td>
                  <Td className="text-right"><Button size="sm" variant="ghost" onClick={() => setManaging(l)}>Manage</Button></Td>
                </tr>
              ))}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
      <CreateLibraryModal open={creating} onClose={() => setCreating(false)} onCreated={libraries.reload} />
      {managing && <ManageLibraryModal library={managing} onClose={() => setManaging(null)} onChanged={(l) => { setManaging(l); libraries.reload() }} />}
    </div>
  )
}

function CreateLibraryModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const blank = { name: '', email: '', phone: '', province: '', city: '', address: '', adminEmail: '', adminFirstName: '', adminLastName: '' }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setBusy(true)
    setError(null)
    const n = (v: string) => v.trim() || null
    try {
      await adminApi.createLibrary({ name: form.name.trim(), email: n(form.email), phone: n(form.phone), province: n(form.province), city: n(form.city), address: n(form.address), adminEmail: n(form.adminEmail), adminFirstName: n(form.adminFirstName), adminLastName: n(form.adminLastName) })
      toast.success(form.adminEmail ? `Library created and ${form.adminEmail} invited as administrator.` : 'Library created.')
      setForm(blank)
      onCreated()
      onClose()
    } catch (e) {
      setError(toApiError(e).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal wide open={open} onClose={onClose} title="New library"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={form.name.trim().length < 2} onClick={save}>Create library</Button></>}>
      <div className="space-y-4">
        <Field label="Library name">{(id) => <Input id={id} value={form.name} onChange={set('name')} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email">{(id) => <Input id={id} type="email" value={form.email} onChange={set('email')} />}</Field>
          <Field label="Phone">{(id) => <Input id={id} value={form.phone} onChange={set('phone')} />}</Field>
          <Field label="City">{(id) => <Input id={id} value={form.city} onChange={set('city')} />}</Field>
          <Field label="Province">{(id) => <Input id={id} value={form.province} onChange={set('province')} />}</Field>
        </div>
        <Field label="Address">{(id) => <Input id={id} value={form.address} onChange={set('address')} />}</Field>
        <div className="rounded-xl border border-brown-border/60 bg-brown-warm p-4 space-y-3">
          <p className="text-sm font-semibold text-brown-dark">Library administrator (optional)</p>
          <p className="text-xs text-charcoal-500">They receive an invitation email to set a password, and are given the library administrator role.</p>
          <Field label="Administrator email">{(id) => <Input id={id} type="email" value={form.adminEmail} onChange={set('adminEmail')} />}</Field>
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

function ManageLibraryModal({ library, onClose, onChanged }: { library: AdminLibrary; onClose: () => void; onChanged: (l: AdminLibrary) => void }) {
  const plans = useAsync(() => catalogueApi.plans(), [])
  const today = new Date()
  const [grant, setGrant] = useState({ planId: '', startDate: isoDay(today), endDate: isoDay(new Date(today.getFullYear() + 1, today.getMonth(), today.getDate())) })
  const [admin, setAdmin] = useState({ email: '', firstName: '', lastName: '' })
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [statusTarget, setStatusTarget] = useState<string | null>(null)

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    setError(null)
    try { await fn() } catch (e) { setError(toApiError(e).message) } finally { setBusy(null) }
  }

  return (
    <Modal wide open onClose={onClose} title={library.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span>Status: <Badge value={library.status} /></span>
          {['active', 'suspended', 'inactive', 'rejected'].filter((s) => s !== library.status).map((s) => (
            <Button key={s} size="sm" variant={s === 'active' ? 'primary' : 'secondary'} onClick={() => setStatusTarget(s)}>{s === 'active' ? 'Activate' : titleCase(s)}</Button>
          ))}
        </div>
        <div className="rounded-xl border border-brown-border/60 p-4">
          <p className="font-semibold text-brown-dark text-sm mb-1">Record a subscription</p>
          <p className="text-xs text-charcoal-500 mb-3">For subscriptions paid outside the platform (e.g. invoice or EFT). It is logged in the audit trail.{library.subscription ? ` Current: ${library.subscription.planName} until ${date(library.subscription.endDate)}.` : ''}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Plan">{(id) => (
              <Select id={id} value={grant.planId} onChange={(e) => setGrant({ ...grant, planId: e.target.value })}>
                <option value="">Select…</option>{plans.data?.filter((p) => p.type === 'library').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            )}</Field>
            <Field label="Start">{(id) => <Input id={id} type="date" value={grant.startDate} onChange={(e) => setGrant({ ...grant, startDate: e.target.value })} />}</Field>
            <Field label="End">{(id) => <Input id={id} type="date" value={grant.endDate} onChange={(e) => setGrant({ ...grant, endDate: e.target.value })} />}</Field>
          </div>
          <Button size="sm" className="mt-3" disabled={!grant.planId} loading={busy === 'grant'}
            onClick={() => run('grant', async () => { onChanged(await adminApi.grantSubscription(library.id, grant)); toast.success('Subscription recorded.') })}>Save subscription</Button>
        </div>
        <div className="rounded-xl border border-brown-border/60 p-4">
          <p className="font-semibold text-brown-dark text-sm mb-1">Assign a library administrator</p>
          <p className="text-xs text-charcoal-500 mb-3">New people get an invitation email. Staff accounts cannot be assigned.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Email">{(id) => <Input id={id} type="email" value={admin.email} onChange={(e) => setAdmin({ ...admin, email: e.target.value })} />}</Field>
            <Field label="First name">{(id) => <Input id={id} value={admin.firstName} onChange={(e) => setAdmin({ ...admin, firstName: e.target.value })} />}</Field>
            <Field label="Last name">{(id) => <Input id={id} value={admin.lastName} onChange={(e) => setAdmin({ ...admin, lastName: e.target.value })} />}</Field>
          </div>
          <Button size="sm" className="mt-3" disabled={!admin.email} loading={busy === 'admin'}
            onClick={() => run('admin', async () => { await adminApi.assignLibraryAdmin(library.id, { email: admin.email.trim(), firstName: admin.firstName || undefined, lastName: admin.lastName || undefined }); setAdmin({ email: '', firstName: '', lastName: '' }); toast.success('Library administrator assigned.') })}>Assign administrator</Button>
        </div>
        <FormError message={error} />
      </div>
      <ConfirmDialog open={!!statusTarget} onClose={() => setStatusTarget(null)} danger={statusTarget !== 'active'}
        title={`${statusTarget === 'active' ? 'Activate' : titleCase(statusTarget ?? '')} ${library.name}?`} confirmLabel="Confirm"
        message={statusTarget === 'active' ? 'Members regain access if the library has an active subscription.' : 'All members of this library lose library access immediately. Their personal accounts and purchases are not affected.'}
        onConfirm={async () => {
          try { onChanged(await adminApi.setLibraryStatus(library.id, statusTarget!)); toast.success('Library status updated.') } catch (e) { throw toApiError(e) }
        }} />
    </Modal>
  )
}

// ---------------------------------------------------------------- users
export function AdminUsersPage() {
  const { me } = useAuth()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const users = useAsync(() => adminApi.users({ search: query, role, status, page, pageSize: 25 }), [query, role, status, page])
  const [pending, setPending] = useState<{ user: AdminUser; status: 'active' | 'suspended' } | null>(null)

  const canChange = (u: AdminUser) => u.id !== me?.id && u.role !== 'SUPER_ADMIN' && (isSuperAdmin(me) || (u.role !== 'AMAGOSO_STAFF'))

  return (
    <div>
      <PageHeader title="Users" subtitle="All accounts on the platform." />
      <div className="flex flex-col lg:flex-row gap-3 mb-5">
        <SearchBar value={search} onChange={setSearch} onSubmit={() => { setPage(1); setQuery(search.trim()) }} placeholder="Name or email" />
        <Select aria-label="Role" className="lg:w-56" value={role} onChange={(e) => { setPage(1); setRole(e.target.value) }}>
          <option value="">All roles</option>{(Object.keys(ROLE_LABELS) as ApiRole[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </Select>
        <Select aria-label="Status" className="lg:w-44" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }}>
          <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="inactive">Inactive</option>
        </Select>
      </div>
      <AsyncView state={users} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No users match" />}>
        {(d) => (
          <>
            <Table head={['Name', 'Email', 'Role', 'Libraries', 'Status', 'Joined', '']}>
              {d.items.map((u) => (
                <tr key={u.id}>
                  <Td className="font-medium text-brown-dark">{u.name}</Td>
                  <Td>{u.email}</Td>
                  <Td>{ROLE_LABELS[u.role]}</Td>
                  <Td className="text-xs">{u.memberships.length ? u.memberships.map((m) => m.libraryName).join(', ') : '—'}</Td>
                  <Td><Badge value={u.status} /></Td>
                  <Td>{date(u.createdAt)}</Td>
                  <Td className="text-right whitespace-nowrap">
                    {canChange(u) && (u.status === 'active'
                      ? <Button size="sm" variant="secondary" onClick={() => setPending({ user: u, status: 'suspended' })}>Suspend</Button>
                      : <Button size="sm" variant="secondary" onClick={() => setPending({ user: u, status: 'active' })}>Activate</Button>)}
                  </Td>
                </tr>
              ))}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
      <ConfirmDialog open={!!pending} onClose={() => setPending(null)} danger={pending?.status === 'suspended'}
        title={pending?.status === 'suspended' ? `Suspend ${pending?.user.name}?` : `Reactivate ${pending?.user.name}?`}
        confirmLabel={pending?.status === 'suspended' ? 'Suspend account' : 'Reactivate'}
        message={pending?.status === 'suspended' ? 'They are signed out and cannot sign in or read until reactivated. Nothing is deleted.' : 'They can sign in again with their existing password.'}
        onConfirm={async () => {
          try { await adminApi.setUserStatus(pending!.user.id, pending!.status) } catch (e) { throw toApiError(e) }
          toast.success('Account updated.')
          users.reload()
        }} />
    </div>
  )
}

// ---------------------------------------------------------------- transactions
export function AdminTransactionsPage() {
  const [filters, setFilters] = useState({ search: '', status: '', purpose: '', from: '', to: '' })
  const [applied, setApplied] = useState(filters)
  const [page, setPage] = useState(1)
  const tx = useAsync(() => adminApi.transactions({ ...applied, page, pageSize: 50 }), [applied, page])
  return (
    <div>
      <PageHeader title="Transactions" subtitle="Every payment attempt and its verified outcome." />
      <form onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(filters) }} className="grid gap-3 md:grid-cols-6 mb-5">
        <Input className="md:col-span-2" placeholder="Reference, email, book or library" aria-label="Search" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <Select aria-label="Status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All statuses</option>{['pending', 'successful', 'failed', 'cancelled', 'refunded'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
        <Select aria-label="Type" value={filters.purpose} onChange={(e) => setFilters({ ...filters, purpose: e.target.value })}>
          <option value="">All types</option><option value="book_purchase">Book purchase</option><option value="library_subscription">Library subscription</option>
        </Select>
        <Input type="date" aria-label="From" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
        <div className="flex gap-2"><Input type="date" aria-label="To" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /><Button type="submit" size="sm">Apply</Button></div>
      </form>
      <AsyncView state={tx} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No transactions" icon={<CreditCard size={32} />} />}>
        {(d) => (
          <>
            <Table head={['Date', 'Reference', 'Type', 'Customer', 'Item', 'Amount', 'Status']}>
              {d.items.map((t) => (
                <tr key={t.id}>
                  <Td className="whitespace-nowrap">{dateTime(t.createdAt)}</Td>
                  <Td className="font-mono text-xs">{t.reference ?? '—'}</Td>
                  <Td>{t.purpose === 'book_purchase' ? 'Book' : t.purpose === 'library_subscription' ? 'Subscription' : '—'}</Td>
                  <Td className="text-xs">{t.userEmail ?? '—'}{t.libraryName ? <><br /><span className="text-charcoal-400">{t.libraryName}</span></> : null}</Td>
                  <Td className="text-xs">{t.bookTitle ?? '—'}</Td>
                  <Td>{money(t.amount, t.currency)}</Td>
                  <Td><Badge value={t.status} />{t.failureReason && <p className="text-xs text-charcoal-400 mt-0.5">{t.failureReason}</p>}</Td>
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

// ---------------------------------------------------------------- reports & audit
export function AdminReportsPage() {
  const report = useAsync(() => adminApi.reports(), [])
  return (
    <div>
      <PageHeader title="Reports" subtitle="Platform performance." />
      <AsyncView state={report}>
        {(r) => {
          const max = Math.max(1, ...r.revenueByMonth.map((m) => m.bookSales + m.subscriptions))
          return (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Revenue (30 days)" value={money(r.revenue30d)} />
                <StatCard label="Revenue (all time)" value={money(r.revenueAllTime)} />
                <StatCard label="Books sold (30 days)" value={r.booksSold30d} />
                <StatCard label="Reading sessions (30 days)" value={r.readingSessions30d} />
              </div>
              <Card title="Revenue by month">
                {r.revenueByMonth.length === 0 ? <p className="text-sm text-charcoal-500">No revenue yet.</p> : (
                  <>
                    <div className="flex items-end gap-2 h-48" role="img" aria-label="Monthly revenue chart">
                      {r.revenueByMonth.map((m) => (
                        <div key={m.month} className="flex-1 flex flex-col justify-end items-center gap-1 h-full" title={`${m.month}: books ${money(m.bookSales)}, subscriptions ${money(m.subscriptions)}`}>
                          <div className="w-full rounded-t bg-brown-rich" style={{ height: `${(m.subscriptions / max) * 100}%` }} />
                          <div className="w-full bg-gold-400" style={{ height: `${(m.bookSales / max) * 100}%` }} />
                          <span className="text-[10px] text-charcoal-400 mt-1">{m.month.slice(5)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex gap-4 text-xs text-charcoal-500"><span><span className="inline-block w-3 h-3 bg-gold-400 mr-1 align-middle" />Book sales</span><span><span className="inline-block w-3 h-3 bg-brown-rich mr-1 align-middle" />Subscriptions</span></div>
                  </>
                )}
              </Card>
              <Card title="Most read books (30 days)">
                {r.topBooks.length === 0 ? <p className="text-sm text-charcoal-500">No reading yet.</p> : <ol className="space-y-1.5 text-sm">{r.topBooks.map((b, i) => <li key={b.bookId} className="flex justify-between"><span><span className="text-charcoal-400 mr-2">{i + 1}.</span>{b.title}</span><span className="text-charcoal-500">{b.sessions}</span></li>)}</ol>}
              </Card>
            </div>
          )
        }}
      </AsyncView>
    </div>
  )
}

export function AdminAuditPage() {
  const [action, setAction] = useState('')
  const [applied, setApplied] = useState('')
  const [page, setPage] = useState(1)
  const audit = useAsync(() => adminApi.audit({ action: applied, page, pageSize: 50 }), [applied, page])
  return (
    <div>
      <PageHeader title="Audit log" subtitle="Administrative and payment events." />
      <div className="flex gap-3 mb-5">
        <SearchBar value={action} onChange={setAction} onSubmit={() => { setPage(1); setApplied(action.trim()) }} placeholder="Filter by action, e.g. payment, book.published" />
      </div>
      <AsyncView state={audit} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No audit entries" />}>
        {(d) => (
          <>
            <Table head={['When', 'Who', 'Action', 'Details']}>
              {d.items.map((a) => (
                <tr key={a.id}>
                  <Td className="whitespace-nowrap">{dateTime(a.createdAt)}</Td>
                  <Td className="text-xs">{a.userEmail ?? 'System'}</Td>
                  <Td className="font-mono text-xs">{a.action}</Td>
                  <Td className="text-xs text-charcoal-600">{a.description ?? '—'}</Td>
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


