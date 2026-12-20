import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Building2, CheckCircle2, CreditCard, Plus, RefreshCw, RotateCcw, Users, XCircle } from 'lucide-react'
import { adminApi, billingApi, operationsApi, superAdminApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { date, dateTime, money } from '@/lib/format'
import { PERMISSION_LABELS, ROLE_LABELS } from '@/lib/roles'
import { useAuth } from '@/store/auth'
import { toast } from '@/store/toast'
import type { AdminUser, ApiRole, PermissionCatalogue, Plan } from '@/lib/types'
import {
  AsyncView, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, Field, FormError, Input, Modal, Notice, PageHeader, Select, StatCard, Table, Td, Textarea,
} from '@/components/ui'

// ---------------------------------------------------------------- platform overview
export function SuperAdminOverviewPage() {
  const { me } = useAuth()
  const report = useAsync(() => adminApi.reports(), [])
  const ops = useAsync(() => operationsApi.dashboard(), [])
  const refunds = useAsync(() => billingApi.refunds({ status: 'requested', pageSize: 5 }), [])
  const health = useAsync(() => superAdminApi.health(), [])
  return (
    <div>
      <PageHeader eyebrow="Platform control" title={`Welcome${me?.firstName ? `, ${me.firstName}` : ''}`} subtitle="The whole platform at a glance: catalogue, customers, money and system health." />
      {health.data && (!health.data.database || !health.data.storageConfigured || !health.data.paymentsConfigured) && (
        <Notice tone="warn">Some services are not fully configured. <Link to="/dashboard/super-admin/health" className="underline">Check system health</Link>.</Notice>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <StatCard tone="dark" label="Published books" value={report.data?.publishedBooks ?? '—'} hint={report.data ? `${report.data.draftBooks} drafts` : undefined} icon={<BookOpen size={18} />} to="/dashboard/admin/books" />
        <StatCard label="Active libraries" value={ops.data?.activeLibraries ?? '—'} hint={ops.data ? `${ops.data.pendingApplications} applications waiting` : undefined} icon={<Building2 size={18} />} to="/dashboard/operations" />
        <StatCard label="Readers" value={report.data?.totalUsers ?? '—'} hint={report.data ? `${report.data.individualUsers} individual` : undefined} icon={<Users size={18} />} to="/dashboard/admin/users" />
        <StatCard label="Revenue (30 days)" value={report.data ? money(report.data.revenue30d) : '—'} hint={ops.data ? `${money(ops.data.outstandingAmount)} outstanding` : undefined} icon={<CreditCard size={18} />} to="/dashboard/operations/billing" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Refunds awaiting your approval" actions={<Link to="/dashboard/operations/refunds" className="text-sm text-gold-700">Refunds</Link>}>
          <AsyncView state={refunds} isEmpty={(d) => d.items.length === 0} empty={<p className="text-sm text-charcoal-500">Nothing to approve.</p>}>
            {(d) => <ul className="divide-y divide-sand/70 text-sm">{d.items.map((r) => <li key={r.id} className="py-2.5 flex justify-between gap-2"><span>{r.libraryName ?? r.customerEmail}<span className="block text-xs text-charcoal-500">{r.reason}</span></span><span className="whitespace-nowrap">{money(r.amount, r.currency)}</span></li>)}</ul>}
          </AsyncView>
        </Card>
        <Card title="Most read (30 days)">
          <AsyncView state={report} isEmpty={(r) => r.topBooks.length === 0} empty={<p className="text-sm text-charcoal-500">No reading yet.</p>}>
            {(r) => <ol className="space-y-1.5 text-sm">{r.topBooks.map((b, i) => <li key={b.bookId} className="flex justify-between"><span><span className="text-charcoal-400 mr-2">{i + 1}.</span>{b.title}</span><span className="text-charcoal-500">{b.sessions}</span></li>)}</ol>}
          </AsyncView>
        </Card>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/dashboard/super-admin/staff" className="btn-secondary text-sm !py-2">Manage staff</Link>
        <Link to="/dashboard/super-admin/plans" className="btn-secondary text-sm !py-2">Plans & pricing</Link>
        <Link to="/dashboard/admin/audit" className="btn-secondary text-sm !py-2"><RotateCcw size={14} /> Audit log</Link>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- staff, roles & permissions
export function StaffPage() {
  const { me } = useAuth()
  const staff = useAsync(async () => {
    const [admins, staffers, ops] = await Promise.all([
      adminApi.users({ role: 'SUPER_ADMIN', pageSize: 200 }), adminApi.users({ role: 'AMAGOSO_STAFF', pageSize: 200 }), adminApi.users({ role: 'LIBRARY_OPERATIONS_ADMIN', pageSize: 200 }),
    ])
    return [...admins.items, ...ops.items, ...staffers.items]
  }, [])
  const permissions = useAsync(() => superAdminApi.permissions(), [])
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [roleUser, setRoleUser] = useState<AdminUser | null>(null)

  return (
    <div>
      <PageHeader eyebrow="Platform control" title="Staff, roles & permissions" subtitle="Company staff look after the catalogue; library operations look after customers and billing. Each role can only hold its own permissions." actions={<Button onClick={() => setCreating(true)}><Plus size={16} /> Add staff member</Button>} />
      <AsyncView state={staff} empty={<EmptyState title="No staff accounts" />}>
        {(d) => (
          <Table head={['Name', 'Email', 'Role', 'Permissions', 'Status', '']}>
            {d.map((u) => (
              <tr key={u.id}>
                <Td className="font-medium text-brown-dark">{u.name}{u.id === me?.id && <span className="ml-2 text-xs text-charcoal-400">(you)</span>}</Td>
                <Td>{u.email}</Td>
                <Td>{ROLE_LABELS[u.role]}</Td>
                <Td className="text-xs max-w-xs">{u.role === 'SUPER_ADMIN' ? 'All permissions' : u.permissions.length ? u.permissions.map((p) => PERMISSION_LABELS[p]?.split(' (')[0] ?? p).join(' · ') : <span className="text-amber-700">None</span>}</Td>
                <Td><Badge value={u.status} /></Td>
                <Td className="text-right whitespace-nowrap">
                  {u.role !== 'SUPER_ADMIN' && <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>Permissions</Button>}
                  {u.id !== me?.id && <Button size="sm" variant="ghost" onClick={() => setRoleUser(u)}>Change role</Button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>

      <Card title="How roles are assigned" className="mt-6">
        <ul className="text-sm text-charcoal-600 space-y-1.5 list-disc pl-5">
          <li>Public registration always creates a reader. Nobody can choose their own role.</li>
          <li>Employees are added here. The person must have registered first unless invitation e-mail is configured on the server.</li>
          <li>Librarians are appointed by Library Operations through a library invitation the person accepts.</li>
          <li>You cannot change your own role, and the last super administrator cannot be demoted.</li>
        </ul>
      </Card>

      <CreateStaffModal open={creating} onClose={() => setCreating(false)} catalogue={permissions.data} onCreated={staff.reload} />
      {editing && <PermissionsModal user={editing} allPermissions={grantable(permissions.data, editing.role)} onClose={() => setEditing(null)} onSaved={staff.reload} />}
      {roleUser && <RoleModal user={roleUser} onClose={() => setRoleUser(null)} onSaved={staff.reload} />}
    </div>
  )
}

type EmployeeRole = 'AMAGOSO_STAFF' | 'LIBRARY_OPERATIONS_ADMIN' | 'SUPER_ADMIN'
const DEFAULTS: Record<string, string[]> = {
  AMAGOSO_STAFF: ['books.manage', 'catalogue.manage', 'reports.view'],
  LIBRARY_OPERATIONS_ADMIN: ['libraries.manage', 'subscriptions.manage', 'billing.manage', 'support.manage', 'reports.view'],
}
/** Mirrors the server: staff get content + shared permissions, operations get operations + shared. */
function grantable(c: PermissionCatalogue | undefined, role: ApiRole): string[] {
  if (!c) return []
  if (role === 'AMAGOSO_STAFF') return [...c.content, ...c.shared]
  if (role === 'LIBRARY_OPERATIONS_ADMIN') return [...c.operations, ...c.shared]
  return []
}

function PermissionChecklist({ all, value, onChange }: { all: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-2">
      {all.map((p) => <div key={p}><Checkbox label={PERMISSION_LABELS[p] ?? p} checked={value.includes(p)} onChange={(on) => onChange(on ? [...value, p] : value.filter((x) => x !== p))} /></div>)}
    </div>
  )
}

function CreateStaffModal({ open, onClose, catalogue, onCreated }: { open: boolean; onClose: () => void; catalogue?: PermissionCatalogue; onCreated: () => void }) {
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '', role: 'AMAGOSO_STAFF' as EmployeeRole, permissions: DEFAULTS.AMAGOSO_STAFF })
  const allPermissions = grantable(catalogue, form.role)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmSuper, setConfirmSuper] = useState(false)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await superAdminApi.createStaff({ email: form.email.trim(), firstName: form.firstName.trim(), lastName: form.lastName.trim() || undefined, role: form.role, permissions: form.role === 'SUPER_ADMIN' ? undefined : form.permissions })
      toast.success(`${form.email} invited as ${ROLE_LABELS[form.role]}.`)
      setForm({ email: '', firstName: '', lastName: '', role: 'AMAGOSO_STAFF', permissions: DEFAULTS.AMAGOSO_STAFF })
      onCreated()
      onClose()
    } catch (e) {
      setError(toApiError(e).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add an employee" wide
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!form.email || !form.firstName} onClick={() => (form.role === 'SUPER_ADMIN' ? setConfirmSuper(true) : submit())}>Send invitation</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-charcoal-500">If this email already has an Amagoso account, it is given the role. Otherwise an invitation e-mail is sent when the server is configured for it; if not, ask the person to register first.</p>
        <Field label="Email">{(id) => <Input id={id} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="First name">{(id) => <Input id={id} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />}</Field>
          <Field label="Last name">{(id) => <Input id={id} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />}</Field>
        </div>
        <Field label="Role">{(id) => (
          <Select id={id} value={form.role} onChange={(e) => { const role = e.target.value as EmployeeRole; setForm({ ...form, role, permissions: DEFAULTS[role] ?? [] }) }}>
            <option value="AMAGOSO_STAFF">Amagoso staff — catalogue & content</option><option value="LIBRARY_OPERATIONS_ADMIN">Library operations — customers & billing</option><option value="SUPER_ADMIN">Super administrator</option>
          </Select>
        )}</Field>
        {form.role !== 'SUPER_ADMIN' && <div><p className="text-sm font-medium text-charcoal-700 mb-2">Permissions</p><PermissionChecklist all={allPermissions} value={form.permissions} onChange={(p) => setForm({ ...form, permissions: p })} /></div>}
        <FormError message={error} />
      </div>
      <ConfirmDialog open={confirmSuper} onClose={() => setConfirmSuper(false)} danger confirmLabel="Create super administrator" title="Create a super administrator?"
        message="Super administrators have full control of the platform, including staff, roles, pricing and settings." onConfirm={submit} />
    </Modal>
  )
}

function PermissionsModal({ user, allPermissions, onClose, onSaved }: { user: AdminUser; allPermissions: string[]; onClose: () => void; onSaved: () => void }) {
  const [value, setValue] = useState(user.permissions)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await superAdminApi.setPermissions(user.id, value)
      toast.success('Permissions updated.')
      onSaved()
      onClose()
    } catch (e) {
      setError(toApiError(e).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={`Permissions — ${user.name}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save permissions</Button></>}>
      <PermissionChecklist all={allPermissions} value={value} onChange={setValue} />
      <div className="mt-3"><FormError message={error} /></div>
    </Modal>
  )
}

function RoleModal({ user, onClose, onSaved }: { user: AdminUser; onClose: () => void; onSaved: () => void }) {
  const [role, setRole] = useState<ApiRole>(user.role)
  const [confirming, setConfirming] = useState(false)
  const options: ApiRole[] = ['SUPER_ADMIN', 'AMAGOSO_STAFF', 'LIBRARY_OPERATIONS_ADMIN', 'INDIVIDUAL_USER']
  return (
    <Modal open onClose={onClose} title={`Change role — ${user.name}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={role === user.role} onClick={() => setConfirming(true)}>Continue</Button></>}>
      <Field label="Role" hint="Changing role resets permissions to that role's defaults. Librarians are appointed through library invitations.">{(id) => (
        <Select id={id} value={role} onChange={(e) => setRole(e.target.value as ApiRole)}>
          {options.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </Select>
      )}</Field>
      <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} danger confirmLabel="Change role" title="Change this person's role?"
        message={<>{user.name} will become <strong>{ROLE_LABELS[role]}</strong>. Their access changes on their next request.</>}
        onConfirm={async () => {
          try { await superAdminApi.setRole(user.id, role) } catch (e) { throw toApiError(e) }
          toast.success('Role updated.')
          onSaved()
          onClose()
        }} />
    </Modal>
  )
}

// ---------------------------------------------------------------- plans & pricing
type PlanForm = Omit<Plan, 'id' | 'currency'>

export function PlansPage() {
  const plans = useAsync(() => superAdminApi.plans(), [])
  const [editing, setEditing] = useState<Plan | null>(null)
  const [open, setOpen] = useState(false)
  return (
    <div>
      <PageHeader eyebrow="Platform control" title="Plans & pricing" subtitle="Subscription plans offered to libraries. Prices are charged in ZAR and every invoice is priced from here." actions={<Button onClick={() => { setEditing(null); setOpen(true) }}><Plus size={16} /> New plan</Button>} />
      <AsyncView state={plans} empty={<EmptyState title="No plans yet" />}>
        {(d) => (
          <Table head={['Plan', 'Type', 'Price', 'Billing', 'Members', 'Status', '']}>
            {d.map((p) => (
              <tr key={p.id}>
                <Td><p className="font-medium text-brown-dark">{p.name}</p>{p.description && <p className="text-xs text-charcoal-500">{p.description}</p>}</Td>
                <Td className="capitalize">{p.type}</Td>
                <Td>{p.price > 0 ? money(p.price, p.currency) : <span className="text-amber-700">Not set</span>}</Td>
                <Td className="capitalize">{p.billingInterval}</Td>
                <Td>{p.maxUsers ?? 'Unlimited'}</Td>
                <Td><Badge value={p.isActive ? 'active' : 'inactive'} /></Td>
                <Td className="text-right"><Button size="sm" variant="ghost" onClick={() => { setEditing(p); setOpen(true) }}>Edit</Button></Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>
      <p className="mt-4 text-xs text-charcoal-500">A plan priced at 0 cannot be bought online; staff can still record subscriptions for it manually.</p>
      <PlanModal open={open} plan={editing} onClose={() => setOpen(false)} onSaved={plans.reload} />
    </div>
  )
}

function PlanModal({ open, plan, onClose, onSaved }: { open: boolean; plan: Plan | null; onClose: () => void; onSaved: () => void }) {
  const blank: PlanForm = { name: '', description: '', type: 'library', price: 0, billingInterval: 'monthly', maxUsers: null, isActive: true }
  const [form, setForm] = useState<PlanForm>(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (open) { setForm(plan ? { name: plan.name, description: plan.description ?? '', type: plan.type, price: plan.price, billingInterval: plan.billingInterval, maxUsers: plan.maxUsers ?? null, isActive: plan.isActive } : blank); setError(null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, plan])

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await superAdminApi.savePlan(plan?.id ?? null, { ...form, description: form.description?.trim() || null })
      toast.success('Plan saved.')
      onSaved()
      onClose()
    } catch (e) {
      setError(toApiError(e).message)
      throw e
    } finally {
      setBusy(false)
    }
  }
  const priceChanged = plan && plan.price !== form.price

  return (
    <Modal open={open} onClose={onClose} title={plan ? `Edit ${plan.name}` : 'New plan'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={form.name.trim().length < 2} onClick={() => (priceChanged ? setConfirming(true) : save().catch(() => {}))}>Save plan</Button></>}>
      <div className="space-y-4">
        <Field label="Name">{(id) => <Input id={id} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
        <Field label="Description">{(id) => <Textarea id={id} rows={2} maxLength={500} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type">{(id) => <Select id={id} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Plan['type'] })}><option value="library">Library</option><option value="individual">Individual</option></Select>}</Field>
          <Field label="Billing">{(id) => <Select id={id} value={form.billingInterval} onChange={(e) => setForm({ ...form, billingInterval: e.target.value as Plan['billingInterval'] })}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></Select>}</Field>
          <Field label="Price (ZAR)">{(id) => <Input id={id} type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) || 0 })} />}</Field>
          <Field label="Member limit" hint="Empty for unlimited">{(id) => <Input id={id} type="number" min={1} value={form.maxUsers ?? ''} onChange={(e) => setForm({ ...form, maxUsers: e.target.value ? Number(e.target.value) : null })} />}</Field>
        </div>
        <Checkbox label="Active (offered to libraries)" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
        <FormError message={error} />
      </div>
      <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} title="Change the price?" confirmLabel="Save new price"
        message={<>The price changes from <strong>{money(plan?.price)}</strong> to <strong>{money(form.price)}</strong> for new payments. Existing subscriptions are not changed.</>}
        onConfirm={save} />
    </Modal>
  )
}

// ---------------------------------------------------------------- settings & health
const SETTING_HELP: Record<string, { label: string; hint: string }> = {
  support_email: { label: 'Support email (shown on the website)', hint: 'JSON string, e.g. "support@example.com"' },
  support_phone: { label: 'Support phone (shown on the website)', hint: 'JSON string, e.g. "+27 31 000 0000"' },
  maintenance_message: { label: 'Maintenance banner', hint: 'JSON string shown across the site, or null for none' },
  library_trial_days: { label: 'Default library trial length (days)', hint: 'JSON number, e.g. 14' },
}

export function SettingsPage() {
  const settings = useAsync(() => superAdminApi.settings(), [])
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  useEffect(() => { if (settings.data) setValues(Object.fromEntries(settings.data.map((s) => [s.key, s.value]))) }, [settings.data])

  const save = async (key: string) => {
    setSaving(key)
    setErrors((e) => ({ ...e, [key]: null }))
    try {
      JSON.parse(values[key] ?? '')
    } catch {
      setErrors((e) => ({ ...e, [key]: 'Enter valid JSON — strings need double quotes.' }))
      setSaving(null)
      return
    }
    try {
      await superAdminApi.saveSetting(key, values[key])
      toast.success('Setting saved.')
      settings.reload()
    } catch (err) {
      setErrors((e) => ({ ...e, [key]: toApiError(err).message }))
    } finally {
      setSaving(null)
    }
  }

  const updated = Object.fromEntries((settings.data ?? []).map((s) => [s.key, s.updatedAt]))
  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader eyebrow="Platform control" title="Settings" subtitle="Platform-wide values. Only the settings listed here can be changed." />
      <AsyncView state={settings}>
        {() => (
          <div className="space-y-4">
            {Object.entries(SETTING_HELP).map(([key, help]) => (
              <Card key={key}>
                <Field label={help.label} hint={`${help.hint}${updated[key] ? ` · last changed ${date(updated[key])}` : ' · not set'}`} error={errors[key]}>
                  {(id) => (
                    <div className="flex gap-2">
                      <Input id={id} className="font-mono" value={values[key] ?? ''} placeholder="not set" onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
                      <Button size="sm" loading={saving === key} disabled={!values[key]} onClick={() => save(key)}>Save</Button>
                    </div>
                  )}
                </Field>
              </Card>
            ))}
          </div>
        )}
      </AsyncView>
    </div>
  )
}

export function SystemHealthPage() {
  const health = useAsync(() => superAdminApi.health(), [])
  const Row = ({ label, ok, detail }: { label: string; ok: boolean; detail?: string }) => (
    <li className="flex items-center justify-between py-3">
      <span className="text-sm text-charcoal-700">{label}</span>
      <span className={`flex items-center gap-1.5 text-sm ${ok ? 'text-emerald-700' : 'text-red-700'}`}>{ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}{detail ?? (ok ? 'OK' : 'Not configured')}</span>
    </li>
  )
  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader eyebrow="Platform control" title="System health" subtitle="Configuration status. No secrets are shown." actions={<Button variant="secondary" size="sm" onClick={health.reload}><RefreshCw size={14} /> Refresh</Button>} />
      <AsyncView state={health}>
        {(h) => (
          <Card>
            <div className="flex items-center justify-between mb-2"><span className="font-display text-lg text-brown-dark">Overall</span><Badge value={h.status === 'Healthy' ? 'active' : 'pending'} label={h.status} /></div>
            <ul className="divide-y divide-brown-border/40">
              <Row label="Database connection" ok={h.database} detail={h.database ? 'Connected' : 'Unreachable'} />
              <Row label="Book storage" ok={h.storageConfigured} detail={h.storageConfigured ? (h.storageMode === 'service' ? 'Server key' : 'Caller token (RLS)') : 'Not configured'} />
              <Row label="Invitation e-mails & account bans (server key)" ok={h.authAdminConfigured} detail={h.authAdminConfigured ? 'Configured' : 'Not configured — in-app invitations only'} />
              <Row label={`Payments (${h.paymentProvider})`} ok={h.paymentsConfigured} />
            </ul>
            <p className="mt-4 text-xs text-charcoal-400">Environment: {h.environment} · server time {dateTime(h.serverTimeUtc)}</p>
          </Card>
        )}
      </AsyncView>
    </div>
  )
}
