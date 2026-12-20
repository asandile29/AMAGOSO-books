import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** True when the public Supabase settings are present. The app shows a setup notice otherwise. */
export const supabaseConfigured = Boolean(url && publishableKey)

/**
 * Browser client for Supabase Auth only, using the PUBLISHABLE key. All data access goes through
 * the .NET API, which verifies the access token and applies authorisation server-side.
 */
export const supabase: SupabaseClient = createClient(url || 'http://localhost:54321', publishableKey || 'missing-publishable-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
})
