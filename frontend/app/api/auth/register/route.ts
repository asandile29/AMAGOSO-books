import { cookies } from 'next/headers'
import { fail, ok } from '@/server/apiResponse'
import { isSupabaseConfigured, loadProfile } from '@/server/supabaseAuth'
import { createClient } from '@/utils/supabase/server'

export const dynamic = 'force-dynamic'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    name?: string
    email?: string
    password?: string
    institution?: string | null
  }

  const name = body.name?.trim() ?? ''
  const email = body.email?.trim() ?? ''
  const password = body.password ?? ''

  if (!name || !EMAIL_PATTERN.test(email)) {
    return fail('Please enter your name and a valid email address.', 400)
  }
  if (password.length < 8) {
    return fail('Password must be at least 8 characters.', 400)
  }
  if (!isSupabaseConfigured()) {
    return fail('Registration is not configured on the server.', 503)
  }

  const [firstName, ...rest] = name.split(/\s+/)
  const supabase = createClient(cookies())

  // Every self-service sign-up becomes an individual reader (enforced by the database trigger).
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { first_name: firstName, last_name: rest.join(' '), institution: body.institution?.trim() || null },
    },
  })

  if (error) {
    const alreadyExists = /already|registered|exists/i.test(error.message)
    return fail(alreadyExists ? 'That email is already registered. Try signing in.' : error.message, alreadyExists ? 409 : 400)
  }

  // Supabase returns no session when the project requires email confirmation.
  if (!data.session || !data.user) {
    return ok({ pendingConfirmation: true }, 'Account created. Check your email to confirm it, then sign in.', { status: 202 })
  }

  const profile = await loadProfile(supabase, data.user.id)
  if (!profile) {
    return fail('Account created, but the profile could not be loaded. Please sign in.', 500)
  }

  return ok({ ...profile, token: data.session.access_token }, 'Account created', { status: 201 })
}
