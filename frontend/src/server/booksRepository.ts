import { BOOKS } from '@/data/seed'
import { getPool } from '@/server/database'

export type BookPublicDto = {
  id: string
  slug: string
  title: string
  authorName: string | null
  description: string | null
  coverUrl: string | null
  coverColor: string | null
  fileUrl: string | null
  isbn: string | null
  publisher: string | null
  publicationYear: number | null
  pages: number | null
  rating: number
  ratingCount: number
  tags: string[]
  language: string | null
  genre: string | null
  status: string
  isFeatured: boolean
  isNew: boolean
  isPopular: boolean
  publishedAt: string | null
  createdAt: string
}

type ListOptions = {
  page: number
  pageSize: number
  language?: string | null
  genre?: string | null
  search?: string | null
}

const SELECT_COLUMNS = `
  id::text,
  slug,
  title,
  author_name as "authorName",
  description,
  cover_url as "coverUrl",
  cover_color as "coverColor",
  book_file_path as "fileUrl",
  isbn,
  publisher,
  publication_year as "publicationYear",
  pages,
  rating::float8 as rating,
  rating_count as "ratingCount",
  tags,
  language,
  genre,
  status,
  is_featured as "isFeatured",
  is_new as "isNew",
  is_popular as "isPopular",
  published_at as "publishedAt",
  created_at as "createdAt"`

const ORDER_BY = 'order by published_at desc nulls last, created_at desc'

function mapSeedBook(book: (typeof BOOKS)[number]): BookPublicDto {
  return {
    id: book.id,
    slug: book.id,
    title: book.title,
    authorName: book.author,
    description: book.description,
    coverUrl: book.coverImage || `/book-covers/${book.id}.svg`,
    coverColor: book.coverColor,
    fileUrl: `/book-pdfs/${book.id}.pdf`,
    isbn: book.isbn,
    publisher: book.publisher,
    publicationYear: book.publicationYear,
    pages: book.pages,
    rating: book.rating,
    ratingCount: book.ratingCount,
    tags: book.tags,
    language: book.language,
    genre: book.genre,
    status: 'published',
    isFeatured: book.featured,
    isNew: book.publicationYear >= 2023,
    isPopular: book.ratingCount >= 200,
    publishedAt: `${book.publicationYear}-01-01T00:00:00.000Z`,
    createdAt: `${book.publicationYear}-01-01T00:00:00.000Z`,
  }
}

function filterFallbackBooks(books: BookPublicDto[], options: Omit<ListOptions, 'page' | 'pageSize'>) {
  const searchTerm = options.search?.trim().toLowerCase()
  return books.filter((book) => {
    const matchesLanguage = !options.language || book.language?.toLowerCase() === options.language.toLowerCase()
    const matchesGenre = !options.genre || book.genre?.toLowerCase() === options.genre.toLowerCase()
    const matchesSearch = !searchTerm
      || book.title.toLowerCase().includes(searchTerm)
      || book.authorName?.toLowerCase().includes(searchTerm)
      || book.description?.toLowerCase().includes(searchTerm)
      || book.publisher?.toLowerCase().includes(searchTerm)
      || book.isbn?.toLowerCase().includes(searchTerm)

    return matchesLanguage && matchesGenre && matchesSearch
  })
}

function sortBooks(books: BookPublicDto[]) {
  return [...books].sort((left, right) => {
    const rightPublished = right.publishedAt ?? right.createdAt
    const leftPublished = left.publishedAt ?? left.createdAt
    return rightPublished.localeCompare(leftPublished)
  })
}

function logFallback(error: unknown) {
  console.warn('Database unavailable, serving seeded catalogue:', error instanceof Error ? error.message : error)
}

async function queryDatabaseBooks(options: ListOptions) {
  const pool = getPool()
  const parameters: Array<string | number> = []
  const clauses: string[] = []

  if (options.language) {
    parameters.push(options.language.toLowerCase())
    clauses.push(`lower(language) = $${parameters.length}`)
  }

  if (options.genre) {
    parameters.push(options.genre.toLowerCase())
    clauses.push(`lower(genre) = $${parameters.length}`)
  }

  if (options.search?.trim()) {
    parameters.push(`%${options.search.trim()}%`)
    const index = parameters.length
    clauses.push(`(
      title ilike $${index}
      or coalesce(author_name, '') ilike $${index}
      or coalesce(description, '') ilike $${index}
      or coalesce(publisher, '') ilike $${index}
      or coalesce(isbn, '') ilike $${index}
    )`)
  }

  const whereClause = clauses.length > 0 ? `where ${clauses.join(' and ')}` : ''
  const countResult = await pool.query<{ total: number }>(
    `select count(*)::int as total from public.books_public ${whereClause}`,
    parameters
  )
  const totalCount = countResult.rows[0]?.total ?? 0

  parameters.push(options.pageSize)
  parameters.push((options.page - 1) * options.pageSize)

  const result = await pool.query<BookPublicDto>(
    `select ${SELECT_COLUMNS}
     from public.books_public
     ${whereClause}
     ${ORDER_BY}
     limit $${parameters.length - 1}
     offset $${parameters.length}`,
    parameters
  )
  return { items: result.rows, totalCount }
}

export async function listBooks(options: ListOptions) {
  try {
    return await queryDatabaseBooks(options)
  } catch (error) {
    logFallback(error)
    const filtered = sortBooks(filterFallbackBooks(BOOKS.map(mapSeedBook), options))
    return {
      items: filtered.slice((options.page - 1) * options.pageSize, options.page * options.pageSize),
      totalCount: filtered.length,
    }
  }
}

/** Looks a book up by its slug (e.g. "b001") or its UUID. */
export async function getBookById(idOrSlug: string) {
  try {
    const result = await getPool().query<BookPublicDto>(
      `select ${SELECT_COLUMNS}
       from public.books_public
       where slug = $1 or id::text = $1
       limit 1`,
      [idOrSlug]
    )
    return result.rows[0] ?? null
  } catch (error) {
    logFallback(error)
    return BOOKS.map(mapSeedBook).find((book) => book.id === idOrSlug) ?? null
  }
}

export async function listFlaggedBooks(flag: 'featured' | 'new' | 'popular', count: number) {
  const normalizedCount = Math.min(Math.max(count, 1), 100)
  const column = flag === 'featured' ? 'is_featured' : flag === 'new' ? 'is_new' : 'is_popular'

  try {
    const result = await getPool().query<BookPublicDto>(
      `select ${SELECT_COLUMNS}
       from public.books_public
       where ${column} = true
       ${ORDER_BY}
       limit $1`,
      [normalizedCount]
    )
    return result.rows
  } catch (error) {
    logFallback(error)
    const filtered = BOOKS.map(mapSeedBook).filter((book) =>
      flag === 'featured' ? book.isFeatured : flag === 'new' ? book.isNew : book.isPopular
    )
    return sortBooks(filtered).slice(0, normalizedCount)
  }
}
