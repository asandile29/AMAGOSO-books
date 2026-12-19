import { ok } from '@/server/apiResponse'
import { listBooks } from '@/server/booksRepository'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'))
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') ?? '20')))
  const language = searchParams.get('language')
  const genre = searchParams.get('genre')
  const search = searchParams.get('search')

  const result = await listBooks({ page, pageSize, language, genre, search })
  return ok({
    items: result.items,
    totalCount: result.totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(result.totalCount / pageSize),
  })
}
