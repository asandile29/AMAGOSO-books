import { useEffect, useState } from 'react'
import { CheckCircle2, Plus, RefreshCw, XCircle } from 'lucide-react'
import { adminApi, superAdminApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { date, dateTime, money } from '@/lib/format'
import { PERMISSION_LABELS, ROLE_LABELS } from '@/lib/roles'
import { useAuth } from '@/store/auth'
import { toast } from '@/store/toast'
import type { AdminUser, ApiRole, Plan } from '@/lib/types'
import {
  AsyncView, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, Field, FormError, Input, Modal, PageHeader, Select, Table, Td, Textarea,
} from '@/components/ui'

// ---------------------------------------------------------------- staff, roles & permissions
export function StaffPage() {
  const { me } = useAuth()
  const staff = useAsync(async () => {
    const [admins, staffers] = await Promise.all([adminApi.users({ role: 'SUPER_ADMIN', pageSize: 200 }), adminApi.users({ role: 'AMAGOSO_STAFF', pageSize: 200 })])
    return [...admins.items, ...staffers.items]
  }, [])
  const permissions = useAsync(() => superAdminApi.permissions(), [])
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [roleUser, setRoleUser] = useState<AdminUser | null>(null)

  return (
    <div>
      <PageHeader title="Staff & roles" subtitle="Amagoso team accounts and what each person can do." actions={<Button onClick={() => setCreating(true)}><Plus size={16} /> Add staff member</Button>} />
      <AsyncView state={staff} empty={<EmptyState title="No staff accounts" />}>
        {(d) => (
          <Table head={['Name', 'Email', 'Role', 'Permissions', 'Status', '']}>
            {d.map((u) => (
              <tr key={u.id}>
                <Td className="font-medium text-brown-dark">{u.name}{u.id === me?.id && <span className="ml-2 text-xs text-charcoal-400">(you)</span>}</Td>
                <Td>{u.email}</Td>
                <Td>{ROLE_LABELS[u.role]}</Td>
                <Td className="text-xs max-w-xs">{u.role === 'SUPER_ADMIN' ? 'All permissions' : u.permissions.length ? u.permissions.join(', ') : <span className="text-amber-700">None</span>}</Td>
                <Td><Badge value={u.status} /></Td>
                <Td className="text-right whitespace-nowrap">
                  {u.role === 'AMAGOSO_STAFF' && <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>Permissions</Button>}
                  {u.id !== me?.id && <Button size="sm" variant="ghost" onClick={() => setRoleUser(u)}>Change role</Button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>

      <Card title="Change any user's role" className="mt-6">
        <p className="text-sm text-charcoal-500 mb-3">To promote a reader to staff, find them on the Users page, or add them here by email as a new staff member. Library administrators are assigned from the Libraries page so their library is set at the same time.</p>
      </Card>

      <CreateStaffModal open={creating} onClose={() => setCreating(false)} allPermissions={permissions.data ?? []} onCreated={staff.reload} />
      {editing && <PermissionsModal user={editing} allPermissions={permissions.data ?? []} onClose={() => setEditing(null)} onSaved={staff.reload} />}
      {roleUser && <RoleModal user={roleUser} onClose={() => setRoleUser(null)} onSaved={staff.reload} />}
    </div>
  )
}

function PermissionChecklist({ all, value, onChange }: { all: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-2">
      {all.map((p) => <div key={p}><Checkbox label={PERMISSION_LABELS[p] ?? p} checked={value.includes(p)} onChange={(on) => onChange(on ? [...value, p] : value.filter((x) => x !== p))} /></div>)}
    </div>
  )
}

function CreateStaffModal({ open, onClose, allPermissions, onCreated }: { open: boolean; onClose: () => void; allPermissions: string[]; onCreated: () => void }) {
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '', role: 'AMAGOSO_STAFF' as 'AMAGOSO_STAFF' | 'SUPER_ADMIN', permissions: [] as string[] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmSuper, setConfirmSuper] = useState(false)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await superAdminApi.createStaff({ email: form.email.trim(), firstName: form.firstName.trim(), lastName: form.lastName.trim() || undefined, role: form.role, permissions: form.role === 'AMAGOSO_STAFF' ? form.permissions : undefined })
      toast.success(`${form.email} invited as ${ROLE_LABELS[form.role]}.`)
      setForm({ email: '', firstName: '', lastName: '', role: 'AMAGOSO_STAFF', permissions: [] })
      onCreated()
      onClose()
    } catch (e) {
      setError(toApiError(e).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add staff member" wide
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!form.email || !form.firstName} onClick={() => (form.role === 'SUPER_ADMIN' ? setConfirmSuper(true) : submit())}>Send invitation</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-charcoal-500">They receive an email to set their password. If the email already has an account, that account is given the staff role.</p>
        <Field label="Email">{(id) => <Input id={id} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="First name">{(id) => <Input id={id} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />}</Field>
          <Field label="Last name">{(id) => <Input id={id} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />}</Field>
        </div>
        <Field label="Role">{(id) => (
          <Select id={id} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as typeof form.role })}>
            <option value="AMAGOSO_STAFF">Amagoso staff</option><option value="SUPER_ADMIN">Super administrator</option>
          </Select>
        )}</Field>
        {form.role === 'AMAGOSO_STAFF' && <div><p className="text-sm font-medium text-charcoal-700 mb-2">Permissions</p><PermissionChecklist all={allPermissions} value={form.permissions} onChange={(p) => setForm({ ...form, permissions: p })} /></div>}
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
  const options: ApiRole[] = ['SUPER_ADMIN', 'AMAGOSO_STAFF', 'INDIVIDUAL_USER']
  return (
    <Modal open onClose={onClose} title={`Change role — ${user.name}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={role === user.role} onClick={() => setConfirming(true)}>Continue</Button></>}>
      <Field label="Role" hint="Library administrators are assigned from the Libraries page.">{(id) => (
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
      <PageHeader title="Plans & pricing" subtitle="Subscription plans offered to libraries. Prices are charged in ZAR." actions={<Button onClick={() => { setEditing(null); setOpen(true) }}><Plus size={16} /> New plan</Button>} />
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
          <Field label="Billing">{(id) => <Select id={id} value={form.billingInterval} onChange={(e) => setForm({ ...form, billingInterval: e.target.value as Plan['billingInterval'] })}><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select>}</Field>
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
  support_email: { label: 'Support email', hint: 'JSON string, e.g. "support@example.com"' },
  support_phone: { label: 'Support phone', hint: 'JSON string, e.g. "+27 31 000 0000"' },
  reader_signed_url_seconds: { label: 'Reader link lifetime (seconds)', hint: 'JSON number, e.g. 300' },
  maintenance_message: { label: 'Maintenance message', hint: 'JSON string, or null for none' },
  featured_collection_id: { label: 'Featured collection id', hint: 'JSON string (a collection id), or null' },
  library_trial_days: { label: 'Library trial days', hint: 'JSON number, e.g. 0' },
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
    <div className="max-w-3xl">
      <PageHeader title="Settings" subtitle="Platform-wide values. Only the settings listed here can be changed." />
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
    <div className="max-w-2xl">
      <PageHeader title="System health" subtitle="Configuration status. No secrets are shown." actions={<Button variant="secondary" size="sm" onClick={health.reload}><RefreshCw size={14} /> Refresh</Button>} />
      <AsyncView state={health}>
        {(h) => (
          <Card>
            <div className="flex items-center justify-between mb-2"><span className="font-display text-lg text-brown-dark">Overall</span><Badge value={h.status === 'Healthy' ? 'active' : 'pending'} label={h.status} /></div>
            <ul className="divide-y divide-brown-border/40">
              <Row label="Database connection" ok={h.database} detail={h.database ? 'Connected' : 'Unreachable'} />
              <Row label="Storage & invitations (server key)" ok={h.storageConfigured} />
              <Row label={`Payments (${h.paymentProvider})`} ok={h.paymentsConfigured} />
            </ul>
            <p className="mt-4 text-xs text-charcoal-400">Environment: {h.environment} · server time {dateTime(h.serverTimeUtc)}</p>
          </Card>
        )}
      </AsyncView>
    </div>
  )
}
