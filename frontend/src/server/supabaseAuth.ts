import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

export type AuthPayload = {
  userId: string
  name: string
  email: string
  /** Upper-case role, e.g. SUPER_ADMIN, LIBRARY_ADMIN, INDIVIDUAL_USER. */
  role: string
  token?: string
  organisationId: string | null
  organisationName: string | null
}

type ProfileRow = {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  role: string
  status: string
  library_id: string | null
  institution: string | null
  library: { slug: string | null; name: string } | null
}

export function isSupabaseConfigured() {
  return Boolean(supabaseUrl && supabaseKey)
}

/** A Supabase client that acts as the given signed-in user, so row level security applies. */
export function supabaseForToken(accessToken?: string): SupabaseClient {
  return createSupabaseClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : undefined,
  })
}

export function bearerToken(request: Request) {
  const header = request.headers.get('authorization')
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : null
}

/** Loads the public.users profile for a signed-in user and shapes it for the frontend. */
export async function loadProfile(client: SupabaseClient, userId: string): Promise<AuthPayload | null> {
  const { data, error } = await client
    .from('users')
    .select('id, email, first_name, last_name, role, status, library_id, institution, library:libraries(slug, name)')
    .eq('id', userId)
    .maybeSingle<ProfileRow>()

  if (error || !data || data.status !== 'active') {
    return null
  }

  const name = [data.first_name, data.last_name].filter(Boolean).join(' ') || data.email.split('@')[0]
  return {
    userId: data.id,
    name,
    email: data.email,
    role: data.role.toUpperCase(),
    organisationId: data.library?.slug ?? data.library_id,
    organisationName: data.library?.name ?? data.institution,
  }
}

/** Resolves the caller from an `Authorization: Bearer <supabase access token>` header. */
export async function currentUser(request: Request): Promise<AuthPayload | null> {
  const token = bearerToken(request)
  if (!token || !isSupabaseConfigured()) {
    return null
  }

  const client = supabaseForToken(token)
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) {
    return null
  }

  return loadProfile(client, data.user.id)
}
