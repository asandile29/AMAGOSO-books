import { LIBRARIES } from '@/data/seed'
import { getPool } from '@/server/database'
import type { Library } from '@/types'

// The UI's Library shape. `id` is the slug ("l001") so existing links keep working.
const SELECT_COLUMNS = `
  coalesce(slug, id::text) as id,
  name,
  coalesce(location, '') as location,
  coalesce(province, '') as province,
  type,
  member_count as "memberCount",
  coalesce(partner_since, '') as "partnerSince",
  coalesce(contact, '') as contact,
  coalesce(description, '') as description`

export async function listLibraries(): Promise<Library[]> {
  try {
    const result = await getPool().query<Library>(
      `select ${SELECT_COLUMNS} from public.libraries where status = 'active' order by member_count desc, name`
    )
    return result.rows
  } catch (error) {
    console.warn('Database unavailable, serving seeded libraries:', error instanceof Error ? error.message : error)
    return LIBRARIES
  }
}

export async function getLibrary(idOrSlug: string): Promise<Library | null> {
  try {
    const result = await getPool().query<Library>(
      `select ${SELECT_COLUMNS} from public.libraries where status = 'active' and (slug = $1 or id::text = $1) limit 1`,
      [idOrSlug]
    )
    return result.rows[0] ?? null
  } catch {
    return LIBRARIES.find((library) => library.id === idOrSlug) ?? null
  }
}
