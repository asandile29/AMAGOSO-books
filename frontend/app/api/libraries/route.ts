import { ok } from '@/server/apiResponse'
import { listLibraries } from '@/server/librariesRepository'

export const dynamic = 'force-dynamic'

export async function GET() {
  return ok(await listLibraries())
}
