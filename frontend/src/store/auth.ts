import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from '@/lib/supabase'
import { meApi, toApiError } from '@/lib/api'
import type { Me } from '@/lib/types'
import { needsMfa } from '@/lib/roles'

type Status = 'initialising' | 'signedOut' | 'signedIn'

interface AuthState {
  status: Status
  session: Session | null
  me: Me | null
  /** Set when a valid session exists but the API refused the profile (e.g. suspended account). */
  profileError: string | null
  /** True after the user opened a password-recovery link. */
  recovering: boolean
  /** Signed in with a password but still owes the authenticator-app code (non-reader roles). */
  mfaPending: boolean
  init: () => () => void
  refreshMe: () => Promise<Me | null>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: { email: string; password: string; firstName: string; lastName: string }) => Promise<{ needsConfirmation: boolean }>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
}

/** Maps Supabase Auth errors to messages a reader understands, without leaking internals. */
export function authErrorMessage(error: unknown): string {
  const msg = ((error as { message?: string })?.message || '').toLowerCase()
  if (msg.includes('invalid login')) return 'Incorrect email or password.'
  if (msg.includes('email not confirmed')) return 'Please confirm your email address first — check your inbox for the link.'
  if (msg.includes('already registered') || msg.includes('already been registered')) return 'An account with this email already exists. Try signing in.'
  if (msg.includes('password should be') || msg.includes('weak')) return 'Choose a stronger password (at least 8 characters, mixing letters and numbers).'
  if (msg.includes('rate limit') || msg.includes('too many')) return 'Too many attempts. Please wait a minute and try again.'
  if (msg.includes('fetch') || msg.includes('network')) return 'Cannot reach the sign-in service. Check your connection.'
  return (error as { message?: string })?.message || 'Something went wrong. Please try again.'
}

export const useAuth = create<AuthState>()((set, get) => ({
  status: 'initialising',
  session: null,
  me: null,
  profileError: null,
  recovering: false,
  mfaPending: false,

  init: () => {
    if (!supabaseConfigured) {
      set({ status: 'signedOut' })
      return () => {}
    }
    const apply = async (session: Session | null) => {
      if (!session) {
        set({ status: 'signedOut', session: null, me: null, profileError: null, mfaPending: false })
        return
      }
      set({ session })
      await get().refreshMe()
    }
    supabase.auth.getSession().then(({ data }) => apply(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') set({ recovering: true })
      // Token refreshes do not change the profile; avoid refetching on every refresh.
      if (event === 'TOKEN_REFRESHED') { set({ session }); return }
      // MFA_CHALLENGE_VERIFIED carries the upgraded (aal2) session; apply() re-checks the level.
      if (event === 'INITIAL_SESSION') return
      void apply(session)
    })
    return () => data.subscription.unsubscribe()
  },

  refreshMe: async () => {
    try {
      const me = await meApi.get()
      let mfaPending = false
      if (needsMfa(me)) {
        const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
        mfaPending = data?.currentLevel !== 'aal2'
      }
      set({ me, status: 'signedIn', profileError: null, mfaPending })
      return me
    } catch (e) {
      const err = toApiError(e)
      // 401 here means the API rejected the account (inactive) or the token: end the session cleanly.
      if (err.status === 401) {
        await supabase.auth.signOut()
        set({ status: 'signedOut', session: null, me: null, profileError: 'Your account is not active. Contact support if you think this is a mistake.' })
      } else {
        set({ status: 'signedIn', me: null, profileError: err.message })
      }
      return null
    }
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(authErrorMessage(error))
    const { data } = await supabase.auth.getSession()
    set({ session: data.session })
    const me = await get().refreshMe()
    if (!me) throw new Error(get().profileError || 'Could not load your account.')
  },

  signUp: async ({ email, password, firstName, lastName }) => {
    // Only names go into metadata. Roles are never accepted from the client: the API always
    // provisions new accounts as readers.
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { first_name: firstName.trim(), last_name: lastName.trim() }, emailRedirectTo: `${window.location.origin}/login?confirmed=1` },
    })
    if (error) throw new Error(authErrorMessage(error))
    if (!data.session) return { needsConfirmation: true }
    set({ session: data.session })
    await get().refreshMe()
    return { needsConfirmation: false }
  },

  signOut: async () => {
    await supabase.auth.signOut()
    set({ status: 'signedOut', session: null, me: null, profileError: null, recovering: false, mfaPending: false })
  },

  requestPasswordReset: async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` })
    if (error) throw new Error(authErrorMessage(error))
  },

  updatePassword: async (password) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(authErrorMessage(error))
    set({ recovering: false })
  },
}))
