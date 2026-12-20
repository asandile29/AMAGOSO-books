import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, BookOpen, Clock, CreditCard, Mail, Search, UserPlus, Users } from 'lucide-react'
import { libraryAdminApi, paymentsApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { goToCheckout } from '@/lib/checkout'
import { date, dateTime, duration, money } from '@/lib/format'
import { toast } from '@/store/toast'
import type { Invoice, LibraryForm, Member, Plan } from '@/lib/types'
import {
  AsyncView, Badge, Button, Card, ConfirmDialog, DefinitionList, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Pagination, Select,
  SkeletonRows, StatCard, Table, Td,
} from '@/components/ui'

function SubscriptionWarning({ endDate, status }: { endDate?: string | null; status?: string }) {
  if ((status === 'active' || status === 'trial') && endDate) {
    const days = Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000)
    if (days > 14) return null
    return <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Your {status === 'trial' ? 'trial' : 'subscription'} ends on {date(endDate)}. <Link to="/dashboard/library-admin/subscription" className="underline">Renew to keep members reading.</Link></div>
  }
  return <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">Your library has no active subscription, so members cannot read. <Link to="/dashboard/library-admin/subscription" className="underline">Manage subscription</Link></div>
}

export function LibraryOverviewPage() {
  const state = useAsync(() => libraryAdminApi.overview(), [])
  return (
    <div>
      <AsyncView state={state}>
        {(o) => (
          <>
            <PageHeader eyebrow="Librarian workspace" title={o.library.name} subtitle={[o.library.city, o.library.province].filter(Boolean).join(', ') || 'Library dashboard'}
              actions={<Link to="/dashboard/library-admin/members" className="btn-primary text-sm !py-2.5">Manage members</Link>} />
            <SubscriptionWarning endDate={o.subscription?.endDate} status={o.subscription?.status} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
              <StatCard tone="dark" label="Active members" value={o.report.activeMembers} hint={o.subscription?.maxUsers ? `of ${o.subscription.maxUsers} allowed` : undefined} icon={<Users size={18} />} />
              <StatCard label="Pending invitations" value={o.pendingInvitations} icon={<Mail size={18} />} />
              <StatCard label="Reading sessions (30 days)" value={o.report.readingSessions30d} icon={<BookOpen size={18} />} />
              <StatCard label="Minutes read (30 days)" value={o.report.minutesRead30d} icon={<Clock size={18} />} />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Subscription">
                {o.subscription ? (
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div><dt className="text-charcoal-400">Plan</dt><dd className="text-charcoal-700">{o.subscription.planName}</dd></div>
                    <div><dt className="text-charcoal-400">Status</dt><dd><Badge value={o.subscription.status} /></dd></div>
                    <div><dt className="text-charcoal-400">Started</dt><dd className="text-charcoal-700">{date(o.subscription.startDate)}</dd></div>
                    <div><dt className="text-charcoal-400">Ends</dt><dd className="text-charcoal-700">{date(o.subscription.endDate)}</dd></div>
                  </dl>
                ) : <p className="text-sm text-charcoal-500">No active subscription.</p>}
              </Card>
              <Card title="Most read (30 days)">
                {o.report.topBooks.length === 0 ? <p className="text-sm text-charcoal-500">No reading activity yet.</p> : (
                  <ol className="space-y-2 text-sm">{o.report.topBooks.map((b, i) => <li key={b.bookId} className="flex justify-between"><span><span className="text-charcoal-400 mr-2">{i + 1}.</span>{b.title}</span><span className="text-charcoal-500">{b.sessions} sessions</span></li>)}</ol>
                )}
              </Card>
            </div>
          </>
        )}
      </AsyncView>
    </div>
  )
}

