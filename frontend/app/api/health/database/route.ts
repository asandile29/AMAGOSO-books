import { fail, ok } from '@/server/apiResponse'
import { pingDatabase } from '@/server/database'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await pingDatabase()
    return ok({ status: 'Healthy' })
  } catch {
    return fail('Database is not reachable.', 503)
  }
}
