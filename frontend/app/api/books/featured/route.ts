import { ok } from '@/server/apiResponse'
import { listFlaggedBooks } from '@/server/booksRepository'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const count = Number(searchParams.get('count') ?? '20')
  return ok(await listFlaggedBooks('featured', count))
}
