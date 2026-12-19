import { fail, ok } from '@/server/apiResponse'
import { currentUser } from '@/server/supabaseAuth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const user = await currentUser(request)
  if (!user) {
    return fail('Invalid or expired session', 401)
  }

  return ok(user)
}
