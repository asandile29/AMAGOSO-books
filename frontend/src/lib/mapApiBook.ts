import type { Book, Genre, Language } from '@/types'

type ApiBook = {
  id: string
  slug?: string | null
  title: string
  authorName?: string | null
  description?: string | null
  coverUrl?: string | null
  coverColor?: string | null
  fileUrl?: string | null
  isbn?: string | null
  publisher?: string | null
  publicationYear?: number | null
  pages?: number | null
  rating?: number | string | null
  ratingCount?: number | null
  tags?: string[] | null
  language?: string | null
  genre?: string | null
  isFeatured?: boolean
  isNew?: boolean
  isPopular?: boolean
}

const FALLBACK_COVERS = ['#8B4513', '#2C5F2E', '#1A5276', '#784212', '#922B21', '#117A65']

function pickColor(seed: string) {
  const index = seed.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0) % FALLBACK_COVERS.length
  return FALLBACK_COVERS[index]
}

export function mapApiBookToBook(book: unknown): Book {
  const value = book as ApiBook
  // The slug ("b001") is the app-wide book id: routes, saved books and PDF files all use it.
  const id = String(value.slug || value.id)

  return {
    id,
    dbId: String(value.id),
    title: value.title,
    author: value.authorName || 'Unknown author',
    language: (value.language || 'English') as Language,
    genre: (value.genre || 'Fiction') as Genre,
    description: value.description || 'Description coming soon.',
    coverImage: value.coverUrl || `/book-covers/${id}.svg`,
    coverColor: value.coverColor || pickColor(id),
    coverPattern: 'geometric',
    fileUrl: value.fileUrl || `/book-pdfs/${id}.pdf`,
    publicationYear: value.publicationYear || new Date().getFullYear(),
    pages: value.pages || 240,
    rating: Number(value.rating) || 0,
    ratingCount: value.ratingCount || 0,
    featured: Boolean(value.isFeatured),
    isbn: value.isbn || 'Pending',
    publisher: value.publisher || 'Amagoso Books',
    tags: value.tags?.length ? value.tags : ([value.genre, value.language].filter(Boolean) as string[]),
  }
}
