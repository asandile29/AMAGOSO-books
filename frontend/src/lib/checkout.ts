import type { CheckoutSession } from './types'

/**
 * Sends the browser to the payment gateway. PayFast requires a signed form POST; the fields
 * (including the signature) were produced by the API, so nothing here is trusted for pricing.
 */
export function goToCheckout(session: CheckoutSession) {
  if (session.method === 'REDIRECT') {
    window.location.assign(session.redirectUrl || session.action)
    return
  }
  const form = document.createElement('form')
  form.method = 'POST'
  form.action = session.action
  form.style.display = 'none'
  for (const [name, value] of Object.entries(session.fields)) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.appendChild(input)
  }
  document.body.appendChild(form)
  form.submit()
}
