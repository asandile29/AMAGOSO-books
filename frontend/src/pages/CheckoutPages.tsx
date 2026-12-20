import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Clock, FlaskConical, XCircle } from 'lucide-react'
import { paymentsApi, toApiError } from '@/lib/api'
import { money } from '@/lib/format'
import type { PaymentStatus } from '@/lib/types'
import { Button, ErrorState, FormError, Spinner } from '@/components/ui'

/**
 * Return page after the gateway. The browser return is NOT proof of payment: access is granted
 * only when the server has verified the gateway's notification, so this page polls the API.
 */
export function CheckoutResultPage() {
  const [params] = useSearchParams()
  const reference = params.get('reference') ?? ''
  const returned = params.get('status')
  const [payment, setPayment] = useState<PaymentStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempts, setAttempts] = useState(0)

  useEffect(() => {
    if (!reference) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async (n: number) => {
      try {
        const p = await paymentsApi.status(reference)
        if (cancelled) return
        setPayment(p)
        setAttempts(n)
        if (p.status === 'pending' && n < 20 && returned !== 'cancelled') timer = setTimeout(() => poll(n + 1), 3000)
      } catch (e) {
        if (!cancelled) setError(toApiError(e).message)
      }
    }
    void poll(1)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [reference, returned])

  if (!reference) return <div className="max-w-lg mx-auto py-16 px-4"><ErrorState error="Missing payment reference." /></div>
  if (error) return <div className="max-w-lg mx-auto py-16 px-4"><ErrorState error={error} /></div>
  if (!payment) return <Spinner label="Checking your payment" />

  const isBook = payment.purpose === 'book_purchase'
  const status = payment.status
  return (
    <div className="max-w-lg mx-auto py-16 px-4 text-center">
      {status === 'successful' ? (
        <>
          <CheckCircle2 className="mx-auto text-emerald-700" size={44} />
          <h1 className="font-display text-2xl text-brown-dark mt-4">Payment received</h1>
          <p className="text-charcoal-500 mt-2">{money(payment.amount, payment.currency)} · ref {payment.reference}</p>
          <p className="text-charcoal-600 mt-4">{isBook ? 'The book is now in your library.' : 'Your library subscription is active.'}</p>
          <div className="mt-8 flex justify-center gap-3">
            {isBook && payment.bookId && <Link className="btn-primary text-sm" to={`/read/${payment.bookId}`}>Start reading</Link>}
            <Link className="btn-secondary text-sm" to={isBook ? '/dashboard/reader/library' : '/dashboard/library-admin/subscription'}>{isBook ? 'My Library' : 'View subscription'}</Link>
          </div>
        </>
      ) : status === 'pending' ? (
        <>
          <Clock className="mx-auto text-amber-600" size={44} />
          <h1 className="font-display text-2xl text-brown-dark mt-4">{returned === 'cancelled' ? 'Payment not completed' : 'Waiting for confirmation'}</h1>
          <p className="text-charcoal-600 mt-3">
            {returned === 'cancelled'
              ? 'You left the payment page before paying. Nothing was charged.'
              : attempts >= 20
                ? 'The payment provider has not confirmed this payment yet. You will be notified once it is confirmed — no access is granted until then.'
                : 'We are waiting for the payment provider to confirm your payment. This usually takes a few seconds.'}
          </p>
          {returned !== 'cancelled' && attempts < 20 && <Spinner label="Checking" />}
          <Link className="btn-secondary text-sm inline-block mt-6" to="/dashboard/reader/purchases">View purchases</Link>
        </>
      ) : (
        <>
          <XCircle className="mx-auto text-red-700" size={44} />
          <h1 className="font-display text-2xl text-brown-dark mt-4">Payment {status}</h1>
          <p className="text-charcoal-600 mt-3">No access was granted and you were not charged for this attempt.</p>
          <Link className="btn-primary text-sm inline-block mt-6" to={isBook && payment.bookId ? `/books/${payment.bookId}` : '/dashboard'}>Try again</Link>
        </>
      )}
    </div>
  )
}

/** Development-only test checkout (Payments:Provider=Dev). The API refuses it in any other environment. */
export function DevCheckoutPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const reference = params.get('reference') ?? ''
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [payment, setPayment] = useState<PaymentStatus | null>(null)

  useEffect(() => { if (reference) paymentsApi.status(reference).then(setPayment).catch((e) => setError(toApiError(e).message)) }, [reference])

  const complete = async (outcome: 'successful' | 'failed' | 'cancelled') => {
    setBusy(outcome)
    setError(null)
    try {
      await paymentsApi.devComplete(reference, outcome)
      navigate(`/checkout/result?reference=${encodeURIComponent(reference)}`, { replace: true })
    } catch (e) {
      setError(toApiError(e).message)
      setBusy(null)
    }
  }

  return (
    <div className="max-w-md mx-auto py-16 px-4">
      <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 p-6">
        <p className="flex items-center gap-2 text-amber-900 font-semibold"><FlaskConical size={18} /> Test checkout — development only</p>
        <p className="text-sm text-amber-900/80 mt-2">No real payment happens. The outcome you choose runs through the same server-side completion as a verified gateway notification.</p>
        {payment && <p className="mt-4 text-sm text-charcoal-700">Amount: <strong>{money(payment.amount, payment.currency)}</strong> · ref {payment.reference}</p>}
        <div className="mt-5 grid gap-2">
          <Button onClick={() => complete('successful')} loading={busy === 'successful'} disabled={!!busy}>Simulate successful payment</Button>
          <Button variant="secondary" onClick={() => complete('failed')} loading={busy === 'failed'} disabled={!!busy}>Simulate failed payment</Button>
          <Button variant="ghost" onClick={() => complete('cancelled')} loading={busy === 'cancelled'} disabled={!!busy}>Cancel</Button>
        </div>
        <div className="mt-3"><FormError message={error} /></div>
      </div>
    </div>
  )
}
