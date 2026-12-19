import { cookies } from 'next/headers'
import { fail, ok } from '@/server/apiResponse'
import { isSupabaseConfigured, loadProfile } from '@/server/supabaseAuth'
import { createClient } from '@/utils/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string }
  const email = body.email?.trim()
  if (!email || !body.password) {
    return fail('Email and password are required', 400)
  }

  if (!isSupabaseConfigured()) {
    return fail('Sign-in is not configured on the server.', 503)
  }

  // Cookie-aware client: also sets the Supabase session cookie, which the server-rendered /admin pages use.
  const supabase = createClient(cookies())
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: body.password })
  if (error || !data.session) {
    // 4xx from Supabase means bad credentials; anything else (0/undefined/5xx) means it couldn't be reached.
    const status = error?.status ?? 0
    return status >= 400 && status < 500
      ? fail('Invalid email or password', 401)
      : fail('The sign-in service is unavailable. Please try again shortly.', 503)
  }

  const profile = await loadProfile(supabase, data.user.id)
  if (!profile) {
    await supabase.auth.signOut()
    return fail('This account is disabled or has no profile.', 403)
  }

  return ok({ ...profile, token: data.session.access_token }, 'Login successful')
}