export function MembersPage() {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const members = useAsync(() => libraryAdminApi.members({ search: query, status, page, pageSize: 25 }), [query, status, page])
  const [inviteOpen, setInviteOpen] = useState(false)
  const [pending, setPending] = useState<{ member: Member; action: 'suspend' | 'activate' | 'remove' } | null>(null)
  const [viewing, setViewing] = useState<Member | null>(null)

  const runAction = async () => {
    if (!pending) return
    const { member, action } = pending
    try {
      if (action === 'remove') await libraryAdminApi.removeMember(member.membershipId)
      else await libraryAdminApi.setMemberStatus(member.membershipId, action === 'suspend' ? 'suspended' : 'active')
    } catch (e) {
      throw toApiError(e)
    }
    toast.success(action === 'remove' ? `${member.name} was removed from the library.` : action === 'suspend' ? `${member.name} is suspended.` : `${member.name} is active again.`)
    members.reload()
  }

  return (
    <div>
      <PageHeader eyebrow="Librarian workspace" title="Members" subtitle="People who read through your library. Removing someone ends their library access only — their Amagoso account stays." actions={<Button onClick={() => setInviteOpen(true)}><UserPlus size={16} /> Invite member</Button>} />
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()) }} className="flex flex-1 rounded-lg border border-brown-border bg-white overflow-hidden" role="search">
          <label htmlFor="member-search" className="sr-only">Search members</label>
          <input id="member-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" className="flex-1 px-3 py-2 text-sm focus:outline-none" />
          <button className="px-3 text-brown-dark" aria-label="Search"><Search size={17} /></button>
        </form>
        <Select aria-label="Status" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }} className="sm:w-48">
          <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="inactive">Inactive</option>
        </Select>
      </div>
      <AsyncView state={members} isEmpty={(d) => d.items.length === 0}
        empty={<EmptyState title={query || status ? 'No members match' : 'No members yet'} message={query || status ? undefined : 'Invite your first readers by email.'} action={!query && !status ? <Button onClick={() => setInviteOpen(true)}>Invite member</Button> : undefined} />}>
        {(d) => (
          <>
            <Table head={['Name', 'Email', 'Role', 'Status', 'Joined', 'Last read', '']}>
              {d.items.map((m) => {
                const isAdmin = m.role === 'LibraryAdmin'
                return (
                  <tr key={m.membershipId}>
                    <Td><button className="font-medium text-brown-dark hover:underline text-left" onClick={() => setViewing(m)}>{m.name}</button></Td>
                    <Td>{m.email}</Td>
                    <Td>{isAdmin ? 'Administrator' : 'Member'}</Td>
                    <Td><Badge value={m.status} /></Td>
                    <Td>{date(m.joinedAt)}</Td>
                    <Td>{date(m.lastReadAt)}</Td>
                    <Td className="whitespace-nowrap text-right">
                      {!isAdmin && (
                        <div className="flex justify-end gap-2">
                          {m.status === 'active'
                            ? <Button size="sm" variant="secondary" onClick={() => setPending({ member: m, action: 'suspend' })}>Suspend</Button>
                            : <Button size="sm" variant="secondary" onClick={() => setPending({ member: m, action: 'activate' })}>Activate</Button>}
                          <Button size="sm" variant="ghost" onClick={() => setPending({ member: m, action: 'remove' })}>Remove</Button>
                        </div>
                      )}
                    </Td>
                  </tr>
                )
              })}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} onInvited={() => members.reload()} />
      {viewing && <MemberDetailModal member={viewing} onClose={() => setViewing(null)} />}
      <ConfirmDialog open={!!pending} onClose={() => setPending(null)} onConfirm={runAction} danger={pending?.action !== 'activate'}
        title={pending?.action === 'remove' ? 'Remove member?' : pending?.action === 'suspend' ? 'Suspend member?' : 'Activate member?'}
        confirmLabel={pending?.action === 'remove' ? 'Remove' : pending?.action === 'suspend' ? 'Suspend' : 'Activate'}
        message={pending?.action === 'remove'
          ? <>Remove <strong>{pending?.member.name}</strong> from your library? They lose library access immediately. Their personal account and any books they bought are not affected.</>
          : pending?.action === 'suspend'
            ? <>Suspend <strong>{pending?.member.name}</strong>? They will not be able to read library books until reactivated.</>
            : <>Restore library access for <strong>{pending?.member.name}</strong>?</>} />
    </div>
  )
}

