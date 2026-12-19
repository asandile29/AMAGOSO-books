import { fail, ok } from '@/server/apiResponse'
import { getLibrary } from '@/server/librariesRepository'

export const dynamic = 'force-dynamic'

export async function GET(_: Request, context: { params: { id: string } }) {
  const library = await getLibrary(context.params.id)
  if (!library) {
    return fail('Library not found', 404)
  }

  return ok(library)
}
