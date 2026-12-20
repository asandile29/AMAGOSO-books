// Photography for catalogue lookups. Files live in /public/images (Wikimedia Commons, credited in public/images/CREDITS.md and on the About page).
const FALLBACK = '/images/bookshelf.jpg'

const LANGUAGE_CODES = new Set(['af', 'en', 'nr', 'xh', 'zu', 'ts', 'nso', 'st', 'tn', 'ss', 've'])

const GENRE_FILES: Record<string, string> = {
  academic: 'academic', biography: 'biography', childrensliterature: 'children', drama: 'drama', educational: 'educational',
  fiction: 'fiction', folklore: 'folklore', history: 'history', nonfiction: 'nonfiction', poetry: 'poetry',
  shortstories: 'short', traditionalstories: 'traditional',
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')

export function languageImage(code?: string | null): string {
  const c = (code ?? '').toLowerCase()
  return LANGUAGE_CODES.has(c) ? `/images/languages/${c}.jpg` : FALLBACK
}

export function genreImage(name?: string | null): string {
  const file = GENRE_FILES[key(name ?? '')]
  return file ? `/images/genres/${file}.jpg` : FALLBACK
}

/** <img onError> handler: swap a missing photo for the fallback once. */
export function imageFallback(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget
  if (!img.src.endsWith(FALLBACK)) img.src = FALLBACK
}