function InviteModal({ open, onClose, onInvited }: { open: boolean; onClose: () => void; onInvited: () => void }) {
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await libraryAdminApi.invite({ email: form.email.trim(), firstName: form.firstName.trim() || undefined, lastName: form.lastName.trim() || undefined })
      toast.success(res.message || `Invitation created for ${form.email}.`)
      setForm({ email: '', firstName: '', lastName: '' })
      onInvited()
      onClose()
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Invite a member"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => submit()} disabled={!form.email}>Send invitation</Button></>}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-charcoal-500">The person sees your invitation when they sign in to Amagoso with this email (or register with it). They join your library only once they accept. Pending invitations count towards your member limit.</p>
        <Field label="Email">{(id) => <Input id={id} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name">{(id) => <Input id={id} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />}</Field>
          <Field label="Last name">{(id) => <Input id={id} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />}</Field>
        </div>
        <FormError message={error} />
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

export function InvitationsPage() {
  const invitations = useAsync(() => libraryAdminApi.invitations(), [])
  const [revoking, setRevoking] = useState<string | null>(null)
  return (
    <div>
      <PageHeader eyebrow="Librarian workspace" title="Invitations" subtitle="People you've invited. They join only when they accept." />
      <AsyncView state={invitations} empty={<EmptyState title="No invitations" message="Invite members from the Members page." icon={<Mail size={32} />} action={<Link to="/dashboard/library-admin/members" className="btn-secondary text-sm">Go to members</Link>} />}>
        {(d) => (
          <Table head={['Email', 'Status', 'Sent', 'Expires', '']}>
            {d.map((i) => (
              <tr key={i.id}>
                <Td className="font-medium text-brown-dark">{i.email}{i.role === 'library_admin' && <span className="block text-xs text-charcoal-400">Librarian invitation</span>}</Td>
                <Td><Badge value={i.status} /></Td>
                <Td>{date(i.lastSentAt ?? i.createdAt)}{i.sendCount > 1 && <span className="block text-xs text-charcoal-400">sent {i.sendCount}×</span>}</Td>
                <Td>{date(i.expiresAt)}</Td>
                <Td className="text-right whitespace-nowrap">{i.status === 'pending' && i.role !== 'library_admin' && <>
                  <Button size="sm" variant="ghost" onClick={async () => { try { const r = await libraryAdminApi.resendInvitation(i.id); toast.success(r.message || 'Invitation resent.'); invitations.reload() } catch (e) { toast.error(toApiError(e).message) } }}>Resend</Button>
                  <Button size="sm" variant="ghost" onClick={() => setRevoking(i.id)}>Revoke</Button>
                </>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>
      <ConfirmDialog open={!!revoking} onClose={() => setRevoking(null)} title="Revoke invitation?" confirmLabel="Revoke" danger
        message="The invitation will be cancelled. If the person already joined, remove them from the Members page instead."
        onConfirm={async () => {
          try { await libraryAdminApi.revokeInvitation(revoking!) } catch (e) { throw toApiError(e) }
          toast.success('Invitation revoked.')
          invitations.reload()
        }} />
    </div>
  )
}

export function SubscriptionPage() {
  const state = useAsync(() => libraryAdminApi.subscription(), [])
  const [buying, setBuying] = useState<Plan | null>(null)
  const [paying, setPaying] = useState<Invoice | null>(null)
  const buy = async () => {
    try {
      goToCheckout(await paymentsApi.subscribeLibrary(buying!.id))
    } catch (e) {
      throw toApiError(e)
    }
  }
  return (
    <div>
      <PageHeader eyebrow="Librarian workspace" title="Subscription & invoices" subtitle="Your plan, member limit, invoices and payments." />
      <AsyncView state={state}>
        {(s) => (
          <div className="space-y-6">
            {(!s.current || !['active', 'trial'].includes(s.current.status)) && <SubscriptionWarning status={s.current?.status} />}
            {s.invoices.some((i) => ['pending', 'overdue'].includes(i.status)) && <div className="rounded-2xl border border-copper-200 bg-copper-50 px-4 py-3 text-sm text-copper-800">You have an unpaid invoice. Pay online below, or pay by EFT using the invoice number as your reference.</div>}
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="Current plan" value={s.current?.planName ?? 'None'} hint={s.current ? `${date(s.current.startDate)} – ${date(s.current.endDate)}` : undefined} icon={<CreditCard size={18} />} />
              <StatCard label="Members" value={s.memberLimit ? `${s.memberCount} / ${s.memberLimit}` : s.memberCount} icon={<Users size={18} />} />
              <StatCard label="Status" value={s.current ? <Badge value={s.current.status} /> : '—'} />
            </div>
            <Card title={s.current ? 'Renew or change plan' : 'Choose a plan'}>
              {s.availablePlans.length === 0 ? <p className="text-sm text-charcoal-500">No library plans are available yet. Contact Amagoso to arrange your subscription.</p> : (
                <div className="grid gap-4 md:grid-cols-2">
                  {s.availablePlans.map((p) => (
                    <div key={p.id} className="rounded-xl border border-brown-border/60 p-5">
                      <p className="font-display text-lg text-brown-dark">{p.name}</p>
                      {p.description && <p className="text-sm text-charcoal-500 mt-1">{p.description}</p>}
                      <p className="mt-3 text-sm text-charcoal-700">{p.price > 0 ? <><strong>{money(p.price, p.currency)}</strong> per {p.billingInterval === 'yearly' ? 'year' : p.billingInterval === 'quarterly' ? 'quarter' : 'month'}</> : 'Pricing arranged with Amagoso'}{p.maxUsers ? ` · up to ${p.maxUsers} members` : ''}</p>
                      {p.price > 0
                        ? <Button className="mt-4" size="sm" onClick={() => setBuying(p)}>{s.current?.status === 'active' && s.current.planName === p.name ? 'Renew' : 'Subscribe'}</Button>
                        : <Link className="mt-4 inline-block text-sm text-gold-700 underline" to="/dashboard/support">Ask Amagoso for a quote</Link>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card title="Invoices">
              {s.invoices.length === 0 ? <p className="text-sm text-charcoal-500">No invoices yet.</p> : (
                <Table head={['Invoice', 'For', 'Amount', 'Due', 'Status', '']}>
                  {s.invoices.map((i) => (
                    <tr key={i.id}>
                      <Td className="font-mono text-xs">{i.invoiceNumber}</Td>
                      <Td className="text-xs">{i.description ?? i.planName}{i.periodStart && <span className="block text-charcoal-400">{date(i.periodStart)} – {date(i.periodEnd)}</span>}</Td>
                      <Td>{money(i.amount, i.currency)}</Td>
                      <Td>{date(i.dueDate)}</Td>
                      <Td><Badge value={i.isOverdue && i.status === 'pending' ? 'overdue' : i.status} /></Td>
                      <Td className="text-right">{['pending', 'overdue'].includes(i.status) && <Button size="sm" onClick={() => setPaying(i)}>Pay online</Button>}</Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
            <Card title="Payment history">
              {s.payments.length === 0 ? <p className="text-sm text-charcoal-500">No payments yet.</p> : (
                <Table head={['Reference', 'Amount', 'Status', 'Date']}>
                  {s.payments.map((p) => <tr key={p.paymentId}><Td className="font-mono text-xs">{p.reference}</Td><Td>{money(p.amount, p.currency)}</Td><Td><Badge value={p.status} /></Td><Td>{date(p.paidAt ?? p.createdAt)}</Td></tr>)}
                </Table>
              )}
            </Card>
          </div>
        )}
      </AsyncView>
      <ConfirmDialog open={!!buying} onClose={() => setBuying(null)} onConfirm={buy} confirmLabel="Continue to payment"
        title={`Subscribe to ${buying?.name ?? ''}`}
        message={<>You'll pay <strong>{buying ? money(buying.price, buying.currency) : ''}</strong> for one {buying?.billingInterval === 'yearly' ? 'year' : buying?.billingInterval === 'quarterly' ? 'quarter' : 'month'}. If you already have an active subscription on this plan, it is extended from its end date. Access updates once the payment is confirmed.</>} />
      <ConfirmDialog open={!!paying} onClose={() => setPaying(null)} confirmLabel="Continue to payment" title={`Pay ${paying?.invoiceNumber ?? ''}`}
        onConfirm={async () => { try { goToCheckout(await paymentsApi.payInvoice(paying!.id)) } catch (e) { throw toApiError(e) } }}
        message={<>You'll pay <strong>{paying ? money(paying.amount, paying.currency) : ''}</strong>. The invoice is marked paid and your subscription updated only after the payment provider confirms the payment.</>} />
    </div>
  )
}

export function ActivityPage() {
  const [page, setPage] = useState(1)
  const state = useAsync(() => libraryAdminApi.activity(page), [page])
  return (
    <div>
      <PageHeader title="Reading activity" subtitle="Recent reading sessions by your members." />
      <AsyncView state={state} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No reading activity yet" icon={<BookOpen size={32} />} />}>
        {(d) => (
          <>
            <Table head={['Member', 'Book', 'Started', 'Time', 'Finished']}>
              {d.items.map((a, i) => <tr key={`${a.userId}-${a.startedAt}-${i}`}><Td className="font-medium text-brown-dark">{a.memberName}</Td><Td>{a.bookTitle}</Td><Td>{dateTime(a.startedAt)}</Td><Td>{duration(a.durationSeconds)}</Td><Td>{a.completed ? 'Yes' : '—'}</Td></tr>)}
            </Table>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </>
        )}
      </AsyncView>
    </div>
  )
}

export function LibraryReportsPage() {
  const state = useAsync(() => libraryAdminApi.reports(), [])
  return (
    <div>
      <PageHeader title="Reports" subtitle="The last 30 days." />
      <AsyncView state={state}>
        {(r) => (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Active members" value={r.activeMembers} hint={`${r.totalMembers} total`} icon={<Users size={18} />} />
              <StatCard label="Readers" value={r.distinctReaders30d} hint="members who read" icon={<BarChart3 size={18} />} />
              <StatCard label="Sessions" value={r.readingSessions30d} icon={<BookOpen size={18} />} />
              <StatCard label="Minutes read" value={r.minutesRead30d} icon={<Clock size={18} />} />
            </div>
            <Card title="Most read books">
              {r.topBooks.length === 0 ? <p className="text-sm text-charcoal-500">No reading yet in this period.</p> : (
                <ul className="space-y-3">
                  {r.topBooks.map((b) => {
                    const max = r.topBooks[0].sessions || 1
                    return (
                      <li key={b.bookId}>
                        <div className="flex justify-between text-sm"><span className="text-charcoal-700">{b.title}</span><span className="text-charcoal-500">{b.sessions}</span></div>
                        <div className="mt-1 h-2 rounded-full bg-brown-ivory"><div className="h-2 rounded-full bg-gold-500" style={{ width: `${(b.sessions / max) * 100}%` }} /></div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </div>
        )}
      </AsyncView>
    </div>
  )
}

export function LibraryProfilePage() {
  const state = useAsync(() => libraryAdminApi.profile(), [])
  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="Library profile" subtitle="Shown to Amagoso staff and on the partner libraries page." />
      {state.loading && !state.data ? <SkeletonRows /> : state.error ? <ErrorState error={state.error} onRetry={state.reload} /> : state.data && (
        <LibraryProfileForm initial={state.data} status={state.data.status} />
      )}
    </div>
  )
}

function LibraryProfileForm({ initial, status }: { initial: LibraryForm; status: string }) {
  const [form, setForm] = useState<LibraryForm>({ name: initial.name, email: initial.email ?? '', phone: initial.phone ?? '', province: initial.province ?? '', city: initial.city ?? '', address: initial.address ?? '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof LibraryForm) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await libraryAdminApi.updateProfile({ ...form, email: form.email || null, phone: form.phone || null, province: form.province || null, city: form.city || null, address: form.address || null })
      toast.success('Library profile saved.')
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-charcoal-500">Status: <Badge value={status} /></div>
        <Field label="Library name">{(id) => <Input id={id} required minLength={2} maxLength={160} value={form.name} onChange={set('name')} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email">{(id) => <Input id={id} type="email" value={form.email ?? ''} onChange={set('email')} />}</Field>
          <Field label="Phone">{(id) => <Input id={id} value={form.phone ?? ''} onChange={set('phone')} />}</Field>
          <Field label="City">{(id) => <Input id={id} value={form.city ?? ''} onChange={set('city')} />}</Field>
          <Field label="Province">{(id) => <Input id={id} value={form.province ?? ''} onChange={set('province')} />}</Field>
        </div>
        <Field label="Address">{(id) => <Input id={id} value={form.address ?? ''} onChange={set('address')} />}</Field>
        <FormError message={error} />
        <Button type="submit" loading={busy}>Save</Button>
      </form>
    </Card>
  )
}

function MemberDetailModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const detail = useAsync(() => libraryAdminApi.member(member.membershipId), [member.membershipId])
  const [number, setNumber] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { if (detail.data) setNumber(detail.data.memberNumber ?? '') }, [detail.data])
  const save = async () => {
    setBusy(true); setError(null)
    try { const d = await libraryAdminApi.updateMember(member.membershipId, { memberNumber: number.trim() || null }); detail.setData(() => d); toast.success('Member number saved.') } catch (e) { setError(toApiError(e).message) } finally { setBusy(false) }
  }
  return (
    <Modal wide open onClose={onClose} title={member.name}>
      <AsyncView state={detail}>
        {(d) => (
          <div className="space-y-5">
            <DefinitionList items={[
              { label: 'Email', value: d.member.email }, { label: 'Phone', value: d.phone }, { label: 'Status', value: <Badge value={d.member.status} /> },
              { label: 'Joined', value: date(d.member.joinedAt) }, { label: 'Reading sessions', value: d.readingSessions }, { label: 'Minutes read', value: d.minutesRead },
              { label: 'Books started', value: d.booksStarted }, { label: 'Last read', value: date(d.lastReadAt) },
            ]} />
            <div className="flex items-end gap-2">
              <div className="flex-1"><Field label="Library member number" hint="Your own reference, e.g. a library card number.">{(id) => <Input id={id} maxLength={40} value={number} onChange={(e) => setNumber(e.target.value)} />}</Field></div>
              <Button loading={busy} onClick={save}>Save</Button>
            </div>
            <FormError message={error} />
          </div>
        )}
      </AsyncView>
    </Modal>
  )
}
