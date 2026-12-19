import { fail, ok } from '@/server/apiResponse'
import { getBookById } from '@/server/booksRepository'

export const dynamic = 'force-dynamic'

export async function GET(_: Request, context: { params: { id: string } }) {
  const book = await getBookById(context.params.id)
  if (!book) {
    return fail('Book not found', 404)
  }

  return ok(book)
}
