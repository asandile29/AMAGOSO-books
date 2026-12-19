import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

export type AdminRole = 'super_admin' | 'amagoso_staff'

export type AdminProfile = {
  id: string
  role: string
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  avatar_url?: string | null
}

export type AdminOverview = {
  totalBooks: number | null
  publishedBooks: number | null
  activeLibraries: number | null
  activeReaders: number | null
  activeSubscriptions: number | null
  readingSessions: number | null
}

const ADMIN_ROLE_SET = new Set<string>(['super_admin', 'amagoso_staff'])

export async function requireAdminAccess(): Promise<AdminProfile> {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  const { data: userData, error: authError } = await supabase.auth.getUser()
  if (authError || !userData.user) {
    redirect('/login')
  }

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('id, role, first_name, last_name, email, avatar_url')
    .eq('id', userData.user.id)
    .maybeSingle()

  if (profileError || !profile) {
    redirect('/login')
  }

  const normalizedRole = String(profile.role ?? '').toLowerCase()
  if (!ADMIN_ROLE_SET.has(normalizedRole)) {
    redirect('/login')
  }

  return {
    id: String(profile.id),
    role: normalizedRole,
    first_name: profile.first_name ?? null,
    last_name: profile.last_name ?? null,
    email: profile.email ?? null,
    avatar_url: profile.avatar_url ?? null,
  }
}

async function safeCount(
  supabase: ReturnType<typeof createClient>,
  table: string,
  filter?: (query: any) => any,
  fallback: number | null = null
): Promise<number | null> {
  try {
    let query = supabase.from(table).select('*', { count: 'exact', head: true })
    if (filter) {
      query = filter(query)
    }
    const { count, error } = await query
    if (error) {
      return fallback
    }
    return typeof count === 'number' ? count : fallback
  } catch {
    return fallback
  }
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  try {
    const [
      totalBooks,
      publishedBooks,
      activeLibraries,
      activeReaders,
      activeSubscriptions,
      readingSessions,
    ] = await Promise.all([
      safeCount(supabase, 'books'),
      safeCount(supabase, 'books', (query) => query.eq('status', 'published')),
      safeCount(supabase, 'libraries', (query) => query.eq('status', 'active')),
      safeCount(supabase, 'users', (query) => query.eq('role', 'individual_user')),
      safeCount(supabase, 'subscriptions', (query) => query.eq('status', 'active')),
      safeCount(supabase, 'reading_history'),
    ])

    return {
      totalBooks: totalBooks ?? null,
      publishedBooks: publishedBooks ?? null,
      activeLibraries: activeLibraries ?? null,
      activeReaders: activeReaders ?? null,
      activeSubscriptions: activeSubscriptions ?? null,
      readingSessions: readingSessions ?? null,
    }
  } catch {
    return {
      totalBooks: null,
      publishedBooks: null,
      activeLibraries: null,
      activeReaders: null,
      activeSubscriptions: null,
      readingSessions: null,
    }
  }
}

export async function getAdminBooks() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20)

  if (error) {
    return { data: [] as Array<Record<string, unknown>>, error }
  }

  return { data: data ?? [], error: null }
}

export async function getAdminLibraries() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase
    .from('libraries')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20)

  if (error) {
    return { data: [] as Array<Record<string, unknown>>, error }
  }

  return { data: data ?? [], error: null }
}

export async function getAdminUsers() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20)

  if (error) {
    return { data: [] as Array<Record<string, unknown>>, error }
  }

  return { data: data ?? [], error: null }
}

export async function getAdminSupportTickets() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase
    .from('support_tickets')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20)

  if (error) {
    return { data: [] as Array<Record<string, unknown>>, error }
  }

  return { data: data ?? [], error: null }
}
