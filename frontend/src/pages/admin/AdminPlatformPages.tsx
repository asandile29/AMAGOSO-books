import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, CreditCard, FileText, Search, Users } from 'lucide-react'
import { adminApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { date, dateTime, money, titleCase } from '@/lib/format'
import { can, canAny, isSuperAdmin, ROLE_LABELS } from '@/lib/roles'
import { useAuth } from '@/store/auth'
import { toast } from '@/store/toast'
import type { AdminUser, ApiRole } from '@/lib/types'
import {
  AsyncView, Badge, Button, Card, ConfirmDialog, EmptyState, Input, PageHeader, Pagination, Select, StatCard, Table, Td,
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

// ---------------------------------------------------------------- content overview
export function AdminOverviewPage() {
  const { me } = useAuth()
  const showReports = can(me, 'reports.view')
  const canBooks = can(me, 'books.manage')
  const report = useAsync(() => (showReports ? adminApi.reports() : Promise.resolve(null)), [showReports])
  const drafts = useAsync(() => (canBooks ? adminApi.books({ status: 'draft', pageSize: 6 }) : Promise.resolve(null)), [canBooks])
  const links = [
    canBooks && { to: '/dashboard/admin/books/new', label: 'Add a book' },
    can(me, 'catalogue.manage') && { to: '/dashboard/admin/collections', label: 'Curate collections' },
    canAny(me, 'support.content', 'support.manage') && { to: '/dashboard/support-desk', label: 'Content support tickets' },
  ].filter(Boolean) as { to: string; label: string }[]

  return (
    <div>
      <PageHeader eyebrow="Content workspace" title={`Good to see you${me?.firstName ? `, ${me.firstName}` : ''}`} subtitle="Prepare, publish and curate the Amagoso catalogue." />
      {showReports && (
        <AsyncView state={report}>
          {(r) => r && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
              <StatCard tone="dark" label="Published books" value={r.publishedBooks} hint={`${r.totalBooks} in the catalogue`} icon={<BookOpen size={18} />} />
              <StatCard label="Drafts" value={r.draftBooks} hint="waiting to be completed" icon={<FileText size={18} />} to={canBooks ? '/dashboard/admin/books' : undefined} />
              <StatCard label="Reading sessions" value={r.readingSessions30d} hint="last 30 days" icon={<Users size={18} />} />
              <StatCard label="Books sold" value={r.booksSold30d} hint="last 30 days" icon={<CreditCard size={18} />} />
            </div>
          )}
        </AsyncView>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {canBooks ? (
          <Card title="Drafts in progress" actions={<Link to="/dashboard/admin/books" className="text-sm text-gold-700 hover:text-brown-dark">All books</Link>}>
            <AsyncView state={drafts} isEmpty={(d) => !d || d.items.length === 0} empty={<p className="text-sm text-charcoal-500">No drafts — every book is published or archived.</p>}>
              {(d) => d && (
                <ul className="divide-y divide-sand/70">
                  {d.items.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-medium text-brown-dark truncate">{b.title}</p>
                        <p className="text-xs text-charcoal-500">{b.publishBlockers.length ? `Still needs: ${b.publishBlockers.join(', ')}` : 'Ready to publish'}</p>
                      </div>
                      <Link to={`/dashboard/admin/books/${b.id}`} className="text-sm text-gold-700 hover:text-brown-dark shrink-0">Open</Link>
                    </li>
                  ))}
                </ul>
              )}
            </AsyncView>
          </Card>
        ) : <div />}
        {links.length > 0 && (
          <Card title="Shortcuts">
            <div className="flex flex-col gap-2">{links.map((l) => <Link key={l.to} to={l.to} className="btn-secondary text-sm !justify-start">{l.label}</Link>)}</div>
          </Card>
        )}
      </div>
      {!showReports && links.length === 0 && <EmptyState title="No permissions assigned yet" message="Ask a super administrator to grant you content permissions." />}
    </div>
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

  const employeeRoles: ApiRole[] = ['SUPER_ADMIN', 'AMAGOSO_STAFF', 'LIBRARY_OPERATIONS_ADMIN']
  const canChange = (u: AdminUser) => u.id !== me?.id && u.role !== 'SUPER_ADMIN' && (isSuperAdmin(me) || !employeeRoles.includes(u.role))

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


