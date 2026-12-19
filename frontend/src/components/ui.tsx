import { useEffect, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, Inbox, Loader2, RefreshCw, X } from 'lucide-react'
import { useToasts } from '@/store/toast'
import type { ApiError } from '@/lib/api'

// ---------------------------------------------------------------- buttons
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brown-dark text-white hover:bg-brown-rich shadow-sm',
  secondary: 'bg-white text-brown-dark border border-brown-dark/70 hover:bg-brown-ivory',
  ghost: 'bg-transparent text-charcoal-600 hover:bg-charcoal-50',
  danger: 'bg-red-700 text-white hover:bg-red-800 shadow-sm',
}

export function Button({ variant = 'primary', loading, size = 'md', className = '', children, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; size?: 'sm' | 'md' }) {
  const sizing = size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-5 py-2.5 text-sm'
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${sizing} ${VARIANTS[variant]} ${className}`}
    >
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

// ---------------------------------------------------------------- states
export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-charcoal-400">
      <Loader2 className="animate-spin" size={22} aria-hidden />
      <span className="text-sm">{label}…</span>
    </div>
  )
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton h-12 w-full" />)}
    </div>
  )
}

export function EmptyState({ title, message, action, icon }: { title: string; message?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 rounded-2xl border border-dashed border-brown-border bg-brown-warm">
      <div className="mb-3 text-gold-600">{icon ?? <Inbox size={32} aria-hidden />}</div>
      <h3 className="font-display text-lg text-brown-dark">{title}</h3>
      {message && <p className="mt-1 max-w-md text-sm text-charcoal-500">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: ApiError | Error | string; onRetry?: () => void }) {
  const message = typeof error === 'string' ? error : error.message
  return (
    <div role="alert" className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-red-200 bg-red-50">
      <AlertTriangle className="text-red-700 mb-3" size={28} aria-hidden />
      <p className="text-sm text-red-900 max-w-md">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden /> Try again
        </Button>
      )}
    </div>
  )
}

/** Renders loading → error → empty → content for a useAsync() result. */
export function AsyncView<T>({ state, empty, children, isEmpty }: {
  state: { data: T | undefined; error: ApiError | null; loading: boolean; reload: () => void }
  children: (data: T) => ReactNode
  empty?: ReactNode
  isEmpty?: (data: T) => boolean
}) {
  if (state.loading && state.data === undefined) return <SkeletonRows />
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />
  if (state.data === undefined) return null
  if (empty && (isEmpty ? isEmpty(state.data) : Array.isArray(state.data) && state.data.length === 0)) return <>{empty}</>
  return <>{children(state.data)}</>
}

// ---------------------------------------------------------------- layout bits
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div>
        <h1 className="font-display text-2xl md:text-3xl text-brown-dark">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-charcoal-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ children, className = '', title, actions }: { children: ReactNode; className?: string; title?: string; actions?: ReactNode }) {
  return (
    <section className={`bg-white rounded-2xl border border-brown-border/60 shadow-sm p-5 ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between mb-4 gap-3">
          {title && <h2 className="font-display text-lg text-brown-dark">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export function StatCard({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-brown-border/60 shadow-sm p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-wide text-charcoal-400 font-semibold">{label}</p>
        {icon && <span className="text-gold-600">{icon}</span>}
      </div>
      <p className="mt-2 font-display text-2xl text-brown-dark">{value}</p>
      {hint && <p className="mt-1 text-xs text-charcoal-400">{hint}</p>}
    </div>
  )
}

const BADGE: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  published: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  successful: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  draft: 'bg-amber-50 text-amber-800 border-amber-200',
  suspended: 'bg-red-50 text-red-800 border-red-200',
  failed: 'bg-red-50 text-red-800 border-red-200',
  rejected: 'bg-red-50 text-red-800 border-red-200',
  revoked: 'bg-red-50 text-red-800 border-red-200',
  pastdue: 'bg-red-50 text-red-800 border-red-200',
}

export function Badge({ value, label }: { value: string; label?: string }) {
  const key = value.toLowerCase().replace(/[_\s]/g, '')
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${BADGE[key] ?? 'bg-charcoal-50 text-charcoal-600 border-charcoal-100'}`}>
      {label ?? value.replace(/_/g, ' ').toLowerCase()}
    </span>
  )
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null
  return (
    <nav className="flex items-center justify-center gap-3 mt-6" aria-label="Pagination">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></Button>
      <span className="text-sm text-charcoal-500">Page {page} of {totalPages}</span>
      <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight size={16} /></Button>
    </nav>
  )
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-brown-border/60 bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-brown-ivory text-left text-xs uppercase tracking-wide text-charcoal-500">
          <tr>{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-brown-border/40">{children}</tbody>
      </table>
    </div>
  )
}

export const Td = ({ children, className = '' }: { children?: ReactNode; className?: string }) => <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>

// ---------------------------------------------------------------- forms
const inputClass = 'w-full rounded-lg border border-brown-border bg-white px-3 py-2.5 text-sm text-charcoal-800 placeholder:text-charcoal-300 focus:border-brown-rich focus:outline-none focus:ring-2 focus:ring-gold/40 disabled:bg-charcoal-50'

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string | null; children: (id: string) => ReactNode; id?: string }) {
  const auto = useId()
  const fieldId = id ?? auto
  return (
    <div>
      <label htmlFor={fieldId} className="block text-sm font-medium text-charcoal-700 mb-1.5">{label}</label>
      {children(fieldId)}
      {hint && !error && <p className="mt-1 text-xs text-charcoal-400">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}

export const Input = (props: InputHTMLAttributes<HTMLInputElement>) => <input {...props} className={`${inputClass} ${props.className ?? ''}`} />
export const Textarea = (props: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...props} className={`${inputClass} ${props.className ?? ''}`} />
export const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`${inputClass} ${props.className ?? ''}`} />

export function Checkbox({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-charcoal-700 cursor-pointer select-none">
      <input type="checkbox" className="h-4 w-4 rounded border-brown-border text-brown-dark focus:ring-gold" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null
  return <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">{message}</div>
}

// ---------------------------------------------------------------- dialogs
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-brown-dark/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
          <motion.div
            role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }}
            className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-brown-border/60`}
          >
            <div className="flex items-center justify-between px-6 pt-5">
              <h2 className="font-display text-lg text-brown-dark">{title}</h2>
              <button onClick={onClose} className="rounded-lg p-1 text-charcoal-400 hover:bg-charcoal-50" aria-label="Close"><X size={18} /></button>
            </div>
            <div className="px-6 py-4">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-brown-border/40 px-6 py-4 bg-brown-warm rounded-b-2xl">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Confirmation for consequential actions. `onConfirm` may be async; errors are shown inline. */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose }: {
  open: boolean; title: string; message: ReactNode; confirmLabel?: string; danger?: boolean
  onConfirm: () => Promise<void> | void; onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { if (open) setError(null) }, [open])
  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title={title}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={confirm}>{confirmLabel}</Button>
      </>}>
      <div className="text-sm text-charcoal-600 space-y-3">
        <div>{message}</div>
        <FormError message={error} />
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- toasts
export function Toaster() {
  const { toasts, dismiss } = useToasts()
  const icon = { success: <CheckCircle2 size={18} className="text-emerald-700" />, error: <AlertTriangle size={18} className="text-red-700" />, info: <Info size={18} className="text-brown-rich" /> }
  return (
    <div className="fixed bottom-4 right-4 z-[70] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}
            className="flex items-start gap-3 rounded-xl border border-brown-border/60 bg-white px-4 py-3 shadow-lg">
            <span className="mt-0.5">{icon[t.kind]}</span>
            <p className="flex-1 text-sm text-charcoal-700">{t.message}</p>
            <button onClick={() => dismiss(t.id)} className="text-charcoal-300 hover:text-charcoal-600" aria-label="Dismiss"><X size={16} /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
