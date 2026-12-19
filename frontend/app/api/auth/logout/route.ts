import { cookies } from 'next/headers'
import { ok } from '@/server/apiResponse'
import { isSupabaseConfigured } from '@/server/supabaseAuth'
import { createClient } from '@/utils/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST() {
  if (isSupabaseConfigured()) {
    await createClient(cookies()).auth.signOut().catch(() => undefined)
  }
  return ok(null, 'Logged out')
}
