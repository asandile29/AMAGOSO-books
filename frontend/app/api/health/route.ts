import { ok } from '@/server/apiResponse'

export const dynamic = 'force-dynamic'

export function GET() {
  return ok({ status: 'Healthy' })
}
