export type Language =
  | 'isiZulu'
  | 'isiXhosa'
  | 'English'
  | 'Afrikaans'
  | 'Sepedi'
  | 'Sesotho'
  | 'Setswana'
  | 'siSwati'
  | 'Tshivenda'
  | 'Xitsonga'
  | 'isiNdebele'

export type Genre =
  | 'Folk Tales'
  | 'History'
  | 'Poetry'
  | 'Fiction'
  | 'Biography'
  | 'Children'
  | 'Academic'
  | 'Business'
  | 'Philosophy'
  | 'Heritage'

export interface Book {
  id: string
  title: string
  author: string
  authorId: string
  language: Language
  genre: Genre
  description: string
  coverColor: string
  coverPattern: string
  publicationYear: number
  pages: number
  rating: number
  ratingCount: number
  featured: boolean
  isbn: string
  publisher: string
  tags: string[]
}

export interface Author {
  id: string
  name: string
  bio: string
  location: string
  languages: Language[]
  bookCount: number
  avatar: string
}

export interface Library {
  id: string
  name: string
  location: string
  province: string
  type: 'Public' | 'University' | 'School' | 'Municipal' | 'Special'
  memberCount: number
  partnerSince: string
  contact: string
  description: string
}

export type UserRole = 'reader' | 'librarian' | 'admin' | 'author'

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  token?: string
  organisationId?: string
  organisationName?: string
  institution?: string
  avatar?: string
  joinedAt: string
  savedBooks: string[]
  readingHistory: string[]
}

export interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<boolean>
  register: (data: RegisterData) => Promise<boolean>
  logout: () => void
}

export interface RegisterData {
  name: string
  email: string
  password: string
  role: UserRole
  institution?: string
}

export interface BooksState {
  books: Book[]
  featuredBooks: Book[]
  isLoading: boolean
  searchQuery: string
  selectedLanguage: Language | 'All'
  selectedGenre: Genre | 'All'
  currentPage: number
  totalPages: number
  setSearchQuery: (q: string) => void
  setSelectedLanguage: (l: Language | 'All') => void
  setSelectedGenre: (g: Genre | 'All') => void
  setCurrentPage: (p: number) => void
  getFilteredBooks: () => Book[]
  getBookById: (id: string) => Book | undefined
}

export interface Testimonial {
  id: string
  name: string
  role: string
  institution: string
  text: string
  avatar: string
}

export interface Stat {
  label: string
  value: string
  icon: string
}
