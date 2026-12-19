import { create } from 'zustand'
import type { BooksState, Book, Language, Genre } from '../types'
import { BOOKS } from '../data/seed'

const BOOKS_PER_PAGE = 12

export const useBooksStore = create<BooksState>()((set, get) => ({
  books: BOOKS,
  featuredBooks: BOOKS.filter((b) => b.featured),
  isLoading: false,
  searchQuery: '',
  selectedLanguage: 'All',
  selectedGenre: 'All',
  currentPage: 1,
  totalPages: Math.ceil(BOOKS.length / BOOKS_PER_PAGE),

  setSearchQuery: (q: string) => {
    set({ searchQuery: q, currentPage: 1 })
    const filtered = get().getFilteredBooks()
    set({ totalPages: Math.ceil(filtered.length / BOOKS_PER_PAGE) })
  },

  setSelectedLanguage: (l: Language | 'All') => {
    set({ selectedLanguage: l, currentPage: 1 })
  },

  setSelectedGenre: (g: Genre | 'All') => {
    set({ selectedGenre: g, currentPage: 1 })
  },

  setCurrentPage: (p: number) => set({ currentPage: p }),

  hydrateCatalogue: (books: Book[]) => {
    set({
      books,
      featuredBooks: books.filter((book) => book.featured),
      totalPages: Math.ceil(books.length / BOOKS_PER_PAGE),
      isLoading: false,
    })
  },

  getFilteredBooks: (): Book[] => {
    const { books, searchQuery, selectedLanguage, selectedGenre } = get()
    return books.filter((b) => {
      const matchesSearch =
        !searchQuery ||
        b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
      const matchesLanguage = selectedLanguage === 'All' || b.language === selectedLanguage
      const matchesGenre = selectedGenre === 'All' || b.genre === selectedGenre
      return matchesSearch && matchesLanguage && matchesGenre
    })
  },

  getBookById: (id: string): Book | undefined => {
    return get().books.find((b) => b.id === id)
  },
}))
