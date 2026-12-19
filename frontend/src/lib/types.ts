// Mirrors backend/DTOs/DTOs.cs (ASP.NET serialises camelCase). Keep in sync with the API.

export type ApiRole = 'SUPER_ADMIN' | 'AMAGOSO_STAFF' | 'LIBRARY_ADMIN' | 'LIBRARY_USER' | 'INDIVIDUAL_USER'

export interface ApiEnvelope<T> {
  success: boolean
  message?: string | null
  data: T
  code?: string | null
}

export interface Paged<T> {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

// ---------------------------------------------------------------- catalogue
export interface BookSummary {
  id: string
  title: string
  authorName?: string | null
  coverUrl?: string | null
  languageId?: string | null
  language?: string | null
  genreId?: string | null
  genre?: string | null
  publicationYear?: number | null
  price?: number | null
  currency: string
  isFeatured: boolean
  isNew: boolean
  isPopular: boolean
  publishedAt?: string | null
}

export interface BookAccess {
  canRead: boolean
  via?: string | null
  owned: boolean
}

export interface BookDetail extends BookSummary {
  description?: string | null
  isbn?: string | null
  publisher?: string | null
  collections: { id: string; name: string }[]
  access?: BookAccess | null
}

export interface Lookup {
  id: string
  name: string
  code?: string | null
  description?: string | null
  isActive: boolean
  bookCount: number
}

export interface Collection {
  id: string
  name: string
  description?: string | null
  coverUrl?: string | null
  isFeatured: boolean
  isActive: boolean
  bookCount: number
}

export interface PublicLibrary {
  id: string
  name: string
  city?: string | null
  province?: string | null
  memberCount: number
}

export interface Plan {
  id: string
  name: string
  description?: string | null
  type: 'individual' | 'library'
  price: number
  currency: string
  billingInterval: 'monthly' | 'yearly'
  maxUsers?: number | null
  isActive: boolean
}

export interface CatalogueQuery {
  page?: number
  pageSize?: number
  search?: string
  languageId?: string
  genreId?: string
  collectionId?: string
  featured?: boolean
  sort?: '' | 'title' | 'year' | 'price'
}

// ---------------------------------------------------------------- me / reader
export interface Me {
  id: string
  email: string
  firstName?: string | null
  lastName?: string | null
  name: string
  phone?: string | null
  avatarUrl?: string | null
  role: ApiRole
  status: string
  permissions: string[]
  libraryAccess?: { libraryId: string; libraryName: string; subscriptionEndsOn?: string | null } | null
  administeredLibraryId?: string | null
}

export interface MyBook {
  book: BookSummary
  via: string
  acquiredAt?: string | null
  progressPercentage: number
  currentPage?: number | null
  totalPages?: number | null
  lastReadAt?: string | null
}

export interface Purchase {
  paymentId: string
  reference: string
  bookId?: string | null
  bookTitle?: string | null
  amount: number
  currency: string
  status: string
  createdAt: string
  paidAt?: string | null
}

export interface Progress {
  bookId: string
  progressPercentage: number
  currentPage?: number | null
  totalPages?: number | null
  lastReadAt?: string | null
}

export interface Bookmark {
  id: string
  bookId: string
  bookTitle: string
  pageNumber?: number | null
  note?: string | null
  createdAt: string
}

export interface HistoryItem {
  id: string
  bookId: string
  bookTitle: string
  coverUrl?: string | null
  startedAt: string
  endedAt?: string | null
  durationSeconds: number
  completed: boolean
}

export interface ReadSession {
  bookId: string
  title: string
  url: string
  expiresAt: string
  via: string
  progress?: Progress | null
}

export interface AppNotification {
  id: string
  title: string
  body?: string | null
  link?: string | null
  readAt?: string | null
  createdAt: string
}

// ---------------------------------------------------------------- payments
export interface CheckoutSession {
  provider: string
  reference: string
  method: 'POST' | 'REDIRECT'
  action: string
  fields: Record<string, string>
  redirectUrl?: string | null
}

export interface PaymentStatus {
  reference: string
  status: string
  purpose?: string | null
  bookId?: string | null
  libraryId?: string | null
  amount: number
  currency: string
  paidAt?: string | null
}

// ---------------------------------------------------------------- library admin
export interface LibraryProfile {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  province?: string | null
  city?: string | null
  address?: string | null
  status: string
  createdAt: string
}

export interface Member {
  membershipId: string
  userId: string
  name: string
  email: string
  role: string
  status: string
  joinedAt: string
  lastReadAt?: string | null
}

export interface Invitation {
  id: string
  email: string
  status: string
  expiresAt: string
  createdAt: string
}

export interface Subscription {
  id: string
  planName: string
  status: string
  startDate?: string | null
  endDate?: string | null
  maxUsers?: number | null
  price: number
  currency: string
  billingInterval: string
}

export interface LibrarySubscriptionOverview {
  current?: Subscription | null
  memberCount: number
  memberLimit?: number | null
  payments: Purchase[]
  availablePlans: Plan[]
}

export interface Activity {
  userId: string
  memberName: string
  bookId: string
  bookTitle: string
  startedAt: string
  durationSeconds: number
  completed: boolean
}

export interface TopBook {
  bookId: string
  title: string
  sessions: number
}

export interface LibraryReport {
  activeMembers: number
  totalMembers: number
  readingSessions30d: number
  minutesRead30d: number
  distinctReaders30d: number
  topBooks: TopBook[]
}

export interface LibraryOverview {
  library: LibraryProfile
  subscription?: Subscription | null
  report: LibraryReport
  pendingInvitations: number
}

export interface LibraryForm {
  name: string
  email?: string | null
  phone?: string | null
  province?: string | null
  city?: string | null
  address?: string | null
}

// ---------------------------------------------------------------- admin
export interface AdminBook {
  id: string
  title: string
  authorName?: string | null
  description?: string | null
  coverUrl?: string | null
  hasFile: boolean
  isbn?: string | null
  publisher?: string | null
  publicationYear?: number | null
  languageId?: string | null
  language?: string | null
  genreId?: string | null
  genre?: string | null
  price?: number | null
  currency: string
  status: 'draft' | 'published' | 'archived'
  isFeatured: boolean
  isNew: boolean
  isPopular: boolean
  collectionIds: string[]
  createdAt: string
  updatedAt: string
  publishedAt?: string | null
}

export interface BookForm {
  title: string
  authorName?: string | null
  description?: string | null
  isbn?: string | null
  publisher?: string | null
  publicationYear?: number | null
  languageId?: string | null
  genreId?: string | null
  price?: number | null
  isFeatured: boolean
  isNew: boolean
  isPopular: boolean
  collectionIds?: string[]
}

export interface AdminUser {
  id: string
  email: string
  name: string
  role: ApiRole
  status: string
  phone?: string | null
  createdAt: string
  memberships: { libraryId: string; libraryName: string; role: string; status: string }[]
  permissions: string[]
}

export interface AdminLibrary {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  province?: string | null
  city?: string | null
  address?: string | null
  status: string
  memberCount: number
  subscription?: Subscription | null
  createdAt: string
}

export interface Transaction {
  id: string
  reference?: string | null
  purpose?: string | null
  status: string
  amount: number
  currency: string
  provider?: string | null
  providerPaymentId?: string | null
  failureReason?: string | null
  userId?: string | null
  userEmail?: string | null
  libraryId?: string | null
  libraryName?: string | null
  bookId?: string | null
  bookTitle?: string | null
  createdAt: string
  paidAt?: string | null
}

export interface AuditEntry {
  id: string
  userId?: string | null
  userEmail?: string | null
  libraryId?: string | null
  action: string
  resourceType?: string | null
  resourceId?: string | null
  description?: string | null
  createdAt: string
}

export interface PlatformReport {
  totalBooks: number
  publishedBooks: number
  draftBooks: number
  totalUsers: number
  individualUsers: number
  activeLibraries: number
  activeSubscriptions: number
  booksSold30d: number
  revenue30d: number
  revenueAllTime: number
  readingSessions30d: number
  topBooks: TopBook[]
  revenueByMonth: { month: string; bookSales: number; subscriptions: number }[]
}

export interface Setting {
  key: string
  value: string
  updatedAt: string
}

export interface SystemHealth {
  status: string
  database: boolean
  storageConfigured: boolean
  paymentProvider: string
  paymentsConfigured: boolean
  environment: string
  serverTimeUtc: string
}
